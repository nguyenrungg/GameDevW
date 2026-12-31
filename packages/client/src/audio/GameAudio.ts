import type { AudioBus } from "@babylonjs/core/AudioV2/abstractAudio/audioBus";
import type { AudioEngineV2 } from "@babylonjs/core/AudioV2/abstractAudio/audioEngineV2";
import type { StaticSound } from "@babylonjs/core/AudioV2/abstractAudio/staticSound";
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { sweepSphere, zoneAt, type BossAction, type GameMap, type MatchEvent, type Vec3 } from "@its/shared";
import type { Settings } from "../settings.ts";
import { BOSS_VOICE, CLIPS, cueFor, stepGain, stepOn, tensionAt } from "./cues.ts";

const FILES = import.meta.glob<string>("../../../../assets/audio/*.ogg", { eager: true, query: "?url", import: "default" });
/** Loops carry this many seconds of themselves on both sides. Must match `LEAD` in scripts/audio/build.mjs. */
const LOOP_LEAD = 0.1;
const isLoop = (name: string) => name.startsWith("amb-") || name === "tension" || name === "heartbeat";
/** A wall between the ear and the source takes this much away. */
const BEHIND_WALL = 0.4;
/** Seconds between updates of the ear. Every change makes the browser compute all placed sounds sample by sample. */
const EAR_PACE = 0.05;

export interface Surroundings {
  /** Head of the player who is followed; the camera behind it would hear everything from the wrong place. */
  ear: Vec3;
  yaw: number;
  zone: string;
  powered: boolean;
  /** Null when it cannot be seen. */
  boss: { pos: Vec3; action: BossAction; step: number } | null;
  /** Little health left. */
  weak: boolean;
  /** Changes when something is picked up or used. */
  holding: string | null;
}

interface Voice { sound: StaticSound; pos: Vector3 | null }
interface Walker { half: number; air: number }
/** `left`: seconds until a fade to silence is over. */
interface Loop { sound: StaticSound; target: number; left: number }

/** Everything that is heard. Without a sound card, or if a file fails, the game goes on in silence. */
export class GameAudio {
  private engine: AudioEngineV2 | null = null;
  private effects: AudioBus | null = null;
  private background: AudioBus | null = null;
  private readonly clips = new Map<string, { voices: Voice[]; next: number }[]>();
  private readonly loops = new Map<string, Loop>();
  private readonly walkers = new WeakMap<object, Walker>();
  private readonly ear = new Vector3();
  private readonly turn = new Quaternion();
  private earAge = 0;
  private readonly played: Record<string, number> = {};
  private volumes: Pick<Settings, "volume" | "effects" | "ambience"> = { volume: 0, effects: 0, ambience: 0 };
  private started = false;
  private disposed = false;
  private boss: { action: BossAction; half: number; growl: number } | null = null;
  private holding: string | null = null;

