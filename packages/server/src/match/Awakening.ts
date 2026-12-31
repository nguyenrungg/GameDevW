import {
  Rng, TICK_DT, TICK_RATE, inPicture, matchConfig, rayCylinder, sweepSphere,
  type AwakenedState, type ErrorCode, type FieldView, type GameMap, type MatchEvent, type MoveState, type ProfessionId, type Vec3,
} from "@its/shared";
import type { Boss } from "./Boss.ts";
import { NavGrid } from "./NavGrid.ts";
import type { SkillUser } from "./Skills.ts";

const cfg = matchConfig.awakening, k = cfg.skills;
const ticks = (s: number) => Math.round(s * TICK_RATE);
const flat = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);
const chest = (p: Vec3): Vec3 => ({ x: p.x, y: p.y + 1.1, z: p.z });

/** What an awakened spy carries. Everyone else has null. */
export interface Awake {
  /** Stands still until then: the change itself, or a stun grenade. */
  heldUntil: number;
  /** Cannot be hurt until then. */
  safeUntil: number;
  readyAt: number;
  cast: { until: number; target: number | null } | null;
  activeUntil: number;
  shield: number;
  /** 1-3 while copies are about, otherwise 0. */
  alias: number;
}

export interface AwakeningUser extends SkillUser { state: MoveState; awake: Awake | null }

export interface AwakeningHost {
  readonly map: GameMap;
  readonly boss: Boss;
  tick(): number;
  users(): Iterable<AwakeningUser>;
  /** Within reach, with nothing in between. */
  near(u: SkillUser, station: number): boolean;
  clear(a: Vec3, b: Vec3): boolean;
  usable(station: number): boolean;
  /** The camera has power and is not covered. */
  sees(camera: number): boolean;
  watch(u: SkillUser, camera: number): void;
  /** Takes the terminals of a zone off the network. */
  cut(zone: string, seconds: number): void;
  hurt(slot: number, amount: number, by: number): void;
  event(e: MatchEvent): void;
  changed(): void;
}

/** A copy of a spy or a drone: something the crew can hit. */
export interface Thing { id: number; kind: "decoy" | "drone"; owner: number; pos: Vec3; hp: number; until: number; heading: number; route: Vec3[]; nextShot: number }

const SHAPE = { decoy: { radius: 0.35, height: 1.8, below: 0 }, drone: { radius: 0.4, height: 0.6, below: 0.3 } } as const;

/**
 * The change of all spies once the boss is free: better values and one new skill each. It happens once per match.
 * Damage and health stay with the match; this class only answers how much of it applies.
 */
export class Awakening {
  /** Copies and drones. */
  readonly things: Thing[] = [];
  private begun = false;
  private readonly fields: { id: number; pos: Vec3; until: number }[] = [];
  private readonly tracks = new Map<number, { x: number; z: number; until: number }>();
  private hijack: { by: number; camera: number; until: number } | null = null;
  private bossShieldUntil = 0;
  private bossShielded = false;
  private nextField = 1;
  private readonly rng: Rng;
  private readonly host: AwakeningHost;

  constructor(host: AwakeningHost, seed: number) { this.host = host; this.rng = new Rng(seed ^ 0xa3a4e); }

  /** True from the moment everyone knows who the spies are. */
  get done(): boolean { return this.begun; }

  /** Changes every spy, also those who are down. Later calls do nothing. */
  begin(): void {
    if (this.begun) return;
    this.begun = true;
    const now = this.host.tick(), slots: number[] = [];
    for (const u of this.host.users()) {
      if (!u.spy) continue;
      u.awake = { heldUntil: now + ticks(cfg.time), safeUntil: now + ticks(cfg.time), readyAt: now + ticks(cfg.time + cfg.firstUse), cast: null, activeUntil: 0, shield: 0, alias: 0 };
      if (u.status === "ghost") continue;
      if (u.status === "alive") u.hp += this.maxHp(u) - matchConfig.maxHp;
      slots.push(u.slot);
    }
    this.host.event({ type: "awakening", slots });
    this.host.changed();
  }

  // --- what the rules of the match ask ------------------------------------------------------------------------------

