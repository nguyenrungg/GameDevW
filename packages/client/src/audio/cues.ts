import type { BossAction, GameMap, ItemId, MatchEvent, Vec3 } from "@its/shared";

/** `at` is the place it comes from; without one it is heard everywhere, like the messages on screen. */
export interface Cue { clip: string; at?: Vec3; gain?: number }

/**
 * Clips by name. Those with numbered files are chosen at random. `range`: not heard beyond this many metres.
 * `near`: full loudness up to here. `voices`: how many can sound at once per file.
 */
export const CLIPS: Record<string, { range?: number; near?: number; voices?: number; gain?: number }> = {
  "step-hard": { range: 16, near: 1.6, voices: 3, gain: 0.8 }, "step-soft": { range: 11, near: 1.6, voices: 3, gain: 0.8 }, "step-metal": { range: 20, near: 1.6, voices: 3, gain: 0.7 },
  land: { range: 18, near: 2, voices: 3, gain: 0.8 }, pickup: {}, click: { gain: 0.7 }, "ui-open": {}, "ui-close": {}, "skill-ready": {}, alert: {}, "mini-tick": { gain: 0.8 }, "mini-good": {}, "mini-bad": {},
  swing: { range: 14, near: 2, voices: 4 }, shot: { range: 60, near: 5, voices: 4, gain: 0.85 }, throw: { range: 14, near: 2, voices: 2 },
  blast: { range: 60, near: 5, voices: 2 }, stun: { range: 50, near: 4, voices: 2 }, smoke: { range: 24, near: 3, voices: 2 },
  wound: { range: 22, near: 2.5, voices: 4 }, hurt: { voices: 2 },
  downed: { range: 30, near: 5, voices: 2 }, help: { range: 40, near: 6, voices: 2 }, ghost: { range: 30, near: 5 }, revived: { range: 30, near: 5, voices: 2 },
  "power-off": { range: 34, near: 7, voices: 2 }, "power-on": { range: 34, near: 7, voices: 2 }, broken: { range: 30, near: 4, voices: 2 }, repaired: { range: 24, near: 4, voices: 2 },
  "task-done": {}, meeting: {}, "meeting-end": {}, release: {}, win: {}, lose: {}, "boss-far": {},
  "cell-open": {}, "cell-stop": {}, "layer-down": {}, "layer-up": {},
  awaken: { range: 45, near: 7, voices: 3 }, cast: { range: 24, near: 4, voices: 3 }, zap: { range: 28, near: 4, voices: 3 }, pop: { range: 26, near: 4, voices: 3 },
  "awaken-programmer": { range: 26, near: 4 }, "awaken-network": { range: 34, near: 5 }, "awaken-security": { range: 28, near: 4 }, "awaken-technician": { range: 28, near: 4 },
  "awaken-analyst": { range: 34, near: 6 }, "awaken-operator": { range: 26, near: 4 }, "awaken-researcher": { range: 30, near: 5 }, "awaken-support": { range: 28, near: 4 },
  "boss-roar": { range: 60, near: 7 }, "boss-growl": { range: 32, near: 4, voices: 1 }, "boss-step": { range: 34, near: 3.5, voices: 2 },
  "boss-slam-warn": { range: 26, near: 4 }, "boss-charge-warn": { range: 30, near: 5 }, "boss-pulse-warn": { range: 32, near: 6 },
  "boss-slam": { range: 45, near: 5, voices: 2 }, "boss-charge": { range: 40, near: 5, voices: 2 }, "boss-pulse": { range: 50, near: 7, voices: 2 },
};

const GRENADES: Partial<Record<ItemId, string>> = { frag: "blast", stun: "stun", smoke: "smoke" };

/**
 * What an event sounds like. `where` gives the place of a player as shown on this screen, or null when they cannot be seen:
 * then a sound tied to their body stays silent, because the ear must not learn more than the server lets the eye see.
 */
