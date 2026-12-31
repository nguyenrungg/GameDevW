import { expect, test, type Page } from "@playwright/test";
import { button, choose, go, inPanel, open, playing, role, room, snap } from "./helpers.ts";

test.afterEach(async ({ browser }) => { await Promise.all(browser.contexts().map((c) => c.close())); });
const BASE = "http://127.0.0.1:4184";
const both = async (r: Awaited<ReturnType<typeof room>>) => { for (const { page } of [r.a, r.b]) await expect.poll(async () => { const s = await snap(page); return s.hall?.modelled && s.remotes.length === 1; }, { timeout: 30_000 }).toBe(true); };
/** The name above a character. */
const plate = (page: Page, name: string) => page.locator(".nameplates div").filter({ hasText: new RegExp(`^${name}$`) });

test("in the hall two players see each other walk, jump and turn, with names, a crown and nothing secret", async ({ browser }, info) => {
  const r = await room(browser, "", BASE, ["neko", "ruby"]), a = r.a.page, b = r.b.page;
  await both(r);
  for (const p of [r.a, r.b]) await role(p.page);
  await expect.poll(async () => (await snap(b)).remotes[0]!.look, { timeout: 30_000 }).toBe("neko");
  await expect(plate(b, "An")).toHaveAttribute("data-host", "true");
  await expect(plate(b, "Bình")).toHaveAttribute("data-host", "false");
  await choose(b, "Researcher");
  // What reaches the other player, and what stands on their screen.
  expect((await snap(a)).remotes[0]!.mark).toBeNull();
  await inPanel(a, "Người chơi", async () => { await expect(a.getByText("Chưa khai nghề")).toHaveCount(2); await expect(a.getByRole("dialog")).not.toContainText("Researcher"); });

  await go(a, -193, -9);
  await expect.poll(async () => { const p = (await snap(b)).remotes[0]!.pos, q = (await snap(a)).pos; return Math.hypot(p.x - q.x, p.z - q.z); }).toBeLessThan(0.03);
  await a.keyboard.press("Space");
  await expect.poll(async () => (await snap(b)).remotes[0]!.pos.y, { intervals: [20] }).toBeGreaterThan(0.3);

  // The capsule stops everyone.
  await a.keyboard.press("Space");
  await go(a, -200, -8);
  await a.keyboard.down("KeyW");
  await a.waitForTimeout(1500);
  await a.keyboard.up("KeyW");
  expect((await snap(a)).pos.z).toBeLessThan(-3);
  await a.screenshot({ path: info.outputPath("hall.png") });
  expect((await snap(a)).maxError).toBeLessThan(0.5);

  // Chat is read by both, and names are shown as text.
  await b.keyboard.press("Enter");
  await b.getByRole("textbox", { name: "Tin nhắn" }).fill("<b>Chào</b> cả phòng");
  await b.keyboard.press("Enter");
  await expect(a.getByRole("log")).toContainText("Bình: <b>Chào</b> cả phòng");

  await button(b, "Rời phòng").click();
  await expect(button(b, "Tạo phòng mới")).toBeVisible(); // an invitation leads back to the multiplayer page
  await expect.poll(async () => (await snap(a)).remotes.length).toBe(0);
  await expect(a.getByRole("log")).toContainText("Bình đã rời phòng");
  expect([...r.a.problems, ...r.b.problems]).toEqual([]);
});

test("stations open with E; only the host changes settings; the button says what is missing", async ({ browser }, info) => {
  const r = await room(browser, "", BASE), a = r.a.page, b = r.b.page;
  await both(r);
  for (const p of [r.a, r.b]) await role(p.page);
  await expect(a.locator(".go-area p")).toHaveText("Đang chờ 1 người sẵn sàng: Bình");
  await expect(button(a, "Bắt đầu trận")).toBeDisabled();
  await go(a, -193, -5);
  await go(a, -189.5, 2, 0.9);
  await expect(a.locator(".center.low")).toContainText("xem và chọn nghề");
  await a.keyboard.press("KeyE");
  await expect(a.getByRole("dialog", { name: "Trạm nghề nghiệp" })).toBeVisible();
  await expect(a.getByRole("radio")).toHaveCount(9);
  await a.screenshot({ path: info.outputPath("professions.png") });
  await a.keyboard.press("Escape");
  await go(b, -207, -5);
  await go(b, -210.5, 2, 0.9);
  await b.keyboard.press("KeyE");
  await expect(b.getByRole("dialog", { name: "Cấu hình phòng" })).toContainText("Chỉ chủ phòng đổi được các mục này.");
  await expect(b.getByRole("combobox")).toHaveCount(0);
  await b.waitForTimeout(400);
  await b.screenshot({ path: info.outputPath("settings.png") });
  await inPanel(a, "Cấu hình phòng", () => a.getByLabel("Sức mạnh Boss").selectOption("hard"));
  await expect(b.locator(".room-facts").first()).toContainText("Mạnh");
  await b.keyboard.press("Escape");
  await b.keyboard.press("KeyF");
  await expect(a.locator(".go-area p")).toHaveText("Mọi người đã sẵn sàng.");
  await b.keyboard.press("KeyF");
  await expect(a.locator(".go-area p")).toHaveText("Đang chờ 1 người sẵn sàng: Bình");
  expect([...r.a.problems, ...r.b.problems]).toEqual([]);
});

