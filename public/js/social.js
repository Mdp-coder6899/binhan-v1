// =====================================================================
// CỘNG ĐỒNG · TIN RIÊNG · BẠN ĐỒNG TU · XẾP HẠNG · NHIỆM VỤ · GÓP Ý
// =====================================================================
import { ITEMS, questsForDay, GREETINGS, REPORT_REASONS, FEEDBACK_TYPES, SCHOOLS, ACTIONS, rankFor, checkText, PET_SPECIES } from './catalog.js';
import { lotusGlow } from './stage.js';

const fmtTime = t => { const d = new Date(t), n = new Date(); const hm = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === n.toDateString() ? hm : `${d.getDate()}/${d.getMonth() + 1} ${hm}`; };
const code = id => 'BA-' + id;

export function initSocial(ctx) {
  const { $, $$, showModal, toast, esc, data, save, Online } = ctx;
  let poll = null; const stopPoll = () => { clearInterval(poll); poll = null; };
  const offline = () => `<div class="card offline"><b>🌐 Chưa kết nối máy chủ cộng đồng</b><p>Trò chuyện, kết bạn, tặng quà, bảng xếp hạng và búp sen cần máy chủ (Cloudflare Pages + D1, hoặc máy chủ thử cục bộ <code>node dev-server.mjs</code>). Các hoạt động trong chùa vẫn dùng bình thường và lưu trên thiết bị.</p>${Online.enabled ? '' : '<p class="note">Bạn đang tắt “Tham gia cộng đồng” trong Cài đặt.</p>'}</div>`;
  const err = e => toast(e?.message || 'Có lỗi, thử lại sau');
  const hallNote = () => ctx.zone() === 'hall' ? '<p class="hall-note">🙏 Trong chính điện xin giữ yên lặng. Ra sân chùa để gửi tin nhé.</p>' : '';

  // ------------------------------------------------------------------ Cộng đồng
  function openCommunity(tab = 'chat', arg) {
    stopPoll();
    const u = Online.me?.unread || {};
    showModal('💬 Cộng đồng', `<div class="tabs" role="tablist">
      <button data-tab="chat">Trò chuyện</button><button data-tab="dm">Tin riêng${u.dm ? `<i class="badge">${u.dm}</i>` : ''}</button>
      <button data-tab="friends">Bạn đồng tu${u.requests || u.gifts ? `<i class="badge">${(u.requests || 0) + (u.gifts || 0)}</i>` : ''}</button><button data-tab="rank">Xếp hạng</button></div><div id="tabBody"></div>`);
    ctx.setCleanup(stopPoll);
    $$('[data-tab]').forEach(b => b.onclick = () => showTab(b.dataset.tab));
    showTab(tab, arg);
  }
  function showTab(tab, arg) {
    stopPoll(); $$('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    const body = $('#tabBody'); if (!body) return;
    if (!Online.live) { body.innerHTML = offline(); return; }
    ({ chat: tabChat, dm: tabDM, friends: tabFriends, rank: tabRank, thread: tabThread })[tab](body, arg);
  }
  // Tin kêu gọi đi thuyền do máy chủ soạn (boat/call) bắt đầu bằng "🚣 Mời cùng đi Thuyền vòng quanh Tự" (tin cũ: "… vòng quanh chùa") → thêm nút tới bến.
  const isBoatCall = m => typeof m.text === 'string' && m.text.startsWith('🚣 Mời cùng đi Thuyền vòng quanh ');
  function msgHtml(m, showReport = true) {
    const boat = isBoatCall(m) && !m.mine && ctx.goBoat && Date.now() - m.at < 20 * 60000 ? `<button class="small-btn primary go-boat">🚣 Tới bến thuyền</button>` : '';
    return `<div class="msg ${m.mine ? 'mine' : ''}" data-mid="${m.id}"><button class="who" data-uid="${m.sender}">${esc(m.name)}</button><span class="txt">${esc(m.text)}</span>${boat}<span class="when">${fmtTime(m.at)}${!m.mine && showReport ? ` · <button class="flag" data-flag="${m.id}" data-uid="${m.sender}" title="Báo cáo">⚑</button>` : ''}</span></div>`;
  }
  function wireMsgs(root) {
    root.querySelectorAll('.go-boat').forEach(b => b.onclick = () => ctx.goBoat());
    root.querySelectorAll('.who').forEach(b => b.onclick = () => openProfile(b.dataset.uid));
    root.querySelectorAll('[data-flag]').forEach(b => b.onclick = () => openReport(b.dataset.uid, Number(b.dataset.flag)));
  }
  function composer(id, ph) {
    const hall = ctx.zone() === 'hall';
    return `${hallNote()}<form class="composer" id="${id}"><input maxlength="200" placeholder="${hall ? 'Ra sân chùa để trò chuyện' : ph}" ${hall ? 'disabled' : ''} autocomplete="off"><button class="small-btn primary" ${hall ? 'disabled' : ''}>Gửi</button></form>`;
  }
  function bindComposer(id, send) {
    const f = $('#' + id); if (!f) return; const inp = f.querySelector('input');
    f.onsubmit = async e => { e.preventDefault(); const c = checkText(inp.value, { max: 200 }); if (!c.ok) { toast(c.message); return; }
      if (ctx.zone() === 'hall') { toast('Trong chính điện xin giữ yên lặng 🙏'); return; }
      const btn = f.querySelector('button'); btn.disabled = true;
      try { await send(c.text); inp.value = ''; } catch (e2) { err(e2); } finally { btn.disabled = false; inp.focus(); } };
  }
  function tabChat(body) {
    const here = (ctx.peers ? ctx.peers() : []).sort((a, b) => a.dist - b.dist).slice(0, 12);
    body.innerHTML = `<p class="note" style="margin:0 0 6px">🌐 ${here.length ? `${here.length} đồng tu đang ở chùa — chạm tên để làm quen:` : 'Chưa có đồng tu nào khác đang ở chùa. Nhãn tên xanh trên đầu nhân vật là người chơi thật.'}</p>${here.length ? `<div class="peers-now">${here.map(p => `<button data-uid="${p.id}">${esc(p.name)}</button>`).join('')}</div>` : ''}
      <div class="chat-list selectable" id="chatList"><p class="note">Đang tải…</p></div>${composer('chatForm', 'Gửi lời chào tới mọi người…')}<p class="note">Giữ lời lẽ hiền hòa. Tin nhắn có thể bị ẩn khi nhiều người báo cáo. Không chia sẻ số điện thoại, địa chỉ hay thông tin riêng.</p>`;
    body.querySelectorAll('.peers-now [data-uid]').forEach(b => b.onclick = () => openProfile(b.dataset.uid));
    let last = 0; const list = $('#chatList');
    const load = async () => { try { const r = await Online.api('chat/community?after=' + last); if (!list.isConnected) return stopPoll();
      if (!last) list.innerHTML = r.messages.length ? '' : '<p class="note">Chưa có lời chào nào. Hãy là người đầu tiên 🙏</p>';
      if (r.messages.length) { if (!last) list.innerHTML = ''; list.insertAdjacentHTML('beforeend', r.messages.map(m => msgHtml(m)).join('')); last = r.messages[r.messages.length - 1].id; wireMsgs(list); list.scrollTop = list.scrollHeight; } } catch (e) { if (!last) list.innerHTML = `<p class="note">${esc(e.message)}</p>`; } };
    load(); poll = setInterval(load, 4000);
    bindComposer('chatForm', async text => { await Online.api('chat/community', { method: 'POST', body: { text, zone: ctx.zone() } }); await load(); });
  }
  async function tabDM(body) {
    body.innerHTML = '<p class="note">Đang tải…</p>';
    try { const r = await Online.api('chat/threads');
      body.innerHTML = r.threads.length ? `<div class="thread-list">${r.threads.map(t => `<button class="thread" data-peer="${t.id}"><span class="avatar">${esc(t.name.slice(0, 1).toUpperCase())}</span><span><b>${esc(t.name)}</b><small>${t.mine ? 'Bạn: ' : ''}${esc(t.last)}</small></span>${t.unread ? `<i class="badge">${t.unread}</i>` : ''}</button>`).join('')}</div>`
        : '<p class="note">Chưa có tin riêng. Mở hồ sơ một đồng tu (chạm vào tên trong Trò chuyện hoặc Bạn đồng tu) để gửi lời làm quen.</p>';
      body.querySelectorAll('[data-peer]').forEach(b => b.onclick = () => showTab('thread', b.dataset.peer));
    } catch (e) { body.innerHTML = `<p class="note">${esc(e.message)}</p>`; }
  }
  function tabThread(body, peer) {
    $$('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === 'dm'));
    body.innerHTML = `<div class="thread-head"><button class="small-btn" id="dmBack">←</button><b id="dmName">…</b><button class="small-btn" id="dmProfile">Hồ sơ</button></div><div class="chat-list selectable" id="dmList"></div>${composer('dmForm', 'Viết tin riêng…')}<p class="note" id="dmNote"></p>`;
    $('#dmBack').onclick = () => showTab('dm'); $('#dmProfile').onclick = () => openProfile(peer);
    let last = 0; const list = $('#dmList');
    const load = async () => { try { const r = await Online.api(`chat/dm/${peer}?after=${last}`); if (!list.isConnected) return stopPoll();
      $('#dmName').textContent = r.peer.name; $('#dmNote').textContent = r.friend ? '' : 'Chưa là bạn đồng tu: mỗi ngày gửi được tối đa 3 lời làm quen.';
      if (r.messages.length) { list.insertAdjacentHTML('beforeend', r.messages.map(m => msgHtml(m)).join('')); last = r.messages[r.messages.length - 1].id; wireMsgs(list); list.scrollTop = list.scrollHeight; Online.refresh(); }
      else if (!last) list.innerHTML = '<p class="note">Hãy bắt đầu bằng một lời chào thân thiện.</p>'; } catch (e) { list.innerHTML = `<p class="note">${esc(e.message)}</p>`; stopPoll(); } };
    load(); poll = setInterval(load, 4000);
    bindComposer('dmForm', async text => { await Online.api('chat/dm/' + peer, { method: 'POST', body: { text, zone: ctx.zone() } }); if (!last) list.innerHTML = ''; await load(); });
  }
  async function tabFriends(body) {
    body.innerHTML = '<p class="note">Đang tải…</p>';
    try {
      const [f, g] = await Promise.all([Online.api('friends'), Online.api('gifts')]); Online.refresh();
      const row = (x, extra) => `<div class="friend"><button class="who-row" data-uid="${x.id}"><span class="avatar">${esc(x.name.slice(0, 1).toUpperCase())}</span><span><b>${esc(x.name)}</b><small>${esc(x.unit)} · Cấp ${x.level}${x.online ? ' · <i class="dot-on"></i> đang ở chùa' : ''}</small></span></button>${extra}</div>`;
      body.innerHTML = `<div class="card mycode">Mã đồng tu của bạn: <b>${code(f.me)}</b> <button class="small-btn" id="copyCode">Chép</button></div>
        <form class="composer" id="addFriend"><input placeholder="Nhập mã đồng tu, ví dụ BA-7K3M9QXA" maxlength="12" autocomplete="off"><button class="small-btn primary">Kết bạn</button></form>
        ${f.incoming.length ? `<h4>Lời mời kết bạn</h4>${f.incoming.map(x => row(x, `<span class="acts"><button class="small-btn primary" data-accept="${x.id}">Nhận</button><button class="small-btn" data-decline="${x.id}">Bỏ qua</button></span>`)).join('')}` : ''}
        <h4>Bạn đồng tu (${f.friends.length})</h4>${f.friends.length ? f.friends.map(x => row(x, `<span class="acts"><button class="small-btn" data-chat="${x.id}" title="Tin riêng">💬</button><button class="small-btn" data-gift="${x.id}" title="Tặng quà">🎁</button></span>`)).join('') : '<p class="note">Chưa có bạn đồng tu. Gửi mã của bạn cho đồng nghiệp hoặc chạm vào tên trong phần Trò chuyện.</p>'}
        ${f.outgoing.length ? `<h4>Đang chờ đồng ý</h4>${f.outgoing.map(x => row(x, '<span class="pill dim">Đã mời</span>')).join('')}` : ''}
        <h4>Quà đã nhận</h4>${g.gifts.length ? `<div class="gift-list">${g.gifts.map(x => `<div class="gift ${x.isNew ? 'new' : ''}">${ITEMS[x.item]?.emoji || '🎁'} <b>${esc(ITEMS[x.item]?.name || x.item)}</b> từ <button class="who" data-uid="${x.from.id}">${esc(x.from.name)}</button><small>${fmtTime(x.at)}</small></div>`).join('')}</div>` : '<p class="note">Chưa có quà.</p>'}`;
      $('#copyCode').onclick = async () => { try { await navigator.clipboard.writeText(code(f.me)); toast('Đã chép mã đồng tu'); } catch { toast(code(f.me)); } };
      $('#addFriend').onsubmit = async e => { e.preventDefault(); const v = e.target.querySelector('input').value; try { const r = await Online.api('friends/request', { method: 'POST', body: { to: v } }); toast(r.status === 'accepted' ? `Đã là bạn đồng tu với ${r.name}` : `Đã gửi lời mời tới ${r.name}`); tabFriends(body); } catch (e2) { err(e2); } };
      body.querySelectorAll('[data-uid]').forEach(b => b.onclick = () => openProfile(b.dataset.uid));
      body.querySelectorAll('[data-accept],[data-decline]').forEach(b => b.onclick = async () => { try { await Online.api('friends/respond', { method: 'POST', body: { from: b.dataset.accept || b.dataset.decline, accept: !!b.dataset.accept } }); toast(b.dataset.accept ? 'Đã kết bạn đồng tu 🙏' : 'Đã bỏ qua lời mời'); tabFriends(body); } catch (e2) { err(e2); } });
      body.querySelectorAll('[data-chat]').forEach(b => b.onclick = () => showTab('thread', b.dataset.chat));
      body.querySelectorAll('[data-gift]').forEach(b => b.onclick = () => openGift(b.dataset.gift, () => openCommunity('friends')));
    } catch (e) { body.innerHTML = `<p class="note">${esc(e.message)}</p>`; }
  }
  // Thú cưng trên bảng xếp hạng: bé đang theo chân hiện kèm tên, các bé còn lại chỉ hiện biểu tượng (rê chuột / giữ để xem tên).
  const petIcon = p => PET_SPECIES[ITEMS[p.item]?.species]?.icon || '🐾';
  const petLine = pets => {
    if (!pets?.length) return '';
    const [first, ...rest] = pets, all = pets.map(p => `${p.name}${p.follow ? ' (đang theo chân)' : ''}`).join(', ');
    return `<span class="rank-pets" title="Thú cưng: ${esc(all)}">${petIcon(first)} ${esc(first.name)}${rest.length ? ' ' + rest.map(petIcon).join('') : ''}</span>`;
  };
  const RANK_TIERS = [{ to: 10, cls: 'gold', label: '🏆 Top 10' }, { to: 20, cls: 'brown', label: '🏅 Top 11 – 20' }, { to: 50, cls: '', label: '🪷 Hạng 21 – 50' }];
  // Mục tiêu kế tiếp: chưa vào bảng → Top 50; trong 21–50 → Top 20; trong 11–20 → Top 10. cut[N] = điểm người đang đứng hạng N.
  function rankGoal(r, unit) {
    const rk = r.me.rank, my = Number(r.me.score) || 0, cut = r.cut || {};
    if (rk && rk <= 10) return '🏆 Bạn đang trong Top 10 — giữ vững nhịp tu tập nhé.';
    const target = rk && rk <= 20 ? 10 : rk && rk <= 50 ? 20 : 50, c = cut[target];
    if (c == null) return `Top ${target} còn chỗ trống — mỗi hoạt động đều đưa bạn lên bảng.`;
    const need = Number(c) - my + 1;
    return need > 0 ? `Còn <b>${need.toLocaleString('vi-VN')} ${unit}</b> nữa để vào Top ${target}.` : `Sắp vào Top ${target} — bảng cập nhật sau ít phút.`;
  }
  // Bảng Búp sen: "Số dư" (búp sen đang có) · "Tất cả" (búp sen đã kiếm = XP). Bảng Công quả: "7 ngày qua" · "Tất cả".
  async function tabRank(body, opt) {
    opt = { board: 'sen', period: 'balance', ...(opt || {}) };
    const sen = opt.board === 'sen'; if (opt.period !== 'all') opt = { ...opt, period: sen ? 'balance' : '7d' };
    body.innerHTML = `<div class="seg"><button data-b="sen">🪷 Búp sen</button><button data-b="congqua">🧹 Công quả</button></div><div class="seg">${sen ? '<button data-p="balance">Số dư</button>' : '<button data-p="7d">7 ngày qua</button>'}<button data-p="all">${sen ? 'Đã kiếm (tất cả)' : 'Tất cả'}</button></div><div id="rankList"><p class="note">Đang tải…</p></div>`;
    body.querySelectorAll('[data-b]').forEach(b => { b.classList.toggle('on', b.dataset.b === opt.board); b.onclick = () => tabRank(body, { ...opt, board: b.dataset.b }); });
    body.querySelectorAll('[data-p]').forEach(b => { b.classList.toggle('on', b.dataset.p === opt.period); b.onclick = () => tabRank(body, { ...opt, period: b.dataset.p }); });
    try { const r = await Online.api(`leaderboard?board=${opt.board}&period=${opt.period}`); const unit = opt.board === 'sen' ? '🪷' : 'việc';
      const row = x => `<li class="${x.me ? 'me' : ''}"><span class="no">${x.rank <= 3 ? ['🥇', '🥈', '🥉'][x.rank - 1] : x.rank}</span><button class="who" data-uid="${esc(x.id)}" data-rank="${Number(x.rank) || ''}">${esc(x.name)}${x.me ? ' <em>(bạn)</em>' : ''}</button><small>${esc(x.unit)} · Cấp ${Number(x.level) || 1}${x.pets?.length ? ' · ' + petLine(x.pets) : ''}</small><b>${Number(x.score).toLocaleString('vi-VN')} ${unit}</b></li>`;
      // Ba bậc để phấn đấu: Top 10 (nền vàng), Top 11–20 (nền nâu), 21–50 (như cũ).
      let from = 0;
      const tiers = RANK_TIERS.map(t => { const rows = r.rows.filter(x => x.rank > from && x.rank <= t.to), start = from + 1; from = t.to;
        return rows.length ? `<section class="rank-tier ${t.cls}"><h5>${t.label}</h5><ol class="rank" start="${start}">${rows.map(row).join('')}</ol></section>` : ''; }).join('');
      $('#rankList').innerHTML = (r.rows.length ? tiers : '<p class="note">Chưa có ai trong bảng này.</p>')
        + `<div class="card rank-me">Bạn: <b>${Number(r.me.score).toLocaleString('vi-VN')} ${unit}</b>${r.me.rank ? ` · hạng ${r.me.rank}` : ''}<small>${rankGoal(r, unit)}</small></div><p class="note">${sen ? (opt.period === 'balance' ? 'Tab “Số dư” xếp theo số búp sen đang có (đổi vật phẩm, góp quỹ sẽ làm giảm). ' : 'Tab “Đã kiếm” xếp theo tổng búp sen kiếm được từ trước tới nay, cũng là XP quyết định cấp. ') : ''}Búp sen là điểm tu tập trong ứng dụng, không có giá trị tiền thật và không đồng nhất với công đức. Hãy tu tập vừa sức, không biến thời lượng thành cuộc đua.</p>`;
      // Hồ sơ mở từ đây nhớ cả danh sách → có nút ‹ › sang hạng kề bên và "← Bảng xếp hạng" quay về đúng bảng / mốc thời gian đang xem.
      const list = r.rows.map(x => ({ id: x.id, rank: Number(x.rank) || 0, name: x.name })), back = () => openCommunity('rank', opt);
      $('#rankList').querySelectorAll('[data-uid]').forEach(b => b.onclick = () => { const i = list.findIndex(x => x.id === b.dataset.uid); openProfile(b.dataset.uid, Number(b.dataset.rank) || 0, i >= 0 ? { list, i, back } : null); });
    } catch (e) { $('#rankList').innerHTML = `<p class="note">${esc(e.message)}</p>`; }
  }

  // ------------------------------------------------------------------ Hồ sơ đồng tu
  // Khung nhân vật 3D trong hồ sơ (dùng bộ vẽ xem trước của Tủ đồ qua ctx.renderAvatar), có hào quang theo cấp.
  // KHÔNG tự xoay: người xem kéo chuột / vuốt ngang để xoay 360°, hoặc dùng phím ← → khi khung đang được chọn. Thả tay thì quay chậm dần rồi dừng.
  // Sân khấu (js/stage.js + CSS .pf-stage): nhân vật đứng trên đài sen; mở từ Bảng xếp hạng thì đài sen + vòng hào quang sau đầu
  // đổi màu theo hạng: Top 1 vàng · Top 2 bạc · Top 3 đồng · Top 4–10 vàng nhạt · Top 11–20 nâu đồng · từ 21 / mở chỗ khác: sen hồng, không hào quang.
  // Hào quang cấp 50–99 của nhân vật giữ nguyên. Thú cưng (tối đa 4 bé) chạy / bò / bay vòng quanh.
  const stageTier = rank => !rank ? '' : rank <= 3 ? 'r' + rank : rank <= 10 ? 'r10' : rank <= 20 ? 'r20' : '';
  let pfRaf = 0;
  function viewAvatar(cv, eq, level, { tier = '', glow = 0, pets = [] } = {}) {
    cancelAnimationFrame(pfRaf); if (!cv || !ctx.renderAvatar) return;
    const slow = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Có thú cưng → vẽ liên tục ~25 khung/giây; hào quang cấp ≥ 50 → ~12 khung/giây; còn lại chỉ vẽ khi người xem xoay.
    const every = slow ? 0 : pets.length ? 40 : level >= 50 ? 80 : 0;
    // Mở ra nhìn chính diện, hơi nghiêng như Tủ đồ.
    let ang = Math.PI - .45, vel = 0, drag = null, dirty = true, last = 0, broken = false;
    const draw = now => { try { ctx.renderAvatar(cv, eq, { rot: ang, level, cushion: false, lotus: true, tier, glow, pets, still: slow, t: now / 1000, w: 200, h: 250 }); } catch (e) { console.warn(e); broken = true; } };
    const tick = now => {
      if (!cv.isConnected || broken) return; pfRaf = requestAnimationFrame(tick);
      const dt = last ? Math.min(.1, (now - last) / 1000) : 0;
      if (!drag && Math.abs(vel) > .02) { ang += vel * dt; vel *= Math.pow(.04, dt); dirty = true; } else if (!drag) vel = 0; // quán tính sau khi thả tay
      if (!dirty && !(every && now - last > every)) return;
      last = now; dirty = false; draw(now);
    };
    pfRaf = requestAnimationFrame(tick);
    const hint = cv.parentElement?.querySelector('.pf-hint'), seen = () => hint?.classList.add('gone');
    cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, t: performance.now(), id: e.pointerId }; vel = 0; try { cv.setPointerCapture(e.pointerId); } catch { } cv.classList.add('grabbing'); seen(); });
    cv.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const now = performance.now(), dx = e.clientX - drag.x, d = dx * .012;
      ang += d; vel = d / Math.max(.008, (now - drag.t) / 1000); drag.x = e.clientX; drag.t = now; dirty = true; });
    const up = e => { if (!drag || e.pointerId !== drag.id) return; if (performance.now() - drag.t > 90) vel = 0; vel = Math.max(-9, Math.min(9, slow ? 0 : vel)); drag = null; cv.classList.remove('grabbing'); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('keydown', e => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault(); ang += (e.key === 'ArrowLeft' ? -1 : 1) * Math.PI / 8; dirty = true; seen(); });
  }
  // Mở từ Bảng xếp hạng: nav = { list: [{ id, rank, name }], i, back } → thanh "← Bảng xếp hạng" + ‹ › xem hồ sơ hạng trước / sau.
  async function openProfile(id, rank = 0, nav = null) {
    stopPoll();
    if (!Online.live) { showModal('Hồ sơ đồng tu', offline()); return; }
    const navHtml = () => {
      if (!nav) return '';
      const prev = nav.list[nav.i - 1], next = nav.list[nav.i + 1];
      const b = (x, idn, txt) => x ? `<button class="small-btn" id="${idn}" title="Hồ sơ hạng ${x.rank}: ${esc(x.name)}">${txt}</button>` : `<button class="small-btn" disabled>${txt}</button>`;
      return `<div class="pf-nav"><button class="small-btn" id="pfBack">← Bảng xếp hạng</button><span class="pf-step">${b(prev, 'pfPrev', '‹')}<small>Hạng ${rank}</small>${b(next, 'pfNext', '›')}</span></div>`;
    };
    const wireNav = () => {
      if (!nav) return;
      const go = j => { const x = nav.list[j]; if (x) openProfile(x.id, x.rank, { ...nav, i: j }); };
      $('#pfBack').onclick = () => nav.back();
      if ($('#pfPrev')) $('#pfPrev').onclick = () => go(nav.i - 1);
      if ($('#pfNext')) $('#pfNext').onclick = () => go(nav.i + 1);
    };
    const again = () => openProfile(id, rank, nav);
    showModal('Hồ sơ đồng tu', navHtml() + '<p class="note">Đang tải…</p>'); wireNav();
    let p; try { p = await Online.api('users/' + id); } catch (e) { showModal('Hồ sơ đồng tu', navHtml() + `<p>${esc(e.message)}</p>`); wireNav(); return; }
    const u = p.user, eq = u.equip, inv = Online.me?.inventory || {};
    const item = (slot, label) => eq[slot] ? `<div class="eq"><span class="sw" style="background:${ITEMS[eq[slot]]?.color || '#777'}"></span><span><small>${label}</small><b>${esc(ITEMS[eq[slot]]?.name || '')}</b></span></div>` : '';
    const friendBtn = p.self ? '' : p.friend === 'accepted' ? '<button class="small-btn" id="pFriend" disabled>✓ Bạn đồng tu</button>' : p.friend === 'outgoing' ? '<button class="small-btn" disabled>Đã gửi lời mời</button>' : p.friend === 'incoming' ? '<button class="small-btn primary" id="pAccept">Nhận lời kết bạn</button>' : '<button class="small-btn primary" id="pFriend">🤝 Kết bạn đồng tu</button>';
    const hall = ctx.zone() === 'hall';
    showModal(p.self ? 'Hồ sơ của bạn' : 'Hồ sơ đồng tu', `${navHtml()}<div class="profile-head"><span class="avatar big">${esc(u.name.slice(0, 1).toUpperCase())}</span><div><b class="pname">${esc(u.name)}</b><small>${u.school ? '🪷 ' + SCHOOLS[u.school].name + ' · ' : ''}Cấp ${u.level} · ${rankFor(u.level)}</small><small>${esc(u.unit)} · ${code(u.id)}</small></div></div>
      <div class="stat3"><div><b>${p.stats.lay}</b><small>lạy</small></div><div><b>${p.stats.rounds}</b><small>chuỗi hạt</small></div><div><b>${p.stats.streak}</b><small>ngày liên tiếp</small></div></div>
      <h4>Đang trang bị</h4><div class="pf-eq"><div class="pf-stage ${stageTier(rank)}" style="--lg:${lotusGlow(rank)}"><span class="pf-glow" aria-hidden="true"></span><span class="pf-halo" aria-hidden="true"></span><canvas id="pfCv" width="200" height="250" tabindex="0" role="img" aria-label="Nhân vật của ${esc(u.name)}. Kéo ngang hoặc dùng phím mũi tên trái phải để xoay"></canvas><span class="pf-hint" aria-hidden="true">↔ Kéo để xoay</span>${rank ? `<span class="pf-rank">${rank <= 3 ? ['🥇', '🥈', '🥉'][rank - 1] : '🏆'} Hạng ${rank}</span>` : ''}${u.level >= 50 ? `<span class="pf-aura">✨ Hào quang cấp ${u.level}</span>` : ''}</div>
        <div class="eq-list">${item('ao', 'Áo')}${item('trang', 'Tràng hạt')}${item('mu', 'Mũ / khăn')}${item('dem', 'Bồ đoàn')}</div></div>
      ${p.pets?.length ? `<h4>Thú cưng (${p.pets.length})</h4><div class="pf-pets">${p.pets.map(x => `<span class="pill">${petIcon(x)} <b>${esc(x.name)}</b>${x.name !== ITEMS[x.item]?.name ? ` <small>${esc(ITEMS[x.item]?.name || '')}</small>` : ''}${x.follow ? ' · 🐾 đang theo chân' : ''}</span>`).join('')}</div>` : ''}
      ${p.self ? '' : `${p.blocked ? '<p class="hall-note">Bạn đang chặn đồng tu này.</p>' : `
      <h4>Trò chuyện làm quen</h4>${hall ? '<p class="hall-note">🙏 Trong chính điện xin giữ yên lặng. Ra sân chùa để gửi lời làm quen.</p>' : ''}
      <form class="composer" id="pMsg"><input maxlength="200" placeholder="${hall ? 'Ra sân chùa để trò chuyện' : 'Gửi một lời chào làm quen…'}" ${hall ? 'disabled' : ''} autocomplete="off"><button class="small-btn primary" ${hall ? 'disabled' : ''}>Gửi</button></form>
      ${p.friend === 'accepted' ? '' : '<p class="note">Chưa là bạn đồng tu: tối đa 3 lời làm quen mỗi ngày.</p>'}
      <h4>Gửi lời chúc</h4><div class="chips">${GREETINGS.map((g, i) => `<button class="chip" data-greet="${i}" ${hall ? 'disabled' : ''}>${g}</button>`).join('')}</div>
      <div class="row"><button class="small-btn" id="pGift">🪔 Tặng hương <b>${inv.qua_huong || 0}</b></button>${friendBtn}</div>
      ${p.friend === 'accepted' ? '' : '<p class="note">Kết bạn đồng tu để tặng quà cho nhau.</p>'}`}
      <div class="row small"><button class="link-btn" id="pReport">Báo tên / nội dung chưa phù hợp</button><button class="link-btn" id="pBlock">${p.blocked ? 'Bỏ chặn' : 'Chặn đồng tu này'}</button></div>`}`);
    // Thú cưng trên sân khấu: bé đang theo chân (mặc trang phục đang đeo) + các bé khác, tối đa 4 (stage.js tự cắt).
    viewAvatar($('#pfCv'), eq, u.level, { tier: stageTier(rank), glow: lotusGlow(rank), pets: (p.pets || []).map(x => ({ item: x.item, wear: x.follow ? eq.thuphuc || null : null })) }); wireNav();
    if (p.self) return;
    const sendDM = async text => { try { await Online.api('chat/dm/' + u.id, { method: 'POST', body: { text, zone: ctx.zone() } }); toast(`Đã gửi tới ${u.name}`); } catch (e) { err(e); } };
    const f = $('#pMsg'); if (f) f.onsubmit = async e => { e.preventDefault(); const inp = f.querySelector('input'); const c = checkText(inp.value); if (!c.ok) return toast(c.message); await sendDM(c.text); inp.value = ''; };
    $$('[data-greet]').forEach(b => b.onclick = () => sendDM(GREETINGS[Number(b.dataset.greet)]));
    if ($('#pGift')) $('#pGift').onclick = () => p.friend === 'accepted' ? openGift(u.id, () => again(), 'qua_huong') : toast('Kết bạn đồng tu để tặng quà cho nhau');
    if ($('#pFriend') && !$('#pFriend').disabled) $('#pFriend').onclick = async () => { try { const r = await Online.api('friends/request', { method: 'POST', body: { to: u.id } }); toast(r.status === 'accepted' ? 'Đã là bạn đồng tu 🙏' : 'Đã gửi lời mời kết bạn'); again(); } catch (e) { err(e); } };
    if ($('#pAccept')) $('#pAccept').onclick = async () => { try { await Online.api('friends/respond', { method: 'POST', body: { from: u.id, accept: true } }); toast('Đã kết bạn đồng tu 🙏'); again(); } catch (e) { err(e); } };
    $('#pReport').onclick = () => openReport(u.id);
    $('#pBlock').onclick = async () => { if (!p.blocked && !confirm(`Chặn ${u.name}? Hai bên sẽ không nhắn tin, tặng quà; tin cộng đồng của người này sẽ bị ẩn với bạn.`)) return;
      try { await Online.api('block', { method: 'POST', body: { id: u.id, block: !p.blocked } }); toast(p.blocked ? 'Đã bỏ chặn' : 'Đã chặn'); again(); } catch (e) { err(e); } };
  }
  function openReport(uid, messageId) {
    showModal('Báo cáo', `<p>Cảm ơn bạn giúp giữ không gian chùa an lành. Chọn lý do:</p><div class="row">${Object.entries(REPORT_REASONS).map(([k, v]) => `<button class="small-btn" data-reason="${k}">${v}</button>`).join('')}</div><textarea id="repNote" maxlength="200" placeholder="Ghi chú thêm (không bắt buộc)"></textarea><p class="note">Báo cáo được lưu để người quản lý xem xét. Tin nhắn bị nhiều người báo cáo sẽ tạm ẩn.</p>`);
    $$('[data-reason]').forEach(b => b.onclick = async () => { try { await Online.api('report', { method: 'POST', body: { target: uid, reason: b.dataset.reason, messageId, note: $('#repNote').value || undefined } }); toast('Đã gửi báo cáo, cảm ơn bạn 🙏'); ctx.closeModal(); } catch (e) { err(e); } });
  }
  function openGift(to, back, preset) {
    const inv = Online.me?.inventory || {};
    const gifts = Object.entries(ITEMS).filter(([, it]) => it.gift);
    showModal('🎁 Tặng quà', `<p>Chọn món để tặng. Món tặng được lấy từ túi đồ của bạn; có thể đổi thêm trong Túi đồ.</p><div class="gift-pick">${gifts.map(([id, it]) => `<button class="gift-opt ${preset === id ? 'on' : ''}" data-item="${id}" ${inv[id] ? '' : 'disabled'}><span>${it.emoji}</span><b>${it.name}</b><small>Còn ${inv[id] || 0}</small></button>`).join('')}</div><div class="row"><button class="small-btn" id="gBack">← Quay lại</button><button class="small-btn" id="gBag">🎒 Túi đồ</button></div>`);
    $$('[data-item]').forEach(b => b.onclick = async () => { b.disabled = true; try { await Online.gift(to, b.dataset.item); toast(`Đã tặng ${ITEMS[b.dataset.item].name.toLowerCase()} 🙏`); back(); } catch (e) { err(e); b.disabled = false; } });
    $('#gBack').onclick = back; $('#gBag').onclick = () => ctx.openBag('qua');
  }

  // ------------------------------------------------------------------ Nhiệm vụ
  // Thẻ mời ghé Thư Hiên cuối bảng nhiệm vụ: nổi bật (viền vàng, nút chính) khi đã nhận đủ thưởng mọi nhiệm vụ trong ngày.
  const relaxCard = done => { const D = ACTIONS.doc;
    return `<div class="quest-relax ${done ? 'done' : ''}"><b>${done ? '🎉 Đã xong nhiệm vụ hôm nay!' : '📚 Xong nhiệm vụ, có thời gian rảnh?'}</b>
      <p>${done ? 'Thư thả ghé Thư Hiên: ngồi Sân đọc dưới bóng cây đa, đọc một cuốn sách hay.' : 'Ghé Thư Hiên ngồi đọc sách thư giãn — tủ sách chọn lọc, 10 ghế đọc ở Sân đọc.'} Mỗi đoạn mới đọc đủ ${D.min} giây +${D.base} 🪷 (tối đa ${D.base * D.daily}/ngày).</p>
      <button class="small-btn ${done ? 'primary' : ''}" id="qLib">📚 Đến Thư Hiên</button></div>`; };
  const bindRelax = () => { const b = $('#qLib'); if (b) b.onclick = () => ctx.goLibrary(); };
  // Thẻ điểm danh 7 ngày (CHECKIN): ô đã qua tô vàng, ô hôm nay viền sáng; chưa điểm danh thì có nút nhận.
  const checkinCard = c => { if (!c) return ''; const done = c.claimed ? c.day : c.day - 1;
    return `<div class="checkin"><div class="ck-h"><b>📅 Điểm danh hằng ngày</b><small>${c.claimed ? `Hôm nay đã nhận +${c.amount} 🪷 · chuỗi ${c.streak} ngày` : `Ngày ${c.day}/7 · +${c.reward} 🪷`}</small></div>
      <div class="ck-days">${c.rewards.map((v, i) => `<span class="${i < done ? 'got' : ''} ${i === c.day - 1 ? 'today' : ''} ${i === 6 ? 'big' : ''}"><small>N${i + 1}</small><b>${v}</b></span>`).join('')}</div>
      ${c.claimed ? '' : `<button class="small-btn primary" id="ckGo">📅 Điểm danh · +${c.reward} 🪷</button>`}<p class="note" style="margin:4px 0 0">Vào chùa mỗi ngày: ngày 1 → 6 nhận 10 → 60, ngày 7 nhận 120. Bỏ một ngày thì đếm lại từ ngày 1.</p></div>`; };
  async function openQuests() {
    if (!Online.live) {
      const today = new Date().toDateString(), loc = data.questLocal?.day === today ? data.questLocal.counts : {}, vn = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
      showModal('🎯 Nhiệm vụ hôm nay', `${questsForDay(vn).map(q => { const p = Math.min(q.target, Object.entries(q.count || {}).reduce((s, [a, w]) => s + (loc[a] || 0) * w, 0)); return `<div class="quest"><div><b>${q.title}</b><small>${q.hint}</small></div><div class="meter"><i style="width:${p / q.target * 100}%"></i></div><span>${p}/${q.target}</span></div>`; }).join('')}${relaxCard(false)}${offline()}`);
      bindRelax(); return;
    }
    showModal('🎯 Nhiệm vụ hôm nay', '<p class="note">Đang tải…</p>');
    try { const r = await Online.api('quests');
      showModal('🎯 Nhiệm vụ hôm nay', `${checkinCard(r.checkin)}<p>5 nhiệm vụ đổi mỗi ngày lúc 0 giờ (giờ Việt Nam), lần lượt qua các khu trong chùa. Mỗi nhiệm vụ nhận thưởng một lần mỗi ngày.</p>${r.quests.map(q => `<div class="quest"><div><b>${q.title}</b><small>${q.hint}</small></div><div class="meter"><i style="width:${q.progress / q.target * 100}%"></i></div><span>${q.progress}/${q.target}</span>${q.claimed ? '<span class="pill ok">Đã nhận</span>' : `<button class="small-btn ${q.progress >= q.target ? 'primary' : ''}" data-claim="${q.id}" ${q.progress >= q.target ? '' : 'disabled'}>+${q.reward} 🪷</button>`}</div>`).join('')}${relaxCard(r.quests.every(q => q.claimed))}<p class="note">Búp sen là điểm trong ứng dụng, dùng để đổi vật phẩm theo cấp.</p>`);
      bindRelax();
      const ck = $('#ckGo'); if (ck) ck.onclick = async () => { ck.disabled = true; try { const x = await Online.api('checkin', { method: 'POST', body: {} }); Online.apply(x); toast(`📅 Điểm danh ngày ${x.day}/7 · +${x.amount} 🪷`); openQuests(); } catch (e) { err(e); ck.disabled = false; } };
      $$('[data-claim]').forEach(b => b.onclick = async () => { b.disabled = true; try { const x = await Online.api('quests/claim', { method: 'POST', body: { id: b.dataset.claim } }); Online.apply(x);
        const last = r.quests.filter(q => !q.claimed).length === 1; toast(last ? `+${x.amount} 🪷 · 🎉 Xong nhiệm vụ hôm nay — ghé Thư Hiên đọc sách thư giãn nhé` : `+${x.amount} 🪷 búp sen`); openQuests(); } catch (e) { err(e); b.disabled = false; } });
    } catch (e) { showModal('🎯 Nhiệm vụ hôm nay', `<p>${esc(e.message)}</p>`); }
  }

  // ------------------------------------------------------------------ Góp ý
  function openFeedback() {
    showModal('✉️ Góp ý nhà sản xuất', `<p>Góp ý giúp Bình An Tự hoàn thiện hơn. Cảm ơn bạn!</p>
      <div class="field"><label for="fbCat">Loại góp ý</label><select id="fbCat">${Object.entries(FEEDBACK_TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
      <div class="field"><label for="fbText">Nội dung</label><textarea id="fbText" maxlength="1000" placeholder="Mô tả lỗi gặp phải (thiết bị, thao tác) hoặc điều bạn mong muốn…"></textarea></div>
      <div class="field"><label for="fbContact">Cách liên hệ lại (không bắt buộc)</label><input id="fbContact" maxlength="100" placeholder="Ví dụ: email công việc"></div>
      <button class="main-btn" id="fbSend">Gửi góp ý</button><p class="note">Không nhập mật khẩu, số tài khoản hay thông tin nhạy cảm.</p>`);
    $('#fbSend').onclick = async () => {
      const body = { category: $('#fbCat').value, text: $('#fbText').value, contact: $('#fbContact').value || undefined };
      const c = checkText(body.text, { min: 5, max: 1000, links: true }); if (!c.ok) return toast(c.message);
      if (!Online.live) { (data.feedbackDrafts = data.feedbackDrafts || []).push({ ...body, at: Date.now() }); data.feedbackDrafts = data.feedbackDrafts.slice(-10); save(); toast('Chưa có máy chủ: đã lưu nháp góp ý trên thiết bị'); ctx.closeModal(); return; }
      try { await Online.api('feedback', { method: 'POST', body }); toast('Đã gửi góp ý, cảm ơn bạn 🙏'); ctx.closeModal(); } catch (e) { err(e); }
    };
  }

  return { openCommunity, openProfile, openQuests, openFeedback, openGift, stopPoll };
}
