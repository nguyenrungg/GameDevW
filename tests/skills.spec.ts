import { expect, test, type Browser, type Page } from "@playwright/test";
import { begin, button, choose, face, go, room, snap } from "./helpers.ts";

test.afterEach(async ({ browser }) => { await Promise.all(browser.contexts().map((c) => c.close())); });

/** The host is always the spy on this server. */
async function start(browser: Browser, spyJob: string, crewJob: string) {
  const r = await room(browser, "", "http://127.0.0.1:4179");
  await choose(r.a.page, spyJob);
  await choose(r.b.page, crewJob);
  await expect(r.a.page.getByText("Khóa giả")).toHaveCount(0);
  const lobby = await r.b.page.screenshot();
  await begin(r);
  const spy = r.a.page, crew = r.b.page;
  await expect.poll(async () => (await snap(spy)).match?.role).toBe("spy");
  await expect.poll(async () => (await snap(crew)).match?.role).toBe("crew");
  return { spy, crew, lobby, calm: () => expect([...r.a.problems, ...r.b.problems]).toEqual([]) };
}
const inspect = async (page: Page, text: RegExp) => {
  await page.keyboard.down("KeyV");
  await expect(page.getByText(text).first()).toBeVisible({ timeout: 6000 });
  await page.keyboard.up("KeyV");
};
const CABINET = "Tủ điện sảnh";

test("security: a false lock looks genuine until someone inspects it; a genuine one stops sabotage", async ({ browser }, info) => {
  const { spy, crew, lobby, calm } = await start(browser, "Security", "Security");
  await info.attach("lobby", { body: lobby, contentType: "image/png" });
  await expect(spy.locator(".skill")).toContainText("Khóa bảo vệ"); // as everyone's; the truth is behind Tab
  await spy.keyboard.down("Tab");
  await expect(spy.locator(".info")).toContainText("Khóa giả");
  await spy.keyboard.up("Tab");
  await expect(crew.locator(".skill")).toContainText("Khóa bảo vệ");
  await go(spy, -28.7, -12.4, 0.4);
  await go(crew, -27.6, -11.4, 0.4);
  await face(crew, -29.6, -12);
  await spy.keyboard.press("KeyG");
  await expect.poll(async () => (await snap(crew)).match!.locked.length).toBe(1);
  await expect(crew.getByText(/khóa giả/i)).toHaveCount(0);
  await crew.waitForTimeout(400);
  await crew.screenshot({ path: info.outputPath("lock.png") });
  await go(crew, -28.7, -11.6, 0.4);
  await inspect(crew, /mã khóa không khớp/);
  await crew.keyboard.press("KeyG");
  await expect(crew.locator(".skill")).toContainText("Dùng lại sau");
  await inspect(crew, /khóa hợp lệ/);
  await spy.keyboard.press("KeyR");
  await button(spy, "Làm hỏng thiết bị bên cạnh").click();
  await expect(spy.getByText("Thiết bị này đang được khóa bảo vệ.")).toBeVisible();
  await crew.keyboard.down("Tab");
  await expect(crew.getByText("Ghi chú của bạn")).toBeVisible();
  await crew.screenshot({ path: info.outputPath("notes.png") });
  await crew.keyboard.up("Tab");
  await calm();
});

test("operator: cameras from anywhere; the false picture is empty and its clock repeats", async ({ browser }, info) => {
  const { spy, crew, calm } = await start(browser, "Operator", "Operator");
  await go(spy, -24, -13, 0.5); // both stand in the lobby, in front of its camera
  await crew.keyboard.press("KeyG");
  await expect(crew.getByText("CAM 1/13")).toBeVisible();
  await expect.poll(async () => (await snap(crew)).remotes.length).toBe(1);
  await crew.waitForTimeout(300);
  await crew.screenshot({ path: info.outputPath("real.png") });
  await spy.keyboard.press("KeyG");
  await expect(spy.getByRole("heading", { name: "Phát lại" })).toBeVisible();
  await spy.screenshot({ path: info.outputPath("choose.png") });
  await spy.getByRole("button", { name: /^CAM 1\b/ }).click();
  await expect.poll(async () => (await snap(crew)).remotes.length).toBe(0);
  expect((await snap(crew)).me!.cctv).toMatchObject({ signal: "ok", you: false });
  await expect(crew.getByText("TRỰC TIẾP")).toBeVisible();
  await crew.screenshot({ path: info.outputPath("false.png") });
  const clock = new Set<string>();
  for (let i = 0; i < 16; i++) { clock.add(await crew.locator(".cctv-live time").innerText()); await crew.waitForTimeout(400); }
  expect(clock.size).toBeLessThanOrEqual(5);
  await expect(crew.locator(".cctv")).toHaveCount(0, { timeout: 25_000 }); // access ends by itself
  await calm();
});

test("technician and analyst: a temporary repair fails after 20 seconds and leaves readable traces", async ({ browser }, info) => {
  test.setTimeout(100_000);
  const { spy, crew, calm } = await start(browser, "Technician", "Analyst");
  await go(spy, -28.7, -12.4, 0.4);
  await go(crew, -28.7, -11.6, 0.4);
  await spy.keyboard.press("KeyR");
  await button(spy, "Làm hỏng thiết bị bên cạnh").click();
  await expect(crew.getByText(`Thiết bị hỏng: ${CABINET}`)).toBeVisible({ timeout: 8000 });
  await crew.keyboard.press("KeyG");
  await expect(crew.getByText(new RegExp(`Dấu vết ở ${CABINET}: .*Technician`))).toBeVisible();
  await crew.screenshot({ path: info.outputPath("evidence.png") });
  await spy.keyboard.press("KeyG");
  await expect(crew.getByText(`Đã sửa: ${CABINET}`)).toBeVisible();
  const repaired = Date.now();
  await inspect(crew, /mối nối lỏng, sắp hỏng lại; dấu vết còn nguyên vẹn/);
  expect((await snap(crew)).match).toMatchObject({ broken: [] });
  await expect.poll(async () => (await snap(crew)).match!.broken.length, { timeout: 25_000, intervals: [100] }).toBe(1);
  const held = (Date.now() - repaired) / 1000;
  console.log(`temporary repair held ${held.toFixed(1)} s`);
  expect(Math.abs(held - 20)).toBeLessThan(1.5);
  await calm();
});

test("researcher: both screens show the reported place of the boss, a false one with poorer data", async ({ browser }, info) => {
  test.setTimeout(130_000);
  const { spy, crew, calm } = await start(browser, "Researcher", "Researcher");
  await crew.keyboard.press("KeyG");
  await expect(crew.getByText("Boss chưa được thả nên chưa có gì để dò.")).toBeVisible();
  await expect.poll(async () => (await snap(crew)).match!.boss.released, { timeout: 85_000 }).toBe(true);
  await crew.waitForTimeout(4500); // nobody can act while the cell opens
  await crew.keyboard.press("KeyG");
  await expect(spy.locator(".scanmap")).toContainText(/chất lượng dữ liệu 9\d%/);
  await crew.screenshot({ path: info.outputPath("scan.png") });
  await expect(crew.locator(".scanmap")).toHaveCount(0, { timeout: 12_000 });
  await spy.keyboard.press("KeyG");
  await expect(crew.locator(".scanmap")).toContainText(/chất lượng dữ liệu 7\d%/);
  const [sa, sb] = await Promise.all([snap(spy), snap(crew)]), a = sa.scan!, b = sb.scan!; // together: the boss walks
  expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(1.5);
  await crew.screenshot({ path: info.outputPath("false-scan.png") });
  await calm();
});
