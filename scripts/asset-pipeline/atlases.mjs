// Draws the two atlases that need text: decals (with alpha) and screens (emissive). Usage: node scripts/asset-pipeline/atlases.mjs
import sharp from "sharp";

const OUT = "assets/textures";
const font = "font-family='Bahnschrift, Segoe UI, sans-serif'";
const t = (x, y, size, text, fill, extra = "") => `<text x='${x}' y='${y}' font-size='${size}' fill='${fill}' ${font} ${extra}>${text}</text>`;
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Rough, partly rubbed-off print: small holes in the shape of paint loss. */
const wear = `<filter id='wear' filterUnits='userSpaceOnUse' x='0' y='0' width='1024' height='1024'><feTurbulence type='fractalNoise' baseFrequency='0.045' numOctaves='4' seed='4'/>
<feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -9 6.3'/><feComposite in='SourceGraphic' operator='in'/></filter>`;

const sign = (x, y, w, h, bg, fg, body) => `<g transform='translate(${x} ${y})'><rect width='${w}' height='${h}' rx='10' fill='${fg}'/><rect x='6' y='6' width='${w - 12}' height='${h - 12}' rx='6' fill='${bg}'/>${body}</g>`;
const triangle = (x, y, s, fill, ink, glyph) => `<g transform='translate(${x} ${y}) scale(${s})'><path d='M50 4 L98 90 H2 Z' fill='${fill}' stroke='${ink}' stroke-width='7' stroke-linejoin='round'/>${glyph}</g>`;
const bolt = (ink) => `<path d='M55 28 L38 60 H49 L44 82 L64 50 H52 Z' fill='${ink}'/>`;
const claw = (ink) => `<path d='M36 80 C30 60 36 46 44 34 C42 50 42 64 44 80 Z M48 80 C44 58 48 40 54 28 C54 46 54 62 55 80 Z M59 80 C58 62 60 50 66 40 C66 56 68 68 66 80 Z' fill='${ink}'/>`;

