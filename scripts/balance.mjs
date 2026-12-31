/**
 * Plays many matches with simple bots on the real server rules, from the escape of the boss to the end.
 * Usage: node scripts/balance.mjs [matches per row]. The bots are plain, so read the numbers as a comparison, not as a forecast.
 */
import { Worker, isMainThread, parentPort } from "node:worker_threads";
import { Button, Rng, matchConfig as cfg, officeMap as map, professionIds, sweepSphere, weaponIds, weapons } from "../packages/shared/src/index.ts";
import { dealDuties } from "../packages/server/src/match/Duties.ts";
import { Match } from "../packages/server/src/match/Match.ts";
import { NavGrid } from "../packages/server/src/match/NavGrid.ts";

/** Matches have no time limit. A fight that takes this many seconds is reported as undecided. */
const LIMIT = 900, nav = NavGrid.for(map);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function play({ players, share, spies = null }, seed, armed = 0.8) {
  const dealt = new Rng(seed ^ 0xd071e5), m = new Match({ map, seed, spies, out: { task() {} }, participants: Array.from({ length: players }, (_, slot) => ({ slot, name: `P${slot}`, profession: professionIds[(slot * 3 + seed) % 8], duty: dealt.pick(dealDuties(dealt)) })) });
  const rng = new Rng(seed ^ 77), all = [...m.fighters.values()];
  Object.defineProperty(m.tasks, "mainDone", { get: () => Math.round(share * m.tasks.mainTotal) });
  m.tasks.share = () => (process.env.EDGES === "0" ? 0 : share); // what the finished work is worth; EDGES=0 for the fight without it
  for (const f of all) {
    f.weapon = rng.next() < armed ? rng.pick(weaponIds) : null;
    f.ammo = f.weapon ? weapons[f.weapon].ammo : 0;
    if (rng.next() < 0.4) f.item = rng.pick(["medkit", "stun", "frag", "reviveKit"]);
    f.state.pos = { ...rng.pick(nav.nodes.filter((n) => n.y < 0.1 && n.x < 47)) };
  }
  m.tick = 240 * 30;
  m.release("spies");
  const start = m.tick;
  const bots = new Map(all.map((f) => [f.slot, { route: [], at: 0, seq: 0, dodge: 0, side: 1 }]));
  while (!m.result && m.tick - start < LIMIT * 30) {
    for (const f of all) {
      if (f.status === "ghost") continue;
      const b = bots.get(f.slot), boss = m.boss, me = f.state.pos, foes = all.filter((o) => o.status === "alive" && o.spy !== f.spy);
      let away = false, goal = null, aim = null, near = 0, use = false, interact = false;
      const gun = f.weapon && weapons[f.weapon].kind === "gun" && f.ammo > 0, reach = gun ? 9 : (f.weapon ? weapons[f.weapon].range : 1.2);
      const spyNear = foes.filter((o) => flat(o.state.pos, me) < 9 && m.clear({ ...me, y: 1.2 }, { ...o.state.pos, y: 1.2 })).sort((x, y) => flat(x.state.pos, me) - flat(y.state.pos, me))[0];
      if (f.spy) {
        const t = foes.sort((x, y) => flat(x.state.pos, me) - flat(y.state.pos, me))[0];
        if (t) { goal = aim = t.state.pos; near = reach; }
        if (f.awake && m.tick >= f.awake.readyAt && m.tick % 15 === 0) m.useAwakened(f.slot, f.profession === "operator" ? rng.int(0, 12) : f.profession === "network" ? rng.pick(map.network) : null);
        if (f.cctv !== null && m.tick % 90 === 0) m.watchCamera(f.slot, null);
      } else {
        const down = all.filter((o) => o.status === "downed" && !o.spy && flat(o.state.pos, boss.pos) > 7).sort((x, y) => flat(x.state.pos, me) - flat(y.state.pos, me))[0];
        const warned = /^(slam|charge|pulse)$/.test(boss.action) && flat(me, boss.pos) < (boss.action === "pulse" ? 7.5 : 4.5);
        if (warned && !b.warned) { b.dodge = rng.next() < 0.85 ? 1 : 0; b.side = rng.next() < 0.5 ? 1 : -1; }
        b.warned = warned;
        if (warned && b.dodge) away = true;
        else if (down && flat(down.state.pos, me) < 25) { goal = down.state.pos; near = 1.3; interact = flat(goal, me) < 1.8; }
        else if (f.hp < 35 && boss.target === f.slot && flat(me, boss.pos) < 6) away = true;
        else if (spyNear && flat(spyNear.state.pos, me) < Math.max(gun ? 9 : 5, 0)) { goal = aim = spyNear.state.pos; near = reach; }
        else if (f.weapon && (gun || weapons[f.weapon].kind !== "gun")) { goal = aim = boss.pos; near = reach + (gun ? 0 : 0.4); }
        else { const l = [...m.loot.values()].filter((x) => x.loot in weapons && x.pos.y < 0.1).sort((x, y) => flat(x.pos, me) - flat(y.pos, me))[0]; if (l) { goal = l.pos; near = 0.4; interact = flat(l.pos, me) < 1.4 && m.tick % 10 === 0; } }
        use = m.tick % 20 === 0 && (f.item === "medkit" ? f.hp < 55 : f.item === "stun" || f.item === "frag" ? flat(me, boss.pos) < 9 && flat(me, boss.pos) > 4 && aim === boss.pos : false);
      }
      const clear = aim && m.clear({ ...me, y: me.y + 1.3 }, { ...aim, y: aim.y + 1.3 });
      let yaw = f.yaw, move = 0;
      if (goal && (flat(goal, me) > near || (aim && !clear))) {
        if (m.tick >= b.at) { b.route = nav.path(me, goal); b.at = m.tick + (flat(goal, me) > 8 ? 40 : 12); }
        while (b.route.length && flat(b.route[0], me) < 0.35) b.route.shift();
        if (b.route[0]) { yaw = Math.atan2(b.route[0].x - me.x, b.route[0].z - me.z); move = 1; }
      }
      if (away) { 
        // The free way that ends furthest from the blow, or from the line of a charge.
        let best = -1;
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6, s = sweepSphere(map.boxes, { ...me, y: 0.7 }, { x: me.x + Math.sin(a) * 3.5, y: 0.7, z: me.z + Math.cos(a) * 3.5 }, 0.36) * 3.5;
          const p = { x: me.x + Math.sin(a) * s, z: me.z + Math.cos(a) * s }, ahead = boss.action === "slam" ? 1.2 : 0;
          const dx = p.x - boss.pos.x - Math.sin(boss.heading) * ahead, dz = p.z - boss.pos.z - Math.cos(boss.heading) * ahead;
          const d = boss.action === "charge" ? Math.abs(dx * Math.cos(boss.heading) - dz * Math.sin(boss.heading)) : Math.hypot(dx, dz);
          if (d > best) { best = d; yaw = a; }
        }
        move = 1;
      }
      let pitch = 0, strafe = 0;
      const hit = aim && clear && flat(aim, me) <= near + 0.8;
      if (hit) {
        const miss = gun ? (rng.next() - 0.5) * 0.22 : 0; // about every third shot goes wide
        const d = flat(aim, me); yaw = Math.atan2(aim.x - me.x, aim.z - me.z) + miss - (gun ? Math.asin(Math.min(1, 0.0)) : 0); pitch = Math.atan2(0.4, d); move = 0; strafe = b.side;
      }
      // Careful players do not hit their own.
      const side = (o) => { const a = Math.atan2(o.state.pos.x - me.x, o.state.pos.z - me.z) - yaw; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); };
      const risky = hit && all.some((o) => o !== f && o.spy === f.spy && o.status === "alive" && (gun ? side(o) < 0.5 && flat(o.state.pos, me) < flat(aim, me) + 1 : flat(o.state.pos, me) < reach + 0.9 && side(o) < weapons[f.weapon ?? "knife"].arc / 2 + 0.35));
      m.pushInputs(f.slot, [{ seq: b.seq++, moveX: interact ? 0 : strafe, moveZ: interact ? 0 : move, yaw, pitch, buttons: (hit && !risky ? Button.Attack : 0) | (move && !f.spy ? Button.Sprint : 0) | (move && f.spy ? Button.Sprint : 0) | (interact ? Button.Interact : 0) | (use ? Button.UseItem : 0) }]);
    }
    m.update(() => 0); m.takeEvents();
  }
  return { crew: m.result?.winner === "crew", why: m.result?.reason ?? "undecided", seconds: Math.round((m.tick - start) / 30), boss: m.boss.hp / m.boss.maxHp, spies: all.filter((f) => f.spy && f.status === "alive").length };
}

