import type { ReactNode } from "react";

/** A panel of smoked glass with two corners cut off. Everything on the HUD that has a frame uses it. */
export function Pane({ className = "", label, children }: { className?: string; label?: string; children: ReactNode }) {
  return <section className={`pane ${className}`} aria-label={label}>{children}</section>;
}

export const Key = ({ children }: { children: ReactNode }) => <kbd className="cap">{children}</kbd>;

/** `lag` leaves a pale trace that follows, so that a loss can be read. */
export function Meter({ label, value, tone = "", lag = false }: { label: string; value: number; tone?: string; lag?: boolean }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="meter" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)}>
      {lag && <i className="lag" style={{ transform: `scaleX(${v})` }} />}
      <i className={`fill ${tone}`} style={{ transform: `scaleX(${v})` }} />
    </div>
  );
}

/** Puts the names of keys in a sentence into caps: "Giữ E để cứu", "E: nhặt". */
export function WithKeys({ text }: { text: string }) {
  return <>{text.split(/(^E(?=:)|(?<=[Gg]iữ |[Nn]hấn )[A-Z]\b)/).map((part, i) => (i % 2 ? <Key key={i}>{part}</Key> : part.replace(/^: /, " ")))}</>;
}
