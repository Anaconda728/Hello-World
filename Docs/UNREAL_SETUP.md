# Unreal setup — from clean checkout to M1 graybox

The repo already contains a C++ project at `UnrealProject/NeonTokyo/` (`.uproject`, config,
gameplay module). There is no Content yet: binary `.uasset`s are made in the editor. This
replaces GDD §13 step "Create a Games project using the Third Person template". Instead you
open this project and *add* the Third Person content pack, so the C++ framework and the
template's mannequin and animations end up in one place.

## 0. Prerequisites (Windows)

- Unreal Engine 5, current stable, from the Epic Games Launcher. **Write the exact version in
  `Docs/PROJECT_NOTES.md`** and don't upgrade mid-milestone.
- Visual Studio 2022 with the *Game development with C++* workload (and the components the
  UE release notes list for your engine version), or JetBrains Rider.
- Git + Git LFS (`git lfs install` once per machine). `.gitattributes` already routes
  `.uasset`, `.umap`, `.blend`, `.fbx` and textures through LFS.
- Blender (current stable) for `Tools/Blender`.

## 1. Open the project

1. Right-click `UnrealProject/NeonTokyo/NeonTokyo.uproject` and choose **Switch Unreal Engine
   version…**, then pick your install. This writes `EngineAssociation`; commit that change.
2. Right-click again and choose **Generate Visual Studio project files**.
3. Open `NeonTokyo.sln`, set configuration **Development Editor**, and build `NeonTokyo`.
   (Or double-click the `.uproject` and accept the "rebuild modules" prompt.)
4. If the build fails, the first suspects are engine-version API drift. The code targets
   UE 5.4+; tell Claude the exact compiler errors and the engine version.

## 2. Add the Third Person content

Content Browser → **Add** → **Add Feature or Content Pack** → **Blueprint › Third Person** →
Add to Project. You get the mannequin (`SKM_Manny`/`SKM_Quinn`), its animation Blueprint, and
the input assets (`IA_Move`, `IA_Look`, `IA_Jump`, `IMC_Default`; names vary slightly between
engine versions). Reuse those.

## 3. Input actions

In `Content/NeonTokyo/Core/Input/`, create the missing Input Actions and add them to
`IMC_Default` (move the template's IMC here too, or reference it where it is):

| Asset | Value type | Keyboard / mouse | Gamepad |
|---|---|---|---|
| `IA_Move` (template) | Axis2D | WASD | Left stick |
| `IA_Look` (template) | Axis2D | Mouse XY | Right stick |
| `IA_Jump` (template) | Digital | Space | Face bottom |
| `IA_Sprint` | Digital | Left Shift (hold) | Left stick click |
| `IA_Walk` | Digital | Left Alt (hold) | — (stick deflection walks) |
| `IA_Crouch` | Digital | C / Left Ctrl | Face right |
| `IA_Interact` | Digital | E | Face left |

## 4. Gameplay Blueprints (`Content/NeonTokyo/Core/`)

1. **BP_NTCharacter**, parent `NTCharacter`: Mesh = `SKM_Manny` (or Quinn), Anim Class = the
   template's animation Blueprint (`ABP_Unarmed` or `ABP_Manny`, depending on engine version), mesh location Z −96 and rotation Z −90 (same as the template
   character). In Class Defaults › Input assign the seven `IA_*`.
2. **BP_NTPlayerController**, parent `NTPlayerController`: *Default Mapping Context* =
   `IMC_Default`.
3. **BP_NTGameMode**, parent `NTGameMode`: Default Pawn = `BP_NTCharacter`, Player Controller =
   `BP_NTPlayerController`. Then in `Config/DefaultEngine.ini` set `GlobalDefaultGameMode` to
   `/Game/NeonTokyo/Core/BP_NTGameMode.BP_NTGameMode_C`.
4. **WBP_InteractionPrompt**: on construct, get the owning pawn's `Interaction` component and
   bind **On Focus Changed**. Show the `Prompt` text when `NewFocus` is valid, hide it
   otherwise. Add it to the viewport from `BP_NTPlayerController` BeginPlay.

## 5. Graybox map `L_Test_Blockout`

1. File → New Level → **Basic**; save as `Content/NeonTokyo/Maps/L_Test_Blockout`. Uncomment the
   two map lines in `Config/DefaultEngine.ini`.
2. Import the asset pack: run `Tools/Blender/build_first_asset_pack.py` (see
   `Docs/ASSET_PIPELINE.md`), then drag `SourceArt/Blender/Exports/FirstAssetPack/*/*.fbx` into
   `Content/NeonTokyo/Environment/Graybox/`. In the FBX dialog keep **Import Uniform Scale 1.0**,
   untick **Generate Missing Collision** (UCX hulls are included) and **Combine Meshes**.
3. Turn on grid snap at **50 cm** and rotation snap at 90°. Every piece is built on a
   400 cm facade bay / 350 cm storey grid, so walls click together.
4. Build the GDD's first block: a road and sidewalk run, two or three facades, one
   `SM_Tokyo_Wall_Doorway_01` into a 4 × 4 m room made from the `SM_Int_*` kit, the vending
   machine, and a Directional Light + Sky Atmosphere + Exponential Height Fog for a night look.
5. Add one interactable: a Blueprint child of `NTInteractableActor` with `SM_Int_Terminal_01`
   as its mesh, *Prompt* = "Check job board", *Interaction Type* = `Interaction.Terminal`. In
   **On Interacted**, Print String and call *Get Game Instance → NTCampaignSubsystem → Set
   Flag* (`Flag.Slice.CheckedTerminal`).
6. Play. Walk to the terminal, see the prompt, press E, then open the console with `` ` `` and
   run `NTDump`. The flag should be listed. **That is the M1 exit check.**

## 6. Profile before adding anything expensive

GDD §13: profile the graybox on the real development PC. `stat fps`, `stat unit`, `stat gpu`,
and `ProfileGPU` (Ctrl+Shift+,). Write the numbers in `Docs/PROJECT_NOTES.md`.
