import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { expect, test } from "vitest";
import { officeMap } from "@its/shared";
import { PORTALS, ROOMS } from "../src/game/rooms.ts";
import { visibleZones, type Portal } from "../src/game/portals.ts";

// Three rooms in a row along +Z, with doors that do not line up: a | b | c.
const door = (x: number, z: number) => ({ surface: "wall" as const, min: { x: x - 1, y: 0, z: z - 0.2 }, max: { x: x + 1, y: 3, z: z + 0.2 } });
const row = (x2: number): Portal[] => [{ between: ["a", "b"], box: door(0, 10) }, { between: ["b", "c"], box: door(x2, 20) }];
const look = (from: Vector3, to: Vector3) => Matrix.LookAtLH(from, to, Vector3.Up()).multiply(Matrix.PerspectiveFovLH(1, 1.78, 0.1, 100)).asArray();

test("a zone is visible through its door, and further zones only through both doors", () => {
  const eye = new Vector3(0, 1.7, 0), ahead = look(eye, new Vector3(0, 1.7, 10));
  expect([...visibleZones("a", row(0), ahead)]).toEqual(["a", "b", "c"]);
  expect([...visibleZones("a", row(9), ahead)]).toEqual(["a", "b"]); // on the screen, but beside the first door
});

test("nothing behind the camera counts, and a door around the camera shows everything beyond", () => {
  expect([...visibleZones("a", row(0), look(new Vector3(0, 1.7, 0), new Vector3(0, 1.7, -10)))]).toEqual(["a"]);
  expect(visibleZones("a", row(0), look(new Vector3(0, 1.7, 9.9), new Vector3(3, 1.7, 14))).has("b")).toBe(true);
});

test("every zone has a model, and every portal sits in the wall between its two zones where the map lets players through, or look through glass", () => {
  expect(ROOMS.map((r) => r.zone).sort()).toEqual(officeMap.zones.map((z) => z.id).sort());
  for (const { between, box } of PORTALS) {
    const x = (box.min.x + box.max.x) / 2, z = (box.min.z + box.max.z) / 2, name = `${between} at ${x},${z}`;
    for (const id of between) {
      const o = officeMap.zones.find((q) => q.id === id)!;
      expect(x >= o.minX && x <= o.maxX && z >= o.minZ && z <= o.maxZ, name).toBe(true);
    }
    const y = Math.max(0.5, box.min.y + 0.1); // a window has a sill
    const inside = officeMap.boxes.filter((b) => b.min.x < x && b.max.x > x && b.min.z < z && b.max.z > z && b.min.y < y && b.max.y > y);
    expect(inside.every((b) => b.surface === "glass" && box.min.y > 0.5), name).toBe(true);
  }
});
