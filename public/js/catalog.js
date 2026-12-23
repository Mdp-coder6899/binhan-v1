// =====================================================================
// DANH MỤC DÙNG CHUNG (trình duyệt + máy chủ)
// "Búp sen" chỉ là điểm tu tập trong ứng dụng: không có giá trị tiền thật,
// không mua bằng tiền, không quy đổi thành công đức ngoài đời.
// =====================================================================
import { WARDROBE, OPTIONAL_SLOTS as WARDROBE_OPTIONAL } from './wardrobe.js';
export { levelFor, nextLevelAt, rankFor, progressFor, xpAtLevel, MAX_LEVEL } from './progression.js';
export const VERSION = '2.0.0';

// Hệ số theo pháp môn lấy từ PHAP_MON_THIEN_PHAI_DATA.md (mục "Trong app").
export const SCHOOLS = {
  tinhdo: { name: 'Tịnh Độ', mult: { niem: 1.3 }, note: 'Hệ số 1,3 cho lần hạt niệm Phật' },
  lamte: { name: 'Lâm Tế', mult: { lay: 1.3, lay3: 1.3 }, note: 'Hệ số 1,3 cho lễ lạy' },
  taodong: { name: 'Tào Động', mult: { thien: 1.5, thuyen: 1.1, thuyenvong: 1.1 }, note: 'Hệ số 1,5 cho thời ngồi (theo phút), 1,1 cho hoạt động thiền' },
  truclam: { name: 'Trúc Lâm', mult: { thien: 1.3 }, note: 'Hệ số 1,3 cho thiền định, tối đa 60 phút mỗi phiên' }
};

// Bảng quy đổi. kind: instant (ghi nhận ngay, có nhịp chờ), session (máy chủ đo thời gian
// từ lúc bắt đầu tới lúc hoàn tất), minutes (thưởng theo số phút trọn vẹn).
export const ACTIONS = {
  niem:   { label: 'Niệm Phật (một hạt)',      base: 2,  kind: 'instant', cooldown: 3,  daily: 108 },
  lay:    { label: 'Lạy Phật',                 base: 3,  kind: 'instant', cooldown: 8,  daily: 30 },
  huong:  { label: 'Thắp hương',               base: 2,  kind: 'instant', cooldown: 10, daily: 10 },
  chuong: { label: 'Thỉnh chuông',             base: 2,  kind: 'instant', cooldown: 15, daily: 10 },
  lay3:   { label: 'Ba lạy tại chỗ ngồi',      base: 8,  kind: 'session', min: 8,  daily: 10 },
  mo:     { label: 'Gõ mõ',                    base: 10, kind: 'session', min: 30, daily: 8 },
  kinh:   { label: 'Tụng kinh',                base: 15, kind: 'session', min: 45, daily: 6 },
  khan:   { label: 'Khấn nguyện',              base: 3,  kind: 'session', min: 6,  daily: 6 },
  // Ngồi thiền: +base cho MỖI `per` phút trọn vẹn (13/11: 50 búp sen / 5 phút), tối đa maxMin phút một phiên, `daily` phiên có thưởng / ngày.
  thien:  { label: 'Ngồi thiền (mỗi 5 phút)',  base: 50, kind: 'minutes', per: 5, min: 300, maxMin: 60, daily: 4 },
  thuyen: { label: 'Thuyền thiền',             base: 8,  kind: 'session', min: 38, daily: 8 },
  // Thuyền vòng quanh chùa (~180 giây): đăng ký chuyến đi chung qua boat/join (giá theo số khách, xem BOAT); tối đa 3 lượt có thưởng mỗi ngày.
  thuyenvong: { label: 'Thuyền vòng quanh Tự', base: 30, kind: 'session', min: 170, daily: 3, ticket: true },
  sweep:  { label: 'Quét lá sân chùa',         base: 12, kind: 'session', min: 14, daily: 6 },
  water:  { label: 'Gánh nước tưới rau',       base: 12, kind: 'session', min: 18, daily: 6 },
  garden: { label: 'Trồng rau',                base: 12, kind: 'session', min: 12, daily: 6 },
  hoc:    { label: 'Học một bài Phật học',     base: 4,  kind: 'session', min: 20, daily: 6 },
  // V2
  que:     { label: 'Gieo quẻ bình an',        base: 3,  kind: 'instant', cooldown: 20, daily: 3 },
  daibi:   { label: 'Trì tụng Chú Đại Bi',     base: 20, kind: 'session', min: 150, daily: 3 },
  vankhan: { label: 'Đọc văn khấn đi chùa',    base: 6,  kind: 'session', min: 40, daily: 3 },
  congdong:{ label: 'Hoạt động cộng đồng',     base: 4,  kind: 'server',  daily: 5 },  // máy chủ tự ghi khi tặng quà / kết bạn / trò chuyện
  // Thư Hiên: mỗi "đoạn đọc" (mã nội dung cố định, xem tools/build-library.mjs) hiển thị đủ `min` giây → +base, mỗi đoạn một lần / tài khoản,
  // tối đa `daily` đoạn có thưởng mỗi ngày (13/11: 10 × 10 = 100 búp sen). Ghi nhận qua library/start + library/claim (máy chủ đo thời gian).
  doc:     { label: 'Đọc sách Thư Hiên (một đoạn)', base: 10, kind: 'reading', min: 20, daily: 10 },
  // Vuốt ve / cho ăn các bạn nhỏ ở Mái ấm (bờ bắc): ghi nhận nhẹ để tính nhiệm vụ "thăm Mái ấm".
  vuotve:  { label: 'Thăm & vuốt ve bạn nhỏ ở Mái ấm', base: 1, kind: 'instant', cooldown: 8, daily: 20 },
  // Vườn thú: một lượt chăm sóc các bé ở 4 góc (~20 giây). Mỗi lượt có thưởng cũng góp PET_FUND.care vào quỹ thức ăn chung trong ngày.
  chamsoc: { label: 'Chăm sóc khu vườn thú',   base: 10, kind: 'session', min: 18, daily: 4 }
};
export const CONG_QUA = ['sweep', 'water', 'garden'];

