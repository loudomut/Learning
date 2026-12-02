import * as THREE from 'three';
import type { CatAudioEngine } from './audio';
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

export type MeadowKittenState = 'playing' | 'to_plate' | 'at_plate';

export interface MeadowKitten {
  id: string;
  mesh: THREE.Group;
  tail: THREE.Mesh;
  head: THREE.Mesh;
  pos: THREE.Vector3;
  startPos: THREE.Vector3;
  waypoints: THREE.Vector3[];
  wpIdx: number;
  seatPos: THREE.Vector3;
  platePos: THREE.Vector3;
  state: MeadowKittenState;
  speed: number;
  hopPhase: number;
}

export interface MeadowFish {
  group: THREE.Group;
  tail: THREE.Mesh;
  angle: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
}

export interface MeadowWorld {
  root: THREE.Group;
  colliders: AABBCollider[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  spawnPos: THREE.Vector3;
  spawnYaw: number;
  spawnPitch: number;
  blanketCenter: THREE.Vector3;
  kittens: MeadowKitten[];
  catchKitten: (k: MeadowKitten) => void;
  setBadMode: (bad: boolean) => void;
  update: (
    dt: number,
    nowMs: number,
    catPos: THREE.Vector3,
    audio: CatAudioEngine,
  ) => {
    caughtCount: number;
    atPlateCount: number;
  };
  resetLevelState: () => void;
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

function createMamaCat(tex: ApartmentTextures, retro: RetroMaterialFactory): {
  group: THREE.Group;
  head: THREE.Group;
  tail: THREE.Mesh;
} {
  const g = new THREE.Group();
  const fur = retro.lambert({ map: tex.brideFur, color: 0xfaf7f0 });
  const pinkMat = retro.lambert({ color: 0xeb6b8b });
  const eyeMat = retro.basic({ color: 0x45d68a });
  const darkMat = retro.basic({ color: 0x181c1a });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.36), fur);
  body.position.set(0, 0.14, 0);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.16), fur);
  chest.position.set(0, 0.18, 0.14);

  const head = new THREE.Group();
  head.position.set(0, 0.34, 0.17);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.19), fur);
  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.09, 4), fur);
  earL.position.set(-0.07, 0.12, 0);
  const earR = earL.clone();
  earR.position.x = 0.07;

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.028, 0.015), eyeMat);
  eyeL.position.set(-0.048, 0.015, 0.098);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.048;
  const pupilL = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.022, 0.016), darkMat);
  pupilL.position.set(-0.048, 0.015, 0.1);
  const pupilR = pupilL.clone();
  pupilR.position.x = 0.048;
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.016, 0.015), pinkMat);
  nose.position.set(0, -0.02, 0.098);

  // Cute pink collar & bow
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.035, 0.19), pinkMat);
  collar.position.set(0, 0.25, 0.16);
  const bow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.03), pinkMat);
  bow.position.set(0, 0.24, 0.26);

  head.add(skull, earL, earR, eyeL, eyeR, pupilL, pupilR, nose);

  const legGeo = new THREE.BoxGeometry(0.06, 0.14, 0.06);
  const legFL = new THREE.Mesh(legGeo, fur);
  legFL.position.set(-0.07, 0.07, 0.15);
  const legFR = legFL.clone();
  legFR.position.x = 0.07;

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.26), fur);
  tail.position.set(0, 0.08, -0.24);
  tail.rotation.x = 0.35;

  g.add(body, chest, collar, bow, head, legFL, legFR, tail);
  return { group: g, head, tail };
}

function createPicnicBasket(tex: ApartmentTextures, retro: RetroMaterialFactory): THREE.Group {
  const g = new THREE.Group();
  const wickerMat = retro.lambert({ map: tex.wickerBasket, color: 0xe6c89c });
  const rimMat = retro.lambert({ color: 0x7d5324 });
  const clothMat = retro.lambert({ map: tex.picnicBlanket, color: 0xffffff });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.28, 0.38), wickerMat);
  body.position.y = 0.14;
  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.04, 0.42), rimMat);
  rim.position.y = 0.28;

  // Slightly open half-lids with checkered napkin peeking out
  const lidL = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.03, 0.39), wickerMat);
  lidL.position.set(-0.13, 0.31, 0);
  lidL.rotation.z = 0.14;
  const lidR = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.03, 0.39), wickerMat);
  lidR.position.set(0.14, 0.32, 0);
  lidR.rotation.z = -0.22;

  const napkin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.24), clothMat);
  napkin.position.set(0.08, 0.29, 0.14);
  napkin.rotation.x = 0.32;

  // Arched handle
  const handleL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.04), rimMat);
  handleL.position.set(-0.14, 0.39, 0);
  const handleR = handleL.clone();
  handleR.position.x = 0.14;
  const handleTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.045), rimMat);
  handleTop.position.set(0, 0.49, 0);

  g.add(body, rim, lidL, lidR, napkin, handleL, handleR, handleTop);
  return g;
}

