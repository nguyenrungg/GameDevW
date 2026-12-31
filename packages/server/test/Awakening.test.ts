import { beforeEach, describe, expect, it } from "vitest";
import { Button, EntityFlag, TICK_RATE, inPicture, matchConfig as cfg, officeMap as map, professionIds, slotOf, zoneAt, type BossPower, type MatchEvent, type MoveInput, type ProfessionId } from "@its/shared";
import { schemas } from "@its/shared/schemas";
import { NavGrid } from "../src/match/NavGrid.ts";
import { Match } from "../src/match/Match.ts";

const C = cfg.containment, A = cfg.awakening, HP = cfg.maxHp * A.hp;
let m: any, events: MatchEvent[], seq: number, spy: number, crew: number[];
/** `job` is the profession of the spy. */
function make(players = 5, spies = 1, job: ProfessionId = "support", bossPower: BossPower = "normal") {
  for (let seed = 1; ; seed++) {
    events = []; seq = 0;
    m = new Match({ map, seed, spies, bossPower, test: { form: "quiz" }, out: { task() {} }, participants: Array.from({ length: players }, (_, slot) => ({ slot, name: `P${slot}`, profession: slot === 0 ? job : professionIds[slot % 8]! })) });
    if (f(0).spy) break;
  }
  spy = 0;
  crew = [...m.fighters.values()].filter((x: any) => !x.spy).map((x: any) => x.slot);
}
const f = (s: number) => m.fighters.get(s);
const put = (s: number, x: number, z: number, y = 0) => { f(s).state = { ...f(s).state, pos: { x, y, z }, vel: { x: 0, y: 0, z: 0 } }; f(s).history = []; };
function run(seconds: number, inputs: Record<number, Partial<MoveInput>> = {}) {
  for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) {
    seq++;
    for (const [s, p] of Object.entries(inputs)) m.pushInputs(Number(s), [{ seq, moveX: 0, moveZ: 0, yaw: 0, pitch: 0, buttons: 0, ...p }]);
    m.update(() => 0);
    events.push(...m.takeEvents());
  }
}
const count = (type: string) => events.filter((e) => e.type === type).length;
const { power, security } = map.containment;
const [generator, battery] = power as [number, number], [recorder, panel] = security as [number, number];
const late = () => { m.tick = C.notBefore * TICK_RATE + 1; };
const smash = (...stations: number[]) => { for (const s of stations) m.breakDown(s, "analyst", false); };
const view = () => m.stateFor(crew[0]!).containment;
const DOOR = [58.5, 10] as const;
const open = () => { put(spy, ...DOOR); return m.spyAct(spy, { kind: "release" }); };
/** Everyone far away from everything that happens in the server room. */
const scatter = () => { for (const s of m.fighters.keys()) put(s, -28 + s * 1.4, 19); };
/** The boss is out, the spies have changed and can use their skill. It stays where it is put. */
function awaken(...boss: [number, number] | []) {
  late(); smash(battery, panel, generator, recorder); scatter();
  open(); run(C.openTime + 0.1); scatter();
  run(C.cinematic + A.time + A.firstUse + 0.3);
  m.boss.update = () => null;
  m.boss.pos.x = boss[0] ?? 55; m.boss.pos.z = boss[1] ?? 0;
  for (const x of m.fighters.values()) { x.status = "alive"; x.hp = m.awakening.maxHp(x); }
  scatter();
  events = [];
}
const cast = (target?: number, s = spy) => { const e = m.useAwakened(s, target ?? null); run(A.cast + 0.05); return e; };
const sees = (viewer: number) => m.snapshotFor(viewer).others;
beforeEach(() => make());

