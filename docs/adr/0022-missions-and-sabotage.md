# ADR 0022: Nhiệm vụ theo nghề, mini-game, phá hoại và lợi thế trước Boss

Ngày: 2026-12-31. Trạng thái: đã làm. Thay cách chia nhiệm vụ của [ADR 0018](0018-task-forms.md). Năm dạng cũ vẫn còn qua `TASK_FORM`, chỉ để thử nghiệm. Luật thắng thua của [ADR 0016](0016-containment-and-awakening.md) không đổi.

## Các phần tách nhau

| Phần | Tệp | Việc |
|---|---|---|
| Nhiệm vụ | `match/missions.ts`, `match/TaskBoard.ts` | 40 nhiệm vụ, chia cho trận, từng bước, việc cho hai người, sự cố có hạn giờ |
| Mini-game | `match/minigames.ts`, `match/questions.ts` | Sinh đề ngẫu nhiên và chấm, chỉ ở máy chủ |
| Phá hoại | `match/Sabotage.ts` | Hồi chiêu, khu bị cắt mạng, camera bị che, dấu vết làm giả |
| Trạng thái hệ thống | `match/Systems.ts` | Năm hệ thống, mỗi hệ thống một trong năm trạng thái |
| Giao diện | `ui/MiniGame.tsx`, `game/StationModels.ts` | Vẽ mini-game; mười loại trạm 3D |

Mọi con số nằm ở `matchConfig` (`tasks`, `spy`, `edges`, `rewards`).

## Luật

- **Độ khó**: dễ một bước (1 điểm), vừa hai bước (2 điểm), khó ba bước (3 điểm). Bước sau đổi cơ chế, không chỉ dài hơn.
- **Nhiệm vụ chính** lần lượt lấy đủ năm mục tiêu trước khi lặp. **Nhiệm vụ phụ** luôn có phần thưởng. **Nhiệm vụ cá nhân** lấy từ nghề của người đó.
- Trong một trận không có hai nhiệm vụ chung trùng tên hay trùng trạm. Trạm được chọn theo loại phù hợp, hết thì dùng trạm bất kỳ. Seed chỉ máy chủ biết.
- **Danh sách chung không dựa vào nghề đang có**, vì như vậy sẽ lộ nghề thật. Ai cũng làm được mọi nhiệm vụ.
- **Đúng nghề** thấy gợi ý ngay và trả lời sai chỉ chờ 3 giây. Người khác chờ 6 giây, và có gợi ý sau hai lần sai. Sai không làm mất tiến độ.
- **Việc cho hai người**: hai người giữ V ở hai trạm trong vòng 6 giây. Trận từ 3 người mới có. Khi chỉ còn 3 người sống trở xuống, một người làm lần lượt trong 45 giây cũng được, để nhiệm vụ không bao giờ bị kẹt.
- **Sự cố khẩn cấp**: có 80 giây. Xong thì hết, không xong thì trạm hỏng.

## Lợi thế khi Boss thoát

Mức lợi thế bằng điểm đã làm chia tổng điểm của mục tiêu đó. Làm tiếp sau khi Boss thoát vẫn tăng.

| Mục tiêu | Lợi thế khi làm hết |
|---|---|
| Khôi phục nguồn điện | Mỗi 40 giây lưới điện giật Boss: choáng 2 giây, mất 1,2% máu. Cần cầu dao tổng và điện ở khu Boss đang đứng |
| Khôi phục hệ thống an ninh | Boss gây ít hơn 15% sát thương |
| Thu thập dữ liệu Boss | Đánh lúc Boss khựng hoặc choáng gây thêm 25% |
| Chuẩn bị trang bị diệt Boss | Súng và lựu đạn choáng quanh nút gọi họp, số lượng theo số người |
| Bảo vệ hệ thống giam giữ | Cửa phòng giam mở chậm thêm 12 giây, Boss mất sẵn 8% máu |

## Phá hoại

Hai trò mới: **cắt mạng cả khu** (60 giây hoặc tới khi có người giữ E ở một trạm trong khu) và **gây sự cố khẩn cấp** ở một trạm ngẫu nhiên. Trạm ngẫu nhiên để vị trí không chỉ ra người gây. Mỗi trò có hồi chiêu riêng, máy chủ giữ.

