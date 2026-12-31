import { EntityFlag, TICK_DT, netConfig, type EntityTuple, type Vec3 } from "@its/shared";

export interface RemotePose {
  pos: Vec3;
  speed: number;
  heading: number;
  crouched: boolean;
  grounded: boolean;
  downed: boolean;
  attacking: boolean;
  busy: "revive" | "work" | null;
  weapon: number;
  /** Profession index + 1 of an awakened spy, otherwise 0. */
  power: number;
  awakened: boolean;
  casting: boolean;
  shielded: boolean;
}

export const newPose = (): RemotePose => ({
  pos: { x: 0, y: 0, z: 0 }, speed: 0, heading: 0, crouched: false, grounded: true, downed: false, attacking: false, busy: null, weapon: 0, power: 0, awakened: false, casting: false, shielded: false,
});

interface Sample extends RemotePose { time: number }

const MAX_EXTRAPOLATION = 0.1;
const TELEPORT = 3;

/** Turns server ticks into local time. Follows the fastest packets, since late ones only show delay. */
export class ServerClock {
  private offset: number | null = null;

  sample(tick: number, now: number): void {
    const o = tick * TICK_DT - now;
    if (this.offset === null || Math.abs(o - this.offset) > 1) this.offset = o;
    else this.offset += (o - this.offset) * (o > this.offset ? 0.2 : 0.01);
  }

  /** The moment to draw other players at, in server seconds. */
  renderTime(now: number): number { return now + (this.offset ?? 0) - netConfig.interpolationDelay; }
}

/** Recent positions of one other player. */
export class RemoteTrack {
  private readonly samples: Sample[] = [];

  push(tick: number, e: EntityTuple): void {
    const time = tick * TICK_DT;
    const last = this.samples.at(-1);
    if (last && time <= last.time) return;
    this.samples.push({
      time, pos: { x: e[1] / 100, y: e[2] / 100, z: e[3] / 100 }, heading: e[4] / 100, speed: e[5] / 100,
      grounded: (e[6] & EntityFlag.Grounded) !== 0, crouched: (e[6] & EntityFlag.Crouched) !== 0,
      downed: (e[6] & EntityFlag.Downed) !== 0, attacking: (e[6] & EntityFlag.Attacking) !== 0,
      busy: e[6] & EntityFlag.Reviving ? "revive" : e[6] & EntityFlag.Working ? "work" : null,
      weapon: e[7], power: e[8], awakened: (e[6] & EntityFlag.Awakened) !== 0, casting: (e[6] & EntityFlag.Casting) !== 0, shielded: (e[6] & EntityFlag.Shielded) !== 0,
    });
    if (this.samples.length > 20) this.samples.shift();
  }

  /** Writes the pose at `time` into `out`. False when nothing is known yet. */
  at(time: number, out: RemotePose): boolean {
    const s = this.samples;
    if (s.length === 0) return false;
    let i = s.length - 1;
    while (i > 0 && s[i]!.time > time) i--;
    const a = s[i]!, b = s[i + 1];
    out.speed = a.speed;
    out.heading = a.heading;
    out.crouched = a.crouched;
    out.grounded = a.grounded;
    out.downed = a.downed;
    out.attacking = a.attacking;
    out.busy = a.busy;
    out.weapon = a.weapon;
    out.power = a.power;
    out.awakened = a.awakened;
    out.casting = a.casting;
    out.shielded = a.shielded;
    if (b && time > a.time) {
      const t = (time - a.time) / (b.time - a.time);
      const far = Math.hypot(b.pos.x - a.pos.x, b.pos.y - a.pos.y, b.pos.z - a.pos.z) > TELEPORT;
      const k = far ? 0 : t;
      out.pos.x = a.pos.x + (b.pos.x - a.pos.x) * k;
      out.pos.y = a.pos.y + (b.pos.y - a.pos.y) * k;
      out.pos.z = a.pos.z + (b.pos.z - a.pos.z) * k;
      return true;
    }
    // Ran out of data: keep going briefly, then hold. Height is held, to avoid sinking into the floor.
    const ahead = b ? 0 : Math.min(MAX_EXTRAPOLATION, Math.max(0, time - a.time));
    out.pos.x = a.pos.x + Math.sin(a.heading) * a.speed * ahead;
    out.pos.y = a.pos.y;
    out.pos.z = a.pos.z + Math.cos(a.heading) * a.speed * ahead;
    if (!b && time - a.time > MAX_EXTRAPOLATION * 2) out.speed = 0;
    return true;
  }
}
