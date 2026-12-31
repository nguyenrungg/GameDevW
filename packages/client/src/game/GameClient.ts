import { Engine } from "@babylonjs/core/Engines/engine";
import { SceneInstrumentation } from "@babylonjs/core/Instrumentation/sceneInstrumentation";
import type { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Scene } from "@babylonjs/core/scene";
import {
  Button, type Box, TICK_DT, atGate, awakenedSkills, createMoveState, gated, hub, slotOf, isPart, isWeapon, lootName, parts, lobbyConfig, goals, matchConfig, rewards, professionIds, sweepSphere, weaponIds, zoneAt,
  lookIds, type EntityTuple, type GameMap, type GatedMap, type Ground, type HubStation, type LobbyEvent, type LobbySnapshot, type RoomView as Room, type LookId, type MatchEvent, type MatchState, type MoveInput, type PlayerView, type ProfessionId, type SecurityCamera, type SelfInfo, type Snapshot, type TaskView, type Vec3,
} from "@its/shared";
import { RemoteTrack, ServerClock, newPose, type RemotePose } from "../net/Interpolation.ts";
import type { NetClient, RequestError } from "../net/NetClient.ts";
import { Prediction } from "../net/Prediction.ts";
import { LAYER, awakenedError, noteText, ownSkill, skillError } from "../ui/skills.ts";
import { errorText, needText } from "../ui/text.ts";
import type { Quality, Settings } from "../settings.ts";
import { GameAudio } from "../audio/GameAudio.ts";
import { AwakeningFx, type Charged } from "./AwakeningFx.ts";
import { CharacterRenderer, type Character, type Pose } from "./CharacterRenderer.ts";
import type { HudStore } from "./hudStore.ts";
import { InputManager, type Action } from "./InputManager.ts";
import type { AssetLibrary } from "./AssetLibrary.ts";
import type { ContactShadows } from "./ContactShadows.ts";
import { MapRenderer } from "./MapRenderer.ts";
import { visibleZones } from "./portals.ts";
import { PORTALS, ROOMS, type RoomSpec } from "./rooms.ts";
import type { RoomView } from "./RoomView.ts";
import type { HubStage } from "./HubStage.ts";
import type { MenuStage } from "./MenuStage.ts";
import type { Showroom } from "./Showroom.ts";
import type { Models } from "./Models.ts";
import { softDot } from "./softDot.ts";
import { Nameplates } from "./Nameplates.ts";
import { WorldView } from "./WorldView.ts";
import { ThirdPersonCamera } from "./ThirdPersonCamera.ts";

const QUALITY: Record<Quality, { scaling: number; shadow: number; bloom: boolean }> = {
  low: { scaling: 1.5, shadow: 0, bloom: false },
  medium: { scaling: 1, shadow: 1024, bloom: false },
  high: { scaling: 1, shadow: 2048, bloom: true },
};
const MAX_FRAME = 0.1;
/** The chamber behind the menu moves slowly: 30 pictures a second look the same and halve the work. A little less than 1/30, because frames are never exactly on time. */
const MENU_FRAME = 1 / 30 - 0.004;
const HUD_INTERVAL = 0.125;
const NONE: never[] = [];

/** What E does at the current place. */
type Target =
  | { kind: "repair" | "meeting" | "blocked"; text: string }
  | { kind: "switch"; text: string; id: number } | { kind: "monitor" | "release"; text: string }
  | { kind: "revive" | "loot"; text: string } | { kind: "station"; text: string; tasks: TaskView[] };

interface Actor {
  motion: Prediction;
  view: Character;
  pose: Pose;
}

interface Remote {
  track: RemoteTrack;
  view: Character;
  pose: RemotePose;
}

/** Figures for screenshots of characters. */
interface DebugCast {
  /** `power` shows someone as an awakened spy. */
  people?: (Pose & { slot: number; job?: ProfessionId; look?: LookId; power?: ProfessionId; changing?: boolean })[];
  boss?: Snapshot["boss"]; loot?: MatchState["loot"]; fields?: MatchState["fields"]; drones?: Snapshot["drones"];
}

/** The film of the escape: from outside the gate towards the boss, in seconds. */
const FILM = { time: 3.3, from: { x: 42.6, y: 2.5, z: 1.9 }, to: { x: 46.4, y: 1.7, z: 0.5 } };

/** Owns the engine, the scene and the loop, and wires the systems together. Rules live in `@its/shared`. */
export class GameClient {
  private readonly engine: Engine;
  private readonly scene: Scene;
  private readonly input: InputManager;
  private readonly camera: ThirdPersonCamera;
  private readonly mapView: MapRenderer;
  private readonly stats: SceneInstrumentation;
  private readonly resize: ResizeObserver;
  private readonly player: Actor;
  private readonly characters: CharacterRenderer;
  private readonly nameplates: Nameplates;
  private readonly remotes = new Map<number, Remote>();
  /** Players who have just become ghosts. The server says no more about them; they fall down and vanish. */
  private leaving: { view: Character; pose: Pose; left: number }[] = [];
  private readonly world: WorldView;
  private readonly fx: AwakeningFx;
  /** Skill each awakened spy is preparing. */
  private readonly casts = new Map<number, ProfessionId>();
  /** Spies who change as soon as it is known who they are. */
  private changing: number[] = [];
  /** After this moment a change is over, also for those who come into view later. */
  private changeBy = 0;
  private drones: Snapshot["drones"] = [];
  private tracks: Snapshot["tracks"] = [];
  private fields: MatchState["fields"] = [];
  private fieldsAt = 0;
  private bossShield = 0;
  /** Seconds since the escape began to be shown, and since the own change. Null when neither is on screen. */
  private film: number | null = null;
  private turn: number | null = null;
  private readonly audio: GameAudio;
  private match: MatchState | null = null;
  private me: SelfInfo | null = null;
  private bossHp: number | null = null;
  private bossStage = 1;
  private bossSeen = false;
  private practicePower = true;
  private slot = 0;
  /** Slot a ghost follows. */
  private watching: number | null = null;
  /** The security camera last watched, where the next look begins. */
  private lastCamera = 0;
  /** Where the player was looking before turning to the monitor. */
  private viewBefore: { yaw: number; pitch: number } | null = null;
  /** Place and power of the picture on screen: the character's, or the camera's. */
  private readonly scenePlace: Vec3 = { x: 0, y: 0, z: 0 };
  private scan: Snapshot["scan"] = null;
  /** The newest note already announced. Null until the first state of a match: a reload must not repeat old ones. */
  private lastNote: number | null = null;
  /** A functional role is still to be chosen. */
  private attackShown = 0;
  private clock = new ServerClock();
  /** True while the server owns the match; false in practice mode and behind the menus. */
  private online = false;
  /** Stand-ins for other players, for load testing before networking exists (`?bots=14`). */
  private bots: Actor[] = [];
  /** Figures placed for pictures. */
  private dummies: { view: Character; pose: Pose }[] = [];
  private readonly names = new Map<number, string>();
  /** What everyone says their profession is. */
  private readonly claims = new Map<number, ProfessionId | null>();
  private quality: Quality | null = null;
  private assets: AssetLibrary | null = null;
  private readonly rooms: RoomView[] = [];
  private models: Models | null = null;
  private surroundings: RoomView | null = null;
  private contact: ContactShadows | null = null;
  private stage: MenuStage | null = null;
  /** The hall where a room waits, and whether this player is in it. */
  private hub: HubStage | null = null;
  private hall = false;
  private room: Room | null = null;
  private rehearsed = false;
  /** In the match, but it has not begun: views of the map still to be drawn behind the cover. Null once it runs. */
  private tour: { pos: Vec3; at: Vec3 }[] | null = null;
  /** The character in the menu. Null until its model is loaded. */
  showroom: Showroom | null = null;
  /** The character of this player. */
  private look: LookId = "default";
  private readonly looks = new Map<number, LookId>();
  private showroomAsked = false;
  private choosing = false;
  /** The menu covers the screen: its chamber is drawn instead of the map. */
  private atMenu = true;
  private stageAsked = false;
  private scale = 1;
  private readonly calmSystem = matchMedia("(prefers-reduced-motion: reduce)");
  private calmChosen = false;
  /** Asked for by the system or in the settings: no shaking, no camera films. */
  private readonly calm = { matches: this.calmSystem.matches };
  private wantBloom = false;
  private bloom: DefaultRenderingPipeline | null = null;
  /** Steps taken below the chosen quality because this machine is too slow for it. */
  private relief = 0;
  /** Frames of the match still to be drawn unseen behind the menu, so that shaders and textures are ready when the match begins. */
  private warm = 0;
  private menuTime = 0;
  private modelsSettled = false;
  private slowFor = 0;
  private readonly feet: { pos: Vec3; size: number }[] = [];
  private accumulator = 0;
  private last = performance.now();
  private hudTimer = 0;
  private tick = 0;
  private readonly frames = new Float32Array(120);
  private frameIndex = 0;
  private readonly cameraFeet: Vec3 = { x: 0, y: 0, z: 0 };

  /** The gates around the boss follow the match. Everything below shares this map, so it sees them open. */
  private readonly gates: GatedMap;
  private readonly map: GameMap;
  /** Stop only the camera. */
  private readonly blinds: Box[];