describe("the cell", () => {
  it("stays shut at the beginning, whoever tries", () => {
    smash(battery, panel);
    expect(open()).toBe("not_ready_yet");
    late();
    put(crew[0]!, ...DOOR);
    expect(m.spyAct(crew[0]!, { kind: "release" })).toBe("invalid");
    put(spy, 40, 0);
    expect(m.spyAct(spy, { kind: "release" })).toBe("too_far");
    expect(open()).toBeNull();
    expect(open()).toBe("used");
  });
  it("needs both layers down; the master breaker takes the generator with it, not the batteries", () => {
    late();
    expect(open()).toBe("locked");
    smash(panel); run(0.1);
    expect(view()).toMatchObject({ door: "locked", security: { intact: false, out: 1, needed: 1 }, power: { intact: true } });
    expect(open()).toBe("locked");
    m.setPower(null, false); run(0.1);
    expect(view().power).toMatchObject({ intact: false, out: 1 });
    expect(view().door).toBe("ready");
    expect(events.filter((e) => e.type === "layer")).toEqual([{ type: "layer", layer: "security", intact: false }, { type: "layer", layer: "power", intact: false }]);
    expect(open()).toBeNull();
  });
  it("tells everyone when the time to wait is over", () => {
    smash(battery, panel); late(); m.tick -= 10; run(0.1);
    expect(view().door).toBe("locked");
    m.changed = false; run(0.5);
    expect([view().door, m.changed]).toEqual(["ready", true]);
  });
  it("asks for more devices in bigger matches", () => {
    make(8, 2); late(); smash(battery, panel);
    expect(open()).toBe("locked");
    smash(recorder);
    expect(open()).toBeNull();
    make(12, 3); late(); smash(battery, panel, recorder);
    expect(open()).toBe("locked");
    smash(generator);
    expect(open()).toBeNull();
  });
  it("a repair stops the door; the progress runs back and starting again takes a while", () => {
    late(); smash(battery, panel); open(); run(10);
    expect(view()).toMatchObject({ door: "opening" });
    expect(view().leftMs).toBeCloseTo((C.openTime - 10) * 1000, -2);
    const p = map.stations[battery]!.pos;
    for (let a = 0; a < 63; a++) { put(crew[0]!, p.x + Math.sin(a / 10) * 1.2, p.z + Math.cos(a / 10) * 1.2); if (m.nearStation(f(crew[0]!), battery, 1.7)) break; }
    run(cfg.repairTime + 0.1, { [crew[0]!]: { buttons: Button.Interact } });
    expect(m.broken.has(battery)).toBe(false);
    expect(events.filter((e) => e.type === "door")).toEqual([{ type: "door", opening: true }, { type: "door", opening: false }]);
    const before = view().progress;
    run(4);
    expect(view().progress).toBeCloseTo(before - (4 * C.relapse) / C.openTime, 2);
    smash(battery);
    expect(open()).toBe("not_ready_yet");
    run(C.retry);
    expect(open()).toBeNull();
    expect(m.released).toBe(false);
  });
  it("opens after its time; nobody is named, and all spies get the credit", () => {
    late(); smash(battery, panel); scatter(); open();
    run(C.openTime - 0.2); expect(m.released).toBe(false);
    run(0.3); expect(m.released).toBe(true);
    expect(events.find((e) => e.type === "bossReleased")).toEqual({ type: "bossReleased" });
    expect(m.boss.hp).toBe(m.boss.maxHp);
    expect(view()).toMatchObject({ door: "open", progress: 1 });
    expect(f(spy).score.points).toBeGreaterThanOrEqual(cfg.score.breach);
  });
  it("jamming its devices has a shorter waiting time than jamming others", () => {
    const at = (s: number) => { const p = map.stations[s]!.pos; for (let a = 0; a < 63; a++) for (const r of [1, 1.3]) { put(spy, p.x + Math.sin(a / 10) * r, p.z + Math.cos(a / 10) * r); if (m.nearStation(f(spy), s, 1.7)) return; } throw new Error("no place"); };
    at(panel); expect(m.spyAct(spy, { kind: "jam" })).toBeNull();
    expect(m.stateFor(spy).sabotage.jam).toBe(C.jamCooldown * 1000);
    f(spy).ready.jam = 0; at(20); m.spyAct(spy, { kind: "jam" });
    expect(m.stateFor(spy).sabotage.jam).toBe(cfg.spy.jam.cooldown * 1000);
  });
});

