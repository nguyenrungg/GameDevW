import { beforeEach, describe, expect, it } from "vitest";
import { Button, EntityFlag, TICK_RATE, matchConfig as cfg, officeMap as map, professionIds, weapons, type LootId, type MatchEvent, type MoveInput, type TaskStep } from "@its/shared";
import { Match } from "../src/match/Match.ts";

let m: any; // tests reach into private state to set up scenes
let steps: Record<number, TaskStep | null>, events: MatchEvent[], seq: number;
function make(players = 2, spies: number | null = 0, test = {}) {
  steps = {}; events = []; seq = 0;
  m = new Match({
    map, seed: 11, spies, test: { form: "quiz", ...test }, out: { task: (s, t) => { steps[s] = t; } },
    participants: Array.from({ length: players }, (_, slot) => ({ slot, name: `P${slot}`, profession: professionIds[slot % 8]! })),
  });
  m.onTaskClosed((s: number) => { steps[s] = null; });
}
const f = (slot: number) => m.fighters.get(slot);
const put = (slot: number, x: number, z: number, y = 0) => { f(slot).state.pos = { x, y, z }; f(slot).history = []; };
/** Runs seconds; every listed player sends the given input each tick, the others send nothing. */
function run(seconds: number, inputs: Record<number, Partial<MoveInput>> = {}, rtt = 0) {
  for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) {
    seq++;
    for (const [s, p] of Object.entries(inputs)) m.pushInputs(Number(s), [{ seq, moveX: 0, moveZ: 0, yaw: 0, pitch: 0, buttons: 0, ...p }]);
    m.update(() => rtt);
    events.push(...m.takeEvents());
  }
}
const has = (type: string) => events.filter((e) => e.type === type).length;
const give = (slot: number, loot: LootId) => { if (loot in weapons) { f(slot).weapon = loot; f(slot).ammo = 30; } else f(slot).item = loot; };
/** The boss is out, and between the racks of the server room, where these scenes play. */
const release = () => { m.released = true; Object.assign(m.boss.pos, { x: 20.25, y: 0, z: 12.5 }); };
const down = (slot: number) => m.hurtPlayer(f(slot), 999, null);
const solve = (slot: number, id: number) => {
  const s = map.stations[m.tasks.station(id)]!.pos;
  // Any free point near the station that can see it.
  for (let a = 0; a < 63; a++) for (const r of [0.9, 1.2, 1.5]) {
    put(slot, s.x + Math.sin(a / 10) * r, s.z + Math.cos(a / 10) * r, s.y > 3 ? 2.4 : 0);
    if (m.openTask(slot, id) === null) { while (steps[slot]) expect(m.submitTask(slot, id, steps[slot]!.step, m.tasks.answer(id))).toEqual({ correct: true }); return; }
  }
  throw new Error(`station of task ${id} cannot be used`);
};
beforeEach(() => make());

