import { expect, test, type Page } from "@playwright/test";
import { lookIds } from "@its/shared";
import { button, snap } from "./helpers.ts";

const watch = (page: Page) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") problems.push(m.text()); });
  return problems;
};
const dialog = (page: Page, name: string) => page.getByRole("dialog", { name, exact: true });

test("every button of the main menu does something", async ({ page }, info) => {
  const problems = watch(page);
  await page.goto("/");
  await expect(page.locator(".backdrop.live")).toBeAttached({ timeout: 30_000 }); // the moving chamber has taken over from the picture
  await page.screenshot({ path: info.outputPath("menu.png") });

  const opens: [string, string][] = [
    ["Sự kiện", "Sự kiện và tin mới"], ["Hồ sơ", "Hồ sơ"], ["Mở hồ sơ", "Hồ sơ"], ["Hướng dẫn", "Hướng dẫn"], ["Thoát", "Thoát trò chơi"],
  ];
  const visited = new Set<string>();
  // What is not built yet must say so.
  for (const name of ["Nhiệm vụ", "Rank", "Kho đồ", "Cộng đồng", "Phần thưởng", "Thành tựu", "Tiền trong game: chưa có ví"]) {
    await button(page, name).click();
    await expect(page.getByRole("dialog").getByText("Sắp ra mắt", { exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    visited.add(name);
  }
  for (const [name, title] of opens) {
    await button(page, name).click();
    await expect(dialog(page, title)).toBeVisible();
    await button(page, "Đóng").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    visited.add(name);
  }
  for (const b of await page.locator(".tool, .event, .main-button.steel").all()) {
    await b.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await button(page, "Thời trang").click();
  await expect(page.locator(".wardrobe")).toBeVisible();
  await page.keyboard.press("Escape");
  visited.add("Thời trang");
  await button(page, "Đổi tên").click();
  await page.getByLabel("Tên hiển thị").fill("Lan");
  await page.keyboard.press("Enter");
  await expect(page.locator(".nick bdi")).toHaveText("Lan");
  await button(page, "Chơi ngay").click();
  await expect(page.getByLabel("Tên của bạn")).toHaveValue("Lan");
  await button(page, "Vào phòng").click();
  await expect(page.getByText("Mã phòng gồm 6 ký tự.")).toBeVisible();
  await button(page, "Quay lại").click();
  await expect(button(page, "Chơi ngay")).toBeVisible();
  await page.reload();
  await expect(page.locator(".nick bdi")).toHaveText("Lan");
  expect(visited.size).toBe(13);
  expect(problems).toEqual([]);
});

test("settings act at once and are kept, and the tutorial answers to keys", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/");
  await page.locator(".main-button", { hasText: "Cài đặt" }).click();
  await page.getByRole("radio", { name: /Thấp/ }).check({ force: true });
  const pixels = () => page.evaluate(() => { const c = document.querySelector("canvas")!; return c.width / c.clientWidth; });
  await expect.poll(pixels).toBeCloseTo(1 / 1.5, 2); // "Thấp" draws fewer pixels by itself
  await page.getByLabel(/Độ phân giải 3D/).fill("0.5");
  await page.getByLabel(/Độ nhạy chuột/).fill("2");
  await expect.poll(pixels).toBeCloseTo(0.5 / 1.5, 2);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("its.settings")!))).toMatchObject({ quality: "low", scale: 0.5, sensitivity: 2 });
  await page.keyboard.press("Escape");

  await button(page, "Hướng dẫn").click();
  await page.keyboard.press("KeyW");
  await expect(page.locator(".keypad .hit")).toHaveCount(1);
  for (let i = 0; i < 10; i++) await button(page, "Tiếp").click();
  await expect(page.locator(".lesson nav [aria-current]")).toHaveText("Thắng và thua");
  await page.locator(".lesson nav button").first().click();
  await button(page, "Vào bản đồ tập một mình").click();
  await expect(page.getByRole("main")).toBeHidden();
  await expect.poll(async () => (await snap(page)).tick).toBeGreaterThan(5);
  expect(problems).toEqual([]);
});

