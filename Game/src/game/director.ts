import * as THREE from "three";
import type { Audio } from "../core/audio";
import { Guard } from "../actors/guard";
import { Npc } from "../actors/npc";
import type { Player } from "../actors/player";
import { BRIBE_COST, ColdStorage } from "../content/coldStorage";
import { Approach, Faction, FactionName, Flag, LeadName } from "../content/tags";
import type { Dialogue } from "../ui/ui";
import type { UI } from "../ui/ui";
import type { CollisionWorld, Vec3 } from "../world/collision";
import type { DoorSpec, LevelRefs } from "../world/level";
import type { Campaign } from "./campaign";
import { MAX_HEAT } from "./campaign";
import { InteractionSystem, type Interactable } from "./interaction";
import type { MissionSystem } from "./missions";

const M = ColdStorage.id;
const O = ColdStorage.obj;
const yen = (n: number) => `¥${n.toLocaleString("en-US")}`;

interface DoorState {
  spec: DoorSpec;
  base: THREE.Vector3;
  t: number;
  target: number;
}

/**
 * Wires the Higashi-Kagerō block into the "Cold Storage" vertical slice:
 * interactables, dialogue, the guard, doors, objectives and world reactions.
 */
export class Director {
  readonly interaction: InteractionSystem;
  readonly guard: Guard;
  readonly npcs: Record<string, Npc> = {};
  private doors = new Map<string, DoorState>();
  private inRegion = new Set<string>();
  private carrying = false;
  /** True while the player is inside any building (rain and street audio drop out). */
  indoors = false;
  private busyFail = false;
  onSliceComplete?: () => void;
  onSave?: () => void;

  constructor(
    private scene: THREE.Scene,
    private level: LevelRefs,
    private collision: CollisionWorld,
    private player: Player,
    private campaign: Campaign,
    private missions: MissionSystem,
    private ui: UI,
    private audio: Audio,
  ) {
    this.interaction = new InteractionSystem(collision);
    const A = level.anchors;

    for (const d of level.doors)
      this.doors.set(d.id, { spec: d, base: d.object.position.clone(), t: 0, target: 0 });
    // The konbini shutter starts rolled up (it only comes down if Mori is burned).
    const ks = this.doors.get("door.konbiniShutter");
    if (ks) ks.t = ks.target = 1;

    // --- Characters ------------------------------------------------------------
    const add = (key: string, npc: Npc) => {
      this.npcs[key] = npc;
      scene.add(npc.figure.root);
    };
    add("mori", new Npc("Mori", { jacket: 0x1d6b5a, trousers: 0x23262d, skin: 0xd2a789, hair: 0x5a5a5a, build: 1.05 }, A.mori, -Math.PI / 2));
    add("attendant", new Npc("Endo", { jacket: 0x5b4a3a, trousers: 0x2a2a2a, skin: 0xc49372, hair: 0x1a1a1a, build: 1.15 }, A.attendant, -Math.PI / 2));
    add("courier", new Npc("Sato", { jacket: 0x101014, trousers: 0x101014, skin: 0xe0b89a, hair: 0xd9d9e8, accent: 0xc86bff }, A.courier, Math.PI));
    add("smoker", new Npc("Local", { jacket: 0x6b2b33, trousers: 0x2b2b33, skin: 0xb07f5f, hair: 0x2b1b10 }, A.smoker, -2.2));
    add("shopper", new Npc("Shopper", { jacket: 0xd9c9a0, trousers: 0x3a4a6a, skin: 0xe8c0a0, hair: 0x3a2010, height: 1.62 }, A.shopper, Math.PI / 2));
    this.npcs.courier.visible = false;

    this.guard = new Guard(level.guardRoute[0], level.guardRoute, collision);
    scene.add(this.guard.figure.root);
    this.guard.onCaught = () => void this.caught();

    this.buildInteractables();
    this.wireEvents();
  }

  // ---------------------------------------------------------------------------
  // State helpers
  // ---------------------------------------------------------------------------
  private get active() {
    return this.missions.status(M) === "Active";
  }
  private done(obj: string) {
    return this.missions.isObjectiveComplete(M, obj);
  }
  private get hasCase() {
    return this.active && this.done(O.recoverCase) && this.carrying;
  }

  private setCarrying(on: boolean): void {
    this.carrying = on;
    const kase = this.level.props.case;
    if (on) {
      this.player.figure.hold(kase);
    } else {
      this.player.figure.hold(undefined);
      const [x, y, z] = this.level.anchors.case;
      kase.position.set(x, y, z - 0.1);
      kase.rotation.set(0, 0, 0);
      this.scene.getObjectByName("dynamic")!.add(kase);
    }
    kase.visible = on || !(this.missions.status(M) === "Completed");
  }

