import { awakenedAbout, awakenedSkills, duties, goals, matchConfig, professions, rewards, systemIds, systemStates, systems, zoneAt, type GameMap, type MatchState, type ProfessionId } from "@its/shared";
import type { HudStore } from "../game/hudStore.ts";
import { useGame } from "./hud/hooks.ts";
import { SYSTEM_ICON, Sign } from "./hud/icons.tsx";
import { MapView } from "./MapView.tsx";
import { LAYER, noteText, ownSkill } from "./skills.ts";
import { difficultyText, kindText, workText } from "./text.ts";

/** What a spy has to do next about the cell. Only here, because the HUD of a spy must look like everyone's. */
function plan({ door, power, security }: MatchState["containment"]): string {
  if (door === "opening") return "Giữ cho hai lớp không được khôi phục tới khi cửa mở.";
  if (door === "ready") return "Hai lớp đã bị phá. Tới cửa phòng giam và nhấn E.";
  return !power.intact && !security.intact ? "Hai lớp đã bị phá. Giữ như vậy và chờ ở cửa phòng giam." : "Phá thiết bị Nguồn điện và An ninh, rồi mở cửa phòng giam. Nhấn R để phá hoại.";
}

/** Shown while Tab is held. */
export function InfoPanel({ hud, map, match, profession, names }: { hud: HudStore; map: GameMap; match: MatchState; profession: ProfessionId | null; names: ReadonlyMap<number, string> }) {
  const seen = useGame(hud, (s) => s.seen);
  return (
    <aside className="info">
      <div>
        <MapView hud={hud} map={map} match={match} />
        <ul className="tasks">
          {match.tasks.map((t) => (
            <li key={t.id} className={t.step >= t.steps ? "done" : ""}>
              <i className={t.kind} />
              <span>{t.title}<small>{kindText[t.kind]} · {difficultyText[t.difficulty]} ({matchConfig.tasks.points[t.difficulty]} điểm) · {map.stations[t.station]!.name}, {zoneAt(map, map.stations[t.station]!.pos.x, map.stations[t.station]!.pos.z)?.name}</small>{t.kind === "main" && t.goal && <small>{goals[t.goal].name}</small>}{t.reward && <small className="gift">Phần thưởng: {rewards[t.reward].about}</small>}{t.step < t.steps && t.work !== "answer" && <small className="todo">{workText(t, map)}</small>}{t.hint && t.step < t.steps && <small className="good">Gợi ý: {t.hint}</small>}</span>
              <b>{t.step >= t.steps ? "Xong" : `${t.step}/${t.steps}`}</b>
            </li>
          ))}
        </ul>
        {match.edges.length > 0 && <section className="edges" aria-label="Lợi thế khi Boss thoát"><h3>Lợi thế khi Boss thoát</h3>{match.edges.map((e) => <div key={e.goal}><span>{goals[e.goal].edge}</span><i><b style={{ width: `${(e.done / e.total) * 100}%` }} /></i><small>{e.done}/{e.total} điểm. {goals[e.goal].about}</small></div>)}</section>}
      </div>
      <div>
        <ul className="systems" aria-label="Trạng thái hệ thống">{systemIds.map((s) => <li key={s} className={match.systems[s]}><Sign name={SYSTEM_ICON[s]} />{systems[s]}<small>{systemStates[match.systems[s]]}</small></li>)}</ul>
        {profession && <p>Nghề thật của bạn: <strong>{professions[profession].name}</strong></p>}
        {profession && match.skill && <p>{ownSkill(profession, match.role).name}: {ownSkill(profession, match.role).about}</p>}
        {match.duty.id && <p>Role: <strong>{duties[match.duty.id].name}</strong>. {duties[match.duty.id].about}{match.role === "spy" && duties[match.duty.id].awakened && ` ${duties[match.duty.id].awakened}`}</p>}
        <p>{match.role === "spy" ? "Bạn là Gián điệp. Hãy thả Boss trước khi phe thường xong nhiệm vụ chính, rồi giúp nó hạ hết phe thường." : "Bạn thuộc phe thường. Khi Boss còn bị nhốt: xong mọi nhiệm vụ chính là thắng. Khi Boss đã thoát: phải tiêu diệt nó và còn ít nhất một người."}</p>
        {match.awakened && <p className="awakened"><strong>Đã thức tỉnh.</strong> {awakenedAbout} {awakenedSkills[match.awakened.profession].name} (X): {awakenedSkills[match.awakened.profession].about}</p>}
        {match.role === "spy" && match.phase === "infiltration" && <p className="plan"><strong>Việc cần làm: </strong>{plan(match.containment)}</p>}
        {match.role === "crew" && seen.map((p) => <p key={p} className="bad"><strong>Đã gặp: {awakenedSkills[p].name}.</strong> Cách chống: {awakenedSkills[p].counter}</p>)}
        {match.spies.length > 0 && <p>{match.role === "spy" ? "Gián điệp khác" : "Gián điệp"}: {match.spies.map((s) => `${names.get(s.slot) ?? "?"}${s.profession ? ` (${professions[s.profession].name})` : ""}`).join(", ")}</p>}
        {(!match.power.main || match.power.off.length > 0) && <p className="bad">Mất điện: {match.power.main ? map.zones.filter((z) => match.power.off.includes(z.id)).map((z) => z.name).join(", ") : "toàn bộ. Bật lại ở cầu dao tổng, Phòng kỹ thuật"}</p>}
        {match.broken.length > 0 && <p className="bad">Cần sửa: {match.broken.map((b) => map.stations[b]!.name).join(", ")}</p>}
        {match.offline.length > 0 && <p className="bad">Mất kết nối mạng: {match.offline.map((b) => map.stations[b]!.name).join(", ")}{match.severed.length > 0 && `. Giữ E ở một trạm bất kỳ để nối lại: ${map.zones.filter((z) => match.severed.includes(z.id)).map((z) => z.name).join(", ")}`}</p>}
        {match.locked.length > 0 && <p>Đang có khóa: {match.locked.map((b) => map.stations[b]!.name).join(", ")}</p>}
        {!match.boss.released && <p>Phòng giam: {(["power", "security"] as const).map((l) => `${LAYER[l]} ${match.containment[l].intact ? "còn giữ" : "đã bị phá"} (hỏng ${match.containment[l].out}/${match.containment[l].needed})`).join(", ")}. Thiết bị của hai lớp có dấu vàng trên bản đồ.</p>}
        <p>{match.boss.released ? "Boss đã thoát ra." : "Boss chưa được thả."} Giáp Boss còn chặn {Math.round(match.boss.armor * 100)}% sát thương.</p>
        {match.notes.length > 0 && <section aria-label="Ghi chú của bạn"><strong>Ghi chú của bạn</strong><ol className="notes">{match.notes.slice(-6).reverse().map((n) => <li key={n.id}>{noteText(n, map, (s) => names.get(s) ?? "Người đã rời")}</li>)}</ol></section>}
        <p className="legend"><i className="camera" />Camera và màn hình giám sát</p>
        {match.duty.id === "supply" && <p className="legend"><i className="item" />Vật phẩm, linh kiện <i className="item weapon" />Vũ khí gần bạn</p>}
      </div>
    </aside>
  );
}
