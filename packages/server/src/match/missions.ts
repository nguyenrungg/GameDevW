import type { Difficulty, Goal, Reward, Topic } from "@its/shared";
import type { Minigame } from "./minigames.ts";
import type { Drill, Fix } from "./questions.ts";

/** A game, or something done away from the screen. `part`: bring one part. `parts`: bring several and put them together. `check`: hold V at another device. */
export type Stage = Minigame | Drill | Fix | "part" | "parts" | "check"
  /** For two people. In small matches the game takes its place. */
  | { pair: Minigame | Drill | Fix };

/**
 * One mission. An easy one is only its first stage, a medium one the first two, a hard one all three, so a hard one has another way
 * of playing and not just more of the same. `from`: never easier than this. `goal`: as a main task. `reward`: as a side task.
 */
export interface Mission { id: string; title: string; topic: Topic; stages: readonly [Stage, Stage, Stage]; from?: Difficulty; goal: Goal; reward?: Reward }

export const missions: readonly Mission[] = [
  // Programmer
  { id: "code-bug", title: "Sửa lỗi mã điều khiển lưới điện", topic: "code", goal: "power", stages: ["bug", "compose", "trace"] },
  { id: "code-order", title: "Ghép lại đoạn mã khóa cửa", topic: "code", goal: "cell", stages: ["compose", "bug", "blank"] },
  { id: "code-logic", title: "Tìm lỗi logic của hệ thống an ninh", topic: "code", goal: "security", stages: ["trace", "bug", "bug"] },
  { id: "code-algorithm", title: "Hoàn thiện thuật toán dự đoán Boss", topic: "code", goal: "bossData", stages: ["blank", "trace", "compose"] },
  { id: "code-restore", title: "Khôi phục chương trình bị lỗi", topic: "code", goal: "gear", stages: ["bug", "jigsaw", "compose"], reward: "energy" },
  // Network Engineer
  { id: "net-nodes", title: "Kết nối các nút mạng", topic: "network", goal: "security", stages: ["net", "wires", "net"], reward: "links" },
  { id: "net-line", title: "Khôi phục đường truyền dữ liệu", topic: "network", goal: "bossData", stages: ["fiber", "wires", "path"] },
  { id: "net-route", title: "Sắp xếp tuyến truyền dữ liệu", topic: "network", goal: "cell", stages: ["path", "traffic", "path"] },
  { id: "net-station", title: "Sửa trạm mạng", topic: "network", goal: "power", stages: ["wires", "check", "net"], reward: "links" },
  { id: "net-balance", title: "Cân bằng lưu lượng mạng", topic: "network", goal: "security", stages: ["traffic", { pair: "path" }, "traffic"] },
  // Security Engineer
  { id: "sec-access", title: "Xác thực quyền truy cập", topic: "security", goal: "cell", stages: ["access", "code", "access"] },
  { id: "sec-system", title: "Khôi phục hệ thống bảo mật", topic: "security", goal: "security", stages: ["memory", "code", "circuit"] },
  { id: "sec-lock", title: "Giải mã khóa kho vũ khí", topic: "security", goal: "gear", stages: ["code", "cipher", "memory"], reward: "arms" },
  { id: "sec-alert", title: "Kiểm tra cảnh báo an ninh", topic: "security", goal: "security", stages: ["intruder", "check", "fakes"] },
  { id: "sec-firewall", title: "Thiết lập lại tường lửa", topic: "security", goal: "cell", stages: ["ports", "rebuild", "rule"] },
  // Technician
  { id: "tech-generator", title: "Sửa máy phát điện", topic: "hardware", goal: "power", stages: ["load", "startUp", "coolant"] },
  { id: "tech-part", title: "Thay linh kiện hỏng", topic: "hardware", goal: "power", from: "medium", stages: ["part", "meters", "wires"], reward: "craft" },
  { id: "tech-circuit", title: "Nối lại mạch điện", topic: "hardware", goal: "cell", stages: ["circuit", "load", "circuit"] },
  { id: "tech-device", title: "Sửa thiết bị bị hỏng", topic: "hardware", goal: "gear", stages: ["meters", "tune", "wires"], reward: "craft" },
  { id: "tech-backup", title: "Khôi phục nguồn điện dự phòng", topic: "hardware", goal: "power", stages: ["wires", { pair: "circuit" }, "load"] },
  // Analyst
  { id: "data-analyse", title: "Phân tích dữ liệu hành vi Boss", topic: "data", goal: "bossData", stages: ["table", "bars", "query"] },
  { id: "data-odd", title: "Tìm dữ liệu bất thường", topic: "data", goal: "security", stages: ["bars", "outlier", "fakes"], reward: "energy" },
  { id: "data-pattern", title: "Ghép mẫu dữ liệu", topic: "data", goal: "bossData", stages: ["jigsaw", "sequence", "jigsaw"] },
  { id: "data-base", title: "Khôi phục cơ sở dữ liệu", topic: "data", goal: "gear", stages: ["restore", "query", "jigsaw"] },
  { id: "data-fake", title: "Xác định tín hiệu giả", topic: "data", goal: "cell", stages: ["fakes", "sync", "bars"] },
  // Operator
  { id: "op-camera", title: "Điều khiển và sửa camera", topic: "monitoring", goal: "security", stages: ["camera", "check", "camera"], reward: "eyes" },
  { id: "op-watch", title: "Giám sát phòng điều khiển", topic: "monitoring", goal: "cell", stages: ["frames", "alarm", "frames"] },
  { id: "op-door", title: "Điều khiển cửa tự động", topic: "monitoring", goal: "cell", stages: ["memory", "tune", "code"] },
  { id: "op-stations", title: "Điều phối trạm vận hành", topic: "monitoring", goal: "power", stages: ["shifts", "downtime", "shifts"] },
  { id: "op-sync", title: "Đồng bộ hệ thống giám sát", topic: "monitoring", goal: "security", stages: ["sync", { pair: "frames" }, "memory"], reward: "eyes" },
  // Researcher
  { id: "lab-sample", title: "Thu thập mẫu nghiên cứu", topic: "research", goal: "bossData", stages: ["scope", "sample", "scope"] },
  { id: "lab-energy", title: "Phân tích năng lượng của Boss", topic: "research", goal: "bossData", stages: ["energy", "reaction", "energy"] },
  { id: "lab-tune", title: "Hiệu chỉnh thiết bị nghiên cứu", topic: "research", goal: "gear", stages: ["tune", "scope", "energy"], reward: "energy" },
  { id: "lab-boss", title: "Thu thập dữ liệu về Boss", topic: "research", goal: "bossData", stages: ["fakes", { pair: "reaction" }, "bars"] },
  { id: "lab-weapon", title: "Hoàn thiện thiết bị diệt Boss", topic: "research", goal: "gear", from: "hard", stages: ["parts", "parts", "tune"] },
  // Support
  { id: "sup-heal", title: "Chuẩn bị vật phẩm hồi phục", topic: "support", goal: "gear", stages: ["firstAid", "sort", "tune"], reward: "aid" },
  { id: "sup-deliver", title: "Tiếp tế cho đồng đội", topic: "support", goal: "gear", from: "medium", stages: ["part", "sort", "crates"], reward: "aid" },
  { id: "sup-station", title: "Khôi phục trạm hỗ trợ", topic: "support", goal: "power", stages: ["wires", "priority", "load"], reward: "aid" },
  { id: "sup-move", title: "Vận chuyển tài nguyên", topic: "support", goal: "cell", stages: ["crates", "check", "crates"], reward: "arms" },
  { id: "sup-gear", title: "Chuẩn bị trang bị chiến đấu", topic: "support", goal: "gear", stages: ["sort", "arming", "meters"], reward: "arms" },
];

/** What a spy can set off. Short, and about any profession. */
export const incidents: readonly { title: string; topic: Topic; stages: readonly [Stage] }[] = [
  { title: "Khẩn cấp: máy chủ quá nhiệt", topic: "network", stages: ["coolant"] },
  { title: "Khẩn cấp: quá tải lưới điện", topic: "hardware", stages: ["load"] },
  { title: "Khẩn cấp: có người dò mật khẩu", topic: "security", stages: ["intruder"] },
  { title: "Khẩn cấp: nhiễu tín hiệu giám sát", topic: "monitoring", stages: ["sync"] },
  { title: "Khẩn cấp: rò rỉ dữ liệu", topic: "data", stages: ["ports"] },
  { title: "Khẩn cấp: rò chất làm mát ở kho", topic: "support", stages: ["coolant"] },
];
