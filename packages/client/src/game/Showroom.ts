import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import type { Light } from "@babylonjs/core/Lights/light";
import { Constants } from "@babylonjs/core/Engines/constants";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import "@babylonjs/core/Engines/Extensions/engine.dynamicTexture";
import { ModelBody } from "./CharacterRenderer.ts";
import { PEDESTAL } from "./menuRoom.ts";
import type { Spot } from "./MenuStage.ts";
import type { LookId } from "@its/shared";
import type { Look, Models } from "./Models.ts";

const TOP = PEDESTAL.y; // height of the deck
/** A three-quarter view, as on the reference. */
const FRONT = Math.PI + 0.55;
/** Turning by button, in radians per second. */
const SPIN = 2.4;

/** The character on its pedestal in the menu chamber. It can be turned all the way round and shows its movements. */
export class Showroom {
  private readonly root: TransformNode;
  private body: ModelBody;
  private readonly metal: Mesh[];
  private visible = false;
  /** Counts the wishes, so that only the last one is shown. */
  private wish = 0;
  private readonly lights: Light[] = [];
  private readonly glow: DynamicTexture;
  private yaw = FRONT;
  /** Turning speed that is left after the pointer let go. */
  private drift = 0;
  private dragged = 0;
  /** -1 or 1 while a turning button is held. */
  private spin = 0;
  private time = 0;
  private home = false;
  clip = "Idle";

  static async create(scene: Scene, models: Models, env: BaseTexture, look: LookId): Promise<Showroom> {
    const s = new Showroom(scene, models, env, await models.take(look).catch(() => models.standardLook));
    await s.body.ready();
    return s;
  }

  private constructor(private readonly scene: Scene, private readonly models: Models, private readonly env: BaseTexture, look: Look) {
    const root = this.root = new TransformNode("showroom", scene);

    // -- pedestal: a dark plate of three steps with lamps in its slope
    const metal = new PBRMaterial("pedestal", scene);
    metal.albedoColor = new Color3(0.022, 0.045, 0.12);
    metal.metallic = 0.55;
    metal.roughness = 0.38;
    metal.reflectionTexture = env;
    metal.environmentIntensity = 0.55;
    metal.directIntensity = 0.22; // the lamps are for the character
    const ring = (y: number, height: number, bottom: number, top: number) => {
      const m = CreateCylinder("pedestal", { height, diameterBottom: bottom, diameterTop: top, tessellation: 64 }, scene);
      m.position.y = y + height / 2;
      return m;
    };
    const plate = Mesh.MergeMeshes([ring(0, 0.07, 2.56, 2.56), ring(0.07, 0.13, 2.5, 2.2), ring(0.2, 0.025, 2.14, 2.14), ring(0.225, TOP - 0.225, 2.2, 2.14)], true)!;
    plate.material = metal;
    plate.parent = root;

    const lamp = new StandardMaterial("pedestal lamp", scene);
    lamp.disableLighting = true;
    lamp.emissiveColor = new Color3(0.42, 0.85, 1);
    const boxes: Mesh[] = [];
    for (let i = 0; i < 8; i++) {
      const b = CreateBox("lamp", { width: 0.34, height: 0.045, depth: 0.02 }, scene), a = ((i + 0.5) / 8) * Math.PI * 2;
      b.position.set(Math.sin(a) * 1.178, 0.135, Math.cos(a) * 1.178);
      b.rotation.set(-0.86, a, 0);
      boxes.push(b);
    }
    const lamps = Mesh.MergeMeshes(boxes, true)!;
    lamps.material = lamp;
    lamps.parent = root;

    const deck = CreateGround("deck", { width: 2.14, height: 2.14 }, scene);
    deck.position.y = TOP + 0.004;
    deck.parent = root;
    const g = new StandardMaterial("deck", scene);
    g.disableLighting = true;
    g.diffuseColor = g.specularColor = Color3.Black();
    g.emissiveTexture = this.glow = drawDeck(scene);
    g.alphaMode = Constants.ALPHA_ADD;
    g.alpha = 0.999;
    g.disableDepthWrite = true;
    g.backFaceCulling = false;
    deck.material = g;

    const shade = CreateGround("shade", { width: 1.15, height: 0.95 }, scene);
    shade.position.y = TOP + 0.008;
    shade.parent = root;
    const dark = new StandardMaterial("shade", scene);
    dark.disableLighting = true;
    dark.diffuseColor = dark.specularColor = Color3.Black();
    dark.opacityTexture = drawShade(scene);
    dark.disableDepthWrite = true;
    dark.backFaceCulling = false;
    shade.material = dark;

    // In the main menu the deck is high above the floor; this carries it. On the character screen it is below the floor.
    const pillar = CreateCylinder("pillar", { height: 1.6, diameter: 2.1, tessellation: 48, cap: Mesh.NO_CAP }, scene);
    pillar.position.y = -0.8;
    pillar.material = metal;
    pillar.parent = root;

    // -- character, with lights that nothing else gets: warm from the front, blue from behind
    this.body = new ModelBody(scene, models, look);
    this.body.setOriginalColor();
    this.metal = [plate, pillar];
    const lit = [...this.body.meshes, ...this.metal];
    for (const [x, y, z, power, color] of [[0.55, -0.6, 1, 1.05, "#fff3e4"], [-0.8, -0.35, -0.75, 1.5, "#58a8ff"], [0.9, -0.25, -0.5, 1.0, "#6f8cff"]] as const) {
      const l = new DirectionalLight("showroom", new Vector3(x, y, z), scene);
      l.intensity = power;
      l.diffuse = Color3.FromHexString(color).toLinearSpace();
      l.includedOnlyMeshes = lit;
      l.renderPriority = 10; // before the light of the map
      l.parent = root;
      this.lights.push(l);
    }
    for (const m of root.getChildMeshes()) m.isPickable = false;
    this.setVisible(false);
  }

