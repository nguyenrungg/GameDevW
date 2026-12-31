import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import "@babylonjs/core/Meshes/thinInstanceMesh";
import type { Scene } from "@babylonjs/core/scene";
import type { Vec3 } from "@its/shared";

const MAX = 18;

/** Soft shadows under everyone in rooms with baked light. Without them characters would seem to float. */
export class ContactShadows {
  private readonly mesh: Mesh;
  private readonly matrices = new Float32Array(MAX * 16);

  constructor(scene: Scene, dot: Texture) {
    const shade = new StandardMaterial("contactShadows", scene);
    shade.diffuseColor = shade.specularColor = Color3.Black();
    shade.disableLighting = true;
    shade.opacityTexture = dot;
    shade.alpha = 0.75;
    shade.zOffset = -3;
    this.mesh = CreateGround("contactShadows", { width: 1, height: 1 }, scene);
    this.mesh.material = shade;
    this.mesh.isPickable = false;
    this.mesh.isVisible = false;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.thinInstanceSetBuffer("matrix", this.matrices, 16, false);
  }

  update(feet: readonly { pos: Vec3; size: number }[]): void {
    const n = Math.min(feet.length, MAX);
    for (let i = 0; i < n; i++) {
      const { pos, size } = feet[i]!;
      const o = i * 16;
      this.matrices.fill(0, o, o + 16);
      this.matrices[o] = this.matrices[o + 10] = size;
      this.matrices[o + 5] = this.matrices[o + 15] = 1;
      this.matrices[o + 12] = pos.x;
      this.matrices[o + 13] = pos.y + 0.025;
      this.matrices[o + 14] = pos.z;
    }
    this.mesh.thinInstanceCount = n;
    this.mesh.isVisible = n > 0;
    if (n) this.mesh.thinInstanceBufferUpdated("matrix");
  }
}
