// Kiểm thử "Mở sách từ máy của bạn": đọc EPUB / MOBI ngay trên máy, chống mã độc trong file, file hỏng, sách khóa,
// lưu tiến độ tại máy và không lọt vào gói đồng bộ. Chạy: node tests/ebook-test.mjs
import { deflateRawSync } from 'node:zlib';
import { parseEbook, bookId, inflateRaw, htmlBlocks } from '../public/js/ebook.js';
import { createMyBooks, MAX_BOOKS } from '../public/js/mybooks.js';
import { pickSync } from '../public/js/syncdata.js';

let pass = 0, failN = 0;
const check = (name, cond, extra) => { if (cond) { pass++; console.log('  ✓', name); } else { failN++; console.log('  ✗', name, extra !== undefined ? JSON.stringify(extra).slice(0, 300) : ''); } };
const err = f => { try { f(); return ''; } catch (e) { return e.message; } };
const u8 = b => new Uint8Array(b.buffer, b.byteOffset, b.length);
function zip(files) {
  const parts = [], cd = []; let off = 0;
  for (const [name, data, store] of files) {
    const n = Buffer.from(name), raw = Buffer.from(data), c = store ? raw : deflateRawSync(raw), h = Buffer.alloc(30), e = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(store ? 0 : 8, 8); h.writeUInt32LE(c.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26);
    e.writeUInt32LE(0x02014b50, 0); e.writeUInt16LE(store ? 0 : 8, 10); e.writeUInt32LE(c.length, 20); e.writeUInt32LE(raw.length, 24); e.writeUInt16LE(n.length, 28); e.writeUInt32LE(off, 42);
    parts.push(h, n, c); cd.push(e, n); off += 30 + n.length + c.length;
  }
  const cdb = Buffer.concat(cd), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cdb.length, 12); end.writeUInt32LE(off, 16);
  return u8(Buffer.concat([...parts, cdb, end]));
}
const long = 'Một câu chuyện phá án nhẹ nhàng trong ngôi làng ven sông, nơi ai cũng quý trọng sự thật. '.repeat(12);
const epub = (body1, extra = [], title = 'Vụ án ở <Làng> Trúc') => zip([
  ['mimetype', 'application/epub+zip', true],
  ['META-INF/container.xml', '<container><rootfiles><rootfile full-path="OEBPS/c.opf" media-type="x"/></rootfiles></container>'],
  ['OEBPS/c.opf', `<package><metadata><dc:title>${title.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</dc:title><dc:creator>Tác Giả Thử</dc:creator></metadata><manifest><item id="a" href="t/a.xhtml" media-type="application/xhtml+xml"/><item id="b" href="t/b%20c.xhtml" media-type="application/xhtml+xml"/><item id="n" href="toc.ncx" media-type="application/x-dtbncx+xml"/></manifest><spine toc="n"><itemref idref="a"/><itemref idref="b"/></spine></package>`],
  ['OEBPS/toc.ncx', '<ncx><navMap><navPoint><navLabel><text>Chương Một</text></navLabel><content src="t/a.xhtml"/></navPoint><navPoint><navLabel><text>Chương Hai</text></navLabel><content src="t/b%20c.xhtml#s2"/></navPoint></navMap></ncx>'],
  ['OEBPS/t/a.xhtml', `<html><head><title>x</title></head><body>${body1}</body></html>`],
  ['OEBPS/t/b c.xhtml', `<html><body><p>${long}</p><p id="s2"><b>Đậm</b> và <i>nghiêng</i>. ${long}</p></body></html>`], ...extra]);

console.log('1. EPUB');
const B = parseEbook(epub(`<h1>Chương Một</h1><p>${long}</p>`));
check('nhan đề, tác giả, số chương', B.title === 'Vụ án ở <Làng> Trúc' && B.author === 'Tác Giả Thử' && B.chapters.length === 2, B);
check('mục lục trỏ đúng chương và đúng đoạn', B.toc.length === 2 && B.toc[1].c === 1 && B.toc[1].b === 1 && B.chapters[0].t === 'Chương Một', B.toc);
check('giữ chữ đậm, nghiêng', /<b>Đậm<\/b> và <i>nghiêng<\/i>/.test(B.chapters[1].b[1][1]));
check('có mốc đoạn đọc như sách Thư Hiên', B.chapters.every(c => c.s[0] === 0 && c.s.every((x, i) => !i || x > c.s[i - 1])));