describe("the two phases", () => {
  it("everyone stands still and is safe while the cell opens; then all spies change once", () => {
    late(); smash(battery, panel); scatter(); open(); run(C.openTime + 0.1);
    expect(m.stateFor(crew[0]!)).toMatchObject({ phase: "awakening", spies: [] }); // not yet told
    expect(m.snapshotFor(crew[0]!).boss.at).not.toBeNull(); // everyone watches it
    const from = { ...f(crew[0]!).state.pos };
    run(1, { [crew[0]!]: { moveZ: 1 } });
    m.hurtPlayer(f(crew[0]!), 50, null);
    expect([f(crew[0]!).state.pos.z, f(crew[0]!).hp]).toEqual([from.z, 100]);
    expect(m.useSkill(crew[0]!, null)).toBe("invalid");
    run(C.cinematic);
    expect(events.filter((e) => e.type === "awakening")).toEqual([{ type: "awakening", slots: [spy] }]);
    // The crew gets no list. Who meets an awakened spy sees what they are.
    expect(m.stateFor(crew[0]!).spies).toEqual([]);
    put(spy, -28, 19); put(crew[0]!, -26.6, 19); put(crew[1]!, 58.5, 10); m.seenAt.clear();
    expect(sees(crew[0]!).find((o: number[]) => slotOf(o[0]!) === spy)[8]).toBe(professionIds.indexOf("support") + 1);
    expect(sees(crew[1]!)).toEqual([]);
    expect([f(spy).hp, m.snapshotFor(spy).me.maxHp]).toEqual([HP, HP]);
    m.awakening.begin();
    run(5);
    expect(count("awakening") + count("bossReleased")).toBe(2);
    expect(f(spy).hp).toBe(HP);
    expect(f(crew[0]!).state.immobile).toBe(false);
  });
  it("nothing sent to the crew before the change tells who the spies are", () => {
    make(8, 2);
    late(); smash(battery, panel, recorder); scatter(); open();
    for (let i = 0; i < 20; i++) {
      run((C.openTime + C.cinematic - 0.5) / 20);
      for (const s of crew) {
        const st = m.stateFor(s);
        expect([st.role, st.spies, st.awakened, st.sabotage]).toEqual(["crew", [], null, null]);
        expect(m.snapshotFor(s).others.some((o: number[]) => o[6]! & (EntityFlag.Awakened | EntityFlag.Casting | EntityFlag.Shielded))).toBe(false);
        expect(m.snapshotFor(s).tracks).toEqual([]);
      }
    }
    expect(m.released).toBe(true);
    expect(JSON.stringify(events.filter((e) => ["door", "layer", "bossReleased"].includes(e.type)))).not.toContain("slot");
  });
  it("a spy who comes back gets the whole state again; one who leaves takes nothing along", () => {
    make(5, 1, "programmer"); awaken(); cast();
    m.resetInput(spy);
    expect(m.stateFor(spy)).toMatchObject({ phase: "awakening", role: "spy", awakened: { profession: "programmer" } });
    expect(m.stateFor(spy).awakened.activeMs).toBeGreaterThan(0);
    m.remove(spy); run(0.1);
    expect(m.awakening.things).toEqual([]);
    expect(m.result).toBeNull();
  });
  it("no meetings after the escape", () => {
    awaken(); put(crew[0]!, 0, 14.2);
    expect(m.callMeeting(crew[0]!)).toBe("escaped");
  });
  it("spies are faster and hit harder; the crew is not", () => {
    awaken();
    const speed = (s: number) => { put(s, -20, 0); run(1, { [s]: { moveZ: 1, yaw: Math.PI / 2 } }); return Math.hypot(f(s).state.vel.x, f(s).state.vel.z); };
    expect(speed(spy)).toBeCloseTo(4 * A.speed);
    expect(speed(crew[0]!)).toBeCloseTo(4);
    m.hurtPlayer(f(crew[0]!), 20, f(spy));
    expect(f(crew[0]!).hp).toBe(100 - 20 * A.damage);
  });
});

