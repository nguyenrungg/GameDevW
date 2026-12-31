import type { Topic } from "./professions.ts";

/** What the main tasks restore. Each gives the crew something in the fight with the boss; the numbers are in `matchConfig.edges`. */
export const goals = {
  power: { name: "Khôi phục nguồn điện", edge: "Lưới điện hỗ trợ", about: "Khi Boss thoát ra, lưới điện định kỳ giật và làm nó khựng lại, miễn là cầu dao tổng và khu Boss đang đứng còn điện." },
  security: { name: "Khôi phục hệ thống an ninh", edge: "Hệ thống phòng thủ", about: "Phe thường nhận ít sát thương hơn từ Boss." },
  bossData: { name: "Thu thập dữ liệu Boss", edge: "Điểm yếu của Boss", about: "Đòn đánh lúc Boss khựng lại sau khi ra đòn hoặc bị choáng gây thêm sát thương." },
  gear: { name: "Chuẩn bị trang bị diệt Boss", edge: "Kho trang bị", about: "Khi Boss thoát ra, súng và lựu đạn choáng xuất hiện quanh nút gọi họp." },
  cell: { name: "Bảo vệ hệ thống giam giữ", edge: "Gông giam giữ", about: "Cửa phòng giam mở chậm hơn, và Boss thoát ra với ít máu hơn." },
} as const;
export type Goal = keyof typeof goals;
export const goalIds = Object.keys(goals) as Goal[];

/** What a side task gives. Items lie at the station; the rest works at once. */
export const rewards = {
  arms: { name: "Kho vật tư", about: "một vũ khí và một túi cứu thương" },
  craft: { name: "Đồ tự chế", about: "một khẩu súng và một lựu đạn nổ" },
  aid: { name: "Tiếp tế y tế", about: "một túi cứu thương và một bộ hồi sinh" },
  eyes: { name: "Camera sạch", about: "mọi camera có hình lại và không bị che trong một thời gian" },
  links: { name: "Mạng ổn định", about: "mọi trạm mất mạng được nối lại, và một thiết bị hỏng được sửa từ xa" },
  energy: { name: "Năng lượng", about: "mọi người chờ kỹ năng nghề ngắn hơn" },
} as const;
export type Reward = keyof typeof rewards;
export const rewardIds = Object.keys(rewards) as Reward[];

/** What a station is. Decides its model and which tasks can be there. */
export const stationKinds = {
  computer: "Máy tính lập trình", analysis: "Trạm phân tích dữ liệu", rack: "Tủ máy chủ", network: "Tủ mạng", power: "Thiết bị điện", panel: "Bảng an ninh",
  camera: "Trạm camera", research: "Trạm nghiên cứu", supply: "Trạm hỗ trợ", bench: "Bàn sửa chữa",
} as const;
export type StationKind = keyof typeof stationKinds;

/** Where tasks about a topic belong. When all of these are taken, any other station will do. */
export const stationsFor: Record<Topic, readonly StationKind[]> = {
  code: ["computer", "rack"], network: ["network", "rack"], security: ["panel", "rack", "camera"], hardware: ["power", "bench"],
  data: ["analysis", "computer"], monitoring: ["camera", "panel", "analysis"], research: ["research", "bench"], support: ["supply"],
};

/** The systems whose state everyone is told. */
export const systems = { power: "Lưới điện", security: "An ninh", network: "Mạng", camera: "Camera", stations: "Trạm làm việc" } as const;
export type SystemId = keyof typeof systems;
export const systemIds = Object.keys(systems) as SystemId[];
export const systemStates = { normal: "bình thường", fault: "đang gặp sự cố", sabotaged: "bị phá hoại", repairing: "đang sửa chữa", restored: "đã khôi phục" } as const;
export type SystemStatus = keyof typeof systemStates;
export const systemOf: Record<StationKind, SystemId> = {
  power: "power", panel: "security", network: "network", rack: "network", camera: "camera", computer: "stations", analysis: "stations", research: "stations", supply: "stations", bench: "stations",
};

/** The curve of the signal games. `x` runs from 0 to 1, the phase in eighths of a turn. */
export const waveAt = (x: number, height: number, turns: number, phase: number): number => height * Math.sin(2 * Math.PI * (turns * x + phase / 8));

/** Sides of a pipe tile as bits: north 1, east 2, south 4, west 8. Turns clockwise. */
export const turnPipe = (mask: number, times: number): number => { const t = ((times % 4) + 4) % 4; return ((mask << t) | (mask >> (4 - t))) & 15; };
/** The tiles that are reached from `from`, which is fed from the west. */
export function pipeFlow(tiles: readonly number[], cols: number, from: number): Set<number> {
  const wet = new Set<number>();
  if (!(tiles[from]! & 8)) return wet;
  const queue = [from];
  wet.add(from);
  while (queue.length) {
    const at = queue.pop()!, x = at % cols;
    for (const [out, into, step, inside] of [[1, 4, -cols, true], [2, 8, 1, x < cols - 1], [4, 1, cols, true], [8, 2, -1, x > 0]] as const) {
      const next = at + step;
      if (!inside || !(tiles[at]! & out) || tiles[next] === undefined || !(tiles[next]! & into) || wet.has(next)) continue;
      wet.add(next);
      queue.push(next);
    }
  }
  return wet;
}