function createPlateWithMouseAndMilk(retro: RetroMaterialFactory): THREE.Group {
  const g = new THREE.Group();

  // Porcelain plate
  const plateMat = retro.lambert({ color: 0xf7f5ef });
  const rimMat = retro.lambert({ color: 0x5c96cc });
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.16, 0.028, 10), plateMat);
  plate.position.y = 0.014;
  const plateRim = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.008, 10), rimMat);
  plateRim.position.y = 0.025;

  // Tasty little mouse treat lying neatly on the plate
  const mouseFur = retro.lambert({ color: 0x8f8a84 });
  const mousePink = retro.lambert({ color: 0xe38b9c });
  const mouseBody = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.065, 0.15), mouseFur);
  mouseBody.position.set(0, 0.058, 0);
  mouseBody.rotation.y = 0.35;
  const mouseHead = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, 0.08), mouseFur);
  mouseHead.position.set(0.028, 0.058, 0.085);
  mouseHead.rotation.y = 0.35;
  const earL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.015), mousePink);
  earL.position.set(-0.005, 0.095, 0.06);
  const earR = earL.clone();
  earR.position.set(0.055, 0.095, 0.04);
  const mouseTail = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.014, 0.11), mousePink);
  mouseTail.position.set(-0.035, 0.042, -0.095);
  mouseTail.rotation.y = -0.3;

  // Glass bottle of white milk standing right beside the plate
  const bottleX = 0.22;
  const bottleZ = -0.14;
  const milkMat = retro.lambert({ color: 0xf8faff });
  const glassMat = retro.lambert({ color: 0xd4eefc });
  const capMat = retro.lambert({ color: 0xd94848 });
  const bottleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.13, 8), milkMat);
  bottleBody.position.set(bottleX, 0.068, bottleZ);
  const bottleNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.045, 0.06, 8), glassMat);
  bottleNeck.position.set(bottleX, 0.16, bottleZ);
  const bottleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.024, 8), capMat);
  bottleCap.position.set(bottleX, 0.198, bottleZ);

  g.add(
    plate,
    plateRim,
    mouseBody,
    mouseHead,
    earL,
    earR,
    mouseTail,
    bottleBody,
    bottleNeck,
    bottleCap,
  );
  return g;
}

