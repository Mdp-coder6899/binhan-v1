# 03 · Quản trị và sửa nội dung

Trang quản trị: **https://acvbinhan.pages.dev/admin** — đăng nhập Google bằng email có trong `ADMIN_EMAILS`.

## Các tab

| Tab | Dùng để |
|---|---|
| 📊 Tổng quan | Số người dùng, hoạt động 14 ngày, theo đơn vị |
| 👥 Người dùng | Tìm, khóa/mở, đổi tên, xóa vĩnh viễn theo yêu cầu, **xử lý pháp danh trùng** |
| 🚩 Báo cáo | Xử lý báo cáo tin nhắn |
| ✉️ Góp ý | Góp ý + **Đăng ký ủng hộ tác giả (nâng cấp máy chủ)**: hình thức, lời nhắn, liên hệ. Bấm “✓ Đã xử lý” sau khi liên hệ. |
| 📝 Đăng ký lớp | Số người từng lớp, danh sách (pháp danh, đơn vị, mã BA, liên hệ, thời gian), lọc theo lớp, **⬇ Tải CSV** mở bằng Excel |
| 📜 Bảng thông báo | Sửa nội dung bảng trong cảnh 3D không cần deploy |
| ⚙️ Máy chủ | Dung lượng D1, số dòng đọc/ghi (cần `CF_API_TOKEN`, xem 01) |
| 🧾 Nhật ký | Mọi thao tác quản trị |

## Pháp danh trùng (tài khoản cũ trước khi có quy tắc duy nhất)

Tab 👥 Người dùng → khung cảnh báo **“⚠️ … pháp danh đang bị trùng”** (chỉ hiện khi còn tên trùng) → mở hộp **Đánh số pháp danh trùng** → xem danh sách sẽ đổi → xác nhận. Người **cấp cao nhất giữ nguyên tên**, những người còn lại được đánh số theo cấp: *An Nhiên*, *An Nhiên 1*, *An Nhiên 2*… Người bị đổi tên có thể tự đổi lại tên khác trong ☰ → Tài khoản → Đổi pháp danh.

## Đợt đăng ký lớp (khóa sổ 19/12/2026)

- Cấu hình ở `public/js/catalog.js` → `SIGNUPS.khoa2026`: tên lớp (`options`), hạn (`until`, `untilText`, `closeAt`).
- `closeAt` là 0 giờ ngày hôm sau theo giờ Việt Nam, viết dạng `Date.UTC(năm, tháng-1, ngày, 17)`. Ví dụ hết 19/12/2026 → `Date.UTC(2026, 11, 19, 17)`. Sửa hạn thì sửa cả ba trường rồi deploy.
- Sau 19/12: nút tự khóa, bảng hiện lớp nào đông hơn; bảng thôi tự hiện khi vào chùa. Tải CSV ở tab 📝 để Thầy Trụ trì liên hệ.
- Mở đợt mới: thêm một mục mới trong `SIGNUPS` (mã khác, ví dụ `khoa2027`) và đặt `"signup": "khoa2027"` ở bảng thông báo tương ứng. Không cần migration mới.

## Bảng thông báo (`public/config/notices.json`)

Mỗi bảng: tọa độ `x`, `z`, hướng `facing`, `title`, `board` (dòng chữ trên bảng 3D), `highlight` (chữ tô vàng), `body` (các đoạn khi mở bảng), `showFrom` / `showUntil` (YYYY-MM-DD, không bắt buộc).

Hai trường mới:

| Trường | Tác dụng |
|---|---|
| `"signup": "khoa2026"` | Hiện nút đăng ký của đợt đó trong bảng |
| `"loginPopup": true` | Tự mở bảng khi vào chùa (tối đa 1 lần/ngày, trước “Có gì mới”) cho đến khi người chơi đã đăng ký hoặc khóa sổ |

Sửa trên tab 📜 của trang quản trị sẽ **ghi đè** tệp json (lưu trong D1, có hiệu lực ngay). Bấm “Khôi phục mặc định” để quay lại dùng tệp json. Hiện máy chủ thật **không** có ghi đè.

## “Có gì mới” (`public/config/changelog.json`)

Đợt mới nhất đặt **đầu** danh sách, `id` không trùng (ví dụ ngày). Mỗi dòng ngắn, viết cho người chơi. Mỗi người thấy một lần mỗi đợt; người chơi lần đầu không thấy.

## Nhạc nền (`public/config/music.json`)

Danh sách bài (tên hiển thị = tên tệp). Tệp đặt trong `public/audio/`. Chỉ dùng bài đã có quyền sử dụng.

## Nội dung còn chờ bổ sung

- Sư / Thầy Trụ trì NPC có lời chào (hiện khách vãn chùa không chào).
- Kênh ủng hộ chính thức (nếu có): báo trong “Có gì mới” rồi liên hệ người đã đăng ký ở tab ✉️ Góp ý.
- Các mục cũ trong `docs/BAN_GIAO.md` mục 3 (văn khấn nguyên văn, bản phiên âm Chú Đại Bi, tên Bảo Tháp).
