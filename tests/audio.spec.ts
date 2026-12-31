import { expect, test, type Page } from "@playwright/test";
import { snap } from "./helpers.ts";

/** Listens in on what goes to the speakers. */
const tap = () => {
  const connect = AudioNode.prototype.connect as (this: AudioNode, ...a: unknown[]) => unknown;
  AudioNode.prototype.connect = function (this: AudioNode, ...a: unknown[]) {
    if (a[0] instanceof AudioDestinationNode && !(window as any).__ears) {
      const split = new ChannelSplitterNode(this.context, { numberOfOutputs: 2 });
      const ears = [0, 1].map((i) => { const n = new AnalyserNode(this.context, { fftSize: 4096 }); connect.call(split, n, i); return n; });
      const up = new GainNode(this.context, { channelCount: 2, channelCountMode: "explicit" });
      connect.call(this, up); connect.call(up, split);
      (window as any).__ears = ears;
    }
    return connect.apply(this, a);
  } as typeof AudioNode.prototype.connect;
};

/** Loudest level on both ears within `ms`. */
const listen = (page: Page, ms: number, clip?: string, at?: { x: number; y: number; z: number }) => page.evaluate(async ([time, name, pos]) => {
  if (name) window.__game!.sound(name, pos);
  const best = [0, 0], data = new Float32Array(4096), end = performance.now() + time;
  while (performance.now() < end) {
    ((window as any).__ears as AnalyserNode[]).forEach((n, i) => { n.getFloatTimeDomainData(data); best[i] = Math.max(best[i]!, Math.sqrt(data.reduce((s, v) => s + v * v, 0) / data.length)); });
    await new Promise((r) => setTimeout(r, 20));
  }
  return { left: best[0]!, right: best[1]!, sum: best[0]! + best[1]! };
}, [ms, clip, at] as const);

const slider = (page: Page, name: RegExp, value: number) => page.getByLabel(name).fill(String(value));

test("sounds come from our server, from the right side, and obey the sliders", async ({ page }) => {
  const problems: string[] = [], hosts = new Set<string>();
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") problems.push(m.text()); });
  page.on("request", (r) => { if (r.url().includes(".ogg")) hosts.add(new URL(r.url()).host); });
  await page.addInitScript(tap);
  await page.addInitScript(() => { if (!localStorage.getItem("its.settings")) localStorage.setItem("its.settings", JSON.stringify({ quality: "low", ambience: 0 })); });
  await page.goto("/");
  await page.waitForFunction(() => window.__game?.snapshot().ready);
  expect((await snap(page)).audio.state).toBe("off"); // nothing before the first click
  await page.getByRole("button", { name: "Chơi ngay" }).click();
  await page.getByRole("button", { name: "Tập di chuyển một mình" }).click();
  await expect.poll(async () => { const { state, clips, loops, files } = (await snap(page)).audio; return [state, clips + loops === files]; }, { timeout: 15_000 }).toEqual(["running", true]);

  // Looking along +z, -x is on the right.
  const stage = (power: boolean, cast?: object) => page.evaluate((s) => window.__game!.stage(s), { x: -3, y: 0, z: 0, yaw: 0, pitch: 0, power, ...(cast ? { gates: "gates" in cast, cast } : {}) } as never);
  await stage(true);
  await page.waitForTimeout(500);
  const right = await listen(page, 500, "shot", { x: -11, y: 1.2, z: 0 });
  await page.waitForTimeout(1500);
  const left = await listen(page, 500, "shot", { x: 5, y: 1.2, z: 0 });
  await page.waitForTimeout(1500);
  const far = await listen(page, 500, "shot", { x: 25, y: 1.2, z: 0 });
  await page.waitForTimeout(1500);
  const walled = await listen(page, 500, "shot", { x: -3, y: 1.2, z: 8 });
  expect(right.right).toBeGreaterThan(right.left * 2);
  expect(left.left).toBeGreaterThan(left.right * 2);
  expect(left.sum).toBeGreaterThan(0.02);
  expect(far.sum).toBeLessThan(left.sum * 0.5);
  expect(walled.sum).toBeLessThan(left.sum * 0.7);
  expect((await snap(page)).audio.played["shot"]).toBe(4);

  // Own feet, and the boss in sight.
  await page.evaluate(() => window.__game!.stage({ x: -20, y: 0, z: 0, yaw: Math.PI / 2, pitch: 0, power: true })); // room to walk
  const before = (await snap(page)).audio.played["step-hard"] ?? 0;
  await page.keyboard.down("KeyW");
  await expect.poll(async () => ((await snap(page)).audio.played["step-hard"] ?? 0) - before).toBeGreaterThan(5);
  await page.keyboard.up("KeyW");
  const boss = (action: string) => ({ gates: true, boss: { hp: 100, stage: 1, at: [-300, 0, 800, 0, 0, action] } });
  await stage(true, boss("idle"));
  await expect.poll(async () => (await snap(page)).audio.sounding.map((s) => s.name)).toContain("tension");
  await stage(true, boss("slam"));
  await expect.poll(async () => (await snap(page)).audio.played["boss-slam-warn"]).toBe(1);
  await stage(true, { boss: null });

  // The background follows the power, and goes on past the seam of the loop.
  await page.keyboard.press("Escape");
  await page.evaluate(() => document.exitPointerLock());
  await page.getByText("Phím và cài đặt").click();
  await slider(page, /Tiếng nền/, 1);
  await expect.poll(async () => (await snap(page)).audio.sounding.map((s) => s.name)).toEqual(["amb-corridor"]);
  await stage(false);
  await expect.poll(async () => (await snap(page)).audio.sounding.map((s) => s.name)).toEqual(["amb-dark"]);
  await page.waitForTimeout(9000);
  expect((await listen(page, 500)).sum).toBeGreaterThan(0.005);

  await slider(page, /Âm lượng chung/, 0);
  await page.waitForTimeout(300);
  expect((await listen(page, 500, "blast")).sum).toBeLessThan(0.0005);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("its.settings")!))).toMatchObject({ volume: 0, ambience: 1, quality: "low" });
  expect(problems).toEqual([]);
  expect([...hosts]).toEqual([new URL(page.url()).host]);
});
