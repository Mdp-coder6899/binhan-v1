# Bộ nhân vật phụ AI — ACV Bình An Tự

Bộ này gồm 6 minh họa nhân vật toàn thân do AI tạo riêng cho game khám phá chùa. Ảnh PNG 1024 × 1536 px, nền trong suốt, mỗi file một nhân vật; trang phục và đạo cụ được làm khác nhau để NPC dễ nhận diện.

## Danh sách tài sản

| Tệp | Nhân vật / tạo hình | Đạo cụ hoặc điểm nhận diện |
|---|---|---|
| `npc-01-co-sen-phung-su.png` | Cô phụng sự áo lam xanh xám | Mâm búp sen |
| `npc-02-ba-hen-nghe-nhan.png` | Bà Hến, nghệ nhân may lớn tuổi | Kính tròn, giỏ kim chỉ, vải thêu sen |
| `npc-03-anh-an-huong-dan.png` | Anh An, người hướng dẫn áo ngũ thân màu ngà | Khăn đóng, bản đồ tham quan |
| `npc-04-khach-hanh-huong-ao-dai-do.png` | Khách hành hương áo dài đỏ hiện đại | Quạt giấy, trâm sen |
| `npc-05-khach-tay-nung-ao-cham.png` | Khách Tày/Nùng áo chàm | Đàn tính, viền dệt kín đáo |
| `npc-06-khach-khmer-sampot.png` | Khách Khmer áo lụa và sampot | Túi dệt, họa tiết truyền thống |

## Prompt giao Claude

> Hãy rà soát bộ PNG trong thư mục `nhan-vat-phu-claude/` và tích hợp vào dự án ACV Bình An Tự như các nhân vật phụ có trang phục/đạo cụ riêng. Trước tiên kiểm tra engine và cách dự án đang dựng NPC, đường dẫn asset, vật liệu alpha và kích thước hiển thị. Giữ nguyên tên và tạo hình từng nhân vật; gán đúng vai trò theo bảng trong README. Nếu engine hỗ trợ sprite/billboard, dùng PNG nền trong suốt và tải asset theo nhu cầu của cảnh. Nếu game đang dựng NPC bằng model 3D, dùng ảnh làm mẫu hình ảnh để thêm các NPC vào đúng pipeline/model/rig có sẵn. Đặt tất cả NPC cùng cỡ hiển thị và tỷ lệ thân–đầu như avatar người chơi (mốc chiều cao 1.0); nhân vật nữ bằng mốc này, nhân vật nam chỉ cao hơn nhẹ khoảng 4–5%, tăng chiều cao theo trục Y và giữ nguyên bề ngang. Không phóng NPC thành người khổng lồ hoặc thu nhỏ thành nhân vật tí hon. Đặt nhân vật ở vị trí phù hợp trong khuôn viên, giữ chất chibi thân thiện của game. Chỉ thay đổi phần cần cho NPC và báo lại các file đã sửa, cách kiểm tra trong game, cùng giới hạn nếu engine cần model 3D/animation riêng.

## Ghi chú asset

Các tệp là minh họa PNG tách nền, chưa phải model 3D, rig hay hoạt ảnh. Ảnh được tạo như hình tham chiếu cho phong cách chibi 3D; cần kiểm tra viền alpha khi ghép lên nền game. Trang phục vùng miền là diễn họa tham khảo, nên được người am hiểu văn hóa rà soát trước khi dùng làm đại diện chính thức.
