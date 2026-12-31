import { beforeEach, describe, expect, it } from "vitest";
import { TICK_DT, dutyIds, lookIds, matchConfig, movementConfig, officeMap, roomConfig, hub, type LobbyEvent, type LobbySnapshot, type MatchState, type MoveInput, type RoomView, type Snapshot } from "@its/shared";
import { GameRoom, type Conn } from "../src/GameRoom.ts";

class FakeConn implements Conn {
  view: RoomView | null = null;
  snaps: Snapshot[] = [];
  reason: string | null = null;
  state(v: RoomView) { this.view = v; }
  snapshot(s: Snapshot) { this.snaps.push(s); }
  halls: LobbySnapshot[] = [];
  lobby(s: LobbySnapshot) { this.halls.push(s); }
  heard: LobbyEvent[] = [];
  lobbyEvent(e: LobbyEvent) { this.heard.push(e); }
  matches: MatchState[] = [];
  match(s: MatchState) { this.matches.push(s); }
  events() {}
  task() {}
  rtt() { return 0; }
  closed(r: string) { this.reason = r; }
  get last() { return this.snaps.at(-1)!; }
}

let room: GameRoom, now: number, conns: Record<string, FakeConn>;
const make = (o = {}) => new GameRoom({ code: "TEST22", map: officeMap, minPlayers: 2, countdownMs: 0, ...o });
const enter = (id: string, name = id) => { conns[id] = new FakeConn(); return room.join(id, name, conns[id]); };
const hand = (id: string) => room.view(now, id).myDuty;
/** Confirms the first of the three functional roles, without which nobody can get ready. */
const pick = (...ids: string[]) => { for (const id of ids) expect(room.chooseDuty(id, hand(id)!.offer[0]!)).toBeNull(); };
const join = (id: string, name = id) => { const error = enter(id, name); if (!error) pick(id); return error; };
const run = (ms: number, each?: (i: number) => void) => {
  for (let i = 0; i < Math.round(ms / (TICK_DT * 1000)); i++) { now += TICK_DT * 1000; each?.(i); room.update(now); }
};
const move = (seq: number, p: Partial<MoveInput> = {}): MoveInput => ({ seq, moveX: 0, moveZ: 1, yaw: 0, pitch: 0, buttons: 0, ...p });
/** Starts, and says for everyone that the map is built. The first tick of the match comes next. */
const start = () => {
  const host = room.view(now).hostId, error = room.start(host, now);
  if (error) return error;
  room.update(now);
  for (const id of room.playerIds()) room.setLoaded(id);
  return null;
};
const begin = () => { join("a"); join("b"); room.setReady("b", true); expect(start()).toBeNull(); };
beforeEach(() => { now = 1000; conns = {}; room = make(); });

describe("characters", () => {
  it("every character moves and lives by the same rules", () => {
    const play = (look: (typeof lookIds)[number]) => {
      now = 1000; conns = {}; room = make({ seed: 7 });
      for (const id of ["a", "b"]) room.join(id, id, conns[id] = new FakeConn(), look);
      pick("a", "b");
      room.setReady("b", true);
      start();
      run(3000, (i) => room.pushInputs("a", [move(i, { yaw: i / 40, buttons: i % 50 < 25 ? 2 : 0 })]));
      const { self, me } = conns["a"]!.last;
      return { self, me, seen: conns["b"]!.last.others };
    };
    const first = play("default");
    expect(first.self.pos).not.toEqual(officeMap.spawns[0]);
    for (const look of lookIds) expect(play(look), look).toEqual(first);
  });
});