  constructor(canvas: HTMLCanvasElement, source: GameMap, private readonly hud: HudStore, private readonly net: NetClient, settings: Settings, bots = 0) {
    this.gates = gated(source);
    const map = this.map = this.gates.map;
    this.engine = new Engine(canvas, true, { stencil: false, powerPreference: "high-performance" });
    // Decodes images outside the main thread. As image elements, each light map stopped the game for 60 ms or more.
    this.engine._features.forceBitmapOverHTMLImageElement = true;
    if (this.engine.webGLVersion < 2) {
      this.engine.dispose();
      throw new Error("WebGL2 is not available");
    }
    this.scene = new Scene(this.engine);
    this.scene.useRightHandedSystem = true;
    this.scene.skipPointerMovePicking = true;
    this.scene.detachControl(); // InputManager reads the mouse. Babylon's own handler would cancel every press before it arrives there
    this.scene.clearColor = new Color4(0.06, 0.08, 0.13, 1);
    this.scene.ambientColor = Color3.Black();

    this.mapView = new MapRenderer(this.scene, source, ROOMS.map((r) => r.zone));
    this.world = new WorldView(this.scene, map);
    this.fx = new AwakeningFx(this.scene);
    this.audio = new GameAudio(map);
    this.characters = new CharacterRenderer(this.scene);
    const actor = (i: number): Actor => {
      const s = createMoveState(map.spawns[i % map.spawns.length]!);
      return { motion: new Prediction(map, s), view: this.characters.create(i), pose: { pos: { ...s.pos }, speed: 0, heading: 0, crouched: false, grounded: true } };
    };
    this.player = actor(0);
    for (let i = 1; i <= bots; i++) {
      const b = actor(i);
      b.view.setJob(professionIds[i % professionIds.length]!);
      b.view.setLook(lookIds[i % lookIds.length]!);
      this.bots.push(b);
    }

    this.blinds = ROOMS.flatMap((r) => [...r.shell, ...r.overhead]);
    this.camera = new ThirdPersonCamera(this.scene, map, this.blinds);
    this.nameplates = new Nameplates(canvas, this.scene, this.camera.camera, map);
    this.input = new InputManager(canvas, {
      onMenu: () => this.openMenu(),
      onLockChange: (pointerLocked) => hud.set({ pointerLocked }),
      onInfo: (infoOpen) => { if (hud.get().infoOpen !== infoOpen) hud.set({ infoOpen }); },
      onTap: (a) => this.onTap(a),
    });
    this.stats = new SceneInstrumentation(this.scene);
    this.stats.captureFrameTime = true;
    this.applySettings(settings);

    hud.sound = (clip) => this.audio.play(clip);

    void this.loadModels();

    this.resize = new ResizeObserver(() => this.engine.resize());
    this.resize.observe(canvas);
    this.engine.runRenderLoop(this.frame);
    net.onSnapshot = (s) => this.onSnapshot(s);
    net.onEvents = (e) => { if (this.online) for (const x of e) this.onEvent(x); };
    net.onMatch = (s) => this.setMatch(s);
    net.onLobby = (s) => this.onLobby(s);
    net.onLobbyEvent = (e) => this.onLobbyEvent(e);
  }

  /** The game can be played at once with plain shapes; models replace them when they arrive. */
  private async loadModels(): Promise<void> {
    try {
      this.hud.set({ loading: 0 });
      const [{ AssetLibrary }, { RoomView }, { Models }, { ContactShadows }] = await Promise.all([import("./AssetLibrary.ts"), import("./RoomView.ts"), import("./Models.ts"), import("./ContactShadows.ts")]);
      if (this.scene.isDisposed) return;
      const assets = this.assets = new AssetLibrary(this.scene, (loading) => this.hud.set({ loading }));
      this.contact = new ContactShadows(this.scene, softDot(this.scene));
      // Someone who looks at the menu should see its background first.
      if (this.atMenu) await this.loadStage(assets);
      if (this.scene.isDisposed) return;
      // One failed part must not take the others with it.
      const people = Models.load(this.scene, assets).then((models) => {
        if (this.scene.isDisposed) return;
        this.models = models;
        this.characters.useModels(models);
        this.world.useModels(models);
        void this.fx.warmUp();
        this.warm = 6;
      });
      const show = async (spec: RoomSpec) => {
        const room = await RoomView.create(this.scene, assets, spec);
        if (this.scene.isDisposed) return;
        this.rooms.push(room);
        this.warm = 6;
        this.mapView.enterRoom(spec.zone, spec.shell);
        this.world.modelled.add(spec.zone);
        if (this.quality) room.setQuality(this.relief ? "low" : this.quality);
        room.setGates(this.gates.open);
        if (this.match) this.world.setDevices(this.match);
      };
      // What a match starts with comes first. The others follow one by one, because the game may already be running.
      const results = await Promise.allSettled([people, this.loadHub(assets), ...ROOMS.slice(0, 2).map(show)]);
      for (const spec of ROOMS.slice(2)) results.push(...await Promise.allSettled([show(spec)]));
      if (this.rooms.length === ROOMS.length) {
        // Baked shadows everywhere: nothing is left that would show the live ones.
        this.mapView.complete();
        this.world.castShadows(null);
        this.warm = 12;
        this.characters.castShadows(null);
      }
      const failed = results.find((r) => r.status === "rejected");
      if (failed) throw failed.reason;
    } catch (e) {
      if (!this.scene.isDisposed) console.error("Models could not be loaded; plain shapes stay.", e);
    } finally {
      this.modelsSettled = true;
      if (!this.scene.isDisposed) this.hud.set({ loading: null });
    }
  }

  private async loadHub(assets: AssetLibrary): Promise<void> {
    const { HubStage } = await import("./HubStage.ts");
    const h = await HubStage.create(this.scene, assets);
    if (this.scene.isDisposed) return;
    this.hub = h;
    if (this.quality) h.setQuality(this.relief ? "low" : this.quality);
    h.setVisible(this.hall);
    this.showRoom();
    this.hud.set({ hallReady: true });
  }

  private async loadStage(assets: AssetLibrary): Promise<void> {
    if (this.stageAsked) return;
    this.stageAsked = true;
    try {
      const { MenuStage } = await import("./MenuStage.ts");
      const stage = await MenuStage.create(this.scene, assets);
      if (this.scene.isDisposed) return;
      this.stage = stage;
      stage.setQuality(this.quality ?? "medium");
      stage.setVisible(this.atMenu);
      stage.choosing = this.choosing;
      if (this.bloom) this.scene.postProcessRenderPipelineManager.attachCamerasToRenderPipeline("bloom", stage.camera);
      this.hud.set({ menuReady: true });
    } catch (e) {
      if (!this.scene.isDisposed) console.error("The background of the menu could not be loaded; its picture stays.", e);
    }
  }

  /** The menu covers the screen, or uncovers the game. */
  showMenu(on: boolean): void {
    if (this.atMenu && !on && this.quality && this.relief === 0) void this.setBloom(QUALITY[this.quality].bloom); // the menu may have gone without
    this.atMenu = on;
    this.slowFor = 0;
    this.stage?.setVisible(on);
    this.showroom?.setVisible(on);
    if (!on || !this.assets || !this.modelsSettled) return;
    void this.loadStage(this.assets); // it was skipped, because a match had begun already
  }

  /** The character screen is open, or closed. */
  choose(on: boolean): void {
    this.choosing = on;
    if (this.stage) this.stage.choosing = on;
    if (!on) this.showroom?.relax();
  }

  /** Shows a character on the pedestal without choosing it. False when it could not be loaded; the one before then stays. */
  async tryOn(look: LookId): Promise<boolean> {
    try {
      await this.showroom?.wear(look);
      return true;
    } catch (e) {
      if (!this.scene.isDisposed) console.error("The character could not be loaded.", e);
      return false;
    }
  }

  /** The character this player has chosen. */
  setLook(look: LookId): void {
    this.look = look;
    if (!this.online && !this.hall) this.player.view.setLook(look);
    void this.tryOn(look);
  }

  /** Needs the chamber and the model, which may both still be on their way. */
  private async loadShowroom(): Promise<void> {
    const { stage, models } = this;
    if (this.showroom || this.showroomAsked) return;
    if (!stage || !models) {
      if (this.modelsSettled) { this.showroomAsked = true; this.hud.set({ showroom: "failed" }); }
      return;
    }
    this.showroomAsked = true;
    try {
      const { Showroom } = await import("./Showroom.ts");
      const s = await Showroom.create(this.scene, models, stage.env, this.look);
      if (this.scene.isDisposed) return;
      this.showroom = s;
      s.setVisible(this.atMenu);
      void this.tryOn(this.look); // it may have changed meanwhile
      this.hud.set({ showroom: "ready" });
    } catch (e) {
      if (this.scene.isDisposed) return;
      console.error("The character could not be shown.", e);
      this.hud.set({ showroom: "failed" });
    }
  }

  /** The background leans a little towards the pointer, -1 to 1. */
  lean(x: number, y: number): void {
    if (this.stage) { this.stage.pointer.x = x; this.stage.pointer.y = y; }
  }

  /** The room waits: this player walks about in the hall. The server decides where everyone is, as in a match. */
  enterHall(slot: number): void {
    this.hall = true;
    this.slot = slot;
    this.hud.clearMatch();
    this.clock = new ServerClock();
    for (const b of this.bots) b.view.dispose();
    this.bots = [];
    this.goTo(hub, slot);
    this.frameIndex = this.slowFor = 0;
    this.input.yaw = 0;
    this.input.pitch = 0.12;
    this.hub?.setVisible(true);
    this.showRoom();
    this.walkHall(true);
  }

  leaveHall(): void {
    if (!this.hall || this.scene.isDisposed) return;
    this.hall = false;
    for (const slot of [...this.remotes.keys()]) this.removeRemote(slot);
    this.nameplates.remove(this.slot);
    this.hub?.setVisible(false);
    this.hud.set({ hallPanel: null });
    this.goTo(this.map, 0);
    this.hud.clearMatch();
    this.openMenu();
  }

