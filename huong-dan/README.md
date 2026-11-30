# Hướng dẫn ACV · Bình An Tự — đợt cập nhật 10/11/2026

Trang chạy thật: **https://acvbinhan.pages.dev** · Quản trị: **https://acvbinhan.pages.dev/admin**
Hạ tầng: Cloudflare Pages + Functions + D1 (`acvbinhan-db`, dự án Pages `acvbinhan`).

| Tệp | Nội dung |
|---|---|
| [01-trien-khai.md](01-trien-khai.md) | **Làm ngay:** các lệnh triển khai, trạng thái cơ sở dữ liệu, xử lý lỗi thường gặp |
| [02-tinh-nang-moi.md](02-tinh-nang-moi.md) | Tóm tắt toàn bộ tính năng của đợt này và vị trí trong game |
| [03-quan-tri-va-noi-dung.md](03-quan-tri-va-noi-dung.md) | Việc làm trên trang quản trị; sửa bảng thông báo, “Có gì mới”, nhạc nền, đợt đăng ký lớp |
| [04-kiem-thu.md](04-kiem-thu.md) | Chạy thử trên máy, bộ kiểm thử tự động, danh sách tự kiểm trên điện thoại |

Tài liệu cũ vẫn giữ: `README.md` (cấu trúc dự án, quy tắc máy chủ), `docs/BAN_GIAO.md` (bàn giao bản V2 09/11).

## Tóm tắt 30 giây

1. Chạy migration `0009_signups.sql` rồi deploy (xem 01).
2. Mở trang quản trị → tab **📝 Đăng ký lớp** theo dõi số đăng ký đến hết **19/12/2026**.
3. Tab **✉️ Góp ý** có loại mới **“Đăng ký ủng hộ tác giả (nâng cấp máy chủ)”**.
4. Tab **⚙️ Máy chủ** cần secret `CF_API_TOKEN` (chỉ quyền đọc thống kê) để xem số dòng đọc/ghi D1.

**Nguyên tắc bảo mật:** không bao giờ dán API token vào chat, email hay tệp trong dự án — chỉ nhập qua lệnh `npx.cmd wrangler pages secret put …` (token không hiện trên màn hình).
