import { useState } from "react";
import { duties, professions, roomConfig, type LookId } from "@its/shared";
import { characterOf } from "./characters.ts";
import { RANKS } from "./config.ts";
import { SHOWN, loadHistory, summary } from "./history.ts";
import { Modal } from "./Modal.tsx";

export function RankLadder() {
  return <ol className="ladder">{RANKS.map(([name, from], i) => <li key={name} style={{ "--n": i } as React.CSSProperties}><b>{name}</b><small>{from.toLocaleString("vi-VN")}+</small></li>)}</ol>;
}

export function ProfilePanel({ look, name, onName, onClose }: { look: LookId; name: string; onName(name: string): void; onClose(): void }) {
  const [list] = useState(loadHistory);
  const s = summary(list);
  const facts: [string, string][] = [["Trận", String(s.played)], ["Thắng", String(s.won)], ["Thua", String(s.lost)], ["Tỷ lệ thắng", s.rate === null ? "—" : `${s.rate}%`], ["Phe thường", `${s.crew.won}/${s.crew.played}`], ["Gián điệp", `${s.spy.won}/${s.spy.played}`]];
  return (
    <Modal title="Hồ sơ" icon="person" wide onClose={onClose}>
      <div className="id-card">
        <img src={characterOf(look).portrait} alt="" />
        <label className="field">Tên hiển thị<input value={name} maxLength={roomConfig.nameLength} autoComplete="nickname" onChange={(e) => onName(e.target.value)} /></label>
        <p><small>Rank</small><b>Chưa xếp hạng</b></p>
      </div>
      <ul className="facts">{facts.map(([k, v]) => <li key={k}><b>{v}</b><small>{k}</small></li>)}</ul>
      <h3>Trận gần đây</h3>
      {list.length === 0 ? <p className="empty">Chưa có trận nào. Kết quả sẽ hiện ở đây sau trận đầu tiên của bạn.</p> : (
        <div className="scroll"><table>
          <thead><tr><th>Kết quả</th><th>Phe</th><th>Nghề</th><th>Điểm</th><th>Bước nhiệm vụ</th><th>Sát thương</th><th>Cứu</th></tr></thead>
          <tbody>{list.slice(0, SHOWN).map((r) => (
            <tr key={r.at}><td className={r.won ? "good" : "bad"}>{r.won ? "Thắng" : "Thua"}<small>{new Date(r.at).toLocaleDateString("vi-VN")}</small></td><td>{r.spy ? "Gián điệp" : "Phe thường"}</td><td>{professions[r.profession]?.name ?? "—"}{r.duty && <small>{duties[r.duty]?.name}</small>}</td><td>{r.score}</td><td>{r.taskSteps}</td><td>{r.damage}</td><td>{r.revives}</td></tr>
          ))}</tbody>
        </table></div>
      )}
      <p className="note">Thống kê được đếm trên trình duyệt này từ các trận bạn đã chơi xong. Rank và hồ sơ trực tuyến sắp ra mắt cùng với tài khoản.</p>
    </Modal>
  );
}
