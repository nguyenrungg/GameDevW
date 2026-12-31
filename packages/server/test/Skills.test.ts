import { describe, expect, it } from "vitest";
import { Button, TICK_RATE, matchConfig as cfg, officeMap as map, professionIds, skills, spySkills, zoneAt, type MatchEvent, type MoveInput, type ProfessionId } from "@its/shared";
import { schemas } from "@its/shared/schemas";
import { Match } from "../src/match/Match.ts";

const k = cfg.skills;
/** Player 0 uses the skill, player 1 is an ordinary mate, player 2 the one spy when player 0 is not. */
let m: any, events: MatchEvent[], seq: number, closed: number[];
function make(profession: ProfessionId, spy = false, others: ProfessionId[] = ["support", "analyst", "network"]) {
  const participants = [profession, ...others].map((p, slot) => ({ slot, name: `P${slot}`, profession: p }));
  for (let seed = 1; ; seed++) {
    events = []; seq = 0; closed = [];
    m = new Match({ map, seed, spies: 1, test: { form: "quiz" }, out: { task() {} }, participants });
    if (f(spy ? 0 : 2).spy) break;
  }
  m.onTaskClosed((s: number) => closed.push(s));
}
const f = (s: number) => m.fighters.get(s);
const put = (s: number, x: number, z: number, y = 0) => { f(s).state.pos = { x, y, z }; };
const use = (s = 0, camera: number | null = null) => m.useSkill(s, camera);
const state = (s = 0) => m.stateFor(s);
const count = (type: string) => events.filter((e) => e.type === type).length;
function run(seconds: number, inputs: Record<number, Partial<MoveInput>> = {}) {
  for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) {
    seq++;
    for (const [s, p] of Object.entries(inputs)) m.pushInputs(Number(s), [{ seq, moveX: 0, moveZ: 0, yaw: 0, pitch: 0, buttons: 0, ...p }]);
    m.update(() => 0);
    events.push(...m.takeEvents());
  }
}
/** Puts a player on the ground right in front of a device. */
function stand(s: number, station: number) {
  const p = map.stations[station]!.pos;
  for (const r of [1.2, 0.9, 1.5]) for (let a = 0; a < 63; a++) {
    put(s, p.x + Math.sin(a / 10) * r, p.z + Math.cos(a / 10) * r, p.y > 3 ? p.y - 1.2 : 0);
    if (m.nearStation(f(s), station, 1.6)) return;
  }
  throw new Error(`no place at ${station}`);
}
const ground = map.stations.filter((s) => s.pos.y < 3);
const jamNow = (by: number, station: number) => { stand(by, station); f(by).ready.jam = 0; const e = m.spyAct(by, { kind: "jam" }); run(cfg.spy.jam.delay + 0.1); return e; };
const common = () => state().tasks.find((t: any) => t.kind !== "personal" && t.steps > 1 && map.stations[t.station]!.pos.y < 3);
/** One right answer to a common task, and the task window closed again. */
function progress(task: any, by = 1) {
  stand(by, task.station);
  expect(m.openTask(by, task.id)).toBeNull();
  expect(m.submitTask(by, task.id, 0, m.tasks.answer(task.id))).toEqual({ correct: true });
  m.closeTask(by);
}
const inspect = (s: number, station: number) => { stand(s, station); run(0.1, { [s]: {} }); run(cfg.inspectTime + 0.1, { [s]: { buttons: Button.Inspect } }); return state(s).notes.at(-1); };

