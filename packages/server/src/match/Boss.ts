import {
  Rng, TICK_DT, TICK_RATE, matchConfig,
  type BossAction, type BossAttack, type GameMap, type Vec3,
} from "@its/shared";
import { NavGrid, groundUnder } from "./NavGrid.ts";

const cfg = matchConfig.boss;
const { slam, charge, pulse } = cfg.attacks;
const ticks = (seconds: number) => Math.round(seconds * TICK_RATE);
const flat = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);

/** A standing player, as the boss may know them. */
export interface Prey { slot: number; pos: Vec3; crouched: boolean }

/** A blow landing in this tick. */
export interface Strike { attack: BossAttack; pos: Vec3; damage: number; hits(p: Vec3): boolean }

const THINK = 5;
const SWITCH_AFTER = ticks(3);

/**
 * The boss of the office map. It knows only what it sees, what it hears and rough hints from a spy:
 * patrol -> search (a noise, a hint, or the place where it lost someone) -> chase -> attack.
 */
export class Boss {
  readonly pos: Vec3;
  readonly maxHp: number;
  hp: number;
  /** Damage its shield still takes. */
  shield = 0;
  stage = 1;
  heading = Math.PI;
  speed = 0;
  action: BossAction = "idle";
  target: number | null = null;
  /** Set for one tick when a stage begins. */
  stageStarted = false;

  private tick = 0;
  private until = 0;
  private readyAt = 0;
  private stunImmuneUntil = 0;
  private readonly nextUse: Record<BossAttack, number> = { slam: 0, charge: 0, pulse: 0 };
  private targetSince = 0;
  private readonly threat = new Map<number, number>();
  private hit = new Set<number>();
  private outOfReach = 0;

  private goal: Vec3 | null = null;
  private route: Vec3[] = [];
  private routeGoal: Vec3 | null = null;
  private routeAt = 0;
  /** Places still to be looked at. */
  private toSearch: Vec3[] = [];
  private lastSeen: Vec3 | null = null;
  private heardAt = -1000;
  private waitUntil = 0;
  private searching = false;

  private readonly map: GameMap;
  private readonly nav: NavGrid;
  private readonly rng: Rng;
  private readonly clear: (a: Vec3, b: Vec3) => boolean;

  /** `hunted` is the number of players against it, `power` the choice of the host. `clear` tells whether nothing, smoke included, is between two points. */
  constructor(map: GameMap, hunted: number, rng: Rng, clear: (a: Vec3, b: Vec3) => boolean, power = 1) {
    this.map = map;
    this.nav = NavGrid.for(map);
    this.rng = rng;
    this.clear = clear;
    this.pos = { ...map.bossSpawn };
    this.maxHp = this.hp = Math.round((cfg.baseHp + cfg.hpPerPlayer * hunted) * power);
  }

  /** Returns the damage really done. A stage change stops the rest, so no stage can be skipped. */
  hurt(amount: number, by: number | null): number {
    if (this.action === "roar" || this.hp <= 0) return 0;
    const blocked = Math.min(this.shield, amount);
    this.shield -= blocked;
    amount -= blocked;
    const next = cfg.stages[this.stage];
    const floor = next ? next.below * this.maxHp : 0;
    const dealt = Math.min(amount, this.hp - floor);
    this.hp -= dealt;
    if (by !== null) this.threat.set(by, (this.threat.get(by) ?? 0) + dealt);
    if (next && this.hp <= floor) {
      this.stage++;
      this.stageStarted = true;
      this.begin("roar", cfg.roarTime);
    }
    return dealt;
  }

  stun(seconds: number = matchConfig.grenade.bossStun): void {
    if (this.tick < this.stunImmuneUntil || this.action === "roar") return;
    this.begin("stunned", seconds);
    this.stunImmuneUntil = this.until + ticks(matchConfig.grenade.bossStunImmunity);
  }

  /** Healing never leads back into an earlier stage. */
  heal(amount: number): void {
    if (this.hp > 0) this.hp = Math.min(cfg.stages[this.stage - 1]!.below * this.maxHp, this.hp + amount);
  }

  /** Breaks out of its cell: roars, and cannot be hurt meanwhile. */
  wake(tick: number, seconds: number): void {
    this.tick = tick;
    this.begin("roar", seconds);
  }

