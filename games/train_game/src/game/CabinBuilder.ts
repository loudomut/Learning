import * as THREE from 'three';
import {
  formatShortAugustDate,
  getAugustCalendarNote,
  getAugustDay,
  getWeekdayName,
} from './calendar';
import { localizeTrainCode, localizeTrainRoute } from './schedule';
import {
  createBrushedMetalBumpTexture,
  createBrushedMetalTexture,
  createConcreteSlabBumpTexture,
  createConcreteSlabTexture,
  createFloorTileBumpTexture,
  createFloorTileTexture,
  createLightConeTexture,
  createPixelLandscapeTexture,
  createPlasticBumpTexture,
  createPlasticTexture,
  createRadioDialTexture,
  createSoftGlowPoolTexture,
  createSteamPuffTexture,
  createWallBumpTexture,
  createWallTexture,
  createWoodBumpTexture,
  createWoodTexture,
} from './ProceduralTextures';
import {
  GardenCropKind,
  GardenPlotState,
  HomesteadTask,
  HomesteadTaskKind,
  InteractiveTarget,
  Language,
  RadioStation,
  ScheduledTrain,
  ShashlikOrder,
  UpgradeLevels,
} from './types';

export interface MonitorHomesteadInfo {
  plots: GardenPlotState[];
  basketCrops: number;
  basketMushrooms: number;
  tasks: HomesteadTask[];
  shashlikOrder?: ShashlikOrder;
}

export interface CabinRig {
  group: THREE.Group;
  clickables: THREE.Object3D[];
  rebuildDynamicProps: (upgrades: UpgradeLevels) => void;
  updateBarrierConsole: (isDown: boolean, progress: number) => void;
  updateMonitorScreen: (
    dayCount: number,
    formattedTime: string,
    isWeekend: boolean,
    schedule: ScheduledTrain[],
    alertText: string | null,
    lang?: Language,
    tracksRemoved?: boolean,
    homestead?: MonitorHomesteadInfo,
  ) => void;
  updateClockScreen: (dayCount: number, formattedTime: string, lang?: Language) => void;
  updateCalendarScreen: (dayCount: number, lang?: Language) => void;
  updateLighting: (isNight: boolean, comfortLevel: number) => void;
  setFridgeOpen: (open: boolean) => void;
  setExteriorDoorOpen: (open: boolean) => void;
  setBathroomDoorOpen: (open: boolean) => void;
  setTrapdoorOpen: (open: boolean) => void;
  setRadioStation: (station: RadioStation) => void;
  setCoffeeState: (state: 'idle' | 'brewing' | 'ready') => void;
  setDeskFanOn: (on: boolean) => void;
  setCabinLightOn: (on: boolean) => void;
  setPhoneRinging: (ringing: boolean) => void;
  triggerDuckSquish: () => void;
  triggerGuitarPlay: () => void;
  setSniperPropVisible: (visible: boolean) => void;
  updateAnimations: (dt: number, playerPos: THREE.Vector3) => void;
  dispose: () => void;
}