describe("every skill", () => {
  it("has waiting time and uses; a refused one costs nothing", () => {
    make("security");
    put(0, 0, 0);
    expect(use()).toBe("no_target");
    expect(state().skill).toEqual({ readyInMs: 0, charges: k.security.charges, activeMs: 0, armed: false });
    stand(0, ground[0]!.id);
    expect(use()).toBeNull();
    expect(state().skill).toMatchObject({ readyInMs: k.security.cooldown * 1000, charges: k.security.charges - 1 });
    stand(0, ground[1]!.id);
    expect(use()).toBe("not_ready_yet");
    run(k.security.cooldown);
    expect(use()).toBeNull();
    f(0).skill = { ...f(0).skill, readyAt: 0, charges: 0 };
    stand(0, ground[2]!.id);
    expect(use()).toBe("no_charges");
  });
  it.each(professionIds)("%s: is refused to downed players, ghosts, strangers and in a meeting, for both factions", (p) => {
    for (const spy of [false, true]) {
      make(p, spy);
      expect(m.useSkill(9, 0)).toBe("invalid");
      for (const status of ["downed", "ghost"]) { f(0).status = status; expect(use(0, 0)).toBe("invalid"); }
      f(0).status = "alive";
      m.meeting = { by: 1, left: 100, votes: new Map() };
      expect(use(0, 0)).toBe("invalid");
      expect(state().skill?.charges).toBe(k[p].charges);
    }
  });
  it("accepts nothing but a camera from the client", () => {
    const s = schemas["skill:use"];
    expect(s.safeParse({}).success).toBe(true);
    expect(s.safeParse({ camera: 2 }).success).toBe(true);
    for (const bad of [{ spy: true }, { profession: "network" }, { station: 1 }, { camera: -1 }, { camera: 1.5 }, { camera: "1" }, { camera: 999 }]) expect(s.safeParse(bad).success, JSON.stringify(bad)).toBe(false);
  });
  it("has a Vietnamese text for each faction", () => {
    for (const p of professionIds) { expect(skills[p].about).not.toBe(spySkills[p].about); expect(skills[p].about.length).toBeLessThan(140); }
  });
});

describe("programmer", () => {
  it("shows the hint to the team and may answer again at once, but a wrong answer stays wrong", () => {
    make("programmer");
    expect(use()).toBe("no_target");
    const task = common();
    stand(0, task.station); stand(1, task.station);
    m.openTask(0, task.id);
    expect(use()).toBeNull();
    run(0.1);
    expect(events).toContainEqual({ type: "hint", title: task.title });
    const seen = () => state(1).tasks.find((t: any) => t.id === task.id);
    expect(seen().hint).toEqual(expect.any(String));
    expect(use()).toBe("not_ready_yet");
    for (let i = 0; i < 5; i++) expect(m.submitTask(0, task.id, 0, "no")).toEqual({ correct: false });
    expect(seen().step).toBe(0);
    expect(m.submitTask(0, task.id, 0, m.tasks.answer(task.id))).toEqual({ correct: true });
    // The next step is an ordinary one again.
    expect(seen()).toMatchObject({ step: 1, hint: null });
    m.submitTask(0, task.id, 1, "no");
    expect(m.submitTask(0, task.id, 1, "no")).toEqual({ error: "task_wait" });
  });
  it("gives nobody else the free retry, and keeps a personal task private", () => {
    make("programmer");
    const task = common();
    stand(0, task.station); stand(1, task.station);
    m.openTask(1, task.id); m.openTask(0, task.id); // the mate answers, the programmer reads along
    expect(use()).toBeNull();
    m.submitTask(1, task.id, 0, "no");
    expect(m.submitTask(1, task.id, 0, "no")).toEqual({ error: "task_wait" });
    make("programmer");
    const own = state().tasks.find((t: any) => t.kind === "personal");
    stand(0, own.station); m.openTask(0, own.id);
    expect(use()).toBeNull();
    run(0.1);
    expect(count("hint")).toBe(0);
  });
  it("as a spy takes one step back, never from an untouched or finished task", () => {
    make("programmer", true);
    const task = common();
    stand(0, task.station);
    expect(use()).toBe("no_target");
    progress(task);
    put(0, map.stations[task.station]!.pos.x > 0 ? -29 : 29, 0);
    expect(use()).toBe("no_target"); // too far away
    stand(0, task.station);
    const done = m.tasks.mainDone;
    expect(use()).toBeNull();
    expect(state().tasks[task.id].step).toBe(0);
    run(0.1);
    expect(events).toContainEqual({ type: "rollback", title: task.title, station: task.station });
    expect(m.tasks.mainDone).toBe(done);
    m.tasks.tasks[task.id].step = task.steps;
    f(0).skill.readyAt = 0;
    expect(use()).toBe("no_target");
    expect(state().tasks[task.id].step).toBe(task.steps);
  });
});

