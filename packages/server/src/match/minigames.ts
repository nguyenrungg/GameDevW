import { pipeFlow, turnPipe, waveAt, type Dial, type Rng, type TaskInput } from "@its/shared";
import { bugs, choice, order, type Make, type Question } from "./questions.ts";

/**
 * The games of the tasks. Each maker draws new data and keeps what is right on the server. Where several ways are right,
 * `check` decides; `answer` is then one of them. Knows nothing about players or places.
 */
type Input<T extends TaskInput["type"]> = Extract<TaskInput, { type: T }>;
const ints = (a: string): number[] => (/^\d+(,\d+)*$/.test(a) ? a.split(",").map(Number) : []);
const upTo = (n: number) => Array.from({ length: n }, (_, i) => i);
const rising = (list: readonly number[]) => [...list].sort((a, b) => a - b).join(",");
const distinct = (list: readonly number[]) => new Set(list).size === list.length;

// --- nodes and links ------------------------------------------------------------------------------------------------

type Link = [number, number, number];
/** All live nodes are joined, and no link ends at a dead one. */
function joins(q: Input<"net">, on: readonly number[]): boolean {
  const root = upTo(q.nodes.length), find = (i: number): number => (root[i] === i ? i : find(root[i]!));
  for (const l of on) root[find(q.links[l]![0])] = find(q.links[l]![1]);
  return q.nodes.every((n, i) => n.dead || find(i) === find(q.from));
}
/** One way without detours or loose ends. */
function leads(q: Input<"net">, on: readonly number[]): boolean {
  const degree = upTo(q.nodes.length).map((n) => on.filter((l) => q.links[l]!.slice(0, 2).includes(n)).length);
  if (degree[q.from] !== 1 || degree[q.to] !== 1 || degree.some((d, n) => d > 2 || (d === 1 && n !== q.from && n !== q.to))) return false;
  let at = q.from, before = -1;
  for (let steps = 0; steps < on.length; steps++) {
    const l = on.find((k) => k !== before && q.links[k]!.slice(0, 2).includes(at))!;
    at = q.links[l]![0] === at ? q.links[l]![1] : q.links[l]![0];
    before = l;
  }
  return at === q.to;
}
export function netWorks(q: Input<"net">, answer: string): boolean {
  const on = ints(answer);
  if (!on.length || !distinct(on) || on.some((l) => !q.links[l] || q.links[l]!.slice(0, 2).some((n) => q.nodes[n]!.dead))) return false;
  return on.reduce((s, l) => s + q.links[l]![2], 0) <= q.max && (q.mode === "tree" ? joins(q, on) : leads(q, on));
}

const DEVICES = ["Máy chủ", "Lễ tân", "Kho", "Kế toán", "Camera", "Máy in", "Phòng họp", "Căng tin", "An ninh"];
const net: Make = (rng, level) => {
  const cells = rng.shuffle(upTo(12)).slice(0, 5 + level + (level === 2 ? 1 : 0)), dead = level === 2 ? cells.length - 1 : -1;
  const nodes = cells.map((c, i) => ({ name: DEVICES[i]!, x: 12 + (c % 4) * 25 + rng.int(-5, 5), y: 12 + Math.floor(c / 4) * 24 + rng.int(-5, 5), dead: i === dead }));
  const cost = (a: number, b: number) => Math.max(2, Math.round(Math.hypot(nodes[a]!.x - nodes[b]!.x, nodes[a]!.y - nodes[b]!.y) / 4));
  const all = nodes.flatMap((_, a) => nodes.slice(a + 1).map((__, k): Link => [a, a + 1 + k, cost(a, a + 1 + k)])).sort((a, b) => a[2] - b[2]);
  // Cheapest first gives the shortest net; some of the next cheapest are there to choose wrongly.
  const root = upTo(nodes.length), find = (i: number): number => (root[i] === i ? i : find(root[i]!)), best: Link[] = [];
  for (const l of all) if (l[0] !== dead && l[1] !== dead && find(l[0]) !== find(l[1])) { root[find(l[0])] = find(l[1]); best.push(l); }
  const links = rng.shuffle([...best, ...all.filter((l) => !best.includes(l)).slice(0, 4 + level)]);
  const least = best.reduce((s, l) => s + l[2], 0), max = Math.ceil(least * [1.3, 1.12, 1.04][level]!);
  const input: Input<"net"> = { type: "net", mode: "tree", nodes, links, from: 0, to: 0, max, unit: "m" };
  return {
    prompt: `Nối mọi nút${dead >= 0 ? " còn hoạt động" : ""} thành một mạng, dùng không quá ${max} m cáp.`, code: null, input, hint: "Bật các đoạn ngắn nhất trước, bỏ đoạn tạo thành vòng.",
    answer: rising(best.map((l) => links.indexOf(l))), check: (a) => netWorks(input, a),
  };
};

