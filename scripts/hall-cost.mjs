// A full hall in a real browser: one player looks around while 14 scripted ones run about, then the match begins for all 15.
// Needs `npm run build:e2e -w @its/client` first. Usage: node scripts/hall-cost.mjs [quality] [--picture=file.png]
import { spawn } from "node:child_process";
import { io } from "socket.io-client";
import { chromium } from "@playwright/test";

const quality = process.argv[2] ?? "high", picture = process.argv.find((a) => a.startsWith("--picture="))?.slice(10), PORT = 4193;
const LOOKS = ["default", "snow", "kitty", "sunny", "hooded", "ruby", "neko", "comet"];
const server = spawn(process.execPath, ["packages/server/src/main.ts"], { env: { ...process.env, PORT: String(PORT), STATIC_DIR: "packages/client/dist-e2e", MATCH_SEED: "1" }, stdio: ["ignore", "pipe", "inherit"] });
await new Promise((ready) => server.stdout.on("data", (d) => String(d).includes("server:") && ready()));
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "msedge" });
const bots = [];
let timer;
/** Times between frames, until `ms` are over. */
const frames = (page, ms) => page.evaluate((ms) => new Promise((done) => {
  const times = []; let last = performance.now(); const end = last + ms;
  const step = (now) => { times.push(now - last); last = now; now < end ? requestAnimationFrame(step) : done(times.slice(1)); };
  requestAnimationFrame(step);
}), ms);
const tell = (what, times) => {
  const s = [...times].sort((a, b) => a - b);
  console.log(`${what}: ${((1000 * s.length) / s.reduce((x, y) => x + y, 0)).toFixed(1)} FPS, p95 ${s[Math.floor(s.length * 0.95)].toFixed(1)} ms, longest ${s.at(-1).toFixed(0)} ms, over 50 ms: ${s.filter((t) => t > 50).length}`);
};
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.addInitScript((q) => localStorage.setItem("its.settings", JSON.stringify({ quality: q })), quality);
  await page.goto(`http://127.0.0.1:${PORT}/`);
  const press = (name) => page.getByRole("button", { name, exact: true }).click();
  await press("Chơi ngay"); await page.getByLabel("Tên của bạn").fill("An"); await press("Tạo phòng mới");
  const code = (await page.locator(".code strong").innerText()).trim();
  for (let i = 0; i < 14; i++) {
    const s = io(`http://127.0.0.1:${PORT}`, { transports: ["websocket"], forceNew: true });
    await new Promise((ok, no) => { s.once("session", ok); s.once("connect_error", no); });
    s.on("room:state", (r) => { if (r.phase === "loading") s.emit("room:loaded", {}, () => {}); });
    const r = await s.timeout(5000).emitWithAck("room:join", { name: `Bot ${i + 2}`, code, look: LOOKS[i % 8] });
    if (!r.ok) throw new Error(r.error);
    await s.timeout(5000).emitWithAck("room:duty", { duty: r.data.myDuty.offer[i % 3] });
    await s.timeout(5000).emitWithAck("room:ready", { ready: true });
    bots.push({ s, seq: 0 });
  }
  const from = performance.now();
  let n = 0;
  timer = setInterval(() => {
    for (; n < (performance.now() - from) / (1000 / 30); n++) bots.forEach((b, i) => b.s.emit("input", [{ seq: b.seq++, moveX: 0, moveZ: 1, pitch: 0, yaw: ((Math.floor((n + i * 11) / 50) * 265 + i * 79) % 628) / 100, buttons: n % 90 < 3 ? 1 : 0 }]));
  }, 10);
  await page.waitForFunction(() => { const s = window.__game?.snapshot(); return s?.hall?.modelled && s.remotes.length === 14; }, null, { timeout: 40_000 });
  await page.waitForTimeout(5000);
  tell(`hall, 15 people (${quality}, 1920x1080)`, await frames(page, 12_000));
  console.log("  " + (await page.locator(".stats").innerText()));
  if (picture) await page.screenshot({ path: picture });
  const all = frames(page, 40_000), began = performance.now();
  await press("Role"); await page.getByRole("radio").first().check(); await press("Xác nhận Role"); await press("Quay lại sảnh");
  await press("Bắt đầu trận");
  await page.waitForFunction(() => { const s = window.__game.snapshot(); return s.online && !s.waiting && s.match; }, null, { timeout: 40_000 });
  const playing = performance.now() - began;
  const times = await all;
  let at = 0;
  const first = times.filter((t) => (at += t) > playing - 300 && at < playing + 4000);
  tell(`first 4 s of the match, after ${(playing / 1000).toFixed(1)} s of countdown and loading`, first);
} finally {
  clearInterval(timer);
  for (const b of bots) b.s.disconnect();
  await browser.close();
  server.kill();
}
