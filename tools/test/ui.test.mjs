// Renders the HUD's goals panel and tool locks in jsdom against the real index.html.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
const ROOT = new URL('../..', import.meta.url).href.replace(/\/$/, '');
const dom = new JSDOM(fs.readFileSync(fileURLToPath(ROOT + '/index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>/g, ''), { url: 'http://localhost/' });
const w = dom.window;
for (const k of ['document', 'HTMLElement', 'localStorage']) globalThis[k] = w[k];
globalThis.window = w;
w.HTMLCanvasElement.prototype.getContext = () => ({ createImageData: (a, b) => ({ data: new Uint8ClampedArray(a * b * 4) }), putImageData() {} });
const THREE = await import('three');
const { City } = await import(ROOT + '/src/city.js');
const { UI } = await import(ROOT + '/src/ui.js');
const P = await import(ROOT + '/src/progression.js');
const $ = (s) => document.querySelector(s);
let declined = null, toggled = 0;
const ui = new UI({ tool() {}, mode() {}, droneType() {}, toggle() {}, menu() {}, newWorld() {}, loadSlot() {}, deleteSlot() {}, exportSlot() {}, importSave() {},
  save() {}, saveAs() {}, exportSave() {}, quit() {}, toggleGoals: () => toggled++, declineContract: (id) => (declined = id) });

const city = new City(new THREE.Scene());
city.reset(42);
for (let i = -7; i <= 7; i++) city.setRoad(i, 0, true, { free: true });
for (let i = -7; i <= 0; i++) city.place('habitat', i, 1, { free: true });
city.tickEconomy(false);
city.progress.drain();
ui.setProgress(city.progress, city.sandbox);

assert.match($('#st-tier').textContent, /Squat|Block/);
const tierName = city.progress.info.name;
assert.equal($('#g-tier').textContent, tierName);
const reqs = document.querySelectorAll('#g-reqs .req');
assert.equal(reqs.length, city.progress.requirements().length);
assert.ok(reqs.length > 0);
const cards = document.querySelectorAll('#g-contracts .contract');
assert.equal(cards.length, 3);
for (const c of cards) assert.ok(!/undefined|NaN/.test(c.textContent), c.textContent);
console.log('goals panel:\n' + $('#goals').textContent.replace(/\s+\n/g, '\n').replace(/[ \t]+/g, ' ').trim());

// locked tools are greyed with the tier that unlocks them
const arc = $('#toolbar .tool[data-tool="arcology"]');
assert.ok(arc.classList.contains('locked'));
assert.match(arc.title, /Borough/);
assert.ok(!$('#toolbar .tool[data-tool="habitat"]').classList.contains('locked'));
assert.ok($('#dronebar button[data-drone="ferry"]').classList.contains('locked'));

// sandbox unlocks everything in the toolbar
ui.setProgress(city.progress, (city.sandbox = true));
assert.ok(!arc.classList.contains('locked'));
assert.equal(document.querySelectorAll('#toolbar .tool.locked').length, 0);
city.sandbox = false;
ui.setProgress(city.progress, false);

// decline button + toggle wiring
const first = city.progress.contracts[0].id;
document.querySelector('#g-contracts .contract .cx').click();
assert.equal(declined, first);
$('#g-toggle').click(); $('#st-tierbox').click();
assert.equal(toggled, 2);
ui.setGoalsCollapsed(true);
assert.ok($('#goals').classList.contains('collapsed'));

// bars update without rebuilding the panel
const card = document.querySelector('#g-contracts .contract');
city.progress.last = { ...city.progress.last, pop: city.progress.last.pop + 100 };
ui.setProgress(city.progress, false);
assert.equal(document.querySelector('#g-contracts .contract'), card, 'panel rebuilt needlessly');

// top tier message
city.progress.tier = P.MAX_TIER;
ui.setProgress(city.progress, false);
assert.match($('#g-next').textContent, /Top tier/);
assert.match($('#st-tier').textContent, /Megacity6\/6/);

// slot list shows the tier
localStorage.setItem('neonsprawl.slots.v2', JSON.stringify([{ id: 'a', name: 'Test', seed: 1, pop: 10, credits: 5, tier: 2, updated: Date.now() }]));
ui.renderSlots();
assert.match($('#slot-list').textContent, /District · seed 1/);
console.log('\nUI checks passed');
