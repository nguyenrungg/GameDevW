---
name: playwright-game-testing
description: Test the Babylon.js game in a real browser with Playwright - boot, drive with keyboard and mouse, read game state through a test hook, screenshot the WebGL canvas, compare visuals, and run two or more players in one test. Use when verifying gameplay or visual changes, reproducing a visual or multiplayer bug, checking browser compatibility, or when canvas screenshots are black or tests are flaky.
license: MIT
---

# Playwright game testing

> Adapted from `playwright-game-testing` in https://github.com/shipshitgames/skills (MIT, see LICENSE.txt).
> Rewritten for Babylon.js and Socket.IO. For ordinary pages and forms use `e2e-testing-patterns`.

The DOM says almost nothing about a canvas game. Use two channels together: **state** tells which system is
wrong, **pixels** tell what the player sees.

## Test hook

Expose this only when the build flag `VITE_E2E` is set, never in production:

```ts
if (import.meta.env.VITE_E2E === "1") {
  window.__game = {
    snapshot: () => client.debugSnapshot(), // plain JSON: status, tick, players, boss {hp, phase}
    ready: () => client.isReady,            // assets loaded, scene.isReady(), first snapshot applied
  };
}
```

The hook is read-only. Set up scenarios (boss at 10% health, fixed seed) with a test-only server option, not
by changing client state, or the test would skip the real rules.

## Single player

```ts
test("moving forward changes the server position", async ({ page }) => {
  await page.goto("/play?scenario=empty-arena");
  await page.getByRole("button", { name: "Play" }).click(); // unlocks audio
  await page.waitForFunction(() => window.__game?.ready());
  const me = () => page.evaluate(() => window.__game!.snapshot().self.position);
  const before = await me();
  await page.keyboard.down("KeyW");
  await expect.poll(async () => {
    const now = await me();
    return Math.hypot(now.x - before.x, now.z - before.z);
  }).toBeGreaterThan(2);
  await page.keyboard.up("KeyW");
});
```

## Several players

```ts
const a = await (await browser.newContext()).newPage();
const b = await (await browser.newContext()).newPage(); // separate context = separate login
// join both to one room, act in A, then expect.poll on B's snapshot
```

Cover at least: both see the same boss phase, B leaves and returns to the same character, a third player in
another room sees nothing. Use `context.setOffline(true)` to test reconnection; confirm that the socket really
dropped, because existing WebSockets may survive it. Otherwise disconnect from the test server.

## Screenshots

- Black canvas: WebGL may clear the buffer after compositing. First wait for `ready()` and use
  `page.screenshot()`. If you must read the canvas itself, create the engine with
  `preserveDrawingBuffer: true` in the E2E build only, since it costs performance.
- For comparisons use a fixed viewport, device scale factor 1, a fixed seed and camera, and frozen time. Mask
  live regions and set `maxDiffPixelRatio`.
- Baselines depend on GPU and operating system. Create them where CI runs.

## Rules

- Wait on state with `expect.poll` or `waitForFunction`, never on a fixed delay.
- Fail the test on uncaught page errors and unexpected console errors.
- Headless mode may render in software. Never draw performance conclusions from it.
- Run smoke tests in Chromium, Firefox and WebKit; run the full set in Chromium.
- Pointer lock can be unavailable in headless runs. Provide a drag-to-look fallback, which touch users need too.
- Keep a trace on first retry, and open it before changing a flaky test.

## Checklist

- [ ] Each test has a state assertion; visual changes also have a screenshot that someone looked at.
- [ ] Tests pass 10 times in a row (`--repeat-each=10`).
- [ ] The production bundle does not contain `__game`.
