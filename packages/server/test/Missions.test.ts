import { beforeEach, describe, expect, it } from "vitest";
import { Button, TICK_RATE, goalIds, matchConfig as cfg, officeMap as map, professionIds, professions, rewardIds, stationsFor, type MatchEvent, type MoveInput, type TaskView } from "@its/shared";
import { Match } from "../src/match/Match.ts";
import { missions } from "../src/match/missions.ts";

let m: any, steps: Record<number, any>, events: MatchEvent[], seq = 0;
function make(seed = 3, players = 8, spies = 0, test = {}) {
  steps = {}; events = [];
  m = new Match({ map, seed, spies, test, out: { task: (s, t) => { steps[s] = t; } }, participants: Array.from({ length: players }, (_, slot) => ({ slot, name: `P${slot}`, profession: professionIds[slot % 8]! })) });
  m.onTaskClosed((s: number) => { steps[s] = null; });
}
const f = (s: number) => m.fighters.get(s);
const put = (s: number, p: { x: number; z: number }, y = 0) => { f(s).state = { ...f(s).state, pos: { x: p.x, y, z: p.z }, vel: { x: 0, y: 0, z: 0 } }; };
function run(seconds: number, inputs: Record<number, Partial<MoveInput>> = {}) {
  for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) {
    seq++;
    for (const [s, p] of Object.entries(inputs)) m.pushInputs(Number(s), [{ seq, moveX: 0, moveZ: 0, yaw: 0, pitch: 0, buttons: 0, ...p }]);
    m.update(() => 0);
    events.push(...m.takeEvents());
  }
}
const hold = (who: number[], buttons: number, seconds: number) => { const all = (b: number) => Object.fromEntries(who.map((s) => [s, { buttons: b }])); run(0.1, all(0)); run(seconds, all(buttons)); };
function stand(s: number, station: number) {
  const p = map.stations[station]!.pos;
  for (const r of [1.2, 0.9, 1.5]) for (let a = 0; a < 63; a++) {
    put(s, { x: p.x + Math.sin(a / 10) * r, z: p.z + Math.cos(a / 10) * r }, p.y > 3 ? p.y - 1.2 : 0);
    if (!m.nearStation(f(s), station, 1.6)) continue;
    run(0.1, { [s]: {} });
    if (m.nearStation(f(s), station, 1.6)) return;
  }
  throw new Error(`no place at ${station}`);
}
const view = (s = 0): TaskView[] => m.stateFor(s).tasks;
const task = (id: number, s = 0): TaskView => view(s).find((t) => t.id === id)!;
/** Does everything a task asks, by the way a player would. */
function finish(id: number, who = 0, helper = 1) {
  for (let guard = 0; task(id, who).step < task(id, who).steps; guard++) {
    expect(guard, task(id, who).title).toBeLessThan(9);
    const t = task(id, who);
    if (t.work === "check") { stand(who, t.station); hold([who], Button.Inspect, cfg.inspectTime + 0.1); continue; }
    if (t.work === "pair") { stand(who, t.pair[0]!.station); stand(helper, t.pair[1]!.station); hold([who, helper], Button.Inspect, cfg.inspectTime + 0.1); expect(task(id, who).step).toBe(t.step + 1); continue; }
    if (t.work === "part") { const need = t.parts.find((p) => !p.have)!.id, l: any = [...m.loot.values()].find((x: any) => x.loot === need); put(who, l.pos, l.pos.y); hold([who], Button.Interact, 0.1); expect(f(who).part).toBe(need); }
    stand(who, t.station);
    expect(m.openTask(who, id)).toBeNull();
    while (steps[who]?.taskId === id) expect(m.submitTask(who, id, task(id, who).step, m.tasks.answer(id))).toEqual({ correct: true });
  }
}
const goal = (g: string) => { const t = m.tasks.tasks.filter((x: any) => x.goal === g); for (const x of t) x.step = x.plan.length; return t.length; };
const has = (type: string) => events.filter((e) => e.type === type);
beforeEach(() => make());

