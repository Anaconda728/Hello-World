import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { CameraRig, Player } from "./actors/player";
import { coldStorageDefinition } from "./content/coldStorage";
import { Faction, FactionName, LeadName } from "./content/tags";
import { Audio } from "./core/audio";
import { Input } from "./core/input";
import { Campaign, MAX_HEAT } from "./game/campaign";
import { Director } from "./game/director";
import { MissionSystem } from "./game/missions";
import { clearSave, readSave, readSettings, writeSave, writeSettings, type Settings } from "./game/save";
import { UI } from "./ui/ui";
import "./ui/style.css";
import { CollisionWorld, type Vec3 } from "./world/collision";
import { loadKit } from "./world/kit";
import { buildLevel, type LightAnchor } from "./world/level";
import { createPalette } from "./world/materials";

// The whole game is Z-up, metres — identical to Blender.
THREE.Object3D.DEFAULT_UP.set(0, 0, 1);

const $ = (id: string) => document.getElementById(id)!;
const params = new URLSearchParams(location.search);
const settings: Settings = readSettings();
if (params.get("quality") === "low" || params.get("quality") === "high") settings.quality = params.get("quality") as Settings["quality"];

// ---------------------------------------------------------------------------
// Renderer & scene
// ---------------------------------------------------------------------------
const canvas = $("game") as HTMLCanvasElement;
const high = settings.quality === "high";
const renderer = new THREE.WebGLRenderer({ canvas, antialias: high, powerPreference: "high-performance", preserveDrawingBuffer: params.has("playtest") });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, high ? 1.5 : 1));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.info.autoReset = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070912);
scene.fog = new THREE.FogExp2(0x0b0f1c, 0.02);
const camera = new THREE.PerspectiveCamera(72, 1, 0.08, 600);

scene.add(new THREE.HemisphereLight(0x5a6a9a, 0x120d10, 0.9));
const moon = new THREE.DirectionalLight(0x9fb0e0, 0.45);
moon.position.set(-30, -40, 60);
scene.add(moon);

// Fixed-size light pool: constant light count means no shader recompiles, and
// weak GPUs never shade more than a handful of point lights per pixel.
const POOL = high ? 8 : 4;
const pool = Array.from({ length: POOL }, () => {
  const l = new THREE.PointLight(0xffffff, 0, 10, 2);
  scene.add(l);
  return l;
});

let composer: EffectComposer | null = null;
if (high) {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.75, 0.5, 0.82));
  composer.addPass(new OutputPass());
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  composer?.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
resize();

// Rain: line streaks in a box that follows the camera
const RAIN = high ? 2600 : 1200;
const rainGeo = new THREE.BufferGeometry();
const rainPos = new Float32Array(RAIN * 6);
for (let i = 0; i < RAIN; i++) {
  const x = (Math.random() - 0.5) * 40, y = (Math.random() - 0.5) * 40, z = Math.random() * 18;
  rainPos.set([x, y, z, x + 0.02, y + 0.03, z - 0.45], i * 6);
}
rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0x8fa6d8, transparent: true, opacity: 0.32 }));
rain.frustumCulled = false;
scene.add(rain);

// ---------------------------------------------------------------------------
// Game state
// ---------------------------------------------------------------------------
const input = new Input(canvas);
input.sensitivity = 0.0022 * settings.sensitivity;
input.invertY = settings.invertY;
const ui = new UI(input);
const audio = new Audio();
const campaign = new Campaign();
const missions = new MissionSystem(campaign, [coldStorageDefinition]);
const collision = new CollisionWorld();
const palette = createPalette(settings.quality);

type Mode = "loading" | "title" | "playing" | "paused" | "menu";
let mode: Mode = "loading";
let player: Player;
let rig: CameraRig;
let director: Director;
let lights: LightAnchor[] = [];
let showDebug = params.has("debug");

let saveTimer = 0;
function save() {
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => writeSave({ campaign: campaign.serialize(), missions: missions.serialize() }), 250);
}

