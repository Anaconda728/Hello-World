import * as THREE from "three";
import type { CollisionWorld, Vec3 } from "./collision";
import { StaticBuilder, type Kit } from "./kit";

/**
 * Higashi-Kagerō: the vertical-slice block (Docs/VERTICAL_SLICE.md).
 * Coordinates are metres, Z up, identical to Blender. The street runs along X;
 * building fronts sit at y = 3 facing -Y (the road side).
 *
 *   x:  0-8 apartment | 8-12 alley + vending | 12-24 YoruMart | 24-28 alley
 *       28-40 Kagerō Storage | 40-44 alley | 44-52 clinic | 52-56 lot
 */

const FLOOR = 0.15; // sidewalk / ground-floor level
const STOREY = 3.5;
const DEPTH_BACK = 15; // back wall outer face

type Bay = "W" | "D" | "S";
const BAY_ASSET: Record<Bay, string> = {
  W: "SM_Tokyo_Wall_Window_01",
  D: "SM_Tokyo_Wall_Doorway_01",
  S: "SM_Tokyo_Wall_Straight_01",
};

export interface DoorSpec {
  id: string;
  object: THREE.Object3D;
  /** Collision box ids toggled with the door. */
  kind: "swing" | "slideUp" | "slideX" | "slideY";
  amount: number;
}

export interface LightAnchor {
  pos: Vec3;
  color: number;
  intensity: number;
  distance: number;
  /** Only switched on when this returns true (e.g. clinic light after the lead). */
  when?: () => boolean;
}

export interface LevelRefs {
  spawn: { pos: Vec3; yaw: number };
  anchors: Record<string, Vec3>;
  doors: DoorSpec[];
  lights: LightAnchor[];
  regions: Record<string, [Vec3, Vec3]>;
  guardRoute: Vec3[];
  /** Dynamic props the director shows/hides. */
  props: Record<string, THREE.Object3D>;
  /** Materials the director recolours with world state. */
  mats: Record<string, THREE.MeshBasicMaterial | THREE.MeshStandardMaterial>;
}

// ---------------------------------------------------------------------------
// Sign / poster textures (fictional brands only — GDD §9)
// ---------------------------------------------------------------------------

function textTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const JP_FONT = `"IPAGothic","Noto Sans CJK JP","Hiragino Sans","Yu Gothic","Meiryo",sans-serif`;

function bladeSign(jp: string, en: string, bg: string, fg: string): THREE.CanvasTexture {
  return textTexture(128, 832, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, 128, 832);
    g.strokeStyle = fg;
    g.lineWidth = 6;
    g.strokeRect(8, 8, 112, 816);
    g.fillStyle = fg;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const chars = [...jp];
    const step = Math.min(120, 640 / chars.length);
    g.font = `bold ${Math.floor(step * 0.8)}px ${JP_FONT}`;
    chars.forEach((ch, i) => g.fillText(ch, 64, 70 + step * i + step / 2));
    g.font = `bold 22px sans-serif`;
    g.save();
    g.translate(64, 770);
    g.fillText(en, 0, 0);
    g.restore();
  });
}

function billboard(lines: [string, string, string], bg: string, accent: string): THREE.CanvasTexture {
  return textTexture(1024, 384, (g) => {
    const grd = g.createLinearGradient(0, 0, 1024, 384);
    grd.addColorStop(0, bg);
    grd.addColorStop(1, "#05050a");
    g.fillStyle = grd;
    g.fillRect(0, 0, 1024, 384);
    g.fillStyle = accent;
    g.fillRect(0, 340, 1024, 10);
    g.textBaseline = "middle";
    g.fillStyle = "#ffffff";
    g.font = `bold 120px ${JP_FONT}`;
    g.fillText(lines[0], 40, 120);
    g.fillStyle = accent;
    g.font = `bold 64px sans-serif`;
    g.fillText(lines[1], 44, 240);
    g.fillStyle = "#cfd6e6";
    g.font = `32px sans-serif`;
    g.fillText(lines[2], 48, 305);
  });
}

