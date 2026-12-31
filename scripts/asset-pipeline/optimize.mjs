// Raw Blender export -> game files: smaller textures, WebP, meshopt, validation. Usage: node scripts/asset-pipeline/optimize.mjs [materials|lab|corridor|lobby|office|meeting|server|storage|props|player|boss|chibi|chibi-snow ...]
// Textures live in materials.glb only. The rooms carry geometry and the names of their materials.
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { Logger, NodeIO, PropertyType } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, quantize, reorder, textureCompress } from "@gltf-transform/functions";
import validator from "gltf-validator";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";
import { filterReflections } from "./reflections.mjs";

import { LOOKS } from "./looks.mjs";

const RAW = "assets/export";
const ROOMS = ["lab", "corridor", "lobby", "office", "meeting", "server", "storage", "hall", "canteen", "generator", "security", "containment", "menu", "hub"], CHARACTERS = ["player", "boss", "chibi", ...LOOKS.map((l) => `chibi-${l}`)];
/** Longest side in pixels. Normal maps keep more quality, because errors in them show up as wrong reflections. */
const SIZE = { concrete: 512, tread: 512, carpet: 512 };

/** The light of the menu chamber (violet) and of the hall (navy) is graded a little from cyan towards indigo. */
const INDIGO = [[1.08, 0, 0.07], [0, 0.86, 0], [0, 0, 1.04]], NAVY = [[0.74, 0, 0], [0, 0.93, 0], [0, 0, 1.03]], SAME = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
let failed = false;

async function optimize(name) {
  const OUT = `assets/models/${CHARACTERS.includes(name) || name === "props" ? "characters" : "environments"}`, skinned = CHARACTERS.includes(name);
  await mkdir(OUT, { recursive: true });
  const doc = (await io.read(`${RAW}/${name}.glb`)).setLogger(new Logger(Logger.Verbosity.ERROR));
  for (const m of doc.getRoot().listMaterials()) {
    // The ORM texture carries occlusion in red; the exporter only wires green and blue. On characters red is the share of the suit colour.
    const orm = m.getMetallicRoughnessTexture();
    if (orm && !skinned) m.setOcclusionTexture(orm);
  }
  for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) {
    // Vertex colours mean something only on tinted materials.
    const tinted = ["paint", "metal", "floor", "tread", "concrete", "rubber", "carpet", "wood"].includes(p.getMaterial()?.getName());
    for (const s of p.listSemantics()) if (s.startsWith("COLOR_") && (!tinted || s !== "COLOR_0")) p.setAttribute(s, null);
  }
  // Not materials: without textures many look the same, and only their names tell them apart.
  await doc.transform(dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.MESH, PropertyType.TEXTURE] }), prune({ keepLeaves: true, keepAttributes: true }));
  for (const t of doc.getRoot().listTextures()) {
    const [name, kind] = t.getName().split("_");
    const chibi = name.startsWith("chibi");
    const n = SIZE[name] ?? (name === "boss" && (kind === "base" || kind === "normal") || chibi && kind === "base" ? 2048 : chibi && kind === "glow" ? 512 : 1024);
    await doc.transform(textureCompress({ encoder: sharp, targetFormat: "webp", resize: [n, n], quality: kind === "normal" || chibi ? 88 : skinned && kind === "orm" ? 90 : 80, pattern: new RegExp(`^${t.getName()}$`) }));
  }
  if (skinned) {
    // Whole numbers for everything but positions: those would move into the skeleton and spoil the bounding boxes.
    await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(NORMAL|TEXCOORD|JOINTS|WEIGHTS)(_\d+)?$/, quantizeNormal: 10, quantizeTexcoord: 16 }));
    doc.createExtension(KHRMeshQuantization).setRequired(true);
    doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  } else await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium", quantizePosition: 16, quantizeTexcoord: 16, quantizeNormal: 10, quantizeColor: 8 }));
  await io.write(`${OUT}/${name}.glb`, doc);

  const files = [`${name}.glb`];
  if (ROOMS.includes(name)) {
    const lasting = name === "menu" || name === "hub"; // their power never fails
    const states = lasting ? ["on"] : ["on", "off"];
    for (const s of states) await sharp(`${RAW}/${name}_light_${s}.png`).removeAlpha().recomb(name === "menu" ? INDIGO : name === "hub" ? NAVY : SAME).webp({ quality: 90, smartSubsample: true }).toFile(`${OUT}/${name}-light-${s}.webp`);
    await filterReflections([[`${RAW}/${name}_env.hdr`, `${OUT}/${name}-reflections.env`]]);
    await writeFile(`${OUT}/${name}.json`, await readFile(`${RAW}/${name}.json`));
    files.push(...states.map((s) => `${name}-light-${s}.webp`), `${name}-reflections.env`);
  }

  const report = await validator.validateBytes(new Uint8Array(await readFile(`${OUT}/${name}.glb`)), { maxIssues: 20 });
  const { numErrors, numWarnings, messages } = report.issues;
  console.log(`validator ${name}: ${numErrors} errors, ${numWarnings} warnings`);
  for (const m of messages.filter((x) => x.severity < 2)) console.log(" ", m.code, m.message, m.pointer);
  for (const f of files) console.log(" ", f.padEnd(24), `${((await stat(`${OUT}/${f}`)).size / 1024).toFixed(0)} KB`);
  const root = doc.getRoot();
  console.log("draw groups:", root.listMeshes().reduce((n, m) => n + m.listPrimitives().length, 0), "textures:", root.listTextures().map((t) => `${t.getName()} ${t.getSize()?.[0]} ${(t.getImage().byteLength / 1024).toFixed(0)}K`).join(", "));
  if (numErrors) failed = true;
}

for (const name of process.argv.length > 2 ? process.argv.slice(2) : ["materials", ...ROOMS, "props", ...CHARACTERS]) await optimize(name);
if (failed) process.exit(1);
