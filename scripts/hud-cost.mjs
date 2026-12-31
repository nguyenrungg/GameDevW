// What the HUD costs per frame: the same walk with the HUD shown and with display:none, in turns. Needs `npm run build:e2e -w @its/client` first.
// Usage: node scripts/hud-cost.mjs [quality] [seconds per part]
import { spawn } from "node:child_process";
import { chromium } from "@playwright/test";

const quality = process.argv[2] ?? "high", part = Number(process.argv[3] ?? 6), PORT = 4191;
const server = spawn(process.execPath, ["packages/server/src/main.ts"], { env: { ...process.env, PORT: String(PORT), STATIC_DIR: "packages/client/dist-e2e", MIN_PLAYERS: "1", MATCH_SEED: "1", COUNTDOWN_MS: "300" }, stdio: ["ignore", "pipe", "inherit"] });
await new Promise((ready) => server.stdout.on("data", (d) => String(d).includes("server:") && ready()));
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "msedge" });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.addInitScript((q) => localStorage.setItem("its.settings", JSON.stringify({ quality: q })), quality);
  await page.goto(`http://127.0.0.1:${PORT}/`);
  const press = (name) => page.getByRole("button", { name, exact: true }).click();
  await press("Chơi ngay"); await page.getByLabel("Tên của bạn").fill("An"); await press("Tạo phòng mới"); await press("Role"); await page.getByRole("radio").first().check(); await press("Xác nhận Role"); await press("Quay lại sảnh"); await press("Bắt đầu trận"); await page.waitForFunction(() => { const s = window.__game?.snapshot(); return s?.ready && s.online && !s.waiting; }); await page.waitForTimeout(11_000);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  const read = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  const sum = { shown: [], hidden: [] };
  await page.keyboard.down("ShiftLeft");
  for (let i = 0; i < 6; i++) {
    const on = i % 2 === 0;
    await page.evaluate((show) => { document.querySelector(".hud").style.display = show ? "" : "none"; }, on);
    const a = await read();
    // Walking in circles turns the map, moves the arrow and drains the stamina.
    const frames = page.evaluate((ms) => new Promise((done) => {
      const times = []; let last = performance.now(); const end = last + ms;
      const step = (now) => { times.push(now - last); last = now; document.dispatchEvent(new MouseEvent("mousemove", { movementX: 12 })); now < end ? requestAnimationFrame(step) : done(times.slice(1)); };
      requestAnimationFrame(step);
    }), part * 1000);
    await page.keyboard.down("KeyW");
    const times = await frames, b = await read(), n = times.length;
    await page.keyboard.up("KeyW");
    const ms = (k) => (1000 * (b[k] - a[k])) / n;
    times.sort((x, y) => x - y);
    sum[on ? "shown" : "hidden"].push({ fps: (1000 * n) / times.reduce((x, y) => x + y), p95: times[Math.floor(n * 0.95)], task: ms("TaskDuration"), script: ms("ScriptDuration"), style: ms("RecalcStyleDuration"), layout: ms("LayoutDuration") });
  }
  for (const [k, l] of Object.entries(sum)) console.log(`HUD ${k.padEnd(6)}`, Object.keys(l[0]).map((f) => `${f} ${(l.reduce((s, r) => s + r[f], 0) / l.length).toFixed(2)}`).join("  "), `(${quality}, 1920x1080, ms per frame)`);
} finally { await browser.close(); server.kill(); }
