import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as Keys, type PointerEvent as Pointer } from "react";
import { createPortal } from "react-dom";
import { pipeFlow, turnPipe, waveAt, type TaskInput } from "@its/shared";

type Mini = Extract<TaskInput, { type: "line" | "net" | "pipes" | "memory" | "wave" | "spot" | "jigsaw" | "code" | "bins" | "aim" }>;
interface Props<T extends Mini["type"]> { input: Extract<Mini, { type: T }>; value: string; onChange(v: string): void; disabled: boolean; tick(): void }

/** The games of the tasks. Every one is made of buttons and sliders, so the keyboard is enough; most can be dragged as well. */
export function MiniGame({ input, ...p }: { input: Mini; value: string; onChange(v: string): void; disabled: boolean; tick(): void }) {
  switch (input.type) {
    case "line": return <Lines input={input} {...p} />;
    case "net": return <Net input={input} {...p} />;
    case "pipes": return <Pipes input={input} {...p} />;
    case "memory": return <Memory input={input} {...p} />;
    case "wave": return <Wave input={input} {...p} />;
    case "spot": return <Spot input={input} {...p} />;
    case "jigsaw": return <Jigsaw input={input} {...p} />;
    case "code": return <Keypad input={input} {...p} />;
    case "bins": return <Bins input={input} {...p} />;
    case "aim": return <Aim input={input} {...p} />;
  }
}

const list = (v: string): number[] => (v ? v.split(",").map(Number) : []);
const toggled = (on: number[], i: number) => (on.includes(i) ? on.filter((x) => x !== i) : [...on, i].sort((a, b) => a - b)).join(",");
/** Lets something drawn act like a button. */
const press = (go: () => void, disabled: boolean) => (disabled ? { "aria-disabled": true } : { tabIndex: 0, onClick: go, onKeyDown: (e: Keys) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } } });

/**
 * Dragging something onto a place. A click without moving stays a click. `start` goes on the thing; places carry `data-drop`.
 * Returns what is held and where, to draw it at the cursor.
 */
function useDrag(drop: (item: number, place: number) => void, disabled: boolean) {
  const [held, setHeld] = useState<{ item: number; x: number; y: number } | null>(null), latest = useRef(drop);
  latest.current = drop;
  const start = (item: number, e: Pointer) => {
    if (disabled || e.button !== 0) return;
    const from = { x: e.clientX, y: e.clientY };
    let moved = false;
    const move = (m: PointerEvent) => { if (moved || Math.hypot(m.clientX - from.x, m.clientY - from.y) > 6) { moved = true; setHeld({ item, x: m.clientX, y: m.clientY }); } };
    const end = (u: PointerEvent) => {
      for (const [n, f] of [["pointermove", move], ["pointerup", end], ["pointercancel", end]] as const) window.removeEventListener(n, f);
      setHeld(null);
      const place = moved && u.type === "pointerup" ? document.elementFromPoint(u.clientX, u.clientY)?.closest<HTMLElement>("[data-drop]")?.dataset["drop"] : undefined;
      if (place !== undefined) latest.current(item, Number(place));
    };
    for (const [n, f] of [["pointermove", move], ["pointerup", end], ["pointercancel", end]] as const) window.addEventListener(n, f);
  };
  return { held, start };
}
const Carried = ({ at, children }: { at: { x: number; y: number }; children: string }) => createPortal(<div className="dragchip" style={{ left: at.x, top: at.y }}>{children}</div>, document.body);

function Lines({ input, value, onChange, disabled, tick }: Props<"line">) {
  return (
    <div className="mini-lines" role="group" aria-label="Các dòng mã">
      {input.lines.map((l, i) => <button key={i} type="button" disabled={disabled} aria-pressed={value === String(i)} aria-label={`Dòng ${i + 1}: ${l.trim()}`} onClick={() => { tick(); onChange(String(i)); }}><i>{i + 1}</i><code>{l}</code></button>)}
    </div>
  );
}

