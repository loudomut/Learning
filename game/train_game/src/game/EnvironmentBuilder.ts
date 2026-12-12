import * as THREE from 'three';
import { GameModelCatalog } from './GameModelAssets';
import {
  animateHumanoid,
  createCharacterGeometryLibrary,
  createHumanoid,
  HumanoidRig,
  TrackFn,
} from './CharacterBuilder';
import {
  createBallastBumpTexture,
  createBallastTexture,
  createConcreteSlabBumpTexture,
  createConcreteSlabTexture,
  createGrassBumpTexture,
  createGrassGroundTexture,
  createHorizonCurtainTexture,
  createPoolTileBumpTexture,
  createPoolTileTexture,
  createRoadBumpTexture,
  createRoadTexture,
  createRoofShingleBumpTexture,
  createRoofShingleTexture,
  createSoftGlowPoolTexture,
  createTreeBarkBumpTexture,
  createTreeBarkTexture,
} from './ProceduralTextures';
import { GardenPlotState, InteractiveTarget, UpgradeLevels } from './types';

export interface EnvironmentUpdateResult {
  postmanArrivedAtDoor: boolean;
  postmanFinishedLeaving: boolean;
  zombieDoorKnock: boolean;
  zombieMoanDist: number | null;
  pennywiseScreamerTriggered: boolean;
  fireworkPop: boolean;
  villageExploded: boolean;
  nearestPesterDist: number | null;
  gooseHonkProx: number | null;
  babkaGruntProx: number | null;
  churchChoirProx: number;
  cowMooTrigger: boolean;
}

export interface ZombieShotResult {
  hit: boolean;
  killed: boolean;
  headshot: boolean;
  hitPos?: THREE.Vector3;
}

export interface EnvironmentRig {
  group: THREE.Group;
  clickables: THREE.Object3D[];
  horizonMaterial: THREE.MeshBasicMaterial;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  ambientLight: THREE.AmbientLight;
  streetLampLight: THREE.PointLight;
  crossingBulbMatA: THREE.MeshBasicMaterial;
  crossingBulbMatB: THREE.MeshBasicMaterial;
  rebuildDogProps: (upgrades: UpgradeLevels) => void;
  rebuildYardUpgrades: (upgrades: UpgradeLevels) => void;
  updateGardenPlotsVisuals: (plots: GardenPlotState[]) => void;
  setBbqCooking: (cooking: boolean) => void;
  setMushroomVisible: (index: number, visible: boolean) => void;
  setDogFedVisual: (fed: boolean) => void;
  setDogKibbleLevel: (level: number) => void;
  setPostmanState: (state: 'hidden' | 'arriving' | 'waiting' | 'leaving') => void;
  setEerieNoteVisible: (visible: boolean) => void;
  setBabaykaState: (state: 'hidden' | 'lurking' | 'screaming') => void;
  setYardGateOpen: (open: boolean) => void;
  setBanyaDoorOpen: (open: boolean) => void;
  kickDogBall: (dirX: number, dirZ: number) => void;
  setSunVisual: (sunPos: THREE.Vector3, sunVisibility: number, duskFactor: number) => void;
  setBearMode: (enabled: boolean) => void;
  setZombieInvasion: (enabled: boolean) => void;
  setAugustDay: (augustDay: number) => void;
  triggerLightning: () => void;
  startAug6Fireworks: () => void;
  resetAug6VillageState: () => void;
  isAug6Exploded: () => boolean;
  shootWireBird: (ray: THREE.Ray) => { hit: boolean; hitPos?: THREE.Vector3 };
  shootZombie: (ray: THREE.Ray, oneShotKill: boolean) => ZombieShotResult;
  shootAugNpc: (ray: THREE.Ray) => { hit: boolean; kind?: 'gypsy' | 'goose' | 'babka'; hitPos?: THREE.Vector3 };
  updateWeatherAndDog: (
    dt: number,
    elapsedSec: number,
    nightFactor: number,
    isRaining: boolean,
    dogExcited: boolean,
    dogEating: boolean,
    dogFedToday: boolean,
    playerX: number,
    playerZ: number,
  ) => EnvironmentUpdateResult;
  dispose: () => void;
}

export const STATION_TREE_COORDS: readonly [number, number, number][] = [
  // North & West meadows (clear of cabin, road, and all village houses)
  [-22, -14, 1.15], [-31, -18, 1.25], [-42, -16, 1.1], [-53, -14, 1.3],
  [-64, -18, 1.2], [-18, -28, 1.05], [-29, -32, 1.3], [-44, -29, 1.15],
  [-58, -32, 1.25], [-14, -44, 1.2], [-26, -48, 1.1], [-37, -53, 1.3],
  [-68, -42, 1.2], [-72, -12, 1.15],
  // North & East meadows
  [14, -15, 1.15], [22, -21, 1.25], [32, -16, 1.1], [44, -18, 1.3],
  [56, -15, 1.2], [68, -20, 1.25], [16, -32, 1.2], [28, -33, 1.1],
  [42, -34, 1.3], [58, -36, 1.15], [15, -48, 1.25], [31, -52, 1.2],
  [48, -51, 1.3], [70, -34, 1.1],
  // South & West outer perimeter (well outside cabin/yard & SW village houses)
  [-24, 19, 1.15], [-34, 24, 1.25], [-46, 20, 1.2], [-58, 18, 1.3],
  [-68, 24, 1.15], [-22, 34, 1.2], [-33, 38, 1.3], [-58, 31, 1.15],
  [-62, 42, 1.25], [-16, 48, 1.2], [-27, 55, 1.3],
  // South & East outer perimeter (clear of Zone B village houses at [28,38], [40,43], [52,40])
  [14, 18, 1.15], [24, 22, 1.25], [36, 19, 1.2], [49, 17, 1.3],
  [62, 22, 1.2], [16, 33, 1.25], [21, 32, 1.15], [46, 31, 1.25],
  [60, 34, 1.2], [25, 48, 1.25], [36, 54, 1.2], [52, 52, 1.3],
];

const RAW_VILLAGE_HUTS: readonly [number, number, number][] = [
  // NW village cluster
  [-52, -44, 1.05], [-42, -46, 0.98], [-34, -42, 1.02], [-46, -56, 1.1],
  // NE village cluster
  [28, -42, 1.05], [39, -45, 0.96], [51, -43, 1.08], [62, -46, 1.0],
  // SW hamlet
  [-52, 39, 1.04], [-40, 44, 0.98], [-32, 48, 1.05],
  // SE hamlet
  [28, 38, 1.02], [40, 43, 1.08], [52, 40, 0.96],
];

export const STATION_VILLAGE_HUTS: readonly { x: number; z: number; scale: number; rotY: number }[] =
  RAW_VILLAGE_HUTS.map(([x, z, scale], idx) => ({
    x,
    z,
    scale,
    rotY: Math.atan2(-x, -z) + ((idx % 3) - 1) * 0.18,
  }));

function createVdvSingletTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#1d4ed8';
  for (let y = 0; y < 128; y += 16) {
    ctx.fillRect(0, y, 128, 8);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWatermelonTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1f7a34';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#0d3b18';
  for (let s = 0; s < 10; s++) {
    const cx = s * 25.6 + 8;
    ctx.beginPath();
    ctx.moveTo(cx - 5, 0);
    for (let y = 0; y <= 128; y += 16) {
      const wob = Math.sin(y * 0.25 + s * 1.7) * 4;
      ctx.lineTo(cx + 5 + wob, y);
    }
    for (let y = 128; y >= 0; y -= 16) {
      const wob = Math.sin(y * 0.25 + s * 1.7 + 1.1) * 4;
      ctx.lineTo(cx - 5 + wob, y);
    }
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function envHash2d(x: number, y: number): number {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function createPlatformConcreteTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#96968f';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 46; i++) {
    const x = envHash2d(i, 61) * 512;
    const y = envHash2d(i, 62) * 512;
    const r = 24 + envHash2d(i, 63) * 82;
    const tint = i % 2 === 0 ? '58, 62, 64' : '226, 221, 207';
    const patch = ctx.createRadialGradient(x, y, 0, x, y, r);
    patch.addColorStop(0, `rgba(${tint}, 0.09)`);
    patch.addColorStop(1, `rgba(${tint}, 0)`);
    ctx.fillStyle = patch;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Long cast-concrete panels with fine expansion joints; avoid the checkerboard look.
  ctx.fillStyle = 'rgba(45, 47, 48, 0.24)';
  ctx.fillRect(255, 0, 2, 512);
  ctx.fillRect(0, 255, 512, 2);
  ctx.fillStyle = 'rgba(244, 241, 231, 0.26)';
  ctx.fillRect(257, 0, 1, 512);
  ctx.fillRect(0, 257, 512, 1);
  for (let i = 0; i < 2600; i++) {
    const x = envHash2d(i, 64) * 512;
    const y = envHash2d(i, 65) * 512;
    const alpha = 0.025 + envHash2d(i, 66) * 0.055;
    ctx.fillStyle = i % 2 === 0 ? `rgba(39, 42, 43, ${alpha})` : `rgba(246, 244, 234, ${alpha})`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createPlatformConcreteBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#898989';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 2600; i++) {
    const px = Math.abs(Math.sin(i * 19.3) * 43758.5) % 1;
    const py = Math.abs(Math.sin(i * 71.7) * 24634.6) % 1;
    const v = 118 + Math.floor(envHash2d(i, 66) * 28);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(px * 512, py * 512, 2, 2);
  }
  ctx.fillStyle = '#5d5d5d';
  ctx.fillRect(255, 0, 2, 512);
  ctx.fillRect(0, 255, 512, 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createCrosswalkSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // High-visibility fluorescent yellow-green backing frame (modern Russian 5.19 sign)
  ctx.fillStyle = '#d9f99d';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#365314';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 248);

  // Blue inner square
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(22, 22, 212, 212);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(26, 26, 204, 204);

  // White triangle
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(128, 46);
  ctx.lineTo(212, 202);
  ctx.lineTo(44, 202);
  ctx.closePath();
  ctx.fill();

  // Zebra stripes inside triangle bottom
  ctx.fillStyle = '#111827';
  [84, 108, 134, 160].forEach((sx) => {
    ctx.fillRect(sx, 178, 14, 18);
  });

  // Walking pedestrian silhouette
  ctx.beginPath();
  ctx.arc(128, 92, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#111827';
  ctx.beginPath();
  ctx.moveTo(128, 108);
  ctx.lineTo(124, 144);
  ctx.lineTo(104, 176);
  ctx.moveTo(124, 144);
  ctx.lineTo(148, 174);
  ctx.moveTo(126, 118);
  ctx.lineTo(102, 138);
  ctx.moveTo(126, 118);
  ctx.lineTo(152, 134);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function create5GSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 116);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 74px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('5G', 108, 66);

  // Signal bars
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = '#22c55e';
    const bh = 18 + i * 14;
    ctx.fillRect(172 + i * 16, 94 - bh, 11, bh);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createGasCanopyTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 96, 512, 20);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 116, 512, 12);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('АЗС · 95 · ДТ', 256, 50);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createGasTotemTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 256, 120);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 120, 256, 18);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('АЗС', 128, 82);

  const rows: [string, string, string][] = [
    ['95', '58.40', '#4ade80'],
    ['92', '52.90', '#4ade80'],
    ['ДТ', '64.10', '#fbbf24'],
  ];
  rows.forEach(([fuel, price, col], idx) => {
    const ry = 175 + idx * 102;
    ctx.fillStyle = '#27272a';
    ctx.fillRect(18, ry, 220, 78);
    ctx.fillStyle = '#f4f4f5';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(fuel, 32, ry + 50);
    ctx.fillStyle = col;
    ctx.font = 'bold 38px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(price, 224, ry + 52);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createStationNameTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 7;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ХАЦАПЕТОВКА', 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createStolenNoteTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 176;
  const ctx = canvas.getContext('2d')!;

  // Crumpled yellowed paper sheet
  ctx.fillStyle = '#f5eedc';
  ctx.fillRect(10, 12, 236, 152);
  ctx.strokeStyle = '#b4a582';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 12, 236, 152);

  // Subtle crease shadows
  ctx.strokeStyle = 'rgba(120, 100, 70, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(14, 62);
  ctx.lineTo(240, 88);
  ctx.moveTo(130, 16);
  ctx.lineTo(106, 160);
  ctx.stroke();

  // Masking tape strips on corners
  ctx.fillStyle = 'rgba(214, 198, 154, 0.85)';
  ctx.fillRect(22, 4, 48, 18);
  ctx.fillRect(184, 4, 48, 18);

  // Bold handwritten "украден"
  ctx.save();
  ctx.translate(128, 92);
  ctx.rotate(-0.04);
  ctx.fillStyle = '#7f1d1d';
  ctx.font = 'bold 48px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('украден', 0, -6);
  ctx.strokeStyle = '#991b1b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-88, 26);
  ctx.lineTo(88, 22);
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createWolfSunTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Solar corona halo
  const grad = ctx.createRadialGradient(128, 134, 42, 128, 134, 122);
  grad.addColorStop(0, '#fef08a');
  grad.addColorStop(0.58, '#f59e0b');
  grad.addColorStop(0.84, 'rgba(234, 88, 12, 0.55)');
  grad.addColorStop(1, 'rgba(234, 88, 12, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(128, 134, 120, 0, Math.PI * 2);
  ctx.fill();

  // Flaming solar rays around wolf head
  ctx.fillStyle = '#fb923c';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.save();
    ctx.translate(128, 134);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(-10, -78);
    ctx.lineTo(0, -112);
    ctx.lineTo(10, -78);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Pointed wolf ears
  ctx.fillStyle = '#b45309';
  ctx.beginPath();
  ctx.moveTo(64, 96);
  ctx.lineTo(54, 24);
  ctx.lineTo(102, 74);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(192, 96);
  ctx.lineTo(202, 24);
  ctx.lineTo(154, 74);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.moveTo(70, 90);
  ctx.lineTo(62, 40);
  ctx.lineTo(94, 76);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(186, 90);
  ctx.lineTo(194, 40);
  ctx.lineTo(162, 76);
  ctx.closePath();
  ctx.fill();

  // Golden-amber wolf sun head
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(128, 134, 68, 0, Math.PI * 2);
  ctx.fill();

  // Fur cheek tufts
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(56, 132);
  ctx.lineTo(44, 152);
  ctx.lineTo(68, 158);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(200, 132);
  ctx.lineTo(212, 152);
  ctx.lineTo(188, 158);
  ctx.closePath();
  ctx.fill();

  // Angry glaring slanted brows & eyes
  ctx.fillStyle = '#451a03';
  ctx.beginPath();
  ctx.moveTo(80, 108);
  ctx.lineTo(114, 122);
  ctx.lineTo(86, 128);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(176, 108);
  ctx.lineTo(142, 122);
  ctx.lineTo(170, 128);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(97, 121, 5.5, 0, Math.PI * 2);
  ctx.arc(159, 121, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Wolf muzzle & nose
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.ellipse(128, 146, 28, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#291509';
  ctx.beginPath();
  ctx.moveTo(116, 135);
  ctx.lineTo(140, 135);
  ctx.lineTo(128, 150);
  ctx.closePath();
  ctx.fill();

  // Snarling dark mouth & bared sharp fangs!
  ctx.fillStyle = '#3f0d12';
  ctx.beginPath();
  ctx.ellipse(128, 174, 34, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  const fangs: [number, number, number][] = [
    [102, 162, 17],
    [114, 161, 10],
    [128, 160, 10],
    [142, 161, 10],
    [154, 162, 17],
  ];
  fangs.forEach(([fx, fy, fl]) => {
    ctx.beginPath();
    ctx.moveTo(fx - 5, fy);
    ctx.lineTo(fx + 5, fy);
    ctx.lineTo(fx, fy + fl);
    ctx.closePath();
    ctx.fill();
  });
  // Lower fangs
  [
    [108, 186, 12],
    [122, 187, 8],
    [134, 187, 8],
    [148, 186, 12],
  ].forEach(([fx, fy, fl]) => {
    ctx.beginPath();
    ctx.moveTo(fx - 4, fy);
    ctx.lineTo(fx + 4, fy);
    ctx.lineTo(fx, fy - fl);
    ctx.closePath();
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createFairSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 112);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 246, 102);

  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 128, 42);

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(subtitle, 128, 80);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createChurchFrescoTexture(variant: number, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  // Warm parchment & gold church mural palette
  const bg = ctx.createLinearGradient(0, 0, 0, 192);
  bg.addColorStop(0, '#1e3a8a');
  bg.addColorStop(0.55, '#b45309');
  bg.addColorStop(1, '#fef3c7');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 192);

  // Decorative arched border
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 240, 176);

  // Radiant golden halo rays
  ctx.fillStyle = 'rgba(254, 240, 138, 0.34)';
  ctx.beginPath();
  ctx.arc(128, 88, 62, 0, Math.PI * 2);
  ctx.fill();

  if (variant === 0) {
    // Simple glowing Latin cross above sunlit hills & olive branches
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(122, 34, 12, 92);
    ctx.fillRect(96, 56, 64, 12);
    ctx.fillStyle = '#166534';
    ctx.beginPath();
    ctx.arc(78, 166, 58, Math.PI, Math.PI * 2);
    ctx.arc(178, 166, 58, Math.PI, Math.PI * 2);
    ctx.fill();
  } else {
    // White dove of peace in heavenly golden rays
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(128, 92, 22, 11, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(118, 90);
    ctx.lineTo(84, 58);
    ctx.lineTo(132, 82);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(134, 88);
    ctx.lineTo(172, 62);
    ctx.lineTo(142, 94);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createStainedGlassTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const palette = ['#1d4ed8', '#0ea5e9', '#eab308', '#dc2626', '#7e22ce', '#15803d'];
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 128; x += 32) {
      ctx.fillStyle = palette[((x / 32) + (y / 32)) % palette.length];
      ctx.fillRect(x, y, 32, 32);
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, 32, 32);
    }
  }

  // Radiant central Christian cross in stained glass
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(56, 48, 16, 152);
  ctx.fillRect(28, 88, 72, 16);
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 4;
  ctx.strokeRect(56, 48, 16, 152);
  ctx.strokeRect(28, 88, 72, 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function buildEnvironment(
  scene: THREE.Scene,
  maxAnisotropy: number,
  characterModels?: GameModelCatalog,
): EnvironmentRig {
  const group = new THREE.Group();
  const clickables: THREE.Object3D[] = [];
  const disposables: { dispose: () => void }[] = [];
  const trackChar: TrackFn = (d) => {
    disposables.push(d);
    return d;
  };
  const charLib = createCharacterGeometryLibrary(trackChar, characterModels);

  const hemiLight = new THREE.HemisphereLight(0xc8e4ff, 0x3b4d42, 0.85);
  scene.add(hemiLight);

  const ambientLight = new THREE.AmbientLight(0xd8e4f0, 0.14);
  scene.add(ambientLight);

  const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.25);
  sunLight.position.set(28, 40, 22);
  sunLight.castShadow = false;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -26;
  sunLight.shadow.camera.right = 26;
  sunLight.shadow.camera.top = 26;
  sunLight.shadow.camera.bottom = -26;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 115;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.032;
  sunLight.shadow.radius = 2.6;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Visible Glowing Sky Sun (parented directly to scene so visible at both Station and Sochi!)
  const sunGroup = new THREE.Group();
  const sunCoreGeo = new THREE.SphereGeometry(4.2, 18, 14);
  const sunCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfffbeb,
    transparent: true,
    opacity: 0,
    fog: false,
    depthWrite: false,
  });
  const sunCore = new THREE.Mesh(sunCoreGeo, sunCoreMat);

  const sunCoronaGeo = new THREE.SphereGeometry(7.2, 18, 14);
  const sunCoronaMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    fog: false,
    depthWrite: false,
  });
  const sunCorona = new THREE.Mesh(sunCoronaGeo, sunCoronaMat);

  const sunHaloGeo = new THREE.SphereGeometry(12.2, 18, 14);
  const sunHaloMat = new THREE.MeshBasicMaterial({
    color: 0xfb923c,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    fog: false,
    depthWrite: false,
  });
  const sunHalo = new THREE.Mesh(sunHaloGeo, sunHaloMat);

  const wolfSunTex = createWolfSunTexture(maxAnisotropy);
  const sunWolfGeo = new THREE.PlaneGeometry(14.5, 14.5);
  const sunWolfMat = new THREE.MeshBasicMaterial({
    map: wolfSunTex,
    transparent: true,
    alphaTest: 0.08,
    fog: false,
    depthWrite: false,
  });
  const sunWolfMesh = new THREE.Mesh(sunWolfGeo, sunWolfMat);
  sunWolfMesh.visible = false;

  sunGroup.add(sunCore, sunCorona, sunHalo, sunWolfMesh);
  sunGroup.visible = false;
  scene.add(sunGroup);
  disposables.push(
    sunCoreGeo,
    sunCoreMat,
    sunCoronaGeo,
    sunCoronaMat,
    sunHaloGeo,
    sunHaloMat,
    wolfSunTex,
    sunWolfGeo,
    sunWolfMat,
  );
  const _sunCoreDayCol = new THREE.Color(0xfffbeb);
  const _sunCoreDuskCol = new THREE.Color(0xfdba74);
  const _sunCoronaDayCol = new THREE.Color(0xfde047);
  const _sunCoronaDuskCol = new THREE.Color(0xf97316);

  // Ground apron (matte Lambertian turf with fibrous grass bump map — zero glossy plate reflection)
  const grassTex = createGrassGroundTexture();
  grassTex.anisotropy = maxAnisotropy;
  const grassBumpTex = createGrassBumpTexture();
  grassBumpTex.anisotropy = maxAnisotropy;
  disposables.push(grassTex, grassBumpTex);

  const groundGeo = new THREE.CircleGeometry(95, 48);
  const groundMat = new THREE.MeshStandardMaterial({
    map: grassTex,
    bumpMap: grassBumpTex,
    bumpScale: 0.075,
    roughness: 1.0,
    metalness: 0.0,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.userData.isGroundSurface = true;
  group.add(ground);
  disposables.push(groundGeo, groundMat);

  // 2D Horizon Curtain ("ширма")
  const horizonTex = createHorizonCurtainTexture();
  horizonTex.anisotropy = maxAnisotropy;
  disposables.push(horizonTex);

  const horizonGeo = new THREE.CylinderGeometry(92, 92, 34, 48, 1, true);
  const horizonMaterial = new THREE.MeshBasicMaterial({
    map: horizonTex,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    fog: true,
    color: new THREE.Color(0xffffff),
  });
  const horizonMesh = new THREE.Mesh(horizonGeo, horizonMaterial);
  horizonMesh.position.y = 14;
  group.add(horizonMesh);
  disposables.push(horizonGeo, horizonMaterial);

  // Night Sky Starfield Dome (visible at night when NOT raining)
  const starCount = 460;
  const starPos = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    // Elevation between 12° and 86° above horizon
    const phi = 0.2 + Math.random() * 1.25;
    const r = 84 + Math.random() * 4;
    starPos[i * 3] = r * Math.cos(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.sin(phi) + 2;
    starPos[i * 3 + 2] = r * Math.cos(phi) * Math.sin(theta);

    const tintPick = Math.random();
    if (tintPick < 0.25) {
      // Pale blue star
      starColors[i * 3] = 0.78;
      starColors[i * 3 + 1] = 0.88;
      starColors[i * 3 + 2] = 1.0;
    } else if (tintPick < 0.45) {
      // Warm amber-white star
      starColors[i * 3] = 1.0;
      starColors[i * 3 + 1] = 0.92;
      starColors[i * 3 + 2] = 0.75;
    } else {
      // Crisp white star
      const b = 0.85 + Math.random() * 0.15;
      starColors[i * 3] = b;
      starColors[i * 3 + 1] = b;
      starColors[i * 3 + 2] = b;
    }
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const starSpriteCanvas = document.createElement('canvas');
  starSpriteCanvas.width = 32;
  starSpriteCanvas.height = 32;
  const starSpriteCtx = starSpriteCanvas.getContext('2d')!;
  const starGlow = starSpriteCtx.createRadialGradient(16, 16, 0, 16, 16, 16);
  starGlow.addColorStop(0, 'rgba(255,255,255,1)');
  starGlow.addColorStop(0.22, 'rgba(255,255,255,0.9)');
  starGlow.addColorStop(0.62, 'rgba(255,255,255,0.24)');
  starGlow.addColorStop(1, 'rgba(255,255,255,0)');
  starSpriteCtx.fillStyle = starGlow;
  starSpriteCtx.fillRect(0, 0, 32, 32);
  const starSprite = new THREE.CanvasTexture(starSpriteCanvas);
  starSprite.colorSpace = THREE.SRGBColorSpace;
  const starMat = new THREE.PointsMaterial({
    size: 0.78,
    sizeAttenuation: true,
    vertexColors: true,
    map: starSprite,
    transparent: true,
    opacity: 0,
    alphaTest: 0.015,
    depthWrite: false,
    fog: false,
  });
  const starField = new THREE.Points(starGeo, starMat);
  starField.visible = false;
  group.add(starField);
  disposables.push(starGeo, starMat, starSprite);

  // High-Altitude Airplane Contrails (wispy trails appearing & fading in the sky, NO plane meshes!)
  const contrailCanvas = document.createElement('canvas');
  contrailCanvas.width = 256;
  contrailCanvas.height = 64;
  const cCtx = contrailCanvas.getContext('2d')!;
  cCtx.clearRect(0, 0, 256, 64);
  for (let i = 0; i < 42; i++) {
    const px = 16 + (i / 41) * 224;
    const py = 32 + Math.sin(i * 1.9) * 3.5;
    const edgeFade = Math.sin((i / 41) * Math.PI);
    const rx = 14 + (i % 5) * 2;
    const ry = 6 + (i % 4) * 2.5;
    const grad = cCtx.createRadialGradient(px, py, 0, px, py, rx);
    grad.addColorStop(0, `rgba(255, 255, 255, ${(0.42 * edgeFade).toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(244, 248, 255, ${(0.2 * edgeFade).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    cCtx.fillStyle = grad;
    cCtx.beginPath();
    cCtx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    cCtx.fill();
  }
  const contrailTex = new THREE.CanvasTexture(contrailCanvas);
  contrailTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(contrailTex);

  interface ContrailSlot {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    age: number;
    drawDuration: number;
    fadeDuration: number;
    cooldown: number;
    baseWidth: number;
    maxLength: number;
    dirX: number;
    dirZ: number;
    driftX: number;
    driftZ: number;
  }

  const contrailGeo = new THREE.PlaneGeometry(1, 1);
  disposables.push(contrailGeo);
  const contrails: ContrailSlot[] = [];

  const respawnContrail = (slot: ContrailSlot, initialDelay: number) => {
    const angle = Math.random() * Math.PI * 2;
    // Place high in North/East/West sky so visible through booth windows and yard
    const dist = 34 + Math.random() * 28;
    const alt = 22 + Math.random() * 14;
    slot.mesh.position.set(Math.cos(angle) * dist, alt, Math.sin(angle) * dist);
    const heading = angle + Math.PI * 0.45 + (Math.random() - 0.5) * 0.9;
    slot.dirX = Math.cos(heading);
    slot.dirZ = Math.sin(heading);
    slot.driftX = -slot.dirZ * (0.12 + Math.random() * 0.14);
    slot.driftZ = slot.dirX * (0.12 + Math.random() * 0.14);
    slot.mesh.rotation.set(Math.PI / 2, 0, heading);
    slot.baseWidth = 0.75 + Math.random() * 0.45;
    slot.maxLength = 34 + Math.random() * 22;
    slot.drawDuration = 14 + Math.random() * 6;
    slot.fadeDuration = 22 + Math.random() * 10;
    slot.age = -initialDelay;
    slot.cooldown = 12 + Math.random() * 18;
    slot.mat.opacity = 0;
    slot.mesh.visible = false;
  };

  for (let i = 0; i < 3; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: contrailTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
      color: new THREE.Color(0xf8fafc),
    });
    const mesh = new THREE.Mesh(contrailGeo, mat);
    group.add(mesh);
    disposables.push(mat);
    const slot: ContrailSlot = {
      mesh,
      mat,
      age: 0,
      drawDuration: 16,
      fadeDuration: 24,
      cooldown: 15,
      baseWidth: 0.9,
      maxLength: 42,
      dirX: 1,
      dirZ: 0,
      driftX: 0,
      driftZ: 0.15,
    };
    respawnContrail(slot, i === 0 ? 4 : i * 16);
    contrails.push(slot);
  }

  // Asphalt Road along Z axis (x = 0)
  const roadTex = createRoadTexture();
  roadTex.anisotropy = maxAnisotropy;
  const roadBumpTex = createRoadBumpTexture();
  roadBumpTex.anisotropy = maxAnisotropy;
  disposables.push(roadTex, roadBumpTex);

  const roadGeo = new THREE.PlaneGeometry(7.6, 180);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    bumpMap: roadBumpTex,
    bumpScale: 0.045,
    roughness: 0.88,
    metalness: 0.02,
    envMapIntensity: 0.14,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set(0, 0.03, 0);
  group.add(roadMesh);
  disposables.push(roadGeo, roadMat);

  // Pedestrian Crosswalk (Zebra + 2 Russian 5.19 Road Signs) across the highway at z = 10.5
  const zebraGeo = new THREE.PlaneGeometry(0.48, 2.55);
  const zebraMat = new THREE.MeshBasicMaterial({
    color: 0xf4f4f5,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  for (let zx = -2.85; zx <= 2.9; zx += 0.95) {
    const stripe = new THREE.Mesh(zebraGeo, zebraMat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(zx, 0.038, 10.5);
    group.add(stripe);
  }
  const signTex = createCrosswalkSignTexture(maxAnisotropy);
  const cwPostGeo = new THREE.CylinderGeometry(0.038, 0.042, 2.23, 8);
  const cwPostMat = new THREE.MeshStandardMaterial({ color: 0x71717a, roughness: 0.5, metalness: 0.65 });
  const cwPlateGeo = new THREE.BoxGeometry(0.64, 0.64, 0.035);
  const cwRimMat = new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.55 });
  const cwFaceMat = new THREE.MeshBasicMaterial({ map: signTex });
  const cwPlateMats = [cwRimMat, cwRimMat, cwRimMat, cwRimMat, cwFaceMat, cwFaceMat];
  // Single Russian 5.19 pedestrian crossing sign across the road (post ends cleanly at bottom of plate)
  const cwPost = new THREE.Mesh(cwPostGeo, cwPostMat);
  cwPost.position.set(4.05, 1.115, 10.5);
  const cwPlate = new THREE.Mesh(cwPlateGeo, cwPlateMats);
  cwPlate.position.set(4.05, 2.55, 10.5);
  group.add(cwPost, cwPlate);
  disposables.push(zebraGeo, zebraMat, signTex, cwPostGeo, cwPostMat, cwPlateGeo, cwRimMat, cwFaceMat);

  const railwayGroup = new THREE.Group();
  group.add(railwayGroup);

  // Stop lines on road (updated for moved barriers at z = ±2.45)
  const stopLineGeo = new THREE.PlaneGeometry(3.3, 0.35);
  const stopLineMat = new THREE.MeshBasicMaterial({ color: 0xe4e4e7 });
  const stopSouth = new THREE.Mesh(stopLineGeo, stopLineMat);
  stopSouth.rotation.x = -Math.PI / 2;
  stopSouth.position.set(-1.85, 0.04, 4.4);
  const stopNorth = new THREE.Mesh(stopLineGeo, stopLineMat);
  stopNorth.rotation.x = -Math.PI / 2;
  stopNorth.position.set(1.85, 0.04, -4.4);
  railwayGroup.add(stopSouth, stopNorth);
  disposables.push(stopLineGeo, stopLineMat);

  // Concrete porch & gravel walkway outside cabin South door (x = -7.35, z = 8.3..9.6)
  const concreteSlabTex = createConcreteSlabTexture(2, 2);
  concreteSlabTex.anisotropy = maxAnisotropy;
  const concreteSlabBump = createConcreteSlabBumpTexture(2, 2);
  concreteSlabBump.anisotropy = maxAnisotropy;
  disposables.push(concreteSlabTex, concreteSlabBump);

  const porchGeo = new THREE.BoxGeometry(2.8, 0.12, 2.2);
  const porchMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    map: concreteSlabTex,
    bumpMap: concreteSlabBump,
    bumpScale: 0.04,
    roughness: 0.88,
  });
  const porch = new THREE.Mesh(porchGeo, porchMat);
  porch.position.set(-8.0, 0.05, 9.2);
  group.add(porch);
  disposables.push(porchGeo, porchMat);

  // Railway Ballast along X axis (z = 0)
  const ballastTex = createBallastTexture();
  ballastTex.anisotropy = maxAnisotropy;
  const ballastBumpTex = createBallastBumpTexture();
  ballastBumpTex.anisotropy = maxAnisotropy;
  disposables.push(ballastTex, ballastBumpTex);

  const ballastGeo = new THREE.BoxGeometry(182, 0.14, 3.6);
  const ballastMat = new THREE.MeshStandardMaterial({
    map: ballastTex,
    bumpMap: ballastBumpTex,
    bumpScale: 0.14,
    roughness: 0.94,
    metalness: 0.02,
  });
  const ballast = new THREE.Mesh(ballastGeo, ballastMat);
  ballast.position.set(0, 0.05, 0);
  railwayGroup.add(ballast);
  disposables.push(ballastGeo, ballastMat);

  // Wooden Crossing Planks
  const plankGeo = new THREE.BoxGeometry(8.2, 0.14, 2.3);
  const plankMat = new THREE.MeshStandardMaterial({ color: 0x4b4238, roughness: 0.88 });
  const crossingDeck = new THREE.Mesh(plankGeo, plankMat);
  crossingDeck.position.set(0, 0.07, 0);
  railwayGroup.add(crossingDeck);
  disposables.push(plankGeo, plankMat);

  // Instanced Wooden Sleepers
  const sleeperCount = 210;
  const sleeperGeo = new THREE.BoxGeometry(0.24, 0.1, 2.45);
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x3b2d23, roughness: 0.92 });
  const sleeperInstanced = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < sleeperCount; i++) {
    const x = -84 + i * 0.8;
    dummy.position.set(x, 0.11, 0);
    dummy.updateMatrix();
    sleeperInstanced.setMatrixAt(i, dummy.matrix);
  }
  sleeperInstanced.computeBoundingSphere();
  railwayGroup.add(sleeperInstanced);
  disposables.push(sleeperGeo, sleeperMat);

  // Steel Rails
  const railGeo = new THREE.BoxGeometry(180, 0.12, 0.09);
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    roughness: 0.3,
    metalness: 0.85,
  });
  const railNorth = new THREE.Mesh(railGeo, railMat);
  railNorth.position.set(0, 0.19, -0.76);
  const railSouth = new THREE.Mesh(railGeo, railMat);
  railSouth.position.set(0, 0.19, 0.76);
  railwayGroup.add(railNorth, railSouth);
  disposables.push(railGeo, railMat);

  // Utility / Telegraph Poles + Crossarms + Sagging Overhead Wires
  const poleCount = 12;
  const poleXs: number[] = [];
  for (let i = 0; i < poleCount; i++) {
    poleXs.push(-72 + i * 13);
  }
  const poleGeo = new THREE.CylinderGeometry(0.09, 0.12, 6.2, 8);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.75 });
  const armGeo = new THREE.BoxGeometry(0.14, 0.12, 1.35);
  const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, poleCount);
  const armInst = new THREE.InstancedMesh(armGeo, poleMat, poleCount);

  poleXs.forEach((px, i) => {
    dummy.position.set(px, 3.1, -3.1);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px, 5.85, -3.1);
    dummy.updateMatrix();
    armInst.setMatrixAt(i, dummy.matrix);
  });
  poleInst.computeBoundingSphere();
  armInst.computeBoundingSphere();
  railwayGroup.add(poleInst, armInst);
  disposables.push(poleGeo, poleMat, armGeo);

  // Overhead sagging power/telegraph wires between every adjacent pole (single LineSegments draw call!)
  const wireVerts: number[] = [];
  const wireZOffsets = [-3.65, -2.55];
  const segmentsPerSpan = 8;
  for (let i = 0; i < poleXs.length - 1; i++) {
    const x1 = poleXs[i];
    const x2 = poleXs[i + 1];
    wireZOffsets.forEach((wz) => {
      for (let s = 0; s < segmentsPerSpan; s++) {
        const t0 = s / segmentsPerSpan;
        const t1 = (s + 1) / segmentsPerSpan;
        const px0 = THREE.MathUtils.lerp(x1, x2, t0);
        const px1 = THREE.MathUtils.lerp(x1, x2, t1);
        const sag0 = Math.sin(t0 * Math.PI) * 0.42;
        const sag1 = Math.sin(t1 * Math.PI) * 0.42;
        wireVerts.push(px0, 5.9 - sag0, wz, px1, 5.9 - sag1, wz);
      }
    });
  }
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wireVerts, 3));
  const wireMat = new THREE.LineBasicMaterial({ color: 0x1e2024 });
  const wires = new THREE.LineSegments(wireGeo, wireMat);
  railwayGroup.add(wires);
  disposables.push(wireGeo, wireMat);

  // Tiny perched birds along the sagging overhead telegraph wire (ultra-lightweight silhouettes!)
  const birdMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const birdBodyGeo = new THREE.SphereGeometry(0.055, 6, 6);
  const birdHeadGeo = new THREE.SphereGeometry(0.032, 6, 5);
  const wireBirds: {
    grp: THREE.Group;
    phase: number;
    bx: number;
    by: number;
    alive: boolean;
    respawnTimer: number;
  }[] = [];
  [-11.2, -9.8, -5.4, 2.2, 3.6].forEach((bx, idx) => {
    const spanIdx = Math.floor((bx - -72) / 13);
    const x1 = -72 + spanIdx * 13;
    const tSpan = THREE.MathUtils.clamp((bx - x1) / 13, 0, 1);
    const by = 5.9 - Math.sin(tSpan * Math.PI) * 0.42 + 0.04;
    const bg = new THREE.Group();
    bg.position.set(bx, by, -2.55);
    bg.rotation.y = idx % 2 === 0 ? 0.3 : -0.4;
    const bBody = new THREE.Mesh(birdBodyGeo, birdMat);
    bBody.scale.set(0.9, 0.85, 1.45);
    const bHead = new THREE.Mesh(birdHeadGeo, birdMat);
    bHead.position.set(0, 0.055, 0.055);
    bg.add(bBody, bHead);
    railwayGroup.add(bg);
    wireBirds.push({ grp: bg, phase: idx * 1.3, bx, by, alive: true, respawnTimer: 0 });
  });
  disposables.push(birdMat, birdBodyGeo, birdHeadGeo);

  // Railway PA Loudspeaker Horn mounted on pole near crossing (-7, 4.7, -3.1)
  const speakerPost = new THREE.Group();
  speakerPost.position.set(-7.0, 4.65, -2.95);
  const spBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.22, 0.24),
    new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.5 }),
  );
  const spHorn = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.34, 12, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xa1a1aa, roughness: 0.4, side: THREE.DoubleSide }),
  );
  spHorn.rotation.x = Math.PI / 2 + 0.22;
  spHorn.position.set(0, -0.04, 0.24);
  speakerPost.add(spBox, spHorn);
  railwayGroup.add(speakerPost);
  disposables.push(spBox.geometry, spBox.material as THREE.Material, spHorn.geometry, spHorn.material as THREE.Material);

  // 3D Concrete Railway Station Platforms (Left & Right of Cabin) + Tall Pedestrian Overpass Bridges
  const platformConcreteTex = createPlatformConcreteTexture(maxAnisotropy);
  const platformConcreteBump = createPlatformConcreteBumpTexture(maxAnisotropy);
  const platformConcreteMat = new THREE.MeshStandardMaterial({
    map: platformConcreteTex,
    bumpMap: platformConcreteBump,
    bumpScale: 0.04,
    roughness: 0.86,
    metalness: 0.04,
  });
  const platformEdgeMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.65 });
  const platformBaseMat = new THREE.MeshStandardMaterial({
    color: 0x71717a,
    map: concreteSlabTex,
    bumpMap: concreteSlabBump,
    bumpScale: 0.035,
    roughness: 0.9,
  });
  const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.82 });
  const bridgeSteelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.45 });
  const stationSignMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.45 });
  const stationNameTex = createStationNameTexture(maxAnisotropy);
  const stationNameFaceMat = new THREE.MeshBasicMaterial({ map: stationNameTex });
  const stationSignPlateMats = [
    stationSignMat,
    stationSignMat,
    stationSignMat,
    stationSignMat,
    stationNameFaceMat,
    stationNameFaceMat,
  ];
  disposables.push(
    platformConcreteTex,
    platformConcreteBump,
    platformConcreteMat,
    platformEdgeMat,
    platformBaseMat,
    benchWoodMat,
    bridgeSteelMat,
    stationSignMat,
    stationNameTex,
    stationNameFaceMat,
  );

  const platformDeckGeo = new THREE.BoxGeometry(16, 0.2, 2.3);
  const platformFoundationGeo = new THREE.BoxGeometry(15.6, 0.85, 2.0);
  const platformSafetyGeo = new THREE.BoxGeometry(16, 0.03, 0.18);
  const benchSeatGeo = new THREE.BoxGeometry(1.7, 0.07, 0.48);
  const benchLegGeo = new THREE.BoxGeometry(0.1, 0.38, 0.42);
  const signPostGeo = new THREE.CylinderGeometry(0.05, 0.05, 2.3, 10);
  const signBoardGeo = new THREE.BoxGeometry(2.25, 0.56, 0.08);
  const platStepGeos = [0.76, 0.59, 0.42, 0.25].map((h) => new THREE.BoxGeometry(0.44, h, 2.06));
  const platStairRailSlopeLen = Math.hypot(1.6, 0.76);
  const platStairRailAngle = Math.atan2(0.76, 1.6);
  const platStairRailGeo = new THREE.CylinderGeometry(0.028, 0.028, platStairRailSlopeLen, 8);
  platStairRailGeo.rotateZ(Math.PI / 2);
  const platStairPostGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.92, 8);
  const railElbowGeo = new THREE.SphereGeometry(0.034, 8, 6);
  disposables.push(
    platformDeckGeo,
    platformFoundationGeo,
    platformSafetyGeo,
    benchSeatGeo,
    benchLegGeo,
    signPostGeo,
    signBoardGeo,
    ...platStepGeos,
    platStairRailGeo,
    platStairPostGeo,
    railElbowGeo,
  );

  [-26, 20].forEach((px) => {
    const platGroup = new THREE.Group();
    platGroup.position.set(px, 0, 2.65);

    const foundation = new THREE.Mesh(platformFoundationGeo, platformBaseMat);
    foundation.position.y = 0.225;
    const deck = new THREE.Mesh(platformDeckGeo, platformConcreteMat);
    deck.position.y = 0.75;
    const safetyStrip = new THREE.Mesh(platformSafetyGeo, platformEdgeMat);
    safetyStrip.position.set(0, 0.86, -1.03);
    platGroup.add(foundation, deck, safetyStrip);

    // Side staircases with concrete steps & smooth tubular steel handrails on both West (-X) and East (+X) ends
    ([-1, 1] as const).forEach((xDir) => {
      [0.68, 0.51, 0.34, 0.17].forEach((stepTopH, sIdx) => {
        const stepH = [0.76, 0.59, 0.42, 0.25][sIdx];
        const step = new THREE.Mesh(platStepGeos[sIdx], platformConcreteMat);
        step.position.set(xDir * (8.2 + sIdx * 0.4), stepTopH - stepH / 2, 0);
        platGroup.add(step);
      });
      [-1.01, 1.01].forEach((rz) => {
        const rail = new THREE.Mesh(platStairRailGeo, bridgeSteelMat);
        rail.position.set(xDir * 8.75, 1.28, rz);
        rail.rotation.z = -xDir * platStairRailAngle;
        const postTop = new THREE.Mesh(platStairPostGeo, bridgeSteelMat);
        postTop.position.set(xDir * 8.04, 1.24, rz);
        const capTop = new THREE.Mesh(railElbowGeo, bridgeSteelMat);
        capTop.position.set(xDir * 8.04, 1.7, rz);
        const postBot = new THREE.Mesh(platStairPostGeo, bridgeSteelMat);
        postBot.position.set(xDir * 9.5, 0.44, rz);
        const capBot = new THREE.Mesh(railElbowGeo, bridgeSteelMat);
        capBot.position.set(xDir * 9.5, 0.9, rz);
        platGroup.add(rail, postTop, capTop, postBot, capBot);
      });
    });

    // Two simple concrete/wood benches
    [-4.2, 4.2].forEach((bx) => {
      const seat = new THREE.Mesh(benchSeatGeo, benchWoodMat);
      seat.position.set(bx, 1.24, 0.35);
      const legL = new THREE.Mesh(benchLegGeo, platformBaseMat);
      legL.position.set(bx - 0.65, 1.04, 0.35);
      const legR = new THREE.Mesh(benchLegGeo, platformBaseMat);
      legR.position.set(bx + 0.65, 1.04, 0.35);
      platGroup.add(seat, legL, legR);
    });

    // Station name pole & board ("ХАЦАПЕТОВКА")
    const sPost = new THREE.Mesh(signPostGeo, bridgeSteelMat);
    sPost.position.set(0, 2.0, 0.68);
    const sBoard = new THREE.Mesh(signBoardGeo, stationSignPlateMats);
    sBoard.position.set(0, 2.85, 0.68);
    platGroup.add(sPost, sBoard);

    railwayGroup.add(platGroup);
  });

  // Tall Walkable 3D Pedestrian Overpass Bridges (stay in main group even when railway is demolished!)
  const bridgePillarGeo = new THREE.BoxGeometry(0.42, 6.65, 0.48);
  const bridgeSpanGeo = new THREE.BoxGeometry(2.4, 0.28, 10.6);
  const bridgeRailTopGeo = new THREE.CylinderGeometry(0.036, 0.036, 10.6, 10);
  bridgeRailTopGeo.rotateX(Math.PI / 2);
  const bridgeRailMidGeo = new THREE.CylinderGeometry(0.022, 0.022, 10.6, 8);
  bridgeRailMidGeo.rotateX(Math.PI / 2);
  const bridgePostGeo = new THREE.CylinderGeometry(0.032, 0.034, 1.06, 8);
  const bridgeStairDz = 7.8;
  const bridgeStairDy = 6.49;
  const stairSlopeLen = Math.hypot(bridgeStairDz, bridgeStairDy);
  const stairAngle = Math.atan2(bridgeStairDy, bridgeStairDz);
  const stairRampGeo = new THREE.BoxGeometry(1.78, 0.24, stairSlopeLen);
  const stairRailGeo = new THREE.CylinderGeometry(0.032, 0.032, stairSlopeLen, 8);
  stairRailGeo.rotateX(Math.PI / 2);
  const stairMidRailGeo = new THREE.CylinderGeometry(0.02, 0.02, stairSlopeLen, 8);
  stairMidRailGeo.rotateX(Math.PI / 2);
  const landingGeo = new THREE.BoxGeometry(2.1, 0.24, 1.15);
  const bridgeStepGeo = new THREE.BoxGeometry(1.76, 0.3, 0.42);
  const bridgeStairPostGeo = new THREE.CylinderGeometry(0.028, 0.03, 0.98, 8);
  const bridgeCapGeo = new THREE.SphereGeometry(0.04, 8, 6);
  disposables.push(
    bridgePillarGeo,
    bridgeSpanGeo,
    bridgeRailTopGeo,
    bridgeRailMidGeo,
    bridgePostGeo,
    stairRampGeo,
    stairRailGeo,
    stairMidRailGeo,
    landingGeo,
    bridgeStepGeo,
    bridgeStairPostGeo,
    bridgeCapGeo,
  );

  const BRIDGE_STEPS_PER_SIDE = 22;
  const bridgeStepsInstanced = new THREE.InstancedMesh(
    bridgeStepGeo,
    platformConcreteMat,
    2 * 2 * BRIDGE_STEPS_PER_SIDE,
  );
  const bridgeStairPostIndices = [0, 3, 6, 9, 12, 15, 18, 21];
  const bridgeStairPostsInstanced = new THREE.InstancedMesh(
    bridgeStairPostGeo,
    bridgeSteelMat,
    2 * 2 * 2 * bridgeStairPostIndices.length,
  );
  let bridgeStepIdx = 0;
  let bridgeStairPostIdx = 0;

  [-38, 34].forEach((bx) => {
    const br = new THREE.Group();
    br.position.set(bx, 0, 0);

    // 4 concrete piers grounded below ground plane (y = -0.15)
    [-4.95, 4.95].forEach((pz) => {
      [-1.05, 1.05].forEach((pxOff) => {
        const pier = new THREE.Mesh(bridgePillarGeo, platformBaseMat);
        pier.position.set(pxOff, 3.16, pz);
        br.add(pier);
      });
    });

    // High overhead deck (bottom at y = 6.21m, top at y = 6.49m)
    const span = new THREE.Mesh(bridgeSpanGeo, platformConcreteMat);
    span.position.set(0, 6.35, 0);
    br.add(span);

    // Smooth tubular steel side railings along span
    [-1.12, 1.12].forEach((rx) => {
      const topBar = new THREE.Mesh(bridgeRailTopGeo, bridgeSteelMat);
      topBar.position.set(rx, 7.42, 0);
      const midBar = new THREE.Mesh(bridgeRailMidGeo, bridgeSteelMat);
      midBar.position.set(rx, 6.96, 0);
      br.add(topBar, midBar);
      for (let pz = -5.1; pz <= 5.15; pz += 1.7) {
        const post = new THREE.Mesh(bridgePostGeo, bridgeSteelMat);
        post.position.set(rx, 6.95, pz);
        const cap = new THREE.Mesh(bridgeCapGeo, bridgeSteelMat);
        cap.position.set(rx, 7.42, pz);
        br.add(post, cap);
      }
    });

    // Walkable concrete staircases, tubular handrails & grounded bottom entry pads on both South (+Z) and North (-Z) ends
    ([-1, 1] as const).forEach((zDir) => {
      const ramp = new THREE.Mesh(stairRampGeo, platformBaseMat);
      ramp.position.set(0, 3.105, zDir * 9.1);
      ramp.rotation.x = zDir * stairAngle;
      br.add(ramp);

      const landing = new THREE.Mesh(landingGeo, platformConcreteMat);
      landing.position.set(0, 0.0, zDir * 13.55);
      br.add(landing);

      for (let k = 0; k < BRIDGE_STEPS_PER_SIDE; k++) {
        const t = (k + 0.5) / BRIDGE_STEPS_PER_SIDE;
        const sz = zDir * (5.2 + t * bridgeStairDz);
        const topY = bridgeStairDy * (1 - t);
        dummy.position.set(bx, topY - 0.14, sz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bridgeStepsInstanced.setMatrixAt(bridgeStepIdx++, dummy.matrix);
      }

      [-0.88, 0.88].forEach((rx) => {
        const sRailTop = new THREE.Mesh(stairRailGeo, bridgeSteelMat);
        sRailTop.position.set(rx, 3.245 + 0.96, zDir * 9.1);
        sRailTop.rotation.x = zDir * stairAngle;
        const sRailMid = new THREE.Mesh(stairMidRailGeo, bridgeSteelMat);
        sRailMid.position.set(rx, 3.245 + 0.52, zDir * 9.1);
        sRailMid.rotation.x = zDir * stairAngle;
        br.add(sRailTop, sRailMid);

        bridgeStairPostIndices.forEach((k) => {
          const t = (k + 0.5) / BRIDGE_STEPS_PER_SIDE;
          const sz = zDir * (5.2 + t * bridgeStairDz);
          const topY = bridgeStairDy * (1 - t);
          dummy.position.set(bx + rx, topY + 0.49, sz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          bridgeStairPostsInstanced.setMatrixAt(bridgeStairPostIdx++, dummy.matrix);
        });
      });
    });

    group.add(br);
  });

  bridgeStepsInstanced.computeBoundingSphere();
  bridgeStairPostsInstanced.computeBoundingSphere();
  group.add(bridgeStepsInstanced, bridgeStairPostsInstanced);

  // ==========================================================
  // STYLIZED 3D MULTI-SPECIES TREES (Spruce, Birch, Oak)
  // ==========================================================
  const barkTex = createTreeBarkTexture('oak', maxAnisotropy);
  const barkBumpTex = createTreeBarkBumpTexture('oak', maxAnisotropy);
  const birchBarkTex = createTreeBarkTexture('birch', maxAnisotropy);
  const birchBarkBump = createTreeBarkBumpTexture('birch', maxAnisotropy);
  const pineBarkMat = new THREE.MeshStandardMaterial({
    color: 0x6b4a33,
    map: barkTex,
    bumpMap: barkBumpTex,
    bumpScale: 0.05,
    roughness: 0.92,
  });
  const oakBarkMat = new THREE.MeshStandardMaterial({
    color: 0x5c3e2a,
    map: barkTex,
    bumpMap: barkBumpTex,
    bumpScale: 0.06,
    roughness: 0.94,
  });
  const birchBarkMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    map: birchBarkTex,
    bumpMap: birchBarkBump,
    bumpScale: 0.03,
    roughness: 0.85,
  });
  const spruceFoliageDark = new THREE.MeshStandardMaterial({ color: 0x1e4a2b, roughness: 0.86 });
  const spruceFoliageMid = new THREE.MeshStandardMaterial({ color: 0x2b6639, roughness: 0.84 });
  const birchFoliageMat = new THREE.MeshStandardMaterial({ color: 0x4f8244, roughness: 0.88, flatShading: true });
  const birchFoliageBright = new THREE.MeshStandardMaterial({ color: 0x689453, roughness: 0.88, flatShading: true });
  const oakFoliageMat = new THREE.MeshStandardMaterial({ color: 0x38633a, roughness: 0.9, flatShading: true });
  const oakFoliageBright = new THREE.MeshStandardMaterial({ color: 0x4c7844, roughness: 0.88, flatShading: true });

  const spruceTrunkGeo = new THREE.CylinderGeometry(0.11, 0.25, 2.2, 8);
  // Broad overlapping bough tiers read as one mature tree at a distance instead
  // of three separated low-poly traffic cones.
  // A shared tapered bough mesh is fanned around each spruce. Instanced tiers
  // create a branched silhouette rather than the familiar stack of three cones.
  const spruceBoughGeo = new THREE.CylinderGeometry(0.61, 0.035, 1.65, 9, 1, false);
  const decTrunkGeo = new THREE.CylinderGeometry(0.14, 0.28, 3.0, 9);
  const decBranchGeo = new THREE.CylinderGeometry(0.06, 0.1, 1.35, 7);
  const canopyBallGeo = new THREE.DodecahedronGeometry(1.18, 0);
  const canopyTopGeo = new THREE.DodecahedronGeometry(1.02, 0);
  disposables.push(
    barkTex,
    barkBumpTex,
    birchBarkTex,
    birchBarkBump,
    pineBarkMat,
    oakBarkMat,
    birchBarkMat,
    spruceFoliageDark,
    spruceFoliageMid,
    birchFoliageMat,
    birchFoliageBright,
    oakFoliageMat,
    oakFoliageBright,
    spruceTrunkGeo,
    spruceBoughGeo,
    decTrunkGeo,
    decBranchGeo,
    canopyBallGeo,
    canopyTopGeo,
  );

  STATION_TREE_COORDS.forEach(([tx, tz, scale], idx) => {
    const importedTrees = characterModels?.trees;
    if (importedTrees?.length) {
      const tree = importedTrees[idx % importedTrees.length].clone(true);
      tree.position.set(tx, -0.05, tz);
      tree.rotation.y = (idx * 2.13) % (Math.PI * 2);
      tree.scale.multiplyScalar(scale * 1.05);
      tree.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.castShadow = true;
          object.receiveShadow = true;
        }
      });
      group.add(tree);
      return;
    }

    const tGrp = new THREE.Group();
    tGrp.position.set(tx, -0.05, tz);
    tGrp.rotation.y = (idx * 2.13) % (Math.PI * 2);
    tGrp.scale.setScalar(scale * 1.05);

    const species = idx % 3;
    if (species === 0) {
      // Layered radial boughs create a full spruce crown with visible branch tiers.
      const trunk = new THREE.Mesh(spruceTrunkGeo, pineBarkMat);
      trunk.position.y = 1.05;
      const tiers = [
        { y: 1.85, length: 2.7, mat: spruceFoliageDark },
        { y: 2.75, length: 2.5, mat: spruceFoliageMid },
        { y: 3.65, length: 2.2, mat: spruceFoliageDark },
        { y: 4.5, length: 1.85, mat: spruceFoliageMid },
        { y: 5.25, length: 1.4, mat: spruceFoliageMid },
      ];
      const up = new THREE.Vector3(0, 1, 0);
      const branchAxis = new THREE.Vector3();
      const branchPosition = new THREE.Vector3();
      const branchScale = new THREE.Vector3();
      const branchRotation = new THREE.Quaternion();
      const branchDummy = new THREE.Object3D();
      tiers.forEach(({ y, length, mat }) => {
        const boughs = new THREE.InstancedMesh(spruceBoughGeo, mat, 10);
        boughs.castShadow = true;
        boughs.receiveShadow = true;
        for (let branch = 0; branch < 10; branch++) {
          const angle = (branch / 10) * Math.PI * 2 + idx * 0.37 + y * 0.13;
          const outwardX = Math.cos(angle);
          const outwardZ = Math.sin(angle);
          // The narrow top of the cone points back toward the trunk; its broad
          // base fans outward and droops slightly like the lower spruce bough.
          branchAxis.set(-outwardX, 0.3, -outwardZ).normalize();
          branchRotation.setFromUnitVectors(up, branchAxis);
          branchPosition.set(outwardX * length * 0.5, y, outwardZ * length * 0.5);
          branchDummy.position.copy(branchPosition);
          branchDummy.quaternion.copy(branchRotation);
          branchScale.set(0.9, length / 1.65, 0.9);
          branchDummy.scale.copy(branchScale);
          branchDummy.updateMatrix();
          boughs.setMatrixAt(branch, branchDummy.matrix);
        }
        boughs.instanceMatrix.needsUpdate = true;
        tGrp.add(boughs);
      });
      tGrp.add(trunk);
    } else {
      // Sculpted deciduous birch or oak with branching limbs & clustered crown spheres
      const isBirch = species === 1;
      const tMat = isBirch ? birchBarkMat : oakBarkMat;
      const fMatMain = isBirch ? birchFoliageMat : oakFoliageMat;
      const fMatTop = isBirch ? birchFoliageBright : oakFoliageBright;

      const trunk = new THREE.Mesh(decTrunkGeo, tMat);
      trunk.position.y = 1.45;
      const brL = new THREE.Mesh(decBranchGeo, tMat);
      brL.position.set(-0.42, 2.7, 0.12);
      brL.rotation.z = 0.55;
      const brR = new THREE.Mesh(decBranchGeo, tMat);
      brR.position.set(0.42, 2.75, -0.15);
      brR.rotation.z = -0.52;
      tGrp.add(trunk, brL, brR);

      const leafClusters: [number, number, number, number, boolean][] = [
        [-0.9, 3.65, 0.25, 0.92, false],
        [0.92, 3.7, -0.25, 0.88, false],
        [0.05, 3.75, 0.85, 0.86, false],
        [-0.1, 3.7, -0.82, 0.84, false],
        [0, 4.35, 0, 1.18, true],
        [-0.25, 5.05, 0.15, 0.82, true],
      ];
      leafClusters.forEach(([lx, ly, lz, lSc, isTop]) => {
        const puff = new THREE.Mesh(isTop ? canopyTopGeo : canopyBallGeo, isTop ? fMatTop : fMatMain);
        puff.position.set(lx, ly, lz);
        puff.scale.set(lSc * 1.08, lSc * 0.86, lSc * 1.04);
        tGrp.add(puff);
      });
    }
    group.add(tGrp);
  });

  // ==========================================================
  // STYLIZED 3D VILLAGE COTTAGES / HUTS (Intact + Aug 6 Ruined)
  // ==========================================================
  const hutRoofTex = createRoofShingleTexture('#ffffff', 3, 2, maxAnisotropy);
  const hutRoofBump = createRoofShingleBumpTexture(3, 2, maxAnisotropy);
  const hutPlinthMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.94 });
  const hutWallMats = [
    new THREE.MeshStandardMaterial({ color: 0x91613a, map: barkTex, roughness: 0.88 }),
    new THREE.MeshStandardMaterial({ color: 0xe2dcd0, roughness: 0.86 }),
    new THREE.MeshStandardMaterial({ color: 0x966d47, map: barkTex, roughness: 0.88 }),
  ];
  const hutRoofMats = [
    new THREE.MeshStandardMaterial({ color: 0x7a342a, map: hutRoofTex, bumpMap: hutRoofBump, bumpScale: 0.04, roughness: 0.78 }),
    new THREE.MeshStandardMaterial({ color: 0x455360, map: hutRoofTex, bumpMap: hutRoofBump, bumpScale: 0.04, roughness: 0.78 }),
    new THREE.MeshStandardMaterial({ color: 0x52633b, map: hutRoofTex, bumpMap: hutRoofBump, bumpScale: 0.04, roughness: 0.78 }),
  ];
  const hutTrimMat = new THREE.MeshStandardMaterial({ color: 0xf5ead6, roughness: 0.75 });
  const hutWinGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });
  const hutCharMat = new THREE.MeshStandardMaterial({ color: 0x231d19, roughness: 0.96 });
  const hutEmberMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const hutBrickMat = new THREE.MeshStandardMaterial({ color: 0x7c3f34, roughness: 0.88 });

  const hutPlinthGeo = new THREE.BoxGeometry(5.6, 0.45, 4.4);
  const hutBodyGeo = new THREE.BoxGeometry(5.2, 2.55, 4.0);
  const hutGableShape = new THREE.Shape();
  hutGableShape.moveTo(-2.6, 0);
  hutGableShape.lineTo(2.6, 0);
  hutGableShape.lineTo(0, 1.75);
  hutGableShape.closePath();
  const hutGableGeo = new THREE.ExtrudeGeometry(hutGableShape, { depth: 4.0, bevelEnabled: false });
  hutGableGeo.translate(0, 2.75, -2.0);
  const hutRoofSlopeGeo = new THREE.BoxGeometry(3.45, 0.18, 4.65);
  const hutChimneyGeo = new THREE.BoxGeometry(0.55, 1.45, 0.55);
  const hutWinFrameGeo = new THREE.BoxGeometry(0.95, 0.95, 0.14);
  const hutWindowMullionVGeo = new THREE.BoxGeometry(0.065, 0.78, 0.08);
  const hutWindowMullionHGeo = new THREE.BoxGeometry(0.78, 0.065, 0.08);
  const hutShutterGeo = new THREE.BoxGeometry(0.18, 1.03, 0.18);
  const hutEaveGeo = new THREE.BoxGeometry(6.05, 0.16, 4.9);
  const hutWinGlassGeo = new THREE.BoxGeometry(0.72, 0.72, 0.16);
  const hutDoorGeo = new THREE.BoxGeometry(0.92, 1.72, 0.14);
  const hutRuinedWallGeo = new THREE.BoxGeometry(5.1, 1.45, 3.9);
  const hutBeamGeo = new THREE.CylinderGeometry(0.1, 0.11, 3.2, 7);
  const hutEmberPileGeo = new THREE.SphereGeometry(1.15, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5);

  disposables.push(
    hutRoofTex,
    hutRoofBump,
    hutPlinthMat,
    ...hutWallMats,
    ...hutRoofMats,
    hutTrimMat,
    hutWinGlowMat,
    hutCharMat,
    hutEmberMat,
    hutBrickMat,
    hutPlinthGeo,
    hutBodyGeo,
    hutGableGeo,
    hutRoofSlopeGeo,
    hutChimneyGeo,
    hutWinFrameGeo,
    hutWindowMullionVGeo,
    hutWindowMullionHGeo,
    hutShutterGeo,
    hutEaveGeo,
    hutWinGlassGeo,
    hutDoorGeo,
    hutRuinedWallGeo,
    hutBeamGeo,
    hutEmberPileGeo,
  );

  const villageHutNodes: { root: THREE.Group; intactGroup: THREE.Group; ruinedGroup: THREE.Group }[] = [];
  STATION_VILLAGE_HUTS.forEach(({ x: hx, z: hz, scale, rotY }, idx) => {
    const root = new THREE.Group();
    root.position.set(hx, 0, hz);
    root.rotation.y = rotY;
    root.scale.setScalar(scale);

    const intactGroup = new THREE.Group();
    const wMat = hutWallMats[idx % hutWallMats.length];
    const rMat = hutRoofMats[idx % hutRoofMats.length];

    const plinth = new THREE.Mesh(hutPlinthGeo, hutPlinthMat);
    plinth.position.y = 0.12;
    const body = new THREE.Mesh(hutBodyGeo, wMat);
    body.position.y = 1.48;
    const gable = new THREE.Mesh(hutGableGeo, wMat);
    const roofAng = Math.atan2(1.75, 2.6);
    const roofL = new THREE.Mesh(hutRoofSlopeGeo, rMat);
    roofL.position.set(-1.45, 3.62, 0);
    roofL.rotation.z = roofAng;
    const roofR = new THREE.Mesh(hutRoofSlopeGeo, rMat);
    roofR.position.set(1.45, 3.62, 0);
    roofR.rotation.z = -roofAng;
    const chimney = new THREE.Mesh(hutChimneyGeo, hutBrickMat);
    chimney.position.set(1.15, 4.15, -0.8);
    const eave = new THREE.Mesh(hutEaveGeo, rMat);
    eave.position.set(0, 2.8, 0);

    // Front & side warm glowing framed windows + front door
    [-1.45, 1.45].forEach((wx) => {
      const wf = new THREE.Mesh(hutWinFrameGeo, hutTrimMat);
      wf.position.set(wx, 1.55, 2.02);
      const wg = new THREE.Mesh(hutWinGlassGeo, hutWinGlowMat);
      wg.position.set(wx, 1.55, 2.03);
      const mullionV = new THREE.Mesh(hutWindowMullionVGeo, hutTrimMat);
      mullionV.position.set(wx, 1.55, 2.13);
      const mullionH = new THREE.Mesh(hutWindowMullionHGeo, hutTrimMat);
      mullionH.position.set(wx, 1.55, 2.13);
      const shutterA = new THREE.Mesh(hutShutterGeo, wMat);
      shutterA.position.set(wx - 0.62, 1.55, 2.0);
      const shutterB = new THREE.Mesh(hutShutterGeo, wMat);
      shutterB.position.set(wx + 0.62, 1.55, 2.0);
      intactGroup.add(wf, wg, mullionV, mullionH, shutterA, shutterB);
    });
    const door = new THREE.Mesh(hutDoorGeo, hutCharMat);
    door.position.set(0, 1.15, 2.02);

    intactGroup.add(plinth, body, gable, roofL, roofR, eave, chimney, door);

    // Ruined post-explosion cottage state for August 6 fireworks
    const ruinedGroup = new THREE.Group();
    ruinedGroup.visible = false;
    const rPlinth = new THREE.Mesh(hutPlinthGeo, hutPlinthMat);
    rPlinth.position.y = 0.12;
    const rWall = new THREE.Mesh(hutRuinedWallGeo, hutCharMat);
    rWall.position.y = 0.95;
    const beam1 = new THREE.Mesh(hutBeamGeo, hutCharMat);
    beam1.position.set(-1.1, 2.05, 0.2);
    beam1.rotation.set(0.25, 0.2, -0.58);
    const beam2 = new THREE.Mesh(hutBeamGeo, hutCharMat);
    beam2.position.set(1.0, 1.95, -0.3);
    beam2.rotation.set(-0.2, -0.15, 0.65);
    const embers = new THREE.Mesh(hutEmberPileGeo, hutEmberMat);
    embers.position.set(0, 0.35, 0);
    ruinedGroup.add(rPlinth, rWall, beam1, beam2, embers);

    root.add(intactGroup, ruinedGroup);
    group.add(root);
    villageHutNodes.push({ root, intactGroup, ruinedGroup });
  });

  // Distant 5G Telecom Cell Tower in Zone G (far North-East along highway at x = 10.5, z = -68, unreachable)
  const towerGroup = new THREE.Group();
  towerGroup.position.set(10.5, 0, -68);
  const towerPadMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.9 });
  const towerCabinMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.65 });
  const towerRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5, metalness: 0.35 });
  const towerWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f5, roughness: 0.45, metalness: 0.3 });
  const towerAntMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 });
  const towerBeaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const sign5GTex = create5GSignTexture(maxAnisotropy);
  const sign5GMat = new THREE.MeshBasicMaterial({ map: sign5GTex });

  const tPad = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.35, 5.2), towerPadMat);
  tPad.position.y = 0.175;
  const tShelter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 1.8), towerCabinMat);
  tShelter.position.set(1.3, 1.45, 1.2);
  towerGroup.add(tPad, tShelter);

  // 4-tier red & white steel lattice mast rising 27m high
  const legGeo = new THREE.CylinderGeometry(0.11, 0.14, 6.8, 6);
  const crossGeo = new THREE.BoxGeometry(1.0, 0.12, 0.12);
  const tierWidths = [1.55, 1.25, 0.95, 0.68];
  tierWidths.forEach((tw, tierIdx) => {
    const nextTw = tierWidths[tierIdx + 1] ?? 0.52;
    const midTw = (tw + nextTw) * 0.5;
    const baseY = 0.35 + tierIdx * 6.5;
    const mat = tierIdx % 2 === 0 ? towerRedMat : towerWhiteMat;
    [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].forEach(([sx, sz]) => {
      const leg = new THREE.Mesh(legGeo, mat);
      leg.position.set(sx * midTw, baseY + 3.25, sz * midTw);
      leg.rotation.z = sx * 0.032;
      leg.rotation.x = -sz * 0.032;
      towerGroup.add(leg);
    });
    // Horizontal cross-girders around tier top
    const ringScale = nextTw * 2;
    [
      [0, nextTw, 0],
      [0, -nextTw, 0],
      [nextTw, 0, Math.PI / 2],
      [-nextTw, 0, Math.PI / 2],
    ].forEach(([cx, cz, ry]) => {
      const bar = new THREE.Mesh(crossGeo, mat);
      bar.scale.x = ringScale;
      bar.position.set(cx, baseY + 6.4, cz);
      bar.rotation.y = ry;
      towerGroup.add(bar);
    });
  });

  // Upper maintenance deck + 6 vertical 5G sector panel antennas + 2 microwave dishes
  const tDeck = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.15, 0.25, 8), towerWhiteMat);
  tDeck.position.y = 26.2;
  const tMastTop = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.4, 8), towerRedMat);
  tMastTop.position.y = 28.4;
  const tBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), towerBeaconMat);
  tBeacon.position.y = 30.7;
  towerGroup.add(tDeck, tMastTop, tBeacon);

  const antPanelGeo = new THREE.BoxGeometry(0.42, 2.3, 0.24);
  for (let a = 0; a < 6; a++) {
    const ang = (a / 6) * Math.PI * 2;
    const ant = new THREE.Mesh(antPanelGeo, towerAntMat);
    ant.position.set(Math.cos(ang) * 1.15, 27.6, Math.sin(ang) * 1.15);
    ant.rotation.y = -ang + Math.PI / 2;
    towerGroup.add(ant);
  }
  const dishGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.28, 12);
  [-1, 1].forEach((side) => {
    const dish = new THREE.Mesh(dishGeo, towerAntMat);
    dish.rotation.z = Math.PI / 2;
    dish.position.set(side * 1.1, 24.8, 0.3);
    towerGroup.add(dish);
  });

  // Prominent glowing "5G" sign facing South-West toward crossing & highway
  const badge5G = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.7, 0.18), [
    towerPadMat,
    towerPadMat,
    towerPadMat,
    towerPadMat,
    sign5GMat,
    sign5GMat,
  ]);
  badge5G.position.set(-0.2, 24.4, 1.35);
  badge5G.rotation.y = -0.18;
  towerGroup.add(badge5G);
  group.add(towerGroup);
  disposables.push(
    towerPadMat, towerCabinMat, towerRedMat, towerWhiteMat, towerAntMat, towerBeaconMat,
    sign5GTex, sign5GMat, tPad.geometry, tShelter.geometry, legGeo, crossGeo,
    tDeck.geometry, tMastTop.geometry, tBeacon.geometry, antPanelGeo, dishGeo, badge5G.geometry,
  );

  // Distant Roadside Gas Station (АЗС) in Zone B (far South-East along highway at x = 13.5, z = 68, unreachable)
  const gasGroup = new THREE.Group();
  gasGroup.position.set(13.5, 0, 68);
  const gasApronMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.94 });
  const gasRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.48 });
  const gasYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
  const gasWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f5, roughness: 0.55 });
  const gasDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  const gasWinGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const gasCanopyLightMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
  const gasCanopyTex = createGasCanopyTexture(maxAnisotropy);
  const gasCanopySignMat = new THREE.MeshBasicMaterial({ map: gasCanopyTex });
  const gasTotemTex = createGasTotemTexture(maxAnisotropy);
  const gasTotemFaceMat = new THREE.MeshBasicMaterial({ map: gasTotemTex });

  // Asphalt forecourt connecting smoothly to East side of highway (x = 3.8..22.8, z = 57..79)
  const gasApron = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.05, 22.0), gasApronMat);
  gasApron.position.set(-0.2, 0.025, 0);
  gasGroup.add(gasApron);

  // Bright red & yellow overhanging canopy
  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.42, 11.4), gasWhiteMat);
  canopyRoof.position.set(-1.6, 5.2, 0);
  const canopyFascia = new THREE.Mesh(new THREE.BoxGeometry(11.1, 1.05, 11.7), [
    gasCanopySignMat,
    gasCanopySignMat,
    gasRedMat,
    gasWhiteMat,
    gasCanopySignMat,
    gasCanopySignMat,
  ]);
  canopyFascia.position.set(-1.6, 4.75, 0);
  const canopyGlowPanel = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 10.2), gasCanopyLightMat);
  canopyGlowPanel.rotation.x = Math.PI / 2;
  canopyGlowPanel.position.set(-1.6, 4.21, 0);
  gasGroup.add(canopyRoof, canopyFascia, canopyGlowPanel);

  // 4 Steel canopy support columns
  const colGeo = new THREE.BoxGeometry(0.45, 4.3, 0.45);
  [
    [-4.8, -3.6],
    [1.6, -3.6],
    [-4.8, 3.6],
    [1.6, 3.6],
  ].forEach(([cx, cz]) => {
    const col = new THREE.Mesh(colGeo, gasWhiteMat);
    col.position.set(cx, 2.15, cz);
    const colBand = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.9, 0.48), gasRedMat);
    colBand.position.set(cx, 0.65, cz);
    gasGroup.add(col, colBand);
  });

  // 2 Pump islands + 4 Red/White fuel dispensers
  const islandGeo = new THREE.BoxGeometry(1.4, 0.22, 6.4);
  const pumpBodyGeo = new THREE.BoxGeometry(0.85, 1.95, 0.56);
  const pumpTopGeo = new THREE.BoxGeometry(0.92, 0.36, 0.62);
  [-3.8, 0.6].forEach((ix) => {
    const island = new THREE.Mesh(islandGeo, gasYellowMat);
    island.position.set(ix, 0.14, 0);
    gasGroup.add(island);
    [-1.7, 1.7].forEach((pz) => {
      const pBody = new THREE.Mesh(pumpBodyGeo, gasWhiteMat);
      pBody.position.set(ix, 1.2, pz);
      const pTop = new THREE.Mesh(pumpTopGeo, gasRedMat);
      pTop.position.set(ix, 2.25, pz);
      const pScr = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.34, 0.6), gasWinGlowMat);
      pScr.position.set(ix, 1.62, pz);
      gasGroup.add(pBody, pTop, pScr);
    });
  });

  // Cashier / Shop Pavilion behind pumps (x = 13.5 + 5.6 = 19.1)
  const shopBody = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.4, 8.2), gasWhiteMat);
  shopBody.position.set(5.6, 1.7, 0);
  const shopTrim = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.55, 8.4), gasRedMat);
  shopTrim.position.set(5.6, 3.45, 0);
  const shopWindow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.65, 5.2), gasWinGlowMat);
  shopWindow.position.set(3.38, 1.65, -0.4);
  const shopDoor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.2, 1.2), gasDarkMat);
  shopDoor.position.set(3.38, 1.1, 2.9);
  gasGroup.add(shopBody, shopTrim, shopWindow, shopDoor);

  // Tall Roadside АЗС Price Totem right beside highway shoulder (world x = 5.4, z = 60.5)
  const totem = new THREE.Mesh(new THREE.BoxGeometry(2.1, 7.2, 0.55), [
    gasDarkMat,
    gasDarkMat,
    gasRedMat,
    gasDarkMat,
    gasTotemFaceMat,
    gasTotemFaceMat,
  ]);
  totem.position.set(-8.1, 3.6, -7.5);
  gasGroup.add(totem);

  group.add(gasGroup);
  disposables.push(
    gasApronMat, gasRedMat, gasYellowMat, gasWhiteMat, gasDarkMat, gasWinGlowMat,
    gasCanopyLightMat, gasCanopyTex, gasCanopySignMat, gasTotemTex, gasTotemFaceMat,
    gasApron.geometry, canopyRoof.geometry, canopyFascia.geometry, canopyGlowPanel.geometry,
    colGeo, islandGeo, pumpBodyGeo, pumpTopGeo, shopBody.geometry, shopTrim.geometry,
    shopWindow.geometry, shopDoor.geometry, totem.geometry,
  );

  // Street lamp illuminating crossing at night
  const lampPostGeo = new THREE.CylinderGeometry(0.08, 0.11, 5.4, 8);
  const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.6, metalness: 0.5 });
  const lampPost = new THREE.Mesh(lampPostGeo, lampPostMat);
  lampPost.position.set(4.5, 2.7, -4.4);
  const lampArmGeo = new THREE.BoxGeometry(1.4, 0.08, 0.08);
  const lampArm = new THREE.Mesh(lampArmGeo, lampPostMat);
  lampArm.position.set(3.9, 5.3, -4.4);
  const bulbGeo = new THREE.SphereGeometry(0.18, 8, 8);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd27d });
  const streetLampBulb = new THREE.Mesh(bulbGeo, bulbMat);
  streetLampBulb.position.set(3.3, 5.2, -4.4);
  const streetLampLight = new THREE.PointLight(0xffcb78, 0, 26, 1.6);
  streetLampLight.position.set(3.3, 5.0, -4.4);
  group.add(lampPost, lampArm, streetLampBulb, streetLampLight);
  disposables.push(lampPostGeo, lampPostMat, lampArmGeo, bulbGeo, bulbMat);

  // Crossing warning signal posts (moved closer to tracks at z = ±2.15)
  const crossingBulbMatA = new THREE.MeshBasicMaterial({ color: 0x3f1515 });
  const crossingBulbMatB = new THREE.MeshBasicMaterial({ color: 0x3f1515 });
  const signalPostGeo = new THREE.CylinderGeometry(0.06, 0.07, 3.2, 8);
  const signalPostMat = new THREE.MeshStandardMaterial({ color: 0x52525b, metalness: 0.6, roughness: 0.4 });
  const headGeo = new THREE.BoxGeometry(0.85, 0.36, 0.16);
  const headMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 });
  const lensGeo = new THREE.CircleGeometry(0.11, 12);
  const crossArmGeo = new THREE.BoxGeometry(0.85, 0.12, 0.05);
  const crossArmMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f5, roughness: 0.6 });

  const signalCoords: [number, number, number][] = [
    [-4.1, 0, 2.15],
    [4.1, 0, -2.15],
  ];
  signalCoords.forEach(([sx, sy, sz], idx) => {
    const sg = new THREE.Group();
    sg.position.set(sx, sy, sz);
    if (idx === 1) sg.rotation.y = Math.PI;

    const post = new THREE.Mesh(signalPostGeo, signalPostMat);
    post.position.y = 1.6;
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.set(0, 2.55, 0);

    const lensLeft = new THREE.Mesh(lensGeo, crossingBulbMatA);
    lensLeft.position.set(-0.22, 2.55, 0.09);
    const lensRight = new THREE.Mesh(lensGeo, crossingBulbMatB);
    lensRight.position.set(0.22, 2.55, 0.09);

    const lensLeftBack = new THREE.Mesh(lensGeo, crossingBulbMatA);
    lensLeftBack.rotation.y = Math.PI;
    lensLeftBack.position.set(-0.22, 2.55, -0.09);
    const lensRightBack = new THREE.Mesh(lensGeo, crossingBulbMatB);
    lensRightBack.rotation.y = Math.PI;
    lensRightBack.position.set(0.22, 2.55, -0.09);

    const x1 = new THREE.Mesh(crossArmGeo, crossArmMat);
    x1.position.set(0, 3.05, 0.04);
    x1.rotation.z = Math.PI / 4;
    const x2 = new THREE.Mesh(crossArmGeo, crossArmMat);
    x2.position.set(0, 3.05, 0.04);
    x2.rotation.z = -Math.PI / 4;

    sg.add(post, head, lensLeft, lensRight, lensLeftBack, lensRightBack, x1, x2);
    railwayGroup.add(sg);
  });
  disposables.push(signalPostGeo, signalPostMat, headGeo, headMat, lensGeo, crossArmGeo, crossArmMat);
  disposables.push(crossingBulbMatA, crossingBulbMatB);

  // ==========================================================
  // STRAY DOG, UPGRADEABLE BOWL & UPGRADEABLE SHELTER
  // ==========================================================
  const BOWL_X = -8.6;
  const BOWL_Z = 8.95;
  const bowlGroup = new THREE.Group();
  bowlGroup.position.set(BOWL_X, 0.11, BOWL_Z);

  const bowlVisualGroup = new THREE.Group();
  bowlGroup.add(bowlVisualGroup);

  const dogShelterGroup = new THREE.Group();
  dogShelterGroup.position.set(-10.75, 0.005, 10.05);
  dogShelterGroup.rotation.y = 2.04;
  group.add(dogShelterGroup);

  let dogDynDisposables: { dispose: () => void }[] = [];
  const trackDogDyn = <T extends { dispose: () => void }>(item: T): T => {
    dogDynDisposables.push(item);
    return item;
  };

  // Heaped kibble pile (position adjusts per bowl tier!)
  const kibbleGroup = new THREE.Group();
  const kibbleMat = new THREE.MeshStandardMaterial({ color: 0x6b3f1d, roughness: 0.88 });
  const kibbleDarkMat = new THREE.MeshStandardMaterial({ color: 0x4a2910, roughness: 0.92 });
  const kibbleMoundGeo = new THREE.SphereGeometry(0.185, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const kibbleMound = new THREE.Mesh(kibbleMoundGeo, kibbleMat);
  kibbleMound.position.y = 0.04;
  kibbleMound.scale.set(1, 0.54, 1);
  kibbleGroup.add(kibbleMound);

  const pelletGeo = new THREE.DodecahedronGeometry(0.028, 0);
  const pelletOffsets: [number, number, number][] = [
    [0, 0.145, 0],
    [-0.06, 0.132, 0.05],
    [0.07, 0.13, 0.04],
    [-0.04, 0.128, -0.07],
    [0.06, 0.132, -0.06],
    [0.11, 0.112, 0.01],
    [-0.1, 0.112, -0.01],
  ];
  const kibblePelletMeshes: THREE.Mesh[] = [];
  pelletOffsets.forEach(([px, py, pz], idx) => {
    const p = new THREE.Mesh(pelletGeo, idx % 2 === 0 ? kibbleDarkMat : kibbleMat);
    p.position.set(px, py, pz);
    p.rotation.set(idx * 0.5, idx * 0.9, 0);
    kibbleGroup.add(p);
    kibblePelletMeshes.push(p);
  });
  kibbleGroup.visible = false;

  const bowlHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.55, 0.66),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  bowlHit.position.y = 0.25;
  bowlHit.userData.interactive = {
    type: 'dog_bowl',
    label: 'Миска для собаки (насыпать корм)',
  } as InteractiveTarget;
  clickables.push(bowlHit);
  bowlGroup.add(kibbleGroup, bowlHit);
  group.add(bowlGroup);
  disposables.push(
    kibbleMat, kibbleDarkMat, kibbleMoundGeo, pelletGeo,
    bowlHit.geometry, bowlHit.material as THREE.Material,
  );

  // Rounded Composite Stray Dog with Eyes, Muzzle, Collar & Animated Limbs
  let dogIdleX = -10.55;
  let dogIdleZ = 9.95;
  let dogIdleY = 0.02;
  const DOG_EAT_X = -8.95;
  const DOG_EAT_Z = 9.18;

  const rebuildDogProps = (upgrades: UpgradeLevels) => {
    while (bowlVisualGroup.children.length > 0) {
      bowlVisualGroup.remove(bowlVisualGroup.children[0]);
    }
    while (dogShelterGroup.children.length > 0) {
      dogShelterGroup.remove(dogShelterGroup.children[0]);
    }
    dogDynDisposables.forEach((d) => d.dispose());
    dogDynDisposables = [];

    // 1. Dog Bowl Tiers (0: newspaper, 1: yellow plate, 2: nice red bowl, 3: shiny gold bowl)
    if (upgrades.dog_bowl === 0) {
      // Old folded newspaper on concrete
      const paper = new THREE.Mesh(
        trackDogDyn(new THREE.BoxGeometry(0.48, 0.008, 0.36)),
        trackDogDyn(new THREE.MeshStandardMaterial({ color: 0xd6d3cb, roughness: 0.94 })),
      );
      paper.position.y = 0.006;
      paper.rotation.y = 0.14;
      const inkMat = trackDogDyn(new THREE.MeshBasicMaterial({ color: 0x52525b }));
      const lineGeo = trackDogDyn(new THREE.PlaneGeometry(0.34, 0.025));
      for (let i = -1; i <= 1; i++) {
        const ln = new THREE.Mesh(lineGeo, inkMat);
        ln.rotation.set(-Math.PI / 2, 0, 0.14);
        ln.position.set(0, 0.011, i * 0.075);
        bowlVisualGroup.add(ln);
      }
      bowlVisualGroup.add(paper);
      kibbleGroup.position.y = -0.04;
    } else if (upgrades.dog_bowl === 1) {
      // Simple yellow plastic plate
      const plateMat = trackDogDyn(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 }));
      const plate = new THREE.Mesh(trackDogDyn(new THREE.CylinderGeometry(0.24, 0.17, 0.042, 18)), plateMat);
      plate.position.y = 0.022;
      const inner = new THREE.Mesh(
        trackDogDyn(new THREE.CircleGeometry(0.18, 16)),
        trackDogDyn(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 })),
      );
      inner.rotation.x = -Math.PI / 2;
      inner.position.y = 0.045;
      bowlVisualGroup.add(plate, inner);
      kibbleGroup.position.y = -0.015;
    } else {
      // Hollow deep bowl: level 2 = nice red enamel, level 3 = gleaming shiny gold!
      const isGold = upgrades.dog_bowl >= 3;
      const outerMat = trackDogDyn(
        new THREE.MeshStandardMaterial({
          color: isGold ? 0xfacc15 : 0xdc2626,
          roughness: isGold ? 0.14 : 0.28,
          metalness: isGold ? 0.92 : 0.45,
          side: THREE.DoubleSide,
        }),
      );
      const outer = new THREE.Mesh(
        trackDogDyn(new THREE.CylinderGeometry(0.225, 0.27, 0.115, 20, 1, true)),
        outerMat,
      );
      outer.position.y = 0.058;

      const bottom = new THREE.Mesh(
        trackDogDyn(new THREE.CircleGeometry(0.25, 16)),
        trackDogDyn(
          new THREE.MeshStandardMaterial({
            color: isGold ? 0xd97706 : 0x27272a,
            roughness: isGold ? 0.25 : 0.7,
            metalness: isGold ? 0.85 : 0.35,
          }),
        ),
      );
      bottom.rotation.x = -Math.PI / 2;
      bottom.position.y = 0.025;

      const lip = new THREE.Mesh(
        trackDogDyn(new THREE.TorusGeometry(0.225, 0.018, 8, 22)),
        trackDogDyn(
          new THREE.MeshStandardMaterial({
            color: isGold ? 0xfef08a : 0xe4e4e7,
            roughness: 0.18,
            metalness: 0.9,
          }),
        ),
      );
      lip.rotation.x = Math.PI / 2;
      lip.position.y = 0.115;

      bowlVisualGroup.add(outer, bottom, lip);
      if (isGold) {
        const gemBand = new THREE.Mesh(
          trackDogDyn(new THREE.TorusGeometry(0.248, 0.012, 6, 20)),
          trackDogDyn(new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.25, metalness: 0.3 })),
        );
        gemBand.rotation.x = Math.PI / 2;
        gemBand.position.y = 0.06;
        bowlVisualGroup.add(gemBand);
      }
      kibbleGroup.position.y = 0;
    }

    // 2. Dog Shelter Tiers (0: bare dirt, 1: rag, 2: soft cushion bed, 3: cramped shack, 4: proper doghouse)
    if (upgrades.dog_house === 1) {
      // Old rag mat on ground
      const ragMat = trackDogDyn(new THREE.MeshStandardMaterial({ color: 0x7c7267, roughness: 0.96 }));
      const rag = new THREE.Mesh(trackDogDyn(new THREE.BoxGeometry(0.76, 0.024, 0.62)), ragMat);
      rag.position.set(0, 0.015, 0);
      rag.rotation.y = 0.15;
      const corner = new THREE.Mesh(trackDogDyn(new THREE.BoxGeometry(0.26, 0.032, 0.22)), ragMat);
      corner.position.set(0.22, 0.022, 0.18);
      corner.rotation.z = -0.08;
      dogShelterGroup.add(rag, corner);
      dogIdleX = -10.75;
      dogIdleZ = 10.05;
      dogIdleY = 0.04;
    } else if (upgrades.dog_house === 2) {
      // Cozy bolster cushion bed
      const rim = new THREE.Mesh(
        trackDogDyn(new THREE.TorusGeometry(0.38, 0.085, 8, 20)),
        trackDogDyn(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.88 })),
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.085;
      const pad = new THREE.Mesh(
        trackDogDyn(new THREE.CylinderGeometry(0.35, 0.36, 0.075, 16)),
        trackDogDyn(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.9 })),
      );
      pad.position.y = 0.042;
      dogShelterGroup.add(rim, pad);
      dogIdleX = -10.75;
      dogIdleZ = 10.05;
      dogIdleY = 0.095;
    } else if (upgrades.dog_house === 3) {
      // Cramped weathered plywood shack
      const scrapMat = trackDogDyn(new THREE.MeshStandardMaterial({ color: 0x6b533b, roughness: 0.94 }));
      const darkInMat = trackDogDyn(new THREE.MeshBasicMaterial({ color: 0x18181b }));
      const back = new THREE.Mesh(trackDogDyn(new THREE.BoxGeometry(0.56, 0.46, 0.04)), scrapMat);
      back.position.set(0, 0.23, -0.31);
      const sideL = new THREE.Mesh(trackDogDyn(new THREE.BoxGeometry(0.04, 0.46, 0.64)), scrapMat);
      sideL.position.set(-0.26, 0.23, 0);
      const sideR = new THREE.Mesh(trackDogDyn(new THREE.BoxGeometry(0.04, 0.46, 0.64)), scrapMat);
      sideR.position.set(0.26, 0.23, 0);
      const floor = new THREE.Mesh(trackDogDyn(new THREE.BoxGeometry(0.56, 0.04, 0.64)), scrapMat);
      floor.position.set(0, 0.02, 0);
      const roof = new THREE.Mesh(
        trackDogDyn(new THREE.BoxGeometry(0.64, 0.04, 0.72)),
        trackDogDyn(new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.8 })),
      );
      roof.position.set(0, 0.48, 0);
      roof.rotation.z = 0.08;
      const inside = new THREE.Mesh(trackDogDyn(new THREE.PlaneGeometry(0.46, 0.4)), darkInMat);
      inside.position.set(0, 0.22, -0.28);
      dogShelterGroup.add(back, sideL, sideR, floor, roof, inside);
      dogIdleX = -10.3;
      dogIdleZ = 9.82;
      dogIdleY = 0.02;
    } else if (upgrades.dog_house >= 4) {
      // Spacious proper wooden doghouse with pitched roof and nameplate
      const pineMat = trackDogDyn(new THREE.MeshStandardMaterial({ color: 0xb47b44, roughness: 0.78 }));
      const trimMat = trackDogDyn(new THREE.MeshStandardMaterial({ color: 0xf4f4f5, roughness: 0.6 }));
      const roofMat = trackDogDyn(new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.72 }));
      const darkInMat = trackDogDyn(new THREE.MeshBasicMaterial({ color: 0x111113 }));

      const base = new THREE.Mesh(trackDogDyn(new THREE.BoxGeometry(0.84, 0.06, 0.98)), pineMat);
      base.position.y = 0.03;
      const sideL = new THREE.Mesh(trackDogDyn(new THREE.BoxGeometry(0.06, 0.56, 0.92)), pineMat);
      sideL.position.set(-0.37, 0.34, 0);
      const sideR = new THREE.Mesh(trackDogDyn(new THREE.BoxGeometry(0.06, 0.56, 0.92)), pineMat);
      sideR.position.set(0.37, 0.34, 0);
      const back = new THREE.Mesh(trackDogDyn(new THREE.BoxGeometry(0.8, 0.56, 0.06)), pineMat);
      back.position.set(0, 0.34, -0.43);

      // Front facade with doorway columns + arch header
      const fColL = new THREE.Mesh(trackDogDyn(new THREE.BoxGeometry(0.18, 0.56, 0.06)), pineMat);
      fColL.position.set(-0.29, 0.34, 0.43);
      const fColR = new THREE.Mesh(trackDogDyn(new THREE.BoxGeometry(0.18, 0.56, 0.06)), pineMat);
      fColR.position.set(0.29, 0.34, 0.43);
      const fTop = new THREE.Mesh(trackDogDyn(new THREE.BoxGeometry(0.8, 0.16, 0.06)), pineMat);
      fTop.position.set(0, 0.56, 0.43);
      const gable = new THREE.Mesh(trackDogDyn(new THREE.CylinderGeometry(0.46, 0.46, 0.94, 3)), roofMat);
      gable.rotation.set(-Math.PI / 2, 0, 0);
      gable.scale.set(1.06, 1, 0.65);
      gable.position.set(0, 0.77, 0);

      const trim = new THREE.Mesh(trackDogDyn(new THREE.BoxGeometry(0.44, 0.06, 0.08)), trimMat);
      trim.position.set(0, 0.51, 0.44);
      const nameplate = new THREE.Mesh(
        trackDogDyn(new THREE.BoxGeometry(0.24, 0.07, 0.03)),
        trackDogDyn(new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.75, roughness: 0.25 })),
      );
      nameplate.position.set(0, 0.61, 0.465);

      const innerBack = new THREE.Mesh(trackDogDyn(new THREE.PlaneGeometry(0.64, 0.5)), darkInMat);
      innerBack.position.set(0, 0.3, -0.39);

      dogShelterGroup.add(base, sideL, sideR, back, fColL, fColR, fTop, gable, trim, nameplate, innerBack);
      dogIdleX = -10.14;
      dogIdleZ = 9.74;
      dogIdleY = 0.02;
    } else {
      dogIdleX = -10.55;
      dogIdleZ = 9.95;
      dogIdleY = 0.02;
    }
  };

  // ==========================================================
  // YARD UPGRADES: ROADSIDE SWIMMING POOL & BENCH/LANTERN/FLOWERS
  // ==========================================================
  const yardUpgradesGroup = new THREE.Group();
  group.add(yardUpgradesGroup);
  let yardDynDisposables: { dispose: () => void }[] = [];
  let poolWaterMat: THREE.MeshStandardMaterial | null = null;
  let poolFloatMesh: THREE.Group | null = null;
  let porchLanternLight: THREE.PointLight | null = null;
  let porchLanternGlassMat: THREE.MeshBasicMaterial | null = null;
  let yardGatePivotL: THREE.Group | null = null;
  let yardGatePivotR: THREE.Group | null = null;
  let yardGateOpenTarget = false;
  let yardGateAngle = 0;
  let banyaDoorPivot: THREE.Group | null = null;
  let banyaDoorOpenTarget = false;
  let banyaDoorAngle = 0;
  let hasPrivatizedFence = false;
  let hasPicketFence = false;
  let banyaSteamMeshes: { mesh: THREE.Mesh; offset: number }[] = [];
  let banyaInteriorFogMeshes: { mesh: THREE.Mesh; baseX: number; baseY: number; baseZ: number; phase: number }[] = [];
  let gardenSoilMats: THREE.MeshStandardMaterial[] = [];
  let gardenSproutGroups: THREE.Group[] = [];
  let gardenReadyGroups: THREE.Group[] = [];
  let bbqEmberMat: THREE.MeshStandardMaterial | null = null;
  let bbqSmokeMeshes: { mesh: THREE.Mesh; offset: number }[] = [];
  let bbqCookingActive = false;
  let mushroomGroups: THREE.Group[] = [];
  let mushroomHitBoxes: THREE.Mesh[] = [];
  const lastMushroomVisible = [true, false, true];

  const trackYardDyn = <T extends { dispose: () => void }>(item: T): T => {
    yardDynDisposables.push(item);
    return item;
  };

  const rebuildYardUpgrades = (upgrades: UpgradeLevels) => {
    railwayGroup.visible = upgrades.remove_railway === 0;
    for (let i = clickables.length - 1; i >= 0; i--) {
      if (clickables[i].userData.isYardDynamic) {
        clickables.splice(i, 1);
      }
    }
    while (yardUpgradesGroup.children.length > 0) {
      yardUpgradesGroup.remove(yardUpgradesGroup.children[0]);
    }
    yardDynDisposables.forEach((d) => d.dispose());
    yardDynDisposables = [];
    poolWaterMat = null;
    poolFloatMesh = null;
    porchLanternLight = null;
    porchLanternGlassMat = null;
    yardGatePivotL = null;
    yardGatePivotR = null;
    yardGateOpenTarget = false;
    yardGateAngle = 0;
    banyaDoorPivot = null;
    banyaDoorOpenTarget = false;
    banyaDoorAngle = 0;
    hasPrivatizedFence = upgrades.privatization >= 1;
    hasPicketFence = upgrades.yard_decor >= 2 && upgrades.privatization < 1;
    banyaSteamMeshes = [];
    banyaInteriorFogMeshes = [];
    gardenSoilMats = [];
    gardenSproutGroups = [];
    gardenReadyGroups = [];
    bbqEmberMat = null;
    bbqSmokeMeshes = [];
    mushroomGroups = [];
    mushroomHitBoxes = [];

    // 1. Yard Decor (Tier 1: Bench + Porch Lantern; Tier 2: Flowerboxes + Picket Fence)
    if (upgrades.yard_decor >= 1) {
      const woodMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x7c4d2b, roughness: 0.86 }));
      const ironMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.7, roughness: 0.45 }));

      // Wooden bench along South exterior wall (x = -5.75, z = 8.68)
      const bench = new THREE.Group();
      bench.position.set(-5.75, 0.02, 8.68);
      const seat = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(1.25, 0.06, 0.42)), woodMat);
      seat.position.y = 0.42;
      const bBack = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(1.25, 0.36, 0.05)), woodMat);
      bBack.position.set(0, 0.68, -0.18);
      bBack.rotation.x = -0.12;
      [[-0.54, -0.15], [0.54, -0.15], [-0.54, 0.15], [0.54, 0.15]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.06, 0.42, 0.06)), ironMat);
        leg.position.set(lx, 0.21, lz);
        bench.add(leg);
      });
      bench.add(seat, bBack);
      yardUpgradesGroup.add(bench);

      // Warm Porch Lantern Sconce beside South door (x = -6.58, y = 1.98, z = 8.4)
      const lanternBody = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.14, 0.22, 0.14)), ironMat);
      lanternBody.position.set(-6.58, 1.98, 8.42);
      const lanternGlassMat = trackYardDyn(new THREE.MeshBasicMaterial({ color: 0xffe49e }));
      porchLanternGlassMat = lanternGlassMat;
      const lanternGlass = new THREE.Mesh(
        trackYardDyn(new THREE.SphereGeometry(0.055, 8, 8)),
        lanternGlassMat,
      );
      lanternGlass.position.set(-6.58, 1.96, 8.43);
      const pLight = new THREE.PointLight(0xffb45c, 0, 8, 1.6);
      pLight.position.set(-6.58, 1.9, 8.6);
      porchLanternLight = pLight;
      yardUpgradesGroup.add(lanternBody, lanternGlass, pLight);
    }

    if (upgrades.yard_decor >= 2) {
      const planterMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x854d27, roughness: 0.85 }));
      const soilMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x2b1d12, roughness: 0.95 }));
      const leafMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 }));
      const bloomMats = [
        trackYardDyn(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.6 })),
        trackYardDyn(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 })),
        trackYardDyn(new THREE.MeshStandardMaterial({ color: 0xc084fc, roughness: 0.6 })),
      ];
      const flowerGeo = trackYardDyn(new THREE.DodecahedronGeometry(0.055, 0));

      [
        [-6.3, 0.12, 9.55],
        [-9.2, 0.12, 8.75],
      ].forEach(([fx, fy, fz]) => {
        const box = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.55, 0.22, 0.34)), planterMat);
        box.position.set(fx, fy + 0.11, fz);
        const dirt = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.49, 0.04, 0.28)), soilMat);
        dirt.position.set(fx, fy + 0.21, fz);
        const bush = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.44, 0.12, 0.22)), leafMat);
        bush.position.set(fx, fy + 0.26, fz);
        yardUpgradesGroup.add(box, dirt, bush);
        for (let b = -1; b <= 1; b++) {
          const fl = new THREE.Mesh(flowerGeo, bloomMats[(b + 3) % bloomMats.length]);
          fl.position.set(fx + b * 0.14, fy + 0.34, fz + (b % 2) * 0.04);
          yardUpgradesGroup.add(fl);
        }
      });

      // Neat picket fence along West yard border (hidden once privatized estate fence expands plot)
      if (upgrades.privatization < 1) {
        const picketMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.78 }));
        const rail = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.06, 0.08, 4.4)), picketMat);
        rail.position.set(-11.9, 0.45, 11.0);
        const rail2 = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.06, 0.08, 4.4)), picketMat);
        rail2.position.set(-11.9, 0.2, 11.0);
        yardUpgradesGroup.add(rail, rail2);
        for (let pz = 8.9; pz <= 13.15; pz += 0.35) {
          const p = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.04, 0.68, 0.14)), picketMat);
          p.position.set(-11.9, 0.34, pz);
          yardUpgradesGroup.add(p);
        }
      }
    }

    // 2. Roadside Swimming Pool (near cabin along highway: x = -5.65, z = 12.6, 2.5m x 3.6m)
    if (upgrades.pool >= 1) {
      const poolGroup = new THREE.Group();
      poolGroup.position.set(-5.65, 0, 12.6);

      const poolTileTex = trackYardDyn(createPoolTileTexture(4, 6, maxAnisotropy));
      const poolTileBump = trackYardDyn(createPoolTileBumpTexture(4, 6, maxAnisotropy));
      const tileRimMat = trackYardDyn(
        new THREE.MeshStandardMaterial({
          color: 0xf1f5f9,
          map: poolTileTex,
          bumpMap: poolTileBump,
          bumpScale: 0.015,
          roughness: 0.28,
          metalness: 0.05,
        }),
      );
      const tileFloorMat = trackYardDyn(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          map: poolTileTex,
          bumpMap: poolTileBump,
          bumpScale: 0.02,
          roughness: 0.22,
          metalness: 0.04,
        }),
      );
      const fabricCushionMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.72 }));
      const frameWhiteMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.34, metalness: 0.14 }));
      const chromeMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0xe4e4e7, metalness: 0.9, roughness: 0.16 }));
      const wMat = trackYardDyn(
        new THREE.MeshStandardMaterial({
          color: 0x22d3ee,
          emissive: 0x0e7490,
          emissiveIntensity: 0.1,
          transparent: true,
          opacity: 0.82,
          roughness: 0.06,
          metalness: 0.16,
        }),
      );
      poolWaterMat = wMat;

      // Basin floor with underwater caustics hook + mosaic inner walls + bullnose coping
      const floorTile = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(2.2, 0.04, 3.3)), tileFloorMat);
      floorTile.position.y = 0.03;
      floorTile.userData.__poolFloor = true;

      const wallN = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(2.68, 0.24, 0.28)), tileRimMat);
      wallN.position.set(0, 0.11, -1.72);
      const wallS = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(2.68, 0.24, 0.28)), tileRimMat);
      wallS.position.set(0, 0.11, 1.72);
      const wallW = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.28, 0.24, 3.36)), tileRimMat);
      wallW.position.set(-1.17, 0.11, 0);
      const wallE = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.28, 0.24, 3.36)), tileRimMat);
      wallE.position.set(1.17, 0.11, 0);

      // Rounded coping bullnose trims around rim
      const copingN = new THREE.Mesh(trackYardDyn(new THREE.CapsuleGeometry(0.055, 2.58, 4, 8)), tileRimMat);
      copingN.rotation.z = Math.PI / 2;
      copingN.position.set(0, 0.23, -1.72);
      const copingS = new THREE.Mesh(trackYardDyn(new THREE.CapsuleGeometry(0.055, 2.58, 4, 8)), tileRimMat);
      copingS.rotation.z = Math.PI / 2;
      copingS.position.set(0, 0.23, 1.72);
      const copingW = new THREE.Mesh(trackYardDyn(new THREE.CapsuleGeometry(0.055, 3.36, 4, 8)), tileRimMat);
      copingW.rotation.x = Math.PI / 2;
      copingW.position.set(-1.17, 0.23, 0);
      const copingE = new THREE.Mesh(trackYardDyn(new THREE.CapsuleGeometry(0.055, 3.36, 4, 8)), tileRimMat);
      copingE.rotation.x = Math.PI / 2;
      copingE.position.set(1.17, 0.23, 0);

      // Subdivided shimmering water surface wired to wave & caustics shader
      const water = new THREE.Mesh(trackYardDyn(new THREE.PlaneGeometry(2.14, 3.24, 18, 24)), wMat);
      water.rotation.x = -Math.PI / 2;
      water.position.y = 0.165;
      water.userData.__poolWater = true;

      // Sculpted gooseneck TubeGeometry stainless ladder at North edge
      const ladderCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.08, -1.52),
        new THREE.Vector3(0, 0.56, -1.52),
        new THREE.Vector3(0, 0.78, -1.58),
        new THREE.Vector3(0, 0.76, -1.74),
        new THREE.Vector3(0, 0.2, -1.74),
      ]);
      const ladderTubeGeo = trackYardDyn(new THREE.TubeGeometry(ladderCurve, 18, 0.022, 8, false));
      [-0.22, 0.22].forEach((lx) => {
        const rail = new THREE.Mesh(ladderTubeGeo, chromeMat);
        rail.position.x = lx;
        poolGroup.add(rail);
      });
      [0.32, 0.5].forEach((ry) => {
        const rung = new THREE.Mesh(trackYardDyn(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 8)), chromeMat);
        rung.rotation.z = Math.PI / 2;
        rung.position.set(0, ry, -1.52);
        poolGroup.add(rung);
      });

      // Floating 4-band orange/white swim ring gently bobbing on the water
      const floatGroup = new THREE.Group();
      floatGroup.position.set(0.25, 0.18, 0.35);
      const orangeRingMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.26 }));
      const ring = new THREE.Mesh(
        trackYardDyn(new THREE.TorusGeometry(0.32, 0.095, 12, 24)),
        orangeRingMat,
      );
      ring.rotation.x = Math.PI / 2;
      floatGroup.add(ring);
      const bandGeo = trackYardDyn(new THREE.TorusGeometry(0.32, 0.098, 10, 10, Math.PI * 0.24));
      for (let b = 0; b < 4; b++) {
        const stripe = new THREE.Mesh(bandGeo, frameWhiteMat);
        stripe.rotation.x = Math.PI / 2;
        stripe.rotation.z = b * (Math.PI * 0.5);
        floatGroup.add(stripe);
      }
      poolFloatMesh = floatGroup;

      // Sculpted tubular sun-lounger with flat seat cushion, hinged angled backrest & headrest pillow
      const loungerGroup = new THREE.Group();
      loungerGroup.position.set(-1.78, 0, 0.45);
      const legGeo = trackYardDyn(new THREE.CylinderGeometry(0.022, 0.02, 0.24, 8));
      [
        [-0.29, -0.68],
        [0.29, -0.68],
        [-0.29, 0.68],
        [0.29, 0.68],
      ].forEach(([lx, lz]) => {
        const lg = new THREE.Mesh(legGeo, frameWhiteMat);
        lg.position.set(lx, 0.12, lz);
        loungerGroup.add(lg);
      });
      const sideRailGeo = trackYardDyn(new THREE.CapsuleGeometry(0.024, 1.56, 4, 8));
      sideRailGeo.rotateX(Math.PI / 2);
      [-0.31, 0.31].forEach((rx) => {
        const r = new THREE.Mesh(sideRailGeo, frameWhiteMat);
        r.position.set(rx, 0.24, 0);
        loungerGroup.add(r);
      });
      const crossBarGeo = trackYardDyn(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8));
      crossBarGeo.rotateZ(Math.PI / 2);
      [-0.72, 0.0, 0.72].forEach((cz) => {
        const bar = new THREE.Mesh(crossBarGeo, frameWhiteMat);
        bar.position.set(0, 0.24, cz);
        loungerGroup.add(bar);
      });

      // Flat seat cushion (local Z scaled for cushion thickness after X=PI/2 rotation!)
      const matCushion = new THREE.Mesh(trackYardDyn(new THREE.CapsuleGeometry(0.045, 0.96, 6, 10)), fabricCushionMat);
      matCushion.rotation.x = Math.PI / 2;
      matCushion.scale.set(6.4, 1.0, 0.9);
      matCushion.position.set(0, 0.285, -0.24);
      loungerGroup.add(matCushion);

      // Hinged reclined backrest + pillow + rear support struts
      const backPivot = new THREE.Group();
      backPivot.position.set(0, 0.285, 0.26);
      backPivot.rotation.x = -0.58;
      const matBack = new THREE.Mesh(trackYardDyn(new THREE.CapsuleGeometry(0.042, 0.56, 6, 10)), fabricCushionMat);
      matBack.rotation.x = Math.PI / 2;
      matBack.scale.set(6.4, 1.0, 0.9);
      matBack.position.set(0, 0, 0.31);
      const pillow = new THREE.Mesh(trackYardDyn(new THREE.CapsuleGeometry(0.058, 0.32, 5, 10)), frameWhiteMat);
      pillow.rotation.z = Math.PI / 2;
      pillow.position.set(0, 0.06, 0.46);
      backPivot.add(matBack, pillow);

      // Rear tubular backrest prop struts connecting frame to raised backrest
      const strutGeo = trackYardDyn(new THREE.CylinderGeometry(0.016, 0.016, 0.36, 6));
      [-0.25, 0.25].forEach((sx) => {
        const strut = new THREE.Mesh(strutGeo, frameWhiteMat);
        strut.position.set(sx, 0.39, 0.65);
        strut.rotation.x = -0.35;
        loungerGroup.add(strut);
      });
      loungerGroup.add(backPivot);

      const poolHit = new THREE.Mesh(
        trackYardDyn(new THREE.BoxGeometry(2.7, 0.8, 3.8)),
        trackYardDyn(new THREE.MeshBasicMaterial({ visible: false })),
      );
      poolHit.position.y = 0.35;
      poolHit.userData.isYardDynamic = true;
      poolHit.userData.interactive = {
        type: 'pool',
        label: 'Бассейн (поплавать)',
      } as InteractiveTarget;
      clickables.push(poolHit);

      poolGroup.add(
        floorTile,
        wallN,
        wallS,
        wallW,
        wallE,
        copingN,
        copingS,
        copingW,
        copingE,
        water,
        floatGroup,
        loungerGroup,
        poolHit,
      );
      yardUpgradesGroup.add(poolGroup);
    }

    // 3. Privatization Homestead Fence (raised slightly above cabin windowsills!) & Entrance Gates (x in [-15.2, -4.15], z in [3.6, 16.2])
    if (upgrades.privatization >= 1) {
      const cedarMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.88 }));
      const stoneMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.94 }));
      const capMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 }));
      const ironGateMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.42 }));
      const brassMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.78, roughness: 0.24 }));

      const addFenceSegment = (x1: number, z1: number, x2: number, z2: number) => {
        const len = Math.hypot(x2 - x1, z2 - z1);
        const midX = (x1 + x2) / 2;
        const midZ = (z1 + z2) / 2;
        const ang = Math.atan2(x2 - x1, z2 - z1);

        const seg = new THREE.Group();
        seg.position.set(midX, 0, midZ);
        seg.rotation.y = ang;

        // Fence stands ~1.16m tall so from cabin eye height it sits just slightly above the 1.05m windowsills!
        const board = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.1, 1.04, len)), cedarMat);
        board.position.y = 0.58;
        const topRail = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.14, 0.08, len + 0.08)), capMat);
        topRail.position.y = 1.13;
        seg.add(board, topRail);

        const count = Math.max(2, Math.round(len / 2.2) + 1);
        for (let i = 0; i < count; i++) {
          const t = count === 1 ? 0.5 : i / (count - 1);
          const pz = -len / 2 + t * len;
          const pillar = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.24, 1.4, 0.24)), stoneMat);
          pillar.position.set(0, 0.56, pz);
          const cap = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.3, 0.07, 0.3)), capMat);
          cap.position.set(0, 1.26, pz);
          seg.add(pillar, cap);
        }
        yardUpgradesGroup.add(seg);
      };

      // West, North, East perimeter walls + South wall with 2.6m entrance gate (x = -13.4..-10.8)
      addFenceSegment(-15.2, 3.6, -15.2, 16.2);
      addFenceSegment(-15.2, 3.6, -4.15, 3.6);
      addFenceSegment(-4.15, 3.6, -4.15, 16.2);
      addFenceSegment(-15.2, 16.2, -13.4, 16.2);
      addFenceSegment(-10.8, 16.2, -4.15, 16.2);

      // Decorative wooden gate lintel & grounded stone gate pillars at South gate
      const lintel = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(2.94, 0.22, 0.24)), cedarMat);
      lintel.position.set(-12.1, 2.38, 16.2);
      const postL = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.26, 2.62, 0.26)), stoneMat);
      postL.position.set(-13.4, 1.15, 16.2);
      const postR = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.26, 2.62, 0.26)), stoneMat);
      postR.position.set(-10.8, 1.15, 16.2);
      yardUpgradesGroup.add(lintel, postL, postR);

      // Interactive Double Courtyard Swing Gates (x in [-13.27, -10.93], z = 16.2)
      const buildGateLeaf = (pivotX: number, dirSign: 1 | -1) => {
        const pivot = new THREE.Group();
        pivot.position.set(pivotX, 0, 16.2);

        const leafW = 1.15;
        const leafH = 1.06;
        const panel = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(leafW, leafH, 0.08)), cedarMat);
        panel.position.set(dirSign * (leafW / 2), 0.6, 0);

        const topBar = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(leafW + 0.02, 0.06, 0.1)), ironGateMat);
        topBar.position.set(dirSign * (leafW / 2), 1.14, 0);
        const botBar = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(leafW + 0.02, 0.07, 0.1)), ironGateMat);
        botBar.position.set(dirSign * (leafW / 2), 0.1, 0);

        const hingeTop = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.32, 0.05, 0.11)), ironGateMat);
        hingeTop.position.set(dirSign * 0.17, 0.96, 0);
        const hingeBot = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.32, 0.05, 0.11)), ironGateMat);
        hingeBot.position.set(dirSign * 0.17, 0.28, 0);

        const latchHandle = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.06, 0.16, 0.16)), brassMat);
        latchHandle.position.set(dirSign * (leafW - 0.1), 0.72, 0);

        pivot.add(panel, topBar, botBar, hingeTop, hingeBot, latchHandle);
        yardUpgradesGroup.add(pivot);
        return pivot;
      };

      yardGatePivotL = buildGateLeaf(-13.27, 1);
      yardGatePivotR = buildGateLeaf(-10.93, -1);

      const gateHit = new THREE.Mesh(
        trackYardDyn(new THREE.BoxGeometry(2.4, 1.75, 0.48)),
        trackYardDyn(new THREE.MeshBasicMaterial({ visible: false })),
      );
      gateHit.position.set(-12.1, 0.92, 16.2);
      gateHit.userData.isYardDynamic = true;
      gateHit.userData.interactive = {
        type: 'yard_gate',
        label: 'Ворота участка (открыть/закрыть)',
      } as InteractiveTarget;
      clickables.push(gateHit);
      yardUpgradesGroup.add(gateHit);

      // Flagstone stepping path from porch to banya area
      [
        [-9.75, 8.45],
        [-10.4, 7.95],
        [-11.0, 7.35],
      ].forEach(([sx, sz]) => {
        const slab = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.56, 0.04, 0.48)), stoneMat);
        slab.position.set(sx, 0.02, sz);
        slab.rotation.y = 0.25;
        yardUpgradesGroup.add(slab);
      });
    }

    // 4. Walkable Hollow Russian Log Sauna / Banya (x = -12.8, z = 6.8, open doorway facing East +X)
    if (upgrades.banya >= 1) {
      const banyaGroup = new THREE.Group();
      banyaGroup.position.set(-12.8, 0, 6.8);

      const stoneBaseMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.92 }));
      const logMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0xa1622b, roughness: 0.84, side: THREE.DoubleSide }));
      const logEndMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0xc2854d, roughness: 0.8 }));
      const innerWoodMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.88 }));
      const roofWoodMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x5c2419, roughness: 0.78 }));
      const doorWoodMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x6b3e1b, roughness: 0.82 }));
      const brickMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.88 }));
      const winGlowMat = trackYardDyn(
        new THREE.MeshStandardMaterial({
          color: 0xffedd5,
          emissive: 0xf97316,
          emissiveIntensity: 0.55,
          roughness: 0.25,
          transparent: true,
          opacity: 0.65,
        }),
      );

      // Foundation plinth + warm timber floor + interior ceiling
      const plinth = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(2.55, 0.2, 2.75)), stoneBaseMat);
      plinth.position.y = 0.1;
      const innerFloor = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(2.14, 0.04, 2.34)), innerWoodMat);
      innerFloor.position.y = 0.21;
      const innerCeil = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(2.24, 0.08, 2.44)), innerWoodMat);
      innerCeil.position.y = 2.16;
      banyaGroup.add(plinth, innerFloor, innerCeil);

      // Hollow perimeter walls (doorway opening on East wall: z in [-0.2, +0.8], height up to 2.02)
      const wallW = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.14, 1.98, 2.46)), logMat);
      wallW.position.set(-1.08, 1.19, 0);
      const wallN = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(2.28, 1.98, 0.14)), logMat);
      wallN.position.set(0, 1.19, -1.18);
      const wallS = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(2.28, 1.98, 0.14)), logMat);
      wallS.position.set(0, 1.19, 1.18);
      // East wall segmented around 1.0m open doorway (z in [-0.20, +0.80]) and window (z in [-0.88, -0.32])
      const wallEN = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.14, 1.98, 0.36)), logMat);
      wallEN.position.set(1.08, 1.19, -1.06);
      const wallEWinBot = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.14, 0.92, 0.60)), logMat);
      wallEWinBot.position.set(1.08, 0.66, -0.60);
      const wallEWinTop = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.14, 0.60, 0.60)), logMat);
      wallEWinTop.position.set(1.08, 1.88, -0.60);
      const wallEMid = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.14, 1.98, 0.14)), logMat);
      wallEMid.position.set(1.08, 1.19, -0.25);
      const wallES = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.14, 1.98, 0.44)), logMat);
      wallES.position.set(1.08, 1.19, 1.02);
      const wallEDoorTop = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.14, 0.22, 1.04)), logMat);
      wallEDoorTop.position.set(1.08, 2.07, 0.30);
      banyaGroup.add(wallW, wallN, wallS, wallEN, wallEWinBot, wallEWinTop, wallEMid, wallES, wallEDoorTop);

      const addEastLogSegment = (ly: number, zStart: number, zEnd: number) => {
        const len = zEnd - zStart;
        if (len <= 0.02) return;
        const seg = new THREE.Mesh(trackYardDyn(new THREE.CylinderGeometry(0.1, 0.1, len, 8)), logMat);
        seg.rotation.x = Math.PI / 2;
        seg.position.set(1.12, ly, (zStart + zEnd) / 2);
        banyaGroup.add(seg);
      };

      for (let i = 0; i < 6; i++) {
        const ly = 0.36 + i * 0.32;
        const beamZ = new THREE.Mesh(trackYardDyn(new THREE.CylinderGeometry(0.1, 0.1, 2.74, 8)), logMat);
        beamZ.rotation.x = Math.PI / 2;
        beamZ.position.set(-1.12, ly, 0);
        const beamX = new THREE.Mesh(trackYardDyn(new THREE.CylinderGeometry(0.1, 0.1, 2.54, 8)), logEndMat);
        beamX.rotation.z = Math.PI / 2;
        beamX.position.set(0, ly, -1.22);
        const beamX2 = new THREE.Mesh(trackYardDyn(new THREE.CylinderGeometry(0.1, 0.1, 2.54, 8)), logEndMat);
        beamX2.rotation.z = Math.PI / 2;
        beamX2.position.set(0, ly, 1.22);
        banyaGroup.add(beamZ, beamX, beamX2);

        if (i === 5) {
          addEastLogSegment(ly, -1.37, 1.37);
        } else if (i >= 3) {
          addEastLogSegment(ly, -1.37, -0.88);
          addEastLogSegment(ly, -0.32, -0.20);
          addEastLogSegment(ly, 0.80, 1.37);
        } else {
          addEastLogSegment(ly, -1.37, -0.20);
          addEastLogSegment(ly, 0.80, 1.37);
        }
      }

      // Pitched Gable Roof above ceiling (y = 2.18)
      const gableShape = new THREE.Shape();
      gableShape.moveTo(-1.14, 0);
      gableShape.lineTo(1.14, 0);
      gableShape.lineTo(0, 0.72);
      gableShape.closePath();
      const gableGeo = trackYardDyn(
        new THREE.ExtrudeGeometry(gableShape, { depth: 2.44, bevelEnabled: false }),
      );
      gableGeo.translate(0, 0, -1.22);
      const gableFill = new THREE.Mesh(gableGeo, logMat);
      gableFill.position.set(0, 2.18, 0);

      const slopeW = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(1.66, 0.1, 2.94)), roofWoodMat);
      slopeW.position.set(-0.67, 2.58, 0);
      slopeW.rotation.z = 0.565;
      const slopeE = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(1.66, 0.1, 2.94)), roofWoodMat);
      slopeE.position.set(0.67, 2.58, 0);
      slopeE.rotation.z = -0.565;
      const ridgeCap = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.18, 0.11, 2.96)), roofWoodMat);
      ridgeCap.position.set(0, 3.02, 0);
      banyaGroup.add(gableFill, slopeW, slopeE, ridgeCap);

      // Brick Chimney + Glowing Interior Kamenka Sauna Stove + Wooden Bench
      const chimney = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.36, 1.25, 0.36)), brickMat);
      chimney.position.set(-0.62, 3.02, -0.68);
      const chimCap = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.46, 0.08, 0.46)), stoneBaseMat);
      chimCap.position.set(-0.62, 3.67, -0.68);
      const stoveBase = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.56, 0.68, 0.56)), stoneBaseMat);
      stoveBase.position.set(-0.62, 0.56, -0.68);
      const stoveEmbers = new THREE.Mesh(
        trackYardDyn(new THREE.SphereGeometry(0.18, 10, 8)),
        trackYardDyn(new THREE.MeshBasicMaterial({ color: 0xf97316 })),
      );
      stoveEmbers.scale.set(1.2, 0.6, 1.2);
      stoveEmbers.position.set(-0.62, 0.92, -0.68);
      const bench = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.52, 0.1, 1.45)), logEndMat);
      bench.position.set(-0.7, 0.62, 0.36);
      const banyaLight = new THREE.PointLight(0xffb470, 0.75, 4.0, 1.6);
      banyaLight.position.set(-0.1, 1.85, 0.1);
      banyaGroup.add(chimney, chimCap, stoveBase, stoveEmbers, bench, banyaLight);

      // Rising steam puffs above chimney
      const steamMat = trackYardDyn(
        new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.42 }),
      );
      const steamGeo = trackYardDyn(new THREE.SphereGeometry(0.18, 8, 8));
      for (let s = 0; s < 4; s++) {
        const puff = new THREE.Mesh(steamGeo, steamMat);
        puff.position.set(-0.62, 3.7 + s * 0.42, -0.68);
        banyaGroup.add(puff);
        banyaSteamMeshes.push({ mesh: puff, offset: s * 0.25 });
      }

      // Very dense swirling sauna steam clouds filling the interior of the banya!
      const innerMistTex = trackYardDyn(createSoftGlowPoolTexture());
      const innerMistMat = trackYardDyn(
        new THREE.MeshBasicMaterial({
          map: innerMistTex,
          color: 0xf1f5f9,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      const innerMistGeo = trackYardDyn(new THREE.PlaneGeometry(1.85, 1.55));
      for (let m = 0; m < 18; m++) {
        const mx = -0.62 + (m % 3) * 0.6;
        const my = 0.55 + (m % 5) * 0.32;
        const mz = -0.78 + ((m * 3) % 6) * 0.31;
        const mist = new THREE.Mesh(innerMistGeo, innerMistMat);
        mist.position.set(mx, my, mz);
        mist.rotation.y = (m * Math.PI) / 6;
        banyaGroup.add(mist);
        banyaInteriorFogMeshes.push({ mesh: mist, baseX: mx, baseY: my, baseZ: mz, phase: m * 0.9 });
      }

      // Hinged Wooden Door (starts closed; opens/closes interactively + auto-closes after 5s)
      const trimFrameMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x452715, roughness: 0.82 }));
      const openDoorPivot = new THREE.Group();
      openDoorPivot.position.set(1.12, 0.22, 0.8);
      openDoorPivot.rotation.y = 0;
      const door = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.07, 1.74, 0.94)), doorWoodMat);
      door.position.set(0, 0.87, -0.47);
      door.userData.isYardDynamic = true;
      door.userData.interactive = {
        type: 'banya_door',
        label: 'Дверь в баню',
      } as InteractiveTarget;
      clickables.push(door);
      const doorHandle = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.08, 0.18, 0.05)), stoneBaseMat);
      doorHandle.position.set(0.04, 0.9, -0.82);
      openDoorPivot.add(door, doorHandle);
      banyaDoorPivot = openDoorPivot;

      const doorJambL = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.16, 1.78, 0.06)), trimFrameMat);
      doorJambL.position.set(1.08, 1.11, -0.2);
      const doorJambR = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.16, 1.78, 0.06)), trimFrameMat);
      doorJambR.position.set(1.08, 1.11, 0.8);
      const doorLintel = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.17, 0.07, 1.08)), trimFrameMat);
      doorLintel.position.set(1.08, 1.98, 0.3);
      const step = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.45, 0.12, 1.25)), logMat);
      step.position.set(1.42, 0.06, 0.3);

      const win = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.05, 0.46, 0.56)), winGlowMat);
      win.position.set(1.12, 1.35, -0.6);
      const winTop = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.14, 0.05, 0.64)), trimFrameMat);
      winTop.position.set(1.12, 1.6, -0.6);
      const winBot = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.16, 0.05, 0.66)), trimFrameMat);
      winBot.position.set(1.125, 1.1, -0.6);
      const winSideL = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.14, 0.52, 0.05)), trimFrameMat);
      winSideL.position.set(1.12, 1.35, -0.89);
      const winSideR = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.14, 0.52, 0.05)), trimFrameMat);
      winSideR.position.set(1.12, 1.35, -0.31);
      const winCrossV = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.03, 0.46, 0.035)), trimFrameMat);
      winCrossV.position.set(1.125, 1.35, -0.6);
      const winCrossH = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.03, 0.035, 0.56)), trimFrameMat);
      winCrossH.position.set(1.125, 1.35, -0.6);

      const bucket = new THREE.Mesh(trackYardDyn(new THREE.CylinderGeometry(0.16, 0.13, 0.22, 10)), logEndMat);
      bucket.position.set(-0.56, 0.32, -0.1);
      banyaGroup.add(
        openDoorPivot, doorJambL, doorJambR, doorLintel, step,
        win, winTop, winBot, winSideL, winSideR, winCrossV, winCrossH, bucket,
      );

      // Clickable stone stove inside to heat up banya
      const banyaHit = new THREE.Mesh(
        trackYardDyn(new THREE.BoxGeometry(0.8, 1.2, 0.8)),
        trackYardDyn(new THREE.MeshBasicMaterial({ visible: false })),
      );
      banyaHit.position.set(-0.62, 0.72, -0.68);
      banyaHit.userData.isYardDynamic = true;
      banyaHit.userData.interactive = {
        type: 'banya',
        label: 'Баня (растопить)',
      } as InteractiveTarget;
      clickables.push(banyaHit);
      banyaGroup.add(banyaHit);

      yardUpgradesGroup.add(banyaGroup);
    }

    // 5. Automated Highway Toll Gantry (z = 3.2 spanning road x = -4.05..4.05)
    if (upgrades.toll_road >= 1) {
      const tollGroup = new THREE.Group();
      tollGroup.position.set(0, 0, 3.2);

      const steelMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 }));
      const accentMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 }));
      const greenLedMat = trackYardDyn(new THREE.MeshBasicMaterial({ color: 0x22c55e }));

      [-4.05, 4.05].forEach((px) => {
        const col = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.32, 3.95, 0.36)), steelMat);
        col.position.set(px, 1.98, 0);
        const stripe = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.34, 0.45, 0.38)), accentMat);
        stripe.position.set(px, 1.1, 0);
        tollGroup.add(col, stripe);
      });

      const beam = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(8.42, 0.42, 0.44)), steelMat);
      beam.position.set(0, 3.85, 0);
      tollGroup.add(beam);

      // Lane scanner pods
      [-1.85, 1.85].forEach((lx) => {
        const pod = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.46, 0.16, 0.34)), steelMat);
        pod.position.set(lx, 3.58, 0);
        const sensor = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.28, 0.06, 0.38)), greenLedMat);
        sensor.position.set(lx, 3.52, 0);
        tollGroup.add(pod, sensor);
      });

      // Glowing dual-sided LED price sign ("300 ₽")
      const signCanvas = document.createElement('canvas');
      signCanvas.width = 256;
      signCanvas.height = 64;
      const sctx = signCanvas.getContext('2d')!;
      sctx.fillStyle = '#09090b';
      sctx.fillRect(0, 0, 256, 64);
      sctx.strokeStyle = '#f59e0b';
      sctx.lineWidth = 4;
      sctx.strokeRect(4, 4, 248, 56);
      sctx.fillStyle = '#34d399';
      sctx.font = 'bold 28px monospace';
      sctx.textAlign = 'center';
      sctx.fillText('TOLL · 300 ₽', 128, 42);
      const signTex = trackYardDyn(new THREE.CanvasTexture(signCanvas));
      const signMat = trackYardDyn(new THREE.MeshBasicMaterial({ map: signTex }));
      const signBox = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(2.4, 0.56, 0.14)), [
        steelMat,
        steelMat,
        steelMat,
        steelMat,
        signMat,
        signMat,
      ]);
      signBox.position.set(0, 3.92, 0);
      tollGroup.add(signBox);

      // Roadside automated payment kiosk (west shoulder x = -4.45)
      const kiosk = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.55, 1.55, 0.65)), steelMat);
      kiosk.position.set(-4.45, 0.78, 0);
      const kioskTop = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.58, 0.12, 0.68)), accentMat);
      kioskTop.position.set(-4.45, 1.56, 0);
      const kioskScreen = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.06, 0.32, 0.38)), greenLedMat);
      kioskScreen.position.set(-4.16, 1.15, 0);
      tollGroup.add(kiosk, kioskTop, kioskScreen);

      yardUpgradesGroup.add(tollGroup);
    }

    // 6. Post-Railway Homestead Activities (4 Garden Beds, BBQ Grill, Roadside Stall, Yard Mushrooms)
    if (upgrades.remove_railway >= 1) {
      // 6a. 4 Raised Garden Beds in SW yard
      const bedWoodMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x784826, roughness: 0.88 }));
      const sproutLeafMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72 }));
      const ripeColors = [0xef4444, 0xf97316, 0xe11d48, 0xf59e0b]; // tomato, carrot, strawberry, pumpkin
      const bedCoords: [number, number][] = [
        [-14.1, 12.2],
        [-12.8, 12.2],
        [-14.1, 13.7],
        [-12.8, 13.7],
      ];

      bedCoords.forEach(([bx, bz], idx) => {
        const bedGrp = new THREE.Group();
        bedGrp.position.set(bx, 0, bz);

        const frame = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(1.06, 0.16, 0.88)), bedWoodMat);
        frame.position.y = 0.08;
        const soilMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x573b26, roughness: 0.96 }));
        const soil = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.94, 0.05, 0.76)), soilMat);
        soil.position.y = 0.145;
        bedGrp.add(frame, soil);
        gardenSoilMats.push(soilMat);

        // Sprout group (scales up during growth)
        const sproutGrp = new THREE.Group();
        sproutGrp.position.y = 0.17;
        sproutGrp.visible = false;
        const sproutGeo = trackYardDyn(new THREE.ConeGeometry(0.055, 0.16, 5));
        [[-0.24, -0.16], [0.24, -0.16], [-0.24, 0.16], [0.24, 0.16], [0, 0]].forEach(([sx, sz]) => {
          const sp = new THREE.Mesh(sproutGeo, sproutLeafMat);
          sp.position.set(sx, 0.07, sz);
          sproutGrp.add(sp);
        });
        bedGrp.add(sproutGrp);
        gardenSproutGroups.push(sproutGrp);

        // Ready harvest group (leafy bush + colorful ripe crops)
        const readyGrp = new THREE.Group();
        readyGrp.position.y = 0.17;
        readyGrp.visible = false;
        const bushGeo = trackYardDyn(new THREE.DodecahedronGeometry(0.11, 0));
        const fruitMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: ripeColors[idx % 4], roughness: 0.42 }));
        const fruitGeo =
          idx === 1
            ? trackYardDyn(new THREE.ConeGeometry(0.04, 0.12, 6))
            : trackYardDyn(new THREE.SphereGeometry(idx === 3 ? 0.095 : 0.055, 8, 7));

        [[-0.24, -0.16], [0.24, -0.16], [-0.24, 0.16], [0.24, 0.16]].forEach(([fx, fz]) => {
          const b = new THREE.Mesh(bushGeo, sproutLeafMat);
          b.position.set(fx, 0.09, fz);
          b.scale.set(1.2, 0.8, 1.2);
          const f = new THREE.Mesh(fruitGeo, fruitMat);
          f.position.set(fx + 0.03, idx === 1 ? 0.07 : 0.14, fz + 0.02);
          if (idx === 1) f.rotation.x = Math.PI;
          readyGrp.add(b, f);
        });
        bedGrp.add(readyGrp);
        gardenReadyGroups.push(readyGrp);

        const bedHit = new THREE.Mesh(
          trackYardDyn(new THREE.BoxGeometry(1.12, 0.6, 0.94)),
          trackYardDyn(new THREE.MeshBasicMaterial({ visible: false })),
        );
        bedHit.position.y = 0.25;
        bedHit.userData.isYardDynamic = true;
        bedHit.userData.interactive = {
          type: 'garden_plot',
          index: idx,
          label: 'Грядка',
        } as InteractiveTarget;
        clickables.push(bedHit);
        bedGrp.add(bedHit);

        yardUpgradesGroup.add(bedGrp);
      });

      // 6b. Backyard BBQ Grill at (-9.15, 0, 12.6)
      const bbqGroup = new THREE.Group();
      bbqGroup.position.set(-9.15, 0, 12.6);
      const bbqIronMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.72, roughness: 0.42 }));
      const emberMat = trackYardDyn(
        new THREE.MeshStandardMaterial({
          color: 0x3f1d0b,
          emissive: 0xea580c,
          emissiveIntensity: 0.3,
          roughness: 0.8,
        }),
      );
      bbqEmberMat = emberMat;
      const meatMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x993d22, roughness: 0.55 }));

      [[-0.32, -0.18], [0.32, -0.18], [-0.32, 0.18], [0.32, 0.18]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(trackYardDyn(new THREE.CylinderGeometry(0.022, 0.022, 0.78, 6)), bbqIronMat);
        leg.position.set(lx, 0.39, lz);
        bbqGroup.add(leg);
      });
      const tray = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.76, 0.18, 0.44)), bbqIronMat);
      tray.position.y = 0.78;
      const coals = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.68, 0.04, 0.36)), emberMat);
      coals.position.y = 0.86;
      bbqGroup.add(tray, coals);

      for (let s = -1; s <= 1; s++) {
        const skewer = new THREE.Mesh(trackYardDyn(new THREE.CylinderGeometry(0.008, 0.008, 0.52, 5)), bbqIronMat);
        skewer.rotation.x = Math.PI / 2;
        skewer.position.set(s * 0.18, 0.9, 0);
        bbqGroup.add(skewer);
        for (let m = -1; m <= 1; m++) {
          const piece = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.06, 0.05, 0.07)), meatMat);
          piece.position.set(s * 0.18, 0.9, m * 0.1);
          bbqGroup.add(piece);
        }
      }

      const bbqSmokeMat = trackYardDyn(
        new THREE.MeshBasicMaterial({ color: 0xe4e4e7, transparent: true, opacity: 0.42 }),
      );
      const bbqSmokeGeo = trackYardDyn(new THREE.SphereGeometry(0.09, 6, 6));
      for (let i = 0; i < 3; i++) {
        const sm = new THREE.Mesh(bbqSmokeGeo, bbqSmokeMat);
        sm.position.set((i - 1) * 0.12, 1.05 + i * 0.25, 0);
        sm.visible = false;
        bbqGroup.add(sm);
        bbqSmokeMeshes.push({ mesh: sm, offset: i * 0.33 });
      }

      const bbqHit = new THREE.Mesh(
        trackYardDyn(new THREE.BoxGeometry(0.85, 1.15, 0.58)),
        trackYardDyn(new THREE.MeshBasicMaterial({ visible: false })),
      );
      bbqHit.position.y = 0.58;
      bbqHit.userData.isYardDynamic = true;
      bbqHit.userData.interactive = {
        type: 'bbq_grill',
        label: 'Мангал (пожарить шашлык)',
      } as InteractiveTarget;
      clickables.push(bbqHit);
      bbqGroup.add(bbqHit);
      yardUpgradesGroup.add(bbqGroup);

      // 6c. Roadside Farm Stall along inside of East fence (-4.72, 0, 9.75) facing West (-X)
      const stallGroup = new THREE.Group();
      stallGroup.position.set(-4.72, 0, 9.75);
      const stallWoodMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x9a6434, roughness: 0.85 }));
      const stallRedMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.72 }));
      const stallCreamMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.78 }));

      const counter = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.52, 0.88, 1.12)), stallWoodMat);
      counter.position.y = 0.44;
      stallGroup.add(counter);

      [[-0.22, -0.52], [0.22, -0.52], [-0.22, 0.52], [0.22, 0.52]].forEach(([px, pz]) => {
        const post = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.06, 1.95, 0.06)), stallWoodMat);
        post.position.set(px, 0.98, pz);
        stallGroup.add(post);
      });

      for (let i = 0; i < 4; i++) {
        const strip = new THREE.Mesh(
          trackYardDyn(new THREE.BoxGeometry(0.76, 0.06, 0.295)),
          i % 2 === 0 ? stallRedMat : stallCreamMat,
        );
        strip.position.set(-0.06, 1.95, -0.44 + i * 0.295);
        strip.rotation.z = 0.22;
        stallGroup.add(strip);
      }

      // Crate of produce + cash jar on counter
      const crate = new THREE.Mesh(trackYardDyn(new THREE.BoxGeometry(0.32, 0.14, 0.42)), stallWoodMat);
      crate.position.set(-0.04, 0.95, -0.22);
      const jar = new THREE.Mesh(
        trackYardDyn(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 8)),
        trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2 })),
      );
      jar.position.set(-0.04, 0.96, 0.3);
      stallGroup.add(crate, jar);

      const stallHit = new THREE.Mesh(
        trackYardDyn(new THREE.BoxGeometry(0.75, 2.0, 1.25)),
        trackYardDyn(new THREE.MeshBasicMaterial({ visible: false })),
      );
      stallHit.position.y = 1.0;
      stallHit.userData.isYardDynamic = true;
      stallHit.userData.interactive = {
        type: 'roadside_stall',
        label: 'Прилавок у дороги (продать урожай)',
      } as InteractiveTarget;
      clickables.push(stallHit);
      stallGroup.add(stallHit);
      yardUpgradesGroup.add(stallGroup);

      // 6d. 3 Collectible Yard Mushrooms
      const stemMat = trackYardDyn(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 }));
      const capMats = [
        trackYardDyn(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.6 })),
        trackYardDyn(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 })),
        trackYardDyn(new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.6 })),
      ];
      const mushroomCoords: [number, number][] = [
        [-14.4, 10.2],
        [-10.2, 5.1],
        [-8.3, 15.1],
      ];

      mushroomCoords.forEach(([mx, mz], idx) => {
        const mGrp = new THREE.Group();
        mGrp.position.set(mx, 0, mz);
        mGrp.visible = Boolean(lastMushroomVisible[idx]);

        const stem = new THREE.Mesh(trackYardDyn(new THREE.CylinderGeometry(0.025, 0.035, 0.11, 7)), stemMat);
        stem.position.y = 0.055;
        const cap = new THREE.Mesh(
          trackYardDyn(new THREE.SphereGeometry(0.085, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.55)),
          capMats[idx % 3],
        );
        cap.position.y = 0.1;

        const mHit = new THREE.Mesh(
          trackYardDyn(new THREE.BoxGeometry(0.45, 0.45, 0.45)),
          trackYardDyn(new THREE.MeshBasicMaterial({ visible: false })),
        );
        mHit.position.y = 0.18;
        mHit.visible = Boolean(lastMushroomVisible[idx]);
        mHit.userData.isYardDynamic = true;
        mHit.userData.interactive = {
          type: 'yard_mushroom',
          index: idx,
          label: 'Гриб (собрать)',
        } as InteractiveTarget;
        clickables.push(mHit);

        mGrp.add(stem, cap, mHit);
        mushroomGroups.push(mGrp);
        mushroomHitBoxes.push(mHit);
        yardUpgradesGroup.add(mGrp);
      });
    }
  };

  const dogGroup = new THREE.Group();
  dogGroup.position.set(dogIdleX, dogIdleY, dogIdleZ);
  dogGroup.rotation.y = 2.04;

  const furMat = new THREE.MeshStandardMaterial({ color: 0xc48b4d, roughness: 0.86 });
  const furBellyMat = new THREE.MeshStandardMaterial({ color: 0xe6c89c, roughness: 0.88 });
  const furDarkMat = new THREE.MeshStandardMaterial({ color: 0x563920, roughness: 0.88 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 });
  const tagMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.7, roughness: 0.25 });
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.3 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.15 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.25 });
  disposables.push(furMat, furBellyMat, furDarkMat, collarMat, tagMat, scleraMat, pupilMat, noseMat);

  const dogBodyPivot = new THREE.Group();
  dogBodyPivot.position.set(0, 0.36, 0);

  // Rounded capsule torso + chest
  const torsoGeo = new THREE.CapsuleGeometry(0.155, 0.34, 6, 12);
  const dogTorso = new THREE.Mesh(torsoGeo, furMat);
  dogTorso.rotation.x = Math.PI / 2;
  const chestGeo = new THREE.SphereGeometry(0.145, 10, 8);
  const dogChest = new THREE.Mesh(chestGeo, furBellyMat);
  dogChest.position.set(0, -0.02, 0.16);
  dogChest.scale.set(0.9, 0.95, 0.95);
  dogBodyPivot.add(dogTorso, dogChest);

  // Neck + Collar + Tag
  const neckGeo = new THREE.CylinderGeometry(0.1, 0.125, 0.18, 10);
  const dogNeck = new THREE.Mesh(neckGeo, furMat);
  dogNeck.position.set(0, 0.13, 0.22);
  dogNeck.rotation.x = 0.38;
  const collarGeo = new THREE.TorusGeometry(0.118, 0.02, 8, 14);
  const collar = new THREE.Mesh(collarGeo, collarMat);
  collar.position.set(0, 0.13, 0.235);
  collar.rotation.x = Math.PI / 2 + 0.35;
  const tagGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.01, 10);
  const collarTag = new THREE.Mesh(tagGeo, tagMat);
  collarTag.position.set(0, 0.07, 0.335);
  collarTag.rotation.x = 0.4;
  dogBodyPivot.add(dogNeck, collar, collarTag);

  // Head pivot (for sniffing, eating, looking at player!)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.21, 0.27);

  const skullGeo = new THREE.SphereGeometry(0.142, 14, 12);
  const dogHead = new THREE.Mesh(skullGeo, furMat);
  dogHead.position.set(0, 0.08, 0.05);
  dogHead.scale.set(1.0, 0.96, 1.05);

  // Rounded protruding muzzle + jaw + shiny nose
  const muzzleGeo = new THREE.CapsuleGeometry(0.062, 0.095, 6, 10);
  const dogSnout = new THREE.Mesh(muzzleGeo, furBellyMat);
  dogSnout.rotation.x = Math.PI / 2;
  dogSnout.position.set(0, 0.035, 0.18);

  const jawGeo = new THREE.SphereGeometry(0.052, 8, 8);
  const dogJaw = new THREE.Mesh(jawGeo, furBellyMat);
  dogJaw.position.set(0, 0.0, 0.16);
  dogJaw.scale.set(0.95, 0.55, 1.1);

  const noseGeo = new THREE.SphereGeometry(0.032, 8, 8);
  const dogNose = new THREE.Mesh(noseGeo, noseMat);
  dogNose.position.set(0, 0.058, 0.265);
  dogNose.scale.set(1.1, 0.85, 0.9);

  // Two clear glossy eyes (sclera + dark pupil)
  const eyeWhiteGeo = new THREE.SphereGeometry(0.027, 10, 8);
  const eyePupilGeo = new THREE.SphereGeometry(0.019, 8, 8);
  const eyeL = new THREE.Mesh(eyeWhiteGeo, scleraMat);
  eyeL.position.set(-0.066, 0.115, 0.155);
  const pupilL = new THREE.Mesh(eyePupilGeo, pupilMat);
  pupilL.position.set(-0.069, 0.116, 0.172);
  const eyeR = new THREE.Mesh(eyeWhiteGeo, scleraMat);
  eyeR.position.set(0.066, 0.115, 0.155);
  const pupilR = new THREE.Mesh(eyePupilGeo, pupilMat);
  pupilR.position.set(0.069, 0.116, 0.172);

  // Floppy rounded ears (dog mode)
  const earGeo = new THREE.CapsuleGeometry(0.036, 0.095, 5, 8);
  const earL = new THREE.Mesh(earGeo, furDarkMat);
  earL.position.set(-0.132, 0.09, 0.03);
  earL.rotation.set(0.18, 0, 0.34);
  const earR = new THREE.Mesh(earGeo, furDarkMat);
  earR.position.set(0.132, 0.09, 0.03);
  earR.rotation.set(0.18, 0, -0.34);

  // Bear rounded ears & Ushanka hat with Russian tricolor flag (visible in bear companion cheat!)
  const bearEarGeo = new THREE.SphereGeometry(0.052, 8, 8);
  const bearEarL = new THREE.Mesh(bearEarGeo, furDarkMat);
  bearEarL.position.set(-0.115, 0.21, 0.02);
  bearEarL.scale.set(1, 0.95, 0.58);
  bearEarL.visible = false;
  const bearEarR = new THREE.Mesh(bearEarGeo, furDarkMat);
  bearEarR.position.set(0.115, 0.21, 0.02);
  bearEarR.scale.set(1, 0.95, 0.58);
  bearEarR.visible = false;

  const ushankaGroup = new THREE.Group();
  ushankaGroup.position.set(0, 0.22, 0.035);
  ushankaGroup.visible = false;
  const ushankaFurMat = new THREE.MeshStandardMaterial({ color: 0x3b3d42, roughness: 0.94 });
  const ushankaCrownMat = new THREE.MeshStandardMaterial({ color: 0x22272e, roughness: 0.88 });
  const flagWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const flagBlueMat = new THREE.MeshBasicMaterial({ color: 0x0039a6 });
  const flagRedMat = new THREE.MeshBasicMaterial({ color: 0xd52b1e });
  const flagFrameMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.72, roughness: 0.28 });

  const uCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.155, 0.11, 12), ushankaCrownMat);
  uCrown.position.y = 0.04;
  const uVisor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.05), ushankaFurMat);
  uVisor.position.set(0, 0.03, 0.135);
  const uBackFlap = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.12, 0.04), ushankaFurMat);
  uBackFlap.position.set(0, 0.01, -0.135);
  const uFlapGeo = new THREE.BoxGeometry(0.055, 0.19, 0.13);
  const uFlapL = new THREE.Mesh(uFlapGeo, ushankaFurMat);
  uFlapL.position.set(-0.148, -0.02, 0);
  uFlapL.rotation.z = 0.14;
  const uFlapR = new THREE.Mesh(uFlapGeo, ushankaFurMat);
  uFlapR.position.set(0.148, -0.02, 0);
  uFlapR.rotation.z = -0.14;

  // Crisp Russian tricolor badge pinned on front fur visor
  const flagBadge = new THREE.Group();
  flagBadge.position.set(0, 0.045, 0.166);
  const fFrame = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.068, 0.01), flagFrameMat);
  const fStripGeo = new THREE.BoxGeometry(0.082, 0.018, 0.014);
  const fWhite = new THREE.Mesh(fStripGeo, flagWhiteMat);
  fWhite.position.set(0, 0.018, 0.004);
  const fBlue = new THREE.Mesh(fStripGeo, flagBlueMat);
  fBlue.position.set(0, 0, 0.004);
  const fRed = new THREE.Mesh(fStripGeo, flagRedMat);
  fRed.position.set(0, -0.018, 0.004);
  flagBadge.add(fFrame, fWhite, fBlue, fRed);
  ushankaGroup.add(uCrown, uVisor, uBackFlap, uFlapL, uFlapR, flagBadge);
  disposables.push(
    bearEarGeo,
    ushankaFurMat,
    ushankaCrownMat,
    flagWhiteMat,
    flagBlueMat,
    flagRedMat,
    flagFrameMat,
    uCrown.geometry,
    uVisor.geometry,
    uBackFlap.geometry,
    uFlapGeo,
    fFrame.geometry,
    fStripGeo,
  );

  headPivot.add(
    dogHead, dogSnout, dogJaw, dogNose,
    eyeL, pupilL, eyeR, pupilR,
    earL, earR,
    bearEarL, bearEarR, ushankaGroup,
  );
  dogBodyPivot.add(headPivot);

  // Smooth curved tail pivot
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.07, -0.29);
  const tailGeo = new THREE.CapsuleGeometry(0.028, 0.21, 5, 8);
  const dogTail = new THREE.Mesh(tailGeo, furDarkMat);
  dogTail.rotation.x = -0.82;
  dogTail.position.set(0, 0.08, -0.09);
  tailPivot.add(dogTail);
  dogBodyPivot.add(tailPivot);

  // Articulated 4 rounded legs + paws
  const legUpperGeo = new THREE.CapsuleGeometry(0.044, 0.18, 5, 8);
  const pawGeo = new THREE.SphereGeometry(0.046, 8, 8);
  const legPivots: THREE.Group[] = [];
  const legCoords: [number, number][] = [
    [-0.1, 0.2],
    [0.1, 0.2],
    [-0.1, -0.2],
    [0.1, -0.2],
  ];
  legCoords.forEach(([lx, lz]) => {
    const lp = new THREE.Group();
    lp.position.set(lx, 0.26, lz);
    const legMesh = new THREE.Mesh(legUpperGeo, furMat);
    legMesh.position.y = -0.12;
    const paw = new THREE.Mesh(pawGeo, furBellyMat);
    paw.position.set(0, -0.24, 0.02);
    paw.scale.set(1, 0.7, 1.25);
    lp.add(legMesh, paw);
    dogGroup.add(lp);
    legPivots.push(lp);
  });

  const dogHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.8, 0.95),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  dogHit.position.y = 0.38;
  dogHit.userData.interactive = {
    type: 'dog',
    label: 'Бездомная собака (погладить)',
  } as InteractiveTarget;
  clickables.push(dogHit);

  dogGroup.add(dogBodyPivot, dogHit);

  // Day 5 Spiderweb Cocoon & Anchor Strands around the Stray Dog
  const dogBodyWebGroup = new THREE.Group();
  dogBodyWebGroup.visible = false;
  const dogOuterWebGroup = new THREE.Group();
  dogOuterWebGroup.visible = false;
  const webShroudMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.92,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
  });
  const webSilkMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.82,
  });
  const webShroudGeo = new THREE.CapsuleGeometry(0.168, 0.35, 6, 12);
  const webShroud = new THREE.Mesh(webShroudGeo, webShroudMat);
  webShroud.rotation.x = Math.PI / 2;
  dogBodyWebGroup.add(webShroud);

  const webBandGeo = new THREE.TorusGeometry(0.172, 0.009, 5, 16);
  [
    [-0.18, 0.25, 0.12],
    [-0.08, -0.22, -0.08],
    [0.02, 0.18, 0.16],
    [0.12, -0.28, -0.1],
    [0.2, 0.32, 0.08],
  ].forEach(([wz, rx, rz]) => {
    const band = new THREE.Mesh(webBandGeo, webSilkMat);
    band.position.set(0, 0, wz);
    band.rotation.set(rx, 0, rz);
    dogBodyWebGroup.add(band);
  });

  const webHeadBandGeo = new THREE.TorusGeometry(0.148, 0.007, 5, 14);
  [
    [0, 0.28, 0.31, 0.35, 0.28],
    [0, 0.31, 0.36, -0.45, -0.32],
    [0, 0.25, 0.43, 0.65, 0.15],
  ].forEach(([wx, wy, wz, rx, ry]) => {
    const hBand = new THREE.Mesh(webHeadBandGeo, webSilkMat);
    hBand.position.set(wx, wy, wz);
    hBand.rotation.set(rx, ry, 0);
    dogBodyWebGroup.add(hBand);
  });

  const webStrandGeo = new THREE.CylinderGeometry(0.0038, 0.0038, 1, 4);
  const addWebStrand = (
    parent: THREE.Group,
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
  ) => {
    const len = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
    if (len < 0.005) return;
    const strand = new THREE.Mesh(webStrandGeo, webSilkMat);
    strand.scale.y = len;
    strand.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    strand.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(x2 - x1, y2 - y1, z2 - z1).normalize(),
    );
    parent.add(strand);
  };

  // Diagonal criss-cross threads across torso & snout
  addWebStrand(dogBodyWebGroup, -0.16, 0.12, -0.2, 0.16, -0.1, 0.18);
  addWebStrand(dogBodyWebGroup, 0.16, 0.12, -0.18, -0.16, -0.08, 0.2);
  addWebStrand(dogBodyWebGroup, -0.14, 0.32, 0.28, 0.14, 0.18, 0.44);
  addWebStrand(dogBodyWebGroup, 0.14, 0.34, 0.3, -0.12, 0.2, 0.45);

  // Outer anchor web strands anchoring the dog to the ground & around its paws
  const anchorPoints: [number, number, number, number, number, number][] = [
    [-0.14, 0.42, 0.18, -0.48, 0.02, 0.46],
    [0.14, 0.42, 0.18, 0.48, 0.02, 0.44],
    [-0.14, 0.38, -0.18, -0.5, 0.02, -0.45],
    [0.14, 0.38, -0.18, 0.5, 0.02, -0.42],
    [0, 0.58, 0.42, 0.28, 0.02, 0.68],
    [0, 0.56, 0.42, -0.28, 0.02, 0.66],
    [-0.1, 0.26, 0.2, 0.1, 0.04, 0.22],
    [0.1, 0.24, -0.2, -0.12, 0.05, -0.18],
    [-0.36, 0.16, -0.28, 0.36, 0.14, 0.28],
    [0.36, 0.16, -0.26, -0.34, 0.14, 0.32],
  ];
  anchorPoints.forEach(([x1, y1, z1, x2, y2, z2]) => {
    addWebStrand(dogOuterWebGroup, x1, y1, z1, x2, y2, z2);
  });

  const webFloorRingGeo = new THREE.TorusGeometry(0.38, 0.0045, 4, 18);
  const webFloorRing = new THREE.Mesh(webFloorRingGeo, webSilkMat);
  webFloorRing.rotation.x = Math.PI / 2;
  webFloorRing.position.set(0, 0.08, 0.02);
  dogOuterWebGroup.add(webFloorRing);

  dogBodyPivot.add(dogBodyWebGroup);
  dogGroup.add(dogOuterWebGroup);

  group.add(dogGroup);
  disposables.push(
    torsoGeo, chestGeo, neckGeo, collarGeo, tagGeo,
    skullGeo, muzzleGeo, jawGeo, noseGeo,
    eyeWhiteGeo, eyePupilGeo, earGeo, tailGeo,
    legUpperGeo, pawGeo, dogHit.geometry,
    dogHit.material as THREE.Material,
    webShroudMat, webSilkMat, webShroudGeo, webBandGeo, webHeadBandGeo, webStrandGeo, webFloorRingGeo,
  );

  const setBearMode = (enabled: boolean) => {
    earL.visible = !enabled;
    earR.visible = !enabled;
    collar.visible = !enabled;
    collarTag.visible = !enabled;
    bearEarL.visible = enabled;
    bearEarR.visible = enabled;
    ushankaGroup.visible = enabled;
    if (enabled) {
      furMat.color.setHex(0x5c361c);
      furBellyMat.color.setHex(0x8a5a38);
      furDarkMat.color.setHex(0x2d1a0d);
      dogGroup.scale.set(1.56, 1.5, 1.5);
      dogTorso.scale.set(1.24, 1.12, 1.24);
      tailPivot.scale.set(0.55, 0.35, 0.55);
      (dogHit.userData.interactive as InteractiveTarget).label = 'Медведь в шапке-ушанке (погладить)';
    } else {
      furMat.color.setHex(0xc48b4d);
      furBellyMat.color.setHex(0xe6c89c);
      furDarkMat.color.setHex(0x563920);
      dogGroup.scale.set(1, 1, 1);
      dogTorso.scale.set(1, 1, 1);
      tailPivot.scale.set(1, 1, 1);
      (dogHit.userData.interactive as InteractiveTarget).label = 'Бездомная собака (погладить)';
    }
  };

  // Interactive Yard Toy Ball for the Stray Dog! (-9.15, 0.12, 10.65)
  const ballGroup = new THREE.Group();
  ballGroup.position.set(-9.15, 0.12, 10.65);
  const ballMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.42 }),
  );
  const ballStripe = new THREE.Mesh(
    new THREE.TorusGeometry(0.118, 0.015, 6, 16),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 }),
  );
  const ballHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.46, 0.46),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  ballHit.userData.interactive = {
    type: 'dog_ball',
    label: 'Мячик для собаки (пнуть)',
  } as InteractiveTarget;
  clickables.push(ballHit);
  ballGroup.add(ballMesh, ballStripe, ballHit);
  group.add(ballGroup);
  disposables.push(
    ballMesh.geometry, ballMesh.material as THREE.Material,
    ballStripe.geometry, ballStripe.material as THREE.Material,
    ballHit.geometry, ballHit.material as THREE.Material,
  );
  let ballVx = 0;
  let ballVy = 0;
  let ballVz = 0;
  let dogBallChaseTimer = 0;

  // Lightweight Daytime Butterflies & Night Fireflies in the yard
  const butterflyGeo = new THREE.PlaneGeometry(0.08, 0.05);
  const butterflyColors = [0xfbbf24, 0xf472b6, 0x38bdf8, 0xfef08a];
  const butterflies: {
    grp: THREE.Group;
    wL: THREE.Mesh;
    wR: THREE.Mesh;
    cx: number;
    cz: number;
    phase: number;
  }[] = [];
  for (let i = 0; i < 6; i++) {
    const bMat = new THREE.MeshBasicMaterial({
      color: butterflyColors[i % butterflyColors.length],
      side: THREE.DoubleSide,
    });
    const bGrp = new THREE.Group();
    const wL = new THREE.Mesh(butterflyGeo, bMat);
    wL.position.x = -0.04;
    const wR = new THREE.Mesh(butterflyGeo, bMat);
    wR.position.x = 0.04;
    bGrp.add(wL, wR);
    const cx = -9.8 + (i % 3) * 1.9;
    const cz = 9.4 + Math.floor(i / 3) * 2.1;
    bGrp.position.set(cx, 0.85, cz);
    group.add(bGrp);
    disposables.push(bMat);
    butterflies.push({ grp: bGrp, wL, wR, cx, cz, phase: i * 1.45 });
  }
  disposables.push(butterflyGeo);

  const fireflyGeo = new THREE.OctahedronGeometry(0.028, 0);
  const fireflyMat = new THREE.MeshBasicMaterial({ color: 0xd9f99d });
  const fireflies: { mesh: THREE.Mesh; cx: number; cy: number; cz: number; phase: number }[] = [];
  for (let i = 0; i < 10; i++) {
    const fm = new THREE.Mesh(fireflyGeo, fireflyMat);
    const cx = -13.5 + (i % 5) * 2.4;
    const cz = 8.8 + Math.floor(i / 5) * 4.2;
    const cy = 0.65 + (i % 3) * 0.45;
    fm.position.set(cx, cy, cz);
    fm.visible = false;
    group.add(fm);
    fireflies.push({ mesh: fm, cx, cy, cz, phase: i * 0.9 });
  }
  disposables.push(fireflyGeo, fireflyMat);

  // Nighttime Shooting Star (1 lightweight Line streak across the starfield)
  const shootPositions = new Float32Array(6);
  const shootGeo = new THREE.BufferGeometry();
  shootGeo.setAttribute('position', new THREE.BufferAttribute(shootPositions, 3));
  const shootMat = new THREE.LineBasicMaterial({ color: 0xfef9c3, transparent: true, opacity: 0, fog: false });
  const shootLine = new THREE.Line(shootGeo, shootMat);
  shootLine.visible = false;
  shootLine.frustumCulled = false;
  group.add(shootLine);
  disposables.push(shootGeo, shootMat);
  let shootTimer = 6.0;
  let shootActive = false;
  let shootAge = 0;
  const shootStart = new THREE.Vector3();
  const shootVel = new THREE.Vector3();

  // ==========================================================
  // POSTMAN WITH WARNING LETTER, EERIE DOOR NOTE & BABAYKA ENTITY
  // ==========================================================
  // 1. Postman walking along safe SW yard lane -> porch (-7.35, 0.11, 9.12)
  const POSTMAN_WAIT_X = -7.35;
  const POSTMAN_WAIT_Z = 9.12;
  const POSTMAN_SPAWN_X = -14.8;
  const POSTMAN_SPAWN_Z = 18.6;
  const POSTMAN_EXIT_X = -16.2;
  const POSTMAN_EXIT_Z = 20.4;
  const postmanGroup = new THREE.Group();
  postmanGroup.position.set(POSTMAN_SPAWN_X, 0.06, POSTMAN_SPAWN_Z);
  postmanGroup.rotation.y = Math.PI; // facing cabin door (-Z)
  postmanGroup.visible = false;

  const postBagMat = new THREE.MeshStandardMaterial({ color: 0x452a16, roughness: 0.75 });
  const postLetterMat = new THREE.MeshStandardMaterial({
    color: 0xfefce8,
    roughness: 0.55,
    emissive: 0x422006,
    emissiveIntensity: 0.14,
  });
  disposables.push(postBagMat, postLetterMat);

  const postmanRig = createHumanoid(
    charLib,
    {
      role: 'postman',
      female: false,
      heightScale: 1.0,
      topColor: 0x1e3a8a,
      bottomColor: 0x1e293b,
      accentColor: 0x1e3a8a,
    },
    trackChar,
  );
  postmanGroup.add(postmanRig.root);

  const postBagGeo = new THREE.CapsuleGeometry(0.09, 0.18, 5, 8);
  const postBag = new THREE.Mesh(postBagGeo, postBagMat);
  postBag.userData.humanoidAccessory = true;
  postBag.scale.set(0.85, 1, 1.35);
  postBag.position.set(-0.22, -0.02, 0.02);
  postmanRig.torsoPivot.add(postBag);

  const postLetterGeo = new THREE.BoxGeometry(0.18, 0.016, 0.13);
  const postLetter = new THREE.Mesh(postLetterGeo, postLetterMat);
  postLetter.userData.humanoidAccessory = true;
  postLetter.position.set(0, -0.24, 0.1);
  postLetter.rotation.x = 0.25;
  postmanRig.forearmRPivot.add(postLetter);

  const postmanHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 1.85, 0.85),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  postmanHit.position.set(0, 0.95, 0.18);
  postmanHit.userData.interactive = {
    type: 'postman_letter',
    label: 'Забрать письмо у почтальона',
  } as InteractiveTarget;
  clickables.push(postmanHit);

  postmanGroup.add(postmanHit);
  group.add(postmanGroup);
  disposables.push(
    postBagGeo,
    postLetterGeo,
    postmanHit.geometry,
    postmanHit.material as THREE.Material,
  );

  // 2. Eerie Night Note on Concrete Porch (-7.35, 0.12, 8.62)
  const eerieNoteGroup = new THREE.Group();
  eerieNoteGroup.position.set(-7.35, 0.125, 8.62);
  eerieNoteGroup.visible = false;
  const notePaperGeo = new THREE.BoxGeometry(0.26, 0.01, 0.2);
  const notePaperMat = new THREE.MeshStandardMaterial({
    color: 0xf5f5f4,
    roughness: 0.7,
    emissive: 0x27272a,
    emissiveIntensity: 0.25,
  });
  const notePaper = new THREE.Mesh(notePaperGeo, notePaperMat);
  notePaper.rotation.y = 0.22;
  const noteInkGeo = new THREE.PlaneGeometry(0.2, 0.02);
  const noteInkMat = new THREE.MeshBasicMaterial({ color: 0x450a0a });
  const noteInk1 = new THREE.Mesh(noteInkGeo, noteInkMat);
  noteInk1.rotation.set(-Math.PI / 2, 0, 0.22);
  noteInk1.position.set(0, 0.008, -0.02);
  const noteInk2 = new THREE.Mesh(noteInkGeo, noteInkMat);
  noteInk2.rotation.set(-Math.PI / 2, 0, 0.18);
  noteInk2.position.set(0, 0.008, 0.03);
  const noteHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.45, 0.65),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  noteHit.position.y = 0.18;
  noteHit.userData.interactive = {
    type: 'eerie_note',
    label: 'Прочитать записку у двери',
  } as InteractiveTarget;
  clickables.push(noteHit);
  eerieNoteGroup.add(notePaper, noteInk1, noteInk2, noteHit);
  group.add(eerieNoteGroup);
  disposables.push(
    notePaperGeo, notePaperMat, noteInkGeo, noteInkMat,
    noteHit.geometry, noteHit.material as THREE.Material,
  );

  // 3. Babayka Screamer Entity lurking outside the door at night
  const babaykaGroup = new THREE.Group();
  babaykaGroup.position.set(-7.35, 0.11, 8.82);
  babaykaGroup.rotation.y = Math.PI;
  babaykaGroup.visible = false;

  const babaCloakMat = new THREE.MeshStandardMaterial({ color: 0x050507, roughness: 0.95 });
  const babaMaskMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.6 });
  const babaEyeMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e });
  const babaTeethMat = new THREE.MeshBasicMaterial({ color: 0xf4f4f5 });
  disposables.push(babaCloakMat, babaMaskMat, babaEyeMat, babaTeethMat);

  const babaBodyGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.42, 0.02),
      new THREE.Vector2(0.32, 0.55),
      new THREE.Vector2(0.24, 1.15),
      new THREE.Vector2(0.26, 1.44),
      new THREE.Vector2(0.14, 1.56),
      new THREE.Vector2(0.0, 1.58),
    ],
    14,
  );
  const babaBody = new THREE.Mesh(babaBodyGeo, babaCloakMat);

  const babaHeadPivot = new THREE.Group();
  babaHeadPivot.position.set(0, 1.62, 0.06);
  const babaSkullGeo = new THREE.SphereGeometry(0.18, 14, 12);
  const babaSkull = new THREE.Mesh(babaSkullGeo, babaMaskMat);
  babaSkull.scale.set(0.86, 1.28, 0.94);
  const babaEyeGeo = new THREE.SphereGeometry(0.032, 8, 8);
  const babaEyeL = new THREE.Mesh(babaEyeGeo, babaEyeMat);
  babaEyeL.position.set(-0.065, 0.04, 0.148);
  const babaEyeR = new THREE.Mesh(babaEyeGeo, babaEyeMat);
  babaEyeR.position.set(0.065, 0.04, 0.148);
  const babaMouthGeo = new THREE.CapsuleGeometry(0.038, 0.075, 4, 8);
  babaMouthGeo.rotateZ(Math.PI / 2);
  const babaMouth = new THREE.Mesh(babaMouthGeo, babaCloakMat);
  babaMouth.position.set(0, -0.07, 0.148);
  const babaTeethGeo = new THREE.ConeGeometry(0.012, 0.032, 5);
  const babaTeeth = new THREE.Group();
  for (let t = -2; t <= 2; t++) {
    const f = new THREE.Mesh(babaTeethGeo, babaTeethMat);
    f.rotation.x = Math.PI;
    f.position.set(t * 0.022, -0.045, 0.16);
    babaTeeth.add(f);
  }
  babaHeadPivot.add(babaSkull, babaEyeL, babaEyeR, babaMouth, babaTeeth);

  const babaArmGeo = new THREE.CapsuleGeometry(0.04, 0.64, 5, 8);
  const babaArmL = new THREE.Mesh(babaArmGeo, babaCloakMat);
  babaArmL.position.set(-0.28, 1.28, 0.28);
  babaArmL.rotation.x = -Math.PI / 2.2;
  const babaArmR = new THREE.Mesh(babaArmGeo, babaCloakMat);
  babaArmR.position.set(0.28, 1.28, 0.28);
  babaArmR.rotation.x = -Math.PI / 2.2;

  babaykaGroup.add(babaBody, babaHeadPivot, babaArmL, babaArmR);
  group.add(babaykaGroup);
  disposables.push(babaBodyGeo, babaSkullGeo, babaEyeGeo, babaMouthGeo, babaTeethGeo, babaArmGeo);

  let postmanMode: 'hidden' | 'arriving' | 'waiting' | 'leaving' = 'hidden';
  let babaykaMode: 'hidden' | 'lurking' | 'screaming' = 'hidden';

  // ==========================================================
  // OUTDOOR RAIN STREAKS (heavier 1550 drops, excluded from cabin interior!)
  // ==========================================================
  const dropCount = 1550;
  const rainPositions = new Float32Array(dropCount * 6);
  const dropSeeds: { x: number; y: number; z: number; spd: number }[] = [];

  const placeDropOutsideCabin = (seed: { x: number; y: number; z: number; spd: number }) => {
    let rx = -18 + Math.random() * 34;
    let rz = -14 + Math.random() * 30;
    // Exclude cabin roof/interior footprint: x in [-9.9, -4.4], z in [4.0, 8.6]
    if (rx >= -9.9 && rx <= -4.4 && rz >= 4.0 && rz <= 8.6) {
      rz = rz < 6.3 ? 3.5 - Math.random() * 4 : 9.0 + Math.random() * 4;
    }
    seed.x = rx;
    seed.z = rz;
    seed.y = Math.random() * 14;
    seed.spd = 14 + Math.random() * 6;
  };

  for (let i = 0; i < dropCount; i++) {
    const s = { x: 0, y: 0, z: 0, spd: 15 };
    placeDropOutsideCabin(s);
    dropSeeds.push(s);
  }

  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xb2cde6,
    transparent: true,
    opacity: 0.56,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.visible = false;
  rainLines.frustumCulled = false;
  group.add(rainLines);
  disposables.push(rainGeo, rainMat);

  const setDogKibbleLevel = (level: number) => {
    const clamped = Math.max(0, Math.min(1, level));
    if (clamped <= 0.015) {
      kibbleGroup.visible = false;
      return;
    }
    kibbleGroup.visible = true;
    const xzScale = 0.52 + 0.48 * clamped;
    const yScale = Math.max(0.06, 0.56 * clamped);
    kibbleMound.scale.set(xzScale, yScale, xzScale);
    kibbleMound.position.y = 0.025 + 0.015 * clamped;
    for (let i = 0; i < kibblePelletMeshes.length; i++) {
      const threshold = (i + 0.5) / kibblePelletMeshes.length;
      kibblePelletMeshes[i].visible = clamped >= threshold * 0.92;
      kibblePelletMeshes[i].position.y = 0.08 + 0.065 * clamped;
    }
  };

  const setDogFedVisual = (fed: boolean) => {
    setDogKibbleLevel(fed ? 1 : 0);
  };

  const setPostmanState = (state: 'hidden' | 'arriving' | 'waiting' | 'leaving') => {
    postmanMode = state;
    if (state === 'hidden') {
      postmanGroup.visible = false;
      postmanGroup.position.set(POSTMAN_SPAWN_X, 0.06, POSTMAN_SPAWN_Z);
      postmanGroup.rotation.y = Math.PI;
      postmanHit.visible = false;
      postLetter.visible = false;
    } else if (state === 'arriving') {
      postmanGroup.visible = true;
      postmanGroup.position.set(POSTMAN_SPAWN_X, 0.06, POSTMAN_SPAWN_Z);
      postmanHit.visible = false;
      postLetter.visible = true;
    } else if (state === 'waiting') {
      postmanGroup.visible = true;
      postmanGroup.position.set(POSTMAN_WAIT_X, 0.11, POSTMAN_WAIT_Z);
      postmanGroup.rotation.y = Math.PI;
      postmanHit.visible = true;
      postLetter.visible = true;
    } else {
      postmanGroup.visible = true;
      postmanHit.visible = false;
      postLetter.visible = false;
    }
  };

  const setEerieNoteVisible = (visible: boolean) => {
    eerieNoteGroup.visible = visible;
    noteHit.visible = visible;
  };

  const setBabaykaState = (state: 'hidden' | 'lurking' | 'screaming') => {
    babaykaMode = state;
    if (state === 'hidden') {
      babaykaGroup.visible = false;
      babaykaGroup.position.set(-7.35, 0.11, 8.82);
    } else if (state === 'lurking') {
      babaykaGroup.visible = true;
      babaykaGroup.position.set(-7.35, 0.11, 8.82);
    } else {
      babaykaGroup.visible = true;
      babaykaGroup.position.set(-7.35, 0.11, 8.46);
    }
  };

  const setYardGateOpen = (open: boolean) => {
    yardGateOpenTarget = open;
  };

  const setBanyaDoorOpen = (open: boolean) => {
    banyaDoorOpenTarget = open;
  };

  const updateGardenPlotsVisuals = (plots: GardenPlotState[]) => {
    for (let i = 0; i < gardenSoilMats.length && i < plots.length; i++) {
      const p = plots[i];
      gardenSoilMats[i].color.setHex(p.watered ? 0x2b1b10 : 0x5c3e28);
      const sprout = gardenSproutGroups[i];
      const ready = gardenReadyGroups[i];
      if (p.stage === 'empty') {
        if (sprout) sprout.visible = false;
        if (ready) ready.visible = false;
      } else if (p.stage === 'growing') {
        if (sprout) {
          sprout.visible = true;
          const sc = 0.35 + p.progress * 0.85;
          sprout.scale.set(sc, sc, sc);
        }
        if (ready) ready.visible = false;
      } else {
        if (sprout) sprout.visible = false;
        if (ready) ready.visible = true;
      }
    }
  };

  const setBbqCooking = (cooking: boolean) => {
    bbqCookingActive = cooking;
    if (bbqEmberMat) {
      bbqEmberMat.emissiveIntensity = cooking ? 1.55 : 0.3;
    }
    if (!cooking) {
      for (let i = 0; i < bbqSmokeMeshes.length; i++) {
        bbqSmokeMeshes[i].mesh.visible = false;
      }
    }
  };

  const setMushroomVisible = (index: number, visible: boolean) => {
    lastMushroomVisible[index] = visible;
    if (mushroomGroups[index]) mushroomGroups[index].visible = visible;
    if (mushroomHitBoxes[index]) mushroomHitBoxes[index].visible = visible;
  };

  const kickDogBall = (dirX: number, dirZ: number) => {
    const len = Math.hypot(dirX, dirZ) || 1;
    ballVx = (dirX / len) * 5.6;
    ballVz = (dirZ / len) * 5.6;
    ballVy = 2.85;
    dogBallChaseTimer = 6.5;
  };

  const lerpAngle = (current: number, target: number, t: number) => {
    let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return current + diff * t;
  };

  // ==========================================================
  // GORE CHUNK POOL (BIRDS + ZOMBIES) & 3D ZOMBIE INVASION
  // ==========================================================
  const goreChunkGeo = new THREE.DodecahedronGeometry(0.052, 0);
  const goreMatA = new THREE.MeshBasicMaterial({ color: 0xb91c1c });
  const goreMatB = new THREE.MeshBasicMaterial({ color: 0x7f1d1d });
  const goreChunks: {
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    groundY: number;
  }[] = [];
  for (let i = 0; i < 64; i++) {
    const m = new THREE.Mesh(goreChunkGeo, i % 2 === 0 ? goreMatA : goreMatB);
    m.visible = false;
    group.add(m);
    goreChunks.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, groundY: 0.04 });
  }
  disposables.push(goreChunkGeo, goreMatA, goreMatB);

  let goreCursor = 0;
  const spawnGoreBurst = (origin: THREE.Vector3, count: number, groundY = 0.04) => {
    for (let i = 0; i < count; i++) {
      const c = goreChunks[goreCursor];
      goreCursor = (goreCursor + 1) % goreChunks.length;
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.4 + Math.random() * 4.4;
      c.mesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.18,
        origin.y + (Math.random() - 0.5) * 0.16,
        origin.z + (Math.random() - 0.5) * 0.18,
      );
      c.vx = Math.cos(ang) * spd;
      c.vy = 1.6 + Math.random() * 3.8;
      c.vz = Math.sin(ang) * spd;
      c.life = 4.2 + Math.random() * 1.8;
      c.groundY = groundY;
      c.mesh.scale.setScalar(0.65 + Math.random() * 0.75);
      c.mesh.visible = true;
    }
  };

  const zBloodPoolGeo = new THREE.CircleGeometry(0.55, 14);
  zBloodPoolGeo.rotateX(-Math.PI / 2);
  const zBloodPoolMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.2, metalness: 0.08 });
  disposables.push(zBloodPoolGeo, zBloodPoolMat);

  const zombieSpawnAnchors: [number, number][] = [
    [-46, -40],
    [-36, -42],
    [34, -40],
    [46, -42],
    [-46, 38],
    [-34, 42],
    [34, 38],
    [46, 40],
  ];

  const stationZombies: {
    mesh: THREE.Group;
    rig: HumanoidRig;
    bloodPool: THREE.Mesh;
    variant: number;
    hp: number;
    speed: number;
    phase: number;
    state: 'walking' | 'headless' | 'dead';
    stateTimer: number;
    knockTimer: number;
  }[] = [];

  const zombieCoatCols = [0x374151, 0x3f4a3c, 0x4b3832];
  for (let i = 0; i < 14; i++) {
    const v = i % 3;
    const wrapper = new THREE.Group();
    const rig = createHumanoid(
      charLib,
      {
        role: 'zombie',
        female: i % 5 === 2,
        heightScale: 1.0 + (i % 3) * 0.025,
        topColor: zombieCoatCols[v],
        bottomColor: 0x1e293b,
        skinColor: v % 2 === 0 ? 0x7f9b76 : 0x6c8767,
        seed: i + 1,
      },
      trackChar,
    );
    const bloodPool = new THREE.Mesh(zBloodPoolGeo, zBloodPoolMat);
    bloodPool.position.y = 0.02;
    bloodPool.visible = false;
    wrapper.add(rig.root, bloodPool);

    const [ax, az] = zombieSpawnAnchors[i % zombieSpawnAnchors.length];
    wrapper.position.set(ax + (Math.random() - 0.5) * 6, 0.01, az + (Math.random() - 0.5) * 6);
    wrapper.visible = false;
    group.add(wrapper);
    stationZombies.push({
      mesh: wrapper,
      rig,
      bloodPool,
      variant: v,
      hp: 3,
      speed: 1.2 + (i % 4) * 0.14,
      phase: i * 1.13,
      state: 'walking',
      stateTimer: 0,
      knockTimer: i * 0.4,
    });
  }

  let zombieInvasionActive = false;
  let zombieMoanCooldown = 1.5;

  const respawnStationZombie = (z: (typeof stationZombies)[number], idx: number) => {
    const [ax, az] = zombieSpawnAnchors[(idx + Math.floor(Math.random() * 4)) % zombieSpawnAnchors.length];
    z.mesh.position.set(ax + (Math.random() - 0.5) * 7, 0.01, az + (Math.random() - 0.5) * 7);
    z.hp = 3;
    z.state = 'walking';
    z.stateTimer = 0;
    z.rig.setHeadless(false);
    z.rig.setCollapsed(false);
    z.bloodPool.visible = false;
    z.mesh.scale.set(1, 1, 1);
    z.mesh.visible = zombieInvasionActive;
  };

  const setZombieInvasion = (enabled: boolean) => {
    zombieInvasionActive = enabled;
    zombieMoanCooldown = 0.8;
    for (let i = 0; i < stationZombies.length; i++) {
      const z = stationZombies[i];
      if (enabled) {
        respawnStationZombie(z, i);
      } else {
        z.mesh.visible = false;
      }
    }
  };

  const _shotClosest = new THREE.Vector3();
  const _shotTarget = new THREE.Vector3();

  const shootWireBird = (ray: THREE.Ray): { hit: boolean; hitPos?: THREE.Vector3 } => {
    let bestIdx = -1;
    let bestRayDist = Infinity;
    for (let i = 0; i < wireBirds.length; i++) {
      const b = wireBirds[i];
      if (!b.alive || !b.grp.visible) continue;
      _shotTarget.set(b.bx, b.by + 0.03, -2.55);
      const distSq = ray.distanceSqToPoint(_shotTarget);
      if (distSq <= 0.34 * 0.34) {
        const originDist = ray.origin.distanceTo(_shotTarget);
        if (originDist < bestRayDist) {
          bestRayDist = originDist;
          bestIdx = i;
        }
      }
    }
    if (bestIdx === -1) return { hit: false };
    const hitBird = wireBirds[bestIdx];
    hitBird.alive = false;
    hitBird.respawnTimer = 48;
    hitBird.grp.visible = false;
    const hitPos = new THREE.Vector3(hitBird.bx, hitBird.by + 0.04, -2.55);
    spawnGoreBurst(hitPos, 20, 0.04);
    return { hit: true, hitPos };
  };

  const shootZombie = (ray: THREE.Ray, oneShotKill: boolean): ZombieShotResult => {
    if (!zombieInvasionActive) return { hit: false, killed: false, headshot: false };
    let bestIdx = -1;
    let bestT = Infinity;
    let bestHitY = 0;
    for (let i = 0; i < stationZombies.length; i++) {
      const z = stationZombies[i];
      if (!z.mesh.visible || z.state !== 'walking') continue;
      // Approximate ray-cylinder intersection at zombie center
      _shotTarget.set(z.mesh.position.x, z.mesh.position.y + 0.9, z.mesh.position.z);
      ray.closestPointToPoint(_shotTarget, _shotClosest);
      const t = ray.origin.distanceTo(_shotClosest);
      if (t > 95) continue;
      const dx = _shotClosest.x - z.mesh.position.x;
      const dz = _shotClosest.z - z.mesh.position.z;
      const horiz = Math.hypot(dx, dz);
      const relY = _shotClosest.y - z.mesh.position.y;
      if (horiz <= 0.48 && relY >= -0.05 && relY <= 1.85 && t < bestT) {
        bestT = t;
        bestIdx = i;
        bestHitY = relY;
      }
    }
    if (bestIdx === -1) return { hit: false, killed: false, headshot: false };

    const z = stationZombies[bestIdx];
    const headshot = bestHitY >= 1.24;
    const hitPos = new THREE.Vector3(
      z.mesh.position.x,
      z.mesh.position.y + THREE.MathUtils.clamp(bestHitY, 0.25, 1.55),
      z.mesh.position.z,
    );

    if (headshot || oneShotKill) {
      z.hp = 0;
      z.state = 'headless';
      z.stateTimer = 0.45;
      z.rig.setHeadless(true);
      spawnGoreBurst(new THREE.Vector3(z.mesh.position.x, 1.52, z.mesh.position.z), 18, 0.04);
      return { hit: true, killed: true, headshot, hitPos };
    }

    z.hp -= 1;
    spawnGoreBurst(hitPos, 8, 0.04);
    z.mesh.position.x += ray.direction.x * 0.26;
    z.mesh.position.z += ray.direction.z * 0.26;
    if (z.hp <= 0) {
      z.state = 'dead';
      z.stateTimer = 6.5;
      z.rig.setCollapsed(true);
      z.bloodPool.visible = true;
      spawnGoreBurst(hitPos, 14, 0.04);
      return { hit: true, killed: true, headshot: false, hitPos };
    }
    return { hit: true, killed: false, headshot: false, hitPos };
  };

  // =====================================================================
  // AUGUST DAILY EVENTS (Days 2..5)
  // =====================================================================
  let activeAugustDay = 1;

  // --- AUG 2: Drunk VDV Guy past crosswalk in Zone B + Watermelons ---
  const aug2Group = new THREE.Group();
  aug2Group.visible = false;
  group.add(aug2Group);

  const watermelonTex = createWatermelonTexture();
  const bottleGlassMat = trackChar(new THREE.MeshStandardMaterial({
    color: 0x14532d,
    roughness: 0.18,
    metalness: 0.1,
  }));
  const bottleLabelMat = trackChar(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.55 }));
  const melonMat = trackChar(new THREE.MeshStandardMaterial({ map: watermelonTex, roughness: 0.45 }));
  const melonStemMat = trackChar(new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.85 }));
  disposables.push(
    watermelonTex,
  );

  // Drunk VDV man lying beyond the crosswalk, now using the same skinned
  // character rig as the rest of the crowd rather than a capsule mannequin.
  const vdvGroup = new THREE.Group();
  vdvGroup.position.set(6.2, 0.04, 12.2);
  vdvGroup.rotation.y = -0.58;
  const vdvRig = createHumanoid(charLib, {
    role: 'vacationer',
    female: false,
    modelKeyOverride: 'vdvMale',
    heightScale: 1.02,
    seed: 202,
  }, trackChar);
  animateHumanoid(vdvRig, 'supine', 0);
  vdvGroup.add(vdvRig.root);

  const bottleBodyGeo = trackChar(new THREE.CylinderGeometry(0.046, 0.048, 0.22, 10));
  const bottleNeckGeo = trackChar(new THREE.CylinderGeometry(0.017, 0.034, 0.11, 10));
  const bottleLabelGeo = trackChar(new THREE.CylinderGeometry(0.048, 0.048, 0.08, 10));
  const bottleGroup = new THREE.Group();
  bottleGroup.position.set(0.3, 0.33, -0.14);
  bottleGroup.rotation.set(0.45, 0, -0.65);
  const bBody = new THREE.Mesh(bottleBodyGeo, bottleGlassMat);
  const bNeck = new THREE.Mesh(bottleNeckGeo, bottleGlassMat);
  bNeck.position.y = 0.16;
  const bLab = new THREE.Mesh(bottleLabelGeo, bottleLabelMat);
  bottleGroup.add(bBody, bNeck, bLab);
  vdvGroup.add(bottleGroup);
  aug2Group.add(vdvGroup);

  // Scattered 3D Watermelons around the map
  const melonGeo = new THREE.SphereGeometry(0.22, 14, 12);
  const melonStemGeo = new THREE.CylinderGeometry(0.012, 0.018, 0.06, 6);
  disposables.push(melonGeo, melonStemGeo);
  const melonCoords: [number, number, number, number][] = [
    [5.45, 0.2, 11.45, 1.0],
    [7.05, 0.2, 12.9, 1.12],
    [4.65, 0.2, 6.4, 0.95],
    [-4.45, 0.2, 11.7, 1.05],
    [-10.1, 0.2, 13.7, 1.0],
    [-5.2, 0.2, -6.2, 1.08],
    [8.1, 0.2, -7.4, 0.96],
  ];
  melonCoords.forEach(([mx, my, mz, sc], idx) => {
    const mg = new THREE.Group();
    mg.position.set(mx, my, mz);
    mg.rotation.set((idx % 3) * 0.18, idx * 1.1, (idx % 2) * 0.2);
    mg.scale.setScalar(sc);
    const fruit = new THREE.Mesh(melonGeo, melonMat);
    fruit.scale.set(1.0, 0.92, 1.16);
    const stem = new THREE.Mesh(melonStemGeo, melonStemMat);
    stem.position.set(0, 0.04, 0.25);
    stem.rotation.x = Math.PI / 2 - 0.35;
    mg.add(fruit, stem);
    aug2Group.add(mg);
  });

  // --- AUG 3: Pennywise the Clown with Red Balloon in Zone V (visible from cabin North window!) ---
  const PW_BASE_X = -6.15;
  const PW_BASE_Z = -7.35;
  const aug3Group = new THREE.Group();
  aug3Group.visible = false;
  aug3Group.position.set(PW_BASE_X, 0, PW_BASE_Z);
  group.add(aug3Group);

  const pwSuitMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.72 });
  const pwCollarMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 });
  const pwRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const pwSkinMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.65 });
  const pwHairMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.88 });
  const pwEyeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const pwPupilMat = new THREE.MeshBasicMaterial({ color: 0x09090b });
  const pwMawMat = new THREE.MeshBasicMaterial({ color: 0x1a0305 });
  const pwToothMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  const pwBalloonMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.16,
    metalness: 0.08,
  });
  const pwStringMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  disposables.push(
    pwSuitMat,
    pwCollarMat,
    pwRedMat,
    pwSkinMat,
    pwHairMat,
    pwEyeMat,
    pwPupilMat,
    pwMawMat,
    pwToothMat,
    pwBalloonMat,
    pwStringMat,
  );

  const pwLegGeo = new THREE.CylinderGeometry(0.085, 0.07, 0.84, 10);
  const pwShoeGeo = new THREE.BoxGeometry(0.16, 0.11, 0.32);
  const pwTorsoGeo = new THREE.CylinderGeometry(0.21, 0.19, 0.68, 12);
  const pwPeplumGeo = new THREE.ConeGeometry(0.28, 0.24, 14, 1, true);
  const pwCollarGeo = new THREE.TorusGeometry(0.19, 0.065, 8, 16);
  const pwHeadGeo = new THREE.SphereGeometry(0.18, 14, 12);
  const pwHairGeo = new THREE.DodecahedronGeometry(0.11, 0);
  const pwNoseGeo = new THREE.SphereGeometry(0.044, 10, 8);
  const pwEyeGeo = new THREE.SphereGeometry(0.025, 8, 8);
  const pwPupilGeo = new THREE.SphereGeometry(0.011, 6, 6);
  const pwSmileGeo = new THREE.BoxGeometry(0.15, 0.022, 0.03);
  const pwMawGeo = new THREE.SphereGeometry(0.082, 10, 8);
  const pwToothGeo = new THREE.ConeGeometry(0.012, 0.032, 5);
  const pwPomGeo = new THREE.SphereGeometry(0.04, 8, 8);
  const pwShoulderGeo = new THREE.SphereGeometry(0.105, 10, 8);
  const pwUpperArmGeo = new THREE.CylinderGeometry(0.066, 0.054, 0.32, 8);
  const pwForearmGeo = new THREE.CylinderGeometry(0.052, 0.042, 0.3, 8);
  const pwCuffGeo = new THREE.TorusGeometry(0.046, 0.018, 6, 10);
  const pwHandGeo = new THREE.SphereGeometry(0.058, 8, 8);
  const pwBalloonGeo = new THREE.SphereGeometry(0.24, 14, 12);
  const pwStringGeo = new THREE.CylinderGeometry(0.004, 0.004, 1.32, 4);

  [-0.14, 0.14].forEach((lx) => {
    const leg = new THREE.Mesh(pwLegGeo, pwSuitMat);
    leg.position.set(lx, 0.44, 0);
    const shoe = new THREE.Mesh(pwShoeGeo, pwRedMat);
    shoe.position.set(lx, 0.055, 0.08);
    aug3Group.add(leg, shoe);
  });

  const pwTorso = new THREE.Mesh(pwTorsoGeo, pwSuitMat);
  pwTorso.position.y = 1.18;
  const pwPeplum = new THREE.Mesh(pwPeplumGeo, pwCollarMat);
  pwPeplum.position.y = 0.88;
  const pwCollar = new THREE.Mesh(pwCollarGeo, pwCollarMat);
  pwCollar.rotation.x = Math.PI / 2;
  pwCollar.position.y = 1.54;
  aug3Group.add(pwTorso, pwPeplum, pwCollar);

  [1.06, 1.22, 1.38].forEach((py) => {
    const pom = new THREE.Mesh(pwPomGeo, pwRedMat);
    pom.position.set(0, py, 0.21);
    aug3Group.add(pom);
  });

  // Properly joined left & right shoulder -> upper arm -> elbow -> forearm -> white gloved hand
  const buildPwArm = (side: -1 | 1) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(side * 0.19, 1.44, 0);
    const puff = new THREE.Mesh(pwShoulderGeo, pwSuitMat);
    const upperArm = new THREE.Mesh(pwUpperArmGeo, pwSuitMat);
    upperArm.position.y = -0.16;
    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.31, 0);
    const forearm = new THREE.Mesh(pwForearmGeo, pwSuitMat);
    forearm.position.y = -0.15;
    const cuff = new THREE.Mesh(pwCuffGeo, pwCollarMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.27;
    const hand = new THREE.Mesh(pwHandGeo, pwCollarMat);
    hand.position.y = -0.32;
    elbowPivot.add(forearm, cuff, hand);
    shoulderPivot.add(puff, upperArm, elbowPivot);
    return { shoulderPivot, elbowPivot, hand };
  };

  const pwArmLeft = buildPwArm(-1);
  pwArmLeft.shoulderPivot.rotation.set(-0.08, 0, -0.16);
  pwArmLeft.elbowPivot.rotation.set(-0.22, 0, 0);

  const pwArmRight = buildPwArm(1);
  pwArmRight.shoulderPivot.rotation.set(-0.68, 0, 0.2);
  pwArmRight.elbowPivot.rotation.set(-0.42, 0, 0);
  aug3Group.add(pwArmLeft.shoulderPivot, pwArmRight.shoulderPivot);

  const pwBalloonPivot = new THREE.Group();
  pwBalloonPivot.position.set(0, -0.32, 0);
  const pwString = new THREE.Mesh(pwStringGeo, pwStringMat);
  pwString.position.y = 0.66;
  const pwBalloon = new THREE.Mesh(pwBalloonGeo, pwBalloonMat);
  pwBalloon.scale.set(0.94, 1.16, 0.94);
  pwBalloon.position.y = 1.44;
  pwBalloonPivot.add(pwString, pwBalloon);
  pwArmRight.hand.add(pwBalloonPivot);

  const pwHeadPivot = new THREE.Group();
  pwHeadPivot.position.set(0, 1.73, 0);
  const pwHead = new THREE.Mesh(pwHeadGeo, pwSkinMat);
  pwHead.scale.set(0.95, 1.12, 0.98);
  const pwNose = new THREE.Mesh(pwNoseGeo, pwRedMat);
  pwNose.position.set(0, -0.01, 0.185);
  const pwSmile = new THREE.Mesh(pwSmileGeo, pwRedMat);
  pwSmile.position.set(0, -0.085, 0.155);
  const pwScreamerMaw = new THREE.Group();
  pwScreamerMaw.visible = false;
  const pwMawMesh = new THREE.Mesh(pwMawGeo, pwMawMat);
  pwMawMesh.scale.set(1.05, 1.45, 0.85);
  pwMawMesh.position.set(0, -0.092, 0.152);
  pwScreamerMaw.add(pwMawMesh);
  for (let ti = -3; ti <= 3; ti++) {
    const upperTooth = new THREE.Mesh(pwToothGeo, pwToothMat);
    upperTooth.rotation.x = Math.PI;
    upperTooth.position.set(ti * 0.018, -0.042, 0.195);
    const lowerTooth = new THREE.Mesh(pwToothGeo, pwToothMat);
    lowerTooth.position.set(ti * 0.018, -0.145, 0.195);
    pwScreamerMaw.add(upperTooth, lowerTooth);
  }
  pwHeadPivot.add(pwHead, pwNose, pwSmile, pwScreamerMaw);

  [-0.065, 0.065].forEach((ex) => {
    const eye = new THREE.Mesh(pwEyeGeo, pwEyeMat);
    eye.position.set(ex, 0.045, 0.155);
    const pup = new THREE.Mesh(pwPupilGeo, pwPupilMat);
    pup.position.set(ex, 0.045, 0.175);
    const paint = new THREE.Mesh(pwSmileGeo, pwRedMat);
    paint.rotation.z = Math.PI / 2;
    paint.scale.set(1.15, 0.7, 0.8);
    paint.position.set(ex, -0.01, 0.162);
    pwHeadPivot.add(eye, pup, paint);
  });

  [
    [-0.17, 0.06, -0.02],
    [-0.14, 0.16, -0.01],
    [0.17, 0.06, -0.02],
    [0.14, 0.16, -0.01],
    [0, 0.19, -0.06],
  ].forEach(([hx, hy, hz]) => {
    const hair = new THREE.Mesh(pwHairGeo, pwHairMat);
    hair.position.set(hx, hy, hz);
    pwHeadPivot.add(hair);
  });
  aug3Group.add(pwHeadPivot);

  let pwScreamerTimer = 0;
  let pwScreamerCooldown = 0;

  // Jagged branching sky lightning bolt for August 3 thunderstorm
  const LIGHTNING_VERTS = 16; // 8 segments * 2 vertices
  const lightningPositions = new Float32Array(LIGHTNING_VERTS * 3);
  const lightningGeo = new THREE.BufferGeometry();
  lightningGeo.setAttribute('position', new THREE.BufferAttribute(lightningPositions, 3));
  const lightningMat = new THREE.LineBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.95,
  });
  const aug3LightningBolt = new THREE.LineSegments(lightningGeo, lightningMat);
  aug3LightningBolt.visible = false;
  aug3LightningBolt.frustumCulled = false;
  group.add(aug3LightningBolt);
  let lightningTimer = 0;

  const triggerLightning = () => {
    const baseX = (Math.random() - 0.5) * 64;
    const baseZ = -24 - Math.random() * 28;
    let cx = baseX;
    let cz = baseZ;
    let cy = 44;
    const arr = lightningGeo.getAttribute('position').array as Float32Array;
    for (let s = 0; s < 6; s++) {
      const ny = cy - (6.4 + Math.random() * 1.4);
      const nx = cx + (Math.random() - 0.5) * 4.8;
      const nz = cz + (Math.random() - 0.5) * 2.4;
      const base = s * 6;
      arr[base] = cx;
      arr[base + 1] = cy;
      arr[base + 2] = cz;
      arr[base + 3] = nx;
      arr[base + 4] = ny;
      arr[base + 5] = nz;
      if (s === 2) {
        const b1 = 6 * 6;
        arr[b1] = nx;
        arr[b1 + 1] = ny;
        arr[b1 + 2] = nz;
        arr[b1 + 3] = nx + (Math.random() > 0.5 ? 4.5 : -4.5);
        arr[b1 + 4] = ny - 7.5;
        arr[b1 + 5] = nz + (Math.random() - 0.5) * 2;
      } else if (s === 4) {
        const b2 = 7 * 6;
        arr[b2] = nx;
        arr[b2 + 1] = ny;
        arr[b2 + 2] = nz;
        arr[b2 + 3] = nx + (Math.random() > 0.5 ? -3.8 : 3.8);
        arr[b2 + 4] = ny - 6.2;
        arr[b2 + 5] = nz + (Math.random() - 0.5) * 2;
      }
      cx = nx;
      cy = ny;
      cz = nz;
    }
    lightningGeo.getAttribute('position').needsUpdate = true;
    lightningTimer = 0.28;
    aug3LightningBolt.visible = true;
  };

  disposables.push(
    pwLegGeo,
    pwShoeGeo,
    pwTorsoGeo,
    pwPeplumGeo,
    pwCollarGeo,
    pwHeadGeo,
    pwHairGeo,
    pwNoseGeo,
    pwEyeGeo,
    pwPupilGeo,
    pwSmileGeo,
    pwMawGeo,
    pwToothGeo,
    pwPomGeo,
    pwShoulderGeo,
    pwUpperArmGeo,
    pwForearmGeo,
    pwCuffGeo,
    pwHandGeo,
    pwBalloonGeo,
    pwStringGeo,
    lightningGeo,
    lightningMat,
  );

  // --- AUG 4: Outdoor Mosquito Swarms (InstancedMesh, strictly outside cabin!) ---
  const MOSQUITO_COUNT = 240;
  const mosBodyGeo = new THREE.BoxGeometry(0.016, 0.016, 0.072);
  const mosBodyMat = new THREE.MeshBasicMaterial({ color: 0x18181b });
  const mosWingGeo = new THREE.PlaneGeometry(0.088, 0.028);
  const mosWingMat = new THREE.MeshBasicMaterial({
    color: 0xd4d4d8,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const aug4MosquitoMesh = new THREE.InstancedMesh(mosBodyGeo, mosBodyMat, MOSQUITO_COUNT);
  const aug4WingMesh = new THREE.InstancedMesh(mosWingGeo, mosWingMat, MOSQUITO_COUNT);
  aug4MosquitoMesh.visible = false;
  aug4WingMesh.visible = false;
  aug4MosquitoMesh.frustumCulled = false;
  aug4WingMesh.frustumCulled = false;
  group.add(aug4MosquitoMesh, aug4WingMesh);
  disposables.push(mosBodyGeo, mosBodyMat, mosWingGeo, mosWingMat);

  const mosquitoAnchors: [number, number, number][] = [
    [-7.35, 1.45, 10.1],
    [-9.5, 1.55, 11.4],
    [-5.3, 1.5, 11.8],
    [-11.4, 1.45, 13.0],
    [-1.8, 1.45, 10.5],
    [5.6, 1.55, 10.6],
    [5.8, 1.45, 5.8],
    [-3.4, 1.5, -5.4],
    [-7.0, 1.55, -6.6],
    [7.4, 1.55, -6.5],
    [-13.8, 1.45, 5.8],
    [11.2, 1.5, 14.2],
    [10.2, 1.6, -12.0],
    [-15.0, 1.5, -10.5],
  ];
  const mosquitoSeeds = Array.from({ length: MOSQUITO_COUNT }, (_, i) => {
    const anchor = mosquitoAnchors[i % mosquitoAnchors.length];
    return {
      ax: anchor[0],
      ay: anchor[1],
      az: anchor[2],
      rx: 0.55 + Math.random() * 1.45,
      ry: 0.25 + Math.random() * 0.65,
      rz: 0.55 + Math.random() * 1.45,
      spd: 2.2 + Math.random() * 3.1,
      ph: Math.random() * Math.PI * 2,
    };
  });
  const _mosDummy = new THREE.Object3D();

  // --- AUG 5: Outdoor Creepy Spiders (thin thread legs + large abdomen) + 1 Giant Spider in Zone G ---
  const aug5Group = new THREE.Group();
  aug5Group.visible = false;
  group.add(aug5Group);

  const spiderBodyMat = new THREE.MeshStandardMaterial({ color: 0x0f0f12, roughness: 0.42, metalness: 0.15 });
  const spiderMarkMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.4 });
  const spiderEyeMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  // Head & torso scaled 3x smaller while preserving full long thread-like leg span!
  const spiderAbdGeo = new THREE.SphereGeometry(0.093, 12, 10);
  const spiderHeadGeo = new THREE.SphereGeometry(0.043, 10, 8);
  const spiderMarkGeo = new THREE.BoxGeometry(0.027, 0.01, 0.048);
  const spiderEyeGeo = new THREE.SphereGeometry(0.0075, 6, 6);
  const spiderFangGeo = new THREE.ConeGeometry(0.006, 0.028, 6);
  const spiderFemurGeo = new THREE.CylinderGeometry(0.0075, 0.0075, 0.44, 5);
  const spiderTibiaGeo = new THREE.CylinderGeometry(0.006, 0.0045, 0.66, 5);
  disposables.push(
    spiderBodyMat,
    spiderMarkMat,
    spiderEyeMat,
    spiderAbdGeo,
    spiderHeadGeo,
    spiderMarkGeo,
    spiderEyeGeo,
    spiderFangGeo,
    spiderFemurGeo,
    spiderTibiaGeo,
  );

  interface SpiderAnimSlot {
    root: THREE.Group;
    legs: THREE.Group[];
    baseX: number;
    baseZ: number;
    patrolR: number;
    speed: number;
    phase: number;
    isGiant: boolean;
  }

  const aug5Spiders: SpiderAnimSlot[] = [];

  const createCreepySpider = (scale: number, isGiant: boolean) => {
    const root = new THREE.Group();
    root.scale.setScalar(scale);

    // Compact bulbous abdomen (3x smaller)
    const abd = new THREE.Mesh(spiderAbdGeo, spiderBodyMat);
    abd.scale.set(1.06, 0.94, 1.34);
    abd.position.set(0, 0.29, -0.105);
    const mark = new THREE.Mesh(spiderMarkGeo, spiderMarkMat);
    mark.position.set(0, 0.372, -0.105);

    // Compact cephalothorax + red eye cluster + fangs (3x smaller)
    const head = new THREE.Mesh(spiderHeadGeo, spiderBodyMat);
    head.position.set(0, 0.275, 0.04);
    root.add(abd, mark, head);

    [
      [-0.015, 0.288, 0.077],
      [0.015, 0.288, 0.077],
      [-0.023, 0.278, 0.07],
      [0.023, 0.278, 0.07],
      [-0.007, 0.295, 0.08],
      [0.007, 0.295, 0.08],
    ].forEach(([ex, ey, ez]) => {
      const eye = new THREE.Mesh(spiderEyeGeo, spiderEyeMat);
      eye.position.set(ex, ey, ez);
      root.add(eye);
    });

    [-0.012, 0.012].forEach((fx) => {
      const fang = new THREE.Mesh(spiderFangGeo, spiderBodyMat);
      fang.rotation.x = Math.PI - 0.35;
      fang.position.set(fx, 0.252, 0.075);
      root.add(fang);
    });

    // 8 super thin thread-like multi-segment legs keeping full long reach
    const legPivots: THREE.Group[] = [];
    const yawAngles = [-0.88, -0.32, 0.28, 0.84];
    for (const side of [-1, 1]) {
      yawAngles.forEach((yawBase, li) => {
        const legPivot = new THREE.Group();
        legPivot.position.set(side * 0.032, 0.275, 0.045 - li * 0.018);
        legPivot.rotation.y = side === 1 ? -yawBase : Math.PI + yawBase;

        // Upward/outward femur
        const femur = new THREE.Mesh(spiderFemurGeo, spiderBodyMat);
        femur.rotation.z = -0.82;
        femur.position.set(0.16, 0.14, 0);

        // Long downward thread-like tibia touching y = 0
        const tibia = new THREE.Mesh(spiderTibiaGeo, spiderBodyMat);
        tibia.rotation.z = 0.24;
        tibia.position.set(0.41, -0.02, 0);

        legPivot.add(femur, tibia);
        root.add(legPivot);
        legPivots.push(legPivot);
      });
    }

    if (isGiant) {
      root.rotation.y = -2.45;
    }
    return { root, legPivots };
  };

  // 9 medium creepy spiders scattered outdoors (never inside cabin)
  const smallSpiderSpots: [number, number, number][] = [
    [-10.9, 12.1, 0.95],
    [-5.5, 13.6, 1.05],
    [-13.6, 9.2, 0.9],
    [5.6, 8.2, 1.0],
    [7.9, 14.5, 1.08],
    [4.9, 18.2, 0.92],
    [-6.6, -6.9, 1.05],
    [-12.2, -9.1, 0.95],
    [-4.8, -13.4, 1.0],
  ];
  smallSpiderSpots.forEach(([sx, sz, sc], idx) => {
    const { root, legPivots } = createCreepySpider(sc, false);
    root.position.set(sx, 0, sz);
    aug5Group.add(root);
    aug5Spiders.push({
      root,
      legs: legPivots,
      baseX: sx,
      baseZ: sz,
      patrolR: 0.75 + (idx % 3) * 0.35,
      speed: 0.75 + (idx % 4) * 0.22,
      phase: idx * 1.4,
      isGiant: false,
    });
  });

  // 1 GIANT spider towering in Zone G (x > 0, z < 0)
  const giantSpider = createCreepySpider(4.6, true);
  giantSpider.root.position.set(10.5, 0, -13.5);
  aug5Group.add(giantSpider.root);
  aug5Spiders.push({
    root: giantSpider.root,
    legs: giantSpider.legPivots,
    baseX: 10.5,
    baseZ: -13.5,
    patrolR: 0.9,
    speed: 0.32,
    phase: 0.4,
    isGiant: true,
  });

  // --- AUG 6: Village Day Fireworks at 21:00 -> Exploding Huts + Smoke Plumes ---
  const aug6Group = new THREE.Group();
  group.add(aug6Group);

  const aug6ClusterCenters: [number, number][] = [
    [-43, -46],
    [43, -44],
    [-41, 43],
    [40, 40],
  ];

  const AUG6_SPARK_COUNT = 160;
  const fwSparkGeo = new THREE.SphereGeometry(0.38, 7, 6);
  const fwSparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const aug6SparksMesh = new THREE.InstancedMesh(fwSparkGeo, fwSparkMat, AUG6_SPARK_COUNT);
  aug6SparksMesh.visible = false;
  aug6SparksMesh.frustumCulled = false;
  aug6Group.add(aug6SparksMesh);
  const _fwDummy = new THREE.Object3D();
  const _fwCol = new THREE.Color();
  const fwPalette = [0xf43f5e, 0xfacc15, 0x38bdf8, 0x4ade80, 0xc084fc, 0xfb923c];
  const fwSparkDirs = Array.from({ length: AUG6_SPARK_COUNT }, (_, i) => {
    const phi = Math.acos(1 - (2 * ((i % 40) + 0.5)) / 40);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    return {
      dx: Math.sin(phi) * Math.cos(theta),
      dy: Math.cos(phi),
      dz: Math.sin(phi) * Math.sin(theta),
      cluster: Math.floor(i / 40) % 4,
      phaseOff: (Math.floor(i / 40) % 4) * 0.42,
      colHex: fwPalette[(Math.floor(i / 40) + i) % fwPalette.length],
    };
  });
  for (let i = 0; i < AUG6_SPARK_COUNT; i++) {
    aug6SparksMesh.setColorAt(i, _fwCol.setHex(fwSparkDirs[i].colHex));
  }
  if (aug6SparksMesh.instanceColor) aug6SparksMesh.instanceColor.needsUpdate = true;

  const fireballGeo = new THREE.SphereGeometry(1, 14, 10);
  const fireballMat = new THREE.MeshBasicMaterial({
    color: 0xff6b1a,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const fireballCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const aug6Fireballs: { outer: THREE.Mesh; inner: THREE.Mesh }[] = aug6ClusterCenters.map(([cx, cz]) => {
    const outer = new THREE.Mesh(fireballGeo, fireballMat);
    outer.position.set(cx, 3.2, cz);
    outer.visible = false;
    const inner = new THREE.Mesh(fireballGeo, fireballCoreMat);
    inner.position.set(cx, 3.2, cz);
    inner.visible = false;
    aug6Group.add(outer, inner);
    return { outer, inner };
  });

  const villageSmokeGeo = new THREE.SphereGeometry(1.45, 9, 8);
  const villageSmokeMat = new THREE.MeshBasicMaterial({
    color: 0x18181b,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const aug6SmokePuffs: { mesh: THREE.Mesh; cx: number; cz: number; phase: number; sway: number }[] = [];
  aug6ClusterCenters.forEach(([cx, cz], cIdx) => {
    for (let k = 0; k < 6; k++) {
      const puff = new THREE.Mesh(villageSmokeGeo, villageSmokeMat);
      puff.visible = false;
      aug6Group.add(puff);
      aug6SmokePuffs.push({
        mesh: puff,
        cx: cx + ((k % 3) - 1) * 3.4,
        cz: cz + (k > 2 ? 1.8 : -1.8),
        phase: (k / 6 + cIdx * 0.17) % 1,
        sway: k * 1.3 + cIdx,
      });
    }
  });
  disposables.push(fwSparkGeo, fwSparkMat, fireballGeo, fireballMat, fireballCoreMat, villageSmokeGeo, villageSmokeMat);

  let aug6Phase: 'idle' | 'firing' | 'exploded' = 'idle';
  let aug6FireworkTime = 0;
  let aug6FireworkSalvoIndex = -1;
  let aug6ExplosionFlash = 0;

  const setVillageHutsRuined = (ruined: boolean) => {
    villageHutNodes.forEach(({ intactGroup, ruinedGroup }) => {
      intactGroup.visible = !ruined;
      ruinedGroup.visible = ruined;
    });
  };

  const startAug6Fireworks = () => {
    if (aug6Phase !== 'idle') return;
    aug6Phase = 'firing';
    aug6FireworkTime = 0;
    aug6FireworkSalvoIndex = -1;
    aug6ExplosionFlash = 0;
  };

  const resetAug6VillageState = () => {
    aug6Phase = 'idle';
    aug6FireworkTime = 0;
    aug6FireworkSalvoIndex = -1;
    aug6ExplosionFlash = 0;
    aug6SparksMesh.visible = false;
    aug6Fireballs.forEach(({ outer, inner }) => {
      outer.visible = false;
      inner.visible = false;
    });
    aug6SmokePuffs.forEach((p) => {
      p.mesh.visible = false;
    });
    setVillageHutsRuined(false);
  };

  const isAug6Exploded = () => aug6Phase === 'exploded';

  // --- AUG 7: Detailed 2D Gypsy Migration + "украден" note above dog bowl ---
  const aug7Group = new THREE.Group();
  aug7Group.visible = false;
  group.add(aug7Group);

  const stolenNoteTex = createStolenNoteTexture(maxAnisotropy);
  const stolenNoteMat = new THREE.MeshBasicMaterial({ map: stolenNoteTex });
  const stolenNoteGeo = new THREE.PlaneGeometry(0.56, 0.38);
  const stolenNoteMesh = new THREE.Mesh(stolenNoteGeo, stolenNoteMat);
  stolenNoteMesh.position.set(-8.6, 1.14, 8.426);
  stolenNoteMesh.rotation.z = -0.05;
  aug7Group.add(stolenNoteMesh);
  disposables.push(stolenNoteTex, stolenNoteMat, stolenNoteGeo);

  const gypsySkirtCols = [0x881337, 0x581c87, 0x0f766e, 0x92400e];
  const gypsyShawlCols = [0xd97706, 0xdc2626, 0x7e22ce, 0xca8a04];

  interface GypsyNpcSlot {
    root: THREE.Group;
    rig: HumanoidRig;
    alive: boolean;
    pesterer: boolean;
    speed: number;
    phase: number;
    homeX: number;
    homeZ: number;
    wpX: number;
    wpZ: number;
    wpTimer: number;
  }

  const aug7Npcs: GypsyNpcSlot[] = [];
  const gypsySpawns: [number, number, boolean][] = [
    [-12.2, 12.6, true],
    [-4.8, 13.8, true],
    [5.8, 10.8, true],
    [-15.4, 7.8, true],
    [6.6, -6.2, true],
    [-19.5, 11.5, false],
    [12.4, 14.5, false],
    [16.2, -11.5, false],
    [-16.8, -8.8, false],
    [-8.5, -13.5, false],
    [4.8, 22.0, false],
    [-11.5, 19.5, false],
  ];
  gypsySpawns.forEach(([gx, gz, pester], idx) => {
    const rig = createHumanoid(
      charLib,
      {
        role: 'gypsy',
        female: idx % 2 === 0,
        heightScale: 0.96 + (idx % 3) * 0.025,
        topColor: gypsySkirtCols[idx % gypsySkirtCols.length],
        bottomColor: gypsySkirtCols[(idx + 2) % gypsySkirtCols.length],
        accentColor: gypsyShawlCols[(idx + 1) % gypsyShawlCols.length],
        hasSack: idx % 3 === 0,
        seed: idx + 10,
      },
      trackChar,
    );
    const root = rig.root;
    root.position.set(gx, 0.01, gz);
    aug7Group.add(root);
    aug7Npcs.push({
      root,
      rig,
      alive: true,
      pesterer: pester,
      speed: pester ? 2.55 + (idx % 3) * 0.22 : 1.55 + (idx % 3) * 0.2,
      phase: idx * 1.17,
      homeX: gx,
      homeZ: gz,
      wpX: gx,
      wpZ: gz,
      wpTimer: 0,
    });
  });

  // --- AUG 8: Dog Returns + Runaway Geese Stampede ---
  const aug8Group = new THREE.Group();
  aug8Group.visible = false;
  group.add(aug8Group);

  const gooseWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
  const gooseGreyMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.76 });
  const gooseOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
  const gooseEyeMat = new THREE.MeshBasicMaterial({ color: 0x09090b });
  const gooseBodyGeo = new THREE.SphereGeometry(0.24, 12, 10);
  const gooseNeckGeo = new THREE.CapsuleGeometry(0.058, 0.34, 5, 8);
  const gooseHeadGeo = new THREE.SphereGeometry(0.095, 10, 8);
  const gooseBillGeo = new THREE.ConeGeometry(0.052, 0.16, 8);
  const gooseWingGeo = new THREE.SphereGeometry(0.15, 8, 6);
  gooseWingGeo.scale(0.32, 0.95, 1.35);
  const gooseFootGeo = new THREE.SphereGeometry(0.065, 8, 6);
  gooseFootGeo.scale(0.85, 0.26, 1.25);
  const gooseLegGeo = new THREE.CapsuleGeometry(0.02, 0.19, 4, 6);
  const gooseEyeGeo = new THREE.SphereGeometry(0.018, 6, 6);
  disposables.push(
    gooseWhiteMat,
    gooseGreyMat,
    gooseOrangeMat,
    gooseEyeMat,
    gooseBodyGeo,
    gooseNeckGeo,
    gooseHeadGeo,
    gooseBillGeo,
    gooseWingGeo,
    gooseFootGeo,
    gooseLegGeo,
    gooseEyeGeo,
  );

  interface GooseSlot {
    root: THREE.Group;
    alive: boolean;
    wingL: THREE.Group;
    wingR: THREE.Group;
    legL: THREE.Group;
    legR: THREE.Group;
    neck: THREE.Group;
    homeX: number;
    homeZ: number;
    wpX: number;
    wpZ: number;
    wpTimer: number;
    speed: number;
    phase: number;
  }
  const aug8Geese: GooseSlot[] = [];
  // All geese spawn outside the cabin & privatized yard fence
  const gooseSpawns: [number, number][] = [
    [-17.6, 12.0],
    [-17.2, 15.6],
    [-18.8, 7.8],
    [5.8, 11.2],
    [7.4, 8.6],
    [8.6, -7.8],
    [-6.8, -6.5],
    [-11.5, -8.5],
    [5.2, -12.4],
    [-9.2, 18.4],
    [10.2, 13.8],
    [-16.8, 4.4],
  ];
  gooseSpawns.forEach(([gx, gz], idx) => {
    const gRoot = new THREE.Group();
    gRoot.position.set(gx, 0.01, gz);
    const bodyMat = idx % 3 === 1 ? gooseGreyMat : gooseWhiteMat;

    const body = new THREE.Mesh(gooseBodyGeo, bodyMat);
    body.position.set(0, 0.34, 0);
    body.scale.set(0.85, 0.78, 1.38);
    gRoot.add(body);

    const tail = new THREE.Mesh(gooseBillGeo, bodyMat);
    tail.position.set(0, 0.42, -0.34);
    tail.rotation.x = -Math.PI * 0.42;
    gRoot.add(tail);

    const neck = new THREE.Group();
    neck.position.set(0, 0.42, 0.22);
    const neckMesh = new THREE.Mesh(gooseNeckGeo, bodyMat);
    neckMesh.position.set(0, 0.2, 0.04);
    neckMesh.rotation.x = 0.22;
    const head = new THREE.Mesh(gooseHeadGeo, bodyMat);
    head.position.set(0, 0.43, 0.11);
    const bill = new THREE.Mesh(gooseBillGeo, gooseOrangeMat);
    bill.rotation.x = Math.PI * 0.5;
    bill.position.set(0, 0.42, 0.23);
    const eyeL = new THREE.Mesh(gooseEyeGeo, gooseEyeMat);
    eyeL.position.set(-0.068, 0.45, 0.14);
    const eyeR = new THREE.Mesh(gooseEyeGeo, gooseEyeMat);
    eyeR.position.set(0.068, 0.45, 0.14);
    neck.add(neckMesh, head, bill, eyeL, eyeR);
    gRoot.add(neck);

    const buildWing = (sx: number) => {
      const piv = new THREE.Group();
      piv.position.set(sx * 0.18, 0.4, 0);
      const wm = new THREE.Mesh(gooseWingGeo, bodyMat);
      wm.position.set(sx * 0.08, -0.04, -0.02);
      wm.rotation.z = -sx * 0.35;
      piv.add(wm);
      gRoot.add(piv);
      return piv;
    };
    const wingL = buildWing(-1);
    const wingR = buildWing(1);

    const buildLeg = (sx: number) => {
      const piv = new THREE.Group();
      piv.position.set(sx * 0.09, 0.22, 0);
      const lm = new THREE.Mesh(gooseLegGeo, gooseOrangeMat);
      lm.position.y = -0.1;
      const ft = new THREE.Mesh(gooseFootGeo, gooseOrangeMat);
      ft.position.set(0, -0.2, 0.04);
      piv.add(lm, ft);
      gRoot.add(piv);
      return piv;
    };
    const legL = buildLeg(-1);
    const legR = buildLeg(1);

    aug8Group.add(gRoot);
    aug8Geese.push({
      root: gRoot,
      alive: true,
      wingL,
      wingR,
      legL,
      legR,
      neck,
      homeX: gx,
      homeZ: gz,
      wpX: gx,
      wpZ: gz,
      wpTimer: 0,
      speed: 1.9 + (idx % 4) * 0.3,
      phase: idx * 0.91,
    });
  });
  let aug8HonkTimer = 1.6;

  // --- AUG 9: Village Fair in East-North Meadow (Stalls + Seeds/Veggies + Hunched 3D Babkas, NO red eyes/smile) ---
  const aug9Group = new THREE.Group();
  aug9Group.visible = false;
  group.add(aug9Group);

  const babkaCoatCols = [0x242220, 0x2e2522, 0x212529];
  const babkaScarfCols = [0x171514, 0x381d20, 0x282d33];

  const fairWoodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.88 });
  const fairDarkWoodMat = new THREE.MeshStandardMaterial({ color: 0x452813, roughness: 0.92 });
  const fairBurlapMat = new THREE.MeshStandardMaterial({ color: 0xb69567, roughness: 0.95 });
  const fairSeedsMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.82 });
  const fairRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.72 });
  const fairGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72 });
  const fairAmberMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 });
  const fairTomatoMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.42 });
  const fairCarrotMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
  const fairCabbageMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.62 });
  const fairSignTexSeeds = createFairSignTexture('СЕМЕЧКИ', 'ЖАРЕНЫЕ · СТАКАН 50₽', '#7f1d1d', '#facc15', maxAnisotropy);
  const fairSignTexVeg = createFairSignTexture('СВЕЖИЕ ОВОЩИ', 'СВОЙ ОГОРОД', '#14532d', '#fde047', maxAnisotropy);
  const fairSignTexFair = createFairSignTexture('ЯРМАРКА', 'СЕМЕЧКИ И ОВОЩИ', '#78350f', '#fbbf24', maxAnisotropy);
  const fairSignMatSeeds = new THREE.MeshBasicMaterial({ map: fairSignTexSeeds });
  const fairSignMatVeg = new THREE.MeshBasicMaterial({ map: fairSignTexVeg });
  const fairSignMatFair = new THREE.MeshBasicMaterial({ map: fairSignTexFair });

  const stallCounterGeo = new THREE.BoxGeometry(2.6, 0.95, 1.05);
  const stallPostGeo = new THREE.BoxGeometry(0.11, 2.3, 0.11);
  const stallAwningGeo = new THREE.BoxGeometry(2.9, 0.1, 1.55);
  const stallSignGeo = new THREE.BoxGeometry(2.3, 0.52, 0.08);
  const sackGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.54, 10);
  const seedPileGeo = new THREE.SphereGeometry(0.26, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const crateGeo = new THREE.BoxGeometry(0.68, 0.24, 0.5);
  const vegSphereGeo = new THREE.SphereGeometry(0.11, 8, 6);
  const vegCarrotGeo = new THREE.ConeGeometry(0.05, 0.22, 6);
  disposables.push(
    fairWoodMat,
    fairDarkWoodMat,
    fairBurlapMat,
    fairSeedsMat,
    fairRedMat,
    fairGreenMat,
    fairAmberMat,
    fairTomatoMat,
    fairCarrotMat,
    fairCabbageMat,
    fairSignTexSeeds,
    fairSignTexVeg,
    fairSignTexFair,
    fairSignMatSeeds,
    fairSignMatVeg,
    fairSignMatFair,
    stallCounterGeo,
    stallPostGeo,
    stallAwningGeo,
    stallSignGeo,
    sackGeo,
    seedPileGeo,
    crateGeo,
    vegSphereGeo,
    vegCarrotGeo,
  );

  const fairStallSpecs: { x: number; z: number; rotY: number; kind: 'seeds' | 'veg' | 'both' }[] = [
    { x: 7.5, z: -9.5, rotY: -0.75, kind: 'seeds' },
    { x: 11.2, z: -12.5, rotY: -1.35, kind: 'veg' },
    { x: 7.8, z: -15.5, rotY: -0.25, kind: 'both' },
  ];
  fairStallSpecs.forEach(({ x, z, rotY, kind }) => {
    const st = new THREE.Group();
    st.position.set(x, 0, z);
    st.rotation.y = rotY;

    const counter = new THREE.Mesh(stallCounterGeo, fairWoodMat);
    counter.position.set(0, 0.475, 0);
    st.add(counter);

    [
      [-1.22, -0.45],
      [1.22, -0.45],
      [-1.22, 0.45],
      [1.22, 0.45],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(stallPostGeo, fairDarkWoodMat);
      post.position.set(px, 1.15, pz);
      st.add(post);
    });

    const awningMat = kind === 'seeds' ? fairRedMat : kind === 'veg' ? fairGreenMat : fairAmberMat;
    const awning = new THREE.Mesh(stallAwningGeo, awningMat);
    awning.position.set(0, 2.28, 0.05);
    awning.rotation.x = 0.14;
    st.add(awning);

    const signFaceMat =
      kind === 'seeds' ? fairSignMatSeeds : kind === 'veg' ? fairSignMatVeg : fairSignMatFair;
    const banner = new THREE.Mesh(stallSignGeo, [
      fairDarkWoodMat,
      fairDarkWoodMat,
      fairDarkWoodMat,
      fairDarkWoodMat,
      signFaceMat,
      signFaceMat,
    ]);
    banner.position.set(0, 2.02, 0.56);
    st.add(banner);

    if (kind === 'seeds' || kind === 'both') {
      [-0.78, -0.08].forEach((sx, sIdx) => {
        const sack = new THREE.Mesh(sackGeo, fairBurlapMat);
        sack.position.set(sx, 0.27, 0.85);
        const topSeeds = new THREE.Mesh(seedPileGeo, fairSeedsMat);
        topSeeds.position.set(sx, 0.52, 0.85);
        st.add(sack, topSeeds);

        const deskSack = new THREE.Mesh(sackGeo, fairBurlapMat);
        deskSack.scale.set(0.68, 0.62, 0.68);
        deskSack.position.set(sx + sIdx * 0.1, 1.1, 0.08);
        const deskSeeds = new THREE.Mesh(seedPileGeo, fairSeedsMat);
        deskSeeds.scale.setScalar(0.68);
        deskSeeds.position.set(sx + sIdx * 0.1, 1.25, 0.08);
        st.add(deskSack, deskSeeds);
      });
    }

    if (kind === 'veg' || kind === 'both') {
      const c1 = new THREE.Mesh(crateGeo, fairDarkWoodMat);
      c1.position.set(0.62, 1.07, 0.05);
      st.add(c1);
      [
        [0.45, 1.2, -0.05, fairTomatoMat, vegSphereGeo],
        [0.64, 1.2, 0.08, fairCabbageMat, vegSphereGeo],
        [0.8, 1.2, -0.04, fairTomatoMat, vegSphereGeo],
      ].forEach(([vx, vy, vz, vMat, vGeo]) => {
        const vMesh = new THREE.Mesh(vGeo as THREE.BufferGeometry, vMat as THREE.Material);
        vMesh.position.set(vx as number, vy as number, vz as number);
        st.add(vMesh);
      });

      const groundCrate = new THREE.Mesh(crateGeo, fairDarkWoodMat);
      groundCrate.position.set(0.68, 0.12, 0.86);
      st.add(groundCrate);
      for (let k = -1; k <= 1; k++) {
        const vegGeo: THREE.BufferGeometry = k === 0 ? vegSphereGeo : vegCarrotGeo;
        const cab = new THREE.Mesh(vegGeo, k === 0 ? fairCabbageMat : fairCarrotMat);
        cab.position.set(0.68 + k * 0.18, 0.26, 0.86);
        st.add(cab);
      }
    }

    aug9Group.add(st);
  });

  const aug9Babkas: {
    mesh: THREE.Group;
    rig: HumanoidRig;
    alive: boolean;
    baseX: number;
    baseZ: number;
    phase: number;
  }[] = [];
  const babkaCoords: [number, number][] = [
    [6.1, -8.4],
    [8.8, -8.1],
    [5.8, -11.2],
    [9.4, -11.4],
    [12.7, -10.8],
    [10.4, -14.3],
    [6.0, -14.8],
    [9.6, -16.8],
    [12.9, -15.6],
    [5.4, -16.9],
  ];
  babkaCoords.forEach(([bx, bz], idx) => {
    const rig = createHumanoid(
      charLib,
      {
        role: 'babka',
        female: true,
        heightScale: 0.9 + (idx % 2) * 0.025,
        topColor: babkaCoatCols[idx % babkaCoatCols.length],
        accentColor: babkaScarfCols[idx % babkaScarfCols.length],
        hasCane: true,
        hasSeedsCone: idx % 2 === 0,
        seed: idx + 20,
      },
      trackChar,
    );
    const bm = rig.root;
    bm.position.set(bx, 0.01, bz);
    aug9Group.add(bm);
    aug9Babkas.push({ mesh: bm, rig, alive: true, baseX: bx, baseZ: bz, phase: idx * 1.37 });
  });
  let aug9GruntTimer = 2.0;

  // --- AUG 10: Walkable Neutral Christian 3D Church in North-West Meadow ("Большой христианский праздник") ---
  const CHURCH_X = -13.5;
  const CHURCH_Z = -15.5;
  const aug10Group = new THREE.Group();
  aug10Group.visible = false;
  group.add(aug10Group);

  const churchRoot = new THREE.Group();
  churchRoot.position.set(CHURCH_X, 0, CHURCH_Z);
  aug10Group.add(churchRoot);

  const chStoneMat = new THREE.MeshStandardMaterial({ color: 0xe7e2d4, roughness: 0.86 });
  const chInnerWallMat = new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.88 });
  const chFloorMat = new THREE.MeshStandardMaterial({ color: 0x9c8f7b, roughness: 0.78 });
  const chRoofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.74 });
  const chWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b3f1d, roughness: 0.8 });
  const chLinenMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.82 });
  const chGoldMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.78, roughness: 0.25 });
  const chWaxMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 });
  const chFlameMat = new THREE.MeshBasicMaterial({ color: 0xffb703 });
  const chStainedTex = createStainedGlassTexture(maxAnisotropy);
  const chStainedMat = new THREE.MeshBasicMaterial({ map: chStainedTex });
  const chFrescoTex0 = createChurchFrescoTexture(0, maxAnisotropy);
  const chFrescoTex1 = createChurchFrescoTexture(1, maxAnisotropy);
  const chFrescoMat0 = new THREE.MeshBasicMaterial({ map: chFrescoTex0 });
  const chFrescoMat1 = new THREE.MeshBasicMaterial({ map: chFrescoTex1 });

  disposables.push(
    chStoneMat,
    chInnerWallMat,
    chFloorMat,
    chRoofMat,
    chWoodMat,
    chLinenMat,
    chGoldMat,
    chWaxMat,
    chFlameMat,
    chStainedTex,
    chStainedMat,
    chFrescoTex0,
    chFrescoTex1,
    chFrescoMat0,
    chFrescoMat1,
  );

  // Foundation plinth & entry step at South doorway (local z = +5.3 -> world z = -10.2)
  const chPlinth = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.16, 11.0), chFloorMat);
  chPlinth.position.set(0, 0.08, 0);
  const chStep = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 0.85), chFloorMat);
  chStep.position.set(0, 0.04, 5.7);
  churchRoot.add(chPlinth, chStep);
  disposables.push(chPlinth.geometry, chStep.geometry);

  // Exterior & interior solid walls leaving South double entrance [-1.3, +1.3] wide open
  const chWallParts: [number, number, number, number, number, number][] = [
    [0, 2.2, -5.2, 8.4, 4.4, 0.28], // North altar wall
    [-4.1, 2.2, 0, 0.28, 4.4, 10.6], // West wall
    [4.1, 2.2, 0, 0.28, 4.4, 10.6], // East wall
    [-2.75, 2.2, 5.2, 2.9, 4.4, 0.28], // South wall West wing
    [2.75, 2.2, 5.2, 2.9, 4.4, 0.28], // South wall East wing
    [0, 3.65, 5.2, 2.6, 1.5, 0.28], // Header lintel above doorway (y = 2.9..4.4)
  ];
  chWallParts.forEach(([wx, wy, wz, sw, sh, sd]) => {
    const wGeo = new THREE.BoxGeometry(sw, sh, sd);
    const wMesh = new THREE.Mesh(wGeo, chStoneMat);
    wMesh.position.set(wx, wy, wz);
    churchRoot.add(wMesh);
    disposables.push(wGeo);
  });

  // Interior plaster liner on North/West/East walls for warm sanctuary look
  const chInnerN = new THREE.Mesh(new THREE.PlaneGeometry(7.9, 4.1), chInnerWallMat);
  chInnerN.position.set(0, 2.2, -5.04);
  const chInnerW = new THREE.Mesh(new THREE.PlaneGeometry(10.1, 4.1), chInnerWallMat);
  chInnerW.rotation.y = Math.PI / 2;
  chInnerW.position.set(-3.94, 2.2, 0);
  const chInnerE = new THREE.Mesh(new THREE.PlaneGeometry(10.1, 4.1), chInnerWallMat);
  chInnerE.rotation.y = -Math.PI / 2;
  chInnerE.position.set(3.94, 2.2, 0);
  churchRoot.add(chInnerN, chInnerW, chInnerE);
  disposables.push(chInnerN.geometry, chInnerW.geometry, chInnerE.geometry);

  // Pitched nave roof & upright triangular stone gables + front bell tower & simple Latin Christian cross
  const roofSlopeAngle = Math.atan2(2.15, 4.24);
  const chRoofL = new THREE.Mesh(new THREE.BoxGeometry(5.45, 0.22, 11.4), chRoofMat);
  chRoofL.position.set(-2.38, 5.46, 0);
  chRoofL.rotation.z = roofSlopeAngle;
  const chRoofR = new THREE.Mesh(new THREE.BoxGeometry(5.45, 0.22, 11.4), chRoofMat);
  chRoofR.position.set(2.38, 5.46, 0);
  chRoofR.rotation.z = -roofSlopeAngle;
  const chRidgeCap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 11.44), chRoofMat);
  chRidgeCap.position.set(0, 6.69, 0);

  const gableShape = new THREE.Shape();
  gableShape.moveTo(-4.24, 0);
  gableShape.lineTo(4.24, 0);
  gableShape.lineTo(0, 2.15);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.28, bevelEnabled: false });
  gableGeo.translate(0, 4.4, -0.14);

  const chGableF = new THREE.Mesh(gableGeo, chStoneMat);
  chGableF.position.set(0, 0, 5.2);
  const chGableB = new THREE.Mesh(gableGeo, chStoneMat);
  chGableB.position.set(0, 0, -5.2);

  // Bell tower rising cleanly above South nave behind front gable
  const bellBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.2, 2.2), chStoneMat);
  bellBase.position.set(0, 6.45, 3.85);
  const bellSpire = new THREE.Mesh(new THREE.ConeGeometry(1.65, 2.8, 4), chRoofMat);
  bellSpire.rotation.y = Math.PI / 4;
  bellSpire.position.set(0, 9.45, 3.85);
  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.65, 10), chGoldMat);
  bell.position.set(0, 7.45, 3.85);
  // Simple golden Christian cross atop spire
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.14), chGoldMat);
  crossV.position.set(0, 11.45, 3.85);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, 0.14), chGoldMat);
  crossH.position.set(0, 11.72, 3.85);
  churchRoot.add(chRoofL, chRoofR, chRidgeCap, chGableF, chGableB, bellBase, bellSpire, bell, crossV, crossH);
  disposables.push(
    chRoofL.geometry,
    chRoofR.geometry,
    chRidgeCap.geometry,
    gableGeo,
    bellBase.geometry,
    bellSpire.geometry,
    bell.geometry,
    crossV.geometry,
    crossH.geometry,
  );

  // Stained glass windows along East & West walls + facade rose/cross medallion
  const sgWinGeo = new THREE.PlaneGeometry(1.15, 2.15);
  [-2.6, 0.4, 3.0].forEach((wz) => {
    const wOut = new THREE.Mesh(sgWinGeo, chStainedMat);
    wOut.rotation.y = -Math.PI / 2;
    wOut.position.set(-4.26, 2.35, wz);
    const wIn = new THREE.Mesh(sgWinGeo, chStainedMat);
    wIn.rotation.y = Math.PI / 2;
    wIn.position.set(-3.92, 2.35, wz);

    const eOut = new THREE.Mesh(sgWinGeo, chStainedMat);
    eOut.rotation.y = Math.PI / 2;
    eOut.position.set(4.26, 2.35, wz);
    const eIn = new THREE.Mesh(sgWinGeo, chStainedMat);
    eIn.rotation.y = -Math.PI / 2;
    eIn.position.set(3.92, 2.35, wz);
    churchRoot.add(wOut, wIn, eOut, eIn);
  });
  const facadeMedallion = new THREE.Mesh(new THREE.CircleGeometry(0.62, 16), chStainedMat);
  facadeMedallion.position.set(0, 5.2, 5.36);
  churchRoot.add(facadeMedallion);
  disposables.push(sgWinGeo, facadeMedallion.geometry);

  // Interior Murals / Frescoes (North altar + West & East sanctuary sides)
  const frescoGeo = new THREE.PlaneGeometry(3.2, 2.25);
  const fCenter = new THREE.Mesh(frescoGeo, chFrescoMat0);
  fCenter.position.set(0, 2.75, -5.01);
  const fLeft = new THREE.Mesh(frescoGeo, chFrescoMat1);
  fLeft.rotation.y = Math.PI / 2;
  fLeft.position.set(-3.91, 2.55, -3.7);
  const fRight = new THREE.Mesh(frescoGeo, chFrescoMat0);
  fRight.rotation.y = -Math.PI / 2;
  fRight.position.set(3.91, 2.55, -3.7);
  churchRoot.add(fCenter, fLeft, fRight);
  disposables.push(frescoGeo);

  // Altar + white altar cloth + brass Christian cross + Bible
  const altarTable = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.96, 1.05), chWoodMat);
  altarTable.position.set(0, 0.64, -3.8);
  const altarCloth = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.14, 1.1), chLinenMat);
  altarCloth.position.set(0, 1.08, -3.8);
  const bible = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.36), chLinenMat);
  bible.position.set(0.45, 1.18, -3.75);
  const altarCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.08), chGoldMat);
  altarCrossV.position.set(0, 1.5, -3.95);
  const altarCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.08), chGoldMat);
  altarCrossH.position.set(0, 1.66, -3.95);
  churchRoot.add(altarTable, altarCloth, bible, altarCrossV, altarCrossH);
  disposables.push(altarTable.geometry, altarCloth.geometry, bible.geometry, altarCrossV.geometry, altarCrossH.geometry);

  // 6 Wooden Pews along Left & Right Nave
  const pewBenchGeo = new THREE.BoxGeometry(2.35, 0.1, 0.48);
  const pewBackGeo = new THREE.BoxGeometry(2.35, 0.62, 0.08);
  const pewLegGeo = new THREE.BoxGeometry(0.1, 0.48, 0.44);
  [-2.25, 2.25].forEach((px) => {
    [-1.4, 0.4, 2.2].forEach((pz) => {
      const seat = new THREE.Mesh(pewBenchGeo, chWoodMat);
      seat.position.set(px, 0.58, pz);
      const back = new THREE.Mesh(pewBackGeo, chWoodMat);
      back.position.set(px, 0.88, pz + 0.2);
      const legA = new THREE.Mesh(pewLegGeo, chWoodMat);
      legA.position.set(px - 1.05, 0.36, pz);
      const legB = new THREE.Mesh(pewLegGeo, chWoodMat);
      legB.position.set(px + 1.05, 0.36, pz);
      churchRoot.add(seat, back, legA, legB);
    });
  });
  disposables.push(pewBenchGeo, pewBackGeo, pewLegGeo);

  // Flickering 3D Candles + Warm Interior PointLight
  const churchLight = new THREE.PointLight(0xffb85c, 2.5, 18, 1.5);
  churchLight.position.set(0, 2.95, -2.2);
  churchRoot.add(churchLight);

  const candleBodyGeo = new THREE.CylinderGeometry(0.032, 0.036, 0.24, 6);
  const candleFlameGeo = new THREE.ConeGeometry(0.034, 0.11, 5);
  const candleStandGeo = new THREE.CylinderGeometry(0.28, 0.32, 0.92, 10);
  const churchFlames: { mesh: THREE.Mesh; phase: number }[] = [];
  [-1.9, 1.9].forEach((sx, sIdx) => {
    const stand = new THREE.Mesh(candleStandGeo, chGoldMat);
    stand.position.set(sx, 0.62, -3.55);
    churchRoot.add(stand);
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2;
      const cx = sx + Math.cos(ang) * 0.16;
      const cz = -3.55 + Math.sin(ang) * 0.16;
      const cb = new THREE.Mesh(candleBodyGeo, chWaxMat);
      cb.position.set(cx, 1.18, cz);
      const fl = new THREE.Mesh(candleFlameGeo, chFlameMat);
      fl.position.set(cx, 1.35, cz);
      churchRoot.add(cb, fl);
      churchFlames.push({ mesh: fl, phase: sIdx * 2.1 + k * 0.85 });
    }
  });
  // Two altar candles
  [-0.85, 0.85].forEach((ax, aIdx) => {
    const cb = new THREE.Mesh(candleBodyGeo, chWaxMat);
    cb.position.set(ax, 1.27, -3.65);
    const fl = new THREE.Mesh(candleFlameGeo, chFlameMat);
    fl.position.set(ax, 1.44, -3.65);
    churchRoot.add(cb, fl);
    churchFlames.push({ mesh: fl, phase: aIdx * 1.7 + 4.0 });
  });
  disposables.push(candleBodyGeo, candleFlameGeo, candleStandGeo);

  // Church 3D Priests + 3D Parishioners + 3D Babkas (naturally somber, NO red eyes, NO smile)
  const aug10Npcs: {
    mesh: THREE.Group;
    rig: HumanoidRig;
    alive: boolean;
    isBabka: boolean;
    role: 'priest' | 'parishioner' | 'babka';
    phase: number;
  }[] = [];
  const spawnChurchNpc = (
    role: 'priest' | 'parishioner' | 'babka',
    variant: number,
    lx: number,
    ly: number,
    lz: number,
    yaw: number,
    phase: number,
  ) => {
    const parishColors = [0x334155, 0x7c2d12, 0x1e3a8a];
    const babkaCoatCols = [0x242220, 0x2e2522, 0x212529];
    const babkaScarfCols = [0x171514, 0x381d20, 0x282d33];
    const rig = createHumanoid(
      charLib,
      {
        role,
        female: role === 'babka' || (role === 'parishioner' && variant === 1),
        heightScale: role === 'babka' ? 0.9 : role === 'priest' ? 1.04 : 0.99,
        topColor:
          role === 'babka'
            ? babkaCoatCols[variant % 3]
            : role === 'priest'
              ? variant === 0
                ? 0x18181b
                : 0x27272a
              : parishColors[variant % 3],
        accentColor: role === 'babka' ? babkaScarfCols[variant % 3] : role === 'parishioner' ? 0xfef3c7 : 0xd97706,
        hairColor: role === 'priest' ? (variant === 0 ? 0xe4e4e7 : 0x3f3f46) : variant === 2 ? 0xd4d4d8 : 0x3f2e21,
        hasCane: role === 'babka',
        hasSeedsCone: false,
        hasCandle: role === 'parishioner',
        hasCross: role === 'priest',
        seed: variant + 30,
      },
      trackChar,
    );
    const m = rig.root;
    m.position.set(CHURCH_X + lx, ly, CHURCH_Z + lz);
    m.rotation.y = yaw;
    aug10Group.add(m);
    aug10Npcs.push({ mesh: m, rig, alive: true, isBabka: role === 'babka', role, phase });
  };
  // 2 Priests near sanctuary/altar facing congregation (+Z)
  spawnChurchNpc('priest', 0, -0.95, 0.16, -2.75, 0.12, 0.4);
  spawnChurchNpc('priest', 1, 0.95, 0.16, -2.65, -0.12, 1.8);
  // 6 Parishioners in church nave & steps facing altar (-Z)
  spawnChurchNpc('parishioner', 0, -1.15, 0.16, -0.5, Math.PI, 2.3);
  spawnChurchNpc('parishioner', 1, 1.15, 0.16, -0.35, Math.PI, 3.1);
  spawnChurchNpc('parishioner', 2, -1.2, 0.16, 1.4, Math.PI, 4.2);
  spawnChurchNpc('parishioner', 1, 1.1, 0.16, 1.8, Math.PI, 5.0);
  spawnChurchNpc('parishioner', 0, -2.6, 0.01, 6.2, Math.PI + 0.35, 5.9);
  spawnChurchNpc('parishioner', 2, 2.5, 0.01, 6.4, Math.PI - 0.35, 6.5);
  // 4 3D Babkas inside & by entrance (natural austere look, zero red eyes/smile)
  spawnChurchNpc('babka', 0, -2.1, 0.16, 3.55, Math.PI * 0.85, 0.7);
  spawnChurchNpc('babka', 1, 2.0, 0.16, 3.45, -Math.PI * 0.85, 1.9);
  spawnChurchNpc('babka', 2, -1.65, 0.01, 6.5, 0.3, 2.7);
  spawnChurchNpc('babka', 0, 1.7, 0.01, 6.7, -0.3, 3.8);
  let aug10BabkaTimer = 4.2;

  // --- AUG 11: 3D Wolf in Yard (Replaces Dog) + Wolf-Faced Fanged Sun ---
  const aug11WolfGroup = new THREE.Group();
  aug11WolfGroup.position.set(-10.1, 0.02, 9.8);
  aug11WolfGroup.visible = false;
  group.add(aug11WolfGroup);

  const wolfCoatMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.86 });
  const wolfDarkMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.88 });
  const wolfBellyMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.84 });
  const wolfEyeMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const wolfFangMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

  const wolfBodyPivot = new THREE.Group();
  wolfBodyPivot.position.y = 0.56;
  aug11WolfGroup.add(wolfBodyPivot);

  const wTorsoGeo = new THREE.CapsuleGeometry(0.18, 0.58, 6, 12);
  wTorsoGeo.rotateX(Math.PI / 2);
  const wTorso = new THREE.Mesh(wTorsoGeo, wolfCoatMat);
  const wRuff = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), wolfDarkMat);
  wRuff.position.set(0, 0.06, 0.36);
  wRuff.scale.set(1.04, 1.08, 0.94);
  const wBelly = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.5, 5, 10), wolfBellyMat);
  wBelly.rotation.x = Math.PI / 2;
  wBelly.position.set(0, -0.07, 0);
  wolfBodyPivot.add(wTorso, wRuff, wBelly);

  const wolfHeadPivot = new THREE.Group();
  wolfHeadPivot.position.set(0, 0.18, 0.48);
  const wHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), wolfCoatMat);
  wHead.scale.set(0.95, 0.92, 1.08);
  const wSnout = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.18, 5, 8), wolfDarkMat);
  wSnout.rotation.x = Math.PI / 2;
  wSnout.position.set(0, -0.04, 0.21);
  const wNose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), wolfDarkMat);
  wNose.position.set(0, -0.015, 0.33);
  const wEarL = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.18, 8), wolfDarkMat);
  wEarL.position.set(-0.09, 0.18, -0.02);
  const wEarR = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.18, 8), wolfDarkMat);
  wEarR.position.set(0.09, 0.18, -0.02);
  const wEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), wolfEyeMat);
  wEyeL.position.set(-0.075, 0.04, 0.145);
  const wEyeR = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), wolfEyeMat);
  wEyeR.position.set(0.075, 0.04, 0.145);
  const wFangL = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.05, 6), wolfFangMat);
  wFangL.rotation.x = Math.PI;
  wFangL.position.set(-0.04, -0.11, 0.29);
  const wFangR = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.05, 6), wolfFangMat);
  wFangR.rotation.x = Math.PI;
  wFangR.position.set(0.04, -0.11, 0.29);
  wolfHeadPivot.add(wHead, wSnout, wNose, wEarL, wEarR, wEyeL, wEyeR, wFangL, wFangR);
  wolfBodyPivot.add(wolfHeadPivot);

  const wolfTailPivot = new THREE.Group();
  wolfTailPivot.position.set(0, 0.06, -0.46);
  const wTail = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.42, 5, 8), wolfDarkMat);
  wTail.rotation.x = -Math.PI * 0.65;
  wTail.position.set(0, -0.1, -0.2);
  wolfTailPivot.add(wTail);
  wolfBodyPivot.add(wolfTailPivot);

  const wLegGeo = new THREE.CapsuleGeometry(0.05, 0.42, 5, 8);
  const wolfLegs: THREE.Mesh[] = [];
  [
    [-0.12, 0.27, 0.3],
    [0.12, 0.27, 0.3],
    [-0.12, 0.27, -0.3],
    [0.12, 0.27, -0.3],
  ].forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(wLegGeo, wolfCoatMat);
    leg.position.set(lx, ly, lz);
    aug11WolfGroup.add(leg);
    wolfLegs.push(leg);
  });
  disposables.push(
    wolfCoatMat,
    wolfDarkMat,
    wolfBellyMat,
    wolfEyeMat,
    wolfFangMat,
    wTorso.geometry,
    wRuff.geometry,
    wBelly.geometry,
    wHead.geometry,
    wSnout.geometry,
    wNose.geometry,
    wEarL.geometry,
    wEyeL.geometry,
    wFangL.geometry,
    wTail.geometry,
    wLegGeo,
  );

  // --- AUG 12: Spectral Ghost Rails along z = 0 (always visible on Aug 12 even if tracks demolished) ---
  const ghostRailsGroup = new THREE.Group();
  ghostRailsGroup.visible = false;
  group.add(ghostRailsGroup);

  const gRailMat = new THREE.MeshBasicMaterial({
    color: 0x2dd4bf,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const gTieMat = new THREE.MeshBasicMaterial({
    color: 0x5eead4,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const gRailGeo = new THREE.BoxGeometry(180, 0.14, 0.12);
  const gRailN = new THREE.Mesh(gRailGeo, gRailMat);
  gRailN.position.set(0, 0.21, -0.76);
  const gRailS = new THREE.Mesh(gRailGeo, gRailMat);
  gRailS.position.set(0, 0.21, 0.76);
  const gSleeperCount = 105;
  const gSleeperGeo = new THREE.BoxGeometry(0.26, 0.08, 2.48);
  const gSleeperInst = new THREE.InstancedMesh(gSleeperGeo, gTieMat, gSleeperCount);
  for (let i = 0; i < gSleeperCount; i++) {
    dummy.position.set(-84 + i * 1.6, 0.12, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    gSleeperInst.setMatrixAt(i, dummy.matrix);
  }
  gSleeperInst.computeBoundingSphere();
  ghostRailsGroup.add(gRailN, gRailS, gSleeperInst);
  disposables.push(gRailMat, gTieMat, gRailGeo, gSleeperGeo);

  // --- AUG 13: Friday the 13th Floating Zero-G Cows Overhead ---
  const aug13Group = new THREE.Group();
  aug13Group.visible = false;
  group.add(aug13Group);

  const cowWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 });
  const cowBlackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });
  const cowPinkMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.65 });
  const cowHornMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 });
  const cowBodyGeo = new THREE.CapsuleGeometry(0.46, 0.96, 8, 14);
  cowBodyGeo.rotateX(Math.PI / 2);
  const cowSpotGeo = new THREE.SphereGeometry(0.42, 10, 8);
  const cowHeadGeo = new THREE.CapsuleGeometry(0.24, 0.2, 6, 10);
  cowHeadGeo.rotateX(Math.PI / 2);
  const cowSnoutGeo = new THREE.CapsuleGeometry(0.18, 0.12, 6, 10);
  cowSnoutGeo.rotateZ(Math.PI / 2);
  const cowLegGeo = new THREE.CapsuleGeometry(0.08, 0.56, 5, 8);
  const cowUdderGeo = new THREE.SphereGeometry(0.2, 8, 6);
  const cowHornGeo = new THREE.ConeGeometry(0.05, 0.22, 8);
  disposables.push(
    cowWhiteMat,
    cowBlackMat,
    cowPinkMat,
    cowHornMat,
    cowBodyGeo,
    cowSpotGeo,
    cowHeadGeo,
    cowSnoutGeo,
    cowLegGeo,
    cowUdderGeo,
    cowHornGeo,
  );

  const aug13Cows: {
    root: THREE.Group;
    baseR: number;
    baseAngle: number;
    baseY: number;
    orbitSpd: number;
    spinX: number;
    spinY: number;
    spinZ: number;
    phase: number;
  }[] = [];
  for (let i = 0; i < 9; i++) {
    const cow = new THREE.Group();
    const cBody = new THREE.Mesh(cowBodyGeo, cowWhiteMat);
    const cSpot1 = new THREE.Mesh(cowSpotGeo, cowBlackMat);
    cSpot1.position.set(0, 0.14, 0.22);
    const cSpot2 = new THREE.Mesh(cowSpotGeo, cowBlackMat);
    cSpot2.scale.set(0.98, 0.8, 0.8);
    cSpot2.position.set(0, -0.08, -0.45);
    const cHead = new THREE.Mesh(cowHeadGeo, cowWhiteMat);
    cHead.position.set(0, 0.24, 1.04);
    const cSnout = new THREE.Mesh(cowSnoutGeo, cowPinkMat);
    cSnout.position.set(0, 0.14, 1.32);
    const cEarL = new THREE.Mesh(cowHornGeo, cowBlackMat);
    cEarL.rotation.z = 1.25;
    cEarL.position.set(-0.34, 0.36, 1.0);
    const cEarR = new THREE.Mesh(cowHornGeo, cowBlackMat);
    cEarR.rotation.z = -1.25;
    cEarR.position.set(0.34, 0.36, 1.0);
    const cHornL = new THREE.Mesh(cowHornGeo, cowHornMat);
    cHornL.position.set(-0.18, 0.56, 1.02);
    const cHornR = new THREE.Mesh(cowHornGeo, cowHornMat);
    cHornR.position.set(0.18, 0.56, 1.02);
    const cUdder = new THREE.Mesh(cowUdderGeo, cowPinkMat);
    cUdder.position.set(0, -0.46, -0.35);
    cow.add(cBody, cSpot1, cSpot2, cHead, cSnout, cEarL, cEarR, cHornL, cHornR, cUdder);
    [
      [-0.28, -0.68, 0.56],
      [0.28, -0.68, 0.56],
      [-0.28, -0.68, -0.56],
      [0.28, -0.68, -0.56],
    ].forEach(([lx, ly, lz]) => {
      const leg = new THREE.Mesh(cowLegGeo, cowWhiteMat);
      leg.position.set(lx, ly, lz);
      cow.add(leg);
    });
    const sc = 1.15 + (i % 3) * 0.22;
    cow.scale.setScalar(sc);
    aug13Group.add(cow);
    aug13Cows.push({
      root: cow,
      baseR: 13 + (i % 4) * 7.5,
      baseAngle: (i / 9) * Math.PI * 2,
      baseY: 7.5 + (i % 5) * 2.4,
      orbitSpd: 0.06 + (i % 3) * 0.025,
      spinX: (i % 2 === 0 ? 1 : -1) * (0.28 + (i % 3) * 0.14),
      spinY: 0.35 + (i % 4) * 0.12,
      spinZ: (i % 3 === 0 ? 1 : -1) * 0.22,
      phase: i * 1.4,
    });
  }
  let aug13MooTimer = 3.5;

  const setAugustDay = (augustDay: number) => {
    activeAugustDay = augustDay;
    aug2Group.visible = augustDay === 2;
    aug3Group.visible = augustDay === 3;
    if (augustDay !== 3) {
      pwScreamerTimer = 0;
      pwScreamerCooldown = 0;
      lightningTimer = 0;
      aug3LightningBolt.visible = false;
      aug3Group.position.set(PW_BASE_X, 0, PW_BASE_Z);
      pwScreamerMaw.visible = false;
      pwEyeMat.color.setHex(0xfacc15);
    }
    const showMosquitoes = augustDay === 4;
    aug4MosquitoMesh.visible = showMosquitoes;
    aug4WingMesh.visible = showMosquitoes;
    const showSpiders = augustDay === 5;
    aug5Group.visible = showSpiders;
    dogBodyWebGroup.visible = showSpiders;
    dogOuterWebGroup.visible = showSpiders;
    if (augustDay !== 6) {
      resetAug6VillageState();
    }
    // Dog is stolen by gypsies on August 7, returns on August 8, and is replaced by a wolf on August 11!
    dogGroup.visible = augustDay !== 7 && augustDay !== 11;
    aug7Group.visible = augustDay === 7;
    if (augustDay === 7) {
      aug7Npcs.forEach((npc) => {
        npc.alive = true;
        npc.root.visible = true;
        npc.root.position.set(npc.homeX, 0.01, npc.homeZ);
        npc.wpX = npc.homeX;
        npc.wpZ = npc.homeZ;
        npc.wpTimer = 0;
      });
    }
    aug8Group.visible = augustDay === 8;
    if (augustDay === 8) {
      aug8Geese.forEach((g) => {
        g.alive = true;
        g.root.visible = true;
        g.root.position.set(g.homeX, 0.01, g.homeZ);
        g.wpX = g.homeX;
        g.wpZ = g.homeZ;
        g.wpTimer = 0;
      });
    }
    aug9Group.visible = augustDay === 9;
    if (augustDay === 9) {
      aug9Babkas.forEach((b) => {
        b.alive = true;
        b.mesh.visible = true;
      });
    }
    aug10Group.visible = augustDay === 10;
    if (augustDay === 10) {
      aug10Npcs.forEach((n) => {
        n.alive = true;
        n.mesh.visible = true;
      });
    }
    aug11WolfGroup.visible = augustDay === 11;
    ghostRailsGroup.visible = augustDay === 12;
    aug13Group.visible = augustDay === 13;
  };

  const shootAugNpc = (
    ray: THREE.Ray,
  ): { hit: boolean; kind?: 'gypsy' | 'goose' | 'babka'; hitPos?: THREE.Vector3 } => {
    let bestT = Infinity;
    let bestKind: 'gypsy' | 'goose' | 'babka' | undefined;
    let bestIndex = -1;
    let bestHitPos: THREE.Vector3 | undefined;

    if (activeAugustDay === 7) {
      for (let i = 0; i < aug7Npcs.length; i++) {
        const npc = aug7Npcs[i];
        if (!npc.alive || !npc.root.visible) continue;
        _shotTarget.set(npc.root.position.x, npc.root.position.y + 0.95, npc.root.position.z);
        ray.closestPointToPoint(_shotTarget, _shotClosest);
        const t = ray.origin.distanceTo(_shotClosest);
        if (t > 110) continue;
        const horiz = Math.hypot(_shotClosest.x - npc.root.position.x, _shotClosest.z - npc.root.position.z);
        const relY = _shotClosest.y - npc.root.position.y;
        if (horiz <= 0.52 && relY >= -0.05 && relY <= 2.0 && t < bestT) {
          bestT = t;
          bestKind = 'gypsy';
          bestIndex = i;
          bestHitPos = new THREE.Vector3(
            npc.root.position.x,
            npc.root.position.y + THREE.MathUtils.clamp(relY, 0.3, 1.75),
            npc.root.position.z,
          );
        }
      }
    } else if (activeAugustDay === 8) {
      for (let i = 0; i < aug8Geese.length; i++) {
        const g = aug8Geese[i];
        if (!g.alive || !g.root.visible) continue;
        _shotTarget.set(g.root.position.x, g.root.position.y + 0.42, g.root.position.z);
        ray.closestPointToPoint(_shotTarget, _shotClosest);
        const t = ray.origin.distanceTo(_shotClosest);
        if (t > 110) continue;
        const horiz = Math.hypot(_shotClosest.x - g.root.position.x, _shotClosest.z - g.root.position.z);
        const relY = _shotClosest.y - g.root.position.y;
        if (horiz <= 0.48 && relY >= -0.05 && relY <= 1.05 && t < bestT) {
          bestT = t;
          bestKind = 'goose';
          bestIndex = i;
          bestHitPos = new THREE.Vector3(
            g.root.position.x,
            g.root.position.y + THREE.MathUtils.clamp(relY, 0.2, 0.85),
            g.root.position.z,
          );
        }
      }
    } else if (activeAugustDay === 9) {
      for (let i = 0; i < aug9Babkas.length; i++) {
        const b = aug9Babkas[i];
        if (!b.alive || !b.mesh.visible) continue;
        _shotTarget.set(b.mesh.position.x, b.mesh.position.y + 0.85, b.mesh.position.z);
        ray.closestPointToPoint(_shotTarget, _shotClosest);
        const t = ray.origin.distanceTo(_shotClosest);
        if (t > 110) continue;
        const horiz = Math.hypot(_shotClosest.x - b.mesh.position.x, _shotClosest.z - b.mesh.position.z);
        const relY = _shotClosest.y - b.mesh.position.y;
        if (horiz <= 0.48 && relY >= -0.05 && relY <= 1.76 && t < bestT) {
          bestT = t;
          bestKind = 'babka';
          bestIndex = i;
          bestHitPos = new THREE.Vector3(
            b.mesh.position.x,
            b.mesh.position.y + THREE.MathUtils.clamp(relY, 0.25, 1.55),
            b.mesh.position.z,
          );
        }
      }
    } else if (activeAugustDay === 10) {
      for (let i = 0; i < aug10Npcs.length; i++) {
        const n = aug10Npcs[i];
        if (!n.isBabka || !n.alive || !n.mesh.visible) continue;
        _shotTarget.set(n.mesh.position.x, n.mesh.position.y + 0.85, n.mesh.position.z);
        ray.closestPointToPoint(_shotTarget, _shotClosest);
        const t = ray.origin.distanceTo(_shotClosest);
        if (t > 110) continue;
        const horiz = Math.hypot(_shotClosest.x - n.mesh.position.x, _shotClosest.z - n.mesh.position.z);
        const relY = _shotClosest.y - n.mesh.position.y;
        if (horiz <= 0.48 && relY >= -0.05 && relY <= 1.76 && t < bestT) {
          bestT = t;
          bestKind = 'babka';
          bestIndex = i;
          bestHitPos = new THREE.Vector3(
            n.mesh.position.x,
            n.mesh.position.y + THREE.MathUtils.clamp(relY, 0.25, 1.55),
            n.mesh.position.z,
          );
        }
      }
    }

    if (bestIndex === -1 || !bestKind || !bestHitPos) return { hit: false };

    if (bestKind === 'gypsy') {
      const npc = aug7Npcs[bestIndex];
      npc.alive = false;
      npc.root.visible = false;
      spawnGoreBurst(bestHitPos, 26, 0.045);
    } else if (bestKind === 'goose') {
      const g = aug8Geese[bestIndex];
      g.alive = false;
      g.root.visible = false;
      spawnGoreBurst(bestHitPos, 18, 0.04);
    } else {
      if (activeAugustDay === 9) {
        const b = aug9Babkas[bestIndex];
        b.alive = false;
        b.mesh.visible = false;
      } else {
        const n = aug10Npcs[bestIndex];
        n.alive = false;
        n.mesh.visible = false;
      }
      spawnGoreBurst(bestHitPos, 26, 0.045);
    }
    return { hit: true, kind: bestKind, hitPos: bestHitPos };
  };

  const updateWeatherAndDog = (
    dt: number,
    elapsedSec: number,
    nightFactor: number,
    isRaining: boolean,
    dogExcited: boolean,
    dogEating: boolean,
    dogFedToday: boolean,
    playerX: number,
    playerZ: number,
  ): EnvironmentUpdateResult => {
    let postmanArrivedAtDoor = false;
    let postmanFinishedLeaving = false;
    let zombieDoorKnock = false;
    let zombieMoanDist: number | null = null;
    let pennywiseScreamerTriggered = false;
    let fireworkPop = false;
    let villageExploded = false;
    let nearestPesterDist: number | null = null;
    let gooseHonkProx: number | null = null;
    let babkaGruntProx: number | null = null;
    let churchChoirProx = 0;
    let cowMooTrigger = false;

    // 0. Night Sky Stars (visible on clear nights!)
    const starOpacity = isRaining ? 0 : Math.max(0, (nightFactor - 0.25) / 0.75) * 0.92;
    starMat.opacity = starOpacity;
    starField.visible = starOpacity > 0.02;
    if (starField.visible) {
      starField.rotation.y += dt * 0.0025;
    }

    // 0b. Airplane Contrails (wispy streaks appearing & drifting without plane meshes)
    const skyContrailTint = 1 - nightFactor * 0.58;
    for (let i = 0; i < contrails.length; i++) {
      const c = contrails[i];
      if (isRaining) {
        c.mesh.visible = false;
        continue;
      }
      c.age += dt;
      if (c.age < 0) {
        c.mesh.visible = false;
        continue;
      }
      const totalLife = c.drawDuration + c.fadeDuration;
      if (c.age >= totalLife) {
        respawnContrail(c, c.cooldown);
        continue;
      }
      c.mesh.visible = true;
      c.mesh.position.x += c.driftX * dt;
      c.mesh.position.z += c.driftZ * dt;

      if (c.age <= c.drawDuration) {
        const grow = Math.min(1, c.age / c.drawDuration);
        const len = Math.max(1.5, c.maxLength * grow);
        const wid = c.baseWidth * (1 + grow * 0.35);
        c.mesh.scale.set(len, wid, 1);
        c.mat.opacity = (0.38 - nightFactor * 0.2) * Math.min(1, grow * 2.5);
      } else {
        const fadeT = (c.age - c.drawDuration) / c.fadeDuration;
        const wid = c.baseWidth * (1.35 + fadeT * 1.9);
        c.mesh.scale.set(c.maxLength * (1 + fadeT * 0.08), wid, 1);
        c.mat.opacity = Math.max(0, (0.38 - nightFactor * 0.2) * (1 - fadeT));
      }
      c.mat.color.setRGB(skyContrailTint, skyContrailTint * 0.99, Math.min(1, skyContrailTint + 0.04));
    }

    // 0c. Wire birds (respawn + sway), 3D Gore Chunk physics, butterflies, fireflies & shooting stars
    for (let i = 0; i < wireBirds.length; i++) {
      const b = wireBirds[i];
      if (!b.alive) {
        b.respawnTimer -= dt;
        if (b.respawnTimer <= 0) {
          b.alive = true;
        }
      }
      b.grp.visible = b.alive && nightFactor < 0.7 && !isRaining;
      if (b.grp.visible) {
        b.grp.rotation.x = Math.sin(elapsedSec * 3.1 + b.phase) * 0.08;
      }
    }

    for (let i = 0; i < goreChunks.length; i++) {
      const g = goreChunks[i];
      if (!g.mesh.visible) continue;
      g.life -= dt;
      if (g.life <= 0) {
        g.mesh.visible = false;
        continue;
      }
      g.vy -= 14.5 * dt;
      g.mesh.position.x += g.vx * dt;
      g.mesh.position.y += g.vy * dt;
      g.mesh.position.z += g.vz * dt;
      if (g.mesh.position.y <= g.groundY) {
        g.mesh.position.y = g.groundY;
        g.vy = Math.abs(g.vy) > 0.8 ? -g.vy * 0.35 : 0;
        const drag = Math.exp(-6 * dt);
        g.vx *= drag;
        g.vz *= drag;
      } else {
        g.mesh.rotation.x += dt * 7;
        g.mesh.rotation.y += dt * 5;
      }
    }

    const showButterflies = nightFactor < 0.35 && !isRaining;
    for (let i = 0; i < butterflies.length; i++) {
      const bf = butterflies[i];
      bf.grp.visible = showButterflies;
      if (showButterflies) {
        const ang = elapsedSec * 0.75 + bf.phase;
        bf.grp.position.set(
          bf.cx + Math.cos(ang) * 0.75,
          0.75 + Math.sin(elapsedSec * 2.3 + bf.phase) * 0.22,
          bf.cz + Math.sin(ang * 1.3) * 0.65,
        );
        bf.grp.rotation.y = -ang;
        const flap = Math.sin(elapsedSec * 18 + bf.phase) * 0.85;
        bf.wL.rotation.y = flap;
        bf.wR.rotation.y = -flap;
      }
    }

    const showFireflies = nightFactor > 0.5 && !isRaining;
    for (let i = 0; i < fireflies.length; i++) {
      const ff = fireflies[i];
      ff.mesh.visible = showFireflies;
      if (showFireflies) {
        ff.mesh.position.set(
          ff.cx + Math.sin(elapsedSec * 0.7 + ff.phase) * 0.65,
          ff.cy + Math.cos(elapsedSec * 1.1 + ff.phase) * 0.25,
          ff.cz + Math.cos(elapsedSec * 0.8 + ff.phase) * 0.65,
        );
        const blink = 0.4 + 0.6 * Math.max(0, Math.sin(elapsedSec * 2.4 + ff.phase * 2));
        ff.mesh.scale.setScalar(blink);
      }
    }

    if (nightFactor > 0.55 && !isRaining) {
      if (!shootActive) {
        shootTimer -= dt;
        if (shootTimer <= 0) {
          shootActive = true;
          shootAge = 0;
          shootTimer = 9 + Math.random() * 9;
          const az = Math.random() * Math.PI * 2;
          shootStart.set(Math.cos(az) * 72, 34 + Math.random() * 14, Math.sin(az) * 72);
          shootVel.set(-Math.sin(az) * 46, -12 - Math.random() * 6, Math.cos(az) * 46);
        }
      } else {
        shootAge += dt;
        if (shootAge >= 0.85) {
          shootActive = false;
          shootLine.visible = false;
        } else {
          shootLine.visible = true;
          const headT = shootAge;
          const tailT = Math.max(0, shootAge - 0.14);
          const posAttr = shootGeo.getAttribute('position') as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          arr[0] = shootStart.x + shootVel.x * tailT;
          arr[1] = shootStart.y + shootVel.y * tailT;
          arr[2] = shootStart.z + shootVel.z * tailT;
          arr[3] = shootStart.x + shootVel.x * headT;
          arr[4] = shootStart.y + shootVel.y * headT;
          arr[5] = shootStart.z + shootVel.z * headT;
          posAttr.needsUpdate = true;
          shootMat.opacity = Math.sin((shootAge / 0.85) * Math.PI) * 0.95;
        }
      }
    } else {
      shootActive = false;
      shootLine.visible = false;
    }

    // 0d. Dog Ball Bounce Physics
    if (dogBallChaseTimer > 0) {
      dogBallChaseTimer = Math.max(0, dogBallChaseTimer - dt);
    }
    if (Math.abs(ballVx) > 0.02 || Math.abs(ballVz) > 0.02 || ballGroup.position.y > 0.125 || ballVy > 0.01) {
      ballVy -= 9.8 * dt;
      ballGroup.position.x += ballVx * dt;
      ballGroup.position.y += ballVy * dt;
      ballGroup.position.z += ballVz * dt;
      if (ballGroup.position.y <= 0.12) {
        ballGroup.position.y = 0.12;
        if (Math.abs(ballVy) > 0.7) {
          ballVy = -ballVy * 0.56;
        } else {
          ballVy = 0;
        }
        const damp = Math.exp(-2.8 * dt);
        ballVx *= damp;
        ballVz *= damp;
      }
      if (ballGroup.position.x < -14.2) {
        ballGroup.position.x = -14.2;
        ballVx = Math.abs(ballVx) * 0.65;
      } else if (ballGroup.position.x > -4.8) {
        ballGroup.position.x = -4.8;
        ballVx = -Math.abs(ballVx) * 0.65;
      }
      if (ballGroup.position.z < 8.8) {
        ballGroup.position.z = 8.8;
        ballVz = Math.abs(ballVz) * 0.65;
      } else if (ballGroup.position.z > 15.2) {
        ballGroup.position.z = 15.2;
        ballVz = -Math.abs(ballVz) * 0.65;
      }
      ballMesh.rotation.z -= ballVx * dt * 6;
      ballMesh.rotation.x += ballVz * dt * 6;
      ballStripe.rotation.copy(ballMesh.rotation);
    }

    // 1. Choose target spot & facing direction for stray dog
    const webbedDog = activeAugustDay === 5;
    const chasingBall = !dogEating && !webbedDog && dogBallChaseTimer > 0;
    const rawTargetX = dogEating ? DOG_EAT_X : chasingBall ? ballGroup.position.x : dogIdleX;
    const rawTargetZ = dogEating ? DOG_EAT_Z : chasingBall ? ballGroup.position.z : dogIdleZ;
    let dx = rawTargetX - dogGroup.position.x;
    let dz = rawTargetZ - dogGroup.position.z;
    let distToSpot = webbedDog && !dogEating ? 0 : Math.hypot(dx, dz);
    if (chasingBall && distToSpot <= 0.52) {
      // Stop right next to the ball instead of overlapping it
      distToSpot = 0;
    }

    let isWalking = false;
    if (distToSpot > 0.04) {
      isWalking = true;
      const moveSpeed = 1.05;
      const step = Math.min(distToSpot, moveSpeed * dt);
      dogGroup.position.x += (dx / distToSpot) * step;
      dogGroup.position.z += (dz / distToSpot) * step;
      const moveYaw = Math.atan2(dx, dz);
      dogGroup.rotation.y = lerpAngle(dogGroup.rotation.y, moveYaw, Math.min(1, dt * 8));
    } else if (dogEating) {
      // Face the bowl while eating
      const bowlYaw = Math.atan2(BOWL_X - dogGroup.position.x, BOWL_Z - dogGroup.position.z);
      dogGroup.rotation.y = lerpAngle(dogGroup.rotation.y, bowlYaw, Math.min(1, dt * 8));
    } else if (playerZ > 7.6 && Math.hypot(playerX - dogGroup.position.x, playerZ - dogGroup.position.z) < 5.2) {
      // Turn toward dispatcher when outside nearby!
      const playerYaw = Math.atan2(playerX - dogGroup.position.x, playerZ - dogGroup.position.z);
      dogGroup.rotation.y = lerpAngle(dogGroup.rotation.y, playerYaw, Math.min(1, dt * 3.5));
    } else {
      dogGroup.rotation.y = lerpAngle(dogGroup.rotation.y, 2.04, Math.min(1, dt * 2.5));
    }

    const onPorch =
      dogGroup.position.x >= -9.45 &&
      dogGroup.position.x <= -6.55 &&
      dogGroup.position.z >= 8.05 &&
      dogGroup.position.z <= 10.35;
    const targetDogY = onPorch ? 0.12 : !dogEating && distToSpot < 0.35 ? dogIdleY : 0.02;
    dogGroup.position.y = THREE.MathUtils.lerp(dogGroup.position.y, targetDogY, Math.min(1, dt * 10));

    // 2. Leg trot cycle vs standing breathing
    if (isWalking) {
      const stride = Math.sin(elapsedSec * 12) * 0.42;
      legPivots[0].rotation.x = stride;
      legPivots[1].rotation.x = -stride;
      legPivots[2].rotation.x = -stride;
      legPivots[3].rotation.x = stride;
      dogBodyPivot.position.y = 0.36 + Math.abs(Math.sin(elapsedSec * 12)) * 0.025;
    } else {
      for (let i = 0; i < legPivots.length; i++) {
        legPivots[i].rotation.x = THREE.MathUtils.lerp(legPivots[i].rotation.x, 0, Math.min(1, dt * 10));
      }
      dogBodyPivot.position.y = 0.36 + Math.sin(elapsedSec * 2.8) * 0.009;
    }

    // 3. Head, torso lean & tail wagging
    const wagSpeed = dogEating ? 16 : dogExcited ? 13 : dogFedToday ? 7.5 : 4.2;
    const wagAmp = dogEating ? 0.58 : dogExcited ? 0.5 : dogFedToday ? 0.3 : 0.16;
    tailPivot.rotation.z = Math.sin(elapsedSec * wagSpeed) * wagAmp;

    if (dogEating && !isWalking) {
      // Lower neck & munch food right from the bowl!
      dogBodyPivot.rotation.x = THREE.MathUtils.lerp(dogBodyPivot.rotation.x, 0.16, Math.min(1, dt * 7));
      const munch = 0.62 + Math.sin(elapsedSec * 10) * 0.13;
      headPivot.rotation.x = THREE.MathUtils.lerp(headPivot.rotation.x, munch, Math.min(1, dt * 10));
      headPivot.rotation.z = Math.sin(elapsedSec * 5) * 0.06;
    } else if (dogExcited) {
      dogBodyPivot.rotation.x = THREE.MathUtils.lerp(dogBodyPivot.rotation.x, -0.04, Math.min(1, dt * 7));
      headPivot.rotation.x = THREE.MathUtils.lerp(
        headPivot.rotation.x,
        -0.14 + Math.sin(elapsedSec * 6) * 0.09,
        Math.min(1, dt * 8),
      );
      headPivot.rotation.z = Math.sin(elapsedSec * 3.5) * 0.12;
    } else {
      dogBodyPivot.rotation.x = THREE.MathUtils.lerp(dogBodyPivot.rotation.x, 0, Math.min(1, dt * 6));
      headPivot.rotation.x = THREE.MathUtils.lerp(
        headPivot.rotation.x,
        0.04 + Math.sin(elapsedSec * 1.8) * 0.04,
        Math.min(1, dt * 6),
      );
      headPivot.rotation.z = Math.sin(elapsedSec * 1.3) * 0.07;
    }

    if (webbedDog) {
      dogBodyPivot.rotation.z = Math.sin(elapsedSec * 14.5) * 0.025;
      tailPivot.rotation.z *= 0.25;
    } else {
      dogBodyPivot.rotation.z = THREE.MathUtils.lerp(dogBodyPivot.rotation.z, 0, Math.min(1, dt * 8));
    }

    // 4. Postman walk-in & walk-away animation along safe SW yard lane (never onto car road x=0!)
    if (postmanMode === 'arriving') {
      const px = POSTMAN_WAIT_X - postmanGroup.position.x;
      const pz = POSTMAN_WAIT_Z - postmanGroup.position.z;
      const dist = Math.hypot(px, pz);
      if (dist <= 0.08) {
        setPostmanState('waiting');
        postmanArrivedAtDoor = true;
      } else {
        const step = Math.min(dist, 1.7 * dt);
        postmanGroup.position.x += (px / dist) * step;
        postmanGroup.position.z += (pz / dist) * step;
        postmanGroup.position.y = dist < 1.6 ? 0.11 : 0.06;
        const yaw = Math.atan2(px, pz);
        postmanGroup.rotation.y = lerpAngle(postmanGroup.rotation.y, yaw, Math.min(1, dt * 7));
        animateHumanoid(postmanRig, 'walk', elapsedSec * 8.2, 1, elapsedSec);
        postmanRig.armRPivot.rotation.set(-0.78, 0, 0.08);
        postmanRig.forearmRPivot.rotation.set(-0.42, 0, 0);
      }
    } else if (postmanMode === 'leaving') {
      const px = POSTMAN_EXIT_X - postmanGroup.position.x;
      const pz = POSTMAN_EXIT_Z - postmanGroup.position.z;
      const dist = Math.hypot(px, pz);
      if (dist <= 0.25 || postmanGroup.position.z > 19.8 || postmanGroup.position.x < -15.6) {
        setPostmanState('hidden');
        postmanFinishedLeaving = true;
      } else {
        const step = Math.min(dist, 1.85 * dt);
        postmanGroup.position.x += (px / dist) * step;
        postmanGroup.position.z += (pz / dist) * step;
        postmanGroup.position.y = postmanGroup.position.z > 10.6 ? 0.06 : 0.11;
        const exitYaw = Math.atan2(px, pz);
        postmanGroup.rotation.y = lerpAngle(postmanGroup.rotation.y, exitYaw, Math.min(1, dt * 6));
        animateHumanoid(postmanRig, 'walk', elapsedSec * 8.6, 1, elapsedSec);
      }
    } else if (postmanMode === 'waiting') {
      animateHumanoid(postmanRig, 'idle', elapsedSec * 1.4, 1, elapsedSec);
      postmanRig.armRPivot.rotation.set(-1.12 + Math.sin(elapsedSec * 2.2) * 0.04, 0, 0.06);
      postmanRig.forearmRPivot.rotation.set(-0.36, 0, 0);
    }

    // 5. Babayka screamer twitch / lunge
    if (babaykaMode === 'screaming') {
      babaykaGroup.position.z = THREE.MathUtils.lerp(babaykaGroup.position.z, 8.28, Math.min(1, dt * 12));
      babaHeadPivot.rotation.z = Math.sin(elapsedSec * 42) * 0.25;
      babaHeadPivot.rotation.x = Math.cos(elapsedSec * 35) * 0.14;
      babaArmL.rotation.z = Math.sin(elapsedSec * 30) * 0.22;
      babaArmR.rotation.z = -Math.sin(elapsedSec * 30) * 0.22;
    } else if (babaykaMode === 'lurking') {
      babaHeadPivot.rotation.z = Math.sin(elapsedSec * 2.2) * 0.06;
    }

    // 6. Heavy Rain animation (1550 drops!)
    rainLines.visible = isRaining;
    if (isRaining) {
      const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < dropCount; i++) {
        const s = dropSeeds[i];
        s.y -= s.spd * dt;
        s.x += 1.6 * dt; // wind slant
        if (s.y < 0.05) {
          placeDropOutsideCabin(s);
          s.y = 13 + Math.random() * 2;
        }
        const base = i * 6;
        arr[base] = s.x;
        arr[base + 1] = s.y;
        arr[base + 2] = s.z;
        arr[base + 3] = s.x - 0.1;
        arr[base + 4] = s.y + 0.72;
        arr[base + 5] = s.z;
      }
      posAttr.needsUpdate = true;
    }

    // 7. Pool water shimmer, float bobbing, yard gates, street lamp, 5G beacon & porch lantern
    bulbMat.color.setHex(nightFactor > 0.25 ? 0xffe49e : 0x8a8f99);
    if (nightFactor > 0.25) {
      bulbMat.color.multiplyScalar(1.75);
    }
    const beaconLit = Math.sin(elapsedSec * 3.2) > 0;
    towerBeaconMat.color.setHex(beaconLit ? 0xff2b2b : 0x5c1111);
    if (beaconLit) {
      towerBeaconMat.color.multiplyScalar(1.8);
    }
    if (yardGatePivotL && yardGatePivotR) {
      yardGateAngle = THREE.MathUtils.damp(yardGateAngle, yardGateOpenTarget ? 1.45 : 0, 6.5, dt);
      yardGatePivotL.rotation.y = yardGateAngle;
      yardGatePivotR.rotation.y = -yardGateAngle;
    }
    if (banyaDoorPivot) {
      banyaDoorAngle = THREE.MathUtils.damp(banyaDoorAngle, banyaDoorOpenTarget ? -1.75 : 0, 6.8, dt);
      banyaDoorPivot.rotation.y = banyaDoorAngle;
    }
    if (poolWaterMat) {
      poolWaterMat.opacity = 0.82;
    }
    if (poolFloatMesh) {
      poolFloatMesh.position.y = 0.18 + Math.sin(elapsedSec * 2.1) * 0.018;
      poolFloatMesh.rotation.y = Math.sin(elapsedSec * 0.45) * 0.35;
      poolFloatMesh.rotation.z = Math.cos(elapsedSec * 1.6) * 0.04;
    }
    if (porchLanternLight) {
      porchLanternLight.intensity = THREE.MathUtils.lerp(0.15, 1.45, nightFactor);
    }
    if (porchLanternGlassMat) {
      porchLanternGlassMat.color.setHex(nightFactor > 0.2 ? 0xffe49e : 0xd4c8ae);
      if (nightFactor > 0.2) {
        porchLanternGlassMat.color.multiplyScalar(1.45);
      }
    }
    if (banyaSteamMeshes.length > 0) {
      for (let i = 0; i < banyaSteamMeshes.length; i++) {
        const s = banyaSteamMeshes[i];
        const phase = (elapsedSec * 0.42 + s.offset) % 1;
        s.mesh.position.y = 3.68 + phase * 1.55;
        s.mesh.position.x = -0.62 + Math.sin(elapsedSec * 1.4 + i) * 0.12;
        const sc = 0.65 + phase * 1.15;
        s.mesh.scale.set(sc, sc * 0.85, sc);
      }
    }
    if (banyaInteriorFogMeshes.length > 0) {
      for (let i = 0; i < banyaInteriorFogMeshes.length; i++) {
        const m = banyaInteriorFogMeshes[i];
        m.mesh.position.set(
          m.baseX + Math.sin(elapsedSec * 0.55 + m.phase) * 0.18,
          m.baseY + Math.cos(elapsedSec * 0.42 + m.phase) * 0.08,
          m.baseZ + Math.cos(elapsedSec * 0.5 + m.phase) * 0.18,
        );
        m.mesh.rotation.y += dt * (i % 2 === 0 ? 0.14 : -0.12);
      }
    }
    if (bbqCookingActive && bbqSmokeMeshes.length > 0) {
      for (let i = 0; i < bbqSmokeMeshes.length; i++) {
        const s = bbqSmokeMeshes[i];
        const phase = (elapsedSec * 0.65 + s.offset) % 1;
        s.mesh.visible = true;
        s.mesh.position.y = 0.96 + phase * 0.72;
        s.mesh.position.x = Math.sin(elapsedSec * 2.2 + i) * 0.08;
        const sc = 0.55 + phase * 1.1;
        s.mesh.scale.setScalar(sc);
      }
    }

    // 8. 2D DOOM-style Zombie Invasion around villages & outside cabin door (blocked by fence & cabin!)
    if (zombieInvasionActive) {
      zombieMoanCooldown -= dt;
      let nearestZombieDist = Infinity;
      const playerInsideCabin =
        playerX > -9.6 && playerX < -4.8 && playerZ > 4.4 && playerZ < 8.4;
      const playerInsideYard =
        hasPrivatizedFence &&
        playerX >= -15.1 &&
        playerX <= -4.25 &&
        playerZ >= 3.7 &&
        playerZ <= 16.15;

      const pushZombieOutOfBox = (
        pos: THREE.Vector3,
        r: number,
        minX: number,
        maxX: number,
        minZ: number,
        maxZ: number,
      ) => {
        const cx = Math.max(minX, Math.min(maxX, pos.x));
        const cz = Math.max(minZ, Math.min(maxZ, pos.z));
        const dx = pos.x - cx;
        const dz = pos.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) return;
        if (d2 > 1e-6) {
          const d = Math.sqrt(d2);
          pos.x += (dx / d) * (r - d);
          pos.z += (dz / d) * (r - d);
        } else {
          const dLeft = Math.abs(pos.x - minX);
          const dRight = Math.abs(maxX - pos.x);
          const dTop = Math.abs(pos.z - minZ);
          const dBot = Math.abs(maxZ - pos.z);
          const m = Math.min(dLeft, dRight, dTop, dBot);
          if (m === dBot) pos.z = maxZ + r;
          else if (m === dTop) pos.z = minZ - r;
          else if (m === dLeft) pos.x = minX - r;
          else pos.x = maxX + r;
        }
      };

      const resolveZombieObstacles = (pos: THREE.Vector3) => {
        const zr = 0.42;
        // Cabin walls
        pushZombieOutOfBox(pos, zr, -9.85, -4.55, 4.1, 8.45);
        // Overpass bridge piers (always present)
        for (const bx of [-38, 34]) {
          for (const pxOff of [-1.05, 1.05]) {
            for (const pz of [-4.95, 4.95]) {
              pushZombieOutOfBox(pos, zr, bx + pxOff - 0.22, bx + pxOff + 0.22, pz - 0.25, pz + 0.25);
            }
          }
        }
        // Station concrete platforms when railway exists
        if (railwayGroup.visible) {
          pushZombieOutOfBox(pos, zr, -34.05, -17.95, 1.48, 3.82);
          pushZombieOutOfBox(pos, zr, 11.95, 28.05, 1.48, 3.82);
        }
        // Privatization perimeter fence + closed yard gates
        if (hasPrivatizedFence) {
          pushZombieOutOfBox(pos, zr, -15.35, -15.05, 3.5, 16.3); // West fence
          pushZombieOutOfBox(pos, zr, -15.35, -4.05, 3.45, 3.75); // North fence
          pushZombieOutOfBox(pos, zr, -4.3, -4.0, 3.5, 16.3); // East fence
          pushZombieOutOfBox(pos, zr, -15.35, -13.3, 16.05, 16.35); // South-left fence
          pushZombieOutOfBox(pos, zr, -10.9, -4.05, 16.05, 16.35); // South-right fence
          if (!yardGateOpenTarget) {
            pushZombieOutOfBox(pos, zr, -13.4, -10.8, 16.05, 16.35); // Closed gates
          }
        }
      };

      for (let i = 0; i < stationZombies.length; i++) {
        const z = stationZombies[i];
        if (z.state === 'headless') {
          z.stateTimer -= dt;
          animateHumanoid(z.rig, 'headless', elapsedSec * 11 + z.phase, 1, elapsedSec);
          if (z.stateTimer <= 0) {
            z.state = 'dead';
            z.stateTimer = 6.5;
            z.rig.setCollapsed(true);
            z.bloodPool.visible = true;
          }
          continue;
        }
        if (z.state === 'dead') {
          z.stateTimer -= dt;
          if (z.stateTimer <= 0) {
            respawnStationZombie(z, i);
          }
          continue;
        }

        const zx = z.mesh.position.x;
        const zz = z.mesh.position.z;
        const zombieInsideYard =
          hasPrivatizedFence && zx > -15.05 && zx < -4.25 && zz > 3.75 && zz < 16.1;

        let tx = playerInsideCabin ? -7.35 : playerX;
        let tz = playerInsideCabin ? 8.92 : playerZ;
        let stopDist = 0.85;

        if (hasPrivatizedFence) {
          if (zombieInsideYard) {
            if (playerInsideYard) {
              tx = playerInsideCabin ? -7.35 : playerX;
              tz = playerInsideCabin ? 8.92 : playerZ;
            } else if (yardGateOpenTarget) {
              if (zz < 15.9 && Math.abs(zx - -12.1) > 0.9) {
                tx = -12.1;
                tz = 15.2;
              } else {
                tx = -12.1;
                tz = 17.1;
              }
            } else {
              tx = -12.1 + ((i % 3) - 1) * 0.55;
              tz = 15.4;
              stopDist = 0.4;
            }
          } else if (playerInsideYard) {
            // Walk around perimeter fence corners and queue right outside the South gate (-12.1, 16.2)
            if (zz < 3.45 && zx > -15.8 && zx < -3.5) {
              tx = zx < -9.7 ? -16.6 : -2.7;
              tz = 2.5;
              stopDist = 0.35;
            } else if (zz < 16.55) {
              tx = zx < -9.7 ? -16.5 : -2.8;
              tz = 17.5;
              stopDist = 0.35;
            } else if (!yardGateOpenTarget) {
              const col = (i % 5) - 2;
              const row = Math.floor(i / 5);
              tx = -12.1 + col * 0.58;
              tz = 17.05 + row * 0.72;
              stopDist = 0.32;
            } else if (zz > 16.05 && Math.abs(zx - -12.1) > 0.9) {
              tx = -12.1;
              tz = 16.85;
              stopDist = 0.3;
            } else {
              tx = -12.1;
              tz = 14.9;
              stopDist = 0.3;
            }
          } else {
            // Both outside yard: steer around fence if fence separates zombie and player
            if (zz < 3.55 && playerZ > 16.15 && zx > -15.8 && zx < -3.5) {
              tx = zx < -9.7 ? -16.6 : -2.7;
              tz = 2.5;
              stopDist = 0.35;
            } else if (zz > 16.2 && playerZ < 3.65 && zx > -15.8 && zx < -3.5) {
              tx = zx < -9.7 ? -16.6 : -2.7;
              tz = 17.5;
              stopDist = 0.35;
            } else {
              tx = playerX;
              tz = playerZ;
            }
          }
        }

        const dxz = tx - zx;
        const dzz = tz - zz;
        const dist = Math.hypot(dxz, dzz);
        let zMoving = false;
        if (dist > stopDist) {
          const step = Math.min(dist - stopDist * 0.8, z.speed * dt);
          z.mesh.position.x += (dxz / dist) * step;
          z.mesh.position.z += (dzz / dist) * step;
          zMoving = true;
        }

        resolveZombieObstacles(z.mesh.position);

        // Door knocking when pounding outside cabin door
        const atCabinDoor = Math.hypot(z.mesh.position.x - -7.35, z.mesh.position.z - 8.95) < 1.35;
        if (atCabinDoor) {
          z.knockTimer -= dt;
          if (z.knockTimer <= 0) {
            z.knockTimer = 3.2 + Math.random() * 2.5;
            zombieDoorKnock = true;
          }
        }

        const faceX = zMoving ? dxz : playerX - z.mesh.position.x;
        const faceZ = zMoving ? dzz : playerZ - z.mesh.position.z;
        if (Math.hypot(faceX, faceZ) > 0.02) {
          z.mesh.rotation.y = lerpAngle(z.mesh.rotation.y, Math.atan2(faceX, faceZ), Math.min(1, dt * 8));
        }
        animateHumanoid(
          z.rig,
          atCabinDoor && !zMoving ? 'zombie_knock' : 'zombie',
          elapsedSec * 5.6 + z.phase,
          zMoving ? 1 : 0.35,
          elapsedSec,
        );
        const pd = Math.hypot(playerX - z.mesh.position.x, playerZ - z.mesh.position.z);
        if (pd < nearestZombieDist) nearestZombieDist = pd;
      }

      // Soft pairwise separation so zombies gather as a visible crowd near the gate rather than overlapping
      for (let i = 0; i < stationZombies.length; i++) {
        const a = stationZombies[i];
        if (a.state !== 'walking') continue;
        for (let j = i + 1; j < stationZombies.length; j++) {
          const b = stationZombies[j];
          if (b.state !== 'walking') continue;
          const dx = b.mesh.position.x - a.mesh.position.x;
          const dz = b.mesh.position.z - a.mesh.position.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.001 && d < 0.72) {
            const push = (0.72 - d) * 0.45;
            const nx = dx / d;
            const nz = dz / d;
            a.mesh.position.x -= nx * push;
            a.mesh.position.z -= nz * push;
            b.mesh.position.x += nx * push;
            b.mesh.position.z += nz * push;
          }
        }
        resolveZombieObstacles(a.mesh.position);
      }

      if (zombieMoanCooldown <= 0 && nearestZombieDist < 28) {
        zombieMoanCooldown = 2.6 + Math.random() * 2.4;
        zombieMoanDist = Math.max(0.25, Math.min(1.0, 1 - nearestZombieDist / 30));
      }
    }

    // 9. August Daily Event Animations (only active for matching day)
    const pushNpcOut = (pos: THREE.Vector3, r: number, minX: number, maxX: number, minZ: number, maxZ: number) => {
      const cx = Math.max(minX, Math.min(maxX, pos.x));
      const cz = Math.max(minZ, Math.min(maxZ, pos.z));
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) return;
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        pos.x += (dx / d) * (r - d);
        pos.z += (dz / d) * (r - d);
      } else {
        pos.z = pos.z > (minZ + maxZ) * 0.5 ? maxZ + r : minZ - r;
      }
    };

    if (lightningTimer > 0) {
      lightningTimer = Math.max(0, lightningTimer - dt);
      aug3LightningBolt.visible = lightningTimer > 0;
      lightningMat.opacity = Math.min(1, lightningTimer / 0.12);
    }

    if (activeAugustDay === 2) {
      animateHumanoid(vdvRig, 'supine', elapsedSec * 1.2, 0.55, elapsedSec);
      vdvRig.bodyPivot.position.y += Math.sin(elapsedSec * 1.8) * 0.006;
      bottleGroup.rotation.z = -0.65 + Math.sin(elapsedSec * 1.4) * 0.07;
    } else if (activeAugustDay === 3) {
      if (pwScreamerCooldown > 0) pwScreamerCooldown = Math.max(0, pwScreamerCooldown - dt);
      const dxPw = playerX - PW_BASE_X;
      const dzPw = playerZ - PW_BASE_Z;
      const distPw = Math.hypot(dxPw, dzPw);
      if (distPw < 2.65 && pwScreamerCooldown <= 0) {
        pwScreamerTimer = 1.85;
        pwScreamerCooldown = 10.0;
        pennywiseScreamerTriggered = true;
      }

      if (pwScreamerTimer > 0) {
        pwScreamerTimer = Math.max(0, pwScreamerTimer - dt);
        const lungeT = Math.sin(Math.min(1, (1.85 - pwScreamerTimer) / 0.25) * (Math.PI * 0.5));
        const safeD = Math.max(0.01, distPw);
        const lungeDist = Math.min(0.9, Math.max(0, distPw - 1.15)) * lungeT;
        aug3Group.position.set(
          PW_BASE_X + (dxPw / safeD) * lungeDist,
          Math.abs(Math.sin(elapsedSec * 28)) * 0.05,
          PW_BASE_Z + (dzPw / safeD) * lungeDist,
        );
        const bodyYaw = Math.atan2(dxPw, dzPw);
        aug3Group.rotation.y = bodyYaw;
        pwHeadPivot.rotation.set(
          Math.sin(elapsedSec * 36) * 0.16,
          Math.sin(elapsedSec * 44) * 0.22,
          Math.cos(elapsedSec * 38) * 0.25,
        );
        pwArmLeft.shoulderPivot.rotation.set(-1.35 + Math.sin(elapsedSec * 22) * 0.18, 0, -0.32);
        pwArmLeft.elbowPivot.rotation.set(-0.18, 0, 0);
        pwArmRight.shoulderPivot.rotation.set(-1.28 - Math.sin(elapsedSec * 22) * 0.18, 0, 0.3);
        pwArmRight.elbowPivot.rotation.set(-0.2, 0, 0);
        pwScreamerMaw.visible = true;
        pwEyeMat.color.setHex(0xff1a1a);
      } else {
        aug3Group.position.set(PW_BASE_X, 0, PW_BASE_Z);
        aug3Group.rotation.y = lerpAngle(aug3Group.rotation.y, 0, Math.min(1, dt * 4));
        const headLookYaw = Math.atan2(dxPw, dzPw);
        pwHeadPivot.rotation.set(0, THREE.MathUtils.clamp(headLookYaw, -0.95, 0.95), 0);
        pwArmLeft.shoulderPivot.rotation.set(-0.08, 0, -0.16);
        pwArmLeft.elbowPivot.rotation.set(-0.22, 0, 0);
        pwArmRight.shoulderPivot.rotation.set(-0.68, 0, 0.2);
        pwArmRight.elbowPivot.rotation.set(-0.42, 0, 0);
        pwScreamerMaw.visible = false;
        pwEyeMat.color.setHex(0xfacc15);
      }
      // Keep balloon buoyant upright above the right gloved hand
      pwBalloonPivot.rotation.set(
        -pwArmRight.shoulderPivot.rotation.x - pwArmRight.elbowPivot.rotation.x + Math.cos(elapsedSec * 1.15) * 0.055,
        0,
        -pwArmRight.shoulderPivot.rotation.z + Math.sin(elapsedSec * 1.55) * 0.075,
      );
    } else if (activeAugustDay === 4) {
      for (let i = 0; i < MOSQUITO_COUNT; i++) {
        const s = mosquitoSeeds[i];
        const t = elapsedSec * s.spd + s.ph;
        const mx = s.ax + Math.sin(t) * s.rx + Math.cos(t * 1.7) * 0.25;
        const my = Math.max(0.7, Math.min(2.65, s.ay + Math.sin(t * 2.3) * s.ry));
        let mz = s.az + Math.cos(t * 0.9) * s.rz + Math.sin(t * 1.9) * 0.25;

        // Strictly exclude cabin interior [-10.1, -4.2] x [3.9, 8.8]
        if (mx > -10.1 && mx < -4.2 && mz > 3.9 && mz < 8.8) {
          mz = mz > 6.35 ? 9.15 : 3.55;
        }

        _mosDummy.position.set(mx, my, mz);
        _mosDummy.rotation.set(Math.sin(t * 3) * 0.25, t + Math.PI * 0.5, 0);
        _mosDummy.scale.setScalar(1);
        _mosDummy.updateMatrix();
        aug4MosquitoMesh.setMatrixAt(i, _mosDummy.matrix);

        _mosDummy.position.set(mx, my + 0.015, mz);
        _mosDummy.rotation.set(0, _mosDummy.rotation.y, Math.sin(elapsedSec * 45 + i) * 0.35);
        _mosDummy.updateMatrix();
        aug4WingMesh.setMatrixAt(i, _mosDummy.matrix);
      }
      aug4MosquitoMesh.instanceMatrix.needsUpdate = true;
      aug4WingMesh.instanceMatrix.needsUpdate = true;
    } else if (activeAugustDay === 5) {
      for (let sIdx = 0; sIdx < aug5Spiders.length; sIdx++) {
        const sp = aug5Spiders[sIdx];
        const t = elapsedSec * sp.speed + sp.phase;
        if (sp.isGiant) {
          const nx = sp.baseX + Math.sin(t) * sp.patrolR;
          const nz = sp.baseZ + Math.cos(t * 0.8) * sp.patrolR;
          sp.root.position.set(nx, Math.abs(Math.sin(t * 2.2)) * 0.14, nz);
          const targetYaw = Math.atan2(playerX - nx, playerZ - nz);
          sp.root.rotation.y = lerpAngle(sp.root.rotation.y, targetYaw, Math.min(1, dt * 1.2));
        } else {
          const nx = sp.baseX + Math.cos(t) * sp.patrolR;
          let nz = sp.baseZ + Math.sin(t * 1.3) * sp.patrolR;
          if (nx > -10.3 && nx < -4.1 && nz > 3.8 && nz < 8.9) {
            nz = nz > 6.35 ? 9.1 : 3.6;
          }
          const dx = nx - sp.root.position.x;
          const dz = nz - sp.root.position.z;
          sp.root.position.set(nx, Math.abs(Math.sin(t * 3.5)) * 0.025, nz);
          if (Math.hypot(dx, dz) > 0.002) {
            sp.root.rotation.y = Math.atan2(dx, dz);
          }
        }
        const legSpeed = sp.isGiant ? 4.2 : 11.5;
        for (let li = 0; li < sp.legs.length; li++) {
          const swing = Math.sin(elapsedSec * legSpeed + sp.phase + li * 1.25) * 0.22;
          sp.legs[li].rotation.z = swing;
        }
      }
    } else if (activeAugustDay === 6) {
      if (aug6Phase === 'firing') {
        aug6FireworkTime += dt;
        const salvoIdx = Math.floor(aug6FireworkTime / 1.45);
        if (salvoIdx > aug6FireworkSalvoIndex && aug6FireworkTime < 13.8) {
          aug6FireworkSalvoIndex = salvoIdx;
          fireworkPop = true;
        }

        aug6SparksMesh.visible = true;
        for (let i = 0; i < AUG6_SPARK_COUNT; i++) {
          const sp = fwSparkDirs[i];
          const [cx, cz] = aug6ClusterCenters[sp.cluster];
          const cy = 19 + (sp.cluster % 2) * 3.5;
          const localCycle = (aug6FireworkTime + sp.phaseOff) % 2.1;
          if (localCycle < 0.45) {
            // Rising rocket streak
            const rise = localCycle / 0.45;
            _fwDummy.position.set(cx + (i % 5 - 2) * 0.25, 2 + rise * (cy - 2), cz);
            _fwDummy.scale.set(0.35, 1.5, 0.35);
          } else {
            // Expanding starburst bloom with gravity droop
            const burst = (localCycle - 0.45) / 1.65;
            const r = burst * 11.5;
            const droop = burst * burst * 5.2;
            _fwDummy.position.set(
              cx + sp.dx * r,
              Math.max(1.2, cy + sp.dy * r - droop),
              cz + sp.dz * r,
            );
            const sc = Math.max(0.01, (1 - burst * 0.85) * 1.15);
            _fwDummy.scale.setScalar(sc);
          }
          _fwDummy.updateMatrix();
          aug6SparksMesh.setMatrixAt(i, _fwDummy.matrix);
        }
        aug6SparksMesh.instanceMatrix.needsUpdate = true;

        if (aug6FireworkTime >= 14.5) {
          aug6Phase = 'exploded';
          aug6ExplosionFlash = 2.0;
          aug6SparksMesh.visible = false;
          setVillageHutsRuined(true);
          villageExploded = true;
        }
      }

      if (aug6Phase === 'exploded') {
        if (aug6ExplosionFlash > 0) {
          aug6ExplosionFlash = Math.max(0, aug6ExplosionFlash - dt);
          const p = 1 - aug6ExplosionFlash / 2.0;
          const r = 1.8 + Math.sin(Math.min(1, p * 1.8) * Math.PI * 0.5) * 9.5;
          fireballMat.opacity = Math.max(0, (1 - p) * 0.88);
          fireballCoreMat.opacity = Math.max(0, (1 - p * 1.25) * 0.95);
          aug6Fireballs.forEach(({ outer, inner }) => {
            outer.visible = aug6ExplosionFlash > 0;
            inner.visible = aug6ExplosionFlash > 0.35;
            outer.scale.set(r * 1.25, r * 0.95, r * 1.25);
            inner.scale.setScalar(r * 0.65);
          });
        } else {
          aug6Fireballs.forEach(({ outer, inner }) => {
            outer.visible = false;
            inner.visible = false;
          });
        }

        for (let i = 0; i < aug6SmokePuffs.length; i++) {
          const p = aug6SmokePuffs[i];
          const cyc = (elapsedSec * 0.24 + p.phase) % 1;
          p.mesh.visible = true;
          p.mesh.position.set(
            p.cx + Math.sin(elapsedSec * 0.9 + p.sway) * (0.9 + cyc * 1.8),
            2.2 + cyc * 14.5,
            p.cz + Math.cos(elapsedSec * 0.75 + p.sway) * 0.9,
          );
          const sc = (0.75 + cyc * 1.85) * (cyc > 0.8 ? (1 - cyc) / 0.2 : 1);
          p.mesh.scale.setScalar(Math.max(0.05, sc));
        }
      }
    } else if (activeAugustDay === 7) {
      let minPester = Infinity;
      const playerInsideCabinG =
        playerX > -9.6 && playerX < -4.8 && playerZ > 4.4 && playerZ < 8.4;

      for (let i = 0; i < aug7Npcs.length; i++) {
        const npc = aug7Npcs[i];
        if (!npc.alive) continue;
        let tx = npc.wpX;
        let tz = npc.wpZ;
        let stopDist = 0.4;

        if (npc.pesterer) {
          tx = playerInsideCabinG ? -7.35 : playerX + Math.cos(npc.phase) * 0.85;
          tz = playerInsideCabinG ? 9.15 : playerZ + Math.sin(npc.phase) * 0.85;
          stopDist = 1.05;
        } else {
          npc.wpTimer -= dt;
          if (npc.wpTimer <= 0 || Math.hypot(npc.wpX - npc.root.position.x, npc.wpZ - npc.root.position.z) < 0.6) {
            npc.wpTimer = 3.5 + Math.random() * 4.5;
            npc.wpX = npc.homeX + (Math.random() - 0.5) * 12;
            npc.wpZ = npc.homeZ + (Math.random() - 0.5) * 12;
          }
          tx = npc.wpX;
          tz = npc.wpZ;
        }

        const dx = tx - npc.root.position.x;
        const dz = tz - npc.root.position.z;
        const dist = Math.hypot(dx, dz);
        let npcMoving = false;
        if (dist > stopDist) {
          const step = Math.min(dist - stopDist * 0.6, npc.speed * dt);
          npc.root.position.x += (dx / dist) * step;
          npc.root.position.z += (dz / dist) * step;
          npcMoving = true;
        }

        // Keep out of cabin interior & respect closed privatization gate
        pushNpcOut(npc.root.position, 0.38, -9.85, -4.55, 4.1, 8.45);
        if (hasPrivatizedFence && !yardGateOpenTarget) {
          pushNpcOut(npc.root.position, 0.38, -15.35, -4.0, 3.45, 16.35);
        }

        const yawX = npcMoving ? dx : playerX - npc.root.position.x;
        const yawZ = npcMoving ? dz : playerZ - npc.root.position.z;
        if (Math.hypot(yawX, yawZ) > 0.02) {
          npc.root.rotation.y = lerpAngle(npc.root.rotation.y, Math.atan2(yawX, yawZ), Math.min(1, dt * 8));
        }
        animateHumanoid(
          npc.rig,
          npcMoving ? 'walk' : 'idle',
          elapsedSec * (npc.pesterer ? 7.6 : 5.4) + npc.phase,
          npcMoving ? 1 : 0.5,
          elapsedSec,
        );

        if (npc.pesterer) {
          const pd = Math.hypot(playerX - npc.root.position.x, playerZ - npc.root.position.z);
          if (pd < minPester) minPester = pd;
        }
      }
      if (minPester < Infinity) {
        nearestPesterDist = minPester;
      }
    } else if (activeAugustDay === 8) {
      let minGooseDist = Infinity;
      for (let i = 0; i < aug8Geese.length; i++) {
        const g = aug8Geese[i];
        if (!g.alive) continue;
        g.wpTimer -= dt;
        if (g.wpTimer <= 0 || Math.hypot(g.wpX - g.root.position.x, g.wpZ - g.root.position.z) < 0.5) {
          g.wpTimer = 2.4 + Math.random() * 3.5;
          g.wpX = g.homeX + (Math.random() - 0.5) * 9.5;
          g.wpZ = g.homeZ + (Math.random() - 0.5) * 9.5;
          if (g.wpX > -10.1 && g.wpX < -4.2 && g.wpZ > 3.9 && g.wpZ < 8.7) {
            g.wpZ = 10.2;
          }
          if (hasPrivatizedFence && g.wpX >= -15.6 && g.wpX <= -3.8 && g.wpZ >= 3.2 && g.wpZ <= 16.6) {
            g.wpX = g.homeX;
            g.wpZ = g.homeZ;
          }
        }
        const dx = g.wpX - g.root.position.x;
        const dz = g.wpZ - g.root.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.25) {
          const step = Math.min(dist, g.speed * dt);
          g.root.position.x += (dx / dist) * step;
          g.root.position.z += (dz / dist) * step;
          g.root.rotation.y = lerpAngle(g.root.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 7));
        }

        // Prevent geese from walking through cabin walls, picket fence, or privatized yard fences
        const preX = g.root.position.x;
        const preZ = g.root.position.z;
        pushNpcOut(g.root.position, 0.44, -9.95, -4.45, 4.0, 8.55);
        if (hasPicketFence) {
          pushNpcOut(g.root.position, 0.4, -12.05, -11.75, 8.7, 13.3);
        }
        if (hasPrivatizedFence) {
          pushNpcOut(g.root.position, 0.44, -15.4, -15.0, 3.45, 16.35); // West fence
          pushNpcOut(g.root.position, 0.44, -15.4, -4.0, 3.4, 3.8); // North fence
          pushNpcOut(g.root.position, 0.44, -4.35, -3.95, 3.45, 16.35); // East fence
          pushNpcOut(g.root.position, 0.44, -15.4, -13.25, 16.0, 16.4); // South-left fence
          pushNpcOut(g.root.position, 0.44, -10.95, -4.0, 16.0, 16.4); // South-right fence
          if (!yardGateOpenTarget) {
            pushNpcOut(g.root.position, 0.44, -15.4, -4.0, 3.45, 16.35); // Closed yard perimeter
          }
        }
        if (Math.abs(g.root.position.x - preX) > 0.005 || Math.abs(g.root.position.z - preZ) > 0.005) {
          g.wpTimer = Math.min(g.wpTimer, 0.2);
        }

        const waddle = Math.sin(elapsedSec * 14 + g.phase);
        g.legL.rotation.x = waddle * 0.45;
        g.legR.rotation.x = -waddle * 0.45;
        const flap = 0.28 + Math.abs(Math.sin(elapsedSec * 12 + g.phase)) * 0.72;
        g.wingL.rotation.z = flap;
        g.wingR.rotation.z = -flap;
        g.neck.rotation.x = 0.14 + Math.sin(elapsedSec * 5 + g.phase) * 0.18;
        g.root.position.y = 0.01 + Math.abs(waddle) * 0.03;

        const dPlayer = Math.hypot(playerX - g.root.position.x, playerZ - g.root.position.z);
        if (dPlayer < minGooseDist) minGooseDist = dPlayer;
      }
      aug8HonkTimer -= dt;
      if (aug8HonkTimer <= 0 && minGooseDist < 22) {
        aug8HonkTimer = 2.0 + Math.random() * 2.5;
        gooseHonkProx = Math.max(0.18, Math.min(1, 1 - minGooseDist / 24));
      }
    } else if (activeAugustDay === 9) {
      let minBabkaDist = Infinity;
      for (let i = 0; i < aug9Babkas.length; i++) {
        const b = aug9Babkas[i];
        if (!b.alive) continue;
        const nx = b.baseX + Math.sin(elapsedSec * 0.7 + b.phase) * 0.42;
        const nz = b.baseZ + Math.cos(elapsedSec * 0.55 + b.phase) * 0.35;
        b.mesh.position.set(nx, 0.01, nz);
        const yaw = Math.atan2(playerX - nx, playerZ - nz);
        b.mesh.rotation.y = lerpAngle(b.mesh.rotation.y, yaw, Math.min(1, dt * 4.5));
        animateHumanoid(b.rig, 'babka', elapsedSec * 2.5 + b.phase, 0.45, elapsedSec);
        const dPlayer = Math.hypot(playerX - b.mesh.position.x, playerZ - b.mesh.position.z);
        if (dPlayer < minBabkaDist) minBabkaDist = dPlayer;
      }
      aug9GruntTimer -= dt;
      if (aug9GruntTimer <= 0 && minBabkaDist < 17) {
        aug9GruntTimer = 2.8 + Math.random() * 2.8;
        babkaGruntProx = Math.max(0.2, Math.min(1, 1 - minBabkaDist / 18));
      }
    } else if (activeAugustDay === 10) {
      const distChurch = Math.hypot(playerX - CHURCH_X, playerZ - CHURCH_Z);
      churchChoirProx = Math.max(0, Math.min(1, 1 - (distChurch - 6) / 28));
      churchLight.intensity = 2.25 + Math.sin(elapsedSec * 9.5) * 0.22 + Math.cos(elapsedSec * 15) * 0.12;
      for (let i = 0; i < churchFlames.length; i++) {
        const cf = churchFlames[i];
        cf.mesh.scale.set(
          0.9 + Math.sin(elapsedSec * 14 + cf.phase) * 0.14,
          0.9 + Math.cos(elapsedSec * 18 + cf.phase) * 0.22,
          0.9 + Math.sin(elapsedSec * 14 + cf.phase) * 0.14,
        );
      }
      let minBabkaDist = Infinity;
      for (let i = 0; i < aug10Npcs.length; i++) {
        const n = aug10Npcs[i];
        if (!n.alive) continue;
        animateHumanoid(n.rig, n.role, elapsedSec * 1.9 + n.phase, 0.32, elapsedSec);
        if (n.isBabka) {
          const d = Math.hypot(playerX - n.mesh.position.x, playerZ - n.mesh.position.z);
          if (d < minBabkaDist) minBabkaDist = d;
        }
      }
      aug10BabkaTimer -= dt;
      if (aug10BabkaTimer <= 0 && minBabkaDist < 10) {
        aug10BabkaTimer = 4.5 + Math.random() * 3.5;
        babkaGruntProx = Math.max(0.18, Math.min(0.7, 1 - minBabkaDist / 11));
      }
    } else if (activeAugustDay === 11) {
      const wolfYaw = Math.atan2(playerX - aug11WolfGroup.position.x, playerZ - aug11WolfGroup.position.z);
      aug11WolfGroup.rotation.y = lerpAngle(aug11WolfGroup.rotation.y, wolfYaw, Math.min(1, dt * 4));
      wolfBodyPivot.position.y = 0.56 + Math.sin(elapsedSec * 3.8) * 0.014;
      wolfHeadPivot.rotation.x = Math.sin(elapsedSec * 2.2) * 0.08;
      wolfHeadPivot.rotation.z = Math.sin(elapsedSec * 1.4) * 0.06;
      wolfTailPivot.rotation.z = Math.sin(elapsedSec * 2.5) * 0.12;
      if (sunWolfMesh.visible) {
        sunWolfMesh.lookAt(playerX, 1.6, playerZ);
      }
    } else if (activeAugustDay === 13) {
      for (let i = 0; i < aug13Cows.length; i++) {
        const c = aug13Cows[i];
        const ang = c.baseAngle + elapsedSec * c.orbitSpd;
        c.root.position.set(
          Math.cos(ang) * c.baseR,
          c.baseY + Math.sin(elapsedSec * 0.9 + c.phase) * 1.4,
          Math.sin(ang) * c.baseR,
        );
        c.root.rotation.x = Math.sin(elapsedSec * c.spinX + c.phase) * 0.35;
        c.root.rotation.y += dt * c.spinY;
        c.root.rotation.z = Math.cos(elapsedSec * c.spinZ + c.phase) * 0.28;
      }
      aug13MooTimer -= dt;
      if (aug13MooTimer <= 0) {
        aug13MooTimer = 5.2 + Math.random() * 4.5;
        cowMooTrigger = true;
      }
    }

    return {
      postmanArrivedAtDoor,
      postmanFinishedLeaving,
      zombieDoorKnock,
      zombieMoanDist,
      pennywiseScreamerTriggered,
      fireworkPop,
      villageExploded,
      nearestPesterDist,
      gooseHonkProx,
      babkaGruntProx,
      churchChoirProx,
      cowMooTrigger,
    };
  };

  const setSunVisual = (sunPos: THREE.Vector3, sunVisibility: number, duskFactor: number) => {
    const vis = Math.max(0, Math.min(1, sunVisibility));
    sunGroup.visible = vis > 0.02;
    if (!sunGroup.visible) return;
    sunGroup.position.copy(sunPos);
    const isWolfSun = activeAugustDay === 11;
    sunCore.visible = !isWolfSun;
    sunWolfMesh.visible = isWolfSun;
    sunCoreMat.color.copy(_sunCoreDayCol).lerp(_sunCoreDuskCol, duskFactor * 0.65).multiplyScalar(1.65);
    sunCoronaMat.color.copy(_sunCoronaDayCol).lerp(_sunCoronaDuskCol, duskFactor * 0.75);
    sunCoreMat.opacity = 0.96 * vis;
    sunCoronaMat.opacity = (isWolfSun ? 0.48 : 0.36) * vis;
    sunHaloMat.opacity = (isWolfSun ? 0.22 : 0.14) * vis;
    sunWolfMat.opacity = Math.min(1, vis * 1.15);
    if (isWolfSun) {
      sunWolfMesh.lookAt(0, 1.6, 0);
    }
  };

  scene.add(group);

  return {
    group,
    clickables,
    horizonMaterial,
    sunLight,
    hemiLight,
    ambientLight,
    streetLampLight,
    crossingBulbMatA,
    crossingBulbMatB,
    rebuildDogProps,
    rebuildYardUpgrades,
    updateGardenPlotsVisuals,
    setBbqCooking,
    setMushroomVisible,
    setDogFedVisual,
    setDogKibbleLevel,
    setPostmanState,
    setEerieNoteVisible,
    setBabaykaState,
    setYardGateOpen,
    setBanyaDoorOpen,
    kickDogBall,
    setSunVisual,
    setBearMode,
    setZombieInvasion,
    setAugustDay,
    triggerLightning,
    startAug6Fireworks,
    resetAug6VillageState,
    isAug6Exploded,
    shootWireBird,
    shootZombie,
    shootAugNpc,
    updateWeatherAndDog,
    dispose: () => {
      scene.remove(sunGroup);
      dogDynDisposables.forEach((d) => d.dispose());
      yardDynDisposables.forEach((d) => d.dispose());
      disposables.forEach((d) => d.dispose());
    },
  };
}
