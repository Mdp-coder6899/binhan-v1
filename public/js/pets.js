// =====================================================================
// VƯỜN THÚ BÌNH AN — mô hình 4 loài (mèo, chó, bồ câu, rùa), trang phục, hoạt ảnh, đi theo chủ, giao diện chăm sóc / nhận nuôi.
// Dựng hoàn toàn bằng hình khối Three.js gộp màu đỉnh (như avatar.js), tham chiếu tạo hình: thu-cung-concept-sheet.png
// (mèo tam thể vòng cổ lục lạc, chó vàng khăn hoa sen, bồ câu trắng vòng chân sen, rùa cảnh quai yên xanh).
// Mỗi bé ~8–12 lần vẽ; hình học lưu đệm theo (bé, trang phục) nên nhiều người nuôi cùng bé dùng chung trên GPU.
// Hướng trước của mô hình là −z (giống nhân vật): rotation.y = yaw của chủ là cùng hướng nhìn.
// =====================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ITEMS, PET_SPECIES, PET_FUND, ACTIONS, petWearFits, PET_NAME_MAX } from './catalog.js';

const PI = Math.PI, V3 = THREE.Vector3;
const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz));
const P = {
  sph: new THREE.SphereGeometry(1, 12, 9), lo: new THREE.SphereGeometry(1, 8, 6), cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
  cone: new THREE.ConeGeometry(1, 1, 10), tri: new THREE.ConeGeometry(1, 1, 3), box: new THREE.BoxGeometry(1, 1, 1),
  half: new THREE.SphereGeometry(1, 16, 8, 0, PI * 2, 0, PI / 2), tor: new THREE.TorusGeometry(1, .16, 6, 20), arch: new THREE.TorusGeometry(1, .05, 5, 16, PI)
};
const MATV = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78 });
const MATG = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .45 }); // kim loại (chuông, khóa)
const _c = new THREE.Color(), geoCache = new Map();
function merged(parts) {
  const list = parts.map(([geo, m, c]) => { const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    _c.set(c); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; });
  const out = mergeGeometries(list, false); list.forEach(g => g.dispose()); out.computeBoundingSphere(); return out;
}
// Một khớp (pivot) + mesh gộp; key để lưu đệm hình học.
function joint(parent, key, parts, x = 0, y = 0, z = 0, gold = null) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  if (parts.length) { let geo = geoCache.get(key); if (!geo) { geo = merged(parts); geoCache.set(key, geo); } const m = new THREE.Mesh(geo, MATV); m.castShadow = true; g.add(m); }
  if (gold?.length) { const k2 = key + '|g'; let geo = geoCache.get(k2); if (!geo) { geo = merged(gold); geoCache.set(k2, geo); } g.add(new THREE.Mesh(geo, MATG)); }
  return g;
}
const EYE = '#2a2220', WHITE = '#ffffff', PINK = '#f2a7b0';
const eyes = (x, y, z, r, iris = EYE) => [-1, 1].flatMap(s => [[P.sph, M(s * x, y, z, 0, 0, 0, r, r * 1.12, r * .7), iris], [P.lo, M(s * x - s * r * .25, y + r * .4, z - r * .55, 0, 0, 0, r * .34), WHITE]]);

