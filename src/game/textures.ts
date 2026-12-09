import * as THREE from 'three';

export interface ProceduralTextureSet {
  steelAlbedo: THREE.CanvasTexture;
  steelBump: THREE.CanvasTexture;
  copperAlbedo: THREE.CanvasTexture;
  copperBump: THREE.CanvasTexture;
  gratingAlbedo: THREE.CanvasTexture;
  gratingAlpha: THREE.CanvasTexture;
  faradayAlbedo: THREE.CanvasTexture;
  faradayBump: THREE.CanvasTexture;
  aerostatAlbedo: THREE.CanvasTexture;
  aerostatBump: THREE.CanvasTexture;
  brassDialAltimeter: THREE.CanvasTexture;
  brassDialGyro: THREE.CanvasTexture;
  brassDialCharge: THREE.CanvasTexture;
  cloudPuff: THREE.CanvasTexture;
  sparkGlow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finishTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic pseudo-noise helper so textures are handcrafted & consistent */
function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const all: THREE.Texture[] = [];

  // 1. Riveted Dark Industrial Steel (Albedo + Bump)
  const [stC, stCtx] = makeCanvas(512, 512);
  const [stBC, stBCtx] = makeCanvas(512, 512);
  stCtx.fillStyle = '#2a3038';
  stCtx.fillRect(0, 0, 512, 512);
  stBCtx.fillStyle = '#808080';
  stBCtx.fillRect(0, 0, 512, 512);

  // Subtle brushed metal streaks
  for (let i = 0; i < 900; i++) {
    const x = hash2(i, 1) * 512;
    const y = hash2(i, 2) * 512;
    const len = 30 + hash2(i, 3) * 110;
    const v = Math.floor(38 + hash2(i, 4) * 24);
    stCtx.fillStyle = `rgba(${v},${v + 5},${v + 12},0.18)`;
    stCtx.fillRect(x, y, len, 1.5);
    const bv = Math.floor(110 + hash2(i, 5) * 36);
    stBCtx.fillStyle = `rgba(${bv},${bv},${bv},0.22)`;
    stBCtx.fillRect(x, y, len, 1.5);
  }

  // Steel plate panel seams
  const plates = [
    [0, 0, 256, 256],
    [256, 0, 256, 256],
    [0, 256, 256, 256],
    [256, 256, 256, 256],
  ];
  plates.forEach(([px, py, pw, ph], idx) => {
    const shade = idx % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
    stCtx.fillStyle = shade;
    stCtx.fillRect(px + 2, py + 2, pw - 4, ph - 4);
    stCtx.strokeStyle = '#15191f';
    stCtx.lineWidth = 4;
    stCtx.strokeRect(px + 2, py + 2, pw - 4, ph - 4);
    stBCtx.strokeStyle = '#202020';
    stBCtx.lineWidth = 5;
    stBCtx.strokeRect(px + 2, py + 2, pw - 4, ph - 4);

    // Subtle weathering patina near bottom seam
    const grad = stCtx.createLinearGradient(px, py + ph - 36, px, py + ph);
    grad.addColorStop(0, 'rgba(18,20,24,0)');
    grad.addColorStop(1, 'rgba(65,44,30,0.22)');
    stCtx.fillStyle = grad;
    stCtx.fillRect(px + 4, py + ph - 36, pw - 8, 32);

    // Rivets around border
    const step = 32;
    for (let rx = px + 16; rx < px + pw - 8; rx += step) {
      for (const ry of [py + 14, py + ph - 14]) {
        stCtx.fillStyle = '#47505c';
        stCtx.beginPath();
        stCtx.arc(rx, ry, 3.2, 0, Math.PI * 2);
        stCtx.fill();
        stBCtx.fillStyle = '#e6e6e6';
        stBCtx.beginPath();
        stBCtx.arc(rx, ry, 3.5, 0, Math.PI * 2);
        stBCtx.fill();
      }
    }
    for (let ry = py + 46; ry < py + ph - 30; ry += step) {
      for (const rx of [px + 14, px + pw - 14]) {
        stCtx.fillStyle = '#47505c';
        stCtx.beginPath();
        stCtx.arc(rx, ry, 3.2, 0, Math.PI * 2);
        stCtx.fill();
        stBCtx.fillStyle = '#e6e6e6';
        stBCtx.beginPath();
        stBCtx.arc(rx, ry, 3.5, 0, Math.PI * 2);
        stBCtx.fill();
      }
    }
  });
  const steelAlbedo = finishTexture(stC, true, maxAniso, 2, 2);
  const steelBump = finishTexture(stBC, false, maxAniso, 2, 2);
  all.push(steelAlbedo, steelBump);

