# 15. Cánh đông và phòng nhốt Boss

Ngày 2026-12-30. Trạng thái: áp dụng. Theo yêu cầu mở rộng bản đồ và thêm một phòng nhốt Boss. Điều kiện thả Boss và quan hệ Boss – Gián điệp đã đổi, xem [ADR 0016](0016-containment-and-awakening.md).

![Cổng đóng, cổng mở, hành lang đông, căng tin, phòng máy phát, phòng an ninh](../images/east-wing.jpg)

## Quyết định

- Thêm năm khu ở phía đông: **Hành lang đông, Căng tin, Phòng máy phát, Phòng an ninh, Phòng nhốt Boss**. Bản đồ dài từ 60 lên 92 m.
  Có ba lối sang: cuối hành lang, từ phòng máy chủ, từ phòng kỹ thuật. Phòng cũ, chỗ xuất hiện và luật giữ nguyên.
- 25 trạm (trước 18), 13 camera (trước 8), 3 màn hình (trước 2), thêm 11 chỗ có vật phẩm. Mỗi khu mới có công tắc điện riêng.
- **Boss bị nhốt từ đầu trận** sau ba cổng song sắt: từ hành lang đông, phòng máy phát và phòng an ninh. Người chơi thấy nó qua song sắt và cửa kính.
  Trước đây nó hiện ra trong phòng máy chủ. Điều kiện thả Boss không đổi. Khi thả, ba cổng mở và ở nguyên như vậy; Boss đi về phía phòng họp trước.
- **Cổng là ngoại lệ duy nhất** của quy tắc "không có cửa" trong GDD mục 8. Người chơi không mở, đóng hay phá được cổng.
- Trạm "Bảng điều khiển cổng" chỉ là một trạm nhiệm vụ. Nó không mở cổng, nên không ai thả Boss sớm được.
- Cổng nằm trong `GameMap.gates`. `gated()` trong `packages/shared/src/maps/gates.ts` cho máy chủ và client cùng một bản đồ có cổng đóng hoặc mở.
  Lưới đường của Boss dùng bản đồ mở. `validateMap` từ chối bản đồ có trạm, công tắc hay vật phẩm bị khóa chung với Boss.
- Trước khi thả, máy chủ không gửi gì về Boss. Con Boss sau song sắt do client tự vẽ ở `bossSpawn`, ai cũng thấy như nhau.

## Số đo

i7-9700, Radeon R7 430, Edge.

| | Trước | Sau |
|---|---|---|
| Đường đi trung bình giữa hai trạm | 34 m | 43 m (xa nhất 102 m) |
| Đường đi trung bình từ sảnh tới trạm | 37 m | 49 m (xa nhất 96 m) |
| Máy chủ, 60 người: nhịp p99, hai lần đo xen kẽ | 8,5 và 10,2 ms | 8,5 và 11,9 ms (ngân sách 16) |
| Bộ nhớ card cho bản đồ ánh sáng, ước tính | 300 MB | 390 MB |
| Mô hình phải tải thêm | | 10 MB |

Máy chủ chạy thử vài lần tìm đường lúc khởi động. Không có bước này, lần đầu mất 14 ms thay vì 4 ms, đúng nhịp thả Boss.

Khung hình ở 1080p với 15 nhân vật, fps. ↓ là số lần game tự giảm chất lượng cho vừa card:

| Khu | Thấp | Vừa | Cao | Lệnh vẽ |
|---|---|---|---|---|
| Hành lang đông | 60 | 58 | 60↓1 | 109 |
| Căng tin | 60 | 51 | 55↓1 | 87 |
| Phòng máy phát | 60 | 60 | 60↓1 | 56 |
| Phòng an ninh | 60 | 55 | 59↓1 | 92 |
| Phòng nhốt Boss | 60 | 50 | 57↓1 | 153 |
| Phòng nhốt Boss, có Boss | 60 | 56↓1 | | 153 |

Khu cũ không chậm đi: đo xen kẽ bản trước và bản sau hai lần ở sảnh, hành lang, phòng máy chủ, mức Thấp, đều 60 fps, p95 16,8 ms.
Tải xong sau 3,3–4,3 s; khựng dài nhất 167–867 ms, tổng 1,0–2,1 s (4 lần, lần đầu lâu nhất).

## Giới hạn

- Đứng trong phòng nhốt Boss nhìn thẳng ra hành lang khi cổng đã mở có 216 lệnh vẽ, vượt mức tự đặt là 200. CPU vẫn dưới 5 ms mỗi khung ở các góc đã đo.
- Nhóm 5 người phải đi xa hơn trước. Chưa có trận thật để biết 15 phút có còn đủ không; số nhiệm vụ ở `config.ts`.
- Bộ nhớ card là ước tính, không đo.