describe("tasks", () => {
  it("every task can be solved at its station; main tasks remove armour, and all of them win the match", () => {
    const views = m.stateFor(0).tasks;
    expect(m.stateFor(0).boss).toMatchObject({ released: false, armor: cfg.boss.armor });
    for (const t of views) solve(0, t.id);
    run(0.1);
    expect(m.stateFor(0).boss).toMatchObject({ released: false, armor: 0 });
    expect(has("bossReleased")).toBe(0);
    expect(m.result).toMatchObject({ winner: "crew", reason: "tasks" });
    expect(m.tasks.open({ slot: 0, topic: "code" }, views[0].id, m.tick)).toBe("task_gone");
    expect(f(0).score.taskSteps).toBe(views.reduce((n: number, t: any) => n + t.steps, 0));
  });
  it("side tasks leave a weapon and a medkit, personal tasks reward their owner", () => {
    const count = () => m.stateFor(0).loot.length;
    const before = count();
    solve(0, m.stateFor(0).tasks.find((t: any) => t.kind === "side").id);
    expect(count()).toBe(before + 2);
    solve(0, m.stateFor(0).tasks.find((t: any) => t.kind === "personal").id);
    expect(f(0).item).not.toBeNull();
  });
  it("never sends an answer, and hides other players' personal tasks", () => {
    const mine = m.stateFor(0).tasks.find((t: any) => t.kind === "personal").id;
    expect(m.stateFor(1).tasks.some((t: any) => t.id === mine)).toBe(false);
    const s = map.stations[m.tasks.station(mine)]!.pos;
    put(1, s.x, s.z);
    expect(m.openTask(1, mine)).toBe("invalid");
    const id = m.stateFor(0).tasks[0].id;
    m.tasks.open({ slot: 1, topic: "code" }, id, 0);
    expect(Object.keys(steps[1]!).sort()).toEqual(["code", "draft", "editor", "hint", "input", "prompt", "step", "taskId", "waitMs"]);
  });
  it("needs the player to be there, and closes when they walk away or go down", () => {
    const id = m.stateFor(0).tasks[0].id, s = map.stations[m.tasks.station(id)]!.pos;
    put(0, s.x > 0 ? -25 : 25, 0);
    expect(m.openTask(0, id)).toBe("too_far");
    m.tasks.open({ slot: 0, topic: "code" }, id, 0);
    run(0.1);
    expect(steps[0]).toBeNull();
    m.tasks.open({ slot: 1, topic: "code" }, id, 0);
    down(1);
    expect(steps[1]).toBeNull();
    expect(m.tasks.openTask(1)).toBeNull();
  });
  it("lets one player edit while others read along, then hands over", () => {
    const b = m.tasks, id = 0, A = { slot: 0, topic: "code" }, B = { slot: 1, topic: "code" };
    b.open(A, id, 0); b.open(B, id, 0);
    expect(steps[1]!.editor).toBe(0);
    expect(b.draft(1, id, 0, "x", 1)).toBe("not_editor");
    expect(b.submit(1, id, 0, b.answer(id), 1)).toEqual({ error: "not_editor" });
    expect(b.draft(0, id, 0, "abc", 1)).toBeNull();
    expect(steps[1]!.draft).toBe("abc");
    b.close(0);
    expect(steps[1]!.editor).toBeNull();
    b.open(B, id, 5);
    expect(steps[1]!.editor).toBe(1);
    b.update(5 + cfg.tasks.idleEditor * TICK_RATE + 1);
    expect(steps[1]!.editor).toBeNull();
  });
  it("a wrong answer costs time and changes the question; old steps are refused", () => {
    const b = m.tasks, id = 0;
    b.open({ slot: 0, topic: "code" }, id, 0);
    expect(b.submit(0, id, 0, "nonsense", 0)).toMatchObject({ correct: false });
    expect(steps[0]!.waitMs).toBe(cfg.tasks.wrongDelay * 1000);
    expect(b.submit(0, id, 0, b.answer(id), 10)).toEqual({ error: "task_wait" });
    const later = cfg.tasks.wrongDelay * TICK_RATE;
    expect(b.submit(0, id, 0, b.answer(id), later)).toMatchObject({ correct: true });
    expect(b.submit(0, id, 0, b.answer(id), later)).toEqual({ error: "task_gone" });
  });
});

