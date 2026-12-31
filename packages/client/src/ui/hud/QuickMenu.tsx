import { memo } from "react";
import type { HudPanel, HudStore } from "../../game/hudStore.ts";
import { useGame } from "./hooks.ts";
import { Sign, type HudIcon } from "./icons.tsx";
import { Key } from "./parts.tsx";

const ITEMS: [HudPanel, HudIcon, string, string][] = [["map", "map", "Bản đồ", "M"], ["info", "list", "Thông tin trận", "Tab"], ["players", "people", "Người chơi", "P"], ["help", "help", "Bảng phím", "F1"]];

/** The same things as with the keys, for whoever has the mouse free. */
export const QuickMenu = memo(function QuickMenu({ hud, inMatch, onSettings }: { hud: HudStore; inMatch: boolean; onSettings(): void }) {
  const panel = useGame(hud, (s) => (s.infoOpen ? "info" : s.panel));
  // Without focus on a button, Space and Enter keep meaning what they mean in the game.
  const hold = (e: React.MouseEvent) => e.preventDefault();
  return (
    <nav className="quick" aria-label="Menu nhanh">
      <button type="button" onMouseDown={hold} onClick={onSettings}><Sign name="gear" /><span>Cài đặt</span><Key>Esc</Key></button>
      {ITEMS.filter(([id]) => inMatch || id === "help" || id === "map").map(([id, icon, name, key]) => <button key={id} type="button" aria-pressed={panel === id} onMouseDown={hold} onClick={() => hud.toggle(id)}><Sign name={icon} /><span>{name}</span><Key>{key}</Key></button>)}
    </nav>
  );
});
