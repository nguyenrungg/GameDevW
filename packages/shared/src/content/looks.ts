/** Characters a player can choose, in the order of the selection screen. Only for the eye: no rule may ever read this. */
export const lookIds = ["default", "snow", "kitty", "sunny", "hooded", "ruby", "neko", "comet"] as const;
export type LookId = (typeof lookIds)[number];
