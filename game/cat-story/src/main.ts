import * as THREE from 'three';
import { buildApartment, type ApartmentWorld } from './apartment';
import { CatAudioEngine } from './audio';
import { createBogeymanSilhouette } from './bogeyman';
import { CatController } from './catController';
import { buildForestLevel, type ForestWorld, type MissingKitten } from './forestLevel';
import { TRANSLATIONS, type Language } from './i18n';
import { buildMeadowLevel, type MeadowKitten, type MeadowWorld } from './meadowLevel';
import { buildMountainLevel, type MountainWorld } from './mountainLevel';
import { OwnerAI } from './ownerAI';
import { DEFAULT_RETRO_SETTINGS, RetroMaterialFactory, RetroPostProcessor } from './retroPipeline';
import {
  buildStreetLevel,
  type StreetFoodPickup,
  type StreetMouse,
  type StreetWorld,
} from './streetLevel';
import { createApartmentTextures, type ApartmentTextures } from './textures';
import type {
  CatNeeds,
  DoorObject,
  EndingType,
  GameLevel,
  GameScreenState,
  HudSnapshot,
  KnockableProp,
  RetroResolution,
  RetroSettings,
  RouteChoice,
  ScratchSpot,
} from './types';

const _rayDir = new THREE.Vector3();
const _toProp = new THREE.Vector3();
const _witchFacePos = new THREE.Vector3();
const _witchCamTarget = new THREE.Vector3();
const _witchStartCam = new THREE.Vector3();

const MICE_TOTAL = 5;
const KITTENS_TOTAL = 3;