// ------------------------------------------------------------------ dựng từng loài
// Trả về { root, body, head, tail, legs[], wings[], neck, bodyY, anchor{neck, back} } — trang phục gắn vào các khớp này.
function buildCat(L, key) {
  const root = new THREE.Group(), body = joint(root, key + 'b', [
    [P.sph, M(0, .26, .02, 0, 0, 0, .15, .14, .21), L.a], [P.sph, M(0, .25, -.12, 0, 0, 0, .115, .12, .09), L.b], [P.sph, M(0, .19, .02, 0, 0, 0, .12, .08, .16), L.b],
    ...(L.calico ? [[P.sph, M(.07, .33, .07, 0, 0, 0, .1, .07, .11), L.c], [P.sph, M(-.08, .31, -.03, 0, 0, 0, .08, .07, .09), L.d], [P.sph, M(-.05, .3, .14, 0, 0, 0, .07, .06, .07), L.c]] : []),
    ...(L.stripe ? [-.09, 0, .09].map(z => [P.box, M(0, .395, z, 0, 0, 0, .16, .02, .035), L.c]) : [])]);
  const head = joint(body, key + 'h', [
    [P.sph, M(0, 0, 0, 0, 0, 0, .17, .155, .15), L.a], [P.sph, M(0, -.045, -.11, 0, 0, 0, .1, .07, .06), L.b],
    ...[-1, 1].flatMap(s => [[P.cone, M(s * .1, .135, -.01, 0, 0, -s * .35, .058, .115, .04), s < 0 && L.calico ? L.d : L.a], [P.cone, M(s * .1, .128, -.03, 0, 0, -s * .35, .035, .08, .02), PINK]]),
    ...(L.calico ? [[P.sph, M(-.075, .07, -.01, 0, 0, 0, .1, .08, .1), L.d], [P.sph, M(.085, .06, .01, 0, 0, 0, .08, .075, .08), L.c]] : []),
    ...(L.stripe ? [[P.box, M(0, .13, -.04, 0, 0, 0, .025, .04, .08), L.c], [P.box, M(-.05, .12, -.04, 0, 0, .3, .02, .04, .07), L.c], [P.box, M(.05, .12, -.04, 0, 0, -.3, .02, .04, .07), L.c]] : []),
    ...eyes(.065, .02, -.135, .032, L.eye), [P.sph, M(0, -.022, -.168, 0, 0, 0, .02, .014, .012), '#e98a95'], [P.sph, M(0, -.07, -.15, 0, 0, 0, .025, .012, .015), '#e47c8a']], 0, .42, -.17);
  const tail = joint(body, key + 't', [[P.cyl, M(0, .11, .05, -.45, 0, 0, .03, .25, .03), L.calico ? L.c : L.a], [P.sph, M(0, .23, .11, 0, 0, 0, .036), L.calico ? L.d : L.c]], 0, .3, .2);
  const legs = [[-.08, -.11], [.08, -.11], [-.08, .11], [.08, .11]].map(([x, z], i) => joint(root, key + 'l', [[P.cyl, M(0, -.075, 0, 0, 0, 0, .042, .15, .042), L.a], [P.sph, M(0, -.14, -.012, 0, 0, 0, .047, .03, .055), L.b]], x, .15, z));
  return { root, body, head, tail, legs, wings: [], bodyY: .26, anchor: { neck: [0, .35, -.15], neckR: .1, coat: [.15, .14, .21, .26] } };
}
function buildDog(L, key) {
  const root = new THREE.Group(), body = joint(root, key + 'b', [
    [P.sph, M(0, .3, .02, 0, 0, 0, .17, .155, .25), L.a], [P.sph, M(0, .28, -.15, 0, 0, 0, .13, .135, .1), L.b], [P.sph, M(0, .22, .03, 0, 0, 0, .13, .08, .19), L.b],
    ...(L.spots ? [[.09, .39, .05, .06], [-.1, .36, -.04, .05], [-.04, .41, .14, .045], [.12, .3, .15, .04]].map(([x, y, z, r]) => [P.sph, M(x, y, z, 0, 0, 0, r, r * .7, r), L.spots]) : [])]);
  const head = joint(body, key + 'h', [
    [P.sph, M(0, 0, 0, 0, 0, 0, .19, .175, .17), L.a], [P.sph, M(0, .03, -.11, 0, 0, 0, .06, .11, .07), L.b], [P.sph, M(0, -.055, -.15, 0, 0, 0, .1, .08, .1), L.b],
    [P.sph, M(0, -.025, -.245, 0, 0, 0, .036, .028, .026), '#2a201c'], [P.sph, M(0, -.115, -.2, .3, 0, 0, .04, .012, .05), '#e7838f'],
    ...[-1, 1].map(s => [P.sph, M(s * .165, -.01, .0, 0, 0, s * .28, .055, .12, .085), L.ear]), ...eyes(.07, .035, -.145, .034, L.eye),
    ...(L.spots ? [[P.sph, M(.09, .08, -.02, 0, 0, 0, .07, .06, .07), L.spots]] : [])], 0, .5, -.21);
  const tail = joint(body, key + 't', [[P.sph, M(0, .08, .03, .4, 0, 0, .075, .11, .07), L.a], [P.sph, M(0, .16, -.02, 0, 0, 0, .06), L.b]], 0, .38, .23);
  const legs = [[-.1, -.14], [.1, -.14], [-.1, .15], [.1, .15]].map(([x, z]) => joint(root, key + 'l', [[P.cyl, M(0, -.09, 0, 0, 0, 0, .052, .18, .052), L.a], [P.sph, M(0, -.175, -.015, 0, 0, 0, .058, .035, .068), L.b]], x, .19, z));
  return { root, body, head, tail, legs, wings: [], bodyY: .3, anchor: { neck: [0, .41, -.19], neckR: .12, coat: [.17, .155, .25, .3] } };
}
function buildPigeon(L, key) {
  const root = new THREE.Group(), body = joint(root, key + 'b', [
    [P.sph, M(0, .2, .01, -.15, 0, 0, .12, .12, .17), L.a], [P.sph, M(0, .21, -.09, 0, 0, 0, .1, .1, .08), L.a],
    [P.box, M(0, .18, .19, .35, 0, 0, .1, .02, .13), L.b], ...(L.neck ? [[P.sph, M(0, .27, -.09, 0, 0, 0, .085, .05, .075), L.neck]] : []),
    ...(L.dots ? [[-.05, .26, -.11], [.05, .26, -.11], [0, .25, -.13], [-.07, .24, -.06], [.07, .24, -.06]].map(([x, y, z]) => [P.lo, M(x, y, z, 0, 0, 0, .012), L.dots]) : [])]);
  const head = joint(body, key + 'h', [[P.sph, M(0, 0, 0, 0, 0, 0, .085, .085, .085), L.a], [P.cone, M(0, -.012, -.105, -PI / 2, 0, 0, .022, .06, .022), L.beak],
    [P.lo, M(0, .008, -.075, 0, 0, 0, .022, .016, .02), '#f4ecea'], ...eyes(.048, .018, -.06, .02, L.eye)], 0, .33, -.1);
  const wings = [-1, 1].map(s => joint(body, key + 'w', [[P.sph, M(0, -.03, .05, 0, 0, 0, .025, .085, .15), L.b], [P.sph, M(0, -.02, .0, 0, 0, 0, .028, .07, .1), L.a]], s * .115, .25, 0));
  const legs = [-1, 1].map(s => joint(root, key + 'l', [[P.cyl, M(0, -.045, 0, 0, 0, 0, .011, .09, .011), L.beak], [P.box, M(0, -.09, -.02, 0, 0, 0, .04, .008, .05), L.beak]], s * .04, .1, 0));
  return { root, body, head, tail: null, legs, wings, bodyY: .2, anchor: { neck: [0, .28, -.09], neckR: .07, leg: true } };
}
function buildTurtle(L, key) {
  const root = new THREE.Group(), body = joint(root, key + 'b', [
    [P.half, M(0, .07, 0, 0, 0, 0, .24, .18, .3), L.b], [P.cyl, M(0, .07, 0, 0, 0, 0, .255, .035, .315), L.c], [P.sph, M(0, .055, 0, 0, 0, 0, .22, .04, .28), '#d9c992'],
    ...[[0, .245, 0, .07], [-.11, .2, -.1, .055], [.11, .2, -.1, .055], [-.11, .2, .1, .055], [.11, .2, .1, .055], [0, .22, -.17, .05], [0, .22, .17, .05]].map(([x, y, z, r]) => [P.sph, M(x, y, z, 0, 0, 0, r, .022, r), L.c])]);
  const head = joint(body, key + 'h', [[P.cyl, M(0, 0, -.04, PI / 2 - .25, 0, 0, .05, .12, .05), L.a], [P.sph, M(0, .035, -.12, 0, 0, 0, .085, .075, .09), L.a], ...eyes(.05, .055, -.18, .02, L.eye),
    [P.sph, M(0, .01, -.205, 0, 0, 0, .025, .008, .012), '#c46a6a']], 0, .11, -.28);
  const tail = joint(body, key + 't', [[P.cone, M(0, 0, .04, PI / 2, 0, 0, .03, .08, .03), L.a]], 0, .07, .3);
  const legs = [[-.18, -.17], [.18, -.17], [-.18, .17], [.18, .17]].map(([x, z]) => joint(root, key + 'l', [[P.sph, M(0, -.025, 0, 0, 0, 0, .065, .04, .075), L.a]], x, .06, z));
  return { root, body, head, tail, legs, wings: [], bodyY: .07, anchor: { shell: true } };
}
const BUILD = { meo: buildCat, cho: buildDog, bocau: buildPigeon, rua: buildTurtle };

