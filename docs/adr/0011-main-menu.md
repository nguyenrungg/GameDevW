# 11. Menu chính: phòng 3D thật, giao diện React phủ lên

Ngày 2026-12-30. Trạng thái: áp dụng.

**Quyết định**
- Nền là căn phòng Blender (`scripts/blender/menu.py`) chạy bằng Babylon.js, trong cùng một scene với trận đấu, cách bản đồ 200 m.
  Nhờ vậy chỉ có một engine và một canvas. Phòng có camera riêng (`game/MenuStage.ts`).
- Trong lúc tải, `CinematicBackground` hiện ảnh `chamber.webp` chụp từ đúng camera đó, rồi mờ dần. Nút bấm được ngay, không chờ 3D.
- Giao diện là HTML, CSS và SVG trong `ui/menu/`, mỗi phần một component. Màu, cỡ chữ, khoảng cách và nhịp chuyển động nằm ở `tokens.css`.
- Kích thước tính theo đơn vị `--u`: một điểm ảnh của bản thiết kế 1920×1080, co theo cạnh chật hơn của cửa sổ. Phần trái bám lề trái, phần phải bám lề phải.
- Tên game, khẩu hiệu, tên mặc định, tin tức và nội dung "Sắp ra mắt" nằm ở `ui/menu/config.ts`. Logo vẽ bằng nét riêng, chỉ có các chữ I T S U R V A L;
  tên khác dùng phông chữ thường cho tới khi vẽ thêm.

**Không bịa số liệu**
- Chưa có tài khoản: ví hiện "—", rank hiện "Chưa xếp hạng". Tính năng chưa làm ghi rõ "Sắp ra mắt".
- Không có sự kiện thì hiện thông báo, không có đồng hồ đếm ngược.
- Thống kê trong Hồ sơ chỉ đếm kết quả trận mà trình duyệt này nhận được (`its.history`). Người chơi sửa được số này, nên không được dùng để tính rank hay thưởng.
- Trang web không tự đóng được thẻ do người dùng mở. Nút Thoát nói thẳng điều đó.
- Game chưa có nhạc, nên cài đặt có "Tiếng nền" thay cho "Âm lượng nhạc". Chưa có bản tiếng Anh, nên lựa chọn đó bị khóa.

**Tốc độ** (Radeon R7 430, 1920×1080, `npm run benchmark -- --only=menu`)
- Khi card rảnh: Thấp, Trung bình và Cao đều 60 khung hình mỗi giây. Khi một cửa sổ game khác cùng chạy và chiếm hơn nửa card: 34, 29 và 22.
- Mức Thấp tốn khoảng 0,7% card cho mỗi khung hình. Phần lớn chia đều cho phòng 3D, nhịp thở của nhân vật và việc ghép các lớp giao diện.
- Ở mức Thấp và Trung bình, phòng 3D chỉ vẽ 30 lần mỗi giây; giao diện vẫn 60.
- Nếu máy vẫn chậm, menu tự tắt gương sàn rồi hiệu ứng sáng nhòe. Trận đấu vẫn giữ mức người chơi chọn.
- Mỗi khi một phòng của bản đồ tải xong, game vẽ vài khung của trận sau lưng menu, để shader sẵn sàng khi trận bắt đầu.
- Khung hình trong trận không đổi so với trước khi có menu (đo xen kẽ hai bản ở hành lang).
- Không đặt chuyển động lặp trong SVG của logo: mỗi khung hình trình duyệt phải vẽ lại cả logo cùng bóng đổ.
- React không vẽ lại theo khung hình khi ở menu. Hệ thống yêu cầu giảm chuyển động thì camera đứng yên và mọi hiệu ứng vào màn tắt.

## Tài sản còn thiếu

**Nhân vật chính: đã thay.** Menu dùng nhân vật chibi 3D, xem [ADR 0012](0012-chibi-character.md). Ảnh cũ `engineer*.webp` và `cutout.mjs` được giữ trong dự án
nhưng không còn nằm trong bản phát hành.

**Khác:** nhạc menu (vòng lặp 60–90 giây, Ogg Opus); tranh cho từng sự kiện khi có sự kiện thật (1120×348, chủ thể nằm ở 40% bên trái).