const path: Make = (rng, level) => {
  for (;;) {
    const columns = 2 + level, rows = level === 0 ? 2 : 3, inner = columns * rows, end = inner + 1;
    const nodes = [{ name: "Gửi", x: 6, y: 36, dead: false }, ...upTo(inner).map((i) => ({ name: `R${i + 1}`, x: 6 + ((Math.floor(i / rows) + 1) * 88) / (columns + 1), y: (rows === 2 ? 18 : 10) + (i % rows) * (rows === 2 ? 36 : 26) + rng.int(-3, 3), dead: false })), { name: "Nhận", x: 94, y: 36, dead: false }];
    for (const n of rng.shuffle(upTo(inner)).slice(0, level)) nodes[n + 1]!.dead = true;
    const column = (n: number) => (n === 0 ? 0 : n === end ? columns + 1 : Math.floor((n - 1) / rows) + 1), row = (n: number) => (n - 1) % rows;
    const links: Link[] = [];
    for (let a = 0; a <= end; a++) for (let b = a + 1; b <= end; b++) {
      const step = column(b) - column(a), side = a === 0 || b === end ? 0 : Math.abs(row(a) - row(b));
      if ((step === 1 && side <= 1) || (step === 0 && side === 1 && rng.next() < 0.4)) links.push([a, b, rng.int(1, 9)]);
    }
    // Every way without a repeated node; there are few.
    const ways: { on: number[]; cost: number }[] = [];
    const walk = (at: number, seen: number[], on: number[], cost: number) => {
      if (at === end) { ways.push({ on, cost }); return; }
      links.forEach(([a, b, c], i) => { const next = a === at ? b : b === at ? a : -1; if (next >= 0 && !nodes[next]!.dead && !seen.includes(next)) walk(next, [...seen, next], [...on, i], cost + c); });
    };
    walk(0, [0], [], 0);
    ways.sort((a, b) => a.cost - b.cost);
    if (ways.length < 3) continue;
    const max = ways[0]!.cost + [3, 1, 0][level]!;
    if (ways.at(-1)!.cost <= max) continue; // any way would do
    const input: Input<"net"> = { type: "net", mode: "path", nodes, links, from: 0, to: end, max, unit: "ms" };
    return {
      prompt: `Chọn một đường từ Gửi tới Nhận, tổng độ trễ không quá ${max} ms${level ? ", tránh các nút hỏng" : ""}.`, code: null, input, hint: "Dò ngược từ Nhận: ở mỗi nút, giữ lại đường tới đó rẻ nhất.",
      answer: rising(ways[0]!.on), check: (a) => netWorks(input, a),
    };
  }
};

// --- pipes ----------------------------------------------------------------------------------------------------------

