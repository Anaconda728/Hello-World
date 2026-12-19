// Living city: what the people in your districts need, how happy they are about it, and the
// street crews that move in on districts you neglect. Pure logic with no rendering, so it can
// be tested headless. The city owns one instance (city.living); the HUD and the gang NPCs read it.
//
// Every district (the named neighbourhoods from districts.js) that holds your buildings tracks:
//   - coverage of each citizen need (power, safety, nightlife, health, net access): how many of
//     its residents the services you built there can serve,
//   - satisfaction: the average of its needs; the population-weighted average is city Approval,
//   - gang influence (0-1): it rises while safety is low and falls with enforcer drones, good
//     services and crews you take down on foot. At 100% the crew holds the district.
import { TILE, NO_ROAD_NEEDED, DIRS, buildingYield, tileCenter } from './config.js';
import { centre } from './districts.js';
import { GANGS, gangIndexAt } from './crews.js';

// Needs switch on as the city grows (tier = the city tier they start to matter at).
export const NEEDS = [
  { id: 'power',  name: 'Power',      icon: '⚡', tier: 0, hint: 'Build Fusion Cores until supply covers demand.' },
  { id: 'safety', name: 'Safety',     icon: '◈', tier: 0, hint: 'Build Neon Plazas or Chrome Clinics, or deploy Enforcer drones.' },
  { id: 'fun',    name: 'Nightlife',  icon: '✦', tier: 0, hint: 'Build Holo-Ads, Neon Plazas or Arcologies near your residents.' },
  { id: 'health', name: 'Health',     icon: '⚕', tier: 1, hint: 'Build Chrome Clinics (or Arcologies) near your residents.' },
  { id: 'net',    name: 'Net access', icon: '⟟', tier: 2, hint: 'Build Data Spires, Uplink Arrays or Drone Hubs near your residents.' },
];
export const NEED_IDS = NEEDS.map((n) => n.id);
export const needsAt = (tier) => NEEDS.filter((n) => n.tier <= tier);

// Residents each service covers in its own district (per level where `lv` is set). Every
// district gets a little for free (street vendors, noodle bars, the odd beat cop).
const SUPPLY = {
  plaza:     { safety: 120, fun: 250 },
  billboard: { fun: 150, lv: 1 },
  clinic:    { safety: 300, health: 900, lv: 1 },
  arcology:  { safety: 120, fun: 150, health: 100, net: 100, lv: 1 },
  corp:      { safety: 40, lv: 1 },
  dataspire: { net: 900, lv: 1 },
  uplink:    { net: 1500, lv: 1 },
  dronehub:  { net: 400, lv: 1 },
};
const BASE = { safety: 300, fun: 150, health: 250, net: 300 };
export const ENFORCER_SAFETY = 1500; // residents one deployed Enforcer drone keeps safe

// Gang influence tuning (per second of game time).
export const SAFE_LEVEL = 0.75;     // below this safety coverage, crews start moving in
export const MIN_POP = 300;         // districts smaller than this are left alone
const RISE = 1 / 360;               // at zero safety: about six minutes from quiet to held
const FALL_SAFE = 1 / 180;          // at full safety coverage
const FALL_ENFORCER = 1 / 150;      // per Enforcer drone deployed in the district
const FALL_IDLE = 1 / 120;          // when the district is no longer a target (sandbox, emptied)
export const KILL_HIT = 0.06;       // each crew member you take down on foot in the district
export const CREW_HIT = 0.15;       // extra when you wipe out a whole occupying crew
export const RELEASE = 0.3;         // a held district is freed when influence falls this low
const GRACE = 180;                  // seconds of calm for cities loaded from before v1.5.0

const clamp01 = (v) => Math.max(0, Math.min(1, v));
function clearCounts(r) {
  r.pop = 0; r.jobs = 0; r.count = 0; r.enforcers = 0; r.spots = [];
  r.supply = { ...BASE };
}

export class Living {
  constructor(city) {
    this.city = city;
    this.districts = new Map(); // district id -> record
    this.approval = 1;          // 0-1, population weighted
    this.coverage = {};         // need id -> city-wide 0-1
    this.mult = 1;              // income multiplier (approval + gang rackets)
    this.heldShare = 0;
    this.grace = 0;
    this.events = [];           // { type: 'pressure' | 'takeover' | 'liberated', ... } for the HUD
    this.migrated = false;
  }

  get sandbox() { return !!this.city.sandbox; }
  get tier() { return this.city.progress.tier; }
  activeNeeds() { return needsAt(this.tier); }

