// =====================================================================
// PDF Ở THƯ HIÊN — xem nguyên trang (canvas) và tách chữ. Chỉ tải file này + PDF.js (Mozilla) khi người đọc mở PDF.
// An toàn: bản PDF.js đã vá CVE-2024-4367, tắt eval; chỉ vẽ trang và lấy chữ, KHÔNG chạy JavaScript, biểu mẫu hay liên kết trong PDF.
// Đỡ nóng / đỡ tốn bộ nhớ trên iPhone: chỉ giữ trang đang xem + một trang vẽ sẵn, giới hạn số điểm ảnh mỗi trang.
// File không gửi đi đâu: PDF.js chạy trong trình duyệt; mạng chỉ dùng để tải mã PDF.js và bảng mã phông từ CDN.
// =====================================================================
import { toLines, dropRunning, toBlocks, textKind, toParts, pdfTitle } from './pdftext.js';

const BASE = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/', MAX_PX = 4.2e6, MAX_PAGES = 3000;
export const MAX_PDF = 60e6;
let libP = null;
const lib = () => (libP ??= import(BASE + 'legacy/build/pdf.min.mjs').then(l => { l.GlobalWorkerOptions.workerSrc = BASE + 'legacy/build/pdf.worker.min.mjs'; return l; }).catch(() => { libP = null; throw new Error('Chưa tải được bộ đọc PDF, kiểm tra kết nối rồi thử lại'); }));
async function load(u8) {
  const l = await lib(); if (u8.length > MAX_PDF) throw new Error('File PDF lớn hơn 60 MB, chưa mở được');
  const task = l.getDocument({ data: u8.slice(), isEvalSupported: false, enableXfa: false, cMapUrl: BASE + 'cmaps/', cMapPacked: true, standardFontDataUrl: BASE + 'standard_fonts/', maxImageSize: 40e6, verbosity: 0 });
  // PDF có mật khẩu: báo rõ, không hỏi mật khẩu trong game.
  let locked = false; task.onPassword = () => { locked = true; task.destroy(); };
  try { const d = await task.promise; if (d.numPages > MAX_PAGES) { d.destroy(); throw new Error(`PDF dài hơn ${MAX_PAGES} trang, chưa mở được`); } return d; }
  catch (e) { if (locked || e?.name === 'PasswordException') throw new Error('PDF có mật khẩu nên không mở được ở đây'); if (e?.name === 'InvalidPDFException' || e?.name === 'MissingPDFException' || e?.name === 'FormatError') throw new Error('File PDF bị hỏng'); throw e instanceof Error && /^(PDF|File|Chưa)/.test(e.message) ? e : new Error('File PDF bị hỏng hoặc chưa hỗ trợ'); }
}
const pageText = async (doc, n) => { const p = await doc.getPage(n), tc = await p.getTextContent(); p.cleanup(); return tc.items; };
async function outline(doc) {
  const out = []; const walk = async (list, depth) => { for (const o of list || []) { if (out.length > 800) return; let page = 0; try { const d = typeof o.dest === 'string' ? await doc.getDestination(o.dest) : o.dest; if (Array.isArray(d)) page = typeof d[0] === 'number' ? d[0] + 1 : (await doc.getPageIndex(d[0])) + 1; } catch {} const title = String(o.title || '').replace(/\s+/g, ' ').trim().slice(0, 160); if (page && title) out.push({ title, page, depth }); if (depth < 3) await walk(o.items, depth + 1); } };
  try { await walk(await doc.getOutline(), 0); } catch {} return out;
}
/** Kích thước vẽ một trang: vừa bề ngang × mức phóng × độ nét màn hình, không vượt trần điểm ảnh. */
const scaleFor = (vp, cssW, zoom, dpr) => { const s = cssW * zoom / vp.width * Math.min(dpr, 2); return Math.min(s, Math.sqrt(MAX_PX / (vp.width * vp.height))); };
async function draw(doc, n, cssW, zoom, dpr, hold) {
  const p = await doc.getPage(n), v1 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: scaleFor(v1, cssW, zoom, dpr) }), c = document.createElement('canvas');
  c.width = Math.max(1, Math.floor(v.width)); c.height = Math.max(1, Math.floor(v.height)); const t = p.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: v, annotationMode: 0, background: '#fff' }); if (hold) hold.task = t;
  await t.promise; p.cleanup(); return { c, ratio: v1.height / v1.width };
}
/** Thông tin để lưu: nhan đề, số trang, có lớp chữ không, bìa nhỏ. */
export async function pdfInfo(u8, fileName) {
  const doc = await load(u8);
  try {
    const md = await doc.getMetadata().catch(() => null), n = doc.numPages, pick = [...new Set([1, 2, 3, Math.ceil(n * .2), Math.ceil(n * .4), Math.ceil(n * .6), Math.ceil(n * .8), n].filter(x => x >= 1 && x <= n))], samples = [];
    for (const k of pick) try { samples.push((await pageText(doc, k)).map(i => i.str || '').join(' ')); } catch { samples.push(''); }
    let cover = null; try { const { c } = await draw(doc, 1, 180, 1, 1); cover = await new Promise(r => c.toBlob(r, 'image/jpeg', .8)); c.width = c.height = 0; } catch {}
    const author = String(md?.info?.Author || '').replace(/\s+/g, ' ').trim(); return { title: pdfTitle(md?.info?.Title, fileName), author: /^(admin|user|administrator|hp|dell|pc|windows|acer|asus|lenovo|.*\\.*|unknown)$/i.test(author) ? '' : author.slice(0, 120), pages: n, text: textKind(samples), cover };
  } finally { doc.destroy(); }
}
/** Tách chữ cả cuốn thành sách cùng cấu trúc Thư Hiên; pageOf[chương][khối] = trang PDF. */
async function docToBook(doc, meta, onStep, stopped) {
  {
    const pages = []; for (let n = 1; n <= doc.numPages; n++) { if (stopped()) return null; try { pages.push(toLines(await pageText(doc, n))); } catch { pages.push([]); } if (n % 8 === 0) { onStep?.(n, doc.numPages); await new Promise(r => setTimeout(r, 0)); } }
    const { blocks, pageOf } = toBlocks(dropRunning(pages)), parts = toParts(blocks, pageOf, await outline(doc), doc.numPages); if (!parts.length) throw new Error('Không tách được chữ từ PDF này');
    const seg = b => { const s = [0]; let a = 0; b.forEach((x, i) => { a += x[1].length; if (a >= 700 && i < b.length - 1) { s.push(i + 1); a = 0; } }); return s; };
    return { id: meta.id, title: meta.title, author: meta.author, local: true, pdfText: true, chapters: parts.map(p => ({ t: p.t, s: seg(p.b), b: p.b })), toc: parts.map((p, i) => ({ t: p.t, d: 0, c: i, b: 0 })), pageOf: parts.map(p => p.p) };
  }
}

