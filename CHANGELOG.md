# Changelog

Engine version changes, plugins and asset-pipeline changes go here (GDD §10).

## 2026-12-17 — M0 bootstrap
- Imported GDD v0.1 as `Docs/GDD.md`; added roadmap, setup guide, pipeline doc, slice design.
- Fixed starter `.gitignore` / `PROJECT_NOTES.md` (they contained literal `\n` and did nothing).
- Added Git LFS rules for Unreal and Blender binaries.
- Added the Unreal C++ project `UnrealProject/NeonTokyo` (engine version not yet pinned).
  Modules: `NeonTokyo`. Plugins: EnhancedInput.
- Added the Blender pipeline (`Tools/Blender`) and the procedural first asset pack.
  Verified headless with Blender 5.3.1.
