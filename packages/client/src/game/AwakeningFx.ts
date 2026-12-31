import { Constants } from "@babylonjs/core/Engines/constants";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder";
import { CreatePolyhedron } from "@babylonjs/core/Meshes/Builders/polyhedronBuilder";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import "@babylonjs/core/Meshes/thinInstanceMesh";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { matchConfig, type FieldView, type ProfessionId, type Vec3 } from "@its/shared";
import type { Quality } from "../settings.ts";
import { softDot } from "./softDot.ts";

const cfg = matchConfig.awakening;

/** Bone, place in the rest pose, size, and lean to the side of one crystal. */
type Shard = readonly [bone: string, x: number, y: number, z: number, width: number, height: number, lean: number];
const pair = (bone: string, x: number, y: number, z: number, width: number, height: number, lean: number): Shard[] => [[`${bone}.L`, x, y, z, width, height, -lean], [`${bone}.R`, -x, y, z, width, height, lean]];
const both = (bone: string, x: number, y: number, z: number, width: number, height: number, lean: number): Shard[] => [[bone, x, y, z, width, height, -lean], [bone, -x, y, z, width, height, lean]];

/** All between red and purple, so that the side is clear; the crystals tell the professions apart. */
export const AWAKENED_LOOK: Record<ProfessionId, { color: string; shards: readonly Shard[]; halo?: boolean }> = {
  programmer: { color: "#b65cff", shards: [...both("chest", 0.3, 1.0, -0.26, 0.05, 0.3, 0.7), ...both("chest", 0.2, 0.78, -0.27, 0.04, 0.2, 1.1)] },
  network: { color: "#ff4fd0", shards: both("head", 0.3, 1.72, -0.06, 0.035, 0.34, 0.35) },
  security: { color: "#ff4a4a", shards: [...pair("upperarm", 0.27, 0.88, 0, 0.1, 0.2, 0.6), ...pair("forearm", 0.34, 0.66, 0, 0.06, 0.12, 0.6)] },
  technician: { color: "#ff6a3d", shards: [...pair("forearm", 0.35, 0.68, -0.06, 0.05, 0.22, 0.9), ["chest", 0, 0.96, -0.3, 0.08, 0.28, 0]] },
  analyst: { color: "#8f6bff", shards: [["head", 0, 1.86, 0.1, 0.05, 0.26, 0], ...both("head", 0.17, 1.8, 0.08, 0.04, 0.2, 0.3)] },
  operator: { color: "#e04bff", shards: [...both("head", 0.5, 1.3, 0, 0.07, 0.24, 0), ...both("head", 0.52, 1.52, -0.02, 0.035, 0.14, 0.2)] },
  researcher: { color: "#ff3d8b", shards: [["chest", 0, 1.06, -0.3, 0.07, 0.36, 0], ...both("chest", 0.17, 0.96, -0.28, 0.06, 0.28, 0.5), ...both("chest", 0.27, 0.8, -0.24, 0.045, 0.2, 0.95)] },
  support: { color: "#ff7096", shards: [], halo: true },
};
const colors = new Map<ProfessionId, Color3>();
export const awakenedColor = (p: ProfessionId): Color3 => {
  let c = colors.get(p);
  if (!c) colors.set(p, c = Color3.FromHexString(AWAKENED_LOOK[p].color));
  return c;
};

/** What the effects need to know about one changed spy. */
export interface Charged {
  readonly power: ProfessionId | null;
  /** 0-1: how much of the change shows. */
  readonly energy: number;
  readonly at: Vec3;
  readonly casting: boolean;
  readonly shielded: boolean;
  readonly lying: boolean;
  /** Takes places in the rest pose along with a bone. Null for plain shapes. */
  anchor(bone: string): TransformNode | null;
}

