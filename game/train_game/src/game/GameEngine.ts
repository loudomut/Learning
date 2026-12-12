import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { AudioEngine } from './AudioEngine';
import { buildCabin, CabinRig } from './CabinBuilder';
import {
  buildCellarWorld,
  CELLAR_FINDS,
  CELLAR_PROP_OBSTACLES,
  CellarRig,
  sampleCellarSdf,
} from './CellarBuilder';
import { formatAugustDate, getAugustCalendarNote, getAugustDay } from './calendar';
import { buildCrossingGate, CrossingGateRig } from './CrossingGate';
import { DeathNinjaRig, NinjaObstacleBox } from './DeathNinja';
import {
  buildEnvironment,
  EnvironmentRig,
  STATION_TREE_COORDS,
  STATION_VILLAGE_HUTS,
} from './EnvironmentBuilder';
import {
  createBrushedMetalBumpTexture,
  createBrushedMetalTexture,
  createPlasticBumpTexture,
  createPlasticTexture,
  createWoodBumpTexture,
  createWoodTexture,
} from './ProceduralTextures';
import { createDefaultGardenPlots, generateHomesteadTasks, saveGameProgress } from './saveManager';
import {
  deferUnresolvedTrains,
  formatInGameTime,
  generateDailySchedule,
  getInGameHour,
  localizeTrainCode,
  localizeTrainRoute,
} from './schedule';
import { buildSochiResort, SochiRig } from './SochiBuilder';
import {
  applySceneShadowsAndStylized,
  createSharedStylizedUniforms,
  createSkyDome,
  SharedStylizedUniforms,
  SkyDomeRig,
  stylizeWaterMaterial,
} from './StylizedVisuals';
import { buildTrafficManager, TrafficManager } from './TrafficManager';
import { GameModelCatalog } from './GameModelAssets';
import { buildTrainManager, TrainManager } from './TrainManager';
import {
  CheatsState,
  DAY_CYCLE_REAL_SECONDS,
  DispatcherMessage,
  GameHudSnapshot,
  GameStats,
  GardenCropKind,
  GardenPlotState,
  HomesteadTaskKind,
  InteractiveTarget,
  Language,
  ONE_GAME_HOUR_REAL_SEC,
  RadioStation,
  SaveState,
  ScheduledTrain,
  ShashlikOrder,
  UpgradeCategory,
  WEEKDAY_NAMES,
  WEEKDAY_NAMES_EN,
  WorldLocation,
} from './types';

const RADIO_STATIONS: RadioStation[] = ['off', 'chanson', 'talk', 'lounge', 'ambient'];
import { getLocalizedUpgradeText, getUpgradeDefinition, BASE_MAXABLE_CATEGORIES } from './upgrades';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: GameHudSnapshot) => void;
  onMessage: (msg: DispatcherMessage) => void;
  onOpenMonitorModal: () => void;
  onOpenDocumentModal: (doc: {
    title: string;
    body: string;
    variant: 'warning' | 'eerie' | 'calendar';
    subtitle?: string;
  }) => void;
  onScreamerFlash: (kind?: 'babayka' | 'pennywise') => void;
  onFiredGameOver: (stats: GameStats, dayCount: number) => void;
  onSleepTransition: (summary: string) => void;
}

interface Box2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const CONSOLE_POS = new THREE.Vector3(-5.02, 1.0, 4.96);
const CHAIR_SEAT_POS = new THREE.Vector3(-5.65, 1.32, 5.6);
const CHAIR_STAND_POS = new THREE.Vector3(-5.65, 1.68, 6.0);

// Reusable zero-GC math helpers
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _sunVisualPos = new THREE.Vector3();
const _sunOffset = new THREE.Vector3(28, 40, 22);
const _sunDirWorld = new THREE.Vector3(0.45, 0.72, 0.52).normalize();
const _sunDirViewTmp = new THREE.Vector3();

// Sky Zenith / Mid / Horizon atmospheric gradient palettes (Horizon matches FogExp2 1:1!)
const _skyTopSunny = new THREE.Color(0x2367cf);
const _skyTopOvercast = new THREE.Color(0x647991);
const _skyTopRain = new THREE.Color(0x3f4e61);
const _skyTopDusk = new THREE.Color(0x52467a);
const _skyTopNight = new THREE.Color(0x040814);
const _skyTopEmerald = new THREE.Color(0x114d3a);
const _skyTopCurrent = new THREE.Color();

const _skyMidSunny = new THREE.Color(0x5aa6f0);
const _skyMidOvercast = new THREE.Color(0x889cb0);
const _skyMidRain = new THREE.Color(0x56677a);
const _skyMidDusk = new THREE.Color(0xb86e75);
const _skyMidNight = new THREE.Color(0x091326);
const _skyMidEmerald = new THREE.Color(0x1e6f52);
const _skyMidCurrent = new THREE.Color();

const _fogSunny = new THREE.Color(0xb4daf7);
const _fogOvercast = new THREE.Color(0x9fb2c2);
const _fogRain = new THREE.Color(0x6a7b8c);
const _fogDusk = new THREE.Color(0xeb9b78);
const _fogNight = new THREE.Color(0x081020);
const _fogEmerald = new THREE.Color(0x2a8261);
const _fogBanyaSteam = new THREE.Color(0xeef2f6);
const _fogBanyaSteamNight = new THREE.Color(0xc2cbd6);
const _fogCurrent = new THREE.Color();

const _cloudLitDay = new THREE.Color(0xfffdf8);
const _cloudLitDusk = new THREE.Color(0xffcfa6);
const _cloudLitNight = new THREE.Color(0x243452);
const _cloudLitOvercast = new THREE.Color(0xd2dde8);
const _cloudLitCurrent = new THREE.Color();

const _cloudShdDay = new THREE.Color(0x88a8cf);
const _cloudShdDusk = new THREE.Color(0x8e6b85);
const _cloudShdNight = new THREE.Color(0x0e1829);
const _cloudShdOvercast = new THREE.Color(0x7c8fa3);
const _cloudShdCurrent = new THREE.Color();

const _sunColorDay = new THREE.Color(0xfff1d2);
const _sunColorDusk = new THREE.Color(0xff925e);
const _sunColorNight = new THREE.Color(0x3c66ad);
const _hemiSkyDay = new THREE.Color(0xcce4ff);
const _hemiSkyNight = new THREE.Color(0x2e4e85);
const _hemiGroundDay = new THREE.Color(0x35473c);
const _hemiGroundNight = new THREE.Color(0x111826);
const _horizonTintDay = new THREE.Color(0xf6faff);
const _horizonTintDusk = new THREE.Color(0xe5a288);
const _horizonTintNight = new THREE.Color(0x243452);
const _rimColorDay = new THREE.Color(0xffe8c2);
const _rimColorDusk = new THREE.Color(0xffaa70);
const _rimColorNight = new THREE.Color(0x4b74b8);

const SOCHI_PALM_COORDS: [number, number][] = [
  [-22.5, 12.6],
  [-16.2, 12.6],
  [-10.5, 12.6],
  [-4.8, 12.6],
  [3.5, 12.6],
  [11.2, 12.6],
  [17.5, 12.6],
  [22.5, 12.4],
  [-22.5, 6.2],
  [-16.5, 17.5],
  [14.2, 16.5],
  [21.2, 6.2],
  [20.8, 15.8],
  [-15.8, 24.5],
];

const SHASHLIK_CUSTOMERS_RU = [
  'Сосед Николай',
  'Тётя Галя с дачи',
  'Дальнобойщик Серёга',
  'Компания с 5-й улицы',
  'Бригада путейцев',
];
const SHASHLIK_CUSTOMERS_EN = [
  'Neighbor Nikolai',
  'Aunt Galya',
  'Trucker Seryoga',
  '5th Street Friends',
  'Track Crew',
];

const CinematicFilterShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uContrast: { value: 1.07 },
    uVignette: { value: 0.16 },
    uGrain: { value: 0.003 },
    uVibrance: { value: 0.14 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uContrast;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uVibrance;
    varying vec2 vUv;
    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = texel.rgb;
      vec3 sCurve = col * col * (3.0 - 2.0 * col);
      col = mix(col, sCurve, 0.18);
      col = clamp((col - 0.5) * uContrast + 0.5, 0.0, 1.0);
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float maxC = max(col.r, max(col.g, col.b));
      float minC = min(col.r, min(col.g, col.b));
      float sat = maxC - minC;
      col = mix(vec3(lum), col, 1.0 + uVibrance * (1.0 - sat));
      col += mix(vec3(-0.006, 0.0, 0.012), vec3(0.012, 0.005, -0.004), smoothstep(0.22, 0.85, lum));
      vec2 centered = vUv - 0.5;
      float dist = dot(centered, centered);
      col *= 1.0 - dist * uVignette * 1.85;
      float seed = dot(vUv * vec2(12.9898, 78.233) + fract(uTime * 17.13), vec2(12.9898, 78.233));
      float noise = fract(sin(seed) * 43758.5453);
      col += (noise - 0.5) * uGrain;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), texel.a);
    }
  `,
};

const STATION_HUT_OBBS = STATION_VILLAGE_HUTS.map((h) => ({
  x: h.x,
  z: h.z,
  hw: 2.75 * h.scale,
  hd: 2.15 * h.scale,
  rotY: h.rotY,
}));

export class GameEngine {
  private container: HTMLElement;
  private characterModels?: GameModelCatalog;
  private callbacks: EngineCallbacks;
  private audio = new AudioEngine();

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private filmPass: ShaderPass | null = null;
  private skyDome!: SkyDomeRig;
  private stylizedUniforms: SharedStylizedUniforms = createSharedStylizedUniforms();
  private isSoftwareGl = false;

  private env!: EnvironmentRig;
  private cabin!: CabinRig;
  private gate!: CrossingGateRig;
  private trains!: TrainManager;
  private traffic!: TrafficManager;
  private sochi!: SochiRig;
  private cellar!: CellarRig;
  private flashlight!: THREE.SpotLight;
  private flashlightTarget!: THREE.Object3D;
  private flashlightFill!: THREE.PointLight;
  private deathNinjas: { rig: DeathNinjaRig; hp: number }[] = [];

  private state: SaveState;
  private paused = false;
  private disposed = false;
  private frameId = 0;

  // Player & Camera state
  private playerPos = new THREE.Vector3(-6.45, 1.68, 5.8);
  private yaw = -0.45;
  private pitch = -0.05;
  private bobTimer = 0;
  private isSeated = false;

  // Input state
  private keys: Record<string, boolean> = {};
  private pointerLocked = false;
  private isDragging = false;
  private dragMoved = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private mouseSensitivity = 0.0024;

  // Raycasting (strict arm's reach ~2.25m!)
  private raycaster = new THREE.Raycaster();
  private screenCenter = new THREE.Vector2(0, 0);
  private hoveredTarget: InteractiveTarget | null = null;
  private clickablePool: THREE.Object3D[] = [];

  // Doors, Fridge, Dog, Weather, Radio, Events runtime state
  private fridgeOpen = false;
  private exteriorDoorOpen = false;
  private bathroomDoorOpen = false;
  private banyaDoorOpen = false;
  private trapdoorOpen = false;
  private yardGateOpen = false;
  private exteriorDoorAutoCloseTimer = 0;
  private bathroomDoorAutoCloseTimer = 0;
  private banyaDoorAutoCloseTimer = 0;
  private yardGateAutoCloseTimer = 0;
  private fridgeAutoCloseTimer = 0;
  private flashlightOn = false;
  private caveTremorTimer = 0;
  private isCellarMoving = false;
  private isCellarSprinting = false;
  private radioStation: RadioStation = 'off';
  private holdingDogFood = false;
  private holdingTomato = false;
  private tomatoGeo = new THREE.SphereGeometry(0.085, 10, 8);
  private tomatoMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.35 });
  private tomatoStemGeo = new THREE.ConeGeometry(0.025, 0.03, 5);
  private tomatoStemMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 });
  private activeTomatoes: { mesh: THREE.Group; pos: THREE.Vector3; vel: THREE.Vector3; life: number }[] = [];
  private dogFedToday = false;
  private dogExcitedTimer = 0;
  private dogEatingTimer = 0;
  private dogKibbleAmount = 0;
  private rainTimeLeft = 0;
  private daysSinceRain = 0;
  private banyaFogMix = 0;
  private dailyOvercast = false;
  private lightningFlash = 0;
  private nextLightningTimer = 4.5;
  private pennywiseLaughTimer = 0;
  private aug6FireworksStarted = false;
  private gypsyStealTimer = 0.7;
  private ghostSchedule: ScheduledTrain[] = [];
  private wolfHowlTimer = 5.0;
  private pendingTomorrowSchedule: ScheduledTrain[] | null = null;
  private lastNightFactor = 0;

  private postmanPhase: 'hidden' | 'arriving' | 'waiting' | 'leaving' = 'hidden';
  private postmanWaiting = false;
  private postmanReason: 'none' | 'reprimand' | 'privatization' = 'none';
  private eerieNoteWaiting = false;
  private babaykaState: 'hidden' | 'lurking' | 'screaming' = 'hidden';
  private babaykaScreamerTimer = 0;
  private nightKnockRolledDay = -1;
  private firedGameOver = false;
  private toiletCooldown = 0;
  private toiletAnimTimer = 0;
  private toiletUsedThisShift = false;
  private coffeeState: 'idle' | 'brewing' | 'ready' = 'idle';
  private coffeeBrewTimer = 0;
  private coffeeSprintTimer = 0;
  private isSwimming = false;
  private poolUsedThisShift = false;
  private lastSwimSplashTime = 0;
  private language: Language = 'ru';
  private deskFanOn = false;
  private cabinLightOn = true;
  private guitarChordIndex = 0;
  private bbqCookTimer = 0;
  private mushroomSpawnTimer = 10;
  private mushroomVisible = [true, false, true];
  private gardenVisualSyncAccum = 0;

  private location: WorldLocation = 'station';
  private isOnLounger = false;
  private activeLoungerIdx = 3;
  private sochiHeightOffset = 0;
  private stationHeightOffset = 0;
  private sochiDoorOpen: boolean[] = Array(7).fill(false);
  private sochiDoorTimers: number[] = Array(7).fill(0);
  private sochiShellVisible: boolean[] = Array(20).fill(true);
  private shashlikOrder: ShashlikOrder = { status: 'none', reward: 0, customerName: '' };
  private nextOrderTimer = 14;

  private cheats: CheatsState = {
    infiniteMoney: false,
    bearCompanion: false,
    zombieInvasion: false,
    superSprint: false,
    deathRace: false,
    deathRaceCount: 1,
  };
  private preCheatMoney = 0;
  private playerHp = 100;
  private playerHitGraceTimer = 0;
  private ninjaSlashSoundTimer = 0;
  private holdingWeapon: 'none' | 'sniper' | 'pistol' | 'dual_pistols' = 'none';
  private sniperScoped = false;
  private weaponRigGroup = new THREE.Group();
  private pistolViewGroup = new THREE.Group();
  private pistolLeftViewGroup = new THREE.Group();
  private pistolRightSlide = new THREE.Group();
  private pistolLeftSlide = new THREE.Group();
  private sniperViewGroup = new THREE.Group();
  private weaponMuzzleFlash!: THREE.Mesh;
  private weaponMuzzleFlashL!: THREE.Mesh;
  private weaponMuzzleTimer = 0;
  private weaponMuzzleTimerL = 0;
  private weaponRecoil = 0;
  private weaponRecoilL = 0;
  private weaponWalkBlend = 0;
  private dualNextSide: 'left' | 'right' = 'right';
  private dualAutoFireTimer = 0;
  private weaponDisposables: { dispose: () => void }[] = [];
  private sochiMoanTimer = 2.0;

  private monitorAlertText: string | null = null;
  private monitorAlertTimer = 0;
  private lastClockMinute = '';
  private lastHudPush = 0;
  private lastAutoSave = 0;
  private falseClosurePenaltyTimer = 0;
  private lastAngryCount = 0;
  private prevHour = 7.5;
  private elapsedReal = 0;
  private lastTickTime = performance.now();
  private pausePanorama = false;
  private panoramaAngle = 0.72;

  constructor(
    container: HTMLElement,
    initialState: SaveState,
    callbacks: EngineCallbacks,
    initialLanguage: Language = 'ru',
    characterModels?: GameModelCatalog,
  ) {
    this.container = container;
    this.state = initialState;
    this.callbacks = callbacks;
    this.language = initialLanguage;
    this.characterModels = characterModels;
    this.prevHour = getInGameHour(this.state.timeSec);

    this.initScene();
    this.bindEvents();
    this.ensureHomesteadState();
    if (this.state.upgrades.windows < 1) {
      this.state.upgrades.window_tint = 0;
    }
    this.cabin.rebuildDynamicProps(this.state.upgrades);
    this.env.rebuildDogProps(this.state.upgrades);
    this.env.rebuildYardUpgrades(this.state.upgrades);
    this.applyStylizedToWorld(this.cabin.group);
    this.applyStylizedToWorld(this.env.group);
    if (this.state.upgrades.remove_railway >= 1) {
      this.trains.clearAll();
      this.state.schedule = [];
      this.gate.setDown(false);
      this.gate.group.visible = false;
      this.env.updateGardenPlotsVisuals(this.getGardenPlots());
      this.mushroomVisible.forEach((v, i) => this.env.setMushroomVisible(i, v));
    }
    this.syncShellVisibilityFromState();
    if (this.state.currentLocation === 'sochi' && this.state.upgrades.sochi_trip >= 1) {
      this.applyLocationState('sochi', true);
    } else if (this.state.currentLocation === 'cellar') {
      this.applyLocationState('cellar', false);
    } else {
      this.applyLocationState('station', false);
    }
    const initAugDay = getAugustDay(this.state.dayCount);
    this.applyWeatherForDay(initAugDay);
    const initHr = getInGameHour(this.state.timeSec);
    this.updateSkyAndLighting(
      this.location === 'sochi' ? 11.5 : initHr,
      this.location === 'sochi' ? false : initHr < 6.0 || initHr >= 18.0,
      this.location === 'station' && this.rainTimeLeft > 0,
    );
    this.env.setAugustDay(initAugDay);
    this.rebuildAug12GhostSchedule();
    this.refreshMonitorAndClock(true);
    this.pushHudSnapshot();
    this.startLoop();
  }

  private initScene(): void {
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = _fogSunny.clone();
    this.scene.fog = new THREE.FogExp2(_fogSunny.getHex(), 0.0056);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.34;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(68, width / height, 0.1, 220);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.flashlightTarget = new THREE.Object3D();
    this.flashlightTarget.position.set(0, -0.03, -12);
    this.camera.add(this.flashlightTarget);

    this.flashlight = new THREE.SpotLight(0xfff5e0, 0, 52, Math.PI * 0.26, 0.65, 0.85);
    this.flashlight.position.set(0.05, -0.04, -0.06);
    this.flashlight.target = this.flashlightTarget;
    this.flashlight.castShadow = !this.isSoftwareGl;
    this.flashlight.shadow.mapSize.set(1024, 1024);
    this.flashlight.shadow.camera.near = 0.2;
    this.flashlight.shadow.camera.far = 46;
    this.flashlight.shadow.bias = -0.0005;
    this.flashlight.shadow.normalBias = 0.035;
    this.camera.add(this.flashlight);

    this.flashlightFill = new THREE.PointLight(0xffe6c7, 0, 15, 1.0);
    this.flashlightFill.position.set(0, 0.05, -0.45);
    this.camera.add(this.flashlightFill);

    this.buildWeaponViewmodels();

    this.skyDome = createSkyDome(this.scene);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.env = buildEnvironment(this.scene, maxAniso, this.characterModels);
    this.env.sunLight.castShadow = !this.isSoftwareGl;
    this.cabin = buildCabin(this.scene, maxAniso);
    this.gate = buildCrossingGate(this.scene, maxAniso);
    this.trains = buildTrainManager(this.scene);
    this.traffic = buildTrafficManager(this.scene, this.characterModels);
    this.sochi = buildSochiResort(this.scene, maxAniso, this.characterModels);
    this.sochi.setLanguage(this.language);
    this.cellar = buildCellarWorld(this.scene, maxAniso);
    this.deathNinjas = Array.from({ length: 10 }, (_, idx) => ({
      rig: new DeathNinjaRig(this.scene, idx),
      hp: 100,
    }));

    this.applyStylizedToWorld(this.env.group);
    this.applyStylizedToWorld(this.cabin.group);
    this.applyStylizedToWorld(this.gate.group);
    this.applyStylizedToWorld(this.traffic.group);
    this.applyStylizedToWorld(this.sochi.group);
    this.applyStylizedToWorld(this.cellar.group);
    this.applyStylizedToWorld(this.weaponRigGroup);
    // Prevent floating invisible player viewmodel from casting detached gun shadows onto cabin furniture
    this.weaponRigGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = false;
      }
    });
    this.deathNinjas.forEach((n) => this.applyStylizedToWorld(n.rig.group));
    this.sochi.waterMaterials.forEach((mat) => stylizeWaterMaterial(mat, this.stylizedUniforms));

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);

      this.composer = new EffectComposer(this.renderer);
      this.composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      this.composer.setSize(width, height);

      const renderPass = new RenderPass(this.scene, this.camera);
      this.composer.addPass(renderPass);

      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5))),
        0.24,
        0.48,
        1.06,
      );
      this.composer.addPass(this.bloomPass);

      const outputPass = new OutputPass();
      this.composer.addPass(outputPass);

      this.filmPass = new ShaderPass(CinematicFilterShader);
      this.composer.addPass(this.filmPass);
    }

    if (this.state.upgrades.remove_railway === 0) {
      this.state.schedule.forEach((tr) => {
        if (tr.status === 'approaching' || tr.status === 'passing') {
          tr.status = 'scheduled';
          this.trains.spawnTrain(tr);
        }
      });
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.paused) return;
    this.keys[e.code] = true;

    if (e.code === 'KeyE') {
      if (this.isSwimming && !this.hoveredTarget) {
        this.exitPool();
      } else if (this.isOnLounger && !this.hoveredTarget) {
        this.standUpFromLounger();
      } else if (!this.hoveredTarget && this.holdingTomato && this.location === 'station') {
        this.throwTomato();
      } else {
        this.interactWithHovered();
      }
    } else if (e.code === 'Space' || e.code === 'KeyF' || e.code === 'KeyL') {
      if (e.code === 'KeyL' && this.location !== 'cellar') return;
      e.preventDefault();
      e.stopPropagation();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      if (this.isOnLounger && e.code === 'Space') {
        this.standUpFromLounger();
      } else if (this.isSwimming && e.code === 'Space') {
        this.exitPool();
      } else if (this.location === 'cellar' && (e.code === 'KeyF' || e.code === 'KeyL')) {
        this.toggleFlashlight();
      } else if (this.location === 'station' && (e.code === 'Space' || e.code === 'KeyF')) {
        this.tryToggleBarrier();
      }
    } else if (e.code === 'Digit1') {
      if (this.cheats.deathRace) return;
      if (this.cheats.zombieInvasion) {
        this.equipWeapon(this.holdingWeapon === 'pistol' ? 'none' : 'pistol');
      }
    } else if (e.code === 'Digit2') {
      if (this.cheats.deathRace) return;
      if (this.state.upgrades.bird_rifle >= 1) {
        this.equipWeapon(this.holdingWeapon === 'sniper' ? 'none' : 'sniper');
      }
    } else if (e.code === 'KeyQ') {
      if (this.cheats.deathRace) return;
      if (this.holdingWeapon !== 'none') {
        this.equipWeapon('none');
      }
    } else if (e.code === 'KeyZ') {
      if (this.holdingWeapon === 'sniper') {
        this.toggleSniperScope();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.pushHudSnapshot();
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.paused) return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.audio.init();
    if (!this.pointerLocked) {
      this.requestPointerLock();
    }
    if (e.button === 2) {
      e.preventDefault();
      if (this.holdingWeapon === 'sniper') {
        this.toggleSniperScope();
      } else if (this.location === 'cellar') {
        this.toggleFlashlight();
      }
      return;
    }
    if (e.button !== 0) return;
    this.isDragging = true;
    this.dragMoved = false;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (this.cheats.deathRace && this.holdingWeapon === 'dual_pistols' && this.pointerLocked && !this.isSwimming) {
      this.fireHeldWeapon();
      this.dualAutoFireTimer = 0.16;
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.paused) return;
    const sensScale = this.sniperScoped && this.holdingWeapon === 'sniper' ? 0.34 : 1.0;
    const effSens = this.mouseSensitivity * sensScale;
    if (this.pointerLocked) {
      this.yaw -= e.movementX * effSens;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - e.movementY * effSens,
        -1.15,
        1.15,
      );
    } else if (this.isDragging) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        this.dragMoved = true;
      }
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.yaw -= dx * (effSens * 1.4);
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - dy * (effSens * 1.4),
        -1.15,
        1.15,
      );
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button !== 0 || !this.isDragging) return;
    this.isDragging = false;
    if (!this.dragMoved && !this.paused) {
      if (!this.pointerLocked) {
        this.requestPointerLock();
      }
      if (this.cheats.deathRace && this.holdingWeapon === 'dual_pistols' && !this.isSwimming) {
        if (!this.pointerLocked) {
          this.fireHeldWeapon();
        }
      } else if (this.hoveredTarget && !this.sniperScoped) {
        this.interactWithHovered();
      } else if (this.holdingWeapon !== 'none' && !this.isSwimming) {
        this.fireHeldWeapon();
      } else if (this.holdingTomato && this.location === 'station' && !this.isSwimming) {
        this.throwTomato();
      }
    }
  };

  private applyStylizedToWorld(root: THREE.Object3D): void {
    applySceneShadowsAndStylized(root, this.stylizedUniforms, !this.isSoftwareGl);
  }

  private onResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(
        Math.max(1, Math.floor(width * 0.5)),
        Math.max(1, Math.floor(height * 0.5)),
      );
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    const dom = this.renderer.domElement;
    dom.addEventListener('contextmenu', this.onContextMenu);
    dom.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('resize', this.onResize);
    dom.addEventListener('webglcontextlost', this.onContextLost);
  }

  private isNearConsole(): boolean {
    if (this.isSeated) return true;
    const dx = this.playerPos.x - CONSOLE_POS.x;
    const dz = this.playerPos.z - CONSOLE_POS.z;
    return Math.hypot(dx, dz) <= 2.35;
  }

  private isOutsideCabin(): boolean {
    return this.playerPos.z > 8.3;
  }

  private isTrainBusyOrImminent(): boolean {
    if (this.state.upgrades.remove_railway >= 1) return false;
    return this.state.schedule.some((tr) => {
      if (tr.status === 'approaching' || tr.status === 'passing') return true;
      if (tr.status === 'scheduled') {
        const dt = tr.arrivalSec - this.state.timeSec;
        return dt >= -5 && dt <= 28;
      }
      return false;
    });
  }

  public tryToggleBarrier(): void {
    if (this.state.upgrades.remove_railway >= 1) return;
    this.audio.init();
    if (!this.isNearConsole()) {
      this.notify(
        this.language === 'en'
          ? 'Step closer to the console (or sit in the chair) to use the lever.'
          : 'Подойдите к пульту (или сядьте на стул), чтобы нажать на рычаг.',
        'warning',
      );
      return;
    }
    const nextDown = !this.gate.isDownTarget;
    this.gate.setDown(nextDown);
    this.audio.playBarrierMove(nextDown);
    this.notify(
      nextDown
        ? this.language === 'en'
          ? 'Barrier lowering.'
          : 'Шлагбаум опускается.'
        : this.language === 'en'
          ? 'Barrier raising.'
          : 'Шлагбаум поднимается.',
      'info',
    );
    this.pushHudSnapshot();
  }

  public standUpFromChair(): void {
    if (!this.isSeated) return;
    this.isSeated = false;
    this.playerPos.copy(CHAIR_STAND_POS);
    this.audio.playClick();
    this.pushHudSnapshot();
  }

  public standUpFromLounger(): void {
    if (!this.isOnLounger) return;
    this.isOnLounger = false;
    const lp = this.sochi.loungerPositions[this.activeLoungerIdx] ?? this.sochi.loungerPositions[3];
    this.playerPos.set(lp.x - 0.85, 1.56, lp.z);
    this.pitch = 0;
    this.audio.playClick();
    this.pushHudSnapshot();
  }

  private sitOnLounger(idx: number): void {
    const lp = this.sochi.loungerPositions[idx] ?? this.sochi.loungerPositions[3];
    this.isOnLounger = true;
    this.activeLoungerIdx = idx;
    this.sochiHeightOffset = 0;
    this.playerPos.set(lp.x, 0.74, lp.z + 0.16);
    this.yaw = 0;
    this.pitch = 0.04;
    this.pushHudSnapshot();
  }

  private resetSochiDoors(): void {
    this.sochiDoorOpen.fill(false);
    this.sochiDoorTimers.fill(0);
    if (this.sochi) {
      for (let i = 0; i < this.sochi.doorSpecs.length; i++) {
        this.sochi.setDoorOpen(i, false);
      }
    }
  }

  private isInsideSochiHotel(): boolean {
    return (
      this.location === 'sochi' &&
      this.playerPos.x >= -13.5 &&
      this.playerPos.x <= 11.5 &&
      this.playerPos.z >= 16.5 &&
      this.playerPos.z <= 29.5
    );
  }

  private syncShellVisibilityFromState(): void {
    const total = this.sochi.collectibleCount;
    if (this.sochiShellVisible.length !== total) {
      this.sochiShellVisible = Array(total).fill(true);
    }
    const rem = (this.state.shellsCollected ?? 0) % total;
    for (let i = 0; i < total; i++) {
      const visible = i >= rem;
      this.sochiShellVisible[i] = visible;
      this.sochi.setShellVisible(i, visible);
    }
  }

  private clearActiveTomatoes(): void {
    for (let i = 0; i < this.activeTomatoes.length; i++) {
      this.scene.remove(this.activeTomatoes[i].mesh);
    }
    this.activeTomatoes.length = 0;
  }

  private throwTomato(): void {
    if (!this.holdingTomato || this.location !== 'station') return;
    if (!this.isOutsideCabin() && this.state.upgrades.windows >= 1 && !this.exteriorDoorOpen) {
      this.notify(
        this.language === 'en'
          ? 'Open the door or step outside to throw the tomato!'
          : 'Откройте дверь или выйдите на улицу, чтобы бросить помидор!',
        'warning',
      );
      return;
    }

    this.audio.init();
    this.audio.playClick();
    this.holdingTomato = false;

    const grp = new THREE.Group();
    const body = new THREE.Mesh(this.tomatoGeo, this.tomatoMat);
    body.scale.set(1.06, 0.88, 1.06);
    const stem = new THREE.Mesh(this.tomatoStemGeo, this.tomatoStemMat);
    stem.position.y = 0.08;
    grp.add(body, stem);

    this.camera.getWorldDirection(_fwd);
    const startPos = this.camera.position.clone().addScaledVector(_fwd, 0.65);
    startPos.y -= 0.14;
    grp.position.copy(startPos);
    this.scene.add(grp);

    const vel = _fwd.clone().multiplyScalar(19.5);
    vel.y += 2.8;

    this.activeTomatoes.push({
      mesh: grp,
      pos: startPos,
      vel,
      life: 4.5,
    });
    this.pushHudSnapshot();
  }

  private ensureCellarState(): void {
    if (!Array.isArray(this.state.cellarFinds)) {
      this.state.cellarFinds = [];
    }
    if (this.state.cellarNodesDay !== this.state.dayCount || !Array.isArray(this.state.cellarNodesHarvested)) {
      this.state.cellarNodesDay = this.state.dayCount;
      this.state.cellarNodesHarvested = [];
    }
    this.cellar?.syncCollectibles(this.state.cellarFinds, this.state.cellarNodesHarvested);
  }

  public toggleFlashlight(): void {
    if (this.location !== 'cellar') return;
    this.audio.init();
    this.flashlightOn = !this.flashlightOn;
    this.audio.playFlashlightClick();
    const hr = getInGameHour(this.state.timeSec);
    this.updateSkyAndLighting(hr, true, false);
    this.pushHudSnapshot();
  }

  private applyLocationState(loc: WorldLocation, spawnOnLounger: boolean): void {
    this.location = loc;
    const isSochi = loc === 'sochi';
    const isCellar = loc === 'cellar';
    const isStation = loc === 'station';

    this.env.group.visible = isStation;
    this.cabin.group.visible = isStation;
    this.gate.group.visible = isStation && this.state.upgrades.remove_railway === 0;
    this.trains.group.visible = isStation;
    this.traffic.group.visible = isStation;
    this.sochi.group.visible = isSochi;
    this.cellar.group.visible = isCellar;
    this.skyDome.mesh.visible = !isCellar;
    this.deathNinjas.forEach((n) => {
      n.rig.group.visible = !isCellar && this.cheats.deathRace && n.rig.active;
    });

    this.sochiHeightOffset = 0;
    this.stationHeightOffset = 0;
    this.resetSochiDoors();
    this.clearActiveTomatoes();
    this.flashlightOn = false;
    this.caveTremorTimer = 0;
    this.isCellarMoving = false;
    this.isCellarSprinting = false;

    if (isCellar) {
      this.isSeated = false;
      this.isOnLounger = false;
      this.isSwimming = false;
      this.holdingDogFood = false;
      this.holdingTomato = false;
      this.banyaFogMix = 0;
      this.cabin.setPhoneRinging(false);
      this.ensureCellarState();
      this.playerPos.set(0.35, 1.65, 1.48);
      this.yaw = 0.14;
      this.pitch = -0.04;
      this.audio.updateOceanAudio(false, 0, false);
      this.audio.updateSochiAudio(false, 0, false);
      this.audio.updateChurchChoirAudio(false, 0);
      this.audio.silenceTraffic();
    } else if (isSochi) {
      this.isSeated = false;
      this.isSwimming = false;
      this.holdingTomato = false;
      this.rainTimeLeft = 0;
      this.cabin.setPhoneRinging(false);
      if (spawnOnLounger) {
        this.sitOnLounger(3);
      }
      this.audio.updateCaveAudio(false, 0, false, false, 0);
    } else {
      this.isOnLounger = false;
      this.audio.updateOceanAudio(false, 0, false);
      this.audio.updateSochiAudio(false, 0, false);
      this.audio.updateCaveAudio(false, 0, false, false, 0);
    }
  }

  public travelTo(loc: WorldLocation): void {
    if (loc === 'sochi' && this.state.upgrades.sochi_trip < 1) return;
    if (this.location === loc) return;
    if (loc === 'cellar' && this.isTrainBusyOrImminent()) {
      this.notify(
        this.language === 'en'
          ? 'Stay in the cabin until the approaching train clears the crossing.'
          : 'Дождитесь, пока поезд освободит переезд, и только потом спускайтесь в погреб.',
        'warning',
      );
      return;
    }
    const prevLoc = this.location;
    if (loc === 'station' && prevLoc !== 'station') {
      this.trains.clearAll();
      this.state.schedule = deferUnresolvedTrains(this.state.schedule, this.state.timeSec);
    }
    this.audio.init();
    this.audio.playClick();
    this.audio.silenceContinuous();

    if (loc === 'cellar') {
      this.audio.setRadioStation('off', true);
      this.applyLocationState('cellar', false);
      this.state.currentLocation = 'cellar';
      this.audio.updateCaveAudio(true, this.elapsedReal, false, false, 0);
      this.notify(
        this.language === 'en'
          ? 'You climbed down into the dark carved cellar. Press [F] or Right-Click for flashlight.'
          : 'Вы спустились по лестнице в выдолбленный подземный погреб. [F] или ПКМ — фонарик.',
        'info',
      );
    } else if (loc === 'sochi') {
      this.audio.setRadioStation('off', true);
      this.applyLocationState('sochi', true);
      this.state.currentLocation = 'sochi';
      this.audio.updateSochiAudio(true, this.elapsedReal, false);
      this.notify(
        this.language === 'en'
          ? 'Welcome to Sochi! Relaxing on a seafront lounger under the sun. [WASD] to walk around.'
          : 'Добро пожаловать в Сочи! Вы загораете на шезлонге у моря. [WASD] — встать и погулять.',
        'success',
      );
    } else {
      this.applyLocationState('station', false);
      this.state.currentLocation = 'station';
      if (prevLoc === 'cellar') {
        this.trapdoorOpen = false;
        this.cabin.setTrapdoorOpen(false);
        this.playerPos.set(-6.62, 1.68, 7.12);
        this.yaw = 0.25;
        this.pitch = -0.04;
      } else {
        this.playerPos.set(-6.45, 1.68, 5.8);
        this.yaw = -0.45;
        this.pitch = -0.05;
      }
      if (this.shashlikOrder.status === 'ringing') {
        this.cabin.setPhoneRinging(true);
      }
      this.notify(
        prevLoc === 'cellar'
          ? this.language === 'en'
            ? 'You climbed back up the ladder into the dispatcher cabin.'
            : 'Вы поднялись по лестнице обратно в будку диспетчера.'
          : this.language === 'en'
            ? 'Returned to your railway crossing station.'
            : 'Вы вернулись на свой участок у переезда.',
        'info',
      );
    }

    const hr = getInGameHour(this.state.timeSec);
    this.updateSkyAndLighting(
      this.location === 'sochi' ? 11.5 : hr,
      this.location === 'sochi' ? false : hr < 6.0 || hr >= 18.0,
      this.location === 'station' && this.rainTimeLeft > 0,
    );
    saveGameProgress(this.state);
    this.pushHudSnapshot();
  }

  public interactWithHovered(): void {
    if (!this.hoveredTarget) return;
    this.audio.init();

    switch (this.hoveredTarget.type) {
      case 'barrier_console':
        this.tryToggleBarrier();
        break;
      case 'monitor':
        this.audio.playClick();
        this.unlockPointer();
        this.callbacks.onOpenMonitorModal();
        break;
      case 'clock': {
        this.audio.playClick();
        const weekdayClock = (this.language === 'en' ? WEEKDAY_NAMES_EN : WEEKDAY_NAMES)[
          this.state.dayCount % 7
        ];
        const dateClock = formatAugustDate(this.state.dayCount, this.language);
        const timeClock = formatInGameTime(this.state.timeSec);
        this.notify(
          this.language === 'en'
            ? `Time: ${timeClock} (${dateClock}, ${weekdayClock}).`
            : `На часах ${timeClock} (${dateClock}, ${weekdayClock}).`,
          'info',
        );
        break;
      }
      case 'calendar': {
        this.audio.playClick();
        this.unlockPointer();
        const augDay = getAugustDay(this.state.dayCount);
        const dateStr = formatAugustDate(this.state.dayCount, this.language);
        const weekdayStr = (this.language === 'en' ? WEEKDAY_NAMES_EN : WEEKDAY_NAMES)[
          this.state.dayCount % 7
        ];
        this.callbacks.onOpenDocumentModal({
          title: dateStr,
          subtitle: weekdayStr,
          body: getAugustCalendarNote(augDay, this.language),
          variant: 'calendar',
        });
        break;
      }
      case 'chair':
        this.audio.playClick();
        if (this.isSeated) {
          this.standUpFromChair();
        } else {
          this.isSeated = true;
          this.playerPos.copy(CHAIR_SEAT_POS);
          this.yaw = -0.34;
          this.pitch = -0.22;
          this.notify(
            this.language === 'en'
              ? 'Seated at the console. [Space / Click lever] — barrier, [WASD] — stand up.'
              : 'Вы сели за пульт. [Пробел / Клик по рычагу] — шлагбаум, [WASD] — встать.',
            'info',
          );
          this.pushHudSnapshot();
        }
        break;
      case 'fridge':
        this.audio.playClick();
        this.fridgeOpen = !this.fridgeOpen;
        this.fridgeAutoCloseTimer = this.fridgeOpen ? 5.0 : 0;
        this.cabin.setFridgeOpen(this.fridgeOpen);
        if (this.fridgeOpen && this.state.upgrades.fridge === 0) {
          this.notify(
            this.language === 'en'
              ? 'There is a poop on the top shelf of the old fridge, and dog food at the bottom.'
              : 'В старом холодильнике сверху лежит какашка, а внизу стоит корм для собаки.',
            'warning',
          );
        }
        this.pushHudSnapshot();
        break;
      case 'dog_food':
        this.audio.playClick();
        if (!this.fridgeOpen) {
          this.fridgeOpen = true;
          this.cabin.setFridgeOpen(true);
        }
        this.fridgeAutoCloseTimer = 5.0;
        if (this.holdingDogFood) {
          this.notify(
            this.language === 'en'
              ? 'You are already holding dog food.'
              : 'Корм для собаки уже у вас в руках.',
            'info',
          );
        } else {
          this.holdingDogFood = true;
          this.holdingTomato = false;
          if (this.holdingWeapon !== 'none') {
            this.equipWeapon('none');
          }
          this.notify(
            this.language === 'en'
              ? 'Picked up dog food! Step outside and pour it into the bowl.'
              : 'Вы взяли корм для собаки! Выйдите во двор и насыпьте его в миску.',
            'success',
          );
        }
        this.pushHudSnapshot();
        break;
      case 'tomato':
        this.audio.playClick();
        if (!this.fridgeOpen) {
          this.fridgeOpen = true;
          this.cabin.setFridgeOpen(true);
        }
        this.fridgeAutoCloseTimer = 5.0;
        if (this.holdingTomato) {
          this.notify(
            this.language === 'en'
              ? 'You already have a tomato in hand! Click outside to throw it at traffic.'
              : 'Помидор уже у вас в руках! Кликните в сторону дороги (или нажмите E), чтобы бросить в машину.',
            'info',
          );
        } else {
          this.holdingTomato = true;
          this.holdingDogFood = false;
          if (this.holdingWeapon !== 'none') {
            this.equipWeapon('none');
          }
          this.notify(
            this.language === 'en'
              ? 'Grabbed a ripe tomato! Step outside and click toward passing traffic to throw it.'
              : 'Вы взяли спелый помидор! Выйдите к дороге и кликните (или нажмите E), чтобы швырнуть его в машину!',
            'success',
          );
        }
        this.pushHudSnapshot();
        break;
      case 'cola':
        this.audio.playClick();
        if (this.fridgeOpen) {
          this.fridgeAutoCloseTimer = 5.0;
        }
        this.notify(
          this.language === 'en'
            ? 'Drank an ice-cold cola from the fridge — refreshing!'
            : 'Вы выпили холодной колы из холодильника — бодрит на смене!',
          'success',
        );
        break;
      case 'exterior_door':
        this.audio.playClick();
        if (
          !this.exteriorDoorOpen &&
          !this.isOutsideCabin() &&
          this.state.upgrades.barrier_auto < 2 &&
          this.isTrainBusyOrImminent()
        ) {
          this.notify(
            this.language === 'en'
              ? 'A train is approaching! Stay inside the booth near the console.'
              : 'Сейчас приближается поезд! Диспетчер должен оставаться в будке у пульта.',
            'warning',
          );
          return;
        }
        this.exteriorDoorOpen = !this.exteriorDoorOpen;
        this.exteriorDoorAutoCloseTimer = this.exteriorDoorOpen ? 5.0 : 0;
        this.cabin.setExteriorDoorOpen(this.exteriorDoorOpen);
        if (this.exteriorDoorOpen && this.babaykaState === 'lurking') {
          this.babaykaState = 'screaming';
          this.babaykaScreamerTimer = 1.45;
          this.env.setBabaykaState('screaming');
          this.audio.playScreamer();
          this.callbacks.onScreamerFlash('babayka');
          this.pitch = THREE.MathUtils.clamp(this.pitch + 0.08, -1.15, 1.15);
          this.pushHudSnapshot();
        }
        break;
      case 'bathroom_door':
        this.audio.playClick();
        this.bathroomDoorOpen = !this.bathroomDoorOpen;
        this.bathroomDoorAutoCloseTimer = this.bathroomDoorOpen ? 5.0 : 0;
        this.cabin.setBathroomDoorOpen(this.bathroomDoorOpen);
        break;
      case 'banya_door':
        this.audio.playClick();
        this.banyaDoorOpen = !this.banyaDoorOpen;
        this.banyaDoorAutoCloseTimer = this.banyaDoorOpen ? 5.0 : 0;
        if (
          !this.banyaDoorOpen &&
          this.playerPos.x >= -11.98 &&
          this.playerPos.x <= -11.42 &&
          this.playerPos.z >= 6.55 &&
          this.playerPos.z <= 7.65
        ) {
          this.playerPos.x = this.playerPos.x < -11.7 ? -11.98 : -11.42;
        }
        this.env.setBanyaDoorOpen(this.banyaDoorOpen);
        break;
      case 'cellar_hatch':
        this.audio.playClick();
        this.trapdoorOpen = !this.trapdoorOpen;
        this.cabin.setTrapdoorOpen(this.trapdoorOpen);
        break;
      case 'cellar_hole':
        if (!this.trapdoorOpen) return;
        this.travelTo('cellar');
        break;
      case 'cellar_ladder':
        this.travelTo('station');
        break;
      case 'radio': {
        const nextIdx = (RADIO_STATIONS.indexOf(this.radioStation) + 1) % RADIO_STATIONS.length;
        this.radioStation = RADIO_STATIONS[nextIdx];
        this.cabin.setRadioStation(this.radioStation);
        this.audio.setRadioStation(this.radioStation, this.isOutsideCabin());
        const radioNotices: Record<RadioStation, string> =
          this.language === 'en'
            ? {
                off: 'Radio turned off.',
                chanson: 'Radio · Station 1: Chanson.',
                talk: 'Radio · Station 2: Talk Show.',
                lounge: 'Radio · Station 3: Evening Jazz.',
                ambient: 'Radio · Station 4: Ambient.',
              }
            : {
                off: 'Радио выключено.',
                chanson: 'Радио · Волна 1: Шансон.',
                talk: 'Радио · Волна 2: Разговорная передача.',
                lounge: 'Радио · Волна 3: Вечерний джаз.',
                ambient: 'Радио · Волна 4: Эмбиент.',
              };
        this.notify(radioNotices[this.radioStation], 'info');
        this.pushHudSnapshot();
        break;
      }
      case 'postman_letter': {
        if (!this.postmanWaiting || this.postmanPhase !== 'waiting') return;
        this.audio.playClick();
        const reason = this.postmanReason;
        this.postmanReason = 'none';
        this.postmanWaiting = false;
        this.postmanPhase = 'leaving';
        this.env.setPostmanState('leaving');
        this.unlockPointer();
        if (reason === 'privatization') {
          this.state.privatizationOfferReceived = true;
          this.state.privatizationUnlocked = true;
          saveGameProgress(this.state);
          this.callbacks.onOpenDocumentModal({
            title:
              this.language === 'en'
                ? 'Land Privatization Proposal'
                : 'Уведомление о приватизации участка',
            body:
              this.language === 'en'
                ? 'Dear Dispatcher! You have completely modernized your station. Management approves private buyout of the plot. Open the Dispatcher PC to privatize the land, demolish the railway, build a Russian banya, and install a toll road!'
                : 'Уважаемый диспетчер! Вы полностью обустроили будку и участок. Руководство одобряет выкуп земли в частную собственность. Откройте ПК диспетчера — теперь вам доступны приватизация участка, снос ЖД-путей, постройка бани и платная трасса!',
            variant: 'warning',
          });
        } else {
          this.callbacks.onOpenDocumentModal({
            title: this.language === 'en' ? 'Management Reprimand' : 'Предупреждение руководства',
            body:
              this.language === 'en'
                ? 'Dear Dispatcher. We are issuing an official warning that if your performance continues like this, you will be dismissed. Please pull yourself together.'
                : 'Уважаемый диспетчер. Мы вынуждены сделать вам выговор и предупреждаем вас о том, что если работа продолжится в таком ключе, вы будете уволены. Пожалуйста, соберитесь.',
            variant: 'warning',
          });
        }
        this.pushHudSnapshot();
        break;
      }
      case 'eerie_note':
        if (!this.eerieNoteWaiting) return;
        this.audio.playClick();
        this.eerieNoteWaiting = false;
        this.env.setEerieNoteVisible(false);
        this.unlockPointer();
        this.callbacks.onOpenDocumentModal({
          title: this.language === 'en' ? 'Note on the Porch' : 'Записка на пороге',
          body: this.language === 'en' ? 'be careful, it is watching' : 'будь осторожнее, оно наблюдает',
          variant: 'eerie',
        });
        this.pushHudSnapshot();
        break;
      case 'dog_bowl':
        this.audio.playClick();
        if (getAugustDay(this.state.dayCount) === 7) {
          this.notify(
            this.language === 'en'
              ? 'The bowl is empty — the gypsies stole the dog!'
              : 'Миска пуста — похоже, цыгане украли пса!',
            'warning',
          );
          return;
        }
        if (!this.holdingDogFood) {
          this.notify(
            this.dogFedToday
              ? this.dogKibbleAmount > 0.05
                ? this.language === 'en'
                  ? 'The dog is eating right now.'
                  : 'Пёс прямо сейчас доедает корм.'
                : this.language === 'en'
                  ? 'Bowl is empty — the dog finished eating.'
                  : 'Миска пуста — пёс уже всё съел.'
              : this.language === 'en'
                ? 'Empty. Grab dog food from the fridge inside the booth!'
                : 'Пусто. Возьмите собачий корм из холодильника в будке!',
            'info',
          );
          return;
        }
        this.feedStrayDog();
        break;
      case 'dog': {
        this.audio.init();
        const curAug = getAugustDay(this.state.dayCount);
        if (curAug === 11) {
          this.audio.playWolfHowl();
          this.notify(
            this.language === 'en'
              ? 'Better keep your distance — that is a fierce wolf in the yard!'
              : 'Лучше не подходить близко — во дворе сидит озлобленный волк!',
            'danger',
          );
          return;
        }
        if (this.holdingDogFood) {
          this.feedStrayDog();
          return;
        }
        this.audio.playDogBark();
        this.dogExcitedTimer = 5.0;
        this.notify(
          this.dogFedToday
            ? this.language === 'en'
              ? 'The dog is full, happy, and wagging its tail!'
              : 'Пёс сыт, доволен и виляет хвостом!'
            : this.language === 'en'
              ? 'The stray dog looks at the bowl hungrily.'
              : 'Бездомный пёс жалобно смотрит на миску. Он хочет есть.',
          'info',
        );
        break;
      }
      case 'toilet':
        this.useToilet();
        break;
      case 'coffee':
        this.interactCoffee();
        break;
      case 'pool':
        if (this.isSwimming) {
          this.exitPool();
        } else {
          this.enterPool();
        }
        break;
      case 'banya':
        this.useBanya();
        break;
      case 'yard_gate':
        this.audio.playClick();
        this.yardGateOpen = !this.yardGateOpen;
        this.yardGateAutoCloseTimer = 0;
        if (
          !this.yardGateOpen &&
          this.playerPos.x >= -13.6 &&
          this.playerPos.x <= -10.6 &&
          this.playerPos.z >= 15.72 &&
          this.playerPos.z <= 16.68
        ) {
          this.playerPos.z = this.playerPos.z < 16.2 ? 15.72 : 16.68;
        }
        this.env.setYardGateOpen(this.yardGateOpen);
        break;
      case 'desk_fan':
        this.audio.playClick();
        this.deskFanOn = !this.deskFanOn;
        this.cabin.setDeskFanOn(this.deskFanOn);
        break;
      case 'desk_duck':
        this.audio.playDuckSqueak();
        this.cabin.triggerDuckSquish();
        break;
      case 'desk_phone': {
        this.audio.playPhoneChirp();
        const isEn = this.language === 'en';
        if (this.state.upgrades.remove_railway >= 1) {
          this.ensureHomesteadState();
          if (this.shashlikOrder.status === 'ringing') {
            this.shashlikOrder.status = 'accepted';
            this.cabin.setPhoneRinging(false);
            this.refreshMonitorAndClock(true);
            this.pushHudSnapshot();
            this.notify(
              isEn
                ? `Order accepted (${this.shashlikOrder.customerName})! Grill shashlik on the yard BBQ (+${this.shashlikOrder.reward} ₽).`
                : `Заказ принят (${this.shashlikOrder.customerName})! Пожарьте шашлык на мангале во дворе (+${this.shashlikOrder.reward} ₽).`,
              'success',
            );
            return;
          }
          if (this.shashlikOrder.status === 'accepted') {
            this.notify(
              isEn
                ? `Active order (${this.shashlikOrder.customerName}): grill shashlik on the BBQ!`
                : `Текущий заказ (${this.shashlikOrder.customerName}): пожарьте шашлык на мангале во дворе!`,
              'info',
            );
            return;
          }
          if (this.shashlikOrder.status === 'ready') {
            this.notify(
              isEn
                ? `Hot shashlik is ready for ${this.shashlikOrder.customerName}! Deliver it at the roadside stall (+${this.shashlikOrder.reward} ₽).`
                : `Горячий шашлык готов для заказчика (${this.shashlikOrder.customerName})! Отдайте у прилавка (+${this.shashlikOrder.reward} ₽).`,
              'success',
            );
            return;
          }

          const tasks = this.state.homesteadTasks!;
          if (tasks.length > 0 && tasks.every((t) => t.completed)) {
            this.state.homesteadTasks = generateHomesteadTasks(
              this.state.upgrades.banya >= 1,
              this.state.upgrades.coffee >= 1,
            );
            saveGameProgress(this.state);
            this.refreshMonitorAndClock(true);
            this.pushHudSnapshot();
            this.notify(
              isEn
                ? 'Neighbors called in 3 fresh homestead orders! Check your PC or monitor.'
                : 'Соседи прислали 3 новых заказа на участок! Смотрите на мониторе или в ПК.',
              'success',
            );
          } else {
            const ripeCount = this.getGardenPlots().filter((p) => p.stage === 'ready').length;
            const openTasks = tasks.filter((t) => !t.completed).length;
            const mushCount = this.mushroomVisible.filter(Boolean).length;
            this.notify(
              isEn
                ? `Homestead line: ${openTasks} orders left · ${ripeCount} ripe beds · ${mushCount} yard mushrooms.`
                : `Дачная сводка: осталось заказов — ${openTasks}, созрело грядок — ${ripeCount}, грибов во дворе — ${mushCount}.`,
              'info',
            );
          }
        } else if (this.state.dayCount % 7 >= 5) {
          this.notify(
            isEn
              ? 'Dispatch phone: "Weekend shift off — zero scheduled trains today."'
              : 'Диспетчерская: «Сегодня выходной, поездов по расписанию нет.»',
            'info',
          );
        } else {
          const nextTr = this.state.schedule.find(
            (t) => t.status !== 'passed' && (!t.isSurprise || t.warnedHour),
          );
          if (nextTr) {
            const mins = Math.max(
              1,
              Math.round(((nextTr.arrivalSec - this.state.timeSec) / DAY_CYCLE_REAL_SECONDS) * 24 * 60),
            );
            const codeLoc = localizeTrainCode(nextTr.code, this.language);
            this.notify(
              isEn
                ? `Dispatch phone: "Next train (${codeLoc}) in ~${mins} min. Stay alert!"`
                : `Диспетчерская: «Следующий поезд (${nextTr.code}) через ~${mins} мин. Будь начеку!»`,
              'info',
            );
          } else {
            this.notify(
              isEn
                ? 'Dispatch phone: "All scheduled trains cleared for today!"'
                : 'Диспетчерская: «Все плановые поезда на сегодня прошли. Путь чист!»',
              'success',
            );
          }
        }
        break;
      }
      case 'light_switch': {
        this.audio.playClick();
        this.cabinLightOn = !this.cabinLightOn;
        this.cabin.setCabinLightOn(this.cabinLightOn);
        const hr = getInGameHour(this.state.timeSec);
        this.updateSkyAndLighting(hr, hr < 6.0 || hr >= 18.0, this.rainTimeLeft > 0);
        break;
      }
      case 'guitar':
        this.cabin.triggerGuitarPlay();
        this.audio.playGuitarChord(this.guitarChordIndex);
        this.guitarChordIndex = (this.guitarChordIndex + 1) % 5;
        this.completeHomesteadTask('play_guitar');
        break;
      case 'dog_ball':
        this.env.kickDogBall(-Math.sin(this.yaw), -Math.cos(this.yaw));
        this.audio.playBallKick();
        this.dogExcitedTimer = 6.5;
        this.completeHomesteadTask('play_dog_ball');
        window.setTimeout(() => {
          if (!this.disposed) this.audio.playDogBark();
        }, 280);
        break;
      case 'garden_plot':
        this.interactGardenPlot(this.hoveredTarget.index);
        break;
      case 'bbq_grill':
        this.interactBbqGrill();
        break;
      case 'roadside_stall':
        this.interactRoadsideStall();
        break;
      case 'yard_mushroom':
        this.interactYardMushroom(this.hoveredTarget.index);
        break;
      case 'bed':
        this.trySleep();
        break;
      case 'sochi_lounger':
        this.audio.playClick();
        if (this.isOnLounger) {
          this.standUpFromLounger();
        } else {
          this.sitOnLounger(this.hoveredTarget.index);
          this.notify(
            this.language === 'en'
              ? 'Sunbathing by the Black Sea! [WASD / Space] to stand up.'
              : 'Вы прилегли на шезлонг у моря. [WASD / Пробел] — встать.',
            'info',
          );
        }
        break;
      case 'sochi_bar': {
        const drinks = this.language === 'en'
          ? [
              { name: 'Mojito', color: 0x22c55e },
              { name: 'Piña Colada', color: 0xfef08a },
              { name: 'Orange Fresh', color: 0xf97316 },
              { name: 'Black Sea Breeze', color: 0xf43f5e },
            ]
          : [
              { name: '«Мохито»', color: 0x22c55e },
              { name: '«Пина Колада»', color: 0xfef08a },
              { name: '«Апельсиновый фреш»', color: 0xf97316 },
              { name: '«Курортный микс»', color: 0xf43f5e },
            ];
        const pick = drinks[Math.floor(Math.random() * drinks.length)];
        this.sochi.triggerCocktailServe(pick.color);
        this.audio.playCocktailServe();
        this.coffeeSprintTimer = Math.max(this.coffeeSprintTimer, 75);
        this.notify(
          this.language === 'en'
            ? `Bartender mixed a cold ${pick.name}! (+75s Shift sprint)`
            : `Бармен приготовил холодный коктейль ${pick.name}! (+75 сек бега на Shift)`,
          'success',
        );
        this.pushHudSnapshot();
        break;
      }
      case 'sochi_reception':
        this.audio.playBellDing();
        this.notify(
          this.language === 'en'
            ? 'Receptionist: "Welcome to Yuzhny Bereg Hotel! Rooms 101–104 are on Floor 1, and stairs lead up to Floor 2 lounge & VIP #202."'
            : 'Администратор: «Добро пожаловать в отель „Южный Берег“! Номера 101–104 на 1-м этаже, а по лестнице можно подняться на 2-й этаж в лаунж и люкс №202!»',
          'success',
        );
        break;
      case 'sochi_door': {
        const dIdx = this.hoveredTarget.index;
        const nextOpen = !this.sochiDoorOpen[dIdx];
        this.sochiDoorOpen[dIdx] = nextOpen;
        this.sochiDoorTimers[dIdx] = nextOpen ? 7.0 : 0;
        this.sochi.setDoorOpen(dIdx, nextOpen);
        this.audio.playClick();
        break;
      }
      case 'sochi_restaurant': {
        this.audio.playMealServe();
        this.coffeeSprintTimer = Math.max(this.coffeeSprintTimer, 90);
        const dishes = this.language === 'en'
          ? ['Sochi shashlik with lavash', 'Adjarian khachapuri', 'Black Sea grilled trout', 'fresh fruit & cheese platter']
          : ['сочинский шашлык с лавашом', 'хачапури по-аджарски', 'черноморскую форель на гриле', 'мясное ассорти на углях'];
        const dish = dishes[Math.floor(Math.random() * dishes.length)];
        this.notify(
          this.language === 'en'
            ? `Chef served ${dish}! Delicious resort lunch (+90s Shift sprint).`
            : `Шеф-повар подал ${dish}! Сытный курортный обед (+90 сек бега на Shift).`,
          'success',
        );
        this.pushHudSnapshot();
        break;
      }
      case 'sochi_shell': {
        const sIdx = this.hoveredTarget.index;
        if (!this.sochiShellVisible[sIdx]) return;
        const isStarfish = this.sochi.collectibleKinds[sIdx] === 'starfish';
        const totalItems = this.sochi.collectibleCount;
        const reward = isStarfish ? 400 : 300;
        this.sochiShellVisible[sIdx] = false;
        this.sochi.setShellVisible(sIdx, false);
        this.state.shellsCollected = (this.state.shellsCollected ?? 0) + 1;
        this.state.money += reward;
        this.state.stats.totalEarned += reward;
        this.audio.playShellPickup();
        const remaining = this.sochiShellVisible.filter(Boolean).length;
        if (remaining === 0) {
          this.state.money += 1600;
          this.state.stats.totalEarned += 1600;
          this.sochiShellVisible.fill(true);
          for (let i = 0; i < totalItems; i++) this.sochi.setShellVisible(i, true);
          this.notify(
            this.language === 'en'
              ? `Collected all ${totalItems} shells & red starfish (+${reward + 1600} ₽ bonus)! Fresh finds washed ashore.`
              : `Вы собрали все ${totalItems} находок (ракушки и красные морские звёзды, бонус +${reward + 1600} ₽)! Прибой вынес новые.`,
            'success',
          );
        } else {
          this.notify(
            isStarfish
              ? this.language === 'en'
                ? `Found a red starfish! (+${reward} ₽, left on beach: ${remaining})`
                : `Вы нашли красную морскую звезду! (+${reward} ₽, осталось на пляже: ${remaining})`
              : this.language === 'en'
                ? `Found a sea shell! (+${reward} ₽, left on beach: ${remaining})`
                : `Вы нашли красивую ракушку! (+${reward} ₽, осталось на пляже: ${remaining})`,
            'success',
          );
        }
        saveGameProgress(this.state);
        this.pushHudSnapshot();
        break;
      }
      case 'sochi_bed':
        this.trySleep();
        break;
      case 'sochi_return':
        this.travelTo('station');
        break;
      case 'cellar_find': {
        if (this.location !== 'cellar') return;
        this.ensureCellarState();
        const findId = this.hoveredTarget.id;
        const spec = CELLAR_FINDS.find((f) => f.id === findId);
        if (!spec) return;
        const finds = this.state.cellarFinds!;
        if (!finds.includes(findId)) {
          finds.push(findId);
          this.state.money += spec.reward;
          this.state.stats.totalEarned += spec.reward;
          this.audio.playFindPickup();
          this.cellar.syncCollectibles(finds, this.state.cellarNodesHarvested!);
          saveGameProgress(this.state);
          this.notify(this.language === 'en' ? spec.toastEn : spec.toastRu, 'success');
          this.pushHudSnapshot();
        }
        if (spec.isDiary) {
          this.unlockPointer();
          this.callbacks.onOpenDocumentModal({
            title:
              this.language === 'en'
                ? "Previous Dispatcher's Diary (1998)"
                : 'Тетрадь прежнего диспетчера (1998 г.)',
            body:
              this.language === 'en'
                ? 'August 14. Carpenters sealed the crossing floorboards hastily today. The damp earthen tunnel beneath the booth keeps whistling at night — someone carved these passages long before the rails were laid. My brass lantern died by the far strongbox...'
                : '14 августа. Настил в будке заколотили наспех, а под полом так и дует сырым сквозняком. Этот лаз выдолбили в глине задолго до железной дороги — ходы петляют далеко под землёй. Фонарь погас у дальнего сейфа...',
            variant: 'eerie',
          });
        }
        break;
      }
      case 'cellar_node': {
        if (this.location !== 'cellar') return;
        this.ensureCellarState();
        const nodeIdx = this.hoveredTarget.index;
        const harvested = this.state.cellarNodesHarvested!;
        if (harvested.includes(nodeIdx)) return;
        harvested.push(nodeIdx);
        const isOre = nodeIdx % 2 === 0;
        const reward = isOre ? 420 : 260;
        this.state.money += reward;
        this.state.stats.totalEarned += reward;
        if (isOre) {
          this.audio.playOreChip();
          this.notify(
            this.language === 'en'
              ? `Chipped off glowing ore nuggets from the cavern wall (+${reward} ₽)!`
              : `Откололи самородок из жилы в стене (+${reward} ₽)!`,
            'success',
          );
        } else {
          this.state.basketMushrooms = (this.state.basketMushrooms ?? 0) + 1;
          this.audio.playHarvestChime();
          this.notify(
            this.language === 'en'
              ? `Picked a glowing cave mushroom (+${reward} ₽ & +1 mushroom in basket)!`
              : `Собрали светящийся пещерный гриб (+${reward} ₽ и +1 гриб в корзину)!`,
            'success',
          );
        }
        this.cellar.syncCollectibles(this.state.cellarFinds!, harvested);
        saveGameProgress(this.state);
        this.pushHudSnapshot();
        break;
      }
      case 'sniper_rifle':
        if (this.state.upgrades.bird_rifle < 1) return;
        this.audio.playClick();
        if (this.holdingWeapon === 'sniper') {
          this.equipWeapon('none');
        } else {
          this.equipWeapon('sniper');
          this.notify(
            this.language === 'en'
              ? 'Equipped Scoped Rifle! Right-click / [Z] to zoom optics, Left-click to shoot wire birds (-1% rep), [Q] to put away.'
              : 'Вы взяли снайперку с прицелом! ПКМ / [Z] — оптика, ЛКМ — выстрел по птицам (-1% реп.), [Q] — убрать.',
            'success',
          );
        }
        break;
    }
  }

  private interactCoffee(): void {
    this.audio.init();
    if (this.coffeeState === 'idle') {
      this.coffeeState = 'brewing';
      this.coffeeBrewTimer = 3.0;
      this.cabin.setCoffeeState('brewing');
      this.audio.playCoffeeBrew(3.0);
      this.notify(
        this.language === 'en'
          ? 'Brewing fresh coffee (3 sec)...'
          : 'Кофеварка готовит свежий кофе (3 сек)...',
        'info',
      );
      this.pushHudSnapshot();
      return;
    }
    if (this.coffeeState === 'brewing') {
      this.notify(
        this.language === 'en'
          ? 'Coffee is still brewing — wait a moment.'
          : 'Кофе ещё варится — подождите пару секунд.',
        'info',
      );
      return;
    }
    this.coffeeState = 'idle';
    this.coffeeSprintTimer = 60.0;
    this.cabin.setCoffeeState('idle');
    this.audio.playCoffeeSip();
    this.completeHomesteadTask('brew_coffee');
    this.notify(
      this.language === 'en'
        ? 'You drank fresh coffee! Hold [Shift] to sprint for 1 minute.'
        : 'Вы выпили горячий кофе! Бег по клавише [Shift] доступен 1 минуту.',
      'success',
    );
    this.pushHudSnapshot();
  }

  private useBanya(): void {
    if (this.state.upgrades.banya < 1) return;
    this.audio.init();
    this.audio.playBanyaSteam();
    this.completeHomesteadTask('heat_banya');
    this.notify(
      this.language === 'en' ? 'The banya is heated!' : 'Баня растоплена!',
      'success',
    );
  }

  private ensureHomesteadState(): void {
    if (!Array.isArray(this.state.gardenPlots) || this.state.gardenPlots.length !== 4) {
      this.state.gardenPlots = createDefaultGardenPlots();
    }
    if (typeof this.state.basketCrops !== 'number') this.state.basketCrops = 0;
    if (typeof this.state.basketMushrooms !== 'number') this.state.basketMushrooms = 0;
    if (!Array.isArray(this.state.homesteadTasks) || this.state.homesteadTasks.length === 0) {
      this.state.homesteadTasks = generateHomesteadTasks(
        this.state.upgrades.banya >= 1,
        this.state.upgrades.coffee >= 1,
      );
    }
  }

  private getGardenPlots(): GardenPlotState[] {
    this.ensureHomesteadState();
    return this.state.gardenPlots!;
  }

  private completeHomesteadTask(kind: HomesteadTaskKind): void {
    if (this.state.upgrades.remove_railway < 1) return;
    this.ensureHomesteadState();
    const task = this.state.homesteadTasks!.find((t) => !t.completed && t.kind === kind);
    if (!task) return;
    task.completed = true;
    this.state.money += task.reward;
    this.state.stats.totalEarned += task.reward;
    this.audio.playHarvestChime();
    this.notify(
      this.language === 'en'
        ? `Order complete! Reward: +${task.reward} ₽`
        : `Заказ выполнен! Награда: +${task.reward} ₽`,
      'success',
    );
    saveGameProgress(this.state);
    this.refreshMonitorAndClock(true);
    this.pushHudSnapshot();
  }

  private interactGardenPlot(index: number): void {
    if (this.state.upgrades.remove_railway < 1) return;
    this.ensureHomesteadState();
    const plots = this.state.gardenPlots!;
    const plot = plots[index];
    if (!plot) return;

    const en = this.language === 'en';
    const cropNames: Record<GardenCropKind, string> = en
      ? { tomato: 'tomatoes', carrot: 'carrots', strawberry: 'strawberries', pumpkin: 'pumpkins' }
      : { tomato: 'помидоры', carrot: 'морковь', strawberry: 'клубнику', pumpkin: 'тыкву' };

    if (plot.stage === 'empty') {
      plot.stage = 'growing';
      plot.watered = false;
      plot.progress = 0;
      this.audio.playClick();
      this.notify(
        en
          ? `Planted ${cropNames[plot.crop]}! Click again to water.`
          : `Посадили ${cropNames[plot.crop]}! Нажмите ещё раз, чтобы полить.`,
        'info',
      );
    } else if (plot.stage === 'growing') {
      if (!plot.watered) {
        plot.watered = true;
        this.audio.playPlantWater();
        this.notify(en ? 'Plot watered! Growing nicely.' : 'Грядка полита! Скоро созреет.', 'success');
      } else {
        const pct = Math.round(plot.progress * 100);
        this.audio.playClick();
        this.notify(
          en ? `Growing (${pct}%)...` : `Растёт (${pct}%)...`,
          'info',
        );
      }
    } else {
      plot.stage = 'empty';
      plot.watered = false;
      plot.progress = 0;
      this.state.basketCrops = (this.state.basketCrops ?? 0) + 1;
      this.audio.playHarvestChime();
      this.notify(
        en
          ? `Harvested ${cropNames[plot.crop]} into your basket!`
          : `Собрали урожай (${cropNames[plot.crop]}) в корзину!`,
        'success',
      );
      this.completeHomesteadTask('harvest_crop');
    }

    this.env.updateGardenPlotsVisuals(plots);
    saveGameProgress(this.state);
    this.refreshMonitorAndClock(true);
    this.pushHudSnapshot();
  }

  private interactBbqGrill(): void {
    if (this.state.upgrades.remove_railway < 1) return;
    if (this.bbqCookTimer > 0) {
      this.notify(
        this.language === 'en' ? 'Shashlik is already sizzling on the coals!' : 'Шашлык уже жарится на углях!',
        'info',
      );
      return;
    }
    this.bbqCookTimer = 4.0;
    this.env.setBbqCooking(true);
    this.audio.playBbqSizzle();
    this.notify(
      this.language === 'en'
        ? 'Firing up the BBQ! Shashlik ready in 4 seconds...'
        : 'Раздули мангал! Шашлык будет готов через 4 секунды...',
      'info',
    );
  }

  private interactRoadsideStall(): void {
    if (this.state.upgrades.remove_railway < 1) return;
    this.ensureHomesteadState();
    const crops = this.state.basketCrops ?? 0;
    const mush = this.state.basketMushrooms ?? 0;
    const hasShashlikOrder = this.shashlikOrder.status === 'ready';
    const en = this.language === 'en';
    if (!hasShashlikOrder && crops === 0 && mush === 0) {
      this.audio.playClick();
      this.notify(
        en
          ? 'Your harvest basket is empty. Harvest garden beds, pick mushrooms, or wait for a phone shashlik order!'
          : 'Корзина пуста и готовых заказов нет. Соберите урожай или примите заказ по телефону!',
        'warning',
      );
      return;
    }

    let income = crops * 500 + mush * 360;
    this.state.basketCrops = 0;
    this.state.basketMushrooms = 0;

    if (hasShashlikOrder) {
      const orderPay = this.shashlikOrder.reward;
      const cust = this.shashlikOrder.customerName;
      income += orderPay;
      this.shashlikOrder = { status: 'none', reward: 0, customerName: '' };
      this.nextOrderTimer = 38 + Math.random() * 20;
      this.notify(
        en
          ? `Delivered hot shashlik to ${cust}${crops + mush > 0 ? ` + harvest (${crops + mush})` : ''} for +${income} ₽!`
          : `Отдали горячий шашлык (${cust})${crops + mush > 0 ? ` и урожай (${crops + mush})` : ''} на +${income} ₽!`,
        'success',
      );
    } else {
      this.notify(
        en
          ? `Sold ${crops} produce & ${mush} mushrooms to passersby for +${income} ₽!`
          : `Продали прохожим урожай (${crops}) и грибы (${mush}) на +${income} ₽!`,
        'success',
      );
    }

    this.state.money += income;
    this.state.stats.totalEarned += income;
    this.audio.playHarvestChime();
    this.completeHomesteadTask('sell_stall');
    saveGameProgress(this.state);
    this.refreshMonitorAndClock(true);
    this.pushHudSnapshot();
  }

  private interactYardMushroom(index: number): void {
    if (this.state.upgrades.remove_railway < 1 || !this.mushroomVisible[index]) return;
    this.ensureHomesteadState();
    this.mushroomVisible[index] = false;
    this.env.setMushroomVisible(index, false);
    this.state.basketMushrooms = (this.state.basketMushrooms ?? 0) + 1;
    this.audio.playHarvestChime();
    this.notify(
      this.language === 'en'
        ? 'Picked a fresh mushroom in the yard!'
        : 'Вы нашли и собрали гриб во дворе!',
      'success',
    );
    this.completeHomesteadTask('pick_mushroom');
    saveGameProgress(this.state);
    this.refreshMonitorAndClock(true);
    this.pushHudSnapshot();
  }

  private enterPool(): void {
    if (this.state.upgrades.pool < 1) return;
    this.audio.init();
    this.isSeated = false;
    this.isSwimming = true;
    this.playerPos.set(-5.65, 0.88, 11.95);
    this.yaw = Math.PI;
    this.pitch = -0.15;
    this.audio.playWaterSplash(true);
    let bonusMsg = '';
    if (!this.poolUsedThisShift) {
      this.poolUsedThisShift = true;
      this.state.reputation = Math.min(100, this.state.reputation + 2);
      this.checkReputationConsequences();
      saveGameProgress(this.state);
      bonusMsg = this.language === 'en' ? ' (+2% rep.)' : ' (+2% реп.)';
    }
    const trainWarn = this.isTrainBusyOrImminent()
      ? this.language === 'en'
        ? ' Keep an eye on the crossing!'
        : ' Следите за переездом!'
      : '';
    this.notify(
      (this.language === 'en'
        ? 'Splash! Swimming in your pool. [WASD] swim, [Space / Exit] climb out.'
        : 'Бултых! Вы плаваете в бассейне. [WASD] — плыть, [Пробел / Клик] — вылезти.') +
        bonusMsg +
        trainWarn,
      this.isTrainBusyOrImminent() ? 'warning' : 'success',
    );
    this.pushHudSnapshot();
  }

  public exitPool(): void {
    if (!this.isSwimming) return;
    this.isSwimming = false;
    this.playerPos.set(-6.3, 1.56, 10.45);
    this.audio.init();
    this.audio.playWaterSplash(false);
    this.notify(
      this.language === 'en' ? 'Climbed out of the pool.' : 'Вы вылезли из бассейна.',
      'info',
    );
    this.pushHudSnapshot();
  }

  private useToilet(): void {
    this.audio.init();
    if (this.isTrainBusyOrImminent()) {
      this.notify(
        this.language === 'en'
          ? 'A train is approaching — stay near the barrier console!'
          : 'Сейчас приближается поезд — не время отлучаться от пульта!',
        'warning',
      );
      return;
    }
    if (this.toiletCooldown > 0) {
      this.notify(
        this.language === 'en' ? 'You already used the restroom recently.' : 'Вы недавно ходили в туалет.',
        'info',
      );
      return;
    }

    const tier = this.state.upgrades.toilet;
    this.toiletCooldown = 35;
    this.toiletAnimTimer = 1.25;
    this.audio.playToiletFlush(tier);

    let repBonus = 0;
    if (!this.toiletUsedThisShift) {
      this.toiletUsedThisShift = true;
      repBonus = tier >= 4 ? 3 : tier >= 2 ? 2 : 1;
      this.state.reputation = Math.min(100, this.state.reputation + repBonus);
      this.checkReputationConsequences();
      saveGameProgress(this.state);
    }

    const tierMsgRu: Record<number, string> = {
      0: 'Вы сходили в туалет над дырой в полу. Прохладно, но полегчало!',
      1: 'Вы воспользовались туалетом с досками. Всё лучше, чем ничего!',
      2: 'Вы сходили в туалет — старый бачок загудел, но смыл.',
      3: 'Вы сходили в чистый туалет и вымыли руки — бодрит на смене!',
      4: 'Японский унитаз включил подогрев, музыку и бесшумно смыл — чистый кайф!',
    };
    const tierMsgEn: Record<number, string> = {
      0: 'Used the floor-hole restroom. Drafty, yet relieving!',
      1: 'Used the plank restroom. At least your footing was steady!',
      2: 'Used the old toilet — noisy cistern, but it flushed.',
      3: 'Used the clean modern toilet and freshened up!',
      4: 'Japanese smart toilet warmed the seat and played a chime — pure luxury!',
    };
    const baseText = (this.language === 'en' ? tierMsgEn : tierMsgRu)[tier] ?? tierMsgRu[0];
    const suffix = repBonus > 0 ? (this.language === 'en' ? ` (+${repBonus}% rep.)` : ` (+${repBonus}% реп.)`) : '';
    this.notify(`${baseText}${suffix}`, 'success');
    this.pushHudSnapshot();
  }

  private feedStrayDog(): void {
    this.holdingDogFood = false;
    this.dogFedToday = true;
    this.dogEatingTimer = 9.0;
    this.dogExcitedTimer = 11.0;
    this.dogKibbleAmount = 1.0;
    this.env.setDogKibbleLevel(1.0);
    this.audio.playDogBark();
    this.state.stats.dogsFed += 1;
    this.state.reputation = Math.min(100, this.state.reputation + 5);
    this.checkReputationConsequences();
    this.notify(
      this.language === 'en'
        ? 'You poured food into the bowl — the dog ran over to eat! (+5% rep.)'
        : 'Вы насыпали корм в миску — пёс побежал есть! (+5% репутации)',
      'success',
    );
    saveGameProgress(this.state);
    this.pushHudSnapshot();
  }

  private areAllBaseUpgradesMaxed(): boolean {
    return BASE_MAXABLE_CATEGORIES.every(
      (cat) => this.state.upgrades[cat] >= getUpgradeDefinition(cat).tiers.length - 1,
    );
  }

  private checkPrivatizationTrigger(): void {
    if (
      this.areAllBaseUpgradesMaxed() &&
      !this.state.privatizationOfferReceived &&
      this.postmanPhase === 'hidden'
    ) {
      this.postmanReason = 'privatization';
      this.postmanPhase = 'arriving';
      this.postmanWaiting = false;
      this.env.setPostmanState('arriving');
      this.notify(
        this.language === 'en'
          ? 'A postman is walking up to the door with an estate privatization letter...'
          : 'К домику идёт почтальон с письмом о приватизации участка...',
        'success',
      );
      this.pushHudSnapshot();
    }
  }

  private checkReputationConsequences(): void {
    if (this.state.upgrades.remove_railway >= 1 || this.cheats.zombieInvasion || this.cheats.deathRace) return;

    if (this.state.reputation >= 15 && this.state.postmanWarningSent) {
      this.state.postmanWarningSent = false;
    }

    if (this.state.reputation <= 0) {
      this.state.reputation = 0;
      if (!this.firedGameOver) {
        this.firedGameOver = true;
        this.radioStation = 'off';
        this.cabin.setRadioStation('off');
        this.audio.setRadioStation('off', this.isOutsideCabin());
        this.unlockPointer();
        this.callbacks.onFiredGameOver({ ...this.state.stats }, this.state.dayCount);
      }
      return;
    }

    if (
      this.state.reputation <= 5 &&
      !this.state.postmanWarningSent &&
      this.postmanPhase === 'hidden'
    ) {
      this.state.postmanWarningSent = true;
      this.postmanReason = 'reprimand';
      this.postmanPhase = 'arriving';
      this.postmanWaiting = false;
      this.env.setPostmanState('arriving');
      this.notify(
        this.language === 'en'
          ? 'A postman is walking toward the booth from the yard with a letter...'
          : 'Со стороны двора к домику идёт почтальон с письмом...',
        'warning',
      );
      saveGameProgress(this.state);
      this.pushHudSnapshot();
    }
  }

  private getTomorrowSchedule(): ScheduledTrain[] {
    if (!this.pendingTomorrowSchedule) {
      this.pendingTomorrowSchedule = generateDailySchedule(this.state.dayCount + 1, false);
    }
    return this.pendingTomorrowSchedule;
  }

  private getSleepEligibility(): {
    canSleep: boolean;
    mode: 'weekend' | 'today' | 'tomorrow' | 'blocked';
    secUntilTrain: number;
    targetTrain?: ScheduledTrain;
  } {
    const isWeekend = this.state.dayCount % 7 >= 5;
    if (this.location === 'sochi' || this.state.upgrades.remove_railway >= 1) {
      return { canSleep: true, mode: isWeekend ? 'weekend' : 'tomorrow', secUntilTrain: Infinity };
    }
    if (isWeekend) {
      return { canSleep: true, mode: 'weekend', secUntilTrain: Infinity };
    }
    if (this.state.schedule.some((t) => t.status === 'approaching' || t.status === 'passing')) {
      return { canSleep: false, mode: 'blocked', secUntilTrain: 0 };
    }

    const nextToday = this.state.schedule.find(
      (t) => t.status === 'scheduled' && !t.isSurprise && t.arrivalSec > this.state.timeSec,
    );
    if (nextToday) {
      const diff = nextToday.arrivalSec - this.state.timeSec;
      const ok = diff > 5 * ONE_GAME_HOUR_REAL_SEC;
      return {
        canSleep: ok,
        mode: ok ? 'today' : 'blocked',
        secUntilTrain: diff,
        targetTrain: nextToday,
      };
    }

    // No regular trains left today -> check tomorrow's schedule across midnight
    const tomorrowIsWeekend = (this.state.dayCount + 1) % 7 >= 5;
    if (tomorrowIsWeekend) {
      return { canSleep: true, mode: 'tomorrow', secUntilTrain: Infinity };
    }
    const tomSched = this.getTomorrowSchedule();
    const firstTom = tomSched.find((t) => !t.isSurprise);
    const diffAcrossMidnight =
      (DAY_CYCLE_REAL_SECONDS - this.state.timeSec) + (firstTom ? firstTom.arrivalSec : 240);
    const ok = diffAcrossMidnight > 5 * ONE_GAME_HOUR_REAL_SEC;
    return {
      canSleep: ok,
      mode: ok ? 'tomorrow' : 'blocked',
      secUntilTrain: diffAcrossMidnight,
      targetTrain: firstTom,
    };
  }

  public trySleep(): void {
    this.audio.init();
    const sleepInfo = this.getSleepEligibility();
    if (!sleepInfo.canSleep) {
      const remH = Math.max(0.1, sleepInfo.secUntilTrain / ONE_GAME_HOUR_REAL_SEC).toFixed(1);
      this.notify(
        this.language === 'en'
          ? `Next train is in about ${remH} h (less than 5 hours) — can't sleep now!`
          : `До следующего поезда около ${remH} ч (меньше 5 часов) — спать нельзя!`,
        'warning',
      );
      return;
    }

    this.audio.playClick();
    this.rainTimeLeft = 0;
    this.gate.setDown(false);
    this.monitorAlertText = null;
    if (this.isSwimming) {
      this.isSwimming = false;
      this.playerPos.set(-7.35, 1.68, 7.1);
    }
    if (this.location === 'sochi' && this.isOnLounger) {
      this.isOnLounger = false;
      this.sochiHeightOffset = 0;
      this.playerPos.set(-0.9, 1.68, 26.2);
      this.yaw = 0;
      this.pitch = -0.05;
    }

    const tracksRemoved = this.state.upgrades.remove_railway >= 1;
    if (sleepInfo.mode === 'weekend') {
      // Advance sequentially by 1 day so endless August days 1..30+ never skip Sunday
      this.state.dayCount += 1;
      const isStillWeekend = this.state.dayCount % 7 >= 5;
      const nextAugDay = getAugustDay(this.state.dayCount);
      this.env.setAugustDay(nextAugDay);
      this.applyWeatherForDay(nextAugDay);
      this.aug6FireworksStarted = false;
      this.gypsyStealTimer = 0.7;
      this.pennywiseLaughTimer = 0;
      this.state.timeSec = this.location === 'sochi' ? 262.5 : 168.75;
      this.prevHour = getInGameHour(this.state.timeSec);
      this.pendingTomorrowSchedule = null;
      this.state.schedule = tracksRemoved ? [] : generateDailySchedule(this.state.dayCount, false);
      this.trains.clearAll();
      this.rebuildAug12GhostSchedule();
      this.dogFedToday = false;
      this.dogEatingTimer = 0;
      this.dogKibbleAmount = 0;
      this.toiletUsedThisShift = false;
      this.poolUsedThisShift = false;
      this.eerieNoteWaiting = false;
      this.babaykaState = 'hidden';
      this.env.setDogFedVisual(false);
      this.env.setEerieNoteVisible(false);
      this.env.setBabaykaState('hidden');
      if (tracksRemoved) {
        this.state.homesteadTasks = generateHomesteadTasks(
          this.state.upgrades.banya >= 1,
          this.state.upgrades.coffee >= 1,
        );
      }
      this.refreshMonitorAndClock(true);
      saveGameProgress(this.state);
      const nextDateStr = formatAugustDate(this.state.dayCount, this.language);
      this.callbacks.onSleepTransition(
        this.location === 'sochi'
          ? this.language === 'en'
            ? `Good sunny morning in Sochi (${nextDateStr})! Time to hit the beach.`
            : `Доброе солнечное утро в Сочи (${nextDateStr})! Пора к морю.`
          : tracksRemoved
            ? this.language === 'en'
              ? `Peaceful morning on your private estate (${nextDateStr})!`
              : `Спокойное утро на собственном участке (${nextDateStr})!`
            : isStillWeekend
              ? this.language === 'en'
                ? `Good morning (${nextDateStr})! Still weekend — enjoy another day off.`
                : `Доброе утро (${nextDateStr})! Воскресенье, продолжаются выходные.`
              : this.language === 'en'
                ? `Weekend rest complete (${nextDateStr}). A new work week begins!`
                : `Выходные прошли отлично (${nextDateStr}). Начинается новая рабочая неделя!`,
      );
      this.pushHudSnapshot();
      return;
    }

    if (sleepInfo.mode === 'today' && sleepInfo.targetTrain) {
      const wakeSec = Math.max(this.state.timeSec + 10, sleepInfo.targetTrain.arrivalSec - 38);
      // Skip any unwarned surprise tram that fell inside the safe sleep window
      this.state.schedule.forEach((tr) => {
        if (tr.isSurprise && tr.status === 'scheduled' && tr.arrivalSec <= wakeSec + 20) {
          tr.status = 'passed';
        }
      });
      this.state.timeSec = wakeSec;
      this.prevHour = getInGameHour(wakeSec);
      this.refreshMonitorAndClock(true);
      saveGameProgress(this.state);
      this.callbacks.onSleepTransition(
        this.language === 'en'
          ? `You took a nap before the next train. Time: ${formatInGameTime(wakeSec)}.`
          : `Вы вздремнули до следующего поезда. На часах ${formatInGameTime(wakeSec)}.`,
      );
      this.pushHudSnapshot();
      return;
    }

    // sleepInfo.mode === 'tomorrow'
    const wasWeekend = this.state.dayCount % 7 >= 5;
    if (!wasWeekend && !tracksRemoved) {
      this.state.stats.daysWorked += 1;
      this.state.money += 1200;
      this.state.stats.totalEarned += 1200;
    }
    this.state.dayCount += 1;
    this.daysSinceRain += 1;
    const nextAugDay = getAugustDay(this.state.dayCount);
    this.env.setAugustDay(nextAugDay);
    this.applyWeatherForDay(nextAugDay);
    this.aug6FireworksStarted = false;
    this.gypsyStealTimer = 0.7;
    this.pennywiseLaughTimer = 0;
    if (nextAugDay === 8 && this.location === 'station') {
      this.notify(
        this.language === 'en'
          ? 'Look at the yard — our stray dog has returned!'
          : 'Смотрите во двор — наш пёс вернулся домой!',
        'success',
      );
    }
    const isNowWeekend = this.state.dayCount % 7 >= 5;
    const nextSched = tracksRemoved ? [] : this.getTomorrowSchedule();
    this.pendingTomorrowSchedule = null;
    this.state.schedule = nextSched;

    const wakeSec =
      this.location === 'sochi'
        ? 262.5
        : tracksRemoved || isNowWeekend
          ? 168.75
          : sleepInfo.targetTrain
            ? Math.max(10, sleepInfo.targetTrain.arrivalSec - 38)
            : 168.75;

    if (!isNowWeekend && !tracksRemoved) {
      this.state.schedule.forEach((tr) => {
        if (tr.isSurprise && tr.status === 'scheduled' && tr.arrivalSec <= wakeSec + 20) {
          tr.status = 'passed';
        }
      });
    }

    this.state.timeSec = wakeSec;
    this.prevHour = getInGameHour(wakeSec);
    this.trains.clearAll();
    this.rebuildAug12GhostSchedule();
    this.dogFedToday = false;
    this.dogEatingTimer = 0;
    this.dogKibbleAmount = 0;
    this.toiletUsedThisShift = false;
    this.poolUsedThisShift = false;
    this.eerieNoteWaiting = false;
    this.babaykaState = 'hidden';
    this.env.setDogFedVisual(false);
    this.env.setEerieNoteVisible(false);
    this.env.setBabaykaState('hidden');
    if (tracksRemoved) {
      this.state.homesteadTasks = generateHomesteadTasks(
        this.state.upgrades.banya >= 1,
        this.state.upgrades.coffee >= 1,
      );
    }
    this.refreshMonitorAndClock(true);
    saveGameProgress(this.state);
    const dayLabel = (this.language === 'en' ? WEEKDAY_NAMES_EN : WEEKDAY_NAMES)[this.state.dayCount % 7];
    const augDate = formatAugustDate(this.state.dayCount, this.language);
    this.callbacks.onSleepTransition(
      this.location === 'sochi'
        ? this.language === 'en'
          ? `Good sunny morning in Sochi (${augDate}, ${dayLabel})!`
          : `Доброе солнечное утро в Сочи (${augDate}, ${dayLabel})!`
        : tracksRemoved
          ? this.language === 'en'
            ? `Good morning, ${augDate} (${dayLabel})! Peaceful day on your estate.`
            : `Доброе утро, ${augDate} (${dayLabel})! Спокойный день на собственном участке.`
          : isNowWeekend
            ? this.language === 'en'
              ? `Shift complete (+1200 ₽)! ${augDate} — enjoy your weekend!`
              : `Смена завершена (+1200 ₽)! ${augDate}, наступили выходные — доброе утро!`
            : this.language === 'en'
              ? `Rested overnight (+1200 ₽). Good morning, ${augDate} (${dayLabel})!`
              : `Вы переночевали (смена +1200 ₽). Доброе утро, ${augDate} (${dayLabel})!`,
    );
    if (getAugustDay(this.state.dayCount) <= 15 && this.location === 'station') {
      this.notify(
        this.language === 'en'
          ? `${augDate} has begun — check the wall calendar next to the fridge.`
          : `Наступило ${augDate} — загляните в календарь у холодильника.`,
        'info',
      );
    }
    this.pushHudSnapshot();
  }

  public buyUpgrade(category: UpgradeCategory): boolean {
    if (category === 'window_tint') {
      if (this.state.upgrades.windows < 1) {
        this.notify(
          this.language === 'en'
            ? 'Install cabin windows before applying window tint!'
            : 'Сначала вставьте окна в будку, прежде чем клеить тонировку!',
          'warning',
        );
        return false;
      }
      const nextLevel = this.state.upgrades.window_tint >= 1 ? 0 : 1;
      this.audio.init();
      this.audio.playClick();
      this.state.upgrades.window_tint = nextLevel;
      this.cabin.rebuildDynamicProps(this.state.upgrades);
      this.applyStylizedToWorld(this.cabin.group);
      saveGameProgress(this.state);
      this.notify(
        nextLevel === 1
          ? this.language === 'en'
            ? 'Window tint applied!'
            : 'Тонировка окон установлена!'
          : this.language === 'en'
            ? 'Window tint removed.'
            : 'Тонировка окон снята.',
        'success',
      );
      this.pushHudSnapshot();
      return true;
    }

    if (
      (category === 'privatization' ||
        category === 'remove_railway' ||
        category === 'banya' ||
        category === 'toll_road') &&
      !this.state.privatizationUnlocked
    ) {
      return false;
    }
    if (
      (category === 'remove_railway' || category === 'banya' || category === 'toll_road') &&
      this.state.upgrades.privatization < 1
    ) {
      this.notify(
        this.language === 'en'
          ? 'Privatize the land plot first!'
          : 'Сначала оформите приватизацию участка!',
        'warning',
      );
      return false;
    }

    const def = getUpgradeDefinition(category);
    const current = this.state.upgrades[category];
    const nextTier = def.tiers[current + 1];
    if (!nextTier) return false;
    if (!this.cheats.infiniteMoney && this.state.money < nextTier.price) {
      this.notify(
        this.language === 'en' ? 'Not enough funds.' : 'Недостаточно средств на счету.',
        'warning',
      );
      return false;
    }

    this.audio.init();
    this.audio.playClick();
    if (!this.cheats.infiniteMoney) {
      this.state.money -= nextTier.price;
    }
    this.state.upgrades[category] = nextTier.level;
    this.cabin.rebuildDynamicProps(this.state.upgrades);
    this.cabin.setSniperPropVisible(
      this.state.upgrades.bird_rifle >= 1 && this.holdingWeapon !== 'sniper',
    );
    this.env.rebuildDogProps(this.state.upgrades);
    this.env.rebuildYardUpgrades(this.state.upgrades);
    this.banyaDoorOpen = false;
    this.banyaDoorAutoCloseTimer = 0;
    this.applyStylizedToWorld(this.cabin.group);
    this.applyStylizedToWorld(this.env.group);

    if (category === 'remove_railway') {
      this.trains.clearAll();
      this.state.schedule = [];
      this.monitorAlertText = null;
      this.gate.setDown(false);
      this.gate.group.visible = false;
      this.ensureHomesteadState();
      this.env.updateGardenPlotsVisuals(this.getGardenPlots());
      this.mushroomVisible = [true, false, true];
      this.mushroomVisible.forEach((v, i) => this.env.setMushroomVisible(i, v));
      this.nextOrderTimer = 10;
      this.refreshMonitorAndClock(true);
    }

    if (category === 'sochi_trip') {
      this.travelTo('sochi');
      return true;
    }

    saveGameProgress(this.state);
    const loc = getLocalizedUpgradeText(def, nextTier.level, this.language);
    this.notify(
      this.language === 'en' ? `Purchased: ${loc.name}!` : `Куплено: ${loc.name}!`,
      'success',
    );
    this.checkPrivatizationTrigger();
    this.pushHudSnapshot();
    return true;
  }

  public setLanguage(lang: Language): void {
    this.language = lang;
    this.sochi?.setLanguage(lang);
    this.refreshMonitorAndClock(true);
    this.pushHudSnapshot();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.keys = {};
      this.isDragging = false;
      this.audio.silenceContinuous();
      this.unlockPointer();
    } else {
      this.lastTickTime = performance.now();
      this.checkReputationConsequences();
      this.checkPrivatizationTrigger();
    }
  }

  public setPausePanorama(active: boolean): void {
    if (this.pausePanorama === active) return;
    this.pausePanorama = active;
    if (active) {
      this.applyPanoramaCamera();
    } else {
      const eyeY = this.isOnLounger
        ? 0.74
        : this.isSwimming
          ? 0.86
          : this.isSeated
            ? this.playerPos.y
            : this.location === 'cellar'
              ? 1.65
              : this.location === 'sochi'
                ? this.isInsideSochiHotel()
                  ? 1.68 + this.sochiHeightOffset
                  : 1.56
                : (this.playerPos.z > 8.3 ||
                      this.playerPos.z < 4.2 ||
                      this.playerPos.x > -4.6 ||
                      this.playerPos.x < -9.7
                      ? 1.56
                      : 1.68) + this.stationHeightOffset;
      this.camera.position.set(this.playerPos.x, eyeY, this.playerPos.z);
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    }
  }

  private applyPanoramaCamera(): void {
    if (this.location === 'cellar') {
      this.camera.position.set(0.35, 1.65, 1.48);
      this.camera.lookAt(0, 1.2, -3.5);
      return;
    }
    const centerX = this.location === 'sochi' ? -1.5 : -4.2;
    const centerY = this.location === 'sochi' ? 1.8 : 1.35;
    const centerZ = this.location === 'sochi' ? 4.5 : 3.2;
    const radius = this.location === 'sochi' ? 17.5 : 13.5;
    const camX = centerX + Math.cos(this.panoramaAngle) * radius;
    const camZ = centerZ + Math.sin(this.panoramaAngle) * radius;
    const camY = (this.location === 'sochi' ? 5.6 : 4.6) + Math.sin(this.panoramaAngle * 0.7) * 0.55;
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(centerX, centerY, centerZ);
  }

  public requestPointerLock(): void {
    if (this.paused || this.disposed) return;
    if (document.pointerLockElement === this.renderer.domElement) return;
    if (this.renderer.domElement.requestPointerLock) {
      try {
        const res = this.renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      } catch {
        // fallback drag-to-look active
      }
    }
  }

  public unlockPointer(): void {
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  public setVolume(v: number): void {
    this.audio.setVolume(v);
  }

  public setMouseSensitivity(s: number): void {
    this.mouseSensitivity = s;
  }

  public saveNow(): boolean {
    const ok = saveGameProgress(this.state);
    if (ok) {
      this.notify(this.language === 'en' ? 'Progress saved.' : 'Прогресс сохранён.', 'success');
    }
    return ok;
  }

  public resetWithState(newState: SaveState): void {
    this.trains.clearAll();
    this.state = newState;
    this.prevHour = getInGameHour(this.state.timeSec);
    this.gate.setDown(false);
    this.gate.group.visible = this.state.upgrades.remove_railway === 0;
    if (this.state.upgrades.remove_railway >= 1) {
      this.state.schedule = [];
    }
    this.monitorAlertText = null;
    this.fridgeOpen = false;
    this.exteriorDoorOpen = false;
    this.bathroomDoorOpen = false;
    this.banyaDoorOpen = false;
    this.trapdoorOpen = false;
    this.yardGateOpen = false;
    this.exteriorDoorAutoCloseTimer = 0;
    this.bathroomDoorAutoCloseTimer = 0;
    this.banyaDoorAutoCloseTimer = 0;
    this.yardGateAutoCloseTimer = 0;
    this.fridgeAutoCloseTimer = 0;
    this.flashlightOn = false;
    this.caveTremorTimer = 0;
    this.isSeated = false;
    this.holdingDogFood = false;
    this.holdingTomato = false;
    this.clearActiveTomatoes();
    this.dogFedToday = false;
    this.dogEatingTimer = 0;
    this.dogExcitedTimer = 0;
    this.dogKibbleAmount = 0;
    this.toiletCooldown = 0;
    this.toiletAnimTimer = 0;
    this.toiletUsedThisShift = false;
    this.coffeeState = 'idle';
    this.coffeeBrewTimer = 0;
    this.coffeeSprintTimer = 0;
    this.isSwimming = false;
    this.poolUsedThisShift = false;
    this.lastSwimSplashTime = 0;
    this.radioStation = 'off';
    this.postmanPhase = 'hidden';
    this.postmanWaiting = false;
    this.postmanReason = 'none';
    this.eerieNoteWaiting = false;
    this.babaykaState = 'hidden';
    this.babaykaScreamerTimer = 0;
    this.nightKnockRolledDay = -1;
    this.firedGameOver = false;
    this.pendingTomorrowSchedule = null;
    this.rainTimeLeft = 0;
    this.playerPos.set(-6.45, 1.68, 5.8);
    this.cabin.setFridgeOpen(false);
    this.cabin.setExteriorDoorOpen(false);
    this.cabin.setBathroomDoorOpen(false);
    this.cabin.setTrapdoorOpen(false);
    this.deskFanOn = false;
    this.cabinLightOn = true;
    this.cabin.setDeskFanOn(false);
    this.cabin.setCabinLightOn(true);
    this.cabin.setRadioStation('off');
    this.cabin.setCoffeeState('idle');
    this.audio.setRadioStation('off', false);
    this.env.setDogFedVisual(false);
    this.env.setPostmanState('hidden');
    this.env.setEerieNoteVisible(false);
    this.env.setBabaykaState('hidden');
    this.env.setYardGateOpen(false);
    this.env.setBanyaDoorOpen(false);
    if (this.state.upgrades.windows < 1) {
      this.state.upgrades.window_tint = 0;
    }
    this.cabin.rebuildDynamicProps(this.state.upgrades);
    this.env.rebuildDogProps(this.state.upgrades);
    this.env.rebuildYardUpgrades(this.state.upgrades);
    this.applyStylizedToWorld(this.cabin.group);
    this.applyStylizedToWorld(this.env.group);
    this.bbqCookTimer = 0;
    this.env.setBbqCooking(false);
    this.mushroomVisible = [true, false, true];
    this.shashlikOrder = { status: 'none', reward: 0, customerName: '' };
    this.nextOrderTimer = 14;
    this.cabin.setPhoneRinging(false);
    this.holdingWeapon = 'none';
    this.sniperScoped = false;
    this.pistolViewGroup.visible = false;
    this.pistolLeftViewGroup.visible = false;
    this.sniperViewGroup.visible = false;
    this.weaponRecoil = 0;
    this.weaponRecoilL = 0;
    this.weaponMuzzleTimer = 0;
    this.weaponMuzzleTimerL = 0;
    this.dualAutoFireTimer = 0;
    this.playerHp = 100;
    this.playerHitGraceTimer = 0;
    this.ninjaSlashSoundTimer = 0;
    this.cheats = {
      infiniteMoney: false,
      bearCompanion: false,
      zombieInvasion: false,
      superSprint: false,
      deathRace: false,
      deathRaceCount: 1,
    };
    this.preCheatMoney = newState.money;
    this.deathNinjas.forEach((n) => {
      n.hp = 100;
      n.rig.setActive(false);
    });
    this.env.setBearMode(false);
    this.env.setZombieInvasion(false);
    this.sochi.setZombieInvasion(false);
    this.ensureHomesteadState();
    if (this.state.upgrades.remove_railway >= 1) {
      this.env.updateGardenPlotsVisuals(this.getGardenPlots());
      this.mushroomVisible.forEach((v, i) => this.env.setMushroomVisible(i, v));
    }
    this.sochiHeightOffset = 0;
    this.stationHeightOffset = 0;
    this.resetSochiDoors();
    this.syncShellVisibilityFromState();
    this.ensureCellarState();
    if (this.state.currentLocation === 'sochi' && this.state.upgrades.sochi_trip >= 1) {
      this.applyLocationState('sochi', true);
    } else if (this.state.currentLocation === 'cellar') {
      this.applyLocationState('cellar', false);
    } else {
      this.applyLocationState('station', false);
    }
    const resetAugDay = getAugustDay(this.state.dayCount);
    this.applyWeatherForDay(resetAugDay);
    this.aug6FireworksStarted = false;
    this.gypsyStealTimer = 0.7;
    this.pennywiseLaughTimer = 0;
    this.lightningFlash = 0;
    const resetHr = getInGameHour(this.state.timeSec);
    this.updateSkyAndLighting(
      this.location === 'sochi' ? 11.5 : resetHr,
      this.location === 'sochi' ? false : resetHr < 6.0 || resetHr >= 18.0,
      this.location === 'station' && this.rainTimeLeft > 0,
    );
    this.env.setAugustDay(resetAugDay);
    this.rebuildAug12GhostSchedule();
    this.refreshMonitorAndClock(true);
    this.pushHudSnapshot();
  }

  private notify(text: string, tone: DispatcherMessage['tone']): void {
    this.callbacks.onMessage({
      id: `${Date.now()}-${Math.random()}`,
      text,
      tone,
      timestamp: Date.now(),
    });
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;

      const now = performance.now();
      const rawDt = (now - this.lastTickTime) / 1000;
      this.lastTickTime = now;
      const dt = Math.min(rawDt, 0.08);

      if (!this.paused) {
        this.stepSimulation(dt);
      } else if (this.pausePanorama) {
        this.panoramaAngle += dt * 0.11;
        this.applyPanoramaCamera();
      }

      this.camera.updateMatrixWorld();
      this.skyDome.updatePosition(this.camera.position.x, this.camera.position.z);
      this.skyDome.uniforms.uTime.value = this.elapsedReal;
      this.stylizedUniforms.uWaterTime.value = this.elapsedReal;
      _sunDirViewTmp.copy(_sunDirWorld).transformDirection(this.camera.matrixWorldInverse).normalize();
      this.stylizedUniforms.uSunDirView.value.copy(_sunDirViewTmp);

      const snapX = Math.round(this.playerPos.x * 2) * 0.5;
      const snapZ = Math.round(this.playerPos.z * 2) * 0.5;
      this.env.sunLight.target.position.set(snapX, 0, snapZ);
      this.env.sunLight.position.set(
        snapX + _sunOffset.x,
        _sunOffset.y,
        snapZ + _sunOffset.z,
      );
      this.env.sunLight.target.updateMatrixWorld();

      if (this.composer && !this.isSoftwareGl) {
        if (this.filmPass) {
          this.filmPass.uniforms.uTime.value = this.elapsedReal;
        }
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepSimulation(dt: number): void {
    if (this.firedGameOver) return;
    this.elapsedReal += dt;
    if (this.toiletCooldown > 0) this.toiletCooldown = Math.max(0, this.toiletCooldown - dt);
    if (this.toiletAnimTimer > 0) this.toiletAnimTimer = Math.max(0, this.toiletAnimTimer - dt);

    // 5-second auto-close for exterior, bathroom, banya doors & privatized plot gate
    if (this.exteriorDoorOpen && this.exteriorDoorAutoCloseTimer > 0) {
      this.exteriorDoorAutoCloseTimer -= dt;
      if (this.exteriorDoorAutoCloseTimer <= 0) {
        this.exteriorDoorAutoCloseTimer = 0;
        this.exteriorDoorOpen = false;
        this.cabin.setExteriorDoorOpen(false);
        this.audio.playClick();
      }
    }
    if (this.bathroomDoorOpen && this.bathroomDoorAutoCloseTimer > 0) {
      this.bathroomDoorAutoCloseTimer -= dt;
      if (this.bathroomDoorAutoCloseTimer <= 0) {
        this.bathroomDoorAutoCloseTimer = 0;
        this.bathroomDoorOpen = false;
        this.cabin.setBathroomDoorOpen(false);
        this.audio.playClick();
      }
    }
    if (this.banyaDoorOpen && this.banyaDoorAutoCloseTimer > 0) {
      this.banyaDoorAutoCloseTimer -= dt;
      if (this.banyaDoorAutoCloseTimer <= 0) {
        this.banyaDoorAutoCloseTimer = 0;
        this.banyaDoorOpen = false;
        if (
          this.location === 'station' &&
          this.playerPos.x >= -11.98 &&
          this.playerPos.x <= -11.42 &&
          this.playerPos.z >= 6.55 &&
          this.playerPos.z <= 7.65
        ) {
          this.playerPos.x = this.playerPos.x < -11.7 ? -11.98 : -11.42;
        }
        this.env.setBanyaDoorOpen(false);
        this.audio.playClick();
      }
    }
    if (
      this.state.upgrades.privatization >= 1 &&
      (this.postmanPhase === 'arriving' || this.postmanPhase === 'leaving')
    ) {
      if (!this.yardGateOpen) {
        this.yardGateOpen = true;
        this.env.setYardGateOpen(true);
      }
      this.yardGateAutoCloseTimer = 5.0;
    } else if (this.yardGateOpen && this.yardGateAutoCloseTimer > 0) {
      this.yardGateAutoCloseTimer -= dt;
      if (this.yardGateAutoCloseTimer <= 0) {
        this.yardGateAutoCloseTimer = 0;
        this.yardGateOpen = false;
        this.env.setYardGateOpen(false);
        this.audio.playClick();
      }
    }
    if (this.fridgeOpen && this.fridgeAutoCloseTimer > 0) {
      this.fridgeAutoCloseTimer -= dt;
      if (this.fridgeAutoCloseTimer <= 0) {
        this.fridgeAutoCloseTimer = 0;
        this.fridgeOpen = false;
        this.cabin.setFridgeOpen(false);
        this.audio.playClick();
        this.pushHudSnapshot();
      }
    }

    // Coffee 3s brew & 60s Shift sprint timer
    if (this.coffeeState === 'brewing') {
      this.coffeeBrewTimer -= dt;
      if (this.coffeeBrewTimer <= 0) {
        this.coffeeBrewTimer = 0;
        this.coffeeState = 'ready';
        this.cabin.setCoffeeState('ready');
        this.notify(
          this.language === 'en'
            ? 'Coffee is ready! Click the coffee maker to drink.'
            : 'Кофе готов! Нажмите на кофеварку, чтобы выпить.',
          'success',
        );
      }
    }
    if (this.coffeeSprintTimer > 0) {
      this.coffeeSprintTimer = Math.max(0, this.coffeeSprintTimer - dt);
    }

    if (this.dogExcitedTimer > 0) this.dogExcitedTimer = Math.max(0, this.dogExcitedTimer - dt);
    if (this.dogEatingTimer > 0) {
      this.dogEatingTimer = Math.max(0, this.dogEatingTimer - dt);
      // After walking over to the bowl (~0.85s), visibly eat down the kibble!
      if (this.dogEatingTimer < 8.15 && this.dogKibbleAmount > 0) {
        this.dogKibbleAmount = Math.max(0, this.dogKibbleAmount - dt / 8.0);
        this.env.setDogKibbleLevel(this.dogKibbleAmount);
      }
      if (this.dogEatingTimer === 0 && this.dogKibbleAmount > 0) {
        this.dogKibbleAmount = 0;
        this.env.setDogKibbleLevel(0);
      }
    }

    if (this.babaykaState === 'screaming') {
      this.babaykaScreamerTimer -= dt;
      if (this.babaykaScreamerTimer <= 0) {
        this.babaykaState = 'hidden';
        this.env.setBabaykaState('hidden');
      }
    }

    const tracksRemoved = this.state.upgrades.remove_railway >= 1;
    const isSochi = this.location === 'sochi';
    const isCellar = this.location === 'cellar';

    // 0a. Isolated Underground Cellar World Loop (no station/traffic/train overhead!)
    if (isCellar) {
      this.state.timeSec += dt;
      if (this.state.timeSec >= DAY_CYCLE_REAL_SECONDS) {
        this.state.timeSec -= DAY_CYCLE_REAL_SECONDS;
        this.state.dayCount += 1;
        this.state.schedule = tracksRemoved
          ? []
          : this.pendingTomorrowSchedule ?? generateDailySchedule(this.state.dayCount, false);
        this.pendingTomorrowSchedule = null;
        this.rebuildAug12GhostSchedule();
        this.ensureCellarState();
        this.env.setAugustDay(getAugustDay(this.state.dayCount));
        const completedWeekday = (this.state.dayCount - 1) % 7;
        if (!tracksRemoved && completedWeekday < 5) {
          this.state.stats.daysWorked += 1;
          this.state.money += 1200;
          this.state.stats.totalEarned += 1200;
        }
        if (this.state.dayCount % 7 === 0) this.state.nightKnocksThisWeek = 0;
        this.refreshMonitorAndClock(true);
        this.notify(
          this.language === 'en'
            ? `A new shift begins: ${formatAugustDate(this.state.dayCount, this.language)}.`
            : `Началась новая смена: ${formatAugustDate(this.state.dayCount, this.language)}.`,
          'info',
        );
      }
      if (this.caveTremorTimer > 0) {
        this.caveTremorTimer = Math.max(0, this.caveTremorTimer - dt);
      }
      const hourCellar = getInGameHour(this.state.timeSec);
      this.prevHour = hourCellar;
      this.updateSkyAndLighting(hourCellar, true, false, dt);
      this.updatePlayerMovement(dt, false);
      this.updateCrosshairRaycast();
      this.cellar.update(dt, this.elapsedReal);

      const caveAudio = this.audio.updateCaveAudio(
        true,
        this.elapsedReal,
        this.isCellarMoving,
        this.isCellarSprinting,
        dt,
      );
      if (caveAudio.caveInTriggered) {
        this.caveTremorTimer = 1.65;
        this.cellar.triggerCaveInDust();
      }
      this.audio.updateAmbient(this.elapsedReal, true, false, true, false, 0, 0, false, false, false);
      this.audio.updateRadioAttenuation(true);

      if (this.cheats.infiniteMoney) {
        this.state.money = 999_999_999;
      }
      if (this.elapsedReal - this.lastHudPush >= 0.2) {
        this.lastHudPush = this.elapsedReal;
        this.pushHudSnapshot();
      }
      if (this.elapsedReal - this.lastAutoSave >= 8.0) {
        this.lastAutoSave = this.elapsedReal;
        saveGameProgress(this.state);
      }
      return;
    }

    // 0b. Post-railway Homestead simulation (garden beds, BBQ sizzle, yard mushrooms, phone shashlik orders)
    if (tracksRemoved && !isSochi) {
      this.ensureHomesteadState();
      const plots = this.state.gardenPlots!;
      const isRainingNow = this.rainTimeLeft > 0;
      let gardenChanged = false;
      for (let i = 0; i < plots.length; i++) {
        const p = plots[i];
        if (p.stage === 'growing') {
          if (isRainingNow && !p.watered) {
            p.watered = true;
            gardenChanged = true;
          }
          if (p.watered) {
            p.progress = Math.min(1, p.progress + dt / 36);
            if (p.progress >= 1) {
              p.stage = 'ready';
              gardenChanged = true;
              this.audio.playHarvestChime();
              this.notify(
                this.language === 'en'
                  ? `Garden bed #${i + 1} is ready to harvest!`
                  : `Грядка №${i + 1} созрела — пора собирать урожай!`,
                'success',
              );
              this.refreshMonitorAndClock(true);
            }
          }
        }
      }
      this.gardenVisualSyncAccum += dt;
      if (gardenChanged || this.gardenVisualSyncAccum >= 1.2) {
        this.gardenVisualSyncAccum = 0;
        this.env.updateGardenPlotsVisuals(plots);
      }

      if (this.bbqCookTimer > 0) {
        this.bbqCookTimer -= dt;
        if (this.bbqCookTimer <= 0) {
          this.bbqCookTimer = 0;
          this.env.setBbqCooking(false);
          this.coffeeSprintTimer = Math.max(this.coffeeSprintTimer, 90);
          this.dogExcitedTimer = 8.0;
          this.audio.playDogBark();
          if (this.shashlikOrder.status === 'accepted') {
            this.shashlikOrder.status = 'ready';
            this.refreshMonitorAndClock(true);
            this.pushHudSnapshot();
            this.notify(
              this.language === 'en'
                ? `Hot shashlik ready for ${this.shashlikOrder.customerName}! Deliver it at the roadside stall (+${this.shashlikOrder.reward} ₽).`
                : `Шашлык для заказчика (${this.shashlikOrder.customerName}) готов! Отдайте у прилавка (+${this.shashlikOrder.reward} ₽).`,
              'success',
            );
          } else {
            this.notify(
              this.language === 'en'
                ? 'Shashlik is ready! Delicious aroma (+90s Shift sprint).'
                : 'Шашлык готов! Аромат на весь двор (+90 сек бега на Shift).',
              'success',
            );
          }
          this.completeHomesteadTask('cook_bbq');
        }
      }

      // Incoming phone shashlik orders (rings audibly ONCE; keeps silent shake animation until answered)
      if (this.shashlikOrder.status === 'none') {
        this.nextOrderTimer -= dt;
        if (this.nextOrderTimer <= 0) {
          const names = this.language === 'en' ? SHASHLIK_CUSTOMERS_EN : SHASHLIK_CUSTOMERS_RU;
          const customerName = names[Math.floor(Math.random() * names.length)];
          const reward = 2800 + Math.floor(Math.random() * 5) * 200;
          this.shashlikOrder = { status: 'ringing', reward, customerName };
          this.cabin.setPhoneRinging(true);
          this.audio.playPhoneRing();
          this.refreshMonitorAndClock(true);
          this.pushHudSnapshot();
          this.notify(
            this.language === 'en'
              ? `Desk phone is ringing! ${customerName} wants hot shashlik (+${reward} ₽).`
              : `Звонит телефон на столе! ${customerName} заказывает шашлык (+${reward} ₽).`,
            'warning',
          );
        }
      }

      this.mushroomSpawnTimer -= dt;
      if (this.mushroomSpawnTimer <= 0) {
        this.mushroomSpawnTimer = 18;
        const hiddenIdx = this.mushroomVisible.findIndex((v) => !v);
        if (hiddenIdx !== -1) {
          this.mushroomVisible[hiddenIdx] = true;
          this.env.setMushroomVisible(hiddenIdx, true);
        }
      }
    }

    // 1. Advance 10-minute 24h cycle
    this.state.timeSec += dt;
    if (this.state.timeSec >= DAY_CYCLE_REAL_SECONDS) {
      this.state.timeSec -= DAY_CYCLE_REAL_SECONDS;
      this.state.dayCount += 1;
      const newAugDayNum = getAugustDay(this.state.dayCount);
      this.env.setAugustDay(newAugDayNum);
      this.applyWeatherForDay(newAugDayNum);
      this.aug6FireworksStarted = false;
      this.gypsyStealTimer = 0.7;
      this.pennywiseLaughTimer = 0;
      this.refreshMonitorAndClock(true);
      if (this.state.dayCount % 7 === 0) {
        this.state.nightKnocksThisWeek = 0;
      }
      this.daysSinceRain += 1;
      this.dogFedToday = false;
      this.dogEatingTimer = 0;
      this.dogKibbleAmount = 0;
      this.toiletUsedThisShift = false;
      this.poolUsedThisShift = false;
      this.env.setDogFedVisual(false);

      const wasWeekend = (this.state.dayCount - 1) % 7 >= 5;
      if (!wasWeekend && !tracksRemoved) {
        this.state.stats.daysWorked += 1;
        this.state.money += 1200;
        this.state.stats.totalEarned += 1200;
        this.notify(
          this.language === 'en'
            ? 'Shift complete! Daily salary credited: +1200 ₽.'
            : 'Смена завершена! Начислен суточный оклад: +1200 ₽.',
          'success',
        );
      }
      this.state.schedule = tracksRemoved
        ? []
        : this.pendingTomorrowSchedule ?? generateDailySchedule(this.state.dayCount, false);
      this.pendingTomorrowSchedule = null;
      this.rebuildAug12GhostSchedule();
      const isNowWeekend = this.state.dayCount % 7 >= 5;
      const newAugDate = formatAugustDate(this.state.dayCount, this.language);
      const newWeekdayLabel = (this.language === 'en' ? WEEKDAY_NAMES_EN : WEEKDAY_NAMES)[
        this.state.dayCount % 7
      ];
      if (tracksRemoved) {
        this.state.homesteadTasks = generateHomesteadTasks(
          this.state.upgrades.banya >= 1,
          this.state.upgrades.coffee >= 1,
        );
        this.notify(
          this.language === 'en'
            ? `New day: ${newAugDate} (${newWeekdayLabel}). New homestead chores await!`
            : `Новый день: ${newAugDate} (${newWeekdayLabel}). Новые дела на участке!`,
          'info',
        );
      } else if (isNowWeekend) {
        this.notify(
          this.language === 'en'
            ? `${newAugDate} (weekend)! No shift today — rest and catch up on sleep.`
            : `Наступило ${newAugDate} (выходной)! Смены нет — можно отдохнуть и выспаться.`,
          'success',
        );
      } else {
        this.notify(
          this.language === 'en'
            ? `A new work day has begun: ${newAugDate} (${newWeekdayLabel}).`
            : `Начался новый рабочий день: ${newAugDate} (${newWeekdayLabel}).`,
          'info',
        );
      }
      if (newAugDayNum === 8 && this.location === 'station') {
        this.notify(
          this.language === 'en'
            ? 'Look out in the yard — our stray dog has returned home!'
            : 'Смотрите во двор — наш пёс вернулся домой!',
          'success',
        );
      }
      if (newAugDayNum <= 15 && this.location === 'station') {
        this.notify(
          this.language === 'en'
            ? `Check the wall calendar next to the fridge (${newAugDate}).`
            : `Посмотрите настенный календарь у холодильника (${newAugDate}).`,
          'info',
        );
      }
      saveGameProgress(this.state);
    }

    const activeAugDay = getAugustDay(this.state.dayCount);
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.6);
    }
    if (this.pennywiseLaughTimer > 0) {
      this.pennywiseLaughTimer -= dt;
      if (this.pennywiseLaughTimer <= 0) {
        this.pennywiseLaughTimer = 0;
        this.audio.playPennywiseLaugh();
        this.notify(this.language === 'en' ? 'Ha-ha-ha-ha-ha!..' : 'Ха-ха-ха-ха-ха!..', 'danger');
      }
    }

    // Rain & lightning: August 3 is continuous storm all day; later days use random weather!
    if (isSochi) {
      this.rainTimeLeft = 0;
    } else if (activeAugDay === 3) {
      this.dailyOvercast = true;
      this.rainTimeLeft = 99999;
      this.nextLightningTimer -= dt;
      if (this.nextLightningTimer <= 0) {
        this.nextLightningTimer = 6.5 + Math.random() * 8.5;
        this.lightningFlash = 1.0;
        this.env.triggerLightning();
        this.audio.playThunder(0.85 + Math.random() * 0.25);
      }
    } else if (this.rainTimeLeft > 0) {
      this.rainTimeLeft = Math.max(0, this.rainTimeLeft - dt);
      if (this.rainTimeLeft === 0) {
        this.notify(this.language === 'en' ? 'The rain has stopped.' : 'Дождь закончился.', 'info');
      }
    } else if (this.dailyOvercast && this.daysSinceRain >= 1 && Math.random() < dt * 0.018) {
      this.daysSinceRain = 0;
      this.rainTimeLeft = 60; // 1 real minute of rain
      this.notify(this.language === 'en' ? 'It started raining outside.' : 'На улице пошёл дождь.', 'info');
    }

    const hour = getInGameHour(this.state.timeSec);
    const isNight = isSochi ? false : hour < 6.0 || hour >= 18.0;
    const isWeekend = this.state.dayCount % 7 >= 5;
    const isRaining = !isSochi && this.rainTimeLeft > 0;
    const isOutside = isSochi ? !this.isInsideSochiHotel() : this.isOutsideCabin();

    // Aug 6 21:00 Village Day Fireworks -> Explosion
    if (
      !isSochi &&
      activeAugDay === 6 &&
      hour >= 21.0 &&
      !this.aug6FireworksStarted &&
      !this.env.isAug6Exploded()
    ) {
      this.aug6FireworksStarted = true;
      this.env.startAug6Fireworks();
      this.notify(
        this.language === 'en'
          ? '21:00 — Village Day celebratory fireworks have begun!'
          : '21:00 — в честь Дня деревни начался праздничный салют!',
        'success',
      );
    }

    if (!isSochi && this.prevHour < 18 && hour >= 18) {
      this.notify(
        this.language === 'en'
          ? 'Night has fallen. Crossing lights and lamps are on.'
          : 'Наступает ночь. Включены огни переезда и освещение.',
        'info',
      );
    } else if (!isSochi && this.prevHour < 6 && hour >= 6) {
      this.notify(
        activeAugDay === 3
          ? this.language === 'en'
            ? 'August 3: heavy thunderstorm and lightning all day long!'
            : '3 августа: целый день льёт грозовой дождь и сверкают молнии!'
          : !this.dailyOvercast
            ? this.language === 'en'
              ? 'Clear sunny dawn!'
              : 'Ясный солнечный рассвет!'
            : this.language === 'en'
              ? 'Dawn breaks! An overcast day begins.'
              : 'Рассвет! Начинается пасмурный день.',
        'info',
      );
      if (this.babaykaState === 'lurking') {
        this.babaykaState = 'hidden';
        this.env.setBabaykaState('hidden');
      }
    }
    this.prevHour = hour;

    // Night Door Knock Mystery (~2 times per week, only at station when inside cabin & safe)
    const knocksWeek = this.state.nightKnocksThisWeek ?? 0;
    const daysSinceLastKnock = this.state.dayCount - (this.state.lastNightKnockDay ?? -99);
    const isDeepNight = hour >= 21.0 || hour < 3.5;
    if (
      !isSochi &&
      isDeepNight &&
      !isOutside &&
      !this.exteriorDoorOpen &&
      this.postmanPhase === 'hidden' &&
      !this.eerieNoteWaiting &&
      this.babaykaState === 'hidden' &&
      !this.isTrainBusyOrImminent() &&
      knocksWeek < 2 &&
      this.nightKnockRolledDay !== this.state.dayCount &&
      (daysSinceLastKnock >= 2 || (this.state.dayCount % 7 >= 5 && daysSinceLastKnock >= 1))
    ) {
      if (Math.random() < dt * 0.025) {
        this.nightKnockRolledDay = this.state.dayCount;
        this.state.nightKnocksThisWeek = knocksWeek + 1;
        this.state.lastNightKnockDay = this.state.dayCount;
        this.audio.playDoorKnock(true);
        this.notify(
          this.language === 'en'
            ? 'Someone knocked heavily on the front door...'
            : 'Кто-то глухо постучал в входную дверь...',
          'warning',
        );
        if (Math.random() < 0.5) {
          this.eerieNoteWaiting = true;
          this.env.setEerieNoteVisible(true);
        } else {
          this.babaykaState = 'lurking';
          this.env.setBabaykaState('lurking');
        }
        saveGameProgress(this.state);
      }
    }

    // 2. Day/Night + Sunny/Overcast + Rain Sky & Lighting (Sochi is ALWAYS sunny noon!)
    const lightingHour = isSochi ? 11.5 + Math.sin(this.elapsedReal * 0.025) * 1.4 : hour;
    this.updateSkyAndLighting(lightingHour, isNight, isRaining, dt);

    // 3. Player First-Person Movement & Solid Collisions
    this.updatePlayerMovement(dt, isOutside);

    // 4. Arm's-Reach Raycasting
    this.updateCrosshairRaycast();

    // 5..9: Branch cleanly between Sochi Beach Resort vs Station Simulation
    if (isSochi) {
      for (let i = 0; i < this.sochiDoorOpen.length; i++) {
        if (this.sochiDoorOpen[i] && this.sochiDoorTimers[i] > 0) {
          this.sochiDoorTimers[i] -= dt;
          if (this.sochiDoorTimers[i] <= 0) {
            this.sochiDoorTimers[i] = 0;
            this.sochiDoorOpen[i] = false;
            this.sochi.setDoorOpen(i, false);
            this.audio.playClick();
          }
        }
      }
      this.sochi.update(dt, this.elapsedReal, 0, this.camera.position.x, this.camera.position.z);
      if (this.cheats.zombieInvasion) {
        this.sochiMoanTimer -= dt;
        if (this.sochiMoanTimer <= 0) {
          this.sochiMoanTimer = 2.8 + Math.random() * 2.5;
          this.audio.playZombieMoan(0.85);
        }
      }
      this.audio.silenceTraffic();
      this.audio.updateChurchChoirAudio(false, 0);
      const insideHotel = this.isInsideSochiHotel();
      this.audio.updateOceanAudio(true, this.elapsedReal, insideHotel);
      this.audio.updateSochiAudio(true, this.elapsedReal, insideHotel);
    } else {
      this.audio.updateOceanAudio(false, 0, false);
      this.audio.updateSochiAudio(false, 0, false);

      // 5. Schedule, 1-Game-Hour (25s) Notification & Echoing Female PA Loudspeaker!
      let isTrainExpectedSoon = false;
      if (this.monitorAlertTimer > 0) {
        this.monitorAlertTimer -= dt;
        if (this.monitorAlertTimer <= 0) {
          this.monitorAlertText = null;
        }
      }

      if (!tracksRemoved) {
        this.state.schedule.forEach((tr) => {
          if (tr.status === 'passed') return;
          const timeUntilArrival = tr.arrivalSec - this.state.timeSec;
          const spawnLead = 92 / tr.speed;

          if (timeUntilArrival <= 32 && timeUntilArrival >= -15) {
            isTrainExpectedSoon = true;
          }

          // 1 in-game hour = 25 real seconds!
          const warnLead = tr.isSurprise ? 16 : ONE_GAME_HOUR_REAL_SEC;
          if (!tr.warnedHour && timeUntilArrival <= warnLead && timeUntilArrival > spawnLead) {
            tr.warnedHour = true;
            const tCode = localizeTrainCode(tr.code, this.language);
            const tRoute = localizeTrainRoute(tr.routeName, this.language);
            const msg = tr.isSurprise
              ? this.language === 'en'
                ? `Attention! Unscheduled ${tRoute} is approaching the tracks!`
                : `Внимание! Внезапно по путям следует ${tRoute}!`
              : this.language === 'en'
                ? `In 1 hour: train ${tCode} ${tRoute} will pass through.`
                : `Через час будет проезжать поезд ${tCode} ${tRoute}`;
            this.monitorAlertText = msg;
            this.monitorAlertTimer = 22;
            this.audio.playMonitorNotice();
            this.notify(msg, tr.isSurprise ? 'warning' : 'info');
          }

          // Loudspeaker echoing female PA announcement ~17-20s before arrival (or at spawn)
          const paLead = Math.max(spawnLead + 2, 18);
          if (!tr.announcedPA && timeUntilArrival <= paLead) {
            tr.announcedPA = true;
            this.audio.playLoudspeakerAnnouncement(isOutside);
          }

          if (tr.status === 'scheduled' && timeUntilArrival <= spawnLead) {
            tr.status = 'approaching';
            this.trains.spawnTrain(tr);
            const tCode = localizeTrainCode(tr.code, this.language);
            const tRoute = localizeTrainRoute(tr.routeName, this.language);
            this.monitorAlertText =
              this.language === 'en'
                ? `Train ${tCode} ${tRoute} is approaching!`
                : `Поезд ${tCode} ${tRoute} приближается к переезду!`;
            this.monitorAlertTimer = 18;
          }
        });

        // 6. Update Barrier Gate & Console
        this.gate.update(
          dt,
          this.elapsedReal,
          this.env.crossingBulbMatA,
          this.env.crossingBulbMatB,
        );
        this.cabin.updateBarrierConsole(this.gate.isDownTarget, this.gate.progress);
      }

      this.cabin.updateAnimations(dt, this.playerPos);
      const envResult = this.env.updateWeatherAndDog(
        dt,
        this.elapsedReal,
        this.lastNightFactor,
        isRaining,
        this.dogExcitedTimer > 0,
        this.dogEatingTimer > 0,
        this.dogFedToday,
        this.playerPos.x,
        this.playerPos.z,
      );
      if (envResult.postmanArrivedAtDoor && this.postmanPhase === 'arriving') {
        this.postmanPhase = 'waiting';
        this.postmanWaiting = true;
        this.audio.playDoorKnock(false);
        this.notify(
          this.language === 'en'
            ? 'The postman knocked on the door — take the letter!'
            : 'Почтальон подошёл и постучал в дверь — заберите письмо!',
          'warning',
        );
        this.pushHudSnapshot();
      }
      if (envResult.postmanFinishedLeaving && this.postmanPhase === 'leaving') {
        this.postmanPhase = 'hidden';
        this.postmanReason = 'none';
        this.checkPrivatizationTrigger();
      }
      if (envResult.zombieDoorKnock) {
        this.audio.playDoorKnock(false);
      }
      if (envResult.zombieMoanDist !== null) {
        this.audio.playZombieMoan(envResult.zombieMoanDist);
      }
      if (envResult.pennywiseScreamerTriggered) {
        this.audio.playScreamer();
        this.callbacks.onScreamerFlash('pennywise');
        this.pitch = THREE.MathUtils.clamp(this.pitch + 0.09, -1.15, 1.15);
        this.pennywiseLaughTimer = 0.62;
      }
      if (envResult.fireworkPop) {
        this.audio.playFireworkPop();
        this.lightningFlash = Math.max(this.lightningFlash, 0.35);
      }
      if (envResult.villageExploded) {
        this.audio.playVillageExplosion();
        this.lightningFlash = 0.9;
        this.notify(
          this.language === 'en'
            ? 'Whoa! The fireworks blew up the village — all cottages exploded and are smoking!'
            : 'Ой! Салют подорвал деревню — все дома взорвались и дымятся!',
          'danger',
        );
      }
      if (activeAugDay === 7 && envResult.nearestPesterDist !== null && envResult.nearestPesterDist < 3.4) {
        this.gypsyStealTimer += dt;
        if (this.gypsyStealTimer >= 1.0) {
          this.gypsyStealTimer -= 1.0;
          if (!this.cheats.infiniteMoney) {
            this.state.money = Math.max(0, this.state.money - 50);
          }
          this.audio.playGypsySteal();
          this.notify('-50 ₽', 'danger');
          this.pushHudSnapshot();
        }
      } else {
        this.gypsyStealTimer = 0.7;
      }

      if (envResult.gooseHonkProx !== null) {
        this.audio.playGooseHonk(envResult.gooseHonkProx);
      }
      if (envResult.babkaGruntProx !== null) {
        this.audio.playBabkaGrunt(envResult.babkaGruntProx);
      }
      if (envResult.cowMooTrigger) {
        this.audio.playCowMoo();
      }
      this.audio.updateChurchChoirAudio(activeAugDay === 10, envResult.churchChoirProx);

      if (activeAugDay === 11 && isNight) {
        this.wolfHowlTimer -= dt;
        if (this.wolfHowlTimer <= 0) {
          this.wolfHowlTimer = 7.5 + Math.random() * 8.5;
          this.audio.playWolfHowl();
        }
      }

      // Aug 12 Spectral Ghost Trains pass strictly between scheduled trains (and even if railway removed!)
      if (activeAugDay === 12) {
        for (let gi = 0; gi < this.ghostSchedule.length; gi++) {
          const gtr = this.ghostSchedule[gi];
          if (gtr.status === 'scheduled') {
            const spawnLead = 92 / gtr.speed;
            if (gtr.arrivalSec - this.state.timeSec <= spawnLead) {
              gtr.status = 'approaching';
              this.trains.spawnTrain(gtr);
            }
          }
        }
      }

      // 7. Update Trains + Barrier Automation
      let trainProx = 0;
      let trainSpd = 0;
      let trainHeavy = false;
      let trainNear = false;
      let trainBlockingCrossing = false;

      if (!tracksRemoved || activeAugDay === 12) {
        const trainResult = this.trains.update(
          dt,
          isNight,
          tracksRemoved ? 0 : this.gate.progress,
        );
        if (trainResult.ghostHornTrigger) {
          this.audio.playGhostTrainWail();
        }

        if (!tracksRemoved) {
          if (trainResult.isNearCrossing) isTrainExpectedSoon = true;
          trainBlockingCrossing = trainResult.isBlockingCrossing;
          if (trainResult.hornTriggerKind) {
            this.audio.playTrainHorn(trainResult.hornTriggerKind);
          }

          trainProx = trainResult.proximity;
          trainSpd = trainResult.speed;
          trainHeavy = trainResult.activeTrain?.descriptor.kind === 'freight';
          trainNear = trainResult.isNearCrossing;

          if (this.state.upgrades.barrier_auto >= 2 && !this.gate.isDownTarget) {
            const imminent =
              trainResult.isNearCrossing ||
              this.state.schedule.some(
                (tr) =>
                  tr.status === 'approaching' ||
                  tr.status === 'passing' ||
                  (tr.status === 'scheduled' && tr.arrivalSec - this.state.timeSec <= 18 && tr.arrivalSec - this.state.timeSec > -5),
              );
            if (imminent) {
              this.gate.setDown(true);
              this.audio.playBarrierMove(true);
              this.notify(
                this.language === 'en'
                  ? 'Automation lowered the barrier for an approaching train.'
                  : 'Автоматика опустила шлагбаум перед приближающимся поездом.',
                'info',
              );
            }
          }

          if (trainResult.crossedUnprotected) {
            const tr = trainResult.crossedUnprotected;
            this.state.stats.trainsHandled += 1;
            this.state.stats.missedClosures += 1;
            const fine = 450;
            this.state.money = Math.max(0, this.state.money - fine);
            this.state.reputation = Math.max(0, this.state.reputation - 18);
            this.audio.playCarHorn(false);
            this.notify(
              this.language === 'en'
                ? `EMERGENCY! Barrier left open before ${localizeTrainCode(tr.code, this.language)}! Fine: -${fine} ₽, rep. -18%.`
                : `АВАРИЙНАЯ СИТУАЦИЯ! Вы не опустили шлагбаум перед ${tr.code}! Штраф: -${fine} ₽, репутация -18%.`,
              'danger',
            );
            this.checkReputationConsequences();
            saveGameProgress(this.state);
          }

          if (trainResult.completedSafe) {
            const tr = trainResult.completedSafe;
            this.state.stats.trainsHandled += 1;
            this.state.stats.perfectCrossings += 1;
            const pay =
              tr.kind === 'freight'
                ? 1400
                : tr.kind === 'express'
                  ? 1100
                  : tr.kind === 'tram'
                    ? 1040
                    : 900;
            this.state.money += pay;
            this.state.stats.totalEarned += pay;
            this.state.reputation = Math.min(100, this.state.reputation + 4);
            this.checkReputationConsequences();
            this.notify(
              this.language === 'en'
                ? `Train ${localizeTrainCode(tr.code, this.language)} cleared safely! Shift bonus: +${pay} ₽.`
                : `Состав ${tr.code} благополучно прошёл! Премия за смену: +${pay} ₽.`,
              'success',
            );
            saveGameProgress(this.state);
          }

          if (
            (trainResult.completedSafe || trainResult.crossedUnprotected) &&
            this.state.upgrades.barrier_auto >= 1 &&
            this.gate.isDownTarget &&
            !this.isTrainBusyOrImminent()
          ) {
            this.gate.setDown(false);
            this.audio.playBarrierMove(false);
            this.notify(
              this.language === 'en'
                ? 'Automation raised the barrier after the train passed.'
                : 'Автоматика подняла шлагбаум после прохода состава.',
              'info',
            );
          }
        }
      }

      // 8. Road Traffic & Toll Revenue
      const trafficResult = this.traffic.update(
        dt,
        this.elapsedReal,
        isNight,
        tracksRemoved ? 0 : this.gate.progress,
        isTrainExpectedSoon,
        isWeekend,
        this.state.upgrades.toll_road >= 1,
        this.playerPos.z,
        trainBlockingCrossing,
        this.playerPos.x,
        this.playerPos.z,
      );
      this.lastAngryCount = tracksRemoved ? 0 : trafficResult.angryDriversCount;

      if (trafficResult.hitPlayerEvent) {
        if (trafficResult.hitPlayerEvent.nudgeZ !== 0) {
          this.playerPos.z = THREE.MathUtils.clamp(
            this.playerPos.z + trafficResult.hitPlayerEvent.nudgeZ,
            -45.0,
            45.0,
          );
        }
        if (trafficResult.hitPlayerEvent.shouldSwear) {
          this.audio.playDriverSwearing(trafficResult.hitPlayerEvent.isMotorcycle);
          this.notify(
            trafficResult.hitPlayerEvent.isMotorcycle
              ? this.language === 'en'
                ? 'Biker: "#@$%! Watch where you walk, #@$!"'
                : 'Мотоциклист: «#@$%! Совсем ослеп под колёса лезть?!»'
              : this.language === 'en'
                ? 'Driver: "#@$%! Get off the road, #@$!"'
                : 'Водитель: «#@$%! Куда под колёса прёшь, #@$!»',
            'warning',
          );
        }
      }

      if (trafficResult.tollCollectedCount > 0) {
        const tollIncome = trafficResult.tollCollectedCount * 600;
        this.state.money += tollIncome;
        this.state.stats.totalEarned += tollIncome;
      }

      // 8b. Update thrown tomatoes & traffic splat collisions
      for (let i = this.activeTomatoes.length - 1; i >= 0; i--) {
        const tProj = this.activeTomatoes[i];
        tProj.life -= dt;
        tProj.vel.y -= 11.5 * dt;
        tProj.pos.addScaledVector(tProj.vel, dt);
        tProj.mesh.position.copy(tProj.pos);
        tProj.mesh.rotation.x += dt * 7.5;
        tProj.mesh.rotation.z += dt * 5.0;

        const hit = this.traffic.checkProjectileHit(tProj.pos.x, tProj.pos.y, tProj.pos.z, 0.34);
        if (hit) {
          this.scene.remove(tProj.mesh);
          this.activeTomatoes.splice(i, 1);
          this.audio.playTomatoSplat();
          this.audio.playDriverSwearing(hit.isMotorcycle);
          this.state.reputation = Math.max(0, this.state.reputation - 1);
          this.checkReputationConsequences();
          saveGameProgress(this.state);
          this.notify(
            hit.isMotorcycle
              ? this.language === 'en'
                ? 'Biker: "#@$%! Watch where you throw, #@$!" (-1% rep.)'
                : 'Мотоциклист: «#@$%! Совсем очумел, #@$!» (-1% репутации)'
              : this.language === 'en'
                ? 'Driver: "#@$%! My windshield, #@$!" (-1% rep.)'
                : 'Водитель: «#@$%! Лобовое испачкал, #@$!» (-1% репутации)',
            'danger',
          );
          this.pushHudSnapshot();
        } else if (tProj.pos.y <= 0.08 || tProj.life <= 0) {
          this.scene.remove(tProj.mesh);
          this.activeTomatoes.splice(i, 1);
          this.audio.playTomatoSplat();
        }
      }

      if (trafficResult.honkEvent && !tracksRemoved) {
        this.audio.playCarHorn(trafficResult.honkEvent.isMotorcycle);
      }

      if (!tracksRemoved && trafficResult.angryDriversCount > 0 && !isTrainExpectedSoon) {
        this.falseClosurePenaltyTimer += dt;
        if (this.falseClosurePenaltyTimer >= 7.5) {
          this.falseClosurePenaltyTimer = 0;
          this.state.stats.falseClosures += 1;
          this.state.reputation = Math.max(0, this.state.reputation - 2);
          this.state.money = Math.max(0, this.state.money - 25);
          this.checkReputationConsequences();
        }
      } else {
        this.falseClosurePenaltyTimer = 0;
      }

      // 9. Realistic Audio Ambient (including heavy freight screech, rain, traffic engines & desk radio!)
      this.audio.updateAmbient(
        this.elapsedReal,
        isNight,
        this.state.upgrades.windows === 0,
        isOutside,
        isRaining,
        trainProx,
        trainSpd,
        trainHeavy,
        !tracksRemoved && (this.gate.isDownTarget || this.gate.progress > 0.1),
        trainNear,
      );
      this.audio.updateTrafficAudio(
        trafficResult.nearestCarProx,
        trafficResult.nearestCarHeavy,
        trafficResult.nearestMotoProx,
        trafficResult.nearestMotoApproaching,
        isOutside,
        this.state.upgrades.windows === 0,
      );
      this.audio.updateRadioAttenuation(isOutside);
    }

    if (this.cheats.infiniteMoney) {
      this.state.money = 999_999_999;
    }

    // 9a. Race Against Death: Giant Minimalist Black Samurai Squad Chase & Dual Pistols Auto-Fire
    if (this.playerHitGraceTimer > 0) {
      this.playerHitGraceTimer = Math.max(0, this.playerHitGraceTimer - dt);
    }
    if (this.ninjaSlashSoundTimer > 0) {
      this.ninjaSlashSoundTimer = Math.max(0, this.ninjaSlashSoundTimer - dt);
    }

    if (this.cheats.deathRace) {
      if (this.holdingWeapon !== 'dual_pistols') {
        this.equipWeapon('dual_pistols');
      }
      if (this.isDragging && this.pointerLocked && this.holdingWeapon === 'dual_pistols' && !this.isSwimming) {
        this.dualAutoFireTimer -= dt;
        if (this.dualAutoFireTimer <= 0) {
          this.fireHeldWeapon();
          this.dualAutoFireTimer = 0.16;
        }
      } else {
        this.dualAutoFireTimer = Math.max(0, this.dualAutoFireTimer - dt);
      }

      const ninjaObstacles = this.buildNinjaObstacles(isSochi);
      const ninjaBounds = isSochi
        ? { minX: -23.0, maxX: 23.0, minZ: 1.4, maxZ: 28.5 }
        : { minX: -50.0, maxX: 50.0, minZ: -36.0, maxZ: 36.0 };
      const baseSprintSpeed = isSochi ? 5.2 : 4.7;
      const targetGroundY = isSochi ? this.sochiHeightOffset : this.stationHeightOffset;

      let anySlashStarted = false;
      let hitDamage = 0;

      for (let i = 0; i < this.deathNinjas.length; i++) {
        const entry = this.deathNinjas[i];
        const res = entry.rig.update(
          dt,
          this.elapsedReal,
          this.playerPos.x,
          targetGroundY,
          this.playerPos.z,
          entry.rig.active ? baseSprintSpeed : 0,
          entry.rig.active ? ninjaObstacles : [],
          ninjaBounds,
        );
        if (entry.rig.active) {
          if (res.slashStarted) anySlashStarted = true;
          if (res.playerHit && res.damageDealt > hitDamage) {
            hitDamage = res.damageDealt;
          }
        }
      }

      // Soft separation between active samurais so packs fan out instead of stacking
      for (let i = 0; i < this.deathNinjas.length; i++) {
        const a = this.deathNinjas[i].rig;
        if (!a.active) continue;
        for (let j = i + 1; j < this.deathNinjas.length; j++) {
          const b = this.deathNinjas[j].rig;
          if (!b.active) continue;
          const dx = a.group.position.x - b.group.position.x;
          const dz = a.group.position.z - b.group.position.z;
          const dSq = dx * dx + dz * dz;
          const minSep = Math.max(0.55, 1.55 * 0.5 * (a.getScale() + b.getScale()));
          if (dSq < minSep * minSep && dSq > 1e-5) {
            const d = Math.sqrt(dSq);
            const push = (minSep - d) * 0.5;
            const nx = (dx / d) * push;
            const nz = (dz / d) * push;
            a.group.position.x = THREE.MathUtils.clamp(a.group.position.x + nx, ninjaBounds.minX, ninjaBounds.maxX);
            a.group.position.z = THREE.MathUtils.clamp(a.group.position.z + nz, ninjaBounds.minZ, ninjaBounds.maxZ);
            b.group.position.x = THREE.MathUtils.clamp(b.group.position.x - nx, ninjaBounds.minX, ninjaBounds.maxX);
            b.group.position.z = THREE.MathUtils.clamp(b.group.position.z - nz, ninjaBounds.minZ, ninjaBounds.maxZ);
          }
        }
      }

      if (anySlashStarted && this.ninjaSlashSoundTimer <= 0) {
        this.audio.playKatanaSlash();
        this.ninjaSlashSoundTimer = 0.14;
      }
      if (hitDamage > 0 && this.playerHitGraceTimer <= 0 && this.playerHp > 0) {
        this.playerHitGraceTimer = 0.28;
        this.playerHp = Math.max(0, this.playerHp - hitDamage);
        this.audio.playPlayerHit();
        this.callbacks.onScreamerFlash('babayka');
        this.pitch = THREE.MathUtils.clamp(this.pitch + 0.06, -1.15, 1.15);
        this.pushHudSnapshot();
        if (this.playerHp <= 0) {
          this.notify(
            this.language === 'en'
              ? 'The samurais caught and sliced you down! Race Against Death turned off.'
              : 'Самураи догнали и разрубили вас! Чит «На перегонки со смертью» выключен.',
            'danger',
          );
          this.setCheats({ deathRace: false });
        }
      }
    } else {
      for (let i = 0; i < this.deathNinjas.length; i++) {
        this.deathNinjas[i].rig.update(
          dt,
          this.elapsedReal,
          this.playerPos.x,
          0,
          this.playerPos.z,
          0,
          [],
          { minX: -50, maxX: 50, minZ: -36, maxZ: 36 },
        );
      }
    }

    // 9b. First-person Weapon Viewmodel Recoil, Scope Zoom & Walk Bob
    const targetFov = this.sniperScoped && this.holdingWeapon === 'sniper' ? 22 : 68;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, dt);
      this.camera.updateProjectionMatrix();
    }
    const showRightPistol =
      this.holdingWeapon === 'pistol' || this.holdingWeapon === 'dual_pistols';
    const showLeftPistol = this.holdingWeapon === 'dual_pistols';
    this.pistolViewGroup.visible = showRightPistol;
    this.pistolLeftViewGroup.visible = showLeftPistol;
    this.sniperViewGroup.visible = this.holdingWeapon === 'sniper' && !this.sniperScoped;
    if (this.weaponRecoil > 0) {
      this.weaponRecoil = Math.max(0, this.weaponRecoil - dt * 6.4);
    }
    if (this.weaponRecoilL > 0) {
      this.weaponRecoilL = Math.max(0, this.weaponRecoilL - dt * 6.4);
    }
    if (this.weaponMuzzleTimer > 0) {
      this.weaponMuzzleTimer = Math.max(0, this.weaponMuzzleTimer - dt);
      this.weaponMuzzleFlash.visible =
        this.weaponMuzzleTimer > 0 && this.holdingWeapon !== 'none' && !this.sniperScoped;
    } else {
      this.weaponMuzzleFlash.visible = false;
    }
    if (this.weaponMuzzleTimerL > 0) {
      this.weaponMuzzleTimerL = Math.max(0, this.weaponMuzzleTimerL - dt);
      this.weaponMuzzleFlashL.visible =
        this.weaponMuzzleTimerL > 0 && this.holdingWeapon === 'dual_pistols';
    } else {
      this.weaponMuzzleFlashL.visible = false;
    }

    if (this.holdingWeapon === 'sniper') {
      this.weaponMuzzleFlash.position.set(0.27, -0.214, -1.21);
      this.weaponMuzzleFlash.scale.setScalar(1.35);
    } else {
      this.weaponMuzzleFlash.position.set(0.236, -0.194, -0.625);
      this.weaponMuzzleFlash.scale.setScalar(1.0);
    }
    this.weaponMuzzleFlashL.position.set(-0.236, -0.194, -0.625);

    const movingKeys =
      (this.keys['KeyW'] || this.keys['KeyS'] || this.keys['KeyA'] || this.keys['KeyD']) &&
      !this.isSeated &&
      !this.isOnLounger &&
      !this.isSwimming;
    this.weaponWalkBlend = THREE.MathUtils.damp(this.weaponWalkBlend, movingKeys ? 1 : 0, 10, dt);

    const idleBreathY = Math.sin(this.elapsedReal * 1.9) * 0.0024;
    const idleBreathX = Math.cos(this.elapsedReal * 0.95) * 0.0014;
    const swayX = Math.sin(this.bobTimer * 0.5) * 0.0115 * this.weaponWalkBlend + idleBreathX;
    const swayY = -Math.abs(Math.cos(this.bobTimer * 0.5)) * 0.0105 * this.weaponWalkBlend + idleBreathY;
    const swayRoll = Math.sin(this.bobTimer * 0.5) * 0.026 * this.weaponWalkBlend;
    const swayPitch = Math.cos(this.bobTimer) * 0.012 * this.weaponWalkBlend;

    // Slide blowback + snappy muzzle flip recoil
    this.pistolRightSlide.position.z = this.weaponRecoil * 0.046;
    this.pistolLeftSlide.position.z = this.weaponRecoilL * 0.046;

    this.pistolViewGroup.position.set(
      0.24 + swayX,
      -0.22 + swayY,
      -0.44 + this.weaponRecoil * 0.068,
    );
    this.pistolViewGroup.rotation.set(
      this.weaponRecoil * 0.28 + swayPitch,
      -0.028,
      -this.weaponRecoil * 0.065 + swayRoll,
    );

    this.pistolLeftViewGroup.position.set(
      -0.24 + swayX * 0.85,
      -0.22 + swayY,
      -0.44 + this.weaponRecoilL * 0.068,
    );
    this.pistolLeftViewGroup.rotation.set(
      this.weaponRecoilL * 0.28 + swayPitch,
      0.028,
      this.weaponRecoilL * 0.065 + swayRoll,
    );

    const sniperKick = this.holdingWeapon === 'sniper' ? this.weaponRecoil : 0;
    this.weaponRigGroup.position.set(
      swayX * 0.45,
      swayY * 0.45,
      sniperKick * 0.055,
    );
    this.weaponRigGroup.rotation.x = sniperKick * 0.14;

    // 10. Refresh Clock & Monitor
    this.refreshMonitorAndClock(false);

    // 11. Periodic HUD sync & auto-save
    if (this.elapsedReal - this.lastHudPush >= 0.2) {
      this.lastHudPush = this.elapsedReal;
      this.pushHudSnapshot();
    }
    if (this.elapsedReal - this.lastAutoSave >= 8.0) {
      this.lastAutoSave = this.elapsedReal;
      saveGameProgress(this.state);
    }
  }

  private applyWeatherForDay(augDay: number): void {
    if (augDay <= 2) {
      this.dailyOvercast = false;
      this.rainTimeLeft = 0;
    } else if (augDay === 3) {
      this.dailyOvercast = true;
      this.rainTimeLeft = 99999;
      this.nextLightningTimer = 4.5 + Math.random() * 4.0;
    } else {
      // Starting Day 4+: randomized sunny vs overcast/rainy weather each day!
      this.dailyOvercast = Math.random() < 0.5;
      this.rainTimeLeft = this.dailyOvercast && Math.random() < 0.38 ? 55 : 0;
    }
  }

  private isSunnyDay(isRaining: boolean): boolean {
    if (this.location === 'sochi') return true;
    return !this.dailyOvercast && !isRaining;
  }

  private isInsideBanya(): boolean {
    return (
      this.location === 'station' &&
      this.state.upgrades.banya >= 1 &&
      this.playerPos.x >= -13.95 &&
      this.playerPos.x <= -11.68 &&
      this.playerPos.z >= 5.56 &&
      this.playerPos.z <= 8.04
    );
  }

  private updateSkyAndLighting(hour: number, isNight: boolean, isRaining: boolean, dt = 0): void {
    if (this.location === 'cellar') {
      this.skyDome.mesh.visible = false;
      (this.scene.background as THREE.Color).setHex(0x040507);
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.setHex(0x050608);
        this.scene.fog.density = this.flashlightOn ? 0.03 : 0.065;
      }
      this.env.sunLight.intensity = 0;
      this.env.hemiLight.color.setHex(0x364254);
      this.env.hemiLight.groundColor.setHex(0x211b15);
      this.env.hemiLight.intensity = 0.095;
      this.env.ambientLight.intensity = 0.065;
      this.scene.environmentIntensity = 0.075;
      this.stylizedUniforms.uRimStrength.value = 0.04;
      this.stylizedUniforms.uBounceStrength.value = 0.06;
      this.env.streetLampLight.intensity = 0;
      if (this.bloomPass) {
        this.bloomPass.strength = 0.26;
      }
      if (this.flashlight && this.flashlightFill) {
        this.flashlight.intensity = this.flashlightOn ? 34 : 0;
        this.flashlightFill.intensity = this.flashlightOn ? 2.4 : 0;
      }
      return;
    }

    this.skyDome.mesh.visible = true;
    if (this.flashlight && this.flashlightFill) {
      this.flashlight.intensity = 0;
      this.flashlightFill.intensity = 0;
    }

    let nightFactor = 0;
    let duskFactor = 0;

    if (hour >= 18.5 || hour < 5.5) {
      nightFactor = 1;
    } else if (hour >= 16.5 && hour < 18.5) {
      const t = (hour - 16.5) / 2.0;
      duskFactor = Math.sin(t * Math.PI);
      nightFactor = t * t;
    } else if (hour >= 5.5 && hour < 7.5) {
      const t = (hour - 5.5) / 2.0;
      duskFactor = Math.sin(t * Math.PI);
      nightFactor = (1 - t) * (1 - t);
    }
    this.lastNightFactor = nightFactor;

    const activeAugDay = getAugustDay(this.state.dayCount);
    const sunny = this.isSunnyDay(isRaining);
    const topBase = sunny ? _skyTopSunny : _skyTopOvercast;
    const midBase = sunny ? _skyMidSunny : _skyMidOvercast;
    const fogBase = sunny ? _fogSunny : _fogOvercast;

    _skyTopCurrent.copy(topBase).lerp(_skyTopNight, nightFactor).lerp(_skyTopDusk, duskFactor * 0.72);
    _skyMidCurrent.copy(midBase).lerp(_skyMidNight, nightFactor).lerp(_skyMidDusk, duskFactor * 0.76);
    _fogCurrent.copy(fogBase).lerp(_fogNight, nightFactor).lerp(_fogDusk, duskFactor * 0.78);

    if (isRaining) {
      _skyTopCurrent.lerp(_skyTopRain, 0.58);
      _skyMidCurrent.lerp(_skyMidRain, 0.58);
      _fogCurrent.lerp(_fogRain, 0.58);
    }

    if (this.location === 'station' && activeAugDay === 13) {
      const emeraldStrength = isNight ? 0.35 : 0.74;
      _skyTopCurrent.lerp(_skyTopEmerald, emeraldStrength);
      _skyMidCurrent.lerp(_skyMidEmerald, emeraldStrength);
      _fogCurrent.lerp(_fogEmerald, emeraldStrength);
    }

    const flashBoost = this.location === 'station' ? this.lightningFlash : 0;
    if (flashBoost > 0.01) {
      _fogCurrent.lerp(_sunColorDay, Math.min(0.45, flashBoost * 0.42));
    }

    const inBanya = this.isInsideBanya();
    const targetBanyaFog = inBanya ? 1 : 0;
    if (dt > 0) {
      this.banyaFogMix += (targetBanyaFog - this.banyaFogMix) * Math.min(1, dt * 6.5);
    } else {
      this.banyaFogMix = targetBanyaFog;
    }

    if (this.banyaFogMix > 0.005) {
      _fogCurrent.lerp(nightFactor > 0.5 ? _fogBanyaSteamNight : _fogBanyaSteam, this.banyaFogMix * 0.92);
    }

    (this.scene.background as THREE.Color).copy(_fogCurrent);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_fogCurrent);
      const baseDensity = isRaining
        ? 0.0135
        : this.location === 'sochi'
          ? 0.0042
          : sunny
            ? 0.0054
            : 0.0102;
      this.scene.fog.density = THREE.MathUtils.lerp(baseDensity, 0.78, this.banyaFogMix);
    }

    this.env.horizonMaterial.color
      .copy(_horizonTintDay)
      .lerp(_horizonTintNight, nightFactor * 0.85)
      .lerp(_horizonTintDusk, duskFactor * 0.55);

    const sunAngle = ((hour - 6) / 12) * Math.PI;
    const sunY = Math.max(5, Math.sin(sunAngle) * 45);
    const sunX = -Math.cos(sunAngle) * 45;
    if (this.location === 'sochi') {
      _sunOffset.set(sunX * 0.85, Math.max(10, sunY), 18);
      _sunVisualPos.set(sunX * 1.35, Math.max(4, Math.sin(sunAngle) * 44), -76);
    } else {
      _sunOffset.set(sunX, sunY, 22);
      _sunVisualPos.set(sunX * 1.45, Math.max(4, Math.sin(sunAngle) * 44), -68);
    }
    _sunDirWorld.copy(_sunOffset).normalize();

    const sunVis = sunny || (this.location === 'station' && activeAugDay === 11) ? 1 - nightFactor : 0;
    this.env.setSunVisual(_sunVisualPos, sunVis, duskFactor);

    // Sync Procedural Sky Dome & Clouds cleanly with time of day + horizon fog
    this.skyDome.uniforms.uTopColor.value.copy(_skyTopCurrent);
    this.skyDome.uniforms.uMidColor.value.copy(_skyMidCurrent);
    this.skyDome.uniforms.uHorizonColor.value.copy(_fogCurrent);
    this.skyDome.uniforms.uSunDir.value.copy(_sunVisualPos).normalize();
    this.skyDome.uniforms.uSunColor.value
      .copy(_sunColorDay)
      .lerp(_sunColorDusk, duskFactor * 0.85)
      .lerp(_sunColorNight, nightFactor * 0.7);
    this.skyDome.uniforms.uSunGlow.value = sunVis * (0.85 + duskFactor * 0.65);

    _cloudLitCurrent
      .copy(sunny ? _cloudLitDay : _cloudLitOvercast)
      .lerp(_cloudLitDusk, duskFactor * 0.78)
      .lerp(_cloudLitNight, nightFactor);
    _cloudShdCurrent
      .copy(sunny ? _cloudShdDay : _cloudShdOvercast)
      .lerp(_cloudShdDusk, duskFactor * 0.72)
      .lerp(_cloudShdNight, nightFactor);
    this.skyDome.uniforms.uCloudLitColor.value.copy(_cloudLitCurrent);
    this.skyDome.uniforms.uCloudShadowColor.value.copy(_cloudShdCurrent);
    this.skyDome.uniforms.uCloudCoverage.value = isRaining
      ? 0.84
      : !sunny
        ? 0.68
        : this.location === 'sochi'
          ? 0.36
          : 0.44;
    this.skyDome.uniforms.uNightFactor.value = nightFactor;
    this.skyDome.uniforms.uLightning.value = flashBoost;

    const indoorLightsOffScale =
      this.location === 'station' && !this.isOutsideCabin() && !this.cabinLightOn ? 0.22 : 1.0;
    const indoorNightDarkScale =
      this.location === 'station' && !this.isOutsideCabin() && !this.cabinLightOn
        ? THREE.MathUtils.lerp(0.32, 0.08, nightFactor)
        : 1.0;

    this.env.sunLight.intensity =
      THREE.MathUtils.lerp(sunny ? 2.45 : 1.48, 0.3, nightFactor) *
        (isRaining ? 0.65 : 1.0) *
        indoorLightsOffScale +
      flashBoost * 3.8;
    this.env.sunLight.color
      .copy(_sunColorDay)
      .lerp(_sunColorNight, nightFactor)
      .lerp(_sunColorDusk, duskFactor * 0.82);

    this.env.hemiLight.color.copy(_hemiSkyDay).lerp(_hemiSkyNight, nightFactor);
    this.env.hemiLight.groundColor.copy(_hemiGroundDay).lerp(_hemiGroundNight, nightFactor);
    this.env.hemiLight.intensity =
      THREE.MathUtils.lerp(sunny ? 0.78 : 0.68, 0.24, nightFactor) * indoorNightDarkScale +
      flashBoost * 1.35;
    this.env.ambientLight.intensity =
      THREE.MathUtils.lerp(sunny ? 0.12 : 0.14, 0.06, nightFactor) * indoorNightDarkScale +
      flashBoost * 0.85;
    this.scene.environmentIntensity =
      THREE.MathUtils.lerp(sunny ? 0.38 : 0.28, 0.12, nightFactor) * (isRaining ? 0.85 : 1.0) * indoorNightDarkScale +
      flashBoost * 0.45;

    // Stylized Rim-Light & Cool/Warm Bounce Uniforms
    this.stylizedUniforms.uRimColor.value
      .copy(_rimColorDay)
      .lerp(_rimColorDusk, duskFactor * 0.85)
      .lerp(_rimColorNight, nightFactor);
    const rimIndoorScale =
      this.location === 'station' && !this.isOutsideCabin() && !this.cabinLightOn ? 0.15 : 1.0;
    this.stylizedUniforms.uRimStrength.value =
      THREE.MathUtils.lerp(sunny ? 0.36 : 0.2, 0.16, nightFactor) *
      (1.0 + duskFactor * 0.28) *
      rimIndoorScale;
    this.stylizedUniforms.uBounceStrength.value =
      THREE.MathUtils.lerp(sunny ? 0.17 : 0.12, 0.08, nightFactor) * indoorNightDarkScale;
    this.stylizedUniforms.uWaterSunIntensity.value =
      sunny ? 1.0 - nightFactor * 0.85 : 0.35;

    if (this.bloomPass) {
      this.bloomPass.strength = THREE.MathUtils.lerp(sunny ? 0.22 : 0.18, 0.34, nightFactor);
    }

    this.env.streetLampLight.intensity = isNight && this.location === 'station' ? 2.5 : 0;
    this.cabin.updateLighting(isNight, this.state.upgrades.comfort);
  }

  private resolveCircleBoxCollisions(pos: THREE.Vector3, radius: number, boxes: Box2D[]): void {
    for (const b of boxes) {
      const closestX = THREE.MathUtils.clamp(pos.x, b.minX, b.maxX);
      const closestZ = THREE.MathUtils.clamp(pos.z, b.minZ, b.maxZ);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          // Inside box fallback: push out along nearest edge
          const penLeft = Math.abs(pos.x - b.minX);
          const penRight = Math.abs(b.maxX - pos.x);
          const penTop = Math.abs(pos.z - b.minZ);
          const penBot = Math.abs(b.maxZ - pos.z);
          const minPen = Math.min(penLeft, penRight, penTop, penBot);
          if (minPen === penLeft) pos.x = b.minX - radius;
          else if (minPen === penRight) pos.x = b.maxX + radius;
          else if (minPen === penTop) pos.z = b.minZ - radius;
          else pos.z = b.maxZ + radius;
        }
      }
    }
  }

  private resolveCircleObbCollisions(
    pos: THREE.Vector3,
    radius: number,
    obbs: readonly { x: number; z: number; hw: number; hd: number; rotY: number }[],
  ): void {
    for (let i = 0; i < obbs.length; i++) {
      const o = obbs[i];
      const dx = pos.x - o.x;
      const dz = pos.z - o.z;
      const cos = Math.cos(o.rotY);
      const sin = Math.sin(o.rotY);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;

      const cx = THREE.MathUtils.clamp(lx, -o.hw, o.hw);
      const cz = THREE.MathUtils.clamp(lz, -o.hd, o.hd);
      const dlx = lx - cx;
      const dlz = lz - cz;
      const distSq = dlx * dlx + dlz * dlz;
      if (distSq >= radius * radius) continue;

      let pushLx = 0;
      let pushLz = 0;
      if (distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        pushLx = (dlx / dist) * push;
        pushLz = (dlz / dist) * push;
      } else {
        const penL = Math.abs(lx + o.hw);
        const penR = Math.abs(o.hw - lx);
        const penT = Math.abs(lz + o.hd);
        const penB = Math.abs(o.hd - lz);
        const minP = Math.min(penL, penR, penT, penB);
        if (minP === penL) pushLx = -o.hw - radius - lx;
        else if (minP === penR) pushLx = o.hw + radius - lx;
        else if (minP === penT) pushLz = -o.hd - radius - lz;
        else pushLz = o.hd + radius - lz;
      }

      pos.x += pushLx * cos + pushLz * sin;
      pos.z += -pushLx * sin + pushLz * cos;
    }
  }

  private updatePlayerMovement(dt: number, isOutside: boolean): void {
    const moveFwd =
      (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
      (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
    const moveSide =
      (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) -
      (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);

    // Pressing WASD while seated stands up smoothly!
    if (this.isSeated) {
      if (moveFwd !== 0 || moveSide !== 0) {
        this.standUpFromChair();
      } else {
        this.camera.position.copy(this.playerPos);
        this.camera.rotation.y = this.yaw;
        this.camera.rotation.x = this.pitch;
        return;
      }
    }

    // Pressing WASD while lying on a Sochi beach lounger stands up smoothly!
    if (this.isOnLounger) {
      if (moveFwd !== 0 || moveSide !== 0) {
        this.standUpFromLounger();
      } else {
        this.camera.position.copy(this.playerPos);
        this.camera.rotation.y = this.yaw;
        this.camera.rotation.x = this.pitch;
        return;
      }
    }

    // Swimming inside the roadside pool
    if (this.isSwimming) {
      if (moveFwd !== 0 || moveSide !== 0) {
        _fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
        _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();
        const swimSpeed = 1.65;
        this.playerPos.x += (_fwd.x * moveFwd + _right.x * moveSide) * swimSpeed * dt;
        this.playerPos.z += (_fwd.z * moveFwd + _right.z * moveSide) * swimSpeed * dt;
        this.bobTimer += dt * 5.8;
        if (this.elapsedReal - this.lastSwimSplashTime > 0.72) {
          this.lastSwimSplashTime = this.elapsedReal;
          this.audio.init();
          this.audio.playWaterSplash(false);
        }
      }
      this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -6.5, -4.8);
      this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, 11.2, 14.0);
      const waveBob = Math.sin(this.elapsedReal * 3.0) * 0.03;
      const strokeBob = moveFwd !== 0 || moveSide !== 0 ? Math.sin(this.bobTimer) * 0.035 : 0;
      this.camera.position.set(this.playerPos.x, 0.86 + waveBob + strokeBob, this.playerPos.z);
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
      return;
    }

    if (this.location === 'cellar') {
      let cellarMoveX = 0;
      let cellarMoveZ = 0;
      const moving = moveFwd !== 0 || moveSide !== 0;
      const shiftHeld = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
      const superSprint = this.cheats.deathRace || (shiftHeld && this.cheats.superSprint);
      const sprinting = superSprint || (shiftHeld && this.coffeeSprintTimer > 0);
      this.isCellarMoving = moving;
      this.isCellarSprinting = moving && sprinting;

      if (moving) {
        _fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
        _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();
        const speed = superSprint ? 9.5 : sprinting ? 4.1 : 2.35;
        cellarMoveX = (_fwd.x * moveFwd + _right.x * moveSide) * speed * dt;
        cellarMoveZ = (_fwd.z * moveFwd + _right.z * moveSide) * speed * dt;
        this.bobTimer += dt * (superSprint ? 18.0 : sprinting ? 13.0 : 9.0);
        this.audio.init();
        this.audio.playCaveFootstep(this.elapsedReal, sprinting);
      }

      // Discrete swept movement: never push the player through a wall or teleport them backward.
      const wallMargin = -0.32;
      const caveSteps = Math.max(1, Math.ceil(Math.hypot(cellarMoveX, cellarMoveZ) / 0.055));
      for (let s = 0; s < caveSteps; s++) {
        const dx = cellarMoveX / caveSteps;
        const dz = cellarMoveZ / caveSteps;
        const nextX = this.playerPos.x + dx;
        const nextZ = this.playerPos.z + dz;
        if (sampleCellarSdf(nextX, nextZ) <= wallMargin) {
          this.playerPos.x = nextX;
          this.playerPos.z = nextZ;
        } else {
          // Resolve each axis separately to slide naturally along the cave wall.
          if (sampleCellarSdf(nextX, this.playerPos.z) <= wallMargin) this.playerPos.x = nextX;
          if (sampleCellarSdf(this.playerPos.x, nextZ) <= wallMargin) this.playerPos.z = nextZ;
        }
        const safeX = this.playerPos.x;
        const safeZ = this.playerPos.z;
        this.resolveCircleBoxCollisions(this.playerPos, 0.27, CELLAR_PROP_OBSTACLES as Box2D[]);
        // Object collision resolution must never push the player through the cave boundary.
        if (sampleCellarSdf(this.playerPos.x, this.playerPos.z) > wallMargin) {
          this.playerPos.x = safeX;
          this.playerPos.z = safeZ;
        }
      }

      const tremorAmp = this.caveTremorTimer > 0 ? Math.min(1, this.caveTremorTimer) * 0.016 : 0;
      const tremorX = tremorAmp > 0 ? Math.sin(this.elapsedReal * 43) * tremorAmp : 0;
      const tremorY = tremorAmp > 0 ? Math.cos(this.elapsedReal * 37) * tremorAmp : 0;
      const bobOffset = moving ? Math.sin(this.bobTimer) * 0.022 : 0;
      this.camera.position.set(this.playerPos.x + tremorX, 1.65 + bobOffset + tremorY, this.playerPos.z);
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
      return;
    }

    if (this.location === 'sochi') {
      let sochiMoveX = 0;
      let sochiMoveZ = 0;
      if (moveFwd !== 0 || moveSide !== 0) {
        _fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
        _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();

        const shiftHeld = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
        const superSprint = this.cheats.deathRace || (shiftHeld && this.cheats.superSprint);
        const sprinting = superSprint || (shiftHeld && this.coffeeSprintTimer > 0);
        const speed = superSprint ? 15.6 : sprinting ? 5.2 : 2.95;
        sochiMoveX = (_fwd.x * moveFwd + _right.x * moveSide) * speed * dt;
        sochiMoveZ = (_fwd.z * moveFwd + _right.z * moveSide) * speed * dt;

        this.bobTimer += dt * (superSprint ? 20.0 : sprinting ? 14.0 : 9.5);
        this.audio.init();
        this.audio.playFootstep(this.elapsedReal, false, true, sprinting);
      }

      // Grand Staircase elevation (x in [1.15, 3.25], z in [19.0 (bottom, y=0) .. 23.0 (top, y=3.30)])
      const inStairColumn =
        this.playerPos.x >= 1.15 &&
        this.playerPos.x <= 3.25 &&
        this.playerPos.z >= 18.85 &&
        this.playerPos.z <= 23.15;
      if (inStairColumn) {
        const stairOffset = THREE.MathUtils.clamp(((this.playerPos.z - 19.0) / 4.0) * 3.3, 0, 3.3);
        if (Math.abs(this.sochiHeightOffset - stairOffset) < 0.85) {
          this.sochiHeightOffset = stairOffset;
        }
      } else if (this.sochiHeightOffset < 1.2) {
        this.sochiHeightOffset = 0;
      } else if (this.sochiHeightOffset >= 2.2) {
        this.sochiHeightOffset = 3.3;
      }

      const onFloor2 = this.sochiHeightOffset >= 1.8;
      const midStairs = this.sochiHeightOffset > 0.25 && this.sochiHeightOffset < 3.05;

      const sochiColliders: Box2D[] = [
        // 7 beach loungers
        ...this.sochi.loungerPositions.map((lp) => ({
          minX: lp.x - 0.5,
          maxX: lp.x + 0.5,
          minZ: lp.z - 1.0,
          maxZ: lp.z + 1.0,
        })),
        // Beach volleyball net
        { minX: -21.6, maxX: -16.8, minZ: 6.65, maxZ: 6.95 },
        // Beach bar «Черноморье» (x = 17.2, z = 8.4)
        { minX: 15.05, maxX: 19.4, minZ: 5.95, maxZ: 10.9 },
        // Grand Hotel «Южный Берег» shared outer South/West/East walls
        { minX: -13.65, maxX: 11.65, minZ: 29.35, maxZ: 29.68 },
        { minX: -13.65, maxX: -13.35, minZ: 16.4, maxZ: 29.65 },
        { minX: 11.35, maxX: 11.65, minZ: 16.4, maxZ: 29.65 },
        // Promenade benches
        ...[-14, -7.5, 2.2, 13.5].map((bx) => ({
          minX: bx - 0.78,
          maxX: bx + 0.78,
          minZ: 12.8,
          maxZ: 13.4,
        })),
        // Palm tree trunks
        ...SOCHI_PALM_COORDS.map(([px, pz]) => ({
          minX: px - 0.26,
          maxX: px + 0.26,
          minZ: pz - 0.26,
          maxZ: pz + 0.26,
        })),
      ];

      if (!onFloor2) {
        // Floor 1 North front wall segments (Lobby entrance [-2.4,+0.4] & Restaurant entrance [+6.0,+8.4] open)
        sochiColliders.push(
          { minX: -13.65, maxX: -2.4, minZ: 16.35, maxZ: 16.65 },
          { minX: 0.4, maxX: 6.0, minZ: 16.35, maxZ: 16.65 },
          { minX: 8.4, maxX: 11.65, minZ: 16.35, maxZ: 16.65 },
          // Room 101 divider & South wall (door 0 at [-10.5,-9.1])
          { minX: -6.15, maxX: -5.85, minZ: 16.5, maxZ: 22.05 },
          { minX: -13.5, maxX: -10.5, minZ: 21.85, maxZ: 22.15 },
          { minX: -9.1, maxX: -6.0, minZ: 21.85, maxZ: 22.15 },
          // Lobby / Restaurant divider (open archway z in [16.8, 18.8]) & Restaurant back wall
          { minX: 3.35, maxX: 3.65, minZ: 18.8, maxZ: 29.5 },
          { minX: 3.5, maxX: 11.5, minZ: 25.85, maxZ: 26.15 },
          // Floor 1 Corridor South wall (doors 1..3: [-11.2,-9.8], [-5.5,-4.1], [0.0,1.4])
          { minX: -13.5, maxX: -11.2, minZ: 24.25, maxZ: 24.55 },
          { minX: -9.8, maxX: -5.5, minZ: 24.25, maxZ: 24.55 },
          { minX: -4.1, maxX: 0.0, minZ: 24.25, maxZ: 24.55 },
          { minX: 1.4, maxX: 3.5, minZ: 24.25, maxZ: 24.55 },
          // Floor 1 Room dividing walls
          { minX: -7.95, maxX: -7.65, minZ: 24.4, maxZ: 29.5 },
          { minX: -2.35, maxX: -2.05, minZ: 24.4, maxZ: 29.5 },
          // Reception Desk, Lobby Sofa, Luggage Cart, Portico pillars
          { minX: -3.72, maxX: -2.58, minZ: 18.35, maxZ: 21.25 },
          { minX: 0.45, maxX: 2.55, minZ: 17.0, maxZ: 17.9 },
          { minX: -2.25, maxX: -1.35, minZ: 22.65, maxZ: 23.35 },
          { minX: -2.85, maxX: -2.45, minZ: 15.15, maxZ: 15.55 },
          { minX: 0.45, maxX: 0.85, minZ: 15.15, maxZ: 15.55 },
          // Restaurant Buffet Counter & Dining Tables
          { minX: 8.78, maxX: 10.12, minZ: 18.4, maxZ: 24.0 },
          ...[
            [5.2, 19.2],
            [7.4, 19.2],
            [5.2, 22.8],
            [7.4, 22.8],
            [5.5, 14.9],
            [8.8, 14.9],
          ].map(([tx, tz]) => ({
            minX: tx - 0.62,
            maxX: tx + 0.62,
            minZ: tz - 0.62,
            maxZ: tz + 0.62,
          })),
          // Floor 1 Guest Room Beds & Wardrobes
          { minX: -12.95, maxX: -10.65, minZ: 17.45, maxZ: 18.95 },
          { minX: -12.82, maxX: -11.58, minZ: 26.75, maxZ: 29.05 },
          { minX: -9.72, maxX: -8.48, minZ: 26.75, maxZ: 29.05 },
          { minX: -7.02, maxX: -5.38, minZ: 26.65, maxZ: 28.95 },
          { minX: -3.15, maxX: -2.35, minZ: 26.7, maxZ: 28.3 },
          { minX: -0.28, maxX: 1.88, minZ: 26.75, maxZ: 29.05 },
          { minX: 2.5, maxX: 3.3, minZ: 25.35, maxZ: 27.05 },
        );
        // Solid side/back underside of stairs blocked from Floor 1 while leaving North entrance (z <= 20.15) open to climb!
        if (this.sochiHeightOffset < 0.45) {
          sochiColliders.push(
            { minX: 1.12, maxX: 1.24, minZ: 19.1, maxZ: 23.08 },
            { minX: 3.16, maxX: 3.28, minZ: 19.1, maxZ: 23.08 },
            { minX: 1.18, maxX: 3.22, minZ: 20.15, maxZ: 23.08 },
          );
        }
      } else {
        // Floor 2 Panoramic North sea-view window wall (prevents falling off 2nd floor!)
        sochiColliders.push(
          { minX: -13.65, maxX: 11.65, minZ: 16.35, maxZ: 16.68 },
          // Floor 2 South Room wall (doors 4..6: [-10.2,-8.8], [-2.0,-0.6], [6.5,7.9])
          { minX: -13.5, maxX: -10.2, minZ: 24.25, maxZ: 24.55 },
          { minX: -8.8, maxX: -2.0, minZ: 24.25, maxZ: 24.55 },
          { minX: -0.6, maxX: 6.5, minZ: 24.25, maxZ: 24.55 },
          { minX: 7.9, maxX: 11.5, minZ: 24.25, maxZ: 24.55 },
          // Floor 2 Room dividing walls
          { minX: -5.35, maxX: -5.05, minZ: 24.4, maxZ: 29.5 },
          { minX: 3.05, maxX: 3.35, minZ: 24.4, maxZ: 29.5 },
          // Floor 2 Stairwell Guardrails (West, North, East — South z=23.05 open landing!)
          { minX: 1.0, maxX: 1.24, minZ: 18.85, maxZ: 23.08 },
          { minX: 1.0, maxX: 3.4, minZ: 18.8, maxZ: 19.06 },
          { minX: 3.16, maxX: 3.4, minZ: 18.85, maxZ: 23.08 },
          // Floor 2 Furniture (Rooms 201, VIP 202, 203 & Sea-view Lounge sofas/tables)
          { minX: -12.08, maxX: -10.32, minZ: 26.65, maxZ: 28.95 }, // 201 bed
          { minX: -6.25, maxX: -5.45, minZ: 26.7, maxZ: 28.3 },     // 201 wardrobe
          { minX: -2.28, maxX: -0.12, minZ: 26.75, maxZ: 29.05 },   // VIP 202 bed
          { minX: 2.15, maxX: 2.95, minZ: 26.4, maxZ: 28.0 },       // VIP 202 wardrobe
          { minX: 5.52, maxX: 6.88, minZ: 26.65, maxZ: 28.95 },     // 203 bed L
          { minX: 8.82, maxX: 10.18, minZ: 26.65, maxZ: 28.95 },    // 203 bed R
          ...[-9.5, -3.5, 6.2].flatMap((lx) => [
            { minX: lx - 1.12, maxX: lx + 1.12, minZ: 18.35, maxZ: 19.25 },
            { minX: lx - 0.58, maxX: lx + 0.58, minZ: 17.32, maxZ: 17.98 },
          ]),
        );
      }

      if (midStairs) {
        // Keep player inside stair width while ascending/descending
        sochiColliders.push(
          { minX: 0.9, maxX: 1.24, minZ: 18.9, maxZ: 23.1 },
          { minX: 3.16, maxX: 3.5, minZ: 18.9, maxZ: 23.1 },
        );
      }

      // Dynamic closed hotel room doors matching current floor
      this.sochi.doorSpecs.forEach((d, idx) => {
        if (this.sochiDoorOpen[idx]) return;
        if ((d.floor === 1 && !onFloor2) || (d.floor === 2 && onFloor2)) {
          sochiColliders.push({
            minX: d.minX,
            maxX: d.maxX,
            minZ: d.minZ,
            maxZ: d.maxZ,
          });
        }
      });

      const sochiSteps = Math.max(1, Math.ceil(Math.hypot(sochiMoveX, sochiMoveZ) / 0.14));
      for (let s = 0; s < sochiSteps; s++) {
        this.playerPos.x += sochiMoveX / sochiSteps;
        this.playerPos.z += sochiMoveZ / sochiSteps;
        this.resolveCircleBoxCollisions(this.playerPos, 0.28, sochiColliders);
      }

      const onPierLane = this.playerPos.x >= -15.05 && this.playerPos.x <= -12.95 && this.playerPos.z < 1.35;
      this.playerPos.x = THREE.MathUtils.clamp(
        this.playerPos.x,
        onPierLane ? -15.0 : -23.5,
        onPierLane ? -13.0 : 23.5,
      );
      this.playerPos.z = THREE.MathUtils.clamp(
        this.playerPos.z,
        onPierLane ? -17.2 : 1.0,
        29.0,
      );

      const eyeY = onPierLane
        ? 2.01
        : this.isInsideSochiHotel()
          ? 1.68 + this.sochiHeightOffset
          : this.playerPos.z >= 12.2 && this.playerPos.z <= 16.4
            ? 1.66
            : 1.56;
      const bobOffset = moveFwd !== 0 || moveSide !== 0 ? Math.sin(this.bobTimer) * 0.022 : 0;
      this.camera.position.set(this.playerPos.x, eyeY + bobOffset, this.playerPos.z);
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
      return;
    }

    let stationMoveX = 0;
    let stationMoveZ = 0;
    if (moveFwd !== 0 || moveSide !== 0) {
      _fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
      _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();

      const shiftHeld = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
      const superSprint = this.cheats.deathRace || (shiftHeld && this.cheats.superSprint);
      const sprinting = superSprint || (shiftHeld && this.coffeeSprintTimer > 0);
      const speed = superSprint ? 14.1 : sprinting ? 4.7 : 2.5;
      stationMoveX = (_fwd.x * moveFwd + _right.x * moveSide) * speed * dt;
      stationMoveZ = (_fwd.z * moveFwd + _right.z * moveSide) * speed * dt;

      this.bobTimer += dt * (superSprint ? 20.0 : sprinting ? 14.0 : 9.5);
      this.audio.init();
      this.audio.playFootstep(this.elapsedReal, this.state.upgrades.floor === 0, isOutside, sprinting);
    }

    // Solid interior + exterior AABB collisions (updated for 2.75m long desk + west-wall heater + doghouse + pool + banya!)
    const colliders: Box2D[] = [
      // Elongated Desk
      { minX: -7.62, maxX: -4.78, minZ: 4.38, maxZ: 5.3 },
      // Chair
      { minX: -5.9, maxX: -5.4, minZ: 5.38, maxZ: 5.86 },
      // Fridge
      { minX: -9.58, maxX: -8.68, minZ: 4.68, maxZ: 5.62 },
      // Bed
      { minX: -9.55, maxX: -7.75, minZ: 6.62, maxZ: 8.1 },
      // Toilet fixture (includes smart-toilet footrest ramp)
      { minX: -5.92, maxX: -5.04, minZ: 7.05, maxZ: 8.1 },
      // Bathroom North partition wall
      { minX: -6.58, maxX: -4.65, minZ: 6.57, maxZ: 6.73 },
      // Bathroom West wall segments (around doorway z=6.86..7.66)
      { minX: -6.58, maxX: -6.42, minZ: 6.57, maxZ: 6.88 },
      { minX: -6.58, maxX: -6.42, minZ: 7.64, maxZ: 8.3 },
      // Outer Cabin Walls
      { minX: -9.75, maxX: -4.55, minZ: 4.18, maxZ: 4.36 }, // North
      { minX: -9.75, maxX: -9.52, minZ: 4.18, maxZ: 8.42 }, // West
      { minX: -4.78, maxX: -4.55, minZ: 4.18, maxZ: 8.42 }, // East
      { minX: -9.75, maxX: -7.84, minZ: 8.22, maxZ: 8.42 }, // South left
      { minX: -6.86, maxX: -4.55, minZ: 8.22, maxZ: 8.42 }, // South right
      // Outdoor Stray Dog & Shelter (on grass west of porch)
      this.state.upgrades.dog_house >= 3
        ? { minX: -11.35, maxX: -10.1, minZ: 9.48, maxZ: 10.62 }
        : { minX: -11.08, maxX: -10.38, minZ: 9.7, maxZ: 10.4 },
    ];

    if (this.state.upgrades.comfort >= 1) {
      // Wall heater between Fridge and Bed on West wall
      colliders.push({ minX: -9.58, maxX: -9.36, minZ: 5.72, maxZ: 6.52 });
    }
    if (this.state.upgrades.pool >= 1) {
      colliders.push({ minX: -6.96, maxX: -4.34, minZ: 10.74, maxZ: 14.46 }); // Pool basin
      colliders.push({ minX: -7.76, maxX: -7.04, minZ: 12.24, maxZ: 13.84 }); // Pool lounger
    }
    if (this.state.upgrades.yard_decor >= 1) {
      colliders.push({ minX: -6.4, maxX: -5.1, minZ: 8.44, maxZ: 8.92 }); // Exterior bench
    }
    if (this.state.upgrades.yard_decor >= 2 && this.state.upgrades.privatization < 1) {
      colliders.push({ minX: -12.0, maxX: -11.8, minZ: 8.8, maxZ: 13.2 }); // West picket fence
    }
    if (this.state.upgrades.banya >= 1) {
      // Hollow Russian Banya walls leaving the East doorway (z in [6.60, 7.60]) wide open to enter
      colliders.push(
        { minX: -14.05, maxX: -13.78, minZ: 5.48, maxZ: 8.12 }, // West wall
        { minX: -14.05, maxX: -11.58, minZ: 5.44, maxZ: 5.72 }, // North wall
        { minX: -14.05, maxX: -11.58, minZ: 7.88, maxZ: 8.16 }, // South wall
        { minX: -11.82, maxX: -11.58, minZ: 5.44, maxZ: 6.60 }, // East wall north of doorway
        { minX: -11.82, maxX: -11.58, minZ: 7.60, maxZ: 8.16 }, // East wall south of doorway
        { minX: -13.72, maxX: -13.14, minZ: 5.84, maxZ: 6.40 }, // Interior stone stove (kamenka)
        { minX: -13.76, maxX: -13.24, minZ: 6.44, maxZ: 7.88 }, // Interior wooden bench
      );
      if (!this.banyaDoorOpen) {
        colliders.push({ minX: -11.82, maxX: -11.58, minZ: 6.60, maxZ: 7.60 });
      }
    }
    if (this.state.upgrades.remove_railway >= 1) {
      colliders.push({ minX: -9.58, maxX: -8.72, minZ: 12.2, maxZ: 13.0 }); // BBQ grill
      colliders.push({ minX: -5.06, maxX: -4.34, minZ: 9.15, maxZ: 10.35 }); // Roadside stall
    }
    if (this.state.upgrades.privatization >= 1) {
      colliders.push({ minX: -15.35, maxX: -15.05, minZ: 3.5, maxZ: 16.3 }); // West fence
      colliders.push({ minX: -15.35, maxX: -4.05, minZ: 3.45, maxZ: 3.75 }); // North fence
      colliders.push({ minX: -4.3, maxX: -4.0, minZ: 3.5, maxZ: 16.3 }); // East fence
      colliders.push({ minX: -15.35, maxX: -13.3, minZ: 16.05, maxZ: 16.35 }); // South-left fence
      colliders.push({ minX: -10.9, maxX: -4.05, minZ: 16.05, maxZ: 16.35 }); // South-right fence
      if (!this.yardGateOpen) {
        colliders.push({ minX: -13.4, maxX: -10.8, minZ: 16.05, maxZ: 16.35 }); // Closed courtyard gates
      }
    }
    if (!this.bathroomDoorOpen) {
      colliders.push({ minX: -6.58, maxX: -6.42, minZ: 6.86, maxZ: 7.66 });
    }
    if (!this.exteriorDoorOpen) {
      colliders.push({ minX: -7.86, maxX: -6.84, minZ: 8.22, maxZ: 8.42 });
    }

    // Elevation tracking for walkable overpass bridges (y = 6.49m) and station platforms (y = 0.85m)
    const tracksRemoved = this.state.upgrades.remove_railway >= 1;
    let supportedSurfaceY: number | null = null;

    for (const bx of [-38, 34]) {
      const dx = Math.abs(this.playerPos.x - bx);
      const az = Math.abs(this.playerPos.z);
      if (dx <= 1.18 && az <= 5.25) {
        const deckY = 6.49;
        if (Math.abs(this.stationHeightOffset - deckY) < 0.85) {
          supportedSurfaceY = deckY;
        }
      } else if (dx <= 0.94 && az > 5.25 && az <= 13.15) {
        const t = THREE.MathUtils.clamp((az - 5.2) / 7.8, 0, 1);
        const stairY = 6.49 * (1 - t);
        if (Math.abs(this.stationHeightOffset - stairY) < 0.85) {
          supportedSurfaceY = stairY;
        }
      }
    }

    if (supportedSurfaceY === null && !tracksRemoved) {
      for (const px of [-26, 20]) {
        if (
          this.playerPos.z >= 1.48 &&
          this.playerPos.z <= 3.82 &&
          this.playerPos.x >= px - 9.65 &&
          this.playerPos.x <= px + 9.65
        ) {
          let platY = 0.85;
          if (this.playerPos.x < px - 8.0) {
            platY = 0.85 * THREE.MathUtils.clamp((this.playerPos.x - (px - 9.6)) / 1.6, 0, 1);
          } else if (this.playerPos.x > px + 8.0) {
            platY = 0.85 * THREE.MathUtils.clamp((px + 9.6 - this.playerPos.x) / 1.6, 0, 1);
          }
          if (Math.abs(this.stationHeightOffset - platY) < 0.55) {
            supportedSurfaceY = platY;
          }
        }
      }
    }

    if (supportedSurfaceY !== null) {
      this.stationHeightOffset = supportedSurfaceY;
    } else if (this.stationHeightOffset > 0) {
      this.stationHeightOffset = Math.max(0, this.stationHeightOffset - 7.5 * dt);
      if (this.stationHeightOffset < 0.01) this.stationHeightOffset = 0;
    }

    // Outdoor station & railway props (concrete platforms, overpass bridges, crossing posts, toll gantry, traffic & trains)
    if (!tracksRemoved) {
      // Concrete station platforms & side stair handrails
      for (const px of [-26, 20]) {
        if (this.stationHeightOffset < 0.45) {
          colliders.push({ minX: px - 8.0, maxX: px + 8.0, minZ: 1.48, maxZ: 3.82 });
        } else if (this.stationHeightOffset < 2.2) {
          // Benches and station sign post on top of the platform
          colliders.push(
            { minX: px - 5.05, maxX: px - 3.35, minZ: 2.74, maxZ: 3.26 },
            { minX: px + 3.35, maxX: px + 5.05, minZ: 2.74, maxZ: 3.26 },
            { minX: px - 0.14, maxX: px + 0.14, minZ: 3.19, maxZ: 3.47 },
          );
        }
        // Platform side stair handrails (North & South edges of both end staircases)
        for (const [sxMin, sxMax] of [
          [px - 9.6, px - 8.0],
          [px + 8.0, px + 9.6],
        ]) {
          colliders.push(
            { minX: sxMin, maxX: sxMax, minZ: 1.48, maxZ: 1.7 },
            { minX: sxMin, maxX: sxMax, minZ: 3.6, maxZ: 3.82 },
          );
        }
      }

      colliders.push(
        { minX: -4.3, maxX: -3.5, minZ: 1.95, maxZ: 2.65 }, // South crossing pedestal & signal
        { minX: 3.5, maxX: 4.3, minZ: -2.65, maxZ: -1.95 }, // North crossing pedestal & signal
      );
      if (this.stationHeightOffset < 4.5) {
        colliders.push(...this.trains.getActiveColliders());
      }
    }

    // Overpass bridges (always present even when railway tracks are demolished)
    for (const bx of [-38, 34]) {
      if (this.stationHeightOffset < 4.5) {
        // 4 ground-level concrete piers (clear of central stair/deck corridor)
        for (const pxOff of [-1.05, 1.05]) {
          for (const pz of [-4.95, 4.95]) {
            colliders.push({
              minX: bx + pxOff - 0.22,
              maxX: bx + pxOff + 0.22,
              minZ: pz - 0.25,
              maxZ: pz + 0.25,
            });
          }
        }
      }
      if (this.stationHeightOffset < 0.45) {
        // Low stair undersides & side rails at ground level (leaves |z| >= 13.0 entrance open)
        colliders.push(
          { minX: bx - 1.0, maxX: bx - 0.84, minZ: 10.4, maxZ: 13.0 },
          { minX: bx + 0.84, maxX: bx + 1.0, minZ: 10.4, maxZ: 13.0 },
          { minX: bx - 0.84, maxX: bx + 0.84, minZ: 10.4, maxZ: 11.4 },
          { minX: bx - 1.0, maxX: bx - 0.84, minZ: -13.0, maxZ: -10.4 },
          { minX: bx + 0.84, maxX: bx + 1.0, minZ: -13.0, maxZ: -10.4 },
          { minX: bx - 0.84, maxX: bx + 0.84, minZ: -11.4, maxZ: -10.4 },
        );
      } else {
        // Guardrails along elevated bridge deck & staircases keep player safely on top
        colliders.push(
          { minX: bx - 1.45, maxX: bx - 0.92, minZ: -5.3, maxZ: 5.3 },
          { minX: bx + 0.92, maxX: bx + 1.45, minZ: -5.3, maxZ: 5.3 },
          { minX: bx - 1.25, maxX: bx - 0.85, minZ: 5.25, maxZ: 13.1 },
          { minX: bx + 0.85, maxX: bx + 1.25, minZ: 5.25, maxZ: 13.1 },
          { minX: bx - 1.25, maxX: bx - 0.85, minZ: -13.1, maxZ: -5.25 },
          { minX: bx + 0.85, maxX: bx + 1.25, minZ: -13.1, maxZ: -5.25 },
        );
      }
    }

    if (this.state.upgrades.toll_road >= 1) {
      colliders.push(
        { minX: -4.75, maxX: -3.85, minZ: 2.85, maxZ: 3.55 },
        { minX: 3.85, maxX: 4.25, minZ: 2.95, maxZ: 3.45 },
      );
    }
    colliders.push(
      { minX: 4.3, maxX: 4.7, minZ: -4.6, maxZ: -4.2 }, // Street lamp post
      { minX: 3.93, maxX: 4.17, minZ: 10.38, maxZ: 10.62 }, // Single East crosswalk sign post
    );
    const activeAugDay = getAugustDay(this.state.dayCount);
    if (this.stationHeightOffset < 4.5) {
      if (activeAugDay === 2) {
        colliders.push({ minX: 5.45, maxX: 6.95, minZ: 11.4, maxZ: 13.0 }); // Drunk VDV guy past crosswalk
      } else if (activeAugDay === 3) {
        colliders.push({ minX: -6.55, maxX: -5.75, minZ: -7.75, maxZ: -6.95 }); // Pennywise in Zone V
      } else if (activeAugDay === 5) {
        colliders.push({ minX: 8.5, maxX: 12.5, minZ: -15.5, maxZ: -11.5 }); // Giant spider in Zone G
      } else if (activeAugDay === 9) {
        // 3 Market fair stalls
        colliders.push(
          { minX: 6.3, maxX: 8.7, minZ: -10.5, maxZ: -8.5 },
          { minX: 10.3, maxX: 12.1, minZ: -13.8, maxZ: -11.2 },
          { minX: 6.5, maxX: 9.1, minZ: -16.2, maxZ: -14.8 },
        );
      } else if (activeAugDay === 10) {
        // Walkable Christian Church outer walls (South double entrance [-14.8..-12.2] left open!)
        colliders.push(
          { minX: -17.85, maxX: -9.15, minZ: -20.92, maxZ: -20.48 }, // North wall
          { minX: -17.85, maxX: -17.35, minZ: -20.92, maxZ: -10.12 }, // West wall
          { minX: -9.65, maxX: -9.15, minZ: -20.92, maxZ: -10.12 }, // East wall
          { minX: -17.85, maxX: -14.8, minZ: -10.48, maxZ: -10.12 }, // South West wing
          { minX: -12.2, maxX: -9.15, minZ: -10.48, maxZ: -10.12 }, // South East wing
          { minX: -14.85, maxX: -12.15, minZ: -19.85, maxZ: -18.75 }, // Altar table
          // 6 Pews leaving central & side aisles clear
          { minX: -16.95, maxX: -14.55, minZ: -17.2, maxZ: -16.65 },
          { minX: -16.95, maxX: -14.55, minZ: -15.4, maxZ: -14.85 },
          { minX: -16.95, maxX: -14.55, minZ: -13.6, maxZ: -13.05 },
          { minX: -12.45, maxX: -10.05, minZ: -17.2, maxZ: -16.65 },
          { minX: -12.45, maxX: -10.05, minZ: -15.4, maxZ: -14.85 },
          { minX: -12.45, maxX: -10.05, minZ: -13.6, maxZ: -13.05 },
        );
      } else if (activeAugDay === 11) {
        colliders.push({ minX: -10.65, maxX: -9.55, minZ: 9.25, maxZ: 10.35 }); // Prowling wolf in yard
      }
    }
    colliders.push(...this.traffic.getColliders());

    // Solid 3D tree trunks (spruce, birch, oak) across surrounding meadows
    if (this.stationHeightOffset < 4.5) {
      for (let i = 0; i < STATION_TREE_COORDS.length; i++) {
        const [tx, tz, sc] = STATION_TREE_COORDS[i];
        const r = 0.42 * sc;
        colliders.push({ minX: tx - r, maxX: tx + r, minZ: tz - r, maxZ: tz + r });
      }
    }

    const useHutObbs = this.stationHeightOffset < 4.5;

    const stationSteps = Math.max(1, Math.ceil(Math.hypot(stationMoveX, stationMoveZ) / 0.14));
    for (let s = 0; s < stationSteps; s++) {
      this.playerPos.x += stationMoveX / stationSteps;
      this.playerPos.z += stationMoveZ / stationSteps;
      this.resolveCircleBoxCollisions(this.playerPos, 0.27, colliders);
      if (useHutObbs) {
        this.resolveCircleObbCollisions(this.playerPos, 0.27, STATION_HUT_OBBS);
      }
    }

    // Outer world bounds: around West/East overpass bridges & halfway down North/South road
    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -40.5, 36.5);
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -45.0, 45.0);

    // Eye height: slightly lower outdoors off the plinth, plus church plinth / elevated bridge height and gentle toilet dip
    const insideChurchFloor =
      activeAugDay === 10 &&
      this.playerPos.x >= -17.6 &&
      this.playerPos.x <= -9.4 &&
      this.playerPos.z >= -20.7 &&
      this.playerPos.z <= -10.15;
    const insideBanyaFloor = this.isInsideBanya();
    const baseEyeY = insideChurchFloor
      ? 1.72
      : insideBanyaFloor
        ? 1.74
        : this.playerPos.z > 8.3 || this.playerPos.z < 4.2 || this.playerPos.x > -4.6 || this.playerPos.x < -9.7
          ? 1.56
          : 1.68;
    const toiletDip =
      this.toiletAnimTimer > 0 ? Math.sin((this.toiletAnimTimer / 1.25) * Math.PI) * 0.28 : 0;
    const bobOffset =
      moveFwd !== 0 || moveSide !== 0 ? Math.sin(this.bobTimer) * 0.022 : 0;

    this.camera.position.set(
      this.playerPos.x,
      baseEyeY + this.stationHeightOffset - toiletDip + bobOffset,
      this.playerPos.z,
    );
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }

  private isObjectVisible(obj: THREE.Object3D): boolean {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  }

  private updateCrosshairRaycast(): void {
    this.raycaster.setFromCamera(this.screenCenter, this.camera);
    this.raycaster.far = this.location === 'sochi' ? 3.85 : this.location === 'cellar' ? 2.65 : 2.55;
    this.clickablePool.length = 0;
    if (this.location === 'cellar') {
      for (const c of this.cellar.clickables) {
        if (this.isObjectVisible(c)) {
          this.clickablePool.push(c);
        }
      }
    } else if (this.location === 'sochi') {
      for (const c of this.sochi.clickables) {
        if (this.isObjectVisible(c)) {
          this.clickablePool.push(c);
        }
      }
    } else {
      for (const c of this.cabin.clickables) {
        if (this.isSeated && (c.userData.interactive as InteractiveTarget | undefined)?.type === 'chair') {
          continue;
        }
        if (this.isObjectVisible(c)) {
          this.clickablePool.push(c);
        }
      }
      for (const c of this.env.clickables) {
        if (this.isObjectVisible(c)) {
          this.clickablePool.push(c);
        }
      }
    }

    const hits = this.raycaster.intersectObjects(this.clickablePool, false);
    if (hits.length > 0) {
      const data = hits[0].object.userData.interactive as InteractiveTarget | undefined;
      if (data) {
        const en = this.language === 'en';
        if (data.type === 'barrier_console') {
          this.hoveredTarget = {
            type: 'barrier_console',
            label: en ? 'Barrier Lever' : 'Пульт шлагбаума',
          };
        } else if (data.type === 'monitor') {
          this.hoveredTarget = {
            type: 'monitor',
            label: en ? 'Dispatcher PC (Schedule & Booth Shop)' : 'ПК диспетчера (Расписание и Будка)',
          };
        } else if (data.type === 'clock') {
          this.hoveredTarget = {
            type: 'clock',
            label: en ? 'Digital Clock' : 'Электронные часы',
          };
        } else if (data.type === 'chair') {
          this.hoveredTarget = {
            type: 'chair',
            label: en ? 'Dispatcher Chair (Sit)' : 'Стул диспетчера (сесть)',
          };
        } else if (data.type === 'fridge') {
          this.hoveredTarget = {
            type: 'fridge',
            label: en ? 'Refrigerator (Open/Close)' : 'Холодильник (открыть/закрыть)',
          };
        } else if (data.type === 'dog_food') {
          this.hoveredTarget = {
            type: 'dog_food',
            label: en ? 'Dog Food (Take)' : 'Корм для собаки (взять)',
          };
        } else if (data.type === 'tomato') {
          this.hoveredTarget = {
            type: 'tomato',
            label: en ? 'Ripe Tomato (Take)' : 'Спелый помидор (взять)',
          };
        } else if (data.type === 'cola') {
          this.hoveredTarget = {
            type: 'cola',
            label: en ? 'Cold Cola (Drink)' : 'Холодная кола (попить)',
          };
        } else if (data.type === 'exterior_door') {
          this.hoveredTarget = {
            type: 'exterior_door',
            label: en ? 'Exterior Door' : 'Дверь на улицу',
          };
        } else if (data.type === 'bathroom_door') {
          this.hoveredTarget = {
            type: 'bathroom_door',
            label: en ? 'Bathroom Door' : 'Дверь в санузел',
          };
        } else if (data.type === 'banya_door') {
          this.hoveredTarget = {
            type: 'banya_door',
            label: en
              ? this.banyaDoorOpen
                ? 'Banya Door (Close)'
                : 'Banya Door (Open)'
              : this.banyaDoorOpen
                ? 'Дверь в баню (закрыть)'
                : 'Дверь в баню (открыть)',
          };
        } else if (data.type === 'cellar_hatch') {
          this.hoveredTarget = {
            type: 'cellar_hatch',
            label: en
              ? this.trapdoorOpen
                ? 'Cellar Hatch (Close)'
                : 'Cellar Hatch (Open)'
              : this.trapdoorOpen
                ? 'Люк в подпол (закрыть)'
                : 'Люк в подпол (открыть)',
          };
        } else if (data.type === 'cellar_hole') {
          this.hoveredTarget = {
            type: 'cellar_hole',
            label: en ? 'Climb down into cellar' : 'Спуститься в погреб',
          };
        } else if (data.type === 'cellar_ladder') {
          this.hoveredTarget = {
            type: 'cellar_ladder',
            label: en ? 'Ladder (Climb up to cabin)' : 'Лестница наверх (вернуться в дом)',
          };
        } else if (data.type === 'cellar_find') {
          const spec = CELLAR_FINDS.find((f) => f.id === data.id);
          this.hoveredTarget = {
            type: 'cellar_find',
            id: data.id,
            label: spec ? (en ? spec.labelEn : spec.labelRu) : data.label,
          };
        } else if (data.type === 'cellar_node') {
          const isOre = data.index % 2 === 0;
          this.hoveredTarget = {
            type: 'cellar_node',
            index: data.index,
            label: isOre
              ? en
                ? 'Ore Vein (Chip nugget)'
                : 'Самородная жила (добыть)'
              : en
                ? 'Glowing Cave Mushroom (Pick)'
                : 'Светящийся гриб (собрать)',
          };
        } else if (data.type === 'toilet') {
          this.hoveredTarget = {
            type: 'toilet',
            label: en ? 'Toilet (Use restroom)' : 'Туалет (сходить)',
          };
        } else if (data.type === 'coffee') {
          this.hoveredTarget = {
            type: 'coffee',
            label: en ? 'Coffee Maker (Drink coffee)' : 'Кофеварка (выпить кофе)',
          };
        } else if (data.type === 'pool') {
          this.hoveredTarget = {
            type: 'pool',
            label: this.isSwimming
              ? en
                ? 'Swimming Pool (Climb out)'
                : 'Бассейн (вылезти)'
              : en
                ? 'Swimming Pool (Swim)'
                : 'Бассейн (поплавать)',
          };
        } else if (data.type === 'postman_letter') {
          this.hoveredTarget = {
            type: 'postman_letter',
            label: en ? 'Take letter from postman' : 'Забрать письмо у почтальона',
          };
        } else if (data.type === 'eerie_note') {
          this.hoveredTarget = {
            type: 'eerie_note',
            label: en ? 'Read note by the door' : 'Прочитать записку у двери',
          };
        } else if (data.type === 'dog_bowl') {
          this.hoveredTarget = {
            type: 'dog_bowl',
            label:
              getAugustDay(this.state.dayCount) === 7
                ? en
                  ? 'Empty (dog was stolen!)'
                  : 'Пусто (пса украли!)'
                : this.holdingDogFood
                  ? en
                    ? 'Pour dog food'
                    : 'Насыпать корм собаке'
                  : this.dogFedToday
                    ? en
                      ? 'Bowl with food'
                      : 'Миска с кормом'
                    : en
                      ? 'Empty (grab food in fridge)'
                      : 'Пусто (нужен корм в холодильнике)',
          };
        } else if (data.type === 'dog') {
          this.hoveredTarget = {
            type: 'dog',
            label: this.cheats.bearCompanion
              ? this.holdingDogFood
                ? en
                  ? 'Feed bear'
                  : 'Покормить медведя'
                : en
                  ? 'Bear in Russian Ushanka (pet)'
                  : 'Медведь в ушанке (погладить)'
              : this.holdingDogFood
                ? en
                  ? 'Feed dog'
                  : 'Покормить собаку'
                : this.dogFedToday
                  ? en
                    ? 'Happy dog (pet)'
                    : 'Собака довольна (погладить)'
                  : en
                    ? 'Stray dog (pet)'
                    : 'Бездомная собака (погладить)',
          };
        } else if (data.type === 'sniper_rifle') {
          this.hoveredTarget = {
            type: 'sniper_rifle',
            label: en
              ? 'Scoped Sniper Rifle (Pick up)'
              : 'Снайперка с прицелом (взять)',
          };
        } else if (data.type === 'radio') {
          const radioHints: Record<RadioStation, string> = en
            ? {
                off: 'Radio (Play Chanson)',
                chanson: 'Radio: Chanson (Next: Talk Show)',
                talk: 'Radio: Talk Show (Next: Evening Jazz)',
                lounge: 'Radio: Evening Jazz (Next: Ambient)',
                ambient: 'Radio: Ambient (Turn off)',
              }
            : {
                off: 'Радио (вкл. Шансон)',
                chanson: 'Радио: Шансон (след. Разговорная)',
                talk: 'Радио: Разговорная (след. Вечерний джаз)',
                lounge: 'Радио: Вечерний джаз (след. Эмбиент)',
                ambient: 'Радио: Эмбиент (выключить)',
              };
          this.hoveredTarget = {
            type: 'radio',
            label: radioHints[this.radioStation],
          };
        } else if (data.type === 'calendar') {
          const calDate = formatAugustDate(this.state.dayCount, this.language);
          this.hoveredTarget = {
            type: 'calendar',
            label: en ? `Calendar: ${calDate} (Read)` : `Календарь: ${calDate} (посмотреть)`,
          };
        } else if (data.type === 'bed') {
          const sleepInfo = this.getSleepEligibility();
          const isSaturday = ((this.state.dayCount % 7) + 7) % 7 === 5;
          this.hoveredTarget = {
            type: 'bed',
            label:
              sleepInfo.mode === 'weekend'
                ? isSaturday
                  ? en
                    ? 'Bed (Sleep until tomorrow)'
                    : 'Кровать (поспать до завтра)'
                  : en
                    ? 'Bed (Sleep until Monday)'
                    : 'Кровать (лечь спать до понедельника)'
                : sleepInfo.canSleep
                  ? en
                    ? 'Bed (Nap until next train)'
                    : 'Кровать (поспать до следующего поезда)'
                  : en
                    ? 'Bed (< 5h to next train)'
                    : 'Кровать (до поезда меньше 5 часов)',
          };
        } else if (data.type === 'yard_gate') {
          this.hoveredTarget = {
            type: 'yard_gate',
            label: en
              ? this.yardGateOpen
                ? 'Plot Gate (Close)'
                : 'Plot Gate (Open)'
              : this.yardGateOpen
                ? 'Ворота участка (закрыть)'
                : 'Ворота участка (открыть)',
          };
        } else if (data.type === 'desk_fan') {
          this.hoveredTarget = {
            type: 'desk_fan',
            label: en
              ? this.deskFanOn
                ? 'Desk Fan (Turn off)'
                : 'Desk Fan (Turn on)'
              : this.deskFanOn
                ? 'Вентилятор (выключить)'
                : 'Вентилятор (включить)',
          };
        } else if (data.type === 'desk_duck') {
          this.hoveredTarget = {
            type: 'desk_duck',
            label: en ? 'Rubber Duck (Squeeze)' : 'Резиновая уточка (пискнуть)',
          };
        } else if (data.type === 'desk_phone') {
          this.hoveredTarget = {
            type: 'desk_phone',
            label: en ? 'Dispatch Phone (Call station)' : 'Телефон (позвонить в диспетчерскую)',
          };
        } else if (data.type === 'light_switch') {
          this.hoveredTarget = {
            type: 'light_switch',
            label: en
              ? this.cabinLightOn
                ? 'Light Switch (Turn off)'
                : 'Light Switch (Turn on)'
              : this.cabinLightOn
                ? 'Выключатель света (выкл.)'
                : 'Выключатель света (вкл.)',
          };
        } else if (data.type === 'guitar') {
          this.hoveredTarget = {
            type: 'guitar',
            label: en ? 'Acoustic Guitar (Play chord)' : 'Гитара (сыграть аккорд)',
          };
        } else if (data.type === 'dog_ball') {
          this.hoveredTarget = {
            type: 'dog_ball',
            label: en ? 'Dog Ball (Kick)' : 'Мячик для пса (пнуть)',
          };
        } else if (data.type === 'banya') {
          this.hoveredTarget = {
            type: 'banya',
            label: en ? 'Banya (Heat up)' : 'Баня (растопить)',
          };
        } else if (data.type === 'garden_plot') {
          const p = this.getGardenPlots()[data.index];
          this.hoveredTarget = {
            type: 'garden_plot',
            index: data.index,
            label:
              !p || p.stage === 'empty'
                ? en
                  ? 'Garden Bed (Plant)'
                  : 'Грядка (посадить)'
                : p.stage === 'ready'
                  ? en
                    ? 'Garden Bed (Harvest)'
                    : 'Грядка (собрать урожай)'
                  : !p.watered
                    ? en
                      ? 'Garden Bed (Water)'
                      : 'Грядка (полить)'
                    : en
                      ? 'Garden Bed (Growing)'
                      : 'Грядка (растёт)',
          };
        } else if (data.type === 'bbq_grill') {
          this.hoveredTarget = {
            type: 'bbq_grill',
            label: en ? 'BBQ Grill (Cook shashlik)' : 'Мангал (пожарить шашлык)',
          };
        } else if (data.type === 'roadside_stall') {
          this.hoveredTarget = {
            type: 'roadside_stall',
            label: en ? 'Farm Stall (Sell harvest)' : 'Прилавок (продать урожай)',
          };
        } else if (data.type === 'yard_mushroom') {
          this.hoveredTarget = {
            type: 'yard_mushroom',
            index: data.index,
            label: en ? 'Mushroom (Pick)' : 'Гриб (собрать)',
          };
        } else if (data.type === 'sochi_lounger') {
          this.hoveredTarget = {
            type: 'sochi_lounger',
            index: data.index,
            label: en
              ? this.isOnLounger
                ? 'Beach Lounger (Stand up)'
                : 'Beach Lounger (Relax)'
              : this.isOnLounger
                ? 'Шезлонг (встать)'
                : 'Шезлонг (прилечь)',
          };
        } else if (data.type === 'sochi_bar') {
          this.hoveredTarget = {
            type: 'sochi_bar',
            label: en ? 'Beach Bar (Order cocktail)' : 'Пляжный бар (заказать коктейль)',
          };
        } else if (data.type === 'sochi_reception') {
          this.hoveredTarget = {
            type: 'sochi_reception',
            label: en ? 'Reception Desk (Talk to receptionist)' : 'Ресепшен (поговорить с администратором)',
          };
        } else if (data.type === 'sochi_door') {
          const roomMatch = data.label.match(/\d+/);
          const rNum = roomMatch ? roomMatch[0] : '';
          const isOpen = this.sochiDoorOpen[data.index];
          this.hoveredTarget = {
            type: 'sochi_door',
            index: data.index,
            label: en
              ? `Room ${rNum} Door (${isOpen ? 'Close' : 'Open'})`
              : `Дверь номера ${rNum} (${isOpen ? 'закрыть' : 'открыть'})`,
          };
        } else if (data.type === 'sochi_restaurant') {
          this.hoveredTarget = {
            type: 'sochi_restaurant',
            label: en ? 'Restaurant Priboy (Order lunch)' : 'Ресторан «Прибой» (заказать обед)',
          };
        } else if (data.type === 'sochi_shell') {
          const isStar = this.sochi.collectibleKinds[data.index] === 'starfish';
          this.hoveredTarget = {
            type: 'sochi_shell',
            index: data.index,
            label: isStar
              ? en
                ? 'Red Starfish (Collect)'
                : 'Красная морская звезда (подобрать)'
              : en
                ? 'Seashell (Collect)'
                : 'Ракушка (подобрать)',
          };
        } else if (data.type === 'sochi_bed') {
          const roomTag = this.sochiHeightOffset >= 1.8 ? '№202' : '№103';
          const roomTagEn = this.sochiHeightOffset >= 1.8 ? '#202' : '#103';
          this.hoveredTarget = {
            type: 'sochi_bed',
            label: en ? `VIP Suite ${roomTagEn} Bed (Sleep until morning)` : `VIP-кровать люкса ${roomTag} (поспать)`,
          };
        } else if (data.type === 'sochi_return') {
          this.hoveredTarget = {
            type: 'sochi_return',
            label: en ? 'Transfer Stand (Return to Station)' : 'Трансфер (вернуться к переезду)',
          };
        } else {
          this.hoveredTarget = data;
        }
        return;
      }
    }
    this.hoveredTarget = null;
  }

  private refreshMonitorAndClock(force: boolean): void {
    const formatted = formatInGameTime(this.state.timeSec);
    if (!force && formatted === this.lastClockMinute && !this.monitorAlertText) return;
    this.lastClockMinute = formatted;
    const isWeekend = this.state.dayCount % 7 >= 5;
    const tracksRemoved = this.state.upgrades.remove_railway >= 1;
    this.cabin.updateClockScreen(this.state.dayCount, formatted, this.language);
    if (force) {
      this.cabin.updateCalendarScreen(this.state.dayCount, this.language);
    }
    this.cabin.updateMonitorScreen(
      this.state.dayCount,
      formatted,
      isWeekend,
      this.state.schedule,
      this.monitorAlertText,
      this.language,
      tracksRemoved,
      tracksRemoved
        ? {
            plots: this.getGardenPlots(),
            basketCrops: this.state.basketCrops ?? 0,
            basketMushrooms: this.state.basketMushrooms ?? 0,
            tasks: this.state.homesteadTasks ?? [],
            shashlikOrder: this.shashlikOrder,
          }
        : undefined,
    );
  }

  private pushHudSnapshot(): void {
    const weekdayIdx = this.state.dayCount % 7;
    const isWeekend = weekdayIdx >= 5;
    const tracksRemoved = this.state.upgrades.remove_railway >= 1;
    const hour = getInGameHour(this.state.timeSec);
    const isNight = this.location === 'sochi' ? false : hour < 6.0 || hour >= 18.0;

    let nextTrain: ScheduledTrain | null = null;
    let nextEtaGameMins: number | null = null;
    if (!tracksRemoved) {
      for (const tr of this.state.schedule) {
        if (tr.status !== 'passed') {
          if (tr.isSurprise && !tr.warnedHour && tr.status === 'scheduled') {
            continue;
          }
          nextTrain = tr;
          const diffSec = Math.max(0, tr.arrivalSec - this.state.timeSec);
          nextEtaGameMins = Math.round((diffSec / DAY_CYCLE_REAL_SECONDS) * 24 * 60);
          break;
        }
      }
    }

    const active = tracksRemoved
      ? undefined
      : this.state.schedule.find((t) => t.status === 'approaching' || t.status === 'passing');

    this.callbacks.onHudUpdate({
      dayCount: this.state.dayCount,
      augustDay: getAugustDay(this.state.dayCount),
      dayName: (this.language === 'en' ? WEEKDAY_NAMES_EN : WEEKDAY_NAMES)[weekdayIdx],
      isWeekend,
      isNight,
      isSunny: this.isSunnyDay(this.location === 'station' && this.rainTimeLeft > 0),
      isRaining: this.location === 'station' && this.rainTimeLeft > 0,
      formattedTime: formatInGameTime(this.state.timeSec),
      timeSec: this.state.timeSec,
      money: this.state.money,
      reputation: this.state.reputation,
      barrierDown: this.gate.isDownTarget,
      barrierProgress: this.gate.progress,
      isSeated: this.isSeated,
      isOnLounger: this.isOnLounger,
      isSwimming: this.isSwimming,
      isOutside: this.location === 'sochi' ? !this.isInsideSochiHotel() : this.isOutsideCabin(),
      location: this.location,
      holdingDogFood: this.holdingDogFood,
      holdingTomato: this.holdingTomato,
      dogFedToday: this.dogFedToday,
      nearConsole: this.isNearConsole(),
      activeTrainName: active
        ? `${localizeTrainCode(active.code, this.language)} ${localizeTrainRoute(active.routeName, this.language)}`
        : null,
      activeTrainProgress: active
        ? active.status === 'passing'
          ? this.language === 'en'
            ? 'Crossing'
            : 'Проходит переезд'
          : this.language === 'en'
            ? 'Approaching'
            : 'Приближается'
        : null,
      nextTrain,
      nextTrainEtaGameMins: nextEtaGameMins,
      schedule: tracksRemoved ? [] : this.state.schedule.map((s) => ({ ...s })),
      upgrades: { ...this.state.upgrades },
      stats: { ...this.state.stats },
      hoveredTarget: this.hoveredTarget,
      pointerLocked: this.pointerLocked,
      fridgeOpen: this.fridgeOpen,
      driversAngryCount: this.lastAngryCount,
      canSleep: this.getSleepEligibility().canSleep,
      radioStation: this.radioStation,
      postmanWaiting: this.postmanWaiting,
      eerieNoteWaiting: this.eerieNoteWaiting,
      coffeeSprintSec: Math.ceil(this.coffeeSprintTimer),
      privatizationUnlocked: Boolean(this.state.privatizationUnlocked),
      gardenPlots: this.getGardenPlots().map((p) => ({ ...p })),
      basketCrops: this.state.basketCrops ?? 0,
      basketMushrooms: this.state.basketMushrooms ?? 0,
      homesteadTasks: (this.state.homesteadTasks ?? []).map((t) => ({ ...t })),
      shashlikOrder: { ...this.shashlikOrder },
      shellsCollected: this.sochiShellVisible.filter((v) => !v).length,
      shellsTotal: this.sochi.collectibleCount,
      flashlightOn: this.flashlightOn,
      cellarFindsCount: (this.state.cellarFinds ?? []).length,
      cellarFindsTotal: CELLAR_FINDS.length,
      holdingSniper: this.holdingWeapon === 'sniper',
      sniperScoped: this.sniperScoped && this.holdingWeapon === 'sniper',
      holdingPistol: this.holdingWeapon === 'pistol',
      holdingDualPistols: this.holdingWeapon === 'dual_pistols',
      playerHp: Math.round(this.playerHp),
      ninjaHp: Math.round(
        this.deathNinjas.reduce((acc, n) => {
          if (!n.rig.active) return acc;
          const futureHp = n.rig.stage === 0 ? 87.5 : n.rig.stage === 1 ? 37.5 : n.rig.stage === 2 ? 12.5 : 0;
          return acc + (Math.max(0, n.hp) + futureHp) / 1.875;
        }, 0),
      ),
      ninjaMaxHp: Math.max(1, this.cheats.deathRaceCount) * 100,
      ninjasAlive: this.deathNinjas.filter((n) => n.rig.active).length,
      ninjasTotal: Math.max(1, this.cheats.deathRaceCount),
      cheats: { ...this.cheats },
    });
  }

  private buildNinjaObstacles(isSochi: boolean): NinjaObstacleBox[] {
    if (isSochi) {
      const obs: NinjaObstacleBox[] = [
        // Hotel perimeter walls (solid when outside; when inside allow courtyard/interior wall layout)
        ...(this.isInsideSochiHotel()
          ? [
              { minX: -13.65, maxX: -2.4, minZ: 16.35, maxZ: 16.65 },
              { minX: 0.4, maxX: 6.0, minZ: 16.35, maxZ: 16.65 },
              { minX: 8.4, maxX: 11.65, minZ: 16.35, maxZ: 16.65 },
              { minX: -13.65, maxX: 11.65, minZ: 29.35, maxZ: 29.68 },
              { minX: -13.65, maxX: -13.35, minZ: 16.4, maxZ: 29.65 },
              { minX: 11.35, maxX: 11.65, minZ: 16.4, maxZ: 29.65 },
              { minX: -3.72, maxX: -2.58, minZ: 18.35, maxZ: 21.25 },
              { minX: 8.78, maxX: 10.12, minZ: 18.4, maxZ: 24.0 },
            ]
          : [{ minX: -13.65, maxX: 11.65, minZ: 16.35, maxZ: 29.68 }]),
        // Beach Bar «Черноморье»
        { minX: 15.05, maxX: 19.4, minZ: 5.95, maxZ: 10.9 },
        // Beach Volleyball Net
        { minX: -21.6, maxX: -16.8, minZ: 6.65, maxZ: 6.95 },
        // 7 Beach Loungers
        ...this.sochi.loungerPositions.map((lp) => ({
          minX: lp.x - 0.5,
          maxX: lp.x + 0.5,
          minZ: lp.z - 1.0,
          maxZ: lp.z + 1.0,
        })),
        // Promenade Benches & Light Poles
        ...[-14, -7.5, 2.2, 13.5].map((bx) => ({
          minX: bx - 0.78,
          maxX: bx + 0.78,
          minZ: 12.8,
          maxZ: 13.4,
        })),
        ...[-18, -6, 6, 18].map((lx) => ({
          minX: lx - 0.16,
          maxX: lx + 0.16,
          minZ: 12.4,
          maxZ: 12.7,
        })),
        // Palm Tree Trunks
        ...SOCHI_PALM_COORDS.map(([px, pz]) => ({
          minX: px - 0.28,
          maxX: px + 0.28,
          minZ: pz - 0.28,
          maxZ: pz + 0.28,
        })),
      ];
      return obs;
    }

    const tracksRemoved = this.state.upgrades.remove_railway >= 1;
    const activeAugDay = getAugustDay(this.state.dayCount);
    const obs: NinjaObstacleBox[] = [
      // Station Duty Cabin
      { minX: -9.85, maxX: -4.55, minZ: 4.1, maxZ: 8.45 },
      // Outdoor Doghouse shelter
      this.state.upgrades.dog_house >= 3
        ? { minX: -11.35, maxX: -10.1, minZ: 9.48, maxZ: 10.62 }
        : { minX: -11.08, maxX: -10.38, minZ: 9.7, maxZ: 10.4 },
      // Street Lamp & Single East Crosswalk Sign Post
      { minX: 4.3, maxX: 4.7, minZ: -4.6, maxZ: -4.2 },
      { minX: 3.93, maxX: 4.17, minZ: 10.38, maxZ: 10.62 },
    ];

    if (this.state.upgrades.banya >= 1) {
      obs.push({ minX: -14.1, maxX: -11.45, minZ: 5.4, maxZ: 8.2 });
    }
    if (this.state.upgrades.pool >= 1) {
      obs.push(
        { minX: -6.96, maxX: -4.34, minZ: 10.74, maxZ: 14.46 },
        { minX: -7.76, maxX: -7.04, minZ: 12.24, maxZ: 13.84 },
      );
    }
    if (this.state.upgrades.yard_decor >= 1) {
      obs.push({ minX: -6.4, maxX: -5.1, minZ: 8.44, maxZ: 8.92 });
    }
    if (this.state.upgrades.yard_decor >= 2 && this.state.upgrades.privatization < 1) {
      obs.push({ minX: -12.0, maxX: -11.8, minZ: 8.8, maxZ: 13.2 });
    }
    if (tracksRemoved) {
      obs.push(
        { minX: -9.58, maxX: -8.72, minZ: 12.2, maxZ: 13.0 },
        { minX: -5.06, maxX: -4.34, minZ: 9.15, maxZ: 10.35 },
      );
    } else {
      // Crossing pedestals
      obs.push(
        { minX: -4.3, maxX: -3.5, minZ: 1.95, maxZ: 2.65 },
        { minX: 3.5, maxX: 4.3, minZ: -2.65, maxZ: -1.95 },
      );
      // Station concrete platforms
      if (this.stationHeightOffset < 0.45) {
        for (const px of [-26, 20]) {
          obs.push({ minX: px - 9.6, maxX: px + 9.6, minZ: 1.48, maxZ: 3.82 });
        }
      }
      if (this.stationHeightOffset < 4.5) {
        obs.push(...this.trains.getActiveColliders());
      }
    }

    if (this.state.upgrades.privatization >= 1) {
      obs.push(
        { minX: -15.35, maxX: -15.05, minZ: 3.5, maxZ: 16.3 },
        { minX: -15.35, maxX: -4.05, minZ: 3.45, maxZ: 3.75 },
        { minX: -4.3, maxX: -4.0, minZ: 3.5, maxZ: 16.3 },
        { minX: -15.35, maxX: -13.3, minZ: 16.05, maxZ: 16.35 },
        { minX: -10.9, maxX: -4.05, minZ: 16.05, maxZ: 16.35 },
      );
      if (!this.yardGateOpen) {
        obs.push({ minX: -13.4, maxX: -10.8, minZ: 16.05, maxZ: 16.35 });
      }
    }

    if (this.state.upgrades.toll_road >= 1) {
      obs.push(
        { minX: -4.75, maxX: -3.85, minZ: 2.85, maxZ: 3.55 },
        { minX: 3.85, maxX: 4.25, minZ: 2.95, maxZ: 3.45 },
      );
    }

    // Overpass bridge piers & ground-level stair blocks
    for (const bx of [-38, 34]) {
      if (this.stationHeightOffset < 4.5) {
        for (const pxOff of [-1.05, 1.05]) {
          for (const pz of [-4.95, 4.95]) {
            obs.push({
              minX: bx + pxOff - 0.22,
              maxX: bx + pxOff + 0.22,
              minZ: pz - 0.25,
              maxZ: pz + 0.25,
            });
          }
        }
      }
      if (this.stationHeightOffset < 0.45) {
        obs.push(
          { minX: bx - 1.0, maxX: bx + 1.0, minZ: 10.4, maxZ: 12.95 },
          { minX: bx - 1.0, maxX: bx + 1.0, minZ: -12.95, maxZ: -10.4 },
        );
      }
    }

    if (activeAugDay === 9) {
      obs.push(
        { minX: 6.3, maxX: 8.7, minZ: -10.5, maxZ: -8.5 },
        { minX: 10.3, maxX: 12.1, minZ: -13.8, maxZ: -11.2 },
        { minX: 6.5, maxX: 9.1, minZ: -16.2, maxZ: -14.8 },
      );
    } else if (activeAugDay === 10) {
      obs.push(
        { minX: -17.85, maxX: -9.15, minZ: -20.92, maxZ: -20.48 },
        { minX: -17.85, maxX: -17.35, minZ: -20.92, maxZ: -10.12 },
        { minX: -9.65, maxX: -9.15, minZ: -20.92, maxZ: -10.12 },
        { minX: -17.85, maxX: -14.8, minZ: -10.48, maxZ: -10.12 },
        { minX: -12.2, maxX: -9.15, minZ: -10.48, maxZ: -10.12 },
      );
    }

    obs.push(...this.traffic.getColliders());
    for (let i = 0; i < STATION_TREE_COORDS.length; i++) {
      const [tx, tz, sc] = STATION_TREE_COORDS[i];
      const r = 0.42 * sc;
      obs.push({ minX: tx - r, maxX: tx + r, minZ: tz - r, maxZ: tz + r });
    }
    for (let i = 0; i < STATION_VILLAGE_HUTS.length; i++) {
      const h = STATION_VILLAGE_HUTS[i];
      const hw = 2.75 * h.scale;
      const hd = 2.15 * h.scale;
      const c = Math.abs(Math.cos(h.rotY));
      const s = Math.abs(Math.sin(h.rotY));
      const ex = hw * c + hd * s;
      const ez = hw * s + hd * c;
      obs.push({ minX: h.x - ex, maxX: h.x + ex, minZ: h.z - ez, maxZ: h.z + ez });
    }
    return obs;
  }

  private spawnDeathNinjaSquad(rawCount: number): void {
    const count = Math.max(1, Math.min(10, Math.round(rawCount)));
    const isSochi = this.location === 'sochi';
    const bounds = isSochi
      ? { minX: -22.0, maxX: 22.0, minZ: 2.0, maxZ: 27.5 }
      : { minX: -46.0, maxX: 46.0, minZ: -32.0, maxZ: 32.0 };
    const obstacles = this.buildNinjaObstacles(isSochi);
    const baseX = isSochi
      ? this.playerPos.x >= 0
        ? -17.5
        : 17.5
      : this.playerPos.x >= 0
        ? -24.0
        : 24.0;
    const baseZ = isSochi ? 5.5 : 16.0;

    for (let i = 0; i < this.deathNinjas.length; i++) {
      const entry = this.deathNinjas[i];
      if (i < count) {
        const col = (i % 5) - Math.min(count - 1, 4) * 0.5;
        const row = Math.floor(i / 5);
        const sx = THREE.MathUtils.clamp(baseX + row * (baseX > 0 ? 3.2 : -3.2), bounds.minX, bounds.maxX);
        const sz = THREE.MathUtils.clamp(baseZ + col * 3.2, bounds.minZ, bounds.maxZ);
        entry.hp = 100;
        entry.rig.setActive(true, sx, 0, sz, obstacles);
      } else {
        entry.hp = 0;
        entry.rig.setActive(false);
      }
    }
  }

  public setCheats(next: Partial<CheatsState>): void {
    const prevInfinite = this.cheats.infiniteMoney;
    const prevBear = this.cheats.bearCompanion;
    const prevZombie = this.cheats.zombieInvasion;
    const prevDeathRace = this.cheats.deathRace;
    const prevDeathRaceCount = this.cheats.deathRaceCount;

    const merged: CheatsState = { ...this.cheats, ...next };
    merged.deathRaceCount = Math.max(1, Math.min(10, Math.round(merged.deathRaceCount || 1)));
    this.cheats = merged;

    if (this.cheats.infiniteMoney !== prevInfinite) {
      if (this.cheats.infiniteMoney) {
        this.preCheatMoney = this.state.money;
        this.state.money = 999_999_999;
      } else {
        this.state.money = this.preCheatMoney;
      }
      saveGameProgress(this.state);
    }

    if (this.cheats.bearCompanion !== prevBear) {
      this.env.setBearMode(this.cheats.bearCompanion);
    }

    if (this.cheats.zombieInvasion !== prevZombie) {
      this.env.setZombieInvasion(this.cheats.zombieInvasion);
      this.sochi.setZombieInvasion(this.cheats.zombieInvasion);
      if (this.cheats.zombieInvasion) {
        if (!this.cheats.deathRace && this.holdingWeapon === 'none') {
          this.equipWeapon('pistol');
        }
        this.notify(
          this.language === 'en'
            ? 'Zombie Invasion started! You are immortal — use the Pistol ([1]) or Rifle ([2]). Aim for headshots!'
            : 'Нашествие зомби! Вы бессмертны — пистолет ([1]) в руках, в голову с 1 выстрела, в тело с 3.',
          'warning',
        );
      } else if (this.holdingWeapon === 'pistol') {
        this.equipWeapon('none');
      }
    }

    if (this.cheats.deathRace !== prevDeathRace) {
      if (this.cheats.deathRace) {
        this.playerHp = 100;
        this.playerHitGraceTimer = 0;
        this.ninjaSlashSoundTimer = 0;
        this.dualAutoFireTimer = 0;

        if (this.isSeated) {
          this.standUpFromChair();
        }
        if (this.isOnLounger) {
          this.standUpFromLounger();
        }
        if (this.isSwimming) {
          this.exitPool();
        }

        if (this.location === 'sochi') {
          if (this.isInsideSochiHotel()) {
            this.sochiHeightOffset = 0;
            this.playerPos.set(0, 1.66, 13.0);
          }
        } else {
          // Ensure player starts outside cabin so the giant 3.64m samurais can chase cleanly
          if (
            this.playerPos.x >= -9.85 &&
            this.playerPos.x <= -4.45 &&
            this.playerPos.z >= 4.0 &&
            this.playerPos.z <= 8.5
          ) {
            this.exteriorDoorOpen = true;
            this.cabin.setExteriorDoorOpen(true);
            this.stationHeightOffset = 0;
            this.playerPos.set(-7.35, 1.56, 11.4);
          }
        }

        this.spawnDeathNinjaSquad(this.cheats.deathRaceCount);
        this.equipWeapon('dual_pistols');
        const cnt = this.cheats.deathRaceCount;
        this.notify(
          this.language === 'en'
            ? `RACE AGAINST DEATH! 3× sprint active, dual pistols equipped — defeat ${cnt} giant black ${cnt === 1 ? 'samurai' : 'samurais'}!`
            : `НА ПЕРЕГОНКИ СО СМЕРТЬЮ! Бег ×3 и 2 пистолета в руках — убейте самураев (${cnt} шт.)!`,
          'danger',
        );
      } else {
        this.deathNinjas.forEach((n) => {
          n.hp = 100;
          n.rig.setActive(false);
        });
        this.playerHp = 100;
        if (this.holdingWeapon === 'dual_pistols') {
          this.equipWeapon(this.cheats.zombieInvasion ? 'pistol' : 'none');
        }
      }
    } else if (this.cheats.deathRace && this.cheats.deathRaceCount !== prevDeathRaceCount) {
      this.spawnDeathNinjaSquad(this.cheats.deathRaceCount);
      this.notify(
        this.language === 'en'
          ? `Spawned ${this.cheats.deathRaceCount} black samurais!`
          : `Количество чёрных самураев обновлено: ${this.cheats.deathRaceCount} шт.!`,
        'warning',
      );
    }

    this.pushHudSnapshot();
  }

  public getCheats(): CheatsState {
    return { ...this.cheats };
  }

  private rebuildAug12GhostSchedule(): void {
    const augDay = getAugustDay(this.state.dayCount);
    if (augDay !== 12) {
      this.ghostSchedule = [];
      return;
    }
    const tracksRemoved = this.state.upgrades.remove_railway >= 1;
    const kinds: ScheduledTrain['kind'][] = ['passenger', 'freight', 'express'];
    const midTimes: number[] = [];

    if (!tracksRemoved && this.state.schedule.length >= 2) {
      for (let i = 0; i < this.state.schedule.length - 1; i++) {
        const a = this.state.schedule[i];
        const b = this.state.schedule[i + 1];
        if (b.arrivalSec - a.arrivalSec >= 24) {
          midTimes.push(Math.round((a.arrivalSec + b.arrivalSec) * 0.5));
        }
      }
    }
    if (midTimes.length === 0) {
      midTimes.push(115, 230, 345, 465);
    }

    this.ghostSchedule = midTimes.map((tSec, idx) => ({
      id: `ghost-${this.state.dayCount}-${idx}`,
      code: `ПЗ-0${idx + 1}`,
      routeName: this.language === 'en' ? 'Ghost Train' : 'Поезд-призрак',
      direction: idx % 2 === 0 ? 1 : -1,
      kind: kinds[idx % kinds.length],
      carCount: 5 + (idx % 4),
      speed: 13.5 + (idx % 3) * 1.4,
      arrivalSec: tSec,
      status: tSec < this.state.timeSec - 8 ? 'passed' : 'scheduled',
      warnedHour: true,
      announcedPA: true,
      isGhost: true,
    }));
  }

  public jumpToAugustDay(augDay: number): void {
    const targetDay = Math.max(1, Math.min(30, Math.round(augDay)));
    if (this.location !== 'station') {
      this.applyLocationState('station', false);
      this.state.currentLocation = 'station';
      this.playerPos.set(-6.45, 1.68, 5.8);
    }
    this.trains.clearAll();
    this.gate.setDown(false);
    this.rainTimeLeft = 0;
    this.lightningFlash = 0;
    this.aug6FireworksStarted = false;
    this.env.resetAug6VillageState();
    this.gypsyStealTimer = 0.7;
    this.pennywiseLaughTimer = 0;
    this.wolfHowlTimer = 4.0;
    this.monitorAlertText = null;

    this.state.dayCount = targetDay - 1;
    this.state.timeSec = 168.75; // 06:45 morning so the whole selected day plays forward naturally
    this.prevHour = getInGameHour(this.state.timeSec);
    this.pendingTomorrowSchedule = null;
    const tracksRemoved = this.state.upgrades.remove_railway >= 1;
    this.state.schedule = tracksRemoved ? [] : generateDailySchedule(this.state.dayCount, false);

    this.env.setAugustDay(targetDay);
    this.applyWeatherForDay(targetDay);
    this.rebuildAug12GhostSchedule();
    const hr = getInGameHour(this.state.timeSec);
    this.updateSkyAndLighting(hr, hr < 6.0 || hr >= 18.0, this.rainTimeLeft > 0);
    this.refreshMonitorAndClock(true);
    saveGameProgress(this.state);
    this.pushHudSnapshot();

    const dateStr = formatAugustDate(this.state.dayCount, this.language);
    this.notify(
      this.language === 'en'
        ? `Cheat: switched to ${dateStr} (${WEEKDAY_NAMES_EN[this.state.dayCount % 7]}). Days continue normally from here.`
        : `Чит: открыт день ${dateStr} (${WEEKDAY_NAMES[this.state.dayCount % 7]}). Дальше дни пойдут по порядку!`,
      'info',
    );
  }

  private equipWeapon(mode: 'none' | 'sniper' | 'pistol' | 'dual_pistols'): void {
    if (mode === 'sniper' && this.state.upgrades.bird_rifle < 1) return;
    if (mode === 'pistol' && !this.cheats.zombieInvasion) return;
    if (mode === 'dual_pistols' && !this.cheats.deathRace) return;
    this.holdingWeapon = mode;
    if (mode !== 'none') {
      this.holdingDogFood = false;
      this.holdingTomato = false;
    }
    if (mode !== 'sniper') {
      this.sniperScoped = false;
    }
    this.cabin.setSniperPropVisible(
      this.state.upgrades.bird_rifle >= 1 && mode !== 'sniper',
    );
    this.pistolViewGroup.visible = mode === 'pistol' || mode === 'dual_pistols';
    this.pistolLeftViewGroup.visible = mode === 'dual_pistols';
    this.sniperViewGroup.visible = mode === 'sniper' && !this.sniperScoped;
    if (mode !== 'none' && !this.paused && !this.pointerLocked) {
      this.requestPointerLock();
    }
    this.pushHudSnapshot();
  }

  private toggleSniperScope(): void {
    if (this.holdingWeapon !== 'sniper') return;
    this.sniperScoped = !this.sniperScoped;
    this.sniperViewGroup.visible = !this.sniperScoped;
    this.audio.playClick();
    this.pushHudSnapshot();
  }

  private fireHeldWeapon(): void {
    if (this.holdingWeapon === 'none') return;
    this.audio.init();
    this.raycaster.setFromCamera(this.screenCenter, this.camera);

    if (this.holdingWeapon === 'sniper') {
      this.audio.playSniperShot();
      this.weaponRecoil = 1.0;
      this.weaponMuzzleTimer = 0.06;
      this.pitch = THREE.MathUtils.clamp(this.pitch + 0.032, -1.15, 1.15);

      if (this.location === 'station') {
        const birdRes = this.env.shootWireBird(this.raycaster.ray);
        if (birdRes.hit) {
          this.audio.playGoreSplat();
          this.state.reputation = Math.max(0, this.state.reputation - 1);
          this.checkReputationConsequences();
          saveGameProgress(this.state);
          this.notify(
            this.language === 'en'
              ? 'Direct hit on a wire bird — gore everywhere! (-1% reputation)'
              : 'Попадание по птице на проводах! Птица разлетелась на ошмётки (-1% репутации).',
            'danger',
          );
          this.pushHudSnapshot();
          return;
        }

        const augRes = this.env.shootAugNpc(this.raycaster.ray);
        if (augRes.hit) {
          this.audio.playGoreSplat();
          const msg =
            augRes.kind === 'gypsy'
              ? this.language === 'en'
                ? 'Gypsy blasted into bits!'
                : 'Цыган разлетелся на ошмётки!'
              : augRes.kind === 'goose'
                ? this.language === 'en'
                  ? 'Goose shredded into feathers and gore!'
                  : 'Гусь разлетелся на перья и ошмётки!'
                : this.language === 'en'
                  ? 'Old babka blasted to pieces!'
                  : 'Бабка разлетелась в мелкий фарш!';
          this.notify(msg, 'warning');
          this.pushHudSnapshot();
          return;
        }
      }

      if (this.cheats.zombieInvasion) {
        const zRes =
          this.location === 'sochi'
            ? this.sochi.shootZombie(this.raycaster.ray, true)
            : this.env.shootZombie(this.raycaster.ray, true);
        if (zRes.hit) {
          this.audio.playGoreSplat();
        }
      }
      return;
    }

    if (this.holdingWeapon === 'pistol' || this.holdingWeapon === 'dual_pistols') {
      this.audio.playPistolShot();
      if (this.holdingWeapon === 'dual_pistols') {
        if (this.dualNextSide === 'right') {
          this.weaponRecoil = 0.72;
          this.weaponMuzzleTimer = 0.05;
          this.dualNextSide = 'left';
        } else {
          this.weaponRecoilL = 0.72;
          this.weaponMuzzleTimerL = 0.05;
          this.dualNextSide = 'right';
        }
        this.pitch = THREE.MathUtils.clamp(this.pitch + 0.01, -1.15, 1.15);
      } else {
        this.weaponRecoil = 0.65;
        this.weaponMuzzleTimer = 0.05;
        this.pitch = THREE.MathUtils.clamp(this.pitch + 0.015, -1.15, 1.15);
      }

      if (this.cheats.deathRace) {
        let bestIdx = -1;
        let bestDistSq = Infinity;
        let bestDamage = 0;

        for (let i = 0; i < this.deathNinjas.length; i++) {
          const entry = this.deathNinjas[i];
          if (!entry.rig.active) continue;
          const hitRes = entry.rig.checkShotHit(this.raycaster.ray);
          if (hitRes.hit) {
            const distSq = this.raycaster.ray.origin.distanceToSquared(hitRes.point);
            if (distSq < bestDistSq) {
              bestDistSq = distSq;
              bestIdx = i;
              bestDamage = hitRes.damage;
            }
          }
        }

        if (bestIdx !== -1) {
          this.audio.playGoreSplat();
          const hitNinja = this.deathNinjas[bestIdx];
          hitNinja.hp = Math.max(0, hitNinja.hp - bestDamage);
          if (hitNinja.hp <= 0) {
            if (hitNinja.rig.stage < 3) {
              const nextStage = (hitNinja.rig.stage + 1) as 1 | 2 | 3;
              hitNinja.hp = hitNinja.rig.getMaxHpForStage(nextStage);
              hitNinja.rig.advanceStage(nextStage);
              this.audio.playKatanaSlash();
              const spdMult = hitNinja.rig.getSpeedMultiplier();
              const sizeStr = nextStage === 1 ? '×2' : nextStage === 2 ? '×4' : '×8';
              this.notify(
                this.language === 'en'
                  ? `Samurai shrank ${sizeStr} smaller & accelerated to ${spdMult}× speed!`
                  : `Самурай уменьшился в ${sizeStr} и ускорился до ×${spdMult}!`,
                'warning',
              );
            } else {
              hitNinja.rig.triggerDeathBurst();
              const remaining = this.deathNinjas.filter((n) => n.rig.active).length;
              if (remaining === 0) {
                this.pushHudSnapshot();
                this.notify(
                  this.language === 'en'
                    ? 'All samurais eliminated! Race Against Death turned off.'
                    : 'Все чёрные самураи полностью повержены! Чит «На перегонки со смертью» выключился.',
                  'success',
                );
                this.setCheats({ deathRace: false });
                return;
              }
              this.notify(
                this.language === 'en'
                  ? `Samurai permanently defeated! Remaining: ${remaining}`
                  : `Самурай добит окончательно! Осталось: ${remaining}`,
                'success',
              );
            }
          }
          this.pushHudSnapshot();
        }
      }

      if (this.cheats.zombieInvasion) {
        const zRes =
          this.location === 'sochi'
            ? this.sochi.shootZombie(this.raycaster.ray, false)
            : this.env.shootZombie(this.raycaster.ray, false);
        if (zRes.hit) {
          this.audio.playGoreSplat();
        }
      }
    }
  }

  private buildWeaponViewmodels(): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const trackW = <T extends { dispose: () => void }>(item: T): T => {
      this.weaponDisposables.push(item);
      return item;
    };

    const metalTex = trackW(createBrushedMetalTexture('#455061', 5.5, 5.5, maxAniso));
    const metalBump = trackW(createBrushedMetalBumpTexture(5.5, 5.5, maxAniso));
    const chromeTex = trackW(createBrushedMetalTexture('#b7c2d0', 5.0, 5.0, maxAniso));
    const frameTex = trackW(createPlasticTexture('#242b36', false, 6.0, 6.0, maxAniso));
    const frameBump = trackW(createPlasticBumpTexture(false, 6.0, 6.0, maxAniso));
    const knurlTex = trackW(createPlasticTexture('#1d1a18', true, 10.0, 10.0, maxAniso));
    const knurlBump = trackW(createPlasticBumpTexture(true, 10.0, 10.0, maxAniso));
    const rifleWoodTex = trackW(createWoodTexture('walnut', 2.0, 2.0, maxAniso));
    const rifleWoodBump = trackW(createWoodBumpTexture(2.0, 2.0, maxAniso));

    const slideSteelMat = trackW(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: metalTex,
        bumpMap: metalBump,
        bumpScale: 0.008,
        metalness: 0.84,
        roughness: 0.27,
        envMapIntensity: 1.25,
      }),
    );
    const chromeSteelMat = trackW(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: chromeTex,
        bumpMap: metalBump,
        bumpScale: 0.005,
        metalness: 0.92,
        roughness: 0.18,
        envMapIntensity: 1.35,
      }),
    );
    const polymerFrameMat = trackW(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: frameTex,
        bumpMap: frameBump,
        bumpScale: 0.007,
        metalness: 0.24,
        roughness: 0.6,
      }),
    );
    const knurlGripMat = trackW(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: knurlTex,
        bumpMap: knurlBump,
        bumpScale: 0.015,
        metalness: 0.12,
        roughness: 0.78,
      }),
    );
    const darkBoreMat = trackW(
      new THREE.MeshStandardMaterial({
        color: 0x07090d,
        metalness: 0.25,
        roughness: 0.92,
      }),
    );
    const sightTritiumMat = trackW(
      new THREE.MeshBasicMaterial({
        color: 0x6ee7b7,
      }),
    );
    const rifleWoodMat = trackW(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: rifleWoodTex,
        bumpMap: rifleWoodBump,
        bumpScale: 0.012,
        roughness: 0.62,
        metalness: 0.05,
      }),
    );
    const gunGlassMat = trackW(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        metalness: 0.92,
        roughness: 0.1,
        envMapIntensity: 1.4,
      }),
    );
    const flashMat = trackW(
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
    );

    // Sculpted Slide cross-section (chamfered top shoulders) extruded along Z
    const slideShape = new THREE.Shape();
    slideShape.moveTo(-0.021, 0.0);
    slideShape.lineTo(0.021, 0.0);
    slideShape.lineTo(0.021, 0.032);
    slideShape.lineTo(0.014, 0.044);
    slideShape.lineTo(-0.014, 0.044);
    slideShape.lineTo(-0.021, 0.032);
    slideShape.closePath();
    const slideGeo = trackW(
      new THREE.ExtrudeGeometry(slideShape, {
        depth: 0.256,
        bevelEnabled: true,
        bevelThickness: 0.0035,
        bevelSize: 0.0025,
        bevelSegments: 2,
      }),
    );
    slideGeo.translate(0, 0, -0.145);

    // Lower receiver / dust-cover frame with beveled beaver-tail tang
    const frameShape = new THREE.Shape();
    frameShape.moveTo(-0.02, -0.026);
    frameShape.lineTo(0.02, -0.026);
    frameShape.lineTo(0.02, 0.0);
    frameShape.lineTo(-0.02, 0.0);
    frameShape.closePath();
    const frameGeo = trackW(
      new THREE.ExtrudeGeometry(frameShape, {
        depth: 0.244,
        bevelEnabled: true,
        bevelThickness: 0.003,
        bevelSize: 0.0025,
        bevelSegments: 2,
      }),
    );
    frameGeo.translate(0, 0, -0.138);

    // Hollow Trigger Guard loop (YZ side silhouette extruded along X)
    const guardShape = new THREE.Shape();
    guardShape.moveTo(-0.028, 0.0);
    guardShape.lineTo(0.056, 0.0);
    guardShape.lineTo(0.056, -0.046);
    guardShape.lineTo(0.012, -0.048);
    guardShape.quadraticCurveTo(-0.022, -0.048, -0.028, -0.02);
    guardShape.closePath();
    const guardHole = new THREE.Path();
    guardHole.moveTo(-0.016, -0.008);
    guardHole.lineTo(0.046, -0.008);
    guardHole.lineTo(0.046, -0.038);
    guardHole.lineTo(0.012, -0.039);
    guardHole.quadraticCurveTo(-0.012, -0.039, -0.016, -0.018);
    guardHole.closePath();
    guardShape.holes.push(guardHole);
    const guardGeo = trackW(
      new THREE.ExtrudeGeometry(guardShape, {
        depth: 0.016,
        bevelEnabled: true,
        bevelThickness: 0.002,
        bevelSize: 0.0018,
        bevelSegments: 2,
      }),
    );
    // Rotate so XY side silhouette maps onto ZY plane (+X right, +Y up, -Z forward)
    guardGeo.rotateY(Math.PI / 2);
    guardGeo.translate(-0.008, -0.024, 0.002);

    // Curved crescent trigger inside guard
    const triggerShape = new THREE.Shape();
    triggerShape.moveTo(0.0, 0.0);
    triggerShape.lineTo(0.008, 0.0);
    triggerShape.quadraticCurveTo(0.002, -0.018, 0.012, -0.03);
    triggerShape.lineTo(0.004, -0.031);
    triggerShape.quadraticCurveTo(-0.005, -0.016, 0.0, 0.0);
    const triggerGeo = trackW(
      new THREE.ExtrudeGeometry(triggerShape, {
        depth: 0.008,
        bevelEnabled: true,
        bevelThickness: 0.001,
        bevelSize: 0.001,
        bevelSegments: 1,
      }),
    );
    triggerGeo.rotateY(Math.PI / 2);
    triggerGeo.translate(-0.004, -0.028, 0.028);

    // Ergonomic beveled grip body
    const gripShape = new THREE.Shape();
    gripShape.moveTo(-0.02, -0.03);
    gripShape.lineTo(0.02, -0.03);
    gripShape.lineTo(0.018, 0.032);
    gripShape.lineTo(-0.018, 0.032);
    gripShape.closePath();
    const gripGeo = trackW(
      new THREE.ExtrudeGeometry(gripShape, {
        depth: 0.132,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.003,
        bevelSegments: 2,
      }),
    );
    gripGeo.rotateX(Math.PI / 2);
    gripGeo.translate(0, 0.066, 0);

    const gripPanelGeo = trackW(new THREE.BoxGeometry(0.049, 0.105, 0.046));
    const gripBaseGeo = trackW(new THREE.BoxGeometry(0.046, 0.015, 0.074));
    const barrelGeo = trackW(new THREE.CylinderGeometry(0.0115, 0.0115, 0.065, 14));
    const boreGeo = trackW(new THREE.CylinderGeometry(0.0078, 0.0078, 0.012, 12));
    const guideRodGeo = trackW(new THREE.CylinderGeometry(0.006, 0.006, 0.038, 10));
    const serrationGeo = trackW(new THREE.BoxGeometry(0.047, 0.024, 0.0032));
    const ejectionPortGeo = trackW(new THREE.BoxGeometry(0.012, 0.017, 0.052));
    const chamberGeo = trackW(new THREE.BoxGeometry(0.018, 0.018, 0.048));
    const frontSightGeo = trackW(new THREE.BoxGeometry(0.0065, 0.011, 0.014));
    const rearSightEarGeo = trackW(new THREE.BoxGeometry(0.011, 0.011, 0.016));
    const sightDotGeo = trackW(new THREE.SphereGeometry(0.0022, 6, 6));
    const railSlotGeo = trackW(new THREE.BoxGeometry(0.034, 0.006, 0.007));
    const hammerGeo = trackW(new THREE.BoxGeometry(0.011, 0.022, 0.015));
    const controlLeverGeo = trackW(new THREE.BoxGeometry(0.007, 0.011, 0.036));
    const magReleaseGeo = trackW(new THREE.CylinderGeometry(0.0055, 0.0055, 0.008, 8));
    const beaverTailGeo = trackW(new THREE.BoxGeometry(0.026, 0.016, 0.038));

    const buildPistolMeshes = (target: THREE.Group, slideOutGroup: THREE.Group, isLeft: boolean) => {
      const sideSign = isLeft ? -1 : 1;

      // Animated blowback Slide sub-group
      const slideMesh = new THREE.Mesh(slideGeo, slideSteelMat);
      slideOutGroup.add(slideMesh);

      // Exposed ejection port & stainless chamber block
      const portMesh = new THREE.Mesh(ejectionPortGeo, darkBoreMat);
      portMesh.position.set(0.016 * sideSign, 0.032, -0.022);
      const chamberMesh = new THREE.Mesh(chamberGeo, chromeSteelMat);
      chamberMesh.position.set(0.011 * sideSign, 0.031, -0.022);
      slideOutGroup.add(portMesh, chamberMesh);

      // Rear & front slide serrations
      for (let s = 0; s < 6; s++) {
        const sr = new THREE.Mesh(serrationGeo, darkBoreMat);
        sr.position.set(0, 0.018, 0.056 + s * 0.0075);
        slideOutGroup.add(sr);
      }
      for (let s = 0; s < 4; s++) {
        const sf = new THREE.Mesh(serrationGeo, darkBoreMat);
        sf.position.set(0, 0.018, -0.118 + s * 0.0075);
        slideOutGroup.add(sf);
      }

      // Iron sights with tritium dots
      const frontSight = new THREE.Mesh(frontSightGeo, polymerFrameMat);
      frontSight.position.set(0, 0.051, -0.132);
      const frontDot = new THREE.Mesh(sightDotGeo, sightTritiumMat);
      frontDot.position.set(0, 0.0525, -0.125);

      const rearEarL = new THREE.Mesh(rearSightEarGeo, polymerFrameMat);
      rearEarL.position.set(-0.0105, 0.05, 0.102);
      const rearEarR = new THREE.Mesh(rearSightEarGeo, polymerFrameMat);
      rearEarR.position.set(0.0105, 0.05, 0.102);
      const rearDotL = new THREE.Mesh(sightDotGeo, sightTritiumMat);
      rearDotL.position.set(-0.0105, 0.052, 0.11);
      const rearDotR = new THREE.Mesh(sightDotGeo, sightTritiumMat);
      rearDotR.position.set(0.0105, 0.052, 0.11);
      slideOutGroup.add(frontSight, frontDot, rearEarL, rearEarR, rearDotL, rearDotR);

      target.add(slideOutGroup);

      // Fixed Frame + Barrel + Controls + Grip
      const frameMesh = new THREE.Mesh(frameGeo, polymerFrameMat);
      const guardMesh = new THREE.Mesh(guardGeo, polymerFrameMat);
      const triggerMesh = new THREE.Mesh(triggerGeo, chromeSteelMat);
      const beaverMesh = new THREE.Mesh(beaverTailGeo, polymerFrameMat);
      beaverMesh.position.set(0, -0.01, 0.118);
      beaverMesh.rotation.x = 0.18;

      // Under-barrel Picatinny rail notches
      for (let r = 0; r < 3; r++) {
        const rSlot = new THREE.Mesh(railSlotGeo, darkBoreMat);
        rSlot.position.set(0, -0.027, -0.12 + r * 0.016);
        target.add(rSlot);
      }

      // Barrel, dark bore muzzle, and guide rod
      const barrelMesh = new THREE.Mesh(barrelGeo, chromeSteelMat);
      barrelMesh.rotation.x = Math.PI / 2;
      barrelMesh.position.set(0, 0.021, -0.142);

      const boreMesh = new THREE.Mesh(boreGeo, darkBoreMat);
      boreMesh.rotation.x = Math.PI / 2;
      boreMesh.position.set(0, 0.021, -0.171);

      const guideRodMesh = new THREE.Mesh(guideRodGeo, chromeSteelMat);
      guideRodMesh.rotation.x = Math.PI / 2;
      guideRodMesh.position.set(0, -0.008, -0.136);

      // External hammer + side safety & slide stop
      const hammerMesh = new THREE.Mesh(hammerGeo, chromeSteelMat);
      hammerMesh.position.set(0, 0.007, 0.123);
      hammerMesh.rotation.x = -0.5;

      const slideStop = new THREE.Mesh(controlLeverGeo, chromeSteelMat);
      slideStop.position.set(-0.022 * sideSign, -0.006, 0.025);

      const thumbSafety = new THREE.Mesh(controlLeverGeo, chromeSteelMat);
      thumbSafety.position.set(-0.022 * sideSign, -0.002, 0.088);

      const magRelease = new THREE.Mesh(magReleaseGeo, chromeSteelMat);
      magRelease.rotation.z = Math.PI / 2;
      magRelease.position.set(-0.022 * sideSign, -0.036, 0.048);

      // Angled ergonomic grip + knurled side panels + flared mag baseplate
      const gripPivot = new THREE.Group();
      gripPivot.position.set(0, -0.088, 0.072);
      gripPivot.rotation.x = 0.24;

      const gripCore = new THREE.Mesh(gripGeo, polymerFrameMat);
      const gripPanels = new THREE.Mesh(gripPanelGeo, knurlGripMat);
      const magFloor = new THREE.Mesh(gripBaseGeo, slideSteelMat);
      magFloor.position.set(0, -0.074, 0.002);
      gripPivot.add(gripCore, gripPanels, magFloor);

      target.add(
        frameMesh,
        guardMesh,
        triggerMesh,
        beaverMesh,
        barrelMesh,
        boreMesh,
        guideRodMesh,
        hammerMesh,
        slideStop,
        thumbSafety,
        magRelease,
        gripPivot,
      );
    };

    // 1. First-person Right Pistol + Left Pistol (for Zombie Invasion & Dual Pistols)
    this.pistolViewGroup.position.set(0.24, -0.22, -0.44);
    this.pistolRightSlide = new THREE.Group();
    buildPistolMeshes(this.pistolViewGroup, this.pistolRightSlide, false);
    this.pistolViewGroup.visible = false;

    this.pistolLeftViewGroup.position.set(-0.24, -0.22, -0.44);
    this.pistolLeftSlide = new THREE.Group();
    buildPistolMeshes(this.pistolLeftViewGroup, this.pistolLeftSlide, true);
    this.pistolLeftViewGroup.visible = false;

    // 2. First-person Scoped Sniper Rifle (for wire birds + zombies)
    this.sniperViewGroup.position.set(0.27, -0.24, -0.52);
    const sStock = new THREE.Mesh(trackW(new THREE.BoxGeometry(0.056, 0.095, 0.48)), rifleWoodMat);
    sStock.position.set(0, -0.025, 0.12);
    const sCheek = new THREE.Mesh(trackW(new THREE.BoxGeometry(0.058, 0.04, 0.18)), knurlGripMat);
    sCheek.position.set(0, 0.015, 0.22);
    const sReceiver = new THREE.Mesh(trackW(new THREE.BoxGeometry(0.052, 0.068, 0.28)), slideSteelMat);
    sReceiver.position.set(0, 0.015, -0.04);
    const sBolt = new THREE.Mesh(trackW(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 8)), chromeSteelMat);
    sBolt.rotation.z = Math.PI / 2;
    sBolt.position.set(0.036, 0.022, 0.01);
    const sBarrel = new THREE.Mesh(trackW(new THREE.CylinderGeometry(0.015, 0.018, 0.56, 12)), chromeSteelMat);
    sBarrel.rotation.x = Math.PI / 2;
    sBarrel.position.set(0, 0.026, -0.39);
    const sMuzzleBrake = new THREE.Mesh(trackW(new THREE.CylinderGeometry(0.021, 0.021, 0.05, 12)), slideSteelMat);
    sMuzzleBrake.rotation.x = Math.PI / 2;
    sMuzzleBrake.position.set(0, 0.026, -0.66);
    const sScopeTube = new THREE.Mesh(trackW(new THREE.CylinderGeometry(0.026, 0.026, 0.24, 14)), polymerFrameMat);
    sScopeTube.rotation.x = Math.PI / 2;
    sScopeTube.position.set(0, 0.075, -0.06);
    const sScopeLens = new THREE.Mesh(trackW(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 14)), gunGlassMat);
    sScopeLens.rotation.x = Math.PI / 2;
    sScopeLens.position.set(0, 0.075, 0.065);
    this.sniperViewGroup.add(sStock, sCheek, sReceiver, sBolt, sBarrel, sMuzzleBrake, sScopeTube, sScopeLens);
    this.sniperViewGroup.visible = false;

    const flashGeo = trackW(new THREE.OctahedronGeometry(0.046, 0));
    this.weaponMuzzleFlash = new THREE.Mesh(flashGeo, flashMat);
    this.weaponMuzzleFlash.position.set(0.236, -0.194, -0.625);
    this.weaponMuzzleFlash.visible = false;

    this.weaponMuzzleFlashL = new THREE.Mesh(flashGeo, flashMat);
    this.weaponMuzzleFlashL.position.set(-0.236, -0.194, -0.625);
    this.weaponMuzzleFlashL.visible = false;

    this.weaponRigGroup.add(
      this.pistolViewGroup,
      this.pistolLeftViewGroup,
      this.sniperViewGroup,
      this.weaponMuzzleFlash,
      this.weaponMuzzleFlashL,
    );
    this.camera.add(this.weaponRigGroup);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    const dom = this.renderer.domElement;
    dom.removeEventListener('contextmenu', this.onContextMenu);
    dom.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('resize', this.onResize);
    dom.removeEventListener('webglcontextlost', this.onContextLost);

    this.clearActiveTomatoes();
    this.tomatoGeo.dispose();
    this.tomatoMat.dispose();
    this.tomatoStemGeo.dispose();
    this.tomatoStemMat.dispose();
    this.weaponDisposables.forEach((d) => d.dispose());

    this.audio.dispose();
    this.env.dispose();
    this.cabin.dispose();
    this.gate.dispose();
    this.trains.dispose();
    this.traffic.dispose();
    this.sochi.dispose();
    this.cellar.dispose();
    this.deathNinjas.forEach((n) => n.rig.dispose());
    this.skyDome?.dispose();
    this.bloomPass?.dispose();
    this.filmPass?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();

    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