describe("lobby", () => {
  it("takes 15 players with their own slots and refuses the 16th", () => {
    for (let i = 0; i < 15; i++) expect(join(`p${i}`)).toBeNull();
    expect(join("p15")).toBe("room_full");
    expect(new Set(room.view(now).players.map((p) => p.slot)).size).toBe(15);
  });
  it("gives equal names a number within the length limit", () => {
    join("a", "Nguyễn Văn An Bìn"); join("b", "nguyễn văn an bìn");
    const names = room.view(now).players.map((p) => p.name);
    expect(names[1]).toMatch(/ \(2\)$/);
    expect(names[1]!.length).toBeLessThanOrEqual(roomConfig.nameLength);
  });
  it("only the host starts, with enough ready players", () => {
    join("a");
    expect(room.start("a", now)).toBe("not_enough_players");
    join("b");
    expect(room.start("b", now)).toBe("not_host");
    expect(room.start("a", now)).toBe("not_ready");
    room.setReady("b", true);
    expect(room.start("a", now)).toBeNull();
    expect(room.start("a", now)).toBe("wrong_phase");
  });
  it("only the host sets spies and boss, everyone sees it, and never during a match", () => {
    join("a"); join("b");
    expect(room.setSettings("b", { bossPower: "hard" })).toBe("not_host");
    expect(room.setSettings("a", { spies: 1, bossPower: "hard" })).toBeNull();
    expect(room.setSettings("a", { bossPower: "easy" })).toBeNull(); // leaves the others alone
    run(100);
    expect(conns["b"]!.view).toMatchObject({ spies: 1, bossPower: "easy", endsInMs: null });
    room.setReady("b", true);
    expect(start()).toBeNull();
    expect(room.setSettings("a", { bossPower: "hard" })).toBe("wrong_phase");
    run(100);
    // More spies than the group can bear are cut down to the limit.
    const roles = Object.values(conns).map((c) => c.matches.at(-1)!.role);
    expect(roles.filter((r) => r === "spy").length).toBeLessThanOrEqual(matchConfig.spy.max(2));
  });
  it("kicks for good, and never during a match", () => {
    join("a"); join("b"); join("c");
    expect(room.kick("b", "a")).toBe("not_host");
    expect(room.kick("a", "a")).toBe("invalid");
    expect(room.kick("a", "c")).toBeNull();
    expect(conns["c"]!.reason).toBe("kicked");
    expect(join("c")).toBe("kicked");
    room.setReady("b", true); room.start("a", now);
    expect(room.kick("a", "b")).toBe("wrong_phase");
  });
});

