import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector4 } from "@babylonjs/core/Maths/math.vector";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreatePolyhedron } from "@babylonjs/core/Meshes/Builders/polyhedronBuilder";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import type { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import type { GameMap, Station, StationKind } from "@its/shared";

export type DeviceState = "on" | "off" | "broken";
/** Where a device stands: its back is at x, z, and it looks along `yaw`. */
export interface Stand { x: number; y: number; z: number; yaw: number }

/** Height of each device, needed to hang it on a wall around the point where it is used. */
const HEIGHT: Record<StationKind, number> = { computer: 0.42, analysis: 0.56, rack: 0.62, network: 0.5, power: 0.72, panel: 0.6, camera: 0.62, research: 0.66, supply: 0.62, bench: 0.5 };

/** On a desk it looks towards the side where one can stand; on a wall or a cabinet it looks away from it. */
export function standOf(map: GameMap, s: Station): Stand {
  const { x, y, z } = s.pos, gap = (b: GameMap["boxes"][number], px: number, pz: number) => ({ dx: px - Math.max(b.min.x, Math.min(b.max.x, px)), dz: pz - Math.max(b.min.z, Math.min(b.max.z, pz)) });
  const solid = map.boxes.filter((b) => b.surface !== "floor" && b.surface !== "screen" && y >= b.min.y - 0.3 && y <= b.max.y + 0.4);
  const near = solid.map((b) => { const g = gap(b, x, z); return { b, ...g, d: Math.hypot(g.dx, g.dz) }; }).sort((a, b) => a.d - b.d), [own, next] = near;
  if (!own) return { x, y, z, yaw: 0 };
  if (own.d > 0.01) {
    const yaw = Math.abs(own.dx) > Math.abs(own.dz) ? (own.dx > 0 ? Math.PI / 2 : -Math.PI / 2) : own.dz > 0 ? 0 : Math.PI;
    return { x: x - own.dx, y: y - HEIGHT[s.kind] / 2, z: z - own.dz, yaw };
  }
  const away = next ? { x: Math.sign(next.dx) * 0.01, z: Math.sign(next.dz) * 0.01 } : { x: 0, z: 0 };
  const sides = [[own.b.max.x - x, 1, 0], [x - own.b.min.x, -1, 0], [own.b.max.z - z, 0, 1], [z - own.b.min.z, 0, -1]] as const;
  const [, sx, sz] = [...sides].sort((a, b) => a[0] - (a[1] * away.x + a[2] * away.z) - (b[0] - (b[1] * away.x + b[2] * away.z)))
    .find(([d, ax, az]) => !solid.some((b) => { const g = gap(b, x + ax * (d + 0.5), z + az * (d + 0.5)); return Math.hypot(g.dx, g.dz) < 0.2; })) ?? sides[0];
  return { x: x - sx * 0.16, y: own.b.max.y, z: z - sz * 0.16, yaw: Math.atan2(sx, sz) };
}

const CELLS = 4, SIZE = 256, ORDER: StationKind[] = ["computer", "analysis", "rack", "network", "power", "panel", "camera", "research", "supply", "bench"];
const TINT: Record<StationKind, string> = {
  computer: "#38bdf8", analysis: "#a78bfa", rack: "#22d3ee", network: "#34d399", power: "#facc15", panel: "#f87171", camera: "#e879f9", research: "#2dd4bf", supply: "#4ade80", bench: "#fb923c",
};
/** The sign of each kind on a grid of 24. The HUD shows the same ones. */
const SIGN: Record<StationKind, string> = {
  computer: "M8 6.5 2.500 12 8 17.500M16 6.500 21.500 12 16 17.500M13.500 4l-3 16", analysis: "M4 20V11M9.300 20V5M14.600 20v-7M20 20V8M2 20.500h20", rack: "M4 3h16v5H4ZM4 9.500h16v5H4ZM4 16h16v5H4ZM7 5.500h1M7 12h1M7 18.500h1",
  network: "M12 3v5M12 8 5 16M12 8l7 8M3 16h4v4H3ZM17 16h4v4h-4ZM10 2h4v3h-4Z", power: "M13.500 2.500 5 13.500h6l-1 8 8.500-11.500h-6Z", panel: "M12 2.500l8 3V12c0 4.700-3.300 7.800-8 9.500C7.300 19.800 4 16.700 4 12V5.500Z",
  camera: "M3 8.500l13-4 2 6.500-13 4ZM18 7l3-1 1 3.500-3 1M9 14v4H3M3 15.500v5", research: "M9 3h6M10 3v6L4.500 19c-.6 1.200.2 2.500 1.500 2.500h12c1.300 0 2.100-1.300 1.500-2.500L14 9V3M7.500 15h9", supply: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z",
  bench: "M20.500 6.500a5 5 0 0 1-6.700 5.700L6.500 19.500a2.100 2.100 0 0 1-3-3l7.300-7.300A5 5 0 0 1 16.500 2.500L13.800 5.200l1 3 3 1Z",
};

/** All screens in one picture, so that every device shares one material. Cell 0 is plain white, for everything that is only painted. */
function screens(scene: Scene): DynamicTexture {
  const t = new DynamicTexture("deviceScreens", SIZE * CELLS, scene, true), g = t.getContext() as CanvasRenderingContext2D;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, SIZE * CELLS, SIZE * CELLS);
  ORDER.forEach((kind, i) => {
    const n = i + 1, tint = TINT[kind];
    g.save();
    g.translate((n % CELLS) * SIZE, Math.floor(n / CELLS) * SIZE);
    g.fillStyle = "#07111f"; g.fillRect(0, 0, SIZE, SIZE);
    g.strokeStyle = tint; g.lineWidth = 6; g.strokeRect(9, 9, SIZE - 18, SIZE - 18);
    g.save(); g.translate(26, 24); g.scale(3.4, 3.4); g.lineWidth = 1.9; g.lineJoin = g.lineCap = "round"; g.stroke(new Path2D(SIGN[kind])); g.restore();
    // Beside and below the sign: something that belongs to the work.
    g.fillStyle = tint;
    g.globalAlpha = 0.85;
    if (kind === "computer") [96, 60, 112, 40, 84, 104, 52, 76].forEach((w, k) => g.fillRect(28 + (k % 3) * 18, 126 + k * 13, w, 6));
    else if (kind === "analysis") [40, 72, 54, 96, 66, 108, 84].forEach((h, k) => g.fillRect(28 + k * 29, 236 - h, 18, h));
    else if (kind === "rack") for (let k = 0; k < 24; k++) g.fillRect(30 + (k % 8) * 25, 134 + Math.floor(k / 8) * 32, 14, k % 5 ? 14 : 5);
    else if (kind === "network" || kind === "camera") { g.lineWidth = 4; for (let k = 0; k < 4; k++) g.strokeRect(28 + (k % 2) * 102, 124 + Math.floor(k / 2) * 56, 96, 50); for (let k = 0; k < 4; k++) g.fillRect(40 + (k % 2) * 102, 156 + Math.floor(k / 2) * 56, 24 + k * 14, 6); }
    else if (kind === "power") { g.lineWidth = 7; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(62 + k * 66, 200, 27, Math.PI, 2 * Math.PI); g.moveTo(62 + k * 66, 200); g.lineTo(62 + k * 66 + (k - 1) * 14, 178); g.stroke(); } }
    else if (kind === "panel") for (let k = 0; k < 12; k++) g.fillRect(56 + (k % 4) * 38, 126 + Math.floor(k / 4) * 36, 27, 27);
    else if (kind === "research") { g.lineWidth = 5; g.beginPath(); for (let x = 0; x <= 200; x += 4) g.lineTo(28 + x, 184 + Math.sin(x / 13) * 34 * Math.sin(x / 64)); g.stroke(); }
    else if (kind === "supply") for (let k = 0; k < 6; k++) { g.strokeRect(34 + (k % 3) * 66, 128 + Math.floor(k / 3) * 54, 52, 42); g.fillRect(54 + (k % 3) * 66, 128 + Math.floor(k / 3) * 54, 10, 42); }
    else for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(46 + k * 41, 180, k % 2 ? 16 : 11, 0, 7); g.fill(); }
    g.globalAlpha = 0.5;
    g.fillRect(120, 40, 104, 8); g.fillRect(120, 60, 72, 8); g.fillRect(120, 80, 88, 8);
    g.restore();
  });
  t.update();
  return t;
}
const cell = (n: number) => { const c = n % CELLS, r = Math.floor(n / CELLS); return new Vector4(c / CELLS, 1 - r / CELLS, (c + 1) / CELLS, 1 - (r + 1) / CELLS); };

