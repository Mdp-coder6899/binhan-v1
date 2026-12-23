# ACV · Bình An Tự — V1

Chùa 3D (Three.js) chạy trên trình duyệt, có cộng đồng trực tuyến qua **Cloudflare Pages + Functions + D1**.

## Cấu trúc

| Đường dẫn | Nội dung |
|---|---|
| `public/index.html` | Game: cảnh 3D, điều khiển, chỗ ngồi chính điện, công quả trong cảnh, túi đồ, menu |
| `public/js/catalog.js` | Danh mục dùng chung trình duyệt + máy chủ: bảng quy đổi búp sen, hệ số pháp môn, nhiệm vụ, vật phẩm, bộ lọc lời lẽ |
| `public/js/learn.js` | Giới thiệu Phật học (6 bài) và Pháp môn / Thiền phái (4 hồ sơ) |
| `public/js/social.js` | Trò chuyện, tin riêng, bạn đồng tu, hồ sơ, tặng quà, chặn/báo cáo, xếp hạng, nhiệm vụ, góp ý |
| `public/js/online.js` | Kết nối API; tự chuyển ngoại tuyến khi không có máy chủ |
| `functions/api/[[path]].js` | Pages Function: mọi `/api/*` đi vào `server/api.js` |
| `server/api.js` | Toàn bộ API (xác thực ẩn danh, sổ ghi búp sen, phiên hoạt động, bạn bè, chat, quà, báo cáo, góp ý) |
| `migrations/0001_init.sql` | Lược đồ D1 |
| `dev-server.mjs`, `server/d1-shim.mjs` | Máy chủ thử cục bộ, giả lập D1 bằng `node:sqlite` |
| `tests/api-test.mjs` | Kiểm thử API với hai tài khoản giả lập |

### Thêm ở V2

| Đường dẫn | Nội dung |
|---|---|
| `public/js/progression.js` | Bảng 99 cấp (công thức XP, danh hiệu, mốc cấp 99) — dùng chung trình duyệt + máy chủ |
| `public/js/wardrobe.js` | Nhân vật nam/nữ, 7 bộ mỗi giới: áo tràng, nhân viên phụng sự, công sở, cán bộ sân bay, quản lý áo vest, áo dài truyền thống và áo dài lễ hội; vật phẩm mở theo cấp (`unlock`) |
| `public/js/avatar.js` | Dựng nhân vật chibi 3D theo dữ liệu tủ đồ; có kiểu hình riêng cho đồng phục phụng sự, công sở, sân bay, vest và áo dài |
| `public/js/chinhdien.js` | Chính Điện: Lễ Phật, Niệm Phật, Chú Đại Bi, Văn khấn |
| `public/js/syncdata.js` | Danh sách dữ liệu tu tập được đồng bộ và quy tắc hợp nhất |
| `public/config/chinh-dien.json` | Nội dung kinh văn (sửa không cần đụng code) — xem `docs/KIEM_DUYET_NOI_DUNG.md` |
| `public/config/notices.json` | Bảng thông báo trong cảnh (vị trí, nội dung, ngày hiển thị) |
| `migrations/0003_accounts.sql` | Bảng mới: phiên thiết bị, liên kết Google, đồng bộ dữ liệu, hợp nhất, cài đặt — chỉ tạo bảng, không đổi dữ liệu cũ |

### Chính điện mở rộng (giai đoạn 1)

Kích thước gom ở hằng `HALL` trong `public/index.html`: nền x ±18, z −33,4 → −8,7 (lùi về sau, cách gác chuông 1,4); lòng điện 28 × 17,5 (tường x ±14, tường hậu z −31,5, cửa z −14). Bên trong: 56 bồ đoàn (`SEAT_ROWS` = 7 hàng × 8, lối giữa ~3,3), ban thờ nới rộng, hai kệ dâng lễ hai bên với đúng `OFFER_CFG.slots` = 10 ô (`OFFER_SLOTS`, ô 1–5 kệ trái, 6–10 kệ phải). Lễ phẩm (hoa sen, quả, trà, đèn) dùng InstancedMesh; `setOffering(ô, loại)` đổi hiển thị, `?xemle=1` để xem đủ 10 ô. Lối sau điện nhập vào sân Võ Đường, hai lối hông dời ra x ±18,3…20,3, cây bồ đề dời tới x 25,5. Giai đoạn 3: tab **📖 Nghi văn** trong bảng Chính điện (`public/js/chinhdien.js`, nội dung `nghiVan` trong `public/config/chinh-dien.json`) gồm các nhóm Tụng Bát Nhã (bản diễn nghĩa), Sám hối, Tri ân, Phát nguyện, Cầu an (có ô điền, lưu theo tài khoản qua `data.nghiVan`), Hồi hướng. Trình đọc theo đoạn: phát/tạm dừng, tô sáng & theo dòng, chạm đoạn để nhảy, A−/A+, nghe đọc (nếu thiết bị có giọng tiếng Việt); đọc trọn bài ghi nhận như Khấn nguyện. Nguồn và điểm cần xác nhận: `docs/KIEM_DUYET_NOI_DUNG.md` mục 4.

