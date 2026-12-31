import type { DutyId } from "./content/duties.ts";
import type { ItemId, LootId, PartId, WeaponId } from "./content/items.ts";
import type { LookId } from "./content/looks.ts";
import type { Goal, Reward, SystemId, SystemStatus } from "./content/missions.ts";
import type { ProfessionId, Topic } from "./content/professions.ts";
import type { MoveInput, MoveState } from "./sim/movement.ts";
import type { Vec3 } from "./types.ts";

/** Strength of the boss, chosen by the host. */
export const bossPowers = ["easy", "normal", "hard"] as const;
export type BossPower = (typeof bossPowers)[number];

/** `countdown`: the match is certain unless someone leaves. `loading`: everyone builds the map, nobody plays yet. */
export type RoomPhase = "lobby" | "countdown" | "loading" | "playing" | "results";

export interface PlayerView {
  id: string;
  name: string;
  /** 0-14. Fixed while in the room; gives colour, spawn point and the id used in snapshots. */
  slot: number;
  ready: boolean;
  connected: boolean;
  /** False for someone who joined after the match started and waits for the next one. */
  inMatch: boolean;
  /** Has built the map of the match. Only means something while the room is loading. */
  loaded: boolean;
  /** What the player says their profession is. It may be a lie; the real one is never sent to others. */
  claimed: ProfessionId | null;
  /** The character they chose. Only for the eye. */
  look: LookId;
}

export interface RoomView {
  code: string;
  phase: RoomPhase;
  hostId: string;
  players: PlayerView[];
  /** Number of spies asked for by the host. Null: by the rule. */
  spies: number | null;
  bossPower: BossPower;
  minPlayers: number;
  /** The receiver's own real profession. Null means: chosen at random at the start. */
  myProfession: ProfessionId | null;
  /** The receiver's own functional roles to choose from for the next match, and the confirmed one. Null for whoever is in a match. */
  myDuty: { offer: DutyId[]; chosen: DutyId | null } | null;
  /** Result of the last match while the results screen is shown. */
  result: MatchResult | null;
  /** Time left of the countdown or of the results screen; null otherwise. */
  endsInMs: number | null;
}

export type Side = "crew" | "boss";

export interface PlayerResult { slot: number; name: string; score: number; taskSteps: number; damage: number; revives: number; spy: boolean; profession: ProfessionId; /** Null when they left or the match ended before they had one. */ duty: DutyId | null }
export interface MatchResult {
  winner: Side;
  reason: "tasks" | "boss_dead" | "all_down";
  players: PlayerResult[];
}

/** Another character: [slot (copies: slot + 16, 32 or 48, see `slotOf`), x cm, y cm, z cm, heading in 1/100 rad, speed cm/s, flags, weapon index + 1 or 0, profession index + 1 of an awakened spy or 0]. Their health is never sent. */
export type EntityTuple = [number, number, number, number, number, number, number, number, number];
export const EntityFlag = { Grounded: 1, Crouched: 2, Downed: 4, Attacking: 8, Reviving: 32, Working: 64, Awakened: 128, Casting: 256, Shielded: 512 } as const;
/** While copies of a player are about, the player and the copies all have ids above 15, so nothing tells them apart. */
export const slotOf = (id: number): number => id % 16;

export type LifeStatus = "alive" | "downed" | "ghost";

/** The receiver's own condition. */
export interface SelfInfo {
  status: LifeStatus;
  hp: number;
  maxHp: number;
  /** Damage the own shield still takes. */
  shield: number;
  /** An awakened analyst sees this player. */
  tracked: boolean;
  /** Stands in the field of an awakened researcher. */
  weakened: boolean;
  weapon: WeaponId | null;
  ammo: number;
  item: ItemId | null;
  /** The part being carried. */
  part: PartId | null;
  /** Seconds left before a downed player becomes a ghost. */
  downedLeft: number;
  /** 0-1 while reviving someone, or being revived. */
  revive: number;
  /** What `revive` stands for. */
  working: "revive" | "repair" | "inspect" | null;
  /** `clock`: seconds shown in the picture. `you`: the own character is in it. */
  /** The security camera on this player's screen. While it is set, `others` and the boss are what the camera sees. */
  cctv: { camera: number; signal: CameraSignal; clock: number; you: boolean } | null;
}

/** `dark`: no power in the zone. `lost`: covered by a spy. Nothing of the picture is sent then. */
export type CameraSignal = "ok" | "dark" | "lost";

