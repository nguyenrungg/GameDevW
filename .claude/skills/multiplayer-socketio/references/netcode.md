# Netcode patterns

Types and `step()` live in `shared`. Names are illustrative.

## Server tick

```ts
const TICK_MS = 1000 / 30;
let previous = performance.now();
let accumulator = 0;

function loop() {
  const now = performance.now();
  accumulator += Math.min(now - previous, 250); // cap catch-up
  previous = now;
  while (accumulator >= TICK_MS) {
    room.tick(TICK_MS / 1000);
    accumulator -= TICK_MS;
  }
  timer = setTimeout(loop, Math.max(0, TICK_MS - accumulator));
}
```

In `room.tick`, take queued inputs per player in `seq` order. Consume a bounded number per tick with a
small allowance for bursts: this is what stops a client from speeding up by sending more inputs. Drop
any `seq` that is not greater than the last one processed. The server uses its own fixed `dt`; the
client never supplies one.

## Snapshot

```ts
interface Snapshot {
  tick: number;
  ackSeq: number;               // last input processed for the receiving player
  self: FullPlayerState;        // everything needed to replay: velocity, grounded, timers
  entities: EntityState[];      // quantised; later: only what changed or is nearby
}
```

`ackSeq` and `self` differ per player, so emit per socket, or broadcast the shared part and send the
private part separately. Never include hidden information (other players' answers, unseen loot).

## Client prediction and reconciliation

```ts
function onSnapshot(s: Snapshot) {
  pending = pending.filter((i) => i.seq > s.ackSeq);
  let state = s.self;
  for (const input of pending) state = step(state, input, FIXED_DT);
  const error = distance(predicted.position, state.position);
  predicted = state;                                   // simulation is always corrected
  if (error > SNAP_DISTANCE) visualOffset = ZERO;      // teleport: do not smooth
  else visualOffset = add(visualOffset, sub(previousPosition, state.position)); // decays to zero
}
```

Correct the simulation at once and hide the difference with a visual offset that decays over about
100 ms. Prediction only matches if both sides run the same `step` with the same `dt`.

## Remote entity interpolation

Keep the last few snapshots. Render at `estimatedServerTime - 100 ms`, find the two snapshots around it,
then lerp positions and slerp rotations. If the buffer runs dry, extrapolate for at most about 100 ms,
then hold. Flag teleports so they are not interpolated.

Estimate server time from ping samples: `offset = serverTime + rtt / 2 - localTime`. Prefer the samples
with the lowest RTT and adjust gradually.

## Lag compensation

Use it for aimed attacks at moving targets. Melee against a large boss usually needs only a little extra
range tolerance.

1. Store each entity's position for the last 250 ms, by tick.
2. On an attack, compute the tick the player saw from the server's *own* RTT measurement plus the
   interpolation delay. Cap it at 200 ms.
3. Test the hit against the stored positions without modifying the live state.
4. Apply damage in the present.

Do not rewind dodges and shields: the defender's current state wins, so nobody is hit after a
successful dodge on their own screen without a clear rule.

## Reconnect sequence

1. Client connects with its session; `io.use` verifies the user.
2. `match:resume {matchId}`: server confirms membership and that the grace period has not ended.
3. Server replaces the old socket, joins the room and replies with full state and current tick.
4. Client clears pending inputs and interpolation buffers, applies state, then resumes sending.

## Testing under bad networks

Wrap emit and receive with a development-only delay of `base + random * jitter`, keeping order as TCP
does. Occasional 300-500 ms stalls imitate retransmission better than dropping messages does. Test at
50, 150 and 300 ms.