### Dâng lễ (giai đoạn 2)

- **Lễ phẩm** (`public/js/catalog.js`, mục `qua`, cờ `offer`): Bình hoa sen 100, Mâm quả chay 200, Khay trà 120, Đèn nhỏ 60 búp sen (Nén hương 10/nén); đổi ở Gian hàng Lễ Phẩm, cộng dồn được, không tặng được. Cấu hình chung `OFFERING = { slots: 10, minutes: 10, perUser: 1 }`.
- **Máy chủ** (`server/api.js`, `migrations/0010_offerings.sql`): `GET offerings`, `POST offerings/place {slot, item, ref}`, `POST offerings/clear {slot}`. Trừ lễ phẩm và giữ chỗ trong cùng một giao dịch; hạn 10 phút tính ở máy chủ, hết hạn tự trống (mất kết nối không giữ chỗ). Lỗi trả về `no_item` / `have` / `busy` / `full` kèm danh sách hiện tại.
- **Trong game**: hai điểm "🪷 Kệ dâng lễ" trước hai kệ → chọn lễ phẩm + ô trống → nhân vật đi theo lối bên / dải trước kệ, đặt lễ, chắp tay vái → lễ hiện 10 phút (đọc lại máy chủ mỗi 15 giây khi ở trong điện) → hết giờ thu nhẹ. Trong 10 phút có nút Đọc văn khấn, Ngồi tĩnh niệm, Thu lễ sớm (không hoàn lễ phẩm). Ngoại tuyến: giữ 1 lễ trên máy, không trừ vật phẩm.
- **Kiểm thử**: `node tests/offerings-test.mjs` (25 ca: trừ món, gửi lặp, hai người cùng ô, 1 người/1 ô, hết 10 phút, đủ 10 ô).
- **Triển khai**: chạy migration mới trước khi deploy: `npx wrangler d1 migrations apply acvbinhan-db --remote`.

### Thuyền thiền: vòng hồ sen và vòng quanh Tự đi chung

- **Trên thuyền** (cả ba kiểu: vòng hồ, chờ ở bến, vòng quanh Tự): kéo để xoay góc nhìn quanh thuyền, đổi camera Theo sau / Trên cao /
  Vòng quanh, thu phóng và mở Cộng đồng để trò chuyện như lúc đi bộ (`updateRide`, `rideLook` trong `public/index.html`).
- **Vòng hồ sen**: miễn phí, đi một mình, ~40 giây, Tâm An +10, +8 búp sen (`ACTIONS.thuyen`, 8 lượt có thưởng/ngày).
- **Vòng quanh Tự** (chữ hiển thị cho người chơi; trong mã vẫn là `thuyenvong`): thuyền 4 khách, ~180 giây: bến → kênh đông → trọn vòng sông dưới 4 cầu vòm → về bến. Khách **chạm chọn** một trong ba
  ô (`BOAT.modes` trong `public/js/catalog.js`), mỗi ô là một chuyến riêng, giữ trước đúng giá ô đó:
  4 khách 20 (chờ đủ 4) · 2–3 khách 50 (đủ 2 thì chờ thêm 20 giây cho người thứ 3) · một mình 150 (chạy ngay). Người sau chạm cùng ô sẽ vào
  chung chuyến đang chờ (bảng chọn hiện "Đang chờ 1/4 · tên người"). Chờ ≥ 30 giây hiện nút **📣 Kêu gọi trên kênh Cộng đồng** (mỗi chuyến
  1 lần / 3 phút); tin kêu gọi có nút "🚣 Tới bến thuyền" cho người đọc. Quá 15 phút chưa đủ khách thì tự hủy, hoàn đủ; rời trước giờ chạy
  hoàn đủ; về bến sớm không hoàn, không thưởng. Về đủ tuyến: Tâm An +20, +30 búp sen (`ACTIONS.thuyenvong`, 3 lượt có thưởng/ngày).
  Mọi khách chạy theo giờ máy chủ nên thấy cùng một vị trí, bạn đồng hành hiện đúng ghế.
