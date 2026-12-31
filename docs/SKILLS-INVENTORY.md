# Skills inventory

Date: 2026-12-29. Location of every skill: `.claude/skills/<skill name>/` (project level). Global Claude Code
settings were not changed. Category index: `.claude/skills/README.md`.

| | Count |
|---|---|
| Installed from GitHub | 27 |
| Custom, as requested | 8 |
| Custom, adapted from a priority repository | 2 |
| **Total** | **37** |

## Installed skills

"Discovered" means a fresh Claude Code 2.1.358 process listed the skill. "Patched" means `SKILL.md` was
changed; each patched file carries a "Project note" saying so. Every folder has a `LICENSE.txt`.

### Babylon.js: https://github.com/RaananW/Web3DSkills (Apache-2.0, commit `bfc9dd5d`)

Targets Babylon.js 9.38+. Discovered. All patched: advice to prefer Babylon Lite removed, project engine rule added.

| Skill | Capabilities |
|---|---|
| babylonjs-getting-started | Engine, imports, side effects, scene, Inspector, teardown |
| babylonjs-asset-loading | GLB, asset containers, Draco/meshopt/KTX2 decoders, environments |
| babylonjs-physics | Havok bodies, triggers, raycasts, character controller |
| babylonjs-animation | Animation groups, blending, masks, morph targets |
| babylonjs-navigation | Recast navmesh, paths, crowds, obstacles |
| babylonjs-materials-lighting | PBR, lights, image-based lighting, shadows |
| babylonjs-particles | CPU, GPU and node particles |
| babylonjs-postprocess | Bloom, glow, outlines, SSAO, tone mapping |
| babylonjs-audio | Audio V2, buses, spatial sound |
| babylonjs-gui | In-world UI, labels on meshes |
| babylonjs-performance | Profiling, instancing, freezing, LOD, bundle size |

### Blender: https://github.com/RobLe3/cc-blender-skill (MIT, commit `a2634b58`)

Uses the Blender MCP server. Discovered. All patched: `allowed-tools` (pre-approved `Bash` and Blender code
execution) removed, tool names adjusted, `/tmp` paths replaced.

| Skill | Capabilities | Further changes |
|---|---|---|
| blender-export | GLB, FBX, OBJ, USD, STL export, decimation | Unreal and Multires recipes and two Python scripts removed |
| blender-animation | Keyframes, NLA, shape keys, drivers | - |
| blender-uv-texturing | UVs, atlases, baking | - |

### Frontend, backend, security, testing

All discovered.

| Skill | Repository | License | Commit | Capabilities | Changes |
|---|---|---|---|---|---|
| vercel-react-best-practices | https://github.com/vercel-labs/agent-skills | MIT (README and frontmatter; no LICENSE file) | `18e8440f` | React performance rules | Note: not Next.js. Duplicate `REFERENCE.md` left out |
| typescript-advanced-types | https://github.com/wshobson/agents | MIT | `6bd88275` | Generics, conditional and mapped types | None |
| responsive-design | same | MIT | `6bd88275` | Container queries, fluid layout | None |
| nodejs-backend-patterns | same | MIT | `6bd88275` | Express/Fastify, layers, errors | Note: no MongoDB, no open CORS |
| auth-implementation-patterns | same | MIT | `6bd88275` | Sessions, JWT, OAuth2, RBAC | Note correcting weak samples |
| javascript-testing-patterns | same | MIT | `6bd88275` | Vitest, integration, React tests | Note: Vitest only |
| e2e-testing-patterns | same | MIT | `6bd88275` | Playwright end-to-end tests | Note: Playwright only |
| supabase-postgres-best-practices | https://github.com/supabase/agent-skills | MIT | `c9be0e93` | Queries, indexes, locks, pooling | Note: plain PostgreSQL |
| owasp-security | https://github.com/agamm/claude-code-owasp | MIT | `1ae29cb2` | OWASP Top 10:2025, ASVS 5 | None |
| systematic-debugging | https://github.com/obra/superpowers | MIT | `522986da` | Root-cause debugging | Links to skills not installed removed |
| gamespeak | https://github.com/shipshitgames/skills | MIT | `b378df9a` | Turns vague wishes into a game brief | None |
| front-review | https://github.com/Effeilo/claude-code-frontend-skills | MIT | `3c9d5a05` | Review of TS, React, CSS, HTML | Vue, Svelte, Astro files and examples left out |
| front-a11y | same | MIT | `3c9d5a05` | WCAG 2.1 AA audit | Same; pre-approved `Edit`/`Write` removed |

Files dropped from all copies: upstream `README.md`, `metadata.json` and `evals/`.

