// =====================================================================
// THƯ HIÊN BÌNH AN — dựng danh mục + nội dung sách từ file EPUB
// Chạy (trong thư mục binhan-v1):  node tools/build-library.mjs [--src "C:\...\SÁCH"]
//
// Đầu vào : library/sach.json — danh mục nguồn do anh sửa (nhóm, file EPUB, trạng thái quyền).
// Đầu ra  :
//   public/config/library.json   danh mục công khai (chỉ thông tin thư mục: nhan đề, tác giả, nhóm, số đoạn…)
//   public/books/<id>.json       toàn văn — CHỈ sách có rights = "approved"
//   public/books/covers/…        bìa — CHỈ sách "approved"
//   library/private/…            toàn văn + bìa của sách chưa xác nhận quyền (KHÔNG nằm trong public/ nên không bị deploy;
//                                máy chủ thử cục bộ đọc được khi chạy  node dev-server.mjs --private-books)
//   server/library-index.js      số đoạn đọc của từng sách để máy chủ kiểm tra mã đoạn khi thưởng
//
// Không thêm thư viện ngoài: tự giải nén ZIP (zlib có sẵn của Node) và tự chuyển XHTML → đoạn văn sạch
// (chỉ giữ <b>, <i>, <sup>, <sub>, <br>; mọi chữ khác đều được thoát HTML).
//
// "Đoạn đọc" (segment) dùng để tính thưởng: mỗi chương chia thành các đoạn ~SEG_MIN ký tự theo NỘI DUNG,
// mã đoạn "<chương>-<đoạn>" không phụ thuộc cỡ chữ / màn hình. Đổi SEG_MIN hoặc cách tách sẽ đổi mã đoạn →
// chỉ đổi khi thật cần (người đã nhận thưởng đoạn cũ có thể nhận lại ở mã mới).
// =====================================================================
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SEG_MIN = 700, SEG_TAIL = 220; // ký tự / đoạn đọc; đoạn cuối chương ngắn hơn SEG_TAIL thì gộp vào đoạn trước
const COVER_MAX = 400 * 1024;          // bìa lớn hơn thì bỏ (dùng bìa chữ)

const src = JSON.parse(readFileSync(join(root, 'library', 'sach.json'), 'utf8'));
const srcDir = arg('--src', src.sourceDirectory);
if (!existsSync(srcDir)) { console.error('Không thấy thư mục sách:', srcDir, '\nChạy với --src "<thư mục EPUB>"'); process.exit(1); }

// ---------------- ZIP ----------------
function unzip(buf) {
  let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('không phải file ZIP/EPUB hợp lệ');
  const n = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16); const files = new Map();
  for (let i = 0; i < n; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lho = buf.readUInt32LE(p + 42);
    files.set(buf.subarray(p + 46, p + 46 + nl).toString('utf8'), { method, csize, lho }); p += 46 + nl + xl + cl;
  }
  const lower = new Map([...files.keys()].map(k => [k.toLowerCase(), k]));
  const read = name => {
    const f = files.get(name) || files.get(lower.get(String(name).toLowerCase())); if (!f) return null;
    const s = f.lho + 30 + buf.readUInt16LE(f.lho + 26) + buf.readUInt16LE(f.lho + 28), raw = buf.subarray(s, s + f.csize);
    return f.method === 0 ? Buffer.from(raw) : f.method === 8 ? inflateRawSync(raw) : null;
  };
  return { read, has: name => files.has(name) || lower.has(String(name).toLowerCase()) };
}
const text = b => { if (!b) return ''; let s = b.toString('utf8'); if (s.charCodeAt(0) === 0xfeff) s = s.slice(1); return s; };

