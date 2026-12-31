import { expect, test } from "@playwright/test";
import { snap } from "./helpers.ts";

const PLACES = {
  "old rooms": [["lab", 14, -7, 2.3], ["corridor", -3, 0.5, -1.6], ["lobby", -24, -18.5, 0.5], ["office", -24, 5, 0.6], ["meeting", 1.2, 6.5, 0], ["server", 16.75, 5.6, 0], ["storage", 6.4, -20, -0.75]],
  "east wing": [["hall", 32, 0.4, 1.57], ["canteen", 34, 4.4, 0.35], ["generator", 39.4, -4.6, -2.8], ["security", 49.6, 18.6, 1.95], ["containment", 49.4, 7.6, 2.5]],
} as const;

for (const [part, places] of Object.entries(PLACES)) test(`the room models load from our own server and follow the power: ${part}`, async ({ page }) => {
  test.setTimeout(100_000);
  const problems: string[] = [], hosts = new Set<string>();
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") problems.push(m.text()); });
  page.on("request", (r) => { if (r.url().startsWith("http")) hosts.add(new URL(r.url()).host); });
  await page.goto("/");
  await expect.poll(async () => (await snap(page)).lab, { timeout: 30_000 }).toBe(true);
  await expect(page.getByText("Đang tải hình ảnh")).toBeHidden();
  expect((await snap(page)).characters).toBe(true);
  await page.getByRole("button", { name: "Chơi ngay" }).click();
  await page.getByRole("button", { name: "Tập di chuyển một mình" }).click();
  // Mean brightness of the picture, from a small screenshot decoded in the page.
  const light = async () => page.evaluate(async (png) => {
    const img = await createImageBitmap(new Blob([Uint8Array.from(atob(png), (c) => c.charCodeAt(0))]));
    const c = new OffscreenCanvas(64, 36).getContext("2d")!;
    c.drawImage(img, 0, 0, 64, 36);
    const d = c.getImageData(0, 0, 64, 36).data;
    let r = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]!; b += d[i + 2]!; }
    return { red: r / 2304, blue: b / 2304 };
  }, (await page.screenshot()).toString("base64"));
  for (const [name, x, z, yaw] of places) {
    const stage = (power: boolean) => page.evaluate((s) => window.__game!.stage(s), { x, y: 0, z, yaw, pitch: 0, power });
    await stage(true);
    await page.waitForTimeout(2500);
    const on = await light();
    await stage(false);
    await page.waitForTimeout(2000);
    let off = await light();
    for (let i = 0; i < 12 && off.blue >= on.blue * 0.6; i++) { await page.waitForTimeout(500); off = await light(); } // the lights fade by game time, which runs late on a busy machine
    expect(on.red + on.blue, name).toBeGreaterThan(35); // some rooms have warm light
    expect(off.blue, name).toBeLessThan(on.blue * 0.6);
    expect(off.red, name).toBeGreaterThan(off.blue); // emergency light
  }
  expect(problems).toEqual([]);
  expect([...hosts]).toHaveLength(1);
});
