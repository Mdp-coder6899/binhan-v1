// =====================================================================
// LẦU XIN QUẺ — màn chọn (Quẻ đầu tháng · Xin xăm) và nghi thức XIN XĂM 100 QUẺ thuần Việt
// Chọn tâm nguyện → lắc ống xăm 3D → xin keo âm dương → mở lá xăm (config/xam-100.json, tải khi cần).
// Lá xăm lưu ở data.xam (js/xamcore.js), đồng bộ theo tài khoản. Chỉ quẻ CHÍNH trong ngày ghi điểm "que";
// xin thêm trong ngày là cho vui, không cộng điểm. Nội dung chỉ để tham khảo & giải trí.
// =====================================================================
import { XAM_TOPICS, cleanXam, listXam, todayXam, draw100, throwKeo, no3 } from './xamcore.js';
import { createXamStage } from './xam3d.js';

const NOTE = 'Mang tính tham khảo & giải trí – Vạn sự tùy duyên';
const ASPECTS = [['giaDao', '🏡', 'Gia đạo'], ['congViec', '💼', 'Công việc'], ['taiLoc', '🪙', 'Tài lộc'], ['sucKhoe', '🌿', 'Sức khỏe'], ['tinhDuyen', '💞', 'Tình duyên'], ['xuatHanh', '🧭', 'Xuất hành']];
const topicOf = id => XAM_TOPICS.find(t => t[0] === id) || XAM_TOPICS[0];
const fmtDate = at => new Date(at).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
const RANK_COLOR = { thuong_thuong: '#b3261e', thuong_cat: '#a8690f', trung_binh: '#4f6b3a', tinh_tam: '#3f5a70' };

