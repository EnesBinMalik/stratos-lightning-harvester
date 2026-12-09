import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type {
  DeckPlatform,
  GrappleAnchor,
  RailingSegment,
  StationInteractable,
  StationLayerId,
} from './types';

export interface CapacitorBankVisual {
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  heatRingMat: THREE.MeshStandardMaterial;
  topPos: THREE.Vector3;
}

export interface StationBuildResult {
  root: THREE.Group;
  platforms: DeckPlatform[];
  railings: RailingSegment[];
  interactables: StationInteractable[];
  grappleAnchors: GrappleAnchor[];
  turbineRotors: THREE.Object3D[];
  spireTips: THREE.Vector3[];
  capacitorBanks: CapacitorBankVisual[];
  elevatorCar: THREE.Group;
  transmitterDish: THREE.Group;
  microwaveBeam: THREE.Mesh;
  microwaveBeamMat: THREE.MeshBasicMaterial;
  gondolaAltNeedle: THREE.Object3D;
  gondolaGyroDisc: THREE.Object3D;
  gondolaChargeNeedle: THREE.Object3D;
  warningBeaconMats: THREE.MeshStandardMaterial[];
  updateVisuals: (
    time: number,
    dt: number,
    windIntensity: number,
    capCharges: number[],
    capHeats: number[],
    altitudeMeters: number,
    pitchRad: number,
    rollRad: number,
    beamActive: boolean,
  ) => void;
}

