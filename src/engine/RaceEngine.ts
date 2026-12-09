import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { getTrackById } from '../data/tracks';
import { computeEffectiveStats, getVehicleById, VEHICLE_CATALOG } from '../data/vehicles';
import {
  CameraMode,
  OwnedVehicleState,
  RaceConfig,
  RaceResultSummary,
  RaceTelemetry,
  VehicleCustomization,
  VehicleSpec,
} from '../types/game';
import { AudioEngine } from './AudioEngine';
import { buildProceduralCar, CarRig } from './CarModelBuilder';
import { createShowroomFloorTexture } from './ProceduralTextures';
import { addBiophilicEcoTowers, build3DTrack, BuiltTrack, EcoTowerPlacement } from './TrackBuilder';
import {
  createWeatherLightingRig,
  detectSoftwareWebGL,
  setupStudioEnvironment,
  WeatherLightingRig,
} from './WeatherLightingRig';

export type EngineMode = 'showroom' | 'race';

export interface InputState {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1..1
  nitro: boolean;
  handbrake: boolean;
}

interface RacerEntity {
  id: string;
  name: string;
  carName: string;
  clanTag: string;
  isPlayer: boolean;
  rig: CarRig;
  spec: VehicleSpec;
  position: THREE.Vector3;
  heading: number; // radians, 0 = +Z
  speed: number; // m/s
  lateralVel: number;
  steerAngle: number;
  pitch: number;
  slopePitch: number;
  roll: number;
  rpm: number;
  maxRpm: number;
  gear: number;
  nitro: number;
  maxNitro: number;
  tireWear: number;
  fuel: number;
  damage: number;
  lap: number;
  lastU: number;
  totalProgress: number;
  trackHintIdx: number;
  finished: boolean;
  finishTime: number;
  inPit: boolean;
  pitTimer: number;
  pitRequested: boolean;
  // AI fields
  aiLaneOffset: number;
  aiTargetOffset: number;
  aiSkill: number;
  aiMistakeTimer: number;
  aiPitDone: boolean;
  aiCondition: 'normal' | 'mogok' | 'terbakar';
  aiScheduledFailure: 'normal' | 'mogok' | 'terbakar';
  aiFailureAtSec: number;
  aiFailureSide: 1 | -1;
  aiSurgePhase: number;
}

const AI_NAMES = [
  'Raka_GT', 'Takumi_Wangan', 'Lando_Sim', 'Nadia_Apex', 'Marco_Corsa',
  'Kenji_R', 'Sora_Drift', 'Elena_Pro', 'Bima_Garuda', 'Alex_LMH',
  'Mika_Nordic', 'Yuki_TCR', 'Carlos_V10', 'Fajar_ID', 'Hans_Stuttgart',
  'Sofia_Evo', 'Reza_Turbo', 'Liam_GT3', 'Kaito_Zero',
];

const AI_CLANS = ['GARUDA', 'APEX-JP', 'EURO-GT', 'NUSANTARA', 'NORDIC', 'VELOCE'];

// Zero-GC scratch objects
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camLook = new THREE.Vector3();

