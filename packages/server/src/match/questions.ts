import { parts, type Difficulty, type PartId, type Rng, type TaskInput, type Topic } from "@its/shared";

/** Repairs by hand. Any of them can be the step of a task. */
export type Fix = "wires" | "load" | "tune";

/** A question with its answer. Stays on the server; only the public part is copied into a `TaskStep`. */
export interface Question {
  prompt: string;
  code: string | null;
  input: TaskInput;
  hint: string;
  /** The right answer, or one of them when `check` decides. */
  answer: string;
  check?: (answer: string) => boolean;
}

export type Make = (rng: Rng, level: 0 | 1 | 2) => Question;

export function choice(rng: Rng, prompt: string, code: string | null, right: string, wrong: readonly string[], hint: string): Question {
  const others = rng.shuffle([...new Set(wrong)].filter((w) => w !== right)).slice(0, 3);
  const options = rng.shuffle([right, ...others]);
  return { prompt, code, input: { type: "choice", options }, hint, answer: String(options.indexOf(right)) };
}
const number = (prompt: string, code: string | null, answer: number, hint: string): Question =>
  ({ prompt, code, input: { type: "number" }, hint, answer: String(answer) });
export function order(rng: Rng, prompt: string, right: readonly string[], hint: string): Question {
  let items = rng.shuffle(right);
  while (items.every((x, i) => x === right[i])) items = rng.shuffle(right);
  return { prompt, code: null, input: { type: "order", items }, hint, answer: right.map((x) => items.indexOf(x)).join(",") };
}

const loopResult: Make = (rng, level) => {
  const n = rng.int(4, 5 + level * 2), k = rng.int(2, 3 + level);
  if (level === 0) {
    let s = 0;
    for (let i = 1; i <= n; i++) s += i * k;
    return number("Chương trình in ra số nào?", `let s = 0;\nfor (let i = 1; i <= ${n}; i++) {\n  s += i * ${k};\n}\nconsole.log(s);`, s, `Tổng 1 đến ${n} rồi nhân ${k}.`);
  }
  let s = 0;
  for (let i = 0; i < n; i++) s = i % 2 === 0 ? s + k : s * 2 - i;
  return number("Chương trình in ra số nào?", `let s = 0;\nfor (let i = 0; i < ${n}; i++) {\n  if (i % 2 === 0) s += ${k};\n  else s = s * 2 - i;\n}\nconsole.log(s);`, s, "Ghi lại giá trị s sau từng vòng lặp. i bắt đầu từ 0.");
};

export const bugs = [
  { about: "tính tổng mảng", lines: ["function sum(a) {", "  let total = 0;", "  for (let i = 0; i <= a.length; i++)", "    total += a[i];", "  return total;", "}"], bad: 2, hint: "Vòng lặp chạy thừa một lần." },
  { about: "tìm số lớn nhất, kể cả khi mọi số đều âm", lines: ["function max(a) {", "  let best = 0;", "  for (const x of a)", "    if (x > best) best = x;", "  return best;", "}"], bad: 1, hint: "Thử với mảng [-3, -1]." },
  { about: "đếm số chẵn", lines: ["function countEven(a) {", "  let n = 0;", "  for (const x of a)", "    if (x % 2 === 1) n++;", "  return n;", "}"], bad: 3, hint: "Số chẵn chia 2 dư mấy?" },
  { about: "tìm kiếm nhị phân", lines: ["let lo = 0, hi = a.length - 1;", "while (lo <= hi) {", "  const mid = (lo + hi) >> 1;", "  if (a[mid] === x) return mid;", "  if (a[mid] < x) lo = mid;", "  else hi = mid - 1;", "}"], bad: 4, hint: "Dòng nào có thể làm vòng lặp không bao giờ dừng?" },
  { about: "đảo ngược chuỗi s", lines: ["let out = \"\";", "for (let i = s.length; i >= 0; i--)", "  out += s[i];", "return out;"], bad: 1, hint: "Ký tự cuối nằm ở vị trí nào?" },
  { about: "tính trung bình cộng", lines: ["function avg(a) {", "  let t = 0;", "  for (const x of a) t += x;", "  return t / 2;", "}"], bad: 3, hint: "Phải chia cho số phần tử." },
  { about: "kiểm tra mảng a có chứa x", lines: ["for (const y of a) {", "  if (y === x) return true;", "  else return false;", "}", "return false;"], bad: 2, hint: "Chuyện gì xảy ra nếu phần tử đầu tiên không khớp?" },
  { about: "tính giai thừa", lines: ["function fact(n) {", "  if (n === 0) return 0;", "  return n * fact(n - 1);", "}"], bad: 1, hint: "0! bằng bao nhiêu?" },
];
const findBug: Make = (rng, level) => {
  const b = rng.pick(level === 0 ? bugs.slice(0, 3) : bugs);
  const code = b.lines.map((l, i) => `${i + 1}  ${l}`).join("\n");
  const label = (i: number) => `Dòng ${i + 1}`;
  return choice(rng, `Đoạn mã cần ${b.about}. Dòng nào sai?`, code, label(b.bad), b.lines.map((_, i) => label(i)), b.hint);
};

