import { expect, it } from "vitest";
import { HUB, MAX_PLAYERS, cameraRig, findGround, hub, isFree, lobbyConfig, movementConfig as cfg, officeMap } from "../src/index.ts";

const free = (x: number, z: number) => isFree(hub.boxes, { x, y: 0, z }, cfg.radius, cfg.standHeight);
/** Everywhere one can walk to from the first place, in steps of a quarter metre. */
const reached = (() => {
  const key = (i: number, k: number) => `${i},${k}`, from = hub.spawns[0]!, seen = new Set([key(0, 0)]), next: [number, number][] = [[0, 0]];
  for (let at = next.pop(); at; at = next.pop()) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const i = at[0] + a, k = at[1] + b;
    if (!seen.has(key(i, k)) && free(from.x + i / 4, from.z + k / 4)) { seen.add(key(i, k)); next.push([i, k]); }
  }
  return [...seen].map((s) => { const [i, k] = s.split(",").map(Number); return { x: from.x + i! / 4, z: from.z + k! / 4 }; });
})();

it("has a free place on the ground for everyone, apart from each other", () => {
  expect(hub.spawns).toHaveLength(MAX_PLAYERS);
  hub.spawns.forEach((p, i) => {
    expect(free(p.x, p.z), `spawn ${i}`).toBe(true);
    expect(findGround(hub.boxes, p.x, p.z, cfg.radius, -0.01, 0.01)).toBe(0);
    for (const q of hub.spawns.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(1.5);
  });
});
it("is closed, and every station can be walked up to", () => {
  for (const p of reached) { expect(Math.abs(p.x - HUB.x)).toBeLessThan(HUB.halfX); expect(Math.abs(p.z - HUB.z)).toBeLessThan(HUB.halfZ); }
  for (const s of hub.stations) expect(reached.some((p) => Math.hypot(p.x - s.pos.x, p.z - s.pos.z) < lobbyConfig.reach - 1), s.id).toBe(true);
});
it("leaves a way all around the capsule", () => {
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, x = HUB.x + Math.sin(a) * 5, z = HUB.z + Math.cos(a) * 5;
    expect(reached.some((p) => Math.hypot(p.x - x, p.z - z) < 0.3), `${i}`).toBe(true);
  }
});
it("stands apart from the map, and its rings hang above every head", () => {
  for (const b of officeMap.boxes) expect(b.min.x - (HUB.x + HUB.halfX)).toBeGreaterThan(100);
  for (const b of hub.overhead) expect(b.min.y).toBeGreaterThan(cfg.jumpSpeed ** 2 / (2 * cfg.gravity) + cfg.standHeight + 1 + cameraRig.probe);
});
