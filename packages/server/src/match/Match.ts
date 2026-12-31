import {
  Button, EntityFlag, Rng, TICK_DT, TICK_RATE, cameraPosition, cameraRig, createMoveState, isPart, findGround, gated, heightOf, inPicture, isWeapon, itemIds, matchConfig as cfg,
  movementConfig, professionIds, professions, rayCylinder, stepMovement, stepProjectile, sweepSphere, viewDirection, weaponIds, weapons, zoneAt,
  type BossPower, type Box, type CameraSignal, type DutyId, type EntityTuple, type ErrorCode, type GameMap, type GatedMap, type ItemId, type LifeStatus, type LootId, type LootView, type MatchEvent, type MatchResult,
  type MatchState, type MoveInput, type MoveState, type PartId, type ProfessionId, type Projectile, type Reward, type Side, type Snapshot, type SpyAction, type TaskStep, type Vec3, type WeaponId,
} from "@its/shared";
import { Awakening, type Thing } from "./Awakening.ts";
import { Boss } from "./Boss.ts";
import { Containment } from "./Containment.ts";
import { Duties, type DutyUser } from "./Duties.ts";
import { Sabotage, acts, type Act } from "./Sabotage.ts";
import { Skills } from "./Skills.ts";
import { Systems } from "./Systems.ts";
import { NavGrid } from "./NavGrid.ts";
import { TaskBoard, type StepDone, type TaskForm } from "./TaskBoard.ts";

/** `duty`: the functional role chosen in the hall. Tests that are about something else leave it out. */
export interface Participant { slot: number; name: string; profession: ProfessionId; duty?: DutyId | null }

/** Messages for one player. `null` when they are not connected. */
export interface MatchOut {
  task(slot: number, step: TaskStep | null): void;
}

/** Shortcuts for tests and development. Never set in production. */
export interface TestOptions {
  /** Number of main tasks. */
  mainTasks?: number | null;
  /** What all tasks are made of, instead of a mix. */
  form?: TaskForm | null;
  /** Seconds until the door of the cell can be opened. */
  cellAfter?: number | null;
  /** Seconds until the boss breaks out without a spy. */
  bossAfter?: number | null;
}

export interface MatchOptions {
  map: GameMap;
  participants: readonly Participant[];
  seed: number;
  /** For who becomes a spy. Its own number, because places of items follow from `seed` and everyone sees those. */
  sideSeed?: number;
  /** Overrides the number of spies, for tests. */
  spies?: number | null;
  /** Chosen by the host. */
  bossPower?: BossPower;
  test?: TestOptions;
  out: MatchOut;
}

/** `decoy`: for parts, a second zone that is named with the right one. */
type Loot = LootView & { ammo: number; decoy: string | null };
type Target = Fighter | Thing | "boss";

interface Fighter extends DutyUser {
  name: string;
  /** Tick from which each spy action works again. */
  ready: Record<Act, number>;
  /** The security camera being watched. The player stands still meanwhile. */
  cctv: number | null;
  meetingsCalled: number;
  chatAt: number;
  /** Slots of the others in the last snapshot: whom this player sees. */
  shown: Set<number>;
  state: MoveState;
  status: LifeStatus;
  hp: number;
  weapon: WeaponId | null;
  ammo: number;
  item: ItemId | null;
  part: PartId | null;
  readyAt: number;
  attackedAt: number;
  yaw: number;
  helpUntil: number;
  downedTicks: number;
  /** Who is being revived, and for how many ticks already. */
  reviving: { slot: number; ticks: number } | null;
  repairing: { station: number; ticks: number } | null;
  inspecting: { station: number; ticks: number } | null;
  revivedAt: number;
  reviveShown: number;
  buttons: number;
  watching: number;
  /** Recent positions, newest last, for fair hits on moving targets. */
  history: { x: number; y: number; z: number }[];
  score: { taskSteps: number; points: number; damage: number; revives: number };
  // Input handling
  queue: MoveInput[];
  lastQueued: number;
  ack: number;
  /** Simulation steps this player may still take. Gains one per tick, so nobody can act faster than the server. */
  credit: number;
  lastInput: MoveInput;
  starved: number;
}

/** The mark by which everyone who sees an awakened spy knows what they can do. */
const powerIndex = (o: Fighter): number => (o.awake ? professionIds.indexOf(o.profession) + 1 : 0);

/** A held E survives a gap in the connection of this many ticks, without making progress. */
const HOLD_GRACE = 30;
const MAX_CREDIT = 6; // 200 ms of network hiccup is forgiven
const MAX_STEPS_PER_TICK = 4;
const MAX_QUEUE = 3;
const HISTORY = 10;
const NEUTRAL: MoveInput = { seq: -1, moveX: 0, moveZ: 0, yaw: 0, pitch: 0, buttons: 0 };
const ticks = (s: number) => Math.round(s * TICK_RATE);
const chest = (p: Vec3): Vec3 => ({ x: p.x, y: p.y + 1.1, z: p.z });
const flat = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);

/** One running match. Pure logic on a fixed tick; the room decides when it starts and passes messages on. */
const floors = new WeakMap<GameMap, Map<string, Vec3[]>>();
/** Every place on the ground floor where a part can lie, by zone. Sorted once per map, because this is slow and a new match must not hold up the other rooms. */
function floorByZone(map: GameMap): Map<string, Vec3[]> {
  let found = floors.get(map);
  if (!found) {
    floors.set(map, found = new Map());
    for (const n of NavGrid.for(map).nodes) {
      const z = zoneAt(map, n.x, n.z)?.id;
      if (n.y >= 0.5 || z === undefined || z === "containment") continue;
      if (!found.has(z)) found.set(z, []);
      found.get(z)!.push(n);
    }
  }
  return found;
}

export class Match {
  /** Time of the match. Stands still during a meeting. */
  tick = 0;
  /** Counts every step, also in a meeting. Orders the snapshots. */
  clock = 0;
  result: MatchResult | null = null;
  /** The slow part of the state changed and should be sent again. */
  changed = true;
  readonly tasks: TaskBoard;
  readonly boss: Boss;
  private released = false;
  readonly containment: Containment;
  readonly awakening: Awakening;
  /** Everyone watches the cell open until this tick. Null while the boss is locked in. */
  private introUntil: number | null = null;
  private readonly map: GameMap;
  /** Shut around the boss until it is released. */
  private readonly gates: GatedMap;
  private readonly source: GameMap;
  private readonly rng: Rng;
  private readonly fighters = new Map<number, Fighter>();
  private readonly loot = new Map<number, Loot>();
  /** Its own numbers for the places of parts. */
  private readonly partRng: Rng;
  /** Needed parts that lie nowhere, and since when. */
  private readonly missing = new Map<PartId, number>();
  private nextLoot = 0;
  private readonly projectiles: (Projectile & { item: ItemId; owner: number; explodeAt: number })[] = [];
  private events: MatchEvent[] = [];
  private readonly smokes: { pos: Vec3; until: number }[] = [];
  private powerMain = true;
  private readonly powerOff = new Set<string>();
  private readonly switchedAt = new Map<number, number>();
  private readonly broken = new Set<number>();
  private readonly sabotage: Sabotage;
  private readonly systems: Systems;
  /** Guns and grenades of the prepared gear that have been handed out. */
  private readonly issued = { guns: 0, stuns: 0 };
  /** Share of the shackles that already cost the boss its health. */
  private shackled = 0;
  private nextShock = 0;
  private readonly skills: Skills;
  private readonly duties: Duties;
  private meeting: { by: number; left: number; votes: Map<number, number | null> } | null = null;
  private nextMeeting = ticks(cfg.meeting.notBefore);
  /** Walls and floors only: furniture hides too little to be worth the risk of characters popping up late. */
  private readonly walls: Box[];
  private readonly seenAt = new Map<number, number>();

