# Kiểm duyệt nội dung Chính Điện (cần rà soát trước khi phát hành)

Nội dung nằm ở `public/config/chinh-dien.json`; sửa file này rồi triển khai lại thư mục `public`, không cần sửa code.

## 1. Chú Đại Bi (84 câu)

Bản đang dùng là bản phiên âm phổ thông trong Kinh Nhật Tụng. Bản này đã được đối chiếu với trang tham khảo
https://truyenphatgiao.com/chu-dai-bi/chu-dai-bi/ (sách *Chú Đại Bi* của Diệu Âm). Hai bản khác nhau về cách phiên âm
ở các câu dưới đây. Đây là khác biệt giữa các truyền bản, không phải lỗi chính tả. Cần người am hiểu Phật học chọn
một bản để dùng chính thức. Muốn đổi, sửa mảng `daiBi.lines`.

| Câu | Bản đang dùng (Kinh Nhật Tụng) | Bản tham khảo (Diệu Âm) |
|---|---|---|
| 2 | Nam mô a rị da | Nam mô a lị gia |
| 3 | Bà lô yết đế thước bát ra da | Bà lô kiết đế thước bát ra da |
| 4, 5, 23 | … tát đỏa … | … tát đoả … (dấu đặt khác) |
| 9 | Số đát na đát tỏa | Số đát na đát tả |
| 10 | Nam mô tất kiết lật đỏa y mông a rị da | … lật đoả, y mông a lị gia |
| 13 | Hê rị ma ha bàn đa sa mế | … bàn đá sa mế |
| 16 | Tát bà tát đa na ma bà già | Tát bà tát đá na ma bà tát đá |
| 22 | Di hê rị | Di hê lị |
| 27 | Cu lô cu lô yết mông | Cu lô cu lô kiết mông |
| 28 | Độ lô độ lô phạt xà da đế | Đồ lô đồ lô phạt xà da đế |
| 30 | Đà ra đà ra | Đà la đà la |
| 33 | Giá ra giá ra | Dá ra dá ra |
| 36 | Y hê di hê | Y hê y hê |
| 41 | Hô lô hô lô ma ra | Hô lô hô ma ra (bản tham khảo thiếu "lô", có thể do lỗi đánh máy) |
| 50 | Địa rị sắc ni na | Địa rị sắt ni na |
| 64 | Tất ra tăng a mục khê da | … a mục khư gia |
| 70 | Ba đà ma yết tất đà dạ | Ba đà ma kiết tất đà dạ |
| 74 | Ma bà lợi thắng yết ra dạ | Ma bà rị thắng kiết ra dạ |
| 76 | Nam mô hắc ra đát na đa ra dạ da | … đát na đá ra dạ da |
| 77 | Nam mô a rị da | Nam mô a lỵ da |
| 83 | Bạt đà gia | Bạt đà gịa |
| 84 | Ta bà ha | Ta ba ha (có thể do lỗi đánh máy) |

Các câu còn lại trùng khớp. Đối chiếu bằng công cụ đọc trang tự động, nên cần một người kiểm tra lại bằng mắt.

**Âm thanh:** hiện chưa có file tụng. Giao diện đang đọc theo nhịp (tô sáng từng câu, có mõ nhịp). Khi có file được
phép dùng, đặt `daiBi.audio.url` (ví dụ `audio/chu-dai-bi.mp3` trong thư mục `public`) và `daiBi.audio.credit`. Các nút
bắt đầu, tạm dừng, tiếp tục và thanh thời gian sẽ chạy theo audio.

## 2. Lễ Phật

Phần hướng dẫn lạy và ba lời "Chí tâm đảnh lễ" theo nghi thức đảnh lễ Tam Bảo phổ biến. Cần đối chiếu với nghi thức
mà chùa hoặc đơn vị muốn dùng (`lePhat.prayers`).

## 3. Văn khấn đi Chùa / Tự — **BẢN NHÁP, cần thay bằng nguyên văn của chủ dự án**

Yêu cầu nói dùng **nguyên văn** mẫu văn khấn do chủ dự án cung cấp, nhưng nguyên văn đầy đủ chưa được gửi kèm. Bản
trong `vanKhan.template` hiện được dựng theo các thông tin sau:

- Cấu trúc chủ dự án mô tả: 3 lần Nam mô A Di Đà Phật; kính lạy Mười phương chư Phật…; ngày tháng, tín chủ, nơi cư trú;
  kính lễ chư Phật và Quán Thế Âm Bồ Tát; lời nguyện bình an, gia đình, sức khỏe, công danh, tài lộc; sám hối và cầu
  chứng minh; kết thúc bằng 3 lần Nam mô A Di Đà Phật.
- Phần đầu bài thấy được trong ảnh mẫu giao diện.

Cách thay: dán từng đoạn vào mảng `template`. Các ô người dùng điền được giữ dạng `{ngay}`, `{thang}`, `{nam}`,
`{tinChu}`, `{nguTai}`, `{loiNguyen}`. Xuống dòng trong một đoạn dùng `\n`.

## 4. Nghi văn (tab 📖 Nghi văn, mục `nghiVan`)

Nguyên văn do chủ dự án cung cấp ngày 11/11/2026, chưa ghi nguồn sách hoặc người duyệt:

| Nhóm | Bài | Ghi chú |
|---|---|---|
| Tụng Bát Nhã | Văn khấn trước khi tụng kinh; Văn tụng quán chiếu Bát Nhã; Lời khấn nguyện sau khi tụng kinh | Chủ dự án ghi là **bản biên soạn mới** theo văn phong thuần Việt để tránh trùng bản dịch có bản quyền. Trong game ghi rõ "bản diễn nghĩa, không phải bản dịch chính thức của Bát Nhã Ba La Mật Đa Tâm Kinh". |
| Sám hối | Văn Sám Hối | Ghi "Soạn theo văn phong nghi lễ chuẩn". |
| Tri ân | Văn Tri Ân (Tứ Trọng Ân) | |
| Phát nguyện | Văn Phát Nguyện | Sửa lỗi gõ: "không退 (thoái) chuyển" → "không thoái chuyển". |
| Cầu an | Văn Mẫu Cầu An | Các chỗ "…" thành ô điền (ngày, tháng, năm, tên, năm sinh, gia quyến, địa chỉ); phần điền lưu riêng theo tài khoản. |
| Hồi hướng | Kệ Hồi Hướng | Bài hồi hướng truyền thống "Nguyện đem công đức này…" (4 câu) do chủ dự án gửi, thay bài kệ 8 câu biên soạn trước đó. Giữ câu dẫn và câu kết "Nam mô A Di Đà Phật (3 lần, vái 3 vái)." |

**Đã chốt với chủ dự án (11/11/2026):** câu chú cuối bài quán chiếu dùng phiên âm Hán-Việt
"Yết đế, yết đế, ba la yết đế, ba la tăng yết đế, bồ đề tát bà ha" (thay dòng "Ga-tê, Ga-tê…" đọc gần âm Phạn), khớp chú thích
"Phiên âm cổ truyền".

## 5. Bảng thông báo

Trong `public/config/notices.json`. Nội dung hiện tại là nguyên văn theo yêu cầu. Trên bảng gỗ 3D, tên bảng ở Bảo Tháp
ghi là **Bích Liên Bảo Tháp** theo yêu cầu. Mã nguồn cũ gọi công trình này là "Liên Hoa Bảo Tháp"; nhãn di chuyển nhanh
đã đổi thành "Đường ra Bích Liên Bảo Tháp". Cần xác nhận đâu là tên chính thức.
