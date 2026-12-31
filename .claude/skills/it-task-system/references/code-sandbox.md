# Running player code safely

Treat every submission as hostile. If this design cannot be met yet, ship tasks that do not execute code.

## What is not a sandbox

- `eval`, `new Function`, `node:vm`: escape to the host process is easy; Node's documentation says `vm`
  is not a security mechanism.
- `vm2`: a history of critical escapes. Do not use it.
- `worker_threads` alone: same process and same privileges.
- Blocklists of words such as `require` or `process`.
- Node's permission model: useful as an extra layer, not designed to contain malicious code.

## Option A: run in the player's own browser

Run JavaScript in a Web Worker inside an `<iframe sandbox="allow-scripts">` on a separate origin, for
instant feedback. It is safe for our server, but the result is **not trusted**: use it for practice only.
Terminate the worker on timeout.

## Option B: server-side runner (needed when results count)

```
game server --queue--> runner service --> one disposable container per submission
```

The runner is a separate service, preferably on a separate host, with no database credentials, no game
secrets and no route to the internal network.

Each container needs all of these:

| Control | Setting |
|---|---|
| Network | none |
| User | non-root, `no-new-privileges`, all capabilities dropped |
| File system | read-only root, small `tmpfs` for work |
| Memory / swap | 128 MB, no extra swap |
| CPU / processes | 0.5 CPU, about 32 pids |
| Wall time | 2-5 s, killed from **outside** |
| Output | truncated at 64 KB while reading |
| Syscalls | default seccomp profile or stricter |
| Reuse | never between submissions |

Ordinary containers share the host kernel. For public players add stronger isolation such as gVisor or a
microVM. Never mount the Docker socket into anything that handles submissions. Pin images by digest and
patch them.

Pass source and tests as files or stdin. Never build a shell command from player text.

## Grading protocol

- Hidden tests run in a process separate from the player's code: send inputs, compare outputs. Otherwise
  the submission can read the tests or print a fake "passed".
- Tag the harness result with a per-run secret that player code cannot read, or judge outside the
  container.
- Return only: passed, count of tests passed, a short safe error type, and the player's own output from
  visible examples.

## SQL tasks

Use a separate PostgreSQL instance, never the game database, even with a restricted role. For each attempt:
a fresh database or schema from a template, a role with rights only on it, `statement_timeout`, a single
statement, a row limit when reading, and drop afterwards. Compare results as sets unless order is part of
the task.

## Tests that must pass before release

- [ ] Infinite loop and endless output are stopped.
- [ ] Memory bomb and fork bomb are contained and the host stays responsive.
- [ ] Network and DNS access fail.
- [ ] Reading environment variables, `/proc`, hidden tests or another run's files gives nothing useful.
- [ ] Printing the harness's success format does not pass the task.
- [ ] 50 parallel submissions queue fairly; one player cannot block others.
- [ ] If the runner is down, players see "grading unavailable" and nothing passes by default.