const arrayResult: Make = (rng, level) => {
  const a = Array.from({ length: 4 + level }, () => rng.int(1, 12)), t = rng.int(3, 8), k = rng.int(2, 3);
  if (level === 0) return number("Chương trình in ra số nào?", `const a = [${a.join(", ")}];\nlet n = 0;\nfor (const x of a)\n  if (x > ${t}) n++;\nconsole.log(n);`, a.filter((x) => x > t).length, `Đếm các số lớn hơn ${t}.`);
  return number("Chương trình in ra số nào?", `const a = [${a.join(", ")}];\nconst b = a\n  .filter(x => x > ${t})\n  .map(x => x * ${k});\nconsole.log(b.reduce((s, x) => s + x, 0));`,
    a.filter((x) => x > t).reduce((s, x) => s + x * k, 0), `Cộng các số lớn hơn ${t}, rồi nhân ${k}.`);
};

const ip = (n: number) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join(".");
const subnet: Make = (rng, level) => {
  const prefix = level === 0 ? 24 : level === 1 ? rng.int(25, 27) : rng.int(28, 30);
  const size = 2 ** (32 - prefix);
  const base = ((10 << 24) | (rng.int(0, 50) << 16) | (rng.int(1, 250) << 8)) >>> 0;
  const host = base + rng.int(1, 254);
  if (rng.next() < 0.5) return number(`Mạng /${prefix} có bao nhiêu địa chỉ dùng được cho máy trạm?`, null, size - 2, "2 mũ (32 trừ tiền tố), rồi trừ địa chỉ mạng và địa chỉ quảng bá.");
  const net = host - (host % size);
  return choice(rng, `Máy ${ip(host)}/${prefix} thuộc mạng nào?`, null, ip(net),
    [ip(net + size), ip(net + size / 2), ip(net + 1), ip(host), ip(net + size - 1), ip(Math.max(base, net - size))], `Mỗi mạng /${prefix} gồm ${size} địa chỉ liên tiếp.`);
};

const portMatch: Make = (rng) => {
  const list: [string, string][] = [["HTTPS", "443"], ["SSH", "22"], ["DNS", "53"], ["PostgreSQL", "5432"], ["HTTP", "80"], ["RDP", "3389"], ["SMTP", "25"]];
  const [name, port] = rng.pick(list);
  return choice(rng, `Tường lửa đang chặn ${name}. Cần mở cổng mặc định nào?`, null, port, list.map((l) => l[1]), "Nghĩ tới cổng chuẩn của giao thức.");
};

const duplicateIp: Make = (rng, level) => {
  const names = rng.shuffle(["Lễ tân", "Kế toán", "Máy in", "Camera 2", "Kho", "Phòng họp", "Máy chủ web"]).slice(0, 4 + level);
  const hosts = rng.shuffle(Array.from({ length: 40 }, (_, i) => 10 + i)).slice(0, names.length - 1);
  const twice = hosts[0]!, list = rng.shuffle([...hosts, twice]), full = (h: number) => `192.168.1.${h}`;
  return choice(rng, "Địa chỉ nào đang bị hai máy dùng trùng?", names.map((n, i) => `${full(list[i]!)}  ${n}`).join("\n"), full(twice), hosts.map(full), "Tìm địa chỉ xuất hiện hai lần.");
};

