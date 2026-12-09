import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createAtmosphere, type AtmosphereSystem } from './atmosphere';
import { StratosAudio } from './audio';
import {
  buildEnesOzturkRig,
  createParasiteDrone,
  createSkyPirate,
  createStormRaiderBoss,
  type EnemyEntity,
  type PlayerRig,
  type StormRaiderBoss,
} from './entities';
import { buildAnatoliaZenithStation, type StationBuildResult } from './stationBuilder';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import {
  STATION_LAYERS,
  type CameraMode,
  type DiegeticSnapshot,
  type GamePhase,
  type StationInteractable,
  type StationLayerId,
  type ToolType,
} from './types';

// Reusable scratch vectors (Zero GC inside render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _muzzleWorld = new THREE.Vector3();
const _skyOrigin = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function closestPointOnSegment2D(
  px: number,
  pz: number,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  out: THREE.Vector3,
  y: number,
): number {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const lenSq = dx * dx + dz * dz;
  let t = 0;
  if (lenSq > 1e-6) {
    t = THREE.MathUtils.clamp(((px - x1) * dx + (pz - z1) * dz) / lenSq, 0, 1);
  }
  const cx = x1 + t * dx;
  const cz = z1 + t * dz;
  out.set(cx, y, cz);
  return Math.hypot(px - cx, pz - cz);
}

