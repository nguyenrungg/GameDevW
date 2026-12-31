import { Button, type MoveInput } from "@its/shared";

/** `onTap` returns true when it has dealt with the press itself, so it is not sent to the server. */
export type Action = "forward" | "back" | "left" | "right" | "jump" | "sprint" | "crouch" | "attack" | "useItem" | "interact" | "info" | "sabotage" | "skill" | "awakened" | "inspect" | "duty" | "map" | "players" | "help" | "tracker" | "chat";

/** Physical keys (`event.code`). Ctrl is avoided: Ctrl+W closes the tab. */
export const bindings: Record<string, Action> = {
  KeyW: "forward", KeyS: "back", KeyA: "left", KeyD: "right",
  Space: "jump", ShiftLeft: "sprint", ShiftRight: "sprint", KeyC: "crouch",
  KeyE: "interact", KeyQ: "useItem", KeyR: "sabotage", KeyG: "skill", KeyX: "awakened", KeyV: "inspect", KeyH: "duty", Tab: "info",
  KeyM: "map", KeyP: "players", F1: "help", KeyT: "tracker", Enter: "chat", NumpadEnter: "chat",
  // The left mouse button also attacks. F is for browsers without mouse capture, where the button turns the view.
  KeyF: "attack",
};

const RADIANS_PER_PIXEL = 0.0022;
const PITCH_MIN = -0.6; // looking up
const PITCH_MAX = 1.2; // looking down

/** The only place that reads devices. Turns them into one `MoveInput` per simulation step. */
export class InputManager {
  yaw = 0;
  pitch = 0.25;
  sensitivity = 1;
  invertY = false;

  private enabled = false;
  /** In the hall the mouse stays free for the buttons on the page. Dragging turns the view, a short click captures the mouse. */
  private free = false;
  private pressedAt = 0;
  private dragged = 0;
  private dragging = false;
  private firing = false;
  private seq = 0;
  private readonly held = new Set<string>();
  /** Actions pressed since the last step, so a tap between two steps is not lost. */
  private readonly tapped = new Set<Action>();
  private readonly abort = new AbortController();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly events: { onMenu(): void; onLockChange(locked: boolean): void; onInfo(open: boolean): void; onTap(action: Action): boolean },
  ) {
    const o = { signal: this.abort.signal };
    window.addEventListener("keydown", this.onKeyDown, o);
    window.addEventListener("keyup", (e) => {
      this.held.delete(e.code);
      if (bindings[e.code] === "info") this.events.onInfo(false);
    }, o);
    window.addEventListener("blur", () => this.clear(), o);
    document.addEventListener("visibilitychange", () => this.clear(), o);
    document.addEventListener("pointerlockchange", this.onLockChange, o);
    document.addEventListener("mousemove", this.onMouseMove, o);
    window.addEventListener("mouseup", () => {
      if (this.free && this.enabled && this.dragging && !this.locked && this.dragged < 4 && performance.now() - this.pressedAt < 250) this.requestLock();
      this.dragging = this.firing = false;
    }, o);
    canvas.addEventListener("mousedown", (e) => {
      if (!this.enabled) return;
      this.dragging = true;
      this.dragged = 0;
      this.pressedAt = performance.now();
      if (this.free) return;
      if (!this.locked) this.requestLock();
      else if (e.button === 0 && !this.events.onTap("attack")) this.firing = true;
    }, o);
    canvas.addEventListener("contextmenu", (e) => e.preventDefault(), o);
  }

  get locked(): boolean { return document.pointerLockElement === this.canvas; }

  /** Call from a click: browsers only allow pointer lock after a user gesture. */
  enable(): void {
    this.enabled = true;
    this.free = false;
    this.clear();
    this.requestLock();
  }

  /** Keys work and the mouse is not captured. */
  enableFree(): void {
    this.enabled = this.free = true;
    this.clear();
  }

  disable(): void {
    this.enabled = false;
    this.clear();
    if (this.locked) document.exitPointerLock();
  }

  /** Reads the intent for one step and consumes taps. */
  sample(): MoveInput {
    const on = (a: Action) => this.enabled && (this.tapped.has(a) || this.isHeld(a));
    const input: MoveInput = {
      seq: this.seq++,
      moveX: Number(on("right")) - Number(on("left")),
      moveZ: Number(on("forward")) - Number(on("back")),
      yaw: this.yaw,
      pitch: this.pitch,
      buttons: (on("attack") || (this.enabled && this.firing) ? Button.Attack : 0) | (on("useItem") ? Button.UseItem : 0)
        | (on("interact") ? Button.Interact : 0) | (on("jump") ? Button.Jump : 0) | (on("sprint") ? Button.Sprint : 0) | (on("crouch") ? Button.Crouch : 0) | (on("inspect") ? Button.Inspect : 0),
    };
    this.tapped.clear();
    return input;
  }

  dispose(): void {
    this.disable();
    this.abort.abort();
  }

  private isHeld(a: Action): boolean {
    for (const code of this.held) if (bindings[code] === a) return true;
    return false;
  }

  private clear(): void {
    this.held.clear();
    this.tapped.clear();
    this.dragging = this.firing = false;
    this.events.onInfo(false);
  }

  private requestLock(): void {
    // Rejects for about a second after Escape and where lock is not allowed. Drag-to-look still works.
    try {
      const p = this.canvas.requestPointerLock() as Promise<void> | undefined;
      p?.catch(() => { /* handled by the drag fallback */ });
    } catch { /* same */ }
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (!this.enabled) return;
    if (e.code === "Escape") { this.events.onMenu(); return; } // while locked, the browser uses Escape itself
    if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]")) return;
    // With a free mouse the page can also be used by keyboard: Tab goes from button to button, Space and Enter press one.
    if (this.free && (e.code === "Tab" || ((e.code === "Space" || e.code === "Enter") && e.target instanceof HTMLElement && e.target.closest("button, a")))) return;
    const action = bindings[e.code];
    if (!action || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (action === "info") { this.events.onInfo(true); return; }
    if (!e.repeat) {
      if (this.events.onTap(action)) return;
      this.tapped.add(action);
    }
    this.held.add(e.code);
  };

  private readonly onLockChange = (): void => {
    this.events.onLockChange(this.locked);
    if (!this.locked && this.enabled) this.events.onMenu();
  };

  private readonly onMouseMove = (e: MouseEvent): void => {
    if (!this.enabled || (!this.locked && !this.dragging)) return;
    this.dragged += Math.abs(e.movementX) + Math.abs(e.movementY);
    const k = RADIANS_PER_PIXEL * this.sensitivity;
    this.yaw = (this.yaw - e.movementX * k) % (Math.PI * 2);
    const p = this.pitch + e.movementY * k * (this.invertY ? -1 : 1);
    this.pitch = Math.min(PITCH_MAX, Math.max(PITCH_MIN, p));
  };
}
