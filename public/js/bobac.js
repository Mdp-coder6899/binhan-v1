// =====================================================================
// BỜ BẮC BÌNH AN TỰ (12/11/2026) — qua cầu vòm phía sau Chính điện:
//  · Vườn hoa An Lạc (phía tây đầu cầu): thảm hoa ven sông (nhìn rõ từ thuyền), 3 luống hoa, giàn hoa giấy,
//    đài nước sen đá, đình ngắm hoa lục giác, hàng cây mai / đào / bằng lăng / phượng, ghế đá, đèn đá, bướm.
//  · Lối dạo ven sông nối quảng trường đầu cầu, vòng sau cụm cây đa cổ thụ tới cổng Mái ấm.
//  · Mái ấm thú cưng (phía đông): sân rào gỗ, nhà Mái ấm, 3 chuồng chó, tháp mèo, chuồng bồ câu, hồ rùa,
//    15 bạn nhỏ cơ nhỡ (5 chó, 5 mèo, 3 bồ câu, 2 rùa) đi lại, ăn, chơi; tối về chỗ ngủ. Khách vuốt ve / cho ăn.
// Không đổi kinh tế búp sen, không lưu máy chủ (thú là của Mái ấm, chưa có nhận nuôi).
// Toạ độ bám theo sông: NB(rel, off) — rel = góc lệch so với hướng bắc, off = mét tính từ tim sông (xem index.html).
// Dựng hình tĩnh vào ctx.statics (index.html gộp theo vật liệu); hoa / bướm dùng InstancedMesh; số ngẫu nhiên riêng
// (không gọi srnd của cảnh) nên bố cục cây cỏ chỗ khác giữ nguyên.
// =====================================================================

