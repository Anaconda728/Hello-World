# NEON TOKYO

*An open-world cyberpunk crime RPG set in a reimagined Tokyo, 2070–2080.*
Unreal Engine 5 + Blender · PC first · solo-led with AI assistance · **status: M0 (project setup)**

![Graybox kit assembled into a street, rendered from the generated Blender file](Docs/Images/graybox_kit_preview.jpg)

## Where things are

| Path | What |
|---|---|
| [`Docs/GDD.md`](Docs/GDD.md) | Game Design Document v0.1, the source of truth for design |
| [`Docs/ROADMAP.md`](Docs/ROADMAP.md) | Milestones M0–M6 with checklists and exit criteria |
| [`Docs/VERTICAL_SLICE.md`](Docs/VERTICAL_SLICE.md) | "Cold Storage", the first contract designed in detail (proposal) |
| [`Docs/UNREAL_SETUP.md`](Docs/UNREAL_SETUP.md) | Clean checkout → playable graybox, step by step |
| [`Docs/ASSET_PIPELINE.md`](Docs/ASSET_PIPELINE.md) | Blender → Unreal rules, kit dimensions, FBX preset |
| [`Docs/PROJECT_NOTES.md`](Docs/PROJECT_NOTES.md) | Versions, hardware, decisions, and **proposals awaiting a decision** |
| `UnrealProject/NeonTokyo/` | The UE5 C++ project (`NeonTokyo.uproject`) |
| `Tools/Blender/` | Pipeline scripts: build + export + verify the asset kit |
| `SourceArt/Blender/` | Editable `.blend` source files (LFS); `Exports/` holds generated FBX |

## Quick start

```bash
git lfs install            # once per machine
# 1. Generate the graybox kit (Blender on PATH, or `pip install bpy` and use python):
blender --background --python Tools/Blender/build_first_asset_pack.py
# 2. Open UnrealProject/NeonTokyo/NeonTokyo.uproject and follow Docs/UNREAL_SETUP.md
```

## Gameplay framework (C++ module `NeonTokyo`)

| Class | Role | GDD |
|---|---|---|
| `ANTCharacter` | Third-person locomotion (walk/jog/sprint/crouch/jump) using Enhanced Input | §6 |
| `INTInteractable` | The single interaction contract: doors, vendors, terminals, NPCs, vehicles | §6 |
| `UNTInteractionComponent` | Picks the best interactable in view and drives the prompt widget | §6 |
| `ANTInteractableActor` | Base for simple Blueprint interactables (prompt, type, required flag, single use) | §6 |
| `UNTCampaignSubsystem` | Money, per-faction reputation (no global morality), world flags, heat | §5, §7 |
| `FNTConsequences` | One struct for "what a decision changes" | §8 |
| `UNTMissionDefinition` | Data asset mirroring the GDD mission template | §8 |
| `UNTMissionSubsystem` | Mission state machine: start → approach → objectives → outcome / fail → retry | §8 |
| `UNTCheatManager` | Console commands (`NTDump`, `NTRep`, `NTResolve`…) to test systems before UI | — |

Gameplay tags (factions, interaction types, approaches, slice mission/flags) are in
`UnrealProject/NeonTokyo/Config/DefaultGameplayTags.ini`.

## Ground rules (from the GDD)

1. Prove one loop before expanding: one block, then one neighbourhood.
2. Data in Data Assets and tags, not scattered through graphs.
3. Profile on the real dev PC before adding expensive effects.
4. Fictional brands only. No unlicensed logos.
5. A milestone is done when its exit check passes, not when its features exist.