// 1024 x 1024. Row 0-128 is a hazard band that repeats sideways: 8 stripes of 128 px.
const stripes = Array.from({ length: 9 }, (_, i) => `<path d='M${i * 128} 128 L${i * 128 + 64} 128 L${i * 128 + 128} 0 L${i * 128 + 64} 0 Z' fill='#16181a'/>`).join("");
const decals = `<svg xmlns='http://www.w3.org/2000/svg' width='1024' height='1024'><defs>${wear}</defs>
<rect width='1024' height='128' fill='#d99a1c'/>${stripes}<path d='M-64 128 L0 0 H-64 Z' fill='#16181a'/>
${sign(8, 140, 330, 240, "#e0a322", "#17191b", triangle(20, 26, 1.1, "#e0a322", "#17191b", bolt("#17191b")) + t(134, 84, 34, "NGUY HIỂM", "#17191b", "font-weight='700'") + t(140, 124, 27, "ĐIỆN CAO ÁP", "#17191b") + `<rect x='20' y='150' width='290' height='4' fill='#17191b'/>` + t(20, 186, 22, "Chỉ kỹ thuật viên", "#17191b") + t(20, 214, 22, "được mở tủ", "#17191b"))}
${sign(348, 140, 330, 240, "#c9ced1", "#a3281c", `<rect x='6' y='6' width='318' height='70' fill='#a3281c'/>` + t(165, 55, 42, "CÁCH LY 07", "#eef1f2", "text-anchor='middle' font-weight='700'") + triangle(20, 92, 1.2, "#e0a322", "#17191b", claw("#17191b")) + t(156, 122, 23, "Mẫu vật sống", "#1d2124") + t(156, 154, 23, "Không gõ kính", "#1d2124") + t(156, 186, 23, "Không tắt nguồn", "#1d2124"))}
${sign(688, 140, 328, 114, "#1d5a43", "#dfe7e3", t(24, 74, 50, "LỐI RA", "#dfe7e3", "font-weight='700'") + `<path d='M220 56 H282 M260 32 L286 56 L260 80' stroke='#dfe7e3' stroke-width='11' fill='none'/>`)}
${sign(688, 264, 328, 116, "#23282d", "#c9ced1", t(24, 50, 34, "PHÒNG KỸ THUẬT", "#dfe5e8", "font-weight='600'") + t(24, 88, 25, "Khu nghiên cứu B2", "#8fa0aa"))}
<g filter='url(#wear)'>${t(10, 640, 300, "07", "#c9ced1", "font-weight='700' letter-spacing='-6'")}
<path d='M400 420 H480 L560 520 L480 620 H400 L480 520 Z M520 420 H600 L680 520 L600 620 H520 L600 520 Z' fill='#d99a1c'/>
${t(8, 730, 66, "KHU CÁCH LY", "#d99a1c", "font-weight='700' letter-spacing='4'")}
${t(500, 730, 66, "GIỮ LỐI ĐI", "#c9ced1", "font-weight='700' letter-spacing='3'")}</g>
<g transform='translate(700 392)'><rect width='150' height='200' rx='4' fill='#cfcabb'/>${Array.from({ length: 11 }, (_, i) => `<rect x='14' y='${26 + i * 14}' width='${60 + rnd() * 60}' height='4' fill='#5a5a55'/>`).join("")}<circle cx='112' cy='40' r='17' fill='none' stroke='#9c2b20' stroke-width='4'/></g>
<g transform='translate(860 392)'><rect width='150' height='200' rx='4' fill='#d6d2c5'/><path d='M75 22 C40 30 34 80 50 110 C60 140 40 160 60 182 M75 22 C112 34 116 80 98 112 C90 140 112 160 92 182' stroke='#34383b' stroke-width='4' fill='none'/><path d='M50 90 L20 130 M98 90 L132 128' stroke='#34383b' stroke-width='4'/>${t(14, 196, 15, "Mẫu 07, tuần 31", "#9c2b20")}</g>
<g transform='translate(0 760)'>${[["#a3281c", "NGẮT KHẨN"], ["#23282d", "A-01"], ["#23282d", "A-02"], ["#23282d", "KHÍ NÉN"], ["#1d4f73", "NƯỚC LÀM MÁT"], ["#8a5a12", "CHẤT LỎNG 07"]].map(([c, s], i) => `<g transform='translate(${(i % 3) * 341 + 8} ${Math.floor(i / 3) * 78})'><rect width='320' height='66' rx='6' fill='${c}'/>${t(160, 47, 38, s, "#e8ecee", "text-anchor='middle' font-weight='600'")}</g>`).join("")}</g>
<g filter='url(#wear)'><rect x='0' y='930' width='1024' height='34' fill='#d99a1c'/></g>
<g><path d='M0 984 h1024 v24 h-1024 Z' fill='#0b0c0d' opacity='.55'/></g>
</svg>`;

