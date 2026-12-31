import { beforeEach, describe, expect, it } from "vitest";
import { Button, TICK_RATE, matchConfig as cfg, officeMap as map, professionIds, type MatchEvent, type MoveInput } from "@its/shared";
import { Match } from "../src/match/Match.ts";

let m: any, events: MatchEvent[], seq: number, spy: number, crew: number[];
function make(players: number, spies: number | null = null, seed = 4) {
  events = []; seq = 0;
  m = new Match({ map, seed, spies, test: { form: "quiz" }, out: { task() {} }, participants: Array.from({ length: players }, (_, slot) => ({ slot, name: `P${slot}`, profession: professionIds[slot % 8]! })) });
  spy = [...m.fighters.values()].find((x: any) => x.spy)?.slot ?? -1;
  crew = [...m.fighters.values()].filter((x: any) => !x.spy).map((x: any) => x.slot);
}
const f = (s: number) => m.fighters.get(s);
const put = (s: number, x: number, z: number, y = 0) => { f(s).state.pos = { x, y, z }; };
function run(seconds: number, inputs: Record<number, Partial<MoveInput>> = {}) {
  for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) {
    seq++;
    for (const [s, p] of Object.entries(inputs)) m.pushInputs(Number(s), [{ seq, moveX: 0, moveZ: 0, yaw: 0, pitch: 0, buttons: 0, ...p }]);
    m.update(() => 0);
    events.push(...m.takeEvents());
  }
}
const count = (type: string) => events.filter((e) => e.type === type).length;
beforeEach(() => make(5));

describe("roles", () => {
  it("follow the approved numbers and are spread over all seats", () => {
    for (const [n, want] of [[2, 0], [5, 1], [7, 1], [8, 2], [11, 2], [12, 3], [15, 3]] as const) {
      make(n);
      expect([...m.fighters.values()].filter((x: any) => x.spy)).toHaveLength(want);
    }
    const seats = new Set(Array.from({ length: 60 }, (_, i) => { make(5, null, i); return spy; }));
    expect(seats.size).toBe(5);
  });
  it("are told only to spies, who also learn each other's real profession, and to ghosts", () => {
    make(8);
    const spies = [...m.fighters.values()].filter((x: any) => x.spy).map((x: any) => x.slot);
    const own = m.stateFor(spies[0]);
    expect(own).toMatchObject({ role: "spy", spies: [{ slot: spies[1], profession: professionIds[spies[1]! % 8] }] });
    expect(own.sabotage).not.toBeNull();
    expect(m.stateFor(crew[0]!)).toMatchObject({ role: "crew", spies: [], sabotage: null });
    // Crew members cannot tell any two others apart by what they receive.
    expect(JSON.stringify([m.stateFor(crew[0]!), m.snapshotFor(crew[0]!)])).not.toContain('"spy"');
    f(crew[0]!).status = "ghost";
    expect(m.stateFor(crew[0]!).spies).toEqual(spies.map((slot: number) => ({ slot, profession: null })));
  });
  it("a standing spy does not save the crew", () => {
    for (const s of crew) m.hurtPlayer(f(s), 999, null);
    run(0.1);
    expect(m.result).toMatchObject({ winner: "boss", reason: "all_down" });
    expect(m.result.players.filter((p: any) => p.spy)).toHaveLength(1);
  });
});