  record(gx, gz) {
    const id = gx + ',' + gz;
    let r = this.districts.get(id);
    if (!r) {
      const c = centre(this.city.seed, gx, gz);
      r = { id, gx, gz, name: c.name, theme: c.theme, ci: c.i, cj: c.j, gang: gangIndexAt(this.city.seed, c.i, c.j),
        inf: 0, held: false, warned: false, trend: 0 };
      clearCounts(r);
      this.districts.set(id, r);
    }
    return r;
  }
  recordAt(i, j) {
    const d = this.city.district(i, j);
    return this.districts.get(d.id) || null;
  }
  heldAt(i, j) { const r = this.recordAt(i, j); return r && r.held ? GANGS[r.gang] : null; }
  isHeld(id) { return !!this.districts.get(id)?.held; }
  gangOf(r) { return GANGS[r.gang]; }

  // ---------------------------------------------------------------- needs + approval
  // Recount every district from the buildings and drones you own. `s` is city.stats().
  compute(s) {
    for (const r of this.districts.values()) clearCounts(r);
    const city = this.city;
    for (const id of city.owned) {
      const b = city.buildings.get(id);
      if (!b || b.type === 'alley' || b.type === 'park') continue;
      if (!NO_ROAD_NEEDED.has(b.type) && !city.connected(b)) continue;
      const d = city.district(b.i, b.j);
      const r = this.record(d.gx, d.gz);
      const y = buildingYield(b.type, b.level);
      r.pop += y.pop; r.jobs += y.jobs; r.count++;
      const sup = SUPPLY[b.type];
      if (sup) for (const k of NEED_IDS) if (sup[k]) r.supply[k] += sup[k] * (sup.lv ? b.level : 1);
      // street spots next to your buildings, where an occupying crew hangs out
      if (r.spots.length < 6 && b.type !== 'plaza' && b.type !== 'billboard') {
        for (const [dx, dz] of DIRS) {
          const i = b.i + (dx > 0 ? b.size : dx), j = b.j + (dz > 0 ? b.size : dz);
          if (city.isRoad(i, j) && !city.highways.onTile(i, j)) { r.spots.push(tileCenter(i, j)); break; }
        }
      }
    }
    for (const d of city.placedDrones) {
      if (d.type !== 'enforcer') continue;
      const dd = city.district(d.i, d.j);
      const r = this.districts.get(dd.id);
      if (r) { r.enforcers++; r.supply.safety += ENFORCER_SAFETY; }
    }
    const needs = this.activeNeeds();
    const ratio = s && s.ratio != null ? s.ratio : 1;
    let pop = 0, weight = 0, sat = 0, held = 0;
    const cov = {};
    for (const n of NEEDS) cov[n.id] = 0;
    for (const [id, r] of this.districts) {
      if (!r.count && r.inf <= 0 && !r.held) { this.districts.delete(id); continue; }
      r.cov = {};
      r.raw = {};
      for (const n of NEEDS) {
        const v = n.id === 'power' ? ratio : r.pop > 0 ? clamp01(r.supply[n.id] / r.pop) : 1;
        r.raw[n.id] = v;
        r.cov[n.id] = n.id === 'safety' && r.held ? 0 : v; // the crew runs a protection racket
      }
      r.sat = needs.length ? needs.reduce((a, n) => a + r.cov[n.id], 0) / needs.length : 1;
      pop += r.pop;
      sat += r.sat * r.pop;
      for (const n of NEEDS) cov[n.id] += r.cov[n.id] * r.pop;
      weight += r.pop + r.jobs;
      if (r.held) held += r.pop + r.jobs;
    }
    this.population = pop;
    this.approval = pop > 0 ? sat / pop : 1;
    for (const n of NEEDS) this.coverage[n.id] = pop > 0 ? cov[n.id] / pop : 1;
    this.heldShare = weight > 0 ? held / weight : 0;
    const f = 0.85 + 0.3 * this.approval;
    this.mult = this.sandbox ? Math.max(1, f) : f * (1 - 0.4 * this.heldShare);
    if (s) s.approval = Math.round(this.approval * 100);
    return this;
  }
  incomeMult() { return this.mult; }