function paperTexture(title: string, body: string[], tint = "#f2efe6"): THREE.CanvasTexture {
  return textTexture(256, 360, (g) => {
    g.fillStyle = tint;
    g.fillRect(0, 0, 256, 360);
    g.fillStyle = "#b8282c";
    g.font = `bold 30px ${JP_FONT}`;
    g.fillText(title, 18, 46);
    g.fillStyle = "#222";
    g.font = `16px sans-serif`;
    body.forEach((l, i) => g.fillText(l, 18, 90 + i * 24));
  });
}

function towerTexture(seed: number): THREE.CanvasTexture {
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  return textTexture(128, 256, (g) => {
    g.fillStyle = "#07080d";
    g.fillRect(0, 0, 128, 256);
    for (let y = 4; y < 256; y += 8)
      for (let x = 4; x < 128; x += 8) {
        const v = r();
        if (v < 0.22) {
          g.fillStyle = v < 0.05 ? "#9fd0ff" : v < 0.12 ? "#ffd39a" : "#4a5a7a";
          g.fillRect(x, y, 5, 4);
        }
      }
  });
}

/**
 * A flat quad on a wall. `normal` is the facing axis: "+x" "-x" "+y" "-y".
 * Text reads left-to-right for a viewer looking at the front.
 */
export function wallQuad(center: Vec3, normal: "+x" | "-x" | "+y" | "-y", w: number, h: number, mat: THREE.Material): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(w, h);
  const axes: Record<string, [Vec3, Vec3]> = {
    "+x": [[0, 1, 0], [1, 0, 0]],
    "-x": [[0, -1, 0], [-1, 0, 0]],
    "+y": [[-1, 0, 0], [0, 1, 0]],
    "-y": [[1, 0, 0], [0, -1, 0]],
  };
  const [xa, za] = axes[normal];
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(...xa), new THREE.Vector3(0, 0, 1), new THREE.Vector3(...za));
  m.setPosition(...center);
  geo.applyMatrix4(m);
  return new THREE.Mesh(geo, mat);
}

function glow(tex: THREE.Texture, opacity = 1): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ map: tex, transparent: opacity < 1, opacity, toneMapped: false });
}

// ---------------------------------------------------------------------------

