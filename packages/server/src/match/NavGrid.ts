import { findGround, isFree, matchConfig, sweepSphere, type Box, type GameMap, type Rng, type Vec3 } from "@its/shared";

const STEP = 0.5;
const CLIMB = 0.45;
/** The boss ducks: lower than its full height, so it can follow under the mezzanine. Vents stay too low for it. */
const CLEARANCE = 2.1;
/** Lower things are stepped over. High enough for stairs, lower than a desk. */
const LEG_ROOM = 0.7;
const RADIUS = matchConfig.boss.radius;

/**
 * Where the boss can stand, on a half-metre grid with several levels, and how to get from place to place.
 * The map is made of a few dozen boxes, so this is built once per map in milliseconds, with no extra library.
 */
export class NavGrid {
  readonly nodes: readonly Vec3[];
  private readonly links: readonly (readonly number[])[];
  /** Obstacles for walking on the ground floor, stretched to full height. */
  private readonly obstacles: Box[];
  private static readonly cache = new WeakMap<GameMap, NavGrid>();

  static for(map: GameMap): NavGrid {
    let g = NavGrid.cache.get(map);
    if (!g) NavGrid.cache.set(map, g = new NavGrid(map));
    return g;
  }

  private constructor(map: GameMap) {
    const minX = Math.min(...map.zones.map((z) => z.minX)), maxX = Math.max(...map.zones.map((z) => z.maxX));
    const minZ = Math.min(...map.zones.map((z) => z.minZ)), maxZ = Math.max(...map.zones.map((z) => z.maxZ));
    const all: Vec3[] = [];
    const columns = new Map<string, number[]>();
    for (let i = Math.ceil(minX / STEP); i * STEP <= maxX; i++) for (let j = Math.ceil(minZ / STEP); j * STEP <= maxZ; j++) {
      const x = i * STEP, z = j * STEP;
      const tops = new Set(map.boxes.filter((b) => x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z).map((b) => b.max.y));
      const here: number[] = [];
      for (const y of tops) if (isFree(map.boxes, { x, y: y + LEG_ROOM, z }, RADIUS, CLEARANCE - LEG_ROOM)) here.push(all.push({ x, y, z }) - 1);
      if (here.length) columns.set(`${i},${j}`, here);
    }
    const next = (from: Vec3, di: number, dj: number) =>
      (columns.get(`${Math.round(from.x / STEP) + di},${Math.round(from.z / STEP) + dj}`) ?? []).find((n) => Math.abs(all[n]!.y - from.y) <= CLIMB);
    const links = all.map((p) => {
      const out: number[] = [];
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
        const n = next(p, di, dj);
        // Diagonals only when both sides are free, so corners are not cut.
        if (n !== undefined && (di === 0 || dj === 0 || (next(p, di, 0) !== undefined && next(p, 0, dj) !== undefined))) out.push(n);
      }
      return out;
    });

    // Keep only what can be reached from the start: crate tops and the like go.
    let start = 0;
    all.forEach((p, i) => { if (dist(p, map.bossSpawn) < dist(all[start]!, map.bossSpawn)) start = i; });
    const id = new Map([[start, 0]]);
    const order = [start];
    for (let i = 0; i < order.length; i++) for (const n of links[order[i]!]!) if (!id.has(n)) { id.set(n, order.length); order.push(n); }
    this.nodes = order.map((o) => all[o]!);
    this.links = order.map((o) => links[o]!.map((n) => id.get(n)!));
    this.obstacles = map.boxes.filter((b) => b.max.y > LEG_ROOM && b.min.y < CLEARANCE).map((b) => ({ ...b, min: { ...b.min, y: -100 }, max: { ...b.max, y: 100 } }));
  }

  /** The first searches are several times slower, until the engine has compiled them. Without this, that would happen at the release of the boss. */
  warmUp(map: GameMap): void {
    for (const p of map.spawns.slice(0, 8)) this.path(map.bossSpawn, p);
  }

  nearest(p: Vec3): number {
    let best = 0, cost = Infinity;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i]!;
      const c = Math.hypot(n.x - p.x, n.z - p.z) + 2 * Math.abs(n.y - p.y);
      if (c < cost) { cost = c; best = i; }
    }
    return best;
  }

  /** A random place between `min` and `max` metres away, or null when there is none. */
  random(rng: Rng, around: Vec3, min: number, max: number): Vec3 | null {
    for (let i = 0; i < 40; i++) {
      const n = this.nodes[rng.int(0, this.nodes.length - 1)]!;
      const d = Math.hypot(n.x - around.x, n.z - around.z);
      if (d >= min && d <= max) return n;
    }
    return null;
  }

  /** True when the boss can walk or charge straight there on the ground floor. */
  straight(a: Vec3, b: Vec3): boolean {
    return a.y < 0.1 && b.y < 0.1 && sweepSphere(this.obstacles, a, b, RADIUS - 0.05) === 1;
  }

  /** Corner points to walk through, ending at the reachable place nearest to `to`. */
  path(from: Vec3, to: Vec3): Vec3[] {
    const start = this.nearest(from), goal = this.nearest(to), end = this.nodes[goal]!;
    const n = this.nodes.length;
    const cost = new Float32Array(n).fill(Infinity), came = new Int32Array(n).fill(-1), done = new Uint8Array(n);
    const heap = new Heap();
    cost[start] = 0;
    heap.push(start, 0);
    while (heap.size) {
      const c = heap.pop();
      if (c === goal) break;
      if (done[c]) continue;
      done[c] = 1;
      const p = this.nodes[c]!;
      for (const m of this.links[c]!) {
        const q = this.nodes[m]!;
        const g = cost[c]! + dist(p, q);
        if (g >= cost[m]!) continue;
        cost[m] = g;
        came[m] = c;
        heap.push(m, g + dist(q, end));
      }
    }
    const raw: Vec3[] = [];
    for (let c = goal; c !== -1 && c !== start; c = came[c]!) raw.push(this.nodes[c]!);
    raw.reverse();

    // Pull the string tight: skip points that a straight walk passes anyway.
    const out: Vec3[] = [];
    let at = from;
    for (let i = 0; i < raw.length;) {
      let far = i;
      while (far + 1 < raw.length && this.straight(at, raw[far + 1]!)) far++;
      out.push(at = raw[far]!);
      i = far + 1;
    }
    return out;
  }
}

function dist(a: Vec3, b: Vec3): number { return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); }

/** Smallest value first. */
class Heap {
  private readonly items: [id: number, key: number][] = [];
  get size(): number { return this.items.length; }
  push(id: number, key: number): void {
    const a = this.items;
    let i = a.push([id, key]) - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (a[up]![1] <= a[i]![1]) break;
      [a[up], a[i]] = [a[i]!, a[up]!];
      i = up;
    }
  }
  pop(): number {
    const a = this.items;
    const top = a[0]![0];
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      for (let i = 0; ;) {
        let s = i;
        for (const c of [2 * i + 1, 2 * i + 2]) if (c < a.length && a[c]![1] < a[s]![1]) s = c;
        if (s === i) break;
        [a[s], a[i]] = [a[i]!, a[s]!];
        i = s;
      }
    }
    return top;
  }
}

/** Height of the ground under a walking boss. */
export function groundUnder(boxes: readonly Box[], p: Vec3): number {
  return findGround(boxes, p.x, p.z, 0.05, p.y - 0.6, p.y + 0.6) ?? p.y;
}
