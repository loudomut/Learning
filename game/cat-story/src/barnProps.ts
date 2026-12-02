import * as THREE from 'three';
import type { RetroMaterialFactory } from './retroPipeline';

export function createHaystackWithPitchfork(
  retro: RetroMaterialFactory,
  hayMat: THREE.Material,
  woodMat: THREE.Material,
  scale = 1.0,
): THREE.Group {
  const g = new THREE.Group();
  const hayTopMat = retro.lambert({ color: 0xa28848 });
  const ironMat = retro.lambert({ color: 0x5c646c });

  // Stepped low-poly haystack mound
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 1.02, 0.56, 7), hayMat);
  base.position.y = 0.28;
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.84, 0.84, 7), hayTopMat);
  top.position.y = 0.94;
  top.rotation.y = 0.35;

  const tuft = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.38), hayMat);
  tuft.position.set(0.55, 0.12, 0.45);
  tuft.rotation.y = 0.4;

  g.add(base, top, tuft);

  // Pitchfork stuck diagonally into the upper slope (prongs buried into hay, shaft angled out toward +Z)
  const fork = new THREE.Group();
  fork.position.set(0.05, 0.96, 0.24);
  fork.rotation.x = 0.46;
  fork.rotation.z = -0.14;

  // Prongs embedded into the haystack (pointing downward along -Y in fork space)
  const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.036, 0.036), ironMat);
  crossbar.position.y = -0.02;
  fork.add(crossbar);

  for (const px of [-0.145, -0.048, 0.048, 0.145]) {
    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.36, 0.022), ironMat);
    prong.position.set(px, -0.2, 0);
    fork.add(prong);
  }

  const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.12, 5), ironMat);
  socket.position.y = 0.05;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.32, 5), woodMat);
  shaft.position.y = 0.72;

  fork.add(socket, shaft);
  g.add(fork);

  g.scale.setScalar(scale);
  return g;
}
