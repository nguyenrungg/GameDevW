# 9. Ảnh phản chiếu được lọc sẵn khi dựng tài sản

Ngày 2026-12-30. Trạng thái: áp dụng. Trả lời câu hỏi còn mở trong [ADR 0008](0008-no-ktx2-for-now.md).

**Nguyên nhân giật lúc tải.** Mỗi phòng có một ảnh phản chiếu HDR. Game phải lọc nó cho từng độ nhám bằng card đồ họa ngay khi phòng tải vào.
Các lệnh sau đó phải chờ, nên trông như lệnh đưa ảnh lên card bị chậm. Đo trên R7 430, tổng các lần khựng trên 50 ms:

| Thử nghiệm | Tổng thời gian khựng | Tải xong sau |
|---|---|---|
| Bình thường | 3,1–3,4 s | 3,9–4,6 s |
| Tắt bước lọc | 1,0–1,3 s | 2,3–2,8 s |
| Tắt biên dịch shader và ẩn các phòng | 3,1–3,5 s | 3,9–4,4 s |

**Quyết định.** `reflections.mjs` chạy đúng bộ lọc đó một lần trong Edge khi dựng tài sản, và lưu thành `<phòng>-reflections.env`. Game chỉ đọc tệp này.

**Kết quả** (4 lần đo mỗi card, mức Thấp, máy chủ cùng máy):

| | R7 430 trước | sau | UHD 630 trước | sau |
|---|---|---|---|---|
| Tải xong sau | 3,9–4,6 s | 2,0–2,4 s | 3,4–4,6 s | 2,7–3,0 s |
| Khựng dài nhất | 634–684 ms | 117–267 ms | 234–300 ms | 134–167 ms |
| Tổng thời gian khựng | 3,1–3,4 s | 0,7–1,2 s | 2,1–2,8 s | 0,9–1,2 s |

Bảy tệp nặng 2,0 MB thay vì 2,8 MB. Hình lệch trung bình dưới 0,7 trên 255 ở năm góc chụp.

**Đánh đổi.** Dựng tài sản cần Edge hoặc Chrome, như các test trình duyệt.
