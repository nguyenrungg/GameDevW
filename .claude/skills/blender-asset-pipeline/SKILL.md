---
name: blender-asset-pipeline
description: Our pipeline from Blender to optimized GLB in Babylon.js - scene setup, naming, collision and spawn markers, rigs and animation clips, texture sizes, KTX2 and meshopt compression, LODs, validation and loading. Use when creating, exporting, optimizing or reviewing any 3D model, character, level or animation, or when an asset is too large, mirrored, wrongly scaled, missing textures or animations in the game.
---

# Blender asset pipeline

## Purpose

Produce assets that load fast, look the same in Blender and in the game, and work without manual fixes.

## When to use

Every model, level, character or animation that enters the repository. Blender operations are described in
`blender-export`, `blender-animation` and `blender-uv-texturing`; loading in `babylonjs-asset-loading`.
This file's rules win.

## Technical rules

**Files.** Source: `assets/src/<category>/<name>.blend`. Raw export: `assets/export/` (not committed).
Game file: `packages/client/public/assets/<category>/<name>.glb`. Lowercase kebab-case. Keep binaries in Git
LFS. Record source and license of third-party assets in `assets/CREDITS.md`.

**Scene.** Metric, 1 unit = 1 m. Apply rotation and scale. Characters stand on the origin and face -Y in
Blender (front view), which becomes +Z in glTF.

**Object names**

| Prefix | Meaning |
|---|---|
| `GEO_` | Visible mesh |
| `COL_` | Invisible collider: box or convex hull; simple mesh for static floors only |
| `NAV_` | Walkable surface for the navmesh |
| `SPAWN_` / `ZONE_` | Empty for spawn or trigger; settings as custom properties |
| `SOCKET_` | Attachment point, for example a weapon hand |

Suffix LODs with `_LOD0`, `_LOD1`. Custom properties export as glTF `extras` when *Include > Custom
Properties* is on.

**Budgets** (starting targets)

| Asset | Triangles | Textures | Materials | GLB |
|---|---|---|---|---|
| Boss | 40k | 2048 | 3 | 6 MB |
| Player character | 15k | 1024-2048 | 2 | 3 MB |
| Minion | 8k | 1024 | 1 | 1.5 MB |
| Prop | 0.2-3k | 512-1024, shared atlas | 1 | 0.3 MB |
| Level | 300k visible | shared trim sheets | 15 | 15 MB |

**Materials.** Principled BSDF with image textures only. Bake procedural nodes. Base colour and emissive are
sRGB; normal, roughness, metallic and occlusion are Non-Color. Pack occlusion, roughness and metallic in one
texture (R, G, B). Sizes are powers of two.

**Rigs.** One armature per character. At most 4 influences per vertex. Export deform bones only. All humanoids
share one skeleton with identical bone names, so clips can be reused.

**Animation clips.** One Action per clip, named `idle`, `run`, `attack_heavy`, `phase2_enter`, and so on.
30 fps. Loops have matching first and last poses. No root motion: the server moves characters. Timing follows
the ability data, not the reverse.

## Workflow

1. Check reference, budget and names. Save an incremental copy before destructive steps.
2. Model, unwrap, texture, rig, animate.
3. Pre-export check: transforms applied, normals outward, no unused materials, names correct.
4. Export GLB: +Y up, apply modifiers (but not on meshes with shape keys), selected collection only,
   custom properties on, animations as Actions, **no** Draco in the exporter.
5. Optimize with glTF Transform (a development dependency; ask before installing):

   ```bash
   npx gltf-transform inspect raw.glb
   npx gltf-transform resize raw.glb a.glb --width 1024 --height 1024
   npx gltf-transform uastc a.glb b.glb --slots "normalTexture"
   npx gltf-transform etc1s b.glb c.glb --slots "!normalTexture"
   npx gltf-transform meshopt c.glb final.glb
   ```

   KTX2 commands need the KTX-Software tools installed. Confirm flags with `--help`; they vary by version.
   Do not run the all-in-one `optimize` on levels or characters: joining, flattening and pruning can remove
   `COL_`, `SPAWN_` and `SOCKET_` nodes.
6. Validate with the Khronos glTF Validator: zero errors.
7. Build step: export `COL_`, `SPAWN_`, `ZONE_` and navmesh data to JSON for the server.
8. Load in the game's asset test scene and compare scale, facing, materials and every clip.
9. Self-host the meshopt and KTX2 decoders; see `babylonjs-asset-loading`.

## Common mistakes

- Negative or unapplied scale, which flips normals and breaks physics.
- Using the visual mesh as its own collider.
- 4K PNG textures: a small download can still take over 80 MB of GPU memory each. KTX2 stays compressed.
- Compressing normal maps with ETC1S, which creates blocky lighting.
- Actions missing from the export because they are not linked to the armature or not on an NLA track.
- Compressing twice (Draco and meshopt).
- Editing the exported GLB by hand, so the next export loses the change.

## Validation checklist

- [ ] Names, scale (compare with a 1.8 m reference) and facing are correct in the game.
- [ ] Triangles, texture size and file size are within budget, or the exception is written down.
- [ ] glTF Validator reports zero errors.
- [ ] Every clip plays, loops cleanly and has the expected name.
- [ ] All `COL_`, `SPAWN_`, `ZONE_` and `SOCKET_` nodes survive optimization.
- [ ] No decoder or texture is requested from a third-party domain.
- [ ] License and author are recorded for third-party assets.