export function pipesWork(q: Input<"pipes">, answer: string): boolean {
  const turns = ints(answer);
  if (turns.length !== q.tiles.length || turns.some((t) => t > 3)) return false;
  const tiles = q.tiles.map((m, i) => turnPipe(m, turns[i]!)), wet = pipeFlow(tiles, q.cols, q.from);
  return q.to.every((t) => wet.has(t) && (tiles[t]! & 2) !== 0);
}
const pipes = (skin: Input<"pipes">["skin"], what: string): Make => (rng, level) => {
  const cols = 4 + (level > 0 ? 1 : 0), rows = 3 + (level === 2 ? 1 : 0), size = cols * rows;
  const side: [number, number, number, number][] = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]]; // dx, dy, out, in
  for (;;) {
    const mask = Array<number>(size).fill(0), from = rng.int(0, rows - 1) * cols, outs = rng.shuffle(upTo(rows)).slice(0, level === 2 ? 2 : 1).map((y) => y * cols + cols - 1);
    /** A way to `goal` that touches used tiles only where it begins. */
    const grow = (at: number, goal: number, seen: Set<number>): number[] | null => {
      if (at === goal) return [at];
      for (const [dx, dy] of rng.shuffle(side)) {
        const x = (at % cols) + dx, y = Math.floor(at / cols) + dy, next = y * cols + x;
        if (x < 0 || y < 0 || x >= cols || y >= rows || seen.has(next)) continue;
        seen.add(next);
        const rest = grow(next, goal, seen);
        if (rest) return [at, ...rest];
      }
      return null;
    };
    const lay = (way: number[]) => way.slice(1).forEach((b, i) => { const a = way[i]!, [, , out, into] = side.find(([dx, dy]) => a + dy * cols + dx === b && (dx === 0 || Math.floor(a / cols) === Math.floor(b / cols)))!; mask[a]! |= out; mask[b]! |= into; });
    const first = grow(from, outs[0]!, new Set([from]));
    if (!first || first.length < cols + 1) continue;
    lay(first);
    if (outs[1] !== undefined) {
      if (first.includes(outs[1])) continue;
      const second = rng.shuffle(first.slice(1, -1)).map((s) => grow(s, outs[1]!, new Set(first))).find((w) => w !== null);
      if (!second) continue;
      lay(second);
    }
    mask[from]! |= 8;
    for (const o of outs) mask[o]! |= 2;
    const solved = mask.map((m) => m || rng.pick([3, 5, 3, 7])), turned = solved.map(() => rng.int(0, 3));
    const input: Input<"pipes"> = { type: "pipes", skin, cols, tiles: solved.map((m, i) => turnPipe(m, turned[i]!)), from, to: outs };
    if (pipesWork(input, solved.map(() => 0).join(","))) continue;
    return {
      prompt: `Xoay các ô để ${what} chạy từ bên trái tới ${outs.length > 1 ? "cả hai đầu ra" : "đầu ra"} bên phải.`, code: null, input, hint: "Lần từ đầu vào, xoay từng ô cho khớp với ô trước nó.",
      answer: turned.map((t) => (4 - t) % 4).join(","), check: (a) => pipesWork(input, a),
    };
  }
};

// --- signals --------------------------------------------------------------------------------------------------------

const memory: Make = (rng, level) => {
  const pads = ["Đỏ", "Lục", "Lam", "Vàng", "Tím", "Trắng"].slice(0, 4 + level), show: number[] = [];
  while (show.length < 4 + level) { const n = rng.int(0, pads.length - 1); if (n !== show.at(-1)) show.push(n); }
  return { prompt: "Xem chuỗi đèn rồi bấm lại đúng thứ tự.", code: null, input: { type: "memory", pads, show }, hint: "Đọc thành tiếng từng màu khi đèn sáng.", answer: show.join(",") };
};

const samples = (n: number, h: number, t: number, p: number, big: number) => upTo(n).map((i) => Math.round((waveAt(i / (n - 1), h, t, p) / big) * 100));
const wave = (what: string): Make => (rng, level) => {
  const top = 4 + level * 2, dials: Dial[] = [{ name: "Biên độ", unit: "", min: 1, max: top, by: 1 }, { name: "Tần số", unit: "", min: 1, max: top, by: 1 }];
  if (level > 0) dials.push({ name: "Pha", unit: "", min: 0, max: 7, by: 1 });
  const right = [rng.int(2, top), rng.int(2, top), ...(level > 0 ? [rng.int(1, 7)] : [])];
  return { prompt: `Chỉnh các núm để ${what} trùng với đường mẫu.`, code: null, input: { type: "wave", dials, target: samples(65, right[0]!, right[1]!, right[2] ?? 0, top) }, hint: "Chỉnh số đỉnh sóng trước, rồi chiều cao, sau cùng là pha.", answer: right.join(",") };
};