  maxHp(u: AwakeningUser): number { return Math.round(matchConfig.maxHp * (u.awake ? cfg.hp : 1)); }
  /** From the reveal on, spies and the boss are one side and the crew the other. Before that nobody may notice. */
  friends(a: SkillUser, b: SkillUser): boolean { return !this.begun || a.spy === b.spy; }
  held(u: AwakeningUser): boolean { return u.awake !== null && this.host.tick() < u.awake.heldUntil; }
  /** Hands are not free for weapons and items. */
  busy(u: AwakeningUser): boolean { return this.held(u) || (u.awake !== null && u.awake.cast !== null); }
  pace(u: AwakeningUser): number {
    if (u.awake) return cfg.speed * (u.awake.cast || this.channels(u) ? cfg.castPace : 1);
    return this.weakened(u) ? k.researcher.speed : 1;
  }
  /** Factor on the damage this player does. */
  force(u: AwakeningUser): number { return u.awake ? cfg.damage : this.weakened(u) ? k.researcher.damage : 1; }
  weakened(u: AwakeningUser): boolean {
    return u.awake === null && this.fields.some((f) => flat(f.pos, u.state.pos) <= k.researcher.range && Math.abs(f.pos.y - u.state.pos.y) < 1.5);
  }
  tracked(slot: number): boolean { return this.tracks.has(slot); }

  /** What is left of a blow after shields. A blow also ends what the spy was doing. */
  absorb(u: AwakeningUser, amount: number): number {
    const { awake: a } = u;
    if (!a) return amount;
    if (this.host.tick() < a.safeUntil) return 0;
    this.interrupt(u);
    if (a.shield <= 0) return amount;
    const blocked = Math.min(a.shield, amount);
    a.shield -= blocked;
    if (a.shield <= 0) { a.activeUntil = 0; this.host.event({ type: "pop", what: "shield", pos: { ...u.state.pos } }); this.host.changed(); }
    return amount - blocked;
  }

  /** A stun grenade of the crew. */
  stun(at: Vec3, radius: number): void {
    const now = this.host.tick();
    for (const u of this.host.users()) {
      if (!u.awake || u.status !== "alive" || now < u.awake.safeUntil || flat(at, u.state.pos) > radius || !this.host.clear(at, chest(u.state.pos))) continue;
      this.interrupt(u);
      this.end(u);
      u.awake.heldUntil = Math.max(u.awake.heldUntil, now + ticks(cfg.stunned));
    }
    for (const t of [...this.things]) if (flat(at, t.pos) <= radius) this.destroy(t);
    for (let i = this.fields.length - 1; i >= 0; i--) {
      const f = this.fields[i]!;
      if (flat(at, f.pos) > k.researcher.range) continue;
      this.fields.splice(i, 1);
      this.host.event({ type: "pop", what: "field", pos: { ...f.pos } });
      this.host.changed();
    }
    if (flat(at, this.host.boss.pos) <= radius + matchConfig.boss.radius) this.host.boss.shield = 0;
  }

  /** First copy or drone on the way of a shot, nearer than `distance`. */
  hitBy(from: Vec3, dir: Vec3, min: number, distance: number): { thing: Thing; distance: number } | null {
    let found: { thing: Thing; distance: number } | null = null;
    for (const thing of this.things) {
      const s = SHAPE[thing.kind], t = rayCylinder(from, dir, { ...thing.pos, y: thing.pos.y - s.below }, s.radius, s.height);
      if (t !== null && t >= min && t < (found?.distance ?? distance)) found = { thing, distance: t };
    }
    return found;
  }

  damage(t: Thing, amount: number): void {
    t.hp -= amount;
    if (t.hp <= 0) this.destroy(t);
  }

  // --- the skill ------------------------------------------------------------------------------------------------------

  /** The client only asks. Everything is checked here, and once more when the warning is over. */
  use(u: AwakeningUser, target: number | null): ErrorCode | null {
    const { awake: a } = u, now = this.host.tick();
    if (!a || u.status !== "alive" || u.cctv !== null || a.cast || this.held(u)) return "invalid";
    if (now < a.readyAt || now < a.activeUntil) return "not_ready_yet";
    const error = this.check(u, target);
    if (error) return error;
    a.cast = { until: now + ticks(cfg.cast), target };
    this.host.event({ type: "cast", slot: u.slot, skill: u.profession });
    this.host.changed();
    return null;
  }