/** Many copies of one shape in one draw call. Filled anew every frame; the buffers never grow. */
class Swarm {
  private readonly matrices: Float32Array;
  private readonly tints: Float32Array;
  private n = 0;
  constructor(readonly mesh: Mesh, private readonly size: number) {
    this.matrices = new Float32Array(size * 16);
    this.tints = new Float32Array(size * 4).fill(1);
    mesh.thinInstanceSetBuffer("matrix", this.matrices, 16, false);
    mesh.thinInstanceSetBuffer("color", this.tints, 4, false);
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.isPickable = false;
    mesh.doNotSyncBoundingInfo = true;
    mesh.setEnabled(false);
  }
  get count(): number { return this.n; }
  begin(): void { this.n = 0; }
  add(m: Matrix, c: Color3, light: number): void {
    if (this.n >= this.size) return;
    m.copyToArray(this.matrices, this.n * 16);
    const o = this.n++ * 4;
    this.tints[o] = c.r * light; this.tints[o + 1] = c.g * light; this.tints[o + 2] = c.b * light;
  }
  end(): void {
    const on = this.n > 0;
    if (this.mesh.isEnabled() !== on) this.mesh.setEnabled(on);
    if (!on) return;
    this.mesh.thinInstanceCount = this.n;
    this.mesh.thinInstanceBufferUpdated("matrix");
    this.mesh.thinInstanceBufferUpdated("color");
  }
}

interface Mote { pos: Vector3; vel: Vector3; life: number; total: number; size: number; color: Color3 }
interface Ring { x: number; y: number; z: number; from: number; to: number; life: number; total: number; color: Color3 }
interface Beam { from: Vector3; to: Vector3; width: number; life: number; total: number; color: Color3 }

const RED = Color3.FromHexString("#ff3b3b"), WHITE = Color3.White();
const SOFT = { dir: new Vector3(), up: new Vector3() };

/** Everything that glows around awakened spies. It only shows what the server has told. */
const DONE = Color3.FromHexString("#4ade80"), SPARK = Color3.FromHexString("#fbbf24");
export class AwakeningFx {
  private readonly dots: Swarm;
  private readonly shards: Swarm;
  private readonly floor: Swarm;
  private readonly beams: Swarm;
  private readonly domes: Swarm;
  private readonly drones: Swarm;
  private readonly motes: Mote[] = [];
  private nextMote = 0;
  private readonly rings: Ring[] = [];
  private readonly lines: Beam[] = [];
  private readonly flying = new Map<number, Vector3>();
  private readonly m = new Matrix();
  private readonly local = new Matrix();
  private readonly q = new Quaternion();
  private readonly p = new Vector3();
  private readonly s = new Vector3();
  private readonly facing = new Quaternion();
  private time = 0;
  private due = 0;
  private low = false;

  constructor(private readonly scene: Scene) {
    const dot = softDot(scene);
    this.dots = new Swarm(this.glow(CreatePlane("fxDot", { size: 1 }, scene), dot), 96);
    this.shards = new Swarm(this.crystal(CreatePolyhedron("fxShard", { type: 1, size: 0.5 }, scene)), 200);
    this.floor = new Swarm(this.glow(CreateGround("fxRing", { width: 2, height: 2 }, scene), picture(scene, (x, y) => { const d = Math.hypot(x, y); return Math.max(0, 1 - Math.abs(d - 0.88) / 0.1) ** 1.5 + (d < 0.88 ? 0.16 * d * d : 0); })), 24);
    this.beams = new Swarm(this.glow(CreateBox("fxBeam", { size: 1 }, scene), null), 24);
    // A net of lines: a shield can be seen without hiding what is behind it.
    this.domes = new Swarm(this.glow(CreateSphere("fxDome", { diameter: 2, segments: 12 }, scene), picture(scene, (x, y) => {
      const u = (x + 1) * 6, v = (y + 1) * 5, near = Math.min(Math.abs(((u + v) % 1) - 0.5), Math.abs((((u - v) % 1) + 1) % 1 - 0.5));
      return 0.1 + Math.max(0, 1 - near / 0.07) * 0.75;
    })), 12);
    this.drones = new Swarm(droneMesh(scene), 4);
    for (let i = 0; i < 120; i++) this.motes.push({ pos: new Vector3(), vel: new Vector3(), life: 0, total: 1, size: 0, color: WHITE });
  }

  setQuality(q: Quality): void { this.low = q === "low"; }

  /** Compiles the shaders before anything is shown. Two of them serve every glowing shape. */
  async warmUp(): Promise<void> {
    await Promise.all([this.dots, this.shards, this.drones].map((s) => (s.mesh.material as StandardMaterial).forceCompilationAsync(s.mesh, { useInstances: true })));
  }

  // --- short effects ------------------------------------------------------------------------------------------------

