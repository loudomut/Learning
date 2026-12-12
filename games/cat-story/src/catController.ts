import * as THREE from 'three';
import type { CatAudioEngine } from './audio';
import type { AABBCollider, HidingZone, TunnelSystem } from './types';

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _move = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

export class CatController {
  public readonly position = new THREE.Vector3(1.5, 0, -1.4);
  public readonly velocity = new THREE.Vector3();
  public yaw = Math.PI * 0.85;
  public pitch = -0.06;

  public isGrounded = true;
  public isCrouching = false;
  public isSprinting = false;
  public isSleeping = false;
  public isUnderground = false;
  public isOutside = false;
  public currentHeight = 0.48;
  public eyeHeight = 0.36;

  private readonly radius = 0.2;
  private readonly standHeight = 0.48;
  private readonly standEye = 0.36;
  private readonly crouchHeight = 0.24;
  private readonly crouchEye = 0.16;

  private readonly walkSpeed = 3.6;
  private readonly sprintSpeed = 6.2;
  private readonly crouchSpeed = 2.15;
  private readonly jumpSpeed = 6.35;
  private readonly gravity = 16.2;

  private bobPhase = 0;
  private stepTimer = 0;
  private currentSurface: 'wood' | 'tile' = 'wood';
  private swatKick = 0;

  public sensitivity = 0.0022;
  public outsideBounds = { minX: -14.1, maxX: 14.1, minZ: -14.1, maxZ: 14.1 };
  private keys: Record<string, boolean> = {};

  constructor(private readonly camera: THREE.PerspectiveCamera, private readonly audio: CatAudioEngine) {
    this.syncCamera(0.016, 0);
  }

  public setOutsideBounds(minX: number, maxX: number, minZ: number, maxZ: number): void {
    this.outsideBounds.minX = minX;
    this.outsideBounds.maxX = maxX;
    this.outsideBounds.minZ = minZ;
    this.outsideBounds.maxZ = maxZ;
  }

  public triggerSwatFeedback(): void {
    this.swatKick = 0.045;
  }

  public handleKeyDown(code: string): void {
    this.keys[code] = true;
  }

  public handleKeyUp(code: string): void {
    this.keys[code] = false;
  }

  public clearKeys(): void {
    this.keys = {};
  }

