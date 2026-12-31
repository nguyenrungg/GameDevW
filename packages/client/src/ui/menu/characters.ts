import { lookIds, type LookId } from "@its/shared";

const pictures = import.meta.glob<string>("../../../../../assets/menu/character/chibi*.webp", { eager: true, query: "?url", import: "default" });
const picture = (id: LookId, kind: "card" | "figure" | "portrait") => pictures[`../../../../../assets/menu/character/chibi-${id === "default" ? "" : `${id}-`}${kind}.webp`]!;

/** What each character looks like, for the plate below it and for screen readers. */
const ABOUT: Record<LookId, string> = {
  default: "Tóc xanh đen, tai nghe phát sáng, áo khoác trắng xanh.",
  snow: "Tóc trắng bồng bềnh, tai nghe sáng màu, áo khoác tối.",
  kitty: "Tóc hồng ngắn, tai nghe tai mèo, áo khoác trắng hồng.",
  sunny: "Mũ lưỡi trai vàng, tóc đen, áo khoác vàng đen.",
  hooded: "Mũ trùm trắng, tóc đen, trang phục trắng xanh.",
  ruby: "Mũ đỏ và tai nghe đỏ, áo khoác đỏ đen.",
  neko: "Mũ trùm tai mèo xanh đậm, tai nghe phát sáng, trang phục xanh đen.",
  comet: "Mũ bảo hiểm trắng với kính xanh đậm, trang phục trắng xanh.",
};

/** Looks a player can choose. A look never changes speed, health or anything else, and says nothing about the profession or the secret role. */
export const CHARACTERS = lookIds.map((id, i) => ({
  id, name: i ? `Nhân vật ${i + 1}` : "Nhân vật mặc định", about: ABOUT[id], card: picture(id, "card"), figure: picture(id, "figure"), portrait: picture(id, "portrait"),
}));
export const characterOf = (id: LookId) => CHARACTERS.find((c) => c.id === id)!;

const KEY = "its.character";
/** Kept in this browser, like the name of the player, and told to the server when a room is entered. */
export function chosenCharacter(): LookId {
  let id: string | null = null;
  try { id = localStorage.getItem(KEY); } catch { /* storage can be blocked */ }
  return lookIds.find((l) => l === id) ?? lookIds[0];
}
export function chooseCharacter(id: LookId): void {
  try { localStorage.setItem(KEY, id); } catch { /* the choice then lasts one visit */ }
}

/** Clips of the model (scripts/blender/chibi.py) with the names players see. */
export const CLIPS: [id: string, label: string][] = [
  ["Idle", "Đứng yên"], ["Walk", "Đi bộ"], ["Run", "Chạy"], ["Sprint", "Chạy nhanh"], ["Crouch", "Ngồi thấp"], ["Jump", "Nhảy"], ["Fall", "Rơi"],
  ["Interact", "Thao tác"], ["Aim", "Ngắm"], ["Attack", "Tấn công"], ["Hurt", "Trúng đòn"], ["Downed", "Gục"], ["Revive", "Cứu đồng đội"], ["Death", "Ngã xuống"],
];

export type WardrobeId = "outfit" | "faces" | "colors" | "effects";
export const WARDROBE_SOON: Record<WardrobeId, { title: string; text: string }> = {
  outfit: { title: "Trang phục", text: "Đổi trang phục cho nhân vật. Trang phục không ảnh hưởng đến sức mạnh và không để lộ vai trò bí mật." },
  faces: { title: "Biểu cảm", text: "Chọn biểu cảm để dùng trong phòng chờ và trong trận." },
  colors: { title: "Màu sắc", text: "Hiện giờ, phần màu xanh của trang phục tự đổi theo từng người trong trận để mọi người dễ nhận ra nhau." },
  effects: { title: "Hiệu ứng", text: "Hiệu ứng trang trí quanh nhân vật, chỉ để làm đẹp." },
};
