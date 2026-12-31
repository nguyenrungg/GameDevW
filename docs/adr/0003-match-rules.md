# 3. Luật trận đấu chạy trọn trên máy chủ

Ngày 2026-12-29. Trạng thái: áp dụng. Luật đã chốt nằm ở [GDD-OPEN-QUESTIONS.md](../GDD-OPEN-QUESTIONS.md).

- `Match.ts` giữ toàn bộ trận và không biết gì về mạng. Cùng hạt giống và cùng lệnh thì ra cùng kết quả.
- Client chỉ gửi nút bấm và hướng nhìn. Máy chủ quyết định trúng, hồi chiêu, đạn, nhặt đồ, cứu người.
- Phát bắn đi từ nhân vật tới điểm mà tâm ngắm chỉ, nên không bắn xuyên vật cản cạnh camera.
- Khi xét trúng người, máy chủ lùi vị trí mục tiêu theo độ trễ do chính nó đo, tối đa 200 ms.
- Đáp án không rời máy chủ. `TaskBoard.stepView` chép từng trường công khai. Trả lời sai thì câu hỏi đổi.
- Thông tin riêng (nghề thật, nhiệm vụ cá nhân, Boss đối với Ghost) lọc ở `snapshotFor`, `stateFor` và `GameRoom.view`.
- Nhiệm vụ là câu hỏi mô phỏng, không chạy mã của người chơi. Sandbox để sau.

**Số đo** (i7-9700, bot cùng máy, 20 giây, 60 người vừa chạy vừa đánh, Boss ra ở giữa): nhịp p99 6,3 ms (ngân sách 16),
tải xuống 14 KB/s mỗi người (ngân sách 30), trễ vòng lặp sự kiện p99 20,4 ms (mục tiêu 20).

**Giữ E khi mạng chập chờn.** Khi không nhận được lệnh trong tối đa một giây, tiến độ cứu người hoặc sửa thiết bị tạm dừng thay vì
mất hết. Quá một giây thì hủy.
