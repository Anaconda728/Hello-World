/**
 * Input abstraction (GDD §10): keyboard + mouse and gamepad map to the same
 * actions, so gameplay code never asks for a specific key.
 */
export type Action =
  | "jump" | "sprint" | "walk" | "crouch" | "interact" | "pause" | "journal" | "help"
  | "rain" | "debug" | "up" | "down" | "confirm" | "choice1" | "choice2" | "choice3" | "choice4";

const KEYS: Record<string, Action[]> = {
  Space: ["jump"],
  ShiftLeft: ["sprint"], ShiftRight: ["sprint"],
  KeyX: ["walk"],
  KeyC: ["crouch"], ControlLeft: ["crouch"],
  KeyE: ["interact", "confirm"], Enter: ["confirm"], NumpadEnter: ["confirm"],
  Escape: ["pause"], KeyP: ["pause"],
  KeyJ: ["journal"], Tab: ["journal"],
  KeyH: ["help"], F1: ["help"],
  KeyR: ["rain"],
  F3: ["debug"], Backquote: ["debug"],
  ArrowUp: ["up"], ArrowDown: ["down"],
  Digit1: ["choice1"], Digit2: ["choice2"], Digit3: ["choice3"], Digit4: ["choice4"],
  Numpad1: ["choice1"], Numpad2: ["choice2"], Numpad3: ["choice3"], Numpad4: ["choice4"],
};

const PAD_BUTTONS: Record<number, Action[]> = {
  0: ["jump", "confirm"], 1: ["crouch"], 2: ["interact"], 3: ["journal"],
  9: ["pause"], 10: ["sprint"], 12: ["up"], 13: ["down"],
};

export class Input {
  private keys = new Set<string>();
  private actionsHeld = new Set<Action>();
  private actionsPressed = new Set<Action>();
  private prevPad = new Set<Action>();
  private mouse = { dx: 0, dy: 0 };
  private padLook = { x: 0, y: 0 };
  private padMove = { x: 0, y: 0 };
  sensitivity = 0.0022;
  invertY = false;

  constructor(private canvas: HTMLElement) {
    window.addEventListener("keydown", (e) => {
      if (KEYS[e.code] && !e.ctrlKey) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      for (const a of KEYS[e.code] ?? []) this.actionsPressed.add(a);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => this.keys.clear());
    window.addEventListener("mousemove", (e) => {
      // Pointer lock can be refused (embedded pages, some browsers): fall back to
      // drag-to-look with the left button held over the game view.
      if (this.locked || ((e.buttons & 1) === 1 && e.target === this.canvas)) {
        this.mouse.dx += e.movementX;
        this.mouse.dy += e.movementY;
      }
    });
  }

  get locked(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  requestLock(): void {
    if (!this.locked) this.canvas.requestPointerLock?.()?.catch?.(() => {});
  }

  releaseLock(): void {
    if (this.locked) document.exitPointerLock();
  }

  /** Call once per frame before reading. */
  update(): void {
    this.actionsHeld.clear();
    for (const k of this.keys) for (const a of KEYS[k] ?? []) this.actionsHeld.add(a);

    const pad = [...(navigator.getGamepads?.() ?? [])].find((p) => p && p.connected);
    const padNow = new Set<Action>();
    this.padMove = { x: 0, y: 0 };
    this.padLook = { x: 0, y: 0 };
    if (pad) {
      const dz = (v: number) => (Math.abs(v) < 0.15 ? 0 : v);
      this.padMove = { x: dz(pad.axes[0] ?? 0), y: -dz(pad.axes[1] ?? 0) };
      this.padLook = { x: dz(pad.axes[2] ?? 0), y: dz(pad.axes[3] ?? 0) };
      pad.buttons.forEach((b, i) => {
        if (b.pressed) for (const a of PAD_BUTTONS[i] ?? []) padNow.add(a);
      });
    }
    for (const a of padNow) {
      this.actionsHeld.add(a);
      if (!this.prevPad.has(a)) this.actionsPressed.add(a);
    }
    this.prevPad = padNow;
  }

  /** Call at the end of each frame. */
  endFrame(): void {
    this.actionsPressed.clear();
    this.mouse.dx = this.mouse.dy = 0;
  }

  held(a: Action): boolean {
    return this.actionsHeld.has(a);
  }

  pressed(a: Action): boolean {
    return this.actionsPressed.has(a);
  }

  /** Movement intent: x = right, y = forward, magnitude 0..1. */
  move(): { x: number; y: number } {
    const k = (c: string) => (this.keys.has(c) ? 1 : 0);
    let x = k("KeyD") - k("KeyA");
    let y = k("KeyW") - k("KeyS");
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    if (!x && !y) return this.padMove;
    return { x, y };
  }

  /** Look delta in radians for this frame. */
  look(dt: number): { yaw: number; pitch: number } {
    const padSpeed = 2.6;
    return {
      yaw: -this.mouse.dx * this.sensitivity - this.padLook.x * padSpeed * dt,
      pitch: (this.invertY ? 1 : -1) * (this.mouse.dy * this.sensitivity + this.padLook.y * padSpeed * dt),
    };
  }
}
