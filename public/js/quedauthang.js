// =====================================================================
// RÚT QUẺ ĐẦU THÁNG — 64 quẻ Kinh Dịch theo thứ tự King Wen (config/que-64.json, bản 1.2.0)
// Nghi thức văn hóa nhẹ nhàng để chiêm nghiệm: mỗi tháng rút MỘT quẻ, chọn ngẫu nhiên đều trong 64 quẻ,
// không gắn nhãn cát/hung, không dự đoán tương lai. Đây là RÚT một quẻ, không phải gieo quẻ (không có
// hào động / quẻ biến). Quẻ của tháng lưu ở data.queThang = { 'YYYY-MM': số quẻ } và đồng bộ theo tài khoản.
// Ảnh nền: mỗi quẻ một ảnh riêng (image_web_asset_path → que-backgrounds/, JPEG 768×1152 ~150 KB), chỉ tải
// ảnh của quẻ đang xem; thiếu / lỗi ảnh thì dùng ảnh chung assets/que-nen.jpg.
// =====================================================================
const BG = 'assets/que-nen.jpg';
const SAFE_IMG = /^que-backgrounds\/[a-z0-9-]+\.jpg$/;
const imgOf = c => (SAFE_IMG.test(c?.image_web_asset_path || '') ? c.image_web_asset_path : BG);
const SHADE = 'linear-gradient(180deg,rgba(9,14,16,.35) 0%,rgba(9,14,16,.15) 42%,rgba(9,14,16,0) 60%,rgba(9,14,16,.55) 100%)';
const preloadImg = c => { const im = new Image(); im.decoding = 'async'; im.src = imgOf(c); return im; };
const ASPECTS = [['work_career', '💼', 'Công việc, sự nghiệp'], ['finances', '🪙', 'Tài chính'], ['relationships', '🤝', 'Các mối quan hệ'], ['family', '🏡', 'Gia đình'], ['wellbeing', '🌿', 'Sức khỏe và tinh thần']];
const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const monthLabel = k => { const [y, m] = k.split('-'); return `tháng ${Number(m)}/${y}`; };
// Ngẫu nhiên đều 1..64 (loại bỏ phần dư để không lệch xác suất).
function draw64() {
  const buf = new Uint8Array(1);
  if (window.crypto?.getRandomValues) for (;;) { crypto.getRandomValues(buf); if (buf[0] < 192) return (buf[0] % 64) + 1; }
  return Math.floor(Math.random() * 64) + 1;
}

