import type { Server as HttpServer } from "node:http";
import { Server, type Socket } from "socket.io";
import type { ClientToServerEvents, ErrorCode, Result, ServerToClientEvents } from "@its/shared";
import { schemas } from "@its/shared/schemas";
import type { z } from "zod";
import type { ServerConfig } from "./config.ts";
import type { Conn } from "./GameRoom.ts";
import type { Match } from "./match/Match.ts";
import { RateLimit } from "./rateLimit.ts";
import type { RoomManager } from "./RoomManager.ts";
import type { Sessions } from "./session.ts";

interface SocketData { playerId: string; token: string }
type NoEvents = Record<string, never>;
export type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents, NoEvents, SocketData>;
type Request = Exclude<keyof typeof schemas, "input">;

const MAX_CONNECTIONS_PER_IP = 60; // a whole office can share one address
const MAX_VIOLATIONS = 100;

/** Same origin, or listed. Socket.IO's `cors` option does not protect WebSocket connections. */
export function originAllowed(origin: string | undefined, host: string | undefined, allowed: readonly string[]): boolean {
  if (origin === undefined) return true; // not a browser, so there is no user session to abuse
  if (allowed.includes(origin)) return true;
  try { return new URL(origin).host === host; } catch { return false; }
}

export function attachGateway(http: HttpServer, config: ServerConfig, rooms: RoomManager, sessions: Sessions) {
  const io = new Server<ClientToServerEvents, ServerToClientEvents, NoEvents, SocketData>(http, {
    transports: ["websocket"],
    serveClient: false,
    maxHttpBufferSize: 4096,
    pingInterval: 5_000,
    pingTimeout: 8_000,
    allowRequest: (req, done) => done(null, originAllowed(req.headers.origin, req.headers.host, config.allowedOrigins)),
  });
  const online = new Map<string, GameSocket>();
  const perIp = new Map<string, number>();
  /** Wrong invite codes per address, so codes cannot be guessed by trying. */
  const wrongCodes = new Map<string, RateLimit>();

  io.use((socket, next) => {
    if ((perIp.get(socket.handshake.address) ?? 0) >= MAX_CONNECTIONS_PER_IP) return next(new Error("too_many_connections"));
    const token: unknown = socket.handshake.auth["token"];
    const known = sessions.verify(token);
    Object.assign(socket.data, known ? { playerId: known, token } : sessions.issue());
    next();
  });

  io.on("connection", (socket) => {
    const { playerId, token } = socket.data;
    const ip = socket.handshake.address;
    perIp.set(ip, (perIp.get(ip) ?? 0) + 1);

    // Measured here, from the transport's own ping, because a client could report anything.
    let rtt = 0, pingAt = 0;
    socket.conn.on("packetCreate", (p: { type: string }) => { if (p.type === "ping") pingAt = performance.now(); });
    socket.conn.on("packet", (p: { type: string }) => { if (p.type === "pong") rtt = performance.now() - pingAt; });

    const conn: Conn = {
      state: (v) => socket.emit("room:state", v),
      snapshot: (s) => socket.volatile.emit("snapshot", s),
      lobby: (s) => socket.volatile.emit("lobby:snapshot", s),
      lobbyEvent: (e) => socket.emit("lobby:event", e),
      match: (s) => socket.emit("match:state", s),
      events: (e) => socket.emit("match:events", e),
      task: (s) => {
        if (s && config.showAnswers) s.hint = `answer=${rooms.roomOf(playerId)?.inMatch(playerId, (m) => m.tasks.answer(s.taskId))}`;
        socket.emit("task:step", s);
      },
      rtt: () => rtt,
      closed: (reason) => socket.emit("room:closed", { reason }),
    };

    // One connection per player: the newest wins.
    const previous = online.get(playerId);
    online.set(playerId, socket);
    if (previous) {
      previous.emit("room:closed", { reason: "replaced" });
      previous.disconnect(true);
    }
    const current = rooms.roomOf(playerId);
    current?.attach(playerId, conn);
    socket.emit("session", { playerId, token, room: current?.view(performance.now(), playerId) ?? null });

    const requests = new RateLimit(8, 20);
    const inputs = new RateLimit(45, 90);
    let violations = 0;
    const violation = () => { if (++violations >= MAX_VIOLATIONS) socket.disconnect(true); };

    /** Validates, limits and answers one kind of request. The handler returns an error code or the data. */
    const on = <K extends Request, T>(event: K, handler: (p: z.output<(typeof schemas)[K]>, now: number) => Result<T>) => {
      const listener = (payload: unknown, ack: unknown) => {
        const reply = typeof ack === "function" ? (r: Result<T>) => (ack as (r: Result<T>) => void)(r) : () => {};
        const now = performance.now();
        if (!requests.take(now)) { violation(); return reply({ ok: false, error: "rate_limited" }); }
        const parsed = schemas[event].safeParse(payload);
        if (!parsed.success) { violation(); return reply({ ok: false, error: "invalid" }); }
        try {
          reply(handler(parsed.data as z.output<(typeof schemas)[K]>, now));
        } catch (e) {
          console.error(`${event} failed`, e);
          reply({ ok: false, error: "invalid" });
        }
      };
      (socket.on as (e: string, l: typeof listener) => void)(event, listener);
    };
    const fail = (error: ErrorCode): Result<never> => ({ ok: false, error });
    const done = (error: ErrorCode | null): Result => (error ? fail(error) : { ok: true, data: null });
    const inRoom = (fn: (room: NonNullable<ReturnType<RoomManager["roomOf"]>>) => ErrorCode | null): Result => {
      const room = rooms.roomOf(playerId);
      return room ? done(fn(room)) : fail("not_in_room");
    };

    on("room:create", ({ name, look }, now) => {
      if (rooms.roomOf(playerId)) return fail("already_in_room");
      const room = rooms.create();
      if (typeof room === "string") return fail(room);
      room.join(playerId, name, conn, look);
      rooms.assign(playerId, room);
      return { ok: true, data: room.view(now, playerId) };
    });
    on("room:join", ({ name, code, look }, now) => {
      if (rooms.roomOf(playerId)) return fail("already_in_room");
      const limit = wrongCodes.get(ip) ?? new RateLimit(0.2, 20);
      if (limit.empty(now)) return fail("rate_limited");
      const room = rooms.find(code);
      if (!room) {
        limit.take(now);
        wrongCodes.set(ip, limit);
        return fail("room_not_found");
      }
      const error = room.join(playerId, name, conn, look);
      if (error) return fail(error);
      rooms.assign(playerId, room);
      return { ok: true, data: room.view(now, playerId) };
    });
    on("room:leave", () => inRoom((r) => { r.leave(playerId); return null; }));
    on("room:ready", ({ ready }) => inRoom((r) => r.setReady(playerId, ready)));
    on("room:settings", (p) => inRoom((r) => r.setSettings(playerId, p)));
    on("room:kick", (p) => inRoom((r) => r.kick(playerId, p.playerId)));
    on("room:start", (_, now) => inRoom((r) => r.start(playerId, now)));
    on("room:cancel", () => inRoom((r) => r.cancel(playerId)));
    on("room:loaded", () => inRoom((r) => r.setLoaded(playerId)));
    on("room:chat", ({ text }, now) => inRoom((r) => r.chat(playerId, text, now)));
    on("room:profession", (p) => inRoom((r) => r.setProfession(playerId, p.real, p.claimed)));
    on("room:duty", ({ duty }) => inRoom((r) => r.chooseDuty(playerId, duty)));
    const inMatch = (fn: (m: Match, slot: number) => ErrorCode | null): Result => inRoom((r) => r.inMatch(playerId, fn));
    on("task:open", (p) => inMatch((m, slot) => m.openTask(slot, p.taskId)));
    on("task:close", () => inMatch((m, slot) => m.closeTask(slot)));
    on("task:draft", (p) => inMatch((m, slot) => m.draftTask(slot, p.taskId, p.step, p.answer)));
    on("task:submit", (p) => {
      const r = rooms.roomOf(playerId)?.inMatch(playerId, (m, slot) => m.submitTask(slot, p.taskId, p.step, p.answer, p.fake)) ?? "not_in_room";
      if (typeof r === "string") return fail(r);
      return "error" in r ? fail(r.error) : { ok: true, data: { correct: r.correct } };
    });
    on("power:switch", (p) => inMatch((m, slot) => m.toggleSwitch(slot, p.id)));
    on("skill:use", (p) => inMatch((m, slot) => m.useSkill(slot, p.camera ?? null)));
    on("awaken:use", (p) => inMatch((m, slot) => m.useAwakened(slot, p.target ?? null)));
    on("duty:use", () => inMatch((m, slot) => m.useDuty(slot)));
    on("cctv:watch", (p) => inMatch((m, slot) => m.watchCamera(slot, p.camera)));
    on("spy:act", (p) => inMatch((m, slot) => m.spyAct(slot, p)));
    on("meeting:call", () => inMatch((m, slot) => m.callMeeting(slot)));
    on("meeting:vote", (p) => inMatch((m, slot) => m.vote(slot, p.slot)));
    on("match:chat", (p) => inMatch((m, slot) => m.chat(slot, p.text)));
    on("spectate", (p) => inMatch((m, slot) => m.watch(slot, p.slot)));
    on("net:ping", () => ({ ok: true, data: null }));

    socket.on("input", (payload: unknown) => {
      if (!inputs.take(performance.now())) return violation();
      const parsed = schemas.input.safeParse(payload);
      if (!parsed.success) return violation();
      if (online.get(playerId) === socket) rooms.roomOf(playerId)?.pushInputs(playerId, parsed.data);
    });

    socket.on("disconnect", () => {
      const left = (perIp.get(ip) ?? 1) - 1;
      if (left > 0) perIp.set(ip, left); else perIp.delete(ip);
      if (online.get(playerId) === socket) online.delete(playerId);
      const now = performance.now();
      rooms.roomOf(playerId)?.detach(playerId, conn, now);
      for (const [key, l] of wrongCodes) if (l.full(now)) wrongCodes.delete(key);
    });
  });
  return io;
}
