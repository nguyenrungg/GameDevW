import { TICK_RATE, atGate, matchConfig, type ContainmentView, type ErrorCode, type GameMap, type LayerView, type MatchEvent, type Vec3 } from "@its/shared";

const cfg = matchConfig.containment;
const ticks = (s: number) => Math.round(s * TICK_RATE);
type Layer = "power" | "security";

/** The parts of a match the cell depends on. */
export interface ContainmentHost {
  readonly map: GameMap;
  readonly players: number;
  /** For tests: seconds until the door can be opened, and until the cell opens by itself. */
  readonly notBefore: number | null;
  readonly opensAt: number | null;
  tick(): number;
  broken(station: number): boolean;
  /** Seconds more that the door needs, thanks to the crew. */
  extra(): number;
  /** The master breaker is on. */
  mains(): boolean;
  event(e: MatchEvent): void;
  changed(): void;
}

/**
 * The cell of the boss: power, security and the door. The first two are down while enough of their devices are out.
 * Only then can a spy start the door, and it moves only while both stay down. Knows nothing about what happens afterwards.
 */
export class Containment {
  private opening = false;
  private open = false;
  /** Ticks of opening already done. */
  private done = 0;
  private startAt: number;
  private readonly host: ContainmentHost;
  private readonly intact: Record<Layer, boolean> = { power: true, security: true };

  constructor(host: ContainmentHost) {
    this.host = host;
    this.startAt = ticks(host.notBefore ?? cfg.notBefore);
  }

  /** Whether jamming this device works against the cell. */
  guards(station: number): boolean {
    const { power, security } = this.host.map.containment;
    return power.includes(station) || security.includes(station);
  }

  /** A spy next to a gate starts the door. Everything about the player was checked before. */
  start(at: Vec3): ErrorCode | null {
    if (this.open) return "used";
    if (!atGate(this.host.map, at, cfg.reach)) return "too_far";
    if (this.opening) return "used";
    if (!this.down("power") || !this.down("security")) return "locked";
    if (this.host.tick() < this.startAt) return "not_ready_yet";
    this.opening = true;
    this.host.event({ type: "door", opening: true });
    this.host.changed();
    return null;
  }

  /** Once per tick until the boss is out. Tells whether the cell has just been opened, and by whom. */
  update(): "spies" | "test" | null {
    if (this.open) return null;
    for (const layer of ["power", "security"] as const) {
      const intact = !this.down(layer);
      if (intact === this.intact[layer]) continue;
      this.intact[layer] = intact;
      this.host.event({ type: "layer", layer, intact });
      this.host.changed();
    }
    const now = this.host.tick();
    if (now === this.startAt) this.host.changed(); // the door may be ready from now on
    if (this.opening && (this.intact.power || this.intact.security)) {
      this.opening = false;
      this.startAt = now + ticks(cfg.retry);
      this.host.event({ type: "door", opening: false });
      this.host.changed();
    }
    if (this.opening) this.done++;
    else if (this.done > 0) {
      this.done = Math.max(0, this.done - cfg.relapse);
      if (this.done === 0) this.host.changed();
    }
    const by = this.done >= this.need ? "spies" : this.host.opensAt !== null && now >= ticks(this.host.opensAt) ? "test" : null;
    if (by) {
      this.open = true;
      this.opening = false;
      this.host.changed();
    }
    return by;
  }

  private get need(): number { return ticks(cfg.openTime + this.host.extra()); }

  view(): ContainmentView {
    const now = this.host.tick(), need = this.need, ms = (t: number) => Math.max(0, Math.round((t * 1000) / TICK_RATE));
    const power = this.layer("power"), security = this.layer("security");
    return {
      power, security,
      door: this.open ? "open" : this.opening ? "opening" : power.intact || security.intact || now < this.startAt ? "locked" : "ready",
      progress: this.open ? 1 : Math.min(1, this.done / need),
      leftMs: ms(need - this.done), waitMs: this.open ? 0 : ms(this.startAt - now),
    };
  }

  private out(layer: Layer): number {
    const { containment } = this.host.map;
    return containment[layer].filter((s) => this.host.broken(s) || (containment.mains.includes(s) && !this.host.mains())).length;
  }
  private down(layer: Layer): boolean { return this.out(layer) >= cfg[layer](this.host.players); }
  private layer(layer: Layer): LayerView {
    const out = this.out(layer), needed = cfg[layer](this.host.players);
    return { intact: out < needed, out, needed, stations: [...this.host.map.containment[layer]] };
  }
}