  /** False while a panel needs the mouse and the keys. */
  walkHall(on: boolean): void {
    if (!this.hall) return;
    if (on) this.input.enableFree(); else this.input.disable();
    this.hud.set({ mode: "hall" });
  }

  /** Everything here works with one place at a time: the map, or the hall. */
  private goTo(place: Ground, slot: number): void {
    this.player.motion.place = place;
    this.camera.moveTo(place, place === hub ? hub.overhead : this.blinds);
    this.nameplates.moveTo(place, place === hub);
    this.respawn(slot);
  }

  /** The server started a match and this player takes part in it. `waiting`: it begins once everyone has built the map. */
  enterMatch(slot: number, waiting: boolean): void {
    this.online = true;
    this.hud.set({ mapReady: false });
    this.rehearsed = false;
    this.tour = waiting ? this.map.zones.flatMap((z) => {
      const x = (z.minX + z.maxX) / 2, c = (z.minZ + z.maxZ) / 2;
      return [1, -1].map((s) => ({ pos: { x, y: 1.7, z: c }, at: { x: x + s * 5, y: 1.2, z: c + s * 5 } }));
    }) : null;
    const start = this.map.spawns[slot]!;
    this.tour?.push(...[1, -1].map((s) => ({ pos: { x: start.x, y: 2.2, z: start.z - s * 3 }, at: { x: start.x, y: 0.8, z: start.z + s * 3 } })));
    this.slot = slot;
    this.hud.clearMatch();
    this.lastNote = null;
    this.setMatch(this.net.get().match);
    this.player.view.setLook(this.looks.get(slot) ?? this.look);
    this.clock = new ServerClock();
    for (const b of this.bots) b.view.dispose();
    this.bots = [];
    this.respawn(slot);
    if (!waiting) return;
    // The others already stand at their places, so that nobody has to be built in the first moment of the match.
    for (const p of this.room?.players ?? []) if (p.inMatch && p.slot !== slot) {
      const o = this.remote(p.slot);
      Object.assign(o.pose.pos, this.map.spawns[p.slot]);
      o.pose.grounded = true;
    }
  }

  /** Everyone begins now. */
  private begin(): void {
    if (!this.tour) return;
    this.tour = null;
    if (!this.match) this.world.clear();
    this.frameIndex = this.slowFor = 0; // how long loading took says nothing about this machine
    this.input.yaw = 0;
    this.input.pitch = 0.25;
    this.play();
  }

  /** Behind the cover: draws every room once, so that nothing has to be uploaded or compiled when the match begins. */
  private prepare(dt: number): void {
    const next = this.modelsSettled ? this.tour!.shift() : undefined;
    if (!next) {
      if (this.modelsSettled && !this.hud.get().mapReady && this.scene.isReady()) this.hud.set({ mapReady: true });
      if (this.hud.get().mapReady) return;
    } else {
      if (!this.rehearsed) { this.rehearsed = true; this.world.rehearse(this.player.pose.pos); }
      this.camera.watch(next.pos, next.at);
      this.present(this.player, 1, dt);
      for (const o of this.remotes.values()) o.view.update(o.pose, dt);
      this.world.update(dt);
      this.mapView.setPower(true, dt);
    }
    if (this.scene.activeCamera !== this.camera.camera) this.scene.activeCamera = this.camera.camera;
    for (const r of this.rooms) { r.setVisible(true); r.update(dt); }
    this.lightPeople();
    this.scene.render();
  }

  /** Back to practice mode or the menus. */
  leaveMatch(): void {
    if (!this.online || this.scene.isDisposed) return;
    this.online = false;
    this.tour = null;
    for (const slot of [...this.remotes.keys()]) this.removeRemote(slot);
    for (const l of this.leaving) l.view.dispose();
    this.leaving = [];
    this.player.view.setLook(this.look);
    this.respawn(0);
    this.match = this.me = this.bossHp = this.watching = this.scan = this.film = this.turn = null;
    this.player.view.power = null;
    this.casts.clear();
    this.changing = [];
    this.drones = this.tracks = this.fields = [];
    this.fx.clear();
    this.world.clear();
    this.setGates(false);
    this.hud.clearMatch();
    this.openMenu();
  }

  setRoom(room: Room | null): void {
    this.room = room;
    this.setPlayers(room?.players ?? []);
    this.showRoom();
  }

  /** The hall shows what everyone may know of the room, and opens its gate for the countdown. */
  private showRoom(): void {
    if (!this.hall || !this.room) return;
    this.hub?.setRoom(this.room);
    this.hub?.setGate(this.room.phase === "countdown");
    this.label(this.slot);
  }

  /** Names shown above the others. */
  private setPlayers(players: readonly PlayerView[]): void {
    this.names.clear();
    this.claims.clear();
    this.looks.clear();
    for (const p of players) { this.names.set(p.slot, p.name); this.claims.set(p.slot, p.claimed); this.looks.set(p.slot, p.look); }
    if (this.online || this.hall) {
      this.player.view.setJob(this.claims.get(this.slot) ?? null);
      this.player.view.setLook(this.looks.get(this.slot) ?? this.look);
    }
    for (const [id, o] of this.remotes) { const slot = slotOf(id); this.label(id); o.view.setJob(this.claims.get(slot) ?? null); o.view.setLook(this.looks.get(slot) ?? "default"); }
  }

  /** Call from a click handler. */
  play(): void {
    this.input.enable();
    this.hud.set({ mode: "playing" });
    if (this.online) this.hud.showRole();
  }

  /** A task window needs the mouse. The match goes on around the player. */
  openTask(): void {
    this.input.disable();
    this.hud.set({ mode: "task" });
  }

  openMenu(): void {
    if (this.hall) { this.hud.set({ hallPanel: null, chatOpen: false }); return; }
    this.input.disable();
    this.hud.set({ mode: "menu", panel: null });
  }

  /** The result is on screen. */
  matchOver(won: boolean): void { this.audio.play(won ? "win" : "lose"); }

  applySettings(s: Settings): void {
    this.audio.setVolumes(s);
    this.calmChosen = s.reduceMotion;
    this.calm.matches = this.calmChosen || this.calmSystem.matches;
    this.input.sensitivity = s.sensitivity;
    this.input.invertY = s.invertY;
    if (s.quality === this.quality && s.scale === this.scale) return;
    this.scale = s.scale;
    this.quality = s.quality;
    this.relief = this.slowFor = 0;
    const q = QUALITY[s.quality];
    this.fx.setQuality(s.quality);
    this.engine.setHardwareScalingLevel(q.scaling / s.scale);
    for (const r of this.rooms) r.setQuality(s.quality);
    this.hub?.setQuality(s.quality);
    this.stage?.setQuality(s.quality);
    void this.setBloom(q.bloom);
    const shadows = this.mapView.setShadowSize(q.shadow);
    this.world.castShadows(shadows);
    this.characters.castShadows(shadows);
  }

  /** Called about eight times a second. Below 48 fps, or missing frames, for two seconds: fewer effects first, then fewer pixels. */
  private relieve(median: number, mean: number, p95: number): void {
    if (!this.modelsSettled || document.hidden) return;
    this.slowFor = mean > 21 || p95 > median * 1.6 ? this.slowFor + HUD_INTERVAL : Math.max(0, this.slowFor - HUD_INTERVAL / 4);
    if (this.slowFor < 2 || this.relief >= 5) return;
    this.slowFor = 0;
    // The menu saves on its own mirror, particles and bloom; the match keeps what the player chose.
    if (this.atMenu) {
      if (this.stage && this.stage.quality !== "low") this.stage.setQuality("low"); else if (this.stage) void this.setBloom(false);
      return;
    }
    this.relief++;
    this.fx.setQuality("low");
    void this.setBloom(false);
    for (const r of this.rooms) r.setQuality("low");
    this.hub?.setQuality("low");
    if (this.relief > 1) this.engine.setHardwareScalingLevel((QUALITY[this.quality!].scaling + (this.relief - 1) * 0.15) / this.scale);
  }

  private async setBloom(on: boolean): Promise<void> {
    this.wantBloom = on;
    if (!on) { this.bloom?.dispose(); this.bloom = null; return; }
    const { DefaultRenderingPipeline } = await import("@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline");
    if (!this.wantBloom || this.bloom || this.scene.isDisposed) return;
    const p = new DefaultRenderingPipeline("bloom", false, this.scene, [this.camera.camera, ...(this.stage ? [this.stage.camera] : [])]);
    p.imageProcessingEnabled = false; // materials do their own
    p.samples = 4;
    p.bloomEnabled = true;
    p.bloomThreshold = 0.72;
    p.bloomWeight = 0.28;
    p.bloomKernel = 48;
    p.bloomScale = 0.5;
    this.bloom = p;
  }

  /** Sets the scene for screenshots and benchmarks. Practice mode only, so it cannot help in a match. */
  debugStage(s: { x: number; y: number; z: number; yaw: number; pitch: number; power: boolean; camera?: number; cast?: DebugCast; boss?: Snapshot["boss"]; gates?: boolean; devices?: MatchState }): void {
    if (this.online || this.hall) return;
    if (s.devices) this.world.setDevices(s.devices);
    if (s.gates !== undefined) this.setGates(s.gates);
    if (s.boss) this.world.setBoss(s.boss);
    const { cast } = s;
    if (cast) {
      for (const b of this.bots) b.view.dispose();
      this.bots = [];
      for (const d of this.dummies) d.view.dispose();
      this.dummies = (cast.people ?? []).map(({ slot, job, look, power, changing, ...p }) => {
        const view = this.characters.create(slot, look);
        view.setJob(job ?? null);
        view.power = power ?? null;
        if (changing && power) { view.awaken(); this.fx.awaken(p.pos, power); }
        return { view, pose: p };
      });
      this.world.setBoss(cast.boss ?? null);
      this.world.setLoot(cast.loot ?? []);
      this.fields = cast.fields ?? [];
      this.fieldsAt = performance.now();
      this.drones = cast.drones ?? [];
      this.bossShield = cast.boss?.shield ?? 0;
    }
    this.debugCamera = s.camera ?? null;
    this.player.motion.reset(createMoveState({ x: s.x, y: s.y, z: s.z }));
    this.input.yaw = s.yaw;
    this.input.pitch = s.pitch;
    this.practicePower = s.power;
  }

