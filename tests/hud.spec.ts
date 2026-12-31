import { expect, test, type Page } from "@playwright/test";
import { begin, button, choose, room, snap } from "./helpers.ts";

test.afterEach(async ({ browser }) => { await Promise.all(browser.contexts().map((c) => c.close())); });

const SIZES = [[1920, 1080], [1600, 900], [1366, 768]] as const;
const PANELS = [".tracker", ".timer", ".minimap", ".quick", ".chatbox", ".vitals", ".slots"];

/** Every panel is on the screen, none covers another, and the middle stays free for the game. */
async function expectTidy(page: Page, width: number, height: number) {
  const boxes = await Promise.all(PANELS.map(async (s) => ({ s, ...(await page.locator(s).first().boundingBox())! })));
  for (const b of boxes) {
    const where = `${b.s} at ${width}x${height}: ${JSON.stringify(b)}`;
    expect(b.x >= 0 && b.y >= 0 && b.x + b.width <= width + 1 && b.y + b.height <= height + 1, where).toBe(true);
    expect(b.x < width * 0.68 && b.x + b.width > width * 0.32 && b.y < height * 0.75 && b.y + b.height > height * 0.2, `in the middle: ${where}`).toBe(false);
    for (const o of boxes) if (o.s < b.s) expect(b.x < o.x + o.width && o.x < b.x + b.width && b.y < o.y + o.height && o.y < b.y + b.height, `${where} covers ${o.s}`).toBe(false);
  }
  // Nothing smaller than can be read.
  expect(await page.evaluate(() => Math.min(...[...document.querySelectorAll<HTMLElement>(".hud *:not(svg *)")].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())).map((e) => parseFloat(getComputedStyle(e).fontSize))))).toBeGreaterThanOrEqual(11);
}
const theme = (page: Page) => page.locator(".hud").getAttribute("data-theme");

test("the HUD of a spy looks like everyone's until the awakening, then each side gets its own", async ({ browser }, info) => {
  test.setTimeout(150_000);
  // The host is always the spy here, and the boss is out after 75 s.
  const r = await room(browser, "", "http://127.0.0.1:4179"), spy = r.a.page, crew = r.b.page;
  await choose(spy, "Security");
  await choose(crew, "Security");
  await begin(r);
  await expect(spy.locator(".role-card")).toContainText("Bạn là Gián điệp");
  await expect(crew.locator(".role-card")).toContainText("Bạn thuộc phe thường");
  await crew.screenshot({ path: info.outputPath("role.png") });

  // Messages, written without leaving the game.
  await crew.keyboard.press("Enter");
  await crew.getByRole("textbox", { name: "Tin nhắn" }).fill("Mình ở sảnh");
  await button(crew, "Chọn biểu tượng cảm xúc").click();
  await button(crew, "👋").click();
  await crew.screenshot({ path: info.outputPath("chat.png") });
  await crew.keyboard.press("Enter");
  await expect(spy.getByRole("log").getByText("Mình ở sảnh👋")).toBeVisible();
  await expect(crew.locator(".chatbox.open")).toHaveCount(0);
  expect((await snap(crew)).pos).toEqual((await snap(crew)).pos); // the letters moved nobody
  for (const page of [spy, crew]) await expect(page.locator(".role-card")).toHaveCount(0, { timeout: 12_000 });

  // Whoever looks at the screen of the spy learns nothing.
  const words = (page: Page) => page.locator(".hud").evaluate((e) => (e as HTMLElement).textContent);
  for (const page of [spy, crew]) { expect(await words(page)).not.toMatch(/gián điệp|phá hoại|khóa giả|đồng minh/i); expect(await theme(page)).toBe("calm"); }
  const slots = (page: Page) => page.locator(".slot").evaluateAll((l) => l.map((e) => [e.className, e.querySelector(".tip")!.textContent]));
  expect((await slots(spy)).filter(([c]) => c!.includes("skill"))).toEqual((await slots(crew)).filter(([c]) => c!.includes("skill")));
  await expect(spy.locator(".goal")).toHaveText(await crew.locator(".goal").innerText());
  await spy.keyboard.down("Tab"); // the own secret is behind a held key
  await expect(spy.locator(".info")).toContainText("Khóa giả");
  await expect(spy.locator(".info .plan")).toContainText("mở cửa phòng giam");
  await spy.keyboard.up("Tab");

  // The three sizes that count, on the fly.
  for (const [width, height] of SIZES) {
    await crew.setViewportSize({ width, height });
    await crew.waitForTimeout(500);
    await crew.screenshot({ path: info.outputPath(`calm-${width}.png`) });
    await expectTidy(crew, width, height);
  }

  // Panels over the game. The list tells nothing but names and claims.
  await crew.keyboard.press("KeyM");
  await expect(crew.locator(".bigmap").getByRole("img", { name: "Bản đồ" })).toBeVisible();
  await crew.screenshot({ path: info.outputPath("map.png") });
  await crew.keyboard.press("KeyP");
  await expect(crew.locator(".bigmap")).toHaveCount(0);
  await expect(crew.locator(".people li")).toHaveCount(2);
  expect((await crew.locator(".people li").allInnerTexts()).join()).toMatch(/An[^]*Chưa khai nghề[^]*Bình/);
  await crew.screenshot({ path: info.outputPath("players.png") });
  await crew.keyboard.press("F1");
  await expect(crew.locator(".keys-help")).toContainText("Trò chuyện");
  await crew.keyboard.press("F1");
  await crew.keyboard.press("KeyT");
  await expect(crew.locator(".tracker.folded")).toHaveCount(1);
  await crew.keyboard.press("KeyT");
  await expect(crew.locator(".chatbox.quiet")).toHaveCount(1, { timeout: 12_000 }); // nobody wrote for a while

  // The boss is out.
  await expect.poll(() => theme(spy), { timeout: 90_000 }).toBe("awakened");
  await expect.poll(() => theme(crew)).toBe("danger");
  await expect(crew.locator(".reveal")).toContainText("Gián điệp đã thức tỉnh");
  await Promise.all([crew.screenshot({ path: info.outputPath("reveal-crew.png") }), spy.screenshot({ path: info.outputPath("reveal-spy.png") })]);
  expect((await snap(crew)).match).toMatchObject({ role: "crew", spies: [], awakened: null, sabotage: null });
  await expect(crew.locator(".reveal")).toHaveCount(0, { timeout: 7000 });
  await expect(spy.locator(".slot.awakened")).toHaveCount(1);
  await expect(crew.locator(".slot.awakened, .reveal.own")).toHaveCount(0);
  await expect(crew.locator(".tracker")).toContainText("Tiêu diệt");
  await expect(spy.locator(".tracker")).toContainText("Bảo vệ");
  for (const page of [crew, spy]) { await page.setViewportSize({ width: 1920, height: 1080 }); await expect(page.getByRole("meter", { name: "Máu Boss" })).toBeVisible(); }
  expect(await words(crew)).not.toContain("An (");
  await crew.waitForTimeout(3000);
  await Promise.all([crew.screenshot({ path: info.outputPath("danger.png") }), spy.screenshot({ path: info.outputPath("awakened.png") })]);
  await expectTidy(spy, 1920, 1080);
  const { played } = (await snap(crew)).audio;
  for (const clip of ["ui-open", "ui-close", "alert"]) expect(played[clip], clip).toBeGreaterThan(0);
  expect([...r.a.problems, ...r.b.problems]).toEqual([]);
});