export function initQueThang(ctx) {
  const { $, $$, showModal, toast, esc, data, save } = ctx;
  let cards = null, loading = null, hinted = false;
  async function load() {
    if (cards) return cards;
    loading ??= fetch('config/que-64.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
    try { const j = await loading; cards = j.cards; if (!Array.isArray(cards) || cards.length !== 64) throw new Error('dữ liệu'); return cards; }
    catch { loading = null; cards = null; throw new Error('Chưa tải được bộ quẻ, kiểm tra kết nối rồi thử lại'); }
  }
  const store = () => (data.queThang && typeof data.queThang === 'object' ? data.queThang : (data.queThang = {}));

  // Sáu hào vẽ bằng dữ liệu (hào 1 ở dưới cùng), không phụ thuộc font ký hiệu.
  const hexHtml = c => `<div class="qhex" role="img" aria-label="Sáu hào từ dưới lên: ${c.line_types_bottom_to_top.map(t => t === 'yang' ? 'dương' : 'âm').join(', ')}">${[...c.line_types_bottom_to_top].reverse().map(t => `<i class="${t === 'yang' ? 'yg' : 'yn'}"></i>`).join('')}</div>`;
  const front = (c, mk) => `<div class="qcard" id="qCard" style="background-image:${SHADE},url(${imgOf(c)})">
      <div class="qc-top"><span class="qc-no">Quẻ số ${c.number} · ${esc(monthLabel(mk))}</span>${hexHtml(c)}<h3 class="qc-name">${esc(c.vietnamese_name)}</h3><div class="qc-han">${esc(c.chinese_name)}</div><p class="qc-head">${esc(c.card_headline)}</p></div>
      <div class="qc-bottom"><span>${esc(c.upper_trigram.symbol)} ${esc(c.upper_trigram.name)} · ${esc(c.upper_trigram.image)} (trên)</span><span>${esc(c.lower_trigram.symbol)} ${esc(c.lower_trigram.name)} · ${esc(c.lower_trigram.image)} (dưới)</span></div></div>`;
  const details = c => `<div class="qdetail">
      <div class="chips">${c.keywords.map(k => `<span class="chip">${esc(k)}</span>`).join('')}</div>
      <h4>Ý nghĩa quẻ</h4><p class="qtext">${esc(c.core_meaning)}</p>
      <h4>Chiêm nghiệm theo khía cạnh</h4><div class="qaspects">${ASPECTS.map(([k, ic, l]) => `<div><b>${ic} ${l}</b><span>${esc(c.practical_reflections[k])}</span></div>`).join('')}</div>
      <h4>Gợi ý hành động</h4><ul class="kv-steps">${c.actions.map(a => `<li>${esc(a)}</li>`).join('')}</ul>
      <h4>Điều nên lưu tâm</h4><ul class="kv-steps">${c.cautions.map(a => `<li>${esc(a)}</li>`).join('')}</ul>
      <div class="qprompt"><b>Câu hỏi chiêm nghiệm</b><span>${esc(c.reflection_prompt)}</span></div>
      <div class="qbless"><b>🪷 Lời chúc đầu tháng</b><p>${esc(c.beginning_of_month_blessing)}</p></div>
      <p class="note">${esc(c.reading_note)}</p></div>`;

  function showCard(c, mk, fresh) {
    const hist = Object.entries(store()).filter(([k]) => k !== mk).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12);
    showModal('🀄 Quẻ đầu tháng', `<div class="qwrap ${fresh ? 'fresh' : ''}">${front(c, mk)}</div>
      <button class="main-btn" id="qMore">📖 Xem luận giải</button><div id="qDetail" hidden>${details(c)}</div>
      ${hist.length ? `<h4>Quẻ các tháng trước</h4><div class="chips">${hist.map(([k, n]) => `<button class="chip" data-qh="${esc(k)}">${esc(monthLabel(k))} · quẻ ${Number(n)}</button>`).join('')}</div>` : ''}
      <p class="note">Mỗi tháng rút một quẻ để chiêm nghiệm; quẻ tháng mới mở vào ngày 1 tháng sau. Đây là diễn giải văn hóa, không phải dự báo hay bảo đảm kết quả.</p>
      <button class="small-btn ghost" id="qWish">🎋 Xin lời chúc bình an</button><button class="small-btn ghost" id="qHub">‹ Lầu Xin Quẻ</button>`);
    $('#qHub').onclick = () => ctx.openHub();
    // Ảnh riêng của quẻ không tải được (mạng chập chờn) → thay bằng ảnh nền chung.
    if (imgOf(c) !== BG) { const im = preloadImg(c); im.onerror = () => { const el = $('#qCard'); if (el) el.style.backgroundImage = `${SHADE},url(${BG})`; }; }
    $('#qMore').onclick = () => { const d = $('#qDetail'); d.hidden = !d.hidden; $('#qMore').textContent = d.hidden ? '📖 Xem luận giải' : '▲ Thu gọn luận giải'; if (!d.hidden) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    $$('[data-qh]').forEach(b => b.onclick = () => { const k = b.dataset.qh, n = Number(store()[k]); if (cards[n - 1]) showCard(cards[n - 1], k, false); });
    $('#qWish').onclick = () => ctx.openWish();
  }

  async function open() {
    let list; try { list = await load(); } catch (e) { toast(e.message); return; }
    const mk = monthKey(), have = Number(store()[mk]);
    if (have >= 1 && have <= 64) { showCard(list[have - 1], mk, false); return; }
    // Nghi thức xin xăm: lắc ống quẻ (giữ nút hoặc lắc điện thoại) → một thẻ trồi lên, rơi ra → hiện "Thẻ số N" → chạm thẻ để xem quẻ.
    const sticks = Array.from({ length: 17 }, (_, i) => { const t = i / 16; return `<i style="--x:${(14 + t * 72).toFixed(1)}px;--h:${(96 + Math.sin(i * 2.3) * 12 + (i % 3) * 5).toFixed(0)}px;--r:${((t - .5) * 16 + Math.sin(i * 5.1) * 3).toFixed(1)}deg"></i>`; }).join('');
    showModal('🀄 Rút Quẻ Đầu Tháng', `<div class="qintro noselect">
        <div class="xam-stage" id="xamStage"><div class="xam" id="xam"><div class="xam-sticks">${sticks}</div><div class="xam-tube"><span>籤</span></div></div>
          <div class="xam-out" id="xamOut" aria-hidden="true"></div><button class="xam-tag" id="xamTag" hidden></button></div>
        <div class="meter xam-meter"><i id="xamBar"></i></div>
        <p id="xamText">Đầu ${esc(monthLabel(mk))}, mời đạo hữu tĩnh tâm, thở chậm ba hơi, thành tâm lắc ống quẻ cho đến khi một thẻ rơi ra.</p>
        <p class="note">Ống có 64 thẻ ứng với 64 quẻ Kinh Dịch; thẻ nào rơi ra là ngẫu nhiên, không có quẻ tốt hay xấu. Đây là nghi thức văn hóa để tự soi chiếu, không dự đoán tương lai, sức khỏe hay tài lộc.</p></div>
      <button class="main-btn noselect" id="qDraw">🙏 Giữ để lắc ống quẻ</button><p class="note" id="xamShakeNote" style="text-align:center;margin:6px 0 0" hidden>📱 Có thể lắc nhẹ điện thoại</p>
      <button class="small-btn ghost" id="qWish">🎋 Xin lời chúc bình an</button><button class="small-btn ghost" id="qHub">‹ Lầu Xin Quẻ</button>`);
    $('#qHub').onclick = () => ctx.openHub();
    const btn = $('#qDraw'), xam = $('#xam'), bar = $('#xamBar');
    let holding = false, progress = 0, raf = 0, last = 0, clackAt = 0, kickUntil = 0, done = false, motionOn = false, lastShake = 0;
    const clack = now => { if (now - clackAt < 95) return; clackAt = now; ctx.tone(1050 + Math.random() * 500, .035, 'triangle', .045); if (Math.random() < .5) ctx.tone(700 + Math.random() * 300, .03, 'square', .015); };
    function loop(now) {
      // Tính theo thời gian thật (tối đa 0,25 s/khung) để máy yếu vẫn lắc đủ ~1,9 giây là thẻ rơi.
      raf = requestAnimationFrame(loop); const dt = Math.min(.25, (now - (last || now)) / 1000); last = now;
      const shaking = holding || now < kickUntil; xam.classList.toggle('shake', shaking && !done);
      if (done) return;
      if (holding) progress += dt / 1.9; if (shaking) clack(now); bar.style.width = `${Math.min(100, progress * 100)}%`;
      if (progress >= 1) release();
    }
    // Thẻ rơi ra: chốt số và lưu ngay (đóng cửa sổ rồi mở lại cũng không đổi được quẻ của tháng).
    function release() {
      done = true; holding = false; xam.classList.remove('shake'); cancelAnimationFrame(raf);
      const n = draw64(); store()[mk] = n; save();
      preloadImg(list[n - 1]); // tải trước ảnh quẻ trong lúc thẻ đang rơi
      ctx.earn('que', `🀄 Thẻ số ${n} đã rơi ra`);   // chưa báo tên quẻ: để người dùng tự nhặt thẻ xem
      const out = $('#xamOut'); out.classList.add('drop'); ctx.tone(880, .05, 'triangle', .08); setTimeout(() => ctx.tone(330, .12, 'triangle', .12), 900);
      try { navigator.vibrate?.(35); } catch {}
      btn.disabled = true; btn.textContent = '…';
      setTimeout(() => { const tag = $('#xamTag'); if (!tag) return; tag.innerHTML = `Thẻ số <b>${n}</b><small>Chạm để xem quẻ</small>`; tag.hidden = false; tag.onclick = reveal;
        $('#xamText').innerHTML = `Thẻ số <b>${n}</b> đã rơi ra. Chạm vào thẻ để xem quẻ của tháng.`; btn.disabled = false; btn.textContent = `📜 Xem quẻ thẻ số ${n}`; btn.onclick = reveal; ctx.tone(523, .4, 'sine', .09); ctx.tone(784, .6, 'sine', .06, .2); }, 1250);
      function reveal() { showCard(list[n - 1], mk, true); }
    }
    const start = e => { if (done) return; e.preventDefault(); holding = true; enableMotion(); };
    const stop = () => { holding = false; };
    btn.addEventListener('contextmenu', e => e.preventDefault());
    btn.addEventListener('pointerdown', start); for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, stop);
    // Lắc điện thoại thật: mỗi cú lắc đủ mạnh cộng thêm tiến độ (iOS cần xin quyền trong thao tác chạm đầu tiên).
    const onMotion = e => { if (done) return; const a = e.accelerationIncludingGravity || e.acceleration; if (!a) return; const g = Math.hypot(a.x || 0, a.y || 0, a.z || 0), now = performance.now();
      if (g > 17 && now - lastShake > 140) { lastShake = now; progress += .16; kickUntil = now + 380; clack(now); bar.style.width = `${Math.min(100, progress * 100)}%`; if (progress >= 1) release(); } };
    // motionOn: false (chưa) | 'asking' | true (đang nghe) | 'denied' (người dùng từ chối, không hỏi lại).
    // Xin quyền lỗi (không phải từ một lần chạm hợp lệ) thì trả về false để lần chạm sau hỏi lại.
    function enableMotion() { if (motionOn !== false || !window.DeviceMotionEvent) return;
      const on = () => { motionOn = true; window.addEventListener('devicemotion', onMotion); };
      if (typeof DeviceMotionEvent.requestPermission === 'function') { motionOn = 'asking'; DeviceMotionEvent.requestPermission().then(s => { if (s === 'granted') on(); else motionOn = 'denied'; }).catch(() => { motionOn = false; }); } else on(); }
    if (window.DeviceMotionEvent && matchMedia('(pointer:coarse)').matches) { const note = $('#xamShakeNote'); note.hidden = false;
      // iPhone/iPad: phải xin quyền cảm biến trong một lần chạm → lần chạm nút đầu tiên sẽ hỏi quyền.
      if (typeof DeviceMotionEvent.requestPermission === 'function') note.textContent = '📱 Chạm nút một lần, cho phép "chuyển động" là có thể lắc điện thoại'; else enableMotion(); }
    raf = requestAnimationFrame(loop);
    $('#qWish').onclick = () => ctx.openWish();
    ctx.setCleanup(() => { cancelAnimationFrame(raf); window.removeEventListener('devicemotion', onMotion); holding = false; });
  }
  // Nhắc nhẹ một lần mỗi phiên nếu tháng này chưa rút quẻ.
  function monthHint() { if (hinted || store()[monthKey()]) return; hinted = true; toast(`🀄 ${monthLabel(monthKey())[0].toUpperCase()}${monthLabel(monthKey()).slice(1)} · ghé Lầu xin quẻ để rút quẻ đầu tháng`); }
  /** Số quẻ của tháng này, hoặc 0 nếu chưa rút. */
  const current = () => { const n = Number(store()[monthKey()]); return n >= 1 && n <= 64 ? n : 0; };
  return { open, current, monthHint, preload: () => load().catch(() => {}) };
}
