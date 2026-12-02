import * as THREE from 'three';
import type { RetroMaterialFactory } from './retroPipeline';

export interface WitchRig {
  group: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Mesh;
  armL: THREE.Group;
  armR: THREE.Group;
}

/**
 * Low-poly creepy Witch silhouette with crooked pointed hat, large hooked nose,
 * evil fanged face, glowing red eyes, and tattered dark cloak.
 * Local forward direction (where face & nose point) is +Z.
 */
export function createBogeymanSilhouette(retro: RetroMaterialFactory): THREE.Group {
  const g = new THREE.Group();

  const cloakMat = retro.lambert({ color: 0x100e14 });
  const shawlMat = retro.lambert({ color: 0x221629 });
  const hatMat = retro.lambert({ color: 0x0b0a0e });
  const bandMat = retro.lambert({ color: 0x452d1d });
  const skinMat = retro.lambert({ color: 0x67755f });
  const hairMat = retro.lambert({ color: 0x1c1c1e });
  const shadowMat = retro.basic({ color: 0x060608 });
  const eyeMat = retro.basic({ color: 0xff1919 });
  const toothMat = retro.basic({ color: 0xd9d2b0 });

  // Ragged tapered skirt / lower cloak
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.44, 1.02, 7), cloakMat);
  skirt.position.set(0, 0.51, 0);

  // Hunched narrow torso + tattered purple-black shawl
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.24, 0.62, 6), cloakMat);
  torso.position.set(0, 1.24, 0.04);
  torso.rotation.x = 0.16;

  const shawl = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.34, 6), shawlMat);
  shawl.position.set(0, 1.44, 0.04);
  shawl.rotation.x = 0.14;

  // Crooked claw arms (pivoted at shoulders so they can thrash while screaming)
  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.27, 1.5, 0.06);

    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.48, 0.12), cloakMat);
    sleeve.position.set(side * 0.03, -0.22, 0.06);
    sleeve.rotation.x = -0.35;

    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.42, 0.075), skinMat);
    forearm.position.set(side * 0.04, -0.45, 0.28);
    forearm.rotation.x = -0.95;

    // 3 long sharp claws
    [-0.025, 0, 0.025].forEach((cx) => {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.12, 3), shadowMat);
      claw.position.set(side * 0.04 + cx, -0.58, 0.47);
      claw.rotation.x = Math.PI * 0.68;
      arm.add(claw);
    });

    arm.add(sleeve, forearm);
    return arm;
  };
  const armL = buildArm(-1);
  const armR = buildArm(1);

  // Gaunt Witch Head tilted wickedly forward
  const head = new THREE.Group();
  head.position.set(0, 1.72, 0.12);
  head.rotation.x = 0.12;

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.27, 0.25), skinMat);
  skull.position.y = 0.02;

  // Sharp protruding cheekbones & chin
  const cheekL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.07), skinMat);
  cheekL.position.set(-0.085, 0.01, 0.11);
  const cheekR = cheekL.clone();
  cheekR.position.x = 0.085;

  // Deep sunken dark eye sockets + piercing glowing red eyes + angry brows
  const socketL = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.048, 0.025), shadowMat);
  socketL.position.set(-0.056, 0.055, 0.12);
  const socketR = socketL.clone();
  socketR.position.x = 0.056;

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.024, 0.02), eyeMat);
  eyeL.position.set(-0.056, 0.053, 0.13);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.056;

  const browL = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.02, 0.03), shadowMat);
  browL.position.set(-0.056, 0.088, 0.132);
  browL.rotation.z = -0.32;
  const browR = browL.clone();
  browR.position.x = 0.056;
  browR.rotation.z = 0.32;

  // Large crooked hooked witch nose!
  const noseBridge = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.18, 4), skinMat);
  noseBridge.position.set(0, 0.015, 0.19);
  noseBridge.rotation.x = Math.PI * 0.58;
  const noseHook = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.075, 4), skinMat);
  noseHook.position.set(0, -0.025, 0.255);
  noseHook.rotation.x = Math.PI * 0.88;

  // Dark open mouth cavity + articulated screaming jaw with jagged fangs
  const mouthHole = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.065, 0.03), shadowMat);
  mouthHole.position.set(0, -0.062, 0.118);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.14), skinMat);
  jaw.position.set(0, -0.092, 0.072);

  [-0.045, -0.015, 0.015, 0.045].forEach((tx, ti) => {
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.032, 3), toothMat);
    fang.position.set(tx, ti === 0 || ti === 3 ? -0.045 : -0.04, 0.132);
    fang.rotation.x = Math.PI;
    head.add(fang);
  });

  // Scraggy hair locks hanging from under hat brim
  const hairL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.18), hairMat);
  hairL.position.set(-0.135, -0.04, -0.01);
  hairL.rotation.z = 0.12;
  const hairR = hairL.clone();
  hairR.position.x = 0.135;
  hairR.rotation.z = -0.12;
  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.06), hairMat);
  hairBack.position.set(0, -0.04, -0.13);

  // Tall crooked pointed Witch Hat
  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 0.145, -0.01);
  hatGroup.rotation.z = -0.08;
  hatGroup.rotation.x = -0.06;

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.035, 8), hatMat);
  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.18, 0.06, 7), bandMat);
  hatBand.position.y = 0.045;
  const coneLower = new THREE.Mesh(new THREE.ConeGeometry(0.175, 0.36, 7), hatMat);
  coneLower.position.y = 0.2;
  const coneTip = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.28, 6), hatMat);
  coneTip.position.set(0.04, 0.43, -0.05);
  coneTip.rotation.z = -0.34;
  coneTip.rotation.x = -0.25;
  hatGroup.add(brim, hatBand, coneLower, coneTip);

  head.add(
    skull,
    cheekL,
    cheekR,
    socketL,
    socketR,
    eyeL,
    eyeR,
    browL,
    browR,
    noseBridge,
    noseHook,
    mouthHole,
    jaw,
    hairL,
    hairR,
    hairBack,
    hatGroup,
  );

  g.add(skirt, torso, shawl, armL, armR, head);
  g.userData.witchHead = head;
  g.userData.witchJaw = jaw;
  g.userData.witchArmL = armL;
  g.userData.witchArmR = armR;

  return g;
}
