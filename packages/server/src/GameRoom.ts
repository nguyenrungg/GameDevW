import { randomInt } from "node:crypto";
import {
  MAX_SAME_PROFESSION, Rng, lobbyConfig, matchConfig, netConfig, professionIds, roomConfig,
  type BossPower, type CloseReason, type DutyId, type ErrorCode, type GameMap, type LobbyEvent, type LobbySnapshot, type LookId, type MatchEvent, type MatchResult, type MatchState, type MoveInput,
  type ProfessionId, type RoomPhase, type RoomView, type Snapshot, type TaskStep,
} from "@its/shared";
import { Lobby } from "./Lobby.ts";
import { dealDuties } from "./match/Duties.ts";
import { Match, type TestOptions } from "./match/Match.ts";

/** How the room talks to one connected player. The gateway implements it with a socket. */
export interface Conn {
  state(view: RoomView): void;
  snapshot(s: Snapshot): void;
  /** The same for those who wait in the hall. */
  lobby(s: LobbySnapshot): void;
  lobbyEvent(e: LobbyEvent): void;
  match(s: MatchState): void;
  events(e: MatchEvent[]): void;
  task(s: TaskStep | null): void;
  /** Last measured round trip in ms. */
  rtt(): number;
  closed(reason: CloseReason): void;
}

interface Player {
  id: string;
  name: string;
  slot: number;
  ready: boolean;
  conn: Conn | null;
  disconnectedAt: number;
  /** Real profession. Only its owner is told. */
  profession: ProfessionId | null;
  claimed: ProfessionId | null;
  /** Passed on to the others; no rule reads it. */
  look: LookId;
  /** Has built the map of the match that is about to begin. */
  loaded: boolean;
}

/** Three functional roles and the confirmed one. */
interface Hand { offer: DutyId[]; chosen: DutyId | null }

export interface RoomOptions {
  code: string;
  map: GameMap;
  minPlayers: number;
  test?: TestOptions;
  /** Fixed for tests; random otherwise. */
  seed?: number | null;
  /** Fixed for tests; from the player count otherwise. */
  spies?: number | null;
  /** Shorter for tests. */
  countdownMs?: number | null;
}

/** One private room: hall, countdown, loading, match and results. Pure logic: time comes in through `now`, output goes to `Conn`. */
export class GameRoom {
  readonly code: string;
  private readonly map: GameMap;
  private readonly minPlayers: number;
  private readonly test: TestOptions;
  private readonly players = new Map<string, Player>();
  private readonly banned = new Set<string>();
  /**
   * What each player was dealt for the next match. It is kept by the player's id and not in `Player`, so that leaving the room and coming back
   * deals nothing new. A hand is used up when its match begins.
   */
  private readonly hands = new Map<string, Hand>();
  /** Fixed only for tests. Otherwise every hand has numbers of its own, so nobody can work out another's from theirs. */
  private readonly dutyRng: Rng | null;
  /** Players to whom something changed that only they may know. The others get no message, because even its moment would tell something. */
  private readonly whispers = new Set<string>();
  private phase: RoomPhase = "lobby";
  private hostId = "";
  private wantedSpies: number | null = null;
  private bossPower: BossPower = "normal";
  private endsAt: number | null = null;
  /** Everyone who is not in a match walks here. */
  private readonly hall = new Lobby();
  /** Slots of those the countdown runs for. Whoever comes later waits for the next match. */
  private starting = new Set<number>();
  private loadingSince = 0;
  private readonly countdownMs: number;
  private match: Match | null = null;
  private result: MatchResult | null = null;
  private readonly seed: number | null;
  private readonly spies: number | null;
  private changed = false;

  constructor(o: RoomOptions) {
    this.code = o.code;
    this.map = o.map;
    this.minPlayers = o.minPlayers;
    this.test = o.test ?? {};
    this.seed = o.seed ?? null;
    this.spies = o.spies ?? null;
    this.dutyRng = o.seed == null ? null : new Rng(o.seed ^ 0xd071e5);
    this.countdownMs = o.countdownMs ?? lobbyConfig.countdownMs;
  }

