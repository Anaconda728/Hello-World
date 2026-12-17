import { describe, expect, it } from "vitest";
import { Campaign, MAX_HEAT, STARTING_MONEY, standingFromReputation } from "../src/game/campaign";

describe("Campaign", () => {
  it("starts with the GDD's small reserve of money", () => {
    expect(new Campaign().money).toBe(STARTING_MONEY);
  });

  it("refuses spending more than you have", () => {
    const c = new Campaign();
    expect(c.trySpend(STARTING_MONEY + 1)).toBe(false);
    expect(c.money).toBe(STARTING_MONEY);
    expect(c.trySpend(150)).toBe(true);
    expect(c.money).toBe(STARTING_MONEY - 150);
  });

  it("clamps reputation and maps standings at the thresholds", () => {
    const c = new Campaign();
    c.addReputation("Faction.X", 500);
    expect(c.reputation("Faction.X")).toBe(100);
    expect(standingFromReputation(-50)).toBe("Hostile");
    expect(standingFromReputation(-49)).toBe("Wary");
    expect(standingFromReputation(-15)).toBe("Wary");
    expect(standingFromReputation(-14)).toBe("Neutral");
    expect(standingFromReputation(14)).toBe("Neutral");
    expect(standingFromReputation(15)).toBe("Friendly");
    expect(standingFromReputation(50)).toBe("Trusted");
  });

  it("clamps heat to 0..MAX_HEAT", () => {
    const c = new Campaign();
    c.addHeat(99);
    expect(c.heat).toBe(MAX_HEAT);
    c.addHeat(-99);
    expect(c.heat).toBe(0);
  });

  it("applies a consequence bundle and emits events", () => {
    const c = new Campaign();
    const seen: string[] = [];
    c.on("reputation", (f, v) => seen.push(`${f}=${v}`));
    c.on("flag", (f, s) => seen.push(`${f}:${s}`));
    c.setFlag("Flag.Old");
    c.apply({ money: -1000, reputation: { "Faction.A": 10 }, flagsToAdd: ["Flag.New"], flagsToRemove: ["Flag.Old"], heat: 2 });
    expect(c.money).toBe(STARTING_MONEY - 1000);
    expect(c.hasFlag("Flag.New")).toBe(true);
    expect(c.hasFlag("Flag.Old")).toBe(false);
    expect(c.heat).toBe(2);
    expect(seen).toEqual(["Flag.Old:true", "Faction.A=10", "Flag.Old:false", "Flag.New:true"]);
  });

  it("round-trips through serialize/load", () => {
    const a = new Campaign();
    a.apply({ money: 5, reputation: { "Faction.A": -20 }, flagsToAdd: ["Flag.Z", "Flag.A"], heat: 1 });
    const b = new Campaign();
    b.load(JSON.parse(JSON.stringify(a.serialize())));
    expect(b.serialize()).toEqual(a.serialize());
    expect(b.standing("Faction.A")).toBe("Wary");
  });
});
