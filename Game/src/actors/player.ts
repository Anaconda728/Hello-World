import * as THREE from "three";
import type { Input } from "../core/input";
import type { CharacterShape, CollisionWorld, Vec3 } from "../world/collision";
import { Figure } from "./figure";

/** Movement tuning (m/s). GDD §6: walk, jog, sprint, crouch, jump. */
export const TUNING = {
  walk: 1.8,
  jog: 4.2,
  sprint: 6.8,
  crouch: 2.0,
  accelGround: 14,
  accelAir: 2.5,
  turnRate: 9.5, // rad/s
  gravity: 20,
  jumpVelocity: 5.6,
};

const STAND: CharacterShape = { radius: 0.3, height: 1.75, stepHeight: 0.36 };
const CROUCH: CharacterShape = { radius: 0.3, height: 1.15, stepHeight: 0.36 };

export class Player {
  readonly figure = new Figure({ jacket: 0x45546a, trousers: 0x262a33, skin: 0xc99a7a, hair: 0x15151a, accent: 0x46e0ff });
  pos: Vec3;
  vel: Vec3 = [0, 0, 0];
  yaw: number;
  grounded = true;
  crouching = false;
  sprinting = false;
  /** Set by the director (e.g. while fading out after being caught). */
  frozen = false;
  /** Set while dialogue or a reader panel is open. */
  uiFrozen = false;
  /** Horizontal speed this frame, for animation, footsteps and guard noise. */
  speed = 0;
  onFootstep?: () => void;
  private stepAcc = 0;

  constructor(spawn: Vec3, yaw: number, private collision: CollisionWorld) {
    this.pos = [...spawn];
    this.yaw = yaw;
  }

  get shape(): CharacterShape {
    return this.crouching ? CROUCH : STAND;
  }

  /** Eye / chest height used for interaction and guard sight. */
  get chest(): Vec3 {
    return [this.pos[0], this.pos[1], this.pos[2] + (this.crouching ? 0.85 : 1.35)];
  }

  teleport(pos: Vec3, yaw?: number): void {
    this.pos = [...pos];
    this.vel = [0, 0, 0];
    if (yaw !== undefined) this.yaw = yaw;
  }

  update(dt: number, input: Input, cameraYaw: number): void {
    const frozen = this.frozen || this.uiFrozen;
    const move = frozen ? { x: 0, y: 0 } : input.move();
    const mag = Math.min(1, Math.hypot(move.x, move.y));

    if (!frozen && input.pressed("crouch")) this.setCrouch(!this.crouching);
    this.sprinting = !frozen && input.held("sprint") && mag > 0.1;
    if (this.sprinting && this.crouching) this.setCrouch(false);

    const top = this.crouching ? TUNING.crouch : this.sprinting ? TUNING.sprint : input.held("walk") ? TUNING.walk : TUNING.jog;
    // Camera-relative: forward = where the camera looks, right = 90° clockwise.
    const fx = Math.cos(cameraYaw), fy = Math.sin(cameraYaw);
    const dirX = fx * move.y + fy * move.x;
    const dirY = fy * move.y - fx * move.x;
    // Unit direction times speed; a light stick push still walks (35% of top speed).
    const scale = mag > 1e-3 ? (top * Math.max(mag, 0.35)) / mag : 0;
    const targetVX = dirX * scale;
    const targetVY = dirY * scale;

    const accel = this.grounded ? TUNING.accelGround : TUNING.accelAir;
    const k = Math.min(1, accel * dt);
    this.vel[0] += (targetVX - this.vel[0]) * k;
    this.vel[1] += (targetVY - this.vel[1]) * k;

    if (this.grounded && !frozen && input.pressed("jump") && !this.crouching) {
      this.vel[2] = TUNING.jumpVelocity;
      this.grounded = false;
    }
    this.vel[2] -= TUNING.gravity * dt;

    const res = this.collision.moveCharacter(this.pos, [this.vel[0] * dt, this.vel[1] * dt, this.vel[2] * dt], this.shape, this.grounded);
    // Use the distance actually travelled so running into a wall doesn't animate a sprint.
    const moved = Math.hypot(res.pos[0] - this.pos[0], res.pos[1] - this.pos[1]);
    this.pos = res.pos;
    if (res.grounded && this.vel[2] <= 0) this.vel[2] = 0;
    if (res.hitCeiling && this.vel[2] > 0) this.vel[2] = 0;
    this.grounded = res.grounded;
    if (this.pos[2] < -5) this.teleport([this.pos[0], 1.0, 2]); // safety net
    this.speed = dt > 0 ? moved / dt : 0;

    if (Math.hypot(targetVX, targetVY) > 0.2) {
      const want = Math.atan2(targetVY, targetVX);
      let d = want - this.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += Math.sign(d) * Math.min(Math.abs(d), TUNING.turnRate * dt);
    }

    if (this.grounded && this.speed > 0.5) {
      this.stepAcc += this.speed * dt;
      const stride = this.sprinting ? 1.6 : 1.1;
      if (this.stepAcc > stride) {
        this.stepAcc = 0;
        this.onFootstep?.();
      }
    }

    this.figure.root.position.set(...this.pos);
    this.figure.root.rotation.z = this.yaw;
    this.figure.animate(dt, this.speed, this.crouching);
  }