## Custom skills

| Skill | Covers | Origin |
|---|---|---|
| game-architecture | Repo layout, authority, fixed step, combat, levels | New |
| babylonjs-development | React integration, third-person controller, camera, routing to API skills | New |
| multiplayer-socketio | Protocol, rooms, prediction, lag compensation, reconnection | New |
| boss-ai-design | Phases, state machines, behavior trees, targeting, pathfinding | New |
| it-task-system | Task types, grading, rewards, code sandbox | New |
| game-performance | Budgets, profiling, leaks, browser compatibility | New |
| game-security-review | Sockets, anti-cheat, database, secrets | New |
| blender-asset-pipeline | Naming, budgets, clips, compression, validation | New |
| webgame-input-controls | Keyboard, mouse, gamepad, touch, remapping | Adapted from https://github.com/bufatechno/bufatechno-webgamedev (MIT, `9f532a82`): Three.js calls replaced, gamepad bug fixed |
| playwright-game-testing | Canvas and multi-client tests | Rewritten from https://github.com/shipshitgames/skills (MIT, `b378df9a`) for Babylon.js |

## Rejected

| Source | Reason |
|---|---|
| walangstudio/gd-skills, all 28 skills (MIT, `7e52f751`) | Shared systems (combat, camera, AI, controllers...) contain Godot, Unity and Defold code only; `javascript-patterns` is Phaser and Three.js; the rest are other engines or genre templates. Its installer also adds hooks, agents and commands |
| bufatechno-webgamedev as a whole | Defaults to Three.js, uses raw WebSocket, generates whole games. Only the input reference was reused |
| shipshitgames: partykit-multiplayer, shipshit-engine, fps-arena, isometric-3d, tower-defense-3d, sprite and genre skills, game-asset-pipeline, vibe-game-workflow | Tied to Three.js, PartyKit or the studio's own engine |
| jojojobring/claude-skills, all 18 (`ff697899`) | No repository license. Many are copies of licensed projects; `systematic-debugging` and `owasp-security` were taken from those originals instead. `using-superpowers` forces skill calls before every reply |
| webapp-testing (Anthropic original) | Needs Python; overlaps with the TypeScript Playwright skills |
| Effeilo: front-refactor, front-comments | Overlap with normal editing; `full` mode comments every block |
| Web3DSkills: `web-3d-*`, `lite-*`, `babylon-core-rules`, `choose-babylon-engine` | Teach Babylon Lite, a different engine, as the default |
| Web3DSkills: `babylonjs-xr`, `babylonjs-shaders-and-compute`, `babylonjs-features-not-in-lite` | Not needed now; can be added later |
| cc-blender-skill, other 27 skills | Rendering, logo and reconstruction work, outside the game pipeline |
| wshobson: postgresql-table-design | Overlaps with the Supabase PostgreSQL skill |

## Not available

No suitable, reputable skill was found for Socket.IO, boss AI, third-person control in Babylon.js, combat,
level design, anti-cheat or code sandboxing. The custom skills cover these.

## Validation

| Check | Result |
|---|---|
| Frontmatter, names, description length, internal links, required sections | 37 of 37 pass |
| Duplicate names | None inside the project |
| Existing files overwritten | None; the folder was empty and the installer refuses to overwrite |
| Discovery by a fresh Claude Code process | 37 of 37 listed |
| Skill run through the Skill tool | `game-security-review` loaded and ran; the other 36 were listed but not run one by one |
| Hidden characters, injected instructions, symlinks in the 27 sources | None found |

Review depth: the instruction text of the installed `SKILL.md` files was read, except parts of
`babylonjs-materials-lighting`, `babylonjs-postprocess` and `blender-uv-texturing`. Their code samples and most
`references/` and `rules/` files were scanned automatically, not read line by line. No sample code was run.
Rejected gd-skills were judged by headings and engine keywords. Numbers in the custom skills are starting points.

## Security notes

- Two executable-type helpers are included and were never run: `systematic-debugging/find-polluter.sh` (runs
  `npm test` per file) and TypeScript samples.
- Blender MCP runs Python on this computer. Keep its permission prompt on.
- `gamespeak` may fetch screenshots from Steam and the App Store when used.
- Babylon.js loads decoders from its CDN unless they are self-hosted.
- Skills are copies pinned to the commits above. Review the diff before updating.
- The game review skill is named `game-security-review` so it does not clash with the built-in `/security-review`.

## Dependencies

None installed. The skills mention packages to add when the game is built: `@babylonjs/*`, `recast-detour`,
`socket.io`, `pg`, `vitest`, `@playwright/test`, `@gltf-transform/cli`, KTX-Software.
