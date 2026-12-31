import { HUB } from "@its/shared";
import env from "../../../../assets/models/environments/hub-reflections.env?url";
import on from "../../../../assets/models/environments/hub-light-on.webp?url";
import model from "../../../../assets/models/environments/hub.glb?url";
import info from "../../../../assets/models/environments/hub.json";
import type { RoomSpec } from "./rooms.ts";

/** The hall where a room waits. Made by scripts/blender/hub.py; where players can walk is in packages/shared/src/maps/hub.ts. Its power never fails. */
export const HUB_ROOM: RoomSpec = {
  zone: "hub", model, on, off: null, env, info: { lightmap: { on: info.lightmap.on * 0.42 } }, shell: [], overhead: [], dust: { centre: [HUB.x, 3, HUB.z], half: [13, 3, 11] },
};
