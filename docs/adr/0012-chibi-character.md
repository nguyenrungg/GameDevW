# 12. Nhân vật chibi và màn chọn nhân vật

Ngày 2026-12-30. Trạng thái: đủ tám nhân vật.

**Quyết định**
- Mọi người chơi dùng mô hình `chibi.glb`, dựng theo ảnh mẫu của chủ dự án. `player.glb` cùng tệp nguồn được giữ nguyên nhưng client không tải nữa.
- Mô hình do `scripts/blender/chibi.py` tạo ra; `loft.py` là thư viện dựng hình. Tệp `chibi.blend` giữ các bộ phận rời trong nhóm "Parts" để sửa tay.
  Chạy lại script sẽ ghi đè phần sửa tay trong tệp đó.
- Hình dáng chỉ để nhìn. Khối va chạm (1,8 m, ngồi 1,2 m, bán kính 0,35 m), tốc độ và máu ở máy chủ không đổi, và giống nhau cho mọi người.
- Trong trận, phần xanh cobalt của trang phục nhận màu của từng người để phân biệt 15 người. Màn chọn nhân vật giữ màu gốc.
- Phụ kiện nghề có bản mới `chibi_<nghề>`, vẫn chỉ lấy từ nghề mà người chơi tự khai.
- Ảnh chụp trận đấu có thêm hai cờ `Reviving` và `Working`, để người khác thấy ai đang cứu hoặc đang thao tác. Mở cửa sổ phá hoại không bật cờ nào.
- Mắt là một xương riêng: client co nó theo chiều cao để chớp mắt.

**Màn chọn nhân vật** (nút "Thời trang" ở menu)
- Cùng căn phòng với menu; camera tiến lại gần và bệ nổi lên từ sàn (`game/Showroom.ts`, `ui/menu/CharacterScreen.tsx`).
- Xoay 360 độ bằng cách kéo, giữ nút mũi tên hoặc phím ← →. Nhấp đúp để quay về phía trước. "Tư thế" phát 14 hoạt ảnh.
- Không hiện số tiền như trong ảnh mẫu, vì chưa có ví. Mục chưa làm ghi "Sắp ra mắt".
- Bấm một ô thì nhân vật đó đứng lên bệ. Chỉ "Xác nhận" mới lưu; "Quay lại" trả về nhân vật cũ.
- Lựa chọn lưu trong trình duyệt (`its.character`), cùng chỗ với tên người chơi, vì chưa có tài khoản. Nó được gửi lên khi tạo phòng hoặc vào phòng.

**Tám nhân vật** (`shared/src/content/looks.ts`, theo thứ tự trên màn chọn)
- `default snow kitty sunny hooded ruby neko comet`. Người chơi chỉ thấy "Nhân vật 2" cùng mô tả ngoại hình: không tên riêng, chỉ số hay nghề.
- Mỗi nhân vật là một GLB riêng: tóc, mũ, tai nghe, áo và bảng màu dựng riêng; thân, bộ xương, tư thế gốc và 17 clip giống hệt `chibi.glb` (có test so từng xương).
- `PlayerView.look` chỉ để vẽ. Máy chủ chỉ nhận mã trong danh sách và không luật nào đọc nó; test chạy cùng một trận với cả tám mã và so kết quả.
- Trong trận, chi tiết màu nhấn trên trang phục nhận màu của từng người như trước; màn chọn giữ màu gốc.
- GLB chỉ tải khi có người dùng, được đếm số người dùng và giải phóng khi người cuối cùng bỏ đi. `chibi.glb` luôn có sẵn và đứng thay trong lúc chờ tải hoặc khi tải lỗi.

**Nhân vật ở menu chính**
- Cùng một mô hình và bệ với màn chọn nhân vật. Nó đứng gần camera, vị trí tính theo đơn vị của trang (`HOME` trong `MenuStage.ts`, đi đôi với `.showcase` trong `menu.css`).
- Khi mở màn chọn, camera và nhân vật cùng di chuyển nên nhân vật đứng yên trên màn hình, căn phòng lướt qua phía sau.
- Trong lúc mô hình đang tải, hoặc nếu không tải được, ảnh `chibi-figure.webp` hiện ở đúng chỗ đó.
- `npm run menu:character` tạo lại ba ảnh: thẻ, toàn thân, ảnh đại diện.

**Thêm nhân vật sau này**
1. Thêm kiểu dáng vào `scripts/blender/roster_looks.py` và mã vào `scripts/asset-pipeline/looks.mjs`; dựng, nén, tạo ảnh (xem ASSET-PIPELINE).
2. Thêm mã vào `shared/src/content/looks.ts` và mô tả vào `ui/menu/characters.ts`. Lưới hiện có tám ô.

**Số đo** (R7 430, 1920×1080, mức Thấp, 15 nhân vật, một cửa sổ game khác đang chiếm khoảng 87% card; ba lượt xen kẽ)
- Nhân vật cũ: sảnh 22, hành lang 22 khung hình mỗi giây. Nhân vật mới: 21 và 23. Không khác nhau ngoài sai số.
- Chưa đo lại khi card rảnh. Lần đo trước với nhân vật cũ đạt 60.
- `chibi.glb` 957 KB, 14.972 tam giác, 1 vật liệu; bản xa (từ 10 m) 3.600 tam giác. Màn chọn nhân vật: 32 lệnh vẽ.

- Tám nhân vật: 855–974 KB mỗi GLB (tải khi cần), 11.508–14.972 tam giác, 1 vật liệu, bản xa 3.600 tam giác. glTF Validator: 0 lỗi.
- Sảnh, mức Thấp, 1920×1080, 15 người trong khung hình, ba lượt xen kẽ, card vẫn bị cửa sổ khác dùng chung: toàn nhân vật đầu tiên 26,2–27,9; trộn tám loại 26,1–28,4 khung hình mỗi giây. 109–111 lệnh vẽ ở cả hai.
  Khi mọi người rời đi, bảy GLB được giải phóng hết. Đổi qua cả tám hai vòng ở màn chọn: số texture, vật liệu và mesh trở về đúng như ban đầu.

- Menu chính, cùng điều kiện: ảnh phẳng cũ 14, nhân vật 3D 15 khung hình mỗi giây; 33 lệnh vẽ thay vì 27.

**Giới hạn**
- Đầu rộng hơn khối va chạm, nên tóc có thể chạm nhẹ vào tường khi đứng sát.
- Khi ngồi, hình cao khoảng 1,5 m còn khối va chạm cao 1,2 m: tóc có thể ló ra trên vật che dù không bị bắn trúng ở đó.
- Trong trận, màu người chơi phủ lên chi tiết nhấn, nên áo của nhân vật 6 chẳng hạn có thể ngả tím. Màn chọn luôn là màu gốc.
- So với ảnh mẫu: mũ trùm (5, 7) tròn hơn, mũ bảo hiểm (8) có hai vây nhỏ, mái tóc chia lọn rõ hơn, biểu tượng được vẽ lại đơn giản, nhân vật 5, 7, 8 có thêm túi nhỏ sau lưng.
- Chưa thử trên máy có card rời mạnh, điện thoại hay Firefox, và chưa thử 15 máy thật cùng lúc.
- Chưa có miệng và biểu cảm khuôn mặt.