  openDoor(id: string, open = true): void {
    const d = this.doors.get(id);
    if (!d) return;
    d.target = open ? 1 : 0;
    if (!open) this.collision.setEnabled(id, true);
  }

  isOpen(id: string): boolean {
    return (this.doors.get(id)?.target ?? 0) === 1;
  }

  // ---------------------------------------------------------------------------
  // Interactables
  // ---------------------------------------------------------------------------
  private buildInteractables(): void {
    const A = this.level.anchors;
    const I = (i: Interactable) => this.interaction.add(i);

    I({
      id: "terminal",
      pos: A.apartmentTerminal,
      prompt: () => "Check job board",
      interact: () => {
        this.audio.ui();
        this.ui.openReader("KAGERŌ LOCAL BOARD  ·  anonymous listings", this.jobBoard());
        this.campaign.setFlag(Flag.CheckedTerminal);
      },
    });
    I({
      id: "photo",
      pos: A.photo,
      range: 1.8,
      prompt: () => "Look at photo",
      interact: () =>
        this.ui.openReader("Photo", [
          "Your old unit, six people in grey-green fatigues squinting into a sun that isn't Tokyo's.",
          "Two faces are scratched out with a pen. You don't remember doing that.",
        ]),
    });
    I({
      id: "notice",
      pos: A.notice,
      range: 1.8,
      prompt: () => "Read notice",
      interact: () =>
        this.ui.openReader("立退通知 — Notice to vacate", [
          "Kagerō Housing Association.",
          "Rent arrears: ¥84,000. Payment is due by 31 December 2077.",
          "Failure to pay will result in eviction and transfer of the debt to a collection partner.",
          "(Someone has written underneath: 'they mean Mori's people'.)",
        ]),
    });
    I({
      id: "door.apartment",
      pos: A.apartmentDoor,
      range: 2.0,
      prompt: () => (this.isOpen("door.apartment") ? "Close door" : "Open door"),
      interact: () => {
        this.audio.door();
        this.openDoor("door.apartment", !this.isOpen("door.apartment"));
      },
    });
    I({
      id: "vending",
      pos: A.vending,
      prompt: () => "Buy canned coffee (¥150)",
      interact: () => {
        if (this.campaign.trySpend(150)) {
          this.audio.money();
          this.ui.toast("A can of hot <b>Boss-Black</b>-style coffee drops. It's the good kind.", "info", 4);
        } else this.ui.toast("Not enough cash.", "bad");
      },
    });
    I({
      id: "mori",
      pos: A.moriTalk,
      range: 2.6,
      prompt: () => (this.npcs.mori.visible ? "Talk to Mori" : null),
      interact: () => this.talk(this.moriDialogue()),
    });
    I({
      id: "konbiniShutter",
      pos: [18, 2.9, 1.3],
      prompt: () => (this.campaign.hasFlag(Flag.ContactBurned) ? "YoruMart (closed)" : null),
      interact: () => this.ui.toast("The shutter is down. A note: 'Closed for stocktake.' It's never closed.", "bad"),
    });
    I({
      id: "stickyNote",
      pos: A.stickyNote,
      range: 1.8,
      prompt: () => "Read sticky note",
      interact: () => {
        this.ui.openReader("Sticky note (Mori's handwriting)", ["カゲロウ倉庫 — side door", "0714", "— M."]);
        if (!this.campaign.hasFlag(Flag.HasLockupCode)) {
          this.campaign.setFlag(Flag.HasLockupCode);
          this.ui.toast("You memorise the side-door code.", "good");
        }
      },
    });
    I({
      id: "attendant",
      pos: A.attendantTalk,
      range: 2.4,
      prompt: () => "Talk to the attendant",
      interact: () => this.talk(this.attendantDialogue()),
    });
    I({
      id: "gate",
      pos: A.gate,
      range: 1.8,
      prompt: () => (this.isOpen("door.gate") ? null : "Locked gate"),
      interact: () => this.ui.toast("Locked. The attendant has the gate control.", "info", 4),
    });
    I({
      id: "keypad",
      pos: A.keypad,
      range: 1.8,
      prompt: () => {
        if (this.isOpen("door.side")) return null;
        if (!this.active) return "Keypad (locked)";
        return this.campaign.hasFlag(Flag.HasLockupCode) ? "Enter code 0714" : "Spoof keypad";
      },
      hold: () => (this.active && !this.campaign.hasFlag(Flag.HasLockupCode) ? 3 : 0),
      interact: () => {
        if (!this.active) return this.ui.toast("Red light. Nothing to do here yet.", "info", 4);
        const stealth = this.campaign.hasFlag(Flag.HasLockupCode);
        if (stealth) this.audio.ui();
        else this.audio.hack();
        this.missions.chooseApproach(M, stealth ? Approach.Stealth : Approach.Technical);
        this.openDoor("door.side");
        this.level.mats.keypad.color.set(0x33ff88);
        this.ui.toast(stealth ? "Green light. The side door unlocks." : "The keypad accepts a spoofed maintenance token — and logs it.", stealth ? "good" : "bad");
      },
    });
    I({
      id: "shutter",
      pos: A.shutter,
      range: 2.2,
      prompt: () => (this.isOpen("door.shutter") ? null : this.active ? "Force the shutter" : "Shutter (locked)"),
      hold: () => (this.active ? 1.5 : 0),
      interact: () => {
        if (!this.active) return this.ui.toast("Padlocked. And there's an Aegis alarm sticker on it.", "info", 4);
        this.missions.chooseApproach(M, Approach.Direct);
        this.openDoor("door.shutter");
        this.audio.shutter();
        this.audio.alarm();
        this.guard.alarm(this.level.anchors.alarmSpot);
        this.ui.toast("<b>Alarm!</b> The guard is coming to check the shutter.", "bad");
      },
    });
    I({
      id: "case",
      pos: A.case,
      range: 1.8,
      prompt: () => (this.active && !this.done(O.recoverCase) ? "Take Kuroda's case" : null),
      interact: () => {
        this.missions.completeObjective(M, O.recoverCase);
        this.setCarrying(true);
        this.audio.ui();
      },
    });
    I({
      id: "unitTerminal",
      pos: A.unitTerminal,
      range: 1.9,
      prompt: () => (this.hasCase && !this.campaign.hasFlag(Flag.ReadDrive) ? "Plug the drive into the old terminal" : null),
      interact: () => {
        this.audio.hack();
        this.ui.openReader("FREE CLINIC HIGASHI-KAGERŌ — patient intake (export)", this.driveRecords(), () => {
          this.missions.completeObjective(M, O.readDrive);
          this.campaign.setFlag(Flag.ReadDrive);
          this.ui.toast("Now you know what you're carrying. Mori isn't the only one who'd want it.", "lead", 8);
        });
      },
    });
    I({
      id: "courier",
      pos: [A.courier[0], A.courier[1], A.courier[2] + 1.4],
      range: 2.4,
      prompt: () => (this.npcs.courier.visible ? "Talk to the courier" : null),
      interact: () => this.talk(this.courierDialogue()),
    });
    I({
      id: "clinicDoor",
      pos: A.clinicDoor,
      range: 2.0,
      prompt: () => "Knock twice",
      interact: () => {
        this.audio.door();
        this.talk(this.clinicDialogue());
      },
    });
    I({
      id: "smoker",
      pos: [A.smoker[0], A.smoker[1], A.smoker[2] + 1.4],
      range: 2.2,
      prompt: () => "Talk",
      interact: () => this.ui.toast(this.smallTalk("smoker"), "info", 6),
    });
    I({
      id: "shopper",
      pos: [A.shopper[0], A.shopper[1], A.shopper[2] + 1.3],
      range: 2.2,
      prompt: () => "Talk",
      interact: () => this.ui.toast(this.smallTalk("shopper"), "info", 6),
    });
  }