- **Máy chủ**: `GET boat/trip`, `POST boat/join {mode, ref}`, `POST boat/leave`, `POST boat/call`; bảng `boat_trips`, `boat_riders`
  (`migrations/0011_boat_trips.sql`, `0013_boat_modes.sql`). Kiểm thử: `node tests/boat-test.mjs`.
- **Cầu vòm**: 4 cầu lớn đỉnh 3,45 m, nhịp lệch ra phía ngoài để chân cầu (cả trụ đá) cách mép vòng đường đi bộ ≥ 0,7 m — đầu trong tính từ
  tim sông: tây −5,7 · đông bắc −5,4 · cổng nam −6,6 · bắc −7,2 m; đầu ngoài 10,2 m (cổng nam 9,6, tây 9,2) (`SPAN` trong `public/index.html`).
  Đỉnh vòm dời về gần luồng thuyền; thông thủy tại ghế ngồi ≥ 2,5 m. Cầu kênh (54, -4) đỉnh 3,4 m, nhịp ±7,4 m; vòng đường đi bộ
  dừng ở hai chân cầu kênh (`RING_ARC`), không chạy ngầm dưới nhịp.
  Dốc tối đa ~35–40° (sườn trong), có vân bậc đá.
- **Triển khai**: chạy `npx wrangler d1 migrations apply acvbinhan-db --remote` (migration 0011, 0013) trước khi deploy.

### Quầy vé xe điện tham quan

- **Hai quầy** cạnh hai bãi xe (`TICKET_BOOTHS` trong `public/index.html`): "VÉ SÂN BAY LONG THÀNH" `(-6.2, 81)` và "VÉ BÍCH LIÊN BẢO THÁP"
  `(-73.8, 1.7)`; mỗi quầy một nhân viên áo dài đỏ, bên cạnh có bảng thông báo riêng (vẽ lại khi qua mốc giá). Quầy Sân bay quay mặt
  ra lối đi chính (đông), bảng thông báo ở phía nam quầy; quầy nằm sát rìa bản đồ nên có vùng đi được riêng `TICKET_YARD`.
- **Mốc ngày** (mỗi điểm đến một mốc, `TICKETS.dest.*.openAt` ghi đè mốc chung `TICKETS.openAt`; `runText` = ngày xe chạy):
  Bích Liên Bảo Tháp đặt chỗ trước đến hết 30/12/2026 · 31/12/2026 mở bán chính thức · 25/01/2027 xe chạy.
  Sân bay Long Thành đặt chỗ trước đến hết 31/05/2027 · 01/06/2027 mở bán chính thức · tháng 9/2027 xe chạy.
  Vé đã mua luôn giữ hiệu lực và giá đã trả. Đổi mốc thì sửa cả bảng thông báo trong `public/config/notices.json`.
- **Giá** (`TICKETS` trong `public/js/catalog.js`): trước mốc mở bán của từng điểm đến (00:00 giờ VN) đặt chỗ trước 300 búp sen/lượt; từ đó 500. Vé đặt trước
  giữ nguyên giá, vẫn dùng được sau ngày mở bán. Mỗi vé 1 người, 1 lượt, 1 điểm đến. Chưa có hủy/hoàn vé.
- **Giờ làm việc** 07:45–16:30 giờ VN (`TICKETS.hours = [7.75, 16.5]`, chữ hiển thị `TICKETS.hoursText`) cho cả 4 nhân viên (2 quầy vé +
  2 quầy Lễ Phẩm): ngoài giờ nhân viên rời quầy, quầy báo "Quầy mở cửa từ 07:45 đến 16:30", máy chủ cũng từ chối bán (409).
  Thử giờ khác trên máy: `?gioVN=2026-12-19T07:44` (chỉ localhost).
