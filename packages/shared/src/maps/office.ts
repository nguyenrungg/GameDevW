import type { StationKind } from "../content/missions.ts";
import type { Box, GameMap, Surface, Vec3 } from "../types.ts";

/*
 * Sample map: one floor of an IT company, 92 x 44 m.
 *
 *   +z  office      | meeting | server room          | canteen        | security
 *       ------------- corridor ----------------------- east hall ---- # containment (the boss)
 *   -z  lobby       | storage | workshop + mezzanine | generator room |
 *
 * The corridor is the main route. Doorways at the outer edge of the rooms form side routes, and two
 * low vents are crouch-only shortcuts. There are no doors and nothing breaks (GDD section 8). The one
 * exception is the cell of the boss: its three gates are shut until the boss is let out, and then open for good.
 */

const boxes: Box[] = [];
const WALL_H = 3.5;
const T = 0.15; // half of the wall thickness

function box(surface: Surface, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
  boxes.push({ surface, min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y1, z: z1 } });
}

/** Box standing on `y`, given by its centre and size. */
function prop(surface: Surface, x: number, z: number, w: number, h: number, d: number, y = 0): void {
  box(surface, x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2);
}

interface Opening {
  at: number;
  width: number;
  /** Opening height. Omitted means open to the top. */
  height?: number;
}

/** Wall along one axis with openings, listed in ascending order. */
function wall(axis: "x" | "z", fixed: number, from: number, to: number, openings: Opening[], top = WALL_H): void {
  const part = (a: number, b: number, y0: number) => {
    if (axis === "x") box("wall", a, y0, fixed - T, b, top, fixed + T);
    else box("wall", fixed - T, y0, a, fixed + T, top, b);
  };
  let cursor = from;
  for (const o of openings) {
    part(cursor, o.at - o.width / 2, 0);
    if (o.height !== undefined) part(o.at - o.width / 2, o.at + o.width / 2, o.height);
    cursor = o.at + o.width / 2;
  }
  part(cursor, to, 0);
}

box("floor", -30.5, -0.5, -22.5, 62.5, 0, 22.5);

box("outerWall", -30.5, 0, -22.5, 48.35, 5, -22);
box("outerWall", -30.5, 0, 22, 62.5, 5, 22.5);
box("outerWall", -30.5, 0, -22, -30, 5, 22);
box("outerWall", 62, 0, -9.5, 62.5, 5, 22);
box("outerWall", 47.85, 0, -22, 48.35, 5, -9);
box("outerWall", 48.35, 0, -9.5, 62, 5, -9);

const VENT = 1.35;
wall("x", 3, -30, 30, [{ at: -24, width: 3 }, { at: -10, width: 2.5 }, { at: 1, width: 2.5 }, { at: 14, width: 3 }, { at: 27, width: 2 }]);
wall("x", -3, -30, 30, [{ at: -20, width: 6 }, { at: -12, width: 2 }, { at: 0, width: 3 }, { at: 12, width: 3 }, { at: 26, width: 2.5 }]);
wall("z", -6, 3 + T, 22, [{ at: 18, width: 2.5 }]);
wall("z", 8, 3 + T, 22, [{ at: 7, width: 1.6, height: VENT }, { at: 19, width: 2.5 }]);
wall("z", -10, -22, -3 - T, [{ at: -18, width: 2.5 }, { at: -7, width: 1.6, height: VENT }]);
wall("z", 8, -22, -3 - T, [{ at: -19, width: 2.5 }]);

