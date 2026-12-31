import { expect, it } from "vitest";
import { findGround, inPicture, isFree, matchConfig, sweepSphere, movementConfig as cfg, gated, officeMap as map, validateMap, zoneAt } from "../src/index.ts";

it("office map is valid", () => expect(validateMap(map)).toEqual([]));

/** Zones reachable from spawn by walking on the ground or stairs, at the given height, on a 0.35 m grid. */
function reach(height: number, visit?: (x: number, y: number, z: number) => void, boxes = map.boxes) {
  const S = 0.35, seen = new Set<string>(), zones = new Set<string>();
  let maxY = 0;
  const first = map.spawns[0]!;
  const queue: [number, number, number][] = [[0, 0, 0]];
  while (queue.length) {
    const [i, j, y] = queue.pop()!;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const x = first.x + (i + di) * S, z = first.z + (j + dj) * S;
      const g = findGround(boxes, x, z, cfg.radius, y - 0.45, y + 0.45);
      if (g === null || !isFree(boxes, { x, y: g, z }, cfg.radius, height)) continue;
      const key = `${i + di},${j + dj},${g.toFixed(1)}`;
      if (seen.has(key)) continue;
      seen.add(key); visit?.(x, g, z); maxY = Math.max(maxY, g);
      const zone = zoneAt(map, x, z); if (zone) zones.add(zone.id);
      queue.push([i + di, j + dj, g]);
    }
  }
  return { zones, maxY, cells: seen.size };
}

it("every station can be used and every loot spot picked up while the boss is still locked in", () => {
  const shut = gated(map).map;
  const switches = new Set<number>(); let meeting = false;
  const monitors = new Set<number>();
  const stations = new Set<number>(), loot = new Set<number>();
  reach(cfg.standHeight, (x, y, z) => {
    const usable = (p: { x: number; y: number; z: number }) => Math.hypot(p.x - x, p.z - z) <= matchConfig.reachStation - 0.3 && Math.abs(p.y - y - 1.2) < 1 && sweepSphere(shut.boxes, { x, y: y + 1.2, z }, p, 0) === 1;
    for (const s of map.stations) if (usable(s.pos)) stations.add(s.id);
    for (const s of map.switches) if (usable(s.pos)) switches.add(s.id);
    for (const m of map.monitors) if (usable(m.pos)) monitors.add(m.id);
    meeting ||= usable(map.meetingPoint);
    map.lootSpots.forEach((p, i) => { if (Math.hypot(p.x - x, p.z - z) < matchConfig.reachItem - 0.4 && Math.abs(p.y - y) < 1.3) loot.add(i); });
  }, shut.boxes);
  expect(map.stations.filter((s) => !stations.has(s.id)).map((s) => s.name)).toEqual([]);
  expect(map.switches.filter((s) => !switches.has(s.id)).map((s) => s.name)).toEqual([]);
  expect(monitors.size).toBe(map.monitors.length);
  expect(meeting).toBe(true);
  expect(map.switches.map((s) => s.zone).filter(Boolean).sort()).toEqual(map.zones.map((z) => z.id).sort());
  // Spots at 1 m are on crates that need a jump, which this walk does not do.
  expect(map.lootSpots.filter((p, i) => p.y !== 1 && !loot.has(i))).toEqual([]);
});

it("the cell of the boss is shut on all sides until its gates open, but can be looked into", () => {
  const g = gated(map), cell = zoneAt(map, map.bossSpawn.x, map.bossSpawn.z)!.id;
  expect(cell).toBe("containment");
  expect([...reach(cfg.crouchHeight, undefined, g.map.boxes).zones].sort()).toEqual(map.zones.map((z) => z.id).filter((id) => id !== cell).sort());
  // Nothing passes: neither a shot nor a hand.
  const chest = { ...map.bossSpawn, y: 1.3 };
  for (const from of [{ x: 40, y: 1.3, z: 0 }, { x: 52.5, y: 1.6, z: 12 }, { x: 45, y: 1.3, z: -6 }]) expect(sweepSphere(g.map.boxes, from, chest, 0)).toBeLessThan(1);
  // Only gates and glass are in the way in the hall and at the window.
  const solid = map.boxes.filter((b) => b.surface !== "glass");
  for (const from of [{ x: 40, y: 1.3, z: 0 }, { x: 52.5, y: 1.6, z: 12 }]) expect(sweepSphere(solid, from, { ...chest, y: 2 }, 0)).toBe(1);
  g.setOpen(true);
  expect(g.open).toBe(true);
  expect(sweepSphere(g.map.boxes, { x: 40, y: 1.3, z: 0 }, chest, 0)).toBe(1);
  expect(map.boxes.some((b) => b.surface === "gate")).toBe(false); // the shared map itself never changes
});

it("every way into the east wing has another way out", () => {
  // Shutting any single opening must not cut off a zone, once the gates are open.
  const ways = [[30.15, -6, 2.5], [30.15, 0, 4.4], [30.15, 12.5, 2.5], [48, 17, 2.5], [48, 0, 4], [48, -6, 2.5]] as const;
  for (const [x, z, w] of ways) {
    const plug = { surface: "wall" as const, min: { x: x - 0.2, y: 0, z: z - w / 2 }, max: { x: x + 0.2, y: 4, z: z + w / 2 } };
    expect(reach(cfg.standHeight, undefined, [...map.boxes, plug]).zones.size, `${x},${z}`).toBe(map.zones.length);
  }
});

it("every zone and the mezzanine can be reached on foot, and vents add nothing essential", () => {
  const standing = reach(cfg.standHeight);
  expect([...standing.zones].sort()).toEqual(map.zones.map((z) => z.id).sort());
  expect(standing.maxY).toBeCloseTo(2.4);
  expect(reach(cfg.crouchHeight).cells).toBeGreaterThan(standing.cells);
});

it("every security camera shows a good part of its room, and together they see most of each zone", () => {
  const total = new Map<string, number>(), seen = new Map<string, number>(), each = map.cameras.map(() => 0);
  reach(cfg.standHeight, (x, y, z) => {
    const zone = zoneAt(map, x, z)!.id;
    total.set(zone, (total.get(zone) ?? 0) + 1);
    let any = false;
    for (const c of map.cameras) {
      const p = { x, y: y + 1.1, z };
      if (c.zone !== zone || !inPicture(c, matchConfig.cctv.fov, p) || sweepSphere(map.boxes, c.pos, p, 0) < 1) continue;
      any = true;
      each[c.id]!++;
    }
    if (any) seen.set(zone, (seen.get(zone) ?? 0) + 1);
  });
  // The racks of the server room are meant for hiding: it keeps the most blind spots.
  for (const [zone, n] of total) expect((seen.get(zone) ?? 0) / n, zone).toBeGreaterThan(zone === "server" ? 0.4 : 0.5);
  for (const c of map.cameras) expect(each[c.id], c.name).toBeGreaterThan(c.name === "Tầng lửng" ? 250 : 400);
});
