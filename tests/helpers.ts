/// <reference path="../packages/client/src/vite-env.d.ts" />
import { expect, type Browser, type Page } from "@playwright/test";

export const snap = (page: Page) => page.evaluate(() => window.__game!.snapshot());
export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** Turns until the view faces the point. */
export async function face(page: Page, x: number, z: number) {
  // Synthetic movement: with pointer lock on, moving the real cursor back to the centre would turn the view too.
  const locked = await page.evaluate(() => document.pointerLockElement !== null);
  if (!locked) { await page.mouse.move(640, 360); await page.mouse.down(); }
  await expect.poll(() => page.evaluate(([tx, tz]) => {
    const s = window.__game!.snapshot();
    const want = Math.atan2(tx! - s.pos.x, tz! - s.pos.z);
    const d = Math.atan2(Math.sin(s.yaw - want), Math.cos(s.yaw - want));
    document.dispatchEvent(new MouseEvent("mousemove", { movementX: Math.round(d / 0.0022) }));
    return Math.abs(d);
  }, [x, z])).toBeLessThan(0.02);
  if (!locked) await page.mouse.up();
}

/** Walks in a straight line to within `near` metres. After a hiccup the server may set the player back: then it walks on. */
export async function go(page: Page, x: number, z: number, near = 0.7) {
  for (let i = 0; i < 6; i++) {
    await walk(page, x, z, near);
    // Until it stands still: on a busy machine the correction can come late.
    let p = (await snap(page)).pos;
    for (let same = 0; same < 2;) {
      await page.waitForTimeout(120);
      const q = (await snap(page)).pos;
      same = Math.hypot(q.x - p.x, q.z - p.z) < 0.01 ? same + 1 : 0;
      p = q;
    }
    if (Math.hypot(p.x - x, p.z - z) < near + 0.6) return;
  }
  throw new Error(`never stayed at ${x},${z}`);
}

async function walk(page: Page, x: number, z: number, near: number) {
  await face(page, x, z);
  await page.keyboard.down("KeyW");
  const from = (await snap(page)).pos;
  await page.evaluate(() => { (window as { nearest?: number }).nearest = Infinity; });
  await page.waitForFunction(([tx, tz, r, fx, fz]) => {
    const p = window.__game!.snapshot().pos, w = window as { nearest?: number }, d = Math.hypot(p.x - tx!, p.z - tz!);
    w.nearest = Math.min(w.nearest!, d);
    // Also stop after running past it, which happens when a frame takes long.
    const passed = (tx! - p.x) * (tx! - fx!) + (tz! - p.z) * (tz! - fz!) < 0;
    // And when it only gets further away: a start right beside the point can face anywhere. `go` then tries again.
    if (d >= r! && !passed && d < w.nearest + 1) return false;
    // Stop in this very frame: the real key release arrives late on a busy machine, up to a metre further on.
    window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW" }));
    return true;
  }, [x, z, near, from.x, from.z], { timeout: 12_000, polling: "raf" }).catch(async () => { throw new Error(`stuck on the way to ${x},${z}: ${JSON.stringify((({ pos, yaw }) => ({ pos, yaw }))(await snap(page)))}, locked ${await page.evaluate(() => document.pointerLockElement !== null)}, from ${from.x},${from.z}`); });
  await page.keyboard.up("KeyW");
}

export async function open(browser: Browser, name: string, url = "/", look?: string) {
  const page = await (await browser.newContext()).newPage(); // its own context is its own player
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") problems.push(m.text()); });
  // These tests are about rules and the network, and up to five games share one graphics card here.
  await page.addInitScript(() => localStorage.setItem("its.settings", JSON.stringify({ quality: "low" })));
  if (look) await page.addInitScript((id) => localStorage.setItem("its.character", id), look);
  await page.goto(url);
  if (!url.includes("room=")) await button(page, "Chơi ngay").click(); // an invitation opens the multiplayer page by itself
  await page.getByLabel("Tên của bạn").fill(name);
  return { page, problems };
}

