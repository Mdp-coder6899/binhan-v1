// =====================================================================
// API Bình An Tự V1 — chạy trên Cloudflare Pages Functions (D1) và máy chủ
// thử cục bộ dev-server.mjs (node:sqlite giả lập D1). Không giữ bí mật nào
// trong mã phía trình duyệt: mã phiên chỉ lưu dạng SHA-256 ở máy chủ.
// =====================================================================
import { ACTIONS, QUESTS, ITEMS, SCHOOLS, SLOTS, DEFAULT_EQUIP, CONG_QUA, REPORT_REASONS, FEEDBACK_TYPES, VERSION, EQUIP_SLOTS, OPTIONAL_SLOTS, amountFor, levelFor, xpAtLevel, MAX_LEVEL, checkText, normalizeEquip, itemAllowed, FUNDS, BUILD_PROJECT, buildStage, SIGNUPS, OFFERING, BOAT, TICKETS, ticketPhase, ticketOpen, counterOpen, PET_FUND, PET_NAME_MAX, petWearFits, questsForDay, CHECKIN } from '../public/js/catalog.js';

import { pickSync, mergeData, SYNC_MAX_BYTES } from '../public/js/syncdata.js';
import { LIBRARY } from './library-index.js';

class HttpError extends Error { constructor(status, code, message, extra) { super(message); this.status = status; this.code = code; this.extra = extra; } }
const fail = (status, code, message, extra) => { throw new HttpError(status, code, message, extra); };
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });

const DAY = 86400000, TZ = 7 * 3600000; // ngày tính theo giờ Việt Nam (UTC+7)
const dayStart = t => Math.floor((t + TZ) / DAY) * DAY - TZ;
const dayKey = t => new Date(t + TZ).toISOString().slice(0, 10);
const ID_ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const randId = (n = 8) => [...crypto.getRandomValues(new Uint8Array(n))].map(x => ID_ALPHA[x % ID_ALPHA.length]).join('');
const randToken = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function sha(s) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join(''); }
const REF_RE = /^[A-Za-z0-9:_-]{8,64}$/, UID_RE = /^[A-Z0-9]{8}$/;
const normId = s => String(s || '').trim().toUpperCase().replace(/^BA-?/, '').replace(/[^A-Z0-9]/g, '');
const pair = (x, y) => (x < y ? [x, y] : [y, x]);
const dmChannel = (x, y) => 'dm:' + pair(x, y).join(':');
const CHAT_RULE = { gap: 3000, perMin: 10, perDay: 300 };
// Pháp danh không trùng: so sánh không phân biệt hoa / thường (cả chữ có dấu) và khoảng trắng thừa.
const nameKey = s => String(s || '').normalize('NFC').toLocaleLowerCase('vi').replace(/\s+/g, ' ').trim();
const NAME_TAKEN = 'Đã có thí chủ sử dụng pháp danh này rồi, xin vui lòng chọn pháp danh khác';
// Tên đã có người khác dùng? (người đang giữ tên đó được đổi cách viết hoa / thường của chính mình)
// Tài khoản tạo trước migration 0006 (hoặc bởi bản cũ đang chạy lúc triển khai) chưa có name_key: tự điền.
// Tra qua index users_name_key nên khi không còn dòng nào thiếu thì gần như không tốn dòng đọc.
async function ensureNameKeys(db) {
  const { results } = await db.prepare('SELECT id, name FROM users WHERE name_key IS NULL LIMIT 500').all();
  if (results.length) await db.batch(results.map(r => db.prepare('UPDATE users SET name_key=? WHERE id=?').bind(nameKey(r.name), r.id)));
}
async function nameTaken(db, key, selfId = '') {
  await ensureNameKeys(db);
  return !!(await db.prepare('SELECT 1 AS x FROM users WHERE name_key=? AND id<>? LIMIT 1').bind(key, selfId).first());
}

// ---------------------------------------------------------------------
// Tiện ích dữ liệu
// ---------------------------------------------------------------------
async function rateHit(db, key, windowMs, limit, t) {
  const win = Math.floor(t / windowMs);
  const row = await db.prepare('INSERT INTO rate(k,win,count) VALUES(?,?,1) ON CONFLICT(k,win) DO UPDATE SET count=count+1 RETURNING count').bind(key, win).first();
  return (row?.count || 0) <= limit;
}
// Số dư = ảnh chụp (wallet_cache) + các dòng sổ ghi mới hơn ảnh chụp. Trước đây mỗi lần gọi cộng lại
// TOÀN BỘ sổ ghi của người dùng → số dòng D1 phải đọc tăng mãi theo thời gian chơi.
// ledger.id là AUTOINCREMENT nên dòng mới luôn có id lớn hơn; hợp nhất / xóa tài khoản sẽ xóa ảnh chụp.
const WALLET_SNAP = 20; // chụp lại khi có từ 20 dòng mới
// XP (→ cấp) = búp sen nhận từ hoạt động / nhiệm vụ + XP quản trị cộng / trừ (kind 'adminxp', số XP nằm ở cột qty,
// amount = 0 nên không đổi số dư). Bảng xếp hạng "Búp sen" cũng tính adminxp (xem boardSql) để đồng bộ với cấp.
const XP_KINDS = "('earn','quest','adminxp')";
const XP_SQL = (p = '') => `CASE WHEN ${p}kind IN ('earn','quest') AND ${p}amount>0 THEN ${p}amount WHEN ${p}kind='adminxp' THEN ${p}qty ELSE 0 END`;
async function wallet(db, uid) {
  const t0 = Date.now();
  const c = await db.prepare('SELECT upto, balance, earned FROM wallet_cache WHERE user_id=?').bind(uid).first();
  const upto = Number(c?.upto || 0);
  const r = await db.prepare(`SELECT COUNT(*) AS n, MAX(id) AS mx, COALESCE(SUM(amount),0) AS balance, COALESCE(SUM(${XP_SQL()}),0) AS earned FROM ledger WHERE user_id=? AND id>?`).bind(uid, upto).first();
  const balance = Number(c?.balance || 0) + Number(r?.balance || 0), earned = Number(c?.earned || 0) + Number(r?.earned || 0);
  if (Number(r?.n || 0) >= WALLET_SNAP) {
    // Không ghi ảnh chụp nếu tài khoản vừa nhận dữ liệu hợp nhất (dòng chuyển sang có id cũ hơn).
    try {
      await db.prepare(`INSERT INTO wallet_cache(user_id,upto,balance,earned,updated_at) SELECT ?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM merges WHERE into_id=? AND created_at>=?)
        ON CONFLICT(user_id) DO UPDATE SET upto=excluded.upto, balance=excluded.balance, earned=excluded.earned, updated_at=excluded.updated_at WHERE excluded.upto>wallet_cache.upto`)
        .bind(uid, Number(r.mx), balance, earned, t0, uid, t0 - 120000).run();
    } catch (e) { console.warn('wallet_cache', e?.message); }
  }
  return { balance, earned, level: levelFor(earned) };
}
// Túi đồ = đồ có sẵn + đồ mở khóa theo cấp (tính từ XP trong sổ ghi) + đồ đổi bằng búp sen / quà.
async function inventory(db, uid, level = null) {
  if (level === null) level = (await wallet(db, uid)).level;
  const { results } = await db.prepare('SELECT item, SUM(qty) AS q FROM ledger WHERE user_id=? AND item IS NOT NULL GROUP BY item HAVING q>0').bind(uid).all();
  const inv = {}; for (const [id, it] of Object.entries(ITEMS)) if (it.free || (it.unlock && level >= it.unlock)) inv[id] = 1;
  for (const r of results) inv[r.item] = Number(r.q);
  return inv;
}
// Hoạt động cộng đồng (tặng quà, kết bạn, trò chuyện) cộng XP do máy chủ tự ghi; tối đa ACTIONS.congdong.daily lần/ngày.
async function awardCommunity(db, uid, ref, t) {
  const A = ACTIONS.congdong;
  await db.prepare(`INSERT OR IGNORE INTO ledger(user_id,kind,action,amount,ref,created_at) SELECT ?, 'earn', 'congdong', ?, ?, ?
     WHERE (SELECT COUNT(*) FROM ledger WHERE user_id=? AND action='congdong' AND kind='earn' AND created_at>=?) < ?`).bind(uid, A.base, 'cd:' + ref, t, uid, dayStart(t), A.daily).run();
}
async function levelsOf(db, ids) {
  if (!ids.length) return {};
  const { results } = await db.prepare(`SELECT user_id, SUM(${XP_SQL()}) AS e FROM ledger WHERE kind IN ${XP_KINDS} AND user_id IN (${ids.map(() => '?').join(',')}) GROUP BY user_id`).bind(...ids).all();
  const out = {}; for (const id of ids) out[id] = 1; for (const r of results) out[r.user_id] = levelFor(Number(r.e)); return out;
}
// Thú cưng đang nuôi của nhiều người (bảng xếp hạng, hồ sơ): { uid: [{ item, name, follow }] }, bé đang theo chân đứng đầu.
// Đọc qua index ledger_user_item nên chỉ chạm các dòng nhận nuôi; tên đặt + bé theo chân lấy từ users.equip.
const PET_IDS = Object.keys(ITEMS).filter(k => ITEMS[k].slot === 'thu');
async function petsOf(db, ids) {
  const out = {}; if (!ids.length) return out;
  const { results } = await db.prepare(`SELECT user_id, item, SUM(qty) AS q FROM ledger WHERE user_id IN (${ids.map(() => '?').join(',')}) AND item IN (${PET_IDS.map(() => '?').join(',')}) GROUP BY user_id, item HAVING q>0`).bind(...ids, ...PET_IDS).all();
  if (!results.length) return out;
  const owners = [...new Set(results.map(r => r.user_id))];
  const { results: us } = await db.prepare(`SELECT id, equip FROM users WHERE id IN (${owners.map(() => '?').join(',')})`).bind(...owners).all();
  const eqs = {}; for (const u of us) { let e = {}; try { e = JSON.parse(u.equip || '{}'); } catch {} eqs[u.id] = e; }
  for (const r of results) { const e = eqs[r.user_id] || {}; (out[r.user_id] ||= []).push({ item: r.item, name: e.thuTen?.[r.item] || ITEMS[r.item].name, follow: e.thu === r.item }); }
  for (const k in out) out[k].sort((a, b) => b.follow - a.follow || PET_IDS.indexOf(a.item) - PET_IDS.indexOf(b.item));
  return out;
}
async function blockedEither(db, a, b) {
  return !!(await db.prepare('SELECT 1 AS x FROM blocks WHERE (user_id=? AND blocked=?) OR (user_id=? AND blocked=?)').bind(a, b, b, a).first());
}
async function friendship(db, a, b) {
  const [x, y] = pair(a, b);
  return await db.prepare('SELECT * FROM friends WHERE a=? AND b=?').bind(x, y).first();
}
function parseEquip(raw, level) { let e = {}; try { e = JSON.parse(raw || '{}'); } catch {} return normalizeEquip(e, level); }
function publicUser(u, level) {
  return { id: u.id, name: u.name, unit: u.unit, school: u.school, level, equip: parseEquip(u.equip, level) };
}
// Nhiệm vụ của hôm nay (questsForDay, 5 nhiệm vụ xoay theo ngày). Tiến độ: số lượt earn theo hoạt động (count), số dòng theo
// loại sổ ghi (kinds, vd. dâng lễ) và tổng búp sen đã góp theo loại (spend, vd. Hòm Công Đức) trong ngày giờ VN.
const QUEST_KINDS = ['offer', 'congduc', 'xaydung', 'thucan'];
async function questProgress(db, uid, t) {
  const { results } = await db.prepare("SELECT action, COUNT(*) AS c FROM ledger WHERE user_id=? AND kind='earn' AND created_at>=? GROUP BY action").bind(uid, dayStart(t)).all();
  const counts = {}; for (const r of results) counts[r.action] = Number(r.c);
  const { results: kr } = await db.prepare(`SELECT kind, COUNT(*) AS c, COALESCE(SUM(-amount),0) AS s FROM ledger WHERE user_id=? AND kind IN (${QUEST_KINDS.map(() => '?').join(',')}) AND created_at>=? GROUP BY kind`).bind(uid, ...QUEST_KINDS, dayStart(t)).all();
  const kinds = {}, spent = {}; for (const r of kr) { kinds[r.kind] = Number(r.c); spent[r.kind] = Number(r.s); }
  const { results: claimed } = await db.prepare("SELECT ref FROM ledger WHERE user_id=? AND kind='quest' AND ref LIKE ?").bind(uid, `quest:%:${dayKey(t)}`).all();
  const done = new Set(claimed.map(r => r.ref.split(':')[1]));
  return questsForDay(dayKey(t)).map(q => {
    const sum = (o, src) => Object.entries(o || {}).reduce((s, [a, w]) => s + (src[a] || 0) * w, 0);
    const progress = sum(q.count, counts) + sum(q.kinds, kinds) + sum(q.spend, spent);
    return { id: q.id, title: q.title, hint: q.hint, target: q.target, reward: q.reward, progress: Math.min(progress, q.target), claimed: done.has(q.id) };
  });
}
async function chatGuard(db, uid, t) {
  const r = await db.prepare('SELECT MAX(created_at) AS last, SUM(CASE WHEN created_at>? THEN 1 ELSE 0 END) AS minute, COUNT(*) AS day FROM messages WHERE sender=? AND created_at>=?').bind(t - 60000, uid, dayStart(t)).first();
  if (r?.last && t - r.last < CHAT_RULE.gap) fail(429, 'slow', 'Chậm lại một chút nhé, vài giây nữa hãy gửi tiếp');
  if (Number(r?.minute || 0) >= CHAT_RULE.perMin) fail(429, 'slow', 'Bạn gửi hơi nhiều, nghỉ một phút rồi trò chuyện tiếp nhé');
  if (Number(r?.day || 0) >= CHAT_RULE.perDay) fail(429, 'daily', 'Đã đạt giới hạn tin nhắn trong ngày');
}
function zoneGuard(zone) {
  if (zone === 'hall') fail(403, 'hall', 'Trong chính điện xin giữ yên lặng. Ra sân chùa rồi trò chuyện tiếp nhé 🙏');
}
async function messageList(db, me, channel, after, limit = 40) {
  const { results } = await db.prepare(`SELECT m.id, m.sender, m.text, m.created_at AS at, u.name, u.unit FROM messages m JOIN users u ON u.id=m.sender
    WHERE m.channel=? AND m.hidden=0 AND m.id>? AND m.sender NOT IN (SELECT blocked FROM blocks WHERE user_id=?) ORDER BY m.id DESC LIMIT ?`).bind(channel, after, me, limit).all();
  return results.reverse().map(r => ({ id: r.id, sender: r.sender, name: r.name, unit: r.unit, text: r.text, at: r.at, mine: r.sender === me }));
}

// ---------------------------------------------------------------------
// Xử lý từng đường dẫn
// ---------------------------------------------------------------------
// Xác thực: (1) Bearer = mã phiên khách (users.token_hash, như V1) hoặc mã phiên thiết bị (auth_tokens);
// (2) cookie HttpOnly "ba_s" = phiên đăng nhập Google, trình duyệt không đọc được.
// Yêu cầu POST dùng cookie phải có header "x-ba: 1" (chặn giả mạo yêu cầu từ trang khác — CSRF).
const COOKIE = 'ba_s';
const readCookie = (req, k) => { const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|;\\s*)' + k + '=([A-Za-z0-9_-]{30,64})')); return m ? m[1] : null; };
function sessionCookie(req, token, maxAge = 31536000) {
  const secure = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
  return `${COOKIE}=${token || ''}; Path=/api; HttpOnly; SameSite=Lax; Max-Age=${token ? maxAge : 0}${secure}`;
}
async function findSession(req, env) {
  const m = (req.headers.get('authorization') || '').match(/^Bearer ([A-Za-z0-9_-]{30,64})$/);
  const raw = m ? m[1] : readCookie(req, COOKIE); if (!raw) return null;
  const h = await sha(raw);
  let u = null, via = m ? 'bearer' : 'cookie', tokenRow = null;
  if (m) u = await env.DB.prepare('SELECT * FROM users WHERE token_hash=?').bind(h).first();
  if (!u) { tokenRow = await env.DB.prepare('SELECT * FROM auth_tokens WHERE token_hash=?').bind(h).first(); if (tokenRow) u = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(tokenRow.user_id).first(); }
  return u ? { u, via, tokenHash: h, tokenRow } : { u: null, via };
}
async function authUser(req, env, t, optional = false) {
  const s = await findSession(req, env);
  if (!s || !s.u) { if (optional) return null; fail(401, 'auth', s ? 'Phiên không còn hợp lệ, hãy vào chùa lại' : 'Cần tài khoản ẩn danh để dùng tính năng này'); }
  const u = s.u;
  if (s.via === 'cookie' && req.method === 'POST' && req.headers.get('x-ba') !== '1') fail(403, 'csrf', 'Yêu cầu không hợp lệ');
  if (u.banned) fail(403, 'banned', 'Tài khoản đang tạm khóa do vi phạm quy tắc cộng đồng');
  if (await env.DB.prepare('SELECT 1 AS x FROM merges WHERE from_id=?').bind(u.id).first()) { if (optional) return null; fail(401, 'merged', 'Tài khoản khách này đã hợp nhất vào tài khoản Google. Hãy đăng nhập Google.'); }
  if (t - u.last_seen > 60000) await env.DB.prepare('UPDATE users SET last_seen=? WHERE id=?').bind(t, u.id).run();  if (s.tokenRow && t - s.tokenRow.last_used > 3600000) await env.DB.prepare('UPDATE auth_tokens SET last_used=? WHERE token_hash=?').bind(t, s.tokenHash).run();
  u._via = s.via; u._tokenHash = s.tokenHash; u._isDevice = !!s.tokenRow;
  return u;
}

// ---------------------------------------------------------------------
// Google: xác minh ID token (JWT RS256) bằng WebCrypto với khóa công khai của Google.
// Kiểm tra chữ ký, iss, aud (= GOOGLE_CLIENT_ID), hạn dùng. Không cần thư viện ngoài.
// ---------------------------------------------------------------------
const b64u = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
const b64uJson = s => JSON.parse(new TextDecoder().decode(b64u(s)));
let jwksCache = { keys: null, exp: 0 };
async function googleKeys(env, t) {
  if (env.GOOGLE_JWKS) return env.GOOGLE_JWKS.keys; // chỉ dùng trong kiểm thử
  if (jwksCache.keys && t < jwksCache.exp) return jwksCache.keys;
  const r = await fetch('https://www.googleapis.com/oauth2/v3/certs'); if (!r.ok) fail(502, 'google', 'Chưa kết nối được Google, thử lại sau');
  const age = Number((r.headers.get('cache-control') || '').match(/max-age=(\d+)/)?.[1] || 3600);
  jwksCache = { keys: (await r.json()).keys, exp: t + Math.min(age, 86400) * 1000 }; return jwksCache.keys;
}
async function verifyGoogle(credential, env, t) {
  const cred = String(credential || '');
  // Chỉ máy chủ thử cục bộ (dev-server.mjs --dev-google) bật GOOGLE_DEV_LOGIN; Cloudflare không bao giờ đặt biến này.
  if (env.GOOGLE_DEV_LOGIN && cred.startsWith('dev:')) { const [, sub, email, name] = cred.split(':'); if (!/^[\w.-]{3,40}$/.test(sub || '')) fail(400, 'google', 'Mã thử không hợp lệ'); return { sub: 'dev-' + sub, email: email || '', name: name || 'Đạo hữu', dev: true }; }
  if (!env.GOOGLE_CLIENT_ID) fail(503, 'google_off', 'Máy chủ chưa cấu hình đăng nhập Google');
  const parts = cred.split('.'); if (parts.length !== 3 || cred.length > 4000) fail(400, 'google', 'Thông tin đăng nhập Google không hợp lệ');
  let head, pay; try { head = b64uJson(parts[0]); pay = b64uJson(parts[1]); } catch { fail(400, 'google', 'Thông tin đăng nhập Google không hợp lệ'); }
  if (head.alg !== 'RS256') fail(400, 'google', 'Thông tin đăng nhập Google không hợp lệ');
  const jwk = (await googleKeys(env, t)).find(k => k.kid === head.kid); if (!jwk) { jwksCache.exp = 0; fail(401, 'google', 'Phiên Google đã hết hạn, hãy đăng nhập lại'); }
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
  const now = Math.floor(t / 1000);
  if (!ok || !['accounts.google.com', 'https://accounts.google.com'].includes(pay.iss) || pay.aud !== env.GOOGLE_CLIENT_ID || !(pay.exp > now - 60) || (pay.iat && pay.iat > now + 300) || !pay.sub) fail(401, 'google', 'Không xác minh được tài khoản Google, hãy thử lại');
  return { sub: String(pay.sub), email: pay.email_verified === false ? '' : String(pay.email || ''), name: String(pay.name || pay.given_name || '') };
}
const maskEmail = e => { const [a, d] = String(e || '').split('@'); return d ? `${a.slice(0, 2)}${'•'.repeat(Math.max(2, Math.min(6, a.length - 2)))}@${d}` : ''; };
async function issueSession(env, uid, t) { const token = randToken(); await env.DB.prepare('INSERT INTO auth_tokens(token_hash,user_id,kind,created_at,last_used) VALUES(?,?,?,?,?)').bind(await sha(token), uid, 'google', t, t).run(); return token; }
async function summary(env, u) { const w = await wallet(env.DB, u.id); return { id: u.id, name: u.name, unit: u.unit, level: w.level, earned: w.earned, balance: w.balance }; }
const linkedOf = (env, uid) => env.DB.prepare("SELECT * FROM identities WHERE user_id=? AND provider='google'").bind(uid).first();
// Có tiến trình đáng giữ không (để quyết định có cần hỏi người dùng trước khi chuyển tài khoản).
async function hasProgress(env, uid) {
  const r = await env.DB.prepare("SELECT COUNT(*) AS c FROM ledger WHERE user_id=? AND (amount<>0 OR kind IN ('buy','gift_in','adminxp'))").bind(uid).first();
  const f = await env.DB.prepare("SELECT COUNT(*) AS c FROM friends WHERE a=? OR b=?").bind(uid, uid).first();
  const d = await env.DB.prepare('SELECT LENGTH(data) AS n FROM user_data WHERE user_id=?').bind(uid).first();
  return Number(r?.c || 0) > 0 || Number(f?.c || 0) > 0 || Number(d?.n || 0) > 2;
}

