# 04 · Kiểm thử

## Chạy thử trên máy (không đụng máy chủ thật)

```bash
node dev-server.mjs --port 8794 --dev-google --mock-analytics
```

Mở http://localhost:8794 — có nút đăng nhập Google thử; quản trị thử tại http://localhost:8794/admin.html bằng `admin@example.com`. Dữ liệu thử nằm trong `.dev-data/`. Sửa `server/api.js` hoặc `public/js/catalog.js` thì phải tắt và chạy lại máy chủ thử.

## Kiểm thử tự động

```bash
npm.cmd test
```

Hoặc từng bộ:

| Lệnh | Số bài (10/11/2026) |
|---|---|
| `node tests/api-test.mjs` | 145 — API, pháp danh, quỹ, đăng ký lớp, gộp/xóa tài khoản, quản trị |
| `node tests/perf-test.mjs` | 106 — hiệu năng truy vấn D1, bộ nhớ đệm (dòng “D1_ERROR … limit” trong kết quả là bài thử cố ý, không phải lỗi) |
| `node tests/audio-test.mjs` | 11 — phát nhạc có tua |

Tất cả 262 bài đạt trước khi bàn giao.

## Tự kiểm trên điện thoại sau khi deploy

1. Vào chùa → bảng **KHUÔN VIÊN MỚI** tự hiện, thấy hai nút đăng ký ngay không cần cuộn.
2. Bấm 🥋 → nút thành “✓ Đã đăng ký”, số người tăng. Bấm lại → hủy. Nhập liên hệ rồi đăng ký → tab 📝 trên trang quản trị hiện đúng tên và liên hệ.
3. Vào lại trong ngày → bảng không tự hiện nữa; đã đăng ký → các ngày sau cũng không hiện.
4. Hòm Góp Sức (sau chùa) → nút 💌 cuối bảng → gửi đăng ký → tab ✉️ Góp ý hiện loại “Đăng ký ủng hộ tác giả”.
5. Góp vài búp sen ở Hòm Công Đức → số dư giảm, cấp/XP giữ nguyên, tên lên Bảng Vàng.
6. Khấn nguyện ở bồ đoàn Chính điện → lời hiện trên đầu nhân vật (máy khác trong chùa cũng thấy) ~3 phút.
7. 🎵 chọn từng bài nhạc → phát được, tua được.
8. Tài khoản đã liên kết Google → không thấy lời nhắc liên kết Gmail.
