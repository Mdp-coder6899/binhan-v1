// =====================================================================
// NHÂN VẬT CHIBI 3D (người chơi, người chơi khác, xem trước trong tủ đồ)
// Dựng hoàn toàn bằng Three.js geometry theo tham số `design` trong wardrobe.js.
// Giữ đúng tỷ lệ, khung xương (pose / head / leftArm / rightArm) và chất liệu của nhân vật bản V1.
//
// Hiệu năng: mỗi phần (thân, tay trái, tay phải, đầu) được gộp thành 1 mesh cho mỗi loại chất liệu
// bằng màu đỉnh (vertex colors) → ~15 lần vẽ cho một nhân vật; hình học được lưu đệm theo bộ đồ
// nên nhiều người chơi mặc cùng bộ dùng chung một bản trên GPU.
// =====================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ITEMS, DEFAULT_EQUIP } from './catalog.js';
import { CASUAL_HATS, BUN_COVER } from './wardrobe.js';

const PI = Math.PI, V3 = THREE.Vector3;
const Mx = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, order = 'XYZ') =>
  new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, order)), new V3(sx, sy, sz));
const mul = (a, b) => a.clone().multiply(b);

// Hình cơ bản dùng lại (clean() luôn nhân bản trước khi biến đổi).
const P = {
  sph: new THREE.SphereGeometry(1, 10, 8), sphLo: new THREE.SphereGeometry(1, 8, 6), box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10), disc: new THREE.CircleGeometry(1, 18)
};
const G = {
  cyl: (rt, rb, h, s = 12, open = false, ts = 0, tl = PI * 2) => new THREE.CylinderGeometry(rt, rb, h, s, 1, open, ts, tl),
  tor: (r, t, rs = 6, ts = 20, arc = PI * 2) => new THREE.TorusGeometry(r, t, rs, ts, arc),
  cone: (r, h, s = 10, open = false) => new THREE.ConeGeometry(r, h, s, 1, open),
  lathe: (pts, s = 16) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), s)
};

function clean(geo, m) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone(); if (m) g.applyMatrix4(m);
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  g.clearGroups(); g.morphAttributes = {}; return g;
}
const _c = new THREE.Color();
function mergeColored(parts) {
  const list = parts.map(([geo, m, c]) => { const g = clean(geo, m); _c.set(c); const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; });
  const out = mergeGeometries(list, false); list.forEach(g => g.dispose()); out.computeBoundingSphere(); return out;
}

// Chất liệu dùng chung cho mọi nhân vật (màu nằm ở đỉnh).
const MAT = {
  cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }),
  silk: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, side: THREE.DoubleSide }),
  gold: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, metalness: .55, emissive: '#4a3208', emissiveIntensity: .35 }),
  sheer: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide }),
  glow: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, emissive: '#ffb055', emissiveIntensity: .75 }),
  glowPink: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, emissive: '#ff86b8', emissiveIntensity: .5, transparent: true, opacity: .92 }),
  halo: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .55, depthWrite: false, side: THREE.DoubleSide })
};
const SKIN = new THREE.MeshStandardMaterial({ color: '#f2c9a3', roughness: .7 }), HAIR = new THREE.MeshStandardMaterial({ color: '#2a1f1a', roughness: .6 });
const DARK = new THREE.MeshStandardMaterial({ color: '#2a1d18', roughness: .5 }), SHINE = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .3 });
const BLUSH = new THREE.MeshStandardMaterial({ color: '#f19a9a', roughness: .8 }), LIPS = new THREE.MeshStandardMaterial({ color: '#d9707f', roughness: .6 });
export const AVATAR_MATERIALS = { ...MAT, SKIN, HAIR, DARK };

// ---------------------------------------------------------------------
// Bộ gom chi tiết: t.body / armL / armR / head, mỗi chi tiết [geometry, matrix, màu, chất liệu]
// Tọa độ: thân và đầu theo hệ của nhóm `pose` (mặt hướng -z, chân y=0, tâm đầu y=1.38);
// tay theo hệ của khớp vai (tay buông theo -y, bàn tay ở y=-0.57).
// ---------------------------------------------------------------------
class Kit {
  constructor() { this.t = { body: [], armL: [], armR: [], head: [] }; }
  add(t, cls, geo, m, c) { this.t[t].push([geo, m || new THREE.Matrix4(), c, cls]); return this; }
  b(cls, geo, m, c) { return this.add('body', cls, geo, m, c); }
  h(cls, geo, m, c) { return this.add('head', cls, geo, m, c); }
  arms(cls, geo, m, c) { this.add('armL', cls, geo, m, c); return this.add('armR', cls, geo, m, c); }
  build() {
    const out = {};
    for (const [t, parts] of Object.entries(this.t)) {
      const by = new Map(); for (const p of parts) { if (!by.has(p[3])) by.set(p[3], []); by.get(p[3]).push(p); }
      out[t] = [...by.entries()].map(([cls, ps]) => ({ cls, geo: mergeColored(ps) }));
    }
    return out;
  }
}

// Bán kính bề mặt áo theo chiều cao (hồ sơ tiện [[r,y]...]).
function radiusAt(profile, y) {
  const p = profile.filter(q => q[0] > 0).sort((a, b) => a[1] - b[1]);
  if (y <= p[0][1]) return p[0][0];
  for (let i = 1; i < p.length; i++) if (y <= p[i][1]) { const a = p[i - 1], b = p[i], t = (y - a[1]) / (b[1] - a[1] || 1); return a[0] + (b[0] - a[0]) * t; }
  return p[p.length - 1][0];
}
// Điểm trên mặt áo: ang = 0 là chính diện (-z), dương sang phải nhân vật (+x).
const surfPt = (r, y, ang, lift = .014) => new V3(Math.sin(ang) * (r + lift), y, -Math.cos(ang) * (r + lift));
// Ma trận đặt một họa tiết phẳng (mặt +z) áp lên bề mặt, hướng ra ngoài.
const onSurf = (r, y, ang, s = 1, rz = 0, lift = .014) => { const p = surfPt(r, y, ang, lift); return Mx(p.x, p.y, p.z, 0, PI - ang, rz, s, s, s, 'YXZ'); };
const front = (prof, x, y, lift = .014) => { const r = radiusAt(prof, y) + lift; return new V3(x, y, -Math.sqrt(Math.max(1e-4, r * r - x * x))); };
const backPt = (prof, x, y, lift = .014) => { const r = radiusAt(prof, y) + lift; return new V3(x, y, Math.sqrt(Math.max(1e-4, r * r - x * x))); };
// Ma trận cho một dải (hộp mỏng) nối hai điểm, mặt dẹt hướng ra ngoài thân.
function stripM(p1, p2, w, th = .02) {
  const up = new V3().subVectors(p2, p1), len = up.length(); up.normalize();
  const mid = new V3().addVectors(p1, p2).multiplyScalar(.5), out = new V3(mid.x, 0, mid.z).normalize();
  const right = new V3().crossVectors(up, out).normalize(), o2 = new V3().crossVectors(right, up).normalize();
  const m = new THREE.Matrix4().makeBasis(right, up, o2); m.scale(new V3(w, len, th)); m.setPosition(mid); return m;
}
const strip = (K, t, cls, p1, p2, w, c, th) => K.add(t, cls, P.box, stripM(p1, p2, w, th), c);
// Dải bám mặt cong: chia thành n đoạn, mỗi điểm chiếu lại lên bề mặt áo (trước hoặc sau).
function band(K, t, cls, prof, pt, x1, y1, x2, y2, w, c, lift = .02, th = .02, n = 7) {
  let prev = pt(prof, x1, y1, lift);
  for (let i = 1; i <= n; i++) { const k = i / n, p = pt(prof, x1 + (x2 - x1) * k, y1 + (y2 - y1) * k, lift); const ext = new V3().subVectors(p, prev).multiplyScalar(.08); strip(K, t, cls, prev.clone().sub(ext), p.clone().add(ext), w, c, th); prev = p; }
}
// Hoa phẳng (mai, sim...): n cánh quanh nhụy, áp theo ma trận M.
function flower(K, t, cls, M, size, petal, center, n = 5) {
  for (let i = 0; i < n; i++) { const a = i / n * PI * 2; K.add(t, cls, P.sphLo, mul(M, Mx(Math.sin(a) * size * .5, Math.cos(a) * size * .5, 0, 0, 0, -a, size * .3, size * .52, size * .1)), petal); }
  K.add(t, cls, P.sphLo, mul(M, Mx(0, 0, size * .06, 0, 0, 0, size * .22, size * .22, size * .1)), center);
}
// Sen phẳng (thêu trên áo): cánh nhọn xòe hình quạt + đài.
function lotusFlat(K, t, cls, M, size, outer, inner, center) {
  const fan = (n, spread, len, wid, c, z) => { for (let i = 0; i < n; i++) { const a = -spread / 2 + spread * i / (n - 1); K.add(t, cls, P.sphLo, mul(M, Mx(Math.sin(a) * len * .55, Math.cos(a) * len * .55, z, 0, 0, -a, wid, len * .55, size * .07)), c); } };
  fan(5, 2.3, size, size * .17, outer, 0); fan(3, 1.1, size * .8, size * .16, inner, size * .03);
  K.add(t, cls, P.sphLo, mul(M, Mx(0, -size * .08, size * .05, 0, 0, 0, size * .32, size * .12, size * .08)), center);
}
// Sen nổi 3D (cầm tay, cánh sen bay): cánh hướng lên quanh trục y.
function lotusCup(K, t, cls, M, size, outer, inner, center) {
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; K.add(t, cls, P.sphLo, mul(M, Mx(Math.sin(a) * size * .42, size * .35, Math.cos(a) * size * .42, .75, a, 0, size * .2, size * .48, size * .08, 'YXZ')), outer); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + .3; K.add(t, cls, P.sphLo, mul(M, Mx(Math.sin(a) * size * .2, size * .42, Math.cos(a) * size * .2, .35, a, 0, size * .16, size * .4, size * .07, 'YXZ')), inner); }
  K.add(t, cls, P.sphLo, mul(M, Mx(0, size * .3, 0, 0, 0, 0, size * .17, size * .1, size * .17)), center);
}
const arc = (K, t, cls, M, r, th, c, a = PI * 1.3) => K.add(t, cls, G.tor(r, th, 4, 12, a), M, c);

