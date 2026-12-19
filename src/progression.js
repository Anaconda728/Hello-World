// City progression: tiers your city grows through (each unlocking buildings, drones and
// taller towers) and corp contracts to work toward. Pure logic with no rendering, so it can
// be tested headless. The city owns one instance (city.progress); the HUD reads it.
//
// The living city (v1.5.0, living.js) plugs in here: an Approval requirement from District up,
// new citizen needs listed with each tier's unlocks, and contracts to retake gang-held districts,
// raise approval, cover a need or clear crews on foot.
import { TOOLS, DRONE_TYPES, MAX_LEVEL, NO_ROAD_NEEDED } from './config.js';
import { mulberry32 } from './rng.js';
import { NEEDS } from './living.js';

// Tier requirements: pop = residents, income = credits per second, contracts = corp contracts
// completed, approval = city approval % (living.js). Reaching a tier is permanent and pays a
// one-off grant.
export const TIERS = [
  { id: 'squat',     name: 'Squat',     blurb: 'a few blocks of hab stacks',      pop: 0,     income: 0,   contracts: 0,  grant: 0,      maxLevel: 3,
    tools: ['road', 'habitat', 'corp', 'powercore', 'plaza', 'billboard', 'drone', 'grow', 'bulldoze'], drones: ['taxi1'] },
  { id: 'block',     name: 'Block',     blurb: 'a neighbourhood with its own pulse', pop: 400,   income: 0,   contracts: 0,  grant: 5000,   maxLevel: 3,
    tools: ['clinic', 'dronehub'], drones: ['taxi2'] },
  { id: 'district',  name: 'District',  blurb: 'corps start to notice you',        pop: 1500,  income: 12,  contracts: 2, approval: 40,  grant: 15000,  maxLevel: 4,
    tools: ['dataspire'], drones: ['enforcer'] },
  { id: 'borough',   name: 'Borough',   blurb: 'a skyline of your own',            pop: 5000,  income: 40,  contracts: 5, approval: 55,  grant: 40000,  maxLevel: 5,
    tools: ['arcology', 'uplink'], drones: [] },
  { id: 'metroplex', name: 'Metroplex', blurb: 'a city-state on the corp map',     pop: 12000, income: 90,  contracts: 9, approval: 65,  grant: 100000, maxLevel: 6,
    tools: [], drones: ['ferry'] },
  { id: 'megacity',  name: 'Megacity',  blurb: 'the sprawl answers to you',        pop: 30000, income: 200, contracts: 14, approval: 70, grant: 250000, maxLevel: 6,
    tools: [], drones: [] },
];
export const MAX_TIER = TIERS.length - 1;
// Every tier adds 4% to income (corp tax breaks); reaching Megacity adds another 10%.
export const incomeMultFor = (tier) => 1 + 0.04 * tier + (tier >= MAX_TIER ? 0.1 : 0);

const toolTier = {};
const droneTier = {};
TIERS.forEach((t, k) => { t.tools.forEach((x) => (toolTier[x] = k)); t.drones.forEach((x) => (droneTier[x] = k)); });
export const toolUnlockTier = (tool) => toolTier[tool] ?? 0;
export const droneUnlockTier = (type) => droneTier[type] ?? 0;

export const CONTRACT_SLOTS = 3;
export const DECLINE_FEE = 0.1; // share of the reward paid to swap a contract out
const roundTo = (n, s) => Math.max(s, Math.ceil(n / s) * s);
const plural = (n, word) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;

