import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { ToolType } from './types';

export interface PlayerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  toolArcLance: THREE.Group;
  toolWelder: THREE.Group;
  toolGrapple: THREE.Group;
  muzzlePoint: THREE.Object3D;
  faradayGlowMat: THREE.MeshStandardMaterial;
  oxygenTubeMat: THREE.MeshStandardMaterial;
  chargeTubeMat: THREE.MeshStandardMaterial;
  staticSparks: THREE.Group;
  setActiveTool: (tool: ToolType) => void;
  animate: (
    time: number,
    dt: number,
    moveSpeed: number,
    isGrounded: boolean,
    windPushX: number,
    windPushZ: number,
    staticCharge: number,
    oxygen: number,
    actionPulse: number,
  ) => void;
}

/**
 * Baş Atmosfer Mühendisi Enes Öztürk
 * Composite multi-part 3D articulated character:
 *  - Copper-braided Faraday Cage Armored Flight Suit
 *  - Double waist safety harness carabiners (brass & steel)
 *  - Chest & dorsal oxygen + voltage regulator with diegetic glowing gauge tubes
 *  - High-altitude engineer helmet with heated reflective golden visor
 *  - Switchable Arc-Lance / Pneumatic Welder & Tensioner / Magnetic Grapple
 */
export function buildEnesOzturkRig(textures: ProceduralTextureSet, isSoftwareGl: boolean): PlayerRig {
  const root = new THREE.Group();
  root.name = 'EnesOzturk';
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const cast = !isSoftwareGl;

  const suitMat = new THREE.MeshStandardMaterial({
    color: 0x3b414a,
    map: textures.faradayAlbedo,
    bumpMap: textures.faradayBump,
    bumpScale: 0.06,
    metalness: 0.62,
    roughness: 0.42,
  });

  const faradayGlowMat = new THREE.MeshStandardMaterial({
    color: 0xd9874c,
    emissive: 0x38b6ff,
    emissiveIntensity: 0.12,
    metalness: 0.92,
    roughness: 0.22,
  });

  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x22272f,
    metalness: 0.78,
    roughness: 0.34,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a64a,
    metalness: 0.92,
    roughness: 0.2,
  });

  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0xffc64b,
    emissive: 0x4d2a05,
    emissiveIntensity: 0.4,
    metalness: 0.95,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  const oxygenTubeMat = new THREE.MeshStandardMaterial({
    color: 0x8ef5c8,
    emissive: 0x2ee09c,
    emissiveIntensity: 1.8,
  });

  const chargeTubeMat = new THREE.MeshStandardMaterial({
    color: 0x73d4ff,
    emissive: 0x22a6ff,
    emissiveIntensity: 1.5,
  });

  // Legs (pivoted at hips y = 0.88)
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.16, 0.88, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.44, 10), suitMat);
    thigh.position.y = -0.22;
    thigh.castShadow = cast;
    hip.add(thigh);
    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.18), armorMat);
    knee.position.set(0, -0.44, 0.03);
    hip.add(knee);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.36, 10), suitMat);
    shin.position.y = -0.64;
    hip.add(shin);
    // Grounded magnetic engineering boot
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.3), armorMat);
    boot.position.set(0, -0.81, 0.05);
    boot.castShadow = cast;
    hip.add(boot);
    const copperBand = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.018, 6, 12), faradayGlowMat);
    copperBand.rotation.x = Math.PI / 2;
    copperBand.position.y = -0.58;
    hip.add(copperBand);
    return hip;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // Waist belt + Double Safety Harness Carabiners
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.14, 12), armorMat);
  belt.position.y = 0.94;
  bodyPivot.add(belt);
  for (const s of [-1, 1]) {
    const carabiner = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.018, 6, 12), brassMat);
    carabiner.position.set(s * 0.24, 0.92, 0.08);
    carabiner.rotation.y = Math.PI / 2;
    bodyPivot.add(carabiner);
  }

  // Torso (Faraday braided chest + diagonal harness straps + copper shoulder cage)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.22, 0.58, 12), suitMat);
  torso.position.y = 1.27;
  torso.scale.set(1.08, 1, 0.78);
  torso.castShadow = cast;
  bodyPivot.add(torso);

  // Copper Faraday rib rings around torso
  for (const ry of [1.14, 1.32, 1.48]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.02, 6, 16), faradayGlowMat);
    rib.rotation.x = Math.PI / 2;
    rib.scale.set(1.1, 0.82, 1);
    rib.position.y = ry;
    bodyPivot.add(rib);
  }

  // Chest Oxygen & Voltage Regulator box (front +Z)
  const chestReg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.12), armorMat);
  chestReg.position.set(0, 1.32, 0.21);
  bodyPivot.add(chestReg);
  const chestDial = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12), brassMat);
  chestDial.rotation.x = Math.PI / 2;
  chestDial.position.set(0, 1.32, 0.27);
  bodyPivot.add(chestDial);

  // Dorsal Backpack (twin pressurized O2 + capacitor cylinders — ALWAYS visible in 3rd person!)
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.18), armorMat);
  pack.position.set(0, 1.3, -0.24);
  pack.castShadow = cast;
  bodyPivot.add(pack);

  const o2Tank = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.42, 10), brassMat);
  o2Tank.position.set(-0.1, 1.31, -0.34);
  bodyPivot.add(o2Tank);
  const o2GaugeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.34, 0.03), oxygenTubeMat);
  o2GaugeStrip.position.set(-0.1, 1.31, -0.4);
  bodyPivot.add(o2GaugeStrip);

  const chgTank = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.42, 10), faradayGlowMat);
  chgTank.position.set(0.1, 1.31, -0.34);
  bodyPivot.add(chgTank);
  const chgGaugeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.34, 0.03), chargeTubeMat);
  chgGaugeStrip.position.set(0.1, 1.31, -0.4);
  bodyPivot.add(chgGaugeStrip);

  // Shoulder pauldrons
  for (const s of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), armorMat);
    pauldron.position.set(s * 0.33, 1.48, 0);
    pauldron.rotation.z = -s * 0.4;
    bodyPivot.add(pauldron);
  }

  // Head: Heated Golden Visor High-Altitude Engineer Helmet
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.69, 0);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.04, 8, 16), brassMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = -0.11;
  headGroup.add(collar);

  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 14), armorMat);
  shell.scale.set(0.95, 1.02, 1.06);
  shell.castShadow = cast;
  headGroup.add(shell);

  // Golden reflective visor dome facing +Z
  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.172, 16, 12, -Math.PI * 0.38, Math.PI * 0.76, Math.PI * 0.24, Math.PI * 0.46),
    visorMat,
  );
  visor.rotation.y = Math.PI / 2;
  visor.position.set(0, 0.01, 0.045);
  headGroup.add(visor);

  // Copper Faraday helmet crest ridge
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.3), faradayGlowMat);
  crest.position.set(0, 0.17, -0.02);
  headGroup.add(crest);

  // Helmet headlamp
  const hLamp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.035, 0.06, 8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe4aa, emissiveIntensity: 2.0 }),
  );
  hLamp.rotation.x = Math.PI / 2;
  hLamp.position.set(0.14, 0.08, 0.14);
  headGroup.add(hLamp);
  bodyPivot.add(headGroup);

  // Arms
  const makeArm = (side: -1 | 1) => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.34, 1.46, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.072, 0.34, 8), suitMat);
    upper.position.y = -0.17;
    sh.add(upper);
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.062, 0.32, 8), suitMat);
    fore.position.set(0, -0.44, 0.08);
    fore.rotation.x = -0.35;
    sh.add(fore);
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.14), armorMat);
    glove.position.set(0, -0.58, 0.16);
    sh.add(glove);
    // Brass wrist altimeter on left arm
    if (side === -1) {
      const wristGauge = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.03, 12), brassMat);
      wristGauge.position.set(-0.04, -0.5, 0.11);
      wristGauge.rotation.z = Math.PI / 2;
      sh.add(wristGauge);
    }
    return sh;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyPivot.add(leftArm, rightArm);

  // Right-hand switchable engineering / combat tools
  const toolMount = new THREE.Group();
  toolMount.position.set(0, -0.56, 0.24);
  rightArm.add(toolMount);

  // 1. Arc-Lance (Elektrik Boşaltım Mızrağı)
  const toolArcLance = new THREE.Group();
  const lanceShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 1.35, 8), armorMat);
  lanceShaft.rotation.x = Math.PI / 2;
  lanceShaft.position.z = 0.45;
  toolArcLance.add(lanceShaft);
  for (const cz of [0.5, 0.72, 0.92]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 6, 14), faradayGlowMat);
    ring.position.z = cz;
    toolArcLance.add(ring);
  }
  const lanceTip = new THREE.Mesh(
    new THREE.ConeGeometry(0.045, 0.24, 8),
    new THREE.MeshStandardMaterial({ color: 0xc2ecff, emissive: 0x3ec6ff, emissiveIntensity: 3.0 }),
  );
  lanceTip.rotation.x = Math.PI / 2;
  lanceTip.position.z = 1.22;
  toolArcLance.add(lanceTip);
  toolMount.add(toolArcLance);

  // 2. Pneumatic Cable Tensioner & Arc Welder
  const toolWelder = new THREE.Group();
  const wBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.56), brassMat);
  wBody.position.z = 0.2;
  toolWelder.add(wBody);
  const wNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.05, 0.28, 8), armorMat);
  wNozzle.rotation.x = Math.PI / 2;
  wNozzle.position.z = 0.58;
  toolWelder.add(wNozzle);
  const wFlame = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd266 }),
  );
  wFlame.position.z = 0.74;
  toolWelder.add(wFlame);
  toolWelder.visible = false;
  toolMount.add(toolWelder);

  // 3. Magnetic Grapple Gun (Manyetik Kanca Tabancası)
  const toolGrapple = new THREE.Group();
  const gBody = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.55, 10), armorMat);
  gBody.rotation.x = Math.PI / 2;
  gBody.position.z = 0.2;
  toolGrapple.add(gBody);
  const gClaw = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.02, 6, 12), brassMat);
  gClaw.position.z = 0.52;
  toolGrapple.add(gClaw);
  toolGrapple.visible = false;
  toolMount.add(toolGrapple);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0, 1.22);
  toolMount.add(muzzlePoint);

  // Static electricity sparks crawling across Enes's copper Faraday cage
  const staticSparks = new THREE.Group();
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0x8be4ff,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
  });
  for (let i = 0; i < 8; i++) {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), sparkMat);
    const a = (i / 8) * Math.PI * 2;
    s.position.set(Math.cos(a) * 0.34, 0.8 + (i % 4) * 0.26, Math.sin(a) * 0.28);
    staticSparks.add(s);
  }
  staticSparks.visible = false;
  bodyPivot.add(staticSparks);

  const setActiveTool = (tool: ToolType) => {
    toolArcLance.visible = tool === 'arc_lance';
    toolWelder.visible = tool === 'welder';
    toolGrapple.visible = tool === 'grapple';
    muzzlePoint.position.z = tool === 'arc_lance' ? 1.22 : 0.72;
  };

  let walkPhase = 0;
  const animate = (
    time: number,
    dt: number,
    moveSpeed: number,
    isGrounded: boolean,
    windPushX: number,
    windPushZ: number,
    staticCharge: number,
    oxygen: number,
    actionPulse: number,
  ) => {
    // Walk cycle
    if (isGrounded && moveSpeed > 0.25) {
      walkPhase += dt * (4.5 + moveSpeed * 0.95);
      const swing = Math.min(0.68, moveSpeed * 0.075);
      leftLeg.rotation.x = Math.sin(walkPhase) * swing;
      rightLeg.rotation.x = -Math.sin(walkPhase) * swing;
      leftArm.rotation.x = -Math.sin(walkPhase) * swing * 0.65;
      rightArm.rotation.x = -0.35 + Math.sin(walkPhase) * swing * 0.25 - actionPulse * 0.45;
      bodyPivot.position.y = Math.abs(Math.sin(walkPhase * 2)) * 0.045;
    } else if (!isGrounded) {
      leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0.32, 8, dt);
      rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, -0.25, 8, dt);
      leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, -0.5, 8, dt);
      rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, -0.6 - actionPulse * 0.35, 10, dt);
      bodyPivot.position.y = THREE.MathUtils.damp(bodyPivot.position.y, 0, 8, dt);
    } else {
      leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0, 10, dt);
      rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0, 10, dt);
      leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, Math.sin(time * 1.8) * 0.04, 8, dt);
      rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, -0.32 - actionPulse * 0.5, 12, dt);
      bodyPivot.position.y = THREE.MathUtils.damp(bodyPivot.position.y, Math.sin(time * 2.1) * 0.015, 8, dt);
    }

    // Lean physically into crosswinds
    const targetLeanZ = THREE.MathUtils.clamp(-windPushX * 0.045, -0.18, 0.18);
    const targetLeanX = THREE.MathUtils.clamp(windPushZ * 0.045 + moveSpeed * 0.015, -0.16, 0.2);
    bodyPivot.rotation.z = THREE.MathUtils.damp(bodyPivot.rotation.z, targetLeanZ, 6, dt);
    bodyPivot.rotation.x = THREE.MathUtils.damp(bodyPivot.rotation.x, targetLeanX, 6, dt);

    // Diegetic backpack gauge glow (Oxygen & Static Charge)
    oxygenTubeMat.emissive.setHex(oxygen < 0.3 ? 0xff4030 : 0x2ee09c);
    oxygenTubeMat.emissiveIntensity = 0.5 + oxygen * 2.0;
    o2GaugeStrip.scale.y = Math.max(0.08, oxygen);

    chargeTubeMat.emissiveIntensity = 0.4 + staticCharge * 3.2;
    chgGaugeStrip.scale.y = Math.max(0.1, staticCharge);

    // Copper Faraday braid blue static luminescence
    faradayGlowMat.emissiveIntensity = 0.08 + staticCharge * 2.6 * (0.75 + 0.25 * Math.sin(time * 28));

    // Crawling static sparks when charge > 0.22
    staticSparks.visible = staticCharge > 0.22;
    if (staticSparks.visible) {
      staticSparks.children.forEach((c, i) => {
        const a = time * (5 + i) + i * 1.3;
        c.position.set(
          Math.cos(a) * (0.3 + Math.sin(time * 14 + i) * 0.08),
          0.65 + ((time * 1.4 + i * 0.19) % 1.05),
          Math.sin(a) * 0.28,
        );
        const sc = 0.4 + staticCharge * 1.1 * (Math.sin(time * 35 + i * 4) > 0 ? 1 : 0.2);
        c.scale.setScalar(sc);
      });
    }
  };

  return {
    root,
    bodyPivot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    toolArcLance,
    toolWelder,
    toolGrapple,
    muzzlePoint,
    faradayGlowMat,
    oxygenTubeMat,
    chargeTubeMat,
    staticSparks,
    setActiveTool,
    animate,
  };
}