export function initXam(ctx) {
  const { $, $$, showModal, toast, esc, data, save } = ctx;
  let cards = null, loading = null, stage = null;
  async function load() {
    if (cards) return cards;
    loading ??= fetch('config/xam-100.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
    try { const j = await loading; if (!Array.isArray(j.cards) || j.cards.length !== 100) throw new Error('dữ liệu'); return (cards = j.cards); }
    catch { loading = null; throw new Error('Chưa tải được bộ xăm, kiểm tra kết nối rồi thử lại'); }
  }
  const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  const today = () => todayXam(data.xam);

  // ---- Tiếng (tổng hợp, theo nút tắt tiếng của game) ----
  const sRattle = () => ctx.noise(1400 + Math.random() * 1200, 5, .015 + Math.random() * .015, .5);
  const sPop = () => { ctx.noise(1900, 4, .05, .55); ctx.tone(1320, .5, 'sine', .1, .05); ctx.tone(1980, .9, 'sine', .05, .12); };
  const sKnock = n => { const v = [0, .5, .3, .16][n] || .16; ctx.noise(600 + n * 100, 6, .06, v * 1.6); ctx.tone(300 - n * 25, .07, 'triangle', v * .4); };
  const sOpen = () => [523.25, 587.33, 659.25, 783.99, 880].forEach((f, i) => ctx.tone(f, 1.6, 'sine', .07, i * .13));

  // ---- Màn chọn ở Lầu Xin Quẻ ----
  function openHub() {
    const t = today(), mk = ctx.thangState();
    // Sáu hào minh họa vẽ từ trên xuống (quẻ Thái: ba hào âm trên, ba hào dương dưới).
    const hex = ['yn', 'yn', 'yn', 'yg', 'yg', 'yg'].map(k => `<i class="${k}"></i>`).join('');
    showModal('🎋 Lầu Xin Quẻ', `<div class="xl-duo">
        <button class="xl-pick" id="hubXam"><span class="xl-art"><canvas id="hubArt" width="380" height="380" aria-hidden="true"></canvas></span><b>100 Quẻ Xăm</b><small>Mỗi ngày một quẻ</small><em>${t ? `Hôm nay: quẻ ${no3(t.id)}` : 'Hôm nay chưa xin'}</em></button>
        <button class="xl-pick" id="hubThang"><span class="xl-art xl-art64"><span class="qhex" aria-hidden="true">${hex}</span></span><b>64 Quẻ Kinh Dịch</b><small>Mỗi tháng một quẻ</small><em>${mk ? `Tháng này: quẻ ${mk}` : 'Tháng này chưa rút'}</em></button></div>
      <div class="xl-wish"><p>“${esc(ctx.wish())}”</p></div>
      ${listXam(data.xam).length ? '<button class="small-btn ghost" id="hubHist">📜 Các lá xăm đã xin</button>' : ''}
      <p class="note" style="text-align:center">${NOTE}</p>`);
    // Hình ống xăm: chụp một khung từ chính cận cảnh 3D, không cần tải ảnh.
    try { stage ??= createXamStage(); stage.reset(); stage.frame(0, true); ctx.render3D($('#hubArt'), stage.scene, stage.cam); } catch (e) { console.warn('hubArt', e); }
    $('#hubXam').onclick = open; $('#hubThang').onclick = () => ctx.openThang();
    if ($('#hubHist')) $('#hubHist').onclick = () => openHistory(openHub);
  }

  // ---- Bước 0: đã xin hôm nay chưa ----
  async function open() {
    try { await load(); } catch (e) { toast(e.message); return; }
    const t = today(); if (!t) { pickTopic(true); return; }
    showModal('🎋 Xin Xăm Bình An', `<div class="card" style="text-align:center">Hôm nay đạo hữu đã xin <b>quẻ số ${no3(t.id)}</b><br>“${esc(cards[t.id - 1].title)}”</div>
      <button class="main-btn" id="xAgain">📜 Xem lại quẻ hôm nay</button><button class="small-btn ghost" id="xMore">🎋 Xin thêm quẻ giải trí</button>
      <p class="note">Quẻ xin thêm chỉ để vui, không cộng điểm. Quẻ chính của ngày vẫn là quẻ đầu tiên.</p><button class="small-btn ghost" id="xBack">‹ Lầu Xin Quẻ</button>`);
    $('#xAgain').onclick = () => openLeaf(t, { main: true }); $('#xMore').onclick = () => pickTopic(false); $('#xBack').onclick = openHub;
  }

  // ---- Bước 1: chọn tâm nguyện ----
  function pickTopic(main) {
    showModal('🙏 Tịnh Tâm Khấn Nguyện', `<p>Chắp tay, thở chậm ba hơi rồi chọn <b>một</b> điều đạo hữu muốn cầu hỏi.</p>
      <div class="xl-topics">${XAM_TOPICS.map(([id, ic, l]) => `<button class="xl-topic" data-xt="${id}"><span>${ic}</span>${l}</button>`).join('')}</div>
      <p class="note">${NOTE}</p><button class="small-btn ghost" id="xBack">‹ Lầu Xin Quẻ</button>`);
    $$('[data-xt]').forEach(b => b.onclick = () => shakeStep(b.dataset.xt, main)); $('#xBack').onclick = openHub;
  }

  // ---- Bước 2 + 3: lắc ống xăm, xin keo (cùng một khung 3D) ----
  function shakeStep(topic, main) {
    showModal('🎋 Lắc Ống Xăm', `<div class="noselect"><canvas class="xl-cv" id="xCv" width="380" height="380" aria-label="Ống xăm tre"></canvas>
        <div class="meter xam-meter"><i id="xBar"></i></div><p id="xText" class="xl-say" aria-live="polite">Giữ nút, vuốt trên ống xăm hoặc lắc điện thoại cho đến khi một thẻ bật ra.</p></div>
      <button class="main-btn noselect" id="xBtn">🙏 Giữ để lắc ống xăm</button><button class="small-btn ghost" id="xSkip" hidden>Bỏ qua, mở lá xăm luôn</button>
      <p class="note" id="xMotion" style="text-align:center" hidden>📱 Có thể lắc nhẹ điện thoại</p>`);
    stage ??= createXamStage(); stage.reset();
    const cv = $('#xCv'), btn = $('#xBtn'), bar = $('#xBar'), say = $('#xText'), skip = $('#xSkip'), still = calm();
    let raf = 0, last = 0, drawn = 0, holding = false, progress = 0, kick = 0, rattleAt = 0, amp = 0, step = 'shake', rec = null, turn = 0, result = 'dac', drag = null, lastShake = 0, motionOn = false, alive = true;
    const later = (f, ms) => setTimeout(() => { if (alive) f(); }, ms);
    function loop(now) {
      raf = requestAnimationFrame(loop); const dt = Math.min(.25, (now - (last || now)) / 1000); last = now;
      if (step === 'shake') {
        const on = holding || now < kick; amp += ((on ? 1 : 0) - amp) * Math.min(1, dt * 12); stage.shake(amp);
        if (holding) progress += dt / 2.5;
        if (on && now - rattleAt > 60 + Math.random() * 40) { rattleAt = now; sRattle(); }
        bar.style.width = `${Math.min(100, progress * 100)}%`; if (progress >= 1) release(now);
      }
      if (now - drawn < 30) return; drawn = now;
      const hit = stage.frame(now, still); if (hit) { sKnock(hit); try { navigator.vibrate?.(12); } catch {} }
      ctx.render3D(cv, stage.scene, stage.cam);
      if (step === 'throwing' && stage.keoDone(now)) keoResult();
    }
    // Thẻ bật ra: chốt số và lưu ngay, đóng cửa sổ giữa chừng cũng không đổi được quẻ.
    function release(now) {
      step = 'out'; holding = false; const id = draw100(), at = new Date().toISOString();
      const isMain = main && !today(); rec = { at, id, topic }; data.xam = cleanXam({ ...(data.xam || {}), [at]: `${id}|${topic}` }); save();
      stage.pop(id, now); sPop(); try { navigator.vibrate?.(35); } catch {}
      if (isMain) ctx.earn('que', `🎋 Thẻ xăm số ${no3(id)} đã bật ra`);
      main = isMain; btn.disabled = true; btn.textContent = '…'; $('#xMotion').hidden = true; cv.setAttribute('aria-label', `Thẻ xăm số ${no3(id)}`);
      later(() => { say.innerHTML = `Thẻ số <b>${no3(id)}</b> đã bật ra. Mời đạo hữu xin keo để xác nhận.`; btn.disabled = false; btn.textContent = '🌙 Tung Keo Xác Nhận'; btn.onclick = toss; skip.hidden = false; skip.onclick = openIt; }, 1250);
    }
    function toss() {
      if (step === 'out') { step = 'keo'; $('#modalContent h2').textContent = '🌙 Xin Keo Âm Dương'; bar.parentElement.style.visibility = 'hidden'; stage.showKeo(performance.now()); }
      if (step !== 'keo') return;
      step = 'throwing'; turn++; result = throwKeo(turn); stage.throwKeo(result, performance.now()); btn.disabled = true; btn.textContent = 'Đang tung keo…'; say.textContent = 'Hai miếng keo xoay trên không…';
    }
    function keoResult() {
      btn.disabled = false;
      if (result === 'dac') { step = 'done'; ctx.tone(659, .5, 'sine', .09); ctx.tone(988, .8, 'sine', .06, .14); say.innerHTML = '<b>Nhất Âm Nhất Dương · Đắc Keo</b><br>Lời khấn đã được chứng giám.'; btn.textContent = '📜 Mở lá xăm'; btn.onclick = openIt; skip.hidden = true; }
      else { step = 'keo'; ctx.tone(523, .4, 'sine', .07); say.innerHTML = '<b>Tiếu Keo · Keo Cười</b><br>Hai mặt cùng ngửa, như một nụ cười hoan hỷ. Mời đạo hữu tịnh tâm, tung lại.'; btn.textContent = '🌙 Tung keo lần nữa'; btn.onclick = toss; }
    }
    function openIt() { sOpen(); openLeaf(rec, { main, fresh: true }); }

    btn.addEventListener('contextmenu', e => e.preventDefault());
    btn.addEventListener('pointerdown', e => { if (step !== 'shake') return; e.preventDefault(); holding = true; enableMotion(); });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, () => { holding = false; });
    btn.addEventListener('keydown', e => { if (step === 'shake' && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); holding = true; } });
    btn.addEventListener('keyup', () => { holding = false; }); btn.addEventListener('blur', () => { holding = false; });
    cv.addEventListener('pointerdown', e => { if (step !== 'shake') return; drag = { x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch {} enableMotion(); });
    cv.addEventListener('pointermove', e => { if (!drag || step !== 'shake') return; const d = Math.hypot(e.clientX - drag.x, e.clientY - drag.y); if (d < 6) return; drag.x = e.clientX; drag.y = e.clientY; progress += Math.min(.05, d / 2600); kick = performance.now() + 160; });
    for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => { drag = null; });
    const onMotion = e => { if (step !== 'shake') return; const a = e.accelerationIncludingGravity || e.acceleration; if (!a) return; const g = Math.hypot(a.x || 0, a.y || 0, a.z || 0), now = performance.now(); if (g > 17 && now - lastShake > 140) { lastShake = now; progress += .13; kick = now + 380; } };
    // iPhone / iPad: phải xin quyền cảm biến trong một lần chạm; bị từ chối thì không hỏi lại trong lượt này.
    function enableMotion() {
      if (motionOn || !window.DeviceMotionEvent) return; const on = () => { if (!alive) return; motionOn = true; window.addEventListener('devicemotion', onMotion); };
      if (typeof DeviceMotionEvent.requestPermission === 'function') { motionOn = 'asking'; DeviceMotionEvent.requestPermission().then(s => { if (s === 'granted') on(); else motionOn = 'denied'; }).catch(() => { motionOn = false; }); } else on();
    }
    if (window.DeviceMotionEvent && matchMedia('(pointer:coarse)').matches) { const n = $('#xMotion'); n.hidden = false; if (typeof DeviceMotionEvent.requestPermission === 'function') n.textContent = '📱 Chạm nút một lần, cho phép "chuyển động" là có thể lắc điện thoại'; else enableMotion(); }
    raf = requestAnimationFrame(loop);
    ctx.setCleanup(() => { alive = false; holding = false; cancelAnimationFrame(raf); window.removeEventListener('devicemotion', onMotion); });
  }

  // ---- Bước 4: lá xăm mộc bản ----
  function leafHtml(c, x, fresh) {
    const tp = topicOf(x.topic);
    return `<div class="xl-paper ${fresh ? 'fresh' : ''}" data-rank="${c.rank}"><div class="xl-in">
      <div class="xl-top"><div class="xl-seal" aria-hidden="true"><i>BÌNH</i><i>AN</i><i>TỰ</i></div><div><div class="xl-temple">BÌNH AN TỰ</div><div class="xl-no">Quẻ số ${no3(c.id)}</div></div><span class="xl-rank">${esc(c.rankLabel)}</span></div>
      <div class="xl-title">${esc(c.title)}</div>
      <div class="xl-poem">${c.poem.map(l => `<span>${esc(l)}</span>`).join('')}</div>
      <div class="xl-h">Thánh ý</div><div class="xl-text ${x.topic === 'tongQuan' ? 'on' : ''}">${esc(c.summary)}</div>
      <div class="xl-h">Luận giải · cầu hỏi: ${tp[1]} ${tp[2]}</div>
      <div class="xl-asp">${ASPECTS.map(([k, ic, l]) => `<div class="${k === x.topic ? 'on' : ''}"><b>${ic} ${l}${k === x.topic ? ' · điều đạo hữu cầu hỏi' : ''}</b>${esc(c.details[k])}</div>`).join('')}</div>
      <div class="xl-h">Lời khuyên Tu Tâm</div><div class="xl-text xl-adv">${esc(c.advice)}</div>
      <div class="xl-foot">${NOTE}</div></div></div>`;
  }
  function openLeaf(x, { main = false, fresh = false, back = null } = {}) {
    const c = cards[x.id - 1];
    showModal('📜 Lá Xăm Bình An', `<p class="note" style="text-align:center">${fmtDate(x.at)} · ${main ? 'quẻ chính trong ngày' : 'quẻ xin thêm'}</p>${leafHtml(c, x, fresh && !calm())}
      <button class="main-btn" id="xShare">📤 Chia sẻ / Lưu Lá Xăm</button><button class="small-btn ghost" id="xBack">${back ? '‹ Quay lại' : '‹ Lầu Xin Quẻ'}</button>`);
    $('#xShare').onclick = () => share(c, x); $('#xBack').onclick = back || openHub;
  }

  // ---- Sổ lá xăm (tối đa 50 lá gần nhất) ----
  const mainKeys = list => { const m = new Map(); for (const x of list) m.set(fmtDate(x.at), x.at); return new Set(m.values()); }; // danh sách mới → cũ: lá cuối cùng ghi đè = lá sớm nhất trong ngày
  async function openHistory(back) {
    try { await load(); } catch (e) { toast(e.message); return; }
    const list = listXam(data.xam), mk = mainKeys(list);
    showModal('📜 Lá Xăm Đã Xin', `${list.map((x, i) => { const c = cards[x.id - 1]; return `<button class="xl-row" data-xi="${i}" data-rank="${c.rank}"><b>${no3(x.id)}</b><span>${esc(c.title)}<small>${fmtDate(x.at)} · ${topicOf(x.topic)[2]}${mk.has(x.at) ? '' : ' · xin thêm'}</small></span></button>`; }).join('') || '<p class="note">Chưa có lá xăm nào.</p>'}
      <p class="note">Giữ 50 lá gần nhất. ${NOTE}.</p><button class="small-btn ghost" id="xBack">‹ Quay lại</button>`);
    $$('[data-xi]').forEach(b => b.onclick = () => { const x = list[b.dataset.xi]; openLeaf(x, { main: mk.has(x.at), back: () => openHistory(back) }); });
    $('#xBack').onclick = back || openHub;
  }
  /** Khối trong Sổ Cầu An: 5 lá gần nhất. Gọi bind() sau khi showModal. */
  function bookCard() {
    const list = listXam(data.xam);
    return { html: `<div class="card"><b>📜 Lá xăm đã xin · mang tính giải trí</b>${list.length ? `<div class="chips" style="margin-top:8px">${list.slice(0, 5).map((x, i) => `<button class="chip" data-xb="${i}">${fmtDate(x.at)} · quẻ ${no3(x.id)}</button>`).join('')}${list.length > 5 ? `<button class="chip" id="xbAll">Xem cả ${list.length} lá</button>` : ''}</div>` : '<div class="note">Chưa có lá xăm · ghé Lầu Xin Quẻ để xin</div>'}</div>`,
      bind(back) { const mk = mainKeys(list); $$('[data-xb]').forEach(b => b.onclick = async () => { try { await load(); } catch (e) { toast(e.message); return; } const x = list[b.dataset.xb]; openLeaf(x, { main: mk.has(x.at), back }); }); if ($('#xbAll')) $('#xbAll').onclick = () => openHistory(back); } };
  }

  // ---- Ảnh chia sẻ 1080×1350 ----
  function wrap(g, text, w) { const out = []; let line = ''; for (const s of text.split(/\s+/)) { const t = line ? line + ' ' + s : s; if (line && g.measureText(t).width > w) { out.push(line); line = s; } else line = t; } if (line) out.push(line); return out; }
  function drawLeaf(c, x) {
    const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1350; const g = cv.getContext('2d'), F = '"Times New Roman",serif';
    g.fillStyle = '#F7EED6'; g.fillRect(0, 0, 1080, 1350);
    // Sợi giấy dó
    for (let i = 0; i < 260; i++) { const r = n => { const s = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return s - Math.floor(s); }; g.strokeStyle = `rgba(140,100,50,${.03 + r(3) * .07})`; g.lineWidth = 1; const px = r(1) * 1080, py = r(2) * 1350; g.beginPath(); g.moveTo(px, py); g.lineTo(px + 10 + r(4) * 46, py + (r(5) - .5) * 14); g.stroke(); }
    // Cảnh chùa hiện tại, mờ dần vào nền giấy
    try { const src = ctx.sceneShot(), W = 968, H = 360, k = Math.max(W / src.width, H / src.height); g.save(); g.beginPath(); g.rect(56, 56, W, H); g.clip(); g.globalAlpha = .62; g.drawImage(src, 56 + (W - src.width * k) / 2, 56 + (H - src.height * k) / 2, src.width * k, src.height * k); g.restore(); } catch (e) { console.warn('sceneShot', e); }
    const fade = g.createLinearGradient(0, 56, 0, 420); fade.addColorStop(0, 'rgba(247,238,214,.25)'); fade.addColorStop(.45, 'rgba(247,238,214,.5)'); fade.addColorStop(1, 'rgba(247,238,214,1)'); g.fillStyle = fade; g.fillRect(56, 56, 968, 366);
    // Khung triện đôi, góc hồi văn
    g.strokeStyle = '#7A2018'; g.lineWidth = 9; g.strokeRect(30, 30, 1020, 1290); g.lineWidth = 3; g.strokeRect(48, 48, 984, 1254);
    for (const [cx, cy, sx, sy] of [[48, 48, 1, 1], [1032, 48, -1, 1], [48, 1302, 1, -1], [1032, 1302, -1, -1]]) { g.beginPath(); [[0, 66], [66, 66], [66, 18], [26, 18], [26, 44], [46, 44]].forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](cx + a * sx, cy + b * sy)); g.lineWidth = 4; g.stroke(); }
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#7A2018'; g.font = `bold 62px ${F}`; g.fillText('BÌNH AN TỰ', 540, 158);
    g.font = `34px ${F}`; g.fillStyle = '#5b2a17'; g.fillText(`Quẻ xăm số ${no3(c.id)}`, 540, 210);
    g.font = `bold 30px ${F}`; const rw = g.measureText(c.rankLabel).width + 56; g.fillStyle = RANK_COLOR[c.rank]; g.beginPath(); if (g.roundRect) g.roundRect(540 - rw / 2, 234, rw, 54, 27); else g.rect(540 - rw / 2, 234, rw, 54); g.fill(); g.fillStyle = '#fff4d8'; g.fillText(c.rankLabel, 540, 271);
    g.fillStyle = '#8c1f16'; g.font = `bold 58px ${F}`; g.fillText(c.title, 540, 378);
    g.font = `28px ${F}`; g.fillStyle = '#5b3a22'; g.fillText(`${String(data.playerName || 'Khách').slice(0, 24)} · ${fmtDate(x.at)} · cầu ${topicOf(x.topic)[2].toLowerCase()}`, 540, 426);
    g.fillStyle = '#2B1D14'; g.font = `italic 46px ${F}`; c.poem.forEach((l, i) => g.fillText(l, 540, 520 + i * 66));
    const rule = y => { g.strokeStyle = '#7A201866'; g.lineWidth = 2; g.beginPath(); g.moveTo(330, y); g.lineTo(750, y); g.stroke(); };
    rule(758);
    // Chọn cỡ chữ lớn nhất sao cho phần chữ không chạm chân trang (quẻ dài thì chữ nhỏ lại một chút).
    let size = 35, sum, adv, lh; do { size--; lh = Math.round(size * 1.34); g.font = `${size}px ${F}`; sum = wrap(g, c.summary, 840); adv = wrap(g, c.advice, 640); } while (size > 26 && 812 + (sum.length + adv.length + 2) * lh + 24 > 1196);
    let y = 812; const block = (t, lines) => { g.fillStyle = '#7A2018'; g.font = `bold ${size}px ${F}`; g.fillText(t, 540, y); y += lh; g.fillStyle = '#2B1D14'; g.font = `${size}px ${F}`; for (const l of lines) { g.fillText(l, 540, y); y += lh; } };
    block('Thánh ý', sum); y += 24; block('Lời khuyên Tu Tâm', adv); cv.textBottom = y - lh;
    // Dấu triện vuông đỏ
    const sx = 872, sy = 1116, s = 112; g.fillStyle = '#b3261e'; g.fillRect(sx, sy, s, s); g.strokeStyle = '#F7EED6'; g.lineWidth = 3; g.strokeRect(sx + 7, sy + 7, s - 14, s - 14); g.fillStyle = '#F7EED6'; g.font = `bold 25px ${F}`; ['BÌNH', 'AN', 'TỰ'].forEach((t, i) => g.fillText(t, sx + s / 2, sy + 39 + i * 28));
    g.fillStyle = '#6b4a30'; g.font = `27px ${F}`; g.fillText('Bình An Tự · Mang tính giải trí', 540, 1238); g.font = `italic 24px ${F}`; g.fillText('Vạn sự tùy duyên', 540, 1272);
    return cv;
  }
  async function share(c, x) {
    try {
      const blob = await new Promise(r => drawLeaf(c, x).toBlob(r, 'image/png')); if (!blob) throw new Error('canvas');
      const name = `binh-an-tu-que-${no3(c.id)}.png`, file = new File([blob], name, { type: 'image/png' });
      if (navigator.share && navigator.canShare?.({ files: [file] }) && matchMedia('(pointer:coarse)').matches) { await navigator.share({ files: [file], title: 'Bình An Tự · Lá xăm', text: `Quẻ ${no3(c.id)} · ${c.title}` }); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Đã tải ảnh lá xăm về thiết bị');
    } catch (e) { if (e?.name === 'AbortError') return; console.error(e); toast('Chưa thể tạo ảnh lá xăm trong trình duyệt này'); }
  }
  return { openHub, open, openHistory, bookCard, drawLeaf, load, listToday: today };
}
