import { Engine } from "@babylonjs/core/Engines/engine";
import "@babylonjs/core/Engines/Extensions/engine.renderTargetCube";
import { HDRCubeTexture } from "@babylonjs/core/Materials/Textures/hdrCubeTexture";
import { CreateEnvTextureAsync } from "@babylonjs/core/Misc/environmentTextureTools";
import { Scene } from "@babylonjs/core/scene";

const engine = new Engine(document.createElement("canvas"), false), scene = new Scene(engine);

/** The same filter the game used to run while loading. Takes and returns base64. */
window.filter = async (hdr) => {
  const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(hdr), (c) => c.charCodeAt(0))]));
  const texture = await new Promise((resolve, reject) => { const t = new HDRCubeTexture(url, scene, 128, false, true, false, true, () => resolve(t), (m) => reject(new Error(m))); });
  // PNG, because the other formats lose some of the brightness, which is split over colour and alpha.
  const bytes = new Uint8Array(await CreateEnvTextureAsync(texture, { imageType: "image/png", disableIrradianceTexture: true }));
  texture.dispose();
  URL.revokeObjectURL(url);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
};
