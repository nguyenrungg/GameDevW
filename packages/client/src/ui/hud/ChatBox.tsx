import { memo, useEffect, useRef, useState, type FormEvent } from "react";
import { matchConfig } from "@its/shared";
import type { HudStore } from "../../game/hudStore.ts";
import type { NetClient, NetState } from "../../net/NetClient.ts";
import { errorText } from "../text.ts";
import { useGame } from "./hooks.ts";
import { Sign } from "./icons.tsx";
import { Key, Pane } from "./parts.tsx";

const TABS = [["all", "Tất cả"], ["chat", "Trò chuyện"], ["log", "Hệ thống"]] as const;
type Tab = (typeof TABS)[number][0];
const EMOJI = ["👍", "👎", "👋", "🙏", "😂", "😮", "😢", "😡", "🤔", "👀", "⚡", "🔧", "🚪", "🆘", "✅", "❌"];
/** Dims after this long without anything new. */
const QUIET = 9000, SHOWN = 60;

/**
 * Messages of the players and of the game. Everyone's name looks the same: no colour, sign or gap may tell on which
 * side somebody is, or whether they are still alive. Only the living can write, and the server makes sure of that.
 */
export const ChatBox = memo(function ChatBox({ hud, net, chat, names, ghost, event = "match:chat", place = "trận" }: { hud: HudStore; net: NetClient; chat: NetState["chat"]; names: ReadonlyMap<number, string>; ghost: boolean; /** Where a message goes. */ event?: "match:chat" | "room:chat"; place?: string }) {
  const open = useGame(hud, (s) => s.chatOpen), feed = useGame(hud, (s) => s.feed);
  const [tab, setTab] = useState<Tab>("all"), [text, setText] = useState(""), [message, setMessage] = useState(""), [faces, setFaces] = useState(false), [quiet, setQuiet] = useState(false), [read, setRead] = useState(0);
  const list = useRef<HTMLDivElement>(null), field = useRef<HTMLInputElement>(null);
  const lines = [
    ...(tab === "log" ? [] : chat.map((c) => ({ key: `c${c.id}`, at: c.at, who: c.name ?? names.get(c.slot) ?? "Người đã rời", text: c.text, tone: "" }))),
    ...(tab === "chat" ? [] : feed.map((f) => ({ key: `f${f.id}`, at: f.at, who: null, text: f.text, tone: f.tone === "info" ? "" : f.tone }))),
  ].sort((a, b) => a.at - b.at).slice(-SHOWN);
  const newest = Math.max(chat.at(-1)?.at ?? 0, feed.at(-1)?.at ?? 0), unread = tab === "log" && (chat.at(-1)?.id ?? -1) >= read;

  useEffect(() => { list.current?.scrollTo(0, list.current.scrollHeight); }, [newest, tab, open]);
  useEffect(() => {
    setQuiet(false);
    if (open) return;
    const t = setTimeout(() => setQuiet(true), QUIET);
    return () => clearTimeout(t);
  }, [newest, open]);
  useEffect(() => { if (tab !== "log") setRead((chat.at(-1)?.id ?? -1) + 1); }, [chat, tab]);
  useEffect(() => { if (open) field.current?.focus(); else { setFaces(false); setMessage(""); } }, [open]);

  const close = () => hud.set({ chatOpen: false });
  const send = async (e: FormEvent) => {
    e.preventDefault();
    const say = text.trim();
    if (!say) return close();
    const error = await net.request(event, { text: say });
    if (error) { setMessage(errorText[error]); field.current?.focus(); return; }
    setText("");
    close();
  };
  return (
    <Pane className={`chatbox${open ? " open" : ""}${quiet ? " quiet" : ""}`} label="Trò chuyện">
      <div className="tabs" role="tablist">
        {TABS.map(([id, name]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onMouseDown={(e) => e.preventDefault()} onClick={() => setTab(id)}>{name}{id === "chat" && unread && <i className="dot" />}</button>)}
      </div>
      <div ref={list} className="lines" role="log" aria-live="polite" aria-label={`Tin nhắn trong ${place}`}>
        {lines.length === 0 && <p className="none">Chưa có tin nhắn.</p>}
        {lines.map((l) => <p key={l.key} className={l.tone}>{l.who !== null && <b>{l.who}: </b>}{l.text}</p>)}
      </div>
      {ghost ? <p className="write none">Ghost chỉ đọc được, không nhắn được.</p>
        : open ? (
          <form className="write" onSubmit={(e) => void send(e)} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } }}>
            <input ref={field} aria-label="Tin nhắn" placeholder="Nhập tin nhắn, Enter để gửi" autoComplete="off" maxLength={matchConfig.meeting.chatLength} value={text} onChange={(e) => setText(e.target.value)} />
            <button type="button" aria-label="Chọn biểu tượng cảm xúc" aria-expanded={faces} onClick={() => setFaces(!faces)}><Sign name="smile" /></button>
            <button type="submit" className="go" aria-label="Gửi"><Sign name="send" /></button>
          </form>
        ) : <button type="button" className="write closed" onMouseDown={(e) => e.preventDefault()} onClick={() => hud.set({ chatOpen: true })}><Key>Enter</Key>để trò chuyện</button>}
      {open && faces && <div className="faces">{EMOJI.map((f) => <button key={f} type="button" onClick={() => { setText((t) => (t + f).slice(0, matchConfig.meeting.chatLength)); field.current?.focus(); }}>{f}</button>)}</div>}
      {message && <p className="refused" role="status">{message}</p>}
    </Pane>
  );
});