  constructor(private readonly map: GameMap) {
    // Browsers allow sound only after the player has done something.
    document.addEventListener("click", this.onClick);
    document.addEventListener("keydown", this.start);
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  get ready(): boolean { return this.engine !== null; }

  private readonly onClick = (e: MouseEvent): void => {
    void this.start();
    const button = e.target instanceof Element ? e.target.closest("button, summary") : null;
    if (button) this.play("click");
  };

  private readonly onVisibility = (): void => this.applyVolumes();

  private readonly start = async (): Promise<void> => {
    if (this.started) return;
    this.started = true;
    document.removeEventListener("keydown", this.start);
    try {
      const { CreateAudioEngineAsync } = await import("@babylonjs/core/AudioV2/webAudio/webAudioEngine");
      if (this.disposed) return;
      // The helper for the iPhone mute switch plays a data: address, which our security policy forbids.
      const engine = await CreateAudioEngineAsync({ disableDefaultUI: true, disableIOSRingerSwitchWorkaround: true, listenerEnabled: true, listenerAutoUpdate: false, volume: 0 });
      if (this.disposed) { engine.dispose(); return; }
      this.effects = await engine.createBusAsync("effects");
      this.background = await engine.createBusAsync("background");
      if (this.disposed) { engine.dispose(); return; }
      this.engine = engine;
      this.applyVolumes();
      // Short sounds first; a few at a time, because rooms and characters may be loading too.
      const names = Object.entries(FILES).map(([path, url]) => ({ name: path.slice(path.lastIndexOf("/") + 1, -4), url })).sort((a, b) => Number(isLoop(a.name)) - Number(isLoop(b.name)));
      const work = async () => {
        for (let f = names.shift(); f && !this.disposed; f = names.shift()) {
          try { await this.load(engine, f.name, f.url); } catch (e) { if (!this.disposed) console.error(`Sound ${f.name} could not be loaded.`, e); }
        }
      };
      await Promise.all([work(), work(), work(), work()]);
    } catch (e) {
      if (!this.disposed) console.error("No sound on this device; the game goes on without it.", e);
    }
  };

  private async load(engine: AudioEngineV2, name: string, url: string): Promise<void> {
    const buffer = await engine.createSoundBufferAsync(url);
    if (this.disposed) return;
    if (isLoop(name)) {
      const sound = await engine.createSoundAsync(name, buffer, { loop: true, loopStart: LOOP_LEAD, loopEnd: buffer.duration - LOOP_LEAD, startOffset: LOOP_LEAD, volume: 0, outBusAutoDefault: false, maxInstances: 1 });
      this.unplugWhenDone(sound);
      this.loops.set(name, { sound, target: 0, left: 0 });
      return;
    }
    const clip = name.replace(/-\d$/, ""), { range, near = 1, voices = 1 } = CLIPS[clip]!;
    const list = await Promise.all(Array.from({ length: voices }, async (): Promise<Voice> => {
      const sound = await engine.createSoundAsync(name, buffer, {
        outBusAutoDefault: false, maxInstances: 1,
        ...(range ? { spatialEnabled: true, spatialAutoUpdate: false, spatialDistanceModel: "inverse", spatialMinDistance: near, spatialMaxDistance: range, spatialPanningModel: "equalpower" } : {}),
      });
      this.unplugWhenDone(sound);
      return { sound, pos: range ? new Vector3() : null };
    }));
    const files = this.clips.get(clip) ?? [];
    files.push({ voices: list, next: 0 });
    this.clips.set(clip, files);
  }

  /** Connected sounds cost processor time even while silent, and there are about a hundred. */
  private unplugWhenDone(sound: StaticSound): void {
    sound.onEndedObservable.add(() => { if (!this.disposed) sound.outBus = null; });
  }

  setVolumes(v: Pick<Settings, "volume" | "effects" | "ambience">): void {
    this.volumes = v;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.engine || !this.effects || !this.background) return;
    // The ear hears loudness in ratios; the square makes the slider feel even.
    this.engine.volume = this.volumes.volume ** 2;
    this.effects.volume = this.volumes.effects ** 2;
    // Another tab is in front: events of the match may still be heard, but a hum would only be a nuisance.
    this.background.volume = document.hidden ? 0 : this.volumes.ambience ** 2;
  }

  /** Without a place it is heard as if inside the head. */
  play(clip: string, at?: Vec3, gain = 1): void {
    const files = this.clips.get(clip);
    if (!files || this.engine?.state !== "running") return;
    const { range, gain: own = 1 } = CLIPS[clip]!;
    let volume = gain * own;
    if (at && range) {
      const d = Math.hypot(at.x - this.ear.x, at.y - this.ear.y, at.z - this.ear.z);
      if (d >= range) return;
      volume *= 1 - (d / range) ** 2;
      if (d > 1.5 && sweepSphere(this.map.boxes, this.ear, { x: at.x, y: at.y + 0.3, z: at.z }, 0) < 1) volume *= BEHIND_WALL;
    }
    const file = files[Math.floor(Math.random() * files.length)]!;
    const { sound, pos } = file.voices[file.next++ % file.voices.length]!;
    if (pos) {
      if (at) pos.set(at.x, at.y, at.z); else pos.copyFrom(this.ear);
      sound.spatial.position = pos;
      sound.spatial.update();
    }
    if (clip.startsWith("step") || clip === "swing" || clip === "wound" || clip === "boss-step") sound.playbackRate = 0.93 + Math.random() * 0.14;
    sound.outBus = this.effects;
    sound.play({ volume });
    this.played[clip] = (this.played[clip] ?? 0) + 1;
  }

  event(e: MatchEvent, me: number, where: (slot: number) => Vec3 | null): void {
    const cue = cueFor(e, me, where, this.map, this.boss !== null);
    if (cue) this.play(cue.clip, cue.at, cue.gain);
  }

