# Bàn giao ACV · Bình An Tự — bản V2 (09/11/2026)

Trang chạy thật: **https://acvbinhan.pages.dev** · Quản trị: **https://acvbinhan.pages.dev/admin**
Hạ tầng: Cloudflare Pages + Functions + D1 (`acvbinhan-db`), Three.js 0.160 (CDN). Kiểm thử API: `node tests/api-test.mjs` (130 bài, đạt hết).

## 1. Những gì đã làm

| Hạng mục | Nội dung |
|---|---|
| Nhân vật & trang phục | Nhân vật nam/nữ chibi cùng phong cách; 7 bộ mỗi giới, thiết kế riêng (áo tràng, áo tu sĩ, công sở, áo dài nam, lễ phục cổ phong, thiền hành, Viên Mãn / 6 bộ áo dài nữ + cơ bản). Chọn nhân vật ở màn hình chào hoặc Tủ đồ; lưu theo tài khoản. |
| Cấp 1–99 | XP = búp sen tích lũy; máy chủ tính cấp, mở khóa vật phẩm, kiểm tra trang bị (client không sửa được). Thanh XP trên HUD, Tủ đồ & Lộ trình cấp, phần thưởng cấp 99 (danh hiệu Viên Mãn Tâm, khung tên vàng, hào quang, trang phục Viên Mãn). |
| Đăng nhập Google | Google Identity Services + xác minh ID token trên máy chủ, phiên cookie HttpOnly theo thiết bị. Khách vẫn chơi được; liên kết Google giữ nguyên tài khoản; xung đột thì hỏi (chuyển / hợp nhất), không ghi đè. Đồng bộ sổ cầu an, bộ đếm, tiến độ học, văn khấn, quẻ đầu tháng. |
| Chính Điện | Nút 📜 khi vào điện: Lễ Phật (ba lạy), Niệm Phật (vòng 108 hạt), Chú Đại Bi (84 câu, đọc theo dòng, tạm dừng/tiếp tục, cỡ chữ), Văn khấn (ô điền, đọc toàn văn, lưu mẫu). |
| Bảng thông báo | Xe điện ra sân bay (qua cầu phía nam), Bích Liên Bảo Tháp (cuối đường tây, có rào), Khuôn viên mới (sau chùa). Sửa nội dung tại trang quản trị hoặc `public/config/notices.json`. |
| Ban QLDA Cảng HKQT Long Thành | Thêm cuối nhóm "Khối cơ quan TCT". |
| Safari / iPhone | DPR tối đa 2 (iPhone 1,5), kích thước theo canvas thật, theo dõi xoay máy / thanh địa chỉ / quay lại tab, màu nền rõ, xử lý mất WebGL (tự khôi phục hoặc nút "Tải lại cảnh"), thông báo lỗi thân thiện, tắt backdrop-filter trên iOS, chặn bôi chữ khi nhấn giữ. |
| Lỗi đã sửa sau khi chạy thật | Màn hình đen do hoa đăng (lỗi `emberGeo` có từ V1); thả hoa đăng giờ có hành động rõ ở bến hồ sen; nhạc nền dự phòng khi chưa có file. |
| Trang quản trị | Tổng quan, người dùng (tìm, lọc, CSV, khóa/mở, đổi tên, cộng/trừ búp sen · XP · lên cấp, xóa vĩnh viễn theo yêu cầu), báo cáo, góp ý, sửa bảng thông báo, nhật ký. Chỉ email trong `ADMIN_EMAILS`. |
| Rút Quẻ Đầu Tháng | Tại Lầu xin quẻ: lắc ống xăm (giữ nút hoặc lắc điện thoại) → thẻ số rơi ra → chạm xem quẻ (64 quẻ, bộ dữ liệu 1.1.0, một ảnh nền chung 118 KB). Mỗi tháng một quẻ, đồng bộ theo tài khoản. "Xin lời chúc bình an" cũ vẫn giữ. |
| Trang pháp lý | `privacy.html`, `terms.html` (dùng cho màn hình đồng ý OAuth của Google). |

## 2. Cấu hình đang dùng trên Cloudflare (đã đặt)

| Biến / việc | Trạng thái |
|---|---|
| Migration `0003_accounts.sql`, `0004_admin.sql` | Đã chạy trên `acvbinhan-db` |
| `GOOGLE_CLIENT_ID` | Đã đặt (project Google Cloud: ACV-BinhAnTu) |
| `ADMIN_EMAILS` | Đã đặt — thêm/bớt người: chạy lại lệnh `secret put` rồi deploy |
| `SALT` | Có từ V1 |

Lệnh thường dùng (PowerShell dùng `npx.cmd`):

