import * as THREE from 'three';

export interface NinjaObstacleBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface NinjaShotResult {
  hit: boolean;
  headshot: boolean;
  damage: number;
  point: THREE.Vector3;
}

export interface NinjaUpdateResult {
  slashStarted: boolean;
  playerHit: boolean;
  damageDealt: number;
  distance: number;
}

interface BurstShard {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

// Module-level scratch vectors to guarantee zero per-frame allocations
const _steerDir = new THREE.Vector3();
const _rayClosest = new THREE.Vector3();
const _hitBoxCenter = new THREE.Vector3();
const _segDir = new THREE.Vector3();

const STAGE_SPEED_MULTS = [2.5, 3.0, 4.0, 5.0] as const;

/**
 * Minimalist 3D Black Ninja Chaser (3.64m tall at stage 0 = 2× zombie height 1.82m).
 * Supports 4 escalation stages on defeat:
 *   Stage 0 -> 1.00× size (100 HP, 14 dmg, 2.5× speed)
 *   Stage 1 -> 0.50× size ( 50 HP,  7 dmg, 3.0× speed)
 *   Stage 2 -> 0.25× size ( 25 HP, 3.5 dmg, 4.0× speed)
 *   Stage 3 -> 0.125× size (12.5 HP, 1.75 dmg, 5.0× speed)
 */
export class DeathNinjaRig {
  public readonly group = new THREE.Group();
  public active = false;
  public stage: 0 | 1 | 2 | 3 = 0;

  private readonly bodyRoot = new THREE.Group();
  private readonly torsoPivot = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftArmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly leftLegPivot = new THREE.Group();
  private readonly rightLegPivot = new THREE.Group();
  private readonly headbandTailL: THREE.Mesh;
  private readonly headbandTailR: THREE.Mesh;

  private readonly slashGroup = new THREE.Group();
  private readonly slashArcMesh: THREE.Mesh;
  private readonly slashInnerMesh: THREE.Mesh;
  private readonly slashMat: THREE.MeshBasicMaterial;
  private readonly slashInnerMat: THREE.MeshBasicMaterial;

  private readonly blackSuitMat: THREE.MeshStandardMaterial;
  private readonly darkTrimMat: THREE.MeshStandardMaterial;
  private readonly skinSlitMat: THREE.MeshStandardMaterial;
  private readonly eyeMat: THREE.MeshBasicMaterial;
  private readonly bladeMat: THREE.MeshStandardMaterial;
  private readonly hiltMat: THREE.MeshStandardMaterial;

  private readonly shards: BurstShard[] = [];
  private readonly shardGroup = new THREE.Group();
  private readonly shardGeo: THREE.BoxGeometry;
  private readonly shardBlackMat: THREE.MeshBasicMaterial;
  private readonly shardWhiteMat: THREE.MeshBasicMaterial;
  private readonly shardRedMat: THREE.MeshBasicMaterial;

  private readonly disposables: { dispose: () => void }[] = [];

  private readonly slotIndex: number;
  private runPhase = 0;
  private slashCooldown = 0;
  private slashAnim = 0; // 0 = idle, >0 counts down from SLASH_DURATION
  private slashHitChecked = false;
  private hitFlashTimer = 0;
  private currentY = 0;

  // Individualized AI steering state (desynchronizes movement & handles obstacle flanking)
  private flankSign: -1 | 1 = 1;
  private flankMagnitude = 0.65;
  private speedFactor = 1.0;
  private weavePhase = 0;
  private weaveFreq = 1.6;
  private detourDir: -1 | 0 | 1 = 0;
  private detourTimer = 0;
  private morphAnimTimer = 0;
  private morphFromScale = 1.0;

  private static readonly SLASH_DURATION = 0.34;
  private static readonly TOTAL_HEIGHT = 3.64; // Exactly 2x zombie height (1.82m)

