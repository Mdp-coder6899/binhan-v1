// =====================================================================
// CẬN CẢNH 3D XIN XĂM — ống xăm tre + cặp keo âm dương (Three.js thuần, không tải mô hình / ảnh ngoài)
// Dựng một lần rồi dùng lại; vẽ bằng renderer chung của game qua ctx.render3D (không tạo WebGL context thứ hai).
// Không cấp phát đối tượng trong frame(): mọi vector / ma trận tạm đều tạo sẵn.
// =====================================================================
import * as THREE from 'three';

const STICKS = 34, TAU = Math.PI * 2;
const std = (color, roughness = .75, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

export function createXamStage() {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .1, 30);
  scene.add(new THREE.HemisphereLight('#fff2da', '#4a2f1c', 1.5));
  const key = new THREE.DirectionalLight('#ffe6b8', 2.4); key.position.set(2.2, 4.5, 3.2); scene.add(key);
  const rim = new THREE.DirectionalLight('#ff9a55', .9); rim.position.set(-3, 2, -2); scene.add(rim);

  // Mặt bàn gỗ tròn
  const tableM = std('#6a3f22', .7), table = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.16, .14, 40), tableM); table.position.y = -.07; scene.add(table);
  const edge = new THREE.Mesh(new THREE.TorusGeometry(2.1, .035, 6, 48), std('#c08a3e', .4, { metalness: .5 })); edge.rotation.x = Math.PI / 2; scene.add(edge);

  // ---- Ống xăm: thân tre, hai đai đồng, nhãn "XĂM", bó thẻ đầu đỏ ----
  const tube = new THREE.Group(); scene.add(tube);
  const bamboo = std('#b67c3c', .6, { side: THREE.DoubleSide }), brass = std('#e2ae4e', .38, { metalness: .2, side: THREE.DoubleSide });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.46, .42, 1.25, 28, 1, true), bamboo); body.position.y = .645; tube.add(body);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .04, 28), std('#7a4c22')); base.position.y = .03; tube.add(base);
  for (const [y, r] of [[.2, .432], [1.1, .455]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(r + .012, r + .01, .085, 28, 1, true), brass); b.position.y = y; tube.add(b); }
  const lipM = new THREE.Mesh(new THREE.TorusGeometry(.46, .028, 8, 32), std('#8a5a2a', .5)); lipM.rotation.x = Math.PI / 2; lipM.position.y = 1.27; tube.add(lipM);
  const labelT = tex(128, 256, (g, w, h) => { g.fillStyle = '#7a2018'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e6bd70'; g.lineWidth = 6; g.strokeRect(9, 9, w - 18, h - 18); g.fillStyle = '#f6dd9a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 72px "Times New Roman",serif'; ['X', 'Ă', 'M'].forEach((s, i) => g.fillText(s, w / 2, 56 + i * 73)); });
  const label = new THREE.Mesh(new THREE.CylinderGeometry(.452, .437, .66, 12, 1, true, -.38, .76), new THREE.MeshStandardMaterial({ map: labelT, roughness: .7 })); label.position.y = .65; tube.add(label);
  const stickG = new THREE.BoxGeometry(.05, 1.35, .016), headG = new THREE.BoxGeometry(.053, .2, .019); headG.translate(0, .59, 0);
  const sticks = new THREE.InstancedMesh(stickG, std('#e6cd96', .7), STICKS), heads = new THREE.InstancedMesh(headG, std('#b3322a', .6), STICKS); sticks.frustumCulled = heads.frustumCulled = false; tube.add(sticks, heads);
  const SP = Array.from({ length: STICKS }, (_, i) => { const a = i * 2.39996, r = .33 * Math.sqrt((i + .5) / STICKS); return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: .86 + Math.sin(i * 5.7) * .07, rx: Math.sin(a) * r * .5, rz: -Math.cos(a) * r * .5, ry: i * 1.7, ph: i * 2.1 }; });
  const dummy = new THREE.Object3D();

  // ---- Thẻ rơi ra: có số, hào quang sáng ----
  const numC = document.createElement('canvas'); numC.width = 128; numC.height = 512;
  const numT = new THREE.CanvasTexture(numC); numT.colorSpace = THREE.SRGBColorSpace;
  const out = new THREE.Group(); out.visible = false; scene.add(out);
  const face = new THREE.Mesh(new THREE.BoxGeometry(.3, 1.3, .03), [std('#d9b97a'), std('#d9b97a'), std('#b3322a'), std('#d9b97a'), new THREE.MeshStandardMaterial({ map: numT, roughness: .7 }), new THREE.MeshStandardMaterial({ map: numT, roughness: .7 })]); out.add(face);
  const glowT = tex(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 4, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,222,140,.95)'); r.addColorStop(.45, 'rgba(255,196,96,.35)'); r.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: glowT, transparent: true, depthWrite: false, opacity: 0 })); glow.visible = false; scene.add(glow);
  function setNumber(n) {
    const g = numC.getContext('2d'); g.fillStyle = '#ecd7a4'; g.fillRect(0, 0, 128, 512); g.fillStyle = '#b3322a'; g.fillRect(0, 0, 128, 84); g.fillStyle = '#7a1f1a'; g.fillRect(0, 84, 128, 6);
    g.fillStyle = '#7a2018'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 34px "Times New Roman",serif'; g.fillText('QUẺ', 64, 134);
    g.font = 'bold 92px "Times New Roman",serif'; [...String(n).padStart(3, '0')].forEach((d, i) => g.fillText(d, 64, 218 + i * 104)); numT.needsUpdate = true;
  }

  // ---- Cặp keo bán nguyệt: mặt cong đỏ son (Âm), mặt phẳng gỗ vàng (Dương) ----
  const keoG = new THREE.Group(); keoG.visible = false; scene.add(keoG);
  const dome = new THREE.SphereGeometry(1, 22, 12, 0, Math.PI, 0, Math.PI / 2), half = new THREE.CircleGeometry(1, 22, 0, Math.PI), under = half.clone(); under.rotateX(Math.PI / 2);
  const red = std('#a8261d', .38, { side: THREE.DoubleSide }), gold = std('#e6bb62', .55, { side: THREE.DoubleSide });
  const KEO_H = .26, keo = [0, 1].map(() => { const p = new THREE.Group(), s = new THREE.Group(); s.scale.set(.5, KEO_H, .42); s.position.z = -.18; s.add(new THREE.Mesh(dome, red), new THREE.Mesh(half, red), new THREE.Mesh(under, gold)); p.add(s); keoG.add(p); return p; });
  const shadowT = tex(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(20,8,2,.6)'); r.addColorStop(1, 'rgba(20,8,2,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
  const shG = new THREE.PlaneGeometry(1.5, 1.2); shG.rotateX(-Math.PI / 2);
  const shadows = [0, 1].map(() => { const m = new THREE.Mesh(shG, new THREE.MeshBasicMaterial({ map: shadowT, transparent: true, depthWrite: false })); m.position.y = .008; keoG.add(m); return m; });

  const S = { mode: 'tube', shake: 0, outAt: 0, keoAt: 0, result: 'dac', landed: 0 };
  const KEO_T = 1.7;                     // thời gian tung keo (giây)
  const BOUNCE = [[0, .62, 2.1], [.62, 1.02, .62], [1.02, 1.32, .26], [1.32, 1.5, .08]]; // [từ, đến, độ cao] — chạm bàn ở .62, 1.02, 1.32
  function view(mode) {
    if (mode === 'keo') { cam.position.set(0, 3.7, 3.7); cam.lookAt(0, .3, .05); } else { cam.position.set(0, 2.1, 4.7); cam.lookAt(0, .98, 0); }
    tube.visible = mode !== 'keo'; keoG.visible = mode === 'keo'; if (mode === 'keo') { out.visible = false; glow.visible = false; } S.mode = mode;
  }
  function placeKeo(i, t) {
    const p = keo[i], side = i ? 1 : -1, flatUp = S.result === 'tieu' || i === 1;  // đắc keo: một sấp (cong ngửa lên) một ngửa (phẳng ngửa lên)
    let y = 0; for (const [a, b, h] of BOUNCE) if (t >= a && t < b) { const u = (t - a) / (b - a); y = a === 0 ? .9 * (1 - u) + h * 4 * u * (1 - u) * .6 : h * 4 * u * (1 - u); break; }
    const k = Math.min(1, t / 1.32), e = 1 - (1 - k) * (1 - k);
    p.rotation.set((flatUp ? Math.PI : 0) + (1 - e) * TAU * (3 + i), side * .35 + (1 - e) * 4.2 * side, 0, 'YXZ');
    const up = Math.abs(Math.cos(p.rotation.x)), rest = flatUp ? KEO_H : .012;
    p.position.set(side * (.2 + .52 * e), y + rest * up + (1 - up) * .36, .75 - .62 * e);
    const sh = shadows[i]; sh.position.x = p.position.x; sh.position.z = p.position.z + .04; sh.material.opacity = 1 / (1 + y * 1.6);
  }
  return {
    scene, cam, KEO_T,
    reset() { S.shake = 0; S.outAt = 0; S.keoAt = 0; out.visible = false; glow.visible = false; tube.rotation.set(0, 0, 0); view('tube'); },
    shake(v) { S.shake = v; },
    /** Thẻ số n bật ra khỏi ống. */
    pop(n, now) { setNumber(n); S.outAt = now; S.shake = 0; out.visible = glow.visible = true; },
    showKeo(now) { view('keo'); S.keoAt = 0; S.landed = 3; S.result = 'dac'; placeKeo(0, KEO_T); placeKeo(1, KEO_T); },
    throwKeo(result, now) { S.result = result; S.keoAt = now; S.landed = 0; },
    /** Cập nhật một khung; trả về số lần keo vừa chạm bàn (để phát tiếng cộc). */
    frame(now, calm) {
      let hit = 0; const t = now / 1000;
      if (S.mode === 'tube') {
        const s = S.shake * (calm ? .35 : 1);
        tube.rotation.z = Math.sin(t * 26) * .13 * s; tube.rotation.x = .34 * Math.min(1, S.shake * 1.5) * (calm ? .4 : 1) + Math.sin(t * 19) * .05 * s; tube.position.y = Math.abs(Math.sin(t * 24)) * .07 * s;
        for (let i = 0; i < STICKS; i++) { const p = SP[i]; dummy.position.set(p.x, p.y + Math.max(0, Math.sin(t * 22 + p.ph)) * .16 * s, p.z); dummy.rotation.set(p.rx + Math.sin(t * 17 + p.ph) * .05 * s, p.ry, p.rz); dummy.updateMatrix(); sticks.setMatrixAt(i, dummy.matrix); heads.setMatrixAt(i, dummy.matrix); }
        sticks.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
        if (S.outAt) { const k = Math.min(1, (now - S.outAt) / 1100), e = 1 - Math.pow(1 - k, 3), arc = Math.sin(k * Math.PI) * .55;
          out.position.set(.12 * Math.sin(k * Math.PI), 1.35 + arc - .25 * e, .1 + 1.25 * e); out.rotation.set(-.12 * e, calm ? 0 : (1 - e) * TAU * 1.5, (1 - e) * .5 + Math.sin(t * 1.6) * .02); out.scale.setScalar(.55 + .45 * e);
          glow.position.set(out.position.x, out.position.y, out.position.z - .3); glow.material.opacity = k * (.7 + Math.sin(t * 3) * .12); }
      } else if (S.keoAt) {
        const tk = (now - S.keoAt) / 1000 * (calm ? 1.6 : 1); placeKeo(0, tk); placeKeo(1, tk);
        const n = tk >= 1.32 ? 3 : tk >= 1.02 ? 2 : tk >= .62 ? 1 : 0; if (n > S.landed) { hit = n; S.landed = n; }
      }
      return hit;
    },
    keoDone: now => !!S.keoAt && (now - S.keoAt) / 1000 >= KEO_T,
  };
}
