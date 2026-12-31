---
name: game-performance
description: Performance budgets, profiling and memory-leak hunting for our Babylon.js client and Node.js game server. Use when frame rate drops, frames stutter, memory grows, loading is slow, the server tick runs late, bandwidth is high, before merging heavy content or effects, or when setting quality presets and browser compatibility targets.
---

# Game performance

## Purpose

Keep the game smooth on ordinary laptops by measuring against fixed budgets, and find the real
bottleneck before changing code.

## When to use

- Any report of lag, stutter, heat, crashes after long play, or slow loading.
- Before merging a level, boss, effect or a new per-tick system.

Babylon.js techniques (thin instances, freezing, LOD) are in `babylonjs-performance`. SQL is in
`supabase-postgres-best-practices`.

## Technical rules

**First ask which lag it is.** Low FPS (client), rubber-banding (network or tick), and late reactions
(latency) feel alike to players and have different causes.

**Office computers matter** (GDD section 15). Test on integrated graphics. The Low preset must hold 30 fps at
1080p output there with 15 players and the boss; use resolution scaling to get there. The table below is for the
Medium preset.

**Budgets** (starting targets; confirm on real hardware and record changes here):

| Client, mid-range laptop at 1080p | Target |
|---|---|
| Frame time | p95 under 16.7 ms; no frame over 50 ms in a fight |
| Draw calls | under 200 |
| Visible triangles | under 1 million |
| GPU texture memory | under 512 MB |
| JS heap after 10 matches | within 10% of the heap after match 2 |
| First playable load | under 15 MB transferred |

| Server | Target |
|---|---|
| Tick time (30 Hz = 33.3 ms) | p99 under 16 ms |
| Event loop delay | p99 under 20 ms |
| Download per player | under 30 KB/s |

**Measure production builds.** Development builds, the Inspector and open DevTools distort results. Test
with a fixed scene, camera path and player count.

**Change one thing at a time**, and keep before and after numbers.

**Hot paths** (frame and tick) contain no allocation in loops, no JSON cloning, no synchronous file or
crypto work, and no per-entity logging.

**Quality presets** change resolution scale, shadow size, post-processing and particle counts. They never
change gameplay visibility: telegraphs stay visible on Low.

## Workflow

### Client frame time

1. Read `engine.getFps()` plus `SceneInstrumentation` frame time, render time and draw calls.
2. Halve the resolution with `engine.setHardwareScalingLevel(2)`. Much faster means GPU fill rate:
   reduce post-processing, overdraw and shadow size. No change means CPU or draw calls.
3. CPU: record in the browser's Performance panel. Look for long scripts, React commits and garbage
   collection sawtooth.
4. Fix the largest item only, then measure again.

### Memory leaks

1. Play one full match and return to the menu. Force garbage collection and take heap snapshot A.
2. Repeat three times, then take snapshot B and compare.
3. Also log `scene.meshes`, `materials`, `textures`, `geometries`, `skeletons`, `animationGroups` and
   `particleSystems` lengths. They must return to the menu baseline. GPU memory is not in the JS heap.
4. Usual causes: observers never removed, Socket.IO listeners added again on reconnect, timers, asset
   containers not disposed, caches without limits, audio nodes, closures in React effects.

### Server

1. Record tick duration as a histogram and `perf_hooks.monitorEventLoopDelay()`.
2. Load test with bot clients (`socket.io-client`) that move and attack, at 1x and 2x expected players.
3. Profile with `node --cpu-prof`. Take heap snapshots after rooms close; closed rooms must not remain.
4. Split bandwidth by event name to find what to shrink.

### Browser compatibility

Test the current Chrome, Edge, Firefox and Safari. Check WebGL2 availability, texture compression
formats, pointer lock, audio unlock and context loss. Show a clear message when WebGL2 is missing.
Playwright's WebKit is close to Safari but not the same: check real Safari before release.

## Common mistakes

- Optimising from a guess, or from FPS alone when it is capped by the display.
- Judging speed in headless Playwright, which may use software rendering.
- Using `freezeActiveMeshes()` with a moving camera without the right options.
- Creating particle systems, materials or sounds on each hit instead of pooling.
- Fixing a leak by reloading the page between matches.
- Raising the tick rate to hide a prediction bug.

## Validation checklist

- [ ] Before and after numbers were taken on the same build type, scene and machine.
- [ ] Worst case tested: full room, final boss phase, all effects.
- [ ] All client budgets hold on the reference laptop, or the exception is recorded.
- [ ] Scene object counts return to baseline after leaving a match.
- [ ] A 30-minute bot run shows flat server memory and tick p99 within budget.
- [ ] Low preset still shows every telegraph.