export type EnemyKind = 'drone' | 'pirate';

export interface EnemyEntity {
  id: string;
  kind: EnemyKind;
  mesh: THREE.Group;
  hp: number;
  maxHp: number;
  velocity: THREE.Vector3;
  attackCooldown: number;
  orbitAngle: number;
  targetLayerY: number;
  siphonLine?: THREE.Line;
  rotors?: THREE.Object3D[];
  hitFlash: number;
  coreMat: THREE.MeshStandardMaterial;
}

/** High-Voltage Parasite Drone (composite 6-part model) */
export function createParasiteDrone(id: string, spawnPos: THREE.Vector3, targetLayerY: number): EnemyEntity {
  const g = new THREE.Group();
  g.position.copy(spawnPos);

  const hullMat = new THREE.MeshStandardMaterial({ color: 0x262a33, metalness: 0.84, roughness: 0.3 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x9c3d28, metalness: 0.6, roughness: 0.4 });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xff9a3d,
    emissive: 0xff451a,
    emissiveIntensity: 2.6,
  });

  const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 1), hullMat);
  body.scale.set(1.15, 0.72, 1.35);
  g.add(body);

  const core = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), coreMat);
  core.position.set(0, -0.05, 0.55);
  g.add(core);

  const probe = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.25, 8), accentMat);
  probe.rotation.x = Math.PI;
  probe.position.y = -0.95;
  g.add(probe);

  const rotors: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.22), accentMat);
    arm.position.set(s * 0.95, 0.22, 0);
    g.add(arm);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 6, 14), hullMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(s * 1.45, 0.26, 0);
    g.add(ring);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.03, 0.1), hullMat);
    blade.position.set(s * 1.45, 0.28, 0);
    g.add(blade);
    rotors.push(blade);
  }

  return {
    id,
    kind: 'drone',
    mesh: g,
    hp: 40,
    maxHp: 40,
    velocity: new THREE.Vector3(),
    attackCooldown: 1.5 + Math.random() * 1.5,
    orbitAngle: Math.random() * Math.PI * 2,
    targetLayerY,
    rotors,
    hitFlash: 0,
    coreMat,
  };
}