describe("network engineer", () => {
  const place = (task: any, d: number) => { const p = map.stations[task.station]!.pos; put(0, p.x + (p.x > 0 ? -d : d), p.z); };
  it("opens a task from up to 12 metres, which closes when they walk away", () => {
    make("network");
    const task = common();
    m.tasks.viewFor = ((view) => (s: number) => view.call(m.tasks, s).filter((t: any) => t.id === task.id))(m.tasks.viewFor);
    place(task, k.network.range + 0.5);
    expect(use()).toBe("no_target");
    place(task, k.network.range - 0.5);
    expect(m.openTask(0, task.id)).toBe("too_far"); // not without the skill
    expect(use()).toBeNull();
    run(1);
    expect(m.tasks.openTask(0)).toBe(task.id);
    expect(m.submitTask(0, task.id, 0, m.tasks.answer(task.id))).toEqual({ correct: true });
    place(task, k.network.range + 2);
    run(0.1);
    expect([m.tasks.openTask(0), closed]).toEqual([null, [0]]);
    place(task, k.network.range - 0.5);
    run(0.1);
    expect(m.openTask(0, task.id)).toBe("too_far");
  });
  it("cannot open a broken or unpowered terminal from afar", () => {
    make("network");
    const task = common();
    m.tasks.viewFor = ((view) => (s: number) => view.call(m.tasks, s).filter((t: any) => t.id === task.id))(m.tasks.viewFor);
    place(task, 6);
    m.broken.add(task.station);
    expect(use()).toBe("no_target");
    m.broken.clear(); m.setPower(null, false);
    expect(use()).toBe("no_target");
  });
  it("as a spy cuts off the zone for 15 seconds, except protected terminals", () => {
    make("network", true, ["security", "analyst", "support"]);
    const zone = (id: number) => zoneAt(map, map.stations[id]!.pos.x, map.stations[id]!.pos.z)!.id;
    const task = common(), here = map.stations.filter((s) => zone(s.id) === zone(task.station)).map((s) => s.id);
    stand(1, task.station); m.openTask(1, task.id);
    stand(0, task.station);
    expect(use()).toBeNull();
    expect(state(1).offline.sort()).toEqual(here.sort());
    run(0.1);
    expect(events).toContainEqual({ type: "offline", zone: zone(task.station) });
    expect(closed).toEqual([1]);
    expect(m.openTask(1, task.id)).toBe("offline");
    run(k.network.offline - 0.3);
    expect(m.openTask(1, task.id)).toBe("offline");
    run(0.3);
    expect(state(1).offline).toEqual([]);
    expect(m.openTask(1, task.id)).toBeNull();
    m.closeTask(1);
    expect(use(1)).toBeNull(); // the lock
    f(0).skill.readyAt = 0;
    expect(use()).toBe(here.length > 1 ? null : "no_target");
    expect(state(1).offline).not.toContain(task.station);
  });
});

