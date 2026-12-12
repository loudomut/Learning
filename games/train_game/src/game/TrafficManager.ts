import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GameModelCatalog, TrafficCarModelKey } from './GameModelAssets';

type VehicleKind =
  | 'classic_sedan'
  | 'hatchback'
  | 'suv'
  | 'van'
  | 'truck'
  | 'police'
  | 'motorcycle';

interface RoadVehicle {
  group: THREE.Group;
  kind: VehicleKind;
  lane: 1 | -1; // 1 = moving +Z (x = -1.85), -1 = moving -Z (x = +1.85)
  z: number;
  speed: number;
  maxSpeed: number;
  length: number;
  waitTime: number;
  honkCooldown: number;
  headlightMat: THREE.MeshBasicMaterial;
  taillightMat: THREE.MeshBasicMaterial;
  sirenMat?: THREE.MeshBasicMaterial;
  paidToll: boolean;
  playerSwearCooldown: number;
}

export interface TrafficManager {
  group: THREE.Group;
  update: (
    dt: number,
    elapsedSec: number,
    isNight: boolean,
    barrierProgress: number,
    isTrainExpectedSoon: boolean,
    isWeekend: boolean,
    tollActive?: boolean,
    listenerZ?: number,
    trainBlockingCrossing?: boolean,
    playerX?: number,
    playerZ?: number,
  ) => {
    angryDriversCount: number;
    honkEvent: { isMotorcycle: boolean; complaintText: string | null } | null;
    hitPlayerEvent: { isMotorcycle: boolean; nudgeZ: number; shouldSwear: boolean } | null;
    tollCollectedCount: number;
    nearestCarProx: number;
    nearestCarHeavy: boolean;
    nearestMotoProx: number;
    nearestMotoApproaching: boolean;
  };
  getColliders: () => { minX: number; maxX: number; minZ: number; maxZ: number }[];
  checkProjectileHit: (
    x: number,
    y: number,
    z: number,
    radius?: number,
  ) => { hit: boolean; isMotorcycle: boolean; worldX: number; worldZ: number } | null;
  dispose: () => void;
}