// 1024 x 1024, for the corridor and the lobby: room names, directions, posters, marks.
const name = (i, title, sub) => sign(8 + 340 * (i % 3), 6 + 122 * Math.floor(i / 3), 328, 116, "#23282d", "#c9ced1", t(24, 50, 34, title, "#dfe5e8", "font-weight='600'") + t(24, 88, 25, sub, "#8fa0aa"));
const arrow = (x, left) => `<path d='M${x} 59 h${left ? -44 : 44} m${left ? 20 : -20} -22 l${left ? -22 : 22} 22 l${left ? 22 : -22} 22' stroke='#e0a322' stroke-width='10' fill='none'/>`;
const way = (i, left, a, b) => `<g transform='translate(${8 + 508 * (i % 2)} ${252 + 124 * Math.floor(i / 2)})'><rect width='500' height='118' rx='8' fill='#14181b'/><rect x='5' y='5' width='490' height='108' rx='5' fill='#1d2327'/>${arrow(left ? 72 : 428, left)}${left ? t(96, 52, 37, a, "#dfe5e8", "font-weight='600'") + t(96, 94, 30, b, "#9fb0ba") : t(404, 52, 37, a, "#dfe5e8", "font-weight='600' text-anchor='end'") + t(404, 94, 30, b, "#9fb0ba", "text-anchor='end'")}</g>`;
const poster = (i, bg, body) => `<g transform='translate(${8 + 248 * i} 502)'><rect width='240' height='330' fill='#b9b5a6'/><rect x='8' y='8' width='224' height='314' fill='${bg}'/>${body}<path d='M0 330 L0 296 L30 330 Z' fill='#0d0f10' opacity='.7'/></g>`;
const gouge = (x, bend) => `<path d='M${x} 846 C${x + 26} ${890 + bend} ${x + 22} 950 ${x + 54} 1014 C${x + 10} 960 ${x + 4} 900 ${x} 846 Z' fill='#090a0b'/><path d='M${x + 3} 850 C${x + 30} ${892 + bend} ${x + 28} 950 ${x + 56} 1012' stroke='#aeb4b6' stroke-width='2.5' fill='none' opacity='.75'/>`;
const signs = `<svg xmlns='http://www.w3.org/2000/svg' width='1024' height='1024'><defs>${wear}<filter id='soft' x='-30%' y='-30%' width='160%' height='160%'><feTurbulence type='fractalNoise' baseFrequency='.03' numOctaves='4' seed='9'/><feDisplacementMap in='SourceGraphic' scale='46'/><feGaussianBlur stdDeviation='5'/></filter></defs>
${name(0, "SẢNH", "Tiếp đón B2")}${name(1, "LÀM VIỆC", "Khu hành chính")}${name(2, "PHÒNG HỌP", "Giữ trật tự")}${name(3, "MÁY CHỦ", "Phòng lạnh")}${name(4, "NHÀ KHO", "Vật tư B2")}${name(5, "HÀNH LANG", "Trục chính B2")}
${way(0, true, "SẢNH", "Phòng làm việc")}${way(1, false, "PHÒNG KỸ THUẬT", "Máy chủ, nhà kho")}${way(2, true, "PHÒNG KỸ THUẬT", "Máy chủ, nhà kho")}${way(3, false, "SẢNH", "Phòng làm việc")}
${poster(0, "#1d4f73", t(120, 62, 36, "AN TOÀN", "#e8ecee", "text-anchor='middle' font-weight='700'") + t(120, 94, 24, "LÀ TRÊN HẾT", "#e8ecee", "text-anchor='middle'") + `<rect x='44' y='116' width='152' height='112' fill='#e8ecee'/>` + t(120, 206, 96, "0", "#a3281c", "text-anchor='middle' font-weight='700'") + t(120, 262, 22, "ngày không", "#e8ecee", "text-anchor='middle'") + t(120, 290, 22, "có sự cố", "#e8ecee", "text-anchor='middle'"))}
${poster(1, "#8a3a14", `<circle cx='120' cy='122' r='56' fill='#e0a322'/><rect x='92' y='112' width='56' height='44' rx='5' fill='#17191b'/><path d='M102 112 V98 a18 18 0 0 1 36 0 V112' stroke='#17191b' stroke-width='9' fill='none'/>` + t(120, 226, 27, "KHÓA MÁY", "#f0e6d6", "text-anchor='middle' font-weight='700'") + t(120, 258, 22, "trước khi", "#f0e6d6", "text-anchor='middle'") + t(120, 286, 22, "rời bàn", "#f0e6d6", "text-anchor='middle'"))}
${poster(2, "#d6d2c5", t(120, 48, 30, "THÔNG BÁO", "#a3281c", "text-anchor='middle' font-weight='700'") + `<path d='M20 62 H220' stroke='#a3281c' stroke-width='4'/>` + ["Nghe tiếng động", "trong ống dẫn?", "", "Không trả lời.", "Không gõ lại.", "Báo bảo vệ."].map((s, k) => t(24, 98 + k * 31, 24, s, "#23282d")).join("") + t(120, 306, 18, "Ban an ninh B2", "#5a5a55", "text-anchor='middle'"))}
${sign(752, 502, 264, 160, "#a3281c", "#e8ecee", t(132, 58, 40, "PHONG TỎA", "#eef1f2", "text-anchor='middle' font-weight='700'") + t(132, 96, 26, "Khu nghiên cứu B3", "#eef1f2", "text-anchor='middle'") + t(132, 132, 24, "Cấm mở cửa", "#f3c7c0", "text-anchor='middle'"))}
${sign(752, 670, 264, 160, "#e0a322", "#17191b", t(132, 62, 40, "THANG MÁY", "#17191b", "text-anchor='middle' font-weight='700'") + t(132, 104, 32, "NGỪNG CHẠY", "#17191b", "text-anchor='middle'") + t(132, 138, 21, "Chờ kỹ thuật viên", "#17191b", "text-anchor='middle'"))}
<g filter='url(#wear)'>${t(138, 1000, 200, "B2", "#c9ced1", "font-weight='700' text-anchor='middle'")}</g>
${gouge(300, 0)}${gouge(368, 14)}${gouge(436, -8)}${gouge(510, 18)}
<g filter='url(#soft)' opacity='.62'><ellipse cx='812' cy='930' rx='120' ry='36' fill='#0d0b09'/><ellipse cx='890' cy='918' rx='70' ry='24' fill='#0d0b09'/></g>
</svg>`;

