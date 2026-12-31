import { beforeEach, describe, expect, it } from "vitest";
import { Rng, TICK_RATE, findGround, isFree, matchConfig, movementConfig, officeMap as map, sweepSphere, zoneAt, type Vec3 } from "@its/shared";
import { Boss, type Prey, type Strike } from "../src/match/Boss.ts";
import { NavGrid } from "../src/match/NavGrid.ts";

const cfg = matchConfig.boss;
const flat = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);
const clear = (a: Vec3, b: Vec3) => sweepSphere(map.boxes, a, b, 0) === 1;
let boss: Boss, tick: number, strikes: (Strike & { tick: number })[], actions: string[];
const at = (x: number, z: number, y = 0, crouched = false, slot = 0): Prey => ({ slot, pos: { x, y, z }, crouched });
function run(seconds: number, prey: Prey[], each?: () => void) {
  for (let i = 0; i < seconds * TICK_RATE; i++) {
    const s = boss.update(++tick, prey);
    if (s) strikes.push({ ...s, tick });
    if (actions.at(-1) !== boss.action) actions.push(boss.action);
    each?.();
  }
}
/** Between the racks of the server room, where most of these scenes play. */
const HOME = { x: 20.25, y: 0, z: 12.5 };
beforeEach(() => { boss = new Boss(map, 5, new Rng(3), clear); Object.assign(boss.pos, HOME); tick = 0; strikes = []; actions = []; });

describe("paths", () => {
  const nav = NavGrid.for(map);
  it("cover every zone and the mezzanine", () => {
    const zones = new Set(nav.nodes.map((n) => zoneAt(map, n.x, n.z)?.id));
    for (const z of map.zones) expect(zones).toContain(z.id);
    expect(nav.nodes.some((n) => n.y > 2.3)).toBe(true);
    expect(nav.nodes.some((n) => n.y < 0.1 && n.x > 22 && n.z < -18)).toBe(true); // under it
  });
  it("lead between all zones without passing through anything", () => {
    const ends = [...map.stations.map((s) => s.pos), ...map.spawns.slice(0, 3)];
    for (const a of ends.slice(0, 8)) for (const b of ends) {
      let p = nav.nodes[nav.nearest(a)]!;
      const goal = nav.nodes[nav.nearest(b)]!;
      const path = nav.path(p, b);
      expect(path.at(-1) ?? p).toEqual(goal);
      for (const q of path) {
        const n = Math.ceil(flat(p, q) / 0.2);
        for (let i = 1; i <= n; i++) {
          const x = p.x + ((q.x - p.x) * i) / n, z = p.z + ((q.z - p.z) * i) / n;
          const y = findGround(map.boxes, x, z, 0.05, Math.min(p.y, q.y) - 0.3, Math.max(p.y, q.y) + 0.3)!;
          expect(isFree(map.boxes, { x, y: y + 0.72, z }, 0.7, 1.35), `${x},${y},${z}`).toBe(true);
        }
        p = q;
      }
    }
  });
  it("leave no place where a player is safe from every attack", () => {
    const safe: string[] = [];
    for (let x = -29.5; x < 62; x += 1) for (let z = -21.5; z < 22; z += 1) for (const top of [0.1, 1, 2, 2.4]) {
      if (!zoneAt(map, x, z)) continue;
      const y = findGround(map.boxes, x, z, movementConfig.radius, top === 0.1 ? -0.1 : top - 0.05, top + 0.05);
      if (y === null || !isFree(map.boxes, { x, y, z }, movementConfig.radius, movementConfig.standHeight)) continue;
      const n = nav.nodes[nav.nearest({ x, y, z })]!;
      if (flat(n, { x, y, z }) > cfg.attacks.pulse.radius || !nav.nodes.some((q) => flat(q, { x, y, z }) < 6.5 && clear({ ...q, y: q.y + 2 }, { x, y: y + 1.1, z }))) safe.push(`${x},${y},${z}`);
    }
    expect(safe).toEqual([]);
  });
});

describe("senses", () => {
  it("sees in front, not behind, not through walls, and crouched players only from nearer", () => {
    boss.pos.x = 0; boss.pos.z = 0; boss.heading = Math.PI / 2;
    expect(boss.sees(at(15, 0))).toBe(true);
    expect(boss.sees(at(15, 0, 0, true))).toBe(false);
    expect(boss.sees(at(-15, 0))).toBe(false);
    expect(boss.sees(at(-3, 0))).toBe(true); // close enough to feel
    boss.heading = 0;
    expect(boss.sees(at(4.5, 5))).toBe(false); // meeting room, behind the wall
  });
  it("walks to a noise, looks around, then goes back to patrolling", () => {
    run(0.1, []);
    boss.hear({ x: 14, y: 0, z: 1 }, 5); // too quiet from there
    expect(boss.action).toBe("patrol");
    boss.hear({ x: 14, y: 0, z: 1 }, 20);
    run(0.1, []);
    expect(boss.action).toBe("search");
    let nearest = 99;
    run(12, [], () => { nearest = Math.min(nearest, flat(boss.pos, { x: 14, y: 0, z: 1 })); });
    expect(nearest).toBeLessThan(2.5);
    run(25, []);
    expect(actions.at(-1)).toBe("patrol");
  });
  it("searches where it lost someone", () => {
    run(1, [at(20.25, 6)]);
    expect(boss.target).toBe(0);
    run(1.5, [at(-20, -10)]);
    expect(boss.target).toBeNull();
    expect(actions).toContain("search");
  });
});

