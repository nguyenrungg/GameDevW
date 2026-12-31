---
name: boss-ai-design
description: Design and implement boss and enemy AI that runs on the authoritative Node.js server - phases, state machines, behavior trees, target selection and threat, pathfinding, attack selection, telegraphs, scaling for player count, and tuning. Use when creating or changing a boss, enemy or minion, when a fight feels unfair or boring, or when AI gets stuck, flickers between targets or differs between clients.
---

# Boss AI design

## Purpose

Build bosses that are readable, fair and challenging for groups, driven by data, and simulated only on
the server.

## When to use

- A new boss, enemy type or phase.
- Target selection, aggro, pathfinding or attack patterns.
- Fight tuning and debugging.

Related: `game-architecture` (ability data), `multiplayer-socketio` (replication),
`babylonjs-navigation` (navmesh), `it-task-system` (tasks that affect the fight).

## Technical rules

**Server only.** AI runs in the room tick. Clients get state (`phase`, `action`, `actionStartTick`,
`targetId`) and play animation from it. Randomness comes from the room's seeded RNG.

**Structure: three layers.**

1. *Phase machine*: a finite state machine for the fight (`intro -> p1 -> transition -> p2 -> dead`).
   Phases move forward only.
2. *Decision*: utility scoring over available attacks for bosses; a small state machine
   (`idle, chase, attack, recover, return`) for minions. Use a behavior tree only when an enemy has
   many interruptible sequences. Do not combine all three for a simple enemy.
3. *Action*: an ability running windup -> active -> recovery. Decisions wait until it ends or is
   interrupted.

Think at 5-10 Hz, staggered between enemies. Move and resolve actions every tick.

**Data.**

```ts
interface BossDef {
  id: string;
  baseHealth: number;
  healthPerExtraPlayer: number;         // fraction, e.g. 0.6
  phases: { id: string; belowHealth: number; attacks: AttackRule[]; onEnter?: string[] }[];
  enrageAfterMs: number;
}
interface AttackRule {
  abilityId: string;
  weight: number;
  minRange: number; maxRange: number;
  needsLineOfSight: boolean;
  maxInARow: number;
}
```

**Target selection.** Score living, reachable players by threat, distance and time since last targeted.
Threat comes from damage, healing and taunts, and decays. Switch only if the new score is at least 20%
higher or the target became invalid, and not more often than every 3 s. Players in reconnect grace are
not valid targets.

**Pathfinding.** Use a baked navmesh shared through data; `recast-detour` runs in Node.js without a
scene. Request a path when the target moved more than about 1 m or every 0.5 s, not each tick. Match agent
radius to the boss. If progress is under 0.5 m in 2 s: re-path, then use a ranged attack or leap, then
reset. Never teleport without a telegraph.

**Fairness.**

- Each damaging attack has a visible *and* audible telegraph: at least 600 ms for heavy attacks, longer
  for arena-wide ones. Allow for latency on top of reaction time.
- Lock aim at the end of the windup. No tracking during the active window.
- No overlapping unavoidable attacks. Every pattern has a safe answer.
- Recovery gives a punish window in proportion to the threat.
- Show danger by shape and brightness as well as colour.

**Scaling.** Scale health and minion count by players present at the start of the fight. Change damage
little. State what happens when someone leaves.

### Rules from the GDD (section 7, 11)

- One boss per map. It does not destroy the environment. Its health bar is always visible to living players.
- Losing sight: go to the last known position, search around it, then patrol nearby. Add
  `investigate` and `search` states between `chase` and patrol.
- **Hearing:** gameplay emits server-side noise events `{position, radius, kind}`: sprinting and guns are loud,
  crouching is nearly silent. Never derive noise from client audio.
- **Spy mark:** gives an *approximate* position at intervals. Add random offset on the server and treat it as an
  `investigate` hint, never as a live target.
- Never select a Downed player or a Ghost as target. Decide explicitly whether area attacks can hit Downed ones.
- Stun is short and needs diminishing returns or immunity afterwards, or 15 players can lock the boss.
- Phase change plays a screen warning, sound and animation on all clients.

## Workflow

1. Write the fight on one page: fantasy, three things players must learn, phase list.
2. List attacks in a table: telegraph, shape, counterplay, punish window.
3. Encode as data and validate it.
4. Test decisions in Vitest without a renderer: fixed seed, scripted players.
5. Run many simulated fights and log duration, attack distribution and idle time.
6. Play with grey-box visuals, tune, and only then add animation, VFX and audio.
7. Playtest with 1 player, the target group and the maximum.

## Common mistakes

- Ending phases by health alone: one burst can skip a phase. Clamp damage at the threshold and run the
  transition once.
- Random choice with no memory, which repeats the same attack four times.
- Timing damage from the client's animation.
- Targeting dead, disconnected or unreachable players.
- Raising difficulty only by raising health.
- Leaving minions, hazards and timers active after the boss dies or the room resets.

## Validation checklist

- [ ] The same seed and inputs give the same fight.
- [ ] Every attack has a telegraph, a counter and a punish window in the table.
- [ ] Each phase starts exactly once, even with very high burst damage.
- [ ] The boss recovers when its target dies, leaves, or stands somewhere unreachable.
- [ ] All clients show the same phase and target.
- [ ] A wipe or victory resets every spawned object and timer.
- [ ] Simulated fight length is within 20% of the design target for each group size.
