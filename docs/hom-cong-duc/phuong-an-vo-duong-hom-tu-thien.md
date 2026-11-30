# Phương án võ đường và hai hòm búp sen — Bình An Tự

## Bố cục đề xuất

Trong `binhan-v1`, trục `z` âm là phía bắc/hậu tự. Chính điện đặt tại `HALL_Z = -16`; phía sau hiện có lầu ngắm cảnh nhỏ ở gần `(x=0, z=-46)`. Đề xuất chuyển công năng khu lầu này thành **Võ Đường Bình An**, tận dụng trục tham quan sẵn có và tránh xây thêm công trình lớn chen vào sân chính.

- Mặt bằng tham khảo: rộng khoảng 16 m × sâu 12 m, tâm `(0, -46)`, tương đương phạm vi x `-8…8`, z `-52…-40`.
- Cửa chính quay về nam, hướng về chính điện. Giữa chính điện và võ đường giữ một sân đệm rộng, không đặt vật cản trên trục đi bộ.
- Võ đường thấp và nhỏ hơn chính điện, một tầng, nền đá sáng nâng nhẹ; cột gỗ đỏ nâu, khung gỗ sẫm, mái ngói đất nung một tầng với góc đao cong vừa phải, viền vàng dùng tiết chế.
- Không gian trong mở thoáng: sàn gỗ tập, vài tọa cụ/mền tập màu chàm gấp gọn, giá treo mộc côn bằng gỗ và hoa văn sen/bánh xe pháp tối giản. Không tạo không khí võ đài, không bày vũ khí sắc nhọn.
- Tạo hiên và bậc thấp phía nam. Dẫn lối từ sân chính điện vào hiên; đường vòng hai bên công trình vẫn đi được. Phối cảnh kèm theo là hình ảnh mục tiêu khi công trình hoàn thiện.

## Vị trí hai hòm

1. **Hòm Công Đức**: đặt phía trước chính điện, **bên trái khi nhìn từ sân vào**, gần khu lắc thẻ nhưng không che khu ấy và không chắn bậc/cửa chính. Dùng mẫu hòm mái sen đỏ–vàng hiện có: `hom-cong-duc-lowpoly.png`. Claude cần đối chiếu góc nhìn trong cảnh để chọn đúng tọa độ màn hình-trái, vì tọa độ `x` thô có thể bị đảo theo hướng camera. Khi người chơi công đức, trừ đúng số búp sen khỏi số dư cá nhân; không thay đổi XP hoặc cấp. Cập nhật sổ công đức và Bảng Vàng Công Đức.
2. **Hòm Từ Thiện / Góp Sức Xây Dựng**: đặt bên cạnh cửa võ đường, lệch khỏi trục vào cửa để người đi lại không va vào. Hình khối cùng họ với hòm công đức để thống nhất cảnh, nhưng dùng mảng xanh ngọc/kem và huy hiệu búp sen vàng để người chơi phân biệt đây là quỹ công trình.

Hai hòm dùng **hai sổ/quỹ riêng**. Quỹ thứ hai hiển thị công trình hiện tại, tổng búp sen cộng đồng đã góp, mốc kế tiếp và tiến độ xây dựng. Người chơi đóng góp bằng búp sen trong game; thao tác chỉ giảm số dư búp sen, không làm đổi XP/cấp. Không nối thanh toán tiền thật.

## Tiến độ công trình

Nên cấu hình dự án theo từng chặng thay vì ghi cứng vào giao diện:

1. San nền và móng đá.
2. Dựng khung gỗ, cột và hiên.
3. Lợp mái ngói, hoàn thiện cửa/lưới.
4. Hoàn thiện sàn tập, đồ gỗ và cảnh quan.
5. Chuyển sang dự án nâng cấp chùa tiếp theo.

Ảnh phối cảnh là **trạng thái hoàn thiện**. Nếu muốn góp búp sen để xây dần, ban đầu hiển thị nền/móng hoặc giai đoạn đang xây; mô hình đổi theo các mốc do quản trị viên cấu hình. Có thể đặt ngưỡng từng giai đoạn trong một cấu hình công trình để điều chỉnh mà không sửa giao diện.

## Phần kỹ thuật Claude cần để ý

- Khu lầu phía bắc hiện nằm gần `(0, -46)`. Nếu thay bằng công trình, cập nhật điểm dịch chuyển/teleport từ “Lầu ngắm cảnh” sang “Võ đường”.
- Đoạn đường bắc–nam hiện chạy xuyên qua khu này; kết thúc nó trước hiên, nối với sân đệm và lối vòng, không để lối đi xuyên qua nền nhà.
- Cập nhật va chạm đi bộ/camera, vùng cấm cây/cỏ và khoảng trống quanh công trình; thêm vòng tương tác riêng cho từng hòm.
- Hòm Công Đức và Hòm Từ Thiện phải dùng giao dịch máy chủ có kiểm tra số dư, chống gửi lặp và ghi sổ nguyên tử. Không cập nhật số dư chỉ ở trình duyệt.
- Chỉ đọc các phần liên quan trong `public/index.html`, `public/js/catalog.js`, `server/api.js`, migration và route API. Không cần nạp toàn bộ 64 ảnh nền quẻ vào ngữ cảnh.

## Tệp tham chiếu

- `phoi-canh-vo-duong-binh-an-tu-v2.png`: phối cảnh kiến trúc mục tiêu, hòm Công Đức nằm bên trái chính điện, nhìn từ sân trước về phía bắc.
- `hom-cong-duc-lowpoly.png`: mẫu hòm Công Đức hiện có.
- `hom-cong-duc-mockup-vi-tri.png`: tham khảo vị trí hòm phía trước chính điện.