describe("weapons and items", () => {
  // The corridor around x = -10 is open floor.
  it("hits in front with reduced damage and respects the cooldown", () => {
    put(0, -10, 0); put(1, -10, 1.5); give(0, "sword");
    run(0.5, { 0: { buttons: Button.Attack } });
    expect(f(1).hp).toBe(100 - 30 * cfg.playerDamageFactor);
    run(1, { 0: { buttons: Button.Attack, yaw: Math.PI } });
    expect(f(1).hp).toBe(88);
  });
  it("sending more inputs does not attack faster", () => {
    put(0, -10, 0); put(1, -10, 1.5); give(0, "knife");
    for (let i = 0; i < TICK_RATE; i++) {
      m.pushInputs(0, Array.from({ length: 8 }, () => ({ seq: seq++, moveX: 0, moveZ: 0, yaw: 0, pitch: 0, buttons: Button.Attack })));
      m.update(() => 0);
    }
    expect((100 - f(1).hp) / (16 * cfg.playerDamageFactor)).toBeCloseTo(3);
  });
  it("shoots what the crosshair points at, not through walls, until empty", () => {
    put(0, -10, 0); put(1, -4.4, 0); give(0, "gun"); f(0).ammo = 2;
    // From the shoulder camera at (-14.2, 0.55) the target 9.8 m ahead is slightly to the right.
    const yaw = Math.atan2(5.6 + 4.2, -0.55);
    run(3, { 0: { buttons: Button.Attack, yaw, pitch: 0.05 } });
    expect(has("shot")).toBe(2);
    expect(f(1).hp).toBeCloseTo(100 - 2 * 18 * cfg.playerDamageFactor);
    put(1, -4.4, 6); f(0).ammo = 2; put(0, -4.4, 0);
    run(1, { 0: { buttons: Button.Attack, yaw: 0 } });
    expect(f(1).hp).toBeCloseTo(100 - 2 * 18 * cfg.playerDamageFactor);
  });
  it("uses the measured delay for moving targets, but never more than 200 ms", () => {
    give(0, "knife"); put(0, -10, 0); put(1, -10, 8);
    f(1).history = Array.from({ length: 10 }, (_, i) => ({ x: -10, y: 0, z: i < 5 ? 1.2 : 8 }));
    m.attack(f(0), { yaw: 0, pitch: 0 }, () => 80);
    expect(f(1).hp).toBeLessThan(100);
    f(1).hp = 100; f(0).readyAt = 0;
    f(1).history = Array.from({ length: 10 }, (_, i) => ({ x: -10, y: 0, z: i < 2 ? 1.2 : 8 }));
    m.attack(f(0), { yaw: 0, pitch: 0 }, () => 5000);
    expect(f(1).hp).toBe(100);
  });
  it("picks up, swaps and keeps the ammunition of a dropped gun", () => {
    m.loot.clear(); put(0, -10, 0); give(0, "gun"); f(0).ammo = 7;
    m.addLoot("axe", { x: -10, y: 0, z: 1 });
    run(0.3, { 0: { buttons: Button.Interact } });
    expect(f(0).weapon).toBe("axe");
    run(0.1, { 0: {} }); m.loot.forEach((l: any) => { expect(l.loot).toBe("gun"); });
    run(0.1, { 0: { buttons: Button.Interact } });
    expect(f(0)).toMatchObject({ weapon: "gun", ammo: 7 });
  });
  it("heals a teammate in front first, otherwise oneself, and is not wasted", () => {
    put(0, -10, 0); put(1, -10, 1.2); give(0, "medkit");
    run(0.1, { 0: { buttons: Button.UseItem } });
    expect(f(0).item).toBe("medkit");
    f(0).hp = 20; f(1).hp = 40;
    run(0.1, { 0: {} }); run(0.1, { 0: { buttons: Button.UseItem } });
    expect([f(0).hp, f(1).hp, f(0).item]).toEqual([20, 90, null]);
    give(0, "medkit"); run(0.1, { 0: { yaw: Math.PI } }); run(0.1, { 0: { yaw: Math.PI, buttons: Button.UseItem } });
    expect(f(0).hp).toBe(70);
  });
  it("grenades hurt an area and stun the boss with immunity afterwards", () => {
    put(0, 20.25, 3.6); give(0, "frag"); release();
    m.boss.pos = { x: 20.25, y: 0, z: 9 };
    const hp = m.boss.hp;
    m.boss.begin("recover", 5);
    run(0.05, { 0: { buttons: Button.UseItem } });
    run(cfg.grenade.fuse, { 0: {} });
    expect(has("explosion")).toBe(1);
    expect(m.boss.hp).toBeCloseTo(hp - cfg.grenade.damage * (1 - cfg.boss.armor));
    m.boss.stun(); expect(m.boss.action).toBe("stunned");
    run(cfg.grenade.bossStun + 0.1); expect(m.boss.action).not.toBe("stunned");
    m.boss.stun(); expect(m.boss.action).not.toBe("stunned");
  });
});

