import { duties, matchConfig, professions, type ProfessionId, type GameMap, type MatchState, type RoomView } from "@its/shared";
import type { HudStore } from "../../game/hudStore.ts";
import { MapView } from "../MapView.tsx";
import { KEYS } from "../menu/SettingsModal.tsx";
import { DUTY_ICON, SKILL_ICON, Sign } from "./icons.tsx";
import { Key, Pane } from "./parts.tsx";

/** The whole map. */
export function BigMap({ hud, map, match }: { hud: HudStore; map: GameMap; match: MatchState | null }) {
  const cell = match && !match.boss.released;
  return (
    <Pane className="sheet bigmap" label="Bản đồ lớn">
      <header><h2><Sign name="map" />Bản đồ</h2><span><Key>M</Key>đóng</span></header>
      <MapView hud={hud} map={map} match={match} />
      <ul className="key-list">
        <li><i className="k-main" />Nhiệm vụ chính</li><li><i className="k-side" />Nhiệm vụ phụ</li><li><i className="k-personal" />Cá nhân</li>
        {cell && <li><i className="k-device" />Thiết bị phòng giam</li>}
        <li><i className="k-switch" />Cầu dao</li><li><i className="k-broken" />Đang hỏng</li><li><i className="k-meet" />Điểm họp</li><li><i className="k-camera" />Camera</li><li><i className="k-shut" />{cell ? "Khu chưa vào được" : "Cửa đã mở"}</li>
      </ul>
    </Pane>
  );
}

/**
 * Who takes part. Only what anyone may know: the name, the place in the room and the profession they claim. The list
 * must not change when somebody falls, dies or turns out to be a spy.
 */
export function PlayerList({ room, slot }: { room: RoomView; slot: number }) {
  const players = room.players.filter((p) => p.inMatch);
  return (
    <Pane className="sheet people" label="Danh sách người chơi">
      <header><h2><Sign name="people" />Người chơi <small>{players.length} người vào trận</small></h2><span><Key>P</Key>đóng</span></header>
      <ul>{players.map((p) => <li key={p.id}><span className="num">{p.slot + 1}</span><b><bdi>{p.name}</bdi>{p.slot === slot && " (bạn)"}</b><small>{p.claimed ? `Khai là ${professions[p.claimed].name}` : "Chưa khai nghề"}</small>{p.id === room.hostId && <em>Chủ phòng</em>}</li>)}</ul>
      <p className="none">Danh sách này không cho biết ai còn sống. Nghề ở đây do người chơi tự khai.</p>
    </Pane>
  );
}

export function KeyHelp() {
  return (
    <Pane className="sheet keys-help" label="Bảng phím">
      <header><h2><Sign name="help" />Điều khiển</h2><span><Key>F1</Key>đóng</span></header>
      <dl>{KEYS.map(([key, text]) => <div key={key}><dt><Key>{key}</Key></dt><dd>{text}</dd></div>)}</dl>
    </Pane>
  );
}

/** Introduces the player to themself: profession, functional role and side, turned over one after the other. It looks the same for both, so that a glance from the side tells nothing. */
export function RoleCard({ match, profession, names }: { match: MatchState; profession: ProfessionId | null; names: ReadonlyMap<number, string> }) {
  const spy = match.role === "spy", duty = match.duty.id;
  return (
    <Pane className="role-card" label="Nghề, Role và phe của bạn">
      <small>Chỉ mình bạn thấy</small>
      <div className="who">
        {profession && <span><Sign name={SKILL_ICON[profession]} /><small>Nghề</small><b>{professions[profession].name}</b></span>}
        {duty && <span><Sign name={DUTY_ICON[duty]} /><small>Role</small><b>{duties[duty].name}</b></span>}
        <span><Sign name="shield" /><small>Phe</small><b>{spy ? "Gián điệp" : "Phe thường"}</b></span>
      </div>
      <strong>{spy ? "Bạn là Gián điệp" : "Bạn thuộc phe thường"}</strong>
      <p>{spy ? `Phá Nguồn điện và An ninh, rồi mở cửa phòng giam ${matchConfig.boss.name}. Nhấn R để phá hoại. Giao diện của bạn trông giống mọi người; giữ Tab để xem kỹ năng thật.` : "Xong mọi nhiệm vụ chính trước khi Boss thoát ra. Hãy để ý: trong đội có thể có người ngầm phá hoại."}</p>
      {spy && match.spies.length > 0 && <p>Đồng đội: {match.spies.map((s) => names.get(s.slot) ?? "?").join(", ")}</p>}
    </Pane>
  );
}
