# 16. Phòng giam ba lớp và Awakening

Ngày 2026-12-30. Trạng thái: áp dụng. Theo yêu cầu "Nâng cấp gameplay Boss & hệ thống Awakening".

![Báo động, cảnh cửa mở, thức tỉnh nhìn từ phe thường và từ Gián điệp, phân thân, kỹ năng](../images/awakening.jpg)

## Hai giai đoạn

**Thâm nhập.** Phe thường làm nhiệm vụ, sửa phá hoại, tìm Gián điệp. Gián điệp giấu mình và phá phòng giam.
**Boss Awakening.** Bắt đầu đúng một lần, khi Boss thoát. Mọi người xem cửa mở 4 giây, không ai di chuyển hay mất máu.
Sau đó mọi Gián điệp thức tỉnh, danh tính và nghề của họ được công khai, Boss săn phe thường.

## Phòng giam

| Lớp | Thiết bị | Bị phá khi |
|---|---|---|
| Nguồn điện | Bảng điều khiển máy phát, Tủ ắc quy | Thiết bị hỏng; riêng máy phát cũng tính khi cầu dao tổng ngắt |
| An ninh | Máy chủ camera, Bảng điều khiển cổng | Thiết bị hỏng |
| Cửa | Ba cổng song sắt | Hai lớp trên cùng bị phá, và Gián điệp đứng cạnh cổng nhấn E |

- Dưới 8 người, mỗi lớp cần hỏng một thiết bị. Từ 8 người, lớp an ninh cần hai. Từ 12 người, cả hai lớp cần hai.
- Cửa mở mất 30 giây. Sửa một thiết bị là cửa dừng, tiến độ lùi dần và 20 giây sau mới mở lại được. Không mở được trong 90 giây đầu trận.
- Mọi người thấy trạng thái các lớp, còn máy chủ không cho biết ai làm.
- Chỉ Gián điệp mở được phòng giam. Mỗi nhiệm vụ chính xong làm giáp Boss mỏng đi, phòng khi nó thoát.

## Thức tỉnh

Mọi Gián điệp: máu tối đa +25%, tốc độ +10%, sát thương +10%. Boss và Gián điệp không gây sát thương cho nhau, kể cả lựu đạn.
Kỹ năng mới dùng phím **X**, báo trước 0,8 giây. Trúng đòn hoặc lựu đạn choáng trong lúc đó là kỹ năng bị hủy.
Kỹ năng nghề cũ (phím G) vẫn còn.

| Nghề | Kỹ năng | Hồi / kéo dài / tầm | Cách chống |
|---|---|---|---|
| Programmer | Hai bản sao chạy ra các hướng | 35 s / 9 s / 14 m | Đánh trúng một lần là tan |
| Network | Dịch chuyển giữa các trạm mạng | 30 s | Ngắt điện khu có trạm đích |
| Security | Lá chắn cho mình (45) và Boss (3,5% máu) | 40 s / 8 s / 14 m | Bắn vỡ, hoặc lựu đạn choáng |
| Technician | Drone bắn người gần nhất | 40 s / 12 s / 9 m | Drone có 40 máu |
| Analyst | Cả phe biết vị trí người đang đứng | 40 s / 9 s / 30 m | Ngồi xuống |
| Operator | Trạm trong một khu mất kết nối, camera báo vị trí | 45 s / 12 s / một khu | Ngắt điện khu, hoặc ra khỏi khung hình |
| Researcher | Vùng làm đối thủ chậm và yếu | 40 s / 9 s / 5 m | Bước ra, hoặc lựu đạn choáng |
| Support | Hồi máu Boss (5%) và Gián điệp (40) | 45 s / 4 s / 10 m | Đánh trúng người đang truyền |

## Thắng thua

Sửa ngày 2026-12-30 theo yêu cầu: **trận không còn giới hạn thời gian.** Bản đầu có đồng hồ và phòng giam tự quá tải ở giữa trận; cả hai đã bỏ.

- **Boss còn bị nhốt:** phe thường thắng ngay khi xong mọi nhiệm vụ chính.
- **Boss đã thoát:** xong nhiệm vụ không còn đủ. Phe thường phải giết Boss và còn ít nhất một người sống.
- **Phe Boss thắng** khi phe thường không còn ai đứng vững, ở cả hai giai đoạn. Boss chết thì Gián điệp thua dù còn sống.
- Bỏ phiếu loại Gián điệp vẫn như cũ ở giai đoạn đầu. Sau khi Boss thoát thì không họp được nữa.
- Host chỉnh số Gián điệp và sức mạnh Boss (dễ, thường, khó) ở sảnh. Máu Boss và số Gián điệp tối đa tăng theo số người.