// Trang phục: gắn thêm mesh vào khớp của bé (lớp mỹ phẩm rời, không che đặc điểm loài).
function addWear(m, wearId, key) {
  const W = ITEMS[wearId]; if (!W) return null; const L = W.look, A = m.anchor, k = key + '|' + wearId;
  // Mỗi trang phục là MỘT khớp gắn vào thân / chân; trả về khớp đó để tháo ra khi đổi đồ.
  const g = { add: j => { g.j = j; }, j: null };
  if (wearId === 'tp_vongluc' || wearId === 'tp_khansen') {
    const [x, y, z] = A.neck, r = A.neckR, parts = [[P.tor, M(x, y, z, PI / 2 - .35, 0, 0, r, r, r * 1.6), L.a]];
    if (wearId === 'tp_khansen') parts.push([P.tri, M(x, y - .075, z - .06, PI - .3, 0, 0, r * .95, r * 1.1, r * .35), L.a], [P.lo, M(x, y - .07, z - .1, 0, 0, 0, .022), L.b]);
    g.add(joint(m.body, k, parts, 0, 0, 0, wearId === 'tp_vongluc' ? [[P.sph, M(x, y - r * .75, z - r * .55, 0, 0, 0, .028), L.b]] : null));
  } else if (wearId === 'tp_aolen') {
    const [rx, ry, rz, y] = A.coat;
    g.add(joint(m.body, k, [[P.half, M(0, y + .005, .03, 0, 0, 0, rx * 1.08, ry * 1.12, rz * .8), L.a], [P.cyl, M(0, y + .01, .03, 0, 0, 0, rx * 1.1, .02, rz * .82), L.b]]));
  } else if (wearId === 'tp_vongchan') {
    g.add(joint(m.legs[0], k, [[P.tor, M(0, -.06, 0, PI / 2, 0, 0, .02, .02, .03), L.a], [P.lo, M(.012, -.07, -.018, 0, 0, 0, .014), L.b]]));
  } else if (wearId === 'tp_nocobc') {
    const [x, y, z] = A.neck; g.add(joint(m.body, k, [[P.cone, M(x - .035, y - .01, z - .05, 0, 0, PI / 2, .025, .05, .018), L.a], [P.cone, M(x + .035, y - .01, z - .05, 0, 0, -PI / 2, .025, .05, .018), L.a], [P.lo, M(x, y - .01, z - .055, 0, 0, 0, .016), L.b]]));
  } else if (wearId === 'tp_hoamai') {
    g.add(joint(m.body, k, [...Array.from({ length: 7 }, (_, i) => { const a = i / 7 * PI * 2; return [P.sph, M(Math.cos(a) * .045, .275, Math.sin(a) * .045, Math.sin(a) * .5, 0, -Math.cos(a) * .5, .028, .05, .02), L.a]; }), [P.lo, M(0, .28, 0, 0, 0, 0, .03), L.b]]));
  } else if (wearId === 'tp_yenrua') {
    g.add(joint(m.body, k, [-.09, .09].map(z => [P.arch, M(0, .07, z, 0, 0, 0, .258, .195, 1), L.a]), 0, 0, 0, [-.09, .09].flatMap(z => [-1, 1].map(s => [P.box, M(s * .2, .15, z, 0, 0, s * .6, .035, .035, .02), L.b]))));
  }
  return g.j;
}