export function buildNorthBank(ctx) {
  const { THREE, scene, statics, M, mat, box, cyl, sph, grp, beam, strip, ellipseDisc, hipRoof, stoneLantern, canvasTex, instanced,
    addCircle, addRect, camCircles, riverPoint, NB, nbPolar, inNB, NB_GARDEN, NB_PETS, NB_GAZEBO, NB_HOUSE, NB_ZOO, NB_ZOO_BELT, V } = ctx;
  let q = 20261112 + 7; const qr = () => (q = (q * 48271) % 2147483647) / 2147483647;
  const qp = a => a[Math.floor(qr() * a.length)], qs = (a, b) => a + (b - a) * qr();
  const TH = r => -Math.PI / 2 + r;
  // ry để trục +z cục bộ quay về phía sông (off giảm); tangent (+rel) dùng cho cổng / biển dọc lối đi.
  const towardRiver = (rel, off) => { const [a, b] = NB(rel, off + .5), [c, d] = NB(rel, off - .5); return Math.atan2(c - a, d - b); };
  const alongEast = (rel, off) => { const [a, b] = NB(rel - .002, off), [c, d] = NB(rel + .002, off); return Math.atan2(c - a, d - b); };
  const W = (g, lx, lz) => { const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y); return [g.position.x + lx * c + lz * s, g.position.z - lx * s + lz * c]; };
  const at = (rel, off, ry = null, y = 0) => { const [x, z] = NB(rel, off); return grp(x, y, z, ry === null ? towardRiver(rel, off) : ry); };
  const arcLen = (off, r0, r1) => { let L = 0, [px, pz] = NB(r0, off); for (let i = 1; i <= 20; i++) { const [x, z] = NB(r0 + (r1 - r0) * i / 20, off); L += Math.hypot(x - px, z - pz); px = x; pz = z; } return L; };
  const WOOD = mat('#8a6a48', .85), WOOD_L = mat('#a8845c', .8), WOOD_W = mat('#b98a5a', .8), LEAF = ['#4f7d42', '#5f8d47', '#6d9a4c'], TRUNK = mat('#6b4a33', .95);

  function plaqueTex(lines, w = 1024, h = 300, { big = 92, small = 46, bg = '#3d2414' } = {}) {
    return canvasTex(w, h, (c) => {
      c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = '#d9b46a'; c.lineWidth = 10; c.strokeRect(12, 12, w - 24, h - 24); c.lineWidth = 3; c.strokeRect(28, 28, w - 56, h - 56);
      c.textAlign = 'center'; c.textBaseline = 'middle'; const n = lines.length, step = (h - 70) / n;
      lines.forEach((l, i) => { c.fillStyle = i ? '#f6e7c6' : '#f3d38a'; c.font = i ? `600 ${small}px system-ui,-apple-system,"Segoe UI",sans-serif` : `bold ${big}px "Times New Roman",serif`; c.fillText(l, w / 2, 35 + step * (i + .5)); });
    });
  }
  function plaque(lines, w, h, x, y, z, ry, p = statics, opt) {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: plaqueTex(lines, 1024, Math.round(1024 * h / w), opt), roughness: .7 }));
    o.position.set(x, y, z); o.rotation.y = ry; p.add(o);
    const b = o.clone(); b.rotation.y = ry + Math.PI; b.position.set(x - Math.sin(ry) * .02, y, z - Math.cos(ry) * .02); p.add(b); return o;
  }
  function blossomTree(x, z, kind, s = 1) {
    const g = grp(x, 0, z, qs(0, 6)), C = { mai: ['#f6c945', '#ffd95a', '#ecb53b'], dao: ['#f5a3c0', '#f8c2d4', '#ea8fb0'], banglang: ['#b48ad8', '#c7a3e6', '#9e74ca'], phuong: ['#e2553f', '#f07048', '#d24a35'] }[kind];
    cyl(.13 * s, .2 * s, 1.8 * s, TRUNK, 0, .9 * s, 0, g, 7);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + qr(), t = V(Math.cos(a) * .95 * s, (1.95 + qr() * .5) * s, Math.sin(a) * .95 * s); beam(V(0, 1.45 * s, 0), t, .06 * s, TRUNK, g, 5); sph(.72 * s, .52 * s, .72 * s, mat(qp(C), .8), t.x, t.y + .18 * s, t.z, g, 1); }
    sph(.95 * s, .66 * s, .95 * s, mat(qp(C), .8), 0, 2.55 * s, 0, g, 1); sph(.42 * s, .3 * s, .42 * s, mat(LEAF[1]), .45 * s, 2.0 * s, .5 * s, g, 0);
    addCircle(x, z, .22 * s); camCircles.push({ x, z, r: .9 * s });
  }
  function greenTree(x, z, s = 1) {
    const g = grp(x, 0, z, qs(0, 6)); cyl(.14 * s, .22 * s, 2.0 * s, TRUNK, 0, 1.0 * s, 0, g, 7);
    sph(1.3 * s, 1.0 * s, 1.3 * s, mat(LEAF[1]), 0, 2.7 * s, 0, g, 1); sph(.8 * s, .65 * s, .8 * s, mat(LEAF[0]), .7 * s, 2.3 * s, .3 * s, g, 0); sph(.75 * s, .6 * s, .75 * s, mat(LEAF[2]), -.6 * s, 2.45 * s, -.35 * s, g, 0);
    addCircle(x, z, .24 * s); camCircles.push({ x, z, r: 1.1 * s });
  }
  // Hàng rào gỗ thấp (cột + 2 thanh ngang + song nhỏ); cột có va chạm (khe 1,05 m < bề rộng người chơi).
  function fenceLine(pts) {
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i]; box(.11, .95, .11, WOOD, x, .475, z); sph(.075, .05, .075, WOOD_L, x, .97, z, statics, 0); addCircle(x, z, .16); // .16 + bán kính người .42 > nửa khe 1,05 m → không lách qua được
      if (i) { const [a, b] = pts[i - 1]; for (const y of [.36, .74]) beam(V(a, y, b), V(x, y, z), .035, WOOD_L, statics, 5);
        for (const k of [.33, .67]) { const px = a + (x - a) * k, pz = b + (z - b) * k; box(.06, .7, .06, WOOD_L, px, .38, pz, statics, false); } }
    }
  }
  const arcPts = (off, r0, r1, step = 1.05) => { const n = Math.max(1, Math.round(arcLen(off, r0, r1) / step)); return Array.from({ length: n + 1 }, (_, i) => NB(r0 + (r1 - r0) * i / n, off)); };
  const radPts = (rel, o0, o1, step = 1.05) => { const n = Math.max(1, Math.round(Math.abs(o1 - o0) / step)); return Array.from({ length: n + 1 }, (_, i) => NB(rel, o0 + (o1 - o0) * i / n)); };
  // Cổng vòm hoa: hai cột + vòm cong phủ hoa, biển tên quay theo hướng ry (về phía khách đi tới).
  function flowerArch(rel, offC, half, ry, lines, colors) {
    const [x, z] = NB(rel, offC), g = grp(x, 0, z, ry); // +z cục bộ = hướng biển quay ra; hai cột trải theo trục x cục bộ (ngang lối đi)
    for (const sx of [-half, half]) { cyl(.09, .11, 2.6, WOOD, sx, 1.3, 0, g, 8); const [wx, wz] = W(g, sx, 0); addCircle(wx, wz, .12); }
    let prev = null; for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12, p = V(-Math.cos(a) * half, 2.6 + Math.sin(a) * .75, 0); if (prev) beam(prev, p, .05, WOOD, g, 5); prev = p;
      if (i % 2 === 0) for (let k = 0; k < 2; k++) sph(.2, .17, .2, mat(qp(colors), .8), p.x + qs(-.12, .12), p.y + qs(-.05, .1), qs(-.12, .12), g, 0); }
    for (const sx of [-half, half]) for (let k = 0; k < 4; k++) sph(.16, .14, .16, mat(qp(colors), .8), sx + qs(-.1, .1), .6 + k * .52, qs(-.1, .1), g, 0);
    plaque(lines, 1.9, .5, x, 3.0, z, ry);
    camCircles.push({ x, z, r: .4 });
  }

  // ------------------------- LỐI ĐI -------------------------
  const PATH = M.path, EDGE = M.stoneDark;
  // Lối dạo chính (off 13.4–14.8): đình ngắm hoa → quảng trường đầu cầu → sau cụm cây đa → cổng Mái ấm.
  strip(riverPoint, 13.4, 14.8, .036, PATH, 160, .33, [TH(-.442), TH(.452)]);
  for (const o of [13.3, 14.9]) strip(riverPoint, o - .07, o + .07, .048, EDGE, 160, .25, [TH(-.442), TH(.452)]);
  // Nối chân cầu bắc (off 9.6) vào lối dạo; quảng trường tròn trước bảng chỉ đường.
  strip(riverPoint, 9.4, 13.4, .037, PATH, 4, .33, [TH(-.019), TH(.019)]);
  { const [px, pz] = NB(0, 14.6); ellipseDisc(px, pz, 3.1, 3.1, .038, PATH, .33); ellipseDisc(px, pz, 3.25, 3.25, .033, EDGE); }
  // Vườn hoa: lối ven sông (off 9.2–10.5) + 4 lối ngang nối vào lối dạo.
  strip(riverPoint, 9.2, 10.5, .035, PATH, 70, .33, [TH(-.445), TH(-.068)]);
  for (const [a, b] of [[-.35, -.33], [-.17, -.15], [-.088, -.068]]) strip(riverPoint, 10.5, 13.4, .035, PATH, 3, .33, [TH(a), TH(b)]);

  // ------------------------- QUẢNG TRƯỜNG ĐẦU CẦU -------------------------
  {
    const rel = 0, off = 17.3, [x, z] = NB(rel, off), ry = towardRiver(rel, off), g = grp(x, 0, z, ry);
    for (const sx of [-1.25, 1.25]) { cyl(.1, .12, 2.5, WOOD, sx, 1.25, 0, g, 8); const [wx, wz] = W(g, sx, 0); addCircle(wx, wz, .13); }
    box(2.8, .1, .18, M.woodDark, 0, 2.55, 0, g); box(2.9, .08, .5, M.roofSolid, 0, 2.66, 0, g);
    plaque(['BỜ BẮC · BÌNH AN TỰ', '← Vườn hoa An Lạc', 'Mái ấm thú cưng →'], 2.4, 1.05, x + Math.sin(ry) * .02, 1.75, z + Math.cos(ry) * .02, ry, statics, { big: 80, small: 58 });
    // Bồn hoa tròn hai bên bảng.
    for (const sx of [-2.6, 2.6]) { const [wx, wz] = W(g, sx, -.2); cyl(.85, .9, .35, M.stoneLight, wx, .175, wz, statics, 18); cyl(.78, .78, .04, M.soilTop, wx, .36, wz, statics, 18, false); addCircle(wx, wz, .9); }
    for (const [dx, dz] of [[-3.3, 1.6], [3.3, 1.6]]) { const [wx, wz] = W(g, dx, dz); stoneLantern(wx, wz, .6); addCircle(wx, wz, .35); }
  }

  // ------------------------- VƯỜN HOA AN LẠC -------------------------
  const heads = [], mounds = [], butterflySpots = [];
  const plant = (x, z, cols, hgt = .3, n = 3) => { mounds.push({ x, z, y: .08, sx: .2, sy: .13, sz: .2, ry: qr() * 6, c: qp(LEAF) }); for (let i = 0; i < n; i++) heads.push({ x: x + qs(-.12, .12), y: hgt + qs(-.04, .05), z: z + qs(-.12, .12), s: qs(.07, .1), c: qp(cols) }); };
  // Luống hoa: đất + bờ đá thấp; hàng hoa đổi màu theo dải (nhìn từ thuyền thành các vệt màu).
  const BEDS = [[-.428, -.352, [['#e84a5f'], ['#ff9a3c'], ['#ffd23f'], ['#fff6e3']]], [-.25, -.172, [['#f7a8c4'], ['#c77dff'], ['#f7a8c4', '#ff8fb1'], ['#ffffff']]], [-.148, -.09, [['#ffd23f'], ['#ff6b6b'], ['#ffb4a2'], ['#f4f1de']]]];
  for (const [a, b, rows] of BEDS) {
    strip(riverPoint, 10.65, 13.25, .045, M.soilTop, 24, .3, [TH(a), TH(b)]);
    for (const o of [10.6, 13.3]) strip(riverPoint, o - .06, o + .06, .1, M.stoneLight, 24, .25, [TH(a), TH(b)]);
    rows.forEach((cols, ri) => { const off = 11.0 + ri * .65, L = arcLen(off, a, b), n = Math.floor(L / .42); for (let i = 0; i <= n; i++) { const [x, z] = NB(a + (b - a) * (i + .5 * (ri % 2)) / (n + .5), off); plant(x, z, cols, .26 + ri * .05); } });
    butterflySpots.push(NB((a + b) / 2, 12));
  }
  // Thảm hoa sát mép sông (off 7.7–8.7): dải cầu vồng — đẹp nhất khi đi thuyền qua.
  { const RAIN = ['#e84a5f', '#ff9a3c', '#ffd23f', '#ffffff', '#f7a8c4', '#c77dff'];
    for (const off of [7.8, 8.45]) { const n = Math.floor(arcLen(off, -.49, -.07) / .4); for (let i = 0; i <= n; i++) { const r = -.49 + .42 * i / n, [x, z] = NB(r, off); plant(x, z, [RAIN[Math.floor((r + .49) / .042) % RAIN.length]], .24, 2); } } }
  // Giàn hoa giấy phủ lối dạo phía trên luống 1.
  { const C = ['#d6336c', '#e64980', '#f783ac', '#c2255c'], rels = [-.43, -.405, -.38, -.355];
    let prevIn = null, prevOut = null;
    for (const r of rels) { const pi = NB(r, 13.2), po = NB(r, 15.0);
      for (const [px, pz] of [pi, po]) { cyl(.08, .09, 2.5, WOOD_W, px, 1.25, pz, statics, 8); addCircle(px, pz, .1); for (let k = 0; k < 3; k++) sph(.15, .13, .15, mat(qp(C), .8), px + qs(-.1, .1), .7 + k * .6, pz + qs(-.1, .1), statics, 0); }
      beam(V(pi[0], 2.5, pi[1]), V(po[0], 2.5, po[1]), .06, WOOD_W);
      if (prevIn) { beam(V(prevIn[0], 2.5, prevIn[1]), V(pi[0], 2.5, pi[1]), .05, WOOD_W); beam(V(prevOut[0], 2.5, prevOut[1]), V(po[0], 2.5, po[1]), .05, WOOD_W); }
      prevIn = pi; prevOut = po; }
    for (let i = 0; i < 46; i++) { const r = qs(-.432, -.353), o = qs(13.1, 15.1), [x, z] = NB(r, o); sph(qs(.22, .34), qs(.12, .18), qs(.22, .34), mat(qr() < .25 ? LEAF[1] : qp(C), .8), x, 2.62 + qs(0, .12), z, statics, 0); }
    camCircles.push({ x: NB(-.39, 14.1)[0], z: NB(-.39, 14.1)[1], r: 1.2 }); }
  // Đài nước sen đá giữa vườn (quảng trường nhỏ nối lối ven sông với lối dạo).
  { const [x, z] = NB(-.29, 12.0); ellipseDisc(x, z, 2.9, 2.9, .038, PATH, .33); ellipseDisc(x, z, 3.05, 3.05, .034, EDGE);
    cyl(1.55, 1.65, .5, M.stoneLight, x, .25, z, statics, 24); cyl(1.35, 1.35, .04, M.waterBed, x, .46, z, statics, 24, false); cyl(1.36, 1.36, .02, M.water, x, .49, z, statics, 24, false);
    cyl(.35, .45, .7, M.stone, x, .6, z, statics, 12); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const p = sph(.11, .26, .06, mat(i % 2 ? '#f6d9e2' : '#ffffff', .6), x + Math.cos(a) * .2, 1.12, z + Math.sin(a) * .2, statics, 1); p.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5); }
    sph(.13, .1, .13, mat('#f3d38a', .5), x, 1.2, z, statics, 1);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + .3; const l = sph(.3, .03, .3, mat('#5e8f4a'), x + Math.cos(a) * .85, .51, z + Math.sin(a) * .85, statics, 1); l.castShadow = false; }
    addCircle(x, z, 1.65); camCircles.push({ x, z, r: .8 });
    for (const d of [-.043, .043]) { const [lx, lz] = NB(-.29 + d, 12.0); stoneLantern(lx, lz, .62); addCircle(lx, lz, .35); }
    butterflySpots.push([x, z]); }
  // Đình ngắm hoa lục giác (nền đá cao .3, mở về phía lối dạo, ghế gỗ nhìn ra sông).
  { const G = NB_GAZEBO, ry = towardRiver(-.47, 12.2), g = grp(G.x, 0, G.z, ry);
    const base = cyl(2.35, 2.45, .3, M.stoneLight, 0, .15, 0, g, 6); base.rotation.y = Math.PI / 6;
    const fl = cyl(2.15, 2.15, .03, M.floorWood, 0, .315, 0, g, 6, false); fl.rotation.y = Math.PI / 6;
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const px = Math.cos(a) * 2.0, pz = Math.sin(a) * 2.0; cyl(.1, .12, 2.5, M.red, px, 1.55, pz, g, 8); const [wx, wz] = W(g, px, pz); addCircle(wx, wz, .14);
      // Lan can thấp giữa hai cột; để trống hai cạnh đón lối dạo (phía đông / phía xa sông). Cạnh có lan can được chặn bằng vòng va chạm.
      const a2 = (i + 1) / 6 * Math.PI * 2, mx = (Math.cos(a) + Math.cos(a2)) * .93, mz = (Math.sin(a) + Math.sin(a2)) * .93, [ex, ez] = W(g, mx, mz), pe = nbPolar(ex, ez);
      if (!(pe.rel > -.47 && pe.off > 11.6)) { const r = box(1.9, .5, .08, M.woodDark, mx, .58, mz, g, false); r.rotation.y = -Math.atan2(mz, mx) + Math.PI / 2; addCircle(ex, ez, .5); } }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.05, 1.55, 6, 1), M.roofSolid); roof.position.set(0, 3.55, 0); roof.rotation.y = Math.PI / 6; roof.castShadow = true; g.add(roof);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(3.08, 3.08, .12, 6), M.ridge); rim.position.set(0, 2.78, 0); rim.rotation.y = Math.PI / 6; g.add(rim);
    cyl(.05, .09, .5, M.gold, 0, 4.5, 0, g, 6); sph(.12, .12, .12, M.gold, 0, 4.8, 0, g, 1); sph(.16, .2, .16, M.lantern, 0, 2.4, 0, g, 1);
    box(2.2, .08, .45, WOOD_W, 0, .72, 1.45, g); for (const sx of [-.8, .8]) box(.08, .4, .4, M.woodDark, sx, .52, 1.45, g, false);
    camCircles.push({ x: G.x, z: G.z, r: 2.2 }); }
  // Ghế đá ngắm sông dọc lối ven sông.
  for (const r of [-.395, -.205, -.115]) { const g = at(r, 8.98); box(1.6, .1, .42, M.stoneLight, 0, .46, 0, g); for (const sx of [-.6, .6]) box(.22, .41, .36, M.stone, sx, .2, 0, g); const [x, z] = NB(r, 8.98); addCircle(x, z, .5); }
  for (const r of [-.43, -.32, -.24, -.13]) { const [x, z] = NB(r, 15.35); stoneLantern(x, z, .55); addCircle(x, z, .32); }
  // Hàng cây hoa phía sau vườn (nền khi nhìn từ thuyền) + bờ cây bụi.
  [[-.425, 'mai'], [-.36, 'dao'], [-.3, 'phuong'], [-.235, 'banglang'], [-.18, 'mai'], [-.125, 'dao'], [-.075, 'banglang']].forEach(([r, k], i) => { const [x, z] = NB(r, 16.6 + (i % 2) * .6); blossomTree(x, z, k, .95 + (i % 3) * .08); });
  { const n = Math.floor(arcLen(17.6, -.495, -.062) / .7); for (let i = 0; i <= n; i++) { const [x, z] = NB(-.495 + .433 * i / n, 17.6); sph(.45, .38, .45, mat(qp(LEAF)), x, .3, z, statics, 0); if (i % 3 === 0) sph(.12, .1, .12, mat(qp(['#ffffff', '#f7a8c4', '#ffd23f'])), x, .62, z, statics, 0); } }
  flowerArch(-.064, 14.1, 1.05, alongEast(-.064, 14.1), ['VƯỜN HOA AN LẠC'], ['#f7a8c4', '#ffffff', '#ffd23f', '#e64980']);

  // ------------------------- LỐI DẠO PHÍA ĐÔNG -------------------------
  for (const r of [.1, .19, .38]) { const [x, z] = NB(r, 15.4); stoneLantern(x, z, .55); addCircle(x, z, .32); }
  // Viền hoa hai bên lối dạo (chừa đoạn đi sau gốc cây đa) + hàng cây hoa phía sau làm nền khi nhìn từ thuyền.
  for (const [r0, r1] of [[.03, .2], [.4, .445]]) for (const [off, cols] of [[12.95, ['#ffffff', '#f7a8c4', '#c77dff']], [15.25, ['#ffd23f', '#ff9a3c', '#ffffff']]]) {
    const n = Math.floor(arcLen(off, r0, r1) / .5); for (let i = 0; i <= n; i++) { const [x, z] = NB(r0 + (r1 - r0) * i / n, off); plant(x, z, cols, .24, 2); } }
  [[.06, 'dao'], [.115, 'mai'], [.17, 'banglang'], [.425, 'dao']].forEach(([r, k], i) => { const [x, z] = NB(r, 17.2 + (i % 2) * .5); blossomTree(x, z, k, .9); });
  { const n = Math.floor(arcLen(18.1, .03, .2) / .7); for (let i = 0; i <= n; i++) { const [x, z] = NB(.03 + .17 * i / n, 18.1); sph(.42, .36, .42, mat(qp(LEAF)), x, .28, z, statics, 0); } }

  // ------------------------- MÁI ẤM THÚ CƯNG -------------------------
  const P = NB_PETS, IN = { r0: .468, r1: .735, o0: 9.0, o1: 17.9 };
  strip(riverPoint, 8.6, 18.2, .028, mat('#a3c271', 1), 40, .25, [TH(.455), TH(.745)]);
  strip(riverPoint, 13.4, 14.8, .036, PATH, 10, .33, [TH(.452), TH(.53)]);
  strip(riverPoint, 12.9, 15.0, .037, PATH, 16, .33, [TH(.53), TH(.75)]); // tới cổng đông (13/11: nối sang Vườn thú)
  // Hàng rào: phía sông (off 8.4), phía sau (18.4), hai đầu (rel .455 có cổng ở off 13.2–15.0; rel .745 có cổng sang Vườn thú cùng khoảng).
  fenceLine(arcPts(8.4, .455, .745)); fenceLine(arcPts(18.4, .455, .745));
  fenceLine(radPts(.455, 8.4, 12.9)); fenceLine(radPts(.455, 15.3, 18.4)); fenceLine(radPts(.745, 8.4, 12.9)); fenceLine(radPts(.745, 15.3, 18.4));
  flowerArch(.748, 14.1, 1.2, alongEast(.748, 14.1), ['VƯỜN THÚ →'], ['#f7a8c4', '#ffffff', '#c77dff']);
  flowerArch(.452, 14.1, 1.2, alongEast(.452, 14.1) + Math.PI, ['MÁI ẤM THÚ CƯNG'], ['#ffd23f', '#ffffff', '#ff9a3c']);
  for (const o of [12.6, 15.6]) { const [x, z] = NB(.44, o); stoneLantern(x, z, .5); addCircle(x, z, .3); }
  // Nhà Mái ấm: sàn gỗ, vách hậu + hai vách hông, mặt trước mở; nệm cho mèo, ổ cho chó; mái ngói.
  const bedSpots = [], bowlSpots = [];
  { const ry = towardRiver(.6, 16.65), [x, z] = NB(.6, 16.65), g = grp(x, 0, z, ry), F = .18;
    box(7.0, F, 3.0, M.floorWood, 0, F / 2, 0, g); box(7.2, .08, 3.2, M.stoneDark, 0, .04, 0, g, false);
    box(7.0, 1.9, .12, M.plaster, 0, F + .95, -1.45, g); for (const sx of [-3.45, 3.45]) box(.12, 1.9, 3.0, M.plaster, sx, F + .95, 0, g);
    box(7.0, .22, .14, M.woodDark, 0, F + 1.95, -1.45, g); for (const sx of [-3.45, 3.45]) box(.14, .22, 3.0, M.woodDark, sx, F + 1.95, 0, g);
    for (const px of [-3.4, -1.15, 1.15, 3.4]) { cyl(.09, .1, 2.0, M.wood, px, F + 1.0, 1.4, g, 8); const [wx, wz] = W(g, px, 1.4); addCircle(wx, wz, .12); }
    box(7.0, .16, .16, M.woodDark, 0, F + 2.0, 1.4, g);
    for (let i = 0; i <= 12; i++) { const [wx, wz] = W(g, -3.45 + i * 6.9 / 12, -1.45); addCircle(wx, wz, .1); }
    for (const sx of [-3.45, 3.45]) for (let i = 0; i <= 5; i++) { const [wx, wz] = W(g, sx, -1.45 + i * 2.85 / 5); addCircle(wx, wz, .1); }
    hipRoof(g, { bx0: -4.0, bx1: 4.0, bz0: -2.0, bz1: 2.05, y: F + 2.05, tx0: -2.2, tx1: 2.2, tz0: 0, tz1: 0, h: 1.15, curl: .3, sag: .1, horn: false, m: M.roof, trim: M.ridge });
    { const [px, pz] = W(g, 0, 1.5); plaque(['MÁI ẤM BÌNH AN'], 2.2, .4, px, F + 1.7, pz, ry, statics, { big: 84 }); } // treo dưới xà trước, nhìn rõ từ sân và từ thuyền
    sph(.15, .19, .15, M.lantern, ...W(g, -2.3, 1.4).flatMap((v, i) => i ? [v] : [v, F + 1.65]), statics, 1);
    // Ổ nằm: 3 nệm tròn cho mèo (trái) + 2 ổ chữ nhật cho chó (phải); kệ bao thức ăn ở vách hậu.
    for (const lx of [-2.6, -1.7, -.8]) { cyl(.34, .36, .1, M.cushion, lx, F + .05, -.6, g, 14, false); cyl(.36, .38, .06, mat('#c9763c'), lx, F + .1, -.6, g, 14, false); bedSpots.push({ kind: 'cat', p: W(g, lx, -.6), y: F + .13 }); }
    for (const lx of [1.0, 2.35]) { box(1.0, .12, .7, mat('#8e5a3a'), lx, F + .06, -.75, g, false); box(.85, .06, .55, M.cushion, lx, F + .14, -.75, g, false); bedSpots.push({ kind: 'dog', p: W(g, lx, -.75), y: F + .17 }); }
    box(1.4, .9, .45, WOOD_L, 0, F + .45, -1.15, g); for (let i = 0; i < 3; i++) box(.34, .42, .25, mat(['#d9c9a0', '#cdb98a', '#e2d3ae'][i]), -.45 + i * .45, F + 1.11, -1.15, g, false);
    // Bát ăn + máng nước trước hiên (khoảng sân lát).
    for (let i = 0; i < 6; i++) { const lx = -2.25 + i * .9, [bx, bz] = W(g, lx, 2.45); cyl(.16, .12, .08, mat(i % 2 ? '#c9d6de' : '#e5b85c', .4, { metalness: .4 }), bx, .07, bz, statics, 12, false); cyl(.12, .12, .02, mat('#8a5a32'), bx, .11, bz, statics, 10, false); bowlSpots.push(W(g, lx, 2.95)); }
    { const [tx, tz] = W(g, 3.0, 2.7); box(.9, .25, .35, M.stone, tx, .125, tz); box(.8, .02, .25, M.water, tx, .25, tz, statics, false); addCircle(tx, tz, .4); }
    camCircles.push({ x, z, r: 2.8 }); }
  // Ba chuồng chó (mái đôi, cửa vòm) phía đông sân.
  const kennelSpots = [];
  for (const r of [.675, .7, .725]) { const off = 15.9, ry = towardRiver(r, off), [x, z] = NB(r, off), g = grp(x, 0, z, ry), C = mat(qp(['#c98d55', '#b77a45', '#d39b62']), .8);
    box(1.1, .08, 1.15, M.woodDark, 0, .04, 0, g); box(.96, .7, 1.0, C, 0, .43, 0, g);
    for (const s of [-1, 1]) { const rf = box(.66, .06, 1.16, M.roofSolid, s * .27, .93, 0, g); rf.rotation.z = -s * .62; }
    const d = new THREE.Mesh(new THREE.CircleGeometry(.24, 14, 0, Math.PI), mat('#2a1a10', .95)); d.position.set(0, .14, .505); g.add(d); box(.36, .14, .01, mat('#2a1a10', .95), 0, .14, .503, g, false);
    addCircle(x, z, .62); kennelSpots.push(W(g, 0, .95)); }
  // Tháp mèo (cột bọc thừng, 3 tầng, ổ tròn trên cùng).
  const towerTop = [];
  { const [x, z] = NB(.49, 16.2), g = grp(x, 0, z, 0); box(.9, .08, .9, WOOD_L, 0, .04, 0, g); cyl(.1, .1, 1.75, mat('#cdb48a', .95), 0, .9, 0, g, 8);
    for (const [y, dx] of [[.55, .18], [1.1, -.16], [1.65, .05]]) { cyl(.36, .36, .06, WOOD_L, dx, y, 0, g, 14); cyl(.3, .3, .03, mat('#d7c3a0', .95), dx, y + .045, 0, g, 14, false); }
    cyl(.32, .3, .14, mat('#c9763c'), .05, 1.75, 0, g, 14); towerTop.push({ p: [x + .05, z], y: 1.83 }, { p: [x + .18, z], y: .62 }); addCircle(x, z, .45); }
  // Chuồng bồ câu trên cột + sào đậu — góc đông gần sông (không che mặt tiền nhà Mái ấm khi nhìn từ thuyền).
  const LOFT = (([x, z]) => ({ x, z }))(NB(.705, 10.4)), loftPerch = [];
  { const { x, z } = LOFT, g = grp(x, 0, z, towardRiver(.705, 10.4));
    cyl(.07, .09, 2.5, M.wood, 0, 1.25, 0, g, 8); box(1.0, .08, .8, WOOD_L, 0, 2.52, 0, g); box(.9, .55, .7, M.plaster, 0, 2.83, 0, g);
    for (const lx of [-.25, .25]) { const h = new THREE.Mesh(new THREE.CircleGeometry(.09, 12), mat('#2a1a10', .95)); h.position.set(lx, 2.86, .355); g.add(h); }
    const rf = new THREE.Mesh(new THREE.ConeGeometry(.78, .5, 4), M.roofSolid); rf.position.set(0, 3.36, 0); rf.rotation.y = Math.PI / 4; rf.castShadow = true; g.add(rf);
    box(1.3, .04, .04, M.woodDark, 0, 2.2, .3, g, false); addCircle(x, z, .18);
    loftPerch.push({ p: W(g, -.25, .3), y: 2.24 }, { p: W(g, .3, .3), y: 2.24 }, { p: W(g, 0, 0), y: 3.62 }); }
  // Hồ rùa nông, bờ đá, đá nghỉ phơi nắng.
  const POND = (([x, z]) => ({ x, z, rx: 1.65, rz: 1.15 }))(NB(.515, 10.6));
  { const { x, z } = POND; ellipseDisc(x, z, 2.05, 1.55, .03, M.bank); ellipseDisc(x, z, 1.7, 1.2, .036, M.waterBed); ellipseDisc(x, z, 1.7, 1.2, .05, M.water, .08);
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; sph(qs(.14, .24), qs(.1, .16), qs(.14, .24), mat(qp(['#b9b19d', '#a59d8a', '#c8bfa8']), .95, { flatShading: true }), x + Math.cos(a) * 1.85, .07, z + Math.sin(a) * 1.35, statics, 0); }
    sph(.42, .14, .32, mat('#a59d8a', .95, { flatShading: true }), x + .5, .08, z - .2, statics, 0);
    for (let i = 0; i < 4; i++) { const l = sph(.2, .02, .2, mat('#5e8f4a'), x - .7 + i * .35, .06, z + .5 - (i % 2) * .5, statics, 1); l.castShadow = false; }
    addCircle(x, z, 1.55); }
  // Đồ chơi, ghế cho khách, cây bóng mát.
  { const [bx, bz] = NB(.69, 11.4); sph(.12, .12, .12, mat('#e2553f', .5), bx, .12, bz, statics, 1); const [cx, cz] = NB(.64, 10.3); sph(.11, .11, .11, mat('#ffd23f', .5), cx, .11, cz, statics, 1);
    const [tx, tz] = NB(.715, 12.6), tg = grp(tx, 0, tz, towardRiver(.715, 12.6) + Math.PI / 2), tun = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, 1.3, 14, 1, true, 0, Math.PI), mat('#4f7f8f', .7, { side: THREE.DoubleSide })); tun.rotation.z = Math.PI / 2; tun.position.y = .02; tg.add(tun);
    const [lx, lz] = NB(.66, 9.6), log = cyl(.16, .18, 1.3, TRUNK, lx, .16, lz, statics, 8); log.rotation.z = Math.PI / 2; log.rotation.y = towardRiver(.66, 9.6); addCircle(lx, lz, .5);
    const bgp = at(.478, 12.2, towardRiver(.478, 12.2) + Math.PI / 2); box(1.4, .08, .4, WOOD_W, 0, .45, 0, bgp); for (const sx of [-.55, .55]) box(.08, .42, .36, M.woodDark, sx, .21, 0, bgp, false); const [gx, gz] = NB(.478, 12.2); addCircle(gx, gz, .5);
    for (const [r, o, s] of [[.53, 17.6, .9], [.737, 17.4, .75], [.505, 9.4, .7]]) { const [x, z] = NB(r, o); greenTree(x, z, s); }
    for (let i = 0; i < 40; i++) { const r = qs(.47, .735), o = qr() < .5 ? qs(8.7, 9.2) : qs(17.6, 18.1), [x, z] = NB(r, o); heads.push({ x, y: .16, z, s: qs(.06, .09), c: qp(['#ffffff', '#ffd23f', '#f7a8c4']) }); } }

  // ------------------------- VƯỜN THÚ BÌNH AN (13/11) — mở rộng Mái ấm về phía đông, đón khách từ cầu đông bắc -------------------------
  // Khu nhận nuôi · chăm sóc (js/pets.js) trong NB_ZOO: cổng hoa ở chân cầu đông bắc (rel .875), lối vòng (off ~15.2) nối cổng đông Mái ấm,
  // Nhà Chăm Sóc · Nhận Nuôi (NB_ZOO_HOUSE, sàn .18) ở phía sau, 4 góc: mèo (tây, gần sông) · chó (tây, phía sau) · bồ câu (đông, phía sau)
  // · rùa (đông, gần sông). Cảnh quan: cây hoa viền sau và mép đông, hàng rào cây xanh, thảm hoa ven sông, bồn hoa, đèn đá, ghế đá ngắm sông;
  // dải cây hoa + rào cây xanh phía sau Mái ấm (NB_ZOO_BELT). Các bé thường trú (PetActor) do index.html thả theo zoo.corners.
  const Z = NB_ZOO, zoo = { corners: {}, perch: [], signs: [] };
  {
    const sign = (rel, off, txt) => { const ry = towardRiver(rel, off), [x, z] = NB(rel, off), g = grp(x, 0, z, ry); cyl(.06, .07, 1.25, WOOD, 0, .62, 0, g, 6);
      plaque([txt], 1.0, .32, x + Math.sin(ry) * .05, 1.12, z + Math.cos(ry) * .05, ry, statics, { big: 120 }); addCircle(x, z, .12); };
    const bowl = (x, z, c) => { cyl(.14, .1, .07, mat('#c9d6de', .4, { metalness: .4 }), x, .06, z, statics, 12, false); cyl(.11, .11, .02, mat(c, .9), x, .095, z, statics, 10, false); };
    strip(riverPoint, Z.o0, Z.o1, .027, mat('#a8c677', 1), 40, .25, [TH(Z.r0), TH(Z.r1)]);
    // Lối đi
    strip(riverPoint, 9.8, 19.2, .037, PATH, 6, .33, [TH(.866), TH(.884)]);
    strip(riverPoint, 14.6, 15.8, .038, PATH, 40, .33, [TH(.75), TH(.985)]);
    for (const o of [14.5, 15.9]) strip(riverPoint, o - .06, o + .06, .046, EDGE, 40, .25, [TH(.757), TH(.985)]);
    for (const r of [.805, .945]) strip(riverPoint, 11.7, 18.6, .037, PATH, 5, .33, [TH(r - .009), TH(r + .009)]);
    flowerArch(.875, 10.9, 1.35, towardRiver(.875, 10.9), ['VƯỜN THÚ BÌNH AN'], ['#ffd23f', '#f7a8c4', '#ffffff', '#ff9a3c']);
    // Nhà Chăm Sóc · Nhận Nuôi: sàn gỗ, vách hậu trát, hai vách hông thấp (thoáng), quầy, bao thức ăn, bảng nhận nuôi, mái ngói.
    { const ry = towardRiver(.875, 20.4), [x, z] = NB(.875, 20.4), g = grp(x, 0, z, ry), F = .18;
      box(6.4, F, 3.0, M.floorWood, 0, F / 2, 0, g); box(6.6, .08, 3.2, M.stoneDark, 0, .04, 0, g, false);
      box(6.4, 1.75, .12, M.plaster, 0, F + .87, -1.45, g); for (const sx of [-3.15, 3.15]) box(.12, .9, 3.0, WOOD_L, sx, F + .45, 0, g);
      for (const px of [-3.1, -1.05, 1.05, 3.1]) for (const pz of [-1.4, 1.4]) { cyl(.09, .1, 2.0, M.wood, px, F + 1.0, pz, g, 8); if (pz > 0) { const [wx, wz] = W(g, px, pz); addCircle(wx, wz, .12); } }
      for (const pz of [-1.4, 1.4]) box(6.4, .16, .16, M.woodDark, 0, F + 2.0, pz, g);
      for (let i = 0; i <= 12; i++) { const [wx, wz] = W(g, -3.15 + i * 6.3 / 12, -1.45); addCircle(wx, wz, .1); }
      for (const sx of [-3.15, 3.15]) for (let i = 0; i <= 5; i++) { const [wx, wz] = W(g, sx, -1.45 + i * 2.85 / 5); addCircle(wx, wz, .1); }
      hipRoof(g, { bx0: -3.7, bx1: 3.7, bz0: -2.0, bz1: 2.05, y: F + 2.05, tx0: -2.0, tx1: 2.0, tz0: 0, tz1: 0, h: 1.1, curl: .32, sag: .1, horn: false, m: M.roof, trim: M.ridge });
      box(2.6, .9, .5, WOOD_W, 0, F + .45, .55, g); box(2.8, .07, .62, M.woodDark, 0, F + .93, .55, g); for (const lx of [-.9, .9]) { const [wx, wz] = W(g, lx, .55); addCircle(wx, wz, .3); }
      for (let i = 0; i < 4; i++) box(.36, .46, .28, mat(['#d9c9a0', '#cdb98a', '#e2d3ae', '#d4bf93'][i]), -2.6 + (i % 2) * .4, F + .23 + Math.floor(i / 2) * .46, -1.05, g, false);
      for (let i = 0; i < 3; i++) { const [bx, bz] = W(g, 1.9 + i * .35, -1.0); bowl(bx, bz, ['#b0724a', '#e9d48a', '#7fae5a'][i]); }
      { const [px, pz] = W(g, 0, -1.37); plaque(['NHẬN NUÔI · CHĂM SÓC', 'Mèo · Chó · Bồ câu · Rùa'], 2.6, .9, px, F + 1.35, pz, ry, statics, { big: 86, small: 62 }); }
      { const [px, pz] = W(g, 0, 1.5); plaque(['NHÀ CHĂM SÓC'], 2.0, .38, px, F + 1.72, pz, ry, statics, { big: 88 }); }
      sph(.15, .19, .15, M.lantern, ...W(g, 2.4, 1.4).flatMap((v, i) => i ? [v] : [v, F + 1.65]), statics, 1);
      camCircles.push({ x, z, r: 2.8 }); zoo.house = { x, z, ry }; }
    // Góc mèo: giỏ nệm, trụ cào 3 tầng, bát ăn / nước
    { const ry = towardRiver(.805, 10.4), [x, z] = NB(.805, 10.4), g = grp(x, 0, z, ry);
      const t = new THREE.Mesh(new THREE.TorusGeometry(.38, .09, 6, 18), mat('#b98a52', .85)); t.rotation.x = Math.PI / 2; t.position.set(-.8, .12, -.3); g.add(t);
      cyl(.34, .34, .06, mat('#e9a7b8', .85), -.8, .08, -.3, g, 16, false);
      cyl(.07, .07, 1.5, mat('#cdb48a', .95), .9, .75, -.5, g, 8); for (const [y, dx] of [[.5, .15], [1.0, -.12], [1.5, .04]]) cyl(.3, .3, .05, WOOD_L, .9 + dx, y, -.5, g, 14);
      { const [wx, wz] = W(g, .9, -.5); addCircle(wx, wz, .35); }
      for (const [lx, c] of [[-.1, '#b0724a'], [.2, '#7fb6d8']]) { const [bx, bz] = W(g, lx, .5); bowl(bx, bz, c); }
      sign(.785, 12.2, 'GÓC MÈO'); zoo.corners.meo = { x, z, ry, r: .8 }; }
    // Góc chó: nhà nghỉ mái đôi cửa vòm, thảm nằm, bóng, rào thấp phía sau
    { const ry = towardRiver(.805, 19.8), [x, z] = NB(.805, 19.8), g = grp(x, 0, z, ry);
      box(1.1, .08, 1.1, M.woodDark, .7, .04, -.9, g); box(1.0, .72, .95, mat('#c08a54', .8), .7, .44, -.9, g);
      for (const s of [-1, 1]) { const rf = box(.68, .06, 1.12, M.roofSolid, .7 + s * .28, .96, -.9, g); rf.rotation.z = -s * .62; }
      const d = new THREE.Mesh(new THREE.CircleGeometry(.25, 14, 0, Math.PI), mat('#2a1a10', .95)); d.position.set(.7, .14, -.42); g.add(d); box(.38, .14, .01, mat('#2a1a10', .95), .7, .14, -.422, g, false);
      { const [wx, wz] = W(g, .7, -.9); addCircle(wx, wz, .62); }
      box(1.0, .02, .65, mat('#9b4b3a', .95), -.8, .04, -.5, g, false); { const [bx, bz] = W(g, -.2, .6); sph(.09, .09, .09, mat('#d9534f', .6), bx, .09, bz, statics, 1); }
      for (const [lx, c] of [[-.9, '#b0724a'], [-.6, '#7fb6d8']]) { const [bx, bz] = W(g, lx, .45); bowl(bx, bz, c); }
      sign(.785, 17.4, 'GÓC CHÓ'); zoo.corners.cho = { x, z, ry, r: .9 }; }
    // Giàn đậu bồ câu + chuồng trên cột + khay hạt
    { const ry = towardRiver(.945, 19.8), [x, z] = NB(.945, 19.8), g = grp(x, 0, z, ry);
      for (const s of [-1, 1]) { cyl(.045, .05, 1.65, M.woodDark, s * .8, .82, -.3, g, 6); const [wx, wz] = W(g, s * .8, -.3); addCircle(wx, wz, .1); }
      for (const y of [1.1, 1.55]) { const r = cyl(.025, .025, 1.65, WOOD_L, 0, y, -.3, g, 6); r.rotation.z = Math.PI / 2; }
      cyl(.07, .09, 2.4, M.wood, 0, 1.2, -1.2, g, 8); box(.95, .08, .75, WOOD_L, 0, 2.42, -1.2, g); box(.85, .5, .65, M.plaster, 0, 2.71, -1.2, g);
      for (const lx of [-.22, .22]) { const h = new THREE.Mesh(new THREE.CircleGeometry(.08, 12), mat('#2a1a10', .95)); h.position.set(lx, 2.74, -.87); g.add(h); }
      const rf = new THREE.Mesh(new THREE.ConeGeometry(.72, .46, 4), M.roofSolid); rf.position.set(0, 3.19, -1.2); rf.rotation.y = Math.PI / 4; rf.castShadow = true; g.add(rf);
      { const [wx, wz] = W(g, 0, -1.2); addCircle(wx, wz, .18); }
      box(.7, .05, .4, WOOD_L, 0, .05, .55, g, false); box(.62, .02, .32, mat('#e9d48a', .95), 0, .085, .55, g, false);
      zoo.perch.push({ p: W(g, -.35, -.3), y: 1.575, ry }, { p: W(g, .4, -.3), y: 1.125, ry: ry + Math.PI });
      sign(.965, 17.4, 'BỒ CÂU'); zoo.corners.bocau = { x, z, ry, r: .7, tray: W(g, 0, .55) }; }
    // Hồ rùa nông: bờ đá, nước nông, đá phơi nắng, lá súng, cây thủy sinh
    { const ry = towardRiver(.945, 10.4), [x, z] = NB(.945, 10.4), g = grp(x, 0, z, ry);
      ellipseDisc(x, z, 1.95, 1.45, .03, M.bank); ellipseDisc(x, z, 1.6, 1.1, .036, M.waterBed); ellipseDisc(x, z, 1.6, 1.1, .05, M.water, .08);
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; sph(qs(.14, .22), qs(.1, .15), qs(.14, .22), mat(qp(['#b9b19d', '#a59d8a', '#c8bfa8']), .95, { flatShading: true }), x + Math.cos(a) * 1.75, .07, z + Math.sin(a) * 1.25, statics, 0); }
      const bank = W(g, -1.45, .9); box(.7, .1, .45, M.stoneLight, bank[0], .05, bank[1]);
      for (let i = 0; i < 4; i++) { const l = sph(.18, .02, .18, mat('#5e8f4a'), x - .5 + i * .3, .06, z + .3 - (i % 2) * .45, statics, 1); l.castShadow = false; }
      for (const [dx, dz] of [[1.3, -.6], [1.45, -.3], [1.2, -.85]]) { const [px, pz] = W(g, dx, dz); cyl(.012, .012, .42, mat('#6f9a4a'), px, .22, pz, statics, 4, false); sph(.05, .1, .05, mat('#7fae5a'), px, .45, pz, statics, 0); }
      addCircle(x, z, 1.5); sign(.965, 12.2, 'HỒ RÙA'); zoo.corners.rua = { x, z, ry, r: .5, bank }; }
    // Cảnh quan: cây hoa viền sau (chừa sau Nhà Chăm Sóc) và mép đông; rào cây xanh; thảm hoa ven sông; bồn hoa; đèn đá; ghế đá.
    [[.768, 'dao'], [.8, 'mai'], [.948, 'banglang'], [.982, 'phuong']].forEach(([r, k], i) => { const [x, z] = NB(r, 22.9 + (i % 2) * .4); blossomTree(x, z, k, .95); });
    [[9.0, 'mai'], [12.6, 'dao'], [16.4, 'banglang'], [20.0, 'mai']].forEach(([o, k]) => { const [x, z] = NB(.997, o); blossomTree(x, z, k, .9); });
    for (const [a, b] of [[.758, .835], [.915, .99]]) { const n = Math.floor(arcLen(22.0, a, b) / .7); for (let i = 0; i <= n; i++) { const [x, z] = NB(a + (b - a) * i / n, 22.0); sph(.42, .36, .42, mat(qp(LEAF)), x, .28, z, statics, 0); if (i % 3 === 1) sph(.11, .09, .11, mat(qp(['#ffffff', '#f7a8c4', '#ffd23f'])), x, .6, z, statics, 0); } }
    const RAIN = ['#e84a5f', '#ff9a3c', '#ffd23f', '#f7a8c4', '#c77dff', '#ffffff'];
    for (const [a, b] of [[.76, .855], [.895, .99]]) for (const off of [6.7, 7.3]) { const n = Math.floor(arcLen(off, a, b) / .42); for (let i = 0; i <= n; i++) { const r = a + (b - a) * i / n, [x, z] = NB(r, off); plant(x, z, [RAIN[Math.floor(r * 90) % RAIN.length]], .24, 2); } }
    for (const r of [.848, .902]) { const [x, z] = NB(r, 12.6); cyl(.75, .8, .3, M.stoneLight, x, .15, z, statics, 18); cyl(.68, .68, .04, M.soilTop, x, .31, z, statics, 18, false);
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, rr = i % 3 ? .42 : .1; plant(x + Math.cos(a) * rr, z + Math.sin(a) * rr, r < .87 ? ['#f7a8c4', '#ffffff'] : ['#ffd23f', '#ff9a3c'], .52, 2); } addCircle(x, z, .8); }
    for (const [r, o] of [[.862, 12.0], [.888, 12.0], [.862, 17.6], [.888, 17.6], [.775, 16.4], [.985, 16.4]]) { const [x, z] = NB(r, o); stoneLantern(x, z, .55); addCircle(x, z, .32); }
    for (const r of [.832, .918]) { const g = at(r, 7.9); box(1.6, .1, .42, M.stoneLight, 0, .46, 0, g); for (const sx of [-.6, .6]) box(.22, .41, .36, M.stone, sx, .2, 0, g); const [x, z] = NB(r, 7.9); addCircle(x, z, .5); }
    for (const [r, o, s] of [[.775, 9.0, .8], [.99, 7.4, .75]]) { const [x, z] = NB(r, o); greenTree(x, z, s); }
    // Khóm hoa + bụi cây tròn trên các bãi cỏ trống (mép tây / đông, hai bên trước Nhà Chăm Sóc)
    for (const [r, o, cols] of [[.78, 12.9, ['#f7a8c4', '#ffffff']], [.97, 12.9, ['#ffd23f', '#ff9a3c']], [.83, 17.6, ['#c77dff', '#ffffff']], [.92, 17.6, ['#e84a5f', '#ffd23f']]]) {
      const [x, z] = NB(r, o); sph(.55, .42, .55, mat(qp(LEAF)), x, .32, z, statics, 0); addCircle(x, z, .45);
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; plant(x + Math.cos(a) * .95, z + Math.sin(a) * .95, cols, .26, 2); } }
    butterflySpots.push(NB(.875, 13.2), NB(.82, 8.2), NB(.94, 8.2));
    zoo.station = NB(.875, 17.3); zoo.entrance = NB(.875, 9.6);
  }
  // Dải cây hoa + rào cây xanh phía sau Mái ấm (NB_ZOO_BELT): nối liền cảnh quan Mái ấm và Vườn thú.
  { const B2 = NB_ZOO_BELT, n = Math.floor(arcLen(19.3, B2.r0 + .01, B2.r1) / .7);
    for (let i = 0; i <= n; i++) { const [x, z] = NB(B2.r0 + .01 + (B2.r1 - B2.r0 - .01) * i / n, 19.3); sph(.42, .36, .42, mat(qp(LEAF)), x, .28, z, statics, 0); if (i % 4 === 2) sph(.11, .09, .11, mat(qp(['#ffffff', '#f7a8c4'])), x, .6, z, statics, 0); }
    [[.475, 'phuong'], [.515, 'dao'], [.555, 'mai'], [.6, 'banglang'], [.645, 'dao'], [.69, 'mai'], [.735, 'phuong']].forEach(([r, k], i) => { const [x, z] = NB(r, 21.4 + (i % 2) * .7); blossomTree(x, z, k, .9 + (i % 3) * .06); });
    { const m2 = Math.floor(arcLen(20.2, B2.r0 + .02, B2.r1 - .01) / .45); for (let i = 0; i <= m2; i++) { const r = B2.r0 + .02 + (B2.r1 - B2.r0 - .03) * i / m2, [x, z] = NB(r, 20.2); plant(x, z, [['#f7a8c4', '#ffffff', '#ffd23f', '#c77dff'][Math.floor(r * 60) % 4]], .24, 2); } }
    butterflySpots.push(NB(.6, 20.4)); }

  instanced(new THREE.IcosahedronGeometry(1, 0), mat('#ffffff', .8, { flatShading: true }), mounds, { scaleKey: 'grass' });
  instanced(new THREE.IcosahedronGeometry(1, 0), mat('#ffffff', .7), heads);

  // ------------------------- CHƯỚNG NGẠI CHO THÚ -------------------------
  const obst = [{ x: POND.x, z: POND.z, r: 2.0, pond: true }, { x: LOFT.x, z: LOFT.z, r: .35 }, ...kennelSpots.map((_, i) => { const [x, z] = NB([.675, .7, .725][i], 15.9); return { x, z, r: .72 }; }),
    { x: NB(.49, 16.2)[0], z: NB(.49, 16.2)[1], r: .55 }, { x: NB(.66, 9.6)[0], z: NB(.66, 9.6)[1], r: .75 }, { x: NB(.478, 12.2)[0], z: NB(.478, 12.2)[1], r: .8 },
    ...[[.53, 17.6], [.737, 17.4], [.505, 9.4]].map(([r, o]) => { const [x, z] = NB(r, o); return { x, z, r: .45 }; }), (() => { const [tx, tz] = NB(.6, 16.65); return null; })()].filter(Boolean);
  const inHouse = (x, z) => inNB(NB_HOUSE, x, z, .35);
  const inYard = (x, z) => inNB(IN, x, z);
  const free = (x, z, sp, ignoreHouse = false) => inYard(x, z) && (ignoreHouse || !inHouse(x, z)) && obst.every(o => (sp === 'turtle' && o.pond) || Math.hypot(x - o.x, z - o.z) > o.r);

  return {
    stations: [{ id: 'nbpets', name: '🐾 Mái Ấm Thú Cưng', x: NB(.49, 14.1)[0], z: NB(.49, 14.1)[1], r: 3.4 }, { id: 'nbflowers', name: '🌸 Vườn Hoa An Lạc', x: NB(-.29, 9.85)[0], z: NB(-.29, 9.85)[1], r: 2.6 }],
    teleports: (() => { const yawTo = (rel, off, dir) => { const [a, b] = NB(rel, off), [c, d] = dir === 'river' ? NB(rel, off - 1) : NB(rel + .02, off); return Math.atan2(-(c - a), -(d - b)); };
      return [['🌉 Bờ bắc (qua cầu sau Chính điện)', ...NB(0, 13.1), yawTo(0, 13.1, 'river') + Math.PI], ['🌸 Vườn hoa An Lạc', ...NB(-.29, 14.1), yawTo(-.29, 14.1, 'river')], ['🐾 Mái ấm thú cưng', ...NB(.47, 14.1), yawTo(.47, 14.1, 'east')]]; })(),
    world: { POND, LOFT, IN, bedSpots, bowlSpots, kennelSpots, towerTop, loftPerch, butterflySpots, free, inYard, inHouse },
    zoo,
  };
}