const bars: Make = (rng, level) => {
  const n = 8 + level * 2, pick = level === 2 ? 2 : 1, base = rng.int(25, 40), slope = level === 0 ? 0 : rng.pick([-1.5, 2, 3]);
  const at = rng.shuffle(upTo(n).filter((i) => i > 0 && i < n - 1)), odd = [at[0]!, ...at.filter((i) => Math.abs(i - at[0]!) > 2)].slice(0, pick);
  const items = upTo(n).map((i) => ({ name: `${7 + i} giờ`, note: "", data: [Math.max(3, Math.round(base + (slope < 0 ? 15 : 0) + slope * i + rng.int(-2, 2) + (odd.includes(i) ? (rng.next() < 0.5 || base < 28 ? 24 : -19) : 0)))] }));
  return { prompt: pick > 1 ? "Chọn hai cột bất thường trên biểu đồ." : "Chọn cột bất thường trên biểu đồ.", code: null, input: { type: "spot", view: "bars", items, pick }, hint: "Tìm cột lệch hẳn khỏi hai cột đứng cạnh.", answer: rising(odd) };
};

const fakes: Make = (rng, level) => {
  const n = 4 + level * 2, pick = level === 2 ? 2 : 1, turns = rng.int(2, 4), odd = rng.shuffle(upTo(n)).slice(0, pick);
  const items = upTo(n).map((i) => {
    const phase = rng.int(0, 7), height = rng.int(3, 5) / 5, off = odd.includes(i);
    // The false one changes its pace half way.
    return { name: `Kênh ${i + 1}`, note: "", data: upTo(41).map((k) => Math.round(100 * (off && k > 20 ? waveAt(k / 40, height, turns + 2, phase) : waveAt(k / 40, height, turns, phase)))) };
  });
  return { prompt: pick > 1 ? "Hai kênh đang phát tín hiệu giả. Chọn cả hai." : "Một kênh đang phát tín hiệu giả. Chọn kênh đó.", code: null, input: { type: "spot", view: "waves", items, pick }, hint: "Tín hiệu thật giữ một nhịp; tín hiệu giả đổi nhịp giữa chừng.", answer: rising(odd) };
};

const meters: Make = (rng, level) => {
  const n = 5 + level * 2, pick = 1 + level, odd = rng.shuffle(upTo(n)).slice(0, pick), names = rng.shuffle(["Tụ C1", "Tụ C2", "Trở R1", "Trở R2", "Cuộn L1", "Mạch U1", "Mạch U2", "Rơ-le K1", "Cầu chì F1"]);
  const items = upTo(n).map((i) => {
    const want = rng.pick([5, 9, 12, 24]), off = (odd.includes(i) ? rng.pick([-1, 1]) * rng.int(14, 25) : rng.int(-7, 7)) / 100, now = Math.round(want * (1 + off) * 10) / 10;
    return { name: names[i]!, note: `chuẩn ${want} V, đo ${String(now).replace(".", ",")} V`, data: [want, now] };
  });
  return { prompt: `Chọn ${pick === 1 ? "linh kiện" : `${pick} linh kiện`} hỏng: số đo lệch quá 10% so với chuẩn.`, code: null, input: { type: "spot", view: "meters", items, pick }, hint: "10% của 5 V là 0,5 V; của 24 V là 2,4 V.", answer: rising(odd) };
};

const frames: Make = (rng, level) => {
  const n = [9, 12, 16][level]!, pick = 1 + level, odd = rng.shuffle(upTo(n)).slice(0, pick), signs = 6;
  const items = upTo(n).map((i) => { const was = rng.int(0, signs - 1); return { name: `Ô ${i + 1}`, note: "", data: [was, odd.includes(i) ? (was + rng.int(1, signs - 1)) % signs : was] }; });
  return { prompt: `So ảnh gốc với ảnh hiện tại. Chọn ${pick === 1 ? "ô" : `${pick} ô`} đã thay đổi ở ảnh bên phải.`, code: null, input: { type: "spot", view: "frames", items, pick }, hint: "So từng hàng, từ trái sang phải.", answer: rising(odd) };
};

// --- pieces, codes and boxes ----------------------------------------------------------------------------------------