  private talk(d: Dialogue): void {
    this.audio.ui();
    this.ui.openDialogue(d);
  }

  private smallTalk(who: "smoker" | "shopper"): string {
    const c = this.campaign;
    if (who === "smoker") {
      if (c.hasFlag(Flag.LeadClinic)) return "<b>Local:</b> “Doc Ishida says you did right by her. Round here, that's currency.”";
      if (c.hasFlag(Flag.ContactBurned)) return "<b>Local:</b> “Mori's shutter's been down all night. Someone crossed him. Wasn't you, was it?”";
      if (c.heat >= 2) return "<b>Local:</b> “Aegis drones have been sweeping this street. Keep your head down.”";
      return "<b>Local:</b> “Rain's not stopping till March. Neither's the rent.”";
    }
    if (c.standing(Faction.Neighborhood) === "Friendly") return "<b>Shopper:</b> “Oh — you're the one who helped the clinic. Thank you.”";
    return "<b>Shopper:</b> “The onigiri are half price after midnight. Don't tell Mori I told you.”";
  }

  // ---------------------------------------------------------------------------
  // Texts
  // ---------------------------------------------------------------------------
  private jobBoard(): string[] {
    const c = this.campaign;
    const lines = [
      "▶ RECOVERY — collateral retrieval near Kagerō Storage. Debtor: K. KURODA (lease defaulted). Discreet, ex-service preferred. Ask for MORI, YoruMart, night shift. ¥30,000.",
      "▶ WANTED — courier with own bike. Must not ask what's in the box.",
      "▶ LOST — grey cat, answers to 'Mochi'. Last seen on the clinic's back step.",
      "✉ Kagerō Housing Assoc.: Rent arrears ¥84,000. FINAL NOTICE.",
    ];
    if (c.hasFlag(Flag.LeadSyndicate)) lines.unshift("✉ M.: 'Good work. Same time next week. Bring nothing but yourself.'");
    if (c.hasFlag(Flag.LeadBrokers)) lines.unshift("✉ (unknown sender): 'Akihabara, Electric Quarter. Ask for the Fridge. You have credit.'");
    if (c.hasFlag(Flag.LeadClinic)) lines.unshift("✉ Dr. Ishida: 'Mochi came home. So did 1,137 people's records. Knock twice whenever you need patching.'");
    return lines;
  }

