import { afterEach, beforeEach, expect, it } from "vitest";
import { io, type Socket } from "socket.io-client";
import { dutyIds, type RoomView, type Snapshot } from "@its/shared";
import { readConfig } from "../src/config.ts";
import { originAllowed } from "../src/gateway.ts";
import { startServer } from "../src/server.ts";
import { Sessions } from "../src/session.ts";

let server: Awaited<ReturnType<typeof startServer>>;
let sockets: Socket[] = [];
beforeEach(async () => { server = await startServer(readConfig({ PORT: "0", MIN_PLAYERS: "2", COUNTDOWN_MS: "0" })); });
afterEach(async () => { for (const s of sockets) s.disconnect(); sockets = []; await server.stop(); });

interface Client { socket: Socket; id: string; token: string; room: RoomView | null; hand: RoomView["myDuty"]; call(e: string, p?: unknown): Promise<any>; }
async function connect(token?: string, headers?: Record<string, string>): Promise<Client> {
  const socket = io(`http://127.0.0.1:${server.port}`, { transports: ["websocket"], forceNew: true, reconnection: false, auth: { token }, extraHeaders: headers });
  sockets.push(socket);
  const s = await new Promise<any>((ok, no) => { socket.once("session", ok); socket.once("connect_error", no); });
  const c: Client = { socket, id: s.playerId, token: s.token, room: s.room, hand: s.room?.myDuty ?? null, call: async (e, p = {}) => { const r = await socket.timeout(2000).emitWithAck(e, p); if (r.ok && r.data?.myDuty) c.hand = r.data.myDuty; return r; } };
  socket.on("room:state", (r: RoomView) => { c.hand = r.myDuty; });
  return c;
}
const next = <T>(s: Socket, e: string, ok: (v: T) => boolean = () => true) =>
  new Promise<T>((done) => { const f = (v: T) => { if (ok(v)) { s.off(e, f); done(v); } }; s.on(e, f); });
async function pair() {
  const a = await connect(), b = await connect();
  const { data } = await a.call("room:create", { name: "An" });
  await b.call("room:join", { name: "Bình", code: data.code.toLowerCase() });
  return { a, b, code: data.code as string };
}

/** Confirms the first of the own three functional roles. */
const pick = async (c: Client) => { const r = await c.call("room:duty", { duty: c.hand!.offer[0] }); expect(r.ok).toBe(true); };

/** Starts, and answers for both that the map is built. */
async function start(...all: Client[]) {
  const loading = next<RoomView>(all[0]!.socket, "room:state", (r) => r.phase === "loading");
  const reply = await all[0]!.call("room:start");
  if (reply.ok) { await loading; for (const c of all) await c.call("room:loaded"); }
  return reply;
}

it("creates, joins by code, starts and shares movement", async () => {
  const { a, b } = await pair();
  expect((await a.call("room:start")).error).toBe("not_ready");
  expect((await b.call("room:ready", { ready: true })).error).toBe("need_duty");
  await pick(a); await pick(b);
  await b.call("room:ready", { ready: true });
  expect((await start(a, b)).ok).toBe(true);
  let seq = 0;
  const timer = setInterval(() => a.socket.emit("input", [{ seq: seq++, moveX: 0, moveZ: 1, yaw: 0, pitch: 0, buttons: 0 }]), 33);
  const moved = await next<Snapshot>(b.socket, "snapshot", (s) => (s.others[0]?.[3] ?? -1900) > -1800);
  clearInterval(timer);
  expect(moved.others[0]![0]).toBe(0);
});

it("tells the others which character was chosen, and accepts only known ones", async () => {
  const a = await connect(), b = await connect(), c = await connect();
  expect((await a.call("room:create", { name: "An", look: "dragon" })).error).toBe("invalid");
  const { data } = await a.call("room:create", { name: "An", look: "kitty" });
  const seen = next<{ players: { look: string }[] }>(a.socket, "room:state", (r) => r.players.length === 3);
  await b.call("room:join", { name: "Bình", code: data.code, look: "comet" });
  await c.call("room:join", { name: "Chi", code: data.code }); // an older client says nothing
  expect((await seen).players.map((p) => p.look)).toEqual(["kitty", "comet", "default"]);
});

it("a functional role is chosen in the hall, survives a new connection, reaches the match and never reaches the others", async () => {
  const { a, b } = await pair(), heard: string[] = [];
  a.socket.onAny((e: string, p: unknown) => { const { myDuty: _, ...rest } = p as RoomView; heard.push(JSON.stringify([e, e === "match:state" ? { ...(p as object), duty: 0 } : rest])); });
  const { offer } = b.hand!;
  expect((await b.call("room:duty", { duty: offer[2], offer })).error).toBe("invalid"); // nobody brings their own three
  expect((await b.call("room:duty", { duty: offer[2] })).ok).toBe(true);
  b.socket.disconnect();
  const again = await connect(b.token);
  expect(again.hand).toEqual({ offer, chosen: offer[2] });
  await pick(a);
  expect((await again.call("room:ready", { ready: true })).ok).toBe(true);
  const mine = next<{ duty: { id: string } }>(again.socket, "match:state");
  expect((await start(a, again)).ok).toBe(true);
  expect((await mine).duty).toMatchObject({ id: offer[2] });
  expect((await again.call("room:duty", { duty: offer[1] })).error).toBe("wrong_phase");
  await next(a.socket, "snapshot");
  expect(heard.length).toBeGreaterThan(3);
  for (const d of dutyIds) expect(heard.join()).not.toContain(`"${d}"`);
});