  get empty(): boolean { return this.players.size === 0; }
  has(id: string): boolean { return this.players.has(id); }
  playerIds(): string[] { return [...this.players.keys()]; }

  join(id: string, name: string, conn: Conn, look: LookId = "default"): ErrorCode | null {
    if (this.banned.has(id)) return "kicked";
    if (this.players.has(id)) return "already_in_room";
    if (this.players.size >= roomConfig.maxPlayers) return "room_full";
    const used = new Set([...this.players.values()].map((p) => p.slot));
    let slot = 0;
    while (used.has(slot)) slot++;
    const p: Player = { id, name: this.uniqueName(name), slot, ready: false, conn, disconnectedAt: 0, profession: null, claimed: null, look, loaded: false };
    this.players.set(id, p);
    this.deal(id);
    this.hall.enter(slot);
    this.tell({ type: "joined", name: p.name }, slot);
    if (!this.hostId) this.hostId = id;
    this.changed = true;
    return null;
  }

  /** The player's connection came back, or a newer one replaced it. */
  attach(id: string, conn: Conn): void {
    const p = this.players.get(id);
    if (!p) return;
    if (!p.conn) this.tell({ type: "returned", name: p.name }, p.slot);
    p.conn = conn;
    p.loaded = false; // a reloaded page has to build the map again
    this.hall.resetInput(p.slot);
    if (this.match?.has(p.slot) && this.phase !== "loading") {
      this.match.resetInput(p.slot);
      conn.match(this.match.stateFor(p.slot));
    }
    this.changed = true;
  }

  detach(id: string, conn: Conn, now: number): void {
    const p = this.players.get(id);
    if (!p || p.conn !== conn) return; // an old connection closing after it was replaced
    p.conn = null;
    p.disconnectedAt = now;
    p.ready = false;
    this.match?.resetInput(p.slot);
    this.hall.resetInput(p.slot);
    this.tell({ type: "dropped", name: p.name }, p.slot);
    this.interrupt(p);
    this.changed = true;
  }

  leave(id: string): void {
    const p = this.players.get(id);
    if (!p) return;
    const wasHere = this.hall.has(p.slot);
    this.match?.remove(p.slot);
    this.hall.leave(p.slot);
    this.players.delete(id);
    if (wasHere) this.tell({ type: "left", name: p.name });
    this.interrupt(p);
    if (this.hostId === id) this.passHost();
    this.changed = true;
  }

  setReady(id: string, ready: boolean): ErrorCode | null {
    if (this.phase !== "lobby") return "wrong_phase";
    if (ready && !this.hands.get(id)?.chosen) return "need_duty";
    this.players.get(id)!.ready = ready;
    this.changed = true;
    return null;
  }

  /** Anyone may claim anything; only the real choice is limited to two players each. */
  setProfession(id: string, real?: ProfessionId | null, claimed?: ProfessionId | null): ErrorCode | null {
    if (this.phase !== "lobby") return "wrong_phase";
    if (real !== undefined && this.decided(id)) return "ready_locked";
    if (real && [...this.players.values()].filter((p) => p.id !== id && p.profession === real).length >= MAX_SAME_PROFESSION) return "profession_full";
    const p = this.players.get(id)!;
    if (real !== undefined) p.profession = real;
    if (claimed !== undefined) { p.claimed = claimed; this.changed = true; }
    this.whispers.add(id);
    return null;
  }

  /** One of the three this player was dealt. It may be changed until they are ready. */
  chooseDuty(id: string, duty: DutyId): ErrorCode | null {
    const p = this.players.get(id)!, hand = this.hands.get(id);
    if (!hand || !this.hall.has(p.slot) || this.starting.has(p.slot)) return "wrong_phase";
    if (this.decided(id)) return "ready_locked";
    if (!hand.offer.includes(duty)) return "invalid";
    hand.chosen = duty;
    this.whispers.add(id);
    return null;
  }

