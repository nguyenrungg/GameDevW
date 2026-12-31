// Cuts the man out of the reference picture of the menu. Usage: npm run menu:character
// Temporary asset: the reference shows him to the shins and a banner hides part of his legs. That part is filled in from the cloth
// above and below it, and the banner of the menu covers the same place. See docs/adr/0011-main-menu.md for what a final asset needs.
import sharp from "sharp";

const SOURCE = "assets/menu/source/menu-reference.webp", OUT = "assets/menu/character";
const X = 240, Y = 96, W = 400, H = 845, K = 2;
/** Outlines traced by hand on the reference, in its pixels. They run along the outside of the black ink line. */
const BODY = `387.5,274.5 393,263 398,255 403,251 404,246 399,239 396,231.5 392,232.5 387,231 382,225 378,216 375.5,207 375,201 376.5,197.5 377,196 372,186 370,180
369.5,174.5 368,173 368.5,166 367,160.5 369,155 374,148 374,142 376,137 382,132 388,128.5 390.5,121 392,121.5 393,123 400,118 408,113.5 415,110 422,107.5 430,107 438,107.5
444,110 449,114 453,120 454.5,122 460,121 466,122 472,127 478,134 484,142 489.5,149 490,153 489,156 490,162 491,166 489.5,170 489,176 488,181 488,183 490,184.5 492.5,191
493,200 491.5,209 487,218 483,221.5 479,222 478,221 478,228 476,234 471.5,241 471.5,250 474.5,251.5 480,256 484,262 488.5,269 494,276.5 505,281.5 520,287.5 535,294 550,301
560,306.5 567,312.5 571,320 576,330 582,344 588,361 594,381 600,403 604,420 608,436 609,445 612,450 617,457 618,462 617,471 616.5,484 620,487.5 623,494 622.5,501 620,509
620.5,515 619,523 616,528.5 611,532.5 610,545 607.5,558 603,572 599,587 600.5,595 601,603 599.5,609.5 597,613 592,617 590.5,617 588,626 585.5,638 584.5,643 583,652 582,663
583,672 584,690 584.5,702 585.5,718 587,740 588.5,765 590,785 592,805 593,825 594.5,845 596.5,865 599,880 599,886 597,897 595.5,908 596,917 598,930 599.5,942 496.5,942
491,888 463.5,745 461.5,735 459.5,719 457,735 455.5,745 434,889 427,942 316.5,942 318.5,925 320,913 319.5,900 321,889 331,735 332,715 333.5,690 335,670 335,655 335.5,651 332,642
328,630 324.5,621 321,616 318,607 313,596.5 305,583 297,570 289,556 282,540 280,534.5 274,531 269.5,526 267.5,520 267,511.5 262.5,504 260,498 262,491.5 265.5,486.5 263,480
260.5,470 261,464 264,455 267.5,440 272.5,420 279.5,400 284.5,380 290.5,360 296.5,340 301.5,325 307.5,315 314,308 320,304 330,299.5 342,294.5 353,289.5 369,282.5 383,276`;
const GAPS = [`343.5,461 345,468 347.5,480 349,490 350,505 349.5,512 345,524 343,532 345,541 352,547 358.5,552 358.5,567 355,575 351.5,586 349.5,586 345,577 341,565 338.5,550 336.5,535
334.5,523.5 338.5,519 340.5,511 339,502 341,495 340.5,490 337.5,486 340,480 344,474`,
  "550.5,486.5 554.5,493.5 552.5,499 553.5,505 555,510 555,517 552.5,512 550.5,508 550,498",
  "559.5,530 562.5,530 563,545 565,560 565,572 564,581 561,588 556,582 550.5,573 549,568 548,552 553,547.5 559,538"];

const { data, info } = await sharp(SOURCE).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const px = (x, y, c) => {
  const i = Math.max(0, Math.min(info.width - 2, Math.floor(x))), f = Math.min(1, Math.max(0, x - i));
  return data[(y * info.width + i) * 3 + c] * (1 - f) + data[(y * info.width + i + 1) * 3 + c] * f;
};
// The legs behind the banner: every point goes along the leg from the last visible row above to the first one below.
const T = 731, B = 892, legs = [[[331, 457.5], [321, 433.5]], [[461, 587], [491.3, 598]]];
for (let y = T + 1; y < B; y++) {
  const t = (y - T) / (B - T), k = t * t * (3 - 2 * t);
  for (const [[a0, a1], [b0, b1]] of legs) {
    const l = a0 + (b0 - a0) * t, r = a1 + (b1 - a1) * t;
    for (let x = Math.floor(l - 2); x <= Math.min(526, r + 2); x++) {
      const u = (x - l) / (r - l);
      for (let c = 0; c < 3; c++) data[(y * info.width + x) * 3 + c] = px(a0 + (a1 - a0) * u, T, c) * (1 - k) + px(b0 + (b1 - b0) * u, B, c) * k;
    }
  }
}
const S = 4; // the mask is drawn larger, so its edge is smooth
const path = (list) => `M${list.trim().split(/\s+/).join("L")}Z`;
const mask = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W * S}" height="${H * S}" viewBox="${X} ${Y} ${W} ${H}">
<path fill-rule="evenodd" d="${path(BODY)}${GAPS.map(path).join("")}" fill="#fff"/></svg>`)).extractChannel("red").blur(4).png().toBuffer();
// A little inside the line, so nothing of the old background stays.
const alpha = await sharp(mask).linear(3, -450).resize(W * K, H * K).toColourspace("b-w").raw().toBuffer();
const man = await sharp(data, { raw: info }).extract({ left: X, top: Y, width: W, height: H }).resize(W * K, H * K, { kernel: "lanczos3" }).sharpen({ sigma: 1.1, m1: 0.4, m2: 1.4 })
  .joinChannel(alpha, { raw: { width: W * K, height: H * K, channels: 1 } }).png().toBuffer();
await sharp(man).webp({ quality: 90, alphaQuality: 100 }).toFile(`${OUT}/engineer.webp`);
// Portrait for the profile: head and collar.
await sharp(man).extract({ left: (352 - X) * K, top: 0, width: 156 * K, height: 156 * K }).resize(256, 256).webp({ quality: 90 }).toFile(`${OUT}/engineer-portrait.webp`);
console.log("engineer.webp", W * K, "x", H * K);