test("nothing overlaps or is cut off at common sizes, and calm is respected", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const faults = () => page.evaluate(() => {
    const out: string[] = [];
    // The figure stands behind the banner on purpose, as in the reference.
    const parts = [".profile", ".side-nav", ".utility", ".logo", ".actions", ".event", ".extras", ".version", ".side-panel"].flatMap((s) => {
      const e = document.querySelector(s);
      return e ? [{ s, r: e.getBoundingClientRect() }] : [];
    });
    const man = document.querySelector(".showcase")!.getBoundingClientRect();
    for (const { s, r } of parts) if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) out.push(`${s} leaves the window`);
    for (const [i, a] of parts.entries()) for (const b of parts.slice(i + 1)) {
      if (a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1) out.push(`${a.s} covers ${b.s}`);
    }
    for (const { s, r } of parts) if ([".side-nav", ".actions", ".logo", ".side-panel", ".extras"].includes(s) && man.left < r.right && r.left < man.right) out.push(`the figure covers ${s}`);
    for (const e of document.querySelectorAll<HTMLElement>(".home button, .home p, .side-body")) if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== "visible") out.push(`text cut in ${e.className}`);
    for (const e of document.querySelectorAll<HTMLElement>(".main-button > span, .tile, .extra")) {
      const r = document.createRange();
      r.selectNodeContents(e); // the words themselves, without the tooltip
      if (r.getBoundingClientRect().width > e.getBoundingClientRect().width) out.push(`text too wide in ${e.textContent}`);
    }
    return out;
  });
  for (const [width, height] of [[1920, 1080], [1600, 900], [1366, 768], [2560, 1440], [1280, 720], [1280, 1024], [2560, 1080]] as const) {
    await page.setViewportSize({ width, height });
    expect(await faults(), `${width}x${height}`).toEqual([]);
    await page.screenshot({ path: info.outputPath(`${width}x${height}.png`) });
    await button(page, "Chơi ngay").click();
    expect(await faults(), `${width}x${height}, multiplayer`).toEqual([]);
    await button(page, "Quay lại").click();
  }
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && !(a instanceof CSSTransition)).length)).toBe(0);
});

test("the 3D character stands in the menu, also after a game", async ({ page }, info) => {
  const problems = watch(page);
  await page.goto("/");
  const live = page.locator(".showcase.live");
  await expect(live).toBeAttached({ timeout: 45_000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: info.outputPath("menu-character.png") });
  await button(page, "Chơi ngay").click();
  await expect(live).toBeAttached();
  await button(page, "Tập di chuyển một mình").click();
  await expect(page.getByRole("main")).toBeHidden();
  expect((await snap(page)).showroom).toBeNull();
  await page.evaluate(() => (document.pointerLockElement ? document.exitPointerLock() : window.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape" }))));
  await button(page, "Về màn hình chính").click();
  await expect(live).toBeAttached();
  expect((await snap(page)).showroom).toMatchObject({ clip: "Idle", angle: 0 });
  expect(problems).toEqual([]);
});

test("the character screen turns the character, plays its clips and keeps the choice", async ({ page }, info) => {
  const problems = watch(page);
  await page.goto("/");
  await button(page, "Thời trang").click();
  await expect(button(page, "Xoay sang phải")).toBeEnabled({ timeout: 45_000 });
  const show = async () => (await snap(page)).showroom!;
  const turned = (from: number) => expect.poll(async () => Math.abs((((await show()).angle - from + 540) % 360) - 180)).toBeGreaterThan(10);
  const settled = async () => { let last = -1; await expect.poll(async () => { const a = (await show()).angle, same = a === last; last = a; return same; }, { intervals: [250] }).toBe(true); return last; };
  await page.waitForTimeout(1200); // the camera arrives
  await page.screenshot({ path: info.outputPath("character.png") });

  // By dragging, by button, by keyboard.
  let at = await settled();
  const box = (await page.locator(".turntable").boundingBox())!, x = box.x + box.width / 2, y = box.y + box.height * 0.4;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 90, y, { steps: 6 });
  await page.mouse.up();
  await turned(at);
  at = await settled();
  await button(page, "Xoay sang trái").hover();
  await page.mouse.down();
  await turned(at);
  await page.mouse.up();
  at = await settled();
  await page.keyboard.down("ArrowRight");
  await turned(at);
  await page.keyboard.up("ArrowRight");
  await settled(); // and it stops

  await button(page, "Tư thế").click();
  const clips = page.locator(".clip");
  await expect(clips).toHaveCount(14);
  const seen = new Set<string>();
  for (const c of await clips.all()) {
    await c.click();
    await expect(c).toHaveAttribute("aria-pressed", "true");
    seen.add((await show()).clip);
  }
  expect(seen.size).toBe(14);
  for (const name of ["Trang phục", "Biểu cảm", "Màu sắc", "Hiệu ứng"]) {
    await button(page, name).click();
    await expect(page.locator(".closet").getByText("Sắp ra mắt", { exact: true })).toBeVisible();
  }
  await button(page, "Chọn nhân vật").click();
  await page.locator(".card").first().click();
  await button(page, "Xác nhận").click();
  await expect(button(page, "Chơi ngay")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("its.character"))).toBe("default");
  await expect.poll(async () => (await show()).angle % 359).toBeLessThan(3); // turned to the front again
  expect((await show()).clip).toBe("Idle");
  expect(problems).toEqual([]);
});

