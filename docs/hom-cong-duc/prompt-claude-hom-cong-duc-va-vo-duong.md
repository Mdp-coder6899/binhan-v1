# Prompt Claude — Hòm Công Đức và Võ Đường Bình An

Hãy mở source `binhan-v1` và triển khai hạng mục dưới đây. Đọc trước `phuong-an-vo-duong-hom-tu-thien.md`, xem phối cảnh `phoi-canh-vo-duong-binh-an-tu-v2.png`, cùng hai ảnh tham khảo `hom-cong-duc-lowpoly.png` và `hom-cong-duc-mockup-vi-tri.png`.

## Yêu cầu triển khai

1. Thêm **Hòm Công Đức** ở sân trước chính điện, bên trái khi nhìn từ sân vào, gần khu lắc thẻ. Giữ lối lắc thẻ, bậc tam cấp và cửa chính điện thông thoáng. Dùng hòm đỏ–vàng mái sen hiện có. Khi tương tác, mở giao diện cho chọn số búp sen muốn công đức; trừ đúng số đó khỏi số dư cá nhân, cập nhật sổ và Bảng Vàng Công Đức. Công đức không cộng/trừ XP và không đổi cấp.
2. Thay lầu ngắm cảnh nhỏ phía bắc gần `(0, -46)` bằng **Võ Đường Bình An** theo phối cảnh: nhà gỗ Việt một tầng, nhỏ hơn chính điện, nền đá sáng, cột đỏ nâu, mái ngói đất nung, cửa quay về nam, sân đệm và lối đi vòng rõ ràng. Bên trong có sàn gỗ, tọa cụ/mền tập màu chàm và giá mộc côn bằng gỗ; giữ không khí yên bình, không tạo võ đài hoặc vũ khí sắc nhọn.
3. Đặt **Hòm Từ Thiện / Góp Sức Xây Dựng** cạnh cửa võ đường, lệch khỏi trục vào. Giữ kiểu dáng cùng họ với hòm Công Đức nhưng đổi mặt trước sang xanh ngọc/kem và huy hiệu búp sen vàng để phân biệt. Hòm này mở tiến độ quỹ công trình chung: dự án hiện tại, búp sen cộng đồng đã góp, mục tiêu/mốc kế tiếp và các giai đoạn hoàn thiện võ đường rồi nâng cấp chùa. Phối cảnh là trạng thái hoàn thiện; nếu làm tiến độ xây từng chặng, bắt đầu bằng nền/móng và đổi mô hình theo các mốc cấu hình.

## Quy tắc dữ liệu và tích hợp

- Hai hòm dùng sổ/quỹ riêng. Cả hai nhận búp sen trong game, trừ đúng số dư người góp; XP và cấp giữ nguyên. Không thêm cổng thanh toán hoặc luồng tiền thật.
- Việc trừ số dư và ghi nhận đóng góp phải do máy chủ xử lý nguyên tử, có mã yêu cầu chống gửi lặp; không cập nhật riêng ở trình duyệt. Thêm migration/API nếu cần và giữ tương thích dữ liệu cũ.
- Dùng mô hình Three.js low-poly phù hợp cảnh hiện tại, không dùng ảnh phối cảnh làm texture nền. Cập nhật va chạm, camera, đường đi, vùng cây/cỏ, vòng tương tác và điểm teleport; sửa nhãn “Lầu ngắm cảnh” thành “Võ đường”. Đảm bảo người chơi đi được tới cả hai hòm mà không chắn luồng vào chính điện.
- Giữ nguyên các thay đổi tủ đồ 7 bộ mỗi giới và quy tắc kích thước NPC đã có. Không sửa nội dung quẻ hoặc quét toàn bộ 64 ảnh nền; chỉ đọc các phần liên quan trong `public/index.html`, `public/js/catalog.js`, `server/api.js`, API route và migrations để tiết kiệm ngữ cảnh.
- Sau khi làm, tóm tắt file đã đổi, cấu trúc hai sổ/quỹ, vị trí các công trình/hòm, và cách kiểm tra trong game. Chạy các kiểm tra sẵn có liên quan đến giao dịch búp sen và báo kết quả.
