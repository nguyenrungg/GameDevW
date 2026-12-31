---
name: multiplayer-socketio
description: Server-authoritative multiplayer with Socket.IO and Node.js for our game. Use when designing or changing the network protocol, rooms, matchmaking, server tick, client prediction, reconciliation, interpolation, lag compensation, reconnection, socket authentication, rate limits, multi-node scaling, or when debugging desync, rubber-banding, jitter or ghost players.
---

# Multiplayer with Socket.IO

## Purpose

Give every player a responsive view of one server-owned simulation, over Socket.IO, without trusting
any client.

## When to use

- Adding or changing any message between client and server.
- Rooms, joining, leaving, reconnecting, spectating.
- Movement or combat that feels late, jumps, or differs between players.

Code for prediction, interpolation and rewind is in
[references/netcode.md](references/netcode.md). Threats are in `game-security-review`.

## Technical rules

**Transport reality.** Socket.IO runs over WebSocket (TCP): delivery is ordered and one lost packet
delays the following ones. So send small messages, tolerate bursts and buffer remote entities. Design
for boss fights and co-op, not twitch shooters. Do not swap the framework.

**Clients send intent, never results.** Send `{seq, moveX, moveZ, yaw, buttons}`. Never send position,
damage, cooldown or score.

**Typed protocol.** Define `ClientToServerEvents`, `ServerToClientEvents` and `SocketData` in `shared`
and pass them to `Server<...>` and `Socket<...>`. Types vanish at runtime, so also validate every
incoming payload with a schema and drop what fails.

**Rates (starting points).** Simulation 30 Hz, snapshots 15-20 Hz, inputs batched at 30 Hz,
interpolation delay about 100 ms.

**Choose the channel by meaning.**

| Data | How |
|---|---|
| Snapshots | `socket.volatile.emit("snapshot", viewFor(player))` per player: stale ones may be dropped |
| Events (hit, death, phase change) | Normal `emit` with an event id, so replays are ignored |
| Requests (join, submit task) | `socket.timeout(5000).emitWithAck(...)` with success and error results |

**Rooms.** One `GameRoom` object per match owns state, tick and players. The Socket.IO room is only the
broadcast group. Look up the player from `socket.data`, never from an id in the payload. Destroy empty
rooms after a grace period and clear their timers.

**Tick.** Use one accumulator-based loop with `performance.now()`, not one `setInterval` per entity.
Cap catch-up steps, and record tick duration. No awaits, database calls or task grading in the tick.

**Handshake.**

- Authenticate in `io.use()`; put the verified user id in `socket.data`.
- The `cors` option does not protect WebSocket connections. Check `Origin` in `allowRequest`.
- Lower `maxHttpBufferSize` (default 1 MB) to what the largest valid message needs, for example 16 KB.
- Limit each event type per socket and per user. Disconnect on sustained abuse.

**Reconnection.**

- A new connection has a new `socket.id`. Identity is the user id plus match id.
- On disconnect keep the player for a grace period (start at 30 s), neutralise input, and make the
  character safe or passive by a stated game rule.
- `connectionStateRecovery` can replay missed packets after short drops. Check `socket.recovered`, and
  always support the fallback: send a full snapshot. It does not work with every adapter.
- One active connection per player and match: the newest wins, the old one is told why and closed.

**Scaling.** A match lives on exactly one process. Several nodes need sticky sessions while HTTP
long-polling is enabled, an adapter for cross-node broadcast, and routing by match id.

### Rules from the GDD (sections 6, 11, 12)

- **Hidden roles decide what is sent.** Build each player's snapshot through one `viewFor(player)` function:
  - A role goes only to its owner; spies also get fellow spies and their real professions.
  - Others see the *claimed* profession, never the real one.
  - Ghosts get spy identities and positions, the overview map, and the boss only when the watched player sees it.
  - Nothing sent to living players may come from a Ghost, including typing indicators or presence.
- Do not leak roles indirectly: same event names, sizes and timing for spies and others where players could compare.
- Rooms hold 5-15 players and are joined by invite code. Use random codes and rate-limit guesses.
- Someone joining mid-match waits in the lobby for the next one. A returning player is not a new joiner.
- **Host** is a lobby role only, with no gameplay power. If the host drops, wait 15 s, then transfer.
- After results, return to the lobby after 15 s. The server runs this timer.
- Development needs a server-only option to start with fewer than 5 players or with bots.

## Workflow

1. Write the event in `shared`: direction, payload type, schema, rate, reliability, who may send it.
2. Write the server handler: authenticate -> validate -> rate-limit -> authorise -> queue for the tick.
3. Apply it inside the tick and emit the result.
4. Add client prediction only if waiting a round trip would feel bad.
5. Test with two real clients and with 150 ms latency plus jitter added.
6. Test disconnecting at the worst moment: mid-attack, during a boss phase change, while submitting.

## Common mistakes

- Using `socket.id` as the player id or a database key.
- `io.emit` where `io.to(roomId).emit` was meant, leaking one match into another.
- Registering listeners inside `connect` on the client, which duplicates them on every reconnect.
- Replaying all buffered emits after reconnecting. Clear stale inputs; use `volatile` for them.
- Correcting prediction by snapping every time instead of replaying unacknowledged inputs.
- Trusting the client's timestamp for lag compensation without a cap.
- Sending the entire world as JSON every tick.

## Validation checklist

- [ ] Every client event has a schema, a rate limit and an authorisation check.
- [ ] A modified client cannot move faster, attack early or affect another room (tested).
- [ ] Two browsers show the same boss health and phase at all times.
- [ ] At 150 ms latency own movement is immediate and others are smooth.
- [ ] Refreshing the page returns the player to the same match and character.
- [ ] After all players leave, the room, timers and listeners are gone.
- [ ] Tick p99 is under half of the tick interval at the target room count.