function Net({ input: q, value, onChange, disabled, tick }: Props<"net">) {
  const on = list(value), used = on.reduce((s, l) => s + (q.links[l]?.[2] ?? 0), 0), [from, setFrom] = useState<number | null>(null);
  const lit = new Set([q.from]);
  for (let grew = true; grew;) { grew = false; for (const l of on) { const k = q.links[l]; if (k && lit.has(k[0]) !== lit.has(k[1])) { lit.add(k[0]); lit.add(k[1]); grew = true; } } }
  const flip = (l: number) => { tick(); onChange(toggled(on, l)); };
  // Two nodes one after the other do the same as the line between them.
  const node = (n: number) => {
    if (from === null) { setFrom(n); return; }
    const l = q.links.findIndex(([a, b]) => (a === from && b === n) || (a === n && b === from));
    setFrom(null);
    if (l >= 0) flip(l);
  };
  return (
    <div className="mini-net">
      <svg viewBox="0 0 100 74" role="group" aria-label="Sơ đồ mạng">
        {q.links.map(([a, b, cost], l) => {
          const p = q.nodes[a]!, r = q.nodes[b]!, live = on.includes(l);
          return (
            <g key={l} className={live ? "link on" : "link"} role="button" aria-pressed={live} aria-label={`${p.name} – ${r.name}, ${cost} ${q.unit}`} {...press(() => flip(l), disabled)}>
              <line className="hit" x1={p.x} y1={p.y} x2={r.x} y2={r.y} /><line className="wire" x1={p.x} y1={p.y} x2={r.x} y2={r.y} />
            </g>
          );
        })}
        {q.nodes.map((n, i) => (
          <g key={i} className={`node${n.dead ? " dead" : lit.has(i) ? " lit" : ""}${from === i ? " from" : ""}`} transform={`translate(${n.x} ${n.y})`} onClick={() => !disabled && !n.dead && node(i)}>
            <rect x="-4.6" y="-3.6" width="9.2" height="7.2" rx="1.3" />{n.dead ? <path d="M-2 -2 2 2M2 -2-2 2" /> : <path d="M-2.6 -1.200h5.200M-2.600 1.200h3" />}<text y="7.200" x={n.x < 14 ? -5 : n.x > 86 ? 5 : 0} style={{ textAnchor: n.x < 14 ? "start" : n.x > 86 ? "end" : "middle" }}>{n.name}</text>
          </g>
        ))}
        {q.links.map(([a, b, cost], l) => {
          const p = q.nodes[a]!, r = q.nodes[b]!, part = Math.min(Math.abs(p.x - r.x), Math.abs(p.y - r.y)) < 6 ? 0.5 : 0.34; // slanted lines cross in the middle
          return <g key={`c${l}`} className={on.includes(l) ? "cost on" : "cost"} aria-hidden="true" transform={`translate(${p.x + (r.x - p.x) * part} ${p.y + (r.y - p.y) * part})`} onClick={() => !disabled && flip(l)}><circle r="3" /><text y="1.25">{cost}</text></g>;
        })}
      </svg>
      <p className={used > q.max ? "used bad" : "used"} role="status">{q.mode === "tree" ? "Cáp đã dùng" : "Tổng độ trễ"}: {used}/{q.max} {q.unit}</p>
    </div>
  );
}

const ARMS: [number, string][] = [[1, "M20 20V0"], [2, "M20 20H40"], [4, "M20 20V40"], [8, "M20 20H0"]];
function Pipes({ input: q, value, onChange, disabled, tick }: Props<"pipes">) {
  const turns = q.tiles.map((_, i) => list(value)[i] ?? 0), wet = pipeFlow(q.tiles.map((m, i) => turnPipe(m, turns[i]!)), q.cols, q.from), rows = q.tiles.length / q.cols;
  // Always onwards, so that the fourth turn does not spin back.
  const spin = useRef<number[]>([]);
  if (spin.current.length !== turns.length) spin.current = [...turns];
  spin.current = spin.current.map((s, i) => s + ((turns[i]! - s) % 4 + 4) % 4);
  const row = (t: number) => Math.floor(t / q.cols);
  return (
    <div className={`mini-pipes ${q.skin}`} style={{ "--cols": q.cols, "--rows": rows } as CSSProperties}>
      <div className="ends">{Array.from({ length: rows }, (_, r) => <i key={r} className={r === row(q.from) ? "on" : "none"}>{r === row(q.from) ? "VÀO" : ""}</i>)}</div>
      <div className="tiles" role="group" aria-label="Các ô ống">
        {q.tiles.map((m, i) => (
          <button key={i} type="button" className={wet.has(i) ? "wet" : ""} disabled={disabled} aria-label={`Ô hàng ${row(i) + 1}, cột ${(i % q.cols) + 1}${wet.has(i) ? ", đã thông" : ""}. Bấm để xoay`} onClick={() => { tick(); onChange(turns.map((t, k) => (k === i ? (t + 1) % 4 : t)).join(",")); }}>
            <svg viewBox="0 0 40 40" style={{ transform: `rotate(${spin.current[i]! * 90}deg)` }} aria-hidden="true">{["back", "core"].map((c) => <g key={c} className={c}>{ARMS.filter(([bit]) => m & bit).map(([bit, d]) => <path key={bit} d={d} />)}<circle cx="20" cy="20" r={c === "back" ? 7 : 4} /></g>)}</svg>
          </button>
        ))}
      </div>
      <div className="ends">{Array.from({ length: rows }, (_, r) => { const t = q.to.find((x) => row(x) === r), done = t !== undefined && wet.has(t) && (turnPipe(q.tiles[t]!, turns[t]!) & 2) !== 0; return <i key={r} className={t === undefined ? "none" : done ? "on" : ""}>{t === undefined ? "" : "RA"}</i>; })}</div>
    </div>
  );
}