  /** Everything at once: a wave over the floor, sparks and a column of light. */
  awaken(at: Vec3, power: ProfessionId): void {
    const c = awakenedColor(power);
    this.ring(at, 0.3, 6.5, 0.9, c);
    this.ring(at, 0.2, 3.6, 0.6, RED);
    this.line({ ...at }, { x: at.x, y: at.y + 2.7, z: at.z }, 0.34, 0.55, c);
    this.burst({ x: at.x, y: at.y + 0.8, z: at.z }, c, 30, 4.2);
  }
  cast(at: Vec3, power: ProfessionId): void { this.ring(at, 1.7, 0.25, cfg.cast, awakenedColor(power)); }
  castEnd(at: Vec3, power: ProfessionId): void {
    this.ring(at, 0.3, 2.4, 0.5, awakenedColor(power));
    this.burst({ x: at.x, y: at.y + 1, z: at.z }, awakenedColor(power), 14, 3);
  }
  blink(from: Vec3, to: Vec3): void {
    const c = awakenedColor("network");
    for (const p of [from, to]) {
      this.line({ ...p }, { x: p.x, y: p.y + 2.6, z: p.z }, 0.5, 0.5, c);
      this.ring(p, 0.2, 1.8, 0.5, c);
      this.burst({ x: p.x, y: p.y + 1, z: p.z }, c, 14, 2.6);
    }
  }
  zap(from: Vec3, to: Vec3): void { this.line(from, to, 0.05, 0.16, awakenedColor("technician")); this.burst(to, awakenedColor("technician"), 6, 2); }
  pop(what: "decoy" | "drone" | "shield" | "field", at: Vec3): void {
    const c = awakenedColor(({ decoy: "programmer", drone: "technician", shield: "security", field: "researcher" } as const)[what]);
    this.burst({ x: at.x, y: at.y + (what === "drone" ? 0 : 1), z: at.z }, c, 22, 3.6);
    this.ring(at, 0.2, what === "field" ? cfg.skills.researcher.range : 1.6, 0.4, c);
  }
  /** The pulse of an analyst, as wide as it reaches. */
  sweep(at: Vec3): void { this.ring(at, 0.5, cfg.skills.analyst.range * 0.5, 1.3, awakenedColor("analyst")); }
  hijack(cameras: readonly Vec3[]): void { for (const p of cameras) this.burst(p, awakenedColor("operator"), 10, 1.6); }
  /** Work finished at a device, for everyone who stands near. */
  finish(at: Vec3): void { this.ring({ ...at, y: at.y - 0.3 }, 0.2, 1.5, 0.7, DONE); this.burst(at, DONE, 16, 2.4); }
  spark(at: Vec3): void { this.burst(at, SPARK, this.low ? 3 : 7, 2.2); }
  /** The grid strikes the boss from all sides. */
  shock(at: Vec3): void {
    const c = awakenedColor("network");
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; this.line({ x: at.x + Math.sin(a) * 3.2, y: at.y + 4, z: at.z + Math.cos(a) * 3.2 }, { x: at.x, y: at.y + 1.3, z: at.z }, 0.08, 0.35, c); }
    this.ring(at, 0.4, 4, 0.7, c);
    this.burst({ x: at.x, y: at.y + 1.5, z: at.z }, c, 24, 4);
  }
  /** The cell opens. */
  breach(at: Vec3): void { this.ring(at, 0.5, 9, 1.4, RED); this.burst({ x: at.x, y: 1.2, z: at.z }, RED, 40, 5); }

  // --- every frame --------------------------------------------------------------------------------------------------

  update(dt: number, spies: Iterable<Charged>, boss: { pos: Vec3; shield: number } | null, fields: readonly FieldView[], drones: readonly (readonly [number, number, number, number])[]): void {
    this.time += dt;
    const swarms = [this.dots, this.shards, this.floor, this.beams, this.domes, this.drones];
    for (const s of swarms) s.begin();
    this.due += dt * (this.low ? 4 : 11);
    const puff = Math.floor(this.due);
    this.due -= puff;
    this.face();

    const people = [...spies];
    for (const s of people) this.charged(s, people, boss, puff);
    if (boss && boss.shield > 0) this.dome(boss.pos, 1.75, 1.75, 1.3, awakenedColor("security"), 0.55);
    const { range } = cfg.skills.researcher;
    for (const f of fields) {
      const c = awakenedColor("researcher"), beat = 0.8 + 0.2 * Math.sin(this.time * 4), light = beat * Math.min(1, f.leftMs / 600);
      this.flat(f, range, c, light);
      this.flat(f, range * ((this.time * 0.5) % 1), c, light * 0.45);
      if (!this.low) this.dome(f, range, 2.4, 0, c, 0.13 * light);
      for (let i = 0; i < puff; i++) this.mote({ x: f.x + (Math.random() - 0.5) * range * 1.5, y: f.y, z: f.z + (Math.random() - 0.5) * range * 1.5 }, 0, 1.3, 0, 1.4, 0.07, c);
    }
    this.fly(drones, dt);
    this.fade(dt);
    for (const s of swarms) s.end();
  }

  clear(): void {
    for (const m of this.motes) m.life = 0;
    this.rings.length = this.lines.length = 0;
    this.flying.clear();
    for (const s of [this.dots, this.shards, this.floor, this.beams, this.domes, this.drones]) { s.begin(); s.end(); }
  }

  /** Shapes drawn in the last frame, for tests. */
  get drawn() { return { shards: this.shards.count, dots: this.dots.count, rings: this.floor.count, domes: this.domes.count, beams: this.beams.count, drones: this.drones.count }; }

  private charged(s: Charged, all: readonly Charged[], boss: { pos: Vec3 } | null, puff: number): void {
    if (!s.power || s.energy < 0.01) return;
    const look = AWAKENED_LOOK[s.power], c = awakenedColor(s.power), e = s.energy, { at } = s, t = this.time;
    this.flat({ x: at.x, y: at.y, z: at.z }, 0.62 + 0.05 * Math.sin(t * 3) + (s.casting ? 0.25 : 0), c, e * (s.casting ? 1.2 : 0.75));
    for (let i = 0; i < puff * (s.casting ? 3 : 1); i++) {
      const a = Math.random() * 7, r = 0.25 + Math.random() * 0.25;
      this.mote({ x: at.x + Math.sin(a) * r, y: at.y + 0.1 + Math.random() * 0.5, z: at.z + Math.cos(a) * r }, 0, 0.9 + Math.random() * 0.7, 0, 0.9, 0.05 * e, Math.random() < 0.3 ? RED : c);
    }
    if (s.shielded) this.dome({ x: at.x, y: at.y, z: at.z }, 0.85, 1.05, 0.85, awakenedColor("security"), 0.6);
    // Energy flows from whoever heals.
    if (s.power === "support" && s.casting) {
      const from = { x: at.x, y: at.y + 1.1, z: at.z }, near = (p: Vec3) => Math.hypot(p.x - at.x, p.z - at.z) <= cfg.skills.support.range;
      const width = 0.07 + 0.03 * Math.sin(t * 20);
      if (boss && near(boss.pos)) this.beam(from, { ...boss.pos, y: boss.pos.y + 1.5 }, width, c, 0.8);
      for (const o of all) if (o !== s && o.power && near(o.at)) this.beam(from, { x: o.at.x, y: o.at.y + 0.9, z: o.at.z }, width * 0.7, c, 0.7);
    }
    const head = s.anchor("head");
    if (!head) return;
    if (!s.lying) for (const x of [0.115, -0.115]) {
      this.p.set(x, 1.12, 0.31);
      Vector3.TransformCoordinatesToRef(this.p, head.getWorldMatrix(), this.p);
      this.s.set(0.24, 0.32, 1);
      Matrix.ComposeToRef(this.s, this.facing, this.p, this.m);
      this.dots.add(this.m, RED, 1.1 * e);
      this.s.scaleInPlace(0.4);
      Matrix.ComposeToRef(this.s, this.facing, this.p, this.m);
      this.dots.add(this.m, WHITE, 0.8 * e);
    }
    const beat = 0.8 + 0.2 * Math.sin(t * 5);
    for (const [bone, x, y, z, w, h, lean] of look.shards) {
      const n = s.anchor(bone);
      if (n) this.shard(n, x, y + 0.012 * Math.sin(t * 2.4 + x * 9), z, w * e, h * e, lean, c, beat);
    }
    if (look.halo) for (let i = 0; i < 6; i++) {
      const a = t * 1.1 + (i * Math.PI) / 3;
      this.shard(head, Math.sin(a) * 0.36, 1.82, Math.cos(a) * 0.36, 0.05 * e, 0.13 * e, 0, c, beat);
    }
  }

  private shard(n: TransformNode, x: number, y: number, z: number, w: number, h: number, lean: number, c: Color3, light: number): void {
    Quaternion.RotationYawPitchRollToRef(0, 0, lean, this.q);
    this.s.set(w * 2, h * 1.4, w * 2);
    this.p.set(x, y, z);
    Matrix.ComposeToRef(this.s, this.q, this.p, this.local);
    this.local.multiplyToRef(n.getWorldMatrix(), this.m);
    this.shards.add(this.m, c, light);
  }

  private flat(p: Vec3, radius: number, c: Color3, light: number): void {
    this.s.set(radius, 1, radius);
    this.p.set(p.x, p.y + 0.035, p.z);
    this.q.copyFromFloats(0, 0, 0, 1);
    Matrix.ComposeToRef(this.s, this.q, this.p, this.m);
    this.floor.add(this.m, c, light);
  }

  private dome(p: Vec3, wide: number, high: number, up: number, c: Color3, light: number): void {
    this.s.set(wide, high, wide);
    this.p.set(p.x, p.y + up, p.z);
    Quaternion.RotationYawPitchRollToRef(this.time * 0.4, 0, 0, this.q);
    Matrix.ComposeToRef(this.s, this.q, this.p, this.m);
    this.domes.add(this.m, c, light);
  }

  private beam(from: Vec3, to: Vec3, width: number, c: Color3, light: number): void {
    const { dir, up } = SOFT;
    dir.set(to.x - from.x, to.y - from.y, to.z - from.z);
    const length = dir.length();
    if (length < 0.01) return;
    dir.scaleInPlace(1 / length);
    up.set(0, 0, 1);
    Quaternion.FromUnitVectorsToRef(up, dir, this.q);
    this.s.set(width, width, length);
    this.p.set((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
    Matrix.ComposeToRef(this.s, this.q, this.p, this.m);
    this.beams.add(this.m, c, light);
  }

  private fly(drones: readonly (readonly [number, number, number, number])[], dt: number): void {
    for (const owner of this.flying.keys()) if (!drones.some((d) => d[0] === owner)) this.flying.delete(owner);
    for (const [owner, x, y, z] of drones) {
      let p = this.flying.get(owner);
      this.p.set(x / 100, y / 100, z / 100);
      if (!p) this.flying.set(owner, p = this.p.clone());
      Vector3.LerpToRef(p, this.p, 1 - Math.exp(-14 * dt), p); // snapshots come every 67 ms
      this.s.setAll(1);
      Quaternion.RotationYawPitchRollToRef(this.time * 1.4, 0, 0, this.q);
      Matrix.ComposeToRef(this.s, this.q, p, this.m);
      this.drones.add(this.m, WHITE, 1);
      this.flat({ x: p.x, y: p.y - 0.12, z: p.z }, 0.34, awakenedColor("technician"), 0.8);
    }
  }

  private fade(dt: number): void {
    for (const m of this.motes) {
      if (m.life <= 0) continue;
      m.life -= dt;
      const k = Math.max(0, m.life / m.total);
      m.pos.addInPlaceFromFloats(m.vel.x * dt, m.vel.y * dt, m.vel.z * dt);
      m.vel.scaleInPlace(Math.exp(-1.8 * dt));
      this.s.set(m.size * k, m.size * 1.7 * k, m.size * k);
      Quaternion.RotationYawPitchRollToRef(this.time * 3 + m.total * 9, 0, 0, this.q);
      Matrix.ComposeToRef(this.s, this.q, m.pos, this.m);
      this.shards.add(this.m, m.color, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]!;
      r.life -= dt;
      if (r.life <= 0) { this.rings.splice(i, 1); continue; }
      const k = 1 - r.life / r.total, out = 1 - (1 - k) ** 2;
      this.flat(r, r.from + (r.to - r.from) * out, r.color, 1.5 * (1 - k));
    }
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i]!;
      l.life -= dt;
      if (l.life <= 0) { this.lines.splice(i, 1); continue; }
      const k = l.life / l.total;
      this.beam(l.from, l.to, l.width * k, l.color, k);
    }
  }

  private ring(at: Vec3, from: number, to: number, life: number, color: Color3): void {
    if (this.rings.length >= 12) this.rings.shift();
    this.rings.push({ x: at.x, y: at.y, z: at.z, from, to, life, total: life, color });
  }
  private line(from: Vec3, to: Vec3, width: number, life: number, color: Color3): void {
    if (this.lines.length >= 12) this.lines.shift();
    this.lines.push({ from: new Vector3(from.x, from.y, from.z), to: new Vector3(to.x, to.y, to.z), width, life, total: life, color });
  }
  private burst(at: Vec3, color: Color3, count: number, speed: number): void {
    for (let i = 0; i < (this.low ? count / 3 : count); i++) {
      const a = Math.random() * 7, up = Math.random() * 1.4 - 0.3, v = speed * (0.4 + Math.random() * 0.6);
      this.mote(at, Math.sin(a) * v, up * v, Math.cos(a) * v, 0.5 + Math.random() * 0.4, 0.09, i % 4 ? color : RED);
    }
  }
  /** Takes the oldest one when all are in use. */
  private mote(at: Vec3, vx: number, vy: number, vz: number, life: number, size: number, color: Color3): void {
    const m = this.motes[this.nextMote = (this.nextMote + 1) % this.motes.length]!;
    m.pos.set(at.x, at.y, at.z);
    m.vel.set(vx, vy, vz);
    m.life = m.total = life;
    m.size = size;
    m.color = color;
  }

  /** Dots are turned towards the camera. */
  private face(): void {
    const camera = this.scene.activeCamera;
    if (!camera) return;
    camera.getViewMatrix().invertToRef(this.local);
    this.local.decompose(undefined, this.facing);
  }

  /** Solid, with a different brightness on each side, so that it reads as a body on bright and dark ground. */
  private crystal(mesh: Mesh): Mesh {
    const m = new StandardMaterial(mesh.name, this.scene), n = mesh.getTotalVertices(), normals = mesh.getVerticesData("normal")!, tones = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const t = 0.72 + 0.28 * normals[i * 3 + 1]! + 0.16 * normals[i * 3]!; tones.set([t, t, t, 1], i * 4); }
    mesh.setVerticesData("color", tones);
    m.disableLighting = true;
    m.emissiveColor = Color3.White();
    m.specularColor = Color3.Black();
    mesh.material = m;
    return mesh;
  }

  private glow(mesh: Mesh, texture: Texture | null): Mesh {
    const m = new StandardMaterial(mesh.name, this.scene);
    m.disableLighting = true;
    m.emissiveColor = Color3.White();
    m.specularColor = Color3.Black();
    if (texture) m.opacityTexture = texture; else m.alpha = 0.98;
    m.alphaMode = Constants.ALPHA_ADD;
    m.backFaceCulling = false;
    m.disableDepthWrite = true;
    mesh.material = m;
    return mesh;
  }
}