**Làm giả nhiệm vụ**: Gián điệp trả lời đúng nhưng đánh dấu làm giả; nhiệm vụ không tiến. Người đứng xem chỉ thấy câu hỏi mới, giống như sau một câu trả lời khác. Ai giữ V kiểm tra trạm trong vòng 120 giây sẽ biết có người làm giả ở đó, không biết là ai.

Không bao giờ gửi cho phe thường: ai phá, ai làm giả, hồi chiêu của Gián điệp, camera nào đang bị che (người đang xem camera tự thấy).

## Không làm, và vì sao

- **Khóa cửa tự động**: GDD không cho cửa khóa hay phá hủy ngoài cổng phòng giam, và cửa khóa có thể nhốt người chơi.
- **Mất điện ngẫu nhiên**: chỉ người chơi bật tắt cầu dao, theo yêu cầu trước.
- **Gián điệp trừ thẳng tiến độ nhiệm vụ chính**: lùi một bước vẫn là kỹ năng riêng của Gián điệp nghề Programmer như cũ.

## Giới hạn đã biết

- Trò nhớ chuỗi, khớp sóng, chỉnh camera và so ảnh phải gửi cho máy người chơi thứ cần nhìn. Người sửa client có thể tự giải chúng. Không ai báo khống được là đã xong, vì máy chủ chấm mọi câu trả lời và kiểm tra khoảng cách, điện, mạng, lượt làm.
- Trạm 3D dựng bằng mã từ khối cơ bản, không phải mô hình Blender như phòng và nhân vật.

## 40 nhiệm vụ


### Programmer

| Nhiệm vụ | Giúp mục tiêu | Thưởng khi là nhiệm vụ phụ | Ba bước |
|---|---|---|---|
| Sửa lỗi mã điều khiển lưới điện | Khôi phục nguồn điện |  | tìm dòng lỗi → xếp đoạn mã → đọc mã tìm kết quả |
| Ghép lại đoạn mã khóa cửa | Bảo vệ hệ thống giam giữ |  | xếp đoạn mã → tìm dòng lỗi → điền chỗ trống |
| Tìm lỗi logic của hệ thống an ninh | Khôi phục hệ thống an ninh |  | đọc mã tìm kết quả → tìm dòng lỗi → tìm dòng lỗi |
| Hoàn thiện thuật toán dự đoán Boss | Thu thập dữ liệu Boss |  | điền chỗ trống → đọc mã tìm kết quả → xếp đoạn mã |
| Khôi phục chương trình bị lỗi | Chuẩn bị trang bị diệt Boss | Năng lượng | tìm dòng lỗi → ghép mảnh dữ liệu → xếp đoạn mã |

### Network Engineer

| Nhiệm vụ | Giúp mục tiêu | Thưởng khi là nhiệm vụ phụ | Ba bước |
|---|---|---|---|
| Kết nối các nút mạng | Khôi phục hệ thống an ninh | Mạng ổn định | nối nút mạng → nối dây → nối nút mạng |
| Khôi phục đường truyền dữ liệu | Thu thập dữ liệu Boss |  | xoay cáp quang → nối dây → chọn tuyến |
| Sắp xếp tuyến truyền dữ liệu | Bảo vệ hệ thống giam giữ |  | chọn tuyến → chia lưu lượng → chọn tuyến |
| Sửa trạm mạng | Khôi phục nguồn điện | Mạng ổn định | nối dây → kiểm tra trạm ở khu khác → nối nút mạng |
| Cân bằng lưu lượng mạng | Khôi phục hệ thống an ninh |  | chia lưu lượng → **hai người** (chọn tuyến) → chia lưu lượng |

### Security Engineer

