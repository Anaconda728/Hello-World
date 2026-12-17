import { Emitter } from "../core/emitter";

/**
 * Persistent, non-spatial state of a playthrough (GDD §5, §7): money,
 * per-faction reputation (no global morality score), world flags and heat.
 */

export type Standing = "Hostile" | "Wary" | "Neutral" | "Friendly" | "Trusted";

/** What a decision changes (GDD §8). Every system describes effects with this. */
export interface Consequences {
  money?: number;
  /** Faction tag -> delta */
  reputation?: Record<string, number>;
  flagsToAdd?: string[];
  flagsToRemove?: string[];
  heat?: number;
  /** Player-facing summary shown after the decision. */
  summary?: string;
}

export interface CampaignData {
  money: number;
  reputation: Record<string, number>;
  flags: string[];
  heat: number;
}

type CampaignEvents = {
  money: [total: number, delta: number];
  reputation: [faction: string, value: number, delta: number];
  flag: [flag: string, set: boolean];
  heat: [heat: number, delta: number];
  consequences: [c: Consequences];
};

export const MIN_REP = -100;
export const MAX_REP = 100;
export const MAX_HEAT = 5;
/** The protagonist arrives with "a small reserve of money" (GDD §4). */
export const STARTING_MONEY = 20000;

export function standingFromReputation(value: number): Standing {
  if (value <= -50) return "Hostile";
  if (value <= -15) return "Wary";
  if (value < 15) return "Neutral";
  if (value < 50) return "Friendly";
  return "Trusted";
}

export class Campaign extends Emitter<CampaignEvents> {
  private _money = STARTING_MONEY;
  private rep = new Map<string, number>();
  private flags = new Set<string>();
  private _heat = 0;

  get money(): number {
    return this._money;
  }
  get heat(): number {
    return this._heat;
  }

  addMoney(delta: number): void {
    if (!delta) return;
    const old = this._money;
    this._money = Math.max(0, this._money + delta);
    this.emit("money", this._money, this._money - old);
  }

  /** Spends if affordable; otherwise changes nothing and returns false. */
  trySpend(amount: number): boolean {
    if (amount < 0 || amount > this._money) return false;
    this.addMoney(-amount);
    return true;
  }

  reputation(faction: string): number {
    return this.rep.get(faction) ?? 0;
  }

  standing(faction: string): Standing {
    return standingFromReputation(this.reputation(faction));
  }

  addReputation(faction: string, delta: number): void {
    if (!faction || !delta) return;
    const old = this.reputation(faction);
    const value = Math.min(MAX_REP, Math.max(MIN_REP, old + delta));
    if (value === old) return;
    this.rep.set(faction, value);
    this.emit("reputation", faction, value, value - old);
  }

  hasFlag(flag: string): boolean {
    return this.flags.has(flag);
  }

  hasAllFlags(flags: readonly string[]): boolean {
    return flags.every((f) => this.flags.has(f));
  }

  setFlag(flag: string, set = true): void {
    if (!flag || this.flags.has(flag) === set) return;
    if (set) this.flags.add(flag);
    else this.flags.delete(flag);
    this.emit("flag", flag, set);
  }

  addHeat(delta: number): void {
    const old = this._heat;
    this._heat = Math.min(MAX_HEAT, Math.max(0, this._heat + delta));
    if (this._heat !== old) this.emit("heat", this._heat, this._heat - old);
  }

  apply(c: Consequences): void {
    this.addMoney(c.money ?? 0);
    for (const [faction, delta] of Object.entries(c.reputation ?? {})) this.addReputation(faction, delta);
    for (const f of c.flagsToRemove ?? []) this.setFlag(f, false);
    for (const f of c.flagsToAdd ?? []) this.setFlag(f, true);
    this.addHeat(c.heat ?? 0);
    this.emit("consequences", c);
  }

  serialize(): CampaignData {
    return {
      money: this._money,
      reputation: Object.fromEntries(this.rep),
      flags: [...this.flags].sort(),
      heat: this._heat,
    };
  }

  load(data: CampaignData): void {
    this._money = data.money;
    this.rep = new Map(Object.entries(data.reputation));
    this.flags = new Set(data.flags);
    this._heat = data.heat;
  }
}