// ---------------------------------------------------------------------
// TÓC & GƯƠNG MẶT
// ---------------------------------------------------------------------
const HAIR_CAP = [new THREE.SphereGeometry(.43, 18, 10, 0, PI * 2, 0, PI * .56), Mx(0, 1.4, .02, .38, 0, 0)];
const HAIR_BACK = [new THREE.SphereGeometry(.3, 12, 8), Mx(0, 1.63, -.27, -.5, 0, 0, 1, .42, .5)];
function hairParts(style, H = '#2a1f1a') {
  const hair = [], bun = [];
  if (style === 'female') {
    hair.push([...HAIR_CAP, H], [new THREE.SphereGeometry(.44, 16, 10, 0, PI * 2, 0, PI * .6), Mx(0, 1.39, .05, .62, 0, 0, 1, 1, 1.02), H]);
    // Mái thưa trên trán, hai lọn tóc mai, tóc dài phía sau chạm vai.
    for (const [x, rz, s] of [[-.2, .55, 1], [-.06, .15, 1.1], [.09, -.2, 1], [.22, -.6, .9]]) hair.push([P.sph, Mx(x, 1.6, -.32, .5, 0, rz, .11 * s, .09, .065), H]);
    for (const sx of [-1, 1]) hair.push([P.sph, Mx(sx * .37, 1.24, -.1, 0, 0, sx * .12, .085, .26, .1), H]);
    hair.push([P.sph, Mx(0, 1.22, .2, -.15, 0, 0, .38, .42, .2), H]);
    bun.push([new THREE.SphereGeometry(.16, 12, 8), Mx(0, 1.85, .15), H], [G.tor(.1, .035, 6, 14), Mx(0, 1.76, .14, PI / 2, 0, 0), H]);
  } else if (style === 'short') {
    hair.push([...HAIR_CAP, H], [P.sph, Mx(-.1, 1.66, -.3, .55, 0, .3, .2, .09, .1), H], [P.sph, Mx(.12, 1.67, -.29, .55, 0, -.25, .16, .08, .09), H]);
  } else {
    hair.push([...HAIR_CAP, H], [...HAIR_BACK, H]);
    bun.push([new THREE.SphereGeometry(.17, 12, 8), Mx(0, 1.86, .14), H]);
    if (style === 'bunPin') bun.push([P.cyl, Mx(0, 1.88, .14, 0, 0, PI / 2 - .25, .014, .5, .014), '#9a6a3a'], [P.sph, Mx(.24, 1.94, .14, 0, 0, 0, .03), '#c9a45c']);
  }
  return { hair, bun };
}
const hairCache = new Map();
function hairGeo(style, color) {
  const key = color ? `${style}|${color}` : style; // màu khác mặc định (tóc bạc của nhân vật phụ) lưu đệm riêng
  if (!hairCache.has(key)) { const { hair, bun } = hairParts(style, color); hairCache.set(key, { hair: mergeColored(hair), bun: bun.length ? mergeColored(bun) : null }); }
  return hairCache.get(key);
}
const BASE = (() => {
  const merge = list => { const gs = list.map(([g, m]) => clean(g, m)); const o = mergeGeometries(gs, false); gs.forEach(g => g.dispose()); return o; };
  const eye = new THREE.SphereGeometry(.055, 8, 6);
  return {
    head: merge([[new THREE.SphereGeometry(.4, 18, 14), Mx(0, 1.38, 0)], [new THREE.SphereGeometry(.07, 8, 6), Mx(-.39, 1.36, 0, 0, 0, 0, 1, 1.4, .8)], [new THREE.SphereGeometry(.07, 8, 6), Mx(.39, 1.36, 0, 0, 0, 0, 1, 1.4, .8)]]),
    faceM: merge([[eye, Mx(-.14, 1.37, -.362, 0, 0, 0, 1, 1.3, .6)], [eye, Mx(.14, 1.37, -.362, 0, 0, 0, 1, 1.3, .6)], [P.box, Mx(0, 1.22, -.358, 0, 0, 0, .09, .022, .03)], [P.box, Mx(-.14, 1.47, -.355, 0, 0, .12, .11, .025, .03)], [P.box, Mx(.14, 1.47, -.355, 0, 0, -.12, .11, .025, .03)]]),
    // Nữ: mắt có hàng mi, chân mày mảnh cong, môi hồng.
    faceF: merge([[eye, Mx(-.14, 1.37, -.362, 0, 0, 0, 1.05, 1.35, .6)], [eye, Mx(.14, 1.37, -.362, 0, 0, 0, 1.05, 1.35, .6)], [P.box, Mx(-.2, 1.415, -.345, 0, -.3, .55, .05, .014, .02)], [P.box, Mx(.2, 1.415, -.345, 0, .3, -.55, .05, .014, .02)], [P.box, Mx(-.14, 1.48, -.352, 0, 0, .18, .1, .014, .02)], [P.box, Mx(.14, 1.48, -.352, 0, 0, -.18, .1, .014, .02)]]),
    lips: merge([[P.sph, Mx(0, 1.225, -.37, 0, 0, 0, .035, .016, .015)]]),
    shine: merge([[new THREE.SphereGeometry(.018, 6, 4), Mx(-.125, 1.395, -.392)], [new THREE.SphereGeometry(.018, 6, 4), Mx(.155, 1.395, -.392)]]),
    blush: merge([[P.sph, Mx(-.23, 1.28, -.31, 0, -.5, 0, .075, .04, .025)], [P.sph, Mx(.23, 1.28, -.31, 0, .5, 0, .075, .04, .025)]]),
    hand: (() => { const g = new THREE.SphereGeometry(.088, 10, 8); g.translate(0, -.57, 0); return g; })()
  };
})();

// ---------------------------------------------------------------------
// TRANG PHỤC
// ---------------------------------------------------------------------
const ROBE = [[0, .1], [.42, .1], [.46, .17], [.41, .4], [.34, .66], [.28, .86], [.2, .99], [0, 1.03]];
const shoes = (K, c, cls = 'cloth', sx = 1) => { for (const s of [-1, 1]) K.b(cls, P.sph, Mx(s * .15, .07, -.3, 0, 0, 0, .12 * sx, .072, .18), c); };
const sleeve = (K, cls, rt, rb, len, c, open = true) => { const g = G.cyl(rt, rb, len, 12, open); K.arms(cls, g, Mx(0, -len / 2, 0), c); };
const cuff = (K, cls, r, y, c, t = .032) => K.arms(cls, G.tor(r, t, 6, 16), Mx(0, y, 0, PI / 2, 0, 0), c);
// Thân và tay trên: hai ống quần + phần hông.
function trousers(K, c, rTop = .13, rBot = .12, top = .55, cls = 'cloth', hip = .33) { for (const s of [-1, 1]) K.b(cls, G.cyl(rTop, rBot, top - .08, 12), Mx(s * .135, (top + .08) / 2, 0), c); K.b(cls, G.lathe([[0, top - .06], [hip - .03, top - .06], [hip, top + .02], [0, top + .05]], 16), null, c); }

