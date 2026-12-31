import { useState } from "react";
import { professionIds, professions, skills, type PlayerView, type ProfessionId, type RoomView } from "@its/shared";
import type { NetClient } from "../../net/NetClient.ts";
import { SKILL_ICON, Sign } from "../hud/icons.tsx";
import { Modal } from "../menu/Modal.tsx";
import type { Send } from "./LobbyHud.tsx";

/** The real profession, which only its owner is told, and what the player says to the others. */
export function ProfessionPanel({ net, room, me, host, send, onClose }: { net: NetClient; room: RoomView; me: PlayerView; host: boolean; send: Send; onClose(): void }) {
  const [message, setMessage] = useState("");
  const locked = room.phase !== "lobby", settled = me.ready && !host;
  const choose = (p: { real?: ProfessionId | null; claimed?: ProfessionId | null }) => void send(net.request("room:profession", p)).then(setMessage);
  return (
    <Modal title="Trạm nghề nghiệp" icon="chip" wide onClose={onClose}>
      <fieldset className="jobs" disabled={locked || settled}>
        <legend>Nghề thật <small>Chỉ bạn nhìn thấy. Người khác không được báo bạn đã chọn gì.</small></legend>
        {[null, ...professionIds].map((id) => (
          <label key={id ?? "any"}>
            <input type="radio" name="real" checked={room.myProfession === id} onChange={() => choose({ real: id })} />
            <Sign name={id ? SKILL_ICON[id] : "help"} />
            <span><b>{id ? professions[id].name : "Ngẫu nhiên"}</b><small>{id ? <><em>{skills[id].name}.</em> {skills[id].about}</> : "Nhận một nghề còn chỗ khi trận bắt đầu."}</small></span>
          </label>
        ))}
      </fieldset>
      <label className="pick">
        <span>Nghề khai với mọi người</span>
        <select value={me.claimed ?? ""} disabled={locked} onChange={(e) => choose({ claimed: (e.target.value || null) as ProfessionId | null })}>
          <option value="">Không khai</option>
          {professionIds.map((id) => <option key={id} value={id}>{professions[id].name}</option>)}
        </select>
      </label>
      <p className="note" role="status">{message || (locked ? "Đã khóa vì trận sắp bắt đầu hoặc đang diễn ra." : settled ? "Bạn đã sẵn sàng nên nghề thật đã khóa. Hủy sẵn sàng để đổi." : "Mỗi nghề có tối đa hai người. Bạn có thể khai khác với nghề thật, hoặc không khai.")}</p>
    </Modal>
  );
}
