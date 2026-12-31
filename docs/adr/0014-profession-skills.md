# 14. Kỹ năng nghề

Ngày 2026-12-30. Trạng thái: áp dụng. Theo yêu cầu "Update the 8 IT profession skills"; chỗ nào khác
[bản đề xuất](../PROPOSAL-SKILLS-ROLES-CAMERA.md) thì yêu cầu này thắng.

## Quyết định

- Phím **G** dùng kỹ năng, giữ **V** 2 giây cạnh trạm để kiểm tra. Mỗi nghề một kỹ năng; Gián điệp có bản khác.
- **Client chỉ gửi "dùng kỹ năng"**, kèm số camera nếu là Operator. Nghề, phe, mục tiêu, khoảng cách, hồi chiêu và số lượt do
  `packages/server/src/match/Skills.ts` tra và kiểm tra. Mục tiêu là thứ gần nhất hợp lệ. Bị từ chối thì không mất gì.
- **Hồi chiêu và số lượt giống nhau cho hai phe**, để con số không làm lộ ai.
- **Dữ liệu ẩn không rời máy chủ.** `locked` liệt kê khóa thật và giả như nhau. Bằng chứng sai không kèm dấu hiệu nào. Chỉ người giữ V mới
  nhận kết quả kiểm tra, và chỉ cho trạm đó.
- Hai nghề của một dấu vết được chọn một lần khi trạm hỏng. Hai Analyst so kết quả với nhau cũng không biết thêm.
- Đồng hồ của mọi hiệu ứng là đồng hồ trận, nên đứng yên trong lúc họp. Hiệu ứng vẫn chạy khi người dùng rời trận.

## Mặc định (`matchConfig.skills` trong `packages/shared/src/config.ts`)

| Nghề | Hồi | Lượt mỗi trận | Khác |
|---|---|---|---|
| Programmer | 60 s | 6 | Gián điệp: tầm 8 m |
| Network Engineer | 75 s | 6 | tầm 12 m; ngắt 15 s |
| Security Engineer | 60 s | 6 | khóa 60 s |
| Technician | 60 s | 6 | sửa tạm giữ 20 s |
| Analyst | 90 s | 5 | dấu vết còn đọc được 120 s sau khi sửa |
| Operator | 60 s | 6 | 20 s; đồng hồ giả lặp mỗi 4 s |
| Researcher | 75 s | 5 | 8 s; vị trí giả cách Boss từ 15 m; chất lượng dữ liệu 96-99% hoặc 71-79% |
| Support | 75 s | 6 | tầm 6 m; 25 hoặc 10 máu; Boss nhận vị trí hai lần trong 20 s, sai số 4 m |

Trước đây dự án chưa có hồi chiêu hay số lượt cho kỹ năng nghề; các số trên là điểm khởi đầu. `inspectTime` là 2 s.

## Cách phát hiện

| Trò của Gián điệp | Dấu hiệu |
|---|---|
| Khóa giả | Giữ V: "mã khóa không khớp" |
| Sửa tạm | Đèn trạm chớp tắt; giữ V: "mối nối lỏng" |
| Dấu vết giả | Giữ V: "dấu vết đã bị sửa" |
| Camera phát lại | Đồng hồ trên hình lặp lại; người đang xem không thấy chính mình dù đứng trong khung |
| Vị trí Boss giả | "Chất lượng dữ liệu" 71-79% |
| Tiếp sức bẩn | Chỉ hồi 10 máu |

## Tương tác

- Khóa thật chặn phá thiết bị, lùi nhiệm vụ và ngắt mạng. Phá đang đếm ngược mà bị khóa kịp thì hỏng việc.
- Khóa thật cũng hoãn lần hỏng lại của chỗ sửa tạm tới khi khóa hết. Technician phe thường sửa đè thì chỗ sửa thành thật.
- Security Engineer phe thường đặt được khóa thật lên khóa giả.
- Lùi nhiệm vụ không động tới nhiệm vụ đã xong, chưa làm hoặc nhiệm vụ cá nhân, nên giáp Boss không tăng lại.
- Lợi thế trả lời lại ngay chỉ dành cho Programmer đã dùng kỹ năng, chỉ ở bước đó. Câu trả lời vẫn được chấm như thường.

## Giới hạn

- Gián điệp chỉ có bản phá hoại. Programmer hoặc Network Engineer là Gián điệp nên không chứng minh được nghề bằng kỹ năng thật.
- Lùi nhiệm vụ và ngắt mạng có tác dụng ngay, nên người đứng gần có thể bị nghi.
- Chất lượng dữ liệu luôn thấp với tín hiệu giả, nên người chơi quen sẽ nhận ra. Chỉnh `good` và `poor` nếu quá dễ.
- Mô tả bản Gián điệp nằm trong mã client như mọi chữ khác, nhưng giao diện chỉ hiện cho Gián điệp. Đó là luật chơi, không phải dữ liệu của ai.
- Bản "nhanh" cho người thứ hai cùng nghề trong đề xuất chưa làm.