export function buildTrafficManager(scene: THREE.Scene, modelCatalog?: GameModelCatalog): TrafficManager {
  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  const disposables: { dispose: () => void }[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const roundedBox = (w: number, h: number, d: number) => {
    const radius = Math.min(0.16, w * 0.14, h * 0.2, d * 0.1);
    return trackGeo(new RoundedBoxGeometry(w, h, d, 2, Math.max(0.012, radius)));
  };

  const tireMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 }));
  const rimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.85, roughness: 0.25 }));
  const chromeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe4e4e7, metalness: 0.9, roughness: 0.2 }));
  const glassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15, metalness: 0.45 }));
  const riderMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.7 }));
  const jeansMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.85 }));
  const helmetMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4f4f5, roughness: 0.2 }));
  const cargoBoxMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd6d3cd, roughness: 0.72 }));
  const policeBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35 }));
  const taxiYellowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35, metalness: 0.2 }));

  const bodyColors = [
    0xb91c1c, // cherry red
    0x2563eb, // cobalt blue
    0xd4d4d8, // silver
    0x374151, // dark graphite
    0x0f766e, // teal
    0xf4f4f5, // white
    0x7c2d12, // burgundy
    0x4d7c0f, // olive green
  ];
  const bodyMats = bodyColors.map((c) =>
    trackMat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.3 })),
  );

  const carWheelGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 12));
  const carHubGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.21, 10));
  const motoTireGeo = trackGeo(new THREE.TorusGeometry(0.26, 0.075, 8, 16));
  const motoHubGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 8));

  const vehicles: RoadVehicle[] = [];
  let spawnTimer = 1.4;
  let globalHonkCooldown = 0;

  const addCarWheels = (g: THREE.Group, halfTrack: number, wheelBaseZ: number, radius = 0.32) => {
    [
      [-halfTrack, wheelBaseZ],
      [halfTrack, wheelBaseZ],
      [-halfTrack, -wheelBaseZ],
      [halfTrack, -wheelBaseZ],
    ].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(carWheelGeo, tireMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, radius, wz);
      const hub = new THREE.Mesh(carHubGeo, rimMat);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(wx, radius, wz);
      g.add(w, hub);
    });
  };

  const createVehicleMesh = (kind: VehicleKind) => {
    const g = new THREE.Group();
    const bMat = bodyMats[Math.floor(Math.random() * bodyMats.length)];
    const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfff7d6 });
    const taillightMat = new THREE.MeshBasicMaterial({ color: 0x991b1b });
    disposables.push(headlightMat, taillightMat);
    const isTaxi = kind === 'classic_sedan' && Math.random() < 0.22;
    const importedKey: TrafficCarModelKey | null = kind === 'classic_sedan'
      ? (isTaxi ? 'taxi' : 'sedan')
      : kind === 'motorcycle' || kind === 'truck' ? null : kind;
    const importedVariants = importedKey ? modelCatalog?.trafficCars?.[importedKey] : undefined;
    if (importedVariants?.length) {
      const source = importedVariants[Math.floor(Math.random() * importedVariants.length)];
      const model = source.clone(true);
      const length = (source.userData.modelLength as number | undefined) ?? 4;
      const modelHeight = (source.userData.modelHeight as number | undefined) ?? 1.55;
      const halfWidth = kind === 'suv' ? 0.8 : 0.64;
      g.add(model);
      [-halfWidth, halfWidth].forEach((x) => {
        const frontLight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.095, 0.035)), headlightMat);
        frontLight.position.set(x, 0.56, length * 0.49);
        const rearLight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.11, 0.035)), taillightMat);
        rearLight.position.set(x, 0.56, -length * 0.49);
        g.add(frontLight, rearLight);
      });
      let sirenMat: THREE.MeshBasicMaterial | undefined;
      if (kind === 'police') {
        sirenMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
        const lightbar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.72, 0.085, 0.18)), sirenMat);
        lightbar.position.set(0, modelHeight * 0.82, 0.08);
        g.add(lightbar);
      } else if (isTaxi) {
        const sign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.08, 0.16)), taxiYellowMat);
        sign.position.set(0, modelHeight * 0.82, 0.08);
        g.add(sign);
      }
      return { group: g, length, headlightMat, taillightMat, sirenMat };
    }

    if (kind === 'motorcycle') {
      // Upgraded detailed motorcycle + seated leaning rider
      const motoColor = bodyMats[Math.floor(Math.random() * bodyMats.length)];

      // Rear & front wheels (Torus tires + hubs)
      [0.64, -0.62].forEach((wz) => {
        const tire = new THREE.Mesh(motoTireGeo, tireMat);
        tire.rotation.y = Math.PI / 2;
        tire.position.set(0, 0.32, wz);
        const hub = new THREE.Mesh(motoHubGeo, rimMat);
        hub.rotation.z = Math.PI / 2;
        hub.position.set(0, 0.32, wz);
        g.add(tire, hub);
      });

      // Engine block & lower frame
      const engine = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.34, 0.56)), rimMat);
      engine.position.set(0, 0.44, 0.02);
      // Chrome exhaust pipe along right side
      const exhaust = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.055, 0.95, 8)), chromeMat);
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(0.18, 0.34, -0.32);

      // Sculpted fuel tank & seat
      const tank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 0.24, 0.46)), motoColor);
      tank.position.set(0, 0.78, 0.22);
      const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.12, 0.52)), tireMat);
      seat.position.set(0, 0.72, -0.24);

      // Angled front fork + fender + handlebars
      const fork = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.72, 0.08)), chromeMat);
      fork.position.set(0, 0.64, 0.5);
      fork.rotation.x = -0.38;
      const handlebar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.04, 0.04)), chromeMat);
      handlebar.position.set(0, 0.98, 0.38);

      // Headlight & taillight
      const head = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 10)), headlightMat);
      head.rotation.x = Math.PI / 2;
      head.position.set(0, 0.84, 0.56);
      const tail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.08, 0.05)), taillightMat);
      tail.position.set(0, 0.68, -0.68);

      // Rider: hips, legs on footpegs, leaning torso, arms reaching handlebars, helmet + visor
      const legs = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.42, 0.28)), jeansMat);
      legs.position.set(0, 0.64, -0.08);
      const torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.54, 0.26)), riderMat);
      torso.position.set(0, 1.04, -0.14);
      torso.rotation.x = 0.28; // leaning forward!
      const armL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.09, 0.44)), riderMat);
      armL.position.set(-0.22, 1.06, 0.14);
      armL.rotation.x = 0.35;
      const armR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.09, 0.44)), riderMat);
      armR.position.set(0.22, 1.06, 0.14);
      armR.rotation.x = 0.35;
      const helmet = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.16, 12, 12)), helmetMat);
      helmet.position.set(0, 1.4, -0.02);
      const visor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.09, 0.12)), glassMat);
      visor.position.set(0, 1.4, 0.1);

      g.add(
        engine, exhaust, tank, seat, fork, handlebar, head, tail,
        legs, torso, armL, armR, helmet, visor,
      );
      return { group: g, length: 2.0, headlightMat, taillightMat };
    }

    if (kind === 'truck') {
      const len = 6.2;
      const cab = new THREE.Mesh(roundedBox(2.05, 1.65, 1.85), bMat);
      cab.position.set(0, 1.22, 2.0);
      const wind = new THREE.Mesh(roundedBox(1.82, 0.6, 0.12), glassMat);
      wind.position.set(0, 1.55, 2.94);
      const cargo = new THREE.Mesh(roundedBox(2.15, 2.05, 3.85), cargoBoxMat);
      cargo.position.set(0, 1.48, -1.05);
      const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 0.25, 5.8)), tireMat);
      chassis.position.set(0, 0.46, 0);

      addCarWheels(g, 0.98, 2.05, 0.38);
      [-0.75, 0.75].forEach((lx) => {
        const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.16, 0.06)), headlightMat);
        hl.position.set(lx, 0.66, 2.95);
        const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.16, 0.06)), taillightMat);
        tl.position.set(lx, 0.62, -2.98);
        g.add(hl, tl);
      });
      g.add(cab, wind, cargo, chassis);
      return { group: g, length: len, headlightMat, taillightMat };
    }

    if (kind === 'van') {
      const len = 4.6;
      const body = new THREE.Mesh(roundedBox(1.88, 1.48, len), bMat);
      body.position.y = 1.06;
      const wind = new THREE.Mesh(roundedBox(1.66, 0.53, 0.72), glassMat);
      wind.position.set(0, 1.32, 1.68);
      const sideWin = new THREE.Mesh(roundedBox(1.92, 0.46, 2.12), glassMat);
      sideWin.position.set(0, 1.34, -0.2);
      addCarWheels(g, 0.9, 1.45);
      [-0.65, 0.65].forEach((lx) => {
        const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.16, 0.06)), headlightMat);
        hl.position.set(lx, 0.62, len / 2 + 0.02);
        const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.16, 0.06)), taillightMat);
        tl.position.set(lx, 0.64, -len / 2 - 0.02);
        g.add(hl, tl);
      });
      g.add(body, wind, sideWin);
      return { group: g, length: len, headlightMat, taillightMat };
    }

    if (kind === 'suv') {
      const len = 4.2;
      const lower = new THREE.Mesh(roundedBox(1.86, 0.85, len), bMat);
      lower.position.y = 0.76;
      const cabin = new THREE.Mesh(roundedBox(1.7, 0.68, 2.38), bMat);
      cabin.position.set(0, 1.48, -0.35);
      const win = new THREE.Mesh(roundedBox(1.73, 0.45, 2.17), glassMat);
      win.position.set(0, 1.5, -0.35);
      // Roof rack + spare wheel on rear door
      const rack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.08, 1.8)), tireMat);
      rack.position.set(0, 1.86, -0.4);
      const spare = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 12)), tireMat);
      spare.rotation.x = Math.PI / 2;
      spare.position.set(0, 0.98, -len / 2 - 0.08);
      addCarWheels(g, 0.9, 1.35, 0.34);
      [-0.65, 0.65].forEach((lx) => {
        const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.16, 0.06)), headlightMat);
        hl.position.set(lx, 0.72, len / 2 + 0.02);
        const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.16, 0.06)), taillightMat);
        tl.position.set(lx, 0.74, -len / 2 - 0.02);
        g.add(hl, tl);
      });
      g.add(lower, cabin, win, rack, spare);
      return { group: g, length: len, headlightMat, taillightMat };
    }

    if (kind === 'hatchback') {
      const len = 3.55;
      const lower = new THREE.Mesh(roundedBox(1.72, 0.62, len), bMat);
      lower.position.y = 0.62;
      const cabin = new THREE.Mesh(roundedBox(1.52, 0.55, 1.98), bMat);
      cabin.position.set(0, 1.18, -0.38);
      const win = new THREE.Mesh(roundedBox(1.55, 0.4, 1.78), glassMat);
      win.position.set(0, 1.2, -0.38);
      addCarWheels(g, 0.84, 1.12);
      [-0.58, 0.58].forEach((lx) => {
        const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.15, 0.06)), headlightMat);
        hl.position.set(lx, 0.6, len / 2 + 0.02);
        const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.15, 0.06)), taillightMat);
        tl.position.set(lx, 0.64, -len / 2 - 0.02);
        g.add(hl, tl);
      });
      g.add(lower, cabin, win);
      return { group: g, length: len, headlightMat, taillightMat };
    }

    // classic_sedan (or police DПС patrol / taxi!)
    const isPolice = kind === 'police';
    const carMat = isPolice ? bodyMats[5] : isTaxi ? taxiYellowMat : bMat;
    const len = 3.95;

    const lower = new THREE.Mesh(roundedBox(1.74, 0.62, len), carMat);
    lower.position.y = 0.62;
    const cabin = new THREE.Mesh(roundedBox(1.54, 0.55, 1.9), carMat);
    cabin.position.set(0, 1.18, -0.15);
    const win = new THREE.Mesh(roundedBox(1.57, 0.4, 1.72), glassMat);
    win.position.set(0, 1.18, -0.15);
    // Chrome bumpers
    const bumperF = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.78, 0.12, 0.12)), chromeMat);
    bumperF.position.set(0, 0.42, len / 2 + 0.03);
    const bumperB = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.78, 0.12, 0.12)), chromeMat);
    bumperB.position.set(0, 0.42, -len / 2 - 0.03);

    addCarWheels(g, 0.86, 1.24);
    [-0.58, 0.58].forEach((lx) => {
      const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.16, 0.06)), headlightMat);
      hl.position.set(lx, 0.62, len / 2 + 0.02);
      const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.16, 0.06)), taillightMat);
      tl.position.set(lx, 0.64, -len / 2 - 0.02);
      g.add(hl, tl);
    });
    g.add(lower, cabin, win, bumperF, bumperB);

    let sirenMat: THREE.MeshBasicMaterial | undefined;
    if (isPolice) {
      const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.77, 0.14, len - 0.1)), policeBlueMat);
      stripe.position.y = 0.65;
      sirenMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
      disposables.push(sirenMat);
      const lightbar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.1, 0.2)), sirenMat);
      lightbar.position.set(0, 1.5, -0.1);
      g.add(stripe, lightbar);
    } else if (isTaxi) {
      const sign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.1, 0.16)), headlightMat);
      sign.position.set(0, 1.5, 0.1);
      g.add(sign);
    }

    return { group: g, length: len, headlightMat, taillightMat, sirenMat };
  };

  const trySpawnVehicle = (isWeekend: boolean) => {
    const lane: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const spawnZ = lane === 1 ? -84 : 84;
    if (vehicles.some((v) => v.lane === lane && Math.abs(v.z - spawnZ) < 15)) return;

    const r = Math.random();
    const kind: VehicleKind =
      r < (isWeekend ? 0.28 : 0.2)
        ? 'motorcycle'
        : r < 0.42
          ? 'classic_sedan'
          : r < 0.6
            ? 'hatchback'
            : r < 0.76
              ? 'suv'
              : r < 0.88
                ? 'van'
                : r < 0.96
                  ? 'truck'
                  : 'police';

    const { group, length, headlightMat, taillightMat, sirenMat } = createVehicleMesh(kind);
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && !(obj.material instanceof THREE.MeshBasicMaterial)) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    const xPos = lane === 1 ? -1.85 : 1.85;
    group.position.set(xPos, 0.04, spawnZ);
    group.rotation.y = lane === 1 ? 0 : Math.PI;
    rootGroup.add(group);

    const maxSpeed =
      kind === 'motorcycle'
        ? 14.5
        : kind === 'truck'
          ? 9.2
          : kind === 'van'
            ? 10.6
            : kind === 'police'
              ? 13.5
              : 12.2;

    vehicles.push({
      group,
      kind,
      lane,
      z: spawnZ,
      speed: maxSpeed,
      maxSpeed,
      length,
      waitTime: 0,
      honkCooldown: 1.5 + Math.random() * 2.5,
      headlightMat,
      taillightMat,
      sirenMat,
      paidToll: false,
      playerSwearCooldown: 0,
    });
  };

  const update = (
    dt: number,
    elapsedSec: number,
    isNight: boolean,
    barrierProgress: number,
    isTrainExpectedSoon: boolean,
    isWeekend: boolean,
    tollActive = false,
    listenerZ = 5.5,
    trainBlockingCrossing = false,
    playerX?: number,
    playerZ?: number,
  ) => {
    globalHonkCooldown = Math.max(0, globalHonkCooldown - dt);
    spawnTimer -= dt;
    if (spawnTimer <= 0 && vehicles.length < (isWeekend ? 14 : 11)) {
      trySpawnVehicle(isWeekend);
      spawnTimer = (isWeekend ? 1.8 : 2.4) + Math.random() * 2.5;
    }

    const barrierClosed = barrierProgress > 0.18;
    const mustStopForCrossing = barrierClosed || trainBlockingCrossing;
    let angryDriversCount = 0;
    let tollCollectedCount = 0;
    let honkEvent: { isMotorcycle: boolean; complaintText: string | null } | null = null;
    let hitPlayerEvent: { isMotorcycle: boolean; nudgeZ: number; shouldSwear: boolean } | null = null;
    let nearestCarProx = 0;
    let nearestCarHeavy = false;
    let nearestMotoProx = 0;
    let nearestMotoApproaching = true;

    for (let i = vehicles.length - 1; i >= 0; i--) {
      const v = vehicles[i];
      v.playerSwearCooldown = Math.max(0, v.playerSwearCooldown - dt);
      let targetSpeed = v.maxSpeed;
      let collidedPlayer = false;

      // Updated stop lines (z = ±4.4) for relocated barrier at z = ±2.45
      const stopLineZ = v.lane === 1 ? -4.4 : 4.4;
      const distToStop =
        v.lane === 1 ? stopLineZ - (v.z + v.length / 2) : v.z - v.length / 2 - stopLineZ;

      if (mustStopForCrossing && distToStop > -0.6 && distToStop < 18) {
        if (distToStop <= 0.45) {
          targetSpeed = 0;
        } else {
          targetSpeed = Math.min(targetSpeed, distToStop * 1.15);
        }
      }

      for (let j = 0; j < vehicles.length; j++) {
        if (i === j) continue;
        const other = vehicles[j];
        if (other.lane !== v.lane) continue;
        const gap =
          v.lane === 1
            ? other.z - other.length / 2 - (v.z + v.length / 2)
            : v.z - v.length / 2 - (other.z + other.length / 2);
        if (gap > 0 && gap < 14) {
          if (gap < 2.2) targetSpeed = 0;
          else targetSpeed = Math.min(targetSpeed, (gap - 2.0) * 1.4);
        }
      }

      // Check player collision in vehicle's lane (cars crash into player, stop & driver yells!)
      const laneX = v.lane === 1 ? -1.85 : 1.85;
      const halfW = v.kind === 'motorcycle' ? 0.42 : 0.96;
      const halfL = v.length * 0.5;
      const playerR = 0.29;
      if (
        playerX !== undefined &&
        playerZ !== undefined &&
        Math.abs(playerX - laneX) <= halfW + playerR
      ) {
        const gapToPlayer =
          v.lane === 1
            ? playerZ - playerR - (v.z + halfL)
            : v.z - halfL - (playerZ + playerR);
        if (gapToPlayer <= 0.35 && gapToPlayer > -halfL * 1.15) {
          collidedPlayer = true;
          const prevSpeed = v.speed;
          targetSpeed = 0;
          v.speed = 0;
          if (v.lane === 1 && v.z + halfL > playerZ - playerR - 0.02) {
            v.z = playerZ - playerR - 0.02 - halfL;
          } else if (v.lane === -1 && v.z - halfL < playerZ + playerR + 0.02) {
            v.z = playerZ + playerR + 0.02 + halfL;
          }
          if (prevSpeed > 1.8 || v.playerSwearCooldown <= 0) {
            const shouldSwear = v.playerSwearCooldown <= 0;
            if (shouldSwear) {
              v.playerSwearCooldown = 3.6;
            }
            hitPlayerEvent = {
              isMotorcycle: v.kind === 'motorcycle',
              nudgeZ: prevSpeed > 3.0 ? v.lane * 0.4 : 0,
              shouldSwear,
            };
          }
        }
      }

      if (!collidedPlayer) {
        const accel = targetSpeed < v.speed ? (trainBlockingCrossing ? 22 : 14) : 6.5;
        v.speed = THREE.MathUtils.lerp(v.speed, targetSpeed, Math.min(1, accel * dt));
      }
      const prevZ = v.z;
      v.z += v.lane * v.speed * dt;
      v.group.position.z = v.z;

      if (
        tollActive &&
        !v.paidToll &&
        ((v.lane === 1 && prevZ < 3.2 && v.z >= 3.2) || (v.lane === -1 && prevZ > 3.2 && v.z <= 3.2))
      ) {
        v.paidToll = true;
        tollCollectedCount += 1;
      }

      const isBraking = v.speed < v.maxSpeed * 0.45;
      v.headlightMat.color.setHex(isNight ? 0xfff8dc : 0xd4d4d8);
      if (isNight) v.headlightMat.color.multiplyScalar(1.65);
      v.taillightMat.color.setHex(isBraking ? 0xff2222 : isNight ? 0xef4444 : 0x7f1d1d);
      if (isBraking || isNight) v.taillightMat.color.multiplyScalar(isBraking ? 1.7 : 1.35);
      if (v.sirenMat) {
        v.sirenMat.color
          .setHex(Math.floor(elapsedSec * 6) % 2 === 0 ? 0x3b82f6 : 0xef4444)
          .multiplyScalar(1.85);
      }

      const isStoppedAtGate = barrierClosed && v.speed < 0.8 && Math.abs(v.z) < 26;
      if (isStoppedAtGate && !isTrainExpectedSoon) {
        v.waitTime += dt;
        if (v.waitTime > 2.2) {
          angryDriversCount++;
          v.honkCooldown -= dt;
          if (Math.floor(v.waitTime * 5) % 4 === 0) {
            v.headlightMat.color.setHex(0xffffff);
          }
          if (v.honkCooldown <= 0 && globalHonkCooldown <= 0) {
            v.honkCooldown = 4.0 + Math.random() * 4.5;
            globalHonkCooldown = 1.8;
            honkEvent = {
              isMotorcycle: v.kind === 'motorcycle',
              complaintText: null,
            };
          }
        }
      } else {
        v.waitTime = Math.max(0, v.waitTime - dt * 2);
      }

      const distZ = Math.abs(v.z - listenerZ);
      const speedFactor = THREE.MathUtils.clamp(v.speed / 10, 0, 1);
      if (v.kind === 'motorcycle') {
        const mProx = Math.pow(THREE.MathUtils.clamp(1 - distZ / 32, 0, 1), 1.65) * speedFactor;
        if (mProx > nearestMotoProx) {
          nearestMotoProx = mProx;
          nearestMotoApproaching = (v.z - listenerZ) * v.lane <= 0;
        }
      } else {
        const cProx = Math.pow(THREE.MathUtils.clamp(1 - distZ / 26, 0, 1), 1.85) * speedFactor;
        if (cProx > nearestCarProx) {
          nearestCarProx = cProx;
          nearestCarHeavy = v.kind === 'truck' || v.kind === 'van';
        }
      }

      if (Math.abs(v.z) > 86) {
        rootGroup.remove(v.group);
        vehicles.splice(i, 1);
      }
    }

    return {
      angryDriversCount,
      honkEvent,
      hitPlayerEvent,
      tollCollectedCount,
      nearestCarProx,
      nearestCarHeavy,
      nearestMotoProx,
      nearestMotoApproaching,
    };
  };

  const getColliders = () =>
    vehicles.map((v) => {
      const laneX = v.lane === 1 ? -1.85 : 1.85;
      const halfW = v.kind === 'motorcycle' ? 0.38 : 0.94;
      const halfL = v.length * 0.5;
      return {
        minX: laneX - halfW,
        maxX: laneX + halfW,
        minZ: v.z - halfL,
        maxZ: v.z + halfL,
      };
    });

  const checkProjectileHit = (x: number, y: number, z: number, radius = 0.35) => {
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const vx = v.group.position.x;
      const halfW = v.kind === 'motorcycle' ? 0.55 : 1.05;
      const halfL = v.length * 0.5 + 0.15;
      const maxH = v.kind === 'truck' ? 2.65 : v.kind === 'van' ? 2.05 : 1.78;
      if (
        Math.abs(x - vx) <= halfW + radius &&
        Math.abs(z - v.z) <= halfL + radius &&
        y >= -0.05 &&
        y <= maxH + radius
      ) {
        return {
          hit: true,
          isMotorcycle: v.kind === 'motorcycle',
          worldX: vx,
          worldZ: v.z,
        };
      }
    }
    return null;
  };

  return {
    group: rootGroup,
    update,
    getColliders,
    checkProjectileHit,
    dispose: () => {
      vehicles.forEach((v) => rootGroup.remove(v.group));
      vehicles.length = 0;
      disposables.forEach((d) => d.dispose());
    },
  };
}
