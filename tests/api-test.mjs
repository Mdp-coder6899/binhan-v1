// Kiểm thử API với hai tài khoản giả lập, cơ sở dữ liệu trong bộ nhớ và đồng hồ giả.
// Chạy: node tests/api-test.mjs
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createD1 } from '../server/d1-shim.mjs';
import { handle } from '../server/api.js';
import { questsForDay } from '../public/js/catalog.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// Nhiệm vụ xoay theo ngày (questsForDay): chọn ngày gần 06/11/2026 có đủ "lay", "thoikhoa", "congqua" cho mục 4.
const vnDay = ms => new Date(ms + 7 * 3600000).toISOString().slice(0, 10);
let clock = (() => { const base = Date.UTC(2026, 10, 6, 3, 0, 0); for (let d = -45; d <= 30; d++) { const t = base + d * 86400000, ids = questsForDay(vnDay(t)).map(q => q.id); if (['lay', 'thoikhoa', 'congqua'].every(x => ids.includes(x))) return t; } throw new Error('không tìm được ngày thử nhiệm vụ'); })();
const env = { DB: createD1(':memory:', join(root, 'migrations')), NOW: () => clock, SALT: 'test' };
const tick = s => { clock += s * 1000; };
let pass = 0, failN = 0, refN = 0;
const ref = () => 'ref-test-' + (++refN).toString().padStart(4, '0');
function check(name, cond, extra) { if (cond) { pass++; console.log('  ✓', name); } else { failN++; console.log('  ✗', name, extra !== undefined ? JSON.stringify(extra) : ''); } }
async function call(token, method, path, body, ip = '10.0.0.1') {
  const h = { 'content-type': 'application/json', 'cf-connecting-ip': ip }; if (token) h.authorization = 'Bearer ' + token;
  const r = await handle(new Request('http://x/api/' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: r.status, ...(await r.json()) };
}

console.log('1. Tài khoản ẩn danh & xác thực');
const A = await call(null, 'POST', 'auth/anon', { name: 'Minh Tâm', unit: 'Cảng HKQT Nội Bài' });
const B = await call(null, 'POST', 'auth/anon', { name: 'An Nhiên', unit: 'Khách' });
check('tạo được 2 tài khoản', A.token && B.token && A.id !== B.id);
check('tên thô tục bị từ chối', (await call(null, 'POST', 'auth/anon', { name: 'đồ ngu' })).status === 400);
check('không có token → 401', (await call(null, 'GET', 'me')).status === 401);
check('token sai → 401', (await call('x'.repeat(43), 'GET', 'me')).status === 401);
let meA = await call(A.token, 'GET', 'me');
check('me trả về số dư 0, cấp 1, 3 nén hương quà', meA.balance === 0 && meA.level === 1 && meA.inventory.qua_huong === 3, meA);

console.log('2. Ghi nhận hoạt động, nhịp chờ, chống cộng trùng');
let r = await call(A.token, 'POST', 'earn', { action: 'lay', ref: 'lay-0001-abc' });
check('lạy lần 1 +3', r.amount === 3 && r.balance === 3, r);
r = await call(A.token, 'POST', 'earn', { action: 'lay', ref: 'lay-0001-abc' });
check('gửi lại cùng ref không cộng thêm', r.duplicate && r.balance === 3, r);
r = await call(A.token, 'POST', 'earn', { action: 'lay', ref: 'lay-0002-abc' });
check('lạy ngay lập tức bị nhịp chờ', r.amount === 0 && r.reason === 'cooldown', r);
tick(9); r = await call(A.token, 'POST', 'earn', { action: 'lay', ref: 'lay-0003-abc' });
check('sau 9 giây được ghi nhận', r.amount === 3 && r.balance === 6, r);
r = await call(A.token, 'POST', 'earn', { action: 'mo', ref: 'mo-00001-abc' });
check('hoạt động phiên không gọi được qua earn', r.status === 400);

let s = await call(A.token, 'POST', 'session/start', { action: 'mo' });
tick(10); r = await call(A.token, 'POST', 'session/finish', { sid: s.sid });
check('gõ mõ kết thúc sau 10 giây bị từ chối', r.status === 400 && r.error === 'too_fast', r);
tick(21); r = await call(A.token, 'POST', 'session/finish', { sid: s.sid });
check('gõ mõ đủ 31 giây +10', r.amount === 10 && r.balance === 16, r);
r = await call(A.token, 'POST', 'session/finish', { sid: s.sid });
check('kết thúc lại cùng phiên không cộng trùng', r.duplicate && r.balance === 16, r);
r = await call(B.token, 'POST', 'session/finish', { sid: s.sid });
check('người khác không dùng được phiên của A', r.status === 404);
s = await call(A.token, 'POST', 'session/start', { action: 'thien' }); tick(30);
check('ngồi thiền chưa đủ 5 phút bị từ chối', (await call(A.token, 'POST', 'session/finish', { sid: s.sid })).error === 'too_short');
tick(250); check('4 phút 40 giây vẫn chưa đủ 5 phút', (await call(A.token, 'POST', 'session/finish', { sid: s.sid })).error === 'too_short');
tick(340); r = await call(A.token, 'POST', 'session/finish', { sid: s.sid });
check('ngồi thiền 10 phút 20 giây → 2 × 5 phút × 50 = 100', r.amount === 100 && r.units === 2, r);

console.log('3. Pháp môn đổi hệ số');
await call(A.token, 'POST', 'me/update', { school: 'lamte' }); tick(9);
r = await call(A.token, 'POST', 'earn', { action: 'lay', ref: 'lay-0004-abc' });
check('Lâm Tế: lạy 3 × 1,3 = 4', r.amount === 4, r);
check('pháp môn lạ bị từ chối', (await call(A.token, 'POST', 'me/update', { school: 'xyz' })).status === 400);

console.log('4. Nhiệm vụ');
let q = await call(A.token, 'GET', 'quests');
const qLay = q.quests.find(x => x.id === 'lay'), qTk = q.quests.find(x => x.id === 'thoikhoa');
check('tiến độ lạy 3/3 và thời khóa 1/1', qLay.progress === 3 && qTk.progress === 1, q.quests);
r = await call(A.token, 'POST', 'quests/claim', { id: 'lay' });
check('nhận thưởng nhiệm vụ lạy +10', r.amount === 10, r);
check('nhận lại lần 2 bị từ chối', (await call(A.token, 'POST', 'quests/claim', { id: 'lay' })).status === 409);
check('nhiệm vụ chưa xong không nhận được', (await call(A.token, 'POST', 'quests/claim', { id: 'congqua' })).status === 400);

console.log('5. Đổi vật phẩm, không âm số dư');
meA = await call(A.token, 'GET', 'me');
const bal0 = meA.balance;
check('đổ vật phẩm vượt cấp bị chặn', (await call(A.token, 'POST', 'shop/buy', { item: 'ao_trang', ref: ref() })).error === 'level');
r = await call(A.token, 'POST', 'shop/buy', { item: 'bd_vang', ref: 'buy-0001-abc' });
check('đổi bồ đoàn vàng (25)', r.ok && r.balance === bal0 - 25 && r.inventory.bd_vang === 1, r);
r = await call(A.token, 'POST', 'shop/buy', { item: 'bd_vang', ref: 'buy-0001-abc' });
check('gửi lại cùng ref không trừ thêm', r.ok && r.balance === bal0 - 25, r);
check('đổi lại món đã có bị chặn', (await call(A.token, 'POST', 'shop/buy', { item: 'bd_vang', ref: ref() })).error === 'owned');
// (13/11: thiền 50 búp sen / 5 phút nên A đủ tiền nón lá → thử với áo tràng vàng 120, cấp 3)
r = await call(A.token, 'POST', 'shop/buy', { item: 'ao_vang', ref: ref() });
check('không đủ búp sen → 402, số dư không âm', r.status === 402 && bal0 - 25 < 120 && (await call(A.token, 'GET', 'me')).balance >= 0, r);
check('trang bị món chưa có bị chặn', (await call(A.token, 'POST', 'equip', { slot: 'ao', item: 'ao_vang' })).status === 403);
r = await call(A.token, 'POST', 'equip', { slot: 'dem', item: 'bd_vang' });
check('trang bị bồ đoàn vàng', r.equip?.dem === 'bd_vang', r);

console.log('6. Bạn đồng tu, chặn, trò chuyện');
r = await call(A.token, 'POST', 'chat/community', { text: 'Chúc mọi người bình an', zone: 'yard' });
check('gửi tin cộng đồng ngoài sân', r.id > 0, r);
r = await call(A.token, 'POST', 'chat/community', { text: 'Xin chào', zone: 'hall' });
check('trong chính điện không gửi được', r.status === 403 && r.error === 'hall', r);
tick(1); r = await call(A.token, 'POST', 'chat/community', { text: 'Tin thứ hai', zone: 'yard' });
check('gửi dồn dập bị giới hạn tần suất', r.status === 429, r);
tick(4); check('lời lẽ thô tục bị chặn', (await call(A.token, 'POST', 'chat/community', { text: 'đồ ngu', zone: 'yard' })).error === 'words');
check('đường dẫn bị chặn', (await call(A.token, 'POST', 'chat/community', { text: 'xem www.abc.com', zone: 'yard' })).error === 'link');
let c = await call(B.token, 'GET', 'chat/community');
check('B đọc được tin của A', c.messages.some(m => m.sender === A.id));
for (let i = 1; i <= 3; i++) { tick(4); r = await call(B.token, 'POST', 'chat/dm/' + A.id, { text: 'Làm quen ' + i, zone: 'yard' }); }
check('chưa kết bạn gửi được 3 lời làm quen', r.id > 0, r);
tick(4); r = await call(B.token, 'POST', 'chat/dm/' + A.id, { text: 'Làm quen 4', zone: 'yard' });
check('lời làm quen thứ 4 bị chặn', r.error === 'not_friend', r);
meA = await call(A.token, 'GET', 'me');
check('A thấy 3 tin chưa đọc', meA.unread.dm === 3, meA.unread);
r = await call(A.token, 'GET', 'chat/dm/' + B.id);
check('A đọc tin riêng → hết chưa đọc', r.messages.length === 3 && (await call(A.token, 'GET', 'me')).unread.dm === 0);
r = await call(A.token, 'POST', 'friends/request', { to: 'BA-' + B.id });
check('A mời B kết bạn bằng mã BA-…', r.status === 'outgoing', r);
check('B thấy lời mời', (await call(B.token, 'GET', 'friends')).incoming.some(f => f.id === A.id));
r = await call(B.token, 'POST', 'friends/respond', { from: A.id, accept: true });
check('B chấp nhận', r.status === 'accepted');
tick(4); r = await call(B.token, 'POST', 'chat/dm/' + A.id, { text: 'Giờ là bạn rồi', zone: 'yard' });
check('đã kết bạn thì trò chuyện tiếp', r.id > 0, r);

console.log('7. Tặng quà');
r = await call(A.token, 'POST', 'gift', { to: B.id, item: 'qua_huong', ref: 'gift-0001-abc' });
check('A tặng B một nén hương', r.ok && r.inventory.qua_huong === 2, r);
r = await call(A.token, 'POST', 'gift', { to: B.id, item: 'qua_huong', ref: 'gift-0001-abc' });
check('gửi lại cùng ref không tặng thêm', r.ok && r.inventory.qua_huong === 2, r);
const meB = await call(B.token, 'GET', 'me');
check('B nhận 4 nén (3 mỗi ngày + 1 quà), có thông báo quà', meB.inventory.qua_huong === 4 && meB.unread.gifts === 1, meB);
check('tặng món không có → 402', (await call(A.token, 'POST', 'gift', { to: B.id, item: 'qua_khan', ref: ref() })).status === 402);

console.log('8. Chặn & báo cáo');
r = await call(A.token, 'POST', 'block', { id: B.id });
check('A chặn B', r.blocked === true);
tick(4); check('B không gửi tin riêng được cho A', (await call(B.token, 'POST', 'chat/dm/' + A.id, { text: 'Chào', zone: 'yard' })).error === 'blocked');
check('chặn thì hủy kết bạn', (await call(B.token, 'GET', 'friends')).friends.length === 0);
tick(4); await call(B.token, 'POST', 'chat/community', { text: 'Tin của B', zone: 'yard' });
c = await call(A.token, 'GET', 'chat/community');
check('A không còn thấy tin cộng đồng của B', !c.messages.some(m => m.sender === B.id));
check('báo cáo cần lý do hợp lệ', (await call(B.token, 'POST', 'report', { target: A.id, reason: 'x' })).status === 400);
check('báo cáo tên chưa phù hợp', (await call(B.token, 'POST', 'report', { target: A.id, reason: 'ten' })).ok);

console.log('9. Bảng xếp hạng, hồ sơ, góp ý');
const lb = await call(B.token, 'GET', 'leaderboard?board=sen&period=7d');
check('A đứng đầu bảng búp sen', lb.rows[0]?.id === A.id && lb.rows[0].level >= 1, lb);
const prof = await call(B.token, 'GET', 'users/' + A.id);
check('hồ sơ A có thống kê 3 lần lạy, chuỗi 1 ngày', prof.stats.lay === 3 && prof.stats.streak === 1 &&prof.user.equip.dem === 'bd_vang', prof);
check('góp ý hợp lệ', (await call(A.token, 'POST', 'feedback', { category: 'dexuat', text: 'Thêm tiếng chim buổi sáng' })).ok);
check('góp ý quá ngắn bị chặn', (await call(A.token, 'POST', 'feedback', { category: 'loi', text: 'abc' })).status === 400);
// Đăng ký lớp ở khuôn viên mới (bảng thông báo KHUÔN VIÊN MỚI)
const SU = 'khoa2026', su = (tk, body) => call(tk, 'POST', 'signups', { campaign: SU, ...body });
let sg = await call(null, 'GET', 'signups?c=' + SU);
check('đăng ký lớp: xem số người không cần đăng nhập', sg.counts?.vo === 0 && sg.counts?.tu === 0 && sg.mine.length === 0 && sg.closed === false, sg);
check('đăng ký lớp: cần tài khoản để đăng ký', (await su(null, { choice: 'vo' })).status === 401);
sg = await su(A.token, { choice: 'vo', contact: 'zalo A' });
check('đăng ký học võ Thiếu Lâm → đếm 1, ghi nhận liên hệ', sg.ok && sg.counts.vo === 1 && sg.mine.includes('vo') && sg.contact === 'zalo A', sg);
check('đăng ký lại cùng lớp không đếm trùng', (await su(A.token, { choice: 'vo' })).counts.vo === 1);
sg = await su(A.token, { choice: 'tu' });
check('đăng ký thêm khóa tu: cả hai lớp, dùng lại liên hệ cũ', sg.counts.tu === 1 && sg.mine.length === 2 && (await env.DB.prepare("SELECT contact FROM signups WHERE user_id=? AND choice='tu'").bind(A.id).first())?.contact === 'zalo A', sg);
check('người khác đăng ký → số người tăng', (await su(B.token, { choice: 'vo' })).counts.vo === 2);
sg = await su(A.token, { choice: 'vo', on: false });
check('hủy đăng ký một lớp', sg.counts.vo === 1 && sg.mine.join() === 'tu', sg);
check('lớp / đợt không hợp lệ bị từ chối', (await su(A.token, { choice: 'xx' })).status === 400 && (await call(A.token, 'POST', 'signups', { campaign: 'zz', choice: 'vo' })).status === 400);
{ const keep = clock; clock = Date.UTC(2026, 11, 31, 17); // 0 giờ 01/01/2027 giờ Việt Nam
  check('hết ngày 31/12/2026 (giờ VN) → khóa sổ', (await su(B.token, { choice: 'tu' })).error === 'closed' && (await call(null, 'GET', 'signups?c=' + SU)).closed === true);
  clock = Date.UTC(2026, 11, 31, 16, 59); check('23:59 ngày 31/12 giờ VN vẫn nhận', (await call(null, 'GET', 'signups?c=' + SU)).closed === false); clock = keep; }
check('đăng ký ủng hộ tác giả (loại ungho) gửi được', (await call(A.token, 'POST', 'feedback', { category: 'ungho', text: '[Ủng hộ chi phí máy chủ] Tôi muốn ủng hộ nâng cấp máy chủ', contact: 'zalo 09xx' })).ok);

console.log('9b. Người chơi đang ở chùa');
await call(A.token, 'POST', 'block', { id: B.id, block: false });
const C = await call(null, 'POST', 'auth/anon', { name: 'Tuệ An', unit: 'Khách' }, '10.0.0.2');
r = await call(B.token, 'POST', 'presence', { x: 3, z: 12, yaw: 1, zone: 'yard', pose: '' });
r = await call(C.token, 'POST', 'presence', { x: -4, z: 8, yaw: 0, zone: 'yard', pose: 'work' });
check('C thấy B đang ở chùa kèm tư trang', r.players.some(p => p.id === B.id && p.equip.ao && p.name === 'An Nhiên'), r);
check('vị trí vô lý bị từ chối', (await call(C.token, 'POST', 'presence', { x: 9999, z: 0 })).status === 400);
await call(C.token, 'POST', 'block', { id: B.id });
r = await call(C.token, 'POST', 'presence', { x: -4, z: 8 });
check('đã chặn thì không thấy nhau', !r.players.some(p => p.id === B.id));
tick(25); r = await call(A.token, 'POST', 'presence', { x: 0, z: 0 });
check('quá 20 giây không cập nhật thì coi như đã rời chùa', !r.players.some(p => p.id === B.id));

console.log('10. Giới hạn trong ngày');
s = null; let got = 0;
for (let i = 0; i < 8; i++) { const st = await call(A.token, 'POST', 'session/start', { action: 'khan' }); tick(7); const f = await call(A.token, 'POST', 'session/finish', { sid: st.sid }); if (f.amount > 0) got++; }
check('khấn nguyện chỉ ghi nhận 6 lần/ngày', got === 6, got);

// =====================================================================
// V2: cấp 1–99, vật phẩm mở khóa, Google OAuth, liên kết / xung đột / hợp nhất, đồng bộ
// =====================================================================
const { levelFor, xpAtLevel, progressFor, MAX_LEVEL, ITEMS } = await import('../public/js/catalog.js');
async function call2(method, path, { token, cookie, body, xba = true, ip = '10.0.1.1' } = {}) {
  const h = { 'content-type': 'application/json', 'cf-connecting-ip': ip }; if (token) h.authorization = 'Bearer ' + token; if (cookie) h.cookie = 'ba_s=' + cookie; if (xba) h['x-ba'] = '1';
  const r = await handle(new Request('http://x/api/' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env);
  const sc = r.headers.get('set-cookie') || ''; const m = sc.match(/ba_s=([A-Za-z0-9_-]*)/);
  return { status: r.status, cookie: m ? m[1] : undefined, setCookie: sc, ...(await r.json()) };
}
const giveXP = async (uid, amount, tag) => env.DB.prepare("INSERT INTO ledger(user_id,kind,action,amount,ref,created_at) VALUES(?,'earn','test',?,?,?)").bind(uid, amount, 'xp-' + tag, clock).run();

console.log('11. Bảng 99 cấp');
let mono = true; for (let L = 2; L <= MAX_LEVEL; L++) if (xpAtLevel(L) - xpAtLevel(L - 1) <= xpAtLevel(L - 1) - xpAtLevel(Math.max(1, L - 2)) && L > 2) mono = false;
check('XP cần tăng dần theo từng cấp, có đúng 99 cấp', mono && levelFor(1e12) === 99 && levelFor(0) === 1);
check('mốc cấp khớp bảng (đủ XP lên cấp, thiếu 1 XP thì chưa)', [2, 10, 50, 99].every(L => levelFor(xpAtLevel(L)) === L && levelFor(xpAtLevel(L) - 1) === L - 1));
const p = progressFor(xpAtLevel(10) + 5); check('thanh tiến trình: XP trong cấp và XP cần', p.level === 10 && p.into === 5 && p.need === xpAtLevel(11) - xpAtLevel(10), p);

console.log('12. Trang phục, nhân vật, mở khóa theo cấp (máy chủ quyết định)');
const D = await call(null, 'POST', 'auth/anon', { name: 'Diệu Hạnh', unit: 'Ban QLDA Cảng HKQT Long Thành' }, '10.0.0.3');
let meD = await call(D.token, 'GET', 'me');
check('tài khoản mới: nhân vật nam, trang phục cơ bản, đơn vị Long Thành', meD.user.equip.gt === 'nam' && meD.user.equip.phuc === 'nam_coban' && meD.user.unit === 'Ban QLDA Cảng HKQT Long Thành', meD.user);
check('chưa đủ cấp: không trang bị được chuông tay', (await call(D.token, 'POST', 'equip', { slot: 'cam', item: 'cam_chuong' })).error === 'level');
check('vật phẩm mở khóa không đổi được bằng búp sen', (await call(D.token, 'POST', 'shop/buy', { item: 'cam_chuong', ref: ref() })).error === 'unlock_only');
check('client không tự cộng XP cộng đồng', (await call(D.token, 'POST', 'earn', { action: 'congdong', ref: ref() })).status === 400);
check('client không mở phiên cho hoạt động máy chủ tự ghi', (await call(D.token, 'POST', 'session/start', { action: 'congdong' })).status === 400);
r = await call(D.token, 'POST', 'equip', { slot: 'gt', item: 'nu' });
check('chọn nhân vật nữ → tự về trang phục cơ bản nữ', r.equip?.gt === 'nu' && r.equip.phuc === 'nu_coban', r);
check('không mặc được đồ nam khi là nhân vật nữ', (await call(D.token, 'POST', 'equip', { slot: 'phuc', item: 'nam_tusi' })).error === 'gender');
check('giới tính lạ bị từ chối', (await call(D.token, 'POST', 'equip', { slot: 'gt', item: 'x' })).status === 400);
await giveXP(D.id, xpAtLevel(30), 'd30');
meD = await call(D.token, 'GET', 'me');
check('đạt cấp 30: có áo dài xanh, chuông, đèn lồng; chưa có áo dài đỏ (cấp 50)', meD.level === 30 && meD.inventory.nu_xanh && meD.inventory.cam_chuong && meD.inventory.cam_den && !meD.inventory.nu_do, { level: meD.level });
r = await call(D.token, 'POST', 'equip', { slot: 'phuc', item: 'nu_xanh' }); check('mặc áo dài xanh thanh nhã', r.equip?.phuc === 'nu_xanh', r);
check('áo dài đỏ cấp 50 vẫn bị chặn', (await call(D.token, 'POST', 'equip', { slot: 'phuc', item: 'nu_do' })).error === 'level');
r = await call(D.token, 'POST', 'equip', { slot: 'cam', item: 'cam_den' }); check('cầm đèn lồng', r.equip?.cam === 'cam_den', r);
r = await call(D.token, 'POST', 'equip', { slot: 'cam', item: null }); check('bỏ vật cầm tay', r.equip?.cam === null, r);
await giveXP(D.id, xpAtLevel(99), 'd99');
meD = await call(D.token, 'GET', 'me');
check('cấp 99: có hào quang Viên Mãn và áo dài Viên Mãn', meD.level === 99 && meD.inventory.hao_hq99 && meD.inventory.nu_caocap, meD.level);

console.log('13. Google OAuth: xác minh ID token');
const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
env.GOOGLE_JWKS = { keys: [{ ...(await crypto.subtle.exportKey('jwk', kp.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' }] }; env.GOOGLE_CLIENT_ID = 'test-client.apps.googleusercontent.com';
const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
async function idToken(sub, { aud = env.GOOGLE_CLIENT_ID, exp = Math.floor(clock / 1000) + 3600, email = sub + '@gmail.com', name = 'Người ' + sub, key = kp.privateKey } = {}) {
  const h = b64({ alg: 'RS256', kid: 'k1', typ: 'JWT' }), pl = b64({ iss: 'https://accounts.google.com', aud, sub, email, email_verified: true, name, iat: Math.floor(clock / 1000), exp });
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(h + '.' + pl)); return h + '.' + pl + '.' + Buffer.from(sig).toString('base64url');
}
const other = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
check('chữ ký giả bị từ chối', (await call2('POST', 'auth/google', { body: { credential: await idToken('g1', { key: other.privateKey }) } })).status === 401);
check('sai client ID (aud) bị từ chối', (await call2('POST', 'auth/google', { body: { credential: await idToken('g1', { aud: 'khac' }) } })).status === 401);
check('token hết hạn bị từ chối', (await call2('POST', 'auth/google', { body: { credential: await idToken('g1', { exp: Math.floor(clock / 1000) - 600 }) } })).status === 401);
check('mã thử dev: bị từ chối khi chưa bật GOOGLE_DEV_LOGIN', (await call2('POST', 'auth/google', { body: { credential: 'dev:abc:a@b.c:X' } })).status === 400);
let G = await call2('POST', 'auth/google', { body: { credential: await idToken('g1'), unit: 'Cảng HKQT Nội Bài' } });
check('Google mới → tạo tài khoản, đặt cookie HttpOnly, không trả mã phiên trong nội dung', G.status === 'created' && G.cookie && /HttpOnly/.test(G.setCookie) && /SameSite=Lax/.test(G.setCookie) && G.token === undefined && G.email === 'g1••@gmail.com', G);
let gMe = await call2('GET', 'me', { cookie: G.cookie });
check('cookie đăng nhập được, tài khoản ghi nhận Google', gMe.account?.google === true && gMe.account.session === 'device' && gMe.user.unit === 'Cảng HKQT Nội Bài', gMe.account);
check('POST bằng cookie thiếu header x-ba bị chặn (CSRF)', (await call2('POST', 'me/update', { cookie: G.cookie, body: { name: 'Thử' }, xba: false })).error === 'csrf');
const G2 = await call2('POST', 'auth/google', { body: { credential: await idToken('g1') } });
check('đăng nhập lại trên thiết bị khác → cùng tài khoản, phiên riêng', G2.user.id === G.user.id && G2.cookie !== G.cookie && (await call2('GET', 'me', { cookie: G.cookie })).status === 200);

console.log('14. Khách liên kết Google · xung đột · hợp nhất');
const E = await call(null, 'POST', 'auth/anon', { name: 'Khách Một', unit: 'Khách' }, '10.0.0.4');
await giveXP(E.id, 500, 'e'); const eBal = (await call(E.token, 'GET', 'me')).balance;
let L = await call2('POST', 'auth/google', { token: E.token, body: { credential: await idToken('g2'), dry: true } });
check('xem trước liên kết (dry) không thay đổi gì', L.status === 'will_link' && L.guest.earned === 500 && (await call(E.token, 'GET', 'me')).status === 200, L);
L = await call2('POST', 'auth/google', { token: E.token, body: { credential: await idToken('g2') } });
check('liên kết khách với Google: giữ nguyên tài khoản và số dư', L.status === 'linked' && L.user.id === E.id && L.user.balance === eBal && L.cookie, L);
check('mã phiên khách cũ trong localStorage thôi hiệu lực', (await call(E.token, 'GET', 'me')).status === 401);
const eCookie = L.cookie;
const F = await call(null, 'POST', 'auth/anon', { name: 'Khách Hai', unit: 'Khách' }, '10.0.0.5'); await giveXP(F.id, 300, 'f');
let X = await call2('POST', 'auth/google', { token: F.token, body: { credential: await idToken('g2') } });
check('khách có tiến trình + Google đã gắn tài khoản khác → hỏi, không ghi đè', X.status === 'conflict' && X.guest.earned === 300 && X.account.id === E.id && !X.cookie, X);
check('sau khi hỏi, dữ liệu khách vẫn nguyên', (await call(F.token, 'GET', 'me')).earned === 300);
X = await call2('POST', 'auth/google', { token: F.token, body: { credential: await idToken('g2'), resolve: 'switch' } });
check('chọn "dùng tài khoản Google": chuyển sang, tài khoản khách giữ nguyên', X.status === 'switched' && X.user.id === E.id && (await call(F.token, 'GET', 'me')).earned === 300, X);
await call(F.token, 'POST', 'me/data', { data: { prayers: [{ text: 'Cầu an F', date: '2026-11-01' }], totalLay: 9 }, rev: 0 });
await call2('POST', 'me/data', { cookie: eCookie, body: { data: { prayers: [{ text: 'Cầu an E', date: '2026-11-02' }], totalLay: 4 }, rev: 0 } });
await call(F.token, 'POST', 'signups', { campaign: 'khoa2026', choice: 'vo', contact: 'F mail' }); await call(F.token, 'POST', 'signups', { campaign: 'khoa2026', choice: 'tu' });
await call2('POST', 'signups', { cookie: eCookie, body: { campaign: 'khoa2026', choice: 'vo' } });
X = await call2('POST', 'auth/google', { token: F.token, body: { credential: await idToken('g2'), resolve: 'merge' } });
const eAfter = await call2('GET', 'me', { cookie: X.cookie });
{ const g = await call2('GET', 'signups?c=khoa2026', { cookie: X.cookie });
  check('hợp nhất tài khoản: đăng ký lớp chuyển sang, không đếm trùng', g.mine.length === 2 && g.counts.vo === 2 && g.counts.tu === 2 && !(await env.DB.prepare('SELECT 1 AS x FROM signups WHERE user_id=?').bind(F.id).first()), g); }
check('chọn "hợp nhất": XP cộng dồn, khách bị khóa đăng nhập', X.status === 'merged' && eAfter.earned === 800 && (await call(F.token, 'GET', 'me')).error === 'merged', { st: X.status, earned: eAfter.earned });
const dataE = await call2('GET', 'me/data', { cookie: X.cookie });
check('hợp nhất dữ liệu tu tập: gộp sổ cầu an, bộ đếm lấy lớn hơn', dataE.data.prayers.length === 2 && dataE.data.totalLay === 9, dataE.data);

console.log('15. Đồng bộ dữ liệu, đăng xuất, nội dung');
let s1 = await call2('POST', 'me/data', { cookie: G.cookie, body: { data: { totalNiemPhat: 10, playerName: 'A', graphicsSetting: 'low', localEarned: 99999 }, rev: 0 } });
check('chỉ lưu khóa được phép (bỏ cài đặt thiết bị, điểm tạm ngoại tuyến)', s1.data.totalNiemPhat === 10 && s1.data.graphicsSetting === undefined && s1.data.localEarned === undefined, s1);
let s2 = await call2('POST', 'me/data', { cookie: G2.cookie, body: { data: { totalNiemPhat: 3, prayers: [{ text: 'Từ máy 2', date: '2026-11-03' }] }, rev: 0 } });
check('hai thiết bị ghi lệch phiên bản → hợp nhất, không mất dữ liệu', s2.merged && s2.data.totalNiemPhat === 10 && s2.data.prayers.length === 1 && s2.rev === 2, s2);
check('gói đồng bộ quá lớn bị từ chối', (await call2('POST', 'me/data', { cookie: G.cookie, body: { data: { prayers: Array.from({ length: 60 }, (_, i) => ({ text: 'x'.repeat(290) + i, date: '2026' })), fortunes: Array.from({ length: 40 }, (_, i) => ({ text: 'y'.repeat(290) + i, date: '2026' })), learn: Object.fromEntries(Array.from({ length: 80 }, (_, i) => ['k' + i, 'z'.repeat(400)])) }, rev: 99 } })).status === 413);
check('khách không "đăng xuất" được (tránh mất tài khoản)', (await call(C.token, 'POST', 'auth/logout', {})).error === 'guest');
const out = await call2('POST', 'auth/logout', { cookie: G.cookie });
check('đăng xuất: xóa phiên, xóa cookie', out.ok && /Max-Age=0/.test(out.setCookie) && (await call2('GET', 'me', { cookie: G.cookie })).status === 401 && (await call2('GET', 'me', { cookie: G2.cookie })).status === 200);
check('thông báo: mặc định không ghi đè', (await call2('GET', 'content/notices')).notices === null);
await env.DB.prepare("INSERT INTO settings(k,v,updated_at) VALUES('notices',?,?)").bind(JSON.stringify({ notices: [{ id: 'x', title: 'T' }] }), clock).run();
check('thông báo: ghi đè từ bảng settings không cần sửa code', (await call2('GET', 'content/notices')).notices?.[0]?.title === 'T');
check('dữ liệu tài khoản V1 không bị đổi (A vẫn còn búp sen, đồ đã đổi)', (await call(A.token, 'GET', 'me')).inventory.bd_vang === 1);

console.log('16. Trang quản trị');
async function adm(method, path, { cookie, body, xba = true } = {}) {
  const h = { 'content-type': 'application/json', 'cf-connecting-ip': '10.0.9.9' }; if (cookie) h.cookie = 'ba_admin=' + cookie; if (xba) h['x-ba'] = '1';
  const r = await handle(new Request('http://x/api/admin/' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env);
  const m = (r.headers.get('set-cookie') || '').match(/ba_admin=([A-Za-z0-9_-]*)/);
  return { http: r.status, cookie: m ? m[1] : undefined, setCookie: r.headers.get('set-cookie') || '', ...(await r.json()) };
}
check('chưa cấu hình ADMIN_EMAILS → không đăng nhập quản trị được', (await adm('POST', 'login', { body: { credential: await idToken('qt', { email: 'quantri@gmail.com' }) } })).http === 503);
env.ADMIN_EMAILS = 'QuanTri@gmail.com, khac@acv.vn';
check('email không có trong danh sách → 403', (await adm('POST', 'login', { body: { credential: await idToken('x9', { email: 'nguoila@gmail.com' }) } })).error === 'admin_denied');
check('chưa đăng nhập → 401', (await adm('GET', 'stats')).http === 401);
const usersBefore = (await env.DB.prepare('SELECT COUNT(*) AS c FROM users').first()).c;
const AL = await adm('POST', 'login', { body: { credential: await idToken('qt', { email: 'quantri@gmail.com' }) } });
check('quản trị viên đăng nhập: cookie HttpOnly SameSite=Strict, không tạo tài khoản game', AL.http === 200 && AL.cookie && /SameSite=Strict/.test(AL.setCookie) && /Path=\/api\/admin/.test(AL.setCookie) && (await env.DB.prepare('SELECT COUNT(*) AS c FROM users').first()).c === usersBefore, AL);
const ac = AL.cookie;
check('cookie quản trị không dùng được cho API game', (await call2('GET', 'me', { cookie: ac })).status === 401);
const st = await adm('GET', 'stats', { cookie: ac });
check('thống kê: có tổng người dùng, liên kết Google, đơn vị', st.users > 0 && st.google >= 2 && Array.isArray(st.units) && st.units.length > 0, st);
check('thống kê theo ngày: mỗi ngày một cột, không trùng', st.daily.length >= 1 && st.daily.length <= 14 && new Set(st.daily.map(d => d.day)).size === st.daily.length, st.daily);
let ul = await adm('GET', 'users?q=Long%20Th%C3%A0nh', { cookie: ac });
check('tìm người dùng theo đơn vị', ul.rows.some(x => x.id === D.id) && ul.rows.every(x => /Long Thành/.test(x.unit)), ul.total);
ul = await adm('GET', 'users?filter=google&sort=xp', { cookie: ac });
check('lọc người đã liên kết Google, sắp theo XP (có email, cấp)', ul.rows.length >= 2 && ul.rows.every(x => x.email) && ul.rows[0].earned >= ul.rows[ul.rows.length - 1].earned, ul.rows.map(x => [x.id, x.earned]));
const det = await adm('GET', 'users/' + A.id, { cookie: ac });
check('chi tiết người dùng: ví, sổ ghi, tin nhắn', det.user.id === A.id && det.wallet.earned > 0 && det.ledger.length > 0 && Array.isArray(det.messages), det.user);
check('POST thiếu x-ba bị chặn (CSRF)', (await adm('POST', 'users/ban', { cookie: ac, body: { id: A.id, banned: true }, xba: false })).error === 'csrf');
check('khóa tài khoản A', (await adm('POST', 'users/ban', { cookie: ac, body: { id: A.id, banned: true, reason: 'thử' } })).banned === true);
check('A bị khóa không dùng được app', (await call(A.token, 'GET', 'me')).error === 'banned');
await adm('POST', 'users/ban', { cookie: ac, body: { id: A.id, banned: false } });
check('mở khóa A', (await call(A.token, 'GET', 'me')).status === 200);
check('đổi tên phản cảm bị lọc', (await adm('POST', 'users/rename', { cookie: ac, body: { id: C.id, name: 'đồ ngu' } })).http === 400);
check('đổi tên người dùng', (await adm('POST', 'users/rename', { cookie: ac, body: { id: C.id, name: 'Tuệ Minh' } })).name === 'Tuệ Minh');
const rp = await adm('GET', 'reports', { cookie: ac });
check('danh sách báo cáo chưa xử lý', rp.rows.length >= 1 && rp.rows[0].reason_label, rp.rows.length);
await adm('POST', 'reports/resolve', { cookie: ac, body: { id: rp.rows[0].id, action: 'dismiss' } });
check('xử lý báo cáo → chuyển sang đã xử lý', !(await adm('GET', 'reports', { cookie: ac })).rows.some(x => x.id === rp.rows[0].id) && (await adm('GET', 'reports?status=done', { cookie: ac })).rows.some(x => x.id === rp.rows[0].id));
const fbl = await adm('GET', 'feedback', { cookie: ac });
{ const s = await adm('GET', 'signups?c=khoa2026', { cookie: ac });
  check('quản trị: danh sách đăng ký lớp kèm tên, đơn vị, liên hệ', s.campaign?.options?.length === 2 && s.counts?.vo === 2 && s.counts?.tu === 2 && s.rows.length === 4 && s.rows.some(x => x.user_id === A.id && x.choice === 'tu' && x.name === 'Minh Tâm' && x.contact === 'zalo A'), s);
  const n2 = await adm('POST', 'notices', { cookie: ac, body: { notices: [{ id: 'kv', x: 3.6, z: -34, title: 'KHUÔN VIÊN MỚI', signup: 'khoa2026', loginPopup: true }, { id: 'k2', x: 1, z: 1, signup: 'khong-co' }] } });
  check('bảng thông báo giữ nút đăng ký hợp lệ, bỏ mã đợt lạ', n2.notices?.[0]?.signup === 'khoa2026' && n2.notices[0].loginPopup === true && !('signup' in n2.notices[1]), n2); }
check('quản trị thấy nhãn "Đăng ký ủng hộ tác giả"', fbl.rows.some(x => x.category === 'ungho' && x.category_label.startsWith('Đăng ký ủng hộ') && x.contact === 'zalo 09xx'));
check('góp ý: xem và đánh dấu đã xử lý', fbl.rows.length >= 1 && (await adm('POST', 'feedback/done', { cookie: ac, body: { id: fbl.rows[0].id } })).ok && (await adm('GET', 'feedback', { cookie: ac })).rows.length === fbl.rows.length - 1);
const nt = await adm('POST', 'notices', { cookie: ac, body: { notices: [{ id: 'thu', x: 5, z: 68, facing: -35, title: 'THÔNG BÁO MỚI', board: ['Dòng 1'], body: ['Nội dung <b>đậm</b>'], highlight: '01/01', showFrom: '2026-12-01' }] } });
check('lưu bảng thông báo → trò chơi nhận nội dung mới', nt.ok && (await call2('GET', 'content/notices')).notices?.[0]?.title === 'THÔNG BÁO MỚI');
check('tọa độ bảng vô lý bị từ chối', (await adm('POST', 'notices', { cookie: ac, body: { notices: [{ x: 9999, z: 0 }] } })).http === 400);
await adm('POST', 'notices/reset', { cookie: ac });
check('khôi phục thông báo mặc định (bỏ ghi đè)', (await call2('GET', 'content/notices')).notices === null);
check('"Có gì mới": chưa ghi đè → trò chơi dùng file mặc định', (await call2('GET', 'content/changelog')).updates === null);
check('"Có gì mới": chưa đăng nhập quản trị → 401', (await adm('POST', 'changelog', { body: { updates: [] } })).http === 401);
{ const cl = await adm('POST', 'changelog', { cookie: ac, body: { updates: [
    { id: '2026-11-11', date: '11/11/2026', title: 'Cập nhật 11/11', items: [{ icon: '🛕', text: 'Chính điện mở rộng' }, { icon: '', text: '  ' }, { icon: '🚣🚣🚣🚣🚣', text: 'Thuyền <b>vòng</b>' }] },
    { id: '2026-11-11', title: 'Trùng mã', items: [{ icon: '🎫', text: 'Quầy vé' }] }] } });
  check('"Có gì mới": lưu, bỏ dòng trống, cắt biểu tượng dài, mã đợt trùng được đổi', cl.ok && cl.updates[0].items.length === 2 && cl.updates[0].items[1].icon.length <= 8 && cl.updates[1].id !== cl.updates[0].id, cl.updates);
  const pub = await call2('GET', 'content/changelog');
  check('"Có gì mới": trò chơi nhận nội dung mới, đợt đầu là đợt mới nhất', pub.updates?.[0]?.id === '2026-11-11' && pub.updates[0].items[0].icon === '🛕', pub);
  check('"Có gì mới": đợt không có dòng nào bị từ chối', (await adm('POST', 'changelog', { cookie: ac, body: { updates: [{ id: 'x', title: 'Rỗng', items: [] }] } })).http === 400);
  check('"Có gì mới": quá 12 đợt bị từ chối', (await adm('POST', 'changelog', { cookie: ac, body: { updates: Array.from({ length: 13 }, (_, i) => ({ id: 'd' + i, items: [{ text: 'a' }] })) } })).http === 400);
  await adm('POST', 'changelog/reset', { cookie: ac });
  check('"Có gì mới": khôi phục mặc định', (await call2('GET', 'content/changelog')).updates === null); }
const del = await call(null, 'POST', 'auth/anon', { name: 'Cần Xóa', unit: 'Khách' }, '10.0.0.8'); await giveXP(del.id, 50, 'del');
await call(del.token, 'POST', 'feedback', { category: 'khac', text: 'Xin xóa dữ liệu của tôi' }); await call(del.token, 'POST', 'signups', { campaign: 'khoa2026', choice: 'vo' });
check('xóa cần nhập lại đúng mã', (await adm('POST', 'users/delete', { cookie: ac, body: { id: del.id, confirm: 'SAIMAXXX' } })).error === 'confirm');
check('xóa vĩnh viễn tài khoản theo yêu cầu', (await adm('POST', 'users/delete', { cookie: ac, body: { id: del.id, confirm: 'BA-' + del.id } })).ok
  && !(await env.DB.prepare('SELECT 1 AS x FROM users WHERE id=?').bind(del.id).first()) && !(await env.DB.prepare('SELECT 1 AS x FROM ledger WHERE user_id=?').bind(del.id).first()) && !(await env.DB.prepare('SELECT 1 AS x FROM feedback WHERE user_id=?').bind(del.id).first()) && !(await env.DB.prepare('SELECT 1 AS x FROM signups WHERE user_id=?').bind(del.id).first()));
{ // Cộng / trừ búp sen, XP, lên cấp
  const g = await call(null, 'POST', 'auth/anon', { name: 'Được Buff', unit: 'Khách' }, '10.0.0.9'); await giveXP(g.id, 30, 'buff');
  const me0 = await call(g.token, 'GET', 'me'), lb0 = (await call(g.token, 'GET', 'leaderboard?period=all')).me.score;
  const bal0 = me0.balance, xp0 = me0.earned;
  const grant = body => adm('POST', 'users/grant', { cookie: ac, body: { id: g.id, ...body } });
  let r = await grant({ type: 'sen', amount: 500, reason: 'quà sự kiện' });
  check('cộng 500 búp sen: số dư tăng, XP giữ nguyên', r.ok && r.wallet.balance === bal0 + 500 && r.wallet.earned === xp0, [r, bal0, xp0]);
  check('trừ quá số dư bị từ chối', (await grant({ type: 'sen', amount: -(bal0 + 501) })).http === 400);
  r = await grant({ type: 'sen', amount: -200 });
  check('trừ 200 búp sen', r.ok && r.wallet.balance === bal0 + 300, r);
  r = await grant({ type: 'xp', amount: 1000 });
  check('cộng 1000 XP: cấp tăng, số dư búp sen giữ nguyên', r.ok && r.wallet.earned === xp0 + 1000 && r.wallet.balance === bal0 + 300 && r.wallet.level === levelFor(xp0 + 1000), r);
  r = await grant({ type: 'xp', level: 20 });
  check('đưa lên đúng cấp 20', r.ok && r.wallet.level === 20 && r.wallet.earned === xpAtLevel(20), r);
  check('đang ở đúng mốc cấp → báo lỗi', (await grant({ type: 'xp', level: 20 })).http === 400);
  r = await grant({ type: 'xp', level: 5 });
  check('hạ xuống cấp 5', r.ok && r.wallet.level === 5 && r.wallet.earned === xpAtLevel(5), r);
  check('trừ XP quá mức hiện có bị từ chối', (await grant({ type: 'xp', amount: -(xpAtLevel(5) + 1) })).http === 400);
  check('cấp ngoài 1–99 / loại lạ / số 0 bị từ chối', (await grant({ type: 'xp', level: 100 })).http === 400 && (await grant({ type: 'vip', amount: 5 })).http === 400 && (await grant({ type: 'sen', amount: 0 })).http === 400);
  const me1 = await call(g.token, 'GET', 'me');
  check('người chơi thấy cấp / búp sen mới', me1.level === 5 && me1.user.level === 5 && me1.balance === bal0 + 300, [me1.level, me1.balance]);
  const keepClock = clock; tick(16 * 60); // qua hạn lưu bảng (15 phút) để bảng tính lại
  const lb1 = await call(g.token, 'GET', 'leaderboard?period=all'), lbB = await call(g.token, 'GET', 'leaderboard'), lbOld = await call(g.token, 'GET', 'leaderboard?period=7d');
  clock = keepClock;
  check('tab Đã kiếm: XP quản trị (cả cộng lẫn trừ) tính vào, đồng bộ với XP', lb1.period === 'all' && lb1.me.score === lb0 + xpAtLevel(5) - xp0, [lb0, xp0, lb1.me]);
  check('tab mặc định của bảng Búp sen là Số dư = búp sen đang có (gồm sen quản trị)', lbB.period === 'balance' && lbB.me.score === bal0 + 300, [lbB.period, lbB.me, bal0]);
  check('app cũ gửi period=7d cho bảng Búp sen → nhận bảng Số dư', lbOld.period === 'balance' && lbOld.me.score === lbB.me.score, lbOld.period);
  check('bảng Công quả vẫn có 7 ngày qua', (await call(g.token, 'GET', 'leaderboard?board=congqua')).period === '7d');
  check('người được cộng XP xuất hiện trên bảng (tính lại bảng)', lb1.rows.some(x => x.id === g.id && x.score === lb1.me.score) || lb1.rows.length >= 50, lb1.rows.map(x => [x.id, x.score]));
  check('búp sen quản trị và XP quản trị không tính vào bảng Công quả', (await call(g.token, 'GET', 'leaderboard?board=congqua&period=all')).me.score === 0);
  const ul2 = await adm('GET', 'users?q=' + g.id, { cookie: ac });
  check('danh sách quản trị hiện cấp theo XP đã buff', ul2.rows[0]?.level === 5 && ul2.rows[0].balance === bal0 + 300, ul2.rows[0]);
  const dg = await adm('GET', 'users/' + g.id, { cookie: ac });
  check('sổ ghi có dòng quản trị (sen ở amount, XP ở qty)', dg.ledger.some(l => l.kind === 'admin' && l.amount === 500) && dg.ledger.some(l => l.kind === 'adminxp' && l.qty === 1000 && l.amount === 0), dg.ledger.slice(0, 6));
  // "Đặt bằng": nhập con số mong muốn, máy chủ tự tính chênh lệch; bảng xếp hạng tính lại ngay (không chờ hết hạn lưu).
  const TOP = 999999;
  r = await grant({ type: 'sen', amount: TOP, set: true, reason: 'đua top' });
  check('đặt số dư = 999.999', r.ok && r.wallet.balance === TOP && r.wallet.level === 5, r.wallet);
  check('đặt số dư lớn nhất → đứng hạng 1 bảng Số dư ngay (bảng tính lại)', r.ranks?.balance?.rank === 1 && r.ranks.balance.score === TOP, r.ranks);
  const lbNow = await call(g.token, 'GET', 'leaderboard');
  check('người chơi thấy ngay trên bảng Số dư', lbNow.rows[0]?.id === g.id && lbNow.rows[0].score === TOP && lbNow.me.rank === 1, lbNow.rows.slice(0, 2));
  const allBefore = (await adm('GET', 'users/' + g.id, { cookie: ac })).ranks.all.rank;
  r = await grant({ type: 'xp', amount: xpAtLevel(99), set: true });
  check('đặt XP = mốc cấp 99 → cấp 99, lên hạng bảng Đã kiếm, số dư giữ nguyên', r.ok && r.wallet.earned === xpAtLevel(99) && r.wallet.level === 99 && r.wallet.balance === TOP && r.ranks?.all?.score === xpAtLevel(99) && r.ranks.all.rank < allBefore, [r.wallet, r.ranks, allBefore]);
  r = await grant({ type: 'sen', amount: 0, set: true });
  check('đặt số dư = 0 → rời bảng Số dư', r.ok && r.wallet.balance === 0 && r.ranks.balance.rank === null, r.ranks);
  check('đặt đúng con số đang có → báo lỗi', (await grant({ type: 'sen', amount: 0, set: true })).http === 400);
  check('đặt số âm → báo lỗi', (await grant({ type: 'xp', amount: -5, set: true })).http === 400);
  await grant({ type: 'xp', level: 5 }); await grant({ type: 'sen', amount: bal0 + 300, set: true }); // trả về như trước để các kiểm tra sau không đổi
  const dr = await adm('GET', 'users/' + g.id, { cookie: ac });
  check('chi tiết quản trị có hạng 2 tab', dr.ranks?.balance && dr.ranks?.all && 'rank' in dr.ranks.balance && dr.ranks.all.score === xpAtLevel(5), dr.ranks);
  check('POST cộng thiếu x-ba bị chặn', (await adm('POST', 'users/grant', { cookie: ac, body: { id: g.id, type: 'sen', amount: 5 }, xba: false })).error === 'csrf');
  check('người chơi thường không gọi được', (await call(g.token, 'POST', 'admin/users/grant', { id: g.id, type: 'sen', amount: 5 })).status === 401);
}
const lg = await adm('GET', 'log', { cookie: ac });
check('nhật ký ghi đủ thao tác', ['login', 'ban', 'unban', 'rename', 'grant_sen', 'grant_xp', 'report_dismiss', 'feedback_done', 'notices_save', 'notices_reset', 'delete', 'login_denied'].every(a => lg.rows.some(x => x.action === a)), lg.rows.map(x => x.action));
await adm('POST', 'logout', { cookie: ac });
check('đăng xuất quản trị: phiên hết hiệu lực', (await adm('GET', 'stats', { cookie: ac })).http === 401);
env.ADMIN_EMAILS = 'khac@acv.vn';
const AL2 = await adm('POST', 'login', { body: { credential: await idToken('k2', { email: 'khac@acv.vn' }) } }); env.ADMIN_EMAILS = 'quantri@gmail.com';
check('gỡ email khỏi danh sách → phiên cũ mất quyền ngay', (await adm('GET', 'stats', { cookie: AL2.cookie })).error === 'admin_denied');

console.log(`\nKết quả: ${pass} đạt, ${failN} lỗi`);
process.exit(failN ? 1 : 0);