  /** Plays one clip for tests. */
  debugSound(clip: string, at?: Vec3): void { this.audio.play(clip, at); }

  /** Read-only view for automated tests. */
  debugSnapshot() {
    const s = this.player.motion.curr;
    return {
      tick: this.tick, pos: { ...s.pos }, vel: { ...s.vel }, yaw: this.input.yaw, pitch: this.input.pitch,
      grounded: s.grounded, crouched: s.crouched, sprinting: s.sprinting, stamina: s.stamina,
      zone: zoneAt(this.map, s.pos.x, s.pos.z)?.id ?? null, cameraDistance: this.camera.distance,
      camera: this.camera.camera.position.asArray(), ready: this.modelsSettled && this.scene.isReady(), rooms: this.rooms.length, characters: this.models !== null, lab: this.rooms.length === ROOMS.length, relief: this.relief, stats: this.hud.get().stats,
      fx: this.fx.drawn, film: this.film, casts: [...this.casts.keys()], tracks: this.tracks, bossShield: this.bossShield,
      scan: this.scan, me: this.me, bossHp: this.bossHp, bossSeen: this.bossSeen, gatesOpen: this.gates.open, prompt: this.target()?.text ?? "", watching: this.watching,
      hall: this.hall ? { drawn: this.hub !== null, modelled: this.hub?.room != null, size: this.remotes.size + 1 } : null, waiting: this.tour !== null,
      match: this.match, slot: this.slot, menu: this.atMenu && this.stage ? { ...this.measure(), quality: this.stage.quality } : null, showroom: this.atMenu && this.showroom ? { angle: this.showroom.angle, clip: this.showroom.clip, look: this.showroom.look } : null,
      look: this.player.view.shown, figures: [...this.bots, ...this.dummies].map((b) => b.view.shown), looks: this.models?.loadedLooks ?? [], textures: this.scene.textures.length, materials: this.scene.materials.length,
      meshes: this.scene.meshes.length, engines: Engine.Instances.length, online: this.online,
      audio: this.audio.debug(),
      lastError: this.player.motion.lastError, maxError: this.player.motion.maxError,
      remotes: [...this.remotes].map(([slot, o]) => ({ slot, mark: o.view.job, look: o.view.shown, ...o.pose, power: o.view.power, pos: { ...o.pose.pos } })),
    };
  }

  dispose(): void {
    this.engine.stopRenderLoop(this.frame);
    this.resize.disconnect();
    this.input.dispose();
    this.net.onSnapshot = this.net.onEvents = this.net.onMatch = this.net.onLobby = this.net.onLobbyEvent = null;
    this.audio.dispose();
    this.nameplates.dispose();
    this.stats.dispose();
    for (const r of this.rooms) r.dispose();
    this.showroom?.dispose();
    this.stage?.dispose();
    this.hub?.dispose();
    this.assets?.dispose();
    this.scene.dispose();
    this.engine.dispose();
  }

  private readonly frame = (): void => {
    const now = performance.now();
    const elapsed = (now - this.last) / 1000;
    this.last = now;
    this.frames[this.frameIndex++ % this.frames.length] = elapsed * 1000;
    const dt = Math.min(elapsed, MAX_FRAME);

    this.accumulator += dt;
    while (this.accumulator >= TICK_DT) {
      this.accumulator -= TICK_DT;
      const input = this.input.sample();
      if (this.tour) continue; // nobody moves before everyone can
      const served = this.online || this.hall;
      if (served) this.net.sendInput(input);
      if (this.me?.status !== "ghost") this.player.motion.step(input, served);
      if (this.attackShown > 0) this.attackShown--;
      for (let i = 0; i < this.bots.length; i++) this.bots[i]!.motion.step(botInput(i, this.tick), false);
      this.tick++;
    }

    if (this.tour) { this.prepare(dt); return; }
    const menu = this.atMenu ? this.stage : null, warming = menu !== null && this.warm > 0;
    if (menu && !warming) {
      this.menuTime += dt;
      if (this.quality !== "high" && !this.choosing && this.menuTime < MENU_FRAME) return; // the last picture stays on screen
      this.frameMenu(menu, this.menuTime, this.menuTime);
      this.menuTime = 0;
      return;
    }
    if (this.scene.activeCamera !== this.camera.camera) this.scene.activeCamera = this.camera.camera;
    const alpha = this.accumulator / TICK_DT;
    this.present(this.player, alpha, dt);
    for (const b of this.bots) this.present(b, alpha, dt);
    for (const d of this.dummies) d.view.update(d.pose, dt);
    const time = this.clock.renderTime(now / 1000);
    for (const o of this.remotes.values()) if (o.track.at(time, o.pose)) o.view.update(o.pose, dt);
    if (this.hall) this.clearView();
    for (const l of this.leaving) { l.left -= dt; l.view.update(l.pose, dt); }
    if (this.leaving.some((l) => l.left <= 0)) this.leaving = this.leaving.filter((l) => l.left > 0 || (l.view.dispose(), false));

    this.fx.update(dt, this.people(), this.world.bossTarget.seen ? { pos: this.world.bossTarget, shield: this.bossShield } : null, this.fieldsNow(now), this.drones);

    // After interpolation, or the character would jitter against the camera.
    const { view } = this.player;
    const watched = this.watching === null ? undefined : this.remotes.get(this.watching);
    const pose = watched?.pose ?? this.player.pose;
    this.cameraFeet.x = pose.pos.x;
    this.cameraFeet.y = watched ? pose.pos.y : view.visualY;
    this.cameraFeet.z = pose.pos.z;
    const cctv = this.cctv();
    const film = this.shoot(elapsed);
    if (film) this.camera.film(film, { x: this.map.bossSpawn.x, y: 1.5, z: this.map.bossSpawn.z }, dt);
    else if (cctv) this.camera.watch(cctv.pos, cctv.target);
    else this.camera.update(this.cameraFeet, pose.crouched || this.me?.status === "downed", this.input.yaw + this.turned(elapsed), this.input.pitch, dt);
    Object.assign(this.scenePlace, film ?? cctv?.pos ?? this.cameraFeet);
    this.world.hideCamera(cctv?.id ?? null);
    view.setVisible(this.me?.status !== "ghost" && (film !== null || (cctv !== null ? this.me?.cctv?.you ?? true : this.camera.distance > 0.9)));
    this.world.update(dt);
    this.sparks(dt);
    this.mapView.setPower(this.powered(this.scenePlace), dt);
    this.updateRooms(dt);
    this.lightPeople();
    if (!warming) this.listen(dt, pose.crouched);

    this.scene.render();
    if (warming) { this.warm--; this.frameMenu(menu, dt, elapsed); return; } // drawn over at once, so nobody sees it
    for (const [slot, o] of this.remotes) this.nameplates.update(slot, film !== null, o.pose.pos, o.pose.crouched, o.pose.downed);
    if (this.hall) this.nameplates.update(this.slot, this.camera.distance < 0.9, this.cameraFeet, pose.crouched, false);

    this.hudTimer += elapsed;
    if (this.hudTimer >= HUD_INTERVAL) {
      this.hudTimer = 0;
      this.updateHud();
    }
  };

  /** In the hall people stand close together: whoever is right in front of the camera is left out of the picture. */
  private clearView(): void {
    const c = this.camera.camera.position;
    for (const o of this.remotes.values()) { const { x, y, z } = o.pose.pos; o.view.setVisible(Math.hypot(c.x - x, c.z - z) > 0.95 || c.y > y + 2.6); }
  }

  /** Everyone who may glow. */
  private *people(): Iterable<Charged> {
    if (this.online ? this.me?.status !== "ghost" : this.dummies.length === 0) yield this.player.view;
    for (const o of this.remotes.values()) yield o.view;
    for (const d of this.dummies) yield d.view;
  }

  private fieldsNow(now: number): MatchState["fields"] {
    if (!this.fields.length) return this.fields;
    return this.fields.map((f) => ({ ...f, leftMs: f.leftMs - (now - this.fieldsAt) })).filter((f) => f.leftMs > 0);
  }

  /** Where the camera of the film stands now, or null when it is over. */
  private shoot(elapsed: number): Vec3 | null {
    if (this.film === null) return null;
    this.film += elapsed;
    if (this.film > FILM.time) { this.film = null; this.hud.set({ cinema: false }); return null; }
    const k = this.film / FILM.time, s = k * k * (3 - 2 * k), { from: a, to: b } = FILM;
    return { x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s, z: a.z + (b.z - a.z) * s };
  }

  /** During the own change the camera begins in front of the character and goes round to its back. */
  private turned(elapsed: number): number {
    if (this.turn === null) return 0;
    this.turn += elapsed;
    const k = Math.min(1, this.turn / matchConfig.awakening.time);
    if (k >= 1) this.turn = null;
    const s = Math.min(1, Math.max(0, (k - 0.45) / 0.55));
    return Math.PI * 0.9 * (1 - s * s * (3 - 2 * s));
  }

