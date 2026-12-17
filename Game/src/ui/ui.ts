import type { Input } from "../core/input";

/** DOM overlay: HUD, prompt, toasts, dialogue, reader, screens. */

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);

export interface DialogueChoice {
  text: string;
  /** Hidden unless true. */
  when?: () => boolean;
  /** Shown but disabled unless true (e.g. can't afford the bribe). */
  enabled?: () => boolean;
  tag?: string;
  do?: () => void;
  /** Next node id, or null/undefined to end the conversation. */
  next?: string | null | (() => string | null);
}

export interface DialogueNode {
  speaker: string;
  text: string | (() => string);
  choices?: DialogueChoice[];
}

export type Dialogue = Record<string, DialogueNode> & { start: DialogueNode };

export class UI {
  private toastsEl = $("#toasts");
  private dlg: { d: Dialogue; node: DialogueNode; sel: number; visible: DialogueChoice[]; onEnd?: () => void } | null = null;
  private reader: { onClose?: () => void } | null = null;

  constructor(private input: Input) {
    $("#dialogue").addEventListener("click", (e) => {
      const li = (e.target as HTMLElement).closest("li");
      if (li && this.dlg) this.pick(Number(li.dataset.i));
    });
  }

  get busy(): boolean {
    return !!this.dlg || !!this.reader;
  }

  // ---- HUD -------------------------------------------------------------------
  money(total: number): void {
    $("#hud-money").innerHTML = `¥${total.toLocaleString("en-US")}<small>yen</small>`;
  }

  heat(level: number, max: number): void {
    $("#hud-heat").innerHTML = `Heat ${Array.from({ length: max }, (_, i) => `<i class="${i < level ? "on" : ""}"></i>`).join("")}`;
  }

  objectives(title: string | null, items: { text: string; done?: boolean; optional?: boolean }[]): void {
    const el = $("#hud-objectives");
    el.classList.toggle("hidden", !title);
    if (!title) return;
    el.innerHTML = `<h3>${esc(title)}</h3><ul>${items
      .map((i) => `<li class="${i.done ? "done" : ""} ${i.optional ? "optional" : ""}">${esc(i.text)}</li>`)
      .join("")}</ul>`;
  }

  prompt(text: string | null, hold = 0, holdSeconds = 0): void {
    const el = $("#prompt");
    el.classList.toggle("hidden", !text || this.busy);
    if (!text) return;
    el.innerHTML = `<kbd><span class="fill" style="width:${Math.round(hold * 100)}%"></span>E</kbd><span>${esc(text)}</span>${
      holdSeconds ? `<span class="hold">hold</span>` : ""
    }`;
  }

  toast(html: string, kind: "info" | "good" | "bad" | "lead" = "info", seconds = 6): void {
    const t = document.createElement("div");
    t.className = `toast ${kind}`;
    t.innerHTML = html;
    this.toastsEl.prepend(t);
    while (this.toastsEl.children.length > 6) this.toastsEl.lastElementChild!.remove();
    setTimeout(() => t.classList.add("out"), seconds * 1000);
    setTimeout(() => t.remove(), seconds * 1000 + 700);
  }

  suspicion(screen: { x: number; y: number } | null, value: number, hot: boolean): void {
    const el = $("#suspicion");
    el.classList.toggle("hidden", !screen || value <= 0.01);
    if (!screen) return;
    el.style.left = `${screen.x}px`;
    el.style.top = `${screen.y}px`;
    el.style.setProperty("--v", value.toFixed(3));
    el.classList.toggle("hot", hot);
    el.textContent = value > 0.6 ? "!" : "?";
  }

  fade(on: boolean, text = ""): Promise<void> {
    const el = $("#fade");
    el.textContent = text;
    el.classList.toggle("on", on);
    return new Promise((r) => setTimeout(r, 650));
  }

  debug(text: string | null): void {
    const el = $("#debug");
    el.classList.toggle("hidden", !text);
    if (text) el.textContent = text;
  }

