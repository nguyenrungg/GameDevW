import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import type { AssetContainer } from "@babylonjs/core/assetContainer";
import { MeshoptCompression } from "@babylonjs/core/Meshes/Compression/meshoptCompression";
import type { Scene } from "@babylonjs/core/scene";
import "@babylonjs/loaders/glTF/2.0/glTFLoader";
import "@babylonjs/loaders/glTF/2.0/Extensions/EXT_meshopt_compression";
import "@babylonjs/loaders/glTF/2.0/Extensions/EXT_texture_webp";
import "@babylonjs/loaders/glTF/2.0/Extensions/ExtrasAsMetadata";
import "@babylonjs/loaders/glTF/2.0/Extensions/KHR_materials_emissive_strength";
import "@babylonjs/loaders/glTF/2.0/Extensions/KHR_mesh_quantization";
import { MeshoptDecoder } from "meshoptimizer/decoder";

// Babylon.js would download its decoder from a CDN. This uses the copy in our own bundle.
Object.defineProperty(MeshoptCompression, "Default", {
  value: {
    async decodeGltfBufferAsync(source: Uint8Array, count: number, stride: number, mode: string, filter?: string) {
      await MeshoptDecoder.ready;
      const out = new Uint8Array(count * stride);
      MeshoptDecoder.decodeGltfBuffer(out, count, stride, source, mode, filter);
      return out;
    },
  },
});

/** Loads each GLB once and shares it. Everything is freed together with the scene. */
export class AssetLibrary {
  private readonly containers = new Map<string, Promise<AssetContainer>>();
  private readonly bytes = new Map<string, [loaded: number, total: number]>();

  constructor(private readonly scene: Scene, private readonly onProgress: (fraction: number) => void) {}

  /** `quiet` leaves the loading bar alone, for things that arrive while the game runs. */
  load(url: string, quiet = false): Promise<AssetContainer> {
    let p = this.containers.get(url);
    if (!p) {
      p = LoadAssetContainerAsync(url, this.scene, {
        pluginExtension: ".glb",
        onProgress: (e) => { if (e.lengthComputable && !quiet) this.report(url, e.loaded, e.total); },
      });
      this.containers.set(url, p);
      // A failed download may be tried again.
      p.catch(() => this.containers.delete(url));
    }
    return p;
  }

  /** Frees one file. Nothing may use it any more. */
  async unload(url: string): Promise<void> {
    const p = this.containers.get(url);
    this.containers.delete(url);
    (await p)?.dispose();
  }

  dispose(): void {
    for (const p of this.containers.values()) void p.then((c) => c.dispose(), () => {});
    this.containers.clear();
  }

  private report(url: string, loaded: number, total: number): void {
    this.bytes.set(url, [loaded, total]);
    let a = 0, b = 0;
    for (const [l, t] of this.bytes.values()) { a += l; b += t; }
    this.onProgress(a / b);
  }
}
