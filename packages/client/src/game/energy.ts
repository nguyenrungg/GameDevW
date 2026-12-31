import { Constants } from "@babylonjs/core/Engines/constants";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import "@babylonjs/core/Engines/Extensions/engine.dynamicTexture";

// Parts of the energy core, which stands in the menu and in the hall.

export function additive(m: StandardMaterial): void {
  m.disableLighting = true;
  m.diffuseColor = m.specularColor = Color3.Black();
  m.alphaMode = Constants.ALPHA_ADD;
  m.alpha = 0.999; // sorted and blended like glass
  m.disableDepthWrite = true;
}

/** Vertical streaks that fade towards both ends. */
export function streaks(scene: Scene): DynamicTexture {
  const t = new DynamicTexture("streaks", { width: 512, height: 256 }, scene, true);
  const c = t.getContext() as unknown as CanvasRenderingContext2D;
  c.fillStyle = "#000";
  c.fillRect(0, 0, 512, 256);
  c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 90; i++) {
    const w = 2 + Math.random() ** 2 * 26, x = Math.random() * 512, a = 0.05 + Math.random() * 0.22;
    const g = c.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, "rgba(20,90,255,0)"); g.addColorStop(0.5, `rgba(56,128,255,${a})`); g.addColorStop(1, "rgba(20,90,255,0)");
    c.fillStyle = g;
    for (const dx of [0, -512]) c.fillRect(x + dx, 0, w, 256);
  }
  c.globalCompositeOperation = "source-over";
  const fade = c.createLinearGradient(0, 0, 0, 256);
  fade.addColorStop(0, "rgba(0,0,0,.1)"); fade.addColorStop(0.18, "rgba(0,0,0,.5)"); fade.addColorStop(0.5, "rgba(0,0,0,.62)"); fade.addColorStop(0.85, "rgba(0,0,0,.35)"); fade.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = fade;
  c.fillRect(0, 0, 512, 256);
  t.update();
  t.wrapU = Texture.WRAP_ADDRESSMODE;
  t.wrapV = Texture.CLAMP_ADDRESSMODE;
  return t;
}

/** Cut stone with flat faces: a waist of six corners between two points. */
export function gem(name: string, scene: Scene, r: number, up: number, down: number): Mesh {
  const n = 6, positions: number[] = [], indices: number[] = [], normals: number[] = [];
  const ring = (k: number, y: number, s: number, turn: number) => { const a = ((k + turn) / n) * Math.PI * 2, q = r * s * (k % 2 ? 0.86 : 1); return [Math.cos(a) * q, y, Math.sin(a) * q]; };
  const tri = (...p: number[][]) => {
    // Seen from outside every face must wind the same way, whatever order the corners come in.
    const [a, b, c] = p.map((v) => Vector3.FromArray(v)) as [Vector3, Vector3, Vector3];
    const outward = Vector3.Dot(Vector3.Cross(b.subtract(a), c.subtract(a)), a.add(b).add(c)) > 0;
    const i = positions.length / 3;
    for (const v of outward ? [a, b, c] : [a, c, b]) positions.push(v.x, v.y, v.z);
    indices.push(i, i + 1, i + 2);
  };
  for (let k = 0; k < n; k++) {
    const a = ring(k, up * 0.12, 1, 0), b = ring(k + 1, up * 0.12, 1, 0), c = ring(k, -down * 0.14, 0.94, 0.5), d = ring(k + 1, -down * 0.14, 0.94, 0.5);
    tri([0, up, 0], a, b); tri(a, b, c); tri(b, c, d); tri([0, -down, 0], c, d);
  }
  VertexData.ComputeNormals(positions, indices, normals, { useRightHandedSystem: true });
  const data = new VertexData();
  data.positions = positions; data.indices = indices; data.normals = normals;
  const m = new Mesh(name, scene);
  data.applyToMesh(m);
  return m;
}
