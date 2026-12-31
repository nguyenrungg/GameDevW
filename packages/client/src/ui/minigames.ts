import type { TaskInput } from "@its/shared";

/** What an answer looks like before the player has touched anything. */
export function blankAnswer(input: TaskInput): string {
  switch (input.type) {
    case "order": return input.items.map((_, i) => i).join(",");
    case "jigsaw": return input.tiles.map((_, i) => i).join(",");
    case "pipes": return input.tiles.map(() => 0).join(",");
    case "dials": case "wave": return input.dials.map((d) => d.min).join(",");
    case "bins": return input.items.map(() => "").join(",");
    case "aim": return "50,50,0";
    default: return "";
  }
}

/** Why it cannot be sent yet, or null. The server judges whether it is right. */
export function unfinished(input: TaskInput, answer: string): string | null {
  const parts = answer.split(",");
  switch (input.type) {
    case "assemble": return answer && parts.length === input.parts.length ? null : "Còn linh kiện chưa lắp.";
    case "match": return answer && !parts.includes("") ? null : "Hãy nối hết các dây.";
    case "bins": return parts.includes("") ? "Còn món chưa xếp." : null;
    case "spot": return answer && parts.length === input.pick ? null : `Hãy chọn đủ ${input.pick}.`;
    case "memory": return answer && parts.length === input.show.length ? null : "Chuỗi chưa đủ.";
    case "code": return answer.length === input.length ? null : `Mã có ${input.length} số.`;
    case "net": return answer ? null : "Chưa bật đoạn nối nào.";
    case "line": return answer ? null : "Hãy bấm vào một dòng.";
    default: return answer ? null : "Hãy chọn hoặc nhập câu trả lời.";
  }
}

/** The word on the button that sends the answer. */
export function sendText(input: TaskInput): string {
  switch (input.type) {
    case "assemble": return "Bật thử";
    case "net": return "Kiểm tra mạng";
    case "pipes": return input.skin === "circuit" ? "Đóng điện" : input.skin === "fiber" ? "Gửi thử" : "Mở van";
    case "wave": return "Khóa tín hiệu";
    case "code": return "Mở khóa";
    case "aim": return "Chụp";
    case "bins": case "jigsaw": case "order": return "Xác nhận";
    default: return "Trả lời";
  }
}
