import { beforeEach, describe, expect, it } from "vitest";
import { Button, EntityFlag, TICK_RATE, matchConfig as cfg, officeMap as map, professionIds, type MatchEvent, type MoveInput } from "@its/shared";
import { schemas } from "@its/shared/schemas";
import { Match } from "../src/match/Match.ts";

let m: any, events: MatchEvent[], seq: number, spy: number, a: number, b: number;
beforeEach(() => {
  events = []; seq = 0;
  m = new Match({ map, seed: 4, spies: 1, test: { form: "quiz" }, out: { task() {} }, participants: Array.from({ length: 5 }, (_, slot) => ({ slot, name: `P${slot}`, profession: professionIds[slot]! })) });
  const all = [...m.fighters.values()];
  spy = all.find((x: any) => x.spy).slot;
  [a, b] = all.filter((x: any) => !x.spy).map((x: any) => x.slot);
  put(a, -28.8, -17);
});
const f = (s: number) => m.fighters.get(s);
const put = (s: number, x: number, z: number, y = 0) => { f(s).state.pos = { x, y, z }; };
const cam = (name: string) => map.cameras.find((c) => c.name === name)!.id;
const sees = (who: number, whom: number) => { m.seenAt.clear(); return m.snapshotFor(who).others.some((o: any) => o[0] === whom); };
const watching = (s: number) => m.snapshotFor(s).me.cctv;
function run(seconds: number, inputs: Record<number, Partial<MoveInput>> = {}) {
  for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) {
    seq++;
    for (const [s, p] of Object.entries(inputs)) m.pushInputs(Number(s), [{ seq, moveX: 0, moveZ: 0, yaw: 0, pitch: 0, buttons: 0, ...p }]);
    m.update(() => 0);
    events.push(...m.takeEvents());
  }
}

