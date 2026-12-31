import type { TargetCamera } from "@babylonjs/core/Cameras/targetCamera";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { sweepSphere, type Ground, type Vec3 } from "@its/shared";

/** How far a name can be read. */
const RANGE = 20, RANGE_IN_HALL = 40;

/**
 * Names above other players. Hidden behind walls, so they give nobody's position away. They look the same whatever
 * condition the player is in: colour, opacity and signs must not tell who is hurt, down or dead.
 */
export class Nameplates {
  private readonly labels = new Map<number, HTMLDivElement>();
  private readonly world = new Vector3();
  private readonly screen = new Vector3();
  private readonly identity = Matrix.Identity();
  private readonly layer = document.createElement("div");
  private readonly canvas: HTMLCanvasElement;
  private readonly scene: Scene;
  private readonly camera: TargetCamera;
  private place: Ground;
  private range = RANGE;

  constructor(canvas: HTMLCanvasElement, scene: Scene, camera: TargetCamera, place: Ground) {
    this.canvas = canvas;
    this.scene = scene;
    this.camera = camera;
    this.place = place;
    this.layer.className = "nameplates";
    canvas.after(this.layer);
  }

  moveTo(place: Ground, hall: boolean): void {
    this.place = place;
    this.range = hall ? RANGE_IN_HALL : RANGE;
  }

  /** `ally` marks a fellow spy, on the screens of spies and ghosts. `host` is only used in the hall. */
  set(slot: number, name: string, ally = false, host = false): void {
    let el = this.labels.get(slot);
    if (!el) {
      el = document.createElement("div");
      el.hidden = true;
      this.layer.append(el);
      this.labels.set(slot, el);
    }
    el.dataset["ally"] = String(ally);
    el.dataset["host"] = String(host);
    if (el.textContent !== name) el.textContent = name;
  }

  remove(slot: number): void {
    this.labels.get(slot)?.remove();
    this.labels.delete(slot);
  }

  /** Call after the camera has moved. */
  update(slot: number, off: boolean, feet: Vec3, crouched: boolean, downed: boolean): void {
    const el = this.labels.get(slot);
    if (!el) return;
    this.world.set(feet.x, feet.y + (downed ? 0.95 : crouched ? 1.85 : 2.05), feet.z);
    const eye = this.camera.position;
    // `off`: the picture is not that of the player.
    let visible = off ? false : Vector3.DistanceSquared(eye, this.world) < this.range * this.range;
    if (visible) {
      const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
      Vector3.ProjectToRef(this.world, this.identity, this.scene.getTransformMatrix(), this.camera.viewport.toGlobal(w, h), this.screen);
      visible = this.screen.z > 0 && this.screen.z < 1 && sweepSphere(this.place.boxes, eye, this.world, 0) === 1;
    }
    if (el.hidden === visible) el.hidden = !visible;
    if (visible) el.style.transform = `translate(${this.screen.x.toFixed(1)}px, ${this.screen.y.toFixed(1)}px) translate(-50%, -100%)`;
  }

  dispose(): void { this.layer.remove(); }
}