describe("its cell", () => {
  it("can be left through each gate, and it walks out when it is called", () => {
    Object.assign(boss.pos, map.bossSpawn);
    boss.investigate(map.meetingPoint, 0);
    const zones = new Set<string>();
    run(22, [], () => zones.add(zoneAt(map, boss.pos.x, boss.pos.z)!.id));
    expect(zones).toContain("containment");
    expect(zones).toContain("meeting");
    const nav = NavGrid.for(map);
    for (const g of map.gates) {
      const at = { x: (g.min.x + g.max.x) / 2, y: 0, z: (g.min.z + g.max.z) / 2 };
      expect(flat(nav.nodes[nav.nearest(at)]!, at)).toBeLessThan(0.6);
    }
  });
});

describe("fight", () => {
  it("follows upstairs", () => {
    boss.pos.x = 12; boss.pos.z = -14; boss.heading = Math.PI;
    boss.investigate({ x: 25, y: 2.4, z: -18 }, 0);
    let high = 0;
    run(12, [], () => { high = Math.max(high, boss.pos.y); });
    expect(high).toBeCloseTo(2.4);
  });
  it("shows every blow long enough and hits only where it aimed", () => {
    const p = at(20.25, 10.5);
    run(0.05, [p]);
    expect(boss.action).toBe("slam");
    const from = tick;
    run(1, [p]);
    expect(strikes[0]!.attack).toBe("slam");
    expect(strikes[0]!.tick - from).toBeGreaterThan(0.6 * TICK_RATE);
    expect(strikes[0]!.hits(p.pos)).toBe(true);
    expect(strikes[0]!.hits({ x: 20.25, y: 0, z: 14.5 })).toBe(false);
  });
  it("reaches someone on a high crate with the wave", () => {
    boss.pos.x = -6; boss.pos.z = -6; boss.heading = Math.PI;
    run(8, [at(5, -14.5, 2)]);
    run(8, [at(5, -14.5, 2)]);
    expect(strikes.length).toBeGreaterThan(0);
  });
  it("starts each stage once, whatever the damage, and cannot be hurt meanwhile", () => {
    run(0.1, []);
    expect(boss.hurt(1e6, 0)).toBeCloseTo(boss.maxHp * 0.4);
    expect([boss.stage, boss.action, boss.stageStarted]).toEqual([2, "roar", true]);
    expect(boss.hurt(100, 0)).toBe(0);
    run(cfg.roarTime + 0.1, []);
    boss.hurt(1e6, 0); expect(boss.stage).toBe(3);
    run(cfg.roarTime + 0.1, []);
    boss.hurt(1e6, 0); expect(boss.hp).toBe(0);
  });
  it("charges from stage 2 along a fixed line and stops at walls", () => {
    boss.pos.x = 15; boss.pos.z = 0.2; boss.heading = -Math.PI / 2; boss.stage = 2;
    const p = at(8, 0.2);
    run(1.3, [p], () => { if (boss.action === "charge") p.pos = { x: 8, y: 0, z: -1.8 }; });
    run(1, [p]);
    expect(actions).toContain("charging");
    expect(strikes.filter((s) => s.attack === "charge")).toEqual([]); // stepped aside
    expect(boss.pos.z).toBeCloseTo(0.2, 0);
  });
  it("turns to who hurts it, but not back and forth", () => {
    boss.pos.x = 0; boss.pos.z = 0; boss.heading = Math.PI / 2;
    const a = at(8, -1, 0, false, 0), b = at(12, 1, 0, false, 1);
    run(0.4, [a, b]); expect(boss.target).toBe(0);
    boss.hurt(300, 1); run(1, [a, b]); expect(boss.target).toBe(0);
    let changes = 0, last = boss.target;
    run(6, [a, b], () => { if (boss.target !== last) { changes++; last = boss.target; } });
    expect(changes).toBe(1);
  });
  it("never gets stuck or leaves the walkable area in ten minutes with 15 moving players", () => {
    const nav = NavGrid.for(map), rng = new Rng(9);
    const prey = map.spawns.map((p, slot) => at(p.x, p.z, 0, false, slot));
    let still = 0, longest = 0;
    boss.stage = 3;
    for (let s = 0; s < 600; s++) {
      if (s % 4 === 0) for (const p of prey) p.pos = { ...(nav.random(rng, p.pos, 1, 12) ?? p.pos) };
      const before = { ...boss.pos }, blows = strikes.length;
      run(1, prey);
      still = flat(before, boss.pos) < 0.05 && strikes.length === blows ? still + 1 : 0;
      longest = Math.max(longest, still);
      expect(flat(nav.nodes[nav.nearest(boss.pos)]!, boss.pos)).toBeLessThan(0.6);
    }
    expect(longest).toBeLessThan(6);
    expect(new Set(strikes.map((s) => s.attack))).toEqual(new Set(["slam", "charge", "pulse"]));
  });
});