export class RaceEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;
  private envTex: THREE.Texture;
  private weatherRig: WeatherLightingRig;
  public audio = new AudioEngine();

  private mode: EngineMode = 'showroom';
  private paused = false;
  private frameId = 0;
  private lastTime = performance.now();
  private elapsed = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;

  // Showroom state
  private showroomGroup = new THREE.Group();
  private showroomDisposables: Array<{ dispose: () => void }> = [];
  private showroomCar: CarRig | null = null;
  private showroomAngle = 0.6;
  private showroomTargetAngle = 0.6;
  private showroomDist = 6.2;
  private showroomTargetDist = 6.2;
  private showroomPitch = 0.24;
  private showroomTargetPitch = 0.24;
  private showroomAutoOrbit = true;

  // Race state
  private activeTrack: BuiltTrack | null = null;
  private raceConfig: RaceConfig | null = null;
  private racers: RacerEntity[] = [];
  private playerRacer: RacerEntity | null = null;
  private playerOwned: OwnedVehicleState | null = null;
  private manualGearbox = false;
  private cameraMode: CameraMode = 'chase';
  private countdownTimer = 3.5;
  private lastCountdownBeep = 4;
  private raceElapsed = 0;
  private currentLapStart = 0;
  private bestLapTime: number | null = null;
  private raceFinishedNotified = false;
  private lastTelemetryEmit = 0;
  private playerNitroActive = false;
  private lastPlayerBraking = false;
  private smoothedSteer = 0;
  private gyroSteer = 0;

  // Sparks particle pool
  private sparkPoints: THREE.Points;
  private sparkPositions: Float32Array;
  private sparkVelocities: Float32Array;
  private sparkLife = 0;

  // Tire smoke / sand dust / rain spray particle pool
  private sprayPoints: THREE.Points;
  private sprayPositions: Float32Array;
  private sprayVelocities: Float32Array;
  private sprayCursor = 0;

  // AI Breakdown smoke & fire particle pools
  private smokePoints: THREE.Points;
  private smokePositions: Float32Array;
  private smokeVelocities: Float32Array;
  private smokeLife: Float32Array;
  private smokeCursor = 0;

  private firePoints: THREE.Points;
  private firePositions: Float32Array;
  private fireVelocities: Float32Array;
  private fireLife: Float32Array;
  private fireCursor = 0;

  // Inputs
  public input: InputState = {
    throttle: 0,
    brake: 0,
    steer: 0,
    nitro: false,
    handbrake: false,
  };
  private keysHeld = new Set<string>();

  // Callbacks
  private onTelemetry?: (t: RaceTelemetry) => void;
  private onRaceComplete?: (summary: RaceResultSummary) => void;

  constructor(
    container: HTMLElement,
    callbacks: {
      onTelemetry?: (t: RaceTelemetry) => void;
      onRaceComplete?: (summary: RaceResultSummary) => void;
    },
  ) {
    this.container = container;
    this.onTelemetry = callbacks.onTelemetry;
    this.onRaceComplete = callbacks.onRaceComplete;

    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.86;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      55,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.15,
      2000,
    );

    this.envTex = setupStudioEnvironment(this.renderer, this.scene);
    this.weatherRig = createWeatherLightingRig(this.scene, this.isSoftwareGl);

    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight),
        0.14,
        0.25,
        0.96,
      );
      this.composer.addPass(this.bloomPass);
    }

    // Build Showroom Stage
    this.initShowroomStage();
    this.scene.add(this.showroomGroup);

    // Init Spark Particle Pool
    const sparkCount = 40;
    this.sparkPositions = new Float32Array(sparkCount * 3);
    this.sparkVelocities = new Float32Array(sparkCount * 3);
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xfdba74,
      size: 0.25,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    this.sparkPoints.visible = false;
    this.sparkPoints.frustumCulled = false;
    this.scene.add(this.sparkPoints);

    // Init Tire Smoke / Rain Spray Particle Pool
    const sprayCount = 80;
    this.sprayPositions = new Float32Array(sprayCount * 3);
    this.sprayVelocities = new Float32Array(sprayCount * 3);
    for (let i = 0; i < sprayCount; i++) {
      this.sprayPositions[i * 3 + 1] = -999;
    }
    const sprayGeo = new THREE.BufferGeometry();
    sprayGeo.setAttribute('position', new THREE.BufferAttribute(this.sprayPositions, 3));
    const sprayMat = new THREE.PointsMaterial({
      color: 0xd6c39c,
      size: 0.48,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    this.sprayPoints = new THREE.Points(sprayGeo, sprayMat);
    this.sprayPoints.frustumCulled = false;
    this.scene.add(this.sprayPoints);

    // Init AI Breakdown Smoke Pool
    const smokeCount = 160;
    this.smokePositions = new Float32Array(smokeCount * 3);
    this.smokeVelocities = new Float32Array(smokeCount * 3);
    this.smokeLife = new Float32Array(smokeCount);
    for (let i = 0; i < smokeCount; i++) {
      this.smokePositions[i * 3 + 1] = -999;
    }
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(this.smokePositions, 3));
    const smokeMat = new THREE.PointsMaterial({
      color: 0x374151,
      size: 1.45,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });
    this.smokePoints = new THREE.Points(smokeGeo, smokeMat);
    this.smokePoints.frustumCulled = false;
    this.scene.add(this.smokePoints);

    // Init AI Engine Fire Pool
    const fireCount = 110;
    this.firePositions = new Float32Array(fireCount * 3);
    this.fireVelocities = new Float32Array(fireCount * 3);
    this.fireLife = new Float32Array(fireCount);
    for (let i = 0; i < fireCount; i++) {
      this.firePositions[i * 3 + 1] = -999;
    }
    const fireGeo = new THREE.BufferGeometry();
    fireGeo.setAttribute('position', new THREE.BufferAttribute(this.firePositions, 3));
    const fireMat = new THREE.PointsMaterial({
      color: 0xf97316,
      size: 1.05,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.firePoints = new THREE.Points(fireGeo, fireMat);
    this.firePoints.frustumCulled = false;
    this.scene.add(this.firePoints);

    this.bindEvents();
    this.startLoop();
  }

  private initShowroomStage(): void {
    const floorTex = createShowroomFloorTexture(this.maxAnisotropy);
    const floorGeo = new THREE.CircleGeometry(36, 48);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.42,
      metalness: 0.42,
      envMapIntensity: 0.65,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    this.showroomGroup.add(floor);

    // Glowing ring plinth
    const ringGeo = new THREE.RingGeometry(3.2, 3.32, 64);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.02;
    this.showroomGroup.add(ring);
    this.showroomDisposables.push(floorTex, floorGeo, floorMat, ringGeo, ringMat);

    // Distant Biophilic Eco-Tower Horizon Skyline & Lush Green Hills
    const horizonTowers: EcoTowerPlacement[] = [];
    const towerCount = 14;
    for (let i = 0; i < towerCount; i++) {
      const ang = (i / towerCount) * Math.PI * 2;
      const dist = 115 + (i % 3) * 18;
      horizonTowers.push({
        x: Math.cos(ang) * dist,
        y: -2.0,
        z: Math.sin(ang) * dist,
        h: 36 + ((i * 19) % 38),
        w: 12 + ((i * 7) % 8),
        rot: -ang + 0.4,
        clusterId: 0,
      });
    }
    addBiophilicEcoTowers(this.showroomGroup, horizonTowers, false, this.maxAnisotropy, this.showroomDisposables);

    const hillGeo = new THREE.IcosahedronGeometry(1, 2);
    const hillMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.02 });
    const hillCount = 24;
    const hills = new THREE.InstancedMesh(hillGeo, hillMat, hillCount);
    const dummy = new THREE.Object3D();
    const hillColor = new THREE.Color();
    for (let i = 0; i < hillCount; i++) {
      const ang = (i / hillCount) * Math.PI * 2 + 0.14;
      const dist = 88 + (i % 4) * 18;
      const sc = 16 + (i % 5) * 6;
      dummy.position.set(Math.cos(ang) * dist, -3.5, Math.sin(ang) * dist);
      dummy.rotation.set(0, ang, 0);
      dummy.scale.set(sc * 1.6, sc * 0.48, sc * 1.3);
      dummy.updateMatrix();
      hills.setMatrixAt(i, dummy.matrix);
      hillColor.setHSL(0.27 + (i % 4) * 0.015, 0.56, 0.28 + (i % 3) * 0.04);
      hills.setColorAt(i, hillColor);
    }
    hills.instanceMatrix.needsUpdate = true;
    if (hills.instanceColor) hills.instanceColor.needsUpdate = true;
    hills.computeBoundingSphere();
    this.showroomGroup.add(hills);
    this.showroomDisposables.push(hillGeo, hillMat);

    // Studio Softbox Area Lights on GPU
    if (!this.isSoftwareGl) {
      const panel1 = new THREE.RectAreaLight(0xffffff, 1.7, 8, 2.5);
      panel1.position.set(0, 5.2, 3.5);
      panel1.lookAt(0, 0.5, 0);
      this.showroomGroup.add(panel1);

      const panel2 = new THREE.RectAreaLight(0x93c5fd, 1.0, 7, 2);
      panel2.position.set(-5, 3.8, -3);
      panel2.lookAt(0, 0.5, 0);
      this.showroomGroup.add(panel2);
    }
  }

  public setShowroomVehicle(spec: VehicleSpec, customization: VehicleCustomization): void {
    if (this.showroomCar) {
      this.showroomGroup.remove(this.showroomCar.root);
      this.showroomCar.dispose();
      this.showroomCar = null;
    }
    this.showroomCar = buildProceduralCar(spec, customization, {
      maxAnisotropy: this.maxAnisotropy,
      isSoftwareGl: this.isSoftwareGl,
      withSpotLights: false,
    });
    this.showroomCar.root.position.set(0, 0, 0);
    this.showroomGroup.add(this.showroomCar.root);
    this.audio.setProfile(spec.engineSound);
  }

  public setShowroomCameraPreset(preset: 'hero' | 'rear' | 'wheel' | 'top'): void {
    this.showroomAutoOrbit = preset === 'hero';
    if (preset === 'hero') {
      this.showroomTargetAngle = 0.65;
      this.showroomTargetDist = 6.0;
      this.showroomTargetPitch = 0.24;
    } else if (preset === 'rear') {
      this.showroomTargetAngle = 2.75;
      this.showroomTargetDist = 5.5;
      this.showroomTargetPitch = 0.22;
    } else if (preset === 'wheel') {
      this.showroomTargetAngle = 1.35;
      this.showroomTargetDist = 3.8;
      this.showroomTargetPitch = 0.12;
    } else {
      this.showroomTargetAngle = 0.1;
      this.showroomTargetDist = 7.4;
      this.showroomTargetPitch = 0.72;
    }
  }

  public orbitShowroom(dx: number, dy: number): void {
    this.showroomAutoOrbit = false;
    this.showroomTargetAngle -= dx * 0.008;
    this.showroomTargetPitch = THREE.MathUtils.clamp(this.showroomTargetPitch + dy * 0.005, 0.08, 0.95);
  }

  public enterShowroom(spec: VehicleSpec, customization: VehicleCustomization): void {
    this.cleanupRace();
    this.mode = 'showroom';
    this.paused = false;
    this.showroomGroup.visible = true;
    this.setShowroomVehicle(spec, customization);
    this.audio.update(0, 0, 0, 'clear', false);
  }

  public startRace(
    config: RaceConfig,
    ownedVehicle: OwnedVehicleState,
    driverName: string,
    clanTag: string,
    manualGearbox: boolean,
  ): void {
    this.cleanupRace();
    this.mode = 'race';
    this.paused = false;
    this.showroomGroup.visible = false;
    this.raceConfig = config;
    this.playerOwned = ownedVehicle;
    this.manualGearbox = manualGearbox;
    this.countdownTimer = 3.5;
    this.lastCountdownBeep = 4;
    this.raceElapsed = 0;
    this.currentLapStart = 0;
    this.bestLapTime = null;
    this.raceFinishedNotified = false;
    this.smoothedSteer = 0;
    this.gyroSteer = 0;
    this.lastPlayerBraking = false;
    this.cameraMode = 'chase';

    const trackDef = getTrackById(config.trackId);
    this.activeTrack = build3DTrack(trackDef, config.weather, this.maxAnisotropy, this.isSoftwareGl);
    this.scene.add(this.activeTrack.group);

    const totalCars = config.mode === 'Time Trial' ? 1 : Math.max(1, Math.min(20, config.gridSize));
    const playerSpec = getVehicleById(ownedVehicle.vehicleId);
    const playerStats = computeEffectiveStats(playerSpec, ownedVehicle);

    this.audio.init();
    this.audio.setProfile(playerSpec.engineSound);

    // Build grid (Player starts near back/mid grid for thrilling overtakes, or P1 in Time Trial)
    const playerGridSlot = totalCars === 1 ? 0 : Math.min(totalCars - 1, Math.floor(totalCars * 0.65));

    // Pool AI candidates from similar or higher performance bracket
    const aiPool = VEHICLE_CATALOG.filter(
      (v) => v.id !== playerSpec.id && Math.abs(v.topSpeedKmh - playerSpec.topSpeedKmh) < 65,
    );

    const difficultyBase =
      config.difficulty === 'Pemula'
        ? 0.72
        : config.difficulty === 'Amatir'
          ? 0.82
          : config.difficulty === 'Pro'
            ? 0.92
            : config.difficulty === 'Legenda'
              ? 1.01
              : 0.88;

    const aiSlots: number[] = [];
    for (let s = 0; s < totalCars; s++) {
      if (s !== playerGridSlot) aiSlots.push(s);
    }
    // Shuffle AI slots deterministically-ish to pick realistic mechanical failure & engine fire incidents
    const shuffledAi = [...aiSlots].sort(() => Math.random() - 0.5);
    const fireSlotSet = new Set<number>(shuffledAi.length >= 4 ? [shuffledAi[0]] : []);
    const mogokSlotSet = new Set<number>(
      shuffledAi.length >= 6 ? [shuffledAi[1], shuffledAi[2]] : shuffledAi.length >= 3 ? [shuffledAi[1]] : [],
    );

    for (let slot = 0; slot < totalCars; slot++) {
      const isPlayer = slot === playerGridSlot;
      const spec = isPlayer
        ? playerSpec
        : aiPool[(slot * 7) % Math.max(1, aiPool.length)] || VEHICLE_CATALOG[slot % VEHICLE_CATALOG.length];

      const custom: VehicleCustomization = isPlayer
        ? ownedVehicle.customization
        : {
            bodyColor: spec.defaultColor,
            secondaryColor: spec.accentColor,
            rimColor: '#cbd5e1',
            headlightTint: '#e0f2fe',
            livery: slot % 2 === 0 ? 'apex-gp' : 'racing-stripes',
            rimStyle: '5-spoke',
            bodyKit: spec.category.includes('Racing') ? 'endurance-carbon' : 'street-aero',
            sticker: AI_CLANS[slot % AI_CLANS.length],
            racingNumber: String((slot + 11) % 99).padStart(2, '0'),
            metallic: 0.85,
            roughness: 0.16,
          };

      const rig = buildProceduralCar(spec, custom, {
        maxAnisotropy: this.maxAnisotropy,
        isSoftwareGl: this.isSoftwareGl,
        withSpotLights: isPlayer,
      });
      this.scene.add(rig.root);

      // Staggered 2-column grid behind start line
      const gridBackDist = (slot + 1) * 8.5;
      const uStart = ((1 - gridBackDist / this.activeTrack.totalLength) % 1 + 1) % 1;
      const laneSide = slot % 2 === 0 ? -3.4 : 3.4;

      this.activeTrack.sampleAtU(uStart, _v1, _v2, _v3);
      const pos = _v1.clone().addScaledVector(_v3, laneSide);
      pos.y += 0.04;
      const heading = Math.atan2(_v2.x, _v2.z);

      rig.root.position.copy(pos);
      rig.root.rotation.y = heading;

      const scheduledFailure: 'normal' | 'mogok' | 'terbakar' = isPlayer
        ? 'normal'
        : fireSlotSet.has(slot)
          ? 'terbakar'
          : mogokSlotSet.has(slot)
            ? 'mogok'
            : 'normal';

      const entity: RacerEntity = {
        id: isPlayer ? 'player' : `ai-${slot}`,
        name: isPlayer ? driverName : AI_NAMES[slot % AI_NAMES.length],
        carName: spec.name,
        clanTag: isPlayer ? clanTag : AI_CLANS[slot % AI_CLANS.length],
        isPlayer,
        rig,
        spec,
        position: pos,
        heading,
        speed: 0,
        lateralVel: 0,
        steerAngle: 0,
        pitch: 0,
        slopePitch: 0,
        roll: 0,
        rpm: 1200,
        maxRpm: spec.engineSound === 'ev-whine' ? 16000 : 8500,
        gear: 1,
        nitro: isPlayer ? playerStats.nitroCapacity : 100,
        maxNitro: isPlayer ? playerStats.nitroCapacity : 100,
        tireWear: 100,
        fuel: 100,
        damage: 0,
        lap: 1,
        lastU: uStart,
        totalProgress: uStart - 1, // starts slightly behind line
        trackHintIdx: 0,
        finished: false,
        finishTime: 0,
        inPit: false,
        pitTimer: 0,
        pitRequested: false,
        aiLaneOffset: laneSide,
        aiTargetOffset: laneSide,
        aiSkill: difficultyBase + ((slot % 5) - 2) * 0.028,
        aiMistakeTimer: 0,
        aiPitDone: false,
        aiCondition: 'normal',
        aiScheduledFailure: scheduledFailure,
        aiFailureAtSec: scheduledFailure === 'normal' ? -1 : 18 + Math.random() * 34,
        aiFailureSide: slot % 2 === 0 ? -1 : 1,
        aiSurgePhase: slot * 1.37,
      };

      this.racers.push(entity);
      if (isPlayer) {
        this.playerRacer = entity;
      }
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    if (p) {
      this.audio.update(0, 0, 0, 'clear', false);
    }
  }

  public cycleCamera(): CameraMode {
    const order: CameraMode[] = ['chase', 'hood', 'bumper', 'cinematic'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    return this.cameraMode;
  }

  public requestPitStop(): void {
    if (this.playerRacer && !this.playerRacer.finished) {
      this.playerRacer.pitRequested = !this.playerRacer.pitRequested;
    }
  }

  public shiftGear(delta: 1 | -1): void {
    if (!this.playerRacer || !this.manualGearbox) return;
    this.playerRacer.gear = THREE.MathUtils.clamp(this.playerRacer.gear + delta, 1, 6);
    this.audio.playShiftPop();
  }

  public setGyroSteer(val: number): void {
    this.gyroSteer = THREE.MathUtils.clamp(val, -1, 1);
  }

  private cleanupRace(): void {
    for (const r of this.racers) {
      this.scene.remove(r.rig.root);
      r.rig.dispose();
    }
    this.racers = [];
    this.playerRacer = null;
    if (this.activeTrack) {
      this.scene.remove(this.activeTrack.group);
      this.activeTrack.dispose();
      this.activeTrack = null;
    }
    this.sparkPoints.visible = false;
    for (let i = 0; i < this.smokeLife.length; i++) {
      this.smokeLife[i] = 0;
      this.smokePositions[i * 3 + 1] = -999;
    }
    for (let i = 0; i < this.fireLife.length; i++) {
      this.fireLife[i] = 0;
      this.firePositions[i * 3 + 1] = -999;
    }
    (this.smokePoints.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.firePoints.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
    if (this.bloomPass) this.bloomPass.resolution.set(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.mode !== 'race') return;
    const code = e.code;
    this.keysHeld.add(code);

    if (code === 'KeyC') this.cycleCamera();
    if (code === 'KeyP') this.requestPitStop();
    if (code === 'KeyE') this.shiftGear(1);
    if (code === 'KeyQ') this.shiftGear(-1);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private handleBlur = (): void => {
    this.keysHeld.clear();
    this.input.throttle = 0;
    this.input.brake = 0;
    this.input.steer = 0;
    this.input.nitro = false;
    this.input.handbrake = false;
  };

  private startLoop(): void {
    const tick = () => {
      const now = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      this.stepSimulation(dt);

      if (this.isSoftwareGl || !this.composer) {
        this.renderer.render(this.scene, this.camera);
      } else {
        this.composer.render();
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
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

  private stepSimulation(dt: number): void {
    this.elapsed += dt;

    if (this.mode === 'showroom') {
      if (this.showroomAutoOrbit) {
        this.showroomTargetAngle += dt * 0.24;
      }
      this.showroomAngle = THREE.MathUtils.damp(this.showroomAngle, this.showroomTargetAngle, 5, dt);
      this.showroomDist = THREE.MathUtils.damp(this.showroomDist, this.showroomTargetDist, 5, dt);
      this.showroomPitch = THREE.MathUtils.damp(this.showroomPitch, this.showroomTargetPitch, 5, dt);

      const cx = Math.sin(this.showroomAngle) * Math.cos(this.showroomPitch) * this.showroomDist;
      const cy = Math.sin(this.showroomPitch) * this.showroomDist + 0.65;
      const cz = Math.cos(this.showroomAngle) * Math.cos(this.showroomPitch) * this.showroomDist;
      this.camera.position.set(cx, cy, cz);
      this.camera.lookAt(0, 0.62, 0);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 46, 6, dt);
      this.camera.updateProjectionMatrix();

      _v1.set(0, 0, 0);
      this.weatherRig.update(dt, this.elapsed, 'clear', 'sunset', _v1);
      return;
    }

    if (this.paused || !this.activeTrack || !this.raceConfig || !this.playerRacer) {
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    // Countdown before lights out
    if (this.countdownTimer > 0) {
      this.countdownTimer -= dt;
      const secCeil = Math.ceil(this.countdownTimer);
      if (secCeil < this.lastCountdownBeep && secCeil >= 0) {
        this.lastCountdownBeep = secCeil;
        this.audio.playCountdownBeep(secCeil === 0);
      }
    } else {
      this.raceElapsed += dt;
    }

    // Weather & Day-Night lighting update
    const { nightAmount, weatherLabel, timeLabel } = this.weatherRig.update(
      dt,
      this.elapsed,
      this.raceConfig.weather,
      this.raceConfig.timeOfDay,
      this.playerRacer.position,
      this.activeTrack.roadMaterial,
    );

    const lightsOn =
      nightAmount > 0.35 ||
      this.raceConfig.weather === 'rain' ||
      this.raceConfig.weather === 'storm' ||
      this.raceConfig.weather === 'fog';

    // Update player & AI physics
    const canDrive = this.countdownTimer <= 0;
    for (const racer of this.racers) {
      if (racer.isPlayer) {
        this.updatePlayerPhysics(racer, dt, canDrive, lightsOn);
      } else {
        this.updateAIPhysics(racer, dt, canDrive, lightsOn);
      }
    }

    // Car-to-car collisions
    this.resolveCarCollisions();

    // Update spark, tire/sand spray, and AI smoke/fire particles
    this.updateSparks(dt);
    this.updateTireSpray(dt);
    this.updateFailureParticles(dt);

    // Update camera
    this.updateRaceCamera(dt);

    // Check race completion
    if (this.playerRacer.finished && !this.raceFinishedNotified) {
      this.raceFinishedNotified = true;
      this.audio.update(0, 0, 0, this.raceConfig.weather, false);
      const standings = this.computeStandings();
      const playerStanding = standings.find((s) => s.isPlayer)!;
      const trackDef = getTrackById(this.raceConfig.trackId);

      if (this.onRaceComplete) {
        const pos = playerStanding.position;
        const basePrize =
          this.raceConfig.mode === 'Time Trial'
            ? 8500
            : Math.max(4500, Math.round((standings.length - pos + 1) * 2800 * (this.raceConfig.laps * 0.45)));
        const cleanBonus = this.playerRacer.damage < 15 ? Math.round(basePrize * 0.25) : 0;
        const xpEarned = Math.max(120, Math.round((standings.length - pos + 1) * 45 + this.raceConfig.laps * 40));

        this.onRaceComplete({
          position: pos,
          totalCars: standings.length,
          bestLapTime: this.bestLapTime,
          totalTime: this.playerRacer.finishTime,
          creditsEarned: basePrize,
          xpEarned,
          sponsorBonus: 0,
          cleanRaceBonus: cleanBonus,
          mode: this.raceConfig.mode,
          trackName: trackDef.name,
          careerEventId: this.raceConfig.careerEventId,
        });
      }
    }

    // Emit HUD telemetry at ~16 Hz
    if (this.onTelemetry && this.elapsed - this.lastTelemetryEmit >= 0.06) {
      this.lastTelemetryEmit = this.elapsed;
      this.emitTelemetry(weatherLabel, timeLabel);
    }
  }

  private getEffectiveInput() {
    const kThrottle =
      this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') ? 1 : 0;
    const kBrake =
      this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') ? 1 : 0;
    const kLeft =
      this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') ? 1 : 0;
    const kRight =
      this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') ? 1 : 0;
    const kNitro =
      this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight') || this.keysHeld.has('KeyN');
    const kHandbrake = this.keysHeld.has('Space');

    const steer =
      Math.abs(kLeft - kRight) > 0.01
        ? kLeft - kRight
        : Math.abs(this.input.steer) > 0.01
          ? this.input.steer
          : this.gyroSteer;

    return {
      throttle: Math.max(kThrottle, this.input.throttle),
      brake: Math.max(kBrake, this.input.brake),
      steer,
      nitro: kNitro || this.input.nitro,
      handbrake: kHandbrake || this.input.handbrake,
    };
  }

  private updatePlayerPhysics(racer: RacerEntity, dt: number, canDrive: boolean, lightsOn: boolean): void {
    if (!this.activeTrack || !this.raceConfig || !this.playerOwned) return;

    const stats = computeEffectiveStats(racer.spec, this.playerOwned);
    const inp = canDrive
      ? this.getEffectiveInput()
      : { throttle: 0, brake: 0, steer: 0, nitro: false, handbrake: false };

    // Handle active Pit Stop
    if (racer.inPit) {
      racer.speed = THREE.MathUtils.damp(racer.speed, 0, 8, dt);
      racer.pitTimer -= dt;
      if (racer.pitTimer <= 0) {
        racer.inPit = false;
        racer.pitRequested = false;
        racer.tireWear = 100;
        racer.fuel = 100;
        racer.damage = 0;
        racer.rig.frontBumper.rotation.set(0, 0, 0);
        racer.rig.frontBumper.position.y = 0.12;
      }
      this.audio.update(0.15, 0, 0, this.raceConfig.weather, true);
      return;
    }

    // Weather + Tire Compound grip calculation
    const w = this.raceConfig.weather;
    const comp = this.raceConfig.tireCompound;
    let weatherGrip = 1.0;
    if (w === 'rain' || w === 'storm') {
      weatherGrip = comp === 'Wet' ? (w === 'storm' ? 0.88 : 0.94) : comp === 'Soft' ? 0.64 : 0.72;
    } else if (w === 'fog') {
      weatherGrip = 0.91;
    } else {
      weatherGrip = comp === 'Soft' ? 1.12 : comp === 'Medium' ? 1.02 : comp === 'Hard' ? 0.94 : 0.84;
    }

    const wearPenalty = 0.7 + 0.3 * (racer.tireWear / 100);
    const damageFactor = 1 - (racer.damage / 100) * 0.28;
    const maxSpeedMs = (stats.topSpeedKmh / 3.6) * damageFactor;

    // Nitro boost (works with throttle OR directly when nitro orb/button is pressed)
    const effectiveThrottle = Math.max(inp.throttle, inp.nitro && racer.nitro > 1 ? 1 : 0);
    const usingNitro = inp.nitro && racer.nitro > 1 && effectiveThrottle > 0.2;
    this.playerNitroActive = usingNitro;
    if (usingNitro) {
      racer.nitro = Math.max(0, racer.nitro - dt * 24);
    } else {
      racer.nitro = Math.min(racer.maxNitro, racer.nitro + dt * 3.5);
    }
    for (const f of racer.rig.nitroFlames) {
      f.visible = usingNitro;
      if (usingNitro) {
        f.scale.set(1.1 + Math.random() * 0.25, 0.9 + Math.random() * 0.7, 1.1 + Math.random() * 0.25);
      }
    }

    // Longitudinal acceleration & drag
    const powerToWeight = stats.hp / stats.weightKg;
    const baseAccel = (11.5 + powerToWeight * 24.5) * damageFactor * (usingNitro ? 1.42 : 1.0);
    const brakeDecel = (24 + stats.braking * 0.22) * weatherGrip;

    if (effectiveThrottle > 0) {
      const speedRatio = Math.max(0, racer.speed / (maxSpeedMs * (usingNitro ? 1.14 : 1.0)));
      const accelForce = baseAccel * effectiveThrottle * Math.max(0.08, 1 - speedRatio * speedRatio);
      racer.speed += accelForce * dt;
    }
    if (inp.brake > 0) {
      if (racer.speed > 1.5) {
        racer.speed -= brakeDecel * inp.brake * dt;
      } else {
        // Reverse
        racer.speed = Math.max(-18, racer.speed - 14 * inp.brake * dt);
      }
    }
    if (inp.handbrake) {
      racer.speed *= Math.max(0, 1 - dt * 1.8);
    }

    // Aerodynamic drag & rolling resistance
    const drag = 0.00048 * racer.speed * Math.abs(racer.speed) + 0.45 * Math.sign(racer.speed);
    racer.speed -= drag * dt;
    if (Math.abs(racer.speed) < 0.08 && inp.throttle === 0 && inp.brake === 0) {
      racer.speed = 0;
    }

    // Smooth, lowered navigation / steering sensitivity
    this.smoothedSteer = THREE.MathUtils.damp(this.smoothedSteer, inp.steer, 5.8, dt);
    const activeSteer = Math.abs(this.smoothedSteer) < 0.008 ? 0 : this.smoothedSteer;

    const speedNorm = Math.min(1, Math.abs(racer.speed) / 55);
    const aeroGrip = 1 + (stats.downforce / 100) * speedNorm * 0.42;
    const totalGrip = weatherGrip * wearPenalty * aeroGrip * (inp.handbrake ? 0.55 : 1.0);
    const turnRate =
      (0.86 + (stats.handling / 100) * 0.48) *
      (0.32 + 0.68 * Math.min(1, Math.abs(racer.speed) / 16)) *
      (1 - speedNorm * 0.42) *
      Math.min(1.18, totalGrip);

    const targetSteer = activeSteer * 0.38;
    racer.steerAngle = THREE.MathUtils.damp(racer.steerAngle, targetSteer, 10, dt);

    if (Math.abs(racer.speed) > 0.4) {
      const dirSign = racer.speed >= 0 ? 1 : -1;
      racer.heading += activeSteer * turnRate * dirSign * dt;
    }

    // Lateral velocity & drift slip
    const forwardX = Math.sin(racer.heading);
    const forwardZ = Math.cos(racer.heading);
    const targetLat = -activeSteer * racer.speed * (inp.handbrake ? 0.28 : 0.11) / Math.max(0.6, totalGrip);
    racer.lateralVel = THREE.MathUtils.damp(racer.lateralVel, targetLat, 6.0 * totalGrip, dt);

    const rightX = Math.cos(racer.heading);
    const rightZ = -Math.sin(racer.heading);

    racer.position.x += (forwardX * racer.speed + rightX * racer.lateralVel) * dt;
    racer.position.z += (forwardZ * racer.speed + rightZ * racer.lateralVel) * dt;

    // Sample Track bounds, elevation, sandy shoulder & non-sticking guardrails
    const { sample, index } = this.activeTrack.sampleClosest(racer.position, racer.trackHintIdx);
    racer.trackHintIdx = index;
    racer.position.y = sample.point.y + 0.04;

    // Uphill/downhill slope alignment & gravity effect
    const trackYaw = Math.atan2(sample.tangent.x, sample.tangent.z);
    const forwardAlign = Math.cos(racer.heading - trackYaw);
    const targetSlopePitch = -Math.asin(THREE.MathUtils.clamp(sample.tangent.y * forwardAlign, -0.45, 0.45));
    racer.slopePitch = THREE.MathUtils.damp(racer.slopePitch, targetSlopePitch, 10, dt);
    if (Math.abs(racer.speed) > 0.5) {
      racer.speed -= sample.tangent.y * forwardAlign * 8.5 * dt;
    }

    // Outer boundary inside 6.5m sandy shoulder with clean elastic rebound (car never sticks to wall)
    const maxHalf = this.activeTrack.roadWidth * 0.5 + 5.1;
    if (Math.abs(sample.lateralOffset) > maxHalf) {
      const sign = Math.sign(sample.lateralOffset);
      const bounceOffset = maxHalf - 0.55;
      racer.position.x = sample.point.x + sample.right.x * sign * bounceOffset;
      racer.position.z = sample.point.z + sample.right.z * sign * bounceOffset;

      if (Math.abs(racer.speed) > 14) {
        const impactStrength = Math.min(1, Math.abs(racer.speed) / 75);
        racer.damage = Math.min(100, racer.damage + impactStrength * 6);
        racer.speed *= 0.86;
        this.shakeIntensity = Math.max(this.shakeIntensity, impactStrength * 0.42);
        this.spawnSparks(racer.position);
        this.audio.playImpact(impactStrength);
        racer.rig.frontBumper.rotation.z = (Math.random() - 0.5) * 0.14 * (racer.damage / 100);
        racer.rig.frontBumper.rotation.x = 0.09 * (racer.damage / 100);
      } else {
        racer.speed *= 0.95;
      }

      // Elastic inward bounce & deflect heading back toward track center
      racer.lateralVel = -sign * Math.max(2.6, Math.min(8.5, Math.abs(racer.speed) * 0.22));
      const escapeAngle = trackYaw - sign * 0.16;
      const diff = Math.atan2(Math.sin(escapeAngle - racer.heading), Math.cos(escapeAngle - racer.heading));
      racer.heading += diff * 0.72;
      this.smoothedSteer *= 0.35;
    }

    // Sandy border drag when off asphalt onto sandy runoff
    if (Math.abs(sample.lateralOffset) > this.activeTrack.roadWidth * 0.5 + 1.1) {
      racer.speed *= Math.max(0.92, 1 - dt * 0.95);
    }

    // Tire wear & Fuel consumption
    const skidIntensity = Math.min(1, Math.abs(racer.lateralVel) / 6 + (inp.handbrake && racer.speed > 8 ? 0.5 : 0));
    const wearRate = (comp === 'Soft' ? 0.55 : comp === 'Medium' ? 0.35 : 0.22) * (1 + skidIntensity * 2.2);
    racer.tireWear = Math.max(5, racer.tireWear - wearRate * dt);
    racer.fuel = Math.max(0, racer.fuel - (0.14 + inp.throttle * 0.22) * dt);

    // Pit Lane Trigger near Start/Finish right shoulder
    const nearPitZone = (sample.u > 0.93 || sample.u < 0.04) && sample.lateralOffset > this.activeTrack.roadWidth * 0.45;
    if (racer.pitRequested && nearPitZone && !racer.finished) {
      racer.inPit = true;
      racer.pitTimer = 3.0;
    }

    // Update Lap & Progress
    this.updateLapProgress(racer, sample.u);

    // Gearbox & RPM simulation
    const speedKmh = Math.abs(racer.speed) * 3.6;
    if (!this.manualGearbox) {
      const targetGear = Math.max(
        1,
        Math.min(6, Math.ceil((speedKmh / Math.max(180, stats.topSpeedKmh)) * 6)),
      );
      if (targetGear !== racer.gear && racer.speed > 5) {
        if (targetGear > racer.gear) this.audio.playShiftPop();
        racer.gear = targetGear;
      }
    }
    const gearMin = ((racer.gear - 1) / 6) * stats.topSpeedKmh * 0.72;
    const gearSpan = (stats.topSpeedKmh / 5.5);
    const targetRpm = THREE.MathUtils.clamp(
      1300 + ((speedKmh - gearMin) / Math.max(30, gearSpan)) * (racer.maxRpm - 1800) + inp.throttle * 650,
      1100,
      racer.maxRpm,
    );
    racer.rpm = THREE.MathUtils.damp(racer.rpm, targetRpm, 12, dt);

    // Suspension pitch & roll + lights + wheel animation
    const targetPitch = (inp.brake * 0.045 - inp.throttle * 0.032) * (1 - (this.playerOwned.upgrades.suspension * 0.08));
    const targetRoll = -activeSteer * speedNorm * 0.045;
    racer.pitch = THREE.MathUtils.damp(racer.pitch, targetPitch, 9, dt);
    racer.roll = THREE.MathUtils.damp(racer.roll, targetRoll, 9, dt);

    this.lastPlayerBraking = inp.brake > 0.1;
    this.applyCarTransformAndVisuals(racer, dt, this.lastPlayerBraking, lightsOn);

    // Audio synth
    this.audio.update(racer.rpm / racer.maxRpm, inp.throttle, skidIntensity, this.raceConfig.weather, true);
  }

  private updateAIPhysics(racer: RacerEntity, dt: number, canDrive: boolean, lightsOn: boolean): void {
    if (!this.activeTrack || !this.raceConfig) return;

    if (!canDrive) {
      this.applyCarTransformAndVisuals(racer, dt, false, lightsOn);
      return;
    }

    if (racer.inPit) {
      racer.speed = THREE.MathUtils.damp(racer.speed, 0, 8, dt);
      racer.pitTimer -= dt;
      if (racer.pitTimer <= 0) {
        racer.inPit = false;
        racer.tireWear = 100;
        racer.aiPitDone = true;
      }
      this.applyCarTransformAndVisuals(racer, dt, true, lightsOn);
      return;
    }

    // Lookahead point along track spline
    const { sample, index } = this.activeTrack.sampleClosest(racer.position, racer.trackHintIdx);
    racer.trackHintIdx = index;
    const lookAheadU = (sample.u + 0.026) % 1;
    const midLookAheadU = (sample.u + 0.055) % 1;
    const farLookAheadU = (sample.u + 0.09) % 1;

    this.activeTrack.sampleAtU(lookAheadU, _v1, _v2, _v3);
    const nearTanX = _v2.x;
    const nearTanZ = _v2.z;
    const targetPos = _v1.clone().addScaledVector(_v3, racer.aiLaneOffset);

    this.activeTrack.sampleAtU(midLookAheadU, _v1, _v2, _v3);
    const midDot = nearTanX * _v2.x + nearTanZ * _v2.z;
    this.activeTrack.sampleAtU(farLookAheadU, _v1, _v2, _v3);
    const farDot = nearTanX * _v2.x + nearTanZ * _v2.z;
    const cornerDot = THREE.MathUtils.clamp(Math.min(midDot, farDot), 0.35, 1.0);
    const turnCross = nearTanX * _v2.z - nearTanZ * _v2.x;

    // Trigger scheduled mechanical breakdown (mogok) or engine fire (terbakar)
    if (racer.aiCondition === 'normal' && racer.aiFailureAtSec > 0 && this.raceElapsed >= racer.aiFailureAtSec) {
      racer.aiCondition = racer.aiScheduledFailure;
    }

    if (racer.aiCondition !== 'normal') {
      // Pull off to the sandy roadside shoulder, slow down, and emit smoke/flames
      const shoulderOffset = racer.aiFailureSide * (this.activeTrack.roadWidth * 0.5 + 3.2);
      racer.aiLaneOffset = THREE.MathUtils.damp(racer.aiLaneOffset, shoulderOffset, 1.6, dt);
      racer.speed = THREE.MathUtils.damp(
        racer.speed,
        0,
        racer.aiCondition === 'terbakar' ? 1.1 : 0.65,
        dt,
      );

      const dx = targetPos.x - racer.position.x;
      const dz = targetPos.z - racer.position.z;
      const targetHeading = Math.atan2(dx, dz);
      const angleDiff = Math.atan2(Math.sin(targetHeading - racer.heading), Math.cos(targetHeading - racer.heading));
      racer.steerAngle = THREE.MathUtils.clamp(angleDiff * 0.5, -0.32, 0.32);
      if (racer.speed > 1.2) {
        racer.heading += THREE.MathUtils.clamp(angleDiff, -1.8 * dt, 1.8 * dt);
      }

      racer.position.x += Math.sin(racer.heading) * racer.speed * dt;
      racer.position.z += Math.cos(racer.heading) * racer.speed * dt;
      racer.position.y = sample.point.y + 0.04;

      if (Math.random() < 0.72) {
        this.spawnSmoke(racer.position, racer.heading, racer.aiCondition === 'terbakar');
      }
      if (racer.aiCondition === 'terbakar' && Math.random() < 0.85) {
        this.spawnFire(racer.position, racer.heading);
      }

      const hazardBlink = Math.sin(this.elapsed * 9) > 0;
      const aiTrackYaw = Math.atan2(sample.tangent.x, sample.tangent.z);
      const aiAlign = Math.cos(racer.heading - aiTrackYaw);
      const aiSlopePitch = -Math.asin(THREE.MathUtils.clamp(sample.tangent.y * aiAlign, -0.45, 0.45));
      racer.slopePitch = THREE.MathUtils.damp(racer.slopePitch, aiSlopePitch, 10, dt);
      this.applyCarTransformAndVisuals(racer, dt, hazardBlink, lightsOn);
      return;
    }

    // Check traffic directly ahead for overtaking + slipstream drafting on straights
    let blockingAhead = false;
    let slipstreamBoost = 1.0;
    for (const other of this.racers) {
      if (other.id === racer.id) continue;
      const progDiff = other.totalProgress - racer.totalProgress;
      if (progDiff > 0.002 && progDiff < 0.025) {
        const dist = other.position.distanceTo(racer.position);
        if (dist < 28 && cornerDot > 0.96) {
          slipstreamBoost = 1.07;
        }
        if (dist < 15 && Math.abs(other.aiLaneOffset - racer.aiLaneOffset) < 2.8) {
          blockingAhead = true;
        }
      }
    }

    // Dynamic racing line: hug apex on curves, shift to open lane when overtaking on straights
    racer.aiMistakeTimer -= dt;
    if (blockingAhead) {
      racer.aiTargetOffset =
        racer.aiLaneOffset >= 0 ? -this.activeTrack.roadWidth * 0.33 : this.activeTrack.roadWidth * 0.33;
      racer.aiMistakeTimer = 1.2;
    } else if (cornerDot < 0.96) {
      // Lean smoothly toward inside apex of sweeping curve
      racer.aiTargetOffset = THREE.MathUtils.clamp(
        Math.sign(turnCross) * -this.activeTrack.roadWidth * 0.28,
        -this.activeTrack.roadWidth * 0.36,
        this.activeTrack.roadWidth * 0.36,
      );
    } else if (racer.aiMistakeTimer <= 0 && Math.random() < 0.02) {
      racer.aiTargetOffset = (Math.random() - 0.5) * (this.activeTrack.roadWidth * 0.56);
    }
    racer.aiLaneOffset = THREE.MathUtils.damp(racer.aiLaneOffset, racer.aiTargetOffset, 2.2, dt);

    const weatherPenalty =
      this.raceConfig.weather === 'storm' ? 0.84 : this.raceConfig.weather === 'rain' ? 0.9 : 1.0;

    let adaptiveMult = 1.0;
    if (this.raceConfig.difficulty === 'Adaptif' && this.playerRacer) {
      const gap = racer.totalProgress - this.playerRacer.totalProgress;
      adaptiveMult = gap > 0.08 ? 0.92 : gap < -0.08 ? 1.07 : 1.0;
    }

    // Realistic speed variation: surge on straights, throttle modulation & braking through corners
    const straightSurge = cornerDot > 0.965 ? 1.0 + Math.sin(this.elapsed * 0.75 + racer.aiSurgePhase) * 0.055 : 1.0;
    const cornerSpeedFactor = 0.52 + 0.48 * Math.pow(cornerDot, 2.4);
    const baseTop =
      (racer.spec.topSpeedKmh / 3.6) * racer.aiSkill * weatherPenalty * adaptiveMult * slipstreamBoost * straightSurge;
    const desiredSpeed = baseTop * cornerSpeedFactor;

    const isBraking = racer.speed > desiredSpeed + 2.8;
    if (racer.speed < desiredSpeed) {
      const accelBoost = cornerDot > 0.965 ? 1.15 : 0.92;
      racer.speed += (14 + (racer.spec.hp / racer.spec.weightKg) * 18) * accelBoost * dt;
    } else {
      racer.speed -= (isBraking ? 26 : 12) * dt;
    }

    // Steer toward targetPos
    const dx = targetPos.x - racer.position.x;
    const dz = targetPos.z - racer.position.z;
    const targetHeading = Math.atan2(dx, dz);
    const angleDiff = Math.atan2(Math.sin(targetHeading - racer.heading), Math.cos(targetHeading - racer.heading));
    racer.steerAngle = THREE.MathUtils.clamp(angleDiff * 0.65, -0.38, 0.38);
    racer.heading += THREE.MathUtils.clamp(angleDiff, -2.2 * dt, 2.2 * dt);

    racer.position.x += Math.sin(racer.heading) * racer.speed * dt;
    racer.position.z += Math.cos(racer.heading) * racer.speed * dt;
    racer.position.y = sample.point.y + 0.04;

    // Keep AI clear of barriers cleanly
    const aiMaxHalf = this.activeTrack.roadWidth * 0.5 + 3.8;
    if (Math.abs(sample.lateralOffset) > aiMaxHalf) {
      const sign = Math.sign(sample.lateralOffset);
      racer.position.x = sample.point.x + sample.right.x * sign * (aiMaxHalf - 0.3);
      racer.position.z = sample.point.z + sample.right.z * sign * (aiMaxHalf - 0.3);
      racer.speed *= 0.92;
    }

    // AI Pit strategy in Endurance / longer races
    racer.tireWear = Math.max(15, racer.tireWear - dt * 0.35);
    if (
      !racer.aiPitDone &&
      this.raceConfig.laps >= 4 &&
      racer.lap >= Math.ceil(this.raceConfig.laps * 0.5) &&
      sample.u > 0.95 &&
      Math.random() < 0.25
    ) {
      racer.inPit = true;
      racer.pitTimer = 2.8;
    }

    this.updateLapProgress(racer, sample.u);
    const aiTrackYaw = Math.atan2(sample.tangent.x, sample.tangent.z);
    const aiAlign = Math.cos(racer.heading - aiTrackYaw);
    const aiSlopePitch = -Math.asin(THREE.MathUtils.clamp(sample.tangent.y * aiAlign, -0.45, 0.45));
    racer.slopePitch = THREE.MathUtils.damp(racer.slopePitch, aiSlopePitch, 10, dt);
    racer.roll = THREE.MathUtils.damp(racer.roll, -racer.steerAngle * 0.08, 6, dt);
    racer.pitch = THREE.MathUtils.damp(racer.pitch, isBraking ? 0.035 : -0.02, 6, dt);
    this.applyCarTransformAndVisuals(racer, dt, isBraking, lightsOn);
  }

  private applyCarTransformAndVisuals(racer: RacerEntity, dt: number, braking: boolean, lightsOn: boolean): void {
    racer.rig.root.position.copy(racer.position);
    racer.rig.root.rotation.order = 'YXZ';
    racer.rig.root.rotation.set(racer.slopePitch, racer.heading, 0);
    racer.rig.chassisGroup.rotation.x = racer.pitch;
    racer.rig.chassisGroup.rotation.z = racer.roll;

    racer.rig.frontLeftSteer.rotation.y = racer.steerAngle;
    racer.rig.frontRightSteer.rotation.y = racer.steerAngle;

    const spinDelta = (racer.speed / 0.35) * dt;
    for (const wg of racer.rig.wheelSpinGroups) {
      wg.rotation.x += spinDelta;
    }

    // Brake light & glowing disc heat
    racer.rig.tailLightMaterial.emissiveIntensity = braking ? 2.8 : lightsOn ? 1.5 : 0.7;
    const discHeat = braking && racer.speed > 18 ? 1.2 : 0;
    for (const dm of racer.rig.brakeDiscMaterials) {
      dm.emissive.setHex(0xff4500);
      dm.emissiveIntensity = THREE.MathUtils.damp(dm.emissiveIntensity, discHeat, 7, dt);
    }

    // Active headlights & volumetric cones at night/rain/fog
    racer.rig.headLightMaterial.emissiveIntensity = lightsOn ? 2.6 : 1.0;
    for (const spot of racer.rig.headLightSpots) {
      spot.intensity = lightsOn ? 28 : 0;
    }
    for (const beam of racer.rig.headLightBeams) {
      beam.visible = lightsOn;
    }
  }

  private updateLapProgress(racer: RacerEntity, currentU: number): void {
    if (!this.raceConfig || racer.finished) return;

    const deltaU = currentU - racer.lastU;
    // Detect crossing start/finish forward
    if (racer.lastU > 0.85 && currentU < 0.15) {
      if (racer.totalProgress > 0.2) {
        if (racer.isPlayer) {
          const lapTime = this.raceElapsed - this.currentLapStart;
          this.currentLapStart = this.raceElapsed;
          if (lapTime > 8 && (this.bestLapTime === null || lapTime < this.bestLapTime)) {
            this.bestLapTime = lapTime;
          }
        }
        racer.lap++;
        if (racer.lap > this.raceConfig.laps) {
          racer.lap = this.raceConfig.laps;
          racer.finished = true;
          racer.finishTime = this.raceElapsed;
        }
      }
    } else if (racer.lastU < 0.15 && currentU > 0.85) {
      // Crossed backwards
      if (racer.lap > 1) racer.lap--;
    }

    if (deltaU > -0.5 && deltaU < 0.5) {
      racer.totalProgress += deltaU;
    } else if (deltaU <= -0.5) {
      racer.totalProgress += deltaU + 1;
    } else {
      racer.totalProgress += deltaU - 1;
    }
    racer.lastU = currentU;
  }

  private resolveCarCollisions(): void {
    const minDist = 2.65;
    for (let i = 0; i < this.racers.length; i++) {
      for (let j = i + 1; j < this.racers.length; j++) {
        const a = this.racers[i];
        const b = this.racers[j];
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const dSq = dx * dx + dz * dz;
        if (dSq > 0.001 && dSq < minDist * minDist) {
          const d = Math.sqrt(dSq);
          const overlap = (minDist - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          a.position.x -= nx * overlap;
          a.position.z -= nz * overlap;
          b.position.x += nx * overlap;
          b.position.z += nz * overlap;

          if (a.isPlayer || b.isPlayer) {
            const relSpeed = Math.abs(a.speed - b.speed);
            if (relSpeed > 4 && this.playerRacer) {
              const strength = Math.min(1, relSpeed / 40);
              this.playerRacer.damage = Math.min(100, this.playerRacer.damage + strength * 4);
              this.shakeIntensity = Math.max(this.shakeIntensity, strength * 0.35);
              this.spawnSparks(this.playerRacer.position);
              this.audio.playImpact(strength);
            }
          }
          a.speed *= 0.95;
          b.speed *= 0.95;
        }
      }
    }
  }

  private spawnSparks(origin: THREE.Vector3): void {
    this.sparkLife = 0.35;
    this.sparkPoints.visible = true;
    const count = this.sparkPositions.length / 3;
    for (let i = 0; i < count; i++) {
      this.sparkPositions[i * 3 + 0] = origin.x + (Math.random() - 0.5) * 1.4;
      this.sparkPositions[i * 3 + 1] = origin.y + 0.4 + Math.random() * 0.4;
      this.sparkPositions[i * 3 + 2] = origin.z + (Math.random() - 0.5) * 1.4;

      this.sparkVelocities[i * 3 + 0] = (Math.random() - 0.5) * 14;
      this.sparkVelocities[i * 3 + 1] = 3 + Math.random() * 7;
      this.sparkVelocities[i * 3 + 2] = (Math.random() - 0.5) * 14;
    }
    (this.sparkPoints.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }

  private updateSparks(dt: number): void {
    if (this.sparkLife <= 0) {
      this.sparkPoints.visible = false;
      return;
    }
    this.sparkLife -= dt;
    const count = this.sparkPositions.length / 3;
    for (let i = 0; i < count; i++) {
      this.sparkVelocities[i * 3 + 1] -= 18 * dt;
      this.sparkPositions[i * 3 + 0] += this.sparkVelocities[i * 3 + 0] * dt;
      this.sparkPositions[i * 3 + 1] += this.sparkVelocities[i * 3 + 1] * dt;
      this.sparkPositions[i * 3 + 2] += this.sparkVelocities[i * 3 + 2] * dt;
    }
    (this.sparkPoints.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }

  private spawnSmoke(origin: THREE.Vector3, heading: number, heavy: boolean): void {
    const count = this.smokeLife.length;
    const idx = this.smokeCursor % count;
    this.smokeCursor++;
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    this.smokePositions[idx * 3 + 0] = origin.x + fx * 1.45 + (Math.random() - 0.5) * 0.55;
    this.smokePositions[idx * 3 + 1] = origin.y + 0.72 + Math.random() * 0.25;
    this.smokePositions[idx * 3 + 2] = origin.z + fz * 1.45 + (Math.random() - 0.5) * 0.55;

    this.smokeVelocities[idx * 3 + 0] = (Math.random() - 0.5) * 1.5;
    this.smokeVelocities[idx * 3 + 1] = (heavy ? 4.2 : 2.3) + Math.random() * 1.8;
    this.smokeVelocities[idx * 3 + 2] = (Math.random() - 0.5) * 1.5;
    this.smokeLife[idx] = heavy ? 1.8 : 1.2;
  }

  private spawnFire(origin: THREE.Vector3, heading: number): void {
    const count = this.fireLife.length;
    const idx = this.fireCursor % count;
    this.fireCursor++;
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    this.firePositions[idx * 3 + 0] = origin.x + fx * 1.45 + (Math.random() - 0.5) * 0.6;
    this.firePositions[idx * 3 + 1] = origin.y + 0.65 + Math.random() * 0.35;
    this.firePositions[idx * 3 + 2] = origin.z + fz * 1.45 + (Math.random() - 0.5) * 0.6;

    this.fireVelocities[idx * 3 + 0] = (Math.random() - 0.5) * 1.8;
    this.fireVelocities[idx * 3 + 1] = 2.8 + Math.random() * 2.4;
    this.fireVelocities[idx * 3 + 2] = (Math.random() - 0.5) * 1.8;
    this.fireLife[idx] = 0.55 + Math.random() * 0.25;
  }

  private updateFailureParticles(dt: number): void {
    const sCount = this.smokeLife.length;
    for (let i = 0; i < sCount; i++) {
      if (this.smokeLife[i] > 0) {
        this.smokeLife[i] -= dt;
        this.smokePositions[i * 3 + 0] += this.smokeVelocities[i * 3 + 0] * dt;
        this.smokePositions[i * 3 + 1] += this.smokeVelocities[i * 3 + 1] * dt;
        this.smokePositions[i * 3 + 2] += this.smokeVelocities[i * 3 + 2] * dt;
      } else {
        this.smokePositions[i * 3 + 1] = -999;
      }
    }
    (this.smokePoints.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;

    const fCount = this.fireLife.length;
    for (let i = 0; i < fCount; i++) {
      if (this.fireLife[i] > 0) {
        this.fireLife[i] -= dt;
        this.firePositions[i * 3 + 0] += this.fireVelocities[i * 3 + 0] * dt;
        this.firePositions[i * 3 + 1] += this.fireVelocities[i * 3 + 1] * dt;
        this.firePositions[i * 3 + 2] += this.fireVelocities[i * 3 + 2] * dt;
      } else {
        this.firePositions[i * 3 + 1] = -999;
      }
    }
    (this.firePoints.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }

  private updateTireSpray(dt: number): void {
    const p = this.playerRacer;
    const isWet = this.raceConfig?.weather === 'rain' || this.raceConfig?.weather === 'storm';
    const isDrifting = p ? Math.abs(p.lateralVel) > 2.8 : false;
    let onSand = false;
    if (p && this.activeTrack) {
      const { sample } = this.activeTrack.sampleClosest(p.position, p.trackHintIdx);
      onSand = Math.abs(sample.lateralOffset) > this.activeTrack.roadWidth * 0.5 + 1.1;
    }
    const count = this.sprayPositions.length / 3;

    if (p && Math.abs(p.speed) > 10 && (isWet || isDrifting || onSand)) {
      this.sprayPoints.visible = true;
      const fx = Math.sin(p.heading);
      const fz = Math.cos(p.heading);
      const rx = Math.cos(p.heading);
      const rz = -Math.sin(p.heading);

      for (const side of [-0.9, 0.9]) {
        const idx = this.sprayCursor % count;
        this.sprayCursor++;
        this.sprayPositions[idx * 3 + 0] = p.position.x - fx * 1.6 + rx * side;
        this.sprayPositions[idx * 3 + 1] = p.position.y + 0.18;
        this.sprayPositions[idx * 3 + 2] = p.position.z - fz * 1.6 + rz * side;

        this.sprayVelocities[idx * 3 + 0] = -fx * 2.5 + (Math.random() - 0.5) * 1.8;
        this.sprayVelocities[idx * 3 + 1] = 1.4 + Math.random() * 1.6;
        this.sprayVelocities[idx * 3 + 2] = -fz * 2.5 + (Math.random() - 0.5) * 1.8;
      }
    }

    for (let i = 0; i < count; i++) {
      if (this.sprayPositions[i * 3 + 1] > -10) {
        this.sprayPositions[i * 3 + 0] += this.sprayVelocities[i * 3 + 0] * dt;
        this.sprayPositions[i * 3 + 1] += this.sprayVelocities[i * 3 + 1] * dt;
        this.sprayPositions[i * 3 + 2] += this.sprayVelocities[i * 3 + 2] * dt;
        this.sprayVelocities[i * 3 + 1] -= 3.2 * dt;
      }
    }
    (this.sprayPoints.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }

  private updateRaceCamera(dt: number): void {
    if (!this.playerRacer) return;
    const p = this.playerRacer;
    const fx = Math.sin(p.heading);
    const fz = Math.cos(p.heading);

    if (this.cameraMode === 'chase') {
      const chaseDist = this.playerNitroActive ? 5.35 : 5.75;
      _camTarget.set(p.position.x - fx * chaseDist, p.position.y + 2.05, p.position.z - fz * chaseDist);
      _camLook.set(p.position.x + fx * 13.5, p.position.y + 0.95, p.position.z + fz * 13.5);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTarget.x, 11, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTarget.y, 11, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTarget.z, 11, dt);
    } else if (this.cameraMode === 'hood') {
      _camTarget.set(p.position.x + fx * 0.55, p.position.y + 1.25, p.position.z + fz * 0.55);
      _camLook.set(p.position.x + fx * 25, p.position.y + 1.1, p.position.z + fz * 25);
      this.camera.position.copy(_camTarget);
    } else if (this.cameraMode === 'bumper') {
      _camTarget.set(p.position.x + fx * 2.25, p.position.y + 0.55, p.position.z + fz * 2.25);
      _camLook.set(p.position.x + fx * 25, p.position.y + 0.55, p.position.z + fz * 25);
      this.camera.position.copy(_camTarget);
    } else {
      // Cinematic TV orbital sweep
      const ang = p.heading + Math.sin(this.elapsed * 0.45) * 0.85;
      _camTarget.set(
        p.position.x - Math.sin(ang) * 9.5,
        p.position.y + 3.8,
        p.position.z - Math.cos(ang) * 9.5,
      );
      _camLook.set(p.position.x + fx * 5, p.position.y + 0.9, p.position.z + fz * 5);
      this.camera.position.lerp(_camTarget, 0.12);
    }

    // Decaying camera shake (plus subtle high-speed vibration on Nitro)
    const totalShake = this.shakeIntensity + (this.playerNitroActive ? 0.018 : 0);
    if (totalShake > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * totalShake;
      this.camera.position.y += (Math.random() - 0.5) * totalShake;
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 10, dt);
    }

    this.camera.lookAt(_camLook);

    // Dynamic speed-sensitive FOV + Nitro surge
    const speedRatio = Math.min(1, Math.abs(p.speed) / 92);
    const targetFov = 58 + speedRatio * 18 + (this.playerNitroActive ? 6 : 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
    this.camera.updateProjectionMatrix();
  }

  private computeStandings() {
    const sorted = [...this.racers].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });
    const leader = sorted[0];
    return sorted.map((r, i) => {
      const progressGap = Math.max(0, leader.totalProgress - r.totalProgress);
      const distGap = progressGap * (this.activeTrack?.totalLength || 1200);
      const gapSec = distGap / Math.max(25, Math.abs(r.speed) || 40);
      return {
        name: r.name,
        carName: r.carName,
        clanTag: r.clanTag,
        isPlayer: r.isPlayer,
        position: i + 1,
        lap: r.lap,
        gapSec: Number(gapSec.toFixed(1)),
        finished: r.finished,
        pitting: r.inPit,
      };
    });
  }

  private emitTelemetry(weatherLabel: string, timeOfDayLabel: string): void {
    if (!this.onTelemetry || !this.playerRacer || !this.activeTrack || !this.raceConfig) return;

    const standings = this.computeStandings();
    const playerStanding = standings.find((s) => s.isPlayer)!;

    const { minX, maxX, minZ, maxZ } = this.activeTrack.bounds;
    const pad = 45;
    const spanX = maxX - minX + pad * 2;
    const spanZ = maxZ - minZ + pad * 2;

    const { sample } = this.activeTrack.sampleClosest(this.playerRacer.position, this.playerRacer.trackHintIdx);
    const carDirX = Math.sin(this.playerRacer.heading);
    const carDirZ = Math.cos(this.playerRacer.heading);
    const dotForward = carDirX * sample.tangent.x + carDirZ * sample.tangent.z;
    const wrongWay = this.playerRacer.speed > 4 && dotForward < -0.35;

    const leaderId = standings[0]?.name;

    // Project visible opponents ahead to normalized screen markers for floating rank numbers
    const rankMap = new Map<string, number>();
    standings.forEach((s) => rankMap.set(s.name, s.position));
    const rivalScreenMarkers: Array<{ x: number; y: number; rank: number; dist: number }> = [];
    for (const r of this.racers) {
      if (r.isPlayer) continue;
      const dist = r.position.distanceTo(this.playerRacer.position);
      if (dist < 4.5 || dist > 140) continue;
      _v1.copy(r.position);
      _v1.y += 2.0;
      _v1.project(this.camera);
      if (_v1.z > -1 && _v1.z < 1 && Math.abs(_v1.x) <= 0.9 && Math.abs(_v1.y) <= 0.85) {
        rivalScreenMarkers.push({
          x: (_v1.x + 1) * 0.5,
          y: (1 - _v1.y) * 0.5,
          rank: rankMap.get(r.name) ?? 2,
          dist,
        });
      }
    }
    rivalScreenMarkers.sort((a, b) => a.dist - b.dist);
    if (rivalScreenMarkers.length > 4) rivalScreenMarkers.length = 4;

    const pIdx = standings.findIndex((s) => s.isPlayer);
    const nearbyRivals: Array<{ name: string; gapSec: number; ahead: boolean; position: number }> = [];
    const candidateIndices = [pIdx - 1, pIdx + 1, pIdx + 2, pIdx - 2];
    for (const ci of candidateIndices) {
      if (nearbyRivals.length >= 2) break;
      if (ci >= 0 && ci < standings.length && ci !== pIdx) {
        const s = standings[ci];
        const gapDiff = Math.abs(s.gapSec - playerStanding.gapSec);
        nearbyRivals.push({
          name: s.name,
          gapSec: Number(gapDiff.toFixed(2)),
          ahead: ci < pIdx,
          position: s.position,
        });
      }
    }

    this.onTelemetry({
      speedKmh: Math.round(Math.abs(this.playerRacer.speed) * 3.6),
      rpm: Math.round(this.playerRacer.rpm),
      maxRpm: this.playerRacer.maxRpm,
      gear: this.playerRacer.gear,
      nitro: Math.round((this.playerRacer.nitro / this.playerRacer.maxNitro) * 100),
      tireWear: Math.round(this.playerRacer.tireWear),
      fuelOrBattery: Math.round(this.playerRacer.fuel),
      damage: Math.round(this.playerRacer.damage),
      gripFactor: this.raceConfig.weather === 'storm' ? 0.72 : this.raceConfig.weather === 'rain' ? 0.82 : 1.0,
      lap: this.playerRacer.lap,
      totalLaps: this.raceConfig.laps,
      position: playerStanding.position,
      totalCars: standings.length,
      currentLapTime: Math.max(0, this.raceElapsed - this.currentLapStart),
      bestLapTime: this.bestLapTime,
      totalRaceTime: this.raceElapsed,
      countdown: Math.max(0, this.countdownTimer),
      inPitLane: this.playerRacer.inPit,
      pitTimer: Math.max(0, this.playerRacer.pitTimer),
      pitRequested: this.playerRacer.pitRequested,
      cameraMode: this.cameraMode,
      wrongWay,
      weatherLabel,
      timeOfDayLabel,
      raceFinished: this.playerRacer.finished,
      standings,
      minimapPoints: this.activeTrack.minimapPoints,
      playerNormPos: {
        x: (this.playerRacer.position.x - minX + pad) / spanX,
        z: (this.playerRacer.position.z - minZ + pad) / spanZ,
        heading: this.playerRacer.heading,
      },
      aiNormPositions: this.racers
        .filter((r) => !r.isPlayer)
        .map((r) => ({
          x: (r.position.x - minX + pad) / spanX,
          z: (r.position.z - minZ + pad) / spanZ,
          isLeader: r.name === leaderId,
        })),
      nitroActive: this.playerNitroActive,
      braking: this.lastPlayerBraking,
      rivalScreenMarkers,
      nearbyRivals,
    });
  }

  public dispose(): void {
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.cleanupRace();
    if (this.showroomCar) {
      this.showroomCar.dispose();
    }
    for (const d of this.showroomDisposables) {
      d.dispose();
    }
    this.showroomDisposables = [];
    this.weatherRig.dispose();
    this.sparkPoints.geometry.dispose();
    (this.sparkPoints.material as THREE.Material).dispose();
    this.sprayPoints.geometry.dispose();
    (this.sprayPoints.material as THREE.Material).dispose();
    this.smokePoints.geometry.dispose();
    (this.smokePoints.material as THREE.Material).dispose();
    this.firePoints.geometry.dispose();
    (this.firePoints.material as THREE.Material).dispose();
    this.envTex.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
