import { monitorEventLoopDelay } from "node:perf_hooks";
import { readConfig } from "./config.ts";
import { startServer } from "./server.ts";

const config = readConfig(process.env);
const server = await startServer(config);
console.log(`IT Survival server: http://${config.host}:${server.port} (min players ${config.minPlayers})`);

if (config.logStats) {
  const delay = monitorEventLoopDelay({ resolution: 5 });
  delay.enable();
  setInterval(() => {
    const t = server.loop.stats();
    console.log(`stats rooms=${server.rooms.size} tick_p50=${t.p50.toFixed(2)} tick_p99=${t.p99.toFixed(2)} tick_max=${t.max.toFixed(2)} loop_p99=${(delay.percentile(99) / 1e6).toFixed(1)} heap_mb=${(process.memoryUsage().heapUsed / 1e6).toFixed(0)}`);
    delay.reset();
  }, 5000).unref();
}

for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => void server.stop().then(() => process.exit(0)));
