import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';

interface ActiveBolt {
  line: THREE.Line;
  coreMat: THREE.LineBasicMaterial;
  branchLine: THREE.Line;
  life: number;
  maxLife: number;
}

export interface AtmosphereSystem {
  group: THREE.Group;
  spawnLightning: (from: THREE.Vector3, to: THREE.Vector3, colorHex?: number, duration?: number, jitter?: number) => void;
  update: (
    time: number,
    dt: number,
    windIntensity: number,
    windAngleRad: number,
    lightningFlash: number,
    cameraPos: THREE.Vector3,
  ) => void;
  dispose: () => void;
}

/**
 * 12,000m Stratospheric Atmosphere:
 *  - Custom GLSL Sky Dome (crimson-gold sunset horizon dividing towering cobalt-black Cumulonimbus storm sky)
 *  - Swirling 12km-below cloud sea shader plane visible through the Command Gondola glass floor
 *  - Layered volumetric-feel Cumulonimbus storm wall puffs encircling the horizon
 *  - High-altitude wind streak / rain particles
 *  - Pooled jagged multi-branch Lightning & Electric Arc renderer
 */
export function createAtmosphere(textures: ProceduralTextureSet): AtmosphereSystem {
  const group = new THREE.Group();
  group.name = 'StratosphereAtmosphere';

  // 1. Stratospheric Sunset-vs-Storm Sky Dome
  const skyUniforms = {
    uTime: { value: 0 },
    uFlash: { value: 0 },
    uSunDir: { value: new THREE.Vector3(-0.62, 0.14, -0.77).normalize() },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldDir;
      uniform float uTime;
      uniform float uFlash;
      uniform vec3 uSunDir;

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);

        // Upper stratosphere deep cobalt-slate vs storm dark indigo
        vec3 zenith = vec3(0.025, 0.04, 0.085);
        vec3 midSky = vec3(0.08, 0.105, 0.175);
        vec3 horizonStorm = vec3(0.16, 0.14, 0.19);
        vec3 abyss = vec3(0.06, 0.075, 0.12);

        vec3 col = mix(abyss, horizonStorm, smoothstep(0.18, 0.49, h));
        col = mix(col, midSky, smoothstep(0.49, 0.72, h));
        col = mix(col, zenith, smoothstep(0.72, 1.0, h));

        // Dramatic crimson-gold sunset boundary along horizon facing uSunDir
        float sunDot = max(dot(d, uSunDir), 0.0);
        float horizonBand = exp(-abs(d.y - 0.04) * 7.5);
        vec3 crimson = vec3(0.82, 0.24, 0.14);
        vec3 gold = vec3(1.0, 0.64, 0.28);

        col += crimson * horizonBand * pow(sunDot, 1.6) * 1.15;
        col += gold * horizonBand * pow(sunDot, 5.5) * 0.95;
        // Soft solar disc peeking through high anvil haze
        col += vec3(1.0, 0.88, 0.68) * pow(sunDot, 140.0) * 1.8;

        // Opposite side storm anvil shadow
        float stormSide = max(dot(d, -uSunDir), 0.0);
        col *= mix(1.0, 0.68, stormSide * smoothstep(-0.1, 0.4, d.y));

        // Subtle lightning sheet illumination inside upper clouds
        vec3 flashCol = vec3(0.36, 0.68, 1.0);
        col += flashCol * uFlash * (0.28 + 0.45 * stormSide) * smoothstep(-0.2, 0.55, d.y);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(520, 32, 20), skyMat);
  group.add(skyDome);

  // 2. Swirling Cloud Sea 12km below (visible dramatically through Layer 1 glass floor!)
  const seaUniforms = {
    uTime: { value: 0 },
    uFlash: { value: 0 },
  };
  const seaMat = new THREE.ShaderMaterial({
    uniforms: seaUniforms,
    depthWrite: false,
    transparent: false,
    vertexShader: `
      varying vec2 vUv;
      varying float vDist;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vDist = length(mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying float vDist;
      uniform float uTime;
      uniform float uFlash;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.06;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 p = (vUv - 0.5) * 14.0;
        vec2 drift = vec2(uTime * 0.055, uTime * 0.024);
        float n1 = fbm(p + drift);
        float n2 = fbm(p * 1.8 - drift * 0.6 + vec2(n1 * 1.1));
        float ridge = smoothstep(0.28, 0.82, n2);

        vec3 trough = vec3(0.045, 0.058, 0.105);
        vec3 crestWarm = vec3(0.56, 0.25, 0.18);
        vec3 crestCool = vec3(0.20, 0.25, 0.36);

        float sunsetBias = smoothstep(0.65, -0.45, vUv.x + vUv.y - 1.0);
        vec3 crest = mix(crestCool, crestWarm, sunsetBias * 0.85);
        vec3 col = mix(trough, crest, ridge);

        // Internal storm glow from below during lightning
        col += vec3(0.28, 0.62, 1.0) * uFlash * ridge * 0.65;

        // Horizon blend
        float fade = smoothstep(140.0, 480.0, vDist);
        col = mix(col, vec3(0.14, 0.12, 0.16), fade);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const cloudSea = new THREE.Mesh(new THREE.PlaneGeometry(980, 980, 1, 1), seaMat);
  cloudSea.rotation.x = -Math.PI / 2;
  cloudSea.position.y = -58;
  group.add(cloudSea);

  // 3. Towering Cumulonimbus Storm Wall & Upper Anvil Clouds (layered deterministic sprites)
  const cloudSprites: { sprite: THREE.Sprite; baseAngle: number; dist: number; y: number; speed: number }[] = [];
  const cloudCount = 46;
  for (let i = 0; i < cloudCount; i++) {
    const t = i / cloudCount;
    const angle = t * Math.PI * 2 + (i % 3) * 0.12;
    const isUpperAnvil = i >= 30;
    const dist = isUpperAnvil ? 85 + (i % 6) * 28 : 145 + (i % 5) * 32;
    const y = isUpperAnvil ? 96 + (i % 4) * 16 : -24 + (i % 7) * 20;

    // Sunset-side clouds catch warm crimson-amber rim light; storm-side stays brooding dark slate
    const sunAlign = Math.max(0, -(Math.cos(angle) * 0.62 + Math.sin(angle) * 0.77));
    const c = new THREE.Color().setRGB(
      THREE.MathUtils.lerp(0.16, 0.62, sunAlign * (isUpperAnvil ? 0.55 : 0.9)),
      THREE.MathUtils.lerp(0.19, 0.30, sunAlign * (isUpperAnvil ? 0.45 : 0.8)),
      THREE.MathUtils.lerp(0.28, 0.25, sunAlign * 0.7),
    );
    const mat = new THREE.SpriteMaterial({
      map: textures.cloudPuff,
      color: c,
      transparent: true,
      opacity: isUpperAnvil ? 0.48 : 0.62,
      depthWrite: false,
      fog: true,
    });
    const sp = new THREE.Sprite(mat);
    const scale = isUpperAnvil ? 115 + (i % 5) * 24 : 130 + (i % 6) * 26;
    sp.scale.set(scale * 1.35, scale * 0.85, 1);
    sp.position.set(Math.cos(angle) * dist, y, Math.sin(angle) * dist);
    group.add(sp);
    cloudSprites.push({
      sprite: sp,
      baseAngle: angle,
      dist,
      y,
      speed: 0.005 + (i % 4) * 0.0022,
    });
  }

  // 4. High-altitude wind-driven rain / ice crystal streaks
  const rainCount = 420;
  const rainPositions = new Float32Array(rainCount * 6); // 2 vertices per streak
  const rainSeeds: { x: number; y: number; z: number; speed: number }[] = [];
  for (let i = 0; i < rainCount; i++) {
    const rx = (Math.sin(i * 19.7) * 0.5) * 90;
    const ry = ((i * 7.3) % 90) - 10;
    const rz = (Math.cos(i * 31.3) * 0.5) * 90;
    rainSeeds.push({ x: rx, y: ry, z: rz, speed: 34 + (i % 7) * 5 });
  }
  const rainGeom = new THREE.BufferGeometry();
  rainGeom.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xc2dfff,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeom, rainMat);
  rainLines.frustumCulled = false;
  group.add(rainLines);

  // 5. Dynamic Jagged Multi-Branch Lightning & Electric Arc Pool
  const boltPool: ActiveBolt[] = [];
  const maxSegments = 16;
  const branchSegments = 7;

  for (let i = 0; i < 18; i++) {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array((maxSegments + 1) * 3), 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0x9be6ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const line = new THREE.Line(geom, mat);
    line.visible = false;
    line.frustumCulled = false;
    group.add(line);

    const bGeom = new THREE.BufferGeometry();
    bGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array((branchSegments + 1) * 3), 3));
    const branchLine = new THREE.Line(bGeom, mat);
    branchLine.visible = false;
    branchLine.frustumCulled = false;
    group.add(branchLine);

    boltPool.push({ line, coreMat: mat, branchLine, life: 0, maxLife: 0.2 });
  }

  let nextBoltIdx = 0;
  const _p = new THREE.Vector3();
  const _branchStart = new THREE.Vector3();
  const _branchEnd = new THREE.Vector3();

  const spawnLightning = (
    from: THREE.Vector3,
    to: THREE.Vector3,
    colorHex = 0x8be4ff,
    duration = 0.24,
    jitter = 3.2,
  ) => {
    const slot = boltPool[nextBoltIdx];
    nextBoltIdx = (nextBoltIdx + 1) % boltPool.length;

    const posAttr = slot.line.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;

    const branchPick = 4 + Math.floor(Math.random() * 6);
    for (let i = 0; i <= maxSegments; i++) {
      const t = i / maxSegments;
      _p.lerpVectors(from, to, t);
      if (i > 0 && i < maxSegments) {
        const envelope = Math.sin(t * Math.PI);
        _p.x += (Math.random() - 0.5) * jitter * envelope;
        _p.y += (Math.random() - 0.5) * jitter * 0.4 * envelope;
        _p.z += (Math.random() - 0.5) * jitter * envelope;
      }
      arr[i * 3] = _p.x;
      arr[i * 3 + 1] = _p.y;
      arr[i * 3 + 2] = _p.z;
      if (i === branchPick) _branchStart.copy(_p);
    }
    posAttr.needsUpdate = true;

    // Secondary jagged fork branch for major bolts
    if (jitter > 1.2) {
      const bAttr = slot.branchLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      const barr = bAttr.array as Float32Array;
      _branchEnd.copy(_branchStart).add(
        new THREE.Vector3(
          (Math.random() - 0.5) * jitter * 5.2,
          -jitter * (2.5 + Math.random() * 2.5),
          (Math.random() - 0.5) * jitter * 5.2,
        ),
      );
      for (let i = 0; i <= branchSegments; i++) {
        const t = i / branchSegments;
        _p.lerpVectors(_branchStart, _branchEnd, t);
        if (i > 0 && i < branchSegments) {
          _p.x += (Math.random() - 0.5) * jitter * 0.8;
          _p.z += (Math.random() - 0.5) * jitter * 0.8;
        }
        barr[i * 3] = _p.x;
        barr[i * 3 + 1] = _p.y;
        barr[i * 3 + 2] = _p.z;
      }
      bAttr.needsUpdate = true;
      slot.branchLine.visible = true;
    } else {
      slot.branchLine.visible = false;
    }

    slot.coreMat.color.setHex(colorHex);
    slot.coreMat.opacity = 1.0;
    slot.life = duration;
    slot.maxLife = duration;
    slot.line.visible = true;
  };

  const update = (
    time: number,
    dt: number,
    windIntensity: number,
    windAngleRad: number,
    lightningFlash: number,
    cameraPos: THREE.Vector3,
  ) => {
    skyUniforms.uTime.value = time;
    skyUniforms.uFlash.value = lightningFlash;
    seaUniforms.uTime.value = time;
    seaUniforms.uFlash.value = lightningFlash;

    // Slowly churn outer Cumulonimbus wall
    for (let i = 0; i < cloudSprites.length; i++) {
      const c = cloudSprites[i];
      const a = c.baseAngle + time * c.speed;
      c.sprite.position.set(
        Math.cos(a) * c.dist,
        c.y + Math.sin(time * 0.35 + i) * 2.5,
        Math.sin(a) * c.dist,
      );
    }

    // Wind-slanted rain streaks centered around camera volume
    const wx = Math.cos(windAngleRad) * (10 + windIntensity * 34);
    const wz = Math.sin(windAngleRad) * (10 + windIntensity * 34);
    const attr = rainGeom.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const span = 80;
    for (let i = 0; i < rainCount; i++) {
      const r = rainSeeds[i];
      r.x += wx * dt;
      r.z += wz * dt;
      r.y -= r.speed * dt;

      // Wrap relative to cameraPos
      if (r.y < cameraPos.y - 32) r.y += 72;
      if (r.y > cameraPos.y + 40) r.y -= 72;
      if (r.x < cameraPos.x - span * 0.5) r.x += span;
      if (r.x > cameraPos.x + span * 0.5) r.x -= span;
      if (r.z < cameraPos.z - span * 0.5) r.z += span;
      if (r.z > cameraPos.z + span * 0.5) r.z -= span;

      const idx = i * 6;
      arr[idx] = r.x;
      arr[idx + 1] = r.y;
      arr[idx + 2] = r.z;
      arr[idx + 3] = r.x - wx * 0.055;
      arr[idx + 4] = r.y + r.speed * 0.055;
      arr[idx + 5] = r.z - wz * 0.055;
    }
    attr.needsUpdate = true;
    rainMat.opacity = 0.16 + windIntensity * 0.36;

    // Fade active lightning bolts with realistic flicker
    for (let i = 0; i < boltPool.length; i++) {
      const b = boltPool[i];
      if (b.life > 0) {
        b.life -= dt;
        if (b.life <= 0) {
          b.line.visible = false;
          b.branchLine.visible = false;
        } else {
          const ratio = b.life / b.maxLife;
          const flick = Math.sin(time * 95 + i * 7) > -0.3 ? 1 : 0.35;
          b.coreMat.opacity = ratio * flick;
        }
      }
    }
  };

  const dispose = () => {
    skyDome.geometry.dispose();
    skyMat.dispose();
    cloudSea.geometry.dispose();
    seaMat.dispose();
    rainGeom.dispose();
    rainMat.dispose();
    for (const c of cloudSprites) c.sprite.material.dispose();
    for (const b of boltPool) {
      b.line.geometry.dispose();
      b.branchLine.geometry.dispose();
      b.coreMat.dispose();
    }
  };

  return { group, spawnLightning, update, dispose };
}
