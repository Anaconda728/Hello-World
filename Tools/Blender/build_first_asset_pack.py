"""NEON TOKYO — build the GDD "First asset pack" as graybox meshes for the game.

GDD section 13 asks for: modular wall / corner / doorway / window, a sidewalk
curb and a road segment, three street props (vending machine, utility box,
sign frame) and a simple interior room kit. This script builds all of them
procedurally at real-world scale and writes:

    Game/public/assets/kit.glb    every mesh, at its own pivot (Z up, metres)
    Game/public/assets/kit.json   manifest: size, materials and collision boxes
    SourceArt/Blender/Exports/FirstAssetPack/NT_FirstAssetPack_Graybox.blend

then re-imports the GLB to prove every piece kept its size.

Usage (any of):
    blender --background --python Tools/Blender/build_first_asset_pack.py -- [--out DIR] [--blend FILE]
    python Tools/Blender/build_first_asset_pack.py [--out DIR] [--blend FILE]   # with `pip install bpy`
    Blender UI > Scripting > open this file > Run Script

Modular grid (see Docs/ASSET_PIPELINE.md):
    facade bay 4.0 m, storey 3.5 m, exterior wall 0.30 m, snap 0.5 m
    interior room 4 x 4 m, ceiling 2.6 m, interior wall 0.15 m
    road surface at Z = 0, sidewalk top at Z = 0.15
Pivots: walls at bottom-left of the outer face (outer face = -Y);
        props at bottom-centre, front = -Y; doors at the hinge.
"""

from __future__ import annotations

import argparse
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import bpy  # noqa: E402

import nt_pipeline as nt  # noqa: E402
from nt_pipeline import AssetSpec, Part, wall_with_openings  # noqa: E402

REPO_ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))

# Grid constants (metres)
BAY = 4.0
STOREY = 3.5
EXT_WALL = 0.30
ROOM = 4.0
CEILING = 2.6
INT_WALL = 0.15


