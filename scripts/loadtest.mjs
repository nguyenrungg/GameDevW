// Real server process, scripted players over real sockets who walk, pick things up and fight. The boss breaks out halfway, then the spies awaken.
// Before that everyone walks about in the hall for a while, which is measured by itself.
// Usage: npm run loadtest [-- rooms seconds]
import { spawn } from "node:child_process";
import { io } from "socket.io-client";

const rooms = Number(process.argv[2] ?? 4), seconds = Number(process.argv[3] ?? 30), PER_ROOM = 15, PORT = 4190;
const server = spawn(process.execPath, ["packages/server/src/main.ts"], { env: { ...process.env, PORT: String(PORT), LOG_STATS: "1", COUNTDOWN_MS: "500", BOSS_AFTER: String(Math.ceil(seconds / 2)) }, stdio: ["ignore", "pipe", "inherit"] });
let lastStats = "";
await new Promise((ready) => server.stdout.on("data", (d) => { const s = String(d); if (s.includes("server:")) ready(); for (const l of s.split("\n")) if (l.startsWith("stats")) lastStats = l.trim(); }));

const clients = [];
async function connect() {
  const s = io(`http://127.0.0.1:${PORT}`, { transports: ["websocket"], forceNew: true });
  const c = { s, bytes: 0, snaps: 0, halls: 0, phase: "", ack: -1, seq: 0, distance: 0, last: null };
  s.on("room:state", (r) => { c.phase = r.phase; if (r.phase === "loading") s.emit("room:loaded", {}, () => {}); });
  s.on("lobby:snapshot", (p) => { c.halls++; c.ack = p.ack; if (c.last) c.distance += Math.hypot(p.self.pos.x - c.last.x, p.self.pos.z - c.last.z); c.last = p.self.pos; });
  s.on("snapshot", (p) => { c.snaps++; c.ack = p.ack; if (c.last) c.distance += Math.hypot(p.self.pos.x - c.last.x, p.self.pos.z - c.last.z); c.last = p.self.pos; });
  await new Promise((ok, no) => { s.once("session", ok); s.once("connect_error", no); });
  s.io.engine.on("packet", (p) => { c.bytes += typeof p.data === "string" ? p.data.length : 0; });
  clients.push(c);
  return c;
}
const call = async (c, e, p = {}) => { const r = await c.s.timeout(5000).emitWithAck(e, p); if (!r.ok) throw new Error(`${e}: ${r.error}`); return r.data; };
const report = (what, time, snaps) => {
  const kb = clients.map((c) => c.bytes / 1024 / time).sort((a, b) => a - b);
  console.log(`${what}: download per player median ${kb[kb.length >> 1].toFixed(1)} KB/s, max ${kb.at(-1).toFixed(1)} KB/s; snapshots ${(snaps / time).toFixed(1)}/s`);
  console.log(`  unanswered inputs at the end: max ${Math.max(...clients.map((c) => c.seq - 1 - c.ack))}; slowest player walked ${Math.min(...clients.map((c) => c.distance)).toFixed(0)} m`);
  console.log(`  server ${lastStats}`);
};
const reset = () => { for (const c of clients) { c.bytes = c.snaps = c.halls = c.distance = 0; c.last = null; } };
const hosts = [];
try {
  for (let r = 0; r < rooms; r++) {
    const group = await Promise.all(Array.from({ length: PER_ROOM }, connect));
    const { code, myDuty } = await call(group[0], "room:create", { name: "Bot 1" });
    await call(group[0], "room:duty", { duty: myDuty.offer[0] });
    await Promise.all(group.slice(1).map(async (c, i) => { const { myDuty } = await call(c, "room:join", { name: `Bot ${i + 2}`, code }); await call(c, "room:duty", { duty: myDuty.offer[i % 3] }); await call(c, "room:ready", { ready: true }); }));
    hosts.push(group[0]);
  }
  reset();
  await new Promise((done) => {
    const from = performance.now();
    let n = 0;
    const timer = setInterval(() => {
      for (; n < (performance.now() - from) / (1000 / 30); n++) clients.forEach((c, i) => c.s.emit("input", [{ seq: c.seq++, moveX: 0, moveZ: 1, pitch: 0, yaw: ((Math.floor((n + i * 11) / 50) * 265 + i * 79) % 628) / 100, buttons: n % 60 < 3 ? 1 : 0 }]));
      if (performance.now() - from > 12_000) { clearInterval(timer); done(); }
    }, 10);
  });
  report("hall ", 12, clients[0].halls);
  for (const h of hosts) await call(h, "room:start");
  while (clients.some((c) => c.phase !== "playing")) await new Promise((ok) => setTimeout(ok, 20));
  reset();
  const begin = performance.now();
  let sent = 0, skills = 0, awakened = 0;
  await new Promise((done) => {
    const timer = setInterval(() => {
      const due = Math.floor((performance.now() - begin) / (1000 / 30));
      for (; sent < due; sent++) {
        // Everyone also keeps trying the skill of their profession, once a second.
        if (sent % 30 === 0) for (const c of clients) c.s.emit("skill:use", { camera: sent % 8 }, (r) => { if (r.ok) skills++; });
        // Spies keep trying the awakened skill too; everyone else is refused.
        if (sent % 30 === 15) for (const c of clients) c.s.emit("awaken:use", { target: 23 }, (r) => { if (r.ok) awakened++; });
        clients.forEach((c, i) => c.s.emit("input", [{ seq: c.seq++, moveX: 0, moveZ: 1, pitch: 0, yaw: ((Math.floor((sent + i * 11) / 50) * 265 + i * 79) % 628) / 100, buttons: (sent % 15 < 3 ? 32 + 16 : 0) + 8 }]));
      }
      if (performance.now() - begin > seconds * 1000) { clearInterval(timer); done(); }
    }, 10);
  });
  const time = (performance.now() - begin) / 1000;
  console.log(`${rooms} rooms, ${clients.length} players, ${time.toFixed(0)} s`);
  report("match", time, clients[0].snaps);
  console.log(`skills used: ${skills}, awakened skills: ${awakened}`);
} finally {
  for (const c of clients) c.s.disconnect();
  server.kill();
}