const STYLES = {
  // Áo tràng (bản V1): màu lấy từ món "Màu áo tràng" đang dùng.
  coban(K, d, ao) {
    const robe = ao.color, trim = ao.trim;
    K.b('cloth', G.lathe(ROBE), null, robe);
    for (const [g, m] of [[G.cyl(.36, .37, .1, 16), Mx(0, .58, 0)], [P.sphLo, Mx(0, .58, -.37, 0, 0, 0, .065)], [P.box, Mx(-.04, .46, -.41, 0, 0, .15, .06, .2, .03)], [P.box, Mx(.04, .46, -.41, 0, 0, -.15, .06, .2, .03)],
      [G.tor(.17, .045, 6, 16), Mx(0, 1.0, 0, PI / 2, 0, 0)], [P.box, Mx(-.075, .84, -.29, .29, 0, .45, .05, .36, .035)], [P.box, Mx(.075, .84, -.29, .29, 0, -.45, .05, .36, .035)], [G.tor(.455, .03, 6, 24), Mx(0, .14, 0, PI / 2, 0, 0)]]) K.b('cloth', g, m, trim);
    shoes(K, '#2a1d18');
    sleeve(K, 'cloth', .095, .165, .5, robe, false); cuff(K, 'cloth', .157, -.48, trim);
    if (d.pin === 'flower') flower(K, 'head', 'silk', Mx(-.3, 1.66, -.2, -.2, -.9, 0), .1, d.c.pin, '#f7d77a', 5);
  },
  // Nhân viên phụng sự: áo cổ trụ sáng màu, bảng tên nhỏ và quần suông kín đáo.
  staff(K, d) {
    const c = d.c, SH = [[0, .52], [.33, .52], [.345, .6], [.32, .78], [.27, .92], [.18, 1.0], [0, 1.03]];
    K.b('silk', G.lathe(SH), null, c.shirt); trousers(K, c.pants, .135, .125, .52);
    K.b('gold', G.tor(.338, .018, 6, 24), Mx(0, .54, 0, PI / 2, 0, 0), c.accent);
    for (const s of [-1, 1]) K.b('silk', P.box, Mx(s * .065, .985, -.16, -.45, 0, s * .24, .085, .045, .018), c.trim);
    strip(K, 'body', 'silk', front(SH, 0, .94, .025), front(SH, 0, .62, .025), .018, c.trim, .008);
    const bp = front(SH, -.17, .8, .025);
    K.b('cloth', P.box, Mx(bp.x, bp.y, bp.z, -.22, .45, 0, .08, .09, .012), '#f8f5ec');
    K.b('cloth', P.box, Mx(bp.x, bp.y + .025, bp.z - .004, -.22, .45, 0, .082, .022, .012), c.badge);
    shoes(K, c.shoe, 'gold', .95); sleeve(K, 'silk', .085, .11, .5, c.shirt, false); cuff(K, 'silk', .105, -.48, c.trim, .018);
    if (d.gender === 'nu' && d.pin === 'flower') flower(K, 'head', 'silk', Mx(-.3, 1.66, -.2, -.2, -.9, 0), .095, c.accent, '#e8d39a', 5);
  },
  // Cán bộ đón khách: đồng phục xanh than, cổ sáng, vạch vai và thẻ trung tính.
  airport(K, d) {
    const c = d.c, SH = [[0, .52], [.33, .52], [.345, .6], [.32, .78], [.27, .92], [.18, 1.0], [0, 1.03]];
    K.b('silk', G.lathe(SH), null, c.shirt); trousers(K, c.pants, .135, .125, .52);
    for (const s of [-1, 1]) {
      const a = front(SH, s * .16, .96, .024), b = front(SH, s * .23, .55, .03);
      strip(K, 'body', 'silk', a, b, .09, c.jacket, .012);
      const shoulder = front(SH, s * .23, .94, .03);
      K.b('gold', P.box, Mx(shoulder.x, shoulder.y, shoulder.z, 0, 0, s * .08, .09, .025, .025), c.trim);
      K.b('gold', P.sphLo, Mx(s * .11, .68, -.29, 0, 0, 0, .018), c.trim);
    }
    for (const s of [-1, 1]) K.b('silk', P.box, Mx(s * .065, .985, -.16, -.45, 0, s * .24, .085, .045, .018), c.shirt);
    if (d.gender === 'nu') {
      K.b('silk', P.box, Mx(0, .91, -.205, 0, 0, 0, .09, .06, .018), c.accent);
      K.b('gold', P.sphLo, Mx(0, .91, -.23, 0, 0, 0, .025), c.trim);
    } else {
      K.b('silk', P.box, Mx(0, .955, -.19, -.3, 0, 0, .045, .045, .022), c.accent);
      strip(K, 'body', 'silk', front(SH, 0, .93, .025), front(SH, 0, .68, .025), .055, c.accent, .01);
    }
    const bp = front(SH, -.17, .8, .03);
    K.b('cloth', P.box, Mx(bp.x, bp.y, bp.z, -.2, .45, 0, .08, .09, .012), c.badge);
    K.b('gold', P.box, Mx(bp.x, bp.y + .025, bp.z - .004, -.2, .45, 0, .08, .018, .012), c.trim);
    if (d.gender === 'nu' && d.pin === 'flower') flower(K, 'head', 'silk', Mx(-.3, 1.66, -.2, -.2, -.9, 0), .085, c.accent, '#e8d39a', 5);
    shoes(K, c.shoe, 'gold', .95); sleeve(K, 'silk', .085, .11, .5, c.jacket, false); cuff(K, 'silk', .105, -.48, c.trim, .018);
  },
  // Quản lý: vest may gọn, ve áo mảnh, sơ mi sáng và điểm sen nhỏ.
  boss(K, d) {
    const c = d.c, SH = [[0, .52], [.33, .52], [.345, .6], [.32, .78], [.27, .92], [.18, 1.0], [0, 1.03]];
    K.b('silk', G.lathe(SH), null, c.shirt); trousers(K, c.pants, .135, .125, .52);
    for (const s of [-1, 1]) {
      const outerA = front(SH, s * .15, .98, .028), outerB = front(SH, s * .22, .55, .03);
      strip(K, 'body', 'silk', outerA, outerB, .095, c.coat, .015);
      const lapelA = front(SH, s * .11, .99, .04), lapelB = front(SH, s * .035, .73, .04);
      strip(K, 'body', 'silk', lapelA, lapelB, .055, c.lapel, .012);
      K.b('gold', P.sphLo, Mx(s * .17, .66, -.29, 0, 0, 0, .018), c.badge);
    }
    for (const s of [-1, 1]) K.b('silk', P.box, Mx(s * .065, .985, -.16, -.45, 0, s * .24, .085, .045, .018), c.shirt);
    if (d.gender === 'nu') {
      K.b('silk', P.box, Mx(0, .92, -.205, 0, 0, 0, .08, .055, .018), c.tie);
      K.b('gold', P.sphLo, Mx(0, .92, -.23, 0, 0, 0, .025), c.badge);
    } else {
      K.b('silk', P.box, Mx(0, .955, -.19, -.3, 0, 0, .045, .045, .022), c.tie);
      strip(K, 'body', 'silk', front(SH, 0, .93, .035), front(SH, 0, .67, .035), .055, c.tie, .01);
    }
    shoes(K, c.shoe, 'gold', .95); sleeve(K, 'silk', .085, .11, .5, c.coat, false); cuff(K, 'silk', .105, -.48, c.lapel, .018);
  },
  // Áo tu sĩ: giao lĩnh, tay rộng, cà sa vắt vai trái.
  tusi(K, d) {
    const c = d.c, PR = [[0, .07], [.47, .07], [.5, .15], [.44, .42], [.36, .68], [.29, .88], [.21, .99], [0, 1.03]];
    K.b('cloth', G.lathe(PR), null, c.robe);
    K.b('cloth', G.tor(.16, .04, 6, 16), Mx(0, 1.0, 0, PI / 2, 0, 0), c.inner);
    band(K, 'body', 'cloth', PR, front, -.13, .98, .17, .6, .07, c.inner, .016);
    band(K, 'body', 'cloth', PR, front, .12, .98, -.06, .74, .06, c.inner, .012);
    // Cà sa: dải vàng nghệ từ vai trái chéo xuống hông phải, viền nâu sẫm, vắt qua vai.
    for (const pt of [front, backPt]) {
      band(K, 'body', 'cloth', PR, pt, -.17, .96, .27, .48, .19, c.sash, .03, .025);
      for (const o of [-.09, .09]) band(K, 'body', 'cloth', PR, pt, -.17 + o, .96, .27 + o, .48, .018, c.line, .042, .02);
    }
    K.b('cloth', P.box, Mx(-.17, 1.0, 0, 0, 0, -.25, .2, .05, .44), c.sash);
    K.b('cloth', G.tor(.49, .028, 6, 24), Mx(0, .1, 0, PI / 2, 0, 0), c.line);
    shoes(K, c.shoe);
    sleeve(K, 'cloth', .1, .25, .55, c.robe); cuff(K, 'cloth', .235, -.53, c.inner, .03);
  },
  // Công sở: sơ mi, cà vạt, quần âu, thắt lưng, thẻ nhân viên.
  congso(K, d) {
    const c = d.c, SH = [[0, .52], [.33, .52], [.345, .6], [.32, .78], [.27, .92], [.18, 1.0], [0, 1.03]];
    K.b('silk', G.lathe(SH), null, c.shirt);
    trousers(K, c.pants, .135, .125, .52);
    K.b('gold', G.tor(.338, .022, 6, 24), Mx(0, .54, 0, PI / 2, 0, 0), c.belt);
    K.b('gold', P.box, mul(Mx(...front(SH, 0, .54, .02).toArray()), Mx(0, 0, 0, 0, 0, 0, .07, .045, .02)), c.buckle);
    // Cổ áo; nam đeo cà vạt, nữ dùng khăn cổ gọn.
    for (const s of [-1, 1]) K.b('silk', P.box, Mx(s * .065, .985, -.16, -.5, s * .3, s * .7, .1, .05, .02), c.shirt);
    if (d.gender === 'nu') {
      K.b('silk', P.box, Mx(0, .94, -.2, 0, 0, 0, .09, .045, .02), c.tie);
      K.b('gold', P.sphLo, Mx(0, .94, -.23, 0, 0, 0, .025), c.badge);
    } else {
      K.b('silk', P.box, Mx(...front(SH, 0, .955, .02).toArray(), -.3, 0, 0, .055, .05, .03), c.tie);
      strip(K, 'body', 'silk', front(SH, 0, .94, .022), front(SH, 0, .66, .022), .07, c.tie);
      K.b('silk', P.box, Mx(...front(SH, 0, .645, .024).toArray(), -.15, 0, PI / 4, .05, .05, .02), c.tie);
    }
    // Thẻ nhân viên ACV và túi áo.
    const bp = front(SH, -.16, .8, .02); K.b('cloth', P.box, Mx(bp.x, bp.y, bp.z, -.25, .45, 0, .085, .11, .012), '#ffffff'); K.b('cloth', P.box, Mx(bp.x, bp.y + .035, bp.z - .004, -.25, .45, 0, .087, .03, .012), c.badge);
    strip(K, 'body', 'silk', front(SH, -.12, .97, .016), bp.clone().add(new V3(0, .06, 0)), .012, c.badge);
    const pp = front(SH, .15, .8, .018); K.b('silk', P.box, Mx(pp.x, pp.y, pp.z, -.25, -.45, 0, .09, .008, .012), '#d9d6cc');
    shoes(K, c.shoe, 'gold', .95);
    sleeve(K, 'silk', .085, .11, .5, c.shirt, false); cuff(K, 'silk', .105, -.48, c.shirt, .02);
    if (d.gender === 'nu' && d.pin === 'flower') flower(K, 'head', 'silk', Mx(-.3, 1.66, -.2, -.2, -.9, 0), .085, c.tie, '#e8d39a', 5);
  },
  // Áo dài nam: thân ôm, hai tà, cổ đứng, khuy chéo, chữ Thọ vàng; quần trắng.
  aodaiNam(K, d) {
    const c = d.c, TOP = [[0, .55], [.32, .55], [.33, .62], [.31, .76], [.27, .89], [.19, .99], [0, 1.03]];
    K.b('silk', G.lathe(TOP), null, c.main);
    trousers(K, c.pants, .15, .16, .54, 'cloth', .29);
    for (const [ts, tl] of [[PI - .95, 1.9], [-.95, 1.9]]) K.b('silk', G.cyl(.32, .37, .44, 14, true, ts, tl), Mx(0, .37, 0), c.main);
    K.b('silk', G.cyl(.15, .16, .07, 14), Mx(0, 1.01, 0), c.main); K.b('gold', G.tor(.153, .011, 4, 20), Mx(0, 1.045, 0, PI / 2, 0, 0), c.gold);
    const a = front(TOP, -.05, .99, .012), b = front(TOP, .24, .84, .012); strip(K, 'body', 'gold', a, b, .02, c.gold);
    for (let i = 1; i <= 3; i++) K.b('gold', P.sphLo, Mx(...a.clone().lerp(b, i / 4).toArray(), 0, 0, 0, .016), c.gold);
    // Chữ Thọ tròn trên ngực và mây vàng trên tà trước.
    const med = onSurf(radiusAt(TOP, .76), .76, 0); arc(K, 'body', 'gold', mul(med, Mx(0, 0, 0)), .065, .011, c.gold, PI * 2);
    K.add('body', 'gold', P.box, mul(med, Mx(0, 0, .005, 0, 0, 0, .07, .012, .01)), c.gold); K.add('body', 'gold', P.box, mul(med, Mx(0, 0, .005, 0, 0, 0, .012, .07, .01)), c.gold);
    const pr = y => .32 + .05 * (.58 - y) / .44;
    for (const [y, ang, s] of [[.42, -.35, 1], [.3, .25, 1.1], [.22, -.1, .9]]) { const M = onSurf(pr(y), y, ang); arc(K, 'body', 'gold', M, .04 * s, .01, c.gold); arc(K, 'body', 'gold', mul(M, Mx(.05 * s, -.01, 0, 0, 0, 2)), .028 * s, .009, c.gold); }
    shoes(K, c.shoe); for (const s of [-1, 1]) K.b('gold', P.sphLo, Mx(s * .15, .07, -.47, 0, 0, 0, .03), c.gold);
    sleeve(K, 'silk', .085, .11, .52, c.main, false); cuff(K, 'gold', .108, -.5, c.gold, .012);
  },
  // Lễ phục cổ phong: áo tấc đỏ, tay rất rộng, bổ tử, đai ngọc.
  lephuc(K, d) {
    const c = d.c, PR = [[0, .05], [.5, .05], [.53, .13], [.46, .4], [.37, .66], [.3, .87], [.21, .99], [0, 1.03]];
    K.b('silk', G.lathe(PR), null, c.robe);
    K.b('gold', G.tor(.51, .035, 6, 28), Mx(0, .09, 0, PI / 2, 0, 0), c.gold);
    K.b('cloth', G.tor(.395, .04, 6, 28), Mx(0, .6, 0, PI / 2, 0, 0), c.band);
    for (let i = 0; i < 8; i++) { const ang = i / 8 * PI * 2; K.b('gold', P.box, onSurf(.43, .6, ang, 1, 0, .015).multiply(Mx(0, 0, 0, 0, 0, 0, .06, .07, .02)), c.gold); }
    band(K, 'body', 'cloth', PR, front, -.12, .985, .2, .64, .09, c.band, .016);
    band(K, 'body', 'gold', PR, front, -.17, .985, .15, .64, .015, c.gold, .026);
    K.b('cloth', G.tor(.17, .045, 6, 16), Mx(0, 1.0, 0, PI / 2, 0, 0), c.band);
    // Bổ tử trước và sau: khung vàng, mặt trời đỏ, mây vàng.
    for (const ang of [0, PI]) { const M = onSurf(radiusAt(PR, .79), .79, ang, 1, 0, .02);
      K.add('body', 'gold', P.box, mul(M, Mx(0, 0, 0, 0, 0, 0, .27, .25, .015)), c.gold); K.add('body', 'silk', P.box, mul(M, Mx(0, 0, .009, 0, 0, 0, .23, .21, .01)), c.band);
      K.add('body', 'silk', P.disc, mul(M, Mx(0, .03, .016, 0, 0, 0, .05)), '#c8352b'); arc(K, 'body', 'gold', mul(M, Mx(-.05, -.06, .016)), .03, .008, c.gold); arc(K, 'body', 'gold', mul(M, Mx(.05, -.06, .016, 0, 0, 1.2)), .03, .008, c.gold); }
    shoes(K, c.shoe, 'gold');
    sleeve(K, 'silk', .1, .3, .56, c.robe); cuff(K, 'cloth', .29, -.55, c.band, .035);
  },
  // Thiền hành: áo vạt chéo ngắn, quần ống rộng, dây thừng, túi vải đeo chéo, dép cỏ.
  thienhanh(K, d) {
    const c = d.c, J = [[0, .48], [.37, .48], [.36, .56], [.32, .74], [.27, .89], [.19, .99], [0, 1.03]];
    K.b('cloth', G.lathe(J), null, c.jacket);
    for (const s of [-1, 1]) K.b('cloth', G.cyl(.16, .2, .42, 12), Mx(s * .14, .29, 0), c.pants);
    K.b('cloth', G.lathe([[0, .44], [.32, .44], [.34, .5], [0, .54]]), null, c.pants);
    for (const s of [-1, 1]) K.b('cloth', G.tor(.19, .018, 5, 14), Mx(s * .14, .12, 0, PI / 2, 0, 0), c.rope);
    K.b('cloth', G.tor(.16, .035, 6, 16), Mx(0, 1.0, 0, PI / 2, 0, 0), c.inner);
    band(K, 'body', 'cloth', J, front, -.1, .98, .19, .52, .07, c.inner, .016);
    K.b('cloth', G.tor(.345, .022, 5, 24), Mx(0, .62, 0, PI / 2, 0, 0), c.rope);
    const k = front(J, .12, .62, .02); K.b('cloth', P.sphLo, Mx(k.x, k.y, k.z, 0, 0, 0, .035), c.rope);
    strip(K, 'body', 'cloth', k, k.clone().add(new V3(.02, -.17, -.02)), .02, c.rope); strip(K, 'body', 'cloth', k, k.clone().add(new V3(.06, -.15, -.01)), .02, c.rope);
    // Túi vải đeo chéo từ vai trái xuống hông phải.
    band(K, 'body', 'cloth', J, front, -.19, .96, .3, .56, .035, c.bag, .03);
    band(K, 'body', 'cloth', J, backPt, -.19, .96, .3, .56, .035, c.bag, .03);
    K.b('cloth', P.box, Mx(.37, .5, -.04, 0, -.35, .1, .07, .2, .22), c.bag);
    // Dép cỏ: đế, quai, bàn chân.
    for (const s of [-1, 1]) { K.b('cloth', P.box, Mx(s * .15, .02, -.24, 0, 0, 0, .17, .03, .3), c.sole); K.b('cloth', P.sph, Mx(s * .15, .07, -.28, 0, 0, 0, .1, .055, .16), '#f2c9a3'); K.b('cloth', G.tor(.09, .016, 4, 12, PI), Mx(s * .15, .05, -.3, 0, PI / 2, 0, 1, 1, 1), c.sole); }
    sleeve(K, 'cloth', .1, .16, .5, c.jacket); cuff(K, 'cloth', .155, -.47, c.inner, .03);
  },
  // Lễ phục Viên Mãn (cấp 99): áo ngà, vân kiên vàng, dải sen vàng trước ngực, áo choàng.
  vienman(K, d) {
    const c = d.c, PR = [[0, .05], [.48, .05], [.51, .13], [.45, .4], [.37, .66], [.3, .87], [.21, .99], [0, 1.03]];
    K.b('silk', G.lathe(PR), null, c.robe);
    K.b('silk', G.cyl(.27, .56, .9, 16, true, -1.2, 2.4), Mx(0, .52, 0), c.light);
    K.b('gold', G.cyl(.34, .4, .05, 20), Mx(0, .955, 0), c.gold);
    for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; K.b('gold', P.sphLo, Mx(Math.sin(a) * .39, .94, Math.cos(a) * .39, 0, 0, 0, .05, .035, .05), c.gold); }
    band(K, 'body', 'gold', PR, front, 0, .93, 0, .1, .13, c.gold, .012, .02, 9);
    for (const y of [.78, .58, .38, .2]) lotusFlat(K, 'body', 'silk', onSurf(radiusAt(PR, y) + .01, y, 0, 1, 0, .025), .1, c.accent, '#e86a7c', '#f5d36b');
    K.b('gold', G.tor(.49, .035, 6, 28), Mx(0, .09, 0, PI / 2, 0, 0), c.gold);
    K.b('gold', G.tor(.395, .03, 6, 28), Mx(0, .62, 0, PI / 2, 0, 0), c.gold);
    shoes(K, c.gold, 'gold');
    sleeve(K, 'silk', .1, .28, .56, c.robe); cuff(K, 'gold', .27, -.55, c.gold, .035); cuff(K, 'gold', .2, -.38, c.gold, .015);
  },
  // Áo dài nữ: dùng chung khung, mỗi bộ khác tà, độ xòe, họa tiết, phụ kiện, quần, khăn/nón.
  aodai(K, d) {
    const c = d.c, TOP = [[0, .56], [.3, .56], [.31, .62], [.29, .74], [.26, .86], [.19, .97], [.12, 1.0], [0, 1.03]];
    const hem = d.hem ?? .14, flare = d.flare ?? .42, yTop = .6, panelR = y => .3 + (flare - .3) * (yTop - y) / (yTop - hem);
    K.b('silk', G.lathe(TOP), null, c.main);
    trousers(K, c.pants, .14, .165, .54, 'cloth', .27);
    K.b('silk', G.cyl(.3, flare, yTop - hem, 16, true, PI - .85, 1.7), Mx(0, (yTop + hem) / 2, 0), c.main);
    const bh = d.trail ? .02 : hem; K.b('silk', G.cyl(.3, flare + (d.trail ? .12 : 0), yTop - bh, 16, true, -.9, 1.8), Mx(0, (yTop + bh) / 2, d.trail ? .04 : 0), c.main);
    K.b(d.goldCollar ? 'gold' : 'silk', G.cyl(.13, .14, .08, 14), Mx(0, 1.02, 0), d.goldCollar ? c.gold : c.main);
    K.b('silk', G.tor(.132, .009, 4, 18), Mx(0, 1.06, 0, PI / 2, 0, 0), c.trim);
    const a = front(TOP, -.04, .99, .01), b = front(TOP, .22, .85, .01); strip(K, 'body', 'silk', a, b, .018, c.trim);
    for (let i = 1; i <= 3; i++) K.b('silk', P.sphLo, Mx(...a.clone().lerp(b, i / 4).toArray(), 0, 0, 0, .014), c.trim);
    if (d.hemBeads) for (const [ts, n] of [[PI - .85, 9], [-.9, 9]]) for (let i = 0; i <= n; i++) { const th = ts + 1.7 * i / n, r = flare + .012; K.b('gold', P.sphLo, Mx(Math.sin(th) * r, hem + .015, Math.cos(th) * r, 0, 0, 0, .018), c.gold || c.trim); }
    const P2 = (y, ang, s = 1, rz = 0) => onSurf(panelR(y), y, ang, s, rz, .016), B2 = (y, ang, s = 1, rz = 0) => onSurf(radiusAt(TOP, y), y, ang, s, rz, .016);
    MOTIFS[d.motif]?.(K, c, P2, B2, hem);
    if (d.scarf) { K.b('sheer', G.tor(.22, .05, 8, 22), Mx(0, .97, 0, PI / 2 - .15, 0, 0, 1, 1.15, 1), c.scarf); for (const s of [-1, 1]) strip(K, 'body', 'sheer', front(TOP, s * .12, .95, .03), new V3(s * .2, .5, -.36), .08, c.scarf, .01); }
    if (d.overcoat) { K.b('sheer', G.cyl(.31, .56, .94, 18, true, PI + .55, PI * 2 - 1.1), Mx(0, .52, 0), c.coat); for (const s of [-1, 1]) strip(K, 'body', 'gold', new V3(s * .17, .98, -.22), new V3(s * .3, .06, -.42), .02, c.gold); }
    for (const s of [-1, 1]) K.b('silk', P.sph, Mx(s * .14, .055, -.26, 0, 0, 0, .1, .05, .15), c.shoe);
    sleeve(K, 'silk', .075, .095, .53, c.main, false);
    if (d.overcoat) sleeve(K, 'sheer', .1, .27, .56, c.coat);
  }
};
// Họa tiết áo dài (P2: trên tà trước theo chiều cao/góc; B2: trên thân áo).
const MOTIFS = {
  lotus(K, c, P2, B2) {
    const pt = (y, a) => new V3().setFromMatrixPosition(P2(y, a));
    for (const [y, ang, s] of [[.44, -.32, 1.1], [.3, .28, .95], [.2, -.05, 1.25]]) { lotusFlat(K, 'body', 'silk', P2(y, ang), .12 * s, c.petal2, c.petal, '#f6d36b'); K.add('body', 'silk', P.disc, mul(P2(y - .06, ang + .14), Mx(0, 0, -.004, 0, 0, 0, .05 * s, .03 * s, 1)), c.leaf); strip(K, 'body', 'silk', pt(y - .04, ang), pt(Math.max(.16, y - .16), ang + .05), .01, c.leaf, .006); }
    lotusFlat(K, 'body', 'silk', B2(.8, -.42), .08, c.petal2, c.petal, '#f6d36b');
  },
  mai(K, c, P2, B2) {
    const pt = (y, a) => new V3().setFromMatrixPosition(P2(y, a));
    strip(K, 'body', 'silk', pt(.5, -.55), pt(.22, .35), .016, c.branch, .008); strip(K, 'body', 'silk', pt(.38, -.18), pt(.46, .25), .012, c.branch, .008); strip(K, 'body', 'silk', pt(.3, .05), pt(.18, -.3), .012, c.branch, .008);
    for (const [y, a, s] of [[.49, -.5, 1], [.43, -.3, .8], [.36, -.08, 1.1], [.45, .2, .9], [.29, .16, 1], [.24, .32, .8], [.22, -.22, .9], [.18, -.3, .7]]) flower(K, 'body', 'silk', P2(y, a), .055 * s, c.petal, c.gold, 5);
    for (const [y, a] of [[.85, -.4], [.8, -.28]]) flower(K, 'body', 'silk', B2(y, a), .05, c.petal, c.gold, 5);
  },
  bamboo(K, c, P2, B2, hem) {
    const pt = (y, a) => new V3().setFromMatrixPosition(P2(y, a));
    for (const [a, top] of [[-.38, .5], [-.2, .4], [.3, .46]]) { strip(K, 'body', 'silk', pt(hem + .02, a), pt(top, a), .022, c.stalk, .006); for (let y = hem + .08; y < top; y += .09) K.add('body', 'silk', P.box, mul(P2(y, a), Mx(0, 0, .004, 0, 0, 0, .03, .008, .006)), c.leaf);
      for (const [dy, rz] of [[-.02, .9], [-.06, -.8], [-.12, 1.1]]) K.add('body', 'silk', P.sphLo, mul(P2(top + dy, a + (rz > 0 ? .06 : -.06)), Mx(0, 0, .004, 0, 0, rz, .015, .055, .006)), c.leaf); }
    for (const [dy, rz] of [[0, .7], [-.04, -.6]]) K.add('body', 'silk', P.sphLo, mul(B2(.8 + dy, .35), Mx(0, 0, .004, 0, 0, rz, .013, .045, .005)), c.leaf);
  },
  phoenix(K, c, P2, B2) {
    const med = B2(.78, 0); arc(K, 'body', 'gold', med, .06, .011, c.gold, PI * 2); K.add('body', 'gold', P.disc, mul(med, Mx(0, 0, .004, 0, 0, 0, .035)), c.gold);
    for (const [y, a, r, rz] of [[.5, -.35, .07, 0], [.42, -.15, .055, 1.2], [.34, .05, .065, 2.4], [.26, .22, .05, .6], [.2, -.25, .06, 1.8], [.44, .3, .045, 3]]) { arc(K, 'body', 'gold', mul(P2(y, a), Mx(0, 0, 0, 0, 0, rz)), r, .011, c.gold); K.add('body', 'gold', P.sphLo, mul(P2(y, a), Mx(r * .6, 0, .004, 0, 0, 0, .014)), c.gold); }
    for (let i = 0; i < 6; i++) K.add('body', 'gold', P.sphLo, mul(P2(.48 - i * .05, -.5 + i * .02), Mx(0, 0, 0, 0, 0, .3, .012, .04, .006)), c.gold);
  },
  cloud(K, c, P2, B2) {
    for (const [y, a, s] of [[.46, -.3, 1], [.34, .22, 1.2], [.22, -.1, 1]]) { const M = P2(y, a); arc(K, 'body', 'silk', M, .04 * s, .009, c.cloud); arc(K, 'body', 'silk', mul(M, Mx(.055 * s, .012, 0, 0, 0, 2.2)), .03 * s, .008, c.cloud); arc(K, 'body', 'silk', mul(M, Mx(-.05 * s, -.01, 0, 0, 0, -.8)), .025 * s, .008, c.cloud); }
    for (const [y, a] of [[.4, .05], [.28, -.35], [.5, .3], [.18, .3]]) flower(K, 'body', 'silk', P2(y, a), .045, c.flower, '#ffffff', 5);
    for (const [y, a] of [[.82, -.38], [.74, .3]]) flower(K, 'body', 'silk', B2(y, a), .04, c.flower, '#ffffff', 5);
  },
  royal(K, c, P2, B2, hem) {
    lotusFlat(K, 'body', 'gold', P2(.32, 0), .22, c.gold, c.petal, '#fff3c4');
    for (const s of [-1, 1]) for (let y = hem + .03; y < .58; y += .045) K.add('body', 'gold', P.sphLo, mul(P2(y, s * .82), Mx(0, 0, 0, 0, 0, 0, .014)), c.gold);
    lotusFlat(K, 'body', 'gold', B2(.8, 0), .09, c.gold, c.petal, '#fff3c4');
    for (const [y, a] of [[.5, -.4], [.48, .4], [.17, -.35], [.17, .35]]) flower(K, 'body', 'gold', P2(y, a), .045, c.gold, c.petal, 6);
  }
};

