import { expect, test } from "@playwright/test";
import { answer, begin, button, choose, go, room, snap } from "./helpers.ts";

test("a part is found by its rooms, carried to the machine, put in and followed by a repair by hand", async ({ browser }, info) => {
  test.setTimeout(90_000);
  // One main task: the lobby cabinet needs a RAM stick, and one lies in the corridor behind the lobby door.
  const r = await room(browser, "", "http://127.0.0.1:4181");
  const a = r.a.page, b = r.b.page;
  await choose(a, "Programmer");
  await choose(b, "Network"); // both fixed, or the seed would give another place
  await begin(r);

  await a.keyboard.down("Tab");
  await expect(a.locator(".info .todo").first()).toContainText("Cần Thanh RAM. Tìm ở: ");
  await expect(a.locator(".info .todo").first()).toContainText("Hành lang");
  await a.screenshot({ path: info.outputPath("list.png") });
  await a.keyboard.up("Tab");

  // Nothing opens without the part.
  await go(a, -28.8, -12.7, 0.4);
  await expect.poll(async () => (await snap(a)).prompt).toContain("Tủ điện sảnh cần Thanh RAM. Tìm ở:");
  await a.screenshot({ path: info.outputPath("needed.png") });

  await go(a, -21.5, -5.5);
  await go(a, -22, -1, 0.6);
  await expect.poll(async () => (await snap(a)).prompt).toContain("Thanh RAM");
  await a.screenshot({ path: info.outputPath("found.png") });
  await a.keyboard.press("KeyE");
  await expect(a.getByText("Đang mang: Thanh RAM")).toBeVisible();
  expect((await snap(b)).me!.part).toBeNull();

  await go(a, -21.5, -5.5);
  await go(a, -28.8, -12.7, 0.4);
  await expect.poll(async () => (await snap(a)).prompt).toContain("E: lắp Thanh RAM vào Tủ điện sảnh");
  await a.screenshot({ path: info.outputPath("carried.png") });
  await a.keyboard.press("KeyE");
  await expect(a.getByText("Bước 2/2")).toBeVisible();
  await expect(a.getByText("Đang mang")).toHaveCount(0);
  await expect(b.getByText("Thay linh kiện: Thanh RAM: xong bước 1/2")).toBeVisible();
  await a.screenshot({ path: info.outputPath("repair.png") });

  await answer(a);
  for (const page of [a, b]) await expect(page.getByRole("heading", { name: "Phe thường thắng" })).toBeVisible();
  expect([...r.a.problems, ...r.b.problems]).toEqual([]);
});

test("wires, breakers and dials work with the mouse, and the task is done after all three", async ({ browser }, info) => {
  test.setTimeout(90_000);
  const r = await room(browser, "", "http://127.0.0.1:4182");
  const a = r.a.page;
  await choose(a, "Programmer");
  await choose(r.b.page, "Network");
  await begin(r);
  await go(a, -28.8, -12.7, 0.4);
  await expect.poll(async () => (await snap(a)).prompt).toContain("Sửa máy bằng tay");
  await a.keyboard.press("KeyE");
  const seen = new Set<string>();
  for (let step = 1; step <= 3; step++) {
    await expect(a.getByText(`Bước ${step}/3`)).toBeVisible();
    for (const kind of ["wires", "breakers", "dial"]) if (await a.locator(`.${kind}`).count()) seen.add(kind);
    // Everything fits, so nobody has to scroll to answer.
    await expect(button(a, "Trả lời")).toBeInViewport({ ratio: 1 });
    if (await a.locator(".wires").count()) {
      // A wire ends at the middle of the port it is put in.
      await a.getByRole("button", { name: /^Dây/ }).first().click();
      await a.getByRole("button", { name: /^Cổng 3/ }).click();
      const line = (await a.locator(".wires line").boundingBox())!, wire = (await a.getByRole("button", { name: /^Dây/ }).first().boundingBox())!, port = (await a.getByRole("button", { name: /^Cổng 3/ }).boundingBox())!;
      expect(Math.abs(line.y - (wire.y + wire.height / 2))).toBeLessThan(4);
      expect(Math.abs(line.y + line.height - (port.y + port.height / 2))).toBeLessThan(4);
    }
    await answer(a, info.outputPath(`step-${step}.png`));
  }
  expect([...seen].sort()).toEqual(["breakers", "dial", "wires"]);
  await expect(r.b.page.getByText("Xong nhiệm vụ chính: Sửa máy bằng tay")).toBeVisible();
  expect([...r.a.problems, ...r.b.problems]).toEqual([]);
});

test("two players bring one part each, then the machine is put together by dragging and started", async ({ browser }, info) => {
  test.setTimeout(100_000);
  const r = await room(browser, "", "http://127.0.0.1:4183");
  const a = r.a.page, b = r.b.page;
  await choose(a, "Programmer");
  await choose(b, "Network");
  await begin(r);
  const fetch = async (page: typeof a, way: [number, number][], part: string) => {
    for (const [x, z] of way) await go(page, x, z, 0.6);
    await expect.poll(async () => (await snap(page)).prompt).toContain(part);
    await page.keyboard.press("KeyE");
    await expect(page.getByText(`Đang mang: ${part}`)).toBeVisible();
    for (const [x, z] of way.slice(0, -1).reverse()) await go(page, x, z, 0.6);
    await go(page, -28.8, -12.7, 0.4);
    await expect.poll(async () => (await snap(page)).prompt).toContain(`E: đặt ${part} vào Tủ điện sảnh`);
    await page.keyboard.press("KeyE");
  };
  await fetch(a, [[-21, -5.5], [-21, -1], [-23.5, 1]], "Quạt tản nhiệt");
  await expect(b.getByText("Lắp ráp máy: đã có Quạt tản nhiệt, 1/2 món")).toBeVisible();
  await b.keyboard.down("Tab");
  await expect(b.locator(".info .todo").first()).toContainText("Đã có: Quạt tản nhiệt");
  await b.screenshot({ path: info.outputPath("list.png") });
  await b.keyboard.up("Tab");
  await go(a, -27.6, -13.6, 0.4); // out of the way
  await fetch(b, [[-19, -5.5], [-19, -1], [-17.5, -1]], "Ổ cứng");
  await expect(b.getByText("Bước 2/2")).toBeVisible();
  await expect(button(b, "Bật thử")).toBeInViewport({ ratio: 1 });
  await button(b, "Bật thử").click();
  await expect(b.getByText("Còn linh kiện chưa lắp.")).toBeVisible();
  await answer(b, info.outputPath("board.png"));
  for (const page of [a, b]) await expect(page.getByRole("heading", { name: "Phe thường thắng" })).toBeVisible();
  expect([...r.a.problems, ...r.b.problems]).toEqual([]);
});
