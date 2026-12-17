import { beforeEach, describe, expect, it, vi } from "vitest";
import { ColdStorage, coldStorageDefinition } from "../src/content/coldStorage";
import { Approach, Faction, Flag } from "../src/content/tags";
import { Campaign, STARTING_MONEY } from "../src/game/campaign";
import { MissionSystem } from "../src/game/missions";

const M = ColdStorage.id;
const O = ColdStorage.obj;

describe("MissionSystem with Cold Storage", () => {
  let campaign: Campaign;
  let missions: MissionSystem;

  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    campaign = new Campaign();
    missions = new MissionSystem(campaign, [coldStorageDefinition]);
  });

  it("needs the player to have met Mori first", () => {
    expect(missions.start(M)).toBe(false);
    campaign.setFlag(Flag.MetContact);
    expect(missions.start(M)).toBe(true);
    expect(missions.start(M)).toBe(false); // already active
  });

  function startAndRecover() {
    campaign.setFlag(Flag.MetContact);
    missions.start(M);
    missions.completeObjective(M, O.reachLockup);
    missions.completeObjective(M, O.recoverCase);
  }

  it("won't resolve while required objectives are open; optional ones don't block", () => {
    startAndRecover();
    expect(missions.resolve(M, ColdStorage.out.delivered)).toBe(false);
    missions.completeObjective(M, O.decideCase);
    expect(missions.resolve(M, ColdStorage.out.delivered)).toBe(true);
    expect(missions.status(M)).toBe("Completed");
    expect(campaign.money).toBe(STARTING_MONEY + 30000);
    expect(campaign.hasFlag(Flag.LeadSyndicate)).toBe(true);
  });

  it("matches the worked example in VERTICAL_SLICE.md (stealth + returned)", () => {
    startAndRecover();
    missions.chooseApproach(M, Approach.Stealth);
    missions.completeObjective(M, O.decideCase);
    missions.resolve(M, ColdStorage.out.returned);
    expect(campaign.money).toBe(25000);
    expect(campaign.reputation(Faction.Neighborhood)).toBe(25);
    expect(campaign.standing(Faction.Neighborhood)).toBe("Friendly");
    expect(campaign.reputation(Faction.StreetSyndicate)).toBe(-15);
    expect(campaign.standing(Faction.StreetSyndicate)).toBe("Wary");
    expect(campaign.hasFlag(Flag.LeadClinic)).toBe(true);
  });

  it("applies approach costs once per approach", () => {
    startAndRecover();
    missions.chooseApproach(M, Approach.Direct);
    missions.chooseApproach(M, Approach.Direct);
    expect(campaign.heat).toBe(2);
    expect(campaign.reputation(Faction.CorpSecurity)).toBe(-10);
    expect(missions.chooseApproach(M, "Approach.Nope")).toBe(false);
  });

  it("selling burns Mori", () => {
    startAndRecover();
    missions.completeObjective(M, O.decideCase);
    missions.resolve(M, ColdStorage.out.sold);
    expect(campaign.hasFlag(Flag.ContactBurned)).toBe(true);
    expect(campaign.standing(Faction.StreetSyndicate)).toBe("Wary");
  });

  it("fails, applies failure consequences, and can be retried", () => {
    startAndRecover();
    expect(missions.fail(M)).toBe(true);
    expect(missions.status(M)).toBe("Failed");
    expect(campaign.heat).toBe(1);
    expect(missions.start(M)).toBe(true);
    expect(missions.state(M)!.completedObjectives).toEqual([]);
  });

  it("rejects unknown objectives and outcomes", () => {
    startAndRecover();
    expect(missions.completeObjective(M, "Objective.Nope")).toBe(false);
    expect(missions.resolve(M, "Outcome.Nope")).toBe(false);
  });

  it("round-trips through serialize/load", () => {
    startAndRecover();
    missions.chooseApproach(M, Approach.Social);
    const copy = new MissionSystem(campaign, [coldStorageDefinition]);
    copy.load(JSON.parse(JSON.stringify(missions.serialize())));
    expect(copy.state(M)).toEqual(missions.state(M));
  });

  it("every outcome is reachable: definition sanity", () => {
    const d = coldStorageDefinition;
    expect(d.approaches.length).toBeGreaterThanOrEqual(2);
    expect(new Set(d.objectives.map((o) => o.id)).size).toBe(d.objectives.length);
    expect(d.outcomes.map((o) => o.id).sort()).toEqual(Object.values(ColdStorage.out).sort());
  });
});
