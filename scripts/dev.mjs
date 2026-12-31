// Starts the game server (restarts on change) and Vite together. One player is enough to start a match here.
import { spawn } from "node:child_process";

const start = (args, env = {}) => spawn(process.execPath, args, { stdio: "inherit", env: { MIN_PLAYERS: "1", ...process.env, ...env } });
const children = [
  start(["--watch", "--watch-preserve-output", "packages/server/src/main.ts"], { PORT: "3100" }), // the port Vite forwards to, even if PORT is set outside
  start(["node_modules/vite/bin/vite.js", "packages/client"]),
];
const stop = (code) => { for (const c of children) c.kill(); process.exit(code); };
for (const c of children) c.on("exit", (code) => stop(code ?? 0));
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => stop(0));
