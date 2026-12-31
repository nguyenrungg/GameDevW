import {
  Rng, TICK_RATE, goalIds, matchConfig, partIds, parts, professionIds, professions, rewardIds, stationsFor, zoneAt,
  type Difficulty, type ErrorCode, type GameMap, type Goal, type PartId, type Reward, type TaskKind, type TaskStep, type TaskView, type TaskWork, type Topic,
} from "@its/shared";
import { minigames, type Minigame } from "./minigames.ts";
import { incidents, missions, type Mission, type Stage } from "./missions.ts";
import { assemble, drills, fixes, isCorrect, levels, makeQuestion, taskTitles, type Drill, type Fix, type Question } from "./questions.ts";

/** What the board needs to know about a player. */
export interface Worker { slot: number; topic: Topic }

/**
 * A match is made of missions (see `missions.ts`). For tests all tasks can have one of these forms instead. `quiz`: questions of one topic. `fix`: repairs by hand. `fetch`: find parts and bring them, then a repair by hand.
 * `build`: collect different parts, put them on the board, and set the machine when it runs. Never easy.
 * `round`: look at other devices closely, then answer at the own one.
 */
const simpleForms = ["quiz", "fix", "fetch", "round"] as const;
export const taskForms = [...simpleForms, "build", "games"] as const;
/** One game for each kind of input, for `games`. */
const samples: readonly Minigame[] = ["bug", "net", "circuit", "memory", "sync", "frames", "jigsaw", "code", "traffic", "camera"];
export type TaskForm = (typeof taskForms)[number];
type Step = { do: "answer"; about: Topic | Fix | Drill | Minigame } | { do: "pair"; other: number } | { do: "part"; parts: PartId[] } | { do: "assemble"; parts: PartId[] } | { do: "check"; station: number };

export interface BoardOptions { map: GameMap; seed: number; main?: number | null; form?: TaskForm | null }
/** A step that was done, for the score. */
export interface StepDone { difficulty: Difficulty; finished: TaskFinished | null; /** The second person of a step for two. */ with: number | null }

interface Task {
  id: number;
  title: string;
  plan: Step[];
  kind: TaskKind;
  topic: Topic;
  difficulty: Difficulty;
  station: number;
  owner: number | null;
  step: number;
  /** Parts of the present step that are already here. */
  brought: Set<PartId>;
  question: Question;
  editor: number | null;
  readers: Set<number>;
  draft: string;
  waitUntil: number;
  activeAt: number;
  /** A programmer's help with the present step: everyone gets the hint, and the player `retry` need not wait after a mistake. */
  hinted: boolean;
  retry: number | null;
  /** Wrong answers to the present step. */
  misses: number;
  goal: Goal | null;
  reward: Reward | null;
  /** Who has just held which device of a step for two. */
  held: Map<number, { slot: number; tick: number }>;
  /** When an urgent task ends. */
  until: number | null;
  /** It ended without being done. */
  lost: boolean;
}

export interface TaskFinished { id: number; kind: TaskKind; title: string; station: number; owner: number | null; goal: Goal | null; reward: Reward | null }

const NOTHING: Question = { prompt: "", code: null, input: { type: "number" }, hint: "", answer: "" };

/** All tasks of a match: who edits what, grading, and which question comes next. Knows nothing about positions. */
export class TaskBoard {
  private readonly tasks: Task[] = [];
  /** Its own numbers for what is asked, so new questions do not move items elsewhere. */
  private readonly rng: Rng;
  private readonly send: (slot: number, step: TaskStep | null) => void;
  private readonly map: GameMap;
  readonly mainTotal: number;
  /** Set when the public list changed. */
  changed = true;