- **Máy chủ**: `GET tickets`, `POST tickets/buy {dest, ref}` — trừ búp sen và tạo vé trong cùng một giao dịch, gửi lặp cùng `ref` không trừ lần hai;
  bảng `tickets` (`migrations/0012_tickets.sql`). Ngoại tuyến chỉ xem giá. Menu ☰ → "Vé của tôi". Kiểm thử: `node tests/tickets-test.mjs`.
- **Triển khai**: chạy migration 0012 (cùng lệnh trên) trước khi deploy.

### Thời tiết Sài Gòn (gần đúng) · nước chảy, gió, lá rơi

- **Nguồn**: Open-Meteo Forecast API, một điểm cố định trung tâm TP.HCM `10.8231, 106.6297` (không dùng vị trí người chơi). Đây là dữ liệu
  **mô hình**, không phải cảm biến tại chùa. Gói miễn phí chỉ cho mục đích phi thương mại, dữ liệu CC BY 4.0 (game ghi nguồn trong bảng
  Thời tiết). Nếu chuyển gói trả phí: đặt secret `OPEN_METEO_KEY` ở máy chủ (`npx wrangler pages secret put OPEN_METEO_KEY`).
- **Máy chủ** (`server/api.js`): `GET /api/weather` — gọi Open-Meteo, chuẩn hóa (`normalizeWeather`: mã WMO → `condition` clear /
  partlyCloudy / overcast / fog / rain / thunderstorm / unavailable + `intensity` none / light / moderate / heavy, kèm nhiệt độ, mây, gió,
  `updatedAt`, `stale`), giữ dùng chung 10 phút (bộ nhớ isolate + Cache API của Cloudflare). Lỗi mạng → trả mẫu gần nhất (`stale: true`,
  tối đa 3 giờ); không có mẫu → `unavailable`. Không cần migration.
- **Trong game** (`public/index.html`, khối "THỜI TIẾT SÀI GÒN"): tải sau khi cảnh đã chạy, lặp lại mỗi 10 phút và khi quay lại tab;
  mẫu gần nhất lưu ở `localStorage` (`ba_weather_v1`). Chuyển trạng thái trong ~30 giây. Hiệu ứng: trời/sương ngả xám theo mây, nắng dịu,
  thêm mây khối, vệt mưa (một `LineSegments` tính trong shader, không vẽ dưới mái / trong Chính điện), gợn mưa trên nước, sân gạch –
  lối đá – mái ngói ướt (tạnh thì giữ ~3 phút rồi khô dần), tiếng mưa nhỏ theo nút âm thanh, giông chỉ chớp rất nhẹ. Gió thật chỉnh nhẹ
  hướng và sức gió nền. Số vệt mưa theo đồ họa: Cao 100% · Vừa 50% · Tiết kiệm 12%; tắt "hiệu ứng hạt" thì không vẽ vệt mưa.
- **Giao diện**: dòng thời tiết dưới đồng hồ (`☁ 27°C · Nhiều mây · 08:00`), chạm để xem chi tiết, nguồn và bật/tắt "Hiệu ứng thời tiết"
  (cũng có trong Cài đặt). Thời tiết chỉ đổi cảnh — không đổi giờ (`timeMode` độc lập), XP, búp sen, nhiệm vụ, vé hay hoạt động.
- **Xem thử trên máy**: `?thoiTiet=nang | it-may | u-am | suong | mua-nhe | mua-vua | mua-lon | giong` (chỉ localhost).
- **Nước, gió, lá**: mặt sông có UV dọc dòng (`strip(..., flow)`, `M.river`, `RIVER_FLOW`) nên chảy vòng quanh chùa; gió nền thổi liên tục
  (`WIND.base`) nên cây cỏ lay nhẹ cả khi không có cơn gió; lá rơi lác đác quanh tán cây gần người chơi, dày hơn trong cơn gió.

### Hiển thị mượt (chống nhấp nháy)

- Nền Chính điện: mặt trên các lớp lệch nhau ≥ 5 mm (đá 1.21 · viền đá sáng 1.22 · sàn gỗ 1.245 · thảm 1.265) — không đặt hai mặt cùng độ cao.
- Bóng đổ: tâm khung bóng mặt trời khớp theo lưới điểm ảnh của bản đồ bóng nên mép bóng không lấp lánh khi đi lại.
- Đèn: số đèn trong cảnh luôn cố định; đồ họa thấp chỉ đưa độ sáng đèn về 0 (đổi số đèn buộc biên dịch lại shader → khựng, chớp sáng).
- Bảng "KHUÔN VIÊN MỚI" dời ra bãi cỏ góc tây bắc `(-12.6, -37.6)`; ô "liên hệ" thay bằng lời chúc. Nếu đã sửa bảng thông báo qua trang
  quản trị (ghi đè trên D1), cần sửa tọa độ ở đó nữa.