const PADS = ["#ef4444", "#22c55e", "#3b82f6", "#eab308", "#a855f7", "#e2e8f0"];
function Memory({ input: q, value, onChange, disabled, tick }: Props<"memory">) {
  const given = list(value), [lit, setLit] = useState<number | null>(null), [round, setRound] = useState(0), [playing, setPlaying] = useState(true), sound = useRef(tick);
  sound.current = tick;
  const key = q.show.join();
  useEffect(() => {
    setPlaying(true);
    const timers = q.show.flatMap((p, i) => [setTimeout(() => { setLit(p); sound.current(); }, 500 + i * 620), setTimeout(() => setLit(null), 500 + i * 620 + 420)]);
    timers.push(setTimeout(() => setPlaying(false), 500 + q.show.length * 620));
    return () => { timers.forEach(clearTimeout); setLit(null); };
  }, [key, round]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="mini-memory">
      <p role="status">{playing ? "Hãy nhìn chuỗi đèn…" : `Tới lượt bạn: ${given.length}/${q.show.length}`}</p>
      <div className="pads" role="group" aria-label="Đèn tín hiệu">{q.pads.map((n, i) => <button key={n} type="button" className={lit === i ? "lit" : ""} style={{ "--pad": PADS[i] } as CSSProperties} disabled={disabled || playing || given.length >= q.show.length} onClick={() => { tick(); onChange([...given, i].join(",")); }}>{n}</button>)}</div>
      <div className="dots" aria-hidden="true">{q.show.map((_, i) => <i key={i} style={given[i] === undefined ? {} : { background: PADS[given[i]!] }} />)}</div>
      <div className="tools"><button type="button" className="small" disabled={disabled || playing} onClick={() => { onChange(""); setRound((r) => r + 1); }}>Xem lại chuỗi</button><button type="button" className="small" disabled={disabled || !given.length} onClick={() => onChange("")}>Xóa</button></div>
    </div>
  );
}

const curve = (v: readonly number[], w: number, h: number) => v.map((y, i) => `${((i / (v.length - 1)) * w).toFixed(1)},${(h / 2 - (y / 100) * (h / 2 - 3)).toFixed(1)}`).join(" ");
function Wave({ input: q, value, onChange, disabled }: Props<"wave">) {
  const at = q.dials.map((d, i) => list(value)[i] ?? d.min), top = q.dials[0]!.max;
  const own = Array.from({ length: 121 }, (_, i) => (waveAt(i / 120, at[0]!, at[1]!, at[2] ?? 0) / top) * 100);
  const off = q.target.reduce((s, y, i) => s + Math.abs(y - (waveAt(i / (q.target.length - 1), at[0]!, at[1]!, at[2] ?? 0) / top) * 100), 0) / q.target.length, fit = Math.max(0, Math.round(100 - off * 1.6));
  return (
    <div className="mini-wave">
      <svg viewBox="0 0 300 120" preserveAspectRatio="none" role="img" aria-label={`Hai đường sóng khớp ${fit}%`}><path className="grid" d="M0 30H300M0 60H300M0 90H300M75 0V120M150 0V120M225 0V120" /><polyline className="want" points={curve(q.target, 300, 120)} /><polyline className="own" points={curve(own, 300, 120)} /></svg>
      <div className="fit"><span>Độ khớp</span><i><b style={{ width: `${fit}%` }} /></i><output>{fit}%</output></div>
      {q.dials.map((d, i) => <label key={d.name} className="dial"><span>{d.name}</span><input type="range" min={d.min} max={d.max} step={d.by} value={at[i]} disabled={disabled} onChange={(e) => onChange(at.map((v, k) => (k === i ? Number(e.target.value) : v)).join(","))} /><output>{at[i]}</output></label>)}
    </div>
  );
}

