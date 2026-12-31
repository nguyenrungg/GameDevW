import { expect, test, type Page } from "@playwright/test";
import { begin, button, choose, go, inPanel, open, playing, role, room, snap } from "./helpers.ts";

test.afterEach(async ({ browser }) => { await Promise.all(browser.contexts().map((c) => c.close())); });
const cards = (page: Page) => page.getByRole("dialog", { name: "Chọn Role" });
const names = (page: Page) => cards(page).locator(".duty-card strong").allInnerTexts();
/** Everything the server says to this page. */
async function listen(page: Page) {
  const heard: string[] = [], cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  cdp.on("Network.webSocketFrameReceived", (e) => heard.push(e.response.payloadData));
  return heard;
}

test("three roles are dealt in the hall, one is confirmed, and nothing gives new ones", async ({ browser }, info) => {
  // On this server the host is offered scout, medic and tough; the guest gets detective, tough and guard.
  const r = await room(browser, "", "http://127.0.0.1:4179"), a = r.a.page, b = r.b.page;
  const heard = await listen(a);
  await expect(b.locator(".go-area p")).toHaveText("Hãy chọn và xác nhận Role trước khi sẵn sàng.");
  await expect(button(b, "Sẵn sàng")).toBeDisabled();
  await expect(b.locator(".hall-menu .role-mark")).toHaveText("!");
  await expect.poll(async () => (await snap(b)).hall?.modelled, { timeout: 30_000 }).toBe(true);
  await b.waitForTimeout(600);
  await b.screenshot({ path: info.outputPath("stand.png") });

  // At the stand, with the key.
  await go(b, -194.4, -4);
  await go(b, -193.6, 3.6, 0.9);
  await expect(b.locator(".center.low")).toContainText("chọn Role");
  await b.keyboard.press("KeyE");
  await expect(cards(b)).toBeVisible();
  await b.waitForTimeout(350);
  await b.screenshot({ path: info.outputPath("dealing.png") });
  await b.waitForTimeout(1300);
  await b.screenshot({ path: info.outputPath("cards.png") });
  const three = await names(b);
  expect([...three].sort()).toEqual(["Bền bỉ", "Vệ sĩ", "Điều tra viên"].sort());
  await expect(button(b, "Xác nhận Role")).toBeDisabled();
  await b.keyboard.press("2");
  await expect(cards(b).getByRole("radio").nth(1)).toBeChecked();
  await expect(b.locator(".duty-card.mine")).toHaveCount(0); // marked here only; the server has not been asked
  await button(b, "Quay lại sảnh").click();
  await expect(button(b, "Sẵn sàng")).toBeDisabled();
  await button(b, "Role").click();
  expect(await names(b)).toEqual(three);
  await cards(b).getByRole("radio", { name: /Điều tra viên/ }).check();
  await button(b, "Xác nhận Role").click();
  await expect(b.locator(".duty-card.mine strong")).toHaveText("Điều tra viên");
  await b.waitForTimeout(250);
  await b.screenshot({ path: info.outputPath("confirmed.png") });
  await button(b, "Quay lại sảnh").click();

  // Ready locks both choices; taking it back opens them again, with the same three.
  await button(b, "Sẵn sàng").click();
  await expect(button(b, "Hủy sẵn sàng")).toBeVisible();
  await button(b, "Role").click();
  await expect(cards(b).getByRole("radio").first()).toBeDisabled();
  await button(b, "Quay lại sảnh").click();
  await inPanel(b, "Chọn nghề", () => expect(b.getByRole("radio").first()).toBeDisabled());
  await button(b, "Hủy sẵn sàng").click();
  await choose(b, "Analyst");
  await b.reload();
  await expect(b.locator(".hall-menu .role-mark.done")).toBeVisible({ timeout: 30_000 });
  await button(b, "Role").click();
  expect(await names(b)).toEqual(three);
  await expect(b.locator(".duty-card.mine strong")).toHaveText("Điều tra viên");
  await button(b, "Quay lại sảnh").click();
  // Not even leaving and coming back deals again.
  await button(b, "Rời phòng").click();
  await b.getByLabel("Mã phòng").fill(r.code);
  await button(b, "Vào phòng").click();
  await button(b, "Role").click();
  expect(await names(b)).toEqual(three);
  await button(b, "Quay lại sảnh").click();

  // The host has seen that Bình was ready, and nothing about roles, in what is shown and in what was sent.
  await button(b, "Sẵn sàng").click();
  await expect(button(a, "Bắt đầu trận")).toBeDisabled(); // An has not chosen yet
  await expect(a.locator(".go-area p")).toHaveText("Hãy chọn và xác nhận Role trước khi bắt đầu.");
  await inPanel(a, "Người chơi", async () => { for (const n of three) await expect(a.getByRole("dialog")).not.toContainText(n); });
  expect(heard.length).toBeGreaterThan(5);
  for (const id of ["detective", "guard"]) expect(heard.join()).not.toContain(`"${id}"`);
  expect([...r.a.problems, ...r.b.problems]).toEqual([]);
});

