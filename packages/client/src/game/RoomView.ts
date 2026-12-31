import type { AssetContainer } from "@babylonjs/core/assetContainer";
import { ImageProcessingConfiguration } from "@babylonjs/core/Materials/imageProcessingConfiguration";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { CubeTexture } from "@babylonjs/core/Materials/Textures/cubeTexture";
import "@babylonjs/core/Materials/Textures/Loaders/envTextureLoader";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { SphericalPolynomial } from "@babylonjs/core/Maths/sphericalPolynomial";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Node } from "@babylonjs/core/node";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import type { Scene } from "@babylonjs/core/scene";
import { Sprite } from "@babylonjs/core/Sprites/sprite";
import { SpriteManager } from "@babylonjs/core/Sprites/spriteManager";
import "@babylonjs/core/Sprites/spriteSceneComponent";
import type { Quality } from "../settings.ts";
import type { AssetLibrary } from "./AssetLibrary.ts";
import { MATERIALS_URL, type RoomSpec } from "./rooms.ts";
import { softDot } from "./softDot.ts";

/** Glow of each lamp material: power on, power off. */
const GLOW: Record<string, [number, number]> = {
  lamp: [6, 0], amber: [3, 1.6], emergency: [0.04, 6], led: [1.6, 0], teal: [3, 0.5], screen: [1.5, 0], fluid: [0.95, 0.3], cyan: [1.7, 0], violet: [1.7, 0],
};
/** Brightness of the light maps on screen. Without power it is raised, because the game must stay readable. */
const EXPOSURE = { on: 4.2, off: 17 };
/** Seconds and brightness: tubes die in steps, and strike before they burn. */
const FAIL = [[0, 1], [0.05, 0.15], [0.12, 0.8], [0.2, 0.1], [0.42, 0.55], [0.5, 0]] as const;
const STRIKE = [[0, 0], [0.1, 0.5], [0.16, 0.05], [0.4, 0.7], [0.46, 0.2], [0.6, 1]] as const;
/** Metres a gate rises. */
const GATE_RISE = 3.4;
interface Socket { node: TransformNode; fx: string }

/**
 * A room made in Blender: baked light for both power states, effects at the sockets of the model.
 * Purely visual. What blocks players and shots stays in the map data shared with the server.
 */
export class RoomView {
  readonly spec: RoomSpec;
  private readonly scene: Scene;
  /** Reflections of the room. */
  readonly env: CubeTexture;
  private readonly root: TransformNode[];
  private readonly lit: PBRMaterial[] = [];
  /** Not in the light map: they follow the state of the power as a whole. */
  private readonly unlit: PBRMaterial[];
  private readonly glowing: { m: PBRMaterial; on: number; off: number; color: Color3; shine: number }[] = [];
  /** Pivots, because compression moves the origin of a mesh. */
  private readonly fan: TransformNode | null;
  private readonly specimen: TransformNode | null;
  /** Gates of the cell. They rise into the wall above when they open. */
  private readonly gates: AbstractMesh[] = [];
  private gatesOpen = false;
  /** 0 shut, 1 open. */
  private lifted = 0;
  private readonly halos: SpriteManager;
  private readonly haloSprites: { s: Sprite; on: number; off: number }[] = [];
  private readonly systems: { p: ParticleSystem; rate: number; when: "on" | "off" | "always"; burst: boolean }[] = [];
  private readonly baseY: number;
  private power = true;
  /** Seconds since the last change of power. */
  private since = 99;
  private shownOn = true;
  private time = 0;
  private detail = 1;

  static async create(scene: Scene, assets: AssetLibrary, spec: RoomSpec): Promise<RoomView> {
    const texture = (url: string, level: number) => new Promise<Texture>((resolve, reject) => {
      const t = new Texture(url, scene, false, false, Texture.TRILINEAR_SAMPLINGMODE, () => resolve(t), (m) => reject(new Error(m)));
      t.coordinatesIndex = 1;
      t.level = level;
    });
    const environment = new Promise<CubeTexture>((resolve, reject) => {
      const t = new CubeTexture(spec.env, scene, null, false, null, () => resolve(t), (m) => reject(new Error(m)), undefined, true, ".env");
    });
    const [kit, model, on, off, env] = await Promise.all([
      assets.load(MATERIALS_URL), assets.load(spec.model), texture(spec.on, spec.info.lightmap.on * EXPOSURE.on), spec.off ? texture(spec.off, (spec.info.lightmap.off ?? 1) * EXPOSURE.off) : null, environment,
    ]);
    const view = new RoomView(scene, spec, kit, model, on, off ?? on, env);
    // Compile before showing, or the game would freeze for a moment when the room appears.
    view.setVisible(false);
    await Promise.all(model.meshes.filter((m) => m.material && m.getTotalVertices() > 0).map((m) => m.material!.forceCompilationAsync(m)));
    if (!scene.isDisposed) view.setVisible(true);
    return view;
  }