  private setCrouch(on: boolean): void {
    if (!on && !this.collision.fits(this.pos, STAND)) return; // no standing up under a desk
    this.crouching = on;
  }
}

/**
 * Over-the-shoulder third-person camera. Pulls in when a wall or ceiling is
 * between the player and the camera so interiors stay readable.
 */
export class CameraRig {
  yaw = 0;
  pitch = -0.18;
  distance = 3.4;
  shoulder = 0.45;
  private current = 3.4;

  constructor(readonly camera: THREE.PerspectiveCamera, private collision: CollisionWorld) {}

  get forward(): THREE.Vector3 {
    return new THREE.Vector3(Math.cos(this.pitch) * Math.cos(this.yaw), Math.cos(this.pitch) * Math.sin(this.yaw), Math.sin(this.pitch));
  }

  look(dYaw: number, dPitch: number): void {
    this.yaw += dYaw;
    this.pitch = Math.max(-1.25, Math.min(0.85, this.pitch + dPitch));
  }

  /** Aim the camera at a world point (used by the playtest harness). */
  lookAt(from: Vec3, target: Vec3): void {
    const dx = target[0] - from[0], dy = target[1] - from[1], dz = target[2] - from[2];
    this.yaw = Math.atan2(dy, dx);
    this.pitch = Math.max(-1.25, Math.min(0.85, Math.atan2(dz, Math.hypot(dx, dy))));
  }

  update(dt: number, player: Player): void {
    const head: Vec3 = [player.pos[0], player.pos[1], player.pos[2] + (player.crouching ? 1.1 : 1.55)];
    const right: Vec3 = [Math.sin(this.yaw), -Math.cos(this.yaw), 0];
    // Shoulder offset, shortened if a wall is right next to the player.
    const sh = this.collision.raycast(head, right, this.shoulder + 0.2);
    const shoulder = sh ? Math.max(0, sh.dist - 0.2) : this.shoulder;
    const pivot: Vec3 = [head[0] + right[0] * shoulder, head[1] + right[1] * shoulder, head[2]];
    const f = this.forward;
    const back: Vec3 = [-f.x, -f.y, -f.z];
    const hit = this.collision.raycast(pivot, back, this.distance + 0.3);
    const want = hit ? Math.max(0.4, hit.dist - 0.3) : this.distance;
    // Snap in quickly (never clip), ease out slowly.
    this.current = want < this.current ? want : this.current + (want - this.current) * Math.min(1, dt * 3);
    this.camera.position.set(pivot[0] + back[0] * this.current, pivot[1] + back[1] * this.current, pivot[2] + back[2] * this.current);
    this.camera.lookAt(pivot[0] + f.x * 10, pivot[1] + f.y * 10, pivot[2] + f.z * 10);
  }
}
