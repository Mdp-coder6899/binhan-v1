// Kiểm thử thuyền vòng quanh chùa (BOAT.modes): khách chọn chuyến 4 khách · 2–3 khách · một mình; giữ đúng giá loại chuyến,
// chờ đủ khách mới chạy, quá hạn chờ tự hủy hoàn đủ, rời chuyến hoàn đủ, kêu gọi lên kênh Cộng đồng, phiên bắt đầu đúng giờ khởi hành,
// 3 lượt có thưởng/ngày, chuyến cũ (trước 0013) vẫn chốt/hoàn đúng. Chạy: node tests/boat-test.mjs
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createD1 } from '../server/d1-shim.mjs';
import { handle } from '../server/api.js';
import { ACTIONS, BOAT } from '../public/js/catalog.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let clock = Date.UTC(2026, 10, 11, 3, 0, 0);
const env = { DB: createD1(':memory:', join(root, 'migrations')), NOW: () => clock, SALT: 'test' };
const tick = s => { clock += s * 1000; };
let pass = 0, failN = 0, refN = 0, ipN = 0;
const ref = () => 'boat-test-' + (++refN).toString().padStart(4, '0');
function check(name, cond, extra) { if (cond) { pass++; console.log('  ✓', name); } else { failN++; console.log('  ✗', name, extra !== undefined ? JSON.stringify(extra) : ''); } }
async function call(token, method, path, body) {
  const h = { 'content-type': 'application/json', 'cf-connecting-ip': '10.3.0.' + (++ipN % 250) }; if (token) h.authorization = 'Bearer ' + token;
  const r = await handle(new Request('http://x/api/' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: r.status, ...(await r.json()) };
}
async function user(name, coins = 1000) { const u = await call(null, 'POST', 'auth/anon', { name, unit: 'Khách' }); await env.DB.prepare("INSERT INTO ledger(user_id,kind,amount,ref,created_at) VALUES(?,?,?,?,?)").bind(u.id, 'earn', coins, 'seed-' + u.id, clock).run(); return u; }
const join_ = (u, mode) => call(u.token, 'POST', 'boat/join', { ref: ref(), mode });
const view = u => call(u.token, 'GET', 'boat/trip');
const bal = async u => (await call(u.token, 'GET', 'me')).balance;
const L = ACTIONS.thuyenvong, M = BOAT.modes;
console.log(`Loại chuyến ${Object.entries(M).map(([k, m]) => `${k}:${m.fare}🪷/${m.need}–${m.max}`).join(' · ')} · chờ tối đa ${BOAT.groupWaitSeconds}s · kêu gọi sau ${BOAT.callAfterSeconds}s · +${L.base} · ${L.daily} lượt/ngày`);

console.log('1. Đầu vào, đi một mình');
const poor = await user('Thuyền Ít Sen', 100);
check('thiếu loại chuyến → 400', (await call(poor.token, 'POST', 'boat/join', { ref: ref() })).status === 400);
check('đi một mình cần 150, có 100 → 402', (await join_(poor, 'mot')).status === 402);
check('402 không để lại chuyến rỗng', !(await view(poor)).mine && (await env.DB.prepare('SELECT COUNT(*) AS c FROM boat_trips').first()).c === 0);
check('không mở phiên thường cho thuyền vòng', (await call(poor.token, 'POST', 'session/start', { action: 'thuyenvong' })).status === 400);
const A = await user('Thuyền Một');
let r = await join_(A, 'mot');
check('đi một mình: giữ 150, chạy sau 6 giây', r.mine && !r.mine.waiting && r.balance === 850 && r.mine.departAt === clock + BOAT.fullDepartSeconds * 1000 && r.mine.price === 150, r.mine);
check('đăng ký lặp: không giữ thêm', (await join_(A, 'nhom4')).balance === 850);
tick(7); r = await view(A);
check('khởi hành: giá 150, không hoàn, có mã phiên', r.mine?.departed && r.mine.price === 150 && r.balance === 850 && !!r.mine.sid, r.mine);
const sidA = r.mine.sid;
tick(100); r = await call(A.token, 'POST', 'session/finish', { sid: sidA });
check('về bến sớm (100 giây) → không thưởng', r.status === 400 && r.error === 'too_fast', r);
tick(75); r = await call(A.token, 'POST', 'session/finish', { sid: sidA });
check(`đi đủ ${L.min} giây từ giờ khởi hành → +${L.base}`, r.amount === L.base && r.balance === 880, r);

console.log('2. Chuyến 4 khách: chờ đủ 4, kêu gọi cộng đồng');
const G = await Promise.all(['Bốn Một', 'Bốn Hai', 'Bốn Ba', 'Bốn Tư', 'Bốn Năm'].map(n => user(n)));
r = await join_(G[0], 'nhom4');
check('người đầu: giữ 20, chuyến đang chờ, chưa có giờ chạy', r.mine.waiting && r.mine.departAt === null && r.mine.waitUntil === clock + BOAT.groupWaitSeconds * 1000 && r.balance === 980 && r.mine.need === 4, r.mine);
const v0 = await view(poor);
check('người khác thấy chuyến 4 khách đang chờ 1/4', v0.opens.nhom4?.count === 1 && v0.opens.nhom4.riders[0].name === 'Bốn Một' && !v0.opens.nhom2, v0.opens);
r = await call(G[0].token, 'POST', 'boat/call');
check(`kêu gọi trước ${BOAT.callAfterSeconds} giây → 429`, r.status === 429 && r.error === 'early', r);
tick(BOAT.callAfterSeconds); r = await call(G[0].token, 'POST', 'boat/call');
check('kêu gọi: đăng 1 tin lên kênh Cộng đồng', r.status === 200 && !!r.messageId && !!r.mine.calledAt, r);
const msgs = (await call(poor.token, 'GET', 'chat/community')).messages;
check('tin kêu gọi có loại chuyến, số khách, giá', msgs.some(m => m.text.includes('4 khách') && m.text.includes('1/4') && m.text.includes('20 búp sen')), msgs.map(m => m.text));
await join_(G[1], 'nhom4'); tick(10);
check('khách khác kêu gọi lại ngay → 429 (mỗi chuyến 1 lần / 3 phút)', (await call(G[1].token, 'POST', 'boat/call')).status === 429);
r = await join_(G[2], 'nhom4');
check('3/4: vẫn chờ', r.mine.waiting && r.mine.count === 3 && r.mine.price === 20, r.mine);
r = await join_(G[3], 'nhom4');
check(`đủ 4: chạy sau ${BOAT.fullDepartSeconds} giây, ghế 0–3`, !r.mine.waiting && r.mine.departAt === clock + BOAT.fullDepartSeconds * 1000 && r.mine.riders.map(x => x.seat).join() === '0,1,2,3', r.mine);
check('kêu gọi khi chuyến đã đủ → 409', (await call(G[3].token, 'POST', 'boat/call')).status === 409);
r = await join_(G[4], 'nhom4');
check('người thứ 5 sang chuyến 4 khách mới', r.mine.id !== (await view(G[0])).mine.id && r.mine.count === 1 && r.mine.waiting, r.mine);
tick(7); r = await view(G[1]);
check('khởi hành 4 người: mỗi người chỉ mất 20', r.mine.departed && r.mine.price === 20 && r.balance === 980, r.mine);
const all = await Promise.all(G.slice(0, 4).map(view));
check('phiên riêng từng người', all.every(v => v.balance === 980) && new Set(all.map(v => v.mine.sid)).size === 4, all.map(v => v.balance));

console.log('3. Quá hạn chờ: tự hủy, hoàn đủ');
tick(BOAT.groupWaitSeconds); r = await view(G[4]);
check('người thứ 5 chờ quá hạn: chuyến hủy, hoàn 20', !r.mine && r.balance === 1000, r);
check('không còn chuyến 4 khách đang chờ', !r.opens.nhom4);

console.log('4. Chuyến 2–3 khách, rời chuyến');
const B = await user('Đôi Một'), C = await user('Đôi Hai'), D = await user('Đôi Ba'), E = await user('Đôi Bốn');
r = await join_(B, 'nhom2');
check('1/2: chờ, giữ 50', r.mine.waiting && r.balance === 950 && r.mine.need === 2 && r.mine.max === 3, r.mine);
r = await join_(C, 'nhom2');
check(`đủ 2: đếm ngược ${M.nhom2.fillSeconds} giây chờ người thứ 3`, !r.mine.waiting && r.mine.departAt === clock + M.nhom2.fillSeconds * 1000 && r.mine.count === 2, r.mine);
r = await call(C.token, 'POST', 'boat/leave');
check('rời chuyến trước giờ chạy: hoàn đủ 50', r.status === 200 && r.refunded === 50 && (await bal(C)) === 1000 && !r.mine, r);
r = await view(B);
check('còn 1 người: chuyến trở lại chờ', r.mine.waiting && r.mine.count === 1 && r.mine.departAt === null, r.mine);
await join_(C, 'nhom2'); tick(5); r = await join_(D, 'nhom2');
check(`đủ 3: chạy sau ${BOAT.fullDepartSeconds} giây`, r.mine.count === 3 && r.mine.departAt === clock + BOAT.fullDepartSeconds * 1000, r.mine);
r = await join_(E, 'nhom2');
check('người thứ 4 sang chuyến 2–3 khách mới', r.mine.count === 1 && r.mine.waiting, r.mine);
tick(7); r = await view(B);
check('khởi hành 3 người: giá 50, không hoàn chênh', r.mine.price === 50 && r.balance === 950, r.mine);
check('rời sau khi khởi hành → 409', (await call(D.token, 'POST', 'boat/leave')).status === 409);
check('cả 3 người đều mất 50', (await bal(C)) === 950 && (await bal(D)) === 950);
r = await call(E.token, 'POST', 'boat/leave');
check('rời chuyến đang chờ: hoàn 50, xóa chuyến rỗng', r.refunded === 50 && !r.opens.nhom2 && (await bal(E)) === 1000, r.opens);

console.log('5. Chuyến cũ (trước 0013, mode NULL) vẫn chốt đúng');
const O1 = await user('Cũ Một'), O2 = await user('Cũ Hai');
await env.DB.prepare('INSERT INTO boat_trips(id,created_at,depart_at) VALUES(?,?,?)').bind('OLDTRIP00001', clock, clock + 30000).run();
for (const [i, u] of [O1, O2].entries()) await env.DB.batch([
  env.DB.prepare("INSERT INTO ledger(user_id,kind,action,amount,ref,created_at) VALUES(?,'boat','thuyenvong',?,?,?)").bind(u.id, -BOAT.hold, 'boat:old-' + i, clock),
  env.DB.prepare('INSERT INTO boat_riders(trip_id,user_id,seat,name,ref,joined_at) VALUES(?,?,?,?,?,?)').bind('OLDTRIP00001', u.id, i, 'Cũ', 'boat:old-' + i, clock)]);
tick(31); r = await view(O1);
check('chuyến cũ 2 người: giá 50, hoàn 100', r.mine?.price === 50 && r.balance === 950 && (await bal(O2)) === 950, r.mine);

console.log('6. Tối đa 3 lượt có thưởng mỗi ngày');
const F = await user('Thuyền Năm Lượt', 2000); let last;
for (let i = 0; i < 4; i++) { await join_(F, 'mot'); tick(7); const v = await view(F); tick(L.min + 2); last = await call(F.token, 'POST', 'session/finish', { sid: v.mine.sid }); }
check('lượt thứ 4: vẫn trả giá chuyến, không thưởng (daily)', last.amount === 0 && last.reason === 'daily' && last.balance === 2000 - 4 * 150 + 3 * L.base, last);

console.log(`\n${pass} đạt, ${failN} lỗi`);
process.exit(failN ? 1 : 0);