describe("security engineer", () => {
  it("keeps sabotage away for the full 60 seconds, and not longer", () => {
    make("security", false, ["support", "programmer", "network"]);
    const task = common(), s = task.station;
    progress(task);
    stand(0, s);
    expect(use()).toBeNull();
    const until = m.tick + k.security.time * TICK_RATE;
    stand(2, s);
    expect(m.spyAct(2, { kind: "jam" })).toBe("protected");
    expect(f(2).ready.jam).toBe(0);
    expect(use(2)).toBe("protected"); // nor can the task be rolled back
    run(k.security.time - 0.1);
    expect(m.tick).toBeLessThan(until);
    expect(state(1).locked).toEqual([s]);
    expect(m.spyAct(2, { kind: "jam" })).toBe("protected");
    run(0.1);
    expect(state(1).locked).toEqual([]);
    expect(jamNow(2, s)).toBeNull();
    expect(state(1).broken).toEqual([s]);
  });
  it("stops sabotage that is already under way", () => {
    make("security");
    const s = ground[0]!.id;
    stand(0, s); stand(2, s);
    f(2).skill.armed = true;
    expect(m.spyAct(2, { kind: "jam" })).toBeNull();
    expect(use()).toBeNull();
    run(cfg.spy.jam.delay + 1);
    expect([state().broken, count("broken")]).toEqual([[], 0]);
    expect(state(2).skill.armed).toBe(true); // nothing was used up
  });
  it("as a spy leaves a lock that looks the same, protects nothing and is found out by inspection", () => {
    make("security", true, ["security", "analyst", "support"]);
    const s = ground[0]!.id, other = ground[1]!.id;
    stand(0, s); stand(1, other);
    expect(use()).toBeNull();
    expect(use(1)).toBeNull();
    expect(state(2).locked).toEqual([s, other].sort((a, b) => a - b));
    expect(JSON.stringify(state(2))).not.toMatch(/fake|real|mismatch|valid/); // nothing tells them apart
    expect(inspect(2, s)).toMatchObject({ kind: "inspection", station: s, lock: "mismatch" });
    expect(inspect(2, other)).toMatchObject({ lock: "valid" });
    expect(state(3).notes).toEqual([]); // only the one who looked knows
    expect(jamNow(0, s)).toBeNull();
    expect(state(2)).toMatchObject({ broken: [s], locked: [other] });
  });
  it("replaces a false lock by a genuine one, and the false one ends after 60 seconds too", () => {
    make("security", true, ["security", "analyst", "support"]);
    const s = ground[0]!.id;
    stand(0, s); stand(1, s);
    use();
    expect(use(1)).toBeNull();
    expect(m.spyAct(0, { kind: "jam" })).toBe("protected");
    make("security", true);
    stand(0, s); use();
    run(k.security.time - 0.1);
    expect(state(1).locked).toEqual([s]);
    run(0.1);
    expect(state(1).locked).toEqual([]);
  });
});

describe("technician", () => {
  it("repairs at once and for good", () => {
    make("technician");
    const s = ground[0]!.id;
    jamNow(2, s);
    put(0, 0, 0);
    expect(use()).toBe("no_target");
    stand(0, s);
    expect(use()).toBeNull();
    expect(state()).toMatchObject({ broken: [], unstable: [] });
    run(k.technician.holds + 5);
    expect([state().broken, count("repaired"), count("broken")]).toEqual([[], 1, 1]);
  });
  it("as a spy repairs for 20 seconds, with an odd sign meanwhile and nobody named", () => {
    make("technician", true, ["technician", "analyst", "support"]);
    const s = ground[0]!.id;
    m.breakDown(s, "analyst", false);
    stand(0, s);
    expect(use()).toBeNull();
    expect(state(1)).toMatchObject({ broken: [], unstable: [s] });
    expect(inspect(2, s)).toMatchObject({ repair: "loose" });
    run(k.technician.holds - cfg.inspectTime - 0.4);
    expect(state(1).broken).toEqual([]);
    run(0.3);
    expect(state(1)).toMatchObject({ broken: [s], unstable: [] });
    expect(count("broken")).toBe(2);
    expect(JSON.stringify(events)).not.toContain('"slot":0');
  });
  it("a technician of the crew makes a temporary repair last, a lock holds it back", () => {
    make("technician", true, ["technician", "security", "support"]);
    const s = ground[0]!.id;
    m.breakDown(s, "analyst", false);
    stand(0, s); use();
    stand(1, s);
    expect(use(1)).toBeNull();
    run(k.technician.holds + 1);
    expect(state(1)).toMatchObject({ broken: [], unstable: [] });
    f(0).skill.readyAt = 0;
    m.breakDown(s, "analyst", false);
    use();
    f(2).spy = false; stand(2, s);
    expect(use(2)).toBeNull();
    run(k.security.time - 0.1);
    expect(state(1).broken).toEqual([]);
    run(0.2);
    expect(state(1).broken).toEqual([s]);
  });
});