  private check(u: AwakeningUser, target: number | null): ErrorCode | null {
    const { map, boss } = this.host;
    if (u.profession === "network") {
      const here = map.network.find((s) => this.host.near(u, s));
      if (here === undefined) return "too_far";
      if (target === null || target === here || !map.network.includes(target)) return "invalid";
      return this.host.usable(here) && this.host.usable(target) ? null : "offline";
    }
    if (u.profession === "operator") {
      if (target === null || !map.cameras[target]) return "invalid";
      return this.host.sees(target) ? null : "no_power";
    }
    if (u.profession === "support") {
      const hurt = boss.hp < matchConfig.boss.stages[boss.stage - 1]!.below * boss.maxHp && this.reaches(u, boss.pos);
      return hurt || [...this.host.users()].some((o) => this.heals(u, o)) ? null : "no_target";
    }
    return null;
  }

  private readonly effects: Record<ProfessionId, (u: AwakeningUser, a: Awake, target: number | null) => void> = {
    programmer: (u, a) => {
      // The player takes one of the new numbers too. Otherwise a changed client could tell the copies apart.
      const [own, ...rest] = this.rng.shuffle([1, 2, 3]);
      a.alias = own!;
      for (const n of rest.slice(0, k.programmer.copies)) {
        this.things.push({ id: u.slot + 16 * n, kind: "decoy", owner: u.slot, pos: { ...u.state.pos }, hp: 1, until: a.activeUntil, heading: 0, route: [], nextShot: 0 });
      }
    },
    network: (u, _, target) => {
      const nav = NavGrid.for(this.host.map), from = { ...u.state.pos }, to = { ...nav.nodes[nav.nearest(this.host.map.stations[target!]!.pos)]! };
      u.state = { ...u.state, pos: to, vel: { x: 0, y: 0, z: 0 }, grounded: true };
      this.host.event({ type: "blink", from, to: { ...to } });
    },
    security: (u, a) => {
      a.shield = k.security.self;
      const { boss } = this.host;
      if (flat(u.state.pos, boss.pos) > k.security.range) return;
      boss.shield = Math.round(k.security.boss * boss.maxHp);
      this.bossShielded = true;
      this.bossShieldUntil = a.activeUntil;
    },
    technician: (u, a) => {
      this.things.push({ id: u.slot, kind: "drone", owner: u.slot, pos: { ...u.state.pos, y: u.state.pos.y + 2.2 }, hp: k.technician.hp, until: a.activeUntil, heading: 0, route: [], nextShot: this.host.tick() + ticks(k.technician.every) });
    },
    analyst: () => {},
    operator: (u, a, camera) => {
      const { zone } = this.host.map.cameras[camera!]!;
      this.hijack = { by: u.slot, camera: camera!, until: a.activeUntil };
      this.host.cut(zone, k.operator.time);
      u.skill.remoteUntil = a.activeUntil;
      this.host.watch(u, camera!);
      this.host.event({ type: "hijack", zone });
    },
    researcher: (u, a) => {
      this.fields.push({ id: this.nextField++, pos: { ...u.state.pos }, until: a.activeUntil });
    },
    support: () => {},
  };

  /** Once per tick, also before anyone has changed. */
  update(): void {
    if (!this.begun) return;
    const now = this.host.tick();
    for (const u of this.host.users()) {
      const { awake: a } = u;
      if (!a) continue;
      if (u.status !== "alive") { this.interrupt(u); this.end(u); continue; }
      if (a.cast && now >= a.cast.until) this.finish(u, a, a.cast.target);
      if (a.activeUntil > 0 && now >= a.activeUntil) this.end(u);
      else if (now < a.activeUntil) this.keepUp(u, a, now);
    }
    this.moveThings(now);
    for (let i = this.fields.length - 1; i >= 0; i--) if (now >= this.fields[i]!.until) { this.fields.splice(i, 1); this.host.changed(); }
    if (this.hijack) this.look(this.hijack, now);
    for (const [slot, t] of this.tracks) if (now >= t.until) this.tracks.delete(slot);
    const { boss } = this.host;
    if (this.bossShielded && (boss.shield <= 0 || now >= this.bossShieldUntil)) {
      if (boss.shield <= 0) this.host.event({ type: "pop", what: "shield", pos: { ...boss.pos } });
      boss.shield = 0;
      this.bossShielded = false;
    }
  }

