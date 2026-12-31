import { beforeEach, describe, expect, it } from "vitest";
import { Button, Rng, TICK_RATE, duties, dutyIds, matchConfig as cfg, movementConfig, officeMap as map, professionIds, type DutyId, type MatchEvent, type MoveInput } from "@its/shared";
import { schemas } from "@its/shared/schemas";
import { dealDuties } from "../src/match/Duties.ts";
import { Match } from "../src/match/Match.ts";

const D = cfg.duties;
let m: any, events: MatchEvent[], seq: number;
function make(players = 4, spies = 0, seed = 7) {
  events = []; seq = 0;
  m = new Match({ map, seed, spies, out: { task() {} }, participants: Array.from({ length: players }, (_, slot) => ({ slot, name: `P${slot}`, profession: professionIds[slot % 8]! })) });
}
const f = (s: number) => m.fighters.get(s);
const put = (s: number, x: number, z: number, y = 0) => { f(s).state = { ...f(s).state, pos: { x, y, z }, vel: { x: 0, y: 0, z: 0 } }; f(s).history = []; };
/** Everyone has a duty without an effect here, except the one given. */
const only = (slot: number, id: DutyId) => { for (const o of m.fighters.values()) o.duty = { id: o.slot === slot ? id : "speaker", charges: id === "detective" && o.slot === slot ? D.detective.uses : 0 }; };
function run(seconds: number, inputs: Record<number, Partial<MoveInput>> = {}) {
  for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) {
    seq++;
    for (const [s, p] of Object.entries(inputs)) m.pushInputs(Number(s), [{ seq, moveX: 0, moveZ: 0, yaw: 0, pitch: 0, buttons: 0, ...p }]);
    m.update(() => 0);
    events.push(...m.takeEvents());
  }
}
const down = (s: number) => m.hurtPlayer(f(s), 999, null);
const E = { buttons: Button.Interact };
/** The boss is out, stands still and does nothing by itself. Spies have changed. */
function fight(players = 4, spies = 0) {
  make(players, spies);
  for (const s of m.fighters.keys()) put(s, -28 + s * 1.4, 19);
  m.release("test");
  run(cfg.containment.cinematic + 0.1);
  m.introUntil = 0;
  for (const o of m.fighters.values()) if (o.awake) Object.assign(o.awake, { heldUntil: 0, safeUntil: 0 });
  Object.assign(m.boss, { action: "patrol", shield: 0 });
}
const spyOf = () => [...m.fighters.values()].find((x: any) => x.spy) as any;
const hit = (slot: number, by: number | null, amount = 10) => { f(slot).hp = 100; f(slot).status = "alive"; m.hurtPlayer(f(slot), amount, by === null ? null : f(by)); return 100 - f(slot).hp; };
const hitBoss = (by: number, action = "patrol") => { m.boss.action = action; const before = m.boss.hp; m.hurtBoss(10, f(by)); return before - m.boss.hp; };

beforeEach(() => make());

