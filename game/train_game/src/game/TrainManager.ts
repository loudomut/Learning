import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ScheduledTrain, TrainKind } from './types';

export interface ActiveTrainInstance {
  descriptor: ScheduledTrain;
  cars: THREE.Group[];
  carPitch: number;
  headX: number; // current X coordinate of car[0]
  evaluatedEntry: boolean;
  violatedCrossing: boolean;
  rewarded: boolean;
  hornPlayed: boolean;
}

export interface TrainManager {
  group: THREE.Group;
  spawnTrain: (descriptor: ScheduledTrain) => void;
  update: (
    dt: number,
    isNight: boolean,
    barrierProgress: number,
  ) => {
    activeTrain: ActiveTrainInstance | null;
    proximity: number; // 0..1 for wheel clatter audio
    speed: number;
    isNearCrossing: boolean; // within warning distance of x=0
    isBlockingCrossing: boolean; // train spans or is immediately entering road corridor
    crossedUnprotected: ScheduledTrain | null;
    completedSafe: ScheduledTrain | null;
    hornTriggerKind: TrainKind | null;
    ghostHornTrigger: boolean;
  };
  getActiveColliders: () => { minX: number; maxX: number; minZ: number; maxZ: number }[];
  clearAll: () => void;
  dispose: () => void;
}

const EVAPORATE_START_X = 56;
const EVAPORATE_END_X = 83;

/**
 * Injects world-X dithered evaporation into any MeshStandardMaterial / MeshBasicMaterial
 * so long trains smoothly dissolve car-by-car at the distant 2D horizon curtain
 * without transparency sorting artifacts, while keeping trailing wagons solid!
 */
function applyHorizonEvaporateShader(mat: THREE.Material): void {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying float vWorldPosX;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vec4 wpEvap = modelMatrix * vec4(transformed, 1.0);
         vWorldPosX = wpEvap.x;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying float vWorldPosX;
         float bayerDither(vec2 p) {
           vec2 c = floor(mod(p, 4.0));
           float idx = c.x + c.y * 4.0;
           return fract(sin(idx * 12.9898 + p.x * 0.13) * 43758.5453);
         }`,
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
         float ax = abs(vWorldPosX);
         if (ax > ${EVAPORATE_START_X.toFixed(1)}) {
           float fade = 1.0 - smoothstep(${EVAPORATE_START_X.toFixed(1)}, ${EVAPORATE_END_X.toFixed(1)}, ax);
           if (fade <= 0.01 || bayerDither(gl_FragCoord.xy) > fade) {
             discard;
           }
         }`,
      );
  };
  mat.customProgramCacheKey = () => 'horizon_evaporate_v1';
}