describe("the catalogue", () => {
  it("has five missions for every profession, all goals and all gifts", () => {
    for (const p of professionIds) expect(missions.filter((x) => x.topic === professions[p].topic), p).toHaveLength(5);
    for (const g of goalIds) expect(missions.filter((x) => x.goal === g).length, g).toBeGreaterThan(5);
    for (const r of rewardIds) expect(missions.some((x) => x.reward === r && !x.from), r).toBe(true);
    expect(new Set(missions.map((x) => x.id)).size).toBe(missions.length);
    expect(new Set(missions.map((x) => x.title)).size).toBe(missions.length);
  });
  it("gives every match different goals, places and games, without repeating a mission or a station", () => {
    const met = new Set<string>(), first = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) for (const players of [2, 5, 10, 15]) {
      make(seed, players);
      const all = m.tasks.tasks as any[], common = all.filter((t) => t.owner === null), main = common.filter((t) => t.kind === "main");
      expect(main).toHaveLength(cfg.tasks.main(players));
      expect(new Set(main.map((t) => t.goal)).size).toBe(Math.min(5, main.length));
      expect(common.filter((t) => t.kind === "side")).toHaveLength(cfg.tasks.side(players));
      expect(new Set(common.map((t) => t.title)).size).toBe(common.length);
      expect(new Set(common.map((t) => t.station)).size).toBe(common.length);
      // Nobody has to wait for a profession: each comes up at most twice more than another.
      const by = professionIds.map((p) => common.filter((t) => t.topic === professions[p].topic).length);
      expect(Math.max(...by) - Math.min(...by)).toBeLessThanOrEqual(3);
      expect(all.filter((t) => t.owner !== null).map((t) => [t.owner, t.topic, t.plan.length])).toEqual(Array.from({ length: players }, (_, s) => [s, professions[professionIds[s % 8]!].topic, 1]));
      for (const t of all) { met.add(t.title); for (const s of t.plan) { if (s.do === "pair") { expect(players).toBeGreaterThanOrEqual(cfg.tasks.pair.players); expect(s.other).not.toBe(t.station); } } }
      if (players >= 5) expect(common.some((t) => t.plan.some((s: any) => s.do === "pair")), `seed ${seed}`).toBe(true);
      first.add(main.map((t) => `${t.title}@${t.station}`).join());
      if (players === 5) expect(common.filter((t) => stationsFor[t.topic as keyof typeof stationsFor].includes(map.stations[t.station]!.kind)).length / common.length).toBeGreaterThanOrEqual(0.6);
    }
    expect(met.size).toBe(missions.length);
    expect(first.size).toBeGreaterThan(780);
  });
  it("all of them can be finished in the building, by one person who has only that profession's hint, with a helper for steps for two", () => {
    const left = new Set(missions.map((x) => x.title));
    for (let seed = 1; left.size && seed < 60; seed++) {
      make(seed, 5);
      if (!view().some((t) => left.has(t.title))) continue;
      for (const t of view().sort((a, b) => Number(a.kind === "main") - Number(b.kind === "main"))) { finish(t.id); left.delete(t.title); }
      run(0.1);
      expect(m.result).toMatchObject({ winner: "crew", reason: "tasks" });
    }
    expect([...left]).toEqual([]);
  });
});