const checkUpwards: Make = (rng, level) => {
  const s = ["Dây cáp và đèn cổng mạng", "Địa chỉ IP của máy", "Kết nối tới gateway", "Phân giải tên miền (DNS)", "Ứng dụng"];
  return order(rng, "Máy không vào được mạng. Xếp thứ tự kiểm tra từ phần cứng lên ứng dụng.", level === 0 ? s.slice(0, 4) : s, "Đi từ dưới lên: dây, địa chỉ, đường ra, tên miền.");
};

const bruteForce: Make = (rng, level) => {
  const ips = Array.from({ length: 3 + level }, (_, i) => `10.0.${rng.int(0, 9)}.${20 + i * 30 + rng.int(0, 20)}`);
  const bad = rng.pick(ips);
  const lines: string[] = [];
  for (const a of ips) {
    const fails = a === bad ? 4 + level : rng.int(1, 2 + level);
    for (let i = 0; i < fails; i++) lines.push(`${a}  đăng nhập sai`);
    if (a !== bad || rng.next() < 0.3) lines.push(`${a}  đăng nhập đúng`);
  }
  return choice(rng, "Địa chỉ nào có dấu hiệu dò mật khẩu?", rng.shuffle(lines).join("\n"), bad, ips, "Đếm số lần đăng nhập sai của từng địa chỉ.");
};

const leastPrivilege: Make = (rng) => {
  const c = rng.pick([
    { who: "Kế toán chỉ cần xem báo cáo", right: "Chỉ đọc thư mục Báo cáo" },
    { who: "Dịch vụ sao lưu cần chép dữ liệu ra ngoài", right: "Chỉ đọc toàn bộ dữ liệu" },
    { who: "Thực tập sinh cần sửa tài liệu dự án A", right: "Đọc và ghi thư mục Dự án A" },
  ]);
  return choice(rng, `${c.who}. Cấp quyền nào là đủ và an toàn nhất?`, null, c.right,
    ["Quản trị hệ thống", "Đọc và ghi toàn bộ dữ liệu", "Dùng chung tài khoản của trưởng phòng"], "Cấp đúng quyền cần dùng, không hơn.");
};

const phishing: Make = (rng) => {
  const fake = rng.pick(["https://congty.example.dang-nhap.test", "https://c0ngty.example/dang-nhap", "https://congty-example.test/ho-tro"]);
  return choice(rng, "Trang thật của công ty là congty.example. Đường dẫn nào giả mạo?", null, fake,
    ["https://congty.example/dang-nhap", "https://mail.congty.example", "https://ho-tro.congty.example/giup-do"], "Đọc tên miền từ phải sang trái, ngay trước dấu gạch chéo đầu tiên.");
};

const firewall: Make = (rng, level) => {
  const ports = rng.shuffle([22, 25, 53, 80, 443, 3389]).slice(0, 3 + level), port = rng.pick(ports.slice(1));
  const rules = ports.map((p) => `${rng.pick(["CHẶN", "CHO PHÉP"])} cổng ${p}`);
  if (level > 0) rules.push(`${rng.pick(["CHẶN", "CHO PHÉP"])} cổng ${port}`); // too late to count
  rules.push("CHẶN mọi cổng");
  const label = (i: number) => `Quy tắc ${i + 1}`;
  return choice(rng, `Tường lửa xét từ trên xuống và dừng ở quy tắc khớp đầu tiên. Gói tin tới cổng ${port} dùng quy tắc nào?`, rules.map((r, i) => `${i + 1}  ${r}`).join("\n"),
    label(ports.indexOf(port)), rules.map((_, i) => label(i)), "Quy tắc nằm dưới không còn được xét tới.");
};