/** `slam`, `charge` and `pulse` are the warnings before the blow; `charging` is the run itself. */
export type BossAttack = "slam" | "charge" | "pulse";
export type BossAction = "idle" | "patrol" | "search" | "chase" | BossAttack | "charging" | "recover" | "stunned" | "roar";

export interface BossInfo {
  hp: number;
  /** Damage its shield still takes. */
  shield: number;
  /** 1-3. */
  stage: number;
  /** Null when the receiver cannot see the boss. Ghosts see what the player they watch sees. */
  at: [x: number, y: number, z: number, heading: number, speed: number, action: BossAction] | null;
}

/** `urgent`: begun by a spy, for everyone, and gone after a while. */
export type TaskKind = "main" | "side" | "personal" | "urgent";
export type Difficulty = "easy" | "medium" | "hard";

/** What has to be done next: answer at the terminal, bring a part to it, look at it closely, or look at two devices together with someone else. */
export type TaskWork = "answer" | "part" | "check" | "pair";

/** What the task list shows. Personal tasks are sent only to their owner. */
export interface TaskView {
  id: number;
  kind: TaskKind;
  title: string;
  topic: Topic;
  difficulty: Difficulty;
  /** Where the present step is done. */
  station: number;
  step: number;
  steps: number;
  work: TaskWork;
  /** The parts to bring, in any order, and the zones each may be in: the right ones and a wrong one. No zones while none lies about, or when it is already here. */
  parts: { id: PartId; have: boolean; zones: string[] }[];
  /** Revealed by a programmer for the present step, or after some wrong answers. */
  hint: string | null;
  /** Which part of the fight a common task helps with. */
  goal: Goal | null;
  /** What a side task gives. */
  reward: Reward | null;
  /** The two devices of a step for two people, and whether each has just been held. */
  pair: { station: number; held: boolean }[];
  /** Milliseconds left of an urgent task. */
  leftMs: number | null;
}

export type TaskInput =
  | { type: "choice"; options: string[] }
  | { type: "number" }
  /** The answer is the item indexes in the right order, joined with commas. */
  | { type: "order"; items: string[] }
  /** For each on the left the index of its partner on the right, joined with commas. */
  | { type: "match"; left: string[]; right: string[] }
  /** The indexes of those switched on, rising, joined with commas. */
  | { type: "toggle"; items: { name: string; value: number }[]; unit: string; target: number }
  /** What was put where, in the order it was done: `part-slot` by index, joined with commas. */
  | { type: "assemble"; parts: PartId[]; slots: { name: string; fits: PartId }[] }
  /** The values, joined with commas. */
  | { type: "dials"; dials: Dial[] }
  /** The index of the one line. */
  | { type: "line"; lines: string[] }
  /** `tree`: join all nodes. `path`: one way from `from` to `to`. Links are [node, node, cost]. Never through a dead node, and for at most `max`. The indexes of the links, rising. */
  | { type: "net"; mode: "tree" | "path"; nodes: { name: string; x: number; y: number; dead: boolean }[]; links: [number, number, number][]; from: number; to: number; max: number; unit: string }
  /** See `turnPipe`. Fed from the west of `from`; every one of `to` must be reached and be open to the east. Clockwise quarter turns for each tile. */
  | { type: "pipes"; skin: "circuit" | "fiber" | "coolant"; cols: number; tiles: number[]; from: number; to: number[] }
  /** Shown once for as long as the player likes; then the same pads in the same order. */
  | { type: "memory"; pads: string[]; show: number[] }
  /** Height, turns and phase (see `waveAt`) that give the target curve. */
  | { type: "wave"; dials: Dial[]; target: number[] }
  /** The indexes of the odd ones, rising. What `data` means depends on the view. */
  | { type: "spot"; view: "bars" | "waves" | "meters" | "frames"; items: { name: string; note: string; data: number[] }[]; pick: number }
  /** Edges of each piece: north, east, south, west. Touching ones must be equal, 0 is the rim. The piece for each place. */
  | { type: "jigsaw"; cols: number; tiles: [number, number, number, number][] }
  /** That many digits. */
  | { type: "code"; length: number }
  /** The bin of each item. Where a bin has `max`, the sizes in it may not be more. */
  | { type: "bins"; items: { name: string; note: string; size: number }[]; bins: { name: string; max: number | null }[]; unit: string }
  /** Bring the target into the middle and sharp: x, y and focus from 0 to 100, each at most `near` away. */
  | { type: "aim"; skin: "camera" | "scope"; target: { x: number; y: number; focus: number }; near: number };
