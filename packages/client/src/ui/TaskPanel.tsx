import { useEffect, useRef, useState, type FormEvent, type PointerEvent as Pointer } from "react";
import { goals, matchConfig, rewards, skills, type MatchState, type RoomView, type TaskInput } from "@its/shared";
import type { NetClient, NetState } from "../net/NetClient.ts";
import { skillError } from "./skills.ts";
import type { HudStore } from "../game/hudStore.ts";
import { FixInput } from "./FixInput.tsx";
import { MiniGame } from "./MiniGame.tsx";
import { blankAnswer, sendText, unfinished } from "./minigames.ts";
import { difficultyText, errorText, kindText } from "./text.ts";

interface Props { net: NetClient; state: NetState; match: MatchState; room: RoomView; slot: number; sound: HudStore["sound"]; onClose(): void }

/** One task. Whoever holds the lock edits; everyone else sees the draft live. */
export function TaskPanel({ net, state, match, room, slot, sound, onClose }: Props) {
  const step = state.task!;
  const task = match.tasks.find((t) => t.id === step.taskId);
  const mine = step.editor === slot;
  const [answer, setAnswer] = useState("");
  const [message, setMessage] = useState("");
  /** The last answer was right or wrong. Counts up, so that the same result twice is shown twice. */
  const [verdict, setVerdict] = useState<{ right: boolean; id: number } | null>(null);
  const [fake, setFake] = useState(false);
  const [wait, setWait] = useState(0);
  const [now, setNow] = useState(() => performance.now());
  const heading = useRef<HTMLHeadingElement>(null);
  const others = match.tasks.filter((t) => t.station === task?.station && t.step < t.steps && t.work === "answer" && t.id !== step.taskId);

  // A new question starts empty; an order question starts with the list as shown.
  const question = `${step.taskId}/${step.step}/${step.prompt}/${JSON.stringify(step.input)}`;
  useEffect(() => { setAnswer(blankAnswer(step.input)); }, [question]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { heading.current?.focus(); }, [step.taskId]);

  // The draft goes to readers at most four times a second.
  const sent = useRef("");
  useEffect(() => {
    if (!mine || answer === sent.current) return;
    const timer = setTimeout(() => {
      sent.current = answer;
      void net.request("task:draft", { taskId: step.taskId, step: step.step, answer });
    }, 250);
    return () => clearTimeout(timer);
  }, [answer, mine, net, step.taskId, step.step]);

  useEffect(() => {
    const left = () => Math.max(0, Math.ceil((state.taskAt + step.waitMs - performance.now()) / 1000));
    setWait(left());
    if (step.waitMs === 0) return;
    const timer = setInterval(() => setWait(left()), 250);
    return () => clearInterval(timer);
  }, [step.waitMs, state.taskAt]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.code === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const missing = unfinished(step.input, answer);
    if (missing) return setMessage(missing);
    const r = await net.submitTask(step.taskId, step.step, answer, fake);
    if (typeof r !== "string") { setVerdict((v) => ({ right: r.correct, id: (v?.id ?? 0) + 1 })); sound(r.correct ? "mini-good" : "mini-bad"); }
    setMessage(typeof r === "string" ? errorText[r] : r.correct ? (fake ? "Đúng, nhưng không tính. Người khác chỉ thấy bạn đang làm." : "Đúng rồi.") : "Chưa đúng. Câu hỏi đã đổi, hãy đọc lại.");
  };
  const open = (taskId: number) => { setMessage(""); void net.request("task:open", { taskId }); };
  // Its skill is used in here, on the task that is open.
  const skill = room.myProfession === "programmer" && match.role === "crew" ? match.skill : null;
  const cooling = skill ? Math.max(0, Math.ceil((state.matchAt + skill.readyInMs - now) / 1000)) : 0;
  useEffect(() => {
    if (cooling === 0) return;
    const timer = setInterval(() => setNow(performance.now()), 500);
    return () => clearInterval(timer);
  }, [cooling === 0]);
  const help = async () => {
    const error = await net.request("skill:use", {});
    setMessage(error ? skillError(error, "programmer", "crew", match.boss.released) : "Cả đội đã thấy gợi ý. Bạn trả lời lại ngay nếu sai.");
  };
  const editor = room.players.find((p) => p.slot === step.editor)?.name;

  return (
    <main className={`menu task game-${step.input.type}`}>
      <button type="button" className="leave" aria-label="Thoát nhiệm vụ" onClick={onClose}>×</button>
      <h1 ref={heading} tabIndex={-1}>{task?.title}</h1>
      <p className="sub">
        {task && <>{kindText[task.kind]} · {difficultyText[task.difficulty]} ({matchConfig.tasks.points[task.difficulty]} điểm) · Bước {step.step + 1}/{task.steps}</>}
      </p>
      {task && <div className="stages" role="progressbar" aria-label="Tiến độ nhiệm vụ" aria-valuemin={0} aria-valuemax={task.steps} aria-valuenow={step.step}>{Array.from({ length: task.steps }, (_, i) => <i key={i} className={i < step.step ? "done" : i === step.step ? "now" : ""} />)}</div>}
      {task?.reward ? <p className="worth">Xong sẽ có: {rewards[task.reward].about}.</p> : task?.goal && task.kind === "main" && <p className="worth">{goals[task.goal].name}. Khi Boss thoát ra: {goals[task.goal].edge.toLowerCase()}.</p>}
      {verdict && <p key={verdict.id} className={verdict.right ? "verdict good-answer" : "verdict bad-answer"} aria-hidden="true">{verdict.right ? "ĐÚNG" : "SAI"}</p>}
      <form onSubmit={(e) => void submit(e)}>
        <p className="prompt">{step.prompt}</p>
        {step.code && <pre>{step.code}</pre>}
        <Answer input={step.input} value={mine ? answer : step.draft} onChange={(v) => { setAnswer(v); setMessage(""); }} disabled={!mine} tick={() => sound("mini-tick")} />
        {step.hint && <p className="hintline">{task?.hint ? "Gợi ý cho mọi người" : "Gợi ý theo nghề của bạn"}: {step.hint}</p>}
        <p className="message" role="status">
          {!mine ? (editor ? `${editor} đang làm. Bạn đang xem.` : "Chưa có ai làm nhiệm vụ này.") : wait > 0 ? `Chờ ${wait} giây để trả lời lại. ${message}` : message}
        </p>
        {mine
          ? <button type="submit" className="primary" disabled={wait > 0}>{sendText(step.input)}</button>
          : <button type="button" className="primary" disabled={step.editor !== null} onClick={() => open(step.taskId)}>Nhận làm</button>}
        {mine && match.role === "spy" && <label className="pretend"><input type="checkbox" checked={fake} onChange={(e) => setFake(e.target.checked)} />Làm giả: đúng cũng không tính. Ai kiểm tra kỹ trạm này sẽ thấy dấu vết.</label>}
      </form>
      {skill && !task?.hint && <button type="button" className="quiet" disabled={cooling > 0 || skill.charges === 0} onClick={() => void help()}>{skills.programmer.name}: mở gợi ý cho cả đội, trả lời lại không phải chờ {skill.charges === 0 ? "(hết lượt)" : cooling > 0 ? `(${cooling} giây)` : `(${skill.charges} lượt)`}</button>}
      {others.map((t) => <button key={t.id} type="button" className="quiet" onClick={() => open(t.id)}>Chuyển sang: {t.title} ({kindText[t.kind]})</button>)}
      <button type="button" className="quiet" onClick={onClose}>Đóng (Esc)</button>
    </main>
  );
}