describe("dealing and beginning", () => {
  it("deals three different ones, always something for the time before the escape and something for after it", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 300; seed++) {
      const offer = dealDuties(new Rng(seed));
      expect(new Set(offer).size).toBe(3);
      expect(new Set(offer.map((d) => duties[d].best)).size).toBe(2);
      for (const d of offer) seen.add(d);
    }
    expect(seen.size).toBe(dutyIds.length);
  });
  it("starts with what was chosen in the hall and all its uses, for either side, and offers nothing", () => {
    const pick = (d: DutyId[], spies: number) => { m = new Match({ map, seed: 5, spies, out: { task() {} }, participants: d.map((duty, slot) => ({ slot, name: `P${slot}`, profession: professionIds[slot]!, duty })) }); };
    pick([...dutyIds], 3);
    dutyIds.forEach((id, slot) => expect(m.stateFor(slot).duty).toEqual({ id, charges: id === "detective" ? D.detective.uses : 0 }));
    expect([...m.fighters.values()].filter((x: any) => x.spy)).toHaveLength(3);
  });
  it("has no say in who becomes a spy, nor in tasks and items", () => {
    const facts = (duty: DutyId) => { m = new Match({ map, seed: 43, sideSeed: 9, out: { task() {} }, participants: Array.from({ length: 6 }, (_, slot) => ({ slot, name: "", profession: professionIds[slot]!, duty })) }); return JSON.stringify([m.tasks.viewFor(0), [...m.loot.values()], [...m.fighters.values()].map((x: any) => x.spy)]); };
    expect(facts("medic")).toBe(facts("detective"));
  });
  it("takes spies from their own number, not from the one that places the items everyone sees", () => {
    const run = (sideSeed: number) => { m = new Match({ map, seed: 43, sideSeed, spies: 1, out: { task() {} }, participants: Array.from({ length: 8 }, (_, slot) => ({ slot, name: "", profession: professionIds[slot]! })) }); return { spy: spyOf().slot, loot: JSON.stringify([...m.loot.values()]) }; };
    const all = Array.from({ length: 40 }, (_, i) => run(i));
    expect(new Set(all.map((x) => x.loot)).size).toBe(1);
    expect(new Set(all.map((x) => x.spy)).size).toBeGreaterThan(4);
  });
  it("is told to nobody else, not even to spies and ghosts, until the result", () => {
    make(5, 2);
    only(0, "detective");
    f(1).status = "ghost";
    for (const s of [1, 2, 3, 4]) {
      const sent = JSON.stringify([m.stateFor(s), m.snapshotFor(s)]);
      expect(sent).not.toContain("detective");
      expect(sent.match(/"speaker"/g)).toHaveLength(1); // only their own
    }
    m.finish("crew", "tasks");
    expect(m.result.players.find((p: any) => p.slot === 0).duty).toBe("detective");
  });
  it("checks what a client sends, and knows no way to choose during a match", () => {
    expect(schemas["room:duty"].safeParse({ duty: "medic" }).success).toBe(true);
    for (const bad of [{}, { duty: "boss" }, { duty: null }, { duty: "medic", offer: ["medic"] }]) expect(schemas["room:duty"].safeParse(bad).success).toBe(false);
    expect("duty:choose" in schemas).toBe(false);
    expect(schemas["duty:use"].safeParse({ slot: 1 }).success).toBe(false);
  });
});

describe("for a spy before the awakening", () => {
  it("medic, tough, speaker and detective are worth the same", () => {
    make(5, 2); const spy = spyOf().slot, [a] = [...m.fighters.values()].filter((x: any) => !x.spy).map((x: any) => x.slot), other = [...m.fighters.values()].find((x: any) => x.spy && x.slot !== spy)! as any;
    only(spy, "medic"); put(a, -10, 0); put(spy, -10, 1.2); down(a);
    run(D.medic.reviveTime + 0.1, { [spy]: E });
    expect(f(a)).toMatchObject({ status: "alive", hp: D.medic.revivedHp });
    only(spy, "speaker");
    expect(m.stateFor(spy).meetingsLeft).toBe(D.speaker.meetings);
    only(spy, "detective"); for (const o of m.fighters.keys()) put(o, -28, 14 + o); put(spy, -10, 0); put(other.slot, -10, 1);
    expect(m.useDuty(spy)).toBeNull();
    expect(m.stateFor(spy).notes.at(-1)).toMatchObject({ kind: "profession", slot: other.slot });
    only(spy, "tough"); down(spy); run(cfg.downedTime + 0.2);
    expect(f(spy).status).toBe("downed");
    run(D.tough.downedTime - cfg.downedTime);
    expect(f(spy).status).toBe("ghost");
  });
  it("an awakened medic saves other spies as quickly, and nobody of the crew", () => {
    fight(6, 2); const spy = spyOf(), other = [...m.fighters.values()].find((x: any) => x.spy && x !== spy) as any, a = [...m.fighters.values()].find((x: any) => !x.spy) as any;
    only(spy.slot, "medic"); put(spy.slot, -10, 0); put(a.slot, -10, 1);
    m.released = false; // the boss stays out of this
    a.status = "downed"; run(D.medic.reviveTime + 0.2, { [spy.slot]: E });
    expect(a.status).toBe("downed");
    put(a.slot, -28, 19); put(other.slot, -10, 1); other.status = "downed";
    run(D.medic.reviveTime + 0.2, { [spy.slot]: E });
    expect(other).toMatchObject({ status: "alive", hp: D.medic.revivedHp });
  });
});

