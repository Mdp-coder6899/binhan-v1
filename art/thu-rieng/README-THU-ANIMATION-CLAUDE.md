# 15 ảnh thú riêng và gợi ý hoạt ảnh — Bình An Tự

## Bàn giao

- Gồm 15 PNG rời, mỗi file chỉ có một con, nền có alpha trong suốt; dùng làm ảnh hồ sơ trong menu Mái Ấm Bình An.
- Ảnh ở độ phân giải lớn để giữ nét. Claude nên tạo thumbnail WebP/PNG nhẹ cho danh sách trên điện thoại, giữ bản PNG gốc làm tham chiếu; chỉ tải ảnh của các thẻ đang hiển thị.
- Đây là ảnh tĩnh. Vuốt ve, bẹo má, liếm và ăn cần hoạt ảnh trong game; PNG không tự tạo chuyển động. Dùng ảnh làm chân dung UI, còn nhân vật trong cảnh nên là model low-poly có các bộ phận/pivot riêng hoặc sprite states riêng.

## Danh sách ảnh

| Loài | Tên trong hồ sơ | File | Nhận diện |
|---|---|---|---|
| Chó | Mực | `cho-muc.png` | Đen trắng, mõm và chân trắng |
| Chó | Vàng | `cho-vang.png` | Vàng kem, tai cụp |
| Chó | Bông | `cho-bong.png` | Trắng kem, lông bông |
| Chó | Đốm | `cho-dom.png` | Trắng, đốm nâu đậm |
| Chó | Nâu | `cho-nau.png` | Nâu hạt dẻ, ngực kem |
| Mèo | Mướp | `meo-muop.png` | Mướp xám nâu sọc |
| Mèo | Cam | `meo-cam.png` | Mèo vàng cam sọc |
| Mèo | Mun | `meo-mun.png` | Đen, ngực và đầu chân trắng |
| Mèo | Tam Thể | `meo-tam-the.png` | Kem, cam và xám đậm |
| Mèo | Bạc | `meo-bac.png` | Mướp bạc, mắt xanh xám |
| Bồ câu | Lam | `bo-cau-lam.png` | Lông trắng, vòng chân xanh nhạt |
| Bồ câu | Hồng | `bo-cau-hong.png` | Lông trắng ngà, vòng chân hồng dịu |
| Bồ câu | Vàng | `bo-cau-vang.png` | Lông trắng, lông cánh xám nhẹ, vòng chân vàng nhạt |
| Rùa | Sen | `rua-sen.png` | Rùa nước xanh lá, mai vàng xanh |
| Rùa | Nâu | `rua-nau.png` | Rùa nước xanh ô-liu, mai nâu vàng |

Chi tiết đầy đủ có trong `manifest.json`.

## Hoạt ảnh đề xuất

### Trạng thái chung

- **Chờ:** thở rất nhẹ, chớp mắt thưa, đổi tư thế nhỏ; tránh lặp động tác liên tục.
- **Được vuốt ve:** nghiêng đầu/nhắm mắt ngắn, đuôi hoặc cánh phản hồi; kết thúc trở lại trạng thái chờ.
- **Được cho ăn:** tiến đến bát, cúi đầu hoặc mổ/nhấm, dừng sau vài nhịp rồi quay lại vị trí. Chỉ chạy khi người chơi bấm “Cho ăn”.
- Chạy một hành động mỗi lần, dừng hoạt ảnh khi modal đóng hoặc thẻ khuất màn hình; tôn trọng `prefers-reduced-motion`.

### Phản ứng theo loài

- **Chó:** vẫy đuôi, nghiêng đầu; bẹo má thật nhẹ bằng squash-and-release ngắn; liếm mũi một lần; cúi ăn vài nhịp.
- **Mèo:** dụi má vào tay, chớp mắt chậm, vẫy/chóp đuôi; bẹo má nhẹ; liếm chân trước rồi vuốt mặt; cúi ăn.
- **Bồ câu:** gật đầu, rỉa cánh, vỗ cánh rất ngắn khi được vuốt; mổ hạt vài lần khi ăn. Không dùng động tác bẹo má.
- **Rùa:** rụt rồi đưa đầu ra chậm, chạm mai nhẹ; vươn cổ và nhấm rau vài lần. Không dùng động tác bẹo má.

Đối với Mái Ấm, nút trong danh sách có thể giữ **Vuốt ve** và **Cho ăn**. Bẹo má/liếm là phản ứng hoạt ảnh khi vuốt hoặc khi mở màn chi tiết, không cần thêm nhiều nút chiếm diện tích điện thoại.

## Prompt giao Claude

> Đưa 15 ảnh trong thư mục `thu-rieng/` vào danh sách thú của Mái Ấm Bình An theo `manifest.json`. Giữ nguyên tên và dữ liệu cứu hộ đang có; gắn ảnh theo ID/loài, không ghi đè nội dung mô tả. Hiển thị từng ảnh riêng trong khung đang trống của mỗi thẻ ở ảnh tham khảo, dùng `object-fit: contain`, nền trong suốt, kích thước responsive và alt text tiếng Việt. Tạo thumbnail nhẹ cho UI, chỉ tải ảnh gần viewport; giữ PNG gốc làm nguồn.
>
> Các PNG chỉ là chân dung tĩnh. Tạo hoạt ảnh tương tác nhẹ trong model thú 3D hiện có (Three.js) bằng group/pivot và transform đơn giản; không cố làm ảnh phẳng biến thành chuyển động liếm/ăn. Nếu chưa có model thú, dựng model low-poly nhẹ từ mesh đơn giản theo PNG làm tham chiếu, không thêm thư viện nặng.
>
> Hỗ trợ trạng thái chờ, vuốt ve và cho ăn; chó vẫy đuôi/nghiêng đầu/liếm mũi, mèo dụi má/liếm chân, bồ câu gật đầu/rỉa cánh/mổ hạt, rùa đưa đầu ra/nhấm rau. Bẹo má chỉ áp dụng nhẹ cho chó/mèo. Mỗi phản ứng khoảng 0.5–1.5 giây rồi trở về idle; tránh rung mạnh, biến dạng mặt, xuyên mesh, lặp liên tục hoặc tạo hiệu ứng làm thú trông đau. Dừng animation khi thẻ không hiển thị hoặc modal đóng; hỗ trợ `prefers-reduced-motion`.
>
> Giữ các nút **Vuốt ve** và **Cho ăn** trong UI mobile, chặn bấm lặp trong lúc animation đang chạy và phát phản ứng đúng một lần cho thao tác. Dùng thức ăn theo loài: hạt cho bồ câu, rau cho rùa, thức ăn phù hợp trong game cho chó/mèo. Không tự trừ sen ngoài hành động người dùng xác nhận.
>
> Sau tích hợp, báo file được thêm/sửa, đường dẫn ảnh và cách kiểm tra từng trạng thái. Không xóa ảnh nguồn hoặc cấu hình thú đã có.