describe("analyst", () => {
  it("gets two professions, one of them the real one, the same for every analyst and also after a repair", () => {
    for (let i = 0; i < 6; i++) {
      make("analyst", false, ["support", "operator", "analyst"]);
      const s = ground[i]!.id;
      stand(0, s); stand(3, s);
      expect(use()).toBe("no_target");
      expect(jamNow(2, s)).toBeNull();
      expect(use()).toBeNull();
      const note = state().notes[0];
      expect(note).toMatchObject({ kind: "evidence", station: s });
      expect(new Set(note.professions).size).toBe(2);
      expect(note.professions).toContain("operator");
      m.repaired(f(1), s);
      expect(use(3)).toBeNull();
      expect(state(3).notes[0].professions).toEqual(note.professions);
      expect(state(1).notes).toEqual([]);
      expect(inspect(3, s)).toMatchObject({ traces: "consistent" });
      run(k.analyst.traces);
      f(3).skill.readyAt = 0;
      expect(use(3)).toBe("no_target");
    }
  });
  it("as a spy leaves two wrong professions once, and inspection shows that the traces were altered", () => {
    make("analyst", true, ["analyst", "support", "network"]);
    const s = ground[0]!.id;
    expect(use()).toBeNull();
    expect(state().skill.armed).toBe(true);
    expect(state(1).skill.armed).toBe(false);
    f(0).skill.readyAt = 0;
    expect(use()).toBe("used");
    f(0).profession = "operator"; // so that the reader's own profession is not the answer
    jamNow(0, s);
    expect(state().skill.armed).toBe(false);
    stand(1, s);
    expect(use(1)).toBeNull();
    const note = state(1).notes[0];
    expect(note.professions).not.toContain("operator");
    expect(Object.keys(note).sort()).toEqual(["id", "kind", "professions", "station"]); // no word about it being wrong
    expect(inspect(1, s)).toMatchObject({ traces: "altered" });
    m.repaired(f(1), s);
    jamNow(0, s);
    expect(inspect(1, s)).toMatchObject({ traces: "consistent" });
  });
});

