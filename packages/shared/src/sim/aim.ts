import { TICK_DT, movementConfig } from "../config.ts";
import type { Box, Vec3 } from "../types.ts";
import { sweepSphere } from "./collision.ts";

/** Over-the-shoulder view. Shared, because the server must know what the crosshair points at. */
export const cameraRig = { distance: 4.2, shoulder: 0.55, probe: 0.2, standPivot: 1.6, crouchPivot: 1.05 } as const;

/** Unit view direction. Positive pitch looks down. */
export function viewDirection(yaw: number, pitch: number, out: Vec3): Vec3 {
  const cp = Math.cos(pitch);
  out.x = Math.sin(yaw) * cp;
  out.y = -Math.sin(pitch);
  out.z = Math.cos(yaw) * cp;
  return out;
}

/** Where the camera wants to be when nothing blocks it. */
export function cameraTarget(pivot: Vec3, yaw: number, dir: Vec3, out: Vec3): Vec3 {
  out.x = pivot.x - dir.x * cameraRig.distance - Math.cos(yaw) * cameraRig.shoulder;
  out.y = pivot.y - dir.y * cameraRig.distance;
  out.z = pivot.z - dir.z * cameraRig.distance + Math.sin(yaw) * cameraRig.shoulder;
  return out;
}

/** The camera position after walls have pushed it in. */
export function cameraPosition(boxes: readonly Box[], pivot: Vec3, yaw: number, dir: Vec3): Vec3 {
  const want = cameraTarget(pivot, yaw, dir, { x: 0, y: 0, z: 0 });
  const f = sweepSphere(boxes, pivot, want, cameraRig.probe);
  return { x: pivot.x + (want.x - pivot.x) * f, y: pivot.y + (want.y - pivot.y) * f, z: pivot.z + (want.z - pivot.z) * f };
}

/** Whether a point is within the picture of a security camera, seen from above, with a little more at both sides. */
export function inPicture(cam: { pos: Vec3; target: Vec3 }, fov: number, p: Vec3): boolean {
  const ax = cam.target.x - cam.pos.x, az = cam.target.z - cam.pos.z, bx = p.x - cam.pos.x, bz = p.z - cam.pos.z;
  if (Math.hypot(bx, bz) < 1.5) return true;
  return Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)) <= fov / 2 + 0.12;
}

/** Distance along a unit ray to an upright cylinder, or null. */
export function rayCylinder(from: Vec3, dir: Vec3, feet: Vec3, radius: number, height: number): number | null {
  const ox = from.x - feet.x, oz = from.z - feet.z;
  const a = dir.x * dir.x + dir.z * dir.z;
  const b = ox * dir.x + oz * dir.z;
  const c = ox * ox + oz * oz - radius * radius;
  let near = 0, far = Infinity;
  if (a < 1e-9) {
    if (c > 0) return null;
  } else {
    const d = b * b - a * c;
    if (d < 0) return null;
    const s = Math.sqrt(d);
    near = (-b - s) / a;
    far = (-b + s) / a;
  }
  if (Math.abs(dir.y) < 1e-9) {
    if (from.y < feet.y || from.y > feet.y + height) return null;
  } else {
    const t0 = (feet.y - from.y) / dir.y, t1 = (feet.y + height - from.y) / dir.y;
    near = Math.max(near, Math.min(t0, t1));
    far = Math.min(far, Math.max(t0, t1));
  }
  return near <= far && far >= 0 ? Math.max(0, near) : null;
}

export interface Projectile { pos: Vec3; vel: Vec3 }

/** One tick of a thrown item: it falls, drops along walls and stays where it lands. Changes `p`. */
export function stepProjectile(p: Projectile, boxes: readonly Box[]): void {
  p.vel.y -= movementConfig.gravity * TICK_DT;
  const to = { x: p.pos.x + p.vel.x * TICK_DT, y: p.pos.y + p.vel.y * TICK_DT, z: p.pos.z + p.vel.z * TICK_DT };
  const f = sweepSphere(boxes, p.pos, to, 0.1);
  if (f === 1) { p.pos = to; return; }
  const k = Math.max(0, f - 0.02);
  const hit = { x: p.pos.x + (to.x - p.pos.x) * k, y: p.pos.y + (to.y - p.pos.y) * k, z: p.pos.z + (to.z - p.pos.z) * k };
  const wall = sweepSphere(boxes, hit, { x: hit.x + p.vel.x * TICK_DT, y: hit.y, z: hit.z + p.vel.z * TICK_DT }, 0.1) < 1;
  p.pos = hit;
  if (wall) { p.vel.x *= -0.2; p.vel.z *= -0.2; }
  else { p.vel.x *= 0.5; p.vel.z *= 0.5; p.vel.y = 0; }
}
