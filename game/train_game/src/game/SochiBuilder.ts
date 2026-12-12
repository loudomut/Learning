import * as THREE from 'three';
import { GameModelCatalog, TrafficCarModelKey } from './GameModelAssets';
import {
  animateHumanoid,
  CharacterAnimMode,
  createCharacterGeometryLibrary,
  createHumanoid,
  HumanoidRig,
} from './CharacterBuilder';
import {
  createRoofShingleBumpTexture,
  createRoofShingleTexture,
  createStylizedSpeechBubbleTexture,
  createTreeBarkBumpTexture,
  createTreeBarkTexture,
  createUmbrellaFabricTexture,
} from './ProceduralTextures';
import { createHotAirBalloonMesh } from './StylizedVisuals';
import { InteractiveTarget, Language } from './types';

export interface SochiDoorSpec {
  floor: 1 | 2;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  label: string;
}

export interface SochiZombieShotResult {
  hit: boolean;
  headshot: boolean;
  killed: boolean;
  hitPos?: THREE.Vector3;
}

export interface SochiRig {
  group: THREE.Group;
  clickables: THREE.Object3D[];
  loungerPositions: { x: number; z: number }[];
  doorSpecs: SochiDoorSpec[];
  collectibleCount: number;
  collectibleKinds: ('shell' | 'starfish')[];
  waterMaterials: THREE.MeshStandardMaterial[];
  setDoorOpen: (index: number, open: boolean) => void;
  setShellVisible: (index: number, visible: boolean) => void;
  setLanguage: (lang: Language) => void;
  setZombieInvasion: (enabled: boolean) => void;
  shootZombie: (ray: THREE.Ray, oneShotKill: boolean) => SochiZombieShotResult;
  triggerCocktailServe: (colorHex?: number) => void;
  update: (dt: number, elapsedSec: number, nightFactor: number, camX?: number, camZ?: number) => void;
  dispose: () => void;
}

function createBeachSandTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const ground = ctx.createLinearGradient(0, 0, 512, 512);
  ground.addColorStop(0, '#ead7b0');
  ground.addColorStop(0.48, '#e3cda1');
  ground.addColorStop(1, '#efddb8');
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, 512, 512);

  // Broad damp/dry color drift gives the beach scale; smaller grains stay quiet
  // so the sand does not read as a repeated field of bright pixels.
  for (let i = 0; i < 30; i++) {
    const px = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) * 512;
    const py = Math.abs((Math.sin(i * 78.233) * 24634.6345) % 1) * 512;
    const r = 26 + (i % 7) * 11;
    const patch = ctx.createRadialGradient(px, py, 0, px, py, r);
    patch.addColorStop(0, i % 2 === 0 ? 'rgba(183,154,111,0.11)' : 'rgba(255,244,220,0.13)');
    patch.addColorStop(1, 'rgba(220,200,166,0)');
    ctx.fillStyle = patch;
    ctx.fillRect(px - r, py - r, r * 2, r * 2);
  }
  for (let i = 0; i < 2800; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 24634.6345) % 1;
    const px = Math.abs(x) * 512;
    const py = Math.abs(y) * 512;
    const shade = i % 11 === 0 ? '#bda77f' : i % 5 === 0 ? '#d2bd94' : i % 3 === 0 ? '#f4e6c9' : '#e1cca2';
    ctx.globalAlpha = 0.12 + (i % 5) * 0.035;
    ctx.fillStyle = shade;
    ctx.fillRect(px, py, (i % 3) + 1, (i % 2) + 1);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createBeachSandBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3600; i++) {
    const px = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) * 512;
    const py = Math.abs((Math.sin(i * 78.233) * 24634.6345) % 1) * 512;
    const v = 112 + (i % 40);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(px, py, 1.5, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createPromenadeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#9c9285';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 64) {
      const off = (y / 32) % 2 === 0 ? 0 : 32;
      const px = (x + off) % 256;
      const warmAccent = (x + y) % 192 === 0;
      ctx.fillStyle = warmAccent ? '#dec7b0' : (x + y) % 128 === 0 ? '#d5cdc0' : '#e6dfd4';
      ctx.fillRect(px + 2, y + 2, 60, 28);
      ctx.fillStyle = 'rgba(255, 252, 245, 0.32)';
      ctx.fillRect(px + 2, y + 2, 60, 2);
      ctx.fillRect(px + 2, y + 2, 2, 28);
      ctx.fillStyle = 'rgba(85, 76, 66, 0.35)';
      ctx.fillRect(px + 2, y + 28, 60, 2);
      ctx.fillRect(px + 60, y + 2, 2, 28);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createPromenadeBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#383838';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 64) {
      const off = (y / 32) % 2 === 0 ? 0 : 32;
      const px = (x + off) % 256;
      ctx.fillStyle = '#c8c8c8';
      ctx.fillRect(px + 2, y + 2, 60, 28);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createHotelTileTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#cfc5b6';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      ctx.fillStyle = ((x + y) / 64) % 2 === 0 ? '#f6f1e9' : '#eae2d6';
      ctx.fillRect(x + 2, y + 2, 60, 60);
      ctx.strokeStyle = 'rgba(182, 168, 148, 0.28)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 18 + ((x >> 4) % 12));
      ctx.quadraticCurveTo(x + 32, y + 36, x + 54, y + 24);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.fillRect(x + 2, y + 2, 60, 2);
      ctx.fillRect(x + 2, y + 2, 2, 60);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createHotelTileBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#404040';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#d4d4d4';
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      ctx.fillRect(x + 2, y + 2, 60, 60);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 6);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  borderHex: string,
  titleHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = titleHex;
  ctx.font = 'bold 36px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 58);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 21px sans-serif';
  ctx.fillText(subtitle, 256, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDoorPlaqueTexture(roomNum: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 120, 56);
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(roomNum, 64, 44);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVolleyballNetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 128);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(0, 0, 256, 14);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 118, 256, 8);
  ctx.strokeStyle = 'rgba(248,250,252,0.88)';
  ctx.lineWidth = 3;
  for (let x = 0; x <= 256; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 14);
    ctx.lineTo(x, 120);
    ctx.stroke();
  }
  for (let y = 14; y <= 120; y += 15) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function mergeSimpleGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIdx = 0;
  const prepared = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  for (const g of prepared) {
    const pos = g.getAttribute('position');
    totalVerts += pos.count;
    totalIdx += pos.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  let vOffset = 0;
  for (const g of prepared) {
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const pos = g.getAttribute('position');
    const norm = g.getAttribute('normal');
    const uv = g.getAttribute('uv');
    for (let i = 0; i < pos.count; i++) {
      const dst3 = (vOffset + i) * 3;
      const dst2 = (vOffset + i) * 2;
      positions[dst3] = pos.getX(i);
      positions[dst3 + 1] = pos.getY(i);
      positions[dst3 + 2] = pos.getZ(i);
      normals[dst3] = norm.getX(i);
      normals[dst3 + 1] = norm.getY(i);
      normals[dst3 + 2] = norm.getZ(i);
      uvs[dst2] = uv ? uv.getX(i) : 0;
      uvs[dst2 + 1] = uv ? uv.getY(i) : 0;
    }
    vOffset += pos.count;
  }
  for (let i = 0; i < prepared.length; i++) {
    if (prepared[i] !== geos[i]) prepared[i].dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  void totalIdx;
  return merged;
}

export function buildSochiResort(
  scene: THREE.Scene,
  maxAnisotropy: number,
  characterModels?: GameModelCatalog,
): SochiRig {
  const group = new THREE.Group();
  group.visible = false;
  const clickables: THREE.Object3D[] = [];
  const disposables: { dispose: () => void }[] = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const charLib = createCharacterGeometryLibrary(track, characterModels);

  // =========================================================================
  // 1. ANIMATED 3D SEA WATER + CONTOURED SANDY BEACH + COASTAL HIGHWAY
  // =========================================================================
  const seaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0369a1,
      emissiveIntensity: 0.08,
      roughness: 0.16,
      metalness: 0.14,
      transparent: true,
      opacity: 1.0,
    }),
  );
  // High-subdivision coastal sea plane driven cleanly by stylized-sea-v2 shader
  const seaPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(260, 170, 96, 64)), seaMat);
  seaPlane.rotation.x = -Math.PI / 2;
  seaPlane.position.set(0, -0.06, -83.8);
  seaPlane.userData.isGroundSurface = true;
  group.add(seaPlane);

  const sandTex = track(createBeachSandTexture(maxAnisotropy));
  const sandBump = track(createBeachSandBumpTexture(maxAnisotropy));
  const sandMat = track(
    new THREE.MeshStandardMaterial({
      map: sandTex,
      bumpMap: sandBump,
      bumpScale: 0.028,
      roughness: 0.9,
      metalness: 0.0,
    }),
  );
  // Subdivided sculpted beach sand terrain: dips smoothly under surf at z < 1.3, gentle wind dunes on flanks
  const beachGeo = track(new THREE.PlaneGeometry(210, 68, 84, 32));
  const bPos = beachGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const lx = bPos.getX(i);
    const ly = bPos.getY(i);
    const wz = 33.5 - ly; // world z after -PI/2 X rotation
    let h = 0;
    if (wz < 1.35) {
      const t = THREE.MathUtils.clamp((1.35 - wz) / 3.8, 0, 1);
      h = -0.32 * t;
    } else if (wz > 1.35 && wz < 12.0 && Math.abs(lx) > 22) {
      h = Math.sin(lx * 0.28 + wz * 0.4) * 0.08 + Math.cos(lx * 0.14 - wz * 0.25) * 0.06;
    } else if (wz >= 1.35 && wz < 11.8) {
      h = Math.sin(lx * 0.45 + wz * 0.8) * 0.025;
    }
    bPos.setZ(i, h);
  }
  beachGeo.computeVertexNormals();
  const beachMesh = new THREE.Mesh(beachGeo, sandMat);
  beachMesh.rotation.x = -Math.PI / 2;
  beachMesh.position.set(0, 0, 33.5);
  beachMesh.userData.isGroundSurface = true;
  group.add(beachMesh);

  // Subtle shoreline footprints & pebble clusters
  const pebbleMat = track(new THREE.MeshStandardMaterial({ color: 0xa89984, roughness: 0.85 }));
  const pebbleGeo = track(new THREE.SphereGeometry(0.065, 7, 6));
  pebbleGeo.scale(1.3, 0.55, 1.0);
  const pebbleInst = new THREE.InstancedMesh(pebbleGeo, pebbleMat, 36);
  const pDummy = new THREE.Object3D();
  for (let i = 0; i < 36; i++) {
    pDummy.position.set(-22 + ((i * 3.7) % 44), 0.01, 0.7 + ((i * 1.9) % 2.4));
    pDummy.rotation.set(0, i * 0.8, 0);
    pDummy.scale.setScalar(0.65 + (i % 4) * 0.28);
    pDummy.updateMatrix();
    pebbleInst.setMatrixAt(i, pDummy.matrix);
  }
  pebbleInst.instanceMatrix.needsUpdate = true;
  group.add(pebbleInst);

  // Coastal Resort Highway running East-West behind hotel (z = 36.4)
  const roadMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 }));
  const coastalRoad = new THREE.Mesh(track(new THREE.PlaneGeometry(210, 6.2)), roadMat);
  coastalRoad.rotation.x = -Math.PI / 2;
  coastalRoad.position.set(0, 0.02, 36.4);
  coastalRoad.userData.isGroundSurface = true;
  group.add(coastalRoad);

  const roadCurbMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85 }));
  const curbN = new THREE.Mesh(track(new THREE.BoxGeometry(210, 0.1, 0.22)), roadCurbMat);
  curbN.position.set(0, 0.05, 33.25);
  const curbS = new THREE.Mesh(track(new THREE.BoxGeometry(210, 0.1, 0.22)), roadCurbMat);
  curbS.position.set(0, 0.05, 39.55);
  group.add(curbN, curbS);

  const dashMat = track(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  const dashGeo = track(new THREE.PlaneGeometry(3.2, 0.18));
  for (let dx = -95; dx <= 95; dx += 8) {
    const dash = new THREE.Mesh(dashGeo, dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(dx, 0.03, 36.4);
    group.add(dash);
  }

  // =========================================================================
  // 2. 3D CAUCASUS MOUNTAINS, 3D DISTANT RESORT TOWERS, 3D CARS & 3D PLANES
  // =========================================================================
  const mtnRidgeMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.02,
      flatShading: true,
    }),
  );

  const buildCoastalMountainRidge = (
    length: number,
    depth: number,
    peakHeight: number,
    seed: number,
  ): THREE.BufferGeometry => {
    const geo = new THREE.PlaneGeometry(length, depth, 24, 10);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const lowCol = new THREE.Color(0x28583c);
    const midCol = new THREE.Color(0x4a6b5b);
    const snowCol = new THREE.Color(0xf1f5f9);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const nx = x / (length * 0.5);
      const nz = z / (depth * 0.5);
      const edgeFade = Math.max(0, 1 - nx * nx) * Math.max(0, 1 - nz * nz);
      const ridge =
        0.55 +
        0.45 * Math.sin(x * 0.11 + seed) * Math.cos(z * 0.14 - seed * 0.7) +
        0.22 * Math.sin(x * 0.27 - z * 0.22 + seed * 1.9);
      const h = Math.max(0, edgeFade * ridge * peakHeight);
      pos.setY(i, h);

      const t = h / Math.max(1, peakHeight);
      if (t < 0.46) {
        tmpCol.copy(lowCol).lerp(midCol, t / 0.46);
      } else {
        tmpCol.copy(midCol).lerp(snowCol, THREE.MathUtils.clamp((t - 0.58) / 0.26, 0, 1));
      }
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return track(geo);
  };

  const mtnGeoA = buildCoastalMountainRidge(78, 34, 28, 1.2);
  const mtnGeoB = buildCoastalMountainRidge(84, 36, 33, 3.7);
  const mtnPlacements: [number, number, number, number][] = [
    [-86, -12, Math.PI * 0.48, 0.95],
    [-82, 26, Math.PI * 0.36, 1.05],
    [-58, 60, Math.PI * 0.18, 1.08],
    [-18, 74, 0.04, 1.15],
    [24, 74, -0.06, 1.12],
    [62, 58, -Math.PI * 0.2, 1.05],
    [82, 24, -Math.PI * 0.38, 1.02],
    [86, -14, -Math.PI * 0.48, 0.95],
  ];
  mtnPlacements.forEach(([mx, mz, rotY, sc], idx) => {
    const mtn = new THREE.Mesh(idx % 2 === 0 ? mtnGeoA : mtnGeoB, mtnRidgeMat);
    mtn.position.set(mx, -0.4, mz);
    mtn.rotation.y = rotY;
    mtn.scale.setScalar(sc);
    group.add(mtn);
  });

  // 3D Flanking Resort Hotels (sculpted towers + balconies + cornices + rooftop pergolas)
  const distHotelCoords: [number, number, number, number][] = [
    [-58, 22, 10.5, 17.5],
    [-42, 24, 9.8, 16.0],
    [-28, 25, 9.0, 14.5],
    [-34, 46, 11.2, 18.0],
    [27, 25, 9.4, 15.2],
    [41, 24, 10.8, 17.8],
    [56, 22, 10.0, 16.4],
    [35, 46, 11.4, 18.5],
  ];
  const distPalettes = [
    { wall: 0xf8fafc, trim: 0x0284c7, roof: 0x0369a1 },
    { wall: 0xfef3c7, trim: 0xc2410c, roof: 0x9a3412 },
    { wall: 0xffe4e6, trim: 0xe11d48, roof: 0x9f1239 },
  ];
  const distGlassMat = track(
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.18, metalness: 0.45 }),
  );
  const distSignMat = track(
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfef08a).multiplyScalar(1.25) }),
  );

  distHotelCoords.forEach(([hx, hz, hw, hh], idx) => {
    const pal = distPalettes[idx % distPalettes.length];
    const wMat = track(new THREE.MeshStandardMaterial({ color: pal.wall, roughness: 0.72 }));
    const tMat = track(new THREE.MeshStandardMaterial({ color: pal.trim, roughness: 0.6 }));
    const rMat = track(new THREE.MeshStandardMaterial({ color: pal.roof, roughness: 0.65 }));

    const hGrp = new THREE.Group();
    hGrp.position.set(hx, 0, hz);

    const tower = new THREE.Mesh(track(new THREE.BoxGeometry(hw, hh, 7.6)), wMat);
    tower.position.y = hh * 0.5;
    const crown = new THREE.Mesh(track(new THREE.BoxGeometry(hw + 0.65, 0.75, 8.25)), rMat);
    crown.position.y = hh + 0.25;
    const roofSign = new THREE.Mesh(track(new THREE.BoxGeometry(hw * 0.55, 0.9, 0.35)), distSignMat);
    roofSign.position.set(0, hh + 1.05, 0);
    hGrp.add(tower, crown, roofSign);

    const floors = Math.max(4, Math.floor(hh / 3.1));
    for (let fl = 0; fl < floors; fl++) {
      const fy = 2.6 + fl * 2.75;
      const balc = new THREE.Mesh(track(new THREE.BoxGeometry(hw + 0.45, 0.28, 8.15)), tMat);
      balc.position.y = fy - 0.85;
      const winBand = new THREE.Mesh(track(new THREE.BoxGeometry(hw + 0.14, 1.15, 7.72)), distGlassMat);
      winBand.position.y = fy;
      hGrp.add(balc, winBand);
    }

    const canopy = new THREE.Mesh(track(new THREE.BoxGeometry(hw * 0.52, 0.32, 2.2)), tMat);
    canopy.position.set(0, 2.6, -4.4);
    hGrp.add(canopy);

    group.add(hGrp);
  });

  // Animated 3D Cars & Tour Buses along Coastal Highway
  const carSpecs: { color: number; bus: boolean }[] = [
    { color: 0xfacc15, bus: false },
    { color: 0xef4444, bus: false },
    { color: 0xf8fafc, bus: true },
    { color: 0x3b82f6, bus: false },
    { color: 0x14b8a6, bus: true },
  ];
  const wheelTireMat = track(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 }));
  const wheelRimMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.75, roughness: 0.25 }));
  const vehicleGlassMat = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.55 }));
  const headlightMat = track(new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfef9c3).multiplyScalar(1.35) }));
  const taillightMat = track(new THREE.MeshBasicMaterial({ color: 0xef4444 }));

  const create3DVehicle = (colorHex: number, isBus: boolean): THREE.Group => {
    const vg = new THREE.Group();
    const paintMat = track(new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.32, metalness: 0.2 }));
    if (isBus) {
      const body = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.95, 3.9, 6, 12)), paintMat);
      body.rotation.z = Math.PI / 2;
      body.scale.set(1.0, 1.0, 0.86);
      body.position.y = 1.25;
      const winBand = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 0.65, 1.72)), vehicleGlassMat);
      winBand.position.y = 1.48;
      const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(5.1, 0.22, 1.74)), wheelRimMat);
      stripe.position.y = 0.86;
      vg.add(body, winBand, stripe);
    } else {
      const lower = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.5, 2.9, 6, 12)), paintMat);
      lower.rotation.z = Math.PI / 2;
      lower.scale.set(0.75, 1.0, 1.55);
      lower.position.y = 0.62;
      const cabin = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.44, 1.35, 6, 12)), paintMat);
      cabin.rotation.z = Math.PI / 2;
      cabin.scale.set(0.85, 1.0, 1.45);
      cabin.position.set(-0.15, 1.04, 0);
      const glass = new THREE.Mesh(track(new THREE.BoxGeometry(1.75, 0.36, 1.28)), vehicleGlassMat);
      glass.position.set(-0.15, 1.04, 0);
      vg.add(lower, cabin, glass);
    }

    const lenHalf = isBus ? 1.85 : 1.25;
    const zHalf = isBus ? 0.82 : 0.72;
    const tireGeo = track(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12));
    tireGeo.rotateX(Math.PI / 2);
    const rimGeo = track(new THREE.CylinderGeometry(0.18, 0.18, 0.24, 10));
    rimGeo.rotateX(Math.PI / 2);
    for (const wx of [-lenHalf, lenHalf]) {
      for (const wz of [-zHalf, zHalf]) {
        const t = new THREE.Mesh(tireGeo, wheelTireMat);
        t.position.set(wx, 0.32, wz);
        const r = new THREE.Mesh(rimGeo, wheelRimMat);
        r.position.set(wx, 0.32, wz);
        vg.add(t, r);
      }
    }
    const frontX = isBus ? 2.75 : 1.92;
    const rearX = isBus ? -2.75 : -1.92;
    const lampGeo = track(new THREE.SphereGeometry(0.1, 8, 8));
    for (const lz of [-0.52, 0.52]) {
      const hl = new THREE.Mesh(lampGeo, headlightMat);
      hl.position.set(frontX, 0.68, lz);
      const tl = new THREE.Mesh(lampGeo, taillightMat);
      tl.position.set(rearX, 0.68, lz);
      vg.add(hl, tl);
    }
    return vg;
  };

  interface MovingActor {
    obj: THREE.Object3D;
    dir: 1 | -1;
    speed: number;
    limitX: number;
    baseY: number;
    phase: number;
  }
  const movingVehicles: MovingActor[] = [];
  const importedCarKeys: TrafficCarModelKey[] = ['taxi', 'suv', 'sedan', 'hatchback', 'van'];
  for (let i = 0; i < 10; i++) {
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const specIdx = i % carSpecs.length;
    const spec = carSpecs[specIdx];
    let veh: THREE.Group;
    if (spec.bus) {
      veh = create3DVehicle(spec.color, true);
    } else {
      const key = importedCarKeys[i % importedCarKeys.length];
      const variants = characterModels?.trafficCars?.[key];
      const source = variants?.length ? variants[i % variants.length] : undefined;
      if (source) {
        veh = new THREE.Group();
        const importedCar = source.clone(true);
        // The supplied PSX car meshes face +Z; the resort highway runs along X.
        importedCar.rotation.y = Math.PI * 0.5;
        veh.add(importedCar);
      } else {
        veh = create3DVehicle(spec.color, false);
      }
    }
    if (dir === -1) veh.rotation.y = Math.PI;
    const zLane = dir === 1 ? 37.8 : 35.0;
    veh.position.set(-88 + i * 19, 0.02, zLane);
    group.add(veh);
    movingVehicles.push({
      obj: veh,
      dir,
      speed: (spec.bus ? 6.5 : 9.2) + (i % 3) * 1.6,
      limitX: 98,
      baseY: 0.02,
      phase: i * 0.9,
    });
  }

  // Animated 3D Airliners in the Sochi sky (2 aircraft) + 4 drifting Hot Air Balloons
  const planeLiveries = [0x0284c7, 0xe11d48];
  const planeBodyMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.2 }));
  const planeWingMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.35 }));
  const planeActors: MovingActor[] = [];
  for (let i = 0; i < 2; i++) {
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const liveryMat = track(
      new THREE.MeshStandardMaterial({ color: planeLiveries[i % planeLiveries.length], roughness: 0.38 }),
    );
    const pg = new THREE.Group();
    const fuse = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.46, 5.2, 6, 14)), planeBodyMat);
    fuse.rotation.z = Math.PI / 2;
    const nose = new THREE.Mesh(track(new THREE.SphereGeometry(0.44, 10, 8)), planeBodyMat);
    nose.scale.set(1.6, 0.95, 0.95);
    nose.position.x = 2.75;
    const cockpit = new THREE.Mesh(track(new THREE.BoxGeometry(0.65, 0.24, 0.56)), vehicleGlassMat);
    cockpit.position.set(2.45, 0.22, 0);
    const wing = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 0.1, 7.6)), planeWingMat);
    wing.position.set(0.2, -0.1, 0);
    const tailH = new THREE.Mesh(track(new THREE.BoxGeometry(0.8, 0.08, 2.5)), planeWingMat);
    tailH.position.set(-2.5, 0.15, 0);
    const tailV = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 1.45, 0.1)), liveryMat);
    tailV.position.set(-2.4, 0.78, 0);
    const engGeo = track(new THREE.CylinderGeometry(0.22, 0.2, 0.95, 10));
    engGeo.rotateZ(Math.PI / 2);
    const engL = new THREE.Mesh(engGeo, liveryMat);
    engL.position.set(0.4, -0.35, -1.65);
    const engR = new THREE.Mesh(engGeo, liveryMat);
    engR.position.set(0.4, -0.35, 1.65);
    pg.add(fuse, nose, cockpit, wing, tailH, tailV, engL, engR);
    pg.scale.setScalar(1.15);
    if (dir === -1) pg.rotation.y = Math.PI;

    const yAlt = 27 + i * 5.0;
    pg.position.set(i === 0 ? -65 : 58, yAlt, i === 0 ? -48 : -28);
    group.add(pg);
    planeActors.push({
      obj: pg,
      dir,
      speed: 7.5 + i * 1.4,
      limitX: 118,
      baseY: yAlt,
      phase: i * 1.8,
    });
  }

  const balloonPalettes: [string, string, string][] = [
    ['#ef4444', '#facc15', '#fffbeb'],
    ['#0ea5e9', '#38bdf8', '#f8fafc'],
    ['#ec4899', '#f97316', '#fef08a'],
    ['#10b981', '#14b8a6', '#fef3c7'],
  ];
  const balloonActors: MovingActor[] = [];
  const balloonSpecs: [number, number, number, number, 1 | -1, number][] = [
    [-38, 17.5, -36, 1.25, 1, 1.2],
    [16, 20.0, -44, 1.35, -1, 1.0],
    [-10, 15.5, -24, 1.1, 1, 0.85],
    [42, 18.5, -32, 1.28, -1, 1.1],
  ];
  balloonSpecs.forEach(([bx, by, bz, bScale, dir, spd], idx) => {
    const bMesh = createHotAirBalloonMesh(balloonPalettes[idx % balloonPalettes.length], track);
    bMesh.scale.setScalar(bScale);
    bMesh.position.set(bx, by, bz);
    group.add(bMesh);
    balloonActors.push({
      obj: bMesh,
      dir,
      speed: spd,
      limitX: 95,
      baseY: by,
      phase: idx * 1.7,
    });
  });

  // =========================================================================
  // 3. STONE PROMENADE & SCULPTED CURVED 3D PALMS
  // =========================================================================
  const promTex = track(createPromenadeTexture(maxAnisotropy));
  const promBump = track(createPromenadeBumpTexture(maxAnisotropy));
  const promMat = track(
    new THREE.MeshStandardMaterial({
      map: promTex,
      bumpMap: promBump,
      bumpScale: 0.045,
      roughness: 0.82,
    }),
  );
  const promenade = new THREE.Mesh(track(new THREE.BoxGeometry(64, 0.14, 4.2)), promMat);
  promenade.position.set(0, 0.05, 14.3);
  group.add(promenade);

  const curbMat = track(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 }));
  const promCurb = new THREE.Mesh(track(new THREE.BoxGeometry(64, 0.16, 0.22)), curbMat);
  promCurb.position.set(0, 0.06, 12.25);
  group.add(promCurb);

  const palmPositions: [number, number, number][] = [
    [-22.5, 12.6, 1.0],
    [-16.2, 12.6, 1.12],
    [-10.5, 12.6, 0.95],
    [-4.8, 12.6, 1.05],
    [3.5, 12.6, 1.08],
    [11.2, 12.6, 0.98],
    [17.5, 12.6, 1.14],
    [22.5, 12.4, 1.0],
    [-22.5, 6.2, 0.92],
    [-16.5, 17.5, 1.1],
    [14.2, 16.5, 1.05],
    [21.2, 6.2, 0.96],
    [20.8, 15.8, 1.08],
    [-15.8, 24.5, 1.02],
  ];

  // Build curved ringed palm trunk & multi-leaflet arched palm frond geometries (Instanced!)
  const palmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.18, 1.35, 0.05),
    new THREE.Vector3(0.45, 2.85, 0.12),
    new THREE.Vector3(0.55, 4.25, 0.18),
  ]);
  const palmTrunkGeo = track(new THREE.TubeGeometry(palmCurve, 14, 0.2, 10, false));
  const ptPos = palmTrunkGeo.attributes.position;
  for (let i = 0; i < ptPos.count; i++) {
    const y = ptPos.getY(i);
    const taper = THREE.MathUtils.lerp(1.18, 0.62, THREE.MathUtils.clamp(y / 4.25, 0, 1));
    const rib = 1 + Math.sin(y * 14) * 0.08;
    const cx = 0.55 * Math.pow(THREE.MathUtils.clamp(y / 4.25, 0, 1), 1.3);
    const dx = ptPos.getX(i) - cx;
    const dz = ptPos.getZ(i);
    ptPos.setX(i, cx + dx * taper * rib);
    ptPos.setZ(i, dz * taper * rib);
  }
  palmTrunkGeo.computeVertexNormals();

  const palmBarkTex = track(createTreeBarkTexture('palm', maxAnisotropy));
  palmBarkTex.repeat.set(1, 3);
  const palmBarkBump = track(createTreeBarkBumpTexture('palm', maxAnisotropy));
  palmBarkBump.repeat.set(1, 3);
  const trunkMat = track(
    new THREE.MeshStandardMaterial({
      map: palmBarkTex,
      bumpMap: palmBarkBump,
      bumpScale: 0.08,
      roughness: 0.9,
    }),
  );
  const trunkInst = new THREE.InstancedMesh(palmTrunkGeo, trunkMat, palmPositions.length);

  // Build lush arched frond cluster (spine + 16 angled feathered leaflets)
  const buildSinglePalmFrond = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.35, 0.9),
      new THREE.Vector3(0, 0.12, 1.85),
      new THREE.Vector3(0, -0.58, 2.65),
    ]);
    parts.push(new THREE.TubeGeometry(stemCurve, 8, 0.032, 5, false));

    const leafBlade = new THREE.PlaneGeometry(0.14, 0.72, 1, 3);
    leafBlade.translate(0, 0.36, 0);
    for (let s = 0; s < 8; s++) {
      const t = 0.18 + (s / 7) * 0.76;
      const pt = stemCurve.getPoint(t);
      const bladeLenScale = Math.sin(t * Math.PI) * 0.95 + 0.3;
      for (const side of [-1, 1]) {
        const g = leafBlade.clone();
        g.scale(1, bladeLenScale, 1);
        g.rotateZ(side * 1.15);
        g.rotateX(0.45 + t * 0.35);
        g.translate(pt.x, pt.y, pt.z);
        parts.push(g);
      }
    }
    leafBlade.dispose();
    const merged = mergeSimpleGeometries(parts);
    parts.forEach((p) => p.dispose());
    return track(merged);
  };

  const frondGeo = buildSinglePalmFrond();
  const frondMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.68,
      side: THREE.DoubleSide,
    }),
  );
  const frondCountPerPalm = 9;
  const frondInst = new THREE.InstancedMesh(frondGeo, frondMat, palmPositions.length * frondCountPerPalm);

  const coconutGeo = track(new THREE.SphereGeometry(0.13, 8, 8));
  const coconutMat = track(new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 }));
  const coconutInst = new THREE.InstancedMesh(coconutGeo, coconutMat, palmPositions.length * 3);

  const dummy = new THREE.Object3D();
  const frondDummy = new THREE.Object3D();
  const cocoDummy = new THREE.Object3D();
  palmPositions.forEach(([px, pz, scale], idx) => {
    const rotY = idx * 1.15;
    dummy.position.set(px, 0, pz);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    const crownOffset = new THREE.Vector3(0.55 * scale, 4.22 * scale, 0.18 * scale).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      rotY,
    );
    const cx = px + crownOffset.x;
    const cy = crownOffset.y;
    const cz = pz + crownOffset.z;

    for (let c = 0; c < 3; c++) {
      const ang = (c * Math.PI * 2) / 3 + idx;
      cocoDummy.position.set(cx + Math.cos(ang) * 0.16 * scale, cy - 0.14 * scale, cz + Math.sin(ang) * 0.16 * scale);
      cocoDummy.scale.setScalar(scale);
      cocoDummy.updateMatrix();
      coconutInst.setMatrixAt(idx * 3 + c, cocoDummy.matrix);
    }

    for (let f = 0; f < frondCountPerPalm; f++) {
      const fIdx = idx * frondCountPerPalm + f;
      const yaw = (f / frondCountPerPalm) * Math.PI * 2 + idx * 0.4;
      const pitch = f % 3 === 0 ? -0.25 : 0.08;
      frondDummy.position.set(cx, cy, cz);
      frondDummy.rotation.set(pitch, yaw, 0);
      frondDummy.scale.set(scale, scale, scale);
      frondDummy.updateMatrix();
      frondInst.setMatrixAt(fIdx, frondDummy.matrix);
    }
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  frondInst.instanceMatrix.needsUpdate = true;
  coconutInst.instanceMatrix.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  frondInst.computeBoundingSphere();
  coconutInst.computeBoundingSphere();
  group.add(trunkInst, frondInst, coconutInst);

  // Sculpted Promenade Benches & Ornate Lanterns
  const benchMat = track(new THREE.MeshStandardMaterial({ color: 0x9a5b2c, roughness: 0.78 }));
  const ironMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.38 }));
  const lanternBulbMat = track(
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfef08a).multiplyScalar(1.45) }),
  );
  const benchXs = [-14, -7.5, 2.2, 13.5];
  benchXs.forEach((bx) => {
    const bGrp = new THREE.Group();
    bGrp.position.set(bx, 0.12, 13.1);
    for (let s = 0; s < 3; s++) {
      const slat = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.032, 1.46, 4, 8)), benchMat);
      slat.rotation.z = Math.PI / 2;
      slat.position.set(0, 0.42, -0.14 + s * 0.14);
      const backSlat = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.03, 1.46, 4, 8)), benchMat);
      backSlat.rotation.z = Math.PI / 2;
      backSlat.position.set(0, 0.56 + s * 0.12, 0.19);
      bGrp.add(slat, backSlat);
    }
    for (const lx of [-0.64, 0.64]) {
      const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.05, 0.44, 8)), ironMat);
      leg.position.set(lx, 0.22, 0);
      const arm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8)), ironMat);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(lx, 0.58, 0.02);
      bGrp.add(leg, arm);
    }
    group.add(bGrp);
  });

  [-18, -6, 6, 18].forEach((lx) => {
    const base = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.18, 0.45, 10)), ironMat);
    base.position.set(lx, 0.34, 12.55);
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.08, 2.95, 10)), ironMat);
    pole.position.set(lx, 1.85, 12.55);
    const collar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.09, 0.12, 10)), ironMat);
    collar.position.set(lx, 3.22, 12.55);
    const globe = new THREE.Mesh(track(new THREE.SphereGeometry(0.19, 12, 10)), lanternBulbMat);
    globe.position.set(lx, 3.4, 12.55);
    const cap = new THREE.Mesh(track(new THREE.ConeGeometry(0.22, 0.16, 10)), ironMat);
    cap.position.set(lx, 3.6, 12.55);
    group.add(base, pole, collar, globe, cap);
  });

  // =========================================================================
  // 4. TIMBER PLANK PIER, LOFTED YACHT, SAILBOATS & GULLS
  // =========================================================================
  const pierGroup = new THREE.Group();
  const pierMat = track(new THREE.MeshStandardMaterial({ color: 0x8a5a36, roughness: 0.86 }));
  const pilingMat = track(new THREE.MeshStandardMaterial({ color: 0x452b17, roughness: 0.92 }));

  // Longitudinal timber stringers
  for (const sx of [-14.95, -13.05]) {
    const beam = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.22, 18.8)), pilingMat);
    beam.position.set(sx, 0.32, -8.3);
    pierGroup.add(beam);
  }
  // Individual wooden planks along the pier
  const plankGeo = track(new THREE.BoxGeometry(2.65, 0.075, 0.32));
  const numPlanks = 50;
  const plankInst = new THREE.InstancedMesh(plankGeo, pierMat, numPlanks);
  for (let i = 0; i < numPlanks; i++) {
    dummy.position.set(-14, 0.47, 1.0 - i * 0.38);
    dummy.rotation.set(0, ((i % 3) - 1) * 0.004, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    plankInst.setMatrixAt(i, dummy.matrix);
  }
  plankInst.instanceMatrix.needsUpdate = true;
  pierGroup.add(plankInst);

  // Entry step planks from beach up onto pier
  const pierStep = new THREE.Mesh(track(new THREE.BoxGeometry(2.65, 0.22, 0.72)), pierMat);
  pierStep.position.set(-14, 0.15, 1.48);
  pierGroup.add(pierStep);

  // Sunken timber pilings + mooring bollards
  const pilingGeo = track(new THREE.CylinderGeometry(0.11, 0.125, 1.95, 10));
  for (let pz = 0.5; pz >= -17.2; pz -= 2.95) {
    [-15.1, -12.9].forEach((px) => {
      const pil = new THREE.Mesh(pilingGeo, pilingMat);
      pil.position.set(px, 0.08, pz);
      pierGroup.add(pil);
      const cap = new THREE.Mesh(track(new THREE.SphereGeometry(0.115, 8, 6)), pilingMat);
      cap.position.set(px, 1.04, pz);
      pierGroup.add(cap);
    });
  }

  const buoyWhiteMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42 }));
  const buoyOrangeMat = track(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.42 }));
  const buoyGrp = new THREE.Group();
  buoyGrp.position.set(-12.82, 0.85, -14.2);
  buoyGrp.rotation.y = Math.PI / 2;
  buoyGrp.add(new THREE.Mesh(track(new THREE.TorusGeometry(0.24, 0.068, 10, 20)), buoyWhiteMat));
  for (let q = 0; q < 4; q++) {
    const band = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.24, 0.072, 10, 8, Math.PI * 0.24)),
      buoyOrangeMat,
    );
    band.rotation.z = q * (Math.PI * 0.5) - Math.PI * 0.12;
    buoyGrp.add(band);
  }
  pierGroup.add(buoyGrp);
  group.add(pierGroup);

  // Smooth Lofted Luxury Yacht
  const yachtGroup = new THREE.Group();
  yachtGroup.position.set(-10.3, 0.05, -12.4);
  const yachtHullMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.18 }));
  const yachtTrimMat = track(new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.32 }));
  const yachtGlassMat = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.6 }));
  const yachtDeckMat = track(new THREE.MeshStandardMaterial({ color: 0xb47b47, roughness: 0.72 }));

  const hullPlan = new THREE.Shape();
  hullPlan.moveTo(-1.18, -3.9);
  hullPlan.lineTo(1.18, -3.9);
  hullPlan.quadraticCurveTo(1.32, 0.8, 0.92, 3.2);
  hullPlan.quadraticCurveTo(0.45, 4.9, 0, 5.85);
  hullPlan.quadraticCurveTo(-0.45, 4.9, -0.92, 3.2);
  hullPlan.quadraticCurveTo(-1.32, 0.8, -1.18, -3.9);
  hullPlan.closePath();

  const hullGeo = track(
    new THREE.ExtrudeGeometry(hullPlan, {
      depth: 0.95,
      bevelEnabled: true,
      bevelThickness: 0.18,
      bevelSize: 0.14,
      bevelSegments: 3,
    }),
  );
  hullGeo.rotateX(Math.PI / 2);
  const hullMesh = new THREE.Mesh(hullGeo, yachtHullMat);
  hullMesh.position.y = 0.82;

  const deckGeo = track(new THREE.ExtrudeGeometry(hullPlan, { depth: 0.06, bevelEnabled: false }));
  deckGeo.rotateX(Math.PI / 2);
  const teakDeck = new THREE.Mesh(deckGeo, yachtDeckMat);
  teakDeck.scale.set(0.92, 1, 0.95);
  teakDeck.position.set(0, 0.92, 0);

  const cabinLower = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.88, 2.5, 6, 14)), yachtHullMat);
  cabinLower.rotation.x = Math.PI / 2;
  cabinLower.scale.set(1.05, 1.0, 0.65);
  cabinLower.position.set(0, 1.32, -0.35);

  const cabinWin = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.82, 1.9, 6, 12)), yachtGlassMat);
  cabinWin.rotation.x = Math.PI / 2;
  cabinWin.scale.set(1.08, 1.0, 0.42);
  cabinWin.position.set(0, 1.48, -0.05);

  const radarArch = new THREE.Mesh(track(new THREE.TorusGeometry(0.86, 0.065, 8, 18, Math.PI)), yachtHullMat);
  radarArch.position.set(0, 1.85, -0.65);
  const mastPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.055, 1.3, 8)), yachtTrimMat);
  mastPole.position.set(0, 2.75, -0.65);
  yachtGroup.add(hullMesh, teakDeck, cabinLower, cabinWin, radarArch, mastPole);
  group.add(yachtGroup);

  const sailboats: { grp: THREE.Group; speed: number; dir: 1 | -1 }[] = [];
  const sailColors = [0xfafafa, 0xfbbf24, 0xf43f5e];
  [-52, -68, -84].forEach((sz, idx) => {
    const sb = new THREE.Group();
    const sHull = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.42, 1.85, 6, 12)), yachtTrimMat);
    sHull.rotation.z = Math.PI / 2;
    sHull.scale.set(0.75, 1, 1);
    const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.04, 3.2, 8)), yachtHullMat);
    mast.position.y = 1.65;
    const sailMat = track(
      new THREE.MeshStandardMaterial({ color: sailColors[idx % 3], roughness: 0.55, side: THREE.DoubleSide }),
    );
    const sailShape = new THREE.Shape();
    sailShape.moveTo(0, 0);
    sailShape.quadraticCurveTo(0.85, 1.1, 0, 2.75);
    sailShape.lineTo(-0.08, 2.75);
    sailShape.lineTo(-0.08, 0);
    sailShape.closePath();
    const sail = new THREE.Mesh(track(new THREE.ShapeGeometry(sailShape)), sailMat);
    sail.position.set(0.06, 0.45, 0);
    sb.add(sHull, mast, sail);
    sb.position.set(-45 + idx * 38, 0.08, sz);
    group.add(sb);
    sailboats.push({ grp: sb, speed: 1.4 + idx * 0.45, dir: idx % 2 === 0 ? 1 : -1 });
  });

  const gulls: {
    grp: THREE.Group;
    wingL: THREE.Mesh;
    wingR: THREE.Mesh;
    cx: number;
    cz: number;
    rad: number;
    spd: number;
    phase: number;
  }[] = [];
  const gullMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 }));
  const wingGeo = track(new THREE.CapsuleGeometry(0.035, 0.36, 4, 6));
  wingGeo.rotateZ(Math.PI / 2);
  const gullBodyGeo = track(new THREE.CapsuleGeometry(0.055, 0.24, 5, 8));
  gullBodyGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(gullBodyGeo, gullMat);
    const wL = new THREE.Mesh(wingGeo, gullMat);
    wL.position.x = -0.2;
    const wR = new THREE.Mesh(wingGeo, gullMat);
    wR.position.x = 0.2;
    g.add(body, wL, wR);
    group.add(g);
    gulls.push({
      grp: g,
      wingL: wL,
      wingR: wR,
      cx: -6 + i * 5,
      cz: -10 - i * 4,
      rad: 8 + i * 2.2,
      spd: 0.32 + i * 0.05,
      phase: i * 1.7,
    });
  }

  // =========================================================================
  // 5. 7 SCULPTED BEACH LOUNGERS + PLEATED UMBRELLAS
  // =========================================================================
  const loungerPositions: { x: number; z: number }[] = [
    { x: -12, z: 6.0 },
    { x: -8, z: 6.0 },
    { x: -4, z: 6.0 },
    { x: 0, z: 6.0 },
    { x: 4, z: 6.0 },
    { x: 8, z: 6.0 },
    { x: 12, z: 6.0 },
  ];

  const loungerFrameMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.36, metalness: 0.12 }));
  const pillowMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }));
  const stripeColors = [0x0284c7, 0xe11d48, 0xf59e0b, 0x059669, 0x0ea5e9, 0xd97706, 0x6366f1];
  const stripeCss = ['#0284c7', '#e11d48', '#f59e0b', '#059669', '#0ea5e9', '#d97706', '#6366f1'];
  const umbPoleMat = track(new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.72 }));

  const canopyGeo = track(new THREE.ConeGeometry(1.22, 0.42, 16, 4, true));
  const cPos = canopyGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const x = cPos.getX(i);
    const y = cPos.getY(i);
    const z = cPos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.05) {
      const ang = Math.atan2(z, x);
      const scallop = Math.cos(ang * 8) * 0.045 * (r / 1.22);
      const curveDroop = -0.06 * Math.pow(r / 1.22, 2);
      cPos.setY(i, y + scallop + curveDroop);
    }
  }
  canopyGeo.computeVertexNormals();

  loungerPositions.forEach((lp, idx) => {
    const lGrp = new THREE.Group();
    lGrp.position.set(lp.x, 0, lp.z);

    const cushionMat = track(
      new THREE.MeshStandardMaterial({ color: stripeColors[idx % stripeColors.length], roughness: 0.78 }),
    );
    const umbTex = track(createUmbrellaFabricTexture(stripeCss[(idx + 1) % stripeCss.length], '#fffbeb', maxAnisotropy));
    const umbMat = track(
      new THREE.MeshStandardMaterial({
        map: umbTex,
        roughness: 0.65,
        side: THREE.DoubleSide,
      }),
    );

    // Tubular white metal side rails & rounded slatted deck
    for (const sx of [-0.39, 0.39]) {
      const rail = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.032, 1.88, 4, 8)), loungerFrameMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(sx, 0.27, 0);
      lGrp.add(rail);
    }
    const cushion = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.048, 1.25, 4, 10)), cushionMat);
    cushion.rotation.x = Math.PI / 2;
    cushion.scale.set(7.4, 1.0, 0.85);
    cushion.position.set(0, 0.33, -0.25);
    lGrp.add(cushion);

    const backPivot = new THREE.Group();
    backPivot.position.set(0, 0.33, 0.42);
    backPivot.rotation.x = -0.58;
    const backRest = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.045, 0.62, 4, 10)), cushionMat);
    backRest.rotation.x = Math.PI / 2;
    backRest.scale.set(7.4, 1.0, 0.85);
    backRest.position.set(0, 0, 0.34);
    const headPillow = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.065, 0.38, 6, 10)), pillowMat);
    headPillow.rotation.z = Math.PI / 2;
    headPillow.position.set(0, 0.06, 0.52);
    backPivot.add(backRest, headPillow);
    lGrp.add(backPivot);

    [
      [-0.38, -0.82],
      [0.38, -0.82],
      [-0.38, 0.82],
      [0.38, 0.82],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.024, 0.28, 8)), loungerFrameMat);
      leg.position.set(lx, 0.14, lz);
      lGrp.add(leg);
    });

    // Side pedestal table + drink
    const tblPed = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.14, 0.35, 10)), loungerFrameMat);
    tblPed.position.set(0.72, 0.175, 0.2);
    const tblTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.24, 0.035, 14)), loungerFrameMat);
    tblTop.position.set(0.72, 0.36, 0.2);

    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.036, 2.38, 10)), umbPoleMat);
    pole.position.set(0.76, 1.19, 0.55);
    const canopy = new THREE.Mesh(canopyGeo, umbMat);
    canopy.position.set(0.76, 2.26, 0.55);
    const finial = new THREE.Mesh(track(new THREE.SphereGeometry(0.055, 8, 8)), umbPoleMat);
    finial.position.set(0.76, 2.48, 0.55);
    lGrp.add(tblPed, tblTop, pole, canopy, finial);

    const hit = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.0, 0.9, 2.1)),
      track(new THREE.MeshBasicMaterial({ visible: false })),
    );
    hit.position.y = 0.45;
    hit.userData.interactive = {
      type: 'sochi_lounger',
      index: idx,
      label: 'Шезлонг (прилечь у моря)',
    } as InteractiveTarget;
    clickables.push(hit);
    lGrp.add(hit);
    group.add(lGrp);
  });

  // =========================================================================
  // 6. BEACH VOLLEYBALL COURT & NET (x = -19.2, z = 6.8)
  // =========================================================================
  const vbGroup = new THREE.Group();
  vbGroup.position.set(-19.2, 0, 6.8);
  const vbLineMat = track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const lineH = 0.022;
  const lineTop = new THREE.Mesh(track(new THREE.PlaneGeometry(4.6, 0.1)), vbLineMat);
  lineTop.rotation.x = -Math.PI / 2;
  lineTop.position.set(0, lineH, -4.0);
  const lineBot = new THREE.Mesh(track(new THREE.PlaneGeometry(4.6, 0.1)), vbLineMat);
  lineBot.rotation.x = -Math.PI / 2;
  lineBot.position.set(0, lineH, 4.0);
  const lineL = new THREE.Mesh(track(new THREE.PlaneGeometry(0.1, 8.0)), vbLineMat);
  lineL.rotation.x = -Math.PI / 2;
  lineL.position.set(-2.25, lineH, 0);
  const lineR = new THREE.Mesh(track(new THREE.PlaneGeometry(0.1, 8.0)), vbLineMat);
  lineR.rotation.x = -Math.PI / 2;
  lineR.position.set(2.25, lineH, 0);

  const netPostL = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.06, 2.45, 10)), ironMat);
  netPostL.position.set(-2.3, 1.22, 0);
  const netPostR = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.06, 2.45, 10)), ironMat);
  netPostR.position.set(2.3, 1.22, 0);

  const vbNetTex = track(createVolleyballNetTexture());
  const vbNetMat = track(
    new THREE.MeshBasicMaterial({ map: vbNetTex, alphaTest: 0.2, transparent: true, side: THREE.DoubleSide }),
  );
  const vbNet = new THREE.Mesh(track(new THREE.PlaneGeometry(4.5, 1.05)), vbNetMat);
  vbNet.position.set(0, 1.85, 0);

  const vbBallMat = track(new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.4 }));
  const vbBall = new THREE.Mesh(track(new THREE.SphereGeometry(0.15, 14, 12)), vbBallMat);
  vbBall.position.set(0, 2.6, 0);
  vbGroup.add(lineTop, lineBot, lineL, lineR, netPostL, netPostR, vbNet, vbBall);
  group.add(vbGroup);

  // =========================================================================
  // 7. 20 SCULPTED 3D BEACH COLLECTIBLES (14 SEASHELLS + 6 STARFISH)
  // =========================================================================
  const collectibleSpecs: { x: number; z: number; kind: 'shell' | 'starfish' }[] = [
    { x: -20.5, z: 1.5, kind: 'shell' },
    { x: -17.2, z: 2.8, kind: 'starfish' },
    { x: -14.8, z: 1.2, kind: 'shell' },
    { x: -11.8, z: 1.9, kind: 'shell' },
    { x: -9.6, z: 1.1, kind: 'starfish' },
    { x: -7.1, z: 2.5, kind: 'shell' },
    { x: -4.4, z: 1.4, kind: 'shell' },
    { x: -1.8, z: 1.0, kind: 'starfish' },
    { x: 0.6, z: 2.2, kind: 'shell' },
    { x: 2.9, z: 1.5, kind: 'shell' },
    { x: 5.2, z: 1.2, kind: 'starfish' },
    { x: 7.4, z: 2.4, kind: 'shell' },
    { x: 9.6, z: 1.3, kind: 'shell' },
    { x: 11.8, z: 2.7, kind: 'shell' },
    { x: 13.9, z: 1.1, kind: 'starfish' },
    { x: 15.8, z: 2.1, kind: 'shell' },
    { x: 17.6, z: 3.1, kind: 'shell' },
    { x: 19.2, z: 1.6, kind: 'shell' },
    { x: 20.9, z: 2.2, kind: 'starfish' },
    { x: -2.9, z: 3.4, kind: 'shell' },
  ];
  const collectibleKinds: ('shell' | 'starfish')[] = collectibleSpecs.map((s) => s.kind);
  const shellMeshes: THREE.Group[] = [];
  const shellHitBoxes: THREE.Mesh[] = [];
  const shellMatA = track(new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.28, metalness: 0.14 }));
  const shellMatB = track(new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.28, metalness: 0.14 }));
  const starfishMat = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.05 }));
  const starfishDotMat = track(new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.5 }));
  const starArmGeo = track(new THREE.CapsuleGeometry(0.036, 0.16, 5, 8));
  const starCenterGeo = track(new THREE.SphereGeometry(0.072, 10, 8));
  const starDotGeo = track(new THREE.SphereGeometry(0.015, 6, 5));

  // Ribbed scallop seashell geometry
  const scallopGeo = track(new THREE.SphereGeometry(0.135, 16, 10, 0, Math.PI, 0, Math.PI * 0.62));
  const sPos = scallopGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i);
    const y = sPos.getY(i);
    const z = sPos.getZ(i);
    const ang = Math.atan2(x, z);
    const rib = 1 + Math.sin(ang * 11) * 0.085;
    sPos.setX(i, x * 1.15);
    sPos.setY(i, y * 0.42 * rib);
    sPos.setZ(i, z * rib);
  }
  scallopGeo.computeVertexNormals();

  collectibleSpecs.forEach(({ x: sx, z: sz, kind }, idx) => {
    const sg = new THREE.Group();
    sg.position.set(sx, 0.03, sz);
    sg.rotation.y = idx * 1.17;

    if (kind === 'starfish') {
      const center = new THREE.Mesh(starCenterGeo, starfishMat);
      center.scale.set(1, 0.48, 1);
      center.position.y = 0.032;
      sg.add(center);

      for (let armIdx = 0; armIdx < 5; armIdx++) {
        const ang = (armIdx * Math.PI * 2) / 5;
        const arm = new THREE.Mesh(starArmGeo, starfishMat);
        arm.scale.set(1, 1, 0.55);
        arm.rotation.z = -Math.PI / 2;
        arm.rotation.order = 'YXZ';
        arm.rotation.y = ang;
        arm.position.set(Math.cos(ang) * 0.1, 0.028, -Math.sin(ang) * 0.1);
        sg.add(arm);

        const dot = new THREE.Mesh(starDotGeo, starfishDotMat);
        dot.position.set(Math.cos(ang) * 0.095, 0.055, -Math.sin(ang) * 0.095);
        sg.add(dot);
      }
      const topDot = new THREE.Mesh(starDotGeo, starfishDotMat);
      topDot.position.set(0, 0.068, 0);
      sg.add(topDot);
    } else {
      const main = new THREE.Mesh(scallopGeo, idx % 2 === 0 ? shellMatA : shellMatB);
      main.position.y = 0.01;
      sg.add(main);
    }

    const hit = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.48, 0.42, 0.48)),
      track(new THREE.MeshBasicMaterial({ visible: false })),
    );
    hit.position.y = 0.15;
    hit.userData.interactive = {
      type: 'sochi_shell',
      index: idx,
      label: kind === 'starfish' ? 'Морская звезда (подобрать)' : 'Ракушка (подобрать)',
    } as InteractiveTarget;
    clickables.push(hit);
    sg.add(hit);
    group.add(sg);
    shellMeshes.push(sg);
    shellHitBoxes.push(hit);
  });

  // =========================================================================
  // 8. BEACH BAR «ЧЕРНОМОРЬЕ» + 3D BARTENDER
  // =========================================================================
  const barGroup = new THREE.Group();
  barGroup.position.set(17.2, 0, 8.4);

  const bambooMat = track(new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.8 }));
  const thatchMat = track(new THREE.MeshStandardMaterial({ color: 0xd9a752, roughness: 0.94 }));
  const counterMat = track(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 }));
  const counterTopMat = track(new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.32 }));

  const barDeck = new THREE.Mesh(track(new THREE.BoxGeometry(4.3, 0.12, 4.9)), counterMat);
  barDeck.position.y = 0.06;
  barGroup.add(barDeck);

  [
    [-1.9, -2.2],
    [1.9, -2.2],
    [-1.9, 2.2],
    [1.9, 2.2],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.1, 2.85, 10)), bambooMat);
    post.position.set(px, 1.48, pz);
    barGroup.add(post);
  });
  const thatchRoof = new THREE.Mesh(track(new THREE.ConeGeometry(3.8, 1.38, 8)), thatchMat);
  thatchRoof.rotation.y = Math.PI / 8;
  thatchRoof.position.y = 3.5;
  barGroup.add(thatchRoof);

  const counterFront = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 1.02, 3.9)), counterMat);
  counterFront.position.set(-1.35, 0.62, 0);
  const counterTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.86, 0.08, 4.06)), counterTopMat);
  counterTop.position.set(-1.35, 1.15, 0);
  const backShelf = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 2.1, 3.7)), counterMat);
  backShelf.position.set(1.48, 1.15, 0);
  barGroup.add(counterFront, counterTop, backShelf);

  const chromeMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.82, roughness: 0.22 }));
  const blenderBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.14, 0.2, 10)), ironMat);
  blenderBase.position.set(1.36, 1.3, -1.25);
  const blenderJar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.07, 0.26, 10)), chromeMat);
  blenderJar.position.set(1.36, 1.52, -1.25);
  barGroup.add(blenderBase, blenderJar);

  const bottleColors = [0x22c55e, 0xf97316, 0x38bdf8, 0xe11d48, 0xfacc15, 0xa855f7];
  bottleColors.forEach((col, bi) => {
    const bMat = track(new THREE.MeshStandardMaterial({ color: col, roughness: 0.22 }));
    const bot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.065, 0.28, 10)), bMat);
    bot.position.set(1.4, 1.56, -0.75 + bi * 0.42);
    const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.03, 0.1, 8)), bMat);
    neck.position.set(1.4, 1.73, -0.75 + bi * 0.42);
    barGroup.add(bot, neck);
  });

  [-1.2, 0, 1.2].forEach((sz) => {
    const stLeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.05, 0.72, 8)), ironMat);
    stLeg.position.set(-2.22, 0.42, sz);
    const stSeat = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.22, 0.07, 14)), bambooMat);
    stSeat.position.set(-2.22, 0.8, sz);
    barGroup.add(stLeg, stSeat);
  });

  const barSignTex = track(createSignTexture('БАР «ЧЕРНОМОРЬЕ»', 'КОКТЕЙЛИ И ПРОХЛАДА', '#0f172a', '#22d3ee', '#fbbf24'));
  const barSignMat = track(new THREE.MeshBasicMaterial({ map: barSignTex }));
  const barSignMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.62, 2.7)), [
    ironMat,
    barSignMat,
    ironMat,
    ironMat,
    ironMat,
    ironMat,
  ]);
  barSignMesh.position.set(-1.95, 2.58, 0);
  barGroup.add(barSignMesh);

  // Stylized 3D Bartender
  const bartenderRig = createHumanoid(
    charLib,
    {
      role: 'bartender',
      female: false,
      topColor: 0x0891b2,
      bottomColor: 0x1e293b,
      accentColor: 0xf8fafc,
      seed: 12,
    },
    track,
  );
  bartenderRig.root.position.set(0.28, 0.12, 0);
  bartenderRig.root.rotation.y = -Math.PI / 2;
  barGroup.add(bartenderRig.root);

  const cocktailGroup = new THREE.Group();
  cocktailGroup.position.set(-1.38, 1.2, -0.35);
  cocktailGroup.visible = false;
  const cupMat = track(new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.22 }));
  const cupStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.015, 0.05, 0.08, 10)), counterTopMat);
  cupStem.position.y = 0.04;
  const cupBowl = new THREE.Mesh(track(new THREE.ConeGeometry(0.095, 0.14, 12)), cupMat);
  cupBowl.rotation.x = Math.PI;
  cupBowl.position.y = 0.15;
  const straw = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 8)), lanternBulbMat);
  straw.position.set(0.03, 0.22, 0);
  straw.rotation.z = -0.3;
  cocktailGroup.add(cupStem, cupBowl, straw);
  barGroup.add(cocktailGroup);

  const barHit = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.2, 2.2, 4.4)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  barHit.position.set(-0.45, 1.15, 0);
  barHit.userData.interactive = {
    type: 'sochi_bar',
    label: 'Пляжный бар (заказать коктейль)',
  } as InteractiveTarget;
  clickables.push(barHit);
  barGroup.add(barHit);
  group.add(barGroup);

  // =========================================================================
  // 9. TWO-STORY GRAND RESORT HOTEL «ЮЖНЫЙ БЕРЕГ» + RESTAURANT «ПРИБОЙ»
  // =========================================================================
  const hotelGroup = new THREE.Group();
  const hWallMat = track(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.78 }));
  const hInnerWallMat = track(new THREE.MeshStandardMaterial({ color: 0xfaf5e8, roughness: 0.84 }));
  const shingleTex = track(createRoofShingleTexture('#9a3412', 8, 3, maxAnisotropy));
  const shingleBump = track(createRoofShingleBumpTexture(8, 3, maxAnisotropy));
  const hRoofMat = track(
    new THREE.MeshStandardMaterial({
      map: shingleTex,
      bumpMap: shingleBump,
      bumpScale: 0.045,
      roughness: 0.72,
    }),
  );
  const hTrimMat = track(new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.72 }));
  const hDoorMat = track(new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.65 }));
  const hGoldMat = track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.55, roughness: 0.32 }));
  const hTileTex = track(createHotelTileTexture(maxAnisotropy));
  const hTileBump = track(createHotelTileBumpTexture(maxAnisotropy));
  const hFloorMat = track(
    new THREE.MeshStandardMaterial({
      map: hTileTex,
      bumpMap: hTileBump,
      bumpScale: 0.025,
      roughness: 0.42,
      metalness: 0.05,
    }),
  );
  const hCeilingMat = track(new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.82 }));
  const hGlassMat = track(
    new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide }),
  );
  const hCarpetMat = track(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.88 }));

  const suiteFloor = new THREE.Mesh(track(new THREE.BoxGeometry(25.0, 0.14, 13.0)), hFloorMat);
  suiteFloor.position.set(-1.0, 0.05, 23.0);
  hotelGroup.add(suiteFloor);

  const addSecondSlab = (minX: number, maxX: number, minZ: number, maxZ: number) => {
    const m = new THREE.Mesh(track(new THREE.BoxGeometry(maxX - minX, 0.18, maxZ - minZ)), hFloorMat);
    m.position.set((minX + maxX) * 0.5, 3.33, (minZ + maxZ) * 0.5);
    hotelGroup.add(m);
  };
  addSecondSlab(-13.6, 1.1, 16.4, 29.6);
  addSecondSlab(3.3, 11.6, 16.4, 29.6);
  addSecondSlab(1.1, 3.3, 16.4, 18.9);
  addSecondSlab(1.1, 3.3, 23.05, 29.6);

  const upperCeiling = new THREE.Mesh(track(new THREE.BoxGeometry(25.2, 0.18, 13.2)), hCeilingMat);
  upperCeiling.position.set(-1.0, 6.54, 23.0);

  const gableShape = new THREE.Shape();
  gableShape.moveTo(-6.6, 0);
  gableShape.lineTo(0, 2.35);
  gableShape.lineTo(6.6, 0);
  gableShape.closePath();
  const gableGeo = track(new THREE.ExtrudeGeometry(gableShape, { depth: 25.2, bevelEnabled: false }));
  gableGeo.translate(0, 0, -12.6);
  const gableMesh = new THREE.Mesh(gableGeo, hWallMat);
  gableMesh.rotation.y = Math.PI / 2;
  gableMesh.position.set(-1.0, 6.63, 23.0);

  const roofShellShape = new THREE.Shape();
  roofShellShape.moveTo(-7.15, -0.18);
  roofShellShape.lineTo(0, 2.65);
  roofShellShape.lineTo(7.15, -0.18);
  roofShellShape.lineTo(6.85, -0.35);
  roofShellShape.lineTo(0, 2.32);
  roofShellShape.lineTo(-6.85, -0.35);
  roofShellShape.closePath();
  const roofShellGeo = track(new THREE.ExtrudeGeometry(roofShellShape, { depth: 26.0, bevelEnabled: false }));
  roofShellGeo.translate(0, 0, -13.0);
  const roofMesh = new THREE.Mesh(roofShellGeo, hRoofMat);
  roofMesh.rotation.y = Math.PI / 2;
  roofMesh.position.set(-1.0, 6.63, 23.0);
  hotelGroup.add(upperCeiling, gableMesh, roofMesh);

  // Exterior Architectural Trim: Corner Pilasters, Floor Moldings & Cantilevered Sea-View Balconies!
  const corniceBand = new THREE.Mesh(track(new THREE.BoxGeometry(25.6, 0.24, 13.55)), hTrimMat);
  corniceBand.position.set(-1.0, 6.55, 23.0);
  const f2BalconyDeck = new THREE.Mesh(track(new THREE.BoxGeometry(24.6, 0.16, 1.35)), hFloorMat);
  f2BalconyDeck.position.set(-1.0, 3.36, 15.85);
  const f2BalconyRailTop = new THREE.Mesh(track(new THREE.BoxGeometry(24.6, 0.08, 0.1)), hGoldMat);
  f2BalconyRailTop.position.set(-1.0, 4.34, 15.22);
  const f2BalconyGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(24.4, 0.88)), hGlassMat);
  f2BalconyGlass.position.set(-1.0, 3.88, 15.22);
  hotelGroup.add(corniceBand, f2BalconyDeck, f2BalconyRailTop, f2BalconyGlass);
  for (let bx = -13.2; bx <= 11.4; bx += 2.46) {
    const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 0.96, 8)), hGoldMat);
    post.position.set(bx, 3.86, 15.22);
    hotelGroup.add(post);
  }

  // Recessed exterior window trim boxes on West/East flanks
  for (const wx of [-13.66, 11.66]) {
    for (const wz of [19.5, 23.2, 26.8]) {
      for (const wy of [1.75, 5.0]) {
        const wFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 1.48, 1.9)), hTrimMat);
        wFrame.position.set(wx, wy, wz);
        const wPane = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 1.24, 1.65)), distGlassMat);
        wPane.position.set(wx, wy, wz);
        hotelGroup.add(wFrame, wPane);
      }
    }
  }

  const numSteps = 16;
  const stairStartZ = 19.0;
  const stairEndZ = 23.0;
  const stepD = (stairEndZ - stairStartZ) / numSteps;
  const stepH = (3.42 - 0.12) / numSteps;
  for (let i = 0; i < numSteps; i++) {
    const topY = 0.12 + (i + 1) * stepH;
    const h = topY - 0.12;
    const stZ = stairStartZ + (i + 0.5) * stepD;
    const stepBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.96, h, stepD + 0.01)), hTrimMat);
    stepBase.position.set(2.2, 0.12 + h * 0.5, stZ);
    const stepCarpet = new THREE.Mesh(track(new THREE.BoxGeometry(1.25, 0.025, stepD + 0.01)), hCarpetMat);
    stepCarpet.position.set(2.2, topY + 0.012, stZ);
    hotelGroup.add(stepBase, stepCarpet);
  }
  // Tubular stairwell rails
  const railW = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.96, 4.15)), hTrimMat);
  railW.position.set(1.12, 3.9, 20.98);
  const railN = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 0.96, 0.08)), hTrimMat);
  railN.position.set(2.2, 3.9, 18.92);
  const railE = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.96, 4.15)), hTrimMat);
  railE.position.set(3.28, 3.9, 20.98);
  hotelGroup.add(railW, railN, railE);

  const addWall = (floor: 1 | 2, minX: number, maxX: number, minZ: number, maxZ: number, mat = hWallMat) => {
    const w = Math.max(0.24, maxX - minX);
    const d = Math.max(0.24, maxZ - minZ);
    const h = floor === 1 ? 3.16 : 3.08;
    const cy = floor === 1 ? 1.66 : 4.96;
    const m = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set((minX + maxX) * 0.5, cy, (minZ + maxZ) * 0.5);
    hotelGroup.add(m);
  };

  const doorSpecs: SochiDoorSpec[] = [];
  const doorPivots: { pivot: THREE.Group; targetAngle: number; currentAngle: number }[] = [];

  const addRoomDoor = (
    floor: 1 | 2,
    axis: 'x' | 'z',
    hingeX: number,
    hingeZ: number,
    width: number,
    roomNumber: string,
    plaqueRotY: number,
  ) => {
    const idx = doorSpecs.length;
    const baseY = floor === 1 ? 0.12 : 3.42;
    const doorH = 2.28;

    const lintelH = (floor === 1 ? 3.16 : 3.08) - doorH;
    const lintelY = baseY + doorH + lintelH * 0.5;
    const lintel = new THREE.Mesh(
      track(
        new THREE.BoxGeometry(
          axis === 'x' ? width + 0.1 : 0.28,
          lintelH + 0.05,
          axis === 'z' ? width + 0.1 : 0.28,
        ),
      ),
      hInnerWallMat,
    );
    lintel.position.set(
      axis === 'x' ? hingeX + width * 0.5 : hingeX,
      lintelY,
      axis === 'z' ? hingeZ + width * 0.5 : hingeZ,
    );
    hotelGroup.add(lintel);

    const pTex = track(createDoorPlaqueTexture(roomNumber));
    const pMat = track(new THREE.MeshBasicMaterial({ map: pTex }));
    const plaque = new THREE.Mesh(track(new THREE.PlaneGeometry(0.68, 0.34)), pMat);
    plaque.position.set(
      axis === 'x' ? hingeX + width * 0.5 : hingeX + (plaqueRotY > 0 ? 0.16 : -0.16),
      baseY + 2.66,
      axis === 'z' ? hingeZ + width * 0.5 : hingeZ + (Math.abs(plaqueRotY) > 1 ? -0.16 : 0.16),
    );
    plaque.rotation.y = plaqueRotY;
    hotelGroup.add(plaque);

    const pivot = new THREE.Group();
    pivot.position.set(hingeX, baseY, hingeZ);
    const leaf = new THREE.Mesh(
      track(new THREE.BoxGeometry(axis === 'x' ? width : 0.1, doorH, axis === 'z' ? width : 0.1)),
      hDoorMat,
    );
    leaf.position.set(axis === 'x' ? width * 0.5 : 0, doorH * 0.5, axis === 'z' ? width * 0.5 : 0);

    const handleA = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.025, 0.12, 4, 6)), hGoldMat);
    handleA.rotation.z = Math.PI / 2;
    handleA.position.set(axis === 'x' ? width - 0.18 : 0, 1.05, axis === 'z' ? width - 0.18 : 0);

    const hit = new THREE.Mesh(
      track(new THREE.BoxGeometry(axis === 'x' ? width : 0.55, doorH, axis === 'z' ? width : 0.55)),
      track(new THREE.MeshBasicMaterial({ visible: false })),
    );
    hit.position.copy(leaf.position);
    const label = `Дверь номера ${roomNumber} (открыть/закрыть)`;
    hit.userData.interactive = {
      type: 'sochi_door',
      index: idx,
      label,
    } as InteractiveTarget;
    clickables.push(hit);

    pivot.add(leaf, handleA, hit);
    hotelGroup.add(pivot);

    doorPivots.push({ pivot, targetAngle: 0, currentAngle: 0 });
    doorSpecs.push({
      floor,
      minX: axis === 'x' ? hingeX : hingeX - 0.14,
      maxX: axis === 'x' ? hingeX + width : hingeX + 0.14,
      minZ: axis === 'z' ? hingeZ : hingeZ - 0.14,
      maxZ: axis === 'z' ? hingeZ + width : hingeZ + 0.14,
      label,
    });
  };

  addWall(1, -13.5, 11.5, 29.38, 29.64);
  addWall(1, -13.63, -13.37, 16.5, 29.5);
  addWall(1, 11.37, 11.63, 16.5, 29.5);

  addWall(1, -13.5, -2.4, 16.38, 16.62);
  const restFrontBot = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 0.92, 0.24)), hWallMat);
  restFrontBot.position.set(3.2, 0.52, 16.5);
  const restFrontTop = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 0.68, 0.24)), hWallMat);
  restFrontTop.position.set(3.2, 2.9, 16.5);
  const restFrontPilL = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 1.64, 0.24)), hWallMat);
  restFrontPilL.position.set(0.68, 1.78, 16.5);
  const restFrontPilR = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 1.64, 0.24)), hWallMat);
  restFrontPilR.position.set(5.72, 1.78, 16.5);
  const restWinGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(4.5, 1.64)), hGlassMat);
  restWinGlass.position.set(3.2, 1.78, 16.5);
  hotelGroup.add(restFrontBot, restFrontTop, restFrontPilL, restFrontPilR, restWinGlass);
  addWall(1, 8.4, 11.5, 16.38, 16.62);

  const lobbyLintel = new THREE.Mesh(track(new THREE.BoxGeometry(2.9, 0.72, 0.28)), hWallMat);
  lobbyLintel.position.set(-1.0, 2.88, 16.5);
  const restLintel = new THREE.Mesh(track(new THREE.BoxGeometry(2.5, 0.72, 0.28)), hWallMat);
  restLintel.position.set(7.2, 2.88, 16.5);
  const porticoCanopy = new THREE.Mesh(track(new THREE.BoxGeometry(4.3, 0.22, 1.75)), hTrimMat);
  porticoCanopy.position.set(-1.0, 3.08, 15.8);
  [-2.65, 0.65].forEach((px) => {
    const colBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.26, 0.24, 14)), hWallMat);
    colBase.position.set(px, 0.18, 15.35);
    const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.15, 0.18, 2.7, 14)), hWallMat);
    col.position.set(px, 1.62, 15.35);
    const colCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.25, 0.16, 0.22, 14)), hWallMat);
    colCap.position.set(px, 2.98, 15.35);
    hotelGroup.add(colBase, col, colCap);
  });
  const redRunner = new THREE.Mesh(track(new THREE.BoxGeometry(1.85, 0.025, 8.2)), hCarpetMat);
  redRunner.position.set(-1.0, 0.13, 19.6);
  hotelGroup.add(lobbyLintel, restLintel, porticoCanopy, redRunner);

  const hotelSignTex = track(createSignTexture('ОТЕЛЬ «ЮЖНЫЙ БЕРЕГ»', '2 ЭТАЖА · РЕСЕПШЕН · ЛЮКСЫ', '#1e293b', '#f59e0b', '#fde047'));
  const hotelSignMat = track(new THREE.MeshBasicMaterial({ map: hotelSignTex }));
  const hotelSign = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 0.92, 0.16)), [
    ironMat, ironMat, ironMat, ironMat, hotelSignMat, hotelSignMat,
  ]);
  hotelSign.position.set(-1.0, 4.78, 15.22);

  const restSignTex = track(createSignTexture('РЕСТОРАН «ПРИБОЙ»', 'ШВЕДСКИЙ СТОЛ И ШАШЛЫК', '#1e293b', '#fb7185', '#fef08a'));
  const restSignMat = track(new THREE.MeshBasicMaterial({ map: restSignTex }));
  const restSign = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 0.56, 0.14)), [
    ironMat, ironMat, ironMat, ironMat, restSignMat, restSignMat,
  ]);
  restSign.position.set(7.2, 2.88, 16.3);
  hotelGroup.add(hotelSign, restSign);

  addWall(1, -6.12, -5.88, 16.5, 22.0, hInnerWallMat);
  addWall(1, -13.5, -10.5, 21.88, 22.12, hInnerWallMat);
  addWall(1, -9.1, -6.0, 21.88, 22.12, hInnerWallMat);
  addRoomDoor(1, 'x', -10.5, 22.0, 1.4, '101', 0);
  addWall(1, 3.38, 3.62, 18.8, 29.5, hInnerWallMat);
  addWall(1, 3.5, 11.5, 25.88, 26.12, hInnerWallMat);

  addWall(1, -13.5, -11.2, 24.28, 24.52, hInnerWallMat);
  addWall(1, -9.8, -5.5, 24.28, 24.52, hInnerWallMat);
  addWall(1, -4.1, 0.0, 24.28, 24.52, hInnerWallMat);
  addWall(1, 1.4, 3.5, 24.28, 24.52, hInnerWallMat);
  addRoomDoor(1, 'x', -11.2, 24.4, 1.4, '104', Math.PI);
  addRoomDoor(1, 'x', -5.5, 24.4, 1.4, '102', Math.PI);
  addRoomDoor(1, 'x', 0.0, 24.4, 1.4, '103', Math.PI);
  addWall(1, -7.92, -7.68, 24.4, 29.5, hInnerWallMat);
  addWall(1, -2.32, -2.08, 24.4, 29.5, hInnerWallMat);

  addWall(2, -13.5, 11.5, 29.38, 29.64);
  addWall(2, -13.63, -13.37, 16.5, 29.5);
  addWall(2, 11.37, 11.63, 16.5, 29.5);

  const f2Parapet = new THREE.Mesh(track(new THREE.BoxGeometry(25.0, 1.02, 0.24)), hWallMat);
  f2Parapet.position.set(-1.0, 3.93, 16.5);
  const f2TopBeam = new THREE.Mesh(track(new THREE.BoxGeometry(25.0, 0.56, 0.24)), hWallMat);
  f2TopBeam.position.set(-1.0, 6.22, 16.5);
  const f2PanGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(24.4, 1.5)), hGlassMat);
  f2PanGlass.position.set(-1.0, 5.19, 16.5);
  hotelGroup.add(f2Parapet, f2TopBeam, f2PanGlass);
  [-13.4, -7.2, -1.0, 5.2, 11.4].forEach((px) => {
    const col = new THREE.Mesh(track(new THREE.BoxGeometry(0.35, 3.08, 0.3)), hWallMat);
    col.position.set(px, 4.96, 16.5);
    hotelGroup.add(col);
  });

  addWall(2, -13.5, -10.2, 24.28, 24.52, hInnerWallMat);
  addWall(2, -8.8, -2.0, 24.28, 24.52, hInnerWallMat);
  addWall(2, -0.6, 6.5, 24.28, 24.52, hInnerWallMat);
  addWall(2, 7.9, 11.5, 24.28, 24.52, hInnerWallMat);
  addRoomDoor(2, 'x', -10.2, 24.4, 1.4, '201', Math.PI);
  addRoomDoor(2, 'x', -2.0, 24.4, 1.4, '202', Math.PI);
  addRoomDoor(2, 'x', 6.5, 24.4, 1.4, '203', Math.PI);
  addWall(2, -5.32, -5.08, 24.4, 29.5, hInnerWallMat);
  addWall(2, 3.08, 3.32, 24.4, 29.5, hInnerWallMat);

  // Reception Zone + 3D Receptionist
  const recDeskMat = track(new THREE.MeshStandardMaterial({ color: 0x5c2b14, roughness: 0.6 }));
  const recMarbleMat = track(new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.25 }));
  const recDesk = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 1.05, 2.7)), recDeskMat);
  recDesk.position.set(-3.15, 0.64, 19.8);
  const recDeskTop = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.08, 2.85)), recMarbleMat);
  recDeskTop.position.set(-3.15, 1.18, 19.8);
  const recBell = new THREE.Mesh(track(new THREE.SphereGeometry(0.08, 10, 8)), hGoldMat);
  recBell.scale.set(1, 0.65, 1);
  recBell.position.set(-2.9, 1.25, 19.35);
  const keyRack = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 1.35, 1.9)), hTrimMat);
  keyRack.position.set(-5.78, 1.75, 19.8);
  const recMon = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.34, 0.5)), ironMat);
  recMon.position.set(-3.2, 1.42, 20.25);

  const recSignTex = track(createSignTexture('РЕСЕПШЕН', 'КЛЮЧИ И БРОНЬ 2 ЭТАЖА', '#1e293b', '#f59e0b', '#fef08a'));
  const recSignMat = track(new THREE.MeshBasicMaterial({ map: recSignTex }));
  const recSign = new THREE.Mesh(track(new THREE.PlaneGeometry(1.8, 0.45)), recSignMat);
  recSign.position.set(-5.66, 2.65, 19.8);
  recSign.rotation.y = Math.PI / 2;

  const recRig = createHumanoid(
    charLib,
    {
      role: 'receptionist',
      female: true,
      topColor: 0x881337,
      bottomColor: 0x1e293b,
      hairStyle: 'bun',
      seed: 31,
    },
    track,
  );
  recRig.root.position.set(-4.05, 0.12, 19.8);
  recRig.root.rotation.y = Math.PI / 2;

  const sofaMat = track(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.82 }));
  const lobbySofa = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.24, 1.68, 6, 12)), sofaMat);
  lobbySofa.rotation.z = Math.PI / 2;
  lobbySofa.position.set(1.5, 0.35, 17.45);
  const lobbySofaBack = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.14, 1.78, 6, 10)), sofaMat);
  lobbySofaBack.rotation.z = Math.PI / 2;
  lobbySofaBack.position.set(1.5, 0.68, 17.12);

  const luggageCart = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, 0.14, 0.65)), hGoldMat);
  luggageCart.position.set(-1.8, 0.22, 23.0);
  const suitcase = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 0.42, 0.35)), hTrimMat);
  suitcase.position.set(-1.8, 0.5, 23.0);

  const recHit = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.2, 2.0, 3.0)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  recHit.position.set(-3.45, 1.08, 19.8);
  recHit.userData.interactive = {
    type: 'sochi_reception',
    label: 'Ресепшен (поговорить с администратором)',
  } as InteractiveTarget;
  clickables.push(recHit);
  hotelGroup.add(
    recDesk, recDeskTop, recBell, keyRack, recMon, recSign, recRig.root, lobbySofa, lobbySofaBack, luggageCart, suitcase, recHit,
  );

  // Restaurant «ПРИБОЙ» + 3D Chef
  const buffetBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.15, 0.95, 5.4)), recDeskMat);
  buffetBase.position.set(9.45, 0.58, 21.2);
  const buffetTop = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, 0.08, 5.55)), recMarbleMat);
  buffetTop.position.set(9.45, 1.09, 21.2);
  hotelGroup.add(buffetBase, buffetTop);

  [-1.8, -0.6, 0.6, 1.8].forEach((tz, ti) => {
    const tray = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 0.12, 0.72)), chromeMat);
    tray.position.set(9.45, 1.19, 21.2 + tz);
    const foodMat = track(
      new THREE.MeshStandardMaterial({ color: [0xd97706, 0xef4444, 0x22c55e, 0xfacc15][ti], roughness: 0.6 }),
    );
    const food = new THREE.Mesh(track(new THREE.SphereGeometry(0.24, 10, 8)), foodMat);
    food.scale.set(0.95, 0.36, 1.2);
    food.position.set(9.45, 1.24, 21.2 + tz);
    hotelGroup.add(tray, food);
  });

  const chefRig = createHumanoid(
    charLib,
    {
      role: 'chef',
      female: false,
      topColor: 0xffffff,
      bottomColor: 0x1e293b,
      accentColor: 0x334155,
      seed: 44,
    },
    track,
  );
  chefRig.root.position.set(10.45, 0.12, 21.2);
  chefRig.root.rotation.y = -Math.PI / 2;

  const restHit = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.4, 2.0, 5.6)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  restHit.position.set(9.8, 1.1, 21.2);
  restHit.userData.interactive = {
    type: 'sochi_restaurant',
    label: 'Ресторан (заказать курортный обед)',
  } as InteractiveTarget;
  clickables.push(restHit);
  hotelGroup.add(chefRig.root, restHit);

  const addDiningTable = (tx: number, tz: number, yBase: number) => {
    const tGrp = new THREE.Group();
    tGrp.position.set(tx, yBase, tz);
    const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.18, 0.72, 10)), ironMat);
    leg.position.y = 0.36;
    const top = new THREE.Mesh(track(new THREE.CylinderGeometry(0.62, 0.62, 0.055, 16)), recMarbleMat);
    top.position.y = 0.75;
    const cloth = new THREE.Mesh(track(new THREE.CylinderGeometry(0.48, 0.48, 0.02, 16)), hCarpetMat);
    cloth.position.y = 0.79;
    const plateA = new THREE.Mesh(track(new THREE.CylinderGeometry(0.13, 0.11, 0.03, 12)), pillowMat);
    plateA.position.set(-0.26, 0.81, 0);
    const plateB = new THREE.Mesh(track(new THREE.CylinderGeometry(0.13, 0.11, 0.03, 12)), pillowMat);
    plateB.position.set(0.26, 0.81, 0);
    for (const cx of [-0.74, 0.74]) {
      const chSeat = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.2, 0.06, 12)), hTrimMat);
      chSeat.position.set(cx, 0.45, 0);
      const chLeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.06, 0.44, 8)), ironMat);
      chLeg.position.set(cx, 0.22, 0);
      tGrp.add(chSeat, chLeg);
    }
    tGrp.add(leg, top, cloth, plateA, plateB);
    hotelGroup.add(tGrp);
  };
  [
    [5.2, 19.2, 0.12],
    [7.4, 19.2, 0.12],
    [5.2, 22.8, 0.12],
    [7.4, 22.8, 0.12],
    [5.5, 14.9, 0.12],
    [8.8, 14.9, 0.12],
  ].forEach(([tx, tz, ty]) => addDiningTable(tx, tz, ty));

  // Furnished Rooms
  const hSheetMat = track(new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.78 }));
  const hThrowA = track(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.72 }));
  const hThrowB = track(new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.72 }));
  const hThrowVip = track(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.68 }));

  const addResortBed = (
    bx: number,
    baseY: number,
    bz: number,
    rotY: number,
    width: number,
    throwMat: THREE.Material,
    isInteractiveBed: boolean,
  ) => {
    const bGrp = new THREE.Group();
    bGrp.position.set(bx, baseY, bz);
    bGrp.rotation.y = rotY;
    const frame = new THREE.Mesh(track(new THREE.BoxGeometry(width, 0.34, 2.2)), hTrimMat);
    frame.position.y = 0.17;
    const headboard = new THREE.Mesh(track(new THREE.BoxGeometry(width + 0.1, 1.05, 0.14)), isInteractiveBed ? hGoldMat : hTrimMat);
    headboard.position.set(0, 0.56, 1.08);
    const mattress = new THREE.Mesh(track(new THREE.BoxGeometry(width - 0.14, 0.24, 2.04)), hSheetMat);
    mattress.position.y = 0.44;
    const blanket = new THREE.Mesh(track(new THREE.BoxGeometry(width - 0.1, 0.255, 1.2)), throwMat);
    blanket.position.set(0, 0.45, -0.38);
    const pil = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.08, Math.min(0.42, width * 0.26), 6, 8)), hSheetMat);
    pil.rotation.z = Math.PI / 2;
    pil.position.set(-width * 0.2, 0.6, 0.74);
    bGrp.add(frame, headboard, mattress, blanket, pil);
    if (width >= 1.5) {
      const pil2 = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.08, Math.min(0.42, width * 0.26), 6, 8)), hSheetMat);
      pil2.rotation.z = Math.PI / 2;
      pil2.position.set(width * 0.2, 0.6, 0.74);
      bGrp.add(pil2);
    }
    if (isInteractiveBed) {
      const bedHit = new THREE.Mesh(
        track(new THREE.BoxGeometry(width + 0.2, 1.2, 2.3)),
        track(new THREE.MeshBasicMaterial({ visible: false })),
      );
      bedHit.position.y = 0.6;
      bedHit.userData.interactive = {
        type: 'sochi_bed',
        label: 'VIP-кровать люкса (поспать)',
      } as InteractiveTarget;
      clickables.push(bedHit);
      bGrp.add(bedHit);
    }
    hotelGroup.add(bGrp);
  };

  addResortBed(-11.8, 0.12, 18.2, Math.PI / 2, 1.45, hThrowA, false);
  const tv101 = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.7, 1.25)), ironMat);
  tv101.position.set(-6.18, 1.55, 19.2);
  hotelGroup.add(tv101);

  addResortBed(-12.2, 0.12, 27.9, 0, 1.15, hThrowB, false);
  addResortBed(-9.1, 0.12, 27.9, 0, 1.15, hThrowB, false);

  addResortBed(-6.2, 0.12, 27.8, 0, 1.55, hThrowA, false);
  const ward102 = new THREE.Mesh(track(new THREE.BoxGeometry(0.75, 2.1, 1.5)), hTrimMat);
  ward102.position.set(-2.75, 1.17, 27.5);
  hotelGroup.add(ward102);

  addResortBed(0.8, 0.12, 27.9, 0, 2.05, hThrowVip, true);
  const vipRug = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.02, 2.6)), hCarpetMat);
  vipRug.position.set(0.65, 0.13, 26.8);
  const vipWardrobe = new THREE.Mesh(track(new THREE.BoxGeometry(0.75, 2.15, 1.6)), hTrimMat);
  vipWardrobe.position.set(2.9, 1.2, 26.2);
  hotelGroup.add(vipRug, vipWardrobe);

  addResortBed(-11.2, 3.42, 27.8, 0, 1.65, hThrowA, false);
  const ward201 = new THREE.Mesh(track(new THREE.BoxGeometry(0.75, 2.1, 1.5)), hTrimMat);
  ward201.position.set(-5.85, 4.48, 27.5);

  addResortBed(-1.2, 3.42, 27.9, 0, 2.05, hThrowVip, true);
  const f2VipRug = new THREE.Mesh(track(new THREE.BoxGeometry(3.6, 0.02, 2.6)), hCarpetMat);
  f2VipRug.position.set(-1.1, 3.43, 26.8);
  const ward202 = new THREE.Mesh(track(new THREE.BoxGeometry(0.75, 2.1, 1.5)), hTrimMat);
  ward202.position.set(2.55, 4.48, 27.2);

  addResortBed(6.2, 3.42, 27.8, 0, 1.25, hThrowB, false);
  addResortBed(9.5, 3.42, 27.8, 0, 1.25, hThrowB, false);

  [-9.5, -3.5, 6.2].forEach((lx) => {
    const sf = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.24, 1.72, 6, 10)), sofaMat);
    sf.rotation.z = Math.PI / 2;
    sf.position.set(lx, 3.64, 18.8);
    const sfBack = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.14, 1.82, 6, 10)), sofaMat);
    sfBack.rotation.z = Math.PI / 2;
    sfBack.position.set(lx, 3.96, 19.12);
    const cTbl = new THREE.Mesh(track(new THREE.CylinderGeometry(0.45, 0.45, 0.36, 14)), recMarbleMat);
    cTbl.position.set(lx, 3.6, 17.65);
    hotelGroup.add(sf, sfBack, cTbl);
  });
  hotelGroup.add(ward201, f2VipRug, ward202);

  [
    [-1.5, 2.9, 19.8],
    [7.4, 2.9, 21.0],
    [-7.0, 2.9, 24.5],
    [-8.0, 6.0, 20.5],
    [0.0, 6.0, 20.5],
    [7.0, 6.0, 20.5],
  ].forEach(([lx, ly, lz]) => {
    const lgt = new THREE.PointLight(0xffd79e, 1.1, 14, 1.3);
    lgt.position.set(lx, ly, lz);
    hotelGroup.add(lgt);
  });
  group.add(hotelGroup);

  // =========================================================================
  // 10. TRANSFER GATE «ВОКЗАЛ ⇄ СОЧИ» (x = -19.5, z = 14.2)
  // =========================================================================
  const retGroup = new THREE.Group();
  retGroup.position.set(-19.5, 0.12, 14.2);
  const retPoleL = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 10)), ironMat);
  retPoleL.position.set(-0.95, 1.2, 0);
  const retPoleR = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 10)), ironMat);
  retPoleR.position.set(0.95, 1.2, 0);
  const retSignTex = track(createSignTexture('ТРАНСФЕР НА СТАНЦИЮ', 'НАЖМИТЕ ДЛЯ ВОЗВРАТА', '#0f172a', '#10b981', '#34d399'));
  const retSignMat = track(new THREE.MeshBasicMaterial({ map: retSignTex }));
  const retBoard = new THREE.Mesh(track(new THREE.BoxGeometry(2.15, 0.68, 0.12)), [
    ironMat, ironMat, ironMat, ironMat, retSignMat, retSignMat,
  ]);
  retBoard.position.set(0, 2.18, 0);
  const retHit = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.3, 2.5, 0.9)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  retHit.position.y = 1.25;
  retHit.userData.interactive = {
    type: 'sochi_return',
    label: 'Трансфер (вернуться к переезду)',
  } as InteractiveTarget;
  clickables.push(retHit);
  retGroup.add(retPoleL, retPoleR, retBoard, retHit);
  group.add(retGroup);

  // =========================================================================
  // 11. STYLIZED 3D RESORT CROWD (~58 ACTORS) + OVERHEAD SPEECH BUBBLES
  // =========================================================================
  const resortStyles = [
    { role: 'vacationer' as const, female: false, top: 0xf43f5e, bot: 0x1e3a8a },
    { role: 'vacationer' as const, female: true, top: 0x06b6d4, bot: 0xf8fafc },
    { role: 'vacationer' as const, female: false, top: 0x10b981, bot: 0x334155 },
    { role: 'swim' as const, female: true, top: 0xfb7185, bot: 0xfb7185 },
    { role: 'vacationer' as const, female: false, top: 0xf59e0b, bot: 0x0f172a },
    { role: 'vacationer' as const, female: true, top: 0x6366f1, bot: 0x475569 },
    { role: 'swim' as const, female: false, top: 0x0ea5e9, bot: 0x0ea5e9 },
    { role: 'vacationer' as const, female: true, top: 0xef4444, bot: 0xf8fafc },
    { role: 'swim' as const, female: false, top: 0xef4444, bot: 0x0ea5e9 },
    { role: 'swim' as const, female: true, top: 0x22c55e, bot: 0x22c55e },
  ];

  interface CrowdActor {
    rig: HumanoidRig;
    mode: 'walkX' | 'walkZ' | 'swim' | 'sit' | 'volley' | 'idle';
    minVal: number;
    maxVal: number;
    speed: number;
    dir: number;
    groundY: number;
    baseYaw: number;
    phase: number;
    hp: number;
    state: 'alive' | 'headless' | 'gore';
    stateTimer: number;
  }

  const crowdActors: CrowdActor[] = [];

  const addResortPerson = (
    x: number,
    z: number,
    styleIdx: number,
    mode: CrowdActor['mode'],
    minVal = 0,
    maxVal = 0,
    speed = 0,
    groundY = 0,
    baseYaw = Math.PI,
  ) => {
    const st = resortStyles[styleIdx % resortStyles.length];
    const rig = createHumanoid(
      charLib,
      {
        role: st.role,
        female: st.female,
        topColor: st.top,
        bottomColor: st.bot,
        heightScale: 0.94 + ((crowdActors.length * 13) % 5) * 0.025,
        seed: crowdActors.length + styleIdx * 7,
      },
      track,
    );
    rig.root.position.set(x, groundY, z);
    rig.root.rotation.y = baseYaw;
    group.add(rig.root);

    crowdActors.push({
      rig,
      mode,
      minVal,
      maxVal,
      speed,
      dir: crowdActors.length % 2 === 0 ? 1 : -1,
      groundY,
      baseYaw,
      phase: crowdActors.length * 1.13,
      hp: 3,
      state: 'alive',
      stateTimer: 0,
    });
  };

  // Promenade walkers
  for (let i = 0; i < 14; i++) {
    addResortPerson(-18 + i * 2.8, 13.4 + (i % 3) * 0.72, i % 8, 'walkX', -21.5, 21.5, 1.05 + (i % 4) * 0.22, 0.12);
  }
  // Pier walkers (pier deck top is ~0.50m)
  [-14.3, -13.6, -14.2, -13.7].forEach((px, i) => {
    addResortPerson(px, -3 - i * 3.5, (i + 2) % 8, 'walkZ', -16.2, -0.5, 0.88 + i * 0.1, 0.5);
  });
  // Swimmers genuinely immersed in the Black Sea (y = -0.06 water surface) + soft surface splash rings
  const swimRippleGeo = track(new THREE.RingGeometry(0.32, 0.54, 18));
  swimRippleGeo.rotateX(-Math.PI / 2);
  const swimRippleMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf0f9ff,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  );
  const swimRipples: { mesh: THREE.Mesh; phase: number }[] = [];
  [-17.5, -9.2, -4.5, 1.8, 7.6, 13.5].forEach((sx, i) => {
    const sz = -2.2 - (i % 3) * 1.1;
    addResortPerson(sx, sz, 8 + (i % 2), 'swim', 0, 0, 0, -0.06, (i % 2 === 0 ? 1 : -1) * 0.8);
    const rip = new THREE.Mesh(swimRippleGeo, swimRippleMat);
    rip.position.set(sx, -0.03, sz);
    group.add(rip);
    swimRipples.push({ mesh: rip, phase: i * 1.15 });
  });
  // Volleyball players facing each other across the net
  [
    [-20.3, 4.7, 0],
    [-18.1, 4.9, 0],
    [-20.1, 8.8, Math.PI],
    [-18.0, 8.7, Math.PI],
  ].forEach(([vx, vz, vyaw], i) => {
    addResortPerson(vx, vz, (i + 1) % 8, 'volley', 0, 0, 0, 0.0, vyaw);
  });
  // Beach strollers/sunbathers
  [
    [-10.2, 4.1],
    [-5.8, 3.6],
    [-2.0, 8.9],
    [2.1, 4.2],
    [6.1, 8.8],
    [9.8, 3.8],
    [13.4, 4.5],
    [-15.8, 9.6],
  ].forEach(([bx, bz], i) => {
    addResortPerson(bx, bz, (i + 3) % 8, 'idle', 0, 0, 0, 0.0, Math.PI + ((i % 5) - 2) * 0.45);
  });
  // Beach bar stool sitters (stools at world x=14.98, z=7.2/8.4/9.6, seat top y=0.835) + standing patrons clear behind them
  [
    [14.98, 7.2],
    [14.98, 8.4],
    [14.98, 9.6],
  ].forEach(([bx, bz], i) => {
    addResortPerson(bx, bz, (i + 4) % 8, 'sit', 0, 0, 0, 0.835, Math.PI * 0.5);
  });
  [
    [13.85, 7.65],
    [13.9, 9.25],
  ].forEach(([bx, bz], i) => {
    addResortPerson(bx, bz, (i + 7) % 8, 'idle', 0, 0, 0, 0.0, Math.PI * 0.5 + (i === 0 ? 0.18 : -0.18));
  });
  // Restaurant guests seated cleanly on dining chairs (chair seat top y = 0.12 + 0.45 + 0.03 = 0.60)
  [
    [4.46, 19.2, Math.PI * 0.5],
    [5.94, 19.2, -Math.PI * 0.5],
    [8.14, 19.2, -Math.PI * 0.5],
    [4.46, 22.8, Math.PI * 0.5],
    [6.66, 22.8, Math.PI * 0.5],
    [4.76, 14.9, Math.PI * 0.5],
    [9.54, 14.9, -Math.PI * 0.5],
  ].forEach(([rx, rz, ryaw], i) => {
    addResortPerson(rx, rz, (i + 1) % 8, 'sit', 0, 0, 0, 0.6, ryaw);
  });
  // Hotel Floor 1 Lobby & Corridor Guests (floor y = 0.12)
  [
    [-1.6, 19.5],
    [-2.1, 20.6],
    [0.2, 17.6],
    [-7.5, 23.2],
    [-3.6, 23.1],
  ].forEach(([hx, hz], i) => {
    addResortPerson(hx, hz, (i + 5) % 8, 'idle', 0, 0, 0, 0.12, -Math.PI * 0.4);
  });
  // Hotel Floor 2 Sky Lounge & Hallway Guests (floor y = 3.42)
  [
    [-10.2, 17.5],
    [-7.4, 21.8],
    [-2.8, 17.4],
    [4.8, 22.2],
    [8.6, 17.6],
  ].forEach(([hx, hz], i) => {
    addResortPerson(hx, hz, (i + 2) % 8, 'idle', 0, 0, 0, 3.42, Math.PI);
  });

  // Floating Overhead Phrase Fragments
  const phraseList = [
    'Море просто супер!',
    'Кто за коктейлем?',
    'Жара +32 сегодня!',
    'Подавай мяч!',
    'Вкусно готовят!',
    'Пойдём купаться!',
    'Где мой шезлонг?',
    'Отличный загар!',
    'Номер люкс — класс!',
    'Чурчхела, горячая!',
    'Слышишь укулеле?',
    'В «Прибое» обед!',
    'Какой тёплый бриз!',
    'Вид со 2 этажа!',
  ];
  const phraseListEn = [
    'The sea is amazing!',
    'Who wants a cocktail?',
    'Hot +32°C today!',
    'Serve the ball!',
    'Delicious food here!',
    "Let's go swim!",
    'Where is my lounger?',
    'Awesome tan!',
    'VIP suite is awesome!',
    'Hot churchkhela!',
    'Hear that ukulele?',
    'Lunch at Priboy!',
    'Such a warm breeze!',
    'Great 2nd floor view!',
  ];
  const zombiePhraseList = ['М-м-м-р...', 'У-у-у-гх...', 'Мозги...', 'Грррхх...'];
  const zombiePhraseListEn = ['M-m-m-r...', 'U-u-ugh...', 'Braaains...', 'Grrrhh...'];
  const makeBubbleMats = (list: string[]) =>
    list.map((txt) =>
      track(
        new THREE.SpriteMaterial({
          map: track(createStylizedSpeechBubbleTexture(txt)),
          alphaTest: 0.08,
          transparent: true,
          depthWrite: false,
          fog: false,
        }),
      ),
    );
  const bubbleMats = makeBubbleMats(phraseList);
  const bubbleMatsEn = makeBubbleMats(phraseListEn);
  const zombieBubbleMats = makeBubbleMats(zombiePhraseList);
  const zombieBubbleMatsEn = makeBubbleMats(zombiePhraseListEn);

  interface SpeechSlot {
    sprite: THREE.Sprite;
    actorIdx: number;
    timer: number;
    duration: number;
    cooldown: number;
  }
  const speechSlots: SpeechSlot[] = [];
  for (let i = 0; i < 14; i++) {
    const sp = new THREE.Sprite(bubbleMats[i % bubbleMats.length]);
    sp.scale.set(1.65, 0.48, 1);
    sp.visible = false;
    group.add(sp);
    speechSlots.push({
      sprite: sp,
      actorIdx: (i * 4) % crowdActors.length,
      timer: (i % 5) * 0.85,
      duration: 2.8 + (i % 3) * 0.7,
      cooldown: 1.5 + (i % 4) * 0.8,
    });
  }

  // 3D Crimson Gore Splatter Particles (pooled for zero-GC shots in Sochi)
  const goreChunkGeo = track(new THREE.SphereGeometry(0.055, 6, 5));
  const goreChunkMatA = track(new THREE.MeshBasicMaterial({ color: 0xb91c1c }));
  const goreChunkMatB = track(new THREE.MeshBasicMaterial({ color: 0x7f1d1d }));
  const goreChunks: { mesh: THREE.Mesh; vel: THREE.Vector3; life: number; groundY: number }[] = [];
  for (let i = 0; i < 48; i++) {
    const gm = new THREE.Mesh(goreChunkGeo, i % 2 === 0 ? goreChunkMatA : goreChunkMatB);
    gm.visible = false;
    group.add(gm);
    goreChunks.push({ mesh: gm, vel: new THREE.Vector3(), life: 0, groundY: 0.04 });
  }
  let gorePoolIdx = 0;
  const spawnGoreBurst = (pos: THREE.Vector3, count: number, groundY: number) => {
    for (let i = 0; i < count; i++) {
      const g = goreChunks[gorePoolIdx % goreChunks.length];
      gorePoolIdx++;
      g.mesh.visible = true;
      g.mesh.position.copy(pos);
      g.mesh.scale.setScalar(0.75 + Math.random() * 0.9);
      g.vel.set(
        (Math.random() - 0.5) * 5.2,
        1.8 + Math.random() * 3.6,
        (Math.random() - 0.5) * 5.2,
      );
      g.life = 1.6 + Math.random() * 0.6;
      g.groundY = groundY;
    }
  };

  let zombieInvasionActive = false;
  let activeLanguage: Language = 'ru';
  const getActiveBubbleMats = () =>
    zombieInvasionActive
      ? activeLanguage === 'en'
        ? zombieBubbleMatsEn
        : zombieBubbleMats
      : activeLanguage === 'en'
        ? bubbleMatsEn
        : bubbleMats;
  const _rayClosest = new THREE.Vector3();
  const _actorTarget = new THREE.Vector3();

  scene.add(group);

  let cocktailTimer = 0;
  let barShakeTimer = 0;
  const cocktailPalette = [0xf43f5e, 0x22c55e, 0xfacc15, 0xf97316];
  let cocktailColorIdx = 0;

  const setDoorOpen = (index: number, open: boolean) => {
    const dp = doorPivots[index];
    if (dp) {
      dp.targetAngle = open ? 1.48 : 0;
    }
  };

  const setShellVisible = (index: number, visible: boolean) => {
    if (shellMeshes[index]) shellMeshes[index].visible = visible;
    if (shellHitBoxes[index]) shellHitBoxes[index].visible = visible;
  };

  const setLanguage = (lang: Language) => {
    activeLanguage = lang;
    const activeBubbles = getActiveBubbleMats();
    for (let i = 0; i < speechSlots.length; i++) {
      speechSlots[i].sprite.material = activeBubbles[i % activeBubbles.length];
    }
  };

  const setZombieInvasion = (enabled: boolean) => {
    zombieInvasionActive = enabled;
    bartenderRig.setZombieLook(enabled);
    recRig.setZombieLook(enabled);
    chefRig.setZombieLook(enabled);

    for (let i = 0; i < crowdActors.length; i++) {
      const a = crowdActors[i];
      a.hp = 3;
      a.state = 'alive';
      a.stateTimer = 0;
      a.rig.root.visible = true;
      a.rig.root.position.y = a.groundY;
      a.rig.root.rotation.y = a.baseYaw;
      a.rig.setZombieLook(enabled);
      a.rig.setHeadless(false);
      a.rig.setCollapsed(false);
    }
    const activeBubbles = getActiveBubbleMats();
    for (let i = 0; i < speechSlots.length; i++) {
      speechSlots[i].sprite.material = activeBubbles[i % activeBubbles.length];
    }
  };

  const shootZombie = (ray: THREE.Ray, oneShotKill: boolean): SochiZombieShotResult => {
    if (!zombieInvasionActive) return { hit: false, headshot: false, killed: false };
    let bestIdx = -1;
    let bestDist = Infinity;
    let bestHeadshot = false;
    let bestHitPos: THREE.Vector3 | undefined;

    for (let i = 0; i < crowdActors.length; i++) {
      const a = crowdActors[i];
      if (a.state !== 'alive') continue;
      const cx = a.rig.root.position.x;
      const cy =
        a.mode === 'swim'
          ? a.groundY + 0.25
          : a.mode === 'sit'
            ? a.groundY + 0.35
            : a.groundY + 0.9;
      const cz = a.rig.root.position.z;
      _actorTarget.set(cx, cy, cz);
      const dist = ray.origin.distanceTo(_actorTarget);
      if (dist > 75) continue;

      ray.closestPointToPoint(_actorTarget, _rayClosest);
      const dx = _rayClosest.x - cx;
      const dz = _rayClosest.z - cz;
      const horizDist = Math.hypot(dx, dz);
      if (horizDist > 0.48) continue;

      const tDepth =
        ((cx - ray.origin.x) * ray.direction.x + (cz - ray.origin.z) * ray.direction.z) /
        Math.max(0.0001, ray.direction.x * ray.direction.x + ray.direction.z * ray.direction.z);
      if (tDepth <= 0.2) continue;
      const hitY = ray.origin.y + ray.direction.y * tDepth;
      const botY =
        a.mode === 'swim' ? a.groundY - 0.1 : a.mode === 'sit' ? a.groundY - 0.45 : a.groundY;
      const topY =
        a.mode === 'swim'
          ? a.groundY + 0.68
          : a.mode === 'sit'
            ? a.groundY + 1.06
            : a.groundY + 1.82;
      if (hitY < botY - 0.08 || hitY > topY + 0.08) continue;

      if (tDepth < bestDist) {
        bestDist = tDepth;
        bestIdx = i;
        bestHeadshot =
          hitY - botY >= (a.mode === 'swim' ? 0.38 : a.mode === 'sit' ? 0.95 : 1.24);
        bestHitPos = new THREE.Vector3(
          ray.origin.x + ray.direction.x * tDepth,
          hitY,
          ray.origin.z + ray.direction.z * tDepth,
        );
      }
    }

    if (bestIdx === -1 || !bestHitPos) {
      return { hit: false, headshot: false, killed: false };
    }

    const a = crowdActors[bestIdx];
    const groundY = Math.max(0.03, a.groundY + 0.04);
    if (bestHeadshot || oneShotKill) {
      a.hp = 0;
      a.state = 'headless';
      a.stateTimer = 0.48;
      a.rig.setHeadless(true);
      spawnGoreBurst(bestHitPos, 16, groundY);
      return { hit: true, headshot: bestHeadshot, killed: true, hitPos: bestHitPos };
    }

    a.hp -= 1;
    spawnGoreBurst(bestHitPos, 7, groundY);
    if (a.hp <= 0) {
      a.state = 'gore';
      a.stateTimer = 0;
      a.rig.setCollapsed(true);
      return { hit: true, headshot: false, killed: true, hitPos: bestHitPos };
    }
    return { hit: true, headshot: false, killed: false, hitPos: bestHitPos };
  };

  const triggerCocktailServe = (colorHex?: number) => {
    cocktailTimer = 14.0;
    barShakeTimer = 1.65;
    if (typeof colorHex === 'number') {
      cupMat.color.setHex(colorHex);
    } else {
      cupMat.color.setHex(cocktailPalette[cocktailColorIdx % cocktailPalette.length]);
      cocktailColorIdx += 1;
    }
    cocktailGroup.visible = true;
  };

  const update = (dt: number, elapsedSec: number, _nightFactor: number, _camX = 0, _camZ = 10) => {
    if (!group.visible) return;

    yachtGroup.position.y = 0.04 + Math.sin(elapsedSec * 1.3) * 0.06;
    yachtGroup.rotation.z = Math.sin(elapsedSec * 0.95) * 0.032;
    yachtGroup.rotation.x = Math.cos(elapsedSec * 1.15) * 0.018;

    for (let i = 0; i < sailboats.length; i++) {
      const sb = sailboats[i];
      sb.grp.position.x += sb.dir * sb.speed * dt;
      if (sb.grp.position.x > 85) sb.grp.position.x = -85;
      else if (sb.grp.position.x < -85) sb.grp.position.x = 85;
      sb.grp.rotation.z = Math.sin(elapsedSec * 1.1 + i) * 0.035;
    }

    for (let i = 0; i < gulls.length; i++) {
      const g = gulls[i];
      g.grp.visible = true;
      const ang = elapsedSec * g.spd + g.phase;
      g.grp.position.set(
        g.cx + Math.cos(ang) * g.rad,
        6.5 + Math.sin(elapsedSec * 0.8 + i) * 0.9,
        g.cz + Math.sin(ang) * (g.rad * 0.72),
      );
      g.grp.rotation.y = -ang;
      const flap = Math.sin(elapsedSec * 7.5 + g.phase) * 0.42;
      g.wingL.rotation.z = flap;
      g.wingR.rotation.z = -flap;
    }

    for (let i = 0; i < movingVehicles.length; i++) {
      const v = movingVehicles[i];
      v.obj.position.x += v.dir * v.speed * dt;
      if (v.obj.position.x > v.limitX) v.obj.position.x = -v.limitX;
      else if (v.obj.position.x < -v.limitX) v.obj.position.x = v.limitX;
      v.obj.position.y = v.baseY + Math.abs(Math.sin(elapsedSec * 14 + v.phase)) * 0.015;
    }
    for (let i = 0; i < planeActors.length; i++) {
      const p = planeActors[i];
      p.obj.position.x += p.dir * p.speed * dt;
      if (p.obj.position.x > p.limitX) p.obj.position.x = -p.limitX;
      else if (p.obj.position.x < -p.limitX) p.obj.position.x = p.limitX;
      p.obj.position.y = p.baseY + Math.sin(elapsedSec * 0.65 + p.phase) * 0.55;
    }
    for (let i = 0; i < balloonActors.length; i++) {
      const b = balloonActors[i];
      b.obj.position.x += b.dir * b.speed * dt;
      if (b.obj.position.x > b.limitX) b.obj.position.x = -b.limitX;
      else if (b.obj.position.x < -b.limitX) b.obj.position.x = b.limitX;
      b.obj.position.y = b.baseY + Math.sin(elapsedSec * 0.48 + b.phase) * 0.65;
      b.obj.rotation.z = Math.sin(elapsedSec * 0.72 + b.phase) * 0.038;
      b.obj.rotation.y = elapsedSec * 0.08 + b.phase;
    }
    for (let i = 0; i < swimRipples.length; i++) {
      const r = swimRipples[i];
      const sc = 0.88 + Math.sin(elapsedSec * 2.8 + r.phase) * 0.22;
      r.mesh.scale.set(sc, 1, sc);
    }

    for (let i = 0; i < doorPivots.length; i++) {
      const dp = doorPivots[i];
      if (Math.abs(dp.currentAngle - dp.targetAngle) > 0.004) {
        dp.currentAngle += (dp.targetAngle - dp.currentAngle) * Math.min(1, dt * 8.5);
        dp.pivot.rotation.y = dp.currentAngle;
      }
    }

    const vPhase = elapsedSec * 2.1;
    vbBall.position.z = Math.sin(vPhase) * 2.1;
    vbBall.position.y = 2.0 + Math.abs(Math.cos(vPhase)) * 1.15;
    vbBall.position.x = Math.sin(vPhase * 0.5) * 0.8;

    for (let i = 0; i < shellMeshes.length; i++) {
      if (shellMeshes[i].visible) {
        shellMeshes[i].position.y = 0.03 + Math.sin(elapsedSec * 2.1 + i) * 0.008;
      }
    }

    // Animate 3D Hotel Staff
    if (barShakeTimer > 0) {
      barShakeTimer = Math.max(0, barShakeTimer - dt);
      animateHumanoid(bartenderRig, 'bartend', elapsedSec * 3.8, 1.0, elapsedSec);
    } else {
      animateHumanoid(bartenderRig, zombieInvasionActive ? 'zombie' : 'idle', elapsedSec * 2.0, 1.0, elapsedSec);
    }
    animateHumanoid(recRig, zombieInvasionActive ? 'zombie' : 'idle', elapsedSec * 1.8 + 1.2, 1.0, elapsedSec);
    animateHumanoid(chefRig, zombieInvasionActive ? 'zombie' : 'idle', elapsedSec * 1.8 + 2.5, 1.0, elapsedSec);

    if (cocktailTimer > 0) {
      cocktailTimer -= dt;
      if (cocktailTimer <= 0) {
        cocktailTimer = 0;
        cocktailGroup.visible = false;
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
      g.vel.y -= 13.5 * dt;
      g.mesh.position.addScaledVector(g.vel, dt);
      if (g.mesh.position.y <= g.groundY) {
        g.mesh.position.y = g.groundY;
        g.vel.set(g.vel.x * 0.45, 0, g.vel.z * 0.45);
      } else {
        g.mesh.rotation.x += dt * 9;
        g.mesh.rotation.z += dt * 7;
      }
    }

    for (let i = 0; i < crowdActors.length; i++) {
      const a = crowdActors[i];
      if (a.state === 'headless') {
        a.stateTimer -= dt;
        animateHumanoid(a.rig, 'headless', elapsedSec * 9.0 + a.phase, 1.0, elapsedSec);
        if (a.stateTimer <= 0) {
          a.state = 'gore';
          a.stateTimer = 0;
          a.rig.setCollapsed(true);
        }
        continue;
      }
      if (a.state === 'gore') {
        continue;
      }

      const spdMult = zombieInvasionActive ? 0.55 : 1.0;
      let animMode: CharacterAnimMode = 'idle';
      if (a.mode === 'walkX') {
        a.rig.root.position.x += a.dir * a.speed * spdMult * dt;
        if (a.rig.root.position.x >= a.maxVal) a.dir = -1;
        else if (a.rig.root.position.x <= a.minVal) a.dir = 1;
        a.rig.root.rotation.y = a.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        animMode = zombieInvasionActive ? 'zombie' : 'walk';
      } else if (a.mode === 'walkZ') {
        a.rig.root.position.z += a.dir * a.speed * spdMult * dt;
        if (a.rig.root.position.z >= a.maxVal) a.dir = -1;
        else if (a.rig.root.position.z <= a.minVal) a.dir = 1;
        a.rig.root.rotation.y = a.dir > 0 ? 0 : Math.PI;
        animMode = zombieInvasionActive ? 'zombie' : 'walk';
      } else if (a.mode === 'swim') {
        a.rig.root.position.y = a.groundY + Math.sin(elapsedSec * 2.2 + a.phase) * 0.055;
        animMode = 'swim';
      } else if (a.mode === 'sit') {
        animMode = 'sit';
      } else if (a.mode === 'volley') {
        animMode = zombieInvasionActive ? 'zombie' : 'volley';
      } else {
        animMode = zombieInvasionActive ? 'zombie' : 'idle';
      }
      animateHumanoid(
        a.rig,
        animMode,
        elapsedSec * (zombieInvasionActive ? 4.4 : 6.8) + a.phase,
        1.0,
        elapsedSec,
      );
    }

    const activeBubbles = getActiveBubbleMats();
    for (let i = 0; i < speechSlots.length; i++) {
      const sl = speechSlots[i];
      sl.timer += dt;
      const totalCycle = sl.duration + sl.cooldown;
      if (sl.timer >= totalCycle) {
        sl.timer -= totalCycle;
        sl.actorIdx = (sl.actorIdx + 3 + (i % 5)) % crowdActors.length;
        sl.sprite.material = activeBubbles[(i + Math.floor(elapsedSec)) % activeBubbles.length];
      }
      const actor = crowdActors[sl.actorIdx];
      if (sl.timer <= sl.duration && actor && actor.state === 'alive') {
        sl.sprite.visible = true;
        const headOffset = actor.mode === 'swim' ? 0.9 : actor.mode === 'sit' ? 1.28 : 2.02;
        sl.sprite.position.set(
          actor.rig.root.position.x,
          actor.rig.root.position.y + headOffset + Math.sin(elapsedSec * 3.2 + i) * 0.035,
          actor.rig.root.position.z,
        );
      } else {
        sl.sprite.visible = false;
      }
    }
  };

  return {
    group,
    clickables,
    loungerPositions,
    doorSpecs,
    collectibleCount: collectibleSpecs.length,
    collectibleKinds,
    waterMaterials: [seaMat],
    setDoorOpen,
    setShellVisible,
    setLanguage,
    setZombieInvasion,
    shootZombie,
    triggerCocktailServe,
    update,
    dispose: () => {
      scene.remove(group);
      disposables.forEach((d) => d.dispose());
    },
  };
}