// ---------------------------------------------------------------------
// MŨ / KHĂN / TRÂM (ô "mu" và khăn/nón đi theo trang phục)
// ---------------------------------------------------------------------
function headwearParts(kind, color, d) {
  const K = new Kit(), c = d?.c || {};
  switch (kind) {
    case 'non_la': K.h('cloth', G.cone(.68, .4, 24, true), Mx(0, 1.98, 0), color).h('cloth', G.tor(.67, .025, 4, 24), Mx(0, 1.785, 0, PI / 2, 0, 0), color); break;
    case 'mu_ni': K.h('cloth', new THREE.SphereGeometry(.455, 18, 10, 0, PI * 2, 0, PI * .5), Mx(0, 1.42, .02), color).h('cloth', P.box, Mx(-.43, 1.26, .04, 0, 0, 0, .1, .34, .34), color).h('cloth', P.box, Mx(.43, 1.26, .04, 0, 0, 0, .1, .34, .34), color).h('cloth', P.sphLo, Mx(0, 1.88, .02, 0, 0, 0, .09), color); break;
    case 'khan_van': K.h('cloth', G.tor(.41, .08, 8, 26), Mx(0, 1.56, .02, PI / 2 - .12, 0, 0), color).h('cloth', G.tor(.37, .075, 8, 26), Mx(0, 1.67, .03, PI / 2 - .1, 0, 0), color); break;
    case 'mu_khandong': case 'khanDong': { const col = kind === 'khanDong' ? c.khan : color;
      K.h('cloth', G.tor(.4, .075, 8, 26), Mx(0, 1.6, .03, PI / 2 - .14, 0, 0), col).h('cloth', G.tor(.37, .07, 8, 26), Mx(0, 1.69, .04, PI / 2 - .12, 0, 0), col).h('cloth', G.cyl(.33, .35, .06, 20), Mx(0, 1.74, .05, -.12, 0, 0), col); break; }
    case 'mu_tramsen': lotusCup(K, 'head', 'silk', Mx(-.17, 1.88, .1, 0, 0, .5), .2, color, '#ffd6e5', '#f6d36b'); K.h('gold', P.cyl, Mx(0, 1.86, .14, 0, 0, PI / 2 - .2, .012, .45, .012), '#d9a441'); break;
    case 'mu_nonlabt': case 'nonLaF': { const col = kind === 'nonLaF' ? c.hat : color, strap = kind === 'nonLaF' ? c.strap : '#c25a7a';
      K.h('cloth', G.cone(.66, .42, 24, true), Mx(0, 2.0, 0), col).h('cloth', G.tor(.65, .022, 4, 24), Mx(0, 1.795, 0, PI / 2, 0, 0), col);
      for (const s of [-1, 1]) K.h('silk', P.box, Mx(s * .38, 1.42, -.08, 0, 0, s * .12, .025, .72, .01), strap); K.h('silk', P.sphLo, Mx(0, 1.06, -.25, 0, 0, 0, .05, .03, .03), strap); break; }
    case 'oSa': K.h('cloth', G.cyl(.31, .34, .24, 20), Mx(0, 1.68, .04), c.hat).h('cloth', P.sph, Mx(0, 1.8, .04, 0, 0, 0, .31, .1, .31), c.hat).h('cloth', P.sph, Mx(0, 1.82, .26, 0, 0, 0, .22, .2, .14), c.hat);
      for (const s of [-1, 1]) K.h('cloth', P.sph, Mx(s * .36, 1.84, .27, 0, 0, s * .08, .17, .04, .01), c.hat); K.h('gold', G.tor(.335, .012, 4, 24), Mx(0, 1.57, .04, PI / 2, 0, 0), c.gold); break;
    case 'crownM': case 'crownF': { const g = c.gold || '#e2b44f', f = kind === 'crownF';
      K.h('gold', G.cyl(f ? .3 : .33, f ? .32 : .34, .1, 24, true), Mx(0, f ? 1.73 : 1.7, .03, -.15, 0, 0), g);
      for (let i = -2; i <= 2; i++) { const a = i * .38, r = f ? .31 : .34; K.h('gold', P.sphLo, Mx(Math.sin(a) * r, (f ? 1.86 : 1.83) - Math.abs(i) * .03, -Math.cos(a) * r + .05, -.25, a, 0, .07, (i ? .13 : .18) * (f ? .9 : 1), .025, 'YXZ'), g); }
      K.h('silk', P.sphLo, Mx(0, f ? 1.76 : 1.73, -.32, 0, 0, 0, .04), c.accent || '#c8352b');
      if (f) for (const s of [-1, 1]) { K.h('gold', P.box, Mx(s * .33, 1.56, -.05, 0, 0, 0, .008, .26, .008), g); K.h('gold', P.sphLo, Mx(s * .33, 1.42, -.05, 0, 0, 0, .025), g); }
      else K.h('gold', G.cone(.04, .14, 8), Mx(0, 1.98, .03), g); break; }
    case 'khanVanF': K.h('silk', G.tor(.43, .095, 8, 26), Mx(0, 1.6, .03, PI / 2 - .2, 0, 0), c.khan).h('silk', G.tor(.39, .085, 8, 26), Mx(0, 1.71, .05, PI / 2 - .18, 0, 0), c.khan).h('gold', G.tor(.41, .012, 4, 26), Mx(0, 1.655, .04, PI / 2 - .19, 0, 0), c.gold).h('silk', P.sph, Mx(0, 1.76, .06, -.18, 0, 0, .35, .1, .35), c.khan); break;
    case 'pin:lotus': lotusCup(K, 'head', 'silk', Mx(-.2, 1.84, .12, 0, 0, .6), .16, c.petal2, c.petal, '#f6d36b'); break;
    case 'pin:mai': for (const [x, y, z] of [[-.24, 1.8, .1], [-.3, 1.72, .05], [-.18, 1.9, .14]]) flower(K, 'head', 'silk', Mx(x, y, z, 0, -1.2, 0), .07, c.petal, c.gold, 5); break;
    case 'pin:ribbon': for (const s of [-1, 1]) K.h('silk', P.sph, Mx(s * .1, 1.84, .3, 0, 0, s * .5, .1, .055, .03), c.ribbon); K.h('silk', P.sphLo, Mx(0, 1.84, .31, 0, 0, 0, .035), c.ribbon); break;
  }
  return K.t.head.length ? K.build().head : null;
}

