// Kiểm thử Vườn thú: nhận nuôi (shop/buy ô thu), chọn bé theo chân (equip thu), trang phục đúng loài (thuphuc), cho ăn (dùng 1 phần
// thức ăn), đặt tên, quỹ thức ăn chung theo ngày (góp tự nguyện + lượt Chăm sóc), không tự trừ búp sen.
// Đồng hồ giả (env.NOW). Chạy: node tests/pets-test.mjs
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createD1 } from '../server/d1-shim.mjs';
import { handle } from '../server/api.js';
import { ITEMS, PET_FUND, ACTIONS, normalizeEquip } from '../public/js/catalog.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const VN = (y, mo, d, h, mi = 0) => Date.UTC(y, mo - 1, d, h - 7, mi);
let clock = VN(2026, 11, 13, 9);
const env = { DB: createD1(':memory:', join(root, 'migrations')), NOW: () => clock, SALT: 'test' };
let pass = 0, failN = 0, n = 0;
const ref = () => 'pet-test-' + (++n).toString().padStart(4, '0');
function check(name, cond, extra) { if (cond) { pass++; console.log('  ✓', name); } else { failN++; console.log('  ✗', name, extra !== undefined ? JSON.stringify(extra) : ''); } }
async function call(token, method, path, body) {
  const h = { 'content-type': 'application/json', 'cf-connecting-ip': '10.6.0.' + (n % 250) }; if (token) h.authorization = 'Bearer ' + token;
  const r = await handle(new Request('http://x/api/' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: r.status, ...(await r.json()) };
}
const A = await call(null, 'POST', 'auth/anon', { name: 'Người Nuôi Thú', unit: 'Khách' });
const B = await call(null, 'POST', 'auth/anon', { name: 'Người Góp Quỹ', unit: 'Khách' });
const grant = (u, amt) => env.DB.prepare("INSERT INTO ledger(user_id,kind,amount,ref,created_at) VALUES(?,'earn',?,?,?)").bind(u.id, amt, 'seed-' + (++n), clock).run();
const buy = (u, item) => call(u.token, 'POST', 'shop/buy', { item, ref: ref() });
const equip = (u, slot, item) => call(u.token, 'POST', 'equip', { slot, item });

console.log('1. Nhận nuôi');
let r = await buy(A, 'meo_tamthe'); check('chưa đủ búp sen → 402', r.status === 402, r);
await grant(A, 3000);
r = await buy(A, 'meo_tamthe'); check(`nhận nuôi mèo tam thể: trừ ${ITEMS.meo_tamthe.price}`, r.ok && r.balance === 3000 - ITEMS.meo_tamthe.price && r.inventory.meo_tamthe === 1, r);
check('XP không giảm khi nhận nuôi', r.earned === 3000);
r = await buy(A, 'meo_tamthe'); check('nhận nuôi lại cùng bé → 409 owned', r.status === 409, r);
r = await buy(A, 'cho_vang'); check('nuôi thêm bé khác được', r.ok && r.inventory.cho_vang === 1);
r = await equip(A, 'thu', 'bc_trang'); check('chọn bé chưa nuôi → 403', r.status === 403, r);
r = await equip(A, 'thu', 'meo_tamthe'); check('chọn mèo theo chân', r.equip?.thu === 'meo_tamthe', r);

console.log('2. Trang phục đúng loài');
await buy(A, 'tp_khansen'); await buy(A, 'tp_hoamai');
r = await equip(A, 'thuphuc', 'tp_hoamai'); check('hoa trên mai (của rùa) cho mèo → 400', r.status === 400 && r.error === 'pet_wear', r);
r = await equip(A, 'thuphuc', 'tp_khansen'); check('khăn cổ hoa sen cho mèo', r.equip?.thuphuc === 'tp_khansen', r);
r = await equip(A, 'thu', 'cho_vang'); check('đổi sang chó: khăn vẫn vừa', r.equip?.thu === 'cho_vang' && r.equip.thuphuc === 'tp_khansen', r);
check('đổi sang loài khác: trang phục không vừa tự cất', normalizeEquip({ thu: 'rua_xanh', thuphuc: 'tp_khansen' }).thuphuc === null);
r = await equip(A, 'thu', null); check('để bé ở nhà (không theo chân)', r.equip?.thu === null && r.equip.thuphuc === null, r);
await equip(A, 'thu', 'meo_tamthe');

console.log('3. Cho ăn, đặt tên');
r = await call(A.token, 'POST', 'pets/feed', { ref: ref() }); check('chưa có thức ăn → 402', r.status === 402 && r.error === 'no_food', r);
await buy(A, 'thu_an'); r = await buy(A, 'thu_an'); check('thức ăn cộng dồn: 2 phần', r.inventory.thu_an === 2, r.inventory);
const fr = ref(); r = await call(A.token, 'POST', 'pets/feed', { ref: fr }); check('cho ăn: còn 1 phần', r.ok && r.food === 1 && r.pet === 'meo_tamthe', r);
r = await call(A.token, 'POST', 'pets/feed', { ref: fr }); check('gửi lại cùng mã: không trừ thêm', r.ok && r.food === 1, r);
r = await call(A.token, 'POST', 'pets/name', { item: 'meo_tamthe', name: 'Miu Bông' }); check('đặt tên bé', r.equip?.thuTen?.meo_tamthe === 'Miu Bông', r);
r = await call(A.token, 'POST', 'pets/name', { item: 'meo_tamthe', name: 'đồ ngu' }); check('tên chưa phù hợp → 400', r.status === 400, r);
r = await call(A.token, 'POST', 'pets/name', { item: 'bc_trang', name: 'Trắng' }); check('đặt tên bé chưa nuôi → 403', r.status === 403, r);
await call(A.token, 'POST', 'presence', { x: 0, z: 0 }); r = await call(B.token, 'POST', 'presence', { x: 1, z: 1 });
check('người khác thấy bé + tên + trang phục qua presence', (r.players || []).some(p => p.equip.thu === 'meo_tamthe' && p.equip.thuTen?.meo_tamthe === 'Miu Bông'), r.players?.map(p => p.equip));

console.log('3b. Bảng xếp hạng + hồ sơ hiện thú cưng');
{ const lb = await call(B.token, 'GET', 'leaderboard?period=all'), rowA = lb.rows?.find(x => x.id === A.id), rowB = lb.rows?.find(x => x.id === B.id);
  check('bảng xếp hạng: A có 2 bé, bé theo chân (tên đặt) đứng đầu', rowA?.pets?.length === 2 && rowA.pets[0].item === 'meo_tamthe' && rowA.pets[0].name === 'Miu Bông' && rowA.pets[0].follow && rowA.pets[1].item === 'cho_vang' && rowA.pets[1].name === ITEMS.cho_vang.name && !rowA.pets[1].follow, rowA);
  check('bảng xếp hạng: người chưa nuôi → danh sách rỗng', !rowB || (Array.isArray(rowB.pets) && rowB.pets.length === 0), rowB);
  const pf = await call(B.token, 'GET', 'users/' + A.id);
  check('hồ sơ A hiện thú cưng', pf.pets?.length === 2 && pf.pets[0].name === 'Miu Bông', pf.pets);
  check('trang phục thú không bị tính là thú cưng', !pf.pets.some(p => p.item.startsWith('tp_'))); }

console.log('4. Quỹ thức ăn chung (không tính theo từng bé)');
r = await call(A.token, 'GET', 'pets'); check(`quỹ hôm nay 0/${PET_FUND.goal}`, r.fund.total === 0 && r.fund.goal === PET_FUND.goal, r.fund);
const bal0 = r.balance;
r = await call(A.token, 'GET', 'pets'); check('không tự trừ búp sen khi mở / đăng nhập', r.balance === bal0);
const sid = (await call(A.token, 'POST', 'session/start', { action: 'chamsoc' })).sid; clock += ACTIONS.chamsoc.min * 1000;
r = await call(A.token, 'POST', 'session/finish', { sid }); check(`chăm sóc: +${ACTIONS.chamsoc.base} và quỹ +${PET_FUND.care}`, r.amount === ACTIONS.chamsoc.base && r.fund?.total === PET_FUND.care, r);
r = await call(A.token, 'POST', 'session/finish', { sid }); check('chốt lại cùng phiên: quỹ không cộng thêm', r.duplicate && (await call(A.token, 'GET', 'pets')).fund.total === PET_FUND.care);
r = await call(B.token, 'POST', 'pets/fund', { amount: 20, ref: ref() }); check('chưa đủ búp sen để góp → 402', r.status === 402, r);
await grant(B, 500);
r = await call(B.token, 'POST', 'pets/fund', { amount: 7, ref: ref() }); check('số lẻ ngoài mức góp → 400', r.status === 400);
const gr = ref(); r = await call(B.token, 'POST', 'pets/fund', { amount: 50, ref: gr }); check('góp 50', r.ok && r.amount === 50 && r.fund.total === 60 && r.balance === 450, r);
r = await call(B.token, 'POST', 'pets/fund', { amount: 50, ref: gr }); check('gửi lại cùng mã: không trừ / cộng hai lần', r.duplicate && r.balance === 450 && r.fund.total === 60, r);
r = await call(B.token, 'POST', 'pets/fund', { amount: 50, ref: ref() }); check('chỉ trừ phần còn thiếu (40) rồi đủ', r.amount === 40 && r.fund.total === PET_FUND.goal && r.balance === 410, r);
r = await call(B.token, 'POST', 'pets/fund', { amount: 10, ref: ref() }); check('đã đủ → 409, không trừ', r.status === 409 && (await call(B.token, 'GET', 'pets')).balance === 410, r);
clock = VN(2026, 11, 14, 0, 5); r = await call(B.token, 'GET', 'pets'); check('sang ngày mới: quỹ về 0', r.fund.total === 0 && r.fund.day === '2026-11-14', r.fund);

console.log(`\n${pass} đạt, ${failN} lỗi`);
process.exit(failN ? 1 : 0);
