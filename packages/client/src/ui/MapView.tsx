import { memo } from "react";
import { isWeapon, matchConfig, type GameMap, type MatchState } from "@its/shared";
import { shirtOf } from "../game/CharacterRenderer.ts";
import type { HudStore } from "../game/hudStore.ts";
import { shallow, useGame } from "./hud/hooks.ts";

/** The part of the plane that is drawn. Seen from above with the view direction of yaw 0 (+Z) up. The player's right is -X, so X is mirrored. */
export function frameOf(map: GameMap): { x: number; y: number; w: number; h: number } {
  const minX = Math.min(...map.zones.map((z) => z.minX)), maxX = Math.max(...map.zones.map((z) => z.maxX));
  const minZ = Math.min(...map.zones.map((z) => z.minZ)), maxZ = Math.max(...map.zones.map((z) => z.maxZ));
  return { x: -maxX - 1, y: -maxZ - 1, w: maxX - minX + 2, h: maxZ - minZ + 2 };
}

export function MapView({ hud, map, match }: { hud: HudStore; map: GameMap; match: MatchState | null }) {
  const { x, y, w, h } = frameOf(map);
  return (
    <svg className="map" viewBox={`${x} ${y} ${w} ${h}`} role="img" aria-label="Bản đồ">
      <MapLayers map={map} match={match} />
      <MapDots hud={hud} map={map} match={match} own />
    </svg>
  );
}

/** Everything that stays where it is: rooms, tasks, devices. */
export const MapLayers = memo(function MapLayers({ map, match }: { map: GameMap; match: MatchState | null }) {
  const open = match?.tasks.filter((t) => t.step < t.steps) ?? [], shut = match !== null && !match.boss.released;
  const at = (p: { x: number; z: number }) => `translate(${-p.x} ${-p.z})`;
  return (
    <>
      <Walls map={map} />
      {shut && map.zones.filter((z) => z.id === "containment").map((z) => <rect key={z.id} className="m-shut" x={-z.maxX} y={-z.maxZ} width={z.maxX - z.minX} height={z.maxZ - z.minZ} />)}
      {map.gates.map((b, i) => <rect key={`g${i}`} className={match?.boss.released ? "m-gate open" : "m-gate"} x={-b.max.x - 0.15} y={-b.max.z - 0.15} width={b.max.x - b.min.x + 0.3} height={b.max.z - b.min.z + 0.3} />)}
      {match && map.switches.map((s) => <circle key={`s${s.id}`} className={(s.zone === null ? match.power.main : !match.power.off.includes(s.zone)) ? "m-on" : "m-off"} cx={-s.pos.x} cy={-s.pos.z} r={s.zone === null ? 0.9 : 0.5} />)}
      {map.cameras.map((c) => <path key={`c${c.id}`} className="m-camera" d="M0,0 L-0.9,-1.8 L0.9,-1.8 Z" transform={`${at(c.pos)} rotate(${(-Math.atan2(c.target.x - c.pos.x, c.target.z - c.pos.z) * 180) / Math.PI})`} />)}
      {map.monitors.map((m) => <rect key={`m${m.id}`} className="m-camera" x={-m.pos.x - 1} y={-m.pos.z - 0.65} width={2} height={1.3} rx={0.2} />)}
      {match && <circle className="m-meet" cx={-map.meetingPoint.x} cy={-map.meetingPoint.z} r={0.7} />}
      {(["personal", "side", "main", "urgent"] as const).flatMap((kind) => open.filter((t) => t.kind === kind).flatMap((t) => (t.pair.length ? t.pair.map((p) => p.station) : [t.station]).map((s) => (
        <g key={`${t.id}-${s}`} className={`m-task ${kind}`} transform={at(map.stations[s]!.pos)}><path d="M0,-1.5 L1.5,0 L0,1.5 L-1.5,0 Z" /><path className="core" d="M0,-0.6 L0.6,0 L0,0.6 L-0.6,0 Z" /></g>
      ))))}
      {shut && [...map.containment.power, ...map.containment.security].map((d) => <path key={`d${d}`} className="m-device" d="M-1.7,-1 V-1.7 H-1 M1,-1.7 H1.7 V-1 M1.7,1 V1.7 H1 M-1,1.7 H-1.7 V1" transform={at(map.stations[d]!.pos)} />)}
      {match?.awakened?.profession === "network" && map.network.map((n) => <circle key={`n${n}`} className="m-node" cx={-map.stations[n]!.pos.x} cy={-map.stations[n]!.pos.z} r={1.5} />)}
      {match?.offline.map((o) => <path key={`o${o}`} className="m-offline" d="M-1.1,0 L1.1,0" transform={at(map.stations[o]!.pos)} />)}
      {match?.locked.map((l) => <circle key={`l${l}`} className="m-locked" cx={-map.stations[l]!.pos.x} cy={-map.stations[l]!.pos.z} r={1.9} />)}
      {match?.broken.map((b) => <path key={`b${b}`} className="m-broken" d="M-1,-1 L1,1 M1,-1 L-1,1" transform={at(map.stations[b]!.pos)} />)}
    </>
  );
});

