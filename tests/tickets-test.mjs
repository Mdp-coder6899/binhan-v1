// Kiểm thử vé tham quan xe điện: giá theo mốc riêng từng điểm đến (Bảo Tháp 31/12/2026, Sân bay 01/06/2027, giờ VN), giờ làm việc 07:45–16:30, chống gửi lặp, thiếu búp sen, vé đặt trước giữ giá.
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

console.log('2. Đặt chỗ trước');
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

console.log('4. Mỗi điểm đến một mốc: 19/12 cả hai vẫn là đặt trước (Sân bay đến hết 31/05/2027, Bảo Tháp đến hết 30/12/2026)');
clock = VN(2026, 12, 19, 9); let g = await call(A.token, 'GET', 'tickets');
check('19/12: GET báo cả hai nơi 300 · đặt trước, kèm mốc riêng', g.phases?.sanbay?.price === 300 && g.phases.sanbay.phase === 'dattruoc' && g.phases.sanbay.openAt === Date.UTC(2027, 4, 31, 17) && g.phases?.baothap?.price === 300 && g.phases.baothap.openAt === Date.UTC(2026, 11, 30, 17), g.phases);
r = await buy('sanbay');
check('19/12: vé Sân bay vẫn đặt trước 300', r.ok && r.tickets[0].dest === 'sanbay' && r.tickets[0].kind === 'dattruoc' && r.tickets[0].price === 300 && r.balance === 500, r.tickets?.[0]);

console.log('5. Bích Liên Bảo Tháp: chính thức từ 00:00 31/12/2026 (giờ VN)');
clock = TICKETS.dest.baothap.openAt - 1; g = await call(A.token, 'GET', 'tickets'); check('23:59:59 ngày 30/12: Bảo Tháp vẫn 300', g.phases.baothap.price === 300, g.phases);
clock = VN(2026, 12, 31, 8); r = await buy('baothap');
check('31/12: vé Bảo Tháp chính thức 500', r.ok && r.tickets[0].dest === 'baothap' && r.tickets[0].kind === 'chinhthuc' && r.tickets[0].price === 500 && r.balance === 0, r.tickets?.[0]);
g = await call(A.token, 'GET', 'tickets'); check('31/12: Sân bay vẫn đặt trước 300', g.phases.sanbay.price === 300 && g.phases.sanbay.phase === 'dattruoc', g.phases);

console.log('6. Sân bay Long Thành: chính thức từ 00:00 01/06/2027 (giờ VN); vé đã mua giữ hiệu lực');
await grant(800);
clock = TICKETS.openAt - 1; check('23:59:59 ngày 31/05/2027: Sân bay vẫn 300', (await call(A.token, 'GET', 'tickets')).phases.sanbay.price === 300);
clock = VN(2027, 6, 1, 9); r = await buy('sanbay');
check('01/06/2027: vé Sân bay chính thức 500', r.ok && r.tickets[0].dest === 'sanbay' && r.tickets[0].kind === 'chinhthuc' && r.tickets[0].price === 500 && r.balance === 300, r.tickets?.[0]);
check('mọi vé đã mua trước đó vẫn "chưa dùng", giữ giá đã trả, không thu bù', r.tickets.length === 7 && r.tickets.every(x => x.status === 'chua_dung') && r.tickets.filter(x => x.kind === 'dattruoc').length === 5 && r.tickets.filter(x => x.kind === 'dattruoc').every(x => x.price === 300), r.tickets.map(x => x.dest + ':' + x.kind + ':' + x.price));

console.log(`\n${pass} đạt, ${failN} lỗi`);
process.exit(failN ? 1 : 0);
