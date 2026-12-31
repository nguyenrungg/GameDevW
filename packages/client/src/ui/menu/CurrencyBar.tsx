import { Icon, type IconName } from "./icons.tsx";
import type { PanelId } from "./MainMenu.tsx";

const TOOLS: { id: PanelId; label: string; icon: IconName }[] = [
  { id: "achievements", label: "Thành tựu", icon: "trophy" }, { id: "rank", label: "Bảng rank", icon: "bars" }, { id: "settings", label: "Mở cài đặt", icon: "gear" }, { id: "exit", label: "Thoát", icon: "power" },
];

/** There are no accounts yet, so there is no balance to show: a dash, never an invented number. */
export function CurrencyBar({ onOpen }: { onOpen(id: PanelId): void }) {
  return (
    <div className="utility">
      <button type="button" className="purse" onClick={() => onOpen("currency")} aria-label="Tiền trong game: chưa có ví" data-tip="Tiền trong game, sắp ra mắt">
        <Icon name="coin" className="coin" /><b>—</b><em>Sắp ra mắt</em>
      </button>
      {TOOLS.map((t) => <button key={t.id} type="button" className="tool" aria-label={t.label} data-tip={t.label} onClick={() => onOpen(t.id)}><Icon name={t.icon} /></button>)}
    </div>
  );
}
