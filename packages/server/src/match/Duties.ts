import { duties, dutyIds, matchConfig, type DutyId, type DutyState, type Rng, type Vec3 } from "@its/shared";
import type { AwakeningUser } from "./Awakening.ts";

const cfg = matchConfig.duties;

/** `id` is null only where a test wants none. `charges`: uses left of the one that needs a key. */
export interface Duty { id: DutyId | null; charges: number }
export interface DutyUser extends AwakeningUser { duty: Duty; revivedAt: number }

/** Three different ones to choose from in the hall, at least one for each half of the match. The order tells nothing. */
export function dealDuties(rng: Rng): DutyId[] {
  const early = rng.pick(dutyIds.filter((d) => duties[d].best === "early")), late = rng.pick(dutyIds.filter((d) => duties[d].best === "late"));
  const rest = rng.shuffle(dutyIds.filter((d) => d !== early && d !== late)).slice(0, cfg.offered - 2);
  return rng.shuffle([early, late, ...rest]);
}

/**
 * Functional roles in a match. Each was chosen in the hall, before the sides were dealt, and stays. This class answers how much each effect is
 * worth, to a crew member as to a spy; health, damage and movement stay with the match. A duty is sent to its owner only.
 */
export class Duties {
  private readonly users: () => Iterable<DutyUser>;

  constructor(users: () => Iterable<DutyUser>) { this.users = users; }

  /** Fresh for a new match, with all its uses. */
  begin(id: DutyId | null): Duty { return { id, charges: id === "detective" ? cfg.detective.uses : 0 }; }

  stateFor(u: DutyUser): DutyState { return { ...u.duty }; }

  // --- what each one is worth -----------------------------------------------------------------------------------

  /** The kit is quicker still. The two do not add up. */
  reviveTime(u: DutyUser, kit: boolean): number {
    const own = u.duty.id === "medic" ? cfg.medic.reviveTime : matchConfig.reviveTime;
    return kit ? Math.min(own, matchConfig.reviveTimeWithKit) : own;
  }
  revivedHp(by: DutyUser): number { return by.duty.id === "medic" ? cfg.medic.revivedHp : matchConfig.revivedHp; }
  downedTime(u: DutyUser): number { return u.duty.id === "tough" ? cfg.tough.downedTime : matchConfig.downedTime; }
  medkit(u: DutyUser): number { return matchConfig.medkitHp + (u.duty.id === "supply" ? cfg.supply.medkit : 0); }
  sprintNoise(u: DutyUser): number { return matchConfig.boss.noise.sprint * (u.duty.id === "scout" ? cfg.scout.noise : 1); }
  endurance(u: DutyUser): number { return u.duty.id === "scout" ? cfg.scout.endurance : 1; }
  meetings(u: DutyUser): number { return u.duty.id === "speaker" ? cfg.speaker.meetings : matchConfig.meeting.each; }

  /** Share of the damage that is left at `at` with a guard of that side near. Two guards are no better than one, and nobody guards themself. */
  guarded(at: Vec3, side: "crew" | "awakened", self: DutyUser | null): number {
    for (const g of this.users()) {
      if (g === self || g.duty.id !== "guard" || g.status !== "alive" || (g.awake !== null) !== (side === "awakened")) continue;
      const p = g.state.pos;
      if (Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z) <= cfg.guard.range) return 1 - cfg.guard.block;
    }
    return 1;
  }

  /** Factor on the damage of a hunter against something that cannot defend itself just now. */
  hunts(by: DutyUser, open: boolean): number { return open && by.duty.id === "hunter" ? 1 + cfg.hunter.bonus : 1; }
}