describe("one side", () => {
  it("the boss, spies and their grenades do not hurt each other; the crew hurts all of them", () => {
    make(8, 2); awaken(20.25, 12.5);
    const other = [...m.fighters.values()].find((x: any) => x.spy && x.slot !== spy).slot, hp = m.boss.hp;
    put(spy, 20.25, 9.8); put(other, 20.25, 8.6);
    m.hurtPlayer(f(other), 30, f(spy)); m.hurtPlayer(f(spy), 30, null); m.hurtBoss(30, f(spy));
    expect([f(other).hp, f(spy).hp, m.boss.hp]).toEqual([HP, HP, hp]);
    f(spy).weapon = "gun"; f(spy).ammo = 9;
    run(0.5, { [spy]: { buttons: Button.Attack } });
    expect(m.boss.hp).toBe(hp);
    f(spy).weapon = null; f(spy).item = "frag"; put(spy, 20.25, 5);
    run(0.1, { [spy]: { buttons: Button.UseItem } }); run(cfg.grenade.fuse + 0.1, { [spy]: {} });
    expect([count("explosion"), m.boss.hp, f(other).hp]).toEqual([1, hp, HP]);
    m.hurtPlayer(f(spy), 30, f(crew[0]!));
    expect(f(spy).hp).toBe(HP - 30);
  });
  it("the boss hunts the crew and passes spies by", () => {
    const { update } = m.boss.constructor.prototype;
    awaken(20.25, 12.5); m.boss.update = update; m.boss.action = "patrol"; m.boss.heading = Math.PI; m.boss.until = 0;
    Object.assign(m.boss, { goal: { x: 20.25, y: 0, z: 4 }, toSearch: [], waitUntil: 0 }); // it was on its way somewhere else
    put(spy, 20.25, 10); put(crew[0]!, 20.25, 5);
    run(6);
    expect(f(spy).hp).toBe(HP);
    expect(f(crew[0]!).hp).toBeLessThan(100);
  });
  it("only the own side is revived and healed", () => {
    awaken(); m.hurtPlayer(f(spy), 999, f(crew[0]!)); put(spy, -20, 0); put(crew[0]!, -21, 0);
    run(cfg.reviveTime + 0.2, { [crew[0]!]: { buttons: Button.Interact } });
    expect(f(spy).status).toBe("downed");
    f(crew[0]!).profession = "support"; f(spy).status = "alive"; f(spy).hp = 10;
    expect(m.useSkill(crew[0]!, null)).toBe("no_target");
  });
});