describe("sabotage", () => {
  it("is refused to the crew and has cooldowns", () => {
    m.released = true;
    expect(m.spyAct(crew[0]!, { kind: "blackout" })).toBe("invalid");
    expect(m.spyAct(spy, { kind: "blackout" })).toBeNull();
    expect(m.spyAct(spy, { kind: "blackout" })).toBe("not_ready_yet");
    expect(m.stateFor(spy).sabotage.blackout).toBe(cfg.spy.blackout.cooldown * 1000);
  });
  it("a jammed device breaks after a delay, blocks its tasks and is repaired by holding E", () => {
    const task = m.stateFor(crew[0]!).tasks.find((t: any) => t.kind === "main" && map.stations[t.station]!.pos.y < 3);
    const s = map.stations[task.station]!.pos;
    // A free place next to the device.
    let spot: [number, number] | null = null;
    for (let a = 0; a < 63 && !spot; a++) { put(spy, s.x + Math.sin(a / 10) * 1.3, s.z + Math.cos(a / 10) * 1.3); if (m.nearStation(f(spy), task.station, 1.6)) spot = [f(spy).state.pos.x, f(spy).state.pos.z]; }
    expect(m.spyAct(spy, { kind: "jam" })).toBeNull();
    put(spy, -25, -18);
    run(cfg.spy.jam.delay - 0.2);
    expect(count("broken")).toBe(0);
    run(0.4);
    const broken = m.stateFor(crew[0]!).broken[0];
    expect(count("broken")).toBe(1);
    expect(JSON.stringify(events)).not.toContain(`"slot":${spy}`); // nobody is named
    put(crew[0]!, ...spot!);
    const there = m.stateFor(crew[0]!).tasks.find((t: any) => t.station === broken);
    if (there) expect(m.openTask(crew[0]!, there.id)).toBe("broken");
    run(cfg.repairTime - 0.3, { [crew[0]!]: { buttons: Button.Interact } });
    expect(m.stateFor(crew[0]!).broken).toEqual([broken]);
    run(0.5, { [crew[0]!]: { buttons: Button.Interact } });
    expect(m.stateFor(crew[0]!).broken).toEqual([]);
    expect(count("repaired")).toBe(1);
  });
  it("without power tasks close and cannot be opened; anyone can switch it on again at the main switch", () => {
    const id = m.stateFor(crew[0]!).tasks[0].id, st = m.tasks.station(id), s = map.stations[st]!.pos;
    m.tasks.open({ slot: crew[0], topic: "code" }, id, 0);
    m.spyAct(spy, { kind: "blackout" });
    run(0.1);
    expect(m.tasks.openTask(crew[0])).toBeNull();
    expect(m.powered(st)).toBe(false);
    expect(m.toggleSwitch(crew[0]!, 0)).toBe("too_far");
    put(crew[0]!, 28.8, -10);
    expect(m.toggleSwitch(crew[0]!, 0)).toBeNull();
    expect(m.powered(st)).toBe(true);
    expect(s).toBeDefined();
    // A zone switch affects only its own zone.
    put(crew[1]!, -15, -4);
    expect(m.toggleSwitch(crew[1]!, 5)).toBeNull();
    expect([m.powered(0), m.powered(2)]).toEqual([false, true]);
  });
  it("a mark sends the boss near the target now and then, never exactly there", () => {
    expect(m.spyAct(spy, { kind: "mark", slot: crew[0] })).toBe("not_ready_yet"); // no boss yet
    m.released = true;
    expect(m.spyAct(spy, { kind: "mark", slot: spy })).toBe("invalid");
    put(crew[0]!, -25, 14);
    const hints: any[] = [];
    m.boss.investigate = (p: any, error: number) => hints.push([{ ...p }, error]);
    expect(m.spyAct(spy, { kind: "mark", slot: crew[0] })).toBeNull();
    run(cfg.spy.mark.time + 5);
    expect(hints).toHaveLength(cfg.spy.mark.time / cfg.spy.mark.every);
    expect(hints[0][1]).toBe(cfg.spy.mark.error);
  });
  it("smoke hides players from the boss", () => {
    m.released = true; m.boss.pos = { x: 20.25, y: 0, z: 12.5 };
    const at = { slot: 0, pos: { x: 20.25, y: 0, z: 4 }, crouched: false };
    expect(m.boss.sees(at)).toBe(true);
    m.smokes.push({ pos: { x: 20.25, y: 1.2, z: 8 }, until: 1e9 });
    expect(m.boss.sees(at)).toBe(false);
  });
});

describe("what the server tells", () => {
  const sees = (a: number, b: number) => { m.seenAt.clear(); return m.snapshotFor(a).others.some((o: any) => o[0] === b); };
  it("hides players and the boss behind walls", () => {
    const [a, b] = crew as [number, number];
    put(a, -20, 0); put(b, 5, 0); expect(sees(a, b)).toBe(true);
    put(b, 20, 15); expect(sees(a, b)).toBe(false);
    m.released = true; m.boss.pos = { x: 20.25, y: 0, z: 12.5 };
    expect(m.snapshotFor(a).boss).toMatchObject({ hp: m.boss.hp, at: null });
    put(a, 20.25, 5); m.seenAt.clear();
    expect(m.snapshotFor(a).boss.at).not.toBeNull();
  });
  it("shows someone before they step around a corner, and a moment after they vanish", () => {
    const [a, b] = crew as [number, number];
    put(a, 1, -2); put(b, 3.6, 5); // beside the meeting room door
    expect(sees(a, b)).toBe(false);
    f(b).state.vel = { x: -4, y: 0, z: 0 };
    put(b, 3.1, 5);
    expect(sees(a, b)).toBe(true);
    f(b).state.vel = { x: 0, y: 0, z: 0 }; put(b, -20, 15);
    m.clock += 6; expect(m.snapshotFor(a).others.some((o: any) => o[0] === b)).toBe(true);
    m.clock += 20; expect(m.snapshotFor(a).others.some((o: any) => o[0] === b)).toBe(false);
  });
  it("does not tell where someone fell", () => {
    const [a, b] = crew as [number, number];
    put(a, -20, 0); put(b, 20, 15); m.hurtPlayer(f(b), 999, null);
    expect(sees(a, b)).toBe(false);
    put(a, 19, 15);
    expect(sees(a, b)).toBe(true); // whoever comes near finds them
  });
});

