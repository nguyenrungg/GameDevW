# 1. Tự viết va chạm cho di chuyển, chưa dùng Havok

Ngày 2026-12-29. Trạng thái: áp dụng cho Phase 1-2.

**Quyết định.** Di chuyển là hàm thuần `stepMovement` trong `shared`, 30 bước mỗi giây, va chạm giữa hình trụ đứng
và các hộp thẳng trục.

**Lý do.** Máy chủ và client phải chạy cùng một phép tính để dự đoán chuyển động. Bản đồ hiện chỉ gồm hộp, nên
cách này đủ dùng và không phải tải WebAssembly.

**Đánh đổi.** Chưa có dốc nghiêng, tường chéo hay vật thể lăn. Người chơi chưa va vào nhau. Khi bản đồ cần các thứ đó
thì xem lại Havok (GDD mục 2).

**Số đo** (Edge, 1920x1080, 15 nhân vật, i7-9700, bị giới hạn ở 60 Hz nên chưa biết còn dư bao nhiêu):

| GPU | Thấp | Trung bình | Cao |
|---|---|---|---|
| Intel UHD 630 | 60 fps, p95 16,8 ms | 60 fps, p95 16,8 ms | 60 fps, p95 16,8 ms |
| AMD R7 430 | 60 fps, p95 16,9 ms | 60 fps, p95 16,9 ms | 60 fps, p95 16,9 ms |
