import { defineConfig } from "@playwright/test";

const server = (port: number, env: Record<string, string>) => ({
  command: "node packages/server/src/main.ts",
  url: `http://127.0.0.1:${port}/healthz`,
  env: { PORT: String(port), STATIC_DIR: "packages/client/dist-e2e", MIN_PLAYERS: "2", COUNTDOWN_MS: "300", ...env },
  reuseExistingServer: false,
});

// Uses the installed Microsoft Edge, so no browser download is needed. Set PW_CHANNEL=chrome for Chrome.
export default defineConfig({
  testDir: "tests",
  timeout: 60_000,
  workers: 2,
  fullyParallel: true,
  forbidOnly: !!process.env["CI"],
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
    channel: process.env["PW_CHANNEL"] ?? "msedge",
    viewport: { width: 1280, height: 720 },
    trace: "retain-on-failure",
  },
  // The real game server also serves the page. The second needs one main task to win, the third a fixed match with
  // visible answers, the fourth lets one player start and releases the boss after 36 s,
  // the fifth has a spy among two players, the sixth and the longer seventh always make the host the spy.
  // The last three have a main task at the lobby cabinet: one needs a part from the corridor, one is repaired by hand in three steps,
  // one is a machine to build from two parts in the corridor. The one after them counts down for as long as the real game.
  webServer: [server(4173, {}), server(4175, { MATCH_SEED: "43", MAIN_TASKS: "1", SHOW_ANSWERS: "1", TASK_FORM: "quiz" }), server(4176, { MATCH_SEED: "48", SHOW_ANSWERS: "1", TASK_FORM: "quiz" }),
    server(4177, { BOSS_AFTER: "36", MIN_PLAYERS: "1" }),
    server(4178, { SPIES: "1" }),
    server(4179, { SPIES: "1", BOSS_AFTER: "75", MATCH_SEED: "1" }),
    server(4180, { SPIES: "1", CELL_AFTER: "60", MATCH_SEED: "1" }),
    server(4181, { MATCH_SEED: "4183", MAIN_TASKS: "1", SHOW_ANSWERS: "1", TASK_FORM: "fetch", SPIES: "0" }),
    server(4182, { MATCH_SEED: "8", SHOW_ANSWERS: "1", TASK_FORM: "fix", SPIES: "0" }),
    server(4183, { MATCH_SEED: "30561", MAIN_TASKS: "1", SHOW_ANSWERS: "1", TASK_FORM: "build", SPIES: "0" }),
    // One task that goes through every kind of mini-game; and a spy among three with the real missions.
    server(4185, { MATCH_SEED: "43", MAIN_TASKS: "1", SHOW_ANSWERS: "1", TASK_FORM: "games", SPIES: "0" }),
    server(4186, { MATCH_SEED: "1", SHOW_ANSWERS: "1", SPIES: "1", MIN_PLAYERS: "3" }),
    server(4184, { COUNTDOWN_MS: "5000", SPIES: "1" })],
});