describe("downed and ghost", () => {
  it("a downed player drops everything, cannot act and can call for help", () => {
    m.loot.clear(); put(0, -10, 0); give(0, "sword"); give(0, "medkit"); down(0);
    expect(m.loot.size).toBe(2);
    run(0.5, { 0: { moveZ: 1, buttons: Button.Attack | Button.Interact } });
    expect(f(0).state.pos).toMatchObject({ x: -10, z: 0 });
    expect(f(0).weapon).toBeNull();
    expect(has("help")).toBe(1);
  });
  it("a short gap in the connection pauses a revive, a long one ends it", () => {
    const hold = { 1: { buttons: Button.Interact } };
    put(0, -20, 0); put(1, -21, 0); down(0);
    run(3, hold);
    const before = f(1).reviving.ticks;
    run(0.6);
    expect(f(1).reviving.ticks).toBe(before);
    run(cfg.reviveTime - 3 + 0.3, hold);
    expect(f(0).status).toBe("alive");
    down(0); run(0.5, { 1: {} }); run(1, hold); run(2);
    expect(f(1).reviving).toBeNull();
  });
  it("is revived after 5 s of holding E, faster with a kit, and the countdown waits meanwhile", () => {
    put(0, -10, 0); put(1, -10, 1.2); down(0);
    run(cfg.reviveTime - 0.2, { 1: { buttons: Button.Interact } });
    expect(f(0).status).toBe("downed");
    expect(f(0).downedTicks).toBeLessThanOrEqual(1);
    const hands = () => m.snapshotFor(0).others.find((o: number[]) => o[0] === 1)![6] & EntityFlag.Reviving;
    expect(hands()).not.toBe(0); // others see the helper kneel
    run(0.1, { 1: {} }); // letting go starts over
    expect(hands()).toBe(0);
    run(1, { 1: { buttons: Button.Interact } });
    expect(f(0).status).toBe("downed");
    run(4.1, { 1: { buttons: Button.Interact } });
    expect(f(0)).toMatchObject({ status: "alive", hp: cfg.revivedHp });
    expect(f(1).score.revives).toBe(1);
    down(0); give(1, "reviveKit"); run(0.1, { 1: {} });
    run(cfg.reviveTimeWithKit + 0.1, { 1: { buttons: Button.Interact } });
    expect(f(0).status).toBe("alive");
    expect(f(1).item).toBeNull();
  });
  it("becomes a ghost after 45 s: unseen by the living, sees the boss only through others", () => {
    down(0); run(cfg.downedTime - 0.2);
    expect(f(0).status).toBe("downed");
    run(0.4);
    expect(m.snapshotFor(0).me.status).toBe("ghost");
    expect(m.snapshotFor(1).others).toEqual([]);
    expect(m.openTask(0, 0)).toBe("invalid");
    expect(m.watch(1, 0)).toBe("invalid");
    expect(m.watch(0, 1)).toBeNull();
    release(); put(1, -25, -20);
    expect(m.snapshotFor(0).boss).toMatchObject({ at: null });
    put(1, 20.25, 5);
    expect(m.snapshotFor(0).boss.at).not.toBeNull();
  });
});

describe("boss and result", () => {
  it("breaks out by itself only with the shortcut for tests, at full health", () => {
    make(2, 0, { bossAfter: 15 }); run(14.9); expect(m.released).toBe(false);
    run(0.2); expect(m.released).toBe(true);
    expect(events.find((e) => e.type === "bossReleased")).toEqual({ type: "bossReleased" });
    expect(m.boss.hp).toBe(m.boss.maxHp);
  });
  it("chases, warns before striking, hits everyone near and ignores the downed", () => {
    release(); put(0, 20.25, 5); put(1, 19.4, 5); down(1);
    run(3, { 0: {} });
    expect(has("bossAttack")).toBeGreaterThan(0);
    expect(f(0).hp).toBeLessThan(100);
    expect(f(1).status).toBe("downed");
  });
  it("crew wins by killing the boss, with armour taken into account", () => {
    release(); const before = m.boss.hp;
    m.hurtBoss(100, f(0)); expect(before - m.boss.hp).toBeCloseTo(100 * (1 - cfg.boss.armor));
    m.boss.stage = 3; m.boss.hp = 1; m.hurtBoss(100, f(0)); run(0.1);
    expect(m.result).toMatchObject({ winner: "crew", reason: "boss_dead" });
    expect(m.result.players[0].slot).toBe(0);
  });
  it("boss wins when nobody stands", () => {
    down(0); run(0.1); expect(m.result).toBeNull();
    down(1); run(0.1); expect(m.result).toMatchObject({ winner: "boss", reason: "all_down" });
  });
  it("the same seed and inputs give the same match", () => {
    const play = () => { make(15); release(); run(20, Object.fromEntries(Array.from({ length: 15 }, (_, i) => [i, { moveZ: 1, yaw: i, buttons: 63 }]))); return JSON.stringify([m.snapshotFor(3), m.stateFor(3)]); };
    expect(play()).toBe(play());
  });
});
