// Máy chủ chạy thử cục bộ: phục vụ thư mục public/ và /api/* bằng cùng bộ xử lý
// với Cloudflare Pages Functions; D1 được giả lập bằng node:sqlite (file .dev-data/binhan.sqlite).
// Chạy:  node dev-server.mjs  [--port 8794] [--fresh]
import { createServer } from 'node:http';
import { readFile, mkdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createD1 } from './server/d1-shim.mjs';
import { handle } from './server/api.js';

const root = dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const port = Number(arg('--port', process.env.PORT || 8794));
const dataDir = join(root, '.dev-data');
if (process.argv.includes('--fresh')) await rm(dataDir, { recursive: true, force: true });
await mkdir(dataDir, { recursive: true });
const env = { DB: createD1(join(dataDir, 'binhan.sqlite'), join(root, 'migrations')), SALT: 'dev-only' };
// Đăng nhập Google: đặt biến môi trường GOOGLE_CLIENT_ID để dùng Google thật trên máy;
// thêm --dev-google để bật nút "đăng nhập thử" (mã dev:...) — CHỈ cho máy chủ thử cục bộ.
if (process.env.GOOGLE_CLIENT_ID) env.GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
if (process.argv.includes('--dev-google')) { env.GOOGLE_DEV_LOGIN = '1'; console.log('⚠ Bật đăng nhập Google THỬ (chỉ dùng cục bộ)'); }
// Quản trị: ADMIN_EMAILS=email1,email2 (biến môi trường) hoặc --admin email. Thử cục bộ mặc định admin@example.com khi bật --dev-google.
env.ADMIN_EMAILS = arg('--admin', process.env.ADMIN_EMAILS || (env.GOOGLE_DEV_LOGIN ? 'admin@example.com' : ''));
// --mock-analytics: số liệu D1 giả cho tab "Máy chủ" của trang quản trị (không cần CF_API_TOKEN thật).
if (process.argv.includes('--mock-analytics')) {
  env.CF_API_TOKEN = 'mock';
  env.FETCH = async () => {
    const now = Date.now(), hours = [];
    for (let i = 0; i < 14 * 24; i++) { const at = now - i * 3600000, big = i > 30 && i < 60; hours.push({ dimensions: { datetimeHour: new Date(at).toISOString().slice(0, 13) + ':00:00Z' }, sum: { rowsRead: Math.round((big ? 260000 : 40000) * (0.6 + Math.random() * 0.8)), rowsWritten: 2000 + Math.round(Math.random() * 800), readQueries: 5000, writeQueries: 1100 } }); }
    const top = [['SELECT COUNT(*) AS c FROM ledger WHERE user_id=? AND action=? AND kind=\'earn\' AND created_at>=?', 4036, 6.2], ['SELECT p.user_id AS id, p.x, p.z FROM presence p JOIN users x ON x.id=p.user_id WHERE p.updated_at>?', 21002, 13], ['SELECT upto, balance, earned FROM wallet_cache WHERE user_id=?', 6994, 1]]
      .map(([query, count, avg]) => ({ dimensions: { query }, count, avg: { rowsRead: avg }, sum: { rowsRead: Math.round(count * avg), rowsWritten: 0, queryDurationMs: count * 0.3 } }));
    return new Response(JSON.stringify({ data: { viewer: { accounts: [{ hours, top }] } } }), { headers: { 'content-type': 'application/json' } });
  };
  console.log('⚠ Số liệu D1 giả cho trang quản trị (--mock-analytics)');
}
const pub = join(root, 'public');
// --private-books: đọc thử cả sách CHƯA xác nhận quyền (library/private/, không bao giờ nằm trong public/ nên không bị deploy).
const privBooks = join(root, 'library', 'private');
if (process.argv.includes('--private-books')) { env.LIBRARY_PRIVATE = '1'; console.log('⚠ Thư Hiên: mở cả sách chưa xác nhận quyền (library/private) — CHỈ máy thử cục bộ'); }
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4' };

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (url.pathname.startsWith('/api/')) {
      const chunks = []; for await (const c of req) chunks.push(c);
      const headers = new Headers(); for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
      headers.set('cf-connecting-ip', req.socket.remoteAddress || 'local');
      const r = await handle(new Request(url, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) }), env);
      res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer()));
      console.log(req.method, url.pathname, r.status);
      return;
    }
    let p = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
    if (!p || p.endsWith('/') || p.endsWith('\\')) p += 'index.html';
    let file = join(pub, p); if (!file.startsWith(pub)) { res.writeHead(403).end(); return; }
    if (env.LIBRARY_PRIVATE && /^books[/\\]/.test(p) && !existsSync(file)) { file = join(privBooks, p.slice(6)); if (!file.startsWith(privBooks)) { res.writeHead(403).end(); return; } }
    const body = await readFile(file), type = TYPES[extname(file).toLowerCase()] || 'application/octet-stream';
    // Hỗ trợ tải từng đoạn (Range) như Cloudflare Pages: Safari iPhone cần có để phát / tua nhạc.
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (m && (m[1] || m[2])) {
      const size = body.length, start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2])), end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
      if (start >= size || start > end) { res.writeHead(416, { 'content-range': `bytes */${size}` }).end(); return; }
      res.writeHead(206, { 'content-type': type, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': end - start + 1, 'accept-ranges': 'bytes', 'cache-control': 'no-cache' });
      res.end(req.method === 'HEAD' ? undefined : body.subarray(start, end + 1)); return;
    }
    res.writeHead(200, { 'content-type': type, 'content-length': body.length, 'accept-ranges': 'bytes', 'cache-control': 'no-cache' }); res.end(req.method === 'HEAD' ? undefined : body);
  } catch (e) {
    res.writeHead(e.code === 'ENOENT' ? 404 : 500, { 'content-type': 'text/plain; charset=utf-8' }); res.end(e.code === 'ENOENT' ? 'Không tìm thấy' : 'Lỗi máy chủ');
  }
}).on('error', e => {
  if (e.code === 'EADDRINUSE') console.log(`Cổng ${port} đang có máy chủ khác chạy (có thể chính Bình An Tự đã chạy sẵn).\nMở thẳng http://127.0.0.1:${port}/ hoặc chạy cổng khác:  node dev-server.mjs --port ${port + 1}`);
  else console.error('Không khởi động được máy chủ:', e.message);
  process.exit(1);
}).listen(port, '127.0.0.1', () => console.log(`Bình An Tự (thử cục bộ): http://127.0.0.1:${port}/`));
