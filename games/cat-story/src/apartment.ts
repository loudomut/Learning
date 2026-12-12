import * as THREE from 'three';
import type { RetroMaterialFactory } from './retroPipeline';
import type { ApartmentTextures } from './textures';
import type {
  AABBCollider,
  BowlState,
  CageState,
  DoorObject,
  HidingZone,
  KnockableProp,
  LitterState,
  PropMaterialType,
  RoomZone,
  ScratchSpot,
  TunnelSystem,
} from './types';

export interface ApartmentWorld {
  root: THREE.Group;
  colliders: AABBCollider[];
  doors: DoorObject[];
  hidingZones: HidingZone[];
  props: KnockableProp[];
  litter: LitterState;
  tunnel: TunnelSystem;
  cage: CageState;
  bowl: BowlState;
  scratchSpots: ScratchSpot[];
  sleepSpots: Array<{ id: string; label: string; position: THREE.Vector3; radius: number }>;
  patrolWaypoints: THREE.Vector3[];
  bedSleepPos: THREE.Vector3;
  bridePos: THREE.Vector3;
  brideGroup: THREE.Group;
  brideTail: THREE.Group;
  getZoneAt: (x: number, z: number) => RoomZone;
}

export function buildApartment(
  parentScene: THREE.Scene,
  tex: ApartmentTextures,
  retro: RetroMaterialFactory,
): ApartmentWorld {
  const scene = new THREE.Group();
  parentScene.add(scene);

  const colliders: AABBCollider[] = [];
  const doors: DoorObject[] = [];
  const hidingZones: HidingZone[] = [];
  const props: KnockableProp[] = [];
  const scratchSpots: ScratchSpot[] = [];
  const sleepSpots: Array<{ id: string; label: string; position: THREE.Vector3; radius: number }> = [];

  const addCollider = (
    id: string,
    cx: number,
    cz: number,
    w: number,
    d: number,
    minY: number,
    maxY: number,
    extra?: Partial<AABBCollider>,
  ): AABBCollider => {
    const col: AABBCollider = {
      id,
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minY,
      maxY,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      blocksOwner: true,
      ...extra,
    };
    colliders.push(col);
    return col;
  };

  // Shared Flat-Shaded Retro Diffuse Materials (zero PBR gloss/reflections)
  const oakMat = retro.lambert({ color: 0x6e4e32 });
  const darkWoodMat = retro.lambert({ color: 0x3b281a });
  const creamPaintMat = retro.lambert({ color: 0x8d877a });
  const sageCabinetMat = retro.lambert({ color: 0x4a594d });
  const cabinetFrontMat = retro.lambert({ map: tex.cabinetDrawer });
  const counterTopMat = retro.lambert({ color: 0x7d796f });
  const wallMat = retro.lambert({ map: tex.wallPlaster });
  const exteriorWallMat = retro.lambert({ map: tex.exteriorBrick });
  const baseboardMat = retro.lambert({ color: 0x50493e });
  const steelMat = retro.lambert({ map: tex.brushedSteel });
  const chromeMat = retro.lambert({ color: 0x868e91 });
  const brassMat = retro.lambert({ color: 0x8c7032 });
  const porcelainMat = retro.lambert({ color: 0x9e9c94 });
  const doorFaceMat = retro.lambert({ map: tex.doorPanel });
  const grateMat = retro.lambert({
    map: tex.cageGrate,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
  });

  // =========================================================================
  // 1. FLOORS BY ZONE (Bathroom split around litter shaft hole)
  // =========================================================================
  const makeFloorRect = (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    map: THREE.CanvasTexture,
    tileSize = 1.7,
  ) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    if (w <= 0.01 || d <= 0.01) return;
    const cloned = map.clone();
    cloned.minFilter = THREE.NearestFilter;
    cloned.magFilter = THREE.NearestFilter;
    cloned.generateMipmaps = false;
    cloned.anisotropy = 1;
    cloned.needsUpdate = true;
    cloned.repeat.set(w / tileSize, d / tileSize);
    const mat = retro.lambert({ map: cloned });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d, 2, 2), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
    scene.add(mesh);
  };

  makeFloorRect(-6.5, -1.0, -5.25, 0.3, tex.woodFloor);
  makeFloorRect(-1.0, 6.5, -5.25, 0.3, tex.woodFloor);
  makeFloorRect(-1.0, 6.5, 0.3, 5.25, tex.kitchenTile);

  // Bathroom with rectangular shaft cutout at (-5.45, 4.3)
  makeFloorRect(-6.5, -1.0, 0.3, 4.05, tex.bathTile);
  makeFloorRect(-6.5, -1.0, 4.55, 5.25, tex.bathTile);
  makeFloorRect(-6.5, -5.74, 4.05, 4.55, tex.bathTile);
  makeFloorRect(-5.16, -1.0, 4.05, 4.55, tex.bathTile);

  // Grimy plaster ceiling & dark shingle roof
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(13.2, 10.7, 4, 4),
    retro.lambert({ color: 0x625c50, side: THREE.FrontSide }),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 3.1, 0);
  scene.add(ceiling);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(13.6, 0.35, 11.1),
    retro.lambert({ color: 0x3b261e }),
  );
  roof.position.set(0, 3.3, 0);
  scene.add(roof);

  // Rugs
  const livingRug = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.018, 2.4),
    retro.lambert({ map: tex.livingRug }),
  );
  livingRug.position.set(2.5, 0.009, -2.25);
  scene.add(livingRug);

  const bedRug = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.018, 1.4),
    retro.lambert({ map: tex.bedroomRug }),
  );
  bedRug.position.set(-2.9, 0.009, -2.5);
  scene.add(bedRug);

  // =========================================================================
  // 2. WALLS, WINDOW COLLIDERS, LOW-POLY CURTAINS & 360° GLOOMY YARD
  // =========================================================================
  const wallH = 3.1;
  const wallT = 0.2;

  const addWallSegment = (id: string, x: number, z: number, w: number, d: number, h = wallH, baseY = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    mesh.position.set(x, baseY + h / 2, z);
    scene.add(mesh);

    if (baseY === 0) {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.09, d + 0.02), baseboardMat);
      trim.position.set(x, 0.045, z);
      scene.add(trim);
    }

    addCollider(id, x, z, w, d, baseY, baseY + h);
  };

  addWallSegment('wall_south', 0, 5.25, 13.2, wallT);
  addWallSegment('wall_west', -6.5, 0, wallT, 10.7);
  addWallSegment('wall_east', 6.5, 0, wallT, 10.7);

  // Exterior brick facade panels
  const addFacade = (x: number, z: number, w: number, d: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, wallH + 0.1, d), exteriorWallMat);
    m.position.set(x, (wallH + 0.1) / 2, z);
    scene.add(m);
  };
  addFacade(0, 5.37, 13.3, 0.06);
  addFacade(-6.62, 0, 0.06, 10.8);
  addFacade(6.62, 0, 0.06, 10.8);

  // North wall with two window openings
  addWallSegment('wall_north_1', -5.6, -5.25, 2.0, wallT);
  addWallSegment('wall_north_2', -0.7, -5.25, 4.2, wallT);
  addWallSegment('wall_north_3', 5.2, -5.25, 2.8, wallT);
  addWallSegment('wall_north_win1_low', -3.7, -5.25, 1.8, wallT, 0.82, 0);
  addWallSegment('wall_north_win1_hi', -3.7, -5.25, 1.8, wallT, 0.65, 2.45);
  addWallSegment('wall_north_win2_low', 2.6, -5.25, 2.4, wallT, 0.82, 0);
  addWallSegment('wall_north_win2_hi', 2.6, -5.25, 2.4, wallT, 0.65, 2.45);

  const buildWindowWithCurtains = (id: string, cx: number, width: number, curtainTint: number) => {
    const group = new THREE.Group();
    group.position.set(cx, 0.82, -5.25);

    const sill = new THREE.Mesh(new THREE.BoxGeometry(width + 0.16, 0.05, 0.32), oakMat);
    sill.position.set(0, 0.025, 0.04);
    group.add(sill);

    const topBar = new THREE.Mesh(new THREE.BoxGeometry(width, 0.07, 0.12), creamPaintMat);
    topBar.position.set(0, 1.6, 0);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.63, 0.12), creamPaintMat);
    sideL.position.set(-width / 2 + 0.035, 0.82, 0);
    const sideR = sideL.clone();
    sideR.position.x = width / 2 - 0.035;
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.62, 0.1), creamPaintMat);
    mullion.position.set(0, 0.82, 0);
    group.add(topBar, sideL, sideR, mullion);

    // Dirty translucent PS1 glass pane
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(width - 0.06, 1.56),
      retro.basic({
        color: 0x3b4d4a,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
      }),
    );
    glass.position.set(0, 0.82, 0);
    group.add(glass);
    addCollider(`win_glass_${id}`, cx, -5.25, width, 0.22, 0.82, 2.45);

    const rodW = width + 0.68;
    const rod = new THREE.Mesh(new THREE.BoxGeometry(rodW, 0.03, 0.03), brassMat);
    rod.position.set(0, 1.76, 0.17);
    group.add(rod);

    // Low-poly textured curtain panels (2 boxes per window instead of 8 cylinders)
    const curtainMat = retro.lambert({ map: tex.curtainFabric, color: curtainTint });
    const curtainH = 2.48;
    [-1, 1].forEach((side) => {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.32, curtainH, 0.08), curtainMat);
      panel.position.set(side * (width / 2 + 0.14), 1.74 - curtainH / 2, 0.17);
      group.add(panel);
    });

    scene.add(group);
  };

  buildWindowWithCurtains('bed', -3.7, 1.8, 0xa8b5ac);
  buildWindowWithCurtains('living', 2.6, 2.4, 0xc7a387);

  // =========================================================================
  // 2B. GROUND-LEVEL 360° GLOOMY COURTYARD + LOW-POLY TREES + FENCE
  // =========================================================================
  {
    const outdoor = new THREE.Group();
    const grassMat = retro.lambert({ map: tex.grassYard });

    const addLawnStrip = (minX: number, maxX: number, minZ: number, maxZ: number) => {
      const w = maxX - minX;
      const d = maxZ - minZ;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d, 4, 4), grassMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set((minX + maxX) / 2, -0.01, (minZ + maxZ) / 2);
      outdoor.add(m);
    };
    addLawnStrip(-18, 18, -18, -5.25);
    addLawnStrip(-18, 18, 5.25, 18);
    addLawnStrip(-18, -6.5, -5.25, 5.25);
    addLawnStrip(6.5, 18, -5.25, 5.25);

    const pathWalk = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 2.2, 6, 1),
      retro.lambert({ color: 0x5c574d }),
    );
    pathWalk.rotation.x = -Math.PI / 2;
    pathWalk.position.set(0, 0.004, -10.6);
    outdoor.add(pathWalk);

    // Neighboring grim brutalist/brick apartment building across yard
    const bldg = new THREE.Mesh(
      new THREE.BoxGeometry(24, 10, 5),
      retro.lambert({ map: tex.exteriorBrick }),
    );
    bldg.position.set(0, 5.0, -17.5);
    outdoor.add(bldg);

    const darkWinMat = retro.lambert({ color: 0x1e2528 });
    const litWinMat = retro.basic({ color: 0x8f7443 });
    for (let floor = 0; floor < 3; floor++) {
      for (let wx = -8; wx <= 8; wx += 2.6) {
        const isLit = (floor * 7 + Math.round(wx)) % 5 === 0;
        const wPane = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.4, 0.12), isLit ? litWinMat : darkWinMat);
        wPane.position.set(wx, 1.8 + floor * 2.7, -14.95);
        outdoor.add(wPane);
      }
    }

    // Perimeter wooden yard fence
    const fenceMat = retro.lambert({ color: 0x423020 });
    const addFence = (x: number, z: number, w: number, d: number) => {
      const f = new THREE.Mesh(new THREE.BoxGeometry(w, 1.25, d), fenceMat);
      f.position.set(x, 0.625, z);
      outdoor.add(f);
      addCollider(`fence_${x}_${z}`, x, z, w, d, 0, 1.8, { blocksOwner: false });
    };
    addFence(0, -14.5, 29, 0.25);
    addFence(0, 14.5, 29, 0.25);
    addFence(-14.5, 0, 0.25, 29);
    addFence(14.5, 0, 0.25, 29);

    // Low-poly angular PS1 trees (5-sided trunks + octahedral/conical crowns)
    const trunkMat = retro.lambert({ color: 0x3b2a1c });
    const leafMat1 = retro.lambert({ color: 0x2f4725 });
    const leafMat2 = retro.lambert({ color: 0x3b572f });
    [
      { x: -5.4, z: -8.2, s: 1.05 },
      { x: -1.1, z: -9.4, s: 0.95 },
      { x: 2.2, z: -8.6, s: 1.1 },
      { x: 5.5, z: -9.2, s: 0.95 },
      { x: -9.5, z: 2.0, s: 1.0 },
      { x: 9.5, z: 1.5, s: 1.05 },
      { x: 0.5, z: 9.2, s: 1.0 },
    ].forEach((t, idx) => {
      const tree = new THREE.Group();
      tree.position.set(t.x, 0, t.z);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * t.s, 0.24 * t.s, 2.5 * t.s, 5), trunkMat);
      trunk.position.y = 1.25 * t.s;
      const c1 = new THREE.Mesh(
        new THREE.ConeGeometry(1.15 * t.s, 2.1 * t.s, 6),
        idx % 2 === 0 ? leafMat1 : leafMat2,
      );
      c1.position.set(0, 2.8 * t.s, 0);
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.85 * t.s, 1.5 * t.s, 6), leafMat2);
      c2.position.set(0, 3.65 * t.s, 0);
      tree.add(trunk, c1, c2);
      outdoor.add(tree);
    });

    scene.add(outdoor);
  }

  // =========================================================================
  // 2C. THE BRIDE CAT OUTSIDE THE WINDOW (-3.5, 0, -7.25) - Low-Poly PS1
  // =========================================================================
  const bridePos = new THREE.Vector3(-3.5, 0, -7.25);
  const brideGroup = new THREE.Group();
  brideGroup.position.copy(bridePos);
  const brideTail = new THREE.Group();
  {
    const whiteFur = retro.lambert({ map: tex.brideFur });
    const pinkMat = retro.lambert({ color: 0xc25b78 });
    const eyeMat = retro.basic({ color: 0x4be096 }); // Slightly eerie glowing PS1 cat eyes

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.34, 6), whiteFur);
    body.rotation.x = Math.PI / 2.6;
    body.position.set(0, 0.22, 0);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.2), whiteFur);
    chest.position.set(0, 0.26, 0.1);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.19, 0.2), whiteFur);
    head.position.set(0, 0.44, 0.16);

    [-0.072, 0.072].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.09, 4), whiteFur);
      ear.position.set(ex, 0.56, 0.15);
      ear.rotation.z = -ex * 2.0;
      brideGroup.add(ear);
    });

    // Pink ribbon bow
    const bow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.03), pinkMat);
    bow.position.set(0, 0.55, 0.21);

    [-0.048, 0.048].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.024, 0.015), eyeMat);
      eye.position.set(ex, 0.46, 0.262);
      brideGroup.add(eye);
    });
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.018, 0.015), pinkMat);
    nose.position.set(0, 0.42, 0.265);

    [-0.065, 0.065].forEach((px) => {
      const paw = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.06), whiteFur);
      paw.position.set(px, 0.09, 0.17);
      brideGroup.add(paw);
    });

    brideTail.position.set(0, 0.14, -0.14);
    const tailSeg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.3), whiteFur);
    tailSeg.rotation.x = 0.55;
    tailSeg.position.set(0, 0.09, -0.12);
    brideTail.add(tailSeg);

    brideGroup.add(body, chest, head, bow, nose, brideTail);
    scene.add(brideGroup);
  }

  // =========================================================================
  // 3. INTERIOR PARTITION WALLS + TEXTURE-DETAILED HINGED DOORS
  // =========================================================================
  const createDoor = (
    id: string,
    name: string,
    axis: 'x' | 'z',
    hingeX: number,
    hingeZ: number,
    width: number,
    swingSign: 1 | -1,
    startOpen = false,
  ) => {
    const height = 2.16;
    const thickness = 0.06;

    const frameGroup = new THREE.Group();
    const cx = axis === 'z' ? hingeX : hingeX + width / 2;
    const cz = axis === 'z' ? hingeZ + width / 2 : hingeZ;
    frameGroup.position.set(cx, 0, cz);
    if (axis === 'z') frameGroup.rotation.y = Math.PI / 2;

    const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.08, height, 0.22), darkWoodMat);
    jambL.position.set(-width / 2 - 0.02, height / 2, 0);
    const jambR = jambL.clone();
    jambR.position.x = width / 2 + 0.02;
    const head = new THREE.Mesh(new THREE.BoxGeometry(width + 0.12, 0.08, 0.22), darkWoodMat);
    head.position.set(0, height + 0.02, 0);
    frameGroup.add(jambL, jambR, head);
    scene.add(frameGroup);

    const pivot = new THREE.Group();
    pivot.position.set(hingeX, 0, hingeZ);

    // Single textured slab per door (panels, brass plate, keyhole & scratches baked in texture!)
    const slab =
      axis === 'z'
        ? new THREE.Mesh(new THREE.BoxGeometry(thickness, height - 0.02, width - 0.02), doorFaceMat)
        : new THREE.Mesh(new THREE.BoxGeometry(width - 0.02, height - 0.02, thickness), doorFaceMat);
    slab.position.set(axis === 'z' ? 0 : width / 2, height / 2, axis === 'z' ? width / 2 : 0);

    pivot.add(slab);
    scene.add(pivot);

    const closedAngle = 0;
    const openAngle = swingSign * (Math.PI * 0.48);
    pivot.rotation.y = startOpen ? openAngle : closedAngle;

    const col = addCollider(
      `door_col_${id}`,
      cx,
      cz,
      axis === 'z' ? 0.14 : width,
      axis === 'z' ? width : 0.14,
      0,
      height,
      { disabled: startOpen, blocksOwner: false },
    );

    doors.push({
      id,
      name,
      pivot,
      hingePos: new THREE.Vector3(hingeX, 0, hingeZ),
      closedAngle,
      openAngle,
      currentAngle: pivot.rotation.y,
      isOpen: startOpen,
      collider: col,
      center: new THREE.Vector3(cx, 0, cz),
      axis,
      width,
    });
  };

  addWallSegment('div_v_north', -1.0, -3.55, 0.16, 3.4);
  addWallSegment('div_v_door1_top', -1.0, -1.25, 0.16, 1.2, 0.92, 2.18);
  createDoor('bed_living', 'Дверь в спальню', 'z', -1.0, -1.85, 1.2, -1, false);

  addWallSegment('div_v_mid', -1.0, 0.35, 0.16, 2.0);
  addWallSegment('div_v_door2_top', -1.0, 1.95, 0.16, 1.2, 0.92, 2.18);
  createDoor('bath_kitchen', 'Дверь на кухню', 'z', -1.0, 1.35, 1.2, 1, false);
  addWallSegment('div_v_south', -1.0, 3.9, 0.16, 2.7);

  addWallSegment('div_h_west', -5.375, 0.3, 2.25, 0.16);
  addWallSegment('div_h_door_top', -3.65, 0.3, 1.2, 0.16, 0.92, 2.18);
  createDoor('bed_bath', 'Дверь в ванную', 'x', -4.25, 0.3, 1.2, 1, false);
  addWallSegment('div_h_mid', -2.025, 0.3, 2.05, 0.16);
  addWallSegment('div_h_east_stub', -0.35, 0.3, 1.3, 0.16);

  // =========================================================================
  // 4. LOW-POLY KNOCKABLE PHYSICS PROPS (20-80 tris each)
  // =========================================================================
  const createKnockableProp = (
    id: string,
    materialType: PropMaterialType,
    x: number,
    surfaceY: number,
    z: number,
    buildMesh: () => { group: THREE.Group; radius: number; halfHeight: number },
  ) => {
    const { group, radius, halfHeight } = buildMesh();
    group.position.set(x, surfaceY + halfHeight, z);
    scene.add(group);

    props.push({
      id,
      mesh: group,
      homePos: group.position.clone(),
      homeRot: group.rotation.clone(),
      velocity: new THREE.Vector3(),
      angularVelocity: new THREE.Vector3(),
      radius,
      halfHeight,
      isKnocked: false,
      hasHitFloor: false,
      isResting: true,
      materialType,
      surfaceY,
    });
  };

  const makeMug = (colorHex: number) => {
    const group = new THREE.Group();
    const mat = retro.lambert({ color: colorHex });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.11, 6), mat);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.065, 0.018), mat);
    handle.position.set(0.06, 0, 0);
    group.add(body, handle);
    return { group, radius: 0.075, halfHeight: 0.055 };
  };

  const makeBook = (coverHex: number, w = 0.24, d = 0.17, h = 0.045) => {
    const group = new THREE.Group();
    const coverMat = retro.lambert({ color: coverHex });
    const pageMat = retro.lambert({ color: 0xa39c8c });
    const pages = new THREE.Mesh(new THREE.BoxGeometry(w - 0.012, h - 0.01, d - 0.01), pageMat);
    const topCover = new THREE.Mesh(new THREE.BoxGeometry(w, 0.008, d), coverMat);
    topCover.position.y = h / 2 - 0.004;
    group.add(pages, topCover);
    return { group, radius: 0.14, halfHeight: h / 2 };
  };

  const makeVase = (colorHex: number) => {
    const group = new THREE.Group();
    const mat = retro.lambert({ color: colorHex });
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.22, 6), mat);
    const stem = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.14, 0.014),
      retro.lambert({ color: 0x3b5732 }),
    );
    stem.position.y = 0.14;
    const flower = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.034, 0),
      retro.lambert({ color: 0xb5643d }),
    );
    flower.position.y = 0.21;
    group.add(vase, stem, flower);
    return { group, radius: 0.085, halfHeight: 0.11 };
  };

  const makePlate = () => {
    const group = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.026, 8), porcelainMat);
    group.add(rim);
    return { group, radius: 0.14, halfHeight: 0.015 };
  };

  const makeAlarmClock = () => {
    const group = new THREE.Group();
    const shell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.05, 8),
      retro.lambert({ color: 0x993e32 }),
    );
    shell.rotation.x = Math.PI / 2;
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.054, 8), porcelainMat);
    face.rotation.x = Math.PI / 2;
    const bell1 = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.03, 0.036), chromeMat);
    bell1.position.set(-0.045, 0.072, 0);
    const bell2 = bell1.clone();
    bell2.position.x = 0.045;
    group.add(shell, face, bell1, bell2);
    return { group, radius: 0.075, halfHeight: 0.07 };
  };

  const makeTeapot = () => {
    const group = new THREE.Group();
    const mat = retro.lambert({ color: 0x2e5459 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.095, 0.13, 6), mat);
    const spout = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.025), mat);
    spout.position.set(0.085, 0.02, 0);
    spout.rotation.z = 0.6;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.075, 0.02), mat);
    handle.position.set(-0.085, 0.01, 0);
    group.add(body, spout, handle);
    return { group, radius: 0.11, halfHeight: 0.065 };
  };

  const makeSoapBottle = () => {
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.14, 0.085),
      retro.lambert({ color: 0x4b7d79 }),
    );
    const nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.03, 0.02), chromeMat);
    nozzle.position.set(0.015, 0.085, 0);
    group.add(body, nozzle);
    return { group, radius: 0.055, halfHeight: 0.07 };
  };

  const makeRubberDuck = () => {
    const group = new THREE.Group();
    const yMat = retro.lambert({ color: 0xb88e22 });
    const bMat = retro.lambert({ color: 0xb55020 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.085), yMat);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.065), yMat);
    head.position.set(0.038, 0.052, 0);
    const beak = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.02, 0.032), bMat);
    beak.position.set(0.078, 0.044, 0);
    group.add(body, head, beak);
    return { group, radius: 0.065, halfHeight: 0.04 };
  };

  // =========================================================================
  // 5. BEDROOM FURNITURE
  // =========================================================================
  {
    const bed = new THREE.Group();
    bed.position.set(-4.4, 0, -3.6);

    const legGeo = new THREE.BoxGeometry(0.08, 0.42, 0.08);
    [
      [-0.96, -0.72],
      [0.96, -0.72],
      [-0.96, 0.72],
      [0.96, 0.72],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, darkWoodMat);
      leg.position.set(lx, 0.21, lz);
      bed.add(leg);
      addCollider(`bed_leg_${lx}_${lz}`, -4.4 + lx, -3.6 + lz, 0.11, 0.11, 0, 0.42, { blocksOwner: false });
    });

    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.18, 1.62), darkWoodMat);
    frame.position.set(0, 0.51, 0);
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.25, 1.66), darkWoodMat);
    headboard.position.set(-1.02, 0.625, 0);
    const mattress = new THREE.Mesh(
      new THREE.BoxGeometry(1.98, 0.2, 1.5),
      retro.lambert({ color: 0x999488 }),
    );
    mattress.position.set(0.03, 0.7, 0);
    const duvet = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, 0.22, 1.54),
      retro.lambert({ map: tex.duvetFabric }),
    );
    duvet.position.set(0.32, 0.71, 0);
    bed.add(frame, headboard, mattress, duvet);

    [-0.38, 0.38].forEach((pz) => {
      const pillow = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.11, 0.58),
        retro.lambert({ color: 0xa6a195 }),
      );
      pillow.position.set(-0.7, 0.84, pz);
      bed.add(pillow);
    });

    scene.add(bed);

    addCollider('bed_body', -4.4, -3.6, 2.12, 1.62, 0.42, 0.82);
    addCollider('bed_headboard', -5.42, -3.6, 0.14, 1.66, 0, 1.26);

    hidingZones.push({
      id: 'under_bed',
      type: 'under_bed',
      label: 'Под кроватью',
      minX: -5.36,
      maxX: -3.4,
      minY: 0,
      maxY: 0.44,
      minZ: -4.38,
      maxZ: -2.82,
    });

    sleepSpots.push({
      id: 'sleep_under_bed',
      label: 'под кроватью',
      position: new THREE.Vector3(-4.35, 0, -3.6),
      radius: 0.9,
    });
    sleepSpots.push({
      id: 'sleep_on_bed',
      label: 'на кровати',
      position: new THREE.Vector3(-3.9, 0.82, -3.6),
      radius: 0.85,
    });
  }

  {
    const ns = new THREE.Group();
    ns.position.set(-5.7, 0, -2.3);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.5, 0.56), cabinetFrontMat);
    body.position.y = 0.33;
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, 0.6), darkWoodMat);
    top.position.y = 0.58;
    ns.add(body, top);
    scene.add(ns);
    addCollider('nightstand', -5.7, -2.3, 0.6, 0.6, 0, 0.6);

    createKnockableProp('prop_alarm', 'ceramic', -5.72, 0.6, -2.42, makeAlarmClock);
    createKnockableProp('prop_night_mug', 'ceramic', -5.66, 0.6, -2.14, () => makeMug(0x527a87));
  }

  {
    const dr = new THREE.Group();
    dr.position.set(-2.4, 0, -4.75);
    const mats = [
      creamPaintMat,
      creamPaintMat,
      oakMat,
      darkWoodMat,
      cabinetFrontMat,
      creamPaintMat,
    ];
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.86, 0.52), mats);
    body.position.y = 0.45;
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.05, 0.56), oakMat);
    top.position.y = 0.905;
    dr.add(body, top);
    scene.add(dr);
    addCollider('dresser', -2.4, -4.75, 1.46, 0.56, 0, 0.93);

    createKnockableProp('prop_bed_vase', 'ceramic', -2.75, 0.93, -4.72, () => makeVase(0x9c6148));
    createKnockableProp('prop_bed_book', 'book', -2.05, 0.93, -4.72, () => makeBook(0x3a4d5e));
  }

  // =========================================================================
  // 6. LIVING ROOM + LOW-POLY GRATE PET CAGE
  // =========================================================================
  {
    const sofa = new THREE.Group();
    sofa.position.set(2.65, 0, -4.15);
    const sofaMat = retro.lambert({ map: tex.sofaFabric });
    const accentPillowMat = retro.lambert({ color: 0x995a3c });

    [
      [-1.12, -0.42],
      [1.12, -0.42],
      [-1.12, 0.42],
      [1.12, 0.42],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.36, 0.07), oakMat);
      leg.position.set(lx, 0.18, lz);
      sofa.add(leg);
      addCollider(`sofa_leg_${lx}_${lz}`, 2.65 + lx, -4.15 + lz, 0.1, 0.1, 0, 0.36, { blocksOwner: false });
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.18, 1.02), sofaMat);
    base.position.set(0, 0.45, 0);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.52, 0.24), sofaMat);
    back.position.set(0, 0.78, -0.39);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 1.02), sofaMat);
    armL.position.set(-1.11, 0.68, 0);
    const armR = armL.clone();
    armR.position.x = 1.11;

    [-0.64, 0, 0.64].forEach((cx) => {
      const cush = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.76), sofaMat);
      cush.position.set(cx, 0.58, 0.08);
      sofa.add(cush);
    });

    const throwP = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.12), accentPillowMat);
    throwP.position.set(-0.78, 0.76, -0.18);
    throwP.rotation.set(-0.2, 0.3, 0.15);

    sofa.add(base, back, armL, armR, throwP);
    scene.add(sofa);

    addCollider('sofa_seat', 2.65, -4.15, 2.46, 1.02, 0.36, 0.66);
    addCollider('sofa_back', 2.65, -4.54, 2.46, 0.24, 0.36, 1.04);
    addCollider('sofa_arm_l', 1.54, -4.15, 0.24, 1.02, 0.36, 0.86);
    addCollider('sofa_arm_r', 3.76, -4.15, 0.24, 1.02, 0.36, 0.86);

    hidingZones.push({
      id: 'under_sofa',
      type: 'under_sofa',
      label: 'Под диваном',
      minX: 1.45,
      maxX: 3.85,
      minY: 0,
      maxY: 0.38,
      minZ: -4.64,
      maxZ: -3.65,
    });

    sleepSpots.push({
      id: 'sleep_under_sofa',
      label: 'под диваном',
      position: new THREE.Vector3(2.65, 0, -4.15),
      radius: 0.9,
    });

    scratchSpots.push({
      id: 'scratch_sofa',
      name: 'Обивка дивана',
      position: new THREE.Vector3(1.38, 0.35, -3.95),
      radius: 0.75,
      isForbidden: true,
    });
  }

  let cageState: CageState;
  {
    const cagePos = new THREE.Vector3(0.15, 0, -4.45);
    const cW = 1.1;
    const cH = 0.95;
    const cD = 0.95;

    const cageGroup = new THREE.Group();
    cageGroup.position.copy(cagePos);

    const trayMat = retro.lambert({ color: 0x262b2e });
    const barMat = retro.lambert({ color: 0x5c6368 });

    const tray = new THREE.Mesh(new THREE.BoxGeometry(cW, 0.06, cD), trayMat);
    tray.position.y = 0.03;
    cageGroup.add(tray);

    const roofC = new THREE.Mesh(
      new THREE.BoxGeometry(cW, 0.04, cD),
      retro.lambert({ color: 0x363b3e }),
    );
    roofC.position.y = cH;
    cageGroup.add(roofC);

    // 4 Corner steel posts
    [
      [-cW / 2 + 0.02, -cD / 2 + 0.02],
      [cW / 2 - 0.02, -cD / 2 + 0.02],
      [-cW / 2 + 0.02, cD / 2 - 0.02],
      [cW / 2 - 0.02, cD / 2 - 0.02],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.036, cH, 0.036), barMat);
      post.position.set(px, cH / 2, pz);
      cageGroup.add(post);
    });

    // Alpha-tested textured wire grates on back, left, right (3 planes instead of ~25 cylinders!)
    const backGrate = new THREE.Mesh(new THREE.PlaneGeometry(cW - 0.04, cH - 0.06), grateMat);
    backGrate.position.set(0, cH / 2, -cD / 2 + 0.02);
    const leftGrate = new THREE.Mesh(new THREE.PlaneGeometry(cD - 0.04, cH - 0.06), grateMat);
    leftGrate.rotation.y = Math.PI / 2;
    leftGrate.position.set(-cW / 2 + 0.02, cH / 2, 0);
    const rightGrate = new THREE.Mesh(new THREE.PlaneGeometry(cD - 0.04, cH - 0.06), grateMat);
    rightGrate.rotation.y = Math.PI / 2;
    rightGrate.position.set(cW / 2 - 0.02, cH / 2, 0);
    cageGroup.add(backGrate, leftGrate, rightGrate);

    // Hinged door with alpha-tested wire grate + latch
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-cW / 2 + 0.03, 0.05, cD / 2 - 0.02);
    const doorW = cW - 0.06;
    const doorH = cH - 0.08;
    const doorGrate = new THREE.Mesh(new THREE.PlaneGeometry(doorW, doorH), grateMat);
    doorGrate.position.set(doorW / 2, doorH / 2, 0);
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.04), brassMat);
    latch.position.set(doorW - 0.02, doorH * 0.55, 0.015);
    doorPivot.add(doorGrate, latch);
    cageGroup.add(doorPivot);

    const cagePoop = new THREE.Group();
    const pMat = retro.lambert({ color: 0xa67332 });
    const cp1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.085, 0.14), pMat);
    const cp2 = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.08, 5), pMat);
    cp2.position.set(0.01, 0.075, 0);
    cagePoop.add(cp1, cp2);
    cagePoop.position.set(0.14, 0.105, 0.12);
    cagePoop.visible = false;
    cageGroup.add(cagePoop);

    const stinkGroup = new THREE.Group();
    const stinkMat = retro.basic({ color: 0x204014, transparent: true, opacity: 0.72 });
    for (let s = 0; s < 5; s++) {
      const wisp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), stinkMat);
      wisp.position.set(0.14 + Math.sin(s * 1.4) * 0.1, 0.24 + s * 0.12, 0.12 + Math.cos(s * 1.7) * 0.08);
      stinkGroup.add(wisp);
    }
    stinkGroup.visible = false;
    cageGroup.add(stinkGroup);

    scene.add(cageGroup);

    addCollider('cage_left', cagePos.x - cW / 2, cagePos.z, 0.08, cD, 0, cH + 0.15);
    addCollider('cage_right', cagePos.x + cW / 2, cagePos.z, 0.08, cD, 0, cH + 0.15);
    addCollider('cage_back', cagePos.x, cagePos.z - cD / 2, cW, 0.08, 0, cH + 0.15);
    addCollider('cage_roof', cagePos.x, cagePos.z, cW, cD, cH - 0.04, cH + 0.15);
    const cageDoorCol = addCollider('cage_front_door', cagePos.x, cagePos.z + cD / 2, cW, 0.09, 0, cH, {
      blocksOwner: false,
    });

    cageState = {
      center: new THREE.Vector3(cagePos.x, 0.06, cagePos.z),
      entryPoint: new THREE.Vector3(cagePos.x, 0.06, cagePos.z - 0.05),
      ownerStandPoint: new THREE.Vector3(cagePos.x, 0, cagePos.z + 1.02),
      doorPivot,
      doorCollider: cageDoorCol,
      isOpen: false,
      stinkLevel: 0,
      poopMesh: cagePoop,
      stinkParticles: stinkGroup,
      setDoorOpen: (open: boolean) => {
        cageState.isOpen = open;
        cageDoorCol.disabled = open;
      },
    };
  }

  // Coffee Table (2.6, 0, -2.2)
  {
    const ct = new THREE.Group();
    ct.position.set(2.6, 0, -2.2);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.05, 0.76), oakMat);
    top.position.y = 0.425;
    ct.add(top);
    [
      [-0.58, -0.3],
      [0.58, -0.3],
      [-0.58, 0.3],
      [0.58, 0.3],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.05), darkWoodMat);
      leg.position.set(lx, 0.2, lz);
      ct.add(leg);
    });
    scene.add(ct);
    addCollider('coffee_table', 2.6, -2.2, 1.36, 0.76, 0.38, 0.45);

    createKnockableProp('prop_coffee_mug', 'ceramic', 2.25, 0.45, -2.18, () => makeMug(0x9e6333));
    createKnockableProp('prop_coffee_book', 'book', 2.85, 0.45, -2.22, () =>
      makeBook(0x66312e, 0.28, 0.21, 0.03),
    );
    createKnockableProp('prop_remote', 'plastic', 2.58, 0.45, -2.02, () => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.024, 0.18),
        retro.lambert({ color: 0x222529 }),
      );
      const btn = new THREE.Mesh(
        new THREE.BoxGeometry(0.016, 0.008, 0.016),
        retro.lambert({ color: 0xa33428 }),
      );
      btn.position.set(0, 0.013, -0.055);
      g.add(body, btn);
      return { group: g, radius: 0.09, halfHeight: 0.014 };
    });
  }

  // Cat Tree (5.4, 0, -4.15)
  {
    const tree = new THREE.Group();
    tree.position.set(5.4, 0, -4.15);
    const plushMat = retro.lambert({ color: 0x8a8274 });
    const sisalMat = retro.lambert({ map: tex.sisal });

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.84), plushMat);
    base.position.y = 0.04;
    const post1 = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.76, 6), sisalMat);
    post1.position.set(0, 0.46, 0);
    const midDeck = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.07, 0.76), plushMat);
    midDeck.position.set(0, 0.84, 0);
    const post2 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.74, 6), sisalMat);
    post2.position.set(0.1, 1.24, -0.05);
    const topDeck = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.09, 8), plushMat);
    topDeck.position.set(0.1, 1.62, -0.05);

    const cord = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.24, 0.012), sisalMat);
    cord.position.set(-0.22, 1.48, 0.14);
    const pom = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.042, 0),
      retro.lambert({ color: 0x9c4d30 }),
    );
    pom.position.set(-0.22, 1.35, 0.14);

    tree.add(base, post1, midDeck, post2, topDeck, cord, pom);
    scene.add(tree);

    addCollider('cattree_base', 5.4, -4.15, 0.84, 0.84, 0, 0.08);
    addCollider('cattree_post1', 5.4, -4.15, 0.18, 0.18, 0, 0.84);
    addCollider('cattree_mid', 5.4, -4.15, 0.76, 0.76, 0.78, 0.88);
    addCollider('cattree_post2', 5.5, -4.2, 0.18, 0.18, 0.88, 1.62);
    addCollider('cattree_top', 5.5, -4.2, 0.76, 0.76, 1.56, 1.67, { hidingSpot: 'high' });

    hidingZones.push({
      id: 'cattree_high',
      type: 'high_perch',
      label: 'На когтеточке',
      minX: 5.0,
      maxX: 6.0,
      minY: 1.55,
      maxY: 2.5,
      minZ: -4.7,
      maxZ: -3.7,
    });

    scratchSpots.push({
      id: 'scratch_post',
      name: 'Когтеточка',
      position: new THREE.Vector3(5.4, 0.45, -4.15),
      radius: 0.95,
      isForbidden: false,
    });

    sleepSpots.push({
      id: 'sleep_cattree',
      label: 'на когтеточке',
      position: new THREE.Vector3(5.5, 1.67, -4.2),
      radius: 0.55,
    });
  }

  // TV Stand (5.9, 0, -1.6)
  {
    const tv = new THREE.Group();
    tv.position.set(5.9, 0, -1.6);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.68, 1.7), darkWoodMat);
    body.position.y = 0.34;
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, 1.76), oakMat);
    top.position.y = 0.7;
    // Chunky 90s CRT TV instead of sleek flatscreen!
    const crtCabinet = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.54, 0.72),
      retro.lambert({ color: 0x26282b }),
    );
    crtCabinet.position.set(0.05, 0.99, 0);
    const crtScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.4),
      retro.basic({ color: 0x2d3b38 }),
    );
    crtScreen.rotation.y = -Math.PI / 2;
    crtScreen.position.set(-0.182, 1.0, 0);
    tv.add(body, top, crtCabinet, crtScreen);
    scene.add(tv);
    addCollider('tv_stand', 5.9, -1.6, 0.6, 1.76, 0, 0.72);

    createKnockableProp('prop_tv_vase', 'ceramic', 5.82, 0.72, -2.25, () => makeVase(0x3a6966));
    createKnockableProp('prop_tv_book', 'book', 5.82, 0.72, -0.95, () => makeBook(0x485939));
  }

  // =========================================================================
  // 7. KITCHEN
  // =========================================================================
  {
    const counter = new THREE.Group();
    counter.position.set(5.65, 0, 3.25);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.85, 2.9), [
      sageCabinetMat,
      cabinetFrontMat,
      sageCabinetMat,
      sageCabinetMat,
      sageCabinetMat,
      sageCabinetMat,
    ]);
    cab.position.y = 0.425;
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.05, 2.96), counterTopMat);
    top.position.y = 0.875;
    const sink = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.02, 0.65), steelMat);
    sink.position.set(-0.05, 0.902, 0.75);
    const faucet = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.22, 0.036), chromeMat);
    faucet.position.set(0.28, 1.01, 0.75);
    counter.add(cab, top, sink, faucet);
    scene.add(counter);
    addCollider('kitchen_counter_a', 5.65, 3.25, 1.22, 2.96, 0, 0.9, { surface: 'tile' });

    const micro = new THREE.Group();
    micro.position.set(5.65, 0.9, 2.08);
    const mBody = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.68), steelMat);
    mBody.position.y = 0.23;
    const mDoor = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.36, 0.48),
      retro.lambert({ color: 0x181c20 }),
    );
    mDoor.position.set(-0.31, 0.23, -0.05);
    micro.add(mBody, mDoor);
    scene.add(micro);
    addCollider('microwave_step', 5.65, 2.08, 0.66, 0.72, 0.9, 1.37, { surface: 'tile' });

    createKnockableProp('prop_teapot', 'ceramic', 5.42, 0.9, 2.95, makeTeapot);
    createKnockableProp('prop_kit_mug', 'ceramic', 5.38, 0.9, 3.45, () => makeMug(0x9c988d));
    createKnockableProp('prop_kit_plate', 'ceramic', 5.4, 0.9, 4.35, makePlate);
  }

  {
    const counterB = new THREE.Group();
    counterB.position.set(3.6, 0, 4.62);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.85, 0.92), [
      sageCabinetMat,
      sageCabinetMat,
      sageCabinetMat,
      sageCabinetMat,
      sageCabinetMat,
      cabinetFrontMat,
    ]);
    cab.position.y = 0.425;
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.05, 0.98), counterTopMat);
    top.position.y = 0.875;
    for (const bx of [-0.45, 0.15]) {
      for (const bz of [-0.18, 0.18]) {
        const burner = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.11, 0.015, 6),
          retro.lambert({ color: 0x1a1c1e }),
        );
        burner.position.set(bx, 0.905, bz);
        counterB.add(burner);
      }
    }
    counterB.add(cab, top);
    scene.add(counterB);
    addCollider('kitchen_counter_b', 3.6, 4.62, 2.74, 0.98, 0, 0.9, { surface: 'tile' });
    createKnockableProp('prop_spice', 'ceramic', 2.65, 0.9, 4.42, () => makeMug(0x874c33));
  }

  {
    const fridge = new THREE.Group();
    fridge.position.set(5.65, 0, 1.02);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.9, 0.92), steelMat);
    body.position.y = 0.95;
    const gapLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.02, 0.94),
      retro.lambert({ color: 0x262a2e }),
    );
    gapLine.position.set(-0.475, 1.25, 0);
    const handle1 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.55, 0.025), chromeMat);
    handle1.position.set(-0.5, 0.85, -0.32);
    const handle2 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.35, 0.025), chromeMat);
    handle2.position.set(-0.5, 1.54, -0.32);
    const cereal = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.24, 0.22),
      retro.lambert({ color: 0x996b2e }),
    );
    cereal.position.set(0.28, 2.02, -0.25);

    fridge.add(body, gapLine, handle1, handle2, cereal);
    scene.add(fridge);
    addCollider('fridge', 5.65, 1.02, 0.96, 0.94, 0, 1.92, { hidingSpot: 'high', surface: 'tile' });

    hidingZones.push({
      id: 'fridge_top',
      type: 'high_perch',
      label: 'Наверху холодильника',
      minX: 5.05,
      maxX: 6.2,
      minY: 1.85,
      maxY: 2.9,
      minZ: 0.45,
      maxZ: 1.55,
    });
  }

  {
    const table = new THREE.Group();
    table.position.set(2.4, 0, 2.25);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.055, 0.95), oakMat);
    top.position.y = 0.752;
    table.add(top);
    [
      [-0.62, -0.38],
      [0.62, -0.38],
      [-0.62, 0.38],
      [0.62, 0.38],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.73, 0.06), darkWoodMat);
      leg.position.set(lx, 0.365, lz);
      table.add(leg);
      addCollider(`dining_table_leg_${lx}_${lz}`, 2.4 + lx, 2.25 + lz, 0.08, 0.08, 0, 0.72, {
        blocksOwner: false,
      });
    });
    scene.add(table);
    // Tabletop collider starts at y=0.70 so Barsik can walk/crouch right under the kitchen table!
    addCollider('dining_table', 2.4, 2.25, 1.45, 0.95, 0.7, 0.78, { surface: 'wood' });

    createKnockableProp('prop_din_mug', 'ceramic', 2.1, 0.78, 2.15, () => makeMug(0x3f6b51));
    createKnockableProp('prop_din_plate', 'ceramic', 2.65, 0.78, 2.35, makePlate);

    const stool = new THREE.Group();
    stool.position.set(4.45, 0, 2.5);
    const sTop = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.045, 6), oakMat);
    sTop.position.y = 0.43;
    stool.add(sTop);
    for (let a = 0; a < 4; a++) {
      const ang = (a * Math.PI) / 2 + Math.PI / 4;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.04), darkWoodMat);
      leg.position.set(Math.cos(ang) * 0.14, 0.21, Math.sin(ang) * 0.14);
      stool.add(leg);
    }
    scene.add(stool);
    addCollider('kitchen_stool', 4.45, 2.5, 0.48, 0.48, 0, 0.45, { surface: 'wood', blocksOwner: false });

    const chair = new THREE.Group();
    chair.position.set(1.42, 0, 2.25);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 0.46), oakMat);
    seat.position.y = 0.44;
    const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.44, 0.44), oakMat);
    cBack.position.set(-0.205, 0.68, 0);
    chair.add(seat, cBack);
    [
      [-0.18, -0.18],
      [0.18, -0.18],
      [-0.18, 0.18],
      [0.18, 0.18],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.43, 0.04), darkWoodMat);
      leg.position.set(lx, 0.215, lz);
      chair.add(leg);
    });
    scene.add(chair);
    addCollider('dining_chair', 1.42, 2.25, 0.48, 0.48, 0.41, 0.47, { surface: 'wood', blocksOwner: false });
  }

  let bowlState: BowlState;
  {
    const bowlPos = new THREE.Vector3(1.15, 0, 4.55);
    const bGroup = new THREE.Group();
    bGroup.position.copy(bowlPos);

    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.06, 0.28), oakMat);
    tray.position.y = 0.03;
    const foodRim = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.07, 6), porcelainMat);
    foodRim.position.set(-0.13, 0.06, 0);
    const waterRim = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.07, 6), porcelainMat);
    waterRim.position.set(0.13, 0.06, 0);
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.015, 6),
      retro.lambert({ color: 0x457587 }),
    );
    water.position.set(0.13, 0.08, 0);

    const kibbleMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.085, 0.055, 6),
      retro.lambert({ color: 0x5c361a }),
    );
    kibbleMesh.position.set(-0.13, 0.075, 0);

    bGroup.add(tray, foodRim, waterRim, water, kibbleMesh);
    scene.add(bGroup);

    bowlState = { kibbleLevel: 45, kibbleMesh, position: bowlPos };
    kibbleMesh.scale.set(0.75, 0.55, 0.75);
  }

  // =========================================================================
  // 8. BATHROOM LITTER BOX & MULTI-DIRECTIONAL UNDERGROUND TUNNEL SYSTEM
  // =========================================================================
  let litterState: LitterState;
  let tunnelSystem: TunnelSystem;
  {
    const litPos = new THREE.Vector3(-5.45, 0, 4.3);
    const litGroup = new THREE.Group();
    litGroup.position.copy(litPos);

    const rimMat = retro.lambert({ color: 0x465b61 });
    const rFront = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.16, 0.07), rimMat);
    rFront.position.set(0, 0.08, -0.255);
    const rBack = rFront.clone();
    rBack.position.z = 0.255;
    const rLeft = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.58), rimMat);
    rLeft.position.set(-0.325, 0.08, 0);
    const rRight = rLeft.clone();
    rRight.position.x = 0.325;
    litGroup.add(rFront, rBack, rLeft, rRight);

    const dirtRim = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.06, 0.64),
      retro.lambert({ map: tex.soilTunnel }),
    );
    dirtRim.position.y = 0.025;
    dirtRim.visible = false;
    litGroup.add(dirtRim);

    const sandBed = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.06, 0.46),
      retro.lambert({ map: tex.litter }),
    );
    sandBed.position.y = 0.08;
    litGroup.add(sandBed);

    // Entry vertical shaft from y=0 down to y=-1.65
    const entryShaftMat = retro.lambert({
      map: tex.soilTunnel,
      side: THREE.BackSide,
    });
    const entryShaft = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.72, 0.54), entryShaftMat);
    entryShaft.position.y = -0.82;
    litGroup.add(entryShaft);

    const poopMesh = new THREE.Group();
    const pMat = retro.lambert({ color: 0x422a18 });
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.09), pMat);
    const p2 = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.048, 5), pMat);
    p2.position.set(0.01, 0.048, 0);
    poopMesh.add(p1, p2);
    poopMesh.position.set(0, 0.12, 0);
    poopMesh.visible = false;
    litGroup.add(poopMesh);

    scene.add(litGroup);

    litterState = {
      hasPoop: false,
      digProgress: 0,
      digRequired: 4,
      poopMesh,
      litterCenter: litPos,
      sandBed,
      dirtRim,
    };

    // Multi-directional underground grid (0.9m cells at floor y = -1.55)
    const cellSize = 0.9;
    const tunnelGroup = new THREE.Group();
    scene.add(tunnelGroup);
    const cells = new Set<string>();
    const cellWalls = new Map<string, { n: THREE.Mesh; s: THREE.Mesh; w: THREE.Mesh; e: THREE.Mesh }>();

    const tunnelWallMat = retro.lambert({ map: tex.soilTunnel, side: THREE.FrontSide });
    const tunnelFloorMat = retro.lambert({ map: tex.soilTunnel, color: 0xb8a391 });
    const tunnelCeilMat = retro.lambert({ map: tex.soilTunnel, color: 0x9c8878 });
    const timberMat = retro.lambert({ color: 0x4a3320 });

    const worldToGrid = (x: number, z: number) => ({
      gx: Math.round(x / cellSize),
      gz: Math.round(z / cellSize),
    });

    const gridToWorld = (gx: number, gz: number) => ({
      x: gx * cellSize,
      z: gz * cellSize,
    });

    const isOutsideHouseFootprint = (x: number, z: number) =>
      x < -6.75 || x > 6.75 || z < -5.55 || z > 5.55;

    const isInsideUndergroundBounds = (gx: number, gz: number) =>
      gx >= -8 && gx <= -1 && gz >= -7 && gz <= 7;

    const ensureCell = (gx: number, gz: number): boolean => {
      if (!isInsideUndergroundBounds(gx, gz)) return false;
      const key = `${gx},${gz}`;
      if (cells.has(key)) return false;
      cells.add(key);

      const { x, z } = gridToWorld(gx, gz);
      const cell = new THREE.Group();
      cell.position.set(x, -1.55, z);
      const half = cellSize / 2;
      const wallH = 1.05;

      const floor = new THREE.Mesh(new THREE.PlaneGeometry(cellSize + 0.04, cellSize + 0.04), tunnelFloorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = 0.01;

      const isExitCell = isOutsideHouseFootprint(x, z);
      const isEntryCell = Math.hypot(x - litPos.x, z - litPos.z) < 0.7;

      cell.add(floor);

      if (!isExitCell && !isEntryCell) {
        const ceil = new THREE.Mesh(new THREE.PlaneGeometry(cellSize + 0.04, cellSize + 0.04), tunnelCeilMat);
        ceil.rotation.x = Math.PI / 2;
        ceil.position.y = wallH;
        cell.add(ceil);
      }

      const wN = new THREE.Mesh(new THREE.PlaneGeometry(cellSize + 0.02, wallH), tunnelWallMat);
      wN.position.set(0, wallH / 2, -half);
      const wS = new THREE.Mesh(new THREE.PlaneGeometry(cellSize + 0.02, wallH), tunnelWallMat);
      wS.rotation.y = Math.PI;
      wS.position.set(0, wallH / 2, half);
      const wW = new THREE.Mesh(new THREE.PlaneGeometry(cellSize + 0.02, wallH), tunnelWallMat);
      wW.rotation.y = Math.PI / 2;
      wW.position.set(-half, wallH / 2, 0);
      const wE = new THREE.Mesh(new THREE.PlaneGeometry(cellSize + 0.02, wallH), tunnelWallMat);
      wE.rotation.y = -Math.PI / 2;
      wE.position.set(half, wallH / 2, 0);

      cell.add(wN, wS, wW, wE);
      const walls = { n: wN, s: wS, w: wW, e: wE };
      cellWalls.set(key, walls);

      const nKey = `${gx},${gz - 1}`;
      if (cellWalls.has(nKey)) {
        walls.n.visible = false;
        cellWalls.get(nKey)!.s.visible = false;
      }
      const sKey = `${gx},${gz + 1}`;
      if (cellWalls.has(sKey)) {
        walls.s.visible = false;
        cellWalls.get(sKey)!.n.visible = false;
      }
      const wKey = `${gx - 1},${gz}`;
      if (cellWalls.has(wKey)) {
        walls.w.visible = false;
        cellWalls.get(wKey)!.e.visible = false;
      }
      const eKey = `${gx + 1},${gz}`;
      if (cellWalls.has(eKey)) {
        walls.e.visible = false;
        cellWalls.get(eKey)!.w.visible = false;
      }

      if (!isExitCell) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(cellSize * 0.92, 0.06, 0.07), timberMat);
        beam.position.set(0, wallH - 0.04, 0);
        cell.add(beam);

        if (isEntryCell) {
          const entryLantern = new THREE.Mesh(
            new THREE.BoxGeometry(0.08, 0.06, 0.08),
            retro.basic({ color: 0xe69c3c }),
          );
          entryLantern.position.set(0, wallH - 0.08, 0);
          cell.add(entryLantern);
        }
      } else {
        const exitVec = new THREE.Vector3(x, 0, z);
        if (!tunnelSystem.exitPos) {
          tunnelSystem.exitPos = exitVec.clone();
        }
        tunnelSystem.exits.push(exitVec);

        // Surface dirt mound outside
        const exitMound = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.56, 0.14, 6),
          retro.lambert({ map: tex.soilTunnel }),
        );
        exitMound.position.set(0, 1.56, 0);

        const exitShaftMat = retro.lambert({
          map: tex.soilTunnel,
          side: THREE.BackSide,
        });
        const exitShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.62, 6, 1, true), exitShaftMat);
        exitShaft.position.set(0, 0.85, 0);

        // Bright night-sky opening visible looking up the shaft
        const exitSky = new THREE.Mesh(
          new THREE.CircleGeometry(0.38, 8),
          retro.basic({ color: 0x9ce2ff, side: THREE.DoubleSide }),
        );
        exitSky.rotation.x = Math.PI / 2;
        exitSky.position.set(0, 1.62, 0);

        // Translucent vertical moonlight beam pouring down into the tunnel so exits are unmistakable
        const moonBeam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.34, 0.44, 1.62, 8, 1, true),
          retro.basic({
            color: 0x8be2ff,
            transparent: true,
            opacity: 0.32,
            side: THREE.DoubleSide,
          }),
        );
        moonBeam.position.set(0, 0.84, 0);

        // Glowing cyan floor ring & raised dirt step inside the exit shaft
        const exitRing = new THREE.Mesh(
          new THREE.RingGeometry(0.24, 0.4, 8),
          retro.basic({ color: 0x8ae4ff, side: THREE.DoubleSide }),
        );
        exitRing.rotation.x = -Math.PI / 2;
        exitRing.position.set(0, 0.025, 0);

        const dirtStep = new THREE.Mesh(
          new THREE.CylinderGeometry(0.26, 0.38, 0.14, 6),
          tunnelFloorMat,
        );
        dirtStep.position.set(0, 0.07, 0);

        // Wooden climbing rungs up the side of the exit shaft
        for (let r = 0; r < 4; r++) {
          const rung = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.05), timberMat);
          rung.position.set(0, 0.28 + r * 0.32, -0.32);
          cell.add(rung);
        }

        cell.add(exitMound, exitShaft, exitSky, moonBeam, exitRing, dirtStep);
      }

      tunnelGroup.add(cell);
      return true;
    };

    const isWalkableUnderground = (x: number, z: number) => {
      const { gx, gz } = worldToGrid(x, z);
      if (!cells.has(`${gx},${gz}`)) return false;
      const cx = gx * cellSize;
      const cz = gz * cellSize;
      const limit = cellSize / 2 - 0.16;
      if (x - cx > limit && !cells.has(`${gx + 1},${gz}`)) return false;
      if (cx - x > limit && !cells.has(`${gx - 1},${gz}`)) return false;
      if (z - cz > limit && !cells.has(`${gx},${gz + 1}`)) return false;
      if (cz - z > limit && !cells.has(`${gx},${gz - 1}`)) return false;
      return true;
    };

    const reset = () => {
      cells.clear();
      cellWalls.clear();
      while (tunnelGroup.children.length > 0) {
        const ch = tunnelGroup.children[0];
        tunnelGroup.remove(ch);
      }
      tunnelSystem.shaftDepth = 0;
      tunnelSystem.exitPos = null;
      tunnelSystem.exits.length = 0;
      tunnelSystem.hasExitedHouse = false;
      sandBed.visible = true;
      sandBed.position.y = 0.08;
      dirtRim.visible = false;
      const start = worldToGrid(litPos.x, litPos.z);
      ensureCell(start.gx, start.gz);
    };

    tunnelSystem = {
      cells,
      cellSize,
      group: tunnelGroup,
      shaftDepth: 0,
      exitPos: null,
      exits: [],
      hasExitedHouse: false,
      reset,
      ensureCell,
      isWalkableUnderground,
      isOutsideHouseFootprint,
      worldToGrid,
      gridToWorld,
    };

    const startCell = worldToGrid(litPos.x, litPos.z);
    ensureCell(startCell.gx, startCell.gz);
  }

  // Bathroom Vanity (-5.85, 0, 1.75)
  {
    const van = new THREE.Group();
    van.position.set(-5.85, 0, 1.75);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.74, 1.1), [
      cabinetFrontMat,
      creamPaintMat,
      creamPaintMat,
      creamPaintMat,
      creamPaintMat,
      creamPaintMat,
    ]);
    cab.position.y = 0.37;
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 1.14), porcelainMat);
    top.position.y = 0.765;
    const tap = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.16, 0.036), chromeMat);
    tap.position.set(-0.2, 0.87, 0);
    const mirror = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.82, 0.88),
      retro.lambert({ color: 0x5c757a }),
    );
    mirror.position.set(-0.34, 1.48, 0);
    van.add(cab, top, tap, mirror);
    scene.add(van);
    addCollider('vanity', -5.85, 1.75, 0.62, 1.14, 0, 0.79, { surface: 'tile' });

    createKnockableProp('prop_soap', 'plastic', -5.78, 0.79, 1.42, makeSoapBottle);
    createKnockableProp('prop_duck', 'plastic', -5.74, 0.79, 2.08, makeRubberDuck);
  }

  // Bathtub (-3.1, 0, 4.55)
  {
    const tub = new THREE.Group();
    tub.position.set(-3.1, 0, 4.55);
    const outer = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.54, 0.88), porcelainMat);
    outer.position.y = 0.27;
    const water = new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 0.04, 0.66),
      retro.lambert({ color: 0x456b70 }),
    );
    water.position.y = 0.48;
    const faucet = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.04), chromeMat);
    faucet.position.set(-0.78, 0.62, 0);
    tub.add(outer, water, faucet);
    scene.add(tub);
    addCollider('bathtub', -3.1, 4.55, 1.75, 0.88, 0, 0.54, { surface: 'tile' });
  }

  // Hallway Low Bench (-2.05, 0, 1.1)
  {
    const bench = new THREE.Group();
    bench.position.set(-2.05, 0, 1.1);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.44), oakMat);
    seat.position.y = 0.38;
    bench.add(seat);
    [-0.36, 0.36].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.38), darkWoodMat);
      leg.position.set(lx, 0.18, 0);
      bench.add(leg);
    });
    scene.add(bench);
    addCollider('hall_bench', -2.05, 1.1, 0.9, 0.44, 0, 0.42, { surface: 'tile' });
  }

  // Grimy 90s Ceiling Pendants (6-sided shades + raw glowing bulb)
  const addPendant = (x: number, z: number, bulbColor: number) => {
    const g = new THREE.Group();
    g.position.set(x, 3.1, z);
    const cord = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.45, 0.02), darkWoodMat);
    cord.position.y = -0.225;
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.18, 6, 1, true),
      retro.lambert({ color: 0x5c5346, side: THREE.DoubleSide }),
    );
    shade.position.y = -0.48;
    const bulb = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.09, 0.075),
      retro.basic({ color: bulbColor }),
    );
    bulb.position.y = -0.5;
    g.add(cord, shade, bulb);
    scene.add(g);
  };
  addPendant(-3.6, -2.5, 0xe8b95c);
  addPendant(2.5, -2.2, 0xe8b95c);
  addPendant(3.0, 2.5, 0xd6b065);
  addPendant(-3.5, 2.5, 0x9fd1b8);

  const getZoneAt = (x: number, z: number): RoomZone => {
    if (x < -6.5 || x > 6.5 || z < -5.25 || z > 5.25) return 'outside';
    if (x < -1.0 && z < 0.3) return 'bedroom';
    if (x >= -1.0 && z < 0.3) return 'living';
    if (x >= -1.0 && z >= 0.3) return 'kitchen';
    return 'bathroom';
  };

  return {
    root: scene,
    colliders,
    doors,
    hidingZones,
    props,
    litter: litterState,
    tunnel: tunnelSystem,
    cage: cageState,
    bowl: bowlState,
    scratchSpots,
    sleepSpots,
    patrolWaypoints: [
      new THREE.Vector3(0.6, 0, -1.3),
      new THREE.Vector3(4.4, 0, -2.2),
      new THREE.Vector3(3.75, 0, 2.35),
      new THREE.Vector3(0.65, 0, 1.95),
      new THREE.Vector3(-3.5, 0, 2.3),
      new THREE.Vector3(-4.75, 0, 3.4),
      new THREE.Vector3(-2.5, 0, -1.8),
    ],
    bedSleepPos: new THREE.Vector3(-4.3, 0.84, -3.55),
    bridePos,
    brideGroup,
    brideTail,
    getZoneAt,
  };
}
