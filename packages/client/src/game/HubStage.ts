import { Constants } from "@babylonjs/core/Engines/constants";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { Sprite } from "@babylonjs/core/Sprites/sprite";
import { SpriteManager } from "@babylonjs/core/Sprites/spriteManager";
import { HUB, hub, matchConfig, professionIds, professions, roomConfig, skills, type RoomView as Room } from "@its/shared";
import type { Quality } from "../settings.ts";
import { BOSS_POWER, spiesText } from "../ui/text.ts";
import type { AssetLibrary } from "./AssetLibrary.ts";
import { DutyStand } from "./DutyStand.ts";
import { additive, gem, streaks } from "./energy.ts";
import { HUB_ROOM } from "./hubRoom.ts";
import { RoomView } from "./RoomView.ts";
import { softDot } from "./softDot.ts";

/** Middle of the energy core. */
const MIDDLE = 3.45;
/** Turning bands of light around the glass: radius, height, turns per second, slope. */
const BANDS = [[2.12, 2.75, 0.035, 0.05], [2.2, 4.25, -0.025, -0.04], [1.16, 2.35, 0.06, 0], [1.16, 4.6, -0.05, 0]] as const;
/** The tall screens: 5 x 2.4 m, facing the middle. */
const SCREEN = { x: 12.71, y: 2.38, z: 2, wide: 4.96, high: 2.38, px: 1024, py: 492 } as const;
const FONT = `Bahnschrift, "Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif`;

/** What is alive in the hall: the core in its glass, bands of light, two screens and the gate. The rest is a baked room. */
export class HubStage {
  private readonly root: TransformNode;
  private readonly crystal: TransformNode;
  private readonly column: Texture;
  private readonly bands: { node: Mesh; speed: number }[] = [];
  private readonly glow: { s: Sprite; size: number; alpha: number }[] = [];
  private readonly sprites: SpriteManager;
  private readonly board: DynamicTexture;
  private readonly stand: DutyStand;
  private written = "";
  private time = 0;

  /** Without its model the hall is shown as plain shapes, so that a room can be used all the same. */
  static async create(scene: Scene, assets: AssetLibrary): Promise<HubStage> {
    const room = await RoomView.create(scene, assets, HUB_ROOM).catch((e: unknown) => {
      if (!scene.isDisposed) console.error("The hall could not be loaded; plain shapes stay.", e);
      return null;
    });
    return new HubStage(scene, room);
  }

  private constructor(private readonly scene: Scene, readonly room: RoomView | null) {
    const root = this.root = new TransformNode("hub", scene);
    if (!room) this.plain();

    const tube = CreateCylinder("column", { height: 3.4, diameter: 1.9, tessellation: 32, cap: Mesh.NO_CAP, sideOrientation: Mesh.DOUBLESIDE }, scene);
    tube.position.set(HUB.x, MIDDLE, HUB.z);
    const light = new StandardMaterial("column", scene);
    additive(light);
    this.column = light.emissiveTexture = streaks(scene);
    this.column.level = 0.9;
    tube.material = light;
    tube.parent = root;

    this.crystal = new TransformNode("crystal", scene);
    this.crystal.parent = root;
    this.crystal.position.set(HUB.x, MIDDLE, HUB.z);
    const ice = new StandardMaterial("crystal", scene);
    ice.diffuseColor = new Color3(0.44, 0.52, 1);
    ice.emissiveColor = new Color3(0.05, 0.17, 0.85);
    ice.specularColor = new Color3(0.9, 1, 1);
    ice.specularPower = 24;
    const pieces = [gem("crystal", scene, 0.44, 0.95, 0.78)];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2, p = gem("shard", scene, 0.07 + (i % 3) * 0.03, 0.24, 0.2);
      p.position.set(Math.cos(a) * 0.62, -0.4 + (i % 3) * 0.42, Math.sin(a) * 0.62);
      p.rotation.z = (i % 2 ? 1 : -1) * 0.3;
      pieces.push(p);
    }
    for (const p of pieces) { p.parent = this.crystal; p.material = ice; }
    this.stand = new DutyStand(scene, root, this.column);
    // Only the crystal and the stand know this light: everything else here has its light baked in.
    const l = new DirectionalLight("crystal", new Vector3(0.6, -0.6, 0.8), scene);
    l.intensity = 1.2;
    l.diffuse = new Color3(0.75, 0.85, 1);
    l.includedOnlyMeshes = [...pieces, ...this.stand.solid];
    l.parent = root;