async function boot() {
  const kit = await loadKit(`${import.meta.env.BASE_URL}assets/`);
  const level = buildLevel(kit, collision, palette, scene);
  lights = level.lights;
  player = new Player(level.spawn.pos, level.spawn.yaw, collision);
  player.onFootstep = () => audio.footstep();
  scene.add(player.figure.root);
  rig = new CameraRig(camera, collision);
  rig.yaw = level.spawn.yaw;
  director = new Director(scene, level, collision, player, campaign, missions, ui, audio);
  director.onSave = save;
  director.onSliceComplete = () => {
    ui.setHtml("#slice-summary", director.summary().map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join(""));
    setMode("menu", "slice-end");
  };

  $("loading").classList.add("hidden");
  if (readSave()) $("btn-continue").classList.remove("hidden");
  mode = "title";
  // Render the street behind the title screen
  rig.update(0, player);
}

// ---------------------------------------------------------------------------
// Screens
// ---------------------------------------------------------------------------
const SCREENS = ["title", "pause", "controls", "journal", "slice-end"];
let returnTo: Mode = "title";

function setMode(m: Mode, screen?: string) {
  mode = m;
  for (const s of SCREENS) ui.screen(s, s === screen);
  $("hud").classList.toggle("hidden", m !== "playing");
  if (m === "playing") {
    input.requestLock();
    audio.start();
  } else input.releaseLock();
}

function startGame(fromSave: boolean) {
  const data = fromSave ? readSave() : null;
  if (!fromSave) clearSave();
  if (data) {
    campaign.load(data.campaign);
    missions.load(data.missions);
    director.applyLoadedState();
  }
  ui.money(campaign.money);
  ui.heat(campaign.heat, MAX_HEAT);
  setMode("playing");
  ui.toast(data ? "Welcome back to Higashi-Kagerō." : "Your room. Rent is due. The terminal on the desk has the local job board.", "info", 7);
}

function qualityLabel() {
  $("btn-quality").textContent = settings.quality === "high" ? "High (bloom, AA)" : "Low (fast)";
}
qualityLabel();

$("btn-new").onclick = () => startGame(false);
$("btn-continue").onclick = () => startGame(true);
$("btn-quality").onclick = () => {
  settings.quality = settings.quality === "high" ? "low" : "high";
  writeSettings(settings);
  location.reload();
};
$("btn-controls").onclick = () => {
  returnTo = "title";
  setMode("menu", "controls");
};
$("btn-controls2").onclick = () => {
  returnTo = "paused";
  setMode("menu", "controls");
};
$("btn-controls-back").onclick = () => setMode(returnTo, returnTo === "paused" ? "pause" : "title");
$("btn-resume").onclick = () => setMode("playing");
$("btn-journal").onclick = () => openJournal("paused");
$("btn-journal-back").onclick = () => (returnTo === "playing" ? setMode("playing") : setMode("paused", "pause"));
$("btn-title").onclick = () => location.reload();
$("btn-keep").onclick = () => setMode("playing");
$("btn-new2").onclick = () => {
  clearSave();
  location.reload();
};
const sens = $("sens") as HTMLInputElement;
sens.value = String(settings.sensitivity);
sens.oninput = () => {
  settings.sensitivity = Number(sens.value);
  input.sensitivity = 0.0022 * settings.sensitivity;
  writeSettings(settings);
};
const invert = $("invert") as HTMLInputElement;
invert.checked = settings.invertY;
invert.onchange = () => {
  settings.invertY = invert.checked;
  input.invertY = invert.checked;
  writeSettings(settings);
};
canvas.addEventListener("click", () => {
  if (mode === "playing") input.requestLock();
});
document.addEventListener("pointerlockchange", () => {
  if (!input.locked && mode === "playing" && !ui.busy) setMode("paused", "pause");
});