  hear(at: Vec3, radius: number): void {
    const d = flat(at, this.pos);
    if (d > radius || this.tick - this.heardAt < ticks(1)) return;
    this.heardAt = this.tick;
    this.investigate(at, d * 0.12); // the further away, the less exact
  }

  /** A place worth looking at. Ignored while it sees someone. */
  investigate(at: Vec3, error: number): void {
    if (this.target !== null) return;
    const a = this.rng.next() * Math.PI * 2, r = this.rng.next() * error;
    this.lookAround({ x: at.x + Math.sin(a) * r, y: at.y, z: at.z + Math.cos(a) * r });
  }

  sees(p: Prey): boolean {
    const d = flat(p.pos, this.pos);
    const chasing = this.target === p.slot;
    if (d > (p.crouched && !chasing ? cfg.sightCrouched : cfg.sight)) return false;
    if (d > cfg.feels && !chasing) {
      const turn = Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z) - this.heading;
      if (Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > cfg.sightAngle / 2) return false;
    }
    return this.clear(this.eye(), { x: p.pos.x, y: p.pos.y + (p.crouched ? 0.8 : 1.3), z: p.pos.z });
  }

  eye(): Vec3 { return { x: this.pos.x, y: this.pos.y + 2, z: this.pos.z }; }

  /** One tick. `prey` holds only standing players. */
  update(tick: number, prey: readonly Prey[]): Strike | null {
    this.tick = tick;
    this.speed = 0;
    const first = this.action === "idle";
    if (this.action === "charging") return this.runCharge(prey);
    if (tick < this.until) return null;
    switch (this.action) {
      case "slam": {
        const at = { x: this.pos.x + Math.sin(this.heading) * 1.2, y: this.pos.y, z: this.pos.z + Math.cos(this.heading) * 1.2 };
        return this.strike("slam", at, (p) => flat(p, at) <= slam.radius && Math.abs(p.y - at.y) < cfg.height);
      }
      case "pulse": {
        const at = { ...this.pos };
        return this.strike("pulse", at, (p) => flat(p, at) <= pulse.radius);
      }
      case "charge":
        this.begin("charging", charge.length / charge.speed);
        this.hit = new Set();
        return null;
    }
    if (first || tick % THINK === 0 || (this.target !== null && !prey.some((p) => p.slot === this.target))) this.think(prey);
    const seen = this.target === null ? undefined : prey.find((p) => p.slot === this.target);
    if (seen) this.fight(seen);
    else this.wander();
    return null;
  }

  private begin(action: BossAction, seconds: number): void {
    this.action = action;
    this.until = this.tick + ticks(seconds);
  }

  private strike(attack: BossAttack, pos: Vec3, hits: (p: Vec3) => boolean): Strike {
    const a = cfg.attacks[attack];
    this.finish(attack);
    return { attack, pos, damage: a.damage, hits };
  }

  private finish(attack: BossAttack): void {
    const a = cfg.attacks[attack];
    this.routeGoal = null; // a charge ends somewhere else
    this.nextUse[attack] = this.tick + ticks(a.cooldown);
    this.readyAt = this.tick + ticks(cfg.stages[this.stage - 1]!.cooldown);
    this.begin("recover", a.recover);
  }

  private runCharge(prey: readonly Prey[]): Strike | null {
    const step = charge.speed * TICK_DT;
    const to = { x: this.pos.x + Math.sin(this.heading) * step, y: this.pos.y, z: this.pos.z + Math.cos(this.heading) * step };
    const blocked = !this.nav.straight(this.pos, to);
    if (!blocked) { this.pos.x = to.x; this.pos.z = to.z; this.speed = charge.speed; }
    const caught = prey.filter((p) => !this.hit.has(p.slot) && flat(p.pos, this.pos) <= charge.radius && Math.abs(p.pos.y - this.pos.y) < cfg.height);
    if (blocked || this.tick >= this.until) this.finish("charge");
    if (caught.length === 0) return null;
    for (const p of caught) this.hit.add(p.slot); // once per run
    return { attack: "charge", pos: { ...this.pos }, damage: charge.damage, hits: (p) => caught.some((c) => c.pos === p) };
  }

  private think(prey: readonly Prey[]): void {
    for (const [slot, v] of this.threat) this.threat.set(slot, v * 0.99);
    const score = (p: Prey) => (this.threat.get(p.slot) ?? 0) / 60 + 2 * (1 - flat(p.pos, this.pos) / cfg.sight);
    const seen = prey.filter((p) => this.sees(p));
    const current = seen.find((p) => p.slot === this.target);
    let best = current;
    for (const p of seen) if (!best || score(p) > score(best)) best = p;
    if (current && best !== current && (this.tick - this.targetSince < SWITCH_AFTER || score(best!) < score(current) * 1.2)) best = current;
    if (!best) {
      // Lost: go where they were last, then look around there.
      if (this.target !== null && this.lastSeen) this.lookAround(this.lastSeen);
      this.target = null;
      return;
    }
    if (best.slot !== this.target) { this.target = best.slot; this.targetSince = this.tick; this.outOfReach = 0; }
    this.lastSeen = { ...best.pos };
  }

  private fight(p: Prey): void {
    this.action = "chase";
    const d = flat(p.pos, this.pos), dy = Math.abs(p.pos.y - this.pos.y);
    const face = () => { this.heading = Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z); };
    const near = d <= slam.range && dy < cfg.height - 0.4;
    if (this.tick >= this.readyAt) {
      const can = (a: BossAttack) => this.stage >= cfg.attacks[a].stage && this.tick >= this.nextUse[a];
      // The aim is fixed when the warning starts, so stepping aside always works.
      if (can("pulse") && d <= pulse.range) return this.begin("pulse", pulse.windup);
      if (near) { face(); return this.begin("slam", slam.windup); }
      if (can("charge") && d >= charge.minRange && d <= charge.range && dy < 0.5 && this.nav.straight(this.pos, p.pos)) { face(); return this.begin("charge", charge.windup); }
      // Someone stands where it cannot go: the wave reaches them in every stage.
      if (this.outOfReach > ticks(2) && d <= pulse.radius) { this.outOfReach = 0; return this.begin("pulse", pulse.windup); }
    }
    if (near) { face(); return; }
    this.outOfReach = this.walk(p.pos, cfg.stages[this.stage - 1]!.speed) ? this.outOfReach + 1 : 0;
  }

  private lookAround(at: Vec3): void {
    this.goal = at;
    this.toSearch = [];
    for (let i = 0; i < cfg.searchPoints; i++) { const p = this.nav.random(this.rng, at, 2, 9); if (p) this.toSearch.push(p); }
    this.searching = true;
    this.waitUntil = 0;
  }

  private wander(): void {
    this.action = this.searching ? "search" : "patrol";
    if (this.tick < this.waitUntil) { this.heading += 1.6 * TICK_DT; return; } // looks around
    if (!this.goal) {
      this.goal = this.toSearch.shift() ?? null;
      if (!this.goal) {
        this.searching = false;
        this.goal = this.nav.random(this.rng, this.pos, 6, 20);
      }
    }
    if (this.goal && this.walk(this.goal, this.action === "search" ? cfg.searchSpeed : cfg.patrolSpeed)) {
      this.goal = null;
      this.waitUntil = this.tick + ticks(0.8);
    }
  }

  /** Moves along the way to `goal`. True when it cannot get any closer. */
  private walk(goal: Vec3, speed: number): boolean {
    const moved = this.routeGoal ? flat(goal, this.routeGoal) + Math.abs(goal.y - this.routeGoal.y) : Infinity;
    if (moved > 3 || (moved > 0.7 && this.tick - this.routeAt >= ticks(0.4))) {
      this.route = this.nav.path(this.pos, goal);
      this.routeGoal = { ...goal };
      this.routeAt = this.tick;
    }
    let left = speed * TICK_DT;
    while (left > 1e-6 && this.route.length) {
      const to = this.route[0]!;
      const d = flat(to, this.pos);
      if (d > 1e-6) {
        const k = Math.min(1, left / d);
        this.heading = Math.atan2(to.x - this.pos.x, to.z - this.pos.z);
        this.pos.x += (to.x - this.pos.x) * k;
        this.pos.z += (to.z - this.pos.z) * k;
        this.pos.y = groundUnder(this.map.boxes, this.pos);
        this.speed = speed;
      }
      if (d <= left) this.route.shift();
      left -= d;
    }
    return this.route.length === 0;
  }
}
