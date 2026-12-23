// =====================================================================
// 100 QUẺ XĂM — phần dữ liệu thuần, dùng chung trình duyệt + máy chủ (không đụng DOM)
// Lá xăm đã xin lưu ở data.xam = { 'thời điểm ISO': 'số quẻ|chủ đề' }, tối đa 50 lá gần nhất.
// Quẻ CHÍNH của một ngày = lá xin sớm nhất trong ngày đó; các lá sau trong ngày là xin thêm cho vui.
// =====================================================================
export const XAM_MAX = 50;
export const XAM_TOPICS = [['tongQuan', '🪷', 'Tổng quan'], ['giaDao', '🏡', 'Gia đạo'], ['congViec', '💼', 'Công việc'], ['taiLoc', '🪙', 'Tài lộc'], ['sucKhoe', '🌿', 'Sức khỏe'], ['xuatHanh', '🧭', 'Xuất hành']];
const TOPIC_IDS = new Set(XAM_TOPICS.map(t => t[0]));
const KEY = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/, VAL = /^([1-9]\d?|100)\|([a-zA-Z]+)$/;

export function parseXam(at, v) {
  if (!KEY.test(at) || Number.isNaN(Date.parse(at))) return null;
  const m = VAL.exec(String(v ?? '')); if (!m || !TOPIC_IDS.has(m[2])) return null;
  return { at, id: Number(m[1]), topic: m[2] };
}
/** Giữ các dòng hợp lệ, tối đa XAM_MAX dòng mới nhất, xếp mới → cũ. */
export function cleanXam(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return {};
  return Object.fromEntries(Object.entries(o).filter(([k, v]) => parseXam(k, v)).sort((a, b) => b[0].localeCompare(a[0])).slice(0, XAM_MAX));
}
export const mergeXam = (primary, other) => cleanXam({ ...(other || {}), ...(primary || {}) });
/** Danh sách lá xăm, mới nhất đứng đầu. */
export const listXam = o => Object.entries(cleanXam(o)).map(([k, v]) => parseXam(k, v));
/** Ngày theo giờ máy người chơi. */
export const localDay = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
/** Quẻ chính của hôm nay (lá sớm nhất trong ngày) hoặc null. */
export const todayXam = (o, now = Date.now()) => listXam(o).filter(x => localDay(x.at) === localDay(now)).at(-1) || null;
/** Số ngẫu nhiên đều 1..100 (bỏ phần dư để không lệch xác suất). */
export function draw100(fill) {
  const buf = new Uint8Array(1), get = fill || (globalThis.crypto?.getRandomValues ? b => globalThis.crypto.getRandomValues(b) : null);
  if (get) for (;;) { get(buf); if (buf[0] < 200) return (buf[0] % 100) + 1; }
  return Math.floor(Math.random() * 100) + 1;
}
/** Xin keo: lần đầu 75% đắc keo, 25% tiếu keo; từ lần hai chắc chắn đắc keo. */
export const throwKeo = (turn, rnd = Math.random) => (turn >= 2 || rnd() < .75 ? 'dac' : 'tieu');
export const no3 = n => String(n).padStart(3, '0');
