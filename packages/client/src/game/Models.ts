import type { AssetContainer } from "@babylonjs/core/assetContainer";
import { ImageProcessingConfiguration } from "@babylonjs/core/Materials/imageProcessingConfiguration";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import { BoundingInfo } from "@babylonjs/core/Culling/boundingInfo";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import type { LookId } from "@its/shared";
import bossUrl from "../../../../assets/models/characters/boss.glb?url";
import playerUrl from "../../../../assets/models/characters/chibi.glb?url";
import propsUrl from "../../../../assets/models/characters/props.glb?url";
import type { AssetLibrary } from "./AssetLibrary.ts";
import { RigKit, type Puppet } from "./Puppet.ts";
import { copyMaterial } from "./RoomView.ts";
import { MATERIALS_URL } from "./rooms.ts";

const LOOKS = import.meta.glob<string>("../../../../assets/models/characters/chibi-*.glb", { eager: true, query: "?url", import: "default" });

/** The model of one character, shared by everyone who chose it. */
export interface Look { readonly id: LookId; readonly kit: RigKit }

/** Brightness of the small lights on props. */
const GLOW: Record<string, number> = { teal: 1.4, led: 1.5, amber: 1.8, lamp: 1.5, emergency: 2.5 };

/** Brightness of the cobalt blue in the texture of the character, so that other colours keep its folds. */
const COBALT = 0.135;

/** Gives the blue parts of the clothes another colour. The red channel of the roughness texture says where they are. */
export class SuitColor extends MaterialPluginBase {
  readonly color = new Color3(1, 1, 1);
  /** 0 leaves the clothes as they were painted. */
  share = 1;
  private readonly scaled = new Color3();
  /** Lines of energy that run over an awakened spy. `energy` 0 to 1. */
  readonly glow = new Color3(1, 0, 0);
  energy = 0;
  time = 0;

  constructor(material: PBRMaterial, private readonly brightness: number) {
    super(material, "SuitColor", 200);
    this._enable(true);
  }
  override getClassName(): string { return "SuitColor"; }
  override getUniforms() { return { ubo: [{ name: "suitColor", size: 4, type: "vec4" }, { name: "suitGlow", size: 4, type: "vec4" }, { name: "suitTime", size: 1, type: "float" }], fragment: "uniform vec4 suitColor; uniform vec4 suitGlow; uniform float suitTime;" }; }
  override bindForSubMesh(buffer: UniformBuffer): void {
    buffer.updateColor4("suitColor", this.color.scaleToRef(1 / this.brightness, this.scaled), this.share);
    buffer.updateColor4("suitGlow", this.glow, this.energy);
    buffer.updateFloat("suitTime", this.time);
  }
  override getCustomCode(type: string) {
    return type === "fragment" ? { CUSTOM_FRAGMENT_BEFORE_LIGHTS: `surfaceAlbedo = mix(surfaceAlbedo, suitColor.rgb * dot(surfaceAlbedo, vec3(.2126, .7152, .0722)), texture2D(reflectivitySampler, vReflectivityUV).r * suitColor.a);`,
      CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `if (suitGlow.a > .003) {
        float rim = pow(1. - clamp(dot(normalW, viewDirectionW), 0., 1.), 2.4);
        float flow = vPositionW.y * 13. - suitTime * 2.6 + 1.1 * sin(vPositionW.x * 15. + suitTime) + 1.1 * sin(vPositionW.z * 15. - suitTime * .8);
        finalEmissive += suitGlow.rgb * suitGlow.a * (rim * .75 + smoothstep(.93, 1., sin(flow)) * .8);
      }`,
    } : null;
  }
}

/** Models of the player, the boss and everything that can be carried, with the light they stand in. */
export class Models {
  private readonly look = new ImageProcessingConfiguration();
  private readonly materials: PBRMaterial[] = [];
  private readonly sources = new Map<string, { mesh: Mesh; at: Matrix }[]>();
  private readonly carriers = new Map<string, string>();
  readonly bossMaterial: PBRMaterial;
  private readonly looks = new Map<LookId, { users: number; url: string; look: Promise<Look> }>();
  private readonly standard: Look;

  static async load(scene: Scene, assets: AssetLibrary): Promise<Models> {
    const [kit, player, boss, props] = await Promise.all([MATERIALS_URL, playerUrl, bossUrl, propsUrl].map((u) => assets.load(u)));
    const m = new Models(scene, assets, kit!, new RigKit(player!), new RigKit(boss!), props!);
    await m.warmUp(boss!, player!);
    return m;
  }

  private constructor(private readonly scene: Scene, private readonly assets: AssetLibrary, kit: AssetContainer, readonly player: RigKit, readonly boss: RigKit, props: AssetContainer) {
    this.standard = { id: "default", kit: player };
    this.look.toneMappingEnabled = true;
    this.look.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    this.look.contrast = 1.08;
    this.bossMaterial = this.own(boss.material as PBRMaterial);
    const own = new Map<string, PBRMaterial>();
    props.addAllToScene();
    for (const mesh of props.meshes as Mesh[]) {
      if (!mesh.getTotalVertices()) continue;
      const name = mesh.material!.name;
      let m = own.get(name);
      if (!m) {
        own.set(name, m = this.own(kit.materials.find((k) => k.name === name) as PBRMaterial));
        m.emissiveColor.scaleInPlace(GLOW[name] ?? 0);
      }
      mesh.material = m;
      mesh.isPickable = false;
      let n: TransformNode = mesh;
      while (!n.name.startsWith("GEO_") || n.name.includes("_primitive")) n = n.parent as TransformNode;
      const bone = (n.metadata as { gltf?: { extras?: { bone?: string } } } | null)?.gltf?.extras?.bone;
      const id = n.name.slice(4);
      if (id.startsWith("job_")) { mesh.isVisible = false; continue; } // these fit the first body, see player.glb
      if (bone) this.carriers.set(id, bone);
      const list = this.sources.get(id) ?? [];
      list.push({ mesh, at: mesh.computeWorldMatrix(true).clone() });
      this.sources.set(id, list);
      mesh.isVisible = false;
    }
    for (const m of props.materials) m.dispose();
    props.materials.length = 0;
  }

