# 4. Boss, Gián điệp và những gì máy chủ được phép kể

Ngày 2026-12-29. Trạng thái: áp dụng. Luật đã chốt nằm ở [GDD-OPEN-QUESTIONS.md](../GDD-OPEN-QUESTIONS.md). Điều kiện thả Boss và quan hệ Boss – Gián điệp đã đổi, xem [ADR 0016](0016-containment-and-awakening.md).

## Boss
- Chỉ biết những gì nó thấy, nghe, và vị trí gần đúng do Gián điệp gửi. Mất dấu thì tìm quanh chỗ cuối cùng rồi tuần tra.
- Dò đường bằng A* trên lưới nửa mét dựng từ các hộp va chạm (`NavGrid.ts`), có cả cầu thang và tầng lửng. Không thêm
  thư viện navmesh vì bản đồ chỉ gồm vài chục hộp. Khe thấp thì Boss không chui được.
- Mỗi đòn có vùng cảnh báo, hướng khóa lúc bắt đầu cảnh báo, sau đòn Boss đứng yên một lúc.

| Đòn | Từ giai đoạn | Cảnh báo | Cách né |
|---|---|---|---|
| Đập | 1 | 0,8 s | Ra khỏi vòng tròn |
| Lao | 2 (máu 60%) | 1 s | Bước sang bên |
| Sóng | 3 (máu 30%) | 1,6 s | Ra xa 7 m hoặc nấp sau tường |

- Khi có người đứng chỗ Boss không tới được, nó dùng đòn sóng ở mọi giai đoạn, để không có chỗ an toàn tuyệt đối.
- Boss săn cả Gián điệp. Nếu nó tha họ thì ai cũng biết ai là Gián điệp.

## Thông tin
- Vai trò chỉ gửi cho chính người đó, Gián điệp khác và Ghost.
- Vị trí người khác và Boss chỉ gửi khi có đường nhìn từ đầu, từ camera, hoặc từ chỗ sắp bước tới; giữ thêm 0,5 giây.
  Chỉ tường và sàn chặn, đồ đạc thì không. Người bị gục luôn hiện, vì GDD cho tín hiệu cầu cứu tự động.
- Phá hoại chỉ báo thiết bị nào hỏng, không báo ai làm.

## Họp
- Đồng hồ trận (`tick`) đứng yên, đồng hồ mạng (`clock`) vẫn chạy. Nhờ vậy mọi thời gian trong trận tự dừng.
- Phiếu kín tới khi kết thúc. Hòa phiếu thì không ai bị loại.

## Số đo
i7-9700, bot cùng máy, 60 người ở 4 phòng, 20 giây, hai lần đo: nhịp p99 8,2 và 10,5 ms (ngân sách 16), tải xuống
14 KB/s (ngân sách 30), trễ vòng lặp sự kiện p99 21-23 ms (mục tiêu 20).
