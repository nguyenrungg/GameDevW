// All characters from the front and at three quarters on one sheet, with the same light and scale. Usage: node scripts/menu/roster-sheet.mjs
// Before: the views of chibi.py (see sheet.mjs) and roster.py --pictures for every other character.
import sharp from "sharp";
import { LOOKS } from "../asset-pipeline/looks.mjs";

const W = 480, H = 549, parts = [];
for (const [i, id] of ["default", ...LOOKS].entries()) for (const [j, view] of ["front", "front34"].entries()) {
  const file = i ? `assets/export/roster/${id}_${view}.png` : `docs/images/chibi/${view}.jpg`, left = (i % 4) * W, top = Math.floor(i / 4) * 2 * H + j * H;
  parts.push({ input: await sharp(file).resize(W, H).toBuffer(), left, top });
  if (!j) parts.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="50"><text x="22" y="36" font-family="Segoe UI" font-weight="600" font-size="28" fill="#e6efff">${i + 1}</text></svg>`), left, top });
}
await sharp({ create: { width: W * 4, height: H * 4, channels: 3, background: "#0e1420" } }).composite(parts).jpeg({ quality: 90 }).toFile("docs/images/roster-sheet.jpg");