### Cảnh quan: gió, mặt nước, cây, đoàn quét sân, tịnh viện

Tất cả trong `public/index.html`:

- **Gió** (`WIND`, `swayMat`): mỗi 35–60 giây một cơn 7–12 giây, hướng đổi chậm; cây/tre/cỏ/lau lay trong shader theo độ cao (thân gần như đứng yên).
- **Mặt nước**: gợn lăn tăn trong shader của `M.water` (giữ texture + trượt UV cũ); vòng gợn tròn thưa trên hồ, khi hoa đăng chạm nước và khi lá rơi xuống nước.
- **Lá rơi**: chỉ trong cơn gió, từ tán cây gần người chơi; rơi vào sân quét thì thành lá quét được (dùng chung `leafList`), xuống nước thì gợn rồi chìm, trên lối đi/sân gạch thì tan sau 2,5 giây.
- **Cây**: bồ đề `(25.5, -21)` tán xòe + 260 lá hình tim; cây đa mới `(-23, -29.5)` thay cây đào; cây tán rộng có thêm dáng tán dù và dáng thẳng (tổng số cây không đổi).
- **Đoàn quét sân**: 09:00, 12:00, 15:00 giờ Việt Nam, mỗi buổi 150 giây, mượn 3 NPC dạo sân (1 tăng/ni + 2 Phật tử); mỗi khung giờ chạy một lần (ghi trong `localStorage`, khóa `ba_sweep_done`), chỉ bắt đầu trong 60 giây đầu của giờ đó. Xem thử ngay: thêm `?quetsan=1` vào địa chỉ.
- **Tịnh viện** (vùng `JINGYUAN`, x 20.4–35.2, z −38.9…−24.4): nhà khách `(23.2, -30.5)`, nhà Tăng Ni `(32.9, -30.5)`, Phương trượng `(28.05, -36.4)`, cổng `(28.05, -26.95)`; nhánh lát đá nối lối hông đông. Chỉ kiến trúc, không có chức năng lưu trú.
- **Đồ họa thấp**: tối đa 3 gợn, 4 lá bay, gợn thưa hơn, gợn nước nhẹ hơn, nửa số lá bồ đề.

### Bãi đỗ xe điện tham quan

Hai trạm trong `public/index.html` (khối `CART_LOTS` ở mục cây cỏ, phần dựng ở mục "BÃI ĐỖ XE ĐIỆN THAM QUAN"), đặt bên kia lối đi, đối diện hai bảng thông báo:

- **Sân bay Long Thành**: phía tây lối qua cầu nam, x −2.6 → −15.4, z 62.8 → 77.8.
- **Bích Liên Bảo Tháp**: phía bắc đường ra tháp, x −71.6 → −86.6, z −5.3 → −18.1 (lối ra/vào ở đầu gần cầu vì đầu tây có rào tu sửa).

Mỗi bãi có 4 ô đỗ kẻ vạch, làn chờ riêng 3 xe, khoảng quay đầu có lối ra/vào nối đường, viền gạch, cọc đá ngăn với lối đi bộ và biển "TRẠM XE ĐIỆN". 14 xe đỗ dùng chung một khung low-poly qua InstancedMesh, có va chạm. Mới là xe đỗ tĩnh, chưa có tuyến chạy và lên/xuống xe. Kiểm thử: `window.__binhAn.cartParked`.

### Thư Hiên Bình An (thư viện đọc sách)