export function amountFor(action, school, units = 1) {
  const a = ACTIONS[action]; if (!a) return 0;
  const m = (SCHOOLS[school] && SCHOOLS[school].mult[action]) || 1;
  return Math.max(0, Math.round(a.base * units * m));
}

// Nhiệm vụ hằng ngày: tiến độ đếm từ sổ ghi máy chủ. count = { hoạt động: trọng số } (số lượt `earn` trong ngày);
// kinds = { loại sổ ghi: trọng số } (số dòng, vd. 'offer' = dâng lễ); spend = { loại: 1 } (tổng búp sen đã góp trong ngày, vd. Hòm Công Đức). Mỗi ngày (giờ VN) chọn 5 nhiệm vụ — MỘT nhiệm vụ ở
// mỗi nhóm QUEST_GROUPS, xoay theo ngày (questsForDay) để các khu mới (Thư Hiên, Mái ấm, Vườn thú, hai hòm góp…) lần lượt xuất hiện.
export const QUESTS = [
  // Lễ Phật
  { id: 'lay', title: 'Lạy Phật 3 lần', hint: 'Nút 🙏 Lạy Phật hoặc ba lạy tại chỗ ngồi', count: { lay: 1, lay3: 3 }, target: 3, reward: 10 },
  { id: 'huong', title: 'Thắp 3 nén hương', hint: 'Đến lư hương trước Chính điện, thắp hương', count: { huong: 1 }, target: 3, reward: 10 },
  { id: 'chuong', title: 'Thỉnh chuông 3 lần', hint: 'Gác chuông bên trái sân chùa', count: { chuong: 1 }, target: 3, reward: 10 },
  { id: 'dangle', title: 'Dâng một lễ ở Chính điện', hint: 'Đổi lễ phẩm ở Gian hàng Lễ Phẩm rồi dâng ở hai kệ trong Chính điện', kinds: { offer: 1 }, target: 1, reward: 15 },
  // Tu tập
  { id: 'thoikhoa', title: 'Một thời khóa trong chính điện', hint: 'Ngồi vào bồ đoàn rồi tụng kinh, gõ mõ, ngồi thiền hoặc khấn', count: { mo: 1, kinh: 1, thien: 1, lay3: 1, khan: 1 }, target: 1, reward: 15 },
  { id: 'thien', title: 'Ngồi thiền 5 phút', hint: 'Ngồi bồ đoàn trong Chính điện → 🧘 Ngồi thiền', count: { thien: 1 }, target: 1, reward: 15 },
  { id: 'niem', title: 'Niệm Phật 10 lần', hint: 'Nút 📿 Niệm Phật, mỗi lần một hạt', count: { niem: 1 }, target: 10, reward: 10 },
  { id: 'daibi', title: 'Trì một biến Chú Đại Bi', hint: 'Chính điện → 🪷 Chú Đại Bi, đọc trọn bài', count: { daibi: 1 }, target: 1, reward: 20 },
  { id: 'vankhan', title: 'Đọc một bài văn khấn / nghi văn', hint: 'Chính điện → 📖 Nghi văn hoặc 📜 Văn khấn', count: { vankhan: 1, khan: 1 }, target: 1, reward: 10 },
  // Công quả · thú cưng
  { id: 'congqua', title: 'Làm một việc công quả', hint: 'Quét lá, gánh nước, trồng rau hoặc chăm sóc vườn thú', count: { sweep: 1, water: 1, garden: 1, chamsoc: 1 }, target: 1, reward: 15 },
  { id: 'chamsoc', title: 'Chăm sóc các bé ở Vườn thú', hint: 'Bờ bắc, chân cầu đông bắc → 🐾 Vườn thú → 🧺 Chăm sóc', count: { chamsoc: 1 }, target: 1, reward: 15 },
  { id: 'thucung', title: 'Thăm 3 bạn nhỏ ở Mái ấm', hint: 'Bờ bắc → 🐾 Mái Ấm Thú Cưng, vuốt ve hoặc cho ăn', count: { vuotve: 1 }, target: 3, reward: 10 },
  // Học · đọc
  { id: 'hoc', title: 'Đọc một bài Phật học', hint: 'Mở ☰ → Phật học, đọc hết một bài', count: { hoc: 1 }, target: 1, reward: 10 },
  { id: 'doc', title: 'Đọc 3 đoạn sách ở Thư Hiên', hint: '☰ → 📚 Thư viện, mỗi đoạn đọc đủ 20 giây', count: { doc: 1 }, target: 3, reward: 15 },
  // Công đức · góp sức (tổng búp sen góp trong ngày)
  { id: 'congduc', title: 'Góp 10 búp sen vào Hòm Công Đức', hint: 'Hòm Công Đức trước Chính điện', spend: { congduc: 1 }, target: 10, reward: 10 },
  { id: 'quythucan', title: 'Góp quỹ thức ăn Vườn thú', hint: 'Vườn thú → 🧺 Chăm sóc → Góp 10 🪷 (khi quỹ hôm nay chưa đủ)', spend: { thucan: 1 }, target: 10, reward: 10 }
];
export const QUEST_GROUPS = [['lay', 'huong', 'chuong', 'dangle'], ['thoikhoa', 'thien', 'niem', 'daibi', 'vankhan'], ['congqua', 'chamsoc', 'thucung'], ['hoc', 'doc'], ['congduc', 'quythucan']];
/** 5 nhiệm vụ của ngày `day` ('YYYY-MM-DD', giờ VN): mỗi nhóm một, xoay vòng theo số ngày. Bước (m) nguyên tố cùng nhau với
 *  số nhiệm vụ trong nhóm nên nhóm nào cũng đi đủ vòng; độ lệch (o) để các nhóm không cùng nhịp. */
