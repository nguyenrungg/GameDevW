# 13. Camera giám sát

Ngày 2026-12-30. Trạng thái: áp dụng. Phần đầu của [bản đề xuất đã duyệt](../PROPOSAL-SKILLS-ROLES-CAMERA.md).

- Tám camera và hai màn hình nằm trong dữ liệu bản đồ (`maps/office.ts`), kiểm tra bằng `validateMap`. Màn hình ở sảnh và
  phòng làm việc: E để xem, A/D đổi camera, E để thoát.
- **Máy chủ giữ trạng thái xem.** `watchCamera` đòi đứng gần màn hình có điện. Lúc xem, người chơi đứng yên, không đánh, không
  làm nhiệm vụ, và vẫn bị trúng đòn. Bị gục, có họp, mất điện hoặc tải lại trang thì thôi xem.
- **Chỉ gửi những gì camera thấy.** Khi đang xem, điểm nhìn của người chơi được thay bằng camera: phải nằm trong góc quay 86 độ và
  không bị tường che. Không nhận vị trí của người đứng quanh mình nữa. Ngoại lệ như cũ: người bị gục và đồng đội Gián điệp.
- Khu mất điện (`dark`) hoặc bị che (`lost`) thì không gửi gì, không chỉ che hình ở client.
- **Gián điệp che camera** cả khu mình đứng, 45 giây, hồi 60 giây. Không có sự kiện chung; chỉ người đang xem thấy mất tín hiệu.
- Client dời camera chính sang chỗ camera giám sát thay vì vẽ thêm một hình. Góc quay cố định theo chiều ngang, để màn hình rộng
  không thấy nhiều hơn.
- Camera trong phòng có tường ngăn đặt dưới 3,5 m, vì tường va chạm chỉ cao tới đó và camera cao hơn sẽ nhìn qua được.

## Giới hạn
- Phòng máy chủ chỉ thấy khoảng 43% mặt sàn, do các dãy tủ. Giữ nguyên, vì đó là chỗ ẩn nấp.
- Hành lang dài 60 m chỉ có một camera ở đầu tây, nên người ở đầu đông rất nhỏ.
- Tên hiện trên đầu người trong tầm 20 m tính từ camera, như khi nhìn trực tiếp.
- Chức năng riêng của Operator và "Phát lại" của Gián điệp thuộc bước kỹ năng nghề.
