// Builds every generated asset from its scripts. Usage: npm run assets [-- --draft | --no-bake] [--room=<name>[,<name>…]] [--characters]
// A full build takes about forty minutes, nearly all of it for baking light on the processor.
import { spawnSync } from "node:child_process";
import { existsSync, globSync } from "node:fs";
import { resolve } from "node:path";
import { LOOKS } from "./looks.mjs";

const blender = [process.env.BLENDER, ...globSync("C:/Program Files/Blender Foundation/Blender 5.*/blender.exe"), "/usr/bin/blender", "/Applications/Blender.app/Contents/MacOS/Blender"].find((p) => p && existsSync(p));
if (!blender) throw new Error("Blender 5 was not found. Set BLENDER to the path of its program.");
const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 1e9 });
  const text = `${r.stdout}${r.stderr}`;
  console.log(text.split("\n").filter((l) => /^(TRIANGLES|UV|BAKE|EXPORT|TEXTURES|ATLASES|validator|draw|  \w)|Error|error/.test(l)).join("\n"));
  // Blender reports success even when a script fails.
  if (r.status !== 0 || /Traceback/.test(text)) { console.error(text.slice(-3000)); process.exit(1); }
};
const script = (name, ...args) => run(blender, ["-b", "--factory-startup", "--python", `scripts/blender/${name}.py`, "--", ...args]);
const light = process.argv.includes("--draft") ? ["--size", "1024", "--samples", "16"] : process.argv.includes("--no-bake") ? ["--no-bake"] : ["--size", "2048", "--samples", "64"];
script("textures");
run(process.execPath, ["scripts/asset-pipeline/atlases.mjs"]);
const figures = ["props", "player", "boss", "chibi"];
const only = process.argv.find((a) => a.startsWith("--room="))?.slice(7);
const all = ["lab", "corridor", "lobby", "office", "meeting", "server", "storage", "hall", "canteen", "generator", "security", "containment", "menu", "hub"];
const rooms = process.argv.includes("--characters") ? [] : only ? only.split(",") : all;
/** Smaller rooms need fewer pixels for the same detail; each map of 2048 takes 21 MB of graphics memory. */
const SMALLER = { hall: 0.5, security: 0.5, canteen: 0.75, generator: 0.75, containment: 0.75 };
for (const r of rooms) script(r, ...light.map((a, i) => (light[i - 1] === "--size" ? String(a * (SMALLER[r] ?? 1)) : a))); // one after the other: each bake uses the whole processor
script("materials");
const how = process.argv.includes("--no-bake") ? ["--no-bake"] : process.argv.includes("--draft") ? ["--draft"] : [];
if (!only) {
  for (const f of figures) script(f, ...how);
  for (const l of LOOKS) script("roster", "--who", l, "--pictures", resolve("assets/export/roster", l), ...how);
}
run(process.execPath, ["scripts/asset-pipeline/optimize.mjs", "materials", ...rooms, ...(only ? [] : [...figures, ...LOOKS.map((l) => `chibi-${l}`)])]);