const QUEST_STEP = [[1, 0], [2, 1], [1, 2], [1, 1], [1, 0]]; // nhóm cuối còn 2 món (đã bỏ Góp sức Võ Đường) → bước 1 để vẫn xoay
export function questsForDay(day) {
  const n = Math.floor(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) / 86400000);
  return QUEST_GROUPS.map((g, i) => { const [m, o] = QUEST_STEP[i]; return QUESTS.find(q => q.id === g[(n * m + o) % g.length]); });
}
// Điểm danh hằng ngày: ngày thứ 1…7 liên tiếp nhận CHECKIN[i]; bỏ một ngày thì đếm lại từ ngày 1; xong ngày 7 thì vòng mới.
export const CHECKIN = [10, 20, 30, 40, 50, 60, 120];

// Vật phẩm. slot: ao | trang | mu | dem | qua. free: có sẵn. gift: dùng để tặng (tiêu hao).
// Trang phục và vật phẩm mở khóa theo cấp (unlock) nằm ở wardrobe.js và được gộp vào đây.
const BASE_ITEMS = {
  ao_lam:    { slot: 'ao', name: 'Áo tràng lam', price: 0, level: 1, free: true, color: '#5b86a3', trim: '#efcf86' },
  ao_xam:    { slot: 'ao', name: 'Áo tràng xám', price: 0, level: 1, free: true, color: '#8d8e87', trim: '#efe6cf' },
  ao_nau:    { slot: 'ao', name: 'Áo nâu sồng', price: 60, level: 2, color: '#7a5534', trim: '#d8b06a' },
  ao_vang:   { slot: 'ao', name: 'Áo tràng vàng nhạt', price: 120, level: 3, color: '#d6b25c', trim: '#fff1cf' },
  ao_trang:  { slot: 'ao', name: 'Áo tràng trắng', price: 200, level: 5, color: '#efeae0', trim: '#c9a45c' },
  trang_go:  { slot: 'trang', name: 'Tràng hạt gỗ', price: 0, level: 1, free: true, color: '#8a5a35' },
  trang_bode:{ slot: 'trang', name: 'Tràng hạt bồ đề', price: 80, level: 2, color: '#c9a777' },
  trang_ngoc:{ slot: 'trang', name: 'Tràng hạt ngọc bích', price: 180, level: 4, color: '#5aa58a' },
  non_la:    { slot: 'mu', name: 'Nón lá', price: 40, level: 1, color: '#e2c98f' },
  mu_ni:     { slot: 'mu', name: 'Mũ len ni', price: 70, level: 2, color: '#7b5a45' },
  khan_van:  { slot: 'mu', name: 'Khăn vấn', price: 90, level: 3, color: '#6b2f35' },
  bd_xam:    { slot: 'dem', name: 'Bồ đoàn xám', price: 0, level: 1, free: true, color: '#8e8a80' },
  bd_vang:   { slot: 'dem', name: 'Bồ đoàn vàng', price: 25, level: 1, color: '#d29a3c' },
  bd_do:     { slot: 'dem', name: 'Bồ đoàn đỏ', price: 60, level: 2, color: '#a3262a' },
  bd_sen:    { slot: 'dem', name: 'Bồ đoàn hoa sen', price: 150, level: 4, color: '#e9a7b8' },
  qua_huong: { slot: 'qua', name: 'Nén hương', price: 10, level: 1, gift: true, emoji: '🪔' },
  qua_khan:  { slot: 'qua', name: 'Khăn', price: 20, level: 1, gift: true, emoji: '🧣' },
  qua_trang: { slot: 'qua', name: 'Tràng hạt', price: 30, level: 2, gift: true, emoji: '📿' },
  // Lễ phẩm chay dâng ở hai kệ trong Chính điện (offer = loại hiển thị trên kệ). Đổi ở Gian hàng Lễ Phẩm, cộng dồn được,
  // mỗi lần dâng dùng 1 món. Không dùng để tặng.
  le_sen:    { slot: 'qua', name: 'Bình hoa sen', price: 100, level: 1, offer: 'sen', emoji: '🪷' },
  le_qua:    { slot: 'qua', name: 'Mâm quả chay', price: 200, level: 1, offer: 'qua', emoji: '🍊' },
  le_tra:    { slot: 'qua', name: 'Khay trà', price: 120, level: 1, offer: 'tra', emoji: '🍵' },
  le_den:    { slot: 'qua', name: 'Đèn nhỏ', price: 60, level: 1, offer: 'den', emoji: '🪔' },
  // Thức ăn cho thú của mình (cộng dồn, mỗi lần cho ăn dùng 1 phần). Chỉ để xem bé ăn — không cho ăn thì bé vẫn khỏe, vui, theo chân như thường.
  thu_an:    { slot: 'qua', name: 'Phần thức ăn thú cưng', price: 10, level: 1, food: true, emoji: '🥣' }
};

