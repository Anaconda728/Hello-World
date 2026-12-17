import { describe, expect, it } from "vitest";
import { CollisionWorld, transformBox, type CharacterShape } from "../src/world/collision";

const shape: CharacterShape = { radius: 0.3, height: 1.75, stepHeight: 0.35 };

function world() {
  const w = new CollisionWorld();
  w.add([-50, -50, -1], [50, 50, 0]); // floor, top at 0
  return w;
}

describe("transformBox", () => {
  it("rotates a wall 90/180/270 degrees about its pivot", () => {
    const min: [number, number, number] = [0, 0, 0];
    const max: [number, number, number] = [4, 0.3, 3.5];
    expect(transformBox(min, max, [0, 0, 0], 90)).toEqual([[-0.3, 0, 0], [0, 4, 3.5]]);
    expect(transformBox(min, max, [4, 0, 0], 180)).toEqual([[0, -0.3, 0], [4, 0, 3.5]]);
    expect(transformBox(min, max, [0, 4, 1], -90)).toEqual([[0, 0, 1], [0.3, 4, 4.5]]);
  });
});

describe("CollisionWorld.moveCharacter", () => {
  it("lands on the floor and stays grounded", () => {
    const w = world();
    const r = w.moveCharacter([0, 0, 1], [0, 0, -2], shape, false);
    expect(r.pos[2]).toBeCloseTo(0, 3);
    expect(r.grounded).toBe(true);
  });

  it("stops at a wall and slides along it", () => {
    const w = world();
    w.add([2, -10, 0], [2.3, 10, 3.5]);
    const r = w.moveCharacter([0, 0, 0], [5, 1, 0], shape, true);
    expect(r.pos[0]).toBeCloseTo(2 - 0.3, 3);
    expect(r.pos[1]).toBeCloseTo(1, 3);
    expect(r.blocked).toBe(true);
  });

  it("does not tunnel through a thin interior wall at sprint speed", () => {
    const w = world();
    w.add([1, -10, 0], [1.15, 10, 2.6]);
    const r = w.moveCharacter([0, 0, 0], [3, 0, 0], shape, true);
    expect(r.pos[0]).toBeLessThan(1);
  });

  it("steps up a 15 cm curb but not a 1 m crate", () => {
    const w = world();
    w.add([1, -10, 0], [10, 10, 0.15]);
    const up = w.moveCharacter([0, 0, 0], [2, 0, 0], shape, true);
    expect(up.pos[0]).toBeCloseTo(2, 3);
    expect(up.pos[2]).toBeCloseTo(0.15, 3);

    const w2 = world();
    w2.add([1, -10, 0], [2, 10, 1]);
    const blocked = w2.moveCharacter([0, 0, 0], [2, 0, 0], shape, true);
    expect(blocked.pos[0]).toBeLessThan(1);
  });

  it("walks through a doorway gap but not a disabled-then-enabled door", () => {
    const w = world();
    // wall at x=2 with a 1.2 m gap from y=-0.6..0.6
    w.add([2, -10, 0], [2.3, -0.6, 3]);
    w.add([2, 0.6, 0], [2.3, 10, 3]);
    const door = w.add([2, -0.6, 0], [2.3, 0.6, 2.4], { id: "door" });
    expect(w.moveCharacter([0, 0, 0], [4, 0, 0], shape, true).pos[0]).toBeLessThan(2);
    door.enabled = false;
    expect(w.moveCharacter([0, 0, 0], [4, 0, 0], shape, true).pos[0]).toBeCloseTo(4, 3);
  });
});

describe("CollisionWorld.raycast / lineOfSight", () => {
  it("finds the nearest box and respects see-through boxes", () => {
    const w = new CollisionWorld();
    w.add([5, -1, -1], [6, 1, 1]);
    w.add([2, -1, -1], [2.1, 1, 1], { blocksSight: false }); // glass
    expect(w.raycast([0, 0, 0], [1, 0, 0], 100)!.dist).toBeCloseTo(2, 5);
    expect(w.raycast([0, 0, 0], [1, 0, 0], 100, { sightOnly: true })!.dist).toBeCloseTo(5, 5);
    expect(w.lineOfSight([0, 0, 0], [4, 0, 0])).toBe(true);
    expect(w.lineOfSight([0, 0, 0], [8, 0, 0])).toBe(false);
  });
});