export function buildCabin(scene: THREE.Scene, maxAnisotropy = 4): CabinRig {
  const group = new THREE.Group();
  const staticDisposables: { dispose: () => void }[] = [];
  let dynamicDisposables: { dispose: () => void }[] = [];
  const clickables: THREE.Object3D[] = [];

  const trackStatic = <T extends { dispose: () => void }>(item: T): T => {
    staticDisposables.push(item);
    return item;
  };

  // Expanded Cabin Bounds:
  // x in [-9.6, -4.7] (width 4.9m), z in [4.3, 8.3] (depth 4.0m)
  // Floor y = 0.15, Wall height = 2.7m (ceiling y = 2.85)
  const WALL_H = 2.7;
  const FLOOR_Y = 0.15;

  const outerWallTex = trackStatic(createConcreteSlabTexture(2, 1));
  outerWallTex.anisotropy = maxAnisotropy;
  const outerWallBump = trackStatic(createConcreteSlabBumpTexture(2, 1));
  outerWallBump.anisotropy = maxAnisotropy;
  const deskOakTex = trackStatic(createWoodTexture('oak', 0.65, 0.65, maxAnisotropy));
  const deskOakBump = trackStatic(createWoodBumpTexture(0.65, 0.65, maxAnisotropy));
  const doorOakTex = trackStatic(createWoodTexture('oak', 1.2, 1.8, maxAnisotropy));
  const doorOakBump = trackStatic(createWoodBumpTexture(1.2, 1.8, maxAnisotropy));
  const walnutTex = trackStatic(createWoodTexture('walnut', 2.4, 2.4, maxAnisotropy));
  const walnutBump = trackStatic(createWoodBumpTexture(2.4, 2.4, maxAnisotropy));
  const brushedSteelTex = trackStatic(createBrushedMetalTexture('#697382', 2.5, 2.5, maxAnisotropy));
  const brushedMetalBump = trackStatic(createBrushedMetalBumpTexture(2.5, 2.5, maxAnisotropy));
  const chromeTex = trackStatic(createBrushedMetalTexture('#d5dde8', 3.0, 3.0, maxAnisotropy));
  const darkPlasticTex = trackStatic(createPlasticTexture('#272c35', false, 3.5, 3.5, maxAnisotropy));
  const darkPlasticBump = trackStatic(createPlasticBumpTexture(false, 3.5, 3.5, maxAnisotropy));
  const knurlPlasticTex = trackStatic(createPlasticTexture('#1d222b', true, 4.0, 4.0, maxAnisotropy));
  const knurlPlasticBump = trackStatic(createPlasticBumpTexture(true, 4.0, 4.0, maxAnisotropy));
  const cableTex = trackStatic(createPlasticTexture('#15181e', true, 1.0, 12.0, maxAnisotropy));
  const cableBump = trackStatic(createPlasticBumpTexture(true, 1.0, 12.0, maxAnisotropy));

  const wallMat = trackStatic(new THREE.MeshStandardMaterial({ roughness: 0.88, bumpScale: 0.032, metalness: 0.0 }));
  const outerWallMat = trackStatic(
    new THREE.MeshStandardMaterial({
      color: 0xa2a9b2,
      map: outerWallTex,
      bumpMap: outerWallBump,
      bumpScale: 0.035,
      roughness: 0.9,
      metalness: 0.0,
    }),
  );
  const floorMat = trackStatic(new THREE.MeshStandardMaterial({ roughness: 0.68, bumpScale: 0.028, metalness: 0.05 }));
  const frameMat = trackStatic(
    new THREE.MeshStandardMaterial({
      color: 0x735238,
      map: doorOakTex,
      bumpMap: doorOakBump,
      bumpScale: 0.015,
      roughness: 0.74,
    }),
  );
  const ceilingMat = trackStatic(new THREE.MeshStandardMaterial({ color: 0x45454a, roughness: 0.9, metalness: 0.0 }));
  const doorMat = trackStatic(
    new THREE.MeshStandardMaterial({
      color: 0x9c724d,
      map: doorOakTex,
      bumpMap: doorOakBump,
      bumpScale: 0.018,
      roughness: 0.68,
    }),
  );
  const deskMat = trackStatic(
    new THREE.MeshStandardMaterial({
      color: 0xd4ad82,
      map: deskOakTex,
      bumpMap: deskOakBump,
      bumpScale: 0.014,
      roughness: 0.64,
      metalness: 0.03,
    }),
  );
  const walnutMat = trackStatic(
    new THREE.MeshStandardMaterial({
      color: 0xb88c62,
      map: walnutTex,
      bumpMap: walnutBump,
      bumpScale: 0.014,
      roughness: 0.54,
      metalness: 0.04,
    }),
  );
  const metalMat = trackStatic(
    new THREE.MeshStandardMaterial({
      color: 0x7b8696,
      map: brushedSteelTex,
      bumpMap: brushedMetalBump,
      bumpScale: 0.008,
      roughness: 0.36,
      metalness: 0.78,
    }),
  );
  const chromeMat = trackStatic(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      map: chromeTex,
      bumpMap: brushedMetalBump,
      bumpScale: 0.005,
      roughness: 0.22,
      metalness: 0.9,
    }),
  );
  const plasticDarkMat = trackStatic(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: darkPlasticTex,
      bumpMap: darkPlasticBump,
      bumpScale: 0.008,
      roughness: 0.56,
      metalness: 0.14,
    }),
  );
  const knurlPlasticMat = trackStatic(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: knurlPlasticTex,
      bumpMap: knurlPlasticBump,
      bumpScale: 0.012,
      roughness: 0.68,
      metalness: 0.08,
    }),
  );
  const cableMat = trackStatic(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: cableTex,
      bumpMap: cableBump,
      bumpScale: 0.01,
      roughness: 0.72,
      metalness: 0.08,
    }),
  );

  // Foundation plinth
  const plinthGeo = trackStatic(new THREE.BoxGeometry(5.2, 0.25, 4.3));
  const plinth = new THREE.Mesh(plinthGeo, outerWallMat);
  plinth.position.set(-7.15, 0.05, 6.3);
  group.add(plinth);

  // Floor
  const floorGeo = trackStatic(new THREE.BoxGeometry(4.9, 0.06, 4.0));
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(-7.15, FLOOR_Y, 6.3);
  group.add(floorMesh);

  // Ceiling & pitched roof
  const ceilingGeo = trackStatic(new THREE.BoxGeometry(5.1, 0.14, 4.2));
  const ceilingMesh = new THREE.Mesh(ceilingGeo, ceilingMat);
  ceilingMesh.position.set(-7.15, FLOOR_Y + WALL_H + 0.05, 6.3);
  const roofGeo = trackStatic(new THREE.ConeGeometry(3.85, 1.05, 4));
  const roofMat = trackStatic(new THREE.MeshStandardMaterial({ color: 0x3b4248, roughness: 0.78 }));
  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.rotation.y = Math.PI / 4;
  roofMesh.position.set(-7.15, FLOOR_Y + WALL_H + 0.62, 6.3);
  group.add(ceilingMesh, roofMesh);

  const addWallBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material = wallMat,
  ) => {
    const geo = trackStatic(new THREE.BoxGeometry(w, h, d));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };

  // West Wall (x = -9.6, solid)
  addWallBox(0.14, WALL_H, 4.0, -9.6, FLOOR_Y + WALL_H / 2, 6.3);

  // South Wall (z = 8.3) with Exterior Doorway (x in [-7.85, -6.85], y up to 2.22) + Oak Jambs
  addWallBox(1.75, WALL_H, 0.14, -8.725, FLOOR_Y + WALL_H / 2, 8.3);
  addWallBox(2.15, WALL_H, 0.14, -5.775, FLOOR_Y + WALL_H / 2, 8.3);
  addWallBox(1.0, 0.63, 0.14, -7.35, 2.22 + 0.315, 8.3);
  addWallBox(0.06, 2.1, 0.18, -7.83, FLOOR_Y + 1.07, 8.3, frameMat); // West jamb
  addWallBox(0.06, 2.1, 0.18, -6.87, FLOOR_Y + 1.07, 8.3, frameMat); // East jamb
  addWallBox(1.04, 0.06, 0.18, -7.35, 2.2, 8.3, frameMat); // Top lintel jamb
  addWallBox(1.02, 0.03, 0.18, -7.35, FLOOR_Y + 0.015, 8.3, frameMat); // Threshold strip

  // Hinged Exterior Door (full 0.98m width x 2.08m height overlapping jambs with zero daylight gap)
  const extDoorPivot = new THREE.Group();
  extDoorPivot.position.set(-7.83, FLOOR_Y + 0.03, 8.3);
  const extDoorMesh = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.98, 2.08, 0.075)), doorMat);
  extDoorMesh.position.set(0.48, 1.04, 0);
  const extDoorTrim = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.78, 1.8, 0.09)), frameMat);
  extDoorTrim.position.set(0.48, 1.04, 0);
  const extHandleA = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.12, 0.036, 0.14)), chromeMat);
  extHandleA.position.set(0.86, 1.0, 0);
  extDoorMesh.userData.interactive = {
    type: 'exterior_door',
    label: 'Дверь на улицу',
  } as InteractiveTarget;
  clickables.push(extDoorMesh);
  extDoorPivot.add(extDoorMesh, extDoorTrim, extHandleA);
  group.add(extDoorPivot);

  // North Wall (z = 4.3) with panoramic window onto TRACKS: x in [-8.3, -5.3], y in [1.05, 2.28]
  addWallBox(4.9, 0.9, 0.14, -7.15, FLOOR_Y + 0.45, 4.3);
  addWallBox(4.9, 0.57, 0.14, -7.15, 2.28 + 0.285, 4.3);
  addWallBox(1.3, 1.23, 0.14, -8.95, 1.05 + 0.615, 4.3);
  addWallBox(0.6, 1.23, 0.14, -5.0, 1.05 + 0.615, 4.3);
  addWallBox(3.04, 0.06, 0.22, -6.8, 1.05, 4.3, frameMat);

  // East Wall (x = -4.7) with wide window onto ROAD & BARRIER: z in [4.95, 6.45], y in [1.05, 2.28]
  addWallBox(0.14, 0.9, 4.0, -4.7, FLOOR_Y + 0.45, 6.3);
  addWallBox(0.14, 0.57, 4.0, -4.7, 2.28 + 0.285, 6.3);
  addWallBox(0.14, 1.23, 0.65, -4.7, 1.05 + 0.615, 4.625);
  addWallBox(0.14, 1.23, 1.85, -4.7, 1.05 + 0.615, 7.375);
  addWallBox(0.26, 0.06, 1.54, -4.72, 1.05, 5.7, frameMat);

  // ==========================================================
  // SEPARATE ENCLOSED BATHROOM ROOM (x in [-6.5, -4.7], z in [6.65, 8.3])
  // ==========================================================
  addWallBox(1.8, WALL_H, 0.12, -5.6, FLOOR_Y + WALL_H / 2, 6.65);
  addWallBox(0.12, WALL_H, 0.22, -6.5, FLOOR_Y + WALL_H / 2, 6.76);
  addWallBox(0.12, WALL_H, 0.65, -6.5, FLOOR_Y + WALL_H / 2, 7.975);
  addWallBox(0.12, 0.65, 0.82, -6.5, 2.2 + 0.325, 7.25);

  // Hinged Bathroom Door
  const bathDoorPivot = new THREE.Group();
  bathDoorPivot.position.set(-6.5, FLOOR_Y + 0.03, 6.86);
  const bathDoorMesh = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.06, 2.02, 0.78)), doorMat);
  bathDoorMesh.position.set(0, 1.01, 0.39);
  const bathHandle = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.12, 0.036, 0.1)), chromeMat);
  bathHandle.position.set(0, 1.0, 0.68);
  bathDoorMesh.userData.interactive = {
    type: 'bathroom_door',
    label: 'Дверь в санузел',
  } as InteractiveTarget;
  clickables.push(bathDoorMesh);
  bathDoorPivot.add(bathDoorMesh, bathHandle);
  group.add(bathDoorPivot);

  // ==========================================================
  // 2-STAGE CELLAR TRAPDOOR BETWEEN EXTERIOR DOOR & BATHROOM DOOR (-7.12, FLOOR_Y, 7.52)
  // Stage 1: Open/close hinged wooden hatch lid (cellar_hatch)
  // Stage 2: Click dark shaft / ladder opening beneath (cellar_hole) to descend
  // ==========================================================
  const trapdoorGroup = new THREE.Group();
  trapdoorGroup.position.set(-7.12, FLOOR_Y + 0.031, 7.52);

  const trapFrameMat = trackStatic(
    new THREE.MeshStandardMaterial({
      color: 0x5c3e24,
      map: walnutTex,
      bumpMap: walnutBump,
      bumpScale: 0.016,
      roughness: 0.78,
    }),
  );
  const trapVoidMat = trackStatic(new THREE.MeshBasicMaterial({ color: 0x020305 }));
  const trapLadderMat = trackStatic(new THREE.MeshStandardMaterial({ color: 0x6b4c2e, roughness: 0.88 }));

  // Beveled oak hatch perimeter frame (outer 0.78x0.78, inner hole 0.66x0.66)
  const rimW = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.06, 0.024, 0.78)), trapFrameMat);
  rimW.position.set(-0.36, 0.012, 0);
  const rimE = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.06, 0.024, 0.78)), trapFrameMat);
  rimE.position.set(0.36, 0.012, 0);
  const rimN = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.66, 0.024, 0.06)), trapFrameMat);
  rimN.position.set(0, 0.012, -0.36);
  const rimS = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.66, 0.024, 0.06)), trapFrameMat);
  rimS.position.set(0, 0.012, 0.36);
  trapdoorGroup.add(rimW, rimE, rimN, rimS);

  // Dark pit void + upper wooden ladder side rails & rungs peeking up from darkness
  const trapAbyss = new THREE.Mesh(trackStatic(new THREE.PlaneGeometry(0.66, 0.66)), trapVoidMat);
  trapAbyss.rotation.x = -Math.PI / 2;
  trapAbyss.position.y = 0.002;
  trapdoorGroup.add(trapAbyss);

  const ladderRailL = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.045, 0.04, 0.045)), trapLadderMat);
  ladderRailL.position.set(-0.16, 0.014, -0.22);
  const ladderRailR = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.045, 0.04, 0.045)), trapLadderMat);
  ladderRailR.position.set(0.16, 0.014, -0.22);
  const topRung = new THREE.Mesh(trackStatic(new THREE.CylinderGeometry(0.016, 0.016, 0.34, 8)), trapLadderMat);
  topRung.rotation.z = Math.PI / 2;
  topRung.position.set(0, 0.014, -0.22);
  const midRung = new THREE.Mesh(trackStatic(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 8)), trapLadderMat);
  midRung.rotation.z = Math.PI / 2;
  midRung.position.set(0, 0.007, -0.02);
  trapdoorGroup.add(ladderRailL, ladderRailR, topRung, midRung);

  // Stage 2 Clickable dark hole (hidden/unclickable while hatch lid is closed!)
  const cellarHoleHit = new THREE.Mesh(
    trackStatic(new THREE.BoxGeometry(0.64, 0.07, 0.64)),
    trackStatic(new THREE.MeshBasicMaterial({ visible: false })),
  );
  cellarHoleHit.position.set(0, 0.02, 0);
  cellarHoleHit.visible = false;
  cellarHoleHit.userData.interactive = {
    type: 'cellar_hole',
    label: 'Спуститься в погреб',
  } as InteractiveTarget;
  clickables.push(cellarHoleHit);
  trapdoorGroup.add(cellarHoleHit);

  // Hinged Wooden Hatch Lid (Stage 1: Open / Close)
  const trapdoorPivot = new THREE.Group();
  trapdoorPivot.position.set(-0.33, 0.022, 0);

  const hatchPlankMat = trackStatic(
    new THREE.MeshStandardMaterial({
      color: 0x7c5432,
      map: doorOakTex,
      bumpMap: doorOakBump,
      bumpScale: 0.02,
      roughness: 0.74,
    }),
  );
  const hatchLid = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.66, 0.028, 0.66)), hatchPlankMat);
  hatchLid.position.set(0.33, 0.014, 0);
  hatchLid.userData.interactive = {
    type: 'cellar_hatch',
    label: 'Люк в подпол',
  } as InteractiveTarget;
  clickables.push(hatchLid);

  // Plank grooves, forged iron hinge straps & recessed pull ring
  const strapGeo = trackStatic(new THREE.BoxGeometry(0.22, 0.008, 0.042));
  [-0.2, 0.2].forEach((sz) => {
    const strap = new THREE.Mesh(strapGeo, metalMat);
    strap.position.set(0.12, 0.031, sz);
    trapdoorPivot.add(strap);
  });
  const pullPlate = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.08, 0.007, 0.08)), metalMat);
  pullPlate.position.set(0.56, 0.031, 0);
  const pullRing = new THREE.Mesh(trackStatic(new THREE.TorusGeometry(0.028, 0.006, 6, 12)), chromeMat);
  pullRing.rotation.x = Math.PI / 2;
  pullRing.position.set(0.56, 0.038, 0);

  trapdoorPivot.add(hatchLid, pullPlate, pullRing);
  trapdoorGroup.add(trapdoorPivot);
  group.add(trapdoorGroup);

  // ==========================================================
  // SCULPTED DISPATCHER DESK (2.75m OAK WITH BEVELS, DRAWERS & LEGS) + ERGONOMIC CHAIR
  // ==========================================================
  const deskShape = new THREE.Shape();
  const dw = 2.73 / 2;
  const dd = 0.82 / 2;
  const dr = 0.025;
  deskShape.moveTo(-dw + dr, -dd);
  deskShape.lineTo(dw - dr, -dd);
  deskShape.quadraticCurveTo(dw, -dd, dw, -dd + dr);
  deskShape.lineTo(dw, dd - dr);
  deskShape.quadraticCurveTo(dw, dd, dw - dr, dd);
  deskShape.lineTo(-dw + dr, dd);
  deskShape.quadraticCurveTo(-dw, dd, -dw, dd - dr);
  deskShape.lineTo(-dw, -dd + dr);
  deskShape.quadraticCurveTo(-dw, -dd, -dw + dr, -dd);
  const deskTopGeo = trackStatic(
    new THREE.ExtrudeGeometry(deskShape, {
      depth: 0.046,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    }),
  );
  deskTopGeo.rotateX(-Math.PI / 2);
  // Top face sits at local y = 0.046 + 0.008 = 0.054 -> world y = FLOOR_Y + 0.77
  const deskTop = new THREE.Mesh(deskTopGeo, deskMat);
  deskTop.position.set(-6.175, FLOOR_Y + 0.716, 4.84);
  group.add(deskTop);

  // Cable grommet cap on back of desk (under monitor)
  const grommetMesh = new THREE.Mesh(trackStatic(new THREE.CylinderGeometry(0.036, 0.036, 0.008, 14)), knurlPlasticMat);
  grommetMesh.position.set(-5.98, FLOOR_Y + 0.771, 4.52);
  group.add(grommetMesh);

  // Left tubular steel leg frame + crossbars + leveling feet
  const legPostGeo = trackStatic(new THREE.BoxGeometry(0.055, 0.68, 0.055));
  const footPadGeo = trackStatic(new THREE.CylinderGeometry(0.038, 0.042, 0.022, 10));
  [
    [-7.46, 4.52],
    [-7.46, 5.16],
    [-4.88, 4.52],
    [-4.88, 5.16],
  ].forEach(([lx, lz]) => {
    const post = new THREE.Mesh(legPostGeo, metalMat);
    post.position.set(lx, FLOOR_Y + 0.37, lz);
    const pad = new THREE.Mesh(footPadGeo, knurlPlasticMat);
    pad.position.set(lx, FLOOR_Y + 0.041, lz);
    group.add(post, pad);
  });

  // Side rail ties & long rear modesty beam
  const sideRailGeo = trackStatic(new THREE.BoxGeometry(0.04, 0.045, 0.68));
  const leftSideRailTop = new THREE.Mesh(sideRailGeo, metalMat);
  leftSideRailTop.position.set(-7.46, FLOOR_Y + 0.67, 4.84);
  const leftSideRailLow = new THREE.Mesh(sideRailGeo, metalMat);
  leftSideRailLow.position.set(-7.46, FLOOR_Y + 0.14, 4.84);
  const rearApron = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(2.56, 0.24, 0.035)), metalMat);
  rearApron.position.set(-6.175, FLOOR_Y + 0.56, 4.5);
  group.add(leftSideRailTop, leftSideRailLow, rearApron);

  // Under-desk 3-Drawer Pedestal Cabinet on the right (-5.12)
  const pedCabinet = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.46, 0.64, 0.68)), metalMat);
  pedCabinet.position.set(-5.12, FLOOR_Y + 0.38, 4.84);
  group.add(pedCabinet);

  const drawerFaceGeo = trackStatic(new THREE.BoxGeometry(0.41, 0.175, 0.024));
  const drawerHandleGeo = trackStatic(new THREE.BoxGeometry(0.14, 0.016, 0.024));
  const drawerKeyGeo = trackStatic(new THREE.CylinderGeometry(0.01, 0.01, 0.014, 8));
  [0.57, 0.37, 0.17].forEach((dy, idx) => {
    const face = new THREE.Mesh(drawerFaceGeo, deskMat);
    face.position.set(-5.12, FLOOR_Y + dy, 5.19);
    const handle = new THREE.Mesh(drawerHandleGeo, chromeMat);
    handle.position.set(-5.12, FLOOR_Y + dy + 0.01, 5.21);
    group.add(face, handle);
    if (idx === 0) {
      const lock = new THREE.Mesh(drawerKeyGeo, chromeMat);
      lock.rotation.x = Math.PI / 2;
      lock.position.set(-4.97, FLOOR_Y + dy + 0.055, 5.202);
      group.add(lock);
    }
  });

  // Sculpted Ergonomic Dispatcher Chair in front of Monitor & Console (-5.65, 5.62)
  const chairGroup = new THREE.Group();
  chairGroup.position.set(-5.65, FLOOR_Y + 0.03, 5.62);
  const chairFabricMat = trackStatic(
    new THREE.MeshStandardMaterial({
      color: 0x353c4a,
      map: knurlPlasticTex,
      bumpMap: knurlPlasticBump,
      bumpScale: 0.01,
      roughness: 0.82,
      metalness: 0.05,
    }),
  );

  // Beveled seat cushion
  const seatShape = new THREE.Shape();
  seatShape.moveTo(-0.22, -0.2);
  seatShape.lineTo(0.22, -0.2);
  seatShape.quadraticCurveTo(0.25, 0, 0.22, 0.2);
  seatShape.lineTo(-0.22, 0.2);
  seatShape.quadraticCurveTo(-0.25, 0, -0.22, -0.2);
  const seatGeo = trackStatic(
    new THREE.ExtrudeGeometry(seatShape, {
      depth: 0.052,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.016,
      bevelSegments: 2,
    }),
  );
  seatGeo.rotateX(-Math.PI / 2);
  const seatMesh = new THREE.Mesh(seatGeo, chairFabricMat);
  seatMesh.position.y = 0.43;

  // Contoured backrest cushion + spine bracket
  const backShape = new THREE.Shape();
  backShape.moveTo(-0.21, -0.22);
  backShape.lineTo(0.21, -0.22);
  backShape.quadraticCurveTo(0.22, 0.16, 0.16, 0.24);
  backShape.lineTo(-0.16, 0.24);
  backShape.quadraticCurveTo(-0.22, 0.16, -0.21, -0.22);
  const backGeo = trackStatic(
    new THREE.ExtrudeGeometry(backShape, {
      depth: 0.044,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.014,
      bevelSegments: 2,
    }),
  );
  backGeo.translate(0, 0, -0.022);
  const backMesh = new THREE.Mesh(backGeo, chairFabricMat);
  backMesh.position.set(0, 0.76, 0.215);
  backMesh.rotation.x = 0.06;

  // Clean under-seat bracket + spine tucked inside the seat-to-backrest seam (zero protrusion)
  const seatBracket = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.055, 0.026, 0.14)), metalMat);
  seatBracket.position.set(0, 0.41, 0.155);
  const spineBar = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.055, 0.18, 0.022)), metalMat);
  spineBar.position.set(0, 0.495, 0.212);
  spineBar.rotation.x = 0.06;
  chairGroup.add(seatBracket);

  // Armrests
  const armBracketGeo = trackStatic(new THREE.BoxGeometry(0.032, 0.19, 0.04));
  const armPadGeo = trackStatic(new THREE.BoxGeometry(0.058, 0.028, 0.26));
  [-0.25, 0.25].forEach((ax) => {
    const ab = new THREE.Mesh(armBracketGeo, metalMat);
    ab.position.set(ax, 0.53, 0.03);
    const ap = new THREE.Mesh(armPadGeo, knurlPlasticMat);
    ap.position.set(ax, 0.625, 0.0);
    chairGroup.add(ab, ap);
  });

  // Pneumatic cylinder + 5-star caster base
  const pedGeo = trackStatic(new THREE.CylinderGeometry(0.028, 0.036, 0.38, 12));
  const pedMesh = new THREE.Mesh(pedGeo, chromeMat);
  pedMesh.position.y = 0.24;
  const hubMesh = new THREE.Mesh(trackStatic(new THREE.CylinderGeometry(0.055, 0.06, 0.06, 12)), metalMat);
  hubMesh.position.y = 0.07;
  const starArmGeo = trackStatic(new THREE.BoxGeometry(0.042, 0.03, 0.26));
  const wheelGeo = trackStatic(new THREE.CylinderGeometry(0.024, 0.024, 0.024, 10));
  for (let i = 0; i < 5; i++) {
    const ang = (i * Math.PI * 2) / 5;
    const armPivot = new THREE.Group();
    armPivot.rotation.y = ang;
    const arm = new THREE.Mesh(starArmGeo, metalMat);
    arm.position.set(0, 0.058, 0.13);
    arm.rotation.x = 0.1;
    const wheel = new THREE.Mesh(wheelGeo, knurlPlasticMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(0, 0.024, 0.245);
    armPivot.add(arm, wheel);
    chairGroup.add(armPivot);
  }

  const chairHit = new THREE.Mesh(
    trackStatic(new THREE.BoxGeometry(0.64, 1.04, 0.64)),
    trackStatic(new THREE.MeshBasicMaterial({ visible: false })),
  );
  chairHit.position.y = 0.52;
  chairHit.userData.interactive = {
    type: 'chair',
    label: 'Стул диспетчера (сесть)',
  } as InteractiveTarget;
  clickables.push(chairHit);

  chairGroup.add(seatMesh, backMesh, spineBar, pedMesh, hubMesh, chairHit);
  group.add(chairGroup);

  // ==========================================================
  // 1. SCULPTED BARRIER CONTROL CONSOLE (BUTTONS, TOGGLES & 3D JOYSTICK)
  // ==========================================================
  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(-5.02, FLOOR_Y + 0.77, 4.96);
  consoleGroup.rotation.y = -0.28;

  // Angled beveled wedge enclosure (sloping forward toward operator +Z)
  const wedgeShape = new THREE.Shape();
  wedgeShape.moveTo(-0.15, 0.0);
  wedgeShape.lineTo(0.15, 0.0);
  wedgeShape.lineTo(0.15, 0.075);
  wedgeShape.lineTo(-0.15, 0.145);
  wedgeShape.closePath();
  const consoleBodyGeo = trackStatic(
    new THREE.ExtrudeGeometry(wedgeShape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    }),
  );
  consoleBodyGeo.rotateY(-Math.PI / 2);
  consoleBodyGeo.translate(0.21, 0.008, 0);
  const consoleBox = new THREE.Mesh(consoleBodyGeo, metalMat);

  // Brushed top faceplate seated cleanly & parallel on top of sloped wedge (tall back -Z, low front +Z)
  const plateSlope = 0.2292;
  const consoleDeck = new THREE.Group();
  consoleDeck.position.set(0, 0.128, 0);
  consoleDeck.rotation.x = plateSlope;

  const faceplate = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.39, 0.014, 0.27)), plasticDarkMat);
  faceplate.position.y = 0.007;
  consoleDeck.add(faceplate);

  // Central 3D Joystick with slotted gate plate, rubber bellows boot, chrome shaft & grip knob
  const gatePlate = new THREE.Mesh(trackStatic(new THREE.CylinderGeometry(0.052, 0.055, 0.01, 16)), chromeMat);
  gatePlate.position.set(-0.075, 0.019, 0.015);
  const gateSlot = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.018, 0.013, 0.078)), knurlPlasticMat);
  gateSlot.position.set(-0.075, 0.02, 0.015);
  consoleDeck.add(gatePlate, gateSlot);

  const leverPivot = new THREE.Group();
  leverPivot.position.set(-0.075, 0.022, 0.015);
  // Stepped rubber dust boot
  const bootPts = [
    new THREE.Vector2(0.036, 0.0),
    new THREE.Vector2(0.028, 0.012),
    new THREE.Vector2(0.032, 0.022),
    new THREE.Vector2(0.022, 0.034),
    new THREE.Vector2(0.016, 0.044),
  ];
  const bootMesh = new THREE.Mesh(trackStatic(new THREE.LatheGeometry(bootPts, 12)), knurlPlasticMat);
  const stemMesh = new THREE.Mesh(trackStatic(new THREE.CylinderGeometry(0.01, 0.013, 0.19, 12)), chromeMat);
  stemMesh.position.y = 0.1;
  const gripCollar = new THREE.Mesh(trackStatic(new THREE.CylinderGeometry(0.018, 0.014, 0.035, 12)), knurlPlasticMat);
  gripCollar.position.y = 0.165;
  const knobMat = trackStatic(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.28, metalness: 0.1 }));
  const knob = new THREE.Mesh(trackStatic(new THREE.SphereGeometry(0.032, 14, 12)), knobMat);
  knob.position.y = 0.205;
  leverPivot.add(bootMesh, stemMesh, gripCollar, knob);
  consoleDeck.add(leverPivot);

  // Colored illuminated push-buttons (left & front bank) seated cleanly on faceplate
  const btnColors = [0x22c55e, 0xeab308, 0x38bdf8];
  const btnSocketGeo = trackStatic(new THREE.BoxGeometry(0.032, 0.012, 0.032));
  const btnCapGeo = trackStatic(new THREE.BoxGeometry(0.024, 0.016, 0.024));
  btnColors.forEach((col, idx) => {
    const bx = -0.155 + idx * 0.042;
    const sock = new THREE.Mesh(btnSocketGeo, knurlPlasticMat);
    sock.position.set(bx, 0.02, 0.095);
    const capMat = trackStatic(new THREE.MeshBasicMaterial({ color: col }));
    const cap = new THREE.Mesh(btnCapGeo, capMat);
    cap.position.set(bx, 0.028, 0.095);
    consoleDeck.add(sock, cap);
  });

  // Emergency mushroom stop button with yellow collar
  const eStopCollar = new THREE.Mesh(
    trackStatic(new THREE.CylinderGeometry(0.026, 0.028, 0.01, 12)),
    trackStatic(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })),
  );
  eStopCollar.position.set(0.045, 0.019, 0.09);
  const eStopCap = new THREE.Mesh(trackStatic(new THREE.CylinderGeometry(0.02, 0.017, 0.022, 12)), knobMat);
  eStopCap.position.set(0.045, 0.032, 0.09);
  consoleDeck.add(eStopCollar, eStopCap);

  // 3 Chrome Toggle Switches (тумблеры) on right side
  const hexNutGeo = trackStatic(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 6));
  const toggleRodGeo = trackStatic(new THREE.CylinderGeometry(0.004, 0.0055, 0.036, 8));
  [0.02, 0.068, 0.116].forEach((tx, idx) => {
    const nut = new THREE.Mesh(hexNutGeo, chromeMat);
    nut.position.set(tx, 0.019, 0.02);
    const bat = new THREE.Mesh(toggleRodGeo, chromeMat);
    bat.position.set(tx, 0.035, 0.02);
    bat.rotation.x = idx === 1 ? -0.35 : 0.35;
    consoleDeck.add(nut, bat);
  });

  // Hooded OPEN / CLOSED indicator lamps + analog voltage dial
  const ledSocketGeo = trackStatic(new THREE.CylinderGeometry(0.022, 0.024, 0.014, 12));
  const ledGeo = trackStatic(new THREE.SphereGeometry(0.018, 10, 10));
  const ledOpenMat = trackStatic(new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  const ledClosedMat = trackStatic(new THREE.MeshBasicMaterial({ color: 0x3f1515 }));

  const sockOpen = new THREE.Mesh(ledSocketGeo, knurlPlasticMat);
  sockOpen.position.set(0.14, 0.021, -0.075);
  const ledOpen = new THREE.Mesh(ledGeo, ledOpenMat);
  ledOpen.position.set(0.14, 0.028, -0.075);

  const sockClosed = new THREE.Mesh(ledSocketGeo, knurlPlasticMat);
  sockClosed.position.set(0.14, 0.021, 0.01);
  const ledClosed = new THREE.Mesh(ledGeo, ledClosedMat);
  ledClosed.position.set(0.14, 0.028, 0.01);

  // Analog meter gauge
  const meterRim = new THREE.Mesh(trackStatic(new THREE.TorusGeometry(0.032, 0.005, 8, 16)), chromeMat);
  meterRim.rotation.x = Math.PI / 2;
  meterRim.position.set(0.035, 0.018, -0.075);
  const meterFace = new THREE.Mesh(
    trackStatic(new THREE.CircleGeometry(0.03, 14)),
    trackStatic(new THREE.MeshBasicMaterial({ color: 0xfef3c7 })),
  );
  meterFace.rotation.x = -Math.PI / 2;
  meterFace.position.set(0.035, 0.016, -0.075);
  const meterNeedle = new THREE.Mesh(
    trackStatic(new THREE.BoxGeometry(0.003, 0.002, 0.022)),
    trackStatic(new THREE.MeshBasicMaterial({ color: 0xef4444 })),
  );
  meterNeedle.position.set(0.039, 0.018, -0.08);
  meterNeedle.rotation.y = -0.45;
  consoleDeck.add(sockOpen, ledOpen, sockClosed, ledClosed, meterRim, meterFace, meterNeedle);

  // Connecting braided cable from back of console toward monitor grommet
  const consoleCableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 0.04, -0.15),
    new THREE.Vector3(-0.22, 0.012, -0.35),
    new THREE.Vector3(-0.62, 0.012, -0.64),
    new THREE.Vector3(-0.88, -0.01, -0.68),
  ]);
  const consoleCable = new THREE.Mesh(
    trackStatic(new THREE.TubeGeometry(consoleCableCurve, 14, 0.009, 8, false)),
    cableMat,
  );

  const consoleHit = new THREE.Mesh(
    trackStatic(new THREE.BoxGeometry(0.72, 0.56, 0.62)),
    trackStatic(new THREE.MeshBasicMaterial({ visible: false })),
  );
  consoleHit.position.y = 0.2;
  consoleHit.userData.interactive = {
    type: 'barrier_console',
    label: 'Пульт шлагбаума',
  } as InteractiveTarget;
  clickables.push(consoleHit);

  consoleGroup.add(consoleBox, consoleDeck, consoleCable, consoleHit);
  group.add(consoleGroup);

  // ==========================================================
  // 2. SCULPTED PC MONITOR WITH BEVELED CASING, BRAIDED CABLES & LIVE INTERFACE
  // ==========================================================
  const monitorCanvas = document.createElement('canvas');
  monitorCanvas.width = 512;
  monitorCanvas.height = 384;
  const monitorCtx = monitorCanvas.getContext('2d')!;
  const monitorTex = trackStatic(new THREE.CanvasTexture(monitorCanvas));
  monitorTex.colorSpace = THREE.SRGBColorSpace;
  monitorTex.anisotropy = maxAnisotropy;

  const monGroup = new THREE.Group();
  monGroup.position.set(-5.98, FLOOR_Y + 0.77, 4.72);
  monGroup.rotation.y = 0.08;

  // Weighted base + tilt arm
  const monBase = new THREE.Mesh(trackStatic(new THREE.CylinderGeometry(0.115, 0.135, 0.022, 16)), plasticDarkMat);
  monBase.position.y = 0.011;
  const monNeck = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.08, 0.16, 0.065)), metalMat);
  monNeck.position.set(0, 0.095, -0.045);
  monNeck.rotation.x = -0.18;

  // Chamfered front bezel frame with hollow screen window
  const bezelOuter = new THREE.Shape();
  bezelOuter.moveTo(-0.285, -0.205);
  bezelOuter.lineTo(0.285, -0.205);
  bezelOuter.lineTo(0.285, 0.205);
  bezelOuter.lineTo(-0.285, 0.205);
  bezelOuter.closePath();
  const bezelHole = new THREE.Path();
  bezelHole.moveTo(-0.238, -0.162);
  bezelHole.lineTo(0.238, -0.162);
  bezelHole.lineTo(0.238, 0.172);
  bezelHole.lineTo(-0.238, 0.172);
  bezelHole.closePath();
  bezelOuter.holes.push(bezelHole);
  const monBezelGeo = trackStatic(
    new THREE.ExtrudeGeometry(bezelOuter, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    }),
  );
  const monBezel = new THREE.Mesh(monBezelGeo, plasticDarkMat);
  monBezel.position.set(0, 0.275, 0.062);

  // Rear housing box + symmetrical tapered back shell (rotations baked cleanly onto geometry so no sharp corner sticks out!)
  const monCore = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.55, 0.39, 0.095)), plasticDarkMat);
  monCore.position.set(0, 0.275, 0.016);
  const rearTaperGeo = trackStatic(new THREE.CylinderGeometry(0.15, 0.24, 0.13, 4));
  rearTaperGeo.rotateY(Math.PI / 4);
  rearTaperGeo.rotateX(Math.PI / 2);
  rearTaperGeo.scale(1.26, 0.96, 1.0);
  const monRearTaper = new THREE.Mesh(rearTaperGeo, knurlPlasticMat);
  monRearTaper.position.set(0, 0.275, -0.095);

  const ventSlotGeo = trackStatic(new THREE.BoxGeometry(0.18, 0.01, 0.015));
  for (let v = 0; v < 5; v++) {
    const vent = new THREE.Mesh(ventSlotGeo, metalMat);
    vent.position.set(0, 0.22 + v * 0.028, -0.16);
    monGroup.add(vent);
  }

  // Front chin rotary dials + glowing green power LED
  const monKnobGeo = trackStatic(new THREE.CylinderGeometry(0.01, 0.01, 0.012, 10));
  [0.14, 0.175, 0.21].forEach((kx) => {
    const k = new THREE.Mesh(monKnobGeo, chromeMat);
    k.rotation.x = Math.PI / 2;
    k.position.set(kx, 0.088, 0.112);
    monGroup.add(k);
  });
  const monPowerLed = new THREE.Mesh(
    trackStatic(new THREE.SphereGeometry(0.006, 6, 6)),
    trackStatic(new THREE.MeshBasicMaterial({ color: 0x22c55e })),
  );
  monPowerLed.position.set(0.245, 0.088, 0.112);
  monGroup.add(monPowerLed);

  // Braided curved Power & VGA cables dropping behind monitor into desk grommet
  const cablePowerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.06, 0.22, -0.17),
    new THREE.Vector3(-0.08, 0.11, -0.24),
    new THREE.Vector3(-0.02, 0.02, -0.2),
  ]);
  const cableVgaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.05, 0.21, -0.17),
    new THREE.Vector3(0.09, 0.09, -0.23),
    new THREE.Vector3(0.02, 0.02, -0.2),
  ]);
  const cablePower = new THREE.Mesh(trackStatic(new THREE.TubeGeometry(cablePowerCurve, 12, 0.01, 8, false)), cableMat);
  const cableVga = new THREE.Mesh(trackStatic(new THREE.TubeGeometry(cableVgaCurve, 12, 0.0085, 8, false)), cableMat);

  // Live crisp screen plane recessed neatly inside bezel window
  const monScreen = new THREE.Mesh(
    trackStatic(new THREE.PlaneGeometry(0.48, 0.34)),
    trackStatic(new THREE.MeshBasicMaterial({ map: monitorTex })),
  );
  monScreen.position.set(0, 0.28, 0.072);
  monScreen.userData.interactive = {
    type: 'monitor',
    label: 'Монитор расписания',
  } as InteractiveTarget;
  clickables.push(monScreen);

  const monitorLight = new THREE.PointLight(0x4cc9f0, 0.45, 2.8, 1.8);
  monitorLight.position.set(0, 0.28, 0.28);

  monGroup.add(monBase, monNeck, monBezel, monCore, monRearTaper, cablePower, cableVga, monScreen, monitorLight);
  group.add(monGroup);

  // ==========================================================
  // 3. ELECTRONIC DESK CLOCK (BEVELED CASING)
  // ==========================================================
  const clockCanvas = document.createElement('canvas');
  clockCanvas.width = 256;
  clockCanvas.height = 128;
  const clockCtx = clockCanvas.getContext('2d')!;
  const clockTex = trackStatic(new THREE.CanvasTexture(clockCanvas));
  clockTex.colorSpace = THREE.SRGBColorSpace;
  clockTex.anisotropy = maxAnisotropy;

  const clockGroup = new THREE.Group();
  clockGroup.position.set(-5.42, FLOOR_Y + 0.77, 4.66);
  clockGroup.rotation.y = -0.06;

  const clockShape = new THREE.Shape();
  clockShape.moveTo(-0.115, -0.05);
  clockShape.lineTo(0.115, -0.05);
  clockShape.lineTo(0.115, 0.05);
  clockShape.lineTo(-0.115, 0.05);
  clockShape.closePath();
  const clockCaseGeo = trackStatic(
    new THREE.ExtrudeGeometry(clockShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    }),
  );
  const clockCase = new THREE.Mesh(clockCaseGeo, plasticDarkMat);
  clockCase.position.set(0, 0.058, -0.04);
  const clockFace = new THREE.Mesh(
    trackStatic(new THREE.PlaneGeometry(0.21, 0.086)),
    trackStatic(new THREE.MeshBasicMaterial({ map: clockTex })),
  );
  clockFace.position.set(0, 0.058, 0.049);
  clockFace.userData.interactive = {
    type: 'clock',
    label: 'Электронные часы',
  } as InteractiveTarget;
  clickables.push(clockFace);
  clockGroup.add(clockCase, clockFace);
  group.add(clockGroup);

  // ==========================================================
  // 4. VINTAGE WALNUT DESK RADIO (DIAL SCALE, KNOBS & TELESCOPING ANTENNA)
  // ==========================================================
  const radioGroup = new THREE.Group();
  radioGroup.position.set(-6.92, FLOOR_Y + 0.77, 4.62);
  radioGroup.rotation.y = 0.14;

  const radioShape = new THREE.Shape();
  radioShape.moveTo(-0.145, -0.078);
  radioShape.lineTo(0.145, -0.078);
  radioShape.lineTo(0.145, 0.078);
  radioShape.lineTo(-0.145, 0.078);
  radioShape.closePath();
  const radioBodyGeo = trackStatic(
    new THREE.ExtrudeGeometry(radioShape, {
      depth: 0.105,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.007,
      bevelSegments: 2,
    }),
  );
  const radioBody = new THREE.Mesh(radioBodyGeo, walnutMat);
  radioBody.position.set(0, 0.086, -0.052);

  // Brass frame bezel + perforated fabric speaker grille + horizontal brass trim ribs
  const radioGrille = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.145, 0.115, 0.012)), knurlPlasticMat);
  radioGrille.position.set(-0.052, 0.088, 0.058);
  const brassMat = trackStatic(new THREE.MeshStandardMaterial({ color: 0xd4a84e, metalness: 0.85, roughness: 0.25 }));
  const ribGeo = trackStatic(new THREE.BoxGeometry(0.145, 0.006, 0.015));
  [-0.025, 0.0, 0.025].forEach((ry) => {
    const rib = new THREE.Mesh(ribGeo, brassMat);
    rib.position.set(-0.052, 0.088 + ry, 0.058);
    radioGroup.add(rib);
  });

  // Backlit frequency scale window
  const radioDialTex = trackStatic(createRadioDialTexture(maxAnisotropy));
  const radioDialBezel = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.102, 0.056, 0.01)), brassMat);
  radioDialBezel.position.set(0.082, 0.112, 0.057);
  const radioDialMat = trackStatic(new THREE.MeshBasicMaterial({ map: radioDialTex, color: 0x3b3b3b }));
  const radioDial = new THREE.Mesh(trackStatic(new THREE.PlaneGeometry(0.092, 0.046)), radioDialMat);
  radioDial.position.set(0.082, 0.112, 0.063);

  // Rotary knobs & preset buttons
  const radioKnobGeo = trackStatic(new THREE.CylinderGeometry(0.016, 0.018, 0.022, 14));
  const knob1 = new THREE.Mesh(radioKnobGeo, brassMat);
  knob1.rotation.x = Math.PI / 2;
  knob1.position.set(0.056, 0.056, 0.064);
  const knob2 = new THREE.Mesh(radioKnobGeo, brassMat);
  knob2.rotation.x = Math.PI / 2;
  knob2.position.set(0.108, 0.056, 0.064);
  const presetBtnGeo = trackStatic(new THREE.BoxGeometry(0.016, 0.01, 0.014));
  const ivoryMat = trackStatic(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.35 }));
  [0.052, 0.078, 0.104].forEach((px) => {
    const pb = new THREE.Mesh(presetBtnGeo, ivoryMat);
    pb.position.set(px, 0.025, 0.06);
    radioGroup.add(pb);
  });

  // Multi-stage telescoping chrome whip antenna + swivel base
  const antBase = new THREE.Mesh(trackStatic(new THREE.CylinderGeometry(0.012, 0.014, 0.024, 10)), chromeMat);
  antBase.position.set(-0.105, 0.175, -0.025);
  const antPivot = new THREE.Group();
  antPivot.position.set(-0.105, 0.185, -0.025);
  antPivot.rotation.z = 0.28;
  const antSeg1 = new THREE.Mesh(trackStatic(new THREE.CylinderGeometry(0.006, 0.007, 0.16, 8)), chromeMat);
  antSeg1.position.y = 0.08;
  const antSeg2 = new THREE.Mesh(trackStatic(new THREE.CylinderGeometry(0.004, 0.005, 0.16, 8)), chromeMat);
  antSeg2.position.y = 0.22;
  const antTip = new THREE.Mesh(trackStatic(new THREE.SphereGeometry(0.007, 8, 8)), chromeMat);
  antTip.position.y = 0.3;
  antPivot.add(antSeg1, antSeg2, antTip);

  const radioHit = new THREE.Mesh(
    trackStatic(new THREE.BoxGeometry(0.38, 0.36, 0.26)),
    trackStatic(new THREE.MeshBasicMaterial({ visible: false })),
  );
  radioHit.position.y = 0.15;
  radioHit.userData.interactive = {
    type: 'radio',
    label: 'Радиоприёмник (переключить волну)',
  } as InteractiveTarget;
  clickables.push(radioHit);

  radioGroup.add(radioBody, radioGrille, radioDialBezel, radioDial, knob1, knob2, antBase, antPivot, radioHit);
  group.add(radioGroup);

  // 5. Interactive Fan on East Road-side Windowsill (-4.74, 1.08, 6.08)
  const fanGroup = new THREE.Group();
  fanGroup.position.set(-4.74, 1.08, 6.08);
  fanGroup.rotation.y = -Math.PI / 2 - 0.18;
  const fanMat = trackStatic(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.48 }));
  const fanBladeMat = trackStatic(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.55 }));
  const fanBase = new THREE.Mesh(trackStatic(new THREE.CylinderGeometry(0.085, 0.095, 0.025, 14)), fanMat);
  fanBase.position.y = 0.0125;
  const fanStem = new THREE.Mesh(trackStatic(new THREE.CylinderGeometry(0.014, 0.018, 0.14, 10)), fanMat);
  fanStem.position.y = 0.085;
  const fanMotor = new THREE.Mesh(trackStatic(new THREE.CylinderGeometry(0.032, 0.032, 0.07, 10)), fanMat);
  fanMotor.rotation.x = Math.PI / 2;
  fanMotor.position.set(0, 0.165, -0.015);
  const fanCage = new THREE.Mesh(trackStatic(new THREE.TorusGeometry(0.11, 0.008, 8, 20)), chromeMat);
  fanCage.position.set(0, 0.165, 0.025);
  const fanRotor = new THREE.Group();
  fanRotor.position.set(0, 0.165, 0.025);
  const fanHub = new THREE.Mesh(trackStatic(new THREE.SphereGeometry(0.02, 10, 8)), chromeMat);
  fanRotor.add(fanHub);
  const bladeGeo = trackStatic(new THREE.BoxGeometry(0.028, 0.088, 0.006));
  for (let b = 0; b < 3; b++) {
    const bladePivot = new THREE.Group();
    bladePivot.rotation.z = (b * Math.PI * 2) / 3;
    const blade = new THREE.Mesh(bladeGeo, fanBladeMat);
    blade.position.y = 0.05;
    blade.rotation.y = 0.32;
    bladePivot.add(blade);
    fanRotor.add(bladePivot);
  }
  const fanHit = new THREE.Mesh(
    trackStatic(new THREE.BoxGeometry(0.24, 0.32, 0.22)),
    trackStatic(new THREE.MeshBasicMaterial({ visible: false })),
  );
  fanHit.position.y = 0.15;
  fanHit.userData.interactive = {
    type: 'desk_fan',
    label: 'Настольный вентилятор (вкл/выкл)',
  } as InteractiveTarget;
  clickables.push(fanHit);
  fanGroup.add(fanBase, fanStem, fanMotor, fanCage, fanRotor, fanHit);
  group.add(fanGroup);

  // 6. Interactive Yellow Rubber Duck on the Bed
  const duckGroup = new THREE.Group();
  duckGroup.position.set(-8.3, 0.21, 7.48);
  duckGroup.rotation.y = 0.85;
  const duckMat = trackStatic(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32 }));
  const beakMat = trackStatic(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.38 }));
  const eyeMat = trackStatic(new THREE.MeshBasicMaterial({ color: 0x09090b }));
  const duckBody = new THREE.Mesh(trackStatic(new THREE.SphereGeometry(0.042, 12, 10)), duckMat);
  duckBody.scale.set(1.0, 0.85, 1.25);
  duckBody.position.y = 0.036;
  const duckHead = new THREE.Mesh(trackStatic(new THREE.SphereGeometry(0.028, 12, 10)), duckMat);
  duckHead.position.set(0, 0.076, 0.024);
  const duckBeak = new THREE.Mesh(trackStatic(new THREE.ConeGeometry(0.012, 0.024, 8)), beakMat);
  duckBeak.rotation.x = Math.PI / 2;
  duckBeak.position.set(0, 0.073, 0.056);
  const duckEyeGeo = trackStatic(new THREE.SphereGeometry(0.005, 6, 6));
  const duckEyeL = new THREE.Mesh(duckEyeGeo, eyeMat);
  duckEyeL.position.set(-0.016, 0.082, 0.044);
  const duckEyeR = new THREE.Mesh(duckEyeGeo, eyeMat);
  duckEyeR.position.set(0.016, 0.082, 0.044);
  const duckHit = new THREE.Mesh(
    trackStatic(new THREE.BoxGeometry(0.16, 0.16, 0.16)),
    trackStatic(new THREE.MeshBasicMaterial({ visible: false })),
  );
  duckHit.position.y = 0.06;
  duckHit.userData.interactive = {
    type: 'desk_duck',
    label: 'Резиновая уточка (пожать)',
  } as InteractiveTarget;
  clickables.push(duckHit);
  duckGroup.add(duckBody, duckHead, duckBeak, duckEyeL, duckEyeR, duckHit);
  group.add(duckGroup);

  // 7. Interactive Retro Dispatcher Phone on Desk (-5.48, 5.05)
  const phoneGroup = new THREE.Group();
  phoneGroup.position.set(-5.48, FLOOR_Y + 0.77, 5.05);
  phoneGroup.rotation.y = -0.18;
  const dialMat = trackStatic(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 }));
  const phoneBaseShape = new THREE.Shape();
  phoneBaseShape.moveTo(-0.08, -0.075);
  phoneBaseShape.lineTo(0.08, -0.075);
  phoneBaseShape.lineTo(0.08, 0.075);
  phoneBaseShape.lineTo(-0.08, 0.075);
  phoneBaseShape.closePath();
  const phoneBaseGeo = trackStatic(
    new THREE.ExtrudeGeometry(phoneBaseShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    }),
  );
  phoneBaseGeo.rotateX(-Math.PI / 2);
  const phoneBase = new THREE.Mesh(phoneBaseGeo, plasticDarkMat);
  phoneBase.position.y = 0.006;

  // Rear cradle housing + raised fork rests
  const phoneRearRiser = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.156, 0.044, 0.068)), plasticDarkMat);
  phoneRearRiser.position.set(0, 0.062, -0.034);
  const phoneForkGeo = trackStatic(new THREE.BoxGeometry(0.016, 0.02, 0.022));
  const forkL = new THREE.Mesh(phoneForkGeo, metalMat);
  forkL.position.set(-0.046, 0.09, -0.024);
  const forkR = new THREE.Mesh(phoneForkGeo, metalMat);
  forkR.position.set(0.046, 0.09, -0.024);

  // Rotary dial cleanly mounted ABOVE front deck with dark outer bezel, white dial plate & center hub
  const dialGroup = new THREE.Group();
  dialGroup.position.set(0, 0.052, 0.036);
  dialGroup.rotation.x = 0.24;
  const dialBezel = new THREE.Mesh(trackStatic(new THREE.CylinderGeometry(0.042, 0.045, 0.01, 18)), knurlPlasticMat);
  const phoneDial = new THREE.Mesh(trackStatic(new THREE.CylinderGeometry(0.037, 0.037, 0.008, 18)), dialMat);
  phoneDial.position.y = 0.006;
  const dialCenter = new THREE.Mesh(trackStatic(new THREE.CylinderGeometry(0.013, 0.013, 0.01, 12)), chromeMat);
  dialCenter.position.y = 0.008;
  dialGroup.add(dialBezel, phoneDial, dialCenter);

  const handsetBar = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.175, 0.026, 0.036)), plasticDarkMat);
  handsetBar.position.set(0, 0.106, -0.024);
  const earCapGeo = trackStatic(new THREE.CylinderGeometry(0.025, 0.025, 0.034, 10));
  const earL = new THREE.Mesh(earCapGeo, plasticDarkMat);
  earL.position.set(-0.072, 0.093, -0.024);
  const earR = new THREE.Mesh(earCapGeo, plasticDarkMat);
  earR.position.set(0.072, 0.093, -0.024);
  const phoneCordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.075, 0.08, -0.024),
    new THREE.Vector3(-0.11, 0.035, 0.02),
    new THREE.Vector3(-0.085, 0.025, 0.06),
  ]);
  const phoneCord = new THREE.Mesh(trackStatic(new THREE.TubeGeometry(phoneCordCurve, 10, 0.006, 6, false)), cableMat);
  const phoneLedMat = trackStatic(new THREE.MeshBasicMaterial({ color: 0x334155 }));
  const phoneLed = new THREE.Mesh(trackStatic(new THREE.SphereGeometry(0.009, 8, 8)), phoneLedMat);
  phoneLed.position.set(0.058, 0.052, 0.058);
  const phoneHit = new THREE.Mesh(
    trackStatic(new THREE.BoxGeometry(0.24, 0.18, 0.24)),
    trackStatic(new THREE.MeshBasicMaterial({ visible: false })),
  );
  phoneHit.position.y = 0.07;
  phoneHit.userData.interactive = {
    type: 'desk_phone',
    label: 'Диспетчерский телефон (связь)',
  } as InteractiveTarget;
  clickables.push(phoneHit);
  phoneGroup.add(
    phoneBase,
    phoneRearRiser,
    forkL,
    forkR,
    dialGroup,
    handsetBar,
    earL,
    earR,
    phoneCord,
    phoneLed,
    phoneHit,
  );
  group.add(phoneGroup);

  // 8. Potted Cactus on North Windowsill (-8.02, 1.08, 4.30)
  const cactusGroup = new THREE.Group();
  cactusGroup.position.set(-8.02, 1.08, 4.3);
  const potMat = trackStatic(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 }));
  const cacMat = trackStatic(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 }));
  const flowerMat = trackStatic(new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4 }));
  const cacPot = new THREE.Mesh(trackStatic(new THREE.CylinderGeometry(0.055, 0.04, 0.085, 10)), potMat);
  cacPot.position.y = 0.0425;
  const cacBody = new THREE.Mesh(trackStatic(new THREE.CapsuleGeometry(0.034, 0.11, 4, 8)), cacMat);
  cacBody.position.y = 0.14;
  const cacArmL = new THREE.Mesh(trackStatic(new THREE.CapsuleGeometry(0.018, 0.045, 4, 6)), cacMat);
  cacArmL.position.set(-0.042, 0.15, 0);
  cacArmL.rotation.z = 0.65;
  const cacArmR = new THREE.Mesh(trackStatic(new THREE.CapsuleGeometry(0.016, 0.04, 4, 6)), cacMat);
  cacArmR.position.set(0.04, 0.17, 0);
  cacArmR.rotation.z = -0.65;
  const cacBloom = new THREE.Mesh(trackStatic(new THREE.DodecahedronGeometry(0.018, 0)), flowerMat);
  cacBloom.position.y = 0.23;
  cactusGroup.add(cacPot, cacBody, cacArmL, cacArmR, cacBloom);
  group.add(cactusGroup);

  // 9. Wall Light Switch beside Exterior Door (-8.05, 1.38, 8.21)
  const switchGroup = new THREE.Group();
  switchGroup.position.set(-8.05, 1.38, 8.22);
  const switchPlateMat = trackStatic(new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.45 }));
  const switchPlate = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.1, 0.12, 0.02)), switchPlateMat);
  const switchRocker = new THREE.Mesh(trackStatic(new THREE.BoxGeometry(0.045, 0.06, 0.028)), switchPlateMat);
  switchRocker.position.set(0, 0, -0.012);
  switchRocker.rotation.x = 0.25;
  const switchHit = new THREE.Mesh(
    trackStatic(new THREE.BoxGeometry(0.24, 0.24, 0.18)),
    trackStatic(new THREE.MeshBasicMaterial({ visible: false })),
  );
  switchHit.position.z = -0.04;
  switchHit.userData.interactive = {
    type: 'light_switch',
    label: 'Выключатель света',
  } as InteractiveTarget;
  clickables.push(switchHit);
  switchGroup.add(switchPlate, switchRocker, switchHit);
  group.add(switchGroup);

  // 10. Acoustic Guitar resting on floor and leaning firmly back against the bathroom wall (z = 6.59)
  const guitarGroup = new THREE.Group();
  guitarGroup.position.set(-5.05, FLOOR_Y + 0.03, 6.41);
  guitarGroup.rotation.set(0.17, 0.22, 0);
  const gTopMat = new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.55 });
  const gSideMat = new THREE.MeshStandardMaterial({ color: 0x6b3a1e, roughness: 0.65 });
  const gDarkMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.8 });
  const gLower = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.085, 14), gTopMat);
  gLower.rotation.x = Math.PI / 2;
  gLower.position.y = 0.2;
  const gUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.085, 14), gTopMat);
  gUpper.rotation.x = Math.PI / 2;
  gUpper.position.y = 0.39;
  const gHole = new THREE.Mesh(new THREE.CircleGeometry(0.055, 12), gDarkMat);
  gHole.rotation.y = Math.PI;
  gHole.position.set(0, 0.34, -0.045);
  const gNeck = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.56, 0.03), gSideMat);
  gNeck.position.set(0, 0.72, -0.01);
  const gHead = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.13, 0.025), gDarkMat);
  gHead.position.set(0, 1.03, -0.01);
  const guitarHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 1.15, 0.25),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  guitarHit.position.y = 0.55;
  guitarHit.userData.interactive = {
    type: 'guitar',
    label: 'Гитара (сыграть аккорд)',
  } as InteractiveTarget;
  clickables.push(guitarHit);
  guitarGroup.add(gLower, gUpper, gHole, gNeck, gHead, guitarHit);
  group.add(guitarGroup);
  staticDisposables.push(
    gTopMat, gSideMat, gDarkMat, gLower.geometry, gUpper.geometry, gHole.geometry,
    gNeck.geometry, gHead.geometry, guitarHit.geometry, guitarHit.material as THREE.Material,
  );

  // 11. Interactive August Wall Calendar hanging on West Wall directly to the left of the fridge (-9.52, 1.66, 6.08)
  const calCanvas = document.createElement('canvas');
  calCanvas.width = 384;
  calCanvas.height = 512;
  const calCtx = calCanvas.getContext('2d')!;
  const calTex = new THREE.CanvasTexture(calCanvas);
  calTex.colorSpace = THREE.SRGBColorSpace;
  staticDisposables.push(calTex);

  const calGroup = new THREE.Group();
  calGroup.position.set(-9.52, 1.66, 6.08);
  calGroup.rotation.y = Math.PI / 2;

  const calBackMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.85 });
  const calHeaderWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.72 });
  const calNailMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.75, roughness: 0.3 });
  const calFaceMat = new THREE.MeshBasicMaterial({ map: calTex });

  const calBlockGeo = new THREE.BoxGeometry(0.36, 0.48, 0.018);
  const calBlock = new THREE.Mesh(calBlockGeo, [
    calBackMat,
    calBackMat,
    calBackMat,
    calBackMat,
    calFaceMat,
    calBackMat,
  ]);
  const calBarGeo = new THREE.BoxGeometry(0.38, 0.036, 0.026);
  const calBar = new THREE.Mesh(calBarGeo, calHeaderWoodMat);
  calBar.position.set(0, 0.245, 0.004);
  const calNailGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.028, 8);
  const calNail = new THREE.Mesh(calNailGeo, calNailMat);
  calNail.rotation.x = Math.PI / 2;
  calNail.position.set(0, 0.285, 0.008);

  const calHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.6, 0.16),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  calHit.position.set(0, 0, 0.04);
  calHit.userData.interactive = {
    type: 'calendar',
    label: 'Календарь на август',
  } as InteractiveTarget;
  clickables.push(calHit);

  calGroup.add(calBlock, calBar, calNail, calHit);
  group.add(calGroup);
  staticDisposables.push(
    calBackMat, calHeaderWoodMat, calNailMat, calFaceMat,
    calBlockGeo, calBarGeo, calNailGeo,
    calHit.geometry, calHit.material as THREE.Material,
  );

  // Interior Ceiling Bulb + Warm PointLight
  const ceilingBulbMat = new THREE.MeshBasicMaterial({ color: 0xffe4a0 });
  const ceilingBulbGeo = new THREE.SphereGeometry(0.08, 8, 8);
  const ceilingBulb = new THREE.Mesh(ceilingBulbGeo, ceilingBulbMat);
  ceilingBulb.position.set(-7.1, FLOOR_Y + WALL_H - 0.12, 6.0);
  const cabinLight = new THREE.PointLight(0xffb870, 0.72, 10.5, 1.5);
  cabinLight.position.set(-6.9, FLOOR_Y + WALL_H - 0.35, 5.8);
  group.add(ceilingBulb, cabinLight);
  staticDisposables.push(ceilingBulbMat, ceilingBulbGeo);

  // Dynamic group for upgradeable props
  const dynamicGroup = new THREE.Group();
  group.add(dynamicGroup);

  let fridgeDoorPivots: THREE.Group[] = [];
  let fridgeOpenTarget = false;
  let fridgeCurrentAngle = 0;

  let extDoorOpenTarget = false;
  let extDoorAngle = 0;

  let bathDoorOpenTarget = false;
  let bathDoorAngle = 0;

  let trapdoorOpenTarget = false;
  let trapdoorAngle = 0;

  let smartToiletLidPivot: THREE.Group | null = null;
  let smartToiletLidAngle = 0;
  let deskLampLight: THREE.PointLight | null = null;
  let deskLampPoolMat: THREE.MeshBasicMaterial | null = null;
  let deskLampConeMat: THREE.MeshBasicMaterial | null = null;
  let lampShadeMat: THREE.MeshStandardMaterial | null = null;
  let lampBulbMat: THREE.MeshBasicMaterial | null = null;
  let neonCeilingLight: THREE.PointLight | null = null;
  let neonStripMat: THREE.MeshBasicMaterial | null = null;
  let ceilingBaseHex = 0x45454a;
  let coffeeLedMat: THREE.MeshBasicMaterial | null = null;
  let coffeeLiquidMesh: THREE.Mesh | null = null;
  let coffeeSteamPuffs: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number; xOff: number }[] = [];
  let coffeeVisualState: 'idle' | 'brewing' | 'ready' = 'idle';
  let deskFanOn = false;
  let cabinLightOn = true;
  let phoneRinging = false;
  let phoneRingAnimPhase = 0;
  let duckSquishTimer = 0;
  let guitarSwayTimer = 0;
  let sniperPropGroup: THREE.Group | null = null;
  let sniperPropVisibleState = true;
  let monitorLiveTimer = 0;
  let monitorLivePhase = 0;

  const clearDynamicGroup = () => {
    for (let i = clickables.length - 1; i >= 0; i--) {
      if (clickables[i].userData.isDynamic) {
        clickables.splice(i, 1);
      }
    }
    while (dynamicGroup.children.length > 0) {
      dynamicGroup.remove(dynamicGroup.children[0]);
    }
    dynamicDisposables.forEach((d) => d.dispose());
    dynamicDisposables = [];
    fridgeDoorPivots = [];
    smartToiletLidPivot = null;
    deskLampLight = null;
    deskLampPoolMat = null;
    deskLampConeMat = null;
    lampShadeMat = null;
    lampBulbMat = null;
    neonCeilingLight = null;
    neonStripMat = null;
    coffeeLedMat = null;
    coffeeLiquidMesh = null;
    coffeeSteamPuffs = [];
    sniperPropGroup = null;
  };

  const trackDyn = <T extends { dispose: () => void }>(item: T): T => {
    dynamicDisposables.push(item);
    return item;
  };

  const rebuildDynamicProps = (upgrades: UpgradeLevels) => {
    clearDynamicGroup();

    const wTex = trackDyn(createWallTexture(upgrades.walls));
    wTex.anisotropy = maxAnisotropy;
    const wBump = trackDyn(createWallBumpTexture(upgrades.walls));
    wBump.anisotropy = maxAnisotropy;
    if (wallMat.map) wallMat.map.dispose();
    if (wallMat.bumpMap) wallMat.bumpMap.dispose();
    wallMat.map = wTex;
    wallMat.bumpMap = wBump;
    wallMat.roughness = upgrades.walls >= 2 ? 0.84 : 0.92;
    wallMat.needsUpdate = true;

    const cleanFloor = upgrades.floor >= 1;
    const fTex = trackDyn(createFloorTileTexture(cleanFloor, 5, 4, maxAnisotropy));
    const fBump = trackDyn(createFloorTileBumpTexture(cleanFloor, 5, 4, maxAnisotropy));
    if (floorMat.map) floorMat.map.dispose();
    if (floorMat.bumpMap) floorMat.bumpMap.dispose();
    floorMat.map = fTex;
    floorMat.bumpMap = fBump;
    floorMat.roughness = cleanFloor ? 0.56 : 0.86;
    floorMat.needsUpdate = true;

    // 0b. Ceiling Color / Neon Backlight Upgrades
    const wallCeilingTints = [0x6b675e, 0xcfd3d0, 0xdfd3be, 0xe7dcc8];
    if (upgrades.ceiling === 0) {
      ceilingBaseHex = 0x45454a;
      ceilingMat.color.setHex(ceilingBaseHex);
    } else if (upgrades.ceiling === 1) {
      ceilingBaseHex = wallCeilingTints[Math.min(3, upgrades.walls)] ?? 0xe7dcc8;
      ceilingMat.color.setHex(ceilingBaseHex);
    } else {
      ceilingBaseHex = 0xf1f5f9;
      ceilingMat.color.setHex(ceilingBaseHex);
      const neonMat = trackDyn(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      neonStripMat = neonMat;
      const coveMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 }));
      const ceY = FLOOR_Y + WALL_H - 0.04;
      // Perimeter blue neon strips around main room
      const stripN = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(4.5, 0.03, 0.05)), neonMat);
      stripN.position.set(-7.15, ceY, 4.46);
      const stripW = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.05, 0.03, 3.6)), neonMat);
      stripW.position.set(-9.42, ceY, 6.3);
      const stripS = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(2.8, 0.03, 0.05)), neonMat);
      stripS.position.set(-8.0, ceY, 8.12);
      const stripE = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.05, 0.03, 2.1)), neonMat);
      stripE.position.set(-4.88, ceY, 5.45);
      // Central floating cove tray
      const centerTray = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(2.1, 0.04, 1.4)), coveMat);
      centerTray.position.set(-7.35, ceY + 0.01, 5.85);
      const trayNeon = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(2.16, 0.02, 1.46)), neonMat);
      trayNeon.position.set(-7.35, ceY + 0.025, 5.85);
      // Bathroom neon strip
      const bathNeon = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(1.4, 0.028, 0.05)), neonMat);
      bathNeon.position.set(-5.58, ceY, 6.82);

      const nLight = new THREE.PointLight(0x38bdf8, 1.35, 9.5, 1.4);
      nLight.position.set(-7.15, ceY - 0.25, 6.0);
      neonCeilingLight = nLight;

      dynamicGroup.add(stripN, stripW, stripS, stripE, centerTray, trayNeon, bathNeon, nLight);
    }

    // Seat Rubber Duck cleanly atop the current bed tier
    const bedTopYByTier = [0.21, 0.23, 0.34, 0.69, 0.7, 0.747];
    duckGroup.position.set(-8.3, bedTopYByTier[upgrades.bed] ?? 0.21, 7.48);

    // 1. Window Panes & Optional Dark Tint (MeshBasicMaterial -> zero specular light reflections in glass!)
    const tinted = upgrades.window_tint >= 1;
    if (upgrades.windows === 0) {
      const shardMat = trackDyn(
        new THREE.MeshBasicMaterial({
          color: tinted ? 0x0b101b : 0xa5c4d4,
          transparent: true,
          opacity: tinted ? 0.76 : 0.42,
          side: THREE.DoubleSide,
        }),
      );
      const shardGeo = trackDyn(new THREE.BufferGeometry());
      const verts = new Float32Array([
        0, 0, 0, 0.42, 0, 0, 0.08, -0.38, 0,
        0, 0, 0, 0.3, 0, 0, 0.12, 0.34, 0,
      ]);
      shardGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      shardGeo.computeVertexNormals();

      const s1 = new THREE.Mesh(shardGeo, shardMat);
      s1.position.set(-8.28, 2.25, 4.3);
      const s2 = new THREE.Mesh(shardGeo, shardMat);
      s2.position.set(-5.32, 1.1, 4.3);
      s2.rotation.z = Math.PI;
      const s3 = new THREE.Mesh(shardGeo, shardMat);
      s3.rotation.y = Math.PI / 2;
      s3.position.set(-4.7, 2.25, 5.0);
      dynamicGroup.add(s1, s2, s3);
    } else {
      const glassMat = trackDyn(
        new THREE.MeshBasicMaterial({
          color: tinted ? 0x05080f : 0xcfe8ff,
          transparent: true,
          opacity: tinted ? 0.75 : 0.1,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      const nGlass = new THREE.Mesh(trackDyn(new THREE.PlaneGeometry(3.0, 1.18)), glassMat);
      nGlass.position.set(-6.8, 1.66, 4.3);
      const mul = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.05, 1.2, 0.08)), frameMat);
      mul.position.set(-6.8, 1.66, 4.3);

      const eGlass = new THREE.Mesh(trackDyn(new THREE.PlaneGeometry(1.5, 1.18)), glassMat);
      eGlass.rotation.y = Math.PI / 2;
      eGlass.position.set(-4.7, 1.66, 5.7);
      const eMul = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.08, 1.2, 0.05)), frameMat);
      eMul.position.set(-4.7, 1.66, 5.7);
      dynamicGroup.add(nGlass, mul, eGlass, eMul);
    }

    // 2. Floor Trash vs Clean Rug
    if (upgrades.floor === 0) {
      const paperGeo = trackDyn(new THREE.DodecahedronGeometry(0.065, 0));
      const paperMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xd6d3cd, roughness: 0.95 }));
      const bottleGeo = trackDyn(new THREE.CylinderGeometry(0.032, 0.032, 0.19, 7));
      const bottleMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.35 }));
      const trashCoords: [number, number][] = [
        [-7.6, 5.5], [-6.9, 6.2], [-7.2, 6.8], [-8.1, 6.0],
        [-6.4, 5.9], [-7.8, 4.9], [-6.8, 7.3], [-7.0, 5.4],
      ];
      trashCoords.forEach(([tx, tz], i) => {
        if (i % 3 === 0) {
          const b = new THREE.Mesh(bottleGeo, bottleMat);
          b.rotation.z = Math.PI / 2;
          b.rotation.y = i * 1.1;
          b.position.set(tx, FLOOR_Y + 0.06, tz);
          dynamicGroup.add(b);
        } else {
          const p = new THREE.Mesh(paperGeo, paperMat);
          p.position.set(tx, FLOOR_Y + 0.07, tz);
          p.scale.set(1.2, 0.7, 1.0);
          dynamicGroup.add(p);
        }
      });
    } else {
      const rug = new THREE.Mesh(
        trackDyn(new THREE.BoxGeometry(1.6, 0.018, 1.2)),
        trackDyn(new THREE.MeshStandardMaterial({ color: 0x7c3e2e, roughness: 0.95 })),
      );
      rug.position.set(-7.3, FLOOR_Y + 0.036, 6.1);
      const rugBorder = new THREE.Mesh(
        trackDyn(new THREE.BoxGeometry(1.32, 0.02, 0.92)),
        trackDyn(new THREE.MeshStandardMaterial({ color: 0xc29b61, roughness: 0.92 })),
      );
      rugBorder.position.set(-7.3, FLOOR_Y + 0.037, 6.1);
      dynamicGroup.add(rug, rugBorder);
    }

    // 3. Pixel-art landscape painting directly above the bed headboard (tier 3 walls)
    if (upgrades.walls >= 3) {
      const picFrame = new THREE.Mesh(
        trackDyn(new THREE.BoxGeometry(0.035, 0.78, 1.16)),
        trackDyn(new THREE.MeshStandardMaterial({ color: 0x3b2818, roughness: 0.62 })),
      );
      picFrame.position.set(-9.51, 2.06, 7.3);
      const picTex = trackDyn(createPixelLandscapeTexture());
      const picInner = new THREE.Mesh(
        trackDyn(new THREE.PlaneGeometry(1.06, 0.68)),
        trackDyn(new THREE.MeshStandardMaterial({ map: picTex, roughness: 0.72 })),
      );
      picInner.rotation.y = Math.PI / 2;
      picInner.position.set(-9.49, 2.06, 7.3);
      dynamicGroup.add(picFrame, picInner);
    }

    // 4. Comfort: Sculpted Articulated Desk Lamp with Soft Warm Cone + Wall Heater
    if (upgrades.comfort >= 1) {
      const LAMP_X = -7.34;
      const LAMP_Z = 4.68;

      const lampGroup = new THREE.Group();
      lampGroup.position.set(LAMP_X, FLOOR_Y + 0.77, LAMP_Z);
      lampGroup.rotation.y = 0.42;

      // Turned/lathed stepped metal base + power switch
      const basePts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.095, 0.0),
        new THREE.Vector2(0.092, 0.012),
        new THREE.Vector2(0.068, 0.022),
        new THREE.Vector2(0.028, 0.032),
        new THREE.Vector2(0.02, 0.044),
      ];
      const lBase = new THREE.Mesh(trackDyn(new THREE.LatheGeometry(basePts, 18)), metalMat);
      const lSwitch = new THREE.Mesh(
        trackDyn(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 8)),
        brassMat,
      );
      lSwitch.position.set(0.045, 0.022, 0.02);

      // Articulated lower & upper arms + elbow joint
      const armLow = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.01, 0.012, 0.19, 10)), brassMat);
      armLow.position.set(-0.028, 0.125, -0.02);
      armLow.rotation.z = 0.28;
      armLow.rotation.x = -0.18;

      const elbow = new THREE.Mesh(trackDyn(new THREE.SphereGeometry(0.018, 10, 10)), metalMat);
      elbow.position.set(-0.056, 0.215, -0.04);

      const armHigh = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.009, 0.01, 0.17, 10)), brassMat);
      armHigh.position.set(-0.005, 0.275, -0.005);
      armHigh.rotation.z = -0.64;
      armHigh.rotation.x = 0.44;

      // Spun dome lamp shade head (angled gently toward center of desk)
      const headPivot = new THREE.Group();
      headPivot.position.set(0.048, 0.33, 0.035);
      headPivot.rotation.set(0.28, 0, -0.22);

      const shadeMat = trackDyn(
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: 0xd97706,
          emissiveIntensity: 0.72,
          roughness: 0.32,
          metalness: 0.18,
          side: THREE.DoubleSide,
        }),
      );
      lampShadeMat = shadeMat;

      const shadePts = [
        new THREE.Vector2(0.028, 0.068),
        new THREE.Vector2(0.058, 0.054),
        new THREE.Vector2(0.098, 0.016),
        new THREE.Vector2(0.128, -0.048),
      ];
      const lShade = new THREE.Mesh(trackDyn(new THREE.LatheGeometry(shadePts, 18)), shadeMat);
      const lCollar = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.026, 0.032, 0.035, 12)), brassMat);
      lCollar.position.y = 0.075;

      const bulbMat = trackDyn(new THREE.MeshBasicMaterial({ color: 0xfff5c0 }));
      lampBulbMat = bulbMat;
      const lBulb = new THREE.Mesh(trackDyn(new THREE.SphereGeometry(0.036, 10, 10)), bulbMat);
      lBulb.position.y = -0.012;

      // Soft warm volumetric light cone projecting down onto desk
      const coneTex = trackDyn(createLightConeTexture());
      const lightConeMat = trackDyn(
        new THREE.MeshBasicMaterial({
          map: coneTex,
          color: 0xffcf78,
          transparent: true,
          opacity: 0.24,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      deskLampConeMat = lightConeMat;
      const lightCone = new THREE.Mesh(
        trackDyn(new THREE.CylinderGeometry(0.068, 0.28, 0.37, 20, 1, true)),
        lightConeMat,
      );
      lightCone.position.y = -0.21;

      headPivot.add(lShade, lCollar, lBulb, lightCone);
      lampGroup.add(lBase, lSwitch, armLow, elbow, armHigh, headPivot);

      // Soft radial desk light pool
      const poolTex = trackDyn(createSoftGlowPoolTexture());
      const lightPoolMat = trackDyn(
        new THREE.MeshBasicMaterial({
          map: poolTex,
          color: 0xffcf7a,
          transparent: true,
          opacity: 0.28,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const lightPool = new THREE.Mesh(trackDyn(new THREE.PlaneGeometry(0.95, 0.95)), lightPoolMat);
      lightPool.rotation.x = -Math.PI / 2;
      lightPool.position.set(LAMP_X + 0.09, FLOOR_Y + 0.772, LAMP_Z + 0.14);
      deskLampPoolMat = lightPoolMat;

      const dLight = new THREE.PointLight(0xffa448, 1.35, 5.5, 1.5);
      dLight.position.set(LAMP_X + 0.08, FLOOR_Y + 1.02, LAMP_Z + 0.12);
      deskLampLight = dLight;

      // Wall-mounted electric heater on West wall (x = -9.47) between Fridge (z=5.15) and Bed (z=7.3)
      const heaterGroup = new THREE.Group();
      heaterGroup.position.set(-9.47, FLOOR_Y + 0.34, 6.12);
      heaterGroup.rotation.y = Math.PI / 2;

      const heater = new THREE.Mesh(
        trackDyn(new THREE.BoxGeometry(0.72, 0.42, 0.11)),
        trackDyn(new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.4 })),
      );
      const coils = new THREE.Mesh(
        trackDyn(new THREE.BoxGeometry(0.54, 0.18, 0.12)),
        trackDyn(
          new THREE.MeshStandardMaterial({
            color: 0xea580c,
            emissive: 0xc2410c,
            emissiveIntensity: 1.35,
            roughness: 0.45,
          }),
        ),
      );
      heaterGroup.add(heater, coils);

      dynamicGroup.add(lampGroup, lightPool, dLight, heaterGroup);
    }

    // 4b. Sculpted Coffee Maker with Mug, Portafilter & Steam (tiers 1..2) at x = -6.50, z = 4.65
    if (upgrades.coffee >= 1) {
      const cofGroup = new THREE.Group();
      cofGroup.position.set(-6.5, FLOOR_Y + 0.77, 4.65);
      cofGroup.rotation.y = 0.1;

      const isEspresso = upgrades.coffee >= 2;
      const bodyMat = trackDyn(
        new THREE.MeshStandardMaterial({
          color: isEspresso ? 0xdde3ec : 0x383e48,
          map: isEspresso ? chromeTex : darkPlasticTex,
          bumpMap: isEspresso ? brushedMetalBump : darkPlasticBump,
          bumpScale: 0.008,
          metalness: isEspresso ? 0.85 : 0.25,
          roughness: isEspresso ? 0.22 : 0.56,
        }),
      );
      const tankMat = trackDyn(
        new THREE.MeshStandardMaterial({
          color: 0xbae6fd,
          transparent: true,
          opacity: 0.45,
          roughness: 0.12,
        }),
      );
      const coffeeLiquidMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0x3b1d0b, roughness: 0.2 }));
      const mugMat = trackDyn(
        new THREE.MeshStandardMaterial({
          color: isEspresso ? 0xf59e0b : 0xf8fafc,
          roughness: 0.28,
        }),
      );

      // Beveled base + stainless drip tray grate
      const base = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.22, 0.032, 0.22)), knurlPlasticMat);
      base.position.y = 0.016;
      const grate = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.15, 0.006, 0.1)), chromeMat);
      grate.position.set(0, 0.035, 0.048);

      // Rear tower + translucent water tank
      const tower = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.19, 0.23, 0.1)), bodyMat);
      tower.position.set(0, 0.145, -0.048);
      const waterTank = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.15, 0.15, 0.05)), tankMat);
      waterTank.position.set(0, 0.16, -0.095);

      // Overhanging brew head + group head + portafilter handle
      const head = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.2, 0.058, 0.195)), bodyMat);
      head.position.set(0, 0.245, 0.002);

      const groupRing = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.038, 0.034, 0.026, 14)), chromeMat);
      groupRing.position.set(0, 0.205, 0.045);
      const pfHandle = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.009, 0.012, 0.09, 10)), knurlPlasticMat);
      pfHandle.rotation.x = Math.PI / 2;
      pfHandle.rotation.z = 0.35;
      pfHandle.position.set(-0.025, 0.202, 0.105);

      const pLedMat = trackDyn(
        new THREE.MeshBasicMaterial({
          color: coffeeVisualState === 'ready' ? 0x22c55e : coffeeVisualState === 'brewing' ? 0xf59e0b : 0xef4444,
        }),
      );
      coffeeLedMat = pLedMat;
      const powerLed = new THREE.Mesh(trackDyn(new THREE.SphereGeometry(0.01, 8, 8)), pLedMat);
      powerLed.position.set(0.065, 0.245, 0.102);

      // Ceramic Mug with handle + coffee crema surface
      const mugGroup = new THREE.Group();
      mugGroup.position.set(0, 0.038, 0.052);
      const mugBody = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.036, 0.03, 0.072, 14)), mugMat);
      mugBody.position.y = 0.036;
      const mugRim = new THREE.Mesh(trackDyn(new THREE.TorusGeometry(0.034, 0.0035, 6, 14)), mugMat);
      mugRim.rotation.x = Math.PI / 2;
      mugRim.position.y = 0.072;
      const mugHandle = new THREE.Mesh(trackDyn(new THREE.TorusGeometry(0.02, 0.005, 8, 12, Math.PI)), mugMat);
      mugHandle.rotation.z = -Math.PI / 2;
      mugHandle.position.set(0.034, 0.038, 0);
      const coffeeTop = new THREE.Mesh(trackDyn(new THREE.CircleGeometry(0.031, 14)), coffeeLiquidMat);
      coffeeTop.rotation.x = -Math.PI / 2;
      coffeeTop.position.set(0, 0.064, 0);
      coffeeTop.visible = coffeeVisualState === 'ready';
      coffeeLiquidMesh = coffeeTop;
      mugGroup.add(mugBody, mugRim, mugHandle, coffeeTop);

      // Gentle rising steam puffs above the mug
      const steamTex = trackDyn(createSteamPuffTexture());
      const steamGeo = trackDyn(new THREE.PlaneGeometry(0.08, 0.08));
      coffeeSteamPuffs = [];
      for (let s = 0; s < 4; s++) {
        const sMat = trackDyn(
          new THREE.MeshBasicMaterial({
            map: steamTex,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
        const sMesh = new THREE.Mesh(steamGeo, sMat);
        sMesh.position.set(0, 0.12 + s * 0.035, 0.052);
        sMesh.rotation.y = (s * Math.PI) / 4;
        sMesh.visible = coffeeVisualState === 'brewing' || coffeeVisualState === 'ready';
        cofGroup.add(sMesh);
        coffeeSteamPuffs.push({
          mesh: sMesh,
          mat: sMat,
          phase: s * 0.25,
          xOff: (s % 2 === 0 ? 1 : -1) * 0.01,
        });
      }

      cofGroup.add(base, grate, tower, waterTank, head, groupRing, pfHandle, powerLed, mugGroup);

      if (isEspresso) {
        const wand = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.0055, 0.0045, 0.105, 8)), chromeMat);
        wand.position.set(0.068, 0.155, 0.042);
        wand.rotation.z = -0.22;
        const gaugeRim = new THREE.Mesh(trackDyn(new THREE.TorusGeometry(0.023, 0.004, 8, 14)), chromeMat);
        gaugeRim.position.set(0, 0.245, 0.102);
        const gauge = new THREE.Mesh(
          trackDyn(new THREE.CircleGeometry(0.022, 12)),
          trackDyn(new THREE.MeshBasicMaterial({ color: 0xfef3c7 })),
        );
        gauge.position.set(0, 0.245, 0.104);
        const rail = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.18, 0.008, 0.15)), chromeMat);
        rail.position.set(0, 0.28, -0.02);
        cofGroup.add(wand, gaugeRim, gauge, rail);
      }

      const cofHit = new THREE.Mesh(
        trackDyn(new THREE.BoxGeometry(0.32, 0.34, 0.3)),
        trackDyn(new THREE.MeshBasicMaterial({ visible: false })),
      );
      cofHit.position.y = 0.16;
      cofHit.userData.isDynamic = true;
      cofHit.userData.interactive = {
        type: 'coffee',
        label: isEspresso ? 'Эспрессо-машина (выпить кофе)' : 'Кофеварка (выпить кофе)',
      } as InteractiveTarget;
      clickables.push(cofHit);
      cofGroup.add(cofHit);
      dynamicGroup.add(cofGroup);
    }

    // 5. BED (6 tiers: 0..5) in South-West corner (-8.65, 7.3)
    const bedGroup = new THREE.Group();
    bedGroup.position.set(-8.65, FLOOR_Y + 0.03, 7.3);

    const bedHit = new THREE.Mesh(
      trackDyn(new THREE.BoxGeometry(1.55, 0.95, 1.35)),
      trackDyn(new THREE.MeshBasicMaterial({ visible: false })),
    );
    bedHit.position.y = 0.45;
    bedHit.userData.isDynamic = true;
    bedHit.userData.interactive = {
      type: 'bed',
      label: 'Кровать (спать в выходные)',
    } as InteractiveTarget;
    clickables.push(bedHit);
    bedGroup.add(bedHit);

    if (upgrades.bed === 0) {
      const bagMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.25 }));
      const bag = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(1.1, 0.03, 0.75)), bagMat);
      bag.position.y = 0.015;
      bag.rotation.y = 0.14;
      const c1 = new THREE.Mesh(trackDyn(new THREE.DodecahedronGeometry(0.11, 0)), bagMat);
      c1.position.set(-0.3, 0.05, 0.15);
      c1.scale.set(1.5, 0.35, 1.2);
      bedGroup.add(bag, c1);
    } else if (upgrades.bed === 1) {
      const cardGeo = trackDyn(new THREE.BoxGeometry(1.38, 0.03, 0.85));
      const cardMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xa17c55, roughness: 0.95 }));
      const card1 = new THREE.Mesh(cardGeo, cardMat);
      card1.position.y = 0.015;
      const card2 = new THREE.Mesh(cardGeo, cardMat);
      card2.position.set(0.06, 0.035, -0.05);
      card2.rotation.y = -0.06;
      bedGroup.add(card1, card2);
    } else if (upgrades.bed === 2) {
      const mattress = new THREE.Mesh(
        trackDyn(new THREE.BoxGeometry(1.52, 0.16, 0.88)),
        trackDyn(new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.92 })),
      );
      mattress.position.y = 0.08;
      const pil = new THREE.Mesh(
        trackDyn(new THREE.BoxGeometry(0.32, 0.09, 0.5)),
        trackDyn(new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.88 })),
      );
      pil.position.set(-0.55, 0.19, 0);
      bedGroup.add(mattress, pil);
    } else if (upgrades.bed === 3) {
      const ironMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0x52453b, roughness: 0.65, metalness: 0.55 }));
      const frame = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(1.58, 0.08, 0.9)), ironMat);
      frame.position.y = 0.34;
      const legGeo = trackDyn(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 6));
      [[-0.74, -0.4], [0.74, -0.4], [-0.74, 0.4], [0.74, 0.4]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(legGeo, ironMat);
        leg.position.set(lx, 0.17, lz);
        bedGroup.add(leg);
      });
      const oldMat = new THREE.Mesh(
        trackDyn(new THREE.BoxGeometry(1.48, 0.14, 0.82)),
        trackDyn(new THREE.MeshStandardMaterial({ color: 0x7c7466, roughness: 0.95 })),
      );
      oldMat.position.y = 0.44;
      const springGeo = trackDyn(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 8, 1, true));
      const springMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xa1a1aa, metalness: 0.85, roughness: 0.3, wireframe: true }));
      [[-0.2, 0.15], [0.15, -0.18], [0.42, 0.12], [-0.35, -0.12]].forEach(([sx, sz], i) => {
        const sp = new THREE.Mesh(springGeo, springMat);
        sp.position.set(sx, 0.54, sz);
        sp.rotation.z = (i - 1.5) * 0.18;
        bedGroup.add(sp);
      });
      bedGroup.add(frame, oldMat);
    } else if (upgrades.bed === 4) {
      const woodMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.72 }));
      const base = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(1.64, 0.32, 0.96)), woodMat);
      base.position.y = 0.18;
      const hb = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.09, 0.78, 0.98)), woodMat);
      hb.position.set(-0.79, 0.41, 0);
      const sheetMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.85 }));
      const sheet = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(1.52, 0.18, 0.88)), sheetMat);
      sheet.position.y = 0.41;
      const blanket = new THREE.Mesh(
        trackDyn(new THREE.BoxGeometry(1.08, 0.195, 0.92)),
        trackDyn(new THREE.MeshStandardMaterial({ color: 0x2b5a82, roughness: 0.88 })),
      );
      blanket.position.set(0.25, 0.422, 0);
      const pil = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.3, 0.1, 0.56)), sheetMat);
      pil.position.set(-0.55, 0.53, 0);
      bedGroup.add(base, hb, sheet, blanket, pil);
    } else {
      const goldMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xf5c542, metalness: 0.9, roughness: 0.2 }));
      const darkWoodMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0x3f2414, roughness: 0.55 }));
      const base = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(1.74, 0.34, 1.26)), darkWoodMat);
      base.position.y = 0.19;
      const hb = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.1, 1.05, 1.28)), goldMat);
      hb.position.set(-0.82, 0.55, 0);
      const crownGeo = trackDyn(new THREE.SphereGeometry(0.14, 12, 10));
      const c1 = new THREE.Mesh(crownGeo, goldMat);
      c1.position.set(-0.82, 1.12, -0.58);
      const c2 = new THREE.Mesh(crownGeo, goldMat);
      c2.position.set(-0.82, 1.12, 0.58);
      const cMid = new THREE.Mesh(crownGeo, goldMat);
      cMid.scale.set(0.8, 1.3, 1.4);
      cMid.position.set(-0.82, 1.15, 0);
      const sheetMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 }));
      const sheet = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(1.58, 0.22, 1.16)), sheetMat);
      sheet.position.y = 0.44;
      const velvet = new THREE.Mesh(
        trackDyn(new THREE.BoxGeometry(1.16, 0.23, 1.22)),
        trackDyn(new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.72 })),
      );
      velvet.position.set(0.24, 0.452, 0);
      const pilGeo = trackDyn(new THREE.BoxGeometry(0.32, 0.12, 0.46));
      const p1 = new THREE.Mesh(pilGeo, sheetMat);
      p1.position.set(-0.56, 0.58, -0.28);
      const p2 = new THREE.Mesh(pilGeo, sheetMat);
      p2.position.set(-0.56, 0.58, 0.28);
      bedGroup.add(base, hb, c1, c2, cMid, sheet, velvet, p1, p2);
    }
    dynamicGroup.add(bedGroup);

    // 6. REFRIGERATOR (4 tiers: 0..3) at West wall (-9.15, 5.15)
    // Higher tiers hold progressively more food: fruits, vegetables, eggs + cola & dog food!
    const fridgeGroup = new THREE.Group();
    fridgeGroup.position.set(-9.15, FLOOR_Y + 0.03, 5.15);
    fridgeGroup.rotation.y = Math.PI / 2;

    const addFridgeFoodItems = (
      shelfYTop: number,
      shelfYBot: number,
      shelfYMid: number | null,
      fridgeTier: number,
    ) => {
      // Dog food pack on lower shelf (always available so player can feed stray dog!)
      const kibbleBag = new THREE.Mesh(
        trackDyn(new THREE.BoxGeometry(0.18, 0.22, 0.14)),
        trackDyn(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.82 })),
      );
      kibbleBag.position.set(-0.14, shelfYBot + 0.12, 0.04);
      const kibbleLabel = new THREE.Mesh(
        trackDyn(new THREE.BoxGeometry(0.14, 0.08, 0.15)),
        trackDyn(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 })),
      );
      kibbleLabel.position.set(-0.14, shelfYBot + 0.14, 0.04);
      kibbleBag.userData.isDynamic = true;
      kibbleBag.userData.interactive = {
        type: 'dog_food',
        label: 'Корм для собаки (взять)',
      } as InteractiveTarget;
      clickables.push(kibbleBag);
      fridgeGroup.add(kibbleBag, kibbleLabel);

      // Clickable red tomatoes on lower shelf (always available from tier 0+!)
      const throwTomatoMat = trackDyn(
        new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.32, metalness: 0.05 }),
      );
      const tomatoStemMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 }));
      const tomatoPlateMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 }));
      const tomatoCluster = new THREE.Group();
      tomatoCluster.position.set(0.03, shelfYBot + 0.015, 0.13);
      const tPlate = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.08, 0.068, 0.014, 12)), tomatoPlateMat);
      tomatoCluster.add(tPlate);
      [
        [-0.025, 0.032, 0.01],
        [0.026, 0.032, 0.015],
        [0.0, 0.033, -0.026],
      ].forEach(([tx, ty, tz]) => {
        const tom = new THREE.Mesh(trackDyn(new THREE.SphereGeometry(0.031, 10, 9)), throwTomatoMat);
        tom.scale.set(1.06, 0.88, 1.06);
        tom.position.set(tx, ty, tz);
        const calyx = new THREE.Mesh(trackDyn(new THREE.ConeGeometry(0.012, 0.014, 5)), tomatoStemMat);
        calyx.position.set(tx, ty + 0.028, tz);
        tomatoCluster.add(tom, calyx);
      });
      const tomatoHit = new THREE.Mesh(
        trackDyn(new THREE.BoxGeometry(0.18, 0.12, 0.18)),
        trackDyn(new THREE.MeshBasicMaterial({ visible: false })),
      );
      tomatoHit.position.set(0, 0.04, 0);
      tomatoHit.userData.isDynamic = true;
      tomatoHit.userData.interactive = {
        type: 'tomato',
        label: 'Помидор (взять)',
      } as InteractiveTarget;
      clickables.push(tomatoHit);
      tomatoCluster.add(tomatoHit);
      fridgeGroup.add(tomatoCluster);

      if (fridgeTier < 1) return;

      const colaRedMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.28, metalness: 0.22 }));
      const colaLabelMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.45 }));
      const darkColaMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0x2a0a0a, roughness: 0.18 }));

      // 2 Cola cans on top shelf
      [0.08, 0.17].forEach((cx) => {
        const can = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.033, 0.033, 0.115, 10)), colaRedMat);
        can.position.set(cx, shelfYTop + 0.068, 0.08);
        const band = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.034, 0.034, 0.038, 10)), colaLabelMat);
        band.position.set(cx, shelfYTop + 0.068, 0.08);
        can.userData.isDynamic = true;
        can.userData.interactive = {
          type: 'cola',
          label: 'Холодная кола (попить)',
        } as InteractiveTarget;
        clickables.push(can);
        fridgeGroup.add(can, band);
      });

      // 1.5L Cola bottle on bottom shelf
      const bottle = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.046, 0.048, 0.24, 10)), darkColaMat);
      bottle.position.set(0.14, shelfYBot + 0.13, 0.06);
      const bLabel = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.049, 0.049, 0.085, 10)), colaRedMat);
      bLabel.position.set(0.14, shelfYBot + 0.13, 0.06);
      bottle.userData.isDynamic = true;
      bottle.userData.interactive = {
        type: 'cola',
        label: 'Холодная кола (попить)',
      } as InteractiveTarget;
      clickables.push(bottle);
      fridgeGroup.add(bottle, bLabel);

      // Shared produce & egg materials
      const cartonMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.9 }));
      const eggWhiteMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xfef3e2, roughness: 0.55 }));
      const eggBrownMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xd9a97c, roughness: 0.6 }));
      const redAppleMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42 }));
      const greenAppleMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.42 }));
      const orangeMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.65 }));
      const bananaMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 }));
      const tomatoMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 }));
      const cucumberMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 }));
      const carrotMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.68 }));
      const cabbageMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.78 }));
      const grapeMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0x7e22ce, roughness: 0.35 }));
      const milkMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 }));
      const milkCapMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45 }));
      const juiceMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55 }));
      const cheeseMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.65 }));

      const addEggCarton = (cx: number, cy: number, cz: number, cols: number, rows: number) => {
        const trayW = cols * 0.048 + 0.02;
        const trayD = rows * 0.048 + 0.02;
        const tray = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(trayW, 0.022, trayD)), cartonMat);
        tray.position.set(cx, cy + 0.02, cz);
        fridgeGroup.add(tray);
        const eggGeo = trackDyn(new THREE.SphereGeometry(0.02, 8, 8));
        for (let ix = 0; ix < cols; ix++) {
          for (let iz = 0; iz < rows; iz++) {
            const egg = new THREE.Mesh(eggGeo, (ix + iz) % 2 === 0 ? eggWhiteMat : eggBrownMat);
            egg.scale.set(0.85, 1.18, 0.85);
            egg.position.set(
              cx - ((cols - 1) * 0.046) / 2 + ix * 0.046,
              cy + 0.038,
              cz - ((rows - 1) * 0.046) / 2 + iz * 0.046,
            );
            fridgeGroup.add(egg);
          }
        }
      };

      const addFruit = (fx: number, fy: number, fz: number, r: number, mat: THREE.Material) => {
        const mesh = new THREE.Mesh(trackDyn(new THREE.SphereGeometry(r, 9, 8)), mat);
        mesh.position.set(fx, fy + r + 0.008, fz);
        fridgeGroup.add(mesh);
      };

      const addCucumber = (cx: number, cy: number, cz: number, rotY: number) => {
        const cuc = new THREE.Mesh(trackDyn(new THREE.CapsuleGeometry(0.021, 0.11, 4, 7)), cucumberMat);
        cuc.rotation.set(Math.PI / 2, 0, rotY);
        cuc.position.set(cx, cy + 0.03, cz);
        fridgeGroup.add(cuc);
      };

      const addCarrot = (cx: number, cy: number, cz: number, rotY: number) => {
        const car = new THREE.Mesh(trackDyn(new THREE.ConeGeometry(0.022, 0.14, 7)), carrotMat);
        car.rotation.set(Math.PI / 2, 0, rotY);
        car.position.set(cx, cy + 0.03, cz);
        fridgeGroup.add(car);
      };

      // Tier 1: modest essentials (4 eggs, 2 apples, 1 cucumber)
      if (fridgeTier === 1) {
        addEggCarton(-0.11, shelfYTop, 0.02, 2, 2);
        addFruit(-0.08, shelfYTop, -0.09, 0.034, redAppleMat);
        addFruit(-0.01, shelfYTop, -0.08, 0.032, greenAppleMat);
        addCucumber(0.02, shelfYBot, -0.06, 0.25);
        return;
      }

      // Tier 2: well-stocked (6 eggs, milk carton, fruits on top, vegetables on middle shelf)
      addEggCarton(-0.14, shelfYTop, 0.05, 3, 2);
      addFruit(0.0, shelfYTop, -0.09, 0.036, redAppleMat);
      addFruit(-0.07, shelfYTop, -0.08, 0.034, greenAppleMat);
      addFruit(0.09, shelfYTop, -0.08, 0.038, orangeMat);
      addFruit(0.16, shelfYTop, -0.06, 0.037, orangeMat);

      // Banana pair on top shelf
      [-0.02, 0.01].forEach((bz, bi) => {
        const ban = new THREE.Mesh(trackDyn(new THREE.CapsuleGeometry(0.016, 0.11, 4, 7)), bananaMat);
        ban.rotation.set(0.1, 0.4 + bi * 0.2, Math.PI / 2 - 0.15);
        ban.position.set(-0.04, shelfYTop + 0.032, 0.14 + bz);
        fridgeGroup.add(ban);
      });

      if (shelfYMid !== null) {
        // Vegetables + cheese on middle shelf
        addFruit(-0.16, shelfYMid, 0.06, 0.032, tomatoMat);
        addFruit(-0.1, shelfYMid, 0.09, 0.03, tomatoMat);
        addFruit(-0.14, shelfYMid, -0.03, 0.033, tomatoMat);
        addCucumber(0.02, shelfYMid, 0.06, 0.18);
        addCucumber(0.04, shelfYMid, 0.12, -0.2);
        addCarrot(0.15, shelfYMid, 0.02, 0.3);
        addCarrot(0.18, shelfYMid, 0.08, -0.15);

        const cheese = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 3)), cheeseMat);
        cheese.position.set(-0.02, shelfYMid + 0.035, -0.1);
        fridgeGroup.add(cheese);
      }

      // Milk carton on bottom shelf
      const milk = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.075, 0.19, 0.075)), milkMat);
      milk.position.set(0.01, shelfYBot + 0.105, -0.06);
      const milkRoof = new THREE.Mesh(trackDyn(new THREE.ConeGeometry(0.052, 0.045, 4)), milkCapMat);
      milkRoof.rotation.y = Math.PI / 4;
      milkRoof.position.set(0.01, shelfYBot + 0.22, -0.06);
      fridgeGroup.add(milk, milkRoof);

      // Tier 3: overflowing luxury fridge (10 eggs, grapes, cabbage, extra fruit/veg, juice carton)
      if (fridgeTier >= 3) {
        addEggCarton(-0.2, shelfYTop, -0.11, 5, 2);
        addFruit(0.24, shelfYTop, -0.06, 0.036, redAppleMat);
        addFruit(0.27, shelfYTop, 0.04, 0.037, greenAppleMat);
        addFruit(0.25, shelfYTop, 0.12, 0.038, orangeMat);

        // Bunch of purple grapes
        const grapeGeo = trackDyn(new THREE.SphereGeometry(0.016, 6, 6));
        [
          [-0.04, 0.025, 0.0],
          [-0.015, 0.025, 0.02],
          [-0.065, 0.025, 0.018],
          [-0.04, 0.045, 0.012],
          [-0.02, 0.025, -0.022],
          [-0.055, 0.025, -0.02],
        ].forEach(([gx, gy, gz]) => {
          const g = new THREE.Mesh(grapeGeo, grapeMat);
          g.position.set(gx + 0.04, shelfYTop + gy, gz + 0.02);
          fridgeGroup.add(g);
        });

        if (shelfYMid !== null) {
          // Green cabbage + extra vegetables
          const cab = new THREE.Mesh(trackDyn(new THREE.DodecahedronGeometry(0.075, 1)), cabbageMat);
          cab.position.set(-0.24, shelfYMid + 0.08, -0.05);
          fridgeGroup.add(cab);
          addFruit(0.26, shelfYMid, -0.06, 0.033, tomatoMat);
          addFruit(0.24, shelfYMid, 0.03, 0.032, tomatoMat);
          addCucumber(0.11, shelfYMid, -0.1, 0.45);
          addCarrot(0.26, shelfYMid, 0.12, 0.15);
        }

        // Orange juice carton on bottom shelf
        const juice = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.08, 0.21, 0.08)), juiceMat);
        juice.position.set(0.27, shelfYBot + 0.115, -0.04);
        const jCap = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 8)), milkMat);
        jCap.position.set(0.27, shelfYBot + 0.23, -0.04);
        fridgeGroup.add(juice, jCap);
      }
    };

    const buildHollowFridge = (
      w: number,
      h: number,
      d: number,
      bodyMat: THREE.Material,
      innerMat: THREE.Material,
      isRusty: boolean,
      doubleStackedDoors = false,
      hasMidShelf = false,
    ) => {
      const back = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(w, h, 0.05)), bodyMat);
      back.position.set(0, h / 2, -d / 2 + 0.025);
      const sideL = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.05, h, d)), bodyMat);
      sideL.position.set(-w / 2 + 0.025, h / 2, 0);
      const sideR = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.05, h, d)), bodyMat);
      sideR.position.set(w / 2 - 0.025, h / 2, 0);
      const top = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(w, 0.06, d)), bodyMat);
      top.position.set(0, h - 0.03, 0);
      const bot = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(w, 0.07, d)), bodyMat);
      bot.position.set(0, 0.035, 0);

      const botFrac = hasMidShelf ? 0.22 : 0.26;
      const topFrac = hasMidShelf ? 0.59 : 0.56;
      const shelfBot = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(w - 0.1, 0.02, d - 0.1)), innerMat);
      shelfBot.position.set(0, h * botFrac, -0.02);
      const shelfTop = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(w - 0.1, 0.02, d - 0.1)), innerMat);
      shelfTop.position.set(0, h * topFrac, -0.02);
      if (hasMidShelf) {
        const shelfMid = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(w - 0.1, 0.02, d - 0.1)), innerMat);
        shelfMid.position.set(0, h * 0.41, -0.02);
        fridgeGroup.add(shelfMid);
      }

      const addHingedDoor = (doorY: number, doorH: number, withDispenser: boolean) => {
        // Hinged on local +X (= World -Z, North WINDOW side!) so it swings open toward the window
        const pivot = new THREE.Group();
        pivot.position.set(w / 2 - 0.02, doorY, d / 2);
        const door = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(w - 0.02, doorH, 0.05)), bodyMat);
        door.position.set(-(w / 2 - 0.02), 0, 0.025);
        door.userData.isDynamic = true;
        door.userData.interactive = {
          type: 'fridge',
          label: isRusty ? 'Ржавый холодильник (открыть/закрыть)' : 'Холодильник (открыть/закрыть)',
        } as InteractiveTarget;
        clickables.push(door);

        const handle = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.035, Math.min(0.28, doorH * 0.45), 0.05)), metalMat);
        handle.position.set(-(w - 0.1), 0.04, 0.06);
        pivot.add(door, handle);

        if (withDispenser) {
          const disp = new THREE.Mesh(
            trackDyn(new THREE.BoxGeometry(0.22, 0.3, 0.025)),
            trackDyn(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45 })),
          );
          disp.position.set(-(w / 2 - 0.02), 0.16, 0.055);
          const dispLed = new THREE.Mesh(
            trackDyn(new THREE.PlaneGeometry(0.14, 0.04)),
            trackDyn(new THREE.MeshBasicMaterial({ color: 0x38bdf8 })),
          );
          dispLed.position.set(-(w / 2 - 0.02), 0.25, 0.07);
          pivot.add(disp, dispLed);
        }

        fridgeDoorPivots.push(pivot);
        fridgeGroup.add(pivot);
      };

      if (doubleStackedDoors) {
        const divider = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(w - 0.08, 0.04, d - 0.06)), bodyMat);
        divider.position.set(0, h * 0.72, 0);
        const interiorGlow = new THREE.Mesh(
          trackDyn(new THREE.BoxGeometry(w - 0.16, 0.03, 0.04)),
          trackDyn(new THREE.MeshBasicMaterial({ color: 0xe0f2fe })),
        );
        interiorGlow.position.set(0, h * 0.68, d / 2 - 0.12);
        fridgeGroup.add(divider, interiorGlow);
        // Lower main chamber door + upper freezer door (both open toward the North window!)
        addHingedDoor(h * 0.36, h * 0.69, true);
        addHingedDoor(h * 0.86, h * 0.25, false);
      } else {
        addHingedDoor(h / 2, h - 0.04, false);
      }

      fridgeGroup.add(back, sideL, sideR, top, bot, shelfBot, shelfTop);
      return {
        shelfTopY: h * topFrac,
        shelfBotY: h * botFrac,
        shelfMidY: hasMidShelf ? h * 0.41 : null,
      };
    };

    if (upgrades.fridge === 0) {
      const rustMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.92, metalness: 0.25 }));
      const innerMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0x8d8978, roughness: 0.92 }));
      const { shelfTopY, shelfBotY } = buildHollowFridge(0.62, 1.28, 0.54, rustMat, innerMat, true);

      // Poop on top shelf (NO cola!)
      const poopMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.65 }));
      const pBase = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.08, 0.11, 0.06, 10)), poopMat);
      pBase.position.set(0.04, shelfTopY + 0.04, 0.04);
      const pMid = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.05, 0.085, 0.055, 10)), poopMat);
      pMid.position.set(0.04, shelfTopY + 0.09, 0.04);
      const pTop = new THREE.Mesh(trackDyn(new THREE.ConeGeometry(0.045, 0.06, 10)), poopMat);
      pTop.position.set(0.04, shelfTopY + 0.14, 0.04);
      fridgeGroup.add(pBase, pMid, pTop);
      fridgeGroup.rotation.z = 0.03;

      addFridgeFoodItems(shelfTopY, shelfBotY, null, 0);
    } else if (upgrades.fridge === 1) {
      const yellowMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xd6d1b8, roughness: 0.62, metalness: 0.05 }));
      const innerMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.5 }));
      const { shelfTopY, shelfBotY } = buildHollowFridge(0.58, 1.04, 0.52, yellowMat, innerMat, false);
      addFridgeFoodItems(shelfTopY, shelfBotY, null, 1);
    } else if (upgrades.fridge === 2) {
      const whiteMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xe4e6ea, roughness: 0.28, metalness: 0.08 }));
      const innerMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xf4f4f6, roughness: 0.35 }));
      const { shelfTopY, shelfBotY, shelfMidY } = buildHollowFridge(0.66, 1.58, 0.6, whiteMat, innerMat, false, false, true);
      addFridgeFoodItems(shelfTopY, shelfBotY, shelfMidY, 2);
    } else {
      const steelMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xc4c9d0, metalness: 0.88, roughness: 0.2 }));
      const innerMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.28 }));
      const { shelfTopY, shelfBotY, shelfMidY } = buildHollowFridge(0.86, 1.82, 0.66, steelMat, innerMat, false, true, true);
      addFridgeFoodItems(shelfTopY, shelfBotY, shelfMidY, 3);
    }
    dynamicGroup.add(fridgeGroup);

    // 6b. SCOPED SNIPER RIFLE leaning by the refrigerator when bird_rifle >= 1 (clear of North wall & fridge!)
    if (upgrades.bird_rifle >= 1) {
      const sGrp = new THREE.Group();
      sGrp.position.set(-8.46, FLOOR_Y + 0.03, 4.56);
      sGrp.rotation.set(-0.07, 0.18, -0.02);

      const stockMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.72 }));
      const gunSteelMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.3 }));
      const scopeGlassMat = trackDyn(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));

      // Rifle stock & receiver standing upright resting against north wall next to fridge
      const butt = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.055, 0.34, 0.11)), stockMat);
      butt.position.set(0, 0.17, 0);
      const body = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.05, 0.42, 0.075)), stockMat);
      body.position.set(0, 0.52, -0.01);
      const mag = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.036, 0.14, 0.085)), gunSteelMat);
      mag.position.set(0, 0.46, 0.065);
      const barrel = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.014, 0.018, 0.62, 8)), gunSteelMat);
      barrel.position.set(0, 0.96, -0.01);
      const muzzle = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.022, 0.022, 0.06, 8)), gunSteelMat);
      muzzle.position.set(0, 1.28, -0.01);

      // Optical Scope + lens + mounts
      const scopeTube = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.024, 0.024, 0.3, 10)), gunSteelMat);
      scopeTube.position.set(0, 0.66, 0.065);
      const scopeBell = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.033, 0.025, 0.07, 10)), gunSteelMat);
      scopeBell.position.set(0, 0.82, 0.065);
      const scopeLens = new THREE.Mesh(trackDyn(new THREE.CircleGeometry(0.027, 10)), scopeGlassMat);
      scopeLens.rotation.x = -Math.PI / 2;
      scopeLens.position.set(0, 0.856, 0.065);
      const mountA = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.024, 0.025, 0.055)), gunSteelMat);
      mountA.position.set(0, 0.58, 0.035);
      const mountB = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.024, 0.025, 0.055)), gunSteelMat);
      mountB.position.set(0, 0.72, 0.035);

      const sHit = new THREE.Mesh(
        trackDyn(new THREE.BoxGeometry(0.32, 1.35, 0.32)),
        trackDyn(new THREE.MeshBasicMaterial({ visible: false })),
      );
      sHit.position.set(0, 0.65, 0.02);
      sHit.userData.isDynamic = true;
      sHit.userData.interactive = {
        type: 'sniper_rifle',
        label: 'Инструмент от птиц (взять винтовку)',
      } as InteractiveTarget;
      clickables.push(sHit);

      sGrp.add(butt, body, mag, barrel, muzzle, scopeTube, scopeBell, scopeLens, mountA, mountB, sHit);
      sGrp.visible = sniperPropVisibleState;
      sniperPropGroup = sGrp;
      dynamicGroup.add(sGrp);
    }

    // 7. TOILET (5 tiers: 0..4) INSIDE SEPARATE BATHROOM ROOM (-5.48, 7.62)
    const toiletGroup = new THREE.Group();
    toiletGroup.position.set(-5.48, FLOOR_Y + 0.03, 7.62);
    toiletGroup.rotation.y = Math.PI; // facing North wall of bathroom

    const toiletHit = new THREE.Mesh(
      trackDyn(new THREE.BoxGeometry(0.95, 1.25, 1.15)),
      trackDyn(new THREE.MeshBasicMaterial({ visible: false })),
    );
    toiletHit.position.set(0, 0.55, 0.12);
    toiletHit.userData.isDynamic = true;
    toiletHit.userData.interactive = {
      type: 'toilet',
      label: 'Санузел',
    } as InteractiveTarget;
    clickables.push(toiletHit);
    toiletGroup.add(toiletHit);

    if (upgrades.toilet === 0) {
      const rim = new THREE.Mesh(
        trackDyn(new THREE.RingGeometry(0.16, 0.26, 14)),
        trackDyn(new THREE.MeshStandardMaterial({ color: 0x3b2f24, roughness: 0.95 })),
      );
      rim.rotation.x = -Math.PI / 2;
      rim.position.y = 0.01;
      const hole = new THREE.Mesh(
        trackDyn(new THREE.CircleGeometry(0.16, 14)),
        trackDyn(new THREE.MeshBasicMaterial({ color: 0x09090b })),
      );
      hole.rotation.x = -Math.PI / 2;
      hole.position.y = 0.012;
      toiletGroup.add(rim, hole);
    } else if (upgrades.toilet === 1) {
      // Raised wooden outhouse squat platform + bucket + paper peg
      const plankMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0x9c7a4c, roughness: 0.9 }));
      const deck = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.72, 0.04, 0.72)), plankMat);
      deck.position.set(0, 0.02, 0);
      const hole = new THREE.Mesh(
        trackDyn(new THREE.CircleGeometry(0.16, 14)),
        trackDyn(new THREE.MeshBasicMaterial({ color: 0x09090b })),
      );
      hole.rotation.x = -Math.PI / 2;
      hole.position.set(0, 0.043, 0.04);
      const p1 = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.19, 0.06, 0.66)), plankMat);
      p1.position.set(-0.24, 0.07, 0.02);
      const p2 = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.19, 0.06, 0.66)), plankMat);
      p2.position.set(0.24, 0.07, 0.02);
      const bucket = new THREE.Mesh(
        trackDyn(new THREE.CylinderGeometry(0.12, 0.095, 0.24, 12)),
        trackDyn(new THREE.MeshStandardMaterial({ color: 0x71717a, metalness: 0.7, roughness: 0.45 })),
      );
      bucket.position.set(-0.38, 0.12, -0.2);
      toiletGroup.add(deck, hole, p1, p2, bucket);
    } else if (upgrades.toilet === 2) {
      // Crooked old cracked toilet with overhead cistern & pull-chain pipe
      const stainedMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xc2bfa8, roughness: 0.72 }));
      const rustPipeMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.85, metalness: 0.4 }));
      const bowl = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.2, 0.14, 0.39, 12)), stainedMat);
      bowl.position.set(0, 0.195, 0.08);
      bowl.rotation.z = 0.04;
      const darkHole = new THREE.Mesh(
        trackDyn(new THREE.CircleGeometry(0.135, 12)),
        trackDyn(new THREE.MeshBasicMaterial({ color: 0x3b3528 })),
      );
      darkHole.rotation.x = -Math.PI / 2;
      darkHole.position.set(0, 0.395, 0.08);
      const pipe = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.028, 0.028, 1.05, 8)), rustPipeMat);
      pipe.position.set(0, 0.65, -0.22);
      const highTank = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.42, 0.32, 0.2)), stainedMat);
      highTank.position.set(0, 1.24, -0.22);
      highTank.rotation.z = -0.05;
      const chain = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.005, 0.005, 0.55, 6)), metalMat);
      chain.position.set(0.22, 0.94, -0.14);
      toiletGroup.add(bowl, darkHole, pipe, highTank, chain);
    } else if (upgrades.toilet === 3) {
      // Clean modern porcelain toilet + bath mat + floor paper holder
      const ceramicMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.15, metalness: 0.05 }));
      const matMesh = new THREE.Mesh(
        trackDyn(new THREE.BoxGeometry(0.68, 0.016, 0.78)),
        trackDyn(new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.92 })),
      );
      matMesh.position.set(0, 0.008, 0.2);
      const base = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.21, 0.16, 0.41, 16)), ceramicMat);
      base.position.set(0, 0.21, 0.06);
      const tank = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.42, 0.42, 0.19)), ceramicMat);
      tank.position.set(0, 0.58, -0.18);
      const seat = new THREE.Mesh(trackDyn(new THREE.TorusGeometry(0.165, 0.034, 8, 18)), ceramicMat);
      seat.rotation.x = Math.PI / 2;
      seat.position.set(0, 0.42, 0.06);
      const btn = new THREE.Mesh(
        trackDyn(new THREE.CylinderGeometry(0.028, 0.028, 0.025, 10)),
        trackDyn(new THREE.MeshStandardMaterial({ color: 0xe4e4e7, metalness: 0.9, roughness: 0.15 })),
      );
      btn.position.set(0, 0.8, -0.18);
      const tpStandPole = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.012, 0.014, 0.62, 8)), metalMat);
      tpStandPole.position.set(-0.36, 0.31, 0.04);
      const tpStandBase = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 12)), metalMat);
      tpStandBase.position.set(-0.36, 0.01, 0.04);
      const tpRoll = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 12)), ceramicMat);
      tpRoll.rotation.z = Math.PI / 2;
      tpRoll.position.set(-0.32, 0.58, 0.04);
      toiletGroup.add(matMesh, base, tank, seat, btn, tpStandPole, tpStandBase, tpRoll);
    } else {
      // Tier 4: Dentist-Chair Luxury Japanese Smart Throne (armrests + armrest button console + footrest ramp!)
      const sleekMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.12, metalness: 0.08 }));
      const chromeMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0xe4e4e7, metalness: 0.9, roughness: 0.15 }));
      const cushionMat = trackDyn(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 }));

      // Pedestal throne body + cyan base LED strip
      const base = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.48, 0.43, 0.64)), sleekMat);
      base.position.set(0, 0.215, 0);
      const ledStrip = new THREE.Mesh(
        trackDyn(new THREE.BoxGeometry(0.42, 0.025, 0.66)),
        trackDyn(new THREE.MeshBasicMaterial({ color: 0x06b6d4 })),
      );
      ledStrip.position.set(0, 0.04, 0);

      // Tall dentist-chair backrest + ergonomic headrest
      const backrest = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.48, 0.54, 0.11)), sleekMat);
      backrest.position.set(0, 0.7, -0.27);
      backrest.rotation.x = -0.14;
      const backrestPad = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.42, 0.44, 0.05)), cushionMat);
      backrestPad.position.set(0, 0.71, -0.21);
      backrestPad.rotation.x = -0.14;
      const headrest = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.3, 0.14, 0.09)), cushionMat);
      headrest.position.set(0, 1.03, -0.27);

      // Grounded left & right padded armrests (attached directly to toilet sides!)
      [-0.3, 0.3].forEach((ax) => {
        const strut = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.06, 0.6, 0.08)), chromeMat);
        strut.position.set(ax, 0.3, -0.04);
        const sideSkirt = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.08, 0.36, 0.5)), sleekMat);
        sideSkirt.position.set(ax * 0.95, 0.22, -0.02);
        const armPad = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.11, 0.06, 0.48)), cushionMat);
        armPad.position.set(ax, 0.61, 0.04);
        toiletGroup.add(strut, sideSkirt, armPad);
      });

      // Integrated multi-button control console ON TOP of right armrest (local -0.30 = left/accessible side!)
      const consoleBody = new THREE.Mesh(
        trackDyn(new THREE.BoxGeometry(0.15, 0.04, 0.26)),
        trackDyn(new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.6, roughness: 0.3 })),
      );
      consoleBody.position.set(-0.31, 0.655, 0.16);
      consoleBody.rotation.z = -0.22;
      const screenLed = new THREE.Mesh(
        trackDyn(new THREE.PlaneGeometry(0.09, 0.06)),
        trackDyn(new THREE.MeshBasicMaterial({ color: 0x22d3ee })),
      );
      screenLed.rotation.set(-Math.PI / 2, 0, 0);
      screenLed.rotation.y = -0.22;
      screenLed.position.set(-0.315, 0.68, 0.08);
      toiletGroup.add(consoleBody, screenLed);

      const btnColors = [0xef4444, 0x06b6d4, 0x38bdf8, 0xf59e0b, 0x22c55e, 0xa855f7];
      btnColors.forEach((col, idx) => {
        const colIdx = idx % 2;
        const rowIdx = Math.floor(idx / 2);
        const b = new THREE.Mesh(
          trackDyn(new THREE.CylinderGeometry(0.015, 0.015, 0.014, 10)),
          trackDyn(new THREE.MeshBasicMaterial({ color: col })),
        );
        b.position.set(-0.295 - colIdx * 0.036, 0.676 + colIdx * 0.008, 0.16 + rowIdx * 0.042);
        b.rotation.z = -0.22;
        toiletGroup.add(b);
      });

      // Angled Dentist-Chair Footrest Ramp ("трамплин для ног") extending forward (+Z)
      const rampBracket = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.18, 0.06, 0.42)), chromeMat);
      rampBracket.position.set(0, 0.14, 0.42);
      rampBracket.rotation.x = 0.42;
      const rampDeck = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.46, 0.045, 0.44)), sleekMat);
      rampDeck.position.set(0, 0.17, 0.46);
      rampDeck.rotation.x = 0.42;
      const rampPad = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.4, 0.02, 0.36)), cushionMat);
      rampPad.position.set(0, 0.198, 0.47);
      rampPad.rotation.x = 0.42;
      const footLip = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.46, 0.055, 0.04)), chromeMat);
      footLip.position.set(0, 0.095, 0.65);
      toiletGroup.add(rampBracket, rampDeck, rampPad, footLip);

      // Heated seat + auto-opening lid
      const heatedRim = new THREE.Mesh(trackDyn(new THREE.TorusGeometry(0.17, 0.034, 8, 18)), sleekMat);
      heatedRim.rotation.x = Math.PI / 2;
      heatedRim.position.set(0, 0.44, 0.04);
      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.46, -0.18);
      const lid = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.4, 0.03, 0.46)), sleekMat);
      lid.position.set(0, 0.015, 0.22);
      lidPivot.add(lid);
      smartToiletLidPivot = lidPivot;

      toiletGroup.add(base, ledStrip, backrest, backrestPad, headrest, heatedRim, lidPivot);
    }
    dynamicGroup.add(toiletGroup);
  };

  const drawMonitorLiveStrip = (phase: number) => {
    const ctx = monitorCtx;
    ctx.fillStyle = '#0e212a';
    ctx.fillRect(352, 12, 76, 30);
    // Live blinking telemetry dot
    const pulse = Math.sin(phase * 3.5) > -0.2;
    ctx.fillStyle = pulse ? '#22c55e' : '#14532d';
    ctx.beginPath();
    ctx.arc(364, 27, 4, 0, Math.PI * 2);
    ctx.fill();
    // Animated rail signal waveform bars
    for (let i = 0; i < 6; i++) {
      const barH = 5 + Math.round((Math.sin(phase * 4.2 + i * 0.9) * 0.5 + 0.5) * 14);
      ctx.fillStyle = i > 3 ? '#38bdf8' : '#34d399';
      ctx.fillRect(376 + i * 8, 36 - barH, 5, barH);
    }
    monitorTex.needsUpdate = true;
  };

  const updateBarrierConsole = (isDown: boolean, progress: number) => {
    leverPivot.rotation.x = THREE.MathUtils.lerp(-0.45, 0.55, progress);
    ledOpenMat.color.setHex(!isDown && progress < 0.05 ? 0x22c55e : 0x14331d);
    ledClosedMat.color.setHex(isDown || progress > 0.5 ? 0xef4444 : 0x3f1515);
  };

  const updateMonitorScreen = (
    dayCount: number,
    formattedTime: string,
    isWeekend: boolean,
    schedule: ScheduledTrain[],
    alertText: string | null,
    lang: Language = 'ru',
    tracksRemoved = false,
    homestead?: MonitorHomesteadInfo,
  ) => {
    const ctx = monitorCtx;
    ctx.fillStyle = '#091318';
    ctx.fillRect(0, 0, 512, 384);

    // Subtle crisp CRT grid lines
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
    ctx.lineWidth = 1;
    for (let gy = 60; gy < 384; gy += 32) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(512, gy);
      ctx.stroke();
    }

    const shortDay = getWeekdayName(dayCount, lang, true);
    const shortDate = formatShortAugustDate(dayCount, lang);
    ctx.fillStyle = tracksRemoved ? '#0f2d26' : '#122630';
    ctx.fillRect(0, 0, 512, 54);
    ctx.fillStyle = tracksRemoved ? '#34d399' : '#38bdf8';
    ctx.font = 'bold 19px monospace';
    ctx.fillText(
      tracksRemoved
        ? lang === 'en'
          ? `ESTATE · ${shortDate} (${shortDay})`
          : `УЧАСТОК · ${shortDate} (${shortDay})`
        : lang === 'en'
          ? `CROSSING · ${shortDate} (${shortDay})`
          : `ПЕРЕЕЗД · ${shortDate} (${shortDay})`,
      16,
      34,
    );
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'right';
    ctx.fillText(formattedTime, 494, 34);
    ctx.textAlign = 'left';

    if (tracksRemoved) {
      const cropNames: Record<GardenCropKind, string> =
        lang === 'en'
          ? { tomato: 'Tomato', carrot: 'Carrot', strawberry: 'Berry', pumpkin: 'Pumpkin' }
          : { tomato: 'Томаты', carrot: 'Морковь', strawberry: 'Ягода', pumpkin: 'Тыква' };
      const taskNames: Record<HomesteadTaskKind, string> =
        lang === 'en'
          ? {
              harvest_crop: 'Harvest a garden bed',
              pick_mushroom: 'Pick a yard mushroom',
              cook_bbq: 'Grill shashlik on BBQ',
              sell_stall: 'Sell produce at stall',
              heat_banya: 'Heat up the banya',
              play_guitar: 'Play a guitar chord',
              play_dog_ball: 'Kick ball for the dog',
              brew_coffee: 'Drink fresh coffee',
            }
          : {
              harvest_crop: 'Собрать урожай с грядки',
              pick_mushroom: 'Найти гриб во дворе',
              cook_bbq: 'Пожарить шашлык на мангале',
              sell_stall: 'Продать товар на прилавке',
              heat_banya: 'Растопить баню',
              play_guitar: 'Сыграть на гитаре',
              play_dog_ball: 'Поиграть в мяч с псом',
              brew_coffee: 'Выпить свежего кофе',
            };

      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(
        lang === 'en'
          ? `GARDEN & BASKET (${homestead?.basketCrops ?? 0} veg, ${homestead?.basketMushrooms ?? 0} mush)`
          : `ОГОРОД И КОРЗИНА (${homestead?.basketCrops ?? 0} ов., ${homestead?.basketMushrooms ?? 0} гр.)`,
        18,
        82,
      );

      const plots = homestead?.plots ?? [];
      plots.forEach((pl, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const px = 18 + col * 242;
        const py = 96 + row * 34;
        ctx.fillStyle = '#0f242c';
        ctx.fillRect(px, py, 234, 28);
        const stText =
          pl.stage === 'empty'
            ? lang === 'en'
              ? 'Empty'
              : 'Пусто'
            : pl.stage === 'ready'
              ? lang === 'en'
                ? 'READY!'
                : 'СОЗРЕЛО!'
              : pl.watered
                ? `${Math.round(pl.progress * 100)}%`
                : lang === 'en'
                  ? 'Dry!'
                  : 'Полить!';
        ctx.fillStyle = pl.stage === 'ready' ? '#4ade80' : pl.stage === 'growing' && !pl.watered ? '#fbbf24' : '#cbd5e1';
        ctx.font = '14px sans-serif';
        ctx.fillText(`${idx + 1}. ${cropNames[pl.crop]}: ${stText}`, px + 10, py + 19);
      });

      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(lang === 'en' ? 'TODAY TASKS:' : 'ДЕЛА НА СЕГОДНЯ:', 18, 186);

      const tasks = homestead?.tasks ?? [];
      tasks.slice(0, 3).forEach((tk, idx) => {
        const ty = 212 + idx * 28;
        ctx.fillStyle = tk.completed ? '#475569' : '#e2e8f0';
        ctx.font = '15px sans-serif';
        const prefix = tk.completed ? '✓ ' : '• ';
        ctx.fillText(`${prefix}${taskNames[tk.kind]} (+${tk.reward}₽)`, 20, ty);
      });

      const order = homestead?.shashlikOrder;
      if (order && order.status !== 'none') {
        ctx.fillStyle = order.status === 'ringing' ? '#7c2d12' : order.status === 'ready' ? '#064e3b' : '#1e3a8a';
        ctx.fillRect(14, 294, 484, 72);
        ctx.strokeStyle = order.status === 'ringing' ? '#f59e0b' : order.status === 'ready' ? '#34d399' : '#60a5fa';
        ctx.lineWidth = 3;
        ctx.strokeRect(14, 294, 484, 72);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 16px sans-serif';
        const orderTitle =
          order.status === 'ringing'
            ? lang === 'en'
              ? `CALLING: ${order.customerName} (+${order.reward}₽)`
              : `ЗВОНОК: ${order.customerName} (+${order.reward}₽)`
            : order.status === 'accepted'
              ? lang === 'en'
                ? `SHASHLIK ORDER: Cook on BBQ! (+${order.reward}₽)`
                : `ЗАКАЗ ШАШЛЫКА: Пожарьте на мангале! (+${order.reward}₽)`
              : lang === 'en'
                ? `ORDER READY: Deliver at roadside stall (+${order.reward}₽)`
                : `ШАШЛЫК ГОТОВ: Выдайте у прилавка (+${order.reward}₽)`;
        ctx.fillText(orderTitle.slice(0, 44), 24, 336);
        drawMonitorLiveStrip(monitorLivePhase);
        return;
      }
    } else if (isWeekend) {
      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(lang === 'en' ? 'WEEKEND — DAY OFF' : 'ВЫХОДНОЙ ДЕНЬ', 24, 130);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '19px sans-serif';
      ctx.fillText(lang === 'en' ? 'No shift. No trains running.' : 'Смены нет. Поезда не ходят.', 24, 168);
      ctx.fillText(
        lang === 'en' ? 'You can rest and sleep until Monday.' : 'Можно отдохнуть и выспаться.',
        24,
        198,
      );
    } else {
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(lang === 'en' ? 'SHIFT SCHEDULE:' : 'РАСПИСАНИЕ НА СМЕНУ:', 18, 84);

      let y = 116;
      schedule.forEach((tr) => {
        if (tr.isSurprise && tr.status === 'scheduled' && !tr.warnedHour) {
          return;
        }
        const mins = Math.floor((tr.arrivalSec / 600) * 24 * 60);
        const hh = Math.floor(mins / 60) % 24;
        const mm = mins % 60;
        const timeStr = `${hh.toString().padStart(2, '0')}:${mm.toString().padStart(2, '0')}`;

        ctx.fillStyle =
          tr.status === 'passed'
            ? '#475569'
            : tr.status === 'passing' || tr.status === 'approaching'
              ? '#fbbf24'
              : '#e2e8f0';
        ctx.font = 'bold 17px monospace';
        ctx.fillText(timeStr, 18, y);

        ctx.font = '16px sans-serif';
        const statusTag =
          tr.status === 'passed'
            ? lang === 'en'
              ? ' [PASSED]'
              : ' [ПРОШЁЛ]'
            : tr.status === 'passing'
              ? lang === 'en'
                ? ' [CROSSING]'
                : ' [НА ПЕРЕЕЗДЕ]'
              : tr.status === 'approaching'
                ? lang === 'en'
                  ? ' [APPROACHING]'
                  : ' [ПОДХОДИТ]'
                : '';
        ctx.fillText(
          `${localizeTrainCode(tr.code, lang)} ${localizeTrainRoute(tr.routeName, lang)}${statusTag}`.slice(0, 40),
          82,
          y,
        );
        y += 34;
      });
    }

    if (alertText && !tracksRemoved) {
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(14, 282, 484, 84);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3;
      ctx.strokeRect(14, 282, 484, 84);
      ctx.fillStyle = '#fef2f2';
      ctx.font = 'bold 17px sans-serif';
      const words = alertText.split(' ');
      let line1 = '';
      let line2 = '';
      words.forEach((w) => {
        if ((line1 + ' ' + w).length < 40 && !line2) line1 = (line1 + ' ' + w).trim();
        else line2 = (line2 + ' ' + w).trim();
      });
      ctx.fillText(line1, 26, 316);
      if (line2) ctx.fillText(line2, 26, 346);
    } else {
      ctx.fillStyle = '#0f2027';
      ctx.fillRect(14, 300, 484, 64);
      ctx.fillStyle = '#64748b';
      ctx.font = '16px sans-serif';
      ctx.fillText(
        tracksRemoved
          ? lang === 'en'
            ? 'Click PC for estate projects & stats.'
            : 'Нажмите ПК для проектов участка.'
          : lang === 'en'
            ? 'Track clear. Click PC for schedule & booth shop.'
            : 'Путь свободен. Нажмите ПК для расписания и будки.',
        22,
        338,
      );
    }

    drawMonitorLiveStrip(monitorLivePhase);
  };

  const updateClockScreen = (dayCount: number, formattedTime: string, lang: Language = 'ru') => {
    const ctx = clockCtx;
    ctx.fillStyle = '#0a0a0c';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#27272a';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 120);

    const shortDay = getWeekdayName(dayCount, lang, true);
    const shortDate = formatShortAugustDate(dayCount, lang);
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 17px monospace';
    ctx.fillText(`${shortDate} · ${shortDay}`, 16, 32);

    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 62px monospace';
    ctx.fillText(formattedTime, 24, 102);
    clockTex.needsUpdate = true;
  };

  const updateCalendarScreen = (dayCount: number, lang: Language = 'ru') => {
    const ctx = calCtx;
    const augDay = getAugustDay(dayCount);
    const weekday = getWeekdayName(dayCount, lang, false).toUpperCase();
    const isWeekend = ((dayCount % 7) + 7) % 7 >= 5;
    const note = getAugustCalendarNote(augDay, lang);

    // Tear-off paper background
    ctx.fillStyle = '#faf6ee';
    ctx.fillRect(0, 0, 384, 512);
    ctx.strokeStyle = '#d6cfc2';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 378, 506);

    // Red top month header
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 0, 384, 92);
    ctx.fillStyle = '#fef2f2';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lang === 'en' ? 'AUGUST' : 'АВГУСТ', 192, 62);

    // Big day number (works for 1..31..125+)
    ctx.fillStyle = isWeekend ? '#b91c1c' : '#18181b';
    const numStr = String(augDay);
    ctx.font = numStr.length >= 3 ? 'bold 138px sans-serif' : 'bold 172px sans-serif';
    ctx.fillText(numStr, 192, 265);

    // Weekday strip
    ctx.fillStyle = isWeekend ? '#fee2e2' : '#e7e5e4';
    ctx.fillRect(28, 294, 328, 42);
    ctx.fillStyle = isWeekend ? '#991b1b' : '#27272a';
    ctx.font = 'bold 21px sans-serif';
    ctx.fillText(weekday, 192, 322);

    // Horizontal divider
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(28, 352, 328, 2);

    // Daily event note wrapped neatly
    ctx.fillStyle = '#334155';
    ctx.font = '19px sans-serif';
    const words = note.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width > 322 && current) {
        lines.push(current);
        current = w;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);

    const startY = 388;
    lines.slice(0, 4).forEach((ln, idx) => {
      ctx.fillText(ln, 192, startY + idx * 27);
    });
    ctx.textAlign = 'left';
    calTex.needsUpdate = true;
  };

  const updateLighting = (isNight: boolean, comfortLevel: number) => {
    // Desk lamp stays lit independently even when the main cabin ceiling light is switched off
    if (deskLampLight) {
      deskLampLight.color.setHex(isNight ? 0xffa042 : 0xffcf78);
      deskLampLight.intensity = !cabinLightOn
        ? isNight
          ? 1.85
          : 0.72
        : isNight
          ? 1.55
          : 0.6;
    }
    if (deskLampPoolMat) {
      deskLampPoolMat.opacity = !cabinLightOn ? (isNight ? 0.36 : 0.18) : isNight ? 0.28 : 0.14;
    }
    if (deskLampConeMat) {
      deskLampConeMat.opacity = !cabinLightOn ? (isNight ? 0.32 : 0.16) : isNight ? 0.24 : 0.12;
    }
    if (lampShadeMat) {
      lampShadeMat.emissiveIntensity = !cabinLightOn ? 1.45 : 1.15;
      lampShadeMat.color.setHex(0xfacc15);
    }
    if (lampBulbMat) {
      lampBulbMat.color.setHex(0xfff5c0).multiplyScalar(1.75);
    }

    if (!cabinLightOn) {
      cabinLight.intensity = 0;
      ceilingBulbMat.color.setHex(0x27272a);
      monitorLight.intensity = isNight ? 0.34 : 0.1;

      if (neonCeilingLight) neonCeilingLight.intensity = 0;
      if (neonStripMat) neonStripMat.color.setHex(0x0f2537);

      const tintHex = isNight ? 0x1c2028 : 0x4c515a;
      wallMat.color.setHex(tintHex);
      floorMat.color.setHex(tintHex);
      ceilingMat.color.setHex(ceilingBaseHex).multiplyScalar(isNight ? 0.14 : 0.34);
      return;
    }

    wallMat.color.setHex(0xffffff);
    floorMat.color.setHex(0xffffff);
    ceilingMat.color.setHex(ceilingBaseHex);

    const baseIntensity = isNight ? (comfortLevel >= 1 ? 1.05 : 0.72) : comfortLevel >= 1 ? 0.45 : 0.3;
    cabinLight.intensity = baseIntensity;
    cabinLight.color.setHex(isNight ? (comfortLevel >= 1 ? 0xffa858 : 0xffbd75) : 0xffe4bd);
    ceilingBulbMat.color.setHex(isNight ? 0xffe099 : 0xfff3d1).multiplyScalar(isNight ? 1.7 : 1.35);

    monitorLight.intensity = isNight ? 0.68 : 0.22;

    if (neonCeilingLight) {
      neonCeilingLight.intensity = isNight ? 1.05 : 0.45;
    }
    if (neonStripMat) {
      neonStripMat.color.setHex(0x38bdf8).multiplyScalar(isNight ? 1.75 : 1.35);
    }
  };

  const setCoffeeState = (state: 'idle' | 'brewing' | 'ready') => {
    coffeeVisualState = state;
    if (coffeeLedMat) {
      coffeeLedMat.color.setHex(state === 'ready' ? 0x22c55e : state === 'brewing' ? 0xf59e0b : 0xef4444);
    }
    if (coffeeLiquidMesh) {
      coffeeLiquidMesh.visible = state === 'ready';
    }
    const steamActive = state === 'brewing' || state === 'ready';
    coffeeSteamPuffs.forEach((p) => {
      p.mesh.visible = steamActive;
    });
  };

  const setFridgeOpen = (open: boolean) => {
    fridgeOpenTarget = open;
  };

  const setExteriorDoorOpen = (open: boolean) => {
    extDoorOpenTarget = open;
  };

  const setBathroomDoorOpen = (open: boolean) => {
    bathDoorOpenTarget = open;
  };

  const setTrapdoorOpen = (open: boolean) => {
    trapdoorOpenTarget = open;
    cellarHoleHit.visible = open;
  };

  const setRadioStation = (station: RadioStation) => {
    const colorMap: Record<RadioStation, number> = {
      off: 0x3b3b3b,
      chanson: 0xffd080,
      talk: 0x7dd3fc,
      lounge: 0xd8b4fe,
      ambient: 0x6ee7b7,
    };
    radioDialMat.color.setHex(colorMap[station]);
    if (station !== 'off') {
      radioDialMat.color.multiplyScalar(1.32);
    }
  };

  const setDeskFanOn = (on: boolean) => {
    deskFanOn = on;
  };

  const setCabinLightOn = (on: boolean) => {
    cabinLightOn = on;
    switchRocker.rotation.x = on ? 0.25 : -0.25;
  };

  const setPhoneRinging = (ringing: boolean) => {
    phoneRinging = ringing;
    if (!ringing) {
      phoneLedMat.color.setHex(0x334155);
      phoneGroup.rotation.z = 0;
      handsetBar.position.y = 0.095;
    }
  };

  const triggerDuckSquish = () => {
    duckSquishTimer = 0.42;
  };

  const triggerGuitarPlay = () => {
    guitarSwayTimer = 0.55;
  };

  const setSniperPropVisible = (visible: boolean) => {
    sniperPropVisibleState = visible;
    if (sniperPropGroup) {
      sniperPropGroup.visible = visible;
    }
  };

  const updateAnimations = (dt: number, playerPos: THREE.Vector3) => {
    if (fridgeDoorPivots.length > 0) {
      const targetAngle = fridgeOpenTarget ? 1.48 : 0;
      fridgeCurrentAngle = THREE.MathUtils.damp(fridgeCurrentAngle, targetAngle, 7.5, dt);
      fridgeDoorPivots.forEach((pv) => {
        pv.rotation.y = fridgeCurrentAngle;
      });
    }
    extDoorAngle = THREE.MathUtils.damp(extDoorAngle, extDoorOpenTarget ? -1.45 : 0, 6.5, dt);
    extDoorPivot.rotation.y = extDoorAngle;

    bathDoorAngle = THREE.MathUtils.damp(bathDoorAngle, bathDoorOpenTarget ? 1.45 : 0, 7.0, dt);
    bathDoorPivot.rotation.y = bathDoorAngle;

    trapdoorAngle = THREE.MathUtils.damp(trapdoorAngle, trapdoorOpenTarget ? 1.62 : 0, 7.2, dt);
    trapdoorPivot.rotation.z = trapdoorAngle;

    if (smartToiletLidPivot) {
      const dist = playerPos.distanceTo(new THREE.Vector3(-5.48, 1.68, 7.62));
      const targetLid = dist < 1.85 ? -1.42 : 0;
      smartToiletLidAngle = THREE.MathUtils.damp(smartToiletLidAngle, targetLid, 6.5, dt);
      smartToiletLidPivot.rotation.x = smartToiletLidAngle;
    }

    if (deskFanOn) {
      fanRotor.rotation.z -= dt * 18.0;
    }
    if (phoneRinging) {
      phoneRingAnimPhase += dt * 32;
      const flash = Math.sin(phoneRingAnimPhase * 0.25) > 0;
      phoneLedMat.color.setHex(flash ? 0xef4444 : 0xf59e0b);
      phoneGroup.rotation.z = Math.sin(phoneRingAnimPhase) * 0.045;
      handsetBar.position.y = 0.106 + Math.abs(Math.sin(phoneRingAnimPhase * 0.8)) * 0.014;
    }
    if (duckSquishTimer > 0) {
      duckSquishTimer = Math.max(0, duckSquishTimer - dt);
      const t = duckSquishTimer / 0.42;
      const bounce = Math.sin(t * Math.PI * 2);
      duckGroup.scale.set(1 + bounce * 0.12, 1 - bounce * 0.16, 1 + bounce * 0.12);
    } else {
      duckGroup.scale.set(1, 1, 1);
    }
    if (guitarSwayTimer > 0) {
      guitarSwayTimer = Math.max(0, guitarSwayTimer - dt);
      guitarGroup.rotation.z = Math.sin((guitarSwayTimer / 0.55) * Math.PI * 3) * 0.04;
    } else {
      guitarGroup.rotation.z = 0;
    }

    // Rising coffee mug steam puffs
    if (coffeeSteamPuffs.length > 0 && (coffeeVisualState === 'brewing' || coffeeVisualState === 'ready')) {
      const steamRate = coffeeVisualState === 'brewing' ? 0.52 : 0.34;
      for (let i = 0; i < coffeeSteamPuffs.length; i++) {
        const puff = coffeeSteamPuffs[i];
        puff.phase = (puff.phase + dt * steamRate) % 1;
        const p = puff.phase;
        puff.mesh.position.y = 0.115 + p * 0.17;
        puff.mesh.position.x = puff.xOff + Math.sin(p * Math.PI * 2 + i) * 0.012;
        const s = 0.72 + p * 0.95;
        puff.mesh.scale.set(s, s, 1);
        puff.mat.opacity = Math.sin(p * Math.PI) * (coffeeVisualState === 'brewing' ? 0.48 : 0.36);
      }
    }

    // Live monitor telemetry pulse when inside or near the dispatcher cabin
    monitorLiveTimer += dt;
    if (monitorLiveTimer >= 0.25) {
      monitorLiveTimer = 0;
      if (playerPos.x >= -10.5 && playerPos.x <= -3.5 && playerPos.z >= 3.0 && playerPos.z <= 9.5) {
        monitorLivePhase += 0.25;
        drawMonitorLiveStrip(monitorLivePhase);
      }
    }
  };

  scene.add(group);

  return {
    group,
    clickables,
    rebuildDynamicProps,
    updateBarrierConsole,
    updateMonitorScreen,
    updateClockScreen,
    updateCalendarScreen,
    updateLighting,
    setFridgeOpen,
    setExteriorDoorOpen,
    setBathroomDoorOpen,
    setTrapdoorOpen,
    setRadioStation,
    setCoffeeState,
    setDeskFanOn,
    setCabinLightOn,
    setPhoneRinging,
    triggerDuckSquish,
    triggerGuitarPlay,
    setSniperPropVisible,
    updateAnimations,
    dispose: () => {
      clearDynamicGroup();
      staticDisposables.forEach((d) => d.dispose());
    },
  };
}
