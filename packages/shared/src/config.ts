/** Simulation rate shared by client prediction and, from Phase 2, the server. */
export const TICK_RATE = 30;
export const TICK_DT = 1 / TICK_RATE;

export const MAX_PLAYERS = 15;

/** Starting values. Tune by playtesting; nothing else should hard-code them. */
export const movementConfig = {
  radius: 0.35,
  standHeight: 1.8,
  crouchHeight: 1.2,
  /** Highest ledge that can be walked up without jumping. */
  stepHeight: 0.3,

  walkSpeed: 4,
  sprintSpeed: 6.5,
  crouchSpeed: 1.8,
  groundAcceleration: 45,
  airAcceleration: 12,

  gravity: 20,
  jumpSpeed: 6.7,
  maxFallSpeed: 25,
  /** Jumping is still allowed this long after leaving a ledge. */
  coyoteTime: 0.1,
  /** A jump pressed this long before landing still counts. */
  jumpBuffer: 0.1,

  /** Seconds of continuous sprint from full stamina. */
  sprintDuration: 5,
  /** Seconds from empty to full, after the delay. */
  staminaRecovery: 6,
  staminaDelay: 0.8,
  /** After running out, sprint is locked until stamina reaches this fraction. */
  exhaustedUntil: 0.3,
} as const;

export type MovementConfig = typeof movementConfig;

export const roomConfig = {
  minPlayers: 5,
  maxPlayers: MAX_PLAYERS,
  codeLength: 6,
  nameLength: 16,
  /** A disconnected host keeps the role this long. */
  hostGraceMs: 15_000,
  /** A disconnected player keeps their place this long. */
  playerGraceMs: 30_000,
  resultsMs: 15_000,
} as const;

/** From the hall to the match. Times in milliseconds, distances in metres. */
export const lobbyConfig = {
  /** Between "start" and the loading of the map. Everyone sees the same countdown. */
  countdownMs: 5_000,
  /** The loading picture stays at least this long, and nobody waits longer than this for the slowest. */
  loadingMinMs: 2_000,
  loadingMaxMs: 25_000,
  chatEveryMs: 700,
  /** How near a station has to be to be used. */
  reach: 2.6,
  /** Running in the hall costs nothing, because nothing is at stake. */
  endurance: 1000,
} as const;

export const netConfig = {
  /** One snapshot every this many ticks: 15 per second. */
  ticksPerSnapshot: 2,
  /** Other players are shown this far in the past, so there are always two snapshots to blend. Seconds. */
  interpolationDelay: 0.12,
  maxInputsPerMessage: 8,
} as const;