export async function room(browser: Browser, query = "", base = "", looks: string[] = []) {
  const a = await open(browser, "An", `${base}/?x=1${query}`, looks[0]);
  await button(a.page, "Tạo phòng mới").click();
  const code = (await a.page.locator(".code strong").textContent())!;
  const b = await open(browser, "Bình", `${base}/?room=${code}${query}`, looks[1]);
  await button(b.page, "Vào phòng").click();
  await expect(a.page.locator(".hall-status .count")).toHaveText("2/15");
  return { a, b, code };
}

/** Plays one of the games of `MiniGame.tsx` with the mouse. */
async function play(page: Page, right: string) {
  const parts = right.split(","), at = (css: string, i: number) => page.locator(css).nth(i);
  switch (await page.locator("[class^=mini-]").first().evaluate((e) => e.classList[0])) {
    case "mini-lines": await at(".mini-lines button", Number(right)).click(); break;
    case "mini-net": for (const l of parts) await at(".mini-net .cost", Number(l)).click(); break;
    case "mini-pipes": for (const [i, n] of parts.entries()) for (let k = 0; k < Number(n); k++) await at(".mini-pipes .tiles button", i).click(); break;
    // Closed for as long as the lights show the sequence.
    case "mini-memory": await expect(page.getByText(/^Tới lượt bạn/)).toBeVisible({ timeout: 8000 }); for (const p of parts) await at(".pads button", Number(p)).click(); break;
    case "mini-wave": case "mini-aim": for (const [i, v] of parts.entries()) await at(".dial input", i).fill(v); break;
    case "mini-code": for (const d of right) await page.locator(".mini-code").getByRole("button", { name: d, exact: true }).click(); break;
    case "mini-jigsaw": {
      // Swaps by dragging until every place holds its tile.
      const now = parts.map((_, i) => i);
      for (const [i, want] of parts.map(Number).entries()) {
        const from = now.indexOf(want);
        if (from === i) continue;
        const a = (await at(".mini-jigsaw button", from).boundingBox())!, b = (await at(".mini-jigsaw button", i).boundingBox())!;
        await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 }); await page.mouse.up();
        [now[from], now[i]] = [now[i]!, want];
      }
      break;
    }
    case "mini-bins":
      for (const [i, bin] of parts.entries()) {
        const chip = page.locator(`.waiting [data-item="${i}"]`), head = page.locator(".mini-bins section").nth(Number(bin));
        if (i % 2) { await chip.click(); await head.locator(".head").click(); continue; }
        const a = (await chip.boundingBox())!, b = (await head.boundingBox())!;
        await page.mouse.move(a.x + 12, a.y + 12); await page.mouse.down();
        await page.mouse.move(b.x + b.width / 2, b.y + 60, { steps: 4 }); await page.mouse.up();
      }
      break;
    default: for (const i of parts) await page.locator(".mini-frames .now, .mini-bars, .mini-waves, .mini-meters").first().getByRole("button").nth(Number(i)).click(); // pick some
  }
}

