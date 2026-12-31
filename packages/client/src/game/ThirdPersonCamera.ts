import { Camera } from "@babylonjs/core/Cameras/camera";
import { TargetCamera } from "@babylonjs/core/Cameras/targetCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { cameraRig, cameraTarget, matchConfig, sweepSphere, viewDirection, type Box, type Ground, type Vec3 } from "@its/shared";

/** Over-the-shoulder camera that never goes through map boxes. */
export class ThirdPersonCamera {
  readonly camera: TargetCamera;
  /** Current distance from the pivot, 0 to full. */
  distance = cameraRig.distance as number;

  private fraction = 1;
  private pivotHeight: number = cameraRig.standPivot;
  private readonly pivot: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly wanted: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly dir: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly target = new Vector3();

  /** `extra` blocks only the camera: ceilings and door heads that players cannot reach. */
  constructor(scene: Scene, private place: Ground, private extra: readonly Box[] = []) {
    this.camera = new TargetCamera("tps", new Vector3(0, 3, -5), scene);
    this.camera.fov = 1;
    this.camera.minZ = 0.1;
    this.camera.maxZ = 120;
  }

  /** Goes to another place, at full distance. */
  moveTo(place: Ground, extra: readonly Box[]): void {
    this.place = place;
    this.extra = extra;
    this.fraction = 1;
    this.shaking = 0;
  }

  private shaking = 0;
  private clock = 0;

  /** Trembles for a moment. `strength` in metres. */
  shake(strength: number): void { this.shaking = Math.min(0.12, Math.max(this.shaking, strength)); }

  /** A picture for the story: the same camera placed freely. */
  film(from: Vec3, at: Vec3, dt: number): void {
    this.camera.fovMode = Camera.FOVMODE_VERTICAL_FIXED;
    this.camera.fov = 0.8;
    this.camera.position.set(from.x, from.y, from.z);
    this.tremble(dt);
    this.target.set(at.x, at.y, at.z);
    this.camera.setTarget(this.target);
  }

  private tremble(dt: number): void {
    if (this.shaking < 0.001) return;
    this.clock += dt;
    this.camera.position.addInPlaceFromFloats(Math.sin(this.clock * 61) * this.shaking, Math.sin(this.clock * 73 + 1) * this.shaking * 0.7, Math.sin(this.clock * 67 + 2) * this.shaking);
    this.shaking *= Math.exp(-3.2 * dt);
  }

  /** Looks through a security camera instead. The same camera moves there, so nothing is drawn twice. */
  watch(from: Vec3, at: Vec3): void {
    this.camera.fovMode = Camera.FOVMODE_HORIZONTAL_FIXED; // what the server sends fits this angle on every screen
    this.camera.fov = matchConfig.cctv.fov;
    this.camera.position.set(from.x, from.y, from.z);
    this.target.set(at.x, at.y, at.z);
    this.camera.setTarget(this.target);
  }

  update(feet: Vec3, crouched: boolean, yaw: number, pitch: number, dt: number): void {
    this.camera.fovMode = Camera.FOVMODE_VERTICAL_FIXED;
    this.camera.fov = 1;
    this.pivotHeight += ((crouched ? cameraRig.crouchPivot : cameraRig.standPivot) - this.pivotHeight) * (1 - Math.exp(-14 * dt));
    const { pivot, wanted } = this;
    const { x: fx, y: fy, z: fz } = viewDirection(yaw, pitch, this.dir);
    pivot.x = feet.x;
    pivot.y = feet.y + this.pivotHeight;
    pivot.z = feet.z;
    cameraTarget(pivot, yaw, this.dir, wanted);

    // In at once when blocked, back out slowly.
    const free = Math.min(sweepSphere(this.place.boxes, pivot, wanted, cameraRig.probe), sweepSphere(this.extra, pivot, wanted, cameraRig.probe));
    this.fraction = free < this.fraction ? free : Math.min(free, this.fraction + 2.5 * dt);
    const f = this.fraction;
    this.distance = cameraRig.distance * f;
    const p = this.camera.position;
    p.set(pivot.x + (wanted.x - pivot.x) * f, pivot.y + (wanted.y - pivot.y) * f, pivot.z + (wanted.z - pivot.z) * f);
    this.target.set(p.x + fx, p.y + fy, p.z + fz);
    this.tremble(dt);
    this.camera.setTarget(this.target);
  }
}