// ---------------------------------------------------------------------
// VẬT CẦM TAY (theo hệ tay phải), HÀO QUANG (dưới chân / sau đầu), PHÁP Y
// ---------------------------------------------------------------------
const UPL = new V3(.296, .955, 0); // trục thẳng đứng thế giới khi tay phải nghiêng z=0.3
const alignY = (dir, pos, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), dir.clone().normalize()), new V3(sx, sy, sz));
function heldParts(kind, color) {
  const K = new Kit(), t = 'armR', hand = new V3(0, -.6, 0);
  switch (kind) {
    case 'chuong': K.add(t, 'cloth', P.cyl, Mx(0, -.6, -.1, PI / 2, 0, 0, .02, .16, .02), '#7a4f2c'); K.add(t, 'gold', G.lathe([[0, 0], [.09, 0], [.085, .04], [.06, .1], [.035, .14], [0, .15]], 14), Mx(0, -.79, -.18), color); K.add(t, 'gold', P.sphLo, Mx(0, -.8, -.18, 0, 0, 0, .025), '#8a6a2a'); K.add(t, 'cloth', P.cyl, Mx(0, -.66, -.18, 0, 0, 0, .008, .1, .008), '#7a4f2c'); break;
    case 'den': { const tip = new V3(0, -.24, -.4); K.add(t, 'cloth', P.cyl, alignY(new V3(0, .36, -.4), new V3(0, -.42, -.2), .012, .54, .012), '#6b4a2b'); K.add(t, 'cloth', P.cyl, Mx(tip.x, tip.y - .05, tip.z, 0, 0, 0, .006, .1, .006), '#3a2a20');
      K.add(t, 'glow', P.sph, Mx(0, tip.y - .22, tip.z, 0, 0, 0, .11, .13, .11), color); for (const y of [-.09, -.35]) K.add(t, 'gold', G.cyl(.06, .06, .025, 10), Mx(0, tip.y + y, tip.z), '#d9a441'); K.add(t, 'cloth', G.cone(.025, .1, 6), Mx(0, tip.y - .42, tip.z, PI, 0, 0), '#d9a441'); break; }
    case 'o': { const top = hand.clone().addScaledVector(UPL, 1.95); K.add(t, 'cloth', P.cyl, alignY(UPL, hand.clone().addScaledVector(UPL, .97), .014, 1.95, .014), '#6b4a2b');
      K.add(t, 'silk', G.cone(.8, .3, 18, true), alignY(UPL, top.clone().addScaledVector(UPL, -.06)), color); K.add(t, 'gold', G.tor(.8, .014, 4, 30), alignY(UPL, top.clone().addScaledVector(UPL, -.21)).multiply(Mx(0, 0, 0, PI / 2, 0, 0)), '#e2b44f');
      for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; K.add(t, 'cloth', P.box, alignY(UPL, top.clone().addScaledVector(UPL, -.12)).multiply(Mx(Math.sin(a) * .4, -.08, Math.cos(a) * .4, 0, a, 1.2, .008, .82, .008, 'YXZ')), '#8a5a35'); } break; }
    case 'sen': { const dir = new V3(.15, 1, -.25), top = hand.clone().addScaledVector(dir.clone().normalize(), .42); K.add(t, 'cloth', P.cyl, alignY(dir, hand.clone().lerp(top, .5), .012, .42, .012), '#4f8a4a'); lotusCup(K, t, 'silk', alignY(dir, top), .26, color, '#ffe1ec', '#f6d36b'); break; }
    case 'tinhbinh': K.add(t, 'silk', G.lathe([[0, 0], [.06, 0], [.085, .06], [.06, .13], [.025, .19], [.03, .25], [0, .26]], 14), Mx(0, -.84, -.04), color); for (const [rz, l] of [[.3, .22], [-.2, .25], [.7, .18]]) { K.add(t, 'cloth', P.cyl, Mx(Math.sin(rz) * -l / 2, -.58 + Math.cos(rz) * l / 2, -.04, 0, 0, rz, .006, l, .006), '#5a7a3a'); K.add(t, 'cloth', P.sphLo, Mx(Math.sin(rz) * -l, -.58 + Math.cos(rz) * l, -.04, 0, 0, rz, .015, .05, .008), '#7fae5a'); } break;
    case 'densen': K.add(t, 'cloth', P.cyl, alignY(new V3(0, .36, -.4), new V3(0, -.42, -.2), .012, .54, .012), '#6b4a2b'); K.add(t, 'cloth', P.cyl, Mx(0, -.3, -.4, 0, 0, 0, .006, .1, .006), '#3a2a20'); lotusCup(K, t, 'glowPink', Mx(0, -.52, -.4), .26, color, '#fff0f6', '#ffd86b'); break;
    case 'quat': K.add(t, 'silk', new THREE.CircleGeometry(.32, 16, PI * .15, PI * .7), Mx(0, -.6, -.06, -.3, 0, 0), color); K.add(t, 'gold', G.tor(.32, .008, 4, 16, PI * .7), Mx(0, -.6, -.059, -.3, 0, PI * .15), '#c9a45c');
      lotusFlat(K, t, 'silk', Mx(0, -.4, -.12, -.3, 0, 0), .1, '#f29bbb', '#ffd6e5', '#f6d36b'); break;
  }
  return K.t[t].length ? K.build()[t] : null;
}
function fxParts(kind, color) {
  const K = new Kit();
  switch (kind) {
    case 'canhsen': for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; K.b('glowPink', P.sphLo, Mx(Math.sin(a) * .72, .14 + (i % 2) * .08, Math.cos(a) * .72, .6, a, 0, .08, .17, .03, 'YXZ'), color); } break;
    case 'tuongvan': for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; for (const [dx, dy, s] of [[0, 0, 1], [.09, .03, .7], [-.08, .02, .65]]) K.b('glow', P.sphLo, Mx(Math.sin(a) * .7 + dx * Math.cos(a), .1 + dy, Math.cos(a) * .7 - dx * Math.sin(a), 0, 0, 0, .1 * s, .06 * s, .1 * s), color); } break;
    case 'hq99': for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; K.b('glow', P.sphLo, Mx(Math.sin(a) * .62, .05, Math.cos(a) * .62, 1.2, a, 0, .09, .2, .03, 'YXZ'), '#f3d98e'); } break;
  }
  return K.t.body.length ? K.build().body : null;
}
function haloParts() {
  const K = new Kit(), Z = .44;
  K.h('halo', new THREE.RingGeometry(.2, .52, 40), Mx(0, 1.42, Z), '#f6dc8f'); K.h('glow', G.tor(.53, .018, 6, 48), Mx(0, 1.42, Z), '#f3d98e'); K.h('glow', G.tor(.36, .01, 4, 40), Mx(0, 1.42, Z + .005), '#ffe9b0');
  for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; K.h('halo', P.box, Mx(Math.sin(a) * .7, 1.42 + Math.cos(a) * .7, Z + .01, 0, 0, -a, .025, i % 2 ? .18 : .28, .005), '#ffe9b0'); }
  return K.build().head;
}
function phapyParts(color) {
  const K = new Kit(), PR = ROBE.map(([r, y]) => [r ? r + .02 : 0, y]);
  for (const pt of [front, backPt]) { band(K, 'body', 'cloth', PR, pt, -.19, .97, .29, .42, .24, color, .035);
    for (let i = 1; i < 5; i++) { const k = i / 5, x = -.19 + .48 * k, y = .97 - .55 * k; band(K, 'body', 'cloth', PR, pt, x - .09, y - .05, x + .09, y + .05, .012, '#7a3d12', .05, .02, 2); }
    for (const o of [-.12, .12]) band(K, 'body', 'cloth', PR, pt, -.19 + o, .97, .29 + o, .42, .015, '#7a3d12', .05); }
  K.b('cloth', P.box, Mx(-.19, 1.01, 0, 0, 0, -.25, .25, .05, .46), color);
  const r = front(PR, -.1, .86, .05); K.b('gold', G.tor(.035, .01, 6, 16), Mx(r.x, r.y, r.z), '#e2b44f');
  return K.build().body;
}
function beadsGeo() {
  const parts = []; for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2, x = Math.cos(a) * .24, z0 = Math.sin(a) * .22, t = -.5; parts.push([new THREE.SphereGeometry(i === 18 ? .06 : .042, 7, 5), Mx(x, 1.0 + (-z0) * Math.sin(-t) * -1, z0 * Math.cos(t)), '#ffffff']); }
  parts.push([G.cone(.045, .16, 6), Mx(0, .8, -.31, 0, 0, PI), '#ffffff']); return mergeColored(parts);
}
let BEADS = null;

// ---------------------------------------------------------------------
// Lưu đệm hình học theo khóa → dùng chung cho mọi nhân vật mặc cùng món.
// ---------------------------------------------------------------------
const cache = new Map();
const cached = (key, fn) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };
function outfitGeo(phuc, aoId) {
  const it = ITEMS[phuc] || ITEMS.nam_coban, d = it.design || { style: 'coban' }, ao = ITEMS[aoId]?.slot === 'ao' ? ITEMS[aoId] : ITEMS.ao_lam;
  return cached(`phuc:${phuc}|${d.style === 'coban' ? aoId : ''}`, () => { const K = new Kit(); STYLES[d.style](K, d, ao); return K.build(); });
}

