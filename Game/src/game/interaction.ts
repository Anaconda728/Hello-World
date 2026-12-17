import type { Vec3, CollisionWorld } from "../world/collision";

/**
 * The single interaction contract (GDD §6): doors, vendors, terminals, NPCs
 * and pickups all look the same to the player and the prompt UI.
 */
export interface Interactable {
  id: string;
  /** Point the player looks at / must be near (world, metres). */
  pos: Vec3;
  range?: number;
  /** Prompt text; null means "not interactable right now" (no prompt shown). */
  prompt(): string | null;
  /** Seconds the key must be held (hacks, forcing a shutter). 0 = tap. */
  hold?(): number;
  interact(): void;
}

export interface Viewer {
  chest: Vec3;
  /** Camera forward vector (normalised). */
  forward: Vec3;
}

export class InteractionSystem {
  private items: Interactable[] = [];
  focus: Interactable | null = null;
  focusPrompt: string | null = null;
  holdProgress = 0;

  constructor(private collision: CollisionWorld) {}

  add(...i: Interactable[]): void {
    this.items.push(...i);
  }

  get(id: string): Interactable | undefined {
    return this.items.find((i) => i.id === id);
  }

  /** Pick the best interactable in front of the viewer. */
  scan(v: Viewer): void {
    let best: Interactable | null = null;
    let bestScore = -Infinity;
    let bestPrompt: string | null = null;
    for (const it of this.items) {
      const range = it.range ?? 2.2;
      const d: Vec3 = [it.pos[0] - v.chest[0], it.pos[1] - v.chest[1], it.pos[2] - v.chest[2]];
      const dist = Math.hypot(...d);
      if (dist > range) continue;
      // Compare horizontal directions so looking slightly up/down still works.
      const hd = Math.hypot(d[0], d[1]) || 1;
      const hf = Math.hypot(v.forward[0], v.forward[1]) || 1;
      const dot = (d[0] * v.forward[0] + d[1] * v.forward[1]) / (hd * hf);
      if (dot < 0.45 && dist > 0.9) continue;
      const prompt = it.prompt();
      if (!prompt) continue;
      // Aim just short of the anchor: doors and keypads sit inside their own collider.
      const k = Math.max(0, (dist - 0.2) / dist);
      const near: Vec3 = [v.chest[0] + d[0] * k, v.chest[1] + d[1] * k, v.chest[2] + d[2] * k];
      if (!this.collision.lineOfSight(v.chest, near)) continue;
      const score = dot * 2 - dist / range;
      if (score > bestScore) {
        bestScore = score;
        best = it;
        bestPrompt = prompt;
      }
    }
    if (best !== this.focus) this.holdProgress = 0;
    this.focus = best;
    this.focusPrompt = bestPrompt;
  }

  /**
   * Advance hold/tap logic. `pressed` = key went down this frame,
   * `held` = key is down. Returns the interactable that fired, if any.
   */
  update(dt: number, pressed: boolean, held: boolean): Interactable | null {
    const f = this.focus;
    if (!f) return null;
    const hold = f.hold?.() ?? 0;
    if (hold <= 0) {
      if (pressed) {
        f.interact();
        return f;
      }
      return null;
    }
    if (held) {
      this.holdProgress = Math.min(1, this.holdProgress + dt / hold);
      if (this.holdProgress >= 1) {
        this.holdProgress = 0;
        f.interact();
        return f;
      }
    } else {
      this.holdProgress = Math.max(0, this.holdProgress - dt * 2);
    }
    return null;
  }
}