def asset_specs() -> list[AssetSpec]:
    specs: list[AssetSpec] = []
    add = specs.append

    # --- Exterior modular kit -------------------------------------------------
    add(AssetSpec("SM_Tokyo_Wall_Straight_01", "Environment",
                  [Part((0, 0, 0), (BAY, EXT_WALL, STOREY), "M_Concrete")],
                  notes="One facade bay, one storey."))

    add(AssetSpec("SM_Tokyo_Wall_Corner_01", "Environment", [
        # Split so every touching face pair matches exactly (clean closed shell).
        Part((0, 0, 0), (EXT_WALL, EXT_WALL, STOREY), "M_Concrete"),
        Part((EXT_WALL, 0, 0), (1.0, EXT_WALL, STOREY), "M_Concrete"),
        Part((0, EXT_WALL, 0), (EXT_WALL, 1.0, STOREY), "M_Concrete"),
    ], notes="Outer L corner, 1 m legs along +X and +Y."))

    # 1.2 x 2.4 m opening: wider than a real shop door so the third-person
    # camera and capsule pass through comfortably.
    add(AssetSpec("SM_Tokyo_Wall_Doorway_01", "Environment",
                  wall_with_openings(BAY, STOREY, EXT_WALL, "M_Concrete",
                                     [(1.4, 2.6, 0.0, 2.4)]),
                  notes="Walkable doorway; per-part collision keeps the gap open."))

    window = wall_with_openings(BAY, STOREY, EXT_WALL, "M_Concrete", [(1.0, 3.0, 0.9, 2.4)])
    window.append(Part((1.0, 0.12, 0.9), (3.0, 0.18, 2.4), "M_Glass"))
    add(AssetSpec("SM_Tokyo_Wall_Window_01", "Environment", window, collision="bounds",
                  notes="Glass pane inset; collision is the full wall."))

    add(AssetSpec("SM_Tokyo_Sidewalk_Curb_01", "Environment", [
        Part((0, 0, 0), (BAY, 0.2, 0.15), "M_CurbStone"),
        Part((0, 0.2, 0), (BAY, 3.0, 0.15), "M_Concrete_Paving"),
    ], collision="bounds", notes="Curb edge on -Y side faces the road."))

    add(AssetSpec("SM_Tokyo_Road_Segment_01", "Environment",
                  [Part((0, 0, -0.1), (BAY, 7.0, 0.0), "M_Asphalt_Wet")],
                  collision="bounds", notes="Two 3.5 m lanes; markings via decals."))

    # --- Street props -----------------------------------------------------------
    add(AssetSpec("SM_Prop_VendingMachine_01", "Props", [
        Part((-0.5, -0.35, 0.0), (0.5, 0.35, 1.83), "M_Graybox_Prop"),
        Part((-0.42, -0.37, 0.95), (0.42, -0.35, 1.70), "M_Emissive_Display", collides=False),
        Part((-0.30, -0.42, 0.12), (0.30, -0.35, 0.32), "M_Graybox_Trim", collides=False),
    ], collision="bounds", notes="Interactable in the slice (buy a drink)."))

    add(AssetSpec("SM_Prop_UtilityBox_01", "Props", [
        Part((-0.35, -0.25, 0.0), (0.35, 0.25, 0.1), "M_Concrete"),
        Part((-0.3, -0.2, 0.1), (0.3, 0.2, 1.2), "M_Graybox_Metal"),
    ], collision="bounds"))

    add(AssetSpec("SM_Prop_SignFrame_01", "Props", [
        Part((-0.04, -0.3, 2.6), (0.04, 0.0, 2.7), "M_Graybox_Metal"),
        Part((-0.04, -0.3, 5.8), (0.04, 0.0, 5.9), "M_Graybox_Metal"),
        Part((-0.08, -0.9, 2.5), (0.08, -0.3, 6.0), "M_Graybox_Metal"),
        Part((-0.09, -0.86, 2.55), (-0.08, -0.34, 5.95), "M_Emissive_Sign", collides=False),
        Part((0.08, -0.86, 2.55), (0.09, -0.34, 5.95), "M_Emissive_Sign", collides=False),
    ], collision="bounds",
        notes="Vertical blade sign; pivot on the wall surface, projects along -Y."))

    # --- Interior room kit ------------------------------------------------------
    add(AssetSpec("SM_Int_Floor_01", "Interiors",
                  [Part((0, 0, -0.1), (ROOM, ROOM, 0.0), "M_Int_Floor")],
                  collision="bounds"))
    add(AssetSpec("SM_Int_Wall_01", "Interiors",
                  [Part((0, 0, 0), (ROOM, INT_WALL, CEILING), "M_Int_Wall")]))
    add(AssetSpec("SM_Int_Wall_Doorway_01", "Interiors",
                  wall_with_openings(ROOM, CEILING, INT_WALL, "M_Int_Wall",
                                     [(1.5, 2.5, 0.0, 2.1)]),
                  notes="1.0 x 2.1 m opening fits SM_Int_Door_01."))
    add(AssetSpec("SM_Int_Ceiling_01", "Interiors",
                  [Part((0, 0, 0), (ROOM, ROOM, 0.1), "M_Int_Ceiling")],
                  collision="bounds", notes=f"Place at Z = {CEILING} m."))
    add(AssetSpec("SM_Int_Door_01", "Interiors", [
        Part((0.0, -0.02, 0.0), (0.98, 0.02, 2.08), "M_Int_Door"),
        Part((0.82, -0.07, 0.95), (0.92, -0.02, 1.0), "M_Graybox_Metal", collides=False),
    ], collision="bounds", notes="Pivot on hinge (X = 0) so BP_Interactable_Door can rotate it."))
    add(AssetSpec("SM_Int_Bed_01", "Interiors", [
        Part((-0.5, -1.0, 0.0), (0.5, 0.95, 0.35), "M_Int_Wood"),
        Part((-0.48, -0.98, 0.35), (0.48, 0.93, 0.5), "M_Int_Fabric"),
        Part((-0.5, 0.95, 0.0), (0.5, 1.0, 0.35), "M_Int_Wood"),
        Part((-0.5, 0.95, 0.35), (0.5, 1.0, 0.9), "M_Int_Wood"),
    ], collision="bounds"))
    add(AssetSpec("SM_Int_Desk_01", "Interiors", [
        Part((-0.6, -0.35, 0.70), (0.6, 0.35, 0.74), "M_Int_Wood"),
        Part((-0.58, -0.33, 0.0), (-0.53, -0.28, 0.70), "M_Graybox_Metal"),
        Part((0.53, -0.33, 0.0), (0.58, -0.28, 0.70), "M_Graybox_Metal"),
        Part((-0.58, 0.28, 0.0), (-0.53, 0.33, 0.70), "M_Graybox_Metal"),
        Part((0.53, 0.28, 0.0), (0.58, 0.33, 0.70), "M_Graybox_Metal"),
    ], collision="bounds"))
    add(AssetSpec("SM_Int_Terminal_01", "Interiors", [
        Part((-0.1, -0.08, 0.0), (0.1, 0.08, 0.02), "M_Graybox_Metal"),
        Part((-0.02, -0.01, 0.02), (0.02, 0.03, 0.12), "M_Graybox_Metal"),
        Part((-0.28, -0.03, 0.12), (0.28, 0.01, 0.46), "M_Graybox_Metal"),
        Part((-0.26, -0.035, 0.14), (0.26, -0.03, 0.44), "M_Emissive_Display", collides=False),
    ], collision="bounds", notes="The apartment terminal from the vertical slice; sits on SM_Int_Desk_01."))
    return specs


