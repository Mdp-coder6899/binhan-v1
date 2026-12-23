// Kiểm thử phần tách chữ PDF (js/pdftext.js) và cất PDF trên máy (js/mybooks.js). Phần vẽ trang cần trình duyệt, không kiểm ở đây.
// Chạy: node tests/pdf-test.mjs
import { toLines, dropRunning, toBlocks, toParts, textKind, badText, pdfTitle } from '../public/js/pdftext.js';
import { createMyBooks } from '../public/js/mybooks.js';

let pass = 0, failN = 0;
const check = (name, cond, extra) => { if (cond) { pass++; console.log('  ✓', name); } else { failN++; console.log('  ✗', name, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : ''); } };
const it = (str, x, y, size = 12, w = str.length * size * .5) => ({ str, transform: [size, 0, 0, size, x, y], width: w, height: size });
const VN = 'Ngày xưa ở một ngôi làng nhỏ ven sông có cụ già sống rất hiền hòa với mọi người';

console.log('1. Ghép dòng');
let L = toLines([it('sông', 100, 700), it('Bến', 72, 700, 12, 22), it('Dòng hai', 72, 684)]);
check('sắp theo trang từ trên xuống, trái sang phải, có dấu cách', L.length === 2 && L[0].text === 'Bến sông' && L[1].text === 'Dòng hai', L);
check('mảnh liền nhau không bị chèn dấu cách', toLines([it('phá', 72, 700, 12, 18), it('p', 90, 700)])[0].text === 'pháp');
check('dấu tiếng Việt tách rời được ghép chuẩn', toLines([it('Tiếng Việt', 72, 700)])[0].text === 'Tiếng Việt');
check('bỏ chữ xoay dọc và mảnh hỏng', toLines([{ str: 'dọc', transform: [0, 12, -12, 0, 10, 10] }, { str: 'x' }, { str: 5, transform: [] }, { str: 'NaN', transform: [1, 0, 0, 1, NaN, 2] }]).length === 0);

console.log('2. Đầu trang, chân trang');
const page = n => toLines([it('PHẬT HỌC CƠ BẢN', 72, 800, 9), it(`${VN} trang ${n}`, 72, 760), it('Nội dung riêng của trang này', 72, 744), it(`- ${n} -`, 290, 40, 9)]);
const run = dropRunning([1, 2, 3, 4, 5].map(page));
check('bỏ tiêu đề lặp và số trang, giữ nội dung', run.every(p => p.length === 2 && p[0].text.startsWith('Ngày xưa')), run[0]);
check('thơ, danh sách lặp mẫu ở mép trang không bị mất', dropRunning([1, 2, 3, 4].map(n => toLines([it('Câu ' + n + ' trong bài', 72, 760), it('Câu tiếp ' + n, 72, 744)]))).every(p => p.length === 2));
check('không bỏ dòng chỉ xuất hiện một lần', dropRunning([page(1)])[0].some(l => l.text === 'PHẬT HỌC CƠ BẢN'));

console.log('3. Dựng đoạn');
const W = 400, row = (s, y, x = 72, size = 12, w = W) => it(s, x, y, size, w);
let B = toBlocks([toLines([row('Chương 1 Bến nước', 780, 150, 18, 160), row(VN, 740), row(VN, 724), row('và kết thúc đoạn một.', 708, 72, 12, 130), row(VN, 692, 92), row('hết đoạn hai.', 676, 72, 12, 90)]), toLines([row(VN + ' <b>', 740), row('xong.', 724, 72, 12, 40)])]);
check('tiêu đề, hai đoạn, đoạn trang sau', B.blocks.length === 4 && B.blocks[0][0] === 'h' && B.blocks[1][1].endsWith('đoạn một.') && B.blocks[2][1].endsWith('hết đoạn hai.'), B.blocks.map(b => [b[0], b[1].slice(-30)]));
check('ghi đúng trang của từng đoạn', B.pageOf.join() === '1,1,1,2', B.pageOf);
check('chữ trong PDF luôn được thoát HTML', B.blocks[3][1].includes('&lt;b&gt;') && !/<[a-z]/i.test(B.blocks.map(b => b[1]).join('')));
B = toBlocks([toLines([row(VN, 740), row(VN, 724)]), toLines([row('nối tiếp sang trang sau.', 740, 72, 12, 150)])]);
check('đoạn vắt qua trang được nối liền', B.blocks.length === 1 && B.pageOf[0] === 1, B.blocks.length);
B = toBlocks([toLines([row('a computer is a won-', 740), row('derful thing', 724, 72, 12, 80)])]); check('bỏ gạch ngắt từ cuối dòng', B.blocks[0][1] === 'a computer is a wonderful thing', B.blocks);
B = toBlocks([toLines([row('Dưới đây là:', 740, 72, 12, 80), row('• Ý thứ nhất', 724, 80, 12, 80), row('• Ý thứ hai', 708, 80, 12, 80)])]); check('danh sách gạch đầu dòng', B.blocks.filter(b => b[0] === 'l').length === 2 && B.blocks[1][1] === 'Ý thứ nhất', B.blocks);
check('trang trống không lỗi', toBlocks([[], []]).blocks.length === 0 && toBlocks([]).blocks.length === 0);