function meshes(list, parent, cast = true) { const out = []; for (const { cls, geo } of list || []) { const m = new THREE.Mesh(geo, MAT[cls]); m.castShadow = cast && cls !== 'sheer' && cls !== 'halo'; m.receiveShadow = cls !== 'halo'; parent.add(m); out.push(m); } return out; }
function clear(group) { for (const c of [...group.children]) group.remove(c); }

/** Tạo nhân vật. eq: bộ trang bị (gt, phuc, ao, trang, mu, cam, hao, khoac). */
export function createAvatar(eq = DEFAULT_EQUIP) {
  const g = new THREE.Group(), pose = new THREE.Group(); g.add(pose);
  const headG = new THREE.Group(); headG.position.y = 1.0; pose.add(headG); const hw = new THREE.Group(); hw.position.y = -1.0; headG.add(hw);
  const add = (geo, m, parent, cast = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = cast; parent.add(o); return o; };
  add(BASE.head, SKIN, hw); add(BASE.shine, SHINE, hw, false); add(BASE.blush, BLUSH, hw, false);
  const face = add(BASE.faceM, DARK, hw, false), lips = add(BASE.lips, LIPS, hw, false); lips.visible = false;
  const hairG = new THREE.Group(), hatG = new THREE.Group(), haloG = new THREE.Group(); hw.add(hairG, hatG, haloG);
  const dress = new THREE.Group(), khoacG = new THREE.Group(); pose.add(dress, khoacG);
  const arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * .27, .93, 0); a.rotation.z = s * .3; pose.add(a); add(BASE.hand, SKIN, a); const sl = new THREE.Group(); a.add(sl); a.userData.sleeve = sl; return a; });
  const held = new THREE.Group(); arms[1].add(held);
  if (!BEADS) BEADS = beadsGeo();
  const mB = new THREE.MeshStandardMaterial({ vertexColors: false, color: '#8a5a35', roughness: .45, metalness: .1 }), beads = add(BEADS, mB, pose); beads.visible = false;
  const fx = new THREE.Group(); g.add(fx);
  g.userData = { pose, head: headG, leftArm: arms[0], rightArm: arms[1], mats: { beads: mB }, beads, held, fx, halo: haloG, hairG, hatG, dress, khoacG, face, lips, look: {}, bun: null, hatCasual: false, heldCasual: false, sitting: false };
  setLook(g, eq); return g;
}

/** Thay trang phục / phụ kiện: chỉ dựng lại phần thay đổi. */
export function setLook(ch, rawEq) {
  const u = ch.userData, eq = { ...DEFAULT_EQUIP, ...(rawEq || {}) }, L = u.look;
  const gt = eq.gt === 'nu' ? 'nu' : 'nam'; let phuc = ITEMS[eq.phuc]?.slot === 'phuc' && ITEMS[eq.phuc].gender === gt ? eq.phuc : gt + '_coban';
  const it = ITEMS[phuc], d = it.design || {};
  const dressKey = `${phuc}|${d.style === 'coban' ? eq.ao : ''}`;
  if (L.dress !== dressKey) {
    L.dress = dressKey; const o = outfitGeo(phuc, eq.ao);
    clear(u.dress); meshes(o.body, u.dress); for (const [a, k] of [[u.leftArm, 'armL'], [u.rightArm, 'armR']]) { clear(a.userData.sleeve); meshes(o[k], a.userData.sleeve); }
    clear(u.hairG); const hs = hairGeo(d.hair || (gt === 'nu' ? 'female' : 'male'));
    u.hairG.add(new THREE.Mesh(hs.hair, MAT.silk)); u.bun = null; if (hs.bun) { u.bun = new THREE.Mesh(hs.bun, MAT.silk); u.hairG.add(u.bun); }
    meshes(o.head, u.hairG, false);
    u.face.geometry = gt === 'nu' ? BASE.faceF : BASE.faceM; u.lips.visible = gt === 'nu';
    const pinKind = d.pin && d.pin !== 'flower' ? 'pin:' + d.pin : null; if (pinKind) meshes(cached(`h:${phuc}:${pinKind}`, () => headwearParts(pinKind, null, d)), u.hairG, false);
    u.builtinHead = d.head || null;
  }
  // Mũ: khăn/nón đi theo trang phục được ưu tiên; mũ ở ô "mu" chỉ hiện khi trang phục không có sẵn.
  const hatId = u.builtinHead ? null : (eq.mu && ITEMS[eq.mu]?.slot === 'mu' && (!ITEMS[eq.mu].gender || ITEMS[eq.mu].gender === gt) ? eq.mu : null);
  const hatKey = u.builtinHead ? `b:${phuc}` : hatId || '';
  if (L.hat !== hatKey) {
    L.hat = hatKey; clear(u.hatG);
    if (u.builtinHead) meshes(cached(`h:${phuc}:${u.builtinHead}`, () => headwearParts(u.builtinHead, null, d)), u.hatG);
    else if (hatId) meshes(cached(`h:${hatId}`, () => headwearParts(hatId, ITEMS[hatId].color)), u.hatG);
  }
  u.hatCasual = u.builtinHead === 'nonLaF' || CASUAL_HATS.includes(hatId);
  u.bunCovered = ['oSa', 'khanDong', 'khanVanF', 'crownM', 'nonLaF'].includes(u.builtinHead) || BUN_COVER.includes(hatId);
  // Tràng hạt.
  const tr = ITEMS[eq.trang]; u.beads.visible = !!(tr && tr.slot === 'trang'); if (u.beads.visible) { u.mats.beads.color.set(tr.color); u.beads.scale.setScalar(tr.big ? 1.07 : 1); }
  // Vật cầm tay.
  const cam = ITEMS[eq.cam]?.slot === 'cam' ? eq.cam : null;
  if (L.cam !== cam) { L.cam = cam; clear(u.held); if (cam) meshes(cached(`c:${cam}`, () => heldParts(ITEMS[cam].design.kind, ITEMS[cam].color)), u.held); }
  u.heldCasual = cam === 'cam_o'; u.hasHeld = !!cam;
  // Hào quang / hiệu ứng.
  const hao = ITEMS[eq.hao]?.slot === 'hao' ? eq.hao : null;
  if (L.hao !== hao) { L.hao = hao; clear(u.fx); clear(u.halo); if (hao) { meshes(cached(`f:${hao}`, () => fxParts(ITEMS[hao].design.kind, ITEMS[hao].color)), u.fx, false); if (hao === 'hao_hq99') meshes(cached('halo', haloParts), u.halo, false); } }
  // Pháp y khoác ngoài.
  const kh = ITEMS[eq.khoac]?.slot === 'khoac' ? eq.khoac : null;
  if (L.khoac !== kh) { L.khoac = kh; clear(u.khoacG); if (kh) meshes(cached(`k:${kh}`, () => phapyParts(ITEMS[kh].color)), u.khoacG); }
  updateHall(ch, !!u.inHall);
}

/** Vào chính điện: cất nón/mũ đi đường và ô; búi tóc ẩn khi mũ che. */
export function updateHall(ch, inHall) {
  const u = ch.userData; u.inHall = inHall;
  const hatOn = !(inHall && u.hatCasual); u.hatG.visible = hatOn;
  if (u.bun) u.bun.visible = !(hatOn && u.bunCovered);
  u.held.visible = !(inHall && u.heldCasual) && u.heldShown !== false;
}
/** Ẩn/hiện vật cầm tay (khi tay đang chắp, cầm dụng cụ…). */
export function setHeldVisible(ch, v) { const u = ch.userData; u.heldShown = v; u.held.visible = v && !(u.inHall && u.heldCasual); }
/** Hiệu ứng chuyển động nhẹ cho hào quang / cánh sen. */
export function animateAvatar(ch, t) { const u = ch.userData; if (u.fx.children.length) { u.fx.rotation.y = t * .35; u.fx.position.y = Math.sin(t * 1.4) * .03; } if (u.halo.children.length) u.halo.rotation.z = 0; animateLevelAura(u, t); }
export function setAuraVisible(ch, v) { const u = ch.userData; u.fx.visible = v; u.halo.visible = v; u.auraOn = v; if (u.lvAura) u.lvAura.visible = v; }

// ---------------------------------------------------------------------
// HÀO QUANG THEO CẤP (13/11/2026): tự có từ cấp 50, mạnh dần mỗi 10 cấp (50 · 60 · 70 · 80 · 90 · 99).
// Cấp 50 sáng quanh đầu; mỗi mốc sau lan xuống thêm một vùng (vai → ngực → thân → chân) và sáng hơn; cấp 99 sáng toàn thân
// + vầng sáng lớn + đốm sáng bay lên. Quầng sáng = sprite cộng sáng (luôn quay về camera), không đổ bóng, không chắn nhìn.
// Toạ độ theo khung nhân vật (chưa nhân scale): đầu ≈ 1.5, vai .95, ngực .72, thân .48, chân .22.
// ---------------------------------------------------------------------
let AURA_TEX = null;
function auraTex() {
  if (AURA_TEX) return AURA_TEX;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,240,200,.75)'); g.addColorStop(.6, 'rgba(255,214,140,.22)'); g.addColorStop(1, 'rgba(255,200,120,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); AURA_TEX = new THREE.CanvasTexture(c); AURA_TEX.colorSpace = THREE.SRGBColorSpace; return AURA_TEX;
}
export const auraTierFor = level => level >= 99 ? 6 : level >= 90 ? 5 : level >= 80 ? 4 : level >= 70 ? 3 : level >= 60 ? 2 : level >= 50 ? 1 : 0;
// [y, cỡ, độ sáng] — mỗi bậc dùng `tier` dòng đầu (đầu luôn có), cỡ/độ sáng tăng theo bậc.
// Quầng to hơn thân người (thân che phần giữa, phần tràn ra ngoài viền mới là ánh sáng nhìn thấy).
const AURA_SPOTS = [[1.5, 2.0, .6], [1.0, 2.0, .42], [.74, 2.1, .38], [.5, 2.15, .36], [.27, 2.0, .34], [.08, 1.8, .3]];
/** Đặt hào quang theo cấp cho nhân vật (người chơi, đồng tu, xem trước). Chỉ dựng lại khi đổi bậc. */
export function setLevelAura(ch, level) {
  const u = ch.userData, tier = auraTierFor(Number(level) || 0); if (u.auraTier === tier) return; u.auraTier = tier;
  if (!u.lvAura) { u.lvAura = new THREE.Group(); ch.add(u.lvAura); }
  for (const c of [...u.lvAura.children]) { u.lvAura.remove(c); c.material?.dispose(); }
  u.lvAura.visible = u.auraOn !== false; if (!tier) return;
  const k = .75 + tier * .1, col = tier >= 6 ? '#fff4d6' : tier >= 4 ? '#ffe2a0' : '#ffd27a';
  // Hai lớp mỗi vùng: lõi cộng sáng (rực khi trời tối) + lớp vàng ấm trộn thường (vẫn thấy rõ dưới nắng / nền trời sáng).
  const spr = (y, s, a, c = col, add = true) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: auraTex(), color: c, transparent: true, opacity: a, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
    m.position.y = y; m.scale.setScalar(s); m.renderOrder = add ? 6 : 5; m.userData = { y, s, a }; u.lvAura.add(m); return m; };
  AURA_SPOTS.slice(0, tier).forEach(([y, s, a], i) => { const sc = s * (i ? .9 + tier * .03 : k); spr(y, sc * 1.15, Math.min(.55, a * k * .7), tier >= 6 ? '#ffd86a' : '#f0b440', false); spr(y, sc, Math.min(.95, a * k)); });
  if (tier >= 2) spr(1.5, 2.6 * k, .22 * k, '#ffcf5a', false); // quầng ngoài quanh đầu
  if (tier >= 6) { spr(.85, 3.6, .28, '#ffe08a', false); spr(.85, 3.2, .3, '#fff8e6'); for (let i = 0; i < 10; i++) { const m = spr(0, .18, .9, '#fff2c0'); m.userData.spark = { ph: i / 10, r: .45 + (i % 3) * .12, a: i / 10 * Math.PI * 2 }; } }
}
function animateLevelAura(u, t) {
  if (!u.lvAura || !u.lvAura.children.length || !u.lvAura.visible) return;
  for (const m of u.lvAura.children) { const d = m.userData;
    if (d.spark) { const p = (t * .35 + d.spark.ph) % 1; m.position.set(Math.cos(d.spark.a + t * .6) * d.spark.r, .1 + p * 2.0, Math.sin(d.spark.a + t * .6) * d.spark.r); m.material.opacity = Math.sin(p * Math.PI) * .85; continue; }
    const w = 1 + Math.sin(t * 1.6 + d.y * 2) * .06; m.scale.setScalar(d.s * w); m.material.opacity = d.a * (.85 + Math.sin(t * 2.1 + d.y * 3) * .15); }
}