describe("awakened skills", () => {
  it("are only for awakened spies, warn before they work, and then have to wait", () => {
    expect(m.useAwakened(spy, null)).toBe("invalid"); // still locked
    make(5, 1, "researcher"); awaken();
    expect(m.useAwakened(crew[0]!, null)).toBe("invalid");
    expect(m.useAwakened(spy, null)).toBeNull();
    expect(m.useAwakened(spy, null)).toBe("invalid");
    run(A.cast - 0.1);
    expect(m.stateFor(crew[0]!).fields).toEqual([]);
    expect(events.find((e) => e.type === "cast")).toEqual({ type: "cast", slot: spy, skill: "researcher" });
    run(0.2);
    expect(m.stateFor(crew[0]!).fields).toHaveLength(1);
    expect(m.stateFor(spy).awakened.readyInMs).toBeGreaterThan(39_000);
    expect(m.useAwakened(spy, null)).toBe("not_ready_yet");
    expect(m.stateFor(crew[0]!).awakened).toBeNull();
  });
  it("a blow during the warning cancels it", () => {
    make(5, 1, "technician"); awaken();
    m.useAwakened(spy, null); run(0.3);
    m.hurtPlayer(f(spy), 5, f(crew[0]!)); run(1);
    expect(m.awakening.things).toEqual([]);
    expect(events.find((e) => e.type === "castEnd")).toEqual({ type: "castEnd", slot: spy, done: false });
    expect(m.stateFor(spy).awakened.readyInMs).toBeLessThanOrEqual(A.interrupted * 1000);
  });
  it("programmer: copies look like the spy, even in the data; one hit destroys one", () => {
    make(5, 1, "programmer"); awaken(); put(spy, -20, 0); put(crew[0]!, -26, 0);
    expect(cast()).toBeNull();
    const seen = sees(crew[0]!).filter((o: number[]) => slotOf(o[0]!) === spy);
    expect(seen).toHaveLength(1 + A.skills.programmer.copies);
    expect(seen.every((o: number[]) => o[0]! > 15)).toBe(true); // none has the usual number
    expect(new Set(seen.map((o: number[]) => o[6]! & EntityFlag.Awakened))).toEqual(new Set([EntityFlag.Awakened]));
    const copy = m.awakening.things[0];
    f(crew[0]!).weapon = "gun"; f(crew[0]!).ammo = 5;
    copy.route = []; copy.pos = { x: -23, y: 0, z: 0 }; put(spy, -20, 2);
    m.awakening.run = () => {};
    run(0.4, { [crew[0]!]: { buttons: Button.Attack, yaw: Math.PI / 2, pitch: 0.12 } });
    expect(count("pop")).toBe(1);
    expect(m.awakening.things).toHaveLength(A.skills.programmer.copies - 1);
    run(A.skills.programmer.time);
    expect(sees(crew[0]!).every((o: number[]) => o[0]! < 16)).toBe(true);
  });
  it("network: from station to station, unless the power of the other one is cut", () => {
    make(5, 1, "network"); awaken();
    const [a, b] = [map.network[2]!, map.network[4]!], p = map.stations[a]!.pos;
    expect(m.useAwakened(spy, b)).toBe("too_far");
    put(spy, p.x, p.z - 1);
    expect(m.useAwakened(spy, 0)).toBe("invalid");
    m.setPower("hall", false);
    expect(m.useAwakened(spy, b)).toBe("offline");
    m.setPower("hall", true);
    m.useAwakened(spy, b); run(0.3); m.setPower("hall", false); run(1);
    expect(f(spy).state.pos.x).toBeCloseTo(p.x); // cut in time
    m.setPower("hall", true); f(spy).awake.readyAt = 0;
    expect(cast(b)).toBeNull();
    const to = map.stations[b]!.pos;
    expect(Math.hypot(f(spy).state.pos.x - to.x, f(spy).state.pos.z - to.z)).toBeLessThan(2);
    expect(count("blink")).toBe(1);
  });
  it("security: a shield for the spy and for a boss nearby, broken by damage or a stun grenade", () => {
    make(5, 1, "security"); awaken(-15, 0); put(spy, -20, 0);
    cast();
    const { self } = A.skills.security, shield = m.boss.shield, hp = m.boss.hp;
    expect(shield).toBe(Math.round(m.boss.maxHp * A.skills.security.boss));
    m.hurtPlayer(f(spy), self - 5, f(crew[0]!));
    expect([f(spy).hp, m.snapshotFor(spy).me.shield]).toEqual([HP, 5]);
    m.hurtPlayer(f(spy), 15, f(crew[0]!));
    expect(f(spy).hp).toBe(HP - 10);
    m.hurtBoss(10, f(crew[0]!));
    expect(m.boss.hp).toBe(hp);
    m.awakening.stun({ x: -16, y: 0.2, z: 0 }, 4); run(0.1);
    expect(m.boss.shield).toBe(0);
  });
  it("technician: the drone shoots the nearest in sight and can be shot down", () => {
    make(5, 1, "technician"); awaken(); put(spy, -20, 0); put(crew[0]!, -25, 0);
    cast(); run(A.skills.technician.every * 2 + 0.2);
    expect(count("zap")).toBe(2);
    expect(f(crew[0]!).hp).toBeCloseTo(100 - 2 * A.skills.technician.damage * A.damage);
    expect(m.snapshotFor(crew[0]!).drones).toHaveLength(1);
    m.awakening.damage(m.awakening.things[0], A.skills.technician.hp); run(0.1);
    expect(m.snapshotFor(crew[0]!).drones).toEqual([]);
    expect(count("pop")).toBe(1);
  });
  it("analyst: finds those who stand, not those who crouch, and tells only the spies", () => {
    make(5, 1, "analyst"); awaken(); put(spy, -20, 12);
    m.useAwakened(spy, null); run(A.cast + A.skills.analyst.every + 0.1, { [crew[0]!]: { buttons: Button.Crouch } });
    const found = m.snapshotFor(spy).tracks.map((t: number[]) => t[0]);
    expect(found).toContain(crew[1]!);
    expect(found).not.toContain(crew[0]!);
    expect(m.snapshotFor(crew[1]!)).toMatchObject({ tracks: [], me: { tracked: true } });
    run(A.skills.analyst.time + A.skills.analyst.shown, { [crew[0]!]: { buttons: Button.Crouch } });
    expect(m.snapshotFor(spy).tracks).toEqual([]);
  });
  it("operator: takes a zone over until its power is cut", () => {
    make(5, 1, "operator"); awaken(); put(spy, -20, 0);
    const c = map.cameras.find((x) => x.zone === "canteen")!, floor = NavGrid.for(map).nodes;
    // A place in its picture with nothing in between.
    const spot = floor.find((n) => zoneAt(map, n.x, n.z)?.id === "canteen" && inPicture(c, cfg.cctv.fov, n) && m.clear(c.pos, { ...n, y: 1.1 }))!;
    put(crew[0]!, spot.x, spot.z);
    expect(cast(c.id)).toBeNull(); run(0.3);
    expect(m.stateFor(crew[1]!).offline.length).toBeGreaterThan(0);
    expect(m.snapshotFor(spy).tracks.map((t: number[]) => t[0])).toContain(crew[0]!);
    expect(m.snapshotFor(spy).me.cctv.camera).toBe(c.id);
    m.setPower("canteen", false); run(A.skills.analyst.shown + 0.3);
    expect(m.snapshotFor(spy).tracks).toEqual([]);
    expect(m.useAwakened(spy, c.id)).toBe("invalid"); // hands are on the screen
  });
  it("researcher: the field slows and weakens the crew inside, nobody else; a stun grenade ends it", () => {
    make(5, 1, "researcher"); awaken(); put(spy, -20, 0); put(crew[0]!, -22, 0); put(crew[1]!, -4, 0);
    cast(); run(0.1);
    expect([f(crew[0]!).state.pace, f(crew[1]!).state.pace, f(spy).state.pace]).toEqual([A.skills.researcher.speed, 1, A.speed]);
    m.hurtPlayer(f(spy), 10, f(crew[0]!));
    expect(f(spy).hp).toBe(HP - 10 * A.skills.researcher.damage);
    expect(m.snapshotFor(crew[0]!).me.weakened).toBe(true);
    m.awakening.stun({ x: -20, y: 0.2, z: 0 }, 4); run(0.1);
    expect(f(crew[0]!).state.pace).toBe(1);
    expect(f(spy).state.immobile).toBe(true); // stunned as well
    run(A.stunned); expect(f(spy).state.immobile).toBe(false);
  });
  it("support: heals the boss and spies over time, never into an earlier stage, until hit", () => {
    make(5, 1, "support"); awaken(-15, 0); put(spy, -20, 0);
    expect(m.useAwakened(spy, null)).toBe("no_target");
    f(spy).hp = 60; m.boss.hp = m.boss.maxHp * 0.7;
    cast(); run(A.skills.support.time + 0.1);
    expect(m.boss.hp / m.boss.maxHp).toBeCloseTo(0.7 + A.skills.support.boss, 2);
    expect(f(spy).hp).toBeCloseTo(100, 0);
    m.boss.stage = 2; m.boss.hp = m.boss.maxHp * 0.59; f(spy).awake.readyAt = 0;
    cast(); run(A.skills.support.time + 0.1);
    expect(m.boss.hp).toBeCloseTo(m.boss.maxHp * 0.6);
    m.boss.hp = m.boss.maxHp * 0.4; f(spy).awake.readyAt = 0;
    cast(); run(1); m.hurtPlayer(f(spy), 1, f(crew[0]!));
    const hp = m.boss.hp; run(2);
    expect(m.boss.hp).toBe(hp);
  });
  it("every profession can use its skill, and it ends by itself", () => {
    for (const job of professionIds) {
      make(5, 1, job); awaken(-15, 0);
      const p = map.stations[map.network[2]!]!.pos;
      put(spy, p.x, p.z - 1); m.boss.hp *= 0.9; m.boss.pos.x = p.x - 5;
      expect(cast(job === "network" ? map.network[4]! : job === "operator" ? 0 : undefined), job).toBeNull();
      expect(events.at(-1) && events.some((e) => e.type === "castEnd" && e.done), job).toBe(true);
      run(13);
      expect(m.stateFor(spy).awakened.activeMs, job).toBe(0);
      expect([m.awakening.things.length, m.stateFor(spy).fields.length, m.boss.shield], job).toEqual([0, 0, 0]);
    }
  });
});