describe("a step for two", () => {
  const start = () => { for (let seed = 1; ; seed++) { make(seed); const t = view().find((x) => x.kind === "main" && m.tasks.tasks[x.id].plan[1]?.do === "pair"); if (t) { m.tasks.tasks[t.id].step = 1; return t.id; } } };
  it("needs two people within some seconds, tells who is missing where, and pays both", () => {
    const id = start(), [a, b] = task(id).pair.map((p) => p.station) as [number, number];
    stand(0, a); stand(1, b);
    expect(m.openTask(0, id)).toBe("need_check");
    hold([0], Button.Inspect, cfg.inspectTime + 0.1);
    expect(task(id, 3).pair).toEqual([{ station: a, held: true }, { station: b, held: false }]);
    run(cfg.tasks.pair.window + 0.2);
    expect(task(id).pair[0]!.held).toBe(false);
    hold([1], Button.Inspect, cfg.inspectTime + 0.1);
    expect(task(id)).toMatchObject({ step: 1, work: "pair" }); // too late
    const before = [f(0), f(1)].map((x) => x.score.taskSteps);
    hold([0], Button.Inspect, cfg.inspectTime + 0.1);
    expect(task(id).step).toBe(2);
    expect([f(0), f(1)].map((x) => x.score.taskSteps)).toEqual(before.map((n) => n + 1));
  });
  it("cannot be done by one person who runs, unless hardly anyone is left", () => {
    const id = start(), [a, b] = task(id).pair.map((p) => p.station) as [number, number];
    const both = () => { stand(0, a); hold([0], Button.Inspect, cfg.inspectTime + 0.1); stand(0, b); hold([0], Button.Inspect, cfg.inspectTime + 0.1); };
    both();
    expect(task(id).step).toBe(1);
    run(cfg.tasks.pair.window + 0.2);
    for (let s = 3; s < 8; s++) f(s).status = "ghost";
    both();
    expect(task(id).step).toBe(2);
  });
});

describe("help", () => {
  it("the right profession has the hint at once and waits less; anyone gets it after some mistakes", () => {
    const t = view().find((x) => x.kind === "main" && x.work === "answer")!, right = professionIds.findIndex((p) => professions[p].topic === t.topic), other = (right + 1) % 8;
    stand(right, t.station); m.openTask(right, t.id);
    expect(steps[right].hint).not.toBeNull();
    m.submitTask(right, t.id, 0, "x");
    expect(steps[right].waitMs).toBe(cfg.tasks.wrongDelayOwn * 1000);
    m.closeTask(right); run(cfg.tasks.wrongDelayOwn + 0.1);
    stand(other, t.station); m.openTask(other, t.id);
    expect(steps[other].hint).toBeNull();
    m.submitTask(other, t.id, 0, "x");
    expect(steps[other].waitMs).toBe(cfg.tasks.wrongDelay * 1000);
    expect(steps[other].hint).not.toBeNull();
    expect(task(t.id, 5).step).toBe(0); // nothing is lost
  });
});

describe("gifts of side tasks", () => {
  const give = (reward: string) => { put(0, { x: -20, z: 0 }); const before = m.loot.size; m.credit(f(0), { difficulty: "easy", with: null, finished: { id: 0, kind: "side", title: "x", station: 16, owner: null, goal: null, reward } }); return [...m.loot.values()].slice(before).map((l: any) => l.loot); };
  it("each does what it says", () => {
    expect(give("craft")).toEqual(["gun", "frag"]);
    expect(give("aid")).toEqual(["medkit", "reviveKit"]);
    expect(give("arms")).toHaveLength(2);
    f(3).skill.readyAt = 5000; give("energy"); expect(f(3).skill.readyAt).toBe(5000 - cfg.rewards.energy * TICK_RATE);
    make(3, 8, 1);
    const spy = [...m.fighters.values()].find((x: any) => x.spy) as any;
    put(spy.slot, { x: -20, z: 0 });
    m.spyAct(spy.slot, { kind: "cover" }); expect(m.signal(1)).toBe("lost");
    give("eyes"); expect(m.signal(1)).toBe("ok");
    spy.ready.cover = 0; put(spy.slot, { x: -20, z: 0 }); expect(m.spyAct(spy.slot, { kind: "cover" })).toBe("invalid");
    m.breakDown(3, "analyst", false); m.spyAct(spy.slot, { kind: "sever" });
    expect([m.stateFor(0).broken, m.stateFor(0).severed]).toEqual([[3], ["corridor"]]);
    give("links"); expect([m.stateFor(0).broken, m.stateFor(0).severed, m.stateFor(0).offline]).toEqual([[], [], []]);
  });
  it("cannot be farmed: a finished task gives nothing again", () => {
    const t = view().find((x) => x.kind === "side" && x.work === "answer")!;
    finish(t.id);
    const n = m.loot.size, answer = m.tasks.answer(t.id);
    expect(m.openTask(0, t.id)).toBe("task_gone");
    expect(m.submitTask(0, t.id, t.steps - 1, answer)).toHaveProperty("error");
    expect(m.loot.size).toBe(n);
    expect(events.length + m.events.filter((e: any) => e.type === "taskDone").length).toBeGreaterThan(0);
  });
});