  /** Whoever says "ready" has settled their choices. The host never says it: for them the start is what settles. */
  private decided(id: string): boolean { return id !== this.hostId && this.players.get(id)!.ready; }

  /** Once for each match. Whoever still has a hand keeps it. */
  private deal(id: string): void {
    if (!this.hands.has(id)) this.hands.set(id, { offer: dealDuties(this.dutyRng ?? new Rng(randomInt(2 ** 32))), chosen: null });
  }

  /** Missing fields stay as they are. */
  setSettings(id: string, s: { spies?: number | null | undefined; bossPower?: BossPower | undefined }): ErrorCode | null {
    if (id !== this.hostId) return "not_host";
    if (this.phase !== "lobby") return "wrong_phase";
    if (s.spies !== undefined) this.wantedSpies = s.spies;
    if (s.bossPower !== undefined) this.bossPower = s.bossPower;
    this.changed = true;
    return null;
  }

  /** Allowed only outside a match, so the host has no power over gameplay. */
  kick(id: string, target: string): ErrorCode | null {
    if (id !== this.hostId) return "not_host";
    if (this.phase !== "lobby" && this.phase !== "results") return "wrong_phase";
    const p = this.players.get(target);
    if (!p || target === id) return "invalid";
    this.banned.add(target);
    p.conn?.closed("kicked");
    this.leave(target);
    return null;
  }

  /** Checks the conditions and starts the countdown. From here on nobody can change settings, professions or readiness. */
  start(id: string, now: number): ErrorCode | null {
    if (id !== this.hostId) return "not_host";
    if (this.phase !== "lobby") return "wrong_phase";
    const present = [...this.players.values()].filter((p) => p.conn);
    if (present.length < this.minPlayers) return "not_enough_players";
    if (present.some((p) => !p.ready && p.id !== this.hostId)) return "not_ready";
    if (present.some((p) => !this.hands.get(p.id)?.chosen)) return "need_duty";
    this.phase = "countdown";
    this.starting = new Set(present.map((p) => p.slot));
    this.endsAt = now + this.countdownMs;
    this.changed = true;
    return null;
  }

  /** The host changes their mind. */
  cancel(id: string): ErrorCode | null {
    if (id !== this.hostId) return "not_host";
    if (this.phase !== "countdown") return "wrong_phase";
    this.backToHall(this.players.get(id)!.name);
    return null;
  }

  /** The player's map is ready. */
  setLoaded(id: string): ErrorCode | null {
    const p = this.players.get(id)!;
    if (this.phase !== "loading" || !this.match?.has(p.slot)) return "wrong_phase";
    if (!p.loaded) this.changed = true;
    p.loaded = true;
    return null;
  }

  chat(id: string, text: string, now: number): ErrorCode | null {
    const p = this.players.get(id)!;
    if (!this.hall.has(p.slot)) return "wrong_phase";
    if (!this.hall.mayChat(p.slot, now)) return "rate_limited";
    this.tell({ type: "chat", slot: p.slot, name: p.name, text });
    return null;
  }

  /** The countdown is over: sides and the open professions are dealt, everyone takes their functional role along and leaves the hall together. Nobody is told their side before the match runs. */
  private load(now: number): void {
    const present = [...this.players.values()].filter((p) => p.conn && this.starting.has(p.slot));
    this.phase = "loading";
    this.loadingSince = now;
    this.endsAt = null;
    this.starting.clear();
    this.result = null;
    for (const p of present) { p.loaded = false; this.hall.leave(p.slot); }
    const participants = this.assignProfessions(present);
    for (const p of present) this.hands.delete(p.id);
    this.match = new Match({
      map: this.map, test: this.test, seed: this.seed ?? randomInt(2 ** 32), sideSeed: this.seed ?? randomInt(2 ** 32), bossPower: this.bossPower,
      spies: this.spies ?? (this.wantedSpies === null ? null : Math.min(this.wantedSpies, matchConfig.spy.max(present.length))),
      participants,
      out: { task: (slot, step) => this.bySlot(slot)?.conn?.task(step) },
    });
    this.match.onTaskClosed((slot) => this.bySlot(slot)?.conn?.task(null));
    this.changed = true;
  }

