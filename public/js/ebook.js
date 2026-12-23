// =====================================================================
// ĐỌC EPUB / MOBI NGAY TRÊN MÁY NGƯỜI DÙNG (không tải lên máy chủ, không thư viện ngoài; chạy cả ở Node để kiểm thử)
// Trả về { title, author, chapters:[{t,s,b}], toc, cover } cùng cấu trúc với books/<id>.json của Thư Hiên.
// An toàn: file là dữ liệu lạ → chữ luôn được thoát HTML, chỉ giữ <b> <i> <sup> <sub> <br> không thuộc tính; không chạy script,
// không tải ảnh / liên kết ngoài. Có trần dung lượng giải nén để file hỏng không làm treo máy.
// =====================================================================
const SEG_MIN = 700, SEG_TAIL = 220, MAX_FILE = 40e6, MAX_ENTRY = 12e6, MAX_TOTAL = 60e6, MAX_COVER = 1.5e6;
const fail = m => { throw new Error(m); };

// ---------------- Giải nén DEFLATE (RFC 1951) ----------------
const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const ORD = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
function tree(len) { const count = new Uint16Array(16), offs = new Uint16Array(16), sym = new Uint16Array(len.length); for (const l of len) count[l]++; count[0] = 0; for (let i = 1; i < 15; i++) offs[i + 1] = offs[i] + count[i]; for (let i = 0; i < len.length; i++) if (len[i]) sym[offs[len[i]]++] = i; return { count, sym }; }
const FIXL = tree(Uint8Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))), FIXD = tree(new Uint8Array(30).fill(5));
export function inflateRaw(src, cap = MAX_ENTRY) {
  let out = new Uint8Array(Math.min(cap, Math.max(1024, src.length * 4))), n = 0, p = 0, bit = 0, nb = 0;
  const grow = k => { if (n + k > cap) fail('File giải nén quá lớn'); if (n + k > out.length) { const o = new Uint8Array(Math.min(cap, Math.max(out.length * 2, n + k))); o.set(out.subarray(0, n)); out = o; } };
  const bits = k => { while (nb < k) { if (p >= src.length) fail('File sách bị hỏng'); bit |= src[p++] << nb; nb += 8; } const v = bit & ((1 << k) - 1); bit >>>= k; nb -= k; return v; };
  const dec = t => { let code = 0, first = 0, idx = 0; for (let l = 1; l < 16; l++) { code |= bits(1); const c = t.count[l]; if (code - c < first) return t.sym[idx + code - first]; idx += c; first = (first + c) << 1; code <<= 1; } return fail('File sách bị hỏng'); };
  for (let fin = 0; !fin;) {
    fin = bits(1); const type = bits(2);
    if (type === 0) { bit = nb = 0; const l = src[p] | (src[p + 1] << 8); p += 4; if (p + l > src.length) fail('File sách bị hỏng'); grow(l); out.set(src.subarray(p, p + l), n); n += l; p += l; continue; }
    if (type === 3) fail('File sách bị hỏng');
    let lt = FIXL, dt = FIXD;
    if (type === 2) { const hl = bits(5) + 257, hd = bits(5) + 1, hc = bits(4) + 4, cl = new Uint8Array(19); for (let i = 0; i < hc; i++) cl[ORD[i]] = bits(3); const ct = tree(cl), len = new Uint8Array(hl + hd); for (let i = 0; i < hl + hd;) { const s = dec(ct); if (s < 16) len[i++] = s; else { const prev = s === 16 ? len[i - 1] : 0; let r = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); while (r-- && i < hl + hd) len[i++] = prev; } } lt = tree(len.subarray(0, hl)); dt = tree(len.subarray(hl)); }
    for (;;) { const s = dec(lt); if (s < 256) { grow(1); out[n++] = s; } else if (s === 256) break; else { const l = LB[s - 257] + bits(LE[s - 257]), ds = dec(dt), d = DB[ds] + bits(DE[ds]); if (!(d <= n)) fail('File sách bị hỏng'); grow(l); for (let k = 0; k < l; k++, n++) out[n] = out[n - d]; } }
  }
  return out.subarray(0, n);
}
function unzip(u) {
  const dv = new DataView(u.buffer, u.byteOffset, u.byteLength); let e = u.length - 22; const stop = Math.max(0, e - 66000); while (e >= stop && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < stop || e < 0) fail('File không phải EPUB hợp lệ');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true), total = 0; const files = new Map(), td = new TextDecoder();
  for (let i = 0; i < n && p + 46 <= u.length && dv.getUint32(p, true) === 0x02014b50; i++) {
    const nl = dv.getUint16(p + 28, true); files.set(td.decode(u.subarray(p + 46, p + 46 + nl)), { m: dv.getUint16(p + 10, true), c: dv.getUint32(p + 20, true), o: dv.getUint32(p + 42, true) });
    p += 46 + nl + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true);
  }
  const lower = new Map([...files.keys()].map(k => [k.toLowerCase(), k]));
  const read = name => { const f = files.get(name) || files.get(lower.get(String(name).toLowerCase())); if (!f || f.o + 30 > u.length) return null; const s = f.o + 30 + dv.getUint16(f.o + 26, true) + dv.getUint16(f.o + 28, true), raw = u.subarray(s, s + f.c), r = f.m === 0 ? raw : f.m === 8 ? inflateRaw(raw) : null; if (r) { total += r.length; if (total > MAX_TOTAL) fail('Sách quá lớn để mở'); } return r; };
  return { read };
}