- **Trong cảnh**: hiên gỗ mái ngói `LIB_HIEN` tại `(-30, -16.5)` — bãi cỏ phía tây Chính điện, nam gốc đa, ngoài trục ban thờ (sàn 6.6 × 4.6 m cao 0.16, vách hậu nam + vách tây, mở phía bắc và đông). Hai tủ sách chia tầng theo màu nhóm, bàn đọc, 4 bồ đoàn. Lại gần → nút "Mở tủ sách"; chạm biển "THƯ HIÊN" cũng mở. Biển chỉ đường bên lối hông điện `(-22.3, -15.4)`; ⚡ Đi nhanh → "📚 Thư Hiên".
- **Sân đọc**: 10 ghế gỗ (`LIB_CHAIRS`, 2 hàng trên sân lát đá `LIB_COURT` phía bắc hiên). Trạm "🪑 Sân đọc" → chọn ghế, hoặc đứng trước ghế → "Ngồi đọc sách"; nhân vật tự tìm đường (`libPath`) rồi ngồi; bảng ghế có Mở tủ sách / Đọc tiếp / Đứng dậy. Kiểm thử: `window.__binhAn.goToReadSeat(id)`, `libChairTaken()`.
- **Mở từ menu**: ☰ → 📚 Thư viện (`data-m="library"`, tách riêng với 📖 Sổ cầu an `data-m="book"`).
- **Danh mục**: `library/sach.json` (anh sửa: nhóm, file EPUB, `rights`). Chạy `node tools/build-library.mjs` (hoặc `npm run library`) → đọc metadata EPUB thật (nhan đề, tác giả, mục lục, bìa), sinh `public/config/library.json`, toàn văn `books/<id>.json` và `server/library-index.js`.
- **Quyền sử dụng**: `rights: "removed"` = gỡ hẳn, không hiện cả nhan đề (29 cuốn từ 30/11/2026); `"review"` = chỉ hiện thông tin thư mục, toàn văn nằm ở `library/private/` (không thuộc `public/` → không bị deploy). Đổi thành `"approved"` khi đã xác nhận được phép phát hành → chạy lại công cụ → toàn văn vào `public/books/`. Máy thử: `node dev-server.mjs --private-books` để đọc cả sách chưa xác nhận.
- **Trình đọc** (`public/js/library.js`): lật trang (cột CSS, vuốt / chạm lề / phím ←→) hoặc cuộn cả chương; mục lục, đánh dấu, tiến độ; cỡ chữ, giãn dòng, 4 nền (giấy vàng, kem sáng, trắng ngà, nâu đêm), độ sáng vùng đọc, màu chữ, kiểu chữ; toàn màn hình (iPhone: ẩn thanh công cụ). Tiến độ + cài đặt lưu `data.libRead` / `data.libPrefs`, đồng bộ theo tài khoản.
- **Thưởng** (`ACTIONS.doc`): đoạn đọc ~700 ký tự có mã nội dung cố định `"<chương>-<đoạn>"`; đoạn chiếm phần lớn vùng đọc đủ 20 giây → +10 búp sen (13/11; trước là +5), mỗi đoạn một lần / tài khoản (ledger ref `doc:<sách>:<đoạn>`), tối đa 10 đoạn (100 búp sen) / ngày. `library/start` → `library/claim` do máy chủ đo giờ; mỗi tài khoản chỉ một đoạn đang đo (bảng `reading_open`, migration 0014). Bộ đếm dừng khi app ở nền, mở bảng khác, không thao tác 3 phút. Ngoại tuyến không tính sen.

## Đăng nhập Google (cần cấu hình một lần)

1. Google Cloud Console → APIs & Services → Credentials → *Create OAuth client ID* → loại **Web application**.
   *Authorized JavaScript origins*: `https://acvbinhan.pages.dev` (và tên miền riêng nếu có; thêm `http://localhost:8794` để thử trên máy).
   Không cần *redirect URI* (dùng Google Identity Services dạng popup). Màn hình đồng ý (OAuth consent) chỉ cần phạm vi mặc định `openid email profile`.
2. Đặt Client ID cho Pages (Client ID không phải bí mật, nhưng đặt qua biến môi trường để đổi không cần sửa code):

```bash
npx wrangler pages secret put GOOGLE_CLIENT_ID --project-name acvbinhan
```

3. Áp dụng migration mới rồi triển khai:

```bash
npx wrangler d1 migrations apply acvbinhan-db --remote
```

Cách hoạt động: trình duyệt nhận ID token từ Google → gửi một lần lên `/api/auth/google` → máy chủ xác minh chữ ký RS256 bằng
khóa công khai của Google, kiểm tra `aud` = `GOOGLE_CLIENT_ID`, `iss`, hạn dùng → cấp phiên thiết bị bằng cookie `HttpOnly; SameSite=Lax; Secure`.
Trình duyệt không lưu email hay mã Google. Khách vẫn dùng được như cũ; liên kết Google giữ nguyên tài khoản; nếu Google đã gắn với tài khoản
khác thì hỏi người dùng (chuyển sang hoặc hợp nhất), không tự ghi đè.

