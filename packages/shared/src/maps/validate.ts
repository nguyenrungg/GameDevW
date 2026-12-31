import { MAX_PLAYERS, matchConfig, movementConfig as cfg } from "../config.ts";
import { findGround, isFree } from "../sim/collision.ts";
import type { GameMap, Zone } from "../types.ts";

export function zoneAt(map: GameMap, x: number, z: number): Zone | undefined {
  return map.zones.find((a) => x >= a.minX && x < a.maxX && z >= a.minZ && z < a.maxZ);
}

/** Problems that would break a match. Empty means the map is usable. */
export function validateMap(map: GameMap): string[] {
  const out: string[] = [];
  [...map.boxes, ...map.gates].forEach((b, i) => {
    const n = [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z];
    if (!n.every(Number.isFinite)) out.push(`box ${i}: not finite`);
    if (b.min.x >= b.max.x || b.min.y >= b.max.y || b.min.z >= b.max.z) out.push(`box ${i}: empty or inverted`);
  });
  if (map.spawns.length < MAX_PLAYERS) out.push(`only ${map.spawns.length} spawns for ${MAX_PLAYERS} players`);
  map.spawns.forEach((p, i) => {
    if (!isFree(map.boxes, p, cfg.radius, cfg.standHeight)) out.push(`spawn ${i}: blocked`);
    if (findGround(map.boxes, p.x, p.z, cfg.radius, p.y - 0.01, p.y + 0.01) === null) out.push(`spawn ${i}: no ground`);
    map.spawns.forEach((q, j) => {
      if (j > i && Math.hypot(p.x - q.x, p.z - q.z) < cfg.radius * 2) out.push(`spawns ${i} and ${j} overlap`);
    });
  });
  map.lootSpots.forEach((p, i) => {
    if (!isFree(map.boxes, p, cfg.radius, cfg.standHeight)) out.push(`loot spot ${i}: blocked`);
    if (findGround(map.boxes, p.x, p.z, cfg.radius, p.y - 0.01, p.y + 0.01) === null) out.push(`loot spot ${i}: no ground`);
  });
  map.stations.forEach((s, i) => {
    if (s.id !== i) out.push(`station ${i}: id must equal its position in the list`);
    if (map.boxes.some((b) => s.pos.x > b.min.x && s.pos.x < b.max.x && s.pos.y > b.min.y && s.pos.y < b.max.y && s.pos.z > b.min.z && s.pos.z < b.max.z)) out.push(`station ${i}: inside a box`);
  });
  map.switches.forEach((s, i) => {
    if (s.id !== i) out.push(`switch ${i}: id must equal its position in the list`);
    if (s.zone !== null && !map.zones.some((z) => z.id === s.zone)) out.push(`switch ${i}: unknown zone`);
  });
  const inside = (p: { x: number; y: number; z: number }) => map.boxes.some((b) => p.x > b.min.x && p.x < b.max.x && p.y > b.min.y && p.y < b.max.y && p.z > b.min.z && p.z < b.max.z);
  map.cameras.forEach((c, i) => {
    if (c.id !== i) out.push(`camera ${i}: id must equal its position in the list`);
    if (zoneAt(map, c.pos.x, c.pos.z)?.id !== c.zone) out.push(`camera ${i}: not in its zone`);
    if (inside(c.pos)) out.push(`camera ${i}: inside a box`);
  });
  map.monitors.forEach((m, i) => {
    if (m.id !== i) out.push(`monitor ${i}: id must equal its position in the list`);
    if (inside(m.pos)) out.push(`monitor ${i}: inside a box`);
  });
  if (!isFree(map.boxes, map.bossSpawn, matchConfig.boss.radius, matchConfig.boss.height)) out.push("boss spawn: blocked");
  const { power, mains, security } = map.containment;
  if ([...power, ...mains, ...security, ...map.network].some((s) => !map.stations[s])) out.push("containment or network: unknown station");
  if (mains.some((s) => !power.includes(s))) out.push("containment: mains must belong to the power layer");
  // The boss waits behind the gates; nobody may start behind them with it.
  const cell = zoneAt(map, map.bossSpawn.x, map.bossSpawn.z);
  if (map.gates.length && [...map.spawns, ...map.lootSpots, ...map.stations.map((s) => s.pos), ...map.switches.map((s) => s.pos)].some((p) => zoneAt(map, p.x, p.z) === cell)) out.push("something needed is locked in with the boss");
  if (new Set(map.zones.map((z) => z.id)).size !== map.zones.length) out.push("duplicate zone id");
  return out;
}