  constructor(rng: Rng, workers: readonly Worker[], send: (slot: number, step: TaskStep | null) => void, { map, seed, main, form }: BoardOptions) {
    this.rng = new Rng(seed ^ 0x7a5c);
    const stations = map.stations.length;
    this.map = map;
    this.send = send;
    const topics = rng.shuffle(professionIds.map((p) => professions[p].topic));
    const n = workers.length;
    this.mainTotal = main ?? matchConfig.tasks.main(n);
    const free = rng.shuffle(Array.from({ length: stations }, (_, i) => i));
    if (!form) { this.deal(workers, free, () => rng.int(0, stations - 1)); return; }
    let topic = 0;
    this.rng.shuffle(simpleForms);
    const add = (kind: TaskKind, difficulty: Difficulty, own: Topic, owner: number | null, station: number) => {
      const f = form === "build" && difficulty === "easy" ? "fetch" : form;
      const n = levels[difficulty].steps, byHand = this.rng.shuffle(fixes);
      const about: Topic = f === "quiz" ? own : f === "round" ? "monitoring" : "hardware"; // whose profession helps
      const elsewhere = this.elsewhere(station);
      const part = this.rng.pick(partIds);
      const set = f === "build" ? this.rng.shuffle(partIds).slice(0, n) : [];
      const plan = f === "games" ? samples.map((g): Step => ({ do: "answer", about: g })) : f === "build" ? ([{ do: "part", parts: set }, { do: "assemble", parts: set }, { do: "answer", about: "tune" }] as Step[]).slice(0, n) : Array.from({ length: n }, (_, i): Step => {
        const last = n > 1 && i === n - 1;
        if (f === "fetch" && !last) return { do: "part", parts: [part] };
        if (f === "round" && !last) return { do: "check", station: elsewhere[i]! };
        return { do: "answer", about: f === "fix" || f === "fetch" ? byHand[i % byHand.length]! : about };
      });
      const title = f === "quiz" ? taskTitles[own] : f === "fix" ? "Sửa máy bằng tay" : f === "fetch" ? `Thay linh kiện: ${parts[part].name}` : f === "build" ? "Lắp ráp máy" : f === "games" ? "Thử mọi mini-game" : "Đi kiểm tra thiết bị";
      this.put({ title, plan, kind, difficulty, topic: about, owner, station, reward: kind === "side" ? "arms" : null });
    };
    const nextTopic = () => topics[topic++ % topics.length]!;
    for (let i = 0; i < this.mainTotal; i++) add("main", i % 3 === 2 ? "hard" : "medium", nextTopic(), null, free.pop()!);
    for (let i = 0; i < matchConfig.tasks.side(n); i++) add("side", i % 2 ? "medium" : "easy", nextTopic(), null, free.pop()!);
    // Personal tasks may share a station with others; each player sees only their own.
    for (const w of workers) add("personal", "easy", w.topic, w.slot, rng.int(0, stations - 1));
  }

  /** Other rooms, in any order. */
  private elsewhere(station: number): number[] {
    const { stations } = this.map, zone = (s: number) => zoneAt(this.map, stations[s]!.pos.x, stations[s]!.pos.z)?.id;
    return this.rng.shuffle(stations.map((s) => s.id).filter((s) => zone(s) !== zone(station)));
  }

  private put(t: Pick<Task, "title" | "plan" | "kind" | "difficulty" | "topic" | "owner" | "station"> & Partial<Task>): Task {
    const task: Task = {
      id: this.tasks.length, step: 0, brought: new Set(), question: NOTHING, editor: null, readers: new Set(), draft: "", waitUntil: 0, activeAt: 0,
      hinted: false, retry: null, misses: 0, goal: null, reward: null, held: new Map(), until: null, lost: false, ...t,
    };
    this.tasks.push(task);
    this.ask(task);
    return task;
  }

