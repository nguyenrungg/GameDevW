import { memo, useEffect, useRef, type ReactNode } from "react";
import { awakenedSkills, duties, items, matchConfig, weapons, type MatchState, type ProfessionId } from "@its/shared";
import type { HudStore } from "../../game/hudStore.ts";
import { ownSkill } from "../skills.ts";
import { shallow, useFlash, useGame, useSeconds } from "./hooks.ts";
import { AWAKENED_ICON, DUTY_ICON, ITEM_ICON, SKILL_ICON, Sign, WEAPON_ICON, type HudIcon } from "./icons.tsx";

const HEX = "M50 3 91 26.500V73.500L50 97 9 73.500V26.500Z";

interface SlotProps {
  className?: string; icon: HudIcon; keys: string; name: string; tip: ReactNode;
  /** `off`: nothing to use here now. */
  state: "ready" | "waiting" | "active" | "off";
  /** Shown in the middle instead of the sign. */
  count?: number;
  /** Uses left. */
  badge?: string | number | undefined;
  /** 0-1 of the outline. */
  ring?: number;
  /** An outline that fills by itself: how long it takes in all, and how much of that is over. */
  fill?: { whole: number; over: number } | null;
  /** Counts up with each use. */
  used?: number;
}

function Slot({ className = "", icon, keys, name, tip, state, count = 0, badge, ring = 1, fill, used }: SlotProps) {
  const flash = useFlash(used, 500);
  return (
    <div className={`slot ${state}${flash ? " used" : ""} ${className}`} tabIndex={-1}>
      <svg className="hex" viewBox="0 0 100 100" aria-hidden="true">
        <path className="hex-fill" d={HEX} />
        <path className="hex-line" d={HEX} />
        {fill ? <path key={fill.whole} className="hex-ring run" d={HEX} pathLength={1} style={{ animationDuration: `${fill.whole}ms`, animationDelay: `${-fill.over}ms` }} />
          : <path className="hex-ring" d={HEX} pathLength={1} style={{ strokeDashoffset: 1 - ring }} />}
      </svg>
      {count > 0 ? <b className="count">{count}</b> : <Sign name={icon} />}
      {badge !== undefined && <span className="uses">{badge}</span>}
      <kbd className="cap">{keys}</kbd>
      <span className="slot-name">{name}</span>
      <div className="tip" role="tooltip"><strong>{name}</strong>{tip}</div>
    </div>
  );
}

/** Says once that something works again. */
function useReadySound(hud: HudStore, ready: boolean): void {
  const before = useRef(ready);
  useEffect(() => {
    if (ready && !before.current) hud.sound("skill-ready");
    before.current = ready;
  }, [hud, ready]);
}

/** The skill of the own profession. In the first phase spies read the name the crew knows: the real one is under Tab. */
function Skill({ hud, match, matchAt, profession }: { hud: HudStore; match: MatchState; matchAt: number; profession: ProfessionId }) {
  const s = match.skill!, text = ownSkill(profession, match.phase === "awakening" ? match.role : "crew"), target = useGame(hud, (g) => g.skillTarget);
  const wait = useSeconds(matchAt + s.readyInMs), active = useSeconds(matchAt + s.activeMs), whole = matchConfig.skills[profession].cooldown * 1000;
  const ready = wait === 0 && s.charges > 0;
  useReadySound(hud, ready);
  const says = s.armed ? "Đang chờ lần phá kế tiếp" : active > 0 ? `Còn hiệu lực ${active} giây` : s.charges === 0 ? "Đã hết lượt trong trận này" : wait > 0 ? `Dùng lại sau ${wait} giây` : target ? `Sẽ mở: ${target}` : text.about;
  return <Slot className="skill" icon={SKILL_ICON[profession]} keys="G" name={text.name} badge={s.charges} used={s.charges} count={active > 0 ? active : s.charges > 0 ? wait : 0}
    state={active > 0 || s.armed ? "active" : ready ? "ready" : s.charges === 0 ? "off" : "waiting"} fill={wait > 0 && s.charges > 0 ? { whole, over: whole - s.readyInMs } : null} tip={<><span>{says}</span><small>Còn {s.charges} lượt</small></>} />;
}

