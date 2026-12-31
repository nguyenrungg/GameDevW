import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateIcoSphere } from "@babylonjs/core/Meshes/Builders/icoSphereBuilder";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { findCeiling, matchConfig, type BossAction, type BossInfo, type GameMap } from "@its/shared";
import type { Models } from "./Models.ts";
import type { Puppet } from "./Puppet.ts";

/** Clip shown for each action that has its own. Everything else is standing, walking or running. */
const CLIPS: Partial<Record<BossAction, string>> = { slam: "slam", charge: "charge", charging: "charging", pulse: "pulse", stunned: "stunned", roar: "roar" };

/** The boss: follows the positions from the server and plays the clip of its action. Plain shapes until the model is loaded. */
export class BossView {
  readonly target = { x: 0, y: 0, z: 0, heading: 0, seen: false };
  /** 0-1 through a pair of steps. A foot comes down at 0 and at one half. */
  footfall = 0;
  private readonly root: TransformNode;
  private readonly plain: Mesh[] = [];
  private readonly arms: TransformNode[] = [];
  private readonly dark: StandardMaterial;
  private models: Models | null = null;
  private puppet: Puppet | null = null;
  private shadows: ShadowGenerator | null = null;
  action: BossAction = "idle";
  /** Clip of the current action; null while it moves freely. */
  private clip: string | null = null;
  /** Seconds since the clip began. */
  private since = 0;
  private stage = 1;
  private speed = 0;
  private shownSpeed = 0;
  private step = 0;
  private time = 0;

  constructor(scene: Scene, private readonly map: GameMap) {
    this.root = new TransformNode("boss", scene);
    const dark = this.dark = material("bossBody", "#4c1d1d", 0, scene), light = material("bossGlow", "#ef4444", 0.8, scene);
    const part = (m: Mesh, mat: StandardMaterial, parent: TransformNode, x: number, y: number, z: number) => {
      m.convertToFlatShadedMesh();
      m.material = mat;
      m.parent = parent;
      m.position.set(x, y, z);
      m.isPickable = false;
      this.plain.push(m);
    };
    part(CreateCylinder("bossTorso", { height: 1.3, diameterTop: 1.5, diameterBottom: 0.9, tessellation: 7 }, scene), dark, this.root, 0, 1.55, 0);
    part(CreateIcoSphere("bossHead", { radius: 0.36, subdivisions: 1 }, scene), dark, this.root, 0, 2.35, 0.1);
    part(CreateBox("bossEyes", { width: 0.42, height: 0.1, depth: 0.1 }, scene), light, this.root, 0, 2.38, 0.4);
    for (const side of [1, -1]) {
      part(CreateCylinder(`bossLeg${side}`, { height: 0.95, diameterTop: 0.45, diameterBottom: 0.35, tessellation: 6 }, scene), dark, this.root, side * 0.3, 0.47, 0);
      const arm = new TransformNode(`bossArm${side}`, scene);
      arm.parent = this.root;
      arm.position.set(side * 0.85, 2, 0);
      this.arms.push(arm);
      part(CreateCylinder(`bossFist${side}`, { height: 1.35, diameterTop: 0.35, diameterBottom: 0.55, tessellation: 6 }, scene), dark, arm, 0, -0.6, 0);
    }
    this.root.setEnabled(false);
  }

  useModels(models: Models): void {
    this.models = models;
    this.puppet = models.body(models.boss, this.root, models.bossMaterial, { side: 2.2, height: 3.6 }, 16);
    for (const m of this.plain) m.dispose();
    this.plain.length = 0;
    this.castShadows(this.shadows);
  }

  castShadows(g: ShadowGenerator | null): void {
    this.shadows = g;
    const meshes: AbstractMesh[] = this.puppet ? [this.puppet.near] : this.plain;
    if (g) for (const m of meshes) g.addShadowCaster(m, false);
  }

  /** `null` hides the boss. */
  set(info: BossInfo | null): void {
    const at = info?.at ?? null, t = this.target;
    this.root.setEnabled(at !== null);
    if (!at) { t.seen = false; return; }
    t.x = at[0] / 100;
    t.y = at[1] / 100;
    t.z = at[2] / 100;
    t.heading = at[3] / 100;
    if (!t.seen) { this.root.position.set(t.x, t.y, t.z); this.root.rotation.y = t.heading; this.clip = null; this.action = "idle"; }
    t.seen = true;
    this.speed = at[4] / 100;
    if (at[5] !== this.action) this.begin(at[5]);
    // Low ceilings make it duck; each stage makes it a little bigger and brighter.
    this.stage = info!.stage;
    const low = findCeiling(this.map.boxes, t.x, t.z, 0.6, t.y + 1.5, t.y + 2.8);
    const size = 1 + (this.stage - 1) * 0.06;
    this.root.scaling.set(size, low === null ? size : (low - t.y) / 2.75, size);
    this.dark.emissiveColor.set(0.12 * (this.stage - 1), 0, 0);
  }

