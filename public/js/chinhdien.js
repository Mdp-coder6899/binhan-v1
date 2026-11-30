// =====================================================================
// CHÍNH ĐIỆN: Lễ Phật · Niệm Phật · Chú Đại Bi · Văn khấn đi Chùa / Tự
// Nội dung đọc từ config/chinh-dien.json (tách khỏi mã). Điểm/XP chỉ do máy chủ ghi nhận
// qua phiên có đo thời gian (lay3, daibi, vankhan) hoặc nút bấm có nhịp chờ (niem).
// =====================================================================
const TABS = [['nghivan', '📖 Nghi văn'], ['lephat', '🙏 Lễ Phật'], ['niem', '📿 Niệm Phật'], ['daibi', '🪷 Chú Đại Bi'], ['vankhan', '📜 Văn khấn']];
const pad = n => String(Math.floor(n)).padStart(2, '0');
const fmt = s => `${pad(Math.max(0, s) / 60)}:${pad(Math.max(0, s) % 60)}`;

export function initChinhDien(ctx) {
  const { $, $$, showModal, toast, esc, data, save, Online, reward } = ctx;
  let content = null, loading = null, timer = null, audio = null, speaking = false;
  async function load() {
    if (content) return content;
    loading ??= fetch('config/chinh-dien.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
    try { content = await loading; } catch (e) { loading = null; throw new Error('Chưa tải được nội dung kinh văn, kiểm tra kết nối rồi thử lại'); }
    return content;
  }
  function stopAll() {
    clearInterval(timer); timer = null;
    if (audio) { audio.pause(); audio = null; }
    if (speaking && window.speechSynthesis) { speechSynthesis.cancel(); speaking = false; }
    ctx.setHold('');
  }

  async function open(tab = data.cdTab || TABS[0][0]) {
    let c; try { c = await load(); } catch (e) { toast(e.message); return; }
    if (!TABS.some(t => t[0] === tab)) tab = TABS[0][0];
    data.cdTab = tab; save();
    showModal('🛕 Chính Điện', `<div class="tabs kv-tabs" role="tablist">${TABS.map(([k, v]) => `<button role="tab" data-cd="${k}" class="${k === tab ? 'on' : ''}" aria-selected="${k === tab}">${v}</button>`).join('')}</div><div id="cdBody" class="cd-body"></div>`, { sheet: true });
    ctx.setCleanup(stopAll);
    $$('[data-cd]').forEach(b => b.onclick = () => { stopAll(); open(b.dataset.cd); });
    ({ lephat: lePhat, niem: niemPhat, daibi: daiBi, vankhan: vanKhan, nghivan: nghiVan })[tab](c, $('#cdBody'));
  }

  // ---------------- Lễ Phật ----------------
  function lePhat(c, el) {
    const L = c.lePhat;
    el.innerHTML = `<p>${esc(L.intro)}</p><ol class="kv-steps">${L.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
      <div class="kv-text kv-prayers">${L.prayers.map((p, i) => `<p class="kv-line" data-i="${i}">${esc(p)} <span class="kv-tag">(1 lạy)</span></p>`).join('')}</div>
      <div class="meter"><i id="lpBar"></i></div><div class="row"><button class="main-btn" id="lpGo" style="margin:0">🙇 Bắt đầu ba lạy</button></div>
      <p class="note">Nhân vật sẽ lạy theo từng lời đảnh lễ. Ghi nhận khi hoàn tất đủ ba lạy.</p>`;
    $('#lpGo').onclick = async () => {
      if (timer) { stopAll(); $('#lpGo').textContent = '🙇 Bắt đầu ba lạy'; toast('Đã dừng · chưa ghi nhận'); return; }
      const sid = Online.begin('lay3'), per = (L.secondsPerBow || 4.5) * 1000, total = per * L.prayers.length, t0 = performance.now(); let shown = -1;
      $('#lpGo').textContent = '⏹ Dừng';
      timer = setInterval(async () => {
        const el2 = performance.now() - t0, i = Math.min(L.prayers.length - 1, Math.floor(el2 / per)), bar = $('#lpBar');
        if (bar) bar.style.width = `${Math.min(100, el2 / total * 100)}%`;
        if (i !== shown) { shown = i; $$('.kv-prayers .kv-line').forEach(p => p.classList.toggle('on', Number(p.dataset.i) === i)); ctx.pose('bowdeep', per - 300); ctx.tone(330, .5, 'sine', .08); }
        if (el2 >= total) { stopAll(); const b = $('#lpGo'); if (b) b.textContent = '🙇 Lạy thêm ba lạy'; data.totalLay = (data.totalLay || 0) + 3; reward('lay3', await Online.finish(await sid), '🙇 Đã thành kính ba lạy'); }
      }, 120);
    };
  }

  // ---------------- Niệm Phật ----------------
  function niemPhat(c, el) {
    const N = c.niemPhat, size = N.roundSize || 108;
    const dots = Array.from({ length: size }, (_, i) => { const a = i / size * Math.PI * 2 - Math.PI / 2; return `<circle cx="${(100 + Math.cos(a) * 84).toFixed(1)}" cy="${(100 + Math.sin(a) * 84).toFixed(1)}" r="${i === 0 ? 4.2 : 3}" />`; }).join('');
    el.innerHTML = `<p>${esc(N.intro)}</p><div class="beads"><svg viewBox="0 0 200 200" aria-hidden="true">${dots}</svg><div class="beads-c"><b id="npRound">0</b><small>/ ${size}</small><span id="npTotal"></span></div></div>
      <button class="main-btn" id="npTap">📿 ${esc(N.phrase)}</button><p class="note">Mỗi lần chạm là một hạt. Điểm tu tập được ghi nhận theo nhịp (khoảng 3 giây một lần) và giới hạn trong ngày.</p>`;
    const paint = () => { const n = data.totalNiemPhat || 0, r = n % size; $('#npRound').textContent = r; $('#npTotal').textContent = `Tổng ${n.toLocaleString('vi-VN')} lần · ${Math.floor(n / size)} chuỗi`;
      el.querySelectorAll('circle').forEach((d, i) => d.classList.toggle('on', i < r || (r === 0 && n > 0))); };
    paint(); $('#npTap').onclick = () => { ctx.chant(); paint(); };
  }

  // ---------------- Chú Đại Bi ----------------
  function daiBi(c, el) {
    const D = c.daiBi, lines = [...D.opening.map(t => ({ t, op: true })), ...D.lines.map((t, i) => ({ t, no: i + 1 }))];
    const per = D.paragraphSize || 5, speeds = { cham: 3.2, vua: D.secondsPerLine || 2.4, nhanh: 1.8 };
    let speed = speeds[data.dbSpeed] ? data.dbSpeed : 'vua', spl = speeds[speed], useAudio = !!D.audio?.url;
    let t = 0, playing = false, last = 0, sid = null, done = false, follow = true, followAt = 0, mo = data.dbMo !== false;
    const groups = []; groups.push({ title: 'Khai kinh', items: lines.filter(l => l.op) });
    const body = lines.filter(l => !l.op); for (let i = 0; i < body.length; i += per) groups.push({ title: `Câu ${i + 1}–${Math.min(body.length, i + per)}`, items: body.slice(i, i + per) });
    let idx = 0; const html = groups.map((g, gi) => `<section class="kv-para" data-g="${gi}"><h5>${g.title}</h5>${g.items.map(l => `<p class="kv-line" data-l="${idx++}">${l.no ? `<i>${l.no}</i>` : ''}${esc(l.t)}</p>`).join('')}</section>`).join('');
    const fs = data.kvFont || 17;
    el.innerHTML = `<div class="kv-head"><h3>${esc(D.title)}</h3><small>${esc(D.subtitle)}</small></div>
      <div class="kv-player"><button class="kv-play" id="dbPlay" aria-label="Bắt đầu đọc">▶</button><div class="kv-prog"><input type="range" id="dbSeek" min="0" max="1000" value="0" aria-label="Tiến trình đọc"><div class="kv-time"><span id="dbTime">00:00 / 00:00</span><span id="dbLine">Câu 0/${D.lines.length}</span></div></div></div>
      <div class="kv-tools"><select id="dbSpeed" aria-label="Tốc độ đọc">${[['cham', 'Chậm'], ['vua', 'Vừa'], ['nhanh', 'Nhanh']].map(([k, v]) => `<option value="${k}" ${k === speed ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <button class="small-btn" id="dbMo" aria-pressed="${mo}">${mo ? '🔔 Mõ nhịp' : '🔕 Tắt mõ'}</button><button class="small-btn" id="fsDn" aria-label="Chữ nhỏ hơn">A−</button><button class="small-btn" id="fsUp" aria-label="Chữ lớn hơn">A+</button></div>
      <div class="kv-text" id="dbText" style="font-size:${fs}px">${html}</div>
      <div class="kv-nav"><button class="small-btn" id="pgPrev">◀ Đoạn trước</button><button class="small-btn" id="pgFollow">⤓ Theo dòng đọc</button><button class="small-btn" id="pgNext">Đoạn sau ▶</button></div>
      ${useAudio && D.audio.credit ? `<p class="note">Âm thanh: ${esc(D.audio.credit)}</p>` : ''}<p class="note">Đọc chậm rãi theo dòng sáng. Ghi nhận một biến khi đọc trọn đến câu 84.</p>`;
    const box = $('#dbText'), lineEls = [...box.querySelectorAll('.kv-line')], N = lineEls.length;
    if (useAudio) { audio = new Audio(D.audio.url); audio.preload = 'metadata'; audio.onerror = () => { useAudio = false; audio = null; toast('Không phát được âm thanh · chuyển sang đọc theo nhịp'); }; }
    const total = () => useAudio && audio?.duration ? audio.duration : N * spl;
    let cur = -1;
    function paint() {
      const T = total(), i = Math.min(N - 1, Math.floor(t / T * N));
      $('#dbTime').textContent = `${fmt(t)} / ${fmt(T)}`; $('#dbSeek').value = Math.round(t / T * 1000);
      if (i !== cur && (playing || t > 0)) { cur = i; lineEls.forEach((l, k) => { l.classList.toggle('on', k === i); l.classList.toggle('past', k < i); });
        const no = Math.max(0, i - D.opening.length + 1); $('#dbLine').textContent = `Câu ${no}/${D.lines.length}`;
        if (playing && mo) ctx.tone(i % 2 ? 520 : 600, .09, 'triangle', .07);
        if (follow && performance.now() > followAt) { const l = lineEls[i]; box.scrollTo({ top: l.offsetTop - box.offsetTop - box.clientHeight * .35, behavior: 'smooth' }); } }
    }
    async function complete() { playing = false; done = true; ctx.setHold(''); $('#dbPlay').textContent = '↺'; $('#dbPlay').setAttribute('aria-label', 'Đọc lại');
      data.totalDaiBi = (data.totalDaiBi || 0) + 1; reward('daibi', sid ? await Online.finish(await sid) : null, '🪷 Viên mãn một biến Chú Đại Bi'); sid = null; }
    function tick() { if (!playing) return; const now = performance.now();
      if (useAudio && audio) { t = audio.currentTime; if (audio.ended) { paint(); complete(); return; } }
      else { t = Math.min(total(), t + (now - last) / 1000); last = now; if (t >= total()) { paint(); complete(); return; } }
      paint(); }
    function play() {
      if (done) { t = 0; done = false; cur = -1; lineEls.forEach(l => l.classList.remove('on', 'past')); if (audio) audio.currentTime = 0; }
      if (!sid) sid = Online.begin('daibi');
      playing = true; last = performance.now(); ctx.setHold('pray'); $('#dbPlay').textContent = '⏸'; $('#dbPlay').setAttribute('aria-label', 'Tạm dừng');
      if (useAudio && audio) audio.play().catch(() => { useAudio = false; toast('Trình duyệt chặn tự phát âm thanh · đọc theo nhịp'); });
      clearInterval(timer); timer = setInterval(tick, 100);
    }
    function pause() { playing = false; ctx.setHold(''); if (audio) audio.pause(); $('#dbPlay').textContent = '▶'; $('#dbPlay').setAttribute('aria-label', 'Tiếp tục'); }
    $('#dbPlay').onclick = () => playing ? pause() : play();
    $('#dbSeek').oninput = e => { t = Number(e.target.value) / 1000 * total(); if (audio && useAudio) audio.currentTime = t; last = performance.now(); cur = -1; paint(); };
    $('#dbSpeed').onchange = e => { const k = t / total(); speed = e.target.value; spl = speeds[speed]; data.dbSpeed = speed; save(); t = k * total(); paint(); };
    $('#dbMo').onclick = e => { mo = !mo; data.dbMo = mo; save(); e.target.textContent = mo ? '🔔 Mõ nhịp' : '🔕 Tắt mõ'; e.target.setAttribute('aria-pressed', mo); };
    const setFs = d => { data.kvFont = Math.max(14, Math.min(24, (data.kvFont || 17) + d)); box.style.fontSize = data.kvFont + 'px'; save(); };
    $('#fsDn').onclick = () => setFs(-1); $('#fsUp').onclick = () => setFs(1);
    // Cuộn theo từng đoạn (5 câu); người dùng tự cuộn thì tạm ngừng tự theo dòng 5 giây.
    const paras = [...box.querySelectorAll('.kv-para')];
    const curPara = () => { const y = box.scrollTop + 8; let k = 0; paras.forEach((p, i) => { if (p.offsetTop - box.offsetTop <= y) k = i; }); return k; };
    const goPara = d => { follow = false; $('#pgFollow').classList.remove('active'); const k = Math.max(0, Math.min(paras.length - 1, curPara() + d)); box.scrollTo({ top: paras[k].offsetTop - box.offsetTop, behavior: 'smooth' }); };
    $('#pgPrev').onclick = () => goPara(-1); $('#pgNext').onclick = () => goPara(1);
    $('#pgFollow').onclick = () => { follow = true; followAt = 0; $('#pgFollow').classList.add('active'); cur = -1; paint(); };
    $('#pgFollow').classList.add('active');
    box.addEventListener('touchmove', () => { followAt = performance.now() + 5000; }, { passive: true }); box.addEventListener('wheel', () => { followAt = performance.now() + 5000; }, { passive: true });
    paint();
  }

  // ---------------- Văn khấn đi Chùa / Tự ----------------
  function vanKhan(c, el) {
    const V = c.vanKhan, today = new Date();
    const defaults = { ngay: String(today.getDate()), thang: String(today.getMonth() + 1), nam: String(today.getFullYear()), tinChu: data.playerName && data.playerName !== 'Khách' ? data.playerName : '', nguTai: '', loiNguyen: V.defaultWish };
    const saved = data.vanKhan && typeof data.vanKhan === 'object' ? data.vanKhan : {};
    const val = k => saved[k] ?? defaults[k] ?? '';
    const max = { ngay: 20, thang: 20, nam: 20, tinChu: 60, nguTai: 120, loiNguyen: 600 };
    el.innerHTML = `<p class="note" style="margin-top:0">Điền hoặc sửa các ô bên dưới; mẫu văn khấn tự cập nhật. Ngày tháng thường ghi theo âm lịch (ô đang điền sẵn ngày dương lịch hôm nay, có thể sửa).</p>
      <div class="vk-grid">${V.fields.map(f => f.size === 'area' ? `<label class="vk-f vk-area"><span>${esc(f.label)}</span><textarea data-vk="${f.key}" maxlength="${max[f.key] || 200}" rows="3">${esc(val(f.key))}</textarea></label>`
        : `<label class="vk-f ${f.size === 's' ? 'vk-s' : 'vk-l'}"><span>${esc(f.label)}</span><input data-vk="${f.key}" maxlength="${max[f.key] || 80}" value="${esc(val(f.key))}" placeholder="${esc(f.placeholder || '')}"></label>`).join('')}</div>
      <div class="row"><button class="small-btn primary" id="vkRead">📜 Đọc toàn văn</button><button class="small-btn" id="vkSave">💾 Lưu mẫu</button><button class="small-btn" id="vkReset">↺ Mẫu gốc</button></div>
      <h4>Xem trước</h4><div class="kv-text vk-text" id="vkPreview"></div>`;
    const read = () => Object.fromEntries($$('[data-vk]').map(i => [i.dataset.vk, i.value.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, max[i.dataset.vk] || 200)]));
    const fill = (v, s) => s.replace(/\{(\w+)\}/g, (_, k) => { const x = (v[k] || '').trim(); return x ? esc(x) : '<span class="vk-blank">…………</span>'; });
    const paras = v => V.template.map(p => fill(v, p).replace(/\n/g, '<br>'));
    const preview = () => { $('#vkPreview').innerHTML = paras(read()).map(p => `<p>${p}</p>`).join(''); };
    $$('[data-vk]').forEach(i => i.addEventListener('input', preview)); preview();
    $('#vkSave').onclick = () => { data.vanKhan = read(); save(); toast(Online.live ? '💾 Đã lưu mẫu văn khấn vào tài khoản' : '💾 Đã lưu mẫu văn khấn trên thiết bị này'); };
    $('#vkReset').onclick = () => { $$('[data-vk]').forEach(i => { i.value = defaults[i.dataset.vk] ?? ''; }); preview(); toast('Đã đặt lại mẫu gốc (chưa lưu)'); };
    $('#vkRead').onclick = () => readFull(c, el, read());
  }
  function readFull(c, el, v) {
    const V = c.vanKhan, per = (V.secondsPerParagraph || 7) * 1000;
    const fill = s => s.replace(/\{(\w+)\}/g, (_, k) => esc((v[k] || '').trim() || '…………'));
    const ps = V.template.map(p => fill(p).replace(/\n/g, '<br>'));
    const canSpeak = !!(window.speechSynthesis && speechSynthesis.getVoices().some(x => /^vi/i.test(x.lang)));
    el.innerHTML = `<div class="kv-head"><h3>${esc(V.title)}</h3></div><div class="kv-player"><button class="kv-play" id="vrPlay" aria-label="Bắt đầu đọc">▶</button><div class="kv-prog"><div class="meter" style="margin:6px 0"><i id="vrBar"></i></div><div class="kv-time"><span id="vrTime">00:00</span><span id="vrPara">Đoạn 0/${ps.length}</span></div></div></div>      <div class="kv-text vk-text vk-full" id="vrText" style="font-size:${data.kvFont || 17}px">${ps.map((p, i) => `<p class="kv-line" data-p="${i}">${p}</p>`).join('')}</div>
      <div class="row">${canSpeak ? '<button class="small-btn" id="vrSpeak">🔊 Nghe đọc</button>' : ''}<button class="small-btn" id="vrBack">← Sửa mẫu</button></div><p class="note">Đọc chậm rãi, thành tâm theo đoạn sáng. Ghi nhận khi đọc hết bài.</p>`;
    let t = 0, playing = false, last = 0, sid = null, cur = -1, done = false; const box = $('#vrText'), pe = [...box.querySelectorAll('.kv-line')], total = per * ps.length;
    const paint = () => { const i = Math.min(ps.length - 1, Math.floor(t / per)); $('#vrBar').style.width = `${t / total * 100}%`; $('#vrTime').textContent = fmt(t / 1000);
      if (i !== cur) { cur = i; pe.forEach((p, k) => { p.classList.toggle('on', k === i); p.classList.toggle('past', k < i); }); $('#vrPara').textContent = `Đoạn ${i + 1}/${ps.length}`; box.scrollTo({ top: pe[i].offsetTop - box.offsetTop - 12, behavior: 'smooth' }); } };
    const pause = () => { playing = false; ctx.setHold(''); $('#vrPlay').textContent = '▶'; $('#vrPlay').setAttribute('aria-label', 'Tiếp tục'); };
    $('#vrPlay').onclick = () => {
      if (playing) { pause(); return; }
      if (done) { t = 0; done = false; cur = -1; }
      if (!sid) sid = Online.begin('vankhan');
      playing = true; last = performance.now(); ctx.setHold('pray'); $('#vrPlay').textContent = '⏸'; $('#vrPlay').setAttribute('aria-label', 'Tạm dừng');
      clearInterval(timer); timer = setInterval(async () => { if (!playing) return; const now = performance.now(); t = Math.min(total, t + now - last); last = now; paint();
        if (t >= total) { playing = false; done = true; ctx.setHold(''); $('#vrPlay').textContent = '↺'; data.totalVanKhan = (data.totalVanKhan || 0) + 1; reward('vankhan', sid ? await Online.finish(await sid) : null, '🙏 Đã đọc trọn bài văn khấn'); sid = null; } }, 120);
    };
    $('#vrBack').onclick = () => { stopAll(); vanKhan(c, el); };
    if (canSpeak) $('#vrSpeak').onclick = () => { if (speaking) { speechSynthesis.cancel(); speaking = false; $('#vrSpeak').textContent = '🔊 Nghe đọc'; return; }
      const u = new SpeechSynthesisUtterance(box.innerText); u.lang = 'vi-VN'; u.rate = .85; u.voice = speechSynthesis.getVoices().find(x => /^vi/i.test(x.lang)) || null; u.onend = () => { speaking = false; const b = $('#vrSpeak'); if (b) b.textContent = '🔊 Nghe đọc'; };
      speechSynthesis.speak(u); speaking = true; $('#vrSpeak').textContent = '⏹ Dừng nghe'; };
    paint();
  }

  // ---------------- Nghi văn: thư viện theo nhóm (config nghiVan) ----------------
  // Văn bản cố định lấy nguyên văn từ config; phần người dùng tự điền (ô của văn mẫu) lưu riêng ở data.nghiVan[mã bài]
  // (đồng bộ theo tài khoản), không trộn vào văn bản gốc. Lời nguyện tự viết vẫn ở tab Văn khấn.
  const nvText = p => (p && typeof p === 'object' ? p.li : p) || '';
  // Thay {khoa} bằng chữ người dùng điền (đã thoát HTML); văn bản gốc cũng được thoát HTML.
  const nvFill = (v, s, blank) => String(s).split(/(\{\w+\})/).map(part => { const m = /^\{(\w+)\}$/.exec(part); if (!m) return esc(part); const x = String(v[m[1]] || '').trim(); return x ? esc(x) : blank; }).join('').replace(/\n/g, '<br>');
  function nghiVan(c, el) {
    const N = c.nghiVan; if (!N?.items?.length) { el.innerHTML = '<p class="note">Chưa có nội dung nghi văn.</p>'; return; }
    const groups = N.groups.map(g => ({ ...g, items: N.items.filter(it => it.group === g.id) })).filter(g => g.items.length);
    el.innerHTML = `<p>${esc(N.intro)}</p>${groups.map(g => `<h4>${esc(g.title)}</h4><div class="nv-list">${g.items.map(it => `<button class="nv-item ${data.nvLast === it.id ? 'last' : ''}" data-nv="${esc(it.id)}" ${it.pending ? 'disabled' : ''}><b>${esc(it.title)}</b>${it.note ? `<small>${esc(it.note)}</small>` : ''}${it.form ? '<span class="pill">có ô điền</span>' : ''}</button>`).join('')}</div>`).join('')}
      <p class="note">Lời nguyện riêng của bạn viết ở tab 📜 Văn khấn.</p>`;
    $$('[data-nv]').forEach(b => b.onclick = () => { const it = N.items.find(x => x.id === b.dataset.nv); if (!it || it.pending) return; data.nvLast = it.id; save(); it.form ? nvForm(c, el, it) : nvRead(c, el, it, {}); });
  }
  function nvForm(c, el, it) {
    const F = it.form, today = new Date();
    const defaults = { ngay: String(today.getDate()), thang: String(today.getMonth() + 1), nam: String(today.getFullYear()), tinChu: data.playerName && data.playerName !== 'Khách' ? data.playerName : '' };
    const all = data.nghiVan && typeof data.nghiVan === 'object' ? data.nghiVan : {}, saved = all[it.id] && typeof all[it.id] === 'object' ? all[it.id] : {};
    const val = k => saved[k] ?? defaults[k] ?? '', maxOf = f => f.size === 'area' ? 300 : f.size === 's' ? 20 : 120;
    el.innerHTML = `<div class="kv-head"><h3>${esc(it.title)}</h3>${it.note ? `<small>${esc(it.note)}</small>` : ''}</div>${it.intro ? `<p class="note nv-intro">${esc(it.intro)}</p>` : ''}<p class="note" style="margin-top:0">${esc(F.hint || '')}</p>
      <div class="vk-grid">${F.fields.map(f => f.size === 'area' ? `<label class="vk-f vk-area"><span>${esc(f.label)}</span><textarea data-nvf="${esc(f.key)}" maxlength="${maxOf(f)}" rows="2" placeholder="${esc(f.placeholder || '')}">${esc(val(f.key))}</textarea></label>`
        : `<label class="vk-f ${f.size === 's' ? 'vk-s' : 'vk-l'}"><span>${esc(f.label)}</span><input data-nvf="${esc(f.key)}" maxlength="${maxOf(f)}" value="${esc(val(f.key))}" placeholder="${esc(f.placeholder || '')}"></label>`).join('')}</div>
      <div class="row"><button class="small-btn primary" id="nvRead">📜 Đọc toàn văn</button><button class="small-btn" id="nvSave">💾 Lưu</button><button class="small-btn ghost" id="nvBack">← Danh sách</button></div>
      <h4>Xem trước</h4><div class="kv-text vk-text" id="nvPreview"></div>`;
    const read = () => Object.fromEntries($$('[data-nvf]').map(i => [i.dataset.nvf, i.value.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, 300)]));
    const preview = () => { const v = read(); $('#nvPreview').innerHTML = it.paragraphs.map(p => `<p class="${typeof p === 'object' ? 'nv-li' : ''}">${nvFill(v, nvText(p), '<span class="vk-blank">…………</span>')}</p>`).join(''); };
    $$('[data-nvf]').forEach(i => i.addEventListener('input', preview)); preview();
    $('#nvSave').onclick = () => { data.nghiVan = { ...(data.nghiVan && typeof data.nghiVan === 'object' ? data.nghiVan : {}), [it.id]: read() }; save(); toast(Online.live ? '💾 Đã lưu vào tài khoản' : '💾 Đã lưu trên thiết bị này'); };
    $('#nvBack').onclick = () => nghiVan(c, el);
    $('#nvRead').onclick = () => nvRead(c, el, it, read());
  }
  function nvRead(c, el, it, v) {
    const spc = c.nghiVan.secondsPerChar || .085;
    const paras = it.paragraphs.map(p => { const html = nvFill(v, nvText(p), '…………'); return { html, li: typeof p === 'object', secs: Math.max(4, Math.min(70, html.replace(/<[^>]+>/g, '').length * spc)) }; });
    reader(el, { title: it.title, subtitle: it.note, intro: it.intro, paras, action: 'khan', doneMsg: `🙏 Đã đọc trọn ${it.title.charAt(0).toLowerCase() + it.title.slice(1)}`,
      backLabel: it.form ? '← Sửa ô điền' : '← Danh sách', back: () => { stopAll(); it.form ? nvForm(c, el, it) : nghiVan(c, el); } });
  }
  // Trình đọc theo đoạn dùng chung: phát / tạm dừng, thanh tiến trình, tô sáng & theo dòng, chạm một đoạn để nhảy tới,
  // cỡ chữ (dùng chung data.kvFont), nghe đọc bằng giọng tiếng Việt của thiết bị (nếu có). Ghi nhận khi đọc hết bài.
  function reader(el, o) {
    const n = o.paras.length, ends = []; let acc = 0; for (const p of o.paras) ends.push(acc += p.secs * 1000); const total = acc;
    const canSpeak = !!(window.speechSynthesis && speechSynthesis.getVoices().some(x => /^vi/i.test(x.lang)));
    el.innerHTML = `<div class="kv-head"><h3>${esc(o.title)}</h3>${o.subtitle ? `<small>${esc(o.subtitle)}</small>` : ''}</div>${o.intro ? `<p class="note nv-intro">${esc(o.intro)}</p>` : ''}
      <div class="kv-player"><button class="kv-play" id="rdPlay" aria-label="Bắt đầu đọc">▶</button><div class="kv-prog"><div class="meter" style="margin:6px 0"><i id="rdBar"></i></div><div class="kv-time"><span id="rdTime">00:00 / ${fmt(total / 1000)}</span><span id="rdPara">Đoạn 0/${n}</span></div></div></div>
      <div class="kv-tools"><button class="small-btn" id="rdFsDn" aria-label="Chữ nhỏ hơn">A−</button><button class="small-btn" id="rdFsUp" aria-label="Chữ lớn hơn">A+</button>${canSpeak ? '<button class="small-btn" id="rdSpeak">🔊 Nghe đọc</button>' : ''}</div>
      <div class="kv-text vk-text vk-full" id="rdText" style="font-size:${data.kvFont || 17}px">${o.paras.map((p, i) => `<p class="kv-line${p.li ? ' nv-li' : ''}" data-p="${i}">${p.html}</p>`).join('')}</div>
      <div class="row"><button class="small-btn" id="rdBack">${esc(o.backLabel)}</button></div><p class="note">Đọc chậm rãi, thành tâm theo đoạn sáng; chạm một đoạn để đọc từ đó. Ghi nhận khi đọc hết bài.</p>`;
    let t = 0, playing = false, last = 0, sid = null, cur = -1, done = false, followAt = 0; const box = $('#rdText'), pe = [...box.querySelectorAll('.kv-line')];
    const idxAt = x => { let i = 0; while (i < n - 1 && x >= ends[i]) i++; return i; };
    const paint = () => { const i = idxAt(t); $('#rdBar').style.width = `${t / total * 100}%`; $('#rdTime').textContent = `${fmt(t / 1000)} / ${fmt(total / 1000)}`;
      if (i !== cur && (playing || t > 0)) { cur = i; pe.forEach((p, k) => { p.classList.toggle('on', k === i); p.classList.toggle('past', k < i); }); $('#rdPara').textContent = `Đoạn ${i + 1}/${n}`;
        if (performance.now() > followAt) box.scrollTo({ top: pe[i].offsetTop - box.offsetTop - 12, behavior: 'smooth' }); } };
    const pause = () => { playing = false; ctx.setHold(''); $('#rdPlay').textContent = '▶'; $('#rdPlay').setAttribute('aria-label', 'Tiếp tục'); };
    $('#rdPlay').onclick = () => {
      if (playing) { pause(); return; }
      if (done) { t = 0; done = false; cur = -1; }
      if (!sid) sid = Online.begin(o.action);
      playing = true; last = performance.now(); ctx.setHold('pray'); $('#rdPlay').textContent = '⏸'; $('#rdPlay').setAttribute('aria-label', 'Tạm dừng');
      clearInterval(timer); timer = setInterval(async () => { if (!playing) return; const now = performance.now(); t = Math.min(total, t + now - last); last = now; paint();
        if (t >= total) { playing = false; done = true; ctx.setHold(''); $('#rdPlay').textContent = '↺'; $('#rdPlay').setAttribute('aria-label', 'Đọc lại'); reward(o.action, sid ? await Online.finish(await sid) : null, o.doneMsg); sid = null; } }, 120);
    };
    pe.forEach((p, k) => p.onclick = () => { t = k ? ends[k - 1] : 0; last = performance.now(); cur = -1; followAt = 0; paint(); });
    const setFs = d => { data.kvFont = Math.max(14, Math.min(24, (data.kvFont || 17) + d)); box.style.fontSize = data.kvFont + 'px'; save(); };
    $('#rdFsDn').onclick = () => setFs(-1); $('#rdFsUp').onclick = () => setFs(1);
    box.addEventListener('touchmove', () => { followAt = performance.now() + 5000; }, { passive: true }); box.addEventListener('wheel', () => { followAt = performance.now() + 5000; }, { passive: true });
    $('#rdBack').onclick = o.back;
    if (canSpeak) $('#rdSpeak').onclick = () => { if (speaking) { speechSynthesis.cancel(); speaking = false; $('#rdSpeak').textContent = '🔊 Nghe đọc'; return; }
      const u = new SpeechSynthesisUtterance(box.innerText); u.lang = 'vi-VN'; u.rate = .85; u.voice = speechSynthesis.getVoices().find(x => /^vi/i.test(x.lang)) || null; u.onend = () => { speaking = false; const b = $('#rdSpeak'); if (b) b.textContent = '🔊 Nghe đọc'; };
      speechSynthesis.speak(u); speaking = true; $('#rdSpeak').textContent = '⏹ Dừng nghe'; };
    paint();
  }

  return { open, preload: () => load().catch(() => {}) };
}