// ---------------------------------------------------------------------
// VƯỜN THÚ (khu chăm sóc sau Chính điện). Nhận nuôi = đổi búp sen lấy vật phẩm ô `thu`; trang phục thú = ô `thuphuc`.
// Mọi khác biệt chỉ là NGOẠI HÌNH (màu lông / hoa văn / phụ kiện): không chỉ số, tốc độ, XP hay quyền riêng.
// Mỗi tài khoản nuôi được nhiều bé, chọn tối đa một bé theo chân (equip.thu). Thú không đói, không ốm, không biến mất
// khi chủ không cho ăn hay nghỉ game; không tự trừ búp sen. look: màu dựng hình (public/js/pets.js đọc).
// ---------------------------------------------------------------------
export const PET_SPECIES = {
  meo:   { name: 'Mèo', icon: '🐱', voice: 'Meo~', hint: 'Đi gần chủ, dừng lại thì ngồi xuống, thỉnh thoảng dụi đầu' },
  cho:   { name: 'Chó', icon: '🐶', voice: 'Gâu gâu!', hint: 'Đi cạnh chủ, vẫy đuôi suốt' },
  bocau: { name: 'Bồ câu', icon: '🕊️', voice: 'Gù gù…', hint: 'Lạch bạch bước nhỏ, xa chủ thì bay một quãng ngắn' },
  rua:   { name: 'Rùa cảnh', icon: '🐢', voice: '…', hint: 'Đi chậm rãi; tụt xa thì được đưa về gần chủ' }
};
const PET_ITEMS = {
  meo_vang:   { slot: 'thu', species: 'meo', name: 'Mèo vàng', price: 500, level: 1, look: { a: '#e8b36a', b: '#fbf3e4', c: '#e8b36a', eye: '#3f6a3a' } },
  meo_muop:   { slot: 'thu', species: 'meo', name: 'Mèo mướp xám', price: 500, level: 1, look: { a: '#9a9690', b: '#f1ede6', c: '#5f5a55', eye: '#c79a2b', stripe: true } },
  meo_tamthe: { slot: 'thu', species: 'meo', name: 'Mèo tam thể', price: 800, level: 1, look: { a: '#fbf4e8', b: '#fbf4e8', c: '#e2a14f', d: '#4a3d36', eye: '#b8862f', calico: true } },
  cho_vang:   { slot: 'thu', species: 'cho', name: 'Chó vàng lang trắng', price: 500, level: 1, look: { a: '#d9a35a', b: '#fbf3e6', ear: '#c88d45', eye: '#3a2a20' } },
  cho_muc:    { slot: 'thu', species: 'cho', name: 'Chó mực', price: 500, level: 1, look: { a: '#3b3431', b: '#f0e6d8', ear: '#2c2624', eye: '#2a1e18' } },
  cho_dom:    { slot: 'thu', species: 'cho', name: 'Chó đốm', price: 800, level: 1, look: { a: '#f7f3ec', b: '#ffffff', ear: '#3a3330', eye: '#2a1e18', spots: '#3a3330' } },
  bc_trang:   { slot: 'thu', species: 'bocau', name: 'Bồ câu trắng', price: 500, level: 1, look: { a: '#fbfbf8', b: '#dcdfe2', beak: '#f2a7a0', eye: '#2a2020' } },
  bc_xam:     { slot: 'thu', species: 'bocau', name: 'Bồ câu xám', price: 500, level: 1, look: { a: '#a9b0b8', b: '#6f7a86', beak: '#e8a7a0', eye: '#d0602e', neck: '#5f8a7d' } },
  bc_cuom:    { slot: 'thu', species: 'bocau', name: 'Bồ câu cườm ngọc', price: 1000, level: 1, look: { a: '#c9b9a6', b: '#8c7764', beak: '#c98f88', eye: '#c0502a', neck: '#3a3a3a', dots: '#f6f0e6' } },
  rua_xanh:   { slot: 'thu', species: 'rua', name: 'Rùa cảnh xanh', price: 500, level: 1, look: { a: '#8fae74', b: '#7b6a3e', c: '#a89558', eye: '#2a2a20' } },
  rua_vang:   { slot: 'thu', species: 'rua', name: 'Rùa mai hoa vàng', price: 1000, level: 1, look: { a: '#a7b47c', b: '#b8892f', c: '#e8c467', eye: '#2a2a20' } }
};
const PET_WEAR = {
  tp_vongluc:  { slot: 'thuphuc', for: ['meo', 'cho'], name: 'Vòng cổ lục lạc', price: 100, level: 1, look: { a: '#3e9b95', b: '#e2b552' } },
  tp_khansen:  { slot: 'thuphuc', for: ['meo', 'cho'], name: 'Khăn cổ hoa sen', price: 150, level: 1, look: { a: '#d9725f', b: '#f2b8c6' } },
  tp_aolen:    { slot: 'thuphuc', for: ['meo', 'cho'], name: 'Áo len nhỏ', price: 250, level: 1, look: { a: '#7c4a6a', b: '#efd9a8' } },
  tp_vongchan: { slot: 'thuphuc', for: ['bocau'], name: 'Vòng chân sen vàng', price: 100, level: 1, look: { a: '#e2b552', b: '#f2a7b8' } },
  tp_nocobc:   { slot: 'thuphuc', for: ['bocau'], name: 'Nơ cổ lụa', price: 150, level: 1, look: { a: '#4f8fb0', b: '#e2b552' } },
  tp_hoamai:   { slot: 'thuphuc', for: ['rua'], name: 'Hoa sen trên mai', price: 150, level: 1, look: { a: '#f2a7b8', b: '#e9c46a' } },
  tp_yenrua:   { slot: 'thuphuc', for: ['rua'], name: 'Khăn yên & quai xanh', price: 250, level: 1, look: { a: '#4fa39b', b: '#e2b552' } }
};
// Quỹ thức ăn chung của cả khu (không tính theo từng bé): mục tiêu `goal` búp sen mỗi ngày (giờ VN). Mỗi lượt Chăm sóc có thưởng
// góp `care` (chùa bù, không trừ của ai); ai muốn góp thêm thì góp tự nguyện `presets`. Đủ thì các bé trong vườn được bữa no — chỉ là hoạt cảnh.
export const PET_FUND = { goal: 100, care: 10, presets: [10, 20, 50] };
// Dâng lễ ở Chính điện: đúng `slots` vị trí dùng chung (5 kệ trái + 5 kệ phải), mỗi lễ giữ chỗ và trưng bày `minutes` phút
// (hạn tính phía máy chủ khi có kết nối cộng đồng). Mỗi người giữ tối đa `perUser` vị trí cùng lúc.
export const OFFERING = { slots: 10, minutes: 10, perUser: 1 };
// Thuyền thiền: vòng hồ sen miễn phí, đi một mình (ACTIONS.thuyen, 40 giây) · vòng quanh chùa trên thuyền 4 chỗ
// (ACTIONS.thuyenvong, `loopSeconds` giây). Khách CHỌN loại chuyến (`modes`): mỗi loại là một chuyến riêng, giữ trước đúng giá `fare`
// của loại đó (không thu bù, không hoàn chênh):
//  · nhom4 — chờ đủ 4 khách, chạy sau `fullDepartSeconds` giây · 20 búp sen/người
//  · nhom2 — đủ 2 khách thì đếm ngược `fillSeconds` giây chờ người thứ 3 (đủ 3 thì chạy sau `fullDepartSeconds`) · 50/người
//  · mot   — đi một mình, chạy sau `fullDepartSeconds` giây · 150
// Chuyến nhóm chờ quá `groupWaitSeconds` mà chưa đủ khách thì tự hủy, hoàn đủ. Rời chuyến trước giờ chạy được hoàn đủ; về bến sớm không hoàn.
// Đang chờ ≥ `callAfterSeconds` giây: khách trên chuyến được đăng một lời mời lên kênh Cộng đồng (mỗi chuyến tối đa 1 lần / `callEverySeconds`).
// `hold`, `fare`, `waitSeconds`: cách tính cũ (chuyến mở trước khi có `modes`) — chỉ dùng để chốt/hoàn những chuyến cũ đó.
// Tâm An: +10 vòng hồ, +20 vòng chùa (chỉ khi về đủ tuyến).
// Vé tham quan xe điện (quầy cạnh hai bãi xe): mỗi vé 1 người · 1 lượt · đúng 1 điểm đến. Trước `openAt` (00:00 01/06/2027 giờ Việt Nam)
// là vé đặt chỗ trước giá `pre`; từ `openAt` là vé chính thức giá `price`. Vé đặt trước giữ nguyên giá, không thu bù. Chưa có hủy/hoàn.
// Quầy (và nhân viên quầy vé, quầy Lễ Phẩm) làm việc trong `hours` = [07:45, 16:30) giờ Việt Nam (giờ thập phân: 7.75 = 07:45,
// 16.5 = 16:30); máy chủ cũng kiểm tra giờ khi bán. Đổi giờ thì sửa cả `hours` lẫn `hoursText` / `opensText` (chữ hiển thị).
// Mỗi điểm đến có thể có mốc riêng: `openAt` / `openText` (bắt đầu bán vé chính thức) ghi đè mốc chung; `runText` = ngày tuyến bắt đầu chạy.
// Sân bay Long Thành (mốc chung): đặt chỗ trước đến hết 31/05/2027, bán vé chính thức từ 00:00 01/06/2027, tuyến chạy từ tháng 9/2027.
// Bích Liên Bảo Tháp: đặt chỗ trước đến hết 30/12, bán vé chính thức từ 00:00 31/12/2026, tuyến chạy từ 25/01/2027.
// Vé đã mua (đặt trước hay chính thức) luôn giữ hiệu lực và giữ giá đã trả khi đổi mốc.
export const TICKETS = {
  openAt: Date.UTC(2027, 4, 31, 17), openText: '01/06/2027', pre: 300, price: 500, hours: [7.75, 16.5], hoursText: '07:45 đến 16:30', hoursShort: '07:45–16:30', opensText: '07:45',
  dest: {
    sanbay: { name: 'Sân bay Long Thành', board: 'VÉ SÂN BAY LONG THÀNH', runText: 'tháng 9/2027' },
    baothap: { name: 'Bích Liên Bảo Tháp', board: 'VÉ BÍCH LIÊN BẢO THÁP', openAt: Date.UTC(2026, 11, 30, 17), openText: '31/12/2026', runText: '25/01/2027' }
  }
};
export const vnHour = t => new Date(t + 7 * 3600000).getUTCHours() + new Date(t + 7 * 3600000).getUTCMinutes() / 60;
export const counterOpen = t => { const h = vnHour(t); return h >= TICKETS.hours[0] && h < TICKETS.hours[1]; };
/** Mốc bán vé chính thức của một điểm đến (không có / lạ → mốc chung). */
export const ticketOpen = dest => { const d = TICKETS.dest[dest]; return { at: d?.openAt ?? TICKETS.openAt, text: d?.openText ?? TICKETS.openText }; };
export const ticketPhase = (t, dest) => t < ticketOpen(dest).at ? { pre: true, kind: 'dattruoc', price: TICKETS.pre } : { pre: false, kind: 'chinhthuc', price: TICKETS.price };
export const BOAT = {
  seats: 4, hold: 150, fare: { 1: 150, 2: 50, 3: 50, 4: 20 }, waitSeconds: 60, fullDepartSeconds: 6, loopSeconds: 180, tamAn: { thuyen: 10, thuyenvong: 20 },
  modes: {
    nhom4: { label: '4 khách', fare: 20, need: 4, max: 4 },
    nhom2: { label: '2–3 khách', fare: 50, need: 2, max: 3, fillSeconds: 20 },
    mot: { label: 'Đi một mình', fare: 150, need: 1, max: 1 }
  },
  groupWaitSeconds: 900, callAfterSeconds: 30, callEverySeconds: 180
};
export const ITEMS = { ...BASE_ITEMS, ...WARDROBE, ...PET_ITEMS, ...PET_WEAR };
// SLOTS: các mục trong Túi đồ. Thú và trang phục thú quản lý ở Vườn thú (☰ → 🐾 Thú cưng), không nằm trong Túi đồ.
export const SLOTS = { phuc: 'Trang phục', ao: 'Màu áo tràng', cam: 'Cầm tay', mu: 'Mũ / khăn', trang: 'Tràng hạt', hao: 'Hào quang', khoac: 'Pháp y', dem: 'Bồ đoàn', qua: 'Quà tặng' };
// gt: giới tính nhân vật (nam | nu). Tài khoản cũ không có gt → nhân vật nam, trang phục cơ bản (đúng như trước).
// thu: bé đang theo chân (null = để ở nhà) · thuphuc: trang phục của bé đó · thuTen: { mã bé: tên đặt }.
export const DEFAULT_EQUIP = { ao: 'ao_lam', trang: 'trang_go', mu: null, dem: 'bd_xam', gt: 'nam', phuc: 'nam_coban', cam: null, hao: null, khoac: null, thu: null, thuphuc: null };
export const EQUIP_SLOTS = ['ao', 'trang', 'mu', 'dem', 'phuc', 'cam', 'hao', 'khoac', 'thu', 'thuphuc'];
export const OPTIONAL_SLOTS = [...WARDROBE_OPTIONAL, 'thu', 'thuphuc'];
/** Trang phục thú `wear` có hợp với bé `pet` không. */
export const petWearFits = (wear, pet) => !!(ITEMS[wear]?.slot === 'thuphuc' && ITEMS[pet]?.slot === 'thu' && ITEMS[wear].for.includes(ITEMS[pet].species));
export const PET_NAME_MAX = 16;

