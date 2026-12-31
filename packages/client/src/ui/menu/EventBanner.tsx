import artwork from "../../../../../assets/menu/event/boss-warning.webp";
import { NEWS } from "./config.ts";
import { Icon } from "./icons.tsx";

/** No event is running, so this is an announcement and has no countdown. */
export function EventBanner({ onOpen }: { onOpen(): void }) {
  const [top] = NEWS;
  return (
    <button type="button" className="event" onClick={onOpen}>
      <span className="event-body">
        <img src={artwork} alt="" draggable={false} />
        <strong>{top!.title}</strong>
        <span className="event-text">{top!.short}</span>
        <span className="event-tag"><Icon name="bell" />Thông báo</span>
        <span className="event-go">Xem<Icon name="chevron" /></span>
      </span>
    </button>
  );
}