// Hợp nhất tài khoản khách A vào tài khoản Google B. Không xóa gì của A: chuyển sổ ghi (giữ nguyên
// thời điểm, đổi mã ref để không trùng), bạn bè, chặn, quà; gộp dữ liệu tu tập; A bị khóa đăng nhập.
async function mergeInto(env, A, B, t) {
  const db = env.DB;
  const moved = await db.prepare('SELECT COUNT(*) AS c FROM ledger WHERE user_id=?').bind(A.id).first();
  const [aData, bData] = await Promise.all([db.prepare('SELECT data FROM user_data WHERE user_id=?').bind(A.id).first(), db.prepare('SELECT data, rev FROM user_data WHERE user_id=?').bind(B.id).first()]);
  let merged = null; try { merged = mergeData(JSON.parse(bData?.data || '{}'), JSON.parse(aData?.data || '{}')); } catch { merged = null; }
  const stmts = [
    db.prepare("UPDATE ledger SET user_id=?, ref='m:' || ? || ':' || ref WHERE user_id=?").bind(B.id, A.id, A.id),
    db.prepare('UPDATE OR IGNORE blocks SET user_id=? WHERE user_id=? AND blocked<>?').bind(B.id, A.id, B.id),
    db.prepare('UPDATE OR IGNORE blocks SET blocked=? WHERE blocked=? AND user_id<>?').bind(B.id, A.id, B.id),
    db.prepare('UPDATE gifts SET receiver=? WHERE receiver=?').bind(B.id, A.id),
    db.prepare('UPDATE gifts SET sender=? WHERE sender=?').bind(B.id, A.id),
    db.prepare('DELETE FROM sessions WHERE user_id=?').bind(A.id),
    db.prepare('DELETE FROM presence WHERE user_id=?').bind(A.id),
    db.prepare('DELETE FROM auth_tokens WHERE user_id=?').bind(A.id),
    db.prepare("UPDATE users SET school=? WHERE id=? AND school=''").bind(A.school || '', B.id),
    db.prepare('INSERT OR IGNORE INTO merges(from_id,into_id,rows_moved,created_at) VALUES(?,?,?,?)').bind(A.id, B.id, Number(moved?.c || 0), t),
    db.prepare('DELETE FROM wallet_cache WHERE user_id IN (?,?)').bind(A.id, B.id), // dòng chuyển sang có id cũ → tính lại số dư từ đầu
    // Bảng Vàng: cộng phần A đã góp vào B rồi xóa dòng của A.
    db.prepare('INSERT INTO fund_donors(fund,user_id,total,last_at) SELECT fund, ?, total, last_at FROM fund_donors WHERE user_id=? ON CONFLICT(fund,user_id) DO UPDATE SET total=fund_donors.total+excluded.total, last_at=MAX(COALESCE(fund_donors.last_at,0), COALESCE(excluded.last_at,0))').bind(B.id, A.id),
    db.prepare('DELETE FROM fund_donors WHERE user_id=?').bind(A.id),
    // Đăng ký lớp: chuyển sang B (B đã đăng ký lớp đó thì giữ dòng của B), rồi xóa phần còn lại của A.
    db.prepare('INSERT OR IGNORE INTO signups(campaign,choice,user_id,contact,created_at) SELECT campaign, choice, ?, contact, created_at FROM signups WHERE user_id=?').bind(B.id, A.id),
    db.prepare('DELETE FROM signups WHERE user_id=?').bind(A.id)
  ];
  if (merged) stmts.push(db.prepare('INSERT INTO user_data(user_id,data,rev,updated_at) VALUES(?,?,1,?) ON CONFLICT(user_id) DO UPDATE SET data=excluded.data, rev=user_data.rev+1, updated_at=excluded.updated_at').bind(B.id, JSON.stringify(merged), t));
  // Bạn bè: chuyển từng quan hệ sang B (bỏ qua nếu B đã có quan hệ đó hoặc chính là B).
  const { results: fr } = await db.prepare('SELECT * FROM friends WHERE a=? OR b=?').bind(A.id, A.id).all();
  for (const f of fr) { const other = f.a === A.id ? f.b : f.a; if (other !== B.id) { const [x, y] = pair(B.id, other); stmts.push(db.prepare('INSERT OR IGNORE INTO friends(a,b,status,requester,created_at) VALUES(?,?,?,?,?)').bind(x, y, f.status, f.requester === A.id ? B.id : f.requester, f.created_at)); } }
  stmts.push(db.prepare('DELETE FROM friends WHERE a=? OR b=?').bind(A.id, A.id));
  stmts.push(db.prepare('DELETE FROM blocks WHERE user_id=? OR blocked=?').bind(A.id, A.id));
  await db.batch(stmts);
  return Number(moved?.c || 0);
}

const routes = [];
const route = (method, pattern, auth, fn) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), auth, fn });

route('GET', 'health', false, async ({ env, t }) => ({ ok: true, version: VERSION, time: t, googleClientId: env.GOOGLE_CLIENT_ID || null, devGoogle: !!env.GOOGLE_DEV_LOGIN, privateBooks: !!env.LIBRARY_PRIVATE }));

// Phản hồi kèm cookie phiên.
class Reply { constructor(body, cookie) { this.body = body; this.cookie = cookie; } }

// ---- Đăng nhập Google, liên kết khách, xử lý xung đột -----------------------
// body: { credential, name?, unit?, dry?: true (chỉ xem trước), resolve?: 'switch' | 'merge' }
// Kết quả status: created | signed_in | linked | switched | merged | conflict (cần chọn) — với dry: will_*.
route('POST', 'auth/google', false, async ({ env, body, req, t }) => {
  const ip = req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || 'local';
  if (!(await rateHit(env.DB, 'gauth:' + (await sha((env.SALT || 'binhan') + ip)).slice(0, 24), 3600000, 40, t))) fail(429, 'rate', 'Thử đăng nhập quá nhiều lần, chờ ít phút rồi thử lại');
  const g = await verifyGoogle(body.credential, env, t);
  const cur = await authUser(req, env, t, true); // phiên hiện tại trên thiết bị (khách hoặc Google), có thể không có
  const ident = await env.DB.prepare("SELECT * FROM identities WHERE provider='google' AND subject=?").bind(g.sub).first();
  const dry = !!body.dry, email = maskEmail(g.email);
  const done = async (status, user, extra = {}) => new Reply({ status, email, user: await summary(env, user), ...extra }, sessionCookie(req, await issueSession(env, user.id, t)));
  if (ident) {
    const B = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(ident.user_id).first();
    if (!B) fail(404, 'user', 'Không tìm thấy tài khoản đã liên kết');
    if (B.banned) fail(403, 'banned', 'Tài khoản đang tạm khóa do vi phạm quy tắc cộng đồng');
    if (!cur || cur.id === B.id || (await linkedOf(env, cur.id)) || !(await hasProgress(env, cur.id))) return dry ? { status: 'will_signin', email, account: await summary(env, B) } : await done(cur && cur.id !== B.id ? 'switched' : 'signed_in', B);
    // Khách đang có tiến trình mà Google đã gắn với tài khoản khác: KHÔNG tự ghi đè, hỏi người dùng.
    const info = { guest: await summary(env, cur), account: await summary(env, B) };
    if (dry || !['switch', 'merge'].includes(body.resolve)) return { status: 'conflict', email, ...info };
    if (body.resolve === 'switch') return await done('switched', B, info);
    const rows = await mergeInto(env, cur, B, t);
    return await done('merged', B, { ...info, rowsMoved: rows });
  }
  if (cur && !(await linkedOf(env, cur.id))) { // Khách liên kết Google: giữ nguyên toàn bộ dữ liệu (cùng một tài khoản).
    if (dry) return { status: 'will_link', email, guest: await summary(env, cur) };
    await env.DB.batch([
      env.DB.prepare("INSERT INTO identities(provider,subject,user_id,email,created_at) VALUES('google',?,?,?,?)").bind(g.sub, cur.id, g.email || null, t),
      // Mã phiên khách trong localStorage thôi hiệu lực: từ nay đăng nhập bằng cookie HttpOnly.
      env.DB.prepare('UPDATE users SET token_hash=? WHERE id=?').bind('linked:' + randToken(), cur.id)
    ]);
    return await done('linked', cur);
  }
  // Tài khoản mới từ Google.
  const nm = checkText(body.name || g.name || '', { min: 2, max: 24 }), unit = checkText(body.unit || 'Khách', { max: 60 });
  const gname = nm.ok ? nm.text : 'Đạo hữu', gkey = nameKey(gname);
  if (await nameTaken(env.DB, gkey)) fail(409, 'name_taken', NAME_TAKEN);
  if (dry) return { status: 'will_create', email, name: gname };
  for (let i = 0; i < 5; i++) {
    const id = randId(8);
    const r = await env.DB.prepare('INSERT OR IGNORE INTO users(id,name,name_key,unit,token_hash,school,equip,created_at,last_seen) SELECT ?,?,?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM users WHERE name_key=?)').bind(id, gname, gkey, unit.ok ? unit.text : 'Khách', 'google:' + randToken(), '', JSON.stringify(DEFAULT_EQUIP), t, t, gkey).run();
    if (!r.meta.changes && await nameTaken(env.DB, gkey)) fail(409, 'name_taken', NAME_TAKEN);
    if (r.meta.changes) { await env.DB.prepare("INSERT INTO identities(provider,subject,user_id,email,created_at) VALUES('google',?,?,?,?)").bind(g.sub, id, g.email || null, t).run(); return await done('created', await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(id).first()); }
  }
  fail(500, 'id', 'Không tạo được tài khoản, thử lại');
});
// Dò phiên không gây lỗi 401 trên console: trả về có đăng nhập không và có phải Google không.
route('GET', 'auth/session', false, async ({ env, req, t }) => { const u = await authUser(req, env, t, true);
  if (!u) { const s = await findSession(req, env); const merged = s?.u && await env.DB.prepare('SELECT 1 AS x FROM merges WHERE from_id=?').bind(s.u.id).first(); return { signedIn: false, merged: !!merged }; } return { signedIn: true, google: !!(await linkedOf(env, u.id)) }; });
route('POST', 'auth/logout', true, async ({ env, u, req }) => {
  if (!u._isDevice) fail(400, 'guest', 'Tài khoản khách gắn với trình duyệt này nên không đăng xuất được. Hãy liên kết Google để giữ tiến trình.');
  await env.DB.prepare('DELETE FROM auth_tokens WHERE token_hash=?').bind(u._tokenHash).run();
  return new Reply({ ok: true }, sessionCookie(req, null));
});

// ---- Dữ liệu tu tập cá nhân đồng bộ giữa thiết bị --------------------------
route('GET', 'me/data', true, async ({ env, u }) => { const r = await env.DB.prepare('SELECT data, rev, updated_at FROM user_data WHERE user_id=?').bind(u.id).first(); let data = {}; try { data = JSON.parse(r?.data || '{}'); } catch {} return { data, rev: Number(r?.rev || 0), updatedAt: r?.updated_at || null }; });
route('POST', 'me/data', true, async ({ env, u, body, t }) => {
  const incoming = pickSync(body.data), base = Number(body.rev) || 0;
  const cur = await env.DB.prepare('SELECT data, rev FROM user_data WHERE user_id=?').bind(u.id).first();
  // Thiết bị khác vừa ghi (rev lệch): hợp nhất thay vì ghi đè để không mất dữ liệu.
  let data = incoming; if (cur && Number(cur.rev) !== base) { try { data = mergeData(incoming, JSON.parse(cur.data)); } catch {} }
  const text = JSON.stringify(data); if (text.length > SYNC_MAX_BYTES) fail(413, 'size', 'Dữ liệu tu tập quá lớn để đồng bộ');
  await env.DB.prepare('INSERT INTO user_data(user_id,data,rev,updated_at) VALUES(?,?,1,?) ON CONFLICT(user_id) DO UPDATE SET data=excluded.data, rev=user_data.rev+1, updated_at=excluded.updated_at').bind(u.id, text, t).run();
  const r = await env.DB.prepare('SELECT rev FROM user_data WHERE user_id=?').bind(u.id).first();
  return { data, rev: Number(r.rev), merged: data !== incoming };
});

// ---- Nội dung ghi đè (bảng thông báo) -----------------------------------
// =====================================================================
// QUẢN TRỊ (/admin.html) — đăng nhập Google riêng, chỉ email trong biến ADMIN_EMAILS (phân tách bằng dấu phẩy).
// Phiên quản trị: cookie "ba_admin" HttpOnly, SameSite=Strict, Path=/api/admin, hết hạn 12 giờ.
// Không tạo tài khoản game cho quản trị viên. Mọi thao tác ghi vào admin_log.
// =====================================================================
const ADMIN_COOKIE = 'ba_admin', ADMIN_TTL = 12 * 3600000;
const adminEmails = env => String(env.ADMIN_EMAILS || '').split(/[,;\s]+/).map(s => s.trim().toLowerCase()).filter(Boolean);
async function authAdmin(req, env, t) {
  const raw = readCookie(req, ADMIN_COOKIE); if (!raw) fail(401, 'admin_auth', 'Cần đăng nhập quản trị');
  const row = await env.DB.prepare("SELECT * FROM auth_tokens WHERE token_hash=? AND kind='admin'").bind(await sha(raw)).first();
  if (!row || t - row.created_at > ADMIN_TTL) fail(401, 'admin_auth', 'Phiên quản trị đã hết hạn, hãy đăng nhập lại');
  const email = row.user_id.replace(/^admin:/, '');
  if (!adminEmails(env).includes(email)) fail(403, 'admin_denied', 'Email này không còn quyền quản trị');
  if (req.method === 'POST' && req.headers.get('x-ba') !== '1') fail(403, 'csrf', 'Yêu cầu không hợp lệ');
  return { email, tokenHash: row.token_hash };
}
const adminLog = (env, admin, action, target, detail, t) => env.DB.prepare('INSERT INTO admin_log(admin,action,target,detail,created_at) VALUES(?,?,?,?,?)').bind(admin, action, target == null ? null : String(target), detail ? String(detail).slice(0, 500) : null, t);
// Đăng ký đường dẫn quản trị: kiểm tra phiên quản trị trước khi chạy.
const adminRoute = (method, pattern, fn) => route(method, 'admin/' + pattern, false, async ctx => fn({ ...ctx, admin: await authAdmin(ctx.req, ctx.env, ctx.t) }));
function adminCookie(req, token) {
  const secure = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
  return `${ADMIN_COOKIE}=${token || ''}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${token ? ADMIN_TTL / 1000 : 0}${secure}`;
}

route('POST', 'admin/login', false, async ({ env, body, req, t }) => {
  const ip = req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || 'local';
  if (!(await rateHit(env.DB, 'alog:' + (await sha((env.SALT || 'binhan') + ip)).slice(0, 24), 3600000, 20, t))) fail(429, 'rate', 'Thử đăng nhập quá nhiều lần, chờ ít phút');
  if (!adminEmails(env).length) fail(503, 'admin_off', 'Máy chủ chưa cấu hình ADMIN_EMAILS');
  const g = await verifyGoogle(body.credential, env, t), email = String(g.email || '').toLowerCase();
  if (!email || !adminEmails(env).includes(email)) { await adminLog(env, email || '(không rõ)', 'login_denied', null, null, t).run(); fail(403, 'admin_denied', 'Email này không có quyền quản trị'); }
  const token = randToken();
  await env.DB.batch([env.DB.prepare("INSERT INTO auth_tokens(token_hash,user_id,kind,created_at,last_used) VALUES(?,?,'admin',?,?)").bind(await sha(token), 'admin:' + email, t, t), adminLog(env, email, 'login', null, null, t),
    env.DB.prepare("DELETE FROM auth_tokens WHERE kind='admin' AND created_at<?").bind(t - ADMIN_TTL)]);
  return new Reply({ ok: true, email }, adminCookie(req, token));
});
// ---- Tài nguyên máy chủ: số dòng D1 đọc / ghi so với hạn mức (cùng nguồn với "wrangler d1 info") ----
// Cần secret CF_API_TOKEN (API token chỉ có quyền "Account Analytics: Read"). Mã tài khoản / mã D1 không phải bí mật.
// Gói miễn phí: 5 triệu dòng đọc + 100 nghìn dòng ghi mỗi ngày, đặt lại lúc 00:00 UTC (7:00 sáng giờ Việt Nam).
const CF_ACCOUNT_ID = '7876126495fbb317dd0e9a98b90a1d0a', D1_DATABASE_ID = 'a87869d0-c751-4733-853b-a9060c2845f0';
let sysCache = null;
const D1_GQL = `query($a: string, $f: ZoneWorkersRequestsFilter_InputObject, $q: ZoneWorkersRequestsFilter_InputObject) { viewer { accounts(filter: {accountTag: $a}) {
  hours: d1AnalyticsAdaptiveGroups(limit: 10000, filter: $f) { sum { readQueries writeQueries rowsRead rowsWritten } dimensions { datetimeHour } }
  top: d1QueriesAdaptiveGroups(limit: 12, filter: $q, orderBy: [sum_rowsRead_DESC]) { sum { rowsRead rowsWritten queryDurationMs } avg { rowsRead } count dimensions { query } }
} } }`;
adminRoute('GET', 'system', async ({ env, url, t }) => {
  const limits = { rowsRead: Number(env.D1_READ_LIMIT) || 5e6, rowsWritten: Number(env.D1_WRITE_LIMIT) || 1e5 };
  const probe = await env.DB.prepare('SELECT COUNT(*) AS c FROM users').run(); // meta.size_after = dung lượng cơ sở dữ liệu
  const base = { limits, dbBytes: Number(probe?.meta?.size_after) || null, users: Number(probe?.results?.[0]?.c || 0) };
  if (!env.CF_API_TOKEN) return { ...base, configured: false };
  if (sysCache && t - sysCache.at < 60000 && url.searchParams.get('refresh') !== '1') return { ...base, ...sysCache.data, cachedAt: sysCache.at };
  const iso = ms => new Date(ms).toISOString().slice(0, 13) + ':00:00Z', db = env.D1_DATABASE_ID || D1_DATABASE_ID;
  const dayStartUtc = Math.floor(t / DAY) * DAY, from = dayStartUtc - 13 * DAY;
  const r = await (env.FETCH || fetch)('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', headers: { authorization: 'Bearer ' + env.CF_API_TOKEN, 'content-type': 'application/json' },
    body: JSON.stringify({ query: D1_GQL, variables: { a: env.CF_ACCOUNT_ID || CF_ACCOUNT_ID,
      f: { AND: [{ datetimeHour_geq: iso(from), datetimeHour_leq: iso(t), databaseId: db }] },
      q: { AND: [{ datetimeHour_geq: iso(t - DAY), datetimeHour_leq: iso(t), databaseId: db }] } } }) });
  let j = {}; try { j = await r.json(); } catch {}
  const acc = j?.data?.viewer?.accounts?.[0];
  if (!r.ok || !acc) return { ...base, configured: true, error: (j?.errors?.[0]?.message || `Cloudflare trả mã ${r.status}`) + (r.status === 401 || r.status === 403 ? ' — kiểm tra lại CF_API_TOKEN (cần quyền Account Analytics: Read)' : '') };
  // Gộp theo giờ → theo ngày UTC (đúng cách Cloudflare tính hạn mức) + 48 giờ gần nhất + 24 giờ gần nhất.
  const days = new Map(); for (let d = from; d <= dayStartUtc; d += DAY) days.set(d, { day: new Date(d).toISOString().slice(0, 10), rowsRead: 0, rowsWritten: 0, readQueries: 0, writeQueries: 0 });
  const hours = [], last24 = { rowsRead: 0, rowsWritten: 0, readQueries: 0, writeQueries: 0 };
  for (const h of acc.hours || []) {
    const at = Date.parse(h.dimensions.datetimeHour), s = h.sum || {}, d = days.get(Math.floor(at / DAY) * DAY);
    if (d) for (const k of ['rowsRead', 'rowsWritten', 'readQueries', 'writeQueries']) d[k] += s[k] || 0;
    if (at > t - DAY) for (const k in last24) last24[k] += s[k] || 0;
    if (at > t - 2 * DAY) hours.push({ at, rowsRead: s.rowsRead || 0, rowsWritten: s.rowsWritten || 0 });
  }
  hours.sort((x, y) => x.at - y.at);
  const today = days.get(dayStartUtc);
  // Dự báo cuối ngày UTC: tốc độ 3 giờ gần nhất × số giờ còn lại.
  const rate3h = hours.filter(h => h.at > t - 3 * 3600000).reduce((s, h) => s + h.rowsRead, 0) / 3;
  const forecast = Math.round(today.rowsRead + rate3h * (dayStartUtc + DAY - t) / 3600000);
  const data = { configured: true, today, last24, forecast, resetAt: dayStartUtc + DAY, days: [...days.values()], hours,
    top: (acc.top || []).filter(q => q.dimensions?.query).map(q => ({ query: q.dimensions.query.replace(/\s+/g, ' ').trim(), count: q.count, rowsRead: q.sum.rowsRead, avgRowsRead: Math.round(q.avg.rowsRead * 10) / 10, rowsWritten: q.sum.rowsWritten, ms: Math.round(q.sum.queryDurationMs) })) };
  sysCache = { at: t, data };
  return { ...base, ...data, cachedAt: t };
});

