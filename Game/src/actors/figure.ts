import * as THREE from "three";

/**
 * Stylised low-poly human figure (placeholder until character art exists).
 * Built Z-up with feet at the origin, facing +X. Has a simple walk cycle.
 */
export interface FigureStyle {
  jacket: number;
  trousers: number;
  skin: number;
  hair: number;
  accent?: number; // emissive detail (visor, earpiece, tattoo line)
  height?: number;
  build?: number;
}

export class Figure {
  readonly root = new THREE.Group();
  private body = new THREE.Group();
  private legL: THREE.Object3D;
  private legR: THREE.Object3D;
  private armL: THREE.Object3D;
  private armR: THREE.Object3D;
  private phase = 0;
  private crouch = 0;
  carry?: THREE.Object3D;

  constructor(style: FigureStyle) {
    const h = style.height ?? 1.75;
    const s = h / 1.75;
    const w = style.build ?? 1;
    const mat = (c: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...extra });
    const jacket = mat(style.jacket);
    const trousers = mat(style.trousers);
    const skin = mat(style.skin, { roughness: 0.6 });

    const limb = (len: number, r: number, m: THREE.Material) => {
      const pivot = new THREE.Group();
      const g = new THREE.CapsuleGeometry(r, len - 2 * r, 4, 8);
      g.rotateX(Math.PI / 2); // capsule along Z
      g.translate(0, 0, -len / 2);
      pivot.add(new THREE.Mesh(g, m));
      return pivot;
    };

    this.legL = limb(0.86 * s, 0.075 * w, trousers);
    this.legR = limb(0.86 * s, 0.075 * w, trousers);
    this.legL.position.set(0, 0.1 * w, 0.9 * s);
    this.legR.position.set(0, -0.1 * w, 0.9 * s);

    const torsoGeo = new THREE.CapsuleGeometry(0.17 * w, 0.32 * s, 4, 10);
    torsoGeo.rotateX(Math.PI / 2);
    const torso = new THREE.Mesh(torsoGeo, jacket);
    torso.position.set(0, 0, 1.22 * s);
    torso.scale.set(0.75, 1.15, 1);

    this.armL = limb(0.7 * s, 0.055 * w, jacket);
    this.armR = limb(0.7 * s, 0.055 * w, jacket);
    this.armL.position.set(0, 0.24 * w, 1.48 * s);
    this.armR.position.set(0, -0.24 * w, 1.48 * s);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11 * s, 14, 10), skin);
    head.position.set(0.01, 0, 1.64 * s);
    head.scale.set(1, 0.9, 1.15);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.115 * s, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(style.hair, { roughness: 0.9 }));
    hair.rotation.x = Math.PI / 2;
    hair.position.set(-0.01, 0, 1.66 * s);
    hair.scale.set(1.02, 1.0, 1.1);
    this.body.add(this.legL, this.legR, torso, this.armL, this.armR, head, hair);

    if (style.accent !== undefined) {
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.17, 0.035), new THREE.MeshBasicMaterial({ color: style.accent, toneMapped: false }));
      visor.position.set(0.105 * s, 0, 1.66 * s);
      this.body.add(visor);
    }
    this.root.add(this.body);
  }

  /** speed in m/s drives the walk cycle; crouching lowers the body. */
  animate(dt: number, speed: number, crouching: boolean): void {
    this.crouch += ((crouching ? 1 : 0) - this.crouch) * Math.min(1, dt * 10);
    const stride = Math.min(1, speed / 4);
    this.phase += dt * (2.2 + speed * 1.6);
    const swing = Math.sin(this.phase) * 0.7 * stride;
    this.legL.rotation.y = swing;
    this.legR.rotation.y = -swing;
    this.armL.rotation.y = -swing * 0.8;
    this.armR.rotation.y = this.carry ? -0.5 : swing * 0.8;
    const bob = Math.abs(Math.cos(this.phase)) * 0.04 * stride;
    this.body.position.z = bob - this.crouch * 0.35;
    this.body.rotation.y = this.crouch * 0.35 + stride * 0.08;
    const breathe = speed < 0.1 ? Math.sin(performance.now() / 900) * 0.01 : 0;
    this.body.scale.z = 1 + breathe;
  }

  /** Attach a prop to the right hand (e.g. the case). */
  hold(obj: THREE.Object3D | undefined): void {
    if (this.carry) this.armR.remove(this.carry);
    this.carry = obj;
    if (obj) {
      obj.position.set(0.05, 0, -0.72);
      obj.rotation.set(Math.PI / 2, 0, Math.PI / 2);
      this.armR.add(obj);
    }
  }
}
