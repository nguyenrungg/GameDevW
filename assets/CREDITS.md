# Nguồn gốc và giấy phép tài sản

| Tài sản | Nguồn | Giấy phép |
|---|---|---|
| `textures/*`, `models/*`, `blender/scenes/*` | Tạo bằng script trong dự án này | Của dự án |
| `audio/*` | Tổng hợp bằng `scripts/audio` trong dự án này, không dùng bản ghi nào | Của dự án |
| `menu/background`, `menu/logo`, `menu/event` | Dựng từ mô hình của dự án (`scripts/blender/menu.py`, `menuart.py`, `scripts/menu`) | Của dự án |
| `models/characters/chibi.glb`, `models/characters/chibi-*.glb`, `menu/character/chibi-*.webp` | Dựng mới bằng `scripts/blender/chibi.py` và `roster.py`, theo thiết kế trong ảnh mẫu do chủ dự án cung cấp ngày 2026-12-30 | Mô hình của dự án. **Quyền với thiết kế gốc trong ảnh: cần chủ dự án xác nhận** |
| `menu/character/engineer*`, `menu/source/menu-reference.webp` | **Không còn dùng trong game.** Cắt từ ảnh mẫu do chủ dự án cung cấp ngày 2026-12-30 (`scripts/menu/cutout.mjs`) | **Chưa xác nhận.** Cần xác nhận quyền sử dụng trước khi phát hành |

Ngoài ảnh nhân vật cũ ở trên, chưa dùng tài sản của bên thứ ba. Chữ trên biển báo được vẽ bằng phông Bahnschrift có sẵn trong Windows; chỉ hình ảnh
chữ nằm trong texture, tệp phông không được phân phối. Khi thêm tài sản ngoài, ghi tên, tác giả, liên kết và giấy phép của từng cái ở đây.