adminRoute('GET', 'me', async ({ admin }) => ({ email: admin.email }));
adminRoute('POST', 'logout', async ({ env, admin, req }) => { await env.DB.prepare('DELETE FROM auth_tokens WHERE token_hash=?').bind(admin.tokenHash).run(); return new Reply({ ok: true }, adminCookie(req, null)); });

adminRoute('GET', 'stats', async ({ env, t }) => {
  const one = (sql, ...a) => env.DB.prepare(sql).bind(...a).first();
  const [u, g, d1, d7, ban, rep, fb, newd] = await Promise.all([
    one('SELECT COUNT(*) AS c FROM users WHERE id NOT IN (SELECT from_id FROM merges)'), one("SELECT COUNT(DISTINCT user_id) AS c FROM identities WHERE provider='google'"),
    one('SELECT COUNT(*) AS c FROM users WHERE last_seen>?', t - DAY), one('SELECT COUNT(*) AS c FROM users WHERE last_seen>?', t - 7 * DAY),
    one('SELECT COUNT(*) AS c FROM users WHERE banned=1'), one("SELECT COUNT(*) AS c FROM reports r WHERE NOT EXISTS (SELECT 1 FROM handled h WHERE h.kind='report' AND h.ref_id=r.id)"),
    one("SELECT COUNT(*) AS c FROM feedback f WHERE NOT EXISTS (SELECT 1 FROM handled h WHERE h.kind='feedback' AND h.ref_id=f.id)"), one('SELECT COUNT(*) AS c FROM users WHERE created_at>?', t - 7 * DAY)]);
  const { results: units } = await env.DB.prepare('SELECT unit, COUNT(*) AS c FROM users GROUP BY unit ORDER BY c DESC LIMIT 12').all();
  // Hằng số nguyên viết thẳng (không bind) để phép chia là chia nguyên → gộp đúng theo ngày giờ Việt Nam.
  const { results: days } = await env.DB.prepare(`SELECT (created_at+${TZ})/${DAY} AS d, COUNT(DISTINCT user_id) AS c FROM ledger WHERE kind='earn' AND created_at>? GROUP BY d ORDER BY d`).bind(dayStart(t) - 13 * DAY).all();
  return { users: u.c, google: g.c, active1d: d1.c, active7d: d7.c, banned: ban.c, reportsOpen: rep.c, feedbackOpen: fb.c, new7d: newd.c,
    units: units.map(r => ({ unit: r.unit, count: r.c })), daily: days.map(r => ({ day: new Date(Math.floor(r.d) * DAY).toISOString().slice(0, 10), active: r.c })) };
});

adminRoute('GET', 'users', async ({ env, url }) => {
  const q = (url.searchParams.get('q') || '').trim().slice(0, 60), like = '%' + q.replace(/[%_]/g, '') + '%', idq = normId(q);
  const filter = url.searchParams.get('filter') || 'all', sort = url.searchParams.get('sort') || 'recent';
  const limit = Math.min(1000, Math.max(1, Number(url.searchParams.get('limit')) || 50)), offset = Math.max(0, Number(url.searchParams.get('offset')) || 0);
  const where = ['(?=\'\' OR u.name LIKE ? OR u.unit LIKE ? OR i.email LIKE ? OR u.id=?)'], args = [q, like, like, like, idq];
  if (filter === 'google') where.push('i.subject IS NOT NULL'); else if (filter === 'guest') where.push('i.subject IS NULL'); else if (filter === 'banned') where.push('u.banned=1');
  const order = { recent: 'u.last_seen DESC', xp: 'earned DESC', new: 'u.created_at DESC', name: 'u.name COLLATE NOCASE' }[sort] || 'u.last_seen DESC';
  const base = `FROM users u LEFT JOIN identities i ON i.user_id=u.id AND i.provider='google' WHERE ${where.join(' AND ')}`;
  const { results } = await env.DB.prepare(`SELECT u.id, u.name, u.unit, u.created_at, u.last_seen, u.banned, i.email,
      COALESCE((SELECT SUM(${XP_SQL('l.')}) FROM ledger l WHERE l.user_id=u.id AND l.kind IN ${XP_KINDS}),0) AS earned,
      COALESCE((SELECT SUM(amount) FROM ledger l WHERE l.user_id=u.id),0) AS balance,
      (SELECT into_id FROM merges m WHERE m.from_id=u.id) AS merged_into ${base} ORDER BY ${order} LIMIT ? OFFSET ?`).bind(...args, limit, offset).all();
  const total = await env.DB.prepare(`SELECT COUNT(*) AS c ${base}`).bind(...args).first();
  return { total: total.c, rows: results.map(r => ({ ...r, earned: Number(r.earned), balance: Number(r.balance), level: levelFor(Number(r.earned)), banned: !!r.banned })) };
});
adminRoute('GET', 'users/:id', async ({ env, params, t }) => {
  const id = normId(params.id), u = UID_RE.test(id) && await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(id).first();
  if (!u) fail(404, 'user', 'Không tìm thấy người dùng');
  const w = await wallet(env.DB, id);
  const [ident, ledgerRows, fr, msgs, repAgainst, repBy, merge, data] = await Promise.all([
    env.DB.prepare("SELECT email, created_at FROM identities WHERE user_id=? AND provider='google'").bind(id).first(),
    env.DB.prepare('SELECT kind, action, amount, item, qty, created_at FROM ledger WHERE user_id=? ORDER BY id DESC LIMIT 30').bind(id).all(),
    env.DB.prepare("SELECT COUNT(*) AS c FROM friends WHERE (a=? OR b=?) AND status='accepted'").bind(id, id).first(),
    env.DB.prepare('SELECT id, channel, text, created_at, hidden FROM messages WHERE sender=? ORDER BY id DESC LIMIT 15').bind(id).all(),
    env.DB.prepare('SELECT COUNT(*) AS c FROM reports WHERE target=?').bind(id).first(), env.DB.prepare('SELECT COUNT(*) AS c FROM reports WHERE reporter=?').bind(id).first(),
    env.DB.prepare('SELECT into_id, created_at FROM merges WHERE from_id=?').bind(id).first(), env.DB.prepare('SELECT LENGTH(data) AS n, updated_at FROM user_data WHERE user_id=?').bind(id).first()]);
  const ranks = u.banned || merge ? null : await adminRanks(env, id, t);
  return { user: { id: u.id, name: u.name, unit: u.unit, school: u.school, banned: !!u.banned, created_at: u.created_at, last_seen: u.last_seen, equip: parseEquip(u.equip, w.level) },
    wallet: w, ranks, google: ident ? { email: ident.email, linkedAt: ident.created_at } : null, friends: fr.c, reportsAgainst: repAgainst.c, reportsBy: repBy.c,
    mergedInto: merge?.into_id || null, syncData: data ? { bytes: data.n, updatedAt: data.updated_at } : null, ledger: ledgerRows.results, messages: msgs.results.map(m => ({ ...m, hidden: !!m.hidden, dm: m.channel !== 'community' })) };
});
adminRoute('POST', 'users/ban', async ({ env, body, admin, t }) => {
  const id = normId(body.id); if (!UID_RE.test(id)) fail(400, 'user', 'Mã không hợp lệ');
  const ban = !!body.banned, reason = body.reason ? String(body.reason).slice(0, 200) : '';
  const st = [env.DB.prepare('UPDATE users SET banned=? WHERE id=?').bind(ban ? 1 : 0, id), adminLog(env, admin.email, ban ? 'ban' : 'unban', id, reason, t)];
  if (ban) st.push(env.DB.prepare('DELETE FROM presence WHERE user_id=?').bind(id));
  if (ban && body.hideMessages) st.push(env.DB.prepare('UPDATE messages SET hidden=1 WHERE sender=?').bind(id));
  const r = await env.DB.batch(st); if (!r[0].meta.changes) fail(404, 'user', 'Không tìm thấy người dùng');
  return { ok: true, banned: ban };
});
// ---- Đánh số pháp danh trùng (dữ liệu trước khi có quy tắc tên duy nhất) ----
// Mỗi nhóm cùng tên (không phân biệt hoa / thường): người cấp cao nhất giữ nguyên tên; người còn lại theo cấp giảm dần
// được đặt "Tên 1", "Tên 2", … (bằng cấp thì ai tạo tài khoản trước đứng trước). Tài khoản đã hợp nhất vào Google
// (không đăng nhập được nữa) và tài khoản đang bị khóa xếp sau cùng. Số nào đã có người dùng thì bỏ qua sang số kế tiếp.
export function planNameDedupe(users, takenKeys) {
  const taken = new Set(takenKeys), groups = new Map();
  for (const u of users) { const k = u.name_key || nameKey(u.name); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(u); }
  const plan = [];
  for (const [key, list] of groups) {
    if (list.length < 2) continue;
    list.sort((a, b) => (a.merged ? 1 : 0) - (b.merged ? 1 : 0) || (a.banned ? 1 : 0) - (b.banned ? 1 : 0) || Number(b.earned) - Number(a.earned) || Number(a.created_at) - Number(b.created_at) || String(a.id).localeCompare(String(b.id)));
    const keeper = list[0], groupName = String(keeper.name).replace(/\s+/g, ' ').trim();
    const rows = [{ id: keeper.id, from: keeper.name, to: keeper.name, keep: true, level: levelFor(Number(keeper.earned)), earned: Number(keeper.earned), merged: !!keeper.merged, banned: !!keeper.banned }];
    let n = 1;
    for (const u of list.slice(1)) {
      const base = String(u.name).replace(/\s+/g, ' ').trim(); // mỗi người giữ kiểu viết hoa / thường của mình, chỉ thêm số
      let to, k;
      for (;; n++) { const suf = ' ' + n; to = (base.length + suf.length > 24 ? base.slice(0, 24 - suf.length).trim() : base) + suf; k = nameKey(to); if (!taken.has(k)) break; }
      taken.add(k); n++;
      rows.push({ id: u.id, from: u.name, to, toKey: k, keep: false, level: levelFor(Number(u.earned)), earned: Number(u.earned), merged: !!u.merged, banned: !!u.banned });
    }
    plan.push({ key, name: groupName, rows });
  }
  plan.sort((a, b) => b.rows.length - a.rows.length || a.name.localeCompare(b.name, 'vi'));
  return plan;
}
async function nameDedupePlan(env) {
  await ensureNameKeys(env.DB);
  const { results: dup } = await env.DB.prepare('SELECT name_key FROM users GROUP BY name_key HAVING COUNT(*)>1').all();
  if (!dup.length) return [];
  const keys = dup.map(r => r.name_key), users = [];
  for (let i = 0; i < keys.length; i += 40) { // tối đa 40 nhóm mỗi truy vấn (giới hạn số tham số của D1)
    const part = keys.slice(i, i + 40);
    const { results } = await env.DB.prepare(`SELECT u.id, u.name, u.name_key, u.created_at, u.banned, EXISTS(SELECT 1 FROM merges WHERE from_id=u.id) AS merged,
        COALESCE((SELECT SUM(${XP_SQL()}) FROM ledger WHERE user_id=u.id AND kind IN ${XP_KINDS}),0) AS earned
      FROM users u WHERE u.name_key IN (${part.map(() => '?').join(',')})`).bind(...part).all();
    users.push(...results);
  }
  const { results: all } = await env.DB.prepare('SELECT name_key FROM users').all();
  return planNameDedupe(users, all.map(r => r.name_key));
}
adminRoute('GET', 'names/duplicates', async ({ env }) => {
  const plan = await nameDedupePlan(env);
  return { groups: plan, renames: plan.reduce((s, g) => s + g.rows.length - 1, 0) };
});
adminRoute('POST', 'names/dedupe', async ({ env, body, admin, t }) => {
  if (body.confirm !== true) fail(400, 'confirm', 'Cần xác nhận trước khi đánh số');
  const plan = await nameDedupePlan(env), stmts = [];
  for (const g of plan) for (const r of g.rows) if (!r.keep) {
    // Chỉ đổi nếu tên vẫn như lúc lập kế hoạch (tránh ghi đè khi người dùng vừa tự đổi tên).
    stmts.push(env.DB.prepare('UPDATE users SET name=?, name_key=? WHERE id=? AND name_key=?').bind(r.to, r.toKey, r.id, g.key));
    stmts.push(adminLog(env, admin.email, 'rename_dedupe', r.id, `${r.from} → ${r.to} (cấp ${r.level}; giữ tên: ${g.rows[0].id})`, t));
  }
  let changed = 0;
  for (let i = 0; i < stmts.length; i += 80) { const res = await env.DB.batch(stmts.slice(i, i + 80)); for (let j = 0; j < res.length; j += 2) changed += Number(res[j]?.meta?.changes || 0); }
  // Bảng xếp hạng đang lưu tên cũ → tính lại.
  lbMem.clear(); await env.DB.prepare("DELETE FROM settings WHERE k LIKE 'lb:%'").run();
  return { ok: true, renamed: changed, groups: plan.length };
});
adminRoute('POST', 'users/rename', async ({ env, body, admin, t }) => {
  const id = normId(body.id); if (!UID_RE.test(id)) fail(400, 'user', 'Mã không hợp lệ');
  const n = checkText(body.name, { min: 2, max: 24 }); if (!n.ok) fail(400, 'name', 'Tên: ' + n.message);
  const old = await env.DB.prepare('SELECT name FROM users WHERE id=?').bind(id).first(); if (!old) fail(404, 'user', 'Không tìm thấy người dùng');
  const key = nameKey(n.text); if (key !== nameKey(old.name) && await nameTaken(env.DB, key, id)) fail(409, 'name_taken', 'Pháp danh này đã có người khác dùng');
  await env.DB.batch([env.DB.prepare('UPDATE users SET name=?, name_key=? WHERE id=?').bind(n.text, key, id), adminLog(env, admin.email, 'rename', id, `${old.name} → ${n.text}`, t)]);
  return { ok: true, name: n.text };
});
// ---- Quản trị cộng / trừ búp sen và XP (cấp) ----
// Mỗi lần là một dòng sổ ghi riêng (tra lại được, người dùng không tự tạo được) + một dòng admin_log:
//  · kind 'admin',   action 'sen': amount = búp sen cộng (+) / trừ (−). Không đổi XP.
//  · kind 'adminxp', action 'xp' : qty = XP cộng (+) / trừ (−), amount = 0 nên không đổi số dư. Cấp tính lại theo XP.
// XP quản trị tính vào bảng xếp hạng "Búp sen" (đồng bộ với cấp); búp sen quản trị thì không (bảng không xếp theo số dư).
// Không tính vào thống kê hoạt động, chuỗi ngày tu, tiến độ nhiệm vụ hay bảng Công quả (các chỗ đó chỉ đọc kind 'earn' / 'quest').
const GRANT_SEN_MAX = 1000000;
adminRoute('POST', 'users/grant', async ({ env, body, admin, t }) => {
  const id = normId(body.id); if (!UID_RE.test(id)) fail(400, 'user', 'Mã không hợp lệ');
  const u = await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(id).first(); if (!u) fail(404, 'user', 'Không tìm thấy người dùng');
  const merged = await env.DB.prepare('SELECT into_id FROM merges WHERE from_id=?').bind(id).first();
  if (merged) fail(409, 'merged', `Tài khoản này đã hợp nhất vào BA-${merged.into_id}, hãy cộng cho tài khoản đó`);
  const reason = String(body.reason || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  const w = await wallet(env.DB, id), int = v => (v === '' || v == null ? NaN : Math.trunc(Number(v)));
  const ref = 'admin:' + randId(12);
  let ins, detail, action;
  // set: true → amount là con số muốn đặt (số dư / XP sau khi sửa); máy chủ tự tính phần chênh lệch để ghi sổ.
  const set = body.set === true;
  if (set) {
    const target = int(body.amount);
    if (!Number.isFinite(target) || target < 0) fail(400, 'amount', 'Con số muốn đặt phải từ 0 trở lên');
    if (body.type === 'sen' && target > GRANT_SEN_MAX + Math.max(0, w.balance)) fail(400, 'amount', `Mỗi lần chỉ cộng tối đa ${GRANT_SEN_MAX.toLocaleString('vi-VN')} búp sen`);
    body = { ...body, amount: target - (body.type === 'sen' ? w.balance : w.earned), level: undefined };
    if (!body.amount) fail(400, 'amount', 'Con số này đang đúng như vậy rồi');
  }
  if (body.type === 'sen') {
    const sen = int(body.amount);
    if (!Number.isFinite(sen) || !sen || Math.abs(sen) > GRANT_SEN_MAX) fail(400, 'amount', `Số búp sen phải khác 0 và không quá ${GRANT_SEN_MAX.toLocaleString('vi-VN')}`);
    if (w.balance + sen < 0) fail(400, 'amount', `Chỉ trừ được tối đa ${w.balance.toLocaleString('vi-VN')} búp sen (số dư hiện có)`);
    // Trừ: chỉ ghi khi số dư lúc ghi vẫn đủ (phòng người dùng vừa tiêu cùng lúc).
    ins = env.DB.prepare(`INSERT OR IGNORE INTO ledger(user_id,kind,action,amount,ref,created_at) SELECT ?, 'admin', 'sen', ?, ?, ?
      WHERE ? > 0 OR (SELECT COALESCE(SUM(amount),0) FROM ledger WHERE user_id=?) >= ?`).bind(id, sen, ref, t, sen, id, -sen);
    action = 'grant_sen'; detail = `${sen > 0 ? '+' : ''}${sen} búp sen (${w.balance} → ${w.balance + sen})`;
  } else if (body.type === 'xp') {
    let xp;
    if (body.level !== undefined && body.level !== null && body.level !== '') {
      const L = int(body.level); if (!(L >= 1 && L <= MAX_LEVEL)) fail(400, 'level', `Cấp phải từ 1 đến ${MAX_LEVEL}`);
      xp = xpAtLevel(L) - w.earned;
      if (!xp) fail(400, 'level', `Người này đang ở đúng mốc cấp ${L} rồi`);
    } else {
      xp = int(body.amount);
      if (!Number.isFinite(xp) || !xp || Math.abs(xp) > xpAtLevel(MAX_LEVEL)) fail(400, 'amount', `Số XP phải khác 0 và không quá ${xpAtLevel(MAX_LEVEL).toLocaleString('vi-VN')}`);
    }
    if (w.earned + xp < 0) fail(400, 'amount', `Chỉ trừ được tối đa ${w.earned.toLocaleString('vi-VN')} XP (XP hiện có)`);
    ins = env.DB.prepare("INSERT OR IGNORE INTO ledger(user_id,kind,action,amount,qty,ref,created_at) VALUES(?, 'adminxp', 'xp', 0, ?, ?, ?)").bind(id, xp, ref, t);
    action = 'grant_xp'; detail = `${xp > 0 ? '+' : ''}${xp} XP (cấp ${w.level} → ${levelFor(w.earned + xp)})`;
  } else fail(400, 'type', 'Chọn cộng búp sen hoặc XP');
  const r = await ins.run();
  if (!r.meta.changes) fail(409, 'balance', 'Số dư vừa thay đổi, không đủ để trừ. Mở lại người dùng rồi thử lại');
  await adminLog(env, admin.email, action, id, detail + (reason ? ' · ' + reason : ''), t).run();
  await lbInvalidate(env); // bảng xếp hạng phản ánh ngay con số mới
  return { ok: true, wallet: await wallet(env.DB, id), ranks: await adminRanks(env, id, t) };
});
// Hạng hiện tại trên 2 tab bảng "Búp sen" (null = chưa có điểm). Dùng bảng đã lưu, điểm của người đó tính tươi.
async function adminRanks(env, id, t) {
  const out = {};
  for (const p of ['balance', 'all']) { const c = await boardCache(env, 'sen', p, t), s = await boardScore(env, id, 'sen', p, t); out[p] = { score: s, rank: rankIn(c, s), of: c.scores.length }; }
  return out;
}
// Xóa vĩnh viễn theo yêu cầu người dùng (chính sách bảo mật): phải gửi lại đúng mã để xác nhận.
adminRoute('POST', 'users/delete', async ({ env, body, admin, t }) => {
  const id = normId(body.id); if (!UID_RE.test(id) || normId(body.confirm) !== id) fail(400, 'confirm', 'Nhập lại đúng mã đồng tu để xác nhận xóa');
  const u = await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(id).first(); if (!u) fail(404, 'user', 'Không tìm thấy người dùng');
  const db = env.DB, s = sql => db.prepare(sql);
  await db.batch([
    s('DELETE FROM ledger WHERE user_id=?').bind(id), s('DELETE FROM wallet_cache WHERE user_id=?').bind(id), s('DELETE FROM fund_donors WHERE user_id=?').bind(id), s('DELETE FROM signups WHERE user_id=?').bind(id), s('DELETE FROM sessions WHERE user_id=?').bind(id), s('DELETE FROM friends WHERE a=? OR b=?').bind(id, id),
    s('DELETE FROM blocks WHERE user_id=? OR blocked=?').bind(id, id), s('DELETE FROM presence WHERE user_id=?').bind(id), s('DELETE FROM auth_tokens WHERE user_id=?').bind(id),
    s('DELETE FROM identities WHERE user_id=?').bind(id), s('DELETE FROM user_data WHERE user_id=?').bind(id), s('DELETE FROM dm_reads WHERE user_id=? OR peer=?').bind(id, id),
    s('DELETE FROM messages WHERE sender=? OR channel LIKE ? OR channel LIKE ?').bind(id, `dm:${id}:%`, `dm:%:${id}`), s('DELETE FROM gifts WHERE sender=? OR receiver=?').bind(id, id),
    s('DELETE FROM reports WHERE reporter=? OR target=?').bind(id, id), s('DELETE FROM feedback WHERE user_id=?').bind(id), s('DELETE FROM merges WHERE from_id=? OR into_id=?').bind(id, id),
    s('DELETE FROM users WHERE id=?').bind(id), adminLog(env, admin.email, 'delete', id, body.reason ? String(body.reason).slice(0, 200) : 'yêu cầu xóa dữ liệu', t)]);
  return { ok: true };
});

adminRoute('GET', 'reports', async ({ env, url }) => {
  const open = url.searchParams.get('status') !== 'done';
  const { results } = await env.DB.prepare(`SELECT r.*, ru.name AS reporter_name, tu.name AS target_name, tu.banned AS target_banned, m.text AS msg_text, m.hidden AS msg_hidden, h.action AS handled_action, h.admin AS handled_by, h.created_at AS handled_at
    FROM reports r LEFT JOIN users ru ON ru.id=r.reporter LEFT JOIN users tu ON tu.id=r.target LEFT JOIN messages m ON m.id=r.message_id LEFT JOIN handled h ON h.kind='report' AND h.ref_id=r.id
    WHERE ${open ? 'h.ref_id IS NULL' : 'h.ref_id IS NOT NULL'} ORDER BY r.id DESC LIMIT 200`).all();
  return { rows: results.map(r => ({ ...r, reason_label: REPORT_REASONS[r.reason] || r.reason, target_banned: !!r.target_banned, msg_hidden: !!r.msg_hidden })) };
});
adminRoute('POST', 'reports/resolve', async ({ env, body, admin, t }) => {
  const r = await env.DB.prepare('SELECT * FROM reports WHERE id=?').bind(Number(body.id) || 0).first(); if (!r) fail(404, 'report', 'Không tìm thấy báo cáo');
  const action = ['dismiss', 'hide', 'ban'].includes(body.action) ? body.action : fail(400, 'action', 'Cách xử lý không hợp lệ');
  const st = [env.DB.prepare('INSERT OR REPLACE INTO handled(kind,ref_id,action,admin,created_at) VALUES(?,?,?,?,?)').bind('report', r.id, action, admin.email, t), adminLog(env, admin.email, 'report_' + action, r.target, 'báo cáo #' + r.id, t)];
  if ((action === 'hide' || action === 'ban') && r.message_id) st.push(env.DB.prepare('UPDATE messages SET hidden=1 WHERE id=?').bind(r.message_id));
  if (action === 'ban') st.push(env.DB.prepare('UPDATE users SET banned=1 WHERE id=?').bind(r.target), env.DB.prepare('DELETE FROM presence WHERE user_id=?').bind(r.target));
  await env.DB.batch(st); return { ok: true };
});
adminRoute('GET', 'feedback', async ({ env, url }) => {
  const open = url.searchParams.get('status') !== 'done';
  const { results } = await env.DB.prepare(`SELECT f.*, u.name, u.unit, h.admin AS handled_by, h.created_at AS handled_at FROM feedback f LEFT JOIN users u ON u.id=f.user_id LEFT JOIN handled h ON h.kind='feedback' AND h.ref_id=f.id
    WHERE ${open ? 'h.ref_id IS NULL' : 'h.ref_id IS NOT NULL'} ORDER BY f.id DESC LIMIT 200`).all();
  return { rows: results.map(r => ({ ...r, category_label: FEEDBACK_TYPES[r.category] || r.category })) };
});
adminRoute('POST', 'feedback/done', async ({ env, body, admin, t }) => {
  const id = Number(body.id) || 0; if (!(await env.DB.prepare('SELECT 1 AS x FROM feedback WHERE id=?').bind(id).first())) fail(404, 'feedback', 'Không tìm thấy góp ý');
  await env.DB.batch([env.DB.prepare('INSERT OR REPLACE INTO handled(kind,ref_id,action,admin,created_at) VALUES(?,?,?,?,?)').bind('feedback', id, 'done', admin.email, t), adminLog(env, admin.email, 'feedback_done', id, null, t)]);
  return { ok: true };
});

// Bảng thông báo: ghi đè nội dung không cần triển khai lại (khóa 'notices' trong settings).
function cleanNotices(list) {
  if (!Array.isArray(list) || list.length > 20) fail(400, 'notices', 'Danh sách bảng thông báo không hợp lệ');
  const str = (v, n) => String(v ?? '').slice(0, n), lines = (v, k, n) => (Array.isArray(v) ? v : []).slice(0, k).map(x => str(x, n)).filter(Boolean);
  const date = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : undefined;
  return list.map(n => {
    const x = Number(n.x), z = Number(n.z); if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 140 || Math.abs(z) > 140) fail(400, 'notices', 'Tọa độ bảng không hợp lệ');
    const o = { id: str(n.id, 40).replace(/[^\w-]/g, '') || 'bang-' + Math.round(Math.abs(x) + Math.abs(z)), enabled: n.enabled !== false, x, z, facing: Number(n.facing) || 0, radius: Math.min(15, Math.max(2, Number(n.radius) || 5)),
      icon: str(n.icon, 8) || '✦', title: str(n.title, 40) || 'THÔNG BÁO', board: lines(n.board, 5, 40), highlight: str(n.highlight, 12), body: lines(n.body, 8, 300), signature: str(n.signature, 40) || 'ACV · Bình An Tự' };
    if (date(n.showFrom)) o.showFrom = n.showFrom; if (date(n.showUntil)) o.showUntil = n.showUntil;
    if (SIGNUPS[n.signup]) o.signup = n.signup; // nút đăng ký lớp gắn với bảng
    if (n.loginPopup) o.loginPopup = true;
    if (n.stopAfterRead) o.stopAfterRead = true; // thôi tự mở khi người chơi đã đọc sách ở Thư Hiên
    if (n.where) o.where = str(n.where, 60);    // chữ trên nút "Để sau"
    const g = n.goto; if (g && Number.isFinite(Number(g.x)) && Number.isFinite(Number(g.z)) && Math.abs(g.x) <= 140 && Math.abs(g.z) <= 140) // nút "đến nơi"
      o.goto = { x: Number(g.x), z: Number(g.z), yaw: Number(g.yaw) || 0, label: str(g.label, 40) || 'Đến nơi', toast: str(g.toast, 120) };
    if (n.barrier && Number.isFinite(Number(n.barrier.x)) && Number.isFinite(Number(n.barrier.z))) o.barrier = { x: Number(n.barrier.x), z: Number(n.barrier.z), width: Math.min(8, Math.max(1, Number(n.barrier.width) || 3)) };
    return o;
  });
}
adminRoute('GET', 'notices', async ({ env }) => { const r = await env.DB.prepare("SELECT v, updated_at FROM settings WHERE k='notices'").first(); let v = null; try { v = r ? JSON.parse(r.v) : null; } catch {} return { override: v, updatedAt: r?.updated_at || null }; });
adminRoute('POST', 'notices', async ({ env, body, admin, t }) => {
  const notices = cleanNotices(body.notices);
  await env.DB.batch([env.DB.prepare('INSERT OR REPLACE INTO settings(k,v,updated_at) VALUES(?,?,?)').bind('notices', JSON.stringify({ version: 1, notices }), t), adminLog(env, admin.email, 'notices_save', 'notices', notices.map(n => n.id).join(', '), t)]);
  return { ok: true, notices };
});
adminRoute('POST', 'notices/reset', async ({ env, admin, t }) => { await env.DB.batch([env.DB.prepare("DELETE FROM settings WHERE k='notices'"), adminLog(env, admin.email, 'notices_reset', 'notices', null, t)]); return { ok: true }; });
adminRoute('GET', 'log', async ({ env }) => { const { results } = await env.DB.prepare('SELECT * FROM admin_log ORDER BY id DESC LIMIT 200').all(); return { rows: results }; });