/** Armored Sky Pirate (jetpack raider) */
export function createSkyPirate(id: string, spawnPos: THREE.Vector3, targetLayerY: number): EnemyEntity {
  const g = new THREE.Group();
  g.position.copy(spawnPos);

  const armorMat = new THREE.MeshStandardMaterial({ color: 0x3b2824, metalness: 0.72, roughness: 0.38 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e2229, metalness: 0.8, roughness: 0.4 });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xff5a3d,
    emissive: 0xff2a14,
    emissiveIntensity: 2.8,
  });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.28, 0.95, 8), armorMat);
  torso.position.y = 1.1;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), darkMat);
  head.position.y = 1.75;
  g.add(head);
  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.14), coreMat);
  eye.position.set(0, 1.77, 0.19);
  g.add(eye);

  // Twin wing jetpack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.55, 0.28), darkMat);
  pack.position.set(0, 1.25, -0.32);
  g.add(pack);
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.08, 0.42), armorMat);
    wing.position.set(s * 0.78, 1.38, -0.36);
    wing.rotation.z = -s * 0.25;
    g.add(wing);
    const thruster = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 8), coreMat);
    thruster.position.set(s * 0.2, 0.78, -0.34);
    g.add(thruster);
  }

  // Shock rifle
  const rifle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.1, 8), darkMat);
  rifle.rotation.x = Math.PI / 2;
  rifle.position.set(0.42, 1.1, 0.45);
  g.add(rifle);

  return {
    id,
    kind: 'pirate',
    mesh: g,
    hp: 75,
    maxHp: 75,
    velocity: new THREE.Vector3(),
    attackCooldown: 1.8 + Math.random() * 1.2,
    orbitAngle: Math.random() * Math.PI * 2,
    targetLayerY,
    hitFlash: 0,
    coreMat,
  };
}

