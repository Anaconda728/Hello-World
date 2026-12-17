# Changelog

Engine, library and asset-pipeline changes go here (GDD §10).

## 2026-12-17 — Browser build, playable slice
- **Engine change:** dropped Unreal Engine 5 (too heavy for the dev PC). The game is now a
  browser game in `Game/`: TypeScript 7, Three.js 0.187, Vite 8, vitest 5. Removed
  `UnrealProject/` and `Docs/UNREAL_SETUP.md`.
- Blender pipeline exports one `kit.glb` + `kit.json` manifest (bounds, materials, collision
  boxes) to `Game/public/assets/` instead of per-asset FBX. Round trip 17/17.
- Playable "Cold Storage" slice: four approaches, three outcomes, guard with sight cone,
  failure and retry, dialogue, journal, autosave, slice-end summary, procedural audio.
- Unit tests (26) and an automated Playwright playtest of three routes.
- `.gitattributes`: LFS now only for editable source art; runtime assets are plain blobs.

## 2026-12-17 — M0 bootstrap
- Imported GDD v0.1 as `Docs/GDD.md`; added roadmap, setup guide, pipeline doc, slice design.
- Fixed starter `.gitignore` / `PROJECT_NOTES.md` (they contained literal `\n` and did nothing).
- Added the Blender pipeline (`Tools/Blender`) and the procedural first asset pack.
  Verified headless with Blender 5.3.1.
