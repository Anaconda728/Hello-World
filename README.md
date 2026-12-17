# NEON TOKYO

*An open-world cyberpunk crime RPG set in a reimagined Tokyo, 2070–2080.*
Browser game (TypeScript + Three.js) + Blender · runs on modest PCs · solo-led with AI assistance ·
**status: playable vertical slice ("Cold Storage")**

![Street outside YoruMart at night](Docs/Images/screens/street.jpg)

| | |
|---|---|
| ![Mori at the konbini counter](Docs/Images/screens/mori.jpg) | ![The courier's offer](Docs/Images/screens/courier.jpg) |
| ![Stolen clinic records on the drive](Docs/Images/screens/drive.jpg) | ![End-of-slice summary](Docs/Images/screens/slice_end.jpg) |

## Play it

You need [Node.js](https://nodejs.org) 20 or newer. Nothing else.

```bash
cd Game
npm install
npm run dev          # then open http://localhost:5173
```

Click **New game**. Click the game view to capture the mouse (or hold the left button and drag to look).

| Action | Keyboard / mouse | Gamepad |
|---|---|---|
| Move / look | WASD / mouse | Left / right stick |
| Sprint · walk · crouch | Shift · X · C or Ctrl | L3 · — · B |
| Jump | Space | A |
| Interact / confirm (hold for hacks) | E | X |
| Dialogue choices | 1–4, or ↑/↓ then E | D-pad |
| Journal · pause · help | J or Tab · Esc or P · H or F1 | Y · Start · — |
| Rain on/off · debug overlay | R · F3 or ` | — |

Low-end PC? Pick **Quality: Low** on the title screen (no bloom, fewer lights) or open
`http://localhost:5173/?quality=low`. The game autosaves to the browser's local storage.

To make a version you can host anywhere (itch.io, GitHub Pages, a USB stick plus any static
server): `npm run build`, then upload the `Game/dist/` folder.

## The slice: "Cold Storage" (10–20 minutes)

Rent is due. The job board on your terminal points you to **Mori**, the night manager at
YoruMart, who wants a case recovered from unit 14 at Kagerō Storage. Get in four ways: talk
your way past the attendant, bribe him, use the side-door code from Mori's sticky note, or
spoof the keypad / force the alarmed shutter. A guard patrols with a visible sight cone;
getting caught fails the job, and Mori will give you another try. Plug the drive into
the old terminal in the unit and you learn what you're carrying. Then decide: deliver it to
Mori, sell it to a broker's courier, or return it to the back-alley clinic. Each choice
changes your money, heat, faction standing and next lead. Full design:
[`Docs/VERTICAL_SLICE.md`](Docs/VERTICAL_SLICE.md).

## Where things are

| Path | What |
|---|---|
| `Game/` | The game: Vite + TypeScript + Three.js. `npm run dev`, `build`, `test`, `playtest` |
| `Game/src/game/` | Campaign state (money, rep, flags, heat), missions, interaction, save, the slice director |
| `Game/src/world/` | Level builder, kit loader, AABB collision, materials |
| `Game/src/actors/` | Player and camera, NPCs, the guard (perception and states) |
| `Game/src/assets/` | `kit.glb` + `kit.json`, generated from Blender |
| `Tools/Blender/` | Pipeline: build, export and verify the asset kit (GLB) |
| `Tools/playtest/` | Automated playthrough of all routes in headless Chromium, with screenshots |
| [`Docs/GDD.md`](Docs/GDD.md) | Game Design Document, the source of truth for design |
| [`Docs/ROADMAP.md`](Docs/ROADMAP.md) | Milestones M0–M6 with checklists and exit criteria |
| [`Docs/ASSET_PIPELINE.md`](Docs/ASSET_PIPELINE.md) | Blender → game rules, kit dimensions, GLB preset |
| [`Docs/PROJECT_NOTES.md`](Docs/PROJECT_NOTES.md) | Versions, decisions, and **proposals awaiting a decision** |

## Tests

```bash
cd Game
npm test             # unit tests: campaign, missions, collision, guard perception
npm run playtest     # plays the slice 3 ways; screenshots in Game/playtest-output/
```

`npm run playtest` needs Playwright once: `npm i --no-save playwright && npx playwright install chromium`.

## Ground rules (from the GDD)

1. Prove one loop before expanding: one block, then one neighbourhood.
2. Data in definitions and tags (`src/content/`), not scattered through code.
3. Profile on the real dev PC before adding expensive effects.
4. Fictional brands only. No unlicensed logos.
5. A milestone is done when its exit check passes, not when its features exist.