  private driveRecords(): string[] {
    return [
      "#0412  Tran, M.        34  residency: NONE     dx: fractured wrist (site injury)",
      "#0413  Okafor, B.      51  residency: EXPIRED  dx: diabetic, insulin supply",
      "#0418  Reyes, L.        9  residency: NONE     dx: asthma",
      "#0421  Kim, S.         27  residency: NONE     dx: neural-port infection",
      "#0430  Hayashi, R.     68  residency: REVOKED  dx: post-implant rejection",
      "… 1,137 records. Names, faces, home addresses, biometric hashes.",
      "",
      "Export header:  PREPARED FOR: buyer ref AEGIS-PS / Q4 compliance audit",
      "",
      "Kuroda didn't borrow against this. He stole it — and someone with a corporate letterhead was going to buy it.",
    ];
  }

  // ---------------------------------------------------------------------------
  // Dialogue
  // ---------------------------------------------------------------------------
  private moriDialogue(): Dialogue {
    const c = this.campaign;
    const firstMeeting = !c.hasFlag(Flag.MetContact);
    c.setFlag(Flag.MetContact);
    const status = this.missions.status(M);
    const accept = () => this.missions.start(M);
    const getIn: Dialogue["start"] = {
      speaker: "Mori",
      text: "Attendant's on till two and he's lazy — he might wave you through. Side door in the alley has a keypad. Front shutter's alarmed; Aegis contract. Your call how you get in.",
      choices: [{ text: "Got it.", next: null }],
    };

    if (status === "Active" && this.done(O.recoverCase)) {
      const deliver = () => {
        this.missions.completeObjective(M, O.decideCase);
        this.missions.resolve(M, ColdStorage.out.delivered);
        this.setCarrying(false);
        this.level.props.case.visible = false;
      };
      return {
        start: {
          speaker: "Mori",
          text: "That's the one. Hand it over.",
          choices: [
            { text: "Here. ¥30,000, as agreed.", tag: "Deliver", do: deliver, next: "paid" },
            { text: "Do you know what's on this drive?", when: () => c.hasFlag(Flag.ReadDrive), next: "drive" },
            { text: "Not yet.", next: null },
          ],
        },
        drive: {
          speaker: "Mori",
          text: "Names. Faces. Clinic paperwork. People without papers are worth more on paper than in person. That's not my problem, and it isn't yours.",
          choices: [
            { text: "…Fine. Take it.", tag: "Deliver", do: deliver, next: "paid" },
            { text: "I'll hang on to it for now.", next: null },
          ],
        },
        paid: {
          speaker: "Mori",
          text: "Cash. Count it at home, not in my shop. Come back next week — I'll have more for someone who doesn't ask questions.",
          choices: [{ text: "See you next week.", next: null }],
        },
      };
    }
    if (status === "Active") {
      return {
        start: {
          speaker: "Mori",
          text: "Case isn't going to walk here by itself. Unit fourteen, Kagerō Storage.",
          choices: [
            { text: "How do I get in again?", next: "getIn" },
            { text: "On it.", next: null },
          ],
        },
        getIn,
      };
    }
    if (status === "Completed") {
      const outcome = this.missions.state(M)?.outcome;
      return {
        start: {
          speaker: "Mori",
          text:
            outcome === ColdStorage.out.returned
              ? "Heard you took a detour to the clinic. That case was owed to people who don't forget. Neither do I."
              : "Next week. Not before. And buy something — you're blocking the onigiri.",
          choices: [{ text: "Leave.", next: null }],
        },
      };
    }
    // NotStarted or Failed
    const failed = status === "Failed";
    return {
      start: failed
        ? {
            speaker: "Mori",
            text: "Security had your face on the feed. Embarrassing. The case is still in there. Go back when it's quiet.",
            choices: [
              { text: "I'll go back.", do: accept, next: "getIn" },
              { text: "Later.", next: null },
            ],
          }
        : firstMeeting
          ? {
              speaker: "Mori",
              text: "You're the one off the job board. Ex-military — you stand like it. Nobody here cares why you left, which is the nicest thing this city will ever do for you.",
              choices: [
                { text: "I need work. Rent's due.", next: "job" },
                { text: "Depends who's asking.", next: "who" },
              ],
            }
          : {
              speaker: "Mori",
              text: "Back about the lockup?",
              choices: [
                { text: "Tell me about the job again.", next: "job" },
                { text: "Just buying coffee.", next: null },
              ],
            },
      who: {
        speaker: "Mori",
        text: "Someone who pays cash and doesn't ask for your discharge papers. Interested or not?",
        choices: [
          { text: "Go on.", next: "job" },
          { text: "Not tonight.", next: null },
        ],
      },
      job: {
        speaker: "Mori",
        text: "Kagerō Storage, down the street, unit fourteen. A man called Kuroda skipped on what he owes and left collateral — a hard case. I want it before his friends think of it. ¥30,000 when it's on this counter.",
        choices: [
          { text: "What's in the case?", next: "case" },
          { text: "I'm in.", tag: "Accept", do: accept, next: "getIn" },
          { text: "Not now.", next: null },
        ],
      },
      case: {
        speaker: "Mori",
        text: "Collateral. You don't need to open it. I'd rather you didn't.",
        choices: [
          { text: "I'm in.", tag: "Accept", do: accept, next: "getIn" },
          { text: "Not now.", next: null },
        ],
      },
      getIn,
    };
  }

