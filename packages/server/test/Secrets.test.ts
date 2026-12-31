import { beforeEach, describe, expect, it } from "vitest";
import { EntityFlag, TICK_RATE, matchConfig as cfg, officeMap as map, professionIds, type MatchEvent } from "@its/shared";
import { Match } from "../src/match/Match.ts";

/** What a changed client could read. Everything here is about data, not about what the screen shows. */
let m: any, spy: number, crew: number[];
const f = (s: number) => m.fighters.get(s);
const put = (s: number, x: number, z: number) => { f(s).state = { ...f(s).state, pos: { x, y: 0, z }, vel: { x: 0, y: 0, z: 0 } }; f(s).history = []; };
/** One step, and what each player is sent because of it. */
function step(): Map<number, MatchEvent[]> {
  m.update(() => 0);
  const all = m.takeEvents();
  return new Map([...m.fighters.keys()].map((s: number) => [s, m.eventsFor(s, all)]));
}
const look = () => { m.seenAt.clear(); for (const s of m.fighters.keys()) m.snapshotFor(s); };
/** [0] and [1] stand together in the hall, everyone else far away in the server room. */
beforeEach(() => {
  m = new Match({ map, seed: 4, spies: 1, test: { form: "quiz" }, out: { task() {} }, participants: Array.from({ length: 6 }, (_, slot) => ({ slot, name: `P${slot}`, profession: professionIds[slot]! })) });
  spy = [...m.fighters.values()].find((x: any) => x.spy).slot;
  crew = [...m.fighters.keys()].filter((s: number) => s !== spy);
  put(crew[0]!, -28, 19); put(crew[1]!, -26.5, 19);
  [...crew.slice(2), spy].forEach((s, i) => put(s, 55 + i, 10));
  look();
});

describe("what happens to a person", () => {
  it("falling is told to them and to those who see it, to nobody else", () => {
    m.hurtPlayer(f(crew[0]!), 999, null);
    const got = step(), about = (s: number) => got.get(s)!.filter((e) => ["hurt", "downed"].includes(e.type)).length;
    expect(crew.map(about)).toEqual([2, 2, 0, 0, 0]);
    expect(about(spy)).toBe(0);
  });
  it("neither does the snapshot tell it: no health, and nothing about someone out of sight", () => {
    f(crew[1]!).hp = 37;
    m.hurtPlayer(f(crew[0]!), 999, null);
    look();
    const near = m.snapshotFor(crew[1]!).others, far = m.snapshotFor(crew[2]!).others;
    expect(near.map((o: number[]) => o[0])).toEqual([crew[0]]);
    expect(near[0][6] & EntityFlag.Downed).toBeTruthy(); // their body lies there
    expect(far.some((o: number[]) => [crew[0], crew[1]].includes(o[0]!))).toBe(false);
    for (const s of m.fighters.keys()) for (const o of m.snapshotFor(s).others) expect([o.length, o[8]]).toEqual([9, 0]);
  });
  it("death and rescue: only who is there", () => {
    m.hurtPlayer(f(crew[0]!), 999, null); step(); look();
    f(crew[0]!).downedTicks = cfg.downedTime * TICK_RATE - 1;
    const died = step();
    expect([...died].filter(([, e]) => e.some((x) => x.type === "ghost")).map(([s]) => s).sort()).toEqual([crew[0], crew[1]].sort());
    const revived: MatchEvent[] = [{ type: "revived", slot: crew[2]!, by: crew[3]! }];
    expect(crew.map((s) => m.eventsFor(s, revived).length)).toEqual([1, 0, 1, 1, 1]); // crew[0] is a ghost by now
  });
  it("a call for help has a place and no name, and reaches only those nearby", () => {
    const help: MatchEvent[] = [{ type: "help", pos: { x: -28, y: 0, z: 19 } }];
    expect(JSON.stringify(help)).not.toContain("slot");
    expect(crew.map((s) => m.eventsFor(s, help).length)).toEqual([1, 1, 0, 0, 0]);
  });
});

describe("other secrets", () => {
  it("the state of the match is the same for the living whether someone else is alive, down or dead", () => {
    const seen = () => JSON.stringify([crew[2]!, spy].map((s) => m.stateFor(s)));
    const before = seen();
    f(crew[0]!).status = "downed"; expect(seen()).toBe(before);
    f(crew[0]!).status = "ghost"; expect(seen()).toBe(before);
  });
  it("shots and blows of the boss are not reported across the map", () => {
    const here = { x: -28, y: 1, z: 19 }, there = { x: 60, y: 1, z: 10 };
    const events: MatchEvent[] = [{ type: "shot", from: here, to: here }, { type: "bossAttack", attack: "slam", pos: there }, { type: "swing", slot: crew[1]! }];
    expect(m.eventsFor(crew[0]!, events).map((e: MatchEvent) => e.type)).toEqual(["shot", "swing"]);
    expect(m.eventsFor(crew[2]!, events).map((e: MatchEvent) => e.type)).toEqual(["bossAttack"]);
  });
  it("the awakening names only spies in sight to the crew, and all of them to spies", () => {
    const e: MatchEvent[] = [{ type: "awakening", slots: [spy] }];
    expect(m.eventsFor(crew[0]!, e)).toEqual([{ type: "awakening", slots: [] }]);
    expect(m.eventsFor(crew[2]!, e)).toEqual(e);
    expect(m.eventsFor(spy, e)).toEqual(e);
  });
  it("marking or voting for someone dead is not refused", () => {
    f(crew[0]!).status = "ghost"; m.released = true; f(spy).ready.mark = 0;
    expect(m.spyAct(spy, { kind: "mark", slot: crew[0] })).toBeNull();
    step();
    expect(m.sabotage.marks).toEqual([]);
  });
});
