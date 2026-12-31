---
name: webgame-input-controls
description: Player input for the browser game - keyboard and mouse, pointer lock, gamepad deadzones, touch joystick, key remapping, gestures and input accessibility, feeding the networked input stream. Use when adding or fixing controls, camera look input, controller or mobile support, rebinding settings, stuck keys, or conflicts between game input and the React HUD.
license: MIT
---

# Input controls

Code samples for each device are in [references/input-controls.md](references/input-controls.md), adapted
from bufatechno-webgamedev. Read only the section you need.

## Project rules

- Devices write to one `InputManager`. It maps raw input to actions (`moveX`, `moveZ`, `yaw`, `attack`).
  Nothing else reads keys or touches.
- Sample actions once per **fixed simulation step**, attach a `seq`, predict with it and send it (see
  `multiplayer-socketio`). Latch "just pressed" until a step consumes it, so a tap between steps is kept.
- Use `event.code` for bindings, and show the user's own layout label in settings.
- Attach touch and wheel listeners to the **canvas**, not `window` as in the samples: `preventDefault()` on
  `window` breaks scrolling and taps in the React HUD.
- Ignore game keys while a text field, the task editor or a dialog has focus.
- On `blur`, `visibilitychange` and pointer lock loss, clear all held keys and send a neutral input.
- Online matches do not pause. Losing pointer lock opens the menu while the match goes on.
- Request pointer lock only from a click. The promise can reject, for example right after Escape.
- Do not disable browser zoom with `user-scalable=no`. Use `touch-action: none` on the canvas only.
- Use native buttons and focus handling in menus instead of the sample that intercepts Tab.
- Do not also call `camera.attachControl()` when this manager drives the camera.

## Default keys (GDD section 9)

WASD move, mouse look and aim, Shift sprint, Space jump, E interact (hold to revive), left click attack, Tab task
panel. There is no dodge key. The crouch and secondary-item keys are not decided in the GDD; suggest C and Q.
Never use Ctrl for crouch: Ctrl+W closes the browser tab and pages cannot prevent it. Call `preventDefault()` on
Tab only while the game has focus, so the HUD and dialogs stay keyboard accessible.

## Checklist

- [ ] Alt-tab while holding W does not leave the character running.
- [ ] Typing in chat or in a task never moves the character.
- [ ] All actions can be rebound, and conflicts are shown.
- [ ] Keyboard and mouse, gamepad and touch each complete a full match.
- [ ] A quick tap registers at 30 fps.