  private attendantDialogue(): Dialogue {
    const c = this.campaign;
    if (!this.active) {
      return { start: { speaker: "Endo (attendant)", text: "We're closed. Lockups open at eight.", choices: [{ text: "Leave.", next: null }] } };
    }
    if (this.isOpen("door.gate")) {
      return { start: { speaker: "Endo (attendant)", text: "Gate's open. Be quick, and keep your face off my cameras.", choices: [{ text: "Leave.", next: null }] } };
    }
    const letIn = () => {
      this.missions.chooseApproach(M, Approach.Social);
      this.openDoor("door.gate");
      this.guard.authorized = true;
      this.audio.door();
    };
    return {
      start: {
        speaker: "Endo (attendant)",
        text: "Lockups are closed till morning. Unless you've got a reason I care about.",
        choices: [
          {
            text: "Mori sent me. Kuroda's unit — he's three months behind.",
            tag: "Bluff",
            when: () => c.hasFlag(Flag.CheckedTerminal),
            do: letIn,
            next: "bluff",
          },
          { text: "I'm here for a friend's unit.", when: () => !c.hasFlag(Flag.CheckedTerminal), next: "noName" },
          {
            text: `Here's ${yen(BRIBE_COST)} for your trouble.`,
            tag: `Bribe ${yen(BRIBE_COST)}`,
            enabled: () => c.money >= BRIBE_COST,
            do: () => {
              c.trySpend(BRIBE_COST);
              this.audio.money();
              letIn();
            },
            next: "bribe",
          },
          { text: "Never mind.", next: null },
        ],
      },
      noName: {
        speaker: "Endo (attendant)",
        text: "Which friend? Which unit? …That's what I thought.",
        choices: [{ text: "Leave.", next: null }],
      },
      bluff: {
        speaker: "Endo (attendant)",
        text: "…Mori. Of course. Fourteen's at the back. I'll tell the guard you're a contractor. I didn't see you.",
        choices: [{ text: "Thanks.", next: null }],
      },
      bribe: {
        speaker: "Endo (attendant)",
        text: "Fourteen's at the back. Guard's been told you're a contractor. You've got ten minutes.",
        choices: [{ text: "Thanks.", next: null }],
      },
    };
  }