  constructor(o: MatchOptions) {
    this.source = o.map;
    this.gates = gated(o.map);
    this.map = this.gates.map;
    this.rng = new Rng(o.seed);
    this.walls = o.map.boxes.filter((b) => b.surface === "wall" || b.surface === "outerWall" || b.surface === "platform");
    // Drawn from its own generator, so the number of spies does not change tasks and items.
    const chosen = new Rng((o.sideSeed ?? o.seed) ^ 0x5ee5).shuffle(o.participants.map((p) => p.slot)).slice(0, o.spies ?? cfg.spy.count(o.participants.length));
    this.duties = new Duties(() => this.fighters.values());
    for (const p of o.participants) {
      const state = createMoveState(o.map.spawns[p.slot]!);
      this.fighters.set(p.slot, {
        ...p, spy: chosen.includes(p.slot), awake: null, ready: Object.fromEntries(acts.map((a) => [a, 0])) as Record<Act, number>, cctv: null, meetingsCalled: 0, duty: this.duties.begin(p.duty ?? null), chatAt: -100, repairing: null, inspecting: null, notes: [],
        skill: { readyAt: 0, charges: cfg.skills[p.profession].charges, armed: false, remoteUntil: 0, remoteStation: null }, state, status: "alive", hp: cfg.maxHp, weapon: null, ammo: 0, item: null, part: null, readyAt: 0, attackedAt: -100, yaw: 0,
        shown: new Set(), helpUntil: 0, downedTicks: 0, reviving: null, revivedAt: -1e6, reviveShown: 0, buttons: 0, watching: -1, history: [],
        score: { taskSteps: 0, points: 0, damage: 0, revives: 0 },
        queue: [], lastQueued: -1, ack: -1, credit: 0, lastInput: NEUTRAL, starved: 0,
      });
    }
    const workers = o.participants.map((p) => ({ slot: p.slot, topic: professions[p.profession].topic }));
    this.tasks = new TaskBoard(this.rng, workers, (slot, step) => o.out.task(slot, step), { map: o.map, seed: o.seed, main: o.test?.mainTasks ?? null, form: o.test?.form ?? null });
    this.partRng = new Rng(o.seed ^ 0x9a27);
    this.tasks.setTopics(workers);
    this.boss = new Boss(o.map, Math.max(1, workers.length - chosen.length), this.rng, (a, b) => this.clear(a, b) && !this.smokeBetween(a, b), cfg.boss.power[o.bossPower ?? "normal"]);
    this.placeLoot(workers.length);
    for (const p of this.tasks.partsNeeded()) this.placePart(p.part, p.station);
    this.skills = this.createSkills(o.seed);
    this.sabotage = this.createSabotage();
    this.systems = new Systems({
      map: o.map, tick: () => this.tick,
      broken: (s) => this.broken.has(s), offline: (s) => !this.skills.connected(s) || this.sabotage.isOff(s), severed: (s) => this.sabotage.isOff(s), unstable: (s) => this.skills.publicState().unstable.includes(s),
      mending: (s) => [...this.fighters.values()].some((f) => f.repairing?.station === s), blackout: () => !this.powerMain || this.powerOff.size > 0,
    });
    this.containment = new Containment({
      map: o.map, players: workers.length, notBefore: o.test?.cellAfter ?? null, opensAt: o.test?.bossAfter ?? null,
      tick: () => this.tick,
      broken: (s) => this.broken.has(s),
      mains: () => this.powerMain,
      extra: () => cfg.edges.cell.door * this.tasks.share("cell"),
      event: (e) => { this.events.push(e); },
      changed: () => { this.changed = true; },
    });
    this.awakening = new Awakening({
      map: this.source, boss: this.boss,
      tick: () => this.tick,
      users: () => this.fighters.values(),
      near: (u, s) => this.nearStation(u, s, cfg.reachStation + 0.3),
      clear: (a, b) => this.clear(a, b),
      usable: (s) => this.usable(s),
      sees: (camera) => this.signal(camera) === "ok",
      watch: (u, camera) => this.startWatching(this.fighters.get(u.slot)!, camera),
      cut: (zone, seconds) => this.skills.cut(zone, seconds),
      hurt: (slot, amount, by) => this.hurtPlayer(this.fighters.get(slot)!, amount, this.fighters.get(by) ?? null),
      event: (e) => { this.events.push(e); },
      changed: () => { this.changed = true; },
    }, o.seed);
  }

  private createSabotage(): Sabotage {
    return new Sabotage({
      map: this.source, broken: this.broken,
      tick: () => this.tick, released: () => this.released,
      user: (slot) => this.fighters.get(slot),
      near: (u, s) => this.nearStation(u, s, cfg.reachStation + 0.3),
      protected: (s) => this.skills.protected(s),
      guards: (s) => this.containment.guards(s),
      mainPower: () => this.powerMain, cutPower: () => this.setPower(null, false),
      breakDown: (s, by, altered) => this.breakDown(s, by, altered),
      report: (at, error) => this.boss.investigate(at, error),
      alarm: () => { const a = this.tasks.alarm(this.tick, (s) => this.usable(s)); if (a) this.events.push({ type: "urgent", ...a }); return a !== null; },
      offline: (zone) => { this.events.push({ type: "offline", zone }); },
      online: (zone) => { this.changed = true; this.events.push({ type: "online", zone }); },
      changed: () => { this.changed = true; },
    });
  }

  private createSkills(seed: number): Skills {
    return new Skills({
      map: this.source, // with open gates, as the boss will find it
      tasks: this.tasks, boss: this.boss, broken: this.broken,
      tick: () => this.tick,
      released: () => this.released,
      users: () => this.fighters.values(),
      friends: (a, b) => this.awakening.friends(a, b),
      maxHp: (u) => this.awakening.maxHp(this.fighters.get(u.slot)!),
      near: (u, s) => this.nearStation(u, s, cfg.reachStation + 0.3),
      clear: (a, b) => this.clear(a, b),
      usable: (s) => this.usable(s),
      repair: (u, s) => this.repaired(this.fighters.get(u.slot)!, s),
      break: (s, by, altered) => this.breakDown(s, by, altered),
      open: (u, id) => this.tasks.open({ slot: u.slot, topic: professions[u.profession].topic }, id, this.tick),
      watch: (u, camera) => this.startWatching(this.fighters.get(u.slot)!, camera),
      report: (slot) => this.sabotage.report(slot, cfg.skills.support.report),
      faked: (s) => this.sabotage.faked(s),
      event: (e) => { this.events.push(e); },
      changed: () => { this.changed = true; },
    }, seed, [...this.fighters.values()].map((f) => f.profession));
  }

  /** The client only asks. Profession, faction, target, distance, waiting time and uses are all checked in `Skills`. */
  useSkill(slot: number, camera: number | null): ErrorCode | null {
    const f = this.fighters.get(slot);
    if (!f || this.paused || this.awakening.held(f)) return "invalid";
    const error = this.skills.use(f, camera);
    if (!error) f.reviving = f.repairing = f.inspecting = null;
    return error;
  }

  /** The new skill of an awakened spy. */
  useAwakened(slot: number, target: number | null): ErrorCode | null {
    const f = this.fighters.get(slot);
    if (!f || this.paused) return "invalid";
    const error = this.awakening.use(f, target);
    if (!error) {
      f.reviving = f.repairing = f.inspecting = null;
      this.closeByServer(slot);
    }
    return error;
  }

  /** A detective learns the true profession of the nearest person. Only the detective is told. */
  useDuty(slot: number): ErrorCode | null {
    const f = this.fighters.get(slot);
    if (!f || f.duty.id !== "detective" || f.status !== "alive" || f.cctv !== null || this.paused || this.awakening.busy(f)) return "invalid";
    if (f.duty.charges <= 0) return "used";
    let found: Fighter | null = null, best: number = cfg.duties.detective.range;
    for (const o of this.fighters.values()) {
      const d = flat(o.state.pos, f.state.pos);
      if (o === f || o.status === "ghost" || d > best || Math.abs(o.state.pos.y - f.state.pos.y) > 1.6 || !this.clear(chest(f.state.pos), { ...o.state.pos, y: o.state.pos.y + 0.4 })) continue;
      found = o;
      best = d;
    }
    if (!found) return "no_target";
    f.duty.charges--;
    this.skills.note(f, { kind: "profession", slot: found.slot, profession: found.profession });
    this.changed = true;
    return null;
  }

  has(slot: number): boolean { return this.fighters.has(slot); }
  get size(): number { return this.fighters.size; }
  professionOf(slot: number): ProfessionId | null { return this.fighters.get(slot)?.profession ?? null; }

  get inMeeting(): boolean { return this.meeting !== null; }
  /** Everyone watches the boss break out. */
  private get intro(): boolean { return this.introUntil !== null && this.tick < this.introUntil; }
  /** Nobody can move or act. */
  private get paused(): boolean { return this.meeting !== null || this.intro; }

  /** Inputs were already checked for shape and range. Old and repeated numbers are ignored. */
  pushInputs(slot: number, inputs: readonly MoveInput[]): void {
    const f = this.fighters.get(slot);
    if (!f || f.status === "ghost") return;
    for (const i of inputs) {
      if (i.seq <= f.lastQueued || f.queue.length >= 60) continue;
      f.lastQueued = i.seq;
      f.queue.push(i);
    }
  }

  /** The connection was lost or replaced. A reloaded page counts its inputs from zero again. */
  resetInput(slot: number): void {
    const f = this.fighters.get(slot);
    if (!f) return;
    f.queue = [];
    f.lastQueued = f.ack = -1;
    this.tasks.close(slot);
    this.stopWatching(f);
    this.changed = true;
  }

  remove(slot: number): void {
    const f = this.fighters.get(slot);
    if (!f) return;
    if (f.status === "alive") this.dropAll(f);
    this.tasks.close(slot);
    this.fighters.delete(slot);
    this.changed = true;
  }

