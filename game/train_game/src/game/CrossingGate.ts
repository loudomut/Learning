import * as THREE from 'three';
import { createBarrierStripeTexture } from './ProceduralTextures';

export interface CrossingGateRig {
  group: THREE.Group;
  isDownTarget: boolean;
  progress: number; // 0 = fully open (up), 1 = fully closed (down)
  setDown: (down: boolean) => void;
  update: (dt: number, elapsedSec: number, matA: THREE.MeshBasicMaterial, matB: THREE.MeshBasicMaterial) => void;
  dispose: () => void;
}

export function buildCrossingGate(scene: THREE.Scene, maxAnisotropy: number): CrossingGateRig {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const stripeTex = createBarrierStripeTexture();
  stripeTex.anisotropy = maxAnisotropy;
  disposables.push(stripeTex);

  const pedestalMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, metalness: 0.65, roughness: 0.4 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55 });
  const armMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.45 });
  const counterMat = new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.7, roughness: 0.45 });
  disposables.push(pedestalMat, accentMat, armMat, counterMat);

  const pedGeo = new THREE.BoxGeometry(0.4, 1.15, 0.4);
  const armGeo = new THREE.BoxGeometry(7.2, 0.12, 0.08);
  const counterGeo = new THREE.BoxGeometry(0.65, 0.22, 0.22);
  const tipLightMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const tipLightGeo = new THREE.SphereGeometry(0.08, 8, 8);
  disposables.push(pedGeo, armGeo, counterGeo, tipLightMat, tipLightGeo);

  const createBarrierUnit = (x: number, z: number, rotY: number) => {
    const unit = new THREE.Group();
    unit.position.set(x, 0, z);
    unit.rotation.y = rotY;

    const ped = new THREE.Mesh(pedGeo, pedestalMat);
    ped.position.y = 0.58;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.1, 0.44), accentMat);
    cap.position.y = 1.18;
    disposables.push(cap.geometry);

    const pivot = new THREE.Group();
    pivot.position.set(0, 1.02, 0);

    const arm = new THREE.Mesh(armGeo, armMat);
    arm.position.set(3.55, 0, 0);
    const counter = new THREE.Mesh(counterGeo, counterMat);
    counter.position.set(-0.42, 0, 0);
    const tipLight = new THREE.Mesh(tipLightGeo, tipLightMat);
    tipLight.position.set(3.6, 0.1, 0);
    const tipLightMid = new THREE.Mesh(tipLightGeo, tipLightMat);
    tipLightMid.position.set(5.4, 0.1, 0);

    pivot.add(arm, counter, tipLight, tipLightMid);
    unit.add(ped, cap, pivot);
    group.add(unit);
    return pivot;
  };

  // Placed right beside the tracks (z = ±2.45), far clear of the cabin (x <= -4.7, z >= 4.3)
  const pivotSouth = createBarrierUnit(-3.75, 2.45, 0);
  const pivotNorth = createBarrierUnit(3.75, -2.45, Math.PI);

  scene.add(group);

  let isDownTarget = false;
  let progress = 0;

  const setDown = (down: boolean) => {
    isDownTarget = down;
  };

  const update = (
    dt: number,
    elapsedSec: number,
    matA: THREE.MeshBasicMaterial,
    matB: THREE.MeshBasicMaterial,
  ) => {
    const target = isDownTarget ? 1 : 0;
    const speed = 0.52;
    if (progress < target) {
      progress = Math.min(target, progress + speed * dt);
    } else if (progress > target) {
      progress = Math.max(target, progress - speed * dt);
    }

    const eased = progress * progress * (3 - 2 * progress);
    const angle = THREE.MathUtils.lerp(1.46, 0.0, eased);
    pivotSouth.rotation.z = angle;
    pivotNorth.rotation.z = angle;

    if (isDownTarget || progress > 0.08) {
      const blink = Math.floor(elapsedSec * 2.5) % 2 === 0;
      matA.color.setHex(blink ? 0xff2a2a : 0x3b1111);
      if (blink) matA.color.multiplyScalar(1.75);
      matB.color.setHex(blink ? 0x3b1111 : 0xff2a2a);
      if (!blink) matB.color.multiplyScalar(1.75);
      tipLightMat.color.setHex(blink ? 0xff3b3b : 0x7f1d1d);
      if (blink) tipLightMat.color.multiplyScalar(1.65);
    } else {
      matA.color.setHex(0x2b1111);
      matB.color.setHex(0x2b1111);
      tipLightMat.color.setHex(0x451a1a);
    }
  };

  return {
    group,
    get isDownTarget() {
      return isDownTarget;
    },
    get progress() {
      return progress;
    },
    setDown,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
