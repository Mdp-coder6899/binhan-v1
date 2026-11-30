// Phục vụ nhạc nền /audio/* có hỗ trợ tải từng đoạn (HTTP Range → 206).
// File tĩnh của Cloudflare Pages luôn trả 200 cả file khi được hỏi một đoạn; Safari trên iPhone / iPad
// cần máy chủ trả đúng từng đoạn mới phát được nhạc. Function này lấy file tĩnh (env.ASSETS) rồi cắt đoạn.
const TYPES = { mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg' };
const SAFE = /^\/audio\/[a-z0-9-]+\.(mp3|m4a|ogg)$/;

export async function onRequest({ request, env }) {
  const url = new URL(request.url), m = SAFE.exec(url.pathname);
  if (!m) return env.ASSETS.fetch(request); // README, tên lạ… → để Pages xử lý như file tĩnh bình thường
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method Not Allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
  const asset = await env.ASSETS.fetch(new Request(url.toString(), { method: 'GET' }));
  // Pages trả trang HTML (200) cho đường dẫn không có file → coi là không có.
  if (!asset.ok || /text\/html/i.test(asset.headers.get('content-type') || '')) return new Response('Not Found', { status: 404 });
  const buf = await asset.arrayBuffer(), size = buf.byteLength;
  const headers = { 'content-type': TYPES[m[1]], 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff' };
  const etag = asset.headers.get('etag'); if (etag) headers.etag = etag;
  const head = request.method === 'HEAD';
  const r = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || '');
  if (!r || (!r[1] && !r[2])) return new Response(head ? null : buf, { status: 200, headers: { ...headers, 'content-length': String(size) } });
  let start, end;
  if (r[1]) { start = Number(r[1]); end = r[2] ? Math.min(Number(r[2]), size - 1) : size - 1; }
  else { start = Math.max(0, size - Number(r[2])); end = size - 1; } // "bytes=-N": N byte cuối
  if (!(start <= end) || start >= size) return new Response(null, { status: 416, headers: { ...headers, 'content-range': `bytes */${size}` } });
  return new Response(head ? null : buf.slice(start, end + 1), { status: 206, headers: { ...headers, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': String(end - start + 1) } });
}
