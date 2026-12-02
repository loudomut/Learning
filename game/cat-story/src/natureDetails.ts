import * as THREE from 'three';
import type { RetroMaterialFactory } from './retroPipeline';

export interface AnimatedButterfly {
  group: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  centerX: number;
  centerY: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
  flapSpeed: number;
}

export interface FlowerPlacement {
  x: number;
  y: number;
  z: number;
  colorHex: number;
  scale?: number;
}

const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();

/**
 * Adds dozens/hundreds of 3D wildflowers in only 2 GPU draw calls (stems + petals)
 * using THREE.InstancedMesh with computeBoundingSphere().
 */
export function addInstancedWildflowers(
  parent: THREE.Group,
  retro: RetroMaterialFactory,
  items: FlowerPlacement[],
): void {
  if (items.length === 0) return;

  const stemGeo = new THREE.BoxGeometry(0.028, 0.16, 0.028);
  const stemMat = retro.lambert({ color: 0x3f7a30 });
  const stemMesh = new THREE.InstancedMesh(stemGeo, stemMat, items.length);

  const petalGeo = new THREE.DodecahedronGeometry(0.068, 0);
  const petalMat = retro.lambert({ color: 0xffffff });
  const petalMesh = new THREE.InstancedMesh(petalGeo, petalMat, items.length);

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const s = it.scale ?? 1.0;

    _dummy.position.set(it.x, it.y + 0.08 * s, it.z);
    _dummy.rotation.set(0, (i * 1.37) % Math.PI, 0);
    _dummy.scale.set(s, s, s);
    _dummy.updateMatrix();
    stemMesh.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(it.x, it.y + 0.175 * s, it.z);
    _dummy.scale.set(s * 1.15, s * 0.58, s * 1.15);
    _dummy.updateMatrix();
    petalMesh.setMatrixAt(i, _dummy.matrix);

    _tmpColor.setHex(it.colorHex);
    petalMesh.setColorAt(i, _tmpColor);
  }

  stemMesh.instanceMatrix.needsUpdate = true;
  petalMesh.instanceMatrix.needsUpdate = true;
  if (petalMesh.instanceColor) petalMesh.instanceColor.needsUpdate = true;
  stemMesh.computeBoundingSphere();
  petalMesh.computeBoundingSphere();

  parent.add(stemMesh, petalMesh);
}

/**
 * Adds instanced grass / fern tufts in a single GPU draw call.
 */
export function addInstancedGrassTufts(
  parent: THREE.Group,
  retro: RetroMaterialFactory,
  items: { x: number; y: number; z: number; scale?: number; colorHex?: number }[],
  baseColorHex = 0x456e35,
): void {
  if (items.length === 0) return;
  const geo = new THREE.ConeGeometry(0.14, 0.24, 4);
  const mat = retro.lambert({ color: 0xffffff });
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const s = it.scale ?? 1.0;
    _dummy.position.set(it.x, it.y + 0.11 * s, it.z);
    _dummy.rotation.set(0, (i * 0.91) % Math.PI, 0);
    _dummy.scale.set(s, s, s);
    _dummy.updateMatrix();
    mesh.setMatrixAt(i, _dummy.matrix);

    _tmpColor.setHex(it.colorHex ?? baseColorHex);
    mesh.setColorAt(i, _tmpColor);
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  parent.add(mesh);
}

/**
 * Adds instanced low-poly pebbles / trail rocks in a single draw call.
 */
export function addInstancedPebbles(
  parent: THREE.Group,
  retro: RetroMaterialFactory,
  items: { x: number; y: number; z: number; scale?: number; colorHex?: number }[],
): void {
  if (items.length === 0) return;
  const geo = new THREE.DodecahedronGeometry(0.16, 0);
  const mat = retro.lambert({ color: 0xffffff });
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const s = it.scale ?? 1.0;
    _dummy.position.set(it.x, it.y + 0.06 * s, it.z);
    _dummy.rotation.set((i * 0.7) % 3, (i * 1.3) % 3, 0);
    _dummy.scale.set(s * 1.2, s * 0.65, s);
    _dummy.updateMatrix();
    mesh.setMatrixAt(i, _dummy.matrix);

    _tmpColor.setHex(it.colorHex ?? 0x6e6c6a);
    mesh.setColorAt(i, _tmpColor);
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  parent.add(mesh);
}

/**
 * Creates a lightweight animated butterfly or night moth (2 flapping wings + tiny body).
 */
export function createButterflyPool(
  parent: THREE.Group,
  retro: RetroMaterialFactory,
  specs: {
    x: number;
    y: number;
    z: number;
    colorHex: number;
    radiusX?: number;
    radiusZ?: number;
    scale?: number;
    glow?: boolean;
  }[],
): AnimatedButterfly[] {
  const bodyMat = retro.basic({ color: 0x1a1718 });
  const bodyGeo = new THREE.BoxGeometry(0.022, 0.022, 0.11);
  const wingGeo = new THREE.PlaneGeometry(0.11, 0.13);
  wingGeo.translate(0.055, 0, 0); // Hinge along center body

  const wingGeoL = new THREE.PlaneGeometry(0.11, 0.13);
  wingGeoL.translate(-0.055, 0, 0);

  const list: AnimatedButterfly[] = [];
  specs.forEach((sp, i) => {
    const g = new THREE.Group();
    const sc = sp.scale ?? 1.0;
    g.scale.setScalar(sc);

    const wMat = sp.glow
      ? retro.basic({ color: sp.colorHex, side: THREE.DoubleSide })
      : retro.lambert({ color: sp.colorHex, side: THREE.DoubleSide });

    const body = new THREE.Mesh(bodyGeo, bodyMat);
    const wingR = new THREE.Mesh(wingGeo, wMat);
    wingR.rotation.x = -Math.PI / 2;
    const wingL = new THREE.Mesh(wingGeoL, wMat);
    wingL.rotation.x = -Math.PI / 2;

    g.add(body, wingL, wingR);
    g.position.set(sp.x, sp.y, sp.z);
    parent.add(g);

    list.push({
      group: g,
      wingL,
      wingR,
      centerX: sp.x,
      centerY: sp.y,
      centerZ: sp.z,
      radiusX: sp.radiusX ?? 1.3 + (i % 3) * 0.45,
      radiusZ: sp.radiusZ ?? 1.3 + ((i + 1) % 3) * 0.45,
      speed: (i % 2 === 0 ? 1 : -1) * (0.65 + (i % 4) * 0.14),
      phase: i * 1.55,
      flapSpeed: 12.0 + (i % 4) * 2.2,
    });
  });

  return list;
}

export function updateButterflyPool(list: AnimatedButterfly[], tSec: number): void {
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    const ang = tSec * b.speed + b.phase;
    const nx = b.centerX + Math.cos(ang) * b.radiusX;
    const nz = b.centerZ + Math.sin(ang * 1.15) * b.radiusZ;
    const ny = b.centerY + Math.sin(tSec * 2.7 + b.phase) * 0.22;

    const dx = -Math.sin(ang) * b.radiusX * b.speed;
    const dz = Math.cos(ang * 1.15) * b.radiusZ * 1.15 * b.speed;

    b.group.position.set(nx, ny, nz);
    b.group.rotation.y = Math.atan2(dx, dz);

    const flap = Math.sin(tSec * b.flapSpeed + b.phase) * 0.88;
    b.wingR.rotation.z = flap;
    b.wingL.rotation.z = -flap;
  }
}
