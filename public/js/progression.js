// =====================================================================
// HỆ THỐNG CẤP ĐỘ 1–99 (dùng chung trình duyệt + máy chủ)
// XP = tổng búp sen đã TÍCH LŨY từ hoạt động và nhiệm vụ (không trừ khi đổi vật phẩm).
// Máy chủ là nguồn sự thật: cấp luôn tính lại từ sổ ghi, trình duyệt không gửi XP hay cấp lên.
//
// Muốn chỉnh độ khó: sửa XP_CURVE (công thức) hoặc thêm LEVEL_OVERRIDES (XP riêng cho cấp cụ thể).
// Muốn thêm danh hiệu: sửa TITLES. Phần thưởng theo cấp lấy tự động từ trường `unlock` trong wardrobe.js.
// =====================================================================
export const MAX_LEVEL = 99;

// XP cần để đi từ cấp L lên L+1 = base + linear·L + quad·L²  (tăng dần theo cấp).
// Cấp 2 ≈ 22 XP, cấp 10 ≈ 610 XP, cấp 50 ≈ 30 nghìn XP, cấp 99 ≈ 190 nghìn XP.
export const XP_CURVE = { base: 15, linear: 6, quad: 0.5 };
// Ghi đè XP cần cho từng cấp (ví dụ { 98: 9000 }) nếu muốn mốc đặc biệt khó hơn.
export const LEVEL_OVERRIDES = {};
// 13/11/2026: từ cấp 40 trở lên, XP cần cho MỖI cấp × 1,5 (cấp cao khó hơn). Cấp 1–39 giữ nguyên như cũ.
export const HARD_FROM = 40, HARD_MULT = 1.5;

export function xpToNext(level) {
  if (level >= MAX_LEVEL) return 0;
  if (LEVEL_OVERRIDES[level]) return LEVEL_OVERRIDES[level];
  const xp = XP_CURVE.base + XP_CURVE.linear * level + XP_CURVE.quad * level * level;
  return Math.round(level >= HARD_FROM ? xp * HARD_MULT : xp);
}

// Bảng cấp: LEVEL_TABLE[L-1] = { level, xp (XP tích lũy để đạt cấp L), next (XP cần lên cấp kế) }
export const LEVEL_TABLE = (() => {
  const t = []; let acc = 0;
  for (let L = 1; L <= MAX_LEVEL; L++) { const next = xpToNext(L); t.push({ level: L, xp: acc, next }); acc += next; }
  return t;
})();

export function levelFor(xp) {
  xp = Math.max(0, Number(xp) || 0);
  let lo = 0, hi = LEVEL_TABLE.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (LEVEL_TABLE[mid].xp <= xp) lo = mid; else hi = mid - 1; }
  return LEVEL_TABLE[lo].level;
}
/** XP tích lũy cần để đạt cấp `level`. */
export const xpAtLevel = level => LEVEL_TABLE[Math.min(MAX_LEVEL, Math.max(1, level)) - 1].xp;
/** Giữ tương thích bản cũ: tổng XP cần để lên cấp kế tiếp. */
export const nextLevelAt = level => level >= MAX_LEVEL ? xpAtLevel(MAX_LEVEL) : xpAtLevel(level + 1);

/** Thông tin thanh tiến trình: XP hiện tại trong cấp và XP cần để lên cấp. */
export function progressFor(xp) {
  xp = Math.max(0, Number(xp) || 0);
  const level = levelFor(xp), row = LEVEL_TABLE[level - 1], max = level >= MAX_LEVEL;
  const into = xp - row.xp, need = row.next;
  return { level, xp, into, need, pct: max ? 1 : Math.min(1, into / need), nextAt: max ? row.xp : row.xp + need, max };
}

// Danh hiệu theo dải cấp: Tứ Vô Lượng Tâm (Từ – Bi – Hỷ – Xả) ở các cấp cao.
export const TITLES = [
  { from: 1, name: 'Sơ Tâm' }, { from: 10, name: 'Tín Tâm' }, { from: 20, name: 'Tịnh Tâm' }, { from: 30, name: 'An Tâm' },
  { from: 40, name: 'Định Tâm' }, { from: 50, name: 'Tuệ Tâm' }, { from: 60, name: 'Từ Tâm' }, { from: 70, name: 'Bi Tâm' },
  { from: 80, name: 'Hỷ Tâm' }, { from: 90, name: 'Xả Tâm' }, { from: 99, name: 'Viên Mãn Tâm' }
];
export const rankFor = level => { let n = TITLES[0].name; for (const t of TITLES) if (level >= t.from) n = t.name; return n; };

// Phần thưởng biểu tượng riêng cho mốc cao nhất (ngoài vật phẩm có unlock: 99).
export const MILESTONE_NOTES = {
  99: 'Mốc Viên Mãn: danh hiệu Viên Mãn Tâm, khung tên vàng, Hào quang Viên Mãn và lễ phục / áo dài Viên Mãn.'
};

// Nguồn XP hiển thị trong hướng dẫn (khóa = action trong catalog.js ACTIONS).
export const XP_SOURCES = [
  { group: 'Lễ Phật', actions: ['lay', 'lay3', 'huong', 'chuong'] },
  { group: 'Niệm Phật', actions: ['niem'] },
  { group: 'Đọc kinh', actions: ['kinh', 'mo', 'khan', 'daibi', 'vankhan', 'hoc', 'doc'] },
  { group: 'Thiền', actions: ['thien', 'thuyen', 'thuyenvong'] },
  { group: 'Gieo quẻ', actions: ['que'] },
  { group: 'Công quả & cộng đồng', actions: ['sweep', 'water', 'garden', 'congdong'] }
];
