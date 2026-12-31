# 2. Máy chủ quyết định, client dự đoán

Ngày 2026-12-29. Trạng thái: áp dụng.

- Máy chủ mô phỏng 30 nhịp mỗi giây, gửi trạng thái 15 lần mỗi giây. Client chỉ gửi ý định (phím, hướng nhìn).
- Nhân vật của mình được dự đoán bằng cùng hàm `stepMovement`, rồi đối chiếu với máy chủ. Người khác hiện trễ 120 ms.
- Mỗi người có đúng một bước mô phỏng mỗi nhịp, dự trữ tối đa 6, nên gửi thêm lệnh không làm chạy nhanh hơn.
- Dữ liệu của trận gửi riêng cho từng người qua `GameRoom.snapshotFor`. Vai trò bí mật phải lọc ở đó.
- Chỉ dùng WebSocket. Mạng công ty chặn WebSocket sẽ không chơi được.
- Danh tính tạm là mã khách do máy chủ ký, lưu theo thẻ trình duyệt, tới khi có tài khoản ở Phase 5.
- Phòng nằm trong bộ nhớ: khởi động lại máy chủ là mất phòng.

Vị trí người khác và Boss chỉ được gửi khi người nhận có thể nhìn thấy, xem [ADR 4](0004-boss-spies-visibility.md).

**Số đo** (i7-9700, máy chủ và bot trên cùng máy, 20 giây):

| | 4 phòng, 60 người | Ngân sách |
|---|---|---|
| Thời gian mỗi nhịp, p99 | 4,9 ms | 16 ms |
| Trễ vòng lặp sự kiện, p99 | 19,7 ms | 20 ms |
| Tải xuống mỗi người | 10,5 KB/s | 30 KB/s |

Với mạng giả lập trễ 150 ms: nhân vật phản hồi sau 30 ms và không phải chỉnh vị trí.