/** Six things a camera may see. */
const THINGS = [
  <path key="0" d="M12 5a3 3 0 1 1 0 6 3 3 0 0 1 0-6ZM5 21c0-5 2-8 7-8s7 3 7 8Z" />, <path key="1" d="M4 8 12 4l8 4v9l-8 4-8-4Zm0 0 8 4 8-4M12 12v9" />, <path key="2" d="M6 21V3h12v18ZM15 12v2" />,
  <path key="3" d="M8 15h8l-1 6H9ZM12 15V9m0 0c-5 0-6-3-6-5 4 0 6 2 6 5Zm0 1c4 0 6-2 6-5-4 0-6 2-6 5Z" />, <path key="4" d="M3 5h18v11H3ZM8 20h8M12 16v4" />, <path key="5" d="M9 15a6 6 0 1 1 6 0v3H9ZM10 21h4" />,
];
const THING_NAMES = ["người", "thùng", "cửa", "cây", "màn hình", "đèn"];
function Spot({ input: q, value, onChange, disabled, tick }: Props<"spot">) {
  const on = list(value), pick = (i: number) => { tick(); onChange(q.pick === 1 ? String(i) : on.includes(i) || on.length < q.pick ? toggled(on, i) : toggled(on.slice(1), i)); };
  const props = (i: number, label: string) => ({ type: "button" as const, disabled, "aria-pressed": on.includes(i), "aria-label": label, onClick: () => pick(i) });
  if (q.view === "bars") {
    const top = Math.max(...q.items.map((x) => x.data[0]!)) * 1.1;
    return <div className="mini-bars" role="group" aria-label="Biểu đồ">{q.items.map((x, i) => <button key={i} {...props(i, `${x.name}: ${x.data[0]}`)}><b>{x.data[0]}</b><i style={{ height: `${(x.data[0]! / top) * 130}px` }} /><small>{x.name}</small></button>)}</div>;
  }
  if (q.view === "waves") return <div className="mini-waves" role="group" aria-label="Các kênh tín hiệu">{q.items.map((x, i) => <button key={i} {...props(i, x.name)}><svg viewBox="0 0 120 44" preserveAspectRatio="none" aria-hidden="true"><polyline points={curve(x.data, 120, 44)} /></svg><small>{x.name}</small></button>)}</div>;
  if (q.view === "meters") {
    return (
      <div className="mini-meters" role="group" aria-label="Linh kiện">
        {q.items.map((x, i) => <button key={i} {...props(i, `${x.name}: ${x.note}`)}><svg viewBox="0 0 40 24" aria-hidden="true"><path d="M4 22a16 16 0 0 1 32 0" /><path className="needle" d="M20 22V8" style={{ transform: `rotate(${Math.max(-80, Math.min(80, (x.data[1]! / x.data[0]! - 1) * 250))}deg)` }} /></svg><span><b>{x.name}</b><small>{x.note}</small></span></button>)}
      </div>
    );
  }
  const cols = Math.round(Math.sqrt(q.items.length)) + (q.items.length === 12 ? 1 : 0), sign = (n: number) => <svg viewBox="0 0 24 24" aria-hidden="true">{THINGS[n]}</svg>;
  return (
    <div className="mini-frames">
      <figure><div className="shot" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }} role="img" aria-label={`Ảnh gốc: ${q.items.map((x) => THING_NAMES[x.data[0]!]).join(", ")}`}>{q.items.map((x, i) => <span key={i}>{sign(x.data[0]!)}</span>)}</div><figcaption>Ảnh gốc</figcaption></figure>
      <figure><div className="shot now" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }} role="group" aria-label="Ảnh hiện tại">{q.items.map((x, i) => <button key={i} {...props(i, `Ô ${i + 1}: ${THING_NAMES[x.data[1]!]}`)}>{sign(x.data[1]!)}</button>)}</div><figcaption>Hiện tại</figcaption></figure>
    </div>
  );
}