route('GET', 'content/notices', false, async ({ env }) => { const r = await env.DB.prepare("SELECT v FROM settings WHERE k='notices'").first(); try { return r ? JSON.parse(r.v) : { notices: null }; } catch { return { notices: null }; } });

// "Có gì mới": ghi đè config/changelog.json từ trang quản trị (khóa 'changelog' trong settings). Đợt mới nhất đặt ĐẦU danh sách;
// đổi id đợt đầu = người chơi thấy bảng "Có gì mới" một lần nữa.
function cleanChangelog(list) {
  if (!Array.isArray(list) || list.length > 12) fail(400, 'changelog', 'Danh sách cập nhật không hợp lệ (tối đa 12 đợt)');
  const str = (v, n) => String(v ?? '').trim().slice(0, n), ids = new Set();
  return list.map((u, i) => {
    let id = str(u.id, 40).replace(/[^\w-]/g, '') || 'dot-' + i; while (ids.has(id)) id += '-b'; ids.add(id);
    const items = (Array.isArray(u.items) ? u.items : []).slice(0, 25).map(it => ({ icon: str(it?.icon, 8) || '•', text: str(it?.text, 300) })).filter(it => it.text);
    if (!items.length) fail(400, 'changelog', `Đợt "${str(u.title, 40) || id}" chưa có dòng nội dung nào`);
    return { id, date: str(u.date, 20), title: str(u.title, 60) || 'Cập nhật', items };
  });
}
adminRoute('GET', 'changelog', async ({ env }) => { const r = await env.DB.prepare("SELECT v, updated_at FROM settings WHERE k='changelog'").first(); let v = null; try { v = r ? JSON.parse(r.v) : null; } catch {} return { override: v, updatedAt: r?.updated_at || null }; });
adminRoute('POST', 'changelog', async ({ env, body, admin, t }) => {
  const updates = cleanChangelog(body.updates);
  await env.DB.batch([env.DB.prepare('INSERT OR REPLACE INTO settings(k,v,updated_at) VALUES(?,?,?)').bind('changelog', JSON.stringify({ version: 1, updates }), t), adminLog(env, admin.email, 'changelog_save', 'changelog', updates.map(u => u.id).join(', '), t)]);
  return { ok: true, updates };
});
adminRoute('POST', 'changelog/reset', async ({ env, admin, t }) => { await env.DB.batch([env.DB.prepare("DELETE FROM settings WHERE k='changelog'"), adminLog(env, admin.email, 'changelog_reset', 'changelog', null, t)]); return { ok: true }; });
route('GET', 'content/changelog', false, async ({ env }) => { const r = await env.DB.prepare("SELECT v FROM settings WHERE k='changelog'").first(); try { return r ? JSON.parse(r.v) : { updates: null }; } catch { return { updates: null }; } });