  constructor(scene: THREE.Scene, slotIndex = 0) {
    this.slotIndex = slotIndex;
    const track = <T extends { dispose: () => void }>(d: T): T => {
      this.disposables.push(d);
      return d;
    };

    this.blackSuitMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x09090c,
        roughness: 0.78,
        metalness: 0.08,
      }),
    );
    this.darkTrimMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1b1b22,
        roughness: 0.65,
        metalness: 0.14,
      }),
    );
    this.skinSlitMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xc9a388,
        roughness: 0.7,
        metalness: 0.04,
      }),
    );
    this.eyeMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xf8fafc,
      }),
    );
    this.bladeMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        metalness: 0.92,
        roughness: 0.16,
      }),
    );
    this.hiltMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x292524,
        metalness: 0.45,
        roughness: 0.55,
      }),
    );

    // Legs (hip at y = 1.48m, leg length 1.48m) - sculpted athletic thigh/shin + tabi boots
    const thighGeo = track(new THREE.CapsuleGeometry(0.16, 0.44, 6, 12));
    thighGeo.translate(0, -0.36, 0);
    const shinGeo = track(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, -1.48),
          new THREE.Vector2(0.135, -1.46),
          new THREE.Vector2(0.115, -1.32),
          new THREE.Vector2(0.125, -1.04),
          new THREE.Vector2(0.155, -0.78),
          new THREE.Vector2(0.145, -0.68),
          new THREE.Vector2(0.0, -0.68),
        ],
        12,
      ),
    );
    const shinBandGeo = track(new THREE.CylinderGeometry(0.158, 0.132, 0.26, 12));
    shinBandGeo.translate(0, -1.06, 0);
    const footGeo = track(new THREE.CapsuleGeometry(0.105, 0.2, 6, 10));
    footGeo.rotateX(Math.PI * 0.5);
    footGeo.translate(0, -1.39, 0.11);

    const legL = new THREE.Mesh(thighGeo, this.blackSuitMat);
    const shinL = new THREE.Mesh(shinGeo, this.blackSuitMat);
    const bandL = new THREE.Mesh(shinBandGeo, this.darkTrimMat);
    const footL = new THREE.Mesh(footGeo, this.darkTrimMat);
    this.leftLegPivot.position.set(-0.22, 1.48, 0);
    this.leftLegPivot.add(legL, shinL, bandL, footL);

    const legR = new THREE.Mesh(thighGeo, this.blackSuitMat);
    const shinR = new THREE.Mesh(shinGeo, this.blackSuitMat);
    const bandR = new THREE.Mesh(shinBandGeo, this.darkTrimMat);
    const footR = new THREE.Mesh(footGeo, this.darkTrimMat);
    this.rightLegPivot.position.set(0.22, 1.48, 0);
    this.rightLegPivot.add(legR, shinR, bandR, footR);

    // Torso (waist y = 1.48m .. shoulders y = 2.74m, height 1.26m) - tapered V-taper + hakama waist flare
    this.torsoPivot.position.set(0, 1.48, 0);
    const torsoLathe = track(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, -0.14),
          new THREE.Vector2(0.46, -0.12),
          new THREE.Vector2(0.36, 0.1),
          new THREE.Vector2(0.34, 0.28),
          new THREE.Vector2(0.44, 0.72),
          new THREE.Vector2(0.49, 1.04),
          new THREE.Vector2(0.38, 1.22),
          new THREE.Vector2(0.18, 1.26),
          new THREE.Vector2(0.0, 1.26),
        ],
        16,
      ),
    );
    torsoLathe.scale(1.04, 1.0, 0.58);
    const torsoMesh = new THREE.Mesh(torsoLathe, this.blackSuitMat);

    const beltMesh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.41, 0.43, 0.2, 16)),
      this.darkTrimMat,
    );
    beltMesh.scale.set(1.04, 1.0, 0.62);
    beltMesh.position.y = 0.14;

    const chestStrap = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.42, 0.055, 8, 22)),
      this.darkTrimMat,
    );
    chestStrap.scale.set(1.08, 1.32, 0.68);
    chestStrap.position.y = 0.66;
    chestStrap.rotation.set(Math.PI * 0.08, 0, 0.42);

    // Layered shoulder armor plates (sode)
    const shoulderGeo = track(new THREE.SphereGeometry(0.21, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55));
    shoulderGeo.scale(1.1, 0.85, 0.95);
    const sodeL = new THREE.Mesh(shoulderGeo, this.darkTrimMat);
    sodeL.position.set(-0.56, 1.18, 0);
    sodeL.rotation.z = 0.35;
    const sodeR = new THREE.Mesh(shoulderGeo, this.darkTrimMat);
    sodeR.position.set(0.56, 1.18, 0);
    sodeR.rotation.z = -0.35;

    // Minimalist Sculpted Hooded Head (bottom y = 2.74 .. top y = 3.64 -> height 0.90m)
    this.headGroup.position.set(0, 1.26, 0);
    const headBase = new THREE.Mesh(
      track(
        new THREE.LatheGeometry(
          [
            new THREE.Vector2(0.0, 0.0),
            new THREE.Vector2(0.24, 0.02),
            new THREE.Vector2(0.32, 0.18),
            new THREE.Vector2(0.35, 0.44),
            new THREE.Vector2(0.33, 0.68),
            new THREE.Vector2(0.22, 0.84),
            new THREE.Vector2(0.0, 0.9),
          ],
          16,
        ),
      ),
      this.blackSuitMat,
    );
    headBase.scale.set(0.96, 1.0, 1.02);

    const headband = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.348, 0.355, 0.12, 16)),
      this.darkTrimMat,
    );
    headband.scale.set(0.98, 1.0, 1.04);
    headband.position.y = 0.66;

    const tailGeo = track(new THREE.CapsuleGeometry(0.042, 0.52, 4, 8));
    tailGeo.rotateX(Math.PI * 0.5);
    tailGeo.translate(0, 0, -0.28);
    this.headbandTailL = new THREE.Mesh(tailGeo, this.darkTrimMat);
    this.headbandTailL.position.set(-0.1, 0.66, -0.32);
    this.headbandTailL.rotation.set(-0.35, -0.22, 0);
    this.headbandTailR = new THREE.Mesh(tailGeo, this.darkTrimMat);
    this.headbandTailR.position.set(0.1, 0.66, -0.32);
    this.headbandTailR.rotation.set(-0.22, 0.25, 0);

    // Eye slit recessed into rounded ninja hood (+Z)
    const slitRecess = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.35, 0.35, 0.12, 14, 1, false, -0.68, 1.36)),
      this.skinSlitMat,
    );
    slitRecess.scale.set(0.95, 1.0, 1.01);
    slitRecess.position.set(0, 0.49, 0.01);

    const eyeGeo = track(new THREE.CapsuleGeometry(0.022, 0.085, 4, 6));
    eyeGeo.rotateZ(Math.PI * 0.5);
    const eyeL = new THREE.Mesh(eyeGeo, this.eyeMat);
    eyeL.position.set(-0.12, 0.495, 0.345);
    eyeL.rotation.set(0, -0.18, -0.12);

    const eyeR = new THREE.Mesh(eyeGeo, this.eyeMat);
    eyeR.position.set(0.12, 0.495, 0.345);
    eyeR.rotation.set(0, 0.18, 0.12);

    this.headGroup.add(
      headBase,
      headband,
      this.headbandTailL,
      this.headbandTailR,
      slitRecess,
      eyeL,
      eyeR,
    );

    // Sculpted Arms & Gauntlets
    const armGeo = track(new THREE.CapsuleGeometry(0.145, 0.88, 6, 12));
    armGeo.translate(0, -0.52, 0);
    const cuffGeo = track(new THREE.CylinderGeometry(0.155, 0.135, 0.32, 12));
    cuffGeo.translate(0, -0.92, 0);
    const fistGeo = track(new THREE.SphereGeometry(0.13, 10, 8));
    fistGeo.translate(0, -1.12, 0);

    this.leftArmPivot.position.set(-0.62, 1.16, 0);
    this.leftArmPivot.add(
      new THREE.Mesh(armGeo, this.blackSuitMat),
      new THREE.Mesh(cuffGeo, this.darkTrimMat),
      new THREE.Mesh(fistGeo, this.darkTrimMat),
    );

    this.rightArmPivot.position.set(0.62, 1.16, 0);
    this.rightArmPivot.add(
      new THREE.Mesh(armGeo, this.blackSuitMat),
      new THREE.Mesh(cuffGeo, this.darkTrimMat),
      new THREE.Mesh(fistGeo, this.darkTrimMat),
    );

    // Curved Katana held forward from right hand
    const katanaGroup = new THREE.Group();
    katanaGroup.position.set(0, -1.08, 0.08);
    katanaGroup.rotation.x = Math.PI * 0.42;

    const tsuka = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.04, 0.044, 0.48, 10)),
      this.hiltMat,
    );
    tsuka.position.y = -0.18;

    const tsuba = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.125, 0.125, 0.032, 16)),
      this.darkTrimMat,
    );
    tsuba.position.y = 0.06;

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, 0.07);
    bladeShape.quadraticCurveTo(0.055, 1.05, 0.15, 2.08);
    bladeShape.lineTo(0.095, 2.26);
    bladeShape.quadraticCurveTo(-0.015, 1.12, -0.042, 0.07);
    bladeShape.closePath();
    const bladeGeo = track(
      new THREE.ExtrudeGeometry(bladeShape, {
        depth: 0.024,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.006,
        bevelSegments: 2,
      }),
    );
    bladeGeo.rotateY(Math.PI * 0.5);
    bladeGeo.translate(-0.012, 0, 0);
    const bladeMesh = new THREE.Mesh(bladeGeo, this.bladeMat);

    katanaGroup.add(tsuka, tsuba, bladeMesh);
    this.rightArmPivot.add(katanaGroup);

    this.torsoPivot.add(
      torsoMesh,
      beltMesh,
      chestStrap,
      sodeL,
      sodeR,
      this.headGroup,
      this.leftArmPivot,
      this.rightArmPivot,
    );

    this.bodyRoot.add(this.leftLegPivot, this.rightLegPivot, this.torsoPivot);

    // White Air-Slash Trail
    this.slashMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.slashInnerMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );

    const slashArcGeo = track(
      new THREE.RingGeometry(1.45, 2.38, 28, 1, -Math.PI * 0.48, Math.PI * 0.96),
    );
    this.slashArcMesh = new THREE.Mesh(slashArcGeo, this.slashMat);

    const slashInnerGeo = track(
      new THREE.RingGeometry(1.75, 2.15, 28, 1, -Math.PI * 0.44, Math.PI * 0.88),
    );
    this.slashInnerMesh = new THREE.Mesh(slashInnerGeo, this.slashInnerMat);
    this.slashInnerMesh.position.z = 0.02;

    this.slashGroup.position.set(0.15, 2.25, 0.95);
    this.slashGroup.rotation.set(Math.PI * 0.34, 0, -0.45);
    this.slashGroup.add(this.slashArcMesh, this.slashInnerMesh);
    this.slashGroup.visible = false;

    this.group.add(this.bodyRoot, this.slashGroup);
    this.group.visible = false;
    scene.add(this.group);

    this.shardGeo = track(new THREE.BoxGeometry(0.18, 0.18, 0.18));
    this.shardBlackMat = track(new THREE.MeshBasicMaterial({ color: 0x09090c }));
    this.shardWhiteMat = track(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
    this.shardRedMat = track(new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
    scene.add(this.shardGroup);
  }

  public getScale(): number {
    return 1 / Math.pow(2, this.stage);
  }

  public getSpeedMultiplier(): number {
    return STAGE_SPEED_MULTS[this.stage];
  }

  public getMaxHpForStage(stage: 0 | 1 | 2 | 3 = this.stage): number {
    return 100 / Math.pow(2, stage);
  }

  public getDamageForStage(stage: 0 | 1 | 2 | 3 = this.stage): number {
    return 14 / Math.pow(2, stage);
  }

  public setActive(
    active: boolean,
    spawnX = 0,
    spawnY = 0,
    spawnZ = 22,
    obstacles: NinjaObstacleBox[] = [],
  ): void {
    this.active = active;
    this.group.visible = active;
    this.stage = 0;
    this.morphAnimTimer = 0;
    this.morphFromScale = 1.0;
    this.group.scale.setScalar(1.0);
    this.slashAnim = 0;
    this.slashCooldown = 0.35 + (this.slotIndex % 4) * 0.11;
    this.slashHitChecked = false;
    this.slashGroup.visible = false;
    this.hitFlashTimer = 0;
    this.detourDir = 0;
    this.detourTimer = 0;
    this.blackSuitMat.emissive.setHex(0x000000);

    if (active) {
      this.currentY = spawnY;
      this.group.position.set(spawnX, spawnY, spawnZ);
      if (obstacles.length > 0) {
        this.resolveBoxPush(0.8, obstacles);
      }
      // Desynchronize limbs, stride cadence, speed jitter & flank preference per ninja
      this.runPhase = this.slotIndex * 1.43 + Math.random() * 0.9;
      this.flankSign = this.slotIndex % 2 === 0 ? 1 : -1;
      // Middle slot (index 0 when count=1) charges almost straight; others take wide flanking arcs
      const spreadBand = ((this.slotIndex * 37) % 10) / 9; // 0..1
      this.flankMagnitude = this.slotIndex === 0 ? 0.28 + Math.random() * 0.2 : 0.48 + spreadBand * 0.62;
      this.speedFactor = 0.94 + ((this.slotIndex * 19) % 11) * 0.012; // ~0.94..1.06
      this.weavePhase = this.slotIndex * 1.7 + Math.random() * 2.0;
      this.weaveFreq = 1.15 + (this.slotIndex % 4) * 0.28;
    }
  }

  /**
   * Shrinks the ninja to the next stage (2x smaller, 2x weaker, faster speed) with a burst of smoke/sparks.
   */
  public advanceStage(nextStage: 1 | 2 | 3): void {
    const oldScale = this.getScale();
    this.stage = nextStage;
    const newScale = this.getScale();
    this.morphFromScale = oldScale;
    this.morphAnimTimer = 0.18;

    const burstCenter = this.group.position.clone();
    burstCenter.y += DeathNinjaRig.TOTAL_HEIGHT * oldScale * 0.45;
    this.spawnHitSparks(burstCenter, Math.max(10, Math.round(20 * oldScale)), true, oldScale);

    // Randomize flank side & brief dash burst reset on split/shrink
    this.flankSign = Math.random() < 0.5 ? -1 : 1;
    this.flankMagnitude = 0.35 + Math.random() * 0.72;
    this.detourDir = 0;
    this.detourTimer = 0;
    this.slashAnim = 0;
    this.slashGroup.visible = false;
    this.slashCooldown = 0.25;
    this.hitFlashTimer = 0.14;
    this.group.scale.setScalar(THREE.MathUtils.lerp(oldScale, newScale, 0.35));
  }

  public spawnHitSparks(
    worldPoint: THREE.Vector3,
    count: number,
    fatal = false,
    sizeMult = this.getScale(),
  ): void {
    const clampedSize = Math.max(0.28, sizeMult);
    for (let i = 0; i < count; i++) {
      const mat =
        i % 3 === 0 ? this.shardRedMat : i % 3 === 1 ? this.shardBlackMat : this.shardWhiteMat;
      const mesh = new THREE.Mesh(this.shardGeo, mat);
      const shardScale = (fatal ? 1.0 + Math.random() * 1.2 : 0.42 + Math.random() * 0.5) * clampedSize;
      mesh.scale.setScalar(shardScale);
      mesh.position.copy(worldPoint);
      if (fatal) {
        mesh.position.y += (Math.random() - 0.5) * 1.8 * clampedSize;
        mesh.position.x += (Math.random() - 0.5) * 0.8 * clampedSize;
        mesh.position.z += (Math.random() - 0.5) * 0.8 * clampedSize;
      }
      this.shardGroup.add(mesh);
      const speed = (fatal ? 4.2 + Math.random() * 6.5 : 2.0 + Math.random() * 4.0) * Math.max(0.55, clampedSize);
      const angle = Math.random() * Math.PI * 2;
      this.shards.push({
        mesh,
        vel: new THREE.Vector3(
          Math.cos(angle) * speed,
          1.6 + Math.random() * (fatal ? 6.2 : 3.5),
          Math.sin(angle) * speed,
        ),
        life: fatal ? 1.05 + Math.random() * 0.55 : 0.38 + Math.random() * 0.22,
      });
    }
  }

  public triggerDeathBurst(): void {
    const s = this.getScale();
    const center = this.group.position.clone();
    center.y += DeathNinjaRig.TOTAL_HEIGHT * s * 0.52;
    this.spawnHitSparks(center, 26, true, Math.max(0.45, s));
    this.setActive(false);
  }

  public checkShotHit(ray: THREE.Ray): NinjaShotResult {
    const miss: NinjaShotResult = {
      hit: false,
      headshot: false,
      damage: 0,
      point: _rayClosest.set(0, 0, 0).clone(),
    };
    if (!this.active) return miss;

    const s = this.getScale();
    const nx = this.group.position.x;
    const ny = this.group.position.y;
    const nz = this.group.position.z;

    // 1. Check Head sphere first (scaled cleanly with forgiving min floor for fast tiny stages)
    _hitBoxCenter.set(nx, ny + 3.2 * s, nz);
    const headRadius = Math.max(0.24, 0.62 * s);
    ray.closestPointToPoint(_hitBoxCenter, _rayClosest);
    if (
      _rayClosest.distanceToSquared(_hitBoxCenter) <= headRadius * headRadius &&
      _rayClosest.clone().sub(ray.origin).dot(ray.direction) > 0
    ) {
      this.hitFlashTimer = 0.1;
      const hitPt = _rayClosest.clone();
      this.spawnHitSparks(hitPt, 8, false, s);
      return { hit: true, headshot: true, damage: 25, point: hitPt };
    }

    // 2. Check Body cylinder / vertical line segment
    const segStartY = ny + 0.25 * s;
    const segEndY = ny + 2.75 * s;
    const bodyRadius = Math.max(0.3, 0.85 * s);

    const dx = nx - ray.origin.x;
    const dz = nz - ray.origin.z;
    const horizLenSq = ray.direction.x * ray.direction.x + ray.direction.z * ray.direction.z;
    let t = 0;
    if (horizLenSq > 1e-6) {
      t = (dx * ray.direction.x + dz * ray.direction.z) / horizLenSq;
    } else {
      t = (ny + 1.5 * s - ray.origin.y) / (ray.direction.y || 1);
    }
    if (t <= 0) return miss;

    ray.at(t, _rayClosest);
    const clampedY = THREE.MathUtils.clamp(_rayClosest.y, segStartY, segEndY);
    _segDir.set(nx, clampedY, nz);
    if (_rayClosest.distanceToSquared(_segDir) <= bodyRadius * bodyRadius) {
      this.hitFlashTimer = 0.08;
      const hitPt = _rayClosest.clone();
      this.spawnHitSparks(hitPt, 6, false, s);
      return { hit: true, headshot: false, damage: 10, point: hitPt };
    }

    return miss;
  }

  public update(
    dt: number,
    elapsed: number,
    targetX: number,
    targetY: number,
    targetZ: number,
    baseSprintSpeed: number,
    obstacles: NinjaObstacleBox[],
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  ): NinjaUpdateResult {
    // Always advance shard particles even after ninja death burst
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const sh = this.shards[i];
      sh.life -= dt;
      sh.vel.y -= 15.0 * dt;
      sh.mesh.position.addScaledVector(sh.vel, dt);
      sh.mesh.rotation.x += dt * 9.0;
      sh.mesh.rotation.y += dt * 11.0;
      if (sh.life <= 0 || sh.mesh.position.y < -0.5) {
        this.shardGroup.remove(sh.mesh);
        this.shards.splice(i, 1);
      }
    }

    const result: NinjaUpdateResult = {
      slashStarted: false,
      playerHit: false,
      damageDealt: 0,
      distance: 999,
    };

    if (!this.active) return result;

    // Smooth shrink-morph easing on stage transition
    const targetScale = this.getScale();
    if (this.morphAnimTimer > 0) {
      this.morphAnimTimer = Math.max(0, this.morphAnimTimer - dt);
      const t = 1 - this.morphAnimTimer / 0.18;
      this.group.scale.setScalar(THREE.MathUtils.lerp(this.morphFromScale, targetScale, t));
    } else if (Math.abs(this.group.scale.x - targetScale) > 0.001) {
      this.group.scale.setScalar(targetScale);
    }

    // Hit emissive flash decay
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      this.blackSuitMat.emissive.setHex(this.hitFlashTimer > 0 ? 0x991b1b : 0x000000);
    }

    const nx = this.group.position.x;
    const nz = this.group.position.z;
    const dx = targetX - nx;
    const dz = targetZ - nz;
    const dist = Math.hypot(dx, dz);
    result.distance = dist;

    // Scaled collision, duel stop, and slash ranges
    const pushRadius = Math.max(0.24, 0.72 * targetScale);
    const duelStopDist = Math.max(1.2, 2.05 * targetScale);
    const slashTriggerDist = Math.max(1.65, 3.75 * targetScale);
    const slashHitDist = Math.max(1.85, 3.95 * targetScale);

    // Individualized stage chase speed (Stage 0=2.5x, 1=3x, 2=4x, 3=5x)
    const chaseSpeed = baseSprintSpeed * this.getSpeedMultiplier() * this.speedFactor;

    let moveDirX = dist > 1e-4 ? dx / dist : 0;
    let moveDirZ = dist > 1e-4 ? dz / dist : 1;

    if (dist > duelStopDist) {
      const baseAngle = Math.atan2(dx, dz);

      if (this.detourTimer > 0 && this.detourDir !== 0) {
        this.detourTimer = Math.max(0, this.detourTimer - dt);
        // Steer around blocking obstacle while gradually re-angling toward player
        const detourYaw = baseAngle + this.detourDir * 1.18;
        moveDirX = Math.sin(detourYaw);
        moveDirZ = Math.cos(detourYaw);
      } else if (dist > 3.6) {
        // Flanking arc & organic weaving so pack fans out and surrounds from angles
        const distBlend = THREE.MathUtils.clamp((dist - 3.6) / 10.5, 0, 1);
        const weave = Math.sin(elapsed * this.weaveFreq + this.weavePhase) * 0.26;
        const flankOffset = (this.flankSign * this.flankMagnitude + weave) * distBlend;
        const steerAngle = baseAngle + flankOffset;
        moveDirX = Math.sin(steerAngle);
        moveDirZ = Math.cos(steerAngle);
      }

      _steerDir.set(moveDirX, 0, moveDirZ).normalize();
      const stepDist = Math.min(chaseSpeed * dt, dist - duelStopDist * 0.9);
      const subSteps = Math.max(1, Math.ceil(stepDist / 0.22));
      const subX = (_steerDir.x * stepDist) / subSteps;
      const subZ = (_steerDir.z * stepDist) / subSteps;

      const startX = this.group.position.x;
      const startZ = this.group.position.z;

      for (let s = 0; s < subSteps; s++) {
        this.group.position.x += subX;
        this.group.position.z += subZ;
        this.resolveBoxPush(pushRadius, obstacles);
      }

      // Check if blocked head-on by an obstacle; if so, pick clearest side tangent to skirt around!
      const movedX = this.group.position.x - startX;
      const movedZ = this.group.position.z - startZ;
      const forwardProgress = movedX * _steerDir.x + movedZ * _steerDir.z;
      if (stepDist > 0.02 && forwardProgress < stepDist * 0.32 && obstacles.length > 0) {
        if (this.detourTimer <= 0) {
          this.detourDir = this.chooseClearerDetourSide(
            this.group.position.x,
            this.group.position.z,
            _steerDir.x,
            _steerDir.z,
            pushRadius,
            obstacles,
          );
        }
        this.detourTimer = 0.55;
      }

      // Rotate smoothly toward actual movement direction (or player when very close)
      const faceDx = dist < 4.5 ? dx : movedX * 6 + dx * 0.4;
      const faceDz = dist < 4.5 ? dz : movedZ * 6 + dz * 0.4;
      if (Math.hypot(faceDx, faceDz) > 0.02) {
        const targetYaw = Math.atan2(faceDx, faceDz);
        let diff = targetYaw - this.group.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.group.rotation.y += diff * Math.min(1, dt * 14);
      }
    } else if (dist > 0.05) {
      const targetYaw = Math.atan2(dx, dz);
      let diff = targetYaw - this.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.group.rotation.y += diff * Math.min(1, dt * 16);
    }

    this.group.position.x = THREE.MathUtils.clamp(
      this.group.position.x,
      bounds.minX,
      bounds.maxX,
    );
    this.group.position.z = THREE.MathUtils.clamp(
      this.group.position.z,
      bounds.minZ,
      bounds.maxZ,
    );
    // Keep grounded when chasing on flat terrain, only rise if player climbs near them
    const chaseY = dist < 8.5 ? targetY : 0;
    this.currentY = THREE.MathUtils.damp(this.currentY, chaseY, 8.0, dt);
    this.group.position.y = this.currentY;

    // Sprint animation scaled to stage speed so little fast ninjas pump their legs rapidly
    const movingFactor = dist > duelStopDist * 1.1 ? 1 : 0.2;
    const cadenceMult = (this.getSpeedMultiplier() / 2.5) / Math.max(0.32, Math.sqrt(targetScale));
    this.runPhase += dt * 15.5 * Math.min(2.6, cadenceMult) * movingFactor;
    const stride = Math.sin(this.runPhase) * 0.95 * movingFactor;
    this.leftLegPivot.rotation.x = stride;
    this.rightLegPivot.rotation.x = -stride;
    this.leftArmPivot.rotation.x = -stride * 0.85;
    this.torsoPivot.rotation.x = 0.16 * movingFactor;
    this.bodyRoot.position.y = Math.abs(Math.sin(this.runPhase)) * 0.12 * movingFactor;

    // Headband tails whip behind
    this.headbandTailL.rotation.x = -0.28 + Math.sin(elapsed * 16 + this.weavePhase) * 0.16;
    this.headbandTailR.rotation.x = -0.18 + Math.cos(elapsed * 17 + this.weavePhase) * 0.16;

    // Katana Strike & White Air-Slash Trail
    if (this.slashCooldown > 0) {
      this.slashCooldown = Math.max(0, this.slashCooldown - dt);
    }

    if (this.slashAnim <= 0 && dist <= slashTriggerDist && this.slashCooldown <= 0) {
      this.slashAnim = DeathNinjaRig.SLASH_DURATION;
      this.slashCooldown = Math.max(0.56, 0.88 - this.stage * 0.08);
      this.slashHitChecked = false;
      this.slashGroup.visible = true;
      result.slashStarted = true;
    }

    if (this.slashAnim > 0) {
      this.slashAnim = Math.max(0, this.slashAnim - dt);
      const progress = 1 - this.slashAnim / DeathNinjaRig.SLASH_DURATION;

      if (progress < 0.25) {
        const p = progress / 0.25;
        this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(-0.4, -2.15, p);
        this.rightArmPivot.rotation.z = THREE.MathUtils.lerp(0, -0.35, p);
        this.torsoPivot.rotation.y = THREE.MathUtils.lerp(0, -0.45, p);
        this.slashMat.opacity = 0;
        this.slashInnerMat.opacity = 0;
      } else {
        const s = (progress - 0.25) / 0.75;
        this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(-2.15, 0.95, Math.min(1, s * 1.45));
        this.rightArmPivot.rotation.z = THREE.MathUtils.lerp(-0.35, 0.45, Math.min(1, s * 1.35));
        this.torsoPivot.rotation.y = THREE.MathUtils.lerp(-0.45, 0.55, Math.min(1, s * 1.4));

        const fade = Math.sin(Math.min(1, s) * Math.PI);
        this.slashMat.opacity = fade * 0.95;
        this.slashInnerMat.opacity = fade;
        this.slashGroup.rotation.z = THREE.MathUtils.lerp(-1.15, 0.65, s);
        const arcScale = 0.85 + s * 0.38;
        this.slashGroup.scale.set(arcScale, arcScale, 1);

        if (!this.slashHitChecked && s >= 0.22) {
          this.slashHitChecked = true;
          const postDist = Math.hypot(
            targetX - this.group.position.x,
            targetZ - this.group.position.z,
          );
          if (postDist <= slashHitDist && Math.abs(targetY - this.group.position.y) <= 2.6) {
            result.playerHit = true;
            result.damageDealt = this.getDamageForStage();
          }
        }
      }

      if (this.slashAnim === 0) {
        this.slashGroup.visible = false;
        this.slashMat.opacity = 0;
        this.slashInnerMat.opacity = 0;
        this.torsoPivot.rotation.y = 0;
        this.rightArmPivot.rotation.z = 0;
      }
    } else {
      this.rightArmPivot.rotation.x = -0.38 + stride * 0.35;
      this.rightArmPivot.rotation.z = 0;
      this.torsoPivot.rotation.y = 0;
    }

    return result;
  }

  private chooseClearerDetourSide(
    px: number,
    pz: number,
    dirX: number,
    dirZ: number,
    radius: number,
    obstacles: NinjaObstacleBox[],
  ): -1 | 1 {
    // Left tangent = (dirZ, -dirX), Right tangent = (-dirZ, dirX)
    const probeDist = 2.0;
    const leftClear = this.countObstacleHitsAt(px + dirZ * probeDist, pz - dirX * probeDist, radius, obstacles);
    const rightClear = this.countObstacleHitsAt(px - dirZ * probeDist, pz + dirX * probeDist, radius, obstacles);
    if (leftClear !== rightClear) {
      return leftClear < rightClear ? -1 : 1;
    }
    return this.flankSign;
  }

  private countObstacleHitsAt(
    x: number,
    z: number,
    radius: number,
    obstacles: NinjaObstacleBox[],
  ): number {
    let hits = 0;
    const rSq = radius * radius;
    for (let i = 0; i < obstacles.length; i++) {
      const box = obstacles[i];
      const cx = Math.max(box.minX, Math.min(x, box.maxX));
      const cz = Math.max(box.minZ, Math.min(z, box.maxZ));
      const dx = x - cx;
      const dz = z - cz;
      if (dx * dx + dz * dz < rSq) hits++;
    }
    return hits;
  }

  private resolveBoxPush(radius: number, obstacles: NinjaObstacleBox[]): void {
    for (let i = 0; i < obstacles.length; i++) {
      const box = obstacles[i];
      const closestX = Math.max(box.minX, Math.min(this.group.position.x, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(this.group.position.z, box.maxZ));
      const dx = this.group.position.x - closestX;
      const dz = this.group.position.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          this.group.position.x += (dx / dist) * overlap;
          this.group.position.z += (dz / dist) * overlap;
        } else {
          const leftPen = Math.abs(this.group.position.x - box.minX);
          const rightPen = Math.abs(box.maxX - this.group.position.x);
          const topPen = Math.abs(this.group.position.z - box.minZ);
          const bottomPen = Math.abs(box.maxZ - this.group.position.z);
          const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
          if (minPen === leftPen) this.group.position.x = box.minX - radius;
          else if (minPen === rightPen) this.group.position.x = box.maxX + radius;
          else if (minPen === topPen) this.group.position.z = box.minZ - radius;
          else this.group.position.z = box.maxZ + radius;
        }
      }
    }
  }

  public dispose(): void {
    this.group.parent?.remove(this.group);
    this.shardGroup.parent?.remove(this.shardGroup);
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
  }
}