  /** The tasks of a match, from the missions: each goal once before any again, then the least used professions. */
  private deal(workers: readonly Worker[], free: number[], anywhere: () => number): void {
    const cfg = matchConfig.tasks, rank: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2 }, used = new Set<Mission>(), turns = new Map<Topic, number>(), goals = this.rng.shuffle(goalIds);
    const fits = (m: Mission, d: Difficulty) => !used.has(m) && rank[m.from ?? "easy"] <= rank[d];
    const forTwo = (m: Mission) => typeof m.stages[1] === "object", two = workers.length >= cfg.pair.players;
    const choose = (list: Mission[]): Mission | undefined => {
      const least = Math.min(...list.map((m) => turns.get(m.topic) ?? 0)), m = list.length ? this.rng.pick(list.filter((x) => (turns.get(x.topic) ?? 0) === least)) : undefined;
      if (m) { used.add(m); turns.set(m.topic, (turns.get(m.topic) ?? 0) + 1); }
      return m;
    };
    const place = (topic: Topic) => {
      const at = this.rng.shuffle(free).find((s) => stationsFor[topic].includes(this.map.stations[s]!.kind)) ?? free.at(-1)!;
      free.splice(free.indexOf(at), 1);
      return at;
    };
    for (let i = 0; i < this.mainTotal; i++) {
      const goal = goals[i % goals.length]!, difficulty: Difficulty = i % 3 === 2 ? "hard" : "medium", all = missions.filter((m) => fits(m, difficulty));
      const own = all.filter((m) => m.goal === goal), pairs = two && ![...used].some(forTwo) ? own.filter(forTwo) : [];
      const m = choose(pairs.length ? pairs : own.length ? own : all)!, station = place(m.topic);
      this.put({ title: m.title, plan: this.plan(m.stages, difficulty, station, two), kind: "main", difficulty, topic: m.topic, owner: null, station, goal: m.goal });
    }
    const gifts = this.rng.shuffle(rewardIds);
    for (let i = 0; i < cfg.side(workers.length); i++) {
      const difficulty: Difficulty = i % 2 ? "medium" : "easy", at = gifts.findIndex((r) => missions.some((m) => m.reward === r && fits(m, difficulty))), reward = gifts.splice(at, 1)[0]!;
      const m = choose(missions.filter((x) => x.reward === reward && fits(x, difficulty)))!, station = place(m.topic);
      this.put({ title: m.title, plan: this.plan(m.stages, difficulty, station, two), kind: "side", difficulty, topic: m.topic, owner: null, station, goal: m.goal, reward });
    }
    for (const w of workers) {
      const any = anywhere(), own = missions.filter((m) => m.topic === w.topic && !m.from), m = this.rng.pick(own.filter((x) => !used.has(x)).length ? own.filter((x) => !used.has(x)) : own);
      const at = this.map.stations.filter((s) => stationsFor[m.topic].includes(s.kind)), station = at.length ? this.rng.pick(at).id : any;
      this.put({ title: m.title, plan: this.plan(m.stages, "easy", station, two), kind: "personal", difficulty: "easy", topic: m.topic, owner: w.slot, station });
    }
  }

  private plan(stages: readonly Stage[], difficulty: Difficulty, station: number, two: boolean): Step[] {
    const away = this.elsewhere(station), set = this.rng.shuffle(partIds), here = this.map.stations[station]!.pos;
    const near = [...away].sort((a, b) => { const d = (s: number) => Math.hypot(this.map.stations[s]!.pos.x - here.x, this.map.stations[s]!.pos.z - here.z); return d(a) - d(b); }).slice(0, 4);
    return stages.slice(0, levels[difficulty].steps).map((s, i): Step => {
      if (s === "part") return { do: "part", parts: set.slice(0, 1) };
      if (s === "parts") return { do: i === 0 ? "part" : "assemble", parts: set.slice(0, 3) };
      if (s === "check") return { do: "check", station: away[i]! };
      if (typeof s === "object") return two ? { do: "pair", other: this.rng.pick(near) } : { do: "answer", about: s.pair };
      return { do: "answer", about: s };
    });
  }

  /** Something urgent happens at a device that is not in use. Null when there is none. */
  alarm(tick: number, usable: (station: number) => boolean): { title: string; station: number } | null {
    const free = this.map.stations.filter((s) => usable(s.id) && !this.tasks.some((t) => t.kind !== "personal" && !this.done(t) && t.station === s.id));
    if (!free.length) return null;
    const c = this.rng.pick(incidents), fit = free.filter((s) => stationsFor[c.topic].includes(s.kind)), station = this.rng.pick(fit.length ? fit : free).id;
    this.put({ title: c.title, plan: [{ do: "answer", about: c.stages[0] as Minigame }], kind: "urgent", difficulty: "medium", topic: c.topic, owner: null, station, until: tick + matchConfig.spy.incident.time * TICK_RATE });
    this.changed = true;
    return { title: c.title, station };
  }

  /** Urgent tasks that nobody did in time. */
  expired(tick: number): { title: string; station: number }[] {
    return this.tasks.filter((t) => t.until !== null && tick >= t.until && !t.lost && !this.done(t)).map((t) => {
      t.lost = this.changed = true;
      for (const r of t.readers) this.send(r, null);
      t.readers.clear();
      t.editor = null;
      return { title: t.title, station: t.station };
    });
  }

  /** Points for each goal: done, and all there are. */
  edges(): { goal: Goal; done: number; total: number }[] {
    const worth = (list: Task[]) => list.reduce((n, t) => n + matchConfig.tasks.points[t.difficulty], 0);
    return goalIds.map((goal) => { const all = this.tasks.filter((t) => t.goal === goal); return { goal, done: worth(all.filter((t) => this.done(t))), total: worth(all) }; }).filter((e) => e.total > 0);
  }
  /** 0-1: how much of a goal has been done. */
  share(goal: Goal): number { const e = this.edges().find((x) => x.goal === goal); return e ? e.done / e.total : 0; }

  finished(taskId: number): boolean { return this.done(this.tasks[taskId]!); }

  get mainDone(): number { return this.tasks.filter((t) => t.kind === "main" && this.done(t)).length; }

  /** Where the present step is done. */
  station(taskId: number): number | null { const t = this.tasks[taskId]; return t ? this.place(t) : null; }
  private place(t: Task): number { const s = t.plan[t.step]; return s?.do === "check" ? s.station : t.station; }
  private ask(t: Task): void {
    const s = t.plan[t.step], level = levels[t.difficulty].level;
    t.question = s?.do === "assemble" ? assemble(this.rng, s.parts) : s?.do !== "answer" ? NOTHING
      : s.about in minigames ? minigames[s.about as Minigame](this.rng, level) : s.about in drills ? drills[s.about as Drill](this.rng, level) : makeQuestion(this.rng, s.about as Topic | Fix, t.difficulty);
  }

  /** What this player would have to do next, and the parts that are not here yet. Null when it is not theirs to do. */
  work(taskId: number, slot: number): { do: TaskWork; missing: PartId[] } | null {
    const t = this.tasks[taskId];
    if (!t || (t.owner !== null && t.owner !== slot)) return null;
    const s = t.plan[t.step];
    return { do: s?.do === "part" || s?.do === "check" || s?.do === "pair" ? s.do : "answer", missing: s?.do === "part" ? s.parts.filter((p) => !t.brought.has(p)) : [] };
  }

  /** Every part still to be brought, and the station it is for. */
  partsNeeded(): { part: PartId; station: number }[] {
    return this.tasks.flatMap((t) => t.plan.slice(t.step).flatMap((s, ahead) => (s.do === "part" ? s.parts.filter((p) => ahead > 0 || !t.brought.has(p)).map((part) => ({ part, station: t.station })) : [])));
  }

  /** A missing part has been brought. `share`: how much of the step this was. The step is done with the last one. */
  bring(taskId: number, part: PartId, tick: number): { share: number; difficulty: Difficulty; done: StepDone | null } {
    const t = this.tasks[taskId]!, s = t.plan[t.step]!, all = s.do === "part" ? s.parts.length : 1;
    t.brought.add(part);
    this.changed = true;
    return { share: 1 / all, difficulty: t.difficulty, done: t.brought.size >= all ? this.advance(t, tick) : null };
  }

  /** Someone has looked closely at a station: every step that waits for it is done. `few`: too few are left to ask for two. */
  checked(slot: number, station: number, tick: number, few = false): StepDone[] {
    const out = this.tasks.filter((t) => { const s = t.plan[t.step]; return s?.do === "check" && s.station === station && (t.owner === null || t.owner === slot); }).map((t) => this.advance(t, tick));
    for (const t of this.tasks) {
      const s = t.plan[t.step];
      if (s?.do !== "pair" || (station !== t.station && station !== s.other)) continue;
      const before = t.held.get(station === t.station ? s.other : t.station);
      t.held.set(station, { slot, tick });
      this.changed = true;
      if (!before || (before.slot === slot && !few) || tick - before.tick > this.window(few)) continue;
      out.push({ ...this.advance(t, tick), with: before.slot === slot ? null : before.slot });
    }
    return out;
  }
  private window(few: boolean): number { const { pair } = matchConfig.tasks; this.few = few; return (few ? pair.alone : pair.window) * TICK_RATE; }
  private few = false;

  private advance(t: Task, tick: number): StepDone {
    t.step++;
    t.brought.clear();
    t.hinted = false;
    t.retry = null;
    t.misses = 0;
    t.held.clear();
    t.draft = "";
    this.changed = true;
    const finished = this.done(t) ? { id: t.id, kind: t.kind, title: t.title, station: t.station, owner: t.owner, goal: t.goal, reward: t.reward } : null;
    this.ask(t);
    this.show(t, tick);
    return { difficulty: t.difficulty, finished, with: null };
  }

  /** Sends the question to everyone at the task, or closes it for them when nothing is asked now. */
  private show(t: Task, tick: number): void {
    if (t.question !== NOTHING) { this.publish(t, tick); return; }
    for (const r of t.readers) this.send(r, null);
    t.readers.clear();
    t.editor = null;
  }

  /** The list for one player. Other players' personal tasks are left out. */
  viewFor(slot: number, tick = this.lastTick): TaskView[] {
    return this.tasks.filter((t) => !t.lost && (t.owner === null || t.owner === slot)).map((t) => ({
      id: t.id, kind: t.kind, title: t.title, topic: t.topic, difficulty: t.difficulty, station: this.place(t), work: this.work(t.id, slot)!.do,
      parts: ((s) => (s?.do === "part" ? s.parts.map((id) => ({ id, have: t.brought.has(id), zones: [] })) : []))(t.plan[t.step]),
      step: t.step, steps: t.plan.length, hint: t.hinted && !this.done(t) ? t.question.hint : null, goal: t.goal, reward: t.reward,
      pair: ((s) => (s?.do === "pair" ? [t.station, s.other].map((station) => ({ station, held: t.held.has(station) })) : []))(t.plan[t.step]),
      leftMs: t.until === null || this.done(t) ? null : Math.max(0, Math.round(((t.until - tick) * 1000) / TICK_RATE)),
    }));
  }

  open(w: Worker, taskId: number, tick: number): ErrorCode | null {
    const t = this.tasks[taskId];
    if (!t || (t.owner !== null && t.owner !== w.slot)) return "invalid"; // same answer as for a missing task
    if (this.done(t) || t.lost) return "task_gone";
    if (t.question === NOTHING) return t.plan[t.step]!.do === "part" ? "need_part" : "need_check";
    this.close(w.slot, t.id);
    t.readers.add(w.slot);
    if (t.editor === null) this.setEditor(t, w.slot, tick);
    this.publish(t, tick);
    return null;
  }

  /** Task a player has open, or null. */
  openTask(slot: number): number | null { return this.tasks.find((t) => t.readers.has(slot))?.id ?? null; }

  /** Closes whatever the player has open, except `keep`. */
  close(slot: number, keep: number | null = null): void {
    for (const t of this.tasks) {
      if (t.id === keep || !t.readers.delete(slot)) continue;
      if (t.editor === slot) {
        this.setEditor(t, null, 0);
        this.publish(t, null);
      }
    }
  }

  draft(slot: number, taskId: number, step: number, answer: string, tick: number): ErrorCode | null {
    const t = this.tasks[taskId];
    if (!t || t.editor !== slot) return "not_editor";
    if (t.step !== step) return "task_gone";
    t.draft = answer;
    t.activeAt = tick;
    for (const r of t.readers) if (r !== slot) this.send(r, this.stepView(t, r, tick));
    return null;
  }

  /** `fake`: a right answer changes nothing but the question. To those who look on it is like any other new question. */
  submit(slot: number, taskId: number, step: number, answer: string, tick: number, fake = false): { error: ErrorCode } | { correct: true; faked: number } | { correct: false } | ({ correct: true } & StepDone) {
    const t = this.tasks[taskId];
    if (!t || t.editor !== slot) return { error: "not_editor" };
    if (t.step !== step || this.done(t)) return { error: "task_gone" };
    if (tick < t.waitUntil && t.retry !== slot) return { error: "task_wait" };
    t.activeAt = tick;
    const cfg = matchConfig.tasks, right = isCorrect(t.question, answer);
    if (right && !fake) return { correct: true, ...this.advance(t, tick) };
    if (!right) {
      if (++t.misses >= cfg.hintAfter) t.hinted = true;
      if (t.retry !== slot) t.waitUntil = tick + (this.workerTopics.get(slot) === t.topic ? cfg.wrongDelayOwn : cfg.wrongDelay) * TICK_RATE;
    }
    t.draft = "";
    this.ask(t);
    this.publish(t, tick);
    this.changed = true;
    return right ? { correct: true, faked: t.station } : { correct: false };
  }

  /** Help of a programmer with the task they have open. Every answer is still checked. */
  assist(slot: number, tick: number): { title: string; owner: number | null } | ErrorCode {
    const t = this.tasks.find((x) => x.readers.has(slot));
    if (!t) return "no_target";
    if (t.hinted) return "used";
    t.hinted = true;
    t.retry = slot;
    t.waitUntil = 0;
    this.changed = true;
    this.publish(t, tick);
    return { title: t.title, owner: t.owner };
  }

  /** Common tasks with some progress that are not finished. */
  begun(): { id: number; station: number }[] {
    return this.tasks.filter((t) => t.owner === null && t.step > 0 && !this.done(t)).map((t) => ({ id: t.id, station: this.place(t) }));
  }

  /** Takes one step back. Finished tasks stay finished. Of the parts that were put in, one has to be found again. */
  rollback(taskId: number, tick: number): string | null {
    const t = this.tasks[taskId];
    if (!t || t.step === 0 || this.done(t)) return null;
    t.step--;
    const s = t.plan[t.step]!, lost = s.do === "part" ? this.rng.pick(s.parts) : null;
    t.brought = new Set(s.do === "part" ? s.parts.filter((p) => p !== lost) : []);
    t.hinted = false;
    t.retry = null;
    t.misses = 0;
    t.held.clear();
    t.draft = "";
    this.changed = true;
    this.ask(t);
    this.show(t, tick);
    return t.title;
  }

  /** Frees tasks whose editor does nothing. The reader stays and can take over again. */
  update(tick: number): void {
    this.lastTick = tick;
    for (const t of this.tasks) {
      for (const [s, h] of t.held) if (tick - h.tick > this.window(this.few)) { t.held.delete(s); this.changed = true; }
      if (t.editor !== null && tick - t.activeAt > matchConfig.tasks.idleEditor * TICK_RATE) {
        this.setEditor(t, null, tick);
        this.publish(t, tick);
      }
    }
  }

  private workerTopics = new Map<number, Topic>();
  setTopics(workers: readonly Worker[]): void { for (const w of workers) this.workerTopics.set(w.slot, w.topic); }

  /** For tests and the development answer display only. */
  answer(taskId: number): string { return this.tasks[taskId]!.question.answer; }

  private done(t: Task): boolean { return t.step >= t.plan.length; }

  private setEditor(t: Task, slot: number | null, tick: number): void {
    t.editor = slot;
    t.activeAt = tick;
    t.draft = "";
    this.changed = true;
  }

  private lastTick = 0;
  private publish(t: Task, tick: number | null): void {
    if (tick !== null) this.lastTick = tick;
    for (const r of t.readers) this.send(r, this.stepView(t, r, this.lastTick));
  }

  /** Copies public fields one by one, so the answer cannot slip in. */
  private stepView(t: Task, slot: number, tick: number): TaskStep {
    const q = t.question;
    return {
      taskId: t.id, step: t.step, prompt: q.prompt, code: q.code, input: q.input,
      hint: t.hinted || this.workerTopics.get(slot) === t.topic ? q.hint : null,
      editor: t.editor, draft: t.draft, waitMs: t.retry === slot ? 0 : Math.max(0, Math.round(((t.waitUntil - tick) * 1000) / TICK_RATE)),
    };
  }
}