export interface Dial { name: string; unit: string; min: number; max: number; by: number }

/** One question on screen. Never contains the answer. */
export interface TaskStep {
  taskId: number;
  step: number;
  /** Changes with every new question, so a late answer is not used for another question. */
  prompt: string;
  code: string | null;
  input: TaskInput;
  /** For players whose profession matches the topic, or for everyone once a programmer has revealed it. */
  hint: string | null;
  /** Slot of the one player who may edit. */
  editor: number | null;
  draft: string;
  /** Milliseconds until answers are accepted again after a wrong one. */
  waitMs: number;
}

export interface LootView { id: number; loot: LootId; pos: Vec3 }

/** Slowly changing part of a match. Sent when something in it changes. */
/** Something a player has found out. Sent only to them. */
export type Note =
  | { id: number; kind: "evidence"; station: number; professions: [ProfessionId, ProfessionId] }
  | { id: number; kind: "inspection"; station: number; lock: "none" | "valid" | "mismatch"; repair: "none" | "loose"; traces: "none" | "consistent" | "altered"; /** Someone only pretended to work here. */ faked: boolean }
  | { id: number; kind: "healed"; by: number }
  | { id: number; kind: "profession"; slot: number; profession: ProfessionId };

/** The own functional role in a match. Nobody else is told before the results. */
export interface DutyState {
  id: DutyId | null;
  /** Uses left of the one that needs a key. */
  charges: number;
}

/** The own skill. Times in milliseconds. */
export interface SkillState {
  readyInMs: number;
  charges: number;
  /** Remote access to the cameras still lasts this long. */
  activeMs: number;
  /** Waits for the next sabotage. */
  armed: boolean;
}

/** One layer of the cell. All of it can be seen from the broken devices, so everyone is told. */
export interface LayerView { intact: boolean; out: number; needed: number; stations: number[] }

export interface ContainmentView {
  power: LayerView;
  security: LayerView;
  /** `locked`: a layer holds. `ready`: a spy could start it now. */
  door: "locked" | "ready" | "opening" | "open";
  /** 0-1 when this was sent. While it opens it reaches 1 in `leftMs`. */
  progress: number;
  leftMs: number;
  /** Until the door can be started at all, or again. */
  waitMs: number;
}

/** Times in milliseconds. */
export interface AwakenedState { profession: ProfessionId; readyInMs: number; castMs: number; activeMs: number }
export interface FieldView { id: number; x: number; y: number; z: number; leftMs: number }

export interface MatchState {
  tasks: TaskView[];
  loot: LootView[];
  phase: "infiltration" | "awakening";
  /** Playing time so far. There is no time limit. */
  elapsedMs: number;
  containment: ContainmentView;
  /** The skill of an awakened spy. Null for everyone else. */
  awakened: AwakenedState | null;
  fields: FieldView[];
  boss: { released: boolean; maxHp: number; armor: number };
  power: { main: boolean; off: string[] };
  /** Stations that need repair. */
  broken: number[];
  /** Terminals that show a lock. Whether it protects anything is told only to those who inspect it. */
  locked: number[];
  /** Terminals without network. */
  offline: number[];
  /** Zones whose network a spy has cut. Anyone can join it again at a terminal there. */
  severed: string[];
  systems: Record<SystemId, SystemStatus>;
  /** Points of the tasks for each goal that were done, of all in this match. Only goals that have some. */
  edges: { goal: Goal; done: number; total: number }[];
  /** Terminals that work but behave oddly. */
  unstable: number[];
  /** Null for ghosts. */
  skill: SkillState | null;
  duty: DutyState;
  notes: Note[];
  role: "crew" | "spy";
  /** Other spies. Filled for spies and ghosts only, the profession for spies only. The crew recognises awakened spies by sight: see `EntityTuple`. */
  spies: { slot: number; profession: ProfessionId | null }[];
  /** Milliseconds until each spy action is ready. Null for everyone else. */
  sabotage: Record<Exclude<SpyAction["kind"], "release">, number> | null;
  /** How often this player may still call a meeting. */
  meetingsLeft: number;
  meeting: MeetingView | null;
}

