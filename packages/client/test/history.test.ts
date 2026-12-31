import { expect, test } from "vitest";
import type { MatchResult } from "@its/shared";
import { addRecord, summary, toRecord, type MatchRecord } from "../src/ui/menu/history.ts";

const player = (slot: number, spy: boolean) => ({ slot, name: `P${slot}`, score: 10 + slot, taskSteps: 2, damage: 30, revives: 1, spy, profession: "network" as const, duty: "scout" as const });
const result = (winner: MatchResult["winner"]): MatchResult => ({ winner, reason: "all_down", players: [player(0, false), player(3, true)] });

test("a result counts from the side of the player", () => {
  expect(toRecord(result("crew"), 0, 5)).toEqual({ at: 5, won: true, spy: false, profession: "network", duty: "scout", score: 10, taskSteps: 2, damage: 30, revives: 1 });
  expect(toRecord(result("crew"), 3, 5)!.won).toBe(false);
  expect(toRecord(result("boss"), 3, 5)!.won).toBe(true); // a spy wins with the boss
  expect(toRecord(result("boss"), 7, 5)).toBeNull(); // someone who only waited did not play
});

test("reloading the result page does not count the match twice, a later match does", () => {
  const first = toRecord(result("crew"), 0, 1_000)!;
  let list = addRecord([], first);
  list = addRecord(list, { ...first, at: 9_000 });
  expect(list).toHaveLength(1);
  list = addRecord(list, { ...first, at: 500_000 });
  expect(list.map((r) => r.at)).toEqual([500_000, 1_000]);
});

test("the summary adds up, and shows no rate without a match", () => {
  expect(summary([])).toMatchObject({ played: 0, won: 0, lost: 0, rate: null });
  const r = (won: boolean, spy: boolean) => ({ won, spy }) as MatchRecord;
  expect(summary([r(true, false), r(false, false), r(true, true)])).toEqual({ played: 3, won: 2, lost: 1, rate: 67, crew: { played: 2, won: 1 }, spy: { played: 1, won: 1 } });
});
