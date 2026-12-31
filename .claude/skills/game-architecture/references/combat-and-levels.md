# Combat and level design

Numbers are starting points for playtesting, not final balance.

## Combat model

An ability is data plus a small state machine that runs on the server:

```ts
interface AbilityDef {
  id: string;
  windupMs: number;    // telegraph; can be interrupted
  activeMs: number;    // hit volume exists
  recoveryMs: number;  // punish window
  cooldownMs: number;
  cost: number;
  hit: { shape: "sphere" | "cone" | "capsule"; range: number; radius: number };
  damage: number;
  tags: readonly string[]; // "melee", "interruptible", ...
}
```

- Flow: client sends intent (`abilityId`, aim, sequence number). The server checks alive, state,
  cooldown, cost and range, runs windup -> active -> recovery, resolves hits, then emits one event.
- Damage goes through one function: base -> attacker modifiers -> defender modifiers -> clamp.
  Nothing else changes health.
- Each target is hit once per ability instance: keep a `Set` of hit ids.
- Buffer an input pressed up to about 150 ms before recovery ends so controls feel responsive.
- The client may play swing animation and sound at once. Damage numbers, hit reactions and deaths
  wait for the server event.
- Feedback for each hit: animation, VFX, SFX and a short camera response that honours reduced motion.

## Animation and hits

- Hit timing comes from `windupMs`/`activeMs`, never from an animation event: the server has no
  animations. Scale the clip's speed to match the data.

## Level and map design

- Author in Blender with the naming rules in `blender-asset-pipeline`. One GLB holds visuals, simple
  `COL_` colliders and `SPAWN_`/`ZONE_` empties.
- Export collision, spawns and zones to JSON in a build step so the server needs no renderer.
- Block out with grey boxes and playtest before any art pass.
- Pick metrics first and keep them everywhere: character 1.8 m tall and 0.4 m radius; doors at least
  1.5 m wide; walkable slope up to 45 degrees; step height up to 0.3 m.
- Boss arena: one clear floor plane, cover that does not trap the camera, no corner narrower than the
  boss's turning space, and at least two escape directions from every telegraphed attack.
- Third-person camera: keep ceilings above 4 m and avoid thin pillars near fighting space.
- Guide players with light, contrast and landmarks before adding UI markers.
- IT-task stations need a safe spot or a pause rule, so a player is not hit while reading.

## Checks

- [ ] Every ability is data and has unit tests for cooldown, range and single-hit rules.
- [ ] A full fight can run on the server with no client attached.
- [ ] Every spawn point is on the navmesh and clear of colliders.
- [ ] The level stays within the `game-performance` budgets from its worst viewpoint.
