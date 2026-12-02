import * as THREE from 'three';
import type { ApartmentWorld } from './apartment';
import type { CatAudioEngine } from './audio';
import type { CatController } from './catController';
import type { ApartmentTextures } from './textures';
import type { RetroMaterialFactory } from './retroPipeline';
import type { OwnerState } from './types';

interface NavNode {
  id: number;
  pos: THREE.Vector3;
  neighbors: number[];
}

export class OwnerAI {
  public readonly group = new THREE.Group();
  public state: OwnerState = 'sleeping';
  public irritation = 10; // 0..100
  public cageDoorTimer = 0;

  private bodyPivot = new THREE.Group();
  private headGroup = new THREE.Group();
  private leftArm = new THREE.Group();
  private rightArm = new THREE.Group();
  private leftLeg = new THREE.Group();
  private rightLeg = new THREE.Group();
  private browL!: THREE.Mesh;
  private browR!: THREE.Mesh;
  private mouthMesh!: THREE.Mesh;

  private position = new THREE.Vector3(-4.3, 0, -3.55);
  private yaw = Math.PI / 2;
  private walkPhase = 0;
  private stepCooldown = 0;
  private snoreTimer = 1.8;

  private patrolIndex = 0;
  private patrolWaitTimer = 0;
  private actionTimer = 0;
  private chaseLoseTimer = 0;
  private catchCooldown = 0;
  private lastKnownCatPos = new THREE.Vector3();
  private sleepNaturalTimer = 28;
  private readonly ownerRadius = 0.26;

  // Stuck detection & perpendicular wall-slide steering
  private stuckTimer = 0;
  private slideTimer = 0;
  private slideSign: 1 | -1 = 1;
  private lastPathGoal = new THREE.Vector3();

  // Clean doorway & furniture-avoiding navigation graph
  private readonly navGraph: NavNode[] = [
    { id: 0, pos: new THREE.Vector3(-2.5, 0, -2.4), neighbors: [1, 2] }, // Bedroom open center
    { id: 1, pos: new THREE.Vector3(-1.0, 0, -1.25), neighbors: [0, 3] }, // Doorway Bedroom <-> Living
    { id: 2, pos: new THREE.Vector3(-3.65, 0, 0.3), neighbors: [0, 7] }, // Doorway Bedroom <-> Bathroom
    { id: 3, pos: new THREE.Vector3(0.6, 0, -1.3), neighbors: [1, 10, 11, 12, 13] }, // Living room west
    { id: 4, pos: new THREE.Vector3(4.4, 0, -2.2), neighbors: [11, 12] }, // Living room east (clear of coffee table & TV)
    { id: 5, pos: new THREE.Vector3(2.6, 0, 1.05), neighbors: [11, 13, 14] }, // Kitchen north aisle
    { id: 6, pos: new THREE.Vector3(-1.0, 0, 1.95), neighbors: [7, 13] }, // Doorway Bathroom <-> Kitchen
    { id: 7, pos: new THREE.Vector3(-3.5, 0, 2.3), neighbors: [2, 6, 9] }, // Bathroom center
    { id: 8, pos: new THREE.Vector3(1.15, 0, 3.85), neighbors: [13, 15] }, // Near Cat Food Bowl
    { id: 9, pos: new THREE.Vector3(-4.75, 0, 3.4), neighbors: [7] }, // Near Litter Box
    { id: 10, pos: new THREE.Vector3(0.15, 0, -3.25), neighbors: [3] }, // Front of Pet Cage
    { id: 11, pos: new THREE.Vector3(2.6, 0, -0.9), neighbors: [3, 4, 5] }, // South of Coffee Table
    { id: 12, pos: new THREE.Vector3(2.6, 0, -3.1), neighbors: [3, 4] }, // North of Coffee Table
    { id: 13, pos: new THREE.Vector3(0.65, 0, 1.95), neighbors: [3, 5, 6, 8] }, // Kitchen west aisle
    { id: 14, pos: new THREE.Vector3(3.75, 0, 2.35), neighbors: [5, 15] }, // Kitchen east aisle
    { id: 15, pos: new THREE.Vector3(2.4, 0, 3.45), neighbors: [8, 14] }, // Kitchen south aisle
  ];