type Part = [mesh: Mesh, colour: string, light?: number];

/**
 * The devices where tasks are done: one shape for each kind, built from simple bodies and drawn as instances. Each has a
 * screen with the sign of its kind, and a part that moves while it works. They stand on or against things that already
 * block the way, so they need no collision of their own.
 */
export class StationModels {
  private readonly scene: Scene;
  private readonly kinds: readonly StationKind[];
  readonly stands: readonly Stand[];
  private readonly material: StandardMaterial;
  private readonly sources = new Map<string, Mesh>();
  private readonly shown: { state: DeviceState; body: InstancedMesh; moving: InstancedMesh | null }[] = [];
  private time = 0;

  constructor(scene: Scene, map: GameMap) {
    this.scene = scene;
    this.kinds = map.stations.map((s) => s.kind);
    this.stands = map.stations.map((s) => standOf(map, s));
    this.material = new StandardMaterial("device", scene);
    this.material.diffuseTexture = screens(scene);
    this.material.specularColor = new Color3(0.12, 0.12, 0.12);
    this.material.emissiveColor = new Color3(0.3, 0.3, 0.3);
  }

  set(i: number, state: DeviceState): void {
    const old = this.shown[i];
    if (old?.state === state) return;
    old?.body.dispose();
    old?.moving?.dispose();
    const kind = this.kinds[i]!, at = this.stands[i]!, body = this.source(`device-${kind}-${state}`).createInstance("device"), move = this.moving(kind);
    body.position.set(at.x, at.y, at.z);
    body.rotation.y = at.yaw;
    body.isPickable = false;
    let moving: InstancedMesh | null = null;
    if (move && state !== "off") {
      moving = this.source(`moving-${kind}`).createInstance("deviceMoving");
      moving.parent = body;
      moving.position.set(...move);
      moving.isPickable = false;
    }
    this.shown[i] = { state, body, moving };
  }

