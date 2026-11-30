// Kiểm thử bản sửa sự cố D1 (2026-11-10) và pháp danh không trùng.
// Chạy: node tests/perf-test.mjs
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createD1 } from '../server/d1-shim.mjs';
import { handle, planNameDedupe } from '../server/api.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let clock = Date.UTC(2026, 10, 10, 3, 0, 0);
const env = { DB: createD1(':memory:', join(root, 'migrations')), NOW: () => clock, SALT: 'test' };
const tick = s => { clock += s * 1000; };
let pass = 0, failN = 0, refN = 0;
const ref = () => 'ref-perf-' + (++refN).toString().padStart(4, '0');
function check(name, cond, extra) { if (cond) { pass++; console.log('  ✓', name); } else { failN++; console.log('  ✗', name, extra !== undefined ? JSON.stringify(extra) : ''); } }
async function call(token, method, path, body, ip = '10.0.0.9') {
  const h = { 'content-type': 'application/json', 'cf-connecting-ip': ip }; if (token) h.authorization = 'Bearer ' + token;
  const r = await handle(new Request('http://x/api/' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: r.status, ...(await r.json()) };
}
const raw = (sql, ...a) => env.DB.raw.prepare(sql).get(...a);
const plan = sql => env.DB.raw.prepare('EXPLAIN QUERY PLAN ' + sql).all().map(r => r.detail).join(' | ');

console.log('1. Pháp danh không trùng (không phân biệt hoa / thường, có dấu)');
const A = await call(null, 'POST', 'auth/anon', { name: 'Thích ăn cơm', unit: 'Khách' });
check('tạo "Thích ăn cơm"', !!A.token, A);
for (const n of ['THÍCH ĂN CƠM', 'Thích Ăn Cơm', 'thích  ăn   cơm', ' thích ăn cơm ']) {
  const r = await call(null, 'POST', 'auth/anon', { name: n, unit: 'Khách' });
  check(`người khác không tạo được "${n}"`, r.status === 409 && r.error === 'name_taken' && /Đã có thí chủ sử dụng pháp danh này rồi/.test(r.message), r);
}
const B = await call(null, 'POST', 'auth/anon', { name: 'An Nhiên', unit: 'Khách' });
check('tên khác vẫn tạo được', !!B.token, B);
check('kiểm tra trước: tên đã có → 409', (await call(null, 'GET', 'names/check?name=' + encodeURIComponent('AN NHIÊN'))).status === 409);
check('kiểm tra trước: tên mới → ok', (await call(null, 'GET', 'names/check?name=' + encodeURIComponent('Tâm An'))).ok === true);
check('kiểm tra trước: chính chủ đổi hoa / thường → ok', (await call(A.token, 'GET', 'names/check?name=' + encodeURIComponent('THÍCH ĂN CƠM'))).own === true);
let r = await call(A.token, 'POST', 'me/update', { name: 'Thích Ăn Cơm' });
check('chính chủ sửa thành "Thích Ăn Cơm"', r.user?.name === 'Thích Ăn Cơm', r);
r = await call(A.token, 'POST', 'me/update', { name: 'THÍCH ĂN CƠM', unit: 'Cảng HKQT Nội Bài' });
check('chính chủ sửa thành "THÍCH ĂN CƠM" kèm đổi đơn vị', r.user?.name === 'THÍCH ĂN CƠM' && r.user?.unit === 'Cảng HKQT Nội Bài', r);
r = await call(B.token, 'POST', 'me/update', { name: 'thích ăn cơm' });
check('người khác đổi sang tên đã có → 409', r.status === 409 && r.error === 'name_taken', r);
check('tên B không bị đổi', (await call(B.token, 'GET', 'me')).user.name === 'An Nhiên');
// Dữ liệu cũ (trước 0006) có tên trùng và chưa có name_key: vẫn dùng được, tên đó không cấp thêm cho ai.
env.DB.raw.prepare("INSERT INTO users(id,name,unit,token_hash,created_at,last_seen) VALUES('OLDUSER1','Bình An','Khách','h1',0,0),('OLDUSER2','bình an','Khách','h2',0,0)").run();
r = await call(null, 'POST', 'auth/anon', { name: 'BÌNH AN', unit: 'Khách' });
check('tên của tài khoản cũ (chưa có name_key) cũng bị chặn', r.status === 409, r);
check('tài khoản cũ được điền name_key', raw("SELECT COUNT(*) c FROM users WHERE name_key IS NULL").c === 0);

console.log('2. Index đúng cho truy vấn nóng (trước đây quét cả ngày của mọi người)');
const cnt = "SELECT COUNT(*) AS c FROM ledger WHERE user_id='a' AND action='niem' AND kind='earn' AND created_at>=0";
check('đếm theo người + hoạt động dùng ledger_user_kind_action_time', /ledger_user_kind_action_time/.test(plan(cnt)), plan(cnt));
const qp = "SELECT action, COUNT(*) AS c FROM ledger WHERE user_id='a' AND kind='earn' AND created_at>=0 GROUP BY action";
check('nhiệm vụ trong ngày không dùng ledger_kind_time', !/ledger_kind_time/.test(plan(qp)), plan(qp));
check('tin chưa đọc dùng messages_recipient', /messages_recipient/.test(plan("SELECT COUNT(*) FROM messages m WHERE m.recipient='a' AND m.hidden=0")));

console.log('3. Ảnh chụp số dư (wallet_cache) khớp tổng sổ ghi');
for (let i = 0; i < 30; i++) { tick(4); await call(A.token, 'POST', 'earn', { action: 'niem', ref: ref() }); }
let me = await call(A.token, 'GET', 'me');
const sum = raw("SELECT SUM(amount) b, SUM(CASE WHEN kind IN ('earn','quest') AND amount>0 THEN amount ELSE 0 END) e FROM ledger WHERE user_id=?", A.id);
check('đã có ảnh chụp sau ≥20 dòng', !!raw('SELECT upto FROM wallet_cache WHERE user_id=?', A.id));
check('số dư / XP = tổng sổ ghi', me.balance === sum.b && me.earned === sum.e, { me: [me.balance, me.earned], sum });
for (let i = 0; i < 5; i++) { tick(4); await call(A.token, 'POST', 'earn', { action: 'niem', ref: ref() }); }
me = await call(A.token, 'GET', 'me');
const sum2 = raw("SELECT SUM(amount) b FROM ledger WHERE user_id=?", A.id);
check('sau khi có thêm dòng mới vẫn khớp', me.balance === sum2.b, { me: me.balance, sum2 });
env.DB.raw.prepare('DELETE FROM wallet_cache').run();
check('xóa ảnh chụp → tự tính lại đúng', (await call(A.token, 'GET', 'me')).balance === sum2.b);

console.log('4. Bảng xếp hạng có cache');
tick(9); await call(B.token, 'POST', 'earn', { action: 'lay', ref: ref() });
let lb = await call(B.token, 'GET', 'leaderboard?board=sen');
check('A đứng đầu, B hạng 2', lb.rows[0]?.id === A.id && lb.rows[1]?.id === B.id && lb.me.rank === 2, lb);
check('bảng lưu ở settings', !!raw("SELECT v FROM settings WHERE k='lb:v3:sen:balance'"));
tick(9); await call(B.token, 'POST', 'earn', { action: 'lay', ref: ref() });
lb = await call(B.token, 'GET', 'leaderboard?board=sen');
check('điểm của mình tính tươi trong lúc bảng còn cache', lb.me.score === 6, lb.me);
tick(130); lb = await call(B.token, 'GET', 'leaderboard?board=sen');
check('sau 2 phút bảng tính lại', lb.rows[1]?.score === 6, lb.rows);
check('bảng công quả vẫn chạy', (await call(A.token, 'GET', 'leaderboard?board=congqua&period=all')).status === 200);

console.log('4b. Bảng xếp hạng 50 người, chia bậc Top 10 / Top 20 / 21–50');
// 55 người chơi giả, điểm 1000, 990, … (giảm 10) — ghi thẳng vào sổ ghi để không vướng nhịp chờ.
const W1 = ['Minh', 'An', 'Tuệ', 'Thiện', 'Bình', 'Diệu', 'Hạnh', 'Như', 'Quảng', 'Chân', 'Thanh'], W2 = ['Tâm', 'Nhiên', 'Liên', 'Hoa', 'Đức'];
const fake = [];
for (let i = 0; i < 55; i++) {
  const id = 'FAKE' + String(i).padStart(4, '0').replace(/0/g, 'Z').replace(/1/g, 'Y').replace(/2/g, 'X').replace(/3/g, 'W').replace(/4/g, 'V').replace(/5/g, 'U').replace(/6/g, 'T').replace(/7/g, 'S').replace(/8/g, 'R').replace(/9/g, 'Q');
  const name = `${W1[i % 11]} ${W2[Math.floor(i / 11)]}`;
  env.DB.raw.prepare("INSERT INTO users(id,name,name_key,unit,token_hash,created_at,last_seen) VALUES(?,?,?,?,?,?,?)").run(id, name, name.toLowerCase(), 'Đơn vị thử', 'fake-' + i, clock, clock);
  env.DB.raw.prepare("INSERT INTO ledger(user_id,kind,action,amount,ref,created_at) VALUES(?,'earn','lay',?,?,?)").run(id, 1000 - i * 10, 'fake-ref-' + i, clock - 1000);
  fake.push({ id, score: 1000 - i * 10 });
}
tick(130); // bỏ bảng cũ trong bộ nhớ đệm
lb = await call(B.token, 'GET', 'leaderboard?board=sen');
check('trả đúng 50 dòng (không phải 20)', lb.rows.length === 50, lb.rows.length);
check('hạng 1..50 liên tục, điểm giảm dần', lb.rows.every((x, i) => x.rank === i + 1 && (i === 0 || lb.rows[i - 1].score >= x.score)));
check('hạng 1 = người 1000 điểm, hạng 50 = người 510 điểm', lb.rows[0].id === fake[0].id && lb.rows[0].score === 1000 && lb.rows[49].score === 510, [lb.rows[0], lb.rows[49]]);
check('có tên, đơn vị, cấp cho cả 50 dòng', lb.rows.every(x => x.name && x.unit && x.level >= 1));
check('điểm mốc: hạng 10 = 910, hạng 20 = 810, hạng 50 = 510', lb.cut[10] === 910 && lb.cut[20] === 810 && lb.cut[50] === 510, lb.cut);
check('B (6 điểm) ngoài Top 50, hạng 56+', lb.me.score === 6 && lb.me.rank > 50 && !lb.rows.some(x => x.me), lb.me);
let lbA = await call(A.token, 'GET', 'leaderboard?board=sen');
check('A (điểm thật) cũng có hạng và điểm mốc', lbA.me.rank > 0 && lbA.cut[50] === 510, lbA.me);
// Một người chơi giả thứ 56 (cũ) lên hạng 15 → nằm trong bậc nâu, mục tiêu kế tiếp là Top 10.
env.DB.raw.prepare("INSERT INTO ledger(user_id,kind,action,amount,ref,created_at) VALUES(?,'earn','lay',?,?,?)").run(B.id, 860, 'b-boost', clock - 500);
tick(130); lb = await call(B.token, 'GET', 'leaderboard?board=sen');
const meRow = lb.rows.find(x => x.me);
check('B lên hạng 15, có trong 50 dòng, đánh dấu "me"', lb.me.rank === 15 && meRow?.rank === 15 && meRow.score === 866, { me: lb.me, meRow });
check('cần thêm 910 - 866 + 1 = 45 điểm để vào Top 10', lb.cut[10] - lb.me.score + 1 === 45, lb.cut);
check('bảng công quả / tất cả cũng trả tối đa 50', (await call(B.token, 'GET', 'leaderboard?board=sen&period=all')).rows.length === 50);
// Dọn người chơi giả để các phần sau không bị ảnh hưởng.
for (const f of fake) { env.DB.raw.prepare('DELETE FROM ledger WHERE user_id=?').run(f.id); env.DB.raw.prepare('DELETE FROM users WHERE id=?').run(f.id); }
env.DB.raw.prepare("DELETE FROM ledger WHERE ref='b-boost'").run(); env.DB.raw.prepare("DELETE FROM wallet_cache").run();

console.log('5. Tin nhắn riêng theo người nhận');
r = await call(A.token, 'POST', 'chat/dm/' + B.id, { text: 'Chào đạo hữu' });
check('gửi tin riêng', !!r.id, r);
check('cột recipient được ghi', raw('SELECT recipient FROM messages WHERE id=?', r.id).recipient === B.id);
check('B có 1 tin chưa đọc', (await call(B.token, 'GET', 'me')).unread.dm === 1);
let th = await call(B.token, 'GET', 'chat/threads');
check('B thấy cuộc trò chuyện với A', th.threads.length === 1 && th.threads[0].id === A.id && th.threads[0].unread === 1, th);
th = await call(A.token, 'GET', 'chat/threads');
check('A thấy cuộc trò chuyện với B (tin của mình)', th.threads.length === 1 && th.threads[0].id === B.id && th.threads[0].mine, th);
await call(B.token, 'GET', 'chat/dm/' + A.id);
check('B đọc xong → 0 tin chưa đọc', (await call(B.token, 'GET', 'me')).unread.dm === 0);

console.log('6. Lỗi D1 quá hạn mức → 503 có lời nhắn, không phải 500 chung chung');
const realPrepare = env.DB.prepare;
env.DB.prepare = () => { throw new Error('D1_ERROR: Exceeded maximum daily rows read limit'); };
r = await call(A.token, 'GET', 'me');
env.DB.prepare = realPrepare;
check('trả 503 "busy"', r.status === 503 && r.error === 'busy', r);

console.log('7. Trang quản trị: số liệu tài nguyên D1');
env.GOOGLE_DEV_LOGIN = '1'; env.ADMIN_EMAILS = 'admin@example.com';
const lr = await handle(new Request('http://x/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json', 'x-ba': '1' }, body: JSON.stringify({ credential: 'dev:admin-1:admin@example.com:Quản trị' }) }), env);
const adminCookie = (lr.headers.get('set-cookie') || '').split(';')[0];
const sys = async (q = '') => { const x = await handle(new Request('http://x/api/admin/system' + q, { headers: { cookie: adminCookie } }), env); return { status: x.status, ...(await x.json()) }; };
check('đăng nhập quản trị thử', lr.status === 200 && !!adminCookie, lr.status);
let sx = await sys();
check('chưa có CF_API_TOKEN → configured=false, vẫn có số tài khoản', sx.status === 200 && sx.configured === false && sx.users > 0 && sx.limits.rowsRead === 5e6, sx);
check('người chơi thường không xem được', (await call(A.token, 'GET', 'admin/system')).status === 401);
let gqlBody = null;
env.CF_API_TOKEN = 'test-token';
env.FETCH = async (u, init) => {
  gqlBody = JSON.parse(init.body);
  const T = clock, hours = [], dayUtc = Math.floor(T / 86400000) * 86400000;
  for (let h = dayUtc - 86400000; h <= T; h += 3600000) hours.push({ dimensions: { datetimeHour: new Date(h).toISOString().slice(0, 13) + ':00:00Z' }, sum: { rowsRead: 1000, rowsWritten: 10, readQueries: 5, writeQueries: 1 } });
  return new Response(JSON.stringify({ data: { viewer: { accounts: [{ hours, top: [{ dimensions: { query: 'SELECT  1\n FROM x' }, count: 3, avg: { rowsRead: 2 }, sum: { rowsRead: 6, rowsWritten: 0, queryDurationMs: 1.2 } }] }] } } }));
};
sx = await sys('?refresh=1');
const hToday = Math.floor((clock % 86400000) / 3600000) + 1;
check('gộp theo ngày UTC: hôm nay = số giờ đã qua × 1000', sx.configured && sx.today.rowsRead === hToday * 1000, sx.today);
check('24 giờ qua = 24 giờ × 1000', sx.last24.rowsRead === 24000, sx.last24);
check('14 cột ngày, dự báo ≥ hôm nay', sx.days.length === 14 && sx.forecast >= sx.today.rowsRead, { days: sx.days.length, f: sx.forecast });
check('bảng truy vấn nặng (gộp khoảng trắng)', sx.top[0]?.query === 'SELECT 1 FROM x' && sx.top[0].rowsRead === 6, sx.top);
check('gửi đúng mã tài khoản / mã D1 cho Cloudflare', gqlBody.variables.a === '7876126495fbb317dd0e9a98b90a1d0a' && gqlBody.variables.f.AND[0].databaseId === 'a87869d0-c751-4733-853b-a9060c2845f0');
env.FETCH = async () => new Response(JSON.stringify({ errors: [{ message: 'Authentication error' }] }), { status: 403 });
sx = await sys('?refresh=1');
check('token sai → báo lỗi dễ hiểu, không 500', sx.status === 200 && /CF_API_TOKEN/.test(sx.error), sx);