describe("operator", () => {
  const cam = (name: string) => map.cameras.find((c) => c.name === name)!.id;
  const sees = (who: number, whom: number) => { m.seenAt.clear(); return m.snapshotFor(who).others.some((o: any) => o[0] === whom); };
  const picture = (s: number) => m.snapshotFor(s).me.cctv;
  it("watches any camera from anywhere for 20 seconds", () => {
    make("operator");
    put(0, 0, 0); put(1, 27, 14);
    expect(m.watchCamera(0, 1)).toBe("too_far");
    expect(use(0, 99)).toBe("invalid");
    expect(use(0, cam("Phòng máy chủ"))).toBeNull();
    expect(sees(0, 1)).toBe(true);
    expect(m.watchCamera(0, cam("Sảnh"))).toBeNull();
    run(5);
    m.watchCamera(0, null);
    expect(use(0, cam("Sảnh"))).toBeNull(); // looks again without paying again
    expect(state().skill.charges).toBe(k.operator.charges - 1);
    run(k.operator.time - 5.1);
    expect(picture(0)).not.toBeNull();
    run(0.2);
    expect(picture(0)).toBeNull();
    expect(m.watchCamera(0, 1)).toBe("too_far");
    expect(f(0).state.immobile).toBe(false);
  });
  it("as a spy shows an empty room whose clock repeats, on that camera only", () => {
    make("operator", true, ["support", "analyst", "network"]);
    const c = cam("Phòng máy chủ");
    put(1, -28.8, -17); put(2, 27, 14); put(0, 0, 0);
    expect(use()).toBe("invalid"); // no camera chosen
    expect(use(0, 99)).toBe("invalid");
    m.watchCamera(1, c);
    expect(sees(1, 2)).toBe(true);
    expect(use(0, c)).toBeNull();
    expect(picture(0)).toBeNull();
    expect(m.snapshotFor(1).others).toEqual([]);
    m.released = true; m.boss.pos = { x: 26, y: 0, z: 14 };
    expect(m.snapshotFor(1).boss.at).toBeNull();
    expect(picture(1)).toMatchObject({ camera: c, signal: "ok" });
    expect(Object.keys(picture(1)).sort()).toEqual(["camera", "clock", "signal", "you"]);
    const clock = new Set<number>();
    m.released = false;
    for (let i = 0; i < k.operator.time - 1; i++) { clock.add(picture(1).clock); run(1); }
    expect(clock.size).toBeLessThanOrEqual(k.operator.loop + 1);
    run(1.1);
    put(2, 27, 14);
    expect(sees(1, 2)).toBe(true);
    const at = picture(1).clock;
    run(10);
    expect(picture(1).clock).toBe(at + 10);
    m.watchCamera(1, cam("Sảnh")); // the watcher stands in this picture
    expect(picture(1).you).toBe(true);
    f(0).skill.readyAt = 0;
    use(0, cam("Sảnh"));
    expect(picture(1).you).toBe(false);
  });
});

describe("researcher", () => {
  it("shows the boss to everyone for 8 seconds, once it is free", () => {
    make("researcher");
    expect(use()).toBe("not_ready_yet");
    expect(state().skill).toMatchObject({ readyInMs: 0, charges: k.researcher.charges });
    m.released = true;
    expect(use()).toBeNull();
    for (let i = 0; i < k.researcher.time - 1; i++) {
      run(1);
      for (const s of [0, 1, 2, 3]) {
        const scan = m.snapshotFor(s).scan;
        expect(Math.hypot(scan.x - m.boss.pos.x, scan.z - m.boss.pos.z)).toBeLessThan(0.1);
        expect(scan.quality).toBeGreaterThanOrEqual(k.researcher.good[0]);
      }
    }
    run(1.1);
    expect(m.snapshotFor(1).scan).toBeNull();
  });
  it("as a spy shows a wrong but walkable place that moves, with poor data quality and no other mark", () => {
    make("researcher", true);
    m.released = true;
    expect(use()).toBeNull();
    const nodes = m.boss.nav.nodes, first = m.snapshotFor(1).scan;
    expect(Math.hypot(first.x - m.boss.pos.x, first.z - m.boss.pos.z)).toBeGreaterThanOrEqual(k.researcher.away - 0.2);
    expect(nodes.some((n: any) => Math.hypot(n.x - first.x, n.z - first.z) < 0.6)).toBe(true);
    expect(first.quality).toBeLessThanOrEqual(k.researcher.poor[1]);
    expect(Object.keys(first).sort()).toEqual(["quality", "x", "z"]);
    run(4);
    const later = m.snapshotFor(1).scan;
    expect(later).toEqual(m.snapshotFor(3).scan);
    expect(Math.hypot(later.x - first.x, later.z - first.z)).toBeGreaterThan(1);
    run(k.researcher.time - 3.9);
    expect(m.snapshotFor(1).scan).toBeNull();
  });
});

