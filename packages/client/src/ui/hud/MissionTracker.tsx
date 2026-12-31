import { memo, useEffect, useRef, useState } from "react";
import { goals, matchConfig, professions, systemIds, systemStates, systems, zoneAt, type GameMap, type MatchState, type TaskView } from "@its/shared";
import type { HudStore } from "../../game/hudStore.ts";
import { LAYER } from "../skills.ts";
import { workText } from "../text.ts";
import { useGame, useSeconds } from "./hooks.ts";
import { STATION_ICON, SYSTEM_ICON, Sign, type HudIcon } from "./icons.tsx";
import { Key, Meter, Pane } from "./parts.tsx";

const SIDE_SHOWN = 3, DONE_SHOWN = 4500;

/** Tasks finished a moment ago, so that finishing one can be seen before it leaves the list. */
function useJustDone(tasks: readonly TaskView[]): ReadonlySet<number> {
  const known = useRef<Set<number> | null>(null);
  const [fresh, setFresh] = useState<ReadonlySet<number>>(new Set());
  const done = tasks.filter((t) => t.step >= t.steps).map((t) => t.id).join();
  useEffect(() => {
    const ids = done ? done.split(",").map(Number) : [], news = known.current ? ids.filter((id) => !known.current!.has(id)) : [];
    known.current = new Set(ids);
    if (!news.length) return;
    setFresh((f) => new Set([...f, ...news]));
    setTimeout(() => setFresh((f) => new Set([...f].filter((id) => !news.includes(id)))), DONE_SHOWN);
  }, [done]);
  return fresh;
}

const placeOf = (t: TaskView, map: GameMap): string => {
  const s = map.stations[t.station]!;
  return `${s.name} · ${zoneAt(map, s.pos.x, s.pos.z)?.name ?? ""}`;
};
const Steps = ({ t }: { t: TaskView }) => <b className="steps">{t.step >= t.steps ? <Sign name="check" /> : `${t.step}/${t.steps}`}</b>;

/** Something that cannot wait, with the seconds that are left. */
function Urgent({ t, map, matchAt }: { t: TaskView; map: GameMap; matchAt: number }) {
  const left = useSeconds(matchAt + (t.leftMs ?? 0));
  return <div className="focus pressing" role="status"><Sign name="alert" /><div><strong>{t.title}</strong><p>{placeOf(t, map)}</p></div><b className="steps">{left} giây</b></div>;
}

function State({ icon, name, bad, tone, children }: { icon: HudIcon; name: string; bad: boolean; tone?: string; children: string }) {
  return <li className={tone ?? (bad ? "bad" : "good")}><Sign name={icon} /><span>{name}: {children}</span></li>;
}

/** Power, the two layers of the cell and its door. Everyone is told the same. */
function Systems({ match, matchAt, map }: { match: MatchState; matchAt: number; map: GameMap }) {
  const c = match.containment, opening = c.door === "opening", cfg = matchConfig.containment, left = useSeconds(opening ? matchAt + c.leftMs : 0);
  // While it opens the bar follows the countdown; a stopped door sinks back, which each new message tells.
  const progress = opening ? Math.max(c.progress, 1 - left / cfg.openTime) : c.progress;
  const off = match.power.off, dark = !match.power.main || off.length > 0;
  return (
    <div className={opening ? "cell alarm" : "cell"}>
      <h3>Trạng thái hệ thống</h3>
      <ul>
        <State icon="grid" name="Lưới điện" bad={!match.power.main || off.length > 0}>{!match.power.main ? "mất điện toàn bộ" : off.length ? `mất điện ${off.length === 1 ? map.zones.find((z) => z.id === off[0])?.name ?? "1 khu" : `${off.length} khu`}` : "bình thường"}</State>
        {systemIds.filter((s) => match.systems[s] !== "normal" && !(s === "power" && dark)).map((s) => <State key={s} icon={SYSTEM_ICON[s]} name={s === "power" ? "Thiết bị điện" : systems[s]} bad tone={match.systems[s] === "restored" ? "good" : match.systems[s] === "repairing" ? "mending" : "bad"}>{systemStates[match.systems[s]]}</State>)}
        {!match.boss.released && (["power", "security"] as const).map((l) => <State key={l} icon={l === "power" ? "power" : "shield"} name={LAYER[l]} bad={!c[l].intact}>{c[l].intact ? `an toàn${c[l].out > 0 ? ` (hỏng ${c[l].out}/${c[l].needed})` : ""}` : "đã bị phá"}</State>)}
        <State icon="door" name="Phòng giam" bad={match.boss.released || c.door !== "locked"}>{match.boss.released ? "đã bị phá" : opening ? `Cửa mở sau ${left} giây` : progress > 0 ? "cửa đang đóng lại" : c.door === "ready" ? "không còn lớp bảo vệ" : "đang khóa"}</State>
      </ul>
      {!match.boss.released && progress > 0 && <Meter label="Tiến độ mở cửa phòng giam" value={progress} tone="enemy" />}
    </div>
  );
}