/** Rules of a match. Times in seconds, distances in metres. Starting values for playtesting. */
export const matchConfig = {
  maxHp: 100,
  /** Damage between players is reduced (approved rule). */
  playerDamageFactor: 0.4,
  downedTime: 45,
  reviveTime: 5,
  reviveTimeWithKit: 2,
  revivedHp: 30,
  medkitHp: 50,
  reachItem: 1.6,
  reachPlayer: 2,
  reachStation: 1.8,
  /** An open task closes when its player is further away than this. */
  leaveStation: 2.6,

  grenade: { speed: 11, lift: 3.5, fuse: 1.6, radius: 4, damage: 90, bossStun: 3, bossStunImmunity: 8, smokeTime: 8, smokeRadius: 3.2 },

  boss: {
    name: "Kernel Panic",
    radius: 0.8,
    height: 2.6,
    baseHp: 600,
    hpPerPlayer: 85,
    /** Share of damage blocked while no main task is done. Falls to 0 as main tasks are completed. */
    armor: 0.5,
    /** Chosen by the host: factor on its health. */
    power: { easy: 0.75, normal: 1, hard: 1.3 },

    /** A stage begins when health falls to this share. Damage never skips one. */
    stages: [
      { below: 1, speed: 4.3, cooldown: 1.4 },
      { below: 0.6, speed: 4.8, cooldown: 1.2 },
      { below: 0.3, speed: 5.3, cooldown: 1 },
    ],
    /** Cannot be hurt and does not attack while it changes stage. */
    roarTime: 2,

    sight: 18,
    /** Crouched players are noticed only from nearer. */
    sightCrouched: 10,
    /** Full angle in front of the boss in radians. Closer than `feels` it notices everyone it could see. */
    sightAngle: 2.2,
    feels: 4,
    /** How far each sound carries. Crouching is silent. */
    noise: { walk: 6, sprint: 14, swing: 9, gun: 35, explosion: 30 },
    patrolSpeed: 2.6,
    searchSpeed: 3.8,
    /** Places looked at around the last known position before giving up. */
    searchPoints: 3,

    /** Each attack is shown for `windup` seconds, then the boss stands still for `recover` seconds. */
    attacks: {
      slam: { stage: 1, windup: 0.8, recover: 0.5, cooldown: 0, range: 2.2, radius: 2.6, damage: 35 },
      charge: { stage: 2, windup: 1, recover: 1, cooldown: 8, minRange: 4, range: 12, radius: 1.3, damage: 40, speed: 15, length: 11 },
      pulse: { stage: 3, windup: 1.6, recover: 1.2, cooldown: 12, range: 6, radius: 7, damage: 45 },
    },
  },

  spy: {
    /** Approved numbers: 5-7 players 1, 8-11 players 2, 12-15 players 3. None in smaller test matches. */
    count: (players: number) => (players >= 12 ? 3 : players >= 8 ? 2 : players >= 5 ? 1 : 0),
    /** Most spies a host can ask for. The crew always outnumbers them clearly. */
    max: (players: number) => Math.floor((players - 1) / 3),
    /** Sends the boss a rough position every `every` seconds. */
    mark: { cooldown: 60, time: 40, every: 10, error: 4 },
    /** The device breaks after `delay`, so the spy has time to walk away. */
    jam: { cooldown: 40, delay: 5 },
    blackout: { cooldown: 120 },
    /** All cameras of the zone the spy stands in show nothing for `time` seconds. */
    cover: { cooldown: 60, time: 45 },
    /** The terminals of the zone lose the network until someone repairs one of them, at most `time` seconds. */
    sever: { cooldown: 90, time: 60 },
    /** An urgent task somewhere. When nobody does it within `time` seconds, its device breaks. */
    incident: { cooldown: 100, time: 80 },
  },
  repairTime: 4,
  /** A system is shown as restored for this long. */
  restoredFor: 10,

  /**
   * What finished tasks are worth once the boss is out. Every number is for all points of a goal; a part of them gives a part of it.
   * None of them wins or loses the match alone.
   */
  edges: {
    /** The grid strikes the boss every `every` seconds: it stands still for `stun` seconds and loses this share of its health. */
    power: { every: 40, stun: 2, damage: 0.012 },
    /** Share of the boss's damage taken away from the crew. */
    security: { block: 0.15 },
    /** More damage while the boss recovers from an attack or is stunned. */
    bossData: { bonus: 0.25 },
    gear: { guns: (players: number) => 1 + Math.floor(players / 5), stuns: (players: number) => 1 + Math.floor(players / 6) },
    /** Seconds more that the door needs, and share of its health the boss lacks. */
    cell: { door: 12, hp: 0.08 },
  },
  rewards: { /** Seconds no camera can be covered. */ eyes: 90, /** Seconds taken off everyone's skill. */ energy: 30 },

  /**
   * The cell. Two layers must fail and stay down while the door opens; repairing either one stops the door.
   * Which devices belong to a layer is part of the map (`map.containment`).
   */
  containment: {
    /** Seconds from the start in which nobody can open the door. */
    notBefore: 90,
    /** Devices of a layer that must be out at the same time. */
    power: (players: number) => (players >= 12 ? 2 : 1),
    security: (players: number) => (players >= 8 ? 2 : 1),
    /** Seconds the door needs. */
    openTime: 30,
    /** Seconds of progress lost per second while it is stopped. */
    relapse: 0.5,
    /** After a stop the door can be started again only after this long. */
    retry: 20,
    reach: 2.6,
    /** Shorter than the usual waiting time after jamming, because several devices must be out together. */
    jamCooldown: 25,
    /** Everyone watches the door for this long. Nobody moves and nobody can be hurt. */
    cinematic: 4,
  },

  /** All spies change once, when the boss is free. Factors apply to the ordinary values. */
  awakening: {
    /** The change itself: the spy stands still and cannot be hurt. */
    time: 1.6,
    hp: 1.25,
    speed: 1.1,
    damage: 1.1,
    /** Warning before each skill. Any damage or a stun grenade cancels it. */
    cast: 0.8,
    castPace: 0.5,
    /** Waiting time after a cancelled skill, instead of the full one. */
    interrupted: 8,
    firstUse: 5,
    /** How long a stun grenade holds an awakened spy. It also ends their shield, copies, drone and field. */
    stunned: 1.2,
    skills: {
      /** `range`: how far the copies run. One hit destroys a copy. */
      programmer: { cooldown: 35, time: 9, copies: 2, range: 14, speed: 5 },
      /** A station without power, network or whole parts cannot be reached. */
      network: { cooldown: 30, time: 0 },
      /** Points absorbed by the own shield, and share of the boss's health absorbed by its shield. */
      security: { cooldown: 40, time: 8, self: 45, boss: 0.035, range: 14 },
      technician: { cooldown: 40, time: 12, range: 9, hp: 40, damage: 6, every: 1.2 },
      /** Finds everyone standing within `range` every `every` seconds. Those who crouch are missed. */
      analyst: { cooldown: 40, time: 9, range: 30, every: 1.5, shown: 2 },
      /** One zone: its terminals go offline, and everyone in the picture of its cameras is reported. */
      operator: { cooldown: 45, time: 12 },
      /** Inside the field the crew does less damage and walks slower. */
      researcher: { cooldown: 40, time: 9, range: 5, damage: 0.6, speed: 0.75 },
      /** Healing over `time` seconds. The boss is never healed back into an earlier stage. */
      support: { cooldown: 45, time: 4, range: 10, boss: 0.05, spies: 40 },
    },
  },
  /** Hold V at a terminal this long to learn whether its lock, its repair and its traces are genuine. */
  inspectTime: 2,
  /**
   * Skills of the professions. `cooldown` and `charges` (uses per match) are the same for both factions, so the numbers on screen
   * give nobody away. Skills on a terminal need the usual `reachStation`. Times in seconds, distances in metres.
   */
  skills: {
    /** `range`: how near a task must be to be rolled back. */
    programmer: { cooldown: 60, charges: 6, range: 8 },
    network: { cooldown: 75, charges: 6, range: 12, offline: 15 },
    security: { cooldown: 60, charges: 6, time: 60 },
    /** `holds`: how long a temporary repair lasts. */
    technician: { cooldown: 60, charges: 6, holds: 20 },
    /** `traces`: how long traces can still be read after a repair. */
    analyst: { cooldown: 90, charges: 5, traces: 120 },
    /** `loop`: the clock in a false picture repeats after this many seconds. */
    operator: { cooldown: 60, charges: 6, time: 20, loop: 4 },
    /** `away`: a false position is at least this far from the boss. `good` and `poor`: data quality in percent, lowest and highest. */
    researcher: { cooldown: 75, charges: 5, time: 8, away: 15, good: [96, 99], poor: [71, 79] },
    support: { cooldown: 75, charges: 6, range: 6, heal: 25, spyHeal: 10, report: { time: 20, every: 10, error: 4 } },
  },
  /** Security cameras: horizontal angle of view in radians. */
  cctv: { fov: 1.5 },
  /** `tellSide`: whether the result of a vote says which side the player who was sent out was on. */
  meeting: { time: 60, notBefore: 30, cooldown: 30, chatLength: 160, /** Calls per player. */ each: 1, tellSide: false },
  /** Metres. An event with a place is sent only to players within this distance of it: whoever could hear or see it. */
  reachOf: { shot: 60, throw: 40, explosion: 60, bossAttack: 50, help: 40, blink: 34, zap: 40, pop: 40, sweep: 34, shock: 40 },

  /** Functional roles. One of `offered` is chosen in the hall, then it stays for the whole match. */
  duties: {
    offered: 3,
    medic: { reviveTime: 3, revivedHp: 50 },
    /** `block`: share of the damage taken away from others in range. */
    guard: { range: 4, block: 0.2 },
    /** Factors: how far running is heard, how long a sprint lasts. */
    scout: { noise: 0.5, endurance: 1.3 },
    /** `fresh`: seconds after a revival in which a crew member is an easy target for an awakened spy. */
    hunter: { bonus: 0.25, fresh: 5 },
    supply: { range: 15, medkit: 20 },
    tough: { downedTime: 70 },
    speaker: { meetings: 2 },
    detective: { range: 2, uses: 1 },
  },
  /** A character stays visible to others this long after the last clear line, against flicker at corners. */
  visibleFor: 0.5,

  tasks: {
    main: (players: number) => Math.min(9, 3 + Math.floor(players / 3)),
    side: (players: number) => 2 + Math.floor(players / 5),
    /** Wait after a wrong answer. The question also changes, so guessing does not pay. */
    wrongDelay: 6,
    /** The same for someone whose profession it is. */
    wrongDelayOwn: 3,
    /** After this many wrong answers to a step its hint is shown to everyone, so that no profession is needed for any task. */
    hintAfter: 2,
    /** Worth of a task for the systems it restores. */
    points: { easy: 1, medium: 2, hard: 3 },
    /** Two people have to hold V at two devices within this many seconds. Matches with fewer players have no such steps. */
    pair: { window: 6, players: 3, /** Once this few or fewer are left standing, one person has time to do both. */ few: 3, alone: 45 },
    /** The editor loses the lock after this long without a change. */
    idleEditor: 45,
    /** A part that is needed but lies nowhere for this long is replaced, so nobody can stop a task by keeping it. */
    partReturns: 30,
  },
  loot: {
    weapons: (players: number) => players + 2,
    medkits: (players: number) => 1 + Math.floor(players / 3),
    reviveKits: (players: number) => 1 + Math.floor(players / 6),
    grenades: (players: number) => 2 + Math.floor(players / 4),
  },
  score: { taskStep: { easy: 10, medium: 20, hard: 30 }, damagePerPoint: 10, revive: 25, repair: 10, sabotage: 15, breach: 60 },
} as const;
