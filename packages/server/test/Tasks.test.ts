import { describe, expect, it } from "vitest";
import { Button, TICK_RATE, isPart, matchConfig as cfg, officeMap as map, professionIds, zoneAt, parts, type MoveInput, type PartId, type TaskView } from "@its/shared";
import { Match } from "../src/match/Match.ts";
import { taskForms, type TaskForm } from "../src/match/TaskBoard.ts";

let m: any, steps: Record<number, any>, seq = 0;
function make(form: TaskForm | null, seed = 3, players = 5, spies = 0) {
  steps = {};
  m = new Match({ map, seed, spies, test: { form }, out: { task: (s, t) => { steps[s] = t; } }, participants: Array.from({ length: players }, (_, slot) => ({ slot, name: `P${slot}`, profession: professionIds[slot]! })) });
}
const f = (s: number) => m.fighters.get(s);
const put = (s: number, p: { x: number; z: number }, y = 0) => { f(s).state = { ...f(s).state, pos: { x: p.x, y, z: p.z }, vel: { x: 0, y: 0, z: 0 } }; };
function run(seconds: number, inputs: Record<number, Partial<MoveInput>> = {}) {
  for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) {
    seq++;
    for (const [s, p] of Object.entries(inputs)) m.pushInputs(Number(s), [{ seq, moveX: 0, moveZ: 0, yaw: 0, pitch: 0, buttons: 0, ...p }]);
    m.update(() => 0);
  }
}
const press = (s: number, buttons: number, seconds = 0.1) => { run(0.1, { [s]: {} }); run(seconds, { [s]: { buttons } }); };
function stand(s: number, station: number) {
  const p = map.stations[station]!.pos;
  for (const r of [1.2, 0.9, 1.5]) for (let a = 0; a < 63; a++) {
    put(s, { x: p.x + Math.sin(a / 10) * r, z: p.z + Math.cos(a / 10) * r }, p.y > 3 ? p.y - 1.2 : 0);
    if (!m.nearStation(f(s), station, 1.6)) continue;
    run(0.1, { [s]: {} }); // out of any furniture
    if (m.nearStation(f(s), station, 1.6)) return;
  }
  throw new Error(`no place at ${station}`);
}
const task = (id: number, s = 0): TaskView => m.stateFor(s).tasks.find((t: TaskView) => t.id === id);
const common = (steps = 2): TaskView => m.stateFor(0).tasks.find((t: TaskView) => t.kind === "main" && t.steps === steps);
const lying = (part: string) => [...m.loot.values()].filter((l: any) => l.loot === part) as any[];
const zone = (p: { x: number; z: number }) => zoneAt(map, p.x, p.z)!.id;
const solve = (s: number, id: number) => m.submitTask(s, id, task(id, s).step, m.tasks.answer(id));

describe("the mix", () => {
  it("of missions never asks for the impossible", () => {
    for (let seed = 1; seed <= 60; seed++) {
      make(null, seed, 8, 2);
      const all = m.tasks.tasks as any[];
      for (const t of all) {
        expect(t.plan).toHaveLength(m.tasks.viewFor(t.owner ?? 0).find((v: TaskView) => v.id === t.id).steps);
        const checks = t.plan.filter((s: any) => s.do === "check").map((s: any) => s.station);
        expect(new Set([t.station, ...checks]).size).toBe(checks.length + 1);
      }
      for (const { part, station } of m.tasks.partsNeeded()) expect(lying(part).some((l) => zone(l.pos) !== zone(map.stations[station]!.pos))).toBe(true);
      for (const l of m.loot.values()) if (isPart(l.loot)) expect(zone(l.pos)).not.toBe("containment");
    }
  });
  it("every task of every kind can be finished by hand, and all main ones win the match", () => {
    for (const form of taskForms) {
      make(form, 5);
      // The main ones last, because the match is over with them.
      const views: TaskView[] = m.stateFor(0).tasks.sort((a: TaskView, b: TaskView) => Number(a.kind === "main") - Number(b.kind === "main"));
      for (const { id, steps: n } of views) {
        for (let guard = 0; task(id)?.step < n; guard++) {
          expect(guard).toBeLessThan(6);
          const t = task(id);
          if (t.work === "check") { stand(0, t.station); press(0, Button.Inspect, cfg.inspectTime + 0.1); expect(task(id).step).toBe(t.step + 1); continue; }
          if (t.work === "part") {
            const need = t.parts.find((p) => !p.have)!.id, l = lying(need)[0]!;
            put(0, l.pos); press(0, Button.Interact); expect(f(0).part).toBe(need);
          }
          stand(0, t.station);
          expect(m.openTask(0, id)).toBeNull();
          while (steps[0]) expect(solve(0, id)).toEqual({ correct: true });
        }
      }
      run(0.1);
      expect(m.result).toMatchObject({ winner: "crew", reason: "tasks" });
      expect(f(0).score.taskSteps).toBe(views.reduce((n, t) => n + t.steps, 0));
    }
  });
});

