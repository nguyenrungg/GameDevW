import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreatePolyhedron } from "@babylonjs/core/Meshes/Builders/polyhedronBuilder";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import { CreateIcoSphere } from "@babylonjs/core/Meshes/Builders/icoSphereBuilder";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import type { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import {
  itemIds, partIds, weaponIds,
  TICK_DT, isPart, isWeapon, matchConfig, stepProjectile, zoneAt,
  type BossInfo, type GameMap, type LootId, type LootView, type MatchState, type PartId, type Projectile, type Vec3,
} from "@its/shared";
import { BossView } from "./BossView.ts";
import type { Models } from "./Models.ts";
import { softDot } from "./softDot.ts";
import { StationModels } from "./StationModels.ts";

const LOOT_SIZE: Record<Exclude<LootId, PartId>, [number, number, number]> = {
  knife: [0.08, 0.08, 0.45], sword: [0.1, 0.08, 1], axe: [0.28, 0.1, 0.8], gun: [0.12, 0.2, 0.55],
  medkit: [0.4, 0.28, 0.3], reviveKit: [0.4, 0.28, 0.3], frag: [0.2, 0.24, 0.2], stun: [0.2, 0.24, 0.2], smoke: [0.2, 0.24, 0.2],
};

type Fading = { mesh: Mesh; life: number; total: number; grow: number };

/** Stations, items on the floor, the boss and short effects. Shows server state and never decides anything. */
export class WorldView {
  private readonly scene: Scene;
  private readonly map: GameMap;
  private readonly materials = new Map<string, StandardMaterial>();
  private readonly sources = new Map<string, Mesh>();
  /** Marks over the devices. The devices themselves are in `devices`. */
  private readonly stations: InstancedMesh[] = [];
  private readonly devices: StationModels;
  private readonly loot = new Map<number, TransformNode>();
  private readonly fading: Fading[] = [];
  private readonly flying: { p: Projectile; mesh: TransformNode; left: number; carry: number }[] = [];
  private readonly boss: BossView;
  private readonly warning: Mesh;
  private readonly lane: Mesh;
  private readonly smokes: Mesh[] = [];
  private readonly fixtures: InstancedMesh[] = [];
  private readonly cameras: InstancedMesh[] = [];
  private readonly monitors: InstancedMesh[] = [];
  private readonly tracers: Mesh[] = [];
  private readonly blasts: Mesh[] = [];
  private models: Models | null = null;
  private lastLoot: readonly LootView[] = [];
  private readonly glow: Mesh;
  private readonly locks: InstancedMesh[] = [];
  private unstable: readonly number[] = [];
  private time = 0;
  /** Zones shown as models, which have their own switch cabinets. */
  readonly modelled = new Set<string>();

  constructor(scene: Scene, map: GameMap) {
    this.scene = scene;
    this.map = map;
    this.boss = new BossView(scene, map);
    this.devices = new StationModels(scene, map);

    // The area that will be hit. Drawn on every quality level, because it is needed to play fairly.
    this.warning = CreateCylinder("bossWarning", { height: 0.02, diameter: 2, tessellation: 32 }, scene);
    const red = this.material("warning", "#e11d1d", 1);
    red.disableLighting = true; // the same strong red in every light
    red.alpha = 0.42;
    this.warning.material = red;
    this.warning.isPickable = false;
    this.warning.setEnabled(false);
    const { charge } = matchConfig.boss.attacks;
    this.lane = CreateBox("bossLane", { width: charge.radius * 2, height: 0.02, depth: charge.length }, scene);
    this.lane.material = this.warning.material;
    this.lane.isPickable = false;
    this.lane.setEnabled(false);
    this.glow = CreateGround("lootGlowSource", { width: 1.1, height: 1.1 }, scene);
    const glow = this.material("lootGlow", "#7dd3fc", 0.9);
    glow.disableLighting = true;
    glow.opacityTexture = softDot(scene);
    glow.alpha = 0.55;
    glow.zOffset = -3;
    this.glow.material = glow;
    this.glow.isVisible = false;
    this.glow.isPickable = false;
    for (let i = 0; i < 4; i++) {
      const m = CreateIcoSphere(`smoke${i}`, { radius: matchConfig.grenade.smokeRadius, subdivisions: 2 }, scene);
      m.material = this.material("smokeCloud", "#94a3b8", 0.5);
      m.isPickable = false;
      m.setEnabled(false);
      this.smokes.push(m);
    }
    for (let i = 0; i < 8; i++) this.tracers.push(this.effect(CreateBox(`tracer${i}`, { width: 0.03, height: 0.03, depth: 1 }, scene), "tracer", "#fde68a"));
    for (let i = 0; i < 4; i++) this.blasts.push(this.effect(CreateIcoSphere(`blast${i}`, { radius: 1, subdivisions: 2 }, scene), `blast${i}`, "#fb923c"));
  }

  /** Where the boss is shown. */
  get bossTarget() { return this.boss.target; }
  get bossMoves() { return { action: this.boss.action, step: this.boss.footfall }; }

  castShadows(g: ShadowGenerator | null): void { this.boss.castShadows(g); }

  useModels(models: Models): void {
    this.models = models;
    this.boss.useModels(models);
    const list = this.lastLoot;
    this.setLoot([]);
    this.setLoot(list);
  }

  /** Colours of stations, switches and the meeting button. */
  setDevices(s: MatchState): void {
    const powered = (p: Vec3) => {
      const zone = this.map.zones.find((z) => p.x >= z.minX && p.x < z.maxX && p.z >= z.minZ && p.z < z.maxZ)?.id;
      return s.power.main && !s.power.off.includes(zone ?? "");
    };
    this.map.stations.forEach((st, i) => {
      // The most important open task decides the colour.
      const open = s.tasks.filter((t) => (t.station === i || t.pair.some((p) => p.station === i)) && t.step < t.steps).map((t) => t.kind), live = powered(st.pos) && !s.offline.includes(i);
      const kind = s.broken.includes(i) ? "broken" : !live ? "off" : open.includes("urgent") ? "urgent" : open.includes("main") ? "main" : open.includes("side") ? "side" : open.includes("personal") ? "personal" : "off";
      this.devices.set(i, s.broken.includes(i) ? "broken" : live ? "on" : "off");
      this.show(this.stations, i, `station-${kind}`, { x: st.pos.x, y: st.pos.y + 0.56, z: st.pos.z });
      this.stations[i]!.setEnabled(kind !== "off");
      if (s.locked.includes(i)) this.show(this.locks, i, "lock-on", { x: st.pos.x, y: st.pos.y + 0.86, z: st.pos.z });
      else if (this.locks[i]) { this.locks[i]!.dispose(); delete this.locks[i]; }
    });
    this.unstable = s.unstable;
    this.map.switches.forEach((w, i) => this.show(this.fixtures, i, `${this.modelled.has(zoneAt(this.map, w.pos.x, w.pos.z)?.id ?? "") ? "lamp" : "switch"}-${(w.zone === null ? s.power.main : !s.power.off.includes(w.zone)) ? "on" : "off"}`, w.pos));
    this.map.cameras.forEach((c, i) => {
      // Behind the point it sees from, so it never shows its own housing.
      const d = Math.hypot(c.target.x - c.pos.x, c.target.y - c.pos.y, c.target.z - c.pos.z), dir = { x: (c.target.x - c.pos.x) / d, y: (c.target.y - c.pos.y) / d, z: (c.target.z - c.pos.z) / d };
      this.show(this.cameras, i, `cctv-${powered(c.pos) ? "on" : "off"}`, { x: c.pos.x - dir.x * 0.18, y: c.pos.y - dir.y * 0.18, z: c.pos.z - dir.z * 0.18 }, Math.atan2(dir.x, dir.z), Math.asin(-dir.y));
    });
    this.map.monitors.forEach((m, i) => this.show(this.monitors, i, `monitor-${powered(m.pos) ? "on" : "off"}`, m.pos, m.yaw));
    this.show(this.fixtures, this.map.switches.length, "switch-meeting", { ...this.map.meetingPoint, y: this.map.meetingPoint.y - 0.1 });
  }

  /** Behind the cover before a match: everything that can lie or stand about, once, around `at`. `clear` takes it away again. */
  rehearse(at: Vec3): void {
    this.setLoot([...weaponIds, ...itemIds, ...partIds].map((loot, i) => ({ id: -1 - i, loot, pos: { x: at.x - 2 + (i % 8) * 0.55, y: 0, z: at.z + 1.5 + Math.floor(i / 8) * 0.8 } })));
    const kinds = ["main", "side", "personal", "urgent"] as const;
    this.setDevices({ tasks: kinds.map((kind, station) => ({ kind, station, step: 0, steps: 1, pair: [] })), power: { main: true, off: [] }, broken: this.map.stations.slice(4).filter((s) => s.id % 2).map((s) => s.id), locked: [4], offline: [], unstable: [] } as unknown as MatchState);
  }

  /** The camera one looks through is not drawn. */
  hideCamera(id: number | null): void { this.cameras.forEach((c, i) => c.setEnabled(i !== id)); }

  private show(list: InstancedMesh[], i: number, name: string, pos: Vec3, yaw = 0, pitch = 0): void {
    const old = list[i];
    if (old?.sourceMesh.name === name) return;
    old?.dispose();
    list[i] = this.instance(name, pos);
    if (yaw || pitch) list[i]!.rotation.set(pitch, yaw, 0);
  }

  setLoot(list: readonly LootView[]): void {
    this.lastLoot = list;
    const ids = new Set(list.map((l) => l.id));
    for (const [id, m] of this.loot) if (!ids.has(id)) { m.dispose(); this.loot.delete(id); }
    for (const l of list) if (!this.loot.has(l.id)) {
      const m = this.item(l.loot, { x: l.pos.x, y: l.pos.y + 0.35, z: l.pos.z });
      this.loot.set(l.id, m);
      // A soft light on the floor, so that items can be found in dark rooms.
      const g = this.glow.createInstance("lootGlow");
      g.parent = m;
      g.position.y = -0.32;
      g.isPickable = false;
    }
  }

  /** An item that turns around its middle. */
  private item(id: LootId, pos: Vec3): TransformNode {
    if (!this.models || isPart(id)) return this.instance(`loot-${id}`, pos);
    const n = new TransformNode("item", this.scene);
    n.position.set(pos.x, pos.y, pos.z);
    const { node } = this.models.prop(id);
    node.parent = n;
    this.models.centre(id).negateToRef(node.position);
    return n;
  }

  /** `null` hides the boss. */
  setBoss(info: BossInfo | null): void {
    this.boss.set(info);
    const t = this.boss.target, action = info?.at?.[5];
    if (!t.seen) { this.warning.setEnabled(false); this.lane.setEnabled(false); return; }
    const { slam, pulse, charge } = matchConfig.boss.attacks;
    const round = action === "slam" ? slam : action === "pulse" ? pulse : null;
    this.warning.setEnabled(round !== null);
    if (round) {
      const ahead = round === slam ? 1.2 : 0;
      this.warning.scaling.set(round.radius, 1, round.radius);
      this.warning.position.set(t.x + Math.sin(t.heading) * ahead, t.y + 0.04, t.z + Math.cos(t.heading) * ahead);
    }
    this.lane.setEnabled(action === "charge");
    this.lane.position.set(t.x + (Math.sin(t.heading) * charge.length) / 2, t.y + 0.04, t.z + (Math.cos(t.heading) * charge.length) / 2);
    this.lane.rotation.y = t.heading;
  }

  smoke(pos: Vec3): void {
    const m = this.smokes.find((x) => !x.isEnabled()) ?? this.smokes[0]!;
    m.position.set(pos.x, pos.y + 1.2, pos.z);
    this.start(m, matchConfig.grenade.smokeTime, 0);
  }

  shot(from: Vec3, to: Vec3): void {
    const m = this.tracers.find((x) => !x.isEnabled()) ?? this.tracers[0]!;
    m.position.set((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
    m.scaling.set(1, 1, Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z));
    m.lookAt(new Vector3(to.x, to.y, to.z));
    this.start(m, 0.12, 0);
  }

  blast(pos: Vec3, radius: number, hex: string): void {
    const m = this.blasts.find((x) => !x.isEnabled()) ?? this.blasts[0]!;
    m.position.set(pos.x, pos.y, pos.z);
    m.scaling.setAll(radius * 0.4);
    (m.material as StandardMaterial).emissiveColor = Color3.FromHexString(hex);
    this.start(m, 0.35, radius * 1.7);
  }

  throwItem(item: LootId, pos: Vec3, vel: Vec3): void {
    this.flying.push({ p: { pos: { ...pos }, vel: { ...vel } }, mesh: this.item(item, pos), left: matchConfig.grenade.fuse, carry: 0 });
  }

  update(dt: number): void {
    this.time += dt;
    for (const m of this.loot.values()) m.rotation.y = this.time * 1.5;
    this.devices.update(dt);
    for (const m of this.stations) if (m) m.rotation.y = this.time * (m.sourceMesh.name === "station-urgent" ? 5 : 1);
    for (const m of this.locks) if (m) m.rotation.y = -this.time * 0.6;
    // A badly repaired device: its light drops for a moment now and then.
    const beat = this.time % 2.6, dip = beat < 0.09 || (beat > 0.2 && beat < 0.27) ? 0.45 : 1;
    this.stations.forEach((m, i) => m?.scaling.setAll(this.unstable.includes(i) ? dip : 1));

    this.boss.update(dt);

    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i]!;
      f.left -= dt;
      f.carry += dt;
      while (f.carry >= TICK_DT) { f.carry -= TICK_DT; stepProjectile(f.p, this.map.boxes); }
      f.mesh.position.set(f.p.pos.x, f.p.pos.y, f.p.pos.z);
      if (f.left <= 0) { f.mesh.dispose(); this.flying.splice(i, 1); }
    }
    for (let i = this.fading.length - 1; i >= 0; i--) {
      const f = this.fading[i]!;
      f.life -= dt;
      f.mesh.visibility = Math.min(0.8, Math.max(0, f.life / Math.min(f.total, 1.5)) * 0.8);
      if (f.grow) f.mesh.scaling.setAll(f.mesh.scaling.x + f.grow * dt);
      if (f.life <= 0) { f.mesh.setEnabled(false); this.fading.splice(i, 1); }
    }
  }

  /** Removes everything that belongs to a match. */
  clear(): void {
    for (const m of [...this.stations, ...this.locks.filter(Boolean), ...this.fixtures, ...this.cameras, ...this.monitors, ...this.loot.values(), ...this.flying.map((f) => f.mesh)]) m.dispose();
    this.devices.clear();
    this.stations.length = this.locks.length = this.fixtures.length = this.cameras.length = this.monitors.length = this.flying.length = 0;
    this.loot.clear();
    this.setBoss(null);
  }

  private start(mesh: Mesh, life: number, grow: number): void {
    const running = this.fading.findIndex((f) => f.mesh === mesh);
    if (running >= 0) this.fading.splice(running, 1);
    mesh.setEnabled(true);
    mesh.visibility = 0.8;
    this.fading.push({ mesh, life, total: life, grow });
  }

  private effect(mesh: Mesh, name: string, hex: string): Mesh {
    mesh.material = this.material(name, hex, 1);
    mesh.isPickable = false;
    mesh.setEnabled(false);
    return mesh;
  }

  private material(name: string, hex: string, glow = 0): StandardMaterial {
    let m = this.materials.get(name);
    if (!m) {
      m = new StandardMaterial(name, this.scene);
      const c = Color3.FromHexString(hex);
      m.diffuseColor = c;
      m.specularColor = Color3.Black();
      if (glow) m.emissiveColor = c.scale(glow);
      this.materials.set(name, m);
    }
    return m;
  }

  /** Drawn colours as one material per state: housing, lens and status light in one mesh. */
  private painted(name: string, parts: [mesh: Mesh, colour: string][]): Mesh {
    for (const [m, hex] of parts) {
      const c = Color3.FromHexString(hex), n = m.getTotalVertices(), colours = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) colours.set([c.r, c.g, c.b, 1], i * 4);
      m.setVerticesData("color", colours);
    }
    const mesh = Mesh.MergeMeshes(parts.map(([m]) => m), true)!;
    mesh.name = name;
    mesh.material = this.material("painted", "#ffffff", 0.35);
    return mesh;
  }

  private camera(name: string, on: boolean): Mesh {
    const body = CreateBox("b", { width: 0.13, height: 0.12, depth: 0.32 }, this.scene);
    const hood = CreateBox("h", { width: 0.17, height: 0.02, depth: 0.38 }, this.scene); hood.position.set(0, 0.075, 0.03);
    const lens = CreateCylinder("l", { height: 0.05, diameter: 0.09, tessellation: 16 }, this.scene); lens.rotation.x = Math.PI / 2; lens.position.z = 0.17;
    const light = CreateBox("s", { width: 0.02, height: 0.02, depth: 0.01 }, this.scene); light.position.set(0.045, -0.04, 0.163);
    const arm = CreateCylinder("a", { height: 0.3, diameter: 0.04, tessellation: 8 }, this.scene); arm.position.set(0, 0.12, -0.12); arm.rotation.x = -0.6;
    return this.painted(name, [[body, "#cbd5e1"], [hood, "#94a3b8"], [lens, "#020617"], [light, on ? "#ff3b30" : "#1f2937"], [arm, "#475569"]]);
  }

  /** Parts for repairs, a little larger than life so that they can be seen on the floor. */
  private part(name: string, id: PartId): Mesh {
    const list: [Mesh, string][] = [];
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string) => { const m = CreateBox("p", { width: w, height: h, depth: d }, this.scene); m.position.set(x, y, z); list.push([m, hex]); };
    const tube = (diameter: number, height: number, x: number, y: number, z: number, hex: string) => { const m = CreateCylinder("p", { diameter, height, tessellation: 20 }, this.scene); m.position.set(x, y, z); list.push([m, hex]); return m; };
    if (id === "ram") {
      box(0.62, 0.17, 0.03, 0, 0, 0, "#15803d");
      for (let i = 0; i < 6; i++) box(0.07, 0.09, 0.06, -0.24 + i * 0.096, 0.02, 0, "#111827");
      box(0.56, 0.03, 0.035, 0, -0.09, 0, "#facc15");
    } else if (id === "disk") {
      box(0.36, 0.1, 0.48, 0, 0, 0, "#94a3b8"); tube(0.3, 0.02, 0, 0.055, 0.05, "#e2e8f0"); tube(0.09, 0.03, 0, 0.06, 0.05, "#475569"); box(0.3, 0.01, 0.1, 0, 0.055, -0.17, "#2563eb");
    } else if (id === "fan") {
      for (const s of [-1, 1]) { box(0.44, 0.05, 0.1, 0, s * 0.195, 0, "#334155"); box(0.05, 0.44, 0.1, s * 0.195, 0, 0, "#334155"); }
      for (let i = 0; i < 7; i++) { const m = CreateBox("p", { width: 0.09, height: 0.17, depth: 0.02 }, this.scene), a = (i / 7) * Math.PI * 2; m.rotation.set(0, 0.5, -a); m.position.set(Math.sin(a) * 0.1, Math.cos(a) * 0.1, 0); list.push([m, "#38bdf8"]); }
      tube(0.13, 0.08, 0, 0, 0, "#e2e8f0").rotation.x = Math.PI / 2;
    } else if (id === "cable") {
      for (let i = 0; i < 3; i++) { const m = CreateTorus("p", { diameter: 0.38 - i * 0.03, thickness: 0.055, tessellation: 24 }, this.scene); m.position.y = -0.05 + i * 0.05; list.push([m, "#f97316"]); }
      box(0.07, 0.06, 0.12, 0.22, 0.04, 0.1, "#e2e8f0");
    } else if (id === "cell") {
      box(0.4, 0.26, 0.2, 0, 0, 0, "#1f2937"); box(0.41, 0.09, 0.21, 0, 0.03, 0, "#22c55e"); box(0.06, 0.06, 0.06, -0.12, 0.16, 0, "#ef4444"); box(0.06, 0.06, 0.06, 0.12, 0.16, 0, "#e2e8f0");
    } else {
      box(0.5, 0.03, 0.42, 0, 0, 0, "#0f766e"); box(0.14, 0.05, 0.14, -0.06, 0.03, 0.04, "#cbd5e1");
      for (let i = 0; i < 3; i++) box(0.03, 0.06, 0.3, 0.12 + i * 0.05, 0.035, 0, "#111827");
      box(0.2, 0.05, 0.05, -0.1, 0.03, -0.15, "#facc15");
    }
    return this.painted(name, list);
  }

  /** A wall screen with four pictures. It faces +Z. */
  private monitor(name: string, on: boolean): Mesh {
    const t = new DynamicTexture(name, { width: 512, height: 320 }, this.scene, true);
    const g = t.getContext() as CanvasRenderingContext2D;
    g.fillStyle = "#0b1220"; g.fillRect(0, 0, 512, 320);
    if (on) {
      for (let i = 0; i < 4; i++) {
        const x = 10 + (i % 2) * 250, y = 34 + (i >> 1) * 142, w = 242, h = 134;
        g.fillStyle = "#123044"; g.fillRect(x, y, w, h);
        // A room in perspective: back wall and its edges.
        g.strokeStyle = "#5eead4"; g.lineWidth = 2; g.globalAlpha = 0.75;
        const bx = x + 62 + i * 9, by = y + 28, bw = 110, bh = 52;
        g.strokeRect(bx, by, bw, bh);
        g.beginPath();
        for (const [ax, ay, cx, cy] of [[x, y, bx, by], [x + w, y, bx + bw, by], [x, y + h, bx, by + bh], [x + w, y + h, bx + bw, by + bh]] as const) { g.moveTo(ax, ay); g.lineTo(cx, cy); }
        g.stroke();
        g.globalAlpha = 1;
        g.fillStyle = "#e2e8f0"; g.font = "bold 16px sans-serif"; g.fillText(`CAM ${i + 1}`, x + 8, y + h - 9);
        g.fillStyle = "#ef4444"; g.beginPath(); g.arc(x + w - 14, y + 14, 5, 0, 7); g.fill();
      }
      g.fillStyle = "#99f6e4"; g.font = "bold 18px sans-serif"; g.fillText("CAMERA GIÁM SÁT", 12, 24);
    }
    t.update();
    const m = new StandardMaterial(name, this.scene);
    m.disableLighting = true;
    m.emissiveTexture = t;
    m.specularColor = Color3.Black();
    // The picture is on the front; the other sides take the dark edge of it.
    const edge = new Vector4(0, 0, 0.01, 0.01);
    const screen = CreateBox(name, { width: 1.6, height: 1, depth: 0.1, faceUV: [new Vector4(0, 1, 1, 0), edge, edge, edge, edge, edge] }, this.scene);
    screen.material = m;
    return screen;
  }

  private instance(name: string, pos: Vec3): InstancedMesh {
    let source = this.sources.get(name);
    if (!source) {
      const [group, id] = name.split("-") as [string, string];
      if (group === "station") {
        const color = { main: "#fb923c", urgent: "#ff2d55", side: "#22d3ee", personal: "#a3e635", off: "#334155", broken: "#ef4444" }[id]!;
        source = CreatePolyhedron(name, { type: 1, sizeX: 0.12, sizeY: 0.17, sizeZ: 0.12 }, this.scene);
        source.material = this.material(name, color, id === "off" ? 0 : 0.8);
      } else if (group === "lamp") {
        // Status light on the switch cabinets of the models.
        source = CreateBox(name, { width: 0.12, height: 0.06, depth: 0.2 }, this.scene);
        source.material = this.material(`switch-${id}`, id === "on" ? "#22c55e" : "#dc2626", 0.9);
      } else if (group === "lock") {
        const body = CreateBox("b", { width: 0.2, height: 0.16, depth: 0.08 }, this.scene);
        const bow = CreateTorus("a", { diameter: 0.13, thickness: 0.03, tessellation: 20 }, this.scene); bow.rotation.x = Math.PI / 2; bow.position.y = 0.09;
        const hole = CreateBox("h", { width: 0.03, height: 0.06, depth: 0.09 }, this.scene);
        source = this.painted(name, [[body, "#60a5fa"], [bow, "#e2e8f0"], [hole, "#0b1220"]]);
      } else if (group === "cctv") source = this.camera(name, id === "on");
      else if (group === "monitor") source = this.monitor(name, id === "on");
      else if (group === "switch") {
        source = id === "meeting" ? CreateCylinder(name, { height: 0.12, diameter: 0.5, tessellation: 16 }, this.scene) : CreateBox(name, { width: 0.22, height: 0.4, depth: 0.22 }, this.scene);
        source.material = this.material(name, id === "on" ? "#22c55e" : id === "off" ? "#dc2626" : "#facc15", 0.6);
      } else if (isPart(id as LootId)) source = this.part(name, id as PartId);
      else {
        const [width, height, depth] = LOOT_SIZE[id as Exclude<LootId, PartId>];
        source = CreateBox(name, { width, height, depth }, this.scene);
        const color = isWeapon(id as LootId) ? "#e2e8f0" : id === "frag" ? "#4d7c0f" : id === "stun" ? "#facc15" : id === "smoke" ? "#94a3b8" : id === "medkit" ? "#f87171" : "#60a5fa";
        source.material = this.material(name, color, 0.35);
      }
      source.isVisible = false;
      source.isPickable = false;
      this.sources.set(name, source);
    }
    const m = source.createInstance(name);
    m.position.set(pos.x, pos.y, pos.z);
    m.isPickable = false;
    return m;
  }
}
