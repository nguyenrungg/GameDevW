import {
  Rng, TICK_RATE, matchConfig as cfg, professionIds, zoneAt,
  type ErrorCode, type GameMap, type MatchEvent, type Note, type ProfessionId, type SkillState, type Snapshot, type Vec3,
} from "@its/shared";
import type { Boss } from "./Boss.ts";
import { NavGrid } from "./NavGrid.ts";
import type { TaskBoard } from "./TaskBoard.ts";

/** What a skill needs to know about its player. */
export interface SkillUser {
  slot: number;
  profession: ProfessionId;
  spy: boolean;
  status: string;
  hp: number;
  state: { pos: Vec3 };
  cctv: number | null;
  skill: { readyAt: number; charges: number; armed: boolean; remoteUntil: number; remoteStation: number | null };
  notes: Note[];
}

/** The parts of a match that skills work with. */
export interface SkillHost {
  readonly map: GameMap;
  readonly tasks: TaskBoard;
  readonly boss: Boss;
  readonly broken: ReadonlySet<number>;
  tick(): number;
  released(): boolean;
  users(): Iterable<SkillUser>;
  /** False for opponents once everyone knows who is who. */
  friends(a: SkillUser, b: SkillUser): boolean;
  maxHp(u: SkillUser): number;
  /** Within reach, with nothing in between. */
  near(u: SkillUser, station: number): boolean;
  clear(a: Vec3, b: Vec3): boolean;
  /** Someone only pretended to work there. */
  faked(station: number): boolean;
  /** Has power and network and is whole. */
  usable(station: number): boolean;
  repair(u: SkillUser, station: number): void;
  break(station: number, by: ProfessionId, altered: boolean): void;
  open(u: SkillUser, taskId: number): ErrorCode | null;
  watch(u: SkillUser, camera: number): void;
  report(slot: number): void;
  event(e: MatchEvent): void;
  changed(): void;
}

const ticks = (s: number) => Math.round(s * TICK_RATE);
const flat = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);
const KEPT_NOTES = 12;

/**
 * Skills of the professions and what they leave behind. Profession and faction are looked up here; a client only says "use it".
 * Whether a lock, a repair, a trace, a picture or a scan is genuine never leaves this class, except to someone who inspects it.
 */
export class Skills {
  private readonly locks = new Map<number, { until: number; real: boolean }>();
  private readonly offline = new Map<number, number>();
  private readonly loose = new Map<number, { at: number; by: ProfessionId }>();
  private readonly traces = new Map<number, { pair: [ProfessionId, ProfessionId]; altered: boolean; until: number }>();
  private readonly feeds = new Map<number, { from: number; until: number }>();
  private scanning: { until: number; quality: number; ghost: { pos: Vec3; route: Vec3[] } | null } | null = null;
  /** Its own numbers, so that skills do not change tasks and items of a match. */
  private readonly rng: Rng;
  private readonly present: readonly ProfessionId[];
  private nextNote = 1;
  private readonly host: SkillHost;

  constructor(host: SkillHost, seed: number, present: readonly ProfessionId[]) {
    this.host = host;
    this.rng = new Rng(seed ^ 0x5c111);
    this.present = [...new Set(present)];
  }

  // --- using ----------------------------------------------------------------------------------------------------

  use(u: SkillUser, camera: number | null): ErrorCode | null {
    const now = this.host.tick();
    if (u.status !== "alive" || u.cctv !== null) return "invalid";
    // Remote access that still lasts is taken up again without paying twice.
    if (!u.spy && u.profession === "operator" && now < u.skill.remoteUntil) return this.look(u, camera);
    if (this.host.tasks.openTask(u.slot) !== null && u.profession !== "programmer") return "invalid";
    if (now < u.skill.readyAt) return "not_ready_yet";
    if (u.skill.charges <= 0) return "no_charges";
    const error = (u.spy ? this.spy : this.crew)[u.profession](u, camera);
    if (error) return error; // a refused skill costs nothing
    u.skill.readyAt = now + ticks(cfg.skills[u.profession].cooldown);
    u.skill.charges--;
    this.host.changed();
    return null;
  }

