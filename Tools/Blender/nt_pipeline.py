"""NEON TOKYO — shared Blender-to-game pipeline helpers.

Everything the GDD (section 10, asset pipeline) asks for lives here so every
export uses the same settings:

* metric units, 1 Blender unit = 1 metre = 1 game unit, Z up in both;
* asset naming prefixes (SM_, M_, ...);
* world-scale box-projected UVs (1 UV tile = 1 m) so tiling materials line up;
* simple box collision per asset (written to the kit manifest, and also built
  as ``UCX_<MeshName>_NN`` objects so it is visible in the .blend);
* one documented glTF export preset (``GLB_PRESET``);
* a round-trip check that re-imports the GLB and verifies every size.

Works in Blender's UI (Scripting tab), headless ``blender --background
--python ...`` and with the ``bpy`` pip module.
"""

from __future__ import annotations

import math
import os
import re
from dataclasses import dataclass, field

import bmesh
import bpy
from mathutils import Vector

# ---------------------------------------------------------------------------
# Conventions
# ---------------------------------------------------------------------------

#: Asset prefixes from the GDD naming table.
PREFIXES = {
    "SM_": "Static mesh",
    "SK_": "Skeletal mesh",
    "M_": "Material",
    "MI_": "Material instance",
    "T_": "Texture",
    "BP_": "Blueprint actor",
    "WBP_": "Widget",
    "A_": "Animation",
    "S_": "Sound",
    "L_": "Map",
}

#: SM_<Area>_<Thing>_<NN>; area/thing segments are PascalCase words.
STATIC_MESH_NAME = re.compile(r"^SM_[A-Z][A-Za-z0-9]*(_[A-Z][A-Za-z0-9]*)+_\d{2}$")

#: glTF export preset. Keep this in sync with Docs/ASSET_PIPELINE.md.
#: export_yup=False keeps Blender's Z-up axes: the game also runs Z-up, so a
#: coordinate in Blender is the same coordinate in the game.
GLB_PRESET = dict(
    export_format="GLB",
    use_selection=True,
    export_yup=False,
    export_apply=True,
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_extras=True,
    export_animations=False,
)


def validate_name(name: str) -> list[str]:
    """Return a list of naming problems for a static-mesh asset name."""
    problems = []
    if not name.startswith("SM_"):
        problems.append(f"{name}: static meshes must start with SM_")
    elif not STATIC_MESH_NAME.match(name):
        problems.append(
            f"{name}: expected SM_<Area>_<Thing>_<NN> (PascalCase parts, 2-digit variant)"
        )
    return problems


def setup_scene_units(scene: bpy.types.Scene | None = None) -> None:
    """Metric, 1 BU = 1 m, Z up — the GDD's 'consistent real-world scale'."""
    scene = scene or bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    scene.unit_settings.length_unit = "METERS"


def reset_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    setup_scene_units()


# ---------------------------------------------------------------------------
# Geometry
# ---------------------------------------------------------------------------

Vec3 = tuple[float, float, float]


@dataclass
class Part:
    """An axis-aligned box: the building block of every graybox asset."""

    lo: Vec3
    hi: Vec3
    material: str
    collides: bool = True


@dataclass
class AssetSpec:
    name: str
    category: str  # Exports sub-folder: Environment, Props, Interiors, ...
    parts: list[Part]
    #: "parts"  -> one UCX box per colliding part (keeps doorways walkable)
    #: "bounds" -> a single UCX box around all colliding parts
    collision: str = "parts"
    notes: str = ""
    tags: list[str] = field(default_factory=list)

    def bounds(self) -> tuple[Vector, Vector]:
        lo = Vector((min(p.lo[i] for p in self.parts) for i in range(3)))
        hi = Vector((max(p.hi[i] for p in self.parts) for i in range(3)))
        return lo, hi

    def size(self) -> Vector:
        lo, hi = self.bounds()
        return hi - lo


def _add_box(bm: bmesh.types.BMesh, lo: Vec3, hi: Vec3, mat_index: int) -> None:
    (x0, y0, z0), (x1, y1, z1) = lo, hi
    if not (x1 > x0 and y1 > y0 and z1 > z0):
        raise ValueError(f"degenerate box {lo} -> {hi}")
    v = [bm.verts.new(c) for c in (
        (x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0),
        (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1),
    )]
    # Wound counter-clockwise seen from outside -> outward normals.
    for idx in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4),
                (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        f = bm.faces.new([v[i] for i in idx])
        f.material_index = mat_index


def _remove_shared_faces(bm: bmesh.types.BMesh) -> None:
    """Delete pairs of coincident faces left where two boxes touch exactly.

    Must run *before* ``remove_doubles``: welding first fuses each pair into a
    single internal face that can no longer be told apart from a real one.
    """
    def key(f):
        return frozenset(tuple(round(c, 5) for c in v.co) for v in f.verts)

    seen: dict[frozenset, bmesh.types.BMFace] = {}
    doomed = []
    for f in bm.faces:
        k = key(f)
        if k in seen:
            doomed.extend((f, seen.pop(k)))
        else:
            seen[k] = f
    if doomed:
        bmesh.ops.delete(bm, geom=doomed, context="FACES_ONLY")
        loose = [v for v in bm.verts if not v.link_faces]
        if loose:
            bmesh.ops.delete(bm, geom=loose, context="VERTS")


def _world_box_uvs(bm: bmesh.types.BMesh) -> None:
    """Box-project UVs in world metres (1 UV tile = 1 m) per face normal."""
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for loop in f.loops:
            c = loop.vert.co
            if ax == 0:      # X-facing: U along Y, V along Z
                u, w = (c.y if n.x > 0 else -c.y), c.z
            elif ax == 1:    # Y-facing: U along X, V along Z
                u, w = (-c.x if n.y > 0 else c.x), c.z
            else:            # Z-facing: U along X, V along Y
                u, w = c.x, (c.y if n.z > 0 else -c.y)
            loop[uv].uv = (u, w)


def get_material(name: str) -> bpy.types.Material:
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name)
        # Stable per-name graybox colour so pieces are readable in viewport/preview.
        h = (sum(ord(ch) * (i + 1) for i, ch in enumerate(name)) % 360) / 360.0
        import colorsys
        r, g, b = colorsys.hsv_to_rgb(h, 0.25, 0.55)
        mat.diffuse_color = (r, g, b, 1.0)
    return mat


