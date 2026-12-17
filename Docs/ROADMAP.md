# Roadmap

Milestones and exit criteria are from GDD §11, adapted to the browser build (see
`PROJECT_NOTES.md`, "Engine"). Rule: **don't start the next milestone until the current one's
exit check passes.**

## M0 — Project setup ✅
- [x] Repo layout, `.gitignore`, `.gitattributes` (LFS only for editable source art)
- [x] GDD in Markdown (`Docs/GDD.md`)
- [x] Game project: Vite + TypeScript + Three.js (`Game/`), unit tests (vitest)
- [x] Blender pipeline: naming, collision boxes, world UVs, GLB preset (`Tools/Blender/nt_pipeline.py`)
- [x] First asset pack generated and round-trip verified at correct scale (17/17)
- [x] The kit loads in the game at correct scale and orientation (Z-up, metres)
- **Exit:** a test mesh imports at correct scale; the project runs from a clean checkout. ✔

## M1 — Movement prototype ✅ (pending a feel pass on real hardware)
- [x] Walk / jog / sprint / crouch / jump; over-the-shoulder camera with wall pull-in
- [x] Collision: move-and-slide, step-up, no tunnelling
- [x] Interaction contract (`Interactable`) with tap and hold, prompt UI
- [x] Keyboard + mouse and gamepad
- [ ] Tune feel on the dev PC: speeds, camera distance, sensitivity (`TUNING` in `player.ts`)
- **Exit:** movement and one interaction feel reliable in a graybox street.

## M2 — Neighbourhood slice ✅ (graybox)
- [x] Higashi-Kagerō block: apartment, YoruMart, Kagerō Storage, clinic, street
- [x] Procedural materials (concrete, wet asphalt, paving, tatami), fictional signs
- [x] Night lighting (pooled point lights), rain on/off, fog, optional bloom
- [ ] Profile on the dev PC and record the frame rate here (`F3` shows fps and draw calls)
- **Exit:** the block can be navigated at a stable target frame rate.

## M3 — First NPC loop ✅
- [x] Campaign state: money, per-faction reputation, flags, heat, consequences
- [x] Mori with branching dialogue; attendant, courier, Dr. Ishida, two locals
- [x] Guard: patrol, sight cone, suspicion meter, investigate, catch, alarm response
- [x] Consequence toasts, journal
- **Exit:** approach, interact, receive a lead, see a state change. ✔

## M4 — Vehicle loop
- [ ] One compact car: enter/exit via `Interactable`, arcade handling, camera
- [ ] Vehicle definition (handling, audio, damage placeholder, ownership)
- [ ] Park and retrieve; a short test route (needs a second street)
- **Exit:** a short route can be driven repeatedly without major physics or camera defects.

## M5 — First contract ✅
- [x] Data-driven missions (`MissionSystem`); "Cold Storage" in `src/content/coldStorage.ts`
- [x] Four approaches and three outcomes wired in the level
- [x] Save system (local storage): campaign + mission state; failure → retry
- [x] Unit tests for campaign/mission/collision/guard; automated playtest of all routes
- **Exit:** the mission can start, progress, complete/fail, reward, and save state. ✔

## M6 — Vertical slice (in progress)
- [x] Apartment → street → contact → job → return; slice-end summary
- [x] Procedural audio palette: rain, street hum, konbini chime, footsteps, alarm
- [ ] Vehicle leg (M4)
- [ ] One music cue; real character models from Blender (replace capsule figures)
- [ ] Outside playtest: time it (target 10–20 min) and collect notes
- **Exit:** a coherent 10–20 minute experience that shows the game's identity.
