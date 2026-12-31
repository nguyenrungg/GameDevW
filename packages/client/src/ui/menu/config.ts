/** Everything about the menu that a designer may want to change without touching components. */
export const menuConfig = {
  /** Drawn with our own letters when they all exist (see GameLogo.tsx), otherwise with the font of the page. */
  title: ["IT", "SURVIVAL"],
  tagline: "Sống sót - Hợp tác - Chiến thắng!",
  version: "v0.1.0",
  /** Shown until the player picks a name. Not used for people who come through an invitation, or everyone would be called the same. */
  defaultName: "NguyenRung",
} as const;

export type SoonId = "missions" | "rank" | "inventory" | "achievements" | "currency" | "community" | "rewards";

/** Parts that do not exist yet. `plan` says what the design document intends, never what the player "has". */
export const SOON: Record<SoonId, { title: string; plan: string; now?: string }> = {
  missions: { title: "Nhiệm vụ", plan: "Nhiệm vụ dài hạn ngoài trận đấu chưa có trong trò chơi.", now: "Trong trận, giữ Tab để xem nhiệm vụ chính, phụ và cá nhân của bạn." },
  rank: { title: "Rank", plan: "Rank sẽ tăng hoặc giảm theo kết quả trận và không reset theo mùa. Hiện chưa có tài khoản nên mọi người đều chưa xếp hạng." },
  inventory: { title: "Kho đồ", plan: "Nơi cất trang phục, phụ kiện, skin vũ khí và biểu cảm. Tất cả chỉ để làm đẹp, không giúp mạnh hơn.", now: "Vũ khí và vật phẩm được nhặt ngay trong trận." },
  achievements: { title: "Thành tựu", plan: "Thành tựu sẽ được ghi vào hồ sơ khi có tài khoản." },
  currency: { title: "Tiền trong game", plan: "Tiền chỉ dùng để mua đồ làm đẹp. Trò chơi sẽ không bán sức mạnh.", now: "Bạn chưa có ví, nên ở đây không hiện số dư." },
  community: { title: "Cộng đồng", plan: "Chưa có kênh cộng đồng chính thức. Khi có, liên kết sẽ xuất hiện ở đây.", now: "Bạn có thể rủ bạn bè bằng liên kết mời trong phòng." },
  rewards: { title: "Phần thưởng", plan: "Phần thưởng sẽ mở cùng với tài khoản và tiền trong game." },
};

/** From the design document, section 13. */
export const RANKS: [name: string, from: number][] = [["Đồng", 0], ["Bạc", 500], ["Vàng", 1000], ["Bạch Kim", 1500], ["Kim Cương", 2000], ["Cao Thủ", 3000], ["Thách Đấu", 4500]];

/** Real changes in the game, newest first. The first one fills the banner while there is no event. */
export const NEWS: { title: string; short: string; body: string[] }[] = [
  { title: "Kernel Panic đã thoát ra", short: "Cẩm nang đối đầu Boss", body: [
    "Gián điệp phá phòng giam để thả Boss. Xong mọi nhiệm vụ chính trước lúc đó thì phe thường thắng; Boss thoát rồi thì phải hạ nó.",
    "Giáp của Boss yếu dần theo số nhiệm vụ chính đã xong. Khi máu còn 60% và 30%, Boss nhanh hơn và có đòn mới.",
    "Ngồi xuống để đi không tiếng động. Lựu choáng giữ Boss đứng yên vài giây.",
  ] },
  { title: "Bảy khu vực mới", short: "Bản đồ văn phòng được dựng lại", body: ["Sảnh, văn phòng, phòng họp, hành lang, phòng thí nghiệm, phòng máy chủ và kho đều có mô hình và ánh sáng riêng, kể cả lúc mất điện."] },
  { title: "Âm thanh 3D", short: "Nghe được hướng của bước chân", body: ["Tiếng bước chân, súng và tiếng Boss phát ra từ đúng vị trí của chúng. Hãy đeo tai nghe."] },
];
