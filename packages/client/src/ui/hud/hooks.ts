import { useEffect, useReducer, useRef, useState, useSyncExternalStore } from "react";
import type { HudState, HudStore } from "../../game/hudStore.ts";

/** Equal when every entry is the very same. */
export function shallow<T extends object>(a: T, b: T): boolean {
  if (a === b) return true;
  const keys = Object.keys(a) as (keyof T)[];
  return keys.length === Object.keys(b).length && keys.every((k) => Object.is(a[k], b[k]));
}

/**
 * Reads a part of what the game reports. The game reports several times per second; a component is drawn again
 * only when its own part has changed. Pass `shallow` when `select` builds an object.
 */
export function useGame<T>(hud: HudStore, select: (s: HudState) => T, same: (a: T, b: T) => boolean = Object.is): T {
  const last = useRef<{ value: T } | null>(null);
  return useSyncExternalStore(hud.subscribe, () => {
    const value = select(hud.get());
    if (last.current === null || !same(last.current.value, value)) last.current = { value };
    return last.current.value;
  });
}

/** Whole seconds left until `endsAt` (`performance.now()` clock). Draws again once per second, and not at all when it is over. */
export function useSeconds(endsAt: number): number {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const left = Math.max(0, Math.ceil((endsAt - performance.now()) / 1000));
  useEffect(() => {
    if (left === 0) return;
    const t = setTimeout(redraw, Math.max(15, endsAt - performance.now() - (left - 1) * 1000 + 5));
    return () => clearTimeout(t);
  }, [endsAt, left]);
  return left;
}

/** Whole seconds since `startedAt`. */
export function useElapsed(startedAt: number): number {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const t = setInterval(redraw, 1000);
    return () => clearInterval(t);
  }, []);
  return Math.max(0, Math.floor((performance.now() - startedAt) / 1000));
}

export const clock = (s: number): string => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

/** True for `ms` after `value` has changed, so that a change can be shown. */
export function useFlash(value: unknown, ms: number, when = true): boolean {
  const before = useRef(value);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (Object.is(before.current, value)) return;
    before.current = value;
    if (!when) return;
    setOn(true);
    const t = setTimeout(() => setOn(false), ms);
    return () => clearTimeout(t);
    // `when` belongs to the change itself
  }, [value, ms]);
  return on;
}
