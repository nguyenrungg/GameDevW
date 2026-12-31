import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { matchConfig, officeMap, professionIds, type MatchEvent, type Vec3 } from "@its/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BOSS_VOICE, CLIPS, cueFor, stepGain, stepOn, tensionAt } from "../src/audio/cues.ts";
import { defaultSettings, loadSettings } from "../src/settings.ts";

const folder = fileURLToPath(new URL("../../../assets/audio/", import.meta.url));
const pos: Vec3 = { x: 1, y: 0, z: 2 };
const hidden = () => null, seen = () => pos;
const cue = (e: MatchEvent, where: (slot: number) => Vec3 | null = seen, boss = false) => cueFor(e, 0, where, officeMap, boss);
const EVENTS: MatchEvent[] = [
  { type: "shot", from: pos, to: pos }, { type: "swing", slot: 1 }, { type: "throw", item: "frag", pos, vel: pos },
  { type: "explosion", item: "frag", pos }, { type: "explosion", item: "stun", pos }, { type: "explosion", item: "smoke", pos },
  { type: "bossAttack", attack: "slam", pos }, { type: "bossAttack", attack: "charge", pos }, { type: "bossAttack", attack: "pulse", pos },
  { type: "bossStage", stage: 2 }, { type: "bossReleased" }, { type: "power", zone: null, on: false }, { type: "power", zone: "office", on: true },
  { type: "broken", station: 0 }, { type: "repaired", station: 0 }, { type: "meeting", by: 1 }, { type: "meetingEnd", out: 1, spy: null },
  { type: "hurt", slot: 0 }, { type: "hurt", slot: 1 }, { type: "downed", slot: 1 }, { type: "help", pos }, { type: "ghost", slot: 1 },
  { type: "revived", slot: 1, by: 2 }, { type: "taskDone", taskId: 0, kind: "main", title: "", goal: null, reward: null }, { type: "urgent", title: "", station: 0 }, { type: "online", zone: "office" }, { type: "shock", pos },
  { type: "layer", layer: "power", intact: false }, { type: "layer", layer: "security", intact: true }, { type: "door", opening: true }, { type: "door", opening: false },
  { type: "cast", slot: 1, skill: "support" }, { type: "blink", from: pos, to: pos }, { type: "zap", from: pos, to: pos }, { type: "pop", what: "shield", pos }, { type: "sweep", pos },
];

describe("sounds", () => {
  it("every event has a clip with a file, and every file is used", () => {
    const files = readdirSync(folder).map((f) => f.slice(0, -4));
    const clips = new Set(files.filter((f) => !/^(amb-|tension|heartbeat)/.test(f)).map((f) => f.replace(/-\d$/, "")));
    expect([...clips].sort()).toEqual(Object.keys(CLIPS).sort());
    for (const e of EVENTS) expect(CLIPS, JSON.stringify(e)).toHaveProperty([cue(e)!.clip]);
    for (const p of professionIds) expect(CLIPS).toHaveProperty([`awaken-${p}`]);
    for (const c of Object.values(BOSS_VOICE)) expect(CLIPS).toHaveProperty([c]);
    for (const z of officeMap.zones) expect(existsSync(`${folder}amb-${z.id}.ogg`), z.id).toBe(true);
  });

  it("says nothing about where a hidden player is", () => {
    for (const type of ["swing", "hurt"] as const) expect(cue({ type, slot: 1 }, hidden)).toBeNull();
    expect(cue({ type: "cast", slot: 1, skill: "network" }, hidden)).toBeNull();
    for (const type of ["layer", "door"] as const) expect(cue(type === "layer" ? { type, layer: "power", intact: false } : { type, opening: true }, hidden)).not.toHaveProperty("at");
    for (const type of ["downed", "ghost"] as const) expect(cue({ type, slot: 1 }, hidden)).toBeNull();
    expect(cue({ type: "revived", slot: 1, by: 2 }, hidden)).toBeNull();
    expect(cue({ type: "bossStage", stage: 2 }, hidden)).not.toHaveProperty("at");
  });

  it("a vote sounds the same whether or not a spy was found", () => {
    const end = (spy: boolean) => cue({ type: "meetingEnd", out: 1, spy });
    expect(end(true)).toEqual(end(false));
  });

  it("own wounds are heard inside, others at their place", () => {
    expect(cue({ type: "hurt", slot: 0 })).toEqual({ clip: "hurt" });
    expect(cue({ type: "hurt", slot: 1 })).toEqual({ clip: "wound", at: pos });
  });

  it("steps follow the floor and the pace", () => {
    expect([stepOn("office", 0), stepOn("workshop", 0), stepOn("workshop", 2.4), stepOn("lobby", 0)]).toEqual(["step-soft", "step-hard", "step-metal", "step-hard"]);
    expect(stepGain(1.8, true)).toBeLessThan(stepGain(4, false));
    expect(stepGain(4, false)).toBeLessThan(stepGain(6.5, false));
  });

  it("a boss that hunts nearby is the most tense", () => {
    expect(tensionAt(2, "chase")).toBe(1);
    expect(tensionAt(2, "patrol")).toBeLessThan(1);
    expect(tensionAt(40, "chase")).toBe(0);
  });

  it("warnings are as long as the wind-up of the attack", async () => {
    // @ts-expect-error plain JavaScript without types
    const { default: sounds } = await import("../../../scripts/audio/sounds.mjs");
    for (const a of ["slam", "charge", "pulse"] as const) {
      const [c] = (sounds as Record<string, { make(): Float32Array[] }>)[`boss-${a}-warn`]!.make();
      expect(c!.length / 48000).toBeCloseTo(matchConfig.boss.attacks[a].windup, 1);
    }
  });
});

describe("volume settings", () => {
  afterEach(() => vi.unstubAllGlobals());
  const load = (raw: string) => { vi.stubGlobal("localStorage", { getItem: () => raw }); return loadSettings(); };

  it("old settings get the usual loudness and keep the rest", () => {
    expect(load('{"quality":"high","sensitivity":2}')).toEqual({ ...defaultSettings, quality: "high", sensitivity: 2 });
  });
  it("silence is kept and nonsense is not", () => {
    expect(load('{"volume":0,"effects":9,"ambience":"loud"}')).toMatchObject({ volume: 0, effects: 1, ambience: defaultSettings.ambience });
  });
});