const repairOrder: Make = (rng, level) => {
  const c = rng.pick([
    { t: "thay ổ cứng máy trạm", s: ["Sao lưu dữ liệu", "Tắt máy và rút điện", "Thay ổ cứng", "Bật máy, kiểm tra BIOS nhận ổ", "Khôi phục dữ liệu"] },
    { t: "lắp máy tính", s: ["Gắn CPU vào bo mạch", "Bôi keo và lắp tản nhiệt", "Đặt bo mạch vào thùng máy", "Cắm dây nguồn", "Bật máy kiểm tra"] },
    { t: "xử lý máy không lên nguồn", s: ["Kiểm tra ổ điện", "Kiểm tra dây nguồn", "Thử bộ nguồn khác", "Thay bo mạch"] },
  ]);
  return order(rng, `Sắp xếp các bước ${c.t}.`, level === 0 ? c.s.slice(0, 4) : c.s, "Bắt đầu từ việc an toàn và đơn giản nhất.");
};

const raid: Make = (rng, level) => {
  const size = rng.pick([1, 2, 4]), disks = rng.int(3, 4 + level);
  const type = rng.pick(level === 0 ? [0, 1] as const : [5, 6] as const);
  const n = type === 6 ? disks + 1 : type === 1 ? 2 : disks;
  const usable = type === 0 ? n : type === 1 ? 1 : type === 5 ? n - 1 : n - 2;
  return number(`${n} ổ ${size} TB chạy RAID ${type}. Dung lượng dùng được là bao nhiêu TB?`, null, usable * size,
    ["RAID 0 dùng hết các ổ.", "RAID 1 là bản sao.", "", "", "", "RAID 5 mất dung lượng một ổ.", "RAID 6 mất dung lượng hai ổ."][type]!);
};

const powerSupply: Make = (rng, level) => {
  const cpu = rng.int(6, 12) * 10, card = rng.int(10, 25) * 10, rest = rng.int(4, 9) * 10, sizes = [350, 450, 550, 650, 750];
  const need = (cpu + card + rest) * (level === 0 ? 1 : 1.25);
  return choice(rng, level === 0 ? "Bộ nguồn nhỏ nhất nào đủ cho máy này?" : "Bộ nguồn nhỏ nhất nào đủ cho máy này và còn dư ít nhất 25%?", `CPU: ${cpu} W\nCard đồ họa: ${card} W\nPhần còn lại: ${rest} W`,
    `${sizes.find((s) => s >= need)!} W`, sizes.map((s) => `${s} W`), level === 0 ? "Cộng công suất rồi chọn mức vừa đủ." : "Cộng công suất rồi nhân 1,25.");
};

const partSymptom: Make = (rng) => {
  const list = [
    ["Bật máy thì quạt quay, không lên hình và kêu bíp lặp lại", "Tháo ra và cắm lại RAM"],
    ["Đồng hồ trong máy sai mỗi lần rút điện", "Thay pin CMOS"],
    ["Ổ đĩa kêu lạch cạch và chép tệp rất chậm", "Sao lưu rồi thay ổ cứng"],
    ["Máy nóng nhanh, quạt CPU đứng yên", "Thay quạt tản nhiệt"],
    ["Đèn cổng mạng chỉ sáng khi giữ chặt đầu dây", "Bấm lại hoặc thay cáp mạng"],
  ] as const;
  const [what, fix] = rng.pick(list);
  return choice(rng, `${what}. Nên làm gì?`, null, fix, list.map((l) => l[1]), "Chọn bộ phận gây ra đúng triệu chứng này.");
};

const table: Make = (rng, level) => {
  const names = rng.shuffle(["Hà Nội", "Đà Nẵng", "Huế", "Cần Thơ", "Đà Lạt"]).slice(0, 3 + level);
  const rows = names.map((name) => ({ name, sales: rng.int(20, 99), cost: rng.int(5, 19) }));
  if (level === 0) {
    const v = rows.map((r) => r.sales);
    return number("Tổng doanh thu là bao nhiêu?", rows.map((r) => `${r.name}: ${r.sales}`).join("\n"), v.reduce((a, b) => a + b, 0), "Cộng tất cả các dòng.");
  }
  const best = Math.max(...rows.map((r) => r.sales - r.cost));
  const winners = rows.filter((r) => r.sales - r.cost === best);
  if (winners.length > 1) winners[0]!.sales++;
  return choice(rng, "Chi nhánh nào lãi nhiều nhất?", rows.map((r) => `${r.name}: thu ${r.sales}, chi ${r.cost}`).join("\n"), winners[0]!.name, names, "Lãi bằng thu trừ chi.");
};