console.log('8. Đánh số pháp danh trùng (dữ liệu cũ)');
{
  const adm = async (method, path, body) => { const x = await handle(new Request('http://x/api/admin/' + path, { method, headers: { cookie: adminCookie, 'content-type': 'application/json', 'x-ba': '1' }, body: body ? JSON.stringify(body) : undefined }), env); return { status: x.status, ...(await x.json()) }; };
  const ins = (id, name, created, earned, nk = null) => { env.DB.raw.prepare('INSERT INTO users(id,name,name_key,unit,token_hash,created_at,last_seen) VALUES(?,?,?,?,?,?,?)').run(id, name, nk, 'Khách', 'dup-' + id, created, created);
    if (earned) env.DB.raw.prepare("INSERT INTO ledger(user_id,kind,action,amount,ref,created_at) VALUES(?,'earn','lay',?,?,?)").run(id, earned, 'dup-' + id, clock); };
  // B ("An Nhiên", 6 XP) đã có từ đầu. Thêm tài khoản cũ (name_key NULL như trước migration 0006):
  ins('DUPAAAA1', 'an nhiên', 1, 900);        // cấp cao nhất → giữ tên
  ins('DUPAAAA2', 'AN NHIÊN', 2, 500);
  ins('DUPAAAA3', 'An Nhiên', 3, 100);        // bằng XP với DUPAAAA4 nhưng tạo trước
  ins('DUPAAAA4', 'An  Nhiên', 4, 100);
  ins('DUPAAAA5', 'An Nhiên', 5, 5000);       // XP cao nhất nhưng đã hợp nhất vào Google → xếp cuối
  env.DB.raw.prepare('INSERT INTO merges(from_id,into_id,rows_moved,created_at) VALUES(?,?,?,?)').run('DUPAAAA5', A.id, 0, 1);
  ins('DUPAAAA6', 'An Nhiên 1', 6, 0);        // tên "An Nhiên 1" đã có người → phải bỏ qua số 1
  ins('DUPBBBB1', 'Khách', 7, 50); ins('DUPBBBB2', 'khách', 8, 60);
  const long = 'Thích Trúng Số Độc Đắc Ạ'; // 24 ký tự
  ins('DUPCCCC1', long, 9, 10); ins('DUPCCCC2', long.toUpperCase(), 10, 20);

  check('chưa xác nhận → không đổi (400)', (await adm('POST', 'names/dedupe', {})).status === 400);
  const d = await adm('GET', 'names/duplicates');
  const g = d.groups.find(x => x.key === 'an nhiên'), by = Object.fromEntries((g?.rows || []).map(r => [r.id, r]));
  check('xem trước: nhóm "an nhiên" có 6 tài khoản (kể cả B)', g?.rows.length === 6, g?.rows.map(r => r.id));
  check('cấp cao nhất (900 XP) giữ nguyên tên', g.rows[0].id === 'DUPAAAA1' && g.rows[0].keep && by.DUPAAAA1.to === 'an nhiên');
  check('thứ tự theo cấp: 500 XP → "AN NHIÊN 2" (giữ kiểu viết, bỏ qua số 1 đã có người)', by.DUPAAAA2.to === 'AN NHIÊN 2', by.DUPAAAA2);
  check('bằng XP: ai tạo trước đứng trước (→ 3, rồi → 4)', by.DUPAAAA3.to === 'An Nhiên 3' && by.DUPAAAA4.to === 'An Nhiên 4', [by.DUPAAAA3.to, by.DUPAAAA4.to]);
  check('B (6 XP) → "An Nhiên 5"; tài khoản đã hợp nhất xếp cuối → "An Nhiên 6"', by[B.id]?.to === 'An Nhiên 5' && by.DUPAAAA5.to === 'An Nhiên 6' && by.DUPAAAA5.merged, [by[B.id]?.to, by.DUPAAAA5.to]);
  check('"An Nhiên 1" sẵn có không bị đụng tới', !by.DUPAAAA6);
  const gk = d.groups.find(x => x.key === 'khách');
  check('nhóm "Khách": 60 XP giữ tên, 50 XP → "Khách 1"', gk?.rows[0].id === 'DUPBBBB2' && gk.rows[1].to === 'Khách 1', gk?.rows);
  const gl = d.groups.find(x => x.key === long.toLowerCase());
  check('tên dài 24 ký tự: thêm số vẫn ≤ 24 ký tự', gl && gl.rows[1].to.length <= 24 && / 1$/.test(gl.rows[1].to), gl?.rows[1]);
  check('đếm số tài khoản cần đổi', d.renames === d.groups.reduce((s, x) => s + x.rows.length - 1, 0) && d.renames >= 7, d.renames);

  lb = await call(B.token, 'GET', 'leaderboard?board=sen'); // tạo bảng lưu tạm để kiểm tra bị xóa sau khi đổi tên
  const ap = await adm('POST', 'names/dedupe', { confirm: true });
  check('áp dụng: đổi đúng số tài khoản', ap.ok && ap.renamed === d.renames, ap);
  const left = await adm('GET', 'names/duplicates');
  check('sau khi đánh số: không còn tên trùng', left.renames === 0 && left.groups.length === 0, left);
  check('mọi name_key giờ là duy nhất', raw('SELECT COUNT(*) c FROM (SELECT name_key FROM users GROUP BY name_key HAVING COUNT(*)>1)').c === 0);
  check('tên trong CSDL đúng như xem trước', raw('SELECT name FROM users WHERE id=?', 'DUPAAAA2').name === 'AN NHIÊN 2' && raw('SELECT name FROM users WHERE id=?', B.id).name === 'An Nhiên 5');
  check('ghi nhật ký quản trị cho từng tài khoản', raw("SELECT COUNT(*) c FROM admin_log WHERE action='rename_dedupe'").c === ap.renamed);
  check('bảng xếp hạng lưu tạm bị xóa để tính lại tên mới', !raw("SELECT v FROM settings WHERE k LIKE 'lb:%'"));
  check('B vẫn đăng nhập bình thường với tên mới', (await call(B.token, 'GET', 'me')).user.name === 'An Nhiên 5');
  const chk = await call(B.token, 'GET', 'names/check?name=' + encodeURIComponent('An Nhiên'));
  check('B gõ lại tên cũ khi đăng nhập → 409 kèm tên hiện tại để game điền lại', chk.status === 409 && chk.current === 'An Nhiên 5', chk);
  check('người chưa đăng nhập không nhận "current"', (await call(null, 'GET', 'names/check?name=' + encodeURIComponent('An Nhiên'))).current === undefined);
  check('B đổi lại tên khác được', (await call(B.token, 'POST', 'me/update', { name: 'An Nhiên Tâm' })).user?.name === 'An Nhiên Tâm');
  check('chạy lại lần nữa không đổi gì', (await adm('POST', 'names/dedupe', { confirm: true })).renamed === 0);
  // Hàm lập kế hoạch thuần: tên keeper được giữ đúng kiểu viết, số không trùng tên có sẵn.
  const p = planNameDedupe([{ id: 'X1', name: 'Minh Tâm', earned: 10, created_at: 1 }, { id: 'X2', name: 'minh tâm', earned: 20, created_at: 2 }, { id: 'X3', name: 'MINH TÂM', earned: 0, created_at: 3 }], ['minh tâm', 'minh tâm 1', 'minh tâm 2']);
  check('hàm thuần: giữ "minh tâm" (20 XP), số 1, 2 đã có → "Minh Tâm 3", "MINH TÂM 4"', p[0].rows.map(r => r.to).join('|') === 'minh tâm|Minh Tâm 3|MINH TÂM 4', p[0].rows.map(r => r.to));
}

