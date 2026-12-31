// Six views of the character on one sheet, for the documents. Usage: node scripts/menu/sheet.mjs
// Before: blender -b -P scripts/blender/chibi.py -- --preview <full path of the project>/assets/export/view
import sharp from "sharp";

const VIEWS = [["front", "Trước"], ["front34", "Trước 3/4"], ["left", "Trái"], ["right", "Phải"], ["back34", "Sau 3/4"], ["back", "Sau"]], W = 560, H = 640;
const parts = [];
for (const [i, [id, label]] of VIEWS.entries()) {
  const file = `assets/export/view_${id}.png`, left = (i % 3) * W, top = Math.floor(i / 3) * H;
  await sharp(file).jpeg({ quality: 90 }).toFile(`docs/images/chibi/${id}.jpg`);
  parts.push({ input: await sharp(file).resize(W, H).toBuffer(), left, top });
  parts.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="40"><text x="20" y="26" font-family="Segoe UI" font-size="20" fill="#cfe2ff">${label}</text></svg>`), left, top: top + 8 });
}
await sharp({ create: { width: W * 3, height: H * 2, channels: 3, background: "#0e1420" } }).composite(parts).jpeg({ quality: 90 }).toFile("docs/images/chibi-sheet.jpg");
