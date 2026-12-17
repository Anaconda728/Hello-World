# Project notes

## Engine
**Decision (17 Dec 2026): browser game in TypeScript + Three.js, built with Vite.**
Unreal Engine 5 was the GDD's original choice, but the dev PC can't run it comfortably. The
browser build runs on modest hardware, needs only Node.js, can be tested automatically
(`npm run playtest`), and can be shared as a link. The GDD's design is unchanged; only the
technology sections (§10, §13) are superseded. Versions: Three.js 0.187, Vite 8, TypeScript 7,
Node 20+.

Coordinates are **Z-up, metres**, identical to Blender, so asset positions copy straight
across.

## Blender version
Pipeline scripts verified headless with Blender **5.3.1** (`bpy` module). Record the desktop
version you model with here.

## Target hardware
To be confirmed on the development PC. Press `F3` in game for fps and draw calls and record
them here. Reference: the slice renders in ~30 draw calls of static geometry (~100 total) and
~13k triangles, and stays playable even on a software (CPU-only) renderer.

## Current milestone
**M6 (Vertical slice), in progress.** M0–M3 and M5 are done; M4 (vehicle) is next. See
`Docs/ROADMAP.md`.

## Decisions (from GDD v0.1)
- Era: 2070–2080
- Visual direction: grounded realism blended with heightened cyberpunk
- Protagonist: former military operative entering Tokyo's criminal world
- World: large open world with explorable interiors, built district by district
- Platform: PC first (browser); consoles considered later
- Production: solo-led with AI assistance
- Source control: Git; LFS only for editable source art (`.blend`, `.psd`, …)
- Project layout: game in `Game/`, source art in `SourceArt/Blender`, tools in `Tools/`

## Proposals awaiting a decision
These came from turning the GDD into a buildable plan. Accept, change or reject each, then
move it to *Decisions*.

| Topic (GDD §14) | Proposal | Where it's used |
|---|---|---|
| Slice district | Backstreet block on the Neon Core / Residential Belt seam ("Higashi-Kagerō") | `Docs/VERTICAL_SLICE.md`, `src/world/level.ts` |
| First contract | "Cold Storage": recover a case, discover stolen clinic identity records, choose who gets them | `src/content/coldStorage.ts` |
| First contact | Mori, konbini night manager and syndicate fixer | Slice |
| Starting money | ¥20,000 | `STARTING_MONEY` in `src/game/campaign.ts` |
| Reputation scale | −100…100 per faction. Hostile ≤ −50 < Wary ≤ −15 < Neutral < 15 ≤ Friendly < 50 ≤ Trusted | `standingFromReputation` |
| Heat (slice) | Integer 0–5, set by consequences only; no decay yet | `campaign.ts` |
| Movement speeds | Walk 1.8 / jog 4.2 / sprint 6.8 / crouch 2.0 m/s | `TUNING` in `src/actors/player.ts` |
| Guard sight | 8 m (11 m when alerted), 50° half-angle; crouching cuts range and fill rate | `src/actors/guard.ts` |
| Modular grid | 4 m bay, 3.5 m storey, 0.5 m snap; interiors 4 × 4 m with a 2.6 m ceiling | Asset pipeline |
| Doorway size | 1.2 × 2.4 m exterior, 1.0 × 2.1 m interior (camera clearance) | Asset kit |

## Still open (GDD §14)
Protagonist name, nationality and background; tone; combat balance; world scale; technology
rules; target frame rate and minimum/recommended hardware; task tracker; backup strategy;
asset/plugin budget.