def build_mesh_object(spec: AssetSpec, collection: bpy.types.Collection) -> bpy.types.Object:
    materials: list[str] = []
    for p in spec.parts:
        if p.material not in materials:
            materials.append(p.material)

    bm = bmesh.new()
    for p in spec.parts:
        _add_box(bm, p.lo, p.hi, materials.index(p.material))
    _remove_shared_faces(bm)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # Merge the coplanar slivers created by the cell grid into clean n-gons.
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(0.5), use_dissolve_boundaries=False,
                             verts=bm.verts, edges=bm.edges, delimit={"MATERIAL"})
    _world_box_uvs(bm)

    mesh = bpy.data.meshes.new(spec.name)
    bm.to_mesh(mesh)
    bm.free()
    for m in materials:
        mesh.materials.append(get_material(m))

    obj = bpy.data.objects.new(spec.name, mesh)
    obj["nt_category"] = spec.category
    collection.objects.link(obj)
    return obj


def build_collision(spec: AssetSpec, collection: bpy.types.Collection) -> list[bpy.types.Object]:
    boxes = collision_boxes(spec)
    objs = []
    for i, (lo, hi) in enumerate(boxes):
        bm = bmesh.new()
        _add_box(bm, lo, hi, 0)
        name = f"UCX_{spec.name}_{i:02d}"
        mesh = bpy.data.meshes.new(name)
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new(name, mesh)
        obj.display_type = "WIRE"
        obj.hide_render = True
        collection.objects.link(obj)
        objs.append(obj)
    return objs


def wall_with_openings(width: float, height: float, thickness: float, material: str,
                       openings: list[tuple[float, float, float, float]],
                       y0: float = 0.0) -> list[Part]:
    """Split a wall into grid cells and keep the ones outside every opening.

    ``openings`` are ``(x0, x1, z0, z1)`` rectangles in wall space. Adjacent
    cells share identical faces, which ``build_mesh_object`` removes, so the
    result is one clean closed shell with real holes — no booleans needed.
    """
    xs = sorted({0.0, width, *(o[0] for o in openings), *(o[1] for o in openings)})
    zs = sorted({0.0, height, *(o[2] for o in openings), *(o[3] for o in openings)})
    parts = []
    for xa, xb in zip(xs, xs[1:]):
        for za, zb in zip(zs, zs[1:]):
            cx, cz = (xa + xb) / 2, (za + zb) / 2
            if any(o[0] < cx < o[1] and o[2] < cz < o[3] for o in openings):
                continue
            parts.append(Part((xa, y0, za), (xb, y0 + thickness, zb), material))
    return parts


# ---------------------------------------------------------------------------
# Export + validation
# ---------------------------------------------------------------------------

def collision_boxes(spec: AssetSpec) -> list[tuple[Vec3, Vec3]]:
    colliders = [p for p in spec.parts if p.collides]
    if spec.collision == "bounds":
        lo = tuple(min(p.lo[i] for p in colliders) for i in range(3))
        hi = tuple(max(p.hi[i] for p in colliders) for i in range(3))
        return [(lo, hi)]
    if spec.collision == "parts":
        return [(p.lo, p.hi) for p in colliders]
    raise ValueError(f"unknown collision mode {spec.collision!r}")


def export_glb(objects: list[bpy.types.Object], filepath: str) -> None:
    """Export ``objects`` into one GLB with the project preset."""
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.export_scene.gltf(filepath=filepath, **GLB_PRESET)


def measure_glb(filepath: str) -> dict[str, Vector]:
    """Import a GLB into the current scene, return each mesh object's size in
    metres, then remove what was imported. Call on an empty scene."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=filepath)
    new = [o for o in bpy.data.objects if o not in before]
    sizes = {}
    for o in new:
        if o.type != "MESH":
            continue
        pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
        lo = Vector((min(p[i] for p in pts) for i in range(3)))
        hi = Vector((max(p[i] for p in pts) for i in range(3)))
        sizes[o.name] = hi - lo
    for o in new:
        bpy.data.objects.remove(o, do_unlink=True)
    return sizes
