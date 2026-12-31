// Filters the reflections of the rooms for every roughness: `<name>_env.hdr` -> `<name>-reflections.env`. In the game this blocked the graphics card for about 300 ms per room.
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

/** `files`: pairs of source and target. Runs in the browser that the tests use, because the filter is a shader of Babylon.js. */
export async function filterReflections(files) {
  const root = fileURLToPath(new URL("reflections", import.meta.url));
  const server = await createServer({ root, configFile: false, logLevel: "error", cacheDir: fileURLToPath(new URL("../../node_modules/.vite-reflections", import.meta.url)), server: { port: 5199, strictPort: true } });
  await server.listen();
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "msedge" });
  try {
    const page = await browser.newPage();
    page.on("pageerror", (e) => console.error("reflections:", e.message));
    await page.goto("http://localhost:5199/");
    for (const [from, to] of files) {
      await page.waitForFunction(() => window.filter); // Vite may reload the page once, after it prepared the modules
      await writeFile(to, Buffer.from(await page.evaluate((hdr) => window.filter(hdr), (await readFile(from)).toString("base64")), "base64"));
    }
  } finally {
    await browser.close();
    await server.close();
  }
}
