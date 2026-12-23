// =====================================================================
// PDF → CHỮ: dựng lại dòng, đoạn từ các mảnh chữ có tọa độ của PDF (phần thuần, không đụng DOM; chạy được ở Node).
// PDF không lưu "đoạn văn", nên đây là phỏng đoán theo khoảng cách dòng, thụt đầu dòng, cỡ chữ. Bố cục nhiều cột, bảng có thể sai thứ tự.
// =====================================================================
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const med = a => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

/** Các mảnh chữ của một trang → các dòng { text, x, x2, y, size }, từ trên xuống. */
export function toLines(items) {
  const it = items.filter(i => typeof i.str === 'string' && i.str.trim() && Array.isArray(i.transform)).map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: Number(i.width) || 0, h: Math.abs(i.transform[3]) || Number(i.height) || 10, rot: Math.abs(i.transform[1]) > Math.abs(i.transform[0]) })).filter(i => !i.rot && Number.isFinite(i.x) && Number.isFinite(i.y));
  it.sort((a, b) => b.y - a.y || a.x - b.x); const rows = [];
  for (const i of it) { const r = rows.at(-1); if (r && Math.abs(r.y - i.y) <= Math.max(2, Math.min(r.h, i.h) * .45)) { r.a.push(i); if (i.h > r.h) { r.h = i.h; } } else rows.push({ y: i.y, h: i.h, a: [i] }); }
  return rows.map(r => {
    r.a.sort((a, b) => a.x - b.x); let t = '', end = null;
    for (const i of r.a) { if (end !== null && i.x - end > i.h * .16 && !/\s$/.test(t) && !/^\s/.test(i.s)) t += ' '; t += i.s; end = i.x + i.w; }
    return { text: t.normalize('NFC').replace(/[­​﻿]/g, '').replace(/\s+/g, ' ').trim(), x: r.a[0].x, x2: end, y: r.y, size: r.h };
  }).filter(l => l.text);
}
/** Bỏ đầu trang / chân trang lặp lại và số trang. */
export function dropRunning(pages) {
  const key = t => t.toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim(), cnt = new Map(), edge = p => [...new Set([p[0], p[1], p.at(-2), p.at(-1)].filter(Boolean))];
  for (const p of pages) for (const k of new Set(edge(p).map(l => key(l.text)))) cnt.set(k, (cnt.get(k) || 0) + 1);
  const many = Math.max(3, pages.length * .3), num = t => /^[-–—\s]*(?:trang\s*)?\d{1,4}(?:\s*\/\s*\d{1,4})?[-–—\s]*$/i.test(t);
  const all = pages.flat(), size = med(all.map(l => l.size)), gaps = []; for (const p of pages) for (let i = 1; i < p.length; i++) gaps.push(p[i - 1].y - p[i].y); const gap = med(gaps.filter(g => g > 0));
  // Chỉ bỏ dòng NGOÀI CÙNG: số trang, hoặc dòng lặp ở nhiều trang và tách hẳn khỏi nội dung (cách xa / chữ nhỏ hơn). Không chắc thì giữ lại.
  const junk = (l, next) => num(l.text) || (cnt.get(key(l.text)) >= many && l.text.length < 120 && next && (Math.abs(l.y - next.y) > gap * 1.5 || l.size < size * .9));
  return pages.map(p => { let i = 0, j = p.length; while (i < 2 && i < j && junk(p[i], p[i + 1])) i++; while (p.length - j < 2 && j > i && junk(p[j - 1], p[j - 2])) j--; return p.slice(i, j); });
}
/** Các trang (mỗi trang là mảng dòng) → { blocks:[loại, html], pageOf:[trang của từng khối] }. Đoạn vắt qua trang được nối lại. */
export function toBlocks(pages) {
  const all = pages.flat(), size = med(all.map(l => l.size)) || 10, gaps = []; for (const p of pages) for (let i = 1; i < p.length; i++) { const g = p[i - 1].y - p[i].y; if (g > 0 && g < size * 4) gaps.push(g); }
  const gap = med(gaps) || size * 1.3, blocks = [], pageOf = []; let cur = null;
  const push = () => { if (cur && cur.t.trim()) { blocks.push([cur.k, esc(cur.t.trim())]); pageOf.push(cur.p); } cur = null; };
  pages.forEach((p, pi) => {
    const left = med(p.map(l => l.x)), right = Math.max(0, ...p.map(l => l.x2)), wide = right - Math.min(...p.map(l => l.x), right);
    p.forEach((l, i) => {
      const prev = i ? p[i - 1] : null, g = prev ? prev.y - l.y : 0, full = cur && cur.full, short = l.text.length < 90;
      const head = (l.size > size * 1.18 && short) || (/^(chương|phần|bài|mục|hồi|quyển)\s+([ivxlcdm]+|\d+|thứ\s)/i.test(l.text) && short);
      const bullet = /^([•▪◦●■–—-]|\d{1,2}[.)]|[a-zđ][.)])\s+\S/i.test(l.text), indent = l.x - left > size * .9 && l.x - left < wide * .4;
      const ends = cur && /[.!?…:;"”»)\]]$/.test(cur.t);
      const fresh = !cur || head || cur.k === 'h' || (cur.k === 'h') !== head || bullet || (prev && g > gap * 1.45) || (prev && g < 0) || (ends && (!full || indent)) || (prev && indent && cur.x < l.x - size * .9) || cur.t.length > 2600;
      const joinHead = cur && cur.k === 'h' && head && prev && g < gap * 1.9 && cur.t.length + l.text.length < 140;
      if (joinHead) cur.t += ' ' + l.text;
      else if (fresh) { push(); cur = { k: head ? 'h' : bullet && /^[•▪◦●■]/.test(l.text) ? 'l' : 'p', t: bullet ? l.text.replace(/^[•▪◦●■]\s+/, '') : l.text, p: pi + 1, x: l.x }; }
      else cur.t = /[A-Za-zÀ-ỹ]-$/.test(cur.t) && /^[a-zà-ỹ]/.test(l.text) ? cur.t.slice(0, -1) + (/\s\S{1,7}-$/.test(cur.t) && /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(cur.t.slice(-10)) ? '-' : '') + l.text : cur.t + ' ' + l.text;
      cur.full = l.x2 > right - wide * .12; cur.x = cur.x ?? l.x;
    });
  });
  push(); return { blocks, pageOf };
}
/** Chữ ra từ phông cũ (TCVN3 / VNI) hoặc bảng mã hỏng: không đọc dạng chữ được. */
export function badText(t) {
  const s = t.replace(/\s+/g, ''); if (s.length < 60) return false; const n = re => (s.match(re) || []).length / s.length;
  const good = n(/[ăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệơờớởỡợưừứửữựạảấầẩẫậẹẻẽịỉọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/gi);
  if (n(/[-�\u0000-\u0008]/g) > .03) return true;
  if (n(/[µ¸¶·¹¨»¾¼½Æ©ÇÊÈÉË®ÌÐÎÏÑªÒÕÓÔÖ×ÝØÜÞßãáâä«¬­]/g) > .1 && good < .04) return true;
  return n(/[aeouyiAEOUYI][øùûõïâêéèúüëàäåæÔÖÏÙØÛÂÊÉÈÚÜËÀÄÅÆ]/g) > .06 && good < .03 && n(/[øùûõïØÙÛ]/g) > .03;
}
/** Có lớp chữ đủ để đọc dạng chữ không: 'ok' | 'none' (bản scan) | 'font' (phông cũ). */
export function textKind(samples) { const t = samples.join(' '), withText = samples.filter(x => x.replace(/\s/g, '').length > 60).length; if (withText < Math.max(1, samples.length * .4)) return 'none'; return badText(t) ? 'font' : 'ok'; }
/** Chia khối thành phần theo mục lục PDF (đi sâu đến khi mỗi phần trung bình ≤ 30 trang), không có mục lục thì mỗi 12 trang; phần dài quá 40 trang chia tiếp. */
export function toParts(blocks, pageOf, outline, total) {
  let marks = []; for (let d = 0; d < 4; d++) { const m = new Map(); for (const o of outline) if (o.page >= 1 && o.page <= total && o.depth <= d && !m.has(o.page)) m.set(o.page, o.title); marks = [...m.entries()].sort((a, b) => a[0] - b[0]); if (marks.length >= 2 && total / marks.length <= 30) break; }
  const starts = marks.length >= 2 ? marks : Array.from({ length: Math.ceil(total / 12) }, (_, i) => [i * 12 + 1, `Trang ${i * 12 + 1}–${Math.min(total, i * 12 + 12)}`]);
  if (starts[0]?.[0] > 1) starts.unshift([1, 'Phần mở đầu']);
  for (let i = 0; i < starts.length; i++) { const end = starts[i + 1]?.[0] ?? total + 1; if (end - starts[i][0] > 40) starts.splice(i + 1, 0, [starts[i][0] + 20, `${String(starts[i][1]).replace(/ \(tiếp\)$/, '')} (tiếp)`]); }
  const out = starts.map(([page, t]) => ({ t: String(t).slice(0, 120), page, b: [], p: [] }));
  blocks.forEach((b, i) => { let k = 0; while (k + 1 < out.length && out[k + 1].page <= pageOf[i]) k++; out[k].b.push(b); out[k].p.push(pageOf[i]); });
  return out.filter(x => x.b.length);
}
/** Tên sách: nhan đề trong PDF thường là rác của phần mềm soạn thảo → khi đó dùng tên file. */
export function pdfTitle(meta, fileName) { const m = String(meta || '').replace(/\s+/g, ' ').trim(), f = String(fileName || 'Tài liệu PDF').replace(/\.pdf$/i, '').replace(/[_]+/g, ' ').trim(); return (!m || m.length < 3 || /^cộng h(òa|oà) xã hội chủ nghĩa/i.test(m) || /^(untitled|microsoft|document\d*|slide|book\d*|scan|doc\d*)\b|\.(docx?|pdf|xlsx?|pptx?|indd|qxd|cdr|tmp)\b/i.test(m) || badText(m.repeat(8)) || /�/.test(m) ? f : m).slice(0, 160); }
