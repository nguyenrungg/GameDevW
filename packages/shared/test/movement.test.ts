import { describe, expect, it } from "vitest";
import {
  Button, TICK_DT, createMoveState, heightOf, isFree, movementConfig as cfg, officeMap, stepMovement, sweepSphere,
  type Box, type GameMap, type MoveInput, type MoveState,
} from "../src/index.ts";

const b = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box =>
  ({ surface: "wall", min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y1, z: z1 } });
const FLOOR = b(-100, -1, -100, 100, 0, 100);
const mapOf = (...boxes: Box[]): GameMap =>
  ({ id: "t", name: "t", boxes: [FLOOR, ...boxes], zones: [], spawns: [{ x: 0, y: 0, z: 0 }], stations: [], switches: [], cameras: [], monitors: [], gates: [], meetingPoint: { x: 0, y: 0, z: 0 }, lootSpots: [], containment: { power: [], mains: [], security: [] }, network: [], bossSpawn: { x: 50, y: 0, z: 50 }, killY: -10 });

const input = (p: Partial<MoveInput> = {}): MoveInput => ({ seq: 0, moveX: 0, moveZ: 0, yaw: 0, pitch: 0, buttons: 0, ...p });
function run(s: MoveState, map: GameMap, seconds: number, p: Partial<MoveInput>, each?: (s: MoveState) => void) {
  for (let i = 0; i < Math.round(seconds / TICK_DT); i++) { s = stepMovement(s, input(p), map, TICK_DT); each?.(s); }
  return s;
}
const start = (x = 0, y = 0, z = 0) => createMoveState({ x, y, z });
const speed = (s: MoveState) => Math.hypot(s.vel.x, s.vel.z);

describe("walking", () => {
  it("goes forward along yaw and strafes to the player's right", () => {
    expect(run(start(), mapOf(), 1, { moveZ: 1 }).pos.z).toBeGreaterThan(3.5);
    expect(run(start(), mapOf(), 1, { moveX: 1 }).pos.x).toBeLessThan(-3.5);
    expect(run(start(), mapOf(), 1, { moveZ: 1, yaw: Math.PI / 2 }).pos.x).toBeGreaterThan(3.5);
  });
  it("has the same speed on diagonals and ignores oversized or broken input", () => {
    for (const p of [{ moveZ: 1 }, { moveZ: 1, moveX: 1 }, { moveZ: 1000 }])
      expect(speed(run(start(), mapOf(), 1, p))).toBeCloseTo(cfg.walkSpeed, 3);
    const s = run(start(), mapOf(), 1, { moveX: NaN, moveZ: Infinity, yaw: NaN });
    expect(s.pos).toEqual({ x: 0, y: 0, z: 0 });
  });
  it("does not change the previous state and is repeatable", () => {
    const s0 = start(); const copy = JSON.parse(JSON.stringify(s0));
    const a = stepMovement(s0, input({ moveZ: 1 }), officeMap, TICK_DT);
    expect(s0).toEqual(copy);
    expect(stepMovement(s0, input({ moveZ: 1 }), officeMap, TICK_DT)).toEqual(a);
  });
});

describe("collision", () => {
  it("stops at a wall and slides along it", () => {
    const s = run(start(), mapOf(b(-5, 0, 3, 5, 3, 3.2)), 1, { moveZ: 1, buttons: Button.Sprint });
    expect(s.pos.z).toBeCloseTo(3 - cfg.radius, 2);
    expect(speed(s)).toBeLessThan(0.1);
    const slide = run(start(), mapOf(b(-50, 0, 3, 50, 3, 3.2)), 2, { moveZ: 1, moveX: 1 });
    expect(slide.pos.x).toBeLessThan(-4);
  });
  it("climbs and descends stairs but not a tall ledge", () => {
    const stairs = Array.from({ length: 10 }, (_, i) => b(-2, 0, 1 + i * 0.35, 2, (i + 1) * 0.2, i === 9 ? 12 : 1.35 + i * 0.35));
    const up = run(start(), mapOf(...stairs), 2, { moveZ: 1 });
    expect(up.pos.y).toBeCloseTo(2, 5);
    let left = 0;
    const down = run(up, mapOf(...stairs), 2, { moveZ: -1 }, (s) => { if (!s.grounded) left++; });
    expect(down.pos.y).toBe(0);
    expect(left).toBe(0);
    expect(run(start(), mapOf(b(-2, 0, 1, 2, 0.5, 12)), 2, { moveZ: 1 }).pos.y).toBe(0);
  });
  it("sweeps a sphere to the first box", () => {
    expect(sweepSphere([b(-1, -1, 5, 1, 1, 6)], { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 10 }, 0.2)).toBeCloseTo(0.48);
    expect(sweepSphere([b(3, -1, 5, 4, 1, 6)], { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 10 }, 0.2)).toBe(1);
  });
});

