// Vườn thú Bình An • dùng chung bề mặt với Mái ấm. Trục nhìn −Z cho thú đi theo.
import * as THREE from 'three';
import { makePet3D, wearPet, animatePet } from './thu3d.js';
import { ITEMS, PET_SPECIES, PET_FUND, ACTIONS, petWearFits, PET_NAME_MAX } from './catalog.js';
const PI = Math.PI, V3 = THREE.Vector3;
const SPEC = {
  meo: { off: [-.8, .55], walk: 2.1, run: 4.8, near: .38, scale: 1.15 },
  cho: { off: [.85, .45], walk: 2.3, run: 5.2, near: .4, scale: 1.12 },
  bocau: { off: [.6, -.25], walk: 1.1, run: 1.4, fly: 6.5, near: .3, scale: 1.25 },
  rua: { off: [.6, .95], walk: .85, run: 1.25, near: .35, scale: 1.15, catchup: 7 }
};
export class PetActor {
  constructor(item, wear = null) { this.item = item; this.sp = ITEMS[item].species; this.cfg = SPEC[this.sp]; this.pos = new V3(); this.yaw = 0; this.phase = Math.random() * 6;
    this.idle = 0; this.act = null; this.air = 0; this.flying = false; this.sit = 0; this.next = 2 + Math.random() * 3; this.home = null; this.bowl = null; this.wear = null; this.puff = 0;
    const m = makePet3D(item, true); this.m = m; this.obj = m.root; m.root.scale.setScalar(this.cfg.scale); m.root.userData.pet = this; this.setWear(wear); }
  setWear(w) { if (this.wearObj) { this.wearObj.parent?.remove(this.wearObj); this.wearObj = null; } this.wear = w && petWearFits(w, this.item) ? w : null; if (this.wear) this.wearObj = wearPet(this.m, this.wear, ITEMS[this.wear].look); }
  place(x, z, yaw = this.yaw, y = 0) { this.pos.set(x, y, z); this.yaw = yaw; this.sync(); }
  sync() { this.obj.position.set(this.pos.x, this.pos.y + this.air, this.pos.z); this.obj.rotation.y = this.yaw; }
  doAct(kind, dur) { this.act = { kind, t: 0, dur }; if (kind === 'eat') this.showBowl(true); }
  showBowl(on) { if (on && !this.bowl) { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(.13, .1, .06, 14), new THREE.MeshStandardMaterial({ color: '#c9a86a', roughness: .6 }));
      const f = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, .02, 14), new THREE.MeshStandardMaterial({ color: this.sp === 'bocau' ? '#e9d48a' : this.sp === 'rua' ? '#7fae5a' : '#b0724a', roughness: .9 }));
      b.position.y = .03; f.position.y = .055; g.add(b, f); this.bowl = g; this.obj.parent?.add(g); }
    if (this.bowl) { this.bowl.visible = !!on; if (on) { const reach = ({cho:.53,meo:.45,bocau:.34,rua:.42})[this.sp] * this.cfg.scale, fx = -Math.sin(this.yaw) * reach, fz = -Math.cos(this.yaw) * reach; this.bowl.position.set(this.pos.x + fx, this.pos.y, this.pos.z + fz); } } }
  dispose() { this.obj.parent?.remove(this.obj); this.bowl?.parent?.remove(this.bowl); }

  // owner: { x, z, yaw, hold } (hold = chủ đang ở nơi bé không theo vào: trong Chính điện, trên thuyền, đang ngồi…)
  // env: { walkable(x,z,r), heightAt(x,z), blocked(x,z) } — blocked = vùng bé không vào (lòng Chính điện…).
  update(dt, owner, env) {
    const c = this.cfg, sp = this.sp; this.phase += dt; let moving = 0, target = null;
    if (this.act) { this.act.t += dt; if (this.act.t >= this.act.dur) { if (this.act.kind === 'eat') this.showBowl(false); this.act = null; } }
    if (owner) {
      const bx = Math.sin(owner.yaw), bz = Math.cos(owner.yaw), rx = Math.cos(owner.yaw), rz = -Math.sin(owner.yaw);
      target = { x: owner.x + rx * c.off[0] + bx * c.off[1], z: owner.z + rz * c.off[0] + bz * c.off[1] };
      const far = Math.hypot(target.x - this.pos.x, target.z - this.pos.z);
      if (!owner.hold && (far > 28 || (c.catchup && far > c.catchup))) { this.teleportNear(owner, target, env); return this.pose(dt, 0); }
      if (owner.hold) target = null;
      if (this.act && far > 4) { if (this.act.kind === 'eat') this.showBowl(false); this.act = null; }
    } else if (this.home) target = this.homeTarget(dt);
    if (target && !this.act) {
      const dx = target.x - this.pos.x, dz = target.z - this.pos.z, d = Math.hypot(dx, dz);
      if (sp === 'bocau' && owner && d > 3.2) this.flying = true;
      if (this.flying && d < 1e-6) this.flying = false;
      if (this.flying) { const s = Math.min(d, c.fly * dt); this.pos.x += dx / d * s; this.pos.z += dz / d * s; this.turn(Math.atan2(-dx, -dz), dt * 8); moving = 2;
        this.air = Math.min(1.3, this.air + dt * 3); if (d < .5) this.flying = false; }
      else if (d > c.near) {
        const sp2 = d > 2.4 ? c.run : c.walk * Math.min(1, .5 + d), s = Math.min(d - c.near * .5, sp2 * dt), nx = this.pos.x + dx / d * s, nz = this.pos.z + dz / d * s;
        const ok = (x, z) => env.walkable(x, z, .18) && !env.blocked?.(x, z);
        if (ok(nx, nz)) { this.pos.x = nx; this.pos.z = nz; moving = sp2 > c.walk ? 2 : 1; }
        else if (ok(nx, this.pos.z)) { this.pos.x = nx; moving = 1; } else if (ok(this.pos.x, nz)) { this.pos.z = nz; moving = 1; }
        if (moving) this.turn(Math.atan2(-dx, -dz), dt * 7);
      }
    }
    if (!this.flying && this.air > 0) this.air = Math.max(0, this.air - dt * 2.5);
    if (!moving && owner && !this.act) { const dx = owner.x - this.pos.x, dz = owner.z - this.pos.z; if (Math.hypot(dx, dz) < 4) this.turn(Math.atan2(-dx, -dz), dt * 1.5); }
    this.pos.y = this.home?.y != null ? this.home.y : env.heightAt(this.pos.x, this.pos.z); // bồ câu đậu giàn, rùa nằm bờ đá: độ cao cố định
    this.idle = moving ? 0 : this.idle + dt;
    this.pose(dt, moving);
  }
  turn(to, k) { let d = to - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, k); }
  teleportNear(owner, target, env) {
    const tries = [[target.x, target.z], ...Array.from({ length: 8 }, (_, i) => [owner.x + Math.cos(i * PI / 4) * 1.2, owner.z + Math.sin(i * PI / 4) * 1.2])];
    for (const [x, z] of tries) if (env.walkable(x, z, .18) && !env.blocked?.(x, z)) { this.place(x, z, owner.yaw, env.heightAt(x, z)); this.puff = .5; this.flying = false; this.air = 0; return; }
  }
  homeTarget(dt) { const h = this.home; if (h.fixed) return null; this.next -= dt;
    if (this.next <= 0 || !h.goal) { this.next = 4 + Math.random() * 6; const a = Math.random() * PI * 2, r = Math.random() * h.r; h.goal = Math.random() < .35 ? null : { x: h.x + Math.cos(a) * r * (h.rx || 1), z: h.z + Math.sin(a) * r * (h.rz || 1) }; }
    return h.goal; }

  // Hoạt ảnh: bước chân, nhún thân, vẫy đuôi, ngồi (mèo / chó), mổ hạt (bồ câu), rướn cổ (rùa), ăn, vui khi được vuốt ve.
  pose(dt, moving) {
    const sp = this.sp, t = this.phase;
    let state = this.act?.kind || (moving === 2 ? 'run' : moving ? 'walk' : 'idle');
    if (this.flying || this.air > .05) state = 'fly';
    else if (state === 'idle') {
      if ((sp === 'meo' && this.idle > 1.2) || (sp === 'cho' && this.idle > 5)) state = 'sit';
      if (sp === 'bocau' && t % 5 < .65) state = 'peck';
    }
    animatePet(this.m, t, dt, state, this.act?.t ?? 0);
    this.sit = this.m.sit;
    if (this.puff > 0) { this.puff = Math.max(0, this.puff - dt); const s = this.cfg.scale * (1 - this.puff * .8); this.obj.scale.setScalar(s); } else this.obj.scale.setScalar(this.cfg.scale);
    this.sync();
  }
}
export const petName = (equip, item) => equip?.thuTen?.[item] || ITEMS[item]?.name || 'Bé';

