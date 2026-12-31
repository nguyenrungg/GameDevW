import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { officeMap, type MatchResult } from "@its/shared";
import { GameClient } from "../game/GameClient.ts";
import { HudStore } from "../game/hudStore.ts";
import { NetClient } from "../net/NetClient.ts";
import { loadSettings, saveSettings, type Settings } from "../settings.ts";
import { Hud } from "./hud/Hud.tsx";
import { shallow, useGame } from "./hud/hooks.ts";
import { InfoPanel } from "./InfoPanel.tsx";
import { LobbyHud } from "./lobby/LobbyHud.tsx";
import { MatchLoading } from "./lobby/MatchLoading.tsx";
import { MeetingPanel } from "./MeetingPanel.tsx";
import { Results } from "./Results.tsx";
import { AwakenPanel, SkillPanel } from "./SkillPanel.tsx";
import { SpyPanel } from "./SpyPanel.tsx";
import { TaskPanel } from "./TaskPanel.tsx";
import { CharacterScreen } from "./menu/CharacterScreen.tsx";
import { CinematicBackground } from "./menu/CinematicBackground.tsx";
import { remember } from "./menu/history.ts";
import { LoadingScreen } from "./menu/LoadingScreen.tsx";
import { MainMenu } from "./menu/MainMenu.tsx";
import { chooseCharacter, chosenCharacter } from "./menu/characters.ts";
import { PlayerShowcase } from "./menu/PlayerShowcase.tsx";
import { SettingsModal, goFullscreen } from "./menu/SettingsModal.tsx";

const hud = new HudStore();
const net = new NetClient();

