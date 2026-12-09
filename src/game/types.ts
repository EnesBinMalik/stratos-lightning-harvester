import type * as THREE from 'three';

export type GamePhase = 'title' | 'transition' | 'playing' | 'paused' | 'victory' | 'defeat';

export type ToolType = 'arc_lance' | 'welder' | 'grapple';

export type CameraMode = 'third_person' | 'first_person';

export type StationLayerId = 1 | 2 | 3 | 4 | 5;

export interface StationLayerMeta {
  id: StationLayerId;
  y: number;
  name: string;
  subtitle: string;
}

export const STATION_LAYERS: readonly StationLayerMeta[] = [
  {
    id: 1,
    y: 0,
    name: 'Komuta Köprüsü',
    subtitle: 'The Command Gondola',
  },
  {
    id: 2,
    y: 14,
    name: 'Kapasitör Galerisi',
    subtitle: 'The Capacitor Vault',
  },
  {
    id: 3,
    y: 28,
    name: 'Kaldırma Balonları',
    subtitle: 'The Aerostat Rigging',
  },
  {
    id: 4,
    y: 44,
    name: 'Paratoner Kuleleri',
    subtitle: 'The Lightning Spires',
  },
  {
    id: 5,
    y: 60,
    name: 'Mikrodalga Verici',
    subtitle: 'The Zenith Transmitter',
  },
] as const;

export interface DeckPlatform {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y: number;
  layer: StationLayerId;
  isGlass?: boolean;
  isExposed?: boolean;
  hasRailing?: boolean;
}

export interface RailingSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  y: number;
  layer: StationLayerId;
}

export type InteractableKind =
  | 'breaker'
  | 'vent'
  | 'cable'
  | 'balloon_patch'
  | 'spire_fuse'
  | 'transmitter'
  | 'elevator';

export interface StationInteractable {
  id: string;
  kind: InteractableKind;
  layer: StationLayerId;
  position: THREE.Vector3;
  radius: number;
  /** 0..1 integrity/progress (for cable, patch, fuse) or toggle state */
  state: number;
  /** true when currently active/damaged/needs player attention */
  needsAction: boolean;
  /** optional mode for breaker: true = store, false = ground */
  storing?: boolean;
  /** visual handles updated per frame */
  lampMesh?: THREE.Mesh;
  leverPivot?: THREE.Object3D;
  wheelPivot?: THREE.Object3D;
  cableIntactMesh?: THREE.Object3D;
  cableBrokenGroup?: THREE.Object3D;
  patchMesh?: THREE.Mesh;
  mistGroup?: THREE.Object3D;
  fuseGlowMesh?: THREE.Mesh;
  beaconMesh?: THREE.Mesh;
  /** for elevator targets */
  targetLayer?: StationLayerId;
}

export interface GrappleAnchor {
  id: string;
  position: THREE.Vector3;
  layer: StationLayerId;
  ringMesh: THREE.Mesh;
}

/** Purely physical/diegetic telemetry fed to the helmet visor optics and brass wrist gauge */
export interface DiegeticSnapshot {
  phase: GamePhase;
  altitudeMeters: number; // ~12,000m nominal, loss below 10,600m
  stationPitchRad: number;
  stationRollRad: number;
  capacitorCharge: number; // 0..1 average
  capacitorHeat: number; // 0..1 average
  suitOxygen: number; // 0..1
  staticCharge: number; // 0..1 (from nearby lightning & capacitor arcs)
  windIntensity: number; // 0..1 (higher on upper exposed decks)
  windAngleRad: number;
  rainIntensity: number; // 0..1
  tethered: boolean;
  nearRailing: boolean;
  activeTool: ToolType;
  cameraMode: CameraMode;
  currentLayer: StationLayerId;
  canInteract: boolean;
  interactGlyph: '' | 'E' | 'LMB';
  canGrapple: boolean;
  wristRaised: boolean;
  lightningFlash: number; // 0..1
  damageFlash: number; // 0..1
  beamActive: boolean;
  beamsCompleted: number; // target 3 beams + destroy Storm-Raider
  bossActive: boolean;
  bossIntegrity: number; // 0..1
  muted: boolean;
  pointerLocked: boolean;
}