  /** The first character, which is always there. */
  get standardLook(): Look { return this.standard; }

  /** Loads a character for one more user. Everyone who takes one gives it back: see `giveBack`. */
  async take(id: LookId): Promise<Look> {
    if (id === "default") return this.standard;
    let entry = this.looks.get(id);
    if (!entry) {
      const url = LOOKS[`../../../../assets/models/characters/chibi-${id}.glb`]!;
      entry = { users: 0, url, look: this.fetch(id, url) };
      this.looks.set(id, entry);
    }
    entry.users++;
    try {
      return await entry.look;
    } catch (e) {
      if (this.looks.get(id) === entry) this.looks.delete(id); // the next one tries again
      throw e;
    }
  }

  private async fetch(id: LookId, url: string): Promise<Look> {
    const container = await this.assets.load(url, true);
    const look: Look = { id, kit: new RigKit(container, this.player) };
    const { material } = this.suit(look);
    await material.forceCompilationAsync(container.meshes.find((m) => m.getTotalVertices() > 0)!);
    this.forget(material);
    return look;
  }

  /** The last user of a character frees its geometry and textures. */
  giveBack(look: Look): void {
    const entry = this.looks.get(look.id);
    if (!entry || --entry.users > 0) return;
    this.looks.delete(look.id);
    void this.assets.unload(entry.url);
  }

  /** Characters in memory, for tests. */
  get loadedLooks(): LookId[] { return [...this.looks.keys()]; }

  /** Compiles the shaders before anyone is shown, or the game would stop for a moment. */
  private async warmUp(...containers: AssetContainer[]): Promise<void> {
    const suit = this.suit(this.standard);
    const [boss, player] = containers.map((c) => c.meshes.find((m) => m.getTotalVertices() > 0)!);
    await Promise.all([
      this.bossMaterial.forceCompilationAsync(boss!), suit.material.forceCompilationAsync(player!),
      ...[...this.sources.values()].flat().map(({ mesh }) => mesh.material!.forceCompilationAsync(mesh, { useInstances: true })),
    ]);
    this.forget(suit.material);
  }

  private own(from: PBRMaterial): PBRMaterial {
    const m = copyMaterial(from, this.scene);
    m.imageProcessingConfiguration = this.look;
    m.maxSimultaneousLights = 2;
    m.directIntensity = 2.3;
    m.useAmbientOcclusionFromMetallicTextureRed = false;
    this.materials.push(m);
    return m;
  }

  suit({ kit }: Look): { material: PBRMaterial; tint: SuitColor } {
    const material = this.own(kit.material as PBRMaterial);
    material.emissiveColor.scaleInPlace(1.25);
    return { material, tint: new SuitColor(material, kit.info.suit ?? COBALT) };
  }

  forget(m: PBRMaterial): void {
    this.materials.splice(this.materials.indexOf(m), 1);
    m.dispose();
  }

  /** Reflections and soft light of the room the camera is in. `dark` goes from 0 to 1 when the power fails. */
  setSurroundings(env: BaseTexture | null, dark: number): void {
    for (const m of this.materials) {
      if (m.reflectionTexture !== env) m.reflectionTexture = env;
      m.environmentIntensity = 0.3 - 0.17 * dark;
      m.reflectionColor.set(1, 1 - 0.62 * dark, 1 - 0.7 * dark);
    }
  }

  /** Copies of a prop below one new node. All copies of a prop are drawn together. */
  prop(id: string): { node: TransformNode; meshes: InstancedMesh[] } {
    const node = new TransformNode(`prop-${id}`, this.scene);
    const meshes = this.sources.get(id)!.map(({ mesh, at }) => {
      const i = mesh.createInstance(mesh.name);
      i.rotationQuaternion = new Quaternion();
      at.decompose(i.scaling, i.rotationQuaternion, i.position);
      i.parent = node;
      i.isPickable = false;
      return i;
    });
    return { node, meshes };
  }

  /** Middle of a prop, to turn it on the spot. */
  centre(id: string): Vector3 {
    const lo = new Vector3(Infinity, Infinity, Infinity), hi = lo.negate();
    for (const { mesh } of this.sources.get(id)!) {
      const b = mesh.getBoundingInfo().boundingBox;
      lo.minimizeInPlace(b.minimumWorld);
      hi.maximizeInPlace(b.maximumWorld);
    }
    return lo.addInPlace(hi).scaleInPlace(0.5);
  }

  /** Bone that carries the mark of a profession. */
  carrier(id: string): string { return this.carriers.get(id)!; }

  /** Body with its light copy for a distance. Call `ready` things on the result only. */
  body(kit: RigKit, parent: TransformNode, material: PBRMaterial, size: { side: number; height: number }, far: number): Puppet {
    const p = kit.create(parent);
    for (const m of [p.near, p.far] as Mesh[]) {
      m.material = material;
      m.isPickable = false;
      // Covers every pose; the box of the model itself knows only the rest pose.
      m.setBoundingInfo(new BoundingInfo(new Vector3(-size.side, -0.3, -size.side), new Vector3(size.side, size.height, size.side)));
    }
    (p.near as Mesh).addLODLevel(far, p.far as Mesh);
    return p;
  }
}