/** Trình xem nguyên trang. host: { $, toast, esc, meta, pr, save(pr), onClose(), onText(page), night, setNight(v) } */
export async function openPdf(u8, host) {
  const { $, esc, meta, toast } = host, doc = await load(u8), total = doc.numPages, marks = new Set(String(host.pr?.marks || '').split(',').filter(Boolean).map(Number));
  let page = Math.min(total, Math.max(1, Number(host.pr?.p) || 1)), zoom = 1, night = !!host.night, seq = 0, hold = null, ahead = null, toc = null, panel = false, closed = false, saveT = 0;
  const el = document.createElement('div'); el.className = 'lib-rd pdf' + (night ? ' night dark' : ''); el.id = 'libReader'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Đọc PDF: ' + meta.title);
  el.innerHTML = `<div class="rd-bar"><button id="rdBack" aria-label="Về danh sách">←</button><div class="rd-title"><b>${esc(meta.title)}</b><small id="rdCh"></small></div><button id="pdToc" aria-label="Mục lục và đánh dấu">☰</button><button id="pdMark" aria-label="Đánh dấu trang">🔖</button><button id="pdNight" aria-label="Nền đêm">☾</button>${meta.text === 'ok' ? '<button id="pdText" aria-label="Đọc dạng chữ">Aa</button>' : ''}</div>
    <div class="pd-view" id="pdView"><div class="pd-page" id="pdPage"><p class="pd-wait">Đang vẽ trang…</p></div></div><div class="rd-hint" id="rdHint"></div>
    <div class="rd-bar bot"><button id="pdPrev" aria-label="Trang trước">◀</button><button id="pdOut" aria-label="Thu nhỏ">−</button><span class="rd-prog" id="rdProg"></span><button id="pdIn" aria-label="Phóng to">+</button><button id="pdNext" aria-label="Trang sau">▶</button></div>`;
  document.body.appendChild(el); const view = $('#pdView'), box = $('#pdPage'), width = () => Math.max(120, Math.min(view.clientWidth - 12, 980)), dpr = () => window.devicePixelRatio || 1;
  const free = c => { if (c) c.width = c.height = 0; };
  const save = () => { clearTimeout(saveT); host.save({ ...(host.pr || {}), p: page, pct: total > 1 ? Math.round((page - 1) / (total - 1) * 1000) / 1000 : 1, at: Date.now(), marks: [...marks].sort((a, b) => a - b).slice(0, 200).join(',') }); };
  const paint = () => { $('#rdProg').textContent = `Trang ${page}/${total}${zoom > 1 ? ` · ${Math.round(zoom * 100)}%` : ''}`; $('#pdMark').classList.toggle('on', marks.has(page)); $('#pdPrev').disabled = page <= 1; $('#pdNext').disabled = page >= total; const o = toc?.filter(x => x.page <= page).at(-1); $('#rdCh').textContent = o ? o.title : ''; };
  const hint = s => { const h = $('#rdHint'); h.textContent = s; h.classList.add('on'); clearTimeout(hint.t); hint.t = setTimeout(() => h.classList.remove('on'), 1400); };
  async function show(top = true) {
    const my = ++seq, n = page, z = zoom, w = width(); hold?.task?.cancel(); hold = {}; paint(); clearTimeout(saveT); saveT = setTimeout(save, 700);
    try {
      const hit = ahead && ahead.n === n && ahead.z === z && ahead.w === w ? ahead : null; if (ahead && !hit) { ahead.hold?.task?.cancel(); free(ahead.r?.c); ahead = null; }
      const r = hit ? hit.r || await hit.p : await draw(doc, n, w, z, dpr(), hold); if (hit) ahead = null;
      if (closed || my !== seq || !r) { free(r?.c); return; }
      const old = box.querySelector('canvas'); r.c.style.width = Math.round(w * z) + 'px'; r.c.style.height = Math.round(w * z * r.ratio) + 'px'; box.style.width = Math.round(w * z) + 'px'; box.style.transform = ''; box.replaceChildren(r.c); free(old); if (top) { view.scrollTop = 0; view.scrollLeft = (view.scrollWidth - view.clientWidth) / 2; }
      // Vẽ sẵn trang kế khi đang rảnh (chỉ ở mức phóng thường).
      if (n < total && z === 1) setTimeout(() => { if (closed || my !== seq || ahead) return; const a = { n: n + 1, z, w, hold: {} }; ahead = a; a.p = draw(doc, n + 1, w, z, dpr(), a.hold).then(x => { if (closed || ahead !== a) { free(x.c); return null; } return (a.r = x); }).catch(() => { if (ahead === a) ahead = null; return null; }); }, 250);
    } catch (e) { if (e?.name === 'RenderingCancelledException' || closed || my !== seq) return; box.innerHTML = '<p class="pd-wait">Trang này không vẽ được.</p>'; console.warn('pdf', e?.message); }
  }
  const go = n => { n = Math.min(total, Math.max(1, n)); if (n === page) { hint(n === total ? '🙏 Đã đến trang cuối' : 'Đang ở trang đầu'); return; } page = n; show(); };
  const setZoom = z => { z = Math.min(4, Math.max(1, Math.round(z * 100) / 100)); if (z === zoom) { box.style.transform = ''; return; } const cx = (view.scrollLeft + view.clientWidth / 2) / Math.max(1, view.scrollWidth), cy = (view.scrollTop + view.clientHeight / 2) / Math.max(1, view.scrollHeight); zoom = z; show(false).then(() => { view.scrollLeft = cx * view.scrollWidth - view.clientWidth / 2; view.scrollTop = cy * view.scrollHeight - view.clientHeight / 2; }); };
  async function togglePanel() {
    el.querySelector('.rd-panel')?.remove(); panel = !panel; if (!panel) return; const d = document.createElement('div'); d.className = 'rd-panel'; d.addEventListener('click', e => e.stopPropagation());
    const row = (t, p, dep = 0) => `<a href="#" data-p="${p}" style="padding-left:${6 + dep * 16}px">${esc(t)} <small style="opacity:.65">· trang ${p}</small></a>`;
    d.innerHTML = `<h4>Đến trang <button data-x aria-label="Đóng">✕</button></h4><div class="rd-row"><input type="range" id="pdGo" min="1" max="${total}" value="${page}" aria-label="Chọn trang"><b id="pdGoN" style="min-width:64px;text-align:right">${page}/${total}</b></div>
      <h4>🔖 Đánh dấu (${marks.size})</h4><div class="rd-toc">${[...marks].sort((a, b) => a - b).map(p => row('Trang ' + p, p)).join('') || '<p style="font-size:13px;opacity:.7">Chạm 🔖 để đánh dấu trang đang xem.</p>'}</div>${toc?.length ? `<h4 style="margin-top:16px">Mục lục</h4><div class="rd-toc">${toc.map(o => row(o.title, o.page, o.depth)).join('')}</div>` : ''}${meta.text === 'ok' ? '' : `<p style="font-size:12px;opacity:.75;margin:12px 0 0">${meta.text === 'font' ? 'PDF dùng phông chữ cũ nên chỉ xem được nguyên trang.' : 'PDF là bản chụp (không có lớp chữ) nên chỉ xem được nguyên trang.'}</p>`}`;
    el.appendChild(d); const r = d.querySelector('#pdGo'); r.oninput = () => { d.querySelector('#pdGoN').textContent = `${r.value}/${total}`; }; r.onchange = () => { togglePanel(); if (Number(r.value) !== page) go(Number(r.value)); };
    d.querySelector('[data-x]').onclick = togglePanel; d.querySelectorAll('[data-p]').forEach(a => a.onclick = e => { e.preventDefault(); togglePanel(); if (Number(a.dataset.p) !== page) go(Number(a.dataset.p)); });
  }
  const next = () => (panel ? togglePanel() : go(page + 1)), prev = () => (panel ? togglePanel() : go(page - 1));
  $('#rdBack').onclick = () => close(); $('#pdNext').onclick = next; $('#pdPrev').onclick = prev; $('#pdIn').onclick = () => setZoom(zoom * 1.35); $('#pdOut').onclick = () => setZoom(zoom / 1.35); $('#pdToc').onclick = togglePanel;
  $('#pdMark').onclick = () => { marks.has(page) ? marks.delete(page) : marks.add(page); toast(marks.has(page) ? '🔖 Đã đánh dấu trang này' : 'Đã bỏ đánh dấu'); paint(); save(); };
  $('#pdNight').onclick = () => { night = !night; el.classList.toggle('night', night); el.classList.toggle('dark', night); host.setNight(night); };
  if ($('#pdText')) $('#pdText').onclick = async () => { const b = $('#pdText'); b.disabled = true; await host.onText(page); if (!closed) b.disabled = false; };
  // Vuốt ngang lật trang (khi chưa phóng to); hai ngón phóng to; chạm kép phóng / thu; chạm lề lật trang.
  let t0 = null, pinch = 0, pz = 1, lastTap = 0, tapT = 0; const dist = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  view.addEventListener('touchstart', e => { if (e.touches.length === 2) { pinch = dist(e); pz = 1; t0 = null; } else if (e.touches.length === 1) t0 = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() }; }, { passive: true });
  view.addEventListener('touchmove', e => { if (pinch && e.touches.length === 2) { e.preventDefault(); pz = Math.min(4 / zoom, Math.max(1 / zoom, dist(e) / pinch)); box.style.transform = `scale(${pz})`; } }, { passive: false });
  view.addEventListener('touchend', e => { if (pinch) { if (e.touches.length < 2) { pinch = 0; setZoom(zoom * pz); t0 = null; lastTap = 0; } return; } if (!t0) return; const c = e.changedTouches[0], dx = c.clientX - t0.x, dy = c.clientY - t0.y; if (zoom === 1 && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4 && Date.now() - t0.t < 700) { lastTap = -1; dx < 0 ? next() : prev(); } t0 = null; }, { passive: true });
  view.addEventListener('click', e => { if (lastTap === -1) { lastTap = 0; return; } if (panel) { togglePanel(); return; } const now = Date.now(); if (now - lastTap < 320) { clearTimeout(tapT); lastTap = 0; setZoom(zoom > 1 ? 1 : 2); return; } lastTap = now; const r = view.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; clearTimeout(tapT); tapT = setTimeout(() => { if (closed || zoom > 1) return; if (x < .25) prev(); else if (x > .75) next(); else { el.classList.toggle('immersive'); } }, 330); });
  const key = e => { if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); panel ? togglePanel() : close(); return; } if (e.target.closest?.('input,textarea,select')) return; const k = { ArrowRight: next, PageDown: next, ' ': next, ArrowLeft: prev, PageUp: prev, '+': () => setZoom(zoom * 1.35), '=': () => setZoom(zoom * 1.35), '-': () => setZoom(zoom / 1.35) }[e.key]; if (k) { e.preventDefault(); e.stopImmediatePropagation(); k(); } };
  window.addEventListener('keydown', key, true); const vis = () => { if (document.visibilityState !== 'visible') save(); }; document.addEventListener('visibilitychange', vis);
  let rt = 0, lw = width(); const ro = new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { if (!closed && Math.abs(width() - lw) > 2) { lw = width(); show(false); } }, 160); }); ro.observe(view);
  function close(silent) { if (closed) return; save(); closed = true; clearTimeout(saveT); clearTimeout(tapT); clearTimeout(rt); ro.disconnect(); window.removeEventListener('keydown', key, true); document.removeEventListener('visibilitychange', vis); hold?.task?.cancel(); ahead?.hold?.task?.cancel(); free(ahead?.r?.c); free(box.querySelector('canvas')); el.remove(); doc.destroy(); host.onClose(!!silent); }
  show(); outline(doc).then(o => { if (!closed) { toc = o; paint(); } }); return { close, text: onStep => docToBook(doc, meta, onStep, () => closed) };
}
export const PDF_CSS = `
.lib-rd.pdf .rd-prog,.lib-rd.pdf .rd-bar.bot button{order:0}.lib-rd .pd-view{flex:1;overflow-x:auto;overflow-y:scroll;position:relative;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-x pan-y;background:#6b5f4d;min-height:0}.lib-rd.night .pd-view{background:#14110d}
.lib-rd .pd-page{margin:6px auto;transform-origin:50% 0;min-height:60px}.lib-rd .pd-page canvas{display:block;background:#fff;box-shadow:0 3px 14px #0006}.lib-rd.night .pd-page canvas{filter:invert(.9) hue-rotate(180deg)}
.lib-rd .pd-wait{color:#f6ead0;text-align:center;padding:40px 10px;font-size:14px}.lib-rd.night{--rd-bg:#1d1813;--rd-fg:#e9dbbd}.lib-rd button:disabled{opacity:.35}.lib-rd.pdf .rd-bar.bot{flex-wrap:nowrap}`;