export function buildAnatoliaZenithStation(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
): StationBuildResult {
  const root = new THREE.Group();
  root.name = 'AnatoliaZenithStation';

  const platforms: DeckPlatform[] = [];
  const railings: RailingSegment[] = [];
  const interactables: StationInteractable[] = [];
  const grappleAnchors: GrappleAnchor[] = [];
  const turbineRotors: THREE.Object3D[] = [];
  const spireTips: THREE.Vector3[] = [];
  const capacitorBanks: CapacitorBankVisual[] = [];
  const warningBeaconMats: THREE.MeshStandardMaterial[] = [];

  // ── Shared Calibrated PBR Materials ──
  const steelDarkMat = new THREE.MeshStandardMaterial({
    color: 0x3a424d,
    map: textures.steelAlbedo,
    bumpMap: textures.steelBump,
    bumpScale: 0.08,
    metalness: 0.78,
    roughness: 0.44,
  });

  const steelTrimMat = new THREE.MeshStandardMaterial({
    color: 0x5d6775,
    metalness: 0.85,
    roughness: 0.28,
  });

  const gratingMat = new THREE.MeshStandardMaterial({
    color: 0x6b7582,
    map: textures.gratingAlbedo,
    alphaMap: textures.gratingAlpha,
    alphaTest: 0.35,
    metalness: 0.72,
    roughness: 0.52,
    side: THREE.DoubleSide,
  });

  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xd9844e,
    map: textures.copperAlbedo,
    bumpMap: textures.copperBump,
    bumpScale: 0.12,
    metalness: 0.9,
    roughness: 0.22,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc9a04e,
    metalness: 0.92,
    roughness: 0.2,
  });

  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0xd7d2c8,
    metalness: 0.08,
    roughness: 0.35,
  });

  const aerostatMat = new THREE.MeshStandardMaterial({
    color: 0xe6dccb,
    map: textures.aerostatAlbedo,
    bumpMap: textures.aerostatBump,
    bumpScale: 0.15,
    metalness: 0.22,
    roughness: 0.68,
  });

  const glassFloorMat = new THREE.MeshPhysicalMaterial({
    color: 0x8bb6d4,
    metalness: 0.08,
    roughness: 0.08,
    transparent: true,
    opacity: isSoftwareGl ? 0.32 : 0.38,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    depthWrite: false,
  });

  const glassCylinderMat = new THREE.MeshPhysicalMaterial({
    color: 0x99d6ff,
    metalness: 0.05,
    roughness: 0.1,
    transparent: true,
    opacity: 0.28,
    clearcoat: 0.9,
    depthWrite: false,
  });

  const cableMat = new THREE.MeshStandardMaterial({
    color: 0x292f38,
    metalness: 0.88,
    roughness: 0.38,
  });

  const warmLampMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b3,
    emissive: 0xffa844,
    emissiveIntensity: 2.2,
    roughness: 0.3,
  });

  const hazardMat = new THREE.MeshStandardMaterial({
    color: 0xb57b24,
    metalness: 0.35,
    roughness: 0.55,
  });

  const shadowCast = !isSoftwareGl;

  // Helpers
  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    cast = shadowCast,
    receive = true,
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    parent.add(m);
    return m;
  };

  const addBeamBetween = (
    parent: THREE.Object3D,
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    radius: number,
    mat: THREE.Material,
    radialSegments = 8,
  ) => {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    const geom = new THREE.CylinderGeometry(radius, radius, len, radialSegments);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.castShadow = shadowCast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const addRailing = (
    parent: THREE.Object3D,
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    y: number,
    layer: StationLayerId,
    height = 1.15,
  ) => {
    railings.push({ x1, z1, x2, z2, y, layer });
    const p1 = new THREE.Vector3(x1, y + height, z1);
    const p2 = new THREE.Vector3(x2, y + height, z2);
    addBeamBetween(parent, p1, p2, 0.06, brassMat, 6);
    const pm1 = new THREE.Vector3(x1, y + height * 0.52, z1);
    const pm2 = new THREE.Vector3(x2, y + height * 0.52, z2);
    addBeamBetween(parent, pm1, pm2, 0.035, steelTrimMat, 6);

    const dist = Math.hypot(x2 - x1, z2 - z1);
    const posts = Math.max(2, Math.round(dist / 3.2) + 1);
    for (let i = 0; i < posts; i++) {
      const t = i / (posts - 1);
      const px = THREE.MathUtils.lerp(x1, x2, t);
      const pz = THREE.MathUtils.lerp(z1, z2, t);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, height, 6), steelTrimMat);
      post.position.set(px, y + height * 0.5, pz);
      parent.add(post);
    }
  };

  const addGrappleAnchor = (parent: THREE.Object3D, id: string, pos: THREE.Vector3, layer: StationLayerId) => {
    const g = new THREE.Group();
    g.position.copy(pos);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.5, 8), steelDarkMat);
    g.add(base);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xffcf6e,
      emissive: 0xd98a1e,
      emissiveIntensity: 0.9,
      metalness: 0.85,
      roughness: 0.25,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.09, 8, 18), ringMat);
    ring.position.y = 0.42;
    g.add(ring);
    parent.add(g);
    grappleAnchors.push({ id, position: pos.clone().add(new THREE.Vector3(0, 0.4, 0)), layer, ringMesh: ring });
  };

  const addLampFixture = (parent: THREE.Object3D, x: number, y: number, z: number) => {
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.35, 0.32, 8), steelDarkMat);
    housing.position.set(x, y, z);
    parent.add(housing);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), warmLampMat);
    bulb.position.set(x, y - 0.14, z);
    parent.add(bulb);
  };

  // ═══════════════════════════════════════════════════════════════
  // CENTRAL STRUCTURAL SPINE & HYDRAULIC ELEVATOR SHAFT (y = -4 .. 62)
  // ═══════════════════════════════════════════════════════════════
  const spineGroup = new THREE.Group();
  root.add(spineGroup);

  const shaftOffset = 2.6;
  const shaftCorners: [number, number][] = [
    [-shaftOffset, -shaftOffset],
    [shaftOffset, -shaftOffset],
    [shaftOffset, shaftOffset],
    [-shaftOffset, shaftOffset],
  ];

  // Four monumental corner truss columns spanning entire station height
  for (const [cx, cz] of shaftCorners) {
    addBeamBetween(
      spineGroup,
      new THREE.Vector3(cx, -4, cz),
      new THREE.Vector3(cx, 62, cz),
      0.34,
      steelDarkMat,
      10,
    );
    // Vertical thick copper power conduits hugging each shaft corner
    addBeamBetween(
      spineGroup,
      new THREE.Vector3(cx * 1.18, 2, cz * 1.18),
      new THREE.Vector3(cx * 1.18, 60.5, cz * 1.18),
      0.16,
      copperMat,
      8,
    );
  }

  // Diagonal X-bracing between layers along shaft sides (leaving +Z and -Z doors clear at landings)
  const deckHeights = [0, 14, 28, 44, 60];
  for (let i = 0; i < deckHeights.length - 1; i++) {
    const y0 = deckHeights[i] + 3.4;
    const y1 = deckHeights[i + 1] - 0.6;
    const midY = (y0 + y1) * 0.5;
    for (const sx of [-shaftOffset, shaftOffset]) {
      addBeamBetween(spineGroup, new THREE.Vector3(sx, y0, -shaftOffset), new THREE.Vector3(sx, midY, shaftOffset), 0.1, steelTrimMat, 6);
      addBeamBetween(spineGroup, new THREE.Vector3(sx, y0, shaftOffset), new THREE.Vector3(sx, midY, -shaftOffset), 0.1, steelTrimMat, 6);
      addBeamBetween(spineGroup, new THREE.Vector3(sx, midY, -shaftOffset), new THREE.Vector3(sx, y1, shaftOffset), 0.1, steelTrimMat, 6);
      addBeamBetween(spineGroup, new THREE.Vector3(sx, midY, shaftOffset), new THREE.Vector3(sx, y1, -shaftOffset), 0.1, steelTrimMat, 6);
    }
  }

  // Open steel hydraulic elevator car
  const elevatorCar = new THREE.Group();
  elevatorCar.position.set(0, 0, 0);
  addBox(elevatorCar, 4.4, 0.35, 4.4, 0, -0.17, 0, steelDarkMat);
  const elFloor = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 4.0), gratingMat);
  elFloor.rotation.x = -Math.PI / 2;
  elFloor.position.y = 0.02;
  elevatorCar.add(elFloor);
  for (const [cx, cz] of [[-2.0, -2.0], [2.0, -2.0], [2.0, 2.0], [-2.0, 2.0]]) {
    addBox(elevatorCar, 0.14, 3.0, 0.14, cx, 1.5, cz, brassMat, false, false);
  }
  addBox(elevatorCar, 4.3, 0.2, 4.3, 0, 3.05, 0, steelTrimMat, false, false);
  addLampFixture(elevatorCar, 0, 2.9, 0);
  root.add(elevatorCar);

  // Add elevator call switch on each of the 5 decks
  deckHeights.forEach((y, idx) => {
    const layerId = (idx + 1) as StationLayerId;
    const callGroup = new THREE.Group();
    callGroup.position.set(3.25, y, 2.9);
    addBox(callGroup, 0.55, 1.4, 0.38, 0, 0.7, 0, steelDarkMat);
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xffd27a,
      emissive: 0xff9e2c,
      emissiveIntensity: 1.5,
      roughness: 0.3,
    });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), lampMat);
    lamp.position.set(0, 1.25, 0.2);
    callGroup.add(lamp);
    root.add(callGroup);

    interactables.push({
      id: `elevator_${layerId}`,
      kind: 'elevator',
      layer: layerId,
      position: new THREE.Vector3(3.25, y + 1.0, 2.9),
      radius: 2.8,
      state: 1,
      needsAction: false,
      lampMesh: lamp,
      targetLayer: ((layerId % 5) + 1) as StationLayerId,
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // LAYER 1 (y = 0): ANA UÇUŞ GÜVERTESİ VE KOMUTA KÖPRÜSÜ
  // (The Command Gondola — Glass Floor overlooking 12km clouds)
  // ═══════════════════════════════════════════════════════════════
  const l1 = new THREE.Group();
  l1.position.y = 0;
  root.add(l1);

  // Outer solid steel ring platform surrounding the central glass abyss window
  addBox(l1, 24, 0.65, 5.2, 0, -0.35, 9.6, steelDarkMat); // Forward (+Z) deck
  addBox(l1, 24, 0.65, 5.2, 0, -0.35, -9.6, steelDarkMat); // Aft (-Z) deck
  addBox(l1, 5.2, 0.65, 14.0, -9.4, -0.35, 0, steelDarkMat); // Port (-X) deck
  addBox(l1, 5.2, 0.65, 14.0, 9.4, -0.35, 0, steelDarkMat); // Starboard (+X) deck

  // Cross steel structural ribs supporting the glass floor
  addBox(l1, 14.2, 0.45, 0.65, 0, -0.28, 3.8, steelTrimMat);
  addBox(l1, 14.2, 0.45, 0.65, 0, -0.28, -3.8, steelTrimMat);
  addBox(l1, 0.65, 0.45, 14.2, 4.2, -0.28, 0, steelTrimMat);
  addBox(l1, 0.65, 0.45, 14.2, -4.2, -0.28, 0, steelTrimMat);

  // Reinforced panoramic glass floor (12km drop visible right under your boots!)
  const glassFloor = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 14.0), glassFloorMat);
  glassFloor.rotation.x = -Math.PI / 2;
  glassFloor.position.y = -0.02;
  glassFloor.renderOrder = 2;
  l1.add(glassFloor);

  // Suspended underside keel truss below gondola
  for (const [kx, kz] of [[-11, -11], [11, -11], [11, 11], [-11, 11]]) {
    addBeamBetween(l1, new THREE.Vector3(kx, -0.5, kz), new THREE.Vector3(0, -6.2, 0), 0.24, steelDarkMat, 8);
  }
  const keelPod = new THREE.Mesh(new THREE.ConeGeometry(2.2, 4.2, 8), copperMat);
  keelPod.rotation.x = Math.PI;
  keelPod.position.set(0, -7.8, 0);
  l1.add(keelPod);

  // Gondola perimeter structural ribs & partial roof ring framing the sunset
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const rx = Math.cos(a) * 11.8;
    const rz = Math.sin(a) * 11.8;
    addBeamBetween(l1, new THREE.Vector3(rx, 0, rz), new THREE.Vector3(rx * 0.92, 5.8, rz * 0.92), 0.28, steelDarkMat, 8);
    addBeamBetween(l1, new THREE.Vector3(rx * 0.92, 5.8, rz * 0.92), new THREE.Vector3(rx * 0.45, 13.6, rz * 0.45), 0.26, steelTrimMat, 8);
    addLampFixture(l1, rx * 0.82, 5.2, rz * 0.82);
  }

  // Forward panoramic glass railing/canopy frame
  addRailing(l1, -11.6, 11.8, 11.6, 11.8, 0, 1);
  addRailing(l1, -11.6, -11.8, 11.6, -11.8, 0, 1);
  addRailing(l1, -11.6, -11.8, -11.6, 11.8, 0, 1);
  addRailing(l1, 11.6, -11.8, 11.6, 11.8, 0, 1);

  // Gondola main brass instrument console (+Z facing sunset horizon)
  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(0, 0, 9.5);
  addBox(consoleGroup, 6.8, 1.15, 1.4, 0, 0.58, 0, steelDarkMat);
  addBox(consoleGroup, 7.0, 0.14, 1.55, 0, 1.2, 0, brassMat);

  // 3 Physical Brass Dials on the bridge console (Altimeter, Gyroscope Horizon, Capacitor Voltage)
  const makeBrassGauge = (x: number, tex: THREE.Texture) => {
    const g = new THREE.Group();
    g.position.set(x, 1.68, 0.15);
    g.rotation.x = -0.35;
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.72, 0.24, 24), brassMat);
    bezel.rotation.x = Math.PI / 2;
    g.add(bezel);
    const face = new THREE.Mesh(
      new THREE.CircleGeometry(0.58, 24),
      new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0xffe4aa,
        emissiveMap: tex,
        emissiveIntensity: 0.45,
        roughness: 0.35,
      }),
    );
    face.position.z = -0.13;
    face.rotation.y = Math.PI;
    g.add(face);
    consoleGroup.add(g);
    return g;
  };

  const altGauge = makeBrassGauge(-1.8, textures.brassDialAltimeter);
  const gondolaAltNeedle = new THREE.Group();
  gondolaAltNeedle.position.z = -0.15;
  const altNeedleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 0.02), new THREE.MeshBasicMaterial({ color: 0xff5a3d }));
  altNeedleMesh.position.y = 0.18;
  gondolaAltNeedle.add(altNeedleMesh);
  altGauge.add(gondolaAltNeedle);

  const gyroGauge = makeBrassGauge(0, textures.brassDialGyro);
  const gondolaGyroDisc = gyroGauge.children[1]; // rotate disc face with station roll!

  const chgGauge = makeBrassGauge(1.8, textures.brassDialCharge);
  const gondolaChargeNeedle = new THREE.Group();
  gondolaChargeNeedle.position.z = -0.15;
  const chgNeedleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 0.02), new THREE.MeshBasicMaterial({ color: 0x62d4ff }));
  chgNeedleMesh.position.y = 0.18;
  gondolaChargeNeedle.add(chgNeedleMesh);
  chgGauge.add(gondolaChargeNeedle);

  l1.add(consoleGroup);

  // Exterior warm light inside gondola
  const gondolaLight = new THREE.PointLight(0xffb566, 26, 26, 1.4);
  gondolaLight.position.set(0, 4.6, 5.5);
  l1.add(gondolaLight);

  platforms.push({
    minX: -11.7,
    maxX: 11.7,
    minZ: -11.7,
    maxZ: 11.7,
    y: 0,
    layer: 1,
    isGlass: true,
    isExposed: false,
    hasRailing: true,
  });

  // ═══════════════════════════════════════════════════════════════
  // LAYER 2 (y = 14): DEV KAPASİTÖR GALERİSİ VE BAKIR İLETİM TÜNELLERİ
  // (The Capacitor Vault — 3 Giant Storage Banks, Breakers & Cooling Vents)
  // ═══════════════════════════════════════════════════════════════
  const l2 = new THREE.Group();
  l2.position.y = 14;
  root.add(l2);

  // Industrial hexagonal/square gallery deck
  addBox(l2, 30, 0.8, 30, 0, -0.4, 0, steelDarkMat);
  const l2Grate = new THREE.Mesh(new THREE.PlaneGeometry(28.5, 28.5), gratingMat);
  l2Grate.rotation.x = -Math.PI / 2;
  l2Grate.position.y = 0.02;
  l2.add(l2Grate);

  addRailing(l2, -14.6, 14.6, 14.6, 14.6, 14, 2);
  addRailing(l2, -14.6, -14.6, 14.6, -14.6, 14, 2);
  addRailing(l2, -14.6, -14.6, -14.6, 14.6, 14, 2);
  addRailing(l2, 14.6, -14.6, 14.6, 14.6, 14, 2);

  const bankPositions: [number, number, string][] = [
    [-9.5, -8.5, 'bank_a'],
    [9.5, -8.5, 'bank_b'],
    [0, 10.2, 'bank_c'],
  ];

  bankPositions.forEach(([bx, bz, bid], idx) => {
    const bank = new THREE.Group();
    bank.position.set(bx, 0, bz);

    // Heavy steel pedestal & copper collar
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.9, 1.4, 16), steelDarkMat);
    base.position.y = 0.7;
    base.castShadow = shadowCast;
    bank.add(base);

    const botRing = new THREE.Mesh(new THREE.TorusGeometry(3.15, 0.35, 10, 24), copperMat);
    botRing.rotation.x = Math.PI / 2;
    botRing.position.y = 1.6;
    bank.add(botRing);

    // Inner glowing plasma energy core
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x3ec6ff,
      emissive: 0x1c9dff,
      emissiveIntensity: 1.8,
      roughness: 0.15,
      metalness: 0.1,
    });
    const coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 9.2, 16), coreMat);
    coreMesh.position.y = 6.2;
    bank.add(coreMesh);

    // Helical copper induction rings around the core
    for (let r = 0; r < 5; r++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.22, 8, 22), copperMat);
      coil.rotation.x = Math.PI / 2;
      coil.position.y = 2.6 + r * 1.85;
      bank.add(coil);
    }

    // Heat warning collar ring
    const heatRingMat = new THREE.MeshStandardMaterial({
      color: 0x45281c,
      emissive: 0xff3b1f,
      emissiveIntensity: 0.1,
      roughness: 0.3,
    });
    const heatRing = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.18, 8, 24), heatRingMat);
    heatRing.rotation.x = Math.PI / 2;
    heatRing.position.y = 10.6;
    bank.add(heatRing);

    // Outer glass containment cylinder
    const glassCyl = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 9.2, 20, 1, true), glassCylinderMat);
    glassCyl.position.y = 6.2;
    glassCyl.renderOrder = 3;
    bank.add(glassCyl);

    // Top collector cap
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.4, 1.6, 16), steelDarkMat);
    cap.position.y = 11.5;
    bank.add(cap);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.6, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), copperMat);
    dome.position.y = 12.2;
    bank.add(dome);

    // 4 vertical cage ribs
    for (let k = 0; k < 4; k++) {
      const ka = (k / 4) * Math.PI * 2 + Math.PI / 4;
      addBeamBetween(
        bank,
        new THREE.Vector3(Math.cos(ka) * 3.1, 1.2, Math.sin(ka) * 3.1),
        new THREE.Vector3(Math.cos(ka) * 3.1, 11.4, Math.sin(ka) * 3.1),
        0.16,
        steelTrimMat,
        6,
      );
    }

    l2.add(bank);

    // Overhead copper busbar connecting bank top to central spine
    addBeamBetween(
      l2,
      new THREE.Vector3(bx, 11.8, bz),
      new THREE.Vector3(0, 12.6, 0),
      0.26,
      copperMat,
      8,
    );

    capacitorBanks.push({
      coreMesh,
      coreMat,
      heatRingMat,
      topPos: new THREE.Vector3(bx, 14 + 12.2, bz),
    });

    // Interactive Grounding / Storage Breaker Lever facing deck center
    const toCenter = new THREE.Vector3(-bx, 0, -bz).normalize();
    const perp = new THREE.Vector3(-toCenter.z, 0, toCenter.x);
    const brPos = new THREE.Vector3(bx, 0, bz).addScaledVector(toCenter, 4.35).addScaledVector(perp, -1.1);
    const brGroup = new THREE.Group();
    brGroup.position.copy(brPos);
    brGroup.lookAt(new THREE.Vector3(0, 0, 0));
    addBox(brGroup, 0.9, 1.6, 0.65, 0, 0.8, 0, steelDarkMat);
    const leverPivot = new THREE.Group();
    leverPivot.position.set(0, 1.15, 0.35);
    leverPivot.rotation.x = -0.55; // storing by default
    addBox(leverPivot, 0.14, 0.85, 0.14, 0, 0.35, 0, copperMat);
    addBox(leverPivot, 0.42, 0.14, 0.14, 0, 0.78, 0, hazardMat);
    brGroup.add(leverPivot);

    const brLampMat = new THREE.MeshStandardMaterial({
      color: 0x62d4ff,
      emissive: 0x26b0ff,
      emissiveIntensity: 2.0,
    });
    const brLamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), brLampMat);
    brLamp.position.set(0, 1.72, 0);
    brGroup.add(brLamp);
    l2.add(brGroup);

    interactables.push({
      id: `breaker_${idx}`,
      kind: 'breaker',
      layer: 2,
      position: new THREE.Vector3(brPos.x, 14 + 1.1, brPos.z),
      radius: 2.8,
      state: 1,
      storing: true,
      needsAction: false,
      leverPivot,
      lampMesh: brLamp,
    });

    // Interactive Cooling Vent Wheel beside the breaker
    const vtPos = new THREE.Vector3(bx, 0, bz).addScaledVector(toCenter, 4.35).addScaledVector(perp, 1.2);
    const vtGroup = new THREE.Group();
    vtGroup.position.copy(vtPos);
    vtGroup.lookAt(new THREE.Vector3(0, 0, 0));
    addBox(vtGroup, 0.75, 1.35, 0.6, 0, 0.68, 0, steelTrimMat);
    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(0, 1.05, 0.4);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.06, 8, 16), new THREE.MeshStandardMaterial({ color: 0xb8382a, metalness: 0.6, roughness: 0.35 }));
    wheelPivot.add(rim);
    addBox(wheelPivot, 0.68, 0.07, 0.07, 0, 0, 0, brassMat);
    addBox(wheelPivot, 0.07, 0.68, 0.07, 0, 0, 0, brassMat);
    vtGroup.add(wheelPivot);

    const vtLampMat = new THREE.MeshStandardMaterial({
      color: 0x444444,
      emissive: 0xff3b1f,
      emissiveIntensity: 0.1,
    });
    const vtLamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), vtLampMat);
    vtLamp.position.set(0, 1.48, 0);
    vtGroup.add(vtLamp);
    l2.add(vtGroup);

    interactables.push({
      id: `vent_${bid}`,
      kind: 'vent',
      layer: 2,
      position: new THREE.Vector3(vtPos.x, 14 + 1.0, vtPos.z),
      radius: 2.8,
      state: 0,
      needsAction: false,
      wheelPivot,
      lampMesh: vtLamp,
    });
  });

  // Electric cyan vault ambience light
  const vaultLight = new THREE.PointLight(0x4fc3ff, 34, 34, 1.3);
  vaultLight.position.set(0, 8.5, 0);
  l2.add(vaultLight);

  // Corner vertical struts supporting Layer 3
  for (const [sx, sz] of [[-14, -14], [14, -14], [14, 14], [-14, 14]]) {
    addBeamBetween(l2, new THREE.Vector3(sx, 0, sz), new THREE.Vector3(sx * 0.92, 14, sz * 0.92), 0.36, steelDarkMat, 8);
    addLampFixture(l2, sx * 0.85, 6.5, sz * 0.85);
  }

  platforms.push({
    minX: -14.7,
    maxX: 14.7,
    minZ: -14.7,
    maxZ: 14.7,
    y: 14,
    layer: 2,
    isExposed: false,
    hasRailing: true,
  });

  // ═══════════════════════════════════════════════════════════════
  // LAYER 3 (y = 28): KALDIRMA BALONLARI VE ÜST İSKELE AĞI
  // (The Aerostat Rigging — 4 Colossal Lifting Balloons, Catwalks, Turbines & Cables)
  // ═══════════════════════════════════════════════════════════════
  const l3 = new THREE.Group();
  l3.position.y = 28;
  root.add(l3);

  // Central hub deck
  addBox(l3, 24, 0.75, 24, 0, -0.38, 0, steelDarkMat);
  const l3Grate = new THREE.Mesh(new THREE.PlaneGeometry(23, 23), gratingMat);
  l3Grate.rotation.x = -Math.PI / 2;
  l3Grate.position.y = 0.02;
  l3.add(l3Grate);

  platforms.push({
    minX: -11.8,
    maxX: 11.8,
    minZ: -11.8,
    maxZ: 11.8,
    y: 28,
    layer: 3,
    isExposed: true,
    hasRailing: true,
  });

  // Sculpted LatheGeometry profile for the 4 giant rigid lifting aerostats
  const balloonPts: THREE.Vector2[] = [];
  const segs = 18;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs; // 0 = nose, 1 = tail
    const y = (t - 0.5) * 44;
    const profile = Math.sin(Math.pow(t, 0.85) * Math.PI) * 8.4;
    balloonPts.push(new THREE.Vector2(Math.max(0.05, profile), y));
  }
  const balloonGeom = new THREE.LatheGeometry(balloonPts, 24);
  balloonGeom.rotateX(Math.PI / 2); // orient along Z axis

  const aerostatCoords: [number, number, number][] = [
    [-25, 4, 0],
    [25, 4, 0],
    [0, 4, -25],
    [0, 4, 25],
  ];

  aerostatCoords.forEach(([ax, ay, az], idx) => {
    const isX = Math.abs(ax) > 0;
    const bGroup = new THREE.Group();
    bGroup.position.set(ax, ay, az);
    if (!isX) bGroup.rotation.y = Math.PI / 2;

    const hull = new THREE.Mesh(balloonGeom, aerostatMat);
    hull.castShadow = shadowCast;
    hull.receiveShadow = true;
    bGroup.add(hull);

    // Armored nose & tail brass caps
    const nose = new THREE.Mesh(new THREE.ConeGeometry(2.2, 3.8, 12), brassMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 22.8;
    bGroup.add(nose);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(1.8, 3.2, 12), steelDarkMat);
    tail.rotation.x = -Math.PI / 2;
    tail.position.z = -22.5;
    bGroup.add(tail);

    // Copper structural Faraday harness hoops hugging the balloon
    for (const hz of [-12, -4, 4, 12]) {
      const r = Math.abs(hz) > 8 ? 6.9 : 8.35;
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(r, 0.24, 8, 28), copperMat);
      hoop.position.z = hz;
      bGroup.add(hoop);
    }

    // Stabilizer tail fins
    for (let f = 0; f < 4; f++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.8, 8.2), steelDarkMat);
      const fa = (f / 4) * Math.PI * 2;
      fin.position.set(Math.cos(fa) * 5.2, Math.sin(fa) * 5.2, -16.2);
      fin.rotation.z = fa + Math.PI / 2;
      bGroup.add(fin);
    }

    // Red/amber aviation marker light on top
    const bcnMat = new THREE.MeshStandardMaterial({
      color: 0xff5a3d,
      emissive: 0xff3b1f,
      emissiveIntensity: 2.4,
    });
    warningBeaconMats.push(bcnMat);
    const bcn = new THREE.Mesh(new THREE.SphereGeometry(0.48, 8, 8), bcnMat);
    bcn.position.set(0, 8.8, 0);
    bGroup.add(bcn);

    l3.add(bGroup);

    // Narrow open steel maintenance catwalk reaching out to this balloon!
    const sign = isX ? Math.sign(ax) : Math.sign(az);
    const cwLen = 10.5;
    const cwCenter = 11.8 + cwLen * 0.5;
    if (isX) {
      addBox(l3, cwLen, 0.35, 3.4, sign * cwCenter, -0.18, 0, steelDarkMat);
      const gr = new THREE.Mesh(new THREE.PlaneGeometry(cwLen - 0.3, 3.1), gratingMat);
      gr.rotation.x = -Math.PI / 2;
      gr.position.set(sign * cwCenter, 0.02, 0);
      l3.add(gr);
      addRailing(l3, sign * 11.8, -1.6, sign * (11.8 + cwLen), -1.6, 28, 3);
      addRailing(l3, sign * 11.8, 1.6, sign * (11.8 + cwLen), 1.6, 28, 3);
      platforms.push({
        minX: sign > 0 ? 11.5 : -(11.8 + cwLen),
        maxX: sign > 0 ? 11.8 + cwLen : -11.5,
        minZ: -1.7,
        maxZ: 1.7,
        y: 28,
        layer: 3,
        isExposed: true,
        hasRailing: true,
      });
    } else {
      addBox(l3, 3.4, 0.35, cwLen, 0, -0.18, sign * cwCenter, steelDarkMat);
      const gr = new THREE.Mesh(new THREE.PlaneGeometry(3.1, cwLen - 0.3), gratingMat);
      gr.rotation.x = -Math.PI / 2;
      gr.position.set(0, 0.02, sign * cwCenter);
      l3.add(gr);
      addRailing(l3, -1.6, sign * 11.8, -1.6, sign * (11.8 + cwLen), 28, 3);
      addRailing(l3, 1.6, sign * 11.8, 1.6, sign * (11.8 + cwLen), 28, 3);
      platforms.push({
        minX: -1.7,
        maxX: 1.7,
        minZ: sign > 0 ? 11.5 : -(11.8 + cwLen),
        maxZ: sign > 0 ? 11.8 + cwLen : -11.5,
        y: 28,
        layer: 3,
        isExposed: true,
        hasRailing: true,
      });
    }

    // Repairable Steel Suspension Tension Cable anchoring balloon to central upper spine
    const anchorDeck = isX
      ? new THREE.Vector3(sign * 19.8, 0.4, 0)
      : new THREE.Vector3(0, 0.4, sign * 19.8);
    const anchorUpper = isX
      ? new THREE.Vector3(sign * 10.5, 16.0, 0)
      : new THREE.Vector3(0, 16.0, sign * 10.5);

    const winch = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.75, 0.9, 10), hazardMat);
    winch.position.copy(anchorDeck);
    l3.add(winch);

    const cableIntactMesh = addBeamBetween(l3, anchorDeck, anchorUpper, 0.14, cableMat, 6);

    const cableBrokenGroup = new THREE.Group();
    cableBrokenGroup.position.copy(anchorDeck);
    cableBrokenGroup.visible = false;
    const stub = addBeamBetween(
      cableBrokenGroup,
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(isX ? -sign * 2.2 : 0, 2.8, isX ? 0 : -sign * 2.2),
      0.13,
      cableMat,
      6,
    );
    stub.castShadow = false;
    const sparkOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffc34d }),
    );
    sparkOrb.position.set(isX ? -sign * 2.2 : 0, 2.8, isX ? 0 : -sign * 2.2);
    cableBrokenGroup.add(sparkOrb);
    l3.add(cableBrokenGroup);

    const cableLampMat = new THREE.MeshStandardMaterial({
      color: 0x3bd671,
      emissive: 0x1ea84f,
      emissiveIntensity: 1.0,
    });
    const cableLamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), cableLampMat);
    cableLamp.position.set(anchorDeck.x, 1.35, anchorDeck.z);
    l3.add(cableLamp);

    interactables.push({
      id: `cable_${idx}`,
      kind: 'cable',
      layer: 3,
      position: new THREE.Vector3(anchorDeck.x, 28 + 1.0, anchorDeck.z),
      radius: 3.4,
      state: 1,
      needsAction: false,
      cableIntactMesh,
      cableBrokenGroup,
      lampMesh: cableLamp,
    });

    // Lower stabilizing diagonal steel guys from balloon down to Layer 2 hull
    addBeamBetween(
      l3,
      isX ? new THREE.Vector3(sign * 19, -1, 8) : new THREE.Vector3(8, -1, sign * 19),
      isX ? new THREE.Vector3(sign * 13, -13.5, 11) : new THREE.Vector3(11, -13.5, sign * 13),
      0.11,
      cableMat,
      6,
    );
    addBeamBetween(
      l3,
      isX ? new THREE.Vector3(sign * 19, -1, -8) : new THREE.Vector3(-8, -1, sign * 19),
      isX ? new THREE.Vector3(sign * 13, -13.5, -11) : new THREE.Vector3(-11, -13.5, sign * 13),
      0.11,
      cableMat,
      6,
    );

    // Torn balloon armor patch stations on first two aerostats (-X and +X)
    if (idx < 2) {
      const patchPos = new THREE.Vector3(sign * 17.2, 2.2, 0);
      const patchMat = new THREE.MeshStandardMaterial({
        color: 0x454e59,
        emissive: 0xff6b2b,
        emissiveIntensity: 0,
        metalness: 0.7,
        roughness: 0.4,
      });
      const patchMesh = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.1, 2.4), patchMat);
      patchMesh.position.copy(patchPos);
      l3.add(patchMesh);

      const mistGroup = new THREE.Group();
      mistGroup.position.copy(patchPos);
      mistGroup.visible = false;
      const mistMat = new THREE.MeshBasicMaterial({
        color: 0xdbeeff,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      });
      for (let m = 0; m < 3; m++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.6 + m * 0.35, 2.8, 8), mistMat);
        cone.rotation.z = sign * (Math.PI / 2);
        cone.position.x = -sign * (1.2 + m * 0.9);
        mistGroup.add(cone);
      }
      l3.add(mistGroup);

      interactables.push({
        id: `patch_${idx}`,
        kind: 'balloon_patch',
        layer: 3,
        position: new THREE.Vector3(sign * 16.2, 28 + 1.2, 0),
        radius: 3.6,
        state: 1,
        needsAction: false,
        patchMesh,
        mistGroup,
      });
    }

    // Grapple anchor at catwalk outer tip
    addGrappleAnchor(
      l3,
      `grapple_l3_${idx}`,
      isX ? new THREE.Vector3(sign * 21.4, 2.8, 0) : new THREE.Vector3(0, 2.8, sign * 21.4),
      3,
    );
  });

  // 4 High-Speed Diagonal Wind Turbines on Layer 3 outriggers
  const turbineDirs: [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  turbineDirs.forEach(([dx, dz]) => {
    const boomEnd = new THREE.Vector3(dx * 16.5, 1.5, dz * 16.5);
    addBeamBetween(l3, new THREE.Vector3(dx * 10.5, 0.2, dz * 10.5), boomEnd, 0.32, steelDarkMat, 8);
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 3.2, 12), copperMat);
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.copy(boomEnd);
    l3.add(nacelle);

    const rotor = new THREE.Group();
    rotor.position.copy(boomEnd).add(new THREE.Vector3(0, 0, 1.7));
    const hub = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.2, 10), brassMat);
    hub.rotation.x = Math.PI / 2;
    rotor.add(hub);
    for (let b = 0; b < 3; b++) {
      const bladeWrap = new THREE.Group();
      bladeWrap.rotation.z = (b / 3) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.55, 6.2, 0.14), steelTrimMat);
      blade.position.y = 3.2;
      blade.rotation.y = 0.22;
      bladeWrap.add(blade);
      rotor.add(bladeWrap);
    }
    l3.add(rotor);
    turbineRotors.push(rotor);
  });

  // Corner railings on Layer 3 hub (leaving openings for the 4 catwalks)
  for (const s of [-1, 1]) {
    addRailing(l3, -11.6, s * 11.6, -2.0, s * 11.6, 28, 3);
    addRailing(l3, 2.0, s * 11.6, 11.6, s * 11.6, 28, 3);
    addRailing(l3, s * 11.6, -11.6, s * 11.6, -2.0, 28, 3);
    addRailing(l3, s * 11.6, 2.0, s * 11.6, 11.6, 28, 3);
  }

  // ═══════════════════════════════════════════════════════════════
  // LAYER 4 (y = 44): YILDIRIM PARATONER KULELERİ
  // (The Lightning Spires — 4 Soaring Copper Paratoner Towers & Fuse Boxes)
  // ═══════════════════════════════════════════════════════════════
  const l4 = new THREE.Group();
  l4.position.y = 44;
  root.add(l4);

  // Elevated open grating deck
  addBox(l4, 28, 0.7, 28, 0, -0.35, 0, steelDarkMat);
  const l4Grate = new THREE.Mesh(new THREE.PlaneGeometry(27, 27), gratingMat);
  l4Grate.rotation.x = -Math.PI / 2;
  l4Grate.position.y = 0.02;
  l4.add(l4Grate);

  addRailing(l4, -13.6, 13.6, 13.6, 13.6, 44, 4);
  addRailing(l4, -13.6, -13.6, 13.6, -13.6, 44, 4);
  addRailing(l4, -13.6, -13.6, -13.6, 13.6, 44, 4);
  addRailing(l4, 13.6, -13.6, 13.6, 13.6, 44, 4);

  platforms.push({
    minX: -13.7,
    maxX: 13.7,
    minZ: -13.7,
    maxZ: 13.7,
    y: 44,
    layer: 4,
    isExposed: true,
    hasRailing: true,
  });

  const spirePositions: [number, number][] = [
    [-11.5, -11.5],
    [11.5, -11.5],
    [11.5, 11.5],
    [-11.5, 11.5],
  ];

  spirePositions.forEach(([sx, sz], idx) => {
    const spire = new THREE.Group();
    spire.position.set(sx, 0, sz);

    // Base steel tripod pedestal
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.6, 4.2, 8), steelDarkMat);
    ped.position.y = 2.1;
    ped.castShadow = shadowCast;
    spire.add(ped);

    // Tapered soaring copper-coiled tower mast (reaches y = 44 + 38 = 82!)
    const lowerMast = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.65, 18, 12), copperMat);
    lowerMast.position.y = 13;
    lowerMast.castShadow = shadowCast;
    spire.add(lowerMast);

    const upperMast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.9, 16, 10), copperMat);
    upperMast.position.y = 29.5;
    spire.add(upperMast);

    // Ceramic insulator rings & Tesla corona toroids
    for (const ty of [7, 13, 19, 25, 31]) {
      const scale = 1 - ty / 44;
      const ins = new THREE.Mesh(new THREE.TorusGeometry(2.1 * scale + 0.6, 0.24, 8, 20), ceramicMat);
      ins.rotation.x = Math.PI / 2;
      ins.position.y = ty;
      spire.add(ins);
    }

    const crownToroid = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.38, 10, 24), brassMat);
    crownToroid.rotation.x = Math.PI / 2;
    crownToroid.position.y = 35.5;
    spire.add(crownToroid);

    const tipOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.85, 12, 12),
      new THREE.MeshStandardMaterial({
        color: 0xdff5ff,
        emissive: 0x4cc4ff,
        emissiveIntensity: 2.0,
        metalness: 0.4,
        roughness: 0.2,
      }),
    );
    tipOrb.position.y = 38.2;
    spire.add(tipOrb);

    l4.add(spire);
    spireTips.push(new THREE.Vector3(sx, 44 + 38.2, sz));

    // Heavy diagonal copper collector conduit back to central spine
    addBeamBetween(l4, new THREE.Vector3(sx, 14, sz), new THREE.Vector3(0, 15.5, 0), 0.22, copperMat, 8);

    // Interactive Spire Fuse / Coil Box facing center
    const toC = new THREE.Vector3(-sx, 0, -sz).normalize();
    const fPos = new THREE.Vector3(sx, 0, sz).addScaledVector(toC, 2.75);
    const fBox = new THREE.Group();
    fBox.position.copy(fPos);
    fBox.lookAt(new THREE.Vector3(0, 0, 0));
    addBox(fBox, 1.1, 1.85, 0.7, 0, 0.92, 0, steelDarkMat);
    const fuseGlowMat = new THREE.MeshStandardMaterial({
      color: 0x62d4ff,
      emissive: 0x29b6ff,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    const fuseGlowMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.1, 10), fuseGlowMat);
    fuseGlowMesh.position.set(0, 1.0, 0.34);
    fBox.add(fuseGlowMesh);
    l4.add(fBox);

    interactables.push({
      id: `fuse_${idx}`,
      kind: 'spire_fuse',
      layer: 4,
      position: new THREE.Vector3(fPos.x, 44 + 1.1, fPos.z),
      radius: 3.0,
      state: 1,
      needsAction: false,
      fuseGlowMesh,
    });

    // Grapple anchor mid-way up each spire for dramatic swinging
    addGrappleAnchor(l4, `grapple_l4_${idx}`, new THREE.Vector3(sx * 0.85, 8.5, sz * 0.85), 4);
  });

  // ═══════════════════════════════════════════════════════════════
  // LAYER 5 (y = 60): ZİRVE MİKRODALGA VERİCİ PLATFORMU
  // (The Zenith Transmitter — Final Boss Arena & Microwave Dish)
  // ═══════════════════════════════════════════════════════════════
  const l5 = new THREE.Group();
  l5.position.y = 60;
  root.add(l5);

  const arenaDisk = new THREE.Mesh(new THREE.CylinderGeometry(18.5, 16.2, 1.4, 24), steelDarkMat);
  arenaDisk.position.y = -0.7;
  arenaDisk.receiveShadow = true;
  arenaDisk.castShadow = shadowCast;
  l5.add(arenaDisk);

  const arenaRing = new THREE.Mesh(new THREE.TorusGeometry(18.2, 0.42, 10, 32), brassMat);
  arenaRing.rotation.x = Math.PI / 2;
  arenaRing.position.y = 0.05;
  l5.add(arenaRing);

  const l5Grate = new THREE.Mesh(new THREE.CircleGeometry(17.6, 24), gratingMat);
  l5Grate.rotation.x = -Math.PI / 2;
  l5Grate.position.y = 0.03;
  l5.add(l5Grate);

  // Diagonal trusses cradling the arena from Layer 4
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addBeamBetween(
      l5,
      new THREE.Vector3(Math.cos(a) * 16.5, -1.0, Math.sin(a) * 16.5),
      new THREE.Vector3(Math.cos(a) * 7.5, -15.6, Math.sin(a) * 7.5),
      0.34,
      steelDarkMat,
      8,
    );
    // Perimeter safety railings around the circular boss deck
    const a2 = ((i + 1) / 8) * Math.PI * 2;
    addRailing(
      l5,
      Math.cos(a) * 17.6,
      Math.sin(a) * 17.6,
      Math.cos(a2) * 17.6,
      Math.sin(a2) * 17.6,
      60,
      5,
    );
  }

  // Square approximation AABB + radial clamp handled in engine
  platforms.push({
    minX: -17.5,
    maxX: 17.5,
    minZ: -17.5,
    maxZ: 17.5,
    y: 60,
    layer: 5,
    isExposed: true,
    hasRailing: true,
  });

  // Giant Microwave Transmission Dish (offset slightly aft at z = -6 so elevator & combat space stay clear)
  const transmitterDish = new THREE.Group();
  transmitterDish.position.set(0, 0, -7.2);

  const dishBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.4, 3.2, 12), steelDarkMat);
  dishBase.position.y = 1.6;
  transmitterDish.add(dishBase);

  const dishTilt = new THREE.Group();
  dishTilt.position.set(0, 4.8, 0);
  dishTilt.rotation.x = 0.42; // aimed skyward / toward receiver horizon

  // Sculpted parabolic copper dish via LatheGeometry
  const dishPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const r = (i / 12) * 7.4;
    const dy = (r * r) * 0.068;
    dishPts.push(new THREE.Vector2(r, dy));
  }
  const dishGeom = new THREE.LatheGeometry(dishPts, 28);
  const dishMesh = new THREE.Mesh(dishGeom, copperMat);
  dishMesh.material.side = THREE.DoubleSide;
  dishTilt.add(dishMesh);

  const dishRim = new THREE.Mesh(new THREE.TorusGeometry(7.4, 0.28, 8, 28), brassMat);
  dishRim.rotation.x = Math.PI / 2;
  dishRim.position.y = 7.4 * 7.4 * 0.068;
  dishTilt.add(dishRim);

  // Tripod emitter horn
  for (let t = 0; t < 3; t++) {
    const ta = (t / 3) * Math.PI * 2;
    addBeamBetween(
      dishTilt,
      new THREE.Vector3(Math.cos(ta) * 5.6, 2.2, Math.sin(ta) * 5.6),
      new THREE.Vector3(0, 8.2, 0),
      0.16,
      steelTrimMat,
      6,
    );
  }
  const emitterCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 14, 14),
    new THREE.MeshStandardMaterial({
      color: 0xffe8a3,
      emissive: 0x4fc8ff,
      emissiveIntensity: 2.5,
    }),
  );
  emitterCore.position.y = 8.4;
  dishTilt.add(emitterCore);

  // Giant Microwave Transmission Beam column (visible when firing!)
  const microwaveBeamMat = new THREE.MeshBasicMaterial({
    color: 0x7be2ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const microwaveBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.8, 240, 16, 1, true), microwaveBeamMat);
  microwaveBeam.position.y = 128;
  microwaveBeam.visible = false;
  dishTilt.add(microwaveBeam);

  transmitterDish.add(dishTilt);
  l5.add(transmitterDish);

  // Interactive Transmitter Firing Console (+Z in front of dish)
  const txConsole = new THREE.Group();
  txConsole.position.set(0, 0, -1.6);
  addBox(txConsole, 2.4, 1.3, 1.0, 0, 0.65, 0, steelDarkMat);
  addBox(txConsole, 2.55, 0.14, 1.15, 0, 1.35, 0, brassMat);
  const txLampMat = new THREE.MeshStandardMaterial({
    color: 0x62d4ff,
    emissive: 0x20a8ff,
    emissiveIntensity: 1.2,
  });
  const txLamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), txLampMat);
  txLamp.position.set(0, 1.72, 0);
  txConsole.add(txLamp);
  l5.add(txConsole);

  interactables.push({
    id: 'zenith_transmitter',
    kind: 'transmitter',
    layer: 5,
    position: new THREE.Vector3(0, 60 + 1.2, -1.6),
    radius: 3.4,
    state: 0,
    needsAction: false,
    lampMesh: txLamp,
  });

  // 4 Floodlight & Grapple Pylons on Layer 5 Arena
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const px = Math.cos(a) * 14.5;
    const pz = Math.sin(a) * 14.5;
    addBeamBetween(l5, new THREE.Vector3(px, 0, pz), new THREE.Vector3(px, 6.2, pz), 0.24, steelDarkMat, 8);
    addLampFixture(l5, px * 0.94, 5.9, pz * 0.94);
    addGrappleAnchor(l5, `grapple_l5_${i}`, new THREE.Vector3(px, 6.4, pz), 5);
  }

  const arenaLight = new THREE.PointLight(0xffb86c, 28, 36, 1.2);
  arenaLight.position.set(0, 9.5, 4);
  l5.add(arenaLight);

  // Per-frame animation update
  const updateVisuals = (
    time: number,
    dt: number,
    windIntensity: number,
    capCharges: number[],
    capHeats: number[],
    altitudeMeters: number,
    pitchRad: number,
    rollRad: number,
    beamActive: boolean,
  ) => {
    // Spin wind turbines aggressively with storm gusts
    const spinSpeed = 2.6 + windIntensity * 7.8;
    for (let i = 0; i < turbineRotors.length; i++) {
      turbineRotors[i].rotation.z += dt * (spinSpeed + (i % 2) * 0.45);
    }

    // Update Capacitor Vault core glow & heat collars
    for (let i = 0; i < capacitorBanks.length; i++) {
      const bank = capacitorBanks[i];
      const chg = capCharges[i] ?? 0.4;
      const heat = capHeats[i] ?? 0.1;
      const pulse = 1 + Math.sin(time * (4 + chg * 10) + i * 2) * 0.08;
      bank.coreMesh.scale.set(0.65 + chg * 0.45, 1, 0.65 + chg * 0.45);
      bank.coreMat.emissiveIntensity = (0.45 + chg * 3.2) * pulse;
      if (heat > 0.65) {
        bank.coreMat.emissive.setHex(0xff5b2e);
      } else {
        bank.coreMat.emissive.setHex(0x1da8ff);
      }
      bank.heatRingMat.emissiveIntensity = heat * 3.5 * (heat > 0.7 ? (0.6 + 0.4 * Math.sin(time * 12)) : 1);
    }

    // Command Gondola physical brass needles
    const altNorm = THREE.MathUtils.clamp((altitudeMeters - 10400) / 2200, 0, 1);
    gondolaAltNeedle.rotation.z = THREE.MathUtils.lerp(2.1, -2.1, altNorm);
    gondolaGyroDisc.rotation.z = -rollRad * 2.5;
    gondolaGyroDisc.position.y = THREE.MathUtils.clamp(pitchRad * 0.9, -0.18, 0.18);
    const avgChg = capCharges.reduce((a, b) => a + b, 0) / Math.max(1, capCharges.length);
    gondolaChargeNeedle.rotation.z = THREE.MathUtils.lerp(2.1, -2.1, avgChg);

    // Aerostat warning beacons
    const bcnPulse = 0.8 + Math.max(0, Math.sin(time * 3.2)) * 2.6;
    for (let i = 0; i < warningBeaconMats.length; i++) {
      warningBeaconMats[i].emissiveIntensity = bcnPulse;
    }

    // Whip broken cables in the wind
    for (const item of interactables) {
      if (item.kind === 'cable' && item.cableBrokenGroup && item.cableBrokenGroup.visible) {
        item.cableBrokenGroup.rotation.z = Math.sin(time * 11 + item.position.x) * 0.28 * (0.4 + windIntensity);
        item.cableBrokenGroup.rotation.x = Math.cos(time * 9 + item.position.z) * 0.22 * (0.4 + windIntensity);
      }
      if (item.kind === 'balloon_patch' && item.mistGroup && item.mistGroup.visible) {
        const s = 0.85 + Math.sin(time * 16) * 0.22;
        item.mistGroup.scale.set(s, 1, s);
      }
      if (item.kind === 'transmitter' && item.lampMesh) {
        const lm = item.lampMesh.material as THREE.MeshStandardMaterial;
        const ready = avgChg >= 0.45;
        lm.emissive.setHex(beamActive ? 0xffffff : ready ? 0x3bd8ff : 0x554422);
        lm.emissiveIntensity = beamActive ? 5.0 : ready ? 1.8 + Math.sin(time * 6) * 1.1 : 0.35;
      }
    }

    // Microwave beam & subtle dish rotation
    transmitterDish.rotation.y = Math.sin(time * 0.22) * 0.45;
    microwaveBeam.visible = beamActive;
    if (beamActive) {
      const flick = 0.65 + Math.sin(time * 32) * 0.2;
      microwaveBeamMat.opacity = flick;
      microwaveBeam.scale.set(0.92 + Math.sin(time * 24) * 0.14, 1, 0.92 + Math.cos(time * 24) * 0.14);
    }
  };

  return {
    root,
    platforms,
    railings,
    interactables,
    grappleAnchors,
    turbineRotors,
    spireTips,
    capacitorBanks,
    elevatorCar,
    transmitterDish,
    microwaveBeam,
    microwaveBeamMat,
    gondolaAltNeedle,
    gondolaGyroDisc,
    gondolaChargeNeedle,
    warningBeaconMats,
    updateVisuals,
  };
}
