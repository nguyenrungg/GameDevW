---
name: game-architecture
description: Project architecture for our browser multiplayer 3D game (Babylon.js, TypeScript, React, Node.js, Socket.IO, PostgreSQL). Use when creating the repo layout, adding a new game system, deciding whether code belongs in client, server or shared, designing the game loop, combat, abilities, levels or maps, defining content data, or reviewing module boundaries and dependencies.
---

# Game architecture

## Purpose

Keep one consistent structure across the whole game: a server that owns the truth, a client that
renders it, and a shared package both sides import. This skill decides *where code goes*; the
technology skills decide *how it is written*.

## When to use

- Setting up the repository or adding a package, system or feature.
- Deciding whether a rule runs on the client, the server, or both.
- Designing combat, abilities or level data (read
  [references/combat-and-levels.md](references/combat-and-levels.md)).
- Reviewing a change that crosses package boundaries.

Related: `babylonjs-development` (client rendering), `multiplayer-socketio` (network),
`boss-ai-design`, `it-task-system`, `game-performance`, `game-security-review`.

## Game design source

`docs/GDD.md` (Vietnamese) says what the game is: 5-15 players, social deduction plus co-op against a boss, 15-minute
matches in private rooms. Read the relevant section before designing a feature. Undecided points are in
`docs/GDD-OPEN-QUESTIONS.md`: ask the user instead of inventing a rule. Follow the phases in GDD section 16
and do not build features from a later phase early. Every number in the GDD is configuration, not a constant
in code.

## Technical rules

**Fixed stack.** Babylon.js, TypeScript, React, Node.js, Socket.IO, PostgreSQL, WebGL2, Blender,
Playwright. Do not introduce Three.js, Babylon Lite, Colyseus, PartyKit, raw `ws`, MongoDB or
another engine. Propose a stack change to the user; never make one silently.

**Layout** (npm workspaces):

```
packages/
  shared/   pure TypeScript: protocol types + schemas, constants, math, simulation rules, content data
  server/   Node.js: Socket.IO gateway, rooms, simulation, AI, tasks, persistence
  client/   React shell + Babylon.js game
assets/     .blend sources and exported .glb
tests/      Playwright end-to-end
```

**Dependency direction.** `client -> shared <- server`. `shared` imports no Babylon.js, React,
Socket.IO, `pg`, DOM or Node API, so it runs in both places and in unit tests. `client` and `server`
never import each other.

**Authority.**

| Concern | Server | Client |
|---|---|---|
| Movement | Simulates and validates | Predicts own player, interpolates others |
| Damage, health, cooldowns, loot, score | Decides | Displays; may play a cosmetic hit early |
| Boss and enemy AI, spawns | Decides | Animates from state and events |
| IT-task grading | Decides | Edits and submits the answer |
| Camera, VFX, SFX, UI | Never | Owns |

**Simulation.** Fixed step (start at 30 Hz) through a pure `step(state, inputs, dt)`. No
`Math.random()` or `Date.now()` inside it: pass in a seeded RNG and the tick number.

**Data-driven content.** Weapons, abilities, bosses, tasks and maps are typed data in
`shared/content`, validated by a schema at startup. Balancing changes data, not code.

**State ownership.** Each piece of state has one writer. React holds UI state only and receives
discrete events or throttled snapshots, never per-frame transforms.

**Lifecycle.** Every system implements `dispose()`, and creation order is reversed on teardown.

## Workflow

1. Write what the player experiences and what a cheater would try.
2. Place each part with the authority table.
3. Define types, message schemas and content data in `shared`.
4. Write the pure rule in `shared` with Vitest tests.
5. Wire it into the server tick, then persistence if needed.
6. Add client prediction or presentation.
7. Add a Playwright check for the visible result.
8. Record decisions that are hard to reverse in `docs/adr/`.

## Common mistakes

- Computing damage or cooldowns on the client "for now".
- Importing Babylon's `Vector3` into `shared`. Use plain `{x, y, z}` types and small math helpers.
- Running the simulation from `requestAnimationFrame`, so speed follows the monitor.
- Writing to PostgreSQL inside the tick. Queue it and write outside.
- A global event bus carrying everything, so nobody can tell who changed the state.
- One `Game` class that owns every system's logic instead of only wiring systems together.

## Validation checklist

- [ ] `shared` has no engine, DOM, network or database import.
- [ ] Every gameplay outcome is decided on the server.
- [ ] The simulation step is deterministic for the same state, inputs and seed (tested).
- [ ] New content is data that passes schema validation at startup.
- [ ] Each new system has an owner for its state and a working `dispose()`.
- [ ] No library outside the fixed stack replaces one inside it.
