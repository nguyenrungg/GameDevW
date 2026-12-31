import { expect, test } from "@playwright/test";
import { inPanel, playing, role, answer, begin, button, choose, face, go, open, room, snap } from "./helpers.ts";

// Contexts made by hand stay open until the worker ends. Left alone, every finished game would keep rendering and slow the next tests.
test.afterEach(async ({ browser }) => { await Promise.all(browser.contexts().map((c) => c.close())); });

test("two players meet in a room and see each other move", async ({ browser }, info) => {
  const r = await room(browser);
  await r.a.page.screenshot({ path: info.outputPath("lobby.png") });
  await begin(r);
  const from = (await snap(r.b.page)).remotes[0]!.pos.z;
  await r.a.page.keyboard.down("KeyW");
  await expect.poll(async () => (await snap(r.b.page)).remotes[0]!.pos.z - from).toBeGreaterThan(3);
  await r.b.page.keyboard.down("KeyW"); // B walks up from behind, so A stays in view
  await r.a.page.keyboard.up("KeyW");
  await r.b.page.waitForTimeout(600);
  await r.b.page.keyboard.up("KeyW");
  await r.b.page.screenshot({ path: info.outputPath("match.png") });
  // Once both stand still, both screens agree within rounding.
  await expect.poll(async () => {
    const a = await snap(r.a.page), b = await snap(r.b.page);
    return Math.hypot(a.pos.x - b.remotes[0]!.pos.x, a.pos.z - b.remotes[0]!.pos.z);
  }).toBeLessThan(0.02);
  expect([...r.a.problems, ...r.b.problems]).toEqual([]);
});

test("both players see the character the other one chose", async ({ browser }, info) => {
  const r = await room(browser, "", "", ["ruby", "comet"]);
  await begin(r);
  for (const [{ page }, own, other] of [[r.a, "ruby", "comet"], [r.b, "comet", "ruby"]] as const) {
    await expect.poll(async () => { const s = await snap(page); return [s.look, s.remotes[0]!.look]; }, { timeout: 40_000 }).toEqual([own, other]);
  }
  await r.b.page.keyboard.down("KeyW"); // Bình walks ahead, An sees him from behind
  await r.b.page.waitForTimeout(900);
  await r.b.page.keyboard.up("KeyW");
  await r.a.page.waitForTimeout(500);
  for (const [who, { page }] of [["a", r.a], ["b", r.b]] as const) await page.screenshot({ path: info.outputPath(`looks-${who}.png`) });
  // Coming back to the same match keeps both.
  await r.b.page.reload();
  await expect.poll(async () => { const s = await snap(r.b.page); return [s.look, s.remotes[0]?.look]; }, { timeout: 40_000 }).toEqual(["comet", "ruby"]);
  expect([...r.a.problems, ...r.b.problems]).toEqual([]);
});

test("a character carries the mark of the claimed profession, never of the real one", async ({ browser }) => {
  const r = await room(browser);
  await choose(r.b.page, "Researcher");
  await inPanel(r.b.page, "Chọn nghề", () => r.b.page.getByLabel("Nghề khai với mọi người").selectOption("network"));
  await inPanel(r.a.page, "Người chơi", () => expect(r.a.page.getByText("Khai là Network Engineer")).toBeVisible());
  await begin(r);
  await expect.poll(async () => (await snap(r.a.page)).characters, { timeout: 30_000 }).toBe(true);
  expect((await snap(r.a.page)).remotes[0]!.mark).toBe("network");
  expect((await snap(r.b.page)).remotes[0]!.mark).toBeNull(); // An claims nothing
  expect([...r.a.problems, ...r.b.problems]).toEqual([]);
});

