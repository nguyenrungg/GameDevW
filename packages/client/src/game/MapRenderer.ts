import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import "@babylonjs/core/Meshes/thinInstanceMesh";
import type { Scene } from "@babylonjs/core/scene";
import { zoneAt, type Box, type GameMap, type Surface } from "@its/shared";

const COLORS: Record<Surface, string> = {
  floor: "#475569", wall: "#cbd5e1", outerWall: "#64748b", platform: "#94a3b8", desk: "#b08968",
  rack: "#1e293b", crate: "#c98b45", metal: "#5b6b80", screen: "#22d3ee", glass: "#7dd3fc", gate: "#b45309",
};
const ZONE_COLORS: Record<string, string> = {
  corridor: "#8a94a6", office: "#6f93b8", meeting: "#a48bb5", server: "#5c9ea0", lobby: "#b3a27c", storage: "#a9856b", workshop: "#86a078",
  hall: "#94a3b8", canteen: "#c2a878", generator: "#7f8c6b", security: "#7189a8", containment: "#8f6b6b",
};

/** Draws the collision boxes themselves, so what players see is exactly what blocks them. Zones with a model lose theirs when it arrives. */
export class MapRenderer {
  private readonly sun: DirectionalLight;
  private readonly sky: HemisphericLight;
  /** 0 with light, 1 without. */
  dark = 0;
  private readonly casters: Mesh[] = [];
  private shadows: ShadowGenerator | null = null;
  private baked = false;
  /** Shared walls and floor, and the outsides of rooms that have their model. */
  private readonly plain: Mesh[] = [];
  /** Plain boxes that stand in for a room until its model is loaded, by zone. */
  private readonly standIns = new Map<string, Mesh[]>();
  /** Plain gates, until the cell has its model. */
  private gates: Mesh | null = null;
  private readonly cell: string | undefined;

  constructor(private readonly scene: Scene, map: GameMap, modelled: readonly string[]) {
    const sky = new HemisphericLight("sky", new Vector3(0.2, 1, 0.1), scene);
    sky.intensity = 0.6;
    sky.groundColor = new Color3(0.35, 0.37, 0.45);
    this.sky = sky;
    this.sun = new DirectionalLight("sun", new Vector3(-0.45, -1, 0.35), scene);
    this.sun.position = new Vector3(15, 35, -12);
    this.sun.intensity = 0.55;

    const groups = new Map<Surface, Box[]>();
    const rooms = new Map(modelled.map((id) => [id, new Map<Surface, Box[]>()]));
    for (const b of map.boxes) {
      const x = (b.min.x + b.max.x) / 2, z = (b.min.z + b.max.z) / 2;
      const zone = zoneAt(map, x, z);
      // Walls between zones stay. A partition inside a room belongs to that room.
      const partition = zone && b.min.x > zone.minX + 0.5 && b.max.x < zone.maxX - 0.5 && b.min.z > zone.minZ + 0.5 && b.max.z < zone.maxZ - 0.5;
      const inside = b.surface !== "outerWall" && b.surface !== "floor" && (b.surface !== "wall" || partition) ? zone?.id : undefined;
      const g = rooms.get(inside ?? "") ?? groups;
      g.set(b.surface, [...(g.get(b.surface) ?? []), b]);
    }
    for (const [surface, boxes] of groups) this.plain.push(this.addBoxes(surface, boxes));
    for (const [id, own] of rooms) this.standIns.set(id, [...own].map(([surface, boxes]) => this.addBoxes(surface, boxes)));
    this.addZoneFloors(map);
    this.cell = zoneAt(map, map.bossSpawn.x, map.bossSpawn.z)?.id;
    if (map.gates.length) this.gates = this.addBoxes("gate", [...map.gates]);
  }

  setGates(open: boolean): void { this.gates?.setEnabled(!open); }

  /** The model of a room is there: drop its stand-ins and close the outside of its higher walls. */
  enterRoom(zone: string, shell: readonly Box[]): void {
    for (const m of this.standIns.get(zone) ?? []) {
      const i = this.casters.indexOf(m);
      if (i >= 0) this.casters.splice(i, 1);
      this.shadows?.removeShadowCaster(m, false);
      m.dispose();
    }
    this.standIns.delete(zone);
    if (zone === this.cell && this.gates) {
      this.casters.splice(this.casters.indexOf(this.gates), 1);
      this.shadows?.removeShadowCaster(this.gates, false);
      this.gates.dispose();
      this.gates = null;
    }
    const closed = this.addBoxes("wall", [...shell]);
    this.plain.push(closed);
    this.shadows?.addShadowCaster(closed, false);
  }

