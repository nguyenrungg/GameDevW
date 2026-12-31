import type { ReactNode } from "react";
import type { DutyId, ItemId, ProfessionId, StationKind, SystemId, WeaponId } from "@its/shared";

/** Signs of the HUD: lines of one width on a grid of 24, in the colour of the text around them. */
const PATHS = {
  main: <path d="M12 2.5 21.500 12 12 21.500 2.500 12ZM12 7.500v5M12 15.500v1" />,
  side: <path d="m12 3 2.700 5.900 6.300.7-4.700 4.300 1.300 6.300L12 17l-5.600 3.200 1.300-6.300L3 9.600l6.300-.7Z" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 6.500V12l3.800 2.400" /></>,
  power: <path d="M13.500 2.500 5 13.500h6l-1 8 8.500-11.500h-6Z" />,
  shield: <path d="m12 2.500 8 3V12c0 4.700-3.300 7.800-8 9.500C7.300 19.800 4 16.700 4 12V5.500Z" />,
  door: <path d="M5 21.500V3h14v18.500M2.500 21.500h19M12 3v18.500M9 11v3M15 11v3" />,
  grid: <path d="M12 2.500v6M7 8.500h10v5a5 5 0 0 1-10 0ZM12 18.500v3M9 5V2.500M15 5V2.500" />,
  map: <path d="m3 5.500 6-2.500 6 2.500L21 3v15.500L15 21l-6-2.500L3 21ZM9 3v15.500M15 5.500V21" />,
  people: <><circle cx="9" cy="8" r="4" /><path d="M2 20.500c.4-4.200 3-6 7-6s6.600 1.800 7 6M15.500 4.300a4 4 0 0 1 0 7.400M18.200 15c2.300.8 3.500 2.600 3.800 5.500" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.200 9.300a2.900 2.900 0 1 1 4.300 2.600c-1 .6-1.500 1.100-1.500 2.300M12 17v.6" /></>,
  gear: <><circle cx="12" cy="12" r="3.200" /><path d="m10.300 2.500-.5 2.700-2 .9-2.300-1.500-2.400 2.400 1.500 2.300-.9 2-2.700.5v.4l2.700 2.500.9 2-1.500 2.300 2.400 2.400 2.300-1.500 2 .9.5 2.700h3.400l.5-2.700 2-.9 2.300 1.500 2.400-2.400-1.500-2.300.9-2 2.700-.5v-3.400l-2.700-.5-.9-2 1.500-2.300-2.400-2.400-2.300 1.500-2-.9-.5-2.700Z" /></>,
  list: <path d="M8.500 5.500H21M8.500 12H21M8.500 18.500H21M3 5.500h1.500M3 12h1.500M3 18.500h1.500" />,
  smile: <><circle cx="12" cy="12" r="9" /><path d="M8 14.500c1.800 2.700 6.200 2.700 8 0M8.700 9v.8M15.300 9v.8" /></>,
  send: <path d="M3 11.500 21 3l-5.500 18-4-7.500ZM11.500 13.500 21 3" />,
  health: <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z" />,
  run: <><circle cx="15" cy="4" r="1.900" /><path d="m7 9.500 4-2.500 3.500 1.500-3 5 3.500 2.500-1.500 5.500M11.500 13.500 9 17H4.500M14.500 8.500l1.700 3 3.300.5" /></>,
  fist: <path d="M5 11V7.500a1.800 1.800 0 0 1 3.500 0V6a1.800 1.800 0 0 1 3.500 0v0a1.800 1.800 0 0 1 3.500 0v1.500a1.800 1.800 0 0 1 3.500 0V14c0 4-2.500 6.500-6.500 6.500S5 18 5 14.500ZM8.500 7.500v4M12 6v5.500M15.500 7.500v4M5 14.500h6" />,
  knife: <path d="M3.500 20.500 9 15M7 13l4 4M9 11 20.500 3c0 5-3 9.500-7.500 12Z" />,
  sword: <path d="M3 21l4-4M5 13l6 6M8 14 19 3h2v2L10 16" />,
  axe: <path d="M4 21 15.500 7.500M12 4.500c4-3 8.500-1.500 9 0-.5 3-2 6.500-6 9l-5-5Z" />,
  gun: <path d="M3 7h18v4h-8l-1.500 3H9l-1.500 5.500h-4L5.500 11H3ZM17 7V5" />,
  medkit: <path d="M3 7.500h18V20H3ZM8.500 7.500V4h7v3.500M12 10.500v6.500M8.700 13.700h6.600" />,
  revive: <path d="M12 20.500C6 16.500 3 13 3 9a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1c0 4-3 7.500-9 11.500ZM5 12h4l1.500-3 2.500 5.500 1.500-2.500H19" />,
  frag: <><circle cx="11" cy="14.500" r="6.500" /><path d="M9 8V5h4v3M13 6h3.500l2.500 4M8 14.500h6M11 11.500v6" /></>,
  stun: <><circle cx="12" cy="12" r="3.500" /><path d="M12 2.500v3.500M12 18v3.500M2.500 12H6M18 12h3.500M5.300 5.300l2.400 2.400M16.300 16.300l2.400 2.400M18.700 5.300l-2.400 2.400M7.700 16.300l-2.400 2.400" /></>,
  smoke: <path d="M7 18.500a4 4 0 0 1-.5-8 5.500 5.500 0 0 1 10.700-1.200A4.700 4.700 0 0 1 17 18.500M4.500 21.500h15M9.500 15.500c1-1.300 2.500-1.300 3.300 0" />,
  code: <path d="m8 6.500-5.500 5.500L8 17.500M16 6.500l5.500 5.500-5.500 5.500M13.500 4l-3 16" />,
  link: <><circle cx="5" cy="18" r="2.500" /><circle cx="19" cy="18" r="2.500" /><circle cx="12" cy="5" r="2.500" /><path d="M10.800 7.200 6.300 15.800M13.200 7.200l4.500 8.600M7.500 18h9" /></>,
  lock: <path d="M4.500 10.500h15v11h-15ZM8 10.500V7a4 4 0 0 1 8 0v3.500M12 14.500v3" />,
  wrench: <path d="M20.500 6.500a5 5 0 0 1-6.700 5.700L6.500 19.500a2.100 2.100 0 0 1-3-3l7.300-7.300A5 5 0 0 1 16.500 2.500L13.800 5.200l1 3 3 1Z" />,
  trace: <><circle cx="10.500" cy="10.500" r="7" /><path d="m15.700 15.700 5.800 5.800M7.500 10.500h1.700l1.300-2.500 1.500 4.500 1-2h1.500" /></>,
  camera: <path d="m3 8.500 13-4 2 6.500-13 4ZM18 7l3-1 1 3.500-3 1M9 14v4H3M3 15.500v5" />,
  radar: <><path d="M12 12 18.500 5.500M12 3a9 9 0 1 0 9 9M12 7.500a4.500 4.500 0 1 0 4.500 4.500" /><circle cx="12" cy="12" r=".8" /></>,
  heal: <path d="M12 20.500C6 16.500 3 13 3 9a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1c0 4-3 7.500-9 11.500ZM12 10v6M9 13h6" />,
  copies: <><circle cx="12" cy="6" r="3" /><path d="M7 20c0-5 1.500-8 5-8s5 3 5 8ZM4.500 8.500a2 2 0 1 1 1-3.500M2 18c0-3 .7-5 2.500-5.700M19.500 8.500a2 2 0 1 0-1-3.500M22 18c0-3-.7-5-2.500-5.700" /></>,
  portal: <><ellipse cx="12" cy="12" rx="5.500" ry="9" /><path d="M2 12h13M11.500 8.500 15 12l-3.500 3.500M19.500 7v10M22 9.500v5" /></>,
  barrier: <path d="m12 2.500 8.200 4.800v9.400L12 21.500l-8.200-4.800V7.300ZM12 7l4.300 2.500v5L12 17l-4.300-2.500v-5Z" />,
  drone: <><circle cx="5" cy="6" r="2.800" /><circle cx="19" cy="6" r="2.800" /><path d="M7 8l3 2.500M17 8l-3 2.500M8.500 10.500h7V16h-7ZM12 16v4.500M10 20.500h4" /></>,
  eye: <><path d="M2 12c2.500-4.300 5.900-6.500 10-6.500S19.500 7.700 22 12c-2.500 4.300-5.900 6.500-10 6.500S4.500 16.300 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  hijack: <path d="M4 8V3.500h4.500M15.500 3.500H20V8M20 16v4.500h-4.500M8.500 20.500H4V16M12 7v10M7 12h10M9 9l6 6M15 9l-6 6" />,
  field: <><circle cx="12" cy="12" r="9" strokeDasharray="3.500 2.200" /><path d="M12 7v8M8.500 11.700 12 15.500l3.500-3.800" /></>,
  beam: <path d="M4 12h3l2-5 3.500 10L15 8.500l1.500 3.500H20M2 5.500l3 2M2 18.500l3-2M22 5.500l-3 2M22 18.500l-3-2" />,
  sabotage: <path d="M12 3 22 20.500H2ZM10.500 9.500h3.500l-2.500 3.500h2.500l-3.500 4.500" />,
  badge: <><path d="M5 3h14v18l-7-3.500L5 21Z" /><path d="m9 9.500 2.200 2.300L15.300 7.500" /></>,
  role: <><path d="M4 4.500c5 1.800 11 1.800 16 0V12c0 5-3.500 8.500-8 9.500-4.500-1-8-4.500-8-9.500Z" /><path d="M7.500 10.500c1-.9 2.200-.9 3 0M13.500 10.500c.8-.9 2-.9 3 0M8.800 15.500c2 1.300 4.400 1.300 6.400 0" /></>,
  part: <path d="M4.500 7.500h15v9h-15ZM8 7.500V4M12 7.500V4M16 7.500V4M8 20v-3.500M12 20v-3.500M16 20v-3.500M8.500 12h7" />,
  alert: <path d="M12 3 22 20.500H2ZM12 9.500V15M12 17.300v.7" />,
  check: <path d="m4 12.500 5 5L20 6.500" />,
  fold: <path d="m6 14.500 6-6 6 6" />,
  skull: <path d="M12 2.500c5 0 8.500 3.300 8.500 8 0 2.800-1.200 4.800-3.500 6.200v4.800H7v-4.800c-2.300-1.400-3.500-3.400-3.500-6.200 0-4.700 3.500-8 8.500-8ZM8 10.500h2v2H8ZM14 10.500h2v2h-2ZM10.500 21.500v-3M13.500 21.500v-3" />,
  // The eight functional roles.
  dutyMedic: <path d="m14 3 7 7M16.500 7.500 7.500 16.500l-3-3 9-9ZM5.800 15.200 3 21l5.800-2.800M10.500 8.500l1.500 1.500M8 11l1.500 1.500M17.500 14v6M14.500 17h6" />,
  dutyGuard: <><path d="m12 2.500 8.500 3.200V12c0 4.800-3.500 8-8.500 9.500C7 20 3.500 16.800 3.500 12V5.700Z" /><circle cx="12" cy="9.300" r="2.300" /><path d="M7.800 16.200c.4-2.500 1.900-3.700 4.200-3.700s3.800 1.200 4.200 3.700" /></>,
  dutyScout: <path d="M9.500 4h5l1 7.500 5 2.500v4H9ZM9.500 14.500h4M2.500 6.500H7M1.500 11h5M3.500 15.500h3" />,
  dutyHunter: <><circle cx="12" cy="12" r="7.500" /><path d="M12 1.500v6M12 16.500v6M1.500 12h6M16.500 12h6" /><circle cx="12" cy="12" r="1" /></>,
  dutySupply: <path d="M3 9 12 4.500 21 9v9l-9 4-9-4ZM3 9l9 4 9-4M12 13v9M7.500 6.700l9 4.300v3.500" />,
  dutyTough: <><path d="M10.500 19.500C5.500 15.800 3 12.700 3 9a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 .8" /><circle cx="17" cy="16.500" r="5" /><path d="M17 13.800v2.900l2 1.300" /></>,
  dutySpeaker: <path d="M3 9.500v5h3.500L16 19V5L6.500 9.500ZM7 14.500l1.500 6h3L10 16.200M19 9.500a4 4 0 0 1 0 5M21 6.500a8 8 0 0 1 0 11" />,
  dutyDetective: <><circle cx="10" cy="10" r="7.500" /><path d="m15.500 15.500 6 6" /><circle cx="10" cy="8" r="2" /><path d="M6.300 14c.4-2 1.700-3 3.700-3s3.300 1 3.700 3" /></>,
} satisfies Record<string, ReactNode>;

