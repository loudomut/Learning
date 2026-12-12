import * as THREE from 'three';
import type { CatAudioEngine } from './audio';
import { createHaystackWithPitchfork } from './barnProps';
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
import type { AABBCollider, RouteChoice } from './types';

export interface MountainKitten {
  id: string;
  mesh: THREE.Group;
  tail: THREE.Mesh;
  pos: THREE.Vector3;
  snatched: boolean;
  beingGrabbed: boolean;
  grabTimer: number;
  sideOffset: number;
  followDist: number;
}

export interface HandAmbush {
  triggerZ: number;
  side: -1 | 1; // -1 from left, +1 from right
  group: THREE.Group;
  triggered: boolean;
  animTime: number; // 0..1.4s
  targetKittenIdx: number;
}

export interface MountainWorld {
  root: THREE.Group;
  colliders: AABBCollider[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  spawnPos: THREE.Vector3;
  spawnYaw: number;
  spawnPitch: number;
  getGroundHeightAt: (x: number, z: number) => number;
  clampToPath: (pos: THREE.Vector3) => void;
  setMode: (mode: RouteChoice) => void;
  update: (
    dt: number,
    nowMs: number,
    catPos: THREE.Vector3,
    audio: CatAudioEngine,
  ) => {
    reachedMeadow: boolean;
    snatchedNow: number | null;
    kittensLeft: number;
    skyHex: number;
    fogHex: number;
    fogDensity: number;
  };
  resetLevelState: () => void;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function getMountainPathX(z: number): number {
  if (z <= 22) return 0;
  return Math.sin((z - 22) * 0.065) * 2.6;
}

export function getMountainGroundHeight(z: number): number {
  // z = 18..48: flat cleared forest (y = 0)
  // z = 48..84: climb high mountain up to y = 11.2m
  // z = 84..106: mountain cave pass (y = 11.2m)
  // z = 106..140: descend down to meadow (y = 0)
  if (z <= 48) return 0;
  if (z < 84) return smoothstep(48, 84, z) * 11.2;
  if (z <= 106) return 11.2;
  if (z < 140) return (1 - smoothstep(106, 140, z)) * 11.2;
  return 0;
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

function createLongBlackHand(retro: RetroMaterialFactory): THREE.Group {
  const g = new THREE.Group();
  const cloakMat = retro.lambert({ color: 0x100e14 });
  const skinMat = retro.lambert({ color: 0x5c6b54 });
  const clawMat = retro.basic({ color: 0x0a090b });

  const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 2.2), cloakMat);
  arm1.position.set(0, 0.35, 1.1);
  const arm2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 1.55), cloakMat);
  arm2.position.set(0, 0.3, 2.85);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.28, 6), cloakMat);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.set(0, 0.3, 3.6);

  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.28), skinMat);
  palm.position.set(0, 0.28, 3.85);

  [-0.1, -0.035, 0.035, 0.1].forEach((fx, fi) => {
    const fLen = fi === 1 || fi === 2 ? 0.44 : 0.36;
    const finger = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.046, fLen), clawMat);
    finger.position.set(fx, 0.24, 3.96 + fLen * 0.5);
    finger.rotation.x = 0.28;
    g.add(finger);
  });

  g.add(arm1, arm2, cuff, palm);
  return g;
}

function createAmanitaMushroom(
  stemMat: THREE.Material,
  capMat: THREE.Material,
  spotMat: THREE.Material,
  scale = 1.0,
): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.048, 0.22, 6), stemMat);
  stem.position.y = 0.11;

  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.018, 6), stemMat);
  ring.position.y = 0.16;

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.12, 8), capMat);
  cap.position.y = 0.24;

  const capBase = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.138, 0.025, 8), capMat);
  capBase.position.y = 0.19;

  // Classic white amanita spots on top of the red cap
  [
    { x: 0.0, y: 0.288, z: 0.035, s: 1.1 },
    { x: -0.065, y: 0.245, z: 0.04, s: 0.9 },
    { x: 0.068, y: 0.242, z: 0.035, s: 0.9 },
    { x: -0.045, y: 0.245, z: -0.06, s: 0.85 },
    { x: 0.05, y: 0.242, z: -0.055, s: 0.85 },
  ].forEach((sp) => {
    const spot = new THREE.Mesh(new THREE.BoxGeometry(0.032 * sp.s, 0.016, 0.032 * sp.s), spotMat);
    spot.position.set(sp.x, sp.y, sp.z);
    g.add(spot);
  });

  g.add(stem, ring, capBase, cap);
  return g;
}

function createLightningBoltMesh(mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const segments = [
    { x1: 0, y1: 0, x2: -2.2, y2: -7.0 },
    { x1: -2.2, y1: -7.0, x2: 1.5, y2: -13.0 },
    { x1: 1.5, y1: -13.0, x2: -1.8, y2: -21.0 },
    { x1: -1.8, y1: -21.0, x2: 1.2, y2: -28.0 },
    // Fork branch
    { x1: -2.2, y1: -7.0, x2: -5.4, y2: -14.5 },
  ];
  segments.forEach((s, i) => {
    const dx = s.x2 - s.x1;
    const dy = s.y2 - s.y1;
    const len = Math.hypot(dx, dy);
    const thick = i === 4 ? 0.16 : 0.28 - i * 0.03;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(thick, len, thick), mat);
    seg.position.set((s.x1 + s.x2) * 0.5, (s.y1 + s.y2) * 0.5, 0);
    seg.rotation.z = Math.atan2(-dx, dy);
    g.add(seg);
  });
  return g;
}