/** `?bots=14` fills the practice map for load testing. */
function botCount(): number {
  const n = Number(new URLSearchParams(location.search).get("bots") ?? 0);
  return Number.isInteger(n) ? Math.min(14, Math.max(0, n)) : 0;
}

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [client, setClient] = useState<GameClient | null>(null);
  const [settings, setSettings] = useState(loadSettings);
  const current = useRef(settings);
  const [failed, setFailed] = useState(false);
  const [practice, setPractice] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [wardrobe, setWardrobe] = useState(false);
  const [look, setLook] = useState(chosenCharacter);
  const game = useGame(hud, (s) => ({ mode: s.mode, spyOpen: s.spyOpen, skillOpen: s.skillOpen, awakenOpen: s.awakenOpen, chatOpen: s.chatOpen, infoOpen: s.infoOpen || s.panel === "info", status: s.me?.status, loading: s.loading, mapReady: s.mapReady, menuReady: s.menuReady, showroom: s.showroom }), shallow);
  const state = useSyncExternalStore(net.subscribe, net.get);

  const { room, playerId } = state;
  const me = room?.players.find((p) => p.id === playerId);
  const inMatch = room?.phase === "playing" && me?.inMatch === true;
  /** Everyone is on the way from the hall into the match. */
  const entering = room?.phase === "loading" && me?.inMatch === true;
  const matchOn = inMatch || entering;
  const over = room?.phase === "results" && me?.inMatch === true;
  /** The room waits, or this player waits for the next match. */
  const inHall = room !== null && me !== undefined && !matchOn && !over;
  const slot = me?.slot ?? 0;
  // Everything but a running game shows the menu chamber. A pause keeps the game behind it.
  const atMenu = !matchOn && !inHall && !practice;

  useEffect(() => {
    let created: GameClient;
    try {
      created = new GameClient(canvas.current!, officeMap, hud, net, current.current, botCount());
    } catch (e) {
      console.error(e);
      setFailed(true);
      return;
    }
    setClient(created);
    net.connect();
    if (import.meta.env.VITE_E2E === "1") window.__game = { snapshot: () => created.debugSnapshot(), stage: (s) => created.debugStage(s), sound: (c, at) => created.debugSound(c, at) };
    return () => {
      net.disconnect();
      created.dispose();
      setClient(null);
    };
  }, []);

  useEffect(() => {
    if (!client || !matchOn) return;
    setPractice(false);
    client.openMenu(); // after a reload in the middle of a match, mouse capture needs a click from this player
    client.enterMatch(slot, entering);
    return () => client.leaveMatch();
  }, [client, matchOn, slot]); // `entering` belongs to the moment of coming in
  useEffect(() => {
    if (!client || !inHall) return;
    setPractice(false);
    client.enterHall(slot);
    return () => client.leaveHall();
  }, [client, inHall, slot]);
  // Told again after the connection was lost, because the server then starts over with this player.
  const loadedHere = me?.loaded === true;
  useEffect(() => { if (entering && game.mapReady && !loadedHere && state.status === "online") void net.request("room:loaded", {}); }, [entering, game.mapReady, loadedHere, state.status]);

  useEffect(() => { client?.setLook(look); }, [client, look]);
  useEffect(() => { client?.showMenu(atMenu); }, [client, atMenu]);
  useEffect(() => {
    if (!client || !atMenu) return;
    const lean = (e: PointerEvent) => client.lean((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    addEventListener("pointermove", lean, { passive: true });
    return () => removeEventListener("pointermove", lean);
  }, [client, atMenu]);

  useEffect(() => { client?.setRoom(room); }, [client, room]);

  const result = over ? room.result : null;
  const spy = result?.players.find((p) => p.slot === slot)?.spy;
  useEffect(() => { if (client && result) client.matchOver(result.winner === "crew" ? !spy : spy === true); }, [client, result?.winner, result === null, spy]);

  const finished = result ? JSON.stringify(result) : null;
  useEffect(() => { if (finished) remember(JSON.parse(finished) as MatchResult, slot); }, [finished, slot]);

  // The server opens and closes the task window; the game only hands over the mouse.
  const meetingOpen = inMatch && state.match?.meeting != null;
  const taskOpen = inMatch && !meetingOpen && state.task !== null;
  const spyOpen = inMatch && !meetingOpen && !taskOpen && game.spyOpen && state.match?.sabotage != null;
  const skillOpen = inMatch && !meetingOpen && !taskOpen && !spyOpen && game.skillOpen && state.match?.role === "spy" && game.status === "alive";
  const awakenOpen = inMatch && !meetingOpen && !taskOpen && !spyOpen && !skillOpen && game.awakenOpen && state.match?.awakened != null && game.status === "alive";
  const chatOpen = inMatch && !meetingOpen && !taskOpen && !spyOpen && !skillOpen && !awakenOpen && game.chatOpen;
  const windowOpen = taskOpen || meetingOpen || spyOpen || skillOpen || awakenOpen || chatOpen;
  useEffect(() => {
    if (!client || !windowOpen) return;
    client.openTask();
    return () => { if (hud.get().mode === "task") client.play(); };
  }, [client, windowOpen]);
  // A meeting closes the sabotage window for good.
  useEffect(() => { if (meetingOpen) hud.set({ spyOpen: false, skillOpen: false, awakenOpen: false, infoOpen: false, panel: null, chatOpen: false }); }, [meetingOpen]);
  useEffect(() => { if (taskOpen) hud.set({ panel: null, chatOpen: false }); }, [taskOpen]);
  useEffect(() => {
    document.documentElement.dataset["motion"] = settings.reduceMotion ? "off" : "on";
    document.documentElement.dataset["glass"] = settings.quality === "high" ? "on" : "off"; // blurring what is behind a panel costs time on every frame
  }, [settings.reduceMotion, settings.quality]);
  const closeSpy = useCallback(() => hud.set({ spyOpen: false }), []);
  const closeSkill = useCallback(() => hud.set({ skillOpen: false }), []);
  const closeAwaken = useCallback(() => hud.set({ awakenOpen: false }), []);
  const names = new Map(room?.players.map((p) => [p.slot, p.name]));
  const closeTask = useCallback(() => net.closeTask(), []);

  const change = (next: Settings) => {
    setSettings(next);
    saveSettings(next);
    current.current = next;
    client?.applySettings(next);
  };

  if (failed) {
    return (
      <main className="failed">
        <h1>Không khởi động được đồ họa 3D</h1>
        <p>Trò chơi cần WebGL2. Hãy cập nhật trình duyệt, hoặc bật tăng tốc phần cứng rồi tải lại trang.</p>
      </main>
    );
  }

  const play = () => {
    if (settings.fullscreen) goFullscreen(true);
    setSettingsOpen(false);
    client?.play();
  };
  let panel, home = false;
  if (state.status === "replaced") {
    panel = (
      <>
        <h1>Đã mở ở nơi khác</h1>
        <p className="sub">Bạn đang chơi ở một thẻ khác, nên thẻ này đã dừng.</p>
        <button type="button" className="primary" onClick={() => location.reload()}>Chơi ở thẻ này</button>
      </>
    );
  } else if (inMatch) {
    panel = (
      <>
        <h1>Trận đang diễn ra</h1>
        <p className="sub">Trận vẫn tiếp tục khi menu đang mở.</p>
        <button type="button" className="primary" autoFocus onClick={play}>Vào chơi</button>
        <button type="button" className="quiet" onClick={() => void net.request("room:leave", {})}>Rời phòng</button>
      </>
    );
  } else if (result) {
    panel = <Results result={result} endsAt={state.endsAt} />;
  } else if (practice) {
    panel = (
      <>
        <h1>Đang tập di chuyển</h1>
        <button type="button" className="primary" autoFocus onClick={play}>Chơi tiếp</button>
        <button type="button" className="quiet" onClick={() => setPractice(false)}>Về màn hình chính</button>
      </>
    );
  } else {
    home = room === null;
  }

  const settingsButton = <button type="button" className="quiet" onClick={() => setSettingsOpen(true)}>Phím và cài đặt</button>;
  const playing = game.mode === "playing" && (practice || inMatch);
  return (
    <>
      <canvas ref={canvas} aria-label="Màn hình trò chơi 3D" />
      {atMenu && <CinematicBackground live={game.menuReady} open={home && wardrobe} />}
      {inHall && <LobbyHud client={client} hud={hud} net={net} state={state} room={room} me={me} settings={settings} onSettings={change} />}
      <MatchLoading on={entering} room={room} progress={game.loading} mapReady={game.mapReady} />
      {inHall || entering ? null : atMenu ? room !== null && state.status === "offline" && <div className="offline" role="alert">Mất kết nối. Đang kết nối lại…</div> : <Hud hud={hud} map={officeMap} net={net} state={state} match={inMatch ? state.match : null} room={room} slot={slot} showStats={settings.showStats} offline={room !== null && state.status === "offline"}
        onSettings={() => { client?.openMenu(); hud.set({ chatOpen: false }); setSettingsOpen(true); }} />}
      {(playing || chatOpen) && inMatch && state.match && game.infoOpen && <InfoPanel hud={hud} map={officeMap} match={state.match} profession={room.myProfession} names={names} />}
      {game.loading !== null && !entering && !inHall && <p className={atMenu ? "loading at-menu" : "loading"} role="status">Đang tải hình ảnh {Math.round(game.loading * 100)}%</p>}
      {taskOpen && state.match && <TaskPanel net={net} state={state} match={state.match} room={room} slot={slot} sound={(c) => hud.sound(c)} onClose={closeTask} />}
      {meetingOpen && state.match && <MeetingPanel net={net} state={state} match={state.match} room={room} slot={slot} />}
      {spyOpen && state.match && <SpyPanel net={net} state={state} match={state.match} room={room} slot={slot} onClose={closeSpy} />}
      {skillOpen && state.match && <SkillPanel net={net} map={officeMap} match={state.match} onClose={closeSkill} />}
      {awakenOpen && state.match && <AwakenPanel net={net} map={officeMap} match={state.match} hud={hud} onClose={closeAwaken} />}
      {home && wardrobe ? <CharacterScreen client={client} status={game.showroom} look={look} onChoose={(next) => { chooseCharacter(next); setLook(next); }} onClose={() => setWardrobe(false)} />
        : home ? <MainMenu net={net} state={state} settings={settings} onSettings={change} onPractice={() => { setPractice(true); play(); }} onWardrobe={() => setWardrobe(true)} look={look} live={game.showroom === "ready"} />
        : !playing && !windowOpen && !inHall && !entering && (
          <main className={atMenu ? "home second" : "menu"}>
            {atMenu ? <><PlayerShowcase look={look} live={game.showroom === "ready"} /><section className="side-panel"><div className="side-body">{panel}{settingsButton}</div></section></> : <>{panel}{settingsButton}</>}
            {settingsOpen && <SettingsModal settings={settings} onChange={change} onClose={() => setSettingsOpen(false)} />}
          </main>
        )}
      <LoadingScreen />
    </>
  );
}