```bash
npx.cmd wrangler pages deploy public --project-name acvbinhan --branch main
```

```bash
npx.cmd wrangler d1 migrations apply acvbinhan-db --remote
```

```bash
npx.cmd wrangler pages secret put ADMIN_EMAILS --project-name acvbinhan
```

Google Cloud: màn hình đồng ý OAuth cần điền Branding (trang chủ, `/privacy.html`, `/terms.html`, tên miền `acvbinhan.pages.dev`) và bấm **Publish app**; nếu còn chế độ Testing thì chỉ email trong danh sách Test users đăng nhập được.

## 3. Việc còn chờ chủ dự án

1. **Văn khấn:** đang là bản nháp theo cấu trúc mô tả — thay bằng nguyên văn trong `public/config/chinh-dien.json` (`vanKhan.template`).
2. **Chú Đại Bi / Lễ Phật:** người am hiểu chọn bản phiên âm chính thức — bảng khác biệt ở `docs/KIEM_DUYET_NOI_DUNG.md`.
3. **Tên Bảo Tháp:** biển ghi "Bích Liên Bảo Tháp", mã cũ gọi "Liên Hoa Bảo Tháp" — xác nhận tên chính thức.
4. **Bảng "Khuôn viên mới":** chữ "chiêu sinh" (hiểu từ "chiêu tài" trong yêu cầu) — sửa tại trang quản trị nếu cần.
5. **Nhạc nền:** đang phát nhạc ngũ cung tự tạo; muốn dùng bản thu sẵn có giấy phép thì đặt file `public/audio/ambient.mp3` và sửa `public/config/music.json`.
6. **Thử trên iPhone thật:** lắc điện thoại khi rút quẻ (cần bấm "Cho phép" chuyển động), mở lại tab sau vài phút, xoay máy.

## 4. Kiểm thử trên iPhone Safari

1. Mở trang, chọn nhân vật, vào chùa → cảnh hiện đủ màn hình.
2. Xoay ngang/dọc, cuộn để thanh địa chỉ co giãn → không méo, không đen.
3. Chuyển app khác vài phút rồi quay lại; tải lại trang → cảnh vẽ lại hoặc có nút "Tải lại cảnh".
4. Thả hoa đăng ở hồ sen, đóng hẳn tab rồi mở lại → vẫn vào được cảnh.
5. Liên kết Google, mở trên máy khác cùng Google → cấp, trang phục, sổ cầu an, quẻ tháng được khôi phục.
6. Đọc hết Chú Đại Bi → được cộng điểm; chạm ô văn khấn → không tự phóng to.
7. Lầu xin quẻ: lắc ống (giữ nút / lắc máy) → thẻ rơi → xem quẻ; mở lại trong tháng vẫn đúng quẻ đó.

## 5. Bản đồ mã nguồn

| Đường dẫn | Vai trò |
|---|---|
| `public/index.html` | Game 3D, HUD, tủ đồ, tài khoản, bảng thông báo, nhạc nền, sửa lỗi Safari |
| `public/admin.html`, `public/js/admin.js` | Trang quản trị |
| `public/js/progression.js` | Bảng 99 cấp, danh hiệu |
| `public/js/wardrobe.js` | Dữ liệu nhân vật, trang phục, vật phẩm mở khóa |
| `public/js/avatar.js` | Dựng nhân vật 3D theo dữ liệu |
| `public/js/chinhdien.js` + `config/chinh-dien.json` | Chính Điện và nội dung kinh văn |
| `public/js/quedauthang.js` + `config/que-64.json` + `assets/que-nen.jpg` | Rút Quẻ Đầu Tháng |
| `public/js/xam.js` + `xam3d.js` + `xamcore.js` + `config/xam-100.json` | Lầu Xin Quẻ: màn chọn, xin xăm 100 quẻ. Dữ liệu dựng bằng `node tools/build-xam.mjs` (đừng sửa tay file json) |
| `public/js/syncdata.js` | Danh sách dữ liệu đồng bộ, quy tắc hợp nhất |
| `public/js/music.js`, `public/js/musicgen.js` | Nhạc nền (file / tự tạo) |
| `public/js/online.js` | Kết nối máy chủ, đăng nhập Google |
| `public/config/notices.json` | Bảng thông báo mặc định |
| `server/api.js` | Toàn bộ API (đăng nhập, sổ ghi, trang bị, đồng bộ, quản trị) |
| `migrations/` | Lược đồ D1 (0003, 0004 mới, chỉ thêm bảng) |
| `tests/api-test.mjs` | 130 bài kiểm thử API |

Chạy thử trên máy: `node dev-server.mjs --port 8794 --dev-google` (có nút đăng nhập Google thử; quản trị thử bằng `admin@example.com`).
