// Kiểm thử 100 quẻ xăm: dữ liệu khớp file kế hoạch (trừ bảng sửa), bốc đều, quẻ chính trong ngày, xin keo, đồng bộ.
// Chạy: node tests/xam-test.mjs
import fs from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createD1 } from '../server/d1-shim.mjs';
import { handle } from '../server/api.js';
import { parsePlan, buildCards, SUA, SRC, DEST } from '../tools/build-xam.mjs';
import { XAM_MAX, XAM_TOPICS, cleanXam, mergeXam, listXam, todayXam, localDay, draw100, throwKeo, parseXam } from '../public/js/xamcore.js';
import { LOI_CHUC, makeWishBag } from '../public/js/loichuc.js';
import { pickSync, mergeData, applySync, sameSync, SYNC_MAX_BYTES } from '../public/js/syncdata.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, failN = 0;
function check(name, cond, extra) { if (cond) { pass++; console.log('  ✓', name); } else { failN++; console.log('  ✗', name, extra !== undefined ? JSON.stringify(extra) : ''); } }

console.log('1. Dữ liệu 100 quẻ');
const { cards } = JSON.parse(fs.readFileSync(DEST, 'utf8')), plan = parsePlan(fs.readFileSync(SRC, 'utf8'));
check('đủ 100 quẻ, số 1..100 liên tục', cards.length === 100 && cards.every((c, i) => c.id === i + 1));
check('không quẻ nào thiếu mục', cards.every(c => c.rank && c.rankLabel && c.title && c.poem.length === 4 && c.poem.every(Boolean) && c.summary && c.advice && Object.keys(c.details).length === 6 && Object.values(c.details).every(Boolean)));
check('mỗi câu thơ đúng 7 chữ', cards.every(c => c.poem.every(l => l.replace(/[^\p{L}\s]/gu, ' ').trim().split(/\s+/).length === 7)));
check('không có chữ Hán', !/[㐀-鿿]/.test(JSON.stringify(cards)));
check('tên quẻ, thánh ý, câu thơ không trùng nhau', new Set(cards.map(c => c.title)).size === 100 && new Set(cards.map(c => c.summary)).size === 100 && new Set(cards.flatMap(c => c.poem)).size === 400);
const cnt = k => cards.filter(c => c.rank === k).length;
check('phân bậc 15 / 41 / 29 / 15 như trong file kế hoạch', ['thuong_thuong', 'thuong_cat', 'trung_binh', 'tinh_tam'].map(cnt).join() === '15,41,29,15');
check('xam-100.json đúng là bản dựng mới nhất', JSON.stringify(buildCards()) === JSON.stringify(cards));
let diff = 0; const flat = c => [c.title, c.rank, c.rankLabel, ...c.poem, c.summary, ...Object.values(c.details), c.advice];
plan.forEach((p, i) => flat(p).forEach((v, k) => { if (v !== flat(cards[i])[k]) diff++; }));
check(`ngoài ${SUA.length} câu trong bảng sửa, mọi chữ giữ nguyên`, diff === SUA.length, diff);

console.log('2. Bốc quẻ và xin keo');
let q = 0; const seq = b => { b[0] = q++ % 256; }, hits = new Map(); for (let i = 0; i < 2000; i++) { const n = draw100(seq); hits.set(n, (hits.get(n) || 0) + 1); }
check('bốc đều: đủ 100 số, mỗi số ra bằng nhau', hits.size === 100 && Math.min(...hits.values()) === 20 && Math.max(...hits.values()) === 20);
check('chỉ ra số 1..100', Array.from({ length: 5000 }, () => draw100()).every(n => n >= 1 && n <= 100));
check('keo lần 1: 75% đắc, 25% tiếu', throwKeo(1, () => .7499) === 'dac' && throwKeo(1, () => .75) === 'tieu');
check('keo lần 2 trở đi luôn đắc', throwKeo(2, () => .999) === 'dac' && throwKeo(3, () => .999) === 'dac');

