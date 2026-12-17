import { Emitter } from "../core/emitter";
import type { Campaign, Consequences } from "./campaign";

/** GDD §8 mission design template, as data. */
export interface MissionDefinition {
  id: string;
  title: string;
  /** Who offers the opportunity and why now? */
  hook: string;
  giverFaction: string;
  objectives: { id: string; description: string; optional?: boolean }[];
  /** At least two viable approaches where feasible. */
  approaches: { id: string; description: string; onChosen?: Consequences }[];
  /** Design note: what tests the player's assumptions. */
  complication: string;
  outcomes: { id: string; description: string; consequences: Consequences }[];
  failure: Consequences;
  requiredFlags: string[];
}

export type MissionStatus = "NotStarted" | "Active" | "Completed" | "Failed";

export interface MissionState {
  id: string;
  status: MissionStatus;
  approach?: string;
  completedObjectives: string[];
  outcome?: string;
}

type MissionEvents = {
  status: [id: string, status: MissionStatus];
  objective: [id: string, objective: string];
  approach: [id: string, approach: string];
};

/**
 * Mission state machine: NotStarted -> Active -> Completed | Failed (-> Active on retry).
 * Every call validates against the definition and returns false with a
 * console warning when refused, so miswired content is obvious.
 */
export class MissionSystem extends Emitter<MissionEvents> {
  private states = new Map<string, MissionState>();
  private defs = new Map<string, MissionDefinition>();

  constructor(private campaign: Campaign, definitions: MissionDefinition[] = []) {
    super();
    for (const d of definitions) this.defs.set(d.id, d);
  }

  definition(id: string): MissionDefinition | undefined {
    return this.defs.get(id);
  }

  status(id: string): MissionStatus {
    return this.states.get(id)?.status ?? "NotStarted";
  }

  state(id: string): MissionState | undefined {
    const s = this.states.get(id);
    return s && { ...s, completedObjectives: [...s.completedObjectives] };
  }

  isObjectiveComplete(id: string, objective: string): boolean {
    return this.states.get(id)?.completedObjectives.includes(objective) ?? false;
  }

  active(): MissionState[] {
    return [...this.states.values()].filter((s) => s.status === "Active");
  }

  canStart(id: string): boolean {
    const def = this.defs.get(id);
    const status = this.status(id);
    // Failed missions can be retried (GDD §6: "a clear fail/retry loop").
    return !!def && (status === "NotStarted" || status === "Failed") && this.campaign.hasAllFlags(def.requiredFlags);
  }

  start(id: string): boolean {
    if (!this.canStart(id)) return this.refuse("start", id, "cannot start");
    this.states.set(id, { id, status: "Active", completedObjectives: [] });
    this.emit("status", id, "Active");
    return true;
  }

  chooseApproach(id: string, approach: string): boolean {
    const s = this.activeState(id, "chooseApproach");
    if (!s) return false;
    const a = this.defs.get(id)!.approaches.find((x) => x.id === approach);
    if (!a) return this.refuse("chooseApproach", id, `no approach ${approach}`);
    if (s.approach === approach) return true;
    s.approach = approach;
    if (a.onChosen) this.campaign.apply(a.onChosen);
    this.emit("approach", id, approach);
    return true;
  }

  completeObjective(id: string, objective: string): boolean {
    const s = this.activeState(id, "completeObjective");
    if (!s) return false;
    if (!this.defs.get(id)!.objectives.some((o) => o.id === objective))
      return this.refuse("completeObjective", id, `no objective ${objective}`);
    if (s.completedObjectives.includes(objective)) return true;
    s.completedObjectives.push(objective);
    this.emit("objective", id, objective);
    return true;
  }

  requiredObjectivesComplete(id: string): boolean {
    const s = this.states.get(id);
    const def = this.defs.get(id);
    if (!s || !def) return false;
    return def.objectives.every((o) => o.optional || s.completedObjectives.includes(o.id));
  }

  resolve(id: string, outcome: string): boolean {
    const s = this.activeState(id, "resolve");
    if (!s) return false;
    const o = this.defs.get(id)!.outcomes.find((x) => x.id === outcome);
    if (!o) return this.refuse("resolve", id, `no outcome ${outcome}`);
    if (!this.requiredObjectivesComplete(id)) return this.refuse("resolve", id, "required objectives open");
    s.outcome = outcome;
    s.status = "Completed";
    this.emit("status", id, "Completed");
    this.campaign.apply(o.consequences);
    return true;
  }

  fail(id: string): boolean {
    const s = this.activeState(id, "fail");
    if (!s) return false;
    s.status = "Failed";
    this.emit("status", id, "Failed");
    this.campaign.apply(this.defs.get(id)!.failure);
    return true;
  }

  serialize(): MissionState[] {
    return [...this.states.values()].map((s) => ({ ...s, completedObjectives: [...s.completedObjectives] }));
  }

  load(states: MissionState[]): void {
    this.states = new Map(states.filter((s) => this.defs.has(s.id)).map((s) => [s.id, { ...s }]));
  }

  private activeState(id: string, caller: string): MissionState | undefined {
    const s = this.states.get(id);
    if (!s || s.status !== "Active") {
      this.refuse(caller, id, "not active");
      return undefined;
    }
    return s;
  }

  private refuse(caller: string, id: string, why: string): false {
    console.warn(`[missions] ${caller}(${id}): ${why}`);
    return false;
  }
}
