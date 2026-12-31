import { expect, test, type Page } from "@playwright/test";
import { face, go, snap } from "./helpers.ts";

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") problems.push(m.text()); });
});
test.afterEach(() => expect(problems).toEqual([]));

async function start(page: Page, url = "/") {
  await page.goto(url);
  await page.waitForFunction(() => window.__game?.snapshot().ready);
  await page.getByRole("button", { name: "Chơi ngay" }).click();
  await page.getByRole("button", { name: "Tập di chuyển một mình" }).click();
  await expect(page.getByRole("main")).toBeHidden();
}

test("walks, sprints with stamina, crouches and jumps", async ({ page }, info) => {
  await start(page);
  const a = await snap(page);
  await page.keyboard.down("KeyW");
  await expect.poll(async () => (await snap(page)).pos.z - a.pos.z).toBeGreaterThan(2);
  await page.keyboard.down("ShiftLeft");
  await expect.poll(async () => (await snap(page)).sprinting).toBe(true);
  await expect.poll(async () => (await snap(page)).stamina).toBeLessThan(0.95);
  await page.screenshot({ path: info.outputPath("run.png") });
  await page.keyboard.up("ShiftLeft");
  await page.keyboard.up("KeyW");
  await page.keyboard.down("KeyC");
  await expect.poll(async () => (await snap(page)).crouched).toBe(true);
  await page.waitForTimeout(400); // let the pose settle, for the screenshot only
  await page.screenshot({ path: info.outputPath("crouch.png") });
  await page.keyboard.up("KeyC");
  await expect.poll(async () => (await snap(page)).crouched).toBe(false);
  await page.keyboard.press("Space");
  await expect.poll(async () => (await snap(page)).grounded, { intervals: [20] }).toBe(false);
  await expect.poll(async () => (await snap(page)).grounded).toBe(true);
});

test("mouse turns the view and W follows it", async ({ page }) => {
  await start(page);
  await page.mouse.move(600, 300);
  await page.mouse.down(); // looks by dragging when pointer lock is refused
  await page.mouse.move(300, 300, { steps: 6 });
  await page.mouse.up();
  const s = await snap(page);
  expect(s.yaw).toBeGreaterThan(0.2); // left is positive yaw
  await page.keyboard.down("KeyW");
  await expect.poll(async () => (await snap(page)).pos.x - s.pos.x).toBeGreaterThan(0.5);
  await page.keyboard.up("KeyW");
});

test("losing focus releases keys and the menu stops input", async ({ page }) => {
  await start(page);
  await page.keyboard.down("KeyW");
  await expect.poll(async () => (await snap(page)).vel.z).toBeGreaterThan(3);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect.poll(async () => (await snap(page)).vel.z).toBe(0);
  await page.evaluate(() => (document.pointerLockElement ? document.exitPointerLock() : window.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape" }))));
  await expect(page.getByRole("button", { name: "Chơi tiếp" })).toBeVisible();
  const before = await snap(page);
  await page.keyboard.press("KeyW");
  await page.waitForTimeout(200);
  expect((await snap(page)).pos).toEqual(before.pos);
});

test("camera is pulled in by the wall behind the player", async ({ page }) => {
  await start(page);
  await page.keyboard.down("KeyS");
  await expect.poll(async () => (await snap(page)).cameraDistance).toBeLessThan(2);
  await page.keyboard.up("KeyS");
  expect((await snap(page)).camera[2]).toBeGreaterThan(-22);
});

test("settings are kept and a full room renders", async ({ page }, info) => {
  await start(page, "/?bots=14");
  await expect.poll(async () => (await snap(page)).tick).toBeGreaterThan(90);
  const s = await snap(page);
  expect(s.engines).toBe(1);
  // Each person is a skinned model of their own, and marks of professions add a few. The budget of the project is 200.
  expect(s.stats.drawCalls).toBeLessThan(140);
  await page.screenshot({ path: info.outputPath("room.png") });
  await page.evaluate(() => localStorage.setItem("its.settings", JSON.stringify({ quality: "low" })));
  await page.reload();
  await page.getByRole("button", { name: "Cài đặt", exact: true }).first().click();
  await expect(page.getByRole("radio", { name: /Thấp/ })).toBeChecked();
});

test("walks the main route, climbs the stairs and jumps down the shortcut", async ({ page }, info) => {
  await start(page);
  for (const [x, z] of [[-24.8, -10], [-24.8, -5], [-20, -4.8], [-19, 0], [11, 0]] as const) await go(page, x, z);
  await page.screenshot({ path: info.outputPath("corridor.png") });
  for (const [x, z] of [[12, -5], [15, -7], [15, -12.5], [12.8, -16], [20, -16]] as const) await go(page, x, z);
  expect((await snap(page)).pos.y).toBeCloseTo(2.4, 3);
  await go(page, 24, -17);
  await face(page, 24, -10);
  await page.screenshot({ path: info.outputPath("mezzanine.png") });
  await go(page, 24, -12);
  await expect.poll(async () => (await snap(page)).pos.y).toBe(0);
  for (const [x, z] of [[21, -12.5], [15, -12.8], [14.8, -7], [12, -5], [12.5, 0], [13.5, 5], [13.2, 12]] as const) await go(page, x, z);
  expect((await snap(page)).zone).toBe("server");
  await page.screenshot({ path: info.outputPath("server.png") });
});