describe("what finished work is worth in the fight", () => {
  const free = () => { m.release("test"); run(cfg.containment.cinematic + 2.5); };
  it("shackles: less health, and a slower door", () => {
    const n = goal("cell"); expect(n).toBeGreaterThan(0);
    expect(m.containment.view().leftMs).toBe((cfg.containment.openTime + cfg.edges.cell.door) * 1000);
    m.release("test");
    expect(m.boss.hp).toBeCloseTo(m.boss.maxHp * (1 - cfg.edges.cell.hp));
  });
  it("gear: guns and stun grenades lie at the meeting point, and once only", () => {
    goal("gear"); const before = m.loot.size;
    m.release("test");
    const all = [...m.loot.values()].slice(before).map((l: any) => l.loot).sort(), want = cfg.edges.gear.guns(8) + cfg.edges.gear.stuns(8);
    expect(all).toHaveLength(want);
    m.equip({ x: 0, y: 0, z: 12 }); expect(m.loot.size).toBe(before + want);
  });
  it("power: the grid strikes again and again, but not in the dark", () => {
    goal("power"); free();
    for (let s = 0; s < 8; s++) put(s, { x: -28, z: 19 });
    const hp = m.boss.hp;
    run(cfg.edges.power.every / 2 + 1);
    expect(has("shock")).toHaveLength(1);
    expect(m.boss.hp).toBeLessThan(hp);
    m.powerMain = false; run(cfg.edges.power.every + 1); expect(has("shock")).toHaveLength(1);
    m.powerMain = true; run(1); expect(has("shock")).toHaveLength(2);
  });
  it("defences and the weak point change damage by what was done, half of it by half", () => {
    free();
    const hurt = () => { f(0).hp = 100; m.hurtPlayer(f(0), 40, null); return 100 - f(0).hp; }, hit = () => { m.boss.action = "recover"; const hp = m.boss.hp; m.hurtBoss(20, f(0)); return hp - m.boss.hp; };
    const plain = [hurt(), hit()], share = m.tasks.share.bind(m.tasks);
    m.tasks.share = (g: string) => (g === "security" ? 1 : g === "bossData" ? 0.5 : share(g));
    expect(hurt()).toBeCloseTo(plain[0]! * (1 - cfg.edges.security.block));
    expect(hit()).toBeCloseTo(plain[1]! * (1 + cfg.edges.bossData.bonus / 2));
  });
});

