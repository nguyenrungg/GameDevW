import type { DutyId, MatchResult, ProfessionId } from "@its/shared";

/** One finished match, as this browser saw it. There are no accounts yet, so this is not proof of anything and gives no rank. */
export interface MatchRecord { at: number; won: boolean; spy: boolean; profession: ProfessionId; /** Missing in records from before there were any. */ duty?: DutyId | null; score: number; taskSteps: number; damage: number; revives: number }

const KEY = "its.history";
/** Design document, section 14. */
export const SHOWN = 20;
const KEPT = 200;

export function loadHistory(): MatchRecord[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((r): r is MatchRecord => typeof r === "object" && r !== null && typeof r.at === "number" && typeof r.won === "boolean" && typeof r.score === "number") : [];
  } catch { return []; }
}

export function toRecord(result: MatchResult, slot: number, at: number): MatchRecord | null {
  const me = result.players.find((p) => p.slot === slot);
  if (!me) return null;
  const { spy, profession, duty, score, taskSteps, damage, revives } = me;
  return { at, won: result.winner === (spy ? "boss" : "crew"), spy, profession, duty, score, taskSteps, damage, revives };
}

/** The result stays on screen for a while; a page that is reloaded meanwhile must not count it twice. */
export function addRecord(list: MatchRecord[], r: MatchRecord): MatchRecord[] {
  const same = (o: MatchRecord) => r.at - o.at < 60_000 && JSON.stringify({ ...o, at: 0 }) === JSON.stringify({ ...r, at: 0 });
  return list[0] && same(list[0]) ? list : [r, ...list].slice(0, KEPT);
}

export function remember(result: MatchResult, slot: number): void {
  const r = toRecord(result, slot, Date.now());
  if (!r) return;
  try { localStorage.setItem(KEY, JSON.stringify(addRecord(loadHistory(), r))); } catch { /* storage can be blocked; then nothing is counted */ }
}

export function summary(list: MatchRecord[]) {
  const part = (l: MatchRecord[]) => ({ played: l.length, won: l.filter((r) => r.won).length });
  const all = part(list);
  return { ...all, lost: all.played - all.won, rate: all.played ? Math.round((all.won / all.played) * 100) : null, crew: part(list.filter((r) => !r.spy)), spy: part(list.filter((r) => r.spy)) };
}