  private currentPath: THREE.Vector3[] = [];
  private pathRecalcTimer = 0;

  constructor(
    scene: THREE.Scene,
    tex: ApartmentTextures,
    retro: RetroMaterialFactory,
    private readonly world: ApartmentWorld,
    private readonly audio: CatAudioEngine,
  ) {
    this.buildDetailedOwnerMesh(tex, retro);
    this.position.copy(world.bedSleepPos);
    this.group.position.copy(this.position);
    this.enterSleepState();
    scene.add(this.group);
  }

  private buildDetailedOwnerMesh(tex: ApartmentTextures, retro: RetroMaterialFactory): void {
    // Low-poly PS1 / Quake / Half-Life 1 Owner (~450 tris total), flat-shaded & texture-detailed
    const skinMat = retro.lambert({ color: 0xba8c70 });
    const hoodieMat = retro.lambert({ map: tex.ownerHoodie });
    const hoodAccentMat = retro.lambert({ color: 0x22313d });
    const jeansMat = retro.lambert({ map: tex.ownerJeans });
    const beltMat = retro.lambert({ color: 0x332014 });
    const brassMat = retro.lambert({ color: 0x997a36 });
    const hairMat = retro.lambert({ color: 0x261810 });
    const sneakerMat = retro.lambert({ color: 0x343a42 });
    const soleMat = retro.lambert({ color: 0x9c998e });
    const faceMat = retro.lambert({ map: tex.ownerFace });

    // Pixelated contact shadow disc
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.86),
      retro.basic({ map: tex.contactShadow, transparent: true, depthWrite: false, opacity: 0.65 }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.015;
    this.group.add(shadowPlane);

    // Angular 6-sided / Box low-poly legs + chunky PS1 sneakers
    const makeLeg = (x: number) => {
      const leg = new THREE.Group();
      leg.position.set(x, 0.86, 0);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.072, 0.36, 6), jeansMat);
      thigh.position.y = -0.18;
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.062, 0.38, 6), jeansMat);
      shin.position.y = -0.54;

      const shoeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.075, 0.23), sneakerMat);
      shoeUpper.position.set(0, -0.78, 0.035);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.03, 0.245), soleMat);
      sole.position.set(0, -0.835, 0.035);

      leg.add(thigh, shin, shoeUpper, sole);
      return leg;
    };
    this.leftLeg = makeLeg(-0.115);
    this.rightLeg = makeLeg(0.115);
    this.bodyPivot.add(this.leftLeg, this.rightLeg);

    // Blocky pelvis + belt
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.24), jeansMat);
    pelvis.position.y = 0.88;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.045, 0.25), beltMat);
    belt.position.y = 0.945;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.048, 0.02), brassMat);
    buckle.position.set(0, 0.945, 0.132);
    this.bodyPivot.add(pelvis, belt, buckle);

    // Tapered angular low-poly Hoodie Torso (6-sided frustum) + Collar + Neck
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.19, 0.58, 6), hoodieMat);
    torso.scale.set(1.12, 1, 0.72);
    torso.position.y = 1.24;

    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.03), hoodAccentMat);
    pocket.position.set(0, 1.07, 0.145);

    const hoodCollar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.16), hoodAccentMat);
    hoodCollar.position.set(0, 1.54, -0.05);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.12, 6), skinMat);
    neck.position.y = 1.57;

    this.bodyPivot.add(torso, pocket, hoodCollar, neck);

    // Angular Arms (6-sided sleeves + forearms + blocky hands)
    const makeArm = (side: -1 | 1) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.265, 1.44, 0);

      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.26, 6), hoodieMat);
      upperArm.position.y = -0.12;
      const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.11), hoodAccentMat);
      cuff.position.y = -0.25;
      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.22, 6), skinMat);
      forearm.position.y = -0.37;
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.088, 0.074), skinMat);
      palm.position.set(0, -0.5, 0.01);

      arm.add(upperArm, cuff, forearm, palm);
      return arm;
    };
    this.leftArm = makeArm(-1);
    this.rightArm = makeArm(1);
    this.bodyPivot.add(this.leftArm, this.rightArm);

    // PS1 Blocky/Octagonal Head with Pixel-Painted Front Face Texture (zero blobs!)
    this.headGroup.position.set(0, 1.72, 0.01);
    const headMats = [
      skinMat, // +X right side
      skinMat, // -X left side
      hairMat, // +Y crown
      skinMat, // -Y jaw/chin
      faceMat, // +Z front face (pixel-painted eyes/nose/stubble)
      hairMat, // -Z back of head
    ];
    const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.27, 0.24), headMats);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.046, 0.035), skinMat);
    nose.position.set(0, -0.008, 0.132);

    this.browL = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.018, 0.018), hairMat);
    this.browL.position.set(-0.054, 0.056, 0.126);
    this.browR = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.018, 0.018), hairMat);
    this.browR.position.set(0.054, 0.056, 0.126);

    this.mouthMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.058, 0.016, 0.014),
      retro.lambert({ color: 0x5c2d26 }),
    );
    this.mouthMesh.position.set(0, -0.068, 0.124);

    this.headGroup.add(headBox, nose, this.browL, this.browR, this.mouthMesh);
    this.bodyPivot.add(this.headGroup);
    this.group.add(this.bodyPivot);
  }

  public getPosition(): THREE.Vector3 {
    return this.position;
  }

  public reset(): void {
    this.irritation = 10;
    this.catchCooldown = 0;
    this.cageDoorTimer = 0;
    this.sleepNaturalTimer = 28;
    this.stuckTimer = 0;
    this.slideTimer = 0;
    this.currentPath = [];
    this.enterSleepState();
  }

  private enterSleepState(): void {
    this.state = 'sleeping';
    this.position.copy(this.world.bedSleepPos);
    this.group.position.copy(this.position);
    this.group.rotation.set(0, Math.PI / 2, 0);
    this.bodyPivot.rotation.set(-Math.PI / 2, 0, 0);
    this.bodyPivot.position.set(0, 0.14, 0.85);
    this.leftArm.rotation.set(0, 0, 0);
    this.rightArm.rotation.set(0, 0, 0);
    this.leftLeg.rotation.set(0, 0, 0);
    this.rightLeg.rotation.set(0, 0, 0);
  }

  private standUpFromBed(): void {
    this.bodyPivot.rotation.set(0, 0, 0);
    this.bodyPivot.position.set(0, 0, 0);
    this.position.set(-2.5, 0, -2.35);
    this.group.position.copy(this.position);
  }

  public onNoiseOrMischief(
    sourcePos: THREE.Vector3,
    irritationAdd: number,
    canTriggerChase: boolean,
  ): void {
    const dist = this.position.distanceTo(sourcePos);
    if (this.state === 'sleeping') {
      if (dist < 7.8) {
        this.irritation = Math.min(100, this.irritation + irritationAdd);
        if (this.irritation >= 32 || irritationAdd >= 28) {
          this.wakeUp();
          if (canTriggerChase && this.irritation >= 65) {
            this.startChase(sourcePos);
          }
        }
      }
      return;
    }

    if (dist < 8.5) {
      this.irritation = Math.min(100, this.irritation + irritationAdd);
      if (canTriggerChase && this.irritation >= 65 && this.state !== 'chasing' && this.state !== 'clean_cage') {
        this.startChase(sourcePos);
      }
    }
  }

  public onCatMeow(catPos: THREE.Vector3, loud: boolean, catSatiety: number, isInCage: boolean): void {
    if (isInCage) return;

    const dist = this.position.distanceTo(catPos);

    if (this.state === 'sleeping') {
      if ((loud && dist < 8.0) || (!loud && dist < 3.6)) {
        this.irritation = Math.min(100, this.irritation + (loud ? 36 : 16));
        if (loud || this.irritation >= 35) {
          this.wakeUp();
          if (catSatiety <= 40 && this.world.bowl.kibbleLevel < 55) {
            this.startFeeding();
          }
        }
      }
      return;
    }

    if (
      dist < 6.5 &&
      catSatiety <= 45 &&
      this.world.bowl.kibbleLevel < 60 &&
      this.state !== 'chasing' &&
      this.state !== 'feeding' &&
      this.state !== 'clean_cage'
    ) {
      this.startFeeding();
      return;
    }

    if (loud && dist < 5.5) {
      this.irritation = Math.min(100, this.irritation + 14);
      if (this.irritation >= 75 && this.state !== 'chasing') {
        this.startChase(catPos);
      }
    }
  }

  public triggerCleanCage(): void {
    if (this.state === 'sleeping') this.standUpFromBed();
    this.state = 'clean_cage';
    this.actionTimer = 0;
    this.cageDoorTimer = 0;
    this.computePathTo(this.world.cage.ownerStandPoint);
  }

  private wakeUp(): void {
    if (this.state !== 'sleeping') return;
    this.standUpFromBed();
    this.state = 'patrol';
    this.audio.playOwnerYell();
    this.computePathTo(this.world.patrolWaypoints[this.patrolIndex]);
  }

  private startFeeding(): void {
    if (this.state === 'sleeping') this.standUpFromBed();
    this.state = 'feeding';
    this.actionTimer = 0;
    this.computePathTo(this.navGraph[8].pos);
  }

  public startChase(targetPos: THREE.Vector3): void {
    if (this.catchCooldown > 0 || this.state === 'clean_cage') return;
    if (this.state === 'sleeping') this.standUpFromBed();
    if (this.state !== 'chasing') {
      this.audio.playOwnerYell();
    }
    this.state = 'chasing';
    this.chaseLoseTimer = 0;
    this.lastKnownCatPos.copy(targetPos);
    this.computePathTo(targetPos);
  }

  private computePathTo(target: THREE.Vector3): void {
    this.lastPathGoal.copy(target);
    const startId = this.nearestNode(this.position);
    const goalId = this.nearestNode(target);

    if (startId === goalId) {
      const nodePos = this.navGraph[startId].pos;
      // If start node is more than 0.45m away, visit node first to clear any furniture corners
      if (Math.hypot(nodePos.x - this.position.x, nodePos.z - this.position.z) > 0.45) {
        this.currentPath = [nodePos.clone(), target.clone()];
      } else {
        this.currentPath = [target.clone()];
      }
      return;
    }

    const queue: number[][] = [[startId]];
    const visited = new Set<number>([startId]);
    let found: number[] | null = null;

    while (queue.length > 0) {
      const path = queue.shift()!;
      const cur = path[path.length - 1];
      if (cur === goalId) {
        found = path;
        break;
      }
      for (const nxt of this.navGraph[cur].neighbors) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push([...path, nxt]);
        }
      }
    }

    if (found) {
      this.currentPath = found.map((id) => this.navGraph[id].pos.clone());
      // Drop first node if already right next to it
      if (
        this.currentPath.length > 1 &&
        Math.hypot(this.currentPath[0].x - this.position.x, this.currentPath[0].z - this.position.z) < 0.35
      ) {
        this.currentPath.shift();
      }
      this.currentPath.push(target.clone());
    } else {
      this.currentPath = [target.clone()];
    }
  }

  private nearestNode(pos: THREE.Vector3): number {
    let best = 0;
    let bestDist = Infinity;
    for (const n of this.navGraph) {
      const d = Math.hypot(n.pos.x - pos.x, n.pos.z - pos.z);
      if (d < bestDist) {
        bestDist = d;
        best = n.id;
      }
    }
    return best;
  }

  public hasLineOfSightToCat(cat: CatController): boolean {
    if (this.state === 'sleeping' || cat.isUnderground || cat.isOutside) return false;
    const dx = cat.position.x - this.position.x;
    const dz = cat.position.z - this.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 8.5) return false;

    const ownerX = this.position.x;
    const ownerZ = this.position.z;
    const catX = cat.position.x;
    const catZ = cat.position.z;

    // Vertical wall x = -1.0 (doorways at z ∈ [-1.85,-0.65] and z ∈ [1.35,2.55])
    if ((ownerX < -1.0 && catX > -1.0) || (ownerX > -1.0 && catX < -1.0)) {
      const t = (-1.0 - ownerX) / (catX - ownerX);
      const hitZ = ownerZ + t * (catZ - ownerZ);
      const d1 = this.world.doors.find((d) => d.id === 'bed_living');
      const d2 = this.world.doors.find((d) => d.id === 'bath_kitchen');
      const inDoor1 = hitZ >= -1.85 && hitZ <= -0.65 && Boolean(d1?.isOpen);
      const inDoor2 = hitZ >= 1.35 && hitZ <= 2.55 && Boolean(d2?.isOpen);
      if (!inDoor1 && !inDoor2) return false;
    }

    // Horizontal wall z = 0.3 for x < 0.3 (doorway at x ∈ [-4.25,-3.05])
    if ((ownerZ < 0.3 && catZ > 0.3) || (ownerZ > 0.3 && catZ < 0.3)) {
      const t = (0.3 - ownerZ) / (catZ - ownerZ);
      const hitX = ownerX + t * (catX - ownerX);
      if (hitX < 0.3) {
        const d3 = this.world.doors.find((d) => d.id === 'bed_bath');
        const inDoorH = hitX >= -4.25 && hitX <= -3.05 && Boolean(d3?.isOpen);
        if (!inDoorH) return false;
      }
    }

    return true;
  }

  public isOwnerWatchingBathroom(cat: CatController): boolean {
    if (this.state === 'sleeping' || cat.isUnderground || cat.isOutside) return false;
    const ownerZone = this.world.getZoneAt(this.position.x, this.position.z);
    if (ownerZone === 'bathroom') return true;
    return this.hasLineOfSightToCat(cat) && this.position.distanceTo(cat.position) < 5.8;
  }

  public update(
    dt: number,
    cat: CatController,
    isDiggingAtLitter: boolean,
    isInCage: boolean,
    onSendToCage: (reason: 'caught' | 'bustDig') => void,
    onBowlRefilled: () => void,
    onCageDoorAutoClosed: () => void,
  ): void {
    if (this.catchCooldown > 0) this.catchCooldown -= dt;

    if (this.state !== 'chasing') {
      this.irritation = Math.max(5, this.irritation - dt * 1.8);
    }

    // Auto-open doors when Owner walks near a closed door
    if (this.state !== 'sleeping') {
      for (const door of this.world.doors) {
        if (!door.isOpen && this.position.distanceTo(door.center) < 1.35) {
          door.isOpen = true;
          door.collider.disabled = true;
          this.audio.playDoor(true);
        }
      }
    }

    const hidingZone = cat.getHidingZone(this.world.hidingZones);
    const isHiddenLow =
      hidingZone !== null &&
      (hidingZone.type === 'under_bed' || hidingZone.type === 'under_sofa') &&
      cat.isCrouching;
    const isHighSafe = hidingZone !== null && hidingZone.type === 'high_perch';
    const hasLOS = this.hasLineOfSightToCat(cat);

    // Brow & mouth expressions
    const angry = this.state === 'chasing' || this.irritation > 55;
    const angryTilt = angry ? 0.34 : 0;
    this.browL.rotation.z = -angryTilt;
    this.browR.rotation.z = angryTilt;
    this.mouthMesh.scale.set(1, angry ? 1.5 : 1, 1);

    // Bust if owner spots cat actively digging at the bathroom litter box above ground
    if (!isInCage && !cat.isUnderground && !cat.isOutside && isDiggingAtLitter && this.isOwnerWatchingBathroom(cat) && this.catchCooldown <= 0) {
      this.catchCooldown = 4.0;
      this.irritation = 85;
      this.audio.playOwnerYell();
      this.state = 'patrol';
      this.computePathTo(this.world.patrolWaypoints[0]);
      onSendToCage('bustDig');
      return;
    }

    if (this.state === 'sleeping') {
      this.snoreTimer -= dt;
      const breath = Math.sin(performance.now() * 0.0022) * 0.015;
      this.bodyPivot.position.y = 0.14 + breath;
      if (this.snoreTimer <= 0) {
        if (this.position.distanceTo(cat.position) < 7.5) {
          this.audio.playOwnerSnore();
        }
        this.snoreTimer = 3.2;
      }
      this.sleepNaturalTimer -= dt;
      if (this.sleepNaturalTimer <= 0) {
        this.wakeUp();
      }
      return;
    }

    if (this.state === 'clean_cage') {
      const arrived = this.followPath(dt, 2.35, cat.position);
      if (arrived) {
        this.dampLimbsToIdle(dt);
        this.facePoint(this.world.cage.center, dt);

        if (!this.world.cage.isOpen && this.actionTimer === 0) {
          this.world.cage.setDoorOpen(true);
          this.audio.playCageLock(false);
          this.cageDoorTimer = 4.5;
        }

        this.actionTimer += dt;
        this.cageDoorTimer = Math.max(0, 4.5 - this.actionTimer);
        this.bodyPivot.rotation.x = THREE.MathUtils.damp(this.bodyPivot.rotation.x, 0.36, 8, dt);

        if (this.actionTimer >= 4.5) {
          this.bodyPivot.rotation.x = 0;
          this.world.cage.stinkLevel = 0;
          this.world.cage.poopMesh.visible = false;
          this.world.cage.stinkParticles.visible = false;
          this.world.cage.setDoorOpen(false);
          this.audio.playCageLock(true);
          this.cageDoorTimer = 0;
          this.state = 'patrol';
          this.computePathTo(this.world.patrolWaypoints[this.patrolIndex]);
          onCageDoorAutoClosed();
        }
      }
      return;
    }

    if (this.state === 'patrol') {
      if (this.world.cage.stinkLevel >= 100) {
        this.triggerCleanCage();
        return;
      }

      if (this.world.litter.hasPoop && this.position.distanceTo(this.world.litter.litterCenter) < 4.2) {
        this.irritation = Math.min(100, this.irritation + 18);
        this.state = 'cleaning';
        this.actionTimer = 0;
        this.computePathTo(this.navGraph[9].pos);
        return;
      }

      if (this.patrolWaitTimer > 0) {
        this.patrolWaitTimer -= dt;
        this.dampLimbsToIdle(dt);
        if (this.patrolWaitTimer <= 0) {
          this.patrolIndex = (this.patrolIndex + 1) % this.world.patrolWaypoints.length;
          this.computePathTo(this.world.patrolWaypoints[this.patrolIndex]);
        }
      } else {
        const arrived = this.followPath(dt, 1.85, cat.position);
        if (arrived) {
          this.patrolWaitTimer = 2.0;
        }
      }
    } else if (this.state === 'feeding') {
      const arrived = this.followPath(dt, 2.2, cat.position);
      if (arrived) {
        this.dampLimbsToIdle(dt);
        this.actionTimer += dt;
        this.bodyPivot.rotation.x = THREE.MathUtils.damp(this.bodyPivot.rotation.x, 0.35, 8, dt);
        if (this.actionTimer >= 1.5) {
          this.bodyPivot.rotation.x = 0;
          this.world.bowl.kibbleLevel = 100;
          this.world.bowl.kibbleMesh.visible = true;
          this.world.bowl.kibbleMesh.scale.set(1, 1, 1);
          this.irritation = Math.max(5, this.irritation - 18);
          onBowlRefilled();
          this.state = 'patrol';
          this.computePathTo(this.world.patrolWaypoints[this.patrolIndex]);
        }
      }
    } else if (this.state === 'cleaning') {
      const arrived = this.followPath(dt, 2.1, cat.position);
      if (arrived) {
        this.dampLimbsToIdle(dt);
        this.actionTimer += dt;
        this.bodyPivot.rotation.x = THREE.MathUtils.damp(this.bodyPivot.rotation.x, 0.35, 8, dt);
        if (this.actionTimer >= 1.5) {
          this.bodyPivot.rotation.x = 0;
          this.world.litter.hasPoop = false;
          this.world.litter.poopMesh.visible = false;
          this.world.litter.digProgress = 0;
          this.state = 'patrol';
          this.computePathTo(this.world.patrolWaypoints[this.patrolIndex]);
        }
      }
    } else if (this.state === 'chasing') {
      this.bodyPivot.rotation.x = 0;
      const distToCat = Math.hypot(cat.position.x - this.position.x, cat.position.z - this.position.z);

      if (hasLOS && !isHiddenLow && !cat.isUnderground && !cat.isOutside) {
        this.lastKnownCatPos.copy(cat.position);
        this.chaseLoseTimer = 0;
      } else {
        this.chaseLoseTimer += dt;
      }

      this.pathRecalcTimer -= dt;
      if (this.pathRecalcTimer <= 0) {
        this.computePathTo(this.lastKnownCatPos);
        this.pathRecalcTimer = 0.45;
      }

      if (isHighSafe && distToCat < 1.65) {
        this.dampLimbsToIdle(dt);
        this.facePoint(cat.position, dt);
        if (this.chaseLoseTimer === 0) this.chaseLoseTimer = 0.01;
        this.chaseLoseTimer += dt;
      } else {
        this.followPath(dt, 3.75, cat.position);
      }

      // Catch cat -> put in Cage!
      if (
        !isInCage &&
        !cat.isUnderground &&
        !cat.isOutside &&
        !isHiddenLow &&
        !isHighSafe &&
        distToCat < 0.95 &&
        cat.position.y < 0.95 &&
        this.catchCooldown <= 0
      ) {
        this.catchCooldown = 4.5;
        this.irritation = 28;
        this.audio.playOwnerYell();
        this.state = 'patrol';
        this.computePathTo(this.world.patrolWaypoints[this.patrolIndex]);
        onSendToCage('caught');
        return;
      }

      if (this.chaseLoseTimer >= 4.5) {
        this.irritation = 35;
        this.state = 'patrol';
        this.computePathTo(this.world.patrolWaypoints[this.patrolIndex]);
      }
    }
  }

  private followPath(dt: number, speed: number, catPos: THREE.Vector3): boolean {
    if (this.currentPath.length === 0) {
      this.dampLimbsToIdle(dt);
      this.stuckTimer = 0;
      return true;
    }

    const target = this.currentPath[0];
    const dist = Math.hypot(target.x - this.position.x, target.z - this.position.z);

    if (dist < 0.3) {
      this.currentPath.shift();
      this.stuckTimer = 0;
      this.slideTimer = 0;
      if (this.currentPath.length === 0) {
        this.dampLimbsToIdle(dt);
        return true;
      }
    }

    const curTarget = this.currentPath[0];
    const vx = curTarget.x - this.position.x;
    const vz = curTarget.z - this.position.z;
    const vLen = Math.hypot(vx, vz) || 1;
    let dirX = vx / vLen;
    let dirZ = vz / vLen;

    // Perpendicular slide steering if recovering from a furniture/corner block
    if (this.slideTimer > 0) {
      this.slideTimer -= dt;
      const perpX = -dirZ * this.slideSign;
      const perpZ = dirX * this.slideSign;
      dirX = dirX * 0.28 + perpX * 0.96;
      dirZ = dirZ * 0.28 + perpZ * 0.96;
      const sLen = Math.hypot(dirX, dirZ) || 1;
      dirX /= sLen;
      dirZ /= sLen;
    }

    const prevX = this.position.x;
    const prevZ = this.position.z;

    this.position.x += dirX * speed * dt;
    this.resolveOwnerCollisions();
    this.position.z += dirZ * speed * dt;
    this.resolveOwnerCollisions();

    this.position.x = THREE.MathUtils.clamp(this.position.x, -6.15, 6.15);
    this.position.z = THREE.MathUtils.clamp(this.position.z, -4.9, 4.9);

    const movedDist = Math.hypot(this.position.x - prevX, this.position.z - prevZ);
    const expectedDist = speed * dt;
    if (movedDist < expectedDist * 0.25) {
      this.stuckTimer += dt;
      if (this.stuckTimer > 0.18 && this.slideTimer <= 0) {
        this.slideTimer = 0.45;
        this.slideSign = this.slideSign === 1 ? -1 : 1;
      }
      if (this.stuckTimer > 0.85) {
        // Snap path back through nearest open navNode to break out of any dead-end
        const nearest = this.navGraph[this.nearestNode(this.position)].pos;
        this.computePathTo(this.lastPathGoal);
        if (Math.hypot(nearest.x - this.position.x, nearest.z - this.position.z) > 0.35) {
          this.currentPath.unshift(nearest.clone());
        }
        this.stuckTimer = 0;
        this.slideTimer = 0;
      }
    } else {
      this.stuckTimer = Math.max(0, this.stuckTimer - dt * 2);
    }

    this.group.position.copy(this.position);
    this.facePoint(curTarget, dt);

    this.walkPhase += dt * speed * 3.4;
    const swing = Math.sin(this.walkPhase) * 0.55;
    this.leftLeg.rotation.x = swing;
    this.rightLeg.rotation.x = -swing;
    this.leftArm.rotation.x = -swing * 0.8;
    this.rightArm.rotation.x = swing * 0.8;

    this.stepCooldown -= dt;
    if (this.stepCooldown <= 0) {
      const catDist = this.position.distanceTo(catPos);
      if (catDist < 10) {
        this.audio.playOwnerStep(Math.max(0.15, 1 - catDist / 10));
      }
      this.stepCooldown = speed > 3 ? 0.3 : 0.48;
    }

    return false;
  }

  /** Solid circle-vs-AABB collision so Owner NEVER walks through walls or furniture */
  private resolveOwnerCollisions(): void {
    const r = this.ownerRadius;
    for (const c of this.world.colliders) {
      if (c.disabled || !c.blocksOwner) continue;
      if (c.maxY <= 0.1 || c.minY >= 1.75) continue;

      const closestX = THREE.MathUtils.clamp(this.position.x, c.minX, c.maxX);
      const closestZ = THREE.MathUtils.clamp(this.position.z, c.minZ, c.maxZ);
      const dx = this.position.x - closestX;
      const dz = this.position.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < r * r) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const overlap = r - dist;
          this.position.x += (dx / dist) * overlap;
          this.position.z += (dz / dist) * overlap;
        } else {
          // Inside box center fallback: push out nearest edge
          const dLeft = Math.abs(this.position.x - c.minX);
          const dRight = Math.abs(c.maxX - this.position.x);
          const dTop = Math.abs(this.position.z - c.minZ);
          const dBot = Math.abs(c.maxZ - this.position.z);
          const minD = Math.min(dLeft, dRight, dTop, dBot);
          if (minD === dLeft) this.position.x = c.minX - r;
          else if (minD === dRight) this.position.x = c.maxX + r;
          else if (minD === dTop) this.position.z = c.minZ - r;
          else this.position.z = c.maxZ + r;
        }
      }
    }
  }

  private facePoint(pt: THREE.Vector3, dt: number): void {
    const targetYaw = Math.atan2(pt.x - this.position.x, pt.z - this.position.z);
    let diff = targetYaw - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * Math.min(1, dt * 8);
    this.group.rotation.y = this.yaw;
  }

  private dampLimbsToIdle(dt: number): void {
    this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, 0, 10, dt);
    this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, 0, 10, dt);
    this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, 0, 10, dt);
    this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, 0, 10, dt);
  }
}
