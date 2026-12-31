// Frame times of the e2e production build at 1920x1080 with a full room. Usage: npm run benchmark [-- --integrated]
// `--boss` puts the boss in the picture. `--only=server,office` and `--quality=medium` measure less.
// Opens a real browser window: headless mode may use another GPU path. Leave the window alone while it runs.
import { chromium } from "@playwright/test";
import { preview } from "vite";

const server = await preview({ root: "packages/client", build: { outDir: "dist-e2e" }, preview: { port: 4174, strictPort: true } });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "msedge", headless: false, args: ["--start-fullscreen", ...(process.argv.includes("--integrated") ? ["--force_low_power_gpu"] : [])] });
/** Views with much on screen: each looks through a door into another room, or across the whole room. */
const PLACES = {
  lobby: { x: -24, z: -19, yaw: 0.45 }, corridor: { x: 9.6, z: 0.9, yaw: 1.75 }, lab: { x: 12, z: -4.6, yaw: 2.55 },
  office: { x: -24, z: 5, yaw: 0.6 }, meeting: { x: 5.8, z: 19.6, yaw: -2.6 }, server: { x: 28, z: 19.8, yaw: -2.3 }, storage: { x: 6.4, z: -20, yaw: -0.75 },
  hall: { x: 28, z: 0.6, yaw: 1.57 }, canteen: { x: 34, z: 4.4, yaw: 0.35 }, generator: { x: 39.4, z: -4.6, yaw: -2.8 }, security: { x: 53, z: 13, yaw: 3.14 }, containment: { x: 60, z: 7.6, yaw: -2.3 },
  menu: null, // the main menu itself
  character: null, // the character screen
};
const option = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1].split(",");
const places = option("only") ?? Object.keys(PLACES), qualities = option("quality") ?? ["low", "medium", "high"], withBoss = process.argv.includes("--boss");
/** The boss, 5 m ahead and a little to the side, burning in its last stage. */
const bossAt = ({ x, z, yaw }) => ({ hp: 1000, stage: 3, at: [x + Math.sin(yaw + 0.25) * 5, 0, z + Math.cos(yaw + 0.25) * 5, yaw + Math.PI, 0].map((v) => Math.round(v * 100)).concat("roar") });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  for (const [quality, place] of qualities.flatMap((q) => places.map((p) => [q, p]))) {
    await page.goto("http://localhost:4174/?bots=14");
    await page.evaluate((q) => localStorage.setItem("its.settings", JSON.stringify({ quality: q })), quality);
    await page.reload();
    await page.waitForFunction(() => { const s = window.__game?.snapshot(); return s?.ready && s.lab && s.figures.length === 14 && new Set(s.figures).size === 8; });
    if (place === "character") {
      await page.getByRole("button", { name: "Thời trang" }).click();
      await page.locator(".turn:enabled").first().waitFor();
    } else if (place !== "menu") {
      await page.getByRole("button", { name: "Chơi ngay" }).click();
      await page.getByRole("button", { name: "Tập di chuyển một mình" }).click();
    }
    if (PLACES[place]) await page.evaluate(([p, boss]) => window.__game.stage({ ...p, y: 0, pitch: -0.03, power: true, boss }), [PLACES[place], withBoss ? bossAt(PLACES[place]) : undefined]);
    await page.waitForTimeout(quality === "low" ? 3000 : !PLACES[place] ? 9000 : 7000); // the game may first lower its quality to suit the machine
    const r = await page.evaluate(() => new Promise((done) => {
      const t = []; let last = performance.now(); const end = last + 5000;
      const f = (now) => { t.push(now - last); last = now; if (now < end) requestAnimationFrame(f); else done(t.slice(2).sort((a, b) => a - b)); };
      requestAnimationFrame(f);
    }));
    const info = await page.evaluate(() => {
      const gl = document.createElement("canvas").getContext("webgl2", { powerPreference: "high-performance" });
      const e = gl.getExtension("WEBGL_debug_renderer_info");
      return { gpu: gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER), stats: window.__game.snapshot().menu ?? window.__game.snapshot().stats, relief: window.__game.snapshot().relief };
    });
    if (quality === qualities[0] && place === places[0]) console.log(info.gpu);
    const at = (p) => r[Math.floor((r.length - 1) * p)].toFixed(1);
    const mean = r.reduce((a, b) => a + b, 0) / r.length;
    console.log(`${quality.padEnd(6)} ${place.padEnd(8)} ${(1000 / mean).toFixed(0)} fps  p50 ${at(0.5)}  p95 ${at(0.95)}  max ${at(1)} ms  cpu ${info.stats.cpu.toFixed(1)} ms  draws ${info.stats.drawCalls}${info.relief ? `  (quality lowered ${info.relief} times)` : ""}${info.stats.quality && info.stats.quality !== quality ? `  (menu went to ${info.stats.quality})` : ""}`);
  }
} finally {
  await browser.close();
  await server.close();
}