export class CatGameEngine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly retroMaterials = new RetroMaterialFactory();
  private readonly retroPost: RetroPostProcessor;
  private readonly fog: THREE.FogExp2;
  private readonly hemi: THREE.HemisphereLight;
  private readonly tunnelLight: THREE.PointLight;
  private readonly tunnelExitLight: THREE.PointLight;
  private readonly livingBulbLight: THREE.PointLight;
  private readonly level1Lights: THREE.PointLight[] = [];
  private readonly menuGroup: THREE.Group;
  private readonly menuEyes: THREE.Group[] = [];
  private readonly audio = new CatAudioEngine();
  private readonly textures: ApartmentTextures;
  private readonly world: ApartmentWorld;
  private streetWorld: StreetWorld | null = null;
  private forestWorld: ForestWorld | null = null;
  private mountainWorld: MountainWorld | null = null;
  private meadowWorld: MeadowWorld | null = null;
  private readonly cat: CatController;
  private readonly owner: OwnerAI;
  private readonly isSoftwareGl: boolean;
  private retroSettings: RetroSettings = { ...DEFAULT_RETRO_SETTINGS };

  private frameId = 0;
  private lastTime = performance.now();
  private hudTimer = 0;
  private disposed = false;

  private lang: Language = 'en';
  private screen: GameScreenState = 'start';
  private level: GameLevel = 1;
  private pointerLocked = false;

  private needs: CatNeeds = {
    satiety: 46,
    energy: 88,
    bladder: 38,
  };
  private toastText: string | null = null;
  private toastTimer = 0;
  private captureFlashTimer = 0;
  private escapeTimeSec = 0;
  private cageCount = 0;

  private miceCaught = 0;
  private returningToBarn = false;
  private returnBannerTimer = 0;
  private dogDanger = false;
  private kittensRescued = 0;
  private bloodFound = false;
  private streetBlockToastTimer = 0;
  private bloodHintTimer = 0;
  private level3Chasing = false;
  private level4Mode: RouteChoice = 'morning';
  private kittensFollowing = 0;
  private meadowKittensReturned = 0;
  private allKittensAtPicnic = false;
  private notifiedAllAtPicnic = false;
  private meadowBadMode = false;
  private endingType: EndingType = null;
  private gameOverReason: 'starvation' | 'dog' | 'bogeyman' | null = null;
  private bloodSplatter = 0;

  private witchDeathActive = false;
  private witchDeathTimer = 0;
  private witchDeathActor: THREE.Group | null = null;
  private readonly witchBloodGroup: THREE.Group;
  private readonly witchBloodDrops: {
    mesh: THREE.Mesh;
    vel: THREE.Vector3;
    delay: number;
  }[] = [];

  private warnedHungry20 = false;
  private warnedCritical5 = false;

  private meowHeld = false;
  private meowHoldDuration = 0;
  private meowRepeatTimer = 0;

  private lmbHeld = false;
  private rKeyHeld = false;
  private digSoundTimer = 0;
  private digCarveTimer = 0;
  private isDigging = false;
  private cageStinkNoticeTimer = 0;
  private tunnelAutoClimbCooldown = 0;

  private boundResize: () => void;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundMouseMove: (e: MouseEvent) => void;
  private boundMouseDown: (e: MouseEvent) => void;
  private boundMouseUp: (e: MouseEvent) => void;
  private boundPointerLockChange: () => void;
  private boundContextLost: (e: Event) => void;

  constructor(
    private readonly mountEl: HTMLElement,
    private readonly onHudUpdate: (snapshot: HudSnapshot) => void,
  ) {
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.setPixelRatio(1);
    const initW = mountEl.clientWidth || window.innerWidth;
    const initH = mountEl.clientHeight || window.innerHeight;
    this.renderer.setSize(initW, initH);
    this.renderer.shadowMap.enabled = false;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.imageRendering = 'pixelated';
    mountEl.appendChild(this.renderer.domElement);

    this.retroPost = new RetroPostProcessor(initW, initH);
    this.retroPost.updateSettings(this.retroSettings, initW, initH, this.retroMaterials);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090b0c);
    this.fog = new THREE.FogExp2(0x090b0c, 0.082);
    this.scene.fog = this.fog;

    const aspect = initW / initH;
    this.camera = new THREE.PerspectiveCamera(74, aspect, 0.06, 36);
    this.scene.add(this.camera);

    // Warm dim lantern light active while cat is underground
    this.tunnelLight = new THREE.PointLight(0xd98a41, 0, 4.5, 2.0);
    this.scene.add(this.tunnelLight);

    // Cool moonlight beacon lighting up the nearest underground surface exit
    this.tunnelExitLight = new THREE.PointLight(0x8ce0ff, 0, 8.5, 1.4);
    this.scene.add(this.tunnelExitLight);

    // Hemisphere ambient
    this.hemi = new THREE.HemisphereLight(0x525c56, 0x1c1712, 0.55);
    this.scene.add(this.hemi);

    const bedBulb = new THREE.PointLight(0xd99b4e, 3.2, 8.0, 2.0);
    bedBulb.position.set(-3.6, 2.52, -2.5);
    this.scene.add(bedBulb);

    this.livingBulbLight = new THREE.PointLight(0xd19b54, 3.6, 9.0, 2.0);
    this.livingBulbLight.position.set(2.5, 2.52, -2.2);
    this.scene.add(this.livingBulbLight);

    const kitchenBulb = new THREE.PointLight(0xc4a86e, 3.4, 9.0, 2.0);
    kitchenBulb.position.set(3.0, 2.52, 2.5);
    this.scene.add(kitchenBulb);

    const bathBulb = new THREE.PointLight(0x88bda4, 3.1, 8.0, 2.0);
    bathBulb.position.set(-3.5, 2.52, 2.5);
    this.scene.add(bathBulb);

    const yardLamp = new THREE.PointLight(0x6e8591, 4.5, 16.0, 1.8);
    yardLamp.position.set(-2.5, 4.6, -8.5);
    this.scene.add(yardLamp);

    this.level1Lights.push(bedBulb, this.livingBulbLight, kitchenBulb, bathBulb, yardLamp);

    this.textures = createApartmentTextures(this.renderer);
    this.world = buildApartment(this.scene, this.textures, this.retroMaterials);
    this.cat = new CatController(this.camera, this.audio);
    this.owner = new OwnerAI(this.scene, this.textures, this.retroMaterials, this.world, this.audio);

    // Build creepy live 3D forest backdrop for the Start Menu
    this.menuGroup = this.buildMenuBackdrop();
    this.scene.add(this.menuGroup);

    // Lightweight 3D blood-burst particles for Witch devouring cutscene
    this.witchBloodGroup = new THREE.Group();
    this.witchBloodGroup.visible = false;
    const bloodDropGeo = new THREE.BoxGeometry(0.055, 0.055, 0.055);
    const bloodDropMat = this.retroMaterials.basic({ color: 0xb80814, fog: false });
    const darkBloodMat = this.retroMaterials.basic({ color: 0x6b0208, fog: false });
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(bloodDropGeo, i % 3 === 0 ? darkBloodMat : bloodDropMat);
      this.witchBloodGroup.add(m);
      this.witchBloodDrops.push({
        mesh: m,
        vel: new THREE.Vector3(
          Math.sin(i * 2.3) * 1.45,
          0.35 + (i % 4) * 0.35,
          1.35 + (i % 3) * 0.55,
        ),
        delay: (i % 5) * 0.06,
      });
    }
    this.scene.add(this.witchBloodGroup);

    // Show creepy menu backdrop while screen === 'start'
    this.setMenuBackdropActive(true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.boundResize = () => this.onResize();
    this.boundKeyDown = (e) => this.onKeyDown(e);
    this.boundKeyUp = (e) => this.onKeyUp(e);
    this.boundMouseMove = (e) => this.onMouseMove(e);
    this.boundMouseDown = (e) => this.onMouseDown(e);
    this.boundMouseUp = (e) => this.onMouseUp(e);
    this.boundPointerLockChange = () => this.onPointerLockChange();
    this.boundContextLost = (e) => e.preventDefault();

    window.addEventListener('resize', this.boundResize);
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('mousemove', this.boundMouseMove);
    this.renderer.domElement.addEventListener('mousedown', this.boundMouseDown);
    window.addEventListener('mouseup', this.boundMouseUp);
    document.addEventListener('pointerlockchange', this.boundPointerLockChange);
    this.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost);

    this.emitHud();
    this.lastTime = performance.now();
    this.tick();
  }

  private buildMenuBackdrop(): THREE.Group {
    const g = new THREE.Group();

    // Forest grass floor & foreground dirt trail
    const grassMat = this.retroMaterials.lambert({ map: this.textures.grassYard, color: 0x7e9478 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(54, 48), grassMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0, -10);
    g.add(ground);

    const trailMat = this.retroMaterials.lambert({ map: this.textures.dirtTrail, color: 0xa8957e });
    const trail = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 22), trailMat);
    trail.rotation.x = -Math.PI / 2;
    trail.position.set(0, 0.015, -7.5);
    g.add(trail);

    // Pale retro moon high behind the dark forest silhouettes
    const moonMat = new THREE.MeshBasicMaterial({ color: 0xcddbe8, fog: false });
    const moon = new THREE.Mesh(new THREE.CircleGeometry(1.65, 14), moonMat);
    moon.position.set(3.8, 5.6, -24);
    g.add(moon);

    const deadMat = this.retroMaterials.lambert({
      map: this.textures.deadTree2D,
      color: 0xd0d4dc,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
    });
    const pineMat = this.retroMaterials.lambert({
      map: this.textures.pineTree2D,
      color: 0xa8c2a4,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
    });

    const treePositions = [
      // Foreground framing trees
      { x: -3.2, z: -3.4, w: 3.4, h: 4.8, dead: false },
      { x: 3.3, z: -3.6, w: 3.5, h: 4.9, dead: true },
      { x: -5.2, z: -4.8, w: 3.9, h: 5.2, dead: true },
      { x: 5.4, z: -5.0, w: 3.8, h: 5.2, dead: false },
      // Midground corridor
      { x: -2.5, z: -6.8, w: 3.8, h: 5.2, dead: true },
      { x: 2.6, z: -7.1, w: 3.8, h: 5.1, dead: false },
      { x: -4.8, z: -8.6, w: 4.2, h: 5.6, dead: false },
      { x: 4.7, z: -8.9, w: 4.1, h: 5.5, dead: true },
      // Deep forest treeline silhouetting against moonlit mist
      { x: -2.2, z: -11.4, w: 4.2, h: 5.6, dead: false },
      { x: 2.3, z: -11.8, w: 4.3, h: 5.7, dead: true },
      { x: -0.2, z: -14.8, w: 4.5, h: 6.0, dead: true },
      { x: -4.6, z: -13.6, w: 4.4, h: 5.8, dead: false },
      { x: 4.5, z: -14.0, w: 4.4, h: 5.8, dead: false },
      { x: -7.4, z: -11.2, w: 4.6, h: 6.0, dead: false },
      { x: 7.5, z: -11.5, w: 4.6, h: 6.0, dead: true },
    ];

    const geoCache = new Map<string, THREE.PlaneGeometry>();
    treePositions.forEach((tp) => {
      const key = `${tp.w}_${tp.h}`;
      let geo = geoCache.get(key);
      if (!geo) {
        geo = new THREE.PlaneGeometry(tp.w, tp.h);
        geoCache.set(key, geo);
      }
      const tree = new THREE.Group();
      const mat = tp.dead ? deadMat : pineMat;
      const p1 = new THREE.Mesh(geo, mat);
      p1.position.y = tp.h / 2;
      const p2 = new THREE.Mesh(geo, mat);
      p2.position.y = tp.h / 2;
      p2.rotation.y = Math.PI / 2;
      tree.add(p1, p2);
      tree.position.set(tp.x, 0, tp.z);
      g.add(tree);
    });

    // ONLY ONE distant pitch-black bogeyman silhouette with glowing red eyes deep in the forest
    const bogey = createBogeymanSilhouette(this.retroMaterials);
    bogey.position.set(-0.85, 0, -16.8);
    bogey.rotation.y = 0.08;
    g.add(bogey);
    this.menuEyes.push(bogey);

    const moonLight = new THREE.PointLight(0x88a8c4, 8.2, 32, 1.25);
    moonLight.position.set(1.2, 5.2, -4.5);
    const trailFill = new THREE.PointLight(0x6d8499, 5.5, 24, 1.3);
    trailFill.position.set(-1.5, 3.2, -11.0);
    g.add(moonLight, trailFill);

    return g;
  }

  private setMenuBackdropActive(active: boolean): void {
    this.menuGroup.visible = active;
    if (active) {
      this.world.root.visible = false;
      this.owner.group.visible = false;
      for (const l of this.level1Lights) l.visible = false;
      if (this.streetWorld) this.streetWorld.root.visible = false;
      if (this.forestWorld) this.forestWorld.root.visible = false;
      if (this.mountainWorld) this.mountainWorld.root.visible = false;
      if (this.meadowWorld) this.meadowWorld.root.visible = false;
      this.hemi.color.setHex(0x525c56);
      this.hemi.groundColor.setHex(0x1c1712);
      this.hemi.intensity = 1.05;
      (this.scene.background as THREE.Color).setHex(0x1b2632);
      this.fog.color.setHex(0x1b2632);
      this.fog.density = 0.04;
      this.camera.far = 42;
      this.camera.updateProjectionMatrix();
      this.setRetroSettings(this.retroSettings);
    }
  }

  public setLanguage(lang: Language): void {
    this.lang = lang;
    this.emitHud();
  }

  public startGame(): void {
    this.audio.unlock();
    this.setMenuBackdropActive(false);
    this.restartGame();
  }

  public resumeGame(): void {
    this.audio.unlock();
    this.audio.startAmbient();
    if ((this.level === 2 && this.returningToBarn) || (this.level === 3 && this.level3Chasing)) {
      this.audio.startChaseMusic();
    }
    if (this.level === 4 && this.level4Mode === 'night_rain') {
      this.audio.startRain();
    }
    this.screen = 'playing';
    this.requestPointerLock();
    this.emitHud();
  }

  public pauseGame(): void {
    this.screen = 'paused';
    this.audio.stopAmbient();
    this.audio.stopChaseMusic();
    this.audio.stopRain();
    this.lmbHeld = false;
    this.rKeyHeld = false;
    this.isDigging = false;
    this.cat.clearKeys();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.emitHud();
  }

  public retryLevel(): void {
    this.audio.unlock();
    this.audio.stopChaseMusic();
    this.audio.stopRain();
    this.clearWitchDeathCutscene();
    if (this.level === 2) {
      this.enterLevel2(true);
      this.audio.startAmbient();
      this.screen = 'playing';
      this.requestPointerLock();
      this.emitHud();
    } else if (this.level === 3) {
      this.enterLevel3(true);
      this.audio.startAmbient();
      this.screen = 'playing';
      this.requestPointerLock();
      this.emitHud();
    } else if (this.level === 4) {
      this.enterLevel4(this.level4Mode, true);
      this.screen = 'playing';
      this.requestPointerLock();
      this.emitHud();
    } else if (this.level === 5) {
      this.enterLevel5(this.meadowBadMode, true);
      this.screen = 'playing';
      this.requestPointerLock();
      this.emitHud();
    } else {
      this.restartGame();
    }
  }

  public restartGame(): void {
    const t = TRANSLATIONS[this.lang];
    this.audio.unlock();
    this.audio.stopChaseMusic();
    this.audio.stopRain();
    this.setMenuBackdropActive(false);

    // Restore Level 1 visibility & hide Level 2/3/4/5 if active
    this.level = 1;
    this.world.root.visible = true;
    this.owner.group.visible = true;
    for (const l of this.level1Lights) l.visible = true;
    if (this.streetWorld) {
      this.streetWorld.root.visible = false;
      this.streetWorld.resetLevelState();
    }
    if (this.forestWorld) {
      this.forestWorld.root.visible = false;
      this.forestWorld.resetLevelState();
    }
    if (this.mountainWorld) {
      this.mountainWorld.root.visible = false;
      this.mountainWorld.resetLevelState();
    }
    if (this.meadowWorld) {
      this.meadowWorld.root.visible = false;
      this.meadowWorld.resetLevelState();
    }
    this.hemi.color.setHex(0x525c56);
    this.hemi.groundColor.setHex(0x1c1712);
    this.hemi.intensity = 0.55;
    this.camera.far = 28;
    this.camera.updateProjectionMatrix();
    this.setRetroSettings(this.retroSettings);

    this.cat.resetPose();
    this.owner.reset();

    for (const p of this.world.props) {
      p.mesh.position.copy(p.homePos);
      p.mesh.rotation.copy(p.homeRot);
      p.velocity.set(0, 0, 0);
      p.angularVelocity.set(0, 0, 0);
      p.isKnocked = false;
      p.hasHitFloor = false;
      p.isResting = true;
    }

    for (const d of this.world.doors) {
      d.isOpen = false;
      d.currentAngle = d.closedAngle;
      d.pivot.rotation.y = d.closedAngle;
      d.collider.disabled = false;
    }

    this.world.bowl.kibbleLevel = 45;
    this.world.bowl.kibbleMesh.visible = true;
    this.world.bowl.kibbleMesh.scale.set(0.75, 0.55, 0.75);

    this.world.litter.hasPoop = false;
    this.world.litter.digProgress = 0;
    this.world.litter.poopMesh.visible = false;
    this.world.tunnel.reset();

    this.world.cage.stinkLevel = 0;
    this.world.cage.poopMesh.visible = false;
    this.world.cage.stinkParticles.visible = false;
    this.world.cage.setDoorOpen(false);
    this.world.cage.doorPivot.rotation.y = 0;

    this.needs = { satiety: 46, energy: 88, bladder: 38 };
    this.warnedHungry20 = false;
    this.warnedCritical5 = false;
    this.captureFlashTimer = 0;
    this.escapeTimeSec = 0;
    this.cageCount = 0;
    this.miceCaught = 0;
    this.returningToBarn = false;
    this.returnBannerTimer = 0;
    this.dogDanger = false;
    this.kittensRescued = 0;
    this.bloodFound = false;
    this.streetBlockToastTimer = 0;
    this.bloodHintTimer = 0;
    this.level3Chasing = false;
    this.level4Mode = 'morning';
    this.kittensFollowing = 0;
    this.meadowKittensReturned = 0;
    this.allKittensAtPicnic = false;
    this.notifiedAllAtPicnic = false;
    this.meadowBadMode = false;
    this.endingType = null;
    this.gameOverReason = null;
    this.clearWitchDeathCutscene();
    this.lmbHeld = false;
    this.rKeyHeld = false;
    this.isDigging = false;
    this.digCarveTimer = 0;
    this.cageStinkNoticeTimer = 0;

    this.showToast(t.startSubtitle);
    this.audio.startAmbient();
    this.screen = 'playing';
    this.requestPointerLock();
    this.emitHud();
  }

  private enterLevel2(isRetry = false): void {
    const t = TRANSLATIONS[this.lang];
    this.level = 2;
    this.miceCaught = 0;
    this.returningToBarn = false;
    this.returnBannerTimer = 0;
    this.dogDanger = false;
    this.gameOverReason = null;
    this.clearWitchDeathCutscene();
    this.lmbHeld = false;
    this.rKeyHeld = false;
    this.isDigging = false;
    this.captureFlashTimer = 0;
    this.audio.stopChaseMusic();
    this.audio.stopRain();

    this.world.root.visible = false;
    this.owner.group.visible = false;
    this.tunnelLight.intensity = 0;
    this.tunnelExitLight.intensity = 0;
    for (const l of this.level1Lights) l.visible = false;
    if (this.forestWorld) this.forestWorld.root.visible = false;
    if (this.mountainWorld) this.mountainWorld.root.visible = false;
    if (this.meadowWorld) this.meadowWorld.root.visible = false;

    if (!this.streetWorld) {
      this.streetWorld = buildStreetLevel(this.scene, this.textures, this.retroMaterials);
    } else {
      this.streetWorld.root.visible = true;
      this.streetWorld.resetLevelState();
    }

    this.hemi.color.setHex(0x525c56);
    this.hemi.groundColor.setHex(0x1c1712);
    this.hemi.intensity = 0.82; // +15%+ brighter Level 2
    this.camera.far = 56;
    this.camera.updateProjectionMatrix();
    this.setRetroSettings(this.retroSettings);

    this.cat.setOutsideBounds(
      this.streetWorld.bounds.minX,
      this.streetWorld.bounds.maxX,
      this.streetWorld.bounds.minZ,
      this.streetWorld.bounds.maxZ,
    );
    // Spawn directly on the edge of the cardboard box looking down at the 3 kittens!
    this.cat.teleportTo(
      this.streetWorld.barnSpawnPos,
      this.streetWorld.barnSpawnYaw,
      { underground: false, outside: true },
      this.streetWorld.barnSpawnPitch,
    );

    this.needs.satiety = isRetry ? 80 : Math.max(this.needs.satiety, 75);
    this.needs.energy = 100;
    this.warnedHungry20 = false;
    this.warnedCritical5 = false;

    this.audio.playMeow(false);
    this.showToast(t.level2StartToast, 6.0);
    this.emitHud();
  }

  private enterLevel3(isRetry = false): void {
    const t = TRANSLATIONS[this.lang];
    this.level = 3;
    this.audio.stopChaseMusic();
    this.audio.stopRain();
    this.audio.playHorrorSting();

    this.kittensRescued = 0;
    this.bloodFound = false;
    this.returningToBarn = false;
    this.level3Chasing = false;
    this.dogDanger = false;
    this.streetBlockToastTimer = 0;
    this.bloodHintTimer = 0;
    this.endingType = null;
    this.gameOverReason = null;
    this.clearWitchDeathCutscene();
    this.lmbHeld = false;
    this.rKeyHeld = false;
    this.isDigging = false;

    this.world.root.visible = false;
    this.owner.group.visible = false;
    this.tunnelLight.intensity = 0;
    this.tunnelExitLight.intensity = 0;
    for (const l of this.level1Lights) l.visible = false;
    if (this.streetWorld) {
      this.streetWorld.root.visible = false;
    }
    if (this.mountainWorld) {
      this.mountainWorld.root.visible = false;
    }
    if (this.meadowWorld) {
      this.meadowWorld.root.visible = false;
    }

    if (!this.forestWorld) {
      this.forestWorld = buildForestLevel(this.scene, this.textures, this.retroMaterials);
    } else {
      this.forestWorld.root.visible = true;
      this.forestWorld.resetLevelState();
    }

    this.hemi.color.setHex(0x525c56);
    this.hemi.groundColor.setHex(0x1c1712);
    this.hemi.intensity = 0.68;
    this.camera.far = 22;
    this.camera.updateProjectionMatrix();
    this.setRetroSettings(this.retroSettings);

    this.cat.setOutsideBounds(
      this.forestWorld.bounds.minX,
      this.forestWorld.bounds.maxX,
      this.forestWorld.bounds.minZ,
      this.forestWorld.bounds.maxZ,
    );
    this.cat.teleportTo(
      this.forestWorld.spawnPos,
      this.forestWorld.spawnYaw,
      { underground: false, outside: true },
      this.forestWorld.spawnPitch,
    );

    if (isRetry) {
      this.needs.energy = 100;
    }
    this.warnedHungry20 = false;
    this.warnedCritical5 = false;

    this.showToast(t.level3StartToast, 5.0);
    this.emitHud();
  }

  private enterBarnChoice(): void {
    this.level3Chasing = false;
    this.lmbHeld = false;
    this.rKeyHeld = false;
    this.isDigging = false;
    this.cat.clearKeys();
    this.audio.stopChaseMusic();
    this.audio.stopAmbient();
    this.audio.stopRain();
    this.audio.playDoor(false);

    this.forestWorld?.closeBarnForChoice();
    this.cat.teleportTo(
      new THREE.Vector3(0, 0, 15.0),
      Math.PI,
      { underground: false, outside: true },
      0.08,
    );

    this.screen = 'barn_choice';
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.emitHud();
  }

  public chooseBarnAction(choice: RouteChoice): void {
    this.audio.unlock();
    this.level4Mode = choice;
    this.enterLevel4(choice, false);
    this.screen = 'playing';
    this.requestPointerLock();
    this.emitHud();
  }

  public replayFromBarnChoice(): void {
    this.audio.unlock();
    this.audio.stopChaseMusic();
    this.audio.stopRain();
    this.audio.stopAmbient();
    this.setMenuBackdropActive(false);

    this.level = 3;
    this.kittensRescued = KITTENS_TOTAL;
    this.level3Chasing = false;
    this.endingType = null;
    this.meadowBadMode = false;
    this.gameOverReason = null;

    this.world.root.visible = false;
    this.owner.group.visible = false;
    this.tunnelLight.intensity = 0;
    this.tunnelExitLight.intensity = 0;
    for (const l of this.level1Lights) l.visible = false;
    if (this.streetWorld) this.streetWorld.root.visible = false;
    if (this.mountainWorld) this.mountainWorld.root.visible = false;
    if (this.meadowWorld) this.meadowWorld.root.visible = false;

    if (!this.forestWorld) {
      this.forestWorld = buildForestLevel(this.scene, this.textures, this.retroMaterials);
    } else {
      this.forestWorld.root.visible = true;
      this.forestWorld.resetLevelState();
    }

    this.hemi.color.setHex(0x525c56);
    this.hemi.groundColor.setHex(0x1c1712);
    this.hemi.intensity = 0.68;
    (this.scene.background as THREE.Color).setHex(0x131a18);
    this.fog.color.setHex(0x131a18);
    this.fog.density = 0.21;
    this.camera.far = 22;
    this.camera.updateProjectionMatrix();
    this.setRetroSettings(this.retroSettings);

    this.cat.setOutsideBounds(
      this.forestWorld.bounds.minX,
      this.forestWorld.bounds.maxX,
      this.forestWorld.bounds.minZ,
      this.forestWorld.bounds.maxZ,
    );

    this.enterBarnChoice();
  }

  private enterLevel4(mode: RouteChoice, isRetry = false): void {
    const t = TRANSLATIONS[this.lang];
    this.level = 4;
    this.level4Mode = mode;
    this.level3Chasing = false;
    this.kittensFollowing = KITTENS_TOTAL;
    this.endingType = null;
    this.gameOverReason = null;
    this.clearWitchDeathCutscene();
    this.lmbHeld = false;
    this.rKeyHeld = false;
    this.isDigging = false;

    this.audio.stopChaseMusic();
    this.audio.stopAmbient();
    if (mode === 'night_rain') {
      this.audio.startRain();
      this.audio.playHorrorSting();
    } else {
      this.audio.stopRain();
      this.audio.startAmbient();
    }

    this.world.root.visible = false;
    this.owner.group.visible = false;
    this.tunnelLight.intensity = 0;
    this.tunnelExitLight.intensity = 0;
    for (const l of this.level1Lights) l.visible = false;
    if (this.streetWorld) this.streetWorld.root.visible = false;
    if (this.forestWorld) this.forestWorld.root.visible = false;
    if (this.meadowWorld) this.meadowWorld.root.visible = false;

    if (!this.mountainWorld) {
      this.mountainWorld = buildMountainLevel(this.scene, this.textures, this.retroMaterials);
    } else {
      this.mountainWorld.root.visible = true;
      this.mountainWorld.resetLevelState();
    }
    this.mountainWorld.setMode(mode);

    if (mode === 'morning') {
      this.hemi.color.setHex(0xffc9b8);
      this.hemi.groundColor.setHex(0x4f4c3f);
      this.hemi.intensity = 1.05;
      (this.scene.background as THREE.Color).setHex(0xd98aa4);
      this.fog.color.setHex(0xe89fb2);
      this.fog.density = 0.008;
    } else {
      this.hemi.color.setHex(0x4b5c70);
      this.hemi.groundColor.setHex(0x161c22);
      this.hemi.intensity = 0.62;
      (this.scene.background as THREE.Color).setHex(0x0b1017);
      this.fog.color.setHex(0x0d131c);
      this.fog.density = 0.042;
    }

    this.camera.far = 260;
    this.camera.updateProjectionMatrix();

    this.cat.setOutsideBounds(
      this.mountainWorld.bounds.minX,
      this.mountainWorld.bounds.maxX,
      this.mountainWorld.bounds.minZ,
      this.mountainWorld.bounds.maxZ,
    );
    this.cat.teleportTo(
      this.mountainWorld.spawnPos,
      this.mountainWorld.spawnYaw,
      { underground: false, outside: true },
      this.mountainWorld.spawnPitch,
    );

    if (isRetry || true) {
      this.needs.energy = 100;
    }
    this.warnedHungry20 = false;
    this.warnedCritical5 = false;

    this.showToast(mode === 'morning' ? t.level4MorningStartToast : t.level4NightStartToast, 6.5);
    this.setRetroSettings(this.retroSettings);
    this.emitHud();
  }

  private enterLevel5(badMode: boolean, isRetry = false): void {
    const t = TRANSLATIONS[this.lang];
    this.level = 5;
    this.meadowBadMode = badMode;
    this.endingType = null;
    this.audio.stopChaseMusic();
    this.audio.stopAmbient();
    this.audio.stopRain();
    if (!badMode) {
      this.audio.playVictory();
      this.audio.playPurr();
    }

    this.meadowKittensReturned = 0;
    this.allKittensAtPicnic = false;
    this.notifiedAllAtPicnic = false;
    this.gameOverReason = null;
    this.clearWitchDeathCutscene();
    this.lmbHeld = false;
    this.rKeyHeld = false;
    this.isDigging = false;

    this.world.root.visible = false;
    this.owner.group.visible = false;
    this.tunnelLight.intensity = 0;
    this.tunnelExitLight.intensity = 0;
    for (const l of this.level1Lights) l.visible = false;
    if (this.streetWorld) this.streetWorld.root.visible = false;
    if (this.forestWorld) this.forestWorld.root.visible = false;
    if (this.mountainWorld) this.mountainWorld.root.visible = false;

    if (!this.meadowWorld) {
      this.meadowWorld = buildMeadowLevel(this.scene, this.textures, this.retroMaterials);
    } else {
      this.meadowWorld.root.visible = true;
      this.meadowWorld.resetLevelState();
    }
    this.meadowWorld.setBadMode(badMode);

    if (badMode) {
      this.hemi.color.setHex(0x9fb0c2);
      this.hemi.groundColor.setHex(0x41543a);
      this.hemi.intensity = 0.85;
    } else {
      // Bright sunny sky daylight!
      this.hemi.color.setHex(0xc8ecff);
      this.hemi.groundColor.setHex(0x5d8c3a);
      this.hemi.intensity = 1.18;
    }
    this.camera.far = 95;
    this.camera.updateProjectionMatrix();

    this.cat.setOutsideBounds(
      this.meadowWorld.bounds.minX,
      this.meadowWorld.bounds.maxX,
      this.meadowWorld.bounds.minZ,
      this.meadowWorld.bounds.maxZ,
    );
    this.cat.teleportTo(
      this.meadowWorld.spawnPos,
      this.meadowWorld.spawnYaw,
      { underground: false, outside: true },
      this.meadowWorld.spawnPitch,
    );

    if (isRetry) {
      this.needs.energy = 100;
    }
    this.warnedHungry20 = false;
    this.warnedCritical5 = false;

    this.showToast(badMode ? t.level5BadStartToast : t.level5StartToast, 6.5);
    this.setRetroSettings(this.retroSettings);
    this.emitHud();
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  public setSensitivity(sens: number): void {
    this.cat.sensitivity = sens;
  }

  public setResolution(resolution: RetroResolution): void {
    this.retroSettings.resolution = resolution;
    this.setRetroSettings(this.retroSettings);
  }

  public setBrightness(brightness: number): void {
    this.retroSettings.brightness = brightness;
    this.setRetroSettings(this.retroSettings);
  }

  public setRetroSettings(settings: RetroSettings): void {
    this.retroSettings = { ...settings };
    const effectiveSettings: RetroSettings = {
      ...this.retroSettings,
      brightness: this.level === 5 ? Math.min(this.retroSettings.brightness, 1.0) : this.retroSettings.brightness,
    };
    const w = this.mountEl.clientWidth || window.innerWidth;
    const h = this.mountEl.clientHeight || window.innerHeight;
    this.retroPost.updateSettings(effectiveSettings, w, h, this.retroMaterials);
  }

  public requestPointerLock(): void {
    try {
      const maybePromise = this.renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {});
      }
    } catch {
      // Ignore iframe lock restrictions
    }
  }

  private showToast(text: string, duration = 3.8): void {
    this.toastText = text;
    this.toastTimer = duration;
  }

  private isCatInCage(): boolean {
    if (this.level !== 1 || this.cat.isUnderground || this.cat.isOutside) return false;
    const p = this.cat.position;
    return p.x >= -0.45 && p.x <= 0.75 && p.z >= -4.95 && p.z <= -3.93 && p.y < 0.95;
  }

  private sendCatToCage(reasonKey: 'caught' | 'bustDig'): void {
    this.lmbHeld = false;
    this.rKeyHeld = false;
    this.isDigging = false;
    this.captureFlashTimer = 0.75;
    this.cageCount += 1;

    this.world.cage.stinkLevel = 0;
    this.world.cage.poopMesh.visible = false;
    this.world.cage.stinkParticles.visible = false;
    this.world.cage.setDoorOpen(false);
    this.audio.playCageLock(true);

    this.cat.teleportTo(this.world.cage.entryPoint, Math.PI, { underground: false, outside: false });

    const msg =
      this.lang === 'ru'
        ? reasonKey === 'bustDig'
          ? 'Тебя заметили за подкопом! Посадили в клетку.'
          : 'Тебя поймали и посадили в клетку!'
        : reasonKey === 'bustDig'
          ? 'Caught digging in the litter box! Locked in the cage.'
          : 'Caught! Locked back in the cage.';
    this.showToast(msg);
  }

  private clearWitchDeathCutscene(): void {
    this.witchDeathActive = false;
    this.witchDeathTimer = 0;
    this.witchDeathActor = null;
    this.bloodSplatter = 0;
    this.witchBloodGroup.visible = false;
  }

  private startWitchDeathCutscene(witch: THREE.Group): void {
    if (this.witchDeathActive) return;
    this.witchDeathActive = true;
    this.witchDeathTimer = 0;
    this.witchDeathActor = witch;
    this.bloodSplatter = 0.22;
    this.isDigging = false;
    this.lmbHeld = false;
    this.rKeyHeld = false;
    this.cat.clearKeys();
    this.audio.stopChaseMusic();
    this.audio.stopAmbient();
    this.audio.playWitchEatAttack();

    witch.visible = true;
    _witchStartCam.copy(this.camera.position);
    this.witchBloodGroup.visible = false;
    this.emitHud();
  }

  private updateWitchDeathCutscene(dt: number): void {
    const witch = this.witchDeathActor;
    if (!witch) {
      this.clearWitchDeathCutscene();
      this.triggerGameOver('bogeyman');
      return;
    }

    this.witchDeathTimer += dt;
    const t = this.witchDeathTimer;

    // Orient Witch straight toward the grabbed cat
    const yawToCat = Math.atan2(
      _witchStartCam.x - witch.position.x,
      _witchStartCam.z - witch.position.z,
    );
    witch.rotation.y = yawToCat;
    witch.rotation.z = Math.sin(t * 28.0) * 0.05;
    witch.position.y = 0;

    const fwdX = Math.sin(yawToCat);
    const fwdZ = Math.cos(yawToCat);
    const rightX = Math.cos(yawToCat);
    const rightZ = -Math.sin(yawToCat);

    // Witch's snapping jaws / red eyes position
    _witchFacePos.set(
      witch.position.x + fwdX * 0.16,
      witch.position.y + 1.66,
      witch.position.z + fwdZ * 0.16,
    );

    const jaw = witch.userData.witchJaw as THREE.Mesh | undefined;
    const head = witch.userData.witchHead as THREE.Group | undefined;
    const armL = witch.userData.witchArmL as THREE.Group | undefined;
    const armR = witch.userData.witchArmR as THREE.Group | undefined;

    if (t < 0.48) {
      // Phase 1: Witch grabs Barsik off the ground and lifts him up to her face
      const p = THREE.MathUtils.smoothstep(t / 0.48, 0, 1);
      _witchCamTarget.set(
        witch.position.x + fwdX * 0.96,
        witch.position.y + 1.56,
        witch.position.z + fwdZ * 0.96,
      );
      this.camera.position.lerpVectors(_witchStartCam, _witchCamTarget, p);
      this.camera.lookAt(_witchFacePos);
      if (armL && armR) {
        armL.rotation.x = THREE.MathUtils.lerp(-0.5, -1.62, p);
        armR.rotation.x = THREE.MathUtils.lerp(-0.5, -1.62, p);
      }
      if (jaw) jaw.position.y = -0.135;
      if (head) head.rotation.x = 0.06;
      this.bloodSplatter = 0.22 + p * 0.18;
    } else {
      // Phase 2: Violent devouring lunge into her fanged jaws with blood spray!
      const p = THREE.MathUtils.clamp((t - 0.48) / 1.07, 0, 1);
      const distInFront = THREE.MathUtils.lerp(0.96, 0.44, Math.min(1, p * 2.2));
      const shakeX = Math.sin(t * 67.0) * 0.075;
      const shakeY = Math.cos(t * 53.0) * 0.065;
      this.camera.position.set(
        witch.position.x + fwdX * distInFront + rightX * shakeX,
        witch.position.y + 1.6 + shakeY,
        witch.position.z + fwdZ * distInFront + rightZ * shakeX,
      );
      this.camera.lookAt(_witchFacePos);

      if (jaw) {
        jaw.position.y = -0.105 - Math.abs(Math.sin(t * 28.0)) * 0.048;
      }
      if (head) {
        head.rotation.x = 0.08 + Math.sin(t * 28.0) * 0.14;
      }
      if (armL && armR) {
        armL.rotation.x = -1.65 + Math.sin(t * 22.0) * 0.18;
        armR.rotation.x = -1.65 - Math.sin(t * 22.0) * 0.18;
      }

      // 3D Crimson Blood burst spraying outward from Witch's mouth toward camera
      this.witchBloodGroup.visible = true;
      this.witchBloodGroup.position.copy(_witchFacePos);
      this.witchBloodGroup.rotation.y = yawToCat;
      const burstT = t - 0.48;
      for (let i = 0; i < this.witchBloodDrops.length; i++) {
        const bd = this.witchBloodDrops[i];
        const age = Math.max(0, burstT - bd.delay);
        bd.mesh.visible = age > 0;
        if (age > 0) {
          bd.mesh.position.set(
            bd.vel.x * age * 0.55,
            bd.vel.y * age * 0.55 - 1.8 * age * age,
            bd.vel.z * age * 0.65,
          );
          const sc = 0.9 + Math.min(1.6, age * 2.5);
          bd.mesh.scale.setScalar(sc);
        }
      }

      this.bloodSplatter = Math.min(1.0, 0.4 + p * 0.65);
    }

    if (t >= 1.55) {
      this.witchDeathActive = false;
      this.witchBloodGroup.visible = false;
      this.triggerGameOver('bogeyman');
    }
  }

  private triggerGameOver(reason: 'starvation' | 'dog' | 'bogeyman'): void {
    this.isDigging = false;
    this.lmbHeld = false;
    this.rKeyHeld = false;
    this.cat.clearKeys();
    this.gameOverReason = reason;
    this.audio.stopAmbient();
    this.audio.stopChaseMusic();
    this.audio.stopRain();
    this.screen = 'gameover';
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.emitHud();
  }

  private triggerVictory(ending: EndingType = 'good'): void {
    this.lmbHeld = false;
    this.rKeyHeld = false;
    this.cat.clearKeys();
    this.endingType = ending;
    this.audio.stopAmbient();
    this.audio.stopChaseMusic();
    this.audio.stopRain();
    this.screen = 'victory';
    if (ending === 'good') {
      this.audio.playVictory();
      this.audio.playPurr();
    } else {
      this.audio.playHorrorSting();
    }
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.emitHud();
  }

  private onResize(): void {
    const w = this.mountEl.clientWidth || window.innerWidth;
    const h = this.mountEl.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.retroPost.resize(w, h, this.retroMaterials);
  }

  private onPointerLockChange(): void {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (!this.pointerLocked && this.screen === 'playing') {
      this.screen = 'paused';
      this.audio.stopAmbient();
      this.audio.stopChaseMusic();
      this.audio.stopRain();
      this.lmbHeld = false;
      this.rKeyHeld = false;
      this.isDigging = false;
      this.cat.clearKeys();
    }
    this.emitHud();
  }

  private onMouseMove(e: MouseEvent): void {
    if (this.screen !== 'playing' || this.witchDeathActive) return;
    if (document.pointerLockElement === this.renderer.domElement) {
      this.cat.handleMouseMove(e.movementX, e.movementY);
    }
  }

  private onMouseDown(e: MouseEvent): void {
    if (this.screen !== 'playing' || this.witchDeathActive) return;
    this.audio.unlock();
    if (!this.pointerLocked) {
      this.requestPointerLock();
      return;
    }
    if (e.button === 0) {
      this.lmbHeld = true;
      if (this.level === 2) {
        this.performLevel2Swat();
      } else if (this.level === 3) {
        this.performLevel3Action();
      } else if (this.level === 4) {
        // Level 4 Mountain Pass: movement & jumping only
      } else if (this.level === 5) {
        this.performLevel5Action();
      } else if (this.cat.isUnderground) {
        this.carveForwardCell();
      } else if (this.isNearLitter() && !this.isCatInCage() && !this.cat.isOutside) {
        if (this.world.tunnel.shaftDepth >= 1.25) {
          this.dropIntoTunnel();
        } else {
          this.attemptShaftDigStep(0.18);
        }
      } else {
        this.performSwatAction();
      }
    }
  }

  private onMouseUp(e: MouseEvent): void {
    if (e.button === 0) {
      this.lmbHeld = false;
    }
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (e.code === 'KeyP') {
      if (this.screen === 'playing') this.pauseGame();
      else if (this.screen === 'paused') this.resumeGame();
      return;
    }

    if (this.screen !== 'playing' || this.witchDeathActive) return;

    if (
      this.cat.isSleeping &&
      ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyE'].includes(e.code)
    ) {
      this.cat.isSleeping = false;
      this.showToast(this.lang === 'ru' ? 'Кот проснулся и потянулся!' : 'Woke up and stretched!');
      if (e.code === 'KeyE') return;
    }

    this.cat.handleKeyDown(e.code);

    if (e.repeat) return;

    if (e.code === 'KeyE') {
      if (this.level === 2) {
        this.performLevel2Action();
      } else if (this.level === 3) {
        this.performLevel3Action();
      } else if (this.level === 4) {
        // Level 4 Mountain Pass
      } else if (this.level === 5) {
        this.performLevel5Action();
      } else {
        this.performContextAction();
      }
    } else if (this.level === 1 && e.code === 'Space' && this.cat.isUnderground) {
      this.tryClimbShaft();
    } else if (this.level === 1 && e.code === 'KeyR') {
      this.rKeyHeld = true;
      if (this.cat.isUnderground) {
        this.carveForwardCell();
      } else if (this.isNearLitter() && !this.isCatInCage() && !this.cat.isOutside) {
        if (this.world.tunnel.shaftDepth >= 1.25) {
          this.dropIntoTunnel();
        } else {
          this.attemptShaftDigStep(0.18);
        }
      }
    } else if (e.code === 'KeyF') {
      this.meowHeld = true;
      this.meowHoldDuration = 0;
      this.meowRepeatTimer = 0;
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.cat.handleKeyUp(e.code);
    if (e.code === 'KeyR') {
      this.rKeyHeld = false;
    }
    if (e.code === 'KeyF' && this.meowHeld) {
      if (this.meowHoldDuration < 0.32 && this.screen === 'playing') {
        this.triggerMeow(false);
      }
      this.meowHeld = false;
      this.meowHoldDuration = 0;
    }
  }

  private triggerMeow(loud: boolean): void {
    this.audio.playMeow(loud);
    if (this.level === 1 && !this.cat.isOutside) {
      this.owner.onCatMeow(this.cat.position, loud, this.needs.satiety, this.isCatInCage());
    } else if (this.level === 3 && this.forestWorld && !this.level3Chasing) {
      let minDist = Infinity;
      for (const mk of this.forestWorld.kittens) {
        if (!mk.rescued) {
          const d = Math.hypot(this.cat.position.x - mk.pos.x, this.cat.position.z - mk.pos.z);
          if (d < minDist) minDist = d;
        }
      }
      if (minDist < Infinity) {
        const vol = Math.max(0.08, 1.75 * Math.exp(-minDist / 20)) * (loud ? 1.15 : 1.0);
        window.setTimeout(() => {
          if (!this.disposed && this.screen === 'playing' && this.level === 3 && !this.level3Chasing) {
            this.audio.playKittenSqueak(vol);
          }
        }, 340);
      }
    } else if (this.level === 4 && this.mountainWorld && this.kittensFollowing > 0) {
      window.setTimeout(() => {
        if (!this.disposed && this.screen === 'playing' && this.level === 4 && this.kittensFollowing > 0) {
          this.audio.playKittenSqueak(0.75);
        }
      }, 240);
    } else if (this.level === 5 && this.meadowWorld && !this.meadowBadMode) {
      window.setTimeout(() => {
        if (!this.disposed && this.screen === 'playing' && this.level === 5 && !this.meadowBadMode) {
          this.audio.playKittenSqueak(0.85);
        }
      }, 240);
    }
  }

  // =========================================================================
  // LEVEL 2 INTERACTIONS (Mice, Street/Dumpster Food, Kittens Box)
  // =========================================================================
  private getNearestStreetMouse(): StreetMouse | null {
    if (!this.streetWorld) return null;
    let best: StreetMouse | null = null;
    let bestDist = 1.5;
    for (const m of this.streetWorld.mice) {
      if (m.caught) continue;
      const d = Math.hypot(this.cat.position.x - m.pos.x, this.cat.position.z - m.pos.z);
      if (d < bestDist && this.cat.position.y < 0.55) {
        bestDist = d;
        best = m;
      }
    }
    return best;
  }

  private getNearestStreetFood(): StreetFoodPickup | null {
    if (!this.streetWorld) return null;
    let best: StreetFoodPickup | null = null;
    let bestDist = 1.25;
    for (const f of this.streetWorld.foodPickups) {
      if (f.eaten) continue;
      const d = Math.hypot(this.cat.position.x - f.pos.x, this.cat.position.z - f.pos.z);
      const dy = Math.abs(this.cat.position.y - f.pos.y);
      if (d < bestDist && dy < 0.45) {
        bestDist = d;
        best = f;
      }
    }
    return best;
  }

  private isNearKittensBox(): boolean {
    if (!this.streetWorld) return false;
    const d = Math.hypot(
      this.cat.position.x - this.streetWorld.barnBoxPos.x,
      this.cat.position.z - this.streetWorld.barnBoxPos.z,
    );
    return d <= 1.85 && this.cat.position.y < 0.7;
  }

  private catchMouse(mouse: StreetMouse): void {
    const t = TRANSLATIONS[this.lang];
    mouse.caught = true;
    mouse.mesh.visible = false;
    this.miceCaught += 1;
    this.audio.playMouseSqueak();
    if (this.miceCaught >= MICE_TOTAL) {
      this.returningToBarn = true;
      this.returnBannerTimer = 5.0;
      this.streetWorld?.setReturnEyesActive(true);
      this.audio.startChaseMusic();
      this.showToast(t.returnToBarnHint, 5.0);
    } else {
      this.showToast(`${t.mouseCaughtToast} (${this.miceCaught}/${MICE_TOTAL})`);
    }
  }

  private performLevel2Swat(): void {
    this.cat.triggerSwatFeedback();
    this.audio.playSwipe();
    const mouse = this.getNearestStreetMouse();
    if (mouse) {
      this.catchMouse(mouse);
    }
  }

  private performLevel2Action(): void {
    const t = TRANSLATIONS[this.lang];

    const mouse = this.getNearestStreetMouse();
    if (mouse) {
      this.cat.triggerSwatFeedback();
      this.catchMouse(mouse);
      return;
    }

    const food = this.getNearestStreetFood();
    if (food) {
      if (this.needs.satiety > 92) {
        this.showToast(t.eatNotReadyToast);
        return;
      }
      food.eaten = true;
      food.mesh.visible = false;
      this.audio.playEat();
      this.needs.satiety = Math.min(100, this.needs.satiety + food.satietyGain);
      this.warnedHungry20 = false;
      this.warnedCritical5 = false;
      this.showToast(t.eatStreetFoodToast);
      return;
    }

    if (this.isNearKittensBox()) {
      if (this.miceCaught >= MICE_TOTAL) {
        this.enterLevel3(false);
      } else {
        this.audio.playKittenSqueak();
        this.showToast(`${t.needMoreMiceToast} (${this.miceCaught}/${MICE_TOTAL})`);
      }
    }
  }

  // =========================================================================
  // LEVEL 3 & LEVEL 4 INTERACTIONS (Missing Kittens & Sunny Meadow Picnic)
  // =========================================================================
  private getNearestMissingKitten(maxDist = 1.95): MissingKitten | null {
    if (!this.forestWorld) return null;
    let best: MissingKitten | null = null;
    let bestDist = maxDist;
    for (const mk of this.forestWorld.kittens) {
      if (mk.rescued) continue;
      const d = Math.hypot(this.cat.position.x - mk.pos.x, this.cat.position.z - mk.pos.z);
      if (d < bestDist) {
        bestDist = d;
        best = mk;
      }
    }
    return best;
  }

  private rescueMissingKitten(mk: MissingKitten): void {
    const t = TRANSLATIONS[this.lang];
    mk.rescued = true;
    mk.mesh.visible = false;
    this.kittensRescued += 1;
    this.audio.playKittenSqueak();
    this.audio.playPurr();
    if (this.kittensRescued === 1) {
      this.showToast(t.kitten1RescuedToast, 5.0);
    } else if (this.kittensRescued === 2) {
      this.showToast(t.kitten2RescuedToast, 5.0);
    } else if (this.kittensRescued >= KITTENS_TOTAL && !this.level3Chasing) {
      this.level3Chasing = true;
      this.needs.energy = 100;
      this.forestWorld?.activateChase(this.cat.position);
      this.audio.playHorrorSting();
      this.audio.startChaseMusic();
      this.showToast(t.level3ChaseToast, 6.0);
    }
  }

  private performLevel3Action(): void {
    if (this.level3Chasing) return;
    const mk = this.getNearestMissingKitten(2.0);
    if (mk) {
      this.rescueMissingKitten(mk);
    }
  }

  private getNearestMeadowPlayingKitten(maxDist = 1.7): MeadowKitten | null {
    if (!this.meadowWorld || this.meadowBadMode) return null;
    let best: MeadowKitten | null = null;
    let bestDist = maxDist;
    for (const k of this.meadowWorld.kittens) {
      if (k.state !== 'playing') continue;
      const d = Math.hypot(this.cat.position.x - k.pos.x, this.cat.position.z - k.pos.z);
      if (d < bestDist) {
        bestDist = d;
        best = k;
      }
    }
    return best;
  }

  private catchMeadowKitten(k: MeadowKitten): void {
    if (!this.meadowWorld || this.meadowBadMode || k.state !== 'playing') return;
    const t = TRANSLATIONS[this.lang];
    this.meadowWorld.catchKitten(k);
    this.audio.playKittenSqueak(0.95);
    this.audio.playPurr();
    const caught = this.meadowWorld.kittens.filter((mk) => mk.state !== 'playing').length;
    this.meadowKittensReturned = caught;
    if (caught >= KITTENS_TOTAL) {
      this.notifiedAllAtPicnic = true;
      this.showToast(t.allKittensPicnicToast, 5.0);
    } else {
      this.showToast(`${t.kittenCaughtMeadowToast} (${caught}/${KITTENS_TOTAL})`, 3.5);
    }
  }

  private performLevel5Action(): void {
    if (this.meadowBadMode) return;
    const k = this.getNearestMeadowPlayingKitten(1.8);
    if (k) {
      this.catchMeadowKitten(k);
    }
  }

  // =========================================================================
  // LEVEL 1 TUNNEL & APARTMENT INTERACTIONS
  // =========================================================================
  private dropIntoTunnel(): void {
    const t = TRANSLATIONS[this.lang];
    const startCell = this.world.tunnel.worldToGrid(
      this.world.litter.litterCenter.x,
      this.world.litter.litterCenter.z,
    );
    const { x, z } = this.world.tunnel.gridToWorld(startCell.gx, startCell.gz);
    this.cat.teleportTo(new THREE.Vector3(x, -1.55, z), undefined, { underground: true, outside: false });
    this.audio.playLitterDig();
    this.showToast(t.undergroundHint);
  }

  private attemptShaftDigStep(amount: number): void {
    if (!this.isNearLitter() || this.isCatInCage() || this.cat.isUnderground || this.cat.isOutside) return;
    const t = TRANSLATIONS[this.lang];
    if (this.owner.isOwnerWatchingBathroom(this.cat)) {
      this.showToast(t.digDangerPrompt);
      return;
    }

    this.world.tunnel.shaftDepth = Math.min(1.35, this.world.tunnel.shaftDepth + amount);
    this.world.litter.dirtRim.visible = true;
    this.world.litter.sandBed.position.y = Math.max(-0.4, 0.08 - this.world.tunnel.shaftDepth * 0.45);
    if (this.world.tunnel.shaftDepth > 0.3) {
      this.world.litter.sandBed.visible = false;
    }
    this.audio.playLitterDig();

    if (this.world.tunnel.shaftDepth >= 1.25) {
      this.dropIntoTunnel();
    }
  }

  private carveForwardCell(): void {
    if (!this.cat.isUnderground) return;
    const t = TRANSLATIONS[this.lang];

    this.camera.getWorldDirection(_rayDir);
    _rayDir.y = 0;
    if (_rayDir.lengthSq() < 0.001) return;
    _rayDir.normalize();

    const cur = this.world.tunnel.worldToGrid(this.cat.position.x, this.cat.position.z);
    const probeX = THREE.MathUtils.clamp(this.cat.position.x + _rayDir.x * 0.88, -7.4, -0.8);
    const probeZ = THREE.MathUtils.clamp(this.cat.position.z + _rayDir.z * 0.88, -6.4, 6.4);
    const target = this.world.tunnel.worldToGrid(probeX, probeZ);

    // Helpful hint if player pushes against the East stone foundation boundary
    if (this.cat.position.x + _rayDir.x * 0.88 > -0.45 && cur.gx >= -1 && this.toastTimer <= 0) {
      this.showToast(
        this.lang === 'ru'
          ? 'Под кухней каменный фундамент! Копай влево, назад или вперёд к выходу.'
          : 'Stone foundation ahead! Dig left, back, or forward to reach the yard.',
        3.0,
      );
    }

    let carved = false;
    if (target.gx !== cur.gx && target.gz !== cur.gz) {
      if (Math.abs(_rayDir.x) >= Math.abs(_rayDir.z)) {
        carved = this.world.tunnel.ensureCell(target.gx, cur.gz) || carved;
      } else {
        carved = this.world.tunnel.ensureCell(cur.gx, target.gz) || carved;
      }
    }

    const prevExitsCount = this.world.tunnel.exits.length;
    carved = this.world.tunnel.ensureCell(target.gx, target.gz) || carved;

    if (carved) {
      this.audio.playLitterDig();
      if (prevExitsCount === 0 && this.world.tunnel.exits.length > 0) {
        this.showToast(t.climbOutPrompt, 4.0);
      }
    }
  }

  private getNearestTunnelExit(maxDist = 0.98): THREE.Vector3 | null {
    const exits = this.world.tunnel.exits;
    let best: THREE.Vector3 | null = null;
    let bestDist = maxDist;
    for (let i = 0; i < exits.length; i++) {
      const ex = exits[i];
      const d = Math.hypot(this.cat.position.x - ex.x, this.cat.position.z - ex.z);
      if (d < bestDist) {
        bestDist = d;
        best = ex;
      }
    }
    return best;
  }

  private isNearTunnelExit(): boolean {
    if (!this.cat.isUnderground) return false;
    return this.getNearestTunnelExit(0.98) !== null;
  }

  private isNearTunnelEntryUnderground(): boolean {
    if (!this.cat.isUnderground) return false;
    return (
      Math.hypot(
        this.cat.position.x - this.world.litter.litterCenter.x,
        this.cat.position.z - this.world.litter.litterCenter.z,
      ) < 0.82
    );
  }

  private tryClimbShaft(): boolean {
    const t = TRANSLATIONS[this.lang];
    const nearExit = this.getNearestTunnelExit(0.98);
    if (nearExit) {
      this.world.tunnel.hasExitedHouse = true;
      this.cat.teleportTo(
        new THREE.Vector3(nearExit.x, 0.04, nearExit.z),
        undefined,
        { underground: false, outside: true },
      );
      this.audio.playJump();
      this.showToast(t.reachBrideHint);
      return true;
    }

    if (this.isNearTunnelEntryUnderground()) {
      this.cat.teleportTo(new THREE.Vector3(-4.85, 0, 4.1), undefined, { underground: false, outside: false });
      this.audio.playJump();
      return true;
    }

    return false;
  }

  private getTargetProp(): KnockableProp | null {
    if (this.cat.isUnderground || this.cat.isOutside) return null;
    this.camera.getWorldDirection(_rayDir);
    let best: KnockableProp | null = null;
    let bestScore = Infinity;

    for (const prop of this.world.props) {
      if (prop.isKnocked) continue;
      _toProp.copy(prop.mesh.position).sub(this.camera.position);
      const dist = _toProp.length();
      if (dist > 1.75) continue;
      _toProp.divideScalar(dist || 1);
      const dot = _rayDir.dot(_toProp);
      if (dot > 0.72) {
        const score = dist - dot * 0.4;
        if (score < bestScore) {
          bestScore = score;
          best = prop;
        }
      }
    }
    return best;
  }

  private getNearestDoor(): DoorObject | null {
    if (this.cat.isUnderground || this.cat.isOutside) return null;
    let best: DoorObject | null = null;
    let bestDist = 1.45;
    for (const d of this.world.doors) {
      const dist = Math.hypot(this.cat.position.x - d.center.x, this.cat.position.z - d.center.z);
      if (dist < bestDist && this.cat.position.y < 1.5) {
        bestDist = dist;
        best = d;
      }
    }
    return best;
  }

  private getNearestScratchSpot(): ScratchSpot | null {
    if (this.cat.isUnderground || this.cat.isOutside) return null;
    for (const s of this.world.scratchSpots) {
      const dist = Math.hypot(this.cat.position.x - s.position.x, this.cat.position.z - s.position.z);
      if (dist <= s.radius) return s;
    }
    return null;
  }

  private isNearBowl(): boolean {
    if (this.cat.isUnderground || this.cat.isOutside) return false;
    const d = Math.hypot(
      this.cat.position.x - this.world.bowl.position.x,
      this.cat.position.z - this.world.bowl.position.z,
    );
    return d <= 1.25 && this.cat.position.y < 0.4;
  }

  private isNearLitter(): boolean {
    if (this.cat.isUnderground || this.cat.isOutside) return false;
    const d = Math.hypot(
      this.cat.position.x - this.world.litter.litterCenter.x,
      this.cat.position.z - this.world.litter.litterCenter.z,
    );
    return d <= 1.25 && this.cat.position.y < 0.45;
  }

  private getNearestSleepSpot(): { id: string; label: string } | null {
    if (this.cat.isUnderground || this.cat.isOutside) return null;
    for (const s of this.world.sleepSpots) {
      const dist = this.cat.position.distanceTo(s.position);
      if (dist <= s.radius) return s;
    }
    return null;
  }

  private performSwatAction(): void {
    const t = TRANSLATIONS[this.lang];
    const targetProp = this.getTargetProp();
    const scratchSpot = this.getNearestScratchSpot();

    this.cat.triggerSwatFeedback();
    this.audio.playSwipe();

    if (targetProp) {
      this.camera.getWorldDirection(_rayDir);
      _rayDir.y = 0.25;
      _rayDir.normalize();

      targetProp.isKnocked = true;
      targetProp.isResting = false;
      targetProp.velocity.copy(_rayDir).multiplyScalar(3.3);
      targetProp.velocity.y = 1.65;
      targetProp.angularVelocity.set(
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 12,
      );

      this.showToast(t.droppedToast);
      this.owner.onNoiseOrMischief(targetProp.mesh.position, 25, true);
      return;
    }

    if (scratchSpot) {
      this.doScratch(scratchSpot);
    }
  }

  private performContextAction(): void {
    const t = TRANSLATIONS[this.lang];

    if (this.cat.isUnderground) {
      this.tryClimbShaft();
      return;
    }

    if (this.cat.isOutside && this.world.tunnel.exits.length > 0) {
      const surfaceExit = this.getNearestTunnelExit(0.95);
      if (surfaceExit) {
        this.tunnelAutoClimbCooldown = 1.25;
        this.cat.teleportTo(
          new THREE.Vector3(surfaceExit.x, -1.55, surfaceExit.z),
          undefined,
          { underground: true, outside: false },
        );
        this.audio.playLitterDig();
        return;
      }
    }

    if (this.isCatInCage()) {
      if (this.world.cage.isOpen) {
        this.showToast(t.cageEscapeRunPrompt);
        return;
      }
      if (this.world.cage.stinkLevel < 100) {
        this.world.cage.stinkLevel = 100;
        this.world.cage.poopMesh.visible = true;
        this.world.cage.stinkParticles.visible = true;
        this.audio.playToilet();
        this.cageStinkNoticeTimer = 1.25;
        this.showToast(t.cageSurpriseToast);
      } else {
        this.showToast(t.cageWaitToast);
      }
      return;
    }

    if (this.isNearLitter()) {
      if (this.world.litter.hasPoop) {
        this.cat.triggerSwatFeedback();
        this.audio.playLitterDig();
        this.world.litter.digProgress += 1;
        if (this.world.litter.digProgress >= this.world.litter.digRequired) {
          this.world.litter.hasPoop = false;
          this.world.litter.digProgress = 0;
          this.world.litter.poopMesh.visible = false;
          this.showToast(t.buryDoneToast);
        } else {
          this.showToast(`${this.world.litter.digProgress}/${this.world.litter.digRequired}`);
        }
        return;
      }

      if (this.needs.bladder <= 10) {
        this.world.litter.hasPoop = true;
        this.world.litter.digProgress = 0;
        this.world.litter.poopMesh.visible = true;
        this.needs.bladder = 100;
        this.audio.playToilet();
        this.showToast(t.toiletDoneToast);
      } else {
        this.showToast(t.toiletNotReadyToast);
      }
      return;
    }

    if (this.isNearBowl()) {
      if (this.needs.satiety > 20) {
        this.showToast(t.eatNotReadyToast);
        return;
      }
      if (this.world.bowl.kibbleLevel > 5) {
        this.audio.playEat();
        this.world.bowl.kibbleLevel = Math.max(0, this.world.bowl.kibbleLevel - 35);
        const s = this.world.bowl.kibbleLevel / 100;
        this.world.bowl.kibbleMesh.visible = s > 0.05;
        this.world.bowl.kibbleMesh.scale.set(0.4 + s * 0.6, 0.2 + s * 0.8, 0.4 + s * 0.6);
        this.needs.satiety = Math.min(100, this.needs.satiety + 65);
        this.warnedHungry20 = false;
        this.warnedCritical5 = false;
        this.showToast(t.eatDoneToast);
      } else {
        this.triggerMeow(false);
        this.showToast(t.bowlEmptyToast);
      }
      return;
    }

    const door = this.getNearestDoor();
    if (door) {
      door.isOpen = !door.isOpen;
      door.collider.disabled = door.isOpen;
      this.audio.playDoor(door.isOpen);
      return;
    }

    const scratchSpot = this.getNearestScratchSpot();
    if (scratchSpot) {
      this.doScratch(scratchSpot);
      return;
    }

    const sleepSpot = this.getNearestSleepSpot();
    const hiding = this.cat.getHidingZone(this.world.hidingZones);
    if (sleepSpot || hiding) {
      this.cat.isSleeping = !this.cat.isSleeping;
      if (this.cat.isSleeping) {
        this.audio.playPurr();
        this.showToast(`${t.sleeping}... [E / WASD]`);
      }
    }
  }

  private doScratch(spot: ScratchSpot): void {
    this.cat.triggerSwatFeedback();
    this.audio.playScratch();
    if (spot.isForbidden) {
      this.showToast(this.lang === 'ru' ? 'Поточил когти о диван!' : 'Scratched the sofa!');
      this.owner.onNoiseOrMischief(spot.position, 26, true);
    } else {
      this.audio.playPurr();
      this.showToast(this.lang === 'ru' ? 'Поточил когти о когтеточку!' : 'Sharpened claws on scratching post!');
    }
  }

  private updateDoorsCageAndBride(dt: number, now: number): void {
    for (const d of this.world.doors) {
      const target = d.isOpen ? d.openAngle : d.closedAngle;
      d.currentAngle = THREE.MathUtils.damp(d.currentAngle, target, 10, dt);
      d.pivot.rotation.y = d.currentAngle;
    }

    const cageTarget = this.world.cage.isOpen ? -Math.PI * 0.62 : 0;
    this.world.cage.doorPivot.rotation.y = THREE.MathUtils.damp(
      this.world.cage.doorPivot.rotation.y,
      cageTarget,
      10,
      dt,
    );

    if (this.world.cage.stinkLevel > 0) {
      const t = now * 0.003;
      this.world.cage.stinkParticles.children.forEach((c, idx) => {
        c.position.y = 0.22 + ((t * 0.16 + idx * 0.15) % 0.65);
      });
    }

    this.world.brideTail.rotation.y = Math.sin(now * 0.0052) * 0.38;
  }

  private updatePropsPhysics(dt: number): void {
    for (const p of this.world.props) {
      if (p.isResting) continue;

      p.velocity.y -= 14.5 * dt;
      p.mesh.position.addScaledVector(p.velocity, dt);
      p.mesh.rotation.x += p.angularVelocity.x * dt;
      p.mesh.rotation.y += p.angularVelocity.y * dt;
      p.mesh.rotation.z += p.angularVelocity.z * dt;

      p.mesh.position.x = THREE.MathUtils.clamp(p.mesh.position.x, -6.2, 6.2);
      p.mesh.position.z = THREE.MathUtils.clamp(p.mesh.position.z, -4.95, 4.95);

      const floorY = p.halfHeight * 0.85;
      if (p.mesh.position.y <= floorY) {
        p.mesh.position.y = floorY;
        if (!p.hasHitFloor) {
          p.hasHitFloor = true;
          this.audio.playCrash(p.materialType);
          this.owner.onNoiseOrMischief(p.mesh.position, 28, true);
        }
        p.velocity.y = -p.velocity.y * 0.25;
        p.velocity.x *= 0.62;
        p.velocity.z *= 0.62;
        p.angularVelocity.multiplyScalar(0.55);

        if (Math.abs(p.velocity.y) < 0.22 && Math.hypot(p.velocity.x, p.velocity.z) < 0.12) {
          p.velocity.set(0, 0, 0);
          p.angularVelocity.set(0, 0, 0);
          p.isResting = true;
        }
      }
    }
  }

  private updateNeeds(dt: number): boolean {
    const t = TRANSLATIONS[this.lang];
    if (this.cat.isSleeping) {
      this.needs.energy = Math.min(100, this.needs.energy + dt * 18);
      if (Math.random() < dt * 0.4) this.audio.playPurr();
    } else {
      this.needs.energy = Math.max(0, this.needs.energy - dt * 0.4);
    }

    // Level 3 has no Hunger or Bladder mechanics
    if (this.level >= 3) {
      return false;
    }

    this.needs.satiety = Math.max(0, this.needs.satiety - dt * 0.28);
    if (this.level === 1) {
      this.needs.bladder = Math.max(0, this.needs.bladder - dt * 0.95);
    }

    if (this.needs.satiety <= 20 && !this.warnedHungry20) {
      this.warnedHungry20 = true;
      this.showToast(t.hungryWarning);
    }
    if (this.needs.satiety <= 5 && !this.warnedCritical5) {
      this.warnedCritical5 = true;
      this.showToast(t.starvingCritical);
    }

    return this.needs.satiety <= 0;
  }

  private computePrompt(inCage: boolean, digBlocked: boolean): HudSnapshot['prompt'] {
    const t = TRANSLATIONS[this.lang];
    const lmbKey = this.lang === 'ru' ? 'ЛКМ' : 'LMB';

    if (this.level === 5) {
      if (!this.meadowBadMode) {
        const k = this.getNearestMeadowPlayingKitten(1.8);
        if (k) {
          return { key: 'E', text: t.catchKittenPrompt };
        }
      }
      return null;
    }

    if (this.level === 4) {
      return null;
    }

    if (this.level === 3) {
      if (!this.level3Chasing) {
        const mk = this.getNearestMissingKitten(2.0);
        if (mk) {
          return { key: 'E', text: t.rescueKittenPrompt };
        }
      }
      return null;
    }

    if (this.level === 2) {
      const mouse = this.getNearestStreetMouse();
      if (mouse) {
        return { key: `${lmbKey} / E`, text: t.catchMousePrompt };
      }

      const food = this.getNearestStreetFood();
      if (food) {
        return {
          key: 'E',
          text: this.needs.satiety > 92 ? t.eatNotReadyPrompt : t.eatStreetFoodPrompt,
        };
      }

      if (this.isNearKittensBox()) {
        if (this.miceCaught >= MICE_TOTAL) {
          return { key: 'E', text: t.feedKittensPrompt };
        }
        return {
          key: 'E',
          text: `${t.needMoreMicePrompt} (${this.miceCaught}/${MICE_TOTAL})`,
        };
      }

      return null;
    }

    if (inCage) {
      if (this.world.cage.isOpen) {
        return {
          key: 'WASD + Shift',
          text: `${t.cageEscapeRunPrompt} (${this.owner.cageDoorTimer.toFixed(1)}s)`,
        };
      }
      if (this.world.cage.stinkLevel < 100) {
        return { key: 'E', text: t.cageSurprisePrompt };
      }
      return { key: '...', text: t.cageWaitPrompt };
    }

    if (this.cat.isSleeping) {
      return { key: 'E / WASD', text: t.wakeUpPrompt };
    }

    if (this.cat.isUnderground) {
      if (this.isNearTunnelExit()) {
        return { key: 'E / Space', text: t.climbOutPrompt };
      }
      if (this.isNearTunnelEntryUnderground()) {
        return {
          key: `${lmbKey} / R`,
          text: t.digPrompt,
          secondaryKey: 'E / Space',
          secondaryText: t.climbBackPrompt,
        };
      }
      return { key: `${lmbKey} / R`, text: t.digPrompt };
    }

    if (this.cat.isOutside) {
      return null;
    }

    if (this.isNearLitter()) {
      const lmbHoldKey = this.lang === 'ru' ? 'ЛКМ (зажать)' : 'LMB (hold)';
      const digText = digBlocked ? t.digDangerPrompt : t.digPrompt;
      if (this.world.litter.hasPoop) {
        return {
          key: 'E',
          text: `${t.buryPrompt} (${this.world.litter.digProgress}/${this.world.litter.digRequired})`,
          secondaryKey: lmbKey,
          secondaryText: digText,
        };
      }
      return {
        key: lmbHoldKey,
        text: digText,
        secondaryKey: 'E',
        secondaryText: this.needs.bladder <= 10 ? t.toiletUsePrompt : t.toiletNotReadyPrompt,
      };
    }

    const prop = this.getTargetProp();
    if (prop) {
      return { key: lmbKey, text: t.dropPrompt };
    }

    if (this.isNearBowl()) {
      if (this.needs.satiety > 20) {
        return { key: 'E', text: t.eatNotReadyPrompt };
      }
      if (this.world.bowl.kibbleLevel > 5) {
        return { key: 'E', text: `${t.eatPrompt} (${Math.round(this.world.bowl.kibbleLevel)}%)` };
      }
      return { key: 'F', text: t.bowlEmptyPrompt };
    }

    const door = this.getNearestDoor();
    if (door) {
      return { key: 'E', text: door.isOpen ? t.closeDoor : t.openDoor };
    }

    const scratch = this.getNearestScratchSpot();
    if (scratch) {
      return { key: `E / ${lmbKey}`, text: t.scratchPrompt };
    }

    const ownerDist = this.owner.getPosition().distanceTo(this.cat.position);
    if (ownerDist < 3.6 && this.owner.state === 'sleeping') {
      return { key: this.lang === 'ru' ? 'Зажать F' : 'Hold F', text: t.wakeOwnerPrompt };
    }

    const sleepSpot = this.getNearestSleepSpot();
    if (sleepSpot) {
      return { key: 'E', text: t.sleepPrompt };
    }

    return null;
  }

  private buildSnapshot(): HudSnapshot {
    const inCage = this.isCatInCage();
    const digBlocked = this.level === 1 && this.owner.isOwnerWatchingBathroom(this.cat);

    return {
      screen: this.screen,
      level: this.level,
      satiety: Math.round(this.needs.satiety),
      energy: Math.round(this.needs.energy),
      bladder: Math.round(this.needs.bladder),
      ownerIrritation: Math.round(this.owner.irritation),
      ownerState: this.owner.state,
      tunnelCellsCount: this.world.tunnel.cells.size,
      isUnderground: this.cat.isUnderground,
      isOutside: this.cat.isOutside,
      isDigging: this.isDigging,
      digBlockedByOwner: digBlocked,
      isInCage: inCage,
      cageStink: Math.round(this.world.cage.stinkLevel),
      cageDoorOpen: this.world.cage.isOpen,
      cageDoorTimer: this.owner.cageDoorTimer,
      captureFlash: this.captureFlashTimer > 0,
      isCrouching: this.cat.isCrouching,
      isSleeping: this.cat.isSleeping,
      isMeowingLoud: this.meowHeld && this.meowHoldDuration >= 0.32,
      hungryWarning: this.level < 3 && this.needs.satiety <= 20 && this.needs.satiety > 5,
      starvingCritical: this.level < 3 && this.needs.satiety <= 5,
      escapeTimeSec: Math.round(this.escapeTimeSec),
      cageCount: this.cageCount,
      miceCaught: this.miceCaught,
      miceTotal: MICE_TOTAL,
      returningToBarn: this.returnBannerTimer > 0,
      dogDanger: this.dogDanger,
      kittensRescued: this.kittensRescued,
      kittensTotal: KITTENS_TOTAL,
      bloodFound: this.bloodFound,
      level3Chasing: this.level3Chasing,
      level4Mode: this.level4Mode,
      kittensFollowing: this.kittensFollowing,
      meadowKittensReturned: this.meadowKittensReturned,
      meadowKittensTotal: KITTENS_TOTAL,
      allKittensAtPicnic: this.allKittensAtPicnic,
      meadowBadMode: this.meadowBadMode,
      endingType: this.endingType,
      gameOverReason: this.gameOverReason,
      bloodSplatter: this.bloodSplatter,
      prompt: this.witchDeathActive ? null : this.computePrompt(inCage, digBlocked),
      toast: this.toastText,
      pointerLocked: this.pointerLocked,
    };
  }

  private emitHud(): void {
    this.onHudUpdate(this.buildSnapshot());
  }

  private updateMenuBackdrop(nowMs: number): void {
    const t = nowMs * 0.001;
    this.camera.position.set(
      Math.sin(t * 0.2) * 0.32,
      0.95 + Math.sin(t * 0.6) * 0.03,
      0.7 + Math.cos(t * 0.16) * 0.2,
    );
    this.camera.lookAt(Math.sin(t * 0.14) * 0.22, 1.35, -10.5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.screen === 'start') {
      this.updateMenuBackdrop(now);
    } else if (this.screen === 'playing') {
      this.escapeTimeSec += dt;
      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) this.toastText = null;
      }
      if (this.returnBannerTimer > 0) {
        this.returnBannerTimer = Math.max(0, this.returnBannerTimer - dt);
      }
      if (this.captureFlashTimer > 0) {
        this.captureFlashTimer = Math.max(0, this.captureFlashTimer - dt);
      }
      if (this.streetBlockToastTimer > 0) {
        this.streetBlockToastTimer = Math.max(0, this.streetBlockToastTimer - dt);
      }
      if (this.bloodHintTimer > 0) {
        this.bloodHintTimer = Math.max(0, this.bloodHintTimer - dt);
      }

      if (this.meowHeld) {
        this.meowHoldDuration += dt;
        if (this.meowHoldDuration >= 0.32) {
          this.meowRepeatTimer -= dt;
          if (this.meowRepeatTimer <= 0) {
            this.triggerMeow(true);
            this.meowRepeatTimer = 0.72;
          }
        }
      }

      if (this.witchDeathActive) {
        this.updateWitchDeathCutscene(dt);
      } else if (this.level === 5 && this.meadowWorld) {
        // ===================================================================
        // LEVEL 5 TICK (Meadow Picnic: Good Reunion or Bad Lonely Ending)
        // ===================================================================
        this.cat.update(
          dt,
          this.meadowWorld.colliders,
          this.world.tunnel,
          this.needs.energy,
          1.0,
          false,
          false,
          (drain) => {
            this.needs.energy = Math.max(0, this.needs.energy - drain);
          },
        );

        if (this.meadowBadMode) {
          (this.scene.background as THREE.Color).setHex(0x7d92a6);
          this.fog.color.setHex(0x8ea2b5);
          this.fog.density = 0.018;

          this.meadowWorld.update(dt, now, this.cat.position, this.audio);
          const distToBlanket = Math.hypot(
            this.cat.position.x - this.meadowWorld.blanketCenter.x,
            this.cat.position.z - this.meadowWorld.blanketCenter.z,
          );
          if (distToBlanket <= 2.35) {
            this.triggerVictory('bad');
          }
        } else {
          (this.scene.background as THREE.Color).setHex(0x72bef5);
          this.fog.color.setHex(0x8fd0fa);
          this.fog.density = 0.011;

          const closeKitten = this.getNearestMeadowPlayingKitten(1.35);
          if (closeKitten) {
            this.catchMeadowKitten(closeKitten);
          }

          const { caughtCount, atPlateCount } = this.meadowWorld.update(
            dt,
            now,
            this.cat.position,
            this.audio,
          );
          this.meadowKittensReturned = caughtCount;
          this.allKittensAtPicnic = atPlateCount >= KITTENS_TOTAL;

          if (caughtCount >= KITTENS_TOTAL && !this.notifiedAllAtPicnic) {
            this.notifiedAllAtPicnic = true;
            this.showToast(TRANSLATIONS[this.lang].allKittensPicnicToast, 5.0);
          }

          const distToBlanket = Math.hypot(
            this.cat.position.x - this.meadowWorld.blanketCenter.x,
            this.cat.position.z - this.meadowWorld.blanketCenter.z,
          );
          if (this.allKittensAtPicnic && distToBlanket <= 2.25) {
            this.triggerVictory('good');
          }
        }

        this.updateNeeds(dt);
      } else if (this.level === 4 && this.mountainWorld) {
        // ===================================================================
        // LEVEL 4 TICK (Mountain Pass & Dark Cave: Morning Dawn vs Stormy Night)
        // ===================================================================
        this.cat.update(
          dt,
          this.mountainWorld.colliders,
          this.world.tunnel,
          this.needs.energy,
          1.0,
          false,
          false,
          (drain) => {
            this.needs.energy = Math.max(0, this.needs.energy - drain);
          },
          this.mountainWorld.getGroundHeightAt,
        );
        this.mountainWorld.clampToPath(this.cat.position);
        this.cat.refreshCamera();

        const mRes = this.mountainWorld.update(dt, now, this.cat.position, this.audio);
        (this.scene.background as THREE.Color).setHex(mRes.skyHex);
        this.fog.color.setHex(mRes.fogHex);
        this.fog.density = mRes.fogDensity;
        this.kittensFollowing = mRes.kittensLeft;

        if (mRes.snatchedNow !== null) {
          this.captureFlashTimer = 0.45;
          this.showToast(TRANSLATIONS[this.lang].kittenSnatchedToast, 3.8);
        }

        if (mRes.reachedMeadow) {
          this.enterLevel5(this.level4Mode === 'night_rain', false);
        } else {
          this.updateNeeds(dt);
        }
      } else if (this.level === 3 && this.forestWorld) {
        // ===================================================================
        // LEVEL 3 TICK (Dark Forest, 3 Kittens & Bogeyman Chase Over Fallen Logs)
        // ===================================================================
        this.cat.update(
          dt,
          this.forestWorld.colliders,
          this.world.tunnel,
          this.needs.energy,
          1.0,
          false,
          false,
          (drain) => {
            this.needs.energy = Math.max(0, this.needs.energy - drain);
          },
        );
        this.forestWorld.clampToWalkable(this.cat.position);
        this.cat.refreshCamera();

        (this.scene.background as THREE.Color).setHex(0x131a18);
        this.fog.color.setHex(0x131a18);
        this.fog.density = 0.21;

        const { hitStreetBlock, bogeymanCaught } = this.forestWorld.update(
          dt,
          now,
          this.cat.position,
          this.audio,
        );
        if (hitStreetBlock && this.streetBlockToastTimer <= 0) {
          this.streetBlockToastTimer = 3.5;
          this.showToast(TRANSLATIONS[this.lang].streetBlockedToast, 3.5);
        }

        if (bogeymanCaught) {
          this.startWitchDeathCutscene(this.forestWorld.chaseBogey);
        } else if (
          this.level3Chasing &&
          Math.abs(this.cat.position.x) <= 3.9 &&
          this.cat.position.z <= 19.35
        ) {
          this.enterBarnChoice();
        } else {
          if (!this.level3Chasing) {
            // Auto-rescue kitten on close contact (< 1.25m)
            const closeKitten = this.getNearestMissingKitten(1.25);
            if (closeKitten) {
              this.rescueMissingKitten(closeKitten);
            }
          }
          this.updateNeeds(dt);
        }
      } else if (this.level === 2 && this.streetWorld) {
        // ===================================================================
        // LEVEL 2 TICK (Barn in Woods -> Winding Trail -> Brighter Dark Street)
        // ===================================================================
        this.cat.update(
          dt,
          this.streetWorld.colliders,
          this.world.tunnel,
          this.needs.energy,
          1.0,
          false,
          false,
          (drain) => {
            this.needs.energy = Math.max(0, this.needs.energy - drain);
          },
        );

        (this.scene.background as THREE.Color).setHex(0x101518);
        this.fog.color.setHex(0x101518);
        this.fog.density = 0.056; // +15%+ visibility while far road end disappears into mist

        const { dogDanger, dogCaught, witchCaught } = this.streetWorld.update(
          dt,
          now,
          this.cat.position,
          this.audio,
        );
        this.dogDanger = dogDanger;

        if (witchCaught) {
          this.startWitchDeathCutscene(this.streetWorld.stalkWitch);
        } else if (dogCaught) {
          this.triggerGameOver('dog');
        } else {
          const diedOfHunger = this.updateNeeds(dt);
          if (diedOfHunger) {
            this.triggerGameOver('starvation');
          } else if (this.returningToBarn && this.isNearKittensBox()) {
            // Returning to box after catching all 5 mice -> kittens are gone -> Level 3!
            this.enterLevel3(false);
          }
        }
      } else {
        // ===================================================================
        // LEVEL 1 TICK (Apartment Escape to Bride Cat)
        // ===================================================================
        if (this.cageStinkNoticeTimer > 0) {
          this.cageStinkNoticeTimer -= dt;
          if (this.cageStinkNoticeTimer <= 0 && this.world.cage.stinkLevel >= 100) {
            this.owner.triggerCleanCage();
          }
        }

        const inCage = this.isCatInCage();
        const nearLitter = this.isNearLitter();
        const digBlocked = this.owner.isOwnerWatchingBathroom(this.cat);
        const holdingDig = this.lmbHeld || this.rKeyHeld;

        const diggingShaft =
          holdingDig && !this.cat.isUnderground && !this.cat.isOutside && nearLitter && !inCage && !digBlocked;
        const diggingUnderground = holdingDig && this.cat.isUnderground;
        this.isDigging = diggingShaft || diggingUnderground;

        if (diggingShaft) {
          this.world.tunnel.shaftDepth = Math.min(1.35, this.world.tunnel.shaftDepth + dt * 0.85);
          this.world.litter.dirtRim.visible = true;
          this.world.litter.sandBed.position.y = Math.max(-0.4, 0.08 - this.world.tunnel.shaftDepth * 0.45);
          if (this.world.tunnel.shaftDepth > 0.3) {
            this.world.litter.sandBed.visible = false;
          }
          this.digSoundTimer -= dt;
          if (this.digSoundTimer <= 0) {
            this.audio.playLitterDig();
            this.digSoundTimer = 0.25;
          }
          if (this.world.tunnel.shaftDepth >= 1.25) {
            this.dropIntoTunnel();
          }
        } else if (diggingUnderground) {
          this.digCarveTimer -= dt;
          if (this.digCarveTimer <= 0) {
            this.carveForwardCell();
            this.digCarveTimer = 0.18;
          }
        }

        this.cat.update(
          dt,
          this.world.colliders,
          this.world.tunnel,
          this.needs.energy,
          1.0,
          diggingShaft,
          diggingUnderground,
          (drain) => {
            this.needs.energy = Math.max(0, this.needs.energy - drain);
          },
        );

        if (this.tunnelAutoClimbCooldown > 0) {
          this.tunnelAutoClimbCooldown = Math.max(0, this.tunnelAutoClimbCooldown - dt);
        }

        if (this.cat.isUnderground) {
          this.tunnelLight.intensity = 2.4;
          this.tunnelLight.position.set(this.cat.position.x, -1.08, this.cat.position.z);

          const nearestExit = this.getNearestTunnelExit(Infinity);
          if (nearestExit) {
            this.tunnelExitLight.intensity = 5.5;
            this.tunnelExitLight.position.set(nearestExit.x, -0.55, nearestExit.z);
            // Auto-climb when stepping right into the bright blue moonlight beam
            const exitDist = Math.hypot(this.cat.position.x - nearestExit.x, this.cat.position.z - nearestExit.z);
            if (exitDist < 0.44 && this.tunnelAutoClimbCooldown <= 0) {
              this.tryClimbShaft();
            }
          } else {
            this.tunnelExitLight.intensity = 0;
          }

          (this.scene.background as THREE.Color).setHex(0x0a0705);
          this.fog.color.setHex(0x0a0705);
          this.fog.density = 0.21;
        } else if (this.cat.isOutside) {
          this.tunnelLight.intensity = 0;
          this.tunnelExitLight.intensity = 0;
          (this.scene.background as THREE.Color).setHex(0x131a17);
          this.fog.color.setHex(0x131a17);
          this.fog.density = 0.105;
        } else {
          this.tunnelLight.intensity = 0;
          this.tunnelExitLight.intensity = 0;
          (this.scene.background as THREE.Color).setHex(0x161816);
          this.fog.color.setHex(0x161816);
          this.fog.density = 0.115;
        }

        const flicker = Math.sin(now * 0.023) * Math.sin(now * 0.067) > 0.88 ? 2.6 : 3.6;
        this.livingBulbLight.intensity = flicker;

        this.updateDoorsCageAndBride(dt, now);
        this.updatePropsPhysics(dt);

        const diedOfHunger = this.updateNeeds(dt);
        if (diedOfHunger) {
          this.triggerGameOver('starvation');
        } else if (this.cat.isOutside && this.cat.position.distanceTo(this.world.bridePos) <= 1.45) {
          this.enterLevel2(false);
        } else {
          const t = TRANSLATIONS[this.lang];
          this.owner.update(
            dt,
            this.cat,
            diggingShaft,
            inCage,
            (reason) => this.sendCatToCage(reason),
            () =>
              this.showToast(
                this.lang === 'ru' ? 'Хозяин насыпал свежий корм в миску!' : 'Owner poured fresh kibble!',
              ),
            () => {
              if (this.isCatInCage()) {
                this.showToast(t.cageFailedEscapeToast);
              } else {
                this.showToast(t.cageEscapedToast);
              }
            },
          );
        }
      }

      if (this.screen === 'playing') {
        this.hudTimer += dt;
        if (this.hudTimer >= 0.08) {
          this.hudTimer = 0;
          this.emitHud();
        }
      }
    }

    // CRITICAL: Always render & schedule next frame regardless of screen transitions!
    this.retroPost.render(this.renderer, this.scene, this.camera, now * 0.001);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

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

  public dispose(): void {
    this.disposed = true;
    this.audio.stopAmbient();
    this.audio.stopChaseMusic();
    this.audio.stopRain();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('mousemove', this.boundMouseMove);
    this.renderer.domElement.removeEventListener('mousedown', this.boundMouseDown);
    window.removeEventListener('mouseup', this.boundMouseUp);
    document.removeEventListener('pointerlockchange', this.boundPointerLockChange);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.boundContextLost);

    this.retroPost.dispose();
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
        else mesh.material.dispose();
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.mountEl) {
      this.mountEl.removeChild(this.renderer.domElement);
    }
  }
}
