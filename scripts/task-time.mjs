/**
 * How long the main tasks take when nobody disturbs, only questions compared with the mix of all forms.
 * Usage: node scripts/task-time.mjs [matches per row]. Ways are the real ones on the map at walking speed. The time to answer is an
 * assumption (ANSWER), so read the difference between the columns, not the minutes themselves.
 */
import { matchConfig as cfg, movementConfig, officeMap as map, professionIds } from "../packages/shared/src/index.ts";
import { Match } from "../packages/server/src/match/Match.ts";
import { NavGrid } from "../packages/server/src/match/NavGrid.ts";

const ANSWER = 25, count = Number(process.argv[2] ?? 30), nav = NavGrid.for(map);
const seconds = (a, b) => { let d = 0, at = a; for (const p of nav.path(a, b)) { d += Math.hypot(p.x - at.x, p.z - at.z); at = p; } return d / movementConfig.walkSpeed; };
const middle = (zone) => { const z = map.zones.find((x) => x.id === zone); return { x: (z.minX + z.maxX) / 2, y: 0, z: (z.minZ + z.maxZ) / 2 }; };

function play(players, spies, form, seed) {
  const m = new Match({ map, seed, spies, test: { form }, out: { task() {} }, participants: Array.from({ length: players }, (_, slot) => ({ slot, name: `P${slot}`, profession: professionIds[slot % 8] })) });
  const crew = [...m.fighters.values()].filter((f) => !f.spy).map((f) => ({ pos: f.state.pos, at: 0 }));
  const lying = [...m.loot.values()];
  for (const t of m.tasks.tasks.filter((x) => x.kind === "main")) {
    const who = crew.sort((a, b) => a.at - b.at)[0], home = map.stations[t.station].pos;
    const walk = (to) => { who.at += seconds(who.pos, to); who.pos = to; };
    for (const s of t.plan) {
      if (s.do === "check") { walk(map.stations[s.station].pos); who.at += cfg.inspectTime; }
      else if (s.do === "part") for (const part of s.parts) {
        const l = lying.filter((x) => x.loot === part).sort((a, b) => seconds(who.pos, a.pos) - seconds(who.pos, b.pos))[0];
        if (seed % 2) walk(middle(l.decoy)); // every second time the wrong room comes first
        walk(l.pos);
        lying.splice(lying.indexOf(l), 1);
        walk(home);
      } else { walk(home); who.at += ANSWER; }
    }
  }
  return Math.max(...crew.map((c) => c.at));
}
const middleOf = (list) => list.sort((a, b) => a - b)[list.length >> 1];
for (const [players, spies] of [[5, 1], [10, 2], [15, 3]]) {
  const row = { players, spies };
  for (const [name, form] of [["questions", "quiz"], ["mix", null]]) row[name] = Math.round(middleOf(Array.from({ length: count }, (_, i) => play(players, spies, form, i + 1))));
  console.log(JSON.stringify(row));
}
