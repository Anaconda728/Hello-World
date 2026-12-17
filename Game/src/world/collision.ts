/**
 * Axis-aligned box collision for a world built from box-shaped kit pieces
 * (every kit asset ships its collision boxes in kit.json). Z is up, metres.
 * Pure TypeScript, no three.js, so it is unit-tested directly.
 */
export type Vec3 = [number, number, number];

export interface Box {
  min: Vec3;
  max: Vec3;
  /** Dynamic boxes (doors, shutters) have an id so they can be toggled. */
  id?: string;
  enabled: boolean;
  /** Blocks line of sight / camera (false for e.g. glass you can see through). */
  blocksSight: boolean;
}

export interface CharacterShape {
  radius: number;
  height: number;
  stepHeight: number;
}

export interface MoveResult {
  pos: Vec3;
  grounded: boolean;
  hitCeiling: boolean;
  blocked: boolean;
}

const EPS = 1e-4;
const MAX_STEP = 0.1; // metres per substep: thinner than any wall (0.15)

/** Rotate an AABB by a multiple of 90 degrees about Z, scale, then translate. */
export function transformBox(min: Vec3, max: Vec3, pos: Vec3, rotDeg: number, scale: Vec3 = [1, 1, 1]): [Vec3, Vec3] {
  const q = ((Math.round(rotDeg / 90) % 4) + 4) % 4;
  const xs = [min[0] * scale[0], max[0] * scale[0]];
  const ys = [min[1] * scale[1], max[1] * scale[1]];
  const lo: Vec3 = [Infinity, Infinity, min[2] * scale[2] + pos[2]];
  const hi: Vec3 = [-Infinity, -Infinity, max[2] * scale[2] + pos[2]];
  for (const x of xs)
    for (const y of ys) {
      const [rx, ry] = q === 0 ? [x, y] : q === 1 ? [-y, x] : q === 2 ? [-x, -y] : [y, -x];
      lo[0] = Math.min(lo[0], rx + pos[0]);
      lo[1] = Math.min(lo[1], ry + pos[1]);
      hi[0] = Math.max(hi[0], rx + pos[0]);
      hi[1] = Math.max(hi[1], ry + pos[1]);
    }
  return [lo, hi];
}

export class CollisionWorld {
  readonly boxes: Box[] = [];

  add(min: Vec3, max: Vec3, opts: { id?: string; blocksSight?: boolean } = {}): Box {
    const box: Box = { min: [...min], max: [...max], id: opts.id, enabled: true, blocksSight: opts.blocksSight ?? true };
    this.boxes.push(box);
    return box;
  }

  setEnabled(id: string, enabled: boolean): void {
    for (const b of this.boxes) if (b.id === id) b.enabled = enabled;
  }

  /** Boxes whose interior overlaps the given AABB (touching does not count). */
  overlapping(min: Vec3, max: Vec3): Box[] {
    const out: Box[] = [];
    for (const b of this.boxes) {
      if (!b.enabled) continue;
      if (
        min[0] < b.max[0] - EPS && max[0] > b.min[0] + EPS &&
        min[1] < b.max[1] - EPS && max[1] > b.min[1] + EPS &&
        min[2] < b.max[2] - EPS && max[2] > b.min[2] + EPS
      )
        out.push(b);
    }
    return out;
  }

  private shapeBounds(p: Vec3, s: CharacterShape): [Vec3, Vec3] {
    return [
      [p[0] - s.radius, p[1] - s.radius, p[2]],
      [p[0] + s.radius, p[1] + s.radius, p[2] + s.height],
    ];
  }

  fits(p: Vec3, s: CharacterShape): boolean {
    const [lo, hi] = this.shapeBounds(p, s);
    return this.overlapping(lo, hi).length === 0;
  }

