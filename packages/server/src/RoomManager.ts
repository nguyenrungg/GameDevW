import { randomInt } from "node:crypto";
import { officeMap, roomConfig, type ErrorCode } from "@its/shared";
import { GameRoom } from "./GameRoom.ts";
import type { TestOptions } from "./match/Match.ts";
import { NavGrid } from "./match/NavGrid.ts";

// Without characters that look alike (0/O, 1/I/L).
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

interface ManagerOptions { minPlayers: number; test: TestOptions; matchSeed: number | null; spies: number | null; countdownMs: number | null; maxRooms: number }

export class RoomManager {
  private readonly rooms = new Map<string, GameRoom>();
  private readonly byPlayer = new Map<string, GameRoom>();
  private readonly options: ManagerOptions;

  constructor(options: ManagerOptions) {
    this.options = options;
    NavGrid.for(officeMap).warmUp(officeMap); // takes 100 ms once: now, not during a match
  }

  get size(): number { return this.rooms.size; }
  find(code: string): GameRoom | undefined { return this.rooms.get(code); }

  roomOf(playerId: string): GameRoom | undefined {
    const room = this.byPlayer.get(playerId);
    return room?.has(playerId) ? room : undefined;
  }

  create(): GameRoom | ErrorCode {
    if (this.rooms.size >= this.options.maxRooms) return "server_full";
    let code: string;
    do {
      code = Array.from({ length: roomConfig.codeLength }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
    } while (this.rooms.has(code));
    const room = new GameRoom({ code, map: officeMap, minPlayers: this.options.minPlayers, test: this.options.test, seed: this.options.matchSeed, spies: this.options.spies, countdownMs: this.options.countdownMs });
    this.rooms.set(code, room);
    return room;
  }

  /** Remembers where a player is, so a new connection finds the way back. */
  assign(playerId: string, room: GameRoom): void { this.byPlayer.set(playerId, room); }

  update(now: number): void {
    for (const room of this.rooms.values()) {
      try {
        room.update(now);
      } catch (e) {
        // One broken room must not stop the others.
        console.error(`room ${room.code} failed and was closed`, e);
        for (const id of room.playerIds()) room.leave(id);
      }
      if (room.empty) this.rooms.delete(room.code);
    }
    for (const [id, room] of this.byPlayer) if (!room.has(id)) this.byPlayer.delete(id);
  }
}
