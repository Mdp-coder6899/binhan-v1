// =====================================================================
// ĐỒNG BỘ DỮ LIỆU TU TẬP CÁ NHÂN GIỮA CÁC THIẾT BỊ (dùng chung trình duyệt + máy chủ)
// Chỉ đồng bộ các khóa trong SYNC_KEYS. KHÔNG đồng bộ: cài đặt thiết bị (đồ họa, âm thanh...),
// điểm tạm ngoại tuyến (localEarned), mã phiên. Cấp / XP / búp sen / vật phẩm luôn do máy chủ
// tính từ sổ ghi nên không nằm trong gói này.
// Quy tắc hợp nhất (không bao giờ làm mất dữ liệu): bộ đếm lấy giá trị lớn hơn, danh sách gộp
// không trùng (theo nội dung + thời điểm), tiến độ học gộp theo từng bài, chuỗi giữ bản đang có.
// =====================================================================
import { cleanXam, mergeXam } from './xamcore.js';
export const SYNC_COUNTERS = ['totalIncense', 'totalSutra', 'highestTamAn', 'totalCongQua', 'totalLay', 'totalNiemPhat', 'visitCount', 'gardenPlanted', 'totalDaiBi', 'totalVanKhan'];
export const SYNC_LISTS = { prayers: 60, fortunes: 40 };
export const SYNC_TEXT = ['playerName', 'donVi', 'firstVisit', 'school'];
// xam: { 'thời điểm ISO': 'số quẻ|chủ đề' } — tối đa 50 lá xăm gần nhất (js/xamcore.js)
// queThang: { 'YYYY-MM': số quẻ đầu tháng }; nghiVan: { mã bài: ô người dùng điền }
// libPrefs: cài đặt trang đọc Thư Hiên (nền, cỡ chữ…); libRead: { mã sách: { seg, pct, at, marks: 'đoạn,đoạn' } } — tiến độ + đánh dấu
export const SYNC_OBJECTS = ['learn', 'vanKhan', 'queThang', 'xam', 'nghiVan', 'libPrefs', 'libRead'];
export const SYNC_KEYS = [...SYNC_COUNTERS, ...Object.keys(SYNC_LISTS), ...SYNC_TEXT, ...SYNC_OBJECTS];
export const SYNC_MAX_BYTES = 48000;

const clip = (s, n) => String(s ?? '').slice(0, n);
function cleanItem(x) {
  if (!x || typeof x !== 'object') return null;
  const o = { text: clip(x.text, 300), date: clip(x.date, 40) }; if (!o.text) return null;
  if (x.type) o.type = clip(x.type, 20);
  return o;
}
function cleanObj(o, depth = 0) {
  if (!o || typeof o !== 'object' || Array.isArray(o) || depth > 2) return {};
  const out = {}; let n = 0;
  for (const [k, v] of Object.entries(o)) { if (n++ > 80) break; const key = clip(k, 40);
    if (typeof v === 'string') out[key] = clip(v, 800); else if (typeof v === 'number' && Number.isFinite(v)) out[key] = v; else if (typeof v === 'boolean') out[key] = v;
    else if (v && typeof v === 'object' && !Array.isArray(v)) out[key] = cleanObj(v, depth + 1); }
  return out;
}

/** Lấy gói đồng bộ từ dữ liệu cục bộ (hoặc làm sạch gói nhận từ mạng). */
export function pickSync(d) {
  const out = {}; if (!d || typeof d !== 'object') return out;
  for (const k of SYNC_COUNTERS) { const v = Number(d[k]); if (Number.isFinite(v) && v > 0) out[k] = Math.min(1e9, Math.floor(v)); }
  for (const [k, max] of Object.entries(SYNC_LISTS)) if (Array.isArray(d[k])) out[k] = d[k].map(cleanItem).filter(Boolean).slice(0, max);
  for (const k of SYNC_TEXT) if (typeof d[k] === 'string' && d[k]) out[k] = clip(d[k], 80);
  for (const k of SYNC_OBJECTS) if (d[k] && typeof d[k] === 'object') out[k] = k === 'xam' ? cleanXam(d[k]) : cleanObj(d[k]);
  return out;
}

