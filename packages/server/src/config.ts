import { roomConfig } from "@its/shared";
import { taskForms } from "./match/TaskBoard.ts";
import type { TestOptions } from "./match/Match.ts";

export interface ServerConfig {
  host: string;
  port: number;
  production: boolean;
  /** Built client to serve, or null when Vite serves it. */
  staticDir: string | null;
  /** Extra origins allowed to connect, besides the server's own. */
  allowedOrigins: string[];
  sessionSecret: string | null;
  minPlayers: number;
  /** Development only: replaces the match length chosen by the host. */
  test: TestOptions;
  /** Development only: every match gets the same tasks and items. */
  matchSeed: number | null;
  /** Development only: number of spies instead of the rule. */
  spies: number | null;
  /** Development only: length of the countdown before a match. */
  countdownMs: number | null;
  /** Development only: hints show the answer, for automated tests. */
  showAnswers: boolean;
  maxRooms: number;
  logStats: boolean;
}

function int(value: string | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || value === "") return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`Expected a whole number from ${min} to ${max}, got "${value}"`);
  return n;
}

export function readConfig(env: Record<string, string | undefined>): ServerConfig {
  const production = env["NODE_ENV"] === "production";
  if (production && (env["SESSION_SECRET"]?.length ?? 0) < 32) throw new Error("SESSION_SECRET (32 characters or more) is required in production");
  return {
    host: env["HOST"] ?? "127.0.0.1",
    port: int(env["PORT"], 3100, 0, 65535),
    production,
    staticDir: env["STATIC_DIR"] ?? null,
    allowedOrigins: (env["ALLOWED_ORIGINS"] ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    sessionSecret: env["SESSION_SECRET"] ?? null,
    // Small test rooms and shortcuts are for development only.
    minPlayers: production ? roomConfig.minPlayers : int(env["MIN_PLAYERS"], roomConfig.minPlayers, 1, roomConfig.maxPlayers),
    test: production ? {} : {
      mainTasks: env["MAIN_TASKS"] ? int(env["MAIN_TASKS"], 0, 1, 9) : null,
      form: taskForms.find((f) => f === env["TASK_FORM"]) ?? null,
      cellAfter: env["CELL_AFTER"] ? int(env["CELL_AFTER"], 0, 0, 3600) : null,
      bossAfter: env["BOSS_AFTER"] ? int(env["BOSS_AFTER"], 0, 1, 3600) : null,
    },
    matchSeed: production || !env["MATCH_SEED"] ? null : int(env["MATCH_SEED"], 0, 0, 2 ** 32 - 1),
    spies: production || !env["SPIES"] ? null : int(env["SPIES"], 0, 0, 14),
    countdownMs: production || !env["COUNTDOWN_MS"] ? null : int(env["COUNTDOWN_MS"], 0, 0, 60_000),
    showAnswers: !production && env["SHOW_ANSWERS"] === "1",
    maxRooms: int(env["MAX_ROOMS"], 50, 1, 1000),
    logStats: env["LOG_STATS"] === "1",
  };
}