console.log('2. Mã độc trong file');
const evil = parseEbook(epub(`<p onclick="alert(1)">${long}</p><script>alert(1)</script><img src=x onerror=alert(1)><svg onload=alert(1)><a href="javascript:alert(1)">bấm</a></svg><p>&lt;img src=x onerror=alert(1)&gt; &#60;script&#62;</p><iframe src="//x"></iframe><p><b style="x" onmouseover=a()>đậm</b><<script>x</p><p>a < b > c</p>`, [], '<img src=x onerror=alert(1)>'));
const all = evil.chapters.flatMap(c => c.b.map(x => x[1])).join('\n');
const STRANGE = /<(?!\/?(?:b|i|sup|sub)>|br>)/;
check('chỉ còn thẻ b, i, sup, sub, br không thuộc tính', !STRANGE.test(all), all.slice(0, 300));
check('chữ giống thẻ được thoát', all.includes('&lt;img src=x onerror=alert(1)&gt;') && all.includes('&lt;script&gt;'));
check('không còn script / iframe / svg', !/<script|<iframe|<svg|javascript:/i.test(all));
check('thẻ lồng rất sâu không làm treo', htmlBlocks('<div>'.repeat(20000) + '<b>'.repeat(5000) + 'chữ' + '</div>'.repeat(20000)).blocks.length === 1);

console.log('3. File hỏng, khóa, quá lớn');
const good = epub(`<p>${long}</p>`); let crash = [];
for (let i = 0; i < 400; i++) { const x = good.slice(); for (let k = 0; k < 6; k++) x[(i * 7919 + k * 104729) % x.length] ^= 1 << (i + k) % 8; try { parseEbook(x); } catch (e) { if (e.constructor !== Error) crash.push(e.constructor.name + ': ' + e.message); } }
for (let n = 0; n < good.length; n += 37) try { parseEbook(good.slice(0, n)); } catch (e) { if (e.constructor !== Error) crash.push(e.message); }
check('file lật bit / cụt đuôi chỉ báo lỗi gọn, không sập', crash.length === 0, crash.slice(0, 3));
const withEnc = alg => epub(`<p>${long}</p>`, [['META-INF/encryption.xml', `<e><EncryptionMethod Algorithm="${alg}"/></e>`]]);
check('sách khóa DRM bị từ chối rõ ràng', /khóa bản quyền/.test(err(() => parseEbook(withEnc('http://www.w3.org/2001/04/xmlenc#aes128-cbc')))));
check('làm mờ phông chữ (không phải khóa sách) vẫn mở', parseEbook(withEnc('http://www.idpf.org/2008/obfuscation')).chapters.length === 2 && parseEbook(withEnc('http://ns.adobe.com/pdf/enc#RC')).chapters.length === 2);
check('bom nén bị chặn', /quá lớn/.test(err(() => inflateRaw(u8(deflateRawSync(Buffer.alloc(30e6)))))));
const rnd = Buffer.from(Array.from({ length: 90000 }, (_, i) => ((i * i * 31 + (i >> 3)) & (i % 7 ? 63 : 255))));
check('giải nén khớp zlib ở mọi mức nén', [0, 1, 6, 9].every(l => Buffer.compare(Buffer.from(inflateRaw(u8(deflateRawSync(rnd, { level: l })))), rnd) === 0));
check('file lạ bị từ chối', /EPUB, MOBI hoặc PDF/.test(err(() => parseEbook(u8(Buffer.from('%XYZ-1.7 ' + 'x'.repeat(300)))))));
check('file trống bị từ chối', /hỏng/.test(err(() => parseEbook(new Uint8Array(0)))));

