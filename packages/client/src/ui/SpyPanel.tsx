import { useEffect, useState } from "react";
import { matchConfig, type MatchState, type RoomView, type SpyAction } from "@its/shared";
import type { NetClient, NetState } from "../net/NetClient.ts";
import { LAYER } from "./skills.ts";
import { errorText } from "./text.ts";

interface Props { net: NetClient; state: NetState; match: MatchState; room: RoomView; slot: number; onClose(): void }

/** Sabotage of a spy. The match goes on while it is open. */
export function SpyPanel({ net, state, match, room, slot, onClose }: Props) {
  const targets = room.players.filter((p) => p.inMatch && p.slot !== slot && !match.spies.some((s) => s.slot === p.slot));
  const [target, setTarget] = useState(targets[0]?.slot ?? 0);
  const [message, setMessage] = useState("");
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => { const t = setInterval(() => setNow(performance.now()), 250); return () => clearInterval(t); }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.code === "Escape" || e.code === "KeyR") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  const cell = match.containment;
  const wait = (kind: SpyAction["kind"]) => Math.max(0, Math.ceil((state.matchAt + (kind === "release" ? cell.waitMs : match.sabotage![kind]) - now) / 1000));
  const act = async (a: SpyAction) => {
    const error = await net.request("spy:act", a);
    if (error) setMessage(error === "invalid" ? "Không dùng được lúc này." : error === "no_target" ? "Ở đây không có gì để phá." : error === "too_far" ? (a.kind === "release" ? "Hãy đứng cạnh cửa phòng giam." : "Hãy đứng cạnh một thiết bị.") : error === "used" && a.kind === "release" ? "Cửa đang mở rồi." : errorText[error]);
    else onClose();
  };
  const button = (a: SpyAction, label: string) => (
    <button type="button" className="primary" disabled={wait(a.kind) > 0 || (a.kind === "release" && cell.door !== "ready") || (a.kind === "mark" && !match.boss.released)} onClick={() => void act(a)}>{label}{wait(a.kind) > 0 && ` (${wait(a.kind)} giây)`}</button>
  );
  return (
    <main className="menu spy">
      <h1>Phá hoại</h1>
      <p className="sub">Trận vẫn tiếp tục. {match.phase === "infiltration" ? "Người khác không biết ai đã làm." : "Ai nhìn thấy bạn đều biết bạn là Gián điệp."}</p>
      {!match.boss.released && <>
        {button({ kind: "release" }, "Mở cửa phòng giam")}
        <p className="about">Đã phá {LAYER.power} {cell.power.out}/{cell.power.needed}, {LAYER.security} {cell.security.out}/{cell.security.needed}. Đứng cạnh cửa để mở. Cửa cần {matchConfig.containment.openTime} giây, và dừng lại nếu một lớp được khôi phục.</p>
      </>}
      {button({ kind: "jam" }, "Làm hỏng thiết bị bên cạnh")}
      <p className="about">Thiết bị hỏng sau {matchConfig.spy.jam.delay} giây, để bạn kịp rời đi. Thiết bị của phòng giam có dấu vàng trên bản đồ, và chỉ phải chờ {matchConfig.containment.jamCooldown} giây cho lần phá kế tiếp.</p>
      {button({ kind: "sever" }, "Cắt mạng khu này")}
      <p className="about">Mọi trạm của khu bạn đang đứng mất mạng trong {matchConfig.spy.sever.time} giây, hoặc tới khi có người giữ E để nối lại.</p>
      {button({ kind: "incident" }, "Gây sự cố khẩn cấp")}
      <p className="about">Một trạm ngẫu nhiên báo động. Không ai xử lý trong {matchConfig.spy.incident.time} giây thì trạm đó hỏng.</p>
      {button({ kind: "blackout" }, "Ngắt cầu dao tổng")}
      <p className="about">Mọi thiết bị ngừng cho tới khi có người bật lại cầu dao.</p>
      {button({ kind: "cover" }, "Che camera khu này")}
      <p className="about">Camera của khu bạn đang đứng mất hình trong {matchConfig.spy.cover.time} giây. Chỉ người đang xem mới biết.</p>
      <label>
        Mục tiêu
        <select value={target} onChange={(e) => setTarget(Number(e.target.value))}>{targets.map((p) => <option key={p.slot} value={p.slot}>{p.name}</option>)}</select>
      </label>
      {button({ kind: "mark", slot: target }, "Đánh dấu cho Boss")}
      <p className="about">{match.boss.released ? `Boss biết vị trí gần đúng mỗi ${matchConfig.spy.mark.every} giây, trong ${matchConfig.spy.mark.time} giây.` : "Dùng được khi Boss đã được thả."}</p>
      <p className="message" role="status">{message}</p>
      <button type="button" className="quiet" onClick={onClose}>Đóng (Esc)</button>
    </main>
  );
}
