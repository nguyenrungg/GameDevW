// Pauses while the models load during play. Uses the e2e build. Usage: npm run build:e2e -w @its/client; node scripts/loadtime.mjs [--integrated]
import { chromium } from "@playwright/test";
import { preview } from "vite";

const server = await preview({ root: "packages/client", build: { outDir: "dist-e2e" }, preview: { port: 4174, strictPort: true } });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "msedge", headless: false, args: ["--start-fullscreen", ...(process.argv.includes("--integrated") ? ["--force_low_power_gpu"] : [])] });
try {
  for (let i = 0; i < 4; i++) {
    const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })).newPage();
    await page.addInitScript(() => {
      localStorage.setItem("its.settings", JSON.stringify({ quality: "low" }));
      window.gaps = [];
      let last = performance.now();
      const f = (now) => { if (window.__game) window.gaps.push([now, now - last]); last = now; requestAnimationFrame(f); };
      requestAnimationFrame(f);
    });
    await page.goto("http://localhost:4174/");
    await page.waitForFunction(() => window.__game);
    await page.getByRole("button", { name: "Chơi ngay" }).click();
    await page.getByRole("button", { name: "Tập di chuyển một mình" }).click();
    await page.waitForFunction(() => window.__game.snapshot().lab, null, { timeout: 60_000 });
    await page.waitForTimeout(1000); // the graphics card may still be busy with the last room
    const [done, long] = await page.evaluate(() => [performance.now() - 1000, window.gaps.map((g) => g[1]).filter((d) => d > 50)]);
    console.log(`loaded after ${(done / 1000).toFixed(1)} s, ${long.length} pauses over 50 ms, longest ${Math.max(0, ...long).toFixed(0)} ms, together ${long.reduce((a, b) => a + b, 0).toFixed(0)} ms`);
    await page.context().close();
  }
} finally {
  await browser.close();
  await server.close();
}