// East wing. Its west side is the old outer wall, on the inner side of which nothing moved.
wall("z", 30 + T, -22, 22, [{ at: -6, width: 2.5 }, { at: 0, width: 4.4 }, { at: 12.5, width: 2.5 }], 5);
wall("x", 3, 30 + 2 * T, 48 - T, [{ at: 34, width: 3 }, { at: 44.5, width: 2 }]);
wall("x", -3, 30 + 2 * T, 48 - T, [{ at: 39, width: 3 }]);
// The cell: thick glass towards the security room, and three openings that the gates below fill.
wall("z", 48, -9, 22, [{ at: -6, width: 2.5 }, { at: 0, width: 4 }, { at: 17, width: 2.5 }], 5);
wall("x", 9, 48 + T, 62, [{ at: 52.5, width: 5 }, { at: 58.5, width: 2.5 }], 5);
box("wall", 50, 0, 9 - T, 55, 1, 9 + T);
box("wall", 50, 2.8, 9 - T, 55, 5, 9 + T);
box("glass", 50, 1, 8.9, 55, 2.8, 9.1);
const gates: Box[] = [
  { surface: "gate", min: { x: 47.88, y: 0, z: -2 }, max: { x: 48.12, y: 5, z: 2 } },
  { surface: "gate", min: { x: 47.88, y: 0, z: -7.25 }, max: { x: 48.12, y: 5, z: -4.75 } },
  { surface: "gate", min: { x: 57.25, y: 0, z: 8.88 }, max: { x: 59.75, y: 5, z: 9.12 } },
];

// East hall: cover on the way to the main gate.
prop("metal", 39.4, 2.3, 1.6, 1, 0.8);
prop("crate", 34.2, -2.1, 1.2, 1.1, 1.2);
prop("crate", 44.6, -2.1, 1.2, 1.1, 1.2);

// Canteen: tables, two pillars, and a serving counter with a kitchen behind it.
for (const x of [35.5, 42]) for (const z of [7.5, 14.5]) prop("desk", x, z, 3, 0.75, 1);
prop("metal", 38.8, 11, 0.8, WALL_H, 0.8);
prop("metal", 45, 11, 0.8, WALL_H, 0.8);
prop("desk", 38, 18.8, 9, 1.1, 0.9);
prop("rack", 36, 21.55, 4, 2.2, 0.8);
prop("metal", 47.4, 8.6, 0.9, 2, 2.2); // vending machines

// Generator room: two machines, a fuel tank and a row of batteries.
prop("metal", 36, -11, 5, 2.3, 2.4);
prop("metal", 36, -17, 5, 2.3, 2.4);
prop("metal", 44.5, -18.6, 2.4, WALL_H, 2.4);
prop("rack", 44, -10.5, 1, 2.3, 4);
prop("crate", 46.7, -14.2, 1.2, 1, 1.2);

// Security room: a console below the window, a table, and the servers of the cameras.
prop("desk", 52.5, 9.55, 5, 0.9, 0.8);
prop("desk", 54, 16, 2.4, 0.75, 1.2);
prop("rack", 61.5, 15.5, 0.9, 2.3, 4);
prop("crate", 49.2, 20.9, 1.2, 1.1, 1.2);

// Cell: four pillars to fight around, and what is left of the equipment.
for (const x of [52, 58.4]) for (const z of [-5.4, 5.4]) prop("metal", x, z, 1, WALL_H, 1);
prop("rack", 61.4, 0, 1, 2.3, 4);

// Corridor: cover along the main route.
prop("metal", -4, 2.3, 1.6, 1, 0.8);
prop("metal", 7, -2.3, 1.6, 1, 0.8);
prop("crate", 20, 0, 1.2, 1.1, 1.2);
prop("crate", -16, 1.6, 1.1, 1.1, 1.1);

// Open office: rows of desks with monitors.
for (const x of [-26, -20.5, -15, -9.5]) {
  for (const z of [8, 12.5, 17]) {
    prop("desk", x, z, 2.4, 0.75, 1.1);
    prop("screen", x, z, 1, 0.5, 0.08, 0.75);
  }
}
prop("metal", -29.4, 20, 1, 2, 2.5);

// Meeting room: long table and a screen wall that hides one corner.
prop("desk", 1, 12, 6, 0.75, 2.2);
prop("screen", 1, 21.8, 5, 1.8, 0.2, 1);
prop("wall", -3.5, 16.5, 2.5, 2.4, 0.3);

