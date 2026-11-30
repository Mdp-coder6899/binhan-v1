// Kiểm thử Pages Function phục vụ nhạc nền có Range (functions/audio/[[path]].js) với file nhạc thật.
// Chạy: node tests/audio-test.mjs
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { onRequest } from '../functions/audio/[[path]].js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, failN = 0;
const check = (name, cond, extra) => { if (cond) { pass++; console.log('  ✓', name); } else { failN++; console.log('  ✗', name, extra !== undefined ? JSON.stringify(extra) : ''); } };
// Giả lập env.ASSETS như Cloudflare Pages: file có → 200 cả file (bỏ qua Range); không có → trang HTML 200.
const env = { ASSETS: { async fetch(req) {
  const p = new URL(req.url).pathname;
  try { const b = await readFile(join(root, 'public', decodeURIComponent(p))); return new Response(b, { status: 200, headers: { 'content-type': 'application/octet-stream', etag: '"x1"' } }); }
  catch { return new Response('<!doctype html><title>404</title>', { status: 200, headers: { 'content-type': 'text/html' } }); }
} } };
const call = (path, { method = 'GET', range } = {}) => onRequest({ request: new Request('https://x' + path, { method, headers: range ? { range } : {} }), env });

const file = await readFile(join(root, 'public/audio/tri-tue-bat-nha.mp3')), size = file.length;
console.log('Nhạc nền có Range (' + size + ' byte)');
let r = await call('/audio/tri-tue-bat-nha.mp3');
check('không Range → 200 cả file, audio/mpeg, accept-ranges', r.status === 200 && r.headers.get('content-type') === 'audio/mpeg' && r.headers.get('accept-ranges') === 'bytes' && Number(r.headers.get('content-length')) === size && (await r.arrayBuffer()).byteLength === size);
r = await call('/audio/tri-tue-bat-nha.mp3', { range: 'bytes=0-1' });
const b01 = new Uint8Array(await r.arrayBuffer());
check('Safari hỏi thử "bytes=0-1" → 206, đúng 2 byte "ID"', r.status === 206 && r.headers.get('content-range') === `bytes 0-1/${size}` && b01.length === 2 && b01[0] === 0x49 && b01[1] === 0x44, [r.status, r.headers.get('content-range')]);
r = await call('/audio/tri-tue-bat-nha.mp3', { range: 'bytes=1000000-' });
const tail = new Uint8Array(await r.arrayBuffer());
check('"bytes=1000000-" → 206 tới hết file, nội dung khớp', r.status === 206 && tail.length === size - 1000000 && tail[0] === file[1000000] && tail.at(-1) === file.at(-1));
r = await call('/audio/tri-tue-bat-nha.mp3', { range: 'bytes=-500' });
check('"bytes=-500" → 500 byte cuối', r.status === 206 && (await r.arrayBuffer()).byteLength === 500 && r.headers.get('content-range') === `bytes ${size - 500}-${size - 1}/${size}`);
r = await call('/audio/tri-tue-bat-nha.mp3', { range: `bytes=${size + 10}-` });
check('đoạn vượt quá file → 416', r.status === 416 && r.headers.get('content-range') === `bytes */${size}`);
r = await call('/audio/tri-tue-bat-nha.mp3', { method: 'HEAD' });
check('HEAD (game kiểm tra file) → 200, audio/mpeg, không có nội dung', r.status === 200 && r.headers.get('content-type') === 'audio/mpeg' && (await r.arrayBuffer()).byteLength === 0);
r = await call('/audio/khong-co.mp3');
check('file không có → 404 (không trả trang HTML)', r.status === 404);
r = await call('/audio/tri-tue-bat-nha.mp3', { method: 'POST' });
check('POST → 405', r.status === 405);
for (const f of ['biet-du-luon-vui', 'tri-tuc-thuong-lac', 'tri-tue-bat-nha']) {
  r = await call(`/audio/${f}.mp3`, { range: 'bytes=0-1' });
  check(`${f}.mp3 trả 206`, r.status === 206);
}
console.log(`\nKết quả: ${pass} đạt, ${failN} lỗi`);
process.exit(failN ? 1 : 0);