describe("sabotage", () => {
  let spy = 0, crew: number[] = [];
  beforeEach(() => { make(3, 8, 1); spy = ([...m.fighters.values()] as any[]).find((x) => x.spy).slot; crew = [0, 1, 2, 3, 4, 5, 6, 7].filter((s) => s !== spy); });
  it("a cut zone is offline until someone repairs any terminal there, then the state says so", () => {
    put(spy, { x: 20, z: 12.5 });
    expect(m.spyAct(crew[0]!, { kind: "sever" })).toBe("invalid");
    expect(m.spyAct(spy, { kind: "sever" })).toBeNull();
    expect(m.spyAct(spy, { kind: "sever" })).toBe("not_ready_yet");
    run(0.3);
    const s = m.stateFor(crew[0]!);
    expect(s).toMatchObject({ severed: ["server"], systems: { network: "sabotaged", power: "normal" } });
    expect(s.offline.sort((a: number, b: number) => a - b)).toEqual([13, 14, 15]);
    stand(crew[0]!, 15); hold([crew[0]!], Button.Interact, 1);
    expect(m.stateFor(crew[1]!).systems.network).toBe("repairing");
    hold([crew[0]!], Button.Interact, cfg.repairTime + 0.2);
    run(0.3);
    expect(m.stateFor(crew[0]!)).toMatchObject({ severed: [], offline: [], systems: { network: "restored" } });
    run(cfg.restoredFor); expect(m.stateFor(crew[0]!).systems.network).toBe("normal");
    expect(has("online")).toHaveLength(1);
  });
  it("an incident is a task for everyone; done in time it is over, left alone it breaks the device", () => {
    put(spy, { x: 20, z: 12.5 });
    for (const done of [true, false]) {
      f(spy).ready.incident = 0; events = [];
      expect(m.spyAct(spy, { kind: "incident" })).toBeNull(); run(0.1);
      const t = view(crew[0]).find((x) => x.kind === "urgent" && x.step < x.steps)!;
      expect(t.leftMs).toBeGreaterThan((cfg.spy.incident.time - 1) * 1000);
      expect(JSON.stringify(events)).not.toContain("slot");
      if (done) { finish(t.id, crew[0]); run(cfg.spy.incident.time); expect(m.stateFor(0).broken).toEqual([]); continue; }
      stand(crew[0]!, t.station); m.openTask(crew[0]!, t.id); expect(steps[crew[0]!]).not.toBeNull();
      run(cfg.spy.incident.time + 0.2);
      expect(m.stateFor(0).broken).toEqual([t.station]);
      expect(steps[crew[0]!]).toBeNull();
      expect(view().some((x) => x.id === t.id)).toBe(false);
      expect(m.openTask(crew[0]!, t.id)).not.toBeNull();
      expect(has("urgentFailed")).toHaveLength(1);
      expect(m.skills.trace(t.station).altered).toBe(true); // nobody in particular
    }
  });
  it("a pretended answer looks right to the spy, changes nothing, leaves a trace, and is refused to others", () => {
    const t = view(spy).find((x) => x.kind === "main" && x.work === "answer")!, watcher = crew[0]!;
    stand(spy, t.station); m.openTask(spy, t.id); stand(watcher, t.station); m.openTask(watcher, t.id);
    const first = JSON.stringify(steps[watcher].input);
    expect(m.submitTask(spy, t.id, 0, m.tasks.answer(t.id), true)).toEqual({ correct: true });
    expect(task(t.id).step).toBe(0);
    expect(JSON.stringify(steps[watcher].input)).not.toBe(first);
    expect(steps[watcher].waitMs).toBe(0);
    expect(Object.keys(steps[watcher]).sort()).toEqual(["code", "draft", "editor", "hint", "input", "prompt", "step", "taskId", "waitMs"]);
    m.closeTask(spy); m.closeTask(watcher); m.openTask(watcher, t.id);
    expect(m.submitTask(watcher, t.id, 0, m.tasks.answer(t.id), true)).toEqual({ error: "invalid" });
    m.closeTask(watcher); hold([watcher], Button.Inspect, cfg.inspectTime + 0.1);
    expect(m.stateFor(watcher).notes.at(-1)).toMatchObject({ kind: "inspection", station: t.station, faked: true });
  });
  it("both sides are sent the same tasks, systems and worth", () => {
    m.spyAct(spy, { kind: "incident" }); run(0.3);
    const of = (s: number) => { const { tasks, systems, edges, severed, offline } = m.stateFor(s); return JSON.stringify([tasks.filter((t: any) => t.kind !== "personal"), systems, edges, severed, offline]); };
    for (const c of crew) expect(of(c)).toBe(of(spy));
    expect(view(spy).filter((t) => t.kind === "personal")).toHaveLength(1); // a list of their own, like everyone
    expect(m.stateFor(crew[0]!).sabotage).toBeNull();
  });
});

it("someone who loses the connection leaves the task to others, and finds everything again", () => {
  const t = view().find((x) => x.kind === "main" && x.work === "answer")!;
  stand(0, t.station); m.openTask(0, t.id); m.submitTask(0, t.id, 0, m.tasks.answer(t.id)); m.resetInput(0);
  expect(m.tasks.openTask(0)).toBeNull();
  expect(task(t.id)).toEqual(task(t.id, 1)); expect(task(t.id).step).toBe(1);
  if (task(t.id).work === "answer") { stand(1, t.station); expect(m.openTask(1, t.id)).toBeNull(); expect(steps[1].editor).toBe(1); }
});
