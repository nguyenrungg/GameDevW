# Định hướng hình ảnh

**Phong cách:** kinh dị khoa học viễn tưởng cách điệu. Khu nghiên cứu ngầm B2, vẫn hoạt động nhưng đã lâu không ai bảo trì.

## Quy tắc
1. **Nền tối và lạnh, màu ấm là tín hiệu.** Cam: nguy hiểm, tay vịn, van. Đỏ: thiết bị khẩn cấp. Xanh ngọc: chỉ dành cho mẫu vật và lõi AI sinh ra nó.
2. **Mỗi phòng có một điểm nhìn chính** thấy được ngay từ cửa. Phòng kỹ thuật: bể cách ly 07. Sảnh: vòng đèn trên huy hiệu B2.
   Hành lang: cửa phong tỏa B3 ở đầu tây, lối sang cánh đông ở đầu kia.
   Phòng làm việc: mảng trần sập giữa dãy cửa sổ giả. Phòng họp: khung đèn trên bàn dài và tường màn hình.
   Phòng máy chủ: lỗ trần nơi Kernel Panic từng chui xuống, trước khi bị bắt nhốt. Nhà kho: container treo trên cầu trục và cửa cuốn bị cào.
   Hành lang đông: cổng song sắt giữa hai đèn cam. Căng tin: quầy ăn dưới bảng "Thực đơn hôm nay". Phòng máy phát: hai máy diesel, một chạy một tắt.
   Phòng an ninh: cửa kính nhìn sang phòng nhốt Boss. Phòng nhốt Boss: vòng giam trên sàn và vành đỏ treo phía trên.
3. **Đọc được đường đi.** Cửa, cầu thang và mép sàn có sọc vàng đen. Lối đi có vạch sơn. Chỗ cần chơi luôn đủ sáng.
4. **Chi tiết phải có lý do.** Ống dẫn chạy tới một máy, dây chạy tới một tủ, giấy tờ nói về mẫu vật.
5. **Hai lớp độ lớn:** khối lớn phẳng và tối, chi tiết nhỏ tập trung ở mép, khung và thanh ngang tầm mắt.
6. **Không để lộ vai trò bí mật** qua hình dáng hay phụ kiện nhân vật.

## Màu (tuyến tính, dùng trong `lab.py`)
| Tên | Giá trị | Dùng cho |
|---|---|---|
| LOWER | 0.115 0.15 0.175 | Tấm tường dưới, thân máy |
| UPPER | 0.33 0.375 0.385 | Tấm tường trên |
| RIB | 0.05 0.06 0.07 | Khung, dầm |
| ORANGE | 0.62 0.17 0.025 | Tay vịn, nắp, ống nguy hiểm |
| RED | 0.42 0.03 0.02 | Khẩn cấp |

## Chất liệu riêng của từng khu
| Khu | Sàn | Tường | Ánh sáng khi có điện |
|---|---|---|---|
| Phòng làm việc | Thảm xanh xám | Be cũ, nẹp xanh | Tấm đèn trần trắng, cửa sổ giả |
| Phòng họp | Sàn gỗ ghép, thảm đỏ | Ốp gỗ tối | Ấm, dồn vào bàn |
| Phòng máy chủ | Tấm sàn nâng, lưới thép | Xanh đen | Rất tối, vạch xanh ngọc, đèn LED |
| Nhà kho | Bê tông, vạch vàng | Vàng đất | Đèn chụp vàng ấm |
| Hành lang đông | Tấm xám, lưới thép giữa | Xám đen, nẹp đỏ | Như hành lang, đỏ dần về phía cổng |
| Căng tin | Gạch ca rô cũ | Gỗ, chân xanh lá | Đèn chụp ấm trên bàn |
| Phòng máy phát | Bê tông dính dầu | Xanh ô liu, nẹp vàng | Đèn chụp vàng, đèn báo trên máy |
| Phòng an ninh | Thảm xanh đen | Xanh thép | Tấm đèn lạnh, màn hình, bàn sơ đồ xanh ngọc |
| Phòng nhốt Boss | Tấm bê tông xước | Xám trần, nẹp đỏ | Đỏ ở giữa, vàng ở bốn góc |

## Ánh sáng
| | Có điện | Mất điện |
|---|---|---|
| Nguồn chính | Đèn ống trắng xanh | Đèn khẩn cấp đỏ |
| Phụ | Bể xanh ngọc, đèn cam ở cửa | Bể còn sáng yếu nhờ pin, vạch cam ở cầu thang |
| Màn hình | Sáng | Tắt |
| Chuyển cảnh | Đèn nháy rồi bật | Đèn tắt theo nhịp, đèn đỏ lên dần |

Chỉ công tắc và Gián điệp làm mất điện. Hình ảnh không bao giờ tự làm mất điện.

## Nhân vật
- **Người chơi:** bộ đồ kín, kính đen che mặt. Màu áo là cách duy nhất để phân biệt, nên thân, tay và mũ luôn mang màu của người chơi.
- **Phụ kiện nghề** theo nghề người chơi *tự khai*. Nghề thật không bao giờ được gửi cho người khác. Không khai thì không có phụ kiện.
- **Kernel Panic:** thịt, xương, và phần cứng máy chủ mọc lẫn vào nhau. Màn hình vỡ là khuôn mặt, lõi sau xương sườn là điểm sáng.
  Lõi và mặt sáng dần theo giai đoạn, và bùng lên khi báo trước đòn.
- Mỗi đòn có dáng riêng nhận ra được từ xa: giơ hai tay (đập), chống tay cúi thấp (lao), cuộn người ôm lõi (xung).
- Vật phẩm trên sàn có quầng sáng xanh, để vẫn tìm được khi mất điện.
