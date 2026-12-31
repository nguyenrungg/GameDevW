import { matchConfig, movementConfig } from "../config.ts";

/**
 * The functional roles of the design document ("vai trò chức năng"). Called duties in the code, because `role` already means the side.
 * Everyone chooses in the hall, before the sides are dealt. So every one of them has to be of use to both sides, and a duty never tells who is a spy.
 */
export const dutyIds = ["medic", "guard", "scout", "hunter", "supply", "tough", "speaker", "detective"] as const;
export type DutyId = (typeof dutyIds)[number];

export interface DutyText {
  name: string;
  about: string;
  /** What it is worth to a spy. Everyone may read it while choosing, because nobody has a side yet. */
  spy: string;
  /** What it does for a spy after the awakening, where that differs. */
  awakened?: string;
  /** When it works. */
  when: string;
  /** How long until it works again, and how often, both in words. */
  cooldown: string;
  uses: string;
  /** Useful while the boss is locked up, or in the fight. Every offer holds at least one of each. */
  best: "early" | "late";
}

const d = matchConfig.duties;
const same = "Tác dụng như phe thường, cả trước và sau khi thức tỉnh.", always = { cooldown: "Không có", uses: "Luôn có tác dụng" };
const percent = (n: number) => `${Math.round(n * 100)}%`;

/** The numbers come from the rules, so text and rules cannot differ. */
export const duties: Record<DutyId, DutyText> = {
  medic: { ...always, name: "Quân y", best: "late", when: "Giữ E cạnh người đang gục.", spy: "Trước khi thức tỉnh: như phe thường. Sau đó: cứu Gián điệp khác nhanh như vậy, không cứu được phe thường.", about: `Cứu người trong ${d.medic.reviveTime} giây thay vì ${matchConfig.reviveTime}. Người được cứu có ${d.medic.revivedHp} máu thay vì ${matchConfig.revivedHp}.` },
  guard: {
    ...always, name: "Vệ sĩ", best: "late", when: "Bạn còn đứng vững và ở gần người cần che.", spy: `Trước khi thức tỉnh: như phe thường. Sau đó: che Boss và Gián điệp khác, bớt ${percent(d.guard.block)} sát thương.`, about: `Người khác trong ${d.guard.range} m quanh bạn nhận ít hơn ${percent(d.guard.block)} sát thương từ Boss.`,
    awakened: `Sau khi thức tỉnh: Boss và Gián điệp khác trong ${d.guard.range} m nhận ít hơn ${percent(d.guard.block)} sát thương.`,
  },
  scout: { ...always, name: "Trinh sát", best: "early", when: "Khi chạy nhanh bằng Shift.", spy: "Trước khi thức tỉnh: như phe thường. Sau đó: vẫn chạy được lâu hơn; Boss không săn bạn nên tiếng chạy không còn quan trọng.", about: `Tiếng chạy của bạn chỉ vang xa ${percent(d.scout.noise)} bình thường. Chạy được ${String(movementConfig.sprintDuration * d.scout.endurance).replace(".", ",")} giây thay vì ${movementConfig.sprintDuration}.` },
  hunter: {
    ...always, name: "Thợ săn", best: "late", when: "Đánh đúng lúc mục tiêu sơ hở.", spy: `Trước khi thức tỉnh: như phe thường. Sau đó: thêm ${percent(d.hunter.bonus)} sát thương lên người vừa được cứu hoặc đang bị suy yếu.`, about: `Gây thêm ${percent(d.hunter.bonus)} sát thương khi Boss đang choáng hoặc đứng nghỉ sau đòn.`,
    awakened: `Sau khi thức tỉnh: gây thêm ${percent(d.hunter.bonus)} sát thương lên người vừa được cứu trong ${d.hunter.fresh} giây hoặc đang bị suy yếu.`,
  },
  supply: { ...always, name: "Hậu cần", best: "early", when: "Mở bản đồ, hoặc dùng hộp cứu thương.", spy: same, about: `Thấy vật phẩm trong ${d.supply.range} m trên bản đồ. Hộp cứu thương của bạn hồi thêm ${d.supply.medkit} máu.` },
  tough: { ...always, name: "Bền bỉ", best: "late", when: "Tự chạy khi bạn gục.", spy: `Cũng chờ được ${d.tough.downedTime} giây. Sau khi thức tỉnh, chỉ Gián điệp khác cứu được bạn.`, about: `Khi gục, bạn chờ được cứu ${d.tough.downedTime} giây thay vì ${matchConfig.downedTime}.` },
  speaker: { name: "Phát ngôn viên", best: "early", when: "Nhấn E ở điểm họp, khi Boss chưa thoát.", cooldown: `${matchConfig.meeting.cooldown} giây giữa hai cuộc họp`, uses: `${d.speaker.meetings} lần mỗi trận`, spy: `Cũng gọi được ${d.speaker.meetings} lần, tới khi Boss thoát.`, about: `Gọi họp khẩn được ${d.speaker.meetings} lần thay vì ${matchConfig.meeting.each}.` },
  detective: { name: "Điều tra viên", best: "early", when: `Nhấn H khi có người trong ${d.detective.range} m, không bị vật cản che.`, cooldown: "Không có", uses: `${d.detective.uses} lần mỗi trận`, spy: "Cũng biết nghề thật của người gần nhất, kể cả của Gián điệp khác.", about: `Nhấn H: biết nghề thật của người gần nhất trong ${d.detective.range} m. Người đó không được báo.` },
};
