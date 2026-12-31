import type { Box } from "@its/shared";
import type { Portal } from "./portals.ts";
import corridorEnv from "../../../../assets/models/environments/corridor-reflections.env?url";
import corridorOff from "../../../../assets/models/environments/corridor-light-off.webp?url";
import corridorOn from "../../../../assets/models/environments/corridor-light-on.webp?url";
import corridorModel from "../../../../assets/models/environments/corridor.glb?url";
import corridorInfo from "../../../../assets/models/environments/corridor.json";
import labEnv from "../../../../assets/models/environments/lab-reflections.env?url";
import labOff from "../../../../assets/models/environments/lab-light-off.webp?url";
import labOn from "../../../../assets/models/environments/lab-light-on.webp?url";
import labModel from "../../../../assets/models/environments/lab.glb?url";
import labInfo from "../../../../assets/models/environments/lab.json";
import lobbyEnv from "../../../../assets/models/environments/lobby-reflections.env?url";
import lobbyOff from "../../../../assets/models/environments/lobby-light-off.webp?url";
import lobbyOn from "../../../../assets/models/environments/lobby-light-on.webp?url";
import lobbyModel from "../../../../assets/models/environments/lobby.glb?url";
import lobbyInfo from "../../../../assets/models/environments/lobby.json";
import officeEnv from "../../../../assets/models/environments/office-reflections.env?url";
import officeOff from "../../../../assets/models/environments/office-light-off.webp?url";
import officeOn from "../../../../assets/models/environments/office-light-on.webp?url";
import officeModel from "../../../../assets/models/environments/office.glb?url";
import officeInfo from "../../../../assets/models/environments/office.json";
import meetingEnv from "../../../../assets/models/environments/meeting-reflections.env?url";
import meetingOff from "../../../../assets/models/environments/meeting-light-off.webp?url";
import meetingOn from "../../../../assets/models/environments/meeting-light-on.webp?url";
import meetingModel from "../../../../assets/models/environments/meeting.glb?url";
import meetingInfo from "../../../../assets/models/environments/meeting.json";
import serverEnv from "../../../../assets/models/environments/server-reflections.env?url";
import serverOff from "../../../../assets/models/environments/server-light-off.webp?url";
import serverOn from "../../../../assets/models/environments/server-light-on.webp?url";
import serverModel from "../../../../assets/models/environments/server.glb?url";
import serverInfo from "../../../../assets/models/environments/server.json";
import storageEnv from "../../../../assets/models/environments/storage-reflections.env?url";
import storageOff from "../../../../assets/models/environments/storage-light-off.webp?url";
import storageOn from "../../../../assets/models/environments/storage-light-on.webp?url";
import storageModel from "../../../../assets/models/environments/storage.glb?url";
import storageInfo from "../../../../assets/models/environments/storage.json";
import hallEnv from "../../../../assets/models/environments/hall-reflections.env?url";
import hallOff from "../../../../assets/models/environments/hall-light-off.webp?url";
import hallOn from "../../../../assets/models/environments/hall-light-on.webp?url";
import hallModel from "../../../../assets/models/environments/hall.glb?url";
import hallInfo from "../../../../assets/models/environments/hall.json";
import canteenEnv from "../../../../assets/models/environments/canteen-reflections.env?url";
import canteenOff from "../../../../assets/models/environments/canteen-light-off.webp?url";
import canteenOn from "../../../../assets/models/environments/canteen-light-on.webp?url";
import canteenModel from "../../../../assets/models/environments/canteen.glb?url";
import canteenInfo from "../../../../assets/models/environments/canteen.json";
import generatorEnv from "../../../../assets/models/environments/generator-reflections.env?url";
import generatorOff from "../../../../assets/models/environments/generator-light-off.webp?url";
import generatorOn from "../../../../assets/models/environments/generator-light-on.webp?url";
import generatorModel from "../../../../assets/models/environments/generator.glb?url";
import generatorInfo from "../../../../assets/models/environments/generator.json";
import securityEnv from "../../../../assets/models/environments/security-reflections.env?url";
import securityOff from "../../../../assets/models/environments/security-light-off.webp?url";
import securityOn from "../../../../assets/models/environments/security-light-on.webp?url";
import securityModel from "../../../../assets/models/environments/security.glb?url";
import securityInfo from "../../../../assets/models/environments/security.json";
import containmentEnv from "../../../../assets/models/environments/containment-reflections.env?url";
import containmentOff from "../../../../assets/models/environments/containment-light-off.webp?url";
import containmentOn from "../../../../assets/models/environments/containment-light-on.webp?url";
import containmentModel from "../../../../assets/models/environments/containment.glb?url";
import containmentInfo from "../../../../assets/models/environments/containment.json";
import materials from "../../../../assets/models/environments/materials.glb?url";