export function cueFor(e: MatchEvent, me: number, where: (slot: number) => Vec3 | null, map: GameMap, bossSeen: boolean): Cue | null {
  const body = (slot: number, clip: string): Cue | null => { const at = where(slot); return at && { clip, at }; };
  switch (e.type) {
    case "shot": return { clip: "shot", at: e.from };
    case "swing": return body(e.slot, "swing");
    case "throw": return { clip: "throw", at: e.pos };
    case "explosion": { const clip = GRENADES[e.item]; return clip ? { clip, at: e.pos } : null; }
    case "bossAttack": return { clip: `boss-${e.attack}`, at: e.pos };
    case "bossStage": return bossSeen ? null : { clip: "boss-far" }; // in sight, its own roar is heard
    case "bossReleased": return { clip: "release" };
    case "power": {
      const clip = e.on ? "power-on" : "power-off", z = map.zones.find((q) => q.id === e.zone);
      return z ? { clip, at: { x: (z.minX + z.maxX) / 2, y: 2.5, z: (z.minZ + z.maxZ) / 2 } } : { clip };
    }
    case "broken": case "repaired": { const s = map.stations[e.station]; return s ? { clip: e.type, at: s.pos } : null; }
    case "rollback": { const s = map.stations[e.station]; return s ? { clip: "broken", at: s.pos } : null; }
    case "offline": { const z = map.zones.find((q) => q.id === e.zone); return z ? { clip: "power-off", at: { x: (z.minX + z.maxX) / 2, y: 2.5, z: (z.minZ + z.maxZ) / 2 } } : null; }
    case "online": return { clip: "power-on" };
    case "urgent": return { clip: "alert" };
    case "urgentFailed": return null; // the device that breaks is heard
    case "shock": return { clip: "zap", at: e.pos };
    case "hint": case "scan": return { clip: "click" };
    case "hurt": return e.slot === me ? { clip: "hurt" } : body(e.slot, "wound");
    case "downed": case "revived": return e.slot === me ? { clip: e.type } : body(e.slot, e.type);
    case "help": return { clip: "help", at: e.pos };
    case "ghost": return e.slot === me ? { clip: "ghost" } : body(e.slot, "ghost");
    case "taskDone": return { clip: "task-done" };
    case "meeting": return { clip: "meeting" };
    case "meetingEnd": return { clip: "meeting-end" };
    case "layer": return { clip: e.intact ? "layer-up" : "layer-down" };
    case "door": return { clip: e.opening ? "cell-open" : "cell-stop" };
    case "cast": return e.slot === me ? { clip: "cast" } : body(e.slot, "cast");
    case "blink": return { clip: "awaken-network", at: e.from };
    case "zap": return { clip: "zap", at: e.from };
    case "pop": return { clip: "pop", at: e.pos };
    case "sweep": return { clip: "awaken-analyst", at: e.pos, gain: 0.55 };
    // The game plays these itself, once it knows who has changed and which skill has begun.
    case "awakening": case "castEnd": case "hijack": return null;
    case "chat": return null;
  }
}

/** What the boss utters when it begins an action in plain sight. The blows themselves come as events. */
export const BOSS_VOICE: Partial<Record<BossAction, string>> = { slam: "boss-slam-warn", charge: "boss-charge-warn", pulse: "boss-pulse-warn", roar: "boss-roar" };

/** What the feet stand on: carpet in the office, steel on the stairs and the mezzanine of the workshop. */
export const stepOn = (zone: string, y: number): string => (zone === "office" ? "step-soft" : zone === "workshop" && y > 0.1 ? "step-metal" : "step-hard");

/** Loudness of a step. Crouching is silent for the boss, so it is nearly silent here too. */
export const stepGain = (speed: number, crouched: boolean): number => (crouched ? 0.12 : speed > 5 ? 1 : 0.55);

/** 0-1: how close the danger is. */
export const tensionAt = (distance: number, action: BossAction): number => {
  const hunting = action !== "idle" && action !== "patrol" && action !== "stunned";
  return Math.round(Math.max(0, Math.min(1, (1.15 - distance / 24) * (hunting ? 1 : 0.6))) * 10) / 10;
};