const median: Make = (rng, level) => {
  const v = Array.from({ length: 5 + level * 2 }, () => rng.int(1, 40));
  return number("Trung vị của dãy số là bao nhiêu?", v.join("  "), [...v].sort((a, b) => a - b)[v.length >> 1]!, "Sắp xếp tăng dần rồi lấy số ở giữa.");
};

const query: Make = (rng, level) => {
  const rows = Array.from({ length: 4 + level }, () => ({ sum: rng.int(1, 9) * 10 + 5, done: rng.next() < 0.6 })), min = rng.int(2, 6) * 10;
  const text = rows.map((r, i) => `${i + 1} | ${r.sum} | ${r.done ? "xong" : "chờ"}`).join("\n");
  return number("Câu truy vấn trả về số nào?", `ma | tien | tinh_trang\n${text}\n\nSELECT COUNT(*) FROM don_hang\nWHERE tien > ${min}${level === 0 ? "" : "\n  AND tinh_trang = 'xong'"};`,
    rows.filter((r) => r.sum > min && (level === 0 || r.done)).length, level === 0 ? `Đếm các dòng có tiền lớn hơn ${min}.` : "Một dòng phải thỏa cả hai điều kiện.");
};

const outlier: Make = (rng, level) => {
  const base = rng.int(20, 60), v = rng.shuffle(Array.from({ length: 9 }, (_, i) => base + i)).slice(0, 5 + level), odd = base + rng.pick([-14, 25]);
  return choice(rng, "Cảm biến ghi các số đo sau. Số nào có khả năng là lỗi?", rng.shuffle([...v, odd]).join("  "), String(odd), v.map(String), "Tìm số nằm xa hẳn các số còn lại.");
};

const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const downtime: Make = (rng, level) => {
  let at = rng.int(80, 100) * 5, sum = 0;
  const lines: string[] = [];
  for (let i = 0; i <= level; i++) { const off = rng.int(3, 15) * 5; lines.push(`${clock(at)}  mất kết nối`, `${clock(at + off)}  hoạt động lại`); sum += off; at += off + rng.int(5, 20) * 5; }
  return number("Máy chủ đã ngừng tổng cộng bao nhiêu phút?", lines.join("\n"), sum, "Lấy giờ hoạt động lại trừ giờ mất kết nối, rồi cộng các lần.");
};

const spike: Make = (rng, level) => {
  const n = 4 + level, first = rng.int(8, 14), jump = rng.int(1, n - 1), v = [rng.int(20, 40)];
  for (let i = 1; i < n; i++) v.push(v[i - 1]! + (i === jump ? rng.int(25, 35) : rng.int(-8, 15)));
  return choice(rng, "Lượng truy cập tăng mạnh nhất vào giờ nào, so với giờ ngay trước?", v.map((x, i) => `${first + i} giờ: ${x}`).join("\n"), `${first + jump} giờ`, v.slice(1).map((_, i) => `${first + i + 1} giờ`), "Tính chênh lệch giữa từng cặp giờ liền nhau.");
};

const alarm: Make = (rng, level) => {
  const names = ["CPU", "Bộ nhớ", "Ổ đĩa", "Mạng", "Nhiệt độ"].slice(0, 3 + level);
  const bad = rng.int(0, names.length - 1);
  const lines = names.map((n, i) => { const limit = rng.int(60, 90); return `${n}: ${i === bad ? limit + rng.int(1, 8) : limit - rng.int(1, 12)}% (ngưỡng ${limit}%)`; });
  return choice(rng, "Chỉ số nào đã vượt ngưỡng cảnh báo?", lines.join("\n"), names[bad]!, names, "So từng giá trị với ngưỡng của chính nó.");
};

