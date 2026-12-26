import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AureliaAudio } from './audio';
import { getArmorById } from './data';
import { getLevelById } from './levels';
import {
  createBrazierMesh,
  createCheckpointMesh,
  createCoinMesh,
  createCrateMesh,
  createEnemyModel,
  createHeartMesh,
  createHeroModel,
  createPillarMesh,
  createPortalGate,
  createSpringMesh,
  createSunstoneMesh,
  createTreeMesh,
  type EnemyRig,
  type HeroRig,
  type PortalRig,
} from './models';
import { createProceduralTextures, type TextureSet } from './textures';
import type {
  ArmorId,
  BiomePalette,
  EnemyDef,
  GamePhase,
  GameSettings,
  HudSnapshot,
  LevelDef,
  PlatformDef,
  SaveData,
  Vec3Tuple,
} from './types';

// Zero-GC reusable math temporaries
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _color = new THREE.Color();

interface PlatformRuntime {
  def: PlatformDef;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  prevX: number;
  prevY: number;
  prevZ: number;
  timer: number;
  // crumble state
  crumbleState: 'solid' | 'shaking' | 'gone';
  crumbleTimer: number;
  checkpointCrystal?: { setActivated: (on: boolean) => void; crystal: THREE.Mesh };
  checkpointDone?: boolean;
}

interface CollectibleRuntime {
  kind: 'coin' | 'heart' | 'sunstone';
  mesh: THREE.Object3D;
  x: number;
  y: number;
  z: number;
  baseY: number;
  collected: boolean;
  phase: number;
}

interface EnemyRuntime {
  def: EnemyDef;
  rig: EnemyRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  patrolBase: number;
  patrolDir: number;
  state: 'patrol' | 'windup' | 'attack' | 'recover';
  stateTimer: number;
  targetX: number;
  targetZ: number;
  hitFlash: number;
  invuln: number;
  baseY: number;
}

interface ProjectileRuntime {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  active: boolean;
}

interface CrateRuntime {
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  coins: number;
  heart: boolean;
  broken: boolean;
}

interface SpringRuntime {
  mesh: THREE.Group;
  cap: THREE.Object3D;
  x: number;
  y: number;
  z: number;
  power: number;
  bounceAnim: number;
}

interface SpikeRuntime {
  group: THREE.Group;
  blades: THREE.Group;
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  cycle: number;
  offset: number;
  active: boolean;
}

interface ParticleRuntime {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  gravity: number;
  active: boolean;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onVictory: (summary: {
    levelId: number;
    score: number;
    coins: number;
    bonusCoins: number;
    sunstones: number;
    enemiesDefeated: number;
    timeSec: number;
    stars: number;
    flawless: boolean;
    damageTaken: number;
    maxCombo: number;
  }) => void;
  onGameOver: (summary: {
    levelId: number;
    score: number;
    coins: number;
    sunstones: number;
    enemiesDefeated: number;
    timeSec: number;
    maxCombo: number;
  }) => void;
  onCheckpoint?: () => void;
  onToast?: (text: string, tone: 'gold' | 'emerald' | 'sky' | 'rose') => void;
  onWebglLost?: (lost: boolean) => void;
}