function Awakened({ hud, match, matchAt }: { hud: HudStore; match: MatchState; matchAt: number }) {
  const a = match.awakened!, text = awakenedSkills[a.profession];
  const wait = useSeconds(matchAt + a.readyInMs), active = useSeconds(matchAt + a.activeMs), casting = useSeconds(matchAt + a.castMs) > 0;
  const whole = matchConfig.awakening.skills[a.profession].cooldown * 1000;
  useReadySound(hud, wait === 0);
  return <Slot className="skill awakened" icon={AWAKENED_ICON[a.profession]} keys="X" name={text.name} used={Number(active > 0 || casting)} count={active > 0 ? active : casting ? 0 : wait}
    state={casting || active > 0 ? "active" : wait > 0 ? "waiting" : "ready"} fill={wait > 0 ? { whole, over: whole - a.readyInMs } : null}
    tip={<span>{casting ? "Đang chuẩn bị. Đừng để trúng đòn" : active > 0 ? `Có hiệu lực ${active} giây` : wait > 0 ? `Dùng lại sau ${wait} giây` : text.about}</span>} />;
}

/** Shown only once the identity of the spies is no secret any more. Before that, R and its waiting times are in the window of sabotage. */
function Sabotage({ match, matchAt }: { match: MatchState; matchAt: number }) {
  const s = match.sabotage!, wait = useSeconds(matchAt + Math.min(s.jam, s.mark, s.blackout, s.cover));
  return <Slot icon="sabotage" keys="R" name="Phá hoại" state={wait > 0 ? "waiting" : "ready"} count={wait} tip={<span>Làm hỏng thiết bị, ngắt điện, che camera hoặc đánh dấu một người cho Boss.</span>} />;
}

export const SkillBar = memo(function SkillBar({ hud, match, matchAt, profession }: { hud: HudStore; match: MatchState | null; matchAt: number; profession: ProfessionId | null }) {
  const g = useGame(hud, ({ me, stamina, exhausted, stance }) => ({ alive: me?.status === "alive", weapon: me?.weapon ?? null, ammo: me?.ammo ?? 0, item: me?.item ?? null, stamina: Math.round(stamina * 50) / 50, exhausted, running: stance === "sprint" }), shallow);
  const duty = match?.duty.id ?? null, detective = duty === "detective", charges = match?.duty.charges ?? 0;
  const gun = g.weapon !== null && weapons[g.weapon].ammo > 0;
  return (
    <div className="gear">
      {g.alive && match && duty && !detective && <p className="duty"><Sign name={DUTY_ICON[duty]} /><span>{duties[duty].name}</span><small>Role của bạn, luôn có tác dụng</small></p>}
      <div className="slots">
        {g.alive && match && <>
          {detective && <Slot className="duty" icon={DUTY_ICON.detective} keys="H" name={duties.detective.name} badge={charges} used={charges} state={charges > 0 ? "ready" : "off"} tip={<span>{charges > 0 ? "Đứng cạnh một người để biết nghề thật" : "Đã dùng"}</span>} />}
          <Slot icon={g.item ? ITEM_ICON[g.item] : "medkit"} keys={g.item === "reviveKit" ? "E" : "Q"} name={g.item ? items[g.item].name : "Chưa có vật phẩm"} used={Number(g.item !== null)} state={g.item ? "ready" : "off"} tip={<span>{g.item ? items[g.item].about : "Nhặt vật phẩm trên bản đồ bằng phím E"}</span>} />
          <Slot icon={g.weapon ? WEAPON_ICON[g.weapon] : "fist"} keys="F" name={g.weapon ? weapons[g.weapon].name : "Chưa có vũ khí"} badge={gun ? g.ammo : undefined} used={gun ? g.ammo : 0} ring={gun ? g.ammo / weapons[g.weapon!].ammo : 1}
            state={g.weapon && (!gun || g.ammo > 0) ? "ready" : "off"} tip={<span>{g.weapon ? `Chuột trái hoặc F để tấn công. Sát thương ${weapons[g.weapon].damage}, tầm ${weapons[g.weapon].range} m` : "Nhặt vũ khí trên bản đồ bằng phím E"}</span>} />
          {match.skill && profession && <Skill hud={hud} match={match} matchAt={matchAt} profession={profession} />}
          {match.awakened && match.sabotage && <Sabotage match={match} matchAt={matchAt} />}
          {match.awakened && <Awakened hud={hud} match={match} matchAt={matchAt} />}
        </>}
        <Slot className="big" icon="run" keys="Shift" name={g.exhausted ? "Kiệt sức" : "Chạy nhanh"} ring={g.stamina} state={g.exhausted ? "waiting" : g.running ? "active" : "ready"} tip={<span>Giữ để chạy. Viền là thể lực còn lại. Tiếng chạy có thể gọi Boss tới.</span>} />
      </div>
    </div>
  );
});
