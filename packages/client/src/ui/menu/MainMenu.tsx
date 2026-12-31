import { useState } from "react";
import { roomConfig, type LookId } from "@its/shared";
import type { NetClient, NetState } from "../../net/NetClient.ts";
import type { Settings } from "../../settings.ts";
import { NEWS, SOON, menuConfig, type SoonId } from "./config.ts";
import { CurrencyBar } from "./CurrencyBar.tsx";
import { EventBanner } from "./EventBanner.tsx";
import { GameLogo } from "./GameLogo.tsx";
import { Icon, type IconName } from "./icons.tsx";
import { MainMenuButton } from "./MainMenuButton.tsx";
import { Modal } from "./Modal.tsx";
import { MultiplayerMenu } from "./MultiplayerMenu.tsx";
import { NavigationSidebar } from "./NavigationSidebar.tsx";
import { PlayerProfile } from "./PlayerProfile.tsx";
import { PlayerShowcase } from "./PlayerShowcase.tsx";
import { ProfilePanel, RankLadder } from "./ProfilePanel.tsx";
import { SettingsModal } from "./SettingsModal.tsx";
import { TutorialPanel } from "./TutorialPanel.tsx";

export type PanelId = SoonId | "news" | "profile" | "settings" | "tutorial" | "exit";
const SOON_ICONS: Record<SoonId, IconName> = { missions: "mission", rank: "rank", inventory: "chest", achievements: "trophy", currency: "coin", community: "community", rewards: "gift" };
const EXTRAS: [SoonId, string][] = [["community", "Cộng đồng"], ["rewards", "Phần thưởng"]];

const NAME_KEY = "its.name";
const invitation = () => (new URLSearchParams(location.search).get("room") ?? "").slice(0, roomConfig.codeLength).toUpperCase();
const savedName = () => { try { return localStorage.getItem(NAME_KEY); } catch { return null; } };

interface Props { net: NetClient; state: NetState; settings: Settings; onSettings(next: Settings): void; onPractice(): void; onWardrobe(): void; look: LookId; /** The 3D character is on screen. */ live: boolean }

export function MainMenu({ net, state, settings, onSettings, onPractice, onWardrobe, look, live }: Props) {
  const [invited] = useState(invitation);
  const [name, setName] = useState(() => savedName() ?? (invited ? "" : menuConfig.defaultName));
  // Someone with an invitation, or thrown out of a room, belongs on the multiplayer page.
  const [multiplayer, setMultiplayer] = useState(invited !== "" || state.notice !== null);
  const [panel, setPanel] = useState<PanelId | null>(null);
  const close = () => setPanel(null);
  const rename = (next: string) => {
    setName(next);
    try { localStorage.setItem(NAME_KEY, next.trim()); } catch { /* the name is then asked again next time */ }
  };
  const practice = () => { close(); onPractice(); };
  return (
    <main className={multiplayer ? "home second" : "home"}>
      <PlayerShowcase live={live} look={look} />
      <PlayerProfile look={look} name={name} onName={rename} online={state.status === "online"} onOpen={() => setPanel("profile")} />
      <NavigationSidebar onOpen={setPanel} />
      <CurrencyBar onOpen={setPanel} />
      <EventBanner onOpen={() => setPanel("news")} />
      {multiplayer ? (
        <section className="side-panel" aria-label="Chơi mạng"><div className="side-body">
          <MultiplayerMenu net={net} state={state} name={name} onName={rename} invited={invited} onPractice={practice} onBack={() => setMultiplayer(false)} />
        </div></section>
      ) : (
        <>
          <GameLogo />
          <div className="actions">
            <MainMenuButton tone="gold" icon="play" label="Chơi ngay" onClick={() => setMultiplayer(true)} />
            <MainMenuButton icon="cap" label="Hướng dẫn" onClick={() => setPanel("tutorial")} />
            <MainMenuButton icon="gear" label="Cài đặt" onClick={() => setPanel("settings")} />
          </div>
          <div className="extras">{EXTRAS.map(([id, label]) => <button key={id} type="button" className="extra" data-tip="Sắp ra mắt" onClick={() => setPanel(id)}><i /><Icon name={SOON_ICONS[id]} />{label}</button>)}<button type="button" className="extra" data-tip="Xem và chọn nhân vật" onClick={onWardrobe}><i /><Icon name="hanger" />Thời trang</button></div>
        </>
      )}
      <p className="version">{menuConfig.version}</p>

      {panel === "settings" && <SettingsModal settings={settings} onChange={onSettings} onClose={close} />}
      {panel === "tutorial" && <TutorialPanel onClose={close} onPractice={practice} />}
      {panel === "profile" && <ProfilePanel look={look} name={name} onName={rename} onClose={close} />}
      {panel === "exit" && <ExitDialog onClose={close} />}
      {panel === "news" && (
        <Modal title="Sự kiện và tin mới" icon="gift" onClose={close}>
          <p className="empty">Hiện chưa có sự kiện nào đang diễn ra.</p>
          {NEWS.map((n) => <article key={n.title} className="news"><h3>{n.title}</h3>{n.body.map((t) => <p key={t}>{t}</p>)}</article>)}
        </Modal>
      )}
      {panel !== null && panel in SOON && (() => {
        const s = SOON[panel as SoonId];
        return (
          <Modal title={s.title} icon={SOON_ICONS[panel as SoonId]} onClose={close}>
            <p className="badge">Sắp ra mắt</p>
            <p>{s.plan}</p>
            {s.now && <p className="tell">{s.now}</p>}
            {panel === "rank" && <RankLadder />}
          </Modal>
        );
      })()}
    </main>
  );
}

/** A page may only close a window that a script opened, so usually all it can do is say so. */
function ExitDialog({ onClose }: { onClose(): void }) {
  const [stayed, setStayed] = useState(false);
  const leave = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    window.close();
    setTimeout(() => setStayed(true), 250);
  };
  return (
    <Modal title="Thoát trò chơi" icon="power" onClose={onClose}>
      <p role="status">{stayed ? "Trình duyệt không cho trang tự đóng. Bạn có thể đóng thẻ này bất cứ lúc nào." : "Bạn muốn rời khỏi trò chơi?"}</p>
      <div className="row"><button type="button" className="line" onClick={onClose}>Ở lại</button>{!stayed && <button type="button" className="line bright" onClick={leave}><Icon name="power" />Rời trò chơi</button>}</div>
    </Modal>
  );
}