  private frameMenu(stage: MenuStage, dt: number, elapsed: number): void {
    for (const r of this.rooms) r.setVisible(false);
    this.scene.activeCamera = stage.camera;
    stage.update(dt, this.calm.matches);
    if (this.showroom) this.showroom.update(dt, this.calm.matches, stage.spot); else void this.loadShowroom();
    if (this.audio.ready) this.audio.update(dt, { ear: stage.camera.position, yaw: 0, zone: "lab", powered: true, boss: null, weak: false, holding: null });
    this.scene.render();
    this.hudTimer += elapsed;
    if (this.hudTimer >= HUD_INTERVAL) { this.hudTimer = 0; this.measure(); } // nothing of the HUD is on screen, so React can rest
  }

  private listen(dt: number, low: boolean): void {
    const { audio, me } = this, at = this.cameraFeet, ghost = me?.status === "ghost";
    if (!audio.ready) return;
    const { x, y, z, seen } = this.world.bossTarget;
    audio.update(dt, {
      ear: { x: at.x, y: at.y + (low ? 1 : 1.6), z: at.z }, yaw: this.input.yaw,
      zone: this.hall ? "lab" : zoneAt(this.map, at.x, at.z)?.id ?? "", powered: this.powered(at),
      boss: seen && this.gates.open ? { pos: { x, y, z }, ...this.world.bossMoves } : null,
      weak: me !== null && !ghost && me.hp <= 35, holding: me ? `${me.weapon} ${me.item} ${me.part}` : null,
    });
    if (!ghost) audio.walk(this.player.view, this.player.pose, dt, true);
    for (const b of this.bots) audio.walk(b.view, b.pose, dt);
    for (const o of this.remotes.values()) audio.walk(o.view, o.pose, dt);
  }

  private updateRooms(dt: number): void {
    if (this.hall) {
      for (const r of this.rooms) r.setVisible(false);
      this.hub?.update(dt, this.calm.matches);
    }
    if (!this.rooms.length && !this.hall) return;
    const { camera } = this.camera;
    const zone = zoneAt(this.map, camera.position.x, camera.position.z)?.id;
    const visible = zone ? visibleZones(zone, PORTALS, camera.getTransformationMatrix().asArray()) : null;
    if (!this.hall) for (const r of this.rooms) {
      r.setVisible(visible?.has(r.spec.zone) ?? true);
      r.setPower(this.poweredZone(r.spec.zone));
      r.update(dt);
    }
    this.mapView.setShadowPace(this.rooms.some((r) => r.spec.zone === zone) ? 4 : 1);
    const feet = this.feet;
    feet.length = 0;
    const add = (pos: Vec3, size: number) => { if (this.hall || this.world.modelled.has(zoneAt(this.map, pos.x, pos.z)?.id ?? "")) feet.push({ pos, size }); };
    if (this.me?.status !== "ghost") add(this.player.pose.pos, 0.95);
    for (const b of this.bots) add(b.pose.pos, 0.95);
    for (const d of this.dummies) add(d.pose.pos, 0.95);
    for (const o of this.remotes.values()) add(o.pose.pos, 0.95);
    if (this.world.bossTarget.seen) add(this.world.bossTarget, 2.4);
    this.contact?.update(feet);
  }

  /** Characters take their reflections from the room the camera is in, or the last one it was in. */
  private lightPeople(): void {
    if (!this.models) return;
    if (this.hall) { if (this.hub?.room) this.models.setSurroundings(this.hub.room.env, 0); return; }
    if (!this.rooms.length) return;
    const { x, z } = this.camera.camera.position;
    const zone = zoneAt(this.map, x, z)?.id;
    this.surroundings = this.rooms.find((r) => r.spec.zone === zone) ?? this.surroundings ?? this.rooms[0]!;
    this.models.setSurroundings(this.surroundings.env, this.mapView.dark);
  }

  private onSnapshot(s: Snapshot): void {
    if (!this.online) return;
    this.begin();
    const before = this.me?.status;
    this.me = s.me;
    // The mouse does nothing at the monitor; afterwards the player looks where they did before.
    if (s.me.cctv) {
      this.lastCamera = s.me.cctv.camera;
      this.viewBefore ??= { yaw: this.input.yaw, pitch: this.input.pitch };
    } else if (this.viewBefore) { Object.assign(this.input, this.viewBefore); this.viewBefore = null; }
    if (s.me.status !== "ghost" || before !== "ghost") this.player.motion.reconcile(s.ack, s.self);
    this.scan = s.scan;
    this.bossHp = s.boss?.hp ?? null;
    this.bossStage = s.boss?.stage ?? 1;
    this.bossSeen = s.boss?.at != null;
    this.bossShield = s.boss?.shield ?? 0;
    this.drones = s.drones;
    this.tracks = s.tracks.length ? s.tracks : NONE; // the same empty list each time, so that nothing is drawn again for it
    this.showBoss(s.boss);
    this.showOthers(s.tick, s.others);
    if (this.changing.length) this.change();
  }

  private onLobby(s: LobbySnapshot): void {
    if (!this.hall) return;
    this.player.motion.reconcile(s.ack, s.self);
    this.showOthers(s.tick, s.others);
  }

  private onLobbyEvent(e: LobbyEvent): void {
    if (!this.hall || e.type === "chat") return;
    const { name } = e;
    this.hud.say({
      joined: `${name} đã vào phòng`, left: `${name} đã rời phòng`, dropped: `${name} mất kết nối`, returned: `${name} đã kết nối lại`,
      host: `${name} là chủ phòng mới`, cancelled: `Đếm ngược đã dừng: ${name}`,
    }[e.type], e.type === "joined" || e.type === "returned" ? "good" : e.type === "host" ? "info" : "bad");
    if (e.type === "joined") this.audio.play("ui-open");
  }

  private remote(id: number): Remote {
    const slot = slotOf(id), o = { track: new RemoteTrack(), view: this.characters.create(slot, this.looks.get(slot)), pose: newPose() };
    o.view.setJob(this.claims.get(slot) ?? null);
    this.remotes.set(id, o);
    this.label(id);
    return o;
  }

  /** Everyone else in sight, or in the hall. Whoever is no longer named is gone. */
  private showOthers(tick: number, others: readonly EntityTuple[]): void {
    this.clock.sample(tick, performance.now() / 1000);
    for (const e of others) {
      const o = this.remotes.get(e[0]) ?? this.remote(e[0]);
      o.track.push(tick, e);
      const power = professionIds[e[8] - 1] ?? null;
      o.view.power = power;
      if (power && this.match?.role === "crew" && !this.hud.get().seen.includes(power)) this.hud.set({ seen: [...this.hud.get().seen, power] });
    }
    if (this.remotes.size > others.length) {
      for (const slot of [...this.remotes.keys()]) if (!others.some((e) => e[0] === slot)) this.removeRemote(slot);
    }
  }

  /** `id` as in the snapshot. Numbers above 15 are a player among copies; own copies are shown to spies as such. */
  private label(id: number): void {
    if (this.hall) { this.nameplates.set(id, this.names.get(id) ?? "", false, this.room?.players.some((p) => p.slot === id && p.id === this.room!.hostId)); return; }
    const slot = slotOf(id), spy = this.match?.spies.find((s) => s.slot === slot);
    const copy = id !== slot && this.match?.role === "spy";
    this.nameplates.set(id, (this.names.get(slot) ?? "") + (copy ? " (bản sao)" : ""), spy !== undefined || slot === this.slot);
  }

  private powerOf(slot: number): ProfessionId | null {
    return (slot === this.slot ? this.match?.awakened?.profession : this.remoteOf(slot)?.view.power) ?? null;
  }
  private remoteOf(slot: number): Remote | undefined {
    for (const [id, o] of this.remotes) if (slotOf(id) === slot) return o;
    return undefined;
  }
  /** On the other side, as far as anyone who looks at them knows by now. */
  private foe(id: number): boolean {
    const m = this.match;
    if (m?.phase !== "awakening") return false;
    return m.role === "spy" ? !m.spies.some((s) => s.slot === slotOf(id)) : this.remotes.get(id)?.view.power != null;
  }

  /** Shows the change of everyone in sight. Waits for the message that says what they have become. */
  private change(): void {
    if (performance.now() > this.changeBy) { this.changing = []; return; }
    const list = this.changing.filter((s) => this.powerOf(s) !== null);
    if (!list.length) return;
    this.changing = this.changing.filter((s) => !list.includes(s));
    for (const slot of list) {
      const own = slot === this.slot, view = own ? this.player.view : this.remoteOf(slot)?.view, pos = own ? this.player.pose.pos : this.remoteOf(slot)?.pose.pos, power = this.powerOf(slot);
      if (!view || !pos || !power) continue;
      view.power = power;
      view.awaken();
      this.fx.awaken(pos, power);
      this.audio.play("awaken", own ? undefined : pos);
      this.shake(pos, 0.07);
    }
    const own = list.includes(this.slot);
    if (own && !this.calm.matches && !this.me?.cctv) this.turn = 0;
    if (own) this.hud.showReveal(true);
  }

  /** Broken devices throw a spark now and then. */
  private sparkDue = 1;
  private sparks(dt: number): void {
    const broken = this.match?.broken;
    if (!broken?.length || (this.sparkDue -= dt) > 0) return;
    this.sparkDue = (1.2 + Math.random()) / broken.length;
    this.fx.spark(this.map.stations[broken[Math.floor(Math.random() * broken.length)]!]!.pos);
  }