export function jigsawFits(q: Input<"jigsaw">, answer: string): boolean {
  const at = ints(answer), n = q.tiles.length;
  if (at.length !== n || !distinct(at) || at.some((t) => t >= n)) return false;
  return at.every((t, i) => {
    const [north, east, south, west] = q.tiles[t]!, x = i % q.cols, right = x < q.cols - 1 ? q.tiles[at[i + 1]!]![3] : 0, below = i + q.cols < n ? q.tiles[at[i + q.cols]!]![0] : 0;
    return east === right && south === below && (x > 0 || west === 0) && (i >= q.cols || north === 0);
  });
}
const jigsaw: Make = (rng, level) => {
  const [cols, rows] = ([[3, 2], [4, 2], [3, 3]] as const)[level], n = cols * rows, mark = () => rng.int(1, 5);
  const right = upTo(n).map(() => [0, 0, 0, 0] as [number, number, number, number]);
  right.forEach((t, i) => { if (i % cols < cols - 1) t[1] = right[i + 1]![3] = mark(); if (i + cols < n) t[2] = right[i + cols]![0] = mark(); });
  let mixed = rng.shuffle(upTo(n));
  const input = (): Input<"jigsaw"> => ({ type: "jigsaw", cols, tiles: mixed.map((i) => right[i]!) });
  while (jigsawFits(input(), upTo(n).join(","))) mixed = rng.shuffle(mixed);
  const q = input();
  return { prompt: "Đổi chỗ các mảnh dữ liệu để hai cạnh chạm nhau luôn cùng số. Cạnh xám nằm ở mép.", code: null, input: q, hint: "Đặt bốn góc trước: mỗi góc có hai cạnh xám.", answer: upTo(n).map((i) => mixed.indexOf(i)).join(","), check: (a) => jigsawFits(q, a) };
};

const code: Make = (rng, level) => {
  const n = 3 + level, d = [rng.int(1, 9)], name = (i: number) => `Số thứ ${["nhất", "hai", "ba", "tư", "năm"][i]}`, plus = rng.int(1, 9);
  const clues = [`${name(0)} = ${d[0]! + plus} − ${plus}`];
  while (d.length < n) {
    const i = d.length, from = rng.int(0, i - 1), v = d[from]!, ways: [number, string][] = [];
    for (const k of [1, 2, 3, 4]) ways.push([v + k, `lớn hơn số thứ ${from + 1} là ${k}`], [v - k, `kém số thứ ${from + 1} là ${k}`]);
    ways.push([v * 2, `gấp đôi số thứ ${from + 1}`], [9 - v, `cộng số thứ ${from + 1} bằng 9`]);
    if (i > 1) ways.push([d[i - 1]! + d[i - 2]!, `bằng tổng số thứ ${i - 1} và số thứ ${i}`]);
    const [value, text] = rng.pick(ways.filter(([x]) => x >= 0 && x <= 9));
    d.push(value);
    clues.push(`${name(i)} ${text}`);
  }
  return { prompt: `Dùng manh mối để tìm mã khóa ${n} số.`, code: (level ? rng.shuffle(clues) : clues).join("\n"), input: { type: "code", length: n }, hint: "Bắt đầu từ số thứ nhất, các số sau suy ra từ nó.", answer: d.join("") };
};

export function binsHold(q: Input<"bins">, answer: string): boolean {
  const to = ints(answer);
  return to.length === q.items.length && to.every((b) => q.bins[b]) && q.bins.every((b, i) => b.max === null || q.items.reduce((s, x, k) => s + (to[k] === i ? x.size : 0), 0) <= b.max);
}
const lanes = (prompt: string, names: readonly string[], bin: string, unit: string): Make => (rng, level) => {
  const count = level === 0 ? 2 : 3, spare = [2, 1, 0][level]!;
  const filled = upTo(count).map(() => upTo(level === 0 || rng.next() < 0.5 ? 2 : 3).map(() => rng.int(2, 9)));
  const bins = filled.map((s, i) => ({ name: `${bin} ${i + 1}`, max: s.reduce((a, b) => a + b, 0) + spare }));
  const all = rng.shuffle(filled.flatMap((s, b) => s.map((size) => ({ size, b })))), titles = rng.shuffle(names);
  const input: Input<"bins"> = { type: "bins", items: all.map((x, i) => ({ name: titles[i % titles.length]!, note: `${x.size} ${unit}`, size: x.size })), bins, unit };
  return { prompt, code: null, input, hint: "Xếp món lớn nhất trước, vào chỗ còn vừa khít nhất.", answer: all.map((x) => x.b).join(","), check: (a) => binsHold(input, a) };
};

