# ADR 0020: Sảnh chờ 3D

Ngày: 2026-12-31. Trạng thái: đã làm.

## Bối cảnh

Phòng chờ cũ là một bảng che nửa màn hình. Nay mọi người trong phòng đứng chung một sảnh 3D bằng nhân vật đã chọn, đi lại, trò chuyện và chuẩn bị ở đó.

## Quyết định

- **Sảnh nằm trong cùng một cảnh Babylon với bản đồ**, cách 200 m về phía tây (`shared/src/maps/hub.ts`). Không phải tạo lại engine khi vào trận, và nhân vật, camera, phím, tên trên đầu dùng lại nguyên mã của trận.
- **Máy chủ quyết định vị trí.** Client chỉ gửi phím và hướng nhìn; máy chủ chạy cùng hàm `stepMovement` với va chạm của sảnh, có hạn mức số lệnh. Không có gói tin nào chứa tọa độ do client tự khai.
- **Dữ liệu riêng.** `room:state` gửi cho từng người chỉ chứa nghề thật của chính người đó. Người khác thấy nghề *khai*, hoặc "Chưa khai nghề". Ảnh chụp sảnh chỉ có vị trí, hướng và hoạt ảnh.
- **Các pha:** `lobby` → `countdown` → `loading` → `playing` → `results` → `lobby`.
  1. Máy chủ kiểm điều kiện bắt đầu, khóa cấu hình, nghề và trạng thái sẵn sàng.
  2. Đếm ngược 5 giây theo giờ máy chủ. Chủ phòng dừng được. Tự dừng nếu không còn đủ điều kiện.
  3. Mọi máy tải và vẽ thử bản đồ sau màn chuyển cảnh, rồi báo `room:loaded`.
  4. Trận chỉ bắt đầu khi mọi người đang kết nối đã báo xong, tối thiểu 2 giây và tối đa 25 giây. Máy quá chậm không giữ cả phòng mãi.
- **Phe chỉ được gửi sau khi trận bắt đầu.** Trong lúc đếm ngược và tải, client không nhận được gì về phe hay vai trò, nên màn chuyển cảnh không thể làm lộ.
- Luật bắt đầu trận, luật chơi, nghề và Boss không đổi. Số ở `lobbyConfig`.

## Thứ không làm, và vì sao

- **Thời lượng trận**: trận không giới hạn thời gian từ ngày 2026-12-30, nên bảng cấu hình ghi "Không giới hạn" thay vì một ô chọn không có tác dụng.
- **Cấp độ người chơi**: game không có hệ thống cấp, nên không hiện.
- **Logo trong ảnh tham chiếu**: không chép, chờ xác nhận quyền dùng.

## Giao diện

`client/src/ui/lobby/`. Bảng nghề, cấu hình, danh sách người chơi chỉ mở khi bấm nút hoặc nhấn E ở trạm. Lý do chưa bắt đầu được nằm ngay trên nút bắt đầu.
Chuột tự do trong sảnh: giữ và kéo để xoay, nhấp một lần để khóa chuột như trong trận.

## Lỗi tìm thấy khi kiểm thử

- Bộ xử lý chuột mặc định của Babylon hủy sự kiện nhấn, nên kéo chuột không xoay được camera. Đã tháo bộ đó (`scene.detachControl`), `InputManager` tự đọc chuột.
- Hộp thoại trong sảnh thừa hưởng `pointer-events: none` của HUD nên không bấm được.
- Trạng thái trận (có phe) tới trước thông báo đổi pha. Máy chủ nay gửi thông báo đổi pha trước.
- Trận bắt đầu bị khựng tới 484 ms vì trạm, vật phẩm và nhân vật khác được dựng ở khung hình đầu. Nay chúng được dựng thử sau màn chuyển cảnh.

## Số đo

Máy i7-9700, R7 430, 1920 x 1080, 15 nhân vật (14 bot chạy quanh), `node scripts/hall-cost.mjs`, mỗi mức một lần chạy:

| | FPS | p95 | Khung dài nhất |
|---|---|---|---|
| Sảnh, chất lượng cao | 58,0 | 16,9 ms | 34 ms |
| Sảnh, chất lượng vừa | 55,9 | 33,2 ms | 34 ms |
| 4 giây đầu trận, cao | 51,8 | 33,4 ms | 67 ms |
| 4 giây đầu trận, vừa | 48,1 | 33,4 ms | 83 ms |

Mức vừa không nhanh hơn mức cao trong lần đo này; chưa tìm nguyên nhân.

Máy chủ, 4 phòng x 15 người (`npm run loadtest`): sảnh tải về 12,3 KB/s mỗi người, nhịp p99 5,2 ms; trong trận 17,2 KB/s, nhịp p99 16,4 ms, cao nhất 42 ms; lần đo thứ hai 15,2 và 47 ms (mức cho phép mỗi nhịp là 33 ms). ADR 0019 ghi p99 9,7 ms. Bài đo nay cho cả bốn phòng vào trận cùng một lúc, có thể đó là lý do; chưa tách riêng để kiểm.

## Chưa kiểm

Người thật trên các máy khác nhau, mạng Internet thật, trình duyệt ngoài Edge, và điện thoại.
