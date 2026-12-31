# GDD: các điểm cần quyết định

Rà soát `docs/GDD.md` ngày 2026-12-29. "Đề xuất" là gợi ý, chưa được duyệt.

## Đã chốt (người dùng duyệt ngày 2026-12-29)

- **Nhiệm vụ:** nhiệm vụ chính gỡ dần giáp Boss; nhiệm vụ phụ cho vũ khí và hồi máu. (câu 1)
- **Boss:** thả khi xong một số nhiệm vụ chính, muộn nhất ở phút thứ 5 của trận 15 phút. (câu 2) *(Đã thay ngày 2026-12-30: chỉ Gián điệp thả được Boss và trận không giới hạn thời gian, xem [ADR 0016](adr/0016-containment-and-awakening.md).)*
- **Bắn nhau:** người chơi gây được sát thương cho nhau, nhưng giảm bớt. (câu 6)
- **Downed:** 45 giây để được cứu, đồng đội giữ E 5 giây; mọi người đều gục thì phe Boss thắng. (câu 7, 8)
- **Nhiệm vụ IT:** Phase 3 chỉ dùng dạng mô phỏng, chưa chạy code thật. Từ 2026-12-31 có thêm sửa bằng tay, tìm linh kiện, lắp ráp máy, đi kiểm tra: [ADR 0018](adr/0018-task-forms.md).

Chốt thêm trước Phase 4:

- **Gián điệp:** máy chủ chọn ngẫu nhiên. 5-7 người: 1; 8-11: 2; 12-15: 3. Thắng cùng phe Boss. (câu 4)
- **Họp:** mỗi người gọi được một lần mỗi trận tại phòng họp. Thảo luận và bỏ phiếu 60 giây (thay cho 90 giây trong
  GDD), người bị loại thành Ghost, đồng hồ trận tạm dừng. (câu 3)
- **Vai trò chức năng:** đã làm ngày 2026-12-31, tám vai trò: [ADR 0017](adr/0017-functional-roles.md). (câu 5)

## Cần trước Phase 3 (Core Gameplay)

1. **Nhiệm vụ giúp thắng Boss như thế nào?** GDD không nêu tác dụng của nhiệm vụ lên Boss.
   Đề xuất: nhiệm vụ chính gỡ giáp Boss theo từng mốc; nhiệm vụ phụ cho vũ khí, hồi máu, thông tin.
2. **Boss được thả khi nào?** Đề xuất: khi xong một số nhiệm vụ chính, hoặc muộn nhất ở phút thứ 5.
3. **Cuộc họp dùng để làm gì?** Có thời gian họp 90 giây nhưng chưa có cách gọi họp, bỏ phiếu hay hậu quả.
   Đề xuất: mỗi người gọi một lần; bỏ phiếu kín; người bị chọn mất kỹ năng thay vì bị loại; đồng hồ trận dừng.
4. **Gián điệp được chia như thế nào?** Nếu nằm trong ba vai trò ngẫu nhiên để chọn thì không kiểm soát được số lượng.
   Đề xuất: máy chủ chọn trước, 5-7 người: 1; 8-11: 2; 12-15: 3.
5. **"Vai trò chức năng" gồm những gì?** GDD chưa có danh sách.
6. **Người chơi có gây sát thương cho nhau không?** GDD ghi PvP nhưng không có luật bắn đồng đội.
   Đề xuất: có, sát thương giảm, vì phe thường cần cách đối phó Gián điệp.
7. **Tất cả người phe thường đã Downed hoặc Ghost thì sao?** Đề xuất: phe Boss thắng ngay.
8. **Thời gian Downed** và số lần được cứu. Đề xuất: 45 giây, giữ E 5 giây, mỗi lần sau ngắn hơn.

## Cần trước Phase 1-2

9. **Phím ngồi và phím dùng vật phẩm phụ** chưa có. Đề xuất: C và Q. Không dùng Ctrl vì Ctrl+W đóng tab.
10. **Thử nghiệm với ít hơn 5 người**: cần chế độ phát triển hoặc bot. Đề xuất: có, chỉ bật ở máy chủ phát triển.
11. **Máy tối thiểu.** Đề xuất: laptop văn phòng 4 năm tuổi, đồ họa tích hợp, 30 fps ở mức Low.

## Cần trước Phase 4-5

12. **Boss có trúng người Downed bằng đòn diện rộng không?** GDD chỉ nói Boss không chủ động tấn công.
13. **Công thức Rank**, và Rank khi thoát giữa trận.
14. **Giao tiếp**: chat chữ, voice hay ping? Ảnh hưởng tới suy luận và kiểm duyệt.

## Rủi ro lớn

- **Viết code trong trận 15 phút** có Boss săn đuổi: bài Hard dễ quá dài. Đề xuất giới hạn 20-90 giây mỗi bước.
- **Sandbox nhiều ngôn ngữ** là phần đắt và rủi ro nhất. Đề xuất Phase 3 chỉ dùng nhiệm vụ mô phỏng, thêm
  sandbox JavaScript sau, rồi mới tới ngôn ngữ khác.
- **15 người, Boss và 3D trên máy văn phòng**: đo hiệu năng ngay từ Phase 1, không đợi Phase 5.
