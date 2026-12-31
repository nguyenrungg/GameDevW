import type { Box, GameMap, Vec3 } from "../types.ts";

/** A map whose gates can be opened. Everything that holds `map` sees the change at once. */
export interface GatedMap {
  readonly map: GameMap;
  readonly open: boolean;
  setOpen(open: boolean): void;
}

/** Next to a gate, on the outside or inside. */
export const atGate = (map: GameMap, p: Vec3, reach: number): boolean =>
  map.gates.some((g) => p.y < g.max.y && Math.hypot(Math.max(g.min.x - p.x, 0, p.x - g.max.x), Math.max(g.min.z - p.z, 0, p.z - g.max.z)) <= reach);

/** Server and client each keep one per match, so both let players through from the moment the boss is released. */
export function gated(source: GameMap): GatedMap {
  const shut: readonly Box[] = [...source.boxes, ...source.gates];
  const map: Omit<GameMap, "boxes"> & { boxes: readonly Box[] } = { ...source, boxes: shut };
  return {
    map,
    get open() { return map.boxes === source.boxes; },
    setOpen(open) { map.boxes = open ? source.boxes : shut; },
  };
}
