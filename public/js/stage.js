// =====================================================================
// SÂN KHẤU HỒ SƠ ĐỒNG TU (khung nhân vật 3D trong hồ sơ, vẽ chung cảnh với Tủ đồ qua renderPreview):
//  · Đài sen dưới chân. Màu theo hạng khi mở từ Bảng xếp hạng: Top 1 vàng · Top 2 bạc · Top 3 đồng · Top 4–10 vàng nhạt
//    · Top 11–20 nâu đồng · còn lại sen hồng tự nhiên. Top 1–3 có ánh tự phát sáng nhẹ (emissive).
//  · Thú cưng của người đó (tối đa 4 bé, bé đang theo chân đứng đầu) đi vòng quanh: mèo / chó chạy, rùa bò chậm, bồ câu bay vòng trên đầu.
// Vòng hào quang sau đầu vẽ bằng CSS (.pf-halo trong index.html); hào quang cấp 50–99 vẫn là setLevelAura của nhân vật.
// =====================================================================
import * as THREE from 'three';
import { PetActor } from './pets.js';
import { ITEMS } from './catalog.js';

export const LOTUS_TIERS = {
  '':  { petal: '#f0bfca', inner: '#fde4e9', base: '#4f6e3f', pod: '#e8cc68', glow: '#000000' },
  r1:  { petal: '#eabb4e', inner: '#ffe7a0', base: '#7a5612', pod: '#fff0bd', glow: '#a07414' },
  r2:  { petal: '#c3ccd6', inner: '#f1f4f8', base: '#56626e', pod: '#ffffff', glow: '#6e7a88' },
  r3:  { petal: '#cf8a50', inner: '#f0c29a', base: '#6e421e', pod: '#ffdcb8', glow: '#8a4c1e' },
  r10: { petal: '#e4c986', inner: '#faefcf', base: '#6f5e33', pod: '#f5e2a2', glow: '#94762a' },
  r20: { petal: '#c39a76', inner: '#ead4bd', base: '#5f4631', pod: '#eed3b0', glow: '#000000' }
};

// Đài sen ~ bán kính 0,62; mặt trên (đài gương sen) cao ~0,2 = chỗ nhân vật đứng (renderPreview đặt nhân vật ở y = 0,2).
export function makeLotus() {
  const g = new THREE.Group(), std = () => new THREE.MeshStandardMaterial({ roughness: .55, emissiveIntensity: 1 });
  const mats = { petal: std(), inner: std(), base: std(), pod: std() };
  mats.base.roughness = .8;
  const leaf = new THREE.Mesh(new THREE.CylinderGeometry(.58, .5, .05, 32), mats.base); leaf.position.y = .025; g.add(leaf);
  const petal = new THREE.SphereGeometry(1, 14, 10);
  const ring = (n, r, y, sx, sy, sz, tilt, off, mat) => { for (let i = 0; i < n; i++) {
    const pv = new THREE.Group(); pv.rotation.y = (i + off) / n * Math.PI * 2;
    const m = new THREE.Mesh(petal, mat); m.scale.set(sx, sy, sz); m.position.set(0, y, r); m.rotation.x = tilt; pv.add(m); g.add(pv); } };
  ring(12, .4, .11, .15, .05, .27, -.62, 0, mats.petal);    // cánh ngoài, xòe rộng
  ring(10, .3, .15, .12, .045, .22, -.95, .5, mats.petal);  // cánh giữa
  ring(8, .19, .19, .09, .04, .16, -1.25, 0, mats.inner);   // cánh trong, dựng đứng ôm chân
  const pod = new THREE.Mesh(new THREE.CylinderGeometry(.17, .15, .06, 24), mats.pod); pod.position.y = .17; g.add(pod);
  g.scale.setScalar(1.15);
  return { group: g, mats };
}
// Độ phát sáng theo hạng: hạng 1 = 1, giảm đều tới hạng 10 = 0,2; từ hạng 11 (hoặc không mở từ bảng) = 0.
// Dùng chung cho ánh tự sáng của cánh sen (3D) và quầng sáng CSS quanh chân đài (.pf-glow, biến --lg).
export const lotusGlow = rank => rank >= 1 && rank <= 10 ? Math.round((1 - (rank - 1) * .8 / 9) * 100) / 100 : 0;
export function setLotusTier(L, tier, glow = 0) {
  if (L.tier === tier && L.glow === glow) return; L.tier = tier; L.glow = glow; const c = LOTUS_TIERS[tier] || LOTUS_TIERS[''];
  for (const k of ['petal', 'inner', 'base', 'pod']) { L.mats[k].color.set(c[k]); L.mats[k].emissive.set(k === 'base' ? '#000000' : c.glow); L.mats[k].emissiveIntensity = glow * 1.5; }
}

