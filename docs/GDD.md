# GAME DESIGN DOCUMENT (GDD)
## Multiplayer IT Survival – Version 1.0

### 1. Tổng quan dự án

- **Thể loại:** Multiplayer, Social Deduction, Co-op Survival, PvE, PvP.
- **Nền tảng:** Trình duyệt web.
- **Số người chơi:** 5–15 người/phòng.
- **Góc nhìn:** Third-Person Shooter (TPS).
- **Phong cách đồ họa:** Stylized 3D kết hợp Low-poly.
- **Đối tượng:** Người chơi yêu thích IT, lập trình, suy luận và phối hợp nhóm.
- **Mô hình:** Phòng riêng, Host tạo phòng và chia sẻ mã mời.

### 2. Công nghệ dự kiến

| Thành phần | Công nghệ |
|---|---|
| 3D Engine | Babylon.js |
| Ngôn ngữ | TypeScript |
| Frontend | React |
| Backend | Node.js |
| Multiplayer | Socket.IO |
| Database | PostgreSQL |
| Vật lý | Babylon.js Havok hoặc giải pháp nhẹ hơn sau benchmark |

Server authoritative: máy chủ quản lý trạng thái trận đấu, sát thương, nhiệm vụ, AI, vai trò bí mật và kết quả. Host không có quyền can thiệp gameplay.

### 3. Gameplay cốt lõi

Một trận đấu gồm:
1. Người chơi tham gia Lobby.
2. Chọn nghề IT.
3. Chọn một vai trò chức năng từ ba lựa chọn ngẫu nhiên.
4. Hoàn thành nhiệm vụ chính, nhiệm vụ phụ và nhiệm vụ cá nhân.
5. Gián điệp phá hoại và hỗ trợ Boss.
6. Boss được thả ra và săn người chơi.
7. Người chơi tìm cách tiêu diệt Boss trước khi hết giờ.

**Điều kiện chiến thắng:**
- Phe thường: tiêu diệt Boss.
- Phe Boss: Boss sống sót đến hết thời gian.
- Gián điệp thuộc phe Boss; Boss thua thì Gián điệp cũng thua.

> **Bổ sung ngày 2026-12-30:** trận đấu có hai giai đoạn, Boss được thả bằng cách phá phòng giam ba lớp, và Gián điệp thức tỉnh khi Boss thoát.
> Trận không giới hạn thời gian. Phe thường thắng khi xong mọi nhiệm vụ chính lúc Boss còn bị nhốt; Boss thoát rồi thì phải hạ nó.
> Phe Boss thắng khi phe thường bị loại hết. Chi tiết và các điểm thay luật cũ: [ADR 0016](adr/0016-containment-and-awakening.md).

> **Bổ sung ngày 2026-12-31:** tám vai trò chức năng, chọn một trong ba trong sảnh chờ, trước khi chia phe: [ADR 0017](adr/0017-functional-roles.md), [ADR 0021](adr/0021-role-in-the-hall.md).

### 4. Hệ thống nghề IT

Người chơi tự chọn nghề, có thể khai báo sai nghề để đánh lừa người khác.

| Nghề | Chuyên môn |
|---|---|
| Programmer | Lập trình, sửa lỗi, thuật toán |
| Network Engineer | Mạng máy tính |
| Security Engineer | An ninh và kiểm soát truy cập |
| Technician | Phần cứng, thiết bị |
| Analyst | Phân tích dữ liệu |
| Operator | Camera, giám sát |
| Researcher | Nghiên cứu dữ liệu và Boss |
| Support | Hỗ trợ kỹ thuật |

Mỗi nghề tối đa hai người trong một trận. Hai người cùng nghề có thể nhận biến thể kỹ năng khác nhau.

Nghề không giới hạn người chơi chỉ làm nhiệm vụ thuộc chuyên môn của mình. Người chơi có thể hỗ trợ và thực hiện nhiệm vụ của nghề khác.

Kỹ năng nghề của Gián điệp được biến đổi thành kỹ năng phá hoại.

### 5. Hệ thống nhiệm vụ IT

Nhiệm vụ có ba cấp độ:
- Easy.
- Medium.
- Hard.

Nội dung bao gồm:
- Viết và sửa code.
- Đọc hiểu chương trình.
- Giải thuật.
- Cấu hình mạng.
- Xử lý lỗi hệ thống.
- Phân tích dữ liệu.
- Kiểm tra bảo mật.
- Quản lý thiết bị.

Hỗ trợ nhiều ngôn ngữ và công cụ phù hợp với từng chuyên ngành.

**Cách triển khai:**
- Nhiệm vụ quan trọng: thực thi code trong sandbox cô lập.
- Nhiệm vụ nhỏ: mô phỏng tương tác.
- Sandbox có giới hạn CPU, RAM và thời gian.
- Không được truy cập dữ liệu máy chủ hoặc dữ liệu người chơi.

