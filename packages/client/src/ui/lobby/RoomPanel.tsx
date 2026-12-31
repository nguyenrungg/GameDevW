import { useState } from "react";
import { bossPowers, matchConfig, roomConfig, type BossPower, type RoomView } from "@its/shared";
import type { NetClient } from "../../net/NetClient.ts";
import { Modal } from "../menu/Modal.tsx";
import { BOSS_POWER, spiesText } from "../text.ts";
import type { Send } from "./LobbyHud.tsx";

const power = (p: BossPower) => `${BOSS_POWER[p]} (máu ×${matchConfig.boss.power[p].toLocaleString("vi-VN")})`;

/** The host changes the settings here. Everyone else reads them. */
export function RoomPanel({ net, room, host, send, onClose }: { net: NetClient; room: RoomView; host: boolean; send: Send; onClose(): void }) {
  const [message, setMessage] = useState("");
  const edit = host && room.phase === "lobby", present = room.players.filter((p) => p.connected).length, most = matchConfig.spy.max(present);
  const set = (s: { spies?: number | null; bossPower?: BossPower }) => void send(net.request("room:settings", s)).then(setMessage);
  return (
    <Modal title="Cấu hình phòng" icon="bars" onClose={onClose}>
      {edit ? (
        <>
          <label className="pick">
            <span>Số Gián điệp</span>
            <select value={room.spies ?? ""} onChange={(e) => set({ spies: e.target.value ? Number(e.target.value) : null })}>
              <option value="">Tự động ({matchConfig.spy.count(present)})</option>
              {[1, 2, 3].map((n) => <option key={n} value={n} disabled={n > most}>{n} người{n > most && ` (cần từ ${n * 3 + 1} người chơi)`}</option>)}
            </select>
          </label>
          <label className="pick">
            <span>Sức mạnh Boss</span>
            <select value={room.bossPower} onChange={(e) => set({ bossPower: e.target.value as BossPower })}>
              {bossPowers.map((p) => <option key={p} value={p}>{power(p)}</option>)}
            </select>
          </label>
        </>
      ) : <dl className="room-facts"><div><dt>Số Gián điệp</dt><dd>{spiesText(room.spies, present)}</dd></div><div><dt>Sức mạnh Boss</dt><dd>{power(room.bossPower)}</dd></div></dl>}
      <dl className="room-facts">
        <div><dt>Thời lượng</dt><dd>Không giới hạn</dd></div>
        <div><dt>Số người chơi</dt><dd>{room.minPlayers} đến {roomConfig.maxPlayers}</dd></div>
      </dl>
      <p className="note">Trận kết thúc khi xong mọi nhiệm vụ chính, khi Boss bị tiêu diệt, hoặc khi không còn ai đứng vững. Vì vậy không có giờ để chỉnh.</p>
      <p className="note" role="status">{message || (edit ? "Thay đổi có hiệu lực ngay cho cả phòng." : host ? "Đã khóa vì trận sắp bắt đầu hoặc đang diễn ra." : "Chỉ chủ phòng đổi được các mục này.")}</p>
    </Modal>
  );
}
