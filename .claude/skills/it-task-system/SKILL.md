---
name: it-task-system
description: Design and build the in-game IT task system - programming, SQL, networking, debugging and security puzzles that players solve during a match, graded on the server with results that affect gameplay. Use when creating task types or content, task terminals and editor UI, assignment and difficulty, grading, rewards, hints, timers, anti-cheat for answers, or running player-submitted code safely in a sandbox.
---

# IT task system

## Purpose

Let players solve IT tasks inside the 3D match (at a terminal, to weaken a boss, open a door or earn a
buff), with fair grading that cannot be forged and player code that cannot harm the server.

Design source: `docs/GDD.md` section 5.

## When to use

- Adding a task type, writing task content or tuning difficulty.
- Building the terminal UI or the link between a task and the fight.
- Anything that runs or evaluates player input as code. Read
  [references/code-sandbox.md](references/code-sandbox.md) before writing any of it.

## Technical rules

**Prefer the safest type that teaches the skill.**

| Type | Example | Grading | Risk |
|---|---|---|---|
| Choice, order, match | Order the TLS handshake | Compare on server | Low |
| Short answer | Subnet mask for /26 | Normalise, compare to a set | Low |
| Simulated system | Fix a firewall rule table | Check final state in our own model | Low |
| SQL | Find duplicate accounts | Throwaway database, compare rows | High |
| Code | Fix the function | Sandbox with hidden tests | High |

Ship the low-risk types first. A simulated shell is a parser over a fake file system: never pass text to
a real shell.

**Definitions are data, in two parts.** `PublicTask` (prompt, starter, choices, limits) goes to clients.
`TaskSecret` (answers, hidden tests, explanation) stays on the server in a separate type and module, so
it cannot be serialised by accident. Choices are shuffled per attempt and sent with opaque ids.

**Attempt lifecycle.** `assigned -> open -> submitted -> grading -> passed | failed | expired`.
Transitions happen on the server and are checked: owner, near the terminal, not expired, attempts left.
The server clock decides deadlines.

**Submit.** `task:submit {attemptId, answer, submissionId}` with an acknowledgement. `submissionId` makes
retries idempotent. Limit size (for example 8 KB) and rate (one in flight per player, short cooldown).

**Grading runs outside the tick.** Queue it, return "grading", and apply the reward as an input to a later
tick. If the match ended meanwhile, store the result but give no gameplay effect.

**Rewards** are applied once, by the server, in the same transaction that marks the attempt as passed.

**Storage** (PostgreSQL): `task_definitions` (id, version, type, difficulty, topic, public_data),
`task_attempts` (user_id, match_id, task_id, task_version, status, submitted_at, duration_ms), with a
unique constraint that blocks double rewards. Keep old versions so past attempts still make sense.

**Gameplay fit.** Tasks take 20-90 s in a match. A failed attempt costs time, not the whole fight.
Offer a role for players who do not solve tasks. Personal tasks can follow the
player's profession and past results by topic.

**UI.** React overlay, not text on a 3D mesh, so keyboard, screen reader, zoom and IME work. Load the code
editor lazily. While open, game input is off; Escape closes it and keeps the draft.

### Rules from the GDD

- Difficulty is Easy, Medium or Hard. A match has main, side and personal tasks.
- Important tasks run code in the sandbox; small tasks are simulated interactions.
- A profession never locks a task: anyone may attempt any task.
- **Shared Editor:** one editor at a time. The server owns the lock and frees it on leave, Downed, disconnect or
  inactivity. Others get a read-only view; edits from anyone else are rejected.
- Score comes from recorded contribution (accepted edits, correct submissions, quality), not from who pressed
  submit. Log the events needed to compute it.
- Sabotage by a spy is a server-side modifier on a task or device. The public payload must not reveal who did it.

## Workflow

1. State the learning goal and the in-match effect in one sentence each.
2. Choose the lowest-risk type that fits.
3. Write public data, secret data, a correct answer, three wrong answers and an explanation.
4. Add a content test: correct passes, wrong ones fail, secret fields absent from the public payload.
5. Wire assignment, submission, grading and reward on the server.
6. Build the terminal UI and test it with the keyboard only.
7. Playtest: record solve time and pass rate, retire tasks outside the target range.

## Common mistakes

- Sending the answer or hidden test names to the client.
- Trusting a client message that says the task is solved.
- Running code with `eval`, `new Function` or `node:vm`. None is a security boundary.
- Grading in the room loop, which freezes the match for everyone.
- Exact string comparison that fails on spaces, case or row order when these do not matter.
- Error messages that reveal hidden inputs, paths or stack traces.
- One static answer for everyone. Use seeded variants per attempt.

## Validation checklist

- [ ] The network payload contains no secret field (automated test).
- [ ] Submitting twice, late, from far away, or for another player's attempt has no effect.
- [ ] The reward is applied exactly once, also when the client retries.
- [ ] Tick time does not change while 20 submissions are graded.
- [ ] The sandbox test list in the reference passes before code tasks are enabled.
- [ ] The task can be completed with a keyboard only and read at 200% zoom.