def parse_args() -> argparse.Namespace:
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    # In the Blender UI sys.argv belongs to Blender itself: ignore it.
    if bpy.app.background is False and "--" not in sys.argv:
        argv = []
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--out", default=os.path.join(REPO_ROOT, "Game", "public", "assets"),
                    help="Where kit.glb and kit.json go")
    ap.add_argument("--blend", default=os.path.join(
        REPO_ROOT, "SourceArt", "Blender", "Exports", "FirstAssetPack", "NT_FirstAssetPack_Graybox.blend"),
        help="Where to save the graybox .blend")
    ap.add_argument("--no-validate", action="store_true", help="Skip the GLB round-trip check")
    return ap.parse_args(argv)


def r(v: float) -> float:
    return round(float(v), 4)


def main() -> int:
    args = parse_args()
    specs = asset_specs()

    problems = [p for s in specs for p in nt.validate_name(s.name)]
    if problems:
        print("\n".join(problems))
        return 1

    nt.reset_scene()
    scene = bpy.context.scene
    meshes, manifest = [], {"version": 1, "units": "metres", "up": "Z", "assets": {}}

    for spec in specs:
        coll = bpy.data.collections.new(spec.name)
        scene.collection.children.link(coll)
        mesh_obj = nt.build_mesh_object(spec, coll)
        ucx = nt.build_collision(spec, coll)
        meshes.append((spec, mesh_obj, ucx))
        lo, hi = spec.bounds()
        manifest["assets"][spec.name] = {
            "category": spec.category,
            "bounds": [[r(v) for v in lo], [r(v) for v in hi]],
            "materials": [m.name for m in mesh_obj.data.materials],
            "collision": [[[r(v) for v in a], [r(v) for v in b]] for a, b in nt.collision_boxes(spec)],
            "notes": spec.notes,
        }
        print(f"[NT] built {spec.name:<28} {tuple(round(v, 3) for v in spec.size())} m  boxes={len(ucx)}")

    glb = os.path.join(args.out, "kit.glb")
    nt.export_glb([m for _, m, _ in meshes], glb)
    with open(os.path.join(args.out, "kit.json"), "w", encoding="utf-8") as f:
        f.write('{"version": 1, "units": "metres", "up": "Z", "assets": {\n')
        f.write(",\n".join(f"  {json.dumps(k)}: {json.dumps(v)}" for k, v in manifest["assets"].items()))
        f.write("\n}}\n")
    print(f"[NT] wrote {os.path.relpath(glb, REPO_ROOT)} ({os.path.getsize(glb) // 1024} KB) + kit.json")

    # Lay pieces out in a row in the .blend so they are easy to inspect.
    cursor_x = 0.0
    for spec, mesh_obj, ucx in meshes:
        lo, hi = spec.bounds()
        for o in (mesh_obj, *ucx):
            o.location.x += cursor_x - lo.x
        cursor_x += (hi.x - lo.x) + 1.0
    os.makedirs(os.path.dirname(args.blend), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=args.blend)
    print(f"[NT] saved {os.path.relpath(args.blend, REPO_ROOT)}")

    if args.no_validate:
        return 0

    nt.reset_scene()
    sizes = nt.measure_glb(glb)
    failures = 0
    for spec in specs:
        got, want = sizes.get(spec.name), spec.size()
        # Blender's glTF importer assumes Y-up files and swaps Y/Z; our file is Z-up on purpose.
        if got is not None:
            got = got.__class__((got.x, got.z, got.y))
        if got is None or any(abs(got[i] - want[i]) > 1e-3 for i in range(3)):
            failures += 1
            print(f"[NT] FAIL {spec.name}: expected {tuple(want)}, got {got and tuple(got)}")
    print(f"[NT] round-trip check: {len(specs) - failures}/{len(specs)} assets OK")
    return 1 if failures else 0


if __name__ == "__main__":
    code = main()
    if bpy.app.background:
        sys.exit(code)
