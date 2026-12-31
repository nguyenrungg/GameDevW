import { expect, it } from "vitest";
import { Rng, waveAt, type TaskInput } from "@its/shared";
import { minigames, type Minigame } from "../src/match/minigames.ts";
import { isCorrect, type Question } from "../src/match/questions.ts";

const names = Object.keys(minigames) as Minigame[];
type In<T extends TaskInput["type"]> = Extract<TaskInput, { type: T }>;
const each = (use: (q: Question, name: Minigame, level: 0 | 1 | 2) => void, only = names, times = 120) => {
  for (const name of only) for (const level of [0, 1, 2] as const) { const rng = new Rng(level + 7); for (let i = 0; i < times; i++) use((minigames[name] as any)(rng, level), name, level); }
};
/** All ways to choose a value for each place. */
function* ways(choices: number[]): Generator<number[]> { if (!choices.length) { yield []; return; } for (const rest of ways(choices.slice(1))) for (let v = 0; v < choices[0]!; v++) yield [v, ...rest]; }

it("every game can be won, refuses nonsense, and fits in a message", () => {
  each((q, name) => {
    expect(isCorrect(q, q.answer), `${name}: ${q.answer}`).toBe(true);
    for (const bad of ["", "x", "-1", "999", "0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0", "NaN", "1e3", ",,,"]) expect(isCorrect(q, bad), `${name} takes ${bad}`).toBe(false);
    expect(q.answer.length).toBeLessThanOrEqual(200);
    expect(q.prompt + q.hint).not.toBe("");
    // The public part never carries the solution as such.
    expect(Object.keys(q.input)).not.toContain("answer");
  });
});

it("every game draws new data", () => {
  each((q, name) => { const rng = new Rng(3), seen = new Set(Array.from({ length: 30 }, () => { const x = (minigames[name] as any)(rng, 1); return JSON.stringify([x.input, x.code, x.answer]); })); expect(seen.size, name).toBeGreaterThan(name.match(/startUp|restore|rebuild|sample|firstAid|arming|blank|bug|compose/) ? 7 : 25); void q; }, names, 1);
});

it("nothing is right before the player has done something", () => {
  const start: Partial<Record<TaskInput["type"], (i: any) => string>> = {
    pipes: (i: In<"pipes">) => i.tiles.map(() => 0).join(","), jigsaw: (i: In<"jigsaw">) => i.tiles.map((_, k) => k).join(","), order: (i: In<"order">) => i.items.map((_, k) => k).join(","),
    wave: (i: In<"wave">) => i.dials.map((d) => d.min).join(","), aim: () => "50,50,0", dials: (i: In<"dials">) => i.dials.map((d) => d.min).join(","),
  };
  each((q, name) => { const s = start[q.input.type]?.(q.input); if (s) expect(isCorrect(q, s), name).toBe(false); });
});

it("nets: dead nodes, loops in a way, and too much cable are refused", () => {
  each((q) => {
    const i = q.input as In<"net">, right = q.answer.split(",").map(Number), cost = right.reduce((s, l) => s + i.links[l]![2], 0);
    expect(cost).toBeLessThanOrEqual(i.max);
    expect(new Set(i.links.map(([a, b]) => `${Math.min(a, b)}-${Math.max(a, b)}`)).size).toBe(i.links.length);
    expect(isCorrect(q, right.slice(1).join(","))).toBe(false); // every link is needed
    expect(isCorrect(q, i.links.map((_, k) => k).join(","))).toBe(false);
    const dead = i.links.findIndex((l) => i.nodes[l[0]]!.dead || i.nodes[l[1]]!.dead);
    if (dead >= 0) expect(isCorrect(q, [...right, dead].sort((a, b) => a - b).join(","))).toBe(false);
    for (const n of i.nodes) { expect(n.x).toBeGreaterThanOrEqual(0); expect(n.x).toBeLessThanOrEqual(100); expect(n.y).toBeGreaterThanOrEqual(0); expect(n.y).toBeLessThanOrEqual(72); }
  }, ["net", "path"]);
});

