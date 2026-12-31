import type { Box, Ground, Surface, Vec3 } from "../types.ts";

/**
 * The hall where a room waits for its match. It stands 200 m west of the map, so both can share one scene. The server moves everyone
 * in it with the same rules as in a match. Its model is made by scripts/blender/hub.py from the same measures.
 */
export const HUB = { x: -200, z: 0, halfX: 16, halfZ: 14, height: 8 } as const;

/** Where something can be opened by walking up to it. */
export interface HubStation { id: "profession" | "duty" | "settings" | "gate"; name: string; pos: Vec3 }

export interface Hub extends Ground { stations: readonly HubStation[]; /** Rings and beams that stop only the camera. */ overhead: readonly Box[] }

const box = (surface: Surface, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box =>
  ({ surface, min: { x: HUB.x + x0, y: y0, z: HUB.z + z0 }, max: { x: HUB.x + x1, y: y1, z: HUB.z + z1 } });
const at = (x: number, y: number, z: number): Vec3 => ({ x: HUB.x + x, y, z: HUB.z + z });

/** A round body out of slices. */
function disc(r: number, y0: number, y1: number, slices: number): Box[] {
  return Array.from({ length: slices }, (_, i) => {
    const z0 = -r + (2 * r * i) / slices, z1 = z0 + (2 * r) / slices, half = Math.sqrt(r * r - ((z0 + z1) / 2) ** 2);
    return box("metal", -half, y0, z0, half, y1, z1);
  });
}
/** The same on both sides. */
const pair = (surface: Surface, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  [box(surface, x0, y0, z0, x1, y1, z1), box(surface, -x1, y0, z0, -x0, y1, z1)];

const { halfX: X, halfZ: Z, height: H } = HUB;
/** Middle and radius of the stand where the functional role is chosen. HubStage draws it; it is not part of the baked model. */
export const DUTY_STAND = { x: 6.4, z: 5.4, r: 0.72, high: 0.95 } as const;

export const hub: Hub = {
  killY: -5,
  boxes: [
    box("floor", -X - 1, -1, -Z - 1, X + 1, 0, Z + 1),
    box("outerWall", -X - 1, 0, Z, X + 1, H, Z + 1), box("outerWall", -X - 1, 0, -Z - 1, X + 1, H, -Z),
    ...pair("outerWall", X, 0, -Z, X + 1, H, Z),
    // The containment capsule: machine blocks around its foot, the glass up to the ceiling.
    ...disc(3.1, 0, 1.25, 9), ...disc(1.8, 1.25, H, 5),
    ...disc(DUTY_STAND.r, 0, DUTY_STAND.high, 5).map((b) => ({ ...b, min: { ...b.min, x: b.min.x + DUTY_STAND.x, z: b.min.z + DUTY_STAND.z }, max: { ...b.max, x: b.max.x + DUTY_STAND.x, z: b.max.z + DUTY_STAND.z } })),
    // Profession station (+X) and match board (-X): a console with a tall screen behind it.
    ...pair("desk", 11.9, 0, -0.6, 12.7, 1.05, 4.6), ...pair("screen", 12.7, 0, -0.6, 13.2, 3.7, 4.6),
    ...pair("rack", 9.2, 0, 12.9, 15.2, 2.7, Z),
    ...pair("metal", 8.75, 0, 8.15, 9.65, H, 9.05), ...pair("metal", 8.75, 0, -7.05, 9.65, H, -6.15),
    // Lounges: two sofas around a low table, plants at both ends.
    ...pair("desk", 9.6, 0, -12.4, 14.9, 0.48, -11.4), ...pair("desk", 9.6, 0, -12.7, 14.9, 0.98, -12.4),
    ...pair("desk", 13.9, 0, -11.4, 14.9, 0.48, -7.6), ...pair("desk", 14.9, 0, -12.7, 15.2, 0.98, -7.6),
    ...pair("desk", 10.6, 0, -10, 12.4, 0.42, -8.8),
    ...pair("crate", 8.3, 0, -12.9, 8.9, 1.7, -12.3), ...pair("crate", 14.75, 0, -6.9, 15.35, 1.7, -6.3), ...pair("crate", 6.1, 0, 12.9, 6.7, 1.7, 13.5),
  ],
  overhead: [box("metal", -X, 5.9, -Z, X, H, Z)],
  // From the middle outwards, all with the capsule in front of them.
  spawns: [-5.9, -7.9, -9.9].flatMap((z) => [0, 2.6, -2.6, 5.2, -5.2].map((x) => at(x, 0, z))),
  stations: [
    { id: "profession", name: "Trạm nghề nghiệp", pos: at(11.7, 1.2, 2) },
    { id: "duty", name: "Trạm chọn Role", pos: at(DUTY_STAND.x, 1.2, DUTY_STAND.z) },
    { id: "settings", name: "Bảng cấu hình trận", pos: at(-11.7, 1.2, 2) },
    { id: "gate", name: "Cổng vào trận", pos: at(0, 1.2, 13.6) },
  ],
};
