import type { Box } from "@its/shared";

/** An opening between two zones. */
export interface Portal { between: readonly [string, string]; box: Box }
/** Part of the screen, in clip space: -1 to 1 on both axes. */
type Rect = readonly [x0: number, y0: number, x1: number, y1: number];
const SCREEN: Rect = [-1, -1, 1, 1];
/** Slits narrower than this show nothing worth drawing a room for: 5 pixels on a screen of 1280. */
const SLIT = 0.008;

/**
 * Zones that can be seen from `start`: a zone counts when a chain of openings leads to it and each one is seen through the one before.
 * `m` is the view-projection matrix (row vectors, as Babylon.js stores it). Errs on the side of showing too much.
 */
export function visibleZones(start: string, portals: readonly Portal[], m: ArrayLike<number>): Set<string> {
  const seen = new Set([start]);
  const visit = (zone: string, through: Rect, path: readonly string[]) => {
    for (const { between: [a, b], box } of portals) {
      const next = a === zone ? b : b === zone ? a : null;
      if (next === null || path.includes(next)) continue;
      const r = overlap(through, onScreen(box, m));
      if (!r) continue;
      seen.add(next);
      visit(next, r, [...path, next]);
    }
  };
  visit(start, SCREEN, [start]);
  return seen;
}

function overlap(a: Rect, b: Rect | null): Rect | null {
  if (!b) return null;
  const r: Rect = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
  return r[2] - r[0] > SLIT && r[3] - r[1] > SLIT ? r : null;
}

/** Rectangle around a box on the screen; all of the screen when the box reaches behind the camera. */
function onScreen({ min, max }: Box, m: ArrayLike<number>): Rect | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, behind = 0;
  for (let i = 0; i < 8; i++) {
    const x = i & 1 ? max.x : min.x, y = i & 2 ? max.y : min.y, z = i & 4 ? max.z : min.z;
    const w = x * m[3]! + y * m[7]! + z * m[11]! + m[15]!;
    if (w < 0.05) { behind++; continue; }
    const sx = (x * m[0]! + y * m[4]! + z * m[8]! + m[12]!) / w, sy = (x * m[1]! + y * m[5]! + z * m[9]! + m[13]!) / w;
    x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
  }
  return behind === 8 ? null : behind ? SCREEN : [x0, y0, x1, y1];
}
