# Blender → game asset pipeline

Implements GDD §10's asset pipeline for the browser build (glTF/GLB instead of FBX → Unreal).
All rules are encoded in `Tools/Blender/nt_pipeline.py`. Change them there and here together.

## Run the first asset pack

```bash
# From the repo root, with Blender on PATH:
blender --background --python Tools/Blender/build_first_asset_pack.py
# or inside Blender: Scripting tab → Open → build_first_asset_pack.py → Run Script
# or without a Blender install:  pip install bpy  &&  python Tools/Blender/build_first_asset_pack.py
```

Output:

- `Game/src/assets/kit.glb`: every asset as a named mesh (≈50 KB). Committed; Vite
  bundles it into the game's JavaScript.
- `Game/src/assets/kit.json`: manifest with each asset's bounds, material slots and
  collision boxes. The game builds its collision from this, not from the meshes.
- `SourceArt/Blender/Exports/FirstAssetPack/NT_FirstAssetPack_Graybox.blend`: every piece
  laid out in a row for inspection (git-ignored, because it is regenerated).

The script ends with a **round-trip check**: it re-imports the GLB and confirms every
asset's size in metres matches the spec. Last run: **17/17 OK**, and every mesh is a closed,
manifold shell.

## The kit (17 assets)

| Asset | Size (m, X × Y × Z) | Collision | Notes |
|---|---|---|---|
| `SM_Tokyo_Wall_Straight_01` | 4.0 × 0.3 × 3.5 | 1 box | One facade bay, one storey |
| `SM_Tokyo_Wall_Corner_01` | 1.0 × 1.0 × 3.5 | 3 boxes | Outer L corner |
| `SM_Tokyo_Wall_Doorway_01` | 4.0 × 0.3 × 3.5 | 5 boxes | 1.2 × 2.4 m opening, walkable |
| `SM_Tokyo_Wall_Window_01` | 4.0 × 0.3 × 3.5 | full wall | 2.0 × 1.5 m window, sill 0.9 m, inset glass |
| `SM_Tokyo_Sidewalk_Curb_01` | 4.0 × 3.0 × 0.15 | bounds | Curb edge on −Y faces the road |
| `SM_Tokyo_Road_Segment_01` | 4.0 × 7.0 × 0.1 | bounds | Two 3.5 m lanes, top at Z = 0 |
| `SM_Prop_VendingMachine_01` | 1.0 × 0.77 × 1.83 | bounds | Emissive display slot |
| `SM_Prop_UtilityBox_01` | 0.7 × 0.5 × 1.2 | bounds | |
| `SM_Prop_SignFrame_01` | 0.18 × 0.9 × 3.5 | bounds | Vertical blade sign hung 2.5–6.0 m up; pivot at the wall face, ground level |
| `SM_Int_Floor_01` | 4.0 × 4.0 × 0.1 | bounds | Top at Z = 0 |
| `SM_Int_Wall_01` | 4.0 × 0.15 × 2.6 | 1 box | |
| `SM_Int_Wall_Doorway_01` | 4.0 × 0.15 × 2.6 | 5 boxes | 1.0 × 2.1 m opening |
| `SM_Int_Ceiling_01` | 4.0 × 4.0 × 0.1 | bounds | Place at Z = 2.6 |
| `SM_Int_Door_01` | 0.98 × 0.09 × 2.08 | bounds | Pivot on the hinge |
| `SM_Int_Bed_01` | 1.0 × 2.0 × 0.9 | bounds | |
| `SM_Int_Desk_01` | 1.2 × 0.7 × 0.74 | bounds | |
| `SM_Int_Terminal_01` | 0.56 × 0.16 × 0.46 | bounds | The slice's job-board terminal |

## Conventions

**Scale and grid.** Metric, 1 Blender unit = 1 m = 1 game unit. Z is up in both Blender and
the game (the GLB is exported without the usual Y-up conversion). Facade bay 4.0 m,
storey 3.5 m, exterior wall 0.30 m, interior room 4 × 4 m, ceiling 2.6 m, interior wall 0.15 m.
Snap to 0.5 m. Road surface at Z = 0, sidewalk top at Z = 0.15.

**Pivots.** Walls: bottom-left corner of the outer face, with the outer face pointing −Y.
Props: bottom centre, front facing −Y. Doors: on the hinge.

**Naming.** `SM_<Area>_<Thing>_<NN>`, PascalCase parts, two-digit variant
(`SM_Tokyo_AlleyWall_01`). The build fails on a bad name. Other prefixes follow the GDD table
(`M_`, `T_`, `A_`, `S_`, `L_`, `SK_`).

**Collision.** Simple boxes. In the .blend they are visible as `UCX_<MeshName>_<NN>` objects;
they are not exported to the GLB but written to `kit.json`. Pieces with openings get one box
per solid part so the gap stays walkable. The game's collision is axis-aligned, so place kit
pieces at 0/90/180/270°.

**UVs.** World-scale box projection: 1 UV tile = 1 m. Any tiling material (`M_Concrete`,
`M_Asphalt_Wet`) lines up across pieces without per-asset UV work. Hero assets get proper
unwraps and trim sheets later.

**Materials.** Slots are named with final material names (`M_Concrete`, `M_Asphalt_Wet`,
`M_Glass`, `M_Emissive_Sign`…). The game ignores the GLB's materials and swaps in its own by
slot name (`Game/src/world/materials.ts`), so restyling never needs a re-export.

## GLB export preset (`GLB_PRESET`)

| Setting | Value |
|---|---|
| Format | glTF binary (`.glb`) |
| Selected objects only | ✔ (render meshes only; collision goes to the manifest) |
| +Y up | **off** (keep Blender's Z-up; the game is Z-up too) |
| Apply modifiers | ✔ |
| UVs / normals | ✔ / ✔ |
| Materials | export (slot names are what the game reads) |
| Custom properties (extras) | ✔ |
| Animations | off (static kit) |

## Using an asset in the game

`loadKit()` in `Game/src/world/kit.ts` loads the bundled GLB and manifest. In `level.ts`,
`B.asset("SM_Tokyo_Wall_Window_01", { pos: [x, y, z], rot: 90 })` places a piece, merges it into the
static batch for its material, and adds its collision boxes.

## Hand-modelled assets

Model at real scale in `SourceArt/Blender/<Category>/`, save the `.blend` (it is the source
of truth and goes through LFS), then export with the same preset from a script:

```python
import sys; sys.path.insert(0, "Tools/Blender")
import bpy, nt_pipeline as nt
objs = [o for o in bpy.context.selected_objects]
nt.export_glb(objs, "Game/src/assets/SM_Prop_Thing_01.glb")
```
