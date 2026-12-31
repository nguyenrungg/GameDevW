import { movementConfig as cfg } from "../config.ts";
import type { Ground, Vec3 } from "../types.ts";
import { findCeiling, findGround, isFree, pushOut } from "./collision.ts";

export const Button = { Jump: 1, Sprint: 2, Crouch: 4, Attack: 8, UseItem: 16, Interact: 32, Inspect: 64 } as const;

/** One tick of player intent. This is all a client may ever tell the server about movement. */
export interface MoveInput {
  seq: number;
  /** -1 (left) to 1 (right), relative to yaw. */
  moveX: number;
  /** -1 (back) to 1 (forward), relative to yaw. */
  moveZ: number;
  yaw: number;
  /** Positive looks down. Only aiming uses it. */
  pitch: number;
  /** Bit mask of `Button`. */
  buttons: number;
}

/** Plain data, so it can be copied, compared and sent. Position is at the feet. */
export interface MoveState {
  pos: Vec3;
  vel: Vec3;
  grounded: boolean;
  crouched: boolean;
  sprinting: boolean;
  /** 0-1. */
  stamina: number;
  exhausted: boolean;
  staminaWait: number;
  coyote: number;
  jumpBuffer: number;
  jumpHeld: boolean;
  /** Set by the server for a downed character: input is ignored, gravity is not. */
  immobile: boolean;
  /** Set by the server: factor on the speed. */
  pace: number;
  /** Set by the server: factor on how long a sprint lasts. */
  endurance: number;
}

export function createMoveState(spawn: Vec3): MoveState {
  return {
    pos: { ...spawn }, vel: { x: 0, y: 0, z: 0 },
    grounded: true, crouched: false, sprinting: false,
    stamina: 1, exhausted: false, staminaWait: 0,
    coyote: 0, jumpBuffer: 0, jumpHeld: false, immobile: false, pace: 1, endurance: 1,
  };
}

export const heightOf = (s: MoveState): number => (s.crouched ? cfg.crouchHeight : cfg.standHeight);

const finite = (n: number): number => (Number.isFinite(n) ? n : 0);

/** Advances one character by `dt`. Pure: the same arguments always give the same result. */
export function stepMovement(prev: MoveState, input: MoveInput, map: Ground, dt: number): MoveState {
  const boxes = map.boxes;
  const r = cfg.radius;
  const s: MoveState = { ...prev, pos: { ...prev.pos }, vel: { ...prev.vel } };

  // Intent. Out-of-range input is limited here so no caller can move faster by sending big numbers.
  let mx = s.immobile ? 0 : finite(input.moveX);
  let mz = s.immobile ? 0 : finite(input.moveZ);
  const buttons = s.immobile ? 0 : input.buttons;
  const len = Math.hypot(mx, mz);
  if (len > 1) { mx /= len; mz /= len; }
  const moving = len > 0.01;
  const yaw = finite(input.yaw);
  const jumpDown = (buttons & Button.Jump) !== 0;

  // Stance. Standing up needs headroom.
  if (buttons & Button.Crouch) s.crouched = true;
  else if (s.crouched && isFree(boxes, s.pos, r, cfg.standHeight)) s.crouched = false;

  // Sprint and stamina.
  s.sprinting = (buttons & Button.Sprint) !== 0 && moving && !s.crouched && !s.exhausted && s.stamina > 0;
  if (s.sprinting) {
    s.stamina = Math.max(0, s.stamina - dt / (cfg.sprintDuration * s.endurance));
    s.staminaWait = cfg.staminaDelay;
    if (s.stamina === 0) s.exhausted = true;
  } else if (s.staminaWait > 0) {
    s.staminaWait = Math.max(0, s.staminaWait - dt);
  } else {
    s.stamina = Math.min(1, s.stamina + dt / cfg.staminaRecovery);
  }
  if (s.exhausted && s.stamina >= cfg.exhaustedUntil) s.exhausted = false;

  // Horizontal velocity moves toward the wanted velocity.
  const speed = (s.crouched ? cfg.crouchSpeed : s.sprinting ? cfg.sprintSpeed : cfg.walkSpeed) * s.pace;
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  const wantX = (sin * mz - cos * mx) * speed;
  const wantZ = (cos * mz + sin * mx) * speed;
  const dvx = wantX - s.vel.x, dvz = wantZ - s.vel.z;
  const dv = Math.hypot(dvx, dvz);
  const maxDv = (s.grounded ? cfg.groundAcceleration : cfg.airAcceleration) * dt;
  const k = dv > maxDv ? maxDv / dv : 1;
  s.vel.x += dvx * k;
  s.vel.z += dvz * k;

  // Jump. Coyote time and buffering make it forgiving.
  s.jumpBuffer = jumpDown && !s.jumpHeld ? cfg.jumpBuffer : Math.max(0, s.jumpBuffer - dt);
  s.jumpHeld = jumpDown;
  s.coyote = s.grounded ? cfg.coyoteTime : Math.max(0, s.coyote - dt);
  if (s.jumpBuffer > 0 && s.coyote > 0 && !s.crouched) {
    s.vel.y = cfg.jumpSpeed;
    s.grounded = false;
    s.jumpBuffer = 0;
    s.coyote = 0;
  }

  // Horizontal move. On the ground, low ledges do not block because the character steps onto them.
  const height = heightOf(s);
  const startX = s.pos.x, startZ = s.pos.z;
  const step = s.grounded ? cfg.stepHeight : 0;
  s.pos.x += s.vel.x * dt;
  s.pos.z += s.vel.z * dt;
  if (!pushOut(boxes, s.pos, r, s.pos.y + step, s.pos.y + height)) {
    s.pos.x = startX;
    s.pos.z = startZ;
  }

  if (s.grounded) {
    let ground = findGround(boxes, s.pos.x, s.pos.z, r, s.pos.y - step, s.pos.y + step);
    if (ground !== null && ground > s.pos.y && !isFree(boxes, { x: s.pos.x, y: ground, z: s.pos.z }, r, height)) {
      // No headroom on the ledge.
      s.pos.x = startX;
      s.pos.z = startZ;
      ground = findGround(boxes, startX, startZ, r, s.pos.y - step, s.pos.y);
    }
    if (ground !== null) s.pos.y = ground;
    else s.grounded = false;
    s.vel.y = 0;
  } else {
    const fromY = s.pos.y;
    s.vel.y = Math.max(-cfg.maxFallSpeed, s.vel.y - cfg.gravity * dt);
    const toY = fromY + s.vel.y * dt;
    if (s.vel.y > 0) {
      const ceiling = findCeiling(boxes, s.pos.x, s.pos.z, r, fromY + height, toY + height);
      s.pos.y = ceiling === null ? toY : ceiling - height;
      if (ceiling !== null) s.vel.y = 0;
    } else {
      const ground = findGround(boxes, s.pos.x, s.pos.z, r, toY, fromY);
      s.pos.y = ground ?? toY;
      if (ground !== null) { s.grounded = true; s.vel.y = 0; }
    }
  }

  // Report the speed that really happened, so running into a wall stops the character.
  s.vel.x = (s.pos.x - startX) / dt;
  s.vel.z = (s.pos.z - startZ) / dt;

  if (s.pos.y < map.killY) return createMoveState(map.spawns[0]!);
  return s;
}
