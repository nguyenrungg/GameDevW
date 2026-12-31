import { io, type Socket } from "socket.io-client";
import type {
  ClientToServerEvents, CloseReason, ErrorCode, LobbyEvent, LobbySnapshot, MatchEvent, MatchState, MoveInput, Result, RoomView, ServerToClientEvents, Snapshot, TaskStep,
} from "@its/shared";

/** `name` is set for lines from the hall: whoever wrote them may have left. */
export interface ChatLine { id: number; slot: number; text: string; at: number; name?: string }

export interface NetState {
  status: "connecting" | "online" | "offline" | "replaced";
  playerId: string;
  room: RoomView | null;
  /** `performance.now()` when the countdown or the results screen ends. */
  endsAt: number | null;
  /** Round trip in ms. */
  rtt: number;
  match: MatchState | null;
  /** `performance.now()` when `match` arrived; its times count from here. */
  matchAt: number;
  /** Messages of this match, oldest first. `at` as from `performance.now()`. */
  chat: ChatLine[];
  /** Messages of the hall, kept for as long as this player is in the room. */
  talk: ChatLine[];
  /** When the present or last meeting began. */
  meetingAt: number;
  /** The open task window. */
  task: TaskStep | null;
  /** `performance.now()` when `task` arrived; its waiting time counts from here. */
  taskAt: number;
  /** One-time message for the home screen. */
  notice: "kicked" | "lost" | null;
}

export type RequestError = ErrorCode | "timeout";
/** Requests with a reply. */
type RequestName = Exclude<keyof ClientToServerEvents, "input">;

const TOKEN_KEY = "its.session"; // per tab, so two tabs are two players

function storedToken(): string | undefined {
  try { return sessionStorage.getItem(TOKEN_KEY) ?? undefined; } catch { return undefined; }
}

/** The only place that talks to the server. Keeps what React shows; snapshots go straight to the game. */
export class NetClient {
  onSnapshot: ((s: Snapshot) => void) | null = null;
  onLobby: ((s: LobbySnapshot) => void) | null = null;
  onLobbyEvent: ((e: LobbyEvent) => void) | null = null;
  onEvents: ((e: MatchEvent[]) => void) | null = null;
  onMatch: ((s: MatchState) => void) | null = null;

  private state: NetState = { status: "connecting", playerId: "", room: null, endsAt: null, rtt: 0, match: null, matchAt: 0, chat: [], talk: [], meetingAt: 0, task: null, taskAt: 0, notice: null };
  private readonly listeners = new Set<() => void>();
  private readonly socket: Socket<ServerToClientEvents, ClientToServerEvents>;
  private pingTimer = 0;
  private nextLine = 0;
  /** Simulated one-way delay for testing (`?lag=150`), in ms. Never active in a release. */
  private readonly lag: number;
  private readonly lagUntil = { up: 0, down: 0 };

  constructor() {
    const test = import.meta.env.DEV || import.meta.env.VITE_E2E === "1";
    this.lag = test ? Math.min(1000, Math.max(0, Number(new URLSearchParams(location.search).get("lag")) || 0)) / 2 : 0;
    this.socket = io({
      autoConnect: false,
      transports: ["websocket"],
      reconnectionDelay: 500,
      reconnectionDelayMax: 3000,
      auth: (cb) => cb({ token: storedToken() }),
    });
    this.socket.on("session", ({ playerId, token, room }) => {
      try { sessionStorage.setItem(TOKEN_KEY, token); } catch { /* storage blocked: a reload then starts a new guest */ }
      this.set({ status: "online", playerId, notice: this.state.room && !room ? "lost" : this.state.notice });
      this.set({ task: null }); // the server closes tasks when a connection ends
      this.setRoom(room);
    });
    this.socket.on("match:state", (match) => { this.set({ match, matchAt: performance.now() }); this.onMatch?.(match); });
    this.socket.on("match:events", (e) => {
      for (const x of e) {
        if (x.type === "meeting") this.set({ meetingAt: performance.now() });
        if (x.type === "chat") this.set({ chat: [...this.state.chat.slice(-99), { id: this.nextLine++, slot: x.slot, text: x.text, at: performance.now() }] });
      }
      this.delayed("down", () => this.onEvents?.(e));
    });
    this.socket.on("task:step", (task) => this.set({ task, taskAt: performance.now() }));
    this.socket.on("room:state", (room) => this.setRoom(room));
    this.socket.on("room:closed", ({ reason }) => this.onClosed(reason));
    this.socket.on("snapshot", (s) => this.delayed("down", () => this.onSnapshot?.(s)));
    this.socket.on("lobby:snapshot", (s) => this.delayed("down", () => this.onLobby?.(s)));
    this.socket.on("lobby:event", (e) => {
      if (e.type === "chat") this.set({ talk: [...this.state.talk.slice(-99), { id: this.nextLine++, slot: e.slot, name: e.name, text: e.text, at: performance.now() }] });
      this.onLobbyEvent?.(e);
    });
    this.socket.on("disconnect", () => { if (this.state.status !== "replaced") this.set({ status: "offline" }); });
    this.socket.on("connect_error", () => this.set({ status: "offline" }));
  }

