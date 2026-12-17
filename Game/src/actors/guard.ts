import * as THREE from "three";
import type { CollisionWorld, Vec3 } from "../world/collision";
import { Npc } from "./npc";

export type GuardState = "patrol" | "suspicious" | "investigate" | "caught";

export interface GuardTarget {
  chest: Vec3;
  crouching: boolean;
  sprinting: boolean;
}

/** Perception tuning — "simple alert state and search behaviour" (GDD §6). */
export const SIGHT = {
  range: 8,
  alertRange: 11,
  halfAngle: THREE.MathUtils.degToRad(50),
  fillPerSecond: 0.75,
  decayPerSecond: 0.35,
  crouchRange: 0.65,
  crouchFill: 0.5,
  sprintFill: 1.4,
  walkSpeed: 1.3,
  investigateSpeed: 2.4,
  pause: 1.6,
  investigateTime: 8,
};

/**
 * Lockup security guard: patrols a loop, sees with a cone + line of sight,
 * builds suspicion, and catches the player when it fills. An alarm sends
 * him to investigate with sharper senses for a while.
 */
export class Guard extends Npc {
  state: GuardState = "patrol";
  suspicion = 0;
  /** When true the guard ignores the player (the attendant vouched for them). */
  authorized = false;
  onCaught?: () => void;
  private wp = 0;
  private pauseLeft = 0;
  private investigateLeft = 0;
  private investigateAt: Vec3 | null = null;
  private lookPhase = 0;
  readonly cone: THREE.Mesh;
  private coneMat: THREE.MeshBasicMaterial;

  constructor(pos: Vec3, private route: Vec3[], private collision: CollisionWorld) {
    super("Guard", { jacket: 0x1f2b3d, trousers: 0x161a22, skin: 0xb88a6a, hair: 0x222222, accent: 0xff4040, build: 1.1 }, pos, 0);
    this.attention = 0;
    this.coneMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
    const geo = new THREE.CircleGeometry(SIGHT.range, 24, -SIGHT.halfAngle, SIGHT.halfAngle * 2);
    this.cone = new THREE.Mesh(geo, this.coneMat);
    this.cone.position.z = 0.03;
    this.figure.root.add(this.cone);
  }

  reset(): void {
    this.state = "patrol";
    this.suspicion = 0;
    this.wp = 0;
    this.pauseLeft = 0;
    this.investigateAt = null;
    this.pos = [...this.route[0]];
    this.sync();
  }

  alarm(at: Vec3): void {
    if (this.state === "caught") return;
    this.state = "investigate";
    this.investigateAt = [...at];
    this.investigateLeft = SIGHT.investigateTime;
  }

  /** Can the guard see the target right now? Returns 0 (no) or a 0..1 closeness factor. */
  sees(t: GuardTarget): number {
    const eye: Vec3 = [this.pos[0], this.pos[1], this.pos[2] + 1.6];
    const dx = t.chest[0] - eye[0], dy = t.chest[1] - eye[1];
    const dist = Math.hypot(dx, dy);
    let range = this.state === "investigate" ? SIGHT.alertRange : SIGHT.range;
    if (t.crouching) range *= SIGHT.crouchRange;
    if (dist > range) return 0;
    let ang = Math.atan2(dy, dx) - this.yaw;
    ang = Math.atan2(Math.sin(ang), Math.cos(ang));
    if (Math.abs(ang) > SIGHT.halfAngle && dist > 1.2) return 0;
    if (!this.collision.lineOfSight(eye, t.chest)) return 0;
    return 1 - dist / range;
  }

  tick(dt: number, t: GuardTarget): void {
    if (this.state === "caught") {
      this.figure.animate(dt, 0, false);
      return;
    }
    const seen = this.authorized ? 0 : this.sees(t);
    if (seen > 0) {
      let rate = SIGHT.fillPerSecond * (0.6 + seen * 1.4);
      if (t.crouching) rate *= SIGHT.crouchFill;
      if (t.sprinting) rate *= SIGHT.sprintFill;
      if (this.state === "investigate") rate *= 1.8;
      this.suspicion = Math.min(1, this.suspicion + rate * dt);
      if (this.state === "patrol") this.state = "suspicious";
      // Turn toward what he's seeing
      this.turnToward([t.chest[0], t.chest[1], 0], dt, 4);
    } else {
      this.suspicion = Math.max(0, this.suspicion - SIGHT.decayPerSecond * dt);
      if (this.state === "suspicious" && this.suspicion === 0) this.state = "patrol";
    }
    if (this.suspicion >= 1) {
      this.state = "caught";
      this.onCaught?.();
      return;
    }

    let speed = 0;
    if (this.state === "patrol") speed = this.patrol(dt);
    else if (this.state === "investigate") speed = this.investigate(dt);
    this.figure.animate(dt, speed, false);
    this.updateCone();
    this.sync();
  }

  private patrol(dt: number): number {
    if (this.pauseLeft > 0) {
      this.pauseLeft -= dt;
      this.lookPhase += dt;
      this.yaw += Math.sin(this.lookPhase * 2) * dt * 0.9; // look around
      return 0;
    }
    const target = this.route[this.wp];
    if (this.moveToward(target, SIGHT.walkSpeed, dt)) {
      this.wp = (this.wp + 1) % this.route.length;
      this.pauseLeft = SIGHT.pause;
    }
    return SIGHT.walkSpeed;
  }

  private investigate(dt: number): number {
    if (this.investigateAt && !this.moveToward(this.investigateAt, SIGHT.investigateSpeed, dt)) return SIGHT.investigateSpeed;
    this.investigateAt = null;
    this.investigateLeft -= dt;
    this.yaw += dt * 1.2; // sweep the room
    if (this.investigateLeft <= 0) this.state = "patrol";
    return 0;
  }

  /** Returns true on arrival. */
  private moveToward(target: Vec3, speed: number, dt: number): boolean {
    const dx = target[0] - this.pos[0], dy = target[1] - this.pos[1];
    const d = Math.hypot(dx, dy);
    if (d < 0.1) return true;
    this.turnToward(target, dt, 6);
    const step = Math.min(d, speed * dt);
    this.pos[0] += (dx / d) * step;
    this.pos[1] += (dy / d) * step;
    return false;
  }

  private turnToward(target: Vec3, dt: number, rate: number): void {
    const want = Math.atan2(target[1] - this.pos[1], target[0] - this.pos[0]);
    const d = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
    this.yaw += Math.sign(d) * Math.min(Math.abs(d), rate * dt);
  }

  private updateCone(): void {
    const s = this.suspicion;
    const color = this.state === "investigate" ? new THREE.Color(1, 0.45, 0.1) : new THREE.Color(1, 1 - s * 0.8, 1 - s);
    this.coneMat.color.copy(color);
    this.coneMat.opacity = 0.1 + s * 0.25;
    this.cone.scale.setScalar(this.state === "investigate" ? SIGHT.alertRange / SIGHT.range : 1);
  }
}
