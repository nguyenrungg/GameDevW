# 10. Âm thanh tự tổng hợp, phát bằng Audio V2

Ngày 2026-12-30. Trạng thái: áp dụng.

**Quyết định**
- Mọi âm thanh do `scripts/audio/sounds.mjs` tạo từ tiếng ồn và các tần số. Không tải mẫu nào về, nên không có câu hỏi về giấy phép.
  Muốn đổi một tiếng thì sửa vài con số rồi chạy lại.
- Client dùng Audio V2 của Babylon.js. Chỉ khởi động sau cú nhấp hoặc phím đầu tiên, vì trình duyệt không cho phát tiếng trước đó.
- Tai đặt ở đầu nhân vật, không ở camera. Tường nằm giữa làm tiếng nhỏ còn 40%.
- Định dạng Ogg Opus, tổng 1 MB. Safari cũ (trước 18.4) có thể không đọc được; khi đó game vẫn chạy, chỉ không có tiếng.

**Âm thanh không được lộ bí mật**
- Tiếng gắn với một người (vung vũ khí, trúng đòn, bước chân) chỉ phát khi máy chủ cho thấy người đó.
- Gục, gọi cứu và được cứu vốn được báo cho mọi người. Nếu không thấy người đó thì tiếng không có hướng.
- Phá hoại không có tiếng riêng. Kết quả bỏ phiếu luôn cùng một tiếng, dù đúng hay sai Gián điệp.
- Boss chỉ phát tiếng bước và tiếng gầm gừ khi được nhìn thấy. Muốn nghe nó sau tường thì máy chủ phải gửi thêm
  thông tin, và đó là thay đổi luật chơi. Cú đánh của Boss vẫn nghe được qua tường, vì máy chủ gửi vị trí cú đánh cho mọi người.

**Ràng buộc kỹ thuật**
- Chính sách bảo mật của trang cấm địa chỉ `data:`. Vì vậy Vite không được nhúng tệp `.ogg` nhỏ, và mẹo của Babylon cho nút
  tắt tiếng iPhone bị tắt.
- Mỗi vòng lặp mang thêm 0,1 giây ở hai đầu, để bộ nén không tạo tiếng tách ở chỗ nối.
- Ba tiếng báo trước đòn của Boss dài đúng bằng `windup` trong `config.ts`. `audio.test.ts` kiểm tra điều này.

**Đo được.** Khởi động âm thanh chặn luồng chính 11–50 ms, một lần. Sau đó không thấy khung hình nào dài hơn so với khi tắt âm thanh.

**Chỉ nối những gì đang phát.** Bản đầu tiên nối sẵn khoảng 100 nguồn âm và cho 9 vòng lặp chạy im lặng. Trình duyệt vẫn tính
tất cả, tốn thêm khoảng 0,15 nhân CPU cho mỗi game. Giờ mỗi nguồn chỉ được nối trong lúc phát, vòng lặp dừng khi đã tắt dần, và
vị trí tai cập nhật 20 lần mỗi giây. Phần tốn thêm còn khoảng 0,02 nhân, gần mức nhiễu của phép đo.