const EDGE = ["#475569", "#f97316", "#22c55e", "#38bdf8", "#eab308", "#c084fc"];
function Jigsaw({ input: q, value, onChange, disabled, tick }: Props<"jigsaw">) {
  const at = q.tiles.map((_, i) => list(value)[i] ?? i), [held, setHeld] = useState<number | null>(null), n = q.tiles.length;
  useEffect(() => setHeld(null), [q]);
  const swap = (a: number, b: number) => { setHeld(null); if (a === b) return; tick(); onChange(at.map((t, i) => (i === a ? at[b] : i === b ? at[a] : t)).join(",")); };
  const drag = useDrag(swap, disabled), rim = (i: number, side: number) => [i < q.cols, i % q.cols === q.cols - 1, i >= n - q.cols, i % q.cols === 0][side]!, next = (i: number, side: number) => i + [-q.cols, 1, q.cols, -1][side]!;
  const fits = (i: number, side: number) => q.tiles[at[i]!]![side] === (rim(i, side) ? 0 : q.tiles[at[next(i, side)]!]![(side + 2) % 4]);
  const text = [[30, 14], [50, 34], [30, 54], [10, 34]] as const, shape = ["M0 0H60L30 30Z", "M60 0V60L30 30Z", "M60 60H0L30 30Z", "M0 60V0L30 30Z"];
  return (
    <div className="mini-jigsaw" role="group" aria-label="Các mảnh dữ liệu" style={{ gridTemplateColumns: `repeat(${q.cols}, 1fr)`, maxWidth: q.cols * 96 }}>
      {at.map((t, i) => (
        <button key={i} type="button" data-drop={i} disabled={disabled} aria-pressed={held === i} className={drag.held?.item === i ? "away" : ""} aria-label={`Chỗ ${i + 1}: trên ${q.tiles[t]![0]}, phải ${q.tiles[t]![1]}, dưới ${q.tiles[t]![2]}, trái ${q.tiles[t]![3]}`}
          onPointerDown={(e) => drag.start(i, e)} onClick={() => (held === null ? setHeld(i) : swap(held, i))}>
          <svg viewBox="0 0 60 60" aria-hidden="true">{q.tiles[t]!.map((mark, s) => <g key={s} className={fits(i, s) ? "fits" : ""}><path d={shape[s]} fill={EDGE[mark]} />{mark > 0 && <text x={text[s]![0]} y={text[s]![1]}>{mark}</text>}</g>)}</svg>
        </button>
      ))}
      {drag.held && <Carried at={drag.held}>{`Mảnh ${drag.held.item + 1}`}</Carried>}
    </div>
  );
}

function Keypad({ input: q, value, onChange, disabled, tick }: Props<"code">) {
  const type = (d: string) => { tick(); if (value.length < q.length) onChange(value + d); };
  return (
    <div className="mini-code">
      <label><input aria-label="Mã khóa" inputMode="numeric" autoComplete="off" maxLength={q.length} value={value} disabled={disabled} placeholder={"•".repeat(q.length)} onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} /></label>
      <div role="group" aria-label="Bàn phím số">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => <button key={d} type="button" disabled={disabled} onClick={() => type(d)}>{d}</button>)}
        <button type="button" disabled={disabled} onClick={() => onChange("")}>Xóa</button><button type="button" disabled={disabled} onClick={() => type("0")}>0</button><button type="button" disabled={disabled} aria-label="Lùi một số" onClick={() => onChange(value.slice(0, -1))}>←</button>
      </div>
    </div>
  );
}

function Bins({ input: q, value, onChange, disabled, tick }: Props<"bins">) {
  const given = value.split(","), to = q.items.map((_, i) => (given[i] ? Number(given[i]) : null)), [held, setHeld] = useState<number | null>(null);
  useEffect(() => setHeld(null), [q]);
  const put = (item: number, bin: number | null) => { tick(); setHeld(null); onChange(to.map((b, i) => (i === item ? bin : b) ?? "").join(",")); };
  const drag = useDrag((item, bin) => put(item, bin < 0 ? null : bin), disabled);
  const chip = (i: number) => (
    <button key={i} type="button" className="chip" data-item={i} disabled={disabled} aria-pressed={held === i} onPointerDown={(e) => drag.start(i, e)}
      onClick={(e) => { e.stopPropagation(); if (to[i] !== null) put(i, null); else setHeld(held === i ? null : i); }}><b>{q.items[i]!.name}</b>{q.items[i]!.note && <small>{q.items[i]!.note}</small>}</button>
  );
  return (
    <div className="mini-bins">
      <div className="waiting" data-drop={-1} role="group" aria-label="Chưa xếp">{to.map((b, i) => (b === null ? chip(i) : null))}{to.every((b) => b !== null) && <p>Đã xếp hết. Bấm một món để lấy ra.</p>}</div>
      <div className="bins" style={{ gridTemplateColumns: `repeat(${q.bins.length}, 1fr)` }}>
        {q.bins.map((b, k) => {
          const load = to.reduce<number>((s, x, i) => s + (x === k ? q.items[i]!.size : 0), 0);
          return (
            <section key={b.name} data-drop={k} className={b.max !== null && load > b.max ? "over" : ""} aria-label={b.name}>
              <button type="button" className="head" disabled={disabled || held === null} aria-label={`Xếp vào ${b.name}`} onClick={() => held !== null && put(held, k)}><b>{b.name}</b>{b.max !== null && <small>{load}/{b.max} {q.unit}</small>}</button>
              {b.max !== null && <i className="level"><b style={{ width: `${Math.min(100, (load / b.max) * 100)}%` }} /></i>}
              {to.map((x, i) => (x === k ? chip(i) : null))}
            </section>
          );
        })}
      </div>
      {drag.held && <Carried at={drag.held}>{q.items[drag.held.item]!.name}</Carried>}
    </div>
  );
}