describe("functional roles in the hall", () => {
  const settle = () => { room.setReady("b", true); expect(start()).toBeNull(); run(100); };
  it("deals three to each, which only they are told, and their choice stays with them too", () => {
    const names = Array.from({ length: 15 }, (_, i) => `p${i}`);
    for (const id of names) expect(enter(id)).toBeNull();
    const hands = names.map((id) => hand(id)!);
    for (const h of hands) { expect(new Set(h.offer).size).toBe(3); expect(h.chosen).toBeNull(); }
    expect(new Set(hands.map((h) => h.offer.join())).size).toBeGreaterThan(5); // each has their own
    names.forEach((id, i) => expect(room.chooseDuty(id, hands[i]!.offer[i % 3]!)).toBeNull());
    run(100);
    for (const [i, id] of names.entries()) {
      const { myDuty, ...rest } = conns[id]!.view!;
      expect(myDuty).toEqual({ offer: hands[i]!.offer, chosen: hands[i]!.offer[i % 3] });
      expect(JSON.stringify([rest, conns[id]!.halls, conns[id]!.heard])).not.toMatch(new RegExp(`"(${dutyIds.join("|")})"`));
    }
    expect(room.view(now).myDuty).toBeNull();
  });
  it("sends the others nothing when somebody chooses, not even an empty message", () => {
    join("a"); enter("b"); run(100);
    let told = 0;
    const see = conns["a"]!; see.state = (v) => { told++; see.view = v; };
    pick("b"); room.setProfession("b", "analyst"); run(100);
    expect(told).toBe(0);
    expect(conns["b"]!.view).toMatchObject({ myProfession: "analyst", myDuty: { chosen: hand("b")!.offer[0] } });
  });
  it("takes only one of the three", () => {
    enter("a");
    expect(room.chooseDuty("a", dutyIds.find((d) => !hand("a")!.offer.includes(d))!)).toBe("invalid");
    expect(hand("a")!.chosen).toBeNull();
  });
  it("lets nobody get ready, nor the host start, without one", () => {
    enter("a"); enter("b");
    expect(room.setReady("b", true)).toBe("need_duty");
    pick("b");
    expect(room.setReady("b", true)).toBeNull();
    expect(room.start("a", now)).toBe("need_duty");
    pick("a");
    expect(room.start("a", now)).toBeNull();
  });
  it("is settled by being ready, and may be changed within the same three after taking that back", () => {
    join("a"); join("b"); const { offer } = hand("b")!;
    room.setProfession("b", "analyst"); room.setReady("b", true);
    expect(room.chooseDuty("b", offer[1]!)).toBe("ready_locked");
    expect(room.setProfession("b", "network")).toBe("ready_locked");
    expect(room.setProfession("b", undefined, "support")).toBeNull(); // what one says to the others may still change
    room.setReady("b", false);
    expect(hand("b")!.offer).toEqual(offer);
    expect(room.chooseDuty("b", offer[1]!)).toBeNull();
    expect(room.setProfession("b", "network")).toBeNull();
    expect(hand("b")).toEqual({ offer, chosen: offer[1] });
  });
  it("deals nothing new for a lost connection, for leaving and coming back, or for a countdown that stopped", () => {
    join("a"); join("b"); join("c"); const before = hand("b");
    room.detach("b", conns["b"]!, now); run(1000);
    room.attach("b", conns["b"]!); expect(hand("b")).toEqual(before);
    room.leave("b"); enter("b"); expect(hand("b")).toEqual(before);
    room = make({ countdownMs: 5000 }); join("a"); join("b"); const mine = hand("b");
    room.setReady("b", true); room.start("a", now); run(500);
    expect(room.chooseDuty("a", hand("a")!.offer[1]!)).toBe("wrong_phase");
    room.cancel("a"); expect(hand("b")).toEqual(mine);
  });
  it("goes into the match as chosen, whatever the side, and is gone from the hall", () => {
    const sides = new Set<string>();
    for (let i = 0; i < 40; i++) {
      room = make({ spies: 1 }); join("a"); join("b");
      const mine = hand("b")!.offer[2]!; room.chooseDuty("b", mine); settle();
      const s = conns["b"]!.matches.at(-1)!;
      expect(s.duty.id).toBe(mine);
      expect(conns["b"]!.view!.myDuty).toBeNull();
      expect(room.chooseDuty("b", mine)).toBe("wrong_phase");
      expect(JSON.stringify(conns["a"]!.matches.at(-1)!.duty)).toContain(conns["a"]!.matches.at(-1)!.duty.id);
      sides.add(s.role);
    }
    expect(sides.size).toBe(2);
  });
  it("deals again for the next match, but not to whoever has waited for it with a hand", () => {
    join("a"); join("b"); settle(); join("late"); const waiting = hand("late");
    expect(waiting!.chosen).not.toBeNull();
    let fresh = 0;
    for (let i = 0; i < 12; i++) {
      const old = conns["a"]!.matches.at(-1)!.duty.id;
      room["match"]!["finish"]("crew", "tasks"); run(16_000);
      expect(room.view(now).phase).toBe("lobby");
      expect(hand("a")!.chosen).toBeNull();
      if (!hand("a")!.offer.includes(old!)) fresh++;
      if (i === 0) expect(hand("late")).toEqual(waiting);
      pick("a", "b"); if (i === 0) room.leave("late");
      settle();
    }
    expect(fresh).toBeGreaterThan(0);
  });
  it("keeps the choices when the host changes", () => {
    join("a"); join("b"); join("c"); const before = [hand("b"), hand("c")];
    room.setReady("b", true); room.setReady("c", true); room.leave("a");
    expect(room.view(now).hostId).toBe("b");
    expect([hand("b"), hand("c")]).toEqual(before);
    expect(start()).toBeNull();
  });
});

describe("professions", () => {
  it("allows two of each, tells the real one only to its owner and shows claims to all", () => {
    join("a"); join("b"); join("c");
    expect(room.setProfession("a", "programmer", "analyst")).toBeNull();
    expect(room.setProfession("b", "programmer", null)).toBeNull();
    expect(room.setProfession("c", "programmer", null)).toBe("profession_full");
    expect(room.view(now, "a").myProfession).toBe("programmer");
    for (const v of [room.view(now, "c"), room.view(now)]) {
      expect(v.myProfession).toBeNull();
      expect(JSON.stringify(v)).not.toContain("programmer");
      expect(v.players[0]!.claimed).toBe("analyst");
    }
  });
  it("changes only what was sent", () => {
    join("a");
    room.setProfession("a", "programmer");
    room.setProfession("a", undefined, "analyst");
    expect(room.view(now, "a")).toMatchObject({ myProfession: "programmer", players: [{ claimed: "analyst" }] });
    room.setProfession("a", null);
    expect(room.view(now, "a").myProfession).toBeNull();
  });
  it("gives 15 undecided players professions within the limit", () => {
    for (let i = 0; i < 15; i++) { join(`p${i}`); if (i) room.setReady(`p${i}`, true); }
    start();
    const all = Array.from({ length: 15 }, (_, i) => room.view(now, `p${i}`).myProfession);
    expect(all).not.toContain(null);
    for (const p of new Set(all)) expect(all.filter((x) => x === p).length).toBeLessThanOrEqual(2);
  });
});

