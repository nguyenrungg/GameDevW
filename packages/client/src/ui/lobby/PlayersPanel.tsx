import { useState } from "react";
import { professions, roomConfig, type PlayerView, type RoomView } from "@its/shared";
import { shirtOf } from "../../game/CharacterRenderer.ts";
import type { NetClient } from "../../net/NetClient.ts";
import { Modal } from "../menu/Modal.tsx";
import type { Send } from "./LobbyHud.tsx";

export function PlayersPanel({ net, room, me, host, send, onClose }: { net: NetClient; room: RoomView; me: PlayerView; host: boolean; send: Send; onClose(): void }) {
  const [message, setMessage] = useState("");
  const tag = (p: PlayerView) => (!p.connected ? "Mất kết nối" : p.inMatch && room.phase !== "countdown" ? "Đang chơi" : p.id === room.hostId ? "Chủ phòng" : p.ready ? "Sẵn sàng" : "Chưa sẵn sàng");
  return (
    <Modal title={`Người chơi ${room.players.length}/${roomConfig.maxPlayers}`} icon="community" onClose={onClose}>
      <ul className="members">
        {room.players.map((p) => (
          <li key={p.id}>
            <i style={{ background: shirtOf(p.slot) }} />
            <span className="name"><bdi>{p.name}{p.id === me.id && " (bạn)"}</bdi><small>{p.claimed ? `Khai là ${professions[p.claimed].name}` : "Chưa khai nghề"}</small></span>
            <span className={`tag${p.connected && (p.ready || p.id === room.hostId) ? " good" : ""}`}>{tag(p)}</span>
            {host && p.id !== me.id && room.phase === "lobby" && <button type="button" aria-label={`Mời ${p.name} ra khỏi phòng`} onClick={() => void send(net.request("room:kick", { playerId: p.id })).then(setMessage)}>Mời ra</button>}
          </li>
        ))}
      </ul>
      {message && <p className="note" role="status">{message}</p>}
    </Modal>
  );
}
