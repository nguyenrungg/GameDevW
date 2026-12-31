import { useEffect, useState } from "react";
import type { RoomView } from "@its/shared";
import still from "../../../../../assets/menu/background/chamber.webp";
import "./lobby.css";

/**
 * Covers the way from the hall to the match. It says who has built the map and nothing else: sides and professions are
 * dealt meanwhile, but the server tells nobody before all begin.
 */
export function MatchLoading({ on, room, progress, mapReady }: { on: boolean; room: RoomView | null; progress: number | null; mapReady: boolean }) {
  const [shown, setShown] = useState(on), [people, setPeople] = useState<{ slot: number; name: string; ok: boolean }[]>([]);
  useEffect(() => { if (on && room) setPeople(room.players.filter((p) => p.inMatch && p.connected).map((p) => ({ slot: p.slot, name: p.name, ok: p.loaded }))); }, [on, room]);
  useEffect(() => {
    if (on) { setShown(true); return; }
    const t = setTimeout(() => setShown(false), 600); // fades out over the match
    return () => clearTimeout(t);
  }, [on]);
  if (!on && !shown) return null;
  const done = people.filter((p) => p.ok).length, part = mapReady ? 1 : (progress ?? 1) * 0.95;
  return (
    <div className={on ? "match-loading" : "match-loading leaving"} role="status" aria-hidden={!on}>
      <img src={still} alt="" />
      <div className="match-loading-box">
        <h2>Đang vào trận</h2>
        <p>{mapReady ? `Đang chờ mọi người: ${done}/${people.length}` : "Đang dựng bản đồ…"}</p>
        <div className="bar"><i style={{ transform: `scaleX(${part})` }} /></div>
        <ul>{people.map((p) => <li key={p.slot} className={p.ok ? "ok" : ""}><i aria-hidden="true" />{p.name}<span className="sr-only">{p.ok ? " đã xong" : " đang tải"}</span></li>)}</ul>
        <small>Trận bắt đầu cùng lúc cho tất cả.</small>
      </div>
    </div>
  );
}