/** A white picture whose strength at (x, y), both -1 to 1, comes from `f`. */
function picture(scene: Scene, f: (x: number, y: number) => number): Texture {
  const n = 128, data = new Uint8Array(n * n * 4).fill(255);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) data[(y * n + x) * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0, f((x / (n - 1)) * 2 - 1, (y / (n - 1)) * 2 - 1))));
  const t = RawTexture.CreateRGBATexture(data, n, n, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  t.hasAlpha = true;
  return t;
}

/** Four rotors around a round body with one red eye all around. */
function droneMesh(scene: Scene): Mesh {
  const parts: [Mesh, string][] = [[CreateSphere("b", { diameterX: 0.34, diameterY: 0.2, diameterZ: 0.34, segments: 8 }, scene), "#273043"], [CreateCylinder("e", { height: 0.05, diameter: 0.355, tessellation: 16 }, scene), "#ff4a3d"]];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4, x = Math.sin(a), z = Math.cos(a);
    const arm = CreateBox("a", { width: 0.04, height: 0.03, depth: 0.26 }, scene); arm.position.set(x * 0.24, 0.03, z * 0.24); arm.rotation.y = a;
    const rotor = CreateCylinder("r", { height: 0.02, diameter: 0.24, tessellation: 12 }, scene); rotor.position.set(x * 0.36, 0.07, z * 0.36);
    parts.push([arm, "#475569"], [rotor, "#c084fc"]);
  }
  for (const [m, hex] of parts) {
    const c = Color3.FromHexString(hex), colours = new Float32Array(m.getTotalVertices() * 4);
    for (let i = 0; i < colours.length; i += 4) colours.set([c.r, c.g, c.b, 1], i);
    m.setVerticesData("color", colours);
  }
  const mesh = Mesh.MergeMeshes(parts.map(([m]) => m), true)!;
  mesh.name = "fxDrone";
  const m = new StandardMaterial("fxDrone", scene);
  m.specularColor = Color3.Black();
  m.emissiveColor = new Color3(0.45, 0.45, 0.45);
  mesh.material = m;
  return mesh;
}
