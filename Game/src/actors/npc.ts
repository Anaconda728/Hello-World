import * as THREE from "three";
import type { Vec3 } from "../world/collision";
import { Figure, type FigureStyle } from "./figure";

/** A named or ambient NPC: stands, idles, turns to face the player when close. */
export class Npc {
  readonly figure: Figure;
  pos: Vec3;
  yaw: number;
  private baseYaw: number;
  /** Turn toward the player when within this distance (0 = never). */
  attention = 3.5;

  constructor(readonly name: string, style: FigureStyle, pos: Vec3, yaw: number) {
    this.figure = new Figure(style);
    this.pos = [...pos];
    this.yaw = this.baseYaw = yaw;
    this.sync();
  }

  get visible(): boolean {
    return this.figure.root.visible;
  }
  set visible(v: boolean) {
    this.figure.root.visible = v;
  }

  update(dt: number, playerPos: Vec3): void {
    const dx = playerPos[0] - this.pos[0], dy = playerPos[1] - this.pos[1];
    const want = this.attention && Math.hypot(dx, dy) < this.attention ? Math.atan2(dy, dx) : this.baseYaw;
    let d = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
    this.yaw += Math.sign(d) * Math.min(Math.abs(d), dt * 3);
    this.figure.animate(dt, 0, false);
    this.sync();
  }

  protected sync(): void {
    this.figure.root.position.set(...this.pos);
    this.figure.root.rotation.z = this.yaw;
  }
}

export function addTo(scene: THREE.Object3D, ...npcs: Npc[]): void {
  for (const n of npcs) scene.add(n.figure.root);
}