describe("effects", () => {
  it("medic: 3 s and 50 health; a kit stays at 2 s", () => {
    only(1, "medic"); put(0, -10, 0); put(1, -10, 1.2); down(0);
    run(D.medic.reviveTime - 0.2, { 1: E });
    expect(f(0).status).toBe("downed");
    run(0.3, { 1: E });
    expect(f(0)).toMatchObject({ status: "alive", hp: D.medic.revivedHp });
    down(0); f(1).item = "reviveKit"; run(0.1, { 1: {} });
    run(cfg.reviveTimeWithKit - 0.2, { 1: E });
    expect(f(0).status).toBe("downed");
    run(0.3, { 1: E });
    expect(f(0).status).toBe("alive");
  });
  it("tough: 70 s on the ground, and the screen says so", () => {
    only(0, "tough"); down(0); down(1); run(cfg.downedTime + 0.2);
    expect(f(1).status).toBe("ghost");
    expect(m.snapshotFor(0).me).toMatchObject({ status: "downed", downedLeft: D.tough.downedTime - cfg.downedTime });
    run(D.tough.downedTime - cfg.downedTime);
    expect(f(0).status).toBe("ghost");
  });
  it("scout: sprints 30% longer, and is heard half as far when running only", () => {
    only(0, "scout"); put(0, -28, 19); put(1, -28, 18);
    const go = { moveZ: 1, buttons: Button.Sprint };
    run(1 / TICK_RATE, { 0: go, 1: go });
    const s = f(0).state;
    expect((1 - s.stamina) * D.scout.endurance).toBeCloseTo(1 - f(1).state.stamina, 5);
    expect(1 / (1 - s.stamina) / TICK_RATE).toBeCloseTo(movementConfig.sprintDuration * D.scout.endurance, 3);
    const heard: [number, number][] = [];
    m.released = true; m.boss.update = () => null;
    put(0, -10, 0); put(1, -10, -6);
    m.boss.hear = (p: { z: number }, r: number) => { heard.push([p.z > -3 ? 0 : 1, r]); };
    run(1, { 0: { ...go, moveZ: 0, moveX: 1 }, 1: { ...go, moveZ: 0, moveX: 1 } });
    expect(heard.filter(([w]) => w === 0).at(-1)![1]).toBe(cfg.boss.noise.sprint / 2);
    expect(heard.filter(([w]) => w === 1).at(-1)![1]).toBe(cfg.boss.noise.sprint);
    heard.length = 0;
    run(1, { 0: { moveX: -1 } });
    expect(heard.filter(([w]) => w === 0).at(-1)![1]).toBe(cfg.boss.noise.walk);
  });
  it("supply: a medkit heals 20 more", () => {
    only(0, "supply"); put(0, -28, 19); put(1, -20, 19);
    for (const s of [0, 1]) { f(s).hp = 10; f(s).item = "medkit"; }
    run(0.1, { 0: { buttons: Button.UseItem }, 1: { buttons: Button.UseItem } });
    expect(f(0).hp).toBe(10 + cfg.medkitHp + D.supply.medkit);
    expect(f(1).hp).toBe(10 + cfg.medkitHp);
  });
  it("speaker: two meetings; everyone else one", () => {
    only(0, "speaker"); f(1).duty.id = "tough";
    const p = map.meetingPoint;
    for (const s of [0, 1]) put(s, p.x + 0.8, p.z);
    m.tick = m.nextMeeting;
    const meet = (s: number) => { const e = m.callMeeting(s); if (!e) { for (const o of m.fighters.keys()) m.vote(o, null); run(0.1); m.tick = m.nextMeeting; } return e; };
    expect(m.stateFor(0).meetingsLeft).toBe(2);
    expect([meet(0), meet(0), meet(0)]).toEqual([null, null, "used"]);
    expect([meet(1), meet(1)]).toEqual([null, "used"]);
    expect(m.stateFor(0).meetingsLeft).toBe(0);
  });
  it("detective: once, the nearest person in reach, true profession, and only the detective knows", () => {
    only(0, "detective"); put(0, -10, 0); put(1, -28, 18); put(2, -28, 17); put(3, -28, 19);
    expect(m.useDuty(0)).toBe("no_target");
    expect(f(0).duty.charges).toBe(1); // a miss costs nothing
    put(1, -10, 1.8); put(2, -9, 0);
    expect(m.useDuty(1)).toBe("invalid");
    expect(m.useDuty(0)).toBeNull();
    expect(m.stateFor(0).notes.at(-1)).toMatchObject({ kind: "profession", slot: 2, profession: professionIds[2] });
    expect(m.stateFor(2).notes).toEqual([]);
    expect(m.takeEvents()).toEqual([]);
    expect(m.useDuty(0)).toBe("used");
  });
  it("detective: not through a wall, on the ground, or in a meeting", () => {
    only(0, "detective");
    const wall = map.boxes.find((b) => b.surface === "wall" && b.max.x - b.min.x < 0.5 && b.max.z - b.min.z > 3 && b.min.y < 0.1)!;
    const z = (wall.min.z + wall.max.z) / 2, x = (wall.min.x + wall.max.x) / 2;
    put(1, -28, 19); put(2, -28, 18); put(3, -28, 17);
    put(0, x - 0.8, z); put(1, x + 0.8, z);
    expect(m.useDuty(0)).toBe("no_target");
    put(1, x - 0.8, z + 0.8);
    m.meeting = {}; expect(m.useDuty(0)).toBe("invalid"); m.meeting = null;
    down(0); expect(m.useDuty(0)).toBe("invalid");
  });
});

