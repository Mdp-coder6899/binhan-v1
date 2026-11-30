// Kiểm thử vé tham quan xe điện: giá theo mốc 19/12 (giờ VN), giờ làm việc 07:45–16:30, chống gửi lặp, thiếu búp sen, vé đặt trước giữ giá.
// Đồng hồ giả (env.NOW). Chạy: node tests/tickets-test.mjs
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createD1 } from '../server/d1-shim.mjs';
import { handle } from '../server/api.js';
import { TICKETS } from '../public/js/catalog.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const VN = (y, mo, d, h, mi = 0) => Date.UTC(y, mo - 1, d, h - 7, mi); // giờ Việt Nam → ms UTC
let clock = VN(2026, 12, 10, 9);
const env = { DB: createD1(':memory:', join(root, 'migrations')), NOW: () => clock, SALT: 'test' };
let pass = 0, failN = 0, refN = 0;
const ref = () => 've-test-' + (++refN).toString().padStart(4, '0');
function check(name, cond, extra) { if (cond) { pass++; console.log('  ✓', name); } else { failN++; console.log('  ✗', name, extra !== undefined ? JSON.stringify(extra) : ''); } }
async function call(token, method, path, body) {
  const h = { 'content-type': 'application/json', 'cf-connecting-ip': '10.4.0.' + (refN % 250) }; if (token) h.authorization = 'Bearer ' + token;
  const r = await handle(new Request('http://x/api/' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: r.status, ...(await r.json()) };
}
const A = await call(null, 'POST', 'auth/anon', { name: 'Khách Mua Vé', unit: 'Khách' });
const grant = n => env.DB.prepare("INSERT INTO ledger(user_id,kind,amount,ref,created_at) VALUES(?,?,?,?,?)").bind(A.id, 'earn', n, 'seed-' + (++refN), clock).run();
const buy = (dest, r = ref()) => call(A.token, 'POST', 'tickets/buy', { dest, ref: r });
console.log(`Mở bán chính thức ${TICKETS.openText} · đặt trước ${TICKETS.pre} · chính thức ${TICKETS.price} · giờ làm việc ${TICKETS.hoursShort}`);

console.log('1. Đầu vào, thiếu búp sen');
check('điểm đến lạ → 400', (await buy('hanoi')).status === 400);
check('chưa đăng nhập → 401', (await call(null, 'GET', 'tickets')).status === 401);
let r = await buy('sanbay');
check('chưa đủ 300 búp sen → 402, không tạo vé', r.status === 402 && r.error === 'balance', r);
check('không có vé nào', (await call(A.token, 'GET', 'tickets')).tickets.length === 0);

console.log('2. Đặt chỗ trước (trước 19/12)');
await grant(2000);
const r1 = ref(); r = await buy('sanbay', r1);
check('đặt trước vé sân bay: trừ 300, vé "dattruoc", chưa dùng', r.ok && r.balance === 1700 && r.tickets[0].kind === 'dattruoc' && r.tickets[0].price === 300 && r.tickets[0].status === 'chua_dung' && /^VE-/.test(r.ticketId), r);
r = await buy('sanbay', r1);
check('gửi lặp cùng mã: không trừ lần hai, cùng mã vé', r.ok && r.duplicate && r.balance === 1700 && r.tickets.length === 1, r);
r = await buy('baothap');
check('vé Bảo Tháp tách riêng', r.ok && r.tickets.length === 2 && r.tickets[0].dest === 'baothap' && r.balance === 1400, r);
check('XP không giảm khi mua vé', r.earned === 2000);

console.log('3. Giờ làm việc 07:45–16:30 (giờ VN)');
clock = VN(2026, 12, 12, 7, 44); r = await buy('sanbay');
check('07:44 → quầy đóng (409), không trừ, lời nhắn ghi giờ mới', r.status === 409 && r.error === 'closed' && r.message.includes('07:45 đến 16:30') && (await call(A.token, 'GET', 'tickets')).balance === 1400, r);
clock = VN(2026, 12, 12, 7, 45); r = await buy('sanbay');
check('07:45 → bán được', r.ok, r);
clock = VN(2026, 12, 12, 16, 29); r = await buy('sanbay');
check('16:29 → bán được', r.ok, r);
clock = VN(2026, 12, 12, 16, 30); r = await buy('sanbay');
check('16:30 → quầy đóng', r.status === 409, r);
clock = VN(2026, 12, 12, 18, 0); r = await buy('sanbay');
check('18:00 (giờ cũ còn mở) → nay đã đóng', r.status === 409, r);
check('GET tickets báo trạng thái đóng', (await call(A.token, 'GET', 'tickets')).open === false);

console.log('4. Từ 00:00 ngày 19/12 (giờ VN): giá chính thức');
clock = VN(2026, 12, 18, 18, 30); check('18:30 ngày 18/12: vẫn giá đặt trước 300', (await call(A.token, 'GET', 'tickets')).price === 300);
clock = TICKETS.openAt - 1; check('23:59:59 ngày 18/12: vẫn 300', (await call(A.token, 'GET', 'tickets')).price === 300);
clock = VN(2026, 12, 19, 9); r = await buy('baothap');
check('19/12: vé chính thức 500', r.ok && r.tickets[0].kind === 'chinhthuc' && r.tickets[0].price === 500, r.tickets?.[0]);
check('vé đặt trước cũ giữ giá 300, vẫn "chưa dùng", không thu bù', r.tickets.filter(x => x.kind === 'dattruoc').every(x => x.price === 300 && x.status === 'chua_dung') && r.balance === 2000 - 300 * 4 - 500, r.balance);

console.log(`\n${pass} đạt, ${failN} lỗi`);
process.exit(failN ? 1 : 0);