// ---------------- XML/HTML nhỏ gọn ----------------
const NAMED = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", hellip: '…', mdash: '—', ndash: '–', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', laquo: '«', raquo: '»', middot: '·', bull: '•', copy: '©', shy: '' };
const decode = s => String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, k) => k[0] === '#' ? (() => { const c = k[1] === 'x' || k[1] === 'X' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10); try { return String.fromCodePoint(c); } catch { return ''; } })() : NAMED[k.toLowerCase()] ?? m);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const attrs = s => { const o = {}; for (const m of String(s).matchAll(/([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) o[m[1].toLowerCase()] = decode(m[3] ?? m[4] ?? ''); return o; };
const tagText = (xml, tag) => { const m = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'i').exec(xml); return m ? clean(m[1]) : ''; };
const tagAll = (xml, tag) => [...xml.matchAll(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'gi'))].map(m => clean(m[1])).filter(Boolean);
const clean = s => decode(String(s).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const resolve = (base, href) => { const [p, frag] = String(href).split('#'); let path = p; try { path = decodeURIComponent(p); } catch {} return { path: path ? posix.normalize(posix.join(posix.dirname(base), path)) : base, frag: frag || '' }; };

const BLOCK = new Set(['p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'blockquote', 'section', 'article', 'tr', 'td', 'th', 'dt', 'dd', 'pre', 'table', 'ul', 'ol', 'dl', 'header', 'footer', 'aside', 'figure', 'figcaption', 'center', 'body', 'hr', 'nav']);
const INLINE = { b: 'b', strong: 'b', i: 'i', em: 'i', cite: 'i', sup: 'sup', sub: 'sub' };
const SKIP = new Set(['script', 'style', 'head', 'svg', 'math', 'title', 'object', 'iframe', 'noscript']);

// XHTML → các khối [loại, html] ; loại: p (đoạn), h (tiêu đề), q (trích dẫn), l (dòng danh sách). Ghi lại vị trí các id (mục lục trỏ tới).
function htmlBlocks(html, anchorSink) {
  const bm = /<body\b[^>]*>([\s\S]*)<\/body>/i.exec(html); html = bm ? bm[1] : html;
  html = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '');
  const blocks = [], stack = [], open = []; let buf = '', plain = '', skip = 0, pendingIds = [];
  const kind = () => { for (let i = stack.length - 1; i >= 0; i--) { const t = stack[i]; if (/^h[1-6]$/.test(t)) return 'h'; if (t === 'blockquote') return 'q'; if (t === 'li') return 'l'; } return 'p'; };
  const flush = () => {
    const txt = plain.replace(/\s+/g, ' ').trim();
    if (txt) {
      let h = buf; for (let i = open.length - 1; i >= 0; i--) h += `</${open[i]}>`;
      h = h.replace(/\s+/g, ' ').replace(/^(\s|<br>)+|(\s|<br>)+$/g, '').replace(/<(b|i|sup|sub)>\s*<\/\1>/g, '');
      for (const id of pendingIds) anchorSink(id, blocks.length);
      pendingIds = []; blocks.push([kind(), h]);
    }
    buf = open.map(t => `<${t}>`).join(''); plain = '';
  };
  const re = /<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>|([^<]+)/g; let m;
  while ((m = re.exec(html))) {
    if (m[5] !== undefined) { if (!skip) { const t = decode(m[5]); buf += esc(t); plain += t; } continue; }
    const close = !!m[1], name = m[2].toLowerCase().replace(/^.*:/, ''), self = !!m[4] || name === 'br' || name === 'hr' || name === 'img';
    if (SKIP.has(name)) { if (!self) skip += close ? -1 : 1; if (skip < 0) skip = 0; continue; }
    if (skip) continue;
    if (!close) { const a = attrs(m[3]); if (a.id) pendingIds.push(a.id); if (name === 'a' && a.name) pendingIds.push(a.name); }
    // Nhiều EPUB chuyển từ web dùng <br><br> thay cho đoạn văn: coi hai <br> liền nhau là hết đoạn;
    // khối quá dài (>1200 ký tự) thì <br> đơn cũng tách đoạn để đoạn đọc không bị dồn cả chương.
    if (name === 'br') { if (/<br>\s*$/.test(buf)) { buf = buf.replace(/<br>\s*$/, ''); flush(); } else if (plain.length > 1200) flush(); else { buf += '<br>'; plain += ' '; } continue; }
    if (name === 'img') { const a = attrs(m[3]); if (a.alt && a.alt.trim().length > 2) { buf += esc(a.alt.trim()); plain += a.alt; } continue; }
    if (BLOCK.has(name)) { flush(); if (!self) { if (close) { const i = stack.lastIndexOf(name); if (i >= 0) stack.length = i; } else stack.push(name); } continue; }
    const tag = INLINE[name];
    if (tag && !self) {
      if (close) { const i = open.lastIndexOf(tag); if (i >= 0) { for (let k = open.length - 1; k >= i; k--) buf += `</${open[k]}>`; const rest = open.slice(i + 1); open.length = i; for (const r of rest) { buf += `<${r}>`; open.push(r); } } }
      else { buf += `<${tag}>`; open.push(tag); }
    }
  }
  flush();
  return { blocks, trailingIds: pendingIds };
}

// ---------------- Một cuốn EPUB ----------------
function readEpub(file) {
  const z = unzip(readFileSync(file));
  const container = text(z.read('META-INF/container.xml'));
  const opfPath = attrs((/<rootfile\b([^>]*)>/i.exec(container) || [])[1] || '')['full-path'];
  if (!opfPath) throw new Error('thiếu META-INF/container.xml');
  const opf = text(z.read(opfPath)); if (!opf) throw new Error('không đọc được ' + opfPath);
  const metaXml = (/<(?:\w+:)?metadata\b[\s\S]*?<\/(?:\w+:)?metadata>/i.exec(opf) || [''])[0];
  const meta = {
    title: tagText(metaXml, 'dc:title'), creators: tagAll(metaXml, 'dc:creator'), language: tagText(metaXml, 'dc:language'),
    publisher: tagText(metaXml, 'dc:publisher'), rights: tagText(metaXml, 'dc:rights'), date: tagText(metaXml, 'dc:date'),
    description: tagText(metaXml, 'dc:description'), subjects: tagAll(metaXml, 'dc:subject')
  };
  const manifest = new Map(); for (const m of opf.matchAll(/<(?:\w+:)?item\b([^>]*)\/?>/gi)) { const a = attrs(m[1]); if (a.id && a.href) manifest.set(a.id, { ...a, path: resolve(opfPath, a.href).path }); }
  const spineTag = attrs((/<(?:\w+:)?spine\b([^>]*)>/i.exec(opf) || [])[1] || '');
  const spine = [...opf.matchAll(/<(?:\w+:)?itemref\b([^>]*)\/?>/gi)].map(m => attrs(m[1])).map(a => manifest.get(a.idref)).filter(it => it && /x?html/i.test(it['media-type'] || it.path));

  // Mục lục: EPUB3 nav hoặc NCX
  const toc = []; // { title, path, frag, depth }
  const navItem = [...manifest.values()].find(it => /(^|\s)nav(\s|$)/.test(it.properties || ''));
  const ncxItem = manifest.get(spineTag.toc) || [...manifest.values()].find(it => /ncx/i.test(it['media-type'] || ''));
  if (ncxItem) {
    const ncx = text(z.read(ncxItem.path)); let depth = 0;
    for (const m of ncx.matchAll(/<navPoint\b[^>]*>|<\/navPoint>|<navLabel>\s*<text>([\s\S]*?)<\/text>\s*<\/navLabel>|<content\b([^>]*)\/?>/gi)) {
      if (/^<navPoint/i.test(m[0])) depth++; else if (/^<\/navPoint/i.test(m[0])) depth--;
      else if (m[1] !== undefined) toc.push({ title: clean(m[1]), depth });
      else if (m[2] !== undefined && toc.length && !toc[toc.length - 1].path) Object.assign(toc[toc.length - 1], resolve(ncxItem.path, attrs(m[2]).src || ''));
    }
  }
  if (!toc.length && navItem) {
    const nav = text(z.read(navItem.path)); const tm = /<nav\b[^>]*toc[^>]*>([\s\S]*?)<\/nav>/i.exec(nav);
    if (tm) { let depth = 0; for (const m of tm[1].matchAll(/<ol\b[^>]*>|<\/ol>|<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) { if (/^<ol/i.test(m[0])) depth++; else if (/^<\/ol/i.test(m[0])) depth--; else toc.push({ title: clean(m[2]), depth, ...resolve(navItem.path, attrs(m[1]).href || '') }); } }
  }

  // Bìa
  let cover = null;
  const coverId = attrs((/<meta\b([^>]*name\s*=\s*["']cover["'][^>]*)\/?>/i.exec(metaXml) || [])[1] || '').content;
  const coverItem = manifest.get(coverId) || [...manifest.values()].find(it => /cover-image/.test(it.properties || '')) || [...manifest.values()].find(it => /^image\//.test(it['media-type'] || '') && /cover/i.test(it.id + it.href));
  if (coverItem && /^image\/(jpe?g|png|gif|webp)/i.test(coverItem['media-type'] || '')) { const b = z.read(coverItem.path); if (b && b.length <= COVER_MAX) cover = { buf: b, ext: coverItem['media-type'].split('/')[1].replace('jpeg', 'jpg') }; }

  // Nội dung theo thứ tự spine → chương (bỏ trang trống / trang bìa)
  const chapters = [], anchors = new Map(); // "path#id" → { c, b }
  for (const it of spine) {
    const html = text(z.read(it.path)); if (!html) continue;
    const local = []; const { blocks, trailingIds } = htmlBlocks(html, (id, b) => local.push([id, b]));
    const chars = blocks.reduce((n, b) => n + b[1].replace(/<[^>]+>/g, '').length, 0);
    if (chars < 40 && !blocks.some(b => b[0] === 'h' && chars > 3)) continue;
    const c = chapters.length;
    anchors.set(it.path, { c, b: 0 }); for (const [id, b] of local) anchors.set(it.path + '#' + id, { c, b }); for (const id of trailingIds) anchors.set(it.path + '#' + id, { c, b: Math.max(0, blocks.length - 1) });
    chapters.push({ path: it.path, blocks });
  }
  return { meta, toc, chapters, anchors, cover };
}

// Chia đoạn đọc trong một chương: trả về mảng chỉ số khối bắt đầu mỗi đoạn.
function segment(blocks) {
  const starts = [0]; let acc = 0;
  blocks.forEach((b, i) => { acc += b[1].replace(/<[^>]+>/g, '').length; if (acc >= SEG_MIN && i < blocks.length - 1) { starts.push(i + 1); acc = 0; } });
  if (starts.length > 1) { const lastStart = starts[starts.length - 1], tail = blocks.slice(lastStart).reduce((n, b) => n + b[1].replace(/<[^>]+>/g, '').length, 0); if (tail < SEG_TAIL) starts.pop(); }
  return starts;
}

// ---------------- Chạy ----------------
const pubBooks = join(root, 'public', 'books'), privBooks = join(root, 'library', 'private');
for (const d of [pubBooks, privBooks]) { rmSync(d, { recursive: true, force: true }); mkdirSync(join(d, 'covers'), { recursive: true }); }
const files = new Set(readdirSync(srcDir).map(f => f.normalize('NFC')));
const catalog = [], index = {}, report = [];
for (const b of src.books) {
  if (b.rights === 'removed') continue; // gỡ hẳn: không có trong danh mục, không xuất toàn văn
  const fname = String(b.file).normalize('NFC');
  const rights = ['approved', 'private'].includes(b.rights) ? b.rights : 'review', published = rights === 'approved';
  const entry = { id: b.id, group: b.group, title: b.title, author: '', rights, available: published };
  if (!files.has(fname)) { report.push(`✗ ${b.id}: không thấy file "${b.file}"`); catalog.push({ ...entry, missing: true }); continue; }
  let ep; try { ep = readEpub(join(srcDir, fname)); } catch (e) { report.push(`✗ ${b.id}: ${e.message}`); catalog.push({ ...entry, missing: true }); continue; }
  const { meta, toc, chapters, anchors, cover } = ep;
  // Nhan đề / tác giả: ưu tiên metadata EPUB; metadata trống hoặc vô nghĩa thì dùng tên trong danh mục nguồn.
  const fileParts = b.title.split(' - '), bad = s => !s || /^(unknown|untitled|không rõ)$/i.test(s.trim());
  const title = b.titleOverride || (bad(meta.title) ? fileParts[0] : meta.title);
  const author = b.authorOverride || (meta.creators.length && !bad(meta.creators[0]) ? meta.creators.join(', ') : fileParts.slice(1).join(' - '));
  const outCh = chapters.map((ch, ci) => {
    const s = segment(ch.blocks), own = toc.find(t => t.path === ch.path && !t.frag);
    const head = ch.blocks.find(x => x[0] === 'h');
    return { t: (own?.title || (head ? head[1].replace(/<[^>]+>/g, '') : '') || `Phần ${ci + 1}`).slice(0, 120), s, b: ch.blocks };
  });
  const tocOut = toc.map(t => { const a = anchors.get(t.path + (t.frag ? '#' + t.frag : '')) || anchors.get(t.path); return a && t.title ? { t: t.title.slice(0, 160), d: Math.max(0, Math.min(4, t.depth - 1)), c: a.c, b: a.b } : null; }).filter(Boolean);
  const chars = outCh.reduce((n, c) => n + c.b.reduce((m, x) => m + x[1].replace(/<[^>]+>/g, '').length, 0), 0);
  const segs = outCh.map(c => c.s.length), segCount = segs.reduce((a, b) => a + b, 0);
  const dir = published ? pubBooks : privBooks;
  let coverName = null; if (cover) { coverName = `${b.id}.${cover.ext}`; writeFileSync(join(dir, 'covers', coverName), cover.buf); }
  const book = { schemaVersion: 1, id: b.id, title, author, language: meta.language || 'vi', publisher: meta.publisher || '', date: meta.date || '', sourceFile: b.file,
    toc: tocOut.length ? tocOut : outCh.map((c, i) => ({ t: c.t, d: 0, c: i, b: 0 })), chapters: outCh };
  writeFileSync(join(dir, `${b.id}.json`), JSON.stringify(book));
  index[b.id] = { segs, published };
  catalog.push({ ...entry, title, author, language: book.language, publisher: book.publisher, /* không đưa dc:description: bộ EPUB này chỉ ghi dòng "Tạo bởi…" của người chuyển đổi */ cover: coverName, chapters: outCh.length, segments: segCount, minutes: Math.max(1, Math.round(chars / 1100)) });
  report.push(`${published ? '●' : '○'} ${b.id}: ${outCh.length} chương · ${segCount} đoạn · ${Math.round(chars / 1000)}k ký tự · mục lục ${tocOut.length}${cover ? ' · có bìa' : ''}${meta.rights ? ' · ©: ' + meta.rights.slice(0, 60) : ''}`);
}
const lib = { schemaVersion: 1, generated: new Date().toISOString(), segmentChars: SEG_MIN, groups: src.groups.filter(g => catalog.some(b => b.group === g.id)) /* nhóm chưa có sách thì ẩn */, books: catalog };
writeFileSync(join(root, 'public', 'config', 'library.json'), JSON.stringify(lib, null, 1) + '\n');
writeFileSync(join(root, 'server', 'library-index.js'), `// Tự sinh bởi tools/build-library.mjs — không sửa tay.\n// segs: số đoạn đọc của từng chương (mã đoạn "<chương>-<đoạn>"); published: toàn văn có trên bản công khai.\nexport const LIBRARY = ${JSON.stringify(index)};\n`);
console.log(report.join('\n'));
const pub = catalog.filter(b => b.available).length;
console.log(`\n${catalog.length} sách · ${pub} công khai toàn văn (rights=approved) · ${catalog.length - pub} chỉ hiện thông tin thư mục`);