  private courierDialogue(): Dialogue {
    const sell = () => {
      this.missions.completeObjective(M, O.decideCase);
      this.missions.resolve(M, ColdStorage.out.sold);
      this.setCarrying(false);
      this.level.props.case.visible = false;
    };
    return {
      start: {
        speaker: "Sato (courier)",
        text: "You're carrying something of Kuroda's. Word moves fast in Kagerō. My people buy data, not luggage — ¥55,000 for the drive. Now, before Mori's boys notice.",
        choices: [
          { text: "Deal.", tag: "Sell ¥55,000", do: sell, next: "sold" },
          { text: "Who are your people?", next: "who" },
          { text: "Not interested.", next: null },
        ],
      },
      who: {
        speaker: "Sato (courier)",
        text: "People who know what a thousand clean identities are worth to a corp with a compliance problem. Yes or no?",
        choices: [
          { text: "Deal.", tag: "Sell ¥55,000", do: sell, next: "sold" },
          { text: "No.", next: null },
        ],
      },
      sold: {
        speaker: "Sato (courier)",
        text: "Pleasure. Forget my face — and maybe stay out of YoruMart for a while.",
        choices: [{ text: "Leave.", next: null }],
      },
    };
  }

  private clinicDialogue(): Dialogue {
    const c = this.campaign;
    if (c.hasFlag(Flag.LeadClinic)) {
      return { start: { speaker: "Dr. Ishida", text: "If you need patching up, knock twice. You're on the list now.", choices: [{ text: "Thanks, doc.", next: null }] } };
    }
    if (this.hasCase && c.hasFlag(Flag.ReadDrive)) {
      const give = () => {
        this.missions.completeObjective(M, O.decideCase);
        this.missions.resolve(M, ColdStorage.out.returned);
        this.setCarrying(false);
        this.level.props.case.visible = false;
      };
      return {
        start: {
          speaker: "Dr. Ishida",
          text: "(The door opens a hand's width. A woman in a stained lab coat.) We're closed.",
          choices: [
            { text: "I have your patients' records.", next: "records" },
            { text: "Wrong door.", next: null },
          ],
        },
        records: {
          speaker: "Dr. Ishida",
          text: "(She stares at the case for a long time.) Kuroda stole those from our intake server. If they're sold, people get deported — or worse. What do you want for it?",
          choices: [
            { text: "Nothing. Take it.", tag: "Return", do: give, next: "thanks" },
            { text: "Just checking it was yours.", next: null },
          ],
        },
        thanks: {
          speaker: "Dr. Ishida",
          text: "…Come in. Your hand's bleeding. No, I'm not charging you. Here — ¥5,000, it's what's in the collection jar. Don't argue with a doctor.",
          choices: [{ text: "Thank you.", next: null }],
        },
      };
    }
    if (this.hasCase) {
      return {
        start: {
          speaker: "Dr. Ishida",
          text: "(The door opens a hand's width. Her eyes go straight to the case, then to you.) We're closed. Unless you're bleeding.",
          choices: [{ text: "Sorry. Wrong door.", next: null }],
        },
      };
    }
    return {
      start: { speaker: "Clinic", text: "(No answer. A light flickers behind the frosted glass, then goes out.)", choices: [{ text: "Leave.", next: null }] },
    };
  }

  // ---------------------------------------------------------------------------
  // Events, feedback, autosave
  // ---------------------------------------------------------------------------
  private wireEvents(): void {
    const c = this.campaign;
    c.on("money", (total, delta) => {
      this.ui.money(total);
      if (Math.abs(delta) >= 1000) this.ui.toast(`${delta > 0 ? "+" : "−"}${yen(Math.abs(delta))}`, delta > 0 ? "good" : "bad", 5);
      if (delta > 0) this.audio.money();
    });
    c.on("heat", (h, delta) => {
      this.ui.heat(h, MAX_HEAT);
      if (delta > 0) this.ui.toast(`Heat +${delta}. Someone has your description.`, "bad", 5);
    });
    c.on("reputation", (f, v, delta) => {
      this.ui.toast(`${FactionName[f] ?? f} <b>${delta > 0 ? "+" : ""}${delta}</b> · ${c.standing(f)} (${v})`, delta > 0 ? "good" : "bad", 7);
    });
    c.on("flag", (f, set) => {
      if (set && LeadName[f]) this.ui.toast(`New lead: <b>${LeadName[f]}</b>`, "lead", 9);
    });
    c.on("consequences", (cq) => {
      if (cq.summary) this.ui.toast(cq.summary, "info", 10);
      this.onSave?.();
    });
    this.missions.on("status", (_id, s) => {
      if (s === "Active") this.ui.toast("Job accepted: <b>Cold Storage</b>", "lead", 5);
      if (s === "Completed") this.ui.toast("Job complete: <b>Cold Storage</b>", "good", 6);
      if (s === "Failed") this.ui.toast("Job failed: <b>Cold Storage</b>", "bad", 6);
      this.onSave?.();
    });
    this.missions.on("objective", (_id, obj) => {
      const def = this.missions.definition(M)!;
      const text = def.objectives.find((o) => o.id === obj)?.description ?? obj;
      this.ui.toast(`✓ ${text}`, "good", 4);
      this.onSave?.();
    });
  }