/** What the crew is told to do. In the first phase spies read the same, so that their screen gives nothing away. */
function goalOf(match: MatchState): string {
  const c = match.containment;
  if (match.phase === "awakening") return match.role === "spy" ? "Giúp Boss hạ hết phe thường. Boss chết thì bạn thua." : "Xong nhiệm vụ không còn đủ để thắng, nhưng vẫn làm giáp Boss yếu đi.";
  if (c.door === "opening") return "Sửa thiết bị của phòng giam ngay để chặn cửa!";
  if (!c.power.intact || !c.security.intact) return "Khôi phục phòng giam, rồi làm tiếp nhiệm vụ.";
  return "Xong mọi nhiệm vụ chính trước khi Boss thoát là thắng. Hãy giữ phòng giam.";
}

export const MissionTracker = memo(function MissionTracker({ hud, map, match, matchAt, names }: { hud: HudStore; map: GameMap; match: MatchState; matchAt: number; names: ReadonlyMap<number, string> }) {
  const open = useGame(hud, (s) => s.trackerOpen), fresh = useJustDone(match.tasks);
  const war = match.phase === "awakening", spy = match.role === "spy";
  const main = match.tasks.filter((t) => t.kind === "main"), left = main.filter((t) => t.step < t.steps), done = main.length - left.length;
  // The one just finished stays for a moment; then the one that has been begun, then the first.
  const focus = main.find((t) => fresh.has(t.id)) ?? left.find((t) => t.step > 0) ?? left[0];
  const urgent = match.tasks.filter((t) => t.kind === "urgent" && t.step < t.steps);
  const rest = match.tasks.filter((t) => t !== focus && !urgent.includes(t) && (t.step < t.steps || fresh.has(t.id))).sort((a, b) => Number(fresh.has(b.id)) - Number(fresh.has(a.id)) || Number(b.kind !== "main") - Number(a.kind !== "main"));
  const allies = war && spy ? match.spies.map((s) => `${names.get(s.slot) ?? "?"}${s.profession ? ` (${professions[s.profession].name})` : ""}`) : [];
  return (
    <Pane className={open ? "tracker" : "tracker folded"} label="Nhiệm vụ">
      <header>
        <h2>{war ? "Nhiệm vụ khẩn cấp" : "Nhiệm vụ hiện tại"}</h2>
        <button type="button" aria-expanded={open} aria-label={open ? "Thu gọn nhiệm vụ" : "Mở rộng nhiệm vụ"} onMouseDown={(e) => e.preventDefault()} onClick={() => hud.set({ trackerOpen: !open })}><Sign name="fold" /><Key>T</Key></button>
      </header>
      {urgent.map((t) => <Urgent key={t.id} t={t} map={map} matchAt={matchAt} />)}
      {war && <div className="focus war"><Sign name={spy ? "beam" : "skull"} /><div><strong>{spy ? `Bảo vệ ${matchConfig.boss.name}` : `Tiêu diệt ${matchConfig.boss.name}`}</strong><p className="goal">{goalOf(match)}</p>{allies.length > 0 && <p>Đồng minh: {allies.join(", ")}</p>}</div></div>}
      {!war && focus && (
        <div key={focus.id} className={fresh.has(focus.id) ? "focus done" : "focus"}>
          <Sign name="main" />
          <div><strong>{focus.title}</strong>{focus.goal && <p className="aim">{goals[focus.goal].name}</p>}<p>{fresh.has(focus.id) ? "Đã hoàn thành" : focus.work === "answer" ? placeOf(focus, map) : workText(focus, map)}</p></div>
          <Steps t={focus} />
        </div>
      )}
      <div className="total"><span>Nhiệm vụ chính {done}/{main.length}</span><Meter label="Nhiệm vụ chính đã xong" value={main.length ? done / main.length : 0} /></div>
      <div className="fold"><div>
        {!war && <p className="goal">{goalOf(match)}</p>}
        {rest.length > 0 && <>
          <h3>{war ? "Nhiệm vụ còn lại" : "Nhiệm vụ khác"}</h3>
          <ul className="others">{rest.slice(0, SIDE_SHOWN).map((t) => <li key={t.id} className={`${t.kind}${fresh.has(t.id) ? " done" : ""}`}><Sign name={STATION_ICON[map.stations[t.station]!.kind]} /><span>{t.title}<small>{placeOf(t, map)}</small></span><Steps t={t} /></li>)}</ul>
          {rest.length > SIDE_SHOWN && <p className="more">Còn {rest.length - SIDE_SHOWN} nhiệm vụ nữa. Giữ <Key>Tab</Key> để xem.</p>}
        </>}
        <Systems match={match} matchAt={matchAt} map={map} />
      </div></div>
    </Pane>
  );
});