  private shake(at: Vec3, strength: number): void {
    const p = this.cameraFeet, d = Math.hypot(p.x - at.x, p.z - at.z);
    if (!this.calm.matches && d < 16) this.camera.shake(strength * (1 - d / 16));
  }

  private powered(p: { x: number; z: number }): boolean {
    return this.poweredZone(zoneAt(this.map, p.x, p.z)?.id ?? "");
  }

  private poweredZone(id: string): boolean {
    if (!this.online) return this.practicePower;
    const power = this.match?.power;
    return !power || (power.main && !power.off.includes(id));
  }

  private setMatch(s: MatchState | null): void {
    if (!this.online || !s) return;
    for (const t of s.tasks) {
      const old = this.match?.tasks.find((o) => o.id === t.id);
      if (old && t.step > old.step && t.step < t.steps && old.work !== "answer") this.hud.say(`${t.title}: xong bước ${t.step}/${t.steps}`, "good");
    }
    for (const t of s.tasks) for (const p of t.parts) {
      const old = this.match?.tasks.find((o) => o.id === t.id);
      if (p.have && old?.step === t.step && old.parts.some((o) => o.id === p.id && !o.have)) this.hud.say(`${t.title}: đã có ${parts[p.id].name}, ${t.parts.filter((x) => x.have).length}/${t.parts.length} món`, "good");
    }
    this.match = s;
    this.setGates(s.boss.released);
    this.world.setDevices(s);
    for (const slot of this.remotes.keys()) this.label(slot);
    this.world.setLoot(s.loot);
    this.player.view.power = s.awakened?.profession ?? null;
    this.fields = s.fields;
    this.fieldsAt = performance.now();
    this.change();
    const newest = s.notes.at(-1)?.id ?? 0;
    if (this.lastNote !== null) for (const n of s.notes) if (n.id > this.lastNote) this.hud.say(noteText(n, this.map, (slot) => this.names.get(slot) ?? "Đồng đội"), n.kind === "healed" ? "good" : "info");
    this.lastNote = newest;
  }

  private setGates(open: boolean): void {
    this.gates.setOpen(open);
    this.mapView.setGates(open);
    for (const r of this.rooms) r.setGates(open);
    if (!open) this.showBoss(null);
  }

  /** Until it is released the boss stands in its cell. That is no secret, so the server need not send it. */
  private showBoss(info: Snapshot["boss"]): void {
    const { x, y, z } = this.map.bossSpawn;
    this.world.setBoss(info ?? (this.gates.open ? null : { hp: 0, shield: 0, stage: 1, at: [x * 100, y * 100, z * 100, (-Math.PI / 2) * 100, 0, "idle"] }));
  }

  private onEvent(e: MatchEvent): void {
    const name = (slot: number) => (slot === this.slot ? "Bạn" : this.names.get(slot) ?? "Người chơi");
    const { hud, world } = this;
    const place = (slot: number) => (slot === this.slot ? this.player.pose.pos : this.remoteOf(slot)?.pose.pos ?? null);
    this.audio.event(e, this.slot, (slot) => (slot === this.slot ? this.player.pose.pos : this.remoteOf(slot)?.pose.pos ?? null));
    switch (e.type) {
      case "shot": world.shot(e.from, e.to); break;
      case "throw": world.throwItem(e.item, e.pos, e.vel); break;
      case "explosion": if (e.item === "smoke") { world.smoke(e.pos); break; }
        world.blast(e.pos, matchConfig.grenade.radius, e.item === "stun" ? "#fde047" : "#fb923c"); break;
      case "bossAttack": if (e.attack !== "charge") world.blast(e.pos, matchConfig.boss.attacks[e.attack].radius, "#ef4444"); break;
      case "bossStage": hud.warn(`${matchConfig.boss.name} nổi giận: giai đoạn ${e.stage}`); break;
      case "power": {
        const where = e.zone === null ? "toàn bộ" : this.map.zones.find((z) => z.id === e.zone)?.name ?? "";
        hud.say(e.on ? `Có điện lại: ${where}` : `Mất điện: ${where}`, e.on ? "good" : "bad");
        break;
      }
      case "broken": hud.say(`Thiết bị hỏng: ${this.map.stations[e.station]!.name}`, "bad"); break;
      case "repaired": hud.say(`Đã sửa: ${this.map.stations[e.station]!.name}`, "good"); break;
      case "rollback": hud.say(`Nhiệm vụ ${e.title} bị lùi một bước`, "bad"); break;
      case "offline": hud.say(`Mất kết nối mạng: ${this.map.zones.find((z) => z.id === e.zone)?.name ?? ""}`, "bad"); break;
      case "hint": hud.say(`Có gợi ý cho nhiệm vụ ${e.title}. Giữ Tab để xem`, "good"); break;
      case "scan": hud.say("Đã dò được vị trí Boss", "good"); break;
      case "meetingEnd": hud.warn(e.out === null ? "Không ai bị loại" : `${name(e.out)} bị loại${e.spy === null ? "" : e.spy ? " và đúng là Gián điệp" : " và không phải là Gián điệp"}`); break;
      case "meeting": case "chat": break;
      case "hurt": if (e.slot === this.slot) hud.set({ hurt: hud.get().hurt + 1 }); else this.remoteOf(e.slot)?.view.flinch(); break;
      // What happened to someone else is seen in the world or not at all. No line of text may report it.
      case "downed": break;
      // The words say what the sound does: somebody, near by.
      case "help": if (this.me?.status === "alive") hud.say("Có người gọi cứu gần đây"); break;
      case "ghost": this.fallDown(e.slot); break;
      case "revived": if (e.slot === this.slot) hud.say(`${name(e.by)} đã cứu bạn`, "good"); else if (e.by === this.slot) hud.say(`Bạn đã cứu ${name(e.slot)}`, "good"); break;
      case "taskDone": {
        const t = this.match?.tasks.find((x) => x.id === e.taskId), s = t && this.map.stations[t.station];
        if (s) this.fx.finish(s.pos);
        hud.say(e.kind === "main" ? `Xong nhiệm vụ chính: ${e.title}. ${e.goal ? `${goals[e.goal].edge} mạnh hơn` : "Giáp Boss yếu đi"}` : e.kind === "urgent" ? `Đã xử lý sự cố: ${e.title}` : `Xong nhiệm vụ phụ: ${e.title}. Nhận được ${e.reward ? rewards[e.reward].about : "vật phẩm tại trạm"}`, "good");
        break;
      }
      case "urgent": hud.warn(`Sự cố khẩn cấp: ${e.title}, ${this.map.stations[e.station]!.name}`); break;
      case "urgentFailed": hud.say(`Không kịp xử lý sự cố: ${e.title}. ${this.map.stations[e.station]!.name} đã hỏng`, "bad"); break;
      case "online": hud.say(`Mạng đã nối lại: ${this.map.zones.find((z) => z.id === e.zone)?.name ?? ""}`, "good"); break;
      case "shock": this.fx.shock(e.pos); this.shake(e.pos, 0.05); hud.say("Lưới điện vừa giật Boss", "good"); break;
      case "bossReleased":
        hud.warn("Phòng giam đã mở. Boss thoát ra!");
        hud.set({ spyOpen: false, skillOpen: false });
        world.blast({ x: 48, y: 1.2, z: this.map.bossSpawn.z }, 2.2, "#ef4444");
        this.fx.breach({ x: 48, y: 0, z: this.map.bossSpawn.z });
        if (!this.calm.matches) { this.film = 0; hud.set({ cinema: true }); this.camera.shake(0.05); }
        break;
      case "layer": hud.say(`Phòng giam: lớp ${LAYER[e.layer]} ${e.intact ? "đã khôi phục" : "đã bị phá"}`, e.intact ? "good" : "bad"); break;
      case "door": if (e.opening) hud.warn("Cửa phòng giam đang mở!"); else hud.say("Cửa phòng giam đã dừng lại", "good"); break;
      case "awakening":
        this.changing = [...e.slots];
        this.changeBy = performance.now() + 1500;
        if (!e.slots.includes(this.slot)) hud.showReveal(false);
        this.change();
        break;
      case "cast": {
        const at = place(e.slot);
        this.casts.set(e.slot, e.skill);
        if (at) { this.fx.cast(at, e.skill); if (e.slot !== this.slot) hud.say(`${this.match?.role === "spy" ? name(e.slot) : "Gián điệp trước mặt bạn"} chuẩn bị: ${awakenedSkills[e.skill].name}`, "bad"); }
        break;
      }
      case "castEnd": {
        const at = place(e.slot), skill = this.casts.get(e.slot);
        this.casts.delete(e.slot);
        if (skill && e.done && at) { this.fx.castEnd(at, skill); this.audio.play(`awaken-${skill}`, e.slot === this.slot ? undefined : at); }
        if (e.slot === this.slot) hud.say(e.done ? `Đã dùng: ${skill ? awakenedSkills[skill].name : "kỹ năng"}` : "Kỹ năng bị ngắt giữa chừng", e.done ? "good" : "bad");
        break;
      }
      case "blink": this.fx.blink(e.from, e.to); break;
      case "zap": this.fx.zap(e.from, e.to); break;
      case "pop": this.fx.pop(e.what, e.pos); break;
      case "sweep": this.fx.sweep(e.pos); break;
      case "hijack":
        this.fx.hijack(this.map.cameras.filter((c) => c.zone === e.zone).map((c) => c.pos));
        hud.say(`Gián điệp chiếm quyền camera và trạm: ${this.map.zones.find((z) => z.id === e.zone)?.name ?? ""}`, "bad");
        break;
      case "swing": break;
    }
  }