  openTask(slot: number, taskId: number): ErrorCode | null {
    const f = this.fighters.get(slot);
    const station = this.tasks.station(taskId);
    if (!f || f.status !== "alive" || f.cctv !== null || station === null || this.paused) return "invalid";
    if (!this.nearStation(f, station, cfg.reachStation + 0.3) && !this.remote(f, station)) return "too_far"; // some slack for network delay
    if (this.broken.has(station)) return "broken";
    if (!this.powered(station)) return "no_power";
    if (!this.connected(station)) return "offline";
    const work = this.tasks.work(taskId, slot);
    if (work?.do === "pair") return "need_check";
    if (work?.do === "part" && f.part && work.missing.includes(f.part)) {
      if (!this.nearStation(f, station, cfg.reachStation + 0.3)) return "too_far"; // by hand only
      const r = this.tasks.bring(taskId, f.part, this.tick);
      f.part = null;
      f.score.points += Math.round(cfg.score.taskStep[r.difficulty] * r.share);
      if (r.done) this.credit(f, r.done, false);
      if (this.tasks.work(taskId, slot)?.do !== "answer" || this.tasks.finished(taskId)) return null;
    }
    return this.tasks.open({ slot, topic: professions[f.profession].topic }, taskId, this.tick);
  }
  /** Still connected by the skill of a network engineer. */
  private remote(f: Fighter, station: number): boolean {
    return f.skill.remoteStation === station && flat(this.map.stations[station]!.pos, f.state.pos) <= cfg.skills.network.range + 1;
  }
  closeTask(slot: number): null { this.tasks.close(slot); return null; }
  draftTask(slot: number, taskId: number, step: number, answer: string): ErrorCode | null {
    return this.tasks.draft(slot, taskId, step, answer, this.tick);
  }
  /** `fake`: a spy answers well and makes no progress. For anyone else it is refused. */
  submitTask(slot: number, taskId: number, step: number, answer: string, fake = false): { error: ErrorCode } | { correct: boolean } {
    const f = this.fighters.get(slot);
    if (!f || this.paused || (fake && !f.spy)) return { error: "invalid" };
    const r = this.tasks.submit(slot, taskId, step, answer, this.tick, fake);
    if ("error" in r) return r;
    if (r.correct && "faked" in r) this.sabotage.pretend(r.faked);
    else if (r.correct) this.credit(f, r);
    return { correct: r.correct };
  }

  /** A step was done, whichever way. */
  private credit(f: Fighter, { difficulty, finished, with: partner }: StepDone, points = true): void {
    for (const who of [f, partner === null ? undefined : this.fighters.get(partner)]) {
      if (!who) continue;
      who.score.taskSteps++;
      if (points) who.score.points += cfg.score.taskStep[difficulty];
    }
    if (finished) {
      const { id, kind, title, station, goal, reward } = finished;
      if (kind !== "personal") this.events.push({ type: "taskDone", taskId: id, kind, title, goal, reward });
      if (this.released) this.equip(f.state.pos);
      if (reward) this.reward(reward, f.state.pos, station);
      if (kind === "personal") {
        const prize = this.rng.pick(itemIds);
        if (f.item === null) f.item = prize;
        else this.addLoot(prize, f.state.pos);
      }
    }
  }

  /** What a side task gives. The same whoever finished it. */
  private reward(reward: Reward, at: Vec3, station: number): void {
    const items: Partial<Record<Reward, [LootId, LootId]>> = { arms: [this.rng.pick(weaponIds), "medkit"], craft: ["gun", "frag"], aid: ["medkit", "reviveKit"] }, own = items[reward];
    if (own) {
      this.addLoot(own[0], at);
      this.addLoot(own[1], this.beside(at, this.map.stations[station]!.pos));
    } else if (reward === "eyes") this.sabotage.cleanCameras(cfg.rewards.eyes);
    else if (reward === "energy") for (const o of this.fighters.values()) o.skill.readyAt -= ticks(cfg.rewards.energy);
    else {
      this.sabotage.joinAll();
      this.skills.reconnect();
      const s = [...this.broken][0];
      if (s !== undefined) this.mend(s);
    }
    this.changed = true;
  }

  /** Hands out what the prepared gear is worth now, and lets the shackles weigh on the boss. At its escape, and whenever more is done later. */
  private equip(at: Vec3): void {
    const { gear, cell } = cfg.edges, n = this.fighters.size, share = this.tasks.share("gear"), held = this.tasks.share("cell");
    for (const [kind, loot] of [["guns", "gun"], ["stuns", "stun"]] as const) for (const all = Math.ceil(gear[kind](n) * share); this.issued[kind] < all; this.issued[kind]++) {
      const a = (this.issued.guns + this.issued.stuns) * 2.4, to = { x: at.x + Math.sin(a) * 1.4, y: at.y, z: at.z + Math.cos(a) * 1.4 };
      this.addLoot(loot, sweepSphere(this.map.boxes, { ...at, y: at.y + 0.4 }, { ...to, y: at.y + 0.4 }, 0.2) === 1 ? to : at);
    }
    if (held > this.shackled && this.boss.action !== "roar") { this.boss.hurt((held - this.shackled) * cell.hp * this.boss.maxHp, null); this.shackled = held; }
  }

  /** Everyone may use every switch (GDD section 8). */
  toggleSwitch(slot: number, id: number): ErrorCode | null {
    const f = this.fighters.get(slot), s = this.map.switches[id];
    if (!f || f.status !== "alive" || f.cctv !== null || !s || this.paused) return "invalid";
    if (!this.near(f, s.pos, cfg.reachStation + 0.3)) return "too_far";
    if (this.tick < (this.switchedAt.get(id) ?? 0)) return "not_ready_yet";
    this.switchedAt.set(id, this.tick + ticks(1));
    this.setPower(s.zone, s.zone === null ? !this.powerMain : this.powerOff.has(s.zone));
    return null;
  }

  /** Everyone may watch the cameras (GDD section 8). Null stops. */
  watchCamera(slot: number, camera: number | null): ErrorCode | null {
    const f = this.fighters.get(slot);
    if (!f) return "invalid";
    if (camera === null) { this.stopWatching(f); return null; }
    if (f.status !== "alive" || this.paused || !this.map.cameras[camera] || this.tasks.openTask(slot) !== null) return "invalid";
    if (this.tick >= f.skill.remoteUntil) {
      const m = this.map.monitors.find((x) => this.near(f, x.pos, cfg.reachStation + 0.3));
      if (!m) return "too_far";
      if (!this.poweredAt(m.pos)) return "no_power";
    }
    this.startWatching(f, camera);
    return null;
  }

  private startWatching(f: Fighter, camera: number): void {
    f.cctv = camera;
    f.reviving = f.repairing = f.inspecting = null;
    this.settle(f);
  }

  private stopWatching(f: Fighter): void {
    if (f.cctv === null) return;
    f.cctv = null;
    this.settle(f);
  }

  /** Whether and how fast this player can move now. Part of the state that the client uses for its own prediction. */
  private settle(f: Fighter): void {
    const immobile = f.status !== "alive" || f.cctv !== null || this.paused || this.awakening.held(f), pace = this.awakening.pace(f), endurance = this.duties.endurance(f);
    if (f.state.immobile !== immobile || f.state.pace !== pace || f.state.endurance !== endurance) f.state = { ...f.state, immobile, pace, endurance };
  }

  private signal(camera: number): CameraSignal {
    const { zone, pos } = this.map.cameras[camera]!;
    return !this.poweredAt(pos) ? "dark" : this.sabotage.covers(zone) ? "lost" : "ok";
  }

  /** Spies get no public trace: others only see that something broke. */
  spyAct(slot: number, a: SpyAction): ErrorCode | null {
    const f = this.fighters.get(slot);
    if (!f?.spy || f.status !== "alive" || f.cctv !== null || this.paused || this.awakening.held(f)) return "invalid";
    if (a.kind === "release") return this.released ? "used" : this.containment.start(f.state.pos);
    const error = this.sabotage.act(f, a);
    if (!error) f.score.points += cfg.score.sabotage;
    return error;
  }

  callMeeting(slot: number): ErrorCode | null {
    const f = this.fighters.get(slot);
    if (!f || f.status !== "alive" || f.cctv !== null || this.paused) return "invalid";
    if (this.introUntil !== null) return "escaped"; // now it is a fight, and everyone knows who the spies are
    if (!this.near(f, this.map.meetingPoint, cfg.reachStation + 0.3)) return "too_far";
    if (f.meetingsCalled >= this.duties.meetings(f)) return "used";
    if (this.tick < this.nextMeeting) return "not_ready_yet";
    f.meetingsCalled++;
    for (const o of this.fighters.values()) {
      this.closeByServer(o.slot);
      o.reviving = o.repairing = o.inspecting = o.cctv = null;
    }
    this.meeting = { by: slot, left: ticks(cfg.meeting.time), votes: new Map() };
    this.events.push({ type: "meeting", by: slot });
    this.changed = true;
    return null;
  }

  /** Final, so nobody can wait for the others and change. */
  vote(slot: number, target: number | null): ErrorCode | null {
    const m = this.meeting;
    // Voting for someone dead is possible: a refusal would tell that they are.
    if (!m || !this.living(slot) || (target !== null && !this.fighters.has(target))) return "invalid";
    if (m.votes.has(slot)) return "used";
    m.votes.set(slot, target);
    this.changed = true;
    return null;
  }

  chat(slot: number, text: string): ErrorCode | null {
    const f = this.fighters.get(slot);
    if (!f || !this.living(slot)) return "invalid"; // ghosts never talk to the living
    if (this.clock - f.chatAt < TICK_RATE / 2) return "rate_limited";
    f.chatAt = this.clock;
    this.events.push({ type: "chat", slot, text });
    return null;
  }

