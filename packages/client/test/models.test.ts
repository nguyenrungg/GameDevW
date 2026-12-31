import { readFileSync, statSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { beforeAll, describe, expect, test } from "vitest";
import { itemIds, lookIds, matchConfig, professionIds, weaponIds } from "@its/shared";

const read = async (name: string) => {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  return (await io.readBinary(new Uint8Array(readFileSync(new URL(`../../../assets/models/characters/${name}.glb`, import.meta.url))))).getRoot();
};
type Root = Awaited<ReturnType<typeof read>>;
const clips = (root: Root) => new Map(root.listAnimations().map((a) => [a.getName(), Math.max(...a.listSamplers().map((s) => s.getInput()!.getMax([])[0]!))]));

describe("character files", () => {
  let boss: Root, player: Root, props: Root;
  beforeAll(async () => { [boss, player, props] = await Promise.all([read("boss"), read("chibi"), read("props")]); });

  test("the warnings of the boss last as long as the rules say, so what players see is fair", () => {
    const have = clips(boss), { attacks, roarTime } = matchConfig.boss;
    for (const id of ["slam", "charge", "pulse"] as const) {
      expect(have.get(id), id).toBeCloseTo(attacks[id].windup, 2);
      expect(have.get(`${id}End`), id).toBeCloseTo(attacks[id].recover, 2);
    }
    expect(have.get("roar")).toBeCloseTo(roarTime, 2);
    for (const id of ["idle", "walk", "run", "charging", "stunned"]) expect(have.has(id), id).toBe(true);
  });

  test("the player has every clip the client plays", () => {
    const have = clips(player);
    for (const id of ["Idle", "Walk", "Run", "Sprint", "Crouch", "CrouchWalk", "Jump", "Fall", "Interact", "Hold", "Aim", "Shoot", "Attack", "Hurt", "Downed", "Revive", "Death"]) expect(have.has(id), id).toBe(true);
  });

  test("all characters share the skeleton, the rest pose and the clips of the first one, and keep within the budget", async () => {
    const shape = (root: Root) => {
      const skin = root.listSkins()[0]!;
      return {
        bones: skin.listJoints().map((j) => [j.getName(), skin.listJoints().indexOf(j.getParentNode()!), ...[...j.getTranslation(), ...j.getRotation(), ...j.getScale()].map((v) => Math.round(v * 1e4) / 1e4 + 0)]),
        clips: [...clips(root)].map(([n, t]) => [n, Math.round(t * 1000)]).sort(),
      };
    };
    const first = shape(player);
    for (const id of lookIds.slice(1)) {
      const root = await read(`chibi-${id}`);
      expect(shape(root), id).toEqual(first);
      expect(root.listMaterials().length, id).toBe(1);
      const near = root.listNodes().find((n) => n.getMesh() && !n.getName().endsWith("LOD1"))!;
      expect(near.getMesh()!.listPrimitives().reduce((n, p) => n + p.getIndices()!.getCount() / 3, 0), id).toBeLessThanOrEqual(15_000);
      expect(statSync(new URL(`../../../assets/models/characters/chibi-${id}.glb`, import.meta.url)).size, id).toBeLessThan(3 << 20);
    }
  });

  test("every weapon, item and profession has a model", () => {
    const have = new Set(props.listNodes().map((n) => n.getName()));
    for (const id of [...weaponIds, ...itemIds, ...professionIds.map((p) => `chibi_${p}`)]) expect(have.has(`GEO_${id}`), id).toBe(true);
  });
});
