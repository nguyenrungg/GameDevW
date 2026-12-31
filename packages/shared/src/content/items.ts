/** Weapons fill the main slot, items the second slot (GDD section 10). Balance values are starting points. */
export interface WeaponDef {
  name: string;
  kind: "melee" | "gun";
  damage: number;
  cooldown: number;
  range: number;
  /** Full swing angle in radians; 0 for guns. */
  arc: number;
  /** Shots in a new weapon; 0 means unlimited use. */
  ammo: number;
}

export const weapons = {
  knife: { name: "Dao", kind: "melee", damage: 16, cooldown: 0.35, range: 1.6, arc: 1.4, ammo: 0 },
  sword: { name: "Kiếm", kind: "melee", damage: 30, cooldown: 0.65, range: 2.2, arc: 2, ammo: 0 },
  axe: { name: "Rìu", kind: "melee", damage: 48, cooldown: 1.1, range: 2, arc: 1.6, ammo: 0 },
  gun: { name: "Súng", kind: "gun", damage: 18, cooldown: 0.35, range: 40, arc: 0, ammo: 30 },
} as const satisfies Record<string, WeaponDef>;
export type WeaponId = keyof typeof weapons;
export const weaponIds = Object.keys(weapons) as WeaponId[];

export const items = {
  medkit: { name: "Hộp cứu thương", about: "Hồi máu cho đồng đội trước mặt, hoặc cho mình" },
  reviveKit: { name: "Bộ sơ cứu", about: "Tự dùng khi cứu đồng đội: cứu nhanh hơn" },
  frag: { name: "Lựu đạn", about: "Ném, nổ gây sát thương" },
  stun: { name: "Lựu choáng", about: "Ném, làm Boss choáng" },
  smoke: { name: "Lựu khói", about: "Ném, khói che mắt Boss" },
} as const;
export type ItemId = keyof typeof items;
export const itemIds = Object.keys(items) as ItemId[];

/** Parts for repairs. They are carried besides weapon and item, one at a time, and do nothing by themselves. */
export const parts = {
  ram: { name: "Thanh RAM" }, disk: { name: "Ổ cứng" }, fan: { name: "Quạt tản nhiệt" }, cable: { name: "Cuộn cáp mạng" }, cell: { name: "Pin dự phòng" }, board: { name: "Bo mạch" },
} as const;
export type PartId = keyof typeof parts;
export const partIds = Object.keys(parts) as PartId[];

export type LootId = WeaponId | ItemId | PartId;
export const isWeapon = (id: LootId): id is WeaponId => id in weapons;
export const isPart = (id: LootId): id is PartId => id in parts;
export const lootName = (id: LootId): string => (isWeapon(id) ? weapons[id].name : isPart(id) ? parts[id].name : items[id].name);
