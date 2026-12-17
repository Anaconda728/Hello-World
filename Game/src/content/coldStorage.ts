import type { MissionDefinition } from "../game/missions";
import { Approach, Faction, Flag } from "./tags";

/** "Cold Storage" — the vertical slice's first contract (Docs/VERTICAL_SLICE.md). */
export const ColdStorage = {
  id: "Mission.Slice.ColdStorage",
  obj: {
    reachLockup: "Objective.Slice.ReachLockup",
    recoverCase: "Objective.Slice.RecoverCase",
    readDrive: "Objective.Slice.ReadDrive",
    decideCase: "Objective.Slice.DecideCase",
  },
  out: {
    delivered: "Outcome.Slice.Delivered",
    sold: "Outcome.Slice.Sold",
    returned: "Outcome.Slice.Returned",
  },
} as const;

export const BRIBE_COST = 3000;

export const coldStorageDefinition: MissionDefinition = {
  id: ColdStorage.id,
  title: "Cold Storage",
  giverFaction: Faction.StreetSyndicate,
  hook:
    "Mori needs someone with no local history to clear a defaulted lockup before the debtor's friends do. " +
    "Tonight, because the attendant changes shift at 02:00.",
  requiredFlags: [Flag.MetContact],
  objectives: [
    { id: ColdStorage.obj.reachLockup, description: "Get into Kagerō Storage" },
    { id: ColdStorage.obj.recoverCase, description: "Recover the case from unit 14" },
    { id: ColdStorage.obj.readDrive, description: "Find out what is on the drive", optional: true },
    { id: ColdStorage.obj.decideCase, description: "Decide who gets the case" },
  ],
  approaches: [
    { id: Approach.Social, description: "Talk your way past the attendant" },
    { id: Approach.Stealth, description: "Use the side door code" },
    { id: Approach.Technical, description: "Spoof the side-door keypad", onChosen: { heat: 1 } },
    {
      id: Approach.Direct,
      description: "Force the front shutter",
      onChosen: { heat: 2, reputation: { [Faction.CorpSecurity]: -10 } },
    },
  ],
  complication:
    "The 'collateral' is a drive of identity records stolen from an unlicensed clinic. " +
    "Its patients are people with no papers. Mori either doesn't know or doesn't care.",
  outcomes: [
    {
      id: ColdStorage.out.delivered,
      description: "Hand the case to Mori as agreed",
      consequences: {
        money: 30000,
        reputation: { [Faction.StreetSyndicate]: 15, [Faction.Neighborhood]: -5 },
        flagsToAdd: [Flag.LeadSyndicate],
        summary: "Mori pays in cash and doesn't count it in front of you. There'll be more work.",
      },
    },
    {
      id: ColdStorage.out.sold,
      description: "Sell the drive to the broker's courier",
      consequences: {
        money: 55000,
        reputation: { [Faction.StreetSyndicate]: -30, [Faction.TechBrokers]: 15 },
        flagsToAdd: [Flag.ContactBurned, Flag.LeadBrokers],
        heat: 1,
        summary: "Good money. Mori's shutter stays down when you walk past.",
      },
    },
    {
      id: ColdStorage.out.returned,
      description: "Return the drive to the clinic",
      consequences: {
        money: 5000,
        reputation: { [Faction.Neighborhood]: 25, [Faction.StreetSyndicate]: -15 },
        flagsToAdd: [Flag.LeadClinic],
        summary: "The doctor patches your hand and won't take payment. People on this street nod at you now.",
      },
    },
  ],
  failure: {
    heat: 1,
    reputation: { [Faction.StreetSyndicate]: -5 },
    summary: "Security threw you out and logged your face. Mori is not impressed. Try again.",
  },
};
