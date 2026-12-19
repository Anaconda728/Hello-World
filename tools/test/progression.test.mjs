// Headless checks for city tiers, unlocks, corp contracts and save migration.
import assert from 'node:assert/strict';
const ROOT = new URL('../..', import.meta.url).href.replace(/\/$/, '');
const THREE = await import('three');
const { City } = await import(ROOT + '/src/city.js');
const P = await import(ROOT + '/src/progression.js');
const { TOOLS, MAX_LEVEL } = await import(ROOT + '/src/config.js');

globalThis.performance ??= { now: () => Date.now() };
let pass = 0;
const ok = (name, fn) => { fn(); pass++; console.log('  ✔', name); };

function spot(city, type) {
  for (let r = 0; r < 8; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (city.canPlace(type, i, j)) return [i, j];
  throw new Error('no spot');
}
function freshCity(seed = 1234) {
  const city = new City(new THREE.Scene());
  city.reset(seed);
  return city;
}
// a straight road along j = 0 from i = -6..6, homes on j = 1 and j = -1
function starter(city, n = 6, type = 'habitat') {
  for (let i = -7; i <= 7; i++) city.setRoad(i, 0, true, { free: true });
  let placed = 0;
  for (let i = -7; i <= 7 && placed < n; i++) for (const j of [1, -1]) {
    if (placed >= n) break;
    if (city.place(type, i, j, { free: true }) && typeof city.buildingAt(i, j) === 'object') placed++;
  }
  return placed;
}

console.log('Neon Sprawl progression');

ok('tier table is ordered and every tool/drone unlocks somewhere', () => {
  for (let k = 1; k < P.TIERS.length; k++) {
    assert.ok(P.TIERS[k].pop > P.TIERS[k - 1].pop);
    assert.ok(P.TIERS[k].maxLevel >= P.TIERS[k - 1].maxLevel);
  }
  assert.equal(P.TIERS.at(-1).maxLevel, MAX_LEVEL);
  const tools = P.TIERS.flatMap((t) => t.tools);
  for (const k of Object.keys(TOOLS)) if (!TOOLS[k].hidden) assert.ok(tools.includes(k), k);
});

ok('a new city starts as a Squat with the basic tools only', () => {
  const c = freshCity();
  assert.equal(c.progress.tier, 0);
  assert.ok(c.progress.toolUnlocked('habitat'));
  assert.ok(!c.progress.toolUnlocked('arcology'));
  assert.ok(!c.progress.droneUnlocked('ferry'));
  assert.equal(c.progress.levelCap(), 3);
  assert.equal(c.place('arcology', ...spot(c, 'arcology')), 'locked');
  assert.equal(c.placeDrone('ferry', 0, 0), 'locked');
  assert.equal(c.placeDrone('taxi1', 0, 0), true);
});

ok('sandbox unlocks everything without changing the earned tier', () => {
  const c = freshCity();
  c.sandbox = true;
  assert.ok(c.progress.toolUnlocked('arcology'));
  assert.ok(c.progress.droneUnlocked('ferry'));
  assert.equal(c.progress.levelCap(), MAX_LEVEL);
  assert.ok(typeof c.place('arcology', ...spot(c, 'arcology')) === 'object');
  assert.equal(c.progress.tier, 0);
});

ok('growth is capped by tier, including claiming sprawl', () => {
  const c = freshCity();
  starter(c, 1);
  const b = [...c.owned].map((id) => c.buildings.get(id)).find((x) => x.type === 'habitat');
  assert.equal(c.grow(b.i, b.j), true);
  assert.equal(c.grow(b.i, b.j), true);
  assert.equal(b.level, 3);
  assert.equal(c.grow(b.i, b.j), 'tier');
  c.progress.tier = 2; // District
  assert.equal(c.grow(b.i, b.j), true);
  assert.equal(c.grow(b.i, b.j), 'tier');
});

ok('residents lift the city to Block, paying the grant once', () => {
  const c = freshCity();
  c.credits = 0;
  starter(c, 8); // 8 x 60 = 480 residents
  c.tickEconomy(false);
  assert.equal(c.progress.tier, 1);
  const ev = c.progress.drain();
  const t = ev.find((e) => e.type === 'tier');
  assert.ok(t && t.name === 'Block' && t.grant === 5000);
  assert.ok(t.unlocks.includes('Chrome Clinic'));
  assert.ok(c.credits >= 5000);
  const before = c.credits;
  c.tickEconomy(false);
  assert.equal(c.progress.tier, 1);
  assert.ok(c.credits - before < 5000); // no second grant
});

ok('District needs completed contracts and approval as well as residents and income', () => {
  const c = freshCity();
  c.progress.tier = 1;
  const s = { pop: 2000, jobs: 2000, income: 20, supply: 500, demand: 100, ratio: 1, approval: 30 };
  c.progress.checkTier(s);
  assert.equal(c.progress.tier, 1);
  c.progress.completed = 2;
  c.progress.checkTier(s);
  assert.equal(c.progress.tier, 1, 'approval 30% is below District\'s 40%');
  assert.equal(c.progress.requirements(s).find((r) => r.key === 'approval').done, false);
  s.approval = 45;
  c.progress.checkTier(s);
  assert.equal(c.progress.tier, 2);
});

ok('three contracts are offered, none already met, with distinct goals', () => {
  const c = freshCity();
  starter(c, 4);
  c.tickEconomy(false);
  const p = c.progress;
  assert.equal(p.contracts.length, P.CONTRACT_SLOTS);
  const keys = new Set(p.contracts.map((x) => x.kind + (x.type || '')));
  assert.equal(keys.size, p.contracts.length);
  for (const x of p.contracts) {
    assert.ok(p.value(x) < x.target, `${x.kind} already met`);
    assert.ok(x.reward >= 1000);
    const d = p.describe(x);
    assert.ok(d.title && d.text && !d.text.includes('undefined'), d.text);
    if (x.kind === 'own') assert.ok(p.toolUnlocked(x.type, true), x.type);
  }
});

ok('meeting a contract pays its reward and offers a replacement', () => {
  const c = freshCity();
  starter(c, 2);
  c.tickEconomy(false);
  const p = c.progress;
  p.drain();
  // force a road contract we can finish
  p.contracts[0] = { id: 999, kind: 'roads', corp: 'Zentek', tier: 0, base: p.counters.roads, target: 5, reward: 3000 };
  c.credits = 10000;
  let laid = 0;
  for (let j = 5; j > -7 && laid < 5; j--) for (let i = -7; i <= 7 && laid < 5; i++) if (c.setRoad(i, j, true) === true) laid++;
  assert.equal(laid, 5);
  const before = c.credits;
  c.tickEconomy(false);
  const ev = p.drain().filter((e) => e.type === 'contract');
  assert.equal(ev.length, 1);
  assert.equal(ev[0].reward, 3000);
  assert.equal(p.completed, 1);
  assert.ok(c.credits >= before + 3000);
  assert.equal(p.contracts.length, P.CONTRACT_SLOTS);
  assert.ok(!p.contracts.some((x) => x.id === 999));
});

ok('courier deliveries count toward courier contracts', () => {
  const c = freshCity();
  starter(c, 2);
  c.tickEconomy(false);
  const p = c.progress;
  p.contracts[0] = { id: 998, kind: 'courier', corp: 'Zentek', tier: 0, base: p.counters.courier, target: 2, reward: 2000 };
  p.count('courier'); c.tickEconomy(false);
  assert.ok(p.contracts.some((x) => x.id === 998));
  p.count('courier'); c.tickEconomy(false);
  assert.ok(!p.contracts.some((x) => x.id === 998));
});

ok('declining a contract costs 10% of its reward (free in sandbox)', () => {
  const c = freshCity();
  starter(c, 2);
  c.tickEconomy(false);
  const p = c.progress;
  const x = p.contracts[1];
  c.credits = 50000;
  assert.equal(p.decline(x.id), true);
  assert.equal(c.credits, 50000 - Math.floor(x.reward * 0.1));
  assert.ok(!p.contracts.some((y) => y.id === x.id));
  assert.equal(p.contracts.length, P.CONTRACT_SLOTS);
  c.credits = 0;
  assert.equal(p.decline(p.contracts[0].id), 'money');
  c.sandbox = true;
  assert.equal(p.decline(p.contracts[0].id), true);
});

ok('progression survives a save and load', () => {
  const c = freshCity(77);
  starter(c, 8);
  c.tickEconomy(false);
  c.progress.completed = 3;
  c.progress.count('courier');
  const data = JSON.parse(JSON.stringify(c.serialize()));
  const d = freshCity(1);
  d.load(data);
  assert.equal(d.progress.tier, c.progress.tier);
  assert.equal(d.progress.completed, 3);
  assert.equal(d.progress.counters.courier, 1);
  assert.deepEqual(d.progress.contracts, c.progress.contracts);
  assert.ok(!d.progress.migrated);
});

ok('a v1.3.0 save (no progression) is placed at the tier it has earned, without grants', () => {
  const c = freshCity(55);
  starter(c, 26); // 26 homes
  for (const id of c.owned) { const b = c.buildings.get(id); if (b.type === 'habitat') { b.level = 3; } } // 26 x 180 = 4680
  for (let i = -7; i <= 7; i++) c.place('powercore', i, 3, { free: true });
  for (let i = -7; i <= 7; i++) c.setRoad(i, 2, true, { free: true });
  const old = JSON.parse(JSON.stringify(c.serialize()));
  delete old.p; // what v1.3.0 wrote
  const d = freshCity(1);
  d.load(old);
  const s = d.stats();
  assert.ok(d.progress.migrated);
  assert.ok(s.pop >= 1500, 'pop ' + s.pop);
  const expect = P.TIERS.reduce((t, x, k) => (k > 0 && k === t + 1 && s.pop >= x.pop && s.income >= x.income ? k : t), 0);
  assert.equal(d.progress.tier, expect);
  assert.ok(d.progress.tier >= 1);
  assert.equal(d.credits, old.credits);
  // a brand-new city's save from v1.3.0 is still a Squat
  const e = freshCity(3);
  const empty = e.serialize(); delete empty.p;
  const f = freshCity(1); f.load(empty);
  assert.equal(f.progress.tier, 0);
});

ok('auto-growth never pushes past the tier height cap', () => {
  const c = freshCity();
  starter(c, 10);
  for (let i = -7; i <= 7; i++) c.place('plaza', i, 2, { free: true });
  for (let i = -7; i <= 7; i++) c.place('plaza', i, -2, { free: true });
  for (const ch of c.chunks.values()) ch.meshes = [1]; // pretend chunks are on screen
  for (let k = 0; k < 400; k++) c.tickEconomy(true);
  for (const id of c.owned) assert.ok(c.buildings.get(id).level <= c.progress.levelCap(), 'over cap');
});

ok('income multiplier grows with tier', () => {
  assert.equal(P.incomeMultFor(0), 1);
  assert.ok(P.incomeMultFor(5) > P.incomeMultFor(4) + 0.1);
});

ok('a long simulated game climbs every tier', () => {
  // greedy bot: keep building homes/offices/cores on a grid and finishing contracts by fiat
  const c = freshCity(9);
  const p = c.progress;
  c.credits = 1e9;
  for (let i = -40; i <= 40; i++) for (const j of [0, 4, 8, 12, -4, -8, -12]) c.setRoad(i, j, true, { free: true });
  const spots = [];
  for (let i = -40; i <= 40; i++) for (const j of [1, 3, 5, 7, 9, 11, -1, -3, -5, -7, -9, -11]) spots.push([i, j]);
  let k = 0;
  for (let step = 0; step < 3000 && p.tier < P.MAX_TIER; step++) {
    const [i, j] = spots[k++ % spots.length];
    const b = c.buildingAt(i, j);
    if (b) {
      if (b.owned || b.level < p.levelCap()) c.grow(i, j);
    } else {
      const want = step % 7 === 0 ? 'powercore' : step % 3 === 0 ? 'corp' : (p.toolUnlocked('arcology') && step % 5 === 0 ? 'arcology' : 'habitat');
      c.place(want, i, j);
    }
    if (step % 10 === 0) { c.tickEconomy(false); if (p.contracts[0]) { p.contracts[0].target = -1; } }
  }
  assert.equal(p.tier, P.MAX_TIER, 'stuck at ' + P.TIERS[p.tier].name + ' ' + JSON.stringify(p.requirements()));
});

console.log(`\n${pass} checks passed`);