describe("host", () => {
  it("passes at once on leaving, and after 15 s on disconnecting", () => {
    join("a"); join("b"); join("c");
    room.leave("a");
    expect(room.view(now).hostId).toBe("b");
    room.detach("b", conns["b"]!, now);
    run(14_800);
    expect(room.view(now).hostId).toBe("b");
    run(300);
    expect(room.view(now).hostId).toBe("c");
  });
  it("stays when the host is back in time", () => {
    join("a"); join("b");
    room.detach("a", conns["a"]!, now); run(10_000); room.attach("a", new FakeConn()); run(20_000);
    expect(room.view(now).hostId).toBe("a");
  });
  it("goes to whoever is connected when everybody was away", () => {
    join("a"); join("b");
    room.detach("a", conns["a"]!, now); room.detach("b", conns["b"]!, now); run(16_000);
    room.attach("b", new FakeConn()); run(100);
    expect(room.view(now).hostId).toBe("b");
  });
});

describe("match", () => {
  it("runs to results and back to the lobby after 15 s", () => {
    begin();
    run(2900); expect(room.view(now)).toMatchObject({ phase: "playing", endsInMs: null });
    for (const slot of [0, 1]) room.inMatch(slot === 0 ? "a" : "b", (m) => { (m as unknown as { fighters: Map<number, { status: string }> }).fighters.get(slot)!.status = "ghost"; });
    run(100); expect(room.view(now)).toMatchObject({ phase: "results", result: { winner: "boss", reason: "all_down" } });
    run(14_700); expect(room.view(now).phase).toBe("results");
    run(400);
    expect(room.view(now)).toMatchObject({ phase: "lobby", endsInMs: null });
    expect(room.view(now).players.every((p) => !p.ready && !p.inMatch)).toBe(true);
  });
  it("a late joiner waits and gets no snapshots", () => {
    begin(); join("late"); run(500);
    expect(conns["late"]!.view!.players.find((p) => p.id === "late")!.inMatch).toBe(false);
    expect(conns["late"]!.snaps).toHaveLength(0);
    expect(conns["a"]!.last.others).toHaveLength(1);
  });
  it("moves by inputs, acknowledges them and shows them to others", () => {
    begin(); run(1000, (i) => room.pushInputs("a", [move(i)]));
    const { ack, self } = conns["a"]!.last;
    expect(ack).toBe(29);
    expect(self.pos.z - officeMap.spawns[0]!.z).toBeGreaterThan(3.5);
    expect(conns["b"]!.last.others[0]!.slice(0, 4)).toEqual([0, ...[self.pos.x, self.pos.y, self.pos.z].map((n) => Math.round(n * 100))]);
  });
  it("sending more or repeated inputs gives no extra speed", () => {
    begin(); let seq = 0;
    const from = officeMap.spawns[0]!.z;
    run(1000, () => room.pushInputs("a", Array.from({ length: 8 }, () => move(seq++))));
    expect(conns["a"]!.last.self.pos.z - from).toBeLessThan((1 + 6 * TICK_DT) * movementConfig.walkSpeed);
    const { pos, ack } = conns["a"]!.last.self && { pos: conns["a"]!.last.self.pos, ack: conns["a"]!.last.ack };
    run(100, () => room.pushInputs("a", [move(ack - 5)]));
    expect(conns["a"]!.last.ack).toBeGreaterThanOrEqual(ack);
    expect(conns["a"]!.last.self.pos.z - pos.z).toBeLessThan(1);
  });
  it("a network stall costs no distance once the inputs arrive", () => {
    begin(); let seq = 0; const waiting: MoveInput[] = [];
    run(2000, (i) => {
      waiting.push(move(seq++));
      if (i < 20 || i > 24) room.pushInputs("a", waiting.splice(0));
    });
    expect(conns["a"]!.last.ack).toBe(59);
  });
  it("a silent player falls to the ground and then stands still", () => {
    begin(); let seq = 0;
    run(200, () => room.pushInputs("a", [move(seq++, { buttons: 1 })]));
    expect(conns["a"]!.last.self.grounded).toBe(false);
    run(2000);
    const s = conns["a"]!.last.self;
    expect(s).toMatchObject({ grounded: true, vel: { x: 0, z: 0 } });
  });
  it("keeps the character for 30 s, then ends when nobody is left", () => {
    begin(); let seq = 0;
    run(1000, () => room.pushInputs("a", [move(seq++)]));
    const at = conns["a"]!.last.self.pos.z;
    const old = conns["a"]!;
    const next = new FakeConn();
    room.attach("a", next);
    room.detach("a", old, now); // the replaced socket closes afterwards
    run(200, (i) => room.pushInputs("a", [move(i, { moveZ: 0 })])); // counting starts from zero again
    expect(next.last.ack).toBeGreaterThanOrEqual(4);
    expect(next.last.self.pos.z).toBeGreaterThanOrEqual(at);
    room.detach("a", next, now); room.detach("b", conns["b"]!, now);
    run(29_000); expect(room.empty).toBe(false);
    run(1500); expect(room.empty).toBe(true);
  });
  it("puts all 15 players in every snapshot at a small size", () => {
    for (let i = 0; i < 15; i++) { join(`p${i}`); if (i) room.setReady(`p${i}`, true); }
    expect(start()).toBeNull();
    let seq = 0;
    run(1000, () => { for (let i = 0; i < 15; i++) room.pushInputs(`p${i}`, [move(seq, { yaw: i, buttons: 2 })]); seq++; });
    expect(conns["p3"]!.last.others).toHaveLength(14);
    expect(JSON.stringify(conns["p3"]!.last).length * 15).toBeLessThan(30_000); // bytes per second
  });
});