export class AureliaEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: TextureSet;
  private audio: AureliaAudio;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;

  private levelGroup: THREE.Group;
  private skyMesh: THREE.Mesh | null = null;
  private waterMesh: THREE.Mesh | null = null;
  private waterBaseY: Float32Array | null = null;
  private cloudsGroup: THREE.Group;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  private hero: HeroRig;
  private portal: PortalRig | null = null;
  private platforms: PlatformRuntime[] = [];
  private collectibles: CollectibleRuntime[] = [];
  private enemies: EnemyRuntime[] = [];
  private projectiles: ProjectileRuntime[] = [];
  private crates: CrateRuntime[] = [];
  private springs: SpringRuntime[] = [];
  private spikes: SpikeRuntime[] = [];
  private braziers: THREE.Object3D[] = [];
  private particles: ParticleRuntime[] = [];
  private particleGeo: THREE.OctahedronGeometry;

  private currentLevel: LevelDef;
  private phase: GamePhase = 'title';
  private saveSnapshot: SaveData;

  // Player simulation state
  private px = 0;
  private py = 0;
  private pz = 0;
  private vx = 0;
  private vy = 0;
  private vz = 0;
  private facing = Math.PI; // faces -Z toward the level
  private grounded = false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private jumpsUsed = 0;
  private standingPlatform: PlatformRuntime | null = null;

  private squashY = 1;
  private squashVel = 0;
  private runPhase = 0;
  private stepTimer = 0;

  private hp = 4;
  private maxHp = 4;
  private invulnTimer = 0;
  private hitFlashTimer = 0;
  private hitstopTimer = 0;

  private dashTimer = 0;
  private dashCooldown = 0;
  private dashDirX = 0;
  private dashDirZ = -1;
  private attackHitSet = new Set<string>();

  private checkpointPos: Vec3Tuple = { x: 0, y: 0, z: 0 };
  private checkpointNotice: string | null = null;
  private checkpointNoticeTimer = 0;

  // Scoring & stats
  private score = 0;
  private runCoins = 0;
  private sunstonesFound = 0;
  private enemiesDefeated = 0;
  private damageTaken = 0;
  private combo = 0;
  private runMaxCombo = 0;
  private comboTimer = 0;
  private elapsedSec = 0;
  private simTime = 0;

  // Camera state
  private camYaw = 0; // 0 = behind player looking -Z
  private camPitch = 0.42;
  private camDist = 11.2;
  private camShake = 0;
  private camTargetPos = new THREE.Vector3(0, 2, 0);
  private camActualPos = new THREE.Vector3(0, 6, 12);

  // Input state (continuous held + edge-triggered)
  private heldKeys = new Set<string>();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private isDraggingCam = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private activePointerId: number | null = null;

  private frameId = 0;
  private lastFrameTime = 0;
  private hudEmitTimer = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    initialSave: SaveData,
    audio: AureliaAudio,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.saveSnapshot = initialSave;
    this.audio = audio;
    this.callbacks = callbacks;
    this.currentLevel = getLevelById(initialSave.lastLevelId || 1);

    // Detect software WebGL strictly for rendering cost optimization
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? (ext as WEBGL_debug_renderer_info).UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && initialSave.settings.quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.applyRendererQuality(initialSave.settings);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.renderer.setSize(w, h);
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(56, w / h, 0.2, 420);

    // Mandatory studio environment reflection (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    // 3-point warm/cool lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x5c7c47, 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff0cc, 2.6);
    this.sunLight.position.set(35, 50, 25);
    this.sunLight.castShadow = !this.isSoftwareGl && initialSave.settings.quality !== 'low';
    const smSize = initialSave.settings.quality === 'high' ? 2048 : 1024;
    this.sunLight.shadow.mapSize.set(smSize, smSize);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 140;
    const d = 30;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0xffd58a, 0.8);
    this.rimLight.position.set(-28, 20, -45);
    this.scene.add(this.rimLight);

    this.levelGroup = new THREE.Group();
    this.scene.add(this.levelGroup);
    this.cloudsGroup = new THREE.Group();
    this.scene.add(this.cloudsGroup);

    // Pooled particles
    this.particleGeo = new THREE.OctahedronGeometry(0.18, 0);
    for (let i = 0; i < 64; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 1,
        gravity: 12,
        active: false,
      });
    }

    // Create Hero rig
    this.hero = createHeroModel(getArmorById(initialSave.equippedArmor), this.textures);
    this.scene.add(this.hero.root);

    // Build initial world for live title screen
    this.buildLevel(this.currentLevel);
    this.resetRunState();
    this.audio.setVolumes(
      initialSave.settings.musicVolume,
      initialSave.settings.sfxVolume,
      initialSave.settings.muted,
    );
    this.audio.setBiomeMusic(this.currentLevel.palette.scaleNotes, this.currentLevel.palette.bpm);

    // Pre-warm shaders once on real GPUs
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastFrameTime = performance.now();
    this.loop(this.lastFrameTime);
  }

  private applyRendererQuality(settings: GameSettings): void {
    const q = settings.quality;
    const capDpr = this.isSoftwareGl ? 1 : q === 'low' ? 1 : q === 'balanced' ? 1.5 : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(capDpr);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && q !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (this.sunLight) {
      this.sunLight.castShadow = !this.isSoftwareGl && q !== 'low';
    }
  }

  public syncSave(save: SaveData): void {
    this.saveSnapshot = save;
    this.hero.applyArmor(getArmorById(save.equippedArmor));
    this.audio.setVolumes(save.settings.musicVolume, save.settings.sfxVolume, save.settings.muted);
    this.applyRendererQuality(save.settings);
    this.maxHp = 4 + (save.upgrades.vitality || 0);
  }

  public setArmorPreview(armorId: ArmorId): void {
    this.hero.applyArmor(getArmorById(armorId));
  }

  public previewLevel(levelId: number): void {
    const lvl = getLevelById(levelId);
    if (lvl.id !== this.currentLevel.id) {
      this.currentLevel = lvl;
      this.buildLevel(lvl);
      this.resetRunState();
      this.audio.setBiomeMusic(lvl.palette.scaleNotes, lvl.palette.bpm);
    }
  }

  public startLevel(levelId: number): void {
    this.audio.unlock();
    const lvl = getLevelById(levelId);
    this.currentLevel = lvl;
    this.buildLevel(lvl);
    this.resetRunState();
    this.phase = 'playing';
    this.audio.setBiomeMusic(lvl.palette.scaleNotes, lvl.palette.bpm);
    this.emitHud();
  }

  public restartLevel(): void {
    this.audio.unlock();
    this.buildLevel(this.currentLevel);
    this.resetRunState();
    this.phase = 'playing';
    this.emitHud();
  }

  public pauseGame(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.heldKeys.clear();
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      this.emitHud();
    }
  }

  public resumeGame(): void {
    if (this.phase === 'paused') {
      this.audio.unlock();
      this.phase = 'playing';
      this.lastFrameTime = performance.now();
      this.emitHud();
    }
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.heldKeys.clear();
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.buildLevel(this.currentLevel);
    this.resetRunState();
    this.emitHud();
  }

  public setTouchJoystick(x: number, y: number): void {
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveY = Math.max(-1, Math.min(1, y));
  }

  public triggerJump(): void {
    this.audio.unlock();
    if (this.phase === 'playing') {
      this.jumpBufferTimer = 0.14;
    }
  }

  public triggerDashAttack(): void {
    this.audio.unlock();
    if (this.phase !== 'playing') return;
    if (this.dashCooldown > 0 || this.dashTimer > 0) return;

    const agility = this.saveSnapshot.upgrades.agility || 0;
    this.dashTimer = 0.24;
    this.dashCooldown = Math.max(0.32, 0.56 - agility * 0.065);
    this.attackHitSet.clear();

    // Lunge in input direction if held, else current facing
    const dir = this.getMoveInputVector();
    if (dir.len > 0.15) {
      this.facing = Math.atan2(dir.x, dir.z);
      this.dashDirX = dir.x;
      this.dashDirZ = dir.z;
    } else {
      this.dashDirX = Math.sin(this.facing);
      this.dashDirZ = Math.cos(this.facing);
    }

    this.vx = this.dashDirX * (19 + agility * 1.4);
    this.vz = this.dashDirZ * (19 + agility * 1.4);
    if (!this.grounded && this.vy < 1.5) this.vy = 1.5;

    this.hero.swordSlash.visible = true;
    this.hero.materials.slash.opacity = 0.92;
    this.hero.swordSlash.scale.setScalar(1.0 + (this.saveSnapshot.upgrades.blade || 0) * 0.14);
    this.hero.auraRing.visible = true;
    this.hero.materials.aura.opacity = 0.72;
    this.squashY = 0.86;
    this.audio.playDashSlash();
    this.spawnBurst(this.px, this.py + 0.9, this.pz, getArmorById(this.saveSnapshot.equippedArmor).bladeGlow, 8, 5);
  }

  public rotateCameraBy(deltaYaw: number): void {
    const sign = this.saveSnapshot.settings.invertCameraX ? -1 : 1;
    this.camYaw += deltaYaw * sign;
  }

  private clearGroup(g: THREE.Group): void {
    while (g.children.length > 0) {
      const obj = g.children[0];
      g.remove(obj);
      obj.traverse((child) => {
        if ((child as THREE.Mesh).geometry && (child as THREE.Mesh).geometry !== this.particleGeo) {
          (child as THREE.Mesh).geometry.dispose();
        }
        const mat = (child as THREE.Mesh).material;
        if (mat) {
          const disposeMat = (m: THREE.Material) => {
            // Do not dispose shared procedural textures inside materials
            m.dispose();
          };
          if (Array.isArray(mat)) mat.forEach(disposeMat);
          else disposeMat(mat);
        }
      });
    }
  }

  private buildSkyDome(palette: BiomePalette): THREE.Mesh {
    const skyGeo = new THREE.SphereGeometry(260, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(palette.skyTop) },
        midColor: { value: new THREE.Color(palette.skyMid) },
        bottomColor: { value: new THREE.Color(palette.skyHorizon) },
        sunDir: { value: new THREE.Vector3(...palette.sunPos).normalize() },
        sunColor: { value: new THREE.Color(palette.sunColor) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        uniform vec3 sunDir;
        uniform vec3 sunColor;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(bottomColor, midColor, smoothstep(0.0, 0.28, h));
          col = mix(col, topColor, smoothstep(0.24, 0.85, h));
          float sunAmt = max(dot(dir, sunDir), 0.0);
          col += sunColor * pow(sunAmt, 24.0) * 0.42;
          col += sunColor * pow(sunAmt, 220.0) * 0.85;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    return new THREE.Mesh(skyGeo, skyMat);
  }

  private buildWaterPlane(palette: BiomePalette): THREE.Mesh {
    const geo = new THREE.PlaneGeometry(420, 420, 26, 26);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    this.waterBaseY = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      this.waterBaseY[i] = pos.getY(i);
    }
    const mat = new THREE.MeshStandardMaterial({
      color: palette.waterColor,
      emissive: palette.waterDeep,
      emissiveIntensity: 0.22,
      roughness: 0.22,
      metalness: 0.45,
      flatShading: true,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, -14.5, -55);
    return mesh;
  }

  private buildDistantIslands(palette: BiomePalette): void {
    // Natural outer perimeter peaks & floating stone islets via InstancedMesh
    const count = 28;
    const peakGeo = new THREE.ConeGeometry(12, 34, 6);
    const peakMat = new THREE.MeshStandardMaterial({
      color: palette.sideColor,
      roughness: 0.9,
      metalness: 0.02,
      flatShading: true,
    });
    const inst = new THREE.InstancedMesh(peakGeo, peakMat, count);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const dist = 78 + (i % 5) * 18;
      const x = Math.cos(a) * dist;
      const z = -55 + Math.sin(a) * dist * 1.1;
      const s = 0.7 + ((i * 37) % 10) * 0.12;
      const h = 0.75 + ((i * 53) % 10) * 0.14;
      dummy.position.set(x, -8 + h * 4, z);
      dummy.rotation.y = a + i;
      dummy.scale.set(s, h, s);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      _color.setHex(palette.sideColor).offsetHSL(0, 0, ((i % 3) - 1) * 0.05);
      inst.setColorAt(i, _color);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    this.levelGroup.add(inst);

    // Subtle fluffy clouds drifting around the horizon
    this.clearGroup(this.cloudsGroup);
    const cloudMat = new THREE.MeshStandardMaterial({
      color: palette.cloudColor,
      roughness: 0.95,
      metalness: 0,
    });
    const puffGeo = new THREE.DodecahedronGeometry(3.5, 1);
    for (let i = 0; i < 14; i++) {
      const cloud = new THREE.Group();
      const parts = 3 + (i % 2);
      for (let p = 0; p < parts; p++) {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        puff.position.set((p - 1) * 3.1, (p % 2) * 1.1, ((p + i) % 2) * 0.8);
        puff.scale.set(1.25 - p * 0.15, 0.55, 0.85);
        cloud.add(puff);
      }
      cloud.position.set(
        (i % 2 === 0 ? -1 : 1) * (28 + (i * 11) % 38),
        16 + (i * 7) % 18,
        20 - i * 13,
      );
      cloud.userData.speed = 0.7 + (i % 4) * 0.35;
      this.cloudsGroup.add(cloud);
    }
  }

  private buildLevel(level: LevelDef): void {
    this.clearGroup(this.levelGroup);
    this.platforms = [];
    this.collectibles = [];
    this.enemies = [];
    this.projectiles = [];
    this.crates = [];
    this.springs = [];
    this.spikes = [];
    this.braziers = [];
    this.portal = null;

    const pal = level.palette;
    this.scene.background = new THREE.Color(pal.fogColor);
    this.scene.fog = new THREE.FogExp2(pal.fogColor, pal.fogDensity);

    this.hemiLight.color.setHex(pal.hemiSky);
    this.hemiLight.groundColor.setHex(pal.hemiGround);
    this.hemiLight.intensity = pal.hemiIntensity;

    this.sunLight.color.setHex(pal.sunColor);
    this.sunLight.intensity = pal.sunIntensity;
    this.rimLight.color.setHex(pal.rimColor);

    this.skyMesh = this.buildSkyDome(pal);
    this.levelGroup.add(this.skyMesh);

    this.waterMesh = this.buildWaterPlane(pal);
    this.levelGroup.add(this.waterMesh);

    this.buildDistantIslands(pal);

    // Build Platforms
    const trimMat = new THREE.MeshStandardMaterial({
      color: pal.trimColor,
      roughness: 0.65,
      metalness: 0.12,
    });

    for (const def of level.platforms) {
      const group = new THREE.Group();
      group.position.set(def.x, def.y, def.z);

      const style = def.style ?? 'stone';
      const topTex =
        style === 'grass'
          ? this.textures.grassTop
          : style === 'sand'
            ? this.textures.sandTop
            : style === 'marble'
              ? this.textures.marbleTop
              : style === 'basalt'
                ? this.textures.basaltTop
                : style === 'wood'
                  ? this.textures.woodPlank
                  : this.textures.stoneWall;

      const topMat = new THREE.MeshStandardMaterial({
        map: topTex,
        color: style === 'wood' ? 0xc28a58 : pal.topColor === 0x5c9e47 && style === 'grass' ? 0xffffff : 0xffffff,
        roughness: style === 'marble' ? 0.36 : 0.84,
        metalness: style === 'marble' ? 0.16 : 0.04,
      });

      const sideMat = new THREE.MeshStandardMaterial({
        map: style === 'wood' ? this.textures.woodPlank : this.textures.stoneWall,
        color: def.kind === 'crumble' ? 0xfca5a5 : pal.sideColor,
        roughness: 0.88,
        metalness: 0.05,
      });

      // Solid underside body (top flush at local y = 0)
      const capH = Math.min(0.45, def.h * 0.35);
      const bodyH = Math.max(0.4, def.h - capH);

      const topSlab = new THREE.Mesh(new THREE.BoxGeometry(def.w, capH, def.d), topMat);
      topSlab.position.y = -capH / 2;
      topSlab.receiveShadow = true;
      topSlab.castShadow = true;
      group.add(topSlab);

      const bodyBlock = new THREE.Mesh(
        new THREE.BoxGeometry(def.w - 0.18, bodyH, def.d - 0.18),
        sideMat,
      );
      bodyBlock.position.y = -capH - bodyH / 2;
      bodyBlock.receiveShadow = true;
      bodyBlock.castShadow = def.kind !== 'moving';
      group.add(bodyBlock);

      // Decorative ledge rim for moving/crumble clarity
      if (def.kind === 'moving' || def.kind === 'crumble') {
        const edgeMat = new THREE.MeshStandardMaterial({
          color: def.kind === 'moving' ? 0x38bdf8 : 0xf97316,
          emissive: def.kind === 'moving' ? 0x0284c7 : 0xc2410c,
          emissiveIntensity: 0.45,
          roughness: 0.3,
          metalness: 0.65,
        });
        const rim = new THREE.Mesh(
          new THREE.BoxGeometry(def.w + 0.16, 0.14, def.d + 0.16),
          edgeMat,
        );
        rim.position.y = -capH - 0.04;
        group.add(rim);
      } else {
        const trim = new THREE.Mesh(
          new THREE.BoxGeometry(def.w + 0.1, 0.14, def.d + 0.1),
          trimMat,
        );
        trim.position.y = -capH - 0.06;
        group.add(trim);
      }

      // Platform perimeter decorations (positioned outside walk centerline!)
      const cornerX = def.w / 2 - 1.05;
      const cornerZ = def.d / 2 - 1.05;
      if (def.decor === 'trees' || def.decor === 'palms' || def.decor === 'maple') {
        const treeKind = def.decor;
        const t1 = createTreeMesh(treeKind, pal, 0.92);
        t1.position.set(-cornerX, 0, -cornerZ);
        const t2 = createTreeMesh(treeKind, pal, 1.08);
        t2.position.set(cornerX, 0, -cornerZ);
        group.add(t1, t2);
      } else if (def.decor === 'pillars') {
        for (const sx of [-1, 1]) {
          const p = createPillarMesh(this.textures, 3.0);
          p.position.set(sx * cornerX, 0, -cornerZ);
          group.add(p);
        }
      } else if (def.decor === 'braziers') {
        for (const sx of [-1, 1]) {
          const b = createBrazierMesh(this.textures);
          b.position.set(sx * cornerX, 0, cornerZ - 0.2);
          group.add(b);
          const f = b.getObjectByName('flame');
          if (f) this.braziers.push(f);
        }
      } else if (def.decor === 'arch') {
        const leftP = createPillarMesh(this.textures, 4.4);
        leftP.position.set(-def.w / 2 + 1.0, 0, 0);
        const rightP = createPillarMesh(this.textures, 4.4);
        rightP.position.set(def.w / 2 - 1.0, 0, 0);
        const lintel = new THREE.Mesh(
          new THREE.BoxGeometry(def.w - 0.8, 0.58, 1.0),
          new THREE.MeshStandardMaterial({ map: this.textures.stoneWall, roughness: 0.8 }),
        );
        lintel.position.set(0, 4.65, 0);
        lintel.castShadow = true;
        group.add(leftP, rightP, lintel);
      }

      // Checkpoint obelisk
      let cp: { setActivated: (on: boolean) => void; crystal: THREE.Mesh } | undefined;
      if (def.checkpoint) {
        const cpObj = createCheckpointMesh();
        cpObj.group.position.set(def.w / 2 - 1.6, 0, def.d / 2 - 1.6);
        group.add(cpObj.group);
        cp = cpObj;
      }

      this.levelGroup.add(group);
      this.platforms.push({
        def,
        mesh: group,
        x: def.x,
        y: def.y,
        z: def.z,
        prevX: def.x,
        prevY: def.y,
        prevZ: def.z,
        timer: def.movePhase ?? 0,
        crumbleState: 'solid',
        crumbleTimer: 0,
        checkpointCrystal: cp,
        checkpointDone: false,
      });
    }

    // Build Portal Gate
    this.portal = createPortalGate(this.textures);
    this.portal.group.position.set(level.portal.x, level.portal.y, level.portal.z);
    this.levelGroup.add(this.portal.group);

    // Collectibles: Sunstones
    level.sunstones.forEach((pos, idx) => {
      const mesh = createSunstoneMesh(this.textures);
      mesh.position.set(pos.x, pos.y, pos.z);
      this.levelGroup.add(mesh);
      this.collectibles.push({
        kind: 'sunstone',
        mesh,
        x: pos.x,
        y: pos.y,
        z: pos.z,
        baseY: pos.y,
        collected: false,
        phase: idx * 1.4,
      });
    });

    // Collectibles: Coins
    level.coins.forEach((pos, idx) => {
      const mesh = createCoinMesh();
      mesh.position.set(pos.x, pos.y, pos.z);
      this.levelGroup.add(mesh);
      this.collectibles.push({
        kind: 'coin',
        mesh,
        x: pos.x,
        y: pos.y,
        z: pos.z,
        baseY: pos.y,
        collected: false,
        phase: idx * 0.55,
      });
    });

    // Collectibles: Hearts
    level.hearts.forEach((pos, idx) => {
      const mesh = createHeartMesh();
      mesh.position.set(pos.x, pos.y, pos.z);
      this.levelGroup.add(mesh);
      this.collectibles.push({
        kind: 'heart',
        mesh,
        x: pos.x,
        y: pos.y,
        z: pos.z,
        baseY: pos.y,
        collected: false,
        phase: idx * 1.1,
      });
    });

    // Springs
    for (const sp of level.springs) {
      const mesh = createSpringMesh();
      mesh.position.set(sp.x, sp.y, sp.z);
      this.levelGroup.add(mesh);
      const cap = mesh.getObjectByName('cap') || mesh;
      this.springs.push({
        mesh,
        cap,
        x: sp.x,
        y: sp.y,
        z: sp.z,
        power: sp.power ?? 19.0,
        bounceAnim: 0,
      });
    }

    // Crates
    for (const cr of level.crates) {
      const mesh = createCrateMesh(this.textures);
      mesh.position.set(cr.x, cr.y, cr.z);
      this.levelGroup.add(mesh);
      this.crates.push({
        mesh,
        x: cr.x,
        y: cr.y,
        z: cr.z,
        coins: cr.coins ?? 5,
        heart: Boolean(cr.heart),
        broken: false,
      });
    }

    // Timed Spike Hazards
    for (const sk of level.spikes) {
      const group = new THREE.Group();
      group.position.set(sk.x, sk.y, sk.z);
      const w = sk.w ?? 2.0;
      const d = sk.d ?? 2.0;
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.14, d),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.45 }),
      );
      plate.position.y = 0.05;
      group.add(plate);

      const blades = new THREE.Group();
      const spikeMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        emissive: 0xef4444,
        emissiveIntensity: 0.35,
        roughness: 0.25,
        metalness: 0.85,
      });
      const spikeGeo = new THREE.ConeGeometry(0.18, 0.95, 4);
      for (const sx of [-0.55, 0, 0.55]) {
        for (const sz of [-0.55, 0, 0.55]) {
          const s = new THREE.Mesh(spikeGeo, spikeMat);
          s.position.set(sx, 0.42, sz);
          blades.add(s);
        }
      }
      group.add(blades);
      this.levelGroup.add(group);
      this.spikes.push({
        group,
        blades,
        x: sk.x,
        y: sk.y,
        z: sk.z,
        w,
        d,
        cycle: sk.cycle ?? 3.0,
        offset: sk.offset ?? 0,
        active: false,
      });
    }

    // Enemies
    for (const eDef of level.enemies) {
      const rig = createEnemyModel(eDef.kind, this.textures);
      rig.root.position.set(eDef.x, eDef.y, eDef.z);
      this.levelGroup.add(rig.root);
      const defaultHp = eDef.kind === 'warden' ? 10 : eDef.kind === 'golem' ? 3 : eDef.kind === 'wisp' ? 2 : 1;
      const maxHp = eDef.hp ?? defaultHp;
      this.enemies.push({
        def: eDef,
        rig,
        x: eDef.x,
        y: eDef.y,
        z: eDef.z,
        vx: 0,
        vz: 0,
        hp: maxHp,
        maxHp,
        alive: true,
        patrolBase: eDef.patrolAxis === 'z' ? eDef.z : eDef.x,
        patrolDir: 1,
        state: 'patrol',
        stateTimer: 0,
        targetX: eDef.x,
        targetZ: eDef.z,
        hitFlash: 0,
        invuln: 0,
        baseY: eDef.y,
      });
    }

    // Pool of enemy projectiles
    const projGeo = new THREE.SphereGeometry(0.32, 10, 8);
    for (let i = 0; i < 12; i++) {
      const projMat = new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.5,
        roughness: 0.15,
      });
      const mesh = new THREE.Mesh(projGeo, projMat);
      mesh.visible = false;
      this.levelGroup.add(mesh);
      this.projectiles.push({
        mesh,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        active: false,
      });
    }
  }

  private resetRunState(): void {
    const sp = this.currentLevel.spawn;
    this.px = sp.x;
    this.py = sp.y;
    this.pz = sp.z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.facing = Math.PI;
    this.grounded = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpsUsed = 0;
    this.standingPlatform = null;

    this.maxHp = 4 + (this.saveSnapshot.upgrades.vitality || 0);
    this.hp = this.maxHp;
    this.invulnTimer = 0;
    this.hitFlashTimer = 0;
    this.hitstopTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.checkpointPos = { ...sp };
    this.checkpointNotice = null;
    this.checkpointNoticeTimer = 0;

    this.score = 0;
    this.runCoins = 0;
    this.sunstonesFound = 0;
    this.enemiesDefeated = 0;
    this.damageTaken = 0;
    this.combo = 0;
    this.runMaxCombo = 0;
    this.comboTimer = 0;
    this.elapsedSec = 0;

    this.camYaw = 0;
    this.camPitch = 0.36;
    this.camShake = 0;
    this.camTargetPos.set(sp.x, sp.y + 1.6, sp.z);
    this.camActualPos.set(sp.x, sp.y + 6.2, sp.z + 11);

    this.hero.root.position.set(this.px, this.py, this.pz);
    this.hero.root.rotation.y = this.facing;
    this.hero.bodyPivot.scale.set(1, 1, 1);
    this.hero.swordSlash.visible = false;
    this.hero.auraRing.visible = false;
    this.hero.setFlash(0);
    this.emitHud();
  }

  private getMoveInputVector(): { x: number; z: number; len: number } {
    let ix = this.touchMoveX;
    let iy = this.touchMoveY;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) ix -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) ix += 1;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) iy += 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) iy -= 1;

    const mag = Math.hypot(ix, iy);
    if (mag < 0.05) return { x: 0, z: 0, len: 0 };
    const nx = mag > 1 ? ix / mag : ix;
    const ny = mag > 1 ? iy / mag : iy;

    // Camera-relative world movement
    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    const wx = nx * cosY - ny * sinY;
    const wz = -nx * sinY - ny * cosY;
    return { x: wx, z: wz, len: Math.min(1, mag) };
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count: number,
    speed = 5,
    gravity = 12,
  ): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.32 + Math.random() * 0.32;
      p.scale = 0.7 + Math.random() * 0.7;
      p.gravity = gravity;
      const a = Math.random() * Math.PI * 2;
      const sp = (0.35 + Math.random() * 0.85) * speed;
      p.vx = Math.cos(a) * sp;
      p.vy = 2.0 + Math.random() * speed * 0.8;
      p.vz = Math.sin(a) * sp;
      p.mesh.position.set(x, y, z);
      p.mesh.visible = true;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex);
      mat.opacity = 1;
      spawned++;
      if (spawned >= count) break;
    }
  }

  private spawnDynamicCoin(x: number, y: number, z: number): void {
    const mesh = createCoinMesh();
    mesh.position.set(x, y, z);
    this.levelGroup.add(mesh);
    this.collectibles.push({
      kind: 'coin',
      mesh,
      x,
      y,
      z,
      baseY: y,
      collected: false,
      phase: Math.random() * Math.PI * 2,
    });
  }

  private spawnDynamicHeart(x: number, y: number, z: number): void {
    const mesh = createHeartMesh();
    mesh.position.set(x, y, z);
    this.levelGroup.add(mesh);
    this.collectibles.push({
      kind: 'heart',
      mesh,
      x,
      y,
      z,
      baseY: y,
      collected: false,
      phase: Math.random() * Math.PI * 2,
    });
  }

  private isBossAlive(): boolean {
    return this.enemies.some((e) => e.def.kind === 'warden' && e.alive);
  }

  private isPortalUnlocked(): boolean {
    const allSunstones = this.sunstonesFound >= this.currentLevel.sunstones.length;
    if (this.currentLevel.id === 5) {
      return allSunstones && !this.isBossAlive();
    }
    return allSunstones;
  }

  private bumpCombo(points: number): void {
    this.combo = Math.min(12, this.combo + 1);
    if (this.combo > this.runMaxCombo) this.runMaxCombo = this.combo;
    this.comboTimer = 3.2;
    this.score += Math.round(points * (1 + (this.combo - 1) * 0.15));
  }

  private damagePlayer(amount: number, knockX = 0, knockZ = 0): void {
    if (this.invulnTimer > 0 || this.dashTimer > 0 || this.phase !== 'playing') return;
    this.hp = Math.max(0, this.hp - amount);
    this.damageTaken += amount;
    this.invulnTimer = 1.2;
    this.hitFlashTimer = 0.25;
    this.combo = 0;
    this.comboTimer = 0;
    this.vy = Math.max(this.vy, 7.5);
    if (knockX !== 0 || knockZ !== 0) {
      this.vx = knockX * 8;
      this.vz = knockZ * 8;
    }
    if (!this.saveSnapshot.settings.reducedMotion) {
      this.camShake = 0.52;
    }
    this.hitstopTimer = 0.05;
    this.audio.playPlayerHurt();
    this.spawnBurst(this.px, this.py + 1.0, this.pz, 0xf43f5e, 10, 6);

    if (this.hp <= 0) {
      this.phase = 'gameover';
      this.audio.playGameOver();
      this.callbacks.onGameOver({
        levelId: this.currentLevel.id,
        score: this.score,
        coins: this.runCoins,
        sunstones: this.sunstonesFound,
        enemiesDefeated: this.enemiesDefeated,
        timeSec: this.elapsedSec,
        maxCombo: this.runMaxCombo,
      });
    }
    this.emitHud();
  }

  private updateSimulation(dt: number): void {
    this.simTime += dt;

    // Gentle cloud drift & ocean vertex ripples always active (even on Title!)
    for (const c of this.cloudsGroup.children) {
      c.position.x += (c.userData.speed || 0.8) * dt;
      if (c.position.x > 78) c.position.x = -78;
    }
    if (this.waterMesh && this.waterBaseY) {
      const pos = this.waterMesh.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        const wave = Math.sin(vx * 0.06 + this.simTime * 1.1) * 0.55 + Math.cos(vz * 0.05 + this.simTime * 0.85) * 0.45;
        pos.setY(i, this.waterBaseY[i] + wave);
      }
      pos.needsUpdate = true;
    }
    // Brazier flame flicker
    for (let i = 0; i < this.braziers.length; i++) {
      const f = this.braziers[i];
      const s = 0.9 + Math.sin(this.simTime * 9 + i * 2) * 0.16;
      f.scale.set(0.85 * s, 1.35 * (1.05 + Math.cos(this.simTime * 11 + i) * 0.15), 0.85 * s);
    }

    // Collectibles spin
    for (const col of this.collectibles) {
      if (col.collected) continue;
      if (col.kind === 'coin') {
        col.mesh.rotation.y += dt * 3.1;
        col.mesh.position.y = col.baseY + Math.sin(this.simTime * 3.2 + col.phase) * 0.16;
      } else if (col.kind === 'heart') {
        col.mesh.rotation.y += dt * 1.9;
        col.mesh.position.y = col.baseY + Math.sin(this.simTime * 2.6 + col.phase) * 0.2;
      } else {
        col.mesh.rotation.y += dt * 1.4;
        col.mesh.position.y = col.baseY + Math.sin(this.simTime * 2.1 + col.phase) * 0.24;
        const r1 = col.mesh.getObjectByName('ring1');
        const r2 = col.mesh.getObjectByName('ring2');
        if (r1) r1.rotation.z += dt * 1.8;
        if (r2) r2.rotation.x -= dt * 1.5;
      }
    }

    // Portal vortex spin
    if (this.portal) {
      this.portal.ring.rotation.z += dt * (this.isPortalUnlocked() ? 2.2 : 0.45);
      this.portal.vortex.rotation.z -= dt * 1.5;
    }

    // Particles update
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 6;
      p.mesh.rotation.y += dt * 5;
      const t = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(p.scale * t);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = t;
    }

    // Title screen live atmospheric orbit!
    if (this.phase === 'title') {
      const orbitA = Math.sin(this.simTime * 0.24) * 0.58;
      const radius = 10.6;
      const tx = this.px;
      const ty = this.py + 1.8;
      const tz = this.pz;
      this.camera.position.set(
        tx + Math.sin(orbitA) * radius,
        ty + 3.2 + Math.sin(this.simTime * 0.35) * 0.45,
        tz + Math.cos(orbitA) * radius,
      );
      this.camera.lookAt(tx, ty + 0.3, tz - 5.5);
      // Hero idle breathing + gentle cape sway
      this.hero.bodyPivot.position.y = Math.sin(this.simTime * 2.1) * 0.05;
      this.hero.cape.rotation.x = 0.26 + Math.sin(this.simTime * 3.1) * 0.08;
      this.sunLight.position.set(this.px + 28, this.py + 42, this.pz + 20);
      this.sunLight.target.position.set(this.px, this.py, this.pz - 10);
      return;
    }

    if (this.phase !== 'playing') return;

    // Brief hitstop freeze for juicy combat impact
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    this.elapsedSec += dt;

    // Camera keyboard orbit (Q / E)
    const camSens = this.saveSnapshot.settings.cameraSensitivity;
    const inv = this.saveSnapshot.settings.invertCameraX ? -1 : 1;
    if (this.heldKeys.has('KeyQ')) this.camYaw -= dt * 2.1 * camSens * inv;
    if (this.heldKeys.has('KeyE')) this.camYaw += dt * 2.1 * camSens * inv;

    // Update Moving & Crumbling Platforms
    for (const pl of this.platforms) {
      pl.prevX = pl.x;
      pl.prevY = pl.y;
      pl.prevZ = pl.z;

      if (pl.def.kind === 'moving' && pl.def.moveTo) {
        pl.timer += dt * (pl.def.moveSpeed ?? 0.8);
        const s = (Math.sin(pl.timer) + 1) * 0.5;
        pl.x = pl.def.x + (pl.def.moveTo.x - pl.def.x) * s;
        pl.y = pl.def.y + (pl.def.moveTo.y - pl.def.y) * s;
        pl.z = pl.def.z + (pl.def.moveTo.z - pl.def.z) * s;
        pl.mesh.position.set(pl.x, pl.y, pl.z);
      } else if (pl.def.kind === 'crumble') {
        if (pl.crumbleState === 'shaking') {
          pl.crumbleTimer -= dt;
          pl.mesh.position.x = pl.x + (Math.random() - 0.5) * 0.16;
          pl.mesh.position.z = pl.z + (Math.random() - 0.5) * 0.16;
          if (pl.crumbleTimer <= 0) {
            pl.crumbleState = 'gone';
            pl.crumbleTimer = 3.2;
            pl.mesh.visible = false;
            this.spawnBurst(pl.x, pl.y - 0.4, pl.z, 0xf97316, 10, 4);
          }
        } else if (pl.crumbleState === 'gone') {
          pl.crumbleTimer -= dt;
          if (pl.crumbleTimer <= 0) {
            pl.crumbleState = 'solid';
            pl.mesh.visible = true;
            pl.mesh.position.set(pl.x, pl.y, pl.z);
          }
        }
      }

      if (pl.checkpointCrystal) {
        pl.checkpointCrystal.crystal.rotation.y += dt * (pl.checkpointDone ? 2.6 : 0.8);
      }
    }

    // Carry player with moving platform they're standing on
    if (this.grounded && this.standingPlatform && this.standingPlatform.crumbleState !== 'gone') {
      this.px += this.standingPlatform.x - this.standingPlatform.prevX;
      this.py += this.standingPlatform.y - this.standingPlatform.prevY;
      this.pz += this.standingPlatform.z - this.standingPlatform.prevZ;
    }

    // Timers
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.hitFlashTimer > 0) this.hitFlashTimer -= dt;
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.checkpointNoticeTimer > 0) {
      this.checkpointNoticeTimer -= dt;
      if (this.checkpointNoticeTimer <= 0) this.checkpointNotice = null;
    }

    // Player horizontal movement
    const agility = this.saveSnapshot.upgrades.agility || 0;
    const maxSpeed = 10.6 + agility * 0.95;

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.hero.swordSlash.rotation.z = Math.PI * 0.5 + (0.24 - this.dashTimer) * 9.0;
      const alpha = Math.max(0, this.dashTimer / 0.24);
      this.hero.materials.slash.opacity = alpha * 0.9;
      this.hero.materials.aura.opacity = alpha * 0.65;
      this.performMeleeHits();
      if (this.dashTimer <= 0) {
        this.hero.swordSlash.visible = false;
        this.hero.auraRing.visible = false;
      }
    } else {
      const inp = this.getMoveInputVector();
      const accel = this.grounded ? 48 : 26;
      const targetVx = inp.x * maxSpeed * inp.len;
      const targetVz = inp.z * maxSpeed * inp.len;
      this.vx = THREE.MathUtils.damp(this.vx, targetVx, accel * 0.22, dt);
      this.vz = THREE.MathUtils.damp(this.vz, targetVz, accel * 0.22, dt);
      if (inp.len > 0.12) {
        const targetYaw = Math.atan2(inp.x, inp.z);
        let diff = targetYaw - this.facing;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.facing += diff * Math.min(1, dt * 14);
      }
    }

    // Jump buffering & coyote time
    if (this.grounded) {
      this.coyoteTimer = 0.13;
      this.jumpsUsed = 0;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer -= dt;
      if (this.coyoteTimer > 0) {
        this.vy = 13.4;
        this.grounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.jumpsUsed = 1;
        this.squashY = 1.24;
        this.audio.playJump(false);
        this.spawnBurst(this.px, this.py + 0.1, this.pz, 0xe2e8f0, 6, 3.2, 6);
      } else if (this.jumpsUsed < 2) {
        this.vy = 12.2;
        this.jumpBufferTimer = 0;
        this.jumpsUsed = 2;
        this.squashY = 1.22;
        this.audio.playJump(true);
        this.spawnBurst(this.px, this.py + 0.1, this.pz, 0xfde68a, 8, 4.2, 2);
      }
    }

    // Gravity & position integrate
    const prevY = this.py;
    this.vy -= 28.0 * dt;
    if (this.vy < -28) this.vy = -28;
    this.px += this.vx * dt;
    this.py += this.vy * dt;
    this.pz += this.vz * dt;

    // Platform collision resolution (landing on top + subtle side pushback)
    const wasGrounded = this.grounded;
    this.grounded = false;
    this.standingPlatform = null;
    const pRadius = 0.48;
    let shadowSurfaceY = -40;

    for (const pl of this.platforms) {
      if (pl.crumbleState === 'gone') continue;
      const hw = pl.def.w / 2 + pRadius * 0.72;
      const hd = pl.def.d / 2 + pRadius * 0.72;
      const inXZ = Math.abs(this.px - pl.x) <= hw && Math.abs(this.pz - pl.z) <= hd;
      if (inXZ) {
        if (pl.y <= this.py + 0.3 && pl.y > shadowSurfaceY) {
          shadowSurfaceY = pl.y;
        }
        // Top landing check
        if (this.vy <= 0 && prevY >= pl.y - 0.55 && this.py <= pl.y + 0.14) {
          this.py = pl.y;
          this.vy = 0;
          this.grounded = true;
          this.standingPlatform = pl;
          if (!wasGrounded) {
            this.squashY = 0.78;
            this.audio.playLand();
            this.spawnBurst(this.px, this.py + 0.08, this.pz, 0xe2e8f0, 5, 2.5, 5);
          }
          if (pl.def.kind === 'crumble' && pl.crumbleState === 'solid') {
            pl.crumbleState = 'shaking';
            pl.crumbleTimer = 0.65;
          }
          if (pl.def.checkpoint && !pl.checkpointDone) {
            pl.checkpointDone = true;
            pl.checkpointCrystal?.setActivated(true);
            this.checkpointPos = { x: pl.x, y: pl.y, z: pl.z };
            this.checkpointNotice = 'Checkpoint reached';
            this.checkpointNoticeTimer = 2.0;
            this.audio.playCheckpoint();
            this.spawnBurst(pl.x, pl.y + 1.0, pl.z, 0x34d399, 12, 5, 4);
            this.callbacks.onCheckpoint?.();
          }
        }
      }
    }

    // Contact shadow tracks exact surface below Aurelia
    if (shadowSurfaceY > -30) {
      this.hero.contactShadow.visible = true;
      this.hero.contactShadow.position.y = shadowSurfaceY - this.py + 0.05;
      const dist = Math.max(0, this.py - shadowSurfaceY);
      const sScale = Math.max(0.42, 1 - dist * 0.09);
      this.hero.contactShadow.scale.setScalar(sScale);
      (this.hero.contactShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.14, 0.55 - dist * 0.07);
    } else {
      this.hero.contactShadow.visible = false;
    }

    // Fall rescue
    if (this.py < this.currentLevel.fallLimitY) {
      this.damagePlayer(1);
      if (this.phase === 'playing') {
        this.px = this.checkpointPos.x;
        this.py = this.checkpointPos.y + 0.8;
        this.pz = this.checkpointPos.z;
        this.vx = 0;
        this.vy = 0;
        this.vz = 0;
      }
    }

    // Springs bounce
    for (const sp of this.springs) {
      if (sp.bounceAnim > 0) {
        sp.bounceAnim = Math.max(0, sp.bounceAnim - dt * 5);
        sp.cap.position.y = 0.34 + sp.bounceAnim * 0.42;
      }
      if (Math.hypot(this.px - sp.x, this.pz - sp.z) < 1.28 && Math.abs(this.py - sp.y) < 1.0 && this.vy <= 2) {
        this.vy = sp.power;
        this.grounded = false;
        this.jumpsUsed = 1;
        this.squashY = 1.38;
        sp.bounceAnim = 1;
        this.audio.playBounce();
        this.spawnBurst(sp.x, sp.y + 0.4, sp.z, 0x34d399, 10, 6, 4);
      }
    }

    // Timed Spike Hazards
    for (const sk of this.spikes) {
      const cyc = (this.simTime + sk.offset) % sk.cycle;
      const ratio = cyc / sk.cycle;
      // 0..0.55 retracted, 0.55..0.72 telegraph slight rise, 0.72..0.95 active spikes
      if (ratio < 0.55) {
        sk.blades.position.y = -0.82;
        sk.active = false;
      } else if (ratio < 0.72) {
        sk.blades.position.y = -0.52 + Math.sin(this.simTime * 40) * 0.05;
        sk.active = false;
      } else {
        sk.blades.position.y = 0.05;
        sk.active = true;
      }
      if (
        sk.active &&
        Math.abs(this.px - sk.x) < sk.w / 2 + 0.25 &&
        Math.abs(this.pz - sk.z) < sk.d / 2 + 0.25 &&
        this.py < sk.y + 0.95 &&
        this.py > sk.y - 0.5
      ) {
        this.damagePlayer(1, Math.sign(this.px - sk.x) || 0, Math.sign(this.pz - sk.z) || 1);
      }
    }

    // Collectibles pickup + Coin Magnet
    const magnetRadius = 2.0 + (this.saveSnapshot.upgrades.magnet || 0) * 1.4;
    for (const col of this.collectibles) {
      if (col.collected) continue;
      const dx = this.px - col.x;
      const dy = this.py + 1.0 - col.y;
      const dz = this.pz - col.z;
      const dist = Math.hypot(dx, dy, dz);

      if (col.kind === 'coin' && dist < magnetRadius && dist > 0.2) {
        const pull = (1 - dist / magnetRadius) * 14 * dt;
        col.x += (dx / dist) * pull;
        col.y += (dy / dist) * pull;
        col.baseY = col.y;
        col.z += (dz / dist) * pull;
        col.mesh.position.set(col.x, col.y, col.z);
      }

      const pickRadius = col.kind === 'sunstone' ? 1.55 : 1.18;
      if (dist < pickRadius) {
        col.collected = true;
        col.mesh.visible = false;
        if (col.kind === 'coin') {
          this.runCoins += 1;
          this.bumpCombo(15);
          this.audio.playCoin(this.combo);
          this.spawnBurst(col.x, col.y, col.z, 0xfbbf24, 5, 4, 5);
        } else if (col.kind === 'heart') {
          if (this.hp < this.maxHp) this.hp += 1;
          this.score += 50;
          this.audio.playHeart();
          this.spawnBurst(col.x, col.y, col.z, 0xf43f5e, 10, 5, 3);
        } else {
          this.sunstonesFound += 1;
          this.bumpCombo(250);
          this.audio.playSunstone();
          this.spawnBurst(col.x, col.y, col.z, 0xfde68a, 16, 7, 3);
          this.callbacks.onToast?.(
            `Sunstone ${this.sunstonesFound}/${this.currentLevel.sunstones.length} recovered`,
            'gold',
          );
        }
      }
    }

    // Enemies update & AI telegraphs
    this.updateEnemies(dt);
    this.updateProjectiles(dt);

    // Portal completion check
    if (this.portal) {
      const unlocked = this.isPortalUnlocked();
      this.portal.setActive(unlocked);
      const pd = Math.hypot(this.px - this.currentLevel.portal.x, this.pz - this.currentLevel.portal.z);
      if (unlocked && pd < 2.5 && Math.abs(this.py - this.currentLevel.portal.y) < 3.2) {
        this.completeLevel();
        return;
      }
    }

    // Animate Hero rig (spring squash-and-stretch, run cycle, cape flutter)
    const speed = Math.hypot(this.vx, this.vz);
    const springF = (1 - this.squashY) * 180 - this.squashVel * 14;
    this.squashVel += springF * dt;
    this.squashY += this.squashVel * dt;
    const invSquash = 1 / Math.sqrt(Math.max(0.55, this.squashY));
    this.hero.bodyPivot.scale.set(invSquash, this.squashY, invSquash);

    if (this.grounded && speed > 0.6) {
      this.runPhase += dt * speed * 1.35;
      this.hero.leftLeg.rotation.x = Math.sin(this.runPhase) * 0.68;
      this.hero.rightLeg.rotation.x = -Math.sin(this.runPhase) * 0.68;
      this.hero.leftArm.rotation.x = -Math.sin(this.runPhase) * 0.52;
      this.hero.rightArm.rotation.x = this.dashTimer > 0 ? -1.4 : Math.sin(this.runPhase) * 0.52;
      this.hero.bodyPivot.position.y = Math.abs(Math.sin(this.runPhase)) * 0.09;
      this.hero.cape.rotation.x = 0.25 + Math.min(0.95, speed * 0.075) + Math.sin(this.runPhase * 2) * 0.1;

      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = Math.max(0.18, 0.36 - speed * 0.012);
        this.audio.playStep();
      }
    } else if (!this.grounded) {
      this.hero.leftLeg.rotation.x = THREE.MathUtils.damp(this.hero.leftLeg.rotation.x, 0.35, 10, dt);
      this.hero.rightLeg.rotation.x = THREE.MathUtils.damp(this.hero.rightLeg.rotation.x, -0.35, 10, dt);
      this.hero.leftArm.rotation.x = THREE.MathUtils.damp(this.hero.leftArm.rotation.x, -0.65, 10, dt);
      this.hero.rightArm.rotation.x = this.dashTimer > 0 ? -1.45 : -0.45;
      this.hero.cape.rotation.x = 0.85;
    } else {
      this.hero.leftLeg.rotation.x = THREE.MathUtils.damp(this.hero.leftLeg.rotation.x, 0, 12, dt);
      this.hero.rightLeg.rotation.x = THREE.MathUtils.damp(this.hero.rightLeg.rotation.x, 0, 12, dt);
      this.hero.leftArm.rotation.x = THREE.MathUtils.damp(this.hero.leftArm.rotation.x, 0, 12, dt);
      this.hero.rightArm.rotation.x = this.dashTimer > 0 ? -1.45 : THREE.MathUtils.damp(this.hero.rightArm.rotation.x, 0, 12, dt);
      this.hero.bodyPivot.position.y = Math.sin(this.simTime * 2.5) * 0.03;
      this.hero.cape.rotation.x = 0.24 + Math.sin(this.simTime * 3) * 0.05;
    }

    this.hero.root.position.set(this.px, this.py, this.pz);
    this.hero.root.rotation.y = this.facing;
    this.hero.setFlash(this.hitFlashTimer > 0 ? 1 : 0);
    // Blink slightly while invulnerable
    this.hero.bodyPivot.visible = this.invulnTimer <= 0 || Math.floor(this.invulnTimer * 18) % 2 === 0;

    // Camera follow with smooth exponential damping + shake
    _v1.set(this.px, this.py + 1.8, this.pz);
    this.camTargetPos.x = THREE.MathUtils.damp(this.camTargetPos.x, _v1.x, 9, dt);
    this.camTargetPos.y = THREE.MathUtils.damp(this.camTargetPos.y, _v1.y, 7, dt);
    this.camTargetPos.z = THREE.MathUtils.damp(this.camTargetPos.z, _v1.z, 9, dt);

    const cx = this.camTargetPos.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
    const cy = this.camTargetPos.y + Math.sin(this.camPitch) * this.camDist + 1.1;
    const cz = this.camTargetPos.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
    this.camActualPos.x = THREE.MathUtils.damp(this.camActualPos.x, cx, 8.5, dt);
    this.camActualPos.y = THREE.MathUtils.damp(this.camActualPos.y, cy, 8.5, dt);
    this.camActualPos.z = THREE.MathUtils.damp(this.camActualPos.z, cz, 8.5, dt);

    let sx = 0;
    let sy = 0;
    if (this.camShake > 0.005) {
      sx = (Math.random() - 0.5) * this.camShake;
      sy = (Math.random() - 0.5) * this.camShake;
      this.camShake = Math.max(0, this.camShake - dt * 2.8);
    }
    this.camera.position.set(this.camActualPos.x + sx, this.camActualPos.y + sy, this.camActualPos.z);
    this.camera.lookAt(this.camTargetPos.x, this.camTargetPos.y + 0.35, this.camTargetPos.z);

    // Keep shadow frustum tight around player for crisp PCFSoftShadowMap
    this.sunLight.position.set(this.px + 26, this.py + 40, this.pz + 18);
    this.sunLight.target.position.set(this.px, this.py, this.pz - 6);

    // Dynamic FOV kick while dashing
    const targetFov = this.dashTimer > 0 && !this.saveSnapshot.settings.reducedMotion ? 63 : 56;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 11, dt);
      this.camera.updateProjectionMatrix();
    }

    // Periodic HUD emit (throttled ~15Hz so React never re-renders at 60Hz)
    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.065;
      this.emitHud();
    }
  }

  private performMeleeHits(): void {
    const bladeLvl = this.saveSnapshot.upgrades.blade || 0;
    const damage = 1 + bladeLvl;
    const reach = 2.95 + bladeLvl * 0.32;

    // Smash crates
    for (let i = 0; i < this.crates.length; i++) {
      const cr = this.crates[i];
      if (cr.broken) continue;
      const dist = Math.hypot(cr.x - this.px, cr.z - this.pz);
      if (dist < reach && Math.abs(cr.y - this.py) < 2.2) {
        cr.broken = true;
        cr.mesh.visible = false;
        this.audio.playCrateBreak();
        this.spawnBurst(cr.x, cr.y + 0.6, cr.z, 0xb45309, 10, 5.5, 14);
        const burstCoins = Math.min(6, cr.coins);
        for (let c = 0; c < burstCoins; c++) {
          const a = (c / burstCoins) * Math.PI * 2;
          this.spawnDynamicCoin(cr.x + Math.cos(a) * 0.9, cr.y + 0.9, cr.z + Math.sin(a) * 0.9);
        }
        if (cr.heart) {
          this.spawnDynamicHeart(cr.x, cr.y + 1.1, cr.z);
        }
        this.score += 35;
      }
    }

    // Deflect projectiles
    for (const pr of this.projectiles) {
      if (!pr.active) continue;
      if (Math.hypot(pr.x - this.px, pr.z - this.pz) < reach && Math.abs(pr.y - (this.py + 1.0)) < 2.2) {
        pr.active = false;
        pr.mesh.visible = false;
        this.spawnBurst(pr.x, pr.y, pr.z, 0x38bdf8, 8, 5, 4);
        this.score += 40;
      }
    }

    // Strike enemies
    for (const e of this.enemies) {
      if (!e.alive || this.attackHitSet.has(e.def.id) || e.invuln > 0) continue;
      const eReach = reach + (e.def.kind === 'warden' ? 1.5 : e.def.kind === 'golem' ? 0.8 : 0.25);
      const dist = Math.hypot(e.x - this.px, e.z - this.pz);
      if (dist < eReach && Math.abs(e.y - this.py) < 3.0) {
        this.attackHitSet.add(e.def.id);
        this.hitEnemy(e, damage);
      }
    }
  }

  private hitEnemy(e: EnemyRuntime, damage: number): void {
    e.hp = Math.max(0, e.hp - damage);
    e.hitFlash = 0.22;
    e.invuln = 0.18;
    const dx = e.x - this.px;
    const dz = e.z - this.pz;
    const d = Math.max(0.1, Math.hypot(dx, dz));
    if (e.def.kind !== 'warden') {
      e.x += (dx / d) * 0.7;
      e.z += (dz / d) * 0.7;
    }

    if (e.hp <= 0) {
      e.alive = false;
      e.rig.root.visible = false;
      this.enemiesDefeated += 1;
      const pts = e.def.kind === 'warden' ? 1200 : e.def.kind === 'golem' ? 300 : 140;
      this.bumpCombo(pts);
      this.hitstopTimer = e.def.kind === 'warden' ? 0.08 : 0.045;
      if (!this.saveSnapshot.settings.reducedMotion) {
        this.camShake = e.def.kind === 'warden' ? 0.75 : 0.35;
      }
      this.audio.playEnemyHit(true);
      this.spawnBurst(e.x, e.y + 1.0, e.z, 0xfbbf24, e.def.kind === 'warden' ? 28 : 14, 7, 10);

      const coinDrops = e.def.kind === 'warden' ? 8 : e.def.kind === 'golem' ? 4 : 2;
      for (let i = 0; i < coinDrops; i++) {
        const a = (i / coinDrops) * Math.PI * 2;
        this.spawnDynamicCoin(e.x + Math.cos(a) * 1.1, e.y + 0.9, e.z + Math.sin(a) * 1.1);
      }
      if (e.def.kind === 'warden') {
        this.callbacks.onToast?.('Spire Warden defeated! Portal unlocked!', 'emerald');
      }
    } else {
      this.hitstopTimer = 0.032;
      if (!this.saveSnapshot.settings.reducedMotion) this.camShake = 0.22;
      this.audio.playEnemyHit(false);
      this.spawnBurst(e.x, e.y + 1.0, e.z, 0xfef3c7, 8, 5, 8);
      e.rig.hpBarGroup.visible = true;
      e.rig.hpBarFill.scale.x = Math.max(0.05, e.hp / e.maxHp);
      e.rig.hpBarFill.position.x = -(1 - e.hp / e.maxHp) * 0.525;
    }
  }

  private updateEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.invuln > 0) e.invuln -= dt;

      e.rig.bodyMat.emissive.setHex(e.hitFlash > 0 ? 0xffffff : 0x000000);
      e.rig.bodyMat.emissiveIntensity = e.hitFlash > 0 ? 0.75 : 0;
      e.rig.hpBarGroup.lookAt(this.camera.position);

      const dx = this.px - e.x;
      const dz = this.pz - e.z;
      const dist = Math.hypot(dx, dz);
      const speed = e.def.speed ?? 2.4;

      if (e.def.kind === 'beetle') {
        e.rig.accentParts.forEach((leg, i) => {
          leg.rotation.y = Math.sin(this.simTime * 11 + i) * 0.28;
        });

        if (e.state === 'patrol') {
          e.rig.telegraphRing.visible = false;
          const axis = e.def.patrolAxis ?? 'x';
          const range = e.def.patrolRange ?? 2.6;
          if (axis === 'x') {
            e.x += e.patrolDir * speed * dt;
            if (Math.abs(e.x - e.patrolBase) > range) e.patrolDir *= -1;
            e.rig.root.rotation.y = e.patrolDir > 0 ? Math.PI / 2 : -Math.PI / 2;
          } else {
            e.z += e.patrolDir * speed * dt;
            if (Math.abs(e.z - e.patrolBase) > range) e.patrolDir *= -1;
            e.rig.root.rotation.y = e.patrolDir > 0 ? 0 : Math.PI;
          }
          if (dist < 6.8 && Math.abs(this.py - e.y) < 2.2) {
            e.state = 'windup';
            e.stateTimer = 0.62;
            e.targetX = this.px;
            e.targetZ = this.pz;
            this.audio.playTelegraph();
          }
        } else if (e.state === 'windup') {
          e.stateTimer -= dt;
          e.rig.root.rotation.y = Math.atan2(dx, dz);
          e.rig.body.scale.set(1.12, 0.88, 1.12);
          e.rig.telegraphRing.visible = true;
          (e.rig.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0.35 + (1 - e.stateTimer / 0.62) * 0.45;
          if (e.stateTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = 0.38;
            const ld = Math.max(0.1, Math.hypot(e.targetX - e.x, e.targetZ - e.z));
            e.vx = ((e.targetX - e.x) / ld) * 8.5;
            e.vz = ((e.targetZ - e.z) / ld) * 8.5;
            e.rig.body.scale.set(1, 1, 1);
          }
        } else if (e.state === 'attack') {
          e.stateTimer -= dt;
          e.x += e.vx * dt;
          e.z += e.vz * dt;
          if (e.stateTimer <= 0) {
            e.state = 'recover';
            e.stateTimer = 0.65;
            e.rig.telegraphRing.visible = false;
          }
        } else {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) e.state = 'patrol';
        }
      } else if (e.def.kind === 'wisp') {
        e.rig.accentParts.forEach((r, i) => {
          r.rotation.z += dt * (i === 0 ? 2.4 : -1.9);
          r.rotation.x += dt * 1.1;
        });
        e.y = e.baseY + Math.sin(this.simTime * 2.8 + e.patrolBase) * 0.35;
        const axis = e.def.patrolAxis ?? 'x';
        const range = e.def.patrolRange ?? 3.0;
        if (axis === 'x') {
          e.x += e.patrolDir * speed * dt;
          if (Math.abs(e.x - e.patrolBase) > range) e.patrolDir *= -1;
        } else {
          e.z += e.patrolDir * speed * dt;
          if (Math.abs(e.z - e.patrolBase) > range) e.patrolDir *= -1;
        }
        e.rig.root.rotation.y = Math.atan2(dx, dz);

        if (e.state === 'patrol') {
          e.stateTimer += dt;
          if (dist < 14 && e.stateTimer > 2.4) {
            e.state = 'windup';
            e.stateTimer = 0.7;
            e.rig.eyeMat.emissiveIntensity = 2.6;
          }
        } else if (e.state === 'windup') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.rig.eyeMat.emissiveIntensity = 1.5;
            this.fireProjectile(e.x, e.y, e.z, this.px, this.py + 1.0, this.pz, 9.2);
            e.state = 'patrol';
            e.stateTimer = 0;
          }
        }
      } else if (e.def.kind === 'golem' || e.def.kind === 'warden') {
        const isBoss = e.def.kind === 'warden';
        const scale = isBoss ? 1.55 : 1.0;
        e.rig.accentParts.forEach((fist, i) => {
          fist.position.y = 1.2 + Math.sin(this.simTime * 3.4 + i * Math.PI) * 0.16;
        });

        if (e.state === 'patrol') {
          e.rig.telegraphRing.visible = false;
          if (dist < (isBoss ? 22 : 10) && Math.abs(this.py - e.y) < 4.5) {
            e.rig.root.rotation.y = Math.atan2(dx, dz);
            const mv = Math.min(dist, speed * dt);
            if (dist > 2.8) {
              e.x += (dx / Math.max(0.1, dist)) * mv;
              e.z += (dz / Math.max(0.1, dist)) * mv;
            }
            e.stateTimer += dt;
            if (dist < (isBoss ? 8.5 : 5.2) && e.stateTimer > (isBoss ? 1.5 : 2.1)) {
              e.state = 'windup';
              e.stateTimer = isBoss ? 0.95 : 0.85;
              this.audio.playTelegraph();
            }
          } else {
            e.x += e.patrolDir * speed * 0.65 * dt;
            if (Math.abs(e.x - e.patrolBase) > (e.def.patrolRange ?? 3.0)) e.patrolDir *= -1;
          }
        } else if (e.state === 'windup') {
          e.stateTimer -= dt;
          e.rig.body.scale.set(scale * 1.08, scale * 1.12, scale * 1.08);
          e.rig.telegraphRing.visible = true;
          const p = 1 - Math.max(0, e.stateTimer / (isBoss ? 0.95 : 0.85));
          e.rig.telegraphRing.scale.setScalar(0.55 + p * 0.55);
          (e.rig.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0.28 + p * 0.58;
          if (e.stateTimer <= 0) {
            e.rig.body.scale.setScalar(scale);
            e.rig.telegraphRing.visible = false;
            this.spawnBurst(e.x, e.y + 0.2, e.z, isBoss ? 0xf97316 : 0xf59e0b, 16, 7.5, 9);
            if (!this.saveSnapshot.settings.reducedMotion) this.camShake = isBoss ? 0.45 : 0.24;
            const shockR = isBoss ? 5.4 : 3.4;
            if (dist < shockR && this.py < e.y + 1.4) {
              this.damagePlayer(1, dx / Math.max(0.1, dist), dz / Math.max(0.1, dist));
            }
            if (isBoss) {
              // Boss also launches a radial trio of avoidable orbs
              for (const off of [-0.45, 0, 0.45]) {
                const ang = Math.atan2(dx, dz) + off;
                this.fireProjectile(
                  e.x,
                  e.y + 1.6,
                  e.z,
                  e.x + Math.sin(ang) * 12,
                  e.y + 1.3,
                  e.z + Math.cos(ang) * 12,
                  9.5,
                );
              }
            }
            e.state = 'recover';
            e.stateTimer = isBoss ? 1.1 : 1.0;
          }
        } else {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'patrol';
            e.stateTimer = 0;
          }
        }
      }

      e.rig.root.position.set(e.x, e.y, e.z);

      // Stomp jump defeat or contact damage check
      const hitRadius = e.def.kind === 'warden' ? 1.8 : e.def.kind === 'golem' ? 1.25 : 0.92;
      if (dist < hitRadius + 0.3 && Math.abs(this.py - e.y) < 1.85) {
        // Jump-stomp from above!
        if (this.vy < -1.5 && this.py > e.y + 0.72) {
          this.vy = 11.8;
          this.jumpsUsed = 1;
          this.hitEnemy(e, 1 + Math.floor((this.saveSnapshot.upgrades.blade || 0) * 0.5));
        } else {
          this.damagePlayer(1, dx / Math.max(0.1, dist), dz / Math.max(0.1, dist));
        }
      }
    }
  }

  private fireProjectile(sx: number, sy: number, sz: number, tx: number, ty: number, tz: number, speed: number): void {
    const slot = this.projectiles.find((p) => !p.active);
    if (!slot) return;
    _v2.set(tx - sx, ty - sy, tz - sz).normalize();
    slot.active = true;
    slot.life = 3.2;
    slot.x = sx;
    slot.y = sy;
    slot.z = sz;
    slot.vx = _v2.x * speed;
    slot.vy = _v2.y * speed;
    slot.vz = _v2.z * speed;
    slot.mesh.position.set(sx, sy, sz);
    slot.mesh.visible = true;
  }

  private updateProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);
      if (Math.hypot(p.x - this.px, p.z - this.pz) < 0.78 && Math.abs(p.y - (this.py + 1.0)) < 1.05) {
        p.active = false;
        p.mesh.visible = false;
        this.damagePlayer(1, Math.sign(p.vx) || 0, Math.sign(p.vz) || 1);
      }
    }
  }

  private completeLevel(): void {
    this.phase = 'victory';
    this.audio.playVictory();
    this.spawnBurst(this.px, this.py + 1.4, this.pz, 0xfbbf24, 24, 8, 5);

    const flawless = this.damageTaken === 0;
    const fastClear = this.elapsedSec <= this.currentLevel.parTimeSec;
    const allRelics = this.sunstonesFound >= this.currentLevel.sunstones.length;

    let stars = 1;
    if (allRelics) stars = 2;
    if (allRelics && (fastClear || flawless)) stars = 3;

    const timeBonus = Math.max(0, Math.round((this.currentLevel.parTimeSec - this.elapsedSec) * 8));
    const finalScore = this.score + timeBonus + (flawless ? 400 : 0) + stars * 200;
    const bonusCoins = 25 * this.currentLevel.id + stars * 15 + (flawless ? 30 : 0);
    const prevBest = this.saveSnapshot.levels[this.currentLevel.id]?.bestScore ?? 0;

    this.callbacks.onVictory({
      levelId: this.currentLevel.id,
      score: finalScore,
      coins: this.runCoins,
      bonusCoins,
      sunstones: this.sunstonesFound,
      enemiesDefeated: this.enemiesDefeated,
      timeSec: this.elapsedSec,
      stars,
      flawless,
      damageTaken: this.damageTaken,
      maxCombo: this.runMaxCombo,
    });

    this.callbacks.onHudUpdate({
      phase: 'victory',
      levelId: this.currentLevel.id,
      levelName: this.currentLevel.name,
      hp: this.hp,
      maxHp: this.maxHp,
      score: finalScore,
      runCoins: this.runCoins,
      sunstones: this.sunstonesFound,
      totalSunstones: this.currentLevel.sunstones.length,
      enemiesDefeated: this.enemiesDefeated,
      totalEnemies: this.enemies.length,
      combo: this.combo,
      comboTimer: this.comboTimer,
      elapsedSec: this.elapsedSec,
      dashCooldownRatio: 0,
      portalActive: true,
      bossName: null,
      bossHp: 0,
      bossMaxHp: 0,
      objectiveLabel: 'Quest complete',
      checkpointNotice: null,
      damageTaken: this.damageTaken,
      flawless,
      starsEarned: stars,
      bonusCoins,
      isNewBest: finalScore > prevBest,
    });
  }

  private emitHud(): void {
    const boss = this.enemies.find((e) => e.def.kind === 'warden' && e.alive);
    const portalActive = this.isPortalUnlocked();
    const totalS = this.currentLevel.sunstones.length;
    const objectiveLabel = portalActive
      ? 'Enter the Portal Gate'
      : this.sunstonesFound < totalS
        ? `Find Sunstones (${this.sunstonesFound}/${totalS})`
        : boss
          ? 'Defeat the Spire Warden'
          : 'Enter the Portal Gate';

    const maxCd = Math.max(0.32, 0.56 - (this.saveSnapshot.upgrades.agility || 0) * 0.065);
    this.callbacks.onHudUpdate({
      phase: this.phase,
      levelId: this.currentLevel.id,
      levelName: this.currentLevel.name,
      hp: this.hp,
      maxHp: this.maxHp,
      score: this.score,
      runCoins: this.runCoins,
      sunstones: this.sunstonesFound,
      totalSunstones: totalS,
      enemiesDefeated: this.enemiesDefeated,
      totalEnemies: this.enemies.length,
      combo: this.combo,
      comboTimer: this.comboTimer,
      elapsedSec: this.elapsedSec,
      dashCooldownRatio: Math.min(1, this.dashCooldown / maxCd),
      portalActive,
      bossName: boss ? 'Spire Warden' : null,
      bossHp: boss ? boss.hp : 0,
      bossMaxHp: boss ? boss.maxHp : 0,
      objectiveLabel,
      checkpointNotice: this.checkpointNotice,
      damageTaken: this.damageTaken,
      flawless: this.damageTaken === 0,
      starsEarned: 0,
      bonusCoins: 0,
      isNewBest: false,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.updateSimulation(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.loop(performance.now()));
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  // Input listeners
  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    this.heldKeys.add(code);

    if (code === 'Space' && this.phase === 'playing' && !e.repeat) {
      this.triggerJump();
    } else if (
      (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyF' || code === 'KeyJ') &&
      this.phase === 'playing' &&
      !e.repeat
    ) {
      this.triggerDashAttack();
    } else if ((code === 'Escape' || code === 'KeyP') && !e.repeat) {
      if (this.phase === 'playing') this.pauseGame();
      else if (this.phase === 'paused') this.resumeGame();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private onBlur = (): void => {
    this.heldKeys.clear();
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.isDraggingCam = false;
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (this.phase !== 'playing') return;
    if (e.target !== this.renderer.domElement) return;
    this.isDraggingCam = true;
    this.activePointerId = e.pointerId;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.isDraggingCam || e.pointerId !== this.activePointerId) return;
    const dx = e.clientX - this.lastDragX;
    const dy = e.clientY - this.lastDragY;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
    const sens = this.saveSnapshot.settings.cameraSensitivity * 0.0065;
    const inv = this.saveSnapshot.settings.invertCameraX ? -1 : 1;
    this.camYaw -= dx * sens * inv;
    this.camPitch = Math.max(0.18, Math.min(0.88, this.camPitch + dy * sens * 0.7));
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerId === this.activePointerId) {
      this.isDraggingCam = false;
      this.activePointerId = null;
    }
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onWebglLost?.(true);
  };

  private onContextRestored = (): void => {
    this.callbacks.onWebglLost?.(false);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.clearGroup(this.levelGroup);
    this.clearGroup(this.cloudsGroup);
    this.particleGeo.dispose();
    this.textures.dispose();
    if (this.scene.environment) {
      this.scene.environment.dispose();
    }
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}

// Keep unused reference silenced cleanly
export const _unusedVec = _v3;