  // The active need with the worst coverage (below 95%), for the HUD hint.
  worstNeed() {
    let best = null;
    for (const n of this.activeNeeds()) {
      const v = this.coverage[n.id] ?? 1;
      if (v < 0.95 && (!best || v < best.value)) best = { need: n, value: v };
    }
    if (!best) return null;
    const n = best.need;
    let hint = n.hint;
    if (n.id === 'safety') {
      const p = this.city.progress;
      hint = p.toolUnlocked('clinic', true) ? 'Build Chrome Clinics or Neon Plazas' : 'Build Neon Plazas';
      hint += p.droneUnlocked('enforcer', true) ? ', or deploy Enforcer drones in the district.' : ' in the district.';
    }
    return { ...best, hint };
  }

  // Unhappy or gang-held districts don't grow on their own.
  growthOk(b) {
    const d = this.city.district(b.i, b.j);
    const r = this.districts.get(d.id);
    return !r || r.sat === undefined || (!r.held && r.sat >= 0.45);
  }

  // ---------------------------------------------------------------- gangs
  // Whether crews can move in on this district at all right now.
  targetable(r) {
    return !this.sandbox && this.grace <= 0 && this.tier >= 1 && r.pop >= MIN_POP;
  }
  step(dt) {
    if (this.grace > 0) this.grace = Math.max(0, this.grace - dt);
    for (const r of this.districts.values()) {
      if (!r.raw) continue;
      const safety = r.raw.safety;
      const on = this.targetable(r);
      const up = on ? clamp01((SAFE_LEVEL - safety) / SAFE_LEVEL) * (1.4 - 0.8 * r.sat) * RISE : 0;
      const down = Math.max(0, safety - 0.6) / 0.4 * FALL_SAFE + r.enforcers * FALL_ENFORCER + (on ? 0 : FALL_IDLE);
      const was = r.inf;
      r.inf = clamp01(r.inf + (up - down) * dt);
      r.trend = r.inf > was + 1e-9 ? 1 : r.inf < was - 1e-9 ? -1 : 0;
      this.checkState(r);
    }
  }
  checkState(r) {
    const gang = GANGS[r.gang].name;
    if (!r.held && r.inf >= 1) {
      r.held = true;
      this.events.push({ type: 'takeover', id: r.id, district: r.name, gang });
      this.city.changed = true; this.city.version++;
    } else if (r.held && r.inf <= RELEASE) {
      r.held = false;
      r.warned = false;
      if (r.count) this.events.push({ type: 'liberated', id: r.id, district: r.name, gang });
      this.city.changed = true; this.city.version++;
    } else if (!r.held && !r.warned && r.inf >= 0.5) {
      r.warned = true;
      this.events.push({ type: 'pressure', id: r.id, district: r.name, gang });
    } else if (!r.held && r.warned && r.inf < 0.25) r.warned = false;
  }
  // You took down a crew member on foot at world position (x, z).
  gangKill(x, z) {
    this.city.progress.count('kills');
    const r = this.recordAt(Math.floor(x / TILE), Math.floor(z / TILE));
    if (!r || r.inf <= 0) return null;
    r.inf = Math.max(0, r.inf - KILL_HIT);
    this.checkState(r);
    return r;
  }
  // You wiped out a crew occupying district `id`.
  crewWiped(id) {
    const r = this.districts.get(id);
    if (!r) return null;
    r.inf = Math.max(0, r.inf - CREW_HIT);
    this.checkState(r);
    return r;
  }
  occupied() { return [...this.districts.values()].filter((r) => r.held); }
  // Districts under pressure or held, worst first (for the HUD).
  turf() {
    return [...this.districts.values()].filter((r) => r.held || r.inf >= 0.05)
      .sort((a, b) => (b.held - a.held) || (b.inf - a.inf));
  }

  update(s, dt = 1) { this.compute(s); this.step(dt); }
  drain() { const e = this.events; this.events = []; return e; }

  // ---------------------------------------------------------------- save / load
  serialize() {
    const d = [];
    for (const r of this.districts.values()) if (r.inf > 0 || r.held) d.push([r.gx, r.gz, Math.round(r.inf * 1000) / 1000, r.held ? 1 : 0, r.warned ? 1 : 0]);
    return { g: Math.round(this.grace), d };
  }
  load(data) {
    this.districts.clear();
    this.events = [];
    if (!data) { this.grace = GRACE; this.migrated = true; return; } // a city from before v1.5.0
    this.grace = Math.max(0, +data.g || 0);
    for (const [gx, gz, inf, held, warned] of data.d || []) {
      if (!Number.isFinite(gx) || !Number.isFinite(gz)) continue;
      const r = this.record(gx, gz);
      r.inf = clamp01(+inf || 0); r.held = !!held; r.warned = !!warned;
    }
  }
}