  watch(slot: number, target: number): ErrorCode | null {
    const f = this.fighters.get(slot);
    if (f?.status !== "ghost" || !this.watchable(target)) return "invalid";
    f.watching = target;
    return null;
  }

  /** One simulation step. `rtt` gives the server's own measurement of a player's round trip in ms. */
  update(rtt: (slot: number) => number): void {
    if (this.result) return;
    this.clock++;
    if (this.meeting) return this.updateMeeting(this.meeting, rtt);
    this.tick++;
    for (const f of this.fighters.values()) if (f.status !== "ghost") { this.settle(f); this.simulate(f, rtt); }
    if (!this.intro) this.updateDowned();
    this.updateProjectiles();
    this.updateSabotage();
    this.skills.update();
    this.awakening.update();
    this.tasks.update(this.tick);
    for (const { title, station } of this.tasks.expired(this.tick)) {
      this.events.push({ type: "urgentFailed", title, station });
      this.breakDown(station, this.rng.pick(professionIds), true); // traces that name nobody
    }
    if (this.tick % 5 === 0 && this.systems.update()) this.changed = true;
    if (this.tick % TICK_RATE === 0) this.returnParts();
    for (const f of this.fighters.values()) {
      const open = this.tasks.openTask(f.slot);
      const at = open === null ? null : this.tasks.station(open)!;
      if (at !== null && (f.status !== "alive" || !this.usable(at) || (!this.nearStation(f, at, cfg.leaveStation) && !this.remote(f, at)))) this.closeByServer(f.slot);
      if (this.tasks.openTask(f.slot) === null) f.skill.remoteStation = null;
      if (f.cctv !== null && this.tick >= f.skill.remoteUntil && !this.map.monitors.some((m) => this.near(f, m.pos, cfg.leaveStation) && this.poweredAt(m.pos))) this.stopWatching(f);
    }
    this.updateBoss();
    for (const f of this.fighters.values()) {
      f.history.push({ ...f.state.pos });
      if (f.history.length > HISTORY) f.history.shift();
    }
    if (this.tasks.changed) { this.tasks.changed = false; this.changed = true; }
    this.checkEnd();
  }

  takeEvents(): MatchEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  /**
   * What one player may learn of `events`. What happens to a person is told only to them and to those who see it;
   * what makes a noise only to those near enough. So no message can serve as a list of who fell, or where.
   */
  eventsFor(slot: number, events: readonly MatchEvent[]): MatchEvent[] {
    const f = this.fighters.get(slot);
    if (!f || !events.length) return [];
    const ghost = f.status === "ghost";
    const sees = (o: number) => o === slot || ghost || f.shown.has(o);
    const near = (p: Vec3, reach: number) => ghost || flat(p, f.state.pos) <= reach || (f.cctv !== null && flat(p, this.map.cameras[f.cctv]!.pos) <= reach);
    const own: MatchEvent[] = [];
    for (const e of events) {
      switch (e.type) {
        case "hurt": case "downed": case "ghost": case "swing": case "cast": case "castEnd": if (sees(e.slot)) own.push(e); break;
        case "revived": if (sees(e.slot) || e.by === slot) own.push(e); break;
        case "awakening": own.push(f.spy ? e : { ...e, slots: e.slots.filter(sees) }); break;
        case "shot": case "blink": case "zap": if (near(e.from, cfg.reachOf[e.type]) || (e.type !== "zap" && near(e.to, cfg.reachOf[e.type]))) own.push(e); break;
        case "throw": case "explosion": case "bossAttack": case "help": case "pop": case "sweep": case "shock": if (near(e.pos, cfg.reachOf[e.type])) own.push(e); break;
        default: own.push(e);
      }
    }
    return own;
  }

  stateFor(slot: number): MatchState {
    const f = this.fighters.get(slot)!;
    const ghost = f.status === "ghost";
    const ms = (tick: number) => Math.max(0, Math.round(((tick - this.tick) * 1000) / TICK_RATE));
    return {
      tasks: this.tasks.viewFor(slot, this.tick).map((t) => ({ ...t, parts: t.parts.map((p) => (p.have ? p : { ...p, zones: this.partZones(p.id) })) })),
      loot: [...this.loot.values()].map(({ id, loot, pos }) => ({ id, loot, pos })),
      phase: this.introUntil === null ? "infiltration" : "awakening",
      elapsedMs: Math.round((this.tick * 1000) / TICK_RATE),
      containment: this.containment.view(),
      awakened: this.awakening.stateFor(f),
      fields: this.awakening.fieldViews(),
      boss: { released: this.released, maxHp: this.boss.maxHp, armor: this.armor() },
      power: { main: this.powerMain, off: [...this.powerOff] },
      broken: [...this.broken],
      ...this.network(),
      systems: { ...this.systems.now },
      edges: this.tasks.edges(),
      skill: ghost ? null : this.skills.stateFor(f),
      duty: this.duties.stateFor(f),
      notes: f.notes,
      role: f.spy ? "spy" : "crew",
      spies: f.spy || ghost ? [...this.fighters.values()].filter((o) => o.spy && o !== f).map((o) => ({ slot: o.slot, profession: f.spy || this.awakening.done ? o.profession : null })) : [],
      sabotage: f.spy && !ghost ? (Object.fromEntries(acts.map((a) => [a, ms(f.ready[a])])) as Record<Act, number>) : null,
      meetingsLeft: Math.max(0, this.duties.meetings(f) - f.meetingsCalled),
      meeting: this.meeting && { by: this.meeting.by, endsInMs: Math.round((this.meeting.left * 1000) / TICK_RATE), members: [...this.fighters.keys()], canVote: !ghost, voted: this.meeting.votes.has(slot) },
    };
  }

  /**
   * Everything one player may know at this moment. All hidden information (roles, places of unseen players and
   * of the boss) must be filtered here and in `stateFor`, and nowhere else.
   */
  snapshotFor(slot: number): Snapshot {
    const f = this.fighters.get(slot)!;
    const cm = (n: number) => Math.round(n * 100);
    const others: EntityTuple[] = [];
    f.shown.clear();
    const cctv = f.cctv === null ? null : { camera: f.cctv, signal: this.signal(f.cctv), clock: this.skills.clock(f.cctv), you: false };
    const cam = cctv && this.map.cameras[cctv.camera]!;
    /** The false picture of a spy: nobody is in it, whoever may be there. */
    const empty = cctv !== null && cctv.signal === "ok" && this.skills.looped(cctv.camera);
    if (cctv && cctv.signal === "ok" && !empty) cctv.you = inPicture(cam!, cfg.cctv.fov, f.state.pos);
    const own = f.status === "ghost" ? [] : !cctv ? this.eyes(f) : cctv.signal === "ok" ? [cam!.pos] : [];
    /** Someone who watches a camera learns what is in its picture and nothing else. */
    const eyesFor = (p: Vec3) => (!cam || inPicture(cam, cfg.cctv.fov, p) ? own : []);
    for (const o of this.fighters.values()) {
      if (empty || o === f || o.status === "ghost" || !this.mayLocate(f, o, eyesFor(o.state.pos))) continue;
      f.shown.add(o.slot);
      const { pos, vel, grounded, crouched } = o.state;
      const speed = Math.hypot(vel.x, vel.z);
      const attacking = this.tick - o.attackedAt < 10;
      others.push([
        this.awakening.idFor(f, o), cm(pos.x), cm(pos.y), cm(pos.z), attacking ? cm(Math.atan2(Math.sin(o.yaw), Math.cos(o.yaw))) : speed > 0.3 ? cm(Math.atan2(vel.x, vel.z)) : 0, cm(speed),
        (grounded ? EntityFlag.Grounded : 0) | (crouched ? EntityFlag.Crouched : 0) | (o.status === "downed" ? EntityFlag.Downed : 0)
          | (attacking ? EntityFlag.Attacking : 0)
          | (o.reviving ? EntityFlag.Reviving : 0) | (o.repairing || o.inspecting || o.cctv !== null || this.tasks.openTask(o.slot) !== null ? EntityFlag.Working : 0)
          | this.awakenedFlags(o),
        o.weapon ? weaponIds.indexOf(o.weapon) + 1 : 0, powerIndex(o),
      ]);
    }
    for (const t of this.awakening.things) {
      const o = this.fighters.get(t.owner);
      if (empty || t.kind !== "decoy" || !o || (f.status !== "ghost" && !this.spotted(f.slot * 256 + t.id, eyesFor(t.pos), t.pos, { x: 0, y: 0, z: 0 }, 1.1))) continue;
      const speed = cfg.awakening.skills.programmer.speed;
      others.push([t.id, cm(t.pos.x), cm(t.pos.y), cm(t.pos.z), cm(t.heading), cm(speed), EntityFlag.Grounded | this.awakenedFlags(o), o.weapon ? weaponIds.indexOf(o.weapon) + 1 : 0, powerIndex(o)]);
    }
    // Copies would stand out if they always came last.
    if (this.awakening.things.length) others.sort((x, y) => x[0] - y[0]);
    const drones = empty ? [] : this.awakening.things.filter((t) => t.kind === "drone" && (f.status === "ghost" || this.spotted(f.slot * 256 + 200 + t.owner, eyesFor(t.pos), t.pos, { x: 0, y: 0, z: 0 }, 0)))
      .map((t): [number, number, number, number] => [t.owner, cm(t.pos.x), cm(t.pos.y), cm(t.pos.z)]);
    const b = this.boss;
    let visible = this.released && !empty;
    if (visible && f.status !== "ghost") visible = this.intro || f.awake !== null || this.spotted(f.slot * 256 + 255, eyesFor(b.pos), b.pos, { x: 0, y: 0, z: 0 }, 1.9);
    else if (visible) {
      if (!this.watchable(f.watching)) f.watching = [...this.fighters.values()].find((o) => o.status !== "ghost")?.slot ?? -1;
      const eye = this.fighters.get(f.watching);
      visible = eye !== undefined && flat(b.pos, eye.state.pos) <= 30 && this.clear(b.eye(), chest(eye.state.pos));
    }
    return {
      tick: this.clock, ack: f.ack, self: f.state, others,
      me: {
        status: f.status, hp: Math.ceil(f.hp), maxHp: this.awakening.maxHp(f), shield: Math.ceil(f.awake?.shield ?? 0), tracked: this.awakening.tracked(f.slot), weakened: this.awakening.weakened(f), weapon: f.weapon, ammo: f.ammo, item: f.item, part: f.part,
        downedLeft: f.status === "downed" ? Math.max(0, Math.ceil(this.duties.downedTime(f) - f.downedTicks / TICK_RATE)) : 0,
        revive: f.reviveShown, working: f.reviving ? "revive" : f.repairing ? "repair" : f.inspecting ? "inspect" : null, cctv,
      },
      scan: this.skills.scanView(), drones, tracks: this.awakening.tracksFor(f),
      boss: this.released ? { hp: Math.ceil(b.hp), shield: Math.ceil(b.shield), stage: b.stage, at: visible ? [cm(b.pos.x), cm(b.pos.y), cm(b.pos.z), cm(Math.atan2(Math.sin(b.heading), Math.cos(b.heading))), cm(b.speed), b.action] : null } : null,
    };
  }

