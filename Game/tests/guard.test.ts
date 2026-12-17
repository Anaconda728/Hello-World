import { describe, expect, it } from "vitest";
import { Guard } from "../src/actors/guard";
import { CollisionWorld } from "../src/world/collision";

function setup() {
  const w = new CollisionWorld();
  const g = new Guard([0, 0, 0], [[0, 0, 0], [10, 0, 0]], w);
  g.yaw = 0; // facing +X
  return { w, g };
}

describe("Guard perception", () => {
  it("sees a standing player ahead, not one behind", () => {
    const { g } = setup();
    expect(g.sees({ chest: [5, 0, 1.35], crouching: false, sprinting: false })).toBeGreaterThan(0);
    expect(g.sees({ chest: [-5, 0, 1.35], crouching: false, sprinting: false })).toBe(0);
  });

  it("crouching shortens how far he sees", () => {
    const { g } = setup();
    expect(g.sees({ chest: [6, 0, 0.85], crouching: true, sprinting: false })).toBe(0);
    expect(g.sees({ chest: [4, 0, 0.85], crouching: true, sprinting: false })).toBeGreaterThan(0);
  });

  it("walls block sight", () => {
    const { w, g } = setup();
    w.add([2, -5, 0], [2.3, 5, 3]);
    expect(g.sees({ chest: [5, 0, 1.35], crouching: false, sprinting: false })).toBe(0);
  });

  it("catches a player who stays in view, and ignores an authorised one", () => {
    const { g } = setup();
    let caught = false;
    g.onCaught = () => (caught = true);
    const t = { chest: [4, 0, 1.35] as [number, number, number], crouching: false, sprinting: false };
    for (let i = 0; i < 300 && !caught; i++) g.tick(1 / 60, t);
    expect(caught).toBe(true);

    const { g: g2 } = setup();
    g2.authorized = true;
    for (let i = 0; i < 300; i++) g2.tick(1 / 60, t);
    expect(g2.state).not.toBe("caught");
  });
});