const day = (n: number) => `${String(1 + ((n - 1) % 28)).padStart(2, "0")}/${String(1 + Math.floor((n - 1) / 28)).padStart(2, "0")}`;
const access: Make = (rng, level) => {
  const today = rng.int(60, 250), need = rng.int(2, 4), n = 4 + level, ok = rng.shuffle(upTo(n)).slice(0, rng.int(1, n - 1));
  const people = rng.shuffle(["Thẻ 104", "Thẻ 118", "Thẻ 131", "Thẻ 207", "Thẻ 245", "Thẻ 266", "Thẻ 310"]);
  const items = upTo(n).map((i) => {
    const fine = ok.includes(i), late = !fine && (level === 0 || rng.next() < 0.5), low = !fine && !late;
    return { name: people[i]!, note: `cấp ${low ? rng.int(1, need - 1) : rng.int(need, 5)}, hạn ${day(late ? today - rng.int(1, 40) : today + rng.int(1, 40))}`, size: 0 };
  });
  return {
    prompt: "Xét từng thẻ: cho vào hay từ chối?", code: `Hôm nay: ${day(today)}\nCho vào khi thẻ còn hạn VÀ từ cấp ${need} trở lên`, input: { type: "bins", items, bins: [{ name: "Cho vào", max: null }, { name: "Từ chối", max: null }], unit: "" },
    hint: "So tháng trước, rồi mới so ngày. Thiếu một điều kiện là từ chối.", answer: upTo(n).map((i) => (ok.includes(i) ? 0 : 1)).join(","),
  };
};
const ports: Make = (rng, level) => {
  const list = rng.shuffle([["HTTP", 80], ["HTTPS", 443], ["SSH", 22], ["DNS", 53], ["SMTP", 25], ["RDP", 3389], ["PostgreSQL", 5432]] as [string, number][]).slice(0, 4 + level), open = list.slice(0, rng.int(1, 2 + level)), shown = rng.shuffle(list);
  return {
    prompt: "Thiết lập lại tường lửa: mở đúng các dịch vụ được phép, chặn phần còn lại.", code: `Được phép: ${open.map((x) => x[0]).join(", ")}${level < 2 ? `\n${rng.shuffle(list).map(([n, p]) => `${n}=${p}`).join("  ")}` : ""}`,
    input: { type: "bins", items: shown.map(([, p]) => ({ name: `Cổng ${p}`, note: "", size: 0 })), bins: [{ name: "Mở", max: null }, { name: "Chặn", max: null }], unit: "" },
    hint: list.map(([n, p]) => `${n} ${p}`).join(", "), answer: shown.map((x) => (open.includes(x) ? 0 : 1)).join(","),
  };
};
const KIT: [string, number][] = [["Băng gạc", 0], ["Thuốc sát trùng", 0], ["Thuốc giảm đau", 0], ["Găng tay y tế", 0], ["Lựu đạn choáng", 1], ["Hộp đạn", 1], ["Áo giáp", 1], ["Kìm cắt dây", 2], ["Băng keo điện", 2], ["Tua vít", 2], ["Đồng hồ đo điện", 2]];
const sort: Make = (rng, level) => {
  const items = rng.shuffle([0, 1, 2].flatMap((b) => rng.shuffle(KIT.filter((k) => k[1] === b)).slice(0, 1)).concat(rng.shuffle(KIT))).filter((k, i, a) => a.indexOf(k) === i);
  // One of each at least.
  const must = [0, 1, 2].map((b) => items.find((k) => k[1] === b)!), all = rng.shuffle([...must, ...items.filter((k) => !must.includes(k)).slice(0, 2 + level)]);
  return { prompt: "Xếp vật phẩm vào đúng hộp.", code: null, input: { type: "bins", items: all.map(([name]) => ({ name, note: "", size: 0 })), bins: ["Y tế", "Chiến đấu", "Sửa chữa"].map((name) => ({ name, max: null })), unit: "" }, hint: "Áo giáp thuộc hộp Chiến đấu, găng tay thuộc hộp Y tế.", answer: all.map((k) => k[1]).join(",") };
};

// --- aiming ---------------------------------------------------------------------------------------------------------