  private awakenedFlags(o: Fighter): number {
    const a = o.awake;
    if (!a) return 0;
    const working = a.cast !== null || (o.profession === "support" && this.tick < a.activeUntil);
    return EntityFlag.Awakened | (working ? EntityFlag.Casting : 0) | (a.shield > 0 ? EntityFlag.Shielded : 0);
  }

  // --- players -------------------------------------------------------------------------------------------------

  private simulate(f: Fighter, rtt: (slot: number) => number): void {
    f.credit = Math.min(MAX_CREDIT, f.credit + 1);
    f.reviveShown = 0;
    let steps = 0;
    while (f.queue.length > 0 && f.credit >= 1 && steps < MAX_STEPS_PER_TICK) {
      const input = f.queue.shift()!;
      this.step(f, input, rtt);
      f.ack = input.seq;
      f.lastInput = input;
      f.credit--;
      f.starved = 0;
      steps++;
    }
    // Late inputs beyond this would only add delay for everyone watching. The owner is corrected instead.
    if (f.queue.length > MAX_QUEUE) f.queue.splice(0, f.queue.length - MAX_QUEUE);
    if (steps === 0 && f.credit >= MAX_CREDIT) {
      // Nothing arrived for a while: the world does not wait, or a player could hang in mid-air.
      f.starved++;
      const { yaw, pitch, moveX, moveZ, buttons } = f.lastInput;
      const keep = Button.Sprint | Button.Crouch;
      this.step(f, f.starved <= 6 ? { seq: -1, moveX, moveZ, yaw, pitch, buttons: buttons & keep } : { ...NEUTRAL, yaw }, rtt);
      f.credit--;
    }
    if (f.reviving) f.reviveShown = f.reviving.ticks / ticks(this.reviveTime(f));
    else if (f.repairing) f.reviveShown = f.repairing.ticks / ticks(cfg.repairTime);
    else if (f.inspecting) f.reviveShown = f.inspecting.ticks / ticks(cfg.inspectTime);
  }

  private step(f: Fighter, input: MoveInput, rtt: (slot: number) => number): void {
    f.state = stepMovement(f.state, input, this.map, TICK_DT);
    f.yaw = input.yaw;
    const pressed = input.buttons & ~f.buttons;
    f.buttons = input.buttons;
    if (this.paused) return;
    if (this.released && !f.awake && f.state.grounded && this.tick % 10 === f.slot % 10) {
      const v = Math.hypot(f.state.vel.x, f.state.vel.z);
      if (!f.state.crouched && v > 1) this.boss.hear(f.state.pos, f.state.sprinting ? this.duties.sprintNoise(f) : cfg.boss.noise.walk);
    }
    if (f.status === "downed") {
      if (pressed & Button.Interact && this.tick >= f.helpUntil) {
        f.helpUntil = this.tick + ticks(5);
        this.events.push({ type: "help", pos: { ...f.state.pos } });
      }
      return;
    }
    if (f.status !== "alive" || f.cctv !== null || this.awakening.busy(f)) return;
    if (f.starved > 0 && f.starved <= HOLD_GRACE && (f.reviving || f.repairing || f.inspecting)) return;
    this.reviveStep(f, (input.buttons & Button.Interact) !== 0);
    this.repairStep(f, (input.buttons & Button.Interact) !== 0);
    this.inspectStep(f, (input.buttons & Button.Inspect) !== 0);
    if (f.reviving || f.repairing || f.inspecting || this.tasks.openTask(f.slot) !== null) return; // hands are busy
    if (pressed & Button.Interact) this.pickUp(f);
    if (pressed & Button.UseItem) this.useItem(f, input);
    if (input.buttons & Button.Attack) this.attack(f, input, rtt);
  }

  private reviveTime(f: Fighter): number { return this.duties.reviveTime(f, f.item === "reviveKit"); }

  private reviveStep(f: Fighter, holding: boolean): void {
    let target = f.reviving && holding ? this.fighters.get(f.reviving.slot) : undefined;
    if (holding && !target) {
      let best: number = cfg.reachPlayer;
      for (const o of this.fighters.values()) {
        const d = flat(o.state.pos, f.state.pos);
        if (o.status === "downed" && this.awakening.friends(f, o) && d <= best && this.clear(chest(f.state.pos), { ...o.state.pos, y: o.state.pos.y + 0.4 })) { target = o; best = d; }
      }
    }
    if (!target || target.status !== "downed" || flat(target.state.pos, f.state.pos) > cfg.reachPlayer || Math.abs(target.state.pos.y - f.state.pos.y) > 1.2) {
      f.reviving = null;
      return;
    }
    if (f.reviving?.slot !== target.slot) f.reviving = { slot: target.slot, ticks: 0 };
    f.reviving!.ticks++;
    target.revivedAt = this.tick; // stops the countdown
    target.reviveShown = Math.max(target.reviveShown, f.reviving!.ticks / ticks(this.reviveTime(f)));
    if (f.reviving!.ticks < ticks(this.reviveTime(f))) return;
    f.reviving = null;
    if (f.item === "reviveKit") f.item = null;
    f.score.revives++;
    f.score.points += cfg.score.revive;
    target.status = "alive";
    target.hp = this.duties.revivedHp(f);
    target.downedTicks = 0;
    target.helpUntil = 0;
    this.settle(target);
    this.events.push({ type: "revived", slot: target.slot, by: f.slot });
  }

  private repairStep(f: Fighter, holding: boolean): void {
    if (!holding || f.reviving || (this.broken.size === 0 && !this.sabotage.severed.length)) { f.repairing = null; return; }
    const station = [...this.broken, ...this.sabotage.stationsOff()].find((s) => this.nearStation(f, s, cfg.reachStation));
    if (station === undefined) { f.repairing = null; return; }
    if (f.repairing?.station !== station) f.repairing = { station, ticks: 0 };
    if (++f.repairing.ticks < ticks(cfg.repairTime)) return;
    f.repairing = null;
    this.repaired(f, station);
  }

  private repaired(f: Fighter, station: number): void {
    f.score.points += cfg.score.repair;
    if (this.broken.has(station)) this.mend(station);
    else this.sabotage.join(station);
  }
  private mend(station: number): void {
    this.broken.delete(station);
    this.skills.onRepaired(station);
    this.changed = true;
    this.events.push({ type: "repaired", station });
  }

  private breakDown(station: number, by: ProfessionId, altered: boolean): void {
    if (this.broken.has(station)) return;
    this.broken.add(station);
    this.skills.onBroken(station, by, altered);
    this.changed = true;
    this.events.push({ type: "broken", station });
  }