  private constructor(scene: Scene, spec: RoomSpec, kit: AssetContainer, model: AssetContainer, private readonly lightOn: Texture, private readonly lightOff: Texture, env: CubeTexture) {
    this.scene = scene;
    this.spec = spec;
    this.env = env;
    // Diffuse light comes from the light map alone. Slightly stronger from above, so relief in the normal maps shows.
    const even = new SphericalPolynomial();
    even.xx.setAll(1); even.yy.setAll(1); even.zz.setAll(1);
    even.y.setAll(0.18); even.x.setAll(0.2); even.z.setAll(-0.16);
    env.sphericalPolynomial = even;

    const look = new ImageProcessingConfiguration();
    look.toneMappingEnabled = true;
    look.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    look.exposure = 1;
    look.contrast = 1.08;

    // Every room gets its own materials for its own light, but all of them share the textures of the kit.
    const own = new Map<string, PBRMaterial>();
    for (const mesh of model.meshes) {
      if (!mesh.material) continue;
      const name = mesh.material.name;
      let m = own.get(name);
      if (!m) own.set(name, m = copyMaterial(kit.materials.find((k) => k.name === name) as PBRMaterial, scene));
      mesh.material = m;
    }
    for (const m of [...model.materials]) m.dispose();
    model.materials.length = 0;
    for (const m of own.values()) {
      m.imageProcessingConfiguration = look;
      m.disableLighting = true;
      m.reflectionTexture = env;
      m.environmentIntensity = 1;
      const glow = GLOW[m.name];
      if (glow) {
        const color = m.emissiveTexture ? Color3.White() : m.emissiveColor.clone();
        m.emissiveIntensity = 1;
        this.glowing.push({ m, on: glow[0], off: glow[1], color, shine: m.name === "screen" ? 0.4 : 0.8 });
      } else if (!["glass", "decal", "sign", "flesh"].includes(m.name)) {
        m.lightmapTexture = lightOn;
        m.useLightmapAsShadowmap = true;
        // Occlusion sits in the red channel of the roughness texture: read it there instead of sampling it twice.
        m.useAmbientOcclusionFromMetallicTextureRed = m.metallicTexture !== null;
        this.lit.push(m);
      }
    }
    for (const n of ["decal", "sign"]) if (own.has(n)) own.get(n)!.zOffset = -2;
    this.unlit = ["decal", "sign", "glass", "flesh"].flatMap((n) => own.get(n) ?? []);

    model.addAllToScene();
    this.root = model.rootNodes as TransformNode[];
    const sockets: Socket[] = [];
    for (const n of model.transformNodes) {
      const fx = (n.metadata as { gltf?: { extras?: { fx?: string } } } | null)?.gltf?.extras?.fx;
      if (fx) sockets.push({ node: n, fx });
    }
    const pivot = (fx: string) => {
      const at = sockets.find((s) => s.fx === fx);
      if (!at) return null;
      const n = new TransformNode(`pivot-${fx}`, scene);
      n.position.copyFrom(at.node.getAbsolutePosition());
      this.root.push(n);
      return n;
    };
    this.fan = pivot("fan");
    this.specimen = pivot("tank");
    for (const m of model.meshes) {
      m.isPickable = false;
      m.receiveShadows = false;
      if (this.fan && m.name.startsWith("GEO_fan")) m.setParent(this.fan);
      else if (this.specimen && m.name.startsWith("GEO_specimen")) m.setParent(this.specimen);
      else if (m.name.startsWith("GEO_gate")) this.gates.push(m);
      else { m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true; }
    }
    this.baseY = this.specimen?.position.y ?? 0;

    const soft = softDot(scene);
    this.halos = new SpriteManager("halos", "", sockets.length + 4, 64, scene, 0.01, Texture.BILINEAR_SAMPLINGMODE);
    this.halos.texture = soft;
    this.halos.blendMode = 1; // additive
    this.halos.isPickable = false;
    this.halos.disableDepthWrite = true;
    for (const { node, fx } of sockets) {
      const at = node.getAbsolutePosition();
      const halo = (size: number, wide: number, color: Color4, on: number, off: number) => {
        const s = new Sprite("halo", this.halos);
        s.position.copyFrom(at);
        s.width = size * wide;
        s.height = size;
        s.color = color;
        this.haloSprites.push({ s, on, off });
      };
      if (fx === "lamp") halo(1.5, 2.6, new Color4(0.55, 0.75, 1, 1), 0.16, 0);
      else if (fx === "lampSmall") halo(0.7, 2, new Color4(0.55, 0.75, 1, 1), 0.13, 0);
      else if (fx === "emergency") halo(1.9, 1, new Color4(1, 0.1, 0.04, 1), 0, 0.5);
      else if (fx === "tank") { halo(4.6, 0.85, new Color4(0.06, 0.6, 0.5, 1), 0.2, 0.09); this.addParticles("bubbles", at, soft); }
      else if (fx === "sparks" || fx === "steam") this.addParticles(fx, at, soft);
    }
    this.addParticles("dust", new Vector3(...spec.dust.centre), soft);

    this.apply(1, true);
  }

