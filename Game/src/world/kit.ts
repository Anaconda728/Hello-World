import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { CollisionWorld, Vec3 } from "./collision";
import { transformBox } from "./collision";
// Bundled into the JS at build time: no runtime fetches, so the build works from any static
// host (and from file servers that don't know the .glb MIME type).
import kitGlbDataUrl from "../assets/kit.glb?inline";
import kitManifest from "../assets/kit.json";

export interface KitAsset {
  category: string;
  bounds: [Vec3, Vec3];
  materials: string[];
  collision: [Vec3, Vec3][];
  notes: string;
}

export interface Kit {
  assets: Record<string, KitAsset>;
  /** Asset name -> its geometry pieces, one per material slot. */
  parts: Map<string, { geometry: THREE.BufferGeometry; material: string }[]>;
}

const KEEP = new Set(["position", "normal", "uv"]);

function clean(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const name of Object.keys(g.attributes)) if (!KEEP.has(name)) g.deleteAttribute(name);
  g.morphAttributes = {};
  return g;
}

function dataUrlToBuffer(url: string): ArrayBuffer {
  const bin = atob(url.slice(url.indexOf(",") + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

export async function loadKit(): Promise<Kit> {
  const manifest = kitManifest as unknown as { assets: Record<string, KitAsset> };
  const gltf = await new GLTFLoader().parseAsync(dataUrlToBuffer(kitGlbDataUrl), "");
  const parts: Kit["parts"] = new Map();
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((node) => {
    if (!(node as THREE.Mesh).isMesh) return;
    const mesh = node as THREE.Mesh;
    // Walk up to the node named after the asset (multi-material meshes are split into children).
    let owner: THREE.Object3D | null = mesh;
    while (owner && !manifest.assets[owner.name]) owner = owner.parent;
    if (!owner) return;
    const geo = clean(mesh.geometry).applyMatrix4(mesh.matrixWorld);
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const list = parts.get(owner.name) ?? [];
    list.push({ geometry: geo, material: mat.name });
    parts.set(owner.name, list);
  });
  const missing = Object.keys(manifest.assets).filter((a) => !parts.has(a));
  if (missing.length) console.warn("[kit] assets in manifest but not in GLB:", missing);
  return { assets: manifest.assets, parts };
}

export interface Placement {
  pos: Vec3;
  /** Degrees about Z; multiples of 90 keep collision axis-aligned. */
  rot?: number;
  scale?: Vec3;
}

export function placementMatrix(p: Placement): THREE.Matrix4 {
  const s = p.scale ?? [1, 1, 1];
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...p.pos),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), THREE.MathUtils.degToRad(p.rot ?? 0)),
    new THREE.Vector3(...s),
  );
}

/**
 * Accumulates static level geometry and merges it into one mesh per material
 * (a few dozen draw calls for the whole block), plus its collision boxes.
 */
export class StaticBuilder {
  private batches = new Map<string, THREE.BufferGeometry[]>();

  constructor(private kit: Kit, private collision: CollisionWorld, private palette: Map<string, THREE.Material>) {}

  private push(material: string, geo: THREE.BufferGeometry) {
    const list = this.batches.get(material) ?? [];
    list.push(geo);
    this.batches.set(material, list);
  }

  /** Place a kit asset. Returns its world-space collision boxes. */
  asset(name: string, p: Placement, opts: { collide?: boolean; id?: string; seeThrough?: boolean } = {}): [Vec3, Vec3][] {
    const parts = this.kit.parts.get(name);
    const meta = this.kit.assets[name];
    if (!parts || !meta) throw new Error(`unknown kit asset ${name}`);
    const m = placementMatrix(p);
    for (const part of parts) this.push(part.material, part.geometry.clone().applyMatrix4(m));
    const boxes = meta.collision.map(([lo, hi]) => transformBox(lo, hi, p.pos, p.rot ?? 0, p.scale));
    if (opts.collide !== false)
      for (const [lo, hi] of boxes) this.collision.add(lo, hi, { id: opts.id, blocksSight: !opts.seeThrough });
    return boxes;
  }

  /** An axis-aligned box in world space with a palette material. */
  box(lo: Vec3, hi: Vec3, material: string, opts: { collide?: boolean; blocksSight?: boolean } = {}): void {
    const size = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]];
    const g = new THREE.BoxGeometry(size[0], size[1], size[2]);
    g.translate((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2);
    this.push(material, clean(g));
    if (opts.collide !== false) this.collision.add(lo, hi, { blocksSight: opts.blocksSight ?? true });
  }

  /** Merge everything into meshes and add them to `parent`. */
  build(parent: THREE.Object3D): number {
    let drawCalls = 0;
    for (const [material, geos] of this.batches) {
      const merged = mergeGeometries(geos, false);
      if (!merged) {
        console.warn(`[kit] could not merge batch ${material}`);
        continue;
      }
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, this.palette.get(material) ?? this.fallback(material));
      mesh.matrixAutoUpdate = false;
      parent.add(mesh);
      drawCalls++;
    }
    this.batches.clear();
    return drawCalls;
  }

  private fallback(name: string): THREE.Material {
    console.warn(`[kit] no palette entry for ${name}`);
    return new THREE.MeshStandardMaterial({ color: 0xff00ff });
  }

  /** A standalone (movable) mesh group for a kit asset, e.g. a door. */
  dynamic(name: string): THREE.Group {
    const g = new THREE.Group();
    for (const part of this.kit.parts.get(name) ?? [])
      g.add(new THREE.Mesh(part.geometry, this.palette.get(part.material) ?? this.fallback(part.material)));
    return g;
  }
}