// Làn của từng nhóm quanh đài sen (quỹ đạo elip: rộng ngang rx, nông trước–sau rz để bé đi ngang phía trước không che hết người):
// run = mèo + chó chung một làn, cùng tốc độ, chia đều khoảng cách nên không dồn cục · crawl = rùa bò chậm làn trong · fly = bồ câu bay ngang vai.
const LANES = {
  run:   { rx: 1.12, rz: .78, w: .75, mv: 2, start: 0 },
  crawl: { rx: .92, rz: .7, w: .18, mv: 1, start: Math.PI / 2 },
  fly:   { rx: .62, rz: .42, w: 1.1, mv: 2, start: -Math.PI / 2, y: 2.05 } // vòng nhỏ trên đầu, ngang vòng hào quang: không che mặt
};
const LANE_OF = { meo: 'run', cho: 'run', rua: 'crawl', bocau: 'fly' };
const STAGE_PET_SCALE = .82; // nhỏ hơn ngoài sân chùa một chút để nhân vật vẫn là trung tâm
export const STAGE_PET_MAX = 4;
export class StagePets {
  constructor(scene) { this.scene = scene; this.list = []; this.key = ''; this.t = null; }
  // pets: [{ item, wear }] — dựng lại chỉ khi danh sách đổi.
  set(pets) {
    const want = (pets || []).filter(p => ITEMS[p.item]?.slot === 'thu').slice(0, STAGE_PET_MAX), key = JSON.stringify(want);
    if (key === this.key) return; this.key = key; this.t = null;
    this.list.forEach(p => { p.a.dispose(); this.scene.remove(p.holder); }); this.list = [];
    const n = {};
    for (const p of want) {
      const a = new PetActor(p.item, p.wear || null), holder = new THREE.Group(), lane = LANE_OF[a.sp];
      holder.scale.setScalar(STAGE_PET_SCALE); holder.add(a.obj); this.scene.add(holder);
      n[lane] = (n[lane] || 0) + 1; this.list.push({ a, holder, lane, i: n[lane] - 1 });
    }
    for (const p of this.list) p.ph = LANES[p.lane].start + p.i / n[p.lane] * Math.PI * 2;
  }
  show(on) { for (const p of this.list) p.holder.visible = on; }
  // still = người xem bật "giảm chuyển động": các bé đứng yên quanh đài sen, nhìn ra trước.
  update(t, still = false) {
    const dt = this.t == null ? 0 : Math.min(.1, Math.max(0, t - this.t)); this.t = t;
    for (const p of this.list) {
      const a = p.a, L = LANES[p.lane], th = p.ph + (still ? 0 : t * L.w), k = 1 / STAGE_PET_SCALE; // toạ độ trong holder đã thu nhỏ
      const rx = still ? Math.max(L.rx, 1.05) : L.rx, rz = still ? Math.max(L.rz, .75) : L.rz;   // đứng yên: bồ câu đậu ngoài lá sen
      a.phase += dt; a.pos.set(Math.cos(th) * rx * k, 0, Math.sin(th) * rz * k);
      // Hướng trước của bé là −z (yaw theo quy ước PetActor.turn: atan2(−vx, −vz)); vận tốc = đạo hàm quỹ đạo elip.
      a.yaw = still ? Math.PI : Math.atan2(Math.sin(th) * rx, -Math.cos(th) * rz);
      if (L.y) { a.flying = !still; a.air = still ? 0 : (L.y + Math.sin(t * 2.2 + p.ph) * .12) * k; }
      a.pose(dt, still ? 0 : L.mv);
    }
  }
}
