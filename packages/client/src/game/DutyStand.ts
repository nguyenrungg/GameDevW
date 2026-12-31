import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import type { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { DUTY_STAND, HUB } from "@its/shared";
import { additive } from "./energy.ts";

const OPEN = new Color3(0.62, 0.34, 1), DONE = new Color3(0.16, 0.9, 0.72);
const FONT = `Bahnschrift, "Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif`;
const paint = (t: DynamicTexture) => t.getContext() as unknown as CanvasRenderingContext2D;

/**
 * The stand where the functional role is chosen: three cards of light turn above it until this player has confirmed one, then a single one stays.
 * It is drawn from what this player knows about themself, so everyone sees only their own state, and never which role it is.
 */
export class DutyStand {
  /** Solid parts, for the light that shades them. */
  readonly solid: Mesh[] = [];
  private readonly cards: Mesh[] = [];
  private readonly ring: TransformNode;
  private readonly glow: StandardMaterial;
  private readonly face: { m: StandardMaterial; open: DynamicTexture; done: DynamicTexture };
  private readonly sign: DynamicTexture;
  private chosen: boolean | null = null;

  constructor(scene: Scene, parent: TransformNode, beam: Texture) {
    const { x, z, r, high } = DUTY_STAND, root = new TransformNode("dutyStand", scene);
    root.parent = parent;
    root.position.set(HUB.x + x, 0, HUB.z + z);
    const metal = new StandardMaterial("dutyMetal", scene);
    metal.diffuseColor = new Color3(0.06, 0.085, 0.17);
    metal.emissiveColor = new Color3(0.02, 0.035, 0.085);
    metal.specularColor = new Color3(0.25, 0.35, 0.6);
    const drum = (h: number, y: number, bottom: number, top: number) => {
      const m = CreateCylinder("dutyDrum", { height: h, diameterBottom: bottom * 2, diameterTop: top * 2, tessellation: 8 }, scene);
      m.convertToFlatShadedMesh();
      m.position.y = y + h / 2;
      m.material = metal;
      this.solid.push(m);
    };
    drum(0.16, 0, r, r * 0.94);
    drum(high - 0.32, 0.16, r * 0.7, r * 0.56);
    drum(0.16, high - 0.16, r * 0.8, r);

    this.glow = new StandardMaterial("dutyGlow", scene);
    additive(this.glow);
    const lit: Mesh[] = [[r * 0.96, 0.13, 0.03], [r * 1.005, high - 0.02, 0.035], [r * 0.6, high - 0.3, 0.05]].map(([q, y, h]) => {
      const m = CreateCylinder("dutyBand", { height: h!, diameter: q! * 2 + 0.02, tessellation: 8, cap: Mesh.NO_CAP, sideOrientation: Mesh.DOUBLESIDE }, scene);
      m.position.y = y!;
      m.material = this.glow;
      return m;
    });
    const light = new StandardMaterial("dutyBeam", scene);
    additive(light);
    light.emissiveTexture = beam;
    const cone = CreateCylinder("dutyBeam", { height: 1.7, diameterBottom: r * 1.3, diameterTop: r * 2.3, tessellation: 24, cap: Mesh.NO_CAP, sideOrientation: Mesh.DOUBLESIDE }, scene);
    cone.position.y = high + 0.85;
    cone.material = light;

    const m = new StandardMaterial("dutyCard", scene), open = this.card(scene, "?", "#b98cff"), done = this.card(scene, "✓", "#4be8c4");
    additive(m);
    m.emissiveTexture = open;
    this.face = { m, open, done };
    this.ring = new TransformNode("dutyRing", scene);
    this.ring.parent = root;
    this.ring.position.y = high + 0.92;
    for (let i = 0; i < 3; i++) {
      const c = CreatePlane("dutyCard", { width: 0.52, height: 0.76, sideOrientation: Mesh.DOUBLESIDE }, scene), a = (i / 3) * Math.PI * 2;
      c.position.set(Math.sin(a) * 0.52, 0, Math.cos(a) * 0.52);
      c.rotation.y = a;
      c.material = m;
      c.parent = this.ring;
      this.cards.push(c);
    }

    this.sign = new DynamicTexture("dutySign", { width: 512, height: 160 }, scene, true);
    const plate = CreatePlane("dutySign", { width: 1.7, height: 0.53 }, scene), pm = new StandardMaterial("dutySign", scene);
    additive(pm);
    pm.emissiveTexture = this.sign;
    pm.backFaceCulling = false;
    plate.billboardMode = Mesh.BILLBOARDMODE_Y;
    plate.position.y = high + 1.85;
    plate.material = pm;
    for (const part of [...this.solid, ...lit, cone, plate]) part.parent = root;
    this.setChosen(false);
  }

  setChosen(chosen: boolean): void {
    if (chosen === this.chosen) return;
    this.chosen = chosen;
    this.glow.emissiveColor = chosen ? DONE : OPEN;
    this.face.m.emissiveTexture = chosen ? this.face.done : this.face.open;
    this.cards.forEach((c, i) => {
      c.setEnabled(!chosen || i === 0);
      const a = (i / 3) * Math.PI * 2, out = chosen ? 0 : 0.52;
      c.position.set(Math.sin(a) * out, 0, Math.cos(a) * out);
      c.scaling.setAll(chosen ? 1.3 : 1);
    });
    const c = paint(this.sign);
    c.fillStyle = "#000";
    c.fillRect(0, 0, 512, 160);
    c.textAlign = "center";
    c.fillStyle = "#dfeaff"; c.font = `600 62px ${FONT}`; c.fillText("TRẠM CHỌN ROLE", 256, 66, 500);
    c.fillStyle = chosen ? "#4be8c4" : "#ffc94d"; c.font = `600 48px ${FONT}`; c.fillText(chosen ? "Bạn đã chọn" : "Bạn chưa chọn", 256, 132);
    this.sign.update();
  }

  /** `still`: less motion was asked for. */
  update(time: number, still: boolean): void {
    if (still) return;
    this.ring.rotation.y = time * 0.7;
    this.ring.position.y = DUTY_STAND.high + 0.92 + Math.sin(time * 1.4) * 0.05;
    if (!this.chosen) this.glow.emissiveColor.copyFrom(OPEN).scaleInPlace(0.75 + 0.35 * Math.sin(time * 2.6));
  }

  dispose(): void { this.face.open.dispose(); this.face.done.dispose(); }

  private card(scene: Scene, mark: string, color: string): DynamicTexture {
    const t = new DynamicTexture("dutyCard", { width: 208, height: 304 }, scene, true), c = paint(t), back = c.createLinearGradient(0, 0, 0, 304);
    back.addColorStop(0, "#2a1760"); back.addColorStop(1, "#0a1c4a");
    c.fillStyle = back;
    c.fillRect(0, 0, 208, 304);
    c.strokeStyle = color;
    c.lineWidth = 9; c.strokeRect(7, 7, 194, 290);
    c.lineWidth = 2; c.strokeRect(22, 22, 164, 260);
    c.fillStyle = color; c.font = `700 150px ${FONT}`; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(mark, 104, 158);
    t.update();
    return t;
  }
}