  /** The countdown stops when someone it runs for is gone. The others stay ready. */
  private interrupt(p: Player): void {
    if (this.phase === "countdown" && this.starting.has(p.slot)) this.backToHall(p.name);
  }

  private backToHall(name: string): void {
    this.phase = "lobby";
    this.endsAt = null;
    this.starting.clear();
    this.tell({ type: "cancelled", name });
    this.changed = true;
  }

  /** To everyone in the hall. */
  private tell(e: LobbyEvent, except = -1): void {
    for (const p of this.players.values()) if (p.slot !== except && this.hall.has(p.slot)) p.conn?.lobbyEvent(e);
  }

  pushInputs(id: string, inputs: readonly MoveInput[]): void {
    const p = this.players.get(id);
    if (!p) return;
    if (this.hall.has(p.slot)) this.hall.pushInputs(p.slot, inputs);
    else if (this.phase === "playing") this.match?.pushInputs(p.slot, inputs);
  }

  /** Runs an action of a player who takes part in the current match. */
  inMatch<T>(id: string, fn: (m: Match, slot: number) => T): T | "wrong_phase" {
    const p = this.players.get(id);
    return p && this.phase === "playing" && this.match?.has(p.slot) ? fn(this.match, p.slot) : "wrong_phase";
  }

  /** Called once per simulation tick. */
  update(now: number): void {
    this.housekeeping(now);
    if (this.phase === "countdown" && now >= this.endsAt!) this.load(now);
    if (this.phase === "loading") this.awaitMaps(now);
    if (this.phase === "playing") this.broadcast(now); // before the first word about the match itself
    if (this.phase === "playing" && this.match) this.updateMatch(this.match, now);
    this.updateHall();
    this.broadcast(now);
  }

  private broadcast(now: number): void {
    for (const p of this.players.values()) if (this.changed || this.whispers.has(p.id)) p.conn?.state(this.view(now, p.id));
    this.changed = false;
    this.whispers.clear();
  }

  /** The room as `viewer` may see it. */
  view(now: number, viewer: string | null = null): RoomView {
    return {
      code: this.code, phase: this.phase, hostId: this.hostId,
      spies: this.wantedSpies, bossPower: this.bossPower, minPlayers: this.minPlayers,
      endsInMs: this.endsAt === null ? null : Math.max(0, Math.round(this.endsAt - now)),
      myProfession: this.match?.professionOf(this.players.get(viewer ?? "")?.slot ?? -1) ?? this.players.get(viewer ?? "")?.profession ?? null,
      myDuty: viewer !== null && this.players.has(viewer) && this.hands.has(viewer) ? { ...this.hands.get(viewer)! } : null,
      result: this.phase === "results" ? this.result : null,
      players: [...this.players.values()].map((p) => ({
        id: p.id, name: p.name, slot: p.slot, ready: p.ready, connected: p.conn !== null, inMatch: this.match?.has(p.slot) ?? this.starting.has(p.slot),
        loaded: p.loaded, claimed: p.claimed, look: p.look,
      })),
    };
  }

  private bySlot(slot: number): Player | undefined {
    for (const p of this.players.values()) if (p.slot === slot) return p;
    return undefined;
  }