  // 2. Brushed Coiled Copper (Capacitors & Paratoner Spires)
  const [cuC, cuCtx] = makeCanvas(512, 512);
  const [cuBC, cuBCtx] = makeCanvas(512, 512);
  cuCtx.fillStyle = '#b9693b';
  cuCtx.fillRect(0, 0, 512, 512);
  cuBCtx.fillStyle = '#808080';
  cuBCtx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 16) {
    const g = cuCtx.createLinearGradient(0, y, 0, y + 16);
    g.addColorStop(0, '#6e3819');
    g.addColorStop(0.35, '#da8650');
    g.addColorStop(0.65, '#c26d3a');
    g.addColorStop(1, '#5d2d14');
    cuCtx.fillStyle = g;
    cuCtx.fillRect(0, y, 512, 16);

    const bg = cuBCtx.createLinearGradient(0, y, 0, y + 16);
    bg.addColorStop(0, '#2a2a2a');
    bg.addColorStop(0.5, '#f0f0f0');
    bg.addColorStop(1, '#2a2a2a');
    cuBCtx.fillStyle = bg;
    cuBCtx.fillRect(0, y, 512, 16);
  }
  // Fine horizontal lathe scratches
  for (let i = 0; i < 400; i++) {
    const y = hash2(i, 9) * 512;
    cuCtx.fillStyle = i % 2 === 0 ? 'rgba(255,220,185,0.08)' : 'rgba(40,18,6,0.1)';
    cuCtx.fillRect(0, y, 512, 1);
  }
  // Subtle verdigris high-altitude oxidation accents along joints
  for (let i = 0; i < 32; i++) {
    const y = i * 16;
    const ox = hash2(i, 12) * 320;
    cuCtx.fillStyle = 'rgba(72,135,122,0.12)';
    cuCtx.fillRect(ox, y, 90, 3);
  }
  const copperAlbedo = finishTexture(cuC, true, maxAniso, 1, 2);
  const copperBump = finishTexture(cuBC, false, maxAniso, 1, 2);
  all.push(copperAlbedo, copperBump);

  // 3. Open Steel Catwalk Grating (Albedo + Alpha)
  const [grC, grCtx] = makeCanvas(256, 256);
  const [grAC, grACtx] = makeCanvas(256, 256);
  grCtx.fillStyle = '#363d47';
  grCtx.fillRect(0, 0, 256, 256);
  grACtx.fillStyle = '#ffffff';
  grACtx.fillRect(0, 0, 256, 256);

  const cell = 32;
  for (let y = 0; y < 256; y += cell) {
    for (let x = 0; x < 256; x += cell) {
      grCtx.fillStyle = '#181c22';
      grCtx.fillRect(x + 6, y + 6, cell - 12, cell - 12);
      grACtx.fillStyle = '#202020';
      grACtx.fillRect(x + 7, y + 7, cell - 14, cell - 14);
      // Diamond bevel highlight
      grCtx.strokeStyle = '#5a6573';
      grCtx.lineWidth = 1.5;
      grCtx.strokeRect(x + 5, y + 5, cell - 10, cell - 10);
    }
  }
  // Heavy border bars
  grCtx.strokeStyle = '#4f5864';
  grCtx.lineWidth = 10;
  grCtx.strokeRect(0, 0, 256, 256);
  grACtx.strokeStyle = '#ffffff';
  grACtx.lineWidth = 12;
  grACtx.strokeRect(0, 0, 256, 256);
  const gratingAlbedo = finishTexture(grC, true, maxAniso, 4, 4);
  const gratingAlpha = finishTexture(grAC, false, maxAniso, 4, 4);
  all.push(gratingAlbedo, gratingAlpha);

  // 4. Faraday Copper-Mesh Suit Weave (Enes Öztürk's Armored Flight Suit)
  const [faC, faCtx] = makeCanvas(256, 256);
  const [faBC, faBCtx] = makeCanvas(256, 256);
  faCtx.fillStyle = '#242931';
  faCtx.fillRect(0, 0, 256, 256);
  faBCtx.fillStyle = '#555555';
  faBCtx.fillRect(0, 0, 256, 256);

  // Diagonal braided copper wire cage
  faCtx.lineWidth = 3;
  faBCtx.lineWidth = 3.5;
  for (let i = -256; i < 512; i += 16) {
    faCtx.strokeStyle = '#c97b42';
    faCtx.beginPath();
    faCtx.moveTo(i, 0);
    faCtx.lineTo(i + 256, 256);
    faCtx.stroke();

    faCtx.strokeStyle = '#9c5829';
    faCtx.beginPath();
    faCtx.moveTo(i + 256, 0);
    faCtx.lineTo(i, 256);
    faCtx.stroke();

    faBCtx.strokeStyle = '#dcdcdc';
    faBCtx.beginPath();
    faBCtx.moveTo(i, 0);
    faBCtx.lineTo(i + 256, 256);
    faBCtx.stroke();
    faBCtx.beginPath();
    faBCtx.moveTo(i + 256, 0);
    faBCtx.lineTo(i, 256);
    faBCtx.stroke();
  }
  const faradayAlbedo = finishTexture(faC, true, maxAniso, 3, 3);
  const faradayBump = finishTexture(faBC, false, maxAniso, 3, 3);
  all.push(faradayAlbedo, faradayBump);

  // 5. Armored Aerostat Balloon Envelope (Woven Kevlar + Steel Ribs)
  const [aeC, aeCtx] = makeCanvas(512, 512);
  const [aeBC, aeBCtx] = makeCanvas(512, 512);
  aeCtx.fillStyle = '#cfc4b2';
  aeCtx.fillRect(0, 0, 512, 512);
  aeBCtx.fillStyle = '#909090';
  aeBCtx.fillRect(0, 0, 512, 512);

  // Subtle fabric weave
  for (let y = 0; y < 512; y += 8) {
    aeCtx.fillStyle = y % 16 === 0 ? 'rgba(60,52,44,0.08)' : 'rgba(255,250,240,0.06)';
    aeCtx.fillRect(0, y, 512, 4);
  }
  // Longitudinal armored crimson/slate accent stripe
  aeCtx.fillStyle = '#7c2b22';
  aeCtx.fillRect(0, 224, 512, 64);
  aeCtx.fillStyle = '#c9883b';
  aeCtx.fillRect(0, 218, 512, 6);
  aeCtx.fillRect(0, 288, 512, 6);

  // Structural ribs
  for (let x = 0; x < 512; x += 64) {
    aeCtx.fillStyle = '#3a3f46';
    aeCtx.fillRect(x - 3, 0, 6, 512);
    aeBCtx.fillStyle = '#ffffff';
    aeBCtx.fillRect(x - 4, 0, 8, 512);
  }
  for (let y = 0; y < 512; y += 128) {
    aeCtx.fillStyle = '#474c54';
    aeCtx.fillRect(0, y - 2, 512, 4);
    aeBCtx.fillStyle = '#e0e0e0';
    aeBCtx.fillRect(0, y - 3, 512, 6);
  }
  const aerostatAlbedo = finishTexture(aeC, true, maxAniso, 2, 1);
  const aerostatBump = finishTexture(aeBC, false, maxAniso, 2, 1);
  all.push(aerostatAlbedo, aerostatBump);

  // 6. Etched Brass Altimeter Dial (for Command Gondola 3D instruments)
  const buildDial = (label: string, unit: string, ticks: number, accent: string) => {
    const [dc, dctx] = makeCanvas(256, 256);
    dctx.fillStyle = '#151310';
    dctx.beginPath();
    dctx.arc(128, 128, 124, 0, Math.PI * 2);
    dctx.fill();

    // Brass rim
    dctx.strokeStyle = '#c59b4e';
    dctx.lineWidth = 14;
    dctx.beginPath();
    dctx.arc(128, 128, 118, 0, Math.PI * 2);
    dctx.stroke();

    // Inner track
    dctx.strokeStyle = 'rgba(215,178,108,0.45)';
    dctx.lineWidth = 2;
    dctx.beginPath();
    dctx.arc(128, 128, 92, 0, Math.PI * 2);
    dctx.stroke();

    for (let i = 0; i < ticks; i++) {
      const a = (i / ticks) * Math.PI * 1.65 + Math.PI * 0.675;
      const major = i % 5 === 0;
      const r1 = major ? 76 : 86;
      const r2 = 102;
      dctx.strokeStyle = i > ticks * 0.78 ? accent : '#e4cfa3';
      dctx.lineWidth = major ? 3.5 : 1.5;
      dctx.beginPath();
      dctx.moveTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1);
      dctx.lineTo(128 + Math.cos(a) * r2, 128 + Math.sin(a) * r2);
      dctx.stroke();
    }

    dctx.fillStyle = '#d9be89';
    dctx.font = 'bold 18px sans-serif';
    dctx.textAlign = 'center';
    dctx.fillText(label, 128, 178);
    dctx.font = '13px sans-serif';
    dctx.fillStyle = '#9f8b64';
    dctx.fillText(unit, 128, 198);

    const t = finishTexture(dc, true, maxAniso, 1, 1);
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    all.push(t);
    return t;
  };

  const brassDialAltimeter = buildDial('İRTİFA', 'KM × 1000', 25, '#d9534f');
  const brassDialCharge = buildDial('VOLTAJ', 'MV KAPASİTÖR', 25, '#59c7ff');

  // Gyroscope Horizon face
  const [gyC, gyCtx] = makeCanvas(256, 256);
  gyCtx.fillStyle = '#23364d';
  gyCtx.fillRect(0, 0, 256, 128);
  gyCtx.fillStyle = '#4a2b1c';
  gyCtx.fillRect(0, 128, 256, 128);
  gyCtx.strokeStyle = '#f2c879';
  gyCtx.lineWidth = 4;
  gyCtx.beginPath();
  gyCtx.moveTo(0, 128);
  gyCtx.lineTo(256, 128);
  gyCtx.stroke();
  for (let off of [-48, -24, 24, 48]) {
    gyCtx.lineWidth = 2;
    gyCtx.beginPath();
    gyCtx.moveTo(88, 128 + off);
    gyCtx.lineTo(168, 128 + off);
    gyCtx.stroke();
  }
  gyCtx.strokeStyle = '#c59b4e';
  gyCtx.lineWidth = 16;
  gyCtx.beginPath();
  gyCtx.arc(128, 128, 120, 0, Math.PI * 2);
  gyCtx.stroke();
  const brassDialGyro = finishTexture(gyC, true, maxAniso, 1, 1);
  brassDialGyro.wrapS = THREE.ClampToEdgeWrapping;
  brassDialGyro.wrapT = THREE.ClampToEdgeWrapping;
  all.push(brassDialGyro);

  // 7. Volumetric-style Cumulonimbus Cloud Puff Sprite
  const [clC, clCtx] = makeCanvas(256, 256);
  clCtx.clearRect(0, 0, 256, 256);
  const lobes = [
    [128, 128, 108, 0.55],
    [88, 136, 76, 0.45],
    [172, 132, 74, 0.45],
    [126, 92, 82, 0.5],
    [104, 158, 66, 0.35],
    [156, 156, 62, 0.35],
  ];
  for (const [cx, cy, r, alpha] of lobes) {
    const rg = clCtx.createRadialGradient(cx, cy - r * 0.2, r * 0.08, cx, cy, r);
    rg.addColorStop(0, `rgba(255,255,255,${alpha})`);
    rg.addColorStop(0.55, `rgba(210,215,225,${alpha * 0.55})`);
    rg.addColorStop(1, 'rgba(180,185,200,0)');
    clCtx.fillStyle = rg;
    clCtx.beginPath();
    clCtx.arc(cx, cy, r, 0, Math.PI * 2);
    clCtx.fill();
  }
  const cloudPuff = finishTexture(clC, true, 1, 1, 1);
  cloudPuff.wrapS = THREE.ClampToEdgeWrapping;
  cloudPuff.wrapT = THREE.ClampToEdgeWrapping;
  all.push(cloudPuff);

  // 8. Soft Radial Spark / Electric Glow Sprite
  const [spC, spCtx] = makeCanvas(128, 128);
  const srg = spCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
  srg.addColorStop(0, 'rgba(255,255,255,1)');
  srg.addColorStop(0.25, 'rgba(120,210,255,0.85)');
  srg.addColorStop(0.6, 'rgba(40,120,255,0.28)');
  srg.addColorStop(1, 'rgba(0,40,120,0)');
  spCtx.fillStyle = srg;
  spCtx.fillRect(0, 0, 128, 128);
  const sparkGlow = finishTexture(spC, true, 1, 1, 1);
  sparkGlow.wrapS = THREE.ClampToEdgeWrapping;
  sparkGlow.wrapT = THREE.ClampToEdgeWrapping;
  all.push(sparkGlow);

  return {
    steelAlbedo,
    steelBump,
    copperAlbedo,
    copperBump,
    gratingAlbedo,
    gratingAlpha,
    faradayAlbedo,
    faradayBump,
    aerostatAlbedo,
    aerostatBump,
    brassDialAltimeter,
    brassDialGyro,
    brassDialCharge,
    cloudPuff,
    sparkGlow,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