/** Answers the open question with the answer its hint shows (SHOW_ANSWERS=1). */
export async function answer(page: Page, picture?: string) {
  const right = /answer=(\S+)/.exec(await page.locator(".hintline").innerText())![1]!;
  if (await page.locator("input[type=radio]").count()) await page.locator("input[type=radio]").nth(Number(right)).check();
  else if (await page.getByLabel("Câu trả lời").count()) await page.getByLabel("Câu trả lời").fill(right);
  else if (await page.locator(".assemble").count()) {
    // The first by dragging, the others with two clicks.
    for (const [i, move] of right.split(",").entries()) {
      const [part, slot] = move.split("-").map(Number), from = page.locator(".tray button").nth(part!), to = page.locator(".pcb button").nth(slot!);
      if (i) { await from.click(); await to.click(); continue; }
      const a = (await from.boundingBox())!, b = (await to.boundingBox())!;
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
      const ghost = (await page.locator(".dragged").boundingBox())!;
      expect(Math.hypot(ghost.x + ghost.width / 2 - b.x - b.width / 2, ghost.y + ghost.height / 2 - b.y - b.height / 2)).toBeLessThan(5); // it follows the cursor
      if (picture) await page.screenshot({ path: picture.replace(".png", "-drag.png") });
      await page.mouse.up();
      await expect(to).toHaveClass("full");
    }
  } else if (await page.locator("[class^=mini-]").count()) {
    await play(page, right);
  } else if (await page.locator(".wires").count()) {
    const wires = page.getByRole("group", { name: "Dây" }).getByRole("button"), ports = page.getByRole("group", { name: "Cổng" }).getByRole("button");
    for (const [i, port] of right.split(",").map(Number).entries()) { await wires.nth(i).click(); await ports.nth(port).click(); }
  } else if (await page.locator(".breakers").count()) {
    for (const i of right.split(",").map(Number)) await page.locator(".breakers button").nth(i).click();
  } else if (await page.locator(".dial").count()) {
    for (const [i, v] of right.split(",").entries()) await page.locator(".dial input").nth(i).fill(v);
  } else {
    // Bubble each item up to its place with the arrow buttons.
    const items = await page.locator(".order li span").allInnerTexts();
    for (const [at, index] of right.split(",").map(Number).entries()) {
      for (;;) {
        const now = (await page.locator(".order li span").allInnerTexts()).indexOf(items[index]!);
        if (now <= at) break;
        await page.locator(".order li").nth(now).getByRole("button").first().click();
      }
    }
  }
  if (picture) await page.screenshot({ path: picture });
  await page.getByRole("button", { name: /^(Trả lời|Bật thử|Kiểm tra mạng|Đóng điện|Gửi thử|Mở van|Khóa tín hiệu|Mở khóa|Chụp|Xác nhận)$/ }).click();
}

/** Waits until the match runs on this page, then captures the mouse with a click as a player would. */
export async function playing(page: Page) {
  await expect.poll(async () => { const s = await snap(page); return s.online && !s.waiting && s.match !== null; }, { timeout: 30_000 }).toBe(true);
  await expect(page.locator(".match-loading")).toHaveCount(0);
  if (await page.evaluate(() => document.pointerLockElement === null)) await page.mouse.click(640, 300);
}

/** Opens a panel of the hall, uses it and closes it. */
export async function inPanel(page: Page, name: "Chọn nghề" | "Role" | "Cấu hình phòng" | "Người chơi" | "Cài đặt", use: () => Promise<unknown>) {
  await button(page, name).click();
  await use();
  await button(page, "Đóng").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

/** Confirms a functional role in the hall: the one with this name, or the first of the three. */
export async function role(page: Page, name = "") {
  await button(page, "Role").click();
  const card = page.getByRole("dialog", { name: "Chọn Role" }).getByRole("radio", { name: new RegExp(name) }).first();
  await card.check();
  await button(page, "Xác nhận Role").click();
  await expect(page.locator(".duty-card.mine input")).toBeChecked();
  await button(page, "Quay lại sảnh").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

export async function begin({ a, b }: Awaited<ReturnType<typeof room>>) {
  for (const { page } of [a, b]) if (await page.locator(".hall-menu .role-mark.done").count() === 0) await role(page);
  await expect(button(a.page, "Bắt đầu trận")).toBeDisabled();
  await button(b.page, "Sẵn sàng").click();
  await button(a.page, "Bắt đầu trận").click();
  for (const { page } of [a, b]) {
    await playing(page);
    await expect.poll(async () => (await snap(page)).remotes.length).toBe(1);
  }
}

/** Chooses the real profession in the hall. The card is marked once the server has agreed. */
export async function choose(page: Page, job: string) {
  await inPanel(page, "Chọn nghề", async () => {
    const card = page.getByRole("radio", { name: new RegExp(`^${job}`) });
    await card.click();
    await expect(card).toBeChecked();
  });
}
