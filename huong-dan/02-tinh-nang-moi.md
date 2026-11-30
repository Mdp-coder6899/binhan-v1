# 02 · Tính năng mới (đợt 09–10/11/2026)

## Người chơi thấy gì

| Tính năng | Ở đâu trong game | Ghi chú |
|---|---|---|
| **Đăng ký lớp ở khuôn viên mới** | Tự hiện khi vào chùa; bảng KHUÔN VIÊN MỚI ở sân sau Chính điện | Hai nút: 🥋 Học võ Thiếu Lâm, luyện khí công · 🙏 Khóa tu xuất gia gieo duyên. Thấy số người từng lớp, đăng ký/hủy; cuối bảng là lời chúc (đã bỏ ô liên hệ). Đăng ký cả hai lớp được. Khóa sổ hết ngày **19/12/2026** (giờ VN); lớp đông hơn Thầy Trụ trì tổ chức trước. Bảng tự hiện tối đa 1 lần/ngày, thôi hiện khi đã đăng ký hoặc đã khóa sổ, hiện trước “Có gì mới”. |
| **Đăng ký ủng hộ tác giả** | Hòm Góp Sức → nút 💌 cuối bảng | Chỉ ghi nhận tinh thần, **không** chuyển khoản, **không** QR. Chọn hình thức (chi phí máy chủ / cộng tác nội dung – thiết kế / lan tỏa tới đồng nghiệp), lời nhắn, liên hệ. Vào tab ✉️ Góp ý của quản trị. |
| Hòm Công Đức (búp sen) | Trước bên trái Chính điện | Góp búp sen, Bảng Vàng. Chỉ trừ số dư, **không** đổi cấp / XP. Không phải tiền thật. |
| Hòm Từ Thiện · Góp Sức Xây Dựng | Sân sau, gần Võ Đường Bình An | Tổng góp của cộng đồng dựng Võ Đường theo 4 chặng: 0 / 1.500 / 4.000 / 8.000 búp sen. |
| Lời nguyện trên đầu nhân vật | Chính điện (bồ đoàn 🙏 Khấn nguyện) 3 phút · Lời cầu an (cây bồ đề) 2 phút · Hoa đăng (hồ sen) 1 phút | Người khác trong chùa cùng thấy; có thể chọn chỉ mình thấy. |
| Khách vãn chùa (6 NPC) | Đi lại trong khuôn viên, 2 người ngồi ghế đá | Bong bóng lời chúc về hàng không, ACV, Long Thành. Không chào hỏi (dành cho sư / Trụ trì sẽ bổ sung sau). |
| Nhạc nền chọn được | Nút 🎵 | Biết Đủ Luôn Vui, Tri Túc Thường Lạc, Trí Tuệ Bát Nhã — từng bài hoặc lần lượt. |
| Bảng xếp hạng Top 50 | 🏆 | Top 10 nền vàng, Top 20 nền nâu, 21–50 như cũ; kèm số điểm còn thiếu để lên bậc. |
| Pháp danh duy nhất | Màn hình chào, ☰ → Tài khoản → Đổi pháp danh | Không trùng (không phân biệt hoa/thường). Chủ tên được đổi kiểu chữ (Thích ăn cơm → Thích Ăn Cơm). Nút 🎲 gợi ý tên còn trống. |
| Nhắc liên kết Gmail | Khi tài khoản khách đạt cấp 3; thẻ trong ☰ → Tài khoản | Người đã liên kết Google không bao giờ thấy lại. “Để sau” = nhắc lại sau 7 ngày. |
| Đưa ra màn hình chính | Đầu ☰ Menu | Hướng dẫn iPhone / Android. |
| 🆕 Có gì mới | Tự hiện một lần mỗi đợt; xem lại ở ☰ | Người chơi lần đầu không thấy. |
| 64 quẻ có tranh riêng | Lầu xin quẻ | Bộ ảnh nhẹ đã tối ưu. |

## Thay đổi phía máy chủ

- Hết lỗi “Máy chủ gặp lỗi”: chỉ mục cho sổ ghi, bộ nhớ đệm số dư (`wallet_cache`) và bảng xếp hạng (`lb:v2:*` trong `settings`).
- Góp búp sen dùng một giao dịch có điều kiện: không âm số dư, gửi lại không cộng trùng.
- Đăng ký lớp: bảng `signups` (khóa: đợt + lớp + người). Số người từng lớp công khai; tên và liên hệ chỉ quản trị xem. Tối đa 30 lần thay đổi/ngày/người.
- Gộp tài khoản (khách → Google) chuyển cả Bảng Vàng và đăng ký lớp, không đếm trùng. Xóa tài khoản theo yêu cầu xóa cả hai.

## Tệp chính đã thêm / sửa

| Tệp | Vai trò |
|---|---|
| `migrations/0005` → `0009` | Lược đồ mới (chỉ thêm bảng / cột / chỉ mục) |
| `server/api.js` | Toàn bộ API mới (pháp danh, quỹ, lời nguyện, đăng ký lớp, quản trị) |
| `public/js/catalog.js` | `FUNDS`, `BUILD_PROJECT`, `SIGNUPS`, `FEEDBACK_TYPES` — dùng chung trình duyệt và máy chủ |
| `public/index.html` | Game: hòm, Võ Đường, NPC, bong bóng lời nguyện, bảng đăng ký, popup ủng hộ |
| `public/js/npcs.js`, `public/js/avatar.js` | Khách vãn chùa |
| `public/js/admin.js`, `public/admin.html` | Tab Máy chủ, Đăng ký lớp, xử lý trùng tên |
| `public/config/*.json` | Bảng thông báo, Có gì mới, nhạc nền, 64 quẻ |
| `functions/audio/[[path]].js` | Phát nhạc có tua (Range) |
| `docs/hom-cong-duc/`, `docs/nhan-vat-phu/` | Gói tham khảo thiết kế |