| Nhiệm vụ | Giúp mục tiêu | Thưởng khi là nhiệm vụ phụ | Ba bước |
|---|---|---|---|
| Xác thực quyền truy cập | Bảo vệ hệ thống giam giữ |  | xét thẻ → mã khóa từ manh mối → xét thẻ |
| Khôi phục hệ thống bảo mật | Khôi phục hệ thống an ninh |  | nhớ chuỗi đèn → mã khóa từ manh mối → xoay mạch điện |
| Giải mã khóa kho vũ khí | Chuẩn bị trang bị diệt Boss | Kho vật tư | mã khóa từ manh mối → giải mật mã → nhớ chuỗi đèn |
| Kiểm tra cảnh báo an ninh | Khôi phục hệ thống an ninh |  | tìm kẻ lạ trong nhật ký → kiểm tra trạm ở khu khác → tín hiệu giả |
| Thiết lập lại tường lửa | Bảo vệ hệ thống giam giữ |  | cổng tường lửa → thứ tự dựng lại tường lửa → chọn luật tường lửa |

### Technician

| Nhiệm vụ | Giúp mục tiêu | Thưởng khi là nhiệm vụ phụ | Ba bước |
|---|---|---|---|
| Sửa máy phát điện | Khôi phục nguồn điện |  | cầu dao cân tải → thứ tự khởi động máy phát → xoay ống làm mát |
| Thay linh kiện hỏng | Khôi phục nguồn điện | Đồ tự chế | tìm một linh kiện → linh kiện hỏng → nối dây |
| Nối lại mạch điện | Bảo vệ hệ thống giam giữ |  | xoay mạch điện → cầu dao cân tải → xoay mạch điện |
| Sửa thiết bị bị hỏng | Chuẩn bị trang bị diệt Boss | Đồ tự chế | linh kiện hỏng → núm vặn → nối dây |
| Khôi phục nguồn điện dự phòng | Khôi phục nguồn điện |  | nối dây → **hai người** (xoay mạch điện) → cầu dao cân tải |

### Analyst

| Nhiệm vụ | Giúp mục tiêu | Thưởng khi là nhiệm vụ phụ | Ba bước |
|---|---|---|---|
| Phân tích dữ liệu hành vi Boss | Thu thập dữ liệu Boss |  | đọc bảng số → cột bất thường → chọn câu truy vấn |
| Tìm dữ liệu bất thường | Khôi phục hệ thống an ninh | Năng lượng | cột bất thường → số bất thường → tín hiệu giả |
| Ghép mẫu dữ liệu | Thu thập dữ liệu Boss |  | ghép mảnh dữ liệu → dãy số tiếp theo → ghép mảnh dữ liệu |
| Khôi phục cơ sở dữ liệu | Chuẩn bị trang bị diệt Boss |  | thứ tự khôi phục dữ liệu → chọn câu truy vấn → ghép mảnh dữ liệu |
| Xác định tín hiệu giả | Bảo vệ hệ thống giam giữ |  | tín hiệu giả → khớp tín hiệu → cột bất thường |

### Operator

| Nhiệm vụ | Giúp mục tiêu | Thưởng khi là nhiệm vụ phụ | Ba bước |
|---|---|---|---|
| Điều khiển và sửa camera | Khôi phục hệ thống an ninh | Camera sạch | chỉnh camera → kiểm tra trạm ở khu khác → chỉnh camera |
| Giám sát phòng điều khiển | Bảo vệ hệ thống giam giữ |  | so ảnh camera → chọn báo động gấp nhất → so ảnh camera |
| Điều khiển cửa tự động | Bảo vệ hệ thống giam giữ |  | nhớ chuỗi đèn → núm vặn → mã khóa từ manh mối |
| Điều phối trạm vận hành | Khôi phục nguồn điện |  | chia ca → tính thời gian dừng → chia ca |
| Đồng bộ hệ thống giám sát | Khôi phục hệ thống an ninh | Camera sạch | khớp tín hiệu → **hai người** (so ảnh camera) → nhớ chuỗi đèn |

### Researcher