  /**
   * Move a character (feet position) by `delta`, sliding along walls and
   * stepping up ledges no taller than `stepHeight` when on the ground.
   */
  moveCharacter(start: Vec3, delta: Vec3, s: CharacterShape, wasGrounded: boolean): MoveResult {
    const pos: Vec3 = [...start];
    const res: MoveResult = { pos, grounded: false, hitCeiling: false, blocked: false };
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(delta[0]), Math.abs(delta[1]), Math.abs(delta[2])) / MAX_STEP));
    let grounded = wasGrounded;
    for (let i = 0; i < steps; i++) {
      for (const axis of [0, 1] as const) {
        const d = delta[axis] / steps;
        if (d && !this.moveAxis(pos, axis, d, s, grounded)) res.blocked = true;
      }
      const dz = delta[2] / steps;
      if (dz) {
        const r = this.moveVertical(pos, dz, s);
        if (r === "ground") grounded = true;
        else if (r === "ceiling") res.hitCeiling = true;
        else if (dz < 0) grounded = false;
      }
    }
    // Probe just below the feet so standing still on a surface stays grounded.
    const [lo, hi] = this.shapeBounds(pos, s);
    lo[2] -= 0.05;
    hi[2] = pos[2] + 0.01;
    res.grounded = this.overlapping(lo, hi).length > 0 || (this.groundPlane && pos[2] <= 0);
    return res;
  }

  /** Optional infinite floor at Z = 0 (safety net). */
  groundPlane = false;

  private moveAxis(pos: Vec3, axis: 0 | 1, d: number, s: CharacterShape, grounded: boolean): boolean {
    const old = pos[axis];
    pos[axis] = old + d;
    const [lo, hi] = this.shapeBounds(pos, s);
    const hits = this.overlapping(lo, hi);
    if (!hits.length) return true;

    // Step up: every blocking box's top is within reach and there is room above it.
    if (grounded) {
      const top = Math.max(...hits.map((b) => b.max[2]));
      if (top - pos[2] <= s.stepHeight + EPS) {
        const raised: Vec3 = [...pos];
        raised[2] = top + EPS;
        if (this.fits(raised, s)) {
          pos[2] = raised[2];
          return true;
        }
      }
    }
    // Slide: stop at the nearest face.
    let limit = old + d;
    for (const b of hits) {
      limit = d > 0 ? Math.min(limit, b.min[axis] - s.radius - EPS) : Math.max(limit, b.max[axis] + s.radius + EPS);
    }
    pos[axis] = d > 0 ? Math.max(old, limit) : Math.min(old, limit);
    return false;
  }

  private moveVertical(pos: Vec3, dz: number, s: CharacterShape): "ground" | "ceiling" | null {
    const old = pos[2];
    pos[2] = old + dz;
    if (this.groundPlane && pos[2] < 0) {
      pos[2] = 0;
      return "ground";
    }
    const [lo, hi] = this.shapeBounds(pos, s);
    const hits = this.overlapping(lo, hi);
    if (!hits.length) return null;
    if (dz < 0) {
      pos[2] = Math.max(...hits.map((b) => b.max[2])) + EPS;
      return "ground";
    }
    pos[2] = Math.min(...hits.map((b) => b.min[2])) - s.height - EPS;
    return "ceiling";
  }

  /** Nearest hit distance along a ray (dir need not be normalised), or null. */
  raycast(origin: Vec3, dir: Vec3, maxDist: number, opts: { sightOnly?: boolean } = {}): { dist: number; box: Box } | null {
    const len = Math.hypot(dir[0], dir[1], dir[2]);
    if (len < 1e-9) return null;
    const d = [dir[0] / len, dir[1] / len, dir[2] / len];
    let best: { dist: number; box: Box } | null = null;
    for (const b of this.boxes) {
      if (!b.enabled || (opts.sightOnly && !b.blocksSight)) continue;
      let tmin = 0;
      let tmax = maxDist;
      let hit = true;
      for (let a = 0; a < 3; a++) {
        if (Math.abs(d[a]) < 1e-12) {
          if (origin[a] < b.min[a] || origin[a] > b.max[a]) {
            hit = false;
            break;
          }
        } else {
          let t1 = (b.min[a] - origin[a]) / d[a];
          let t2 = (b.max[a] - origin[a]) / d[a];
          if (t1 > t2) [t1, t2] = [t2, t1];
          tmin = Math.max(tmin, t1);
          tmax = Math.min(tmax, t2);
          if (tmin > tmax) {
            hit = false;
            break;
          }
        }
      }
      if (hit && (!best || tmin < best.dist)) best = { dist: tmin, box: b };
    }
    return best;
  }

  /** True when nothing sight-blocking lies between a and b. */
  lineOfSight(a: Vec3, b: Vec3): boolean {
    const dir: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const dist = Math.hypot(...dir);
    const hit = this.raycast(a, dir, dist, { sightOnly: true });
    return !hit || hit.dist >= dist - 0.05;
  }
}
