import { TICK_RATE, matchConfig as cfg, zoneAt, type ErrorCode, type GameMap, type ProfessionId, type SpyAction, type Vec3 } from "@its/shared";

const ticks = (s: number) => Math.round(s * TICK_RATE);
const flat = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);

/** Everything a spy can do again and again. Each has its own waiting time. */
export type Act = Exclude<SpyAction["kind"], "release">;
export const acts: readonly Act[] = ["mark", "jam", "blackout", "cover", "sever", "incident"];

export interface Saboteur { slot: number; spy: boolean; status: string; profession: ProfessionId; state: { pos: Vec3 }; ready: Record<Act, number>; skill: { armed: boolean } }

/** The parts of a match that sabotage works with. */
export interface SabotageHost {
  readonly map: GameMap;
  readonly broken: ReadonlySet<number>;
  tick(): number;
  released(): boolean;
  user(slot: number): Saboteur | undefined;
  near(u: Saboteur, station: number): boolean;
  /** A genuine lock is on it. */
  protected(station: number): boolean;
  /** It belongs to the cell. */
  guards(station: number): boolean;
  mainPower(): boolean;
  cutPower(): void;
  breakDown(station: number, by: ProfessionId, altered: boolean): void;
  /** Tells the boss roughly where someone is. */
  report(at: Vec3, error: number): void;
  /** Begins an urgent task. False when there is no place for one. */
  alarm(): boolean;
  offline(zone: string): void;
  online(zone: string): void;
  changed(): void;
}

/**
 * What spies do to the building. The others learn only that something has failed; what was done to a device leaves traces there
 * (see `Skills`). Who did it never leaves this class.
 */
export class Sabotage {
  private readonly host: SabotageHost;
  private readonly jams: { station: number; at: number; by: number; profession: ProfessionId; altered: boolean }[] = [];
  readonly marks: { slot: number; next: number; until: number; every: number; error: number }[] = [];
  /** Zones whose cameras are covered, and until when. */
  private readonly covered = new Map<string, number>();
  /** Zones cut off from the network, and until when. */
  private readonly cut = new Map<string, number>();
  /** Stations where someone only pretended to work, and until when that can be seen. */
  private readonly pretended = new Map<number, number>();
  private clean = 0;

  constructor(host: SabotageHost) { this.host = host; }

  /** Whether this player may act at all has been checked before. */
  act(u: Saboteur, a: Exclude<SpyAction, { kind: "release" }>): ErrorCode | null {
    const { host } = this, now = host.tick(), zone = zoneAt(host.map, u.state.pos.x, u.state.pos.z)?.id;
    if (now < u.ready[a.kind]) return "not_ready_yet";
    let wait: number = cfg.spy[a.kind].cooldown;
    if (a.kind === "mark") {
      if (!host.released()) return "not_ready_yet"; // nobody to tell yet
      const target = host.user(a.slot);
      if (!target || target.spy) return "invalid";
      // On someone who is down it is used up and does nothing. A refusal would tell who is still alive.
      this.report(a.slot, cfg.spy.mark);
    } else if (a.kind === "jam") {
      const s = host.map.stations.filter((x) => !host.broken.has(x.id) && host.near(u, x.id)).sort((x, y) => flat(x.pos, u.state.pos) - flat(y.pos, u.state.pos))[0];
      if (!s) return "too_far";
      if (host.protected(s.id)) return "protected";
      this.jams.push({ station: s.id, at: now + ticks(cfg.spy.jam.delay), by: u.slot, profession: u.profession, altered: u.skill.armed });
      u.skill.armed = false;
      if (!host.released() && host.guards(s.id)) wait = cfg.containment.jamCooldown;
    } else if (a.kind === "cover") {
      if (!zone || this.covers(zone) || now < this.clean || !host.map.cameras.some((c) => c.zone === zone)) return "invalid";
      this.covered.set(zone, now + ticks(cfg.spy.cover.time));
    } else if (a.kind === "sever") {
      if (!zone || this.cut.has(zone) || !this.terminals(zone).some((s) => !host.protected(s))) return "no_target";
      this.cut.set(zone, now + ticks(cfg.spy.sever.time));
      host.offline(zone);
    } else if (a.kind === "incident") {
      if (!host.alarm()) return "no_target";
    } else {
      if (!host.mainPower()) return "invalid";
      host.cutPower();
    }
    u.ready[a.kind] = now + ticks(wait);
    host.changed();
    return null;
  }

  report(slot: number, m: { time: number; every: number; error: number }): void {
    const now = this.host.tick();
    this.marks.push({ slot, next: now, until: now + ticks(m.time), every: m.every, error: m.error });
  }

  pretend(station: number): void { this.pretended.set(station, this.host.tick() + ticks(cfg.skills.analyst.traces)); }
  /** Someone who looks closely can see it. */
  faked(station: number): boolean { return this.host.tick() < (this.pretended.get(station) ?? 0); }

  covers(zone: string): boolean { return this.host.tick() < (this.covered.get(zone) ?? 0); }
  /** All pictures are back, and stay for a while. */
  cleanCameras(seconds: number): void { this.covered.clear(); this.clean = this.host.tick() + ticks(seconds); }

  get severed(): string[] { return [...this.cut.keys()]; }
  /** The terminals without network because of this. A locked one keeps its line. */
  stationsOff(): number[] { return this.severed.flatMap((z) => this.terminals(z).filter((s) => !this.host.protected(s))); }
  isOff(station: number): boolean { return this.cut.size > 0 && this.stationsOff().includes(station); }
  /** Joins the zone of this station again. */
  join(station: number): void { const p = this.host.map.stations[station]!.pos, zone = zoneAt(this.host.map, p.x, p.z)?.id; if (zone && this.cut.delete(zone)) this.host.online(zone); }
  joinAll(): void { for (const z of this.severed) { this.cut.delete(z); this.host.online(z); } }

  private terminals(zone: string): number[] { const { map } = this.host; return map.stations.filter((s) => zoneAt(map, s.pos.x, s.pos.z)?.id === zone).map((s) => s.id); }

  /** Once per tick of the match clock. */
  update(): void {
    const { host } = this, now = host.tick();
    for (let i = this.jams.length - 1; i >= 0; i--) {
      const j = this.jams[i]!;
      if (now < j.at) continue;
      this.jams.splice(i, 1);
      if (!host.protected(j.station)) { host.breakDown(j.station, j.profession, j.altered); continue; }
      const by = host.user(j.by); // a lock came in time
      if (j.altered && by) { by.skill.armed = true; host.changed(); }
    }
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const m = this.marks[i]!, u = host.user(m.slot);
      if (now >= m.until || u?.status !== "alive") { this.marks.splice(i, 1); continue; }
      if (now < m.next) continue;
      m.next = now + ticks(m.every);
      if (host.released()) host.report(u.state.pos, m.error);
    }
    for (const [zone, until] of this.cut) if (now >= until) { this.cut.delete(zone); host.online(zone); }
  }
}