  private readonly crew: Record<ProfessionId, (u: SkillUser, camera: number | null) => ErrorCode | null> = {
    programmer: (u) => {
      const r = this.host.tasks.assist(u.slot, this.host.tick());
      if (typeof r === "string") return r;
      if (r.owner === null) this.host.event({ type: "hint", title: r.title }); // personal tasks stay private
      return null;
    },
    network: (u) => {
      const { map, tasks } = this.host;
      let best: { id: number; station: number; d: number } | null = null;
      for (const t of tasks.viewFor(u.slot)) {
        const d = flat(map.stations[t.station]!.pos, u.state.pos);
        // One within arm's reach needs no skill.
        if (t.step < t.steps && t.work === "answer" && d <= cfg.skills.network.range && d < (best?.d ?? Infinity) && this.host.usable(t.station) && !this.host.near(u, t.station)) best = { id: t.id, station: t.station, d };
      }
      if (!best) return "no_target";
      const error = this.host.open(u, best.id);
      if (!error) u.skill.remoteStation = best.station;
      return error;
    },
    security: (u) => this.lock(u, true),
    technician: (u) => {
      const s = this.beside(u, (id) => this.host.broken.has(id) || this.loose.has(id));
      if (s === null) return "no_target";
      this.loose.delete(s);
      this.host.repair(u, s);
      return null;
    },
    analyst: (u) => {
      const s = this.beside(u, (id) => this.trace(id) !== null);
      if (s === null) return "no_target";
      this.note(u, { kind: "evidence", station: s, professions: [...this.trace(s)!.pair] });
      return null;
    },
    operator: (u, camera) => {
      const error = this.look(u, camera);
      if (!error) u.skill.remoteUntil = this.host.tick() + ticks(cfg.skills.operator.time);
      return error;
    },
    researcher: () => this.scan(false),
    support: (u) => this.heal(u, cfg.skills.support.heal) === null ? "no_target" : null,
  };

  private readonly spy: Record<ProfessionId, (u: SkillUser, camera: number | null) => ErrorCode | null> = {
    programmer: (u) => {
      const { tasks, map } = this.host;
      const at = (s: number) => flat(map.stations[s]!.pos, u.state.pos);
      const near = tasks.begun().filter((t) => at(t.station) <= cfg.skills.programmer.range).sort((a, b) => at(a.station) - at(b.station));
      const target = near.find((t) => !this.protected(t.station));
      if (!target) return near.length ? "protected" : "no_target";
      this.host.event({ type: "rollback", title: tasks.rollback(target.id, this.host.tick())!, station: target.station });
      return null;
    },
    network: (u) => {
      const zone = zoneAt(this.host.map, u.state.pos.x, u.state.pos.z)?.id;
      if (!zone || !this.cut(zone, cfg.skills.network.offline)) return "no_target";
      this.host.event({ type: "offline", zone });
      return null;
    },
    security: (u) => this.lock(u, false),
    technician: (u) => {
      const s = this.beside(u, (id) => this.host.broken.has(id));
      if (s === null) return "no_target";
      this.host.repair(u, s);
      this.loose.set(s, { at: this.host.tick() + ticks(cfg.skills.technician.holds), by: u.profession });
      return null;
    },
    analyst: (u) => {
      if (u.skill.armed) return "used";
      u.skill.armed = true;
      return null;
    },
    operator: (_, camera) => {
      if (camera === null || !this.host.map.cameras[camera]) return "invalid";
      const now = this.host.tick();
      if (now < (this.feeds.get(camera)?.until ?? 0)) return "used";
      this.feeds.set(camera, { from: now, until: now + ticks(cfg.skills.operator.time) });
      return null;
    },
    researcher: () => this.scan(true),
    support: (u) => {
      const target = this.heal(u, cfg.skills.support.spyHeal);
      if (!target) return "no_target";
      this.host.report(target.slot);
      return null;
    },
  };

