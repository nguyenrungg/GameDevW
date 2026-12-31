# 7. Cả bảy khu có mô hình: nhìn qua cửa, bỏ bóng động

Ngày 2026-12-30. Trạng thái: áp dụng.

**Quyết định.**
- Phòng làm việc, phòng họp, phòng máy chủ và nhà kho dựng bằng script Blender theo cùng quy trình với ba khu trước. Bản đồ và hộp va chạm không đổi.
- Một phòng chỉ được vẽ khi thấy được qua một chuỗi cửa từ phòng có camera (`portals.ts`), thay cho phép thử "cửa nằm trong khung nhìn".
- Khi đủ bảy mô hình, bản đồ bóng và các khối thô được bỏ, vì không còn vật nào hiện bóng động. Thiếu một mô hình thì giữ nguyên.
- Ảnh được giải mã ngoài luồng chính (`forceBitmapOverHTMLImageElement`). Hai phòng đầu tải cùng nhau, các phòng sau tải lần lượt.

**Số đo khung hình** (Edge, 1920x1080, 15 nhân vật và Boss giai đoạn 3 cách 5 m, i7-9700, giới hạn 60 Hz; ↓n = game tự giảm n nấc).
Hàng có * đo lại với mã cuối; các hàng khác đo ngay trước khi sửa phần tải.

| Khu | R7 430 Thấp | Trung bình | Cao | UHD 630 Thấp | Trung bình | Cao |
|---|---|---|---|---|---|---|
| Sảnh | 60 | 51 | 60↓1 | 60 | 53↓2 | 53↓2 |
| Hành lang | 60 | 54 | 60↓1 | 60 | 54↓2 | 55↓2 |
| Phòng kỹ thuật | 60 | 54 | 60↓1 | 60 | 56↓2 | 56↓2 |
| Phòng làm việc | 60 | 60 | 60↓1 | 60 | 53↓2 | 53↓2 |
| Phòng họp* | 60 | 55↓2 | 58↓2 | 54 | 49↓4 | 45↓3 |
| Phòng máy chủ* | 60 | 52↓2 | 52↓2 | 54 | 47↓4 | 43↓4 |
| Nhà kho* | 60 | 58↓2 | 57↓2 | 57 | 49↓3 | 45↓3 |

Cột "Cao" không được đo lại. Nhiều nhất 162 lệnh vẽ; ngân sách là 200.

**Số đo khi tải** (`scripts/loadtime.mjs`, R7 430, mức Thấp, máy chủ cùng máy, 4 lần):

| | Tải xong sau | Khựng dài nhất | Tổng các lần khựng trên 50 ms |
|---|---|---|---|
| Trước | 3,8–5,9 s | 801–1785 ms | 3,7–5,1 s |
| Sau | 3,9–4,6 s | 383–784 ms | 3,0–3,7 s |

**Còn lại.** Phần giật lúc tải được sửa sau đó, xem [ADR 0009](0009-reflections-filtered-at-build.md). Mười bốn bản đồ ánh sáng 2048 chiếm khoảng 300 MB bộ nhớ đồ họa (ước tính: 2048² x 4 byte x 4/3, không đo).
KTX2 đã được thử và không áp dụng, xem [ADR 0008](0008-no-ktx2-for-now.md).
