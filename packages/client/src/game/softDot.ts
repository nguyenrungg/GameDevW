import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Scene } from "@babylonjs/core/scene";

/** White dot that fades out to the edge. */
export function softDot(scene: Scene): Texture {
  const n = 64;
  const data = new Uint8Array(n * n * 4).fill(255);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.min(1, Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2));
    data[(y * n + x) * 4 + 3] = Math.round(255 * (1 - d) ** 2 * (1 + 2 * d) * (1 - d));
  }
  const t = RawTexture.CreateRGBATexture(data, n, n, scene, false, false, Texture.BILINEAR_SAMPLINGMODE);
  t.hasAlpha = true;
  return t;
}
