import * as THREE from 'three';
import type { CatAudioEngine } from './audio';
import { createHaystackWithPitchfork } from './barnProps';
import { createBogeymanSilhouette } from './bogeyman';
import {
  addInstancedGrassTufts,
  addInstancedPebbles,
  addInstancedWildflowers,
  createButterflyPool,
  updateButterflyPool,
  type FlowerPlacement,
} from './natureDetails';
import type { RetroMaterialFactory } from './retroPipeline';
import type { ApartmentTextures } from './textures';
import type { AABBCollider } from './types';

export interface MissingKitten {
  id: string;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  rescued: boolean;
}

export interface ForestWorld {
  root: THREE.Group;
  colliders: AABBCollider[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  spawnPos: THREE.Vector3;
  spawnYaw: number;
  spawnPitch: number;
  kittens: MissingKitten[];
  chaseBogey: THREE.Group;
  clampToWalkable: (pos: THREE.Vector3) => void;
  activateChase: (catPos: THREE.Vector3) => void;
  closeBarnForChoice: () => void;
  update: (dt: number, nowMs: number, catPos: THREE.Vector3, audio: CatAudioEngine) => {
    hitStreetBlock: boolean;
    bogeymanCaught: boolean;
  };
  resetLevelState: () => void;
}

function getMainTrailX(z: number): number {
  const t = THREE.MathUtils.clamp((z - 20) / 82, 0, 1);
  return Math.sin(t * Math.PI * 3.0) * 3.6;
}

function createCrossedTree2D(
  tex: THREE.Texture,
  retro: RetroMaterialFactory,
  w: number,
  h: number,
  tint = 0xffffff,
): THREE.Group {
  const mat = retro.lambert({
    map: tex,
    color: tint,
    alphaTest: 0.45,
    side: THREE.DoubleSide,
  });
  const geo = new THREE.PlaneGeometry(w, h);
  const g = new THREE.Group();
  const p1 = new THREE.Mesh(geo, mat);
  p1.position.y = h / 2;
  const p2 = new THREE.Mesh(geo, mat);
  p2.position.y = h / 2;
  p2.rotation.y = Math.PI / 2;
  g.add(p1, p2);
  return g;
}

export function buildForestLevel(
  parentScene: THREE.Scene,
  tex: ApartmentTextures,
  retro: RetroMaterialFactory,
): ForestWorld {
  const root = new THREE.Group();
  parentScene.add(root);

  const colliders: AABBCollider[] = [];
  const kittens: MissingKitten[] = [];
  const redEyePairs: THREE.Group[] = [];

  const addCollider = (
    id: string,
    cx: number,
    cz: number,
    w: number,
    d: number,
    minY: number,
    maxY: number,
    surface: 'wood' | 'tile' = 'wood',
  ): AABBCollider => {
    const col: AABBCollider = {
      id,
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minY,
      maxY,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      surface,
      blocksOwner: false,
    };
    colliders.push(col);
    return col;
  };

  const barnWoodMat = retro.lambert({ map: tex.barnWood, color: 0xcabca8 });
  const darkWoodMat = retro.lambert({ color: 0x312419 });
  const hayMat = retro.lambert({ color: 0x856f39 });
  const cardboardMat = retro.lambert({ map: tex.cardboardBox, color: 0xdfcdb2 });
  const roofMat = retro.lambert({ color: 0x2e2724 });
  const forestFloorMat = retro.lambert({ map: tex.grassYard, color: 0x73826d });
  const trailDirtMat = retro.lambert({ map: tex.dirtTrail, color: 0xc9b59b });
  const bulbGlowMat = retro.basic({ color: 0xeab966 });

  // =========================================================================
  // 1. SAME BARN (z = 12..20) WITH EMPTY BOX & STREET DOORWAY INVISIBLY BLOCKED
  // =========================================================================
  const barnGroup = new THREE.Group();
  const barnFloor = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 8.2, 4, 4), barnWoodMat);
  barnFloor.rotation.x = -Math.PI / 2;
  barnFloor.position.set(0, 0.015, 16.0);
  barnGroup.add(barnFloor);

  const barnWallH = 3.5;
  const addBarnWall = (id: string, x: number, z: number, w: number, d: number, h = barnWallH, baseY = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), barnWoodMat);
    m.position.set(x, baseY + h / 2, z);
    barnGroup.add(m);
    addCollider(id, x, z, w, d, baseY, baseY + h);
  };

  // Front doorway (z = 12, facing old street trail) is OPEN visually but BLOCKED by invisible barrier!
  addBarnWall('f_barn_front_l', -2.9, 12.05, 2.8, 0.24);
  addBarnWall('f_barn_front_r', 2.9, 12.05, 2.8, 0.24);
  addBarnWall('f_barn_front_top', 0, 12.05, 3.2, 0.24, 1.1, 2.4);
  addCollider('f_street_invisible_block', 0, 12.05, 3.3, 0.35, 0, 3.0);

  // Back doorway (z = 20, facing +Z deep dark forest) is OPEN until player runs back inside!
  addBarnWall('f_barn_back_l', -2.9, 19.95, 2.8, 0.24);
  addBarnWall('f_barn_back_r', 2.9, 19.95, 2.8, 0.24);
  addBarnWall('f_barn_back_top', 0, 19.95, 3.2, 0.24, 1.1, 2.4);

  const barnDoorL = new THREE.Group();
  barnDoorL.position.set(-1.5, 0, 19.95);
  const doorPanelMat = retro.lambert({ map: tex.barnWood, color: 0x998874 });
  const doorMeshL = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 0.14), doorPanelMat);
  doorMeshL.position.set(0.75, 1.2, 0);
  barnDoorL.add(doorMeshL);
  barnDoorL.rotation.y = -1.45; // Swung open outward
  barnGroup.add(barnDoorL);

  const barnDoorR = new THREE.Group();
  barnDoorR.position.set(1.5, 0, 19.95);
  const doorMeshR = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 0.14), doorPanelMat);
  doorMeshR.position.set(-0.75, 1.2, 0);
  barnDoorR.add(doorMeshR);
  barnDoorR.rotation.y = 1.45; // Swung open outward
  barnGroup.add(barnDoorR);

  const barnDoorCollider = addCollider('f_barn_back_closed_door', 0, 19.95, 3.2, 0.35, 0, 3.0);
  barnDoorCollider.disabled = true;

  addBarnWall('f_barn_left', -4.2, 16.0, 0.24, 8.2);
  addBarnWall('f_barn_right', 4.2, 16.0, 0.24, 8.2);

  const barnRoofL = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.16, 8.6), roofMat);
  barnRoofL.position.set(-2.15, 4.15, 16.0);
  barnRoofL.rotation.z = 0.34;
  const barnRoofR = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.16, 8.6), roofMat);
  barnRoofR.position.set(2.15, 4.15, 16.0);
  barnRoofR.rotation.z = -0.34;
  barnGroup.add(barnRoofL, barnRoofR);

  for (const bz of [14.0, 17.8]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.18, 0.2), darkWoodMat);
    beam.position.set(0, 3.2, bz);
    barnGroup.add(beam);
  }

  [
    { x: -2.85, z: 18.25, ry: Math.PI - 0.55, scale: 1.04, colSize: 1.8, colH: 1.25 },
    { x: 3.0, z: 18.4, ry: -Math.PI + 0.65, scale: 0.94, colSize: 1.65, colH: 1.15 },
  ].forEach((hs, i) => {
    const stack = createHaystackWithPitchfork(retro, hayMat, darkWoodMat, hs.scale);
    stack.position.set(hs.x, 0, hs.z);
    stack.rotation.y = hs.ry;
    barnGroup.add(stack);
    addCollider(`f_barn_haystack_${i}`, hs.x, hs.z, hs.colSize, hs.colSize, 0, hs.colH);
  });

  const frontBale = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.62, 0.72), hayMat);
  frontBale.position.set(-3.3, 0.31, 13.85);
  frontBale.rotation.y = 0.2;
  barnGroup.add(frontBale);
  addCollider('f_barn_hay_front', -3.3, 13.85, 1.0, 0.72, 0, 0.62);

  const barnBulbMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.14), bulbGlowMat);
  barnBulbMesh.position.set(0.6, 2.9, 16.2);
  const barnCord = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.5, 0.03), darkWoodMat);
  barnCord.position.set(0.6, 3.17, 16.2);
  barnGroup.add(barnBulbMesh, barnCord);

  // Empty Torn Cardboard Box (kittens are gone!)
  const barnBoxPos = new THREE.Vector3(1.5, 0, 16.55);
  const emptyBox = new THREE.Group();
  emptyBox.position.copy(barnBoxPos);
  {
    const boxW = 0.96;
    const boxD = 0.76;
    const wallH = 0.22;
    const wallT = 0.04;
    const bBottom = new THREE.Mesh(new THREE.BoxGeometry(boxW, 0.03, boxD), cardboardMat);
    bBottom.position.y = 0.015;
    const bFront = new THREE.Mesh(new THREE.BoxGeometry(boxW, wallH, wallT), cardboardMat);
    bFront.position.set(0, wallH / 2, -boxD / 2);
    const bBack = bFront.clone();
    bBack.position.z = boxD / 2;
    const bLeft = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, boxD), cardboardMat);
    bLeft.position.set(-boxW / 2, wallH / 2, 0);
    const bRight = bLeft.clone();
    bRight.position.x = boxW / 2;
    const blanket = new THREE.Mesh(
      new THREE.BoxGeometry(boxW - 0.14, 0.03, boxD - 0.18),
      retro.lambert({ color: 0x5d4a40 }),
    );
    blanket.position.set(0.04, 0.035, 0.02);
    blanket.rotation.y = 0.22;
    emptyBox.add(bBottom, bFront, bBack, bLeft, bRight, blanket);
    addCollider('f_kittens_box', barnBoxPos.x, barnBoxPos.z, boxW + 0.04, boxD + 0.04, 0, wallH);
  }
  barnGroup.add(emptyBox);
  root.add(barnGroup);

  const barnLight = new THREE.PointLight(0xe5a454, 4.8, 13.0, 1.6);
  barnLight.position.set(0.6, 2.75, 16.2);
  root.add(barnLight);

  // =========================================================================
  // 2. DARK FOREST FLOOR & WINDING BRANCHING TRAILS (z = 20..112)
  // =========================================================================
  const forestGround = new THREE.Mesh(new THREE.PlaneGeometry(68, 120, 10, 16), forestFloorMat);
  forestGround.rotation.x = -Math.PI / 2;
  forestGround.position.set(0, 0, 58);
  root.add(forestGround);

  // Track trail points so trees stay clear of dirt roads and impassable colliders hug trails tightly
  const trailNodes: { x: number; z: number; r: number }[] = [];
  const walkableCircles: { x: number; z: number; r: number }[] = [];

  const addTrailSegment = (x0: number, z0: number, x1: number, z1: number, width = 3.6) => {
    const midX = (x0 + x1) * 0.5;
    const midZ = (z0 + z1) * 0.5;
    const len = Math.hypot(x1 - x0, z1 - z0) + 0.65;
    const ang = Math.atan2(x1 - x0, z1 - z0);
    const seg = new THREE.Mesh(new THREE.PlaneGeometry(width, len, 2, 2), trailDirtMat);
    seg.rotation.order = 'YXZ';
    seg.rotation.y = ang;
    seg.rotation.x = -Math.PI / 2;
    seg.position.set(midX, 0.012, midZ);
    root.add(seg);
    trailNodes.push({ x: midX, z: midZ, r: width * 0.72 });
    const halfW = width * 0.54;
    walkableCircles.push({ x: x0, z: z0, r: halfW });
    walkableCircles.push({ x: midX, z: midZ, r: halfW });
    walkableCircles.push({ x: x1, z: z1, r: halfW });
  };

  // Trail 1: Main winding trail from Barn Back Doorway (0, 20) -> Deep North Clearing (0, 102)
  const mainSteps = 28;
  for (let i = 0; i < mainSteps; i++) {
    const z0 = 20.0 + (i / mainSteps) * 82.0;
    const z1 = 20.0 + ((i + 1) / mainSteps) * 82.0;
    addTrailSegment(getMainTrailX(z0), z0, getMainTrailX(z1), z1, 3.8);
  }

  // Trail 2: Winding West Branch from (getMainTrailX(44), 44) -> West Clearing (-15.0, 49) -> Kitten 1
  const westForkX = getMainTrailX(44);
  const westSteps = 10;
  for (let i = 0; i < westSteps; i++) {
    const t0 = i / westSteps;
    const t1 = (i + 1) / westSteps;
    const x0 = THREE.MathUtils.lerp(westForkX, -15.0, t0);
    const x1 = THREE.MathUtils.lerp(westForkX, -15.0, t1);
    const z0 = 44.0 + t0 * 5.0 + Math.sin(t0 * Math.PI * 1.5) * 2.2;
    const z1 = 44.0 + t1 * 5.0 + Math.sin(t1 * Math.PI * 1.5) * 2.2;
    addTrailSegment(x0, z0, x1, z1, 3.4);
  }
  trailNodes.push({ x: -15.0, z: 49.0, r: 4.6 });

  // Trail 3: Winding East Branch from (getMainTrailX(70), 70) -> East Clearing (15.0, 75) -> Kitten 2
  const eastForkX = getMainTrailX(70);
  const eastSteps = 10;
  for (let i = 0; i < eastSteps; i++) {
    const t0 = i / eastSteps;
    const t1 = (i + 1) / eastSteps;
    const x0 = THREE.MathUtils.lerp(eastForkX, 15.0, t0);
    const x1 = THREE.MathUtils.lerp(eastForkX, 15.0, t1);
    const z0 = 70.0 + t0 * 5.0 - Math.sin(t0 * Math.PI * 1.5) * 2.2;
    const z1 = 70.0 + t1 * 5.0 - Math.sin(t1 * Math.PI * 1.5) * 2.2;
    addTrailSegment(x0, z0, x1, z1, 3.4);
  }
  trailNodes.push({ x: 15.0, z: 75.0, r: 4.6 });

  // Clearings pads
  const addClearingPatch = (cx: number, cz: number, r: number) => {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 10), trailDirtMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(cx, 0.013, cz);
    root.add(disc);
    trailNodes.push({ x: cx, z: cz, r: r + 1.3 });
    walkableCircles.push({ x: cx, z: cz, r: r + 0.35 });
  };
  addClearingPatch(-15.0, 49.0, 3.6);
  addClearingPatch(15.0, 75.0, 3.6);
  addClearingPatch(0.0, 102.0, 4.2);

  // Subtle decorative path behind front of barn (visible through blocked front doorway)
  const frontStub = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 10.0), trailDirtMat);
  frontStub.rotation.x = -Math.PI / 2;
  frontStub.position.set(0, 0.01, 7.0);
  root.add(frontStub);

  // Helper to check if point is near any dirt path (for keeping trees off trails)
  const isNearWalkable = (x: number, z: number, extraPad = 0): boolean => {
    if (Math.abs(x) < 5.0 && z >= 11.2 && z <= 20.8) return true;
    for (let i = 0; i < trailNodes.length; i++) {
      const n = trailNodes[i];
      if (Math.hypot(x - n.x, z - n.z) < n.r + extraPad) return true;
    }
    return false;
  };

  // Strict walkable trail/clearing check used to build gap-free border barriers
  const isOnWalkablePath = (x: number, z: number, extraPad = 0): boolean => {
    if (Math.abs(x) < 4.25 && z >= 12.0 && z <= 20.1) return true;
    for (let i = 0; i < walkableCircles.length; i++) {
      const c = walkableCircles[i];
      if (Math.hypot(x - c.x, z - c.z) < c.r + extraPad) return true;
    }
    return false;
  };

  // =========================================================================
  // 3. ULTRA-DENSE 2D CROSSED-QUAD FOREST + ZERO-GAP TRAIL BORDER BARRIERS
  // =========================================================================
  let treeIdx = 0;
  for (let gx = -29; gx <= 29; gx += 1.55) {
    for (let gz = 5; gz <= 118; gz += 1.55) {
      // Deterministic jitter so forest feels thick and organic
      const jx = Math.sin(gx * 1.9 + gz * 0.7) * 0.55;
      const jz = Math.cos(gz * 1.3 - gx * 0.8) * 0.55;
      const tx = gx + jx;
      const tz = gz + jz;

      if (isNearWalkable(tx, tz, 0.55)) continue;

      const useDead = (Math.abs(Math.round(tx * 3 + tz * 5)) % 4) === 0;
      const h = useDead ? 4.5 + (treeIdx % 3) * 0.7 : 4.8 + (treeIdx % 3) * 0.75;
      const w = useDead ? 3.6 : 3.5;

      const tree = createCrossedTree2D(
        useDead ? tex.deadTree2D : tex.pineTree2D,
        retro,
        w,
        h,
        useDead ? 0xffffff : 0xb5cbb0,
      );
      tree.position.set(tx, 0, tz);
      tree.rotation.y = (tx * 0.7 + tz * 0.4) % Math.PI;
      root.add(tree);
      treeIdx++;
    }
  }

  // Gap-free overlapping barriers hugging all forest trails & clearings so cat cannot enter forest
  let borderIdx = 0;
  for (let bx = -22.5; bx <= 22.5; bx += 0.65) {
    for (let bz = 20.15; bz <= 107.6; bz += 0.65) {
      if (bz < 20.4 && Math.abs(bx) <= 4.35) continue;
      if (isOnWalkablePath(bx, bz, 0.05)) continue;
      if (!isOnWalkablePath(bx, bz, 2.3)) continue;
      addCollider(`fborder_${borderIdx++}`, bx, bz, 1.0, 1.0, 0, 6.0);
    }
  }

  // Outer invisible forest perimeter safety walls
  addCollider('forest_bound_w', -23.0, 62.0, 1.0, 102.0, 0, 3.0);
  addCollider('forest_bound_e', 23.0, 62.0, 1.0, 102.0, 0, 3.0);
  addCollider('forest_bound_n', 0, 108.5, 48.0, 1.0, 0, 3.0);

  // Distant pitch-black bogeyman silhouettes with red eyes watching from deep woods
  [
    { x: -24.2, z: 49.0, yaw: Math.PI / 2 },
    { x: 24.2, z: 75.5, yaw: -Math.PI / 2 },
    { x: 3.2, z: 113.5, yaw: Math.PI - 0.2 },
  ].forEach((bc) => {
    const bogey = createBogeymanSilhouette(retro);
    bogey.position.set(bc.x, 0, bc.z);
    bogey.rotation.y = bc.yaw;
    root.add(bogey);
    redEyePairs.push(bogey);
  });

  // Forest wildflowers, fern/grass tufts, trail pebbles & pale glowing moths
  {
    const fFlowers: FlowerPlacement[] = [];
    const fTufts: { x: number; y: number; z: number; scale?: number; colorHex?: number }[] = [];
    const fPebbles: { x: number; y: number; z: number; scale?: number; colorHex?: number }[] = [];
    const nightFlowerColors = [0xc2d8ee, 0xd4c2f0, 0x9fd8cc, 0xe8d9a7];

    for (let i = 0; i < 64; i++) {
      const fz = 21.5 + (i / 64) * 82.0;
      const side = i % 2 === 0 ? -1 : 1;
      const fx = getMainTrailX(fz) + side * (1.75 + ((i * 5) % 4) * 0.24);
      fFlowers.push({
        x: fx,
        y: 0,
        z: fz,
        colorHex: nightFlowerColors[i % nightFlowerColors.length],
        scale: 0.9 + (i % 3) * 0.16,
      });
      fTufts.push({
        x: fx + side * 0.38,
        y: 0,
        z: fz + 0.35,
        scale: 1.05 + (i % 3) * 0.24,
        colorHex: 0x3b5933,
      });
      if (i % 2 === 0) {
        fPebbles.push({
          x: getMainTrailX(fz) + side * (1.2 + (i % 3) * 0.22),
          y: 0,
          z: fz - 0.2,
          scale: 0.65 + (i % 2) * 0.25,
        });
      }
    }

    // Extra flowers & tufts around the 3 clearings
    [
      { cx: -15.0, cz: 49.0 },
      { cx: 15.0, cz: 75.0 },
      { cx: 0.0, cz: 102.0 },
    ].forEach((cl, ci) => {
      for (let k = 0; k < 12; k++) {
        const ang = (k / 12) * Math.PI * 2;
        const rad = 2.6 + (k % 3) * 0.35;
        const fx = cl.cx + Math.cos(ang) * rad;
        const fz = cl.cz + Math.sin(ang) * rad;
        fFlowers.push({
          x: fx,
          y: 0,
          z: fz,
          colorHex: nightFlowerColors[(k + ci) % nightFlowerColors.length],
          scale: 1.0,
        });
        fTufts.push({ x: fx * 0.99 + Math.cos(ang) * 0.35, y: 0, z: fz + Math.sin(ang) * 0.35, scale: 1.1 });
      }
    });

    addInstancedWildflowers(root, retro, fFlowers);
    addInstancedGrassTufts(root, retro, fTufts, 0x3b5933);
    addInstancedPebbles(root, retro, fPebbles);
  }

  const forestButterflies = createButterflyPool(root, retro, [
    { x: getMainTrailX(29), y: 0.85, z: 29, colorHex: 0x9fe0ff, glow: true },
    { x: getMainTrailX(44), y: 0.95, z: 44, colorHex: 0xc2ffd8, glow: true },
    { x: -14.5, y: 0.8, z: 49.0, colorHex: 0x9fe0ff, glow: true },
    { x: getMainTrailX(62), y: 0.9, z: 62, colorHex: 0xd4c2ff, glow: true },
    { x: 14.5, y: 0.85, z: 75.0, colorHex: 0xc2ffd8, glow: true },
    { x: getMainTrailX(88), y: 0.9, z: 88, colorHex: 0x9fe0ff, glow: true },
    { x: 0.0, y: 0.95, z: 101.5, colorHex: 0xd4c2ff, glow: true },
  ]);

  // =========================================================================
  // 4. ALL THREE MISSING KITTENS IN FOREST CLEARINGS
  // =========================================================================
  const spawnMissingKitten = (id: string, x: number, z: number, colorHex: number, yaw: number) => {
    const k = new THREE.Group();
    k.position.set(x, 0, z);
    k.rotation.y = yaw;
    const fur = retro.lambert({ color: colorHex });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.22), fur);
    body.position.y = 0.06;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.12, 0.13), fur);
    head.position.set(0, 0.14, 0.1);
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.05, 4), fur);
    earL.position.set(-0.045, 0.22, 0.1);
    const earR = earL.clone();
    earR.position.x = 0.045;
    const eyeMat = retro.basic({ color: 0xa4ffd0 });
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, 0.01), eyeMat);
    eyeL.position.set(-0.03, 0.15, 0.166);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.03;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.11), fur);
    tail.position.set(0, 0.08, -0.13);
    tail.rotation.x = 0.45;
    k.add(body, head, earL, earR, eyeL, eyeR, tail);
    root.add(k);

    // Gentle moonlight spotlight on the shivering kitten so it's readable once nearby
    const kLight = new THREE.PointLight(0x9ab8c8, 1.9, 5.2, 1.6);
    kLight.position.set(x, 2.0, z);
    root.add(kLight);

    kittens.push({
      id,
      mesh: k,
      pos: new THREE.Vector3(x, 0, z),
      rescued: false,
    });
  };

  spawnMissingKitten('missing_kitten_1', -15.0, 49.0, 0xd8cfc2, 1.2);
  spawnMissingKitten('missing_kitten_2', 15.0, 75.0, 0xa86e42, -1.2);
  spawnMissingKitten('missing_kitten_3', 0.0, 102.0, 0x2b2928, Math.PI);

  // Cat-following eerie cold forest guide light so immediate 15m trail stays crisp through dense fog
  const catGuideLight = new THREE.PointLight(0x8eaac0, 4.0, 13.5, 1.55);
  catGuideLight.position.set(0, 2.6, 17);
  root.add(catGuideLight);

  // =========================================================================
  // 5. FALLEN TREES (JUMP OBSTACLES) & CHASING BOGEYMAN AFTER 3RD KITTEN
  // =========================================================================
  const fallenLogs: { mesh: THREE.Group; collider: AABBCollider }[] = [];
  const logBarkMat = retro.lambert({ map: tex.barnWood, color: 0x5c4a38 });
  const logMossMat = retro.lambert({ color: 0x3b522c });

  [87.0, 71.0, 56.0, 39.0, 27.0].forEach((lz, idx) => {
    const lx = getMainTrailX(lz);
    const logGroup = new THREE.Group();
    logGroup.position.set(lx, 0, lz);

    const trunk = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.42, 0.42), logBarkMat);
    trunk.position.y = 0.21;
    const moss = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.06, 0.24), logMossMat);
    moss.position.set(0.1, 0.43, 0);
    const stub1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.55), logBarkMat);
    stub1.position.set(-1.35, 0.26, 0.16);
    stub1.rotation.z = 0.55;
    const stub2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 0.48), logBarkMat);
    stub2.position.set(1.25, 0.24, -0.14);
    stub2.rotation.z = -0.48;
    const rootStump = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.72, 0.72), logBarkMat);
    rootStump.position.set(idx % 2 === 0 ? -2.45 : 2.45, 0.36, 0);

    logGroup.add(trunk, moss, stub1, stub2, rootStump);
    logGroup.visible = false;
    root.add(logGroup);

    const col = addCollider(`f_fallen_log_${idx}`, lx, lz, 5.4, 0.44, 0, 0.44);
    col.disabled = true;
    fallenLogs.push({ mesh: logGroup, collider: col });
  });

  // Active Chase Bogeyman Silhouette + Eerie Red Tracking Light
  const chaseBogey = createBogeymanSilhouette(retro);
  const chaseLight = new THREE.PointLight(0xff1e1e, 4.5, 9.0, 1.5);
  chaseLight.position.set(0, 1.65, 0.35);
  chaseBogey.add(chaseLight);
  chaseBogey.visible = false;
  root.add(chaseBogey);

  let chaseActive = false;
  let barnLockedClosed = false;
  let screamCooldown = 0.2;
  const chasePos = new THREE.Vector3(0, 0, 108);

  const activateChase = (catPos: THREE.Vector3) => {
    chaseActive = true;
    barnLockedClosed = false;
    screamCooldown = 0.15;
    for (const fl of fallenLogs) {
      fl.mesh.visible = true;
      fl.collider.disabled = false;
    }

    // Spawn behind the player along the trail so they see it coming and flee toward the barn!
    if (catPos.x < -7.0) {
      chasePos.set(-18.8, 0, 49.0);
    } else if (catPos.x > 7.0) {
      chasePos.set(18.8, 0, 75.0);
    } else {
      const spawnZ = Math.min(107.0, Math.max(catPos.z + 6.5, 34.0));
      chasePos.set(getMainTrailX(spawnZ), 0, spawnZ);
    }
    chaseBogey.position.copy(chasePos);
    chaseBogey.visible = true;
  };

  const closeBarnForChoice = () => {
    barnLockedClosed = true;
    chaseActive = false;
    barnDoorL.rotation.y = 0;
    barnDoorR.rotation.y = 0;
    barnDoorCollider.disabled = false;
    barnLight.intensity = 7.8;
    (bulbGlowMat as THREE.MeshBasicMaterial).color.setHex(0xfff1ba);
    // Keep bogeyman waiting outside the shut door
    if (chaseBogey.visible) {
      chasePos.set(0, 0, 21.8);
      chaseBogey.position.copy(chasePos);
      chaseBogey.rotation.y = Math.PI;
    }
  };

  // =========================================================================
  // 6. UPDATE & RESET
  // =========================================================================
  let squeakTimer = 2.8;

  const update = (dt: number, nowMs: number, catPos: THREE.Vector3, audio: CatAudioEngine) => {
    const tSec = nowMs * 0.001;

    updateButterflyPool(forestButterflies, tSec);

    // Guide light gently tracks player through dark woods
    catGuideLight.position.set(catPos.x, 2.6, catPos.z);

    // Shivering animation on unrescued kittens
    for (let i = 0; i < kittens.length; i++) {
      const mk = kittens[i];
      if (mk.rescued) continue;
      mk.mesh.rotation.z = Math.sin(tSec * 14.0 + i * 2.0) * 0.05;
      mk.mesh.position.y = Math.max(0, Math.sin(tSec * 5.0 + i) * 0.012);
    }

    // Subtle passive squeak only when right next to an unrescued kitten (< 7m);
    if (!chaseActive) {
      squeakTimer -= dt;
      if (squeakTimer <= 0) {
        let minDist = Infinity;
        for (const mk of kittens) {
          if (!mk.rescued) {
            const d = Math.hypot(catPos.x - mk.pos.x, catPos.z - mk.pos.z);
            if (d < minDist) minDist = d;
          }
        }
        if (minDist < 7.0) {
          audio.playKittenSqueak(0.65);
        }
        squeakTimer = 4.2 + Math.random() * 2.8;
      }
    }

    let bogeymanCaught = false;
    if (chaseActive && !barnLockedClosed) {
      // Navigate back onto main trail if in side clearing, else pursue down main trail toward cat
      let targetX = catPos.x;
      let targetZ = catPos.z;
      const distDirect = Math.hypot(catPos.x - chasePos.x, catPos.z - chasePos.z);
      if (distDirect > 7.5 && Math.abs(chasePos.x) > 5.5) {
        // Exit side clearing back to fork on main trail
        const forkZ = chasePos.z < 62 ? 44.0 : 70.0;
        targetX = getMainTrailX(forkZ);
        targetZ = forkZ;
      } else if (distDirect > 6.5) {
        // Follow winding main trail smoothly toward cat's z
        const stepZ = chasePos.z > catPos.z ? Math.max(catPos.z, chasePos.z - 5.0) : Math.min(catPos.z, chasePos.z + 5.0);
        targetX = getMainTrailX(stepZ);
        targetZ = stepZ;
      }

      const dx = targetX - chasePos.x;
      const dz = targetZ - chasePos.z;
      const len = Math.hypot(dx, dz) || 1;
      const bogeySpeed = 4.45; // Walk is 3.6, sprint is 6.2 -> forces sprinting + jumping over logs
      chasePos.x += (dx / len) * bogeySpeed * dt;
      chasePos.z += (dz / len) * bogeySpeed * dt;
      chasePos.z = Math.max(20.6, chasePos.z);

      chaseBogey.position.set(
        chasePos.x,
        Math.abs(Math.sin(tSec * 12.0)) * 0.08,
        chasePos.z,
      );
      chaseBogey.rotation.y = Math.atan2(dx, dz);
      chaseBogey.rotation.z = Math.sin(tSec * 12.0) * 0.06;

      // Frantic screaming & thrashing clawed arms while chasing
      screamCooldown -= dt;
      if (screamCooldown <= 0) {
        const distToCat = Math.hypot(catPos.x - chasePos.x, catPos.z - chasePos.z);
        const screamVol = Math.max(0.55, Math.min(1.4, 1.38 * Math.exp(-distToCat / 15)));
        audio.playWitchScream(screamVol);
        screamCooldown = 1.65 + Math.random() * 0.85;
      }

      const jaw = chaseBogey.userData.witchJaw as THREE.Mesh | undefined;
      const head = chaseBogey.userData.witchHead as THREE.Group | undefined;
      const armL = chaseBogey.userData.witchArmL as THREE.Group | undefined;
      const armR = chaseBogey.userData.witchArmR as THREE.Group | undefined;
      if (jaw) {
        jaw.position.y = -0.116 - Math.abs(Math.sin(tSec * 24.0)) * 0.026;
      }
      if (head) {
        head.rotation.x = 0.16 + Math.sin(tSec * 16.0) * 0.08;
      }
      if (armL) {
        armL.rotation.x = -0.82 + Math.sin(tSec * 15.0) * 0.45;
      }
      if (armR) {
        armR.rotation.x = -0.82 - Math.sin(tSec * 15.0) * 0.45;
      }

      if (catPos.z > 20.1 && Math.hypot(catPos.x - chasePos.x, catPos.z - chasePos.z) < 0.98) {
        bogeymanCaught = true;
      }
    }

    // Detect if player bumps the blocked front doorway back toward the street
    const hitStreetBlock = Math.abs(catPos.x) < 1.8 && catPos.z <= 12.65;

    return { hitStreetBlock, bogeymanCaught };
  };

  const resetLevelState = () => {
    for (const mk of kittens) {
      mk.rescued = false;
      mk.mesh.visible = true;
    }
    for (const fl of fallenLogs) {
      fl.mesh.visible = false;
      fl.collider.disabled = true;
    }
    chaseActive = false;
    barnLockedClosed = false;
    screamCooldown = 0.2;
    chaseBogey.visible = false;
    barnDoorL.rotation.y = -1.45;
    barnDoorR.rotation.y = 1.45;
    barnDoorCollider.disabled = true;
    barnLight.intensity = 4.8;
    (bulbGlowMat as THREE.MeshBasicMaterial).color.setHex(0xeab966);
    squeakTimer = 2.8;
  };

  const clampToWalkable = (pos: THREE.Vector3) => {
    // Allow barn interior freely (barn walls handle indoor collision)
    if (pos.z <= 20.12 && Math.abs(pos.x) <= 4.15) return;

    let bestCircle: { x: number; z: number; r: number } | null = null;
    let bestExcess = Infinity;
    for (let i = 0; i < walkableCircles.length; i++) {
      const c = walkableCircles[i];
      const d = Math.hypot(pos.x - c.x, pos.z - c.z);
      if (d <= c.r) return; // Already safely inside walkable trail
      const excess = d - c.r;
      if (excess < bestExcess) {
        bestExcess = excess;
        bestCircle = c;
      }
    }

    if (bestCircle) {
      const dx = pos.x - bestCircle.x;
      const dz = pos.z - bestCircle.z;
      const d = Math.hypot(dx, dz) || 1;
      const safeR = Math.max(0.2, bestCircle.r - 0.03);
      pos.x = bestCircle.x + (dx / d) * safeR;
      pos.z = bestCircle.z + (dz / d) * safeR;
    }
  };

  return {
    root,
    colliders,
    bounds: { minX: -22.2, maxX: 22.2, minZ: 12.25, maxZ: 107.6 },
    spawnPos: new THREE.Vector3(1.5, 0, 15.6),
    spawnYaw: Math.PI,
    spawnPitch: -0.18,
    kittens,
    chaseBogey,
    clampToWalkable,
    activateChase,
    closeBarnForChoice,
    update,
    resetLevelState,
  };
}