  /** A close look at a terminal. Everyone can do it; the result goes to this player alone. */
  private inspectStep(f: Fighter, holding: boolean): void {
    if (!holding || f.reviving || f.repairing || this.tasks.openTask(f.slot) !== null) { f.inspecting = null; return; }
    if (f.inspecting && f.inspecting.ticks > ticks(cfg.inspectTime)) return; // finished: let go first
    const s = this.map.stations.filter((x) => this.near(f, x.pos, cfg.reachStation)).sort((a, b) => flat(a.pos, f.state.pos) - flat(b.pos, f.state.pos))[0];
    if (!s) { f.inspecting = null; return; }
    if (f.inspecting?.station !== s.id) f.inspecting = { station: s.id, ticks: 0 };
    if (++f.inspecting.ticks === ticks(cfg.inspectTime)) {
      f.inspecting.ticks++;
      this.skills.inspect(f, s.id);
      const few = [...this.fighters.values()].filter((o) => o.status === "alive").length <= cfg.tasks.pair.few;
      for (const d of this.tasks.checked(f.slot, s.id, this.tick, few)) this.credit(f, d);
    }
  }

  private pickUp(f: Fighter): void {
    let found: Loot | null = null;
    let best: number = cfg.reachItem;
    for (const l of this.loot.values()) {
      const d = flat(l.pos, f.state.pos);
      if (d <= best && Math.abs(l.pos.y - f.state.pos.y) < 1.3 && this.clear(chest(f.state.pos), { ...l.pos, y: l.pos.y + 0.3 })) { found = l; best = d; }
    }
    if (!found) return;
    this.loot.delete(found.id);
    if (isWeapon(found.loot)) {
      if (f.weapon) this.addLoot(f.weapon, f.state.pos, f.ammo);
      f.weapon = found.loot;
      f.ammo = found.ammo;
    } else if (isPart(found.loot)) {
      if (f.part) this.addLoot(f.part, f.state.pos);
      f.part = found.loot;
    } else {
      if (f.item) this.addLoot(f.item, f.state.pos);
      f.item = found.loot;
    }
    this.changed = true;
  }

  private useItem(f: Fighter, input: MoveInput): void {
    if (f.item === "medkit") {
      const target = this.woundedInFront(f) ?? (f.hp < this.awakening.maxHp(f) ? f : null);
      if (!target) return;
      target.hp = Math.min(this.awakening.maxHp(target), target.hp + this.duties.medkit(f));
      f.item = null;
    } else if (f.item === "frag" || f.item === "stun" || f.item === "smoke") {
      const dir = viewDirection(input.yaw, input.pitch, { x: 0, y: 0, z: 0 });
      const g = cfg.grenade;
      const pos = { x: f.state.pos.x, y: f.state.pos.y + heightOf(f.state) - 0.3, z: f.state.pos.z };
      const vel = { x: dir.x * g.speed, y: dir.y * g.speed + g.lift, z: dir.z * g.speed };
      this.projectiles.push({ pos, vel, item: f.item, owner: f.slot, explodeAt: this.tick + ticks(g.fuse) });
      this.events.push({ type: "throw", item: f.item, pos: { ...pos }, vel: { ...vel } });
      f.item = null;
    }
  }

  private woundedInFront(f: Fighter): Fighter | null {
    let found: Fighter | null = null;
    let best: number = cfg.reachPlayer;
    for (const o of this.fighters.values()) {
      if (o === f || o.status !== "alive" || o.hp >= this.awakening.maxHp(o) || !this.awakening.friends(f, o)) continue;
      const d = flat(o.state.pos, f.state.pos);
      if (d <= best && this.inArc(f, o.state.pos, 1.4) && this.clear(chest(f.state.pos), chest(o.state.pos))) { found = o; best = d; }
    }
    return found;
  }

  private attack(f: Fighter, input: MoveInput, rtt: (slot: number) => number): void {
    if (!f.weapon || this.tick < f.readyAt) return;
    const w = weapons[f.weapon];
    if (w.kind === "gun" && f.ammo <= 0) return;
    f.readyAt = this.tick + ticks(w.cooldown);
    f.attackedAt = this.tick;
    if (this.released && !f.awake) this.boss.hear(f.state.pos, w.kind === "gun" ? cfg.boss.noise.gun : cfg.boss.noise.swing);
    // What this player saw is older than now by the round trip and the display delay. Capped against abuse.
    const back = Math.min(6, Math.round(((rtt(f.slot) + 120) / 1000) * TICK_RATE));
    const seen = (o: Fighter): Vec3 => o.history[Math.max(0, o.history.length - 1 - back)] ?? o.state.pos;
    if (w.kind === "gun") {
      f.ammo--;
      this.shoot(f, input, w.damage, w.range, seen);
      return;
    }
    this.events.push({ type: "swing", slot: f.slot });
    const from = chest(f.state.pos);
    const reaches = (p: Vec3, radius: number) =>
      flat(p, f.state.pos) <= w.range + radius && Math.abs(p.y - f.state.pos.y) < 1.6 && this.inArc(f, p, w.arc) && this.clear(from, chest(p));
    for (const o of this.fighters.values()) if (o !== f && o.status === "alive" && !this.allied(f, o) && reaches(seen(o), movementConfig.radius)) this.hurtPlayer(o, w.damage * cfg.playerDamageFactor, f);
    if (this.released && !f.awake && reaches(this.boss.pos, cfg.boss.radius)) this.hurtBoss(w.damage, f);
    if (!f.awake) for (const t of [...this.awakening.things]) {
      const feet = t.kind === "drone" ? { ...t.pos, y: f.state.pos.y } : t.pos; // a drone hovers just within reach
      if (reaches(feet, movementConfig.radius)) this.awakening.damage(t, w.damage);
    }
  }

  /** The crosshair decides the point, then the shot goes there from the character, so nobody shoots through cover. */
  private shoot(f: Fighter, input: MoveInput, damage: number, range: number, seen: (o: Fighter) => Vec3): void {
    const pivot = { x: f.state.pos.x, y: f.state.pos.y + (f.state.crouched ? cameraRig.crouchPivot : cameraRig.standPivot), z: f.state.pos.z };
    const dir = viewDirection(input.yaw, input.pitch, { x: 0, y: 0, z: 0 });
    const eye = cameraPosition(this.map.boxes, pivot, input.yaw, dir);
    const skip = Math.max(0, (pivot.x - eye.x) * dir.x + (pivot.y - eye.y) * dir.y + (pivot.z - eye.z) * dir.z); // nothing behind the character counts
    const aim = this.trace(f, eye, dir, range + skip, skip, seen);
    const point = { x: eye.x + dir.x * aim.distance, y: eye.y + dir.y * aim.distance, z: eye.z + dir.z * aim.distance };
    const from = { x: pivot.x, y: pivot.y - 0.25, z: pivot.z };
    const d = { x: point.x - from.x, y: point.y - from.y, z: point.z - from.z };
    const len = Math.hypot(d.x, d.y, d.z) || 1;
    const ray = { x: d.x / len, y: d.y / len, z: d.z / len };
    const hit = this.trace(f, from, ray, Math.min(range, len + 0.6), 0, seen);
    this.events.push({ type: "shot", from, to: { x: from.x + ray.x * hit.distance, y: from.y + ray.y * hit.distance, z: from.z + ray.z * hit.distance } });
    if (hit.target === "boss") this.hurtBoss(damage, f);
    else if (hit.target && "owner" in hit.target) this.awakening.damage(hit.target, damage);
    else if (hit.target) this.hurtPlayer(hit.target, damage * cfg.playerDamageFactor, f);
  }

  private trace(f: Fighter, from: Vec3, dir: Vec3, range: number, min: number, seen: (o: Fighter) => Vec3): { distance: number; target: Target | null } {
    const end = { x: from.x + dir.x * range, y: from.y + dir.y * range, z: from.z + dir.z * range };
    let distance = range * sweepSphere(this.map.boxes, from, end, 0);
    let target: Target | null = null;
    for (const o of this.fighters.values()) {
      if (o === f || o.status !== "alive" || this.allied(f, o)) continue; // shots pass through allies
      const t = rayCylinder(from, dir, seen(o), movementConfig.radius, heightOf(o.state));
      if (t !== null && t >= min && t < distance) { distance = t; target = o; }
    }
    if (this.released && !f.awake) {
      const t = rayCylinder(from, dir, this.boss.pos, cfg.boss.radius, cfg.boss.height);
      if (t !== null && t >= min && t < distance) { distance = t; target = "boss"; }
    }
    const thing = f.awake ? null : this.awakening.hitBy(from, dir, min, distance);
    return thing ? { distance: thing.distance, target: thing.thing } : { distance, target };
  }

  // --- damage: the only places that change health for the worse --------------------------------------------------

  private armor(): number { return cfg.boss.armor * (1 - this.tasks.mainDone / this.tasks.mainTotal); }

  /** One side since the awakening. Nothing they do hurts the other. */
  private allied(a: Fighter | null | undefined, b: Fighter): boolean { return a != null && a.awake !== null && b.awake !== null; }

  private hurtBoss(amount: number, by: Fighter | undefined): void {
    if (by?.awake) return;
    const open = this.boss.action === "recover" || this.boss.action === "stunned";
    if (open) amount *= 1 + cfg.edges.bossData.bonus * this.tasks.share("bossData");
    const dealt = this.boss.hurt(amount * (by ? this.awakening.force(by) * this.duties.hunts(by, open) : 1) * this.duties.guarded(this.boss.pos, "awakened", null) * (1 - this.armor()), by?.slot ?? null);
    if (by) {
      by.score.damage += dealt;
      by.score.points += dealt / cfg.score.damagePerPoint;
    }
  }