export class StratosEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: DiegeticSnapshot) => void;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private station: StationBuildResult;
  private atmosphere: AtmosphereSystem;
  private player: PlayerRig;
  private boss: StormRaiderBoss;
  private audio: StratosAudio;
  private flashLight: THREE.DirectionalLight;

  // Dynamic tether & grapple lines
  private tetherLine: THREE.Line;
  private grappleLine: THREE.Line;

  // Loop & lifecycle
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private snapshotTimer = 0;
  private contextLost = false;

  // Game phase & transition
  private phase: GamePhase = 'title';
  private transitionProgress = 0;
  private transitionStartPos = new THREE.Vector3();
  private transitionStartLook = new THREE.Vector3();

  // Player kinematics & controls
  private playerPos = new THREE.Vector3(0, 0, 5.8);
  private playerVel = new THREE.Vector3();
  private playerYaw = Math.PI; // looking slightly toward glass floor / forward bridge
  private camYaw = 0;
  private camPitch = -0.18;
  private camCurrentLook = new THREE.Vector3(0, 28, 0);
  private isGrounded = true;
  private currentLayer: StationLayerId = 1;
  private activeTool: ToolType = 'arc_lance';
  private cameraMode: CameraMode = 'third_person';
  private wristRaised = false;
  private actionPulse = 0;
  private fireCooldown = 0;
  private stepTimer = 0;
  private pointerLocked = false;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private keys = new Set<string>();
  private mouseDown = false;

  // Safety harness tether
  private tethered = false;
  private tetherAnchor = new THREE.Vector3();
  private nearRailing = false;
  private nearestRailingPt = new THREE.Vector3();

  // Grapple state
  private grappling = false;
  private grappleTarget = new THREE.Vector3();
  private bestGrappleAnchor: THREE.Vector3 | null = null;

  // Elevator travel state
  private elevatorBusy = false;
  private elevatorTargetY = 0;
  private elevatorCurrentY = 0;

  // Station engineering simulation
  private altitudeMeters = 12000;
  private stationPitchRad = 0;
  private stationRollRad = 0;
  private capCharges = [0.46, 0.42, 0.5];
  private capHeats = [0.16, 0.14, 0.18];
  private suitOxygen = 1.0;
  private staticCharge = 0.12;
  private windIntensity = 0.52;
  private windAngleRad = 0.65;
  private lightningFlash = 0;
  private damageFlash = 0;
  private cameraShake = 0;
  private beamActive = false;
  private beamTimer = 0;
  private beamsCompleted = 0;

  // Storm event timers
  private nextStrikeTimer = 1.4;
  private nextEventTimer = 11.0;
  private nextEnemyTimer = 16.0;
  private enemyIdCounter = 0;
  private enemies: EnemyEntity[] = [];
  private nearestInteractable: StationInteractable | null = null;

  // Bound listeners
  private handleResizeBound: () => void;
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;
  private handleMouseMoveBound: (e: MouseEvent) => void;
  private handleMouseDownBound: (e: MouseEvent) => void;
  private handleMouseUpBound: () => void;
  private handlePointerLockChangeBound: () => void;
  private handleContextLostBound: (e: Event) => void;
  private handleContextRestoredBound: () => void;

  constructor(container: HTMLElement, onSnapshot: (snap: DiegeticSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.audio = new StratosAudio();

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene & horizon-matched fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x161822);
    this.scene.fog = new THREE.FogExp2(0x1a1c28, 0.0029);

    // Mandatory studio environment reflection (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.72;
    pmrem.dispose();

    // Camera
    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.15, 720);
    this.camera.position.set(58, 52, 54);
    this.camera.lookAt(0, 34, 0);

    // Warm/Cool 3-point Stratospheric Lighting Rig
    const hemi = new THREE.HemisphereLight(0x5274a8, 0x4d2a1c, 0.92);
    this.scene.add(hemi);

    // Crimson-gold sunset key light
    const sunKey = new THREE.DirectionalLight(0xff9b54, 2.35);
    sunKey.position.set(-90, 46, -110);
    if (!this.isSoftwareGl) {
      sunKey.castShadow = true;
      sunKey.shadow.mapSize.set(1024, 1024);
      sunKey.shadow.camera.near = 20;
      sunKey.shadow.camera.far = 280;
      const d = 58;
      sunKey.shadow.camera.left = -d;
      sunKey.shadow.camera.right = d;
      sunKey.shadow.camera.top = d;
      sunKey.shadow.camera.bottom = -d;
      sunKey.shadow.bias = -0.0005;
      sunKey.shadow.normalBias = 0.04;
    }
    this.scene.add(sunKey);

    // Cool storm anvil rim light
    const stormRim = new THREE.DirectionalLight(0x5ea6ff, 1.15);
    stormRim.position.set(85, 95, 75);
    this.scene.add(stormRim);

    // Dynamic lightning flash light
    this.flashLight = new THREE.DirectionalLight(0x9be4ff, 0);
    this.flashLight.position.set(15, 130, 10);
    this.scene.add(this.flashLight);

    // Procedural PBR textures
    this.textures = createProceduralTextures(this.renderer);

    // Atmosphere (sky dome, 12km cloud sea, Cumulonimbus wall, rain, lightning bolts)
    this.atmosphere = createAtmosphere(this.textures);
    this.scene.add(this.atmosphere.group);

    // 5-Layer Hand-Sculpted Anatolia-Zenith Station
    this.station = buildAnatoliaZenithStation(this.textures, this.isSoftwareGl);
    this.scene.add(this.station.root);

    // Main Character: Enes Öztürk
    this.player = buildEnesOzturkRig(this.textures, this.isSoftwareGl);
    this.player.root.position.copy(this.playerPos);
    this.scene.add(this.player.root);

    // Final Boss Airship: The Storm-Raider
    this.boss = createStormRaiderBoss(this.textures);
    this.boss.root.position.set(42, 84, -42);
    this.scene.add(this.boss.root);

    // Safety harness tether cable visual
    const tGeom = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.tetherLine = new THREE.Line(
      tGeom,
      new THREE.LineBasicMaterial({ color: 0xf2c257, linewidth: 2 }),
    );
    this.tetherLine.visible = false;
    this.tetherLine.frustumCulled = false;
    this.scene.add(this.tetherLine);

    // Magnetic grapple cable visual
    const gGeom = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.grappleLine = new THREE.Line(
      gGeom,
      new THREE.LineBasicMaterial({ color: 0x8be4ff, linewidth: 2 }),
    );
    this.grappleLine.visible = false;
    this.grappleLine.frustumCulled = false;
    this.scene.add(this.grappleLine);

    // Pre-warm shaders on real GPUs
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.handleResizeBound = this.onResize.bind(this);
    this.handleKeyDownBound = this.onKeyDown.bind(this);
    this.handleKeyUpBound = this.onKeyUp.bind(this);
    this.handleMouseMoveBound = this.onMouseMove.bind(this);
    this.handleMouseDownBound = this.onMouseDown.bind(this);
    this.handleMouseUpBound = this.onMouseUp.bind(this);
    this.handlePointerLockChangeBound = this.onPointerLockChange.bind(this);
    this.handleContextLostBound = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
    };
    this.handleContextRestoredBound = () => {
      this.contextLost = false;
    };

    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
    window.addEventListener('mousemove', this.handleMouseMoveBound);
    this.renderer.domElement.addEventListener('mousedown', this.handleMouseDownBound);
    window.addEventListener('mouseup', this.handleMouseUpBound);
    document.addEventListener('pointerlockchange', this.handlePointerLockChangeBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestoredBound);

    // Trigger an opening heroic lightning strike so the very first frames look electric
    this.triggerSpireLightning(0, false);

    this.emitSnapshot();
    this.clock.start();
    this.tick();
  }

  // ── Public Controls called by React UI ──

  public startGame(): void {
    this.audio.unlock();
    if (this.phase !== 'title') return;
    this.transitionStartPos.copy(this.camera.position);
    this.transitionStartLook.copy(this.camCurrentLook);
    this.transitionProgress = 0;
    this.phase = 'transition';
    this.audio.playMetallicClick(0.85);
    this.emitSnapshot();
  }

  public resumeGame(): void {
    this.audio.unlock();
    if (this.phase === 'paused') {
      this.phase = 'playing';
      this.requestPointerLockSafe();
      this.emitSnapshot();
    }
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.emitSnapshot();
  }

  public goToLayer(layerId: StationLayerId): void {
    const meta = STATION_LAYERS.find((l) => l.id === layerId);
    if (!meta) return;
    this.tethered = false;
    this.grappling = false;
    this.elevatorBusy = false;
    this.elevatorCurrentY = meta.y;
    this.elevatorTargetY = meta.y;
    this.station.elevatorCar.position.y = meta.y;
    this.currentLayer = layerId;
    this.playerPos.set(0, meta.y, 4.4);
    this.playerVel.set(0, 0, 0);
    this.isGrounded = true;
    this.audio.playMetallicClick(1.1);
    if (this.phase === 'paused') {
      this.phase = 'playing';
    }
    this.emitSnapshot();
  }

  public restartGame(): void {
    this.audio.unlock();
    // Clear existing enemies
    for (const e of this.enemies) this.scene.remove(e.mesh);
    this.enemies = [];

    // Reset station state
    this.altitudeMeters = 12000;
    this.stationPitchRad = 0;
    this.stationRollRad = 0;
    this.capCharges = [0.46, 0.42, 0.5];
    this.capHeats = [0.16, 0.14, 0.18];
    this.suitOxygen = 1.0;
    this.staticCharge = 0.12;
    this.beamActive = false;
    this.beamTimer = 0;
    this.beamsCompleted = 0;
    this.nextEventTimer = 10.0;
    this.nextEnemyTimer = 15.0;

    // Reset interactables
    for (const item of this.station.interactables) {
      item.needsAction = false;
      item.state = item.kind === 'vent' || item.kind === 'transmitter' ? 0 : 1;
      if (item.kind === 'breaker') {
        item.storing = true;
        if (item.leverPivot) item.leverPivot.rotation.x = -0.55;
        if (item.lampMesh) {
          const lm = item.lampMesh.material as THREE.MeshStandardMaterial;
          lm.emissive.setHex(0x26b0ff);
        }
      }
      if (item.kind === 'cable') {
        if (item.cableIntactMesh) item.cableIntactMesh.visible = true;
        if (item.cableBrokenGroup) item.cableBrokenGroup.visible = false;
        if (item.lampMesh) {
          (item.lampMesh.material as THREE.MeshStandardMaterial).emissive.setHex(0x1ea84f);
        }
      }
      if (item.kind === 'balloon_patch') {
        if (item.mistGroup) item.mistGroup.visible = false;
        if (item.patchMesh) {
          (item.patchMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 0;
        }
      }
      if (item.kind === 'spire_fuse' && item.fuseGlowMesh) {
        const fm = item.fuseGlowMesh.material as THREE.MeshStandardMaterial;
        fm.emissive.setHex(0x29b6ff);
        fm.emissiveIntensity = 2.2;
      }
    }

    // Reset boss
    this.boss.active = false;
    this.boss.defeated = false;
    this.boss.root.visible = false;
    this.boss.root.rotation.set(0, 0, 0);
    for (const t of this.boss.turrets) {
      t.hp = t.maxHp;
      t.destroyed = false;
      t.coreMat.emissive.setHex(0xff2b14);
      t.coreMat.emissiveIntensity = 3.4;
    }

    // Reset player on Layer 1 Command Gondola
    this.goToLayer(1);
    this.playerPos.set(0, 0, 5.8);
    this.camYaw = 0;
    this.camPitch = -0.18;
    this.activeTool = 'arc_lance';
    this.player.setActiveTool('arc_lance');
    this.phase = 'playing';
    this.emitSnapshot();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    window.removeEventListener('mousemove', this.handleMouseMoveBound);
    this.renderer.domElement.removeEventListener('mousedown', this.handleMouseDownBound);
    window.removeEventListener('mouseup', this.handleMouseUpBound);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChangeBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestoredBound);

    this.atmosphere.dispose();
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  private requestPointerLockSafe(): void {
    try {
      if (document.pointerLockElement !== this.renderer.domElement) {
        this.renderer.domElement.requestPointerLock?.();
      }
    } catch {
      // Fallback drag look always works
    }
  }

  // ── Input Handlers ──

  private onResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private onPointerLockChange(): void {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitSnapshot();
  }

  private onKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    this.keys.add(code);

    if (code === 'Tab' && this.phase === 'playing') {
      e.preventDefault();
      this.wristRaised = !this.wristRaised;
      this.audio.playMetallicClick(1.4);
      this.emitSnapshot();
      return;
    }

    if (code === 'Escape') {
      if (this.phase === 'playing') {
        this.phase = 'paused';
        if (document.pointerLockElement) document.exitPointerLock?.();
        this.emitSnapshot();
      } else if (this.phase === 'paused') {
        this.resumeGame();
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase !== 'playing') return;

    if (code === 'Digit1') {
      this.activeTool = 'arc_lance';
      this.player.setActiveTool('arc_lance');
      this.audio.playMetallicClick(1.2);
      this.emitSnapshot();
    } else if (code === 'Digit2') {
      this.activeTool = 'welder';
      this.player.setActiveTool('welder');
      this.audio.playMetallicClick(0.95);
      this.emitSnapshot();
    } else if (code === 'Digit3') {
      this.activeTool = 'grapple';
      this.player.setActiveTool('grapple');
      this.audio.playMetallicClick(1.35);
      this.emitSnapshot();
    } else if (code === 'KeyV') {
      this.cameraMode = this.cameraMode === 'third_person' ? 'first_person' : 'third_person';
      this.player.root.visible = this.cameraMode === 'third_person';
      this.audio.playMetallicClick(1.1);
      this.emitSnapshot();
    } else if (code === 'KeyF') {
      this.toggleSafetyTether();
    } else if (code === 'KeyE') {
      this.tryInteract();
    } else if (code === 'KeyQ') {
      // Quick cycle up through station elevator shaft
      const next = ((this.currentLayer % 5) + 1) as StationLayerId;
      this.startElevatorRide(next);
    } else if (code === 'Space' && this.isGrounded && !this.elevatorBusy) {
      this.playerVel.y = 8.4;
      this.isGrounded = false;
      this.audio.playFootstep(false);
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private onMouseDown(e: MouseEvent): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    if (e.button === 0) {
      this.mouseDown = true;
      this.isDraggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.requestPointerLockSafe();
      this.triggerPrimaryToolAction();
    }
  }

  private onMouseUp(): void {
    this.mouseDown = false;
    this.isDraggingLook = false;
  }

  private onMouseMove(e: MouseEvent): void {
    if (this.phase !== 'playing') return;
    if (this.pointerLocked) {
      this.camYaw -= e.movementX * 0.0024;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch - e.movementY * 0.0022, -1.05, 0.95);
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.camYaw -= dx * 0.004;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch - dy * 0.0035, -1.05, 0.95);
    }
  }

  // ── Core Player Mechanics ──

  private toggleSafetyTether(): void {
    if (this.tethered) {
      this.tethered = false;
      this.tetherLine.visible = false;
      this.audio.playMetallicClick(0.75);
      this.emitSnapshot();
      return;
    }
    if (this.nearRailing) {
      this.tethered = true;
      this.tetherAnchor.copy(this.nearestRailingPt);
      this.tetherAnchor.y += 1.05;
      this.audio.playMetallicClick(1.45);
      this.emitSnapshot();
    }
  }

  private startElevatorRide(targetLayer: StationLayerId): void {
    const meta = STATION_LAYERS.find((l) => l.id === targetLayer);
    if (!meta) return;
    this.tethered = false;
    this.grappling = false;
    this.elevatorBusy = true;
    this.elevatorTargetY = meta.y;
    this.elevatorCurrentY = this.playerPos.y;
    this.playerPos.x = 0;
    this.playerPos.z = 0;
    this.playerVel.set(0, 0, 0);
    this.currentLayer = targetLayer;
    this.audio.playMetallicClick(0.8);
    this.emitSnapshot();
  }

  private tryInteract(): void {
    const item = this.nearestInteractable;
    if (!item) return;

    if (item.kind === 'elevator' && item.targetLayer) {
      this.startElevatorRide(item.targetLayer);
      return;
    }

    if (item.kind === 'breaker') {
      item.storing = !item.storing;
      if (item.leverPivot) {
        item.leverPivot.rotation.x = item.storing ? -0.55 : 0.55;
      }
      if (item.lampMesh) {
        const lm = item.lampMesh.material as THREE.MeshStandardMaterial;
        lm.emissive.setHex(item.storing ? 0x26b0ff : 0xffaa2b);
      }
      this.audio.playMetallicClick(item.storing ? 1.15 : 0.72);
      return;
    }

    if (item.kind === 'vent') {
      const idx = item.id.endsWith('a') ? 0 : item.id.endsWith('b') ? 1 : 2;
      this.capHeats[idx] = Math.max(0.05, this.capHeats[idx] - 0.36);
      if (item.wheelPivot) item.wheelPivot.rotation.z += Math.PI * 0.75;
      this.audio.playMetallicClick(0.9);
      return;
    }

    if (item.kind === 'cable' && item.needsAction) {
      this.repairInteractable(item, 0.52);
      return;
    }

    if (item.kind === 'balloon_patch' && item.needsAction) {
      this.repairInteractable(item, 0.52);
      return;
    }

    if (item.kind === 'spire_fuse' && item.needsAction) {
      this.repairInteractable(item, 0.55);
      return;
    }

    if (item.kind === 'transmitter') {
      const avgCharge = this.getAvgCharge();
      if (!this.beamActive && avgCharge >= 0.45) {
        this.beamActive = true;
        this.beamTimer = 5.2;
        this.beamsCompleted += 1;
        this.altitudeMeters = Math.min(12350, this.altitudeMeters + 220);
        this.cameraShake = Math.max(this.cameraShake, 0.38);
        this.audio.playThunder(0.65);

        // Summon THE STORM-RAIDER dreadnought on the first transmission!
        if (!this.boss.active && !this.boss.defeated) {
          this.boss.active = true;
          this.boss.root.visible = true;
          this.boss.root.position.set(55, 86, -55);
          this.spawnEnemyWave(60, 2);
        }
        this.emitSnapshot();
      }
    }
  }

  private repairInteractable(item: StationInteractable, amount: number): void {
    item.state = Math.min(1, item.state + amount);
    this.actionPulse = 1.0;

    // Electric weld spark flash
    this.player.muzzlePoint.getWorldPosition(_muzzleWorld);
    this.atmosphere.spawnLightning(_muzzleWorld, item.position, 0xffd266, 0.14, 0.45);
    this.audio.playMetallicClick(1.55);

    if (item.state >= 1) {
      item.needsAction = false;
      this.altitudeMeters = Math.min(12300, this.altitudeMeters + 110);
      if (item.kind === 'cable') {
        if (item.cableIntactMesh) item.cableIntactMesh.visible = true;
        if (item.cableBrokenGroup) item.cableBrokenGroup.visible = false;
        if (item.lampMesh) (item.lampMesh.material as THREE.MeshStandardMaterial).emissive.setHex(0x1ea84f);
      } else if (item.kind === 'balloon_patch') {
        if (item.mistGroup) item.mistGroup.visible = false;
        if (item.patchMesh) (item.patchMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 0;
      } else if (item.kind === 'spire_fuse' && item.fuseGlowMesh) {
        const fm = item.fuseGlowMesh.material as THREE.MeshStandardMaterial;
        fm.emissive.setHex(0x29b6ff);
        fm.emissiveIntensity = 2.2;
      }
      this.audio.playMetallicClick(1.85);
    }
  }

  private triggerPrimaryToolAction(): void {
    if (this.activeTool === 'arc_lance' && this.fireCooldown <= 0) {
      this.fireArcLance();
    } else if (this.activeTool === 'welder') {
      if (this.nearestInteractable && this.nearestInteractable.needsAction) {
        this.repairInteractable(this.nearestInteractable, 0.45);
      } else {
        this.tryInteract();
      }
    } else if (this.activeTool === 'grapple' && this.bestGrappleAnchor) {
      this.grappling = true;
      this.tethered = false;
      this.grappleTarget.copy(this.bestGrappleAnchor);
      this.isGrounded = false;
      this.audio.playMetallicClick(1.65);
    }
  }

  private fireArcLance(): void {
    this.fireCooldown = 0.24;
    this.actionPulse = 1.0;
    this.audio.playArcLance();

    // Calculate muzzle origin & camera aim ray
    if (this.cameraMode === 'first_person') {
      _muzzleWorld.copy(this.camera.position).add(new THREE.Vector3(0, -0.25, 0));
    } else {
      this.player.muzzlePoint.getWorldPosition(_muzzleWorld);
    }

    this.camera.getWorldDirection(_forward);
    const maxRange = 68;
    _v1.copy(this.camera.position).addScaledVector(_forward, maxRange);

    // Check closest enemy near aim ray (generous electric auto-arc cone!)
    let bestEnemy: EnemyEntity | null = null;
    let bestDist = Infinity;

    for (const enemy of this.enemies) {
      _v2.copy(enemy.mesh.position).sub(this.camera.position);
      const proj = _v2.dot(_forward);
      if (proj < 1 || proj > maxRange) continue;
      _v3.copy(this.camera.position).addScaledVector(_forward, proj);
      const perpDist = _v3.distanceTo(enemy.mesh.position);
      if (perpDist < 3.6 && proj < bestDist) {
        bestDist = proj;
        bestEnemy = enemy;
      }
    }

    // Check Storm-Raider turrets
    let bestTurretIdx = -1;
    if (this.boss.active && !this.boss.defeated) {
      this.boss.turrets.forEach((t, idx) => {
        if (t.destroyed) return;
        _v2.copy(t.worldPos).sub(this.camera.position);
        const proj = _v2.dot(_forward);
        if (proj < 2 || proj > 88) return;
        _v3.copy(this.camera.position).addScaledVector(_forward, proj);
        const perpDist = _v3.distanceTo(t.worldPos);
        if (perpDist < 4.5 && proj < bestDist) {
          bestDist = proj;
          bestTurretIdx = idx;
          bestEnemy = null;
        }
      });
    }

    if (bestEnemy) {
      this.atmosphere.spawnLightning(_muzzleWorld, bestEnemy.mesh.position, 0x7be8ff, 0.18, 1.35);
      bestEnemy.hp -= 22;
      bestEnemy.hitFlash = 0.16;
      if (bestEnemy.hp <= 0) {
        this.audio.playExplosion(0.75);
        this.cameraShake = Math.max(this.cameraShake, 0.18);
        this.scene.remove(bestEnemy.mesh);
        this.enemies = this.enemies.filter((e) => e !== bestEnemy);
      }
    } else if (bestTurretIdx >= 0) {
      const turret = this.boss.turrets[bestTurretIdx];
      this.atmosphere.spawnLightning(_muzzleWorld, turret.worldPos, 0x7be8ff, 0.2, 1.8);
      turret.hp -= 20;
      turret.coreMat.emissiveIntensity = 8.0;
      if (turret.hp <= 0 && !turret.destroyed) {
        turret.destroyed = true;
        turret.coreMat.emissive.setHex(0x222222);
        turret.coreMat.emissiveIntensity = 0.05;
        this.audio.playExplosion(1.3);
        this.cameraShake = Math.max(this.cameraShake, 0.55);
        this.lightningFlash = Math.max(this.lightningFlash, 0.8);

        if (this.boss.turrets.every((t) => t.destroyed)) {
          this.boss.defeated = true;
          this.audio.playThunder(1.0);
          this.phase = 'victory';
          if (document.pointerLockElement) document.exitPointerLock?.();
          this.emitSnapshot();
        }
      }
    } else {
      // Missed bolt arcs dramatically into the storm air
      this.atmosphere.spawnLightning(_muzzleWorld, _v1, 0x7be8ff, 0.15, 1.6);
    }
  }

  // ── Storm, Lightning & Enemy Events ──

  private getAvgCharge(): number {
    return (this.capCharges[0] + this.capCharges[1] + this.capCharges[2]) / 3;
  }

  private getAvgHeat(): number {
    return (this.capHeats[0] + this.capHeats[1] + this.capHeats[2]) / 3;
  }

  private triggerSpireLightning(spireIndex: number, affectGameplay: boolean): void {
    const tip = this.station.spireTips[spireIndex % this.station.spireTips.length];
    _skyOrigin.set(
      tip.x + (Math.random() - 0.5) * 42,
      tip.y + 92 + Math.random() * 28,
      tip.z + (Math.random() - 0.5) * 42,
    );
    // Primary bolt slamming down onto copper paratoner spire
    this.atmosphere.spawnLightning(_skyOrigin, tip, 0xa8ecff, 0.28, 6.4);

    // Secondary cascade arc down into a Capacitor Vault bank
    const bankIdx = spireIndex % this.station.capacitorBanks.length;
    const bankTop = this.station.capacitorBanks[bankIdx].topPos;
    this.atmosphere.spawnLightning(tip, bankTop, 0x4cc4ff, 0.24, 2.2);

    this.lightningFlash = 0.95;
    const playerDist = this.playerPos.distanceTo(tip);
    const prox = THREE.MathUtils.clamp(1 - playerDist / 110, 0.28, 1.0);
    this.audio.playThunder(this.phase === 'title' ? 0.55 : prox);
    this.cameraShake = Math.max(this.cameraShake, (this.phase === 'title' ? 0.06 : 0.28) * prox);

    if (!affectGameplay) return;

    // Build static sparks on Enes's Faraday copper weave when strike is near
    if (playerDist < 42) {
      this.staticCharge = Math.min(1, this.staticCharge + 0.34);
    }

    // Route energy to capacitor bank depending on its breaker state & spire fuse
    const breaker = this.station.interactables.find((i) => i.id === `breaker_${bankIdx}`);
    const fuse = this.station.interactables.find((i) => i.id === `fuse_${spireIndex}`);
    const fuseOk = !fuse || !fuse.needsAction;

    if (breaker?.storing && fuseOk) {
      this.capCharges[bankIdx] = Math.min(1, this.capCharges[bankIdx] + 0.14);
      this.capHeats[bankIdx] = Math.min(1, this.capHeats[bankIdx] + 0.11);
    } else if (breaker && !breaker.storing) {
      // Safely grounded — sheds small charge & heat
      this.capHeats[bankIdx] = Math.max(0.05, this.capHeats[bankIdx] - 0.04);
    }
  }

  private triggerStormDamageEvent(): void {
    const candidates = this.station.interactables.filter(
      (i) => (i.kind === 'cable' || i.kind === 'balloon_patch' || i.kind === 'spire_fuse') && !i.needsAction,
    );
    if (candidates.length === 0) return;

    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    pick.needsAction = true;
    pick.state = 0;

    if (pick.kind === 'cable') {
      if (pick.cableIntactMesh) pick.cableIntactMesh.visible = false;
      if (pick.cableBrokenGroup) pick.cableBrokenGroup.visible = true;
      if (pick.lampMesh) (pick.lampMesh.material as THREE.MeshStandardMaterial).emissive.setHex(0xff3b1f);
      this.audio.playCableSnap();
    } else if (pick.kind === 'balloon_patch') {
      if (pick.mistGroup) pick.mistGroup.visible = true;
      if (pick.patchMesh) (pick.patchMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.8;
      this.audio.playCableSnap();
    } else if (pick.kind === 'spire_fuse' && pick.fuseGlowMesh) {
      const fm = pick.fuseGlowMesh.material as THREE.MeshStandardMaterial;
      fm.emissive.setHex(0xff3b1f);
      fm.emissiveIntensity = 2.8;
      this.audio.playExplosion(0.45);
    }
  }

  private spawnEnemyWave(layerY: number, count: number): void {
    if (this.enemies.length >= 6) return;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 28 + Math.random() * 12;
      const pos = new THREE.Vector3(Math.cos(angle) * dist, layerY + 6 + Math.random() * 6, Math.sin(angle) * dist);
      const id = `enemy_${++this.enemyIdCounter}`;
      const entity =
        Math.random() < 0.65
          ? createParasiteDrone(id, pos, layerY)
          : createSkyPirate(id, pos, layerY);
      this.scene.add(entity.mesh);
      this.enemies.push(entity);
    }
  }

  // ── Main Frame Tick ──

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    this.elapsed += dt;

    if (!this.contextLost) {
      this.updateSimulation(dt);
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updateSimulation(dt: number): void {
    const t = this.elapsed;

    // Modulate stratospheric storm wind gusts smoothly
    this.windIntensity = THREE.MathUtils.clamp(
      0.48 + Math.sin(t * 0.27) * 0.24 + Math.sin(t * 0.83) * 0.16,
      0.22,
      1.0,
    );
    this.windAngleRad += Math.sin(t * 0.14) * dt * 0.08;

    // Decay lightning & damage flashes
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.1);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);
    this.cameraShake = Math.max(0, this.cameraShake - dt * 1.4);
    this.actionPulse = Math.max(0, this.actionPulse - dt * 5.2);
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.staticCharge = Math.max(0.08, this.staticCharge - dt * 0.09);
    this.flashLight.intensity = this.lightningFlash * 7.5;

    // Periodic dramatic lightning strikes hitting the copper paratoner spires
    this.nextStrikeTimer -= dt;
    if (this.nextStrikeTimer <= 0) {
      const idx = Math.floor(Math.random() * this.station.spireTips.length);
      this.triggerSpireLightning(idx, this.phase === 'playing');
      this.nextStrikeTimer = this.phase === 'title' ? 2.1 + Math.random() * 2.0 : 2.8 + Math.random() * 2.4;
    }

    // Subtle organic ambient capacitor arcs in the vault
    if (Math.random() < dt * 2.2) {
      const a = this.station.capacitorBanks[Math.floor(Math.random() * 3)].topPos;
      _v1.set(0, 26.5, 0);
      this.atmosphere.spawnLightning(a, _v1, 0x5cd4ff, 0.12, 0.7);
    }

    // Subtle physical station roll/pitch based on broken cables & wind
    const brokenCables = this.station.interactables.filter(
      (i) => (i.kind === 'cable' || i.kind === 'balloon_patch') && i.needsAction,
    ).length;
    const targetPitch = Math.sin(t * 0.45) * (0.012 + brokenCables * 0.014);
    const targetRoll = Math.cos(t * 0.38) * (0.016 + brokenCables * 0.018);
    this.stationPitchRad = THREE.MathUtils.damp(this.stationPitchRad, targetPitch, 2.5, dt);
    this.stationRollRad = THREE.MathUtils.damp(this.stationRollRad, targetRoll, 2.5, dt);

    // Gameplay-only engineering & combat updates
    if (this.phase === 'playing') {
      this.updateEngineering(dt, brokenCables);
      this.updatePlayer(dt);
      this.updateEnemies(dt);
      this.boss.update(t, dt);
      if (this.boss.active && !this.boss.defeated) {
        this.updateBossAttacks(dt);
      }
    } else if (this.phase === 'title') {
      // Sweeping heroic camera orbiting Anatolia-Zenith's paratoner bridge & aerostats
      const orbit = t * 0.11 + 0.55;
      const radius = 64 + Math.sin(t * 0.18) * 6;
      this.camera.position.set(
        Math.cos(orbit) * radius,
        47 + Math.sin(t * 0.24) * 9,
        Math.sin(orbit) * radius,
      );
      this.camCurrentLook.set(0, 31, 0);
      this.camera.lookAt(this.camCurrentLook);
      this.player.animate(t, dt, 0, true, 0, 0, 0.25, 1, 0);
    } else if (this.phase === 'transition') {
      // Seamless cinematic camera glide right down onto Enes Öztürk on the Command Gondola
      this.transitionProgress = Math.min(1, this.transitionProgress + dt * 0.72);
      const ease = 1 - Math.pow(1 - this.transitionProgress, 3);
      this.computePlayCameraTarget(_camTargetPos, _camLookAt);
      this.camera.position.lerpVectors(this.transitionStartPos, _camTargetPos, ease);
      this.camCurrentLook.lerpVectors(this.transitionStartLook, _camLookAt, ease);
      this.camera.lookAt(this.camCurrentLook);
      this.player.animate(t, dt, 0, true, 0, 0, 0.2, 1, 0);
      if (this.transitionProgress >= 1) {
        this.phase = 'playing';
        this.requestPointerLockSafe();
        this.emitSnapshot();
      }
    } else if (this.phase === 'victory') {
      this.boss.update(t, dt);
      const orbit = t * 0.14;
      this.camera.position.set(Math.cos(orbit) * 46, 74, Math.sin(orbit) * 46);
      this.camera.lookAt(0, 62, 0);
    }

    // Update station rotating turbines, brass needles, capacitor cores, microwave beam
    this.station.updateVisuals(
      t,
      dt,
      this.windIntensity,
      this.capCharges,
      this.capHeats,
      this.altitudeMeters,
      this.stationPitchRad,
      this.stationRollRad,
      this.beamActive,
    );

    // Update stratospheric sky dome, 12km cloud sea, rain streaks, and lightning bolts
    this.atmosphere.update(
      t,
      dt,
      this.windIntensity,
      this.windAngleRad,
      this.lightningFlash,
      this.camera.position,
    );

    // Update procedural Web Audio soundscape
    const isExposed = this.currentLayer >= 3 || this.phase === 'title';
    const isWelding =
      this.phase === 'playing' &&
      this.activeTool === 'welder' &&
      this.mouseDown &&
      !!this.nearestInteractable?.needsAction;
    this.audio.updateAmbience(
      dt,
      this.windIntensity,
      this.getAvgCharge(),
      isExposed,
      this.beamActive,
      isWelding,
      this.suitOxygen,
      this.phase === 'playing',
    );

    // Emit throttled diegetic snapshot (~18 Hz) to keep React ultra-light
    this.snapshotTimer += dt;
    if (this.snapshotTimer >= 0.055) {
      this.snapshotTimer = 0;
      this.emitSnapshot();
    }
  }

  private updateEngineering(dt: number, brokenCables: number): void {
    // Altitude drifts down when aerostat cables or balloon armor are damaged
    if (brokenCables > 0) {
      this.altitudeMeters -= brokenCables * 14.5 * dt;
    } else {
      // Gentle buoyancy stabilization when all rigging is intact
      this.altitudeMeters = THREE.MathUtils.damp(this.altitudeMeters, 12000, 0.12, dt);
    }

    // Microwave beam discharges excess capacitor energy cleanly
    if (this.beamActive) {
      this.beamTimer -= dt;
      for (let i = 0; i < 3; i++) {
        this.capCharges[i] = Math.max(0.12, this.capCharges[i] - dt * 0.14);
        this.capHeats[i] = Math.max(0.08, this.capHeats[i] - dt * 0.08);
      }
      if (this.beamTimer <= 0) {
        this.beamActive = false;
      }
    }

    // Natural capacitor cooling & overheat check
    for (let i = 0; i < 3; i++) {
      this.capHeats[i] = Math.max(0.06, this.capHeats[i] - dt * 0.012);
      if (this.capCharges[i] > 0.85) {
        this.capHeats[i] = Math.min(1, this.capHeats[i] + dt * 0.045);
      }
      if (this.capHeats[i] >= 0.98) {
        // Thermal surge trip — loses some altitude & flashes
        this.capHeats[i] = 0.45;
        this.capCharges[i] = Math.max(0.15, this.capCharges[i] - 0.35);
        this.altitudeMeters -= 140;
        this.cameraShake = Math.max(this.cameraShake, 0.45);
        this.audio.playExplosion(0.9);
      }
      // Update vent warning lamp
      const ventId = i === 0 ? 'vent_bank_a' : i === 1 ? 'vent_bank_b' : 'vent_bank_c';
      const vent = this.station.interactables.find((x) => x.id === ventId);
      if (vent?.lampMesh) {
        vent.needsAction = this.capHeats[i] > 0.65;
        (vent.lampMesh.material as THREE.MeshStandardMaterial).emissiveIntensity =
          this.capHeats[i] > 0.65 ? 2.8 : 0.12;
      }
    }

    // Passive suit oxygen recovery when below Layer 5 / sheltered
    this.suitOxygen = Math.min(1, this.suitOxygen + dt * (this.currentLayer <= 2 ? 0.06 : 0.02));

    // Storm damage events (snap cable / tear balloon / blow fuse)
    this.nextEventTimer -= dt;
    if (this.nextEventTimer <= 0) {
      this.triggerStormDamageEvent();
      this.nextEventTimer = 17 + Math.random() * 9;
    }

    // Pirate / Parasite drone raid waves
    this.nextEnemyTimer -= dt;
    if (this.nextEnemyTimer <= 0 && !this.boss.defeated) {
      const targetY = this.currentLayer >= 3 ? STATION_LAYERS[this.currentLayer - 1].y : 28;
      this.spawnEnemyWave(targetY, 1 + (this.beamsCompleted >= 1 ? 1 : 0));
      this.nextEnemyTimer = 24 + Math.random() * 10;
    }

    // Check loss conditions
    if (this.altitudeMeters <= 10600 || this.suitOxygen <= 0.01) {
      this.phase = 'defeat';
      if (document.pointerLockElement) document.exitPointerLock?.();
      this.emitSnapshot();
    }
  }

  private updatePlayer(dt: number): void {
    // Handle smooth hydraulic elevator ride
    if (this.elevatorBusy) {
      const dir = Math.sign(this.elevatorTargetY - this.elevatorCurrentY);
      const speed = 15.5;
      this.elevatorCurrentY += dir * speed * dt;
      if ((dir > 0 && this.elevatorCurrentY >= this.elevatorTargetY) || (dir < 0 && this.elevatorCurrentY <= this.elevatorTargetY) || dir === 0) {
        this.elevatorCurrentY = this.elevatorTargetY;
        this.elevatorBusy = false;
        this.playerPos.set(0, this.elevatorTargetY, 3.8);
        this.audio.playMetallicClick(1.25);
      } else {
        this.playerPos.set(0, this.elevatorCurrentY, 0);
      }
      this.station.elevatorCar.position.y = this.elevatorCurrentY;
      this.player.root.position.copy(this.playerPos);
      this.updateCamera(dt);
      return;
    }

    // Continuous welding when holding Left Mouse with welder tool
    if (this.mouseDown && this.activeTool === 'welder' && this.nearestInteractable?.needsAction) {
      this.repairInteractable(this.nearestInteractable, dt * 0.55);
    }

    // Continuous Arc-Lance firing when holding Left Mouse
    if (this.mouseDown && this.activeTool === 'arc_lance' && this.fireCooldown <= 0) {
      this.fireArcLance();
    }

    // Magnetic grapple pull physics
    if (this.grappling) {
      _v1.subVectors(this.grappleTarget, this.playerPos);
      const dist = _v1.length();
      if (dist < 2.2) {
        this.grappling = false;
        this.playerVel.multiplyScalar(0.35);
        this.grappleLine.visible = false;
      } else {
        _v1.normalize();
        this.playerVel.lerp(_v1.multiplyScalar(22), Math.min(1, dt * 8));
        this.playerPos.addScaledVector(this.playerVel, dt);
        this.player.muzzlePoint.getWorldPosition(_muzzleWorld);
        const attr = this.grappleLine.geometry.getAttribute('position') as THREE.BufferAttribute;
        attr.setXYZ(0, _muzzleWorld.x, _muzzleWorld.y, _muzzleWorld.z);
        attr.setXYZ(1, this.grappleTarget.x, this.grappleTarget.y, this.grappleTarget.z);
        attr.needsUpdate = true;
        this.grappleLine.visible = true;
      }
    } else {
      this.grappleLine.visible = false;

      // Ground/Air movement relative to camera yaw
      const fwdInput = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
      const strafeInput = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
        (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);

      _forward.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
      _right.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));

      _v1.set(0, 0, 0).addScaledVector(_forward, fwdInput).addScaledVector(_right, strafeInput);
      const hasMove = _v1.lengthSq() > 0.001;
      if (hasMove) _v1.normalize();

      const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const targetSpeed = hasMove ? (sprint ? 10.6 : 6.8) : 0;

      // High-altitude crosswind push on exposed exterior decks (Layers 3, 4, 5)
      let windPushX = 0;
      let windPushZ = 0;
      if (this.currentLayer >= 3) {
        const pushStrength = (this.tethered ? 0.6 : 2.95) * this.windIntensity * (1 + (this.currentLayer - 3) * 0.22);
        windPushX = Math.cos(this.windAngleRad) * pushStrength;
        windPushZ = Math.sin(this.windAngleRad) * pushStrength;
      }

      const accel = this.isGrounded ? 12 : 4.5;
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, _v1.x * targetSpeed + windPushX, accel, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, _v1.z * targetSpeed + windPushZ, accel, dt);

      // Gravity
      this.playerVel.y -= 21 * dt;
      this.playerPos.addScaledVector(this.playerVel, dt);

      // Rotate character smoothly toward camera aim (when firing) or movement vector
      if (this.mouseDown || this.cameraMode === 'first_person') {
        this.playerYaw = Math.atan2(-Math.sin(this.camYaw), -Math.cos(this.camYaw));
      } else if (hasMove) {
        const desiredYaw = Math.atan2(_v1.x, _v1.z);
        let diff = desiredYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * Math.min(1, dt * 11);
      }

      // Platform collision check
      this.isGrounded = false;
      let onGlass = false;
      for (const plat of this.station.platforms) {
        if (
          this.playerPos.x >= plat.minX &&
          this.playerPos.x <= plat.maxX &&
          this.playerPos.z >= plat.minZ &&
          this.playerPos.z <= plat.maxZ
        ) {
          // Circular clamp check for Layer 5 Zenith arena
          if (plat.layer === 5 && Math.hypot(this.playerPos.x, this.playerPos.z) > 17.8) continue;

          if (this.playerPos.y <= plat.y + 0.25 && this.playerPos.y >= plat.y - 1.35 && this.playerVel.y <= 0.5) {
            this.playerPos.y = plat.y;
            this.playerVel.y = 0;
            this.isGrounded = true;
            this.currentLayer = plat.layer;
            onGlass = !!plat.isGlass && Math.abs(this.playerPos.x) < 6.8 && Math.abs(this.playerPos.z) < 6.8;
            break;
          }
        }
      }

      // Safety harness tether constraint (prevents being blown off narrow catwalks!)
      if (this.tethered) {
        _v2.subVectors(this.playerPos, this.tetherAnchor);
        const maxLen = 7.2;
        if (_v2.length() > maxLen) {
          _v2.normalize().multiplyScalar(maxLen);
          this.playerPos.copy(this.tetherAnchor).add(_v2);
          if (this.playerPos.y < this.tetherAnchor.y - 2.6) {
            // Auto reel back up gently onto catwalk
            this.playerVel.y = Math.max(this.playerVel.y, 6.5);
          }
        }
        const attr = this.tetherLine.geometry.getAttribute('position') as THREE.BufferAttribute;
        attr.setXYZ(0, this.playerPos.x, this.playerPos.y + 0.94, this.playerPos.z);
        attr.setXYZ(1, this.tetherAnchor.x, this.tetherAnchor.y, this.tetherAnchor.z);
        attr.needsUpdate = true;
        this.tetherLine.visible = true;
      } else {
        this.tetherLine.visible = false;
      }

      // Emergency reserve winch if Enes slips into the 12km abyss untethered
      const deckY = STATION_LAYERS[this.currentLayer - 1].y;
      if (this.playerPos.y < deckY - 12) {
        this.playerPos.set(0, deckY + 0.4, 4.2);
        this.playerVel.set(0, 0, 0);
        this.suitOxygen = Math.max(0.1, this.suitOxygen - 0.18);
        this.damageFlash = 0.85;
        this.audio.playCableSnap();
      }

      // Footsteps
      const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
      if (this.isGrounded && horizSpeed > 1.8) {
        this.stepTimer -= dt * (sprint ? 1.45 : 1.0);
        if (this.stepTimer <= 0) {
          this.audio.playFootstep(onGlass);
          this.stepTimer = 0.38;
        }
      }

      this.player.animate(
        this.elapsed,
        dt,
        horizSpeed,
        this.isGrounded,
        windPushX,
        windPushZ,
        this.staticCharge,
        this.suitOxygen,
        this.actionPulse,
      );
    }

    this.player.root.position.copy(this.playerPos);
    this.player.root.rotation.y = this.playerYaw;

    // Detect nearest railing segment for safety harness clip (F)
    let bestRailDist = 4.2;
    this.nearRailing = false;
    for (const r of this.station.railings) {
      if (r.layer !== this.currentLayer) continue;
      const d = closestPointOnSegment2D(this.playerPos.x, this.playerPos.z, r.x1, r.z1, r.x2, r.z2, _v3, r.y);
      if (d < bestRailDist) {
        bestRailDist = d;
        this.nearestRailingPt.copy(_v3);
        this.nearRailing = true;
      }
    }

    // Detect nearest interactable on current deck
    let bestInt: StationInteractable | null = null;
    let bestIntDist = Infinity;
    for (const item of this.station.interactables) {
      if (item.layer !== this.currentLayer) continue;
      const d = this.playerPos.distanceTo(item.position);
      if (d <= item.radius && d < bestIntDist) {
        bestIntDist = d;
        bestInt = item;
      }
    }
    this.nearestInteractable = bestInt;

    // Detect best grapple anchor near camera reticle when grapple is equipped
    this.bestGrappleAnchor = null;
    if (this.activeTool === 'grapple') {
      this.camera.getWorldDirection(_forward);
      let bestScore = Infinity;
      for (const a of this.station.grappleAnchors) {
        const dist = this.camera.position.distanceTo(a.position);
        if (dist < 4 || dist > 52) continue;
        _v2.subVectors(a.position, this.camera.position).normalize();
        const dot = _v2.dot(_forward);
        if (dot > 0.86 && dist < bestScore) {
          bestScore = dist;
          this.bestGrappleAnchor = a.position;
        }
      }
    }

    this.updateCamera(dt);
  }

  private computePlayCameraTarget(outPos: THREE.Vector3, outLook: THREE.Vector3): void {
    const yaw = this.camYaw;
    const pitch = this.camPitch;
    if (this.cameraMode === 'first_person') {
      outPos.set(this.playerPos.x, this.playerPos.y + 1.68, this.playerPos.z);
      outLook.set(
        outPos.x - Math.sin(yaw) * Math.cos(pitch) * 10,
        outPos.y + Math.sin(pitch) * 10,
        outPos.z - Math.cos(yaw) * Math.cos(pitch) * 10,
      );
    } else {
      // Heroic over-the-shoulder 3rd-person view showing Enes Öztürk's Faraday suit & dorsal gauges
      const dist = 5.4;
      const shoulderOffset = 0.72;
      const rx = Math.cos(yaw) * shoulderOffset;
      const rz = -Math.sin(yaw) * shoulderOffset;
      outPos.set(
        this.playerPos.x + rx + Math.sin(yaw) * Math.cos(pitch) * dist,
        this.playerPos.y + 2.15 - Math.sin(pitch) * dist * 0.75,
        this.playerPos.z + rz + Math.cos(yaw) * Math.cos(pitch) * dist,
      );
      outLook.set(
        this.playerPos.x + rx * 0.35 - Math.sin(yaw) * 8,
        this.playerPos.y + 1.55 + Math.sin(pitch) * 6,
        this.playerPos.z + rz * 0.35 - Math.cos(yaw) * 8,
      );
    }
  }

  private updateCamera(dt: number): void {
    this.computePlayCameraTarget(_camTargetPos, _camLookAt);
    const smooth = this.cameraMode === 'first_person' ? 28 : 13;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, smooth, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, smooth, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, smooth, dt);

    if (this.cameraShake > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake * 0.65;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.65;
    }

    this.camCurrentLook.lerp(_camLookAt, Math.min(1, dt * smooth));
    this.camera.lookAt(this.camCurrentLook);
  }

  private updateEnemies(dt: number): void {
    const t = this.elapsed;
    for (const e of this.enemies) {
      e.orbitAngle += dt * (e.kind === 'drone' ? 0.68 : 0.45);
      const orbitR = e.kind === 'drone' ? 11.5 : 14.5;
      const desiredY = this.playerPos.y + (e.kind === 'drone' ? 3.8 : 4.8) + Math.sin(t * 2.5 + e.orbitAngle) * 1.1;
      const desiredX = this.playerPos.x + Math.cos(e.orbitAngle) * orbitR;
      const desiredZ = this.playerPos.z + Math.sin(e.orbitAngle) * orbitR;

      e.mesh.position.x = THREE.MathUtils.damp(e.mesh.position.x, desiredX, 1.8, dt);
      e.mesh.position.y = THREE.MathUtils.damp(e.mesh.position.y, desiredY, 1.8, dt);
      e.mesh.position.z = THREE.MathUtils.damp(e.mesh.position.z, desiredZ, 1.8, dt);
      e.mesh.lookAt(this.playerPos.x, this.playerPos.y + 1.2, this.playerPos.z);

      if (e.rotors) {
        for (const r of e.rotors) r.rotation.y += dt * 28;
      }

      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        e.coreMat.emissive.setHex(0xffffff);
        e.coreMat.emissiveIntensity = 6.0;
      } else {
        e.coreMat.emissive.setHex(e.kind === 'drone' ? 0xff451a : 0xff2a14);
        e.coreMat.emissiveIntensity = 2.6;
      }

      // Siphon capacitor energy & zap Enes periodically
      e.attackCooldown -= dt;
      if (e.attackCooldown <= 0) {
        const dist = e.mesh.position.distanceTo(this.playerPos);
        if (dist < 26) {
          _v1.copy(this.playerPos).add(new THREE.Vector3(0, 1.1, 0));
          this.atmosphere.spawnLightning(e.mesh.position, _v1, 0xff5a36, 0.16, 1.1);
          this.suitOxygen = Math.max(0, this.suitOxygen - (e.kind === 'drone' ? 0.055 : 0.085));
          this.staticCharge = Math.min(1, this.staticCharge + 0.25);
          this.damageFlash = 0.55;
          this.cameraShake = Math.max(this.cameraShake, 0.16);
          this.audio.playArcLance();
        } else {
          // Steal capacitor energy while unchallenged
          for (let i = 0; i < 3; i++) {
            this.capCharges[i] = Math.max(0.05, this.capCharges[i] - 0.015);
          }
        }
        e.attackCooldown = e.kind === 'drone' ? 3.4 + Math.random() * 1.4 : 2.9 + Math.random() * 1.2;
      }
    }
  }

  private updateBossAttacks(dt: number): void {
    this.boss.fireCooldown -= dt;
    if (this.boss.fireCooldown <= 0 && this.currentLayer === 5) {
      const alive = this.boss.turrets.filter((t) => !t.destroyed);
      if (alive.length > 0) {
        const shooter = alive[Math.floor(Math.random() * alive.length)];
        _v1.copy(this.playerPos).add(
          new THREE.Vector3((Math.random() - 0.5) * 4.5, 0.8, (Math.random() - 0.5) * 4.5),
        );
        this.atmosphere.spawnLightning(shooter.worldPos, _v1, 0xff4c29, 0.24, 2.8);
        this.audio.playThunder(0.65);
        if (_v1.distanceTo(this.playerPos) < 3.4) {
          this.suitOxygen = Math.max(0, this.suitOxygen - 0.11);
          this.damageFlash = 0.72;
          this.cameraShake = Math.max(this.cameraShake, 0.34);
        }
      }
      this.boss.fireCooldown = 3.2;
    }

    this.boss.spawnCooldown -= dt;
    if (this.boss.spawnCooldown <= 0 && this.enemies.length < 4) {
      this.spawnEnemyWave(60, 1);
      this.boss.spawnCooldown = 14.0;
    }
  }

  private emitSnapshot(): void {
    let glyph: '' | 'E' | 'LMB' = '';
    if (this.nearestInteractable) {
      glyph =
        this.activeTool === 'welder' && this.nearestInteractable.needsAction
          ? 'LMB'
          : 'E';
    }

    this.onSnapshot({
      phase: this.phase,
      altitudeMeters: this.altitudeMeters,
      stationPitchRad: this.stationPitchRad,
      stationRollRad: this.stationRollRad,
      capacitorCharge: this.getAvgCharge(),
      capacitorHeat: this.getAvgHeat(),
      suitOxygen: this.suitOxygen,
      staticCharge: this.staticCharge,
      windIntensity: this.windIntensity,
      windAngleRad: this.windAngleRad,
      rainIntensity: this.currentLayer >= 3 ? this.windIntensity : 0.08,
      tethered: this.tethered,
      nearRailing: this.nearRailing,
      activeTool: this.activeTool,
      cameraMode: this.cameraMode,
      currentLayer: this.currentLayer,
      canInteract: !!this.nearestInteractable,
      interactGlyph: glyph,
      canGrapple: !!this.bestGrappleAnchor,
      wristRaised: this.wristRaised,
      lightningFlash: this.lightningFlash,
      damageFlash: this.damageFlash,
      beamActive: this.beamActive,
      beamsCompleted: this.beamsCompleted,
      bossActive: this.boss.active && !this.boss.defeated,
      bossIntegrity: this.boss.getIntegrity(),
      muted: this.audio.isMuted(),
      pointerLocked: this.pointerLocked,
    });
  }
}
