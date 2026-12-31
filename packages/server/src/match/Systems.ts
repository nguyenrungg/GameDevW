import { TICK_RATE, matchConfig as cfg, systemIds, systemOf, type GameMap, type SystemId, type SystemStatus } from "@its/shared";

/** What the state of the building follows from. */
export interface SystemsHost {
  readonly map: GameMap;
  tick(): number;
  broken(station: number): boolean;
  offline(station: number): boolean;
  unstable(station: number): boolean;
  /** Someone is working on it right now. */
  mending(station: number): boolean;
  /** Cut off by hand, so that it can be mended. */
  severed(station: number): boolean;
  blackout(): boolean;
}

/** The five systems on everyone's screen. Follows from what can be seen of the devices, and says nothing about who did it. */
export class Systems {
  readonly now = Object.fromEntries(systemIds.map((s) => [s, "normal"])) as Record<SystemId, SystemStatus>;
  private readonly restored = new Map<SystemId, number>();
  private readonly host: SystemsHost;
  constructor(host: SystemsHost) { this.host = host; }

  /** Returns whether anything changed. */
  update(): boolean {
    const { host } = this;
    let changed = false;
    for (const id of systemIds) {
      const own = host.map.stations.filter((s) => systemOf[s.kind] === id).map((s) => s.id), was = this.now[id];
      const hurt = own.filter((s) => host.broken(s)), cut = id === "network" ? host.map.stations.map((s) => s.id).filter((s) => host.offline(s)) : [], severed = cut.some((s) => host.severed(s));
      const status: SystemStatus = [...hurt, ...cut].some((s) => host.mending(s)) ? "repairing" : hurt.length || severed ? "sabotaged"
        : cut.length || own.some((s) => host.unstable(s)) || (id === "power" && host.blackout()) ? "fault" : "normal";
      if (status === "normal" && was !== "normal" && was !== "restored") this.restored.set(id, host.tick() + cfg.restoredFor * TICK_RATE);
      const next = status === "normal" && host.tick() < (this.restored.get(id) ?? 0) ? "restored" : status;
      if (next !== was) { this.now[id] = next; changed = true; }
    }
    return changed;
  }
}
