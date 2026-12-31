import { useState, type FormEvent } from "react";
import { roomConfig, type LookId } from "@its/shared";
import { characterOf } from "./characters.ts";
import { Icon } from "./icons.tsx";

interface Props { look: LookId; name: string; onName(name: string): void; online: boolean; onOpen(): void }

/** Who is playing. The name can be changed right here. */
export function PlayerProfile({ look, name, onName, online, onOpen }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const save = (e?: FormEvent) => {
    e?.preventDefault();
    if (draft?.trim()) onName(draft.trim());
    setDraft(null);
  };
  return (
    <section className="profile" aria-label="Người chơi">
      <button type="button" className="avatar" onClick={onOpen} aria-label="Mở hồ sơ"><img src={characterOf(look).portrait} alt="" draggable={false} /><i className={online ? "dot on" : "dot"} /></button>
      <div className="who">
        {draft === null ? (
          <p className="nick"><bdi>{name || "Chưa đặt tên"}</bdi><button type="button" aria-label="Đổi tên" data-tip="Đổi tên" onClick={() => setDraft(name)}><Icon name="edit" /></button></p>
        ) : (
          <form onSubmit={save}>
            <input aria-label="Tên hiển thị" autoFocus value={draft} maxLength={roomConfig.nameLength} autoComplete="nickname" onChange={(e) => setDraft(e.target.value)} onBlur={() => save()} onFocus={(e) => e.target.select()}
              onKeyDown={(e) => { if (e.key === "Escape") setDraft(null); }} />
          </form>
        )}
        <p className="grade"><Icon name="rank" />Rank: Chưa xếp hạng<span className={online ? "state on" : "state"}>{online ? "Trực tuyến" : "Đang kết nối"}</span></p>
      </div>
    </section>
  );
}
