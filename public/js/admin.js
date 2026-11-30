// =====================================================================
// TRANG QUẢN TRỊ Bình An Tự (/admin.html)
// Đăng nhập Google riêng (POST /api/admin/login); mọi dữ liệu lấy từ /api/admin/* (cookie HttpOnly).
// Mọi chuỗi từ máy chủ đều được esc() trước khi đưa vào HTML.
// =====================================================================
import { ITEMS, ACTIONS, levelFor, xpAtLevel, MAX_LEVEL } from './catalog.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const itemName = id => ITEMS[id]?.name || id || '';
const actName = a => (ACTIONS[a]?.label || a || '').replace(/\s*\(.*\)$/, '');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = n => Number(n || 0).toLocaleString('vi-VN');
const dt = t => t ? new Date(Number(t)).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';
const ago = t => { if (!t) return '—'; const s = (Date.now() - Number(t)) / 1000; return s < 90 ? 'vừa xong' : s < 3600 ? Math.round(s / 60) + ' phút trước' : s < 86400 ? Math.round(s / 3600) + ' giờ trước' : s < 86400 * 30 ? Math.round(s / 86400) + ' ngày trước' : dt(t); };
let toastT; const toast = m => { const e = $('#toast'); e.textContent = m; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), 2800); };

async function api(path, { method = 'GET', body } = {}) {
  let r; try { r = await fetch('/api/admin/' + path, { method, credentials: 'same-origin', cache: 'no-store', headers: { 'content-type': 'application/json', 'x-ba': '1' }, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw new Error('Mất kết nối máy chủ'); }
  let j = {}; try { j = await r.json(); } catch {}
  if (r.status === 401 && path !== 'login') { showLogin(j.message); throw new Error(j.message || 'Cần đăng nhập'); }
  if (!r.ok) { const e = new Error(j.message || 'Máy chủ gặp lỗi'); e.code = j.error; throw e; }
  return j;
}
const busy = async (btn, fn) => { if (btn) btn.disabled = true; try { return await fn(); } catch (e) { toast(e.message); } finally { if (btn) btn.disabled = false; } };

// ---------------- Đăng nhập ----------------
let gsiLoaded = null;
const loadGsi = () => gsiLoaded ??= new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = res; s.onerror = () => { gsiLoaded = null; rej(new Error('Không tải được Google')); }; document.head.appendChild(s); });
async function login(credential) {
  $('#loginNote').textContent = 'Đang xác minh…';
  try { const r = await api('login', { method: 'POST', body: { credential } }); toast('Đã đăng nhập: ' + r.email); start(); }
  catch (e) { $('#loginNote').textContent = e.message; }
}
async function showLogin(msg) {
  $('#app').hidden = true; $('#login').hidden = false; if (msg) $('#loginNote').textContent = msg;
  let h = {}; try { h = await fetch('/api/health', { cache: 'no-store' }).then(r => r.json()); } catch { $('#loginNote').textContent = 'Không kết nối được máy chủ'; return; }
  $('#devLogin').hidden = !h.devGoogle;
  $('#devLogin').onclick = () => { const mail = prompt('Email quản trị thử (máy chủ cục bộ):', 'admin@example.com'); if (mail) login(`dev:admin-${mail.replace(/[^\w.-]/g, '')}:${mail.replace(/:/g, '')}:Quản trị`); };
  if (!h.googleClientId) { if (!h.devGoogle) $('#loginNote').textContent = 'Máy chủ chưa cấu hình GOOGLE_CLIENT_ID.'; return; }
  try { await loadGsi(); } catch (e) { $('#loginNote').textContent = e.message; return; }
  google.accounts.id.initialize({ client_id: h.googleClientId, callback: r => login(r.credential), ux_mode: 'popup', auto_select: false, itp_support: true });
  google.accounts.id.renderButton($('#gsi'), { theme: 'filled_black', size: 'large', text: 'signin_with', shape: 'pill', locale: 'vi' });
}
$('#logout').onclick = () => busy($('#logout'), async () => { await api('logout', { method: 'POST', body: {} }); location.reload(); });