  private finish(u: AwakeningUser, a: Awake, target: number | null): void {
    const now = this.host.tick(), s = k[u.profession];
    a.cast = null;
    const failed = this.check(u, target) !== null; // the way or the picture may be gone by now
    a.readyAt = now + ticks(failed ? cfg.interrupted : s.cooldown);
    if (!failed) {
      a.activeUntil = s.time > 0 ? now + ticks(s.time) : 0;
      this.effects[u.profession](u, a, target);
    }
    this.host.event({ type: "castEnd", slot: u.slot, done: !failed });
    this.host.changed();
  }

  private keepUp(u: AwakeningUser, a: Awake, now: number): void {
    const { boss } = this.host;
    const since = a.activeUntil - now;
    if (u.profession === "analyst" && since % ticks(k.analyst.every) === 0) {
      this.host.event({ type: "sweep", pos: { ...u.state.pos } });
      let nearest: AwakeningUser | null = null;
      for (const o of this.host.users()) {
        if (o.awake || o.spy || o.status !== "alive" || o.state.crouched || flat(o.state.pos, u.state.pos) > k.analyst.range) continue;
        this.track(o, now);
        if (!nearest || flat(o.state.pos, boss.pos) < flat(nearest.state.pos, boss.pos)) nearest = o;
      }
      if (nearest) boss.investigate(nearest.state.pos, 2);
    } else if (u.profession === "support") {
      const n = ticks(k.support.time);
      if (this.reaches(u, boss.pos)) boss.heal((k.support.boss * boss.maxHp) / n);
      for (const o of this.host.users()) if (this.heals(u, o)) o.hp = Math.min(this.maxHp(o), o.hp + k.support.spies / n);
    }
  }

  private channels(u: AwakeningUser): boolean { return u.profession === "support" && this.host.tick() < u.awake!.activeUntil; }
  private reaches(u: AwakeningUser, p: Vec3): boolean { return flat(u.state.pos, p) <= k.support.range && this.host.clear(chest(u.state.pos), { ...p, y: p.y + 1.6 }); }
  private heals(u: AwakeningUser, o: AwakeningUser): boolean { return o.awake !== null && o.status === "alive" && o.hp < this.maxHp(o) && (o === u || this.reaches(u, o.state.pos)); }

  private look(h: NonNullable<Awakening["hijack"]>, now: number): void {
    const by = [...this.host.users()].find((u) => u.slot === h.by);
    if (now >= h.until || !by || by.status !== "alive") { this.hijack = null; return; }
    // Whoever switches to another camera sees through that one.
    const id = by.cctv ?? h.camera, c = this.host.map.cameras[id]!;
    if (now % 5 || !this.host.sees(id)) return;
    for (const o of this.host.users()) {
      if (!o.spy && o.status === "alive" && inPicture(c, matchConfig.cctv.fov, o.state.pos) && this.host.clear(c.pos, chest(o.state.pos))) this.track(o, now);
    }
  }

  private track(o: AwakeningUser, now: number): void {
    this.tracks.set(o.slot, { x: o.state.pos.x, z: o.state.pos.z, until: now + ticks(k.analyst.shown) });
  }

  private moveThings(now: number): void {
    for (const t of [...this.things]) {
      const owner = [...this.host.users()].find((u) => u.slot === t.owner);
      if (now >= t.until || !owner || owner.status !== "alive") { this.drop(t); continue; }
      if (t.kind === "decoy") this.run(t); else this.fly(t, owner, now);
    }
  }

  /** A copy runs from place to place. */
  private run(t: Thing): void {
    const nav = NavGrid.for(this.host.map);
    if (!t.route.length) {
      const to = nav.random(this.rng, t.pos, 5, k.programmer.range);
      if (to) t.route = nav.path(t.pos, to);
    }
    let left = k.programmer.speed * TICK_DT;
    while (left > 1e-6 && t.route.length) {
      const to = t.route[0]!, d = flat(to, t.pos);
      if (d > 1e-6) {
        const s = Math.min(1, left / d);
        t.heading = Math.atan2(to.x - t.pos.x, to.z - t.pos.z);
        t.pos = { x: t.pos.x + (to.x - t.pos.x) * s, y: t.pos.y + (to.y - t.pos.y) * s, z: t.pos.z + (to.z - t.pos.z) * s };
      }
      if (d <= left) t.route.shift();
      left -= d;
    }
  }