function openJournal(from: Mode) {
  returnTo = from;
  const rows = Object.values(Faction)
    .map((f) => `<tr><td>${FactionName[f]}</td><td>${campaign.reputation(f)} · ${campaign.standing(f)}</td></tr>`)
    .join("");
  const leads = Object.entries(LeadName).filter(([f]) => campaign.hasFlag(f)).map(([, n]) => `<tr><td>Lead</td><td>${n}</td></tr>`).join("");
  ui.setHtml("#journal-body", `<table><tr><td>Cash</td><td>¥${campaign.money.toLocaleString("en-US")}</td></tr><tr><td>Heat</td><td>${campaign.heat} / ${MAX_HEAT}</td></tr>${rows}${leads}</table>`);
  setMode("menu", "journal");
}

// ---------------------------------------------------------------------------
// Loop
// ---------------------------------------------------------------------------
let last = performance.now();
let lightTimer = 0;
let fpsAcc = 0, fpsFrames = 0, fps = 0;

function assignLights(force = false) {
  lightTimer -= 1;
  if (lightTimer > 0 && !force) return;
  lightTimer = 10;
  const p = camera.position;
  const ranked = lights
    .filter((l) => !l.when || l.when())
    .map((l) => ({ l, d: (l.pos[0] - p.x) ** 2 + (l.pos[1] - p.y) ** 2 + (l.pos[2] - p.z) ** 2 }))
    .sort((a, b) => a.d - b.d);
  pool.forEach((pl, i) => {
    const a = ranked[i]?.l;
    if (!a) {
      pl.intensity = 0;
      return;
    }
    pl.position.set(...a.pos);
    pl.color.setHex(a.color);
    pl.intensity = a.intensity;
    pl.distance = a.distance;
  });
}

function frame() {
  requestAnimationFrame(frame);
  const now = performance.now();
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  renderer.info.reset();
  input.update();

  if (mode === "playing") {
    if (input.pressed("pause") && !ui.busy) setMode("paused", "pause");
    else if (input.pressed("journal") && !ui.busy) openJournal("playing");
    else {
      if (input.pressed("rain")) {
        settings.rain = !settings.rain;
        writeSettings(settings);
        audio.setRain(settings.rain);
      }
      if (input.pressed("debug")) showDebug = !showDebug;

      const wasBusy = ui.busy;
      ui.update();
      player.uiFrozen = ui.busy;
      if (!ui.busy) {
        const look = input.look(dt);
        rig.look(look.yaw, look.pitch);
      }
      player.update(dt, input, rig.yaw);
      rig.update(dt, player);
      director.update(dt, camera, { w: window.innerWidth, h: window.innerHeight });

      if (!wasBusy && !ui.busy && !player.frozen) {
        const f = rig.forward;
        director.interaction.scan({ chest: player.chest, forward: [f.x, f.y, f.z] });
        director.interaction.update(dt, input.pressed("interact"), input.held("interact"));
        const focus = director.interaction.focus;
        ui.prompt(director.interaction.focusPrompt, director.interaction.holdProgress, focus?.hold?.() ?? 0);
      } else ui.prompt(null);
    }
  } else if (mode === "paused" && input.pressed("pause")) {
    setMode("playing");
  } else if (mode === "title" && rig) {
    // Slow orbit on the title screen
    rig.yaw += dt * 0.05;
    rig.update(dt, player);
  }

  if (rig) {
    rain.visible = settings.rain && !(mode === "playing" && director.indoors);
    if (settings.rain) {
      rain.position.set(camera.position.x, camera.position.y, 0);
      const arr = rainGeo.attributes.position.array as Float32Array;
      const fall = dt * 16;
      for (let i = 0; i < RAIN; i++) {
        const o = i * 6;
        arr[o + 2] -= fall;
        arr[o + 5] -= fall;
        if (arr[o + 5] < 0) {
          arr[o + 2] += 18;
          arr[o + 5] += 18;
        }
      }
      rainGeo.attributes.position.needsUpdate = true;
    }
    assignLights();
    if (composer) composer.render();
    else renderer.render(scene, camera);
  }

  fpsAcc += dt;
  fpsFrames++;
  if (fpsAcc > 0.5) {
    fps = fpsFrames / fpsAcc;
    fpsAcc = fpsFrames = 0;
  }
  if (showDebug && player) {
    const p = player.pos;
    ui.debug(
      `fps ${fps.toFixed(0)}  draw ${renderer.info.render.calls}  tris ${renderer.info.render.triangles}\n` +
        `pos ${p.map((v) => v.toFixed(2)).join(", ")}  grounded ${player.grounded}  speed ${player.speed.toFixed(1)}\n` +
        `guard ${director.guard.state} ${director.guard.suspicion.toFixed(2)}  mission ${missions.status(coldStorageDefinition.id)}\n` +
        `focus ${director.interaction.focus?.id ?? "-"}  quality ${settings.quality}`,
    );
  } else ui.debug(null);
  input.endFrame();
}