/**
 * Everything that moves. Other players are here only where the rules let the receiver know: for ghosts, and for
 * awakened spies whom a skill has found. The boss is here only while the server says it can be seen or was found.
 */
export function MapDots({ hud, map, match, own }: { hud: HudStore; map: GameMap; match: MatchState | null; own: boolean }) {
  const supply = match?.duty.id === "supply";
  const s = useGame(hud, (g) => ({ others: g.others, tracks: g.tracks, bossAt: g.bossAt, scan: g.scan, at: own || supply ? g.at : null, zone: g.zone }), shallow);
  const here = map.zones.find((z) => z.name === s.zone);
  return (
    <>
      {here && <rect className="m-here" x={-here.maxX} y={-here.maxZ} width={here.maxX - here.minX} height={here.maxZ - here.minZ} />}
      {supply && s.at && match.loot.filter((l) => Math.hypot(l.pos.x - s.at!.x, l.pos.z - s.at!.z) <= matchConfig.duties.supply.range).map((l) => <circle key={`l+${l.id}`} className={isWeapon(l.loot) ? "item weapon" : "item"} cx={-l.pos.x} cy={-l.pos.z} r={0.9} />)}
      {s.others.map((o) => <circle key={o.slot} className={match?.spies.some((x) => x.slot === o.slot) ? "m-other spy" : "m-other"} cx={-o.x} cy={-o.z} r={1} fill={shirtOf(o.slot)} />)}
      {s.tracks.map(([slot, x, z]) => <g key={`t${slot}`} transform={`translate(${-x / 100} ${-z / 100})`}><circle className="m-track" r={1.7} /><circle r={0.9} fill={shirtOf(slot)} /></g>)}
      {s.bossAt && <circle className="m-boss" cx={-s.bossAt.x} cy={-s.bossAt.z} r={1.4} />}
      {s.scan && <g transform={`translate(${-s.scan.x} ${-s.scan.z})`}><circle className="m-scan" r={2.4} /><circle className="m-boss" r={1.1} /></g>}
      {own && s.at && <path className="m-own" d="M0,-1.9 L1.300,1.500 L0,0.700 L-1.300,1.500 Z" transform={`translate(${-s.at.x} ${-s.at.z}) rotate(${(-s.at.yaw * 180) / Math.PI})`} />}
    </>
  );
}

const Walls = memo(function Walls({ map }: { map: GameMap }) {
  return (
    <>
      {map.zones.map((z) => <rect key={`f${z.id}`} x={-z.maxX} y={-z.maxZ} width={z.maxX - z.minX} height={z.maxZ - z.minZ} className="m-floor" />)}
      {map.boxes.filter((b) => b.surface !== "floor" && b.surface !== "screen").map((b, i) => (
        <rect key={i} x={-b.max.x} y={-b.max.z} width={b.max.x - b.min.x} height={b.max.z - b.min.z} className={b.surface === "wall" || b.surface === "outerWall" ? "m-wall" : "m-thing"} />
      ))}
      {map.zones.map((z) => <text key={z.id} x={-(z.minX + z.maxX) / 2} y={-(z.minZ + z.maxZ) / 2} textAnchor="middle" fontSize={1.6} className="m-name">{z.name}</text>)}
    </>
  );
});