export function buildMeadowLevel(
  parentScene: THREE.Scene,
  tex: ApartmentTextures,
  retro: RetroMaterialFactory,
): MeadowWorld {
  const root = new THREE.Group();
  parentScene.add(root);

  const colliders: AABBCollider[] = [];
  const addCollider = (
    id: string,
    cx: number,
    cz: number,
    w: number,
    d: number,
    minY: number,
    maxY: number,
  ) => {
    colliders.push({
      id,
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minY,
      maxY,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      surface: 'wood',
      blocksOwner: false,
    });
  };

  // =========================================================================
  // 1. SUNNY DAYLIGHT, SUN IN BLUE SKY & FLUFFY CLOUDS
  // =========================================================================
  const sunLight = new THREE.DirectionalLight(0xfff5d6, 1.35);
  sunLight.position.set(18, 25, -28);
  root.add(sunLight);

  const sunGroup = new THREE.Group();
  sunGroup.position.set(22, 26, -38);
  const sunCore = new THREE.Mesh(
    new THREE.IcosahedronGeometry(3.2, 1),
    retro.basic({ color: 0xffea63 }),
  );
  const sunHalo = new THREE.Mesh(
    new THREE.CircleGeometry(5.6, 14),
    retro.basic({ color: 0xffd13b, transparent: true, opacity: 0.34, side: THREE.DoubleSide }),
  );
  sunHalo.lookAt(0, 1, 0);
  sunGroup.add(sunCore, sunHalo);
  root.add(sunGroup);

  // Cute low-poly clouds drifting in the blue sky
  const cloudMat = retro.basic({ color: 0xf7fbff });
  const clouds: { group: THREE.Group; baseX: number; speed: number }[] = [];
  [
    { x: -18, y: 18, z: -28, s: 1.2 },
    { x: 6, y: 21, z: -34, s: 1.5 },
    { x: 24, y: 17, z: -22, s: 1.1 },
    { x: -24, y: 19, z: 18, s: 1.3 },
    { x: 14, y: 20, z: 26, s: 1.25 },
  ].forEach((c, idx) => {
    const cg = new THREE.Group();
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(4.2 * c.s, 1.1 * c.s, 2.2 * c.s), cloudMat);
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(2.6 * c.s, 1.4 * c.s, 1.8 * c.s), cloudMat);
    p2.position.set(0.4 * c.s, 0.65 * c.s, 0);
    const p3 = new THREE.Mesh(new THREE.BoxGeometry(2.0 * c.s, 0.9 * c.s, 1.7 * c.s), cloudMat);
    p3.position.set(-1.3 * c.s, 0.25 * c.s, 0.2);
    cg.add(p1, p2, p3);
    cg.position.set(c.x, c.y, c.z);
    root.add(cg);
    clouds.push({ group: cg, baseX: c.x, speed: 0.45 + idx * 0.12 });
  });

  // =========================================================================
  // 2. SMALL GREEN MEADOW, FENCE, CHEERFUL TREES & WILDFLOWERS
  // =========================================================================
  const grassMat = retro.lambert({ map: tex.grassYard, color: 0xd0ff88 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(54, 54, 12, 12), grassMat);
  ground.rotation.x = -Math.PI / 2;
  root.add(ground);

  // Soft golden-green grass ring right around the center picnic
  const centerGlow = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 14),
    retro.lambert({ color: 0x7bc248 }),
  );
  centerGlow.rotation.x = -Math.PI / 2;
  centerGlow.position.set(0, 0.006, 0);
  root.add(centerGlow);

  // Wooden perimeter fence enclosing [-15.2, 15.2] x [-15.2, 15.2]
  const fenceWoodMat = retro.lambert({ color: 0x9b6d3f });
  const fenceSpan = 30.4;
  const addFenceSide = (x: number, z: number, rotY: number) => {
    const fg = new THREE.Group();
    fg.position.set(x, 0, z);
    fg.rotation.y = rotY;
    for (let p = -fenceSpan / 2; p <= fenceSpan / 2; p += 2.53) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.92, 0.14), fenceWoodMat);
      post.position.set(p, 0.46, 0);
      fg.add(post);
    }
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(fenceSpan, 0.1, 0.07), fenceWoodMat);
    railTop.position.set(0, 0.72, 0);
    const railLow = new THREE.Mesh(new THREE.BoxGeometry(fenceSpan, 0.1, 0.07), fenceWoodMat);
    railLow.position.set(0, 0.36, 0);
    fg.add(railTop, railLow);
    root.add(fg);
  };
  addFenceSide(0, -15.2, 0);
  addFenceSide(0, 15.2, 0);
  addFenceSide(-15.2, 0, Math.PI / 2);
  addFenceSide(15.2, 0, Math.PI / 2);

  addCollider('m_fence_n', 0, -15.4, 32.0, 0.6, 0, 2.5);
  addCollider('m_fence_s', 0, 15.4, 32.0, 0.6, 0, 2.5);
  addCollider('m_fence_w', -15.4, 0, 0.6, 32.0, 0, 2.5);
  addCollider('m_fence_e', 15.4, 0, 0.6, 32.0, 0, 2.5);

  // Cheerful sunny pine trees circling outside the fence
  let treeIdx = 0;
  for (let gx = -23; gx <= 23; gx += 3.2) {
    for (let gz = -23; gz <= 23; gz += 3.2) {
      if (Math.abs(gx) < 16.4 && Math.abs(gz) < 16.4) continue;
      const jx = Math.sin(gx * 1.4 + gz) * 0.7;
      const jz = Math.cos(gz * 1.3 - gx) * 0.7;
      const h = 4.6 + (treeIdx % 3) * 0.85;
      const tree = createCrossedTree2D(tex.pineTree2D, retro, 3.6, h, 0xcdf7a3);
      tree.position.set(gx + jx, 0, gz + jz);
      tree.rotation.y = (gx * 0.6 + gz * 0.4) % Math.PI;
      root.add(tree);
      treeIdx++;
    }
  }

  // Lush instanced wildflowers, grass tufts & pebbles across the sunny meadow
  {
    const flowerColors = [0xfff275, 0xffffff, 0xff8fb1, 0x99d9ff, 0xffad66];
    const mFlowers: FlowerPlacement[] = [];
    const mTufts: { x: number; y: number; z: number; scale?: number; colorHex?: number }[] = [];
    const mPebbles: { x: number; y: number; z: number; scale?: number; colorHex?: number }[] = [];

    for (let i = 0; i < 115; i++) {
      const fx = Math.sin(i * 12.9898) * 13.8;
      const fz = Math.cos(i * 78.233) * 13.8;
      if (Math.hypot(fx, fz) < 2.95) continue; // keep off picnic blanket
      if (Math.hypot((fx - 8.8) / 4.9, (fz + 4.0) / 5.5) < 1.12) continue; // keep off lake
      mFlowers.push({
        x: fx,
        y: 0,
        z: fz,
        colorHex: flowerColors[i % flowerColors.length],
        scale: 0.95 + (i % 3) * 0.2,
      });
      if (i % 2 === 0) {
        mTufts.push({
          x: fx + Math.sin(i) * 0.3,
          y: 0,
          z: fz + Math.cos(i) * 0.3,
          scale: 1.0 + (i % 3) * 0.25,
          colorHex: 0x5ea641,
        });
      }
      if (i % 5 === 0) {
        mPebbles.push({
          x: fx - Math.cos(i) * 0.35,
          y: 0,
          z: fz + Math.sin(i) * 0.35,
          scale: 0.65 + (i % 2) * 0.25,
        });
      }
    }

    addInstancedWildflowers(root, retro, mFlowers);
    addInstancedGrassTufts(root, retro, mTufts, 0x5ea641);
    addInstancedPebbles(root, retro, mPebbles);
  }

  // Cozy wooden meadow bench near the picnic blanket
  {
    const bench = new THREE.Group();
    bench.position.set(-4.35, 0, -2.55);
    bench.rotation.y = 0.62;
    const legMat = retro.lambert({ color: 0x453528 });
    const plankMat = retro.lambert({ color: 0x9b6d3f });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.08, 0.54), plankMat);
    seat.position.y = 0.42;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.38, 0.08), plankMat);
    back.position.set(0, 0.72, -0.23);
    back.rotation.x = -0.15;
    [-0.68, 0.68].forEach((lx) => {
      const legF = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.1), legMat);
      legF.position.set(lx, 0.21, 0.18);
      const legB = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.78, 0.1), legMat);
      legB.position.set(lx, 0.39, -0.2);
      bench.add(legF, legB);
    });
    bench.add(seat, back);
    root.add(bench);
    addCollider('m_bench', -4.35, -2.55, 1.45, 0.85, 0, 0.9);
  }

  // 14 cheerful animated butterflies fluttering over the flowers & picnic
  const butterflyGroup = new THREE.Group();
  const meadowButterflies = createButterflyPool(butterflyGroup, retro, [
    { x: -3.2, y: 0.75, z: 2.2, colorHex: 0xffe46b },
    { x: 3.1, y: 0.85, z: 2.5, colorHex: 0xff8dc7 },
    { x: -5.8, y: 0.9, z: -5.4, colorHex: 0x8ae8ff },
    { x: 4.2, y: 0.78, z: -7.5, colorHex: 0xffb36b },
    { x: -9.5, y: 0.82, z: 3.5, colorHex: 0xffe46b },
    { x: -7.5, y: 0.95, z: 9.2, colorHex: 0xff8dc7 },
    { x: 3.6, y: 0.8, z: 9.8, colorHex: 0x99f0ff },
    { x: 10.5, y: 0.9, z: 5.5, colorHex: 0xffe46b },
    { x: -2.0, y: 0.95, z: -8.8, colorHex: 0xd999ff },
    { x: 6.2, y: 0.75, z: -0.5, colorHex: 0xff8dc7 },
    { x: 12.2, y: 0.88, z: -8.5, colorHex: 0x8ae8ff },
    { x: -11.4, y: 0.85, z: -9.8, colorHex: 0xffb36b },
    { x: 0.5, y: 1.05, z: -2.2, colorHex: 0xffe46b },
    { x: -3.8, y: 0.9, z: 6.5, colorHex: 0xff8dc7 },
  ]);
  root.add(butterflyGroup);

  // =========================================================================
  // 3. LAKE WITH SWIMMING FISH (East Side at (8.8, 0, -4.0))
  // =========================================================================
  const lakeCX = 8.8;
  const lakeCZ = -4.0;
  const lakeGroup = new THREE.Group();
  lakeGroup.position.set(lakeCX, 0, lakeCZ);

  const sandRim = new THREE.Mesh(
    new THREE.CircleGeometry(4.55, 16),
    retro.lambert({ color: 0xdcc48e }),
  );
  sandRim.rotation.x = -Math.PI / 2;
  sandRim.scale.set(1.0, 1.15, 1.0);
  sandRim.position.y = 0.012;

  const lakeBed = new THREE.Mesh(
    new THREE.CircleGeometry(3.95, 14),
    retro.lambert({ color: 0x5c8085 }),
  );
  lakeBed.rotation.x = -Math.PI / 2;
  lakeBed.scale.set(1.0, 1.15, 1.0);
  lakeBed.position.y = 0.018;

  const waterSurface = new THREE.Mesh(
    new THREE.CircleGeometry(4.0, 16),
    retro.lambert({
      color: 0x2ca2eb,
      transparent: true,
      opacity: 0.78,
    }),
  );
  waterSurface.rotation.x = -Math.PI / 2;
  waterSurface.scale.set(1.0, 1.15, 1.0);
  waterSurface.position.y = 0.055;
  lakeGroup.add(sandRim, lakeBed, waterSurface);

  // Cute decorative stones along the shore
  const rockMat = retro.lambert({ color: 0x8f9499 });
  [0.2, 1.1, 2.0, 3.1, 4.3, 5.2].forEach((ang, ri) => {
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.24 + (ri % 2) * 0.1, 0),
      rockMat,
    );
    rock.position.set(Math.cos(ang) * 4.25, 0.08, Math.sin(ang) * 4.85);
    rock.scale.y = 0.6;
    lakeGroup.add(rock);
  });

  // Lake-shore reeds / cattails around the edge of the pond
  const reedStemMat = retro.lambert({ color: 0x427d32 });
  const cattailTopMat = retro.lambert({ color: 0x5c3a21 });
  [0.5, 0.65, 2.5, 2.7, 3.85, 5.75, 5.9].forEach((ang, ri) => {
    const rg = new THREE.Group();
    rg.position.set(Math.cos(ang) * 4.18, 0, Math.sin(ang) * 4.78);
    for (let s = 0; s < 3; s++) {
      const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.62 + s * 0.1, 0.035), reedStemMat);
      stalk.position.set((s - 1) * 0.09, 0.3 + s * 0.04, (ri % 2 === 0 ? 1 : -1) * s * 0.05);
      stalk.rotation.z = (s - 1) * 0.12;
      rg.add(stalk);
      if (s === 1) {
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.16, 0.065), cattailTopMat);
        head.position.set(0, 0.56, 0);
        rg.add(head);
      }
    }
    lakeGroup.add(rg);
  });

  // 7 colorful animated swimming fish + subtle water ripple rings inside the lake
  const fishes: MeadowFish[] = [];
  const ripples: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }[] = [];
  const fishColors = [0xff7f27, 0xffd23f, 0xff5e6c, 0x6ce3ff, 0xff9f45, 0xffe46b, 0xff6e7f];
  for (let i = 0; i < 7; i++) {
    const fg = new THREE.Group();
    const fMat = retro.lambert({ color: fishColors[i] });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.24), fMat);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.1), fMat);
    tail.position.set(0, 0, -0.15);
    fg.add(body, tail);
    fg.position.y = 0.032;
    lakeGroup.add(fg);

    fishes.push({
      group: fg,
      tail,
      angle: (i / 7) * Math.PI * 2,
      radiusX: 1.2 + (i % 3) * 0.85,
      radiusZ: 1.4 + ((i + 1) % 3) * 0.9,
      speed: (i % 2 === 0 ? 1 : -1) * (0.42 + (i % 3) * 0.14),
      phase: i * 1.3,
    });
  }

  for (let r = 0; r < 3; r++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: 0xd8f5ff,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.23, 12), rMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set((r - 1) * 1.3, 0.062, (r % 2 === 0 ? 1 : -1) * 1.1);
    lakeGroup.add(ring);
    ripples.push({ mesh: ring, mat: rMat, phase: r * 1.1 });
  }
  root.add(lakeGroup);

  // Solid colliders inside the water so Barsik stays on the grassy/sandy bank
  let waterColIdx = 0;
  for (let wx = -3.8; wx <= 3.8; wx += 0.9) {
    for (let wz = -4.4; wz <= 4.4; wz += 0.9) {
      if (Math.hypot(wx / 3.7, wz / 4.2) < 1.0) {
        addCollider(`lake_${waterColIdx++}`, lakeCX + wx, lakeCZ + wz, 1.05, 1.05, 0, 1.5);
      }
    }
  }

  // =========================================================================
  // 4. CENTER PICNIC: BLANKET, MAMA CAT, WICKER BASKET, 3 PLATES + MICE + MILK
  // =========================================================================
  const blanketCenter = new THREE.Vector3(0, 0, 0);
  const blanket = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 2.8),
    retro.lambert({ map: tex.picnicBlanket, color: 0xffffff }),
  );
  blanket.rotation.x = -Math.PI / 2;
  blanket.position.set(0, 0.016, 0);
  root.add(blanket);

  const mama = createMamaCat(tex, retro);
  mama.group.position.set(0, 0.016, -0.82);
  mama.group.rotation.y = 0; // faces +Z across the blanket toward her kittens
  root.add(mama.group);

  const basket = createPicnicBasket(tex, retro);
  basket.position.set(-1.08, 0.016, -0.45);
  basket.rotation.y = 0.35;
  root.add(basket);
  addCollider('m_basket', -1.08, -0.45, 0.56, 0.4, 0, 0.5);

  const plateCoords = [
    { px: -0.72, pz: 0.36, sx: -0.72, sz: 0.78 },
    { px: 0.0, pz: 0.54, sx: 0.0, sz: 0.96 },
    { px: 0.72, pz: 0.36, sx: 0.72, sz: 0.78 },
  ];
  plateCoords.forEach((pc) => {
    const station = createPlateWithMouseAndMilk(retro);
    station.position.set(pc.px, 0.016, pc.pz);
    root.add(station);
  });

  // =========================================================================
  // 5. THREE PLAYFUL KITTENS RUNNING AROUND THE MEADOW
  // =========================================================================
  const kittens: MeadowKitten[] = [];
  const kittenSpecs = [
    {
      id: 'meadow_kitten_1',
      color: 0xd8cfc2,
      start: new THREE.Vector3(-7.5, 0, -6.5),
      waypoints: [
        new THREE.Vector3(-11.0, 0, -9.0),
        new THREE.Vector3(-4.5, 0, -11.5),
        new THREE.Vector3(-2.5, 0, -5.5),
        new THREE.Vector3(-9.5, 0, -2.5),
      ],
    },
    {
      id: 'meadow_kitten_2',
      color: 0xa86e42,
      start: new THREE.Vector3(-7.2, 0, 7.8),
      waypoints: [
        new THREE.Vector3(-11.5, 0, 10.5),
        new THREE.Vector3(-3.0, 0, 11.8),
        new THREE.Vector3(-4.2, 0, 4.8),
        new THREE.Vector3(-10.8, 0, 4.2),
      ],
    },
    {
      id: 'meadow_kitten_3',
      color: 0x2b2928,
      start: new THREE.Vector3(6.2, 0, 7.5),
      waypoints: [
        new THREE.Vector3(11.0, 0, 9.8),
        new THREE.Vector3(4.5, 0, 11.8),
        new THREE.Vector3(3.2, 0, 5.2),
        new THREE.Vector3(11.2, 0, 4.5),
      ],
    },
  ];

  kittenSpecs.forEach((spec, idx) => {
    const k = new THREE.Group();
    k.position.copy(spec.start);

    const fur = retro.lambert({ color: spec.color });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.24), fur);
    body.position.y = 0.09;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.13, 0.14), fur);
    head.position.set(0, 0.18, 0.12);
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.055, 4), fur);
    earL.position.set(-0.048, 0.08, 0);
    const earR = earL.clone();
    earR.position.x = 0.048;
    const eyeMat = retro.basic({ color: 0x6effa0 });
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.02, 0.01), eyeMat);
    eyeL.position.set(-0.032, 0.01, 0.072);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.032;
    head.add(earL, earR, eyeL, eyeR);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.13), fur);
    tail.position.set(0, 0.12, -0.15);
    tail.rotation.x = 0.55;

    const legGeo = new THREE.BoxGeometry(0.045, 0.07, 0.045);
    const l1 = new THREE.Mesh(legGeo, fur);
    l1.position.set(-0.055, 0.035, 0.08);
    const l2 = l1.clone();
    l2.position.x = 0.055;
    const l3 = l1.clone();
    l3.position.z = -0.08;
    const l4 = l2.clone();
    l4.position.z = -0.08;

    k.add(body, head, tail, l1, l2, l3, l4);
    root.add(k);

    const pc = plateCoords[idx];
    kittens.push({
      id: spec.id,
      mesh: k,
      tail,
      head,
      pos: spec.start.clone(),
      startPos: spec.start.clone(),
      waypoints: spec.waypoints,
      wpIdx: 0,
      seatPos: new THREE.Vector3(pc.sx, 0.016, pc.sz),
      platePos: new THREE.Vector3(pc.px, 0.016, pc.pz),
      state: 'playing',
      speed: 2.3 + idx * 0.12,
      hopPhase: idx * 2.1,
    });
  });

  const catchKitten = (k: MeadowKitten) => {
    if (k.state !== 'playing') return;
    k.state = 'to_plate';
  };

  let badMode = false;

  const setBadMode = (bad: boolean) => {
    badMode = bad;
    for (let i = 0; i < kittens.length; i++) {
      kittens[i].mesh.visible = !bad;
    }
    sunGroup.visible = !bad;
    butterflyGroup.visible = !bad;
    if (bad) {
      sunLight.intensity = 0.55;
      sunLight.color.setHex(0xc4d0dc);
      cloudMat.color.setHex(0x8894a0);
      mama.head.rotation.x = 0.44;
      mama.tail.rotation.x = 0.08;
    } else {
      sunLight.intensity = 1.35;
      sunLight.color.setHex(0xfff5d6);
      cloudMat.color.setHex(0xf7fbff);
      mama.head.rotation.x = 0;
      mama.tail.rotation.x = 0.35;
    }
  };

  let squeakCooldown = 2.2;
  let birdChirpCooldown = 1.8;

  const update = (dt: number, nowMs: number, catPos: THREE.Vector3, audio: CatAudioEngine) => {
    const tSec = nowMs * 0.001;

    // Subtle sun halo pulse & drifting sky clouds
    sunHalo.lookAt(catPos.x, 12, catPos.z);
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      c.group.position.x = ((c.baseX + tSec * c.speed + 35) % 70) - 35;
    }

    if (badMode) {
      mama.head.rotation.y = Math.sin(tSec * 0.7) * 0.06;
      mama.head.rotation.x = 0.44;
      mama.tail.rotation.y = Math.sin(tSec * 1.1) * 0.06;
    } else {
      // Mama cat gently greets & wags tail
      mama.head.rotation.y = Math.sin(tSec * 1.4) * 0.14;
      mama.head.rotation.x = 0;
      mama.tail.rotation.y = Math.sin(tSec * 3.8) * 0.35;
    }

    // Swimming fish & expanding ripple rings inside the lake
    for (let i = 0; i < fishes.length; i++) {
      const f = fishes[i];
      f.angle += f.speed * dt;
      const nx = Math.cos(f.angle) * f.radiusX;
      const nz = Math.sin(f.angle) * f.radiusZ;
      const dx = -Math.sin(f.angle) * f.radiusX * f.speed;
      const dz = Math.cos(f.angle) * f.radiusZ * f.speed;
      f.group.position.x = nx;
      f.group.position.z = nz;
      f.group.position.y = 0.028 + Math.sin(tSec * 2.4 + f.phase) * 0.008;
      f.group.rotation.y = Math.atan2(dx, dz);
      f.tail.rotation.y = Math.sin(tSec * 11.0 + f.phase) * 0.42;
    }

    for (let i = 0; i < ripples.length; i++) {
      const rp = ripples[i];
      const prog = ((tSec * 0.55 + rp.phase) % 1 + 1) % 1;
      const s = 0.6 + prog * 2.1;
      rp.mesh.scale.set(s, s, 1);
      rp.mat.opacity = (1 - prog) * 0.42;
    }

    if (!badMode) {
      updateButterflyPool(meadowButterflies, tSec);
    }

    if (badMode) {
      return { caughtCount: 0, atPlateCount: 0 };
    }

    let caughtCount = 0;
    let atPlateCount = 0;

    for (let i = 0; i < kittens.length; i++) {
      const k = kittens[i];
      if (k.state === 'playing') {
        const target = k.waypoints[k.wpIdx];
        const dx = target.x - k.pos.x;
        const dz = target.z - k.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.45) {
          k.wpIdx = (k.wpIdx + 1) % k.waypoints.length;
        } else {
          const step = Math.min(dist, k.speed * dt);
          k.pos.x += (dx / dist) * step;
          k.pos.z += (dz / dist) * step;
          k.mesh.rotation.y = Math.atan2(dx, dz);
        }
        k.hopPhase += dt * 11.5;
        k.mesh.position.set(k.pos.x, Math.abs(Math.sin(k.hopPhase)) * 0.085, k.pos.z);
        k.tail.rotation.y = Math.sin(k.hopPhase * 1.4) * 0.42;
        k.head.rotation.x = 0;
      } else if (k.state === 'to_plate') {
        caughtCount++;
        const dx = k.seatPos.x - k.pos.x;
        const dz = k.seatPos.z - k.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.16) {
          k.pos.copy(k.seatPos);
          k.state = 'at_plate';
          k.mesh.rotation.y = Math.atan2(k.platePos.x - k.pos.x, k.platePos.z - k.pos.z);
          k.mesh.position.set(k.pos.x, 0.016, k.pos.z);
          atPlateCount++;
        } else {
          const step = Math.min(dist, 3.8 * dt);
          k.pos.x += (dx / dist) * step;
          k.pos.z += (dz / dist) * step;
          k.mesh.rotation.y = Math.atan2(dx, dz);
          k.hopPhase += dt * 15.0;
          k.mesh.position.set(k.pos.x, Math.abs(Math.sin(k.hopPhase)) * 0.09, k.pos.z);
          k.tail.rotation.y = Math.sin(k.hopPhase) * 0.45;
        }
      } else {
        caughtCount++;
        atPlateCount++;
        k.mesh.rotation.y = Math.atan2(k.platePos.x - k.pos.x, k.platePos.z - k.pos.z);
        k.mesh.position.set(k.pos.x, 0.016, k.pos.z);
        // Cute happy nibbling bob toward plate
        k.head.rotation.x = 0.22 + Math.sin(tSec * 5.2 + i) * 0.14;
        k.tail.rotation.y = Math.sin(tSec * 4.5 + i) * 0.3;
      }
    }

    squeakCooldown -= dt;
    if (squeakCooldown <= 0) {
      let anyPlayingNear = false;
      for (const k of kittens) {
        if (k.state === 'playing' && Math.hypot(catPos.x - k.pos.x, catPos.z - k.pos.z) < 8.0) {
          anyPlayingNear = true;
          break;
        }
      }
      if (anyPlayingNear) {
        audio.playKittenSqueak(0.65);
      }
      squeakCooldown = 3.2 + Math.random() * 2.2;
    }

    birdChirpCooldown -= dt;
    if (birdChirpCooldown <= 0) {
      audio.playBirdChirp();
      birdChirpCooldown = 2.4 + Math.random() * 2.4;
    }

    return { caughtCount, atPlateCount };
  };

  const resetLevelState = () => {
    setBadMode(false);
    for (let i = 0; i < kittens.length; i++) {
      const k = kittens[i];
      k.state = 'playing';
      k.wpIdx = 0;
      k.pos.copy(k.startPos);
      k.mesh.position.copy(k.startPos);
      k.head.rotation.x = 0;
    }
    squeakCooldown = 2.2;
    birdChirpCooldown = 1.8;
  };

  return {
    root,
    colliders,
    bounds: { minX: -14.8, maxX: 14.8, minZ: -14.8, maxZ: 14.8 },
    spawnPos: new THREE.Vector3(0, 0, 3.6),
    spawnYaw: 0,
    spawnPitch: -0.05,
    blanketCenter,
    kittens,
    catchKitten,
    setBadMode,
    update,
    resetLevelState,
  };
}
