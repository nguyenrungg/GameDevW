# Đề xuất: kỹ năng nghề, vai trò chức năng, camera giám sát

Ngày 2026-12-30. Trạng thái: **đã duyệt**. Camera đã làm ([ADR 0013](adr/0013-security-cameras.md)); kỹ năng nghề đã làm ([ADR 0014](adr/0014-profession-skills.md), có vài điểm khác bản này); tám vai trò đã làm ([ADR 0017](adr/0017-functional-roles.md)), phần bổ sung thêm 8 vai trò chưa duyệt. Bổ sung cho GDD mục 3, 4, 6 và 8. Mọi con số là điểm khởi đầu,
sẽ chỉnh sau khi chơi thử.

## Nguyên tắc chung

- Máy chủ quyết định mọi kết quả. Client chỉ gửi yêu cầu dùng kỹ năng.
- Ngoại hình nhân vật không liên quan tới nghề, vai trò hay phe.
- Người khác không phân biệt được kỹ năng thật với bản của Gián điệp ngay lúc dùng: cùng động tác, cùng âm thanh,
  cùng thông báo. Chỉ hậu quả về sau mới để lộ.
- Kỹ năng không dùng được khi đang gục, là Ghost hoặc đang họp.

## 1. Kỹ năng nghề (phím G)

Mỗi nghề có một kỹ năng. Phe thường dùng bản gốc, Gián điệp dùng bản phá hoại.

| Nghề | Phe thường | Gián điệp | Hồi |
|---|---|---|---|
| Programmer | **Gỡ lỗi:** hiện gợi ý của câu hỏi đang mở cho mọi người đang xem, và bỏ thời gian chờ nếu trả lời sai lần kế tiếp | **Chèn lỗi:** sau 5 giây, nhiệm vụ gần nhất đang làm dở lùi một bước | 60 s |
| Network Engineer | **Kết nối từ xa:** mở được nhiệm vụ ở trạm cách tới 12 m trong cùng khu, trong 30 giây | **Ngắt mạng:** sau 5 giây, các trạm trong khu không mở được trong 15 giây | 75 s |
| Security Engineer | **Khóa bảo vệ:** trạm gần nhất không bị phá trong 60 giây | **Khóa giả:** cũng hiện biểu tượng khóa nhưng không bảo vệ gì | 60 s |
| Technician | **Sửa nhanh:** sửa ngay trạm hỏng gần nhất, không phải giữ E | **Sửa tạm:** trạm chạy lại nhưng hỏng tiếp sau 20 giây | 60 s |
| Analyst | **Truy vết:** đứng cạnh trạm đang hỏng, nhận hai nghề, một trong hai là nghề thật của người phá | **Xóa dấu:** lần phá tiếp theo của mình cho ra hai nghề sai | 90 s |
| Operator | **Xem từ xa:** xem camera ở bất cứ đâu trong 20 giây | **Phát lại:** camera một khu chiếu cảnh không có người trong 20 giây | 60 s |
| Researcher | **Dò Boss:** mọi người thấy vị trí Boss trên bản đồ trong 8 giây | **Tín hiệu giả:** mọi người thấy một vị trí sai trong 8 giây | 75 s |
| Support | **Tiếp sức:** đồng đội gần nhất trong 6 m hồi 25 máu và đầy thể lực | **Tiếp sức bẩn:** chỉ hồi 10 máu, và Boss nhận vị trí gần đúng của người đó hai lần trong 20 giây | 75 s |

**Hai người cùng nghề:** người thứ hai nhận biến thể "nhanh": hồi chiêu bằng 60% và tác dụng bằng 60% (thời gian, tầm hoặc máu).
Kỹ năng không có số để giảm (Gỡ lỗi, Sửa nhanh, Truy vết) thì giữ nguyên cả hai.

**Vì sao như vậy**

- GDD cho phép khai sai nghề. Truy vết chỉ nêu nghề, không nêu tên, nên lời khai nghề trong cuộc họp trở nên có giá trị.
- Dò Boss và Tín hiệu giả trông giống nhau. Ai đứng gần Boss thật có thể vạch trần người nói dối.
- Dò Boss và Tiếp sức bẩn chỉ có tác dụng đầy đủ khi Boss đã ra. Trước đó Dò Boss báo "chưa sẵn sàng" và không tốn hồi chiêu.

## 2. Vai trò chức năng (chọn 1 trong 3)

- Đầu trận mỗi người nhận ba vai trò ngẫu nhiên và có 20 giây để chọn. Không chọn thì máy chủ chọn giúp.
  Trong lúc chọn vẫn di chuyển được.
- **Gián điệp cũng chọn vai trò từ cùng danh sách, với cùng tác dụng.** Nhờ vậy vai trò không làm lộ phe.
- Vai trò là bí mật. Bảng kết quả cuối trận mới công bố.