// =====================================================================
// THÚ CƯNG + BƯỚM (động) — gọi sau khi đã có scene, camera, player. update(dt, now) gọi mỗi khung hình.
// =====================================================================
// photo: chân dung riêng (assets/mai-am/*.webp — thu nhỏ 384 px từ bộ 15 PNG gốc ở art/thu-rieng/, manifest.json đi kèm).
// Ghép ảnh theo tên khi trùng (Mực, Vàng, Bông, Mướp, Tam Thể, Mun, Bạc), còn lại theo loài + màu lông: Ki → ảnh "Nâu", Lu → "Đốm",
// mèo "Sữa" cũ đổi tên thành Cam theo ảnh (13/11, anh duyệt), Hòa / Bình / An → bồ câu Lam / Hồng / Vàng, Thọ / Lành → rùa Sen / Nâu.
// Tên + câu chuyện giữ nguyên; màu mô hình 3D (c, scarf/collar, ring, eye) chỉnh theo ảnh để bạn ngoài sân giống chân dung.
export const PET_LIST = [
  { id: 'muc', name: 'Mực', sp: 'dog', c: { a: '#2b2622', b: '#2b2622', c: '#f2ece2' }, scarf: '#3f7f73', photo: 'cho-muc.webp', look: 'đen trắng, mõm và chân trắng', story: 'Lạc chủ ở bến xe, theo bác bảo vệ về chùa một chiều mưa. Mê chạy theo quả bóng đỏ.' },
  { id: 'vang', name: 'Vàng', sp: 'dog', c: { a: '#d9a35c', b: '#c58a45', c: '#f6e7cc' }, scarf: '#3f8a7a', photo: 'cho-vang.webp', look: 'vàng kem, tai cụp', story: 'Được các chú thợ thấy nằm dưới gầm cầu khi còn nhỏ xíu. Hiền, hay nằm phơi nắng.' },
  { id: 'bong', name: 'Bông', sp: 'dog', c: { a: '#f4ead8', b: '#d9a768', c: '#fffaf0' }, scarf: '#e07b6a', photo: 'cho-bong.webp', look: 'trắng kem, lông bông', story: 'Bị bỏ lại bên đường ra sân bay. Giờ là bạn dẫn khách quen đi dạo quanh sân.' },
  { id: 'ki', name: 'Ki', sp: 'dog', c: { a: '#8a4a2a', b: '#6e3a22', c: '#f2e2cc' }, scarf: '#b8473c', photo: 'cho-nau.webp', look: 'nâu hạt dẻ, ngực kem', story: 'Bị thương ở chân sau, được chữa lành ở Mái ấm. Bây giờ chạy nhanh nhất đàn.' },
  { id: 'lu', name: 'Lu', sp: 'dog', c: { a: '#f2ece2', b: '#5a3a2a', c: '#ffffff' }, scarf: '#4f7a4a', photo: 'cho-dom.webp', look: 'trắng, đốm nâu đậm', story: 'Lớn tuổi nhất Mái ấm, thích ngồi gần cổng đón khách.' },
  { id: 'muop', name: 'Mướp', sp: 'cat', c: { a: '#8a7f74', b: '#4a403a', c: '#f2ebe2' }, collar: '#3f8a7a', eye: '#8a9a3a', photo: 'meo-muop.webp', look: 'mướp xám nâu có sọc', story: 'Theo đoàn khách hành hương vào chùa rồi ở lại luôn.' },
  { id: 'tamthe', name: 'Tam Thể', sp: 'cat', c: { a: '#fbf6ee', b: '#e1923e', c: '#3a3330' }, collar: '#e07b8a', photo: 'meo-tam-the.webp', look: 'lông kem, cam và xám đậm', story: 'Bị bỏ trong thùng giấy trước cổng tam quan. Thích ngủ trên đỉnh tháp mèo.' },
  { id: 'mun', name: 'Mun', sp: 'cat', c: { a: '#24211f', b: '#24211f', c: '#24211f' }, chest: '#f4efe8', collar: '#7a3a5a', eye: '#e8c547', photo: 'meo-mun.webp', look: 'đen, ngực và đầu chân trắng', story: 'Mắt vàng lấp lánh, nhút nhát với người lạ nhưng rất quấn người quen.' },
  { id: 'bac', name: 'Bạc', sp: 'cat', c: { a: '#a3a8ad', b: '#6f757b', c: '#eef0f2' }, collar: '#3f8a7a', eye: '#7fa6c8', photo: 'meo-bac.webp', look: 'mướp bạc, mắt xanh xám', story: 'Được nhặt về từ bãi đỗ xe điện, rất thích được gãi cằm.' },
  { id: 'cam', name: 'Cam', sp: 'cat', c: { a: '#e8913f', b: '#c46f2a', c: '#fbf1e2' }, collar: '#d4554a', eye: '#c8902a', photo: 'meo-cam.webp', look: 'vàng cam có sọc', story: 'Nhỏ nhất Mái ấm, hay nằm sát các bạn chó cho ấm.' },
  { id: 'hoa', name: 'Hòa', sp: 'dove', c: { a: '#fbfbf8', b: '#d9dde0', c: '#f2a7a0' }, ring: '#9fd0e6', photo: 'bo-cau-lam.webp', look: 'lông trắng, vòng chân xanh nhạt', story: 'Vướng dây diều gãy cánh, nay đã bay lại được nhưng vẫn ở lại với Mái ấm.' },
  { id: 'binh', name: 'Bình', sp: 'dove', c: { a: '#f7f5ee', b: '#d6d9dc', c: '#f2a7a0' }, ring: '#f2b8c6', photo: 'bo-cau-hong.webp', look: 'lông trắng ngà, vòng chân hồng', story: 'Thích đậu trên mái chuồng ngắm thuyền đi qua.' },
  { id: 'an', name: 'An', sp: 'dove', c: { a: '#ffffff', b: '#c9ced3', c: '#f2a7a0' }, ring: '#f0d27a', photo: 'bo-cau-vang.webp', look: 'lông trắng, cánh xám nhẹ, vòng chân vàng', story: 'Hay xuống sân mổ hạt cùng các bạn mèo mà chẳng sợ.' },
  { id: 'tho', name: 'Thọ', sp: 'turtle', c: { a: '#a6a050', b: '#7fb04a', c: '#e8d79a' }, photo: 'rua-sen.webp', look: 'rùa nước xanh lá, mai vàng xanh', story: 'Rùa phóng sinh lạc khỏi hồ lớn, được đưa về hồ nhỏ an toàn hơn.' },
  { id: 'lanh', name: 'Lành', sp: 'turtle', c: { a: '#8a6a3a', b: '#8a9a52', c: '#d8c28a' }, photo: 'rua-nau.webp', look: 'rùa nước xanh ô-liu, mai nâu vàng', story: 'Chậm rãi và bình thản, thích phơi nắng trên tảng đá giữa hồ.' },
];
const SP_LABEL = { dog: 'Chó', cat: 'Mèo', dove: 'Bồ câu', turtle: 'Rùa' }, SP_ICON = { dog: '🐶', cat: '🐱', dove: '🕊️', turtle: '🐢' };
const SPEED = { dog: 1.15, cat: .7, dove: .45, turtle: .13 };