test("all eight characters can be tried, only a confirmed one is kept, and the others are freed", async ({ page }, info) => {
  const problems = watch(page);
  await page.goto("/");
  await button(page, "Thời trang").click();
  await expect(button(page, "Xoay sang phải")).toBeEnabled({ timeout: 45_000 });
  await expect.poll(async () => (await snap(page)).ready, { timeout: 45_000 }).toBe(true);
  const cards = page.locator(".card");
  await expect(cards).toHaveCount(lookIds.length);
  const memory = async () => { const { textures, materials, meshes, looks } = await snap(page); return { textures, materials, meshes, looks }; };
  const before = await memory();
  for (const round of [0, 1]) for (const [i, id] of [...lookIds.entries()].reverse()) {
    await cards.nth(i).click();
    await expect(cards.nth(i)).toHaveAttribute("aria-pressed", "true");
    await expect.poll(async () => (await snap(page)).showroom!.look, { timeout: 15_000 }).toBe(id);
    expect((await snap(page)).looks, "only the one on the pedestal stays in memory").toEqual(id === "default" ? [] : [id]);
    if (!round) { await page.waitForTimeout(350); await page.screenshot({ path: info.outputPath(`choose-${i + 1}-${id}.png`) }); }
  }
  expect(await memory()).toEqual(before);
  // Quick clicks: the last one wins.
  for (const i of [1, 4, 6]) await cards.nth(i).click();
  await expect.poll(async () => (await snap(page)).showroom!.look).toBe(lookIds[6]);
  await expect.poll(async () => (await snap(page)).looks).toEqual([lookIds[6]]);
  // Leaving without confirming changes nothing.
  await button(page, "Quay lại").click();
  await expect.poll(async () => (await snap(page)).showroom!.look).toBe("default");
  await button(page, "Thời trang").click();
  await cards.nth(2).click();
  await button(page, "Xác nhận").click();
  await expect.poll(async () => (await snap(page)).showroom!.look).toBe("kitty");
  await expect.poll(async () => (await snap(page)).look).toBe("kitty"); // the body in the game too
  await page.reload();
  await expect.poll(async () => (await snap(page)).showroom?.look, { timeout: 45_000 }).toBe("kitty");
  await expect(page.locator(".profile img")).toHaveAttribute("src", /chibi-kitty-portrait/);
  expect(problems).toEqual([]);
});

test("the character screen fits common sizes and stands still when asked to", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await button(page, "Thời trang").click();
  for (const [width, height] of [[1920, 1080], [1366, 768], [1280, 720], [1280, 1024], [2560, 1080]] as const) {
    await page.setViewportSize({ width, height });
    for (const tab of ["Chọn nhân vật", "Tư thế", "Màu sắc"]) {
      await button(page, tab).click();
      expect(await page.evaluate(() => {
        const out: string[] = [];
        const parts = [".wardrobe-back", ".rail", ".closet", ".who-plate", ".agree", ".turn.left", ".turn.right"].map((s) => ({ s, r: document.querySelector(s)!.getBoundingClientRect() }));
        for (const { s, r } of parts) if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) out.push(`${s} leaves the window`);
        for (const [i, a] of parts.entries()) for (const b of parts.slice(i + 1)) if (a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1) out.push(`${a.s} covers ${b.s}`);
        const body = document.querySelector(".closet-body")!;
        if (body.scrollHeight > body.clientHeight + 1) out.push("the panel is too full");
        for (const e of document.querySelectorAll<HTMLElement>(".wardrobe button:not(.card), .cards-note, .who-plate p")) {
          const r = document.createRange();
          r.selectNodeContents(e);
          if (r.getBoundingClientRect().width > e.getBoundingClientRect().width + 1) out.push(`text too wide in ${e.textContent}`);
        }
        return out;
      }), `${width}x${height} ${tab}`).toEqual([]);
    }
  }
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && !(a instanceof CSSTransition)).length)).toBe(0);
});
