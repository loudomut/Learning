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

export interface StreetMouse {
  id: string;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  homePos: THREE.Vector3;
  patrolRadius: number;
  phase: number;
  speed: number;
  caught: boolean;
}

export interface StreetFoodPickup {
  id: string;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  eaten: boolean;
  satietyGain: number;
}

export interface GuardDogHouse {
  id: string;
  alertCenter: THREE.Vector3;
  lastBarkTime: number;
}

export interface StreetWorld {
  root: THREE.Group;
  colliders: AABBCollider[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  barnSpawnPos: THREE.Vector3;
  barnSpawnYaw: number;
  barnSpawnPitch: number;
  barnBoxPos: THREE.Vector3;
  kittensGroup: THREE.Group;
  kittenMeshes: THREE.Group[];
  mice: StreetMouse[];
  foodPickups: StreetFoodPickup[];
  dogHouses: GuardDogHouse[];
  lampPositions: THREE.Vector3[];
  lights: THREE.PointLight[];
  barnLight: THREE.PointLight;
  lampPoolLights: THREE.PointLight[];
  redEyePairs: THREE.Group[];
  stalkWitch: THREE.Group;
  setReturnEyesActive: (active: boolean) => void;
  update: (dt: number, nowMs: number, catPos: THREE.Vector3, audio: CatAudioEngine) => {
    dogDanger: boolean;
    dogCaught: boolean;
    witchCaught: boolean;
  };
  resetLevelState: () => void;
}

/** Winding forest trail centerline between Barn (z = 12) and Street (z = -18) */
export function getLevel2TrailX(z: number): number {
  const t = THREE.MathUtils.clamp((12 - z) / 30, 0, 1);
  return Math.sin(t * Math.PI * 2.0) * 3.1;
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

export function buildStreetLevel(
  parentScene: THREE.Scene,
  tex: ApartmentTextures,
  retro: RetroMaterialFactory,
): StreetWorld {
  const root = new THREE.Group();
  parentScene.add(root);

  const colliders: AABBCollider[] = [];
  const mice: StreetMouse[] = [];
  const foodPickups: StreetFoodPickup[] = [];
  const dogHouses: GuardDogHouse[] = [];
  const lampPositions: THREE.Vector3[] = [];
  const lights: THREE.PointLight[] = [];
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

  // Shared retro diffuse materials (+15% slightly lifted albedo values for visibility)
  const barnWoodMat = retro.lambert({ map: tex.barnWood, color: 0xd8cbb8 });
  const darkWoodMat = retro.lambert({ color: 0x35271b });
  const hayMat = retro.lambert({ color: 0x917a40 });
  const cardboardMat = retro.lambert({ map: tex.cardboardBox, color: 0xead8be });
  const asphaltMat = retro.lambert({ map: tex.asphaltRoad, color: 0xd0d4d8 });
  const lawnMat = retro.lambert({ map: tex.grassYard, color: 0xbac4b2 });
  const forestFloorMat = retro.lambert({ map: tex.grassYard, color: 0x86947e });
  const trailDirtMat = retro.lambert({ map: tex.dirtTrail, color: 0xd4c2aa });
  const sidingMatA = retro.lambert({ map: tex.houseSiding, color: 0xd8dcd4 });
  const sidingMatB = retro.lambert({ map: tex.houseSiding, color: 0xbec4b8 });
  const roofMat = retro.lambert({ color: 0x332c29 });
  const porchMat = retro.lambert({ color: 0x634932 });
  const doorMat = retro.lambert({ map: tex.doorPanel });
  const winLitMat = retro.basic({ map: tex.houseWindowLit });
  const winDogMat = retro.basic({ map: tex.houseWindowDog });
  const winDarkMat = retro.lambert({ color: 0x1b2228 });
  const dumpsterMat = retro.lambert({ map: tex.dumpsterMetal, color: 0xc2cbc4 });
  const dumpsterLidMat = retro.lambert({ color: 0x282d30 });
  const bushMat = retro.lambert({ color: 0x263f1e });
  const bushDarkMat = retro.lambert({ color: 0x2e4c24 });
  const poleMat = retro.lambert({ color: 0x343a40 });
  const bulbGlowMat = retro.basic({ color: 0xf2c26b });

  // =========================================================================
  // 1. BARN IN FOREST CLEARING (z = 12..20, x = -4.2..4.2)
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

  // Back wall (z = 20) has closed wooden planks / doors in Level 2 (opens in Level 3!)
  addBarnWall('barn_back_l', -2.9, 19.95, 2.8, 0.24);
  addBarnWall('barn_back_r', 2.9, 19.95, 2.8, 0.24);
  addBarnWall('barn_back_top', 0, 19.95, 3.2, 0.24, 1.1, 2.4);
  const closedBackDoor = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.45, 0.16), darkWoodMat);
  closedBackDoor.position.set(0, 1.225, 19.95);
  barnGroup.add(closedBackDoor);
  addCollider('barn_back_door_block', 0, 19.95, 3.2, 0.28, 0, 2.6);

  addBarnWall('barn_left', -4.2, 16.0, 0.24, 8.2);
  addBarnWall('barn_right', 4.2, 16.0, 0.24, 8.2);

  // Front barn wall facing -Z forest trail with wide open doorway (x ∈ [-1.6, 1.6])
  addBarnWall('barn_front_l', -2.9, 12.05, 2.8, 0.24);
  addBarnWall('barn_front_r', 2.9, 12.05, 2.8, 0.24);
  addBarnWall('barn_front_top', 0, 12.05, 3.2, 0.24, 1.1, 2.4);