export function createPets(ctx) {
  const { THREE, scene, mat, NB, world, getLamp, getCamera, getPlayer, toast, showModal, closeModal, esc, inNB, NB_PETS } = ctx;
  const W = world, rnd = (a, b) => a + Math.random() * (b - a);
  const m = (c, r = .85) => mat(c, r);
  function S(g, rx, ry, rz, mt, x, y, z, det = 1) { const o = new THREE.Mesh(new THREE.IcosahedronGeometry(1, det), mt); o.scale.set(rx, ry, rz); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; }
  function C(g, rt, rb, h, mt, x, y, z, seg = 7) { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mt); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; }
  function leg(g, x, y, z, len, r, mt) { const p = new THREE.Group(); p.position.set(x, y, z); g.add(p); const c = C(p, r, r * .85, len, mt, 0, -len / 2, 0, 6); c.castShadow = false; return p; }
  const eye = (g, x, y, z, s = .022, col = '#1a1410') => { const e = S(g, s, s, s, m(col, .3), x, y, z, 1); e.castShadow = false; return e; };
  const PINK = m('#e8828f', .6);
  // Lưỡi (chó: liếm mũi; mèo: liếm chân) — ẩn, chỉ hiện trong hoạt ảnh phản ứng.
  const tongue = (head, x, y, z, s) => { const t = S(head, s, s * .35, s * 1.3, PINK, x, y, z, 1); t.castShadow = false; t.visible = false; return t; };

  function makeDog(p) {
    const g = new THREE.Group(), A = m(p.c.a), B = m(p.c.b), Cc = m(p.c.c), body = new THREE.Group(); g.add(body);
    S(body, .16, .15, .27, A, 0, .32, 0); S(body, .11, .1, .14, B, .07, .38, -.06); S(body, .11, .09, .18, Cc, 0, .26, .02);
    const head = new THREE.Group(); head.position.set(0, .48, .24); body.add(head);
    S(head, .14, .13, .13, A, 0, 0, 0); S(head, .07, .06, .08, Cc, 0, -.04, .11); S(head, .028, .022, .02, m('#1a1410', .3), 0, -.02, .19);
    const eyes = [eye(head, -.055, .03, .11), eye(head, .055, .03, .11)];
    for (const s of [-1, 1]) { const e = S(head, .045, .09, .025, B, s * .12, -.01, -.01); e.rotation.z = s * .35; }
    const sc = new THREE.Mesh(new THREE.ConeGeometry(.1, .14, 3), m(p.scarf, .8)); sc.position.set(0, .38, .2); sc.rotation.x = Math.PI; sc.scale.set(1.2, 1, .45); body.add(sc);
    const legs = [[-.08, .2], [.08, .2], [-.08, -.17], [.08, -.17]].map(([x, z]) => leg(body, x, .26, z, .26, .035, A));
    const tail = new THREE.Group(); tail.position.set(0, .4, -.25); body.add(tail); const t = new THREE.Mesh(new THREE.ConeGeometry(.04, .2, 6), A); t.position.y = .09; t.rotation.x = -.5; tail.add(t);
    return { g, body, head, legs, tail, eyes, tongue: tongue(head, 0, -.075, .15, .03), h: .5 };
  }
  function makeCat(p) {
    const g = new THREE.Group(), A = m(p.c.a), B = m(p.c.b), Cc = m(p.c.c), body = new THREE.Group(); g.add(body);
    S(body, .11, .1, .2, A, 0, .22, 0); if (p.c.b !== p.c.a) { S(body, .07, .06, .08, B, .05, .28, -.06); S(body, .05, .05, .06, Cc, -.05, .27, .06); }
    if (p.chest) { S(body, .07, .075, .06, m(p.chest), 0, .25, .15); for (const x of [-.055, .055]) S(body, .03, .02, .035, m(p.chest), x, .012, .13, 0); } // ngực + đầu chân trắng (Mun)
    const head = new THREE.Group(); head.position.set(0, .34, .17); body.add(head);
    S(head, .1, .09, .09, A, 0, 0, 0); S(head, .045, .035, .03, m(p.c.a === '#24211f' ? '#2f2b28' : '#fbf6ee'), 0, -.03, .075);
    const eyes = [eye(head, -.04, .015, .075, .018, p.eye || '#3f5a2a'), eye(head, .04, .015, .075, .018, p.eye || '#3f5a2a')];
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(.04, .08, 4), s < 0 && p.c.b !== p.c.a ? B : A); e.position.set(s * .055, .085, -.01); e.rotation.z = -s * .25; head.add(e); }
    const col = C(body, .07, .075, .025, m(p.collar, .6), 0, .3, .13, 10); col.rotation.x = .5; col.castShadow = false;
    const legs = [[-.055, .13], [.055, .13], [-.055, -.12], [.055, -.12]].map(([x, z]) => leg(body, x, .17, z, .17, .025, A));
    const tail = new THREE.Group(); tail.position.set(0, .26, -.19); body.add(tail); const t = C(tail, .022, .028, .26, p.c.b !== p.c.a ? B : A, 0, .12, -.03, 6); t.rotation.x = -.35;
    return { g, body, head, legs, tail, eyes, tongue: tongue(head, 0, -.05, .085, .018), h: .36 };
  }
  function makeDove(p) {
    const g = new THREE.Group(), A = m(p.c.a, .7), B = m(p.c.b, .7), body = new THREE.Group(); g.add(body);
    S(body, .07, .07, .1, A, 0, .12, 0);
    const head = new THREE.Group(); head.position.set(0, .19, .07); body.add(head); S(head, .045, .045, .045, A, 0, 0, 0);
    const bk = new THREE.Mesh(new THREE.ConeGeometry(.012, .035, 5), m('#e3b3a8', .5)); bk.position.set(0, -.005, .05); bk.rotation.x = Math.PI / 2; head.add(bk);
    const eyes = [eye(head, -.025, .01, .03, .009), eye(head, .025, .01, .03, .009)];
    const wings = [-1, 1].map(s => { const w = new THREE.Group(); w.position.set(s * .05, .15, 0); body.add(w); S(w, .055, .016, .085, B, s * .045, 0, -.02); return w; });
    const tl = new THREE.Mesh(new THREE.BoxGeometry(.07, .012, .07), B); tl.position.set(0, .12, -.12); body.add(tl);
    const legs = [-.02, .02].map(x => leg(body, x, .06, 0, .06, .008, m(p.c.c, .6)));
    if (p.ring) { const r = new THREE.Mesh(new THREE.TorusGeometry(.011, .004, 5, 10), m(p.ring, .5)); r.rotation.x = Math.PI / 2; r.position.y = -.035; legs[0].add(r); } // vòng chân theo ảnh
    return { g, body, head, legs, wings, eyes, tail: null, h: .24 };
  }
  function makeTurtle(p) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const sh = S(body, .19, .1, .23, m(p.c.a, .7), 0, .1, 0, 1); S(body, .17, .03, .2, m(p.c.c, .8), 0, .05, 0);
    for (const [x, z] of [[0, 0], [.07, .07], [-.07, .07], [.07, -.08], [-.07, -.08]]) S(body, .045, .02, .045, m('#5a4a2a', .8), x, .19, z, 0);
    const head = new THREE.Group(); head.position.set(0, .1, .24); body.add(head); S(head, .055, .05, .07, m(p.c.b, .8), 0, 0, .02); const eyes = [eye(head, -.03, .015, .06, .01), eye(head, .03, .015, .06, .01)];
    const legs = [[-.14, .13], [.14, .13], [-.14, -.12], [.14, -.12]].map(([x, z]) => { const l = new THREE.Group(); l.position.set(x, .05, z); body.add(l); S(l, .05, .03, .06, m(p.c.b, .8), 0, 0, 0); return l; });
    return { g, body, head, legs, eyes, tail: null, h: .22, shell: sh };
  }
  const MAKE = { dog: makeDog, cat: makeCat, dove: makeDove, turtle: makeTurtle };
  const root = new THREE.Group(); scene.add(root);

  // Điểm trong sân: chọn ngẫu nhiên theo loài (chó nửa đông, mèo nửa tây, chim quanh chuồng, rùa trong hồ).
  const polarPick = (r0, r1, o0, o1) => NB(rnd(r0, r1), rnd(o0, o1));
  function pickTarget(pet) {
    for (let k = 0; k < 24; k++) {
      let x, z;
      if (pet.sp === 'turtle') { const a = rnd(0, Math.PI * 2), r = Math.sqrt(Math.random()) * .85; x = W.POND.x + Math.cos(a) * W.POND.rx * r; z = W.POND.z + Math.sin(a) * W.POND.rz * r; return [x, z]; }
      if (pet.sp === 'dove') { const a = rnd(0, Math.PI * 2), r = rnd(.6, 3.2); x = W.LOFT.x + Math.cos(a) * r; z = W.LOFT.z + Math.sin(a) * r; }
      else if (pet.sp === 'dog') [x, z] = Math.random() < .75 ? polarPick(.56, .73, 9.2, 15.0) : polarPick(.47, .73, 9.2, 15.0);
      else [x, z] = Math.random() < .7 ? polarPick(.47, .6, 9.4, 17.6) : polarPick(.47, .7, 9.4, 15);
      if (W.free(x, z, pet.sp)) return [x, z];
    }
    return [pet.x, pet.z];
  }
  const pets = PET_LIST.map((p, i) => {
    const mdl = MAKE[p.sp](p); root.add(mdl.g);
    const pet = { ...p, ...mdl, x: 0, z: 0, y: 0, yaw: rnd(0, 6.28), st: 'idle', t: rnd(.5, 3), tx: 0, tz: 0, ph: rnd(0, 6), wag: 0, sleepSpot: null, act: null, cool: 0, flyT: 0, from: null, to: null };
    [pet.x, pet.z] = pickTarget(pet); pet.tx = pet.x; pet.tz = pet.z;
    return pet;
  });
  // Chỗ ngủ ban đêm cho từng bạn.
  { const dogBeds = [...W.bedSpots.filter(b => b.kind === 'dog'), ...W.kennelSpots.map(p => ({ p, y: 0 }))], catBeds = [...W.bedSpots.filter(b => b.kind === 'cat'), ...W.towerTop];
    let d = 0, c = 0, v = 0; for (const p of pets) {
      if (p.sp === 'dog') p.sleepSpot = dogBeds[d++ % dogBeds.length]; else if (p.sp === 'cat') p.sleepSpot = catBeds[c++ % catBeds.length];
      else if (p.sp === 'dove') p.sleepSpot = W.loftPerch[v++ % W.loftPerch.length]; else p.sleepSpot = { p: [W.POND.x + .5, W.POND.z - .2], y: .14 }; } }

  // Tim nổi lên khi được vuốt ve / cho ăn.
  const heartGeo = (() => { const s = new THREE.Shape(); s.moveTo(0, -.06); s.bezierCurveTo(-.11, .02, -.06, .1, 0, .05); s.bezierCurveTo(.06, .1, .11, .02, 0, -.06); return new THREE.ShapeGeometry(s); })();
  const heartMat = new THREE.MeshBasicMaterial({ color: '#ff5d8f', transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const hearts = [];
  function heart(x, y, z) { const h = new THREE.Mesh(heartGeo, heartMat.clone()); h.position.set(x + rnd(-.1, .1), y, z + rnd(-.1, .1)); h.userData.life = 0; scene.add(h); hearts.push(h); }

  // Bướm bay trên các luống hoa (ban ngày).
  const BN = 14, bwGeo = new THREE.PlaneGeometry(.11, .085); bwGeo.translate(.055, 0, 0); bwGeo.rotateX(-Math.PI / 2);
  const bwMat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide });
  const wingL = new THREE.InstancedMesh(bwGeo, bwMat, BN), wingR = new THREE.InstancedMesh(bwGeo, bwMat, BN);
  const bflies = Array.from({ length: BN }, (_, i) => { const s = W.butterflySpots[i % W.butterflySpots.length]; return { cx: s[0], cz: s[1], r: rnd(.8, 2.4), h: rnd(.5, 1.4), w: rnd(.25, .55) * (Math.random() < .5 ? -1 : 1), ph: rnd(0, 6.28) }; });
  { const col = new THREE.Color(), C = ['#ffd23f', '#ffffff', '#ff9a3c', '#c77dff', '#7fc8f8', '#f7a8c4']; for (let i = 0; i < BN; i++) { col.set(C[i % C.length]); wingL.setColorAt(i, col); wingR.setColorAt(i, col); } }
  for (const w of [wingL, wingR]) { w.frustumCulled = false; w.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(w); }
  const _m = new THREE.Matrix4(), _w = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);

  const center = NB(.15, 13), GARDEN_C = NB(-.27, 12);
  let near = true;
  function setState(p, st, t) { p.st = st; p.t = t; p.age = 0; }
  // prefers-reduced-motion: biên độ nhỏ hơn, bỏ thở / bẹo má (co giãn).
  const RM = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const pulse = (a, b, x) => Math.sin(Math.PI * ease(a, b, x)); // 0 → 1 → 0 trong khoảng [a, b]
  function goTo(p, x, z, st = 'walk') { p.tx = x; p.tz = z; setState(p, st, 30); }
  function update(dt, now) {
    const cam = getCamera(); if (!cam) return;
    const dPets = Math.hypot(cam.position.x - center[0], cam.position.z - center[1]), dGarden = Math.hypot(cam.position.x - GARDEN_C[0], cam.position.z - GARDEN_C[1]);
    near = dPets < 85; root.visible = near;
    const lamp = getLamp(), day = lamp < .6;
    for (const w of [wingL, wingR]) w.visible = day && dGarden < 80;
    if (wingL.visible) { const t = now * .001; bflies.forEach((b, i) => { const a = b.ph + t * b.w; _p.set(b.cx + Math.cos(a) * b.r + Math.sin(t * 1.3 + i) * .3, b.h + Math.sin(t * 2.1 + b.ph) * .25, b.cz + Math.sin(a) * b.r);
      _e.set(0, Math.atan2(-Math.sin(a) * Math.sign(b.w), Math.cos(a) * Math.sign(b.w)), 0); _q.setFromEuler(_e); _m.compose(_p, _q, _s); const f = Math.sin(t * 22 + b.ph) * .9;
      _w.makeRotationZ(f); wingL.setMatrixAt(i, _w.premultiply(_m)); _w.makeRotationZ(Math.PI - f); wingR.setMatrixAt(i, _w.premultiply(_m)); }); wingL.instanceMatrix.needsUpdate = wingR.instanceMatrix.needsUpdate = true; }
    for (let i = hearts.length - 1; i >= 0; i--) { const h = hearts[i]; h.userData.life += dt; h.position.y += dt * .6; h.lookAt(cam.position); h.material.opacity = Math.max(0, 1 - h.userData.life / 1.5); if (h.userData.life > 1.5) { scene.remove(h); h.material.dispose(); hearts.splice(i, 1); } }
    if (!near) return;
    const player = getPlayer();
    for (const p of pets) {
      p.cool = Math.max(0, p.cool - dt); p.t -= dt; p.age = (p.age || 0) + dt;
      // Đêm: về chỗ ngủ; sáng ra thức dậy.
      if (!day && p.st !== 'sleep' && p.st !== 'goSleep' && p.st !== 'fly') { const s = p.sleepSpot; if (p.sp === 'dove') startFly(p, s.p[0], s.p[1], s.y, 'sleep'); else goTo(p, s.p[0], s.p[1], 'goSleep'); }
      if (day && p.st === 'sleep') { setState(p, 'idle', rnd(.5, 2)); if (p.sp === 'dove') { const [x, z] = pickTarget(p); startFly(p, x, z, 0, 'idle'); } }
      let moving = false;
      if (p.st === 'fly') { p.flyT += dt / 1.6; const k = Math.min(1, p.flyT), f = p.from, to = p.to; p.x = f[0] + (to[0] - f[0]) * k; p.z = f[1] + (to[1] - f[1]) * k; p.y = f[2] + (to[2] - f[2]) * k + Math.sin(k * Math.PI) * 1.1; p.yaw = Math.atan2(to[0] - f[0], to[1] - f[1]);
        if (k >= 1) setState(p, p.after, p.after === 'sleep' ? 1e9 : rnd(2, 5)); }
      else if (p.st === 'walk' || p.st === 'goSleep' || p.st === 'come' || p.st === 'goEat') {
        const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz), sp = SPEED[p.sp] * (p.st === 'come' ? 1.5 : 1);
        if (d < .12) { if (p.st === 'goSleep') { setState(p, 'sleep', 1e9); p.y = p.sleepSpot.y || 0; } else if (p.st === 'come') { setState(p, 'happy', 2.2); happy(p); } else if (p.st === 'goEat') setState(p, 'eat', 4.5); else setState(p, p.sp === 'cat' && Math.random() < .4 ? 'sit' : 'idle', rnd(2, 7)); }
        else { const st = Math.min(d, sp * dt), nx = p.x + dx / d * st, nz = p.z + dz / d * st, ignoreHouse = p.st === 'goSleep' || p.st === 'goEat';
          if (p.sp === 'turtle' || p.st === 'come' || W.free(nx, nz, p.sp, ignoreHouse) || !W.free(p.x, p.z, p.sp, ignoreHouse)) { p.x = nx; p.z = nz; moving = true; const ty = Math.atan2(dx, dz); let dy = ty - p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); p.yaw += dy * Math.min(1, dt * 6); }
          else setState(p, 'idle', rnd(.3, 1)); }
        if (p.st !== 'sleep') p.y = (p.st === 'goSleep' && d < .6 ? (p.sleepSpot.y || 0) : 0); }
      else if (p.t <= 0) {
        if (p.st === 'happy' || p.st === 'eat' || p.st === 'sit' || p.st === 'idle' || p.st === 'peck') {
          if (p.sp === 'dove' && Math.random() < .18) { const s = W.loftPerch[Math.floor(Math.random() * W.loftPerch.length)]; startFly(p, s.p[0], s.p[1], s.y, 'perch'); }
          else if (p.st === 'perch') { const [x, z] = pickTarget(p); startFly(p, x, z, 0, 'idle'); }
          else if (p.sp === 'dove' && Math.random() < .45) setState(p, 'peck', rnd(2, 4));
          else { const [x, z] = pickTarget(p); goTo(p, x, z); }
        } else if (p.st === 'perch') { const [x, z] = pickTarget(p); startFly(p, x, z, 0, 'idle'); }
      }
      animate(p, now * .001, dt, moving);
    }
  }
  function startFly(p, x, z, y, after) { p.from = [p.x, p.z, p.y]; p.to = [x, z, y]; p.flyT = 0; p.after = after; p.st = 'fly'; }
  function happy(p) { const pl = getPlayer(); if (pl) p.yaw = Math.atan2(pl.position.x - p.x, pl.position.z - p.z); for (let i = 0; i < 3; i++) setTimeout(() => heart(p.x, (p.y || 0) + p.h + .15, p.z), i * 350); }
  function animate(p, t, dt, moving) {
    const g = p.g; g.position.set(p.x, p.y || 0, p.z); g.rotation.y = p.yaw;
    const ph = p.ph + t * (p.sp === 'dog' ? 11 : p.sp === 'cat' ? 8 : p.sp === 'dove' ? 12 : 3);
    p.legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(ph + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * (p.sp === 'turtle' ? .5 : .55) : 0; });
    const b = p.body; b.position.y = 0; b.rotation.set(0, 0, 0); b.scale.set(1, 1, 1); p.head.rotation.set(0, 0, 0);
    if (moving && p.sp !== 'turtle') b.position.y = Math.abs(Math.sin(ph)) * (p.sp === 'dog' ? .025 : .015);
    if (p.st === 'happy') { b.position.y = Math.abs(Math.sin(t * 9)) * (p.sp === 'turtle' ? .02 : .12); if (p.sp === 'cat') p.head.rotation.z = Math.sin(t * 6) * .25; }
    if (p.st === 'eat' || p.st === 'peck') p.head.rotation.x = .55 + Math.sin(t * (p.st === 'peck' ? 9 : 5)) * .2;
    if (p.st === 'sit' && p.sp === 'cat') { b.rotation.x = -.35; b.position.y = -.03; }
    if (p.st === 'sleep') { if (p.sp === 'dove') { /* đậu yên */ } else { b.scale.set(1.05, .72, 1); b.position.y = -.05; p.head.rotation.x = .35; } }
    if (p.st === 'idle' && p.sp === 'dog') p.head.rotation.y = Math.sin(t * .8 + p.ph) * .4;
    if (p.tail) { const wag = p.st === 'happy' || p.st === 'come' ? 18 : p.st === 'sleep' ? 0 : 4; p.tail.rotation.y = Math.sin(t * wag + p.ph) * (p.sp === 'dog' ? .55 : .25); p.tail.rotation.x = p.sp === 'cat' ? -.3 + Math.sin(t * 1.5 + p.ph) * .15 : 0; }
    if (p.wings) { const fl = p.st === 'fly' ? Math.sin(t * 28) * .9 : 0; p.wings[0].rotation.z = fl; p.wings[1].rotation.z = -fl; }
    react(p, t);
  }
  // Phản ứng theo loài khi được vuốt ve ('happy', ~2.2 s) / cho ăn ('eat' 4.5 s, 'peck'), cộng thêm nhịp thở + chớp mắt khi nghỉ.
  // Mỗi động tác 0,5–1,5 s rồi về nghỉ; nhẹ nhàng, không rung mạnh, không biến dạng mặt (bẹo má = co giãn đầu ≤ 6 %).
  function react(p, t) {
    const b = p.body, h = p.head, a = p.age || 0, k = RM ? .5 : 1, sp = p.sp;
    if (p.eyes) { const blink = p.st === 'sleep' || ((t + p.ph * 3) % 4.6) < .11 || (sp === 'cat' && p.st === 'happy' && a > 1.0 && a < 1.45);
      for (const e of p.eyes) { e.userData.sy ??= e.scale.y; e.scale.y = e.userData.sy * (blink ? .15 : 1); } }
    if (!RM && p.st !== 'sleep') b.scale.y *= 1 + Math.sin(t * 2.2 + p.ph) * .012; // thở rất nhẹ
    if (p.tongue) p.tongue.visible = false;
    if (sp === 'turtle' && h.userData.z0 === undefined) h.userData.z0 = h.position.z;
    if (sp === 'dove' && h.userData.z0 === undefined) h.userData.z0 = h.position.z;
    if (p.st === 'happy') {
      b.position.y = pulse(0, .6, a) * (sp === 'turtle' ? .01 : .04) * k; // nhún một nhịp nhỏ khi tới cạnh khách
      if (sp === 'dog') { h.rotation.z = pulse(0, .9, a) * .3 * k; // nghiêng đầu
        if (a > .9 && a < 1.35) { p.tongue.visible = true; p.tongue.position.y = -.075 + pulse(.9, 1.35, a) * .05; } // liếm mũi một lần
        if (!RM) { const s = pulse(1.4, 1.85, a) * .06; h.scale.set(1 + s, 1 - s, 1); } }
      else if (sp === 'cat') { h.rotation.z = Math.sin(a * 5) * .25 * (1 - ease(.7, 1, a)) * k; b.rotation.z = Math.sin(a * 5) * .07 * (1 - ease(.7, 1, a)) * k; // dụi má
        const g = pulse(1.45, 2.2, a); if (g > 0) { p.legs[0].rotation.x = -1.1 * g; h.rotation.x = .4 * g; h.rotation.z = -.25 * g; p.tongue.visible = g > .4; } // liếm chân trước
        if (!RM) { const s = pulse(.8, 1.0, a) * .05; h.scale.set(1 + s, 1 - s, 1); } }
      else if (sp === 'dove') { h.position.z = h.userData.z0 + Math.sin(a * 12) * .012 * (1 - ease(.8, .9, a)) * k; // gật đầu
        const r = pulse(.9, 1.5, a); if (r > 0) { h.rotation.z = -.5 * r; p.wings[0].rotation.z = Math.sin(a * 22) * .25 * r * k; p.wings[1].rotation.z = -p.wings[0].rotation.z; if (!RM) b.scale.set(1 + .04 * r, b.scale.y, 1 + .04 * r); } } // rỉa cánh, xù nhẹ
      else if (sp === 'turtle') { h.position.z = h.userData.z0 - .07 * pulse(0, .7, a) + .06 * ease(.7, 1.3, a) * (1 - ease(1.8, 2.2, a)); // rụt rồi vươn
        if (!RM && p.shell) { const s = pulse(.25, .55, a) * .04; p.shell.scale.y = .1 * (1 - s); } }
    } else if (p.shell) p.shell.scale.y = .1;
    if (sp === 'turtle' && p.st === 'eat') { h.position.z = h.userData.z0 + .06 * ease(0, .6, a); h.rotation.x = .25 + Math.sin(a * 7) * .12 * k; } // vươn cổ nhấm rau
    else if (sp === 'turtle' && p.st !== 'happy') h.position.z = h.userData.z0;
    if (sp === 'dove' && p.st !== 'happy') h.position.z = h.userData.z0;
    if (p.st !== 'happy' && h.scale.x !== 1) h.scale.set(1, 1, 1);
  }

  // ------------------------- TƯƠNG TÁC -------------------------
  const playerInside = () => { const pl = getPlayer(); return pl && inNB(NB_PETS, pl.position.x, pl.position.z); };
  function act(id, kind) {
    const p = pets.find(x => x.id === id); if (!p) return;
    closeModal();
    if (!playerInside()) { toast('Hãy vào trong Mái ấm thú cưng để gặp ' + p.name + ' nhé'); return; }
    if (p.cool > 0) { toast(p.name + ' vừa được chăm xong, để bạn ấy nghỉ chút nhé'); return; }
    p.cool = 15; ctx.onCare?.(); // ghi nhận lượt thăm (nhiệm vụ "Thăm 3 bạn nhỏ ở Mái ấm")
    if (p.st === 'sleep' || p.st === 'goSleep') { toast(p.name + ' đang ngủ ngon · khẽ thôi nhé'); heart(p.x, (p.y || 0) + p.h + .1, p.z); return; }
    if (kind === 'feed') {
      if (p.sp === 'dove') { setState(p, 'peck', 4.5); heart(p.x, (p.y || 0) + p.h + .15, p.z); toast(`🌾 Bạn rải một nắm hạt · ${p.name} mổ lách tách`); return; }
      if (p.sp === 'turtle') { setState(p, 'eat', 4.5); toast(`🥬 ${p.name} chậm rãi gặm lá rau`); return; }
      const b = W.bowlSpots[Math.floor(Math.random() * W.bowlSpots.length)]; goTo(p, b[0], b[1], 'goEat'); toast(`🍚 ${p.name} chạy ra bát ăn · ăn ngon lành`); return;
    }
    const pl = getPlayer(), a = Math.atan2(p.x - pl.position.x, p.z - pl.position.z);
    if (p.sp === 'turtle') { setState(p, 'happy', 2); happy(p); toast(`🤲 ${p.name} rướn cổ nhìn bạn`); return; }
    if (p.sp === 'dove') { startFly(p, pl.position.x + Math.sin(a) * .7, pl.position.z + Math.cos(a) * .7, 0, 'happy'); setTimeout(() => happy(p), 1700); toast(`🕊️ ${p.name} sà xuống cạnh bạn`); return; }
    const tx = pl.position.x + Math.sin(a) * .65, tz = pl.position.z + Math.cos(a) * .65; goTo(p, tx, tz, 'come');
    toast(p.sp === 'dog' ? `🐶 ${p.name} vẫy đuôi rối rít chạy lại` : `🐱 ${p.name} dụi đầu vào chân bạn`);
  }
  // CSS bảng Mái ấm + hoạt ảnh ảnh chân dung. Gốc biến đổi ở chân ảnh (bé "đứng" trên đáy khung) nên nhún / lắc trông tự nhiên.
  // Mặc định tạm dừng; .ma-on (thẻ đang trong khung nhìn) mới chạy. prefers-reduced-motion: bỏ nhịp chờ, phản ứng chỉ còn tim / món ăn mờ dần.
  const MA_CSS = `.ma-card{display:flex;gap:10px;align-items:flex-start}
.ma-ph{position:relative;flex:none;width:clamp(72px,22vw,104px);aspect-ratio:1;display:grid;place-items:center;border-radius:14px;background:radial-gradient(circle at 50% 60%,#f6e7c633,#00000000 70%)}
.ma-ph::after{content:'';position:absolute;left:22%;right:22%;bottom:5%;height:7%;border-radius:50%;background:#0000004d;filter:blur(3px);z-index:0;animation:ma-shadow 3s ease-in-out infinite var(--ma-d,0s) paused}
.ma-ph img{position:relative;z-index:1;width:100%;height:100%;object-fit:contain;background:transparent;transform-origin:50% 92%;will-change:transform;animation:3s ease-in-out infinite var(--ma-d,0s) paused}
.ma-ph span{font-size:34px}.ma-info{flex:1;min-width:0}
.ma-ph.ma-on img,.ma-ph.ma-on::after{animation-play-state:running}
.ma-dog img{animation-name:ma-dog;animation-duration:2.6s}.ma-cat img{animation-name:ma-cat;animation-duration:4.2s}
.ma-dove img{animation-name:ma-dove;animation-duration:3.2s}.ma-turtle img{animation-name:ma-turtle;animation-duration:5.2s}
.ma-zz img{animation-name:ma-sleep!important;animation-duration:4.8s!important;filter:brightness(.82) saturate(.85)}
.ma-zz::before{content:'💤';position:absolute;right:4%;top:2%;z-index:2;font-size:15px;animation:ma-zzz 2.6s ease-in-out infinite}
@keyframes ma-dog{0%,100%{transform:rotate(0) scale(1,1)}12%{transform:rotate(-2.6deg) scale(1.01,.99)}25%{transform:rotate(2.4deg) translateY(-1px)}37%{transform:rotate(-2deg)}50%{transform:rotate(1.4deg) scale(.99,1.015) translateY(-2px)}62%{transform:rotate(0) scale(1.012,.988)}80%{transform:rotate(0) translateY(0)}}
@keyframes ma-cat{0%,100%{transform:scale(1,1) rotate(0)}20%{transform:scale(1.008,1.022)}40%{transform:scale(1,1)}62%{transform:scale(1,1) rotate(0)}70%{transform:scale(1.006,1.012) rotate(-3.2deg) translateX(-1px)}82%{transform:scale(1,1) rotate(-2.4deg)}92%{transform:rotate(0)}}
@keyframes ma-dove{0%,100%{transform:translateY(0) rotate(0)}15%{transform:translateY(-3px) rotate(1.5deg)}30%{transform:translateY(0) rotate(0)}52%{transform:translateY(0) rotate(0)}58%{transform:translateY(2px) rotate(7deg)}64%{transform:translateY(0) rotate(0)}70%{transform:translateY(2px) rotate(6deg)}76%{transform:translateY(0) rotate(0)}}
@keyframes ma-turtle{0%,100%{transform:translateX(-2px) rotate(-1.2deg)}50%{transform:translateX(2px) translateY(-1.5px) rotate(1.2deg)}}
@keyframes ma-sleep{0%,100%{transform:scale(1,1)}50%{transform:scale(1.012,1.03)}}
@keyframes ma-shadow{0%,100%{transform:scaleX(1);opacity:1}50%{transform:scaleX(.94);opacity:.85}}
@keyframes ma-zzz{0%,100%{transform:translateY(0);opacity:.55}50%{transform:translateY(-5px);opacity:1}}
.ma-re img{animation-iteration-count:1!important;animation-duration:.9s!important;animation-delay:0s!important;animation-play-state:running!important}
.ma-re-love img{animation-name:ma-love!important}.ma-re-eat img{animation-name:ma-eat!important}.ma-re-zz img{animation-name:ma-sleep!important}
@keyframes ma-love{0%{transform:scale(1,1)}18%{transform:scale(1.07,.92)}42%{transform:translateY(-9px) scale(.96,1.05) rotate(-2deg)}62%{transform:translateY(0) scale(1.05,.95) rotate(1deg)}80%{transform:scale(.99,1.01)}100%{transform:scale(1,1)}}
@keyframes ma-eat{0%,100%{transform:rotate(0) translateY(0)}20%{transform:rotate(5deg) translateY(3px)}35%{transform:rotate(1deg) translateY(0)}55%{transform:rotate(5deg) translateY(3px)}70%{transform:rotate(1deg) translateY(0)}85%{transform:rotate(4deg) translateY(2px)}}
.ma-fx{position:absolute;z-index:3;top:28%;font-style:normal;font-size:18px;pointer-events:none;opacity:0;animation:ma-fx .95s ease-out forwards}
.ma-fx-food{top:auto;bottom:6%;font-size:16px;animation-name:ma-food}
@keyframes ma-fx{0%{opacity:0;transform:translateY(6px) scale(.6)}25%{opacity:1;transform:translateY(-4px) scale(1)}100%{opacity:0;transform:translateY(-34px) scale(.9)}}
@keyframes ma-food{0%{opacity:0;transform:scale(.4)}25%{opacity:1;transform:scale(1.1)}70%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(.7)}}
@media (prefers-reduced-motion:reduce){.ma-ph img,.ma-ph::after,.ma-zz::before{animation:none!important}.ma-fx{animation-duration:1.2s}@keyframes ma-fx{0%{opacity:0}30%{opacity:1}100%{opacity:0}}}`;
  function open() {
    // Chân dung riêng (WebP ~20 KB, tải lười khi thẻ gần khung nhìn); mất ảnh thì hiện lại biểu tượng loài.
    // Nút bị khóa khi bạn ấy vừa được chăm (p.cool) hoặc đang ngủ — mỗi thao tác chỉ phát phản ứng đúng một lần.
    // Ảnh "sống": mỗi loài một nhịp chờ riêng (chó lắc lư vẫy, mèo thở + nghiêng đầu, bồ câu gật gù mổ, rùa bơi chậm), lệch pha ngẫu nhiên;
    // chỉ chạy khi thẻ đang hiện trong khung (IntersectionObserver). Bấm Vuốt ve / Cho ăn: ảnh phản ứng ~0,9 giây (nhún + tim / gật ăn + món ăn) rồi mới đóng bảng.
    const cards = pets.map(p => { const busy = p.cool > 0, zz = p.st === 'sleep' || p.st === 'goSleep';
      return `<div class="card ma-card"><div class="ma-ph ma-${p.sp}${zz ? ' ma-zz' : ''}" style="--ma-d:-${(Math.random() * 4).toFixed(2)}s">${p.photo ? `<img src="assets/mai-am/${p.photo}" alt="Ảnh ${esc(p.name)} — ${SP_LABEL[p.sp].toLowerCase()} ${esc(p.look || '')}" width="104" height="104" loading="lazy" decoding="async" onerror="this.replaceWith(Object.assign(document.createElement('span'),{textContent:'${SP_ICON[p.sp]}'}))">` : `<span>${SP_ICON[p.sp]}</span>`}</div>
      <div class="ma-info"><b>${esc(p.name)}</b> <small>· ${SP_LABEL[p.sp]}${zz ? ' · đang ngủ' : busy ? ` · vừa được chăm (${Math.ceil(p.cool)} giây)` : ''}</small><br><small>${esc(p.story)}</small>
      <div class="row" style="margin-top:6px;gap:6px"><button class="small-btn primary" data-pet="${p.id}" data-k="pet" ${busy ? 'disabled' : ''}>🤲 Vuốt ve</button><button class="small-btn" data-pet="${p.id}" data-k="feed" ${busy ? 'disabled' : ''}>${p.sp === 'dove' ? '🌾 Rải hạt' : p.sp === 'turtle' ? '🥬 Cho rau' : '🍚 Cho ăn'}</button></div></div></div>`; }).join('');
    if (!document.getElementById('maCss')) { const s = document.createElement('style'); s.id = 'maCss'; s.textContent = MA_CSS; document.head.appendChild(s); }
    showModal('🐾 Mái Ấm Bình An', `<p>Nơi nương náu của ${pets.length} bạn nhỏ cơ nhỡ được nhà chùa cưu mang: chó, mèo bị bỏ rơi, chim bồ câu từng gãy cánh, rùa phóng sinh lạc đàn. Các bạn chỉ cần một chút thương yêu — ghé thăm, vuốt ve, cho ăn đều được, không mất búp sen.</p>${ctx.openZoo ? '<button class="small-btn primary" id="maiAmZoo" style="width:100%;margin-bottom:8px">🐾 Muốn có bạn đồng hành riêng? Nhận nuôi · Chăm sóc ở Vườn thú bên cạnh</button>' : ''}<div id="petList">${cards}</div>`);
    const list = document.getElementById('petList');
    if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('ma-on', e.isIntersecting)), { threshold: .15 });
      list.querySelectorAll('.ma-ph').forEach(el => io.observe(el)); }
    else list.querySelectorAll('.ma-ph').forEach(el => el.classList.add('ma-on'));
    list.querySelectorAll('[data-pet]').forEach(b => b.onclick = () => {
      const p = pets.find(x => x.id === b.dataset.pet), ph = b.closest('.ma-card')?.querySelector('.ma-ph'), k = b.dataset.k;
      if (!p || !ph || ph.classList.contains('ma-re')) return;
      list.querySelectorAll(`[data-pet="${p.id}"]`).forEach(x => { x.disabled = true; });
      const zz = p.st === 'sleep' || p.st === 'goSleep', fx = zz ? ['💤'] : k === 'feed' ? [p.sp === 'dove' ? '🌾' : p.sp === 'turtle' ? '🥬' : '🍚'] : ['💗', '💕', '💗'];
      ph.classList.add('ma-re', zz ? 'ma-re-zz' : k === 'feed' ? 'ma-re-eat' : 'ma-re-love');
      fx.forEach((t, i) => { const e = document.createElement('i'); e.className = 'ma-fx' + (k === 'feed' && !zz ? ' ma-fx-food' : ''); e.textContent = t; e.style.left = `${32 + i * 16 + Math.random() * 8}%`; e.style.animationDelay = `${i * .18}s`; ph.appendChild(e); });
      setTimeout(() => { if (list.isConnected) act(p.id, k); }, 950);
    });
    const z = document.getElementById('maiAmZoo'); if (z) z.onclick = () => ctx.openZoo();
  }
  function openFlowers() {
    showModal('🌸 Vườn Hoa An Lạc', `<p>Khu vườn bên kia cầu sau Chính điện, trồng theo bốn mùa để khách đi thuyền vòng quanh Tự và khách dạo bộ cùng ngắm.</p>
      <div class="card"><b>🌼 Thảm hoa ven sông</b><br><small>Dải hoa đỏ, cam, vàng, trắng, hồng, tím chạy dọc mép nước — đẹp nhất khi ngồi thuyền đi qua.</small></div>
      <div class="card"><b>🌺 Giàn hoa giấy</b><br><small>Lối đi có mái hoa giấy hồng thắm, dẫn tới đình ngắm hoa lục giác nhìn ra sông.</small></div>
      <div class="card"><b>🪷 Đài nước sen đá</b><br><small>Giữa vườn, hai cây đèn đá thắp sáng khi trời tối.</small></div>
      <div class="card"><b>🌳 Hàng cây hoa</b><br><small>Mai vàng, đào hồng, bằng lăng tím, phượng đỏ — làm nền cho vườn khi nhìn từ thuyền.</small></div>
      <p class="note">Ghế đá dọc lối ven sông là chỗ ngồi nghỉ ngắm thuyền qua cầu. Đi tiếp lối dạo về phía đông, qua cụm cây đa cổ thụ là tới Mái ấm thú cưng.</p>`);
  }
  return { update, open, openFlowers, pets, heart, debug: () => pets.map(p => ({ id: p.id, sp: p.sp, st: p.st, x: +p.x.toFixed(2), z: +p.z.toFixed(2), y: +(p.y || 0).toFixed(2) })) };
}