// ------------------------------------------------------------------ contract kinds
// Each kind: weight(tier, p) -> how likely it is offered (0 = never), make(r, tier, p, s) -> fields,
// value(p, c, s) -> current progress toward c.target. `s` is the latest city.stats().
const OWNABLE = ['habitat', 'corp', 'powercore', 'plaza', 'billboard', 'clinic', 'dronehub', 'dataspire', 'arcology', 'uplink'];
// services short of 85% coverage (power has its own grid contract)
const civicNeeds = (p) => p.city.living.activeNeeds().filter((n) => n.id !== 'power' && (p.city.living.coverage[n.id] ?? 1) < 0.85);
const KINDS = {
  pop: {
    weight: () => 3,
    make: (r, tier, p, s) => ({ target: roundTo(s.pop * r.range(1.2, 1.45) + 150 * (tier + 1), 50) }),
    value: (p, c, s) => s.pop,
    text: (c) => `House ${plural(c.target, 'resident')} in your city.`,
    title: 'Housing drive',
  },
  jobs: {
    weight: () => 2,
    make: (r, tier, p, s) => ({ target: roundTo(s.jobs * r.range(1.2, 1.45) + 150 * (tier + 1), 50) }),
    value: (p, c, s) => s.jobs,
    text: (c) => `Provide ${plural(c.target, 'job')} for the corp's contractors.`,
    title: 'Workforce quota',
  },
  power: {
    weight: () => 2,
    make: (r, tier) => ({ target: roundTo((tier + 1) * r.range(120, 220), 50) }),
    value: (p, c, s) => Math.max(0, s.supply - s.demand),
    text: (c) => `Keep ${c.target.toLocaleString('en-US')} MW of spare power on the grid.`,
    title: 'Grid reserve',
  },
  income: {
    weight: (tier) => (tier >= 1 ? 2 : 0),
    make: (r, tier, p, s) => ({ target: roundTo(s.income * r.range(1.25, 1.5) + 3 * (tier + 1), 1) }),
    value: (p, c, s) => s.income,
    text: (c) => `Earn ¢${c.target.toLocaleString('en-US')} per second.`,
    title: 'Revenue target',
  },
  own: {
    weight: () => 4,
    make: (r, tier, p) => {
      const types = OWNABLE.filter((t) => p.toolUnlocked(t, true));
      const type = r.pick(types);
      const have = p.countOwned(type);
      const add = type === 'arcology' || type === 'uplink' ? r.int(1, 2) : r.int(2, 4);
      return { type, target: have + add };
    },
    value: (p, c) => p.countOwned(c.type),
    text: (c) => `Run ${c.target} ${TOOLS[c.type].name}${c.target === 1 ? '' : 's'} on your road network.`,
    title: 'Expansion order',
  },
  tall: {
    weight: (tier, p) => (p.levelCap(true) >= 3 ? 2 : 0),
    make: (r, tier, p) => {
      const level = p.levelCap(true);
      return { level, target: p.countAtLevel(level) + r.int(1, 2) };
    },
    value: (p, c) => p.countAtLevel(c.level),
    text: (c) => `Own ${plural(c.target, 'building')} grown to level ${c.level}.`,
    title: 'Skyline clause',
  },
  drones: {
    weight: () => 2,
    make: (r, tier, p) => ({ target: p.city.placedDrones.length + r.int(1, 2 + Math.min(tier, 2)) }),
    value: (p) => p.city.placedDrones.length,
    text: (c) => `Have ${plural(c.target, 'drone')} deployed over your city.`,
    title: 'Airspace lease',
  },
  roads: {
    weight: (tier) => (tier <= 3 ? 2 : 1),
    make: (r, tier, p) => ({ base: p.counters.roads, target: roundTo(r.range(20, 40) * (1 + tier * 0.5), 5) }),
    value: (p, c) => p.counters.roads - c.base,
    text: (c) => `Lay ${plural(c.target, 'new road tile')}.`,
    title: 'Transit expansion',
  },
  courier: {
    weight: () => 1.5,
    make: (r, tier, p) => ({ base: p.counters.courier, target: r.int(1, tier >= 3 ? 3 : 2) }),
    value: (p, c) => p.counters.courier - c.base,
    text: (c) => `Run ${plural(c.target, 'courier job')} for the street gangs (talk to a gang on foot).`,
    title: 'Off-the-books delivery',
  },
  // ---- living city (v1.5.0)
  retake: {
    weight: (tier, p) => (p.city.living.occupied().length ? 6 : 0),
    bonus: 1.6,
    make: (r, tier, p) => {
      const taken = new Set(p.contracts.filter((c) => c.kind === 'retake').map((c) => c.type));
      const free = p.city.living.occupied().filter((d) => !taken.has(d.id));
      const d = free.length ? r.pick(free) : p.city.living.occupied()[0];
      return { type: d.id, name: d.name, gang: p.city.living.gangOf(d).name, target: 1 };
    },
    value: (p, c) => (p.city.living.isHeld(c.type) ? 0 : 1),
    text: (c) => `Retake ${c.name} from the ${c.gang}: deploy enforcers, raise safety or take their crews down on foot.`,
    title: 'Turf war',
  },
  approval: {
    weight: (tier, p) => (tier >= 1 && p.city.living.approval < 0.88 ? 2 : 0),
    make: (r, tier, p) => ({ target: Math.min(95, roundTo(p.city.living.approval * 100 + r.range(8, 15), 5)) }),
    value: (p) => Math.round(p.city.living.approval * 100),
    text: (c) => `Raise city approval to ${c.target}%.`,
    title: 'Public image',
  },
  need: {
    weight: (tier, p) => (civicNeeds(p).length ? 2 : 0),
    make: (r, tier, p) => {
      const n = r.pick(civicNeeds(p));
      return { nid: n.id, need: n.name, target: Math.min(100, roundTo((p.city.living.coverage[n.id] ?? 0) * 100 + 20, 10)) };
    },
    value: (p, c) => Math.round((p.city.living.coverage[c.nid] ?? 1) * 100),
    text: (c) => `Bring ${c.need.toLowerCase()} coverage to ${c.target}% across your city.`,
    title: 'Civic services',
  },
  clear: {
    weight: (tier) => (tier >= 1 ? 1.5 : 0),
    make: (r, tier, p) => ({ base: p.counters.kills || 0, target: r.int(4, 6 + Math.min(tier, 4)) }),
    value: (p, c) => (p.counters.kills || 0) - c.base,
    text: (c) => `Take down ${plural(c.target, 'gang member')} on foot (any crew).`,
    title: 'Street sweep',
  },
};
export const CONTRACT_KINDS = Object.keys(KINDS);

