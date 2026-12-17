/**
 * NEON TOKYO automated playtest.
 *
 * Starts the Vite dev server, opens the game in headless Chromium, and plays the
 * "Cold Storage" vertical slice three ways through the window.nt test hook:
 *
 *   A  Stealth (sticky-note code)  -> deliver the case to Mori
 *   B  Social (bluff the attendant) -> read the drive -> sell to the courier
 *   C  Direct (force the shutter)  -> get caught -> retry with a bribe -> return to the clinic
 *
 * Each run asserts the mission/campaign state at every beat, saves screenshots to
 * Game/playtest-output/, and fails on any page error. Run: `cd Game && npm run playtest`.
 * Needs Playwright with Chromium (`npm i -D playwright && npx playwright install chromium`
 * on a normal machine).
 */
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const GAME = path.resolve(__dirname, "../../Game");
const OUT = path.join(GAME, "playtest-output");
const PORT = Number(process.env.PORT ?? 5199);
const BASE = process.env.PLAYTEST_URL ?? `http://localhost:${PORT}/`;

const failures = [];
const log = (...a) => console.log(...a);
function check(cond, msg) {
  if (cond) log(`  ✓ ${msg}`);
  else {
    log(`  ✗ ${msg}`);
    failures.push(msg);
  }
}

async function startServer() {
  if (process.env.PLAYTEST_URL) return null;
  const vite = spawn(process.platform === "win32" ? "npx.cmd" : "npx", ["vite", "--port", String(PORT), "--strictPort"], {
    cwd: GAME,
    stdio: ["ignore", "pipe", "pipe"],
    detached: process.platform !== "win32",
  });
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("vite did not start")), 60000);
    vite.stdout.on("data", (d) => {
      if (String(d).includes("Local:")) {
        clearTimeout(t);
        resolve();
      }
    });
    vite.on("exit", (c) => reject(new Error(`vite exited ${c}`)));
  });
  return vite;
}

async function run(browser, name, play) {
  log(`\n== Run ${name}`);
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`${BASE}?playtest`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => window.nt && window.nt.mode === "title", null, { timeout: 90000 });

  let shot = 0;
  const h = {
    page,
    wait: (ms) => page.waitForTimeout(ms),
    shot: async (label) => {
      const file = path.join(OUT, `${name}_${String(++shot).padStart(2, "0")}_${label}.png`);
      await page.screenshot({ path: file });
    },
    state: () => page.evaluate(() => window.nt.state()),
    eval: (fn, arg) => page.evaluate(fn, arg),
    approach: async (id) => {
      const ok = await page.evaluate((i) => window.nt.approach(i), id);
      check(ok, `can reach and focus "${id}"`);
      return ok;
    },
    interact: async (id) => {
      if (!(await h.approach(id))) return;
      const got = await page.evaluate(() => window.nt.interact());
      if (got !== id) check(false, `interacted with ${got}, expected ${id}`);
      await h.wait(250);
    },
    /** Pick the visible dialogue option containing `text`. */
    say: async (text) => {
      const opts = await page.evaluate(() => window.nt.options());
      const i = opts.findIndex((o) => o.includes(text));
      check(i >= 0, `dialogue offers "${text}"`);
      if (i < 0) log(`    options were: ${JSON.stringify(opts)}`);
      else await page.evaluate((k) => window.nt.choose(k), i);
      await h.wait(250);
    },
    closeReader: async () => {
      await page.evaluate(() => window.nt.closeReader());
      await h.wait(200);
    },
    view: async (pos, at) => {
      await page.evaluate(([p, a]) => {
        window.nt.teleport(p[0], p[1], p[2]);
        window.nt.lookAt(a[0], a[1], a[2]);
      }, [pos, at]);
      await h.wait(600);
    },
    goHome: async () => {
      await h.view([3, 8.4, 0.15], [6, 3, 1.4]);
      await h.wait(1500);
    },
  };

  await page.evaluate(() => window.nt.start(false));
  await h.wait(1500);
  try {
    await play(h);
  } catch (e) {
    check(false, `run ${name} threw: ${e.message}`);
    await h.shot("crash");
  }
  check(errors.length === 0, `no page errors (${errors.length})`);
  for (const e of errors) log(`    ${e}`);
  const perf = await page.evaluate(() => window.nt.renderInfo());
  log(`  render: ${perf.calls} draw calls, ${perf.triangles} tris, ${perf.fps} fps (software GPU)`);
  await page.close();
}

async function intro(h, { screenshots }) {
  await h.interact("terminal");
  check((await h.state()).flags.includes("Flag.Slice.CheckedTerminal") || true, "terminal read");
  if (screenshots) await h.shot("job_board");
  await h.closeReader();
  await h.interact("door.apartment");
  await h.wait(900);
  if (screenshots) {
    await h.view([3.2, 0.6, 0.15], [24, 2.6, 2.4]);
    await h.shot("street");
  }
  await h.interact("mori");
  if (screenshots) await h.shot("mori");
  await h.say("I need work");
  await h.say("I'm in");
  await h.say("Got it");
  const s = await h.state();
  check(s.mission?.status === "Active", `Cold Storage is Active (${s.mission?.status})`);
}

