import { matchConfig } from "../config.ts";
import type { ProfessionId } from "./professions.ts";

/** What one player reads about the skill of their profession. The numbers come from the rules, so text and rules cannot differ. */
export interface SkillText { name: string; about: string }

const c = matchConfig.skills;

/** Shown to everyone who chooses a profession. */
export const skills: Record<ProfessionId, SkillText> = {
  programmer: { name: "Gỡ lỗi", about: "Khi đang làm nhiệm vụ: cả đội thấy gợi ý của bước này, và bạn trả lời lại ngay nếu sai, không phải chờ." },
  network: { name: "Kết nối từ xa", about: `Mở trạm nhiệm vụ gần nhất ở xa tới ${c.network.range} m.` },
  security: { name: "Khóa bảo vệ", about: `Trạm bên cạnh không thể bị phá trong ${c.security.time} giây.` },
  technician: { name: "Sửa nhanh", about: "Sửa xong ngay một thiết bị hỏng bên cạnh." },
  analyst: { name: "Truy vết", about: "Đứng cạnh thiết bị bị phá: nhận hai nghề, một trong hai là nghề thật của người phá." },
  operator: { name: "Xem từ xa", about: `Xem mọi camera từ bất cứ đâu trong ${c.operator.time} giây.` },
  researcher: { name: "Dò Boss", about: `Cả đội thấy vị trí Boss trên bản đồ trong ${c.researcher.time} giây, khi Boss đã được thả.` },
  support: { name: "Tiếp sức", about: `Hồi ${c.support.heal} máu cho đồng đội bị thương gần nhất trong ${c.support.range} m.` },
};

/** Shown only to a player who has been made a spy. */
export const spySkills: Record<ProfessionId, SkillText> = {
  programmer: { name: "Chèn lỗi", about: `Nhiệm vụ đang làm dở gần nhất trong ${c.programmer.range} m lùi một bước.` },
  network: { name: "Ngắt mạng", about: `Mọi trạm trong khu bạn đang đứng mất kết nối ${c.network.offline} giây.` },
  security: { name: "Khóa giả", about: `Trạm bên cạnh hiện khóa như thật trong ${c.security.time} giây nhưng không được bảo vệ. Ai kiểm tra kỹ sẽ phát hiện.` },
  technician: { name: "Sửa tạm", about: `Thiết bị hỏng bên cạnh chạy lại, rồi hỏng tiếp sau ${c.technician.holds} giây. Trước đó nó hơi chập chờn.` },
  analyst: { name: "Xóa dấu", about: "Lần làm hỏng thiết bị kế tiếp của bạn để lại hai nghề sai. Ai kiểm tra kỹ sẽ thấy dấu vết đã bị sửa." },
  operator: { name: "Phát lại", about: `Một camera bạn chọn chiếu cảnh không có người trong ${c.operator.time} giây. Đồng hồ trên hình bị lặp.` },
  researcher: { name: "Tín hiệu giả", about: `Cả đội thấy một vị trí Boss sai trong ${c.researcher.time} giây. Chất lượng dữ liệu hiện thấp hơn bình thường.` },
  support: { name: "Tiếp sức bẩn", about: `Hồi ${c.support.spyHeal} máu cho người bị thương gần nhất trong ${c.support.range} m và báo vị trí gần đúng của họ cho Boss.` },
};

const w = matchConfig.awakening.skills;
const m = matchConfig.awakening;

/** Unlocked for spies when the boss is free. `counter` is shown to the crew, so that everyone can learn what helps. */
export const awakenedSkills: Record<ProfessionId, SkillText & { counter: string }> = {
  programmer: { name: "Phân thân", about: `Tạo ${w.programmer.copies} bản sao giống hệt bạn, chạy ra các hướng trong ${w.programmer.time} giây.`, counter: "Đánh trúng một lần là bản sao tan biến." },
  network: { name: "Dịch chuyển mạng", about: "Đứng cạnh một trạm mạng, chọn trạm mạng khác và dịch chuyển tới đó.", counter: "Ngắt điện khu có trạm mạng: không ai tới đó được." },
  security: { name: "Lá chắn", about: `Bạn chặn được ${w.security.self} sát thương trong ${w.security.time} giây. Boss trong ${w.security.range} m cũng có lá chắn.`, counter: "Bắn vỡ lá chắn, hoặc ném lựu đạn choáng để phá ngay." },
  technician: { name: "Drone chiến đấu", about: `Drone bay theo bạn ${w.technician.time} giây và bắn người gần nhất trong ${w.technician.range} m.`, counter: `Drone chỉ có ${w.technician.hp} máu. Bắn hạ nó hoặc nấp sau tường.` },
  analyst: { name: "Theo dõi", about: `Trong ${w.analyst.time} giây, bạn, đồng đội và Boss biết vị trí mọi người đứng trong ${w.analyst.range} m quanh bạn.`, counter: "Ngồi xuống: người đang ngồi không bị phát hiện." },
  operator: { name: "Chiếm quyền", about: `Chọn một khu: trạm ở đó mất kết nối ${w.operator.time} giây, và ai lọt vào camera đều bị báo vị trí.`, counter: "Ngắt điện khu đó để tắt camera, hoặc ra khỏi khung hình." },
  researcher: { name: "Vùng suy yếu", about: `Tạo vùng năng lượng rộng ${w.researcher.range} m trong ${w.researcher.time} giây. Đối thủ ở trong đi chậm và gây ít sát thương hơn.`, counter: "Bước ra khỏi vùng, hoặc ném lựu đạn choáng vào để phá." },
  support: { name: "Truyền năng lượng", about: `Trong ${w.support.time} giây, hồi máu cho Boss và Gián điệp trong ${w.support.range} m. Bạn phải không bị trúng đòn.`, counter: "Đánh trúng người đang truyền là việc hồi máu dừng ngay." },
};

/** What the change itself gives, in one sentence. */
export const awakenedAbout = `Máu tối đa +${Math.round((m.hp - 1) * 100)}%, tốc độ +${Math.round((m.speed - 1) * 100)}%, sát thương +${Math.round((m.damage - 1) * 100)}%. Boss là đồng minh của bạn.`;
