import { memo } from "react";
import { matchConfig, parts } from "@its/shared";
import type { HudStore } from "../../game/hudStore.ts";
import { shallow, useFlash, useGame } from "./hooks.ts";
import { Sign } from "./icons.tsx";
import { Meter, Pane } from "./parts.tsx";

const STANCE = { stand: "Đứng", sprint: "Chạy nhanh", crouch: "Ngồi", air: "Trên không" } as const;
const WEAK = 35;

/** The own condition, and nobody else's. */
export const PlayerStatus = memo(function PlayerStatus({ hud }: { hud: HudStore }) {
  const s = useGame(hud, ({ me, stamina, exhausted, stance }) => ({ hp: me?.hp ?? null, max: me?.maxHp ?? matchConfig.maxHp, shield: me?.shield ?? 0, part: me?.part ?? null, tracked: me?.tracked ?? false, weakened: me?.weakened ?? false, stamina: Math.round(stamina * 50) / 50, exhausted, stance }), shallow);
  const gone = useFlash(s.hp, 450), { hp } = s;
  return (
    <div className="status">
      {s.tracked && <p className="notice"><Sign name="eye" />Bạn đang bị theo dõi vị trí. Ngồi xuống hoặc ra khỏi tầm camera.</p>}
      {s.weakened && <p className="notice"><Sign name="field" />Bạn đang trong vùng suy yếu. Hãy bước ra ngoài.</p>}
      {s.part && <p className="carried"><Sign name="part" /><span>Đang mang: {parts[s.part].name}</span></p>}
      <Pane className={`vitals${hp !== null && hp <= WEAK ? " weak" : ""}${gone ? " changed" : ""}`} label="Trạng thái của bạn">
        {hp !== null && <div className="vital"><Sign name="health" /><Meter label="Máu" value={hp / s.max} tone={hp <= WEAK ? "enemy" : "health"} lag /><b>{hp}<small>/{s.max}</small></b></div>}
        {s.shield > 0 && <div className="vital thin"><Sign name="barrier" /><Meter label="Lá chắn" value={s.shield / matchConfig.awakening.skills.security.self} tone="shield" /><b>{s.shield}</b></div>}
        <div className="vital thin"><Sign name="run" /><Meter label="Thể lực" value={s.stamina} tone={s.exhausted ? "enemy" : "stamina"} /><b className="word">{s.exhausted ? "Kiệt sức" : STANCE[s.stance]}</b></div>
      </Pane>
    </div>
  );
});
