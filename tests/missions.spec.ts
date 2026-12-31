import { expect, test, type Page } from "@playwright/test";
import { answer, begin, button, choose, go, open, playing, role, room, snap } from "./helpers.ts";

test.afterEach(async ({ browser }) => { await Promise.all(browser.contexts().map((c) => c.close())); });
const CABINET = [-28.8, -12.7, 0.4] as const;

test("every kind of mini-game can be played with the mouse, tells right from wrong, and is graded by the server", async ({ browser }, info) => {
  test.setTimeout(120_000);
  const r = await room(browser, "", "http://127.0.0.1:4185");
  const a = r.a.page;
  await choose(a, "Programmer");
  await choose(r.b.page, "Network");
  await begin(r);
  await go(a, ...CABINET);
  await expect.poll(async () => (await snap(a)).prompt).toContain("Thử mọi mini-game");
  await a.keyboard.press("KeyE");
  const seen: string[] = [];
  for (let step = 1; step <= 10; step++) {
    await expect(a.getByText(`Bước ${step}/10`)).toBeVisible();
    const game = a.locator("[class^=mini-]");
    seen.push(await game.first().evaluate((e) => e.className.split(" ")[0]!));
    await a.screenshot({ path: info.outputPath(`open-${step}.png`) });
    // Everything fits, so nobody has to scroll to answer.
    await expect(a.locator("form .primary")).toBeInViewport({ ratio: 1 });
    if (step === 1) {
      // A wrong line: the task says so, asks something new and stays where it is.
      const right = Number(/answer=(\S+)/.exec(await a.locator(".hintline").innerText())![1]);
      await a.locator(".mini-lines button").nth(right ? 0 : 1).click();
      await button(a, "Trả lời").click();
      await expect(a.locator(".verdict.bad-answer")).toBeAttached();
      await expect(a.getByText("Chưa đúng. Câu hỏi đã đổi, hãy đọc lại.")).toBeVisible();
      await expect(a.getByText("Bước 1/10")).toBeVisible();
      await expect(a.locator("form .primary")).toBeEnabled({ timeout: 9000 });
    }
    await answer(a, info.outputPath(`game-${step}.png`));
    if (step < 10) await expect(a.locator(".stages .done")).toHaveCount(step);
  }
  expect(seen).toEqual(["mini-lines", "mini-net", "mini-pipes", "mini-memory", "mini-wave", "mini-frames", "mini-jigsaw", "mini-code", "mini-bins", "mini-aim"]);
  for (const { page } of [r.a, r.b]) await expect(page.getByRole("heading", { name: "Phe thường thắng" })).toBeVisible();
  expect([...r.a.problems, ...r.b.problems]).toEqual([]);
});

test("three players: a spy pretends and cuts the network, the others find the trace, mend it and finish a step for two", async ({ browser }, info) => {
  test.setTimeout(180_000);
  const base = "http://127.0.0.1:4186", r = await room(browser, "", base), third = await open(browser, "Chi", `${base}/?room=${r.code}`);
  await button(third.page, "Vào phòng").click();
  const spy = r.a.page, b = r.b.page, c = third.page, all = [spy, b, c], log = (p: Page) => p.getByRole("log");
  for (const [p, job] of [[spy, "Programmer"], [b, "Network"], [c, "Security"]] as const) { await choose(p, job); await role(p); }
  for (const p of [b, c]) await button(p, "Sẵn sàng").click();
  await button(spy, "Bắt đầu trận").click();
  await Promise.all(all.map(playing));
  await expect.poll(async () => (await snap(spy)).match?.role).toBe("spy");
  const task = async (p: Page) => (await snap(p)).match!.tasks.find((t) => t.title === "Khôi phục nguồn điện dự phòng")!;

  // The spy pretends: right for the spy, nothing for the crew.
  const walkC = (async () => { for (const [x, z] of [[-25, -10], [-25, -5], [-20, -5], [-21.5, -1], [0, -0.8], [0, -5], [-8.5, -7.5], [-8.6, -11.8]] as const) await go(c, x, z, 0.5); })();
  await go(spy, ...CABINET);
  await spy.keyboard.press("KeyE");
  await spy.getByRole("checkbox", { name: /^Làm giả/ }).check();
  await answer(spy, info.outputPath("fake.png"));
  await expect(spy.getByText("Đúng, nhưng không tính.")).toBeVisible();
  expect((await task(b)).step).toBe(0);
  await spy.keyboard.press("Escape");
  await go(spy, -26, -9);

  // Someone who looks closely sees that, but not who it was. The same task has no such box for the crew.
  await go(b, ...CABINET);
  await b.keyboard.down("KeyV");
  await expect(log(b).getByText("vừa có người làm giả nhiệm vụ ở đây")).toBeVisible({ timeout: 9000 });
  await b.keyboard.up("KeyV");
  await b.keyboard.press("KeyE");
  await expect(b.getByText("Bước 1/2")).toBeVisible();
  await expect(b.getByRole("checkbox")).toHaveCount(0);
  await answer(b);
  await expect.poll(async () => (await task(c)).work).toBe("pair");
  await expect.poll(async () => (await snap(b)).prompt).toContain("Giữ V để đồng bộ Tủ điện sảnh");

  // A cut network is on every screen, and any device there can join it again.
  await spy.keyboard.press("KeyR");
  await spy.screenshot({ path: info.outputPath("sabotage.png") });
  await button(spy, "Cắt mạng khu này").click();
  for (const p of all) await expect(p.locator(".cell")).toContainText("Mạng: bị phá hoại");
  await expect.poll(async () => (await snap(b)).prompt).toContain("Giữ E để nối lại mạng");
  await b.screenshot({ path: info.outputPath("cut.png") });
  await b.keyboard.down("KeyE");
  await expect(c.locator(".cell")).toContainText("Mạng: đang sửa chữa");
  await expect(log(c).getByText("Mạng đã nối lại: Sảnh")).toBeVisible({ timeout: 9000 });
  await b.keyboard.up("KeyE");
  await expect(c.locator(".cell")).toContainText("Mạng: đã khôi phục");

  // Two devices at the same time.
  await walkC;
  await c.keyboard.down("Tab");
  await expect(c.locator(".info .todo").filter({ hasText: "Hai người giữ V" })).toBeVisible();
  await c.screenshot({ path: info.outputPath("list.png") });
  await c.keyboard.up("Tab");
  await Promise.all([b, c].map((p) => p.keyboard.down("KeyV")));
  for (const p of all) await expect(log(p).getByText("Xong nhiệm vụ chính: Khôi phục nguồn điện dự phòng")).toBeVisible({ timeout: 9000 });
  await Promise.all([b, c].map((p) => p.keyboard.up("KeyV")));

  // An incident: the same warning and countdown for everyone, the spy included.
  await spy.keyboard.press("KeyR");
  await button(spy, "Gây sự cố khẩn cấp").click();
  const shown = await Promise.all(all.map(async (p) => { await expect(p.locator(".pressing")).toBeVisible(); return p.locator(".pressing strong").innerText(); }));
  expect(new Set(shown).size).toBe(1);
  await c.screenshot({ path: info.outputPath("incident.png") });
  for (const p of [b, c]) { const m = (await snap(p)).match!; expect([m.spies, m.sabotage]).toEqual([[], null]); }
  expect([...r.a.problems, ...r.b.problems, ...third.problems]).toEqual([]);
});
