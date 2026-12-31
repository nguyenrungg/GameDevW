import { useId } from "react";
import silhouette from "../../../../../assets/menu/logo/boss-silhouette.webp";
import { menuConfig } from "./config.ts";

/** Our own letters, 100 high, with cuts as if slashed by a claw. Width and outline. */
const GLYPHS: Record<string, [width: number, path: string]> = {
  I: [36, "M2 0H42L36 20 38 44 32 100 8 96 13 58 8 40Z"],
  T: [76, "M-4 2 90 0 80 25H56L58 46 48 100 24 95 32 25H2Z"],
  S: [66, "M20 0H76L64 24H34L31 37 66 41 61 86 46 100H-8L4 77H36L38 63 4 58 9 12Z"],
  U: [68, "M4 0H31L23 74 28 78H36L45 0H72L62 87 48 100H8L-5 88Z"],
  R: [68, "M4 0H60L73 12 68 46 56 57 70 100H41L30 61H27L20 100H-7L2 50Z M29 21 27 42H42L45 21Z"],
  V: [66, "M2 0H31L34 62 52 0H80L44 100H14Z"],
  A: [74, "M31 0H60L72 100H44L42 80H26L18 100H-12Z M39 25 31 60H41Z"],
  L: [54, "M4 0H31L22 75H62L50 100H-7L3 40Z"],
};

function Word({ text, x, y, scale }: { text: string; x: number; y: number; scale: number }) {
  let at = 0;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale}) skewX(-9)`}>
      {[...text].map((c, i) => {
        const [w, d] = GLYPHS[c]!, big = i === 0 && text.length > 2 ? 1.2 : 1;
        const el = <path key={i} d={d} transform={`translate(${at} ${(1 - big) * 100 + (i % 2 ? 2 : -2) * (text.length > 2 ? 1 : 0)}) scale(${big})`} />;
        at += (w + 5) * big;
        return el;
      })}
    </g>
  );
}

/** Title of the game. `size="small"` leaves out the figure behind it. */
export function GameLogo({ size = "large" }: { size?: "large" | "small" }) {
  const id = useId().replace(/[^\w-]/g, "");
  const [first, second] = menuConfig.title;
  const drawn = [...first, ...second].every((c) => c in GLYPHS);
  const letters = drawn
    ? <><Word text={first} x={34} y={92} scale={1.18} /><Word text={second} x={190} y={114} scale={0.86} /></>
    : <text x="318" y="190" textAnchor="middle" fontSize="92" fontWeight="800" fontStyle="italic" textLength="560" lengthAdjust="spacingAndGlyphs">{`${first} ${second}`}</text>;
  return (
    <div className={`logo ${size}`}>
      <h1 className="sr-only">{menuConfig.title.join(" ")}</h1>
      <svg viewBox="0 -16 640 266" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset=".42" stopColor="#eaf6ff" /><stop offset=".7" stopColor="#8fd4ff" /><stop offset="1" stopColor="#2f9bff" /></linearGradient>
          <linearGradient id={`${id}r`} x1="0" y1="0" x2="1" y2=".3"><stop offset="0" stopColor="#38a9ff" stopOpacity="0" /><stop offset=".5" stopColor="#5cc4ff" /><stop offset="1" stopColor="#2f7dff" stopOpacity=".1" /></linearGradient>
          <linearGradient id={`${id}m`} x1="0" y1="0" x2="0" y2="1"><stop offset=".62" stopColor="#fff" /><stop offset=".88" stopColor="#fff" stopOpacity="0" /></linearGradient>
          <mask id={`${id}k`} maskUnits="userSpaceOnUse" x="300" y="-60" width="340" height="250"><rect x="300" y="-60" width="340" height="250" fill={`url(#${id}m)`} /></mask>
          <mask id={`${id}c`} maskUnits="userSpaceOnUse" x="0" y="0" width="660" height="260"><g fill="#fff" fillRule="evenodd">{letters}</g></mask>
          <radialGradient id={`${id}g`}><stop offset="0" stopColor="#3aa0ff" stopOpacity=".85" /><stop offset=".55" stopColor="#1d62d8" stopOpacity=".35" /><stop offset="1" stopColor="#1d62d8" stopOpacity="0" /></radialGradient>
        </defs>
        {size === "large" && (
          <g className="logo-back">
            <ellipse cx="452" cy="76" rx="190" ry="104" fill={`url(#${id}g)`} />
            <path className="logo-ring" d="M268 128C300 44 380 6 456 8c74 2 124 48 132 112" fill="none" stroke={`url(#${id}r)`} strokeWidth="5" />
            <path d="M292 122C330 56 392 26 452 26c60 0 104 34 116 88" fill="none" stroke="#4db4ff" strokeOpacity=".35" strokeWidth="1.5" />
            <path d="M196 108h12V84h9V60h7v24h13V72h10v-20h5v20h9v36h14V92h12v16M556 112V88h10V62h6v26h12V74h8v38" fill="#0c2a55" stroke="#2d7fd0" strokeOpacity=".55" strokeWidth="1.2" />
            <image className="logo-boss" href={silhouette} x="322" y="-13" width="262" height="204" preserveAspectRatio="xMidYMin meet" mask={`url(#${id}k)`} />
          </g>
        )}
        <g className="logo-letters">
          <g fill="#050d1f" stroke="#050d1f" strokeWidth="24" strokeLinejoin="round">{letters}</g>
          <g fill="#0f3f8c" stroke="#0f3f8c" strokeWidth="9" strokeLinejoin="round" transform="translate(3 6)">{letters}</g>
          <g fill={`url(#${id}f)`} fillRule="evenodd">{letters}</g>
          <g mask={`url(#${id}c)`}>
            <path d="M0 172 640 138v7L0 181ZM60 214 640 176v4L60 222Z" fill="#0b4fae" opacity=".55" />
            <path d="M22 206 70 150l-26 62ZM214 206l34-44-14 50ZM330 206l22-34-6 38ZM452 208l30-52-12 54ZM556 206l40-42-18 46Z" fill="#1c6fe0" opacity=".5" />
            <rect className="logo-shine" x="-160" y="60" width="90" height="180" fill="#fff" opacity=".75" transform="skewX(-20)" />
          </g>
        </g>
      </svg>
      {size === "large" && <p className="tagline"><i />{menuConfig.tagline}<i /></p>}
    </div>
  );
}