// Server room: racks form aisles for hiding and ambushes.
for (const x of [11.5, 15, 18.5, 22, 25.5]) {
  prop("rack", x, 9, 1, 2.3, 5);
  prop("rack", x, 16, 1, 2.3, 5);
}

// Lobby: spawn area.
prop("desk", -20, -7.5, 6, 1.1, 1);
prop("metal", -27, -6, 0.8, WALL_H, 0.8);
prop("metal", -13, -6, 0.8, WALL_H, 0.8);

// Storage: crates that can be climbed by jumping.
prop("crate", -6, -9, 2, 1, 2);
prop("crate", -6, -11, 2, 2, 2);
prop("crate", 3.5, -9, 2.4, 1, 2.4);
prop("crate", 0, -15, 3, 1, 1.5);
prop("crate", 5, -14.5, 1.5, 2, 3);
prop("crate", -4, -19, 1.5, 1, 1.5);

// Workshop: stairs to a mezzanine; the gap in the rail is a jump-down shortcut.
box("platform", 18, 2.2, -22, 30, 2.4, -14);
for (let i = 0; i < 12; i++) {
  const x = 13.8 + i * 0.35;
  box("platform", x, 0, -17, x + 0.35, (i + 1) * 0.2, -15);
}
prop("metal", 18.3, -14.3, 0.3, 2.2, 0.3);
prop("metal", 24, -14.3, 0.3, 2.2, 0.3);
prop("metal", 29.7, -14.3, 0.3, 2.2, 0.3);
box("metal", 18, 2.4, -14.1, 23, 3.4, -14);
box("metal", 25, 2.4, -14.1, 30, 3.4, -14);
box("metal", 18, 2.4, -22, 18.1, 3.4, -17);
box("metal", 18, 2.4, -15, 18.1, 3.4, -14.1);
prop("desk", 12, -10, 3, 0.9, 1.2);
prop("desk", 22, -8, 3, 0.9, 1.2);
prop("rack", 28, -20.5, 2.5, 1.8, 1, 2.4);
prop("metal", 17.2, -9.6, 2.2, WALL_H, 2.2); // containment tank: cover in the middle of the room

const spawns: Vec3[] = [];
for (const z of [-19, -16, -13]) for (const x of [-27, -24, -21, -18, -15]) spawns.push({ x, y: 0, z });