// It measures time, so it runs by itself (see `test:e2e`): with four games on one graphics card, frames above 0.1 s set players back.
test("at 150 ms delay own movement is immediate and corrections stay small", { tag: "@alone" }, async ({ browser }) => {
  const r = await room(browser, "&lag=150");
  await begin(r);
  const page = r.a.page;
  // Rooms still load during the first seconds and may hold a frame up; this is about the network.
  for (const p of [r.a.page, r.b.page]) await expect.poll(async () => (await snap(p)).ready, { timeout: 30_000 }).toBe(true);
  // The delay is really there: the measured round trip shows it.
  await expect.poll(async () => Number(/mạng (\d+) ms/.exec(await page.locator(".stats").innerText())?.[1])).toBeGreaterThanOrEqual(150);
  // Timed inside the page, from the key event to the first moved state.
  const measured = page.evaluate(() => new Promise<number>((done) => {
    window.addEventListener("keydown", () => {
      const t = performance.now(), start = window.__game!.snapshot().pos.z;
      const f = () => (window.__game!.snapshot().pos.z > start + 0.02 ? done(performance.now() - t) : requestAnimationFrame(f));
      f();
    }, { once: true });
  }));
  await page.waitForTimeout(100);
  await page.keyboard.down("KeyW");
  const reaction = await measured;
  // The other player sees it later, because of the same delay.
  expect((await snap(r.b.page)).remotes[0]!.speed).toBe(0);
  expect(reaction).toBeLessThan(120); // less than one round trip
  await page.keyboard.down("ShiftLeft");
  await page.waitForTimeout(2000);
  await page.keyboard.press("Space");
  await page.waitForTimeout(1000);
  await page.keyboard.up("ShiftLeft");
  await page.keyboard.up("KeyW");
  const s = await snap(page);
  console.log(`150 ms: reaction ${reaction.toFixed(0)} ms, largest correction ${(s.maxError * 100).toFixed(1)} cm`);
  expect(s.maxError).toBeLessThan(0.5);
  await expect.poll(async () => (await snap(page)).lastError).toBeLessThan(0.001);
});