function Answer({ input, value, onChange, disabled, tick }: { input: TaskInput; value: string; onChange(v: string): void; disabled: boolean; tick(): void }) {
  if (input.type === "number") {
    return (
      <label className="field">
        Câu trả lời
        <input inputMode="numeric" autoComplete="off" maxLength={10} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value.replace(/[^0-9-]/g, ""))} />
      </label>
    );
  }
  if (input.type === "choice") {
    return (
      <fieldset disabled={disabled}>
        <legend>Chọn một câu trả lời</legend>
        {input.options.map((o, i) => (
          <label key={o} className="option">
            <input type="radio" name="answer" checked={value === String(i)} onChange={() => onChange(String(i))} />
            {o}
          </label>
        ))}
      </fieldset>
    );
  }
  if (input.type === "match" || input.type === "toggle" || input.type === "dials" || input.type === "assemble") return <FixInput input={input} value={value} onChange={(v) => { if (input.type !== "dials") tick(); onChange(v); }} disabled={disabled} />;
  if (input.type !== "order") return <MiniGame input={input} value={value} onChange={onChange} disabled={disabled} tick={tick} />;
  return <Order input={input} value={value} onChange={onChange} disabled={disabled} tick={tick} />;
}

/** Lines are dragged up and down, or moved with their arrows. */
function Order({ input, value, onChange, disabled, tick }: { input: Extract<TaskInput, { type: "order" }>; value: string; onChange(v: string): void; disabled: boolean; tick(): void }) {
  const [held, setHeld] = useState<number | null>(null), code = input.items.some((i) => /[;{}]$/.test(i));
  const given = value ? value.split(",").map(Number) : [];
  const order = given.length === input.items.length ? given : input.items.map((_, i) => i);
  const latest = useRef(order);
  latest.current = order;
  const drag = (item: number, e: Pointer) => {
    if (disabled || e.button !== 0 || (e.target as Element).closest("button")) return;
    e.preventDefault();
    setHeld(item);
    const over = (m: PointerEvent) => {
      const at = document.elementFromPoint(m.clientX, m.clientY)?.closest<HTMLElement>("li[data-at]")?.dataset["at"], from = latest.current.indexOf(item);
      if (at === undefined || Number(at) === from) return;
      const next = latest.current.filter((x) => x !== item);
      next.splice(Number(at), 0, item);
      latest.current = next;
      tick();
      onChange(next.join(","));
    };
    const end = () => { setHeld(null); window.removeEventListener("pointermove", over); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end); };
    window.addEventListener("pointermove", over); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
  };
  const move = (at: number, by: number) => {
    tick();
    const next = [...order];
    [next[at], next[at + by]] = [next[at + by]!, next[at]!];
    onChange(next.join(","));
  };
  return (
    <ol className={code ? "order lines" : "order"}>
      {order.map((item, at) => (
        <li key={item} data-at={at} className={held === item ? "held" : ""} onPointerDown={(e) => drag(item, e)}>
          <span>{input.items[item]}</span>
          <button type="button" className="small" disabled={disabled || at === 0} aria-label={`Đưa "${input.items[item]}" lên`} onClick={() => move(at, -1)}>↑</button>
          <button type="button" className="small" disabled={disabled || at === order.length - 1} aria-label={`Đưa "${input.items[item]}" xuống`} onClick={() => move(at, 1)}>↓</button>
        </li>
      ))}
    </ol>
  );
}
