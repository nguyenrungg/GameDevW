// Pictures of the characters for the menu: card, whole figure (shown until the model is loaded) and portrait. Usage: npm run menu:character [-- <id> ...]
// Before, for the first one ("default"): blender -b -P scripts/blender/chibi.py -- --preview <full path of the project>/assets/export/menu --views card,figure
// Before, for the others: blender -b -P scripts/blender/roster.py -- --who <id> --pictures <full path of the project>/assets/export/roster/<id>
import sharp from "sharp";
import { LOOKS } from "../asset-pipeline/looks.mjs";

for (const id of process.argv.length > 2 ? process.argv.slice(2) : ["default", ...LOOKS]) {
  const [from, to] = id === "default" ? ["assets/export/menu", "chibi"] : [`assets/export/roster/${id}`, `chibi-${id}`], card = `${from}_card.png`;
  for (const [name, picture] of [
    ["card", sharp(card).resize({ width: 480 })],
    ["figure", sharp(`${from}_figure.png`)],
    ["portrait", sharp(card).extract({ left: 100, top: 128, width: 440, height: 440 }).resize(256)],
  ]) {
    const { width, height, size } = await picture.webp({ quality: 88, alphaQuality: 92 }).toFile(`assets/menu/character/${to}-${name}.webp`);
    console.log(`${to}-${name}.webp ${width} x ${height}, ${Math.round(size / 1024)} KB`);
  }
}