| Vai trò | Tác dụng |
|---|---|
| **Quân y** | Cứu đồng đội mất 3 giây thay vì 5, người được cứu có 50 máu thay vì 30 |
| **Vệ sĩ** | Người khác trong 4 m quanh mình nhận ít hơn 20% sát thương từ Boss |
| **Trinh sát** | Tiếng chạy của mình vang bằng nửa bình thường; thể lực dài hơn 30% |
| **Thợ săn** | Gây thêm 25% sát thương khi Boss đang choáng hoặc đứng nghỉ sau đòn |
| **Hậu cần** | Thấy vật phẩm trong 15 m trên bản đồ; hộp cứu thương hồi thêm 20 máu |
| **Bền bỉ** | Khi gục có 70 giây để chờ cứu thay vì 45 |
| **Phát ngôn viên** | Gọi họp được hai lần mỗi trận |
| **Điều tra viên** | Một lần mỗi trận (phím H): biết nghề thật của người đứng trong 2 m. Người đó không được báo |

Bộ sơ cứu vẫn cứu trong 2 giây, không cộng thêm với Quân y.

### Bổ sung: thêm 8 vai trò (chưa duyệt, hoãn tới sau khi mở rộng bản đồ)

| Vai trò | Tác dụng |
|---|---|
| **Thợ điện** | Vẫn làm được nhiệm vụ ở trạm mất điện trong 30 giây đầu |
| **Quân khí viên** | Súng mình nhặt có thêm 30% đạn; lựu đạn nổ rộng hơn 20% |
| **Khuân vác** | Mang được hai vật phẩm |
| **Mồi nhử** | Mỗi 90 giây (phím H) tạo tiếng động cách tới 12 m; Boss tới xem nếu chưa đuổi ai |
| **Cảnh giác** | Được báo khi Boss vào trong 15 m, không biết hướng |
| **Giám định viên** | Kiểm tra trạm mất 1 giây thay vì 2, và biết trạm bị phá cách đây bao lâu |
| **Thư ký** | Sau mỗi cuộc họp biết một lá phiếu ngẫu nhiên: ai bầu cho ai |
| **Điều phối viên** | Bản đồ hiện trạm nào đang có người làm, không hiện tên |

Mỗi nhóm cho một lựa chọn; tối đa hai người mỗi vai trò trong một trận.

- Sống sót: Quân y, Vệ sĩ, Bền bỉ, Trinh sát, Cảnh giác.
- Chiến đấu và đồ: Thợ săn, Quân khí viên, Hậu cần, Khuân vác, Mồi nhử.
- Thông tin và phối hợp: Điều tra viên, Phát ngôn viên, Giám định viên, Thư ký, Điều phối viên, Thợ điện.

Điều tra viên chuyển từ phím V sang H, vì V giờ dùng để kiểm tra trạm.

## 3. Camera giám sát

- Mười ba camera cố định: mỗi khu một chiếc, thêm một chiếc ở tầng lửng phòng kỹ thuật (tám chiếc trước khi có [cánh đông](adr/0015-east-wing.md)).
- Ba màn hình theo dõi, ở sảnh, phòng làm việc và phòng an ninh. Đứng gần nhấn E để xem, A/D đổi camera, E để thoát.
- Người đang xem đứng yên, không thấy xung quanh mình và vẫn bị tấn công. Người khác thấy rõ họ đang xem.
- Khu mất điện thì camera khu đó tối. Màn hình mất điện thì không xem được. Tắt cầu dao tổng thì mất tất cả.
- Gián điệp thêm một mục trong bảng phá hoại (phím R): **Che camera** khu mình đang đứng trong 45 giây, hồi 60 giây.
  Màn hình báo "mất tín hiệu", không nói ai làm.
- Máy chủ chỉ gửi những người camera nhìn thấy, chỉ khi đang xem, nên không tạo ra cách gian lận mới.
- Màn hình chuyển góc nhìn chính sang camera thay vì vẽ thêm một hình, nên không vẽ cảnh hai lần.

## Thứ tự làm

1. Camera giám sát, vì Operator cần tới nó.
2. Tám kỹ năng nghề và tám bản của Gián điệp.
3. Tám vai trò, màn hình chọn vai trò, bảng kết quả.

Sau mỗi bước: test luật trên máy chủ, test hai trình duyệt, và kiểm tra rằng dữ liệu gửi đi không lộ phe hay vai trò.
Sau bước 3 đo lại nhịp máy chủ với 60 người. Cân bằng cần các trận với người thật, bot không thay được.

## Không nằm trong đợt này

MVP, bản đồ và Boss thứ hai, chạy code thật, nhiệm vụ phối hợp nhiều nghề, tài khoản, Rank.
