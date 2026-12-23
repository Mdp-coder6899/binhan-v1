// =====================================================================
// THƯ HIÊN BÌNH AN — thư viện đọc sách
// Danh mục: config/library.json (tools/build-library.mjs sinh từ EPUB). Toàn văn tải theo yêu cầu: books/<id>.json
// (chỉ sách đã xác nhận quyền; máy thử cục bộ --private-books mở cả sách chưa xác nhận).
// Trình đọc: lật từng trang (cột CSS) hoặc cuộn toàn chương; mục lục, đánh dấu, tiến độ (data.libRead, đồng bộ tài khoản);
// cài đặt nền / độ sáng vùng đọc / màu chữ / cỡ chữ / giãn dòng (data.libPrefs).
// Thưởng: đoạn đọc (mã nội dung cố định "<chương>-<đoạn>") đang chiếm phần lớn vùng đọc đủ ACTIONS.doc.min giây
// → máy chủ ghi nhận (library/start → library/claim). Bộ đếm dừng khi tab/app ở nền, mất tiêu điểm, mở bảng khác
// hoặc không thao tác quá 3 phút. Ngoại tuyến: đọc và lưu tiến độ bình thường, không tính búp sen.
// Sách trên máy bạn (js/mybooks.js): người đọc tự mở file EPUB / MOBI của mình; sách, tiến độ, đánh dấu ở lại trên máy, không tính búp sen.
// =====================================================================
import { ACTIONS } from './catalog.js';
import { createMyBooks } from './mybooks.js';