function Aim({ input: q, value, onChange, disabled }: Props<"aim">) {
  const [x = 50, y = 50, focus = 0] = list(value), box = useRef<HTMLDivElement>(null), at = useRef({ x, y, focus });
  at.current = { x, y, focus };
  const keep = (n: number) => Math.max(0, Math.min(100, Math.round(n))), set = (p: Partial<typeof at.current>) => { const n = { ...at.current, ...p }; onChange([n.x, n.y, n.focus].map(keep).join(",")); };
  const pull = (e: Pointer) => {
    if (disabled || e.button !== 0) return;
    const from = { x: e.clientX, y: e.clientY, ...{ ax: at.current.x, ay: at.current.y } }, w = box.current!.clientWidth, h = box.current!.clientHeight;
    const move = (m: PointerEvent) => set({ x: from.ax - ((m.clientX - from.x) / w) * 100, y: from.ay - ((m.clientY - from.y) / h) * 100 });
    const end = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
  };
  const blur = Math.abs(focus - q.target.focus) * 0.14, near = Math.abs(x - q.target.x) <= q.near && Math.abs(y - q.target.y) <= q.near;
  const knob = (name: string, v: number, key: "x" | "y" | "focus") => <label className="dial"><span>{name}</span><input type="range" min={0} max={100} value={v} disabled={disabled} onChange={(e) => set({ [key]: Number(e.target.value) })} /><output>{v}</output></label>;
  return (
    <div className={`mini-aim ${q.skin}`}>
      <div className="lens" ref={box} onPointerDown={pull} aria-hidden="true">
        <svg viewBox="0 0 100 60" preserveAspectRatio="xMidYMid slice" style={{ filter: `blur(${blur.toFixed(1)}px)` }}>
          <g transform={`translate(${-x + 50} ${(-y + 50) * 0.6})`}>
            {q.skin === "camera"
              ? <><rect x="-60" y="-40" width="220" height="140" fill="#1e293b" />{[0, 1, 2, 3, 4, 5, 6].map((i) => <rect key={i} x={i * 24 - 40} y={(i * 37) % 26} width="13" height="38" fill={i % 2 ? "#334155" : "#475569"} />)}<path d="M-60 52H160" stroke="#64748b" strokeWidth="1.500" /></>
              : <><rect x="-60" y="-40" width="220" height="140" fill="#083344" />{[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => <circle key={i} cx={(i * 47) % 130 - 10} cy={(i * 29) % 74 - 6} r={3 + (i % 3) * 2} fill="#155e75" stroke="#22d3ee55" />)}</>}
            <g transform={`translate(${q.target.x} ${q.target.y * 0.6})`}>{q.skin === "camera" ? <><circle r="5.500" fill="#facc15" /><path d="M-2.400 -1.400v1M2.400 -1.400v1M-2.400 1.800h4.800" stroke="#111827" strokeWidth="1.200" /></> : <><circle r="6" fill="#d946ef" stroke="#fdf4ff" strokeWidth=".8" /><circle cx="1.500" cy="-1" r="2" fill="#fdf4ff" /></>}</g>
          </g>
        </svg>
        <i className={near ? "cross on" : "cross"} />
        <small>{blur > 0.8 ? "MỜ" : "NÉT"}{near ? " · ĐÃ BẮT MỤC TIÊU" : ""}</small>
      </div>
      {knob("Ngang", x, "x")}{knob("Dọc", y, "y")}{knob("Lấy nét", focus, "focus")}
    </div>
  );
}