// ---------------------------------------------------------------------------
// Test hook for the automated playtest (Tools/playtest) and for debugging in
// the browser console. Not used by gameplay.
// ---------------------------------------------------------------------------
declare global {
  interface Window {
    nt: unknown;
  }
}
window.nt = {
  get mode() {
    return mode;
  },
  campaign,
  missions,
  get director() {
    return director;
  },
  get player() {
    return player;
  },
  start: (fromSave = false) => startGame(fromSave),
  teleport(x: number, y: number, z: number, yaw?: number) {
    player.teleport([x, y, z], yaw);
    if (yaw !== undefined) rig.yaw = yaw;
  },
  lookAt(x: number, y: number, z: number) {
    rig.lookAt(player.chest, [x, y, z] as Vec3);
    rig.update(0, player);
  },
  view(yaw: number, pitch: number) {
    rig.yaw = yaw;
    rig.pitch = pitch;
  },
  focus: () => {
    const f = rig.forward;
    director.interaction.scan({ chest: player.chest, forward: [f.x, f.y, f.z] });
    return director.interaction.focus?.id ?? null;
  },
  /** Interact with the focused object exactly as the E key does (holds complete instantly). */
  interact: () => {
    const f = rig.forward;
    director.interaction.scan({ chest: player.chest, forward: [f.x, f.y, f.z] });
    const it = director.interaction.focus;
    if (it) it.interact();
    return it?.id ?? null;
  },
  /**
   * Walk-free "go to": stand the player in front of an interactable (searching
   * a ring of spots that are clear of walls and in line of sight) and face it.
   * Returns true when the interactable ends up focused, exactly as for a player.
   */
  approach(id: string, dist = 1.1): boolean {
    const it = director.interaction.get(id);
    if (!it) return false;
    const floor = 0.15;
    const r = 0.35;
    const clear = (x: number, y: number) =>
      !collision.boxes.some(
        (b) => b.enabled && x + r > b.min[0] && x - r < b.max[0] && y + r > b.min[1] && y - r < b.max[1] && floor + 1.7 > b.min[2] && floor + 0.4 < b.max[2],
      );
    for (const d of [dist, dist * 0.75, dist * 1.4]) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const x = it.pos[0] + Math.cos(a) * d;
        const y = it.pos[1] + Math.sin(a) * d;
        if (!clear(x, y)) continue;
        const yaw = Math.atan2(it.pos[1] - y, it.pos[0] - x);
        player.teleport([x, y, floor], yaw);
        rig.lookAt(player.chest, it.pos);
        rig.update(0, player);
        const f = rig.forward;
        director.interaction.scan({ chest: player.chest, forward: [f.x, f.y, f.z] });
        if (director.interaction.focus?.id === id) return true;
      }
    }
    return false;
  },
  choose: (i: number) => ui.choose(i),
  options: () => ui.dialogueOptions(),
  closeReader: () => ui.closeReader(),
  state: () => ({
    mode,
    money: campaign.money,
    heat: campaign.heat,
    flags: campaign.serialize().flags,
    rep: campaign.serialize().reputation,
    mission: missions.state(coldStorageDefinition.id),
    pos: player?.pos,
    guard: director && { state: director.guard.state, suspicion: director.guard.suspicion, pos: director.guard.pos },
  }),
  renderInfo: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, fps }),
};

boot().catch((e) => {
  console.error(e);
  $("loading").textContent = `FAILED TO LOAD: ${e.message ?? e}`;
});
frame();