  /** Takes the terminals of a zone off the network. False when there is none to take. */
  cut(zone: string, seconds: number): boolean {
    const { map } = this.host;
    const hit = map.stations.filter((s) => zoneAt(map, s.pos.x, s.pos.z)?.id === zone && !this.protected(s.id) && !this.offline.has(s.id));
    for (const s of hit) this.offline.set(s.id, this.host.tick() + ticks(seconds));
    if (hit.length) this.host.changed();
    return hit.length > 0;
  }

  private look(u: SkillUser, camera: number | null): ErrorCode | null {
    const c = camera ?? 0;
    if (!this.host.map.cameras[c]) return "invalid";
    this.host.watch(u, c);
    return null;
  }

  private lock(u: SkillUser, real: boolean): ErrorCode | null {
    // A genuine lock may replace a false one, never the other way round.
    const s = this.beside(u, (id) => !this.host.broken.has(id));
    if (s === null) return "no_target";
    if (this.protected(s) || (!real && this.locks.has(s))) return "used";
    this.locks.set(s, { until: this.host.tick() + ticks(cfg.skills.security.time), real });
    return null;
  }

  private heal(u: SkillUser, amount: number): SkillUser | null {
    const chest = (p: Vec3) => ({ x: p.x, y: p.y + 1.1, z: p.z });
    let found: SkillUser | null = null, best: number = cfg.skills.support.range;
    for (const o of this.host.users()) {
      const d = Math.hypot(o.state.pos.x - u.state.pos.x, o.state.pos.y - u.state.pos.y, o.state.pos.z - u.state.pos.z);
      if (o !== u && o.status === "alive" && o.hp < this.host.maxHp(o) && this.host.friends(u, o) && d <= best && this.host.clear(chest(u.state.pos), chest(o.state.pos))) { found = o; best = d; }
    }
    if (!found) return null;
    found.hp = Math.min(this.host.maxHp(found), found.hp + amount);
    this.note(found, { kind: "healed", by: u.slot });
    return found;
  }

  private scan(ghost: boolean): ErrorCode | null {
    if (!this.host.released()) return "not_ready_yet";
    const r = cfg.skills.researcher, [low, high] = ghost ? r.poor : r.good;
    const pos = ghost ? NavGrid.for(this.host.map).random(this.rng, this.host.boss.pos, r.away, 200) : null;
    if (ghost && !pos) return "no_target";
    this.scanning = { until: this.host.tick() + ticks(r.time), quality: this.rng.int(low, high), ghost: pos && { pos: { ...pos }, route: [] } };
    this.host.event({ type: "scan" });
    return null;
  }

  // --- what other rules ask ---------------------------------------------------------------------------------------

  /** Only a genuine lock keeps sabotage away. */
  protected(station: number): boolean { return this.locks.get(station)?.real === true; }
  connected(station: number): boolean { return !this.offline.has(station); }
  /** The network is back everywhere. */
  reconnect(): void { this.offline.clear(); }
  /** A picture of an empty room is shown instead of the real one. */
  looped(camera: number): boolean { return this.host.tick() < (this.feeds.get(camera)?.until ?? 0); }
  /** Seconds on the clock in the picture. In a false one the same few seconds return again and again. */
  clock(camera: number): number {
    const now = this.host.tick(), f = this.feeds.get(camera);
    return Math.floor((f && now < f.until ? f.from + ((now - f.from) % ticks(cfg.skills.operator.loop)) : now) / TICK_RATE);
  }