const stations: [string, number, number, number, StationKind][] = [
  ["Quầy lễ tân", -21.5, 1.4, -7.5, "panel"], ["Tủ điện sảnh", -29.8, 1.2, -12, "power"],
  ["Máy quét kho", -9.7, 1.2, -12, "supply"], ["Kệ kiểm kê", 7.7, 1.2, -8, "supply"],
  ["Bàn hàn", 12, 1.2, -10, "bench"], ["Bàn sửa máy", 22, 1.2, -8, "bench"], ["Bảng điều khiển tầng lửng", 29.8, 3.6, -17, "research"],
  ["Máy trạm A", -26, 1, 7.7, "computer"], ["Máy trạm B", -15, 1, 12.2, "computer"], ["Máy trạm C", -9.5, 1, 16.7, "analysis"], ["Máy trạm D", -20.5, 1, 16.7, "computer"],
  ["Màn hình họp", 3, 1, 11.2, "analysis"], ["Bảng trắng", -5.7, 1.2, 8, "research"],
  ["Tủ máy chủ 1", 15.7, 1.3, 9, "rack"], ["Tủ máy chủ 2", 22.7, 1.3, 16, "rack"], ["Bộ chuyển mạch", 29.8, 1.2, 6, "network"],
  ["Tủ mạng tây", -4, 1.3, 2.3, "network"], ["Tủ mạng đông", 7, 1.3, -2.3, "network"],
  ["Tủ mạng cánh đông", 39.4, 1.3, 2.3, "network"],
  ["Máy tính tiền", 40, 1.4, 18.8, "supply"], ["Máy bán hàng", 46.75, 1.2, 8.6, "supply"],
  ["Bảng điều khiển máy phát", 30.5, 1.2, -14, "power"], ["Tủ ắc quy", 43.3, 1.3, -10.5, "power"],
  ["Máy chủ camera", 60.85, 1.3, 15.5, "camera"], ["Bảng điều khiển cổng", 51, 1.2, 9.6, "panel"],
];
const switches: [string | null, string, number, number, number][] = [
  [null, "Cầu dao tổng", 29.8, 1.2, -10],
  ["corridor", "Công tắc hành lang", -3, 1.2, -2.8], ["office", "Công tắc phòng làm việc", -20, 1.2, 3.2],
  ["meeting", "Công tắc phòng họp", 3.5, 1.2, 3.2], ["server", "Công tắc phòng máy chủ", 10.8, 1.2, 3.2],
  ["lobby", "Công tắc sảnh", -15, 1.2, -3.2], ["storage", "Công tắc nhà kho", 3, 1.2, -3.2], ["workshop", "Công tắc phòng kỹ thuật", 15, 1.2, -3.2],
  ["hall", "Công tắc hành lang đông", 36.6, 1.2, -2.8], ["canteen", "Công tắc căng tin", 37, 1.2, 3.2], ["generator", "Công tắc phòng máy phát", 42, 1.2, -3.2],
  ["security", "Công tắc phòng an ninh", 48.35, 1.2, 14.4],
  ["containment", "Công tắc phòng nhốt Boss", 56.2, 1.2, 9.35], // outside, because nobody can go in at first
];
/** Name, zone, place, and the point it looks at. High in a corner, below the ceilings. */
const cameras: [string, string, [number, number, number], [number, number, number]][] = [
  ["Sảnh", "lobby", [-10.7, 3.3, -21.4], [-21, 0.4, -10.5]],
  ["Hành lang", "corridor", [-29.4, 2.75, 1.9], [-12, 0.6, -0.4]],
  ["Phòng làm việc", "office", [-29.4, 2.7, 3.7], [-16, 0.2, 13]],
  ["Phòng họp", "meeting", [7.4, 2.7, 3.7], [-0.5, 0.2, 13]],
  ["Phòng máy chủ", "server", [29.4, 3.3, 21.4], [18.5, 0, 11.5]],
  ["Nhà kho", "storage", [0, 3.25, -3.7], [-0.5, 0, -13]],
  ["Phòng kỹ thuật", "workshop", [8.6, 3.3, -3.7], [18, 0.4, -12]],
  ["Tầng lửng", "workshop", [18.8, 4.2, -21.5], [25.5, 2.4, -16.5]],
  ["Hành lang đông", "hall", [30.8, 2.75, 2.3], [46, 0.6, -0.8]],
  ["Căng tin", "canteen", [47.3, 2.9, 3.7], [36.5, 0.2, 14]],
  ["Phòng máy phát", "generator", [47.3, 3.3, -3.7], [37, 0, -14.5]],
  ["Phòng an ninh", "security", [61.4, 2.9, 21.4], [53, 0.2, 13]],
  ["Phòng nhốt Boss", "containment", [61.4, 3.3, 3.6], [53, 0.6, -0.8]],
];
const monitors: [string, number, number, number, number][] = [
  ["Màn hình giám sát sảnh", -29.8, 2.1, -15.8, Math.PI / 2],
  ["Màn hình giám sát phòng làm việc", -29.8, 2.05, 14.2, Math.PI / 2],
  ["Màn hình giám sát phòng an ninh", 54, 2.05, 21.8, Math.PI],
];
const lootSpots: [number, number, number][] = [
  [-28, 0, -9], [-12, 0, -10], [-6, 1, -9], [0, 1, -15], [3.5, 1, -9], [6.5, 0, -20], [-8.5, 0, -14],
  [9.5, 0, -6], [28, 0, -6], [21, 0, -19], [27, 2.4, -17], [20, 2.4, -20], [10, 0, -15],
  [-28, 0, 5], [-23, 0, 14.7], [-12, 0, 10], [-17.5, 0, 20.5], [-8, 0, 5],
  [-4.5, 0, 20.5], [6, 0, 20], [6, 0, 5], [-3.5, 0, 10],
  [9.5, 0, 12.5], [13.2, 0, 20.5], [28.5, 0, 20.5], [28.5, 0, 10], [17, 0, 5], [28, 0, 0], [-28, 0, 0],
  [32, 0, -1.6], [46.5, 0, 1.8], [32, 0, 20.5], [44.5, 0, 20.5], [32, 0, 5], [40, 0, -14], [32, 0, -20.5], [46.5, 0, -20.7], [32, 0, -5], [50, 0, 19], [60.5, 0, 10.5],
];