  /** Main lights off, weak red emergency light on. Follows the zone the camera is in. */
  setPower(on: boolean, dt: number): void {
    const goal = on ? 0 : 1;
    if (this.dark === goal) return;
    this.dark = Math.abs(goal - this.dark) < 0.01 ? goal : this.dark + (goal - this.dark) * (1 - Math.exp(-8 * dt));
    const k = this.dark;
    this.sun.intensity = 0.55 * (1 - 0.92 * k);
    this.sky.intensity = 0.6 - 0.2 * k;
    this.sky.diffuse.set(1, 1 - 0.55 * k, 1 - 0.55 * k);
  }

  /** Rooms with models have baked shadows, so the live ones may lag there. */
  setShadowPace(everyFrames: number): void {
    const map = this.shadows?.getShadowMap();
    if (map && map.refreshRate !== everyFrames) map.refreshRate = everyFrames;
  }

  /** Every zone has its model, with baked shadows: live shadows and plain meshes are no longer needed. */
  complete(): void {
    this.setShadowSize(0);
    this.baked = true;
    // All of them, because a mesh that still receives shadows would read the shadow map that is gone.
    for (const m of this.plain) m.dispose();
    this.plain.length = this.casters.length = 0;
  }

  /** `size` 0 turns shadows off. */
  setShadowSize(size: number): ShadowGenerator | null {
    if (this.shadows) {
      this.shadows.dispose();
      // Babylon keeps drawing with the old shader until the new one is ready, and the old one reads the shadow map that is gone.
      for (const mesh of this.scene.meshes) for (const part of mesh.subMeshes ?? []) part.resetDrawCache();
    }
    this.shadows = null;
    if (size > 0 && !this.baked) {
      const g = new ShadowGenerator(size, this.sun);
      g.usePercentageCloserFiltering = true;
      g.bias = 0.004;
      g.normalBias = 0.08;
      for (const m of this.casters) g.addShadowCaster(m, false);
      this.shadows = g;
    }
    return this.shadows;
  }

  private material(name: string, hex: string): StandardMaterial {
    const m = new StandardMaterial(name, this.scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = Color3.Black();
    return m;
  }

  private addBoxes(surface: Surface, boxes: Box[]): Mesh {
    const mesh = CreateBox(`map-${surface}`, { size: 1 }, this.scene);
    const mat = this.material(surface, COLORS[surface]);
    if (surface === "glass" || surface === "gate") mat.alpha = surface === "glass" ? 0.25 : 0.6;
    if (surface === "screen") mat.emissiveColor = new Color3(0.05, 0.35, 0.4);
    mesh.material = mat;
    const data = new Float32Array(boxes.length * 16);
    boxes.forEach((b, i) => {
      Matrix.Compose(
        new Vector3(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z),
        Quaternion.Identity(),
        new Vector3((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2),
      ).copyToArray(data, i * 16);
    });
    mesh.thinInstanceSetBuffer("matrix", data, 16, true);
    mesh.thinInstanceRefreshBoundingInfo();
    this.finish(mesh);
    if (surface !== "floor") this.casters.push(mesh);
    return mesh;
  }

  private addZoneFloors(map: GameMap): void {
    // A 2x2 checker gives a sense of speed on otherwise flat floors. One tile is 1 m.
    const a = 255, b = 232;
    const checker = RawTexture.CreateRGBATexture(
      new Uint8Array([a, a, a, 255, b, b, b, 255, b, b, b, 255, a, a, a, 255]),
      2, 2, this.scene, false, false, Texture.NEAREST_SAMPLINGMODE,
    );
    checker.wrapU = checker.wrapV = Texture.WRAP_ADDRESSMODE;
    for (const z of map.zones) {
      const w = z.maxX - z.minX, d = z.maxZ - z.minZ;
      const mesh = CreateGround(`zone-${z.id}`, { width: w, height: d }, this.scene);
      mesh.position.set((z.minX + z.maxX) / 2, 0.01, (z.minZ + z.maxZ) / 2);
      const tex = checker.clone()!;
      tex.uScale = w / 2;
      tex.vScale = d / 2;
      const mat = this.material(`zone-${z.id}`, ZONE_COLORS[z.id] ?? "#888888");
      mat.diffuseTexture = tex;
      mesh.material = mat;
      this.finish(mesh);
      this.standIns.get(z.id)?.push(mesh);
    }
    checker.dispose();
  }

  private finish(mesh: Mesh): void {
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    mesh.freezeWorldMatrix();
    mesh.doNotSyncBoundingInfo = true;
  }
}