const cameraGap: Make = (rng, level) => {
  const step = rng.pick([5, 10]), count = 5 + level;
  const start = rng.int(8, 20) * 60;
  const gap = rng.int(1, count - 2);
  const time = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const all = Array.from({ length: count }, (_, i) => start + i * step);
  return choice(rng, `Camera chụp mỗi ${step} phút. Ảnh lúc nào bị thiếu?`, all.filter((_, i) => i !== gap).map(time).join("\n"), time(all[gap]!),
    [...all.map(time), time(start + count * step)].filter((t) => t !== time(all[gap]!)).slice(-4), `Các mốc phải cách nhau ${step} phút.`);
};

const sequence: Make = (rng, level) => {
  const a = rng.int(1, 6), d = rng.int(2, 6);
  const next = level === 0 ? (x: number) => x + d : level === 1 ? (x: number) => x * 2 + d : null;
  const v = [a];
  if (next) while (v.length < 5) v.push(next(v.at(-1)!));
  else { v.push(a + d); while (v.length < 6) v.push(v.at(-1)! + v.at(-2)!); }
  return number("Mẫu dữ liệu tiếp tục bằng số nào?", `${v.slice(0, -1).join("  ")}  ?`, v.at(-1)!, level === 0 ? "Khoảng cách không đổi." : level === 1 ? "Nhân đôi rồi cộng thêm một số không đổi." : "Mỗi số là tổng hai số trước.");
};

const cipher: Make = (rng, level) => {
  const words = ["BOSS", "MANG", "KHOA", "DIEN", "NHAN", "TRAM", "LOAN"], word = rng.pick(words), by = rng.int(1, 1 + level);
  const code = [...word].map((c) => String.fromCharCode(((c.charCodeAt(0) - 65 + by) % 26) + 65)).join("");
  return choice(rng, `Mẫu tín hiệu đã thay mỗi chữ cái bằng chữ đứng sau nó ${by} vị trí. Từ gốc là gì?`, code, word, words, `Lùi mỗi chữ ${by} vị trí trong bảng chữ cái A đến Z.`);
};

const binary: Make = (rng, level) => {
  const n = rng.int(2 ** (3 + level - 1) + 1, 2 ** (3 + level) - 1);
  return number("Tín hiệu nhị phân này là số thập phân nào?", n.toString(2), n, "Từ phải sang trái, các vị trí có giá trị 1, 2, 4, 8, 16...");
};

const reaction: Make = (rng, level) => {
  const names = ["Ánh sáng", "Tiếng động", "Nhiệt", "Từ trường", "Rung"].slice(0, 3 + level), best = rng.int(0, names.length - 1);
  const rows = names.map((n, i) => { const before = rng.int(20, 60); return `${n}: trước ${before}, sau ${before + (i === best ? rng.int(25, 35) : rng.int(2, 20))}`; });
  return choice(rng, "Mẫu Boss phản ứng mạnh nhất với kích thích nào?", rows.join("\n"), names[best]!, names, "So mức tăng, không so số cuối cùng.");
};

const symptom: Make = (rng) => {
  const list = [
    ["Vào được trang web bằng địa chỉ IP nhưng không vào được bằng tên miền", "DNS"],
    ["Đèn cổng mạng tắt hẳn", "Dây cáp hoặc cổng mạng"],
    ["Mọi người vào được, riêng một người bị báo sai mật khẩu", "Tài khoản của người đó"],
    ["Máy chạy vài phút thì nóng rồi tự tắt", "Quạt và tản nhiệt"],
    ["Loa ngoài không kêu nhưng tai nghe vẫn nghe được", "Loa hoặc dây loa"],
    ["Mọi máy in được, trừ một máy vừa cài lại", "Trình điều khiển máy in trên máy đó"],
  ] as const;
  const [what, cause] = rng.pick(list);
  return choice(rng, `${what}. Nên kiểm tra gì trước?`, null, cause, list.map((l) => l[1]), "Tìm phần duy nhất giải thích được triệu chứng.");
};