describe("parts", () => {
  it("are named with two rooms, one of them right, and only the right part fits", () => {
    make("fetch");
    const t = common(), id = t.parts[0]!.id, spot = lying(id)[0]!;
    expect(t.parts[0]!.zones).toContain(zone(spot.pos));
    expect(t.parts[0]!.zones.length).toBeGreaterThanOrEqual(2);
    stand(0, t.station);
    expect(m.openTask(0, t.id)).toBe("need_part");
    f(0).part = id === "ram" ? "disk" : "ram";
    expect(m.openTask(0, t.id)).toBe("need_part");
    f(0).part = id;
    put(0, { x: -28, z: 0 });
    expect(m.openTask(0, t.id)).toBe("too_far");
    stand(0, t.station);
    expect(m.openTask(0, t.id)).toBeNull();
    expect(f(0).part).toBeNull();
    expect(steps[0].input.type).toMatch(/match|toggle|dials/); // the repair follows at once
    expect(f(0).score.taskSteps).toBe(1);
  });
  it("are carried besides weapon and item, one at a time, and fall when their carrier does", () => {
    make("quiz");
    Object.assign(f(0), { weapon: "axe", item: "medkit" });
    put(0, { x: -10, z: 0 }); m.addLoot("ram", { x: -10, y: 0, z: 0.4 }); press(0, Button.Interact);
    expect(f(0)).toMatchObject({ weapon: "axe", item: "medkit", part: "ram" });
    m.addLoot("fan", { x: -10, y: 0, z: 0.4 }); press(0, Button.Interact);
    expect(f(0).part).toBe("fan");
    expect(lying("ram")).toHaveLength(1);
    expect(m.snapshotFor(0).me.part).toBe("fan");
    m.hurtPlayer(f(0), 999, null);
    expect([f(0).part, lying("fan").length]).toEqual([null, 1]);
  });
  it("come back when someone keeps them, but only while they are needed", () => {
    make("fetch");
    const id = common().parts[0]!.id;
    for (const l of lying(id)) m.loot.delete(l.id);
    f(1).part = id;
    expect(common().parts[0]!.zones).toEqual([]);
    run(cfg.tasks.partReturns - 1);
    expect(lying(id)).toHaveLength(0);
    run(3);
    expect(lying(id)).toHaveLength(1);
    make("quiz");
    run(cfg.tasks.partReturns + 3);
    expect([...m.loot.values()].some((l: any) => isPart(l.loot))).toBe(false);
  });
});

describe("rounds", () => {
  it("move from device to device; E does not do it, and another player's personal round is not touched", () => {
    make("round");
    const t = common(), home = m.tasks.tasks[t.id].station;
    expect(t.work).toBe("check");
    expect(t.station).not.toBe(home);
    stand(0, t.station);
    expect(m.openTask(0, t.id)).toBe("need_check");
    const mine = m.stateFor(1).tasks.find((x: TaskView) => x.kind === "personal");
    m.tasks.tasks[mine.id].plan[0].station = t.station;
    press(0, Button.Inspect, cfg.inspectTime + 0.5);
    expect(task(t.id)).toMatchObject({ step: 1, work: "answer", station: home });
    expect(m.tasks.tasks[mine.id].step).toBe(0);
  });
});