const CORPS = ['Arasaki-Kemp', 'Omnidyne', 'Helix Biotic', 'Vantablack Sys', 'Kuroshio Heavy', 'Neural+', 'Sunward Orbital', 'Mirrorgate', 'Tessellate', 'Black Lotus', 'Cobalt Meridian', 'Zentek'];

export class Progression {
  constructor(city) {
    this.city = city;
    this.tier = 0;
    this.completed = 0;          // corp contracts completed
    this.counters = { roads: 0, courier: 0, kills: 0 };
    this.contracts = [];         // active offers
    this.nextId = 1;
    this.rngSeed = 1;
    this.events = [];            // queued for the HUD: { type: 'tier' | 'contract', ... }
    this.last = null;            // latest stats seen
  }

  get sandbox() { return !!this.city.sandbox; }
  get info() { return TIERS[this.tier]; }
  get next() { return TIERS[this.tier + 1] || null; }
  incomeMult() { return incomeMultFor(this.tier); }

  // ---------------------------------------------------------------- unlocks
  // `own` ignores sandbox (what the city has actually earned).
  toolUnlocked(tool, own = false) { return (!own && this.sandbox) || toolUnlockTier(tool) <= this.tier; }
  droneUnlocked(type, own = false) { return (!own && this.sandbox) || droneUnlockTier(type) <= this.tier; }
  levelCap(own = false) { return !own && this.sandbox ? MAX_LEVEL : Math.min(MAX_LEVEL, TIERS[this.tier].maxLevel); }
  // The first tier that raises the height cap above `level`.
  tierForLevel(level) { return TIERS.findIndex((t) => t.maxLevel > level); }

  // ---------------------------------------------------------------- city queries
  working(b) { return NO_ROAD_NEEDED.has(b.type) || this.city.connected(b); }
  countOwned(type) {
    let n = 0;
    for (const id of this.city.owned) {
      const b = this.city.buildings.get(id);
      if (b && b.type === type && this.working(b)) n++;
    }
    return n;
  }
  countAtLevel(level) {
    let n = 0;
    for (const id of this.city.owned) {
      const b = this.city.buildings.get(id);
      if (b && b.level >= level && b.type !== 'park' && b.type !== 'alley') n++;
    }
    return n;
  }

  // ---------------------------------------------------------------- tiers
  // Progress toward the next tier: [{ key, label, value, target, done }].
  requirements(s = this.last) {
    const n = this.next;
    if (!n || !s) return [];
    const out = [];
    if (n.pop) out.push({ key: 'pop', label: 'Residents', value: s.pop, target: n.pop });
    if (n.income) out.push({ key: 'income', label: 'Income ¢/s', value: s.income, target: n.income });
    if (n.contracts) out.push({ key: 'contracts', label: 'Contracts', value: this.completed, target: n.contracts });
    if (n.approval) out.push({ key: 'approval', label: 'Approval %', value: s.approval ?? 0, target: n.approval });
    for (const r of out) r.done = r.value >= r.target;
    return out;
  }
  checkTier(s) {
    while (this.next) {
      const req = this.requirements(s);
      if (!req.every((r) => r.done)) break;
      this.tier++;
      const t = TIERS[this.tier];
      if (!this.sandbox) this.city.credits += t.grant;
      const unlocks = [...t.tools.map((k) => TOOLS[k].name), ...t.drones.map((k) => DRONE_TYPES[k].name)];
      if (t.maxLevel > TIERS[this.tier - 1].maxLevel) unlocks.push(`towers up to level ${t.maxLevel}`);
      for (const nd of NEEDS) if (nd.tier === this.tier) unlocks.push(`citizens now need ${nd.name.toLowerCase()}`);
      this.events.push({ type: 'tier', tier: this.tier, name: t.name, grant: this.sandbox ? 0 : t.grant, unlocks });
      this.changed();
    }
  }

