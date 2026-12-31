# ADR 0021: Chọn Role trong sảnh 3D

Ngày: 2026-12-31. Trạng thái: đã làm. Thay phần "chọn trong 20 giây đầu trận" của [ADR 0017](0017-functional-roles.md); tác dụng và số liệu của tám Role không đổi.

"Role" trên giao diện là vai trò chức năng, trong mã gọi là `duty` vì `role` đã là phe.

## Quyết định

- **Ba hệ thống tách nhau.** Nghề do người chơi chọn. Role chọn một trong ba do máy chủ chia. Phe do máy chủ rút khi trận bắt đầu, sau khi Role đã khóa, bằng một số ngẫu nhiên riêng (`sideSeed`).
- **Chia một lần cho mỗi trận.** Máy chủ chia ba Role khi người chơi vào phòng, và chia lại khi phòng về sảnh sau một trận. Hủy sẵn sàng, đóng bảng, đổi nghề, mất kết nối, đổi chủ phòng, rời phòng rồi vào lại phòng đó đều không chia lại: bộ ba lưu theo người chơi trong phòng (`GameRoom.hands`).
- **Client chỉ gửi `room:duty {duty}`.** Máy chủ từ chối Role ngoài bộ ba (`invalid`), khi đã sẵn sàng (`ready_locked`) và khi trận đang bắt đầu (`wrong_phase`).
- **Chưa xác nhận thì chưa sẵn sàng** (`need_duty`). Chủ phòng không có nút sẵn sàng nên bị kiểm tra khi bấm bắt đầu.
- **Sẵn sàng khóa nghề thật và Role.** Nghề khai với người khác vẫn đổi được, vì đó là lời nói, không phải lựa chọn.
- **Chỉ chủ nhân biết.** `myDuty` nằm trong `room:state` của riêng người đó. Khi ai đó chọn, máy chủ chỉ gửi cho người đó, nên người khác không suy ra được cả thời điểm chọn. Trong danh sách người chơi, họ chỉ thấy "chưa sẵn sàng".
- **Thứ tự khi bắt đầu:** kiểm mọi người sẵn sàng → khóa nghề và Role → tải bản đồ → chia phe → đặt số lượt và hồi chiêu → gửi thông tin riêng → vào trận.
- **Trong trận không còn bảng chọn.** Phím 1, 2, 3 và sự kiện `duty:choose` đã bị xóa. Đầu trận có thẻ lật giới thiệu nghề, Role và phe của chính mình, cùng một kiểu cho hai phe.

## Role theo phe

Không xóa Role nào và không đổi cân bằng. Mỗi thẻ ghi tác dụng cho cả hai phe vì lúc chọn chưa ai biết phe mình.

| Role | Gián điệp |
|---|---|
| Quân y | Trước khi thức tỉnh như phe thường; sau đó cứu nhanh Gián điệp khác |
| Vệ sĩ | Sau khi thức tỉnh che Boss và Gián điệp khác |
| Trinh sát | Như phe thường; sau khi thức tỉnh Boss không săn nên tiếng chạy không còn quan trọng |
| Thợ săn | Sau khi thức tỉnh tính cho đòn đánh vào phe thường |
| Hậu cần, Phát ngôn viên, Điều tra viên | Như phe thường |
| Bền bỉ | Chờ cứu lâu như phe thường; sau khi thức tỉnh chỉ Gián điệp khác cứu được |

## Giao diện

- Trạm chọn Role (`DutyStand.ts`): ba thẻ hologram khi chưa chọn, một thẻ có dấu chọn khi đã chọn. Mỗi máy vẽ theo trạng thái của chính người chơi và không ghi tên Role. Trạm có va chạm ở cả máy chủ lẫn client, đặt lệch khỏi lối ra cổng.
- Bảng ba thẻ (`ui/lobby/DutyPanel.tsx`): mở bằng E ở trạm hoặc nút Role. Phím 1, 2, 3 đánh dấu thẻ. Sảnh vẫn thấy phía sau.
- Tắt chuyển động trong Cài đặt thì không có lật thẻ và trạm đứng yên.
- Không hiện độ hiếm vì game không có hệ thống đó.

## Đo được (i7-9700, R7 430, 1920x1080, chất lượng cao)

- Sảnh 15 người: 55,0 đến 57,9 FPS trong 7 lần đo. Bốn giây đầu trận: khung hình dài nhất 83 đến 84 ms. Trước việc này: 58 FPS.
- Một lần đo thứ tám dừng vì trình duyệt báo "Target crashed". Chạy lại 7 lần không gặp nữa, nhật ký Windows không có gì, chưa rõ nguyên nhân.
- Máy chủ, 4 phòng 60 người: sảnh 12,5 KB/s mỗi người, tick p99 2,1 ms; trận 17,0 KB/s, tick p99 15,2 ms, dài nhất 53,6 ms.
