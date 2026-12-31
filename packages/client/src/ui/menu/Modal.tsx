import { useEffect, useRef, type ReactNode } from "react";
import { Icon, type IconName } from "./icons.tsx";

interface Props { title: string; icon: IconName; wide?: boolean; onClose(): void; children: ReactNode }

/** A real dialog element: the browser keeps the focus inside, closes it with Esc and gives the focus back afterwards. */
export function Modal({ title, icon, wide, onClose, children }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = box.current!;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog ref={box} className={wide ? "modal wide" : "modal"} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="plate">
        <header><Icon name={icon} /><h2>{title}</h2><button type="button" className="shut" aria-label="Đóng" onClick={onClose}><Icon name="close" /></button></header>
        <div className="plate-body">{children}</div>
      </div>
    </dialog>
  );
}