  setQuality(q: Quality): void {
    this.detail = q === "low" ? 0.35 : q === "medium" ? 1 : 1.6;
    for (const m of this.lit) for (const t of [m.albedoTexture, m.bumpTexture, m.metallicTexture]) if (t) t.anisotropicFilteringLevel = q === "low" ? 1 : q === "medium" ? 2 : 8;
    this.setRates();
  }

  /** Without power the lamps fail in steps and the emergency lamps take over. */
  setPower(on: boolean): void {
    if (on === this.power) return;
    this.power = on;
    this.since = 0;
    this.setRates();
  }

  setGates(open: boolean): void { this.gatesOpen = open; }

  owns(m: Node): boolean { return this.root.some((r) => m === r || m.isDescendantOf(r)); }

  setVisible(v: boolean): void {
    if (this.root[0]!.isEnabled(false) === v) return;
    for (const n of this.root) n.setEnabled(v);
    for (const h of this.haloSprites) h.s.isVisible = v;
    for (const { p } of this.systems) if (v) p.start(); else { p.stop(); p.reset(); }
  }

  update(dt: number): void {
    this.time += dt;
    if (this.fan && (this.power || this.since < 3)) this.fan.rotation.x += dt * (this.power ? Math.min(1, this.since / 2) : 1 - this.since / 3) * 5;
    if (this.specimen) {
      this.specimen.position.y = this.baseY + Math.sin(this.time * 0.7) * 0.03;
      this.specimen.rotation.y = Math.sin(this.time * 0.23) * 0.5;
    }
    const goal = this.gatesOpen ? 1 : 0;
    if (this.gates.length && this.lifted !== goal) {
      // Up with a jerk and then steadily; the way is free at once, whatever this shows.
      this.lifted = goal ? Math.min(1, this.lifted + dt / 1.6) : 0;
      for (const g of this.gates) { g.position.y = this.lifted ** 0.7 * GATE_RISE; g.setEnabled(this.lifted < 1); }
    }
    // Now and then a shower of sparks from the broken lamp.
    for (const { p, burst } of this.systems) if (burst && this.power && Math.random() < dt / 3.5) p.manualEmitCount = Math.round(14 + 22 * this.detail * Math.random());
    if (this.since > 3) return;
    this.since += dt;
    if (this.power) {
      const t = this.since;
      if (t < 0.12) this.apply(1 - t / 0.12, false);
      else this.apply(curve(STRIKE, t - 0.12), true);
    } else if (this.since < 0.6) this.apply(curve(FAIL, this.since), true);
    else this.apply(Math.min(1, (this.since - 0.6) / 0.9), false);
  }

  dispose(): void {
    for (const { p } of this.systems) p.dispose();
    this.halos.dispose();
  }

  /** Shows one light state at a brightness of 0 to 1. */
  private apply(k: number, on: boolean): void {
    if (on !== this.shownOn) {
      this.shownOn = on;
      for (const m of this.lit) m.lightmapTexture = on ? this.lightOn : this.lightOff;
    }
    (on ? this.lightOn : this.lightOff).level = on ? this.spec.info.lightmap.on * EXPOSURE.on * Math.max(k, 0.015) : (this.spec.info.lightmap.off ?? 1) * EXPOSURE.off * Math.max(k, 0.05);
    for (const g of this.glowing) {
      g.color.scaleToRef((on ? g.on : g.off) * k, g.m.emissiveColor);
      g.m.environmentIntensity = g.shine * (on ? 0.15 + 0.85 * k : 0.08);
    }
    for (const m of this.unlit) m.environmentIntensity = on ? 0.1 + 0.45 * k : 0.05 + 0.1 * k;
    for (const h of this.haloSprites) h.s.color.a = (on ? h.on : h.off) * k;
  }

