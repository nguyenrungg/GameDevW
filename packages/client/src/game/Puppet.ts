import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import "@babylonjs/core/Animations/animatable";
import type { AssetContainer } from "@babylonjs/core/assetContainer";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Material } from "@babylonjs/core/Materials/material";

const FPS = 30;

/** Written by scripts/blender/rig.py. */
interface RigInfo {
  metres: Record<string, number>; only: Record<string, string[]>; grip: [number, number, number]; lower: number;
  /** Brightness of the pieces that take the colour of the player, and how much wider than usual the head is beside the ears. */
  suit?: number; beside?: number;
}

/** Poses at 30 per second: four numbers of rotation per bone, and the place of the one that moves the body. */
export interface Clip { frames: number; rot: Float32Array; loc: Float32Array; bones: Uint8Array | null }

/** The clips and the skeleton layout of one character file, shared by everyone who looks like that. */
export class RigKit {
  readonly bones: string[];
  readonly clips: Map<string, Clip>;
  readonly info: RigInfo;
  readonly material: Material;
  /** The bone that carries the body up and down. */
  readonly mover: number;
  private readonly inverse: Matrix[];

  /** `like` is a character with the same skeleton and clips, whose clips are used again. */
  constructor(private readonly container: AssetContainer, like?: RigKit) {
    const nodes = container.transformNodes;
    const holder = nodes.find((n) => extras(n)?.["character"] !== undefined)!;
    this.info = JSON.parse(extras(holder)!["character"] as string) as RigInfo;
    this.bones = container.skeletons[0]!.bones.map((b) => b.getTransformNode()!.name);
    this.mover = Math.max(0, this.bones.indexOf("hips"));
    this.material = container.materials[0]!;
    this.inverse = this.nodes(container.rootNodes as TransformNode[]).map((n) => Matrix.Invert(n.computeWorldMatrix(true)));
    const same = like !== undefined && like.bones.join() === this.bones.join();
    this.clips = same ? like.clips : new Map<string, Clip>();
    for (const g of [...container.animationGroups]) {
      if (!same) this.clips.set(g.name, this.sample(g));
      g.dispose();
    }
    container.animationGroups.length = 0;
  }

  /** `scale` in the clips is always one, so only rotations and the place of the hips are kept. */
  private sample(g: AnimationGroup): Clip {
    const first = g.targetedAnimations[0]!.animation;
    const step = first.framePerSecond / FPS;
    const frames = Math.round((g.to - g.from) / step), n = this.bones.length;
    const clip: Clip = { frames, rot: new Float32Array((frames + 1) * n * 4), loc: new Float32Array((frames + 1) * 3), bones: null };
    const rest = this.nodes(this.container.rootNodes as TransformNode[]);
    for (let f = 0; f <= frames; f++) {
      rest.forEach((r, b) => (r.rotationQuaternion ?? Quaternion.Identity()).toArray(clip.rot, (f * n + b) * 4));
      rest[this.mover]!.position.toArray(clip.loc, f * 3);
    }
    for (const { target, animation } of g.targetedAnimations) {
      const b = this.bones.indexOf((target as TransformNode).name);
      if (b < 0) continue;
      for (let f = 0; f <= frames; f++) {
        const v = animation.evaluate(g.from + f * step) as Quaternion | Vector3;
        if (animation.targetProperty === "rotationQuaternion") (v as Quaternion).toArray(clip.rot, (f * n + b) * 4);
        else if (animation.targetProperty === "position" && b === this.mover) (v as Vector3).toArray(clip.loc, f * 3);
      }
    }
    const only = this.info.only[g.name];
    if (only) clip.bones = Uint8Array.from(only.map((o) => this.bones.indexOf(o)));
    return clip;
  }

  private nodes(roots: readonly TransformNode[]): TransformNode[] {
    const all = roots.flatMap((r) => r.getChildTransformNodes(false));
    return this.bones.map((name) => all.find((n) => n.name === name)!);
  }

  /** Turns places in the rest pose of the model into places relative to a bone. */
  rest(bone: string): Matrix { return this.inverse[this.bones.indexOf(bone)]!; }

  /** A new body with its own skeleton. Geometry is shared. */
  create(parent: TransformNode): Puppet {
    const made = this.container.instantiateModelsToScene((n) => n, false, { doNotInstantiate: true });
    const roots = made.rootNodes as TransformNode[];
    const meshes = roots.flatMap((r) => r.getChildMeshes(false)).filter((m) => m.getTotalVertices() > 0);
    const bones = this.nodes(roots);
    for (const r of roots) r.parent = parent;
    return new Puppet(this, bones, meshes.find((m) => !m.name.endsWith("LOD1"))!, meshes.find((m) => m.name.endsWith("LOD1"))!, () => made.dispose());
  }
}

const extras = (n: TransformNode) => (n.metadata as { gltf?: { extras?: Record<string, unknown> } } | null)?.gltf?.extras;