Thử trên máy không cần Google thật: `node dev-server.mjs --dev-google` hiện nút "Đăng nhập Google thử" (chỉ máy chủ cục bộ bật được).

## Trang quản trị `/admin.html`

Đăng nhập bằng Google; chỉ email trong biến `ADMIN_EMAILS` (nhiều email cách nhau bằng dấu phẩy) mới vào được, không tạo tài khoản game.
Có: tổng quan (người dùng, hoạt động 14 ngày, theo đơn vị), danh sách người dùng (tìm, lọc, sắp xếp, tải CSV), chi tiết từng người (cấp, XP, sổ ghi, tin nhắn),
khóa / mở khóa, đổi tên, xóa vĩnh viễn theo yêu cầu (nhập lại mã để xác nhận), xử lý báo cáo và góp ý, sửa bảng thông báo trong cảnh, nhật ký mọi thao tác.

- **🆕 Có gì mới**: sửa / thêm / xóa / sắp xếp các đợt cập nhật và từng dòng (ghi đè `config/changelog.json`, khóa `changelog` trong bảng
  `settings`; game đọc `GET /api/content/changelog`, không có thì dùng file). Đợt đầu danh sách là đợt mới nhất — thêm đợt mới thì người chơi cũ
  thấy bảng một lần. "Khôi phục mặc định" bỏ ghi đè.
- **Bảng chọn biểu tượng**: bấm ô biểu tượng ở "Bảng thông báo" và "Có gì mới" để chọn theo nhóm (Chùa & lễ, Cảnh quan, Hoạt động, Đi lại,
  Cộng đồng, Ký hiệu), hoặc gõ / dán biểu tượng bất kỳ (tối đa 8 ký tự).

```bash
npx wrangler d1 migrations apply acvbinhan-db --remote
```

```bash
npx wrangler pages secret put ADMIN_EMAILS --project-name acvbinhan
```

Phiên quản trị: cookie `ba_admin` HttpOnly, SameSite=Strict, chỉ gửi tới `/api/admin`, hết hạn sau 12 giờ; gỡ email khỏi `ADMIN_EMAILS` thì mất quyền ngay.
Thử cục bộ: `node dev-server.mjs --dev-google` (quản trị thử: `admin@example.com`, hoặc thêm `--admin email`).

## Sửa bảng thông báo không cần triển khai lại

Sửa `public/config/notices.json` rồi deploy, hoặc ghi đè ngay trên D1 (ưu tiên hơn file):

```bash
npx wrangler d1 execute acvbinhan-db --remote --command "INSERT OR REPLACE INTO settings(k,v,updated_at) VALUES('notices', '<nội dung JSON giống notices.json>', strftime('%s','now')*1000)"
```

Xóa ghi đè: `DELETE FROM settings WHERE k='notices'`.

## Chạy thử trên máy (không cần tài khoản Cloudflare)

Cần Node.js 22.13 trở lên.

```bash
node dev-server.mjs --port 8794
```

Mở http://127.0.0.1:8794/. Dữ liệu thử nằm ở `.dev-data/binhan.sqlite` (thêm `--fresh` để xóa làm lại).

```bash
node tests/api-test.mjs
```

Mở `public/index.html` bằng máy chủ tĩnh bất kỳ (không có `/api`) thì game tự chạy **ngoại tuyến**: các hoạt động trong chùa vẫn dùng được, điểm tính tạm trên máy và ghi rõ "(trên máy)"; trò chuyện, kết bạn, đổi vật phẩm hiện thông báo cần máy chủ.

## Nhạc nền chung

Ứng dụng có một nhạc nền cho toàn bộ khuôn viên. Hiện chưa kèm file âm thanh. Khi đã chọn bản nhạc được phép sử dụng, đặt file tại `public/audio/ambient.mp3` (hoặc một đường dẫn khác trong `public/`) rồi cập nhật trường `url` trong `public/config/music.json`; ghi tác giả và giấy phép vào `credit`. Không thêm nhạc chưa được cấp phép.

