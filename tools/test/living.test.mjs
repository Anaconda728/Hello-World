// Headless checks for the living city: citizen needs, approval, gang takeovers and retaking.
import assert from 'node:assert/strict';
const ROOT = new URL('../..', import.meta.url).href.replace(/\/$/, '');
const THREE = await import('three');
const { City } = await import(ROOT + '/src/city.js');
const L = await import(ROOT + '/src/living.js');
const P = await import(ROOT + '/src/progression.js');
const { tileCenter } = await import(ROOT + '/src/config.js');

globalThis.performance ??= { now: () => Date.now() };
let pass = 0;
const ok = (name, fn) => { fn(); pass++; console.log('  ✔', name); };

function freshCity(seed = 4321) {
  const city = new City(new THREE.Scene());
  city.reset(seed);
  return city;
}
// Roads along j = 0 and j = 3; level-3 homes on j = 1, 2, -1 (all in the cleared start area)
// plus a fusion core so power is never the problem.
function town(city, homes = 20, level = 3) {
  for (let i = -7; i <= 7; i++) { city.setRoad(i, 0, true, { free: true }); city.setRoad(i, 3, true, { free: true }); }
  city.place('powercore', -7, -1, { free: true });
  city.place('powercore', -6, -1, { free: true });
  let n = 0;
  for (const j of [1, 2, -1]) for (let i = -5; i <= 7 && n < homes; i++) {
    const b = city.place('habitat', i, j, { free: true, level });
    if (b && typeof b === 'object') n++;
  }
  return n;
}
// the district holding most of the homes, and one home in it
const home = (c) => {
  const hs = [...c.owned].map((id) => c.buildings.get(id)).filter((b) => b.type === 'habitat');
  const by = new Map();
  for (const b of hs) { const id = c.district(b.i, b.j).id; by.set(id, [...(by.get(id) || []), b]); }
  return [...by.values()].sort((a, b) => b.length - a.length)[0][0];
};
const homeDistrict = (c) => { const b = home(c); return c.living.recordAt(b.i, b.j); };
function tick(c, n) { const ev = []; for (let k = 0; k < n; k++) { c.tickEconomy(false); ev.push(...c.living.drain()); } return ev; }
function spotFor(c, type) {
  for (let j = 4; j <= 7; j++) for (let i = -7; i <= 7; i++) if (c.canPlace(type, i, j)) return [i, j];
  throw new Error('no spot');
}

console.log('Neon Sprawl living city');

ok('a new city is content: no residents, full approval, no income change', () => {
  const c = freshCity();
  const s = c.stats();
  c.living.update(s);
  assert.equal(c.living.approval, 1);
  assert.equal(c.living.incomeMult(), 1.15);
  assert.equal(s.approval, 100);
  assert.deepEqual(c.living.activeNeeds().map((n) => n.id), ['power', 'safety', 'fun']);
});

ok('services cover needs in their own district and raise approval and income', () => {
  const c = freshCity();
  town(c, 20); // 20 x 180 = 3600 residents
  c.tickEconomy(false);
  const r = homeDistrict(c);
  assert.ok(r && r.pop >= 3000, 'pop ' + r?.pop);
  const before = { fun: c.living.coverage.fun, safety: c.living.coverage.safety, approval: c.living.approval, income: c.stats().income };
  assert.ok(before.fun < 0.2 && before.safety < 0.2, JSON.stringify(c.living.coverage));
  for (let k = 0; k < 8; k++) c.place('plaza', ...spotFor(c, 'plaza'), { free: true });
  for (let k = 0; k < 4; k++) c.place('billboard', ...spotFor(c, 'billboard'), { free: true, level: 3 });
  c.tickEconomy(false);
  assert.ok(c.living.coverage.fun > before.fun + 0.5, 'fun ' + c.living.coverage.fun);
  assert.ok(c.living.coverage.safety > before.safety, 'safety');
  assert.ok(c.living.approval > before.approval);
  assert.ok(c.stats().income > before.income, 'income should rise with approval');
  assert.equal(c.stats().approval, Math.round(c.living.approval * 100));
});