    const dashes = arcs(scene);
    for (const [i, [r, y, speed, slope]] of BANDS.entries()) {
      const node = CreateCylinder("band", { height: i < 2 ? 0.07 : 0.05, diameter: r * 2, tessellation: 64, cap: Mesh.NO_CAP, sideOrientation: Mesh.DOUBLESIDE }, scene);
      const m = new StandardMaterial("band", scene);
      additive(m);
      m.emissiveColor = i % 2 ? new Color3(0.5, 0.3, 1) : new Color3(0.2, 0.75, 1);
      m.opacityTexture = dashes;
      node.material = m;
      node.position.set(HUB.x, y, HUB.z);
      node.rotation.x = slope;
      node.parent = root;
      this.bands.push({ node, speed: speed * Math.PI * 2 });
    }

    const sprites = this.sprites = new SpriteManager("hub", "", 4, 64, scene, 0.01, Texture.BILINEAR_SAMPLINGMODE);
    sprites.texture = softDot(scene);
    sprites.blendMode = Constants.ALPHA_ADD;
    sprites.isPickable = false;
    sprites.disableDepthWrite = true;
    for (const [w, h, alpha] of [[2.4, 3.6, 0.75], [6.5, 6.5, 0.22]] as const) {
      const s = new Sprite("glow", sprites);
      s.position.set(HUB.x, MIDDLE, HUB.z);
      s.width = w; s.height = h;
      s.color = new Color4(0.16, 0.38, 1, alpha);
      this.glow.push({ s, size: w, alpha });
    }

    this.screen(1, drawProfessions);
    this.board = this.screen(-1, (c) => { c.fillStyle = "#040a18"; c.fillRect(0, 0, SCREEN.px, SCREEN.py); });
    for (const m of root.getChildMeshes()) m.isPickable = false;
  }

  /** What the board says about this room. Everyone may know all of it. The stand shows this player their own state. */
  setRoom(room: Room): void {
    this.stand.setChosen(room.myDuty?.chosen != null);
    const present = room.players.filter((p) => p.connected).length;
    const rows: [string, string][] = [
      ["Mã phòng", room.code], ["Người chơi", `${room.players.length}/${roomConfig.maxPlayers}`], ["Gián điệp", spiesText(room.spies, present)],
      ["Sức mạnh Boss", `${BOSS_POWER[room.bossPower]} (máu ×${matchConfig.boss.power[room.bossPower].toLocaleString("vi-VN")})`], ["Thời lượng", "Không giới hạn"],
    ];
    const text = JSON.stringify(rows);
    if (text === this.written) return;
    this.written = text;
    const c = this.board.getContext() as unknown as CanvasRenderingContext2D;
    frame(c, "CẤU HÌNH TRẬN", "#45d4ff");
    rows.forEach(([name, value], i) => {
      const y = 158 + i * 68;
      c.fillStyle = i % 2 ? "#0a1a38" : "#0d2247";
      c.fillRect(44, y - 44, SCREEN.px - 88, 60);
      c.fillStyle = "#8fb0d6"; c.font = `400 34px ${FONT}`; c.textAlign = "left"; c.fillText(name, 68, y);
      c.fillStyle = "#ffffff"; c.font = `600 38px ${FONT}`; c.textAlign = "right"; c.fillText(value, SCREEN.px - 68, y);
    });
    this.board.update();
  }

  setGate(open: boolean): void { this.room?.setGates(open); }
  setQuality(q: Quality): void { this.room?.setQuality(q); }

  setVisible(v: boolean): void {
    if (this.root.isEnabled() === v) return;
    this.root.setEnabled(v);
    this.room?.setVisible(v);
    for (const g of this.glow) g.s.isVisible = v;
  }

  /** \`still\`: less motion was asked for. */
  update(dt: number, still: boolean): void {
    const t = this.time += dt, breath = 0.5 + 0.5 * Math.sin(t * 1.3);
    this.room?.update(dt);
    for (const g of this.glow) g.s.color.a = g.alpha * (0.8 + 0.2 * breath);
    this.stand.update(t, still);
    if (still) return;
    this.column.uOffset = t * 0.02;
    this.crystal.rotation.y = t * 0.28;
    this.crystal.position.y = MIDDLE + Math.sin(t * 0.8) * 0.05;
    for (const b of this.bands) b.node.rotation.y = t * b.speed;
  }

  dispose(): void {
    this.room?.dispose();
    this.sprites.dispose();
    this.stand.dispose();
    this.root.dispose(false, true);
  }

  private screen(side: 1 | -1, draw: (c: CanvasRenderingContext2D) => void): DynamicTexture {
    const t = new DynamicTexture("board", { width: SCREEN.px, height: SCREEN.py }, this.scene, true, Texture.TRILINEAR_SAMPLINGMODE);
    draw(t.getContext() as unknown as CanvasRenderingContext2D);
    t.update();
    t.anisotropicFilteringLevel = 4;
    const m = new StandardMaterial("board", this.scene);
    m.disableLighting = true;
    m.diffuseColor = m.specularColor = Color3.Black();
    m.emissiveTexture = t;
    m.backFaceCulling = false;
    const { x, y, z, wide, high } = SCREEN, mesh = new Mesh("board", this.scene), data = new VertexData();
    // Left to right as seen from the middle of the hall.
    const at = (u: number, v: number) => [HUB.x + side * x, y + (v - 0.5) * high, HUB.z + z + side * (u - 0.5) * wide];
    data.positions = [...at(0, 0), ...at(1, 0), ...at(1, 1), ...at(0, 1)];
    data.uvs = [0, 0, 1, 0, 1, 1, 0, 1];
    data.normals = Array.from({ length: 4 }, () => [-side, 0, 0]).flat();
    data.indices = [0, 1, 2, 0, 2, 3];
    data.applyToMesh(mesh);
    mesh.material = m;
    mesh.parent = this.root;
    mesh.freezeWorldMatrix();
    return t;
  }

  private plain(): void {
    const m = new StandardMaterial("plain", this.scene);
    m.disableLighting = true;
    const floor = m.clone("plainFloor");
    m.emissiveColor = new Color3(0.10, 0.17, 0.36);
    floor.emissiveColor = new Color3(0.05, 0.08, 0.17);
    for (const { min, max, surface } of hub.boxes) {
      const b = CreateBox("plain", { width: max.x - min.x, height: max.y - min.y, depth: max.z - min.z }, this.scene);
      b.position.set((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2);
      b.material = surface === "floor" ? floor : m;
      b.parent = this.root;
    }
  }
}