  update(dt: number): void {
    this.time += dt;
    this.shown.forEach((s, i) => {
      const m = s?.moving, kind = this.kinds[i]!;
      if (!m) return;
      // A broken one jerks instead of running.
      const t = s.state === "broken" ? Math.floor(this.time * 5 + i) * 0.7 : this.time;
      if (kind === "camera") m.rotation.y = Math.sin(t * 0.8 + i) * 0.9;
      else if (kind === "power" || kind === "rack" || kind === "panel") m.rotation.z = t * (kind === "panel" ? 0.8 : 5);
      else if (kind === "supply") m.position.x = 0.13 * Math.sin(t * 1.2 + i);
      else { m.rotation.y = t * 1.4; if (kind === "research" || kind === "analysis") m.position.y = this.moving(kind)![1] + Math.sin(t * 2 + i) * 0.015; }
    });
  }

  clear(): void { for (const s of this.shown) { s?.moving?.dispose(); s?.body.dispose(); } this.shown.length = 0; }

  /** Where the moving part sits, or null when there is none. */
  private moving(kind: StationKind): [number, number, number] | null {
    return ({ computer: null, analysis: [0.22, 0.44, 0.16], rack: [0.24, 0.12, 0.13], network: [-0.2, 0.4, 0.12], power: [0, 0.17, 0.17], panel: [0.2, 0.13, 0.13], camera: [0, 0.57, 0.12], research: [0.2, 0.42, 0.18], supply: [0, 0.47, 0.17], bench: [0.2, 0.2, 0.14] } as const satisfies Record<StationKind, readonly [number, number, number] | null>)[kind] as [number, number, number] | null;
  }