  private fly(t: Thing, owner: AwakeningUser, now: number): void {
    const a = now * 0.05, from = chest(owner.state.pos);
    const way = { x: Math.sin(a) * 0.9, y: 1.2 + Math.sin(a * 2.3) * 0.12, z: Math.cos(a) * 0.9 };
    const free = sweepSphere(this.host.map.boxes, from, { x: from.x + way.x, y: from.y + way.y, z: from.z + way.z }, 0.2);
    t.pos = { x: from.x + way.x * free, y: from.y + way.y * free, z: from.z + way.z * free };
    if (now < t.nextShot) return;
    let best: AwakeningUser | null = null, near: number = k.technician.range;
    for (const o of this.host.users()) {
      const d = flat(o.state.pos, t.pos);
      if (!o.spy && o.status === "alive" && d <= near && this.host.clear(t.pos, chest(o.state.pos))) { best = o; near = d; }
    }
    if (!best) return;
    t.nextShot = now + ticks(k.technician.every);
    this.host.event({ type: "zap", from: { ...t.pos }, to: chest(best.state.pos) });
    this.host.hurt(best.slot, k.technician.damage, t.owner);
  }

  private destroy(t: Thing): void {
    this.host.event({ type: "pop", what: t.kind, pos: { ...t.pos } });
    this.drop(t);
  }

  private drop(t: Thing): void {
    const i = this.things.indexOf(t);
    if (i < 0) return;
    this.things.splice(i, 1);
    if (this.things.some((x) => x.owner === t.owner)) return;
    // The last copy, or the drone, is gone: so is the skill.
    for (const u of this.host.users()) if (u.slot === t.owner && u.awake) { u.awake.alias = 0; u.awake.activeUntil = 0; }
    this.host.changed();
  }

  private interrupt(u: AwakeningUser): void {
    const a = u.awake!, now = this.host.tick();
    if (a.cast) {
      a.cast = null;
      a.readyAt = now + ticks(cfg.interrupted);
      this.host.event({ type: "castEnd", slot: u.slot, done: false });
      this.host.changed();
    } else if (this.channels(u)) this.end(u);
  }

  /** Ends what still lasts of the own skill. A field stays where it is until its time is over. */
  private end(u: AwakeningUser): void {
    const a = u.awake!;
    if (a.activeUntil === 0) return;
    a.activeUntil = a.shield = a.alias = 0;
    for (const t of this.things.filter((x) => x.owner === u.slot)) this.drop(t);
    if (this.hijack?.by === u.slot) this.hijack = null;
    this.host.changed();
  }

  // --- what players are told --------------------------------------------------------------------------------------------

  /** Number under which `viewer` gets to see `u`. Its own side is not fooled by copies. */
  idFor(viewer: AwakeningUser, u: AwakeningUser): number { return u.slot + (viewer.awake ? 0 : 16 * (u.awake?.alias ?? 0)); }

  stateFor(u: AwakeningUser): AwakenedState | null {
    const { awake: a } = u;
    if (!a || u.status === "ghost") return null;
    const ms = (t: number) => Math.max(0, Math.round(((t - this.host.tick()) * 1000) / TICK_RATE));
    return { profession: u.profession, readyInMs: ms(a.readyAt), castMs: a.cast ? ms(a.cast.until) : 0, activeMs: ms(a.activeUntil) };
  }

  fieldViews(): FieldView[] {
    return this.fields.map((f) => ({ id: f.id, ...f.pos, leftMs: Math.round(((f.until - this.host.tick()) * 1000) / TICK_RATE) }));
  }

  tracksFor(viewer: AwakeningUser): [number, number, number][] {
    return viewer.awake ? [...this.tracks].map(([slot, t]) => [slot, Math.round(t.x * 100), Math.round(t.z * 100)]) : [];
  }
}

