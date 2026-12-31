import { expect, it } from "vitest";
import { Rng, professionIds, professions, type Difficulty } from "@its/shared";
import { fixMakers, isCorrect, levels, makeQuestion, questionMakers } from "../src/match/questions.ts";

/** Runs the program shown to the player and returns what it prints. The code comes from our own generator. */
function output(code: string): string {
  const out: string[] = [];
  new Function("console", code)({ log: (x: unknown) => out.push(String(x)) });
  return out.join("\n");
}

it("every question at every level has exactly one accepted answer among the choices", () => {
  const rng = new Rng(1);
  for (const makers of [...Object.values(questionMakers), Object.values(fixMakers)]) for (const make of makers) for (const level of [0, 1, 2] as const) for (let i = 0; i < 150; i++) {
    const q = make(rng, level);
    expect(isCorrect(q, q.answer)).toBe(true);
    expect(isCorrect(q, "")).toBe(false);
    if (q.input.type === "choice") {
      const o = q.input.options;
      expect(o.length).toBeGreaterThanOrEqual(3);
      expect(new Set(o).size).toBe(o.length);
      expect(o.filter((_, k) => isCorrect(q, String(k)))).toHaveLength(1);
    } else if (q.input.type === "order") {
      expect(q.answer.split(",").map(Number).sort()).toEqual(q.input.items.map((_, k) => k).sort());
      expect(isCorrect(q, q.input.items.map((_, k) => k).join(","))).toBe(false); // never already in order
    } else if (q.input.type === "match") {
      const { left, right } = q.input, a = q.answer.split(",").map(Number);
      expect([...a].sort()).toEqual(right.map((_, k) => k));
      // Found again from the text alone: straight from the plan, or by way of the signal.
      const wire = (l: string) => l.replace("Dây ", ""), says = (what: string) => new RegExp(`${what}: (\\S+)`).exec(q.code!)![1]!;
      left.forEach((l, k) => { if (level === 0) expect(q.code).toContain(`${wire(l)} → ${right[a[k]!]}`); else expect(says(l)).toBe(says(right[a[k]!]!)); });
    } else if (q.input.type === "toggle") {
      const { items, target } = q.input;
      const ways = Array.from({ length: 2 ** items.length }, (_, set) => items.map((_, k) => k).filter((k) => set & (1 << k))).filter((on) => on.reduce((s, k) => s + items[k]!.value, 0) === target);
      expect(ways.map((w) => w.join(","))).toEqual([q.answer]);
    } else if (q.input.type === "dials") {
      const a = q.answer.split(",").map(Number);
      q.input.dials.forEach((d, k) => { expect(a[k]).toBeGreaterThan(d.min); expect(a[k]).toBeLessThanOrEqual(d.max); expect((a[k]! - d.min) % d.by).toBe(0); });
      if (level > 0) expect(a).toEqual([a[0], a[0]! * 5, (a[0]! * 5) / 2 + 40]);
    } else {
      expect(Number.isInteger(Number(q.answer))).toBe(true);
      expect(isCorrect(q, String(Number(q.answer) + 1))).toBe(false);
      if (q.prompt.startsWith("Chương trình")) expect(output(q.code!)).toBe(q.answer);
    }
  }
});

it("checks subnet answers against an independent calculation", () => {
  const rng = new Rng(5);
  const toInt = (s: string) => s.split(".").reduce((a, b) => a * 256 + Number(b), 0);
  let seen = 0;
  for (let i = 0; i < 400; i++) {
    const q = questionMakers.network[0]!(rng, (i % 3) as 0 | 1 | 2);
    const m = /Máy (\S+)\/(\d+)/.exec(q.prompt);
    if (!m || q.input.type !== "choice") continue;
    seen++;
    const mask = (0xffffffff << (32 - Number(m[2]))) >>> 0;
    expect(toInt(q.input.options[Number(q.answer)]!)).toBe((toInt(m[1]!) & mask) >>> 0);
  }
  expect(seen).toBeGreaterThan(50);
});

it("every profession has questions for its topic", () => {
  for (const id of professionIds) for (const d of Object.keys(levels) as Difficulty[]) expect(makeQuestion(new Rng(2), professions[id].topic, d).prompt).not.toBe("");
});