console.log('3. Sổ lá xăm');
const T = n => new Date(Date.UTC(2026, 10, 30, 3, 0, n)).toISOString();
check('6 chủ đề cầu hỏi', XAM_TOPICS.length === 6);
check('bỏ dòng hỏng', Object.keys(cleanXam({ [T(1)]: '57|congViec', [T(2)]: '0|congViec', [T(3)]: '101|taiLoc', [T(4)]: '5|hack', 'x': '5|taiLoc', [T(5)]: 7, '2026-13-40T00:00:00.000Z': '5|taiLoc' })).length === 1);
check('dữ liệu lạ không gây lỗi', [null, 5, 'x', [], undefined].every(v => JSON.stringify(cleanXam(v)) === '{}') && parseXam('__proto__', '1|taiLoc') === null);
const many = Object.fromEntries(Array.from({ length: 70 }, (_, i) => [new Date(Date.UTC(2026, 10, 1, 0, i)).toISOString(), `${i + 1}|taiLoc`]));
check(`giữ ${XAM_MAX} lá mới nhất, mới đứng đầu`, listXam(many).length === XAM_MAX && listXam(many)[0].id === 70 && listXam(many).at(-1).id === 21);
const day = new Date(2026, 10, 30, 9).getTime(), at = h => new Date(2026, 10, 30, h).toISOString(), yest = new Date(2026, 10, 29, 23, 59).toISOString();
check('quẻ chính = lá sớm nhất trong ngày', todayXam({ [at(15)]: '9|taiLoc', [at(8)]: '4|giaDao', [yest]: '77|taiLoc' }, day)?.id === 4);
check('sang ngày mới thì chưa có quẻ', todayXam({ [yest]: '77|taiLoc' }, day) === null && localDay(day) === '2026-11-30');

console.log('4. Đồng bộ');
const a = { xam: { [T(1)]: '1|taiLoc', [T(2)]: '2|giaDao' } }, b = { xam: { [T(2)]: '99|giaDao', [T(3)]: '3|sucKhoe' } };
const m = mergeData(a, b);
check('gộp hai máy: đủ 3 lá, bản chính thắng khi trùng giờ', Object.keys(m.xam).length === 3 && m.xam[T(2)] === '2|giaDao');
check('gộp vượt mức vẫn giữ đúng 50 lá', Object.keys(mergeXam(many, b.xam)).length === XAM_MAX);
const d = {}; applySync(d, m); check('ghi về máy rồi so lại không lệch', sameSync(d, m));
check('không đụng dữ liệu cũ', pickSync({ queThang: { '2026-11': 5 }, prayers: [{ text: 'a', date: 'b' }] }).queThang['2026-11'] === 5 && !('xam' in pickSync({})));
const full = Object.fromEntries(listXam(many).map(x => [x.at, '100|tongQuan']));
check('50 lá chiếm dưới 5% gói đồng bộ', JSON.stringify(full).length < SYNC_MAX_BYTES * .05, JSON.stringify(full).length);
const env = { DB: createD1(':memory:', join(root, 'migrations')), NOW: () => day, SALT: 'test' };
async function call(token, method, path, body) { const h = { 'content-type': 'application/json', 'cf-connecting-ip': '10.8.0.1' }; if (token) h.authorization = 'Bearer ' + token; const r = await handle(new Request('http://x/api/' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env); return { status: r.status, ...(await r.json()) }; }
const U = await call(null, 'POST', 'auth/anon', { name: 'Người Xin Xăm', unit: 'Khách' });
const put = await call(U.token, 'POST', 'me/data', { data: { xam: { ...a.xam, [T(9)]: '500|taiLoc' } }, rev: 0 });
const got = await call(U.token, 'GET', 'me/data');
check('máy chủ lưu lá xăm và loại dòng hỏng', put.status === 200 && Object.keys(got.data.xam).length === 2 && got.data.xam[T(1)] === '1|taiLoc', [put, got]);
const put2 = await call(U.token, 'POST', 'me/data', { data: { xam: b.xam }, rev: 0 });
check('máy thứ hai gửi bản cũ: máy chủ gộp, không mất lá', put2.status === 200 && Object.keys((await call(U.token, 'GET', 'me/data')).data.xam).length === 3, put2);

console.log('5. Lời chúc');
check(`${LOI_CHUC.length} lời chúc, không trùng, mỗi câu 70–170 ký tự`, LOI_CHUC.length >= 70 && new Set(LOI_CHUC).size === LOI_CHUC.length && LOI_CHUC.every(w => w.length >= 70 && w.length <= 170), LOI_CHUC.filter(w => w.length < 70 || w.length > 170));
const bag = makeWishBag(), seq2 = Array.from({ length: LOI_CHUC.length * 6 }, () => bag());
check('xem hết bộ mới lặp lại', [0, 1, 2, 3, 4, 5].every(k => new Set(seq2.slice(k * LOI_CHUC.length, (k + 1) * LOI_CHUC.length)).size === LOI_CHUC.length));
check('không lặp ngay câu vừa hiện', seq2.every((w, i) => !i || w !== seq2[i - 1]));

console.log(`\n${pass} đạt, ${failN} lỗi`); process.exit(failN ? 1 : 0);
