// =====================================================================
// 6 KHÁCH VÃN CHÙA (ảnh tham chiếu: docs/nhan-vat-phu/*.png). Không có nhãn tên, không chào khách —
// việc chào đón để dành cho nhân vật sư / trụ trì (bổ sung sau). Khách đi lại, ngồi ghế đá và thỉnh thoảng
// nói một lời chúc cầu an (VISITOR_WISHES) khi người chơi ở gần.
// Hình dáng / trang phục / đạo cụ dựng trong js/avatar.js (NPC_BUILD, cùng khung với avatar người chơi).
// Cỡ hiển thị như người chơi (1.05); nhân vật nam cao thêm 4% theo trục đứng, giữ nguyên bề ngang.
//
// route: lộ trình đi lại (lặp vòng), mỗi điểm [x, z, giây dừng, hướng mặt khi dừng (tùy chọn)].
// sit:   ngồi cố định trên ghế đá { x, z, yaw } — ghế đá có sẵn trong cảnh (bench() ở index.html).
// yaw / hướng mặt: 0 = nhìn về Chính điện (bắc), π = nhìn ra cổng (nam), π/2 = nhìn sang tây, -π/2 = sang đông.
// arms: tư thế tay [đưa ra trước, dang/khép] theo ảnh. Sửa lộ trình / lời chúc ở đây, không cần đụng phần dựng hình.
// =====================================================================
const PI = Math.PI;
export const SIDE_NPCS = [
  { id: 'anhAn', name: 'Anh An (áo ngũ thân ngà, khăn đóng)', gender: 'nam', hair: 'short',
    // Đi dọc lối từ cổng vào sân rồi quay lại; dừng ngắm Chính điện và nhìn ra cổng.
    route: [[1.25, 28.4, 6, PI - .2], [1.6, 22, 0], [1.8, 15.5, 4, 0], [-1.6, 15.5, 0], [-1.6, 22, 0], [-1.25, 28.4, 5, PI + .2]],
    arms: { L: [.95, -.12], R: [.55, .95] }, ref: 'npc-03-anh-an-huong-dan.png' },
  { id: 'coSen', name: 'Cô Sen (áo lam, mâm búp sen)', gender: 'nu', hair: 'female',
    // Đi vòng quanh lư hương (x 0, z 6), dừng quay mặt vào lư hương.
    route: [[-4.8, 3.6, 5, -PI / 2 - .3], [-5, 8.6, 0], [0, 10.6, 4, 0], [5, 8.6, 0], [4.8, 3.6, 5, PI / 2 + .3], [0, 1.6, 0]],
    arms: { L: [1.05, -.02], R: [1.05, .02] }, ref: 'npc-01-co-sen-phung-su.png' },
  { id: 'baHen', name: 'Bà Hến (tóc bạc, giỏ kim chỉ)', gender: 'nu', hair: 'bunPin', hairColor: '#a7a6ad',
    sit: { x: -8, z: 25.5, yaw: 0 }, // ghế đá bên trái lối vào, nhìn vào sân; khâu vá (giỏ kim chỉ trên lòng)
    arms: { L: [.95, .1], R: [1.05, -.1] }, ref: 'npc-02-ba-hen-nghe-nhan.png' },
  { id: 'khachAoDaiDo', name: 'Khách áo dài đỏ', gender: 'nu', hair: 'female',
    // Dạo dọc bờ hồ sen; hồ ở tâm (40, -4) → hướng ngắm hồ khoảng -0.55 … -0.75.
    route: [[27.2, 12.2, 6, -.67], [25.2, 14.6, 0], [22.6, 15.4, 4, -.73], [25.2, 14.6, 0], [29.4, 13.2, 5, -.55]],
    arms: { L: [.45, -.12], R: [.5, .12] }, ref: 'npc-04-khach-hanh-huong-ao-dai-do.png' },
  { id: 'khachTayNung', name: 'Khách Tày/Nùng (áo chàm, đàn tính)', gender: 'nam', hair: 'short',
    sit: { x: 31.2, z: 15.5, yaw: -PI / 2 }, // ghế đá bên hồ sen (ghế nằm dọc bắc–nam), ngồi quay về phía hồ, ôm đàn tính
    arms: { L: [.8, -.2], R: [.75, .25] }, ref: 'npc-05-khach-tay-nung-ao-cham.png' },
  { id: 'khachKhmer', name: 'Khách Khmer (áo lụa, sampot)', gender: 'nu', hair: 'female',
    // Dạo quanh cây bồ đề (x 25.5, z -21 — đã dời ra ngoài khi mở rộng Chính điện), dừng chắp tay hướng về gốc cây.
    route: [[22.1, -16.8, 7, -.75], [20.3, -13.2, 0], [24.9, -12.6, 4, -.07], [29.1, -15.4, 0], [28.9, -17.2, 6, .9]],
    arms: { L: [1.15, .5], R: [1.15, -.5] }, ref: 'npc-06-khach-khmer-sampot.png' }
];

// Lời chúc cầu an của khách vãn chùa (hiện ngắn trên đầu khách gần người chơi nhất).
export const VISITOR_WISHES = [
  'Cầu cho gia đình bình an, mạnh khỏe',
  'Mong mọi chuyến bay cất cánh an toàn, hạ cánh bình an',
  'Cầu Cảng hàng không Long Thành sớm hoàn thành, vận hành thuận lợi',
  'Chúc ACV vững bước, phát triển bền vững',
  'Cầu công việc hanh thông, sự nghiệp thăng tiến',
  'Mong năm nay nhiều may mắn, tài lộc dồi dào',
  'Chúc anh chị em trực ca đêm luôn khỏe mạnh',
  'Cầu mùa cao điểm Tết bay an toàn, đúng giờ',
  'Nguyện các cảng hàng không luôn bình an, thông suốt',
  'Chúc đồng nghiệp sân đỗ, kỹ thuật bình an mỗi ca làm',
  'Cầu cho con cái học hành tấn tới',
  'Mong thân khỏe, tâm an, việc thuận',
  'Chúc hành khách khắp nẻo đường thượng lộ bình an',
  'Cầu dự án Long Thành về đích an toàn, chất lượng',
  'Mong tài lộc vững vàng như đường băng, thăng tiến như máy bay cất cánh',
  'Cầu bình an cho đại gia đình ACV'
];