  public handleMouseMove(dx: number, dy: number): void {
    this.yaw -= dx * this.sensitivity;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * this.sensitivity, -1.38, 1.38);
  }

  public resetPose(): void {
    this.position.set(1.5, 0, -1.4);
    this.velocity.set(0, 0, 0);
    this.yaw = Math.PI * 0.85;
    this.pitch = -0.06;
    this.isGrounded = true;
    this.isCrouching = false;
    this.isSleeping = false;
    this.isUnderground = false;
    this.isOutside = false;
    this.currentHeight = this.standHeight;
    this.eyeHeight = this.standEye;
    this.setOutsideBounds(-14.1, 14.1, -14.1, 14.1);
    this.clearKeys();
  }

  public teleportTo(
    pos: THREE.Vector3,
    facingYaw?: number,
    mode?: { underground?: boolean; outside?: boolean },
    facingPitch?: number,
  ): void {
    this.position.copy(pos);
    this.velocity.set(0, 0, 0);
    if (facingYaw !== undefined) {
      this.yaw = facingYaw;
      this.pitch = facingPitch !== undefined ? facingPitch : -0.04;
    } else if (facingPitch !== undefined) {
      this.pitch = facingPitch;
    }
    this.isSleeping = false;
    this.isCrouching = false;
    this.isUnderground = Boolean(mode?.underground);
    this.isOutside = Boolean(mode?.outside);
    this.currentHeight = this.standHeight;
    this.eyeHeight = this.isUnderground ? 0.26 : this.standEye;
    this.isGrounded = true;
    this.syncCamera(0.016, 0);
  }

  public refreshCamera(): void {
    this.syncCamera(0.016, 0);
  }

  private canStandUp(colliders: AABBCollider[]): boolean {
    if (this.isUnderground) return false;
    const r = this.radius * 0.85;
    const minX = this.position.x - r;
    const maxX = this.position.x + r;
    const minZ = this.position.z - r;
    const maxZ = this.position.z + r;
    const headTop = this.position.y + this.standHeight;

    for (const c of colliders) {
      if (c.disabled) continue;
      if (maxX > c.minX && minX < c.maxX && maxZ > c.minZ && minZ < c.maxZ) {
        if (c.minY > this.position.y + 0.15 && c.minY < headTop) {
          return false;
        }
      }
    }
    return true;
  }

  public getHidingZone(zones: HidingZone[]): HidingZone | null {
    if (this.isUnderground || this.isOutside) return null;
    const p = this.position;
    for (const z of zones) {
      if (p.x >= z.minX && p.x <= z.maxX && p.z >= z.minZ && p.z <= z.maxZ && p.y >= z.minY && p.y <= z.maxY) {
        return z;
      }
    }
    return null;
  }

  public update(
    dt: number,
    colliders: AABBCollider[],
    tunnel: TunnelSystem,
    energy: number,
    speedMultiplier: number,
    isDiggingShaft: boolean,
    isDiggingUnderground: boolean,
    onSprintDrain: (amount: number) => void,
    groundHeightFn?: (x: number, z: number) => number,
  ): void {
    if (this.swatKick > 0) {
      this.swatKick = THREE.MathUtils.damp(this.swatKick, 0, 18, dt);
    }

    if (isDiggingShaft) {
      this.velocity.set(0, 0, 0);
      const targetY = Math.max(-1.45, 0.08 - tunnel.shaftDepth);
      this.position.y = THREE.MathUtils.damp(this.position.y, targetY, 8, dt);
      this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, 0.25, 10, dt);
      const shake = Math.sin(performance.now() * 0.032) * 0.015;
      this.syncCamera(dt, shake);
      return;
    }

    if (this.isSleeping) {
      this.velocity.set(0, 0, 0);
      this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, 0.14, 8, dt);
      this.syncCamera(dt, 0);
      return;
    }

    const forwardInput =
      (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
      (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
    const strafeInput =
      (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) -
      (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);

    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    _move.set(0, 0, 0).addScaledVector(_forward, forwardInput).addScaledVector(_right, strafeInput);

    const isMoving = _move.lengthSq() > 0.001;
    if (isMoving) {
      _move.normalize();
    }

    // UNDERGROUND TUNNEL MOVEMENT MODE
    if (this.isUnderground) {
      this.isCrouching = false;
      this.isSprinting = false;
      this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, 0.26, 12, dt);
      this.position.y = -1.55;
      this.isGrounded = true;

      const tunnelSpeed = (isDiggingUnderground ? 2.85 : 3.25) * speedMultiplier;
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, _move.x * tunnelSpeed, 16, dt);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, _move.z * tunnelSpeed, 16, dt);

      const nextX = this.position.x + this.velocity.x * dt;
      if (tunnel.isWalkableUnderground(nextX, this.position.z)) {
        this.position.x = nextX;
      } else {
        this.velocity.x = 0;
      }

      const nextZ = this.position.z + this.velocity.z * dt;
      if (tunnel.isWalkableUnderground(this.position.x, nextZ)) {
        this.position.z = nextZ;
      } else {
        this.velocity.z = 0;
      }

      const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      if (horizSpeed > 0.35) {
        this.bobPhase += dt * 10.5;
        this.stepTimer -= dt;
        if (this.stepTimer <= 0) {
          this.audio.playPawStep(false, 'wood');
          this.stepTimer = 0.32;
        }
      } else {
        this.bobPhase = THREE.MathUtils.damp(this.bobPhase, 0, 6, dt);
      }

      const digShake = isDiggingUnderground ? Math.sin(performance.now() * 0.036) * 0.012 : 0;
      this.syncCamera(dt, digShake);
      return;
    }

    // ABOVE-GROUND (INDOORS OR OUTSIDE YARD) MOVEMENT MODE
    const wantCrouch = !!(this.keys['KeyC'] || this.keys['ControlLeft'] || this.keys['ControlRight']);
    if (wantCrouch) {
      this.isCrouching = true;
    } else if (this.isCrouching && this.canStandUp(colliders)) {
      this.isCrouching = false;
    }

    const targetHeight = this.isCrouching ? this.crouchHeight : this.standHeight;
    const targetEye = this.isCrouching ? this.crouchEye : this.standEye;
    this.currentHeight = THREE.MathUtils.damp(this.currentHeight, targetHeight, 14, dt);
    this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, targetEye, 14, dt);

    const wantSprint =
      !!(this.keys['ShiftLeft'] || this.keys['ShiftRight']) && !this.isCrouching && energy > 6 && isMoving;
    this.isSprinting = wantSprint;
    if (wantSprint) {
      onSprintDrain(dt * 4.2);
    }

    const baseSpeed = this.isCrouching
      ? this.crouchSpeed
      : wantSprint
        ? this.sprintSpeed
        : this.walkSpeed;
    const maxSpeed = baseSpeed * speedMultiplier;

    const accel = this.isGrounded ? 18 : 7;
    this.velocity.x = THREE.MathUtils.damp(this.velocity.x, _move.x * maxSpeed, accel, dt);
    this.velocity.z = THREE.MathUtils.damp(this.velocity.z, _move.z * maxSpeed, accel, dt);

    if (this.keys['Space'] && this.isGrounded) {
      this.velocity.y = this.jumpSpeed;
      this.isGrounded = false;
      this.audio.playJump();
    }

    this.velocity.y -= this.gravity * dt;

    const prevX = this.position.x;
    this.position.x += this.velocity.x * dt;
    this.resolveHorizontal(colliders, 'x', prevX);

    const prevZ = this.position.z;
    this.position.z += this.velocity.z * dt;
    this.resolveHorizontal(colliders, 'z', prevZ);

    if (this.isOutside) {
      this.position.x = THREE.MathUtils.clamp(
        this.position.x,
        this.outsideBounds.minX,
        this.outsideBounds.maxX,
      );
      this.position.z = THREE.MathUtils.clamp(
        this.position.z,
        this.outsideBounds.minZ,
        this.outsideBounds.maxZ,
      );
    } else {
      // Hard apartment safety bounds while indoors
      this.position.x = THREE.MathUtils.clamp(this.position.x, -6.22, 6.22);
      this.position.z = THREE.MathUtils.clamp(this.position.z, -4.98, 4.98);
    }

    const prevGrounded = this.isGrounded;
    this.position.y += this.velocity.y * dt;
    const baseFloorY = groundHeightFn ? groundHeightFn(this.position.x, this.position.z) : 0;
    this.resolveVertical(colliders, baseFloorY, prevGrounded);

    if (!prevGrounded && this.isGrounded && this.velocity.y <= 0) {
      this.audio.playLand();
    }

    const targetFov = wantSprint ? 80 : this.isCrouching ? 70 : 74;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, dt);
      this.camera.updateProjectionMatrix();
    }

    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (this.isGrounded && horizSpeed > 0.45) {
      const freq = wantSprint ? 15.5 : this.isCrouching ? 8.5 : 11.2;
      this.bobPhase += dt * freq;
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.audio.playPawStep(wantSprint, this.currentSurface);
        this.stepTimer = wantSprint ? 0.21 : this.isCrouching ? 0.36 : 0.29;
      }
    } else {
      this.bobPhase = THREE.MathUtils.damp(this.bobPhase, 0, 6, dt);
      this.stepTimer = 0.05;
    }

    this.syncCamera(dt, 0);
  }

  private resolveHorizontal(colliders: AABBCollider[], axis: 'x' | 'z', prevPos: number): void {
    const r = this.radius;
    const minY = this.position.y + 0.08;
    const maxY = this.position.y + this.currentHeight;

    for (const c of colliders) {
      if (c.disabled) continue;
      if (maxY <= c.minY + 0.01 || minY >= c.maxY - 0.02) {
        continue;
      }

      if (
        this.position.x + r > c.minX &&
        this.position.x - r < c.maxX &&
        this.position.z + r > c.minZ &&
        this.position.z - r < c.maxZ
      ) {
        if (axis === 'x') {
          if (prevPos + r <= c.minX + 0.02) {
            this.position.x = c.minX - r;
            if (this.velocity.x > 0) this.velocity.x = 0;
          } else if (prevPos - r >= c.maxX - 0.02) {
            this.position.x = c.maxX + r;
            if (this.velocity.x < 0) this.velocity.x = 0;
          } else {
            const pushLeft = this.position.x + r - c.minX;
            const pushRight = c.maxX - (this.position.x - r);
            if (pushLeft < pushRight) {
              this.position.x = c.minX - r;
              if (this.velocity.x > 0) this.velocity.x = 0;
            } else {
              this.position.x = c.maxX + r;
              if (this.velocity.x < 0) this.velocity.x = 0;
            }
          }
        } else {
          if (prevPos + r <= c.minZ + 0.02) {
            this.position.z = c.minZ - r;
            if (this.velocity.z > 0) this.velocity.z = 0;
          } else if (prevPos - r >= c.maxZ - 0.02) {
            this.position.z = c.maxZ + r;
            if (this.velocity.z < 0) this.velocity.z = 0;
          } else {
            const pushBack = this.position.z + r - c.minZ;
            const pushFront = c.maxZ - (this.position.z - r);
            if (pushBack < pushFront) {
              this.position.z = c.minZ - r;
              if (this.velocity.z > 0) this.velocity.z = 0;
            } else {
              this.position.z = c.maxZ + r;
              if (this.velocity.z < 0) this.velocity.z = 0;
            }
          }
        }
      }
    }
  }

  private resolveVertical(colliders: AABBCollider[], baseFloorY = 0, wasGrounded = false): void {
    const r = this.radius * 0.86;
    let floorY = baseFloorY;
    let floorSurface: 'wood' | 'tile' = this.position.z > 0.3 ? 'tile' : 'wood';

    for (const c of colliders) {
      if (c.disabled) continue;
      if (
        this.position.x + r > c.minX &&
        this.position.x - r < c.maxX &&
        this.position.z + r > c.minZ &&
        this.position.z - r < c.maxZ
      ) {
        if (this.velocity.y <= 0 && this.position.y >= c.maxY - 0.16 && c.maxY > floorY) {
          floorY = c.maxY;
          if (c.surface) floorSurface = c.surface;
        }
        if (this.velocity.y > 0 && this.position.y + this.currentHeight > c.minY && this.position.y < c.minY) {
          this.position.y = c.minY - this.currentHeight;
          this.velocity.y = 0;
        }
      }
    }

    const slopeSnap = wasGrounded ? 0.24 : 0.015;
    if (this.position.y <= floorY + slopeSnap && this.velocity.y <= 0) {
      this.position.y = floorY;
      this.velocity.y = 0;
      this.isGrounded = true;
      this.currentSurface = floorSurface;
    } else {
      this.isGrounded = false;
    }
  }

  private syncCamera(_dt: number, digShake: number): void {
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    const bobOffset = this.isGrounded && horizSpeed > 0.4 ? Math.sin(this.bobPhase * 2) * 0.016 : 0;
    const swayOffset = this.isGrounded && horizSpeed > 0.4 ? Math.cos(this.bobPhase) * 0.011 : 0;

    this.camera.position.set(
      this.position.x + Math.cos(this.yaw) * swayOffset + digShake,
      this.position.y + this.eyeHeight + bobOffset + Math.abs(digShake) * 0.5,
      this.position.z - Math.sin(this.yaw) * swayOffset,
    );

    _euler.set(this.pitch - this.swatKick, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(_euler);
  }
}
