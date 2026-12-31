import { awakenedSkills, matchConfig, professions, skills, spySkills, type GameMap, type MatchState, type Note, type ProfessionId, type SkillText } from "@its/shared";
import type { RequestError } from "../net/NetClient.ts";
import { errorText } from "./text.ts";

/** The own skill. The version for spies is shown only to a player who is one. */
export const ownSkill = (profession: ProfessionId, role: MatchState["role"]): SkillText => (role === "spy" ? spySkills : skills)[profession];

const c = matchConfig.skills;
const noTarget: Record<ProfessionId, [crew: string, spy: string]> = {
  programmer: ["Hãy mở một nhiệm vụ rồi dùng kỹ năng trong cửa sổ nhiệm vụ.", `Không có nhiệm vụ làm dở nào trong ${c.programmer.range} m.`],
  network: [`Không có nhiệm vụ nào làm được từ xa trong ${c.network.range} m.`, "Khu này không có trạm nào để ngắt."],
  security: ["Hãy đứng cạnh một trạm còn hoạt động.", "Hãy đứng cạnh một trạm còn hoạt động."],
  technician: ["Bên cạnh bạn không có thiết bị hỏng.", "Bên cạnh bạn không có thiết bị hỏng."],
  analyst: ["Ở đây không có dấu vết phá hoại nào.", ""],
  operator: ["", ""],
  researcher: ["", "Không dò được vị trí nào."],
  support: [`Không có đồng đội bị thương trong ${c.support.range} m.`, `Không có ai bị thương trong ${c.support.range} m.`],
};

/** Why the skill did not work, in words that say what to do. */
export function skillError(error: RequestError, profession: ProfessionId, role: MatchState["role"], released: boolean): string {
  if (error === "no_target") return noTarget[profession][role === "spy" ? 1 : 0] || errorText.no_target;
  if (error === "not_ready_yet" && profession === "researcher" && !released) return "Boss chưa được thả nên chưa có gì để dò.";
  if (error === "used") return "Kỹ năng này đang có hiệu lực ở đây rồi.";
  return error === "invalid" ? "Không dùng được kỹ năng lúc này." : errorText[error];
}

/** The two layers of the cell that can fail. */
export const LAYER = { power: "Nguồn điện", security: "An ninh" } as const;

/** Why the skill of an awakened spy did not work. */
export function awakenedError(error: RequestError, profession: ProfessionId): string {
  if (error === "too_far") return "Hãy đứng cạnh một trạm mạng.";
  if (error === "offline") return "Một trong hai trạm mạng đang mất điện, hỏng hoặc mất kết nối.";
  if (error === "no_power") return "Camera này đang mất hình. Hãy chọn camera khác.";
  if (error === "no_target") return "Boss và đồng đội quanh bạn đều đầy máu.";
  return error === "invalid" ? `Chưa dùng được ${awakenedSkills[profession].name} lúc này.` : errorText[error];
}

const LOCK = { none: "không có khóa", valid: "khóa hợp lệ", mismatch: "mã khóa không khớp, khóa này không bảo vệ gì" } as const;
const TRACES = { none: null, consistent: "dấu vết còn nguyên vẹn", altered: "dấu vết đã bị sửa, kết quả truy vết ở đây không đáng tin" } as const;

/** Something the player has found out, as a sentence. */
export function noteText(n: Note, map: GameMap, name: (slot: number) => string): string {
  if (n.kind === "profession") return `Điều tra: nghề thật của ${name(n.slot)} là ${professions[n.profession].name}.`;
  if (n.kind === "healed") return `${name(n.by)} vừa tiếp sức cho bạn.`;
  const where = map.stations[n.station]!.name;
  if (n.kind === "evidence") return `Dấu vết ở ${where}: ${n.professions.map((p) => professions[p].name).join(" hoặc ")}.`;
  const facts = [LOCK[n.lock], n.repair === "loose" ? "mối nối lỏng, sắp hỏng lại" : null, n.faked ? "vừa có người làm giả nhiệm vụ ở đây" : null, TRACES[n.traces]].filter((x) => x !== null);
  return `Kiểm tra ${where}: ${facts.join("; ")}.`;
}