it("the same token returns to the room, a forged one does not", async () => {
  const { a, code } = await pair();
  const closed = next<{ reason: string }>(a.socket, "room:closed");
  const again = await connect(a.token);
  expect(again.id).toBe(a.id);
  expect(again.room?.code).toBe(code);
  expect((await closed).reason).toBe("replaced");
  const forged = await connect(`${a.id}.${"A".repeat(43)}`);
  expect(forged.id).not.toBe(a.id);
  expect(forged.room).toBeNull();
});

it("rejects bad payloads without crashing", async () => {
  const { a, b, code } = await pair();
  for (const p of [null, 5, {}, { name: "" }, { name: "\u202E\u200B" }, { name: "x".repeat(17) }, { name: "x", admin: true }])
    expect((await a.call("room:create", p)).error).toBe("invalid");
  a.socket.emit("room:leave"); // no payload, no callback
  a.socket.emit("room:leave", {}, "not a function");
  for (const p of [null, [], [{}], Array(9).fill({ seq: 1, moveX: 0, moveZ: 1, yaw: 0, pitch: 0, buttons: 0 }), [{ seq: 1, moveX: 50, moveZ: 0, yaw: 0, pitch: 0, buttons: 0 }]])
    a.socket.emit("input", p);
  expect((await b.call("net:ping")).ok).toBe(true);
  expect(server.rooms.find(code)).toBeDefined();
});

it("one room cannot see or control another", async () => {
  const one = await pair(), two = await pair();
  expect((await two.a.call("room:kick", { playerId: one.b.id })).error).toBe("invalid");
  let leaked = false;
  two.b.socket.on("snapshot", () => { leaked = true; });
  await pick(one.a); await pick(one.b);
  await one.b.call("room:ready", { ready: true });
  await start(one.a, one.b);
  await next(one.b.socket, "snapshot");
  await next(one.b.socket, "snapshot");
  expect(leaked).toBe(false);
});

it("limits requests and guessing of codes", async () => {
  const guess = async () => { const c = await connect(); const out: string[] = []; for (let i = 0; i < 12; i++) out.push((await c.call("room:join", { name: "x", code: "AAAAAA" })).error); return out; };
  const first = await guess(), second = await guess();
  expect(first).not.toContain("rate_limited");
  expect(second.at(-1)).toBe("rate_limited"); // a new connection does not reset the limit
  const c = await connect();
  const replies = await Promise.all(Array.from({ length: 30 }, () => c.call("net:ping")));
  expect(replies.filter((r) => r.error === "rate_limited").length).toBeGreaterThan(5);
});

it("disconnects a flooding client and keeps serving others", async () => {
  const { a, b } = await pair();
  const gone = next(a.socket, "disconnect");
  for (let i = 0; i < 400; i++) a.socket.emit("input", "junk");
  await gone;
  expect((await b.call("net:ping")).ok).toBe(true);
});

it("removes the room when all have left", async () => {
  const { a, b } = await pair();
  await a.call("room:leave"); await b.call("room:leave");
  await expect.poll(() => server.rooms.size).toBe(0);
});

it("refuses foreign websites and serves safe headers", async () => {
  await expect(connect(undefined, { Origin: "https://evil.example" })).rejects.toThrow();
  expect(originAllowed("http://localhost:5173", "localhost:5173", [])).toBe(true);
  expect(originAllowed("null", "localhost", [])).toBe(false);
  const r = await fetch(`http://127.0.0.1:${server.port}/healthz`);
  expect(r.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
});

it("static files cannot be read outside the client folder", async () => {
  const s = await startServer(readConfig({ PORT: "0", STATIC_DIR: "packages/client/src" }));
  const get = async (p: string) => (await fetch(`http://127.0.0.1:${s.port}${p}`)).status;
  expect(await get("/main.tsx")).toBe(200);
  for (const p of ["/..%2fpackage.json", "/..%5cpackage.json", "/%2e%2e/package.json", "/ui", "/%00"]) expect(await get(p)).toBeGreaterThanOrEqual(400);
  await s.stop();
});

it("config refuses unsafe production settings", () => {
  expect(() => readConfig({ NODE_ENV: "production" })).toThrow(/SESSION_SECRET/);
  expect(readConfig({ NODE_ENV: "production", SESSION_SECRET: "x".repeat(32), MIN_PLAYERS: "1", BOSS_AFTER: "5" })).toMatchObject({ minPlayers: 5 });
  expect(readConfig({ NODE_ENV: "production", SESSION_SECRET: "x".repeat(32), BOSS_AFTER: "5", CELL_AFTER: "1", MAIN_TASKS: "1" }).test).toEqual({});
  expect(() => readConfig({ PORT: "abc" })).toThrow();
});

it("sessions from another secret are not accepted", () => {
  expect(new Sessions("b").verify(new Sessions("a").issue().token)).toBeNull();
});

it("test switches do nothing in production", () => {
  const c = readConfig({ NODE_ENV: "production", SESSION_SECRET: "x".repeat(32), MATCH_SEED: "1", SHOW_ANSWERS: "1", SPIES: "3", MATCH_SECONDS: "5", MIN_PLAYERS: "1" });
  expect(c).toMatchObject({ matchSeed: null, showAnswers: false, spies: null, test: {}, minPlayers: 5 });
});