// ---- Thời tiết Sài Gòn (Open-Meteo · dữ liệu MÔ HÌNH, không phải cảm biến tại chùa) ------------------------------------
// Một điểm cố định ở trung tâm TP.HCM — không dùng vị trí người chơi. Máy chủ gọi Open-Meteo, chuẩn hóa rồi giữ dùng chung
// WEATHER.ttl (10 phút): trong bộ nhớ của isolate + Cache API của Cloudflare (nếu có). Trình duyệt chỉ gọi GET /api/weather.
// Lỗi mạng → trả mẫu gần nhất (stale: true) trong WEATHER.staleMax; không có mẫu → condition 'unavailable'. Không bịa mưa/nắng.
// Giấy phép: gói miễn phí của Open-Meteo chỉ cho mục đích phi thương mại, dữ liệu CC BY 4.0 (game ghi nguồn trong bảng Thời tiết).
// Nếu chuyển gói trả phí: đặt secret OPEN_METEO_KEY ở máy chủ (không bao giờ đưa xuống trình duyệt) → tự dùng customer-api.
const WEATHER = {
  lat: 10.8231, lon: 106.6297, place: 'Sài Gòn', ttl: 10 * 60000, staleMax: 3 * 3600000, retry: 60000, timeout: 6000,
  fields: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
  cacheKey: 'https://binhan-cache.invalid/weather/saigon-v1'
};
let wxMem = null, wxFailAt = -Infinity, wxPending = null;
// Mã thời tiết WMO → trạng thái gọn cho game. Ưu tiên mã thời tiết; lượng mưa (mm trong `interval` giây) chỉ để chỉnh cường độ
// hoặc bắt trường hợp mã chưa báo mưa nhưng đã có mưa đo được. Không suy ra mưa từ độ ẩm.
export function normalizeWeather(c, t) {
  if (!c || typeof c !== 'object' || c.weather_code === null || !Number.isFinite(Number(c.weather_code))) return null;
  const n = (k, d = null) => (c[k] === null || c[k] === undefined || !Number.isFinite(Number(c[k])) ? d : Number(c[k]));
  const r1 = v => (v === null ? null : Math.round(v * 10) / 10);
  const code = n('weather_code'), cc = n('cloud_cover'), interval = n('interval', 900) || 900;
  const mm = Math.max(n('precipitation', 0), n('rain', 0) + n('showers', 0)), rate = mm * 3600 / interval; // mm/giờ
  const LV = ['none', 'light', 'moderate', 'heavy'], byRate = mm < 0.1 ? 0 : rate >= 7.6 ? 3 : rate >= 2.5 ? 2 : 1;
  const byCode = [55, 57, 65, 67, 82].includes(code) ? 3 : [53, 63, 81].includes(code) ? 2 : [51, 56, 61, 66, 80].includes(code) ? 1 : 0;
  let condition, lv = 0;
  if (code >= 95 && code <= 99) { condition = 'thunderstorm'; lv = byRate || 2; }
  else if (byCode || byRate) { condition = 'rain'; lv = Math.max(byCode, byRate); }
  else if (code === 45 || code === 48) condition = 'fog';
  else if (code === 3) condition = 'overcast';
  else if (code === 2) condition = 'partlyCloudy';
  else if (code === 0 || code === 1) condition = 'clear';
  else condition = cc === null ? 'partlyCloudy' : cc >= 85 ? 'overcast' : cc >= 35 ? 'partlyCloudy' : 'clear';
  return {
    condition, intensity: LV[lv], code, temperatureC: r1(n('temperature_2m')), feelsLikeC: r1(n('apparent_temperature')), humidity: n('relative_humidity_2m'),
    cloudCover: cc, precipMm: r1(mm), windKmh: r1(n('wind_speed_10m')), windGustKmh: r1(n('wind_gusts_10m')), windDirection: n('wind_direction_10m'),
    isDay: n('is_day', 1) === 1, updatedAt: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(c.time || '') ? c.time + ':00+07:00' : new Date(t + TZ).toISOString().slice(0, 19) + '+07:00', fetchedAt: t
  };
}
async function loadWeather(env, t) {
  const fresh = () => wxMem && t - wxMem.at >= 0 && t - wxMem.at < WEATHER.ttl;
  if (fresh()) return wxMem;
  const cache = typeof caches !== 'undefined' && caches.default ? caches.default : null;
  if (cache) { try { const hit = await cache.match(WEATHER.cacheKey); const j = hit ? await hit.json() : null; if (j?.data && Number.isFinite(j.at) && (!wxMem || j.at > wxMem.at)) wxMem = j; } catch { /* không có cache thì gọi thẳng */ } }
  if (fresh() || t - wxFailAt < WEATHER.retry) return wxMem;
  // Nhiều yêu cầu đến cùng lúc chỉ gọi Open-Meteo một lần.
  if (!wxPending) wxPending = (async () => {
    try {
      const key = env.OPEN_METEO_KEY, base = key ? 'https://customer-api.open-meteo.com' : 'https://api.open-meteo.com';
      const url = `${base}/v1/forecast?latitude=${WEATHER.lat}&longitude=${WEATHER.lon}&current=${WEATHER.fields}&timezone=Asia%2FHo_Chi_Minh${key ? '&apikey=' + encodeURIComponent(key) : ''}`;
      const res = await (env.WEATHER_FETCH || fetch)(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(WEATHER.timeout) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = normalizeWeather((await res.json())?.current, t);
      if (!data) throw new Error('dữ liệu không hợp lệ');
      wxMem = { at: t, data };
      if (cache) await cache.put(WEATHER.cacheKey, new Response(JSON.stringify(wxMem), { headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${WEATHER.staleMax / 1000}` } })).catch(() => {});
    } catch (e) { wxFailAt = t; console.warn('weather', e?.message || e); } finally { wxPending = null; }
  })();
  await wxPending;
  return wxMem;
}
route('GET', 'weather', false, async ({ env, t }) => {
  const w = await loadWeather(env, t), meta = { place: WEATHER.place, source: 'Open-Meteo', license: 'CC BY 4.0', refreshMs: WEATHER.ttl };
  if (!w || t - w.at > WEATHER.staleMax) return { condition: 'unavailable', intensity: 'none', stale: true, ...meta };
  return { ...w.data, stale: t - w.at > WEATHER.ttl + 5 * 60000, ...meta };
});

// Kiểm tra pháp danh trước khi vào chùa (có phiên thì tên của chính mình luôn hợp lệ).
route('GET', 'names/check', false, async ({ env, req, url, t }) => {
  const n = checkText(url.searchParams.get('name') || '', { min: 2, max: 24 }); if (!n.ok) fail(400, 'name', 'Tên: ' + n.message);
  const me = await authUser(req, env, t, true), key = nameKey(n.text);
  if (me && key === nameKey(me.name)) return { ok: true, own: true };
  // current: tên hiện tại của chính tài khoản đang đăng nhập (ví dụ đã được đánh số "An Nhiên 2") để game điền lại.
  if (await nameTaken(env.DB, key, me?.id || '')) fail(409, 'name_taken', NAME_TAKEN, me ? { current: me.name } : undefined);
  return { ok: true };
});

route('POST', 'auth/anon', false, async ({ env, body, req, t }) => {
  const name = checkText(body.name, { min: 2, max: 24 }); if (!name.ok) fail(400, 'name', 'Tên: ' + name.message);
  const unit = checkText(body.unit || 'Khách', { max: 60 }); if (!unit.ok) fail(400, 'unit', 'Đơn vị chưa hợp lệ');
  const key = nameKey(name.text);
  if (await nameTaken(env.DB, key)) fail(409, 'name_taken', NAME_TAKEN); // kiểm tra trước để thử tên khác không tốn lượt tạo tài khoản
  const ip = req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || 'local';
  if (!(await rateHit(env.DB, 'acct:' + (await sha((env.SALT || 'binhan') + ip)).slice(0, 24), 3600000, 8, t))) fail(429, 'rate', 'Đã tạo quá nhiều tài khoản từ mạng này, thử lại sau một giờ');
  const token = randToken(); let id;
  for (let i = 0; i < 5; i++) {
    id = randId(8);
    // Một câu lệnh duy nhất (nguyên tử): hai người cùng bấm một lúc thì chỉ một người được tên.
    const r = await env.DB.prepare('INSERT OR IGNORE INTO users(id,name,name_key,unit,token_hash,school,equip,created_at,last_seen) SELECT ?,?,?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM users WHERE name_key=?)').bind(id, name.text, key, unit.text, await sha(token), '', JSON.stringify(DEFAULT_EQUIP), t, t, key).run();
    if (r.meta.changes) return { token, id };
    if (await nameTaken(env.DB, key)) fail(409, 'name_taken', NAME_TAKEN);
  }
  fail(500, 'id', 'Không tạo được tài khoản, thử lại');
});

route('GET', 'me', true, async ({ env, u, t }) => {
  // Mỗi ngày tặng 3 nén hương để gửi cho bạn đồng tu (tối đa giữ 9 nén).
  await env.DB.prepare("INSERT OR IGNORE INTO ledger(user_id,kind,amount,item,qty,ref,created_at) SELECT ?, 'daily', 0, 'qua_huong', 3, ?, ? WHERE (SELECT COALESCE(SUM(qty),0) FROM ledger WHERE user_id=? AND item='qua_huong')<9").bind(u.id, 'daily:' + dayKey(t), t, u.id).run();
  const w = await wallet(env.DB, u.id);
  const [inv, threads, reqs, gifts] = await Promise.all([
    inventory(env.DB, u.id, w.level), unreadDM(env.DB, u.id),
    env.DB.prepare("SELECT COUNT(*) AS c FROM friends WHERE (a=? OR b=?) AND status='pending' AND requester<>?").bind(u.id, u.id, u.id).first(),
    env.DB.prepare('SELECT COUNT(*) AS c FROM gifts WHERE receiver=? AND seen=0').bind(u.id).first()
  ]);
  const link = await linkedOf(env, u.id);
  return { user: publicUser(u, w.level), ...w, inventory: inv, unread: { dm: threads, requests: Number(reqs?.c || 0), gifts: Number(gifts?.c || 0) },
    account: { google: !!link, email: link ? maskEmail(link.email) : '', session: u._isDevice ? 'device' : 'guest' } };
});
async function unreadDM(db, uid) {
  // Dùng index messages_recipient thay vì quét "channel LIKE" trên toàn bảng tin nhắn.
  const r = await db.prepare(`SELECT COUNT(*) AS c FROM messages m WHERE m.recipient=? AND m.hidden=0
     AND m.id > COALESCE((SELECT last_id FROM dm_reads WHERE user_id=? AND peer=m.sender),0)`).bind(uid, uid).first();
  return Number(r?.c || 0);
}

route('POST', 'me/update', true, async ({ env, u, body }) => {
  const sets = [], args = []; let guardKey = null;
  if (body.name !== undefined) {
    const n = checkText(body.name, { min: 2, max: 24 }); if (!n.ok) fail(400, 'name', 'Tên: ' + n.message);
    const key = nameKey(n.text);
    // Đổi cách viết hoa / thường của chính tên mình thì luôn được; đổi sang tên khác thì tên đó phải chưa có ai dùng.
    if (key !== nameKey(u.name)) { if (await nameTaken(env.DB, key, u.id)) fail(409, 'name_taken', NAME_TAKEN); guardKey = key; }
    sets.push('name=?', 'name_key=?'); args.push(n.text, key);
  }
  if (body.unit !== undefined) { const n = checkText(body.unit, { max: 60 }); if (!n.ok) fail(400, 'unit', 'Đơn vị chưa hợp lệ'); sets.push('unit=?'); args.push(n.text); }
  if (body.school !== undefined) { if (body.school !== '' && !SCHOOLS[body.school]) fail(400, 'school', 'Pháp môn không hợp lệ'); sets.push('school=?'); args.push(body.school); }
  if (sets.length) {
    const r = guardKey
      ? await env.DB.prepare(`UPDATE users SET ${sets.join(',')} WHERE id=? AND NOT EXISTS (SELECT 1 FROM users WHERE name_key=? AND id<>?)`).bind(...args, u.id, guardKey, u.id).run()
      : await env.DB.prepare(`UPDATE users SET ${sets.join(',')} WHERE id=?`).bind(...args, u.id).run();
    if (guardKey && !r.meta.changes) fail(409, 'name_taken', NAME_TAKEN);
  }
  const nu = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(u.id).first();
  return { user: publicUser(nu, (await wallet(env.DB, u.id)).level) };
});

// ---- Ghi nhận hoạt động -------------------------------------------------
route('POST', 'earn', true, async ({ env, u, body, t }) => {
  const A = ACTIONS[body.action]; if (!A || A.kind !== 'instant') fail(400, 'action', 'Hoạt động không hợp lệ');
  if (!REF_RE.test(body.ref || '')) fail(400, 'ref', 'Thiếu mã yêu cầu');
  const amt = amountFor(body.action, u.school);
  const r = await env.DB.prepare(`INSERT OR IGNORE INTO ledger(user_id,kind,action,amount,ref,created_at)
     SELECT ?, 'earn', ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM ledger WHERE user_id=? AND action=? AND kind='earn' AND created_at>?)
     AND (SELECT COUNT(*) FROM ledger WHERE user_id=? AND action=? AND kind='earn' AND created_at>=?) < ?`)
    .bind(u.id, body.action, amt, body.ref, t, u.id, body.action, t - A.cooldown * 1000, u.id, body.action, dayStart(t), A.daily).run();
  const w = await wallet(env.DB, u.id);
  if (r.meta.changes) return { amount: amt, ...w };
  const dup = await env.DB.prepare('SELECT amount FROM ledger WHERE user_id=? AND ref=?').bind(u.id, body.ref).first();
  if (dup) return { amount: dup.amount, duplicate: true, ...w };
  const cnt = await env.DB.prepare("SELECT COUNT(*) AS c FROM ledger WHERE user_id=? AND action=? AND kind='earn' AND created_at>=?").bind(u.id, body.action, dayStart(t)).first();
  return { amount: 0, reason: Number(cnt.c) >= A.daily ? 'daily' : 'cooldown', ...w };
});

route('POST', 'session/start', true, async ({ env, u, body, t }) => {
  const A = ACTIONS[body.action]; if (!A || (A.kind !== 'session' && A.kind !== 'minutes')) fail(400, 'action', 'Hoạt động không hợp lệ');
  if (A.ticket) fail(400, 'ticket', 'Hoạt động này cần mua vé trước'); // thuyền vòng quanh chùa: mở phiên qua boat/ticket
  await env.DB.prepare('DELETE FROM sessions WHERE user_id=? AND started_at<?').bind(u.id, t - 3 * 3600000).run();
  const open = await env.DB.prepare('SELECT COUNT(*) AS c FROM sessions WHERE user_id=? AND done=0').bind(u.id).first();
  if (Number(open.c) > 12) await env.DB.prepare('DELETE FROM sessions WHERE user_id=? AND done=0').bind(u.id).run();
  const sid = randId(16);
  await env.DB.prepare('INSERT INTO sessions(id,user_id,action,started_at) VALUES(?,?,?,?)').bind(sid, u.id, body.action, t).run();
  return { sid, min: A.min };
});

route('POST', 'session/finish', true, async ({ env, u, body, t }) => {
  const s = await env.DB.prepare('SELECT * FROM sessions WHERE id=? AND user_id=?').bind(String(body.sid || ''), u.id).first();
  if (!s) fail(404, 'session', 'Không tìm thấy phiên hoạt động');
  if (s.done) return { amount: s.amount, duplicate: true, ...(await wallet(env.DB, u.id)) };
  const A = ACTIONS[s.action], elapsed = t - s.started_at;
  let units = 1;
  if (A.kind === 'minutes') { const per = A.per || 1; units = Math.min(Math.floor(A.maxMin / per), Math.floor(elapsed / 60000 / per)); if (units < 1) fail(400, 'too_short', `Cần ngồi ít nhất ${per} phút trọn vẹn để ghi nhận`); }
  else if (elapsed < A.min * 1000 - 1500) fail(400, 'too_fast', 'Hoạt động chưa hoàn tất');
  const amt = amountFor(s.action, u.school, units), ref = 'sess:' + s.id;
  await env.DB.batch([
    env.DB.prepare(`INSERT OR IGNORE INTO ledger(user_id,kind,action,amount,ref,created_at) SELECT ?, 'earn', ?, ?, ?, ?
      WHERE (SELECT COUNT(*) FROM ledger WHERE user_id=? AND action=? AND kind='earn' AND created_at>=?) < ?`).bind(u.id, s.action, amt, ref, t, u.id, s.action, dayStart(t), A.daily),
    env.DB.prepare('UPDATE sessions SET done=1, amount=COALESCE((SELECT amount FROM ledger WHERE user_id=? AND ref=?),0) WHERE id=?').bind(u.id, ref, s.id)
  ]);
  const got = await env.DB.prepare('SELECT amount FROM ledger WHERE user_id=? AND ref=?').bind(u.id, ref).first();
  // Chăm sóc vườn thú có thưởng → chùa góp PET_FUND.care vào quỹ thức ăn chung hôm nay (phiên chỉ chốt một lần nhờ sessions.done).
  if (s.action === 'chamsoc' && got) await petFundAdd(env, PET_FUND.care, 'care', t);
  return { amount: got ? got.amount : 0, units, reason: got ? undefined : 'daily', ...(await wallet(env.DB, u.id)), ...(s.action === 'chamsoc' ? { fund: await petFund(env, t) } : {}) };
});

// ---- Vườn thú (PET_FUND, vật phẩm ô thu / thuphuc / thu_an trong catalog.js) -------------------------------------------
// Nhận nuôi và trang phục: shop/buy + equip như mọi vật phẩm. Ở đây: quỹ thức ăn chung theo ngày, cho bé ăn (dùng 1 phần thức ăn), đặt tên bé.
async function petFund(env, t) {
  const r = await env.DB.prepare('SELECT total, care, donated FROM pet_fund WHERE day=?').bind(dayKey(t)).first();
  return { day: dayKey(t), goal: PET_FUND.goal, total: Number(r?.total || 0), care: Number(r?.care || 0), donated: Number(r?.donated || 0) };
}
const petFundAdd = (env, amt, col, t) => env.DB.prepare(`INSERT INTO pet_fund(day,total,${col},updated_at) VALUES(?,?,?,?) ON CONFLICT(day) DO UPDATE SET total=total+excluded.total, ${col}=${col}+excluded.${col}, updated_at=excluded.updated_at`).bind(dayKey(t), amt, amt, t).run();
const foodLeft = async (env, uid) => Number((await env.DB.prepare("SELECT COALESCE(SUM(qty),0) AS q FROM ledger WHERE user_id=? AND item='thu_an'").bind(uid).first())?.q || 0);
route('GET', 'pets', true, async ({ env, u, t }) => ({ fund: await petFund(env, t), food: await foodLeft(env, u.id), ...(await wallet(env.DB, u.id)) }));
route('POST', 'pets/fund', true, async ({ env, u, body, t }) => {
  const want = Number(body.amount); if (!PET_FUND.presets.includes(want)) fail(400, 'amount', `Mỗi lần góp ${PET_FUND.presets.join(' / ')} búp sen`);
  if (!REF_RE.test(body.ref || '')) fail(400, 'ref', 'Thiếu mã yêu cầu');
  const dup = await env.DB.prepare('SELECT amount FROM ledger WHERE user_id=? AND ref=?').bind(u.id, body.ref).first();
  if (dup) return { ok: true, duplicate: true, amount: -Number(dup.amount), fund: await petFund(env, t), ...(await wallet(env.DB, u.id)) };
  const f = await petFund(env, t), amt = Math.min(want, f.goal - f.total);
  if (amt <= 0) fail(409, 'full', 'Hôm nay quỹ thức ăn đã đủ, các bé no rồi 🙏');
  // Như Hòm Công Đức: câu cộng quỹ chỉ chạy khi dòng ledger mang đúng mã của lần gọi này (vừa được ghi, đủ số dư).
  const nonce = 'n:' + randId(16), just = "EXISTS (SELECT 1 FROM ledger WHERE user_id=? AND ref=? AND kind='thucan' AND peer=?)";
  const res = await env.DB.batch([
    env.DB.prepare(`INSERT OR IGNORE INTO ledger(user_id,kind,amount,peer,ref,created_at) SELECT ?, 'thucan', ?, ?, ?, ? WHERE (SELECT COALESCE(SUM(amount),0) FROM ledger WHERE user_id=?) >= ?`)
      .bind(u.id, -amt, nonce, body.ref, t, u.id, amt),
    env.DB.prepare(`INSERT INTO pet_fund(day,total,donated,updated_at) SELECT ?, ?, ?, ? WHERE ${just} ON CONFLICT(day) DO UPDATE SET total=total+excluded.total, donated=donated+excluded.donated, updated_at=excluded.updated_at`)
      .bind(dayKey(t), amt, amt, t, u.id, body.ref, nonce)
  ]);
  if (!res[0].meta.changes) fail(402, 'balance', 'Chưa đủ búp sen để góp số này');
  return { ok: true, amount: amt, fund: await petFund(env, t), ...(await wallet(env.DB, u.id)) };
});
route('POST', 'pets/feed', true, async ({ env, u, body, t }) => {
  if (!REF_RE.test(body.ref || '')) fail(400, 'ref', 'Thiếu mã yêu cầu');
  const eq = parseEquip(u.equip); if (!eq.thu) fail(400, 'no_pet', 'Hãy chọn một bé theo chân trước');
  const r = await env.DB.prepare(`INSERT OR IGNORE INTO ledger(user_id,kind,amount,item,qty,ref,created_at) SELECT ?, 'feed', 0, 'thu_an', -1, ?, ?
     WHERE (SELECT COALESCE(SUM(qty),0) FROM ledger WHERE user_id=? AND item='thu_an') > 0`).bind(u.id, body.ref, t, u.id).run();
  if (!r.meta.changes && !(await env.DB.prepare('SELECT 1 AS x FROM ledger WHERE user_id=? AND ref=?').bind(u.id, body.ref).first())) fail(402, 'no_food', 'Hết thức ăn · đổi thêm 🥣 ở Vườn thú (10 búp sen/phần)');
  return { ok: true, pet: eq.thu, food: await foodLeft(env, u.id) };
});
route('POST', 'pets/name', true, async ({ env, u, body }) => {
  const id = String(body.item || ''); if (ITEMS[id]?.slot !== 'thu') fail(400, 'item', 'Bé không hợp lệ');
  const { level } = await wallet(env.DB, u.id); if (!(await inventory(env.DB, u.id, level))[id]) fail(403, 'not_owned', 'Bạn chưa nhận nuôi bé này');
  const equip = parseEquip(u.equip, level), names = { ...(equip.thuTen || {}) };
  if (String(body.name || '').trim()) { const c = checkText(body.name, { max: PET_NAME_MAX }); if (!c.ok) fail(400, 'name', c.message); names[id] = c.text; } else delete names[id];
  equip.thuTen = names; const out = normalizeEquip(equip, level);
  await env.DB.prepare('UPDATE users SET equip=? WHERE id=?').bind(JSON.stringify(out), u.id).run();
  return { equip: out };
});

// ---- Thư Hiên: thưởng đọc sách (ACTIONS.doc) ------------------------------------------------------------
// Đoạn đọc có mã cố định theo nội dung ("<chương>-<đoạn>", server/library-index.js do tools/build-library.mjs sinh ra).
// library/start: đoạn đang hiển thị trước mắt → ghi (ghi đè) reading_open, mỗi tài khoản chỉ một đoạn đang đo.
// library/claim: đủ ACTIONS.doc.min giây kể từ start cho ĐÚNG đoạn đó → ledger 'earn' ref 'doc:<sách>:<đoạn>' (UNIQUE → mỗi đoạn
// một lần / tài khoản), tối đa ACTIONS.doc.daily đoạn có thưởng / ngày. Sách chưa xác nhận quyền (published=false) chỉ đọc được
// trên máy chủ thử cục bộ có LIBRARY_PRIVATE.
const SEG_RE = /^(\d{1,4})-(\d{1,5})$/;
function libSeg(env, body) {
  const book = String(body.book || ''), seg = String(body.seg || ''), B = Object.hasOwn(LIBRARY, book) ? LIBRARY[book] : null;
  if (!B || (!B.published && !env.LIBRARY_PRIVATE)) fail(404, 'book', 'Sách này chưa mở đọc');
  const m = SEG_RE.exec(seg); if (!m || Number(m[1]) >= B.segs.length || Number(m[2]) >= B.segs[Number(m[1])]) fail(400, 'segment', 'Đoạn đọc không hợp lệ');
  return { book, seg, ref: `doc:${book}:${seg}` };
}
const docToday = async (env, uid, t) => Number((await env.DB.prepare("SELECT COUNT(*) AS c FROM ledger WHERE user_id=? AND action='doc' AND kind='earn' AND created_at>=?").bind(uid, dayStart(t)).first())?.c || 0);
route('GET', 'library/progress', true, async ({ env, u, url, t }) => {
  const { book } = libSeg(env, { book: url.searchParams.get('book'), seg: '0-0' });
  const lo = `doc:${book}:`, hi = `doc:${book};`; // ';' đứng ngay sau ':' → khoảng ref của riêng sách này (đi theo chỉ mục UNIQUE(user_id, ref))
  const { results } = await env.DB.prepare('SELECT ref FROM ledger WHERE user_id=? AND ref>=? AND ref<?').bind(u.id, lo, hi).all();
  const A = ACTIONS.doc;
  return { book, rewarded: results.map(r => r.ref.slice(lo.length)), today: await docToday(env, u.id, t), daily: A.daily, per: amountFor('doc', u.school), min: A.min };
});
route('POST', 'library/start', true, async ({ env, u, body, t }) => {
  const { book, seg, ref } = libSeg(env, body), A = ACTIONS.doc;
  if (await env.DB.prepare('SELECT 1 AS x FROM ledger WHERE user_id=? AND ref=?').bind(u.id, ref).first()) return { rewarded: true };
  if (await docToday(env, u.id, t) >= A.daily) return { capped: true };
  await env.DB.prepare(`INSERT INTO reading_open(user_id,book_id,seg_id,started_at) VALUES(?,?,?,?)
    ON CONFLICT(user_id) DO UPDATE SET book_id=excluded.book_id, seg_id=excluded.seg_id, started_at=excluded.started_at`).bind(u.id, book, seg, t).run();
  return { ok: true, min: A.min };
});
route('POST', 'library/claim', true, async ({ env, u, body, t }) => {
  const { book, seg, ref } = libSeg(env, body), A = ACTIONS.doc;
  const dup = await env.DB.prepare('SELECT amount FROM ledger WHERE user_id=? AND ref=?').bind(u.id, ref).first();
  if (dup) return { amount: 0, reason: 'already', ...(await wallet(env.DB, u.id)) };
  const o = await env.DB.prepare('SELECT * FROM reading_open WHERE user_id=?').bind(u.id).first();
  if (!o || o.book_id !== book || o.seg_id !== seg) fail(409, 'not_reading', 'Đoạn này chưa được mở đọc trên thiết bị này');
  if (t - o.started_at < A.min * 1000 - 1500) fail(400, 'too_fast', 'Chưa đọc đủ thời gian của đoạn');
  const amt = amountFor('doc', u.school);
  await env.DB.batch([
    env.DB.prepare(`INSERT OR IGNORE INTO ledger(user_id,kind,action,amount,ref,created_at) SELECT ?, 'earn', 'doc', ?, ?, ?
      WHERE (SELECT COUNT(*) FROM ledger WHERE user_id=? AND action='doc' AND kind='earn' AND created_at>=?) < ?`).bind(u.id, amt, ref, t, u.id, dayStart(t), A.daily),
    env.DB.prepare('DELETE FROM reading_open WHERE user_id=?').bind(u.id)
  ]);
  const got = await env.DB.prepare('SELECT amount FROM ledger WHERE user_id=? AND ref=?').bind(u.id, ref).first();
  return { amount: got ? got.amount : 0, reason: got ? undefined : 'daily', today: await docToday(env, u.id, t), daily: A.daily, ...(await wallet(env.DB, u.id)) };
});

// ---- Thuyền vòng quanh chùa (BOAT.modes: khách chọn chuyến 4 khách · 2–3 khách · một mình) -------------------------
// Đăng ký (boat/join {mode, ref}): giữ đúng giá loại chuyến (ledger 'boat', amount âm) + nhận ghế ở chuyến cùng loại đang chờ
// (hoặc mở chuyến mới). Chuyến nhóm "đang chờ" (waiting=1, depart_at = hạn chờ BOAT.groupWaitSeconds) tới khi đủ need khách thì có
// giờ chạy (waiting=0). Tới giờ chạy, lần đọc đầu tiên (boatSettle, chạy một lần) mở phiên 'thuyenvong' cho từng khách bắt đầu đúng giờ
// khởi hành → máy chủ kiểm tra đủ thời gian như mọi phiên khác. Quá hạn chờ (boatExpire) hoặc rời chuyến trước giờ chạy (boat/leave):
// hoàn đủ ('boat_refund'). Về bến sớm: không hoàn, không thưởng. Chuyến cũ (mode NULL): giữ BOAT.hold, giá theo số khách, hoàn chênh.
// Kêu gọi (boat/call): khách trên chuyến đang chờ ≥ callAfterSeconds đăng 1 lời mời lên kênh Cộng đồng (mỗi chuyến 1 lần / callEverySeconds).
const boatSid = async (tripId, uid) => (await sha(tripId + '|' + uid)).slice(0, 16).toUpperCase();
const boatPaid = r => r.paid ?? BOAT.hold;
const boatPrice = (tr, n) => tr.mode ? BOAT.modes[tr.mode].fare : BOAT.fare[Math.max(1, Math.min(BOAT.seats, n))];
const boatRefund = (env, uid, amount, ref, t) => env.DB.prepare("INSERT OR IGNORE INTO ledger(user_id,kind,action,amount,ref,created_at) VALUES(?,'boat_refund','thuyenvong',?,?,?)").bind(uid, amount, ref, t);
async function boatExpire(env, t) {
  const { results: trips } = await env.DB.prepare('SELECT id FROM boat_trips WHERE settled=0 AND waiting=1 AND depart_at<=? LIMIT 20').bind(t).all();
  for (const tr of trips) {
    const { results: rs } = await env.DB.prepare('SELECT user_id, ref, paid FROM boat_riders WHERE trip_id=?').bind(tr.id).all();
    await env.DB.batch([...rs.map(r => boatRefund(env, r.user_id, boatPaid(r), 'boatrf:' + r.ref, t)),
      env.DB.prepare('DELETE FROM boat_riders WHERE trip_id=?').bind(tr.id), env.DB.prepare('DELETE FROM boat_trips WHERE id=? AND waiting=1 AND settled=0').bind(tr.id)]);
  }
}
async function boatSettle(env, trip, t) {
  if (!trip || trip.settled || trip.waiting || trip.depart_at > t) return trip;
  const { results: rs } = await env.DB.prepare('SELECT user_id, paid FROM boat_riders WHERE trip_id=?').bind(trip.id).all();
  if (!rs.length) { await env.DB.prepare('DELETE FROM boat_trips WHERE id=?').bind(trip.id).run(); return null; }
  const price = boatPrice(trip, rs.length), st = [];
  for (const r of rs) {
    const refund = boatPaid(r) - price;
    if (refund > 0) st.push(boatRefund(env, r.user_id, refund, 'boatrf:' + trip.id, trip.depart_at));
    st.push(env.DB.prepare('INSERT OR IGNORE INTO sessions(id,user_id,action,started_at) VALUES(?,?,?,?)').bind(await boatSid(trip.id, r.user_id), r.user_id, 'thuyenvong', trip.depart_at));
  }
  st.push(env.DB.prepare('UPDATE boat_trips SET settled=1, riders=?, price=? WHERE id=? AND settled=0').bind(rs.length, price, trip.id));
  await env.DB.batch(st);
  return { ...trip, settled: 1, riders: rs.length, price };
}
// Chuyến cùng loại còn nhận khách (chưa chạy, còn ghế, còn > 3 giây).
const boatOpenTrip = (env, mode, t) => env.DB.prepare(`SELECT t.*, (SELECT COUNT(*) FROM boat_riders r WHERE r.trip_id=t.id) AS n FROM boat_trips t
  WHERE t.mode=? AND t.settled=0 AND t.depart_at>? AND (SELECT COUNT(*) FROM boat_riders r WHERE r.trip_id=t.id) < ? ORDER BY t.created_at LIMIT 1`).bind(mode, t + 3000, BOAT.modes[mode].max).first();
async function boatView(env, u, t) {
  await boatExpire(env, t);
  // Chuyến của tôi: đang chờ hoặc đang chạy (tới hết thời lượng + 60 giây); tới giờ chạy thì chốt ngay lần đọc này.
  let mine = await env.DB.prepare('SELECT t.* FROM boat_trips t JOIN boat_riders r ON r.trip_id=t.id WHERE r.user_id=? AND t.depart_at>? ORDER BY t.depart_at DESC LIMIT 1').bind(u.id, t - (BOAT.loopSeconds + 60) * 1000).first();
  if (mine) mine = await boatSettle(env, mine, t);
  const pack = async tr => { if (!tr) return null; const { results } = await env.DB.prepare('SELECT user_id, seat, name FROM boat_riders WHERE trip_id=? ORDER BY seat').bind(tr.id).all();
    const n = results.length, M = tr.mode ? BOAT.modes[tr.mode] : null;
    return { id: tr.id, mode: tr.mode || null, need: M ? M.need : 1, max: M ? M.max : BOAT.seats, waiting: !!tr.waiting, createdAt: tr.created_at,
      departAt: tr.waiting ? null : tr.depart_at, waitUntil: tr.waiting ? tr.depart_at : null, calledAt: tr.called_at || null,
      departed: !tr.waiting && tr.depart_at <= t, count: n, price: tr.settled ? tr.price : boatPrice(tr, n),
      riders: results.map(r => ({ id: r.user_id, seat: r.seat, name: r.name, me: r.user_id === u.id })) }; };
  const opens = {}; for (const m of Object.keys(BOAT.modes)) if (BOAT.modes[m].max > 1) opens[m] = await pack(await boatOpenTrip(env, m, t));
  const out = { now: t, opens, mine: null };
  if (mine) { out.mine = await pack(mine); out.mine.seat = out.mine.riders.find(r => r.me)?.seat ?? 0; if (mine.settled) out.mine.sid = await boatSid(mine.id, u.id); }
  const cnt = await env.DB.prepare("SELECT COUNT(*) AS c FROM ledger WHERE user_id=? AND action='thuyenvong' AND kind='earn' AND created_at>=?").bind(u.id, dayStart(t)).first();
  return { ...out, rewardedToday: Number(cnt?.c || 0), dailyMax: ACTIONS.thuyenvong.daily, ...(await wallet(env.DB, u.id)) };
}
route('GET', 'boat/trip', true, async ({ env, u, t }) => boatView(env, u, t));
route('POST', 'boat/join', true, async ({ env, u, body, t }) => {
  if (!REF_RE.test(body.ref || '')) fail(400, 'ref', 'Thiếu mã yêu cầu');
  const M = Object.hasOwn(BOAT.modes, body.mode) ? BOAT.modes[body.mode] : null; if (!M) fail(400, 'mode', 'Hãy chọn loại chuyến: 4 khách, 2–3 khách hoặc đi một mình');
  await boatExpire(env, t);
  if (await env.DB.prepare('SELECT 1 AS x FROM boat_trips t JOIN boat_riders r ON r.trip_id=t.id WHERE r.user_id=? AND t.depart_at>?').bind(u.id, t).first()) return boatView(env, u, t); // đã có chỗ (gửi lặp)
  let trip = M.max > 1 ? await boatOpenTrip(env, body.mode, t) : null;
  if (!trip) { const waiting = M.need > 1 ? 1 : 0; trip = { id: randId(12), depart_at: t + (waiting ? BOAT.groupWaitSeconds : BOAT.fullDepartSeconds) * 1000 };
    await env.DB.prepare('INSERT INTO boat_trips(id,created_at,depart_at,mode,waiting) VALUES(?,?,?,?,?)').bind(trip.id, t, trip.depart_at, body.mode, waiting).run(); }
  const ref = 'boat:' + body.ref;
  const r = await env.DB.prepare(`INSERT OR IGNORE INTO ledger(user_id,kind,action,amount,ref,created_at) SELECT ?, 'boat', 'thuyenvong', ?, ?, ?
    WHERE (SELECT COALESCE(SUM(amount),0) FROM ledger WHERE user_id=?) >= ?`).bind(u.id, -M.fare, ref, t, u.id, M.fare).run();
  if (!r.meta.changes) { await env.DB.prepare('DELETE FROM boat_trips WHERE id=? AND NOT EXISTS (SELECT 1 FROM boat_riders WHERE trip_id=?)').bind(trip.id, trip.id).run();
    fail(402, 'balance', `Cần ${M.fare} búp sen để đăng ký chuyến ${M.label}`); }
  let seated = false; for (let s = 0; s < M.max && !seated; s++) seated = !!(await env.DB.prepare('INSERT OR IGNORE INTO boat_riders(trip_id,user_id,seat,name,ref,joined_at,paid) VALUES(?,?,?,?,?,?,?)').bind(trip.id, u.id, s, u.name, ref, t, M.fare).run()).meta.changes;
  if (!seated) { await boatRefund(env, u.id, M.fare, 'boatrf:' + ref, t).run(); fail(409, 'full', 'Chuyến vừa đủ khách, mời đăng ký lại'); }
  const n = Number((await env.DB.prepare('SELECT COUNT(*) AS c FROM boat_riders WHERE trip_id=?').bind(trip.id).first()).c);
  if (n >= M.need) { const at = t + (n >= M.max ? BOAT.fullDepartSeconds : (M.fillSeconds ?? BOAT.fullDepartSeconds)) * 1000; // đủ khách: có giờ chạy
    await env.DB.prepare('UPDATE boat_trips SET waiting=0, depart_at=CASE WHEN waiting=1 THEN ? ELSE MIN(depart_at,?) END WHERE id=? AND settled=0').bind(at, at, trip.id).run(); }
  return boatView(env, u, t);
});
route('POST', 'boat/leave', true, async ({ env, u, t }) => {
  const row = await env.DB.prepare('SELECT r.trip_id, r.ref, r.paid, t.mode, t.created_at FROM boat_riders r JOIN boat_trips t ON t.id=r.trip_id WHERE r.user_id=? AND t.settled=0 AND t.depart_at>?').bind(u.id, t + 1000).first();
  if (!row) fail(409, 'departed', 'Thuyền đã khởi hành, không thể rời chuyến');
  const M = row.mode ? BOAT.modes[row.mode] : null;
  await env.DB.batch([
    env.DB.prepare('DELETE FROM boat_riders WHERE trip_id=? AND user_id=?').bind(row.trip_id, u.id),
    boatRefund(env, u.id, boatPaid(row), 'boatrf:' + row.ref, t),
    env.DB.prepare('DELETE FROM boat_trips WHERE id=? AND NOT EXISTS (SELECT 1 FROM boat_riders WHERE trip_id=?)').bind(row.trip_id, row.trip_id),
    // Chuyến nhóm đang đếm ngược mà còn dưới số khách tối thiểu: trở lại chờ (hạn chờ tính từ lúc mở chuyến, tối thiểu thêm 60 giây).
    ...(M && M.need > 1 ? [env.DB.prepare(`UPDATE boat_trips SET waiting=1, depart_at=MAX(?, ?) WHERE id=? AND settled=0 AND waiting=0
      AND (SELECT COUNT(*) FROM boat_riders WHERE trip_id=?) < ?`).bind(row.created_at + BOAT.groupWaitSeconds * 1000, t + 60000, row.trip_id, row.trip_id, M.need)] : [])
  ]);
  return { ...(await boatView(env, u, t)), refunded: boatPaid(row) };
});
route('POST', 'boat/call', true, async ({ env, u, t }) => {
  await boatExpire(env, t);
  const tr = await env.DB.prepare('SELECT t.* FROM boat_riders r JOIN boat_trips t ON t.id=r.trip_id WHERE r.user_id=? AND t.settled=0 AND t.waiting=1 AND t.depart_at>?').bind(u.id, t).first();
  if (!tr || !tr.mode) fail(409, 'notwaiting', 'Chỉ kêu gọi được khi chuyến của bạn đang chờ thêm khách');
  const left = Math.ceil((tr.created_at + BOAT.callAfterSeconds * 1000 - t) / 1000);
  if (left > 0) fail(429, 'early', `Chờ thêm ${left} giây rồi hãy kêu gọi`);
  if (tr.called_at && t - tr.called_at < BOAT.callEverySeconds * 1000) fail(429, 'called', `Chuyến vừa được kêu gọi, ${Math.ceil((tr.called_at + BOAT.callEverySeconds * 1000 - t) / 60000)} phút nữa hãy kêu gọi lại`);
  await chatGuard(env.DB, u.id, t);
  const M = BOAT.modes[tr.mode], n = Number((await env.DB.prepare('SELECT COUNT(*) AS c FROM boat_riders WHERE trip_id=?').bind(tr.id).first()).c);
  const mark = await env.DB.prepare('UPDATE boat_trips SET called_at=? WHERE id=? AND (called_at IS NULL OR called_at<=?)').bind(t, tr.id, t - BOAT.callEverySeconds * 1000).run();
  if (!mark.meta.changes) fail(429, 'called', 'Chuyến vừa được kêu gọi');
  const text = `🚣 Mời cùng đi Thuyền vòng quanh Tự! Chuyến ${M.label} đang có ${n}/${M.need} khách, ${M.fare} búp sen/người. Ghé Bến thuyền thiền, chọn "${M.label}" để đi cùng 🙏`;
  const r = await env.DB.prepare('INSERT INTO messages(channel,sender,text,created_at) VALUES(?,?,?,?)').bind('community', u.id, text, t).run();
  return { ...(await boatView(env, u, t)), messageId: r.meta.last_row_id };
});

// ---- Vé tham quan xe điện (TICKETS): giá và loại vé do máy chủ tính theo giờ máy chủ (không tin trình duyệt) -------------
// Trước mốc mở bán của điểm đến (ticketOpen: TICKETS.dest[d].openAt hoặc TICKETS.openAt): vé đặt trước giá pre; từ mốc đó: vé chính thức giá price. Quầy chỉ bán trong giờ làm việc TICKETS.hours = [07:45, 16:30) giờ VN.
// Trừ búp sen + tạo vé trong cùng giao dịch; gửi lặp cùng ref trả lại đúng vé cũ. Chưa có hủy/hoàn (chưa chốt chính sách).
async function ticketView(env, u, t) {
  const { results } = await env.DB.prepare('SELECT id, dest, kind, price, status, created_at, used_at FROM tickets WHERE user_id=? ORDER BY created_at DESC LIMIT 50').bind(u.id).all();
  const ph = ticketPhase(t);
  // phases: giá / loại vé đang áp dụng theo từng điểm đến (mỗi nơi có thể có mốc mở bán riêng). phase/price/openAt: mốc chung (bản cũ).
  const phases = Object.fromEntries(Object.keys(TICKETS.dest).map(d => { const p = ticketPhase(t, d); return [d, { phase: p.kind, price: p.price, openAt: ticketOpen(d).at }]; }));
  return { now: t, open: counterOpen(t), phase: ph.kind, price: ph.price, openAt: TICKETS.openAt, phases, tickets: results.map(r => ({ id: r.id, dest: r.dest, kind: r.kind, price: r.price, status: r.status, at: r.created_at, usedAt: r.used_at })), ...(await wallet(env.DB, u.id)) };
}
route('GET', 'tickets', true, async ({ env, u, t }) => ticketView(env, u, t));
route('POST', 'tickets/buy', true, async ({ env, u, body, t }) => {
  if (!TICKETS.dest[body.dest]) fail(400, 'dest', 'Điểm đến không hợp lệ');
  if (!REF_RE.test(body.ref || '')) fail(400, 'ref', 'Thiếu mã yêu cầu');
  const ref = 'ticket:' + body.ref;
  const prev = await env.DB.prepare('SELECT id FROM tickets WHERE user_id=? AND ref=?').bind(u.id, ref).first();
  if (prev) return { ok: true, ticketId: prev.id, duplicate: true, ...(await ticketView(env, u, t)) };
  if (!counterOpen(t)) fail(409, 'closed', `Quầy mở cửa từ ${TICKETS.hoursText}`);
  const ph = ticketPhase(t, body.dest), id = 'VE-' + randId(8);
  await env.DB.batch([
    env.DB.prepare(`INSERT OR IGNORE INTO ledger(user_id,kind,action,amount,ref,created_at) SELECT ?, 'ticket', ?, ?, ?, ? WHERE (SELECT COALESCE(SUM(amount),0) FROM ledger WHERE user_id=?) >= ?`)
      .bind(u.id, body.dest, -ph.price, ref, t, u.id, ph.price),
    env.DB.prepare('INSERT INTO tickets(id,user_id,dest,kind,price,ref,created_at) SELECT ?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM ledger WHERE user_id=? AND ref=? AND created_at=?)')
      .bind(id, u.id, body.dest, ph.kind, ph.price, ref, t, u.id, ref, t)
  ]);
  const got = await env.DB.prepare('SELECT id FROM tickets WHERE user_id=? AND ref=?').bind(u.id, ref).first();
  if (!got) fail(402, 'balance', `Cần ${ph.price} búp sen cho một vé ${TICKETS.dest[body.dest].name}`);
  return { ok: true, ticketId: got.id, ...(await ticketView(env, u, t)) };
});

// ---- Điểm danh hằng ngày (CHECKIN) ---------------------------------------------------------------------------------
// Một dòng ledger/ngày: kind 'quest' (tính XP như thưởng nhiệm vụ), action 'checkin', ref 'checkin:<ngày VN>', peer 'streak:<N>'.
// N = chuỗi ngày liên tiếp (hôm qua có điểm danh → N+1, không → 1); thưởng = CHECKIN[(N−1) mod 7] → ngày 7 nhận 120, ngày 8 lại 10.
async function checkinInfo(env, uid, t) {
  const [today, prev] = await Promise.all([dayKey(t), dayKey(t - DAY)].map(d => env.DB.prepare('SELECT peer, amount FROM ledger WHERE user_id=? AND ref=?').bind(uid, 'checkin:' + d).first()));
  const n = r => Number(String(r?.peer || '').split(':')[1]) || 0;
  const streak = today ? n(today) : n(prev) + 1, day = ((streak - 1) % 7) + 1;
  return { claimed: !!today, streak, day, reward: CHECKIN[day - 1], rewards: CHECKIN, amount: today ? Number(today.amount) : 0 };
}
route('POST', 'checkin', true, async ({ env, u, t }) => {
  const c = await checkinInfo(env, u.id, t);
  if (!c.claimed) await env.DB.prepare("INSERT OR IGNORE INTO ledger(user_id,kind,action,amount,peer,ref,created_at) VALUES(?,'quest','checkin',?,?,?,?)").bind(u.id, c.reward, 'streak:' + c.streak, 'checkin:' + dayKey(t), t).run();
  const after = await checkinInfo(env, u.id, t);
  return { ...after, justClaimed: !c.claimed, ...(await wallet(env.DB, u.id)) };
});
route('GET', 'quests', true, async ({ env, u, t }) => ({ day: dayKey(t), quests: await questProgress(env.DB, u.id, t), checkin: await checkinInfo(env, u.id, t), ...(await wallet(env.DB, u.id)) }));
route('POST', 'quests/claim', true, async ({ env, u, body, t }) => {
  const q = (await questProgress(env.DB, u.id, t)).find(x => x.id === body.id); if (!q) fail(400, 'quest', 'Nhiệm vụ không hợp lệ');
  if (q.claimed) fail(409, 'claimed', 'Đã nhận phần thưởng nhiệm vụ này hôm nay');
  if (q.progress < q.target) fail(400, 'progress', 'Nhiệm vụ chưa hoàn thành');
  await env.DB.prepare("INSERT OR IGNORE INTO ledger(user_id,kind,action,amount,ref,created_at) VALUES(?,'quest',?,?,?,?)").bind(u.id, q.id, q.reward, `quest:${q.id}:${dayKey(t)}`, t).run();
  return { amount: q.reward, ...(await wallet(env.DB, u.id)) };
});

// ---- Túi đồ & đổi vật phẩm ---------------------------------------------
route('GET', 'shop', true, async ({ env, u }) => { const w = await wallet(env.DB, u.id); return { items: ITEMS, slots: SLOTS, inventory: await inventory(env.DB, u.id, w.level), ...w, equip: publicUser(u, w.level).equip }; });
route('POST', 'shop/buy', true, async ({ env, u, body, t }) => {
  const it = ITEMS[body.item]; if (!it || it.free) fail(400, 'item', 'Vật phẩm không hợp lệ');
  if (it.unlock) fail(400, 'unlock_only', `Vật phẩm này tự mở khóa khi đạt cấp ${it.unlock}, không đổi bằng búp sen`);
  if (!REF_RE.test(body.ref || '')) fail(400, 'ref', 'Thiếu mã yêu cầu');
  const w = await wallet(env.DB, u.id); if (w.level < it.level) fail(403, 'level', `Cần đạt cấp ${it.level} để đổi vật phẩm này`);
  const once = it.gift || it.offer || it.food ? 0 : 1; // quà tặng, lễ phẩm, thức ăn thú: cộng dồn được
  const r = await env.DB.prepare(`INSERT OR IGNORE INTO ledger(user_id,kind,amount,item,qty,ref,created_at)
     SELECT ?, 'buy', ?, ?, 1, ?, ? WHERE (SELECT COALESCE(SUM(amount),0) FROM ledger WHERE user_id=?) >= ?
     AND (? = 0 OR (SELECT COALESCE(SUM(qty),0) FROM ledger WHERE user_id=? AND item=?) = 0)`)
    .bind(u.id, -it.price, body.item, body.ref, t, u.id, it.price, once, u.id, body.item).run();
  if (!r.meta.changes) {
    const dup = await env.DB.prepare('SELECT 1 AS x FROM ledger WHERE user_id=? AND ref=?').bind(u.id, body.ref).first();
    if (!dup) { const inv = await inventory(env.DB, u.id); if (once && inv[body.item]) fail(409, 'owned', 'Bạn đã có vật phẩm này'); fail(402, 'balance', 'Chưa đủ búp sen để đổi'); }
  }
  return { ok: true, inventory: await inventory(env.DB, u.id), ...(await wallet(env.DB, u.id)) };
});
// ---- Hòm Công Đức & Hòm Từ Thiện / Góp Sức Xây Dựng (hai quỹ riêng) ----------------------------------
// Góp = 1 dòng ledger (kind = mã quỹ, amount âm) chỉ được ghi khi số dư đủ; cùng giao dịch cộng tổng quỹ (funds) và
// tổng của người góp (fund_donors, Bảng Vàng). Hai câu cộng dồn chỉ chạy nếu dòng ledger VỪA được ghi (khớp ref + thời điểm),
// nên gửi lại cùng mã yêu cầu không cộng hai lần. XP / cấp không đổi (XP chỉ tính kind earn / quest).
async function fundInfo(env, uid) {
  const { results: f } = await env.DB.prepare("SELECT id, total, donations FROM funds WHERE id IN ('congduc','xaydung')").all();
  const by = Object.fromEntries(f.map(r => [r.id, { total: Number(r.total), donations: Number(r.donations) }]));
  const out = {};
  for (const id of Object.keys(FUNDS)) {
    const { results: top } = await env.DB.prepare('SELECT d.user_id AS id, u.name, u.unit, d.total FROM fund_donors d JOIN users u ON u.id=d.user_id WHERE d.fund=? AND u.banned=0 ORDER BY d.total DESC, d.last_at ASC LIMIT 30').bind(id).all();
    const mine = uid ? await env.DB.prepare('SELECT total FROM fund_donors WHERE fund=? AND user_id=?').bind(id, uid).first() : null;
    out[id] = { ...(by[id] || { total: 0, donations: 0 }), top: top.map((r, i) => ({ rank: i + 1, id: r.id, name: r.name, unit: r.unit, total: Number(r.total), me: r.id === uid })), mine: Number(mine?.total || 0) };
  }
  const b = buildStage(out.xaydung.total);
  out.xaydung.project = { id: BUILD_PROJECT.id, name: BUILD_PROJECT.name, next: BUILD_PROJECT.next, stages: BUILD_PROJECT.stages, stage: b.index, done: b.done, progress: b.progress };
  return out;
}
// Công khai (không cần đăng nhập): chỉ chặng công trình để dựng mô hình Võ Đường trong cảnh.
route('GET', 'funds/stage', false, async ({ env }) => { const r = await env.DB.prepare("SELECT total FROM funds WHERE id='xaydung'").first(); const b = buildStage(Number(r?.total || 0)); return { stage: b.index, done: b.done, total: Number(r?.total || 0) }; });
route('GET', 'funds', true, async ({ env, u }) => ({ funds: await fundInfo(env, u.id), ...(await wallet(env.DB, u.id)) }));
route('POST', 'funds/donate', true, async ({ env, u, body, t }) => {
  const F = FUNDS[body.fund]; if (!F) fail(400, 'fund', 'Hòm không hợp lệ');
  const amt = Number(body.amount); if (!Number.isInteger(amt) || amt < F.min || amt > F.max) fail(400, 'amount', `Mỗi lần góp từ ${F.min} đến ${F.max} búp sen`);
  if (!REF_RE.test(body.ref || '')) fail(400, 'ref', 'Thiếu mã yêu cầu');
  // Mã riêng của LẦN gọi này (lưu ở cột peer của dòng ledger): hai câu cộng dồn chỉ chạy khi dòng ledger mang đúng mã này,
  // tức là vừa được ghi bởi chính yêu cầu này. Gửi lại cùng ref (kể cả trong cùng một mili giây) → dòng cũ mang mã khác → không cộng.
  const nonce = 'n:' + randId(16), just = 'EXISTS (SELECT 1 FROM ledger WHERE user_id=? AND ref=? AND kind=? AND peer=?)';
  const res = await env.DB.batch([
    env.DB.prepare(`INSERT OR IGNORE INTO ledger(user_id,kind,amount,peer,ref,created_at) SELECT ?, ?, ?, ?, ?, ? WHERE (SELECT COALESCE(SUM(amount),0) FROM ledger WHERE user_id=?) >= ?`)
      .bind(u.id, F.id, -amt, nonce, body.ref, t, u.id, amt),
    env.DB.prepare(`UPDATE funds SET total=total+?, donations=donations+1, updated_at=? WHERE id=? AND ${just}`).bind(amt, t, F.id, u.id, body.ref, F.id, nonce),
    env.DB.prepare(`INSERT INTO fund_donors(fund,user_id,total,last_at) SELECT ?, ?, ?, ? WHERE ${just} ON CONFLICT(fund,user_id) DO UPDATE SET total=fund_donors.total+excluded.total, last_at=excluded.last_at`)
      .bind(F.id, u.id, amt, t, u.id, body.ref, F.id, nonce)
  ]);
  if (!res[0].meta.changes) {
    const dup = await env.DB.prepare('SELECT amount FROM ledger WHERE user_id=? AND ref=?').bind(u.id, body.ref).first();
    if (!dup) fail(402, 'balance', 'Chưa đủ búp sen để góp số này');
    return { ok: true, duplicate: true, amount: -Number(dup.amount), ...(await wallet(env.DB, u.id)), funds: await fundInfo(env, u.id) };
  }
  return { ok: true, amount: amt, ...(await wallet(env.DB, u.id)), funds: await fundInfo(env, u.id) };
});

// Trang bị: máy chủ kiểm tra ô, giới tính nhân vật, cấp mở khóa và quyền sở hữu; trình duyệt chỉ gửi lựa chọn.
route('POST', 'equip', true, async ({ env, u, body }) => {
  const slot = body.slot; if (slot !== 'gt' && !EQUIP_SLOTS.includes(slot)) fail(400, 'slot', 'Ô trang bị không hợp lệ');
  const { level } = await wallet(env.DB, u.id);
  let equip = parseEquip(u.equip, level);
  if (slot === 'gt') {
    if (body.item !== 'nam' && body.item !== 'nu') fail(400, 'gt', 'Nhân vật không hợp lệ');
    if (equip.gt !== body.item) { equip.gt = body.item; equip.phuc = body.item + '_coban'; }
  } else if (body.item === null && OPTIONAL_SLOTS.includes(slot)) equip[slot] = null;
  else {
    const it = ITEMS[body.item]; if (!it || it.slot !== slot) fail(400, 'item', 'Vật phẩm không hợp với ô này');
    if (slot === 'thuphuc' && !petWearFits(body.item, equip.thu)) fail(400, 'pet_wear', equip.thu ? 'Trang phục này không hợp với bé đang theo chân' : 'Hãy chọn một bé theo chân trước');
    if (it.gender && it.gender !== equip.gt) fail(400, 'gender', 'Vật phẩm này dành cho nhân vật ' + (it.gender === 'nu' ? 'nữ' : 'nam'));
    if (it.unlock && level < it.unlock) fail(403, 'level', `Cần đạt cấp ${it.unlock} để dùng ${it.name.toLowerCase()}`);
    const inv = await inventory(env.DB, u.id, level); if (!inv[body.item]) fail(403, 'not_owned', 'Bạn chưa có vật phẩm này');
    equip[slot] = body.item;
  }
  equip = normalizeEquip(equip, level);
  await env.DB.prepare('UPDATE users SET equip=? WHERE id=?').bind(JSON.stringify(equip), u.id).run();
  return { equip };
});

// ---- Bảng xếp hạng ------------------------------------------------------
// Bảng tổng hợp toàn bộ sổ ghi rất tốn (mỗi lần ~5.000–7.000 dòng đọc), nên chỉ tính lại tối đa
// 2 phút (bảng 7 ngày) / 15 phút (bảng toàn thời gian, quét cả sổ ghi) một lần cho cả cộng đồng;
// kết quả lưu ở settings (1 dòng) + bộ nhớ của isolate.
// Hiện 50 người, chia bậc Top 10 / Top 20 / 21–50 (giao diện tô màu), kèm điểm mốc để người chơi biết còn cách bao xa.
const LB_TTL = { '7d': 120000, balance: 120000, all: 900000 }, LB_MAX = 5000, LB_TOP = 50, LB_TIERS = [10, 20, 50], lbMem = new Map();
// Bảng "Búp sen" có 2 tab (từ 16/11 tab "Số dư" thay "7 ngày qua"):
//  · balance ("Số dư"): búp sen đang có = số dư ví, gồm cả búp sen quản trị cộng / trừ.
//  · all ("Tất cả"): búp sen đã kiếm = XP (đồng bộ với cấp), gồm cả XP quản trị (kind 'adminxp', số XP ở qty, amount = 0).
// Bảng "Công quả" giữ 7 ngày / Tất cả, chỉ đếm lượt hoạt động thật.
const lbPeriod = (board, p) => p === 'all' ? 'all' : board === 'sen' ? 'balance' : '7d';
// Bảng Số dư đọc ảnh chụp ví (wallet_cache) + các dòng sổ ghi mới hơn ảnh chụp của từng người (index ledger_user_id),
// nên rẻ hơn nhiều so với quét cả sổ ghi — tính lại 2 phút / lần như bảng 7 ngày cũ.
const BALANCE_SQL = `SELECT * FROM (SELECT u.id, u.name, u.unit, u.created_at,
    COALESCE(c.balance,0) + COALESCE((SELECT SUM(l.amount) FROM ledger l WHERE l.user_id=u.id AND l.id>COALESCE(c.upto,0)),0) AS score
  FROM users u LEFT JOIN wallet_cache c ON c.user_id=u.id WHERE u.banned=0) WHERE score>0 ORDER BY score DESC, created_at ASC LIMIT ${LB_MAX}`;
// Bỏ bảng đã lưu (sau khi quản trị sửa điểm) để lần xem kế tiếp tính lại ngay. Isolate khác có thể còn bản trong bộ nhớ tới hết hạn.
async function lbInvalidate(env) { lbMem.clear(); await env.DB.prepare("DELETE FROM settings WHERE k LIKE 'lb:%'").run(); }
const boardSql = board => board === 'congqua'
  ? { filter: `AND l.amount>0 AND l.kind='earn' AND l.action IN (${CONG_QUA.map(() => '?').join(',')})`, args: CONG_QUA, scoreExpr: 'COUNT(*)' }
  : { filter: `AND l.kind IN ${XP_KINDS} AND (l.amount>0 OR l.kind='adminxp')`, args: [], scoreExpr: "SUM(CASE WHEN l.kind='adminxp' THEN l.qty ELSE l.amount END)" };
async function boardCache(env, board, period, t) {
  // "v3": từ 16/11 bảng Búp sen tính cả XP quản trị — không dùng lại bảng v2 đang lưu (tính lại ngay sau khi deploy).
  const key = `lb:v3:${board}:${period}`, fresh = c => c && t >= c.at && t - c.at < LB_TTL[period];
  const hit = lbMem.get(key); if (fresh(hit)) return hit;
  const row = await env.DB.prepare('SELECT v FROM settings WHERE k=?').bind(key).first();
  if (row) { try { const c = JSON.parse(row.v); if (fresh(c)) { lbMem.set(key, c); return c; } } catch {} }
  const { filter, args, scoreExpr } = boardSql(board);
  const { results } = period === 'balance' ? await env.DB.prepare(BALANCE_SQL).all()
    : await env.DB.prepare(`SELECT l.user_id AS id, u.name, u.unit, ${scoreExpr} AS score FROM ledger l JOIN users u ON u.id=l.user_id
    WHERE l.created_at>=? AND u.banned=0 ${filter} GROUP BY l.user_id HAVING score>0 ORDER BY score DESC, MIN(l.created_at) ASC LIMIT ${LB_MAX}`).bind(period === 'all' ? 0 : t - 7 * DAY, ...args).all();
  const top = results.slice(0, LB_TOP), lv = await levelsOf(env.DB, top.map(r => r.id));
  const c = { at: t, top: top.map(r => ({ id: r.id, name: r.name, unit: r.unit, score: Number(r.score), level: lv[r.id] })), scores: results.map(r => Number(r.score)) };
  lbMem.set(key, c);
  try { await env.DB.prepare('INSERT OR REPLACE INTO settings(k,v,updated_at) VALUES(?,?,?)').bind(key, JSON.stringify(c), t).run(); } catch (e) { console.warn('lb cache', e?.message); }
  return c;
}
// Điểm của một người trên một bảng, tính tươi (chỉ đọc sổ ghi / ví của người đó).
async function boardScore(env, uid, board, period, t) {
  if (period === 'balance') return Math.max(0, (await wallet(env.DB, uid)).balance);
  const { filter, args, scoreExpr } = boardSql(board);
  const r = await env.DB.prepare(`SELECT ${scoreExpr} AS score FROM ledger l WHERE l.user_id=? AND l.created_at>=? ${filter}`).bind(uid, period === 'all' ? 0 : t - 7 * DAY, ...args).first();
  return Math.max(0, Number(r?.score || 0));
}
const rankIn = (c, score) => score > 0 ? c.scores.filter(s => s > score).length + 1 : null;
route('GET', 'leaderboard', true, async ({ env, u, url, t }) => {
  const board = url.searchParams.get('board') === 'congqua' ? 'congqua' : 'sen';
  const period = lbPeriod(board, url.searchParams.get('period'));
  const c = await boardCache(env, board, period, t);
  // Điểm của chính mình luôn tính tươi, hạng so với bảng đã lưu.
  const myScore = await boardScore(env, u.id, board, period, t);
  // cut[N] = điểm của người đang đứng hạng N (null nếu chưa đủ N người) → "còn X điểm nữa để vào Top N".
  const cut = Object.fromEntries(LB_TIERS.map(n => [n, c.scores.length >= n ? c.scores[n - 1] : null]));
  // Thú cưng tính tươi (không lưu cùng bảng) để vừa nhận nuôi / đặt tên là hiện ngay.
  const pets = await petsOf(env.DB, c.top.map(r => r.id));
  return { board, period, tiers: LB_TIERS, cut, rows: c.top.map((r, i) => ({ rank: i + 1, ...r, pets: pets[r.id] || [], me: r.id === u.id })), me: { score: myScore, rank: myScore ? c.scores.filter(s => s > myScore).length + 1 : null } };
});

// ---- Hồ sơ đồng tu ------------------------------------------------------
route('GET', 'users/:id', true, async ({ env, u, params, t }) => {
  const id = normId(params.id); const o = UID_RE.test(id) && await env.DB.prepare('SELECT * FROM users WHERE id=? AND banned=0').bind(id).first();
  if (!o) fail(404, 'user', 'Không tìm thấy đồng tu này');
  const w = await wallet(env.DB, o.id);
  const st = await env.DB.prepare("SELECT SUM(CASE action WHEN 'lay' THEN 1 WHEN 'lay3' THEN 3 ELSE 0 END) AS lay, SUM(CASE WHEN action='niem' THEN 1 ELSE 0 END) AS niem, SUM(CASE WHEN action IN ('sweep','water','garden') THEN 1 ELSE 0 END) AS cq FROM ledger WHERE user_id=? AND kind='earn'").bind(o.id).first();
  const { results: days } = await env.DB.prepare("SELECT DISTINCT (created_at+?)/? AS d FROM ledger WHERE user_id=? AND kind='earn' AND created_at>? ORDER BY d DESC").bind(TZ, DAY, o.id, t - 90 * DAY).all();
  const today = Math.floor((t + TZ) / DAY); let streak = 0, expect = today;
  for (const r of days) { const d = Math.floor(Number(r.d)); if (d === expect || (streak === 0 && d === today - 1)) { streak++; expect = d - 1; } else if (d < expect) break; }
  const f = o.id === u.id ? null : await friendship(env.DB, u.id, o.id);
  const myBlock = await env.DB.prepare('SELECT 1 AS x FROM blocks WHERE user_id=? AND blocked=?').bind(u.id, o.id).first();
  const pets = (await petsOf(env.DB, [o.id]))[o.id] || [];
  return { user: publicUser(o, w.level), pets, stats: { lay: Number(st?.lay || 0), rounds: Math.floor(Number(st?.niem || 0) / 108), congqua: Number(st?.cq || 0), streak },
    friend: f ? (f.status === 'accepted' ? 'accepted' : f.requester === u.id ? 'outgoing' : 'incoming') : 'none', blocked: !!myBlock, self: o.id === u.id };
});

// ---- Bạn đồng tu --------------------------------------------------------
route('GET', 'friends', true, async ({ env, u }) => {
  const { results } = await env.DB.prepare(`SELECT f.*, x.id AS oid, x.name, x.unit, x.last_seen FROM friends f JOIN users x ON x.id = CASE WHEN f.a=? THEN f.b ELSE f.a END WHERE (f.a=? OR f.b=?) AND x.banned=0 ORDER BY f.created_at DESC`).bind(u.id, u.id, u.id).all();
  const lv = await levelsOf(env.DB, results.map(r => r.oid));
  const map = r => ({ id: r.oid, name: r.name, unit: r.unit, level: lv[r.oid], online: Date.now() - r.last_seen < 5 * 60000 });
  return { me: u.id, friends: results.filter(r => r.status === 'accepted').map(map), incoming: results.filter(r => r.status === 'pending' && r.requester !== u.id).map(map), outgoing: results.filter(r => r.status === 'pending' && r.requester === u.id).map(map) };
});
route('POST', 'friends/request', true, async ({ env, u, body, t }) => {
  const id = normId(body.to); if (!UID_RE.test(id)) fail(400, 'code', 'Mã đồng tu gồm 8 ký tự, ví dụ BA-7K3M9QXA');
  if (id === u.id) fail(400, 'self', 'Đây là mã của chính bạn');
  const o = await env.DB.prepare('SELECT id,name FROM users WHERE id=? AND banned=0').bind(id).first(); if (!o) fail(404, 'user', 'Không tìm thấy mã đồng tu này');
  if (await blockedEither(env.DB, u.id, id)) fail(403, 'blocked', 'Không thể kết bạn với đồng tu này');
  if (!(await rateHit(env.DB, 'freq:' + u.id, DAY, 30, t))) fail(429, 'rate', 'Đã gửi nhiều lời mời hôm nay, mai thử lại nhé');
  const f = await friendship(env.DB, u.id, id), [a, b] = pair(u.id, id);
  if (f?.status === 'accepted') return { status: 'accepted', name: o.name };
  if (f && f.requester !== u.id) { await env.DB.prepare("UPDATE friends SET status='accepted' WHERE a=? AND b=?").bind(a, b).run(); await awardCommunity(env.DB, u.id, `fr:${a}:${b}`, t); await awardCommunity(env.DB, id, `fr:${a}:${b}`, t); return { status: 'accepted', name: o.name }; }
  await env.DB.prepare('INSERT OR IGNORE INTO friends(a,b,status,requester,created_at) VALUES(?,?,?,?,?)').bind(a, b, 'pending', u.id, t).run();
  return { status: 'outgoing', name: o.name };
});
route('POST', 'friends/respond', true, async ({ env, u, body, t }) => {
  const id = normId(body.from), [a, b] = pair(u.id, id);
  const f = await env.DB.prepare("SELECT * FROM friends WHERE a=? AND b=? AND status='pending' AND requester=?").bind(a, b, id).first();
  if (!f) fail(404, 'request', 'Lời mời không còn');
  if (body.accept) { await env.DB.prepare("UPDATE friends SET status='accepted' WHERE a=? AND b=?").bind(a, b).run(); await awardCommunity(env.DB, u.id, `fr:${a}:${b}`, t); await awardCommunity(env.DB, id, `fr:${a}:${b}`, t); }
  else await env.DB.prepare('DELETE FROM friends WHERE a=? AND b=?').bind(a, b).run();
  return { status: body.accept ? 'accepted' : 'none' };
});
route('POST', 'friends/remove', true, async ({ env, u, body }) => { const [a, b] = pair(u.id, normId(body.id)); await env.DB.prepare('DELETE FROM friends WHERE a=? AND b=?').bind(a, b).run(); return { status: 'none' }; });

route('POST', 'block', true, async ({ env, u, body, t }) => {
  const id = normId(body.id); if (!UID_RE.test(id) || id === u.id) fail(400, 'user', 'Đồng tu không hợp lệ');
  if (body.block === false) { await env.DB.prepare('DELETE FROM blocks WHERE user_id=? AND blocked=?').bind(u.id, id).run(); return { blocked: false }; }
  const [a, b] = pair(u.id, id);
  await env.DB.batch([env.DB.prepare('INSERT OR IGNORE INTO blocks(user_id,blocked,created_at) VALUES(?,?,?)').bind(u.id, id, t), env.DB.prepare('DELETE FROM friends WHERE a=? AND b=?').bind(a, b)]);
  return { blocked: true };
});
route('POST', 'report', true, async ({ env, u, body, t }) => {
  const id = normId(body.target); if (!UID_RE.test(id) || id === u.id) fail(400, 'user', 'Đồng tu không hợp lệ');
  if (!REPORT_REASONS[body.reason]) fail(400, 'reason', 'Hãy chọn lý do');
  if (!(await rateHit(env.DB, 'report:' + u.id, DAY, 20, t))) fail(429, 'rate', 'Đã gửi nhiều báo cáo hôm nay');
  const note = body.note ? checkText(body.note, { max: 200, links: true }) : null;
  const mid = Number.isInteger(body.messageId) ? body.messageId : null;
  await env.DB.prepare('INSERT INTO reports(reporter,target,message_id,reason,note,created_at) VALUES(?,?,?,?,?,?)').bind(u.id, id, mid, body.reason, note?.ok ? note.text : null, t).run();
  if (mid) { // Ẩn tạm tin nhắn khi có từ 3 người báo cáo khác nhau.
    const c = await env.DB.prepare('SELECT COUNT(DISTINCT reporter) AS c FROM reports WHERE message_id=?').bind(mid).first();
    if (Number(c.c) >= 3) await env.DB.prepare('UPDATE messages SET hidden=1 WHERE id=?').bind(mid).run();
  }
  return { ok: true };
});

// ---- Trò chuyện ---------------------------------------------------------
route('GET', 'chat/community', true, async ({ env, u, url }) => ({ messages: await messageList(env.DB, u.id, 'community', Number(url.searchParams.get('after')) || 0) }));
route('POST', 'chat/community', true, async ({ env, u, body, t }) => {
  zoneGuard(body.zone); const c = checkText(body.text, { max: 200 }); if (!c.ok) fail(400, c.code, c.message);
  await chatGuard(env.DB, u.id, t);
  const r = await env.DB.prepare('INSERT INTO messages(channel,sender,text,created_at) VALUES(?,?,?,?)').bind('community', u.id, c.text, t).run();
  await awardCommunity(env.DB, u.id, 'chat:' + dayKey(t), t); // tối đa 1 lần/ngày cho trò chuyện chung
  return { id: r.meta.last_row_id };
});
route('GET', 'chat/threads', true, async ({ env, u }) => {
  const { results } = await env.DB.prepare(`SELECT channel, MAX(id) AS last FROM (
      SELECT channel, id FROM messages WHERE recipient=? AND hidden=0
      UNION ALL SELECT channel, id FROM messages WHERE sender=? AND recipient IS NOT NULL AND hidden=0
    ) GROUP BY channel ORDER BY last DESC LIMIT 30`).bind(u.id, u.id).all();
  const out = [];
  for (const r of results) {
    const peer = r.channel.split(':').slice(1).find(x => x !== u.id);
    const [p, last, unread] = await Promise.all([
      env.DB.prepare('SELECT id,name,unit FROM users WHERE id=?').bind(peer).first(),
      env.DB.prepare('SELECT text, sender, created_at AS at FROM messages WHERE id=?').bind(r.last).first(),
      env.DB.prepare('SELECT COUNT(*) AS c FROM messages WHERE channel=? AND sender=? AND hidden=0 AND id>COALESCE((SELECT last_id FROM dm_reads WHERE user_id=? AND peer=?),0)').bind(r.channel, peer, u.id, peer).first()]);
    if (p) out.push({ id: p.id, name: p.name, unit: p.unit, last: last?.text || '', mine: last?.sender === u.id, at: last?.at, unread: Number(unread?.c || 0) });
  }
  return { threads: out };
});
route('GET', 'chat/dm/:id', true, async ({ env, u, params, url }) => {
  const id = normId(params.id); const o = UID_RE.test(id) && await env.DB.prepare('SELECT id,name FROM users WHERE id=?').bind(id).first(); if (!o) fail(404, 'user', 'Không tìm thấy đồng tu');
  const messages = await messageList(env.DB, u.id, dmChannel(u.id, id), Number(url.searchParams.get('after')) || 0, 60);
  const lastTheirs = messages.filter(m => !m.mine).pop();
  if (lastTheirs) await env.DB.prepare('INSERT INTO dm_reads(user_id,peer,last_id) VALUES(?,?,?) ON CONFLICT(user_id,peer) DO UPDATE SET last_id=MAX(last_id,excluded.last_id)').bind(u.id, id, lastTheirs.id).run();
  const f = await friendship(env.DB, u.id, id);
  return { peer: { id: o.id, name: o.name }, friend: f?.status === 'accepted', messages };
});
route('POST', 'chat/dm/:id', true, async ({ env, u, params, body, t }) => {
  zoneGuard(body.zone); const id = normId(params.id); if (!UID_RE.test(id) || id === u.id) fail(400, 'user', 'Người nhận không hợp lệ');
  const o = await env.DB.prepare('SELECT id FROM users WHERE id=? AND banned=0').bind(id).first(); if (!o) fail(404, 'user', 'Không tìm thấy đồng tu');
  if (await blockedEither(env.DB, u.id, id)) fail(403, 'blocked', 'Không thể gửi tin cho đồng tu này');
  const c = checkText(body.text, { max: 200 }); if (!c.ok) fail(400, c.code, c.message);
  const ch = dmChannel(u.id, id), f = await friendship(env.DB, u.id, id);
  if (f?.status !== 'accepted') { // Chưa là bạn: chỉ gửi tối đa 3 lời làm quen mỗi ngày.
    const n = await env.DB.prepare('SELECT COUNT(*) AS c FROM messages WHERE channel=? AND sender=? AND created_at>=?').bind(ch, u.id, dayStart(t)).first();
    if (Number(n.c) >= 3) fail(403, 'not_friend', 'Đã gửi 3 lời làm quen hôm nay. Kết bạn đồng tu để trò chuyện thêm nhé');
  }
  await chatGuard(env.DB, u.id, t);
  const r = await env.DB.prepare('INSERT INTO messages(channel,sender,recipient,text,created_at) VALUES(?,?,?,?,?)').bind(ch, u.id, id, c.text, t).run();
  return { id: r.meta.last_row_id };
});

// ---- Tặng quà -----------------------------------------------------------
route('POST', 'gift', true, async ({ env, u, body, t }) => {
  const id = normId(body.to), it = ITEMS[body.item];
  if (!it?.gift) fail(400, 'item', 'Vật phẩm này không dùng để tặng');
  if (!REF_RE.test(body.ref || '')) fail(400, 'ref', 'Thiếu mã yêu cầu');
  const f = UID_RE.test(id) && await friendship(env.DB, u.id, id); if (f?.status !== 'accepted') fail(403, 'not_friend', 'Kết bạn đồng tu để tặng quà cho nhau');
  if (await blockedEither(env.DB, u.id, id)) fail(403, 'blocked', 'Không thể tặng quà cho đồng tu này');
  if (!(await rateHit(env.DB, 'gift:' + u.id, DAY, 20, t))) fail(429, 'rate', 'Đã tặng nhiều quà hôm nay');
  const ref = 'gift:' + body.ref;
  await env.DB.batch([
    env.DB.prepare(`INSERT OR IGNORE INTO ledger(user_id,kind,amount,item,qty,peer,ref,created_at) SELECT ?, 'gift_out', 0, ?, -1, ?, ?, ? WHERE (SELECT COALESCE(SUM(qty),0) FROM ledger WHERE user_id=? AND item=?) >= 1`).bind(u.id, body.item, id, ref, t, u.id, body.item),
    env.DB.prepare(`INSERT OR IGNORE INTO ledger(user_id,kind,amount,item,qty,peer,ref,created_at) SELECT ?, 'gift_in', 0, ?, 1, ?, ?, ? WHERE EXISTS (SELECT 1 FROM ledger WHERE user_id=? AND ref=? AND kind='gift_out')`).bind(id, body.item, u.id, ref + ':in', t, u.id, ref),
    env.DB.prepare(`INSERT OR IGNORE INTO gifts(ref,sender,receiver,item,created_at) SELECT ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM ledger WHERE user_id=? AND ref=? AND kind='gift_out')`).bind(ref, u.id, id, body.item, t, u.id, ref)
  ]);
  const ok = await env.DB.prepare('SELECT 1 AS x FROM ledger WHERE user_id=? AND ref=?').bind(u.id, ref).first();
  if (!ok) fail(402, 'no_item', `Bạn chưa có ${it.name.toLowerCase()} để tặng. Có thể đổi trong Túi đồ`);
  await awardCommunity(env.DB, u.id, ref, t);
  return { ok: true, inventory: await inventory(env.DB, u.id) };
});
route('GET', 'gifts', true, async ({ env, u }) => {
  const { results } = await env.DB.prepare('SELECT g.id, g.item, g.created_at AS at, g.seen, x.id AS sid, x.name FROM gifts g JOIN users x ON x.id=g.sender WHERE g.receiver=? ORDER BY g.id DESC LIMIT 30').bind(u.id).all();
  await env.DB.prepare('UPDATE gifts SET seen=1 WHERE receiver=? AND seen=0').bind(u.id).run();
  return { gifts: results.map(r => ({ id: r.id, item: r.item, at: r.at, isNew: !r.seen, from: { id: r.sid, name: r.name } })) };
});

// ---- Dâng lễ ở Chính điện: OFFERING.slots vị trí dùng chung, giữ chỗ OFFERING.minutes phút ----------
// Hạn tính ở máy chủ (expires_at); vị trí hết hạn tự trống, không cần dọn. Mất kết nối không giữ chỗ quá hạn.
// Đặt lễ = trừ 1 lễ phẩm (ledger kind 'offer') + ghi vị trí trong CÙNG giao dịch; điều kiện (còn món, ô trống,
// chưa giữ quá perUser ô) kiểm tra ngay trong câu INSERT nên hai người không chiếm cùng một ô.
async function offerList(db, uid, t) {
  const { results } = await db.prepare('SELECT slot, user_id, name, kind, expires_at FROM offerings WHERE expires_at>? ORDER BY slot').bind(t).all();
  return { now: t, minutes: OFFERING.minutes, total: OFFERING.slots, slots: results.map(r => ({ slot: r.slot, kind: r.kind, name: r.name, mine: r.user_id === uid, expiresAt: r.expires_at })) };
}
route('GET', 'offerings', true, async ({ env, u, t }) => offerList(env.DB, u.id, t));
route('POST', 'offerings/place', true, async ({ env, u, body, t }) => {
  const slot = Number(body.slot), it = ITEMS[body.item];
  if (!Number.isInteger(slot) || slot < 0 || slot >= OFFERING.slots) fail(400, 'slot', 'Vị trí dâng lễ không hợp lệ');
  if (!it?.offer) fail(400, 'item', 'Vật phẩm này không dùng để dâng lễ');
  if (!REF_RE.test(body.ref || '')) fail(400, 'ref', 'Thiếu mã yêu cầu');
  const ref = 'offer:' + body.ref;
  const prev = await env.DB.prepare('SELECT slot FROM offerings WHERE user_id=? AND ref=?').bind(u.id, ref).first();
  if (prev) return { ok: true, slot: prev.slot, ...(await offerList(env.DB, u.id, t)), inventory: await inventory(env.DB, u.id) }; // gửi lặp
  if (!(await rateHit(env.DB, 'offer:' + u.id, 3600000, 30, t))) fail(429, 'rate', 'Bạn đã dâng lễ nhiều lần trong giờ này, mời nghỉ ngơi đôi chút');
  await env.DB.batch([
    env.DB.prepare(`INSERT OR IGNORE INTO ledger(user_id,kind,amount,item,qty,ref,created_at) SELECT ?, 'offer', 0, ?, -1, ?, ?
      WHERE (SELECT COALESCE(SUM(qty),0) FROM ledger WHERE user_id=? AND item=?) >= 1
        AND NOT EXISTS (SELECT 1 FROM offerings WHERE slot=? AND expires_at>?)
        AND (SELECT COUNT(*) FROM offerings WHERE user_id=? AND expires_at>?) < ?`).bind(u.id, body.item, ref, t, u.id, body.item, slot, t, u.id, t, OFFERING.perUser),
    env.DB.prepare(`INSERT INTO offerings(slot,user_id,name,item,kind,ref,placed_at,expires_at) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM ledger WHERE user_id=? AND ref=? AND created_at=?)
      ON CONFLICT(slot) DO UPDATE SET user_id=excluded.user_id, name=excluded.name, item=excluded.item, kind=excluded.kind, ref=excluded.ref, placed_at=excluded.placed_at, expires_at=excluded.expires_at
      WHERE offerings.expires_at<=excluded.placed_at`).bind(slot, u.id, u.name, body.item, it.offer, ref, t, t + OFFERING.minutes * 60000, u.id, ref, t)
  ]);
  const row = await env.DB.prepare('SELECT user_id, ref FROM offerings WHERE slot=?').bind(slot).first();
  if (row?.user_id === u.id && row.ref === ref) return { ok: true, slot, ...(await offerList(env.DB, u.id, t)), inventory: await inventory(env.DB, u.id) };
  // Không đặt được: báo đúng lý do (giữ nguyên số lễ phẩm vì dòng ledger không được ghi).
  const list = await offerList(env.DB, u.id, t);
  if (list.slots.filter(s => s.mine).length >= OFFERING.perUser) fail(409, 'have', 'Bạn đang có lễ trên kệ. Mời chờ lễ trước hết thời gian trưng bày hoặc thu lễ sớm', list);
  if (list.slots.length >= OFFERING.slots) fail(409, 'full', 'Các vị trí dâng lễ đang được sử dụng, mời quý khách quay lại sau ít phút', list);
  if (list.slots.some(s => s.slot === slot)) fail(409, 'busy', 'Vị trí này vừa có người dâng lễ, mời chọn vị trí khác', list);
  fail(402, 'no_item', `Bạn chưa có ${it.name.toLowerCase()}. Mời ghé Gian hàng Lễ Phẩm`, list);
});
route('POST', 'offerings/clear', true, async ({ env, u, body, t }) => {
  const slot = Number(body.slot); if (!Number.isInteger(slot)) fail(400, 'slot', 'Vị trí dâng lễ không hợp lệ');
  await env.DB.prepare('DELETE FROM offerings WHERE slot=? AND user_id=?').bind(slot, u.id).run();
  return { ok: true, ...(await offerList(env.DB, u.id, t)) };
});

// ---- Người chơi đang ở chùa (hiện nhân vật thật trong cảnh) -------------
// Thời gian tối đa (giây) lời nguyện hiện trên đầu: khấn nguyện ở Chính điện 3 phút, lời cầu an 2 phút, thả hoa đăng 1 phút.
const SAY_LIMIT = { khan: 180, silk: 120, lantern: 60 };
route('POST', 'presence', true, async ({ env, u, body, t }) => {
  const x = Number(body.x), z = Number(body.z), yaw = Number(body.yaw) || 0;
  if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 140 || Math.abs(z) > 140) fail(400, 'pos', 'Vị trí không hợp lệ');
  const zone = body.zone === 'hall' ? 'hall' : 'yard', pose = ['sit', 'boat', 'work'].includes(body.pose) ? body.pose : '';
  // Lời nguyện trên đầu nhân vật: trình duyệt gửi kèm mỗi lần cập nhật vị trí khi còn hiệu lực (say, sayKind, sayLeft giây).
  // Máy chủ lọc lời lẽ như trò chuyện và giới hạn thời gian theo loại; không gửi → xóa.
  let say = null, sayKind = null, sayUntil = null;
  const kind = SAY_LIMIT[body.sayKind] ? body.sayKind : null, left = Math.min(Number(body.sayLeft) || 0, kind ? SAY_LIMIT[kind] : 0);
  if (kind && left > 0 && typeof body.say === 'string') { const c = checkText(body.say, { max: 120 }); if (c.ok) { say = c.text; sayKind = kind; sayUntil = t + Math.round(left * 1000); } }
  await env.DB.prepare('INSERT INTO presence(user_id,x,z,yaw,zone,pose,updated_at,say,say_kind,say_until) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET x=excluded.x,z=excluded.z,yaw=excluded.yaw,zone=excluded.zone,pose=excluded.pose,updated_at=excluded.updated_at,say=excluded.say,say_kind=excluded.say_kind,'
    // Cùng một lời nguyện thì giữ hạn cũ: gửi lại liên tục cũng không kéo dài quá 3 / 2 / 1 phút, và đã hết hạn thì
    // 10 phút sau mới hiện lại đúng lời đó. Game thật ngừng gửi khi hết hạn (say → NULL) nên lần khấn sau hiện bình thường.
    + 'say_until=CASE WHEN presence.say=excluded.say AND presence.say_kind=excluded.say_kind AND presence.say_until>excluded.updated_at-600000 THEN MIN(presence.say_until, excluded.say_until) ELSE excluded.say_until END')
    .bind(u.id, x, z, yaw, zone, pose, t, say, sayKind, sayUntil).run();
  const { results } = await env.DB.prepare(`SELECT p.user_id AS id, p.x, p.z, p.yaw, p.pose, p.zone, x.name, x.unit, x.equip, w.earned AS earned, CASE WHEN p.say_until>? THEN p.say END AS say, CASE WHEN p.say_until>? THEN p.say_kind END AS say_kind
    FROM presence p JOIN users x ON x.id=p.user_id LEFT JOIN wallet_cache w ON w.user_id=p.user_id
    WHERE p.updated_at>? AND p.user_id<>? AND x.banned=0 AND p.user_id NOT IN (SELECT blocked FROM blocks WHERE user_id=?) AND p.user_id NOT IN (SELECT user_id FROM blocks WHERE blocked=?)
    ORDER BY p.updated_at DESC LIMIT 40`).bind(t, t, t - 20000, u.id, u.id, u.id).all();
  return { say: say ? { text: say, kind: sayKind } : null, players: results.map(r => { let eq = {}; try { eq = JSON.parse(r.equip || '{}'); } catch {} return { id: r.id, x: r.x, z: r.z, yaw: r.yaw, pose: r.pose, zone: r.zone, name: r.name, unit: r.unit, level: levelFor(Number(r.earned) || 0), equip: normalizeEquip(eq), say: r.say ? { text: r.say, kind: r.say_kind } : null }; }) };
});
route('POST', 'presence/leave', true, async ({ env, u }) => { await env.DB.prepare('DELETE FROM presence WHERE user_id=?').bind(u.id).run(); return { ok: true }; });

// ---- Góp ý nhà sản xuất -------------------------------------------------
route('POST', 'feedback', true, async ({ env, u, body, t }) => {
  if (!FEEDBACK_TYPES[body.category]) fail(400, 'category', 'Hãy chọn loại góp ý');
  const c = checkText(body.text, { min: 5, max: 1000, links: true }); if (!c.ok) fail(400, c.code, c.message);
  const contact = body.contact ? checkText(body.contact, { max: 100, links: true }) : null; if (contact && !contact.ok) fail(400, 'contact', 'Thông tin liên hệ chưa hợp lệ');
  if (!(await rateHit(env.DB, 'fb:' + u.id, DAY, 5, t))) fail(429, 'rate', 'Mỗi ngày gửi tối đa 5 góp ý, cảm ơn bạn nhiều');
  await env.DB.prepare('INSERT INTO feedback(user_id,category,text,contact,created_at) VALUES(?,?,?,?,?)').bind(u.id, body.category, c.text, contact?.text || null, t).run();
  return { ok: true };
});

// ---- Đăng ký lớp ở khuôn viên mới (SIGNUPS trong catalog) ------------------
// Số người theo từng lớp là công khai (để mọi người thấy lớp nào đang đông); danh sách tên + liên hệ chỉ quản trị xem.
async function signupInfo(db, c, uid, t) {
  const { results } = await db.prepare('SELECT choice, COUNT(*) AS n FROM signups WHERE campaign=? GROUP BY choice').bind(c.id).all();
  const counts = Object.fromEntries(c.options.map(o => [o.id, 0]));
  for (const r of results) if (r.choice in counts) counts[r.choice] = Number(r.n);
  let mine = [], contact = '';
  if (uid) { const { results: m } = await db.prepare('SELECT choice, contact FROM signups WHERE campaign=? AND user_id=?').bind(c.id, uid).all(); mine = m.map(r => r.choice); contact = m.find(r => r.contact)?.contact || ''; }
  return { campaign: c.id, counts, mine, contact, closeAt: c.closeAt, closed: t >= c.closeAt };
}
const signupOf = id => SIGNUPS[id] || fail(400, 'campaign', 'Đợt đăng ký không hợp lệ');
route('GET', 'signups', false, async ({ env, req, url, t }) => {
  const c = signupOf(url.searchParams.get('c') || ''); const me = await authUser(req, env, t, true);
  return signupInfo(env.DB, c, me?.id || '', t);
});
route('POST', 'signups', true, async ({ env, u, body, t }) => {
  const c = signupOf(body.campaign);
  if (t >= c.closeAt) fail(403, 'closed', `Đã khóa sổ đăng ký (hết ngày ${c.untilText})`);
  if (!c.options.some(o => o.id === body.choice)) fail(400, 'choice', 'Lớp đăng ký không hợp lệ');
  const ct = body.contact ? checkText(String(body.contact), { max: 100, links: true }) : null; if (ct && !ct.ok) fail(400, 'contact', 'Thông tin liên hệ chưa hợp lệ');
  if (!(await rateHit(env.DB, 'su:' + u.id, DAY, 30, t))) fail(429, 'rate', 'Hôm nay bạn đã thay đổi đăng ký nhiều lần, mai thử lại nhé');
  const db = env.DB;
  if (body.on === false) await db.prepare('DELETE FROM signups WHERE campaign=? AND choice=? AND user_id=?').bind(c.id, body.choice, u.id).run();
  else {
    // Không nhập liên hệ lần này → dùng liên hệ đã để lại ở lớp kia (nếu có).
    const st = [db.prepare('INSERT INTO signups(campaign,choice,user_id,contact,created_at) VALUES(?,?,?,COALESCE(?, (SELECT contact FROM signups WHERE campaign=? AND user_id=? AND contact IS NOT NULL LIMIT 1)),?) ON CONFLICT(campaign,choice,user_id) DO UPDATE SET contact=COALESCE(excluded.contact, signups.contact)')
      .bind(c.id, body.choice, u.id, ct?.text || null, c.id, u.id, t)];
    if (ct?.text) st.push(db.prepare('UPDATE signups SET contact=? WHERE campaign=? AND user_id=?').bind(ct.text, c.id, u.id)); // một liên hệ chung cho mọi lớp của người này
    await db.batch(st);
  }
  return { ok: true, ...(await signupInfo(db, c, u.id, t)) };
});
adminRoute('GET', 'signups', async ({ env, url, t }) => {
  const c = signupOf(url.searchParams.get('c') || 'khoa2026');
  const { results } = await env.DB.prepare('SELECT s.choice, s.user_id, s.contact, s.created_at, u.name, u.unit, u.banned FROM signups s LEFT JOIN users u ON u.id=s.user_id WHERE s.campaign=? ORDER BY s.created_at ASC LIMIT 5000').bind(c.id).all();
  return { ...(await signupInfo(env.DB, c, '', t)), campaign: { id: c.id, title: c.title, untilText: c.untilText, options: c.options }, rows: results.map(r => ({ ...r, banned: !!r.banned })) };
});

// ---------------------------------------------------------------------
// Điểm vào: handle(request, env) → Response
// ---------------------------------------------------------------------
export async function handle(req, env) {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\/?/, '').replace(/\/$/, '');
  const t = env.NOW ? env.NOW() : Date.now();
  try {
    if (!env.DB) fail(503, 'no_db', 'Máy chủ chưa gắn cơ sở dữ liệu D1');
    const r = routes.find(x => x.method === req.method && x.re.test(path));
    if (!r) fail(routes.some(x => x.re.test(path)) ? 405 : 404, 'route', 'Không có đường dẫn này');
    let body = {};
    if (req.method === 'POST') {
      const text = await req.text(); if (text.length > (path === 'me/data' ? 65536 : path === 'admin/notices' || path === 'admin/changelog' ? 32768 : 8192)) fail(413, 'size', 'Nội dung quá dài');
      try { body = text ? JSON.parse(text) : {}; } catch { fail(400, 'json', 'Dữ liệu gửi lên không hợp lệ'); }
      if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'json', 'Dữ liệu gửi lên không hợp lệ');
    }
    const params = path.match(r.re).groups || {};
    const u = r.auth ? await authUser(req, env, t) : null;
    const out = await r.fn({ req, env, url, body, params, u, t });
    if (out instanceof Reply) { const res = json(out.body); if (out.cookie) res.headers.append('set-cookie', out.cookie); return res; }
    return json(out);
  } catch (e) {
    if (e instanceof HttpError) return json({ ...(e.extra || {}), error: e.code, message: e.message }, e.status);
    console.error('API error', path, e?.message || e);
    // D1 hết hạn mức ngày / quá tải / mất kết nối tạm thời → 503 kèm lời nhắn rõ ràng (game tự chơi ngoại tuyến).
    if (/exceed|limit|overload|too many|busy|timed? ?out|network connection lost|reset|unavailable/i.test(String(e?.message || e))) {
      const r = json({ error: 'busy', message: 'Cộng đồng đang quá tải, tạm chơi trên máy — tiến trình vẫn được giữ, thử lại sau ít phút' }, 503);
      r.headers.set('retry-after', '300'); return r;
    }
    return json({ error: 'server', message: 'Máy chủ gặp lỗi, thử lại sau' }, 500);
  }
}
