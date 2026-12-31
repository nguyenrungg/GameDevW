import { matchConfig, parts, type BossPower, type Difficulty, type ErrorCode, type GameMap, type TaskKind, type TaskView } from "@its/shared";

export const BOSS_POWER: Record<BossPower, string> = { easy: "Yếu", normal: "Vừa", hard: "Mạnh" };
/** `spies`: what the host asked for. The number that a match of this size allows wins. */
export const spiesText = (spies: number | null, players: number): string => (spies === null ? `Tự động (${matchConfig.spy.count(players)})` : `${Math.min(spies, matchConfig.spy.max(players))} người`);

export const errorText: Record<ErrorCode | "timeout", string> = {
  invalid: "Thông tin chưa hợp lệ. Hãy kiểm tra lại tên và mã phòng.",
  rate_limited: "Bạn thao tác quá nhanh. Hãy chờ một lát rồi thử lại.",
  room_not_found: "Không tìm thấy phòng với mã này.",
  room_full: "Phòng đã đủ 15 người.",
  already_in_room: "Bạn đang ở trong một phòng khác.",
  not_in_room: "Bạn không còn ở trong phòng.",
  not_host: "Chỉ chủ phòng làm được việc này.",
  not_enough_players: "Chưa đủ người để bắt đầu.",
  not_ready: "Vẫn còn người chưa sẵn sàng.",
  wrong_phase: "Không làm được việc này lúc đang có trận.",
  kicked: "Bạn đã bị mời ra khỏi phòng này.",
  server_full: "Máy chủ đã hết chỗ cho phòng mới. Hãy thử lại sau.",
  profession_full: "Nghề này đã có đủ hai người.",
  too_far: "Bạn đứng quá xa trạm.",
  not_editor: "Người khác đang làm nhiệm vụ này.",
  task_wait: "Hãy chờ một chút rồi trả lời lại.",
  task_gone: "Câu hỏi này đã qua.",
  need_duty: "Hãy chọn và xác nhận Role trước.",
  ready_locked: "Bạn đã sẵn sàng nên lựa chọn đã khóa. Hủy sẵn sàng để đổi.",
  no_power: "Thiết bị này đang mất điện.",
  broken: "Thiết bị này đang hỏng.",
  not_ready_yet: "Chưa dùng được, hãy chờ thêm.",
  used: "Bạn đã dùng lượt này rồi.",
  no_target: "Ở đây không có gì để dùng kỹ năng.",
  no_charges: "Bạn đã dùng hết lượt kỹ năng của trận này.",
  protected: "Thiết bị này đang được khóa bảo vệ.",
  offline: "Trạm này đang mất kết nối mạng.",
  need_part: "Bước này cần một linh kiện. Giữ Tab để xem phải tìm ở đâu.",
  need_check: "Bước này cần xem kỹ thiết bị: giữ V.",
  locked: "Hai lớp bảo vệ của phòng giam chưa bị phá đủ.",
  escaped: "Boss đã thoát ra. Không còn thời gian để họp nữa.",
  timeout: "Máy chủ không trả lời. Hãy kiểm tra kết nối rồi thử lại.",
};

export const kindText: Record<TaskKind, string> = { main: "Nhiệm vụ chính", side: "Nhiệm vụ phụ", personal: "Nhiệm vụ cá nhân", urgent: "Sự cố khẩn cấp" };
export const difficultyText: Record<Difficulty, string> = { easy: "Dễ", medium: "Vừa", hard: "Khó" };

const places = (zones: readonly string[], map: GameMap): string => {
  const names = map.zones.filter((z) => zones.includes(z.id)).map((z) => z.name);
  return [names.slice(0, -1).join(", "), names.at(-1)].filter(Boolean).join(" hoặc ");
};
/** Which parts are still missing, and where each may be. */
export function needText(t: TaskView, map: GameMap): string {
  const missing = t.parts.filter((p) => !p.have);
  if (missing.length === 1) {
    const where = places(missing[0]!.zones, map);
    return `Cần ${parts[missing[0]!.id].name}. ${where ? `Tìm ở: ${where}` : "Có người đang giữ, hoặc sắp có cái khác"}`;
  }
  const lines = missing.map((p) => `${parts[p.id].name} (${places(p.zones, map) || "có người đang giữ, hoặc sắp có cái khác"})`);
  return `Cần ${lines.join("; ")}`;
}
/** What to do for a step that is not answered at the terminal. */
export function workText(t: TaskView, map: GameMap): string {
  if (t.work === "pair") return `Hai người giữ V trong vòng ${matchConfig.tasks.pair.window} giây ở: ${t.pair.map((p) => `${map.stations[p.station]!.name}${p.held ? " (đã giữ)" : ""}`).join(" và ")}`;
  if (t.work === "check") return `Tới ${map.stations[t.station]!.name} và giữ V để kiểm tra`;
  const here = t.parts.filter((p) => p.have).map((p) => parts[p.id].name);
  return `${needText(t, map)}${here.length ? `. Đã có: ${here.join(", ")}` : ""}`;
}
