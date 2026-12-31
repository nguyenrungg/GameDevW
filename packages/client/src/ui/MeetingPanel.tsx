import { useEffect, useRef, useState, type FormEvent } from "react";
import { matchConfig, professions, type MatchState, type RoomView } from "@its/shared";
import { shirtOf } from "../game/CharacterRenderer.ts";
import type { NetClient, NetState } from "../net/NetClient.ts";
import { Countdown } from "./Countdown.tsx";
import { errorText } from "./text.ts";

interface Props { net: NetClient; state: NetState; match: MatchState; room: RoomView; slot: number }

/** Discussion and secret vote. The match stands still meanwhile. */
export function MeetingPanel({ net, state, match, room, slot }: Props) {
  const m = match.meeting!;
  const [choice, setChoice] = useState<number | "nobody" | null>(null);
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const member = m.canVote, { voted } = m, chat = state.chat.filter((c) => c.at >= state.meetingAt);
  const name = (s: number) => room.players.find((p) => p.slot === s)?.name ?? "Người đã rời";
  useEffect(() => { log.current?.scrollTo(0, log.current.scrollHeight); }, [state.chat]);

  const vote = async (e: FormEvent) => {
    e.preventDefault();
    if (choice === null) return setMessage("Hãy chọn một người, hoặc không loại ai.");
    const error = await net.request("meeting:vote", { slot: choice === "nobody" ? null : choice });
    setMessage(error ? errorText[error] : "");
  };
  const say = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const error = await net.request("match:chat", { text });
    if (error) setMessage(errorText[error]);
    else { setText(""); setMessage(""); }
  };

  return (
    <main className="menu meeting">
      <h1>Họp khẩn</h1>
      <p className="sub">{name(m.by)} gọi họp. Còn <Countdown endsAt={state.matchAt + m.endsInMs} />. Kết thúc sớm khi mọi người đã bỏ phiếu.</p>
      <div className="columns">
        <form onSubmit={(e) => void vote(e)}>
          <fieldset disabled={!member || voted}>
            <legend>Loại ai khỏi trận?</legend>
            {m.members.map((s) => {
              const p = room.players.find((x) => x.slot === s);
              return (
                <label key={s} className="option">
                  <input type="radio" name="vote" checked={choice === s} onChange={() => setChoice(s)} />
                  <i style={{ background: shirtOf(s) }} />
                  <span>{name(s)}{s === slot && " (bạn)"}<small>{p?.claimed ? `Khai là ${professions[p.claimed].name}` : "Chưa khai nghề"}{match.spies.some((x) => x.slot === s) && " · Gián điệp"}</small></span>
                </label>
              );
            })}
            <label className="option"><input type="radio" name="vote" checked={choice === "nobody"} onChange={() => setChoice("nobody")} />Không loại ai</label>
          </fieldset>
          {member && <button type="submit" className="primary" disabled={voted}>{voted ? "Đã bỏ phiếu" : "Bỏ phiếu"}</button>}
        </form>
        <section>
          <div ref={log} className="chat" role="log" aria-label="Thảo luận" tabIndex={0}>
            {chat.length === 0 && <p className="about">Chưa có tin nhắn.</p>}
            {chat.map((c) => <p key={c.id}><b>{name(c.slot)}:</b> {c.text}</p>)}
          </div>
          {member
            ? <form className="say" onSubmit={(e) => void say(e)}><input aria-label="Tin nhắn" placeholder="Nhập tin nhắn" autoComplete="off" maxLength={matchConfig.meeting.chatLength} value={text} onChange={(e) => setText(e.target.value)} /><button type="submit" className="small">Gửi</button></form>
            : <p className="about">Ghost chỉ được xem.</p>}
        </section>
      </div>
      <p className="message" role="status">{message}</p>
    </main>
  );
}