  // ---------------------------------------------------------------- contracts
  rng() { const r = mulberry32((this.rngSeed = (Math.imul(this.rngSeed, 1103515245) + 12345) >>> 0)); return r; }
  offer(s = this.last) {
    if (!s) return null;
    const r = this.rng();
    const taken = new Set(this.contracts.map((c) => c.kind + (c.type || '')));
    const options = [];
    for (const k of CONTRACT_KINDS) {
      const w = KINDS[k].weight(this.tier, this);
      if (w > 0) options.push([k, w]);
    }
    for (let attempt = 0; attempt < 12; attempt++) {
      let x = r() * options.reduce((a, o) => a + o[1], 0), kind = options[0][0];
      for (const [k, w] of options) { x -= w; if (x <= 0) { kind = k; break; } }
      const c = { id: this.nextId++, kind, corp: r.pick(CORPS), tier: this.tier, ...KINDS[kind].make(r, this.tier, this, s) };
      if (taken.has(kind + (c.type || ''))) continue;
      if (KINDS[kind].value(this, c, s) >= c.target) continue; // already met: not a goal
      c.reward = roundTo((1500 + 2500 * this.tier) * r.range(0.8, 1.3) * (KINDS[kind].bonus || 1), 100);
      return c;
    }
    return null;
  }
  fill(s = this.last) {
    while (this.contracts.length < CONTRACT_SLOTS) {
      const c = this.offer(s);
      if (!c) break;
      this.contracts.push(c);
      this.changed();
    }
  }
  value(c, s = this.last) { return s ? Math.max(0, KINDS[c.kind].value(this, c, s)) : 0; }
  describe(c) {
    const k = KINDS[c.kind];
    return { title: k.title, text: k.text(c) };
  }
  declineCost(c) { return this.sandbox ? 0 : Math.floor(c.reward * DECLINE_FEE); }
  decline(id) {
    const k = this.contracts.findIndex((c) => c.id === id);
    if (k < 0) return false;
    const fee = this.declineCost(this.contracts[k]);
    if (!this.sandbox && this.city.credits < fee) return 'money';
    if (!this.sandbox) this.city.credits -= fee;
    const old = this.contracts[k];
    this.contracts.splice(k, 1);
    const c = this.offer();
    if (c) this.contracts.splice(k, 0, c);
    else this.contracts.splice(k, 0, old); // nothing else to offer: keep it
    this.changed();
    return c ? true : 'none';
  }
  checkContracts(s) {
    for (let k = 0; k < this.contracts.length; k++) {
      const c = this.contracts[k];
      if (this.value(c, s) < c.target) continue;
      if (!this.sandbox) this.city.credits += c.reward;
      this.completed++;
      this.events.push({ type: 'contract', corp: c.corp, title: KINDS[c.kind].title, reward: this.sandbox ? 0 : c.reward });
      this.contracts.splice(k--, 1);
      this.changed();
    }
  }

  // ---------------------------------------------------------------- hooks
  count(key, n = 1) { this.counters[key] = (this.counters[key] || 0) + n; this.changed(); }
  changed() { this.city.changed = true; this.city.version++; }
  // Called once per economy tick with fresh stats.
  update(s) {
    this.last = s;
    this.checkContracts(s);
    this.checkTier(s);
    this.fill(s);
  }
  drain() { const e = this.events; this.events = []; return e; }

  // ---------------------------------------------------------------- save / load
  serialize() {
    return {
      tier: this.tier, done: this.completed, counters: { ...this.counters }, next: this.nextId, rng: this.rngSeed,
      contracts: this.contracts.map((c) => ({ ...c })),
    };
  }
  load(d) {
    this.tier = Math.max(0, Math.min(MAX_TIER, d.tier | 0));
    this.completed = Math.max(0, d.done | 0);
    this.counters = { roads: 0, courier: 0, kills: 0, ...(d.counters || {}) };
    this.nextId = d.next || 1;
    this.rngSeed = (d.rng >>> 0) || 1;
    this.contracts = (d.contracts || []).filter((c) => KINDS[c.kind] && (c.kind !== 'own' || TOOLS[c.type])
      && (c.kind !== 'need' || NEEDS.some((n) => n.id === c.nid))).slice(0, CONTRACT_SLOTS);
  }
  // Saves from before v1.4.0 have no progression: place the city at the highest tier its
  // residents and income already earn (contracts aside), without paying the grants again.
  migrate(s) {
    this.tier = 0;
    while (this.next) {
      const n = this.next;
      if (s.pop < n.pop || s.income < n.income) break;
      this.tier++;
    }
    this.migrated = true;
  }
}