const byName = (...names: string[]) => names.map((n) => stations.findIndex(([name]) => name === n));

export const officeMap: GameMap = {
  id: "office",
  name: "Văn phòng công ty",
  boxes,
  gates,
  spawns,
  stations: stations.map(([name, x, y, z, kind], id) => ({ id, name, kind, pos: { x, y, z } })),
  switches: switches.map(([zone, name, x, y, z], id) => ({ id, name, zone, pos: { x, y, z } })),
  cameras: cameras.map(([name, zone, [x, y, z], [tx, ty, tz]], id) => ({ id, name, zone, pos: { x, y, z }, target: { x: tx, y: ty, z: tz } })),
  monitors: monitors.map(([name, x, y, z, yaw], id) => ({ id, name, pos: { x, y, z }, yaw })),
  meetingPoint: { x: 0, y: 1, z: 13.3 },
  lootSpots: lootSpots.map(([x, y, z]) => ({ x, y, z })),
  bossSpawn: { x: 55.2, y: 0, z: 0 },
  containment: { power: byName("Bảng điều khiển máy phát", "Tủ ắc quy"), mains: byName("Bảng điều khiển máy phát"), security: byName("Máy chủ camera", "Bảng điều khiển cổng") },
  network: byName("Tủ máy chủ 1", "Bộ chuyển mạch", "Tủ mạng tây", "Tủ mạng đông", "Tủ mạng cánh đông", "Máy chủ camera"),
  killY: -10,
  zones: [
    { id: "corridor", name: "Hành lang", minX: -30, maxX: 30, minZ: -3, maxZ: 3 },
    { id: "office", name: "Phòng làm việc", minX: -30, maxX: -6, minZ: 3, maxZ: 22 },
    { id: "meeting", name: "Phòng họp", minX: -6, maxX: 8, minZ: 3, maxZ: 22 },
    { id: "server", name: "Phòng máy chủ", minX: 8, maxX: 30, minZ: 3, maxZ: 22 },
    { id: "lobby", name: "Sảnh", minX: -30, maxX: -10, minZ: -22, maxZ: -3 },
    { id: "storage", name: "Nhà kho", minX: -10, maxX: 8, minZ: -22, maxZ: -3 },
    { id: "workshop", name: "Phòng kỹ thuật", minX: 8, maxX: 30, minZ: -22, maxZ: -3 },
    { id: "hall", name: "Hành lang đông", minX: 30, maxX: 48, minZ: -3, maxZ: 3 },
    { id: "canteen", name: "Căng tin", minX: 30, maxX: 48, minZ: 3, maxZ: 22 },
    { id: "generator", name: "Phòng máy phát", minX: 30, maxX: 48, minZ: -22, maxZ: -3 },
    { id: "security", name: "Phòng an ninh", minX: 48, maxX: 62, minZ: 9, maxZ: 22 },
    { id: "containment", name: "Phòng nhốt Boss", minX: 48, maxX: 62, minZ: -9, maxZ: 9 },
  ],
};