/** Votes stay secret until the end. Who can still vote is not told either, because it would tell who is dead. */
export interface MeetingView {
  by: number;
  endsInMs: number;
  /** Everyone in the match, dead or alive. */
  members: number[];
  /** About the receiver. */
  canVote: boolean;
  voted: boolean;
}

export type SpyAction = { kind: "mark"; slot: number } | { kind: "jam" } | { kind: "blackout" } | { kind: "cover" } | { kind: "sever" } | { kind: "incident" } | { kind: "release" };

/** `Match.eventsFor` decides who is sent which. */
export type MatchEvent =
  | { type: "shot"; from: Vec3; to: Vec3 }
  | { type: "swing"; slot: number }
  | { type: "throw"; item: ItemId; pos: Vec3; vel: Vec3 }
  | { type: "explosion"; item: ItemId; pos: Vec3 }
  | { type: "bossAttack"; attack: BossAttack; pos: Vec3 }
  | { type: "bossStage"; stage: number }
  | { type: "power"; zone: string | null; on: boolean }
  | { type: "broken" | "repaired"; station: number }
  | { type: "rollback"; title: string; station: number }
  | { type: "offline"; zone: string }
  | { type: "hint"; title: string }
  | { type: "scan" }
  | { type: "chat"; slot: number; text: string }
  | { type: "meeting"; by: number }
  /** `out` is null when nobody was voted out. `spy` is null when the rules keep the side secret. The number of votes is not sent: it is the number of living players. */
  | { type: "meetingEnd"; out: number | null; spy: boolean | null }
  | { type: "hurt"; slot: number }
  | { type: "downed" | "ghost"; slot: number }
  /** Someone calls for help. Not who. */
  | { type: "help"; pos: Vec3 }
  | { type: "revived"; slot: number; by: number }
  | { type: "taskDone"; taskId: number; kind: TaskKind; title: string; goal: Goal | null; reward: Reward | null }
  | { type: "urgent" | "urgentFailed"; title: string; station: number }
  /** The network of a zone works again. */
  | { type: "online"; zone: string }
  /** The grid strikes the boss. */
  | { type: "shock"; pos: Vec3 }
  | { type: "layer"; layer: "power" | "security"; intact: boolean }
  | { type: "door"; opening: boolean }
  | { type: "bossReleased" }
  /** `slots`: the spies the receiver can see. */
  | { type: "awakening"; slots: number[] }
  | { type: "cast"; slot: number; skill: ProfessionId }
  | { type: "castEnd"; slot: number; done: boolean }
  | { type: "blink"; from: Vec3; to: Vec3 }
  | { type: "zap"; from: Vec3; to: Vec3 }
  /** Something made by a skill was destroyed. */
  | { type: "pop"; what: "decoy" | "drone" | "shield" | "field"; pos: Vec3 }
  | { type: "sweep"; pos: Vec3 }
  | { type: "hijack"; zone: string };

export interface Snapshot {
  tick: number;
  /** Last input of the receiver that is included in `self`. */
  ack: number;
  /** Full state, so the client can replay its newer inputs on top. */
  self: MoveState;
  me: SelfInfo;
  /** Null until the boss is released. */
  boss: BossInfo | null;
  others: EntityTuple[];
  /** Position of the boss reported by a researcher, with the quality of the data in percent. */
  scan: { x: number; z: number; quality: number } | null;
  /** Drones in sight: [slot of the owner, x cm, y cm, z cm]. */
  drones: [number, number, number, number][];
  /** Found by an analyst or an operator: [slot, x cm, z cm]. For awakened spies only. */
  tracks: [number, number, number][];
}

/** What everyone in the hall is told: positions of the others there, and nothing about professions or sides. */
export interface LobbySnapshot {
  tick: number;
  ack: number;
  self: MoveState;
  others: EntityTuple[];
}

/** Something that happened in the hall. `name` is kept, because the player may be gone already. */
export type LobbyEvent =
  | { type: "chat"; slot: number; name: string; text: string }
  | { type: "joined" | "left" | "dropped" | "returned" | "host" | "cancelled"; name: string };

export type ErrorCode =
  | "invalid" | "rate_limited" | "room_not_found" | "room_full" | "already_in_room" | "not_in_room"
  | "not_host" | "not_enough_players" | "not_ready" | "wrong_phase" | "kicked" | "server_full"
  | "profession_full" | "too_far" | "not_editor" | "task_wait" | "task_gone"
  | "need_duty" | "ready_locked" | "no_power" | "broken" | "not_ready_yet" | "used" | "no_target" | "no_charges" | "protected" | "offline" | "need_part" | "need_check" | "locked" | "escaped";

