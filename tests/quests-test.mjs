// Kiểm thử nhiệm vụ xoay theo ngày (questsForDay) + điểm danh 7 ngày (CHECKIN) + nhiệm vụ góp búp sen (spend) / dâng lễ (kinds)
// + ngồi thiền 50 búp sen / 5 phút + đọc sách 10 búp sen / đoạn. Đồng hồ giả (env.NOW). Chạy: node tests/quests-test.mjs
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createD1 } from '../server/d1-shim.mjs';
import { handle } from '../server/api.js';
import { QUESTS, QUEST_GROUPS, questsForDay, CHECKIN, ACTIONS } from '../public/js/catalog.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const VN = (y, mo, d, h = 9) => Date.UTC(y, mo - 1, d, h - 7);
const vnDay = ms => new Date(ms + 7 * 3600000).toISOString().slice(0, 10);
let clock = VN(2026, 11, 13);
const env = { DB: createD1(':memory:', join(root, 'migrations')), NOW: () => clock, SALT: 'test' };
let pass = 0, failN = 0, n = 0;
const ref = () => 'q-test-' + (++n).toString().padStart(4, '0');
function check(name, cond, extra) { if (cond) { pass++; console.log('  ✓', name); } else { failN++; console.log('  ✗', name, extra !== undefined ? JSON.stringify(extra) : ''); } }
async function call(token, method, path, body) {
  const h = { 'content-type': 'application/json', 'cf-connecting-ip': '10.7.0.' + (n % 250) }; if (token) h.authorization = 'Bearer ' + token;
  const r = await handle(new Request('http://x/api/' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: r.status, ...(await r.json()) };
}

console.log('1. Nhiệm vụ xoay theo ngày');
const seen = new Set(); let ok5 = true;
for (let d = 0; d < 60; d++) { const qs = questsForDay(vnDay(VN(2026, 11, 13) + d * 86400000)); qs.forEach(q => seen.add(q.id));
  if (qs.length !== 5 || qs.some((q, i) => !q || !QUEST_GROUPS[i].includes(q.id))) ok5 = false; }
check('mỗi ngày đúng 5 nhiệm vụ, mỗi nhóm một', ok5);
check(`60 ngày đi qua đủ ${QUESTS.length} nhiệm vụ trong kho`, seen.size === QUESTS.length, [...seen]);
check('cùng một ngày luôn ra cùng bộ nhiệm vụ', JSON.stringify(questsForDay('2026-11-20').map(q => q.id)) === JSON.stringify(questsForDay('2026-11-20').map(q => q.id)));
const A = await call(null, 'POST', 'auth/anon', { name: 'Người Làm Nhiệm Vụ', unit: 'Khách' });
let r = await call(A.token, 'GET', 'quests');
check('GET quests trả đúng 5 nhiệm vụ của hôm nay', r.quests.map(q => q.id).join() === questsForDay(vnDay(clock)).map(q => q.id).join(), r.quests.map(q => q.id));
const grant = amt => env.DB.prepare("INSERT INTO ledger(user_id,kind,amount,ref,created_at) VALUES(?,'earn',?,?,?)").bind(A.id, amt, 'seed-' + (++n), clock).run();

console.log('2. Nhiệm vụ góp búp sen (Hòm Công Đức) — tính theo tổng đã góp trong ngày');
const dayWith = id => { for (let d = 0; d < 60; d++) { const t = VN(2026, 11, 13) + d * 86400000; if (questsForDay(vnDay(t)).some(q => q.id === id)) return t; } };
clock = dayWith('congduc'); await grant(100);
await call(A.token, 'POST', 'funds/donate', { fund: 'congduc', amount: 6, ref: ref() });
r = await call(A.token, 'GET', 'quests'); let q = r.quests.find(x => x.id === 'congduc');
check('góp 6 → tiến độ 6/10, chưa nhận được', q.progress === 6 && (await call(A.token, 'POST', 'quests/claim', { id: 'congduc' })).status === 400, q);
await call(A.token, 'POST', 'funds/donate', { fund: 'congduc', amount: 5, ref: ref() });
r = await call(A.token, 'POST', 'quests/claim', { id: 'congduc' }); check('góp thêm 5 → đủ 10, nhận +10', r.amount === 10, r);

console.log('3. Nhiệm vụ thăm Mái ấm (vuotve)');
clock = dayWith('thucung');
for (let i = 0; i < 3; i++) { await call(A.token, 'POST', 'earn', { action: 'vuotve', ref: ref() }); clock += ACTIONS.vuotve.cooldown * 1000 + 100; }
r = await call(A.token, 'GET', 'quests'); q = r.quests.find(x => x.id === 'thucung');
check('vuốt ve 3 bạn → 3/3', q && q.progress === 3, q);

console.log('4. Điểm danh 7 ngày');
const B = await call(null, 'POST', 'auth/anon', { name: 'Người Điểm Danh', unit: 'Khách' });
clock = VN(2026, 12, 1); const got = [];
for (let d = 0; d < 8; d++) { r = await call(B.token, 'POST', 'checkin'); got.push(r.amount); if (d === 0) { const again = await call(B.token, 'POST', 'checkin'); check('điểm danh lại trong ngày không cộng thêm', !again.justClaimed && again.balance === r.balance, again); } clock += 86400000; }
check(`7 ngày liên tiếp: ${CHECKIN.join(', ')} rồi ngày 8 quay lại ${CHECKIN[0]}`, JSON.stringify(got) === JSON.stringify([...CHECKIN, CHECKIN[0]]), got);
let me = await call(B.token, 'GET', 'me'); const total = CHECKIN.reduce((a, b) => a + b, 0) + CHECKIN[0];
check('búp sen + XP cộng đúng', me.balance === total && me.earned === total, { bal: me.balance, earned: me.earned });
clock += 86400000; // bỏ một ngày
r = await call(B.token, 'POST', 'checkin'); check('bỏ một ngày → đếm lại từ ngày 1', r.day === 1 && r.amount === CHECKIN[0], r);
r = await call(B.token, 'GET', 'quests'); check('GET quests kèm trạng thái điểm danh', r.checkin?.claimed && r.checkin.day === 1, r.checkin);

console.log('5. Thiền 50 / 5 phút, đọc sách 10 / đoạn');
const s = (await call(B.token, 'POST', 'session/start', { action: 'thien' })).sid; clock += 16 * 60000;
r = await call(B.token, 'POST', 'session/finish', { sid: s }); check('16 phút → 3 khối × 50 = 150', r.amount === 150 && r.units === 3, r);
check('đọc sách 10 búp sen mỗi đoạn', ACTIONS.doc.base === 10);

console.log(`\n${pass} đạt, ${failN} lỗi`);
process.exit(failN ? 1 : 0);