export function buildLevel(kit: Kit, collision: CollisionWorld, palette: Map<string, THREE.Material>, scene: THREE.Scene): LevelRefs {
  const B = new StaticBuilder(kit, collision, palette);
  const dynamic = new THREE.Group();
  dynamic.name = "dynamic";
  scene.add(dynamic);
  const lights: LightAnchor[] = [];
  const doors: DoorSpec[] = [];
  const props: LevelRefs["props"] = {};
  const mats: LevelRefs["mats"] = {};

  // --- Street -----------------------------------------------------------------
  for (let x = -12; x < 56; x += 4) {
    B.asset("SM_Tokyo_Road_Segment_01", { pos: [x, -7, 0] });
    B.asset("SM_Tokyo_Sidewalk_Curb_01", { pos: [x, 0, 0] });
    B.asset("SM_Tokyo_Sidewalk_Curb_01", { pos: [x + 4, -7, 0], rot: 180 }); // far sidewalk
  }
  // Lane markings (thin emissive-free boxes) every other segment
  for (let x = -11; x < 56; x += 4) B.box([x, -3.58, 0], [x + 2, -3.42, 0.005], "M_Graybox_Prop", { collide: false });

  // --- Ground-floor building shells ----------------------------------------------
  function building(x0: number, bays: Bay[], opts: { upper?: Bay[]; sideDoor?: { side: "L" | "R"; segment: number } } = {}) {
    const x1 = x0 + bays.length * 4;
    bays.forEach((b, i) => {
      B.asset(BAY_ASSET[b], { pos: [x0 + i * 4, 3, FLOOR] }, { seeThrough: false });
      B.asset(BAY_ASSET[(opts.upper ?? [])[i] ?? "W"], { pos: [x0 + i * 4, 3, FLOOR + STOREY] });
      B.asset("SM_Tokyo_Wall_Straight_01", { pos: [x0 + i * 4, DEPTH_BACK - 0.3, FLOOR] });
      B.asset("SM_Tokyo_Wall_Straight_01", { pos: [x0 + i * 4, DEPTH_BACK - 0.3, FLOOR + STOREY] });
      for (let y = 3; y < DEPTH_BACK; y += 4) {
        B.asset("SM_Int_Floor_01", { pos: [x0 + i * 4, y, FLOOR] });
        B.asset("SM_Int_Ceiling_01", { pos: [x0 + i * 4, y, FLOOR + STOREY - 0.1] });
        B.box([x0 + i * 4, y, FLOOR + 2 * STOREY], [x0 + i * 4 + 4, y + 4, FLOOR + 2 * STOREY + 0.2], "L_Roof", { collide: false });
      }
    });
    // Sides: left wall faces -X (rot 270), right wall faces +X (rot 90).
    for (let seg = 0; seg < 3; seg++) {
      const y0 = 3 + seg * 4;
      for (const z of [FLOOR, FLOOR + STOREY]) {
        const leftDoor = opts.sideDoor?.side === "L" && opts.sideDoor.segment === seg && z === FLOOR;
        B.asset(leftDoor ? "SM_Tokyo_Wall_Doorway_01" : "SM_Tokyo_Wall_Straight_01", { pos: [x0, y0 + 4, z], rot: 270 });
        B.asset("SM_Tokyo_Wall_Straight_01", { pos: [x1, y0, z], rot: 90 });
      }
    }
    // Parapet
    B.box([x0, 3, FLOOR + 2 * STOREY], [x1, 3.3, FLOOR + 2 * STOREY + 0.9], "M_Concrete", { collide: false });
    // Some lit upper windows (life behind the glass)
    bays.forEach((_, i) => {
      if ((x0 * 7 + i * 13) % 3 !== 0)
        B.box([x0 + i * 4 + 1.05, 3.33, FLOOR + STOREY + 0.95], [x0 + i * 4 + 2.95, 3.36, FLOOR + STOREY + 2.35],
          (x0 + i) % 2 ? "L_Window_Lit" : "L_Window_Lit_Cool", { collide: false });
    });
    return x1;
  }

  // Apartment (0-8): window, door
  building(0, ["W", "D"]);
  // YoruMart konbini (12-24): window, door, window
  building(12, ["W", "D", "W"], { upper: ["W", "S", "W"] });
  // Kagerō Storage (28-40): window, door (attendant), shutter bay; side door on the left
  building(28, ["W", "D", "D"], { upper: ["S", "W", "S"], sideDoor: { side: "L", segment: 1 } });
  // Clinic (44-52): door, window
  building(44, ["D", "W"]);

  // Alley ends: dead ends behind the block
  for (const [a, b] of [[8, 12], [24, 28], [40, 44], [52, 56]] as const)
    B.box([a, DEPTH_BACK - 0.3, 0], [b, DEPTH_BACK, 3.2], "M_Concrete");
  for (const [a, b] of [[8, 12], [24, 28], [40, 44], [52, 56]] as const)
    for (let y = 3; y < DEPTH_BACK; y += 4) B.asset("SM_Tokyo_Sidewalk_Curb_01", { pos: [a, y, 0], scale: [(b - a) / 4, 4 / 3, 1] });
  // East lot fence
  B.box([55.7, 0, 0], [56, DEPTH_BACK, 2.4], "L_Hoarding");

  // Street ends: construction hoarding across everything
  for (const x of [-12, 55.7]) {
    B.box([x, -10.3, 0], [x + 0.3, DEPTH_BACK, 2.6], "L_Hoarding");
    B.box([x - 0.01, -10.3, 1.1], [x + 0.31, DEPTH_BACK, 1.25], "L_Stripe", { collide: false });
  }
  B.box([-12, 0, 0], [0, DEPTH_BACK, 3.2], "M_Concrete"); // west filler block

  // --- Apartment interior (x 0-8, y 3.3-11) -------------------------------------
  B.asset("SM_Int_Wall_01", { pos: [0, 11, FLOOR] });
  B.asset("SM_Int_Wall_01", { pos: [4, 11, FLOOR] });
  B.asset("SM_Int_Bed_01", { pos: [1.0, 9.6, FLOOR] });
  B.asset("SM_Int_Desk_01", { pos: [6.0, 10.4, FLOOR] });
  B.asset("SM_Int_Terminal_01", { pos: [6.0, 10.5, FLOOR + 0.74] }, { collide: false });
  B.box([5.3, 10.45, FLOOR + 0.74], [5.5, 10.5, FLOOR + 0.98], "M_Int_Wood", { collide: false }); // photo frame
  const photo = new THREE.MeshBasicMaterial({ color: 0x8aa0b4 });
  dynamic.add(wallQuad([5.4, 10.445, FLOOR + 0.86], "-y", 0.16, 0.2, photo));
  B.box([2.2, 6.8, FLOOR], [3.8, 8.2, FLOOR + 0.02], "M_Int_Fabric", { collide: false }); // rug
  const notice = glow(paperTexture("立退通知", ["NOTICE TO VACATE", "Rent arrears: ¥84,000", "Pay by: 31.12.2077", "— Kagerō Housing Assoc."]));
  dynamic.add(wallQuad([7.2, 3.31, FLOOR + 1.45], "+y", 0.32, 0.45, notice));
  lights.push({ pos: [4, 7.0, FLOOR + 2.3], color: 0xffc58a, intensity: 2.2, distance: 9 });

  // Apartment front door (swing, hinge at x 5.4)
  {
    const door = B.dynamic("SM_Int_Door_01");
    door.scale.set(1.2 / 0.98, 1, 2.4 / 2.08);
    const pivot = new THREE.Group();
    pivot.position.set(5.4, 3.15, FLOOR);
    pivot.add(door);
    dynamic.add(pivot);
    collision.add([5.4, 3.1, FLOOR], [6.6, 3.2, FLOOR + 2.4], { id: "door.apartment" });
    doors.push({ id: "door.apartment", object: pivot, kind: "swing", amount: 95 });
  }

  // --- YoruMart interior (x 12-24) ------------------------------------------------
  B.box([12.8, 5.0, FLOOR], [15.6, 5.8, FLOOR + 1.0], "L_Counter");
  B.box([13.0, 5.1, FLOOR + 1.0], [13.5, 5.5, FLOOR + 1.3], "M_Emissive_Display", { collide: false });
  for (const y of [7.0, 9.0]) {
    B.box([17.0, y, FLOOR], [22.5, y + 0.6, FLOOR + 1.6], "L_Shelf");
    for (const z of [0.35, 0.8, 1.25]) {
      B.box([17.05, y - 0.02, FLOOR + z], [22.45, y + 0.62, FLOOR + z + 0.28], "L_Products", { collide: false });
    }
  }
  B.box([19.0, 10.25, FLOOR], [23.6, 10.85, FLOOR + 2.1], "L_Fridge");
  B.asset("SM_Int_Wall_01", { pos: [12, 11, FLOOR] });
  B.asset("SM_Int_Wall_Doorway_01", { pos: [16, 11, FLOOR] });
  B.asset("SM_Int_Wall_01", { pos: [20, 11, FLOOR] });
  B.asset("SM_Int_Desk_01", { pos: [22.6, 14.1, FLOOR] });
  B.box([12.5, 12.0, FLOOR], [14.0, 13.5, FLOOR + 1.2], "L_Crate");
  B.box([12.5, 13.5, FLOOR], [13.5, 14.6, FLOOR + 0.8], "L_Crate");
  const sticky = new THREE.MeshBasicMaterial({ color: 0xf7e463 });
  const stickyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.004), sticky);
  stickyMesh.position.set(22.9, 14.0, FLOOR + 0.745);
  stickyMesh.rotation.z = 0.3;
  dynamic.add(stickyMesh);
  props.stickyNote = stickyMesh;
  lights.push({ pos: [15, 6, FLOOR + 2.3], color: 0xe9f4ff, intensity: 2.2, distance: 11 });
  lights.push({ pos: [21, 8.5, FLOOR + 2.3], color: 0xe9f4ff, intensity: 2.2, distance: 10 });
  lights.push({ pos: [18, 13, FLOOR + 2.2], color: 0xfff1d6, intensity: 1.8, distance: 7 });
  // Burned-contact shutter over the konbini door (shown by the director)
  {
    const sh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 2.4), palette.get("L_Shutter")!);
    sh.position.set(18, 2.94, FLOOR + 1.2);
    dynamic.add(sh);
    collision.add([17.4, 2.9, FLOOR], [18.6, 2.98, FLOOR + 2.4], { id: "door.konbiniShutter" });
    doors.push({ id: "door.konbiniShutter", object: sh, kind: "slideUp", amount: 2.3 });
  }

  // --- Kagerō Storage (x 28-40) ----------------------------------------------------
  // Lobby: y 3.3-7. Hall: y 7.15-14.7.
  B.asset("SM_Int_Wall_01", { pos: [28, 7, FLOOR] });
  B.asset("SM_Int_Wall_Doorway_01", { pos: [32, 7, FLOOR] });
  B.asset("SM_Int_Wall_01", { pos: [36.15, 3, FLOOR], rot: 90 });
  B.asset("SM_Int_Desk_01", { pos: [30.5, 5.4, FLOOR] });
  B.asset("SM_Int_Terminal_01", { pos: [30.3, 5.45, FLOOR + 0.74] }, { collide: false });
  // Storage units 12/13/14 along the back wall: cage fronts at y 11.5
  const cage = palette.get("L_Cage") as THREE.MeshStandardMaterial;
  cage.transparent = true;
  cage.opacity = 0.55;
  B.box([28.3, 11.5, FLOOR], [36, 11.55, FLOOR + 2.5], "L_Cage", { blocksSight: false });
  B.box([36, 11.5, FLOOR], [37.0, 11.55, FLOOR + 2.5], "L_Cage", { blocksSight: false });
  B.box([38.2, 11.5, FLOOR], [39.7, 11.55, FLOOR + 2.5], "L_Cage", { blocksSight: false });
  B.box([36.9, 11.45, FLOOR + 2.1], [38.3, 11.6, FLOOR + 2.5], "L_Shutter", { collide: false }); // rolled-up cage door
  for (const x of [32, 36]) B.box([x - 0.025, 11.55, FLOOR], [x + 0.025, 14.7, FLOOR + 2.5], "L_Cage", { blocksSight: false });
  for (const [x, y, w, d, h] of [[29, 12.4, 1.2, 1.0, 1.2], [30.4, 12.2, 1.0, 1.2, 0.9], [33, 12.6, 1.6, 1.2, 1.6], [29.2, 13.5, 1.0, 1.0, 0.7]])
    B.box([x, y, FLOOR], [x + w, y + d, FLOOR + h], "L_Crate");
  // Cover crates in the hall
  B.box([31.4, 8.9, FLOOR], [32.6, 9.9, FLOOR + 1.1], "L_Crate");
  B.box([35.0, 8.9, FLOOR], [36.2, 9.9, FLOOR + 1.1], "L_Crate");
  // Unit 14: desk + old terminal, case on the floor
  B.asset("SM_Int_Desk_01", { pos: [37.0, 14.2, FLOOR] });
  B.asset("SM_Int_Terminal_01", { pos: [37.0, 14.3, FLOOR + 0.74] }, { collide: false });
  const unitSign = glow(paperTexture("14", ["UNIT 14", "LEASE: DEFAULTED", "K. KURODA"], "#ffe9a8"));
  dynamic.add(wallQuad([36.5, 11.44, FLOOR + 1.6], "-y", 0.3, 0.42, unitSign));
  {
    const kase = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.14), new THREE.MeshStandardMaterial({ color: 0xb9bec6, metalness: 0.8, roughness: 0.3 }));
    body.position.z = 0.07;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.04), palette.get("M_Graybox_Trim")!);
    handle.position.set(0, -0.19, 0.08);
    kase.add(body, handle);
    kase.position.set(38.7, 13.6, FLOOR);
    dynamic.add(kase);
    props.case = kase;
  }
  // Gate (lobby -> hall), side door, front shutter
  {
    const gate = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.05, 2.1), palette.get("L_Cage")!);
    gate.position.set(34.0, 7.075, FLOOR + 1.05);
    dynamic.add(gate);
    collision.add([33.5, 7.0, FLOOR], [34.5, 7.15, FLOOR + 2.1], { id: "door.gate" });
    doors.push({ id: "door.gate", object: gate, kind: "slideX", amount: 1.0 });

    const side = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 2.4), palette.get("L_Shutter")!);
    side.position.set(28.15, 9.0, FLOOR + 1.2);
    dynamic.add(side);
    collision.add([28.0, 8.4, FLOOR], [28.3, 9.6, FLOOR + 2.4], { id: "door.side" });
    doors.push({ id: "door.side", object: side, kind: "slideY", amount: 1.2 });

    const shutter = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 2.4), palette.get("L_Shutter")!);
    shutter.position.set(38.0, 3.06, FLOOR + 1.2);
    dynamic.add(shutter);
    collision.add([37.4, 3.0, FLOOR], [38.6, 3.12, FLOOR + 2.4], { id: "door.shutter" });
    doors.push({ id: "door.shutter", object: shutter, kind: "slideUp", amount: 2.25 });
  }
  const keypadMat = new THREE.MeshBasicMaterial({ color: 0xff3344 });
  {
    const kp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.2), keypadMat);
    kp.position.set(27.98, 8.15, FLOOR + 1.3);
    dynamic.add(kp);
  }
  mats.keypad = keypadMat;
  lights.push({ pos: [32, 5, FLOOR + 2.4], color: 0xffd9a0, intensity: 2.2, distance: 8 });
  lights.push({ pos: [31, 9.5, FLOOR + 2.6], color: 0xffb46b, intensity: 2.6, distance: 10 });
  lights.push({ pos: [37.5, 12.8, FLOOR + 2.4], color: 0xffb46b, intensity: 2.2, distance: 7 });
  lights.push({ pos: [27.5, 8.5, FLOOR + 2.8], color: 0xff6040, intensity: 2, distance: 6 }); // alley keypad glow

  // --- Clinic (x 44-52) -----------------------------------------------------------
  {
    const door = B.dynamic("SM_Int_Door_01");
    door.scale.set(1.2 / 0.98, 1, 2.4 / 2.08);
    door.position.set(45.4, 3.15, FLOOR);
    dynamic.add(door);
    collision.add([45.4, 3.1, FLOOR], [46.6, 3.2, FLOOR + 2.4]);
  }
  const clinicCross = new THREE.MeshBasicMaterial({ color: 0x1d4a34, toneMapped: false });
  {
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.4), clinicCross);
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.12), clinicCross);
    for (const m of [v, h]) {
      m.position.set(46.0, 2.95, FLOOR + 2.85);
      dynamic.add(m);
    }
  }
  mats.clinicCross = clinicCross;
  const knockSign = glow(paperTexture("夜間", ["NIGHT PATIENTS:", "KNOCK TWICE.", "No questions."], "#e7f3ea"));
  dynamic.add(wallQuad([47.1, 2.99, FLOOR + 1.5], "-y", 0.3, 0.42, knockSign));

  // --- Street furniture -------------------------------------------------------------
  B.asset("SM_Prop_VendingMachine_01", { pos: [9.6, 2.5, FLOOR] });
  B.asset("SM_Prop_VendingMachine_01", { pos: [10.7, 2.5, FLOOR] });
  B.asset("SM_Prop_UtilityBox_01", { pos: [2.2, 0.8, FLOOR] });
  B.asset("SM_Prop_UtilityBox_01", { pos: [26.0, 0.8, FLOOR] });
  B.asset("SM_Prop_UtilityBox_01", { pos: [53.0, 0.8, FLOOR] });
  for (const x of [4, 20, 36, 50]) {
    B.box([x - 0.08, 0.32, FLOOR], [x + 0.08, 0.48, FLOOR + 5.6], "L_Pole");
    B.box([x - 0.06, -0.9, FLOOR + 5.45], [x + 0.06, 0.4, FLOOR + 5.55], "L_Pole", { collide: false });
    B.box([x - 0.18, -1.05, FLOOR + 5.3], [x + 0.18, -0.65, FLOOR + 5.42], "L_Lamp", { collide: false });
    lights.push({ pos: [x, -0.85, FLOOR + 5.0], color: 0xffc27a, intensity: 30, distance: 16 });
  }
  // Parked compact car (M4 teaser) — boxes only
  B.box([40.6, -2.3, 0.3], [44.6, -0.5, 1.05], "M_Graybox_Metal");
  B.box([41.6, -2.2, 1.05], [43.6, -0.6, 1.6], "M_Glass", { collide: false });
  for (const [x, y] of [[41.2, -2.35], [43.9, -2.35], [41.2, -0.65], [43.9, -0.65]] as const)
    B.box([x - 0.32, y - 0.12, 0], [x + 0.32, y + 0.12, 0.62], "M_Graybox_Trim", { collide: false });

  // Blade signs (kit frames + texture faces)
  const signs: [number, string, string, string, string][] = [
    [7.7, "ラーメン", "RAMEN 2F", "#2a0a12", "#ff4f7b"],
    [12.6, "ヨルマート", "YORU MART", "#04121f", "#46e0ff"],
    [23.4, "２４時間", "OPEN 24H", "#04121f", "#46e0ff"],
    [28.6, "カゲロウ倉庫", "STORAGE", "#1d1404", "#ffb547"],
    [44.6, "診療所", "CLINIC", "#06180f", "#5effa8"],
  ];
  for (const [x, jp, en, bg, fg] of signs) {
    B.asset("SM_Prop_SignFrame_01", { pos: [x, 3, FLOOR] }, { collide: false });
    const mat = glow(bladeSign(jp, en, bg, fg));
    dynamic.add(wallQuad([x + 0.092, 2.4, FLOOR + 4.25], "+x", 0.52, 3.4, mat));
    dynamic.add(wallQuad([x - 0.092, 2.4, FLOOR + 4.25], "-x", 0.52, 3.4, mat));
  }

  // --- Far side of the road: non-enterable backdrop -------------------------------
  const pattern: Bay[] = ["W", "S", "W", "W", "S"];
  for (let x = -12, i = 0; x < 56; x += 4, i++) {
    for (let storey = 0; storey < 3; storey++)
      B.asset(BAY_ASSET[storey === 0 ? (i % 4 === 1 ? "S" : "W") : pattern[(i + storey) % pattern.length]],
        { pos: [x + 4, -10, FLOOR + storey * STOREY], rot: 180 });
    if ((i * 5) % 3 !== 0)
      B.box([x + 1.05, -10.295, FLOOR + STOREY + 0.95], [x + 2.95, -10.285, FLOOR + STOREY + 2.35], i % 2 ? "L_Window_Lit" : "L_Window_Lit_Cool", { collide: false });
  }
  B.box([-12, -22, 0], [56, -10.3, FLOOR + 3 * STOREY], "L_Roof", { collide: true });
  const ads: [number, [string, string, string], string, string][] = [
    [2, ["思考を、速く。", "NEURALINE", "Neural interface clinics · financing available"], "#1a0633", "#c86bff"],
    [22, ["夜はこれから", "KAGERŌ NIGHTS", "Hotels · bars · karaoke  |  Higashi-Kagerō"], "#33060f", "#ff4f7b"],
    [42, ["安全は、商品です。", "AEGIS PRIVATE SECURITY", "Your assets. Our watch."], "#062033", "#46e0ff"],
  ];
  for (const [x, lines, bg, accent] of ads) {
    const mat = glow(billboard(lines, bg, accent));
    dynamic.add(wallQuad([x + 4, -10.35, FLOOR + 2 * STOREY + 1.6], "+y", 7.5, 2.8, mat));
  }

  // --- Distant skyline (no collision) -----------------------------------------------
  const skyline = new THREE.Group();
  const towers: [number, number, number, number, number][] = [
    [-40, -70, 18, 18, 90], [-10, -85, 22, 22, 130], [25, -75, 16, 16, 70], [55, -90, 26, 20, 160],
    [80, -60, 14, 14, 60], [-60, 30, 20, 20, 80], [95, 25, 18, 18, 100], [20, 70, 30, 20, 120], [-25, 60, 16, 16, 55],
  ];
  towers.forEach(([x, y, w, d, h], i) => {
    const tex = towerTexture(i * 97 + 13);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(w / 16, h / 32);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, d, h), new THREE.MeshBasicMaterial({ map: tex, fog: true }));
    mesh.position.set(x, y, h / 2);
    skyline.add(mesh);
  });
  scene.add(skyline);

  // Ground plane far below everything outside the block
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 1 }));
  ground.position.z = -0.12;
  scene.add(ground);

  const drawCalls = B.build(scene);
  console.info(`[level] static draw calls: ${drawCalls}, colliders: ${collision.boxes.length}`);

  return {
    spawn: { pos: [3.0, 8.4, FLOOR], yaw: -Math.PI / 2 },
    anchors: {
      apartmentTerminal: [6.0, 10.4, FLOOR + 0.95],
      photo: [5.4, 10.45, FLOOR + 0.86],
      notice: [7.2, 3.31, FLOOR + 1.45],
      apartmentDoor: [6.0, 3.15, FLOOR + 1.2],
      vending: [10.15, 2.1, FLOOR + 1.0],
      mori: [14.2, 6.5, FLOOR],
      moriTalk: [14.2, 5.4, FLOOR + 1.4],
      stickyNote: [22.9, 14.0, FLOOR + 0.76],
      attendant: [30.5, 6.3, FLOOR],
      attendantTalk: [30.5, 5.4, FLOOR + 1.3],
      keypad: [27.98, 8.15, FLOOR + 1.3],
      shutter: [38.0, 3.0, FLOOR + 1.2],
      gate: [34.0, 7.07, FLOOR + 1.0],
      case: [38.7, 13.6, FLOOR + 0.1],
      unitTerminal: [37.0, 14.3, FLOOR + 0.95],
      clinicDoor: [46.0, 3.1, FLOOR + 1.2],
      courier: [11.4, 1.4, FLOOR],
      smoker: [26.2, 2.2, FLOOR],
      shopper: [20.5, 8.2, FLOOR],
      guardStart: [29.2, 8.2, FLOOR],
      alarmSpot: [38.0, 8.0, FLOOR],
    },
    doors,
    lights,
    regions: {
      apartment: [[0.3, 3.3, 0], [7.7, 11, 3]],
      konbini: [[12.3, 3.3, 0], [23.7, 14.7, 3]],
      lockup: [[28.3, 3.3, 0], [39.7, 14.7, 3]],
      lockupHall: [[28.3, 7.15, 0], [39.7, 14.7, 3]],
    },
    guardRoute: [
      [29.3, 8.2, FLOOR],
      [39.0, 8.2, FLOOR],
      [39.0, 10.7, FLOOR],
      [29.3, 10.7, FLOOR],
    ],
    props,
    mats,
  };
}