  /** `by` is null for the boss. */
  private hurtPlayer(f: Fighter, amount: number, by: Fighter | null): void {
    if (f.status !== "alive" || this.intro || (by === null ? f.awake !== null : by !== f && this.allied(by, f))) return;
    if (by?.awake) amount *= this.duties.hunts(by, this.tick - f.revivedAt < ticks(cfg.duties.hunter.fresh) || this.awakening.weakened(f));
    // A guard covers their own side: the crew against the boss, awakened spies against the crew.
    if (by === null) amount *= this.duties.guarded(f.state.pos, "crew", f) * (1 - cfg.edges.security.block * this.tasks.share("security"));
    else if (f.awake) amount *= this.duties.guarded(f.state.pos, "awakened", f);
    amount = this.awakening.absorb(f, amount * (by ? this.awakening.force(by) : 1));
    if (amount <= 0) return;
    f.hp = Math.max(0, f.hp - amount);
    this.events.push({ type: "hurt", slot: f.slot });
    if (f.hp > 0) return;
    f.status = "downed";
    f.downedTicks = 0;
    f.reviving = f.repairing = f.inspecting = f.cctv = null;
    this.settle(f);
    this.dropAll(f);
    this.closeByServer(f.slot);
    this.events.push({ type: "downed", slot: f.slot });
  }

  // --- world ----------------------------------------------------------------------------------------------------

  private updateDowned(): void {
    for (const f of this.fighters.values()) {
      if (f.status !== "downed" || f.revivedAt === this.tick) continue;
      if (++f.downedTicks < ticks(this.duties.downedTime(f))) continue;
      f.status = "ghost";
      this.events.push({ type: "ghost", slot: f.slot });
    }
  }