const THEMES = {
  giay: { name: 'Giấy vàng', h: 42, s: 58, l: 85, fg: '#2b2015', dark: false },
  kem: { name: 'Kem sáng', h: 40, s: 62, l: 92, fg: '#2a231a', dark: false },
  trang: { name: 'Trắng ngà', h: 45, s: 35, l: 97, fg: '#1c1915', dark: false },
  dem: { name: 'Nâu đêm', h: 28, s: 24, l: 13, fg: '#e9dbbd', dark: true }
};
const INKS = { auto: ['Theo nền', null], muc: ['Mực đen', '#17130f'], nau: ['Nâu sẫm', '#4a2e18'], cham: ['Xanh mực', '#1d2a3c'], nga: ['Ngà sáng', '#ecdfc4'], xam: ['Xám nhạt', '#cfc6b4'] };
// Không dùng Georgia: thiếu glyph chữ Việt có hai dấu (ấ, ế…) → trình duyệt ghép dấu lệch.
const FONTS = { serif: ['Chữ có chân', '"Noto Serif", "Times New Roman", Times, serif'], sans: ['Chữ không chân', 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'] };
const LH = [1.5, 1.7, 1.9, 2.1];
const DEF = { theme: 'giay', bright: 100, ink: 'auto', fs: 19, lh: 1.7, mode: 'page', font: 'serif' };
const IDLE_MS = 180000, GAP = 44;
const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

const CSS = `
.lib-top{display:flex;gap:6px;margin:4px 0 8px}.lib-top input{flex:1;min-width:0;border:1px solid var(--line);border-radius:12px;background:#0007;color:var(--ink);padding:10px 12px;font-size:14px}
.lib-chips{display:flex;gap:5px;overflow-x:auto;padding-bottom:4px;margin-bottom:6px;scrollbar-width:none}.lib-chips button{white-space:nowrap;border:1px solid var(--line);border-radius:99px;background:transparent;color:#cdbd98;padding:7px 11px;font-size:12px;min-height:36px}.lib-chips button.on{background:#916337;color:#fff0ce;border-color:#c99a5a}
.lib-list{display:flex;flex-direction:column;gap:8px}.lib-g{margin:12px 0 4px;font-size:13px;color:#f0d89c;display:flex;align-items:center;gap:6px}.lib-g i{width:10px;height:10px;border-radius:3px;display:inline-block}
.lib-card{display:grid;grid-template-columns:62px 1fr;gap:10px;border:1px solid #e5c98c30;border-radius:14px;padding:9px;background:#ffffff07}
.lib-cover{width:62px;height:88px;border-radius:6px 9px 9px 6px;overflow:hidden;position:relative;display:flex;flex-direction:column;justify-content:space-between;padding:6px 5px;box-shadow:inset 4px 0 0 #0003,0 3px 8px #0006;color:#fff6e0;font:600 9.5px/1.25 "Times New Roman",serif;text-align:center}
.lib-cover img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.lib-cover .ic{font-size:20px;line-height:1}.lib-cover .tt{display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
.lib-info{min-width:0;display:flex;flex-direction:column;gap:3px}.lib-info b{font:600 15px/1.3 "Times New Roman",serif;color:#f5d492}.lib-info small{font-size:11.5px;color:#bba987}.lib-info .meter{height:6px;margin:4px 0 2px}
.lib-acts{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px}.lib-acts .small-btn{min-height:38px;padding:6px 11px;font-size:12px}
.lib-lock{font-size:11px;color:#d9b98a;background:#ffffff0a;border-radius:8px;padding:5px 7px;line-height:1.4}
.lib-more{width:100%;margin-top:10px}
.lib-own{border:1px dashed #e6bd7066;border-radius:14px;padding:10px 12px;margin:0 0 8px;background:#ffffff06}.lib-own b{font:600 15px "Times New Roman",serif;color:#f5d492}.lib-own p{margin:3px 0 8px;font-size:12px;line-height:1.5;color:#cdbd98}.lib-own .small-btn{width:100%;min-height:42px}.lib-own.drop{border-color:#e6bd70;background:#e6bd7022}
.lib-rd{--rd-bg:#eedfbf;--rd-fg:#2b2015;--rd-chrome:rgba(70,45,15,.07);--rd-line:rgba(110,80,40,.28);position:fixed;inset:0;z-index:40;display:flex;flex-direction:column;background:var(--rd-bg);color:var(--rd-fg);
  padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);-webkit-text-size-adjust:100%;touch-action:manipulation}
.lib-rd.dark{--rd-chrome:rgba(255,240,210,.05);--rd-line:rgba(240,210,160,.22)}
.lib-rd .rd-bar{display:flex;align-items:center;gap:6px;padding:6px 8px;background:var(--rd-chrome);border-bottom:1px solid var(--rd-line);min-height:52px}
.lib-rd .rd-bar.bot{border-top:1px solid var(--rd-line);border-bottom:0;flex-wrap:wrap;justify-content:center}
.lib-rd button{font:inherit;color:inherit;background:transparent;border:1px solid var(--rd-line);border-radius:11px;min-width:44px;min-height:44px;padding:4px 10px;font-size:15px;cursor:pointer}
.lib-rd button:active{background:var(--rd-chrome)}.lib-rd button.on{background:var(--rd-line)}
.lib-rd .rd-title{flex:1;min-width:0;text-align:center;line-height:1.2}.lib-rd .rd-title b{display:block;font:600 14px "Times New Roman",serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lib-rd .rd-title small{font-size:11px;opacity:.7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
.lib-rd .rd-view{flex:1;position:relative;overflow:hidden;padding:18px 22px;width:100%;box-sizing:border-box;box-shadow:inset 0 0 46px rgba(120,80,20,.17)}
.lib-rd.dark .rd-view{box-shadow:inset 0 0 50px rgba(0,0,0,.45)}
.lib-rd .rd-col{flex:1;display:flex;min-height:0;width:100%;max-width:820px;margin:0 auto}
.lib-rd .rd-view.scroll{overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.lib-rd .rd-flow{position:relative;font-size:var(--rd-fs);line-height:var(--rd-lh);font-family:var(--rd-font);text-align:justify;hyphens:auto;overflow-wrap:break-word}
.lib-rd .rd-view.paged .rd-flow{column-fill:auto;will-change:transform;transition:transform .22s ease}
.lib-rd .rd-flow p{margin:0 0 .75em;text-indent:1.4em}.lib-rd .rd-flow .rb-h{font-weight:700;text-indent:0;text-align:center;font-size:1.08em;margin:1em 0 .7em;break-after:avoid}
.lib-rd .rd-flow .rb-q{text-indent:0;margin-left:1.2em;font-style:italic}.lib-rd .rd-flow .rb-l{text-indent:0;padding-left:1.2em;position:relative}.lib-rd .rd-flow .rb-l::before{content:'•';position:absolute;left:.3em}
.lib-rd .rd-flow h2.rd-ch{font:700 1.25em/1.35 "Times New Roman",serif;text-align:center;margin:.2em 0 1em;break-after:avoid}
.lib-rd .rd-flow .rd-end{text-align:center;text-indent:0;margin-top:1.4em;break-inside:avoid}
.lib-rd .rd-flow .rd-end button{font-size:14px}
.lib-rd .rd-flow mark.rd-mk{background:none;color:inherit;border-left:3px solid #c08a3a;padding-left:4px}
.lib-rd .rd-prog{font-size:12px;opacity:.85;min-width:0;flex:1;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lib-rd .rd-reward{width:100%;text-align:center;font-size:11.5px;opacity:.85;padding:2px 4px 0}
.lib-rd .rd-reward .ring{display:inline-block;width:52px;height:5px;border-radius:9px;background:var(--rd-line);vertical-align:middle;margin:0 4px;overflow:hidden}.lib-rd .rd-reward .ring i{display:block;height:100%;width:0;background:#c08a3a}
.lib-rd .rd-panel{position:absolute;z-index:3;left:0;right:0;bottom:0;max-height:78%;overflow:auto;background:var(--rd-bg);border-top:1px solid var(--rd-line);box-shadow:0 -10px 30px rgba(0,0,0,.25);padding:12px 14px calc(14px + env(safe-area-inset-bottom));border-radius:18px 18px 0 0}
.lib-rd .rd-panel h4{margin:6px 0 8px;font:600 15px "Times New Roman",serif;display:flex;justify-content:space-between;align-items:center}
.lib-rd .rd-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:6px 0 12px}.lib-rd .rd-row>span{font-size:12px;opacity:.75;min-width:78px}
.lib-rd .rd-row input[type=range]{flex:1;min-width:140px;accent-color:#b07a35;height:32px}
.lib-rd .rd-sw{display:inline-block;width:16px;height:16px;border-radius:50%;vertical-align:-3px;margin-right:4px;border:1px solid rgba(0,0,0,.25)}
.lib-rd .rd-toc a{display:block;padding:10px 6px;border-bottom:1px solid var(--rd-line);color:inherit;text-decoration:none;font-size:14px;line-height:1.35}.lib-rd .rd-toc a.cur{font-weight:700}
.lib-rd.immersive .rd-bar{display:none}
.lib-rd .rd-hint{position:absolute;z-index:2;left:50%;top:44%;transform:translate(-50%,-50%);background:rgba(0,0,0,.6);color:#fff;border-radius:12px;padding:10px 14px;font-size:12px;pointer-events:none;opacity:0;transition:opacity .4s}.lib-rd .rd-hint.on{opacity:1}
@media(max-width:420px){.lib-rd .rd-view{padding:14px 16px}.lib-rd button{padding:4px 8px}}
@media(max-height:500px){.lib-rd .rd-bar{min-height:44px;padding:3px 8px}.lib-rd .rd-title small{display:none}.lib-rd .rd-bar.bot{flex-wrap:nowrap}
  .lib-rd .rd-reward{width:auto;flex:1.3;order:2;padding:0 4px;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lib-rd #rdNext{order:3}.lib-rd .rd-prog{flex:1;order:1}.lib-rd .rd-view{padding:10px 22px}.lib-rd .rd-panel{max-height:92%}}
`;

export function initLibrary(ctx) {
  const { $, $$, showModal, toast, esc, data, save, Online } = ctx;
  let catalog = null, loadingCat = null, view = { q: '', g: 'all', all: false };
  const books = new Map(); // id → nội dung đã tải
  let rd = null;            // trạng thái trình đọc đang mở
  const mine = createMyBooks(), isMine = id => String(id).startsWith('may-');
  // Tiến độ đọc: sách Thư Hiên ở data.libRead (đồng bộ tài khoản); sách trên máy bạn chỉ lưu tại máy.
  let pdfOpen = null;       // trình xem PDF đang mở (js/pdfview.js)
  const getPr = id => (isMine(id) ? mine.progress(id) : reads()[id]);
  const setPr = (id, pr) => { if (isMine(id)) mine.setProgress(id, pr); else { reads()[id] = pr; save(); } };

  if (!document.getElementById('libCss')) { const s = document.createElement('style'); s.id = 'libCss'; s.textContent = CSS; document.head.appendChild(s); }
  const prefs = () => ({ ...DEF, ...(data.libPrefs && typeof data.libPrefs === 'object' ? data.libPrefs : {}) });
  const reads = () => (data.libRead && typeof data.libRead === 'object' ? data.libRead : (data.libRead = {}));
  const readable = b => !b.missing && (b.available || !!Online.config?.privateBooks);

  async function loadCatalog() {
    if (catalog) return catalog;
    loadingCat ??= fetch('config/library.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
    try { catalog = await loadingCat; } catch { loadingCat = null; throw new Error('Chưa tải được danh mục Thư Hiên, kiểm tra kết nối rồi thử lại'); }
    return catalog;
  }
  async function loadBook(id) {
    if (books.has(id)) return books.get(id);
    const r = await fetch(`books/${encodeURIComponent(id)}.json`, { cache: 'default' }).catch(() => null);
    if (!r || !r.ok) throw new Error(r && r.status === 404 ? 'Sách này chưa mở toàn văn' : 'Chưa tải được sách, kiểm tra kết nối rồi thử lại');
    const b = await r.json();
    books.set(id, b); return indexSegs(b);
  }
  function indexSegs(b) { const segBase = []; let n = 0; for (const c of b.chapters) { segBase.push(n); n += c.s.length; } b.segBase = segBase; b.segTotal = n; return b; }

  // ------------------------------------------------------------------ Danh sách
  const groupOf = id => catalog.groups.find(g => g.id === id) || { title: '', icon: '📖', color: '#8a6a3a' };
  function coverHtml(b) {
    const g = groupOf(b.group), img = b.cover && readable(b) ? `<img src="books/covers/${esc(b.cover)}" alt="" loading="lazy" onerror="this.remove()">` : '';
    return `<div class="lib-cover" style="background:linear-gradient(160deg,${g.color},#2a1c10)">${img}<span class="ic">${g.icon}</span><span class="tt">${esc(b.title)}</span><span></span></div>`;
  }
  function card(b) {
    const g = groupOf(b.group), pr = reads()[b.id], pct = pr ? Math.round((Number(pr.pct) || 0) * 100) : 0, ok = readable(b);
    const meta = [b.author, b.chapters ? `${b.chapters} chương` : '', b.minutes ? `~${b.minutes >= 60 ? Math.round(b.minutes / 60) + ' giờ' : b.minutes + ' phút'} đọc` : ''].filter(Boolean).join(' · ');
    return `<div class="lib-card">${coverHtml(b)}<div class="lib-info"><b>${esc(b.title)}</b><small>${esc(meta)}</small><span><span class="pill" style="background:${g.color}33">${g.icon} ${esc(g.title)}</span>${!b.available && ok ? ' <span class="pill dim">bản thử cục bộ</span>' : ''}</span>
      ${pr && ok ? `<div class="meter"><i style="width:${pct}%"></i></div><small>Đã đọc ${pct}%</small>` : ''}
      ${ok ? `<div class="lib-acts">${pr ? `<button class="small-btn primary" data-lb="${esc(b.id)}" data-from="resume">📖 Đọc tiếp</button>` : ''}<button class="small-btn ${pr ? '' : 'primary'}" data-lb="${esc(b.id)}" data-from="start">${pr ? '↺ Đọc từ đầu' : '📖 Đọc từ đầu'}</button></div>`
        : `<div class="lib-lock">🔒 ${b.missing ? 'Chưa có file sách' : 'Đang xác nhận quyền sử dụng · tạm chỉ hiện thông tin thư mục'}</div>`}</div></div>`;
  }
  function mineCard(m) {
    const isPdf = m.kind === 'pdf', pct = m.pr ? Math.round((Number(m.pr.pct) || 0) * 100) : 0, u = mine.coverUrl(m.id);
    return `<div class="lib-card"><div class="lib-cover" style="background:linear-gradient(160deg,#6b5a8a,#2a1c10)">${u ? `<img src="${esc(u)}" alt="" onerror="this.remove()">` : ''}<span class="ic">📱</span><span class="tt">${esc(m.title)}</span><span></span></div><div class="lib-info"><b>${esc(m.title)}</b><small>${esc([m.author, isPdf ? `PDF · ${m.pages} trang` : m.chapters + ' phần', isPdf ? (m.text === 'ok' ? 'có đọc dạng chữ' : 'xem nguyên trang') : '~' + (m.minutes >= 60 ? Math.round(m.minutes / 60) + ' giờ' : m.minutes + ' phút') + ' đọc'].filter(Boolean).join(' · '))}</small><span><span class="pill dim">📱 Trên máy bạn</span></span>
      ${m.pr ? `<div class="meter"><i style="width:${pct}%"></i></div><small>Đã đọc ${pct}%</small>` : ''}<div class="lib-acts">${m.pr ? `<button class="small-btn primary" data-lm="${esc(m.id)}" data-from="resume">📖 Đọc tiếp</button>` : ''}<button class="small-btn ${m.pr ? '' : 'primary'}" data-lm="${esc(m.id)}" data-from="start">${m.pr ? '↺ Đọc từ đầu' : '📖 Đọc từ đầu'}</button><button class="small-btn ghost" data-ld="${esc(m.id)}">Gỡ khỏi máy</button></div></div></div>`;
  }
  const ownBox = () => `<div class="lib-own" id="libOwn"><b>📂 Sách của bạn</b><p>Mở file EPUB, MOBI hoặc PDF có sẵn trong máy để đọc ở đây. Sách ở lại trên máy bạn, không gửi lên máy chủ và không tính búp sen.</p><button class="small-btn" id="libPick">Mở sách từ máy của bạn</button></div>`;
  function bindMine() {
    $$('#libList [data-lm]').forEach(x => x.onclick = () => openMine(x.dataset.lm, x.dataset.from));
    $$('#libList [data-ld]').forEach(x => x.onclick = async () => { if (x.dataset.sure !== '1') { x.dataset.sure = '1'; x.textContent = 'Chạm lần nữa để gỡ'; setTimeout(() => { x.dataset.sure = ''; x.textContent = 'Gỡ khỏi máy'; }, 3500); return; } await mine.remove(x.dataset.ld); toast('Đã gỡ sách khỏi Thư Hiên. File gốc của bạn vẫn còn'); renderList(); });
    const box = $('#libOwn'), pick = $('#libPick'); if (!box || !pick) return;
    pick.onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.accept = '.epub,.mobi,.prc,.pdf,application/pdf,application/epub+zip,application/x-mobipocket-ebook,application/octet-stream'; i.onchange = () => addFiles([...i.files]); i.click(); };
    box.ondragover = e => { e.preventDefault(); box.classList.add('drop'); }; box.ondragleave = () => box.classList.remove('drop');
    box.ondrop = e => { e.preventDefault(); box.classList.remove('drop'); addFiles([...e.dataTransfer.files]); };
  }
  async function addFiles(files) {
    if (!files.length) return; const ok = [], bad = []; let unsaved = false, dropped = 0;
    for (const f of files.slice(0, 60)) { toast(`📖 Đang mở ${f.name.slice(0, 40)}…`); await new Promise(r => setTimeout(r, 20)); try { const r = await mine.add(f); ok.push(r.meta); if (!r.saved) unsaved = true; if (r.dropped) dropped++; } catch (e) { bad.push(`${f.name.slice(0, 40)}: ${e.message}`); } }
    if (document.getElementById('libList')) { view.g = files.length > 1 ? 'mine' : view.g; renderList(); }
    if (files.length === 1 && ok.length && document.getElementById('libList')) openMine(ok[0].id, 'resume');
    toast(bad.length ? (ok.length ? `Đã mở ${ok.length} sách, ${bad.length} file chưa mở được. ` : '') + bad[0] : unsaved ? 'Trình duyệt không cho lưu: sách đọc được đến khi đóng trang' : dropped ? `Đã mở ${ok.length} sách, gỡ bớt ${dropped} sách lâu chưa đọc` : `Đã mở ${ok.length} sách`);
  }
  // PDF: xem nguyên trang; "Aa" tách chữ rồi đọc bằng trình đọc thường. Hai cách đọc dùng chung số trang đang đọc.
  async function openPdfBook(rec, from) {
    const meta = mine.all().find(m => m.id === rec.id); if (!meta) return; let V; try { toast('📖 Đang mở PDF…'); V = await import('./pdfview.js'); } catch { toast('Chưa tải được bộ đọc PDF, kiểm tra kết nối rồi thử lại'); return; }
    if (!document.getElementById('pdfCss')) { const s = document.createElement('style'); s.id = 'pdfCss'; s.textContent = V.PDF_CSS; document.head.appendChild(s); }
    const u8 = new Uint8Array(rec.data), pr0 = getPr(rec.id); if (from === 'start' && pr0) setPr(rec.id, { ...pr0, p: 1, pct: 0 });
    const view = async () => { closeReader(false); try { pdfOpen = await V.openPdf(u8, { $, toast, esc, meta, pr: getPr(rec.id), save: pr => setPr(rec.id, pr), night: !!prefs().pdfNight, setNight: v => { data.libPrefs = { ...prefs(), pdfNight: v }; save(); }, onClose: silent => { pdfOpen = null; if (!silent) renderList(); }, onText: text }); if (!document.getElementById('libList')) pdfOpen?.close(); } catch (e) { toast(e.message); } };
    const text = async page => {
      const cur = pdfOpen; if (!cur) return; toast('Đang tách chữ…'); let b; try { b = await cur.text((n, t) => toast(`Đang tách chữ… ${Math.round(n / t * 100)}%`)); } catch (e) { if (pdfOpen === cur) toast(e.message || 'Không tách được chữ từ PDF này'); return; }
      if (!b || pdfOpen !== cur || !document.getElementById('libList')) return; indexSegs(b); let at = { c: 0, b: 0 }; b.pageOf.forEach((ps, c) => ps.forEach((p, i) => { if (p <= page) at = { c, b: i }; })); const first = b.pageOf[at.c].findIndex(p => p === b.pageOf[at.c][at.b]); if (first >= 0) at.b = first;
      buildReader(b, at); rd.pages0 = meta.pages; const t = $('#rdMark'); if (t) t.hidden = true; const f = $('#rdFull'); if (f) { f.textContent = '📄'; f.setAttribute('aria-label', 'Xem nguyên trang'); f.onclick = () => view(); }
    };
    view();
  }
  async function openMine(id, from) { let b; try { b = await mine.get(id); if (b.kind === 'pdf') { openPdfBook(b, from); return; } indexSegs(b); } catch (e) { toast(e.message); return; } const pr = getPr(id); buildReader(b, from === 'resume' && pr ? { c: Number(pr.c) || 0, b: Number(pr.b) || 0 } : { c: 0, b: 0 }); }
  function renderList() {
    const el = $('#libList'); if (!el) return;
    const q = fold(view.q).trim(), R = reads();
    let list = catalog.books.filter(b => (view.g === 'all' || (view.g === 'reading' ? !!R[b.id] : b.group === view.g)) && (!q || fold(b.title + ' ' + b.author).includes(q)));
    $$('#libChips [data-g]').forEach(x => x.classList.toggle('on', x.dataset.g === view.g));
    const own = mine.all().filter(m => (view.g === 'all' || view.g === 'mine' || (view.g === 'reading' && m.pr)) && (!q || fold(m.title + ' ' + m.author).includes(q)));
    if (view.g === 'mine') { el.innerHTML = ownBox() + (own.map(mineCard).join('') || `<p class="note">${q ? 'Không tìm thấy sách phù hợp.' : 'Chưa có sách nào trên máy này.'}</p>`); bindMine(); return; }
    if (!list.length && !own.length) { el.innerHTML = `<p class="note">${view.g === 'reading' ? 'Chưa có sách đang đọc.' : 'Không tìm thấy sách phù hợp.'}</p>`; return; }
    // Mặc định (không tìm, nhóm "Tất cả", chưa bấm hiển thị toàn bộ): sách đang đọc + 2 cuốn đầu mỗi nhóm.
    const compact = view.g === 'all' && !q && !view.all;
    let html = '';
    if (view.g === 'reading') { html = own.map(mineCard).join(''); list.sort((a, b) => (Number(R[b.id]?.at) || 0) - (Number(R[a.id]?.at) || 0)); html += list.map(card).join(''); }
    else {
      if (view.g === 'all') { if (!q) html += ownBox(); if (own.length) html += `<div class="lib-g">📱 Trên máy bạn <small style="color:#9d8a68">· ${own.length}</small></div>${(compact ? own.slice(0, 2) : own).map(mineCard).join('')}`; }
      if (compact) { const cur = list.filter(b => R[b.id]).sort((a, b) => (Number(R[b.id]?.at) || 0) - (Number(R[a.id]?.at) || 0)).slice(0, 3); if (cur.length) html += `<div class="lib-g">📖 Đang đọc</div>${cur.map(card).join('')}`; }
      for (const g of catalog.groups) { let gl = list.filter(b => b.group === g.id); if (!gl.length) continue; const total = gl.length; if (compact) gl = gl.slice(0, 2);
        html += `<div class="lib-g"><i style="background:${g.color}"></i>${g.icon} ${esc(g.title)} <small style="color:#9d8a68">· ${total}</small></div>${gl.map(card).join('')}`; }
      if (compact) html += `<button class="main-btn lib-more" id="libAll">📚 Hiển thị toàn bộ sách (${catalog.books.length})</button>`;
    }
    el.innerHTML = html;
    $$('#libList [data-lb]').forEach(x => x.onclick = () => openBook(x.dataset.lb, x.dataset.from));
    bindMine();
    const all = $('#libAll'); if (all) all.onclick = () => { view.all = true; renderList(); };
  }
  async function open() {
    try { await loadCatalog(); } catch (e) { toast(e.message); return; }
    await mine.load();
    const A = ACTIONS.doc, pub = catalog.books.filter(b => readable(b)).length;
    showModal('📚 Thư Hiên Bình An', `<p class="note" style="margin-top:0">Góc đọc yên tĩnh bên Chính điện. ${pub ? `Mỗi đoạn mới đọc đủ ${A.min} giây: +${A.base} 🪷 · tối đa ${A.base * A.daily} búp sen/ngày.` : 'Các đầu sách đang được xác nhận quyền sử dụng trước khi mở toàn văn.'}</p>
      <div class="lib-top"><input id="libQ" type="search" placeholder="🔍 Tìm nhan đề, tác giả…" value="${esc(view.q)}" aria-label="Tìm sách"></div>
      <div class="lib-chips" id="libChips"><button data-g="all">Tất cả</button><button data-g="reading">📖 Đang đọc</button><button data-g="mine">📱 Trên máy bạn</button>${catalog.groups.map(g => `<button data-g="${esc(g.id)}">${g.icon} ${esc(g.title)}</button>`).join('')}</div>
      <div class="lib-list" id="libList"></div>`, { sheet: true });
    ctx.setCleanup(() => closeReader(true));
    $('#libQ').oninput = e => { view.q = e.target.value; renderList(); };
    $$('#libChips [data-g]').forEach(x => x.onclick = () => { view.g = x.dataset.g; view.all = view.g !== 'all'; renderList(); });
    renderList();
  }

  // ------------------------------------------------------------------ Trình đọc
  async function openBook(id, from = 'resume') {
    const meta = catalog?.books.find(b => b.id === id); if (!meta || !readable(meta)) { toast('Sách này chưa mở toàn văn'); return; }
    let b; try { toast('📖 Đang mở sách…'); b = await loadBook(id); } catch (e) { toast(e.message); return; }
    const pr = reads()[id], start = from === 'resume' && pr ? { c: Number(pr.c) || 0, b: Number(pr.b) || 0 } : { c: 0, b: 0 };
    buildReader(b, start);
  }

  function buildReader(book, start) {
    closeReader(false);
    const el = document.createElement('div'); el.className = 'lib-rd'; el.id = 'libReader'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Đọc sách: ' + book.title);
    el.innerHTML = `<div class="rd-bar"><button id="rdBack" aria-label="Về danh sách">←</button><div class="rd-title"><b>${esc(book.title)}</b><small id="rdCh"></small></div>
        <button id="rdToc" aria-label="Mục lục và đánh dấu">☰</button><button id="rdMark" aria-label="Đánh dấu trang">🔖</button><button id="rdSet" aria-label="Cài đặt trang đọc">Aa</button><button id="rdFull" aria-label="Toàn màn hình">⛶</button></div>
      <div class="rd-col"><div class="rd-view" id="rdView"><div class="rd-flow" id="rdFlow"></div></div></div><div class="rd-hint" id="rdHint"></div>
      <div class="rd-bar bot"><button id="rdPrev" aria-label="Trang trước">◀</button><span class="rd-prog" id="rdProg"></span><button id="rdNext" aria-label="Trang sau">▶</button><div class="rd-reward" id="rdReward"></div></div>`;
    document.body.appendChild(el);
    rd = { book, el, c: -1, page: 0, pages: 1, W: 0, H: 0, mode: prefs().mode, panel: null, pos: start, saveT: 0, ro: null, timer: 0, winFocus: true, lastInput: Date.now(),
      rw: { live: false, per: ACTIONS.doc.base, min: ACTIONS.doc.min, daily: ACTIONS.doc.daily, today: 0, rewarded: new Set(), capped: false, seg: null, acc: 0, started: false, pending: false, msg: '' } };
    applyPrefs();
    const v = $('#rdView');
    $('#rdBack').onclick = () => closeReader(false);
    $('#rdPrev').onclick = () => turn(-1); $('#rdNext').onclick = () => turn(1);
    $('#rdToc').onclick = () => togglePanel('toc'); $('#rdSet').onclick = () => togglePanel('set');
    $('#rdMark').onclick = toggleMark; $('#rdFull').onclick = toggleFull;
    // Chạm: lề trái / phải lật trang (chế độ trang), giữa ẩn / hiện thanh công cụ. Vuốt ngang lật trang.
    let tx = 0, ty = 0, tt = 0, swiped = false;
    v.addEventListener('touchstart', e => { const t = e.touches[0]; tx = t.clientX; ty = t.clientY; tt = Date.now(); swiped = false; }, { passive: true });
    v.addEventListener('touchend', e => { const t = e.changedTouches[0], dx = t.clientX - tx, dy = t.clientY - ty;
      if (rd.mode === 'page' && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4 && Date.now() - tt < 700) { swiped = true; turn(dx < 0 ? 1 : -1); } }, { passive: true });
    v.addEventListener('click', e => {
      if (swiped) { swiped = false; return; } if (e.target.closest('button,a')) return; if (rd.panel) { togglePanel(null); return; }
      const sel = window.getSelection && String(window.getSelection()); if (sel) return;
      const r = v.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
      if (rd.mode === 'page' && x < .28) turn(-1); else if (rd.mode === 'page' && x > .72) turn(1); else el.classList.toggle('immersive'), relayout();
    });
    v.addEventListener('scroll', () => { if (rd.mode === 'scroll') { rd.lastInput = Date.now(); schedSave(); paintProg(); } }, { passive: true });
    for (const ev of ['pointerdown', 'wheel', 'touchstart']) el.addEventListener(ev, () => { rd && (rd.lastInput = Date.now()); }, { passive: true });
    rd.key = e => { if (!rd) return; rd.lastInput = Date.now();
      if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); rd.panel ? togglePanel(null) : closeReader(false); return; }
      if (e.target.closest?.('input,textarea,select')) return;
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); turn(1); }
      else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); turn(-1); } };
    window.addEventListener('keydown', rd.key, true);
    rd.vis = () => { if (document.visibilityState !== 'visible') saveNow(); };
    rd.blur = () => { if (rd) rd.winFocus = false; }; rd.focus = () => { if (rd) { rd.winFocus = true; rd.lastInput = Date.now(); } };
    document.addEventListener('visibilitychange', rd.vis); window.addEventListener('blur', rd.blur); window.addEventListener('focus', rd.focus);
    let rt = 0; rd.ro = new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => rd && relayout(), 120); }); rd.ro.observe(v);
    showChapter(start.c, { b: start.b });
    startRewards();
  }

  function closeReader(fromModal) {
    if (pdfOpen) { const p = pdfOpen; pdfOpen = null; p.close(true); }
    if (!rd) return;
    saveNow(); clearInterval(rd.timer); rd.ro?.disconnect();
    window.removeEventListener('keydown', rd.key, true); document.removeEventListener('visibilitychange', rd.vis); window.removeEventListener('blur', rd.blur); window.removeEventListener('focus', rd.focus);
    if (document.fullscreenElement === rd.el) document.exitFullscreen?.().catch(() => {});
    rd.el.remove(); rd = null;
    if (!fromModal) renderList();
  }

  function applyPrefs() {
    const p = prefs(), T = THEMES[p.theme] || THEMES.giay, k = Math.max(.6, Math.min(1.15, (Number(p.bright) || 100) / 100));
    const L = Math.max(4, Math.min(99, T.dark ? T.l * k : T.l + (k - 1) * (T.l > 90 ? 30 : 45)));
    const el = rd.el, ink = INKS[p.ink]?.[1] || T.fg;
    el.classList.toggle('dark', T.dark);
    el.style.setProperty('--rd-bg', `hsl(${T.h} ${T.s}% ${L.toFixed(1)}%)`); el.style.setProperty('--rd-fg', ink);
    el.style.setProperty('--rd-fs', (Number(p.fs) || 19) + 'px'); el.style.setProperty('--rd-lh', String(p.lh || 1.7)); el.style.setProperty('--rd-font', (FONTS[p.font] || FONTS.serif)[1]);
    rd.mode = p.mode === 'scroll' ? 'scroll' : 'page';
    const v = $('#rdView'); v.classList.toggle('paged', rd.mode === 'page'); v.classList.toggle('scroll', rd.mode === 'scroll');
    $('#rdPrev').hidden = $('#rdNext').hidden = false;
  }
  function setPref(k, val) { const pos = topBlock(); data.libPrefs = { ...prefs(), [k]: val }; save(); applyPrefs(); relayout(pos); if (rd.panel === 'set') renderPanel(); }

  // Hiển thị một chương; vị trí: { b } (khối) hoặc { last: true } (trang cuối).
  function showChapter(c, at = {}) {
    const B = rd.book; c = Math.max(0, Math.min(B.chapters.length - 1, c)); rd.c = c;
    const ch = B.chapters[c], segOf = i => { let k = 0; while (k + 1 < ch.s.length && ch.s[k + 1] <= i) k++; return k; };
    const marks = markSet(), first = ch.b[0], plain = s => s.replace(/<[^>]+>/g, '').trim();
    const head = first && first[0] === 'h' && fold(plain(first[1])) === fold(ch.t) ? '' : `<h2 class="rd-ch">${esc(ch.t)}</h2>`;
    $('#rdFlow').innerHTML = head + ch.b.map(([t, h], i) => `<p class="rb rb-${t}" data-b="${i}" data-s="${segOf(i)}">${marks.has(`${c}.${i}`) ? '<mark class="rd-mk"></mark>' : ''}${h}</p>`).join('')
      + `<p class="rd-end">${c < B.chapters.length - 1 ? `<button data-go="next">Chương tiếp ▶</button>` : '🙏 Hết sách'}</p>`;
    $('#rdFlow').querySelectorAll('[data-go]').forEach(x => x.onclick = () => showChapter(rd.c + 1, { b: 0 }));
    $('#rdCh').textContent = `${ch.t} · ${c + 1}/${B.chapters.length}`;
    relayout(at.last ? { last: true } : { c, b: at.b || 0 });
    if (rd.mode === 'scroll' && !at.b && !at.last) $('#rdView').scrollTop = 0;
  }

  function relayout(pos) {
    if (!rd) return; pos ??= topBlock();
    const v = $('#rdView'), f = $('#rdFlow'), cs = getComputedStyle(v);
    const W = v.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), H = v.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    rd.W = W; rd.H = H;
    if (rd.mode === 'page') {
      Object.assign(f.style, { width: W + 'px', height: H + 'px', columnWidth: W + 'px', columnGap: GAP + 'px', transition: 'none' });
      v.scrollTop = 0; rd.pages = Math.max(1, Math.round((f.scrollWidth + GAP) / (W + GAP)));
      rd.page = pos.last ? rd.pages - 1 : pageOf(pos.b);
      setPage(rd.page, false);
    } else {
      Object.assign(f.style, { width: '', height: '', columnWidth: '', columnGap: '', transform: '', transition: '' });
      if (pos.last) v.scrollTop = v.scrollHeight; else if (pos.b) { const e = f.querySelector(`[data-b="${pos.b}"]`); if (e) v.scrollTop += e.getBoundingClientRect().top - v.getBoundingClientRect().top - 12; }
    }
    paintProg();
  }
  const pageOf = b => { const f = $('#rdFlow'), e = f.querySelector(`[data-b="${b}"]`); if (!e) return 0; const fr = f.getBoundingClientRect(), r = e.getClientRects()[0] || e.getBoundingClientRect(); return Math.max(0, Math.min(rd.pages - 1, Math.floor((r.left - fr.left + 2) / (rd.W + GAP)))); };
  function setPage(p, anim = true) { rd.page = Math.max(0, Math.min(rd.pages - 1, p)); const f = $('#rdFlow'); f.style.transition = anim ? '' : 'none'; f.style.transform = `translateX(${-rd.page * (rd.W + GAP)}px)`; paintProg(); schedSave(); }
  function turn(d) {
    if (!rd) return; rd.lastInput = Date.now(); if (rd.panel) togglePanel(null);
    const last = rd.book.chapters.length - 1;
    if (rd.mode === 'page') {
      if (rd.page + d >= 0 && rd.page + d < rd.pages) setPage(rd.page + d);
      else if (d > 0 && rd.c < last) showChapter(rd.c + 1, { b: 0 }); else if (d < 0 && rd.c > 0) showChapter(rd.c - 1, { last: true });
      else hint(d > 0 ? '🙏 Đã đến cuối sách' : 'Đang ở trang đầu');
    } else {
      const v = $('#rdView'), atEnd = v.scrollTop + v.clientHeight >= v.scrollHeight - 4, atTop = v.scrollTop <= 2;
      if (d > 0 && atEnd) { if (rd.c < last) showChapter(rd.c + 1, { b: 0 }); else hint('🙏 Đã đến cuối sách'); }
      else if (d < 0 && atTop) { if (rd.c > 0) showChapter(rd.c - 1, { last: true }); else hint('Đang ở đầu sách'); }
      else v.scrollBy({ top: d * v.clientHeight * .88, behavior: 'smooth' });
    }
  }
  function hint(s) { const h = $('#rdHint'); if (!h) return; h.textContent = s; h.classList.add('on'); clearTimeout(hint.t); hint.t = setTimeout(() => h.classList.remove('on'), 1400); }

  // Khối đầu tiên đang thấy (giữ vị trí khi đổi cỡ chữ / chế độ / xoay máy).
  function topBlock() {
    if (!rd || rd.c < 0) return rd?.pos || { c: 0, b: 0 };
    // Ưu tiên khối BẮT ĐẦU trong vùng đọc (đổi cỡ chữ nhiều lần không bị lùi dần về đoạn dài phía trước);
    // trang chỉ chứa phần giữa một đoạn rất dài thì lấy đoạn đó.
    const v = $('#rdView'), vr = v.getBoundingClientRect(), els = $('#rdFlow').querySelectorAll('[data-b]');
    const inView = r => r.right > vr.left + 4 && r.left < vr.right - 4 && r.bottom > vr.top + 8 && r.top < vr.bottom - 8;
    let span = null;
    // rs[0]: mảnh đầu của đoạn (chế độ trang: mỗi cột một mảnh; chế độ cuộn: cả khối) → "bắt đầu trong vùng đọc" khi đỉnh của nó nằm trong vùng.
    for (const e of els) { const rs = e.getClientRects(); if (!rs.length) continue; if (inView(rs[0]) && rs[0].top >= vr.top - 4) return { c: rd.c, b: Number(e.dataset.b) }; if (span === null && [...rs].some(inView)) span = Number(e.dataset.b); }
    return { c: rd.c, b: span ?? 0 };
  }
  // Đoạn đọc chiếm nhiều diện tích nhìn thấy nhất (≥ 20% vùng đọc) — dùng cho bộ đếm thưởng.
  function dominantSeg() {
    const v = $('#rdView'), vr = v.getBoundingClientRect(), area = {}, va = vr.width * vr.height;
    for (const e of $('#rdFlow').querySelectorAll('[data-s]')) for (const r of e.getClientRects()) {
      const w = Math.min(r.right, vr.right) - Math.max(r.left, vr.left), h = Math.min(r.bottom, vr.bottom) - Math.max(r.top, vr.top);
      if (w > 0 && h > 0) area[e.dataset.s] = (area[e.dataset.s] || 0) + w * h;
    }
    let best = null, ba = 0; for (const [s, a] of Object.entries(area)) if (a > ba) { ba = a; best = s; }
    return best !== null && ba >= va * .2 ? `${rd.c}-${best}` : null;
  }
  function pctNow() { const B = rd.book, ch = B.chapters[rd.c], p = topBlock(); let k = 0; while (k + 1 < ch.s.length && ch.s[k + 1] <= p.b) k++; return Math.min(1, (B.segBase[rd.c] + k + (rd.mode === 'page' && rd.page === rd.pages - 1 ? 1 : 0)) / Math.max(1, B.segTotal)); }
  function paintProg() {
    if (!rd) return; const pct = Math.round(pctNow() * 100), B = rd.book;
    $('#rdProg').textContent = rd.mode === 'page' ? `Trang ${rd.page + 1}/${rd.pages} · Chương ${rd.c + 1}/${B.chapters.length} · ${pct}%` : `Chương ${rd.c + 1}/${B.chapters.length} · ${pct}%`;
    const p = topBlock(); if (rd.book.pdfText) { $('#rdProg').textContent += ` · trang PDF ${B.pageOf[p.c]?.[p.b] || 1}`; return; } $('#rdMark').classList.toggle('on', markSet().has(`${p.c}.${p.b}`));
  }
  function schedSave() { if (!rd) return; clearTimeout(rd.saveT); rd.saveT = setTimeout(saveNow, 700); }
  function saveNow() {
    if (!rd || rd.c < 0) return; clearTimeout(rd.saveT);
    const p = topBlock(), R = reads(), old = getPr(rd.book.id) || {};
    if (rd.book.pdfText) { const pg = rd.book.pageOf[p.c]?.[p.b] || 1, n = rd.pages0 || pg; setPr(rd.book.id, { ...old, p: pg, pct: n > 1 ? Math.round((pg - 1) / (n - 1) * 1000) / 1000 : 1, at: Date.now() }); return; }
    setPr(rd.book.id, { ...old, c: p.c, b: p.b, pct: Math.round(pctNow() * 1000) / 1000, at: Date.now() });
    if (rd.book.local) return;
    // Giữ tối đa 60 sách gần nhất
    const ids = Object.keys(R); if (ids.length > 60) ids.sort((a, b) => (R[a].at || 0) - (R[b].at || 0)).slice(0, ids.length - 60).forEach(k => delete R[k]);
    save();
  }

  // ------------------------------------------------------------------ Đánh dấu, mục lục, cài đặt
  const markSet = () => new Set(rd?.book.pdfText ? [] : String((rd && getPr(rd.book.id)?.marks) || '').split(',').filter(Boolean));
  function toggleMark() {
    const p = topBlock(), k = `${p.c}.${p.b}`, s = markSet(); s.has(k) ? s.delete(k) : s.add(k);
    setPr(rd.book.id, { ...(getPr(rd.book.id) || {}), marks: [...s].slice(-60).join(',') });
    const e = $('#rdFlow').querySelector(`[data-b="${p.b}"]`); if (e) { const m = e.querySelector('.rd-mk'); if (s.has(k) && !m) e.insertAdjacentHTML('afterbegin', '<mark class="rd-mk"></mark>'); if (!s.has(k) && m) m.remove(); }
    toast(s.has(k) ? '🔖 Đã đánh dấu trang này' : 'Đã bỏ đánh dấu'); paintProg(); if (rd.panel === 'toc') renderPanel();
  }
  function toggleFull() {
    const el = rd.el, fs = document.fullscreenElement || document.webkitFullscreenElement;
    if (fs) { (document.exitFullscreen || document.webkitExitFullscreen)?.call(document); el.classList.remove('immersive'); }
    else { const req = el.requestFullscreen || el.webkitRequestFullscreen; if (req) Promise.resolve(req.call(el)).catch(() => {}); el.classList.add('immersive'); hint('Chạm giữa trang để hiện lại thanh công cụ'); }
    setTimeout(() => relayout(), 250);
  }
  function togglePanel(k) {
    $('#libReader .rd-panel')?.remove(); $('#rdToc').classList.toggle('on', k === 'toc' && rd.panel !== 'toc'); $('#rdSet').classList.toggle('on', k === 'set' && rd.panel !== 'set');
    rd.panel = k && rd.panel !== k ? k : null; if (rd.panel) renderPanel();
  }
  function renderPanel() {
    $('#libReader .rd-panel')?.remove(); const B = rd.book, p = prefs();
    const d = document.createElement('div'); d.className = 'rd-panel'; d.addEventListener('click', e => e.stopPropagation());
    if (rd.panel === 'toc') {
      const plain = h => h.replace(/<br>/g, ' ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
      const marks = [...markSet()].map(k => k.split('.').map(Number)).filter(([c, b]) => B.chapters[c]?.b[b]).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
      d.innerHTML = `<h4>Mục lục <button data-x aria-label="Đóng">✕</button></h4><div class="rd-toc">${B.toc.map(t => `<a href="#" data-c="${t.c}" data-b="${t.b}" class="${t.c === rd.c ? 'cur' : ''}" style="padding-left:${6 + t.d * 16}px">${esc(t.t)}</a>`).join('')}</div>
        <h4 style="margin-top:16px">🔖 Đánh dấu (${marks.length})</h4><div class="rd-toc">${marks.length ? marks.map(([c, b]) => `<a href="#" data-c="${c}" data-b="${b}"><small style="opacity:.7">${esc(B.chapters[c].t)}</small><br>${esc(plain(B.chapters[c].b[b][1]).slice(0, 90))}…</a>`).join('') : '<p style="font-size:13px;opacity:.7">Chạm 🔖 trên thanh công cụ để đánh dấu trang đang đọc.</p>'}</div>`;
      d.querySelectorAll('a[data-c]').forEach(a => a.onclick = e => { e.preventDefault(); togglePanel(null); const c = Number(a.dataset.c), b = Number(a.dataset.b); c === rd.c ? relayout({ c, b }) : showChapter(c, { b }); schedSave(); });
    } else {
      const btn = (k, v, label, extra = '') => `<button data-k="${k}" data-v="${v}" class="${String(p[k]) === String(v) ? 'on' : ''}" ${extra}>${label}</button>`;
      d.innerHTML = `<h4>Trang đọc <button data-x aria-label="Đóng">✕</button></h4>
        <div class="rd-row"><span>Cỡ chữ</span><button data-fs="-1" aria-label="Chữ nhỏ hơn">A−</button><b style="min-width:44px;text-align:center">${p.fs}px</b><button data-fs="1" aria-label="Chữ lớn hơn">A+</button></div>
        <div class="rd-row"><span>Giãn dòng</span>${LH.map(v => btn('lh', v, v.toFixed(1))).join('')}</div>
        <div class="rd-row"><span>Cách đọc</span>${btn('mode', 'page', '📖 Lật trang')}${btn('mode', 'scroll', '📜 Cuộn')}</div>
        <div class="rd-row"><span>Nền trang</span>${Object.entries(THEMES).map(([k, T]) => btn('theme', k, `<i class="rd-sw" style="background:hsl(${T.h} ${T.s}% ${T.l}%)"></i>${T.name}`)).join('')}</div>
        <div class="rd-row"><span>Độ sáng nền</span><input type="range" id="rdBright" min="60" max="115" step="1" value="${p.bright}" aria-label="Độ sáng vùng đọc"><b style="min-width:40px">${p.bright}%</b></div>
        <div class="rd-row"><span>Màu chữ</span>${Object.entries(INKS).map(([k, [n, c]]) => btn('ink', k, `${c ? `<i class="rd-sw" style="background:${c}"></i>` : ''}${n}`)).join('')}</div>
        <div class="rd-row"><span>Kiểu chữ</span>${Object.entries(FONTS).map(([k, [n]]) => btn('font', k, n)).join('')}</div>
        <p style="font-size:11.5px;opacity:.7;margin:4px 0 0">Độ sáng chỉ chỉnh nền vùng đọc trong ứng dụng; độ sáng màn hình điện thoại chỉnh trong cài đặt máy. Cài đặt được lưu theo ${Online.live ? 'tài khoản' : 'thiết bị'}.</p>`;
      d.querySelectorAll('[data-k]').forEach(x => x.onclick = () => { const k = x.dataset.k, v = k === 'lh' ? Number(x.dataset.v) : x.dataset.v; setPref(k, v); });
      d.querySelectorAll('[data-fs]').forEach(x => x.onclick = () => setPref('fs', Math.max(14, Math.min(32, (Number(p.fs) || 19) + Number(x.dataset.fs)))));
      const br = d.querySelector('#rdBright'); br.oninput = () => { data.libPrefs = { ...prefs(), bright: Number(br.value) }; applyPrefs(); br.nextElementSibling.textContent = br.value + '%'; }; br.onchange = () => save();
    }
    d.querySelector('[data-x]').onclick = () => togglePanel(null);
    rd.el.appendChild(d);
  }

  // ------------------------------------------------------------------ Thưởng đọc
  async function startRewards() {
    const R = rd.rw, book = rd.book.id;
    if (rd.book.local) R.msg = '📱 Sách trên máy bạn · lưu tiến độ tại máy này, không tính búp sen';
    else if (Online.live) {
      try { const r = await Online.api('library/progress?book=' + encodeURIComponent(book)); if (!rd || rd.book.id !== book) return;
        Object.assign(R, { live: true, per: r.per, min: r.min, daily: r.daily, today: r.today, rewarded: new Set(r.rewarded), capped: r.today >= r.daily }); }
      catch (e) { R.msg = e.status === 404 ? 'Sách này chưa tính búp sen trên máy chủ' : 'Mất kết nối máy chủ · đọc vẫn lưu tiến độ, chưa tính búp sen'; }
    } else R.msg = 'Đọc ngoài cộng đồng / ngoại tuyến: lưu tiến độ, không tính búp sen';
    let last = performance.now();
    rd.timer = setInterval(() => { const now = performance.now(), dt = Math.min(1.5, (now - last) / 1000); last = now; tick(dt); }, 1000);
    tick(0);
  }
  const counting = () => rd && !rd.panel && rd.winFocus && document.visibilityState === 'visible' && Date.now() - rd.lastInput < IDLE_MS && document.getElementById('libReader') && $('#modalWrap')?.classList.contains('open');
  function tick(dt) {
    if (!rd) return; const R = rd.rw, out = $('#rdReward'); if (!out) return;
    if (!R.live) { out.textContent = R.msg || ''; return; }
    const seg = dominantSeg();
    if (seg !== R.seg) { R.seg = seg; R.acc = 0; R.started = false; R.pending = false; }
    const free = seg && !R.rewarded.has(seg) && !R.capped, run = counting();
    if (free && run) {
      R.acc += dt;
      if (!R.started && !R.pending && R.acc >= 1.5) serverStart(seg);
      else if (R.started && !R.pending && R.acc >= R.min + .6) serverClaim(seg);
    }
    const base = `🪷 Đủ ${R.min} giây ở đoạn mới: +${R.per} sen · hôm nay ${R.today}/${R.daily} đoạn (tối đa ${R.per * R.daily} sen)`;
    if (R.capped) out.textContent = `🪷 Hôm nay đã nhận đủ ${R.per * R.daily} búp sen từ đọc sách · đọc tiếp vẫn lưu tiến độ`;
    else if (!seg) out.textContent = base;
    else if (R.rewarded.has(seg)) out.textContent = '✓ Đoạn này đã nhận búp sen · ' + `hôm nay ${R.today}/${R.daily} đoạn`;
    else if (!run) out.textContent = '⏸ Tạm dừng đếm (ứng dụng ở nền, đang mở bảng khác hoặc lâu không thao tác)';
    else { const left = Math.max(0, Math.ceil(R.min - (R.started ? R.acc : 0))), pct = Math.min(100, (R.started ? R.acc : 0) / R.min * 100);
      out.innerHTML = `🪷 Đoạn mới <span class="ring"><i style="width:${pct}%"></i></span> còn ${left}s → +${R.per} sen · hôm nay ${R.today}/${R.daily}`; }
  }
  async function serverStart(seg) {
    const R = rd.rw, book = rd.book.id; R.pending = true;
    try { const r = await Online.api('library/start', { method: 'POST', body: { book, seg } }); if (!rd || R.seg !== seg) return;
      if (r.rewarded) R.rewarded.add(seg); else if (r.capped) R.capped = true; else { R.started = true; R.acc = 0; } }
    catch (e) { if (rd && R.seg === seg) { R.acc = -8; } console.warn('library/start', e.message); } // lỗi mạng: thử lại sau ~10 giây
    finally { R.pending = false; }
  }
  async function serverClaim(seg) {
    const R = rd.rw, book = rd.book.id; R.pending = true;
    try { const r = await Online.api('library/claim', { method: 'POST', body: { book, seg } });
      if (typeof r.today === 'number') R.today = r.today;
      if (r.amount > 0) { R.rewarded.add(seg); ctx.reward('doc', Online.apply(r), '📖 Đọc trọn một đoạn'); }
      else if (r.reason === 'already') R.rewarded.add(seg);
      else if (r.reason === 'daily') { R.capped = true; Online.apply(r); toast('🪷 Hôm nay đã đủ búp sen từ đọc sách'); }
    } catch (e) {
      // Máy khác vừa mở đoạn khác / phiên hết hạn → đo lại từ đầu cho đoạn này. Không hiển thị là đã cộng.
      if (rd && R.seg === seg) { R.started = false; R.acc = e.code === 'not_reading' || e.code === 'too_fast' ? 0 : -8; }
      console.warn('library/claim', e.message);
    } finally { R.pending = false; }
  }

  // Cuốn đọc gần nhất (còn mở được) — dùng cho nút "Đọc tiếp" ở ghế Sân đọc. Danh mục chưa tải thì chưa có nhan đề → null.
  function last() {
    if (!catalog) return null; const R = reads();
    const b = catalog.books.filter(x => R[x.id] && readable(x)).sort((x, y) => (Number(R[y.id].at) || 0) - (Number(R[x.id].at) || 0))[0];
    return b ? { id: b.id, title: b.title } : null;
  }
  async function resume() {
    try { await loadCatalog(); } catch (e) { toast(e.message); return; }
    const b = last(); await open(); if (b) openBook(b.id, 'resume');
  }

  return { open, resume, last, preload: () => loadCatalog().catch(() => {}) };
}
