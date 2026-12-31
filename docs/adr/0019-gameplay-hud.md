# ADR 0019: HUD trong trận và thông tin bí mật

Ngày: 2026-12-31. Trạng thái: đã làm.

## Bối cảnh

HUD cũ cho mọi người thấy ai đang gục, ai bị loại, máu của người đứng gần, và đọc tên Gián điệp khi Boss thoát.
Trong game suy luận xã hội đó là lộ bài. Yêu cầu mới: làm lại toàn bộ HUD, và không gửi thông tin bí mật cho máy không có quyền biết.

## Máy chủ không gửi nữa

| Thông tin | Trước | Nay |
|---|---|---|
| Máu người khác | Theo từng người trong ảnh chụp | Không gửi. Ghost cũng không nhận |
| Ai gục, bị cứu, bị loại vì hết giờ | Báo cho mọi người | Chỉ người trong cuộc và người đang nhìn thấy (`eventsFor`) |
| Vị trí người gục | Luôn gửi | Chỉ khi nhìn thấy |
| Ai gọi cứu | Tên và vị trí cho cả đội | Tiếng gọi không tên, trong 40 m |
| Ai bắn | Kèm số người chơi | Chỉ vị trí phát ra tiếng, trong 60 m |
| Người còn sống trong cuộc họp | Danh sách chỉ có người sống, đếm số phiếu | Danh sách đủ mọi người, không đếm phiếu |
| Phe của người bị bỏ phiếu loại | Báo cho mọi người | Giữ kín (`meeting.tellSide: false`) |
| Tên Gián điệp khi thức tỉnh | Đọc cho mọi người | Phe thường chỉ biết khi tận mắt thấy. Gián điệp và Ghost vẫn biết |

Bỏ phiếu hoặc đánh dấu nhầm người đã chết vẫn được nhận, không báo lỗi, vì câu báo lỗi cũng là một lời mách.

`packages/server/test/Secrets.test.ts` đọc chính gói tin gửi tới từng người và kiểm các dòng trên.

## Luật đã đổi so với bản thiết kế

- Mục 11 của GDD có tín hiệu cầu cứu **tự động**. Nay chỉ còn cầu cứu **chủ động**, vì tín hiệu tự động cho cả đội biết ai gục.
- Người còn sống nhắn tin được suốt trận, không chỉ trong cuộc họp. Ghost chỉ đọc.
- Trận không có đồng hồ đếm ngược (đã bỏ ngày 2026-12-30). Khung giờ đếm thời gian đã chơi; khi có báo động nó đếm ngược giờ cửa phòng giam mở, đổi màu và nháy ở những giây cuối.
- Không vẽ cấp độ hay thanh năng lượng, vì game không có hai thứ đó.

## Giao diện

- Mỗi khối một component ở `client/src/ui/hud/`. Mỗi khối đọc đúng phần dữ liệu của mình (`useGame`), nên vị trí đổi mười lần mỗi giây không làm vẽ lại danh sách nhiệm vụ.
- Màu, cỡ, tốc độ ở `hud/tokens.css`. Ba bộ màu: `calm` (xanh), `danger` (cam đỏ, phe thường sau khi Boss thoát), `awakened` (đỏ tím, Gián điệp sau khi thức tỉnh).
- **Trước khi thức tỉnh, HUD của Gián điệp giống hệt phe thường**, kể cả tên kỹ năng. Bản thật, kế hoạch và phím R chỉ hiện khi giữ Tab. Ai liếc qua màn hình cũng không biết gì.
- Một đơn vị `--h` theo cỡ cửa sổ, lấy 1920 x 1080 làm gốc. Chữ không nhỏ hơn 11 px.
- Kính mờ thật (`backdrop-filter`) chỉ bật ở chất lượng cao.
- HUD không chặn chuột, trừ nút, ô kỹ năng và ô nhắn tin.
- Cài đặt có "Giảm hiệu ứng chuyển động"; trình duyệt yêu cầu giảm chuyển động thì cũng tắt. Vòng hồi chiêu vẫn chạy vì nó là thông tin.

## Số đo

`node scripts/hud-cost.mjs high` đi bộ trong sảnh ở 1920 x 1080, lần lượt hiện và ẩn HUD (máy i7-9700, R7 430):

| | FPS | p95 | Luồng chính mỗi khung hình |
|---|---|---|---|
| Có HUD | 59,9 | 16,9 ms | 4,26 ms |
| Ẩn HUD | 60,0 | 16,9 ms | 3,99 ms |

HUD tốn khoảng 0,3 ms mỗi khung hình. Chất lượng thấp cho cùng kết quả. Trình duyệt khóa ở 60 FPS nên số FPS không cho biết còn dư bao nhiêu, và HUD cũ không được đo theo cách này.

Máy chủ, 4 phòng x 15 người: nhịp p50 1,7 ms, p99 9,7 ms, tải về 17 KB/s mỗi người, như trước khi đổi.

`tests/hud.spec.ts` kiểm HUD của hai phe trước và sau khi thức tỉnh, ba độ phân giải (không khối nào đè nhau hay lấn vào giữa màn hình), bản đồ, tin nhắn và danh sách người chơi.

## Còn lại

- Vài giây đầu trận, khi các phòng còn đang nạp, trang có thể đứng một lần 300 đến 400 ms. Bản ghi cho thấy lúc đó trình duyệt giải nén và đưa ảnh lên card đồ họa, không phải HUD.

- Danh sách vật phẩm trên bản đồ, kể cả vị trí, vẫn gửi cho mọi máy. Nó không nói gì về người chơi, nhưng người sửa client có thể thấy hết vật phẩm. Có từ trước, chưa đổi.
- Nhìn thấy một người gục hay một Gián điệp đã thức tỉnh thì máy nhận được điều đó, vì nhân vật phải được vẽ như vậy.
- Chưa có người chơi thật thử giao diện này.