test("roles go into the match as chosen, no card is shown there, and a detective uses H once", async ({ browser }, info) => {
  const r = await room(browser, "", "http://127.0.0.1:4179"), spy = r.a.page, crew = r.b.page;
  await choose(spy, "Security");
  await choose(crew, "Analyst");
  await role(spy, "Quân y");
  await role(crew, "Điều tra viên");
  await button(crew, "Sẵn sàng").click();
  await button(spy, "Bắt đầu trận").click();
  await Promise.all([playing(spy), playing(crew)]);
  for (const [p, job, duty, side] of [[spy, "Security", "Quân y", "Gián điệp"], [crew, "Analyst", "Điều tra viên", "Phe thường"]] as const) {
    await expect(p.locator(".role-card .who b")).toHaveText([new RegExp(job), duty, side]);
    await expect(p.locator(".duty")).toContainText(duty);
    await expect(p.locator(".duty-panel, .duties")).toHaveCount(0);
  }
  await crew.waitForTimeout(900);
  await Promise.all([crew.screenshot({ path: info.outputPath("intro-crew.png") }), spy.screenshot({ path: info.outputPath("intro-spy.png") })]);
  expect(JSON.stringify((await snap(spy)).match)).not.toContain("detective");
  expect(JSON.stringify((await snap(crew)).match)).not.toContain("medic");

  await go(spy, -24, -15, 0.4);
  await crew.keyboard.press("KeyH");
  await expect(crew.getByText("Hãy đứng trong 2 m quanh một người")).toBeVisible();
  await go(crew, -24, -14.2, 0.4);
  await crew.keyboard.press("KeyH");
  await expect(crew.getByText("Điều tra: nghề thật của An là Security")).toBeVisible();
  await expect(crew.locator(".duty")).toContainText("Đã dùng");
  expect((await snap(spy)).match!.notes).toEqual([]);
  await crew.keyboard.down("Tab");
  await expect(crew.getByText("Ghi chú của bạn")).toBeVisible();
  await crew.keyboard.up("Tab");
  expect([...r.a.problems, ...r.b.problems]).toEqual([]);

  await crew.reload();
  await button(crew, "Vào chơi").click();
  await expect(crew.locator(".duty")).toContainText("Điều tra viên");
  await expect(crew.locator(".duty-panel, .duties")).toHaveCount(0);
});

test("whoever comes during a match chooses for the next one; supply sees items near by on the map", async ({ browser }, info) => {
  const base = "http://127.0.0.1:4176", r = await room(browser, "", base), { a, b } = r;
  await role(b.page, "Hậu cần");
  await begin(r);
  const late = await open(browser, "Chi", `${base}/?room=${r.code}`);
  await button(late.page, "Vào phòng").click();
  await role(late.page);
  await expect(late.page.locator(".hall-menu .role-mark.done")).toBeVisible();
  await expect(b.page.locator(".duty")).toContainText("Hậu cần");
  await b.page.keyboard.down("Tab");
  const at = (await snap(b.page)).pos, loot = (await snap(b.page)).match!.loot;
  const near = loot.filter((l) => Math.hypot(l.pos.x - at.x, l.pos.z - at.z) <= 15).length;
  expect(near).toBeGreaterThan(0);
  expect(near).toBeLessThan(loot.length);
  await expect(b.page.locator(".info circle.item")).toHaveCount(near);
  await b.page.screenshot({ path: info.outputPath("map.png") });
  await b.page.keyboard.up("Tab");
  expect([...a.problems, ...b.problems, ...late.problems]).toEqual([]);
});