export type Result<T = null> = { ok: true; data: T } | { ok: false; error: ErrorCode };
export type Ack<T = null> = (r: Result<T>) => void;

export type CloseReason = "kicked" | "replaced";

export interface ClientToServerEvents {
  "room:create": (p: { name: string; look?: LookId | undefined }, ack: Ack<RoomView>) => void;
  "room:join": (p: { name: string; code: string; look?: LookId | undefined }, ack: Ack<RoomView>) => void;
  "room:leave": (p: Record<string, never>, ack: Ack) => void;
  "room:ready": (p: { ready: boolean }, ack: Ack) => void;
  "room:settings": (p: { spies?: number | null | undefined; bossPower?: BossPower | undefined }, ack: Ack) => void;
  "room:kick": (p: { playerId: string }, ack: Ack) => void;
  "room:start": (p: Record<string, never>, ack: Ack) => void;
  /** The host stops the countdown. */
  "room:cancel": (p: Record<string, never>, ack: Ack) => void;
  /** This player has built the map of the match. */
  "room:loaded": (p: Record<string, never>, ack: Ack) => void;
  /** Read by everyone in the hall, not by those in a match. */
  "room:chat": (p: { text: string }, ack: Ack) => void;
  /** A missing field stays as it is, so two quick changes cannot undo each other. */
  "room:profession": (p: { real?: ProfessionId | null | undefined; claimed?: ProfessionId | null | undefined }, ack: Ack) => void;
  /** Confirms one of the three functional roles this player was dealt. */
  "room:duty": (p: { duty: DutyId }, ack: Ack) => void;
  /** Opens the task, as editor when nobody edits it, otherwise as reader. */
  "task:open": (p: { taskId: number }, ack: Ack) => void;
  "task:close": (p: Record<string, never>, ack: Ack) => void;
  "task:draft": (p: { taskId: number; step: number; answer: string }, ack: Ack) => void;
  "task:submit": (p: { taskId: number; step: number; answer: string; /** Spies only: right, but it does not count. */ fake?: boolean | undefined }, ack: Ack<{ correct: boolean }>) => void;
  "power:switch": (p: { id: number }, ack: Ack) => void;
  /** Uses the skill of the own profession. Which one, and on what, is decided by the server. `camera`: the one to choose or to begin with. */
  "skill:use": (p: { camera?: number | undefined }, ack: Ack) => void;
  /** Skill of an awakened spy. `target`: a station for a network engineer, a camera for an operator. */
  "awaken:use": (p: { target?: number | undefined }, ack: Ack) => void;
  /** The profession of the nearest person, for a detective. */
  "duty:use": (p: Record<string, never>, ack: Ack) => void;
  /** Watches a camera from the monitor the player stands at, or stops watching. */
  "cctv:watch": (p: { camera: number | null }, ack: Ack) => void;
  "spy:act": (p: SpyAction, ack: Ack) => void;
  "meeting:call": (p: Record<string, never>, ack: Ack) => void;
  /** `slot` null means: nobody. */
  "meeting:vote": (p: { slot: number | null }, ack: Ack) => void;
  /** Only the living can write. Everyone in the match can read. */
  "match:chat": (p: { text: string }, ack: Ack) => void;
  /** Ghosts choose whom to watch. */
  spectate: (p: { slot: number }, ack: Ack) => void;
  "net:ping": (p: Record<string, never>, ack: Ack) => void;
  /** Movement intent, oldest first. No reply: the next snapshot is the answer. */
  input: (inputs: MoveInput[]) => void;
}

export interface ServerToClientEvents {
  /** First message on every connection. `room` is set when the player is still in one. */
  session: (p: { playerId: string; token: string; room: RoomView | null }) => void;
  "room:state": (room: RoomView) => void;
  /** The player is no longer in the room, or this connection was replaced by a newer one. */
  "room:closed": (p: { reason: CloseReason }) => void;
  snapshot: (s: Snapshot) => void;
  "lobby:snapshot": (s: LobbySnapshot) => void;
  "lobby:event": (e: LobbyEvent) => void;
  "match:state": (s: MatchState) => void;
  "match:events": (e: MatchEvent[]) => void;
  /** The open task, or null when it is finished or closed by the server. */
  "task:step": (s: TaskStep | null) => void;
}