console.log('9. Lời nguyện hiện trên đầu nhân vật (khấn 3 phút · cầu an 2 phút · hoa đăng 1 phút)');
{
  const pos = { x: 1, z: 2, yaw: 0, zone: 'hall' };
  const seeA = async () => (await call(B.token, 'POST', 'presence', { ...pos, x: 3 })).players.find(p => p.id === A.id)?.say ?? null;
  let r = await call(A.token, 'POST', 'presence', { ...pos, say: 'Cầu cho gia đình bình an, mạnh khỏe', sayKind: 'khan', sayLeft: 180 });
  check('A gửi lời khấn → máy chủ nhận', r.say?.text === 'Cầu cho gia đình bình an, mạnh khỏe' && r.say.kind === 'khan', r.say);
  let s = await seeA();
  check('B thấy lời khấn trên đầu A', s?.text === 'Cầu cho gia đình bình an, mạnh khỏe' && s.kind === 'khan', s);
  // Như game thật: A gửi vị trí đều đặn (ở đây 10 giây / lần) kèm lời nguyện. Trình duyệt bị sửa còn cố xin 1 giờ mỗi lần.
  const keep = async (secs, say, kind) => { for (let s2 = 0; s2 < secs; s2 += 10) { tick(10); await call(A.token, 'POST', 'presence', { ...pos, say, sayKind: kind, sayLeft: 3600 }); } };
  await keep(170, 'Cầu cho gia đình bình an, mạnh khỏe', 'khan'); s = await seeA();
  check('khấn: sau 170 giây vẫn còn', s?.kind === 'khan', s);
  await keep(20, 'Cầu cho gia đình bình an, mạnh khỏe', 'khan'); s = await seeA();
  check('khấn: quá 3 phút → tắt, dù trình duyệt cứ gửi lại xin thêm', s === null, s);
  await call(A.token, 'POST', 'presence', { ...pos, say: 'Thả hoa đăng cầu an', sayKind: 'lantern', sayLeft: 3600 });
  await keep(50, 'Thả hoa đăng cầu an', 'lantern'); check('hoa đăng: 50 giây còn', (await seeA())?.kind === 'lantern');
  await keep(20, 'Thả hoa đăng cầu an', 'lantern'); check('hoa đăng: quá 1 phút → tắt (xin 1 giờ cũng không được)', (await seeA()) === null);
  await call(A.token, 'POST', 'presence', { ...pos, say: 'Treo dải lụa cầu an', sayKind: 'silk', sayLeft: 120 });
  await keep(110, 'Treo dải lụa cầu an', 'silk'); check('lời cầu an: 110 giây còn', (await seeA())?.kind === 'silk');
  await keep(20, 'Treo dải lụa cầu an', 'silk'); check('lời cầu an: quá 2 phút → tắt', (await seeA()) === null);
  await call(A.token, 'POST', 'presence', { ...pos, say: 'Lời cầu an mới', sayKind: 'silk', sayLeft: 120 });
  check('lời nguyện MỚI sau đó hiện lại bình thường', (await seeA())?.text === 'Lời cầu an mới');
  // Lời lẽ không phù hợp không hiện cho người khác.
  r = await call(A.token, 'POST', 'presence', { ...pos, say: 'đồ ngu', sayKind: 'khan', sayLeft: 180 });
  check('lời lẽ xấu bị lọc, không hiện', r.say === null && (await seeA()) === null, r.say);
  r = await call(A.token, 'POST', 'presence', { ...pos, say: 'x'.repeat(200), sayKind: 'khan', sayLeft: 180 });
  check('quá 120 ký tự bị từ chối', r.say === null);
  r = await call(A.token, 'POST', 'presence', { ...pos, say: 'Bình an', sayKind: 'hack', sayLeft: 180 });
  check('loại lạ bị bỏ qua', r.say === null);
  // Đang hiện, lần cập nhật sau không gửi say (người chơi tắt chia sẻ) → xóa ngay.
  await call(A.token, 'POST', 'presence', { ...pos, say: 'Bình an', sayKind: 'khan', sayLeft: 180 });
  check('đang hiện', (await seeA())?.text === 'Bình an');
  await call(A.token, 'POST', 'presence', pos);
  check('cập nhật không kèm lời nguyện → tắt ngay', (await seeA()) === null);
  tick(5); await call(A.token, 'POST', 'presence', { ...pos, say: 'Bình an', sayKind: 'khan', sayLeft: 180 });
  check('game thật: khấn lại ĐÚNG lời cũ sau khi đã tắt → hiện lại ngay', (await seeA())?.text === 'Bình an');
  check('người chơi khác không có lời nguyện → say = null', (await call(A.token, 'POST', 'presence', pos)).players.find(p => p.id === B.id)?.say === null);
}