/** Textures and materials shared by all rooms. */
export const MATERIALS_URL = materials;

/** A zone of the map that has a model. Nothing here affects the rules: players and shots only know the map in `@its/shared`. */
export interface RoomSpec {
  zone: string;
  model: string;
  on: string;
  /** Null for a room whose power never fails. */
  off: string | null;
  env: string;
  info: { lightmap: { on: number; off?: number } };
  /** Upper walls and roof as seen from outside. Out of reach for players. */
  shell: Box[];
  /** Ceilings, ducts and door heads that stop only the camera. */
  overhead: Box[];
  dust: { centre: [number, number, number]; half: [number, number, number] };
}

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({ surface: "wall", min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y1, z: z1 } });
/** Openings in a wall along X or Z, with their heavy frames. */
const doorsX = (z: number, list: [at: number, width: number][]) => list.map(([x, w]) => box(x - w / 2 - 0.3, 0, z - 0.4, x + w / 2 + 0.3, 3.5, z + 0.4));
const doorsZ = (x: number, list: [at: number, width: number][]) => list.map(([z, w]) => box(x - 0.4, 0, z - w / 2 - 0.3, x + 0.4, 3.5, z + w / 2 + 0.3));

const join = (a: string, b: string, boxes: Box[]): Portal[] => boxes.map((box) => ({ between: [a, b], box }));
/** Crawl spaces have low openings. */
const vent = (x: number, z: number) => box(x - 0.4, 0, z - 1, x + 0.4, 1.5, z + 1);

const GLASS = box(50, 1, 8.8, 55, 2.8, 9.2);

/** Everything through which one zone can be seen from another. */
export const PORTALS: readonly Portal[] = [
  ...join("corridor", "office", doorsX(3, [[-24, 3], [-10, 2.5]])), ...join("corridor", "meeting", doorsX(3, [[1, 2.5]])), ...join("corridor", "server", doorsX(3, [[14, 3], [27, 2]])),
  ...join("corridor", "lobby", doorsX(-3, [[-20, 6], [-12, 2]])), ...join("corridor", "storage", doorsX(-3, [[0, 3]])), ...join("corridor", "workshop", doorsX(-3, [[12, 3], [26, 2.5]])),
  ...join("office", "meeting", doorsZ(-6, [[18, 2.5]])), ...join("meeting", "server", [...doorsZ(8, [[19, 2.5]]), vent(8, 7)]),
  ...join("lobby", "storage", [...doorsZ(-10, [[-18, 2.5]]), vent(-10, -7)]), ...join("storage", "workshop", doorsZ(8, [[-19, 2.5]])),
  // East wing. The gates of the cell are bars, and one wall of the security room is glass.
  ...join("corridor", "hall", doorsZ(30, [[0, 4.4]])), ...join("server", "canteen", doorsZ(30, [[12.5, 2.5]])), ...join("workshop", "generator", doorsZ(30, [[-6, 2.5]])),
  ...join("hall", "canteen", doorsX(3, [[34, 3], [44.5, 2]])), ...join("hall", "generator", doorsX(-3, [[39, 3]])), ...join("canteen", "security", doorsZ(48, [[17, 2.5]])),
  ...join("hall", "containment", doorsZ(48, [[0, 4]])), ...join("generator", "containment", doorsZ(48, [[-6, 2.5]])), ...join("security", "containment", [...doorsX(9, [[58.5, 2.5]]), GLASS]),
];
/** The head of each door stops the camera, like the frame does. Every head belongs to one room only. */
const heads = (zone: string) => PORTALS.filter((p) => p.between[1] === zone && p.box.max.y > 2).map(({ box: d }) => ({ ...d, min: { ...d.min, y: 2.7 } }));