it("pictures and curves have exactly one solution", () => {
  each((q) => {
    const i = q.input as In<"wave">, top = i.dials[0]!.max, fit = [...ways(i.dials.map((d) => (d.max - d.min) / d.by + 1))].filter((v) => {
      const [h, t, p = 0] = v.map((x, k) => i.dials[k]!.min + x * i.dials[k]!.by) as [number, number, number?];
      return i.target.every((y, k) => Math.abs(y - (waveAt(k / (i.target.length - 1), h, t, p) / top) * 100) < 1);
    });
    expect(fit).toHaveLength(1);
  }, ["sync", "energy"], 25);
  each((q) => {
    const i = q.input as In<"spot">, right = q.answer.split(",").map(Number);
    expect(right).toHaveLength(i.pick);
    if (i.view === "frames") expect(i.items.flatMap((x, k) => (x.data[0] !== x.data[1] ? [k] : []))).toEqual(right);
    if (i.view === "meters") expect(i.items.flatMap((x, k) => (Math.abs(x.data[1]! / x.data[0]! - 1) > 0.1 ? [k] : []))).toEqual(right);
    if (i.view === "bars") {
      // What the eye sees, found again by a rule: the one furthest from its neighbours, then the next once that is put right.
      const v = i.items.map((x) => x.data[0]!), mean = (k: number) => (v[k - 1]! + v[k + 1]!) / 2, far: number[] = [];
      while (far.length < i.pick) { const k = v.map((_, n) => n).slice(1, -1).sort((a, b) => Math.abs(v[b]! - mean(b)) - Math.abs(v[a]! - mean(a)))[0]!; far.push(k); v[k] = mean(k); }
      expect(far.sort((a, b) => a - b)).toEqual(right);
    }
  }, ["bars", "meters", "frames", "fakes"]);
});

it("codes follow from their clues alone", () => {
  each((q) => {
    const n = (q.input as In<"code">).length, clues = q.code!.split("\n"), word = ["nhất", "hai", "ba", "tư", "năm"], d: number[] = [];
    expect(clues).toHaveLength(n);
    for (let i = 0; i < n; i++) {
      const c = clues.find((x) => x.startsWith(`Số thứ ${word[i]}`))!, m = (re: RegExp) => re.exec(c)?.slice(1).map(Number);
      const minus = m(/= (\d+) − (\d+)/), more = m(/lớn hơn số thứ (\d) là (\d)/), less = m(/kém số thứ (\d) là (\d)/), twice = m(/gấp đôi số thứ (\d)/), nine = m(/cộng số thứ (\d) bằng 9/), sum = m(/tổng số thứ (\d) và số thứ (\d)/);
      d.push(minus ? minus[0]! - minus[1]! : more ? d[more[0]! - 1]! + more[1]! : less ? d[less[0]! - 1]! - less[1]! : twice ? 2 * d[twice[0]! - 1]! : nine ? 9 - d[nine[0]! - 1]! : d[sum![0]! - 1]! + d[sum![1]! - 1]!);
    }
    expect(d.join("")).toBe(q.answer);
  }, ["code"]);
});

it("boxes: gates follow their rule, and a full lane refuses more", () => {
  const date = (s: string) => { const [d, m] = s.split("/").map(Number); return m! * 100 + d!; };
  each((q) => {
    const i = q.input as In<"bins">, now = date(/Hôm nay: (\S+)/.exec(q.code!)![1]!), need = Number(/từ cấp (\d)/.exec(q.code!)![1]);
    expect(i.items.map((x) => { const [, level, end] = /cấp (\d), hạn (\S+)/.exec(x.note)!; return Number(level) >= need && date(end!) >= now ? 0 : 1; }).join(",")).toBe(q.answer);
  }, ["access"]);
  each((q) => { const i = q.input as In<"bins">; expect(isCorrect(q, i.items.map(() => 0).join(","))).toBe(false); expect(isCorrect(q, q.answer.slice(2))).toBe(false); }, ["traffic", "crates", "shifts"]);
});
