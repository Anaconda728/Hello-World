import * as THREE from "three";

/**
 * Material palette keyed by the material-slot names the Blender pipeline
 * writes (M_Concrete, M_Asphalt_Wet...). UVs are world-scale (1 unit = 1 m),
 * so procedural textures tile seamlessly across pieces.
 */

function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, metres: number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d")!, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / metres, 1 / metres);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

function noise(g: CanvasRenderingContext2D, s: number, base: string, specks: number, light: number, seed: number) {
  g.fillStyle = base;
  g.fillRect(0, 0, s, s);
  const r = rng(seed);
  for (let i = 0; i < specks; i++) {
    const v = Math.floor((r() - 0.5) * light);
    g.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 255})`;
    const w = 1 + r() * 3;
    g.fillRect(r() * s, r() * s, w, w);
  }
}

export type Quality = "low" | "high";

export function createPalette(quality: Quality): Map<string, THREE.Material> {
  const tex = quality === "high" ? 512 : 256;
  const m = new Map<string, THREE.Material>();
  const std = (name: string, p: THREE.MeshStandardMaterialParameters) => {
    const mat = new THREE.MeshStandardMaterial(p);
    mat.name = name;
    m.set(name, mat);
    return mat;
  };

  const concrete = canvasTexture(tex, (g, s) => {
    noise(g, s, "#8d8a86", s * 12, 40, 7);
    g.strokeStyle = "rgba(0,0,0,0.12)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, s * 0.5);
    g.lineTo(s, s * 0.5); // formwork seam every 1 m
    g.stroke();
  }, 2);
  std("M_Concrete", { map: concrete, roughness: 0.92 });

  const paving = canvasTexture(tex, (g, s) => {
    noise(g, s, "#77777a", s * 8, 30, 11);
    g.strokeStyle = "rgba(20,20,25,0.55)";
    g.lineWidth = 3;
    for (let i = 0; i <= 2; i++) {
      g.beginPath(); g.moveTo(0, (i * s) / 2); g.lineTo(s, (i * s) / 2); g.stroke();
      g.beginPath(); g.moveTo((i * s) / 2, 0); g.lineTo((i * s) / 2, s); g.stroke();
    }
  }, 1);
  std("M_Concrete_Paving", { map: paving, roughness: 0.55, metalness: 0.05 });
  std("M_CurbStone", { color: 0x9a9893, roughness: 0.7 });

  const asphalt = canvasTexture(tex, (g, s) => {
    noise(g, s, "#1d1e22", s * 20, 50, 3);
    const r = rng(5);
    for (let i = 0; i < 6; i++) {
      // darker wet patches
      const x = r() * s, y = r() * s, rad = s * (0.1 + r() * 0.2);
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, "rgba(5,6,10,0.6)");
      grd.addColorStop(1, "rgba(5,6,10,0)");
      g.fillStyle = grd;
      g.fillRect(0, 0, s, s);
    }
  }, 4);
  std("M_Asphalt_Wet", { map: asphalt, roughness: 0.18, metalness: 0.35 });

  std("M_Glass", { color: 0x0b1420, roughness: 0.05, metalness: 0.9, emissive: 0x050a14 });
  std("M_Emissive_Display", { color: 0x111111, emissive: 0x4fd8ff, emissiveIntensity: 1.6 });
  std("M_Emissive_Sign", { color: 0x111111, emissive: 0xff3fa4, emissiveIntensity: 1.4 });
  std("M_Graybox_Prop", { color: 0xd8d4cf, roughness: 0.4, metalness: 0.2 });
  std("M_Graybox_Metal", { color: 0x5b6068, roughness: 0.45, metalness: 0.6 });
  std("M_Graybox_Trim", { color: 0x222428, roughness: 0.6 });

  const tatami = canvasTexture(tex, (g, s) => {
    g.fillStyle = "#a49a6c";
    g.fillRect(0, 0, s, s);
    g.strokeStyle = "rgba(60,55,30,0.25)";
    for (let y = 0; y < s; y += 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke(); }
    g.strokeStyle = "#3d3a2c";
    g.lineWidth = 6;
    g.strokeRect(0, 0, s, s / 2);
    g.strokeRect(0, s / 2, s, s / 2);
  }, 1.8);
  std("M_Int_Floor", { map: tatami, roughness: 0.8 });
  std("M_Int_Wall", { color: 0xcfc6b4, roughness: 0.9 });
  std("M_Int_Ceiling", { color: 0xe8e4dc, roughness: 0.95 });
  std("M_Int_Door", { color: 0x6d5a46, roughness: 0.6 });
  std("M_Int_Wood", { color: 0x7a5c3e, roughness: 0.65 });
  std("M_Int_Fabric", { color: 0x3c4a63, roughness: 1 });

  // Level-only materials (boxes placed directly by the level script)
  std("L_Shelf", { color: 0xe9e9e9, roughness: 0.5 });
  std("L_Products", { color: 0x222222, emissive: 0xffc75a, emissiveIntensity: 0.25, roughness: 0.6 });
  std("L_Fridge", { color: 0x0d1b26, emissive: 0x9fe8ff, emissiveIntensity: 0.9 });
  std("L_Counter", { color: 0x2c3e50, roughness: 0.4 });
  std("L_Cage", { color: 0x3a3f45, roughness: 0.5, metalness: 0.7 });
  std("L_Crate", { color: 0x6b5638, roughness: 0.85 });
  std("L_Shutter", { color: 0x6e7378, roughness: 0.5, metalness: 0.6 });
  std("L_Hoarding", { color: 0xe0b22a, roughness: 0.6 });
  std("L_Stripe", { color: 0x111111, emissive: 0xff5a1f, emissiveIntensity: 1.2 });
  std("L_Window_Lit", { color: 0x000000, emissive: 0xffd9a0, emissiveIntensity: 0.9 });
  std("L_Window_Lit_Cool", { color: 0x000000, emissive: 0x9fc7ff, emissiveIntensity: 0.7 });
  std("L_Roof", { color: 0x3a3a3e, roughness: 0.9 });
  std("L_Pole", { color: 0x2b2d31, roughness: 0.5, metalness: 0.5 });
  std("L_Lamp", { color: 0x000000, emissive: 0xffc27a, emissiveIntensity: 2.5 });
  std("L_Clinic_Off", { color: 0x111111, emissive: 0x2a6b4a, emissiveIntensity: 0.3 });
  return m;
}
