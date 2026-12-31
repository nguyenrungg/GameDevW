import { Icon, type IconName } from "./icons.tsx";
import type { PanelId } from "./MainMenu.tsx";

const ITEMS: { id: PanelId; label: string; icon: IconName; tip: string; soon?: boolean }[] = [
  { id: "news", label: "Sự kiện", icon: "gift", tip: "Tin mới và cẩm nang" },
  { id: "missions", label: "Nhiệm vụ", icon: "mission", tip: "Sắp ra mắt", soon: true },
  { id: "rank", label: "Rank", icon: "rank", tip: "Các bậc rank, sắp ra mắt", soon: true },
  { id: "inventory", label: "Kho đồ", icon: "chest", tip: "Sắp ra mắt", soon: true },
  { id: "profile", label: "Hồ sơ", icon: "person", tip: "Tên và thống kê trận đấu" },
];

export function NavigationSidebar({ onOpen }: { onOpen(id: PanelId): void }) {
  return (
    <nav className="side-nav" aria-label="Mục của người chơi">
      {ITEMS.map((x, i) => (
        <button key={x.id} type="button" className={x.soon ? "tile soon" : "tile"} style={{ "--i": i } as React.CSSProperties} onClick={() => onOpen(x.id)} data-tip={x.tip}>
          <Icon name={x.icon} />{x.label}
        </button>
      ))}
    </nav>
  );
}
