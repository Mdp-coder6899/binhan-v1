// Kiểm thử thưởng đọc sách Thư Hiên (ACTIONS.doc): start/claim, đủ 20 giây, mỗi đoạn một lần / tài khoản, giới hạn ngày,
// một đoạn đang đọc / tài khoản (máy khác ghi đè), mã sách/đoạn hợp lệ, sách chưa xác nhận quyền chỉ mở khi LIBRARY_PRIVATE.
// Đồng hồ giả (env.NOW). Chạy: node tests/library-test.mjs
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createD1 } from '../server/d1-shim.mjs';
import { handle } from '../server/api.js';
import { ACTIONS } from '../public/js/catalog.js';
import { LIBRARY } from '../server/library-index.js';
import { mergeData } from '../public/js/syncdata.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const VN = (y, mo, d, h, mi = 0, s = 0) => Date.UTC(y, mo - 1, d, h - 7, mi, s);
let clock = VN(2026, 11, 12, 9);
const env = { DB: createD1(':memory:', join(root, 'migrations')), NOW: () => clock, SALT: 'test', LIBRARY_PRIVATE: '1' };
let pass = 0, failN = 0, ipN = 0;
function check(name, cond, extra) { if (cond) { pass++; console.log('  ✓', name); } else { failN++; console.log('  ✗', name, extra !== undefined ? JSON.stringify(extra) : ''); } }
async function call(token, method, path, body) {
  const h = { 'content-type': 'application/json', 'cf-connecting-ip': '10.5.0.' + (++ipN % 250) }; if (token) h.authorization = 'Bearer ' + token;
  const r = await handle(new Request('http://x/api/' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: r.status, ...(await r.json()) };
}
const D = ACTIONS.doc, tick = s => { clock += s * 1000; };
// Sách có nhiều đoạn nhất để đủ đoạn thử giới hạn ngày
const [book, info] = Object.entries(LIBRARY).sort((a, b) => b[1].segs.reduce((x, y) => x + y, 0) - a[1].segs.reduce((x, y) => x + y, 0))[0];
const segs = info.segs.flatMap((n, c) => Array.from({ length: n }, (_, s) => `${c}-${s}`));
console.log(`Sách thử: ${book} (${segs.length} đoạn) · +${D.base}/đoạn · ${D.min} giây · tối đa ${D.daily} đoạn/ngày`);

const A = await call(null, 'POST', 'auth/anon', { name: 'Người Đọc Một', unit: 'Khách' });
const Bu = await call(null, 'POST', 'auth/anon', { name: 'Người Đọc Hai', unit: 'Khách' });
const start = (u, seg, b = book) => call(u.token, 'POST', 'library/start', { book: b, seg });
const claim = (u, seg, b = book) => call(u.token, 'POST', 'library/claim', { book: b, seg });

console.log('1. Đầu vào');
check('chưa đăng nhập → 401', (await call(null, 'POST', 'library/start', { book, seg: '0-0' })).status === 401);
check('sách lạ → 404', (await start(A, '0-0', 'khong-co-sach')).status === 404);
check('"__proto__" không lọt qua → 404', (await start(A, '0-0', '__proto__')).status === 404);
check('mã đoạn sai dạng → 400', (await start(A, 'abc')).status === 400);
check('chương vượt quá → 400', (await start(A, `${info.segs.length}-0`)).status === 400);
check('đoạn vượt quá → 400', (await start(A, `0-${info.segs[0]}`)).status === 400);
let r = await call(A.token, 'GET', 'library/progress?book=' + book);
check('progress ban đầu: chưa có đoạn nào, 0/ngày', r.rewarded.length === 0 && r.today === 0 && r.daily === D.daily && r.per === D.base && r.min === D.min, r);

console.log('2. Đủ thời gian mới thưởng');
check('claim khi chưa start → 409', (await claim(A, segs[0])).status === 409);
r = await start(A, segs[0]); check('start → ok', r.ok, r);
tick(D.min - 3); r = await claim(A, segs[0]); check(`sau ${D.min - 3} giây → 400 too_fast`, r.status === 400 && r.error === 'too_fast', r);
tick(3); r = await claim(A, segs[0]); check(`đủ ${D.min} giây → +${D.base}`, r.amount === D.base && r.balance === D.base && r.today === 1, r);
r = await claim(A, segs[0]); check('claim lại cùng đoạn → 0 (already)', r.amount === 0 && r.reason === 'already' && r.balance === D.base, r);
r = await start(A, segs[0]); check('start đoạn đã thưởng → rewarded', r.rewarded === true, r);
tick(30); r = await claim(A, segs[0]); check('đọc lại đoạn cũ không cộng thêm', r.amount === 0 && r.balance === D.base, r);

console.log('3. Một đoạn đang đọc / tài khoản (nhiều thiết bị)');
await start(A, segs[1]); tick(10); await start(A, segs[2]); tick(D.min);
r = await claim(A, segs[1]); check('đoạn bị máy khác ghi đè → 409', r.status === 409, r);
r = await claim(A, segs[2]); check('đoạn đang mở → được thưởng', r.amount === D.base, r);
r = await claim(A, segs[2]); check('claim xong đóng phiên; gửi lại → already', r.reason === 'already');
await start(Bu, segs[1]); tick(D.min); r = await claim(Bu, segs[1]);
check('tài khoản khác đọc cùng đoạn vẫn được thưởng riêng', r.amount === D.base, r);

console.log('4. Giới hạn ngày');
let got = 2;
for (let i = 3; got < D.daily + 2 && i < segs.length; i++) { const s = await start(A, segs[i]); if (s.capped) break; tick(D.min); const c = await claim(A, segs[i]); if (c.amount > 0) got++; }
check(`tối đa ${D.daily} đoạn có thưởng / ngày`, got === D.daily, got);
r = await start(A, segs[D.daily + 5]); check('đã đủ → start trả capped', r.capped === true, r);
r = await call(A.token, 'GET', 'library/progress?book=' + book);
check(`progress: ${D.daily} đoạn, today=${D.daily}`, r.rewarded.length === D.daily && r.today === D.daily, { n: r.rewarded.length, today: r.today });
check('số dư = daily × base', (await call(A.token, 'GET', 'me')).balance === D.daily * D.base);
clock = VN(2026, 11, 13, 0, 0, 5);
r = await start(A, segs[D.daily + 5]); tick(D.min); r = await claim(A, segs[D.daily + 5]);
check('sang ngày mới (giờ VN) đọc tiếp được thưởng', r.amount === D.base && r.today === 1, r);

console.log('5. Sách chưa xác nhận quyền');
const unpub = Object.entries(LIBRARY).find(([, v]) => !v.published)?.[0];
if (unpub) {
  delete env.LIBRARY_PRIVATE;
  check('bản công khai: sách chưa xác nhận → 404', (await start(A, '0-0', unpub)).status === 404);
  check('bản công khai: progress → 404', (await call(A.token, 'GET', 'library/progress?book=' + unpub)).status === 404);
  env.LIBRARY_PRIVATE = '1';
} else console.log('  (tất cả sách đã xác nhận quyền, bỏ qua)');

console.log('6. Đồng bộ tiến độ đọc giữa thiết bị');
const m = mergeData({ libRead: { a: { c: 1, b: 2, at: 100, marks: '1.2' } }, libPrefs: { fs: 20 } }, { libRead: { a: { c: 5, b: 0, at: 200, marks: '3.4' }, b: { c: 0, b: 1, at: 50 } }, libPrefs: { fs: 17 } });
check('tiến độ lấy bản mới hơn, gộp đánh dấu, giữ sách chỉ có ở máy kia', m.libRead.a.c === 5 && m.libRead.a.marks.split(',').sort().join() === '1.2,3.4' && m.libRead.b.b === 1, m.libRead);
check('cài đặt trang đọc: bản chính thắng', m.libPrefs.fs === 20);

console.log(`\n${pass} đạt, ${failN} lỗi`);
process.exit(failN ? 1 : 0);