  onBroken(station: number, by: ProfessionId, altered: boolean): void {
    this.loose.delete(station);
    this.locks.delete(station);
    // Settled once: two analysts who compare notes must not learn more than one. Others in this match are the best cover.
    const others = this.rng.shuffle(this.present.filter((p) => p !== by));
    const more = this.rng.shuffle(professionIds.filter((p) => p !== by && !others.includes(p)));
    const [a, b] = [...others, ...more] as [ProfessionId, ProfessionId];
    this.traces.set(station, { pair: this.rng.shuffle([a, altered ? b : by]) as [ProfessionId, ProfessionId], altered, until: 0 });
  }
  onRepaired(station: number): void {
    const t = this.traces.get(station);
    if (t) t.until = this.host.tick() + ticks(cfg.skills.analyst.traces);
  }

  inspect(u: SkillUser, station: number): void {
    const lock = this.locks.get(station), t = this.trace(station);
    this.note(u, {
      kind: "inspection", station, lock: !lock ? "none" : lock.real ? "valid" : "mismatch",
      repair: this.loose.has(station) ? "loose" : "none", traces: !t ? "none" : t.altered ? "altered" : "consistent", faked: this.host.faked(station),
    });
  }

  /** The same for a genuine and a false lock. */
  publicState() { return { locked: [...this.locks.keys()].sort((a, b) => a - b), offline: [...this.offline.keys()], unstable: [...this.loose.keys()] }; }

  stateFor(u: SkillUser): SkillState {
    const ms = (t: number) => Math.max(0, Math.round(((t - this.host.tick()) * 1000) / TICK_RATE));
    return { readyInMs: ms(u.skill.readyAt), charges: u.skill.charges, activeMs: ms(u.skill.remoteUntil), armed: u.skill.armed };
  }

  scanView(): Snapshot["scan"] {
    const s = this.scanning;
    if (!s) return null;
    const p = s.ghost?.pos ?? this.host.boss.pos;
    return { x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10, quality: s.quality };
  }

  /** Once per tick of the match clock, which stands still in a meeting. */
  update(): void {
    const now = this.host.tick();
    for (const [s, l] of this.locks) if (now >= l.until) { this.locks.delete(s); this.host.changed(); }
    for (const [s, until] of this.offline) if (now >= until) { this.offline.delete(s); this.host.changed(); }
    // A genuine lock holds back even this; the terminal fails when the lock ends.
    for (const [s, l] of this.loose) if (now >= l.at && !this.protected(s)) this.host.break(s, l.by, false);
    if (this.scanning && now >= this.scanning.until) this.scanning = null;
    if (this.scanning?.ghost) this.wander(this.scanning.ghost);
  }

  /** The false signal walks about like the boss on patrol. */
  private wander(g: { pos: Vec3; route: Vec3[] }): void {
    if (!g.route.length) {
      const nav = NavGrid.for(this.host.map), to = nav.random(this.rng, g.pos, 5, 14);
      if (to && flat(to, this.host.boss.pos) >= cfg.skills.researcher.away) g.route = nav.path(g.pos, to);
    }
    const to = g.route[0];
    if (!to) return;
    const d = flat(to, g.pos), step = cfg.boss.patrolSpeed / TICK_RATE;
    if (d <= step) { g.pos = { ...to }; g.route.shift(); return; }
    g.pos = { x: g.pos.x + ((to.x - g.pos.x) * step) / d, y: to.y, z: g.pos.z + ((to.z - g.pos.z) * step) / d };
  }

  private trace(station: number) {
    const t = this.traces.get(station);
    return t && (this.host.broken.has(station) || this.host.tick() < t.until) ? t : null;
  }

  private beside(u: SkillUser, fits: (station: number) => boolean): number | null {
    const { stations } = this.host.map;
    return stations.filter((s) => fits(s.id) && this.host.near(u, s.id)).sort((a, b) => flat(a.pos, u.state.pos) - flat(b.pos, u.state.pos))[0]?.id ?? null;
  }

  /** Tells one player something they have found out. */
  note(u: SkillUser, n: Note extends infer N ? (N extends Note ? Omit<N, "id"> : never) : never): void {
    u.notes.push({ ...n, id: this.nextNote++ } as Note);
    if (u.notes.length > KEPT_NOTES) u.notes.shift();
    this.host.changed();
  }
}
