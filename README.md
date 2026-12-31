# IT Survival

Game nhiều người chơi trên trình duyệt. Thiết kế: [docs/GDD.md](docs/GDD.md). Hiện có: Phase 1 (di chuyển), Phase 2
(phòng riêng, sảnh chờ, đồng bộ 5-15 người), Phase 3 (nghề, nhiệm vụ, vũ khí,
gục và Ghost, thắng thua) và Phase 4 (Boss, Gián điệp, phá hoại, điện, họp bỏ phiếu, camera giám sát, kỹ năng nghề, vai trò chức năng, phòng giam và Awakening).

Tải về: cài [Git LFS](https://git-lfs.com) trước rồi `git clone`, vì mô hình và texture nằm trong LFS. Nút "Download ZIP" của GitHub có thể thiếu các tệp đó.

| Lệnh | Việc |
|---|---|
| `npm install` | Cài gói (Node 24 trở lên) |
| `npm run dev` | Chạy máy chủ và client tại http://localhost:5173. Một người cũng bắt đầu trận được |
| `npm run build` rồi `npm start` | Chạy bản phát hành tại http://127.0.0.1:3100, cần đủ 5 người |
| `npm test` | Test mô phỏng, bản đồ, luật trận, câu hỏi, máy chủ, dự đoán |
| `npm run test:e2e` | Test trong trình duyệt, dùng Microsoft Edge đã cài (`PW_CHANNEL=chrome` để dùng Chrome) |
| `npm run loadtest` | Đo máy chủ với 4 phòng x 15 người đang đánh nhau và dùng kỹ năng; thêm `-- 10 30` cho 10 phòng, 30 giây |
| `npm run benchmark` | Đo khung hình ở 1080p với 15 nhân vật; thêm `-- --integrated` để dùng đồ họa tích hợp, `-- --only=menu,character` để chỉ đo menu và màn chọn nhân vật |
| `node scripts/task-time.mjs` | Ước tính thời gian xong nhiệm vụ chính, so câu hỏi với năm dạng |
| `node scripts/balance.mjs` | Cho bot đấu trên luật của máy chủ để so cân bằng; thêm số trận mỗi hàng |
| `node scripts/awakening-cost.mjs medium` | Đo hiệu ứng thức tỉnh tốn bao nhiêu mỗi khung hình; chạy `npm run build:e2e -w @its/client` trước |
| `node scripts/loadtime.mjs` | Đo các lần khựng khi tải mô hình; chạy `npm run build:e2e -w @its/client` trước |

Phím: WASD, Shift chạy, Space nhảy, C ngồi, chuột trái (hoặc F) đánh, E tương tác, Q dùng vật phẩm, giữ Tab xem thông tin trận, M bản đồ lớn, P người chơi, T thu gọn nhiệm vụ, Enter trò chuyện, F1 bảng phím,
H điều tra (Điều tra viên), G dùng kỹ năng nghề, X dùng kỹ năng thức tỉnh (Gián điệp, sau khi Boss thoát), giữ V để kiểm tra trạm, R phá hoại (Gián điệp).

Thử một mình: mở hai thẻ trình duyệt, mỗi thẻ là một người chơi. Dưới 5 người thì không có Gián điệp, trừ khi đặt `SPIES=1`. Khi phát triển, thêm `?lag=150` để giả lập mạng trễ.

## Sảnh chờ 3D

![Sảnh chờ với 15 người](docs/images/lobby-3d.jpg)

Tạo hoặc vào phòng là đứng trong sảnh. Đi tới trạm và nhấn E, hoặc bấm nút bên phải, để chọn nghề và xem cấu hình phòng. F để sẵn sàng; chủ phòng bấm Bắt đầu trận.
Mọi người cùng đếm ngược, cùng tải bản đồ và cùng vào trận: [ADR 0020](docs/adr/0020-3d-lobby.md). `node scripts/hall-cost.mjs` đo sảnh với 15 người (chạy `npm run build:e2e -w @its/client` trước).

## HUD trong trận

![HUD của phe thường ở giai đoạn 1, phe thường và Gián điệp sau khi Boss thoát](docs/images/hud.jpg)

Mỗi khối một component ở `packages/client/src/ui/hud`, màu và cỡ ở `tokens.css`. HUD không cho biết ai còn sống, máu, phe hay vị trí của người khác, và máy chủ cũng không gửi những thứ đó:
[ADR 0019](docs/adr/0019-gameplay-hud.md). Trước khi thức tỉnh, HUD của Gián điệp giống hệt phe thường; kế hoạch và kỹ năng thật chỉ hiện khi giữ Tab.

## Phòng giam và Awakening

![Báo động, cảnh cửa mở và Gián điệp thức tỉnh](docs/images/awakening.jpg)

Gián điệp phá nguồn điện và an ninh rồi mở cửa phòng giam; Boss thoát thì mọi Gián điệp lộ diện và thức tỉnh.
Trận không giới hạn thời gian: phe thường thắng nếu xong mọi nhiệm vụ chính trước khi Boss thoát, còn không thì phải hạ Boss.
Luật, tám kỹ năng, cách chống và số đo: [ADR 0016](docs/adr/0016-containment-and-awakening.md).

Thử nhanh bằng hai thẻ trình duyệt, thẻ Host luôn là Gián điệp. Trong PowerShell: `$env:SPIES="1"; $env:MATCH_SEED="1"; $env:CELL_AFTER="20"; $env:MAIN_TASKS="1"; $env:SHOW_ANSWERS="1"; npm run dev`.
Trận này chỉ có một nhiệm vụ chính, gợi ý hiện đáp án, và mở được phòng giam từ giây 20. Thêm `$env:BOSS_AFTER="30"` để Boss tự thoát.

## Bản đồ

![Cánh đông](docs/images/east-wing.jpg)

Mười hai khu, dài 92 m, 25 trạm, 13 camera. Boss bị nhốt sau ba cổng ở cuối hành lang đông cho tới khi được thả: [ADR 0015](docs/adr/0015-east-wing.md).

## Kỹ năng nghề

![Khóa trên trạm, kết quả truy vết, camera thật và camera bị phát lại](docs/images/skills.jpg)

Mỗi nghề một kỹ năng, Gián điệp có bản khác. Hồi chiêu, số lượt và tầm ở `matchConfig.skills`. Bảng đầy đủ, cách phát hiện đồ giả và giới hạn:
[ADR 0014](docs/adr/0014-profession-skills.md).

## Vai trò chức năng

![Chọn một trong ba Role trong sảnh](docs/images/role-hall.jpg)

Trong sảnh chờ, mỗi trận máy chủ chia cho mỗi người ba Role khác nhau. Mở bằng nút Role hoặc E ở trạm chọn Role, chọn một thẻ rồi xác nhận; chưa xác nhận thì chưa sẵn sàng được. Role là bí mật tới bảng kết quả. Phe được chia sau, khi trận bắt đầu. Chi tiết: [ADR 0021](docs/adr/0021-role-in-the-hall.md).
Số liệu ở `matchConfig.duties`. Tám vai trò và số đo: [ADR 0017](docs/adr/0017-functional-roles.md).

## Nhiệm vụ

Mỗi nghề có năm nhiệm vụ, tổng cộng 40. Chúng dùng mini-game (nối mạng, xoay ống, tìm dòng lỗi, nhớ chuỗi, khớp sóng, ghép mảnh, mã khóa...), tìm và lắp linh kiện, kiểm tra trạm ở khu khác, và việc cần hai người. Nhiệm vụ chính cho lợi thế khi Boss thoát, nhiệm vụ phụ cho phần thưởng ngay. Giữ Tab để xem phải làm gì, ở đâu, được gì.

![Mini-game trong trận](docs/images/minigames.jpg)

![Các trạm làm việc](docs/images/stations.jpg)

Thử với ba người (ba thẻ trình duyệt), chủ phòng là Gián điệp nếu ba người lần lượt chọn Programmer, Network Engineer, Security Engineer. Trong PowerShell: `$env:SPIES="1"; $env:MATCH_SEED="1"; $env:MIN_PLAYERS="3"; $env:SHOW_ANSWERS="1"; npm run dev`.

Luật, danh sách 40 nhiệm vụ và số đo: [ADR 0022](docs/adr/0022-missions-and-sabotage.md).

Các bước sửa bằng tay và lắp ráp:

![Nối dây, cầu dao, mang linh kiện và lắp ráp máy](docs/images/tasks.jpg)

Ảnh chụp ở chế độ thử nghiệm nên dòng gợi ý hiện đáp án; trận thường chỉ hiện gợi ý.

Thử mọi mini-game trong một nhiệm vụ: đặt thêm `$env:TASK_FORM="games"` trước `npm run dev`. Thử riêng dạng lắp ráp máy: `$env:TASK_FORM="build"` trước `npm run dev`. Luật và số đo: [ADR 0018](docs/adr/0018-task-forms.md).

## Menu chính

![Menu chính](docs/images/menu.jpg)

Giao diện ở `packages/client/src/ui/menu`; tên game, khẩu hiệu và tin tức ở `config.ts` trong đó. Quyết định và danh sách tài sản còn thiếu:
[ADR 0011](docs/adr/0011-main-menu.md). `npm run menu:character` và `npm run menu:art` tạo lại ảnh.

## Nhân vật

![Tám nhân vật, nhìn từ trước và góc ba phần tư](docs/images/roster-sheet.jpg)

Có tám nhân vật chibi, khác nhau về ngoại hình và giống hệt nhau về khả năng. Nút "Thời trang" ở menu mở màn xem và chọn nhân vật. Quyết định, giới hạn và cách thêm nhân vật:
[ADR 0012](docs/adr/0012-chibi-character.md).

## Đồ họa

Cả bảy khu dùng mô hình Blender với ánh sáng nướng sẵn. Nhân vật, Boss, vũ khí và vật phẩm cũng là mô hình Blender. Xem
[định hướng hình ảnh](docs/ART-DIRECTION.md), [quy trình tài sản](docs/ASSET-PIPELINE.md) và [nguồn gốc tài sản](assets/CREDITS.md).
`npm run assets` tạo lại toàn bộ tài sản, cần Blender 5.

![Bể cách ly trong phòng kỹ thuật](docs/images/lab-2-tank.jpg)

![Kernel Panic lao tới trong hành lang](docs/images/boss-6-charge.jpg)

![Lõi dữ liệu trong phòng máy chủ](docs/images/server-1-aisle.jpg)

## Âm thanh

84 tệp trong `assets/audio`, tạo bằng `npm run sounds` (cần ffmpeg). Chỉnh âm lượng chung, tiếng động và tiếng nền trong "Cài đặt".
Cách làm và giới hạn: [ADR 0010](docs/adr/0010-synthesised-sound.md).

## Biến môi trường của máy chủ

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `HOST`, `PORT` | `127.0.0.1`, `3100` | Đặt `HOST=0.0.0.0` để máy khác trong mạng nội bộ vào được |
| `NODE_ENV=production` | | Bắt buộc có `SESSION_SECRET`; tắt các biến thử nghiệm bên dưới |
| `SESSION_SECRET` | ngẫu nhiên mỗi lần chạy | Từ 32 ký tự; giữ bí mật |
| `ALLOWED_ORIGINS` | | Trang web khác được phép kết nối, cách nhau bằng dấu phẩy |
| `MIN_PLAYERS` | `5` | Chỉ dùng khi thử nghiệm |
| `COUNTDOWN_MS` | `5000` | Chỉ dùng khi thử nghiệm: đếm ngược trước trận, tính bằng mili giây |
| `MAIN_TASKS`, `CELL_AFTER`, `BOSS_AFTER` | | Chỉ dùng khi thử nghiệm: số nhiệm vụ chính; giây sớm nhất mở được phòng giam; giây Boss tự thoát |
| `TASK_FORM` | | Chỉ dùng khi thử nghiệm: mọi nhiệm vụ cùng một dạng, `quiz`, `fix`, `fetch`, `round`, `build` hoặc `games` |
| `MATCH_SEED`, `SHOW_ANSWERS=1`, `SPIES` | | Chỉ dùng khi thử nghiệm: trận cố định; hiện đáp án trong gợi ý; số Gián điệp |
| `MAX_ROOMS`, `LOG_STATS=1` | `50`, | Giới hạn số phòng; in thống kê mỗi 5 giây |

## Mã nguồn

- `packages/shared`: luật di chuyển, bản đồ, giao thức, kiểm tra dữ liệu. Không phụ thuộc engine hay DOM.
- `packages/server`: phòng (`GameRoom.ts`), trận đấu (`match/`: luật, câu hỏi, Boss, dò đường), kết nối (`gateway.ts`).
- `packages/client`: React (menu, sảnh, HUD), Babylon.js (`game/`), âm thanh (`audio/`), mạng (`net/`).
- Chỉnh tốc độ, máu, thời gian, số nhiệm vụ: `packages/shared/src/config.ts`. Vũ khí, vật phẩm, nghề: `packages/shared/src/content/`. Chỉnh bản đồ: `packages/shared/src/maps/office.ts`.
