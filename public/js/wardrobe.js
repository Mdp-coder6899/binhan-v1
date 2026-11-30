// =====================================================================
// NHÂN VẬT, TRANG PHỤC & VẬT PHẨM MỞ KHÓA THEO CẤP (dùng chung trình duyệt + máy chủ)
//
// Mỗi mục: slot, name, desc, unlock (cấp mở khóa), gender ('nam' | 'nu' | không có = dùng chung),
// design (tham số dựng hình, do public/js/avatar.js đọc). Vật phẩm có `unlock` KHÔNG mua được:
// chỉ sở hữu khi máy chủ xác nhận cấp ≥ unlock. Thêm món mới: thêm một mục vào bảng dưới đây.
//
// slot: phuc (trang phục) · cam (vật cầm tay) · hao (hào quang / hiệu ứng) · khoac (pháp y khoác ngoài)
//       mu (mũ / khăn / trâm) · trang (tràng hạt) · dem (bồ đoàn / tọa cụ)
// =====================================================================
export const CHARACTERS = {
  nam: { name: 'Nhân vật Nam', basic: 'nam_coban' },
  nu: { name: 'Nhân vật Nữ', basic: 'nu_coban' }
};

export const WARDROBE = {
  // ---------------- Trang phục Nam ----------------
  nam_coban: { slot: 'phuc', gender: 'nam', unlock: 1, name: 'Trang phục cơ bản', desc: 'Áo tràng đi chùa, thắt đai; đổi màu bằng các món trong mục Áo.',
    design: { style: 'coban', hair: 'male' } },
  nam_tusi: { slot: 'phuc', gender: 'nam', unlock: 10, name: 'Nhân viên phụng sự', desc: 'Áo xanh ngọc nhạt, quần tối màu và bảng tên nhỏ; chỉn chu, gần gũi.',
    design: { style: 'staff', gender: 'nam', hair: 'short', c: { shirt: '#dcebe7', accent: '#397c72', pants: '#38434a', badge: '#d8bd7b', shoe: '#282522', trim: '#f5f0e5' } } },
  nam_congso: { slot: 'phuc', gender: 'nam', unlock: 20, name: 'Công sở thanh lịch', desc: 'Sơ mi ngà, cà vạt xanh trầm và quần âu may gọn; phù hợp khi ghé thăm chùa.',
    design: { style: 'congso', gender: 'nam', hair: 'short', c: { shirt: '#f5f1e8', tie: '#426b70', pants: '#35404c', belt: '#272520', buckle: '#c9ae72', shoe: '#211d1a', badge: '#547879' } } },
  nam_aodai: { slot: 'phuc', gender: 'nam', unlock: 30, name: 'Áo dài nam truyền thống', desc: 'Áo dài xanh lam trầm, quần sáng màu và khăn đóng gọn; chữ Thọ, mây vàng tiết chế.',
    design: { style: 'aodaiNam', gender: 'nam', hair: 'short', head: 'khanDong', c: { main: '#31546d', gold: '#c8aa68', pants: '#f2efe6', khan: '#293d50', shoe: '#25221d' } } },
  nam_lephuc: { slot: 'phuc', gender: 'nam', unlock: 50, name: 'Cán bộ sân bay', desc: 'Đồng phục xanh than, sơ mi sáng, cà vạt trầm và bảng tên; không gắn phù hiệu hãng cụ thể.',
    design: { style: 'airport', gender: 'nam', hair: 'short', c: { jacket: '#263c53', shirt: '#f4f0e7', accent: '#47716b', trim: '#c7ad72', pants: '#293847', badge: '#e9e1d2', shoe: '#211d1a' } } },
  nam_thienhanh: { slot: 'phuc', gender: 'nam', unlock: 70, name: 'Quản lý áo vest', desc: 'Vest xanh đêm may gọn, sơ mi ngà, cà vạt xanh rêu và ghim sen nhỏ.',
    design: { style: 'boss', gender: 'nam', hair: 'short', c: { coat: '#253449', shirt: '#f5f1e8', tie: '#49645a', lapel: '#b9a16f', pants: '#26313f', badge: '#c7ab70', shoe: '#1c1917' } } },
  nam_caocap: { slot: 'phuc', gender: 'nam', unlock: 99, name: 'Áo dài lễ hội Viên Mãn', desc: 'Áo dài lụa ngà thêu sen vàng nhạt, khăn đóng xanh trầm và quần sáng màu.',
    design: { style: 'aodaiNam', gender: 'nam', hair: 'short', head: 'khanDong', c: { main: '#eee7d7', gold: '#c5a55e', pants: '#f6f2e9', khan: '#4a5d57', shoe: '#332b23' } } },

  // ---------------- Trang phục Nữ ----------------
  nu_coban: { slot: 'phuc', gender: 'nu', unlock: 1, name: 'Trang phục cơ bản', desc: 'Áo tràng đi chùa, cài hoa trên tóc; đổi màu bằng các món trong mục Áo.',
    design: { style: 'coban', hair: 'female', pin: 'flower', c: { pin: '#f39bb6' } } },
  nu_hongsen: { slot: 'phuc', gender: 'nu', unlock: 10, name: 'Nhân viên phụng sự', desc: 'Áo cổ trụ xanh ngọc nhạt, quần suông tối màu và bảng tên nhỏ; kín đáo, thanh lịch.',
    design: { style: 'staff', gender: 'nu', hair: 'female', pin: 'flower', c: { shirt: '#dcebe7', accent: '#397c72', pants: '#38434a', badge: '#d8bd7b', shoe: '#282522', trim: '#f5f0e5' } } },
  nu_vangxuan: { slot: 'phuc', gender: 'nu', unlock: 20, name: 'Công sở thanh lịch', desc: 'Áo blouse ngà, khăn cổ xanh rêu nhạt và quần âu sáng tối hài hòa.',
    design: { style: 'congso', gender: 'nu', hair: 'female', pin: 'flower', c: { shirt: '#f5f1e8', tie: '#668276', pants: '#45505a', belt: '#33312c', buckle: '#c9ae72', shoe: '#29241f', badge: '#547879' } } },
  nu_xanh: { slot: 'phuc', gender: 'nu', unlock: 30, name: 'Cán bộ sân bay', desc: 'Đồng phục xanh than, cổ áo sáng, khăn cổ xanh ngọc và bảng tên nhỏ.',
    design: { style: 'airport', gender: 'nu', hair: 'female', pin: 'flower', c: { jacket: '#263c53', shirt: '#f4f0e7', accent: '#47716b', trim: '#c7ad72', pants: '#35414c', badge: '#e9e1d2', shoe: '#282522' } } },
  nu_do: { slot: 'phuc', gender: 'nu', unlock: 50, name: 'Quản lý áo vest', desc: 'Vest xanh đêm dáng gọn, blouse ngà, khăn cổ xanh rêu và ghim sen nhỏ.',
    design: { style: 'boss', gender: 'nu', hair: 'female', pin: 'lotus', c: { coat: '#253449', shirt: '#f5f1e8', tie: '#668276', lapel: '#b9a16f', pants: '#34404b', badge: '#c7ab70', shoe: '#29241f' } } },
  nu_tim: { slot: 'phuc', gender: 'nu', unlock: 70, name: 'Áo dài truyền thống', desc: 'Áo dài tím Huế trang nhã, họa tiết mây và hoa sim nhỏ, nón lá quai lụa.',
    design: { style: 'aodai', gender: 'nu', hair: 'female', head: 'nonLaF', motif: 'cloud', hem: .13, flare: .4, c: { main: '#78618e', trim: '#eee8f1', pants: '#f6f2ea', cloud: '#f3ecfa', flower: '#d9b8ef', hat: '#e6d9b9', strap: '#8d779f', shoe: '#5d5365' } } },
  nu_caocap: { slot: 'phuc', gender: 'nu', unlock: 99, name: 'Áo dài lễ hội Viên Mãn', desc: 'Áo dài lụa ngà thêu sen vàng nhạt, mấn vải gọn và đường viền tinh tế.',
    design: { style: 'aodai', gender: 'nu', hair: 'female', head: 'khanVanF', motif: 'lotus', hem: .08, flare: .44, c: { main: '#eee7d7', trim: '#c5a55e', pants: '#f6f2e9', petal: '#f5e2c3', petal2: '#d99c9c', leaf: '#7a9471', gold: '#c5a55e', khan: '#eee7d7', shoe: '#b39a73' } } },

  // ---------------- Vật phẩm mở khóa theo cấp ----------------
  cam_chuong:   { slot: 'cam', unlock: 5,  name: 'Chuông tay', desc: 'Chuông đồng nhỏ cầm tay.', color: '#d9a441', design: { kind: 'chuong' } },
  trang_tram:   { slot: 'trang', unlock: 15, name: 'Tràng hạt trầm hương', desc: 'Chuỗi hạt trầm nâu sẫm.', color: '#5a3a22' },
  cam_den:      { slot: 'cam', unlock: 25, name: 'Đèn lồng', desc: 'Đèn lồng đỏ sáng ấm khi trời tối.', color: '#d8402e', design: { kind: 'den' } },
  cam_o:        { slot: 'cam', unlock: 35, name: 'Ô (dù) giấy', desc: 'Ô giấy dầu đỏ viền vàng. Tự cất khi vào chính điện.', color: '#c8483a', design: { kind: 'o' } },
  cam_sen:      { slot: 'cam', unlock: 40, name: 'Hoa sen cầm tay', desc: 'Một đóa sen hồng dâng Phật.', color: '#f29bbb', design: { kind: 'sen' } },
  mu_khandong:  { slot: 'mu', gender: 'nam', unlock: 45, name: 'Khăn đóng', desc: 'Khăn đóng the đen truyền thống.', color: '#1d1f2a' },
  mu_tramsen:   { slot: 'mu', gender: 'nu', unlock: 45, name: 'Trâm hoa sen', desc: 'Trâm cài tóc hình đóa sen.', color: '#f29bbb' },
  cam_tinhbinh: { slot: 'cam', unlock: 50, name: 'Pháp khí – Tịnh bình', desc: 'Bình cam lộ men ngọc, cành dương liễu.', color: '#cfe3d6', design: { kind: 'tinhbinh' } },
  bd_senvang:   { slot: 'dem', unlock: 55, name: 'Bồ đoàn sen vàng', desc: 'Bồ đoàn gấm vàng viền cánh sen.', color: '#e0b84f', petal: '#f6d27a' },
  trang_108:    { slot: 'trang', unlock: 60, name: 'Tràng hạt bồ đề 108', desc: 'Chuỗi bồ đề ngà, hạt lớn.', color: '#e3cf9f', big: true },
  cam_quat:     { slot: 'cam', unlock: 65, name: 'Quạt giấy họa sen', desc: 'Quạt giấy trắng vẽ sen hồng.', color: '#f6efe0', design: { kind: 'quat' } },
  hao_canhsen:  { slot: 'hao', unlock: 70, name: 'Cánh sen', desc: 'Những cánh sen hồng nhẹ bay quanh bước chân.', color: '#f7a8c8', design: { kind: 'canhsen' } },
  mu_nonlabt:   { slot: 'mu', unlock: 75, name: 'Nón lá bài thơ', desc: 'Nón lá quai lụa. Tự cất khi vào chính điện.', color: '#ead7a6' },
  cam_densen:   { slot: 'cam', unlock: 80, name: 'Đèn hoa sen', desc: 'Đèn hình đóa sen tỏa sáng dịu.', color: '#f7b6cf', design: { kind: 'densen' } },
  bd_toacu:     { slot: 'dem', unlock: 85, name: 'Tọa cụ thiền', desc: 'Tọa cụ gấm vàng nghệ cho thời ngồi thiền.', color: '#c98a2e', petal: '#e8c160' },
  hao_tuongvan: { slot: 'hao', unlock: 90, name: 'Vầng tường vân', desc: 'Mây lành vờn quanh chân.', color: '#fff3d6', design: { kind: 'tuongvan' } },
  khoac_phapy:  { slot: 'khoac', unlock: 95, name: 'Pháp y cao cấp', desc: 'Pháp y vàng nghệ khoác vai, khóa vòng vàng.', color: '#c06a1f', design: { kind: 'phapy' } },
  hao_hq99:     { slot: 'hao', unlock: 99, name: 'Hào quang Viên Mãn', desc: 'Phần thưởng biểu tượng cấp 99: vầng hào quang vàng sau đầu và đài sen dưới chân.', color: '#f3d98e', design: { kind: 'hq99' } }
};

// Ô trang bị có thể để trống.
export const OPTIONAL_SLOTS = ['mu', 'trang', 'cam', 'hao', 'khoac'];
// Mũ / nón tự cất khi vào chính điện (giữ trang nghiêm).
export const CASUAL_HATS = ['non_la', 'mu_ni', 'mu_nonlabt'];
// Mũ / nón che búi tóc.
export const BUN_COVER = ['non_la', 'mu_ni', 'mu_nonlabt', 'mu_khandong'];

/** Danh sách mốc mở khóa sắp theo cấp: [{ level, items:[id] }]. */
export function unlockSchedule() {
  const m = new Map();
  for (const [id, it] of Object.entries(WARDROBE)) if (it.unlock > 1) { if (!m.has(it.unlock)) m.set(it.unlock, []); m.get(it.unlock).push(id); }
  return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([level, items]) => ({ level, items }));
}