  // ---- Dialogue -------------------------------------------------------------
  openDialogue(d: Dialogue, onEnd?: () => void): void {
    this.dlg = { d, node: d.start, sel: 0, visible: [], onEnd };
    this.renderDialogue();
  }

  private renderDialogue(): void {
    const el = $("#dialogue");
    if (!this.dlg) {
      el.classList.add("hidden");
      return;
    }
    const { node } = this.dlg;
    const choices = node.choices?.filter((c) => !c.when || c.when()) ?? [{ text: "…", next: null }];
    this.dlg.visible = choices;
    this.dlg.sel = Math.min(this.dlg.sel, choices.length - 1);
    const text = typeof node.text === "function" ? node.text() : node.text;
    el.innerHTML = `<div class="speaker">${esc(node.speaker)}</div><div class="line">${esc(text)}</div><ol>${choices
      .map((c, i) => {
        const off = c.enabled && !c.enabled();
        return `<li data-i="${i}" class="${i === this.dlg!.sel ? "sel" : ""}" style="${off ? "opacity:.4" : ""}"><span class="n">${i + 1}</span>${
          c.tag ? `<span class="tag">[${esc(c.tag)}]</span>` : ""
        }${esc(c.text)}</li>`;
      })
      .join("")}</ol><div class="hint">1–${choices.length} or ↑/↓ + E to choose</div>`;
    el.classList.remove("hidden");
  }

  private pick(i: number): void {
    if (!this.dlg) return;
    const c = this.dlg.visible[i];
    if (!c || (c.enabled && !c.enabled())) return;
    c.do?.();
    const next = typeof c.next === "function" ? c.next() : c.next;
    if (next && this.dlg && this.dlg.d[next]) {
      this.dlg.node = this.dlg.d[next];
      this.dlg.sel = 0;
      this.renderDialogue();
    } else {
      const end = this.dlg?.onEnd;
      this.dlg = null;
      this.renderDialogue();
      end?.();
    }
  }

  /** Choose option `i` (0-based) of the open dialogue — used by keys and the playtest harness. */
  choose(i: number): void {
    this.pick(i);
  }

  dialogueOptions(): string[] {
    return this.dlg?.visible.map((c) => c.text) ?? [];
  }

  // ---- Reader ----------------------------------------------------------------
  openReader(title: string, paragraphs: string[], onClose?: () => void): void {
    const el = $("#reader");
    el.innerHTML = `<h2>${esc(title)}</h2>${paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")}<div class="hint">[E] close</div>`;
    el.classList.remove("hidden");
    this.reader = { onClose };
  }

  closeReader(): void {
    if (!this.reader) return;
    const cb = this.reader.onClose;
    this.reader = null;
    $("#reader").classList.add("hidden");
    cb?.();
  }

  /** Handle dialogue / reader keys. Call once per frame. */
  update(): void {
    if (this.reader) {
      if (this.input.pressed("confirm") || this.input.pressed("pause")) this.closeReader();
      return;
    }
    if (!this.dlg) return;
    const n = this.dlg.visible.length;
    if (this.input.pressed("up")) this.dlg.sel = (this.dlg.sel + n - 1) % n;
    if (this.input.pressed("down")) this.dlg.sel = (this.dlg.sel + 1) % n;
    if (this.input.pressed("up") || this.input.pressed("down")) this.renderDialogue();
    const keys = ["choice1", "choice2", "choice3", "choice4"] as const;
    for (let i = 0; i < keys.length; i++) if (this.input.pressed(keys[i])) return this.pick(i);
    if (this.input.pressed("confirm")) this.pick(this.dlg.sel);
  }

  // ---- Screens ------------------------------------------------------------------
  screen(id: string, show: boolean): void {
    $(`#${id}`).classList.toggle("hidden", !show);
  }

  setHtml(sel: string, html: string): void {
    $(sel).innerHTML = html;
  }
}
