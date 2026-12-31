# ADR 0018: Các dạng nhiệm vụ

Ngày 2026-12-31. Trạng thái: đã làm theo yêu cầu của chủ dự án (thêm nhiệm vụ sửa chữa và tìm linh kiện; sau đó thêm Lắp ráp máy).

## Luật

Ba loại (chính, phụ, cá nhân), độ khó và phần thưởng giữ nguyên. Thêm **dạng**, tức là việc phải làm:

| Dạng | Vừa (2 bước) | Khó (3 bước) |
|---|---|---|
| Trả lời tại máy | 2 câu hỏi | 3 câu hỏi |
| Sửa máy bằng tay | 2 bước trong: nối dây, bật cầu dao, vặn núm | Cả ba |
| Thay linh kiện | Tìm và lắp 1 linh kiện, rồi sửa bằng tay | Tìm và lắp 2, rồi sửa bằng tay |
| Lắp ráp máy | Gom 2 linh kiện khác nhau, rồi ráp và bật thử | Gom 3, ráp và bật thử, rồi hiệu chỉnh máy |
| Đi kiểm tra thiết bị | Xem kỹ 1 máy ở phòng khác, rồi trả lời | Xem kỹ 2 máy, rồi trả lời |

Bản dễ có một bước: một câu hỏi, hoặc một lần sửa tay. Riêng Thay linh kiện dễ là tìm và lắp một linh kiện.

- Nhiệm vụ chính và phụ lần lượt lấy năm dạng, nên trận nào cũng có đủ. Lắp ráp máy luôn nằm trong nhiệm vụ chính của trận, và không có bản dễ.
- **Lắp ráp máy:** ai đem linh kiện về cũng được, theo thứ tự nào cũng được; điểm của bước chia đều theo món. Khi ráp, mỗi món có hai khe vừa hình dạng, sơ đồ ghi khe đúng và món phải lắp trước nó. Sai thì chờ như câu hỏi thường, sơ đồ đổi, linh kiện không mất. Nhiệm vụ cá nhân ít nhất một nửa là câu hỏi đúng nghề.
- **Linh kiện** (RAM, ổ cứng, quạt, cáp, pin, bo mạch) mang riêng, không chiếm ô vũ khí hay vật phẩm. Mỗi người mang một cái, gục thì rơi ra.
- Linh kiện nằm ở phòng khác với máy cần nó, không bao giờ ở phòng nhốt Boss. Danh sách nhiệm vụ ghi mọi phòng có linh kiện đó, cộng một phòng sai.
- Không ai chặn được nhiệm vụ bằng cách giữ linh kiện: nếu 30 giây không có cái nào nằm trên bản đồ, máy chủ đặt cái mới.
- Lắp phải tới tận nơi. Kỹ năng mở từ xa của Network Engineer chỉ dùng được cho bước trả lời.
- Gián điệp Programmer lùi một bước đã lắp thì phải tìm lại một linh kiện.
- Gợi ý theo nghề: sửa tay và thay linh kiện hợp Technician; đi kiểm tra hợp System Operator.

Câu hỏi cũng tăng từ 15 lên 30 kiểu, mỗi nghề có 3 hoặc 4.

## Cách làm

- `TaskBoard` lập sẵn các bước của mỗi nhiệm vụ. Máy chủ chấm mọi bước; client chỉ nhận đề, không nhận đáp án.
- `TaskInput` thêm `match`, `toggle`, `dials`, `assemble`. Giao diện ở `client/src/ui/FixInput.tsx`, dùng được bằng bàn phím.
- Nội dung nhiệm vụ và chỗ đặt linh kiện có bộ số ngẫu nhiên riêng. Trận có hạt giống cố định vẫn đổi cách rải vật phẩm một lần ở bản này, nên hai máy chủ test đã chọn hạt giống mới hoặc cố định dạng.
- Linh kiện vẽ bằng khối đơn giản có màu, mỗi loại một lần vẽ, không thêm tệp tải về.
- `TASK_FORM=quiz|fix|fetch|round|build` ép mọi nhiệm vụ một dạng, chỉ khi thử nghiệm.

## Số đo

- `node scripts/task-time.mjs`: thời gian xong nhiệm vụ chính khi không ai phá, đi bộ theo đường thật, **giả định** mỗi câu mất 25 giây:

| Người | Chỉ câu hỏi | Năm dạng |
|---|---|---|
| 5 | 88 giây | 92 giây |
| 10 | 91 giây | 99 giây |
| 15 | 91 giây | 103 giây |

  Người thật mất bao lâu thì chưa đo. Script không tính bị phá hoại, họp hay đánh nhau, và cho một người làm trọn mỗi nhiệm vụ; chia nhau tìm linh kiện thì nhanh hơn.
- Máy chủ, 4 phòng x 15 người: nhịp p50 2,9 ms, p99 11,0 ms, nằm trong khoảng đo trước đó (p99 8,9 đến 13,1 ms).
- Tạo một trận 15 người mất khoảng 7 ms. Bản đầu mất 42 ms, đủ làm khựng mọi phòng, vì quét lại cả bản đồ cho từng linh kiện; nay sắp một lần cho mỗi bản đồ.

## Chưa có

- Chưa chạy code thật do người chơi viết.
- Số giây tìm linh kiện và số phòng sai chưa thử với người chơi thật.
