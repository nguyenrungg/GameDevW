import env from "../../../../assets/models/environments/menu-reflections.env?url";
import on from "../../../../assets/models/environments/menu-light-on.webp?url";
import model from "../../../../assets/models/environments/menu.glb?url";
import info from "../../../../assets/models/environments/menu.json";
import type { RoomSpec } from "./rooms.ts";

/** The chamber behind the menu, 200 m away from the map. Made by scripts/blender/menu.py. Its power never fails. */
export const MENU_ROOM: RoomSpec = {
  zone: "menu", model, on, off: null, env, info: { lightmap: { on: info.lightmap.on * 0.62 } }, shell: [], overhead: [], dust: { centre: [200, 3, 0], half: [10, 3, 8] },
};
/** Foot of the capsule. */
export const CORE = { x: 200, z: 3 } as const;
/** Where the character of the character screen stands, left of the middle of the picture. */
export const PEDESTAL = { x: CORE.x + 0.2, y: 0.27, z: -2.6 } as const;