console.log('10. Hòm Công Đức & Hòm Góp Sức Xây Dựng (búp sen, không đổi XP / cấp)');
{
  env.DB.raw.prepare("INSERT INTO ledger(user_id,kind,action,amount,ref,created_at) VALUES(?,'earn','lay',100,'fund-seed',?)").run(A.id, clock);
  const me0 = await call(A.token, 'GET', 'me');
  const lb0 = (await call(A.token, 'GET', 'leaderboard?board=sen&period=all')).me.score;
  let r = await call(A.token, 'POST', 'funds/donate', { fund: 'congduc', amount: 30, ref: 'cd-0001-abcd' });
  check('công đức 30 → số dư giảm đúng 30', r.ok && r.amount === 30 && r.balance === me0.balance - 30, [me0.balance, r.balance]);
  check('XP và cấp KHÔNG đổi', r.earned === me0.earned && r.level === me0.level, [me0.earned, r.earned, me0.level, r.level]);
  check('quỹ công đức + Bảng Vàng ghi nhận', r.funds.congduc.total === 30 && r.funds.congduc.donations === 1 && r.funds.congduc.top[0]?.id === A.id && r.funds.congduc.mine === 30, r.funds.congduc);
  check('quỹ xây dựng không bị ảnh hưởng (sổ riêng)', r.funds.xaydung.total === 0 && r.funds.xaydung.mine === 0);
  r = await call(A.token, 'POST', 'funds/donate', { fund: 'congduc', amount: 30, ref: 'cd-0001-abcd' });
  check('gửi lại cùng mã yêu cầu → không trừ / cộng hai lần', r.duplicate && r.balance === me0.balance - 30 && r.funds.congduc.total === 30 && r.funds.congduc.donations === 1, r);
  r = await call(A.token, 'POST', 'funds/donate', { fund: 'congduc', amount: 1000, ref: 'cd-0002-abcd' });
  check('không đủ búp sen → 402, không ghi gì', r.status === 402 && (await call(A.token, 'GET', 'funds')).funds.congduc.total === 30, r);
  check('số lượng sai → 400', (await call(A.token, 'POST', 'funds/donate', { fund: 'congduc', amount: 0, ref: 'cd-0003-abcd' })).status === 400 && (await call(A.token, 'POST', 'funds/donate', { fund: 'congduc', amount: 2.5, ref: 'cd-0004-abcd' })).status === 400);
  check('hòm lạ → 400', (await call(A.token, 'POST', 'funds/donate', { fund: 'tienthat', amount: 5, ref: 'cd-0005-abcd' })).status === 400);
  check('chưa đăng nhập → 401', (await call(null, 'POST', 'funds/donate', { fund: 'congduc', amount: 5, ref: 'cd-0006-abcd' })).status === 401);
  r = await call(A.token, 'POST', 'funds/donate', { fund: 'xaydung', amount: 20, ref: 'xd-0001-abcd' });
  check('góp sức xây dựng 20 → quỹ riêng, chặng 0 (San nền)', r.ok && r.funds.xaydung.total === 20 && r.funds.congduc.total === 30 && r.funds.xaydung.project.stage === 0 && r.funds.xaydung.project.stages[0].name.includes('San nền'), r.funds.xaydung);
  const me1 = await call(A.token, 'GET', 'me');
  check('tổng trừ 50, XP / cấp vẫn giữ', me1.balance === me0.balance - 50 && me1.earned === me0.earned && me1.level === me0.level);
  check('bảng xếp hạng búp sen không bị trừ điểm', (await call(A.token, 'GET', 'leaderboard?board=sen&period=all')).me.score === lb0);
  r = await call(B.token, 'POST', 'funds/donate', { fund: 'congduc', amount: 1, ref: 'cd-b-0001-ab' });
  const top = (await call(B.token, 'GET', 'funds')).funds.congduc.top;
  check('Bảng Vàng xếp theo tổng góp (A 30 trước B 1), đánh dấu "me"', top[0].id === A.id && top[1].id === B.id && top[1].me === true, top);
  // Ngưỡng chặng công trình: dồn quỹ tới 4.000 → chặng "Lợp mái".
  env.DB.raw.prepare("UPDATE funds SET total=4000 WHERE id='xaydung'").run();
  const st = await call(null, 'GET', 'funds/stage');
  check('chặng công khai (không cần đăng nhập): 4.000 → chặng 2 (Lợp mái)', st.stage === 2 && !st.done, st);
  env.DB.raw.prepare("UPDATE funds SET total=8000 WHERE id='xaydung'").run();
  check('8.000 → hoàn thiện', (await call(null, 'GET', 'funds/stage')).done === true);
  env.DB.raw.prepare("UPDATE funds SET total=20 WHERE id='xaydung'").run();
}

console.log(`\nKết quả: ${pass} đạt, ${failN} lỗi`);
process.exit(failN ? 1 : 0);