  /** For pictures. */
  private debugCamera: number | null = null;
  private cctv(): SecurityCamera | null {
    if (!this.online && this.debugCamera !== null) return this.map.cameras[this.debugCamera] ?? null;
    const c = this.online ? this.me?.cctv : null;
    return c ? this.map.cameras[c.camera] ?? null : null;
  }

  private watchCamera(camera: number | null): void {
    if (camera !== null) this.audio.play("click");
    void this.ask(this.net.request("cctv:watch", { camera }));
  }

  /** Same order as on the server: people first, then items. Stations last, because only the client opens them. */
  private target(): Target | null {
    if (!this.online || this.me?.status !== "alive" || this.me.cctv || !this.match) return null;
    const p = this.player.motion.curr.pos;
    const eye = { x: p.x, y: p.y + 1.2, z: p.z };
    const clear = (to: Vec3) => sweepSphere(this.map.boxes, eye, to, 0) === 1;
    const flat = (q: Vec3) => Math.hypot(q.x - p.x, q.z - p.z);
    for (const [slot, o] of this.remotes) {
      if (o.pose.downed && !this.foe(slot) && flat(o.pose.pos) <= matchConfig.reachPlayer && clear({ ...o.pose.pos, y: o.pose.pos.y + 0.4 })) return { kind: "revive", text: `Giữ E để cứu ${this.names.get(slot) ?? "đồng đội"}` };
    }
    const reach = (q: Vec3) => flat(q) <= matchConfig.reachStation && Math.abs(q.y - 1.2 - p.y) < 1 && clear(q);
    if (this.match.role === "spy" && !this.match.boss.released && atGate(this.map, p, matchConfig.containment.reach)) return this.gateTarget(this.match.containment);
    const broken = this.map.stations.find((s) => this.match!.broken.includes(s.id) && reach(s.pos));
    if (broken) return { kind: "repair", text: `Giữ E để sửa ${broken.name} · Giữ V để kiểm tra` };
    // Cut off by sabotage: any device there can join the zone again.
    const cut = this.match.severed.length ? this.map.stations.find((s) => this.match!.offline.includes(s.id) && this.match!.severed.includes(zoneAt(this.map, s.pos.x, s.pos.z)?.id ?? "") && reach(s.pos)) : undefined;
    if (cut) return { kind: "repair", text: `Giữ E để nối lại mạng cho cả khu (${cut.name})` };
    let best: { d: number; text: string } | null = null;
    for (const l of this.match.loot) {
      const d = flat(l.pos);
      if (d <= Math.min(matchConfig.reachItem, best?.d ?? Infinity) && Math.abs(l.pos.y - p.y) < 1.3 && clear({ ...l.pos, y: l.pos.y + 0.3 })) {
        const old = isWeapon(l.loot) ? this.me.weapon : isPart(l.loot) ? this.me.part : this.me.item;
        best = { d, text: `E: nhặt ${lootName(l.loot)}${old ? `, bỏ ${lootName(old)}` : ""}` };
      }
    }
    const station = this.map.stations.find((s) => reach(s.pos));
    // What can be done right now comes first.
    const ready = (t: TaskView) => (t.work === "answer" || (t.work === "part" && this.brings(t)) ? 0 : 1);
    const tasks = station ? this.match.tasks.filter((t) => (t.station === station.id || t.pair.some((p) => p.station === station.id)) && t.step < t.steps).sort((a, b) => ready(a) - ready(b)) : [];
    // Next to a device with work to do, an item must be clearly closer to be meant.
    if (station && tasks.length && !(best && best.d < flat(station.pos) - 0.3)) return !this.powered(station.pos) ? { kind: "blocked", text: `${station.name} không có điện` } : this.match.offline.includes(station.id) ? { kind: "blocked", text: `${station.name} mất kết nối mạng` } : this.taskTarget(station.name, tasks);
    if (best) return { kind: "loot", text: best.text };
    const sw = this.map.switches.find((s) => reach(s.pos));
    if (sw) return { kind: "switch", id: sw.id, text: `E: bật hoặc tắt ${sw.name.toLowerCase()}` };
    const monitor = this.map.monitors.find((m) => reach(m.pos));
    if (monitor) return this.powered(monitor.pos) ? { kind: "monitor", text: "E: xem camera giám sát" } : { kind: "blocked", text: `${monitor.name} không có điện` };
    if (reach(this.map.meetingPoint)) return this.match.meetingsLeft === 0 ? { kind: "blocked", text: "Bạn đã dùng hết lượt gọi họp" } : { kind: "meeting", text: `E: gọi họp khẩn (còn ${this.match.meetingsLeft} lần)` };
    return station ? { kind: "blocked", text: `Giữ V để kiểm tra ${station.name}` } : null;
  }

  /** What the most useful task at this station asks for. */
  private taskTarget(name: string, tasks: TaskView[]): Target {
    const t = tasks[0]!;
    if (t.work === "pair") return { kind: "blocked", text: `Giữ V để đồng bộ ${name} (${t.title}: hai người ở hai trạm)` };
    if (t.work === "check") return { kind: "blocked", text: `Giữ V để kiểm tra ${name} (nhiệm vụ)` };
    if (t.work === "answer") return { kind: "station", text: `E: ${t.title} (${name}) · Giữ V để kiểm tra`, tasks };
    if (this.brings(t)) return { kind: "station", text: `E: ${t.parts.length > 1 ? "đặt" : "lắp"} ${parts[this.me!.part!].name} vào ${name}`, tasks };
    return { kind: "blocked", text: `${name} ${needText(t, this.map).replace("Cần", "cần")}` };
  }

  /** True when the carried part is one this task still needs. */
  private brings(t: TaskView): boolean { return t.parts.some((p) => !p.have && p.id === this.me!.part); }

  private gateTarget({ door, power, security, waitMs }: MatchState["containment"]): Target {
    if (door === "opening") return { kind: "blocked", text: "Cửa phòng giam đang mở. Đừng để ai khôi phục hai lớp" };
    const wait = Math.ceil((waitMs - (performance.now() - this.net.get().matchAt)) / 1000);
    if (door === "locked" && !power.intact && !security.intact && wait > 0) return { kind: "blocked", text: `Hai lớp đã bị phá. Cửa mở được sau ${wait} giây` };
    if (door === "locked") return { kind: "blocked", text: `Cửa còn khóa: ${LAYER.power} ${power.out}/${power.needed}, ${LAYER.security} ${security.out}/${security.needed} đã phá` };
    return { kind: "release", text: "E: mở cửa phòng giam" };
  }

  /** The new skill of an awakened spy. Two professions choose a target first. */
  private async useAwakened(): Promise<void> {
    const a = this.match?.awakened;
    if (!a || this.me?.status !== "alive") return;
    const wait = Math.ceil((a.readyInMs - (performance.now() - this.net.get().matchAt)) / 1000);
    if (wait > 0) { this.hud.say(`${awakenedSkills[a.profession].name}: chờ ${wait} giây`, "bad"); return; }
    if (a.profession === "network" || a.profession === "operator") {
      const p = this.player.motion.curr.pos;
      if (a.profession === "network" && !this.map.network.some((s) => { const q = this.map.stations[s]!.pos; return Math.hypot(q.x - p.x, q.z - p.z) <= matchConfig.reachStation + 0.3; })) { this.hud.say("Hãy đứng cạnh một trạm mạng để dịch chuyển", "bad"); return; }
      this.hud.set({ awakenOpen: true });
      return;
    }
    const error = await this.net.request("awaken:use", {});
    if (error) this.hud.say(awakenedError(error, a.profession), "bad");
  }

  private async useDuty(): Promise<void> {
    const duty = this.match?.duty;
    if (duty?.id !== "detective" || this.me?.status !== "alive") return;
    const error = await this.net.request("duty:use", {});
    if (error) this.hud.say(error === "no_target" ? `Hãy đứng trong ${matchConfig.duties.detective.range} m quanh một người` : error === "used" ? "Bạn đã điều tra một người trong trận này rồi" : error === "invalid" ? "Chưa điều tra được lúc này" : errorText[error], "bad");
  }

  private async useSkill(): Promise<void> {
    const profession = this.net.get().room?.myProfession, { match } = this;
    if (!profession || !match?.skill || this.me?.status !== "alive") return;
    if (profession === "operator" && match.role === "spy" && match.skill.readyInMs === 0 && match.skill.charges > 0) { this.hud.set({ skillOpen: true }); return; }
    const error = await this.net.request("skill:use", profession === "operator" ? { camera: this.lastCamera } : {});
    if (error) this.hud.say(skillError(error, profession, match.role, match.boss.released), "bad");
    // The name the crew knows, also for spies: someone may be looking at this screen.
    else if (profession !== "operator") this.hud.say(`Đã dùng: ${ownSkill(profession, "crew").name}`, "good");
  }

  /** The task a network engineer would open from here. The server makes the same choice. */
  private skillTarget(): string {
    const { match } = this;
    if (!match?.skill || match.role === "spy" || this.net.get().room?.myProfession !== "network") return "";
    const p = this.player.motion.curr.pos;
    let best = "", near: number = matchConfig.skills.network.range;
    for (const t of match.tasks) {
      const s = this.map.stations[t.station]!, d = Math.hypot(s.pos.x - p.x, s.pos.z - p.z);
      if (t.step >= t.steps || d > near || d <= matchConfig.reachStation || match.broken.includes(s.id) || match.offline.includes(s.id) || !this.powered(s.pos)) continue;
      near = d;
      best = `${t.title} (${s.name}, ${Math.round(d)} m)`;
    }
    return best;
  }

  /** The station this player stands at in the hall. */
  private station(): HubStation | null {
    const p = this.player.motion.curr.pos;
    return hub.stations.find((s) => Math.hypot(s.pos.x - p.x, s.pos.z - p.z) <= lobbyConfig.reach) ?? null;
  }