describe("going back", () => {
  it("a spy who undoes a repair closes it for the one who was at it, and the part has to be found again", () => {
    make("fetch");
    const t = common();
    f(0).part = t.parts[0]!.id; stand(0, t.station); m.openTask(0, t.id);
    expect(steps[0]).not.toBeNull();
    for (const l of lying(t.parts[0]!.id)) m.loot.delete(l.id);
    m.tasks.rollback(t.id, m.tick);
    expect(steps[0]).toBeNull();
    expect(m.tasks.openTask(0)).toBeNull();
    expect(task(t.id)).toMatchObject({ step: 0, work: "part" });
    run(cfg.tasks.partReturns + 2);
    expect(lying(t.parts[0]!.id)).toHaveLength(1);
  });
  it("a network engineer reaches only what can be answered from afar", () => {
    make("fetch");
    f(0).profession = "network"; f(0).skill.charges = 3;
    const t = common(), p = map.stations[t.station]!.pos;
    put(0, { x: p.x + (p.x > 0 ? -5 : 5), z: p.z });
    expect(m.useSkill(0, null)).toBe("no_target");
  });
});

describe("building a machine", () => {
  it("takes different parts from anyone in any order, and pays each for their share", () => {
    make("build");
    const t = common(3), ids = t.parts.map((p) => p.id);
    expect(new Set(ids).size).toBe(3);
    expect(t.parts.every((p) => !p.have && p.zones.length >= 2)).toBe(true);
    [2, 0, 1].forEach((k, who) => {
      const before = f(who).score.points;
      stand(who, t.station);
      f(who).part = ids[k];
      expect(m.openTask(who, t.id)).toBeNull();
      expect(f(who).part).toBeNull();
      expect(f(who).score.points - before).toBe(Math.round(cfg.score.taskStep.hard / 3));
      if (who < 2) {
        expect(task(t.id).parts[k]).toEqual({ id: ids[k], have: true, zones: [] });
        f(who).part = ids[k];
        expect(m.openTask(who, t.id)).toBe("need_part"); // that one is here already
        expect(steps[who]).toBeFalsy();
      }
    });
    expect(task(t.id)).toMatchObject({ step: 1, work: "answer", parts: [] });
    expect(steps[2].input).toMatchObject({ type: "assemble" });
    expect([...steps[2].input.parts].sort()).toEqual([...ids].sort());
  });
  it("accepts only the right slots in the right order, which the plan tells", () => {
    make("build");
    const t = common(3);
    stand(0, t.station);
    for (const p of t.parts) { f(0).part = p.id; m.openTask(0, t.id); }
    for (let round = 0; round < 20; round++) {
      const { input, code } = steps[0], right: string = m.tasks.answer(t.id), list = right.split(",").map((x) => x.split("-").map(Number));
      const names = list.map(([p]) => parts[input.parts[p!] as PartId].name);
      list.forEach(([p, s], i) => {
        expect(input.slots[s!].fits).toBe(input.parts[p!]);
        expect(code.split("\n")).toContain(`${names[i]} → ${input.slots[s!].name}${i ? `, ngay sau ${names[i - 1]}` : ""}`);
      });
      const wrong = [right.split(",").reverse().join(","), right.replace(/-(\d)/, (_, s) => `-${(Number(s) + 1) % 6}`), right.split(",").slice(1).join(",")];
      expect(m.submitTask(0, t.id, 1, wrong[round % 3])).toEqual({ correct: false });
      expect(task(t.id).step).toBe(1); // the parts stay
      m.tick += cfg.tasks.wrongDelay * TICK_RATE + 1;
    }
    expect(solve(0, t.id)).toEqual({ correct: true });
    expect(steps[0].input.type).toBe("dials");
  });
  it("loses one part when a spy undoes it", () => {
    make("build");
    const t = common(3);
    stand(0, t.station);
    for (const p of t.parts) { f(0).part = p.id; m.openTask(0, t.id); }
    m.tasks.rollback(t.id, m.tick);
    expect(steps[0]).toBeNull();
    expect(task(t.id).parts.filter((p) => p.have)).toHaveLength(2);
    expect(task(t.id).step).toBe(0);
  });
});