/** Mixes clips and writes the result to the bones. Cheaper than running animation groups for fifteen people. */
export class Puppet {
  private readonly rot: Float32Array;
  private readonly loc = new Float32Array(3);
  private readonly oldRot: Float32Array;
  private readonly oldLoc = new Float32Array(3);
  private readonly one = new Float32Array(4);
  private sum = 0;
  private fade = 0;
  private fadeRate = 1;

  constructor(readonly kit: RigKit, readonly bones: readonly TransformNode[], readonly near: AbstractMesh, readonly far: AbstractMesh, readonly dispose: () => void) {
    this.rot = new Float32Array(bones.length * 4);
    this.oldRot = new Float32Array(bones.length * 4);
    for (const b of bones) b.rotationQuaternion ??= Quaternion.Identity();
  }

  bone(name: string): TransformNode { return this.bones[this.kit.bones.indexOf(name)]!; }

  /** Adds a clip to the mix of the whole body. `t` is in frames; loops wrap around. */
  add(name: string, t: number, weight: number): void {
    if (weight < 0.001) return;
    const c = this.kit.clips.get(name)!;
    if (this.sum === 0) { this.rot.fill(0); this.loc.fill(0); }
    this.sum += weight;
    for (let b = 0; b < this.bones.length; b++) {
      this.read(c, b, t);
      const o = b * 4, q = this.one, r = this.rot;
      const w = r[o]! * q[0]! + r[o + 1]! * q[1]! + r[o + 2]! * q[2]! + r[o + 3]! * q[3]! < 0 ? -weight : weight;
      for (let i = 0; i < 4; i++) r[o + i]! += q[i]! * w;
    }
    const f = Math.min(Math.floor(t), c.frames), g = Math.min(f + 1, c.frames), k = t - f;
    for (let i = 0; i < 3; i++) this.loc[i]! += (c.loc[f * 3 + i]! * (1 - k) + c.loc[g * 3 + i]! * k) * weight;
  }

  /** Lays a clip over the mix, only on the bones it names. */
  over(name: string, t: number, weight: number): void {
    if (weight < 0.001) return;
    const c = this.kit.clips.get(name)!;
    this.settle();
    for (const b of c.bones ?? this.bones.keys()) {
      this.read(c, b, Math.min(t, c.frames));
      blend(this.rot, b * 4, this.one, 0, weight);
    }
  }

  /** Starts a soft change from the pose shown now to whatever comes next. */
  soften(seconds: number): void {
    this.bones.forEach((b, i) => b.rotationQuaternion!.toArray(this.oldRot, i * 4));
    this.bones[this.kit.mover]!.position.toArray(this.oldLoc);
    this.fade = 1;
    this.fadeRate = 1 / seconds;
  }

  show(dt: number): void {
    this.settle();
    this.sum = 0;
    this.fade = Math.max(0, this.fade - dt * this.fadeRate);
    const k = this.fade * this.fade * (3 - 2 * this.fade);
    if (k > 0) {
      for (let b = 0; b < this.bones.length; b++) blend(this.rot, b * 4, this.oldRot, b * 4, k);
      for (let i = 0; i < 3; i++) this.loc[i]! += (this.oldLoc[i]! - this.loc[i]!) * k;
    }
    for (let b = 0; b < this.bones.length; b++) this.bones[b]!.rotationQuaternion!.copyFromFloats(this.rot[b * 4]!, this.rot[b * 4 + 1]!, this.rot[b * 4 + 2]!, this.rot[b * 4 + 3]!);
    this.bones[this.kit.mover]!.position.copyFromFloats(this.loc[0]!, this.loc[1]!, this.loc[2]!);
  }

  private settle(): void {
    if (this.sum === 1) return;
    for (let b = 0; b < this.bones.length; b++) normalize(this.rot, b * 4);
    for (let i = 0; i < 3; i++) this.loc[i]! /= this.sum;
    this.sum = 1;
  }

  private read(c: Clip, b: number, t: number): void {
    const n = this.bones.length, f = Math.min(Math.floor(t), c.frames), g = Math.min(f + 1, c.frames);
    const o = (f * n + b) * 4;
    for (let i = 0; i < 4; i++) this.one[i] = c.rot[o + i]!;
    blend(this.one, 0, c.rot, (g * n + b) * 4, t - f);
  }
}

/** a = a to b by k, the short way round. */
function blend(a: Float32Array, i: number, b: Float32Array, j: number, k: number): void {
  const s = a[i]! * b[j]! + a[i + 1]! * b[j + 1]! + a[i + 2]! * b[j + 2]! + a[i + 3]! * b[j + 3]! < 0 ? -k : k;
  for (let n = 0; n < 4; n++) a[i + n] = a[i + n]! * (1 - k) + b[j + n]! * s;
  normalize(a, i);
}

function normalize(a: Float32Array, i: number): void {
  const l = Math.hypot(a[i]!, a[i + 1]!, a[i + 2]!, a[i + 3]!) || 1;
  for (let n = 0; n < 4; n++) a[i + n]! /= l;
}