const priority: Make = (rng, level) => {
  const s = ["Toàn công ty mất mạng", "Phòng kế toán không in được", "Một máy trạm chạy chậm", "Đổi hình nền máy tính"];
  return order(rng, "Xếp yêu cầu hỗ trợ từ gấp nhất tới ít gấp nhất.", level === 0 ? s.slice(0, 3) : s, "Càng nhiều người bị ảnh hưởng càng gấp.");
};

const overdue: Make = (rng, level) => {
  const now = rng.int(130, 180) * 5, late = rng.int(0, 2 + level);
  const rows = Array.from({ length: 3 + level }, (_, i) => { const limit = rng.pick([30, 60, 90]); return `Yêu cầu ${"ABCDE"[i]}: mở ${clock(now - limit + (i === late ? -5 : 5) * rng.int(1, 4))}, hạn ${limit} phút`; });
  return choice(rng, `Bây giờ là ${clock(now)}. Yêu cầu nào đã quá hạn?`, rows.join("\n"), `Yêu cầu ${"ABCDE"[late]}`, rows.map((_, i) => `Yêu cầu ${"ABCDE"[i]}`), "Lấy giờ mở cộng hạn, rồi so với bây giờ.");
};

const wires: Make = (rng, level) => {
  const n = 3 + level, left = rng.shuffle(["Cam", "Lục", "Lam", "Nâu", "Tím"]).slice(0, n), to = rng.shuffle(left.map((_, i) => i)), right = left.map((_, i) => `Cổng ${i + 1}`);
  const input: TaskInput = { type: "match", left: left.map((c) => `Dây ${c}`), right }, answer = to.join(",");
  if (level === 0) return { prompt: "Nối lại các dây theo sơ đồ.", code: left.map((c, i) => `${c} → ${right[to[i]!]}`).join("\n"), input, hint: "Bấm vào dây, rồi bấm vào cổng của nó.", answer };
  const signal = rng.shuffle(["TX+", "TX−", "RX+", "RX−", "GND"]).slice(0, n);
  const ports = right.map((p, i) => `${p}: ${signal[to.indexOf(i)]}`);
  return { prompt: "Nối mỗi dây vào cổng có cùng tín hiệu.", code: left.map((c, i) => `${`Dây ${c}: ${signal[i]}`.padEnd(18)}${ports[i]}`).join("\n"), input, hint: "Tìm tín hiệu của dây, rồi tìm cổng ghi cùng tín hiệu.", answer };
};

const load: Make = (rng, level) => {
  const names = ["Đèn", "Quạt gió", "Máy chủ", "Camera", "Bơm nước", "Điều hòa"].slice(0, 4 + level);
  for (;;) {
    const items = names.map((name) => ({ name, value: rng.int(2, 9 + level * 3) })), sums = new Map<number, number[]>();
    for (let set = 1; set < 2 ** items.length; set++) { const s = items.reduce((n, x, i) => n + (set & (1 << i) ? x.value : 0), 0); sums.set(s, [...(sums.get(s) ?? []), set]); }
    // Exactly one way to do it, with some on and some off.
    const fair = [...sums].filter(([, sets]) => sets.length === 1).filter(([, [set]]) => { const on = items.filter((_, i) => set! & (1 << i)).length; return on >= 2 && on < items.length; });
    if (!fair.length) continue;
    const [target, [set]] = rng.pick(fair);
    return { prompt: `Bật các cầu dao sao cho tổng tải đúng ${target} A.`, code: null, input: { type: "toggle", items, unit: "A", target }, hint: "Bắt đầu từ thiết bị nặng nhất còn vừa.", answer: items.map((_, i) => i).filter((i) => set! & (1 << i)).join(",") };
  }
};

