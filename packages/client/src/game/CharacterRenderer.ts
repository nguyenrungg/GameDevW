import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateIcoSphere } from "@babylonjs/core/Meshes/Builders/icoSphereBuilder";
import type { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh";
import "@babylonjs/core/Meshes/instancedMesh";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { matchConfig, weaponIds, weapons, type LookId, type ProfessionId, type Vec3 } from "@its/shared";
import type { Look, Models, SuitColor } from "./Models.ts";
import type { Puppet } from "./Puppet.ts";
import type { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { awakenedColor, type Charged } from "./AwakeningFx.ts";

type PartName = "torso" | "head" | "hair" | "visor" | "limb" | "weapon";

/** One colour per slot, so 15 players can be told apart. The lobby shows the same colours. */
const SHIRTS = [
  "#3b82f6", "#ef4444", "#22c55e", "#eab308", "#a855f7", "#f97316", "#14b8a6", "#ec4899",
  "#f8fafc", "#475569", "#84cc16", "#92400e", "#1e3a8a", "#fda4af", "#67e8f9",
];
export const shirtOf = (slot: number): string => SHIRTS[slot % SHIRTS.length]!;

export interface Pose {
  pos: Vec3;
  /** Horizontal speed in m/s. */
  speed: number;
  /** Direction of movement, used while moving. */
  heading: number;
  crouched: boolean;
  grounded: boolean;
  downed?: boolean;
  /** Turn toward `heading` and swing, even when standing. */
  attacking?: boolean;
  /** 0 for none, otherwise index + 1 in `weaponIds`. */
  weapon?: number;
  /** What the hands do. */
  busy?: "revive" | "work" | null;
  /** Health; a drop shows as a flinch. */
  hp?: number;
  /** Has just become a ghost: falls down for good. */
  dead?: boolean;
  /** A spy after the awakening, one who is using the new skill, and one behind a shield. */
  awakened?: boolean;
  casting?: boolean;
  shielded?: boolean;
}

const WEAPON_LOOK: [string, number, number][] = [["#e2e8f0", 0.4, 1], ["#e2e8f0", 0.95, 1.2], ["#b45309", 0.85, 2.6], ["#1f2937", 0.5, 2]]; // colour, length, thickness

interface Body {
  readonly meshes: readonly AbstractMesh[];
  /** 0-1 through a pair of steps. A foot comes down at 0 and at one half. */
  readonly step: number;
  setShirt(slot: number): void;
  setVisible(visible: boolean): void;
  /** `y` is the height of the feet, smoothed on stairs. */
  update(pose: Pose, y: number, dt: number): void;
  /** Reacts to a blow. */
  flinch?(): void;
  dispose(): void;
}

/** Makes characters: plain ones at first, models as soon as they are loaded. */
export class CharacterRenderer {
  private readonly parts: Record<PartName, Mesh>;
  private readonly all = new Set<Character>();
  private models: Models | null = null;
  private shadows: ShadowGenerator | null = null;

  constructor(private readonly scene: Scene) {
    const mat = new StandardMaterial("character", scene);
    mat.specularColor = Color3.Black();
    const add = (m: Mesh): Mesh => {
      m.convertToFlatShadedMesh();
      m.registerInstancedBuffer("color", 4);
      m.instancedBuffers.color = new Color4(1, 1, 1, 1);
      m.material = mat;
      m.isVisible = false;
      m.isPickable = false;
      return m;
    };
    this.parts = {
      torso: add(CreateCylinder("torso", { height: 0.62, diameterTop: 0.5, diameterBottom: 0.36, tessellation: 7 }, scene)),
      head: add(CreateIcoSphere("head", { radius: 0.18, subdivisions: 1 }, scene)),
      hair: add(CreateIcoSphere("hair", { radius: 0.2, subdivisions: 1 }, scene)),
      visor: add(CreateBox("visor", { width: 0.27, height: 0.07, depth: 0.08 }, scene)),
      weapon: add(CreateBox("weapon", { width: 0.06, height: 0.1, depth: 1 }, scene)),
      limb: add(CreateCylinder("limb", { height: 0.8, diameterTop: 0.17, diameterBottom: 0.13, tessellation: 6 }, scene)),
    };
  }

  create(slot: number, look: LookId = "default"): Character {
    const c = new Character(slot, look, () => this.all.delete(c), () => this.dress(c));
    this.all.add(c);
    this.dress(c);
    return c;
  }

  /** Everyone changes from the plain shape to the model. */
  useModels(models: Models): void {
    this.models = models;
    for (const c of this.all) this.dress(c);
  }

  castShadows(g: ShadowGenerator | null): void {
    this.shadows = g;
    for (const c of this.all) c.castShadows(g);
  }

  private dress(c: Character): void {
    const { models } = this, id = c.look;
    if (!models) return this.put(c, new PlainBody(this.scene, this.parts, c.slot));
    // The first character stands in until the chosen one is loaded.
    if (id === "default" || !c.modelled) this.put(c, new ModelBody(this.scene, models, models.standardLook));
    if (id === "default") return;
    models.take(id).then((look) => {
      if (this.scene.isDisposed) return;
      if (!this.all.has(c) || c.look !== id) return models.giveBack(look);
      this.put(c, new ModelBody(this.scene, models, look));
    }, (e: unknown) => { if (!this.scene.isDisposed) console.error("A character could not be loaded; the first one stays.", e); });
  }

  private put(c: Character, body: Body): void {
    c.wear(body);
    c.castShadows(this.shadows);
  }
}

/** One person. Keeps what does not depend on how the body is drawn. */
export class Character implements Charged {
  /** Real profession of an awakened spy, which everyone knows by then. */
  power: ProfessionId | null = null;
  energy = 0;
  readonly at: Vec3 = { x: 0, y: 0, z: 0 };
  casting = false;
  shielded = false;
  lying = false;
  /** Seconds left of the change itself. */
  private changing = 0;
  private time = 0;
  private body: Body | null = null;
  private y: number | null = null;
  private visible = true;
  job: ProfessionId | null = null;

  constructor(public slot: number, public look: LookId, private readonly forget: () => void, private readonly change: () => void) {}

  get modelled(): boolean { return this.body instanceof ModelBody; }
  /** The character that is really shown: the chosen one may still be on its way. */
  get shown(): LookId { return this.body instanceof ModelBody ? this.body.look.id : "default"; }

  /** Chooses the character. It never changes anything but the picture. */
  setLook(look: LookId): void {
    if (look === this.look) return;
    this.look = look;
    this.change();
  }

  wear(body: Body): void {
    this.body?.dispose();
    this.body = body;
    body.setShirt(this.slot);
    body.setVisible(this.visible);
    if (body instanceof ModelBody) body.setJob(this.job);
  }

  castShadows(g: ShadowGenerator | null): void {
    if (g) for (const m of this.body!.meshes) g.addShadowCaster(m, false);
  }

  /** Colour by room slot. */
  setShirt(slot: number): void { this.slot = slot; this.body!.setShirt(slot); }

  /** Shows the mark of a profession. Only ever pass the profession a player claims: the real one is a secret. */
  setJob(claimed: ProfessionId | null): void {
    this.job = claimed;
    if (this.body instanceof ModelBody) this.body.setJob(claimed);
  }

  /** 0-1 through a pair of steps. A foot comes down at 0 and at one half. */
  get step(): number { return this.body!.step; }

  /** Rises from the floor for a moment while the change happens. */
  awaken(): void { this.changing = matchConfig.awakening.time; }
  anchor(bone: string): TransformNode | null { return this.visible && this.body instanceof ModelBody ? this.body.atRest(bone) : null; }

  setVisible(visible: boolean): void { if (visible !== this.visible) this.body!.setVisible(this.visible = visible); }

  /** Visual height, smoothed on stairs. The camera uses it too. */
  get visualY(): number { return this.y ?? 0; }

  flinch(): void { this.body?.flinch?.(); }

  update(pose: Pose, dt: number): void {
    // Small steps are smoothed. Falls and respawns follow exactly.
    const gap = this.y === null ? 1 : Math.abs(pose.pos.y - this.y);
    this.y = !pose.grounded || gap > 0.5 ? pose.pos.y : this.y! + (pose.pos.y - this.y!) * (1 - Math.exp(-18 * dt));
    this.changing = Math.max(0, this.changing - dt);
    this.time = (this.time + dt) % 600;
    this.energy += (Number((pose.awakened ?? false) && !pose.dead) * (pose.downed ? 0.35 : 1) - this.energy) * (1 - Math.exp(-2.6 * dt));
    this.casting = pose.casting ?? false;
    this.shielded = pose.shielded ?? false;
    this.lying = (pose.downed || pose.dead) ?? false;
    Object.assign(this.at, pose.pos);
    if (this.body instanceof ModelBody) this.body.charge(this.power, this.energy, this.time, 1 - this.changing / matchConfig.awakening.time, this.casting);
    this.body!.update(pose, this.y, dt);
  }

  dispose(): void { this.forget(); this.body!.dispose(); }
}

/** Clips that do not loop, with the pause before they are shown again, in frames. */
const ONCE: Record<string, number> = { Jump: 12, Attack: 24, Hurt: 30, Death: 36 };

const smooth = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** The Blender model with its clips. Also used by the character screen. */
export class ModelBody implements Body {
  readonly meshes: AbstractMesh[];
  private readonly root: TransformNode;
  private readonly puppet: Puppet;
  private readonly suit: { material: PBRMaterial; tint: SuitColor };
  private readonly hand: TransformNode;
  /** Nodes that take things placed in the rest pose of the model along with a bone. */
  private readonly restBones = new Map<string, TransformNode>();
  private readonly held = new Map<number, TransformNode>();
  private readonly marks = new Map<ProfessionId, TransformNode>();
  private weapon = 0;
  private yaw: number | null = null;
  private crouch = 0;
  private air = 0;
  private down = 0;
  step = Math.random();
  private time = Math.random() * 9;
  /** Frames since the last blow or shot. */
  private struck = 99;
  private wasAttacking = false;
  private aim = 0;
  private hold = 0;
  private revive = 0;
  private work = 0;
  /** Frames since the last loss of health. */
  private hurt = 99;
  flinch(): void { this.hurt = 0; }
  private hp: number | null = null;
  /** Frames since the feet left the ground, and since death. */
  private airTime = 0;
  private death = -1;
  private lastY: number | null = null;
  private rise = 0;
  /** Its Z axis points up, so scaling that closes the eyes. */
  private readonly eyes: TransformNode;
  private blink = 1 + Math.random() * 3;

  /** Takes over one use of `look` and gives it back at the end. */
  constructor(scene: Scene, private readonly models: Models, readonly look: Look) {
    this.root = new TransformNode("player", scene);
    this.suit = models.suit(look);
    this.puppet = models.body(look.kit, this.root, this.suit.material, { side: 1.6, height: 2.3 }, 10);
    this.meshes = [this.puppet.near];
    this.eyes = this.puppet.bone("eyes");
    const { grip, lower } = look.kit.info;
    this.hand = new TransformNode("hand", scene);
    this.hand.parent = this.atRest("hand.R");
    this.hand.position.set(...grip);
    this.hand.rotationQuaternion = Quaternion.RotationAxis(new Vector3(0, 0, 1), (lower * Math.PI) / 180);
  }

  /** Carries things placed in the rest pose of the model along with a bone. */
  atRest(bone: string): TransformNode {
    let n = this.restBones.get(bone);
    if (!n) {
      const b = this.puppet.bone(bone);
      n = new TransformNode(`rest-${bone}`, this.root.getScene());
      n.parent = b;
      n.rotationQuaternion = new Quaternion();
      this.look.kit.rest(bone).decompose(n.scaling, n.rotationQuaternion, n.position);
      this.restBones.set(bone, n);
    }
    return n;
  }

  private lift = 0;
  private channel = 0;
  private channels = false;

  /** `change` goes from 0 to 1 while a spy awakens and is 1 at any other time. */
  charge(power: ProfessionId | null, energy: number, time: number, change: number, casting: boolean): void {
    const { tint } = this.suit;
    if (power) awakenedColor(power).toLinearSpaceToRef(tint.glow);
    // Flares up during the change and while a skill is prepared.
    tint.energy = power ? energy * (1 + 1.6 * Math.sin(Math.PI * change) + (casting ? 0.8 : 0)) : 0;
    tint.time = time;
    this.lift = change < 1 ? smooth(0, 0.25, change) * (1 - smooth(0.7, 1, change)) : 0;
    this.channels = casting;
  }

  setShirt(slot: number): void {
    const c = Color3.FromHexString(shirtOf(slot)).toLinearSpace();
    // Cloth is duller than the dot of the same colour in the lobby.
    const grey = (c.r + c.g + c.b) / 3;
    this.suit.tint.share = 1;
    this.suit.tint.color.set(grey * 0.12 + c.r * 0.78, grey * 0.12 + c.g * 0.78, grey * 0.12 + c.b * 0.78);
  }

  /** The colours of the design itself. */
  setOriginalColor(): void {
    Color3.FromHexString("#2760d2").toLinearSpaceToRef(this.suit.tint.color);
    this.suit.tint.share = this.look.id === "default" ? 1 : 0;
  }

  setVisible(visible: boolean): void { this.root.setEnabled(visible); }

  setJob(job: ProfessionId | null): void {
    for (const [id, n] of this.marks) n.setEnabled(id === job);
    if (!job || this.marks.has(job)) return;
    const { node } = this.models.prop(`chibi_${job}`);
    const bone = this.models.carrier(`chibi_${job}`);
    node.parent = this.atRest(bone);
    // Made for the first character: moved out a little where headwear, straps or a bag are in the way.
    if (bone === "head") node.scaling.x = this.look.kit.info.beside ?? 1;
    else if (this.look.id !== "default") node.scaling.z = 1.07;
    this.marks.set(job, node);
  }

  private setWeapon(index: number): void {
    if (index === this.weapon) return;
    this.held.get(this.weapon)?.setEnabled(false);
    this.weapon = index;
    if (!index) return;
    let n = this.held.get(index);
    if (!n) {
      const id = weaponIds[index - 1]!;
      n = this.models.prop(id).node;
      n.parent = this.hand;
      if (weapons[id].kind === "gun") n.rotation.x = Math.PI / 2; // along the arm
      this.held.set(index, n);
    }
    n.setEnabled(true);
  }

  update(pose: Pose, y: number, dt: number): void {
    const ease = (rate: number) => 1 - Math.exp(-rate * dt);
    const { puppet: p } = this;
    this.root.position.set(pose.pos.x, y, pose.pos.z);
    this.yaw ??= pose.heading;
    if (pose.speed > 0.3 || pose.attacking) this.yaw += Math.atan2(Math.sin(pose.heading - this.yaw), Math.cos(pose.heading - this.yaw)) * ease(14);
    this.root.rotation.y = this.yaw;
    this.setWeapon(pose.downed ? 0 : pose.weapon ?? 0);

    this.crouch += (Number(pose.crouched) - this.crouch) * ease(14);
    this.air += (Number(!pose.grounded) - this.air) * ease(pose.grounded ? 16 : 9);
    this.down += (Number(pose.downed ?? false) - this.down) * ease(7);
    this.time = (this.time + dt) % 600;
    const { metres } = this.look.kit.info;
    const move = smooth(0, 1.2, pose.speed), run = smooth(1.8, 3.4, pose.speed), sprint = smooth(4.4, 6, pose.speed), c = this.crouch;
    const stride = (metres["Walk"]! * (1 - run) + metres["Run"]! * run) * (1 - sprint) + metres["Sprint"]! * sprint;
    this.step = (this.step + (pose.speed * dt) / (stride * (1 - c) + metres["CrouchWalk"]! * c)) % 1;
    const vy = this.lastY === null || dt <= 0 ? 0 : (pose.pos.y - this.lastY) / dt;
    this.lastY = pose.pos.y;
    this.rise += (Math.max(-12, Math.min(12, vy)) - this.rise) * ease(20);
    this.airTime = pose.grounded ? 0 : this.airTime + dt * 30;
    // Clips of different length are kept in step: all have the left foot in front at the start.
    const at = (name: string, k: number) => k * this.look.kit.clips.get(name)!.frames;
    const loop = (name: string) => at(name, (this.time * 30 / this.look.kit.clips.get(name)!.frames) % 1);
    if (pose.dead) this.death = this.death < 0 ? (this.down > 0.5 ? 26 : 0) : this.death + dt * 30;
    else this.death = -1;
    if (this.death >= 0) {
      p.add("Death", Math.min(this.death, 45), 1);
      this.eyes.scaling.z += (0.12 - this.eyes.scaling.z) * ease(12);
      p.show(dt);
      return;
    }
    this.revive += (Number(pose.busy === "revive" && pose.speed < 0.5) - this.revive) * ease(9);
    this.work += (Number(pose.busy === "work" && pose.speed < 0.5) - this.work) * ease(9);
    const up = 1 - this.down, ground = up * (1 - this.air) * (1 - this.revive), fall = this.air * smooth(1.5, -3, this.rise);
    p.add("Idle", loop("Idle"), Math.max(0.002, ground * (1 - c) * (1 - move)));
    p.add("Walk", at("Walk", this.step), ground * (1 - c) * move * (1 - run));
    p.add("Run", at("Run", this.step), ground * (1 - c) * move * run * (1 - sprint));
    p.add("Sprint", at("Sprint", this.step), ground * (1 - c) * move * sprint);
    p.add("Crouch", loop("Crouch"), ground * c * (1 - move));
    p.add("CrouchWalk", at("CrouchWalk", this.step), ground * c * move);
    p.add("Jump", Math.min(3 + this.airTime, 14), up * (this.air - fall));
    p.add("Fall", loop("Fall"), up * fall);
    p.add("Revive", loop("Revive"), up * (1 - this.air) * this.revive);
    p.add("Downed", loop("Downed"), this.down);
    if (this.lift > 0) { // floats with the arms spread while the change happens
      p.add("Fall", loop("Fall"), 6 * this.lift * up);
      this.root.position.y += 0.42 * this.lift * up;
    }

    // Weapons use the upper body, whatever the legs do.
    const gun = this.weapon > 0 && weapons[weaponIds[this.weapon - 1]!].kind === "gun";
    this.struck += dt * 30;
    if (pose.attacking && this.weapon && (!this.wasAttacking || this.struck > 10)) this.struck = 0;
    this.wasAttacking = pose.attacking ?? false;
    this.hold += (Number(this.weapon > 0) - this.hold) * ease(10);
    this.aim += (Number(gun && this.struck < 40) - this.aim) * ease(this.struck < 40 ? 30 : 6);
    const free = up * (1 - this.revive);
    p.over("Hold", loop("Hold"), this.hold * free);
    this.channel += (Number(this.channels) - this.channel) * ease(12);
    p.over("Interact", loop("Interact"), Math.max(this.work, this.channel) * free);
    p.over("Aim", loop("Aim"), this.aim * free);
    if (this.weapon) p.over(gun ? "Shoot" : "Attack", this.struck, up * (1 - smooth(gun ? 6 : 9, gun ? 10 : 15, this.struck)));
    if (pose.hp !== undefined) {
      if (this.hp !== null && pose.hp < this.hp - 0.5) this.flinch();
      this.hp = pose.hp;
    }
    this.hurt += dt * 30;
    p.over("Hurt", Math.min(this.hurt, 12), up * (1 - smooth(6, 12, this.hurt)));
    this.wink(pose.downed ?? false, dt);
    p.show(dt);
  }

  // -- on the pedestal of the character screen
  private shown = "Idle";
  private shownAt = 0;

  /** Compiles the shader before the body is seen. */
  ready(): Promise<unknown> {
    this.suit.material.maxSimultaneousLights = 3;
    return this.suit.material.forceCompilationAsync(this.puppet.near);
  }

  /** Chooses the clip that `stand` shows. Clips that end are played again after a pause. */
  preview(clip: string): void {
    this.shown = clip;
    this.shownAt = 0;
    const kind = clip === "Aim" ? "gun" : clip === "Attack" ? "melee" : null;
    this.setWeapon(kind ? weaponIds.findIndex((id) => weapons[id].kind === kind) + 1 : 0);
    this.puppet.soften(0.22);
  }

  /** Stands on one spot and shows the chosen clip at the speed it was made for. */
  stand(x: number, y: number, z: number, yaw: number, env: BaseTexture, dt: number): void {
    this.root.position.set(x, y, z);
    this.root.rotation.y = yaw;
    const m = this.suit.material;
    if (m.reflectionTexture !== env) m.reflectionTexture = env;
    m.environmentIntensity = 0.42;
    m.reflectionColor.set(1, 1, 1);
    this.time = (this.time + dt) % 600;
    this.shownAt += dt * 30;
    const p = this.puppet, clips = this.look.kit.clips, frames = clips.get(this.shown)!.frames;
    const once = ONCE[this.shown];
    if (once !== undefined && this.shownAt > frames + once) { this.shownAt = 0; p.soften(0.25); }
    const t = once === undefined ? this.shownAt % frames : Math.min(this.shownAt, frames);
    const idle = (this.time * 30) % clips.get("Idle")!.frames;
    if (clips.get(this.shown)!.bones) {
      p.add("Idle", idle, 1);
      if (this.weapon) p.over("Hold", (this.time * 30) % clips.get("Hold")!.frames, 1);
      p.over(this.shown, t, once === undefined ? 1 : 1 - smooth(frames * 0.6, frames, this.shownAt));
    } else if (this.shown === "Hurt") {
      p.add("Idle", idle, 1);
      p.over("Hurt", t, 1 - smooth(6, 12, this.shownAt));
    } else p.add(this.shown, t, 1);
    this.hurt = this.shown === "Hurt" ? this.shownAt : 99;
    this.wink(this.shown === "Downed" || (this.shown === "Death" && this.shownAt > 20), dt);
    p.show(dt);
  }

  /** Eyes close for a moment now and then, when it hurts, and while lying on the floor. */
  private wink(downed: boolean, dt: number): void {
    this.blink -= dt;
    if (this.blink < -0.13) this.blink = 1.8 + Math.random() * 3.6;
    const open = downed ? 0.14 : this.blink < 0 || this.hurt < 7 ? 0.1 : 1;
    this.eyes.scaling.z += (open - this.eyes.scaling.z) * (1 - Math.exp(-38 * dt));
  }

  dispose(): void {
    this.puppet.dispose();
    this.models.forget(this.suit.material);
    this.root.dispose();
    this.models.giveBack(this.look);
  }
}

/** Drawn in code until the model is loaded, or for good if it cannot be. */
class PlainBody implements Body {
  private readonly root: TransformNode;
  private readonly body: TransformNode;
  private readonly legs: [TransformNode, TransformNode];
  private readonly arms: [TransformNode, TransformNode];
  readonly meshes: InstancedMesh[] = [];
  private readonly shirtParts: InstancedMesh[] = [];
  private readonly weapon: InstancedMesh;
  private weaponIndex = 0;
  private visible = true;
  private swing = 0;
  private fall = 0;
  private phase = 0;
  get step(): number { return this.phase / (Math.PI * 2); }
  private crouch = 0;
  private stride = 0;
  private yaw = 0;

  constructor(scene: Scene, parts: Record<PartName, Mesh>, id: number) {
    const shirt = shirtOf(id);
    const node = (name: string, parent: TransformNode | null, x = 0, y = 0, z = 0) => {
      const n = new TransformNode(`${name}${id}`, scene);
      n.parent = parent;
      n.position.set(x, y, z);
      return n;
    };
    const mesh = (part: Mesh, parent: TransformNode, hex: string, x: number, y: number, z: number, scaleY = 1) => {
      const m = part.createInstance(`${part.name}${id}`);
      m.parent = parent;
      m.position.set(x, y, z);
      m.scaling.y = scaleY;
      m.isPickable = false;
      const c = Color3.FromHexString(hex);
      m.instancedBuffers.color = new Color4(c.r, c.g, c.b, 1);
      this.meshes.push(m);
      if (hex === shirt) this.shirtParts.push(m);
    };
    this.root = node("char", null);
    this.body = node("body", this.root);
    mesh(parts.torso, this.body, shirt, 0, 1.11, 0);
    mesh(parts.head, this.body, "#f0c8a0", 0, 1.6, 0);
    mesh(parts.hair, this.body, "#3f2d20", 0, 1.65, -0.045);
    mesh(parts.visor, this.body, "#0f172a", 0, 1.61, 0.15);
    this.arms = [node("armL", this.body, 0.31, 1.38), node("armR", this.body, -0.31, 1.38)];
    this.legs = [node("legL", this.root, 0.11, 0.8), node("legR", this.root, -0.11, 0.8)];
    for (const a of this.arms) mesh(parts.limb, a, shirt, 0, -0.3, 0, 0.78);
    mesh(parts.weapon, this.arms[1], "#ffffff", 0, -0.6, 0.3);
    this.weapon = this.meshes.at(-1)!;
    this.weapon.isVisible = false;
    for (const l of this.legs) mesh(parts.limb, l, "#334155", 0, -0.4, 0);
  }

  setShirt(slot: number): void {
    const c = Color3.FromHexString(shirtOf(slot));
    for (const m of this.shirtParts) (m.instancedBuffers.color as Color4).set(c.r, c.g, c.b, 1);
  }

  setVisible(visible: boolean): void {
    if (this.visible === visible) return;
    this.visible = visible;
    for (const m of this.meshes) m.isVisible = visible && (m !== this.weapon || this.weaponIndex > 0);
  }

  private setWeapon(index: number): void {
    if (index === this.weaponIndex) return;
    this.weaponIndex = index;
    this.weapon.isVisible = this.visible && index > 0;
    const look = WEAPON_LOOK[index - 1];
    if (!look) return;
    const c = Color3.FromHexString(look[0]);
    (this.weapon.instancedBuffers.color as Color4).set(c.r, c.g, c.b, 1);
    this.weapon.scaling.set(look[2], look[2], look[1]);
    this.weapon.position.z = look[1] / 2;
  }

  update(pose: Pose, y: number, dt: number): void {
    const ease = (rate: number) => 1 - Math.exp(-rate * dt);
    this.root.position.set(pose.pos.x, y, pose.pos.z);

    this.setWeapon(pose.weapon ?? 0);
    if (pose.speed > 0.3 || pose.attacking) {
      const turn = Math.atan2(Math.sin(pose.heading - this.yaw), Math.cos(pose.heading - this.yaw));
      this.yaw += turn * ease(14);
    }
    this.root.rotation.y = this.yaw;
    // Lies on the back when downed.
    this.fall += (Number(pose.downed ?? false) - this.fall) * ease(8);
    this.root.rotation.x = -this.fall * 1.45;
    this.root.position.y += this.fall * 0.25;
    this.swing = pose.attacking ? Math.min(1, this.swing + dt * 9) : Math.max(0, this.swing - dt * 5);

    this.crouch += (Number(pose.crouched) - this.crouch) * ease(14);
    this.stride += (Math.min(1, pose.speed / 5) - this.stride) * ease(10);
    this.phase = (this.phase + pose.speed * dt * 2.1) % (Math.PI * 2);

    const c = this.crouch;
    const swing = Math.sin(this.phase) * this.stride * 0.85;
    this.body.position.y = -0.5 * c + Math.abs(Math.cos(this.phase)) * this.stride * 0.05;
    this.body.position.z = -0.12 * c;
    this.body.rotation.x = 0.25 * c + this.stride * 0.12;
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const leg = this.legs[i]!, arm = this.arms[i]!;
      // Without knees, a crouch is shown by shorter legs set apart.
      leg.position.y = 0.8 - 0.42 * c;
      leg.scaling.y = 1 - 0.5 * c;
      leg.rotation.x = pose.grounded ? side * swing + side * 0.35 * c : side * 0.5;
      arm.rotation.x = pose.grounded ? -side * swing - 0.5 * c : -1.2;
      arm.rotation.z = side * 0.12;
      if (i === 1 && this.weaponIndex > 0) arm.rotation.x = -0.5 - this.swing * 1.1;
    }
  }

  dispose(): void { this.root.dispose(); }
}