export function buildTrainManager(scene: THREE.Scene): TrainManager {
  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  const disposables: { dispose: () => void }[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    applyHorizonEvaporateShader(m);
    disposables.push(m);
    return m;
  };

  // Shared PBR Materials
  const darkChassisMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1f2226, roughness: 0.75, metalness: 0.4 }));
  const wheelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3f434a, roughness: 0.35, metalness: 0.85 }));
  const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x52565e, roughness: 0.65, metalness: 0.3 }));
  const darkGlassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x18222e, roughness: 0.15, metalness: 0.4 }));
  const litWindowMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffe4a0 }));
  const headlightMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfff8d6 }));
  const redTailMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));

  // Livery materials
  const expressBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.25, metalness: 0.25 }));
  const expressStripeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 }));
  const passLocoMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.45, metalness: 0.25 }));
  const passCoachMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e4d3b, roughness: 0.5, metalness: 0.15 }));
  const freightLocoMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2c4c38, roughness: 0.6, metalness: 0.25 }));
  const boxcarBrownMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6b3a24, roughness: 0.82 }));
  const tankCarMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.48, metalness: 0.45 }));
  const tankBandMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x303943, roughness: 0.42, metalness: 0.62 }));
  const freightRibMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x81513a, roughness: 0.78, metalness: 0.08 }));
  const tankDetailMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x737d88, roughness: 0.5, metalness: 0.58 }));
  const coalCarMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2d3238, roughness: 0.85 }));
  const coalLoadMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.95 }));
  const elektrichkaBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd9e1e8, roughness: 0.42 }));
  const elektrichkaBandMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d6b4c, roughness: 0.48 }));
  const tramBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.38 }));
  const tramCreamMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.45 }));

  // Spectral Ghost Train materials (August 12 event)
  const ghostBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x0f766e,
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      roughness: 0.2,
    }),
  );
  const ghostAccentMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x99f6e4,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    }),
  );
  const ghostWindowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xccfbf1,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  );

  // Shared Geometries
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.16, 12));
  const chassisGeo7 = trackGeo(new THREE.BoxGeometry(7.2, 0.35, 2.35));
  const chassisGeo6 = trackGeo(new THREE.BoxGeometry(6.0, 0.35, 2.35));
  const coachBodyGeo = trackGeo(new RoundedBoxGeometry(7.2, 2.25, 2.45, 3, 0.12));
  const coachRoofGeo = trackGeo(new RoundedBoxGeometry(7.1, 0.28, 2.2, 2, 0.08));
  const headlampGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.26, 0.36));
  const coachWindowFrameGeo = trackGeo(new RoundedBoxGeometry(0.96, 0.66, 0.08, 2, 0.045));
  const coachWindowGeo = trackGeo(new RoundedBoxGeometry(0.82, 0.52, 0.075, 2, 0.035));
  const coachDoorGeo = trackGeo(new THREE.BoxGeometry(0.78, 1.72, 0.08));
  const coachDoorGlassGeo = trackGeo(new THREE.BoxGeometry(0.54, 0.52, 0.09));
  const coachStepGeo = trackGeo(new THREE.BoxGeometry(1.0, 0.12, 0.34));
  const coachBeltGeo = trackGeo(new THREE.BoxGeometry(6.1, 0.12, 0.035));
  const pantographRodGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.78, 7));
  const pantographBarGeo = trackGeo(new THREE.BoxGeometry(1.05, 0.055, 0.08));
  const coachDoorMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x343a40, roughness: 0.58, metalness: 0.32 }));
  const coachWindowFrameMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x39414a, roughness: 0.5, metalness: 0.35 }));
  const coachStepMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x777b80, roughness: 0.48, metalness: 0.72 }));

  // Distinct panes and vestibule doors give long coaches a readable railway scale.
  const addCoachDetails = (car: THREE.Group, windowMat: THREE.Material, sideBandMat?: THREE.Material) => {
    const dummy = new THREE.Object3D();
    const addInstances = (geometry: THREE.BufferGeometry, material: THREE.Material, positions: THREE.Vector3[]) => {
      const mesh = new THREE.InstancedMesh(geometry, material, positions.length);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      positions.forEach((position, index) => {
        dummy.position.copy(position);
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      car.add(mesh);
    };
    const panes: THREE.Vector3[] = [];
    const frames: THREE.Vector3[] = [];
    const doors: THREE.Vector3[] = [];
    const doorGlasses: THREE.Vector3[] = [];
    const steps: THREE.Vector3[] = [];
    const belts: THREE.Vector3[] = [];
    for (const side of [-1, 1]) {
      for (const x of [-2.55, -1.55, -0.52, 0.52, 1.55, 2.55]) {
        frames.push(new THREE.Vector3(x, 2.16, side * 1.245));
        panes.push(new THREE.Vector3(x, 2.16, side * 1.293));
      }
      doors.push(new THREE.Vector3(-3.0, 1.72, side * 1.235));
      doorGlasses.push(new THREE.Vector3(-3.0, 2.13, side * 1.285));
      steps.push(new THREE.Vector3(-3.0, 0.78, side * 1.27));
      belts.push(new THREE.Vector3(0, 1.32, side * 1.246));
    }
    addInstances(coachWindowFrameGeo, coachWindowFrameMat, frames);
    addInstances(coachWindowGeo, windowMat, panes);
    addInstances(coachDoorGeo, coachDoorMat, doors);
    addInstances(coachDoorGlassGeo, windowMat, doorGlasses);
    addInstances(coachStepGeo, coachStepMat, steps);
    if (sideBandMat) addInstances(coachBeltGeo, sideBandMat, belts);
  };

  const freightBodyGeo = trackGeo(new RoundedBoxGeometry(6.0, 2.1, 2.4, 3, 0.12));
  const tankGeo = trackGeo(new THREE.CylinderGeometry(1.05, 1.05, 5.7, 32, 1));
  const tankEndGeo = trackGeo(new THREE.SphereGeometry(1.0, 16, 12));
  const tankBandGeo = trackGeo(new THREE.TorusGeometry(1.055, 0.055, 8, 20));
  const tankSaddleGeo = trackGeo(new THREE.BoxGeometry(0.5, 0.52, 2.15));
  const tankDomeGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 12));
  const freightRibGeo = trackGeo(new THREE.BoxGeometry(0.11, 2.0, 0.075));
  const freightDoorGeo = trackGeo(new THREE.BoxGeometry(0.9, 1.75, 0.065));
  const freightDoorMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x57301f, roughness: 0.84 }));
  const gondolaGeo = trackGeo(new RoundedBoxGeometry(6.0, 1.35, 2.38, 2, 0.07));
  const coalGeo = trackGeo(new THREE.BoxGeometry(5.6, 0.45, 2.1));

  const addBogies = (car: THREE.Group, spanX: number) => {
    [-spanX, spanX].forEach((bx) => {
      [-0.78, 0.78].forEach((bz) => {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.rotation.x = Math.PI / 2;
        w.position.set(bx, 0.32, bz);
        car.add(w);
      });
    });
  };

  const buildCarMesh = (
    kind: TrainKind,
    index: number,
    total: number,
    direction: 1 | -1,
    isNight: boolean,
  ): THREE.Group => {
    const car = new THREE.Group();
    const isLead = index === 0;
    const isTail = index === total - 1;
    const winMat = isNight ? litWindowMat : darkGlassMat;

    if (kind === 'tram') {
      const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 0.3, 2.1)), darkChassisMat);
      chassis.position.y = 0.52;
      const lower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 1.0, 2.15)), tramBodyMat);
      lower.position.y = 1.15;
      const upper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.1, 0.95, 2.12)), tramCreamMat);
      upper.position.y = 2.05;
      const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.5, 0.65, 2.16)), winMat);
      win.position.y = 2.05;
      const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.8, 0.2, 1.9)), roofMat);
      roof.position.y = 2.6;
      // Open articulated pantograph silhouette, visible against the sky.
      const panto = new THREE.Group();
      for (const side of [-1, 1]) {
        const rod = new THREE.Mesh(pantographRodGeo, wheelMat);
        rod.position.set(side * 0.27, 2.95, 0);
        rod.rotation.z = side * 0.72;
        panto.add(rod);
      }
      const pantoTop = new THREE.Mesh(pantographBarGeo, wheelMat);
      pantoTop.position.set(0, 3.28, 0);
      panto.add(pantoTop);
      const head = new THREE.Mesh(headlampGeo, headlightMat);
      head.position.set(2.62, 1.0, 0);
      addBogies(car, 1.6);
      car.add(chassis, lower, upper, win, roof, panto, head);
    } else if (kind === 'express') {
      const chassis = new THREE.Mesh(chassisGeo7, darkChassisMat);
      chassis.position.y = 0.58;
      const body = new THREE.Mesh(coachBodyGeo, expressBodyMat);
      body.position.y = 1.85;
      const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.24, 0.25, 2.48)), expressStripeMat);
      stripe.position.y = 1.25;
      const roof = new THREE.Mesh(coachRoofGeo, roofMat);
      roof.position.y = 3.05;
      addBogies(car, 2.3);
      car.add(chassis, body, stripe, roof);
      addCoachDetails(car, winMat);

      if (isLead) {
        const nose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.22, 2.3, 8)), expressBodyMat);
        nose.rotation.z = -Math.PI / 2;
        nose.scale.set(0.85, 1, 1);
        nose.position.set(4.55, 1.65, 0);
        const lamp = new THREE.Mesh(headlampGeo, headlightMat);
        lamp.position.set(5.45, 1.15, 0);
        car.add(nose, lamp);
      }
      if (isTail) {
        const tail = new THREE.Mesh(headlampGeo, redTailMat);
        tail.position.set(-3.62, 1.4, 0);
        car.add(tail);
      }
    } else if (kind === 'elektrichka') {
      const chassis = new THREE.Mesh(chassisGeo7, darkChassisMat);
      chassis.position.y = 0.58;
      const body = new THREE.Mesh(coachBodyGeo, elektrichkaBodyMat);
      body.position.y = 1.85;
      const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.24, 0.72, 2.48)), elektrichkaBandMat);
      band.position.y = 1.18;
      const roof = new THREE.Mesh(coachRoofGeo, roofMat);
      roof.position.y = 3.05;
      addBogies(car, 2.3);
      car.add(chassis, body, band, roof);
      addCoachDetails(car, winMat, elektrichkaBandMat);
      if (isLead) {
        const lamp = new THREE.Mesh(headlampGeo, headlightMat);
        lamp.position.set(3.64, 1.25, 0);
        car.add(lamp);
      }
      if (isTail) {
        const tail = new THREE.Mesh(headlampGeo, redTailMat);
        tail.position.set(-3.64, 1.25, 0);
        car.add(tail);
      }
    } else if (kind === 'passenger') {
      const chassis = new THREE.Mesh(chassisGeo7, darkChassisMat);
      chassis.position.y = 0.58;
      addBogies(car, 2.3);
      if (isLead) {
        // Red passenger locomotive
        const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.3, 2.4, 2.5)), passLocoMat);
        body.position.y = 1.92;
        const cabWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.75, 2.1)), darkGlassMat);
        cabWin.position.set(3.62, 2.35, 0);
        const roof = new THREE.Mesh(coachRoofGeo, roofMat);
        roof.position.y = 3.2;
        const lamp = new THREE.Mesh(headlampGeo, headlightMat);
        lamp.position.set(3.68, 1.25, 0);
        car.add(chassis, body, cabWin, roof, lamp);
      } else {
        const body = new THREE.Mesh(coachBodyGeo, passCoachMat);
        body.position.y = 1.85;
        const roof = new THREE.Mesh(coachRoofGeo, roofMat);
        roof.position.y = 3.05;
        car.add(chassis, body, roof);
        addCoachDetails(car, winMat);
        if (isTail) {
          const tail = new THREE.Mesh(headlampGeo, redTailMat);
          tail.position.set(-3.62, 1.4, 0);
          car.add(tail);
        }
      }
    } else if (kind === 'locomotive') {
      const chassis = new THREE.Mesh(chassisGeo7, darkChassisMat);
      chassis.position.y = 0.58;
      const hood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.0, 1.85, 2.1)), freightLocoMat);
      hood.position.set(-0.6, 1.65, 0);
      const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 2.5, 2.48)), freightLocoMat);
      cab.position.set(2.2, 2.0, 0);
      const cabWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.14, 0.7, 2.52)), darkGlassMat);
      cabWin.position.set(2.2, 2.55, 0);
      const lamp = new THREE.Mesh(headlampGeo, headlightMat);
      lamp.position.set(3.55, 1.15, 0);
      addBogies(car, 2.2);
      car.add(chassis, hood, cab, cabWin, lamp);
    } else {
      // Freight (locomotive + varied boxcars / tank cars / coal gondolas — up to 50 cars!)
      const chassis = new THREE.Mesh(chassisGeo6, darkChassisMat);
      chassis.position.y = 0.58;
      addBogies(car, 1.9);
      car.add(chassis);

      if (isLead) {
        const locoBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.2, 2.45, 2.48)), freightLocoMat);
        locoBody.position.y = 1.95;
        const cabWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.7, 2.0)), darkGlassMat);
        cabWin.position.set(3.08, 2.38, 0);
        const lamp = new THREE.Mesh(headlampGeo, headlightMat);
        lamp.position.set(3.12, 1.2, 0);
        car.add(locoBody, cabWin, lamp);
      } else {
        const variant = index % 3;
        if (variant === 0) {
          const box = new THREE.Mesh(freightBodyGeo, boxcarBrownMat);
          box.position.y = 1.8;
          car.add(box);
          for (const side of [-1, 1]) {
            const door = new THREE.Mesh(freightDoorGeo, freightDoorMat);
            door.position.set(0, 1.8, side * 1.235);
            car.add(door);
            for (const x of [-2.55, -1.8, -1.05, -0.3, 0.3, 1.05, 1.8, 2.55]) {
              const rib = new THREE.Mesh(freightRibGeo, freightRibMat);
              rib.position.set(x, 1.8, side * 1.255);
              car.add(rib);
            }
          }
        } else if (variant === 1) {
          const tank = new THREE.Mesh(tankGeo, tankCarMat);
          tank.rotation.z = Math.PI / 2;
          tank.position.y = 1.75;
          const endA = new THREE.Mesh(tankEndGeo, tankCarMat);
          endA.position.set(-2.78, 1.75, 0);
          endA.scale.set(0.27, 1, 1);
          const endB = new THREE.Mesh(tankEndGeo, tankCarMat);
          endB.position.set(2.78, 1.75, 0);
          endB.scale.set(0.27, 1, 1);
          const saddleA = new THREE.Mesh(tankSaddleGeo, tankBandMat);
          saddleA.position.set(-1.65, 0.87, 0);
          const saddleB = new THREE.Mesh(tankSaddleGeo, tankBandMat);
          saddleB.position.set(1.65, 0.87, 0);
          const dome = new THREE.Mesh(tankDomeGeo, tankDetailMat);
          dome.position.set(-0.45, 2.82, 0);
          for (const x of [-1.9, 0, 1.9]) {
            const band = new THREE.Mesh(tankBandGeo, tankBandMat);
            band.rotation.y = Math.PI / 2;
            band.position.set(x, 1.75, 0);
            car.add(band);
          }
          car.add(tank, endA, endB, saddleA, saddleB, dome);
        } else {
          const gon = new THREE.Mesh(gondolaGeo, coalCarMat);
          gon.position.y = 1.4;
          const coal = new THREE.Mesh(coalGeo, coalLoadMat);
          coal.position.y = 2.05;
          car.add(gon, coal);
        }
        if (isTail) {
          const tail = new THREE.Mesh(headlampGeo, redTailMat);
          tail.position.set(-3.04, 1.35, 0);
          car.add(tail);
        }
      }
    }

    // Rotate 180 deg if moving +X -> -X
    if (direction === -1) {
      car.rotation.y = Math.PI;
    }

    car.traverse((obj) => {
      if (obj instanceof THREE.Mesh && !(obj instanceof THREE.InstancedMesh) && !(obj.material instanceof THREE.MeshBasicMaterial)) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    // Night headlight glow sprite on lead locomotive
    if (isLead && isNight) {
      const glow = new THREE.PointLight(0xfff1c4, 3.2, 28, 1.6);
      glow.position.set(4.5, 1.6, 0);
      car.add(glow);
    }

    return car;
  };

  const applyGhostMaterials = (car: THREE.Group) => {
    car.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.material === litWindowMat || obj.material === darkGlassMat || obj.material === headlightMat) {
          obj.material = ghostWindowMat;
        } else if (obj.material === redTailMat || obj.material === expressStripeMat || obj.material === roofMat) {
          obj.material = ghostAccentMat;
        } else {
          obj.material = ghostBodyMat;
        }
      }
    });
  };

  let currentNightState = false;
  const activeTrains: ActiveTrainInstance[] = [];

  const spawnTrain = (descriptor: ScheduledTrain) => {
    // Prevent duplicate spawn
    if (activeTrains.some((t) => t.descriptor.id === descriptor.id)) return;

    const carPitch =
      descriptor.kind === 'freight' ? 6.5 : descriptor.kind === 'tram' ? 5.6 : 7.8;

    const cars: THREE.Group[] = [];
    for (let i = 0; i < descriptor.carCount; i++) {
      const car = buildCarMesh(
        descriptor.kind,
        i,
        descriptor.carCount,
        descriptor.direction,
        currentNightState,
      );
      if (descriptor.isGhost) {
        applyGhostMaterials(car);
        if (i === 0) {
          const spectralGlow = new THREE.PointLight(0x5eead4, 2.8, 24, 1.5);
          spectralGlow.position.set(4.5, 1.7, 0);
          car.add(spectralGlow);
        }
      }
      rootGroup.add(car);
      cars.push(car);
    }

    // Start lead car just outside visible horizon curtain (-92 or +92)
    const startHeadX = descriptor.direction === 1 ? -92 : 92;
    cars.forEach((car, i) => {
      const cx = startHeadX - descriptor.direction * i * carPitch;
      car.position.set(cx, 0, 0);
      car.visible = Math.abs(cx) <= EVAPORATE_END_X + 2;
    });

    activeTrains.push({
      descriptor,
      cars,
      carPitch,
      headX: startHeadX,
      evaluatedEntry: false,
      violatedCrossing: false,
      rewarded: false,
      hornPlayed: false,
    });
  };

  const removeTrainInstance = (idx: number) => {
    const inst = activeTrains[idx];
    inst.cars.forEach((c) => rootGroup.remove(c));
    activeTrains.splice(idx, 1);
  };

  const clearAll = () => {
    while (activeTrains.length > 0) {
      removeTrainInstance(0);
    }
  };

  const update = (dt: number, isNight: boolean, barrierProgress: number) => {
    currentNightState = isNight;

    let primaryTrain: ActiveTrainInstance | null = activeTrains[0] || null;
    let maxProximity = 0;
    let activeSpeed = 0;
    let isNearCrossing = false;
    let isBlockingCrossing = false;
    let crossedUnprotected: ScheduledTrain | null = null;
    let completedSafe: ScheduledTrain | null = null;
    let hornTriggerKind: TrainKind | null = null;
    let ghostHornTrigger = false;

    for (let i = activeTrains.length - 1; i >= 0; i--) {
      const inst = activeTrains[i];
      const isGhost = Boolean(inst.descriptor.isGhost);
      const dir = inst.descriptor.direction;
      inst.headX += dir * inst.descriptor.speed * dt;

      const tailIndex = inst.cars.length - 1;
      const tailX = inst.headX - dir * tailIndex * inst.carPitch;

      // Update each car position individually.
      // CRITICAL RULE: For long trains (e.g. 50 cars), cars that passed the far edge
      // evaporate cleanly at the horizon (|x| > 83), while at least the last 3 wagons
      // remain solidly visible on the tracks until they themselves reach the far horizon!
      let minDistToCrossing = Infinity;
      let anyCarOverCrossing = false;

      inst.cars.forEach((car, idx) => {
        const cx = inst.headX - dir * idx * inst.carPitch;
        car.position.x = cx;

        const absX = Math.abs(cx);
        if (absX < minDistToCrossing) minDistToCrossing = absX;
        if (absX < 5.5) anyCarOverCrossing = true;

        // Is this one of the last 3 cars?
        const isLastThree = idx >= Math.max(0, inst.cars.length - 3);
        if (isLastThree) {
          // Keep last 3 wagons visible whenever they are anywhere inside the extended track
          // or approaching from spawn side, only hiding once tail fully exits past far horizon!
          const pastFarExit = dir === 1 ? cx > EVAPORATE_END_X + 3 : cx < -(EVAPORATE_END_X + 3);
          const beforeNearEntry = dir === 1 ? cx < -(EVAPORATE_END_X + 6) : cx > EVAPORATE_END_X + 6;
          car.visible = !pastFarExit && !beforeNearEntry;
        } else {
          car.visible = absX <= EVAPORATE_END_X + 2;
        }
      });

      // Horn trigger when approaching crossing (~45m out)
      const distHead = Math.abs(inst.headX);
      if (!inst.hornPlayed && distHead < 46 && dir * inst.headX < 0) {
        inst.hornPlayed = true;
        if (isGhost) {
          ghostHornTrigger = true;
        } else {
          hornTriggerKind = inst.descriptor.kind;
        }
      }

      // Check crossing status
      if (anyCarOverCrossing) {
        inst.descriptor.status = 'passing';
        if (!isGhost && !inst.evaluatedEntry) {
          inst.evaluatedEntry = true;
          // If barrier is still largely open (< 0.65 closed) when train hits crossing -> violation!
          if (barrierProgress < 0.65) {
            inst.violatedCrossing = true;
            crossedUnprotected = inst.descriptor;
          }
        }
      }

      if (!isGhost && minDistToCrossing < 58) {
        isNearCrossing = true;
        const prox = Math.max(0, Math.min(1, 1 - minDistToCrossing / 55));
        if (prox > maxProximity) {
          maxProximity = prox;
          activeSpeed = inst.descriptor.speed;
          primaryTrain = inst;
        }
      }

      // Block road traffic only for real solid trains
      if (!isGhost) {
        const headAheadProgress = dir * inst.headX;
        const tailAheadProgress = dir * tailX;
        if (anyCarOverCrossing || (headAheadProgress >= -24 && tailAheadProgress <= 6.0)) {
          isBlockingCrossing = true;
        }
      }

      // Check if tail has completely exited far horizon
      const tailClearedFar = dir === 1 ? tailX > EVAPORATE_END_X + 4 : tailX < -(EVAPORATE_END_X + 4);
      if (tailClearedFar) {
        inst.descriptor.status = 'passed';
        if (!isGhost && !inst.rewarded && !inst.violatedCrossing) {
          inst.rewarded = true;
          completedSafe = inst.descriptor;
        }
        removeTrainInstance(i);
      }
    }

    return {
      activeTrain: primaryTrain,
      proximity: maxProximity,
      speed: activeSpeed,
      isNearCrossing,
      isBlockingCrossing,
      crossedUnprotected,
      completedSafe,
      hornTriggerKind,
      ghostHornTrigger,
    };
  };

  const getActiveColliders = () => {
    const boxes: { minX: number; maxX: number; minZ: number; maxZ: number }[] = [];
    for (let i = 0; i < activeTrains.length; i++) {
      const inst = activeTrains[i];
      if (inst.descriptor.isGhost) continue;
      const dir = inst.descriptor.direction;
      const tailX = inst.headX - dir * (inst.cars.length - 1) * inst.carPitch;
      const halfCar = inst.carPitch * 0.48;
      boxes.push({
        minX: Math.min(inst.headX, tailX) - halfCar,
        maxX: Math.max(inst.headX, tailX) + halfCar,
        minZ: -1.45,
        maxZ: 1.45,
      });
    }
    return boxes;
  };

  return {
    group: rootGroup,
    spawnTrain,
    update,
    getActiveColliders,
    clearAll,
    dispose: () => {
      clearAll();
      disposables.forEach((d) => d.dispose());
    },
  };
}