Một số nhiệm vụ cần phối hợp nhiều chuyên ngành. Shared Editor cho phép một người chỉnh sửa tại một thời điểm; người khác quan sát và đóng góp ý kiến.

Điểm nhiệm vụ dựa trên đóng góp thực tế, độ chính xác, chất lượng và hiệu quả tùy loại nhiệm vụ.

> **Bổ sung ngày 2026-12-31:** thêm sửa máy bằng tay, tìm và lắp linh kiện, lắp ráp máy, đi kiểm tra thiết bị: [ADR 0018](adr/0018-task-forms.md).
> Cùng ngày: 40 nhiệm vụ theo tám nghề, mini-game, việc cần hai người, sự cố khẩn cấp, và lợi thế trước Boss từ nhiệm vụ đã xong: [ADR 0022](adr/0022-missions-and-sabotage.md).

### 6. Gián điệp

Gián điệp thuộc phe Boss.

Khả năng:
- Phá hoại nhiệm vụ và thiết bị.
- Tắt điện.
- Can thiệp camera.
- Hỗ trợ Boss săn người.
- Đánh dấu chủ động một người chơi để gửi vị trí gần đúng cho Boss.

> **Bổ sung ngày 2026-12-31:** cắt mạng cả khu, gây sự cố khẩn cấp, làm giả nhiệm vụ: [ADR 0022](adr/0022-missions-and-sabotage.md).

Thông tin định vị được cập nhật theo từng khoảng thời gian, không theo dõi liên tục.

Gián điệp nhận diện được đồng đội Gián điệp và biết nghề thật của họ.

### 7. Boss và AI

Mỗi bản đồ có Boss riêng.

Boss có thể:
- Truy đuổi và đổi mục tiêu.
- Phát hiện âm thanh.
- Tìm kiếm quanh vị trí cuối cùng phát hiện người chơi.
- Tuần tra khu vực lân cận khi mất dấu.
- Tấn công nhiều người trong cùng vùng ảnh hưởng.
- Bị làm choáng trong thời gian ngắn.
- Chuyển giai đoạn khi máu giảm.

Boss không phá hủy môi trường.

Khi máu giảm, Boss tăng độ hung hãn và mở khóa kỹ năng đặc biệt.

Thanh máu Boss luôn hiển thị. Khi chuyển giai đoạn, có cảnh báo màn hình, âm thanh và hoạt ảnh riêng.

### 8. Bản đồ và môi trường

Mỗi trận chọn một bản đồ độc lập, bao gồm nhiều khu vực kết nối.

Thiết kế:
- Tuyến đường chính.
- Nhiều tuyến đường phụ.
- Lối tắt và góc phục kích.
- Vật cản có va chạm thực tế.
- Không có hệ thống cửa khóa.
- Không có cơ chế phá hủy môi trường.

**Điện:**
- Một công tắc tổng và các công tắc khu vực.
- Mọi người chơi đều có thể thao tác.
- Mất điện làm tắt đèn chính và một số thiết bị.
- Đèn khẩn cấp tự bật với ánh sáng yếu.
- Camera chỉ ngừng hoạt động ở khu vực mất điện.

**Camera:**
- Mọi người chơi đều xem được camera.
- Operator có chức năng nâng cao.
- Không cần ghi video thực tế; sử dụng góc nhìn camera 3D cố định.

### 9. Di chuyển và chiến đấu

Điều khiển dự kiến:
- WASD: di chuyển.
- Chuột: xoay camera và ngắm.
- Shift: Sprint.
- Space: nhảy.
- E: tương tác.
- Chuột trái: tấn công.
- Tab: thông tin nhiệm vụ.

Sprint có thời gian sử dụng giới hạn và thời gian hồi phục.

Người chơi có thể ngồi xuống để:
- Giảm chiều cao nhân vật.
- Giảm đáng kể tiếng bước chân.
- Di chuyển chậm.
- Vẫn sử dụng vũ khí và tương tác bình thường.

Không có nút Dodge riêng. Người chơi né đòn bằng di chuyển và địa hình.

### 10. Vũ khí và vật phẩm

Mỗi người có hai ô trang bị:
1. Một vũ khí chính.
2. Một vật phẩm phụ.

Vũ khí có thể gồm kiếm, dao, rìu và súng.

Vật phẩm phụ có thể gồm lựu choáng, lựu đạn, lựu khói và vật phẩm hỗ trợ.

Vũ khí xuất hiện ngẫu nhiên trên bản đồ. Người chơi bị Downed có thể đánh rơi trang bị.

### 11. Downed và Ghost

Khi bị hạ gục:
- Nhân vật nằm bất động.
- Không thể tấn công hoặc tương tác.
- Có tín hiệu cầu cứu tự động và chủ động.
- Boss không chủ động tấn công người Downed.