  private updateProjectiles(): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i]!;
      stepProjectile(p, this.map.boxes);
      if (this.tick < p.explodeAt) continue;
      this.projectiles.splice(i, 1);
      this.events.push({ type: "explosion", item: p.item, pos: { ...p.pos } });
      const g = cfg.grenade;
      if (p.item === "smoke") {
        this.smokes.push({ pos: { ...p.pos, y: p.pos.y + 1.2 }, until: this.tick + ticks(g.smokeTime) });
        continue;
      }
      const owner = this.fighters.get(p.owner);
      if (this.released && !owner?.awake) this.boss.hear(p.pos, cfg.boss.noise.explosion);
      const at = { ...p.pos, y: p.pos.y + 0.2 };
      const near = this.released && !owner?.awake && flat(this.boss.pos, at) <= g.radius + cfg.boss.radius && this.clear(at, chest(this.boss.pos));
      if (p.item === "stun") {
        if (near) this.boss.stun();
        if (!owner?.awake) this.awakening.stun(at, g.radius);
        continue;
      }
      if (near) this.hurtBoss(g.damage, owner);
      if (!owner?.awake) for (const t of [...this.awakening.things]) if (flat(t.pos, at) <= g.radius && this.clear(at, chest(t.pos))) this.awakening.damage(t, g.damage);
      for (const f of this.fighters.values()) {
        const d = Math.hypot(f.state.pos.x - at.x, f.state.pos.y + 0.9 - at.y, f.state.pos.z - at.z);
        if (d <= g.radius && this.clear(at, chest(f.state.pos))) this.hurtPlayer(f, g.damage * cfg.playerDamageFactor * (1 - (d / g.radius) * 0.6), owner ?? f);
      }
    }
  }

  private updateBoss(): void {
    if (!this.released) {
      const by = this.containment.update();
      if (by) this.release(by);
      return;
    }
    if (this.introUntil !== null && !this.awakening.done) {
      this.boss.update(this.tick, []);
      if (this.intro) return;
      this.awakening.begin();
      this.boss.investigate(this.map.meetingPoint, 6); // out of its cell and towards the middle of the building
    }
    this.shock();
    // Awakened spies are its allies: it neither hunts nor hits them.
    const standing = [...this.fighters.values()].filter((f) => f.status === "alive" && !f.awake);
    const strike = this.boss.update(this.tick, standing.map((f) => ({ slot: f.slot, pos: f.state.pos, crouched: f.state.crouched })));
    if (this.boss.stageStarted) {
      this.boss.stageStarted = false;
      this.events.push({ type: "bossStage", stage: this.boss.stage });
    }
    if (!strike) return;
    this.events.push({ type: "bossAttack", attack: strike.attack, pos: strike.pos });
    const from = this.boss.eye();
    for (const f of standing) if (strike.hits(f.state.pos) && this.clear(from, chest(f.state.pos))) this.hurtPlayer(f, strike.damage, null);
  }

  /** The grid strikes the boss, as often as the crew has restored it, while there is power where it stands. */
  private shock(): void {
    const { every, stun, damage } = cfg.edges.power, share = this.tasks.share("power");
    if (share === 0 || this.tick < this.nextShock || this.boss.action === "roar" || !this.poweredAt(this.boss.pos)) return;
    if (this.nextShock === 0) { this.nextShock = this.tick + ticks(every / 2); return; } // not at once
    this.nextShock = this.tick + ticks(every);
    this.boss.stun(stun * share);
    this.boss.hurt(damage * share * this.boss.maxHp, null);
    this.events.push({ type: "shock", pos: { ...this.boss.pos } });
  }

  /** The second phase begins: the gates rise, and everyone watches for a moment. Happens once, because the cell opens once. */
  private release(by: "spies" | "test"): void {
    this.released = true;
    this.introUntil = this.tick + ticks(cfg.containment.cinematic);
    this.gates.setOpen(true);
    this.boss.heading = -Math.PI / 2; // towards the gates, where everyone watches from
    const { meetingPoint: m } = this.map;
    this.equip({ x: m.x, y: 0, z: m.z - 2 }); // before it roars, because nothing hurts it then
    this.boss.wake(this.tick, cfg.containment.cinematic);
    for (const f of this.fighters.values()) {
      if (by === "spies" && f.spy) f.score.points += cfg.score.breach;
      this.closeByServer(f.slot);
      f.reviving = f.repairing = f.inspecting = f.cctv = null;
    }
    this.events.push({ type: "bossReleased" });
    this.changed = true;
  }

  private updateSabotage(): void {
    for (let i = this.smokes.length - 1; i >= 0; i--) if (this.tick >= this.smokes[i]!.until) this.smokes.splice(i, 1);
    this.sabotage.update();
  }

  private updateMeeting(m: NonNullable<Match["meeting"]>, rtt: (slot: number) => number): void {
    // Inputs are still answered, but nobody can move and nothing else happens.
    for (const f of this.fighters.values()) if (f.status !== "ghost") { this.settle(f); this.simulate(f, rtt); }
    const members = [...this.fighters.values()].filter((f) => f.status !== "ghost");
    if (--m.left > 0 && members.some((f) => !m.votes.has(f.slot))) return;

    const count = new Map<number | null, number>();
    // Votes of or for someone who left meanwhile do not count.
    for (const [by, v] of m.votes) if (this.living(by) && (v === null || this.fighters.has(v))) count.set(v, (count.get(v) ?? 0) + 1);
    const votes = [...count].map(([slot, n]) => ({ slot, count: n })).sort((a, b) => b.count - a.count);
    const first = votes[0];
    const out = first && first.slot !== null && first.count > (votes[1]?.count ?? 0) ? this.fighters.get(first.slot)! : null;
    this.meeting = null;
    this.nextMeeting = this.tick + ticks(cfg.meeting.cooldown);
    if (out) {
      if (out.status === "alive") this.dropAll(out);
      out.status = "ghost";
      out.queue = [];
    }
    for (const f of this.fighters.values()) this.settle(f);
    this.events.push({ type: "meetingEnd", out: out?.slot ?? null, spy: cfg.meeting.tellSide ? out?.spy ?? false : null });
    this.changed = true;
    this.checkEnd();
  }

  private setPower(zone: string | null, on: boolean): void {
    if (zone === null) this.powerMain = on;
    else if (on) this.powerOff.delete(zone);
    else this.powerOff.add(zone);
    this.changed = true;
    this.events.push({ type: "power", zone, on });
  }

  private checkEnd(): void {
    if (this.fighters.size === 0) return;
    // The crew needs someone left to win: up, or down but still to be saved.
    if (this.boss.hp <= 0 && [...this.fighters.values()].some((f) => f.status !== "ghost" && !f.spy)) this.finish("crew", "boss_dead");
    else if (![...this.fighters.values()].some((f) => f.status === "alive" && !f.spy)) this.finish("boss", "all_down");
    // While the boss is still locked up, finishing the work is enough. Once it is out, only its death counts.
    else if (!this.released && this.tasks.mainDone >= this.tasks.mainTotal) this.finish("crew", "tasks");
  }

  private finish(winner: Side, reason: MatchResult["reason"]): void {
    for (const f of this.fighters.values()) this.closeByServer(f.slot);
    this.result = {
      winner, reason,
      players: [...this.fighters.values()].map((f) => ({
        slot: f.slot, name: f.name, score: Math.round(f.score.points), taskSteps: f.score.taskSteps, damage: Math.round(f.score.damage), revives: f.score.revives, spy: f.spy, profession: f.profession, duty: f.duty.id,
      })).sort((a, b) => b.score - a.score),
    };
  }

  // --- helpers --------------------------------------------------------------------------------------------------

  private closeByServer(slot: number): void {
    if (this.tasks.openTask(slot) === null) return;
    this.tasks.close(slot);
    this.notifyClosed(slot);
  }
  private notifyClosed: (slot: number) => void = () => {};
  onTaskClosed(fn: (slot: number) => void): void { this.notifyClosed = fn; }

  private living(slot: number): boolean { return this.watchable(slot); }

  private powered(station: number): boolean {
    return this.poweredAt(this.map.stations[station]!.pos);
  }
  private poweredAt(p: Vec3): boolean {
    return this.powerMain && !this.powerOff.has(zoneAt(this.map, p.x, p.z)?.id ?? "");
  }
  private usable(station: number): boolean { return !this.broken.has(station) && this.powered(station) && this.connected(station); }
  private connected(station: number): boolean { return this.skills.connected(station) && !this.sabotage.isOff(station); }
  /** Whether the network failed by a skill or by a cut is no secret: only a cut can be mended. */
  private network() { const s = this.skills.publicState(); return { ...s, offline: [...new Set([...s.offline, ...this.sabotage.stationsOff()])], severed: this.sabotage.severed }; }

  private smokeBetween(a: Vec3, b: Vec3): boolean {
    const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const l2 = d.x * d.x + d.y * d.y + d.z * d.z || 1;
    return this.smokes.some(({ pos: s }) => {
      const t = Math.min(1, Math.max(0, ((s.x - a.x) * d.x + (s.y - a.y) * d.y + (s.z - a.z) * d.z) / l2));
      return Math.hypot(a.x + d.x * t - s.x, a.y + d.y * t - s.y, a.z + d.z * t - s.z) < cfg.grenade.smokeRadius;
    });
  }

  /** Whether `f` may be told where `o` is. */
  private mayLocate(f: Fighter, o: Fighter, eyes: readonly Vec3[]): boolean {
    // Ghosts see everyone and spies know each other (GDD sections 6 and 11). Someone lying down is found by looking, or by their call.
    if (f.status === "ghost" || (f.spy && o.spy)) return true;
    return this.spotted(f.slot * 256 + o.slot, eyes, o.state.pos, o.state.vel, 1.1);
  }

  /** Places a player can look from: head, camera, and where the head is a moment later. */
  private eyes(f: Fighter): Vec3[] {
    const { pos, vel, crouched } = f.state;
    const head = { x: pos.x, y: pos.y + (crouched ? cameraRig.crouchPivot : cameraRig.standPivot), z: pos.z };
    const dir = viewDirection(f.lastInput.yaw, f.lastInput.pitch, { x: 0, y: 0, z: 0 });
    return [head, cameraPosition(this.map.boxes, head, f.lastInput.yaw, dir), { x: head.x + vel.x * 0.3, y: head.y, z: head.z + vel.z * 0.3 }];
  }

  /** True while any part is in sight and for a short time after. Errs on the side of showing, so nobody pops up late. */
  private spotted(key: number, eyes: readonly Vec3[], p: Vec3, vel: Vec3, height: number): boolean {
    const since = this.clock - (this.seenAt.get(key) ?? -1000);
    if (since < 4) return true;
    const free = (a: Vec3, b: Vec3) => sweepSphere(this.walls, a, b, 0) === 1;
    for (const e of eyes) {
      const d = flat(e, p) || 1;
      const sx = ((p.z - e.z) / d) * 0.6, sz = (-(p.x - e.x) / d) * 0.6;
      const y = p.y + height;
      if (free(e, { x: p.x, y, z: p.z }) || free(e, { x: p.x + sx, y, z: p.z + sz }) || free(e, { x: p.x - sx, y, z: p.z - sz })
        || free(e, { x: p.x + vel.x * 0.3, y, z: p.z + vel.z * 0.3 })) {
        this.seenAt.set(key, this.clock);
        return true;
      }
    }
    return since < ticks(cfg.visibleFor);
  }

  private watchable(slot: number): boolean {
    const f = this.fighters.get(slot);
    return f !== undefined && f.status !== "ghost";
  }

  private clear(a: Vec3, b: Vec3): boolean { return sweepSphere(this.map.boxes, a, b, 0) === 1; }

  private inArc(f: Fighter, p: Vec3, arc: number): boolean {
    const d = Math.atan2(p.x - f.state.pos.x, p.z - f.state.pos.z) - f.yaw;
    return flat(p, f.state.pos) < 0.5 || Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) <= arc / 2;
  }

  private nearStation(f: { state: { pos: Vec3 } }, id: number, reach: number): boolean {
    return this.near(f, this.map.stations[id]!.pos, reach);
  }

  /** Within reach of a device on the wall or a table, and nothing in between. */
  private near(f: { state: { pos: Vec3 } }, s: Vec3, reach: number): boolean {
    const p = f.state.pos;
    return flat(s, p) <= reach && Math.abs(s.y - 1.2 - p.y) < 1 && this.clear({ x: p.x, y: p.y + 1.2, z: p.z }, s);
  }

  private placeLoot(players: number): void {
    const spots = this.rng.shuffle(this.map.lootSpots);
    const put = (n: number, id: () => LootId) => { for (let i = 0; i < n && spots.length; i++) this.addLoot(id(), spots.pop()!); };
    put(cfg.loot.medkits(players), () => "medkit");
    put(cfg.loot.reviveKits(players), () => "reviveKit");
    put(cfg.loot.grenades(players), () => this.rng.pick(["frag", "stun", "smoke"] as const));
    put(cfg.loot.weapons(players), () => this.rng.pick(weaponIds));
  }

  private addLoot(loot: LootId, at: Vec3, ammo: number = isWeapon(loot) ? weapons[loot].ammo : 0): void {
    const id = this.nextLoot++;
    const y = findGround(this.map.boxes, at.x, at.z, 0.1, -1, at.y) ?? at.y; // not in mid-air
    this.loot.set(id, { id, loot, pos: { x: at.x, y, z: at.z }, ammo, decoy: isPart(loot) ? this.otherZone(at) : null });
    this.changed = true;
  }

  /** On the open floor of another room than the one it is for. Never in the cell, which nobody can enter at first. */
  private placePart(part: PartId, station: number): void {
    const s = this.map.stations[station]!.pos, home = zoneAt(this.map, s.x, s.z)?.id;
    // The room first, or large ones would get most of them.
    const rooms = floorByZone(this.source), room = this.partRng.pick([...rooms.keys()].filter((z) => z !== home)), lying = [...this.loot.values()];
    this.addLoot(part, this.partRng.pick(rooms.get(room)!.filter((n) => !lying.some((l) => flat(l.pos, n) < 1.5))));
  }

  private otherZone(at: Vec3): string {
    const here = zoneAt(this.map, at.x, at.z)?.id;
    return this.partRng.pick(this.map.zones.map((z) => z.id).filter((z) => z !== here && z !== "containment"));
  }

  /** Where a part may be found: every zone where one lies, and one that is wrong. In the order of the map, so that the order tells nothing. */
  private partZones(part: PartId): string[] {
    const lying = [...this.loot.values()].filter((l) => l.loot === part);
    const named = new Set<string | null | undefined>(lying.map((l) => zoneAt(this.map, l.pos.x, l.pos.z)?.id));
    if (lying[0]) named.add(lying[0].decoy);
    return this.map.zones.map((z) => z.id).filter((z) => named.has(z));
  }

  private returnParts(): void {
    const needed = new Map(this.tasks.partsNeeded().map((p) => [p.part, p.station]));
    for (const p of this.missing.keys()) if (!needed.has(p)) this.missing.delete(p);
    for (const [part, station] of needed) {
      if ([...this.loot.values()].some((l) => l.loot === part)) { this.missing.delete(part); continue; }
      const since = this.missing.get(part) ?? this.tick;
      this.missing.set(part, since);
      if (this.tick - since >= ticks(cfg.tasks.partReturns)) { this.missing.delete(part); this.placePart(part, station); }
    }
  }

  /** A point next to the player, away from the device, so two rewards do not lie on each other. */
  private beside(p: Vec3, from: Vec3): Vec3 {
    const d = flat(p, from) || 1;
    const to = { x: p.x + ((p.x - from.x) / d) * 0.8, y: p.y, z: p.z + ((p.z - from.z) / d) * 0.8 };
    return sweepSphere(this.map.boxes, { ...p, y: p.y + 0.4 }, { ...to, y: p.y + 0.4 }, 0.2) === 1 ? to : p;
  }

  private dropAll(f: Fighter): void {
    if (f.weapon) this.addLoot(f.weapon, f.state.pos, f.ammo);
    if (f.item) this.addLoot(f.item, this.beside(f.state.pos, { ...f.state.pos, x: f.state.pos.x - 1 }));
    if (f.part) this.addLoot(f.part, this.beside(f.state.pos, { ...f.state.pos, x: f.state.pos.x + 1 }));
    f.weapon = f.item = f.part = null;
    f.ammo = 0;
  }
}