export interface StormRaiderTurret {
  id: string;
  mesh: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  worldPos: THREE.Vector3;
}

export interface StormRaiderBoss {
  root: THREE.Group;
  turrets: StormRaiderTurret[];
  propellers: THREE.Object3D[];
  active: boolean;
  defeated: boolean;
  orbitAngle: number;
  fireCooldown: number;
  spawnCooldown: number;
  getIntegrity: () => number;
  update: (time: number, dt: number) => void;
}

/**
 * THE STORM-RAIDER — Massive Armored Pirate Dreadnought Airship
 * Hovers around Layer 5 (The Zenith Transmitter) during the storm climax.
 * Destroy its 3 glowing high-voltage siphon turrets to bring it down!
 */
export function createStormRaiderBoss(textures: ProceduralTextureSet): StormRaiderBoss {
  const root = new THREE.Group();
  root.name = 'TheStormRaider';
  root.visible = false;

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x261d1c,
    map: textures.steelAlbedo,
    bumpMap: textures.steelBump,
    bumpScale: 0.14,
    metalness: 0.82,
    roughness: 0.38,
  });

  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0x7a2018,
    metalness: 0.55,
    roughness: 0.42,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xb8893c,
    metalness: 0.9,
    roughness: 0.26,
  });

  // Twin armored rigid dirigible envelopes
  const envGeom = new THREE.CapsuleGeometry(4.4, 24, 10, 18);
  envGeom.rotateZ(Math.PI / 2);
  for (const sz of [-5.2, 5.2]) {
    const env = new THREE.Mesh(envGeom, hullMat);
    env.position.set(0, 5.5, sz);
    root.add(env);
    for (const rx of [-8, 0, 8]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(4.55, 0.28, 8, 22), crimsonMat);
      band.rotation.y = Math.PI / 2;
      band.position.set(rx, 5.5, sz);
      root.add(band);
    }
  }

  // Heavy central armored warship gondola
  const keel = new THREE.Mesh(new THREE.BoxGeometry(24, 4.6, 8.2), hullMat);
  keel.position.set(0, -1.2, 0);
  root.add(keel);
  const prow = new THREE.Mesh(new THREE.ConeGeometry(4.8, 9.5, 4), crimsonMat);
  prow.rotation.z = -Math.PI / 2;
  prow.rotation.x = Math.PI / 4;
  prow.position.set(16.5, -1.2, 0);
  root.add(prow);

  // Connecting bridge struts
  for (const sx of [-7, 0, 7]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 7.2, 11.4), brassMat);
    bar.position.set(sx, 2.2, 0);
    root.add(bar);
  }

  // Twin rear turbofan propellers
  const propellers: THREE.Object3D[] = [];
  for (const sz of [-5.2, 5.2]) {
    const p = new THREE.Group();
    p.position.set(-16.5, 5.5, sz);
    for (let b = 0; b < 4; b++) {
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 6.4, 0.55), brassMat);
      bl.rotation.x = (b / 4) * Math.PI;
      p.add(bl);
    }
    root.add(p);
    propellers.push(p);
  }

  // 3 Destructible Siphon Turret Cores (glowing crimson-amber weak points)
  const turretOffsets: [number, number, number][] = [
    [-8.5, -2.6, 4.2],
    [0, -3.4, 0],
    [8.5, -2.6, 4.2],
  ];
  const turrets: StormRaiderTurret[] = turretOffsets.map(([tx, ty, tz], idx) => {
    const tg = new THREE.Group();
    tg.position.set(tx, ty, tz);
    const mount = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 1.6, 10), brassMat);
    tg.add(mount);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xff8a3d,
      emissive: 0xff2b14,
      emissiveIntensity: 3.4,
      roughness: 0.2,
    });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(1.35, 14, 14), coreMat);
    orb.position.y = -0.95;
    tg.add(orb);
    root.add(tg);
    return {
      id: `raider_turret_${idx}`,
      mesh: tg,
      coreMat,
      hp: 110,
      maxHp: 110,
      destroyed: false,
      worldPos: new THREE.Vector3(),
    };
  });

  // Menacing red spotlight glow
  const bossLight = new THREE.PointLight(0xff381c, 55, 65, 1.2);
  bossLight.position.set(0, -4, 4);
  root.add(bossLight);

  const boss: StormRaiderBoss = {
    root,
    turrets,
    propellers,
    active: false,
    defeated: false,
    orbitAngle: 0.6,
    fireCooldown: 2.5,
    spawnCooldown: 7.0,
    getIntegrity: () => {
      const total = turrets.reduce((s, t) => s + t.maxHp, 0);
      const rem = turrets.reduce((s, t) => s + Math.max(0, t.hp), 0);
      return rem / total;
    },
    update: (time: number, dt: number) => {
      for (const p of propellers) p.rotation.x += dt * 11;
      if (!boss.active) return;

      if (boss.defeated) {
        // Listing & sinking dramatically into the cloud abyss
        root.position.y -= dt * 11;
        root.rotation.z += dt * 0.22;
        root.rotation.x += dt * 0.08;
        return;
      }

      boss.orbitAngle += dt * 0.16;
      const dist = 36;
      const targetX = Math.cos(boss.orbitAngle) * dist;
      const targetZ = Math.sin(boss.orbitAngle) * dist;
      const targetY = 73 + Math.sin(time * 0.7) * 2.4;

      root.position.x = THREE.MathUtils.damp(root.position.x, targetX, 2.2, dt);
      root.position.z = THREE.MathUtils.damp(root.position.z, targetZ, 2.2, dt);
      root.position.y = THREE.MathUtils.damp(root.position.y, targetY, 2.2, dt);
      root.lookAt(0, 62, 0);
      // Orient broadside slightly toward station so turrets face arena
      root.rotateY(-Math.PI / 2);

      for (const t of turrets) {
        t.mesh.getWorldPosition(t.worldPos);
        if (!t.destroyed) {
          t.coreMat.emissiveIntensity = 2.6 + Math.sin(time * 8 + t.mesh.position.x) * 1.1;
        }
      }
    },
  };

  return boss;
}
