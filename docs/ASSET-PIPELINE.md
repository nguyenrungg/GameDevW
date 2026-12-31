# Quy trình tài sản 3D

```
npm run assets                 # đầy đủ: vật liệu, mô hình, nướng ánh sáng, xuất, nén, kiểm tra
npm run assets -- --draft      # ánh sáng nháp, khoảng một phút
npm run assets -- --no-bake    # giữ ánh sáng cũ; chỉ đúng khi hình học không đổi
npm run assets -- --room=lobby # chỉ một phòng: lab, corridor, lobby, office, meeting, server hoặc storage
npm run assets -- --characters # chỉ nhân vật, Boss, vũ khí và vật phẩm, khoảng hai phút
```
Cần Blender 5 (đã thử với 5.3). Nếu cài ở chỗ khác, đặt biến `BLENDER`.

| Bước | Tệp | Kết quả |
|---|---|---|
| Vật liệu PBR lặp | `scripts/blender/textures.py` | `assets/textures/*_{base,normal,orm}.png` |
| Biển báo, màn hình | `scripts/asset-pipeline/atlases.mjs` | `decals.png`, `signs.png`, `screens.png` |
| Bộ dựng hình | `scripts/blender/kit.py` | hộp vát cạnh, khối tròn xoay, ống, lăng trụ |
| Phần chung của các phòng | `scripts/blender/room.py` | tường, cửa, đèn, thùng, bàn, màn hình |
| Từng phòng | `lab.py`, `corridor.py`, `lobby.py`, `office.py`, `meeting.py`, `server.py`, `storage.py` | `assets/blender/scenes/<phòng>.blend` |
| Sảnh chờ 3D | `hub.py` (`--room=hub`) | `assets/blender/scenes/hub.blend`; kích thước khớp `shared/src/maps/hub.ts` |
| Vật liệu dùng chung | `scripts/blender/materials.py` | `materials.glb`, nơi duy nhất chứa texture |
| Tạc nhân vật | `scripts/blender/sculpt.py` | khối mềm (OpenVDB) → lưới mịn → lưới nhẹ, nướng chi tiết |
| Khung xương, hoạt ảnh | `scripts/blender/rig.py` | xương, trọng số, các đoạn hoạt ảnh, bản LOD |
| Nhân vật | `chibi.py`, thư viện `loft.py` | `assets/blender/scenes/chibi.blend` |
| Bảy nhân vật còn lại | `roster.py`, kiểu dáng từng người trong `roster_looks.py` | `assets/blender/scenes/chibi-<mã>.blend` |
| Boss; nhân vật cũ (không còn được tải) | `boss.py`, `player.py` | `assets/blender/scenes/{boss,player}.blend` |
| Vũ khí, vật phẩm, phụ kiện nghề | `props.py` | `props.blend` |
| Nướng ánh sáng | `scripts/blender/bake.py` | hai bản đồ ánh sáng, một ảnh phản chiếu |
| Xuất | `scripts/blender/export.py` | `assets/export/` (tạm, tạo lại được) |
| Lọc ảnh phản chiếu | `scripts/asset-pipeline/reflections.mjs`, do `optimize.mjs` gọi; cần Edge (hoặc `PW_CHANNEL=chrome`) | `<phòng>-reflections.env` |
| Nén và kiểm tra | `scripts/asset-pipeline/optimize.mjs` | `assets/models/{environments,characters}/` |

`node scripts/screenshots.mjs <thư mục> [low|medium|high]` chụp 80 góc trong trình duyệt thật, cần `npm run build:e2e -w @its/client` trước.

## Quy ước
- Script dùng **tọa độ của game** (mét, Y hướng lên). `kit.py` đổi sang Blender một lần duy nhất.
- `GEO_` là phần nhìn thấy, `SOCKET_` là chỗ gắn hiệu ứng, thuộc tính `fx` nói loại hiệu ứng.
- **Va chạm không nằm trong GLB.** Nó ở `packages/shared/src/maps/`, vì máy chủ và client phải dùng chung. Hình ảnh chỉ được
  nhô khỏi tường tối đa 16 cm ở tầm người chơi, nằm trên một hộp va chạm, hoặc cao hơn 2,7 m. Bình khí ở góc tường là ngoại lệ.
- Thứ gì chỉ chặn camera (trần, đầu cửa) nằm ở `CAMERA_ONLY` trong `GameClient.ts`.
- Sửa trong `lab.blend` sẽ mất khi chạy lại script. Muốn giữ thì sửa `lab.py`.

## Vì sao nướng ánh sáng
Không có đèn thời gian thực nào trong phòng. Mỗi điểm ảnh đọc một bản đồ ánh sáng, nên hàng chục đèn không tốn thêm gì.
Đổi trạng thái điện là đổi bản đồ. Nhân vật có bóng mềm dưới chân thay cho bóng đổ.