// 1024 x 512, eight screens of 256 x 256. Cold, dim colours; one warning.
const wave = (x, y, w, h, c, f) => `<path d='M${Array.from({ length: 60 }, (_, i) => `${x + (i * w) / 59} ${(y + h / 2 + f(i) * h / 2).toFixed(1)}`).join(" L")}' stroke='${c}' stroke-width='3' fill='none'/>`;
const frame = (i, title, c, body) => `<g transform='translate(${(i % 4) * 256} ${Math.floor(i / 4) * 256})'><svg width='256' height='256'><rect width='256' height='256' fill='#04090c'/><rect width='256' height='34' fill='${c}' opacity='.28'/>${t(12, 25, 20, title, c, "font-weight='600'")}${body}${Array.from({ length: 64 }, (_, k) => `<rect y='${k * 4}' width='256' height='1.4' fill='#000' opacity='.35'/>`).join("")}</svg></g>`;
const C = "#67c9dc", G = "#7fd6a4", O = "#eb9440", R = "#e2503e";
const lines = (c, n) => Array.from({ length: n }, (_, i) => `<rect x='${14 + (rnd() < 0.4 ? 18 : 0)}' y='${48 + i * 16}' width='${40 + rnd() * 160}' height='6' fill='${c}' opacity='${0.35 + rnd() * 0.6}'/>`).join("");
const screens = `<svg xmlns='http://www.w3.org/2000/svg' width='1024' height='512'>
${frame(0, "MẪU 07: NHỊP TIM", G, wave(10, 60, 236, 90, G, (i) => (i % 20 === 8 ? -0.95 : i % 20 === 10 ? 0.7 : Math.sin(i) * 0.05)) + t(14, 226, 54, "31", G, "font-weight='700'") + t(84, 226, 20, "nhịp/phút", G))}
${frame(1, "NHẬT KÝ", C, lines(C, 12))}
${frame(2, "ĐIỆN ÁP", C, [0.8, 0.55, 0.9, 0.4, 0.66, 0.74, 0.3].map((v, i) => `<rect x='${18 + i * 33}' y='${236 - v * 180}' width='22' height='${v * 180}' fill='${v > 0.85 ? O : C}'/>`).join(""))}
${frame(3, "CẢNH BÁO", R, triangle(68, 56, 1.2, "none", R, `<rect x='46' y='36' width='8' height='28' fill='${R}'/><rect x='46' y='70' width='8' height='8' fill='${R}'/>`) + t(128, 212, 22, "ÁP SUẤT BỂ 07", R, "text-anchor='middle'") + t(128, 238, 18, "118%", R, "text-anchor='middle'"))}
${frame(4, "SƠ ĐỒ B2", C, `<g fill='none' stroke='${C}' stroke-width='3'><path d='M20 60 H110 V130 H20 Z M120 60 H236 V130 H120 Z M20 150 H236 M20 170 H90 V240 H20 Z M100 170 H160 V240 H100 Z'/></g><rect x='172' y='170' width='64' height='70' fill='${O}' opacity='.8'/>`)}
${frame(5, "HÀN MẠCH", O, wave(10, 60, 236, 70, O, (i) => Math.sin(i / 3)) + wave(10, 150, 236, 80, C, (i) => (Math.floor(i / 7) % 2 ? 0.7 : -0.7)))}
${frame(6, "CAMERA 3", "#9fb3ba", `<path d='M0 256 L90 150 H166 L256 256 Z' fill='#33444b'/><path d='M0 34 L90 100 V150 L0 256 Z' fill='#1d2a30'/><path d='M256 34 L166 100 V150 L256 256 Z' fill='#182328'/><rect x='90' y='100' width='76' height='50' fill='#0b1114'/><circle cx='232' cy='52' r='7' fill='${R}'/>`)}
${frame(7, "HỆ THỐNG", G, lines(G, 9) + t(14, 232, 28, "SẴN SÀNG", G, "font-weight='700'"))}
</svg>`;

await sharp(Buffer.from(decals)).png().toFile(`${OUT}/decals.png`);
await sharp(Buffer.from(signs)).png().toFile(`${OUT}/signs.png`);
await sharp(Buffer.from(screens)).png().toFile(`${OUT}/screens.png`);
console.log("ATLASES OK");
