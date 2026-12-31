import type { Box, Vec3 } from "../types.ts";

/** Contacts closer than this count as touching, not overlapping. */
const SKIN = 0.001;

/** True when the vertical cylinder's circle overlaps the box footprint. */
function overlapsFootprint(b: Box, x: number, z: number, radius: number): boolean {
  const dx = x - Math.min(Math.max(x, b.min.x), b.max.x);
  const dz = z - Math.min(Math.max(z, b.min.z), b.max.z);
  const r = radius - SKIN;
  return dx * dx + dz * dz < r * r;
}

/** True when a cylinder standing at `feet` does not overlap any box. */
export function isFree(boxes: readonly Box[], feet: Vec3, radius: number, height: number): boolean {
  for (const b of boxes) {
    if (b.max.y <= feet.y + SKIN || b.min.y >= feet.y + height - SKIN) continue;
    if (overlapsFootprint(b, feet.x, feet.z, radius)) return false;
  }
  return true;
}

/** Highest box top under the circle with `minY <= top <= maxY`, or null. */
export function findGround(
  boxes: readonly Box[], x: number, z: number, radius: number, minY: number, maxY: number,
): number | null {
  let best: number | null = null;
  for (const b of boxes) {
    const top = b.max.y;
    if (top < minY - SKIN || top > maxY + SKIN || (best !== null && top <= best)) continue;
    if (overlapsFootprint(b, x, z, radius)) best = top;
  }
  return best;
}

/** Lowest box underside over the circle with `minY <= bottom <= maxY`, or null. */
export function findCeiling(
  boxes: readonly Box[], x: number, z: number, radius: number, minY: number, maxY: number,
): number | null {
  let best: number | null = null;
  for (const b of boxes) {
    const bottom = b.min.y;
    if (bottom < minY - SKIN || bottom > maxY + SKIN || (best !== null && bottom >= best)) continue;
    if (overlapsFootprint(b, x, z, radius)) best = bottom;
  }
  return best;
}

/**
 * Pushes `pos` (x and z only) out of every box that blocks between `bottom` and `top`.
 * Returns false when it is still stuck, for example in a gap narrower than the character.
 */
export function pushOut(
  boxes: readonly Box[], pos: { x: number; z: number }, radius: number, bottom: number, top: number,
): boolean {
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (const b of boxes) {
      if (b.max.y <= bottom + SKIN || b.min.y >= top - SKIN) continue;
      const cx = Math.min(Math.max(pos.x, b.min.x), b.max.x);
      const cz = Math.min(Math.max(pos.z, b.min.z), b.max.z);
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      const r = radius - SKIN;
      if (d2 >= r * r) continue;
      moved = true;
      if (d2 > 1e-12) {
        const k = radius / Math.sqrt(d2);
        pos.x = cx + dx * k;
        pos.z = cz + dz * k;
      } else {
        // The centre is inside the box: leave through the nearest side.
        const left = pos.x - b.min.x, right = b.max.x - pos.x;
        const back = pos.z - b.min.z, front = b.max.z - pos.z;
        const m = Math.min(left, right, back, front);
        if (m === left) pos.x = b.min.x - radius;
        else if (m === right) pos.x = b.max.x + radius;
        else if (m === back) pos.z = b.min.z - radius;
        else pos.z = b.max.z + radius;
      }
    }
    if (!moved) return true;
  }
  return false;
}

/**
 * Fraction (0-1) of the segment `from -> to` that a sphere can travel before touching a box.
 * Boxes are grown by the radius, so corners are slightly conservative.
 */
export function sweepSphere(boxes: readonly Box[], from: Vec3, to: Vec3, radius: number): number {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  let nearest = 1;
  for (const b of boxes) {
    let enter = 0;
    let exit = nearest;
    // Slab test per axis, written out to avoid allocating in a per-frame path.
    if (Math.abs(dx) < 1e-9) {
      if (from.x <= b.min.x - radius || from.x >= b.max.x + radius) continue;
    } else {
      const a = (b.min.x - radius - from.x) / dx, c = (b.max.x + radius - from.x) / dx;
      enter = Math.max(enter, Math.min(a, c));
      exit = Math.min(exit, Math.max(a, c));
    }
    if (Math.abs(dy) < 1e-9) {
      if (from.y <= b.min.y - radius || from.y >= b.max.y + radius) continue;
    } else {
      const a = (b.min.y - radius - from.y) / dy, c = (b.max.y + radius - from.y) / dy;
      enter = Math.max(enter, Math.min(a, c));
      exit = Math.min(exit, Math.max(a, c));
    }
    if (Math.abs(dz) < 1e-9) {
      if (from.z <= b.min.z - radius || from.z >= b.max.z + radius) continue;
    } else {
      const a = (b.min.z - radius - from.z) / dz, c = (b.max.z + radius - from.z) / dz;
      enter = Math.max(enter, Math.min(a, c));
      exit = Math.min(exit, Math.max(a, c));
    }
    if (enter < exit) nearest = enter;
  }
  return nearest;
}