  readonly get = (): NetState => this.state;
  readonly subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  connect(): void {
    this.socket.connect();
    window.clearInterval(this.pingTimer);
    this.pingTimer = window.setInterval(() => void this.measure(), 2000);
  }

  disconnect(): void {
    window.clearInterval(this.pingTimer);
    this.socket.disconnect();
  }

  /** Grades on the server. A string means the request itself failed. */
  async submitTask(taskId: number, step: number, answer: string, fake = false): Promise<{ correct: boolean } | RequestError> {
    if (!this.socket.connected) return "timeout";
    try {
      const r = await this.socket.timeout(5000).emitWithAck("task:submit", fake ? { taskId, step, answer, fake } : { taskId, step, answer });
      return r.ok ? r.data : r.error;
    } catch {
      return "timeout";
    }
  }

  closeTask(): void {
    if (!this.state.task) return;
    this.set({ task: null });
    void this.request("task:close", {});
  }

  async request<K extends RequestName>(event: K, payload: Parameters<ClientToServerEvents[K]>[0]): Promise<RequestError | null> {
    if (!this.socket.connected) return "timeout";
    try {
      const socket = this.socket.timeout(5000) as unknown as { emitWithAck(e: string, p: unknown): Promise<Result<RoomView | null>> };
      const r = await socket.emitWithAck(event, payload);
      if (!r.ok) return r.error;
      if (event === "room:create" || event === "room:join") {
        this.set({ notice: null });
        this.setRoom(r.data);
      } else if (event === "room:leave") {
        this.setRoom(null);
      }
      return null;
    } catch {
      return "timeout";
    }
  }

  /** Dropped while offline: old intent must not be replayed after reconnecting. */
  sendInput(input: MoveInput): void {
    if (!this.socket.connected) return;
    this.delayed("up", () => { if (this.socket.connected) this.socket.emit("input", [input]); });
  }

  private async measure(): Promise<void> {
    if (!this.socket.connected) return;
    const t = performance.now();
    if ((await this.request("net:ping", {})) === null) this.set({ rtt: Math.round(performance.now() - t + this.lag * 2) });
  }

  private onClosed(reason: CloseReason): void {
    if (reason === "replaced") this.set({ status: "replaced" });
    else this.set({ notice: "kicked" });
    this.setRoom(null);
  }

  private setRoom(room: RoomView | null): void {
    if (room?.code !== this.state.room?.code) this.set({ talk: [] });
    if (room?.phase !== "playing") this.set({ match: null, task: null, chat: [] });
    this.set({ room, endsAt: room?.endsInMs == null ? null : performance.now() + room.endsInMs });
  }

  private set(patch: Partial<NetState>): void {
    this.state = { ...this.state, ...patch };
    for (const fn of this.listeners) fn();
  }

  /** Adds delay and jitter but keeps the order, as TCP does. */
  private delayed(way: "up" | "down", fn: () => void): void {
    if (this.lag === 0) return fn();
    const at = Math.max(this.lagUntil[way], performance.now() + this.lag * (0.8 + Math.random() * 0.4));
    this.lagUntil[way] = at;
    window.setTimeout(fn, at - performance.now());
  }
}
