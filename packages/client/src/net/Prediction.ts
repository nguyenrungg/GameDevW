import { TICK_DT, stepMovement, type Ground, type MoveInput, type MoveState, type Vec3 } from "@its/shared";

const TELEPORT = 3;

/** Moves the own character at once and corrects it when the server answers. */
export class Prediction {
  prev: MoveState;
  curr: MoveState;
  /** Added to the drawn position. Hides corrections by fading them out. */
  readonly offset: Vec3 = { x: 0, y: 0, z: 0 };
  /** Size of the latest and the largest correction, in metres. */
  lastError = 0;
  maxError = 0;

  private pending: MoveInput[] = [];
  /** Where the character is: the map, or the hall. */
  place: Ground;

  constructor(place: Ground, start: MoveState) {
    this.place = place;
    this.prev = this.curr = start;
  }

  step(input: MoveInput, waitsForServer: boolean): void {
    this.prev = this.curr;
    this.curr = stepMovement(this.curr, input, this.place, TICK_DT);
    if (!waitsForServer) return;
    this.pending.push(input);
    if (this.pending.length > 120) this.pending.shift(); // four seconds without an answer
  }

  /** `self` is the truth up to input `ack`; newer inputs are replayed on top. */
  reconcile(ack: number, self: MoveState): void {
    this.pending = this.pending.filter((i) => i.seq > ack);
    let s = self;
    for (const i of this.pending) s = stepMovement(s, i, this.place, TICK_DT);
    const dx = this.curr.pos.x - s.pos.x, dy = this.curr.pos.y - s.pos.y, dz = this.curr.pos.z - s.pos.z;
    this.lastError = Math.hypot(dx, dy, dz);
    this.maxError = Math.max(this.maxError, this.lastError);
    this.curr = s;
    if (this.lastError > TELEPORT) {
      this.prev = s;
      this.offset.x = this.offset.y = this.offset.z = 0;
    } else if (this.lastError > 0) {
      const p = this.prev.pos;
      this.prev = { ...this.prev, pos: { x: p.x - dx, y: p.y - dy, z: p.z - dz } };
      this.offset.x += dx;
      this.offset.y += dy;
      this.offset.z += dz;
    }
  }

  /** Starts over from a known state, for example at the beginning of a match. */
  reset(s: MoveState): void {
    this.prev = this.curr = s;
    this.pending = [];
    this.offset.x = this.offset.y = this.offset.z = 0;
    this.lastError = this.maxError = 0;
  }

  decay(dt: number): void {
    const k = Math.exp(-12 * dt);
    this.offset.x *= k;
    this.offset.y *= k;
    this.offset.z *= k;
  }
}