export function buildMountainLevel(
  parentScene: THREE.Scene,
  tex: ApartmentTextures,
  retro: RetroMaterialFactory,
): MountainWorld {
  const root = new THREE.Group();
  parentScene.add(root);

  const colliders: AABBCollider[] = [];
  let mode: RouteChoice = 'morning';

  // =========================================================================
  // 1. DAWN SKY DOME, RISING SUN, PINK CLOUDS & SINGING BIRDS vs STORM LIGHTNING
  // =========================================================================
  const dawnGroup = new THREE.Group();
  const dawnLight = new THREE.DirectionalLight(0xffb48a, 1.35);
  dawnLight.position.set(16, 22, 190);
  dawnGroup.add(dawnLight);

  // Vertex-colored dawn sky gradient dome (golden horizon -> rose pink -> lavender blue)
  {
    const skyGeo = new THREE.SphereGeometry(235, 24, 14);
    const posAttr = skyGeo.getAttribute('position');
    const skyColors = new Float32Array(posAttr.count * 3);
    const cHorizon = new THREE.Color(0xffa477);
    const cRose = new THREE.Color(0xf07ca2);
    const cLilac = new THREE.Color(0x9b84bf);
    const cZenith = new THREE.Color(0x557dbd);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const y = posAttr.getY(i);
      const t = THREE.MathUtils.clamp((y + 20) / 185, 0, 1);
      if (t < 0.22) {
        tmpCol.copy(cHorizon).lerp(cRose, t / 0.22);
      } else if (t < 0.52) {
        tmpCol.copy(cRose).lerp(cLilac, (t - 0.22) / 0.3);
      } else {
        tmpCol.copy(cLilac).lerp(cZenith, (t - 0.52) / 0.48);
      }
      skyColors[i * 3] = tmpCol.r;
      skyColors[i * 3 + 1] = tmpCol.g;
      skyColors[i * 3 + 2] = tmpCol.b;
    }
    skyGeo.setAttribute('color', new THREE.BufferAttribute(skyColors, 3));
    const skyDome = new THREE.Mesh(
      skyGeo,
      retro.basic({ vertexColors: true, side: THREE.BackSide, fog: false }),
    );
    skyDome.position.set(0, 4, 80);
    dawnGroup.add(skyDome);
  }

  // Rising sun low on the mountain horizon ahead
  const dawnSunCore = new THREE.Mesh(
    new THREE.IcosahedronGeometry(6.8, 1),
    retro.basic({ color: 0xffd166, fog: false }),
  );
  dawnSunCore.position.set(11, 21, 198);
  const dawnSunHalo = new THREE.Mesh(
    new THREE.CircleGeometry(13.5, 16),
    retro.basic({
      color: 0xff8593,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
  dawnSunHalo.position.set(11, 21, 198.8);
  dawnGroup.add(dawnSunCore, dawnSunHalo);

  // Rosy sunrise pink clouds across the dawn sky
  const pinkCloudMats = [
    retro.basic({ color: 0xff94b4, fog: false }),
    retro.basic({ color: 0xffb8ca, fog: false }),
    retro.basic({ color: 0xffc79e, fog: false }),
    retro.basic({ color: 0xf47fa3, fog: false }),
  ];
  const pinkClouds: { group: THREE.Group; baseX: number; speed: number }[] = [];
  [
    { x: -24, y: 21, z: 54, s: 2.0 },
    { x: 18, y: 24, z: 68, s: 2.3 },
    { x: -8, y: 28, z: 88, s: 2.5 },
    { x: 26, y: 27, z: 108, s: 2.3 },
    { x: -22, y: 26, z: 128, s: 2.6 },
    { x: 9, y: 24, z: 148, s: 2.7 },
    { x: -16, y: 21, z: 168, s: 2.8 },
    { x: 24, y: 22, z: 176, s: 2.4 },
    { x: 0, y: 31, z: 136, s: 2.5 },
    { x: -32, y: 25, z: 96, s: 2.2 },
  ].forEach((c, idx) => {
    const cg = new THREE.Group();
    const matMain = pinkCloudMats[idx % pinkCloudMats.length];
    const matTrim = pinkCloudMats[(idx + 1) % pinkCloudMats.length];
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(5.6 * c.s, 1.35 * c.s, 2.8 * c.s), matMain);
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(3.4 * c.s, 1.65 * c.s, 2.2 * c.s), matTrim);
    p2.position.set(0.7 * c.s, 0.72 * c.s, 0);
    const p3 = new THREE.Mesh(new THREE.BoxGeometry(2.8 * c.s, 1.05 * c.s, 2.0 * c.s), matMain);
    p3.position.set(-1.6 * c.s, 0.35 * c.s, 0.25);
    cg.add(p1, p2, p3);
    cg.position.set(c.x, c.y, c.z);
    dawnGroup.add(cg);
    pinkClouds.push({ group: cg, baseX: c.x, speed: 0.45 + idx * 0.08 });
  });

  // Animated morning birds gliding across the sunrise sky
  const birdMat = retro.basic({ color: 0x3b2a3e, fog: false });
  const morningBirds: {
    group: THREE.Group;
    wingL: THREE.Mesh;
    wingR: THREE.Mesh;
    cx: number;
    cy: number;
    cz: number;
    rx: number;
    rz: number;
    speed: number;
    phase: number;
  }[] = [];
  for (let i = 0; i < 6; i++) {
    const bg = new THREE.Group();
    const wingGeo = new THREE.BoxGeometry(0.38, 0.03, 0.14);
    const wingL = new THREE.Mesh(wingGeo, birdMat);
    wingL.position.x = -0.18;
    const wingR = new THREE.Mesh(wingGeo, birdMat);
    wingR.position.x = 0.18;
    const bBody = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.22), birdMat);
    bg.add(bBody, wingL, wingR);
    dawnGroup.add(bg);
    morningBirds.push({
      group: bg,
      wingL,
      wingR,
      cx: (i % 2 === 0 ? -5 : 5),
      cy: 18 + (i % 3) * 3.5,
      cz: 42 + i * 19,
      rx: 7 + (i % 3) * 3,
      rz: 8 + (i % 2) * 4,
      speed: 0.42 + i * 0.06,
      phase: i * 1.4,
    });
  }

  // Cheerful animated butterflies along the sunlit forest clearing, mountain foothills & meadow entrance
  const morningButterflies = createButterflyPool(dawnGroup, retro, [
    { x: -1.5, y: 0.72, z: 24, colorHex: 0xffe46b },
    { x: 1.8, y: 0.85, z: 31, colorHex: 0xff8dc7 },
    { x: -1.2, y: 0.78, z: 38, colorHex: 0x8ae8ff },
    { x: 1.6, y: 0.8, z: 45, colorHex: 0xffb36b },
    { x: getMountainPathX(56) - 1.4, y: getMountainGroundHeight(56) + 0.8, z: 56, colorHex: 0xffe46b },
    { x: getMountainPathX(68) + 1.5, y: getMountainGroundHeight(68) + 0.8, z: 68, colorHex: 0xff8dc7 },
    { x: getMountainPathX(78) - 1.3, y: getMountainGroundHeight(78) + 0.75, z: 78, colorHex: 0x99f0ff },
    { x: getMountainPathX(116) + 1.4, y: getMountainGroundHeight(116) + 0.8, z: 116, colorHex: 0xffe46b },
    { x: getMountainPathX(128) - 1.4, y: getMountainGroundHeight(128) + 0.8, z: 128, colorHex: 0xff8dc7 },
    { x: getMountainPathX(142) - 2.2, y: 0.78, z: 142, colorHex: 0x8ae8ff },
    { x: getMountainPathX(145) + 2.4, y: 0.88, z: 145, colorHex: 0xffe46b },
    { x: getMountainPathX(148), y: 0.82, z: 148, colorHex: 0xffb36b },
  ]);

  root.add(dawnGroup);

  // Night rain & thunderstorm group
  const rainGroup = new THREE.Group();
  const rainMat = retro.basic({ color: 0x9eb8d6, transparent: true, opacity: 0.58 });
  const rainGeo = new THREE.BoxGeometry(0.018, 0.85, 0.018);
  const rainDrops: { mesh: THREE.Mesh; ox: number; oy: number; oz: number; speed: number }[] = [];
  for (let i = 0; i < 125; i++) {
    const m = new THREE.Mesh(rainGeo, rainMat);
    m.rotation.z = 0.14;
    const ox = Math.sin(i * 19.3) * 9.0;
    const oz = Math.cos(i * 31.7) * 9.0;
    const oy = ((i * 0.37) % 6.5);
    rainGroup.add(m);
    rainDrops.push({ mesh: m, ox, oy, oz, speed: 13.5 + (i % 5) * 1.6 });
  }
  const catStormLight = new THREE.PointLight(0x849db8, 4.2, 16.0, 1.4);
  const lightningLight = new THREE.DirectionalLight(0xcfe8ff, 0);
  lightningLight.position.set(-18, 38, 120);
  rainGroup.add(catStormLight, lightningLight);

  const boltMat = retro.basic({ color: 0xeaf6ff, fog: false });
  const lightningBolts: THREE.Group[] = [
    createLightningBoltMesh(boltMat),
    createLightningBoltMesh(boltMat),
    createLightningBoltMesh(boltMat),
  ];
  lightningBolts.forEach((b) => {
    b.visible = false;
    rainGroup.add(b);
  });

  rainGroup.visible = false;
  root.add(rainGroup);

  // =========================================================================
  // 2. CONTINUOUS MOUNTAIN CANYON TERRAIN, TOWERING CLIFF CAVE & MUSHROOMS
  // =========================================================================
  const pathMat = retro.lambert({ map: tex.dirtTrail, color: 0xcab59c });
  const mountainTerrainMat = retro.lambert({ vertexColors: true });
  const caveStoneMat = retro.lambert({ vertexColors: true, side: THREE.DoubleSide });
  const logBarkMat = retro.lambert({ map: tex.barnWood, color: 0x66503b });

  // Crisp dirt path ribbon from inside barn (z = 12) all the way into the meadow entrance (z = 148)
  {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    let vertIdx = 0;
    for (let z = 12; z <= 148; z += 2.0) {
      const cx = getMountainPathX(z);
      const cy = getMountainGroundHeight(z) + 0.025;
      positions.push(cx - 2.55, cy, z);
      positions.push(cx + 2.55, cy, z);
      const v = (z - 12) * 0.35;
      uvs.push(0, v, 1, v);
      if (z > 12) {
        const a = vertIdx - 2;
        const b = vertIdx - 1;
        const c = vertIdx;
        const d = vertIdx + 1;
        indices.push(a, c, b, b, c, d);
      }
      vertIdx += 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    root.add(new THREE.Mesh(geo, pathMat));
  }

  // Continuous multi-ridge Mountain Canyon Terrain (-6..176 so zero void behind barn or past meadow!)
  {
    const xOffsets = [-46, -33, -22, -13.5, -7.2, -3.0, 3.0, 7.2, 13.5, 22, 33, 46];
    const cols = xOffsets.length;
    const zStart = -6;
    const zEnd = 176;
    const stepZ = 2.0;
    const rows = Math.round((zEnd - zStart) / stepZ) + 1;

    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];

    const cDirtGrass = new THREE.Color(0x637d44);
    const cSlopeGrass = new THREE.Color(0x4f783d);
    const cRockLow = new THREE.Color(0x6e6865);
    const cRockHigh = new THREE.Color(0x88848a);
    const cCliffSaddle = new THREE.Color(0x524f55);
    const colTmp = new THREE.Color();

    for (let r = 0; r < rows; r++) {
      const z = zStart + r * stepZ;
      const cx = getMountainPathX(z);
      const cy = getMountainGroundHeight(z);
      const mountainWeight = smoothstep(42, 68, z) * (1 - smoothstep(134, 147, z) * 0.65);
      const cavePassBoost = smoothstep(74, 84, z) * (1 - smoothstep(106, 118, z));

      for (let c = 0; c < cols; c++) {
        const xOff = xOffsets[c];
        const absX = Math.abs(xOff);
        const side = xOff < 0 ? -1 : 1;

        let y = cy - 0.02;
        if (absX <= 3.1 || (z <= 22 && absX <= 7.5) || (z >= 140 && absX <= 14.0)) {
          y = cy - 0.02;
        } else {
          // Smooth grassy foothill bank -> steep craggy mountain canyon walls
          const bankT = smoothstep(3.0, 14.0, absX);
          const ridgeT = smoothstep(7.0, 46.0, absX);
          const forestEdgeH = bankT * 3.2;
          const mountainSlopeH =
            ridgeT * (10.0 + 26.0 * ridgeT) * (0.28 + 0.72 * mountainWeight) +
            cavePassBoost * smoothstep(5.0, 16.0, absX) * 14.5;

          const crag =
            absX > 6.5
              ? (Math.sin(z * 0.13 + side * 1.4 + absX * 0.21) * 2.1 +
                  Math.cos(z * 0.27 - xOff * 0.18) * 1.45) *
                smoothstep(6.0, 22.0, absX) *
                (0.35 + 0.65 * mountainWeight)
              : 0;

          y = cy + forestEdgeH + mountainSlopeH + crag;
        }

        positions.push(cx + xOff, y, z);

        // Color blend by elevation above path & lateral distance
        const relH = Math.max(0, y - cy);
        if (absX <= 5.5) {
          colTmp.copy(cDirtGrass);
        } else if (relH < 4.5 && mountainWeight < 0.45) {
          colTmp.copy(cSlopeGrass);
        } else if (cavePassBoost > 0.35 && absX < 18) {
          colTmp.copy(cSlopeGrass).lerp(cCliffSaddle, smoothstep(1.5, 6.5, relH));
        } else {
          const rockMix = smoothstep(2.0, 8.5, relH);
          const highMix = smoothstep(11.0, 26.0, relH);
          colTmp.copy(cSlopeGrass).lerp(cRockLow, rockMix).lerp(cRockHigh, highMix);
        }

        // Subtle per-vertex organic shading jitter
        const shade = 0.92 + Math.sin(z * 0.37 + c * 1.9) * 0.08;
        colors.push(colTmp.r * shade, colTmp.g * shade, colTmp.b * shade);
      }
    }

    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        const b = a + 1;
        const d = a + cols;
        const e = d + 1;
        indices.push(a, d, b, b, d, e);
      }
    }

    const terrainGeo = new THREE.BufferGeometry();
    terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    terrainGeo.setIndex(indices);
    terrainGeo.computeVertexNormals();
    root.add(new THREE.Mesh(terrainGeo, mountainTerrainMat));
  }

  // Towering Cliff Wall Faces (up to y = 40m!) with Irregular Rock Cave Openings + Vaulted Cavern
  const buildCliffWallWithCaveOpening = (centerX: number, baseY: number, zWall: number, faceDir: -1 | 1) => {
    const segs = 12;
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];

    const cMouthRock = new THREE.Color(0x3a3840);
    const cMidCliff = new THREE.Color(0x5d585c);
    const cHighCliff = new THREE.Color(0x787379);
    const tmp = new THREE.Color();

    // 3 rings from cave opening outward -> craggy collar -> towering cliff summit (y up to 40m!)
    for (let i = 0; i <= segs; i++) {
      const t = i / segs; // 0 = right ground, 0.5 = top arch, 1 = left ground
      const ang = t * Math.PI;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const jag = Math.sin(i * 2.1 + faceDir) * 0.24 + Math.cos(i * 3.7) * 0.14;

      // Ring 0: Inside lip of irregular rocky cave arch
      const r0x = 2.68 + jag * 0.45;
      const r0y = 3.55 + jag * 0.55;
      const x0 = centerX + cosA * r0x;
      const y0 = baseY + Math.max(-0.08, sinA * r0y);
      const z0 = zWall - faceDir * 0.6;

      // Ring 1: Protruding jagged stone brow around cavern mouth
      const r1x = 4.6 + jag * 0.9;
      const r1y = 5.9 + jag * 1.1;
      const x1 = centerX + cosA * r1x;
      const y1 = baseY + (i === 0 || i === segs ? -0.4 : sinA * r1y);
      const z1 = zWall + faceDir * (1.15 + Math.sin(i * 1.7) * 0.45);

      // Ring 2: Massive towering mountain cliff face going far upward (up to y = 40m!)
      let x2 = centerX + cosA * 38.0;
      let y2 = baseY + 28.5 + Math.sin(i * 1.3 + faceDir) * 2.4;
      if (i <= 2) {
        x2 = centerX + 38.0;
        y2 = baseY + i * 9.5;
      } else if (i >= segs - 2) {
        x2 = centerX - 38.0;
        y2 = baseY + (segs - i) * 9.5;
      }
      const z2 = zWall - faceDir * (0.4 + Math.cos(i * 1.1) * 1.4);

      positions.push(x0, y0, z0, x1, y1, z1, x2, y2, z2);

      tmp.copy(cMouthRock);
      colors.push(tmp.r, tmp.g, tmp.b);
      tmp.copy(cMidCliff).multiplyScalar(0.9 + Math.sin(i * 2.3) * 0.08);
      colors.push(tmp.r, tmp.g, tmp.b);
      tmp.copy(cHighCliff).multiplyScalar(0.92 + Math.cos(i * 1.7) * 0.08);
      colors.push(tmp.r, tmp.g, tmp.b);
    }

    for (let i = 0; i < segs; i++) {
      const b0 = i * 3;
      const n0 = (i + 1) * 3;
      // Ring 0 -> Ring 1
      indices.push(b0, b0 + 1, n0, n0, b0 + 1, n0 + 1);
      // Ring 1 -> Ring 2
      indices.push(b0 + 1, b0 + 2, n0 + 1, n0 + 1, b0 + 2, n0 + 2);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    root.add(new THREE.Mesh(geo, caveStoneMat));
  };

  const caveZStart = 83.2;
  const caveZEnd = 106.8;
  buildCliffWallWithCaveOpening(getMountainPathX(caveZStart), 11.2, caveZStart, -1);
  buildCliffWallWithCaveOpening(getMountainPathX(caveZEnd), 11.2, caveZEnd, 1);

  // Natural vaulted faceted cavern interior connecting entrance (z = 83.2) to exit (z = 106.8)
  {
    const archSegs = 10;
    const zSteps = 12;
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const cWallDark = new THREE.Color(0x2f2d34);
    const cWallMid = new THREE.Color(0x413e46);
    const tmp = new THREE.Color();

    for (let zi = 0; zi <= zSteps; zi++) {
      const z = THREE.MathUtils.lerp(caveZStart - 0.6, caveZEnd + 0.6, zi / zSteps);
      const cx = getMountainPathX(z);
      for (let ai = 0; ai <= archSegs; ai++) {
        const ang = (ai / archSegs) * Math.PI;
        const jag = Math.sin(zi * 1.9 + ai * 2.3) * 0.25 + Math.cos(zi * 1.1 - ai * 1.5) * 0.16;
        const rx = 2.75 + jag * 0.45;
        const ry = 3.65 + jag * 0.5;
        const vx = cx + Math.cos(ang) * rx;
        const vy = 11.2 + Math.max(-0.08, Math.sin(ang) * ry);
        positions.push(vx, vy, z);

        const shade = 0.85 + Math.sin(zi * 2.1 + ai * 1.7) * 0.15;
        tmp.copy(ai % 2 === 0 ? cWallDark : cWallMid).multiplyScalar(shade);
        colors.push(tmp.r, tmp.g, tmp.b);
      }
    }

    const rowStride = archSegs + 1;
    for (let zi = 0; zi < zSteps; zi++) {
      for (let ai = 0; ai < archSegs; ai++) {
        const a = zi * rowStride + ai;
        const b = a + 1;
        const d = a + rowStride;
        const e = d + 1;
        indices.push(a, d, b, b, d, e);
      }
    }

    const tubeGeo = new THREE.BufferGeometry();
    tubeGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    tubeGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    tubeGeo.setIndex(indices);
    tubeGeo.computeVertexNormals();
    root.add(new THREE.Mesh(tubeGeo, caveStoneMat));
  }

  // Hanging stalactites inside & right above both jagged cavern mouths
  const stalactiteMat = retro.lambert({ color: 0x3b3840 });
  for (let sz = 83.4; sz <= 106.6; sz += 2.3) {
    const cx = getMountainPathX(sz);
    [-1.4, -0.35, 0.75, 1.65].forEach((ox, si) => {
      if ((Math.round(sz * 3 + si * 5) % 3) === 0) return;
      const len = 0.42 + ((Math.round(sz) + si) % 3) * 0.24;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.14 + (si % 2) * 0.05, len, 5), stalactiteMat);
      const archY = 11.2 + Math.sqrt(Math.max(0.2, 1 - (ox / 2.8) * (ox / 2.8))) * 3.55;
      cone.position.set(cx + ox, archY - len * 0.35, sz);
      cone.rotation.x = Math.PI;
      root.add(cone);
    });
  }

  // Subtle cool stone ambient fill at cave mouth & exit
  const caveEntranceGlow = new THREE.PointLight(0x7c8ea3, 2.3, 10.0, 1.5);
  caveEntranceGlow.position.set(getMountainPathX(83.5), 12.8, 84.0);
  const caveExitGlow = new THREE.PointLight(0xd99b82, 3.8, 12.0, 1.4);
  caveExitGlow.position.set(getMountainPathX(106.5), 12.8, 106.5);
  root.add(caveEntranceGlow, caveExitGlow);

  // Red Spotted Fly-Agaric Mushrooms (мухоморы) growing along both sides of the path!
  const mushStemMat = retro.lambert({ color: 0xf0ebe0 });
  const mushCapMat = retro.lambert({ color: 0xdc2222 });
  const mushSpotMat = retro.lambert({ color: 0xffffff });
  for (let mz = 22; mz <= 138; mz += 3.6) {
    if (mz >= 81.5 && mz <= 108.5) continue; // keep out of dark rock cave
    const cx = getMountainPathX(mz);
    const cy = getMountainGroundHeight(mz);
    [-1, 1].forEach((side, si) => {
      if ((Math.round(mz) + si) % 3 === 0) return;
      const mx = cx + side * (2.65 + ((Math.round(mz * 7 + si * 3) % 10) * 0.11));
      const mScale = 0.85 + ((Math.round(mz) + si) % 3) * 0.22;
      const mush = createAmanitaMushroom(mushStemMat, mushCapMat, mushSpotMat, mScale);
      mush.position.set(mx, cy + 0.03, mz + (si === 0 ? 0.35 : -0.35));
      mush.rotation.y = mz * 0.9 + si;
      root.add(mush);

      // Small companion mushroom beside the main one
      if ((Math.round(mz) + si) % 2 === 0) {
        const baby = createAmanitaMushroom(mushStemMat, mushCapMat, mushSpotMat, mScale * 0.58);
        baby.position.set(mx + side * 0.22, cy + 0.03, mz + (si === 0 ? 0.52 : -0.18));
        baby.rotation.y = mz * 1.4;
        root.add(baby);
      }
    });
  }

  // =========================================================================
  // 2B. THE BARN BEHIND SPAWN (z = 12..20) + FOREST BEHIND IT + MEADOW TREES
  // =========================================================================
  {
    const barnGroup = new THREE.Group();
    const barnWoodMat = retro.lambert({ map: tex.barnWood, color: 0xcabca8 });
    const darkWoodMat = retro.lambert({ color: 0x312419 });
    const roofMat = retro.lambert({ color: 0x2e2724 });
    const hayMat = retro.lambert({ color: 0x856f39 });
    const doorPanelMat = retro.lambert({ map: tex.barnWood, color: 0x998874 });

    const barnFloor = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 8.2, 4, 4), barnWoodMat);
    barnFloor.rotation.x = -Math.PI / 2;
    barnFloor.position.set(0, 0.032, 16.0);
    barnGroup.add(barnFloor);

    const addBarnBox = (x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      barnGroup.add(m);
    };

    // Front wall (z = 12.05) + Side walls
    addBarnBox(0, 1.75, 12.05, 8.4, 3.5, 0.24, barnWoodMat);
    addBarnBox(-4.2, 1.75, 16.0, 0.24, 3.5, 8.2, barnWoodMat);
    addBarnBox(4.2, 1.75, 16.0, 0.24, 3.5, 8.2, barnWoodMat);

    // Back wall facing +Z with OPEN double doors at z = 19.95
    addBarnBox(-2.9, 1.75, 19.95, 2.8, 3.5, 0.24, barnWoodMat);
    addBarnBox(2.9, 1.75, 19.95, 2.8, 3.5, 0.24, barnWoodMat);
    addBarnBox(0, 2.95, 19.95, 3.2, 1.1, 0.24, barnWoodMat);

    const doorL = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 0.14), doorPanelMat);
    doorL.position.set(-1.55, 1.2, 20.65);
    doorL.rotation.y = -1.42;
    const doorR = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 0.14), doorPanelMat);
    doorR.position.set(1.55, 1.2, 20.65);
    doorR.rotation.y = 1.42;
    barnGroup.add(doorL, doorR);

    // Pitched barn roof + beams + warm bulb
    const roofL = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.16, 8.6), roofMat);
    roofL.position.set(-2.15, 4.15, 16.0);
    roofL.rotation.z = 0.34;
    const roofR = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.16, 8.6), roofMat);
    roofR.position.set(2.15, 4.15, 16.0);
    roofR.rotation.z = -0.34;
    barnGroup.add(roofL, roofR);

    for (const bz of [14.0, 17.8]) {
      addBarnBox(0, 3.2, bz, 8.2, 0.18, 0.2, darkWoodMat);
    }

    const hs1 = createHaystackWithPitchfork(retro, hayMat, darkWoodMat, 1.04);
    hs1.position.set(-2.85, 0, 18.25);
    hs1.rotation.y = Math.PI - 0.55;
    const hs2 = createHaystackWithPitchfork(retro, hayMat, darkWoodMat, 0.94);
    hs2.position.set(3.0, 0, 18.4);
    hs2.rotation.y = -Math.PI + 0.65;
    barnGroup.add(hs1, hs2);

    const bulb = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.16, 0.14),
      retro.basic({ color: 0xffe49e }),
    );
    bulb.position.set(0.5, 2.9, 17.2);
    const bLight = new THREE.PointLight(0xffe09c, 4.0, 12.0, 1.5);
    bLight.position.set(0.5, 2.75, 17.2);
    barnGroup.add(bulb, bLight);

    root.add(barnGroup);

    // Standing forest trees behind & alongside the barn (z = -2..16) so turning around shows a real forest!
    for (let bz = -2; bz <= 16; bz += 3.0) {
      for (let bx = -20; bx <= 20; bx += 3.6) {
        if (Math.abs(bx) < 5.6 && bz >= 10) continue;
        if (Math.abs(bx) < 3.6 && bz >= 4) continue;
        const jx = Math.sin(bx * 1.7 + bz) * 0.65;
        const jz = Math.cos(bz * 1.4 - bx) * 0.65;
        const t = createCrossedTree2D(tex.pineTree2D, retro, 3.8, 5.1, 0x9bb88e);
        t.position.set(bx + jx, 0.1, bz + jz);
        t.rotation.y = (bx * 0.5 + bz * 0.3) % Math.PI;
        root.add(t);
      }
    }
  }

  // Cleared forest section (z = 21..47): standing pines on sides + uprooted fallen logs clearing the road
  for (let tz = 21; tz <= 47; tz += 2.6) {
    const cx = getMountainPathX(tz);
    [-1, 1].forEach((side, si) => {
      const distOut = 4.3 + ((tz * 3 + si * 5) % 4) * 1.5;
      const tree = createCrossedTree2D(tex.pineTree2D, retro, 3.6, 4.9, 0x9bb88e);
      tree.position.set(cx + side * distOut, 0.22, tz);
      tree.rotation.y = (tz * 0.5 + si) % Math.PI;
      root.add(tree);
    });
  }
  [
    { x: -3.9, z: 26, ry: 0.45 },
    { x: 3.8, z: 32, ry: -0.55 },
    { x: -3.7, z: 39, ry: 0.38 },
    { x: 3.9, z: 44, ry: -0.42 },
  ].forEach((ft) => {
    const log = new THREE.Group();
    log.position.set(ft.x, 0, ft.z);
    log.rotation.y = ft.ry;
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 3.8), logBarkMat);
    trunk.position.y = 0.23;
    const rootBall = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.7), logBarkMat);
    rootBall.position.set(0, 0.42, -1.9);
    log.add(trunk, rootBall);
    root.add(log);
  });

  // Lush meadow glade & framing forest trees at the bottom of the mountain descent (z = 136..172)
  const meadowCenterX = getMountainPathX(146);
  const endMeadowPatch = new THREE.Mesh(
    new THREE.CircleGeometry(18.0, 18),
    retro.lambert({ color: 0x6ba649 }),
  );
  endMeadowPatch.rotation.x = -Math.PI / 2;
  endMeadowPatch.position.set(meadowCenterX, 0.02, 152);
  root.add(endMeadowPatch);

  // Wooden meadow entrance gate posts along z = 140
  const gateWoodMat = retro.lambert({ color: 0x8f6236 });
  [-3.8, 3.8].forEach((gx) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.1, 0.2), gateWoodMat);
    post.position.set(getMountainPathX(140) + gx, 0.55, 140.5);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.09), gateWoodMat);
    rail.position.set(getMountainPathX(140) + gx + (gx < 0 ? -1.2 : 1.2), 0.75, 140.5);
    root.add(post, rail);
  });

  // Ring of cheerful pine trees around the meadow destination so there's zero abrupt map edge!
  for (let mz = 136; mz <= 172; mz += 3.2) {
    for (let mx = -22; mx <= 22; mx += 3.4) {
      const dx = mx - meadowCenterX;
      const dz = mz - 148;
      if (Math.hypot(dx, dz) < 7.8 && mz < 156) continue; // Keep central meadow vista clear
      if (Math.abs(mx - getMountainPathX(mz)) < 4.5 && mz < 145) continue; // Keep descent path open
      const jx = Math.sin(mx * 1.5 + mz) * 0.65;
      const jz = Math.cos(mz * 1.2 - mx) * 0.65;
      const tree = createCrossedTree2D(tex.pineTree2D, retro, 3.8, 5.1 + ((mx + mz) % 2) * 0.6, 0xc3f09c);
      tree.position.set(mx + jx, 0.08, mz + jz);
      tree.rotation.y = (mx * 0.6 + mz * 0.4) % Math.PI;
      root.add(tree);
    }
  }

  // Instanced Alpine Wildflowers, Grass Tufts & Trail Pebbles along the entire mountain road
  {
    const mtFlowers: FlowerPlacement[] = [];
    const mtTufts: { x: number; y: number; z: number; scale?: number; colorHex?: number }[] = [];
    const mtPebbles: { x: number; y: number; z: number; scale?: number; colorHex?: number }[] = [];
    const alpineColors = [0xfff275, 0xffffff, 0xff8fb1, 0x99d9ff, 0xffad66];

    for (let i = 0; i < 110; i++) {
      const fz = 21.5 + (i / 110) * 134.0;
      if (fz >= 81.5 && fz <= 108.5) continue; // Skip inside dark rock cave
      const side = i % 2 === 0 ? -1 : 1;
      const cx = getMountainPathX(fz);
      const cy = getMountainGroundHeight(fz);
      const spread = fz >= 140 ? 2.4 + (i % 6) * 1.1 : 2.3 + ((i * 5) % 4) * 0.35;
      const fx = cx + side * spread;

      mtFlowers.push({
        x: fx,
        y: cy + 0.02,
        z: fz,
        colorHex: alpineColors[i % alpineColors.length],
        scale: 1.0 + (i % 3) * 0.18,
      });
      mtTufts.push({
        x: fx + side * 0.32,
        y: cy + 0.02,
        z: fz + 0.28,
        scale: 1.1 + (i % 3) * 0.25,
        colorHex: 0x4f7d3a,
      });
      if (i % 2 === 0) {
        mtPebbles.push({
          x: cx + side * (1.85 + (i % 3) * 0.25),
          y: cy + 0.02,
          z: fz - 0.15,
          scale: 0.72 + (i % 2) * 0.28,
        });
      }
    }

    addInstancedWildflowers(root, retro, mtFlowers);
    addInstancedGrassTufts(root, retro, mtTufts, 0x4f7d3a);
    addInstancedPebbles(root, retro, mtPebbles);
  }

  // =========================================================================
  // 3. THREE KITTENS FOLLOWING BEHIND BARSIK + 3 BLACK HAND AMBUSHES (NIGHT MODE)
  // =========================================================================
  const kittens: MountainKitten[] = [];
  const kittenSpecs = [
    { id: 'mt_kitten_1', color: 0xd8cfc2, sideOffset: -0.45, followDist: 1.25 },
    { id: 'mt_kitten_2', color: 0xa86e42, sideOffset: 0.45, followDist: 1.65 },
    { id: 'mt_kitten_3', color: 0x2b2928, sideOffset: 0.0, followDist: 2.1 },
  ];

  kittenSpecs.forEach((ks) => {
    const k = new THREE.Group();
    const fur = retro.lambert({ color: ks.color });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.22), fur);
    body.position.y = 0.09;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.12, 0.13), fur);
    head.position.set(0, 0.17, 0.1);
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.05, 4), fur);
    earL.position.set(-0.045, 0.25, 0.1);
    const earR = earL.clone();
    earR.position.x = 0.045;
    const eyeMat = retro.basic({ color: 0x8effb8 });
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, 0.01), eyeMat);
    eyeL.position.set(-0.03, 0.18, 0.166);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.03;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.11), fur);
    tail.position.set(0, 0.12, -0.13);
    tail.rotation.x = 0.48;

    const legGeo = new THREE.BoxGeometry(0.04, 0.06, 0.04);
    const l1 = new THREE.Mesh(legGeo, fur);
    l1.position.set(-0.05, 0.03, 0.075);
    const l2 = l1.clone();
    l2.position.x = 0.05;
    const l3 = l1.clone();
    l3.position.z = -0.075;
    const l4 = l2.clone();
    l4.position.z = -0.075;

    k.add(body, head, earL, earR, eyeL, eyeR, tail, l1, l2, l3, l4);
    root.add(k);

    kittens.push({
      id: ks.id,
      mesh: k,
      tail,
      pos: new THREE.Vector3(ks.sideOffset, 0, 19.3 - ks.followDist * 0.45),
      snatched: false,
      beingGrabbed: false,
      grabTimer: 0,
      sideOffset: ks.sideOffset,
      followDist: ks.followDist,
    });
  });

  // 3 Long Black Hand Ambushes (active only in 'night_rain' mode)
  const ambushes: HandAmbush[] = [
    { triggerZ: 36.0, side: -1, group: createLongBlackHand(retro), triggered: false, animTime: 0, targetKittenIdx: 0 },
    { triggerZ: 68.0, side: 1, group: createLongBlackHand(retro), triggered: false, animTime: 0, targetKittenIdx: 1 },
    { triggerZ: 98.0, side: -1, group: createLongBlackHand(retro), triggered: false, animTime: 0, targetKittenIdx: 2 },
  ];
  ambushes.forEach((a) => {
    a.group.visible = false;
    root.add(a.group);
  });

  let birdChirpCooldown = 1.8;
  let lightningCooldown = 2.6;
  let lightningFlashTimer = 0;
  let activeBoltIdx = 0;

  const setMode = (nextMode: RouteChoice) => {
    mode = nextMode;
    dawnGroup.visible = mode === 'morning';
    rainGroup.visible = mode === 'night_rain';
    caveExitGlow.intensity = mode === 'morning' ? 4.2 : 1.0;
    lightningLight.intensity = 0;
    lightningFlashTimer = 0;
    for (const b of lightningBolts) b.visible = false;
  };

  const getGroundHeightAt = (_x: number, z: number) => getMountainGroundHeight(z);

  const clampToPath = (pos: THREE.Vector3) => {
    pos.z = THREE.MathUtils.clamp(pos.z, 19.1, 143.0);
    const cx = getMountainPathX(pos.z);
    const maxHalfW = pos.z >= 137 ? 4.2 : pos.z <= 20.4 ? 1.45 : 2.1;
    pos.x = THREE.MathUtils.clamp(pos.x, cx - maxHalfW, cx + maxHalfW);
  };

  // Smooth breadcrumb history for following kittens
  const trailHistory: THREE.Vector3[] = [];
  let squeakCooldown = 3.5;

  const resetLevelState = () => {
    trailHistory.length = 0;
    for (let i = 0; i < kittens.length; i++) {
      const k = kittens[i];
      k.snatched = false;
      k.beingGrabbed = false;
      k.grabTimer = 0;
      k.pos.set(k.sideOffset, 0, 19.3 - k.followDist * 0.45);
      k.mesh.position.copy(k.pos);
      k.mesh.rotation.set(0, 0, 0);
      k.mesh.visible = true;
    }
    for (const a of ambushes) {
      a.triggered = false;
      a.animTime = 0;
      a.group.visible = false;
    }
    squeakCooldown = 3.5;
    birdChirpCooldown = 1.6;
    lightningCooldown = 2.4;
    lightningFlashTimer = 0;
    lightningLight.intensity = 0;
    for (const b of lightningBolts) b.visible = false;
  };

  resetLevelState();

  const update = (dt: number, nowMs: number, catPos: THREE.Vector3, audio: CatAudioEngine) => {
    const tSec = nowMs * 0.001;
    const inCave = catPos.z >= 83 && catPos.z <= 107;

    // Update sunrise sky/clouds/birds/butterflies OR thunderstorm rain/lightning
    if (mode === 'morning') {
      dawnSunHalo.lookAt(catPos.x, 18, catPos.z);
      updateButterflyPool(morningButterflies, tSec);
      for (let i = 0; i < pinkClouds.length; i++) {
        const c = pinkClouds[i];
        c.group.position.x = ((c.baseX + tSec * c.speed + 48) % 96) - 48;
      }
      for (let i = 0; i < morningBirds.length; i++) {
        const b = morningBirds[i];
        const a = tSec * b.speed + b.phase;
        const bx = b.cx + Math.cos(a) * b.rx;
        const bz = b.cz + Math.sin(a) * b.rz;
        const dx = -Math.sin(a) * b.rx * b.speed;
        const dz = Math.cos(a) * b.rz * b.speed;
        b.group.position.set(bx, b.cy + Math.sin(a * 2.0) * 1.2, bz);
        b.group.rotation.y = Math.atan2(dx, dz);
        const flap = Math.sin(tSec * 9.5 + b.phase) * 0.55;
        b.wingL.rotation.z = flap;
        b.wingR.rotation.z = -flap;
      }
      if (!inCave) {
        birdChirpCooldown -= dt;
        if (birdChirpCooldown <= 0) {
          audio.playBirdChirp();
          birdChirpCooldown = 2.0 + Math.random() * 1.9;
        }
      }
    } else {
      catStormLight.position.set(catPos.x, catPos.y + 2.4, catPos.z);
      for (let i = 0; i < rainDrops.length; i++) {
        const rd = rainDrops[i];
        rd.oy -= rd.speed * dt;
        if (rd.oy < 0) rd.oy += 6.5;
        rd.mesh.position.set(catPos.x + rd.ox, catPos.y + rd.oy, catPos.z + rd.oz);
      }

      if (!inCave && catPos.z < 126) {
        lightningCooldown -= dt;
        if (lightningCooldown <= 0) {
          lightningFlashTimer = 0.44;
          activeBoltIdx = (activeBoltIdx + 1) % lightningBolts.length;
          const bolt = lightningBolts[activeBoltIdx];
          bolt.position.set(
            getMountainPathX(catPos.z + 45) + (activeBoltIdx - 1) * 18,
            42,
            catPos.z + 48 + activeBoltIdx * 10,
          );
          bolt.rotation.z = (activeBoltIdx - 1) * 0.14;
          audio.playThunder();
          lightningCooldown = 3.6 + Math.random() * 3.0;
        }
      }

      if (lightningFlashTimer > 0) {
        lightningFlashTimer = Math.max(0, lightningFlashTimer - dt);
        const p = lightningFlashTimer / 0.44;
        // Double-flicker storm lightning envelope
        const flashAmp = (p > 0.72 || (p > 0.34 && p < 0.54)) ? 1.0 : 0.25;
        lightningLight.intensity = flashAmp * 5.2;
        for (let i = 0; i < lightningBolts.length; i++) {
          lightningBolts[i].visible = i === activeBoltIdx && flashAmp > 0.6 && !inCave;
        }
      } else {
        lightningLight.intensity = 0;
        for (const b of lightningBolts) b.visible = false;
      }
    }

    // Record breadcrumb whenever cat moves >= 0.25m
    const lastHist = trailHistory[trailHistory.length - 1];
    if (!lastHist || lastHist.distanceToSquared(catPos) >= 0.0625) {
      trailHistory.push(catPos.clone());
      if (trailHistory.length > 90) trailHistory.shift();
    }

    // Update following kittens
    let kittensLeft = 0;
    for (let i = 0; i < kittens.length; i++) {
      const k = kittens[i];
      if (k.snatched) continue;

      if (k.beingGrabbed) {
        k.grabTimer += dt;
        const ambush = ambushes.find((a) => a.targetKittenIdx === i);
        const sideDir = ambush ? ambush.side : -1;
        k.pos.x += sideDir * 6.5 * dt;
        k.pos.y += 1.4 * dt;
        k.mesh.position.copy(k.pos);
        k.mesh.rotation.z += dt * 10;
        if (k.grabTimer >= 0.55) {
          k.snatched = true;
          k.mesh.visible = false;
        }
        continue;
      }

      kittensLeft++;
      const histIdx = Math.max(0, trailHistory.length - 1 - Math.round(k.followDist * 3.5));
      const anchor = trailHistory[histIdx] || catPos;
      const tx = anchor.x + k.sideOffset;
      const tz = Math.min(anchor.z - 0.35, catPos.z - k.followDist * 0.45);
      const dx = tx - k.pos.x;
      const dz = tz - k.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.12) {
        const moveStep = Math.min(dist, 6.0 * dt);
        k.pos.x += (dx / dist) * moveStep;
        k.pos.z += (dz / dist) * moveStep;
        k.mesh.rotation.y = Math.atan2(dx, dz);
      }
      k.pos.y = getMountainGroundHeight(k.pos.z);
      const hop = dist > 0.25 ? Math.abs(Math.sin(tSec * 14.0 + i * 1.8)) * 0.07 : 0;
      k.mesh.position.set(k.pos.x, k.pos.y + hop, k.pos.z);
      // Explicitly keep kittens upright so they never appear tilted on their sides
      k.mesh.rotation.x = 0;
      k.mesh.rotation.z = 0;
      k.tail.rotation.y = Math.sin(tSec * 7.5 + i) * 0.4;
    }

    // Trigger & animate Long Black Hand Ambushes in night_rain mode
    let snatchedNow: number | null = null;
    if (mode === 'night_rain') {
      for (let i = 0; i < ambushes.length; i++) {
        const a = ambushes[i];
        const targetK = kittens[a.targetKittenIdx];
        if (!a.triggered && catPos.z >= a.triggerZ && targetK && !targetK.snatched && !targetK.beingGrabbed) {
          a.triggered = true;
          a.animTime = 0.001;
          a.group.visible = true;
          targetK.beingGrabbed = true;
          targetK.grabTimer = 0;
          snatchedNow = i;
          audio.playHandSnatch();
          audio.playKittenSqueak(1.3);
        }

        if (a.triggered && a.animTime > 0 && a.animTime < 1.2) {
          a.animTime += dt;
          const tk = kittens[a.targetKittenIdx];
          const shoulderX = getMountainPathX(tk.pos.z) + a.side * 4.5;
          const shoulderY = getMountainGroundHeight(tk.pos.z) + 0.15;
          a.group.position.set(shoulderX, shoulderY, tk.pos.z);
          const reachFactor = a.animTime < 0.35 ? a.animTime / 0.35 : Math.max(0, 1 - (a.animTime - 0.35) / 0.7);
          a.group.rotation.y = a.side === -1 ? Math.PI / 2 : -Math.PI / 2;
          a.group.scale.z = 0.45 + reachFactor * 0.95;
          if (a.animTime >= 1.15) {
            a.group.visible = false;
          }
        }
      }
    }

    if (mode === 'morning') {
      squeakCooldown -= dt;
      if (squeakCooldown <= 0 && kittensLeft > 0) {
        audio.playKittenSqueak(0.42);
        squeakCooldown = 5.5 + Math.random() * 3.0;
      }
    }

    // Dynamic sky & fog colors (vivid dawn sunrise vs stormy night with lightning flashes)
    let skyHex = 0xd98aa4;
    let fogHex = 0xe89fb2;
    let fogDensity = 0.008;
    if (mode === 'night_rain') {
      const flashBright = !inCave && lightningLight.intensity > 2.2;
      if (flashBright) {
        skyHex = 0x5c769a;
        fogHex = 0x6b85a8;
        fogDensity = 0.026;
      } else if (catPos.z < 118) {
        skyHex = 0x0b1017;
        fogHex = 0x0d131c;
        fogDensity = inCave ? 0.068 : 0.042;
      } else {
        skyHex = 0x5c6d7d;
        fogHex = 0x67798a;
        fogDensity = 0.022;
      }
    } else if (inCave) {
      skyHex = 0x16171c;
      fogHex = 0x181920;
      fogDensity = 0.075;
    }

    const reachedMeadow = catPos.z >= 140.5;
    return { reachedMeadow, snatchedNow, kittensLeft, skyHex, fogHex, fogDensity };
  };

  return {
    root,
    colliders,
    bounds: { minX: -12.0, maxX: 12.0, minZ: 19.1, maxZ: 143.5 },
    spawnPos: new THREE.Vector3(0, 0, 20.4),
    spawnYaw: Math.PI,
    spawnPitch: 0.02,
    getGroundHeightAt,
    clampToPath,
    setMode,
    update,
    resetLevelState,
  };
}