describe("support", () => {
  const heal = (spy: boolean, hp: number) => { make("support", spy); put(0, 0, 0); put(1, 1.5, 0); put(2, -29, 0); put(3, -29, 2); f(1).hp = hp; return use(); };
  it("restores 25 health to the nearest hurt mate in reach, never above the maximum", () => {
    expect(heal(false, 40)).toBeNull();
    expect(f(1).hp).toBe(40 + k.support.heal);
    expect(state(1).notes[0]).toEqual({ id: 1, kind: "healed", by: 0 });
    heal(false, cfg.maxHp - 5);
    expect(f(1).hp).toBe(cfg.maxHp);
    expect(heal(false, cfg.maxHp)).toBe("no_target");
    put(1, k.support.range + 1, 0); f(1).hp = 10;
    expect(use()).toBe("no_target");
    put(1, 1, 0); f(1).status = "downed";
    expect(use()).toBe("no_target");
    f(1).status = "alive"; f(1).hp = cfg.maxHp; f(0).hp = 5;
    expect(use()).toBe("no_target"); // not for oneself
  });
  it("as a spy restores 10 and tells the boss roughly where they are, without a trace", () => {
    expect(heal(true, 40)).toBeNull();
    expect(f(1).hp).toBe(40 + k.support.spyHeal);
    m.released = true;
    const hints: any[] = [];
    m.boss.investigate = (p: any, error: number) => hints.push([{ ...p }, error]);
    m.boss.update = () => null; // it must not reach anybody during the test
    run(k.support.report.time + 5);
    expect(hints).toHaveLength(k.support.report.time / k.support.report.every);
    expect(hints[0]).toEqual([expect.objectContaining({ x: expect.closeTo(1.5, 1) }), k.support.report.error]);
    expect(state(1).notes[0]).toEqual({ id: 1, kind: "healed", by: 0 });
    expect(JSON.stringify(events)).not.toContain("report");
  });
});

describe("players who leave or lose the connection", () => {
  it("leave the effects running and break nothing", () => {
    make("technician", true, ["security", "analyst", "support"]);
    const s = ground[0]!.id;
    m.breakDown(s, "analyst", false);
    stand(0, s); use();
    stand(1, ground[1]!.id); use(1);
    m.resetInput(0); m.remove(0); m.remove(1);
    expect(state(2).locked).toEqual([ground[1]!.id]);
    run(k.technician.holds + 0.1);
    expect(state(2).broken).toEqual([s]);
    run(k.security.time);
    expect(state(2).locked).toEqual([]);
  });
  it("lose remote cameras, open tasks and pending reports, but get their skill back after a reload", () => {
    make("operator");
    put(0, 0, 0); use(0, 0);
    m.resetInput(0);
    expect(m.snapshotFor(0).me.cctv).toBeNull();
    expect(state().skill).toMatchObject({ charges: k.operator.charges - 1, activeMs: k.operator.time * 1000 });
    make("support", true);
    put(0, 0, 0); put(1, 1, 0); f(1).hp = 40; use();
    m.remove(1);
    m.released = true;
    run(k.support.report.every);
    expect(m.sabotage.marks).toEqual([]);
  });
  it("all clocks stand still in a meeting", () => {
    make("security");
    const s = ground[0]!.id;
    stand(0, s); use();
    m.nextMeeting = 0; f(1).state.pos = { x: map.meetingPoint.x, y: 0, z: map.meetingPoint.z + 1.2 };
    m.meeting = { by: 1, left: cfg.meeting.time * TICK_RATE, votes: new Map() };
    run(cfg.meeting.time - 1);
    expect(state(1).locked).toEqual([s]);
    expect(state().skill.readyInMs).toBe(k.security.cooldown * 1000);
  });
});

describe("what ordinary clients receive", () => {
  it("never depends on a player's faction", () => {
    for (const p of ["security", "support", "researcher"] as const) {
      const seen = [false, true].map((spy) => {
        make(p, spy);
        m.released = true;
        put(0, 0, 0); put(3, 1, 0); f(3).hp = 40;
        if (p === "security") stand(0, ground[0]!.id);
        expect(use()).toBeNull();
        const own = state(1), snap = m.snapshotFor(1);
        return JSON.stringify([own.locked, own.unstable, own.offline, own.notes, Object.keys(own), Object.keys(snap), snap.scan && Object.keys(snap.scan), m.takeEvents()]);
      });
      expect(seen[0]).toBe(seen[1]);
    }
  });
});