  private begin(action: BossAction): void {
    // After a blow the clip that belongs to it runs out.
    const blow = this.action === "charging" ? "charge" : this.action;
    const next = CLIPS[action] ?? (action === "recover" && ["slam", "charge", "pulse"].includes(blow) ? `${blow}End` : null);
    this.action = action;
    if (next === this.clip) return;
    // The end of a warning and the start of its blow are the same pose, so that change can be hard.
    if (this.puppet && !next?.endsWith("End") && next !== "charging") this.puppet.soften(0.22);
    this.clip = next;
    this.since = 0;
  }

  update(dt: number): void {
    const t = this.target;
    if (!t.seen) return;
    this.time += dt;
    this.since += dt;
    // Snapshots come every 67 ms; this follows them without visible steps.
    const k = 1 - Math.exp(-14 * dt);
    const p = this.root.position;
    p.x += (t.x - p.x) * k;
    p.y += (t.y - p.y) * k;
    p.z += (t.z - p.z) * k;
    this.root.rotation.y += Math.atan2(Math.sin(t.heading - this.root.rotation.y), Math.cos(t.heading - this.root.rotation.y)) * k;
    if (this.puppet) this.animate(this.puppet, dt); else this.swing(dt);
  }

  private animate(p: Puppet, dt: number): void {
    const { clips, info } = p.kit;
    this.shownSpeed += (this.speed - this.shownSpeed) * (1 - Math.exp(-8 * dt));
    if (this.clip) {
      const { frames } = clips.get(this.clip)!;
      const f = this.clip === "charging" ? ((this.since * matchConfig.boss.attacks.charge.speed) / info.metres["charging"]!) * frames : this.since * 30;
      p.add(this.clip, this.clip === "charging" || this.clip === "stunned" ? f % frames : Math.min(f, frames), 1);
      if (this.clip === "charging") this.footfall = (f / frames) % 1;
    } else {
      const s = this.shownSpeed, move = Math.min(1, s / 1.2), run = Math.min(1, Math.max(0, (s - 2.8) / 1.3));
      this.step = (this.step + (s * dt) / (info.metres["walk"]! * (1 - run) + info.metres["run"]! * run)) % 1;
      this.footfall = this.step;
      const at = (name: string, u: number) => u * clips.get(name)!.frames;
      p.add("idle", at("idle", (this.time / 2.4) % 1), Math.max(0.002, 1 - move));
      p.add("walk", at("walk", this.step), move * (1 - run));
      p.add("run", at("run", this.step), move * run);
    }
    p.show(dt);
    // The core burns hotter with every stage, and flares up as a warning before a blow.
    const warn = this.clip && /^(slam|charge|pulse)$/.test(this.clip) ? Math.min(1, this.since) : 0;
    const beat = 0.85 + 0.15 * Math.sin(this.time * (3 + 3 * this.stage)) + (Math.sin(this.time * 23) > 0.93 ? -0.35 : 0);
    this.models!.bossMaterial.emissiveIntensity = (1.1 + 0.9 * this.stage + 2.4 * warn) * beat;
  }

  private swing(dt: number): void {
    const a0 = this.action;
    const lift = a0 === "slam" ? -2.8 : a0 === "pulse" || a0 === "roar" ? -2.2 + Math.sin(this.time * 30) * 0.15 : a0 === "charge" || a0 === "charging" ? 1 : a0 === "stunned" ? 0.3 : 0;
    this.arms.forEach((a, i) => {
      const swing = lift || Math.sin(this.time * 7) * 0.12 * this.speed * (i ? 1 : -1);
      a.rotation.x += (swing - a.rotation.x) * (1 - Math.exp(-10 * dt));
    });
    this.root.rotation.x = a0 === "stunned" || a0 === "charging" ? 0.25 : 0;
  }
}

function material(name: string, hex: string, glow: number, scene: Scene): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = Color3.FromHexString(hex);
  m.specularColor = Color3.Black();
  if (glow) m.emissiveColor = m.diffuseColor.scale(glow);
  return m;
}