/** Arcs with gaps, once around a band. */
function arcs(scene: Scene): DynamicTexture {
  const t = new DynamicTexture("arcs", { width: 512, height: 8 }, scene, true), c = t.getContext() as unknown as CanvasRenderingContext2D;
  c.fillStyle = "#000";
  c.fillRect(0, 0, 512, 8);
  for (const [from, to] of [[0, 120], [150, 162], [174, 300], [330, 342], [356, 480]] as const) {
    const g = c.createLinearGradient(from, 0, to, 0);
    g.addColorStop(0, "#222"); g.addColorStop(0.5, "#fff"); g.addColorStop(1, "#222");
    c.fillStyle = g;
    c.fillRect(from, 0, to - from, 8);
  }
  t.update();
  t.getAlphaFromRGB = true;
  return t;
}

function frame(c: CanvasRenderingContext2D, title: string, color: string): void {
  const { px, py } = SCREEN, back = c.createLinearGradient(0, 0, 0, py);
  back.addColorStop(0, "#0a1a3a"); back.addColorStop(1, "#040a18");
  c.fillStyle = back;
  c.fillRect(0, 0, px, py);
  c.strokeStyle = color; c.lineWidth = 4;
  c.strokeRect(14, 14, px - 28, py - 28);
  c.fillStyle = color;
  c.fillRect(44, 84, px - 88, 3);
  c.textAlign = "center"; c.font = `600 48px ${FONT}`;
  c.fillText(title, px / 2, 68);
}

/** The eight professions with their skills. Which one somebody has chosen is never shown here. */
function drawProfessions(c: CanvasRenderingContext2D): void {
  frame(c, "TRẠM NGHỀ NGHIỆP", "#b48cff");
  professionIds.forEach((id, i) => {
    const x = 44 + (i % 2) * 474, y = 104 + Math.floor(i / 2) * 91;
    c.fillStyle = "#1b1440";
    c.fillRect(x, y, 462, 82);
    c.fillStyle = "#8f5cff";
    c.fillRect(x, y, 6, 82);
    c.textAlign = "left";
    c.fillStyle = "#ffffff"; c.font = `600 32px ${FONT}`; c.fillText(professions[id].name, x + 24, y + 37, 426);
    c.fillStyle = "#c3b2f2"; c.font = `400 25px ${FONT}`; c.fillText(skills[id].name, x + 24, y + 68, 426);
  });
}