// ---------------- Khung chính ----------------
let tab = 'overview';
$$('#nav [data-tab]').forEach(b => b.onclick = () => go(b.dataset.tab));
function go(t) { tab = t; $$('#nav [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); try { history.replaceState(null, '', '#' + t); } catch {} closeIcons(); ({ overview, users, reports, feedback, signups, notices, changelog, system, log })[t](); }
async function start() {
  let me; try { me = await api('me'); } catch (e) { if ($('#login').hidden) showLogin(e.message); return; }
  $('#login').hidden = true; $('#app').hidden = false; $('#who').textContent = me.email; api('stats').then(badges).catch(() => {});
  api('system').then(sysBadge).catch(() => {});
  const t = location.hash.slice(1); go(['overview', 'users', 'reports', 'feedback', 'signups', 'notices', 'changelog', 'system', 'log'].includes(t) ? t : 'overview');
}
const main = () => $('#main');
function badges(s) { for (const [id, n] of [['#bRep', s.reportsOpen], ['#bFb', s.feedbackOpen]]) { const b = $(id); b.hidden = !n; b.textContent = n > 99 ? '99+' : n; } }

// ---------------- Tổng quan ----------------
async function overview() {
  main().innerHTML = '<div class="empty">Đang tải…</div>';
  const s = await api('stats'); badges(s);
  const maxU = Math.max(1, ...s.units.map(u => u.count)), maxD = Math.max(1, ...s.daily.map(d => d.active));
  main().innerHTML = `<div id="sysAlert"></div><div class="stats">
      <div class="stat"><b>${nf(s.users)}</b><span>Người dùng</span></div><div class="stat"><b>${nf(s.google)}</b><span>Đã liên kết Google</span></div>
      <div class="stat"><b>${nf(s.active1d)}</b><span>Vào app 24 giờ qua</span></div><div class="stat"><b>${nf(s.active7d)}</b><span>Vào app 7 ngày qua</span></div>
      <div class="stat"><b>${nf(s.new7d)}</b><span>Mới trong 7 ngày</span></div><div class="stat ${s.banned ? 'warn' : ''}"><b>${nf(s.banned)}</b><span>Đang bị khóa</span></div>
      <div class="stat ${s.reportsOpen ? 'warn' : ''}"><b>${nf(s.reportsOpen)}</b><span>Báo cáo chờ xử lý</span></div><div class="stat"><b>${nf(s.feedbackOpen)}</b><span>Góp ý chưa xử lý</span></div></div>
    <div class="grid2"><div class="panel"><h2>Người tu tập mỗi ngày (14 ngày)</h2>${s.daily.length ? `<div class="cols">${s.daily.map(d => `<div title="${esc(d.day)}: ${d.active} người"><b>${d.active}</b><i style="height:${Math.max(2, d.active / maxD * 90)}px"></i>${esc(d.day.slice(8))}/${esc(d.day.slice(5, 7))}</div>`).join('')}</div>` : '<div class="empty">Chưa có hoạt động</div>'}<p class="note">Số người có ít nhất một hoạt động được ghi điểm trong ngày (giờ Việt Nam).</p></div>
      <div class="panel"><h2>Theo đơn vị</h2><div class="bars">${s.units.map(u => `<div class="bar"><span title="${esc(u.unit)}">${esc(u.unit)}</span><i style="width:${u.count / maxU * 100}%"></i><em>${u.count}</em></div>`).join('') || '<div class="empty">Chưa có dữ liệu</div>'}</div></div></div>`;
  api('system').then(x => { sysBadge(x); const a = $('#sysAlert'); if (a && x.today) a.innerHTML = sysAlert(x); }).catch(() => {});
}

// ---------------- Tài nguyên máy chủ (hạn mức D1) ----------------
const pct = (n, lim) => (lim ? n / lim * 100 : 0);
const level = p => (p >= 85 ? 'hi' : p >= 60 ? 'mid' : '');
const bytes = n => !n ? '—' : n < 1048576 ? (n / 1024).toFixed(0) + ' KB' : n < 1073741824 ? (n / 1048576).toFixed(1) + ' MB' : (n / 1073741824).toFixed(2) + ' GB';
const vnTime = t => new Date(t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
// Cảnh báo khi dòng đọc hôm nay (hoặc dự báo cuối ngày) vượt 60% hạn mức.
function sysAlert(x) {
  const p = pct(x.today.rowsRead, x.limits.rowsRead), pf = pct(x.forecast, x.limits.rowsRead), lv = level(Math.max(p, pf));
  if (!lv) return '';
  return `<div class="alert ${lv === 'mid' ? 'mid' : ''}">⚠️ Cơ sở dữ liệu đã đọc <b>${nf(x.today.rowsRead)}</b> dòng hôm nay (${p.toFixed(0)}% hạn mức ${nf(x.limits.rowsRead)}), dự báo cuối ngày <b>${nf(x.forecast)}</b> (${pf.toFixed(0)}%).
    ${pf >= 100 ? 'Nếu vượt, cộng đồng sẽ báo lỗi tới ' + vnTime(x.resetAt) + ' giờ VN. ' : ''}<button class="linkbtn" onclick="location.hash='system';location.reload()">Xem chi tiết</button></div>`;
}
function sysBadge(x) { const b = $('#bSys'); if (!b) return; const p = x.today ? Math.max(pct(x.today.rowsRead, x.limits.rowsRead), pct(x.forecast, x.limits.rowsRead)) : 0; b.hidden = !(x.error || p >= 60); }
async function system(refresh = false) {
  main().innerHTML = '<div class="empty">Đang tải số liệu từ Cloudflare…</div>';
  const x = await api('system' + (refresh ? '?refresh=1' : '')); sysBadge(x);
  const dbLine = `<div class="stat"><b>${bytes(x.dbBytes)}</b><span>Dung lượng cơ sở dữ liệu (giới hạn 5 GB)</span></div><div class="stat"><b>${nf(x.users)}</b><span>Tài khoản</span></div>`;
  if (!x.configured) {
    main().innerHTML = `<div class="stats">${dbLine}</div><div class="panel"><h2>⚙️ Bật đo số dòng đọc / ghi của D1</h2>
      <p class="note">Số liệu lấy từ Cloudflare GraphQL Analytics (giống lệnh <code>wrangler d1 info</code>). Cần một API token <b>chỉ có quyền đọc thống kê</b> — token này không sửa được gì trên tài khoản.</p>
      <ol class="steps"><li>Mở <a href="https://dash.cloudflare.com/profile/api-tokens" target="_blank" rel="noopener">dash.cloudflare.com → My Profile → API Tokens</a> → <b>Create Token</b> → <b>Create Custom Token</b>.</li>
        <li>Đặt tên, ví dụ <i>binhan-analytics</i>. Phần <b>Permissions</b>: chọn <b>Account</b> · <b>Account Analytics</b> · <b>Read</b>. Phần <b>Account Resources</b>: chọn đúng tài khoản. Bấm <b>Continue to summary</b> → <b>Create Token</b> và sao chép token.</li>
        <li>Trong thư mục <code>binhan-v1</code>, chạy lệnh dưới rồi dán token khi được hỏi (token không hiện trên màn hình):<pre class="cmd">npx.cmd wrangler pages secret put CF_API_TOKEN --project-name acvbinhan</pre></li>
        <li>Triển khai lại để secret có hiệu lực:<pre class="cmd">npx.cmd wrangler pages deploy public --project-name acvbinhan</pre></li></ol></div>`;
    return;
  }
  if (x.error) { main().innerHTML = `<div class="stats">${dbLine}</div><div class="alert">Không lấy được số liệu từ Cloudflare: ${esc(x.error)}</div><button class="btn" id="sysRe">↻ Thử lại</button>`; $('#sysRe').onclick = () => system(true); return; }
  const L = x.limits, pR = pct(x.today.rowsRead, L.rowsRead), pW = pct(x.today.rowsWritten, L.rowsWritten), pF = pct(x.forecast, L.rowsRead);
  const maxDay = Math.max(L.rowsRead * 1.08, ...x.days.map(d => d.rowsRead)), maxH = Math.max(1, ...x.hours.map(h => h.rowsRead)), totTop = x.top.reduce((s, q) => s + q.rowsRead, 0) || 1;
  main().innerHTML = `${sysAlert(x)}<div class="stats">
      <div class="stat big ${level(pR)}"><b>${nf(x.today.rowsRead)}</b><span>Dòng đọc hôm nay / ${nf(L.rowsRead)} (${pR.toFixed(1)}%)</span><div class="gauge ${level(pR)}"><i style="width:${Math.min(100, pR)}%"></i></div><span class="note">Dự báo cuối ngày: <b>${nf(x.forecast)}</b> (${pF.toFixed(0)}%) · đặt lại lúc ${vnTime(x.resetAt)} giờ VN</span></div>
      <div class="stat ${level(pW)}"><b>${nf(x.today.rowsWritten)}</b><span>Dòng ghi hôm nay / ${nf(L.rowsWritten)} (${pW.toFixed(1)}%)</span><div class="gauge ${level(pW)}"><i style="width:${Math.min(100, pW)}%"></i></div></div>
      <div class="stat"><b>${nf(x.last24.rowsRead)}</b><span>Dòng đọc 24 giờ qua</span></div>
      <div class="stat"><b>${nf(x.last24.readQueries + x.last24.writeQueries)}</b><span>Truy vấn 24 giờ qua (${nf(x.last24.readQueries)} đọc · ${nf(x.last24.writeQueries)} ghi)</span></div>
      ${dbLine}</div>
    <div class="panel"><h2>Dòng đọc mỗi ngày (14 ngày, theo ngày UTC)</h2>
      <div class="cols lim" id="dayCols"><span class="limit" id="limLine">hạn mức ${nf(L.rowsRead)}</span>${x.days.map(d => `<div title="${esc(d.day.slice(8))}/${esc(d.day.slice(5, 7))}: ${nf(d.rowsRead)} dòng đọc · ${nf(d.rowsWritten)} dòng ghi"><b>${d.rowsRead >= 1e6 ? (d.rowsRead / 1e6).toFixed(1) + 'tr' : Math.round(d.rowsRead / 1000) + 'k'}</b><i class="${d.rowsRead > L.rowsRead ? 'over' : ''}" style="height:${Math.max(2, d.rowsRead / maxDay * 100)}px"></i><span>${esc(d.day.slice(8))}</span></div>`).join('')}</div>
      <p class="note">Cột đỏ = ngày vượt hạn mức (cộng đồng báo lỗi). Ngày UTC bắt đầu lúc 7:00 sáng giờ Việt Nam.</p></div>
    <div class="panel"><h2>Dòng đọc theo giờ (48 giờ qua)</h2>
      <div class="cols">${x.hours.map(h => `<div title="${new Date(h.at).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}: ${nf(h.rowsRead)} dòng đọc"><i style="height:${Math.max(2, h.rowsRead / maxH * 100)}px"></i></div>`).join('') || '<div class="empty">Chưa có dữ liệu</div>'}</div>
      <p class="note">Mỗi cột là một giờ; rê chuột / chạm để xem số liệu.</p></div>
    <div class="panel"><h2>Truy vấn tốn nhiều dòng đọc nhất (24 giờ)</h2><p class="note">Một truy vấn chiếm phần lớn thường là dấu hiệu thiếu chỉ mục — gửi bảng này cho người lập trình khi số dòng đọc tăng bất thường.</p>
      <table><thead><tr><th>Truy vấn</th><th class="num">Số lần</th><th class="num">TB dòng / lần</th><th class="num">Tổng dòng đọc</th></tr></thead><tbody>${x.top.map(q => `<tr style="cursor:default"><td><code class="q" title="${esc(q.query)}">${esc(q.query)}</code></td><td class="num" data-l="Số lần">${nf(q.count)}</td><td class="num" data-l="TB dòng / lần">${nf(q.avgRowsRead)}</td><td class="num" data-l="Tổng dòng đọc">${nf(q.rowsRead)}<small>${(q.rowsRead / totTop * 100).toFixed(0)}%</small></td></tr>`).join('') || '<tr><td colspan="4" class="empty">Chưa có dữ liệu</td></tr>'}</tbody></table></div>
    <div class="row"><span class="note" style="flex:1">Số liệu Cloudflare có thể trễ vài phút · cập nhật lúc ${vnTime(x.cachedAt)}</span><button class="btn" id="sysRe">↻ Làm mới</button></div>`;
  $('#sysRe').onclick = () => busy($('#sysRe'), () => system(true));
  // Đặt đường hạn mức theo chân cột thật (cột cao = số dòng / maxDay × 100px).
  const placeLimit = () => { const cols = $('#dayCols'), bar = cols?.querySelector('i'); if (!bar) return;
    $('#limLine').style.top = (bar.getBoundingClientRect().bottom - cols.getBoundingClientRect().top - L.rowsRead / maxDay * 100) + 'px'; };
  placeLimit(); addEventListener('resize', placeLimit);
}

// ---------------- Người dùng ----------------
const uState = { q: '', filter: 'all', sort: 'recent', rows: [], total: 0 };
async function users() {
  main().innerHTML = `<div id="dupBox"></div><div class="panel"><div class="toolbar"><input id="uq" type="search" placeholder="Tìm tên, mã BA-…, đơn vị, email" value="${esc(uState.q)}">
      <select id="uf"><option value="all">Tất cả</option><option value="google">Đã liên kết Google</option><option value="guest">Chế độ khách</option><option value="banned">Đang bị khóa</option></select>
      <select id="us"><option value="recent">Hoạt động gần nhất</option><option value="xp">XP cao nhất</option><option value="new">Mới tạo</option><option value="name">Tên A–Z</option></select>
      <button class="btn" id="uCsv">⬇ Tải CSV</button></div><p class="note" id="uCount"></p>
      <table><thead><tr><th>Người dùng</th><th>Đơn vị</th><th class="num">Cấp · XP</th><th class="num">Búp sen</th><th>Tài khoản</th><th>Gần nhất</th></tr></thead><tbody id="uBody"></tbody></table>
      <div style="text-align:center;margin-top:10px"><button class="btn" id="uMore" hidden>Tải thêm</button></div></div>`;
  $('#uf').value = uState.filter; $('#us').value = uState.sort;
  let t; $('#uq').oninput = e => { clearTimeout(t); t = setTimeout(() => { uState.q = e.target.value.trim(); loadUsers(); }, 300); };
  $('#uf').onchange = e => { uState.filter = e.target.value; loadUsers(); }; $('#us').onchange = e => { uState.sort = e.target.value; loadUsers(); };
  $('#uMore').onclick = () => busy($('#uMore'), () => loadUsers(true)); $('#uCsv').onclick = () => busy($('#uCsv'), exportCsv);
  loadUsers(); dupCheck();
}

// ---------------- Pháp danh trùng (tài khoản tạo trước khi có quy tắc tên duy nhất) ----------------
async function dupCheck() {
  let d; try { d = await api('names/duplicates'); } catch { return; }
  const box = $('#dupBox'); if (!box) return;
  box.innerHTML = d.renames ? `<div class="panel" style="border-color:#e8b04a"><b>⚠️ ${nf(d.groups.length)} pháp danh đang bị trùng (${nf(d.renames)} tài khoản cần đánh số).</b>
    <p class="note">Người cấp cao nhất giữ nguyên tên; những người còn lại theo cấp giảm dần được đặt “Tên 1”, “Tên 2”… Tiến trình, búp sen, vật phẩm không đổi; người chơi tự đổi lại tên khác được.</p>
    <button class="btn primary" id="dupOpen">Xem trước & đánh số</button></div>` : '';
  if ($('#dupOpen')) $('#dupOpen').onclick = () => dupDialog(d);
}
function dupDialog(d) {
  const tag = r => `${r.merged ? ' <span class="pill">đã hợp nhất</span>' : ''}${r.banned ? ' <span class="pill r">bị khóa</span>' : ''}`;
  dialog(`<h2>Đánh số pháp danh trùng</h2><p class="note">${nf(d.groups.length)} nhóm · ${nf(d.renames)} tài khoản sẽ đổi tên. Xếp theo cấp (bằng cấp: ai tạo tài khoản trước đứng trước). Mọi thay đổi ghi vào Nhật ký.</p>
    <div class="mini" style="max-height:55vh"><table><thead><tr><th>Mã</th><th>Tên hiện tại</th><th>Tên mới</th><th class="num">Cấp · XP</th></tr></thead><tbody>${d.groups.map(g => g.rows.map((r, i) => `<tr style="cursor:default${i === 0 ? ';border-top:2px solid #e6bd7055' : ''}">
      <td><button class="linkbtn" data-u="${esc(r.id)}">BA-${esc(r.id)}</button></td><td>${esc(r.from)}${tag(r)}</td><td>${r.keep ? '<span class="pill ok">giữ nguyên</span>' : `<b>${esc(r.to)}</b>`}</td><td class="num">Cấp ${r.level}<small>${nf(r.earned)} XP</small></td></tr>`).join('')).join('')}</tbody></table></div>
    <div class="row" style="margin-top:12px"><button class="btn primary" id="dupGo">✏️ Đánh số ${nf(d.renames)} tài khoản</button></div>`);
  $$('#dlgBody [data-u]').forEach(b => b.onclick = () => openUser(b.dataset.u));
  $('#dupGo').onclick = () => { if (!confirm(`Đổi tên ${d.renames} tài khoản theo danh sách? Người chơi vẫn tự đổi lại được.`)) return;
    busy($('#dupGo'), async () => { const r = await api('names/dedupe', { method: 'POST', body: { confirm: true } }); $('#dlg').close(); toast(`Đã đánh số ${r.renamed} tài khoản`); dupCheck(); loadUsers(); }); };
}
const uQuery = (offset, limit = 50) => `users?q=${encodeURIComponent(uState.q)}&filter=${uState.filter}&sort=${uState.sort}&offset=${offset}&limit=${limit}`;
async function loadUsers(more = false) {
  const r = await api(uQuery(more ? uState.rows.length : 0)); uState.rows = more ? [...uState.rows, ...r.rows] : r.rows; uState.total = r.total;
  $('#uCount').textContent = `${nf(r.total)} người dùng${uState.q ? ' khớp tìm kiếm' : ''} · đang hiện ${uState.rows.length}`;
  $('#uMore').hidden = uState.rows.length >= r.total;
  $('#uBody').innerHTML = uState.rows.map(u => `<tr data-uid="${esc(u.id)}"><td><b>${esc(u.name)}</b><small>BA-${esc(u.id)}</small></td><td data-l="Đơn vị">${esc(u.unit)}</td>
    <td class="num" data-l="Cấp · XP">Cấp ${u.level}<small>${nf(u.earned)} XP</small></td><td class="num" data-l="Búp sen">${nf(u.balance)}</td>
    <td data-l="Tài khoản">${u.email ? `<span class="pill g">Google</span><small>${esc(u.email)}</small>` : '<span class="pill">Khách</span>'}${u.banned ? ' <span class="pill r">Bị khóa</span>' : ''}${u.merged_into ? ` <span class="pill">Đã hợp nhất → BA-${esc(u.merged_into)}</span>` : ''}</td>
    <td data-l="Gần nhất">${ago(u.last_seen)}<small>Tạo ${dt(u.created_at)}</small></td></tr>`).join('') || '<tr><td colspan="6" class="empty">Không có người dùng phù hợp</td></tr>';
  $$('#uBody [data-uid]').forEach(tr => tr.onclick = () => openUser(tr.dataset.uid));
}
async function exportCsv() {
  const r = await api(uQuery(0, 1000)), q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Mã', 'Tên', 'Đơn vị', 'Cấp', 'XP', 'Búp sen', 'Email Google', 'Bị khóa', 'Ngày tạo', 'Gần nhất'], ...r.rows.map(u => ['BA-' + u.id, u.name, u.unit, u.level, u.earned, u.balance, u.email || '', u.banned ? 'có' : '', dt(u.created_at), dt(u.last_seen)])];
  const blob = new Blob(['﻿' + rows.map(x => x.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `binh-an-tu-nguoi-dung-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast(`Đã xuất ${r.rows.length} người dùng${r.total > r.rows.length ? ` (tối đa 1000 / ${r.total})` : ''}`);
}

// ---------------- Chi tiết một người dùng ----------------
const KIND = { earn: 'Hoạt động', quest: 'Nhiệm vụ', buy: 'Đổi vật phẩm', gift_out: 'Tặng quà', gift_in: 'Nhận quà', daily: 'Quà hằng ngày', congduc: 'Công đức (Hòm Công Đức)', xaydung: 'Góp sức xây dựng', admin: 'Quản trị · búp sen', adminxp: 'Quản trị · XP' };
const sign = n => (n > 0 ? '+' : '') + nf(n);
// Cột "Hoạt động" và "Búp sen" của một dòng sổ ghi (dòng XP quản trị: số XP nằm ở qty, không đổi búp sen).
const ledgerWhat = l => l.kind === 'adminxp' ? `${sign(l.qty)} XP` : l.kind === 'admin' ? '—' : esc(l.action ? actName(l.action) : itemName(l.item)) + (l.qty ? ` ×${l.qty}` : '');
function dialog(html) { $('#dlgBody').innerHTML = `<button class="x" id="dlgX" aria-label="Đóng">×</button>${html}`; $('#dlgX').onclick = () => $('#dlg').close(); if (!$('#dlg').open) $('#dlg').showModal(); }
async function openUser(id) {
  dialog('<div class="empty">Đang tải…</div>');
  let d; try { d = await api('users/' + encodeURIComponent(id)); } catch (e) { dialog(`<p>${esc(e.message)}</p>`); return; }
  const u = d.user, w = d.wallet;
  dialog(`<h2>${esc(u.name)} <span class="dim" style="font:13px system-ui">BA-${esc(u.id)}</span></h2>
    <div class="row">${d.google ? `<span class="pill g">Google · ${esc(d.google.email)}</span>` : '<span class="pill">Chế độ khách</span>'}${u.banned ? '<span class="pill r">Đang bị khóa</span>' : '<span class="pill ok">Đang hoạt động</span>'}${d.mergedInto ? `<span class="pill">Đã hợp nhất vào BA-${esc(d.mergedInto)}</span>` : ''}</div>
    <div class="kv"><div><small>Đơn vị</small><b>${esc(u.unit)}</b></div><div><small>Cấp</small><b>${w.level}</b></div><div><small>XP = búp sen đã kiếm</small><b>${nf(w.earned)}</b>${rankTxt(d.ranks?.all, 'Đã kiếm')}</div><div><small>Búp sen hiện có (số dư)</small><b>${nf(w.balance)}</b>${rankTxt(d.ranks?.balance, 'Số dư')}</div>
      <div><small>Nhân vật · trang phục</small><b>${u.equip.gt === 'nu' ? 'Nữ' : 'Nam'} · ${esc(itemName(u.equip.phuc))}</b></div><div><small>Bạn đồng tu</small><b>${d.friends}</b></div><div><small>Bị báo cáo / đã báo cáo</small><b>${d.reportsAgainst} / ${d.reportsBy}</b></div>
      <div><small>Tạo lúc</small><b>${dt(u.created_at)}</b></div><div><small>Gần nhất</small><b>${ago(u.last_seen)}</b></div><div><small>Dữ liệu đồng bộ</small><b>${d.syncData ? nf(d.syncData.bytes) + ' byte' : '—'}</b></div></div>
    <h3>Thao tác</h3>
    <div class="row">${u.banned ? '<button class="btn ok" id="aUnban">Mở khóa</button>' : '<button class="btn danger" id="aBan">Khóa tài khoản</button>'}<button class="btn" id="aRename">Đổi tên</button>${d.mergedInto ? '' : '<button class="btn" id="aGrant">Sửa búp sen / XP / cấp</button>'}<button class="btn danger" id="aDel">Xóa vĩnh viễn…</button></div>
    <div id="aForm"></div>
    <h3>Sổ ghi gần đây</h3><div class="mini"><table><thead><tr><th>Lúc</th><th>Loại</th><th>Hoạt động / vật phẩm</th><th class="num">Búp sen</th></tr></thead><tbody>${d.ledger.map(l => `<tr><td>${dt(l.created_at)}</td><td>${esc(KIND[l.kind] || l.kind)}</td><td>${ledgerWhat(l)}</td><td class="num">${l.kind === 'adminxp' ? '—' : sign(l.amount)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">Chưa có</td></tr>'}</tbody></table></div>
    <h3>Tin nhắn gần đây</h3><div class="mini"><table><tbody>${d.messages.map(m => `<tr><td style="width:130px">${dt(m.created_at)}<small>${m.dm ? 'Tin riêng' : 'Cộng đồng'}${m.hidden ? ' · đã ẩn' : ''}</small></td><td>${esc(m.text)}</td></tr>`).join('') || '<tr><td class="empty">Chưa có</td></tr>'}</tbody></table></div>`);
  const form = $('#aForm');
  if ($('#aBan')) $('#aBan').onclick = () => { form.innerHTML = `<div class="panel"><div class="field">Lý do (lưu trong nhật ký)<input id="fReason" maxlength="200" placeholder="Ví dụ: lời lẽ không phù hợp"></div><label class="note"><input type="checkbox" id="fHide"> Ẩn toàn bộ tin nhắn của người này</label><div class="row" style="margin-top:8px"><button class="btn danger" id="fGo">Xác nhận khóa</button></div></div>`;
    $('#fGo').onclick = () => busy($('#fGo'), async () => { await api('users/ban', { method: 'POST', body: { id: u.id, banned: true, reason: $('#fReason').value, hideMessages: $('#fHide').checked } }); toast('Đã khóa BA-' + u.id); openUser(u.id); refreshList(); }); };
  if ($('#aUnban')) $('#aUnban').onclick = () => busy($('#aUnban'), async () => { await api('users/ban', { method: 'POST', body: { id: u.id, banned: false } }); toast('Đã mở khóa BA-' + u.id); openUser(u.id); refreshList(); });
  $('#aRename').onclick = () => { form.innerHTML = `<div class="panel"><div class="field">Tên mới (2–24 ký tự)<input id="fName" maxlength="24" value="${esc(u.name)}"></div><button class="btn primary" id="fGo">Lưu tên</button></div>`;
    $('#fGo').onclick = () => busy($('#fGo'), async () => { await api('users/rename', { method: 'POST', body: { id: u.id, name: $('#fName').value } }); toast('Đã đổi tên'); openUser(u.id); refreshList(); }); };
  if ($('#aGrant')) $('#aGrant').onclick = () => grantForm(form, u, w, d.ranks);
  $('#aDel').onclick = () => { form.innerHTML = `<div class="panel" style="border-color:#e07a62"><p><b>Xóa vĩnh viễn</b> toàn bộ dữ liệu của BA-${esc(u.id)}: điểm, vật phẩm, bạn bè, tin nhắn, quà, báo cáo, góp ý, liên kết Google, dữ liệu đồng bộ. <b>Không khôi phục được.</b> Dùng khi người dùng yêu cầu xóa dữ liệu.</p>
      <div class="field">Lý do<input id="fReason" maxlength="200" value="Người dùng yêu cầu xóa dữ liệu"></div><div class="field">Nhập lại mã <b>BA-${esc(u.id)}</b> để xác nhận<input id="fConfirm" autocomplete="off"></div><button class="btn danger" id="fGo">Xóa vĩnh viễn</button></div>`;
    $('#fGo').onclick = () => busy($('#fGo'), async () => { await api('users/delete', { method: 'POST', body: { id: u.id, confirm: $('#fConfirm').value, reason: $('#fReason').value } }); toast('Đã xóa BA-' + u.id); $('#dlg').close(); refreshList(); }); };
}
// Hạng trên bảng xếp hạng "Búp sen" (tab Số dư / Đã kiếm), hiện dưới con số tương ứng.
const rankTxt = (r, tab) => r ? `<small class="dim">${r.rank ? `Hạng ${r.rank}/${nf(r.of)} · bảng ${tab}` : `Chưa lên bảng ${tab}`}</small>` : '';
// Sửa các con số của tài khoản. Mỗi chỉ số có 2 cách: "± Cộng / trừ" hoặc "= Đặt bằng" (nhập con số mong muốn).
//  · Số dư búp sen → đổi số sen đang có + hạng tab "Số dư". Không đổi XP / cấp.
//  · XP (= búp sen đã kiếm) → đổi cấp + hạng tab "Đã kiếm". Không đổi số dư.
//  · Lên cấp → đặt XP đúng mốc của một cấp.
// Máy chủ ghi sổ + nhật ký quản trị, rồi tính lại bảng xếp hạng ngay.
function grantForm(form, u, w, ranks) {
  let mode = 'sen', how = 'add';
  form.innerHTML = `<div class="panel"><div class="row"><div class="seg" id="gMode"><button data-m="sen" class="on">Số dư búp sen</button><button data-m="xp">XP · đã kiếm</button><button data-m="level">Lên cấp</button></div>
    <div class="seg" id="gHow"><button data-h="add" class="on">± Cộng / trừ</button><button data-h="set">= Đặt bằng</button></div></div>
    <div class="row"><div class="field"><span id="gLbl"></span><input id="gVal" type="number" step="1" inputmode="numeric"></div><div class="field">Lý do (lưu trong nhật ký)<input id="gReason" maxlength="200" placeholder="Ví dụ: bù lỗi mất điểm, quà sự kiện"></div></div>
    <p class="note" id="gNote"></p><button class="btn primary" id="fGo">Xác nhận</button></div>`;
  const val = () => Math.trunc(Number($('#gVal').value));
  const cur = () => mode === 'sen' ? w.balance : w.earned;
  // Phần chênh lệch sẽ ghi sổ (âm = trừ) theo cách nhập đang chọn.
  const delta = v => how === 'set' ? v - cur() : v;
  const rk = (r, tab) => r ? ` Hiện ${r.rank ? `hạng <b>${r.rank}</b>` : 'chưa lên'} bảng “${tab}”.` : '';
  const preview = () => {
    const v = val(), ok = $('#gVal').value !== '' && Number.isFinite(v), dd = ok ? delta(v) : 0;
    if (mode === 'sen') $('#gNote').innerHTML = `Số dư hiện có <b>${nf(w.balance)}</b> búp sen${ok && dd ? ` → <b>${nf(w.balance + dd)}</b> (${sign(dd)})` : ''}.${rk(ranks?.balance, 'Số dư')} Không đổi XP / cấp.`;
    else if (mode === 'xp') $('#gNote').innerHTML = `Hiện có <b>${nf(w.earned)}</b> XP · cấp ${w.level}${ok && dd ? ` → <b>${nf(w.earned + dd)}</b> XP (${sign(dd)}) · cấp <b>${levelFor(w.earned + dd)}</b>` : ''}.${rk(ranks?.all, 'Đã kiếm')} Không đổi số dư búp sen.`;
    else $('#gNote').innerHTML = `Hiện ở cấp <b>${w.level}</b> (${nf(w.earned)} XP).${ok && v >= 1 && v <= MAX_LEVEL ? ` Mốc cấp ${v} = ${nf(xpAtLevel(v))} XP → ${xpAtLevel(v) >= w.earned ? 'cộng' : 'trừ'} <b>${nf(Math.abs(xpAtLevel(v) - w.earned))}</b> XP.` : ` Nhập cấp 1–${MAX_LEVEL}.`}${rk(ranks?.all, 'Đã kiếm')} Không đổi số dư búp sen.`;
  };
  const setLabel = () => {
    $('#gHow').style.display = mode === 'level' ? 'none' : '';
    $('#gLbl').textContent = mode === 'level' ? `Cấp đích (1–${MAX_LEVEL})` : how === 'set' ? (mode === 'sen' ? 'Số dư búp sen mong muốn' : 'Tổng XP mong muốn') : (mode === 'sen' ? 'Số búp sen (+ cộng / − trừ)' : 'Số XP (+ cộng / − trừ)');
    $('#gVal').min = how === 'set' || mode === 'level' ? (mode === 'level' ? 1 : 0) : '';
  };
  const setMode = m => {
    mode = m; $$('#gMode button').forEach(b => b.classList.toggle('on', b.dataset.m === m)); setLabel();
    $('#gVal').value = m === 'level' ? Math.min(MAX_LEVEL, w.level + 1) : how === 'set' ? cur() : ''; preview(); $('#gVal').focus();
  };
  const setHow = h => { how = h; $$('#gHow button').forEach(b => b.classList.toggle('on', b.dataset.h === h)); setMode(mode); };
  $$('#gMode button').forEach(b => b.onclick = () => setMode(b.dataset.m));
  $$('#gHow button').forEach(b => b.onclick = () => setHow(b.dataset.h));
  $('#gVal').oninput = preview; setMode('sen');
  $('#fGo').onclick = () => busy($('#fGo'), async () => {
    const v = val(); if ($('#gVal').value === '' || !Number.isFinite(v)) throw new Error('Nhập một con số');
    if (mode !== 'level' && !delta(v)) throw new Error(how === 'set' ? 'Con số này đang đúng như vậy rồi' : 'Nhập số khác 0');
    if (how === 'set' && mode !== 'level' && v < 0) throw new Error('Con số muốn đặt phải từ 0 trở lên');
    const body = { id: u.id, type: mode === 'sen' ? 'sen' : 'xp', reason: $('#gReason').value, ...(mode === 'level' ? { level: v } : { amount: v, set: how === 'set' }) };
    const r = await api('users/grant', { method: 'POST', body });
    const h = r.ranks || {}, hr = x => x?.rank ? '#' + x.rank : '—';
    toast(`Đã cập nhật BA-${u.id}: cấp ${r.wallet.level} · ${nf(r.wallet.earned)} XP · ${nf(r.wallet.balance)} búp sen · hạng Số dư ${hr(h.balance)}, Đã kiếm ${hr(h.all)}`); openUser(u.id); refreshList();
  });
}
function refreshList() { if (tab === 'users') loadUsers(); else if (tab === 'reports') reports(); }

// ---------------- Báo cáo ----------------
let rStatus = 'open';
async function reports() {
  main().innerHTML = `<div class="panel"><div class="toolbar"><div class="seg"><button data-st="open" class="${rStatus === 'open' ? 'on' : ''}">Chờ xử lý</button><button data-st="done" class="${rStatus === 'done' ? 'on' : ''}">Đã xử lý</button></div><span class="note">Tin nhắn bị 3 người báo cáo đã tự ẩn.</span></div><div class="cards" id="rList" style="margin-top:10px"><div class="empty">Đang tải…</div></div></div>`;
  $$('[data-st]').forEach(b => b.onclick = () => { rStatus = b.dataset.st; reports(); });
  const r = await api('reports?status=' + rStatus); api('stats').then(badges).catch(() => {});
  $('#rList').innerHTML = r.rows.map(x => `<div class="card"><div class="head"><b>${esc(x.reason_label)}</b><span class="dim">#${x.id} · ${dt(x.created_at)}</span>${x.target_banned ? '<span class="pill r">Đã khóa</span>' : ''}${x.handled_action ? `<span class="pill ok">${esc({ dismiss: 'Bỏ qua', hide: 'Đã ẩn tin', ban: 'Đã khóa' }[x.handled_action] || x.handled_action)} · ${esc(x.handled_by)}</span>` : ''}</div>
      <div>Người bị báo cáo: <button class="linkbtn" data-u="${esc(x.target)}">${esc(x.target_name || '(đã xóa)')} · BA-${esc(x.target)}</button></div>
      <div class="note">Người báo cáo: <button class="linkbtn" data-u="${esc(x.reporter)}">${esc(x.reporter_name || '(đã xóa)')}</button></div>
      ${x.msg_text ? `<div class="quote">${esc(x.msg_text)}${x.msg_hidden ? ' <span class="pill">đã ẩn</span>' : ''}</div>` : ''}${x.note ? `<div class="note">Ghi chú: ${esc(x.note)}</div>` : ''}
      ${rStatus === 'open' ? `<div class="acts"><button class="btn sm" data-act="dismiss" data-id="${x.id}">Bỏ qua</button>${x.message_id ? `<button class="btn sm" data-act="hide" data-id="${x.id}">Ẩn tin nhắn</button>` : ''}<button class="btn sm danger" data-act="ban" data-id="${x.id}">Khóa người bị báo cáo</button></div>` : ''}</div>`).join('') || `<div class="empty">${rStatus === 'open' ? 'Không có báo cáo chờ xử lý 🙏' : 'Chưa có báo cáo đã xử lý'}</div>`;
  $$('#rList [data-u]').forEach(b => b.onclick = () => openUser(b.dataset.u));
  $$('#rList [data-act]').forEach(b => b.onclick = () => { if (b.dataset.act === 'ban' && !confirm('Khóa tài khoản người bị báo cáo?')) return; busy(b, async () => { await api('reports/resolve', { method: 'POST', body: { id: Number(b.dataset.id), action: b.dataset.act } }); toast('Đã xử lý báo cáo'); reports(); }); });
}

// ---------------- Đăng ký lớp ở khuôn viên mới ----------------
let suFilter = '';
async function signups() {
  main().innerHTML = '<div class="empty">Đang tải…</div>';
  const r = await api('signups?c=khoa2026'), c = r.campaign, lab = Object.fromEntries(c.options.map(o => [o.id, `${o.icon} ${o.label}`]));
  const max = Math.max(1, ...c.options.map(o => r.counts[o.id] || 0)), rows = r.rows.filter(x => !suFilter || x.choice === suFilter);
  main().innerHTML = `<div class="panel"><h2>${esc(c.title)} · tổng hợp đến hết ${esc(c.untilText)} ${r.closed ? '<span class="pill">Đã khóa sổ</span>' : '<span class="pill ok">Đang nhận đăng ký</span>'}</h2>
      <div class="bars">${c.options.map(o => `<div class="bar"><span>${esc(lab[o.id])}</span><i style="width:${(r.counts[o.id] || 0) / max * 100}%"></i><em>${nf(r.counts[o.id])}</em></div>`).join('')}</div>
      <p class="note">Lớp nào đông hơn thì tổ chức trước. Một người có thể đăng ký cả hai lớp. Số người từng lớp hiện công khai trong game; tên và liên hệ chỉ hiện ở đây.</p></div>
    <div class="panel" style="margin-top:10px"><div class="toolbar"><div class="seg"><button data-sf="" class="${suFilter ? '' : 'on'}">Tất cả (${r.rows.length})</button>${c.options.map(o => `<button data-sf="${o.id}" class="${suFilter === o.id ? 'on' : ''}">${esc(o.icon)} ${nf(r.counts[o.id])}</button>`).join('')}</div><button class="btn sm" id="suCsv">⬇ Tải CSV</button></div>
      <div class="cards" style="margin-top:10px">${rows.map((x, i) => `<div class="card"><div class="head"><b>${i + 1}. ${esc(x.name || '(đã xóa)')}</b><span class="dim">${esc(x.unit || '')} · BA-${esc(x.user_id)} · ${dt(x.created_at)}</span>${x.banned ? '<span class="pill">Đang bị khóa</span>' : ''}</div>
        <div>${esc(lab[x.choice] || x.choice)}</div>${x.contact ? `<div class="note">Liên hệ: ${esc(x.contact)}</div>` : '<div class="note dim">Không để lại liên hệ</div>'}</div>`).join('') || '<div class="empty">Chưa có ai đăng ký</div>'}</div></div>`;
  $$('[data-sf]').forEach(b => b.onclick = () => { suFilter = b.dataset.sf; signups(); });
  $('#suCsv').onclick = () => {
    const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = '﻿' + [['STT', 'Lớp', 'Pháp danh', 'Đơn vị', 'Mã đồng tu', 'Liên hệ', 'Thời gian'].map(q).join(','), ...rows.map((x, i) => [i + 1, c.options.find(o => o.id === x.choice)?.label || x.choice, x.name, x.unit, 'BA-' + x.user_id, x.contact, dt(x.created_at)].map(q).join(','))].join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = `dang-ky-lop-${c.id}${suFilter ? '-' + suFilter : ''}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
}

// ---------------- Góp ý ----------------
let fStatus = 'open';
async function feedback() {
  main().innerHTML = `<div class="panel"><div class="toolbar"><div class="seg"><button data-st="open" class="${fStatus === 'open' ? 'on' : ''}">Chưa xử lý</button><button data-st="done" class="${fStatus === 'done' ? 'on' : ''}">Đã xử lý</button></div><span class="note">Yêu cầu xóa dữ liệu gửi qua mục Góp ý (loại "Khác").</span></div><div class="cards" id="fList" style="margin-top:10px"><div class="empty">Đang tải…</div></div></div>`;
  $$('[data-st]').forEach(b => b.onclick = () => { fStatus = b.dataset.st; feedback(); });
  const r = await api('feedback?status=' + fStatus); api('stats').then(badges).catch(() => {});
  $('#fList').innerHTML = r.rows.map(x => `<div class="card"><div class="head"><b>${esc(x.category_label)}</b><span class="dim">#${x.id} · ${dt(x.created_at)}</span>${x.handled_by ? `<span class="pill ok">Đã xử lý · ${esc(x.handled_by)}</span>` : ''}</div>
      <div class="quote">${esc(x.text)}</div>${x.contact ? `<div class="note">Liên hệ: ${esc(x.contact)}</div>` : ''}
      <div class="note">Từ: ${x.user_id ? `<button class="linkbtn" data-u="${esc(x.user_id)}">${esc(x.name || '(đã xóa)')} · ${esc(x.unit || '')} · BA-${esc(x.user_id)}</button>` : 'ẩn danh'}</div>
      ${fStatus === 'open' ? `<div class="acts"><button class="btn sm ok" data-done="${x.id}">✓ Đã xử lý</button></div>` : ''}</div>`).join('') || `<div class="empty">${fStatus === 'open' ? 'Không có góp ý mới' : 'Chưa có góp ý đã xử lý'}</div>`;
  $$('#fList [data-u]').forEach(b => b.onclick = () => openUser(b.dataset.u));
  $$('#fList [data-done]').forEach(b => b.onclick = () => busy(b, async () => { await api('feedback/done', { method: 'POST', body: { id: Number(b.dataset.done) } }); toast('Đã đánh dấu'); feedback(); }));
}

// ---------------- Bảng chọn biểu tượng (dùng chung: Bảng thông báo, Có gì mới) ----------------
const ICONS = {
  'Chùa & lễ': ['🛕', '☸', '🪷', '🙏', '📿', '🕯️', '🔔', '🪔', '🏮', '🎋', '🌸', '🍵', '🍊', '🪘', '📜', '🧘', '🏯', '⛩️', '🪵', '🎐'],
  'Cảnh quan': ['🌳', '🌲', '🎍', '🌿', '🍃', '🍂', '🌾', '💧', '🌊', '🌉', '🚣', '⛵', '🌅', '🌙', '☀️', '🌧️', '🌈', '⛰️', '🐟', '🦢'],
  'Hoạt động': ['🧹', '🥋', '🎵', '🎶', '🎯', '🏆', '⭐', '🎁', '💌', '🧧', '📝', '📚', '📘', '🔎', '🎫', '🎟️', '🀄', '🎲', '🪙', '🧺'],
  'Đi lại': ['✈', '🛫', '🛬', '🚌', '🚐', '🛺', '🚲', '🗺️', '📍', '🚏', '🅿️', '🧭', '🏞️', '🏙️'],
  'Cộng đồng': ['👥', '👤', '👘', '💬', '🤝', '🌐', '📣', '📲', '🔐', '🪪', '✏️', '🖼️', '👋', '❤️'],
  'Ký hiệu': ['✦', '✨', '❗', '⚠️', '✅', '🆕', '⏰', '📅', '🗓️', '💡', '🔧', '🛠️', '🚧', '•']
};
const icoField = (k, v, extra = '') => `<div class="ico-field"><button type="button" class="ico-btn" title="Chọn biểu tượng">${esc(v || '✦')}</button><input data-k="${k}" maxlength="8" value="${esc(v || '')}" ${extra}></div>`;
let icoPop = null;
function openIcons(btn) {
  const inp = btn.parentElement.querySelector('input'); closeIcons();
  icoPop = document.createElement('div'); icoPop.className = 'ico-pop';
  icoPop.innerHTML = Object.entries(ICONS).map(([g, list]) => `<div class="ico-g">${esc(g)}</div><div class="ico-grid">${list.map(i => `<button type="button" data-ico="${esc(i)}" class="${inp.value === i ? 'on' : ''}">${esc(i)}</button>`).join('')}</div>`).join('')
    + '<p class="note">Hoặc gõ / dán biểu tượng bất kỳ vào ô bên cạnh.</p>';
  document.body.appendChild(icoPop);
  const r = btn.getBoundingClientRect(), w = Math.min(340, innerWidth - 16);
  Object.assign(icoPop.style, { width: w + 'px', left: Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px', top: (r.bottom + scrollY + 6) + 'px' });
  icoPop.querySelectorAll('[data-ico]').forEach(b => b.onclick = () => { inp.value = b.dataset.ico; btn.textContent = b.dataset.ico; inp.dispatchEvent(new Event('input')); closeIcons(); });
  setTimeout(() => document.addEventListener('pointerdown', outsideIcons), 0);
}
const outsideIcons = e => { if (icoPop && !icoPop.contains(e.target) && !e.target.closest('.ico-btn')) closeIcons(); };
function closeIcons() { icoPop?.remove(); icoPop = null; document.removeEventListener('pointerdown', outsideIcons); }
function wireIcons(root = document) {
  root.querySelectorAll('.ico-btn').forEach(b => { b.onclick = () => icoPop ? closeIcons() : openIcons(b); const inp = b.parentElement.querySelector('input'); inp.oninput = () => { b.textContent = inp.value || '✦'; }; });
}

// ---------------- Bảng thông báo ----------------
const SPOTS = { 'Đường ra sân bay (qua cầu nam)': { x: 4.9, z: 68, facing: -35 }, 'Ngoài cổng tam quan': { x: 5.4, z: 40.5, facing: -60 }, 'Phía sau chùa (bãi cỏ góc tây bắc, cạnh Võ đường)': { x: -12.6, z: -37.6, facing: 135 }, 'Đường ra Bích Liên Bảo Tháp': { x: -79.5, z: -0.4, facing: 125 } };
let nList = [], nSource = '';
async function notices() {
  main().innerHTML = '<div class="empty">Đang tải…</div>';
  const r = await api('notices');
  if (r.override?.notices) { nList = r.override.notices; nSource = `Đang dùng nội dung chỉnh trên trang quản trị (lưu lúc ${dt(r.updatedAt)}).`; }
  else { const f = await fetch('/config/notices.json', { cache: 'no-cache' }).then(x => x.json()).catch(() => ({ notices: [] })); nList = f.notices || []; nSource = 'Đang dùng nội dung mặc định trong file config/notices.json.'; }
  nList = JSON.parse(JSON.stringify(nList)); renderNotices();
}
function renderNotices() {
  const opt = Object.keys(SPOTS).map(k => `<option>${esc(k)}</option>`).join('');
  main().innerHTML = `<div class="panel"><h2>📜 Bảng thông báo trong cảnh</h2><p class="note">${esc(nSource)} Lưu xong, người chơi thấy nội dung mới khi mở lại hoặc tải lại trang; không cần triển khai lại.</p>
    <div id="nEds">${nList.map((n, i) => `<div class="notice-ed ${n.enabled === false ? 'off' : ''}" data-i="${i}">
      <div class="row" style="align-items:center"><label style="flex:1"><input type="checkbox" data-k="enabled" ${n.enabled !== false ? 'checked' : ''}> <b>${esc(n.title || 'Bảng mới')}</b> <span class="dim">· ${esc(n.id || '')}</span></label><button class="btn sm danger" data-del="${i}">Xóa bảng</button></div>
      <div class="row"><div class="field" style="max-width:150px">Biểu tượng${icoField('icon', n.icon)}</div><div class="field">Tiêu đề<input data-k="title" maxlength="40" value="${esc(n.title || '')}"></div><div class="field" style="max-width:130px">Chữ nổi bật<input data-k="highlight" maxlength="12" value="${esc(n.highlight || '')}"></div></div>
      <div class="row"><div class="field">Chữ trên bảng gỗ (mỗi dòng một câu ngắn, tối đa 5 dòng)<textarea data-k="board" rows="3">${esc((n.board || []).join('\n'))}</textarea></div><div class="field">Nội dung đầy đủ khi bấm đọc (mỗi dòng một đoạn)<textarea data-k="body" rows="3">${esc((n.body || []).join('\n'))}</textarea></div></div>
      <div class="row"><div class="field">Chữ ký<input data-k="signature" maxlength="40" value="${esc(n.signature || 'ACV · Bình An Tự')}"></div><div class="field">Hiện từ ngày<input type="date" data-k="showFrom" value="${esc(n.showFrom || '')}"></div><div class="field">Hiện đến ngày<input type="date" data-k="showUntil" value="${esc(n.showUntil || '')}"></div></div>
      <details><summary class="note" style="cursor:pointer">Vị trí trong cảnh (nâng cao)</summary><div class="row"><div class="field">Chọn nhanh<select data-spot><option value="">— giữ vị trí hiện tại —</option>${opt}</select></div><div class="field" style="max-width:100px">x<input type="number" step="0.1" data-k="x" value="${n.x}"></div><div class="field" style="max-width:100px">z<input type="number" step="0.1" data-k="z" value="${n.z}"></div><div class="field" style="max-width:110px">Hướng (độ)<input type="number" step="5" data-k="facing" value="${n.facing || 0}"></div><div class="field" style="max-width:110px">Bán kính (m)<input type="number" step="0.5" data-k="radius" value="${n.radius || 5}"></div></div><p class="note">Hướng 0 = mặt bảng nhìn về chính điện (bắc), 180 = nhìn về sân bay (nam). Đặt bảng bên lề đường để không chắn lối đi.</p></details></div>`).join('')}</div>
    <div class="row" style="margin-top:8px"><button class="btn" id="nAdd">＋ Thêm bảng</button><span style="flex:1"></span><button class="btn" id="nReset">Khôi phục mặc định</button><button class="btn primary" id="nSave">💾 Lưu & áp dụng</button></div></div>`;
  wireIcons(main());
  const collect = () => { $$('.notice-ed').forEach(ed => { const n = nList[Number(ed.dataset.i)];
    ed.querySelectorAll('[data-k]').forEach(f => { const k = f.dataset.k; if (k === 'enabled') n.enabled = f.checked; else if (k === 'board' || k === 'body') n[k] = f.value.split('\n').map(s => s.trim()).filter(Boolean); else if (['x', 'z', 'facing', 'radius'].includes(k)) n[k] = Number(f.value); else if (k === 'showFrom' || k === 'showUntil') { if (f.value) n[k] = f.value; else delete n[k]; } else n[k] = f.value; }); }); };
  $$('[data-spot]').forEach(s => s.onchange = () => { const p = SPOTS[s.value]; if (!p) return; const ed = s.closest('.notice-ed'); for (const k of ['x', 'z', 'facing']) ed.querySelector(`[data-k="${k}"]`).value = p[k]; });
  $$('[data-del]').forEach(b => b.onclick = () => { if (!confirm('Xóa bảng thông báo này khỏi danh sách? (chỉ áp dụng khi bấm Lưu)')) return; collect(); nList.splice(Number(b.dataset.del), 1); renderNotices(); });
  $('#nAdd').onclick = () => { collect(); nList.push({ id: 'bang-' + Date.now().toString(36), enabled: true, ...SPOTS['Ngoài cổng tam quan'], radius: 5, icon: '✦', title: 'THÔNG BÁO', board: [], highlight: '', body: [], signature: 'ACV · Bình An Tự' }); renderNotices(); toast('Đã thêm bảng mới ở cuối danh sách'); };
  $('#nSave').onclick = () => busy($('#nSave'), async () => { collect(); const r = await api('notices', { method: 'POST', body: { notices: nList } }); nList = r.notices; nSource = 'Đang dùng nội dung chỉnh trên trang quản trị (vừa lưu).'; renderNotices(); toast('Đã lưu · người chơi thấy khi tải lại trang'); });
  $('#nReset').onclick = () => { if (!confirm('Bỏ nội dung đã chỉnh, quay về nội dung mặc định trong file config/notices.json?')) return; busy($('#nReset'), async () => { await api('notices/reset', { method: 'POST', body: {} }); toast('Đã khôi phục mặc định'); notices(); }); };
}

// ---------------- Có gì mới (bảng cập nhật hiện một lần cho người chơi) ----------------
let cList = [], cSource = '';
const todayVN = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
async function changelog() {
  main().innerHTML = '<div class="empty">Đang tải…</div>';
  const r = await api('changelog');
  if (r.override?.updates) { cList = r.override.updates; cSource = `Đang dùng nội dung chỉnh trên trang quản trị (lưu lúc ${dt(r.updatedAt)}).`;
    // Đợt trong file mới hơn mọi đợt đã lưu (ra cùng bản cập nhật sau lần lưu cuối): game đã tự hiện; đưa vào đây để lần Lưu sau giữ luôn.
    const f = await fetch('/config/changelog.json', { cache: 'no-cache' }).then(x => x.json()).catch(() => ({ updates: [] })), ids = new Set(cList.map(u => u.id)), top = cList.reduce((m, u) => (u.id > m ? u.id : m), '');
    const extra = (f.updates || []).filter(u => u?.id && !ids.has(u.id) && u.id > top);
    if (extra.length) { cList = [...extra, ...cList]; cSource += ` Có ${extra.length} đợt mới từ bản cập nhật (đã hiện cho người chơi) — bấm Lưu để giữ vào bản chỉnh.`; } }
  else { const f = await fetch('/config/changelog.json', { cache: 'no-cache' }).then(x => x.json()).catch(() => ({ updates: [] })); cList = f.updates || []; cSource = 'Đang dùng nội dung mặc định trong file config/changelog.json.'; }
  cList = JSON.parse(JSON.stringify(cList)); renderChangelog();
}
function renderChangelog() {
  main().innerHTML = `<div class="panel"><h2>🆕 Có gì mới</h2><p class="note">${esc(cSource)} Đợt <b>đầu danh sách</b> là đợt mới nhất: người chơi cũ thấy bảng "Có gì mới" <b>một lần</b> khi đợt đầu đổi (thêm đợt mới); người mới không thấy. Xem lại ở ☰ → Có gì mới (4 đợt gần nhất). Lưu xong áp dụng ngay, không cần triển khai lại.</p>
    <div class="row"><button class="btn" id="cAdd">＋ Thêm đợt cập nhật mới (lên đầu)</button></div>
    <div id="cEds">${cList.map((u, i) => `<div class="notice-ed" data-u="${i}">
      <div class="row" style="align-items:flex-end"><div class="field">Tiêu đề<input data-c="title" maxlength="60" value="${esc(u.title || '')}"></div><div class="field" style="max-width:150px">Ngày hiển thị<input data-c="date" maxlength="20" placeholder="11/11/2026" value="${esc(u.date || '')}"></div>
        <div class="field" style="max-width:150px">Mã đợt<input data-c="id" maxlength="40" value="${esc(u.id || '')}" title="Không trùng nhau; đổi mã đợt đầu = người chơi thấy lại bảng"></div>
        <div class="cl-act"><button class="btn sm" data-umove="${i}:-1" ${i ? '' : 'disabled'} title="Lên trên">↑</button><button class="btn sm" data-umove="${i}:1" ${i < cList.length - 1 ? '' : 'disabled'} title="Xuống dưới">↓</button><button class="btn sm danger" data-udel="${i}">Xóa đợt</button></div></div>
      ${i === 0 ? '<p class="note">⭐ Đợt mới nhất — đang hiện cho người chơi.</p>' : ''}
      <div class="cl-items">${(u.items || []).map((it, j) => `<div class="cl-item" data-j="${j}">${icoField('icon', it.icon)}<input data-k="text" maxlength="300" value="${esc(it.text || '')}" placeholder="Một câu ngắn, viết cho người chơi"><button class="btn sm" data-imove="${i}:${j}:-1" ${j ? '' : 'disabled'} title="Lên">↑</button><button class="btn sm" data-imove="${i}:${j}:1" ${j < u.items.length - 1 ? '' : 'disabled'} title="Xuống">↓</button><button class="btn sm danger" data-idel="${i}:${j}" title="Xóa dòng">✕</button></div>`).join('')}</div>
      <button class="btn sm" data-iadd="${i}">＋ Thêm dòng</button></div>`).join('') || '<div class="empty">Chưa có đợt cập nhật nào.</div>'}</div>
    <div class="row" style="margin-top:8px"><span style="flex:1"></span><button class="btn" id="cReset">Khôi phục mặc định</button><button class="btn primary" id="cSave">💾 Lưu & áp dụng</button></div></div>`;
  wireIcons(main());
  const collect = () => { $$('#cEds [data-u]').forEach(ed => { const u = cList[Number(ed.dataset.u)];
    ed.querySelectorAll('[data-c]').forEach(f => { u[f.dataset.c] = f.value.trim(); });
    u.items = [...ed.querySelectorAll('.cl-item')].map(r => ({ icon: r.querySelector('[data-k="icon"]').value.trim(), text: r.querySelector('[data-k="text"]').value.trim() })); }); };
  const swap = (a, i, d) => { const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; };
  $('#cAdd').onclick = () => { collect(); const d = todayVN(), [y, m, dd] = d.split('-'); let id = d; while (cList.some(u => u.id === id)) id += '-b';
    cList.unshift({ id, date: `${dd}/${m}/${y}`, title: `Cập nhật ${Number(dd)}/${Number(m)}`, items: [{ icon: '🆕', text: '' }] }); renderChangelog(); toast('Đã thêm đợt mới ở đầu danh sách'); };
  $$('[data-umove]').forEach(b => b.onclick = () => { collect(); const [i, d] = b.dataset.umove.split(':').map(Number); swap(cList, i, d); renderChangelog(); });
  $$('[data-udel]').forEach(b => b.onclick = () => { const u = cList[Number(b.dataset.udel)]; if (!confirm(`Xóa đợt "${u.title || u.id}"? (chỉ áp dụng khi bấm Lưu)`)) return; collect(); cList.splice(Number(b.dataset.udel), 1); renderChangelog(); });
  $$('[data-iadd]').forEach(b => b.onclick = () => { collect(); cList[Number(b.dataset.iadd)].items.push({ icon: '✦', text: '' }); renderChangelog(); });
  $$('[data-imove]').forEach(b => b.onclick = () => { collect(); const [i, j, d] = b.dataset.imove.split(':').map(Number); swap(cList[i].items, j, d); renderChangelog(); });
  $$('[data-idel]').forEach(b => b.onclick = () => { collect(); const [i, j] = b.dataset.idel.split(':').map(Number); cList[i].items.splice(j, 1); renderChangelog(); });
  $('#cSave').onclick = () => busy($('#cSave'), async () => { collect();
    for (const u of cList) u.items = u.items.filter(it => it.text);
    const empty = cList.find(u => !u.items.length); if (empty) { toast(`Đợt "${empty.title || empty.id}" chưa có dòng nội dung nào`); return; }
    const r = await api('changelog', { method: 'POST', body: { updates: cList } }); cList = r.updates; cSource = 'Đang dùng nội dung chỉnh trên trang quản trị (vừa lưu).'; renderChangelog(); toast('Đã lưu · người chơi thấy khi tải lại trang'); });
  $('#cReset').onclick = () => { if (!confirm('Bỏ nội dung đã chỉnh, quay về nội dung mặc định trong file config/changelog.json?')) return; busy($('#cReset'), async () => { await api('changelog/reset', { method: 'POST', body: {} }); toast('Đã khôi phục mặc định'); changelog(); }); };
}

// ---------------- Nhật ký ----------------
const ACT = { login: 'Đăng nhập', login_denied: 'Đăng nhập bị từ chối', ban: 'Khóa tài khoản', unban: 'Mở khóa', rename: 'Đổi tên', rename_dedupe: 'Đánh số tên trùng', grant_sen: 'Cộng / trừ búp sen', grant_xp: 'Cộng / trừ XP (cấp)', delete: 'Xóa vĩnh viễn', report_dismiss: 'Bỏ qua báo cáo', report_hide: 'Ẩn tin nhắn bị báo cáo', report_ban: 'Khóa theo báo cáo', feedback_done: 'Xử lý góp ý', notices_save: 'Lưu bảng thông báo', notices_reset: 'Khôi phục thông báo', changelog_save: 'Lưu "Có gì mới"', changelog_reset: 'Khôi phục "Có gì mới"' };
async function log() {
  main().innerHTML = '<div class="empty">Đang tải…</div>';
  const r = await api('log');
  main().innerHTML = `<div class="panel"><h2>🧾 Nhật ký quản trị</h2><p class="note">200 thao tác gần nhất.</p><table><thead><tr><th>Lúc</th><th>Quản trị viên</th><th>Thao tác</th><th>Đối tượng</th><th>Chi tiết</th></tr></thead><tbody>${r.rows.map(x => `<tr><td>${dt(x.created_at)}</td><td data-l="Người làm">${esc(x.admin)}</td><td data-l="Thao tác">${esc(ACT[x.action] || x.action)}</td><td data-l="Đối tượng">${x.target && /^[A-Z0-9]{8}$/.test(x.target) ? `<button class="linkbtn" data-u="${esc(x.target)}">BA-${esc(x.target)}</button>` : esc(x.target || '')}</td><td data-l="Chi tiết">${esc(x.detail || '')}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">Chưa có</td></tr>'}</tbody></table></div>`;
  $$('[data-u]').forEach(b => b.onclick = e => { e.stopPropagation(); openUser(b.dataset.u); });
}

// Mở trang: đã có phiên quản trị thì vào thẳng; chưa có thì api() tự hiện màn đăng nhập (401).
start().catch(e => { if ($('#login').hidden && $('#app').hidden) showLogin(e.message); });