// ------------------------------------------------------------------ bé (mô hình + hoạt ảnh + đi theo)
const SPEC = {
  meo: { off: [-.8, .55], walk: 2.1, run: 4.8, near: .38, scale: 1.15 },
  cho: { off: [.85, .45], walk: 2.3, run: 5.2, near: .4, scale: 1.12 },
  bocau: { off: [.6, -.25], walk: 1.1, run: 1.4, fly: 6.5, near: .3, scale: 1.25 },
  rua: { off: [.6, .95], walk: .85, run: 1.25, near: .35, scale: 1.15, catchup: 7 }
};
export class PetActor {
  constructor(item, wear = null) { this.item = item; this.sp = ITEMS[item].species; this.cfg = SPEC[this.sp]; this.pos = new V3(); this.yaw = 0; this.phase = Math.random() * 6;
    this.idle = 0; this.act = null; this.air = 0; this.flying = false; this.sit = 0; this.next = 2 + Math.random() * 3; this.home = null; this.bowl = null; this.wear = null; this.puff = 0;
    const m = BUILD[this.sp](ITEMS[item].look, item); this.m = m; this.obj = m.root; m.root.scale.setScalar(this.cfg.scale); m.root.userData.pet = this; this.setWear(wear); }
  setWear(w) { if (this.wearObj) { this.wearObj.parent?.remove(this.wearObj); this.wearObj = null; } this.wear = w && petWearFits(w, this.item) ? w : null; if (this.wear) this.wearObj = addWear(this.m, this.wear, this.item); }
  place(x, z, yaw = this.yaw, y = 0) { this.pos.set(x, y, z); this.yaw = yaw; this.sync(); }
  sync() { this.obj.position.set(this.pos.x, this.pos.y + this.air, this.pos.z); this.obj.rotation.y = this.yaw; }
  doAct(kind, dur) { this.act = { kind, t: 0, dur }; if (kind === 'eat') this.showBowl(true); }
  showBowl(on) { if (on && !this.bowl) { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(.13, .1, .06, 14), new THREE.MeshStandardMaterial({ color: '#c9a86a', roughness: .6 }));
      const f = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, .02, 14), new THREE.MeshStandardMaterial({ color: this.sp === 'bocau' ? '#e9d48a' : this.sp === 'rua' ? '#7fae5a' : '#b0724a', roughness: .9 }));
      b.position.y = .03; f.position.y = .055; g.add(b, f); this.bowl = g; this.obj.parent?.add(g); }
    if (this.bowl) { this.bowl.visible = !!on; if (on) { const fx = -Math.sin(this.yaw) * .32 * this.cfg.scale, fz = -Math.cos(this.yaw) * .32 * this.cfg.scale; this.bowl.position.set(this.pos.x + fx, this.pos.y, this.pos.z + fz); } } }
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
    const m = this.m, t = this.phase, sp = this.sp, a = this.act?.kind, at = this.act ? this.act.t : 0;
    const f = moving === 2 ? 13 : 8, sw = moving ? (moving === 2 ? .7 : .45) : 0;
    m.legs.forEach((l, i) => { l.rotation.x = sw * Math.sin(t * f + (i === 0 || i === 3 ? 0 : PI)); });
    const wantSit = !moving && !this.act && ((sp === 'meo' && this.idle > 1.2) || (sp === 'cho' && this.idle > 5));
    this.sit += ((wantSit ? 1 : 0) - this.sit) * Math.min(1, dt * 4);
    m.body.rotation.x = this.sit * .38; m.body.rotation.z = 0; // ngồi: ngực nâng, mông hạ
    m.body.position.y = -this.sit * .04 + (moving ? Math.abs(Math.sin(t * f)) * .025 : 0); // đặt lại mỗi khung (các hoạt ảnh bên dưới chỉ cộng thêm)
    if (m.legs.length === 4) { m.legs[2].rotation.x += this.sit * 1.1; m.legs[3].rotation.x += this.sit * 1.1; }
    m.head.rotation.set(0, 0, 0); if (m.tail) m.tail.rotation.set(0, 0, 0); m.wings.forEach(w => w.rotation.set(0, 0, 0));
    if (sp === 'cho') { m.tail.rotation.z = Math.sin(t * (a === 'happy' ? 26 : 14)) * (a === 'happy' ? .7 : .45); m.head.rotation.x = moving ? 0 : Math.sin(t * 1.3) * .06; }
    if (sp === 'meo') { m.tail.rotation.z = Math.sin(t * 1.6) * .35; m.tail.rotation.x = -this.sit * .4 + (a === 'happy' ? -.5 : 0); m.head.rotation.z = Math.sin(t * .7) * .08; }
    if (sp === 'bocau') { m.head.position.z = -.1 + (moving === 1 ? Math.sin(t * f) * .02 : 0);
      if (this.flying || this.air > .05) m.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (.5 + Math.sin(t * 22) * .9); });
      else if (!moving && !a) { const peck = (t % 3.4) < .5 ? Math.sin((t % 3.4) / .5 * PI) : 0; m.head.rotation.x = peck * .9; m.head.position.z = -.1 - peck * .02; } }
    if (sp === 'rua') { m.head.position.z = -.28 - (moving ? .02 : (Math.sin(t * .6) * .5 + .5) * .05); m.tail.rotation.y = Math.sin(t * 2) * .3; }
    if (a === 'eat') { const k = Math.sin(at * 9) * .5 + .5; m.head.rotation.x = .45 + k * .25 + (sp === 'bocau' ? .5 : 0); if (sp === 'rua') m.head.position.z = -.33; }
    if (a === 'happy') { const k = Math.sin(at * PI / this.act.dur);
      if (sp === 'cho') { m.body.position.y += Math.abs(Math.sin(at * 9)) * .09; m.head.rotation.z = Math.sin(at * 8) * .2; }
      if (sp === 'meo') { m.head.rotation.z = Math.sin(at * 5) * .35; m.body.rotation.z = Math.sin(at * 5) * .08; }
      if (sp === 'bocau') { m.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (.4 + Math.abs(Math.sin(at * 14)) * .9); }); m.body.position.y += k * .08; }
      if (sp === 'rua') { m.head.position.z = -.36; m.head.rotation.x = -.3 * k; m.body.position.y += Math.abs(Math.sin(at * 6)) * .02; } }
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
