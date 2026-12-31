import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { parts, type PartId, type TaskInput } from "@its/shared";

type Fix = Extract<TaskInput, { type: "match" | "toggle" | "dials" | "assemble" }>;
const WIRE: Record<string, string> = { "Dây Cam": "#f97316", "Dây Lục": "#22c55e", "Dây Lam": "#3b82f6", "Dây Nâu": "#a16207", "Dây Tím": "#a855f7" };
const ROW = 50; // height of a wire button and its gap

/** Repairs by hand. All of them work with the keyboard as well, because they are made of buttons and sliders. */
export function FixInput({ input, value, onChange, disabled }: { input: Fix; value: string; onChange(v: string): void; disabled: boolean }) {
  if (input.type === "match") return <Wires input={input} value={value} onChange={onChange} disabled={disabled} />;
  if (input.type === "assemble") return <Board input={input} value={value} onChange={onChange} disabled={disabled} />;
  if (input.type === "toggle") {
    const on = new Set(value ? value.split(",").map(Number) : []);
    const sum = [...on].reduce((n, i) => n + (input.items[i]?.value ?? 0), 0);
    const flip = (i: number) => { if (!on.delete(i)) on.add(i); onChange([...on].sort((a, b) => a - b).join(",")); };
    return (
      <>
        <div className="breakers" role="group" aria-label="Cầu dao">
          {input.items.map((x, i) => <button key={x.name} type="button" disabled={disabled} aria-pressed={on.has(i)} onClick={() => flip(i)}><span>{x.name} <small>{x.value} {input.unit}</small></span><b>{on.has(i) ? "BẬT" : "TẮT"}</b></button>)}
        </div>
        <p className={sum === input.target ? "load good" : sum > input.target ? "load bad" : "load"} role="status">Tổng tải: {sum}/{input.target} {input.unit}</p>
      </>
    );
  }
  const at = input.dials.map((d, i) => { const v = value.split(",")[i]; return v ? Number(v) : d.min; });
  return (
    <div>
      {input.dials.map((d, i) => (
        <label key={d.name} className="dial">
          <span>{d.name}</span>
          <input type="range" min={d.min} max={d.max} step={d.by} value={at[i]} disabled={disabled} onChange={(e) => onChange(at.map((v, k) => (k === i ? Number(e.target.value) : v)).join(","))} />
          <output>{at[i]} {d.unit}</output>
        </label>
      ))}
    </div>
  );
}

function Wires({ input, value, onChange, disabled }: { input: Extract<Fix, { type: "match" }>; value: string; onChange(v: string): void; disabled: boolean }) {
  const [held, setHeld] = useState<number | null>(null);
  useEffect(() => setHeld(null), [input]);
  const given = value.split(","), to = input.left.map((_, i) => (given[i] ? Number(given[i]) : null));
  const plug = (port: number) => {
    if (held === null) return;
    onChange(to.map((p, i) => (i === held ? port : p === port ? null : p)).map((p) => p ?? "").join(",")); // one wire in each
    setHeld(null);
  };
  const colour = (i: number) => WIRE[input.left[i]!] ?? "#e2e8f0";
  return (
    <div className="wires">
      <div role="group" aria-label="Dây">{input.left.map((l, i) => <button key={l} type="button" disabled={disabled} aria-pressed={held === i} onClick={() => setHeld(i)}><i style={{ background: colour(i) }} />{l}</button>)}</div>
      <svg height={ROW * input.left.length - 8} viewBox={`0 0 100 ${ROW * input.left.length - 8}`} preserveAspectRatio="none" aria-hidden="true">
        {to.map((p, i) => p !== null && <line key={i} x1={0} y1={i * ROW + 21} x2={100} y2={p * ROW + 21} stroke={colour(i)} strokeWidth={5} vectorEffect="non-scaling-stroke" />)}
      </svg>
      <div role="group" aria-label="Cổng">{input.right.map((r, k) => { const i = to.indexOf(k); return <button key={r} type="button" disabled={disabled} onClick={() => plug(k)}>{i >= 0 && <i style={{ background: colour(i) }} />}{r}{i >= 0 && <span className="sr-only"> đã nối {input.left[i]}</span>}</button>; })}</div>
    </div>
  );
}