// ---------------- HTML → các khối chữ sạch [loại, html] ----------------
const NAMED = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", hellip: '…', mdash: '—', ndash: '–', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', laquo: '«', raquo: '»', middot: '·', bull: '•', copy: '©', shy: '' };
const VN = 'Agrave À Aacute Á Acirc Â Atilde Ã Egrave È Eacute É Ecirc Ê Igrave Ì Iacute Í Ograve Ò Oacute Ó Ocirc Ô Otilde Õ Ugrave Ù Uacute Ú Yacute Ý agrave à aacute á acirc â atilde ã egrave è eacute é ecirc ê igrave ì iacute í ograve ò oacute ó ocirc ô otilde õ ugrave ù uacute ú yacute ý'.split(' '); for (let i = 0; i < VN.length; i += 2) NAMED[VN[i]] = VN[i + 1];
const decode = s => String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, k) => { if (k[0] === '#') { const c = /^#x/i.test(k) ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10); try { return c < 32 && c !== 9 && c !== 10 ? ' ' : String.fromCodePoint(c); } catch { return ''; } } return Object.hasOwn(NAMED, k) ? NAMED[k] : Object.hasOwn(NAMED, k.toLowerCase()) ? NAMED[k.toLowerCase()] : m; });
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const attrs = s => { const o = {}; for (const m of String(s).matchAll(/([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) o[m[1].toLowerCase()] = decode(m[3] ?? m[4] ?? ''); return o; };
const clean = s => decode(String(s).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const plainLen = b => b[1].replace(/<[^>]+>/g, '').length;
const BLOCK = new Set('p div h1 h2 h3 h4 h5 h6 li blockquote section article tr td th dt dd pre table ul ol dl header footer aside figure figcaption center body hr nav'.split(' '));
const INLINE = { b: 'b', strong: 'b', i: 'i', em: 'i', cite: 'i', sup: 'sup', sub: 'sub' }, SKIP = new Set(['script', 'style', 'head', 'svg', 'math', 'title', 'object', 'iframe', 'noscript']);
export function htmlBlocks(html, anchor = () => {}) {
  const bm = /<body\b[^>]*>([\s\S]*)<\/body>/i.exec(html); html = (bm ? bm[1] : html).replace(/<!--[\s\S]*?-->/g, '').replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '');
  const blocks = [], stack = [], open = []; let buf = '', plain = '', skip = 0, ids = [];
  const kind = () => { for (let i = stack.length - 1; i >= 0; i--) { const t = stack[i]; if (/^h[1-6]$/.test(t)) return 'h'; if (t === 'blockquote') return 'q'; if (t === 'li') return 'l'; } return 'p'; };
  const flush = () => { if (plain.replace(/\s+/g, ' ').trim()) { let h = buf; for (let i = open.length - 1; i >= 0; i--) h += `</${open[i]}>`; h = h.replace(/\s+/g, ' ').replace(/^(\s|<br>)+|(\s|<br>)+$/g, '').replace(/<(b|i|sup|sub)>\s*<\/\1>/g, ''); for (const id of ids) anchor(id, blocks.length); ids = []; blocks.push([kind(), h]); } buf = open.map(t => `<${t}>`).join(''); plain = ''; };
  const re = /<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>|([^<]+)/g; let m;
  while ((m = re.exec(html))) {
    if (m[5] !== undefined) { if (!skip) { const t = decode(m[5]); buf += esc(t); plain += t; } continue; }
    const close = !!m[1], name = m[2].toLowerCase().replace(/^.*:/, ''), self = !!m[4] || name === 'br' || name === 'hr' || name === 'img';
    if (SKIP.has(name)) { if (!self) skip = Math.max(0, skip + (close ? -1 : 1)); continue; }
    if (skip) continue;
    if (!close && m[3]) { const a = attrs(m[3]); if (a.id) ids.push(a.id); if (name === 'a' && a.name) ids.push(a.name); }
    if (name === 'br') { if (/<br>\s*$/.test(buf)) { buf = buf.replace(/<br>\s*$/, ''); flush(); } else if (plain.length > 1200) flush(); else { buf += '<br>'; plain += ' '; } continue; }
    if (name === 'img') continue;
    if (BLOCK.has(name)) { flush(); if (!self) { if (close) { const i = stack.lastIndexOf(name); if (i >= 0) stack.length = i; } else if (stack.length < 400) stack.push(name); } continue; }
    const tag = INLINE[name];
    if (tag && !self) { if (close) { const i = open.lastIndexOf(tag); if (i >= 0) { for (let k = open.length - 1; k >= i; k--) buf += `</${open[k]}>`; const rest = open.slice(i + 1); open.length = i; for (const r of rest) { buf += `<${r}>`; open.push(r); } } } else if (open.length < 12) { buf += `<${tag}>`; open.push(tag); } }
  }
  flush(); return { blocks, trailing: ids };
}
function segment(blocks) { const s = [0]; let acc = 0; blocks.forEach((b, i) => { acc += plainLen(b); if (acc >= SEG_MIN && i < blocks.length - 1) { s.push(i + 1); acc = 0; } }); if (s.length > 1 && blocks.slice(s.at(-1)).reduce((n, b) => n + plainLen(b), 0) < SEG_TAIL) s.pop(); return s; }
const chapter = (t, blocks, i) => { const h = blocks.find(x => x[0] === 'h'); return { t: (t || (h ? clean(h[1]) : '') || `Phần ${i + 1}`).slice(0, 120), s: segment(blocks), b: blocks }; };
function done(title, author, chapters, toc, cover) { if (!chapters.length) fail('Không tìm thấy chữ trong sách này'); return { title: (title || 'Sách không tên').slice(0, 160), author: (author || '').slice(0, 120), chapters, toc: toc.length ? toc.slice(0, 1500) : chapters.map((c, i) => ({ t: c.t, d: 0, c: i, b: 0 })), cover }; }

// ---------------- EPUB ----------------
const norm = p => { const o = []; for (const s of p.split('/')) if (s === '..') o.pop(); else if (s && s !== '.') o.push(s); return o.join('/'); };
const resolve = (base, href) => { const [p, frag = ''] = String(href).split('#'); let q = p; try { q = decodeURIComponent(p); } catch {} return { path: q ? norm(base.replace(/[^/]*$/, '') + q) : base, frag }; };
const bad = s => !s || /^(unknown|untitled|không rõ)$/i.test(s.trim());
function parseEpub(u) {
  const z = unzip(u), td = new TextDecoder(), text = p => { const b = z.read(p); return b ? td.decode(b).replace(/^﻿/, '') : ''; };
  const enc = text('META-INF/encryption.xml'); if (/EncryptionMethod/i.test(enc) && [...enc.matchAll(/Algorithm\s*=\s*["']([^"']+)/gi)].some(m => !/obfuscation|RC$/i.test(m[1]))) fail('Sách có khóa bản quyền (DRM) nên không mở được ở đây');
  const opfPath = attrs((/<rootfile\b([^>]*)>/i.exec(text('META-INF/container.xml')) || [])[1])['full-path'] || fail('File không phải EPUB hợp lệ');
  const opf = text(opfPath), meta = (/<(?:\w+:)?metadata\b[\s\S]*?<\/(?:\w+:)?metadata>/i.exec(opf) || [''])[0], tag = t => clean((new RegExp(`<${t}\\b[^>]*>([\\s\\S]*?)</${t}>`, 'i').exec(meta) || [])[1] || '');
  const man = new Map(); for (const m of opf.matchAll(/<(?:\w+:)?item\b([^>]*)\/?>/gi)) { const a = attrs(m[1]); if (a.id && a.href) man.set(a.id, { ...a, path: resolve(opfPath, a.href).path }); }
  const spTag = attrs((/<(?:\w+:)?spine\b([^>]*)>/i.exec(opf) || [])[1] || ''), spine = [...opf.matchAll(/<(?:\w+:)?itemref\b([^>]*)\/?>/gi)].map(m => man.get(attrs(m[1]).idref)).filter(it => it && /x?html/i.test(it['media-type'] || it.path));
  const toc = [], items = [...man.values()], ncxI = man.get(spTag.toc) || items.find(i => /ncx/i.test(i['media-type'] || '')), navI = items.find(i => /(^|\s)nav(\s|$)/.test(i.properties || ''));
  if (ncxI) { let d = 0; for (const m of text(ncxI.path).matchAll(/<(?:\w+:)?navPoint\b[^>]*>|<\/(?:\w+:)?navPoint>|<(?:\w+:)?navLabel>\s*<(?:\w+:)?text>([\s\S]*?)<\/(?:\w+:)?text>\s*<\/(?:\w+:)?navLabel>|<(?:\w+:)?content\b([^>]*)\/?>/gi)) { if (/^<\/(\w+:)?navPoint/i.test(m[0])) d--; else if (m[1] !== undefined) toc.push({ title: clean(m[1]), depth: d }); else if (m[2] !== undefined) { if (toc.length && !toc.at(-1).path) Object.assign(toc.at(-1), resolve(ncxI.path, attrs(m[2]).src || '')); } else d++; } }
  if (!toc.length && navI) { const tm = /<nav\b[^>]*toc[^>]*>([\s\S]*?)<\/nav>/i.exec(text(navI.path)); let d = 0; if (tm) for (const m of tm[1].matchAll(/<ol\b[^>]*>|<\/ol>|<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) { if (/^<ol/i.test(m[0])) d++; else if (/^<\/ol/i.test(m[0])) d--; else toc.push({ title: clean(m[2]), depth: d, ...resolve(navI.path, attrs(m[1]).href || '') }); } }
  const chs = [], anchors = new Map();
  for (const it of spine) { const html = text(it.path); if (!html) continue; const local = [], { blocks, trailing } = htmlBlocks(html, (id, b) => local.push([id, b])), n = blocks.reduce((k, b) => k + plainLen(b), 0); if (n < 40 && !blocks.some(b => b[0] === 'h' && n > 3)) continue; const c = chs.length; anchors.set(it.path, { c, b: 0 }); for (const [id, b] of local) anchors.set(it.path + '#' + id, { c, b }); for (const id of trailing) anchors.set(it.path + '#' + id, { c, b: Math.max(0, blocks.length - 1) }); chs.push({ path: it.path, blocks }); }
  const chapters = chs.map((ch, i) => chapter(toc.find(t => t.path === ch.path && !t.frag)?.title, ch.blocks, i));
  const tocOut = toc.map(t => { const a = anchors.get(t.path + (t.frag ? '#' + t.frag : '')) || anchors.get(t.path); return a && t.title ? { t: t.title.slice(0, 160), d: Math.max(0, Math.min(4, t.depth - 1)), c: a.c, b: a.b } : null; }).filter(Boolean);
  const covId = attrs((/<meta\b([^>]*name\s*=\s*["']cover["'][^>]*)\/?>/i.exec(meta) || [])[1] || '').content, covI = man.get(covId) || items.find(i => /cover-image/.test(i.properties || '')); let cover = null;
  if (covI && /^image\/(jpeg|jpg|png|gif|webp)$/i.test(covI['media-type'] || '')) try { const b = z.read(covI.path); if (b && b.length <= MAX_COVER) cover = { type: covI['media-type'].toLowerCase().replace('jpg', 'jpeg'), bytes: b.slice() }; } catch {}
  const author = tag('dc:creator'); return done(bad(tag('dc:title')) ? '' : tag('dc:title'), bad(author) ? '' : author, chapters, tocOut, cover);
}

// ---------------- MOBI (PalmDOC, không khóa) ----------------
function palmDoc(s) { const o = []; for (let i = 0; i < s.length;) { const c = s[i++]; if (c >= 1 && c <= 8) { for (let k = 0; k < c && i < s.length; k++) o.push(s[i++]); } else if (c < 0x80) o.push(c); else if (c >= 0xc0) o.push(32, c ^ 0x80); else { const v = (c << 8) | (s[i++] || 0), d = (v >> 3) & 0x7ff, n = (v & 7) + 3; if (!d || d > o.length) fail('File sách bị hỏng'); for (let k = 0; k < n; k++) o.push(o[o.length - d]); } } return o; }
const trailSize = (r, flags) => { let n = r.length; for (let f = flags >> 1; f; f >>= 1) if (f & 1) { let v = 0, sh = 0, p = n - 1; for (; p >= 0 && sh < 28; p--) { const b = r[p]; v |= (b & 0x7f) << sh; sh += 7; if (b & 0x80) break; } n = Math.max(0, n - v); } if (flags & 1 && n > 0) n = Math.max(0, n - (r[n - 1] & 3) - 1); return n; };
function parseMobi(u) {
  const dv = new DataView(u.buffer, u.byteOffset, u.byteLength), cnt = dv.getUint16(76), off = i => (i < cnt ? dv.getUint32(78 + i * 8) : u.length), rec = i => u.subarray(off(i), off(i + 1)), r0 = off(0);
  const comp = dv.getUint16(r0), textLen = dv.getUint32(r0 + 4), nText = dv.getUint16(r0 + 8), crypt = dv.getUint16(r0 + 12); if (crypt) fail('Sách có khóa bản quyền (DRM) nên không mở được ở đây');
  if (comp !== 1 && comp !== 2) fail('Kiểu nén của file MOBI này chưa hỗ trợ, hãy đổi sang EPUB rồi mở lại');
  if (textLen > MAX_TOTAL || nText >= cnt) fail('File sách bị hỏng');
  const isMobi = String.fromCharCode(...u.subarray(r0 + 16, r0 + 20)) === 'MOBI', hl = isMobi ? dv.getUint32(r0 + 20) : 0, utf8 = isMobi && dv.getUint32(r0 + 28) === 65001, ver = isMobi ? dv.getUint32(r0 + 36) : 1, flags = isMobi && hl >= 228 ? dv.getUint16(r0 + 242) : 0, dec = new TextDecoder(utf8 ? 'utf-8' : 'windows-1252');
  if (ver >= 8) fail('File AZW3/KF8 chưa hỗ trợ, hãy đổi sang EPUB rồi mở lại');
  const parts = []; let total = 0; for (let i = 1; i <= nText; i++) { const r = rec(i), raw = r.subarray(0, trailSize(r, flags)), d = comp === 2 ? Uint8Array.from(palmDoc(raw)) : raw; parts.push(d); total += d.length; if (total > MAX_TOTAL) fail('Sách quá lớn để mở'); }
  const all = new Uint8Array(total); let k = 0; for (const p of parts) { all.set(p, k); k += p.length; }
  let title = '', author = '', coverIx = -1, firstImg = -1;
  if (isMobi) { const to = dv.getUint32(r0 + 84), tl = dv.getUint32(r0 + 88); title = dec.decode(u.subarray(r0 + to, r0 + to + Math.min(tl, 400))); firstImg = dv.getUint32(r0 + 108);
    if (dv.getUint32(r0 + 128) & 0x40) { let p = r0 + 16 + hl; if (String.fromCharCode(...u.subarray(p, p + 4)) === 'EXTH') { const n = dv.getUint32(p + 8); p += 12; for (let i = 0; i < n && p + 8 <= u.length; i++) { const t = dv.getUint32(p), l = dv.getUint32(p + 4); if (l < 8) break; const v = u.subarray(p + 8, p + l); if (t === 100 && !author) author = dec.decode(v); if (t === 503) title = dec.decode(v) || title; if (t === 201 && l === 12) coverIx = dv.getUint32(p + 8); p += l; } } } }
  // Mục lục nằm trong chữ: <a filepos=…>. Chèn mốc vào đúng vị trí byte rồi mới đổi sang chữ.
  const html0 = dec.decode(all), poses = [...new Set([...html0.matchAll(/filepos\s*=\s*["']?0*(\d+)/gi)].map(m => Number(m[1])).filter(x => x > 0 && x < total))].sort((a, b) => a - b).slice(0, 2000), chunks = []; let at = 0;
  for (const x of poses) { let y = x; while (y > at && all[y] !== 60 && x - y < 3) y--; if (all[y] !== 60) y = x; chunks.push(dec.decode(all.subarray(at, y)), `<a name="fp${x}"></a>`); at = y; } chunks.push(dec.decode(all.subarray(at)));
  const html = chunks.join('').replace(/<guide>[\s\S]*?<\/guide>/gi, ''), bodyM = /<body\b[^>]*>([\s\S]*)/i.exec(html), chs = [], anchors = new Map();
  for (const part of (bodyM ? bodyM[1] : html).replace(/<\/body>[\s\S]*$/i, '').split(/<mbp:pagebreak\b[^>]*>(?:\s*<\/mbp:pagebreak>)?/i)) {
    const local = [], { blocks, trailing } = htmlBlocks(part, (id, b) => local.push([id, b])), n = blocks.reduce((q, b) => q + plainLen(b), 0);
    const c = n < 40 ? Math.max(0, chs.length) : chs.length; for (const [id, b] of local) anchors.set(id, { c, b: n < 40 ? 0 : b }); for (const id of trailing) anchors.set(id, n < 40 || !blocks.length ? { c, b: 0 } : { c, b: blocks.length - 1 }); if (n >= 40) chs.push(blocks);
  }
  const toc = []; for (const m of html.matchAll(/<a\b[^>]*filepos\s*=\s*["']?0*(\d+)[^>]*>([\s\S]*?)<\/a>/gi)) { const a = anchors.get('fp' + Number(m[1])), t = clean(m[2]); if (a && a.c < chs.length && t && t.length < 160 && !/^\[?\d+\]?$/.test(t) && !toc.some(x => x.c === a.c && x.b === a.b)) toc.push({ t, d: 0, c: a.c, b: a.b }); }
  const chapters = chs.map((b, i) => chapter(toc.find(x => x.c === i && x.b <= 1)?.t, b, i)); let cover = null;
  if (coverIx >= 0 && coverIx < 1e5 && firstImg > 0 && firstImg + coverIx < cnt) { const r = rec(firstImg + coverIx), type = r[0] === 0xff && r[1] === 0xd8 ? 'image/jpeg' : r[0] === 0x89 && r[1] === 0x50 ? 'image/png' : r[0] === 0x47 && r[1] === 0x49 ? 'image/gif' : null; if (type && r.length <= MAX_COVER) cover = { type, bytes: r.slice() }; }
  return done(title.trim(), author.trim(), chapters, toc.length > 2 ? toc : [], cover);
}

/** Mở một file sách (Uint8Array). Ném Error có thông báo tiếng Việt nếu không đọc được. */
export function parseEbook(u) {
  if (u.length > MAX_FILE) fail('File lớn hơn 40 MB, chưa mở được');
  if (u.length < 100) fail('File sách bị hỏng');
  try {
    if (u[0] === 0x50 && u[1] === 0x4b) return parseEpub(u);
    const sig = String.fromCharCode(...u.subarray(60, 68)); if (sig === 'BOOKMOBI' || sig === 'TEXtREAd') return parseMobi(u);
  } catch (e) { if (e instanceof RangeError || e instanceof TypeError) fail('File sách bị hỏng'); throw e; }
  return fail('Chỉ mở được sách EPUB, MOBI hoặc PDF');
}
/** Mã sách theo nội dung file: mở lại cùng một file thì giữ tiến độ đọc. */
export function bookId(u) { let a = 0x811c9dc5, b = 0x1000193; for (let i = 0; i < u.length; i++) { a = Math.imul(a ^ u[i], 0x01000193); b = Math.imul(b + u[i], 0x85ebca6b) ^ (b >>> 13); } return 'may-' + (a >>> 0).toString(36) + (b >>> 0).toString(36); }