describe("meetings", () => {
  const call = (s: number) => { put(s, 0, 14.2); return m.callMeeting(s); };
  beforeEach(() => { m.tick = cfg.meeting.notBefore * TICK_RATE; });
  it("need the button, once per player, not at once after another", () => {
    put(crew[0]!, -20, 0);
    expect(m.callMeeting(crew[0]!)).toBe("too_far");
    expect(call(crew[0]!)).toBeNull();
    expect(call(crew[1]!)).toBe("invalid");
    for (const s of [...crew, spy]) m.vote(s, null);
    run(0.1);
    expect(m.inMeeting).toBe(false);
    expect(call(crew[0]!)).toBe("used");
    expect(call(crew[1]!)).toBe("not_ready_yet");
    make(5); expect(call(crew[0]!)).toBe("not_ready_yet"); // too early in the match
  });
  it("stop the match clock, movement, the boss and the downed countdown", () => {
    m.released = true; m.hurtPlayer(f(crew[1]!), 999, null);
    call(crew[0]!);
    const left = m.timeLeftMs, boss = { ...m.boss.pos }, pos = { ...f(crew[0]!).state.pos };
    run(20, { [crew[0]!]: { moveZ: 1, buttons: Button.Attack } });
    expect(m.timeLeftMs).toBe(left);
    expect(m.boss.pos).toEqual(boss);
    expect(f(crew[0]!).state.pos.z).toBeCloseTo(pos.z);
    expect(f(crew[1]!).downedTicks).toBe(0);
    expect(m.snapshotFor(crew[0]!).ack).toBeGreaterThan(0);
    run(cfg.meeting.time - 19.9);
    expect(m.inMeeting).toBe(false);
    expect([f(crew[0]!).state.immobile, f(crew[1]!).state.immobile]).toEqual([false, true]);
  });
  it("send the most voted player out; neither the votes nor the side are told", () => {
    call(crew[0]!);
    for (const s of crew.slice(0, 3)) expect(m.vote(s, spy)).toBeNull();
    expect(m.vote(crew[0]!, null)).toBe("used");
    const view = m.stateFor(crew[3]!).meeting;
    expect(view).toEqual({ by: crew[0], endsInMs: expect.any(Number), members: [0, 1, 2, 3, 4], canVote: true, voted: false });
    expect(m.stateFor(crew[0]!).meeting.voted).toBe(true);
    m.vote(crew[3]!, crew[0]); m.vote(spy, crew[0]);
    run(0.1);
    expect(events.find((e) => e.type === "meetingEnd")).toEqual({ type: "meetingEnd", out: spy, spy: null });
    expect(f(spy).status).toBe("ghost");
    expect(m.spyAct(spy, { kind: "blackout" })).toBe("invalid");
    expect(m.result).toBeNull(); // the boss is still there
  });
  it("send nobody out on a tie", () => {
    call(crew[0]!);
    m.vote(crew[0]!, crew[1]); m.vote(crew[1]!, crew[0]); m.vote(crew[2]!, null);
    run(cfg.meeting.time + 0.1);
    expect(events.find((e) => e.type === "meetingEnd")).toMatchObject({ out: null });
  });
  it("never show who is dead: they stay on the list and can be voted for", () => {
    f(crew[3]!).status = "ghost";
    call(crew[0]!);
    expect(m.stateFor(crew[0]!).meeting.members).toEqual([0, 1, 2, 3, 4]);
    expect(m.stateFor(crew[3]!).meeting).toMatchObject({ canVote: false, voted: false });
    for (const s of [...crew.slice(0, 3), spy]) expect(m.vote(s, crew[3])).toBeNull();
    run(0.1); // everyone who can vote has
    expect(events.find((e) => e.type === "meetingEnd")).toMatchObject({ out: crew[3] });
  });
  it("the living can talk at any time, not too fast; ghosts only read", () => {
    expect(m.chat(crew[0]!, "hi")).toBeNull();
    f(crew[3]!).status = "ghost";
    call(crew[0]!);
    expect(m.chat(crew[1]!, "a")).toBeNull();
    expect(m.chat(crew[1]!, "b")).toBe("rate_limited");
    expect(m.chat(crew[3]!, "boo")).toBe("invalid");
    expect(m.vote(crew[3]!, null)).toBe("invalid");
    run(0.1);
    expect(count("chat")).toBe(2);
    for (const s of [...crew, spy]) expect(m.eventsFor(s, events)).toContainEqual({ type: "chat", slot: crew[0], text: "hi" });
  });
});