// ---------------------------------------------------------------------
// NHÂN VẬT PHỤ CÓ TÊN (6 người, dựng theo ảnh tham chiếu docs/nhan-vat-phu/*.png)
// Dùng CHUNG khung với avatar người chơi (đầu, mặt, tóc, khớp tay) → cùng tỉ lệ thân–đầu chibi;
// chỉ thay trang phục + đạo cụ. Cỡ hiển thị do index.html đặt (1.05 như người chơi; nam cao thêm 4% theo trục Y).
// ---------------------------------------------------------------------
const SH_TOP = [[0, .52], [.33, .52], [.345, .6], [.32, .78], [.27, .92], [.18, 1.0], [0, 1.03]];
const headKhan = (K, col, tail = false) => {
  K.h('cloth', G.tor(.4, .075, 8, 26), Mx(0, 1.6, .03, PI / 2 - .14, 0, 0), col).h('cloth', G.tor(.37, .07, 8, 26), Mx(0, 1.69, .04, PI / 2 - .12, 0, 0), col).h('cloth', G.cyl(.33, .35, .06, 20), Mx(0, 1.74, .05, -.12, 0, 0), col);
  if (tail) K.h('cloth', P.box, Mx(-.3, 1.36, .16, .1, 0, .3, .1, .34, .05), col);
};
// Khay lễ phẩm hai tay bưng trước ngực (nhân viên quầy Lễ Phẩm): khay gỗ hoặc mẹt tre, hai bó hương buộc dây, hai búp sen trên lá.
function shopTray(K, kind) {
  const ty = .62, tz = -.5;
  if (kind === 'basket') { K.b('cloth', G.cyl(.26, .21, .07, 18), Mx(0, ty, tz), '#c8a062'); K.b('cloth', G.tor(.255, .02, 5, 22), Mx(0, ty + .035, tz, PI / 2, 0, 0), '#a87f45'); }
  else { K.b('cloth', P.box, Mx(0, ty, tz, 0, 0, 0, .52, .05, .3), '#6e4128'); for (const s of [-1, 1]) K.b('cloth', P.box, Mx(s * .25, ty + .04, tz, 0, 0, 0, .025, .05, .3), '#5a331f'); }
  for (const [x, h] of [[-.13, .3], [-.03, .24]]) {
    K.b('cloth', G.cyl(.048, .05, h, 10), Mx(x, ty + .04 + h / 2, tz), '#c49a5a');
    K.b('silk', G.cyl(.05, .05, .06, 10), Mx(x, ty + .04 + h + .03, tz), '#b8344f');
    K.b('silk', G.tor(.052, .008, 4, 12), Mx(x, ty + .04 + h * .45, tz, PI / 2, 0, 0), '#f1e3c4');
  }
  for (const [x, z] of [[.07, -.02], [.15, .04]]) K.b('silk', P.sph, Mx(x, ty + .05, tz + z, 0, 0, 0, .09, .025, .07), '#5f8f4e');
  for (const [x, z] of [[.08, -.02], [.16, .03]]) { K.b('silk', P.sph, Mx(x, ty + .12, tz + z, 0, 0, 0, .055, .075, .055), '#f6c4d2'); K.b('silk', G.cone(.035, .07, 8), Mx(x, ty + .21, tz + z), '#e7859f'); }
}
const NPC_BUILD = {
  // 1. Cô Sen phụng sự: áo lam xanh xám, dây vàng ở cổ, hai tay bưng mâm búp sen; hoa sen trên tóc.
  coSen(K) {
    const robe = '#7d8b9b', dark = '#5d6878', gold = '#d8bf6e';
    K.b('cloth', G.lathe(ROBE), null, robe);
    K.b('cloth', G.tor(.17, .045, 6, 16), Mx(0, 1.0, 0, PI / 2, 0, 0), dark);
    band(K, 'body', 'cloth', ROBE, front, -.13, .98, .17, .58, .065, dark, .016);
    for (const s of [-1, 1]) strip(K, 'body', 'gold', front(ROBE, s * .14, .99, .035), front(ROBE, s * .04, .66, .035), .022, gold, .008);
    K.b('cloth', G.tor(.455, .03, 6, 24), Mx(0, .14, 0, PI / 2, 0, 0), dark);
    shoes(K, '#3a2a20');
    sleeve(K, 'cloth', .095, .165, .5, robe, false); cuff(K, 'cloth', .157, -.48, dark);
    const ty = .64, tz = -.5;                                   // mâm tre trước ngực
    K.b('cloth', G.cyl(.25, .19, .07, 18), Mx(0, ty, tz), '#c8a062'); K.b('cloth', G.tor(.245, .018, 5, 22), Mx(0, ty + .035, tz, PI / 2, 0, 0), '#a87f45');
    K.b('silk', G.cyl(.22, .22, .012, 14), Mx(0, ty + .045, tz), '#5f8f4e');
    for (const [x, z] of [[-.09, .03], [.09, .04], [0, -.08]]) { K.b('silk', P.sph, Mx(x, ty + .13, tz + z, 0, 0, 0, .07, .1, .07), '#f4b6c8'); K.b('silk', G.cone(.042, .09, 8), Mx(x, ty + .22, tz + z), '#e7859f'); }
    lotusCup(K, 'head', 'silk', Mx(-.36, 1.58, .02, 0, 0, .9), .13, '#ef97b4', '#ffd6e5', '#f6d36b');
  },
  // 2. Bà Hến nghệ nhân may: áo đỏ mận thêu sen, khuy ngà, quần nâu sẫm, giày đỏ; kính tròn, hoa tai ngọc;
  //    tay trái xách giỏ kim chỉ, tay phải vắt khăn xanh thêu sen.
  baHen(K) {
    const top = '#7e2a4a', edge = '#9b3a5f';
    K.b('silk', G.lathe(SH_TOP), null, top); K.b('silk', G.cyl(.335, .37, .18, 16), Mx(0, .45, 0), top);
    trousers(K, '#2b2023', .16, .17, .52, 'cloth', .3);
    K.b('silk', G.tor(.16, .03, 6, 16), Mx(0, 1.0, 0, PI / 2, 0, 0), edge);
    strip(K, 'body', 'silk', front(SH_TOP, 0, .99, .02), front(SH_TOP, 0, .56, .02), .03, edge, .008);
    for (let i = 0; i < 4; i++) K.b('silk', P.sphLo, Mx(...front(SH_TOP, 0, .94 - i * .11, .03).toArray(), 0, 0, 0, .02), '#f3e2bf');
    for (const [y, ang, s] of [[.84, -.38, 1], [.7, .4, .9], [.6, -.25, .8]]) lotusFlat(K, 'body', 'silk', onSurf(radiusAt(SH_TOP, y), y, ang, 1, 0, .02), .09 * s, '#f3a9b8', '#fbd1da', '#f5d36b');
    for (const s of [-1, 1]) K.b('cloth', P.sph, Mx(s * .15, .07, -.3, 0, 0, 0, .12, .072, .18), '#9b2730');
    sleeve(K, 'silk', .085, .12, .5, top, false); cuff(K, 'silk', .115, -.48, edge, .02);
    for (const s of [-1, 1]) { K.h('gold', G.tor(.085, .012, 5, 18), Mx(s * .14, 1.37, -.4), '#d9a441'); K.h('silk', P.sphLo, Mx(s * .41, 1.24, -.02, 0, 0, 0, .035), '#f5f0e6'); }
    K.h('gold', P.box, Mx(0, 1.385, -.405, 0, 0, 0, .06, .012, .012), '#d9a441');
    flower(K, 'head', 'silk', Mx(-.26, 1.82, .1, 0, -1.2, 0), .09, '#f5ead2', '#d9a441', 5);
    // Giỏ kim chỉ (tay trái): ống chỉ đỏ / vàng / xanh, gối cắm kim.
    K.add('armL', 'cloth', G.cyl(.15, .12, .15, 14), Mx(0, -.8, -.04), '#c49a5a'); K.add('armL', 'cloth', G.tor(.15, .012, 4, 16), Mx(0, -.73, -.04, PI / 2, 0, 0), '#a87f45');
    K.add('armL', 'cloth', G.tor(.12, .014, 5, 16, PI), Mx(0, -.72, -.04, 0, PI / 2, 0), '#a87f45');
    for (const [x, c] of [[-.07, '#c8352b'], [0, '#e2b44f'], [.07, '#2c4a8a']]) K.add('armL', 'silk', G.cyl(.032, .032, .09, 8), Mx(x, -.69, -.07), c);
    K.add('armL', 'silk', P.sphLo, Mx(.04, -.7, .03, 0, 0, 0, .045), '#c8352b');
    // Khăn xanh thêu sen vắt trên tay phải.
    K.add('armR', 'cloth', P.box, Mx(0, -.5, -.11, 0, 0, 0, .24, .3, .13), '#2c3e74');
    for (const y of [-.38, -.62]) K.add('armR', 'silk', P.box, Mx(0, y, -.18, 0, 0, 0, .22, .018, .01), '#d8d2c0');
    lotusFlat(K, 'armR', 'silk', Mx(0, -.5, -.18), .07, '#d8d2c0', '#efe9da', '#d8d2c0');
  },
  // 3. Anh An hướng dẫn: áo ngũ thân màu ngà viền vàng, khuy vàng, đai vàng có tua, khăn đóng đen;
  //    một tay cầm bản đồ tham quan, tay kia mở lòng bàn tay mời khách.
  anhAn(K) {
    const ivory = '#efe6cf', gold = '#d9a441', TOP = [[0, .55], [.32, .55], [.33, .62], [.31, .76], [.27, .89], [.19, .99], [0, 1.03]];
    K.b('silk', G.lathe(TOP), null, ivory); trousers(K, '#2a2324', .16, .17, .54, 'cloth', .29);
    for (const [ts, tl] of [[PI - .95, 1.9], [-.95, 1.9]]) K.b('silk', G.cyl(.32, .38, .46, 14, true, ts, tl), Mx(0, .36, 0), ivory);
    for (const ts of [PI - .95, PI + .95]) K.b('gold', P.box, Mx(Math.sin(ts) * .35, .36, Math.cos(ts) * .35, 0, ts, 0, .02, .46, .02), gold);
    K.b('gold', G.tor(.37, .014, 4, 24), Mx(0, .14, 0, PI / 2, 0, 0), gold);
    K.b('silk', G.cyl(.15, .16, .07, 14), Mx(0, 1.01, 0), ivory); K.b('gold', G.tor(.153, .012, 4, 20), Mx(0, 1.045, 0, PI / 2, 0, 0), gold);
    const a = front(TOP, -.04, .99, .012), b = front(TOP, .24, .82, .012); strip(K, 'body', 'gold', a, b, .02, gold);
    for (let i = 0; i < 4; i++) K.b('gold', P.sphLo, Mx(...front(TOP, .22, .9 - i * .09, .02).toArray(), 0, 0, 0, .022), gold);
    K.b('gold', G.tor(.325, .035, 6, 24), Mx(0, .64, 0, PI / 2, 0, 0), gold);       // đai
    const k = front(TOP, .12, .62, .04); strip(K, 'body', 'gold', k, k.clone().add(new V3(.02, -.3, -.04)), .07, gold, .015);
    K.b('gold', G.cone(.03, .09, 8), Mx(k.x + .02, k.y - .36, k.z - .05), gold);
    lotusFlat(K, 'body', 'gold', Mx(k.x + .01, k.y - .2, k.z - .04), .05, '#f6e3a8', '#fff3c4', '#f6e3a8');
    shoes(K, '#3a2a20'); sleeve(K, 'silk', .09, .14, .52, ivory); cuff(K, 'gold', .136, -.5, gold, .014);
    headKhan(K, '#2b2627');
    // Bản đồ gấp đôi (tay trái): mặt giấy ngà, chùa đỏ, cây xanh.
    for (const s of [-1, 1]) K.add('armL', 'cloth', P.box, Mx(s * .085, -.62, -.16, -.25, s * .35, 0, .16, .21, .01), '#f1e3b5');
    K.add('armL', 'cloth', P.box, Mx(.09, -.6, -.175, -.25, .35, 0, .07, .04, .01), '#b8322b'); K.add('armL', 'cloth', P.box, Mx(-.08, -.66, -.175, -.25, -.35, 0, .1, .05, .01), '#6f9a54');
  },
  // 4. Khách hành hương áo dài đỏ: áo dài đỏ trơn, quần trắng, trâm sen cài ngực, quạt giấy vẽ sen.
  khachAoDaiDo(K) {
    STYLES.aodai(K, { c: { main: '#a51f2b', pants: '#f4efe6', trim: '#f6e3dc', shoe: '#9b1f2a' }, hem: .12, flare: .4 });
    lotusFlat(K, 'body', 'silk', onSurf(.29, .86, -.35, 1, 0, .02), .06, '#f29bbb', '#ffd6e5', '#d9a441');
    K.h('silk', P.sph, Mx(-.3, 1.5, .18, 0, 0, 0, .075), '#a51f2b');                  // dây buộc tóc đỏ
    K.add('armR', 'silk', new THREE.CircleGeometry(.24, 16, PI * .15, PI * .7), Mx(0, -.58, -.08, -.3, 0, 0), '#efe1c4');
    K.add('armR', 'gold', G.tor(.24, .008, 4, 16, PI * .7), Mx(0, -.58, -.079, -.3, 0, PI * .15), '#c9a45c');
    lotusFlat(K, 'armR', 'silk', Mx(0, -.42, -.13, -.3, 0, 0), .08, '#f29bbb', '#ffd6e5', '#f6d36b');
    K.add('armR', 'silk', G.cone(.025, .1, 6), Mx(0, -.72, -.06, PI, 0, 0), '#c8352b');
  },
  // 5. Khách Tày/Nùng: áo chàm cổ đứng, khuy chéo, viền dệt ở gấu / cổ tay, thắt lưng vải có dải buông,
  //    quần ống rộng, khăn chàm quấn đầu; ôm đàn tính (bầu tròn, cần dài, tua đỏ).
  khachTayNung(K) {
    const ind = '#2f3352', ind2 = '#262a44', w1 = '#b8a79a', w2 = '#8a3b4a', J = [[0, .38], [.38, .38], [.37, .5], [.33, .72], [.27, .89], [.19, .99], [0, 1.03]];
    K.b('cloth', G.lathe(J), null, ind); trousers(K, ind2, .17, .18, .44, 'cloth', .32);
    K.b('silk', G.tor(.382, .022, 5, 26), Mx(0, .41, 0, PI / 2, 0, 0), w1); K.b('silk', G.tor(.378, .012, 5, 26), Mx(0, .45, 0, PI / 2, 0, 0), w2);
    K.b('cloth', G.cyl(.15, .16, .07, 14), Mx(0, 1.01, 0), ind); band(K, 'body', 'silk', J, front, -.04, .98, .2, .8, .02, w1, .014);
    for (const y of [.94, .86]) K.b('silk', P.box, Mx(...front(J, .13, y, .02).toArray(), 0, 0, 0, .05, .014, .02), w1);
    K.b('cloth', G.tor(.35, .045, 6, 24), Mx(0, .62, 0, PI / 2, 0, 0), ind2);
    const k = front(J, -.14, .6, .05); strip(K, 'body', 'cloth', k, k.clone().add(new V3(-.02, -.26, -.03)), .08, ind2, .016);
    for (const dy of [-.17, -.21]) K.b('silk', P.box, Mx(k.x - .015, k.y + dy, k.z - .035, 0, 0, 0, .08, .012, .01), dy < -.18 ? w2 : w1);
    shoes(K, '#2a2c44'); sleeve(K, 'cloth', .1, .15, .5, ind); cuff(K, 'silk', .145, -.46, w1, .022);
    headKhan(K, ind, true);
    // Đàn tính đeo chéo trước người (trên thân): bầu gỗ, mặt đàn, cần dài, đầu đàn có trục + tua đỏ.
    K.b('cloth', G.cyl(.16, .16, .08, 20), Mx(.14, .54, -.43, PI / 2, 0, 0), '#8a5530'); K.b('cloth', P.disc, Mx(.14, .54, -.475, 0, PI, 0, .14), '#e2c08a');
    const n0 = new V3(.06, .64, -.46), n1 = new V3(-.3, 1.42, -.42); strip(K, 'body', 'cloth', n0, n1, .045, '#b07a40', .03);
    for (const dy of [0, .07]) K.b('cloth', P.box, Mx(n1.x + .04, n1.y - .06 - dy, n1.z, 0, 0, .4, .14, .02, .02), '#8a5530');
    K.b('silk', G.cone(.025, .1, 6), Mx(n1.x + .08, n1.y - .2, n1.z, PI, 0, 0), '#b8322b');
  },
  // 7. Nhân viên quầy Lễ Phẩm (đón khách): áo dài đỏ đô thêu sen vàng trước ngực và cổ tay, quần ngà, giày đỏ;
  //    tóc dài cài trâm sen hồng có tua vàng; hai tay bưng khay gỗ (hai bó hương buộc dây, hai búp sen trên lá).
  nvAoDaiDo(K) {
    const gold = '#d9a441';
    STYLES.aodai(K, { c: { main: '#9b1f2d', pants: '#f2ebdf', trim: '#f3e2c4', shoe: '#8c1c27' }, hem: .1, flare: .4 });
    lotusFlat(K, 'body', 'gold', onSurf(.285, .86, -.32, 1, 0, .02), .075, '#e2b44f', '#f3d27a', gold);
    strip(K, 'body', 'gold', new V3(-.13, .8, -.265), new V3(-.05, .72, -.285), .012, gold, .006); // cành sen thêu
    cuff(K, 'gold', .094, -.47, gold, .011); cuff(K, 'gold', .093, -.43, gold, .007);
    lotusCup(K, 'head', 'silk', Mx(-.34, 1.66, .06, 0, 0, .85), .15, '#ef97b4', '#ffd6e5', '#f6d36b');
    K.h('gold', P.cyl, Mx(-.36, 1.52, .08, 0, 0, .1, .008, .16, .008), gold); K.h('gold', P.sphLo, Mx(-.37, 1.43, .08, 0, 0, 0, .024), gold);
    shopTray(K, 'wood');
  },
  // 8. Nhân viên quầy Lễ Phẩm (sắp lễ phẩm): áo tràng nâu cổ đứng, nẹp chéo và viền ngà, xẻ tà hai bên, quần nâu;
  //    tóc búi thấp cài hoa sen nhỏ; hai tay bưng mẹt tre đựng hương và búp sen.
  nvAoTrangNau(K) {
    const br = '#5c3a2c', br2 = '#4b2f25', cr = '#ead7b8', J = [[0, .36], [.37, .36], [.36, .5], [.33, .72], [.27, .89], [.19, .99], [0, 1.03]];
    K.b('cloth', G.lathe(J), null, br); trousers(K, br2, .16, .17, .42, 'cloth', .3);
    K.b('silk', G.tor(.372, .016, 5, 26), Mx(0, .37, 0, PI / 2, 0, 0), cr);
    for (const s of [-1, 1]) K.b('silk', P.box, Mx(s * .368, .47, 0, 0, 0, 0, .014, .22, .035), cr);
    K.b('cloth', G.cyl(.14, .15, .07, 14), Mx(0, 1.01, 0), br); K.b('silk', G.tor(.142, .01, 4, 18), Mx(0, 1.05, 0, PI / 2, 0, 0), cr);
    const a = front(J, -.04, .99, .012), b = front(J, .25, .8, .012); strip(K, 'body', 'silk', a, b, .02, cr);
    strip(K, 'body', 'silk', b, front(J, .3, .4, .012), .02, cr);
    lotusFlat(K, 'body', 'gold', onSurf(radiusAt(J, .84), .84, -.32, 1, 0, .02), .065, '#c9a45c', '#e3c27a', '#c9a45c');
    shoes(K, '#4a2c22'); sleeve(K, 'cloth', .1, .165, .5, br, false); cuff(K, 'silk', .158, -.47, cr, .02);
    lotusCup(K, 'head', 'silk', Mx(-.35, 1.6, .1, 0, 0, .95), .12, '#ef97b4', '#ffd6e5', '#f6d36b');
    shopTray(K, 'basket');
  },
  // 6. Khách Khmer: áo lụa hồng cổ đứng, đai vàng khóa hoa, sampot đỏ sẫm hoa văn vàng, vòng tay vàng,
  //    búi tóc cài hoa trắng, hoa tai vàng, túi dệt đeo vai; dáng chắp tay.
  khachKhmer(K) {
    const top = '#b33c5e', skirt = '#7d1f36', gold = '#d9a441';
    K.b('silk', G.lathe(SH_TOP), null, top); K.b('silk', G.cyl(.335, .36, .12, 16), Mx(0, .5, 0), top);
    const SK = [[0, .1], [.3, .1], [.315, .25], [.31, .45], [.3, .55], [0, .57]];
    K.b('silk', G.lathe(SK, 18), null, skirt);
    for (const y of [.14, .2]) K.b('gold', G.tor(.312, .012, 4, 24), Mx(0, y, 0, PI / 2, 0, 0), gold);
    for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; for (const y of [.3, .42]) K.b('gold', P.box, Mx(Math.sin(a) * .315, y, -Math.cos(a) * .315, 0, -a, PI / 4, .03, .03, .01), gold); }
    strip(K, 'body', 'silk', front(SK, .04, .54, .02), front(SK, .06, .11, .02), .06, '#8f2944', .01);
    K.b('gold', G.tor(.345, .022, 5, 24), Mx(0, .56, 0, PI / 2, 0, 0), gold); flower(K, 'body', 'gold', onSurf(.35, .56, 0, 1, 0, .03), .07, gold, '#f3d27a', 6);
    K.b('silk', G.cyl(.14, .15, .07, 14), Mx(0, 1.01, 0), top);
    for (let i = 0; i < 3; i++) K.b('gold', P.sphLo, Mx(...front(SH_TOP, 0, .9 - i * .1, .03).toArray(), 0, 0, 0, .018), '#c03862');
    for (const s of [-1, 1]) { K.b('cloth', P.sph, Mx(s * .14, .055, -.26, 0, 0, 0, .1, .05, .15), '#5a3a28'); K.h('gold', P.sphLo, Mx(s * .41, 1.24, -.02, 0, 0, 0, .03), gold); }
    sleeve(K, 'silk', .08, .095, .53, top, false); cuff(K, 'gold', .09, -.47, gold, .016);
    for (const [x, y, z] of [[-.22, 1.86, .1], [-.3, 1.78, .06], [-.16, 1.95, .13]]) flower(K, 'head', 'silk', Mx(x, y, z, 0, -1.2, 0), .065, '#f6f1e2', '#e7c45a', 5);
    // Túi dệt đeo vai trái, túi ở hông phải.
    band(K, 'body', 'cloth', SH_TOP, front, -.2, .97, .3, .58, .025, '#c9a45a', .03); band(K, 'body', 'cloth', SH_TOP, backPt, -.2, .97, .3, .58, .025, '#c9a45a', .03);
    K.b('cloth', P.box, Mx(.36, .46, -.06, 0, -.3, .05, .09, .2, .2), '#c9a45a');
    for (const y of [.42, .5]) K.b('silk', P.box, Mx(.37, y, -.17, 0, -.3, .05, .07, .02, .01), '#b8322b');
  }
};
/** Tạo nhân vật phụ có tên. spec: { id, gender: 'nu'|'nam', hair, hairColor, arms: { L: [rx, rz], R: [rx, rz] } } */
export function createSideNpc(spec) {
  const ch = createAvatar({ gt: spec.gender, phuc: spec.gender + '_coban' }), u = ch.userData;
  const o = cached(`npc:${spec.id}`, () => { const K = new Kit(); NPC_BUILD[spec.id](K); return K.build(); });
  clear(u.dress); meshes(o.body, u.dress);
  for (const [a, k] of [[u.leftArm, 'armL'], [u.rightArm, 'armR']]) { clear(a.userData.sleeve); meshes(o[k], a.userData.sleeve); }
  clear(u.hairG); const hs = hairGeo(spec.hair || (spec.gender === 'nu' ? 'female' : 'male'), spec.hairColor);
  u.hairG.add(new THREE.Mesh(hs.hair, MAT.silk)); if (hs.bun) u.hairG.add(new THREE.Mesh(hs.bun, MAT.silk));
  meshes(o.head, u.hairG, false); clear(u.hatG); clear(u.held);
  // Bỏ phụ kiện của bộ trang bị mặc định (tràng hạt, hào quang, pháp y): nhân vật phụ chỉ mang đạo cụ riêng.
  u.beads.visible = false; clear(u.fx); clear(u.halo); clear(u.khoacG);
  // Tư thế tay đứng yên theo ảnh tham chiếu (rx: đưa ra trước, rz: dang / khép).
  for (const [arm, k] of [[u.leftArm, 'L'], [u.rightArm, 'R']]) { const p = spec.arms?.[k]; if (p) { arm.rotation.x = p[0]; arm.rotation.z = p[1]; } }
  u.look = { npc: spec.id }; return ch;
}