console.log('4. Nhận biết loại PDF');
check('PDF có chữ', textKind([VN.repeat(3), VN.repeat(3), '']) === 'ok');
check('PDF bản chụp', textKind(['', ' ', '12', '']) === 'none' && textKind([]) === 'none');
check('phông TCVN3 cũ', badText('§¹o PhËt lµ ®¹o cña trÝ tuÖ vµ tõ bi, ng­êi häc PhËt cÇn hiÓu râ lÏ nh©n qu¶ ®Ó sèng an l¹c trong hiÖn t¹i. '.repeat(3)));
check('phông VNI cũ', badText('Ñaïo Phaät laø ñaïo cuûa trí tueä vaø töø bi, ngöôøi hoïc Phaät caàn hieåu roõ leõ nhaân quaû ñeå soáng an laïc. '.repeat(3)));
check('ký tự vùng riêng / hỏng', badText('abc��'.repeat(30)));
check('không nhầm tiếng Việt, tiếng Anh, tiếng Pháp, chữ Hán', [VN, 'The quick brown fox jumps over the lazy dog near the river bank', 'Le garçon a été très élégant et généreux à la fête de Noël où', '佛教大觀般若波羅蜜多心經觀自在菩薩行深'].every(t => !badText(t.repeat(6))));

console.log('5. Chia phần, nhan đề');
const bl = Array.from({ length: 100 }, (_, i) => ['p', 'đoạn ' + (i + 1)]), po = bl.map((_, i) => i + 1);
let P = toParts(bl, po, [], 100); check('không mục lục: mỗi 12 trang, đủ khối', P.length === 9 && P.reduce((n, x) => n + x.b.length, 0) === 100 && P[0].t === 'Trang 1–12', P.map(x => x.t));
P = toParts(bl, po, [{ title: 'Một', page: 5, depth: 0 }, { title: 'Hai', page: 30, depth: 0 }, { title: 'Ba', page: 60, depth: 0 }, { title: 'Bốn', page: 80, depth: 0 }, { title: 'sai', page: 900, depth: 0 }], 100);
check('theo mục lục, giữ phần mở đầu', P.map(x => x.t).join() === 'Phần mở đầu,Một,Hai,Ba,Bốn' && P[0].b.length === 4, P.map(x => [x.t, x.b.length]));
P = toParts(bl, po, [{ title: 'Tập I', page: 1, depth: 0 }, { title: 'Tập II', page: 51, depth: 0 }, ...[1, 20, 51, 75].map((p, i) => ({ title: 'Bài ' + (i + 1), page: p, depth: 1 }))], 100);
check('sách dài dùng mục lục sâu hơn', P.length === 4 && P[1].t === 'Bài 2', P.map(x => x.t));
P = toParts(bl, po, [{ title: 'A', page: 1, depth: 0 }, { title: 'B', page: 98, depth: 0 }], 100); check('phần quá dài được chia tiếp, không mất khối', P.length >= 5 && P[1].t === 'A (tiếp)' && P.reduce((n, x) => n + x.b.length, 0) === 100, P.map(x => [x.t, x.b.length]));
check('nhan đề rác thì dùng tên file', ['', 'Microsoft Word - luan van.doc', 'untitled', 'abc.docx', null].every(t => pdfTitle(t, 'Phat_hoc_co_ban.pdf') === 'Phat hoc co ban') && pdfTitle('Đường xưa mây trắng', 'a.pdf') === 'Đường xưa mây trắng');

console.log('6. Cất PDF trên máy');
const pdf = new TextEncoder().encode('%PDF-1.7\n' + 'x'.repeat(500)), f = (u, name) => ({ name, arrayBuffer: async () => u.slice().buffer });
let called = 0; const my = createMyBooks(undefined, async (u, n) => { called++; return { title: n, author: '', pages: 9, text: 'none', cover: null }; });
const r = await my.add(f(pdf, 'sách.pdf')), b = await my.get(r.meta.id);
check('nhận ra PDF, giữ nguyên file', called === 1 && r.meta.kind === 'pdf' && r.meta.pages === 9 && b.kind === 'pdf' && Buffer.compare(Buffer.from(b.data), Buffer.from(pdf)) === 0);
my.setProgress(r.meta.id, { p: 4, marks: '2,4' }); await my.add(f(pdf, 'doi-ten.pdf')); check('mở lại giữ trang và đánh dấu', my.progress(r.meta.id).p === 4 && my.all().length === 1);
const bad = createMyBooks(undefined, async () => { throw new Error('PDF có mật khẩu nên không mở được ở đây'); });
check('PDF khóa: báo lỗi, không lưu rác', await bad.add(f(pdf, 'x.pdf')).then(() => false, e => /mật khẩu/.test(e.message)) && bad.all().length === 0);
const lead = new Uint8Array(600 + 20); lead.set(new TextEncoder().encode('﻿\n\n'), 0); lead.set(pdf.slice(0, 600), 8); check('PDF có vài byte thừa đầu file vẫn nhận', (await my.add(f(lead, 'y.pdf'))).meta.kind === 'pdf');

console.log(`\n${pass} đạt, ${failN} lỗi`); process.exit(failN ? 1 : 0);