  // Barn pitched roof & timber beams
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

  // Two large haystacks with pitchforks stuck into them (+ one small front bale)
  [
    { x: -2.85, z: 18.25, ry: Math.PI - 0.55, scale: 1.04, colSize: 1.8, colH: 1.25 },
    { x: 3.0, z: 18.4, ry: -Math.PI + 0.65, scale: 0.94, colSize: 1.65, colH: 1.15 },
  ].forEach((hs, i) => {
    const stack = createHaystackWithPitchfork(retro, hayMat, darkWoodMat, hs.scale);
    stack.position.set(hs.x, 0, hs.z);
    stack.rotation.y = hs.ry;
    barnGroup.add(stack);
    addCollider(`barn_haystack_${i}`, hs.x, hs.z, hs.colSize, hs.colSize, 0, hs.colH);
  });

  const frontBale = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.62, 0.72), hayMat);
  frontBale.position.set(-3.3, 0.31, 13.85);
  frontBale.rotation.y = 0.2;
  barnGroup.add(frontBale);
  addCollider('barn_hay_front', -3.3, 13.85, 1.0, 0.72, 0, 0.62);

  // Hanging lantern bulb inside barn
  const barnBulbMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.14), bulbGlowMat);
  barnBulbMesh.position.set(0.6, 2.9, 16.2);
  const barnCord = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.5, 0.03), darkWoodMat);
  barnCord.position.set(0.6, 3.17, 16.2);
  barnGroup.add(barnBulbMesh, barnCord);

  // Cardboard Box with 3 animated kittens at (1.5, 0, 16.55)
  // Spawn is right on the front rim (1.5, 0.24, 16.05) looking down directly into the box!
  const barnBoxPos = new THREE.Vector3(1.5, 0, 16.55);
  const kittensGroup = new THREE.Group();
  kittensGroup.position.copy(barnBoxPos);
  const kittenMeshes: THREE.Group[] = [];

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

    // Folded-down cardboard flaps (side flaps only so front view is unobstructed)
    const flapL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, boxD * 0.92), cardboardMat);
    flapL.position.set(-boxW / 2 - 0.08, wallH + 0.01, 0);
    flapL.rotation.z = -0.35;
    const flapR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, boxD * 0.92), cardboardMat);
    flapR.position.set(boxW / 2 + 0.08, wallH + 0.01, 0);
    flapR.rotation.z = 0.35;

    // Front folded flap / platform ledge where Barsik starts standing
    const flapFront = new THREE.Mesh(new THREE.BoxGeometry(boxW * 0.94, 0.03, 0.26), cardboardMat);
    flapFront.position.set(0, wallH, -boxD / 2 - 0.11);

    const blanket = new THREE.Mesh(
      new THREE.BoxGeometry(boxW - 0.1, 0.04, boxD - 0.1),
      retro.lambert({ color: 0x735c50 }),
    );
    blanket.position.y = 0.04;

    kittensGroup.add(bBottom, bFront, bBack, bLeft, bRight, flapL, flapR, flapFront, blanket);
    // Box interior/walls + front flap step collider
    addCollider('kittens_box', barnBoxPos.x, barnBoxPos.z, boxW + 0.04, boxD + 0.04, 0, wallH);
    addCollider('kittens_box_ledge', barnBoxPos.x, barnBoxPos.z - boxD / 2 - 0.12, boxW, 0.28, 0, wallH);

    // 3 Low-Poly Kittens huddled inside, clearly visible from spawn!
    const kittenColors = [0x46423d, 0xd8cfc2, 0xa86e42];
    const kittenOffsets = [
      { x: -0.22, z: -0.02, ry: 2.8 },
      { x: 0.02, z: 0.12, ry: -2.7 },
      { x: 0.23, z: -0.03, ry: 2.4 },
    ];
    kittenOffsets.forEach((ko, idx) => {
      const k = new THREE.Group();
      k.position.set(ko.x, 0.06, ko.z);
      k.rotation.y = ko.ry;
      const fur = retro.lambert({ color: kittenColors[idx] });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.2), fur);
      body.position.y = 0.05;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.12), fur);
      head.position.set(0, 0.12, 0.09);
      const earL = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.045, 4), fur);
      earL.position.set(-0.04, 0.19, 0.09);
      const earR = earL.clone();
      earR.position.x = 0.04;
      const eyeMat = retro.basic({ color: 0x9cf5b8 });
      const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.016, 0.01), eyeMat);
      eyeL.position.set(-0.028, 0.13, 0.152);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.028;
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.1), fur);
      tail.position.set(0, 0.07, -0.12);
      tail.rotation.x = 0.5;
      k.add(body, head, earL, earR, eyeL, eyeR, tail);
      kittensGroup.add(k);
      kittenMeshes.push(k);
    });
  }
  barnGroup.add(kittensGroup);
  root.add(barnGroup);

  const barnLight = new THREE.PointLight(0xebad5b, 5.4, 14.0, 1.6);
  barnLight.position.set(0.6, 2.75, 16.2);
  root.add(barnLight);
  lights.push(barnLight);

  // Extra subtle warm light over the kittens box so they are crystal clear on frame 1
  const boxFillLight = new THREE.PointLight(0xf5c87a, 2.4, 4.5, 1.5);
  boxFillLight.position.set(1.5, 1.35, 16.35);
  root.add(boxFillLight);
  lights.push(boxFillLight);

  // =========================================================================
  // 2. WINDING FOREST TRAIL FROM BARN (z = 12) TO STREET (z = -18)
  // =========================================================================
  const woodsGround = new THREE.Mesh(new THREE.PlaneGeometry(54, 46, 8, 8), forestFloorMat);
  woodsGround.rotation.x = -Math.PI / 2;
  woodsGround.position.set(0, -0.004, 5.0);
  root.add(woodsGround);

  // Segmented dirt trail linking Barn doorway (0, 12) to paved road start (0, -18)
  const trailSteps = 18;
  for (let i = 0; i < trailSteps; i++) {
    const z0 = 12.2 - (i / trailSteps) * 30.6;
    const z1 = 12.2 - ((i + 1) / trailSteps) * 30.6;
    const x0 = getLevel2TrailX(z0);
    const x1 = getLevel2TrailX(z1);
    const midX = (x0 + x1) * 0.5;
    const midZ = (z0 + z1) * 0.5;
    const segLen = Math.hypot(x1 - x0, z1 - z0) + 0.45;
    const segAngle = Math.atan2(x1 - x0, z1 - z0);

    const seg = new THREE.Mesh(new THREE.PlaneGeometry(3.2, segLen, 2, 2), trailDirtMat);
    seg.rotation.order = 'YXZ';
    seg.rotation.y = segAngle;
    seg.rotation.x = -Math.PI / 2;
    seg.position.set(midX, 0.012, midZ);
    root.add(seg);

    // Smooth invisible corridor colliders keeping cat on the winding woods trail
    const wallOffset = 2.45;
    if (z0 < 11.4 && z1 > -17.2) {
      addCollider(`trail_l_${i}`, midX - wallOffset, midZ, 1.2, 2.1, 0, 2.5);
      addCollider(`trail_r_${i}`, midX + wallOffset, midZ, 1.2, 2.1, 0, 2.5);
    }
  }

  // Enclose barn clearing sides so cat must take the winding trail
  addCollider('clearing_west', -7.2, 13.5, 4.5, 11.0, 0, 3.0);
  addCollider('clearing_east', 7.2, 13.5, 4.5, 11.0, 0, 3.0);

  // Forest 2D crossed-quad trees lining the winding trail and surrounding the barn
  for (let z = 25; z >= -17.5; z -= 2.35) {
    const cx = z <= 12 ? getLevel2TrailX(z) : 0;
    for (let side = -1; side <= 1; side += 2) {
      for (let ring = 0; ring < 5; ring++) {
        // Keep clear of barn footprint
        const tx =
          z > 11.5
            ? side * (5.2 + ring * 2.9 + ((Math.abs(z * 7 + ring * 3) % 10) * 0.14))
            : cx + side * (2.6 + ring * 2.7 + ((Math.abs(z * 5 + ring * 7) % 10) * 0.13));
        const tz = z + (ring % 2 === 0 ? 0.5 : -0.5);
        const useDead = (Math.round(Math.abs(z * 3 + ring * 5)) % 4) === 0;
        const h = useDead ? 4.3 + (ring % 2) * 0.8 : 4.8 + (ring % 3) * 0.65;
        const w = useDead ? 3.5 : 3.4;
        const tree = createCrossedTree2D(
          useDead ? tex.deadTree2D : tex.pineTree2D,
          retro,
          w,
          h,
          useDead ? 0xffffff : 0xc0d2b8,
        );
        tree.position.set(tx, 0, tz);
        tree.rotation.y = (z * 0.7 + ring * 1.1) % Math.PI;
        root.add(tree);
      }
    }
  }

  // Soft eerie moonlight / trail guide light along the winding trail
  const trailLight = new THREE.PointLight(0x7d94a6, 3.6, 22.0, 1.5);
  trailLight.position.set(0, 4.8, -2.5);
  root.add(trailLight);
  lights.push(trailLight);

  // 2 distant silhouettes deep inside the dark woods between barn and street
  const bogeyCoords = [
    { x: getLevel2TrailX(-9.5) - 9.8, z: -9.5, yaw: Math.PI / 2 - 0.15 },
    { x: getLevel2TrailX(6.5) + 9.8, z: 6.5, yaw: -Math.PI / 2 + 0.15 },
  ];

  bogeyCoords.forEach((bc) => {
    const bogey = createBogeymanSilhouette(retro);
    bogey.position.set(bc.x, 0, bc.z);
    bogey.rotation.y = bc.yaw;
    bogey.visible = false;
    root.add(bogey);
    redEyePairs.push(bogey);
  });

  // Stalking Witch behind the houses (appears after all 5 mice are caught)
  const stalkWitch = createBogeymanSilhouette(retro);
  const stalkWitchLight = new THREE.PointLight(0xff2222, 4.4, 11.5, 1.45);
  stalkWitchLight.position.set(0, 1.75, 0.35);
  stalkWitch.add(stalkWitchLight);
  stalkWitch.visible = false;
  root.add(stalkWitch);

  // =========================================================================
  // 3. PAVED ROAD & HOUSES (Playable z = -18..-112, road extends to -158 into fog!)
  // =========================================================================
  const roadStartZ = -18.0;
  const roadFarEndZ = -158.0;
  const roadLen = roadStartZ - roadFarEndZ; // 140m
  const roadCenterZ = (roadStartZ + roadFarEndZ) * 0.5; // -88

  const road = new THREE.Mesh(new THREE.PlaneGeometry(7.2, roadLen, 4, 28), asphaltMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.005, roadCenterZ);
  root.add(road);

  // Dirt transition apron where forest trail meets asphalt road at z = -18
  const trailMouth = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.2), trailDirtMat);
  trailMouth.rotation.x = -Math.PI / 2;
  trailMouth.position.set(0, 0.009, -17.6);
  root.add(trailMouth);

  // Sidewalk curbs running all the way down into the fog
  const curbMat = retro.lambert({ color: 0x545754 });
  [-3.75, 3.75].forEach((cx) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, roadLen), curbMat);
    curb.position.set(cx, 0.035, roadCenterZ);
    root.add(curb);
  });

  // Grass strips on both sides of the road extending into distant fog
  [-11.5, 11.5].forEach((gx) => {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(15.6, roadLen, 4, 18), lawnMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(gx, 0, roadCenterZ);
    root.add(strip);
  });

  // Invisible boundaries enclosing the playable street without visible fences blocking the view!
  addCollider('street_west_invisible', -14.1, -65.0, 0.6, 98.0, 0, 3.0);
  addCollider('street_east_invisible', 14.1, -65.0, 0.6, 98.0, 0, 3.0);
  // Road disappears into fog — invisible barrier at z = -112 stops player smoothly!
  addCollider('street_end_invisible', 0, -112.2, 29.0, 0.8, 0, 3.0);
  // Side borders where woods transition to street at z = -17.8
  addCollider('street_south_w', -8.8, -17.8, 10.6, 0.6, 0, 3.0);
  addCollider('street_south_e', 8.8, -17.8, 10.6, 0.6, 0, 3.0);

  // =========================================================================
  // 4. FOOD PICKUP HELPER
  // =========================================================================
  const addFoodPickup = (id: string, x: number, y: number, z: number, satietyGain = 46) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const paper = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.03, 0.24),
      retro.lambert({ color: 0xa49b89 }),
    );
    paper.position.y = 0.015;
    const scrap1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.07, 0.11),
      retro.lambert({ color: 0xc96e4f }),
    );
    scrap1.position.set(-0.04, 0.06, 0.02);
    const scrap2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.06, 0.1),
      retro.lambert({ color: 0xb58f45 }),
    );
    scrap2.position.set(0.07, 0.055, -0.03);
    g.add(paper, scrap1, scrap2);
    root.add(g);

    foodPickups.push({
      id,
      mesh: g,
      pos: new THREE.Vector3(x, y, z),
      eaten: false,
      satietyGain,
    });
  };

  // =========================================================================
  // 5. REPETITIVE HOUSES ALONG STREET (z = -25..-109) + DOG SILHOUETTES
  // =========================================================================
  const houseZs = [-25, -37, -49, -61, -73, -85, -97, -109];
  const dogHouseKeys = new Set<string>(['W_2', 'E_5']);
  const dogBodyMat = retro.basic({ color: 0x090807 });
  const dogEyeMat = retro.basic({ color: 0xffffff });

  houseZs.forEach((hz, rowIdx) => {
    ([-1, 1] as const).forEach((side) => {
      const sideKey = side < 0 ? 'W' : 'E';
      const key = `${sideKey}_${rowIdx}`;
      const hasDog = dogHouseKeys.has(key);

      const hx = side * 10.7;
      const faceSign = -side;
      const hg = new THREE.Group();
      hg.position.set(hx, 0, hz);

      const houseW = 4.2;
      const houseH = 3.5;
      const houseD = 6.2;

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(houseW, houseH, houseD),
        (rowIdx + (side > 0 ? 1 : 0)) % 2 === 0 ? sidingMatA : sidingMatB,
      );
      body.position.y = houseH / 2;
      hg.add(body);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.0, 2.0, 4), roofMat);
      roof.position.y = houseH + 1.0;
      roof.rotation.y = Math.PI / 4;
      hg.add(roof);

      const frontX = faceSign * (houseW / 2 + 0.02);

      const door = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.05, 1.05), doorMat);
      door.position.set(frontX, 1.025, 0);
      hg.add(door);

      const porchW = 1.65;
      const porchD = 3.2;
      const porchH = 0.28;
      const porchCxLocal = faceSign * (houseW / 2 + porchW / 2);
      const porch = new THREE.Mesh(new THREE.BoxGeometry(porchW, porchH, porchD), porchMat);
      porch.position.set(porchCxLocal, porchH / 2, 0);
      hg.add(porch);

      const porchStep = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 1.3), porchMat);
      porchStep.position.set(faceSign * (houseW / 2 + porchW + 0.16), 0.07, 0);
      hg.add(porchStep);

      [-1.35, 1.35].forEach((pz) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.25, 0.1), darkWoodMat);
        post.position.set(faceSign * (houseW / 2 + porchW - 0.12), porchH + 1.12, pz);
        hg.add(post);
      });
      const awning = new THREE.Mesh(new THREE.BoxGeometry(porchW + 0.16, 0.12, porchD + 0.12), roofMat);
      awning.position.set(porchCxLocal, 2.6, 0);
      hg.add(awning);

      [-1.75, 1.75].forEach((wz, wIdx) => {
        const useDogWin = hasDog && wIdx === 0;
        const useLitWin = !hasDog && (rowIdx + wIdx) % 2 === 0;
        const winMat = useDogWin ? winDogMat : useLitWin ? winLitMat : winDarkMat;
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.12, 1.08), winMat);
        win.position.set(frontX, 1.55, wz);
        hg.add(win);

        if (useDogWin) {
          const dogSil = new THREE.Group();
          dogSil.position.set(frontX + faceSign * 0.055, 1.48, wz);
          const dHead = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.32), dogBodyMat);
          const dEarL = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 4), dogBodyMat);
          dEarL.position.set(0, 0.24, -0.1);
          const dEarR = dEarL.clone();
          dEarR.position.z = 0.1;
          const dSnout = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.18), dogBodyMat);
          dSnout.position.set(faceSign * 0.015, -0.04, 0.16);
          const dEyeL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.045, 0.045), dogEyeMat);
          dEyeL.position.set(faceSign * 0.025, 0.05, -0.07);
          const dEyeR = dEyeL.clone();
          dEyeR.position.z = 0.07;
          dogSil.add(dHead, dEarL, dEarR, dSnout, dEyeL, dEyeR);
          hg.add(dogSil);
        }
      });

      root.add(hg);

      addCollider(`house_${key}`, hx, hz, houseW, houseD, 0, houseH);
      addCollider(`porch_${key}`, hx + porchCxLocal, hz, porchW, porchD, 0, porchH, 'wood');

      if (hasDog) {
        dogHouses.push({
          id: `dog_${key}`,
          alertCenter: new THREE.Vector3(hx + faceSign * 2.85, 0, hz),
          lastBarkTime: -10,
        });
      } else if (rowIdx % 2 === (side > 0 ? 1 : 0)) {
        addFoodPickup(`food_porch_${key}`, hx + porchCxLocal, porchH, hz + 0.65, 45);
      }
    });
  });

  // =========================================================================
  // 6. JUMPABLE DUMPSTERS (0.80m) WITH FOOD ON TOP
  // =========================================================================
  const dumpsterSpots = [
    { x: -4.55, z: -31.0, hasFood: true },
    { x: 4.55, z: -43.0, hasFood: true },
    { x: -4.55, z: -55.0, hasFood: true },
    { x: 4.55, z: -67.0, hasFood: true },
    { x: -4.55, z: -79.0, hasFood: true },
    { x: 4.55, z: -91.0, hasFood: true },
    { x: -4.55, z: -103.0, hasFood: true },
  ];

  dumpsterSpots.forEach((ds, idx) => {
    const dg = new THREE.Group();
    dg.position.set(ds.x, 0, ds.z);

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.74, 1.72), dumpsterMat);
    body.position.y = 0.37;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 1.78), dumpsterLidMat);
    lid.position.y = 0.76;
    dg.add(body, lid);
    root.add(dg);

    addCollider(`dumpster_${idx}`, ds.x, ds.z, 1.16, 1.76, 0, 0.8, 'tile');

    if (ds.hasFood) {
      addFoodPickup(`food_dumpster_${idx}`, ds.x, 0.8, ds.z + 0.1, 48);
    }
  });

  // =========================================================================
  // 7. PERIMETER 2D SCARY BARE BLACK DEAD TREES + BUSHES + STREETLAMPS
  // =========================================================================
  // Scary bare black dead trees ringing behind all houses & framing road fading into fog
  for (let dz = -20; dz >= -146; dz -= 6.2) {
    ([-1, 1] as const).forEach((side, sIdx) => {
      // Behind houses
      const dt1 = createCrossedTree2D(tex.deadTree2D, retro, 4.4, 5.4, 0xffffff);
      dt1.position.set(side * (15.4 + ((Math.abs(dz) + sIdx) % 4)), 0, dz);
      dt1.rotation.y = (dz * 0.4 + sIdx) % Math.PI;
      root.add(dt1);

      // Extra backdrop depth
      const dt2 = createCrossedTree2D(tex.deadTree2D, retro, 4.8, 5.8, 0xffffff);
      dt2.position.set(side * (19.5 + ((Math.abs(dz) * 2) % 4)), 0, dz - 3.0);
      dt2.rotation.y = (dz * 0.9) % Math.PI;
      root.add(dt2);
    });
  }

  // Framing dead trees along both sides of the distant foggy road beyond the last houses (z = -115..-148)
  for (let dz = -115; dz >= -148; dz -= 5.2) {
    ([-1, 1] as const).forEach((side, sIdx) => {
      const dt = createCrossedTree2D(tex.deadTree2D, retro, 4.2, 5.2, 0xffffff);
      dt.position.set(side * (5.6 + ((Math.abs(dz) + sIdx) % 3) * 1.4), 0, dz);
      dt.rotation.y = dz * 0.55;
      root.add(dt);
    });
  }

  // Bushes along lawns
  for (let bz = -22; bz >= -110; bz -= 8.0) {
    ([-1, 1] as const).forEach((side, sIdx) => {
      if ((Math.abs(bz) + sIdx) % 3 === 0) return;
      const bx = side * 6.2;
      const bush = new THREE.Group();
      bush.position.set(bx, 0, bz);
      const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), bushMat);
      b1.position.y = 0.42;
      const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4, 0), bushDarkMat);
      b2.position.set(side * 0.28, 0.3, 0.25);
      bush.add(b1, b2);
      root.add(bush);
    });
  }

  // Cute neighborhood mailboxes along the curb & instanced flowers/grass/pebbles along lawns & forest trail
  const mailBoxPostMat = retro.lambert({ color: 0x3b2d21 });
  const mailBoxMetalMat = retro.lambert({ color: 0x3f4c59 });
  [-31, -55, -79, -103].forEach((mz, mi) => {
    const side = mi % 2 === 0 ? -1 : 1;
    const mb = new THREE.Group();
    mb.position.set(side * 4.55, 0, mz + 1.8);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.88, 0.08), mailBoxPostMat);
    post.position.y = 0.44;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.18), mailBoxMetalMat);
    box.position.y = 0.94;
    mb.add(post, box);
    root.add(mb);
  });

  {
    const streetFlowers: FlowerPlacement[] = [];
    const streetTufts: { x: number; y: number; z: number; scale?: number; colorHex?: number }[] = [];
    const streetPebbles: { x: number; y: number; z: number; scale?: number; colorHex?: number }[] = [];
    const flColors = [0xdbe8f5, 0xede293, 0xc9b4eb, 0xf2b6c8];

    // Forest trail wildflowers, grass tufts & pebbles (z = -16..11.5)
    for (let i = 0; i < 42; i++) {
      const fz = -16.5 + (i / 42) * 28.0;
      const side = i % 2 === 0 ? -1 : 1;
      const fx = getLevel2TrailX(fz) + side * (1.8 + ((i * 7) % 5) * 0.28);
      streetFlowers.push({
        x: fx,
        y: 0,
        z: fz,
        colorHex: flColors[i % flColors.length],
        scale: 0.9 + (i % 3) * 0.18,
      });
      if (i % 2 === 0) {
        streetTufts.push({ x: fx + side * 0.45, y: 0, z: fz + 0.3, scale: 1.0 + (i % 3) * 0.25, colorHex: 0x3f5e31 });
      }
    }

    // House lawn wildflowers & curb pebbles (z = -20..-112)
    for (let i = 0; i < 56; i++) {
      const sz = -20.5 - (i / 56) * 90.0;
      const side = i % 2 === 0 ? -1 : 1;
      const sx = side * (4.7 + ((i * 5) % 4) * 0.62);
      streetFlowers.push({
        x: sx,
        y: 0,
        z: sz,
        colorHex: flColors[(i + 1) % flColors.length],
        scale: 0.95 + (i % 3) * 0.15,
      });
      streetTufts.push({ x: sx + side * 0.4, y: 0, z: sz - 0.4, scale: 0.95, colorHex: 0x456338 });
      if (i % 2 === 0) {
        streetPebbles.push({ x: side * (3.95 + (i % 3) * 0.14), y: 0, z: sz + 0.2, scale: 0.65 + (i % 2) * 0.25 });
      }
    }

    addInstancedWildflowers(root, retro, streetFlowers);
    addInstancedGrassTufts(root, retro, streetTufts, 0x3f5e31);
    addInstancedPebbles(root, retro, streetPebbles);
  }

  // Streetlamps along the road + 3 pooled PointLights (+15%+ brighter!)
  const lampZs = [-21, -35, -49, -63, -77, -91, -105, -118];
  lampZs.forEach((lz, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const lx = side * 4.2;
    const lg = new THREE.Group();
    lg.position.set(lx, 0, lz);

    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4.1, 0.12), poleMat);
    pole.position.y = 2.05;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.1), poleMat);
    arm.position.set(-side * 0.42, 4.05, 0);
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.26), bulbGlowMat);
    lantern.position.set(-side * 0.8, 3.92, 0);
    lg.add(pole, arm, lantern);
    root.add(lg);
    if (lz >= -112) {
      addCollider(`lamp_${i}`, lx, lz, 0.2, 0.2, 0, 4.1);
    }

    lampPositions.push(new THREE.Vector3(lx - side * 0.8, 3.65, lz));
  });

  const lampPoolLights: THREE.PointLight[] = [];
  for (let i = 0; i < 3; i++) {
    const pl = new THREE.PointLight(0xeab05e, 8.0, 21.0, 1.5);
    pl.position.copy(lampPositions[i] ?? new THREE.Vector3(0, 3.65, -24));
    root.add(pl);
    lights.push(pl);
    lampPoolLights.push(pl);
  }

  // =========================================================================
  // 8. 5 SCURRYING LOW-POLY MICE ALONG THE STREET
  // =========================================================================
  const mouseConfigs = [
    { x: -1.4, z: -24.0, r: 2.2, speed: 1.9 },
    { x: 1.8, z: -42.0, r: 2.5, speed: 2.1 },
    { x: -1.6, z: -61.0, r: 2.4, speed: 2.2 },
    { x: 1.2, z: -81.0, r: 2.6, speed: 2.35 },
    { x: -0.5, z: -102.0, r: 2.3, speed: 2.45 },
  ];

  const mouseFurMat = retro.lambert({ color: 0x6e6962 });
  const mouseEarMat = retro.lambert({ color: 0xb07c76 });
  const mouseEyeMat = retro.basic({ color: 0xf5d628 });

  mouseConfigs.forEach((mc, idx) => {
    const mg = new THREE.Group();
    mg.position.set(mc.x, 0, mc.z);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.28), mouseFurMat);
    body.position.y = 0.06;
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.12, 4), mouseFurMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.06, 0.19);
    const earL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.02), mouseEarMat);
    earL.position.set(-0.06, 0.125, 0.1);
    const earR = earL.clone();
    earR.position.x = 0.06;
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.02), mouseEyeMat);
    eyeL.position.set(-0.04, 0.08, 0.15);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.04;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.24), mouseEarMat);
    tail.position.set(0, 0.04, -0.24);
    mg.add(body, snout, earL, earR, eyeL, eyeR, tail);
    root.add(mg);

    mice.push({
      id: `mouse_${idx}`,
      mesh: mg,
      pos: new THREE.Vector3(mc.x, 0, mc.z),
      homePos: new THREE.Vector3(mc.x, 0, mc.z),
      patrolRadius: mc.r,
      phase: idx * 1.4,
      speed: mc.speed,
      caught: false,
    });
  });

  // Dusk moths & pale butterflies fluttering around the barn trail & streetlamps
  const streetButterflies = createButterflyPool(root, retro, [
    { x: getLevel2TrailX(6), y: 0.75, z: 6, colorHex: 0xf7e39c, glow: true, scale: 0.9 },
    { x: getLevel2TrailX(-6), y: 0.8, z: -6, colorHex: 0xc2e6ff, glow: true, scale: 0.95 },
    { x: -3.4, y: 2.8, z: -21, colorHex: 0xffe49e, glow: true, radiusX: 0.9, radiusZ: 0.9 },
    { x: 3.4, y: 2.9, z: -35, colorHex: 0xffe49e, glow: true, radiusX: 0.9, radiusZ: 0.9 },
    { x: -3.4, y: 2.7, z: -49, colorHex: 0xd6e8ff, glow: true, radiusX: 1.0, radiusZ: 1.0 },
    { x: 3.4, y: 2.8, z: -63, colorHex: 0xffe49e, glow: true, radiusX: 0.9, radiusZ: 0.9 },
    { x: -3.4, y: 2.8, z: -77, colorHex: 0xd6e8ff, glow: true, radiusX: 1.0, radiusZ: 1.0 },
  ]);

  // =========================================================================
  // 9. UPDATE & RESET (ZERO PER-FRAME ALLOCATIONS)
  // =========================================================================
  let kittenSqueakTimer = 4.5;
  let returnEyesVisible = false;
  let stalkWitchNeedsSpawn = false;
  let stalkWitchSide: -1 | 1 = -1;
  const stalkWitchPos = new THREE.Vector3(-13.95, 0, -91.0);
  let witchLaughCooldown = 0.7;
  let witchLaughAnimTimer = 0;
  const _lampRank = lampPositions.map((_, idx) => ({ idx, dist: 0 }));

  const setReturnEyesActive = (active: boolean) => {
    if (returnEyesVisible === active) return;
    returnEyesVisible = active;
    for (const pair of redEyePairs) {
      pair.visible = active;
    }
    if (active) {
      stalkWitchNeedsSpawn = true;
      witchLaughCooldown = 0.65;
      witchLaughAnimTimer = 0;
    } else {
      stalkWitch.visible = false;
      stalkWitchNeedsSpawn = false;
    }
    // Kittens vanish from the box the instant all 5 mice are caught
    for (let i = 0; i < kittenMeshes.length; i++) {
      kittenMeshes[i].visible = !active;
    }
  };

  const update = (dt: number, nowMs: number, catPos: THREE.Vector3, audio: CatAudioEngine) => {
    const tSec = nowMs * 0.001;

    updateButterflyPool(streetButterflies, tSec);

    let witchCaught = false;

    // Kittens wiggle slightly & rarely squeak while still in the box
    if (!returnEyesVisible) {
      for (let i = 0; i < kittenMeshes.length; i++) {
        const km = kittenMeshes[i];
        km.position.y = 0.06 + Math.max(0, Math.sin(tSec * 2.2 + i * 2.1)) * 0.015;
        km.rotation.z = Math.sin(tSec * 1.7 + i * 1.6) * 0.06;
      }
      kittenSqueakTimer -= dt;
      if (kittenSqueakTimer <= 0) {
        if (catPos.z > 8.5) {
          audio.playKittenSqueak();
        }
        kittenSqueakTimer = 8 + Math.random() * 7;
      }
    } else {
      // Stalking Witch behind the houses (visible through gaps between houses, attacks if approached!)
      if (stalkWitchNeedsSpawn) {
        stalkWitchNeedsSpawn = false;
        stalkWitchSide = catPos.x >= 0 ? -1 : 1;
        const spawnZ = THREE.MathUtils.clamp(catPos.z - 6.0, -106.0, -22.0);
        stalkWitchPos.set(stalkWitchSide * 13.95, 0, spawnZ);
        stalkWitch.position.copy(stalkWitchPos);
        stalkWitch.visible = true;
      }

      const distToCatNow = Math.hypot(catPos.x - stalkWitchPos.x, catPos.z - stalkWitchPos.z);
      const inWoods = catPos.z >= -17.5;
      const lunging = distToCatNow < 4.8;
      const targetX = lunging
        ? catPos.x
        : inWoods
          ? getLevel2TrailX(Math.max(-17.0, catPos.z - 2.2)) + stalkWitchSide * 5.8
          : stalkWitchSide * 13.95;
      const targetZ = lunging
        ? catPos.z
        : inWoods
          ? Math.min(10.5, catPos.z - 2.2)
          : THREE.MathUtils.clamp(catPos.z - 2.2, -106.5, -18.5);

      const wdx = targetX - stalkWitchPos.x;
      const wdz = targetZ - stalkWitchPos.z;
      const wDist = Math.hypot(wdx, wdz);
      const isMoving = wDist > 0.22;
      if (isMoving) {
        const step = Math.min(wDist, (lunging ? 5.2 : 4.25) * dt);
        stalkWitchPos.x += (wdx / wDist) * step;
        stalkWitchPos.z += (wdz / wDist) * step;
      }

      const bobY = isMoving ? Math.abs(Math.sin(tSec * 8.5)) * 0.065 : Math.sin(tSec * 2.2) * 0.015;
      stalkWitch.position.set(stalkWitchPos.x, bobY, stalkWitchPos.z);
      stalkWitch.rotation.y = Math.atan2(catPos.x - stalkWitchPos.x, catPos.z - stalkWitchPos.z);
      stalkWitch.rotation.z = isMoving ? Math.sin(tSec * 8.5) * 0.04 : 0;

      const distAfter = Math.hypot(catPos.x - stalkWitchPos.x, catPos.z - stalkWitchPos.z);
      if (distAfter < 1.85) {
        witchCaught = true;
      }

      witchLaughCooldown -= dt;
      if (witchLaughCooldown <= 0 && !witchCaught) {
        const laughVol = Math.max(0.45, Math.min(1.25, 1.35 * Math.exp(-distAfter / 24)));
        audio.playWitchLaugh(laughVol);
        witchLaughAnimTimer = 1.05;
        witchLaughCooldown = 3.6 + Math.random() * 1.8;
      }

      const jaw = stalkWitch.userData.witchJaw as THREE.Mesh | undefined;
      const head = stalkWitch.userData.witchHead as THREE.Group | undefined;
      const armL = stalkWitch.userData.witchArmL as THREE.Group | undefined;
      const armR = stalkWitch.userData.witchArmR as THREE.Group | undefined;
      if (witchLaughAnimTimer > 0) {
        witchLaughAnimTimer = Math.max(0, witchLaughAnimTimer - dt);
        if (jaw) {
          jaw.position.y = -0.105 - Math.abs(Math.sin(tSec * 19.0)) * 0.028;
        }
        if (head) {
          head.rotation.x = 0.04 + Math.sin(tSec * 19.0) * 0.06;
        }
      } else {
        if (jaw) jaw.position.y = -0.092;
        if (head) head.rotation.x = 0.12;
      }
      if (armL && armR) {
        const reach = lunging ? -0.95 : 0;
        armL.rotation.x = reach;
        armR.rotation.x = reach;
      }
    }

    // Reposition 3 pooled streetlamp lights to nearest 3 lamps
    for (let i = 0; i < lampPositions.length; i++) {
      _lampRank[i].idx = i;
      _lampRank[i].dist = Math.abs(lampPositions[i].z - catPos.z);
    }
    _lampRank.sort((a, b) => a.dist - b.dist);
    for (let i = 0; i < 3; i++) {
      const lp = lampPositions[_lampRank[i].idx];
      lampPoolLights[i].position.copy(lp);
    }

    // Update scurrying mice
    for (const m of mice) {
      if (m.caught) continue;
      m.phase += dt * m.speed;
      const nx = m.homePos.x + Math.sin(m.phase) * m.patrolRadius;
      const nz = m.homePos.z + Math.cos(m.phase * 1.35) * (m.patrolRadius * 0.6);
      const dx = nx - m.pos.x;
      const dz = nz - m.pos.z;
      m.pos.set(nx, 0, nz);
      m.mesh.position.copy(m.pos);
      if (dx * dx + dz * dz > 0.00001) {
        m.mesh.rotation.y = Math.atan2(dx, dz);
      }
    }

    for (const f of foodPickups) {
      if (f.eaten) continue;
      f.mesh.rotation.y = tSec * 0.9;
    }

    let dogDanger = false;
    let dogCaught = false;
    for (const dh of dogHouses) {
      const d = Math.hypot(catPos.x - dh.alertCenter.x, catPos.z - dh.alertCenter.z);
      if (d < 2.25) {
        dogDanger = true;
        dogCaught = true;
        audio.playDogBark(true);
        break;
      } else if (d < 3.85) {
        dogDanger = true;
        if (tSec - dh.lastBarkTime > 2.6) {
          dh.lastBarkTime = tSec;
          audio.playDogBark(false);
        }
      }
    }

    return { dogDanger, dogCaught, witchCaught };
  };

  const resetLevelState = () => {
    for (const m of mice) {
      m.caught = false;
      m.mesh.visible = true;
      m.pos.copy(m.homePos);
      m.mesh.position.copy(m.homePos);
    }
    for (const f of foodPickups) {
      f.eaten = false;
      f.mesh.visible = true;
    }
    for (const dh of dogHouses) {
      dh.lastBarkTime = -10;
    }
    setReturnEyesActive(false);
    stalkWitch.visible = false;
    stalkWitchNeedsSpawn = false;
    witchLaughAnimTimer = 0;
    kittenSqueakTimer = 4.5;
  };

  return {
    root,
    colliders,
    bounds: { minX: -13.6, maxX: 13.6, minZ: -111.5, maxZ: 19.6 },
    // Spawn right on the front ledge of the cardboard box looking straight down at the 3 kittens!
    barnSpawnPos: new THREE.Vector3(1.5, 0.245, 16.03),
    barnSpawnYaw: Math.PI,
    barnSpawnPitch: -0.62,
    barnBoxPos,
    kittensGroup,
    kittenMeshes,
    mice,
    foodPickups,
    dogHouses,
    lampPositions,
    lights,
    barnLight,
    lampPoolLights,
    redEyePairs,
    stalkWitch,
    setReturnEyesActive,
    update,
    resetLevelState,
  };
}
