import { useEffect, useState } from "react";
import still from "../../../../../assets/menu/background/chamber.webp";
import { characterOf, chosenCharacter } from "./characters.ts";
import { GameLogo } from "./GameLogo.tsx";

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const picture = (src: string) => { const i = new Image(); i.src = src; return i.decode().catch(() => {}); };

/** Covers the first moment, until the pictures of the menu can appear together. The 3D view keeps loading behind the menu. */
export function LoadingScreen() {
  const [phase, setPhase] = useState<"on" | "leaving" | "gone">("on");
  useEffect(() => {
    let here = true;
    void Promise.race([Promise.all([picture(still), picture(characterOf(chosenCharacter()).figure)]), wait(2500)]).then(async () => {
      if (!here) return;
      setPhase("leaving");
      await wait(500);
      if (here) setPhase("gone");
    });
    return () => { here = false; };
  }, []);
  return phase === "gone" ? null : <div className={`loading-screen ${phase}`} role="status"><GameLogo size="small" /><div className="loader" /><p>Đang mở phòng thí nghiệm…</p></div>;
}