  /** Restore world state after loading a save (player is at the apartment). */
  applyLoadedState(): void {
    const st = this.missions.state(M);
    if (st?.status === "Active") {
      if (st.approach === Approach.Social) {
        this.openDoor("door.gate");
        this.guard.authorized = true;
      }
      if (st.approach === Approach.Stealth || st.approach === Approach.Technical) this.openDoor("door.side");
      if (st.approach === Approach.Direct) this.openDoor("door.shutter");
      if (st.completedObjectives.includes(O.recoverCase)) this.setCarrying(true);
    }
    if (st?.status === "Completed") this.level.props.case.visible = false;
    if (this.campaign.hasFlag(Flag.ContactBurned)) {
      const ks = this.doors.get("door.konbiniShutter")!;
      ks.t = ks.target = 0;
    }
  }

  private async caught(): Promise<void> {
    if (this.busyFail) return;
    this.busyFail = true;
    this.audio.caught();
    this.player.frozen = true;
    await this.ui.fade(true, "Caught by Kagerō Storage security");
    this.missions.fail(M);
    // Reset the lockup for a clean retry.
    this.setCarrying(false);
    this.level.props.case.visible = true;
    for (const id of ["door.gate", "door.side", "door.shutter"]) {
      this.openDoor(id, false);
      this.snapDoor(id);
    }
    this.level.mats.keypad.color.set(0xff3344);
    this.guard.authorized = false;
    this.guard.reset();
    this.player.teleport(this.level.spawn.pos, this.level.spawn.yaw);
    this.openDoor("door.apartment", false);
    this.snapDoor("door.apartment");
    await new Promise((r) => setTimeout(r, 900));
    await this.ui.fade(false);
    this.player.frozen = false;
    this.busyFail = false;
  }

  private snapDoor(id: string): void {
    const d = this.doors.get(id);
    if (d) d.t = d.target;
  }

  // ---------------------------------------------------------------------------
  // Per-frame
  // ---------------------------------------------------------------------------
  update(dt: number, camera: THREE.Camera, viewport: { w: number; h: number }): void {
    const p = this.player;
    for (const npc of Object.values(this.npcs)) npc.update(dt, p.pos);

    // Guard only matters while the job is live and the player is near the lockup.
    if (this.active) this.guard.tick(dt, { chest: p.chest, crouching: p.crouching, sprinting: p.sprinting });
    else this.guard.figure.animate(dt, 0, false);

    // Doors
    for (const [id, d] of this.doors) {
      if (d.t === d.target && id !== "door.konbiniShutter") {
        this.poseDoor(d);
        continue;
      }
      d.t += Math.sign(d.target - d.t) * Math.min(Math.abs(d.target - d.t), dt * 1.6);
      if (d.target === 1 && d.t > 0.6) this.collision.setEnabled(id, false);
      this.poseDoor(d);
    }
    // Konbini shutter is down only when Mori is burned.
    const burned = this.campaign.hasFlag(Flag.ContactBurned);
    const ks = this.doors.get("door.konbiniShutter")!;
    ks.target = burned ? 0 : 1;
    if (!burned) this.collision.setEnabled("door.konbiniShutter", false);
    else this.collision.setEnabled("door.konbiniShutter", true);
    this.npcs.mori.visible = !burned;
    this.npcs.courier.visible = this.hasCase && this.campaign.hasFlag(Flag.ReadDrive);
    this.level.mats.clinicCross.color.set(this.campaign.hasFlag(Flag.LeadClinic) ? 0x5effa8 : 0x1d4a34);

    // Regions
    const inside = (r: [Vec3, Vec3]) =>
      p.pos[0] > r[0][0] && p.pos[0] < r[1][0] && p.pos[1] > r[0][1] && p.pos[1] < r[1][1];
    const now = new Set(Object.entries(this.level.regions).filter(([, r]) => inside(r)).map(([k]) => k));
    for (const k of now) if (!this.inRegion.has(k)) this.enter(k);
    this.inRegion = now;
    this.indoors = now.size > 0;
    this.audio.setIndoors(this.indoors);

    // Interaction (scanned every frame; cheap at this scale)
    this.updateObjectives();
    this.suspicionMarker(camera, viewport);
  }

