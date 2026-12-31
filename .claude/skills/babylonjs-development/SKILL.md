---
name: babylonjs-development
description: How this project writes Babylon.js client code in TypeScript inside a React app. Use when building or changing the game client - engine and scene setup, React canvas integration, game loop, third-person character controller, follow camera and camera collision, input, animation states, VFX and SFX hooks, coordinate system, or scene disposal. Start here, then open the specific babylonjs-* skill for API detail.
---

# Babylon.js development

## Purpose

Set the project's conventions for the client and route to the right API skill. When this file and a
`babylonjs-*` skill disagree, this file wins.

## When to use

Any change under `packages/client` that touches the scene. Then open the matching skill:

| Task | Skill |
|---|---|
| Imports, engine, first scene, "nothing renders" | `babylonjs-getting-started` |
| GLB loading, containers, decoders | `babylonjs-asset-loading` |
| Havok bodies, character controller, raycasts | `babylonjs-physics` |
| Clips, blending, masks | `babylonjs-animation` |
| Lights, PBR, shadows | `babylonjs-materials-lighting` |
| Particles / bloom, outline, SSAO | `babylonjs-particles` / `babylonjs-postprocess` |
| Sound | `babylonjs-audio` |
| Navmesh | `babylonjs-navigation` |
| Nameplates and in-world panels | `babylonjs-gui` |
| Input devices, remapping, touch | `webgame-input-controls` |
| Frame time, leaks | `game-performance`, `babylonjs-performance` |

## Technical rules

- Import from deep `@babylonjs/core/...` paths, including required side-effect modules. Pin all
  `@babylonjs/*` packages to one exact version.
- Renderer: WebGL2 `Engine`. WebGPU must stay optional.
- **Handedness:** set `scene.useRightHandedSystem = true` immediately after creating the scene, before
  loading anything. glTF, Blender exports and the server's collider data then share one coordinate
  system and the loader adds no mirroring root. Never mix both conventions.
- **React boundary:** React renders one `<canvas>` and the HUD. A plain `GameClient` class owns engine,
  scene and systems. React calls methods on it; it notifies React through a small store.
- **Loop:** prediction runs at the shared fixed step from an accumulator; rendering interpolates.
  Clamp frame time to 100 ms.
- **No allocation per frame.** Reuse vectors and use the `...ToRef` / `...InPlace` methods.
- Do not use `any` to silence a missing method. It usually means a side-effect import is missing.

### React integration

```tsx
export function GameCanvas({ session }: { session: Session }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const abort = new AbortController();
    const client = new GameClient(ref.current!, session, abort.signal);
    client.start().catch((e) => { if (!abort.signal.aborted) reportError(e); });
    return () => { abort.abort(); client.dispose(); };
  }, [session]);
  return <canvas ref={ref} style={{ width: "100%", height: "100%", touchAction: "none" }} />;
}
```

React StrictMode mounts twice in development. After every `await` in `start()`, check the signal and
dispose what was just created if it is aborted.

### Third-person controller

- The capsule is the character; the visible mesh is a child that is smoothed and rotated.
- Movement is the pure `shared` function the server also runs, fed `{moveX, moveZ, yaw, buttons, seq}`.
  Do not let Havok's character controller decide networked movement unless the server runs the same one.
- Movement direction is relative to camera yaw. Normalise diagonals and clamp input length to 1.
- Turn the mesh toward the movement direction with a frame-rate independent lerp:
  `t = 1 - Math.exp(-k * dt)`.
- Coyote time and jump buffering start at 100 ms, inside the shared step.

### Camera

- Orbit a pivot at shoulder height. Clamp pitch to roughly -35 to 70 degrees.
- Each frame cast from pivot to desired position against camera-blocking colliders only. Move in
  immediately on a hit; ease back out slowly.
- Lock-on blends the look target between player and boss and keeps both on screen.
- Update the camera after interpolation, otherwise the character jitters.
- Screen shake is an additive offset, capped, and off when reduced motion is requested.

### Animation, VFX, SFX

- Presentation reads replicated state and events. It never changes gameplay.
- Locomotion blends by speed; actions are one-shots on an upper-body mask when moving.
- Effects come from pools keyed by event type. Dispose the pool with the level.
- Unlock audio from the "Play" click. Route sounds through music, SFX and voice buses.

## Workflow

1. Confirm the feature is presentation or prediction. If not, it belongs on the server.
2. Open the matching API skill and copy its import list.
3. Implement as a system: `constructor(deps)`, `update(dt)`, `dispose()`.
4. Expose a development-only hook on `window.__game` for tests.
5. Check it in a real browser: console clean, resize, tab hidden and back, mount and unmount.
6. Measure against `game-performance` budgets.

## Common mistakes

- Creating the engine during React render, or recreating it when props change.
- `setState` in the render loop.
- Setting `mesh.rotation` on a glTF node that already has `rotationQuaternion`; it is ignored.
- Setting handedness after loading assets, which mirrors them.
- Moving a mesh and expecting its physics body to follow (see `disablePreStep`).
- Expecting `scene.dispose()` to close the audio engine. It does not.
- Forgetting `engine.resize()` when the layout changes without a window resize.

## Validation checklist

- [ ] No import from the `@babylonjs/core` root, Babylon Lite or Three.js.
- [ ] Mount, unmount, mount again leaves one engine and one render loop.
- [ ] Movement speed is identical at 30, 60 and 144 fps.
- [ ] The camera never shows the inside of a wall or the character.
- [ ] No React render is caused by a frame tick.
- [ ] Browser console has no errors or warnings.
