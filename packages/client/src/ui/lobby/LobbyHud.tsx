import { useCallback, useEffect, useMemo, useState } from "react";
import { roomConfig, type PlayerView, type RoomView } from "@its/shared";
import type { GameClient } from "../../game/GameClient.ts";
import type { HallPanel, HudStore } from "../../game/hudStore.ts";
import type { NetClient, NetState, RequestError } from "../../net/NetClient.ts";
import type { Settings } from "../../settings.ts";
import { ChatBox } from "../hud/ChatBox.tsx";
import { Stats } from "../hud/Hud.tsx";
import { clock, useGame, useSeconds } from "../hud/hooks.ts";
import { Sign, type HudIcon } from "../hud/icons.tsx";
import { Key, Pane, WithKeys } from "../hud/parts.tsx";
import { SettingsModal } from "../menu/SettingsModal.tsx";
import { errorText } from "../text.ts";
import { DutyPanel } from "./DutyPanel.tsx";
import { PlayersPanel } from "./PlayersPanel.tsx";
import { ProfessionPanel } from "./ProfessionPanel.tsx";
import { RoomPanel } from "./RoomPanel.tsx";
import "./lobby.css";

const MENU: [HallPanel, HudIcon, string][] = [["options", "gear", "Cài đặt"], ["profession", "badge", "Chọn nghề"], ["duty", "role", "Role"], ["settings", "list", "Cấu hình phòng"], ["players", "people", "Người chơi"]];
const hold = (e: React.MouseEvent) => e.preventDefault(); // without focus on a button, Space and Enter keep their meaning in the hall
export type Send = (request: Promise<RequestError | null>) => Promise<string>;
const send: Send = async (request) => { const failed = await request; return failed ? errorText[failed] : ""; };

/** What still keeps the match from starting, or null. The server checks the same again. */
export function missingFor(room: RoomView): string | null {
  const present = room.players.filter((p) => p.connected), few = room.minPlayers - present.length;
  if (few > 0) return `Cần thêm ${few} người để bắt đầu.`;
  const slow = present.filter((p) => !p.ready && p.id !== room.hostId);
  if (!slow.length) return null;
  const names = slow.slice(0, 3).map((p) => p.name).join(", ");
  return `Đang chờ ${slow.length} người sẵn sàng: ${names}${slow.length > 3 ? "…" : ""}`;
}

interface Props { client: GameClient | null; hud: HudStore; net: NetClient; state: NetState; room: RoomView; me: PlayerView; settings: Settings; onSettings(next: Settings): void }

/** The hall seen by whoever waits in it: small clusters at the edges, and panels only when asked for. */
export function LobbyHud({ client, hud, net, state, room, me, settings, onSettings }: Props) {
  const panel = useGame(hud, (s) => s.hallPanel), ready = useGame(hud, (s) => s.hallReady);
  const [message, setMessage] = useState("");
  const host = room.hostId === me.id, waiting = room.phase === "lobby", counting = room.phase === "countdown" && me.inMatch;
  // Only this player is told that their own role is missing. The others see "not ready" and no reason.
  const undecided = waiting && room.myDuty !== null && room.myDuty.chosen === null;
  const missing = missingFor(room), offline = state.status === "offline";
  const names = useMemo(() => new Map(room.players.map((p) => [p.slot, p.name])), [room]);
  const close = useCallback(() => hud.set({ hallPanel: null }), [hud]);

  useEffect(() => { client?.walkHall(panel === null); }, [client, panel]);
  const act = useCallback(async () => {
    if (undecided) { hud.set({ hallPanel: "duty" }); hud.sound("ui-open"); return; }
    if (!waiting || (host && missing !== null)) return;
    hud.sound("click");
    setMessage(await send(host ? net.request("room:start", {}) : net.request("room:ready", { ready: !me.ready })));
  }, [hud, net, waiting, undecided, host, missing, me.ready]);
  useEffect(() => { hud.ready = () => void act(); return () => { hud.ready = () => {}; }; }, [hud, act]);
  useEffect(() => { setMessage(""); }, [room.phase, me.ready, undecided]);

  const hint = message || (counting ? "Cấu hình đã khóa. Mọi người vào trận cùng lúc."
    : !waiting ? "Phòng đang có trận. Bạn sẽ tham gia trận tiếp theo."
    : undecided ? `Hãy chọn và xác nhận Role trước khi ${host ? "bắt đầu" : "sẵn sàng"}.`
    : missing ?? (host ? "Mọi người đã sẵn sàng." : "Đang chờ chủ phòng bắt đầu."));

  return (
    <div className="hud hall">
      {!ready && <div className="hall-cover" role="status"><div className="loader" /><p>Đang vào sảnh…</p></div>}
      <RoomCode code={room.code} />
      <Status room={room} counting={counting} endsAt={state.endsAt} />
      {offline && <div className="offline" role="alert">Mất kết nối. Đang kết nối lại…</div>}
      {settings.showStats && <Stats hud={hud} rtt={state.rtt} />}
      <nav className="hall-menu" aria-label="Menu sảnh">
        {MENU.map(([id, icon, name]) => <button key={id} type="button" aria-label={name} aria-haspopup="dialog" onMouseDown={hold} onClick={() => { hud.set({ hallPanel: id }); hud.sound("ui-open"); }}><Sign name={icon} /><span>{name}</span>
          {id === "duty" && room.myDuty && <span className={room.myDuty.chosen ? "role-mark done" : "role-mark"} title={room.myDuty.chosen ? "Đã chọn Role" : "Chưa chọn Role"}>{room.myDuty.chosen ? <Sign name="check" /> : "!"}</span>}</button>)}
        <button type="button" className="exit" onMouseDown={hold} onClick={() => void net.request("room:leave", {})}><Sign name="door" /><span>Rời phòng</span></button>
      </nav>
      <div className="left"><ChatBox hud={hud} net={net} chat={state.talk} names={names} ghost={false} event="room:chat" place="phòng" /></div>
      <Prompt hud={hud} />
      <div className="go-area">
        <p role="status" className={message ? "refused" : (missing || undecided) && waiting ? "missing" : ""}>{hint}</p>
        {counting && host ? <button type="button" className="go-button stop" onMouseDown={hold} onClick={() => void send(net.request("room:cancel", {})).then(setMessage)}><span>Dừng đếm ngược</span></button>
          : <button type="button" aria-keyshortcuts="F" className={`go-button${me.ready && !host ? " on" : ""}`} disabled={!waiting || offline || undecided || (host && missing !== null)} onMouseDown={hold} onClick={() => void act()}>
            <i aria-hidden="true"><Key>F</Key></i><span>{counting ? "Sắp vào trận" : !waiting ? "Đang chờ trận sau" : host ? "Bắt đầu trận" : me.ready ? "Hủy sẵn sàng" : "Sẵn sàng"}</span>
          </button>}
      </div>
      {counting && state.endsAt !== null && <Final endsAt={state.endsAt} />}
      {panel === "profession" && <ProfessionPanel net={net} room={room} me={me} host={host} send={send} onClose={close} />}
      {panel === "duty" && room.myDuty && <DutyPanel hud={hud} net={net} room={room} me={me} host={host} send={send} onClose={close} />}
      {panel === "settings" && <RoomPanel net={net} room={room} host={host} send={send} onClose={close} />}
      {panel === "players" && <PlayersPanel net={net} room={room} me={me} host={host} send={send} onClose={close} />}
      {panel === "options" && <SettingsModal settings={settings} onChange={onSettings} onClose={close} />}
    </div>
  );
}