  private poseDoor(d: DoorState): void {
    const o = d.spec.object;
    const t = d.t * d.t * (3 - 2 * d.t);
    switch (d.spec.kind) {
      case "swing":
        o.rotation.z = THREE.MathUtils.degToRad(d.spec.amount) * t;
        break;
      case "slideUp":
        o.position.z = d.base.z + d.spec.amount * t;
        break;
      case "slideX":
        o.position.x = d.base.x + d.spec.amount * t;
        break;
      case "slideY":
        o.position.y = d.base.y + d.spec.amount * t;
        break;
    }
  }

  private enter(region: string): void {
    if (region === "konbini" && !this.campaign.hasFlag(Flag.ContactBurned)) this.audio.chime();
    if (region === "lockup" && this.active && !this.done(O.reachLockup)) this.missions.completeObjective(M, O.reachLockup);
    if (region === "apartment" && this.missions.status(M) === "Completed" && !this.campaign.hasFlag(Flag.SliceComplete)) {
      this.campaign.setFlag(Flag.SliceComplete);
      this.onSliceComplete?.();
    }
  }

  private updateObjectives(): void {
    const c = this.campaign;
    const status = this.missions.status(M);
    if (status === "Active") {
      const def = this.missions.definition(M)!;
      const items = def.objectives.map((o) => ({ text: o.description, done: this.done(o.id), optional: o.optional }));
      if (this.done(O.recoverCase)) {
        const decide = items.find((i) => i.text === "Decide who gets the case")!;
        decide.text = c.hasFlag(Flag.ReadDrive)
          ? "Decide who gets the case: Mori, the courier, or the clinic"
          : "Bring the case to Mori at YoruMart";
      }
      return this.ui.objectives(def.title, items);
    }
    if (status === "Completed")
      return this.ui.objectives(
        c.hasFlag(Flag.SliceComplete) ? "Higashi-Kagerō" : "Cold Storage — done",
        c.hasFlag(Flag.SliceComplete)
          ? [{ text: "Explore. More of the city arrives in later builds." }]
          : [{ text: "Go home and get some sleep" }],
      );
    if (status === "Failed") return this.ui.objectives("Cold Storage — failed", [{ text: "Talk to Mori about another try" }]);
    if (!c.hasFlag(Flag.CheckedTerminal)) return this.ui.objectives("Tonight", [{ text: "Check the job board on your terminal" }]);
    if (!c.hasFlag(Flag.MetContact)) return this.ui.objectives("Tonight", [{ text: "Find Mori at YoruMart (night shift)" }]);
    return this.ui.objectives("Tonight", [{ text: "Talk to Mori about the lockup job" }]);
  }

  private suspicionMarker(camera: THREE.Camera, vp: { w: number; h: number }): void {
    const g = this.guard;
    if (!this.active || g.suspicion <= 0.01 || !g.figure.root.visible) return this.ui.suspicion(null, 0, false);
    const v = new THREE.Vector3(g.pos[0], g.pos[1], g.pos[2] + 2.2).project(camera);
    if (v.z > 1) return this.ui.suspicion(null, 0, false);
    this.ui.suspicion({ x: ((v.x + 1) / 2) * vp.w, y: ((1 - v.y) / 2) * vp.h }, g.suspicion, g.state === "investigate" || g.suspicion > 0.6);
  }

  /** Summary rows for the end-of-slice screen. */
  summary(): [string, string][] {
    const c = this.campaign;
    const st = this.missions.state(M);
    const outcome = this.missions.definition(M)!.outcomes.find((o) => o.id === st?.outcome)?.description ?? "—";
    const approach = this.missions.definition(M)!.approaches.find((a) => a.id === st?.approach)?.description ?? "—";
    const rows: [string, string][] = [
      ["Way in", approach],
      ["Decision", outcome],
      ["Cash", yen(c.money)],
      ["Heat", `${c.heat} / ${MAX_HEAT}`],
    ];
    for (const f of Object.values(Faction)) if (c.reputation(f)) rows.push([FactionName[f], `${c.reputation(f) > 0 ? "+" : ""}${c.reputation(f)} · ${c.standing(f)}`]);
    for (const [flag, name] of Object.entries(LeadName)) if (c.hasFlag(flag)) rows.push(["New lead", name]);
    return rows;
  }
}