ok('health joins the needs at Block and net access at District', () => {
  const c = freshCity();
  c.progress.tier = 1;
  assert.deepEqual(c.living.activeNeeds().map((n) => n.id), ['power', 'safety', 'fun', 'health']);
  c.progress.tier = 2;
  assert.ok(c.living.activeNeeds().some((n) => n.id === 'net'));
  // and reaching Block says so
  const d = freshCity();
  d.progress.checkTier({ pop: 500, income: 0, approval: 100 });
  assert.ok(d.progress.drain()[0].unlocks.includes('citizens now need health'));
});

ok('a Squat is never taken over, however unsafe', () => {
  const c = freshCity();
  town(c, 20);
  c.progress.checkTier = () => {}; // hold the city at Squat
  tick(c, 1200);
  assert.equal(c.progress.tier, 0);
  assert.equal(homeDistrict(c).inf, 0);
});

let heldCity;
ok('an unsafe district at Block comes under gang pressure, then is taken over', () => {
  const c = freshCity();
  town(c, 20);
  c.progress.tier = 1;
  c.tickEconomy(false);
  const r = homeDistrict(c);
  assert.ok(r.raw.safety < L.SAFE_LEVEL);
  const incomeBefore = c.stats().income;
  const ev = tick(c, 1500);
  const kinds = ev.map((e) => e.type);
  assert.ok(kinds.includes('pressure'), kinds.join());
  assert.ok(kinds.includes('takeover'), 'not taken in 25 min: ' + r.inf);
  assert.ok(kinds.indexOf('pressure') < kinds.indexOf('takeover'));
  const t = ev.find((e) => e.type === 'takeover');
  assert.equal(t.district, r.name);
  assert.equal(t.gang, c.living.gangOf(r).name);
  assert.ok(r.held);
  assert.equal(r.cov.safety, 0, 'held districts count as unsafe');
  assert.ok(c.living.heldShare > 0.85, 'held share ' + c.living.heldShare);
  assert.ok(c.stats().income < incomeBefore * 0.75, `income ${c.stats().income} vs ${incomeBefore}`);
  assert.equal(c.living.heldAt(home(c).i, home(c).j), c.living.gangOf(r));
  assert.ok(r.spots.length > 0, 'occupation spots next to your buildings');
  assert.equal(c.living.growthOk(home(c)), false, 'held districts do not grow');
  heldCity = c;
});

ok('a turf-war contract is offered to retake a held district', () => {
  const c = heldCity;
  const p = c.progress;
  for (let k = 0; k < 40 && !p.contracts.some((x) => x.kind === 'retake'); k++) { p.contracts.splice(0, 1); p.fill(); }
  const x = p.contracts.find((y) => y.kind === 'retake');
  assert.ok(x, 'no retake contract');
  assert.equal(x.type, homeDistrict(c).id);
  assert.match(p.describe(x).text, new RegExp(homeDistrict(c).name));
  assert.equal(p.value(x), 0);
});

ok('the district survives a save and load, still held', () => {
  const c = heldCity;
  const data = JSON.parse(JSON.stringify(c.serialize()));
  const d = freshCity(1);
  d.load(data);
  const r = homeDistrict(d);
  assert.ok(r && r.held && r.inf === 1);
  assert.equal(d.living.grace, 0);
  assert.ok(!d.living.migrated);
  assert.deepEqual(d.progress.contracts, c.progress.contracts);
});

ok('taking crews down on foot pushes the gang out and completes the contract', () => {
  const c = heldCity;
  const r = homeDistrict(c);
  const p = tileCenter(home(c).i, home(c).j);
  const kills0 = c.progress.counters.kills;
  let k = 0;
  while (r.held && k < 30) { c.living.gangKill(p.x, p.z); if (k % 4 === 3) c.living.crewWiped(r.id); k++; }
  assert.ok(!r.held, 'still held after ' + k + ' kills');
  assert.ok(k <= 12, 'took ' + k + ' kills');
  assert.equal(c.progress.counters.kills, kills0 + k);
  const ev = c.living.drain();
  assert.ok(ev.some((e) => e.type === 'liberated' && e.district === r.name));
  const x = c.progress.contracts.find((y) => y.kind === 'retake');
  const done = c.progress.completed;
  c.progress.checkContracts(c.stats());
  assert.ok(x, 'retake contract missing');
  assert.equal(c.progress.completed, done + 1);
});

