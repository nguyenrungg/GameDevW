// Pictures of the rooms from the e2e build. Usage: node scripts/screenshots.mjs <folder> [quality] [--integrated] [--only=lab|corridor|lobby|office|meeting|server|storage|hall|canteen|generator|security|containment|people|boss|awaken|cctv]
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { preview } from "vite";

const out = process.argv[2] ?? "test-results/lab", quality = process.argv[3] ?? "high";
await mkdir(out, { recursive: true });
/** Name, feet, yaw (0 looks to +Z), pitch, power, gates of the cell open. */
const SHOTS = [
  ["1-entrance", 12, 0, -4.6, 2.55, -0.03, true], ["2-tank", 14.2, 0, -7, 2.25, 0.05, true], ["3-stairs", 12.2, 0, -13.2, 2.2, 0.02, true],
  ["4-deck", 25, 2.4, -15.4, -0.95, -0.22, true], ["5-bench", 23.4, 0, -5.2, -2.5, -0.1, true], ["6-breaker", 26.2, 0, -10.2, 1.5, 0, true], ["7-under", 20, 0, -16.5, -0.9, 0, true],
  ["8-corridor", 11.4, 0, 0.8, 2.95, 0, true], ["9-dark", 12, 0, -4.6, 2.55, -0.03, false], ["10-dark-deck", 25, 2.4, -15.4, -0.95, -0.22, false],
  ["corridor-1-west", -3, 0, 0.5, -1.6, 0, true], ["corridor-2-east", 10, 0, 0.9, 1.5, 0, true], ["corridor-3-seal", -25.4, 0, 0.3, -1.6, -0.02, true], ["corridor-4-wing", 25.5, 0, 0.2, 1.55, 0, true],
  ["corridor-5-lobby", -19.5, 0, 1.2, 3.2, 0, true], ["corridor-6-cabinet", -5.2, 0, 0.5, 0.6, -0.15, true], ["corridor-7-dark", -12, 0, -0.5, -1.6, 0, false],
  ["lobby-1-ring", -20, 0, -5.8, 3.14, 0.06, true], ["lobby-2-spawn", -24, 0, -18.5, 0.5, 0, true], ["lobby-3-desk", -22.6, 0, -10.6, 0.7, -0.12, true], ["lobby-4-power", -27, 0, -13.5, -1.3, 0, true],
  ["lobby-5-east", -15.5, 0, -14.6, 1.35, 0, true], ["lobby-6-dark", -20, 0, -5.8, 3.14, 0.06, false], ["lobby-7-office", -20, 0, 6.5, 3.0, 0, true],
  ["office-1-desks", -24, 0, 5, 0.6, -0.04, true], ["office-2-hole", -20.3, 0, 10.2, 1.2, 0.12, true], ["office-3-back", -8.2, 0, 19.4, -2.2, -0.03, true], ["office-4-dark", -24, 0, 5, 0.6, -0.04, false],
  ["meeting-1-table", 1.2, 0, 5.4, 0, -0.03, true], ["meeting-2-board", 1.5, 0, 8.6, -1.65, 0, true], ["meeting-3-back", 5.8, 0, 19.6, -2.6, -0.05, true], ["meeting-4-dark", 1.2, 0, 5.4, 0, -0.03, false],
  ["server-1-aisle", 16.75, 0, 5.6, 0, 0.02, true], ["server-2-hole", 12.8, 0, 12.5, 1.57, 0.12, true], ["server-3-east", 28, 0, 19.8, -2.3, 0, true], ["server-4-dark", 12.8, 0, 12.5, 1.57, 0.12, false], ["server-5-name", 20.25, 0, 14.4, 0, 0.1, true],
  ["storage-1-gate", 0.2, 0, -5.4, 3.2, 0, true], ["storage-2-crane", 6.4, 0, -20, -0.75, 0.08, true], ["storage-3-shelves", -1.4, 0, -13, 1.2, 0.02, true], ["storage-4-dark", 0.2, 0, -5.4, 3.2, 0, false],
  ["hall-1-gate", 32, 0, 0.4, 1.57, 0, true], ["hall-2-back", 46.5, 0, 0.3, -1.57, 0, true], ["hall-3-dark", 38, 0, 0.4, 1.57, 0, false],
  ["canteen-1-door", 34, 0, 4.4, 0.35, -0.03, true], ["canteen-2-counter", 44, 0, 16.8, -0.7, -0.05, true], ["canteen-3-vending", 43.4, 0, 9.6, 1.9, 0, true], ["canteen-4-dark", 34, 0, 4.4, 0.35, -0.03, false], ["canteen-5-server", 28.4, 0, 12.5, 1.57, 0, true],
  ["generator-1-door", 39.4, 0, -4.6, -2.8, -0.03, true], ["generator-2-panel", 33.2, 0, -13.2, -1.9, 0, true], ["generator-3-tank", 40.6, 0, -13.6, 2.4, 0.03, true], ["generator-4-dark", 39.4, 0, -4.6, -2.8, -0.03, false], ["generator-5-gate", 43.4, 0, -6, 1.57, 0, true],
  ["security-1-window", 53, 0, 13, 3.14, -0.03, true], ["security-2-room", 49.6, 0, 18.6, 1.95, -0.08, true], ["security-3-screens", 54.6, 0, 17.8, -0.1, 0.05, true], ["security-4-dark", 53, 0, 13, 3.14, -0.03, false],
  ["containment-1-shut", 45.6, 0, 0, 1.57, 0, true], ["containment-2-open", 45.6, 0, 0, 1.57, 0, true, true], ["containment-3-room", 49.4, 0, 7.6, 2.5, 0, true, true], ["containment-4-back", 60, 0, -7.6, -0.7, 0.03, true, true], ["containment-5-dark", 49.4, 0, 7.6, 2.5, 0, false, true],
];
/** Figures for the pictures of characters: a row of poses, the professions from behind, weapons, and the boss in its attacks. */
const JOBS = ["programmer", "network", "security", "technician", "analyst", "operator", "researcher", "support"];
const at = (x, z, more) => ({ pos: { x, y: 0, z }, speed: 0, heading: 3.14, crouched: false, grounded: true, ...more });
const boss = (x, z, action, speed = 0, stage = 1, heading = 3.14) => ({ hp: 1000, shield: 0, stage, at: [x * 100, 0, z * 100, heading * 100, speed * 100, action] });
const LOOT = ["knife", "sword", "axe", "gun", "medkit", "reviveKit", "frag", "stun", "smoke"].map((loot, i) => ({ id: i, loot, pos: { x: -24.6 + i * 1.1, y: 0, z: -14.6 } }));
/** Places beside the viewer, who stands in the middle. */
const row = (n, list, z = -18.4) => list.map((p, i) => { const k = i - (n - 1) / 2; return at(-20.3 - k * 0.92 - Math.sign(k) * 0.35, z, p); });
const CAST = [
  // Name, viewer, power, cast, milliseconds to wait before the picture.
  ["people-1-poses", [-20.3, -18.6, 0, 0.0], true, { people: row(6, [{ slot: 1, speed: 4, heading: 2.2 }, { slot: 2, speed: 6.5, heading: 2.2 }, { slot: 3, crouched: true, heading: 2.6 }, { slot: 4, crouched: true, speed: 1.8, heading: 4 }, { slot: 5, grounded: false, heading: 3.8 }, { slot: 6, heading: 3.6 }]).concat(at(-21.5, -15.4, { slot: 7, downed: true, heading: 1.6 })) }, 900],
  ["people-2-jobs", [-20.3, -18.6, 0, 0.0], true, { people: row(8, JOBS.map((job, i) => ({ slot: i, job, heading: 0.35 }))) }, 900],
  ["people-3-jobs-front", [-20.3, -18.6, 0, 0.0], true, { people: row(8, JOBS.map((job, i) => ({ slot: i + 7, job, heading: 3.5 }))) }, 900],
  ["people-4-weapons", [-20.3, -18.6, 0, 0.0], true, { people: row(8, [1, 1, 2, 2, 3, 3, 4, 4].map((weapon, i) => ({ slot: i, weapon, attacking: i % 2 === 1, heading: i < 4 ? 2.3 : 3.9 }))) }, 1000],
  ["people-5-loot", [-23.6, -19.0, 0.3, -0.25], true, { loot: LOOT.map((l, i) => ({ ...l, pos: { x: -23.4 + (i % 5) * 0.95 + (i > 4 ? 0.45 : 0), y: 0, z: i > 4 ? -16.9 : -18.2 } })) }, 700],
  ["people-8-parts", [-23.6, -19.0, 0.3, -0.25], true, { loot: ["ram", "disk", "fan", "cable", "cell", "board"].map((loot, i) => ({ id: 50 + i, loot, pos: { x: [-25.1, -24.7, -24.2, -22.3, -21.7, -21.1][i], y: 0, z: [-18.3, -17.5, -16.7][i % 3] } })) }, 700],
  ["people-6-dark", [-20.3, -18.6, 0, 0.0], false, { people: row(8, JOBS.map((job, i) => ({ slot: i, job, weapon: i % 5, heading: 2.8 }))), loot: LOOT }, 2500],
  ["people-7-states", [-20.3, -18.6, 0, 0.0], true, { people: [
    at(-17.6, -14.9, { slot: 1, downed: true, heading: 4.2 }), at(-18.5, -15.5, { slot: 2, busy: "revive", heading: 0.9 }), at(-19.4, -16.4, { slot: 3, busy: "work", heading: 3.5 }),
    at(-21.3, -16.4, { slot: 4, speed: 5.4, heading: 3.6 }), at(-22.3, -15.6, { slot: 5, crouched: true, heading: 2.8 }), at(-23.3, -14.8, { slot: 6, dead: true, heading: 2.6 })] }, 1500],
  ["boss-1-idle", [-21.2, -18.9, 0.05, 0.05], true, { boss: boss(-20, -15.4, "idle", 0, 1, 3.4) }, 900],
  ["boss-2-chase", [-21.2, -18.9, 0.05, 0.05], true, { boss: boss(-20, -15.4, "chase", 4.3, 2, 3.7) }, 1100],
  ["boss-3-slam", [-21.2, -18.9, 0.05, 0.05], true, { boss: boss(-20, -14.8, "slam", 0, 1, 3.6) }, 620],
  ["boss-4-pulse", [-21.2, -18.9, 0.05, 0.05], true, { boss: boss(-20, -14.4, "pulse", 0, 3, 3.4) }, 1350],
  ["boss-5-dark", [-13, 0.9, -1.6, 0.02], false, { boss: boss(-17, 0, "roar", 0, 3, 1.4) }, 900],
  ["awaken-1-front", [-20.3, -18.6, 0, 0.0], true, { people: row(8, JOBS.map((job, i) => ({ slot: i, job, power: job, awakened: true, heading: 3.5 + (i - 3.5) * 0.06 }))) }, 2200],
  ["awaken-2-back", [-20.3, -18.6, 0, 0.0], true, { people: row(8, JOBS.map((job, i) => ({ slot: i + 7, job, power: job, awakened: true, heading: 0.35 }))) }, 2200],
  ["awaken-3-change", [-20.3, -18.6, 0, 0.0], true, { people: [at(-18.9, -15.4, { slot: 1, power: "researcher", awakened: true, changing: true }), at(-21.7, -15.4, { slot: 2, power: "programmer", awakened: true, changing: true })] }, 620],
  ["awaken-4-skills", [-20.3, -19.2, 0, 0.05], true, { people: [at(-17.8, -14.6, { slot: 1, power: "support", awakened: true, casting: true, heading: 4.6 }), at(-21.6, -15.2, { slot: 2, power: "security", awakened: true, shielded: true }), at(-23.4, -13.4, { slot: 3, power: "researcher", awakened: true }), at(-19.5, -15.8, { slot: 4, power: "technician", awakened: true })],
    boss: { ...boss(-20.6, -11.6, "idle", 0, 1, 3.2), shield: 60 }, fields: [{ id: 1, x: -25.4, y: 0, z: -11.4, leftMs: 9000 }], drones: [[4, -1990, 230, -1540]] }, 1600],
  ["awaken-5-dark", [-20.3, -18.6, 0, 0.0], false, { people: row(4, ["analyst", "operator", "network", "support"].map((job, i) => ({ slot: i, power: job, awakened: true, heading: 3.3 }))) }, 2600],
  ["boss-6-charge", [-12.4, 0.9, -1.6, 0.02], true, { boss: boss(-17, 0, "charge", 0, 2, 1.5) }, 520],
];
/** What each security camera sees, with a few people for scale. */
const CCTV = [["lobby", [[-18, -15], [-24, -10], [-28.8, -17]]], ["corridor", [[-22, 1], [-14, -1], [-2, 0]]], ["office", [[-23, 6], [-18, 10.5], [-12, 14.5]]], ["meeting", [[5, 8], [-2, 9.5], [0, 15.5]]],
  ["server", [[27, 18], [23.7, 13], [16.7, 12.5]]], ["storage", [[-1, -8], [2, -12], [-3, -14]]], ["workshop", [[13, -7], [15, -12], [24, -11]]], ["deck", [[21, -19, 2.4], [24, -17, 2.4], [27, -15.5, 2.4]]],
  ["hall", [[36, 1], [41, -1], [45, 0]]], ["canteen", [[44, 6], [39, 9], [33.5, 12]]], ["generator", [[42, -6], [40, -13], [34, -14]]], ["security", [[57, 18], [52, 14], [57, 12]]], ["containment", [[57, 4], [50, -3], [59, -4]]]];
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7);
const server = await preview({ root: "packages/client", build: { outDir: "dist-e2e" }, preview: { port: 4179, strictPort: true } });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "msedge", headless: true, args: process.argv.includes("--integrated") ? ["--force_low_power_gpu"] : [] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.log(m.type(), m.text().slice(0, 400)); });
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  await page.addInitScript((q) => localStorage.setItem("its.settings", JSON.stringify({ quality: q })), quality);
  const start = Date.now();
  await page.goto("http://localhost:4179/");
  await page.waitForFunction(() => { const s = window.__game?.snapshot(); return s?.ready && s.lab; }, null, { timeout: 60_000 });
  console.log(`models shown after ${Date.now() - start} ms`);
  await page.getByRole("button", { name: "Chơi ngay" }).click();
  await page.getByRole("button", { name: "Tập di chuyển một mình" }).click();
  let lit = true;
  for (const [name, x, y, z, yaw, pitch, power, gates = false] of SHOTS) {
    if (only && !(only === "lab" ? /^\d/ : new RegExp(`^${only}`)).test(name)) continue;
    await page.evaluate((s) => window.__game.stage(s), { x, y, z, yaw, pitch, power, gates });
    await page.waitForTimeout(lit === power && !gates ? 700 : 2400); // the emergency light comes up slowly
    lit = power;
    await page.screenshot({ path: `${out}/${name}.png` });
  }
  for (const [name, [x, z, yaw, pitch], power, cast, wait] of CAST) {
    if (only && !name.startsWith(only)) continue;
    // The lens is set first, so that short poses are caught at the right moment.
    await page.evaluate((s) => window.__game.stage(s), { x, y: 0, z, yaw, pitch, power, cast: {} });
    await page.waitForTimeout(lit === power ? 500 : 2400);
    lit = power;
    await page.evaluate((s) => window.__game.stage(s), { x, y: 0, z, yaw, pitch, power, cast });
    await page.waitForTimeout(wait);
    await page.screenshot({ path: `${out}/${name}.png` });
  }
  for (const [camera, [name, people]] of CCTV.entries()) {
    if (only && only !== "cctv") continue;
    await page.evaluate((s) => window.__game.stage(s), { x: -28.8, y: 0, z: -17, yaw: -1.57, pitch: 0, power: true, camera, cast: { people: people.map(([x, z, y = 0], i) => ({ slot: i + 1, look: ["snow", "kitty", "ruby"][i], pos: { x, y, z }, speed: i === 1 ? 4 : 0, heading: i * 2, crouched: false, grounded: true })) } });
    await page.waitForTimeout(lit ? 900 : 2400);
    lit = true;
    await page.screenshot({ path: `${out}/cctv-${camera + 1}-${name}.png` });
  }
  console.log(JSON.stringify((await page.evaluate(() => window.__game.snapshot())).stats));
} finally {
  await browser.close();
  await server.close();
}
