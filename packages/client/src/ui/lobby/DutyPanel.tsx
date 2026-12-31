import { useEffect, useRef, useState } from "react";
import { duties, type DutyId, type PlayerView, type RoomView } from "@its/shared";
import type { HudStore } from "../../game/hudStore.ts";
import type { NetClient } from "../../net/NetClient.ts";
import { DUTY_ICON, Sign } from "../hud/icons.tsx";
import { Key } from "../hud/parts.tsx";
import type { Send } from "./LobbyHud.tsx";
import "./duty.css";

/** Hands this page has already turned over. They are dealt with a flourish once; after that the panel just opens. */
let turned = "";

/**
 * Three cards over the hall. A click only marks a card on this screen; "Xác nhận" asks the server, which keeps the three and the choice.
 * Nobody has a side yet, so every card says what it is worth to both.
 */
export function DutyPanel({ hud, net, room, me, host, send, onClose }: { hud: HudStore; net: NetClient; room: RoomView; me: PlayerView; host: boolean; send: Send; onClose(): void }) {
  const box = useRef<HTMLDialogElement>(null), back = useRef<HTMLButtonElement>(null);
  const { offer, chosen } = room.myDuty ?? { offer: [], chosen: null };
  const [picked, setPicked] = useState<DutyId | null>(chosen), [message, setMessage] = useState(""), [busy, setBusy] = useState(false), [sealed, setSealed] = useState(false);
  const [fresh] = useState(() => turned !== `${room.code}${offer.join()}`);
  const locked = (me.ready && !host) || me.inMatch;
  useEffect(() => {
    const d = box.current!;
    if (!d.open) d.showModal();
    d.focus(); // not the first card: a ring around it would look like a choice
    turned = `${room.code}${offer.join()}`;
    return () => d.close();
  }, []);

  const pick = (d: DutyId) => { if (locked || d === picked) return; setPicked(d); setSealed(false); setMessage(""); hud.sound("click"); };
  const confirm = async () => {
    if (!picked || locked || busy) return;
    setBusy(true);
    const failed = await send(net.request("room:duty", { duty: picked }));
    setBusy(false);
    setMessage(failed);
    if (failed) return;
    setSealed(true);
    hud.sound("skill-ready");
    back.current?.focus();
  };

  const note = message || (locked ? (me.inMatch ? "Role đã khóa vì trận sắp bắt đầu." : "Bạn đã sẵn sàng nên Role đã khóa. Hủy sẵn sàng để đổi trong ba Role này.")
    : picked && picked !== chosen ? `Đang chọn ${duties[picked].name}. Bấm Xác nhận Role để giữ lựa chọn này.`
    : chosen ? `Đã xác nhận: ${duties[chosen].name}. Bạn đổi được tới khi sẵn sàng.` : "Chọn một thẻ, rồi bấm Xác nhận Role.");
  return (
    <dialog ref={box} tabIndex={-1} className="duty-panel" aria-label="Chọn Role" onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      onKeyDown={(e) => { const d = offer[["1", "2", "3"].indexOf(e.key)]; if (d) pick(d); }}>
      <header>
        <h2>Chọn Role</h2>
        <p>Ba Role này là của riêng bạn trong trận tới. Phe được chia sau, khi trận bắt đầu.</p>
      </header>
      <fieldset className={fresh ? "duty-cards dealt" : "duty-cards"} disabled={locked}>
        <legend className="sr-only">Ba Role của bạn</legend>
        {offer.map((id, i) => {
          const d = duties[id], mine = id === chosen;
          return (
            <label key={id} className={`duty-card${mine ? " mine" : ""}${sealed && mine ? " sealed" : ""}`} style={{ "--i": i } as React.CSSProperties}>
              <input type="radio" name="duty" value={id} checked={picked === id} onChange={() => pick(id)} />
              <span className="card-top"><Key>{i + 1}</Key>{mine && <em><Sign name="check" />Đã xác nhận</em>}</span>
              <span className="emblem"><Sign name={DUTY_ICON[id]} /></span>
              <strong>{d.name}</strong>
              <span className="card-about">{d.about}</span>
              <span className="card-facts">
                <span><i>Điều kiện</i>{d.when}</span>
                <span><i>Hồi chiêu</i>{d.cooldown}</span>
                <span><i>Số lần</i>{d.uses}</span>
              </span>
              <span className="as-spy"><i>Nếu là Gián điệp</i>{d.spy}</span>
              <span className="back" aria-hidden="true"><Sign name="badge" /></span>
            </label>
          );
        })}
      </fieldset>
      <footer>
        <p role="status" className={message ? "refused" : ""}>{note}</p>
        <button ref={back} type="button" className="leave" onClick={onClose}>Quay lại sảnh</button>
        <button type="button" className="confirm" disabled={!picked || picked === chosen || locked || busy} onClick={() => void confirm()}>Xác nhận Role</button>
      </footer>
    </dialog>
  );
}
