import { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { Constants } from "@babylonjs/core/Engines/constants";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { MirrorTexture } from "@babylonjs/core/Materials/Textures/mirrorTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Plane } from "@babylonjs/core/Maths/math.plane";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import type { Scene } from "@babylonjs/core/scene";
import { Sprite } from "@babylonjs/core/Sprites/sprite";
import { SpriteManager } from "@babylonjs/core/Sprites/spriteManager";
import "@babylonjs/core/Engines/Extensions/engine.dynamicTexture";
import "@babylonjs/core/Engines/Extensions/engine.renderTarget";
import type { Quality } from "../settings.ts";
import type { AssetLibrary } from "./AssetLibrary.ts";
import { additive, gem, streaks } from "./energy.ts";
import { CORE, MENU_ROOM, PEDESTAL } from "./menuRoom.ts";
import { RoomView } from "./RoomView.ts";
import { softDot } from "./softDot.ts";

const MIDDLE = 3.1; // height of the crystal

/** The living picture behind the menu: the chamber, its energy core, haze, a wet floor and a slowly drifting camera. */
export class MenuStage {
  readonly camera: UniversalCamera;
  private readonly crystal: TransformNode;
  private readonly shards: { node: TransformNode; at: number; radius: number; y: number }[] = [];
  private readonly column: Texture[] = [];
  private readonly glow: { s: Sprite; size: number; alpha: number }[] = [];
  private readonly haze: { s: Sprite; x: number; phase: number }[] = [];
  private readonly sprites: SpriteManager;
  private readonly motes: ParticleSystem;
  private readonly root: TransformNode;
  private readonly floor: Mesh;
  private readonly mirror: MirrorTexture;
  private time = 0;
  private readonly look = { x: 0, y: 0 };
  /** Where the pointer is, -1 to 1. The view leans a little towards it. */
  readonly pointer = { x: 0, y: 0 };

  static async create(scene: Scene, assets: AssetLibrary): Promise<MenuStage> {
    return new MenuStage(scene, await RoomView.create(scene, assets, MENU_ROOM));
  }

  private constructor(scene: Scene, private readonly room: RoomView) {
    const root = this.root = new TransformNode("menu", scene);
    const camera = this.camera = new UniversalCamera("menu", new Vector3(CORE.x, 1.75, -10.1), scene);
    camera.minZ = 0.2;
    camera.maxZ = 60;
    camera.fov = 0.8;
    camera.inputs.clear();

    // -- energy column: two open cylinders with streaks of light that turn against each other
    for (const [radius, level, repeat] of [[1.08, 1.0, 1], [0.8, 0.9, 2]] as const) {
      const tube = CreateCylinder("column", { height: 2.9, diameter: radius * 2, tessellation: 40, cap: Mesh.NO_CAP, sideOrientation: Mesh.DOUBLESIDE }, scene);
      tube.position.set(CORE.x, MIDDLE + 0.03, CORE.z);
      const t = streaks(scene);
      t.uScale = repeat;
      t.level = level;
      const m = new StandardMaterial("column", scene);
      additive(m);
      m.emissiveTexture = t;
      tube.material = m;
      tube.parent = root;
      this.column.push(t);
    }

    // -- crystal
    this.crystal = new TransformNode("crystal", scene);
    this.crystal.parent = root;
    this.crystal.position.set(CORE.x, MIDDLE, CORE.z);
    const ice = new StandardMaterial("crystal", scene);
    ice.diffuseColor = new Color3(0.44, 0.52, 1);
    ice.emissiveColor = new Color3(0.05, 0.17, 0.85);
    ice.specularColor = new Color3(0.9, 1, 1);
    ice.specularPower = 24;
    const pieces = [gem("crystal", scene, 0.46, 0.98, 0.80)];
    pieces[0]!.parent = this.crystal;
    for (let i = 0; i < 6; i++) {
      const p = gem("shard", scene, 0.07 + (i % 3) * 0.03, 0.2 + (i % 2) * 0.12, 0.16 + (i % 3) * 0.06);
      p.parent = this.crystal;
      p.rotation.z = (i % 2 ? 1 : -1) * 0.3;
      pieces.push(p);
      this.shards.push({ node: p, at: (i / 6) * Math.PI * 2, radius: 0.56 + (i % 3) * 0.07, y: -0.45 + (i % 4) * 0.28 });
    }
    // Only the crystal knows these lights: everything else here has its light baked in.
    for (const [x, y, z, power] of [[0.6, -0.5, 1, 1.25], [-0.9, 0.25, 0.5, 0.7]] as const) {
      const l = new DirectionalLight("crystal", new Vector3(x, y, z), scene);
      l.intensity = power;
      l.diffuse = new Color3(0.75, 0.85, 1);
      l.includedOnlyMeshes = pieces;
      l.parent = root;
    }
    for (const p of pieces) p.material = ice;

    // -- glow and haze
    const soft = softDot(scene);
    const sprites = this.sprites = new SpriteManager("menu", "", 24, 64, scene, 0.01, Texture.BILINEAR_SAMPLINGMODE);
    sprites.texture = soft;
    sprites.blendMode = Constants.ALPHA_ADD;
    sprites.isPickable = false;
    sprites.disableDepthWrite = true;
    const sprite = (x: number, y: number, z: number, w: number, h: number, color: Color4) => {
      const s = new Sprite("glow", sprites);
      s.position.set(x, y, z);
      s.width = w;
      s.height = h;
      s.color = color;
      return s;
    };
    for (const [w, h, alpha, dz] of [[2.7, 4, 0.95, 0.5], [2.2, 3.2, 0.4, -0.6], [8.5, 8, 0.36, -1.6], [18, 10, 0.2, 1]] as const) {
      this.glow.push({ s: sprite(CORE.x, MIDDLE, CORE.z + dz, w, h, new Color4(0.16, 0.38, 1, alpha)), size: w, alpha });
    }
    for (let i = 0; i < 12; i++) {
      const x = CORE.x - 11 + ((i * 7.3) % 22), z = -3 + ((i * 4.7) % 11);
      this.haze.push({ s: sprite(x, 0.7 + (i % 3) * 0.35, z, 8 + (i % 4) * 1.6, 2.2 + (i % 3) * 0.6, i % 4 ? new Color4(0.10, 0.22, 0.52, 0.10) : new Color4(0.26, 0.12, 0.55, 0.09)), x, phase: i * 1.7 });
    }

    // -- light rising inside the capsule
    const p = this.motes = new ParticleSystem("motes", 160, scene);
    p.particleTexture = soft.clone();
    p.emitter = new Vector3(CORE.x, 1.75, CORE.z);
    p.minEmitBox.set(-0.8, 0, -0.8); p.maxEmitBox.set(0.8, 0.2, 0.8);
    p.direction1.set(-0.05, 0.4, -0.05); p.direction2.set(0.05, 1.1, 0.05);
    p.minSize = 0.015; p.maxSize = 0.06; p.minLifeTime = 1.6; p.maxLifeTime = 3;
    p.color1.set(0.55, 0.9, 1, 0.9); p.color2.set(0.25, 0.6, 1, 0.6); p.colorDead.set(0.1, 0.4, 1, 0);
    p.blendMode = ParticleSystem.BLENDMODE_ADD;
    p.updateSpeed = 1 / 60;
    p.start();

    // -- wet floor: the chamber mirrored, soft and stronger towards the horizon
    const mirror = this.mirror = new MirrorTexture("floor", { ratio: 0.5 }, scene, false);
    mirror.mirrorPlane = new Plane(0, -1, 0, 0.02);
    mirror.renderList = scene.meshes.filter((x) => x.isDescendantOf(root) || room.owns(x));
    mirror.adaptiveBlurKernel = 20;
    mirror.level = 0.34;
    this.floor = CreateGround("wet", { width: 26, height: 22 }, scene);
    this.floor.position.set(CORE.x, 0.021, 0);
    this.floor.parent = root;
    const wet = new StandardMaterial("wet", scene);
    additive(wet);
    wet.reflectionTexture = mirror;
    wet.opacityTexture = puddles(scene);
    wet.backFaceCulling = false;
    this.floor.material = wet;
    for (const m of root.getChildMeshes()) m.isPickable = false;
  }

  quality: Quality = "medium";
  /** The camera goes to the pedestal of the character screen. */
  choosing = false;
  private near = 0;
  get env() { return this.room.env; }

  setQuality(q: Quality): void {
    this.quality = q;
    this.room.setQuality(q);
    this.floor.setEnabled(q !== "low");
    this.motes.emitRate = q === "low" ? 18 : 46;
    this.mirror.refreshRate = q === "low" ? 0 : 1;
  }

  setVisible(v: boolean): void {
    if (this.root.isEnabled() === v) return;
    this.root.setEnabled(v);
    this.room.setVisible(v);
    for (const g of [...this.glow, ...this.haze]) g.s.isVisible = v;
    if (v) this.motes.start(); else { this.motes.stop(); this.motes.reset(); }
  }

  /** `still`: the player asked their system for less motion. The core keeps glowing, but nothing travels. */
  update(dt: number, still: boolean): void {
    const t = this.time += dt, core = this.crystal.position;
    this.room.update(dt);
    const breath = 0.5 + 0.5 * Math.sin(t * 1.3);
    for (const g of this.glow) { g.s.color.a = g.alpha * (0.82 + 0.18 * breath); g.s.width = g.size * (0.97 + 0.04 * breath); }
    this.column[0]!.uOffset = still ? 0 : t * 0.018;
    this.column[1]!.uOffset = still ? 0 : -t * 0.03;
    if (!still) {
      this.crystal.rotation.y = t * 0.28;
      core.y = MIDDLE + Math.sin(t * 0.8) * 0.05;
      for (const s of this.shards) {
        const a = s.at + t * 0.22;
        s.node.position.set(Math.cos(a) * s.radius, s.y + Math.sin(t * 0.9 + s.at * 3) * 0.05, Math.sin(a) * s.radius);
      }
      for (const h of this.haze) h.s.position.x = h.x + Math.sin(t * 0.07 + h.phase) * 1.6;
    } else for (const s of this.shards) s.node.position.set(Math.cos(s.at) * s.radius, s.y, Math.sin(s.at) * s.radius);
    const ease = 1 - Math.exp(-dt * 2.2);
    this.look.x += ((still ? 0 : this.pointer.x) - this.look.x) * ease;
    this.look.y += ((still ? 0 : this.pointer.y) - this.look.y) * ease;
    const drift = still ? 0 : 1;
    // +X is on the left of the picture here.
    this.camera.position.set(CORE.x + drift * Math.sin(t * 0.11) * 0.42 - this.look.x * 0.22, 1.72 + drift * Math.sin(t * 0.17) * 0.07 - this.look.y * 0.07, -10.1 + drift * Math.sin(t * 0.083) * 0.28);
    this.near = still ? Number(this.choosing) : Math.max(0, Math.min(1, this.near + (this.choosing ? dt : -dt) / 0.9));
    const k = this.near * this.near * (3 - 2 * this.near), { camera } = this;
    this.target.copyFrom(TARGET);
    this.place(k);
    camera.fov = 0.8;
    if (k > 0) {
      // The width that must be seen is fixed, because the panel beside the character keeps its share of the window.
      const tan = CLOSE.tan * Math.max(1, 16 / 9 / camera.getScene().getEngine().getAspectRatio(camera));
      camera.fov += (2 * Math.atan(tan) - 0.8) * k;
      this.eye.set(CLOSE.x - this.look.x * 0.05, CLOSE.y - this.look.y * 0.03, PEDESTAL.z - CLOSE.far);
      Vector3.LerpToRef(camera.position, this.eye, k, camera.position);
      this.eye.set(CLOSE.x, CLOSE.y, PEDESTAL.z);
      Vector3.LerpToRef(this.target, this.eye, k, this.target);
    }
    camera.setTarget(this.target);
  }

  /** Where the character stands. While the camera moves it goes along, so it keeps its place in the picture and the chamber passes by. */
  private place(k: number): void {
    const aspect = this.camera.getScene().getEngine().getAspectRatio(this.camera), slope = Math.tan(0.4);
    // The menu is laid out in units of a 1920 x 1080 page that fits the window; half the window's height is 1 here.
    const unit = 2 * Math.min(aspect / 1920, 1 / 1080), far = HOME.metres / (unit * slope);
    const lean = Math.atan2(TARGET.y - 1.72, TARGET.z + 10.1), up = HOME.bottom * unit - 1;
    const x = CORE.x + (aspect - HOME.left * unit) * slope * far, y = 1.72 + Math.tan(lean + Math.atan(up * slope)) * far;
    const mix = (a: number, b: number) => a + (b - a) * k;
    // It is so near that the drifting camera would push it across the page: it goes along with most of the movement.
    const { x: cx, y: cy, z: cz } = this.camera.position, along = 0.8;
    this.spot.x = mix(x + (cx - CORE.x) * along, PEDESTAL.x);
    this.spot.y = mix(y + (cy - 1.72) * along, PEDESTAL.y);
    this.spot.z = mix(far - 10.1 + (cz + 10.1) * along, PEDESTAL.z);
    this.spot.wide = mix(HOME.wide, 1);
    // The same side of the face is seen wherever it stands on the page.
    this.spot.turn = (1 - k) * (Math.atan2(x - CORE.x, far) - Math.atan2(PEDESTAL.x - CLOSE.x, CLOSE.far));
  }

  readonly spot: Spot = { x: 0, y: 0, z: 0, wide: 1, turn: 0 };
  private readonly eye = new Vector3();
  private readonly target = new Vector3();

  dispose(): void {
    this.room.dispose();
    this.motes.dispose();
    this.sprites.dispose();
    this.mirror.dispose();
    this.root.dispose(false, true);
    this.camera.dispose();
  }
}

/** A place for the character: its feet, how wide the pedestal is, and a turn that makes up for standing aside of the camera. */
export interface Spot { x: number; y: number; z: number; wide: number; turn: number }
/** The character on the main page, in units of the page: its middle from the left, its feet from the bottom, and metres in one unit. */
const HOME = { left: 505, bottom: 275, metres: 0.003, wide: 0.72 };
/** View of the character screen: height and side of the camera, its distance from the pedestal, and half the picture's height at a distance of one. */
const CLOSE = { x: PEDESTAL.x - 1.32, y: 1.2, far: 5.5, tan: 0.3 };
const TARGET = new Vector3(CORE.x + 0.12, 2.35, CORE.z);

/** Where the floor is wet: everywhere a little, in patches a lot. */
function puddles(scene: Scene): DynamicTexture {
  const n = 512, t = new DynamicTexture("puddles", n, scene, true);
  const c = t.getContext() as unknown as CanvasRenderingContext2D;
  c.fillStyle = "#6c6c6c";
  c.fillRect(0, 0, n, n);
  for (let i = 0; i < 150; i++) {
    const x = Math.random() * n, y = Math.random() * n, r = 12 + Math.random() * 60, v = Math.random() < 0.6 ? 255 : 0;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${v},${v},${v},.30)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  c.strokeStyle = "rgba(0,0,0,.75)"; // joints between the slabs stay dull
  c.lineWidth = 2;
  for (let i = 0; i <= 13; i++) { c.beginPath(); c.moveTo((i / 13) * n, 0); c.lineTo((i / 13) * n, n); c.stroke(); }
  for (let i = 0; i <= 11; i++) { c.beginPath(); c.moveTo(0, (i / 11) * n); c.lineTo(n, (i / 11) * n); c.stroke(); }
  t.update();
  t.getAlphaFromRGB = true;
  return t;
}
