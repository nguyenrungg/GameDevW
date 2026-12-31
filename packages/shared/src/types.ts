import type { StationKind } from "./content/missions.ts";

/** Right-handed, Y up, metres. Yaw 0 faces +Z; the player's right is then -X. */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Axis-aligned box. Collision, camera blocking and prototype visuals all use the same data. */
export interface Box {
  min: Vec3;
  max: Vec3;
  /** Palette key. The client decides what it looks like. */
  surface: Surface;
}

export type Surface = "floor" | "wall" | "outerWall" | "platform" | "desk" | "rack" | "crate" | "metal" | "screen" | "glass" | "gate";

export interface Zone {
  id: string;
  /** Shown to players. */
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** A device where tasks are done. */
export interface Station {
  id: number;
  name: string;
  kind: StationKind;
  /** Just in front of or above the device, never inside a box: it must be visible from where players stand. */
  pos: Vec3;
}

/** Turns the light and devices of one zone on or off, or of the whole map when `zone` is null. */
export interface PowerSwitch {
  id: number;
  name: string;
  zone: string | null;
  pos: Vec3;
}

/** A fixed camera of the building. It looks from `pos` to `target`. */
export interface SecurityCamera {
  id: number;
  name: string;
  /** Without power in this zone it shows nothing. */
  zone: string;
  /** Below the top of the walls (3.5 m) in rooms with inner walls beside it, or it could look over them. */
  pos: Vec3;
  target: Vec3;
}

/** A screen from which the cameras can be watched. */
export interface Monitor {
  id: number;
  name: string;
  /** Middle of the screen, in front of the wall. */
  pos: Vec3;
  /** The way the screen faces. */
  yaw: number;
}

/** All that movement needs to know about a place. */
export interface Ground {
  boxes: readonly Box[];
  spawns: readonly Vec3[];
  /** Below this height a character is returned to a spawn point. */
  killY: number;
}

export interface GameMap extends Ground {
  id: string;
  name: string;
  /** Block like boxes until the boss is let out. See `gated`. */
  gates: readonly Box[];
  zones: readonly Zone[];
  stations: readonly Station[];
  switches: readonly PowerSwitch[];
  cameras: readonly SecurityCamera[];
  monitors: readonly Monitor[];
  /** Button that calls a meeting. */
  meetingPoint: Vec3;
  /** Where weapons and items can appear. */
  lootSpots: readonly Vec3[];
  bossSpawn: Vec3;
  /** Devices that keep the boss in, by layer. `mains` also fail when the master breaker is off. */
  containment: { power: readonly number[]; mains: readonly number[]; security: readonly number[] };
  /** Stations between which an awakened network engineer can travel. */
  network: readonly number[];
}
