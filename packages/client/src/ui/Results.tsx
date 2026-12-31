import { duties, professions, type MatchResult } from "@its/shared";
import { Countdown } from "./Countdown.tsx";

const REASON: Record<MatchResult["reason"], string> = {
  tasks: "Đội đã xong mọi nhiệm vụ chính khi Boss còn bị nhốt.", boss_dead: "Boss đã bị tiêu diệt.", all_down: "Không còn ai đứng vững.",
};

export function Results({ result, endsAt }: { result: MatchResult; endsAt: number | null }) {
  return (
    <>
      <h1>{result.winner === "crew" ? "Phe thường thắng" : "Phe Boss thắng"}</h1>
      <p className="sub">{REASON[result.reason]} Về sảnh sau {endsAt !== null && <Countdown endsAt={endsAt} />}.</p>
      <table>
        <thead><tr><th>Người chơi</th><th>Điểm</th><th>Bước nhiệm vụ</th><th>Sát thương</th><th>Cứu</th></tr></thead>
        <tbody>
          {result.players.map((p) => (
            <tr key={p.slot}><td>{p.name}<small>{p.spy && <b className="bad">Gián điệp · </b>}{professions[p.profession].name}{p.duty && ` · ${duties[p.duty].name}`}</small></td><td>{p.score}</td><td>{p.taskSteps}</td><td>{p.damage}</td><td>{p.revives}</td></tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
