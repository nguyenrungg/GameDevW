import { expect, it } from "vitest";
import { Rng, officeMap, rayCylinder, stepProjectile, type Projectile } from "../src/index.ts";

it("a ray meets an upright cylinder from the side and from above, or misses", () => {
  const o = { x: 0, y: 1, z: 0 }, feet = { x: 0, y: 0, z: 5 };
  expect(rayCylinder(o, { x: 0, y: 0, z: 1 }, feet, 0.4, 1.8)).toBeCloseTo(4.6);
  expect(rayCylinder(o, { x: 0, y: 0, z: -1 }, feet, 0.4, 1.8)).toBeNull();
  expect(rayCylinder({ x: 0, y: 5, z: 5 }, { x: 0, y: -1, z: 0 }, feet, 0.4, 1.8)).toBeCloseTo(3.2);
  expect(rayCylinder({ x: 0, y: 2.5, z: 0 }, { x: 0, y: 0, z: 1 }, feet, 0.4, 1.8)).toBeNull();
});

it("thrown items never leave the map or end inside a box", () => {
  const rng = new Rng(3);
  for (let i = 0; i < 200; i++) {
    const s = rng.pick(officeMap.lootSpots), a = rng.next() * 6.3;
    const p: Projectile = { pos: { x: s.x, y: s.y + 1.4, z: s.z }, vel: { x: Math.sin(a) * 11, y: rng.next() * 8 - 2, z: Math.cos(a) * 11 } };
    for (let t = 0; t < 60; t++) stepProjectile(p, officeMap.boxes);
    expect(p.pos.y).toBeGreaterThan(0);
    expect(p.pos.x).toBeGreaterThan(-30);
    expect(p.pos.x).toBeLessThan(62);
    for (const b of officeMap.boxes) expect(p.pos.x > b.min.x && p.pos.x < b.max.x && p.pos.y > b.min.y && p.pos.y < b.max.y && p.pos.z > b.min.z && p.pos.z < b.max.z).toBe(false);
  }
});