## Thêm một phòng
1. Viết `scripts/blender/<phòng>.py`: đặt `ROOM` và kích thước bên trong, chạy `room.py`, dựng hình, gọi `finish()`.
2. Thêm tên phòng vào `build.mjs` và `optimize.mjs`.
3. Thêm một mục vào `packages/client/src/game/rooms.ts`: đường dẫn, mái che, vật cản camera. Thêm các cửa vào `PORTALS`.
   Phòng chỉ được vẽ khi thấy được qua một chuỗi cửa từ phòng có camera (`portals.ts`).
4. Màu riêng của phòng: đặt lại `LOWER`, `UPPER`, `ACCENT`, `PANEL` sau khi chạy `room.py`.
5. Cửa giữa hai phòng đã dựng (`passages`): mỗi phòng dựng một nửa khung (`half=True`), để mỗi nửa theo điện của phòng mình.
   Cửa sang phòng chưa dựng: dựng cả khung.
6. Phòng nhỏ dùng bản đồ ánh sáng nhỏ hơn: hệ số `SMALLER` trong `build.mjs`.
7. Phần chuyển động (cổng phòng nhốt Boss) là lưới riêng, truyền vào `finish()` và khai trong `BORROW`: nó không được nướng mà mượn ánh sáng
   của mặt cố định gần nhất cùng hướng. Lưới có tên bắt đầu bằng `GEO_gate` được `RoomView` kéo lên khi cổng mở.

Dựng nhiều phòng một lần: `npm run assets -- --room=hall,canteen`.

## Nhân vật
- Xem trước khi nướng: `blender -b --factory-startup --python scripts/blender/chibi.py -- --draft --preview <đường dẫn đầy đủ và tiền tố>`.
  Đường dẫn tương đối bị Blender tính từ gốc ổ đĩa. `--views front,back` chọn góc; `--views card,figure` tạo ảnh cho menu, sau đó chạy `npm run menu:character`.
- Bảy nhân vật còn lại (`snow kitty sunny hooded ruby neko comet`): `blender -b --factory-startup --python scripts/blender/roster.py -- --who <mã> --pictures <đường dẫn đầy đủ của dự án>/assets/export/roster/<mã>`,
  sau đó `node scripts/asset-pipeline/optimize.mjs chibi-<mã>` và `npm run menu:character -- <mã>`. Khoảng ba phút mỗi nhân vật. `roster.py` chạy lại từng phần của `chibi.py` mà không sửa tệp đó,
  nên sửa bộ xương hoặc hoạt ảnh trong `chibi.py` thì phải dựng lại cả tám. Ảnh tổng hợp: `node scripts/menu/roster-sheet.mjs`.
- Chỉ nén lại nhân vật: `node scripts/asset-pipeline/optimize.mjs chibi`.
  `--poses <tiền tố>` chụp các tư thế, `--no-bake` giữ texture cũ khi chỉ sửa hoạt ảnh.
- Kênh đỏ của texture `orm` là **phần nhận màu áo**, không phải bóng khuất. Bóng khuất đã nhân sẵn vào màu.
- Góc trong hoạt ảnh tính bằng độ quanh trục của game, từ tư thế buông tay. `+X` làm thân ngả tới trước.
- Bước chân đi theo quãng đường thật (`metres` trong `extras`), nên chân không trượt khi đổi tốc độ.
- Client không dùng AnimationGroup. `Puppet.ts` lấy mẫu 30 hình mỗi giây rồi tự trộn: thân dưới theo di chuyển, thân trên theo vũ khí.
- Đoạn báo trước đòn của Boss phải dài đúng bằng `windup` trong `config.ts`. `models.test.ts` kiểm tra điều này.
- Vũ khí nằm dọc trục +Z, tay cầm ở gốc tọa độ. Phụ kiện nghề đặt ngay trên nhân vật ở tư thế nghỉ, `bone` trong `extras` là xương mang nó.

## Âm thanh
- `npm run sounds` tạo tất cả; `node scripts/audio/build.mjs boss amb` chỉ tạo các tên bắt đầu như vậy.
  Script tự giải nén kết quả và báo lỗi nếu độ to lệch quá 2 dB, đỉnh vượt mức, hoặc chỗ nối vòng lặp có tiếng tách.
- Thêm một tiếng: viết `one("tên", độ to dB, ...)` trong `sounds.mjs`, thêm tên vào `CLIPS` trong `packages/client/src/audio/cues.ts`,
  rồi chọn sự kiện trong `cueFor`. Tệp `tên-1`, `tên-2`… được chọn ngẫu nhiên.
- Tiếng nền của phòng mới tên là `amb-<khu>`.

## Menu chính

- Phòng nền: `scripts/blender/menu.py`, khu `menu`, chỉ nướng ánh sáng lúc có điện. Ánh sáng được chỉnh hơi ngả chàm trong `optimize.mjs`.
- Hình Boss trên logo và banner: `scripts/blender/menuart.py`, rồi `npm run menu:art`.
- Nhân vật: `npm run menu:character` tạo ảnh thẻ, ảnh chờ và ảnh đại diện từ mô hình chibi, xem mục Nhân vật.
- `chamber.webp` là ảnh chụp căn phòng khi bật "giảm chuyển động" ở 1920×1080. Đổi phòng hoặc camera thì chụp lại, nếu không nền sẽ nhảy lúc chuyển sang 3D.