describe("in the fight", () => {
  it("guard: others within 4 m take 20% less from the boss; not the guard, not further away, not from players", () => {
    fight(); only(0, "guard"); put(0, -10, 0); put(1, -10, D.guard.range - 0.2); put(2, -10, D.guard.range + 0.4);
    expect(hit(1, null)).toBeCloseTo(8);
    expect(hit(2, null)).toBe(10);
    expect(hit(0, null)).toBe(10);
    expect(hit(1, 2)).toBe(10);
    f(2).duty.id = "guard"; put(2, -10, 1);
    expect(hit(1, null)).toBeCloseTo(8); // two are no better than one
    f(2).status = f(0).status = "downed";
    expect(hit(1, null)).toBe(10);
  });
  it("hunter: 25% more while the boss is stunned or rests", () => {
    fight(); only(0, "hunter");
    const normal = hitBoss(0);
    expect(hitBoss(1, "recover")).toBeCloseTo(normal);
    for (const a of ["recover", "stunned"]) expect(hitBoss(0, a)).toBeCloseTo(normal * 1.25);
    expect(hitBoss(0, "chase")).toBeCloseTo(normal);
  });
  it("an awakened guard covers the boss and other spies, never the crew", () => {
    fight(6, 2); const spy = spyOf(), other = [...m.fighters.values()].find((x: any) => x.spy && x !== spy) as any;
    const [a, b] = [...m.fighters.values()].filter((x: any) => !x.spy).map((x: any) => x.slot);
    only(spy.slot, "guard"); put(spy.slot, 0, 0); Object.assign(m.boss.pos, { x: 12, z: 0, y: 0 });
    const far = hitBoss(a);
    m.boss.pos.x = 2;
    expect(hitBoss(a)).toBeCloseTo(far * 0.8);
    put(other.slot, 9, 0); const open = hit(other.slot, a);
    put(other.slot, 1, 1);
    expect(hit(other.slot, a)).toBeCloseTo(open * 0.8);
    put(b, 1, 0);
    expect(hit(b, null)).toBe(10);
    f(a).duty.id = "guard"; put(a, 2, 1); put(other.slot, 9, 0); put(spy.slot, 30, 0);
    expect(hitBoss(b)).toBeCloseTo(far); // a guard of the crew does not help the boss
  });
  it("an awakened hunter hits harder who was just revived or is weakened", () => {
    fight(5, 1); const spy = spyOf().slot, a = [...m.fighters.keys()].find((s: number) => s !== spy)!;
    only(spy, "hunter");
    const normal = hit(a, spy);
    f(a).revivedAt = m.tick - 10;
    expect(hit(a, spy)).toBeCloseTo(normal * 1.25);
    f(a).revivedAt = m.tick - D.hunter.fresh * TICK_RATE;
    expect(hit(a, spy)).toBeCloseTo(normal);
    m.awakening.weakened = () => true;
    expect(hit(a, spy)).toBeCloseTo(normal * 1.25);
  });
});