test("reloading returns to the same match and place; leaving removes the character", async ({ browser }) => {
  const r = await room(browser);
  await begin(r);
  const page = r.a.page;
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(1200);
  await page.keyboard.up("KeyW");
  await page.waitForTimeout(300);
  const before = await snap(page);
  await page.reload();
  await button(page, "Vào chơi").click();
  await expect.poll(async () => (await snap(page)).remotes.length).toBe(1);
  await expect.poll(async () => Math.abs((await snap(page)).pos.z - before.pos.z)).toBeLessThan(0.3);
  await page.keyboard.down("KeyW"); // input is accepted again although the counter restarted
  await expect.poll(async () => (await snap(page)).pos.z - before.pos.z).toBeGreaterThan(1);
  await page.keyboard.up("KeyW");
  await expect.poll(async () => (await snap(page)).lastError).toBeLessThan(0.001);
  await page.evaluate(() => (document.pointerLockElement ? document.exitPointerLock() : window.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape" }))));
  await button(page, "Rời phòng").click();
  await expect(button(page, "Chơi ngay")).toBeVisible(); // the main menu
  await expect.poll(async () => (await snap(r.b.page)).remotes.length).toBe(0);
  expect([...r.a.problems, ...r.b.problems]).toEqual([]);
});

test("the host can remove a player, and wrong codes are explained", async ({ browser }) => {
  const r = await room(browser);
  await inPanel(r.a.page, "Người chơi", () => r.a.page.getByRole("button", { name: "Mời Bình ra khỏi phòng" }).click());
  await expect(r.b.page.getByText("Chủ phòng đã mời bạn ra khỏi phòng.")).toBeVisible();
  await r.b.page.getByLabel("Mã phòng").fill("AAAAAA");
  await button(r.b.page, "Vào phòng").click();
  await expect(r.b.page.getByText("Không tìm thấy phòng với mã này.")).toBeVisible();
});

test("finishing the main tasks before the boss is free wins, with no clock; everyone returns to the lobby and late players wait", async ({ browser }, info) => {
  test.setTimeout(90_000);
  // This server has a single main task, at the lobby cabinet. Hints show the answer.
  const base = "http://127.0.0.1:4175";
  const r = await room(browser, "", base);
  await choose(r.a.page, "Programmer");
  await choose(r.b.page, "Network"); // both fixed, or the seed would give other tasks
  await expect(r.a.page.getByLabel("Thời gian trận")).toHaveCount(0);
  await begin(r);
  const late = await open(browser, "Chi", `${base}/?room=${r.code}`);
  await button(late.page, "Vào phòng").click();
  await expect(late.page.getByText("Bạn sẽ tham gia trận tiếp theo.")).toBeVisible();
  await expect(r.a.page.locator(".goal")).toContainText("Xong mọi nhiệm vụ chính trước khi Boss thoát là thắng");
  await expect(r.a.page.locator(".timer")).toContainText("Đã chơi"); // counts up: there is no time limit
  await r.a.page.screenshot({ path: info.outputPath("no-clock.png") });
  await go(r.a.page, -28.8, -12.7, 0.4);
  await r.a.page.keyboard.press("KeyE");
  for (let step = 1; step <= 2; step++) {
    await expect(r.a.page.getByText(`Bước ${step}/2`)).toBeVisible();
    await answer(r.a.page);
  }
  for (const { page } of [r.a, r.b]) await expect(page.getByRole("heading", { name: "Phe thường thắng" })).toBeVisible();
  await expect(r.b.page.getByText("Đội đã xong mọi nhiệm vụ chính khi Boss còn bị nhốt.")).toBeVisible();
  await r.b.page.screenshot({ path: info.outputPath("tasks-won.png") });
  await expect(button(r.a.page, "Bắt đầu trận")).toBeVisible({ timeout: 20_000 });
  await expect(r.a.page.locator(".hall-status .count")).toHaveText("3/15");
  await expect(r.a.page.locator(".hall-menu .role-mark")).toHaveText("!"); // a new match, so new roles and no choice yet
  await expect(button(r.a.page, "Bắt đầu trận")).toBeDisabled();
  expect([...r.a.problems, ...r.b.problems, ...late.problems]).toEqual([]);
});

test("two players share a task, pick up a weapon, one goes down and is revived", async ({ browser }, info) => {
  test.setTimeout(120_000);
  // This server uses a fixed seed: a two-step side task at the lobby cabinet and an axe next to it. Hints show the answer.
  const r = await room(browser, "", "http://127.0.0.1:4176");
  const a = r.a.page, b = r.b.page;
  await choose(a, "Programmer");
  await inPanel(a, "Chọn nghề", () => a.getByLabel("Nghề khai với mọi người").selectOption("analyst"));
  await choose(b, "Network"); // both fixed, or the seed would give other items
  await inPanel(b, "Người chơi", async () => {
    await expect(b.getByText("Khai là Analyst")).toBeVisible();
    await expect(b.getByText("Khai là Programmer")).toHaveCount(0);
  });
  await a.screenshot({ path: info.outputPath("lobby.png") });
  await begin(r);
  // A role without an effect on what is checked here; left alone, the server could make the helper a medic.
  await expect(a.locator(".duty")).toContainText("Bền bỉ");

  // B edits first, A reads along and takes over.
  await Promise.all([go(a, -28.8, -12.7, 0.4), go(b, -28.6, -11.6, 0.4)]);
  for (const page of [a, b]) await expect.poll(async () => { const s = await snap(page); return `${s.prompt} at ${s.pos.x.toFixed(1)},${s.pos.z.toFixed(1)}`; }).toContain("(Tủ điện sảnh)");
  await b.keyboard.press("KeyE");
  await expect(b.locator("form .primary")).toBeVisible();
  await a.keyboard.press("KeyE");
  await expect(a.getByText("Bình đang làm. Bạn đang xem.")).toBeVisible();
  await button(b, "Đóng (Esc)").click();
  await button(a, "Nhận làm").click();
  await a.screenshot({ path: info.outputPath("task.png") });
  const lootBefore = (await snap(a)).match!.loot.length;
  for (let step = 1; step <= 2; step++) {
    await expect(a.getByText(`Bước ${step}/2`)).toBeVisible();
    await answer(a);
  }
  await expect(a.getByRole("main")).toBeHidden(); // back in the game without another click
  await expect.poll(async () => (await snap(a)).match!.loot.length).toBe(lootBefore + 2);
  await expect(b.getByText("Xong nhiệm vụ phụ")).toBeVisible();

  // The axe, then a fight.
  await go(a, -28, -9, 0.6);
  await expect.poll(async () => (await snap(a)).prompt).toContain("Rìu");
  await a.keyboard.press("KeyE");
  await expect.poll(async () => (await snap(a)).me!.weapon).toBe("axe");
  await a.keyboard.down("Tab");
  await expect(a.getByRole("img", { name: "Bản đồ" })).toBeVisible();
  await a.screenshot({ path: info.outputPath("info.png") });
  await a.keyboard.up("Tab");
  const p = (await snap(b)).pos;
  await go(a, p.x, p.z, 1.3);
  await face(a, p.x, p.z);
  await a.keyboard.down("KeyF");
  await expect.poll(async () => (await snap(b)).me!.status, { timeout: 15_000 }).toBe("downed");
  await a.keyboard.up("KeyF");
  await expect(b.getByText("Bạn đã gục")).toBeVisible();
  await b.keyboard.press("KeyE");
  await expect(a.getByRole("log").getByText("Có người gọi cứu gần đây")).toBeVisible(); // near by, and without a name
  await a.screenshot({ path: info.outputPath("downed.png") });
  await expect.poll(async () => (await snap(a)).prompt).toContain("cứu Bình");
  await a.keyboard.down("KeyE");
  await expect.poll(async () => (await snap(b)).me!.status, { timeout: 8000 }).toBe("alive");
  await a.keyboard.up("KeyE");
  expect((await snap(b)).me!.hp).toBe(30);
  const heard = { a: (await snap(a)).audio.played, b: (await snap(b)).audio.played };
  for (const clip of ["pickup", "swing", "wound", "downed", "help", "revived", "task-done"]) expect(heard.a[clip], `A ${clip}`).toBeGreaterThan(0);
  for (const clip of ["swing", "hurt", "downed", "help", "revived"]) expect(heard.b[clip], `B ${clip}`).toBeGreaterThan(0);

  // Down again and nobody helps: B becomes a ghost who watches A and is gone for A.
  await a.keyboard.down("KeyF");
  await expect.poll(async () => (await snap(b)).me!.status, { timeout: 15_000 }).toBe("downed");
  await a.keyboard.up("KeyF");
  await expect(b.getByText("Bạn là Ghost")).toBeVisible({ timeout: 50_000 });
  // The list of players and the messages of A say nothing about it.
  await a.keyboard.press("KeyP");
  await expect(a.locator(".people li")).toHaveCount(2);
  await expect(a.locator(".people")).not.toContainText(/gục|chết|loại|ghost/i);
  await a.keyboard.press("KeyP");
  await expect(a.getByRole("log")).not.toContainText(/Bình (đã|bị)|loại|chết/);
  await expect(b.getByText("Đang theo dõi An")).toBeVisible();
  await expect.poll(async () => (await snap(a)).remotes.length).toBe(0);
  await b.waitForTimeout(500);
  await b.screenshot({ path: info.outputPath("ghost.png") });
  expect((await snap(a)).lastError).toBeLessThan(0.001);
  expect([...r.a.problems, ...r.b.problems]).toEqual([]);
});

test("the boss waits in its cell, is released on time, warns, strikes and wins when nobody is left standing", async ({ browser }, info) => {
  test.setTimeout(100_000);
  const { page, problems } = await open(browser, "An", "http://127.0.0.1:4177/");
  await button(page, "Tạo phòng mới").click();
  await role(page);
  await button(page, "Bắt đầu trận").click();
  await playing(page);
  await page.keyboard.down("ShiftLeft");
  for (const [x, z] of [[-25, -5], [-19.5, -4.6], [-19.5, -0.8], [29, -0.6], [42, 0]] as const) await go(page, x, z);
  await page.keyboard.up("ShiftLeft");
  await face(page, 55.2, 0);
  expect((await snap(page)).gatesOpen).toBe(false);
  expect((await snap(page)).bossSeen).toBe(false); // it can be watched through the bars, but the server says nothing about it yet
  await page.screenshot({ path: info.outputPath("cell.png") });
  await expect(page.getByRole("log").getByText("Phòng giam đã mở. Boss thoát ra!")).toBeVisible({ timeout: 42_000 });
  expect((await snap(page)).gatesOpen).toBe(true);
  await expect(page.getByRole("meter", { name: "Máu Boss" })).toBeVisible();
  // Running back and forth is loud, so the boss comes to look.
  let shown = false;
  await page.keyboard.down("ShiftLeft");
  for (let i = 0; (await snap(page)).me!.hp === 100; i++) {
    expect(i, "the boss never came").toBeLessThan(40);
    const key = i % 2 ? "KeyS" : "KeyW";
    await page.keyboard.down(key);
    await page.waitForTimeout(500);
    await page.keyboard.up(key);
    if (!shown && (await snap(page)).bossSeen) { shown = true; await page.screenshot({ path: info.outputPath("boss.png") }); }
  }
  await page.keyboard.up("ShiftLeft");
  expect(shown).toBe(true);
  await expect(page.getByRole("heading", { name: "Phe Boss thắng" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Không còn ai đứng vững.")).toBeVisible();
  await page.screenshot({ path: info.outputPath("results.png") });
  const { played } = (await snap(page)).audio;
  for (const clip of ["release", "boss-step", "boss-slam-warn", "boss-slam", "hurt", "downed", "lose"]) expect(played[clip], clip).toBeGreaterThan(0);
  expect(played["win"]).toBeUndefined();
  expect(problems).toEqual([]);
});

test("a spy cuts the power and breaks a device; the others meet, talk and vote the spy out", async ({ browser }, info) => {
  test.setTimeout(120_000);
  const r = await room(browser, "", "http://127.0.0.1:4178");
  await begin(r);
  await expect.poll(async () => (await snap(r.a.page)).match !== null && (await snap(r.b.page)).match !== null).toBe(true);
  const aIsSpy = (await snap(r.a.page)).match!.role === "spy";
  const spy = aIsSpy ? r.a.page : r.b.page, crew = aIsSpy ? r.b.page : r.a.page, spyName = aIsSpy ? "An" : "Bình";
  expect((await snap(crew)).match).toMatchObject({ role: "crew", spies: [], sabotage: null });
  await expect(crew.locator(".hud").getByText("Gián điệp")).toHaveCount(0);
  await crew.keyboard.press("KeyR"); // does nothing
  await expect(crew.getByRole("heading", { name: "Phá hoại" })).toHaveCount(0);

  // A broken cabinet in the lobby, repaired by the crew member.
  await go(spy, -28.7, -12.4, 0.4);
  await spy.keyboard.press("KeyR");
  await expect(spy.getByRole("heading", { name: "Phá hoại" })).toBeVisible();
  await spy.screenshot({ path: info.outputPath("spy.png") });
  await button(spy, "Làm hỏng thiết bị bên cạnh").click();
  await expect(crew.getByText("Thiết bị hỏng: Tủ điện sảnh")).toBeVisible({ timeout: 8000 });
  await go(crew, -28.7, -11.6, 0.4);
  await expect.poll(async () => (await snap(crew)).prompt).toContain("Giữ E để sửa");
  await crew.keyboard.down("KeyE");
  await expect(crew.getByText("Đã sửa: Tủ điện sảnh")).toBeVisible({ timeout: 8000 });
  await crew.keyboard.up("KeyE");

  await spy.keyboard.press("KeyR");
  await button(spy, "Ngắt cầu dao tổng").click();
  await expect(crew.getByText("Mất điện: toàn bộ")).toBeVisible();
  await crew.waitForTimeout(800);
  const heard = (await snap(crew)).audio;
  for (const clip of ["broken", "repaired", "power-off"]) expect(heard.played[clip], clip).toBeGreaterThan(0);
  expect(heard.sounding.map((s) => s.name)).toContain("amb-dark");
  await crew.screenshot({ path: info.outputPath("dark.png") });

  // Through the corridor the crew member loses sight of the spy, and the server stops telling where they are.
  await crew.keyboard.down("ShiftLeft");
  for (const [x, z] of [[-25, -5], [-19.5, -4.6], [-19.5, -0.8], [1, -0.6], [1, 4.6], [-3.6, 5.4], [-3.6, 14.3]] as const) await go(crew, x, z, 0.5);
  await crew.keyboard.up("ShiftLeft");
  await go(crew, 0, 14.3, 0.4);
  await expect.poll(async () => (await snap(crew)).remotes.length).toBe(0);
  await expect.poll(async () => (await snap(crew)).prompt).toContain("gọi họp");
  await expect.poll(async () => { await crew.keyboard.press("KeyE"); return (await snap(crew)).match!.meeting !== null; }, { timeout: 30_000, intervals: [1000] }).toBe(true);
  await expect(spy.getByRole("heading", { name: "Họp khẩn" })).toBeVisible();
  await crew.getByRole("textbox", { name: "Tin nhắn" }).fill("Ai ở sảnh? <b>x</b>");
  await button(crew, "Gửi").click();
  await expect(spy.getByText("Ai ở sảnh? <b>x</b>").last()).toBeVisible(); // shown as text
  await crew.getByRole("radio", { name: spyName }).check();
  await button(crew, "Bỏ phiếu").click();
  await expect(crew.getByRole("radio", { name: spyName })).toBeDisabled();
  await expect(spy.getByText(/bỏ phiếu.*\d/i)).toHaveCount(0); // how many have voted would tell how many can
  await spy.screenshot({ path: info.outputPath("meeting.png") });
  await spy.getByRole("radio", { name: spyName }).check();
  await button(spy, "Bỏ phiếu").click();
  await expect(crew.getByRole("log").getByText(new RegExp(`${spyName} bị loại`))).toBeVisible();
  await expect(crew.getByText(/đúng là Gián điệp/)).toHaveCount(0); // the side stays secret
  await expect(spy.getByText("Bạn là Ghost")).toBeVisible();
  const before = (await snap(crew)).pos;
  await crew.keyboard.down("KeyD"); // free to move again
  await expect.poll(async () => Math.hypot((await snap(crew)).pos.x - before.x, (await snap(crew)).pos.z - before.z)).toBeGreaterThan(0.5);
  await crew.keyboard.up("KeyD");
  expect([...r.a.problems, ...r.b.problems]).toEqual([]);
});

test("a player watches the cameras; a spy covers one and cuts the power", async ({ browser }, info) => {
  test.setTimeout(100_000);
  const r = await room(browser, "", "http://127.0.0.1:4178");
  await begin(r);
  await expect.poll(async () => (await snap(r.a.page)).match !== null && (await snap(r.b.page)).match !== null).toBe(true);
  const aIsSpy = (await snap(r.a.page)).match!.role === "spy";
  const spy = aIsSpy ? r.a.page : r.b.page, crew = aIsSpy ? r.b.page : r.a.page;
  await Promise.all([go(crew, -27.6, -17, 0.4), go(spy, -22, -12, 0.5)]);
  await face(crew, -29.8, -17);
  await crew.waitForTimeout(400);
  await crew.screenshot({ path: info.outputPath("monitor.png") });
  await go(crew, -28.8, -17, 0.4);
  await expect.poll(async () => (await snap(crew)).prompt).toBe("E: xem camera giám sát");
  const before = await snap(crew);

  await crew.keyboard.press("KeyE");
  await expect(crew.getByText("TRỰC TIẾP")).toBeVisible();
  await expect(crew.getByText("CAM 1/13")).toBeVisible();
  const seen = await snap(crew);
  expect(Math.hypot(seen.camera[0]! + 10.7, seen.camera[2]! + 21.4)).toBeLessThan(0.01);
  await expect.poll(async () => (await snap(crew)).remotes.length).toBe(1);
  await crew.waitForTimeout(400);
  await crew.screenshot({ path: info.outputPath("camera.png") });
  await crew.keyboard.down("KeyW"); // the character stays where it is
  await crew.mouse.move(700, 300);
  await crew.waitForTimeout(500);
  await crew.keyboard.up("KeyW");
  expect(Math.hypot((await snap(crew)).pos.x - before.pos.x, (await snap(crew)).pos.z - before.pos.z)).toBeLessThan(0.05);

  // Nobody is in the server room, so nothing about the spy arrives.
  for (let i = 2; i <= 5; i++) { await crew.keyboard.press("KeyD"); await expect(crew.getByText(`CAM ${i}/13`)).toBeVisible(); }
  await expect.poll(async () => (await snap(crew)).remotes.length).toBe(0);
  for (let i = 4; i >= 1; i--) { await crew.keyboard.press("KeyA"); await expect(crew.getByText(`CAM ${i}/13`)).toBeVisible(); }
  await expect.poll(async () => (await snap(crew)).remotes.length).toBe(1);

  await spy.keyboard.press("KeyR");
  await spy.screenshot({ path: info.outputPath("spy-panel.png") });
  await button(spy, "Che camera khu này").click();
  await expect(crew.getByText("Mất tín hiệu")).toBeVisible();
  await expect.poll(async () => (await snap(crew)).remotes.length).toBe(0);
  await crew.screenshot({ path: info.outputPath("lost.png") });
  await crew.keyboard.press("KeyE");
  await expect(crew.locator(".cctv")).toHaveCount(0);
  const after = await snap(crew);
  expect([after.yaw, after.pitch]).toEqual([before.yaw, before.pitch]);
  await crew.keyboard.press("KeyE"); // the last camera again
  await expect(crew.getByText("CAM 1/13")).toBeVisible();
  await spy.keyboard.press("KeyR");
  await button(spy, "Ngắt cầu dao tổng").click();
  await expect(crew.locator(".cctv")).toHaveCount(0);
  await expect.poll(async () => (await snap(crew)).prompt).toContain("không có điện");
  await crew.keyboard.down("KeyS"); // free to walk again
  await expect.poll(async () => Math.hypot((await snap(crew)).pos.x - before.pos.x, (await snap(crew)).pos.z - before.pos.z)).toBeGreaterThan(0.5);
  await crew.keyboard.up("KeyS");
  await crew.keyboard.down("Tab");
  await crew.screenshot({ path: info.outputPath("map.png") });
  await crew.keyboard.up("Tab");
  expect([...r.a.problems, ...r.b.problems]).toEqual([]);
});
