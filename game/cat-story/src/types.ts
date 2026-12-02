import type * as THREE from 'three';

export type GameScreenState = 'start' | 'playing' | 'paused' | 'barn_choice' | 'victory' | 'gameover';

export type GameLevel = 1 | 2 | 3 | 4 | 5;

export type RouteChoice = 'morning' | 'night_rain';

export type EndingType = 'good' | 'bad' | null;

export type RetroResolution = '320x240' | '480x360' | '640x480';

export interface RetroSettings {
  resolution: RetroResolution;
  vertexJitter: boolean;
  affineTextures: boolean;
  ditherIntensity: number; // 0..1.5
  crtNoise: number; // 0..1
  brightness: number; // 0.75..3.5
}

export type RoomZone = 'bedroom' | 'living' | 'kitchen' | 'bathroom' | 'outside';

export type OwnerState = 'sleeping' | 'patrol' | 'feeding' | 'chasing' | 'cleaning' | 'clean_cage';

export interface AABBCollider {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  hidingSpot?: 'bed' | 'sofa' | 'high';
  surface?: 'wood' | 'tile';
  disabled?: boolean;
  blocksOwner?: boolean;
}

export interface HidingZone {
  id: string;
  type: 'under_bed' | 'under_sofa' | 'high_perch';
  label: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface DoorObject {
  id: string;
  name: string;
  pivot: THREE.Group;
  hingePos: THREE.Vector3;
  closedAngle: number;
  openAngle: number;
  currentAngle: number;
  isOpen: boolean;
  collider: AABBCollider;
  center: THREE.Vector3;
  axis: 'x' | 'z';
  width: number;
}

export type PropMaterialType = 'ceramic' | 'book' | 'plastic';

export interface KnockableProp {
  id: string;
  mesh: THREE.Group;
  homePos: THREE.Vector3;
  homeRot: THREE.Euler;
  velocity: THREE.Vector3;
  angularVelocity: THREE.Vector3;
  radius: number;
  halfHeight: number;
  isKnocked: boolean;
  hasHitFloor: boolean;
  isResting: boolean;
  materialType: PropMaterialType;
  surfaceY: number;
}

export interface TunnelSystem {
  cells: Set<string>;
  cellSize: number;
  group: THREE.Group;
  shaftDepth: number; // 0..1.35m initial drop down from litter box
  exitPos: THREE.Vector3 | null;
  exits: THREE.Vector3[];
  hasExitedHouse: boolean;
  reset: () => void;
  ensureCell: (gx: number, gz: number) => boolean;
  isWalkableUnderground: (x: number, z: number) => boolean;
  isOutsideHouseFootprint: (x: number, z: number) => boolean;
  worldToGrid: (x: number, z: number) => { gx: number; gz: number };
  gridToWorld: (gx: number, gz: number) => { x: number; z: number };
}

export interface LitterState {
  hasPoop: boolean;
  digProgress: number;
  digRequired: number;
  poopMesh: THREE.Group;
  litterCenter: THREE.Vector3;
  sandBed: THREE.Mesh;
  dirtRim: THREE.Mesh;
}

export interface CageState {
  center: THREE.Vector3;
  entryPoint: THREE.Vector3;
  ownerStandPoint: THREE.Vector3;
  doorPivot: THREE.Group;
  doorCollider: AABBCollider;
  isOpen: boolean;
  stinkLevel: number; // 0..100
  poopMesh: THREE.Group;
  stinkParticles: THREE.Group;
  setDoorOpen: (open: boolean) => void;
}

export interface BowlState {
  kibbleLevel: number; // 0..100
  kibbleMesh: THREE.Mesh;
  position: THREE.Vector3;
}

export interface ScratchSpot {
  id: string;
  name: string;
  position: THREE.Vector3;
  radius: number;
  isForbidden: boolean;
}

export interface CatNeeds {
  satiety: number; // 100 = full, <=20 hungry warning, <=10 slow speed, <=5 critical, 0 death
  energy: number;
  bladder: number; // 100 = comfortable, <=10 can poop
}

export interface HudSnapshot {
  screen: GameScreenState;
  level: GameLevel;
  satiety: number;
  energy: number;
  bladder: number;
  ownerIrritation: number;
  ownerState: OwnerState;
  tunnelCellsCount: number;
  isUnderground: boolean;
  isOutside: boolean;
  isDigging: boolean;
  digBlockedByOwner: boolean;
  isInCage: boolean;
  cageStink: number;
  cageDoorOpen: boolean;
  cageDoorTimer: number;
  captureFlash: boolean;
  bloodSplatter: number;
  isCrouching: boolean;
  isSleeping: boolean;
  isMeowingLoud: boolean;
  hungryWarning: boolean;
  starvingCritical: boolean;
  escapeTimeSec: number;
  cageCount: number;
  miceCaught: number;
  miceTotal: number;
  returningToBarn: boolean;
  dogDanger: boolean;
  kittensRescued: number;
  kittensTotal: number;
  bloodFound: boolean;
  level3Chasing: boolean;
  level4Mode: RouteChoice;
  kittensFollowing: number;
  meadowKittensReturned: number;
  meadowKittensTotal: number;
  allKittensAtPicnic: boolean;
  meadowBadMode: boolean;
  endingType: EndingType;
  gameOverReason: 'starvation' | 'dog' | 'bogeyman' | null;
  prompt: {
    key: string;
    text: string;
    secondaryKey?: string;
    secondaryText?: string;
  } | null;
  toast: string | null;
  pointerLocked: boolean;
}
