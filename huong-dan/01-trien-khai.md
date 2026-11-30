# 01 · Triển khai

Chạy mọi lệnh trong thư mục `binhan-v1`. Trên máy này PowerShell chặn `npx.ps1`, nên luôn gõ **`npx.cmd`** (không gõ `npx`).

## Trạng thái cơ sở dữ liệu (kiểm tra ngày 10/11/2026)

| Migration | Nội dung | Trên máy chủ thật |
|---|---|---|
| 0001 – 0004 | Khởi tạo, hiện diện, tài khoản Google, quản trị | Đã chạy |
| 0005_perf | Chỉ mục sổ ghi, `wallet_cache`, người nhận tin nhắn | Đã chạy |
| 0006_name_key | Pháp danh duy nhất (không phân biệt hoa/thường) | Đã chạy |
| 0007_presence_say | Lời nguyện hiện trên đầu nhân vật | Đã chạy |
| 0008_funds | Hòm Công Đức, Hòm Góp Sức, Bảng Vàng | Đã chạy |
| **0009_signups** | **Đăng ký lớp ở khuôn viên mới** | **CHƯA chạy** |

Bản đang chạy trên web chưa có: nút đăng ký ủng hộ tác giả, nút đăng ký lớp ở bảng KHUÔN VIÊN MỚI.

## Các bước triển khai bản mới

**Bước 1** — tạo bảng mới (chỉ cần khi có tệp mới trong `migrations/`; chạy thừa cũng không sao, sẽ báo “No migrations to apply”):

```bash
npx.cmd wrangler d1 migrations apply acvbinhan-db --remote
```

**Bước 2** — đưa bản mới lên web:

```bash
npx.cmd wrangler pages deploy public --project-name acvbinhan
```

Luôn chạy bước 1 trước bước 2: mã mới cần bảng `signups`; nếu deploy trước, nút đăng ký lớp sẽ báo lỗi cho đến khi chạy migration.

**Bước 3** — mở https://acvbinhan.pages.dev trên điện thoại, đóng hẳn rồi mở lại (hoặc tải lại trang) để nhận bản mới; làm theo [04-kiem-thu.md](04-kiem-thu.md).

## Secret (biến bí mật) trên Cloudflare Pages

| Tên | Dùng cho | Trạng thái |
|---|---|---|
| `SALT` | Băm mã phiên | Đã đặt từ V1 |
| `GOOGLE_CLIENT_ID` | Đăng nhập Google | Đã đặt |
| `ADMIN_EMAILS` | Danh sách email quản trị (cách nhau dấu phẩy) | Đã đặt |
| `CF_API_TOKEN` | Tab ⚙️ Máy chủ: số dòng đọc/ghi D1 hôm nay, 14 ngày, truy vấn tốn nhất | Đặt nếu chưa có |

Tạo `CF_API_TOKEN`: dash.cloudflare.com → My Profile → API Tokens → Create Token → Create Custom Token → Permissions: **Account · Account Analytics · Read** → chọn đúng tài khoản → Create Token. Sau đó:

```bash
npx.cmd wrangler pages secret put CF_API_TOKEN --project-name acvbinhan
```

Dán token khi được hỏi, rồi deploy lại (bước 2) để secret có hiệu lực. Token này chỉ đọc thống kê, không sửa được gì.

## Lỗi thường gặp

| Hiện tượng | Nguyên nhân & cách xử lý |
|---|---|
| `npx.ps1 cannot be loaded because running scripts is disabled` | Chính sách PowerShell. Gõ `npx.cmd` thay cho `npx`. |
| `The given account is not valid or is not authorized … [code: 7403]` | Phiên đăng nhập wrangler trục trặc tạm thời (gặp ngày 10/11 khi chạy lại migration — thực tế migration đã chạy xong). Thử lại; nếu vẫn lỗi: `npx.cmd wrangler logout` → `npx.cmd wrangler login` → chạy lại lệnh. Kiểm tra tài khoản: `npx.cmd wrangler whoami` (đúng tài khoản `7876…1d0a`, có quyền `d1 (write)`, `pages (write)`). |
| Game báo **“Máy chủ gặp lỗi”** buổi tối | Trước đây do vượt hạn mức đọc D1 gói miễn phí (5 triệu dòng/ngày) — đã xử lý bằng chỉ mục + bộ nhớ đệm (0005). Nếu tái diễn: xem tab ⚙️ Máy chủ để biết truy vấn nào tốn nhất. Hạn mức đặt lại lúc 7 giờ sáng (0 giờ UTC). |
| Điện thoại vẫn thấy bản cũ | Đóng hẳn tab/ứng dụng ngoài màn hình chính rồi mở lại; trên iPhone có thể cần kéo xuống tải lại. |
| Nhạc nền không phát trên iPhone | Phải chạm “Vào Chùa” trước (Safari chặn tự phát). Tệp nhạc phục vụ qua `functions/audio/` có hỗ trợ tua (Range 206). |

## Kiểm tra nhanh trên máy chủ thật (chỉ đọc)

```bash
npx.cmd wrangler d1 migrations list acvbinhan-db --remote
```

```bash
npx.cmd wrangler d1 execute acvbinhan-db --remote --command "SELECT choice, COUNT(*) AS n FROM signups WHERE campaign='khoa2026' GROUP BY choice"
```
