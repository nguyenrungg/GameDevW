import { useState, type FormEvent } from "react";
import { roomConfig } from "@its/shared";
import type { NetClient, NetState } from "../../net/NetClient.ts";
import { errorText } from "../text.ts";
import { chosenCharacter } from "./characters.ts";
import { Icon } from "./icons.tsx";
import { MainMenuButton } from "./MainMenuButton.tsx";

interface Props { net: NetClient; state: NetState; name: string; onName(name: string): void; invited: string; onPractice(): void; onBack(): void }

/** Create a room, join one with a code, or walk around alone. */
export function MultiplayerMenu({ net, state, name, onName, invited, onPractice, onBack }: Props) {
  const [code, setCode] = useState(invited);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const online = state.status === "online";

  const go = async (event: "room:create" | "room:join") => {
    if (!name.trim()) return setError("Hãy nhập tên của bạn.");
    setBusy(true);
    setError("");
    const look = chosenCharacter();
    const failed = event === "room:create" ? await net.request(event, { name, look }) : await net.request(event, { name, code, look });
    setBusy(false);
    if (failed) setError(errorText[failed]);
  };
  const join = (e: FormEvent) => {
    e.preventDefault();
    if (code.length !== roomConfig.codeLength) return setError(`Mã phòng gồm ${roomConfig.codeLength} ký tự.`);
    void go("room:join");
  };
  const notice = state.notice === "kicked" ? "Chủ phòng đã mời bạn ra khỏi phòng." : state.notice === "lost" ? "Phòng cũ không còn nữa." : "";
  return (
    <>
      <header className="panel-head"><button type="button" className="line" onClick={onBack}><Icon name="back" />Quay lại</button><h2>Chơi mạng</h2></header>
      <label className="field">Tên của bạn<input value={name} maxLength={roomConfig.nameLength} autoComplete="nickname" autoFocus={!name} onChange={(e) => onName(e.target.value)} /></label>
      <MainMenuButton tone="gold" icon="plus" label="Tạo phòng mới" disabled={!online || busy} onClick={() => void go("room:create")} />
      <p className="or"><span>hoặc vào phòng của bạn bè</span></p>
      <form className="join" onSubmit={join}>
        <label className="field">Mã phòng<input value={code} maxLength={roomConfig.codeLength} autoComplete="off" spellCheck={false} placeholder={"•".repeat(roomConfig.codeLength)} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} /></label>
        <button type="submit" className="line bright" disabled={!online || busy}><Icon name="key" />Vào phòng</button>
      </form>
      <p className="message" role="alert">{error || notice}</p>
      {!online && <p className="message">{state.status === "connecting" ? "Đang kết nối máy chủ…" : "Chưa kết nối được máy chủ. Đang thử lại…"}</p>}
      <button type="button" className="line full" onClick={onPractice}><Icon name="run" />Tập di chuyển một mình</button>
      <p className="note">Phòng từ {roomConfig.minPlayers} đến {roomConfig.maxPlayers} người. Chủ phòng gửi mã hoặc liên kết cho bạn bè.</p>
    </>
  );
}