/** In the order of loading: matches start in the lobby. */
export const ROOMS: readonly RoomSpec[] = [
  {
    zone: "lobby", model: lobbyModel, on: lobbyOn, off: lobbyOff, env: lobbyEnv, info: lobbyInfo,
    shell: [box(-30, 3.5, -3.13, -9.85, 5.5, -2.85), box(-10.13, 3.5, -22, -9.85, 5.5, -2.85), box(-30, 5.5, -22, -9.85, 5.6, -2.85)],
    overhead: [box(-30, 4.92, -22, -10, 5.5, -3), box(-21.9, 2.85, -7.56, -18.1, 3.45, -7.44), box(-29.1, 4.2, -22, -28.5, 4.92, -3), box(-11.6, 4.2, -22, -11, 4.92, -3),
      box(-27.4, 3.5, -6.4, -26.6, 5, -5.6), box(-13.4, 3.5, -6.4, -12.6, 5, -5.6), ...heads("lobby")],
    dust: { centre: [-20, 2.6, -12.5], half: [9.5, 2.1, 9] },
  },
  {
    zone: "corridor", model: corridorModel, on: corridorOn, off: corridorOff, env: corridorEnv, info: corridorInfo,
    shell: [box(-30, 3.54, -2.85, 30, 3.62, 2.85)],
    overhead: [box(-30, 2.95, -3, 30, 3.5, 3)],
    dust: { centre: [0, 1.7, 0], half: [29, 1.4, 2.6] },
  },
  {
    zone: "workshop", model: labModel, on: labOn, off: labOff, env: labEnv, info: labInfo,
    shell: [box(7.85, 3.5, -22, 8.13, 5.5, -2.85), box(8, 3.5, -3.13, 30, 5.5, -2.85), box(7.85, 5.5, -22, 30, 5.6, -2.85)],
    overhead: [box(8, 4.92, -22, 30, 5.5, -3), box(8, 4.15, -13.5, 30, 4.95, -12.7), ...heads("workshop")],
    dust: { centre: [19, 2.6, -12], half: [10, 2.1, 9] },
  },
  {
    zone: "office", model: officeModel, on: officeOn, off: officeOff, env: officeEnv, info: officeInfo,
    shell: [box(-30, 3.5, 2.85, -5.85, 4.1, 3.13), box(-6.13, 3.5, 2.85, -5.85, 4.1, 22), box(-30, 4.1, 2.85, -5.85, 4.2, 22)],
    overhead: [box(-30, 3.3, 3, -6, 4.1, 22), box(-17, 2.75, 14.2, -13.6, 3.3, 15.8), ...heads("office")],
    dust: { centre: [-18, 1.8, 12.5], half: [11.5, 1.4, 9] },
  },
  {
    zone: "meeting", model: meetingModel, on: meetingOn, off: meetingOff, env: meetingEnv, info: meetingInfo,
    shell: [box(-6.15, 3.5, 2.85, 8.15, 4.1, 3.13), box(7.87, 3.5, 2.85, 8.15, 4.1, 22), box(-6.15, 4.1, 2.85, 8.15, 4.2, 22)],
    overhead: [box(-6, 3.32, 3, 8, 4.1, 22), box(-1.75, 2.93, 11, 3.75, 3.08, 13), ...heads("meeting")],
    dust: { centre: [1, 1.8, 12.5], half: [6.4, 1.3, 9] },
  },
  {
    zone: "server", model: serverModel, on: serverOn, off: serverOff, env: serverEnv, info: serverInfo,
    shell: [box(7.85, 3.5, 2.85, 8.13, 5.5, 22), box(7.85, 3.5, 2.85, 30, 5.5, 3.13), box(7.85, 5.5, 2.85, 30, 5.6, 22)],
    overhead: [box(8, 4.92, 3, 30, 5.5, 22), box(8, 4.05, 4.75, 30, 4.92, 5.45), box(8, 4.05, 17.45, 30, 4.92, 18.15), ...[11.5, 15, 18.5, 22, 25.5].map((x) => box(x - 0.32, 2.7, 6.1, x + 0.32, 2.82, 18.9)), ...heads("server")],
    dust: { centre: [19, 2.4, 12.5], half: [10.4, 1.9, 9] },
  },
  {
    zone: "storage", model: storageModel, on: storageOn, off: storageOff, env: storageEnv, info: storageInfo,
    shell: [box(-10.15, 3.5, -3.13, 8.15, 5.5, -2.85), box(7.87, 3.5, -22, 8.15, 5.5, -2.85), box(-10.15, 3.5, -22, -9.87, 5.5, -2.85), box(-10.15, 5.5, -22, 8.15, 5.6, -2.85)],
    overhead: [box(-10, 4.92, -22, 8, 5.5, -3), box(-8, 4.05, -12.7, 6, 4.92, -11.1), box(-4.95, 2.74, -12.7, -2.85, 3.65, -11.1), box(3.9, 2, -15.8, 5.6, 2.74, -13.1), // the bridge, its load, and the pile on the container
      box(-9.85, 2.7, -16.2, -8.95, 3.7, -8.6), box(6.95, 2.7, -17.2, 7.85, 3.7, -9.6), box(-9.2, 2.7, -4.05, -2.4, 3.7, -3.15), box(2.3, 2.7, -4.05, 7.4, 3.7, -3.15), box(-9.4, 2.7, -22, -5, 3.7, -21.1), box(3, 2.7, -22, 7.4, 3.7, -21.1), ...heads("storage")],
    dust: { centre: [-1, 2.5, -12.5], half: [8.4, 2, 9] },
  },
  {
    zone: "hall", model: hallModel, on: hallOn, off: hallOff, env: hallEnv, info: hallInfo,
    shell: [box(30, 3.54, -2.85, 48, 3.62, 2.85)],
    overhead: [box(30, 2.95, -3, 48, 3.5, 3), ...heads("hall")],
    dust: { centre: [39, 1.7, 0], half: [8.6, 1.4, 2.6] },
  },
  {
    zone: "canteen", model: canteenModel, on: canteenOn, off: canteenOff, env: canteenEnv, info: canteenInfo,
    shell: [box(30.15, 4.1, 2.85, 48, 4.2, 22)],
    overhead: [box(30.3, 3.35, 3, 48, 4.1, 22), box(33.6, 2.7, 19.05, 42.4, 3.4, 19.25), ...heads("canteen")],
    dust: { centre: [39, 1.9, 12.5], half: [8.6, 1.4, 9] },
  },
  {
    zone: "generator", model: generatorModel, on: generatorOn, off: generatorOff, env: generatorEnv, info: generatorInfo,
    shell: [box(30.15, 5.5, -22, 48, 5.6, -2.85)],
    overhead: [box(30.3, 4.2, -22, 48, 5.5, -3), ...heads("generator")],
    dust: { centre: [39, 2.4, -12.5], half: [8.6, 1.8, 9] },
  },
  {
    zone: "security", model: securityModel, on: securityOn, off: securityOff, env: securityEnv, info: securityInfo,
    shell: [box(48, 4.1, 9, 62, 4.2, 22)],
    overhead: [box(48, 3.5, 9, 62, 4.1, 22), ...heads("security")],
    dust: { centre: [55, 1.8, 15.5], half: [6.6, 1.4, 6] },
  },
  {
    zone: "containment", model: containmentModel, on: containmentOn, off: containmentOff, env: containmentEnv, info: containmentInfo,
    shell: [box(48, 5.5, -9, 62, 5.6, 9)],
    overhead: [box(48, 4.9, -9, 62, 5.5, 9), box(53.4, 3.95, -1.8, 57, 5, 1.8), ...heads("containment")],
    dust: { centre: [55, 2.4, 0], half: [6.6, 1.9, 8.6] },
  },
];