## Mã nguồn

- `match/Containment.ts`, `match/Awakening.ts`, `match/Boss.ts` là ba hệ thống riêng. `Match.ts` nối chúng lại.
- Con số ở `matchConfig.containment`, `matchConfig.awakening`, `matchConfig.boss`. Thiết bị của mỗi lớp ở `GameMap.containment`.
- Client chỉ gửi yêu cầu. Máu, sát thương, vị trí dịch chuyển và lúc thức tỉnh do máy chủ quyết định.
- Trước khi lộ diện, máy chủ không gửi danh tính Gián điệp cho phe thường. Bản sao và người thật mang số giả giống nhau, nên client không phân biệt được.
- Người vào lại giữa giai đoạn hai nhận đủ trạng thái như mọi người.
- Hiệu ứng ở `client/src/game/AwakeningFx.ts`: bộ đệm cố định cho mỗi loại, tối đa sáu lệnh vẽ dù có bao nhiêu Gián điệp. Mức Thấp dùng ít hạt hơn.
  Đường năng lượng và viền sáng nằm trong shader nhân vật có sẵn. Người bật "giảm chuyển động" không thấy đoạn phim và rung camera.

## Thay đổi so với luật cũ

- Boss không còn được thả theo giờ hay theo số nhiệm vụ, và trận không hết giờ. ADR 0004 và 0015 mô tả luật cũ.
- Boss không còn tấn công Gián điệp, và danh tính Gián điệp công khai sau khi Boss thoát.
- Người chơi mở được cổng phòng giam trong điều kiện trên. ADR 0015 ghi là không ai mở được.

## Cân bằng

`node scripts/balance.mjs` cho bot đấu trên đúng luật của máy chủ. Tỉ lệ phe thường thắng, 8 trận mỗi ô, Gián điệp mở được cửa khi đội đã xong:

| Người (Gián điệp) | 30% nhiệm vụ | 60% | 90% | 60%, không có Gián điệp |
|---|---|---|---|---|
| 5 (1) | 0% | 25% | 75% | 38% |
| 10 (2) | 13% | 25% | 13% | 75% |
| 15 (3) | 0% | 13% | 25% | 75% |

Bảng chỉ tính trận đánh sau khi Boss thoát. Bài mô phỏng không đo được phe nào nhanh hơn trong giai đoạn đầu.
Không trận nào kéo dài quá 15 phút đánh nhau.

Bot đánh đơn giản và số trận ít, nên bảng chỉ dùng để so các mức với nhau. Cần trận thật để chỉnh tiếp.

## Số đo

i7-9700, Radeon R7 430, Edge, 1080p, 15 nhân vật và Boss, tắt giới hạn khung hình, đo xen kẽ có và không có hiệu ứng (4 Gián điệp):

| Mức | Không hiệu ứng | Có hiệu ứng | Lệnh vẽ thêm |
|---|---|---|---|
| Thấp | 11,3 ms | 11,5 ms | 6 |
| Vừa | 18,7 ms | 18,6 ms | 6 |
| Cao | 20,4 ms | 19,4 ms | 5 |

Chênh lệch ở mức Vừa và Cao nằm trong sai số đo. Chạy lại bằng `node scripts/awakening-cost.mjs low|medium|high`.
Máy chủ, 60 người trong 4 phòng, có Boss và kỹ năng thức tỉnh: nhịp p99 9,0–11,9 ms (ngân sách 16), nhịp dài nhất 21–25 ms, tải về 17 KB/s mỗi người.

## Giới hạn

- Kỹ năng thức tỉnh dùng lại động tác có sẵn (tương tác, rơi), chưa có hoạt ảnh riêng cho từng nghề.
- Thay đổi trang phục là các tinh thể gắn lên người và ánh sáng, không phải mô hình quần áo mới.
- Test trong trình duyệt đi hết đường đi của Programmer. Bảy nghề còn lại có test trên máy chủ và ảnh chụp, chưa có test trong trình duyệt.
