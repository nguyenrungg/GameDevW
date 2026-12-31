import { memo } from "react";
import type { MatchState } from "@its/shared";
import { clock, useElapsed, useSeconds } from "./hooks.ts";
import { Sign } from "./icons.tsx";

/**
 * The match has no time limit, so this shows the time played. When something really runs out, the door of the cell,
 * that countdown takes its place.
 */
export const MatchTimer = memo(function MatchTimer({ phase, elapsedMs, door, leftMs, at, still }: { phase: MatchState["phase"]; elapsedMs: number; door: MatchState["containment"]["door"]; leftMs: number; at: number; still: boolean }) {
  const played = useElapsed(at - elapsedMs), left = useSeconds(door === "opening" ? at + leftMs : 0);
  const opening = door === "opening";
  return (
    <div className={`timer${opening ? " urgent" : ""}${opening && left <= 10 ? " last" : ""}`} role="timer">
      <div className="hexframe">
        <span className="timer-icon"><Sign name={opening ? "alert" : phase === "awakening" ? "skull" : "clock"} /></span>
        <span className="timer-text">
          <small>{opening ? "Cửa phòng giam mở sau" : "Đã chơi"}</small>
          <b>{clock(opening ? left : still ? Math.floor(elapsedMs / 1000) : played)}</b>
        </span>
      </div>
      <p>{phase === "awakening" ? "Giai đoạn 2 · Boss đã thoát" : "Giai đoạn 1 · Thâm nhập"}</p>
    </div>
  );
});
