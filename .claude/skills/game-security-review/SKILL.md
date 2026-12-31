---
name: game-security-review
description: Security review for our multiplayer game - authentication, Socket.IO and HTTP input validation, authorisation, anti-cheat, PostgreSQL access, secrets, dependencies and the player-code sandbox. Use when asked for a security review of this project or pending changes, before merging anything that touches login, sockets, rooms, rewards, tasks, database queries, uploads or deployment, and before each release.
---

# Security review (game)

## Purpose

Find exploitable problems in the game before players do, and report them with evidence. Covers ordinary
web risks and cheating.

## When to use

- A requested security review, or a change in one of the areas in the description.
- Designing a feature where a player could gain from lying to the server.

General rules, the OWASP lists and the severity table are in `owasp-security`. Login code samples are in
`auth-implementation-patterns`. The sandbox design is in `it-task-system`.

## Technical rules

**The client is hostile.** Players can read all client code, change memory, and send any message in any
order and at any speed. Obfuscation is not a control.

**HTTP and login**

- Passwords: Argon2id, or bcrypt with cost 12 or more. Session in an `HttpOnly`, `Secure`, `SameSite`
  cookie; never in `localStorage`. Rotate the session at login.
- With cookies, state-changing HTTP requests need CSRF protection.
- Pin accepted algorithms when verifying JWTs. Rate-limit login, registration and reset by account and IP.
- Login and reset responses do not reveal whether an account exists.

**Sockets**

- Authenticate in `io.use()`; check `Origin` in `allowRequest` (`cors` does not cover WebSocket).
- Each event: schema with strict keys and bounds -> rate limit -> authorisation -> handler in try/catch.
  Reject `NaN` and `Infinity`; cap strings and arrays. Never merge payloads into objects.
- An acknowledgement argument may be missing or not a function. Check before calling it.
- Re-check bans and session expiry on long connections, not only at the handshake.
- User-provided text shown to others is rendered as text by React.

**Anti-cheat**

| Cheat | Control |
|---|---|
| Speed, teleport | Server simulates from inputs with its own `dt` and an input budget per tick |
| Rapid fire | Server-side cooldowns |
| Impossible hits | Range, line of sight and capped rewind |
| Seeing hidden data: roles, real professions, spy marks, boss position | Do not send it; test that a normal player's traffic contains none of it |
| Ghost helping the living in game | Server drops all Ghost messages to living players |
| Answer leaks | Secrets stay on the server; seeded variants |
| Duplicate reward | Unique constraint and transaction |
| Multi-tab, account sharing | One active connection per player and match |

Log suspicious behaviour and act on patterns. Do not auto-ban on one sample: lag looks like cheating.

**PostgreSQL**

- Parameterised queries only. Dynamic column or sort names come from an allowlist.
- The app role owns no tables and cannot change the schema. Migrations use another role.
- Ownership is part of the query: filter on both the row id and the session's user id, each as a bound parameter.

**Secrets, delivery and dependencies**

- Secrets only in the environment of the server. Anything in the client bundle (`VITE_*`) is public.
- Content Security Policy without `unsafe-eval`; Babylon.js WebAssembly needs `wasm-unsafe-eval`.
  Self-host decoders instead of allowing third-party CDNs.
- No source maps, Inspector or `window.__game` hook in production.
- Commit the lockfile, install with `npm ci`, review `npm audit` and new install scripts.

**Denial of service.** Limit connections per IP, rooms per user, payload size and work per message.

## Workflow

1. Get the scope: `git diff` against the base branch, or the files the user names. If there is no Git
   repository, ask which files or review the whole relevant package.
2. List entry points in scope: routes, socket events, uploads, jobs, runner input.
3. For each, trace attacker-controlled data to its effect: database, game state, broadcast, file, process.
4. Test the claim against the code: is there validation or authorisation on the way?
5. Where practical, prove it with a failing test or a small script against the **local** server only.
6. Report by severity: location, attack steps, impact, fix. Separate confirmed from suspected.
7. Fix only if asked, and add a regression test for each fix.

## Common mistakes

- Reporting patterns with no path from an attacker, which hides the real problems.
- Checking the HTTP routes and forgetting socket events.
- Trusting `matchId`, `playerId` or `role` from a payload.
- Treating TypeScript types as validation.
- Checking membership when joining but not on later events.
- Testing against a production or third-party server.

## Validation checklist

- [ ] Every socket event and route in scope was listed and checked.
- [ ] Each finding has a location, a realistic attack and a fix.
- [ ] Authorisation was tested with a second user and a second room.
- [ ] The built client bundle was searched for secrets, answers and debug hooks.
- [ ] No query is built by joining strings.
- [ ] Sandbox tests were run if code or SQL tasks are in scope.
- [ ] The report says what was not reviewed.