  /** Players without a choice get a random profession that still has room. */
  private assignProfessions(present: readonly Player[]) {
    const count = new Map<ProfessionId, number>();
    for (const p of present) if (p.profession) count.set(p.profession, (count.get(p.profession) ?? 0) + 1);
    return present.map((p) => {
      let profession = p.profession;
      if (!profession) {
        const free = professionIds.filter((id) => (count.get(id) ?? 0) < MAX_SAME_PROFESSION);
        profession = free[randomInt(free.length)]!;
        count.set(profession, (count.get(profession) ?? 0) + 1);
      }
      return { slot: p.slot, name: p.name, profession, duty: this.hands.get(p.id)!.chosen };
    });
  }

  /** Everyone starts in the same tick: when all maps are built, or when the slowest has had its time. */
  private awaitMaps(now: number): void {
    const waited = now - this.loadingSince, m = this.match!;
    if (waited < Math.min(this.countdownMs, lobbyConfig.loadingMinMs)) return;
    const all = [...this.players.values()].filter((p) => p.conn && m.has(p.slot)).every((p) => p.loaded);
    if (!all && waited < lobbyConfig.loadingMaxMs) return;
    this.phase = "playing";
    m.changed = true;
    this.changed = true;
  }

  private updateHall(): void {
    if (this.hall.size === 0) return;
    this.hall.update();
    if (this.hall.clock % netConfig.ticksPerSnapshot !== 0) return;
    const present = (slot: number) => this.bySlot(slot)?.conn != null;
    for (const p of this.players.values()) {
      const s = p.conn && this.hall.snapshotFor(p.slot, present);
      if (s) p.conn!.lobby(s);
    }
  }

  private updateMatch(m: Match, now: number): void {
    m.update((slot) => this.bySlot(slot)?.conn?.rtt() ?? 0);
    const active = [...this.players.values()].filter((p) => p.conn && m.has(p.slot));
    const events = m.takeEvents();
    // Many small changes in a fight become one message. A tenth of a second is not noticed.
    const send = m.changed && m.clock % 3 === 1;
    if (send) m.changed = false;
    for (const p of active) {
      if (send) p.conn!.match(m.stateFor(p.slot));
      const own = m.eventsFor(p.slot, events);
      if (own.length) p.conn!.events(own);
      if (m.clock % netConfig.ticksPerSnapshot === 0) p.conn!.snapshot(m.snapshotFor(p.slot));
    }
    if (m.result) {
      this.result = m.result;
      this.phase = "results";
      this.endsAt = now + roomConfig.resultsMs;
      this.changed = true;
    }
  }

  private housekeeping(now: number): void {
    for (const p of [...this.players.values()]) {
      if (!p.conn && now - p.disconnectedAt >= roomConfig.playerGraceMs) this.leave(p.id);
    }
    const host = this.players.get(this.hostId);
    if (host && !host.conn && now - host.disconnectedAt >= roomConfig.hostGraceMs) this.passHost();

    if ((this.phase === "playing" || this.phase === "loading") && this.match!.size === 0) this.toLobby();
    else if (this.phase === "results" && now >= this.endsAt!) this.toLobby();
  }

  private toLobby(): void {
    this.phase = "lobby";
    this.endsAt = null;
    this.match = null;
    for (const p of this.players.values()) { p.ready = p.loaded = false; this.deal(p.id); this.hall.enter(p.slot); }
    this.changed = true;
  }

  /** To the connected player who has been here longest. Stays put when nobody else is connected. */
  private passHost(): void {
    const all = [...this.players.values()].filter((p) => p.id !== this.hostId);
    const next = all.find((p) => p.conn) ?? (this.players.has(this.hostId) ? undefined : all[0]);
    if (!next) return;
    this.hostId = next.id;
    this.tell({ type: "host", name: next.name });
    this.changed = true;
  }

  private uniqueName(name: string): string {
    const taken = new Set([...this.players.values()].map((p) => p.name.toLowerCase()));
    let result = name;
    for (let n = 2; taken.has(result.toLowerCase()); n++) {
      const suffix = ` (${n})`;
      result = name.slice(0, roomConfig.nameLength - suffix.length) + suffix;
    }
    return result;
  }
}
