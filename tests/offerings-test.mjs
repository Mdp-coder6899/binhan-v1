// Kiểm thử dâng lễ ở Chính điện: 10 vị trí dùng chung, giữ chỗ 10 phút, trừ lễ phẩm, chống chiếm trùng.
// Cơ sở dữ liệu trong bộ nhớ + đồng hồ giả. Chạy: node tests/offerings-test.mjs
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createD1 } from '../server/d1-shim.mjs';
import { handle } from '../server/api.js';
import { OFFERING, ITEMS } from '../public/js/catalog.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let clock = Date.UTC(2026, 10, 11, 3, 0, 0);
const env = { DB: createD1(':memory:', join(root, 'migrations')), NOW: () => clock, SALT: 'test' };
const tick = s => { clock += s * 1000; };
let pass = 0, failN = 0, refN = 0;
const ref = () => 'le-test-' + (++refN).toString().padStart(4, '0');
function check(name, cond, extra) { if (cond) { pass++; console.log('  ✓', name); } else { failN++; console.log('  ✗', name, extra !== undefined ? JSON.stringify(extra) : ''); } }
async function call(token, method, path, body, ip = '10.0.0.1') {
  const h = { 'content-type': 'application/json', 'cf-connecting-ip': ip }; if (token) h.authorization = 'Bearer ' + token;
  const r = await handle(new Request('http://x/api/' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: r.status, ...(await r.json()) };
}
let ipN = 0;
async function user(name) {
  const u = await call(null, 'POST', 'auth/anon', { name, unit: 'Khách' }, '10.1.0.' + (++ipN));
  await env.DB.prepare("INSERT INTO ledger(user_id,kind,amount,ref,created_at) VALUES(?,?,?,?,?)").bind(u.id, 'earn', 1000, 'seed-' + u.id, clock).run();
  return u;
}
const place = (u, slot, item, r = ref()) => call(u.token, 'POST', 'offerings/place', { slot, item, ref: r });

console.log(`Cấu hình: ${OFFERING.slots} vị trí, ${OFFERING.minutes} phút, ${OFFERING.perUser} vị trí/người`);
const A = await user('Minh Tâm'), B = await user('An Nhiên');

console.log('1. Danh sách ban đầu & lỗi đầu vào');
let r = await call(A.token, 'GET', 'offerings');
check('ban đầu không có lễ, tổng 10 vị trí', r.slots.length === 0 && r.total === 10 && r.minutes === 10, r);
check('chưa đăng nhập → 401', (await call(null, 'GET', 'offerings')).status === 401);
check('vị trí 10 (ngoài 0..9) bị từ chối', (await place(A, 10, 'le_sen')).status === 400);
check('vật phẩm không phải lễ phẩm bị từ chối', (await place(A, 0, 'qua_huong')).status === 400);
r = await place(A, 3, 'le_sen');
check('chưa có lễ phẩm → 402 no_item', r.status === 402 && r.error === 'no_item', r);

console.log('2. Đổi lễ phẩm (cộng dồn) & dâng lễ');
r = await call(A.token, 'POST', 'shop/buy', { item: 'le_sen', ref: ref() });
r = await call(A.token, 'POST', 'shop/buy', { item: 'le_sen', ref: ref() });
check(`đổi 2 bình hoa sen (cộng dồn), trừ ${2 * ITEMS.le_sen.price} búp sen`, r.inventory?.le_sen === 2 && r.balance === 1000 - 2 * ITEMS.le_sen.price, r);
const refA = ref();
r = await place(A, 3, 'le_sen', refA);
const mine = r.slots?.find(s => s.slot === 3);
check('dâng lễ ở vị trí 4 (slot 3) thành công', r.ok && mine?.mine && mine.kind === 'sen', r);
check('hạn đúng 10 phút tính ở máy chủ', mine?.expiresAt === clock + 600000, mine);
check('trừ 1 bình hoa sen', r.inventory?.le_sen === 1, r.inventory);
r = await place(A, 3, 'le_sen', refA);
check('gửi lặp cùng mã: không trừ thêm, vẫn ok', r.ok && r.inventory?.le_sen === 1, r);
r = await place(A, 4, 'le_sen');
check('một người giữ tối đa 1 vị trí → 409 have', r.status === 409 && r.error === 'have', r);
check('bị từ chối thì không mất lễ phẩm', (await call(A.token, 'GET', 'me')).inventory.le_sen === 1);

console.log('3. Hai người không chiếm cùng một ô');
await call(B.token, 'POST', 'shop/buy', { item: 'le_tra', ref: ref() });
r = await place(B, 3, 'le_tra');
check('B dâng vào ô A đang giữ → 409 busy', r.status === 409 && r.error === 'busy' && r.slots?.length === 1, r);
check('B không mất khay trà', (await call(B.token, 'GET', 'me')).inventory.le_tra === 1);
r = await place(B, 7, 'le_tra');
check('B dâng ở ô khác được', r.ok && r.slots.length === 2, r);
r = await call(B.token, 'GET', 'offerings');
const seenA = r.slots.find(s => s.slot === 3);
check('B thấy lễ của A: không phải của mình, có pháp danh', seenA && !seenA.mine && seenA.name === 'Minh Tâm', seenA);
check('lễ phẩm không tặng được', (await call(A.token, 'POST', 'gift', { to: B.id, item: 'le_sen', ref: ref() })).status === 400);

console.log('4. Hết 10 phút: tự trống, dâng lại được; thu lễ sớm');
tick(599);
check('9 phút 59 giây: vẫn còn lễ', (await call(A.token, 'GET', 'offerings')).slots.length === 2);
tick(2);
check('quá 10 phút: các vị trí tự trống', (await call(A.token, 'GET', 'offerings')).slots.length === 0);
r = await place(A, 3, 'le_sen');
check('A dâng lại ở ô cũ sau khi hết hạn (ghi đè dòng cũ)', r.ok && r.slots.length === 1 && !r.inventory.le_sen, r); // hết món thì túi đồ không còn mục đó
r = await call(B.token, 'POST', 'offerings/clear', { slot: 3 });
check('B không thu được lễ của A', r.ok && r.slots.length === 1, r);
r = await call(A.token, 'POST', 'offerings/clear', { slot: 3 });
check('A thu lễ sớm → vị trí trống', r.ok && r.slots.length === 0, r);

console.log('5. Đủ 10 vị trí → người thứ 11 được báo hết chỗ');
const users = [];
for (let i = 0; i < OFFERING.slots; i++) { const u = await user('Đồng tu ' + (i + 1)); await call(u.token, 'POST', 'shop/buy', { item: 'le_den', ref: ref() }); users.push(u); }
let okN = 0; for (let i = 0; i < users.length; i++) if ((await place(users[i], i, 'le_den')).ok) okN++;
check('10 người dâng đủ 10 vị trí', okN === 10, okN);
const late = await user('Người đến sau'); await call(late.token, 'POST', 'shop/buy', { item: 'le_qua', ref: ref() });
r = await place(late, 0, 'le_qua');
check('người thứ 11 → 409 full, không mất mâm quả', r.status === 409 && r.error === 'full' && r.slots.length === 10, r);
check('không có vị trí ẩn ngoài 10', (await call(late.token, 'GET', 'offerings')).slots.every(s => s.slot >= 0 && s.slot < 10));

console.log(`\n${pass} đạt, ${failN} lỗi`);
process.exit(failN ? 1 : 0);