describe("jump", () => {
  const apex = (s: MoveState, map: GameMap, p: Partial<MoveInput>) => { let m = 0; run(s, map, 1, p, (x) => { m = Math.max(m, x.pos.y); }); return m; };
  it("clears a 1 m crate and holding the key jumps once", () => {
    expect(apex(start(), mapOf(), { buttons: Button.Jump })).toBeGreaterThan(1);
    let jumps = 0, was = true;
    const s = run(start(), mapOf(), 3, { buttons: Button.Jump }, (x) => { if (was && !x.grounded) jumps++; was = x.grounded; });
    expect(jumps).toBe(1);
    expect(s.grounded).toBe(true);
  });
  it("stops at a ceiling", () => {
    expect(apex(start(), mapOf(b(-5, 2.2, -5, 5, 2.4, 5)), { buttons: Button.Jump })).toBeCloseTo(0.4, 3);
  });
  it("still works just after leaving a ledge, not later", () => {
    const map = mapOf(b(-2, 0, -2, 2, 2, 1));
    const off = (extra: number) => {
      let s = start(0, 2, 0);
      while (s.grounded) s = stepMovement(s, input({ moveZ: 1 }), map, TICK_DT);
      for (let i = 0; i < extra; i++) s = stepMovement(s, input({ moveZ: 1 }), map, TICK_DT);
      return stepMovement(s, input({ moveZ: 1, buttons: Button.Jump }), map, TICK_DT).vel.y;
    };
    expect(off(0)).toBeGreaterThan(0);
    expect(off(6)).toBeLessThan(0);
  });
});

describe("crouch and sprint", () => {
  it("fits under a vent only when crouched and cannot stand up inside", () => {
    const map = mapOf(b(-5, 1.35, 2, 5, 3, 6));
    expect(run(start(), map, 2, { moveZ: 1 }).pos.z).toBeLessThan(2);
    const inside = run(start(), map, 2, { moveZ: 1, buttons: Button.Crouch });
    expect(inside.pos.z).toBeGreaterThan(3);
    const held = run(inside, map, 0.2, {});
    expect(held.crouched).toBe(true);
    expect(heightOf(run(held, map, 4, { moveZ: 1 }))).toBe(cfg.standHeight);
  });
  it("drains stamina, locks when empty and recovers", () => {
    const p = { moveZ: 1, buttons: Button.Sprint };
    expect(speed(run(start(), mapOf(), 1, p))).toBeCloseTo(cfg.sprintSpeed, 3);
    const tired = run(start(), mapOf(), cfg.sprintDuration + 0.2, p);
    expect(tired.exhausted).toBe(true);
    expect(tired.sprinting).toBe(false);
    const rested = run(tired, mapOf(), cfg.staminaDelay + cfg.staminaRecovery + 0.2, {});
    expect(rested.stamina).toBe(1);
    expect(rested.exhausted).toBe(false);
  });
});

it("random play on the office map never ends inside a wall or outside the map", () => {
  let seed = 7;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  for (const spawn of officeMap.spawns) {
    let s = createMoveState(spawn);
    let p: Partial<MoveInput> = {};
    for (let i = 0; i < 3000; i++) {
      if (i % 20 === 0) p = { moveX: Math.round(rnd() * 2 - 1), moveZ: 1, yaw: rnd() * 6.3, buttons: Math.floor(rnd() * 8) };
      s = stepMovement(s, input(p), officeMap, TICK_DT);
      if (!isFree(officeMap.boxes, s.pos, cfg.radius - 0.002, heightOf(s)) || Math.abs(s.pos.x) > 30 || Math.abs(s.pos.z) > 22 || s.pos.y < 0)
        throw new Error(`bad position at step ${i}: ${JSON.stringify(s)}`);
    }
  }
});
