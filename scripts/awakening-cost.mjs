// What the effects of the awakening cost: the same scene with and without them, in turns. Usage: node scripts/awakening-cost.mjs [quality] [--integrated]
import { chromium } from "@playwright/test";
import { preview } from "vite";

const quality = process.argv[2] ?? "medium";
const server = await preview({ root: "packages/client", build: { outDir: "dist-e2e" }, preview: { port: 4189, strictPort: true } });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "msedge", headless: true, args: ["--disable-frame-rate-limit", "--disable-gpu-vsync", ...(process.argv.includes("--integrated") ? ["--force_low_power_gpu"] : [])] });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.addInitScript((q) => localStorage.setItem("its.settings", JSON.stringify({ quality: q })), quality);
  await page.goto("http://localhost:4189/");
  await page.waitForFunction(() => { const s = window.__game?.snapshot(); return s?.ready && s.lab; }, null, { timeout: 60_000 });
  await page.getByRole("button", { name: "Chơi ngay" }).click();
  await page.getByRole("button", { name: "Tập di chuyển một mình" }).click();
  const jobs = ["support", "security", "researcher", "technician"];
  const rows = { without: [], with: [] };
  for (let round = 0; round < 3; round++) for (const on of round % 2 ? [true, false] : [false, true]) {
    await page.evaluate(({ on, jobs }) => {
      const people = Array.from({ length: 14 }, (_, i) => ({ slot: i, pos: { x: -24 + (i % 7) * 1.2, y: 0, z: -15 + Math.floor(i / 7) * 2 }, speed: 3, heading: i, crouched: false, grounded: true, ...(on && i < 4 ? { power: jobs[i], awakened: true, casting: i === 0, shielded: i === 1 } : {}) }));
      window.__game.stage({ x: -20.3, y: 0, z: -18.6, yaw: 0, pitch: 0, power: true, cast: { people, boss: { hp: 1000, shield: on ? 50 : 0, stage: 2, at: [-2050, 0, -1050, 310, 0, "idle"] }, fields: on ? [{ id: 1, x: -20, y: 0, z: -12, leftMs: 60000 }] : [], drones: on ? [[3, -2000, 230, -1400]] : [] } });
    }, { on, jobs });
    await page.waitForTimeout(1500);
    const frames = await page.evaluate(() => new Promise((done) => { const t = []; let last = performance.now(); const f = (n) => { t.push(n - last); last = n; if (t.length < 200) requestAnimationFrame(f); else done(t.slice(10)); }; requestAnimationFrame(f); }));
    const s = await page.evaluate(() => { const { stats, fx, relief } = window.__game.snapshot(); return { stats, fx, relief }; });
    frames.sort((a, b) => a - b);
    rows[on ? "with" : "without"].push({ mean: frames.reduce((a, b) => a + b) / frames.length, p95: frames[Math.floor(frames.length * 0.95)], cpu: s.stats.cpu, draws: s.stats.drawCalls, relief: s.relief, fx: s.fx });
  }
  for (const [name, r] of Object.entries(rows)) { const avg = (k) => (r.reduce((a, x) => a + x[k], 0) / r.length).toFixed(2); console.log(`${quality} ${name.padEnd(8)} frame ${avg("mean")} ms  p95 ${avg("p95")} ms  cpu ${avg("cpu")} ms  draws ${avg("draws")}  relief ${r.at(-1).relief}  ${JSON.stringify(r.at(-1).fx)}`); }
} finally { await browser.close(); await server.close(); }