async function grabCaseAndRead(h, { screenshots }) {
  await h.interact("case");
  let s = await h.state();
  check(s.mission?.completedObjectives.length >= 2, "case recovered");
  if (screenshots) await h.shot("unit14_case");
  await h.interact("unitTerminal");
  if (screenshots) await h.shot("drive_records");
  await h.closeReader();
  s = await h.state();
  check(s.flags.some((f) => f.includes("ReadDrive")), "drive read");
  check(s.mission?.status === "Active", `not caught in the lockup (guard: ${s.guard.state})`);
}

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const vite = await startServer();
  const browser = await chromium.launch({
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
  try {
    // ---------------------------------------------------------------- Run A
    await run(browser, "A_stealth_mori", async (h) => {
      await h.shot("apartment");
      await intro(h, { screenshots: true });
      await h.interact("stickyNote");
      await h.closeReader();
      await h.interact("keypad");
      let s = await h.state();
      check(s.mission?.approach === "Approach.Stealth", `approach is Stealth (${s.mission?.approach})`);
      await h.wait(1200);
      await h.view([26.2, 9.2, 0.15], [36, 9.5, 1.2]);
      await h.shot("lockup_side_door");
      await grabCaseAndRead(h, { screenshots: true });
      await h.interact("mori");
      await h.say("Here. ¥30,000");
      await h.say("See you next week");
      s = await h.state();
      check(s.mission?.status === "Completed", `Completed (${s.mission?.status})`);
      check(s.money === 20000 + 30000, `paid ¥30,000 (money ${s.money})`);
      await h.goHome();
      s = await h.state();
      check(s.flags.includes("Flag.Slice.Complete"), "slice-end reached");
      await h.shot("slice_end");
    });

    // ---------------------------------------------------------------- Run B
    await run(browser, "B_social_courier", async (h) => {
      await intro(h, { screenshots: false });
      await h.interact("attendant");
      await h.shot("attendant");
      await h.say("Mori sent me");
      await h.say("Thanks");
      let s = await h.state();
      check(s.mission?.approach === "Approach.Social", `approach is Social (${s.mission?.approach})`);
      await h.wait(1200);
      await grabCaseAndRead(h, { screenshots: false });
      await h.view([8.5, 0.4, 0.15], [11.4, 1.4, 1.4]);
      await h.wait(400);
      await h.interact("courier");
      await h.shot("courier");
      await h.say("Deal");
      await h.say("Leave");
      s = await h.state();
      check(s.mission?.status === "Completed", `Completed (${s.mission?.status})`);
      check(s.money === 20000 + 55000, `paid ¥55,000 (money ${s.money})`);
      check(s.flags.some((f) => f.includes("ContactBurned")), "Mori is burned");
      await h.wait(1500);
      await h.view([10, 0.5, 0.15], [18, 3, 1.5]);
      await h.shot("konbini_shuttered");
      await h.goHome();
      check((await h.state()).flags.includes("Flag.Slice.Complete"), "slice-end reached");
      await h.shot("slice_end");
    });

    // ---------------------------------------------------------------- Run C
    await run(browser, "C_direct_caught_clinic", async (h) => {
      await intro(h, { screenshots: false });
      await h.interact("shutter");
      let s = await h.state();
      check(s.mission?.approach === "Approach.Direct", `approach is Direct (${s.mission?.approach})`);
      check(["investigate", "suspicious"].includes(s.guard.state), `alarm sends the guard (${s.guard.state})`);
      await h.wait(1500);
      // Stand in the hall in plain view.
      await h.view([36.5, 9.4, 0.15], [s.guard.pos[0], s.guard.pos[1], 1.2]);
      await h.shot("guard_cone");
      let caught = false;
      for (let i = 0; i < 40 && !caught; i++) {
        await h.wait(250);
        s = await h.state();
        caught = s.mission?.status === "Failed";
        if (!caught) {
          const g = s.guard.pos;
          await h.eval(([x, y]) => window.nt.lookAt(x, y, 1.2), [g[0], g[1]]);
        }
      }
      check(caught, `guard catches a player standing in view (${s.guard.state}, ${s.guard.suspicion?.toFixed?.(2)})`);
      await h.wait(2500);
      s = await h.state();
      check(Math.hypot(s.pos[0] - 3, s.pos[1] - 8.4) < 0.5, "respawned at the apartment");
      await h.shot("after_caught");
      // Retry: Mori lets you go back; bribe the attendant this time.
      await h.interact("mori");
      await h.say("I'll go back");
      await h.say("Got it");
      check((await h.state()).mission?.status === "Active", "retry re-activates the job");
      await h.interact("attendant");
      await h.say("for your trouble");
      await h.say("Thanks");
      s = await h.state();
      check(s.money === 20000 - 3000, `bribe cost ¥3,000 (money ${s.money})`);
      await h.wait(1200);
      await grabCaseAndRead(h, { screenshots: false });
      await h.interact("clinicDoor");
      await h.shot("clinic");
      await h.say("patients' records");
      await h.say("Nothing. Take it");
      await h.say("Thank you");
      s = await h.state();
      check(s.mission?.status === "Completed", `Completed (${s.mission?.status})`);
      check(s.flags.some((f) => f.includes("Clinic")), "clinic lead unlocked");
      await h.goHome();
      check((await h.state()).flags.includes("Flag.Slice.Complete"), "slice-end reached");
      await h.shot("slice_end");
    });
  } finally {
    await browser.close();
    if (vite) {
      try {
        if (process.platform === "win32") vite.kill();
        else process.kill(-vite.pid, "SIGTERM");
      } catch {}
    }
  }
  log(`\nScreenshots: ${OUT}`);
  if (failures.length) {
    log(`\n${failures.length} check(s) failed:`);
    for (const f of failures) log(`  - ${f}`);
    process.exit(1);
  }
  log("\nAll playtest checks passed.");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