const tune: Make = (rng, level) => {
  const volt = rng.int(2, 10) * 2, fan = volt * 5, heat = 40 + fan / 2;
  const dials = [{ name: "Điện áp", unit: "V", min: 1, max: 24, by: 1 }, { name: "Quạt", unit: "%", min: 0, max: 100, by: 10 }, { name: "Ngưỡng nhiệt", unit: "°C", min: 40, max: 95, by: 5 }];
  if (level === 0) return { prompt: "Vặn các núm về đúng thông số.", code: `Điện áp: ${volt} V\nQuạt: ${fan}%`, input: { type: "dials", dials: dials.slice(0, 2) }, hint: "Chép đúng hai số trên nhãn.", answer: `${volt},${fan}` };
  return { prompt: "Hiệu chỉnh thiết bị theo tài liệu.", code: `Điện áp: ${volt} V\nQuạt (%) = điện áp × 5\nNgưỡng nhiệt = mức quạt ÷ 2 + 40`, input: { type: "dials", dials }, hint: "Tính lần lượt từ trên xuống.", answer: `${volt},${fan},${heat}` };
};

const SLOT: Record<PartId, string> = { ram: "RAM", disk: "SATA", fan: "FAN", cable: "LAN", cell: "PIN", board: "PCIe" };
/** Puts these parts on a board. Every part has two slots it fits, and the plan names the right one and what comes before it. */
export function assemble(rng: Rng, which: readonly PartId[]): Question {
  const slots = rng.shuffle(which.flatMap((p) => [1, 2].map((n) => ({ name: `${SLOT[p]} ${n}`, fits: p })))), tray = rng.shuffle(which), turn = rng.shuffle(which);
  const to = turn.map((p) => rng.pick(slots.map((_, i) => i).filter((i) => slots[i]!.fits === p)));
  const lines = turn.map((p, i) => `${parts[p].name} → ${slots[to[i]!]!.name}${i ? `, ngay sau ${parts[turn[i - 1]!].name}` : ""}`);
  return {
    prompt: "Ráp linh kiện vào đúng khe, đúng thứ tự, rồi bật thử.", code: rng.shuffle(lines).join("\n"), input: { type: "assemble", parts: tray, slots },
    hint: "Món không ghi \"ngay sau\" thì lắp đầu tiên.", answer: turn.map((p, i) => `${tray.indexOf(p)}-${to[i]}`).join(","),
  };
}

export const fixMakers: Record<Fix, Make> = { wires, load, tune };
export const fixes = Object.keys(fixMakers) as Fix[];

export const questionMakers: Record<Topic, readonly Make[]> = {
  code: [loopResult, findBug, arrayResult], network: [subnet, portMatch, duplicateIp, checkUpwards], security: [bruteForce, leastPrivilege, phishing, firewall], hardware: [repairOrder, raid, powerSupply, partSymptom],
  data: [table, median, query, outlier], monitoring: [alarm, cameraGap, downtime, spike], research: [sequence, cipher, binary, reaction], support: [symptom, priority, overdue],
};
export const taskTitles: Record<Topic, string> = {
  code: "Sửa chương trình", network: "Khôi phục mạng", security: "Kiểm tra bảo mật", hardware: "Sửa thiết bị",
  data: "Phân tích dữ liệu", monitoring: "Kiểm tra giám sát", research: "Giải mã mẫu Boss", support: "Xử lý yêu cầu hỗ trợ",
};
export const levels: Record<Difficulty, { level: 0 | 1 | 2; steps: number }> = {
  easy: { level: 0, steps: 1 }, medium: { level: 1, steps: 2 }, hard: { level: 2, steps: 3 },
};

/** Questions that a mission names one by one. */
export const drills = { trace: loopResult, cipher, intruder: bruteForce, rule: firewall, table, query, outlier, sequence, reaction, alarm, downtime, priority } satisfies Record<string, Make>;
export type Drill = keyof typeof drills;

export function makeQuestion(rng: Rng, about: Topic | Fix, difficulty: Difficulty): Question {
  return (about in fixMakers ? fixMakers[about as Fix] : rng.pick(questionMakers[about as Topic]))(rng, levels[difficulty].level);
}

/** Forgives spacing and leading zeros, nothing else. */
export function isCorrect(q: Question, answer: string): boolean {
  const a = answer.replace(/\s+/g, "");
  if (q.check) return q.check(a);
  return q.input.type === "number" ? /^-?\d{1,9}$/.test(a) && Number(a) === Number(q.answer) : a === q.answer;
}
