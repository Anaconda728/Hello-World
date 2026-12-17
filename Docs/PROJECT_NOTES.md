# Project notes

## Engine version
Not selected yet. Record the exact installed Unreal Engine 5 version here (e.g. `5.x.y`) and
commit the `EngineAssociation` change in `NeonTokyo.uproject` at the same time.

## Blender version
Pipeline scripts verified headless with Blender **5.3.1** (`bpy` module). Record the desktop
version you model with here.

## Target hardware
To be confirmed from the development PC specifications. Add graybox profiling results
(`stat unit` frame times) here after M1.

## Current milestone
**M0 (Project setup), in progress.** See `Docs/ROADMAP.md`.

## Decisions (from GDD v0.1)
- Era: 2070–2080
- Visual direction: grounded realism blended with heightened cyberpunk
- Protagonist: former military operative entering Tokyo's criminal world
- World: large open world with explorable interiors, built district by district
- Platform: PC first; consoles considered later
- Production: solo-led with AI assistance
- Source control: Git + Git LFS (`.gitattributes` in repo root)
- Project layout: C++ project at `UnrealProject/NeonTokyo`, source art in `SourceArt/Blender`

## Proposals awaiting a decision
These came from turning the GDD into a buildable plan. Accept, change or reject each, then
move it to *Decisions*.

| Topic (GDD §14) | Proposal | Where it's used |
|---|---|---|
| Slice district | Backstreet block on the Neon Core / Residential Belt seam ("Higashi-Kagerō") | `Docs/VERTICAL_SLICE.md` |
| First contract | "Cold Storage": recover a case, discover stolen clinic identity records, choose who gets them | `Docs/VERTICAL_SLICE.md`, gameplay tags |
| First contact | Mori, konbini night manager and syndicate fixer | Slice |
| Starting money | ¥20,000 | `UNTCampaignSubsystem::StartingMoney` |
| Reputation scale | −100…100 per faction. Hostile ≤ −50 < Wary ≤ −15 < Neutral < 15 ≤ Friendly < 50 ≤ Trusted | `UNTCampaignSubsystem` |
| Heat (slice) | Integer 0–5, set by consequences only; no decay yet | `UNTCampaignSubsystem` |
| Movement speeds | Walk 180 / jog 420 / sprint 680 / crouch 200 cm/s | `ANTCharacter` (tune in BP) |
| Modular grid | 4 m bay, 3.5 m storey, 0.5 m snap; interiors 4 × 4 m with a 2.6 m ceiling | Asset pipeline |
| Doorway size | 1.2 × 2.4 m exterior, 1.0 × 2.1 m interior (camera clearance) | Asset kit |

## Still open (GDD §14)
Protagonist name, nationality and background; tone; combat balance; world scale; technology
rules; target frame rate and minimum/recommended hardware; task tracker; backup strategy;
asset/plugin budget.
