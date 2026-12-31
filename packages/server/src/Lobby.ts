import {
  Button, EntityFlag, TICK_DT, createMoveState, hub, lobbyConfig, stepMovement,
  type EntityTuple, type Hub, type LobbySnapshot, type MoveInput, type MoveState,
} from "@its/shared";

const NEUTRAL: MoveInput = { seq: -1, moveX: 0, moveZ: 0, yaw: 0, pitch: 0, buttons: 0 };
/** The same allowance as in a match: 200 ms of network hiccup is forgiven, and nobody moves faster by sending more. */
const MAX_CREDIT = 6, MAX_STEPS = 4, MAX_QUEUE = 3;
const cm = (n: number) => Math.round(n * 100);

interface Walker {
  slot: number;
  state: MoveState;
  heading: number;
  queue: MoveInput[];
  lastQueued: number;
  ack: number;
  credit: number;
  last: MoveInput;
  starved: number;
  chatAt: number;
}

/**
 * The hall where people wait. Clients send what they want to do, never where they are; the server moves them with the rules of a match.
 * It knows nothing of professions or sides, so it cannot tell anyone about them.
 */
export class Lobby {
  clock = 0;
  private readonly walkers = new Map<number, Walker>();
  private readonly place: Hub = hub;

  has(slot: number): boolean { return this.walkers.has(slot); }
  get size(): number { return this.walkers.size; }

  enter(slot: number): void {
    if (this.walkers.has(slot)) return;
    const { spawns } = this.place, order = spawns.map((_, i) => spawns[(slot + i) % spawns.length]!);
    // Somebody may be standing there already.
    const free = order.find((p) => [...this.walkers.values()].every((w) => Math.hypot(w.state.pos.x - p.x, w.state.pos.z - p.z) > 0.9)) ?? order[0]!;
    this.walkers.set(slot, {
      slot, state: { ...createMoveState(free), endurance: lobbyConfig.endurance }, heading: 0, queue: [], lastQueued: -1, ack: -1, credit: 0, last: NEUTRAL, starved: 0, chatAt: -Infinity,
    });
  }

  leave(slot: number): void { this.walkers.delete(slot); }

  /** The connection was lost or replaced. A reloaded page counts its inputs from zero again. */
  resetInput(slot: number): void {
    const w = this.walkers.get(slot);
    if (w) { w.queue = []; w.lastQueued = w.ack = -1; w.last = { ...NEUTRAL, yaw: w.last.yaw }; }
  }

  /** Shape and range were checked already. Old and repeated numbers are ignored. */
  pushInputs(slot: number, inputs: readonly MoveInput[]): void {
    const w = this.walkers.get(slot);
    if (!w) return;
    for (const i of inputs) {
      if (i.seq <= w.lastQueued || w.queue.length >= 60) continue;
      w.lastQueued = i.seq;
      w.queue.push(i);
    }
  }

  /** False when this one has written a moment ago. */
  mayChat(slot: number, now: number): boolean {
    const w = this.walkers.get(slot);
    if (!w || now - w.chatAt < lobbyConfig.chatEveryMs) return false;
    w.chatAt = now;
    return true;
  }

  update(): void {
    this.clock++;
    for (const w of this.walkers.values()) this.simulate(w);
  }

  /** `present`: whoever is connected. The others keep their place, but are not shown. */
  snapshotFor(slot: number, present: (slot: number) => boolean): LobbySnapshot | null {
    const w = this.walkers.get(slot);
    if (!w) return null;
    const others: EntityTuple[] = [];
    for (const o of this.walkers.values()) {
      if (o === w || !present(o.slot)) continue;
      const { pos, vel, grounded, crouched } = o.state;
      others.push([o.slot, cm(pos.x), cm(pos.y), cm(pos.z), cm(o.heading), cm(Math.hypot(vel.x, vel.z)), (grounded ? EntityFlag.Grounded : 0) | (crouched ? EntityFlag.Crouched : 0), 0, 0]);
    }
    return { tick: this.clock, ack: w.ack, self: w.state, others };
  }

  private simulate(w: Walker): void {
    w.credit = Math.min(MAX_CREDIT, w.credit + 1);
    let steps = 0;
    while (w.queue.length > 0 && w.credit >= 1 && steps < MAX_STEPS) {
      const input = w.queue.shift()!;
      this.step(w, input);
      w.ack = input.seq;
      w.last = input;
      w.credit--;
      w.starved = 0;
      steps++;
    }
    if (w.queue.length > MAX_QUEUE) w.queue.splice(0, w.queue.length - MAX_QUEUE);
    if (steps === 0 && w.credit >= MAX_CREDIT) {
      w.starved++;
      const { yaw, moveX, moveZ, buttons } = w.last;
      this.step(w, w.starved <= 6 ? { ...NEUTRAL, moveX, moveZ, yaw, buttons: buttons & (Button.Sprint | Button.Crouch) } : { ...NEUTRAL, yaw });
      w.credit--;
    }
  }

  private step(w: Walker, input: MoveInput): void {
    w.state = stepMovement(w.state, input, this.place, TICK_DT);
    const { x, z } = w.state.vel;
    if (Math.hypot(x, z) > 0.3) w.heading = Math.atan2(x, z);
  }
}
