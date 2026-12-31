import { useId } from "react";
import { Icon, type IconName } from "./icons.tsx";

interface Props { label: string; icon: IconName; tone?: "gold" | "steel"; onClick(): void; disabled?: boolean; type?: "button" | "submit" }

/** The big angular buttons. The frame is a drawing, so corners and lines keep their shape at every size. */
export function MainMenuButton({ label, icon, tone = "steel", onClick, disabled, type = "button" }: Props) {
  const id = useId().replace(/[^\w-]/g, ""), gold = tone === "gold";
  const [w, h] = gold ? [571, 125] : [536, 98];
  const shape = gold ? `M30 5H${w - 5}L${w - 22} ${h - 34} ${w - 52} ${h - 5}H5L14 ${26}Z` : `M34 3H${w - 3}L${w - 10} ${h - 30} ${w - 38} ${h - 3}H3L8 30Z`;
  const inner = gold ? `M36 14H${w - 17}L${w - 32} ${h - 38} ${w - 57} ${h - 14}H16L24 ${30}Z` : shape;
  return (
    <button type={type} className={`main-button ${tone}`} onClick={onClick} disabled={disabled}>
      <svg className="frame" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
        <defs>
          <linearGradient id={`${id}f`} x1="0" y1="0" x2={gold ? "0.15" : "0"} y2="1">
            {gold ? <><stop offset="0" stopColor="#ffd34e" /><stop offset=".5" stopColor="#fcb827" /><stop offset="1" stopColor="#ef9410" /></> : <><stop offset="0" stopColor="#1b3f7e" stopOpacity=".94" /><stop offset=".52" stopColor="#122c5e" stopOpacity=".94" /><stop offset="1" stopColor="#0b1c41" stopOpacity=".96" /></>}
          </linearGradient>
          <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="1">
            {gold ? <><stop offset="0" stopColor="#fff0b0" /><stop offset=".5" stopColor="#ffb21e" /><stop offset="1" stopColor="#ffe28a" /></> : <><stop offset="0" stopColor="#7fd2ff" /><stop offset=".4" stopColor="#2b6fd0" /><stop offset=".7" stopColor="#2b6fd0" /><stop offset="1" stopColor="#59bcff" /></>}
          </linearGradient>
          <clipPath id={`${id}c`}><path d={inner} /></clipPath>
        </defs>
        {gold && <path d={shape} fill="#6b3a04" fillOpacity=".55" />}
        <path d={inner} fill={`url(#${id}f)`} />
        <g clipPath={`url(#${id}c)`}>
          {gold
            ? <g fill="#a85a00" opacity=".26"><path d="M392 125V96h9V78h8v18h10V66h6V50h5v16h7v30h12V84h16v12h10V72h9v24h12v29ZM0 125 90 84l40 41Z" /><path d="M20 30h84l-10 8H20ZM300 20h120v3H300Z" /></g>
            : <><path d={`M0 0H${w}V${h * 0.44}L0 ${h * 0.56}Z`} fill="#6fb2ff" opacity=".08" /><path d="M392 98l34-34h60M410 98l24-24h74M30 0l22 22h70" fill="none" stroke="#4e9bee" strokeOpacity=".28" strokeWidth="1.5" /></>}
          <rect className="sweep" x="-120" y="-10" width="80" height={h + 20} fill="#fff" transform="skewX(-24)" />
        </g>
        <path d={shape} fill="none" stroke={`url(#${id}s)`} strokeWidth={gold ? 3 : 2} />
        {gold && <path d={`M40 22H190M${w - 70} ${h - 22}H${w - 190}`} stroke="#fff3c4" strokeOpacity=".8" strokeWidth="2" />}
        <path className="trace" d={shape} fill="none" pathLength="100" strokeWidth={gold ? 4 : 3} />
        <path d={gold ? `M2 58V${30}L20 2H70M${w - 2} 62V${h - 36}L${w - 48} ${h - 2}H${w - 110}` : `M2 46V28L30 2H66M${w - 2} 52V${h - 30}L${w - 36} ${h - 2}H${w - 74}`} fill="none" stroke={gold ? "#fff1b8" : "#8adcff"} strokeWidth="3" />
      </svg>
      <Icon name={icon} className="lead" />
      <span>{label}</span>
      <Icon name="chevron" className="tail" />
    </button>
  );
}