  get look(): LookId { return this.body.look.id; }

  /** Changes the character. The old one stays until the new one is ready, then its geometry and textures are freed. False: another wish came later. */
  async wear(id: LookId): Promise<boolean> {
    const wish = ++this.wish;
    if (id === this.look) return true;
    const look = await this.models.take(id);
    if (this.scene.isDisposed) return false;
    if (wish !== this.wish) { this.models.giveBack(look); return false; }
    const next = new ModelBody(this.scene, this.models, look);
    next.setOriginalColor();
    next.setVisible(false);
    await next.ready();
    if (this.scene.isDisposed) return false;
    if (wish !== this.wish) { next.dispose(); return false; }
    this.body.dispose();
    this.body = next;
    for (const l of this.lights) l.includedOnlyMeshes = [...next.meshes, ...this.metal];
    next.preview(this.clip);
    next.setVisible(this.visible);
    return true;
  }

  setVisible(v: boolean): void {
    this.visible = v;
    this.root.setEnabled(v);
    this.body.setVisible(v);
    for (const l of this.lights) l.setEnabled(v);
  }

  /** As it is first seen: standing at ease, turned to the viewer. */
  relax(): void {
    this.dragged = this.spin = 0;
    this.face();
    if (this.clip !== "Idle") this.play("Idle");
  }

  /** Radians to the right, from dragging. */
  turn(by: number): void { this.dragged += by; this.home = false; }
  hold(direction: -1 | 0 | 1): void { this.spin = direction; if (direction) { this.home = false; this.drift = 0; } }
  /** Back to the front. */
  face(): void { this.home = true; this.drift = 0; }
  /** Shows a clip by its name in the model. */
  play(clip: string): void { this.clip = clip; this.body.preview(clip); }
  /** Degrees the character is turned away from its first view, 0 to 359. */
  get angle(): number { return ((Math.round(((this.yaw - FRONT) * 180) / Math.PI) % 360) + 360) % 360; }

  update(dt: number, still: boolean, spot: Spot): void {
    this.time += dt;
    this.root.position.set(spot.x, spot.y - TOP, spot.z);
    this.root.scaling.set(spot.wide, 1, spot.wide);
    if (this.dragged !== 0 && dt > 0) {
      this.yaw += this.dragged;
      this.drift = still ? 0 : Math.max(-7, Math.min(7, this.drift * 0.4 + (this.dragged / dt) * 0.6));
      this.dragged = 0;
    } else if (this.spin) this.yaw += this.spin * SPIN * dt;
    else if (this.home) {
      const away = Math.atan2(Math.sin(FRONT - this.yaw), Math.cos(FRONT - this.yaw));
      this.yaw += away * (still ? 1 : 1 - Math.exp(-7 * dt));
    } else {
      this.yaw += this.drift * dt;
      this.drift *= Math.exp(-4.5 * dt);
    }
    this.glow.level = still ? 0.9 : 0.88 + 0.12 * Math.sin(this.time * 1.7);
    this.body.stand(spot.x, spot.y, spot.z, this.yaw + spot.turn, this.env, dt);
  }

  dispose(): void {
    this.body.dispose();
    this.root.dispose(false, true);
  }
}

/** Light painted on the deck: a bright ring, a thin one, marks between them. */
function drawDeck(scene: Scene): DynamicTexture {
  const n = 1024, t = new DynamicTexture("deck", n, scene, true), c = t.getContext() as unknown as CanvasRenderingContext2D, h = n / 2;
  c.fillStyle = "#000";
  c.fillRect(0, 0, n, n);
  c.beginPath(); c.arc(h, h, h - 4, 0, Math.PI * 2); c.clip();
  const wash = c.createRadialGradient(h, h, 0, h, h, h);
  wash.addColorStop(0, "#0c3474"); wash.addColorStop(0.62, "#0a2a62"); wash.addColorStop(0.72, "#14509e"); wash.addColorStop(1, "#04102a");
  c.fillStyle = wash;
  c.fillRect(0, 0, n, n);
  const circle = (r: number, width: number, color: string, blur: number) => {
    c.shadowColor = "#3aa8ff"; c.shadowBlur = blur; c.strokeStyle = color; c.lineWidth = width;
    c.beginPath(); c.arc(h, h, r * h, 0, Math.PI * 2); c.stroke();
  };
  circle(0.7, 22, "#2f96e8", 60);
  circle(0.7, 13, "#e4faff", 20);
  circle(0.9, 3, "#2f86e0", 10);
  circle(0.5, 2, "#2a78d2", 0);
  c.strokeStyle = "#3d94ea"; c.lineWidth = 4;
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2, r = i % 6 ? 0.86 : 0.8;
    c.beginPath(); c.moveTo(h + Math.cos(a) * r * h, h + Math.sin(a) * r * h); c.lineTo(h + Math.cos(a) * 0.89 * h, h + Math.sin(a) * 0.89 * h); c.stroke();
  }
  t.update();
  t.anisotropicFilteringLevel = 8;
  return t;
}

/** Soft dark spot where the feet touch the deck. */
function drawShade(scene: Scene): DynamicTexture {
  const n = 128, t = new DynamicTexture("shade", n, scene, true), c = t.getContext() as unknown as CanvasRenderingContext2D;
  const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, "rgba(0,0,0,.78)"); g.addColorStop(0.45, "rgba(0,0,0,.55)"); g.addColorStop(1, "rgba(0,0,0,0)");
  c.clearRect(0, 0, n, n);
  c.fillStyle = g;
  c.fillRect(0, 0, n, n);
  t.hasAlpha = true;
  t.update();
  return t;
}
