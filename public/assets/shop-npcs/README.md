# Nhân vật quầy lễ phẩm

Hai ảnh PNG nền trong suốt, tạo theo ảnh tham khảo để dùng làm mẫu tạo hình hoặc sprite:

- `nhan-vien-ao-dai-do.png`: nữ nhân viên/Phật tử trưởng thành mặc áo dài đỏ, cầm khay hương và sen.
- `nhan-vien-ao-trang-nau.png`: nữ nhân viên quầy trưởng thành mặc áo tràng nâu, cầm khay lễ phẩm.

## Prompt tích hợp cho Claude

Trong source `public/assets/shop-npcs/`, dùng hai PNG trên làm tham khảo tạo hình cho quầy Lễ Phẩm hiện có. Quầy có hai nhân vật nữ trưởng thành, thân thiện, xinh đẹp và duyên dáng nhưng trang phục kín đáo, tác phong chuyên nghiệp, phù hợp không gian chùa. Người áo dài đỏ đứng phía trước/đón khách; người áo tràng nâu đứng ở phía trong quầy, có thể sắp lễ phẩm. Cả hai làm việc từ **07:45 đến 16:30 giờ Việt Nam**; ngoài ca thì ẩn/rời quầy và thao tác mua tại quầy báo đang đóng.

Nhân vật trong game đang theo phong cách 3D low-poly/chibi. Ưu tiên dựng lại gương mặt, màu áo, thêu sen và dáng phục vụ bằng hệ thống avatar/NPC 3D sẵn có để khớp cảnh; chỉ dùng ảnh PNG trực tiếp nếu pipeline nhân vật hiện tại đã hỗ trợ sprite billboard. Nếu dùng ảnh làm sprite, giữ alpha, không làm nền đen, không bóp méo tỉ lệ và đặt hai nhân vật ở cùng thang đo với avatar người chơi. Không dùng ảnh áo dài đỏ để gọi nhân vật là ni cô; đây là nhân viên/Phật tử quầy. Không thay đổi phần thưởng, giá lễ phẩm hoặc xử lý đơn hàng.

Thời gian ca trực dùng múi giờ `Asia/Ho_Chi_Minh`, khoảng mở `[07:45, 16:30)` (`TICKETS.hours` trong `public/js/catalog.js`). Cập nhật trạng thái khi qua mốc giờ mà không cần tải lại scene; ngoài giờ cả hai NPC được ẩn khỏi quầy. Nếu giờ cũng khóa mua hàng, hiện lời nhắc ngắn `Quầy mở cửa từ 07:45 đến 16:30`.