function mergeLearn(a = {}, b = {}) { // tiến độ học: giữ phần "xa hơn" của mỗi bài
  const out = { ...b };
  for (const [k, v] of Object.entries(a)) { const w = out[k];
    if (typeof v === 'number' && typeof w === 'number') out[k] = Math.max(v, w);
    else if (v && typeof v === 'object' && w && typeof w === 'object') out[k] = mergeLearn(v, w);
    else if (w === undefined || w === false || w === 0 || w === '') out[k] = v; }
  return out;
}

/** Hợp nhất hai gói. `primary` thắng ở các trường chữ / mẫu văn khấn khi cả hai đều có. */
export function mergeData(primary, other) {
  const a = pickSync(primary), b = pickSync(other), out = {};
  for (const k of SYNC_COUNTERS) { const v = Math.max(a[k] || 0, b[k] || 0); if (v) out[k] = v; }
  for (const [k, max] of Object.entries(SYNC_LISTS)) {
    const seen = new Set(), all = [...(a[k] || []), ...(b[k] || [])].filter(x => { const key = x.text + '|' + x.date; if (seen.has(key)) return false; seen.add(key); return true; });
    all.sort((x, y) => String(y.date).localeCompare(String(x.date)));
    if (all.length) out[k] = all.slice(0, max);
  }
  for (const k of SYNC_TEXT) { const v = a[k] || b[k]; if (v) out[k] = v; }
  if (a.learn || b.learn) out.learn = mergeLearn(a.learn, b.learn);
  if (a.vanKhan || b.vanKhan) out.vanKhan = a.vanKhan && Object.keys(a.vanKhan).length ? a.vanKhan : b.vanKhan;
  if (a.nghiVan || b.nghiVan) out.nghiVan = { ...(b.nghiVan || {}), ...(a.nghiVan || {}) }; // theo từng bài: bản primary thắng
  if (a.libPrefs || b.libPrefs) out.libPrefs = a.libPrefs && Object.keys(a.libPrefs).length ? a.libPrefs : b.libPrefs;
  // Tiến độ đọc: theo từng sách giữ bản mới hơn (at); đánh dấu trang gộp cả hai bên.
  if (a.libRead || b.libRead) { const r = { ...(b.libRead || {}) };
    for (const [k, v] of Object.entries(a.libRead || {})) { const w = r[k]; if (!w || typeof w !== 'object') { r[k] = v; continue; }
      const newer = (Number(v.at) || 0) >= (Number(w.at) || 0) ? v : w, marks = [...new Set([...String(v.marks || '').split(','), ...String(w.marks || '').split(',')].filter(Boolean))];
      r[k] = { ...newer, ...(marks.length ? { marks: marks.slice(0, 60).join(',') } : {}) }; }
    out.libRead = r; }
  // Quẻ đầu tháng: gộp theo tháng; tháng nào hai bên khác nhau thì giữ bản `primary` (quẻ đã rút không bị đổi).
  if (a.queThang || b.queThang) { const q = {}; for (const [k, v] of Object.entries({ ...(b.queThang || {}), ...(a.queThang || {}) })) if (/^\d{4}-\d{2}$/.test(k) && Number.isInteger(v) && v >= 1 && v <= 64) q[k] = v; if (Object.keys(q).length) out.queThang = q; }
  // Lá xăm: gộp cả hai bên, giữ 50 lá mới nhất.
  if (a.xam || b.xam) { const x = mergeXam(a.xam, b.xam); if (Object.keys(x).length) out.xam = x; }
  return out;
}

/** Ghi gói đồng bộ vào dữ liệu cục bộ (giữ nguyên cài đặt thiết bị). */
export function applySync(d, blob) { const s = pickSync(blob); for (const k of SYNC_KEYS) if (s[k] !== undefined) d[k] = s[k]; return d; }
export const sameSync = (a, b) => JSON.stringify(pickSync(a)) === JSON.stringify(pickSync(b));