export function aimHits(q: Input<"aim">, answer: string): boolean {
  const a = ints(answer);
  return a.length === 3 && [q.target.x, q.target.y, q.target.focus].every((t, i) => Math.abs(a[i]! - t) <= q.near);
}
const aim = (skin: Input<"aim">["skin"], prompt: string): Make => (rng, level) => {
  const far = () => (rng.next() < 0.5 ? rng.int(8, 32) : rng.int(68, 92)), target = { x: far(), y: far(), focus: rng.int(25, 95) }, input: Input<"aim"> = { type: "aim", skin, target, near: [7, 5, 3][level]! };
  return { prompt, code: null, input, hint: "Đưa mục tiêu vào tâm trước, rồi mới chỉnh nét.", answer: `${target.x},${target.y},${target.focus}`, check: (a) => aimHits(input, a) };
};

// --- programs and procedures ----------------------------------------------------------------------------------------

const bug: Make = (rng, level) => { const b = rng.pick(level === 0 ? bugs.slice(0, 3) : bugs); return { prompt: `Đoạn mã cần ${b.about}. Bấm vào dòng sai.`, code: null, input: { type: "line", lines: b.lines }, hint: b.hint, answer: String(b.bad) }; };

const PROGRAMS: { about: string; lines: string[] }[] = [
  { about: "đếm các số lớn hơn 5", lines: ["function count(a) {", "  let n = 0;", "  for (const x of a) {", "    if (x > 5) n++;", "  }", "  return n;", "}"] },
  { about: "tìm số lớn nhất", lines: ["function max(a) {", "  let best = a[0];", "  for (const x of a) {", "    if (x > best) best = x;", "  }", "  return best;", "}"] },
  { about: "mở cửa khi đúng mã", lines: ["function open(code) {", "  const right = read();", "  if (code === right) {", "    unlock();", "  }", "  log(code);", "}"] },
  { about: "gửi lại gói tin tới khi thành công", lines: ["let ok = false;", "while (!ok) {", "  const r = send(packet);", "  ok = r.done;", "}", "close();"] },
  { about: "cộng dồn doanh thu mỗi ngày", lines: ["const rows = load();", "let total = 0;", "for (const r of rows) {", "  const money = r.price * r.count;", "  total += money;", "}", "print(total);"] },
];
const compose: Make = (rng, level) => { const p = rng.pick(PROGRAMS); return order(rng, `Kéo các dòng về đúng thứ tự để chương trình ${p.about}.`, level === 0 ? p.lines.slice(0, 4) : p.lines, "Khai báo trước, dùng sau. Phần thụt vào nằm trong khối ngay trên nó."); };

const blank: Make = (rng, level) => {
  const k = rng.int(3, 9), list = [
    { about: `đếm các số chia hết cho ${k}`, code: `let n = 0;\nfor (const x of a)\n  if (____) n++;`, right: `x % ${k} === 0`, wrong: [`x / ${k} === 0`, `x % ${k} === 1`, `x === ${k}`], hint: "Chia hết nghĩa là số dư bằng 0." },
    { about: "duyệt mảng từ cuối về đầu", code: "for (let i = ____; i >= 0; i--)\n  print(a[i]);", right: "a.length - 1", wrong: ["a.length", "0", "a.length + 1"], hint: "Phần tử cuối nằm ở vị trí nào?" },
    { about: `dừng khi tổng vượt ${k * 10}`, code: `let s = 0;\nfor (const x of a) {\n  s += x;\n  if (____) break;\n}`, right: `s > ${k * 10}`, wrong: [`x > ${k * 10}`, `s < ${k * 10}`, `s === 0`], hint: "So tổng, không so từng số." },
    { about: "đổi chỗ hai biến a và b", code: "const t = a;\na = b;\n____;", right: "b = t", wrong: ["b = a", "t = b", "a = t"], hint: "Giá trị cũ của a đang ở đâu?" },
    { about: "tìm kiếm nhị phân", code: "const mid = (lo + hi) >> 1;\nif (a[mid] < x)\n  ____;\nelse hi = mid - 1;", right: "lo = mid + 1", wrong: ["lo = mid", "hi = mid + 1", "lo = 0"], hint: "Vị trí mid đã xét rồi." },
    { about: "tính giai thừa của n", code: "function f(n) {\n  if (n <= 1) return ____;\n  return n * f(n - 1);\n}", right: "1", wrong: ["0", "n - 1", "f(1)"], hint: "1! bằng bao nhiêu?" },
  ];
  const q = rng.pick(level === 0 ? list.slice(0, 4) : list);
  return choice(rng, `Điền vào chỗ trống để ${q.about}.`, q.code, q.right, q.wrong, q.hint);
};

