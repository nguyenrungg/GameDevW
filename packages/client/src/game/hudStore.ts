import type { ProfessionId, SelfInfo, Snapshot } from "@its/shared";

export type HallPanel = "profession" | "duty" | "settings" | "players" | "options";
export type HudPanel = "map" | "players" | "help" | "info";
export interface FeedLine { id: number; text: string; tone: "info" | "good" | "bad"; /** `performance.now()`. */ at: number }
/** How many lines the message box remembers. */
const LINES = 80;

/** What React shows. Updated a few times per second, never per frame. */
export interface HudState {
  /** `task`: a task window is open, so the mouse is free and the character stands still. */
  /** `hall`: walking about while the room waits. */
  mode: "menu" | "playing" | "task" | "hall";
  /** What is open over the hall. */
  hallPanel: HallPanel | null;
  /** The hall can be shown. */
  hallReady: boolean;
  /** The map of the match has been drawn once, so it can begin without a stop. */
  mapReady: boolean;
  /** False when the browser refused pointer lock: the player then drags to look. */
  pointerLocked: boolean;
  /** Tab is held. */
  infoOpen: boolean;
  stamina: number;
  exhausted: boolean;
  stance: "stand" | "sprint" | "crouch" | "air";
  zone: string;
  /** Null in practice mode. */
  me: SelfInfo | null;
  bossHp: number | null;
  bossStage: number;
  /** What E would do here. */
  prompt: string;
  /** Slot a ghost is watching. */
  watching: number | null;
  /** For the map: own place, or that of the watched player. */
  at: { x: number; z: number; yaw: number };
  /** Everyone's place. Only filled for ghosts. */
  others: { slot: number; x: number; z: number }[];
  /** What the game has told this player, oldest first. */
  feed: FeedLine[];
  /** A panel that lies over the game while the player keeps moving. */
  panel: HudPanel | null;
  /** The message box takes the keyboard and the mouse. */
  chatOpen: boolean;
  /** The list of tasks is folded out. */
  trackerOpen: boolean;
  /** Tells the player which side they are on, once, when they begin to play. */
  roleCard: "waiting" | "shown" | "done";
  /** Awakened skills this player has met, for the advice on how to counter them. */
  seen: ProfessionId[];
  /** Large warning in the middle of the screen. */
  banner: { id: number; text: string } | null;
  /** The sabotage window of a spy is open. */
  spyOpen: boolean;
  /** The choice of a camera for the skill of an operator among the spies is open. */
  skillOpen: boolean;
  /** The choice of a target for the skill of an awakened spy is open. */
  awakenOpen: boolean;
  /** The moment the spies change. `own`: this player is one of them. */
  reveal: { id: number; own: boolean } | null;
  /** The short film of the cell opening is on screen. */
  cinema: boolean;
  bossShield: number;
  /** For awakened spies: where the boss is, and players that were found. */
  bossAt: { x: number; z: number } | null;
  tracks: Snapshot["tracks"];
  /** What the skill would reach from here, where that is not plain to see. */
  skillTarget: string;
  /** Where a researcher has found the boss. */
  scan: Snapshot["scan"];
  /** Counts up on every hit taken, to flash the screen. */
  hurt: number;
  /** 0 to 1 while models are loading, otherwise null. */
  loading: number | null;
  /** The living background of the menu is on screen. */
  menuReady: boolean;
  /** The character on its pedestal in the menu. */
  showroom: "loading" | "ready" | "failed";
  stats: { fps: number; p95: number; cpu: number; drawCalls: number };
}

const initial: HudState = {
  mode: "menu", hallPanel: null, hallReady: false, mapReady: false, pointerLocked: false, infoOpen: false, stamina: 1, exhausted: false, stance: "stand", zone: "", me: null, bossHp: null, bossStage: 1,
  prompt: "", watching: null, at: { x: 0, z: 0, yaw: 0 }, others: [], feed: [], panel: null, chatOpen: false, trackerOpen: true, roleCard: "waiting", seen: [], hurt: 0, banner: null, spyOpen: false, skillOpen: false, awakenOpen: false, reveal: null, cinema: false, bossShield: 0, bossAt: null, tracks: [], skillTarget: "", scan: null, loading: null, menuReady: false, showroom: "loading",
  stats: { fps: 0, p95: 0, cpu: 0, drawCalls: 0 },
};

export class HudStore {
  private state = initial;
  private nextId = 0;
  /** Plays a sound of the interface. Set by the game once it can. */
  sound: (clip: "ui-open" | "ui-close" | "skill-ready" | "alert" | "click" | "mini-tick" | "mini-good" | "mini-bad") => void = () => {};
  /** F, or E at the gate: ready, not ready, or start. Set by the page, which also shows why it was refused. */
  ready: () => void = () => {};
  private readonly listeners = new Set<() => void>();

  readonly get = (): HudState => this.state;
  readonly subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  set(patch: Partial<HudState>): void {
    this.state = { ...this.state, ...patch };
    for (const fn of this.listeners) fn();
  }
  /** Adds a line to the message box. */
  say(text: string, tone: "info" | "good" | "bad" = "info"): void {
    this.set({ feed: [...this.state.feed.slice(1 - LINES), { id: this.nextId++, text, tone, at: performance.now() }] });
  }
  /** Opens a panel, or closes it when it is open. */
  toggle(panel: HudPanel): void {
    const open = this.state.panel !== panel;
    this.set({ panel: open ? panel : null });
    this.sound(open ? "ui-open" : "ui-close");
  }
  showRole(): void {
    if (this.state.roleCard !== "waiting") return;
    this.set({ roleCard: "shown" });
    setTimeout(() => { if (this.state.roleCard === "shown") this.set({ roleCard: "done" }); }, 9000);
  }
  /** Large letters for three seconds; the message box keeps the words. */
  warn(text: string): void {
    this.say(text, "bad");
    const id = this.nextId++;
    this.set({ banner: { id, text } });
    setTimeout(() => { if (this.state.banner?.id === id) this.set({ banner: null }); }, 3000);
  }
  showReveal(own: boolean): void {
    const id = this.nextId++;
    this.set({ reveal: { id, own }, banner: null });
    setTimeout(() => { if (this.state.reveal?.id === id) this.set({ reveal: null }); }, 4500);
  }
  /** Forgets everything about a finished match. */
  clearMatch(): void { this.set({ me: null, bossHp: null, prompt: "", watching: null, others: [], feed: [], infoOpen: false, panel: null, chatOpen: false, roleCard: "waiting", seen: [], banner: null, spyOpen: false, skillOpen: false, awakenOpen: false, reveal: null, cinema: false, bossShield: 0, bossAt: null, tracks: [], skillTarget: "", scan: null }); }
}