> **Đổi ngày 2026-12-31:** bỏ tín hiệu cầu cứu tự động, chỉ còn tiếng gọi chủ động không nêu tên trong 40 m. Người khác không được báo ai gục, bị loại
> hay còn sống, và phe của người bị bỏ phiếu loại được giữ kín. Người còn sống nhắn tin được suốt trận: [ADR 0019](adr/0019-gameplay-hud.md).

Đồng đội có thể cứu bằng cách giữ E. Vật phẩm hỗ trợ giúp giảm thời gian cứu.

Khi được cứu, người chơi hồi một phần máu, dự kiến 30%.

Vật phẩm hồi máu:
- Không mang theo từ đầu trận.
- Xuất hiện với số lượng giới hạn.
- Có thể sử dụng cho bản thân hoặc đồng đội.

Nếu hết thời gian cứu hộ, người chơi trở thành Ghost.

Ghost:
- Chuyển góc nhìn giữa người chơi còn sống.
- Xem bản đồ tổng quan.
- Biết danh tính và vị trí Gián điệp.
- Không tương tác hoặc giao tiếp với người sống.
- Chỉ nhìn thấy Boss khi Boss nằm trong tầm nhìn của người đang được theo dõi.

### 12. Lobby và multiplayer

- Tối thiểu 5 người, tối đa 15 người.
- Host có quyền quản lý phòng.
- Host vẫn là người chơi bình thường.
- Thời gian mặc định: 15 phút. *(Đã bỏ ngày 2026-12-30: trận không giới hạn thời gian.)*
- Thời gian họp mặc định: 90 giây.
- Bản đồ mặc định: ngẫu nhiên.
- Người vào giữa trận chỉ được tham gia trận tiếp theo.
- Phòng chờ là một sảnh 3D dùng chung; mọi người vào trận cùng lúc. *(Từ 2026-12-31, [ADR 0020](adr/0020-3d-lobby.md).)*
- Host mất kết nối: chờ 15 giây rồi chuyển quyền Host.
- Kết thúc trận: hiển thị kết quả, sau 15 giây quay về Lobby.

### 13. Rank và tài khoản

Không có Level hoặc XP.

Rank liên tục, không reset mùa:
- Đồng: 0–499.
- Bạc: 500–999.
- Vàng: 1.000–1.499.
- Bạch Kim: 1.500–1.999.
- Kim Cương: 2.000–2.999.
- Cao Thủ: 3.000–4.499.
- Thách Đấu: 4.500+.

Rank có thể tăng hoặc giảm.

Tiền trong game chỉ dùng mua trang phục, phụ kiện, skin vũ khí và biểu cảm. Không có Pay-to-Win.

MVP được chọn dựa trên đóng góp tổng thể, không chỉ điểm số. MVP nhận danh hiệu trên hồ sơ.

### 14. Lưu trữ lịch sử

Hồ sơ lưu:
- Biệt danh và avatar.
- Rank.
- Số trận, thắng, thua và tỷ lệ thắng.
- Thành tích theo phe thường và Gián điệp.
- Thành tựu.

Lịch sử lưu 20 trận gần nhất, bao gồm bản đồ, vai trò, nghề, kết quả, điểm cá nhân và thay đổi Rank.

### 15. Nguyên tắc phát triển

Ưu tiên:
1. Chạy ổn định trên trình duyệt.
2. Hỗ trợ máy tính văn phòng.
3. Tối ưu 3D và mạng.
4. Server authoritative.
5. Không triển khai tính năng thừa nếu không tạo giá trị gameplay.

Không triển khai toàn bộ tính năng trong một lần.

### 16. Lộ trình MVP

**Phase 1 – Prototype**
- Nhân vật 3D.
- Camera TPS.
- Di chuyển, chạy, ngồi, nhảy.
- Một bản đồ mẫu.

**Phase 2 – Multiplayer**
- Tạo phòng riêng.
- Join bằng mã.
- Đồng bộ 5–15 người.
- Lobby và trạng thái người chơi.

**Phase 3 – Core Gameplay**
- Nghề IT.
- Nhiệm vụ.
- Vũ khí.
- Downed và Ghost.
- Điều kiện thắng thua.

**Phase 4 – Boss và Gián điệp**
- AI Boss.
- Kỹ năng Boss.
- Hệ thống phá hoại.
- Định vị mục tiêu.

**Phase 5 – Hoàn thiện**
- UI/UX.
- Âm thanh.
- Rank.
- Hồ sơ.
- Lịch sử.
- Tối ưu hiệu năng.

**Tiêu chí MVP:** Có thể tạo phòng, mời bạn bè, bắt đầu trận, hoàn thành nhiệm vụ, chiến đấu với Boss, xác định phe thắng và trở về Lobby.
