// Turns the Blender pictures of the Boss into menu pictures. Usage: npm run menu:art (after scripts/blender/menuart.py)
import sharp from "sharp";

await sharp("assets/export/menu_boss_logo.png").trim().resize({ height: 420 }).modulate({ brightness: 1.25 }).webp({ quality: 88 }).toFile("assets/menu/logo/boss-silhouette.webp");
const W = 1120, H = 348;
// Violet and red smoke from a few blurred shapes.
const blobs = Array.from({ length: 46 }, (_, i) => {
  const r = (n) => { const v = Math.sin((i + 1) * 91.7 + n * 47.3) * 43758.5; return v - Math.floor(v); };
  const x = r(1) * W, red = Math.min(1, x / W + r(2) * 0.4);
  return `<ellipse cx="${x}" cy="${r(3) * H}" rx="${40 + r(4) * 170}" ry="${14 + r(5) * 60}" transform="rotate(${-34 + r(6) * 22} ${x} ${H / 2})" fill="rgb(${70 + red * 120},${16 - red * 8},${150 - red * 120})" opacity="${0.12 + r(7) * 0.3}"/>`;
}).join("");
const back = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><filter id="b"><feGaussianBlur stdDeviation="16"/></filter>
<linearGradient id="g"><stop offset="0" stop-color="#2b0f57"/><stop offset=".45" stop-color="#35082f"/><stop offset="1" stop-color="#16060f"/></linearGradient>
<radialGradient id="h" cx=".22" cy=".45" r=".42"><stop offset="0" stop-color="#8a2be0" stop-opacity=".75"/><stop offset="1" stop-color="#8a2be0" stop-opacity="0"/></radialGradient>
<linearGradient id="d"><stop offset=".38" stop-color="#12040d" stop-opacity="0"/><stop offset=".62" stop-color="#12040d" stop-opacity=".62"/></linearGradient></defs>
<rect width="100%" height="100%" fill="url(#g)"/><g filter="url(#b)">${blobs}</g><rect width="100%" height="100%" fill="url(#h)"/></svg>`);
const boss = await sharp("assets/export/menu_boss_event.png").resize({ height: 620 }).extract({ left: 130, top: 44, width: 690, height: H }).modulate({ brightness: 1.5 }).toBuffer();
const shade = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><linearGradient id="d"><stop offset=".4" stop-color="#14040f" stop-opacity="0"/><stop offset=".66" stop-color="#14040f" stop-opacity=".7"/></linearGradient><linearGradient id="e" x2="0" y2="1"><stop offset=".55" stop-color="#0c0410" stop-opacity="0"/><stop offset="1" stop-color="#0c0410" stop-opacity=".85"/></linearGradient><rect width="100%" height="100%" fill="url(#d)"/><rect width="100%" height="100%" fill="url(#e)"/></svg>`);
await sharp(back).composite([{ input: boss, left: 0, top: 0 }, { input: shade }]).webp({ quality: 86 }).toFile("assets/menu/event/boss-warning.webp");