  private setRates(): void {
    for (const s of this.systems) s.p.emitRate = s.burst || (s.when !== "always" && (s.when === "on") !== this.power) ? 0 : s.rate * this.detail;
  }

  private addParticles(kind: "bubbles" | "sparks" | "steam" | "dust", at: Vector3, texture: Texture): void {
    const p = new ParticleSystem(kind, kind === "dust" ? 220 : 90, this.scene);
    p.particleTexture = texture.clone();
    p.emitter = at.clone();
    p.blendMode = ParticleSystem.BLENDMODE_ADD;
    p.updateSpeed = 1 / 60;
    let rate = 0, when: "on" | "off" | "always" = "always";
    if (kind === "bubbles") {
      p.minEmitBox.set(-0.6, -0.95, -0.6); p.maxEmitBox.set(0.6, -0.9, 0.6);
      p.direction1.set(-0.03, 0.35, -0.03); p.direction2.set(0.03, 0.7, 0.03);
      p.minSize = 0.012; p.maxSize = 0.045; p.minLifeTime = 1.6; p.maxLifeTime = 2.6;
      p.color1.set(0.3, 1, 0.85, 0.7); p.color2.set(0.5, 1, 0.95, 0.5); p.colorDead.set(0.2, 0.8, 0.7, 0);
      rate = 16; when = "on";
    } else if (kind === "sparks") {
      p.direction1.set(-1.4, 0.2, -1.4); p.direction2.set(1.4, 1.6, 1.4);
      p.gravity.set(0, -7, 0);
      p.minSize = 0.012; p.maxSize = 0.03; p.minLifeTime = 0.3; p.maxLifeTime = 0.95;
      p.color1.set(1, 0.8, 0.45, 1); p.color2.set(0.8, 0.9, 1, 1); p.colorDead.set(1, 0.25, 0, 0);
      p.manualEmitCount = 0;
    } else if (kind === "steam") {
      p.direction1.set(-0.12, 0.5, -0.1); p.direction2.set(0.12, 1.1, 0.25);
      p.minSize = 0.25; p.maxSize = 0.7; p.minLifeTime = 1.2; p.maxLifeTime = 2.4;
      p.color1.set(0.6, 0.7, 0.8, 0.045); p.color2.set(0.5, 0.6, 0.7, 0.03); p.colorDead.set(0.3, 0.35, 0.4, 0);
      rate = 12;
    } else {
      const [x, y, z] = this.spec.dust.half;
      p.minEmitBox.set(-x, -y, -z); p.maxEmitBox.set(x, y, z);
      p.direction1.set(-0.08, -0.05, -0.08); p.direction2.set(0.08, 0.05, 0.08);
      p.minSize = 0.008; p.maxSize = 0.022; p.minLifeTime = 5; p.maxLifeTime = 9;
      p.color1.set(0.7, 0.8, 0.9, 0.35); p.color2.set(0.7, 0.8, 0.9, 0.2); p.colorDead.set(0.5, 0.6, 0.7, 0);
      p.preWarmCycles = 200;
      rate = 22;
    }
    p.start();
    this.systems.push({ p, rate, when, burst: kind === "sparks" });
  }
}

function curve(points: readonly (readonly [number, number])[], t: number): number {
  let v = points[0]![1];
  for (const [at, value] of points) if (t >= at) v = value;
  return v;
}

/** A new material that uses the same textures. `clone` would load them again. */
export function copyMaterial(from: PBRMaterial, scene: Scene): PBRMaterial {
  const m = new PBRMaterial(from.name, scene);
  m.albedoColor.copyFrom(from.albedoColor);
  m.emissiveColor.copyFrom(from.emissiveColor);
  for (const k of [
    "albedoTexture", "metallicTexture", "bumpTexture", "emissiveTexture", "metallic", "roughness", "alpha", "transparencyMode", "useAlphaFromAlbedoTexture",
    "useRoughnessFromMetallicTextureAlpha", "useRoughnessFromMetallicTextureGreen", "useMetallnessFromMetallicTextureBlue", "invertNormalMapX", "invertNormalMapY",
    "useRadianceOverAlpha", "useSpecularOverAlpha", "backFaceCulling", "sideOrientation",
  ] as const) (m as unknown as Record<string, unknown>)[k] = from[k];
  return m;
}