  /** Once per frame, before `walk`. */
  update(dt: number, s: Surroundings): void {
    if (!this.engine) return;
    this.ear.set(s.ear.x, s.ear.y, s.ear.z);
    this.earAge += dt;
    if (this.earAge >= EAR_PACE) {
      this.earAge = 0;
      const { listener } = this.engine;
      listener.position = this.ear;
      // An unturned listener looks along -z, the game along +z.
      listener.rotationQuaternion = Quaternion.RotationYawPitchRollToRef(s.yaw + Math.PI, 0, 0, this.turn);
      listener.update();
    }
    for (const l of this.loops.values()) if (l.left > 0 && (l.left -= dt) <= 0 && l.target === 0) l.sound.stop();

    const here = s.powered ? `amb-${s.zone}` : "amb-dark";
    for (const [name, loop] of this.loops) if (name.startsWith("amb-")) this.fade(loop, name === here ? 1 : 0, s.powered ? 1.2 : 0.4);
    this.follow(s, dt);
    const { boss } = s, tension = this.loops.get("tension"), heart = this.loops.get("heartbeat");
    if (tension) this.fade(tension, boss ? tensionAt(Math.hypot(boss.pos.x - s.ear.x, boss.pos.z - s.ear.z), boss.action) : 0, boss ? 0.6 : 3);
    if (heart) this.fade(heart, s.weak ? 1 : 0, 0.8);

    // Dropping everything when downed is not worth a sound.
    if (s.holding !== this.holding && this.holding !== null && s.holding !== null && s.holding !== "null null") this.play("pickup");
    this.holding = s.holding;
  }

  private follow({ boss }: Surroundings, dt: number): void {
    if (!boss) { this.boss = null; return; }
    const half = Math.floor(boss.step * 2);
    const b = this.boss;
    if (!b) {
      // It came into view in the middle of something; a warning begun now would end too late.
      this.boss = { action: boss.action, half, growl: 0.4 };
      if (boss.action === "roar") this.play("boss-roar", boss.pos);
      return;
    }
    if (half !== b.half) { b.half = half; this.play("boss-step", boss.pos, boss.action === "patrol" ? 0.7 : 1); }
    if (boss.action !== b.action) {
      b.action = boss.action;
      const voice = BOSS_VOICE[boss.action];
      if (voice) { this.play(voice, { ...boss.pos, y: boss.pos.y + 2 }); b.growl = 3; }
    }
    b.growl -= dt;
    if (b.growl <= 0 && /^(idle|patrol|search|chase)$/.test(boss.action)) {
      this.play("boss-growl", { ...boss.pos, y: boss.pos.y + 2 });
      b.growl = (boss.action === "chase" ? 2.5 : 5) + Math.random() * 3;
    }
  }

  /** Feet of one person, in time with the legs on screen. */
  walk(who: { readonly step: number }, p: { pos: Vec3; speed: number; crouched: boolean; grounded: boolean; downed?: boolean }, dt: number, self = false): void {
    const half = Math.floor(who.step * 2);
    let w = this.walkers.get(who);
    if (!w) this.walkers.set(who, w = { half, air: 0 });
    const at = self ? undefined : p.pos;
    if (!p.grounded) w.air += dt;
    else {
      if (w.air > 0.3 && !p.downed) this.play("land", at, Math.min(1, w.air));
      w.air = 0;
      if (half !== w.half && p.speed > 0.6 && !p.downed) this.play(stepOn(zoneAt(this.map, p.pos.x, p.pos.z)?.id ?? "", p.pos.y), at, stepGain(p.speed, p.crouched) * (self ? 0.7 : 1));
    }
    w.half = half;
  }

  private fade(l: Loop, target: number, duration: number): void {
    if (l.target === target) return;
    if (l.sound.activeInstancesCount === 0) { l.sound.outBus = this.background; l.sound.play(); }
    l.target = target;
    l.left = target === 0 ? duration + 0.1 : 0;
    l.sound.setVolume(target, { duration });
  }

  /** For automated tests. */
  debug() {
    return {
      state: this.engine?.state ?? "off", clips: [...this.clips.values()].reduce((n, f) => n + f.length, 0), loops: this.loops.size, files: Object.keys(FILES).length,
      played: { ...this.played }, sounding: [...this.loops].filter(([, l]) => l.target > 0).map(([n, l]) => ({ name: n, target: l.target, volume: l.sound.volume })),
      volumes: this.engine && { all: this.engine.volume, effects: this.effects!.volume, background: this.background!.volume },
    };
  }

  dispose(): void {
    this.disposed = true;
    document.removeEventListener("click", this.onClick);
    document.removeEventListener("keydown", this.start);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.engine?.dispose();
    this.engine = null;
  }
}
