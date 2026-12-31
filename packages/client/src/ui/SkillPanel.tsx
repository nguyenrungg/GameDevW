import { useEffect, useState } from "react";
import { awakenedSkills, spySkills, type GameMap, type MatchState } from "@its/shared";
import type { HudStore } from "../game/hudStore.ts";
import type { NetClient } from "../net/NetClient.ts";
import { useGame } from "./hud/hooks.ts";
import { awakenedError, skillError } from "./skills.ts";

/** An awakened network engineer chooses where to go, an operator which zone to take over. The match goes on while it is open. */
export function AwakenPanel({ net, map, match, hud, onClose }: { net: NetClient; map: GameMap; match: MatchState; hud: HudStore; onClose(): void }) {
  const [message, setMessage] = useState("");
  const { profession } = match.awakened!, at = useGame(hud, (s) => s.at);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.code === "Escape" || e.code === "KeyX") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  const choose = async (target: number) => {
    const error = await net.request("awaken:use", { target });
    if (error) setMessage(awakenedError(error, profession));
    else onClose();
  };
  const dark = (x: number, z: number) => !match.power.main || map.zones.some((q) => match.power.off.includes(q.id) && x >= q.minX && x < q.maxX && z >= q.minZ && z < q.maxZ);
  const nodes = map.network.map((id) => map.stations[id]!).map((s) => ({ ...s, far: Math.round(Math.hypot(s.pos.x - at.x, s.pos.z - at.z)), out: match.broken.includes(s.id) ? "Đang hỏng" : dark(s.pos.x, s.pos.z) ? "Mất điện" : match.offline.includes(s.id) ? "Mất kết nối" : null }));
  return (
    <main className="menu spy awaken">
      <h1>{awakenedSkills[profession].name}</h1>
      <p className="sub">{awakenedSkills[profession].about}</p>
      <div className="cameras">
        {profession === "network"
          ? nodes.map((s) => <button key={s.id} type="button" disabled={s.out !== null || s.far < 3} onClick={() => void choose(s.id)}>{s.name}<small>{s.far < 3 ? "Bạn đang ở đây" : s.out ?? `Cách ${s.far} m`}</small></button>)
          : map.cameras.map((c) => { const out = dark(c.pos.x, c.pos.z); return <button key={c.id} type="button" disabled={out} onClick={() => void choose(c.id)}>CAM {c.id + 1}<small>{out ? "Mất điện" : c.name}</small></button>; })}
      </div>
      <p className="message" role="status">{message}</p>
      <button type="button" className="quiet" onClick={onClose}>Đóng (Esc)</button>
    </main>
  );
}

/** An operator among the spies chooses the camera. The match goes on while it is open. */
export function SkillPanel({ net, map, match, onClose }: { net: NetClient; map: GameMap; match: MatchState; onClose(): void }) {
  const [message, setMessage] = useState("");
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.code === "Escape" || e.code === "KeyG") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  const choose = async (camera: number) => {
    const error = await net.request("skill:use", { camera });
    if (error) setMessage(skillError(error, "operator", match.role, match.boss.released));
    else onClose();
  };
  return (
    <main className="menu spy">
      <h1>{spySkills.operator.name}</h1>
      <p className="sub">{spySkills.operator.about}</p>
      <div className="cameras">{map.cameras.map((c) => <button key={c.id} type="button" onClick={() => void choose(c.id)}>CAM {c.id + 1}<small>{c.name}</small></button>)}</div>
      <p className="message" role="status">{message}</p>
      <button type="button" className="quiet" onClick={onClose}>Đóng (Esc)</button>
    </main>
  );
}