| Nhiệm vụ | Giúp mục tiêu | Thưởng khi là nhiệm vụ phụ | Ba bước |
|---|---|---|---|
| Thu thập mẫu nghiên cứu | Thu thập dữ liệu Boss |  | kính hiển vi → thứ tự lấy mẫu → kính hiển vi |
| Phân tích năng lượng của Boss | Thu thập dữ liệu Boss |  | khớp sóng Boss → tính phản ứng → khớp sóng Boss |
| Hiệu chỉnh thiết bị nghiên cứu | Chuẩn bị trang bị diệt Boss | Năng lượng | núm vặn → kính hiển vi → khớp sóng Boss |
| Thu thập dữ liệu về Boss | Thu thập dữ liệu Boss |  | tín hiệu giả → **hai người** (tính phản ứng) → cột bất thường |
| Hoàn thiện thiết bị diệt Boss | Chuẩn bị trang bị diệt Boss |  | tìm rồi lắp ba linh kiện → tìm rồi lắp ba linh kiện → núm vặn |

### Support

| Nhiệm vụ | Giúp mục tiêu | Thưởng khi là nhiệm vụ phụ | Ba bước |
|---|---|---|---|
| Chuẩn bị vật phẩm hồi phục | Chuẩn bị trang bị diệt Boss | Tiếp tế y tế | thứ tự sơ cứu → phân loại → núm vặn |
| Tiếp tế cho đồng đội | Chuẩn bị trang bị diệt Boss | Tiếp tế y tế | tìm một linh kiện → phân loại → chất thùng |
| Khôi phục trạm hỗ trợ | Khôi phục nguồn điện | Tiếp tế y tế | nối dây → chọn người cần giúp trước → cầu dao cân tải |
| Vận chuyển tài nguyên | Bảo vệ hệ thống giam giữ | Kho vật tư | chất thùng → kiểm tra trạm ở khu khác → chất thùng |
| Chuẩn bị trang bị chiến đấu | Chuẩn bị trang bị diệt Boss | Kho vật tư | phân loại → thứ tự chuẩn bị trang bị → linh kiện hỏng |

### Sự cố khẩn cấp

- Khẩn cấp: máy chủ quá nhiệt (xoay ống làm mát)
- Khẩn cấp: quá tải lưới điện (cầu dao cân tải)
- Khẩn cấp: có người dò mật khẩu (tìm kẻ lạ trong nhật ký)
- Khẩn cấp: nhiễu tín hiệu giám sát (khớp tín hiệu)
- Khẩn cấp: rò rỉ dữ liệu (cổng tường lửa)
- Khẩn cấp: rò chất làm mát ở kho (xoay ống làm mát)

## Đo được (i7-9700, R7 430)

**Lợi thế có tác dụng.** Bot đơn giản đấu trên luật thật từ lúc Boss thoát, 24 trận mỗi ô, nên chỉ dùng để so sánh, không dự báo người chơi thật. Tỷ lệ phe thường thắng:

| Người / Gián điệp | Nhiệm vụ đã xong | Có lợi thế | Tắt lợi thế |
|---|---|---|---|
| 5 / 1 | 30% | 4% | 0% |
| 5 / 1 | 60% | 46% | 25% |
| 5 / 1 | 90% | 46% | 42% |
| 10 / 2 | 30% | 4% | 8% |
| 10 / 2 | 60% | 21% | 8% |
| 10 / 2 | 90% | 42% | 13% |
| 15 / 3 | 30% | 13% | 13% |
| 15 / 3 | 60% | 25% | 8% |
| 15 / 3 | 90% | 38% | 29% |

Với 24 trận, mỗi ô có thể lệch khoảng 20 điểm phần trăm. Boss thoát sớm khi mới xong 30% thì phe thường gần như thua; cần chơi thử với người thật rồi mới chỉnh.

**Khung hình** (1080p, 15 nhân vật, mức Cao, game tự giảm chất lượng): phòng máy chủ 50,4 và 52,4 FPS khi không có trạm, 50,2 và 50,9 khi có; sảnh 59,0 và 60,0. Trạm thêm 15 đến 25 lệnh vẽ. Một lần đo sảnh khác bị bỏ vì số lệnh vẽ và mức chất lượng đổi giữa chừng.

**Máy chủ**, 4 phòng 60 người: 17,2 KB/s mỗi người, tick p99 15,6 ms, dài nhất 48,6 ms.