// ------------------------------------------------------------------ giao diện Vườn thú
export function initPets(ctx) {
  const { $, $$, showModal, closeModal, toast, esc, data, Online } = ctx;
  let tab = 'care', state = null, confirmBuy = null;
  const live = () => Online.live, eq = () => data.equip || {}, inv = () => Online.me?.inventory || {};
  const owned = id => !!inv()[id], money = () => Online.me?.balance ?? 0;
  const newRef = p => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const swatch = L => `<span class="pet-sw">${[L.a, L.b, L.c || L.ear || L.beak, L.d || L.spots || L.neck].filter(Boolean).map(c => `<i style="background:${c}"></i>`).join('')}</span>`;
  // Ảnh chân dung thu nhỏ của bé (assets/vuon-thu/<id>.webp, 128 px, làm từ bộ ảnh Mái ấm); thiếu ảnh / lỗi tải thì về ô màu như cũ.
  const petPic = (id, it) => `<span class="pet-pic" data-fb='${swatch(it.look)}'><img src="assets/vuon-thu/${id}.webp" alt="${esc(it.name)}" width="52" height="52" loading="lazy" decoding="async" onerror="this.parentNode.outerHTML=this.parentNode.dataset.fb"></span>`;
  async function load() { if (!live()) return null; try { state = await Online.api('pets'); if (!Online.me.inventory) Online.me.inventory = (await Online.api('shop')).inventory; } catch (e) { toast(e.message); } return state; }
  async function open(t = tab) { tab = t; confirmBuy = null; render(); if (live()) { await Promise.all([load(), Online.api('shop').then(r => { Online.me.inventory = r.inventory; }).catch(() => {})]); render(); } }
  function render() {
    const T = [['care', '🧺 Chăm sóc'], ['adopt', '🏠 Nhận nuôi'], ['mine', '🐾 Bé của tôi'], ['wear', '🎀 Trang phục']];
    showModal('🐾 Vườn Thú Bình An', `<div class="tabs" role="tablist">${T.map(([k, v]) => `<button data-pt="${k}" class="${k === tab ? 'on' : ''}" role="tab" aria-selected="${k === tab}">${v}</button>`).join('')}</div><div id="petBody">${body()}</div>`, { sheet: true });
    $$('[data-pt]').forEach(b => b.onclick = () => { tab = b.dataset.pt; confirmBuy = null; render(); });
    bind();
  }
  const needLive = '<p class="note">Cần kết nối cộng đồng (☰ → Tài khoản) để nhận nuôi và lưu bé theo tài khoản.</p>';
  function body() {
    const E = eq(), cur = E.thu;
    if (tab === 'care') { const f = state?.fund, pct = f ? Math.min(100, f.total / f.goal * 100) : 0, A = ACTIONS.chamsoc;
      return `<p>Vườn thú ở bờ bắc, ngay cạnh Mái ấm thú cưng: góc mèo, góc chó, giàn bồ câu và hồ rùa. Chăm sóc là tự nguyện — các bé luôn khỏe, vui, không bị bỏ đói.</p>
        ${ctx.openMaiAm ? '<button class="small-btn" id="petMaiAm" style="width:100%">🏠 Thăm 15 bạn nhỏ cơ nhỡ ở Mái ấm bên cạnh</button>' : ''}
        <div class="card"><b>🥣 Quỹ thức ăn chung hôm nay</b>${f ? `<div class="meter"><i style="width:${pct}%"></i></div><small>${f.total}/${f.goal} búp sen ${f.total >= f.goal ? '· 🎉 các bé đã có bữa no' : ''} · chăm sóc góp ${f.care} · đạo hữu góp ${f.donated}</small>` : `<small>${live() ? 'Đang tải…' : 'Xem khi kết nối cộng đồng'}</small>`}
        <p class="note">Mỗi lượt chăm sóc có thưởng, chùa góp ${PET_FUND.care} búp sen vào quỹ. Muốn góp thêm (không bắt buộc):</p>
        <div class="row">${PET_FUND.presets.map(n => `<button class="small-btn" data-fund="${n}" ${!live() || (f && f.total >= f.goal) ? 'disabled' : ''}>Góp ${n} 🪷</button>`).join('')}</div></div>
        <button class="main-btn" id="petCare">🧺 Chăm sóc các bé · ~${A.min} giây · +${A.base} 🪷</button><p class="note">Tối đa ${A.daily} lượt có thưởng mỗi ngày; tính vào nhiệm vụ "Làm một việc công quả".</p>`; }
    if (tab === 'adopt') { if (!live()) return needLive;
      return `<p>Bé nào cũng là bạn đồng hành như nhau — khác nhau ở màu lông, hoa văn, tiếng kêu và dáng đi. Nuôi được nhiều bé, chọn một bé theo chân.</p><p class="note">Số dư: <b>${money()}</b> 🪷</p>
        ${Object.entries(PET_SPECIES).map(([sp, S]) => `<h4>${S.icon} ${S.name} <small style="font-weight:400;color:#a9977a">· ${esc(S.hint)}</small></h4><div class="pet-list">${Object.entries(ITEMS).filter(([, it]) => it.slot === 'thu' && it.species === sp).map(([id, it]) => `
          <div class="pet-card">${petPic(id, it)}<div><b>${esc(it.name)}</b><small>${it.price} 🪷</small></div>${owned(id) ? `<span class="pill ok">Đã nuôi</span>` : `<button class="small-btn ${confirmBuy === id ? 'primary' : ''}" data-buy="${id}">${confirmBuy === id ? `Xác nhận ${it.price} 🪷` : 'Nhận nuôi'}</button>`}</div>`).join('')}</div>`).join('')}`; }
    if (tab === 'mine') { if (!live()) return needLive; const mine = Object.entries(ITEMS).filter(([id, it]) => it.slot === 'thu' && owned(id));
      if (!mine.length) return `<p>Bạn chưa nhận nuôi bé nào.</p><button class="small-btn primary" data-goto="adopt">🏠 Xem các bé ở mục Nhận nuôi</button>`;
      return `${cur ? `<div class="card"><b>${PET_SPECIES[ITEMS[cur].species].icon} ${esc(petName(E, cur))} đang theo chân</b>
          <div class="row"><button class="small-btn primary" id="petFeed">🥣 Cho ăn · còn ${state?.food ?? 0}</button><button class="small-btn" id="petLove">🤲 Vuốt ve</button></div>
          <div class="row"><button class="small-btn" data-buyfood="1">Đổi thêm 1 phần · 10 🪷</button><button class="small-btn" data-buyfood="5">5 phần · 50 🪷</button></div>
          <p class="note">Không cho ăn thì bé vẫn khỏe và vui; cho ăn chỉ để xem bé ăn ngon lành.</p></div>` : ''}
        <div class="pet-list">${mine.map(([id, it]) => `<div class="pet-card">${petPic(id, it)}<div><b>${esc(petName(E, id))}</b><small>${esc(it.name)}</small></div>
          ${cur === id ? `<button class="small-btn" data-follow="">🏡 Để ở nhà</button>` : `<button class="small-btn primary" data-follow="${id}">🐾 Cho theo chân</button>`}
          <button class="small-btn ghost" data-rename="${id}" aria-label="Đặt tên">✏️</button></div>`).join('')}</div><p class="note">Bé theo chân hiện với mọi người trong chùa; vào Chính điện, lên thuyền hay ngồi thiền thì bé chờ ở chỗ an toàn gần đó.</p>`; }
    if (tab === 'wear') { if (!live()) return needLive; const sp = cur && ITEMS[cur].species;
      return `${cur ? `<p>Trang phục cho <b>${esc(petName(E, cur))}</b> (${PET_SPECIES[sp].name.toLowerCase()}). Chỉ để làm đẹp.</p>` : '<p>Chọn một bé theo chân để mặc thử trang phục.</p>'}
        <div class="pet-list">${Object.entries(ITEMS).filter(([, it]) => it.slot === 'thuphuc').map(([id, it]) => { const fit = sp && it.for.includes(sp), on = E.thuphuc === id;
          return `<div class="pet-card ${fit ? '' : 'dim'}">${swatch(it.look)}<div><b>${esc(it.name)}</b><small>${it.for.map(s => PET_SPECIES[s].name).join(', ')} · ${it.price} 🪷</small></div>
            ${!owned(id) ? `<button class="small-btn ${confirmBuy === id ? 'primary' : ''}" data-buy="${id}">${confirmBuy === id ? `Xác nhận ${it.price} 🪷` : 'Đổi'}</button>` : on ? `<button class="small-btn" data-wear="">Cởi ra</button>` : `<button class="small-btn primary" data-wear="${id}" ${fit ? '' : 'disabled'}>Mặc</button>`}</div>`; }).join('')}</div>`; }
    return '';
  }
  async function act(fn, ok) { try { const r = await fn(); if (r) Online.apply(r); if (ok) toast(ok); } catch (e) { toast(e.message); } }
  function bind() {
    $$('[data-goto]').forEach(b => b.onclick = () => { tab = b.dataset.goto; render(); });
    const care = $('#petCare'); if (care) care.onclick = () => { closeModal(); ctx.startPetCare(); };
    const ma = $('#petMaiAm'); if (ma) ma.onclick = () => ctx.openMaiAm();
    $$('[data-fund]').forEach(b => b.onclick = async () => { b.disabled = true; try { const r = await Online.api('pets/fund', { method: 'POST', body: { amount: Number(b.dataset.fund), ref: newRef('pf') } }); Online.apply(r); state = { ...state, fund: r.fund };
      toast(r.fund.total >= r.fund.goal ? `🙏 Góp ${r.amount} 🪷 · quỹ hôm nay đã đủ, các bé có bữa no` : `🙏 Đã góp ${r.amount} 🪷 vào quỹ thức ăn chung`); render(); ctx.petFundChanged?.(r.fund); } catch (e) { toast(e.message); b.disabled = false; } });
    $$('[data-buy]').forEach(b => b.onclick = async () => { const id = b.dataset.buy; if (confirmBuy !== id) { confirmBuy = id; render(); return; } confirmBuy = null; b.disabled = true;
      try { const r = await Online.buy(id); const it = ITEMS[id]; if (it.slot === 'thu') { toast(`🎉 Đã nhận nuôi ${it.name.toLowerCase()} · chọn “Cho theo chân” để bé đi cùng`); tab = 'mine'; } else toast(`🎀 Đã đổi ${it.name.toLowerCase()}`); render(); } catch (e) { toast(e.message); render(); } });
    $$('[data-follow]').forEach(b => b.onclick = async () => { const id = b.dataset.follow || null; b.disabled = true;
      try { await Online.equip('thu', id); data.equip = { ...data.equip, ...Online.me.user.equip }; ctx.save(); ctx.petRefresh(); toast(id ? `🐾 ${petName(eq(), id)} theo chân bạn` : '🏡 Bé ở nhà nghỉ ngơi'); render(); } catch (e) { toast(e.message); b.disabled = false; } });
    $$('[data-wear]').forEach(b => b.onclick = async () => { const id = b.dataset.wear || null; b.disabled = true;
      try { await Online.equip('thuphuc', id); data.equip = { ...data.equip, ...Online.me.user.equip }; ctx.save(); ctx.petRefresh(); render(); } catch (e) { toast(e.message); b.disabled = false; } });
    $$('[data-rename]').forEach(b => b.onclick = async () => { const id = b.dataset.rename, cur = petName(eq(), id); const v = prompt(`Đặt tên cho bé (tối đa ${PET_NAME_MAX} ký tự, để trống = tên gốc):`, eq().thuTen?.[id] || ''); if (v === null) return;
      try { const r = await Online.api('pets/name', { method: 'POST', body: { item: id, name: v } }); Online.me.user.equip = r.equip; data.equip = { ...data.equip, ...r.equip }; ctx.save(); toast(`✏️ ${esc(cur)} → ${petName(r.equip, id)}`); render(); } catch (e) { toast(e.message); } });
    $$('[data-buyfood]').forEach(b => b.onclick = async () => { const n = Number(b.dataset.buyfood); b.disabled = true; let k = 0;
      try { for (; k < n; k++) await Online.buy('thu_an'); } catch (e) { toast(e.message); } if (k) { state = { ...state, food: (state?.food || 0) + k }; toast(`🥣 Đã đổi ${k} phần thức ăn`); } render(); });
    const feed = $('#petFeed'); if (feed) feed.onclick = async () => { feed.disabled = true; try { const r = await Online.api('pets/feed', { method: 'POST', body: { ref: newRef('feed') } }); state = { ...state, food: r.food }; closeModal(); ctx.petAction('eat'); } catch (e) { toast(e.message); feed.disabled = false; } };
    const love = $('#petLove'); if (love) love.onclick = () => { closeModal(); ctx.petAction('happy'); };
  }
  return { open, load: () => load(), fund: () => state?.fund };
}
