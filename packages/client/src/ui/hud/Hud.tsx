import { memo, useEffect, useMemo, type ReactNode } from "react";
import { awakenedAbout, awakenedSkills, matchConfig, slotOf, type CameraSignal, type GameMap, type MatchState, type RoomView } from "@its/shared";
import type { HudStore } from "../../game/hudStore.ts";
import type { NetClient, NetState } from "../../net/NetClient.ts";
import { MapView } from "../MapView.tsx";
import { ChatBox } from "./ChatBox.tsx";
import { clock, shallow, useGame } from "./hooks.ts";
import { MatchTimer } from "./MatchTimer.tsx";
import { MiniMap } from "./MiniMap.tsx";
import { MissionTracker } from "./MissionTracker.tsx";
import { BigMap, KeyHelp, PlayerList, RoleCard } from "./Panels.tsx";
import { Key, Meter, Pane, WithKeys } from "./parts.tsx";
import { PlayerStatus } from "./PlayerStatus.tsx";
import { QuickMenu } from "./QuickMenu.tsx";
import { SkillBar } from "./SkillBar.tsx";
import "./hud.css";

const WORK = { revive: ["Đang cứu", "Tiến độ cứu"], repair: ["Đang sửa", "Tiến độ sửa"], inspect: ["Đang kiểm tra", "Tiến độ kiểm tra"] } as const;

interface Props { hud: HudStore; map: GameMap; net: NetClient; state: NetState; match: MatchState | null; room: RoomView | null; slot: number; showStats: boolean; offline: boolean; onSettings(): void }

/** The picture of a security camera. */
function CameraView({ hud, map }: { hud: HudStore; map: GameMap }) {
  const c = useGame(hud, ({ me }) => ({ camera: me?.cctv?.camera ?? 0, signal: (me?.cctv?.signal ?? "ok") as CameraSignal, clock: Math.floor(me?.cctv?.clock ?? 0) }), shallow);
  return (
    <div className={`cctv ${c.signal}`}>
      {c.signal !== "ok" && <p role="status"><strong>{c.signal === "dark" ? "Khu này mất điện" : "Mất tín hiệu"}</strong></p>}
      <div className="cctv-name"><b>CAM {c.camera + 1}/{map.cameras.length}</b> {map.cameras[c.camera]!.name}</div>
      <div className="cctv-live">{c.signal === "ok" ? <><i />TRỰC TIẾP <time>{clock(c.clock)}</time></> : "KHÔNG CÓ HÌNH"}</div>
      <div className="cctv-keys"><Key>A</Key><Key>D</Key> đổi camera <Key>E</Key> thoát</div>
    </div>
  );
}

/** The moment the spies change. The crew learns that it happened, not who they are: that they must see for themselves. */
function Reveal({ hud, match }: { hud: HudStore; match: MatchState }) {
  const reveal = useGame(hud, (s) => s.reveal), skill = match.awakened && awakenedSkills[match.awakened.profession];
  if (!reveal) return null;
  const spy = match.role === "spy";
  return (
    <div key={reveal.id} className={spy ? "reveal own" : "reveal"} role="alert">
      <strong>AWAKENING</strong>
      {reveal.own ? <><span>{awakenedAbout}</span>{skill && <span>Kỹ năng mới, phím X: <b>{skill.name}</b></span>}</>
        : <span>{spy ? "Đồng đội của bạn đã thức tỉnh." : "Gián điệp đã thức tỉnh. Ai mang ánh sáng lạ là kẻ địch."}</span>}
    </div>
  );
}

function BossBar({ hud, match }: { hud: HudStore; match: MatchState }) {
  const b = useGame(hud, (s) => ({ hp: s.bossHp, stage: s.bossStage, shield: s.bossShield }), shallow);
  if (!match.boss.released || b.hp === null) return null;
  return (
    <div className="boss">
      <p><b>{matchConfig.boss.name}</b><span>Giai đoạn {b.stage}{match.boss.armor > 0 && ` · giáp ${Math.round(match.boss.armor * 100)}%`}{b.shield > 0 && ` · lá chắn ${b.shield}`}{match.role === "spy" && match.phase === "awakening" && " · đồng minh"}</span></p>
      <Meter label="Máu Boss" value={b.hp / match.boss.maxHp} tone="enemy" lag />
    </div>
  );
}

function Alerts({ hud }: { hud: HudStore }) {
  const { banner, hurt, weakened } = useGame(hud, (s) => ({ banner: s.banner, hurt: s.hurt, weakened: s.me?.weakened ?? false }), shallow);
  return (
    <>
      {weakened && <div className="veil" />}
      {hurt > 0 && <div key={hurt} className="hurt" />}
      {banner && <div key={banner.id} className="banner" role="alert">{banner.text}</div>}
    </>
  );
}

