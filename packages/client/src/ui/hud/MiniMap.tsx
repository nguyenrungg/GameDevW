import { memo, useEffect, useRef } from "react";
import type { GameMap, MatchState } from "@its/shared";
import type { HudStore } from "../../game/hudStore.ts";
import { MapDots, MapLayers, frameOf } from "../MapView.tsx";
import { useGame } from "./hooks.ts";
import { Key, Pane } from "./parts.tsx";

/** Pixels per metre, before the HUD is scaled to the window. */
const SCALE = 6.4;

/**
 * The surroundings of the player, who is always in the middle. The map is one picture that is only pushed about, by
 * hand and not through React, so walking costs nothing but moving a layer.
 */
export const MiniMap = memo(function MiniMap({ hud, map, match }: { hud: HudStore; map: GameMap; match: MatchState | null }) {
  const zone = useGame(hud, (s) => s.zone), world = useRef<SVGSVGElement>(null), arrow = useRef<HTMLElement>(null);
  const { x, y, w, h } = frameOf(map);
  useEffect(() => {
    let px = NaN, pz = NaN, turn = NaN;
    const place = () => {
      const { at } = hud.get();
      if (at.x === px && at.z === pz && at.yaw === turn) return;
      px = at.x; pz = at.z; turn = at.yaw;
      if (world.current) world.current.style.transform = `translate(${(((px + x) / w) * 100).toFixed(3)}%, ${(((pz + y) / h) * 100).toFixed(3)}%)`;
      if (arrow.current) arrow.current.style.transform = `rotate(${((-turn * 180) / Math.PI).toFixed(1)}deg)`;
    };
    place();
    return hud.subscribe(place);
  }, [hud, x, y, w, h]);
  return (
    <Pane className="minimap" label="Bản đồ nhỏ">
      <div className="lens">
        <svg ref={world} className="world" viewBox={`${x} ${y} ${w} ${h}`} style={{ width: `calc(${w * SCALE} * var(--h))`, height: `calc(${h * SCALE} * var(--h))` }} aria-hidden="true">
          <MapLayers map={map} match={match} />
          <MapDots hud={hud} map={map} match={match} own={false} />
        </svg>
        <i ref={arrow} className="here"><svg viewBox="-10 -10 20 20" aria-hidden="true"><path d="M0-8 6 7 0 3.500-6 7Z" /></svg></i>
      </div>
      <span className="north">B</span>
      <Key>M</Key>
      <p className="zone">{zone}</p>
    </Pane>
  );
});