const ICON: Record<PartId, ReactNode> = {
  ram: <><rect x="2" y="13" width="44" height="17" rx="2" fill="#15803d" />{[6, 15, 24, 33].map((x) => <rect key={x} x={x} y="17" width="7" height="8" fill="#0b1220" />)}<path d="M4 32h40" stroke="#facc15" strokeWidth="4" strokeDasharray="3 2" /></>,
  disk: <><rect x="7" y="4" width="34" height="40" rx="3" fill="#94a3b8" /><circle cx="24" cy="20" r="12" fill="#e2e8f0" /><circle cx="24" cy="20" r="4" fill="#475569" /><path d="M34 38 25 22" stroke="#334155" strokeWidth="3" /></>,
  fan: <><rect x="4" y="4" width="40" height="40" rx="5" fill="#334155" />{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="24" cy="14" rx="5.5" ry="8" fill="#38bdf8" transform={`rotate(${a} 24 24)`} />)}<circle cx="24" cy="24" r="5" fill="#e2e8f0" /></>,
  cable: <><path d="M8 40C2 10 40 44 36 18" fill="none" stroke="#f97316" strokeWidth="5" /><rect x="29" y="6" width="14" height="14" rx="2" fill="#e2e8f0" /><path d="M32 6v5m4-5v5m4-5v5" stroke="#ca8a04" strokeWidth="2" /></>,
  cell: <><rect x="6" y="12" width="36" height="30" rx="3" fill="#1f2937" stroke="#64748b" /><rect x="6" y="20" width="36" height="12" fill="#22c55e" /><rect x="12" y="6" width="7" height="6" fill="#ef4444" /><rect x="29" y="6" width="7" height="6" fill="#e2e8f0" /></>,
  board: <><rect x="4" y="8" width="40" height="30" rx="2" fill="#0f766e" /><rect x="12" y="14" width="14" height="14" fill="#cbd5e1" /><path d="M31 13v18m6-18v18" stroke="#0b1220" strokeWidth="3" /><path d="M10 40h22" stroke="#facc15" strokeWidth="4" strokeDasharray="3 2" /></>,
};
const Icon = ({ id }: { id: PartId }) => <svg viewBox="0 0 48 48" aria-hidden="true">{ICON[id]}</svg>;

/** Parts are dragged onto the board, or chosen and then put into a slot with two clicks or keys. */
function Board({ input, value, onChange, disabled }: { input: Extract<Fix, { type: "assemble" }>; value: string; onChange(v: string): void; disabled: boolean }) {
  const [held, setHeld] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => { setHeld(null); setDrag(null); }, [input]);
  const placed = value ? value.split(",").map((v) => v.split("-").map(Number) as [number, number]) : [];
  const write = (list: [number, number][]) => onChange(list.map((p) => p.join("-")).join(","));
  const put = (part: number, slot: number) => { write([...placed.filter(([p, s]) => p !== part && s !== slot), [part, slot]]); setHeld(null); };
  const latest = useRef(put);
  latest.current = put;
  const start = (part: number, e: ReactPointerEvent) => {
    if (disabled || e.button !== 0) return;
    e.preventDefault(); // no text selection
    const from = { x: e.clientX, y: e.clientY };
    let moved = false;
    const move = (m: PointerEvent) => { if (moved || Math.hypot(m.clientX - from.x, m.clientY - from.y) > 6) { moved = true; setHeld(part); setDrag({ x: m.clientX, y: m.clientY }); } };
    const end = (u: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      setDrag(null);
      if (!moved) return; // a click, handled as such
      setHeld(null);
      const slot = u.type === "pointerup" ? document.elementFromPoint(u.clientX, u.clientY)?.closest<HTMLElement>("[data-slot]")?.dataset["slot"] : undefined;
      if (slot !== undefined) latest.current(part, Number(slot));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };
  return (
    <div className="assemble">
      <div className="tray" role="group" aria-label="Linh kiện">
        {input.parts.map((p, i) => { const at = placed.findIndex(([x]) => x === i); return (
          <button key={p} type="button" disabled={disabled} aria-pressed={held === i} className={at >= 0 ? "used" : ""} onPointerDown={(e) => start(i, e)} onClick={() => setHeld(held === i ? null : i)}>
            <Icon id={p} /><span>{parts[p].name}{at >= 0 && <small>Đã lắp thứ {at + 1}</small>}</span>
          </button>
        ); })}
      </div>
      <div className="pcb" role="group" aria-label="Bo mạch" style={{ gridTemplateColumns: `repeat(${input.slots.length / 2}, 1fr)` }}>
        {input.slots.map((s, k) => { const at = placed.findIndex(([, x]) => x === k), part = at >= 0 ? input.parts[placed[at]![0]]! : null; return (
          <button key={s.name} type="button" data-slot={k} disabled={disabled} className={part ? "full" : ""} aria-label={part ? `Khe ${s.name}: ${parts[part].name}, lắp thứ ${at + 1}. Bấm để tháo` : `Khe ${s.name}, trống`}
            onClick={() => { if (held !== null) put(held, k); else if (part) write(placed.filter(([, x]) => x !== k)); }}>
            <Icon id={part ?? s.fits} /><b>{s.name}</b>{part && <em>{at + 1}</em>}
          </button>
        ); })}
      </div>
      {/* On the page itself: inside the moved dialog, "fixed" would count from the dialog. */}
      {drag && held !== null && createPortal(<div className="dragged" style={{ left: drag.x, top: drag.y }}><Icon id={input.parts[held]!} /></div>, document.body)}
    </div>
  );
}