export type HudIcon = keyof typeof PATHS;
export const Sign = ({ name }: { name: HudIcon }) => <svg className="sign" viewBox="0 0 24 24" aria-hidden="true">{PATHS[name]}</svg>;

export const STATION_ICON: Record<StationKind, HudIcon> = { computer: "code", analysis: "trace", rack: "grid", network: "link", power: "power", panel: "lock", camera: "camera", research: "radar", supply: "dutySupply", bench: "wrench" };
export const SYSTEM_ICON: Record<SystemId, HudIcon> = { power: "grid", security: "shield", network: "link", camera: "camera", stations: "gear" };
export const SKILL_ICON: Record<ProfessionId, HudIcon> = { programmer: "code", network: "link", security: "lock", technician: "wrench", analyst: "trace", operator: "camera", researcher: "radar", support: "heal" };
export const DUTY_ICON: Record<DutyId, HudIcon> = { medic: "dutyMedic", guard: "dutyGuard", scout: "dutyScout", hunter: "dutyHunter", supply: "dutySupply", tough: "dutyTough", speaker: "dutySpeaker", detective: "dutyDetective" };
export const AWAKENED_ICON: Record<ProfessionId, HudIcon> = { programmer: "copies", network: "portal", security: "barrier", technician: "drone", analyst: "eye", operator: "hijack", researcher: "field", support: "beam" };
export const WEAPON_ICON: Record<WeaponId, HudIcon> = { knife: "knife", sword: "sword", axe: "axe", gun: "gun" };
export const ITEM_ICON: Record<ItemId, HudIcon> = { medkit: "medkit", reviveKit: "revive", frag: "frag", stun: "stun", smoke: "smoke" };