describe("security cameras", () => {
  it("need a monitor within reach, with power", () => {
    expect(m.watchCamera(b, 0)).toBe("too_far");
    expect(m.watchCamera(a, 99)).toBe("invalid");
    expect(m.watchCamera(a, 0)).toBeNull();
    m.watchCamera(a, null);
    m.setPower("lobby", false);
    expect(m.watchCamera(a, 0)).toBe("no_power");
    put(b, -28.8, 14.5);
    expect(m.watchCamera(b, 0)).toBeNull(); // the second monitor still works
    expect(watching(b)).toMatchObject({ camera: 0, signal: "dark" });
  });
  it("show what is in the picture and nothing around the viewer", () => {
    put(b, 18.5, 4.8); put(spy, -27, -17); // the spy stands behind the viewer
    expect([sees(a, b), sees(a, spy)]).toEqual([false, true]);
    m.watchCamera(a, cam("Phòng máy chủ"));
    put(b, 27, 14);
    expect([sees(a, b), sees(a, spy)]).toEqual([true, false]);
    put(b, 0, 0); // another room
    expect(sees(a, b)).toBe(false);
    m.watchCamera(a, cam("Sảnh"));
    expect([sees(a, b), sees(a, spy)]).toEqual([false, true]);
    // Behind the camera's back, in the same zone.
    m.watchCamera(a, cam("Tầng lửng"));
    put(b, 10, -20);
    expect(sees(a, b)).toBe(false);
  });
  it("show the boss only inside the picture", () => {
    m.released = true;
    m.boss.pos = { x: 26, y: 0, z: 14 };
    expect(m.snapshotFor(a).boss.at).toBeNull();
    m.watchCamera(a, cam("Phòng máy chủ")); m.seenAt.clear();
    expect(m.snapshotFor(a).boss.at).not.toBeNull();
    m.watchCamera(a, cam("Nhà kho")); m.seenAt.clear();
    expect(m.snapshotFor(a).boss.at).toBeNull();
  });
  it("tell nothing without power or while covered", () => {
    m.watchCamera(a, cam("Phòng máy chủ"));
    put(b, 27, 14);
    m.setPower("server", false);
    expect([sees(a, b), watching(a).signal]).toEqual([false, "dark"]);
    m.setPower("server", true);
    put(spy, 14, 5);
    expect(m.spyAct(b, { kind: "cover" })).toBe("invalid");
    expect(m.spyAct(spy, { kind: "cover" })).toBeNull();
    expect([sees(a, b), watching(a).signal]).toEqual([false, "lost"]);
    expect(m.spyAct(spy, { kind: "cover" })).toBe("not_ready_yet");
    run(1);
    expect(events.filter((e) => e.type !== "power")).toEqual([]); // nobody is told
    m.watchCamera(a, cam("Sảnh"));
    expect(watching(a).signal).toBe("ok"); // other zones go on
    m.watchCamera(a, cam("Phòng máy chủ"));
    run(cfg.spy.cover.time);
    expect([sees(a, b), watching(a).signal]).toEqual([true, "ok"]);
    expect(m.stateFor(spy).sabotage.cover).toBeGreaterThan(0);
  });
  it("cover both cameras of a zone, also the one on the mezzanine", () => {
    put(spy, 14, -6);
    m.spyAct(spy, { kind: "cover" });
    for (const [name, want] of [["Phòng kỹ thuật", "lost"], ["Tầng lửng", "lost"], ["Nhà kho", "ok"]] as const) { m.watchCamera(a, cam(name)); expect(watching(a).signal).toBe(want); }
  });
  it("keep the viewer still and busy, in sight of the others, until they stop", () => {
    put(b, -26, -17);
    f(a).weapon = "axe"; f(a).yaw = 1.57;
    m.watchCamera(a, 0);
    const from = { ...f(a).state.pos };
    run(1, { [a]: { moveZ: 1, yaw: 1.57, buttons: Button.Attack | Button.Interact } });
    expect(f(a).state.pos.x).toBeCloseTo(from.x);
    expect([f(b).hp, events.length]).toEqual([cfg.maxHp, 0]);
    expect(m.snapshotFor(b).others.find((o: any) => o[0] === a)[6] & EntityFlag.Working).toBeTruthy();
    expect([m.openTask(a, 0), m.toggleSwitch(a, 0), m.callMeeting(a)]).toEqual(["invalid", "invalid", "invalid"]);
    m.watchCamera(a, null);
    run(0.5, { [a]: { moveZ: 1, yaw: 1.57 } });
    expect(f(a).state.pos.x).toBeGreaterThan(from.x + 0.5);
  });
  it("end when the monitor loses power, the viewer falls, a meeting begins or the page is reloaded", () => {
    m.watchCamera(a, 1); m.setPower(null, false); run(0.1);
    expect([watching(a), f(a).state.immobile]).toEqual([null, false]);
    m.setPower(null, true);
    m.watchCamera(a, 1); m.resetInput(a);
    expect([watching(a), f(a).state.immobile]).toEqual([null, false]);
    m.watchCamera(a, 1);
    m.tick = cfg.meeting.notBefore * TICK_RATE; put(b, 0, 14.2);
    expect(m.callMeeting(b)).toBeNull();
    expect([watching(a), f(a).state.immobile, m.watchCamera(a, 1)]).toEqual([null, true, "invalid"]);
    for (const s of m.fighters.keys()) m.vote(s, null);
    run(0.1);
    expect(f(a).state.immobile).toBe(false);
    m.watchCamera(a, 1); m.hurtPlayer(f(a), 999, null);
    expect([watching(a), f(a).state.immobile]).toEqual([null, true]);
    m.watchCamera(a, null);
    expect(f(a).state.immobile).toBe(true); // stopping does not get anyone up
  });
  it("requests are checked", () => {
    const ok = (p: unknown) => schemas["cctv:watch"].safeParse(p).success;
    expect([ok({ camera: 3 }), ok({ camera: null }), ok({ camera: -1 }), ok({ camera: 1.5 }), ok({}), ok({ camera: 1, x: 1 })]).toEqual([true, true, false, false, false, false]);
  });
});