describe("the end", () => {
  const finishMain = () => { for (const t of m.tasks.tasks) if (t.kind === "main") t.step = 99; };
  it("the crew wins by killing the boss with someone left, even lying down; all spies lose with it", () => {
    awaken();
    for (const s of crew.slice(1)) f(s).status = "ghost";
    m.hurtPlayer(f(crew[0]!), 999, null);
    m.boss.hp = 0; m.checkEnd();
    expect(m.result).toMatchObject({ winner: "crew", reason: "boss_dead" });
  });
  it("the boss side wins when nobody of the crew is left, even if the boss fell in the same moment", () => {
    awaken(); m.boss.hp = 0;
    for (const s of crew) f(s).status = "ghost";
    m.checkEnd();
    expect(m.result).toMatchObject({ winner: "boss", reason: "all_down" });
  });
  it("while the boss is locked up the crew wins by finishing the main tasks", () => {
    finishMain(); run(0.1);
    expect([m.released, m.result]).toMatchObject([false, { winner: "crew", reason: "tasks" }]);
  });
  it("once the boss is out finished tasks only thin its armour, and there is no end by time", () => {
    awaken(); scatter(); finishMain(); m.checkEnd();
    expect([m.result, m.stateFor(crew[0]!).boss.armor]).toEqual([null, 0]);
    m.tick += 3 * 3600 * TICK_RATE; m.checkEnd();
    expect(m.result).toBeNull();
    m.boss.hp = 0; m.checkEnd();
    expect(m.result).toMatchObject({ winner: "crew", reason: "boss_dead" });
  });
  it("without a spy at the door the cell never opens", () => {
    smash(battery, panel, generator, recorder); m.tick = 3600 * TICK_RATE; run(1);
    expect([m.released, view().door]).toEqual([false, "ready"]);
  });
});

describe("what the host can set", () => {
  it("strength of the boss, which also grows with the crew", () => {
    const hp = (n: number, p?: BossPower) => { make(n, 1, "support", p); return m.boss.maxHp; };
    expect(hp(5)).toBe(cfg.boss.baseHp + 4 * cfg.boss.hpPerPlayer);
    expect(hp(10)).toBeGreaterThan(hp(5));
    expect([hp(5, "easy"), hp(5, "hard")]).toEqual([cfg.boss.power.easy, cfg.boss.power.hard].map((k) => Math.round(hp(5) * k)));
  });
  it("requests are checked", () => {
    expect(schemas["room:settings"].safeParse({ spies: 2, bossPower: "hard" }).success).toBe(true);
    for (const bad of [{ spies: 9 }, { bossPower: "god" }, { durationMin: 15 }, { hp: 1 }]) expect(schemas["room:settings"].safeParse(bad).success).toBe(false);
    expect(schemas["awaken:use"].safeParse({ target: 3.5 }).success).toBe(false);
    expect(schemas["spy:act"].safeParse({ kind: "release" }).success).toBe(true);
  });
});