const steps = (prompt: string, list: readonly string[], hint: string): Make => (rng, level) => order(rng, prompt, level === 0 ? list.slice(0, 4) : list, hint);

export const minigames = {
  net, path, memory, bars, fakes, meters, frames, jigsaw, code, access, ports, sort, bug, compose, blank,
  circuit: pipes("circuit", "dòng điện"), fiber: pipes("fiber", "dữ liệu"), coolant: pipes("coolant", "chất làm mát"),
  sync: wave("tín hiệu"), energy: wave("sóng năng lượng"),
  camera: aim("camera", "Điều khiển camera: đưa mục tiêu vào giữa khung và chỉnh cho nét."), scope: aim("scope", "Hiệu chỉnh kính: đưa mẫu vào tâm và chỉnh cho nét."),
  traffic: lanes("Chia các luồng dữ liệu để không đường truyền nào quá tải.", ["Video", "Sao lưu", "Thư điện tử", "Camera", "Cập nhật", "Thoại", "Web", "Máy in", "Đồng bộ"], "Đường", "Mb/s"),
  crates: lanes("Xếp hàng lên xe để không xe nào quá tải.", ["Nước uống", "Pin dự phòng", "Túi cứu thương", "Đạn", "Dây cáp", "Thức ăn", "Đèn pin", "Áo giáp", "Dụng cụ"], "Xe", "kg"),
  shifts: lanes("Chia công việc để không trạm vận hành nào quá tải.", ["Xem camera", "Trực cửa", "Ghi nhật ký", "Báo động", "Tuần tra", "Điện thoại", "Thang máy", "Kiểm thẻ", "Đèn khẩn cấp"], "Trạm", "việc"),
  startUp: steps("Xếp các bước khởi động lại máy phát.", ["Ngắt tải khỏi máy phát", "Kiểm tra nhiên liệu và dầu", "Khởi động động cơ", "Chờ điện áp ổn định", "Đóng tải trở lại"], "Không bao giờ khởi động khi còn tải."),
  restore: steps("Xếp các bước khôi phục cơ sở dữ liệu.", ["Dừng ghi vào cơ sở dữ liệu", "Nạp bản sao lưu gần nhất", "Chạy lại nhật ký giao dịch", "Kiểm tra dữ liệu", "Mở lại cho người dùng"], "Nhật ký bổ sung những gì xảy ra sau bản sao lưu."),
  rebuild: steps("Xếp các bước thiết lập lại tường lửa.", ["Sao lưu cấu hình cũ", "Xóa quy tắc lạ", "Thêm quy tắc cho phép", "Thêm quy tắc chặn mọi thứ còn lại", "Bật ghi nhật ký và thử lại"], "Quy tắc chặn tất cả luôn đứng sau quy tắc cho phép."),
  sample: steps("Xếp các bước lấy mẫu từ Boss.", ["Đeo găng và kính bảo hộ", "Khử trùng dụng cụ", "Lấy mẫu", "Dán nhãn mẫu", "Cất mẫu vào tủ lạnh"], "Bảo vệ người trước, rồi tới dụng cụ, rồi tới mẫu."),
  firstAid: steps("Xếp các bước chuẩn bị túi cứu thương.", ["Rửa tay", "Kiểm tra hạn dùng", "Xếp băng gạc và thuốc", "Niêm phong túi", "Ghi ngày chuẩn bị"], "Tay sạch trước khi chạm vào đồ y tế."),
  arming: steps("Xếp các bước kiểm tra vũ khí trước khi phát.", ["Tháo hộp đạn", "Kiểm tra nòng trống", "Lau và tra dầu", "Lắp lại hộp đạn", "Khóa an toàn"], "Lúc nào cũng lấy đạn ra trước tiên."),
} satisfies Record<string, (rng: Rng, level: 0 | 1 | 2) => Question>;
export type Minigame = keyof typeof minigames;