const ROWS = [5, 10, 15].flatMap((players) => [
  { players, share: 0.3 }, { players, share: 0.6 }, { players, share: 0.9 },
  { players, share: 0.6, spies: 0 }, // for comparison: the same fight without spies
]);

if (isMainThread) {
  const runs = Number(process.argv[2] ?? 6), jobs = ROWS.flatMap((row, i) => Array.from({ length: runs }, (_, k) => ({ i, row, seed: k + 1 }))), results = ROWS.map(() => []);
  // Big matches first, so that no core is left with one at the end.
  jobs.sort((a, b) => b.row.players - a.row.players);
  await Promise.all(Array.from({ length: 6 }, () => new Promise((done, fail) => {
    const w = new Worker(new URL(import.meta.url));
    const next = () => { const j = jobs.shift(); if (j) w.postMessage(j); else { void w.terminate(); done(); } };
    w.on("message", ({ i, r }) => { results[i].push(r); next(); }).on("error", fail);
    next();
  })));
  console.log("players  spies  tasks  crew wins  fight (s)  boss left  spies left  ends");
  ROWS.forEach((row, i) => {
    const r = results[i], mean = (f) => r.reduce((s, x) => s + f(x), 0) / r.length, ends = {};
    for (const x of r) ends[x.why] = (ends[x.why] ?? 0) + 1;
    console.log([row.players, row.spies ?? cfg.spy.count(row.players), `${row.share * 100}%`, `${Math.round(mean((x) => x.crew) * 100)}%`, Math.round(mean((x) => x.seconds)), `${Math.round(mean((x) => x.boss) * 100)}%`, mean((x) => x.spies).toFixed(1), JSON.stringify(ends)].map((v, k) => String(v).padEnd([9, 7, 7, 11, 11, 11, 12, 0][k])).join(""));
  });
} else parentPort.on("message", ({ i, row, seed }) => parentPort.postMessage({ i, r: play(row, seed) }));