  private hallPrompt(): string {
    const s = this.station(), me = this.room?.players.find((p) => p.slot === this.slot);
    if (!s || !this.room) return "";
    if (s.id === "profession") return "E: xem và chọn nghề";
    if (s.id === "duty") return this.room.myDuty?.chosen ? "E: xem Role đã chọn" : "E: chọn Role";
    if (s.id === "settings") return "E: xem cấu hình phòng";
    return this.room.phase !== "lobby" ? "" : me?.id === this.room.hostId ? "E: bắt đầu trận" : me?.ready ? "E: hủy sẵn sàng" : "E: sẵn sàng vào trận";
  }

  private onHallTap(a: Action): boolean {
    const { hud } = this;
    switch (a) {
      case "attack": hud.ready(); return true;
      case "chat": hud.set({ chatOpen: true }); return true;
      case "players": hud.set({ hallPanel: "players" }); return true;
      case "help": hud.set({ hallPanel: "options" }); return true;
      case "interact": {
        const s = this.station();
        if (s?.id === "gate") hud.ready(); else if (s) { hud.set({ hallPanel: s.id }); hud.sound("ui-open"); }
        return true;
      }
      case "forward": case "back": case "left": case "right": case "jump": case "sprint": case "crouch": return false;
      default: return true; // means nothing here
    }
  }

  /** Presses the client handles itself. */
  private onTap(a: Action): boolean {
    if (this.hall) return this.onHallTap(a);
    const { hud } = this;
    if (a === "map" || a === "help" || a === "players") { if (this.online || a !== "players") hud.toggle(a); return true; }
    if (a === "tracker") { hud.set({ trackerOpen: !hud.get().trackerOpen }); hud.sound(hud.get().trackerOpen ? "ui-open" : "ui-close"); return true; }
    if (a === "chat") { if (this.online) hud.set({ chatOpen: true }); return true; }
    if (this.me?.status === "ghost") {
      if (a === "left") this.watchNext(-1);
      if (a === "right" || a === "attack") this.watchNext(1);
      return true;
    }
    if (this.me?.cctv) {
      const n = this.map.cameras.length, at = this.me.cctv.camera;
      if (a === "left") this.watchCamera((at + n - 1) % n);
      if (a === "right" || a === "attack") this.watchCamera((at + 1) % n);
      if (a === "interact") this.watchCamera(null);
      return true;
    }
    if (a === "interact") {
      const t = this.target();
      if (t?.kind === "release") { void this.ask(this.net.request("spy:act", { kind: "release" })); return true; }
      if (t?.kind === "monitor") { this.watchCamera(this.lastCamera); return true; }
      if (t?.kind === "station") { void this.ask(this.net.request("task:open", { taskId: t.tasks[0]!.id })); return true; }
      if (t?.kind === "switch") { void this.ask(this.net.request("power:switch", { id: t.id })); return true; }
      if (t?.kind === "meeting") { void this.ask(this.net.request("meeting:call", {})); return true; }
    }
    if (a === "sabotage") {
      if (this.match?.role === "spy" && this.me?.status === "alive") this.hud.set({ spyOpen: true });
      return true;
    }
    if (a === "awakened") { void this.useAwakened(); return true; }
    if (a === "duty") { void this.useDuty(); return true; }
    if (a === "skill") { void this.useSkill(); return true; }
    if (a === "attack" && this.me?.weapon) this.attackShown = 8;
    return false;
  }

  /** Tells the player why something was refused. */
  private async ask(request: Promise<RequestError | null>): Promise<void> {
    const error = await request;
    if (error) this.hud.say(errorText[error], "bad");
  }

  private watchNext(direction: 1 | -1): void {
    const slots = [...this.remotes.keys()].sort((a, b) => a - b);
    if (slots.length === 0) { this.watching = null; return; }
    const i = this.watching === null ? -1 : slots.indexOf(this.watching);
    this.watching = slots[(i + direction + slots.length) % slots.length]!;
    void this.net.request("spectate", { slot: slotOf(this.watching) });
  }

  /** Shows the end of someone who was in sight, then takes them away. */
  private fallDown(slot: number): void {
    const id = [...this.remotes.keys()].find((k) => slotOf(k) === slot), o = id === undefined ? undefined : this.remotes.get(id);
    if (!o) return;
    this.remotes.delete(id!);
    this.nameplates.remove(id!);
    this.leaving.push({ view: o.view, pose: { ...o.pose, pos: { ...o.pose.pos }, speed: 0, dead: true }, left: 1.7 });
  }

  private removeRemote(slot: number): void {
    this.remotes.get(slot)?.view.dispose();
    this.remotes.delete(slot);
    this.nameplates.remove(slot);
  }

  private respawn(slot: number): void {
    const { place } = this.player.motion;
    this.player.motion.reset(createMoveState(place.spawns[slot] ?? place.spawns[0]!));
    this.player.view.setShirt(slot);
    this.player.view.setLook(this.online || this.hall ? this.looks.get(slot) ?? this.look : this.look);
    this.player.view.setJob(this.online || this.hall ? this.claims.get(slot) ?? null : null);
  }

  private present(a: Actor, alpha: number, dt: number): void {
    const { prev, curr, offset } = a.motion;
    const { pose } = a;
    a.motion.decay(dt);
    // After a respawn, jump to the new place instead of sliding across the map.
    const jumped = Math.abs(curr.pos.x - prev.pos.x) + Math.abs(curr.pos.y - prev.pos.y) + Math.abs(curr.pos.z - prev.pos.z) > 3;
    const t = jumped ? 1 : alpha;
    pose.pos.x = prev.pos.x + (curr.pos.x - prev.pos.x) * t + offset.x;
    pose.pos.y = prev.pos.y + (curr.pos.y - prev.pos.y) * t + offset.y;
    pose.pos.z = prev.pos.z + (curr.pos.z - prev.pos.z) * t + offset.z;
    pose.speed = Math.hypot(curr.vel.x, curr.vel.z);
    if (pose.speed > 0.3) pose.heading = Math.atan2(curr.vel.x, curr.vel.z);
    pose.crouched = curr.crouched;
    pose.grounded = curr.grounded;
    if (a === this.player) {
      pose.downed = this.me?.status === "downed";
      pose.weapon = this.me?.weapon ? weaponIds.indexOf(this.me.weapon) + 1 : 0;
      pose.attacking = this.attackShown > 0;
      if (pose.attacking) pose.heading = this.input.yaw;
      pose.busy = this.me?.working === "revive" ? "revive" : this.me?.working || this.me?.cctv || (this.online && this.hud.get().mode === "task" && !this.hud.get().chatOpen) ? "work" : null;
      if (this.me) pose.hp = this.me.hp; else delete pose.hp;
      const { awakened } = this.match ?? {};
      pose.awakened = awakened != null;
      pose.casting = this.casts.has(this.slot) || (awakened?.profession === "support" && awakened.activeMs > performance.now() - this.net.get().matchAt);
      pose.shielded = (this.me?.shield ?? 0) > 0;
    }
    a.view.update(pose, dt);
  }

  private measure() {
    const n = Math.min(this.frameIndex, this.frames.length);
    const sorted = this.frames.slice(0, n).sort();
    let sum = 0;
    for (const f of sorted) sum += f;
    if (n === this.frames.length) this.relieve(sorted[n >> 1]!, sum / n, sorted[Math.floor(n * 0.95)]!);
    return { fps: Math.round((1000 * n) / sum), p95: sorted[Math.floor(n * 0.95)] ?? 0, cpu: this.stats.frameTimeCounter.lastSecAverage, drawCalls: this.stats.drawCallsCounter.current };
  }

  private updateHud(): void {
    if (this.hall) {
      const stats = this.measure(), prompt = this.hallPrompt();
      this.hud.set({ prompt, stats });
      return;
    }
    const s = this.player.motion.curr;
    const ghost = this.me?.status === "ghost";
    if (ghost && (this.watching === null || !this.remotes.has(this.watching))) this.watchNext(1);
    if (!ghost) this.watching = null;
    const place = this.cameraFeet;
    this.hud.set({
      stamina: s.stamina,
      exhausted: s.exhausted,
      stance: !s.grounded ? "air" : s.crouched ? "crouch" : s.sprinting ? "sprint" : "stand",
      zone: zoneAt(this.map, place.x, place.z)?.name ?? "",
      me: this.me, bossHp: this.bossHp, bossStage: this.bossStage, prompt: this.target()?.text ?? "", watching: this.watching, scan: this.scan, skillTarget: this.skillTarget(),
      at: { x: place.x, z: place.z, yaw: this.input.yaw },
      bossShield: this.bossShield, tracks: this.tracks, bossAt: this.gates.open && this.bossSeen ? { x: this.world.bossTarget.x, z: this.world.bossTarget.z } : null,
      others: ghost ? [...this.remotes].map(([slot, o]) => ({ slot: slotOf(slot), x: o.pose.pos.x, z: o.pose.pos.z })) : NONE,
      stats: this.measure(),
    });
  }
}

/** Wandering that differs per bot and repeats exactly between runs. */
function botInput(i: number, tick: number): MoveInput {
  const leg = Math.floor((tick + i * 11) / 50);
  const yaw = ((leg * 2654435 + i * 7919) % 628) / 100;
  return { seq: tick, moveX: 0, moveZ: 1, yaw, pitch: 0, buttons: leg % 4 === 0 ? Button.Sprint : leg % 9 === 0 ? Button.Crouch : 0 };
}

/** False only when the whole box lies behind one side of the view. */