/** Vật phẩm `id` có dùng được với nhân vật `gt` ở cấp `level` không (không xét đã mua với đồ đổi búp sen). */
export function itemAllowed(id, gt, level) {
  const it = ITEMS[id]; if (!it) return false;
  if (it.gender && it.gender !== gt) return false;
  if (it.unlock && level < it.unlock) return false;
  return true;
}
/** Chuẩn hóa bộ trang bị: bỏ món sai ô / sai giới tính / chưa đủ cấp (khi biết cấp). */
export function normalizeEquip(raw, level = Infinity) {
  const eq = { ...DEFAULT_EQUIP, ...(raw && typeof raw === 'object' ? raw : {}) };
  if (eq.gt !== 'nu') eq.gt = 'nam';
  for (const s of EQUIP_SLOTS) {
    const id = eq[s];
    if (id === null && OPTIONAL_SLOTS.includes(s)) continue;
    const it = ITEMS[id];
    if (!it || it.slot !== s || (it.gender && it.gender !== eq.gt) || (it.unlock && level < it.unlock)) eq[s] = OPTIONAL_SLOTS.includes(s) ? null : DEFAULT_EQUIP[s];
  }
  if (ITEMS[eq.phuc]?.gender !== eq.gt) eq.phuc = eq.gt + '_coban';
  if (eq.thuphuc && !petWearFits(eq.thuphuc, eq.thu)) eq.thuphuc = null; // đổi sang bé khác loài: cất trang phục không vừa
  const names = {}; if (eq.thuTen && typeof eq.thuTen === 'object') for (const [k, v] of Object.entries(eq.thuTen)) if (ITEMS[k]?.slot === 'thu' && typeof v === 'string' && v.trim()) names[k] = v.trim().slice(0, PET_NAME_MAX);
  if (Object.keys(names).length) eq.thuTen = names; else delete eq.thuTen;
  return eq;
}