  private source(name: string): Mesh {
    let m = this.sources.get(name);
    if (m) return m;
    const [group, kind, state] = name.split("-") as [string, StationKind, DeviceState | undefined];
    const list: Part[] = [], scene = this.scene, tint = TINT[kind];
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string, light = 1) => { const b = CreateBox("p", { width: w, height: h, depth: d }, scene); b.position.set(x, y, z); list.push([b, hex, light]); return b; };
    const tube = (diameter: number, height: number, x: number, y: number, z: number, hex: string, light = 1, sides = 16) => { const c = CreateCylinder("p", { diameter, height, tessellation: sides }, scene); c.position.set(x, y, z); list.push([c, hex, light]); return c; };
    const ring = (diameter: number, thickness: number, x: number, y: number, z: number, hex: string, light = 1) => { const r = CreateTorus("p", { diameter, thickness, tessellation: 20 }, scene); r.position.set(x, y, z); list.push([r, hex, light]); return r; };
    if (group === "moving") {
      if (kind === "power" || kind === "rack") { const r = kind === "power" ? 0.13 : 0.08; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, b = box(r * 0.5, r, 0.012, Math.sin(a) * r * 0.55, Math.cos(a) * r * 0.55, 0, kind === "power" ? "#fde68a" : "#94a3b8"); b.rotation.set(0, 0.5, -a); } tube(r * 0.5, 0.03, 0, 0, 0, "#334155").rotation.x = Math.PI / 2; }
      else if (kind === "analysis") { for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; box(0.03, 0.05 + (i % 3) * 0.035, 0.03, Math.sin(a) * 0.075, 0, Math.cos(a) * 0.075, tint, 1.8); } }
      else if (kind === "network") { tube(0.012, 0.16, 0, 0.02, 0, "#cbd5e1"); box(0.15, 0.03, 0.02, 0, 0.1, 0, tint, 1.6); box(0.02, 0.05, 0.02, 0.065, 0.12, 0, "#e2e8f0"); }
      else if (kind === "panel") { ring(0.1, 0.022, 0, 0, 0, "#e2e8f0").rotation.x = Math.PI / 2; box(0.016, 0.1, 0.016, 0, 0, 0.005, tint, 1.6); box(0.1, 0.016, 0.016, 0, 0, 0.005, tint, 1.6); }
      else if (kind === "camera") { box(0.12, 0.1, 0.2, 0, 0.04, 0.03, "#e2e8f0"); const l = tube(0.075, 0.05, 0, 0.04, 0.15, "#0b1220"); l.rotation.x = Math.PI / 2; const e = tube(0.035, 0.055, 0, 0.04, 0.155, tint, 1.8); e.rotation.x = Math.PI / 2; tube(0.04, 0.05, 0, -0.03, 0, "#475569"); }
      else if (kind === "research") { const p = CreatePolyhedron("p", { type: 2, size: 0.06 }, scene); list.push([p, tint, 1.7]); ring(0.21, 0.01, 0, 0, 0, "#ccfbf1", 1.6).rotation.x = 0.6; ring(0.21, 0.01, 0, 0, 0, "#ccfbf1", 1.6).rotation.x = -0.6; }
      else if (kind === "supply") { box(0.11, 0.08, 0.09, 0, 0, 0, "#f8fafc"); box(0.065, 0.02, 0.092, 0, 0, 0, "#ef4444"); box(0.02, 0.065, 0.092, 0, 0, 0, "#ef4444"); }
      else { ring(0.13, 0.03, 0, 0, 0, "#cbd5e1"); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; box(0.035, 0.03, 0.035, Math.sin(a) * 0.085, 0, Math.cos(a) * 0.085, "#cbd5e1"); } tube(0.05, 0.035, 0, 0, 0, tint, 1.4); }
    } else {
      // How bright its lights and its screen are.
      const lamp = state === "on" ? 1.9 : state === "broken" ? 1.2 : 0.18, lit = state === "broken" ? "#ef4444" : tint;
      const screen = (w: number, h: number, x: number, y: number, z: number, tilt = 0) => {
        box(w + 0.03, h + 0.03, 0.03, x, y, z - 0.018, "#0b1220").rotation.x = tilt;
        const b = CreateBox("screen", { width: w, height: h, depth: 0.012, faceUV: [cell(ORDER.indexOf(kind) + 1), ...Array.from({ length: 5 }, () => new Vector4(0.1, 0.9, 0.1, 0.9))] }, scene);
        b.position.set(x, y, z); b.rotation.x = tilt;
        list.push([b, state === "on" ? "#ffffff" : state === "broken" ? "#ff3b3b" : "#1e293b", state === "on" ? 2 : state === "broken" ? 1.7 : 0.7]);
      };
      const lamps = (n: number, x: number, y: number, z: number, dx: number, dy = 0) => { for (let i = 0; i < n; i++) box(0.022, 0.022, 0.012, x + i * dx, y + i * dy, z, i % 3 === 2 && state === "on" ? "#f8fafc" : lit, lamp); };
      if (kind === "computer") {
        box(0.44, 0.025, 0.28, 0, 0.013, 0.16, "#94a3b8"); screen(0.42, 0.28, 0, 0.19, 0.04, -0.2);
        for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) box(0.034, 0.012, 0.034, -0.168 + k * 0.042, 0.03, 0.09 + r * 0.044, r === 3 && k > 2 && k < 6 ? lit : "#1e293b", r === 3 && k > 2 && k < 6 ? lamp : 1);
        box(0.13, 0.3, 0.26, 0.36, 0.15, 0.12, "#1e293b"); box(0.09, 0.008, 0.012, 0.36, 0.24, 0.252, lit, lamp); lamps(3, 0.325, 0.2, 0.252, 0.035); tube(0.055, 0.03, -0.3, 0.015, 0.2, "#334155");
      } else if (kind === "analysis") {
        box(0.62, 0.05, 0.3, 0, 0.025, 0.15, "#312e81"); screen(0.36, 0.36, -0.12, 0.25, 0.08, -0.1); screen(0.2, 0.2, 0.18, 0.18, 0.06, -0.1);
        tube(0.2, 0.03, 0.22, 0.33, 0.16, "#475569"); tube(0.17, 0.01, 0.22, 0.35, 0.16, lit, lamp); box(0.03, 0.3, 0.03, 0.31, 0.18, 0.06, "#475569"); lamps(5, -0.26, 0.04, 0.302, 0.05);
      } else if (kind === "rack") {
        box(0.66, 0.62, 0.1, 0, 0.31, 0.05, "#0f172a"); screen(0.24, 0.24, -0.17, 0.45, 0.115);
        for (let i = 0; i < 4; i++) { box(0.28, 0.05, 0.03, 0.15, 0.56 - i * 0.075, 0.105, "#334155"); lamps(4, 0.06, 0.56 - i * 0.075, 0.124, 0.05); }
        for (let i = 0; i < 3; i++) { box(0.3, 0.065, 0.03, -0.15, 0.24 - i * 0.085, 0.105, "#475569"); box(0.12, 0.012, 0.012, -0.12, 0.24 - i * 0.085, 0.124, lit, lamp); }
        ring(0.18, 0.018, 0.24, 0.12, 0.11, "#64748b").rotation.x = Math.PI / 2; box(0.02, 0.6, 0.02, 0.33, 0.31, 0.11, "#cbd5e1"); box(0.02, 0.6, 0.02, -0.33, 0.31, 0.11, "#cbd5e1");
      } else if (kind === "network") {
        box(0.56, 0.38, 0.16, 0, 0.19, 0.08, "#14532d"); screen(0.22, 0.22, 0.14, 0.24, 0.175);
        for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) { box(0.045, 0.04, 0.012, -0.235 + k * 0.058, 0.31 - r * 0.075, 0.164, "#020617"); box(0.02, 0.008, 0.012, -0.235 + k * 0.058, 0.337 - r * 0.075, 0.164, lit, lamp); }
        ["#f97316", "#38bdf8", "#eab308", "#ef4444"].forEach((hex, k) => { tube(0.02, 0.14, -0.235 + k * 0.058, 0.085, 0.175, hex); });
        box(0.5, 0.03, 0.05, 0, 0.02, 0.17, "#334155"); tube(0.05, 0.03, -0.2, 0.39, 0.12, "#475569"); tube(0.02, 0.2, 0.22, 0.47, 0.06, "#111827");
      } else if (kind === "power") {
        box(0.5, 0.72, 0.14, 0, 0.36, 0.07, "#78716c"); screen(0.22, 0.22, -0.11, 0.55, 0.155); box(0.52, 0.03, 0.17, 0, 0.72, 0.08, "#44403c");
        ring(0.3, 0.03, 0, 0.17, 0.15, "#1c1917").rotation.x = Math.PI / 2; tube(0.27, 0.01, 0, 0.17, 0.143, "#292524").rotation.x = Math.PI / 2;
        for (let i = 0; i < 3; i++) { box(0.045, 0.1, 0.03, 0.06 + i * 0.065, 0.52, 0.15, "#1c1917"); box(0.03, 0.04, 0.03, 0.06 + i * 0.065, state === "on" ? 0.545 : 0.495, 0.17, i === 1 ? "#ef4444" : "#facc15"); lamps(1, 0.06 + i * 0.065, 0.61, 0.146, 0); }
        for (let i = 0; i < 6; i++) box(0.055, 0.03, 0.005, -0.2 + i * 0.08, 0.375, 0.142, i % 2 ? "#facc15" : "#1c1917");
        tube(0.05, 0.25, 0.3, 0.6, 0.05, "#57534e"); tube(0.05, 0.6, -0.29, 0.4, 0.05, "#57534e");
      } else if (kind === "panel") {
        const back = box(0.52, 0.56, 0.08, 0, 0.29, 0.06, "#1e293b"); back.rotation.x = -0.12; screen(0.26, 0.26, -0.1, 0.4, 0.105, -0.12);
        for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) box(0.05, 0.045, 0.02, -0.19 + k * 0.065, 0.18 - r * 0.06, 0.13, "#e2e8f0");
        box(0.13, 0.17, 0.025, 0.165, 0.39, 0.105, "#0f172a"); tube(0.09, 0.012, 0.165, 0.41, 0.123, lit, lamp).rotation.x = Math.PI / 2; box(0.1, 0.012, 0.014, 0.165, 0.33, 0.123, lit, lamp);
        ring(0.13, 0.02, 0.2, 0.13, 0.118, "#64748b").rotation.x = Math.PI / 2; box(0.56, 0.04, 0.22, 0, 0.02, 0.11, "#334155");
      } else if (kind === "camera") {
        box(0.62, 0.52, 0.1, 0, 0.26, 0.05, "#3b0764"); screen(0.3, 0.3, -0.12, 0.32, 0.115); screen(0.17, 0.17, 0.17, 0.39, 0.115); screen(0.17, 0.17, 0.17, 0.19, 0.115);
        box(0.62, 0.03, 0.2, 0, 0.09, 0.12, "#1e1b4b"); tube(0.012, 0.07, -0.18, 0.13, 0.17, "#e2e8f0"); list.push([(() => { const b = CreatePolyhedron("p", { type: 3, size: 0.016 }, scene); b.position.set(-0.18, 0.17, 0.17); return b; })(), "#ef4444", 1.2]); lamps(4, -0.08, 0.11, 0.2, 0.05); tube(0.09, 0.03, 0, 0.525, 0.1, "#475569");
      } else if (kind === "research") {
        box(0.62, 0.05, 0.3, 0, 0.025, 0.15, "#e2e8f0"); box(0.62, 0.62, 0.05, 0, 0.33, 0.025, "#cbd5e1"); screen(0.3, 0.3, -0.13, 0.42, 0.07);
        tube(0.17, 0.03, 0.2, 0.28, 0.18, "#475569"); tube(0.14, 0.01, 0.2, 0.3, 0.18, lit, lamp); box(0.04, 0.24, 0.04, 0.2, 0.16, 0.12, "#64748b"); tube(0.17, 0.03, 0.2, 0.58, 0.18, "#475569"); box(0.04, 0.04, 0.14, 0.2, 0.58, 0.1, "#64748b");
        ["#f472b6", "#38bdf8", "#a3e635", "#facc15"].forEach((hex, k) => { tube(0.034, 0.11, -0.24 + k * 0.07, 0.15, 0.17, hex, state === "off" ? 0.7 : 1.4); }); box(0.31, 0.02, 0.07, -0.135, 0.13, 0.17, "#94a3b8");
      } else if (kind === "supply") {
        box(0.6, 0.38, 0.13, 0, 0.19, 0.065, "#f1f5f9"); screen(0.22, 0.22, -0.15, 0.22, 0.145);
        for (let i = 0; i < 2; i++) { box(0.2, 0.13, 0.03, 0.14, 0.28 - i * 0.16, 0.14, "#cbd5e1"); box(0.08, 0.016, 0.03, 0.14, 0.31 - i * 0.16, 0.165, "#475569"); }
        box(0.62, 0.04, 0.26, 0, 0.4, 0.14, "#15803d"); box(0.5, 0.012, 0.012, 0, 0.4, 0.272, lit, lamp); for (const x of [-0.29, 0.29]) box(0.025, 0.2, 0.025, x, 0.52, 0.03, "#475569"); box(0.6, 0.025, 0.12, 0, 0.61, 0.07, "#15803d"); lamps(3, 0.1, 0.03, 0.134, 0.04);
      } else {
        box(0.66, 0.03, 0.3, 0, 0.015, 0.15, "#7c2d12"); box(0.66, 0.46, 0.03, 0, 0.25, 0.015, "#a16207"); screen(0.22, 0.22, -0.2, 0.34, 0.045);
        const tool = (x: number, hex: string) => { box(0.024, 0.13, 0.02, x, 0.33, 0.045, hex); box(0.045, 0.05, 0.022, x, 0.42, 0.045, "#cbd5e1"); }; tool(0.02, "#ef4444"); tool(0.1, "#2563eb"); tool(0.18, "#facc15"); tool(0.26, "#16a34a");
        box(0.1, 0.09, 0.09, -0.02, 0.075, 0.18, "#1d4ed8"); box(0.13, 0.03, 0.05, -0.02, 0.13, 0.18, "#94a3b8"); tube(0.04, 0.16, 0.2, 0.11, 0.14, "#475569"); box(0.16, 0.008, 0.12, -0.22, 0.036, 0.2, "#15803d"); lamps(3, -0.26, 0.045, 0.2, 0.04);
      }
    }
    for (const [b, hex, light = 1] of list) {
      const c = Color3.FromHexString(hex), n = b.getTotalVertices(), colours = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) colours.set([c.r * light, c.g * light, c.b * light, 1], i * 4);
      b.setVerticesData("color", colours);
      if (b.name !== "screen") b.setVerticesData("uv", new Float32Array(n * 2).map((_, i) => (i % 2 ? 0.9 : 0.1)));
    }
    m = Mesh.MergeMeshes(list.map(([b]) => b), true)!;
    m.name = name;
    m.material = this.material;
    m.isVisible = false;
    m.isPickable = false;
    this.sources.set(name, m);
    return m;
  }
}
