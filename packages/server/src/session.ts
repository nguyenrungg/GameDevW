import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";

/**
 * Guest identity until accounts exist (Phase 5): a random player id signed by the server.
 * The id is public to other players; only the token proves who owns it.
 */
export class Sessions {
  private readonly secret: string | Buffer;

  constructor(secret: string | null) {
    this.secret = secret ?? randomBytes(32);
  }

  issue(): { playerId: string; token: string } {
    const playerId = randomUUID();
    return { playerId, token: `${playerId}.${this.sign(playerId).toString("base64url")}` };
  }

  /** The player id, or null when the token is missing, malformed or not ours. */
  verify(token: unknown): string | null {
    if (typeof token !== "string" || token.length > 200) return null;
    const dot = token.indexOf(".");
    if (dot < 0) return null;
    const playerId = token.slice(0, dot);
    const given = Buffer.from(token.slice(dot + 1), "base64url");
    const expected = this.sign(playerId);
    return given.length === expected.length && timingSafeEqual(given, expected) ? playerId : null;
  }

  private sign(playerId: string): Buffer {
    return createHmac("sha256", this.secret).update(playerId).digest();
  }
}