/** What stands in the middle: the crosshair, what E does here, and what the player waits for. */
function Centre({ hud, names }: { hud: HudStore; names: ReadonlyMap<number, string> }) {
  const s = useGame(hud, ({ mode, me, prompt, watching, pointerLocked }) => ({ playing: mode === "playing", status: me?.status ?? null, cctv: me?.cctv != null, revive: me?.revive ?? 0, working: me?.working ?? null, left: me?.downedLeft ?? 0, prompt, watching, pointerLocked }), shallow);
  const watched = s.watching === null ? undefined : names.get(slotOf(s.watching));
  const work = WORK[s.working ?? "revive"];
  return (
    <>
      {s.playing && s.status !== "ghost" && !s.cctv && <div className="crosshair" />}
      {s.status === "downed" && <Pane className="center"><strong>Bạn đã gục</strong><span>{s.revive > 0 ? "Đang được cứu" : <WithKeys text={`Còn ${s.left} giây để được cứu. Nhấn E để kêu cứu: chỉ người ở gần nghe thấy.`} />}</span>{s.revive > 0 && <Meter label="Tiến độ cứu" value={s.revive} />}</Pane>}
      {s.status === "ghost" && <Pane className="center"><strong>Bạn là Ghost</strong><span>{watched ? `Đang theo dõi ${watched}. Nhấn A hoặc D để đổi người.` : "Không còn ai để theo dõi."}</span></Pane>}
      {s.playing && s.status === "alive" && !s.cctv && (s.revive > 0
        ? <Pane className="center low"><span>{work[0]}</span><Meter label={work[1]} value={s.revive} /></Pane>
        : s.prompt && <Pane className="center low"><span><WithKeys text={s.prompt} /></span></Pane>)}
      {s.playing && !s.pointerLocked && <div className="hint">Giữ chuột trái và kéo để xoay camera, nhấn F để tấn công. Nhấn Esc để mở menu.</div>}
    </>
  );
}

export function Stats({ hud, rtt }: { hud: HudStore; rtt: number | null }) {
  const s = useGame(hud, (g) => g.stats);
  return <div className="stats">{s.fps} FPS · p95 {s.p95.toFixed(1)} ms · CPU {s.cpu.toFixed(1)} ms · {s.drawCalls} lệnh vẽ{rtt !== null && ` · mạng ${rtt} ms`}</div>;
}

const Only = memo(function Only({ show, children }: { show: boolean; children: ReactNode }) { return show ? children : null; });

/**
 * The colours follow the phase. Only an awakened spy gets the violet ones, on their own screen; before that nothing in
 * here depends on the side of the player except the role card at the start.
 */
const themeOf = (match: MatchState | null): "calm" | "danger" | "awakened" => (match?.phase !== "awakening" ? "calm" : match.awakened ? "awakened" : "danger");

export function Hud({ hud, map, net, state, match, room, slot, showStats, offline, onSettings }: Props) {
  const g = useGame(hud, (s) => ({ cinema: s.cinema, cctv: s.me?.cctv != null, ghost: s.me?.status === "ghost", panel: s.infoOpen ? null : s.panel, scan: s.scan?.quality ?? null, info: s.infoOpen, role: s.roleCard === "shown", chat: s.chatOpen, menu: s.mode === "menu" }), shallow);
  const names = useMemo(() => new Map(room?.players.map((p) => [p.slot, p.name])), [room]);
  const theme = themeOf(match), c = match?.containment, opening = c?.door === "opening";
  useEffect(() => { if (opening || theme === "danger") hud.sound("alert"); }, [hud, opening, theme]);
  return (
    <div className={`hud${g.cinema ? " cinema" : ""}${g.cctv ? " watching" : ""}`} data-theme={theme}>
      <Alerts hud={hud} />
      {theme !== "calm" && <div key={theme} className="edge" />}
      {g.cctv && <CameraView hud={hud} map={map} />}
      {match && <Reveal hud={hud} match={match} />}
      <div className="top">
        {match && c && <MatchTimer phase={match.phase} elapsedMs={match.elapsedMs} door={c.door} leftMs={c.leftMs} at={state.matchAt} still={match.meeting !== null} />}
        {match && <BossBar hud={hud} match={match} />}
      </div>
      {offline && <div className="offline" role="alert">Mất kết nối. Đang kết nối lại…</div>}
      {showStats && <Stats hud={hud} rtt={match ? state.rtt : null} />}
      {match && !g.ghost && !g.cctv && <MissionTracker hud={hud} map={map} match={match} matchAt={state.matchAt} names={names} />}
      <div className="right">
        {!g.cctv && <MiniMap hud={hud} map={map} match={match} />}
        {g.scan !== null && match && !g.ghost && !g.info && <Pane className="scanmap"><MapView hud={hud} map={map} match={match} /><p>Vị trí Boss · chất lượng dữ liệu {g.scan}%</p></Pane>}
        {!g.cctv && <QuickMenu hud={hud} inMatch={match !== null} onSettings={onSettings} />}
      </div>
      <div className="left">
        {match && !match.meeting && <ChatBox hud={hud} net={net} chat={state.chat} names={names} ghost={g.ghost} />}
        {!g.ghost && <PlayerStatus hud={hud} />}
      </div>
      {!g.ghost && !g.cctv && <SkillBar hud={hud} match={match} matchAt={state.matchAt} profession={room?.myProfession ?? null} />}
      <Centre hud={hud} names={names} />
      <Only show={g.role && !g.menu && match !== null}>{match && <RoleCard match={match} profession={room?.myProfession ?? null} names={names} />}</Only>
      <Only show={!g.menu && !match?.meeting}>
        {g.panel === "map" && <BigMap hud={hud} map={map} match={match} />}
        {g.panel === "players" && room && <PlayerList room={room} slot={slot} />}
        {g.panel === "help" && <KeyHelp />}
      </Only>
    </div>
  );
}