ok('enforcer drones in the district free it and keep it safe', () => {
  const c = freshCity();
  town(c, 20);
  c.progress.tier = 2;
  c.tickEconomy(false);
  const r = homeDistrict(c);
  r.inf = 1; r.held = true;
  c.placeDrone('enforcer', home(c).i, home(c).j, { free: true });
  c.placeDrone('enforcer', home(c).i, home(c).j, { free: true });
  const ev = tick(c, 200);
  assert.ok(ev.some((e) => e.type === 'liberated'), 'inf ' + r.inf);
  assert.ok(!r.held);
  assert.ok(r.raw.safety >= L.SAFE_LEVEL, 'safety ' + r.raw.safety);
  tick(c, 600);
  assert.equal(r.inf, 0);
});

ok('sandbox: gangs never move in, and held districts are released', () => {
  const c = freshCity();
  town(c, 20);
  c.progress.tier = 1;
  c.sandbox = true;
  tick(c, 1500);
  assert.equal(homeDistrict(c).inf, 0);
  homeDistrict(c).inf = 1; homeDistrict(c).held = true;
  const ev = tick(c, 200);
  assert.ok(ev.some((e) => e.type === 'liberated'));
  assert.ok(c.living.incomeMult() >= 1, 'no income penalty in sandbox');
});

ok('cities from v1.4.0 load with quiet streets and a grace period', () => {
  const c = freshCity(77);
  town(c, 20);
  c.progress.tier = 2;
  const old = JSON.parse(JSON.stringify(c.serialize()));
  delete old.l; // what v1.4.0 wrote
  const d = freshCity(1);
  d.load(old);
  assert.ok(d.living.migrated);
  assert.equal(d.progress.tier, 2);
  assert.ok(d.living.grace > 0);
  assert.ok(d.living.population > 3000);
  tick(d, 170);
  assert.equal(homeDistrict(d).inf, 0, 'pressure during the grace period');
  tick(d, 120);
  assert.ok(homeDistrict(d).inf > 0, 'pressure after the grace period');
  // and a v1.3.0 save (no progression either) still migrates its tier
  delete old.p;
  const e = freshCity(1);
  e.load(old);
  assert.ok(e.progress.migrated && e.living.migrated);
});

ok('approval, civic and street-sweep contracts track their goals', () => {
  const c = freshCity();
  town(c, 20);
  c.progress.tier = 1;
  c.tickEconomy(false);
  const p = c.progress;
  p.contracts = [];
  const seen = new Set();
  for (let k = 0; k < 200 && seen.size < 3; k++) {
    const x = p.offer();
    if (!x || !['approval', 'need', 'clear'].includes(x.kind) || seen.has(x.kind)) continue;
    seen.add(x.kind);
    assert.ok(p.value(x) < x.target, x.kind);
    const d = p.describe(x);
    assert.ok(!/undefined|NaN/.test(d.text), d.text);
    if (x.kind === 'need') assert.notEqual(x.nid, 'power');
    if (x.kind === 'clear') {
      for (let n = 0; n < x.target; n++) c.living.gangKill(1e6, 1e6);
      assert.equal(p.value(x), x.target);
    }
  }
  assert.equal(seen.size, 3, [...seen].join());
});

ok('unhappy districts stop auto-growing', () => {
  const c = freshCity();
  town(c, 20, 1);
  c.progress.tier = 1;
  c.tickEconomy(false);
  const b = home(c);
  const r = homeDistrict(c);
  assert.ok(r.sat < 0.45, 'sat ' + r.sat);
  assert.equal(c.living.growthOk(b), false);
  for (let k = 0; k < 10; k++) c.place('plaza', ...spotFor(c, 'plaza'), { free: true });
  c.place('clinic', ...spotFor(c, 'clinic'), { free: true, level: 2 });
  for (let k = 0; k < 4; k++) c.place('billboard', ...spotFor(c, 'billboard'), { free: true, level: 2 });
  c.tickEconomy(false);
  assert.ok(r.sat >= 0.45, 'sat ' + r.sat);
  assert.equal(c.living.growthOk(b), true);
});

console.log(`\n${pass} checks passed`);
