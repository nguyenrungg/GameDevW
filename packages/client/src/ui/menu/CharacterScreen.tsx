import type { LookId } from "@its/shared";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { GameClient } from "../../game/GameClient.ts";
import type { HudState } from "../../game/hudStore.ts";
import { CHARACTERS, CLIPS, WARDROBE_SOON, characterOf, type WardrobeId } from "./characters.ts";
import { Icon, type IconName } from "./icons.tsx";
import { MainMenuButton } from "./MainMenuButton.tsx";

type Tab = "characters" | "poses" | WardrobeId;
const RAIL: [Tab, string, IconName][] = [["outfit", "Trang phục", "shirt"], ["faces", "Biểu cảm", "smile"], ["poses", "Tư thế", "run"]];
const TABS: [Tab, string, IconName][] = [["characters", "Chọn nhân vật", "person"], ["colors", "Màu sắc", "palette"], ["effects", "Hiệu ứng", "star"]];

interface Props { client: GameClient | null; status: HudState["showroom"]; look: LookId; onChoose(look: LookId): void; onClose(): void }

/** Choosing a character: it stands in the 3D chamber behind this page and can be turned all the way round. Looks only, never strength. */
export function CharacterScreen({ client, status, look, onChoose, onClose }: Props) {
  const [tab, setTab] = useState<Tab>("characters");
  const [clip, setClip] = useState("Idle");
  const [picked, setPicked] = useState(look);
  const [trying, setTrying] = useState<LookId | null>(null);
  const [failed, setFailed] = useState(false);
  const from = useRef<number | null>(null);
  const root = useRef<HTMLElement>(null);
  const room = () => client?.showroom ?? null;
  const ready = status === "ready";

  useEffect(() => {
    client?.choose(true);
    root.current?.focus({ preventScroll: true });
    return () => client?.choose(false);
  }, [client]);
  useEffect(() => {
    // A button that is let go outside the window must not keep turning.
    const stop = () => room()?.hold(0);
    addEventListener("blur", stop);
    addEventListener("pointerup", stop);
    return () => { removeEventListener("blur", stop); removeEventListener("pointerup", stop); };
  });

  const back = () => { void client?.tryOn(look); onClose(); }; // nothing was confirmed
  const pick = async (id: LookId) => {
    if (id === picked) return;
    const before = picked;
    setPicked(id);
    setFailed(false);
    setTrying(id);
    const ok = await client?.tryOn(id) ?? true;
    setTrying((t) => (t === id ? null : t));
    if (ok) return;
    setFailed(true);
    setPicked((p) => (p === id ? before : p));
  };
  const play = (id: string) => { setClip(id); room()?.play(id); };
  const open = (next: Tab) => { if (next !== "poses" && clip !== "Idle") play("Idle"); setTab(next); };
  const keys = (e: KeyboardEvent, down: boolean) => {
    if (e.key === "Escape" && down) { e.preventDefault(); back(); return; }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    room()?.hold(!down ? 0 : e.key === "ArrowLeft" ? -1 : 1);
  };
  const drag = (e: PointerEvent) => {
    if (from.current === null) return;
    room()?.turn((e.clientX - from.current) * 0.0105);
    from.current = e.clientX;
  };
  const drop = () => { from.current = null; };
  /** Held with the mouse it keeps turning; a click from the keyboard turns by an eighth. */
  const turner = (direction: -1 | 1, label: string) => (
    <button type="button" className={direction < 0 ? "turn left" : "turn right"} aria-label={label} disabled={!ready}
      onPointerDown={(e) => { if (e.button === 0) room()?.hold(direction); }} onPointerLeave={() => room()?.hold(0)}
      onClick={(e) => { if (e.detail === 0) room()?.turn(direction * (Math.PI / 4)); }}>
      <Icon name={direction < 0 ? "back" : "chevron"} />
    </button>
  );
  const choice = (list: typeof TABS, className: string) => list.map(([id, label, icon]) => (
    <button key={id} type="button" className={className} aria-pressed={tab === id} onClick={() => open(id)}><i /><Icon name={icon} /><span>{label}</span></button>
  ));
  const shown = characterOf(picked);

  return (
    <main ref={root} className="home wardrobe" tabIndex={-1} onKeyDown={(e) => keys(e, true)} onKeyUp={(e) => keys(e, false)}>
      <h1 className="sr-only">Chọn nhân vật</h1>
      <div className="turntable" role="img" aria-label={`${shown.name}. Kéo ngang hoặc dùng phím mũi tên trái, phải để xoay.`}
        onPointerDown={(e) => { if (e.button === 0) { from.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); } }} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop} onDoubleClick={() => room()?.face()} />
      {!ready && <p className="turn-note" role="status">{status === "failed" ? "Không tải được mô hình nhân vật. Hãy tải lại trang." : "Đang chuẩn bị nhân vật…"}</p>}
      {turner(-1, "Xoay sang trái")}
      {turner(1, "Xoay sang phải")}
      <button type="button" className="wardrobe-back" onClick={back}><i /><Icon name="back" />Quay lại</button>
      <nav className="rail" aria-label="Tùy chỉnh">{choice(RAIL, "rail-tile")}</nav>

      <section className="closet" aria-label="Lựa chọn">
        <div className="closet-tabs">{choice(TABS, "closet-tab")}</div>
        <div className="closet-frame"><div className="closet-body">
          {tab === "characters" ? (
            <div className="cards">
              {CHARACTERS.map((c) => (
                <button key={c.id} type="button" className="card" aria-pressed={c.id === picked} aria-label={`${c.name}: ${c.about}`} aria-busy={trying === c.id} onClick={() => void pick(c.id)}>
                  <img src={c.card} alt="" draggable={false} />{c.id === picked && <Icon name="check" className="tick" />}
                </button>
              ))}
              <p className="cards-note" role={failed ? "alert" : undefined}>{failed ? "Không tải được nhân vật này. Hãy thử lại." : "Mọi nhân vật đều có khả năng như nhau."}</p>
            </div>
          ) : tab === "poses" ? (
            <div className="clips">
              {CLIPS.map(([id, label]) => <button key={id} type="button" className="clip" aria-pressed={clip === id} disabled={!ready} onClick={() => play(id)}>{label}</button>)}
              <p className="cards-note">Xem trước các động tác trong trận.</p>
            </div>
          ) : (
            <div className="closet-soon"><p className="badge">Sắp ra mắt</p><h2>{WARDROBE_SOON[tab].title}</h2><p>{WARDROBE_SOON[tab].text}</p></div>
          )}
        </div></div>
      </section>

      <section className="who-plate" aria-live="polite"><i /><span className="crest"><Icon name="shield" /></span><div><h2>{shown.name}</h2><p>{shown.about}</p></div></section>
      <div className="agree"><MainMenuButton tone="gold" icon="check" label="Xác nhận" onClick={() => { onChoose(picked); onClose(); }} /></div>
    </main>
  );
}
