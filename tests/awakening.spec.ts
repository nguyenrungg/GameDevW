import { expect, test, type Page } from "@playwright/test";
import { inPanel, begin, button, choose, face, go, room, snap } from "./helpers.ts";

test.afterEach(async ({ browser }) => { await Promise.all(browser.contexts().map((c) => c.close())); });

const TO_SECURITY = [[-25, -5], [-19.5, -4.6], [-19.5, -0.8], [5, -0.7], [29, -0.6], [44.3, 0.4], [45.2, 14], [45.6, 16.8], [50.2, 16.9], [50.6, 11]] as const;
async function walk(page: Page, way: readonly (readonly [number, number])[]) {
  await page.keyboard.down("ShiftLeft");
  for (const [x, z] of way) await go(page, x, z, 0.5);
  await page.keyboard.up("ShiftLeft");
}
const layers = async (page: Page) => { const c = (await snap(page)).match!.containment; return [c.power.intact, c.security.intact, c.door]; };
async function sabotage(page: Page, name: string) { await page.keyboard.press("KeyR"); await button(page, name).click(); }

test("spies free the boss through three layers, a repair stops them once, then all spies awaken and everyone is told", async ({ browser }, info) => {
  test.setTimeout(230_000);
  // The host is always the spy on this server.
  const r = await room(browser, "", "http://127.0.0.1:4180");
  const spy = r.a.page, crew = r.b.page;
  await choose(spy, "Programmer");
  await choose(crew, "Support");
  await inPanel(spy, "Cấu hình phòng", () => spy.getByLabel("Sức mạnh Boss").selectOption("easy"));
  await inPanel(crew, "Cấu hình phòng", async () => {
    await expect(crew.locator(".room-facts").first()).toContainText("Sức mạnh BossYếu");
    await expect(crew.getByRole("combobox")).toHaveCount(0); // only the host can change it
  });
  await spy.screenshot({ path: info.outputPath("lobby.png") });
  await begin(r);
  await expect.poll(async () => (await snap(spy)).match?.role).toBe("spy");
  await expect(crew.locator(".goal")).toContainText("Xong mọi nhiệm vụ chính trước khi Boss thoát là thắng");
  await expect(spy.locator(".goal")).toContainText("Xong mọi nhiệm vụ chính trước khi Boss thoát là thắng");
  await spy.keyboard.down("Tab");
  await expect(spy.locator(".info .plan")).toContainText("mở cửa phòng giam");
  await spy.keyboard.up("Tab");
  await Promise.all([walk(spy, TO_SECURITY), walk(crew, [...TO_SECURITY.slice(0, -1), [51.6, 11.2]])]);

  // Both layers fail.
  await sabotage(spy, "Ngắt cầu dao tổng");
  await expect.poll(() => layers(crew)).toEqual([false, true, "locked"]);
  await sabotage(spy, "Làm hỏng thiết bị bên cạnh");
  await expect(crew.locator(".cell")).toContainText("An ninh: đã bị phá", { timeout: 9000 });
  expect(JSON.stringify((await snap(crew)).match!.spies)).toBe("[]");
  await go(spy, 58.5, 11, 0.5);
  await expect.poll(() => layers(crew), { timeout: 60_000 }).toEqual([false, false, "ready"]);
  await expect.poll(async () => (await snap(spy)).prompt).toBe("E: mở cửa phòng giam");
  await spy.keyboard.press("KeyE");
  await expect(crew.locator(".cell.alarm")).toContainText("Cửa");
  await expect(crew.locator(".timer.urgent")).toBeVisible(); // the clock counts the door down
  await crew.screenshot({ path: info.outputPath("alarm.png") });

  // The crew member repairs the panel: the door stops and closes again.
  await go(crew, 51, 11, 0.4);
  await crew.keyboard.down("KeyE");
  await expect(spy.getByRole("log").getByText("Cửa phòng giam đã dừng lại")).toBeVisible({ timeout: 9000 });
  await crew.keyboard.up("KeyE");
  expect(await layers(spy)).toEqual([false, true, "locked"]);
  const back = (await snap(spy)).match!.containment.progress;
  expect(back).toBeGreaterThan(0.05);

  // Once more, and this time nobody stops it.
  await go(spy, 51, 11.4, 0.5);
  await spy.keyboard.press("KeyR");
  await expect(button(spy, "Làm hỏng thiết bị bên cạnh")).toBeEnabled({ timeout: 30_000 });
  await button(spy, "Làm hỏng thiết bị bên cạnh").click();
  await go(spy, 58.5, 11, 0.5);
  await expect.poll(async () => (await snap(spy)).prompt, { timeout: 30_000 }).toBe("E: mở cửa phòng giam");
  await spy.keyboard.press("KeyE");
  await expect.poll(async () => (await snap(crew)).film !== null, { timeout: 40_000, intervals: [50] }).toBe(true);
  await crew.waitForTimeout(1500);
  await crew.screenshot({ path: info.outputPath("film.png") });
  await expect(crew.locator(".reveal")).toContainText("Gián điệp đã thức tỉnh", { timeout: 6000 });
  await expect(crew.locator(".reveal")).not.toContainText("An");
  await Promise.all([crew.screenshot({ path: info.outputPath("reveal-crew.png") }), spy.screenshot({ path: info.outputPath("reveal-spy.png") })]);
  expect((await snap(crew)).match).toMatchObject({ phase: "awakening", awakened: null, spies: [] });
  expect((await snap(spy)).me).toMatchObject({ maxHp: 125, hp: 125 });
  await expect(crew.locator(".tracker")).toContainText("Tiêu diệt Kernel Panic");
  expect([await spy.locator(".hud").getAttribute("data-theme"), await crew.locator(".hud").getAttribute("data-theme")]).toEqual(["awakened", "danger"]);

  // The new skill: copies nobody can tell from the player.
  await expect.poll(async () => (await snap(spy)).match!.awakened!.readyInMs, { timeout: 9000 }).toBe(0).catch(() => {});
  await spy.waitForTimeout(6000);
  await face(crew, 58.5, 11);
  await spy.keyboard.press("KeyX");
  await expect.poll(async () => (await snap(crew)).remotes.filter((o) => o.slot > 15).length, { timeout: 5000, intervals: [50] }).toBeGreaterThan(0);
  expect((await snap(crew)).remotes.every((o) => o.slot > 15 && o.power === "programmer")).toBe(true);
  await Promise.all([crew.screenshot({ path: info.outputPath("copies-crew.png") }), spy.screenshot({ path: info.outputPath("copies-spy.png") })]);
  await expect(spy.locator(".skill.awakened")).toContainText(/Có hiệu lực|Dùng lại sau/);

  // Someone who comes back in the second phase is told everything again.
  await crew.reload();
  await button(crew, "Vào chơi").click();
  await expect.poll(async () => (await snap(crew)).match?.phase).toBe("awakening");
  expect((await snap(crew)).gatesOpen).toBe(true);
  await expect(crew.locator(".tracker")).toContainText("Tiêu diệt Kernel Panic");
  await expect(crew.locator(".hud")).toHaveAttribute("data-theme", "danger");
  const { played } = (await snap(spy)).audio;
  for (const clip of ["layer-down", "layer-up", "cell-open", "cell-stop", "release", "awaken", "cast", "awaken-programmer"]) expect(played[clip], clip).toBeGreaterThan(0);
  expect([...r.a.problems, ...r.b.problems]).toEqual([]);
});
