# 6. Nhân vật và Boss: mô hình có xương, tự trộn hoạt ảnh

Ngày 2026-12-30. Trạng thái: áp dụng.

**Quyết định.** Người chơi, Boss, vũ khí, vật phẩm và phụ kiện nghề dựng bằng script Blender, xuất thành ba GLB.
Mỗi nhân vật là một lưới có xương riêng, dùng chung hình học và texture. Màu áo do shader tô theo kênh đỏ của `orm`.
Client tự lấy mẫu và trộn hoạt ảnh (`Puppet.ts`), không dùng AnimationGroup.

**Lý do.** 15 nhân vật cần trộn thân dưới (di chuyển) với thân trên (vũ khí), và bước chân phải khớp quãng đường thật.

**Nghề.** Phụ kiện chỉ lấy từ `PlayerView.claimed`. Có test trình duyệt kiểm tra nghề thật không lộ ra.

**Đánh đổi.** Số lệnh vẽ tăng, vì mỗi người là một lưới riêng: khoảng 100 trong sảnh với 15 người. Giới hạn trong test
`game.spec.ts` được nâng từ 60 lên 140; ngân sách của dự án là 200. Nếu mô hình không tải được, hình khối cũ vẫn được dùng.

**Số đo** (Edge, 1920x1080, 15 nhân vật, i7-9700, giới hạn 60 Hz; sảnh / hành lang / phòng kỹ thuật; ↓n = game tự giảm n nấc):

| GPU | Thấp | Trung bình | Cao |
|---|---|---|---|
| Radeon R7 430 | 60 / 60 / 60 | 52 / 53 / 51 | 60↓1 / 60↓2 / 60↓1 |
| Intel UHD 630 | 60 / 60 / 60 | 54↓2 / 57↓2 / 56↓2 | 53↓2 / 56↓2 / 55↓2 |

Trước khi có mô hình nhân vật, mức Trung bình trên R7 430 là 60 / 55 / 54. Phép đo không có Boss trong khung hình.
Tắt cập nhật bóng trong các phòng này không làm nhanh hơn (51 / 52 / 51), nên bóng không phải nguyên nhân.
