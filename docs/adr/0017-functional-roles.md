# ADR 0017: Vai trò chức năng

> Cách chọn đã đổi: nay chọn trong sảnh, trước khi trận bắt đầu. Xem [ADR 0021](0021-role-in-the-hall.md).

Ngày 2026-12-31. Trạng thái: đã duyệt và đã làm. Nguồn: GDD mục 3, [bản đề xuất](../PROPOSAL-SKILLS-ROLES-CAMERA.md) mục 2.

## Luật

- Đầu trận mỗi người nhận ba vai trò và có 20 giây để chọn, vẫn di chuyển được. Không chọn thì máy chủ chọn một trong ba. Vai trò giữ suốt trận.
- Ba vai trò luôn có ít nhất một cái hợp giai đoạn đầu (Trinh sát, Hậu cần, Phát ngôn viên, Điều tra viên) và một cái hợp lúc đánh Boss (Quân y, Vệ sĩ, Thợ săn, Bền bỉ).
- Gián điệp nhận từ cùng danh sách, cùng tác dụng. Vai trò không nói lên phe.
- Máy chủ chỉ gửi vai trò cho chủ của nó. Người khác, kể cả Gián điệp và Ghost, chỉ thấy ở bảng kết quả.

| Vai trò | Tác dụng |
|---|---|
| Quân y | Cứu 3 giây thay vì 5, người được cứu có 50 máu thay vì 30. Bộ sơ cứu vẫn 2 giây, không cộng thêm |
| Vệ sĩ | Người khác trong 4 m nhận ít hơn 20% sát thương từ Boss. Hai Vệ sĩ không cộng dồn; người gục không che được ai |
| Trinh sát | Tiếng chạy vang xa bằng nửa (đi bộ không đổi); chạy 6,5 giây thay vì 5 |
| Thợ săn | Thêm 25% sát thương khi Boss choáng hoặc đứng nghỉ sau đòn |
| Hậu cần | Bản đồ hiện vật phẩm trong 15 m; hộp cứu thương mình dùng hồi 70 máu thay vì 50 |
| Bền bỉ | Chờ cứu 70 giây thay vì 45 |
| Phát ngôn viên | Gọi họp hai lần thay vì một |
| Điều tra viên | Một lần mỗi trận, phím H: biết nghề thật của người gần nhất trong 2 m, không xuyên tường. Không trúng ai thì không mất lượt |

Sau khi thức tỉnh, hai vai trò đổi mục tiêu vì Gián điệp không còn đánh Boss:

- Vệ sĩ che Boss và Gián điệp khác, không che phe thường.
- Thợ săn gây thêm 25% lên người vừa được cứu trong 5 giây hoặc đang ở trong vùng suy yếu.

## Khác bản đề xuất

- Điều tra viên dùng phím H, vì V đã dùng để kiểm tra trạm.
- Bản duyệt ghi Thợ săn của Gián điệp mạnh hơn với người "đang choáng". Phe thường không có trạng thái choáng, nên dùng vùng suy yếu của Researcher.
- Không giới hạn hai người mỗi vai trò. Ý này nằm trong phần bổ sung chưa duyệt. Nếu khóa một thẻ vì đã đủ người thì người đang chọn biết được vai trò của người khác.

## Cách làm

- Số liệu ở `matchConfig.duties`, tên và mô tả ở `shared/src/content/duties.ts` (chữ lấy số từ cấu hình). Trong mã gọi là *duty*, vì `role` đã có nghĩa là phe.
- `server/src/match/Duties.ts` chia, chốt và trả lời mỗi tác dụng đáng bao nhiêu; `Match` áp dụng. Lớp này có bộ số ngẫu nhiên riêng, nên nhiệm vụ, vật phẩm và Gián điệp của một hạt giống không đổi.
- Thể lực của Trinh sát là một trường trong trạng thái di chuyển (`endurance`), nên client dự đoán đúng, không bị giật.
- Client gửi `duty:choose` và `duty:use`. Máy chủ kiểm tra ba lựa chọn, khoảng cách, vật cản và số lượt.
- Thẻ chọn nhận phím 1, 2, 3 lúc đang chơi, và nhận chuột lúc menu đang mở.

## Số đo

Máy chủ, 60 người trong 4 phòng, đo xen kẽ bản cũ và bản mới lúc máy đang chạy thêm chương trình khác:

| | Nhịp p99, hai lần đo |
|---|---|
| Trước khi có vai trò | 12,5 và 11,6 ms |
| Có vai trò | 13,1 và 8,9 ms |

Không thấy chậm đi; ngân sách là 16 ms.

Tỉ lệ phe thường thắng sau khi Boss thoát, bot đấu 24 trận mỗi ô, trước → sau:

| Người (Gián điệp) | 30% nhiệm vụ | 60% | 90% | 60%, không có Gián điệp |
|---|---|---|---|---|
| 5 (1) | 13 → 13% | 13 → 17% | 50 → 50% | 46 → 58% |
| 10 (2) | 17 → 8% | 29 → 38% | 21 → 29% | 83 → 83% |
| 15 (3) | 0 → 4% | 13 → 8% | 17 → 13% | 79 → 67% |

Khác biệt nằm trong mức dao động của 24 trận: vai trò không đổi cân bằng một cách rõ ràng. Bot nhận vai trò ngẫu nhiên và không biết tận dụng chúng
(không đứng sát Vệ sĩ, không chờ Boss nghỉ), nên tác dụng thật chỉ biết được khi người chơi thử.

## Giới hạn

- Vị trí vật phẩm vốn được gửi cho mọi người để vẽ cảnh. Bản đồ của Hậu cần chỉ là cách hiển thị; client bị sửa có thể thấy vật phẩm mà không cần vai trò này.
- Tám vai trò bổ sung (Thợ điện, Quân khí viên...) vẫn chưa duyệt và chưa làm.