describe("hall", () => {
  const at = (id: string) => conns[id]!.halls.at(-1)!;
  const slow = () => { room = make({ countdownMs: 5000 }); join("a", "An"); join("b", "Bình"); join("c", "Chi"); room.setReady("b", true); room.setReady("c", true); };
  const phase = () => room.view(now).phase;

  it("shows everyone else where the server moved them, and nothing about professions", () => {
    join("a"); join("b"); room.setProfession("a", "programmer", "analyst");
    run(1000, (i) => room.pushInputs("a", [move(i, { yaw: Math.PI / 2 })]));
    const { self, ack } = at("a");
    expect(ack).toBe(29);
    expect(self.pos.x - hub.spawns[0]!.x).toBeGreaterThan(3);
    expect(at("b").others).toEqual([[0, Math.round(self.pos.x * 100), 0, Math.round(self.pos.z * 100), 157, 400, 1, 0, 0]]);
    expect(JSON.stringify([conns["b"]!.halls, conns["b"]!.heard, conns["b"]!.view])).not.toContain("programmer");
    expect(conns["b"]!.snaps).toHaveLength(0);
  });
  it("gives no extra speed for more inputs, and walls hold", () => {
    join("a"); let seq = 0;
    run(1000, () => room.pushInputs("a", Array.from({ length: 8 }, () => move(seq++, { yaw: Math.PI }))));
    expect(hub.spawns[0]!.z - at("a").self.pos.z).toBeLessThan((1 + 6 * TICK_DT) * movementConfig.walkSpeed);
    run(6000, () => room.pushInputs("a", [move(seq++, { yaw: Math.PI, buttons: 2 })]));
    expect(at("a").self.pos.z).toBeCloseTo(-14 + movementConfig.radius, 1);
  });
  it("takes away those who leave or lose the connection, and shows them again where they were", () => {
    join("a"); join("b", "Bình"); let seq = 0;
    run(1000, () => room.pushInputs("b", [move(seq++, { yaw: Math.PI })]));
    run(300, () => room.pushInputs("b", [move(seq++, { moveZ: 0 })]));
    const before = at("a").others[0]!;
    room.detach("b", conns["b"]!, now); run(200);
    expect(at("a").others).toHaveLength(0);
    room.attach("b", conns["b"] = new FakeConn()); run(200);
    expect(at("a").others[0]!.slice(0, 4)).toEqual(before.slice(0, 4));
    room.leave("b"); run(200);
    expect(at("a").others).toHaveLength(0);
    expect(conns["a"]!.heard).toEqual([{ type: "joined", name: "Bình" }, { type: "dropped", name: "Bình" }, { type: "returned", name: "Bình" }, { type: "left", name: "Bình" }]);
  });
  it("puts 15 people on 15 places", () => {
    for (let i = 0; i < 15; i++) join(`p${i}`);
    run(100);
    const places = [...at("p0").others.map((o) => `${o[1]},${o[3]}`), `${Math.round(at("p0").self.pos.x * 100)},${Math.round(at("p0").self.pos.z * 100)}`];
    expect(new Set(places).size).toBe(15);
    expect(JSON.stringify(at("p0")).length * 15).toBeLessThan(20_000); // bytes per second
  });
  it("counts down for everyone at once with everything locked, loads, and starts everyone in the same tick", () => {
    slow();
    expect(room.start("a", now)).toBeNull();
    run(1000);
    for (const id of ["a", "b", "c"]) expect(conns[id]!.view).toMatchObject({ phase: "countdown", endsInMs: 4967 });
    expect(room.setReady("b", false)).toBe("wrong_phase");
    expect(room.setProfession("b", "analyst")).toBe("wrong_phase");
    expect(room.setSettings("a", { spies: 1 })).toBe("wrong_phase");
    run(4100);
    expect(phase()).toBe("loading");
    for (const id of ["a", "b", "c"]) { expect(conns[id]!.snaps).toHaveLength(0); expect(conns[id]!.matches).toHaveLength(0); } // nobody learns a side yet
    room.setLoaded("a"); room.setLoaded("b"); run(5000);
    expect(phase()).toBe("loading");
    expect(conns["a"]!.view!.players.map((p) => p.loaded)).toEqual([true, true, false]);
    room.setLoaded("c"); run(200);
    expect(phase()).toBe("playing");
    expect(new Set(["a", "b", "c"].map((id) => conns[id]!.snaps[0]!.tick)).size).toBe(1);
  });
  it("says that the match has begun before it says anything about the match", () => {
    join("a"); join("b"); room.setReady("b", true);
    const order: string[] = [], c = conns["b"]!;
    c.state = (v) => { c.view = v; order.push(v.phase); };
    c.match = () => { order.push("side"); };
    expect(start()).toBeNull();
    run(300);
    expect(order).toContain("side");
    expect(order[order.indexOf("side") - 1]).toBe("playing");
  });
  it("does not wait forever for a slow or missing player", () => {
    slow(); room.start("a", now); run(5100);
    room.setLoaded("a"); room.setLoaded("b"); room.detach("c", conns["c"]!, now); run(2100);
    expect(phase()).toBe("playing");
    slow(); room.start("a", now); run(5100); room.setLoaded("a"); run(26_000);
    expect(phase()).toBe("playing");
  });
  it.each([["leaves", () => room.leave("c")], ["drops out", () => room.detach("c", conns["c"]!, now)], ["was the host", () => room.leave("a")]])("stops the countdown when someone %s, and the others stay ready", (_, go) => {
    slow(); room.start("a", now); run(2000); go(); run(6000);
    expect(phase()).toBe("lobby");
    expect(conns["b"]!.heard.some((e) => e.type === "cancelled")).toBe(true);
    expect(room.view(now).players.find((p) => p.id === "b")!.ready).toBe(true);
  });
  it("lets only the host stop the countdown", () => {
    slow(); expect(room.cancel("a")).toBe("wrong_phase");
    room.start("a", now); run(500);
    expect(room.cancel("b")).toBe("not_host");
    expect(room.cancel("a")).toBeNull();
    expect(phase()).toBe("lobby");
  });
  it("keeps whoever comes during the countdown for the next match", () => {
    slow(); room.start("a", now); run(1000); join("d"); run(4200);
    for (const id of ["a", "b", "c"]) room.setLoaded(id);
    expect(room.setLoaded("d")).toBe("wrong_phase");
    run(2500);
    expect(phase()).toBe("playing");
    expect(conns["d"]!.snaps).toHaveLength(0);
    expect(at("d").others).toHaveLength(0); // the others are in the match
  });
  it("carries messages through the hall only", () => {
    begin(); join("late", "Muộn"); run(3000);
    expect(room.chat("a", "xin chào", now)).toBe("wrong_phase");
    expect(room.chat("late", "có ai không", now)).toBeNull();
    expect(room.chat("late", "nữa", now)).toBe("rate_limited");
    expect(conns["late"]!.heard.at(-1)).toEqual({ type: "chat", slot: 2, name: "Muộn", text: "có ai không" });
    expect(conns["a"]!.heard.some((e) => e.type === "chat")).toBe(false);
  });
});
