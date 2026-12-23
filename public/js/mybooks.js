// =====================================================================
// SÁCH TRÊN MÁY BẠN — sách người đọc tự mở ở Thư Hiên, chỉ nằm trong trình duyệt của họ (IndexedDB).
// KHÔNG gửi lên máy chủ: nội dung, tên sách, tiến độ và đánh dấu đều không nằm trong gói đồng bộ (data.libRead).
// Trình duyệt không cho IndexedDB (chế độ riêng tư…) thì vẫn đọc được trong phiên này, đóng trang là mất.
// =====================================================================
import { parseEbook, bookId } from './ebook.js';

export const MAX_BOOKS = 60;
const isPdf = u => { for (let i = 0; i < Math.min(1024, u.length - 4); i++) if (u[i] === 0x25 && u[i + 1] === 0x50 && u[i + 2] === 0x44 && u[i + 3] === 0x46 && u[i + 4] === 0x2d) return true; return false; };
// PDF: đọc thông tin bằng js/pdfview.js (chỉ tải khi cần). Bản thân file PDF được cất nguyên trạng.
const pdfInfoLazy = async (u, name) => (await import('./pdfview.js')).pdfInfo(u, name);
export function createMyBooks(idb = globalThis.indexedDB, pdfInfo = pdfInfoLazy) {
  const list = new Map(), mem = new Map(), urls = new Map(); let dbp = null, loaded = null, persistent = true;
  const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const db = () => (dbp ??= new Promise((ok, no) => { const r = idb.open('thu-hien-may', 1); r.onupgradeneeded = () => { r.result.createObjectStore('meta', { keyPath: 'id' }); r.result.createObjectStore('book'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); }));
  const done = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error || new Error('abort')); });
  const put = async (stores, fn) => { if (!persistent) return; const d = await db(), tx = d.transaction(stores, 'readwrite'), p = done(tx); fn(s => tx.objectStore(s)); await p; };
  // Đã lưu được xuống máy thì chỉ giữ một cuốn trong bộ nhớ; không lưu được thì giữ lại đến khi đóng trang.
  const keep = (id, b) => { if (persistent) mem.clear(); mem.set(id, b); };
  /** Nạp danh sách sách đã lưu (một lần). */
  const load = () => (loaded ??= (async () => { try { if (!idb) throw new Error('no idb'); const d = await db(); for (const m of await req(d.transaction('meta').objectStore('meta').getAll())) list.set(m.id, m); } catch { persistent = false; } })());
  /** Mở một File / Blob: đọc, lưu trên máy, trả về meta. Cùng một file mở lại thì giữ tiến độ. */
  async function add(file) {
    await load(); const u = new Uint8Array(await file.arrayBuffer()), id = bookId(u), old = list.get(id);
    if (isPdf(u)) { const i = await pdfInfo(u, file.name); return store(id, { id, kind: 'pdf', title: i.title, author: i.author, pages: i.pages, text: i.text, added: Date.now(), pr: old?.pr || null, cover: i.cover }, { id, local: true, kind: 'pdf', data: u.slice().buffer }); }
    const b = parseEbook(u);
    const chars = b.chapters.reduce((n, c) => n + c.b.reduce((k, x) => k + x[1].length, 0), 0);
    const title = b.title === 'Sách không tên' ? String(file.name || b.title).replace(/\.\w+$/, '').slice(0, 160) : b.title;
    const meta = { id, title, author: b.author, chapters: b.chapters.length, minutes: Math.max(1, Math.round(chars / 1100)), added: Date.now(), pr: old?.pr || null, cover: b.cover ? new Blob([b.cover.bytes], { type: b.cover.type }) : null };
    return store(id, meta, { id, title, author: b.author, toc: b.toc, chapters: b.chapters, local: true });
  }
  async function store(id, meta, book) {
    let dropped = null;
    if (!list.has(id) && list.size >= MAX_BOOKS) { dropped = [...list.values()].sort((x, y) => (x.pr?.at || x.added) - (y.pr?.at || y.added))[0]; await remove(dropped.id); }
    list.set(id, meta); keep(id, book);
    let saved = persistent; try { await put(['meta', 'book'], s => { s('meta').put(meta); s('book').put(book, id); }); } catch { saved = false; }
    return { meta, saved, dropped };
  }
  async function get(id) {
    await load(); let b = mem.get(id); if (!b && persistent) b = await req((await db()).transaction('book').objectStore('book').get(id)).catch(() => null);
    if (!b) throw new Error('Trình duyệt đã dọn sách này, hãy mở lại file'); keep(id, b); return b;
  }
  async function remove(id) { list.delete(id); mem.delete(id); if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); } try { await put(['meta', 'book'], s => { s('meta').delete(id); s('book').delete(id); }); } catch {} }
  const progress = id => list.get(id)?.pr || null;
  function setProgress(id, pr) { const m = list.get(id); if (!m) return; m.pr = pr; put(['meta'], s => s('meta').put(m)).catch(() => {}); }
  const coverUrl = id => { const m = list.get(id); if (!m?.cover) return ''; if (!urls.has(id)) urls.set(id, URL.createObjectURL(m.cover)); return urls.get(id); };
  return { load, add, get, remove, progress, setProgress, coverUrl, all: () => [...list.values()].sort((x, y) => (y.pr?.at || y.added) - (x.pr?.at || x.added)), has: id => list.has(id), persistent: () => persistent };
}
