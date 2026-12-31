import type { LookId } from "@its/shared";
import { characterOf } from "./characters.ts";

/**
 * The place of the character in the menu. The character itself is drawn in 3D behind the page (game/Showroom.ts); until it is ready, or if
 * it cannot be loaded, a picture stands in. MenuStage knows this place too: HOME there and .showcase in menu.css belong together.
 */
export function PlayerShowcase({ live, look }: { live: boolean; look: LookId }) {
  const { about, figure } = characterOf(look);
  return <div className={live ? "showcase live" : "showcase"} role="img" aria-label={`Nhân vật của bạn: ${about}`}><img src={figure} width={1050} height={1200} alt="" draggable={false} /></div>;
}