console.log('4. MOBI');
function mobi({ crypt = 0, comp = 1, ver = 6 } = {}) {
  const text = Buffer.from(`<html><body><p>${long}</p><mbp:pagebreak/><h2>Chương Hai</h2><p onclick=x>${long}<script>alert(1)</script></p></body></html>`), name = Buffer.from('Sách Thử'), r0 = Buffer.alloc(248 + name.length);
  r0.writeUInt16BE(comp, 0); r0.writeUInt32BE(text.length, 4); r0.writeUInt16BE(1, 8); r0.writeUInt16BE(4096, 10); r0.writeUInt16BE(crypt, 12); r0.write('MOBI', 16); r0.writeUInt32BE(232, 20); r0.writeUInt32BE(65001, 28); r0.writeUInt32BE(ver, 36); r0.writeUInt32BE(248, 84); r0.writeUInt32BE(name.length, 88); name.copy(r0, 248);
  const h = Buffer.alloc(94); h.write('BOOKMOBI', 60); h.writeUInt16BE(2, 76); h.writeUInt32BE(94, 78); h.writeUInt32BE(94 + r0.length, 86);
  return u8(Buffer.concat([h, r0, text]));
}
const M = parseEbook(mobi());
check('nhan đề, tách chương, chữ Việt, bỏ script', M.title === 'Sách Thử' && M.chapters.length === 2 && M.chapters[1].t === 'Chương Hai' && M.chapters[0].b[0][1].includes('ngôi làng ven sông') && !JSON.stringify(M).includes('alert'), M.chapters.map(c => c.t));
check('khóa DRM / kiểu nén lạ / KF8 đều báo rõ', /khóa bản quyền/.test(err(() => parseEbook(mobi({ crypt: 2 })))) && /EPUB/.test(err(() => parseEbook(mobi({ comp: 17480 })))) && /EPUB/.test(err(() => parseEbook(mobi({ ver: 8 })))));
crash = []; const gm = mobi(); for (let i = 0; i < 400; i++) { const x = gm.slice(); for (let k = 0; k < 5; k++) x[(i * 31 + k * 17) % 340] ^= 1 << (i + k) % 8; try { parseEbook(x); } catch (e) { if (e.constructor !== Error) crash.push(e.constructor.name + ': ' + e.message); } }
check('MOBI hỏng đầu file chỉ báo lỗi gọn', crash.length === 0, crash.slice(0, 3));

console.log('5. Lưu trên máy, không đồng bộ');
const file = (u, name) => ({ name, arrayBuffer: async () => u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) });
const my = createMyBooks(undefined), r = await my.add(file(good, 'a.epub'));
check('không có IndexedDB vẫn đọc được trong phiên', r.saved === false && (await my.get(r.meta.id)).chapters.length === 2 && !my.persistent());
check('mã sách theo nội dung file', bookId(good) === r.meta.id && bookId(epub(`<p>${long}!</p>`)) !== r.meta.id && r.meta.id.startsWith('may-'));
my.setProgress(r.meta.id, { c: 1, b: 0, pct: .5, at: 5, marks: '1.0' }); await my.add(file(good, 'doi-ten.epub'));
check('mở lại cùng file giữ nguyên tiến độ, không nhân đôi', my.progress(r.meta.id).c === 1 && my.all().length === 1);
const two = await my.add(file(epub(`<p>${long}</p>`, [], 'Sách hai'), 'b.epub'));
check('mở thêm cuốn khác, cuốn cũ vẫn đọc được', (await my.get(r.meta.id)).title === B.title && my.all().length === 2);
check('gói đồng bộ không chứa sách trên máy', !JSON.stringify(pickSync({ libRead: { 'phat-luc': { c: 1, at: 1 } } })).includes('may-'));
for (let i = 0; i < MAX_BOOKS + 3; i++) await my.add(file(epub(`<p>${long}</p>`, [], 'Cuốn ' + i), i + '.epub'));
check(`giữ tối đa ${MAX_BOOKS} cuốn`, my.all().length === MAX_BOOKS, my.all().length);
const lastId = my.all()[0].id; await my.remove(lastId); check('gỡ sách', !my.has(lastId) && my.all().length === MAX_BOOKS - 1);

console.log(`\n${pass} đạt, ${failN} lỗi`); process.exit(failN ? 1 : 0);