export const GREETINGS = ['Chúc đạo hữu thân tâm an lạc', 'Tùy hỷ công đức của đạo hữu', 'Chúc đạo hữu một ngày bình an', 'Cùng tinh tấn nhé đạo hữu'];
export const REPORT_REASONS = { ten: 'Tên chưa phù hợp', noidung: 'Lời lẽ chưa phù hợp', quayroi: 'Làm phiền / spam', khac: 'Lý do khác' };
export const FEEDBACK_TYPES = { loi: 'Báo lỗi', dexuat: 'Đề xuất tính năng', noidung: 'Nội dung Phật học', khac: 'Khác', ungho: 'Đăng ký ủng hộ tác giả (nâng cấp máy chủ)' };

// Lọc lời lẽ: dùng cho tên, lời cầu, trò chuyện. Không thay thế kiểm duyệt của con người.
export const BLOCKED_WORDS = ['địt', 'đụ', 'đéo', 'đm', 'dm', 'vcl', 'vkl', 'lồn', 'buồi', 'cặc', 'chó má', 'đĩ', 'mẹ kiếp', 'đồ ngu', 'óc chó', 'khốn nạn', 'mất dạy', 'đồ mất dạy', 'cút đi', 'đồ chó', 'đồ khốn', 'đồ điên', 'đồ hèn', 'đồ rác', 'đồ súc vật', 'thằng ngu', 'con ngu', 'đồ vô dụng', 'đồ đáng ghét', 'đồ tồi', 'chết đi', 'đồ phản bội', 'đồ mất trí', 'đồ bẩn thỉu', 'đồ hạ đẳng', 'đồ cặn bã', 'đồ khốn kiếp', 'đồ mất nết', 'đồ dơ', 'đồ xấu xa', 'đồ vô liêm sỉ', 'đồ đê tiện', 'đồ thối tha', 'đồ vô đạo đức', 'đồ phá hoại', 'đồ bất hiếu', 'đồ mất nhân tính', 'đồ giả tạo', 'đồ lừa đảo', 'đồ hãm hại', 'đồ độc ác', 'đồ thất đức', 'đồ bỉ ổi', 'đồ vô ơn', 'đồ tệ hại', 'đồ đáng khinh', 'đồ bẩn'];
const wordHit = (text, w) => w.includes(' ') ? text.includes(w) : new RegExp(`(^|[^\\p{L}])${w}($|[^\\p{L}])`, 'u').test(text);
const LINK_RE = /(https?:\/\/|www\.|\b[\w-]+\.(com|net|org|vn|io|xyz|info|me|ly|gg)\b)/i;
const CTRL_RE = new RegExp('[' + [[0, 31], [127, 127], [0x200b, 0x200f], [0x2028, 0x202e]].map(([a, b]) => String.fromCharCode(a) + '-' + String.fromCharCode(b)).join('') + ']', 'g');