function RoomCode({ code }: { code: string }) {
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(""), 6000);
    return () => clearTimeout(t);
  }, [note]);
  const copy = async () => {
    const link = `${location.origin}/?room=${code}`;
    try { await navigator.clipboard.writeText(link); setNote("Đã sao chép liên kết mời."); } catch { setNote(`Hãy gửi liên kết này: ${link}`); }
  };
  return (
    <Pane className="room-code" label="Mã phòng">
      <div className="code"><small>Mã phòng</small><strong>{code}</strong></div>
      <button type="button" className="copy" onMouseDown={hold} onClick={() => void copy()}><Sign name="link" />Sao chép liên kết</button>
      {note && <p role="status">{note}</p>}
    </Pane>
  );
}

function Status({ room, counting, endsAt }: { room: RoomView; counting: boolean; endsAt: number | null }) {
  const all = missingFor(room) === null;
  return (
    <div className="top">
      <div className="hexframe hall-status" role="group" aria-label="Trạng thái phòng">
        <Sign name="people" />
        <div><span>{counting ? "Trận sắp bắt đầu" : room.phase !== "lobby" ? "Phòng đang có trận" : all ? "Mọi người đã sẵn sàng" : "Đang chờ người chơi…"}</span>
          {counting && endsAt !== null ? <b>Bắt đầu sau <Left endsAt={endsAt} /></b> : <b className="count">{room.players.length}/{roomConfig.maxPlayers}</b>}</div>
      </div>
    </div>
  );
}
const Left = ({ endsAt }: { endsAt: number }) => <time>{clock(useSeconds(endsAt))}</time>;

/** The last seconds in large figures. Then the picture goes dark, so that the change of place is not seen as a jump. */
function Final({ endsAt }: { endsAt: number }) {
  const left = useSeconds(endsAt), [delay] = useState(() => Math.max(0, endsAt - performance.now() - 450));
  return <><div className="hall-fade" style={{ animationDelay: `${delay}ms` }} />{left > 0 && <div key={left} className="final" aria-hidden="true">{left}</div>}</>;
}

function Prompt({ hud }: { hud: HudStore }) {
  const { text, locked } = { text: useGame(hud, (s) => s.prompt), locked: useGame(hud, (s) => s.pointerLocked) };
  return (
    <>
      {text && <Pane className="center low"><span><WithKeys text={text} /></span></Pane>}
      <div className="hint">{locked ? "Nhấn Esc để lấy lại con trỏ chuột." : "W A S D để đi, giữ chuột và kéo để xoay camera, nhấp vào sảnh để khóa chuột."}</div>
    </>
  );
}