test("the countdown is the same for both, can be stopped, and stops when somebody leaves; the host's place is passed on", async ({ browser }) => {
  const r = await room(browser, "", BASE), a = r.a.page, b = r.b.page;
  await both(r);
  for (const p of [r.a, r.b]) await role(p.page);
  await button(b, "Sẵn sàng").click();
  await button(a, "Bắt đầu trận").click();
  for (const p of [a, b]) await expect(p.locator(".hall-status")).toContainText("Bắt đầu sau 00:0");
  const read = async (p: Page) => Number((await p.locator(".hall-status time").innerText()).slice(3));
  const [x, y] = await Promise.all([read(a), read(b)]);
  expect(Math.abs(x - y)).toBeLessThanOrEqual(1);
  await inPanel(b, "Chọn nghề", () => expect(b.getByRole("radio").first()).toBeDisabled());
  await button(a, "Dừng đếm ngược").click();
  for (const p of [a, b]) await expect(p.locator(".hall-status .count")).toHaveText("2/15");
  await button(a, "Bắt đầu trận").click(); // Bình is still ready
  await expect(b.locator(".hall-status")).toContainText("Bắt đầu sau");
  await button(a, "Rời phòng").click();
  await expect(b.getByRole("log")).toContainText("Bình là chủ phòng mới");
  await expect(plate(b, "Bình")).toHaveAttribute("data-host", "true");
  await expect(b.locator(".go-area p")).toHaveText("Cần thêm 1 người để bắt đầu.");
  expect((await snap(b)).online).toBe(false);
});

test("both enter the match in the same moment, and nobody is told a side before", async ({ browser }, info) => {
  const r = await room(browser, "", BASE), a = r.a.page, b = r.b.page;
  await both(r);
  for (const p of [r.a, r.b]) await role(p.page);
  // Every message of the server, with its time.
  const heard: { who: string; at: number; text: string }[] = [];
  for (const [who, p] of [["a", a], ["b", b]] as const) {
    const cdp = await p.context().newCDPSession(p);
    await cdp.send("Network.enable");
    cdp.on("Network.webSocketFrameReceived", (e) => heard.push({ who, at: Date.now(), text: e.response.payloadData }));
  }
  await p2(b); await button(a, "Bắt đầu trận").click();
  await expect(a.locator(".match-loading")).toBeVisible({ timeout: 9000 });
  await a.screenshot({ path: info.outputPath("loading.png") });
  await expect(a.locator(".match-loading")).not.toContainText(/gián điệp|phe|nghề/i);
  await Promise.all([playing(a), playing(b)]);
  const at = (who: string, phase: string) => heard.find((h) => h.who === who && h.text.includes(`"phase":"${phase}"`) && h.text.includes("room:state"))!.at;
  expect(Math.abs(at("a", "playing") - at("b", "playing"))).toBeLessThan(150);
  // "role" comes with the first state of the match and never earlier.
  const told = heard.map((h, i) => ({ ...h, i })).filter((h) => /"role":|"spies":\[/.test(h.text));
  expect(told.length).toBeGreaterThan(0);
  expect(told.filter((h) => h.i < heard.findIndex((o) => o.who === h.who && o.text.includes('"phase":"playing"'))).map((h) => h.text.slice(0, 300))).toEqual([]);
  await a.screenshot({ path: info.outputPath("match.png") });
  expect([...r.a.problems, ...r.b.problems]).toEqual([]);
});
const p2 = (b: Page) => button(b, "Sẵn sàng").click();

test("someone who loses the connection or reloads comes back to the hall; whoever comes during a match waits there", async ({ browser }) => {
  const r = await room(browser, "", BASE), a = r.a.page, b = r.b.page;
  await both(r);
  for (const p of [r.a, r.b]) await role(p.page);
  await go(b, -206, -9);
  const before = (await snap(b)).pos;
  await b.reload();
  await expect.poll(async () => (await snap(b)).hall?.modelled, { timeout: 30_000 }).toBe(true);
  await expect.poll(async () => { const p = (await snap(b)).pos; return Math.hypot(p.x - before.x, p.z - before.z); }).toBeLessThan(0.2);
  await expect(a.getByRole("log")).toContainText("Bình đã kết nối lại");
  await go(b, -203, -9); // the counter of inputs began again
  await expect.poll(async () => (await snap(a)).remotes.length).toBe(1);
  await button(b, "Sẵn sàng").click();
  await button(a, "Bắt đầu trận").click();
  await playing(a);
  const late = await open(browser, "Chi", `${BASE}/?room=${r.code}`);
  await button(late.page, "Vào phòng").click();
  await expect(late.page.locator(".go-area p")).toHaveText("Phòng đang có trận. Bạn sẽ tham gia trận tiếp theo.");
  await expect.poll(async () => (await snap(late.page)).hall !== null && (await snap(late.page)).remotes.length === 0).toBe(true);
  expect(late.problems).toEqual([]);
});