/** Kiểm tra văn bản người dùng nhập. Trả về {ok, text} hoặc {ok:false, code, message}. */
export function checkText(raw, { min = 1, max = 200, links = false } = {}) {
  const text = String(raw ?? '').normalize('NFC').replace(CTRL_RE, ' ').replace(/\s+/g, ' ').trim();
  if (text.length < min) return { ok: false, code: 'empty', message: min > 1 ? `Cần ít nhất ${min} ký tự` : 'Hãy viết vài chữ nhé' };
  if (text.length > max) return { ok: false, code: 'long', message: `Tối đa ${max} ký tự` };
  const n = text.toLocaleLowerCase('vi');
  if (BLOCKED_WORDS.some(w => wordHit(n, w))) return { ok: false, code: 'words', message: 'Mình cùng chọn lời lẽ hiền hòa, phù hợp với không gian chùa nhé' };
  if (!links && LINK_RE.test(text)) return { ok: false, code: 'link', message: 'Chưa hỗ trợ gửi đường dẫn' };
  return { ok: true, text };
}

// ---------------------------------------------------------------------
// HAI HÒM BÚP SEN (dùng chung trình duyệt + máy chủ). Góp búp sen chỉ trừ số dư, không đổi XP / cấp,
// không phải tiền thật. Ngưỡng các chặng công trình (need = tổng búp sen cộng đồng đã góp vào quỹ xây dựng)
// chỉnh ở đây; mô hình Võ Đường trong cảnh đổi theo chặng đã đạt.
// ---------------------------------------------------------------------
export const FUNDS = {
  congduc: { id: 'congduc', name: 'Hòm Công Đức', board: 'Bảng Vàng Công Đức', min: 1, max: 1000, presets: [5, 10, 20, 50, 100] },
  xaydung: { id: 'xaydung', name: 'Hòm Từ Thiện · Góp Sức Xây Dựng', board: 'Bảng Vàng Góp Sức', min: 1, max: 1000, presets: [5, 10, 20, 50, 100] }
};
export const BUILD_PROJECT = {
  id: 'vo-duong', name: 'Võ Đường Bình An', next: 'Nâng cấp Bình An Tự (dự án kế tiếp)',
  stages: [
    { need: 0, name: 'San nền và móng đá' },
    { need: 1500, name: 'Dựng khung gỗ, cột và hiên' },
    { need: 4000, name: 'Lợp mái ngói, hoàn thiện cửa / lưới' },
    { need: 8000, name: 'Hoàn thiện sàn tập, đồ gỗ và cảnh quan' }
  ]
};
// ---------------------------------------------------------------------
// ĐĂNG KÝ LỚP Ở KHUÔN VIÊN MỚI (gắn vào bảng thông báo có "signup": mã đợt). Mỗi người đăng ký được từng lớp
// (cả hai cũng được). Tổng hợp đến hết ngày `until` theo giờ Việt Nam; lớp nào đông hơn Trụ trì tổ chức trước.
// closeAt = 0 giờ ngày hôm sau theo giờ Việt Nam (UTC+7) tính bằng mili giây UTC.
// ---------------------------------------------------------------------
export const SIGNUPS = {
  khoa2026: {
    id: 'khoa2026', title: 'Đăng ký lớp ở khuôn viên mới', until: '2026-12-31', untilText: '31/12/2026', closeAt: Date.UTC(2026, 11, 31, 17),
    options: [
      { id: 'vo', icon: '🥋', label: 'Học võ Thiếu Lâm, luyện khí công' },
      { id: 'tu', icon: '🙏', label: 'Khóa tu xuất gia gieo duyên' }
    ]
  }
};
/** Chặng hiện tại (0..stages.length-1) theo tổng quỹ xây dựng; done = đã hoàn thiện chặng cuối. */
export function buildStage(total) {
  const st = BUILD_PROJECT.stages; let i = 0;
  for (let k = 0; k < st.length; k++) if (total >= st[k].need) i = k;
  const next = st[i + 1] || null;
  return { index: i, stage: st[i], next, done: !next, progress: next ? (total - st[i].need) / (next.need - st[i].need) : 1 };
}
