# 5. Phòng thí nghiệm: mô hình Blender, ánh sáng nướng sẵn

Ngày 2026-12-29. Trạng thái: áp dụng cho Phòng kỹ thuật.

**Quyết định.** Hình ảnh là một GLB dựng bằng script Blender. Ánh sáng nướng sẵn thành hai bản đồ (có điện, mất điện).
Va chạm vẫn là các hộp trong `shared`, không đọc từ GLB.

**Lý do.** GPU tích hợp không đủ sức cho hàng chục đèn thời gian thực. Máy chủ không cần biết gì về hình ảnh.

**Đánh đổi.** Đổi hình học hoặc đèn phải nướng lại, khoảng 7,5 phút. Nhân vật có bóng mềm dưới chân, không đổ bóng trong phòng này.
Một hộp va chạm mới cho bể cách ly đã được thêm vào `office.ts`.

**Tự giảm chất lượng.** Khi trung bình dưới khoảng 48 fps hoặc hay rớt khung hình trong hai giây, game bỏ bớt hiệu ứng, rồi giảm
độ phân giải từng nấc, tối đa năm nấc.

**Số đo** (Edge, 1920x1080, 15 nhân vật, i7-9700, giới hạn 60 Hz; `node scripts/benchmark.mjs [--integrated]`):

| GPU, trong phòng | Thấp | Trung bình | Cao |
|---|---|---|---|
| Intel UHD 630 | 60 fps, p95 16,8 ms | 55 fps, p95 33,3 ms | 58 fps, p95 17,0 ms (đã tự giảm một nấc) |
| AMD R7 430 | 60 fps, p95 16,9 ms | 60 fps, p95 16,9 ms | 54 fps, p95 33,4 ms |

Đã thử và bỏ: vẽ độ sâu trước (chậm hơn), đọc riêng texture che khuất (trùng với texture nhám).

## Bổ sung ngày 2026-12-30: sảnh và hành lang

- Mỗi phòng có bản đồ ánh sáng riêng, vì mỗi phòng có công tắc riêng. Texture nằm trong một tệp chung (`materials.glb`).
- Phòng chỉ được vẽ khi camera ở trong, hoặc khi một cửa của nó nằm trong khung nhìn.
- Không thêm hộp va chạm nào.
- Bước nén không được gộp vật liệu (`dedup`): khi không có texture, nhiều vật liệu giống hệt nhau và chỉ khác tên.
- Chữ phát sáng ở sảnh không tham gia nướng, nếu không sẽ có bóng đôi trên tấm nền.

Đo lại với cả ba phòng, cùng điều kiện. Góc đo ở phòng kỹ thuật đứng ngay cửa nên vẽ cả hành lang. "↓n": game đã tự giảm n nấc.

| GPU | Mức | Sảnh | Hành lang | Phòng kỹ thuật |
|---|---|---|---|---|
| Intel UHD 630 | Thấp | 60 | 60 | 60 |
| | Trung bình | 51 | 58 ↓2 | 59 ↓2 |
| | Cao | 60 ↓2 | 57 ↓2 | 59 ↓2 |
| AMD R7 430 | Thấp | 60 | 60 | 60 |
| | Trung bình | 60 | 55 | 54 |
| | Cao | 60 ↓1 | 60 ↓1 | 60 ↓1 |
