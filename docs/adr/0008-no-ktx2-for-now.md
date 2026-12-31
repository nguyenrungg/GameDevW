# 8. Đã thử KTX2, tạm thời giữ WebP

Ngày 2026-12-30. Trạng thái: không áp dụng.

**Đã thử.** 14 bản đồ ánh sáng 2048 nén bằng KTX-Software 4.4.2, giải mã trong hai luồng phụ bằng `@babylonjs/ktx2decoder` 9.40.0.

| Bản đồ ánh sáng phòng máy chủ, có điện / mất điện | Dung lượng | Sai số so với ảnh gốc (PSNR, cao hơn là tốt hơn) |
|---|---|---|
| WebP 90 (đang dùng) | 622 / 756 KB | 41,6 / 36,4 dB |
| UASTC + zstd | 3471 / 3620 KB | 48,6 / 46,1 dB |
| UASTC, RDO 3 | 2487 / 2568 KB | 38,0 / 36,9 dB |
| ETC1S 255 | 729 / 746 KB | 36,8 / 33,1 dB |

**Kết quả trong game với ETC1S.**
- Bộ nhớ đồ họa của bản đồ ánh sáng: 75 MB (đo) thay vì khoảng 299 MB (tính từ kích thước ảnh).
- Hình xấu đi thấy rõ: vệt tím và xanh trên tường xám ở hành lang, sảnh và phòng làm việc.
- Lúc tải không mượt hơn. Tổng các lần khựng trên 50 ms, 4 lần đo: R7 430 3,1–3,5 s (WebP 3,1–3,4 s); UHD 630 2,0–2,5 s (WebP 2,1–2,8 s).
- UASTC giữ được hình, nhưng tải về thêm khoảng 40 MB (ước tính từ phòng máy chủ).

**Quyết định.** Giữ WebP. Xem lại KTX2 nếu gặp máy thiếu bộ nhớ đồ họa.

**Cũng đã thử và bỏ:** mỗi khung hình chỉ đưa một ảnh lên card. Số lần khựng như cũ, tải chậm hơn khoảng nửa giây.

**Nguyên nhân khựng, đo từng lệnh WebGL.** Khi mỗi phòng sau tải vào, một lệnh `texImage2D` mất 250–350 ms, còn các ảnh cùng cỡ khác chỉ khoảng 10 ms.
Lệnh đó chờ card đồ họa xong việc trước nó. Việc đó là lọc ảnh phản chiếu HDR, xem [ADR 0009](0009-reflections-filtered-at-build.md).