Trong chùa, chạm nút 🎵 để bật/tắt. Nhạc mặc định tắt, chỉ bắt đầu sau thao tác người dùng để tương thích iPhone/iPad và Android. Âm lượng lưu trên thiết bị trong **Menu → Cài đặt**. Phát lặp bằng `loop`; để nối vòng thật êm, dùng file đã được cắt khớp đầu/cuối.

## Triển khai trên Cloudflare

Đã triển khai: **https://acvbinhan.pages.dev** (dự án Pages `acvbinhan`, D1 `acvbinhan-db` vùng APAC, bí mật `SALT` đã đặt).

Cập nhật bản mới (chạy trong thư mục này):

```bash
npx wrangler d1 migrations apply acvbinhan-db --remote
```

```bash
npx wrangler pages deploy public --project-name acvbinhan --branch main
```

Lệnh thứ nhất chỉ cần khi có file mới trong `migrations/`. Xem báo cáo/góp ý:

```bash
npx wrangler d1 execute acvbinhan-db --remote --command "SELECT * FROM reports ORDER BY id DESC LIMIT 20"
```

## Quy tắc đã cài phía máy chủ

- **Tài khoản ẩn danh**: chỉ tên hiển thị + đơn vị; mã phiên lưu dạng SHA-256. Tối đa 8 tài khoản/giờ/mạng.
- **Cấp 1–99 & vật phẩm**: XP = búp sen tích lũy từ sổ ghi; máy chủ tính cấp, quyết định món nào đã mở khóa và kiểm tra mỗi lần trang bị (ô, giới tính nhân vật, cấp). Trình duyệt không gửi XP hay cấp lên. Hoạt động cộng đồng (tặng quà, kết bạn, trò chuyện) do máy chủ tự cộng XP, tối đa 5 lần/ngày.
- **Đăng nhập Google**: phiên riêng từng thiết bị (bảng `auth_tokens`), cookie HttpOnly; yêu cầu POST bằng cookie bắt buộc header `x-ba: 1` (chống CSRF). Hợp nhất khách → Google chuyển sổ ghi (đổi mã ref để không trùng), bạn bè, chặn, quà; tài khoản khách giữ nguyên nhưng ngừng đăng nhập (bảng `merges`).
- **Sổ ghi búp sen**: số dư = tổng sổ ghi; mỗi dòng có mã yêu cầu duy nhất nên gửi lại không bị cộng trùng; đổi vật phẩm dùng một câu lệnh có điều kiện nên không thể âm số dư.
- **Chống bấm lấy điểm**: hoạt động có thời lượng (tụng kinh, gõ mõ, ngồi thiền, công quả, thuyền, học) được máy chủ đo từ lúc bắt đầu tới lúc hoàn tất; nút bấm nhanh có nhịp chờ; mỗi hoạt động có giới hạn ngày.
- **Trò chuyện**: không gửi được khi ở trong chính điện; tối thiểu 3 giây/tin, 10 tin/phút, 300 tin/ngày; lọc lời lẽ và chặn đường dẫn; người chưa là bạn chỉ gửi 3 lời làm quen/ngày; chặn hai chiều; tin bị 3 người báo cáo sẽ tự ẩn.
- **Người chơi đang ở chùa**: mỗi máy gửi vị trí 2,5 giây/lần (bảng `presence`, migration 0002); quá 20 giây không cập nhật coi như đã rời đi; người đã chặn nhau không thấy nhau. Nhân vật người chơi thật có nhãn tên xanh, chạm để mở hồ sơ.
- **Quà tặng** chỉ giữa bạn đồng tu, lấy từ túi đồ người tặng; mỗi ngày nhận 3 nén hương.

## Giới hạn còn lại

- Vị trí "trong chính điện" do trình duyệt báo lên; máy chủ chặn nhưng không tự kiểm chứng được vị trí.
- Chưa có trang quản trị: xem báo cáo/góp ý bằng `wrangler d1 execute binhan-tu --remote --command "SELECT * FROM reports"`.
- Trò chuyện dùng hỏi lại mỗi 4 giây (polling), phù hợp quy mô nhỏ; quy mô lớn nên chuyển sang Durable Objects/WebSocket.
- Bộ lọc lời lẽ là danh sách từ, không thay thế kiểm duyệt của con người.
- Nội dung Phật học/Pháp môn tóm lược từ tài liệu được cung cấp; nên có người am hiểu Phật học rà soát trước khi phát hành.
