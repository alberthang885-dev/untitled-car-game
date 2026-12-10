// ---------------------------------------------------------------------------
// VEHICLE MESH FACTORY — lofted car bodies from profile data. Each station
// along the car is a 20-point cross-section ring whose shape blends between a
// crowned hood/deck and a tumblehome greenhouse; wheel arches are cut from
// the sill line. Quads are classified into paint / glass / underbody. Parts
// (lights, wings, scoops, bars, mirrors, exhausts), interior, and detailed
// wheels (lathed tyres, spoke styles, calipers) are added on top.
// ---------------------------------------------------------------------------
G.VehicleFactory = (() => {
  const VF = {};
  const Mt = G.Materials;

  function monotone(pts) { // Fritsch–Carlson monotone cubic through (t,y)
    const n = pts.length, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const d = [], m = new Array(n);
    for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / Math.max(1e-6, xs[i + 1] - xs[i]));
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (let i = 0; i < n - 1; i++) {
      if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
      const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
      if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
    }
    return (x) => {
      if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
      let i = 0; while (i < n - 2 && x > xs[i + 1]) i++;
      const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
    };
  }

  // profile evaluator for a body definition
  // a chainsaw chain: teeth spaced round a loop (top run forward, round the nose, bottom run back, round the motor); t = how far it has run
  VF.chainStep = function (c, t) {
    const L = c.len, r = c.r, per = 2 * L + 2 * Math.PI * r, n = c.teeth.length;
    for (let k = 0; k < n; k++) {
      let s = ((k / n) * per + t) % per; if (s < 0) s += per; const tooth = c.teeth[k]; let y, z, a;
      if (s < L) { y = r; z = s; a = 0; }
      else if ((s -= L) < Math.PI * r) { a = s / r; y = Math.cos(a) * r; z = L + Math.sin(a) * r; }
      else if ((s -= Math.PI * r) < L) { y = -r; z = L - s; a = Math.PI; }
      else { s -= L; a = Math.PI + s / r; y = Math.cos(a) * r; z = Math.sin(a) * r; }
      tooth.position.set(0, y, z); tooth.rotation.x = -a;
    }
  };
  VF.profile = function (b) {
    const top = monotone(b.top), L = b.L;
    const zf = b.wheelZ + b.WB / 2, zr = b.wheelZ - b.WB / 2, Ra = b.wheelR + 0.07;
    const bump = b.bumper || [0.3, 0.2];
    return (t) => {
      const z = -L / 2 + t * L;
      const ef = M.smoothstep(0.9, 1.0, t), er = M.smoothstep(0.09, 0.0, t), e2 = ef * ef, r2 = er * er;
      let ytop = top(t) - 0.09 * e2 - 0.06 * r2;
      const wt = 2 * b.wheelR + 0.06, wwid = Math.max(b.wheelW, b.rearWheelW || 0), need = b.track + wwid / 2 + 0.02; // fender hump keeps tyres under the skin
      let fw = 0; for (const zw of [zf, zr]) { const w = Math.exp(-Math.pow((z - zw) / (b.wheelR * 1.5), 4)); fw = Math.max(fw, w); if (ytop < wt) ytop += (wt - ytop) * w; }
      let ybelt = Math.min(ytop, M.lerp(b.belt[0], b.belt[1], t));
      let ybot = b.clear + (bump[1] - b.clear) * M.smoothstep(0.86, 1.0, t) + (bump[0] - b.clear) * M.smoothstep(0.14, 0.0, t);
      for (const zw of [zf, zr]) { const dz = z - zw; if (Math.abs(dz) < Ra) ybot = Math.max(ybot, b.wheelR + Math.sqrt(Ra * Ra - dz * dz) * 0.92); }
      ybot += 0.05 * e2 + 0.04 * r2;
      ybot = Math.min(ybot, ybelt - 0.1, ytop - 0.14);
      let pf = 1 - (b.plan[0] || 0) * Math.pow(Math.max(0, 1 - t / 0.16), 2) - (b.plan[1] || 0) * Math.pow(Math.max(0, (t - 0.82) / 0.18), 2);
      let bulge = 0; for (const zw of [zf, zr]) bulge += Math.exp(-Math.pow((z - zw) / (b.wheelR * 1.45), 4)); // box arches (rally homologation look)
      const fl = Math.max(b.flare || 0, 0.075);
      let hw = (b.W / 2) * pf * (1 + fl * bulge) / (1 + fl * 0.5) * (1 - 0.08 * e2 - 0.06 * r2);
      hw = Math.max(hw, hw + (need - hw) * fw);
      const rw = hw * b.tumble;
      const g = M.smoothstep(0.03, 0.22, ytop - ybelt);
      return { z, ytop, ybelt, ybot, hw, rw, g };
    };
  };

  function ringPoints(p, crown) {
    const { ybot, ytop, ybelt, hw, rw, g } = p;
    const span = ybelt - ybot;
    const L = [
      [0, ybot], [hw * 0.93, ybot], [hw * 0.995, ybot + span * 0.12], [hw, ybot + span * 0.5], [hw, ybot + span * 0.86], [hw * 0.975, ybelt],
    ];
    const F = [[hw * 0.82, ytop + crown * 0.35], [hw * 0.62, ytop + crown * 0.7], [hw * 0.42, ytop + crown * 0.88], [hw * 0.21, ytop + crown * 0.97], [0, ytop + crown]];
    const gc = crown * 0.6;
    const H = [[M.lerp(hw * 0.95, rw, 0.18), ybelt + 0.035], [M.lerp(hw * 0.95, rw, 0.62), ybelt + (ytop - ybelt) * 0.56], [rw, ytop - 0.035], [rw * 0.52, ytop + gc * 0.85], [0, ytop + gc]];
    for (let i = 0; i < 5; i++) L.push([M.lerp(F[i][0], H[i][0], g), M.lerp(F[i][1], H[i][1], g)]);
    const ring = L.slice();
    for (let i = 9; i >= 1; i--) ring.push([-L[i][0], L[i][1]]);
    return ring; // 20 points
  }

  // ---- body loft -> separate panel geometries (each panel can dent and tear off)
  VF.bodyGeometry = function (def, detail = 1) {
    const b = def.body, prof = VF.profile(b), crown = b.crown || 0.04;
    const ts = new Set();
    const N = detail > 0.5 ? 46 : 14, AS = detail > 0.5 ? 5 : 2;
    for (let i = 0; i <= N; i++) ts.add(+(0.5 - 0.5 * Math.cos(Math.PI * i / N)).toFixed(4));
    const L = b.L, zf = b.wheelZ + b.WB / 2, zr = b.wheelZ - b.WB / 2, Ra = b.wheelR + 0.07;
    for (const zw of [zf, zr]) for (let k = -AS; k <= AS; k++) { const z = zw + (k / AS) * Ra; ts.add(+M.clamp01((z + L / 2) / L).toFixed(4)); }
    for (const v of [b.ws, b.rw, b.side]) if (v) for (const x of v) { ts.add(+x.toFixed(4)); if (detail > 0.5) { ts.add(+M.clamp01(x - 0.008).toFixed(4)); ts.add(+M.clamp01(x + 0.008).toFixed(4)); } }
    if (b.bPillar) for (const d of [-0.02, 0.02]) ts.add(+(b.bPillar + d).toFixed(4));
    for (const x of [0.1, 0.88, 0.55, 0.45]) ts.add(x);
    const d0 = b.side ? b.side[0] + 0.02 : 0.3, d1 = b.side ? Math.min(b.side[1], b.ws ? b.ws[0] : 1) - 0.02 : 0.6;
    ts.add(+d0.toFixed(4)); ts.add(+d1.toFixed(4));
    if (detail > 0.5) for (const x of [d0 - 0.007, d1 + 0.007, 0.543, 0.457]) ts.add(+x.toFixed(4)); // thin quads that become dark panel gaps
    const T = [...ts].sort((a, c) => a - c);
    const R = 20;
    const P = T.map(t => prof(t));
    const rings = P.map(p => ringPoints(p, crown));
    if (b.open) rings.forEach((r, k) => { const t = T[k]; if (t <= b.open[0] || t >= b.open[1]) return; const f = Math.min(1, Math.min(t - b.open[0], b.open[1] - t) / 0.03); for (const s of [8, 9, 10, 11, 12]) r[s][1] -= 0.34 * f; });
    const isGlass = (tm, seg, g) => {
      if (seg === 6 || seg === 7) return b.side && tm > b.side[0] && tm < (b.ws && b.ws[0] - b.side[1] < 0.12 ? Math.max(b.side[1], b.ws[1]) : b.side[1]) && g > 0.55 && !(b.bPillar && Math.abs(tm - b.bPillar) < 0.02);
      if (seg === 8 || seg === 9) return (b.ws && tm > b.ws[0] && tm < b.ws[1]) || (b.rw && tm > b.rw[0] && tm < b.rw[1]);
      return false;
    };
    const classify = (tm, seg, side, gm) => {
      if (seg === 0) return 'under';
      if (b.open && tm > b.open[0] && tm < b.open[1] && seg >= 7) return 'cockpit';
      if (isGlass(tm, seg, gm)) {
        if (seg >= 8) return (b.ws && tm > b.ws[0] && tm < b.ws[1]) ? 'glassF' : 'glassB';
        return side > 0 ? 'glassL' : 'glassR';
      }
      if (seg <= 5) {
        if (tm > 0.88) return 'bumperF'; if (tm < 0.1) return 'bumperR';
        if (tm > d0 && tm < d1 && seg >= 2) return side > 0 ? 'doorL' : 'doorR';
        return 'body';
      }
      if (gm < 0.4) { if (tm > 0.88) return 'bumperF'; if (tm < 0.1) return 'bumperR'; if (tm > 0.55) return 'hood'; if (tm < 0.45) return 'trunk'; }
      return 'body';
    };
    const nm = []; // [k][s] panel names, so a second pass can turn glass surrounds + door/hood seams into dark 'frame' strips
    for (let k = 0; k < T.length - 1; k++) {
      const tm = (T[k] + T[k + 1]) / 2, gm = (P[k].g + P[k + 1].g) / 2; nm.push([]);
      for (let s = 0; s < R; s++) { const seg = s < 10 ? s : 19 - s, side = s < 10 ? 1 : -1; nm[k].push(classify(tm, seg, side, gm)); }
    }
    if (detail > 0.5) for (let k = 0; k < T.length - 1; k++) {
      const tm = (T[k] + T[k + 1]) / 2, gm = (P[k].g + P[k + 1].g) / 2, w = T[k + 1] - T[k];
      for (let s = 0; s < R; s++) {
        const seg = s < 10 ? s : 19 - s; if (nm[k][s] !== 'body') continue;
        if (seg >= 6 && w < 0.02) { const gl = (n) => n && n.startsWith('glass'); if ((k > 0 && gl(nm[k - 1][s])) || (k < T.length - 2 && gl(nm[k + 1][s]))) { nm[k][s] = 'frame'; continue; } }
        if (seg >= 2 && seg <= 5 && ((tm > d0 - 0.007 && tm < d0) || (tm > d1 && tm < d1 + 0.007))) nm[k][s] = 'frame';
        else if (seg >= 6 && gm < 0.4 && ((tm > 0.543 && tm < 0.55) || (tm > 0.45 && tm < 0.457))) nm[k][s] = 'frame';
      }
    }
    const pans = new Map();
    const pan = (name) => { let p = pans.get(name); if (!p) pans.set(name, (p = { pos: [], idx: [], map: new Map() })); return p; };
    const vid = (p, k, s) => { const key = k * R + s; let i = p.map.get(key); if (i == null) { i = p.pos.length / 3; p.map.set(key, i); const r = rings[k][s]; p.pos.push(r[0], r[1], P[k].z); } return i; };
    for (let k = 0; k < T.length - 1; k++) {
      for (let s = 0; s < R; s++) {
        const p = pan(nm[k][s]);
        const s1 = (s + 1) % R;
        const a = vid(p, k, s), bb = vid(p, k, s1), c = vid(p, k + 1, s1), d = vid(p, k + 1, s);
        p.idx.push(a, bb, c, a, c, d);
      }
    }
    const cap = (k, front) => {
      const p = pan(front ? 'bumperF' : 'bumperR');
      let cy = 0; for (let s = 0; s < R; s++) cy += rings[k][s][1]; cy /= R;
      const ci = p.pos.length / 3; p.pos.push(0, cy, P[k].z);
      for (let s = 0; s < R; s++) { const a = vid(p, k, s), bb = vid(p, k, (s + 1) % R); front ? p.idx.push(ci, a, bb) : p.idx.push(ci, bb, a); }
    };
    cap(0, false); cap(T.length - 1, true);
    const panels = [];
    for (const [name, p] of pans) {
      if (!p.idx.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3));
      geo.setIndex(p.idx); geo.computeVertexNormals(); geo.computeBoundingSphere();
      panels.push({ name, geo, kind: name === 'under' || name === 'cockpit' || name === 'frame' ? 'trim' : name.startsWith('glass') ? 'glass' : 'paint' });
    }
    // inner shell: a dark, slightly inset copy of the body that never detaches, so a car stripped of panels
    // reads as a car frame instead of a see-through hollow skin. Open where the glass/cockpit is (cabin stays visible).
    const sh = { pos: [], idx: [] };
    for (let k = 0; k < T.length; k++) { let cy = 0; for (let q = 0; q < R; q++) cy += rings[k][q][1]; cy /= R; for (let q = 0; q < R; q++) { const pt = rings[k][q]; sh.pos.push(pt[0] * 0.9, cy + (pt[1] - cy) * 0.88, P[k].z * 0.985); } }
    for (let k = 0; k < T.length - 1; k++) for (let q = 0; q < R; q++) {
      const n = nm[k][q]; if (n.startsWith('glass') || n === 'cockpit') continue;
      const q1 = (q + 1) % R, a = k * R + q, bb = k * R + q1, c = (k + 1) * R + q1, d = (k + 1) * R + q; sh.idx.push(a, c, bb, a, d, c);
    }
    let shell = null;
    if (sh.idx.length) { shell = new THREE.BufferGeometry(); shell.setAttribute('position', new THREE.Float32BufferAttribute(sh.pos, 3)); shell.setIndex(sh.idx); shell.computeVertexNormals(); shell.computeBoundingSphere(); }
    return { panels, prof, T, shell };
  };

  // ---- wheels
  function tireGeo(R, W, detail, mud) {
    const g = new G.Geo({}), segs = detail > 0.5 ? 28 : 12;
    const ri = R * 0.64, hw = W / 2;
    const prof = [[ri, -hw * 0.92], [R * 0.86, -hw], [R * 0.97, -hw * 0.9], [R, -hw * 0.6], [R, hw * 0.6], [R * 0.97, hw * 0.9], [R * 0.86, hw], [ri, hw * 0.92]];
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * TAU, a1 = ((i + 1) / segs) * TAU;
      for (let k = 0; k < prof.length - 1; k++) {
        const [r0, x0] = prof[k], [r1, x1] = prof[k + 1];
        const tread = k === 3; const lug = mud && tread && i % 2 === 0 ? 1.04 : 1;
        const sw = k === 0 || k === 6 ? 0.2 : k === 1 || k === 5 ? 0.14 : 0.065; g.rgb(sw, sw, sw * 1.05); // lighter sidewall, dark tread
        const p = (r, x, a) => [x, Math.cos(a) * r, Math.sin(a) * r];
        const am = (a0 + a1) / 2, nr = (x1 - x0), nx = -(r1 - r0); const l = Math.hypot(nr, nx) || 1;
        g.quad(p(r0 * (tread ? lug : 1), x0, a0), p(r1 * (tread ? lug : 1), x1, a0), p(r1 * (tread ? lug : 1), x1, a1), p(r0 * (tread ? lug : 1), x0, a1), [nx / l, Math.cos(am) * nr / l, Math.sin(am) * nr / l]);
      }
    }
    return g.build();
  }
  function rimGeo(R, W, style, detail) {
    const g = new G.Geo({}), rr = R * 0.64, face = W * 0.32, segs = detail > 0.5 ? 24 : 10;
    const metal = { y5: '#c9cfd6', multi: '#b8bec6', deep: '#d8dde2', mesh: '#d0c290', offroad: '#2a2c30', aero: '#20252c', steel: '#9aa0a6', rally: '#f2f2f2' }[style] || '#c0c6cc';
    g.color(metal);
    // barrel (lip ring)
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * TAU, a1 = ((i + 1) / segs) * TAU, p = (r, x, a) => [x, Math.cos(a) * r, Math.sin(a) * r];
      g.quad(p(rr, face, a0), p(rr * 0.9, face, a0), p(rr * 0.9, face, a1), p(rr, face, a1), [1, 0, 0]);
      g.color('#1a1c20'); g.quad(p(rr * 0.9, face, a0), p(rr * 0.9, -W * 0.3, a0), p(rr * 0.9, -W * 0.3, a1), p(rr * 0.9, face, a1), [0, -Math.cos(a0), -Math.sin(a0)]); g.color(metal);
    }
    for (let i = 0; i < segs; i++) { const a0 = (i / segs) * TAU, a1 = ((i + 1) / segs) * TAU, q = (x, a) => [x, Math.cos(a) * rr * 1.03, Math.sin(a) * rr * 1.03]; g.quad(q(face, a0), q(W * 0.45, a0), q(W * 0.45, a1), q(face, a1), [0, Math.cos(a0), Math.sin(a0)]); } // bright outer lip so the rim reads as a rim
    const hub = (r, x) => { for (let i = 0; i < 10; i++) { const a0 = (i / 10) * TAU, a1 = ((i + 1) / 10) * TAU; g.tri([x + 0.02, 0, 0], [x, Math.cos(a0) * r, Math.sin(a0) * r], [x, Math.cos(a1) * r, Math.sin(a1) * r], [1, 0, 0]); } };
    const spoke = (a, w, x0, x1, r0 = rr * 0.2, r1 = rr * 0.9) => g.beam([x0, Math.cos(a) * r0, Math.sin(a) * r0], [x1, Math.cos(a) * r1, Math.sin(a) * r1], w, 0.05);
    if (style === 'aero' || style === 'steel') {
      for (let i = 0; i < segs; i++) { const a0 = (i / segs) * TAU, a1 = ((i + 1) / segs) * TAU; g.tri([face * 0.6, 0, 0], [face * 0.9, Math.cos(a0) * rr * 0.9, Math.sin(a0) * rr * 0.9], [face * 0.9, Math.cos(a1) * rr * 0.9, Math.sin(a1) * rr * 0.9], [1, 0, 0]); }
      g.color(style === 'aero' ? '#36e6ff' : '#3a3d42');
      for (let k = 0; k < (style === 'aero' ? 5 : 8); k++) { const a = (k / (style === 'aero' ? 5 : 8)) * TAU; g.cube(face * 0.95, Math.cos(a) * rr * 0.6, Math.sin(a) * rr * 0.6, 0.02, rr * 0.18, rr * 0.18); }
    } else {
      const n = { y5: 5, multi: 10, deep: 5, mesh: 14, offroad: 6, rally: 6 }[style] || 5;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU;
        if (style === 'y5') { spoke(a - 0.12, rr * 0.13, face * 0.7, face * 0.95, rr * 0.25); spoke(a + 0.12, rr * 0.13, face * 0.7, face * 0.95, rr * 0.25); }
        else if (style === 'mesh') { spoke(a, rr * 0.06, face * 0.8, face * 0.95); spoke(a + 0.4, rr * 0.06, face * 0.8, face * 0.95); }
        else spoke(a, rr * ({ multi: 0.08, deep: 0.2, offroad: 0.22, rally: 0.16 }[style] || 0.15), face * 0.65, face * 0.95);
      }
      if (style === 'offroad') { g.color('#9aa0a6'); for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; g.cube(face + 0.01, Math.cos(a) * rr * 0.95, Math.sin(a) * rr * 0.95, 0.03, 0.04, 0.04); } }
    }
    g.color(metal); hub(rr * 0.22, face * 0.98);
    if (detail > 0.5) { g.color('#3c3f44'); for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + 0.3; g.cube(face * 1.02, Math.cos(a) * rr * 0.17, Math.sin(a) * rr * 0.17, 0.025, rr * 0.07, rr * 0.07); } }
    return g.build();
  }
  function discGeo(R) { const g = new G.Geo({}); g.color('#4a4d52'); for (let i = 0; i < 16; i++) { const a0 = (i / 16) * TAU, a1 = ((i + 1) / 16) * TAU; const p = (r, x, a) => [x, Math.cos(a) * r, Math.sin(a) * r]; g.quad(p(R * 0.2, 0.02, a0), p(R * 0.55, 0.02, a0), p(R * 0.55, 0.02, a1), p(R * 0.2, 0.02, a1), [1, 0, 0]); } return g.build(); }

  // ---- part helpers
  function box(group, mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); group.add(m);
    if (group.userData.parts) group.userData.parts.push(m); return m;
  }
  function cyl(group, mat, r, h, x, y, z, axis = 'z', seg = 12) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
    if (axis === 'z') m.rotation.x = Math.PI / 2; else if (axis === 'x') m.rotation.z = Math.PI / 2;
    m.position.set(x, y, z); group.add(m);
    if (group.userData.parts) group.userData.parts.push(m); return m;
  }

  // ---- shared booster pieces
  VF.plateMat = new THREE.MeshStandardMaterial({ color: 0xe8e8e0, roughness: 0.6 });
  VF.glassClear = Mt.glassClear.clone(); VF.glassClear.color.set(0x141c26); VF.glassClear.opacity = 0.55; VF.glassClear.envMapIntensity = 0.3; // darker, less hazy: cabin reads through it
  VF.armMat = new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: 0.9, side: THREE.DoubleSide }); // dark wheel-arch liner
  VF.mirrorGlass = new THREE.MeshStandardMaterial({ color: 0x1b2631, metalness: 0.6, roughness: 0.2 });
  VF.plates = {};
  VF.plateFor = function (def, rear) { // tiny pixel-font number plate: white front, yellow rear
    const h = [...def.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 11), L = 'ABCDEFGHJKLMNOPRSTUVWXYZ';
    const txt = L[h % 24] + L[(h >> 5) % 24] + String(10 + (h >> 3) % 90) + ' ' + L[(h >> 9) % 24] + L[(h >> 13) % 24] + L[(h >> 17) % 24], key = txt + (rear ? 'r' : 'f');
    if (!VF.plates[key]) {
      const c = document.createElement('canvas'); c.width = 64; c.height = 16; const g = c.getContext('2d');
      g.fillStyle = rear ? '#f2c230' : '#ecebe4'; g.fillRect(0, 0, 64, 16); g.fillStyle = '#1d3f9a'; g.fillRect(0, 0, 5, 16); g.fillStyle = '#151515'; g.fillRect(0, 0, 64, 1); g.fillRect(0, 15, 64, 1);
      G.Pix.draw(g, txt, 8, 4, 1, '#151515', null);
      const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.magFilter = THREE.NearestFilter;
      VF.plates[key] = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.55 });
    }
    return VF.plates[key];
  };
  VF.nozzleGeo = new THREE.CylinderGeometry(0.058, 0.092, 0.24, 14, 1, true);
  VF.nozzleMat = new THREE.MeshStandardMaterial({ color: 0x2a2c30, metalness: 0.85, roughness: 0.35, side: THREE.DoubleSide });
  VF.ringGeo = new THREE.CircleGeometry(0.056, 14);
  VF.ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.55, 0.2) });
  VF.plumeGeo = (() => { const g = new THREE.PlaneGeometry(0.62, 3.0); g.translate(0, 1.5, 0); g.rotateX(-Math.PI / 2); return g; })();
  VF.plumeMaterial = function (hex) {
    return new THREE.ShaderMaterial({
      uniforms: { uI: { value: 0 }, uT: { value: 0 }, uCol: { value: new THREE.Color(hex) } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uI; uniform float uT; uniform vec3 uCol; varying vec2 vUv;
        void main(){
          float x = (vUv.x - 0.5) * 2.0, y = vUv.y;
          float w = mix(0.62, 0.06, y);
          float core = exp(-x * x / (w * w * 0.12)), outer = exp(-x * x / (w * w * 0.7));
          float diam = 0.7 + 0.3 * cos(y * 36.0 - uT * 55.0);
          float flick = 0.85 + 0.15 * sin(uT * 73.0 + y * 13.0);
          float fade = pow(1.0 - y, 1.25);
          vec3 col = mix(uCol * 1.6, vec3(1.0, 0.97, 0.92) * 3.2, core * (1.0 - y * 0.7));
          col = mix(col, vec3(1.0, 0.45, 0.15) * 1.6, smoothstep(0.45, 1.0, y) * (1.0 - core));
          float a = (outer * 0.6 + core) * fade * diam * flick * uI;
          gl_FragColor = vec4(col * a, 1.0);
        }`,
    });
  };

  // ---- full vehicle
  VF.build = function (def, cfg = {}, opts = {}) {
    const detail = opts.detail != null ? opts.detail : 1;
    const b = def.body, p = Object.assign({}, def.parts || {}, opts.parts || {});
    const paintHex = cfg.paint || def.paint || '#888', livery = cfg.livery || 'none', accent = cfg.accent || def.accent || '#111';
    const paint = Mt.paint(paintHex, livery, accent, { unique: !!opts.uniquePaint, belt: (b.belt[0] + b.belt[1]) / 2 - 0.05, len: b.L, sheet: cfg.sheet });
    if (cfg.golden) { paint.metalness = 0.95; paint.roughness = 0.18; }
    const glass = (opts.clearGlass && !p.tint) ? VF.glassClear : Mt.glass;
    const root = new THREE.Group(), chassis = new THREE.Group();
    root.add(chassis);
    const { panels: pg, prof, shell } = VF.bodyGeometry(def, detail);
    if (shell) { const sm = new THREE.Mesh(shell, VF.shellMat || (VF.shellMat = new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 1, metalness: 0, side: THREE.DoubleSide, flatShading: true }))); sm.name = 'shell'; sm.receiveShadow = true; chassis.add(sm); }
    const panels = pg.map(pn => {
      const mesh = new THREE.Mesh(pn.geo, pn.kind === 'glass' ? glass : pn.kind === 'trim' ? Mt.trim : paint);
      mesh.castShadow = pn.kind !== 'glass'; mesh.receiveShadow = true; chassis.add(mesh);
      return { name: pn.name, kind: pn.kind, mesh };
    });
    const body = panels[0].mesh;
    chassis.userData.parts = [];
    const L = b.L, zF = L / 2, zR = -L / 2;
    const front = prof(1), rear = prof(0);
    const tailLight = opts.uniqueLights ? Mt.taillight.clone() : Mt.taillight;
    const headLight = opts.uniqueLights ? Mt.headlight.clone() : Mt.headlight;
    const lights = { head: headLight, tail: tailLight, headPos: [], tailPos: [] };
    const carbon = Mt.carbon, trim = Mt.trim, chrome = Mt.chrome;

    // headlights
    const hy = Math.max(front.ybot + 0.1, front.ytop - 0.09), hx = front.hw * 0.62, hz = zF + 0.01;
    for (const s of [-1, 1]) {
      const x = s * hx;
      switch (p.head) {
        case 'round': cyl(chassis, chrome, 0.11, 0.06, x, hy, hz, 'z', 16); cyl(chassis, headLight, 0.09, 0.07, x, hy, hz + 0.01, 'z', 16); cyl(chassis, headLight, 0.07, 0.07, x - s * 0.24, hy - 0.02, hz - 0.03, 'z', 12); break;
        case 'popup': box(chassis, headLight, 0.42, 0.05, 0.06, x, hy + 0.02, hz - 0.02, 0, -s * 0.15); box(chassis, trim, 0.44, 0.1, 0.06, x, hy - 0.05, hz - 0.03, 0, -s * 0.15); break;
        case 'bar': if (s > 0) box(chassis, headLight, front.hw * 1.7, 0.035, 0.05, 0, hy + 0.02, hz + 0.02); break;
        case 'quad': box(chassis, headLight, 0.2, 0.1, 0.05, x, hy, hz); box(chassis, headLight, 0.16, 0.08, 0.05, x - s * 0.24, hy, hz - 0.02); break;
        case 'square': box(chassis, trim, 0.38, 0.2, 0.05, x, hy, hz - 0.01); box(chassis, headLight, 0.32, 0.14, 0.06, x, hy, hz); break;
        case 'yshape': box(chassis, trim, 0.5, 0.1, 0.06, x, hy, hz - 0.02, 0, -s * 0.3); box(chassis, headLight, 0.3, 0.025, 0.07, x - s * 0.06, hy + 0.02, hz, 0, -s * 0.3, s * 0.35); box(chassis, headLight, 0.3, 0.025, 0.07, x - s * 0.06, hy - 0.02, hz, 0, -s * 0.3, -s * 0.35); break;
        case 'none': break;
        case 'dots': box(chassis, trim, 0.3, 0.16, 0.05, x, hy, hz - 0.01, 0, -s * 0.2); for (const [dx, dy] of [[-0.06, 0.035], [0.06, 0.035], [-0.06, -0.035], [0.06, -0.035]]) box(chassis, headLight, 0.05, 0.04, 0.06, x + dx, hy + dy, hz, 0, -s * 0.2); break;
        default: box(chassis, trim, 0.56, 0.12, 0.06, x, hy, hz - 0.02, 0, -s * 0.22); box(chassis, headLight, 0.5, 0.05, 0.07, x, hy + 0.01, hz, 0, -s * 0.22);
      }
      lights.headPos.push([x, hy, hz + 0.05]);
    }
    for (const s of [-1, 1]) { box(chassis, Mt.indicator, 0.11, 0.045, 0.05, s * front.hw * 0.86, hy - 0.02, hz - 0.03); } // indicators
    // grille
    if (!p.swan) box(chassis, trim, front.hw * 0.86, Math.max(0.08, (hy - front.ybot) * 0.5), 0.04, 0, front.ybot + (hy - front.ybot) * 0.38, zF + 0.012);
    if (!p.swan) for (let k = -2; k <= 2; k++) box(chassis, chrome, front.hw * 0.8, 0.012, 0.045, 0, front.ybot + (hy - front.ybot) * (0.24 + k * 0.05 + 0.1), zF + 0.016);
    // dark lower lip + sills give the body a clear base line
    box(chassis, trim, front.hw * 1.84, 0.07, 0.12, 0, front.ybot + 0.03, zF - 0.03); box(chassis, trim, rear.hw * 1.84, 0.07, 0.12, 0, rear.ybot + 0.03, zR + 0.03);
    { const sp = prof(0.5), sl = Math.max(0.4, b.WB - 2 * (b.wheelR + 0.12)); for (const s of [-1, 1]) box(chassis, trim, 0.05, 0.08, sl, s * (sp.hw * 0.98), sp.ybot + 0.04, b.wheelZ); }
    // taillights
    const ty = Math.max(rear.ybot + 0.12, Math.min(rear.ytop - 0.11, rear.ybelt - 0.05)), tx = rear.hw * 0.64, tz = zR + 0.01;
    for (const s of [-1, 1]) {
      const x = s * tx;
      switch (p.tail) {
        case 'none': break;
        case 'bar': if (s > 0) { box(chassis, tailLight, rear.hw * 1.8, 0.05, 0.05, 0, ty, tz - 0.02); } break;
        case 'twin': cyl(chassis, tailLight, 0.085, 0.05, x, ty, tz - 0.02, 'z'); cyl(chassis, tailLight, 0.085, 0.05, x - s * 0.24, ty, tz - 0.02, 'z'); break;
        case 'quadRound': cyl(chassis, tailLight, 0.075, 0.05, x, ty, tz - 0.02, 'z'); cyl(chassis, tailLight, 0.075, 0.05, x - s * 0.2, ty, tz - 0.02, 'z'); break;
        case 'split': box(chassis, tailLight, 0.34, 0.06, 0.05, x, ty, tz - 0.02); box(chassis, tailLight, 0.06, 0.2, 0.05, x + s * 0.16, ty + 0.07, tz - 0.02); break;
        default: box(chassis, trim, 0.36, 0.2, 0.04, x, ty, tz - 0.01); box(chassis, tailLight, 0.3, 0.15, 0.05, x, ty, tz - 0.02);
      }
      lights.tailPos.push([x, ty, tz - 0.05]);
    }
    for (const s of [-1, 1]) box(chassis, Mt.indicator, 0.1, 0.04, 0.045, s * rear.hw * 0.87, ty - 0.03, tz - 0.015);
    // plates
    box(chassis, VF.plateFor(def, true), 0.5, 0.12, 0.02, 0, rear.ybot + 0.2, zR - 0.01);
    // aero & body parts
    const deck = prof(0.06);
    if (p.splitter) box(chassis, carbon, front.hw * 1.8, 0.03, 0.3, 0, front.ybot - 0.02, zF - 0.12);
    if (p.diffuser) { box(chassis, carbon, rear.hw * 1.5, 0.03, 0.4, 0, rear.ybot - 0.02, zR + 0.2); for (let k = -2; k <= 2; k++) box(chassis, carbon, 0.02, 0.12, 0.36, k * 0.22, rear.ybot + 0.04, zR + 0.2); }
    if (p.wing === 'big' || p.wing === 'gt') {
      const wy = deck.ytop + (p.wing === 'big' ? 0.36 : 0.26), wz = zR + 0.32;
      for (const s of [-1, 1]) box(chassis, carbon, 0.04, wy - deck.ytop, 0.12, s * deck.hw * 0.55, (wy + deck.ytop) / 2, wz + 0.04);
      box(chassis, carbon, deck.hw * 1.9, 0.035, 0.36, 0, wy, wz, -0.12);
      for (const s of [-1, 1]) box(chassis, carbon, 0.025, 0.16, 0.42, s * deck.hw * 0.96, wy + 0.03, wz);
    } else if (p.wing === 'ducktail') {
      box(chassis, paint, deck.hw * 1.7, 0.05, 0.18, 0, deck.ytop + 0.04, zR + 0.12, 0.35);
    } else if (p.wing === 'roof') {
      const rp = prof(b.rw ? b.rw[0] + 0.005 : 0.05);
      box(chassis, paint, rp.rw * 2.0, 0.035, 0.26, 0, rp.ytop + 0.02, rp.z - 0.06, 0.18);
    }
    if (p.hoodScoop) { const hp = prof(0.8); box(chassis, trim, 0.52, 0.09, 0.55, 0, hp.ytop + 0.05, hp.z); box(chassis, paint, 0.58, 0.07, 0.6, 0, hp.ytop + 0.02, hp.z); }
    if (p.roofScoop) { const rp = prof((b.ws[1] + b.rw[1]) / 2 + 0.06); box(chassis, paint, 0.32, 0.1, 0.4, 0, rp.ytop + 0.06, rp.z); box(chassis, trim, 0.26, 0.06, 0.02, 0, rp.ytop + 0.07, rp.z + 0.2); }
    if (p.sideIntake) for (const s of [-1, 1]) { const ip = prof(0.36); box(chassis, trim, 0.04, 0.16, 0.5, s * (ip.hw + 0.005), ip.ybot + (ip.ybelt - ip.ybot) * 0.55, ip.z); }
    // ---- performance mods, made visible
    // ---- hover cars (M.O.O.N. aliens): glowing pads underneath, side thruster pods (wheels are hidden after they're built)
    if (p.hover) { const gm = VF.hoverMat || (VF.hoverMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2.4, 0.9) })); const mp = prof(0.5);
      for (const z of [b.WB / 2 - 0.2, -b.WB / 2 + 0.2]) { const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.08, 14), gm); pad.position.set(0, mp.ybot - 0.02, z + b.wheelZ); chassis.add(pad); }
      for (const s of [-1, 1]) { const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 1.4, 4, 8).rotateX(Math.PI / 2), Mt.chrome); pod.position.set(s * (mp.hw + 0.12), mp.ybot + 0.25, -0.3); chassis.add(pod); chassis.userData.parts.push(pod); const fl = new THREE.Mesh(new THREE.CircleGeometry(0.17, 10), gm); fl.position.set(s * (mp.hw + 0.12), mp.ybot + 0.25, -1.06); fl.rotation.y = Math.PI; chassis.add(fl); } }
    // ---- signature details of the Mythic lookalikes
    if (p.horseshoe) { const r = Math.min(0.2, (hy - front.ybot) * 0.55); const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.025, 6, 18, Math.PI * 1.25), chrome); ring.rotation.z = -Math.PI * 0.125 - Math.PI / 2 + Math.PI; ring.position.set(0, front.ybot + r + 0.05, zF + 0.02); chassis.add(ring); chassis.userData.parts.push(ring); box(chassis, trim, r * 1.5, r * 1.5, 0.03, 0, front.ybot + r + 0.05, zF + 0.005); }
    if (p.cline) for (const s of [-1, 1]) { // the big chrome C sweeping round the door
      const pts = [], cp = prof(0.5); for (let k = 0; k <= 10; k++) { const a = -Math.PI / 2 + (k / 10) * Math.PI; pts.push(new THREE.Vector3(s * (cp.hw + 0.015), cp.ybot + 0.12 + (cp.ybelt - cp.ybot) * 0.45 * (1 + Math.sin(a)), cp.z - 0.25 + Math.cos(a) * 0.6 * -1 + 0.6)); }
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.03, 5, false), chrome); chassis.add(tube); chassis.userData.parts.push(tube);
    }
    if (p.sharkFin) { const fp = prof(0.12), rp = prof(b.rw ? b.rw[0] + 0.03 : 0.3); const g = new THREE.Shape(); g.moveTo(0, 0); g.lineTo(rp.z - fp.z, 0); g.lineTo(0, Math.max(0.12, rp.ytop - fp.ytop) + 0.06); g.lineTo(0, 0); const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(g, { depth: 0.03, bevelEnabled: false }), paint); fin.rotation.y = -Math.PI / 2; fin.position.set(-0.015, fp.ytop - 0.01, fp.z); chassis.add(fin); chassis.userData.parts.push(fin); }
    if (p.louvres) { const lp0 = prof(0.12), lp1 = prof(b.rw ? Math.max(0.15, b.rw[0] - 0.02) : 0.3); for (let k = 0; k < 6; k++) { const q = (k + 0.5) / 6, lp = prof(0.12 + (lp1.z - lp0.z) / b.L * q); box(chassis, trim, lp.hw * 1.2, 0.025, 0.05, 0, lp.ytop + 0.02, lp.z, -0.3); } }
    if (p.moneyCharm) { // Golden Piggy charm: a little gold piggy bank on the bonnet
      const hp = prof(0.93), gold = VF.emblemMat || (VF.emblemMat = new THREE.MeshStandardMaterial({ color: 0xf6c94a, metalness: 0.85, roughness: 0.25, emissive: 0x5a3a00 }));
      const dark = VF.piggyDark || (VF.piggyDark = new THREE.MeshStandardMaterial({ color: 0x2a1a08, roughness: 0.6 }));
      const g = new THREE.Group(); g.position.set(0, hp.ytop - 0.01, hp.z); g.scale.setScalar(1.5); chassis.add(g);
      const E = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m; };
      E(new THREE.SphereGeometry(0.08, 14, 10), gold, 0, 0.1, 0, 1, 0.85, 1.25);                     // body
      E(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12), gold, 0, 0.1, 0.105).rotation.x = Math.PI / 2; // snout
      E(new THREE.SphereGeometry(0.009, 6, 5), dark, -0.012, 0.1, 0.121); E(new THREE.SphereGeometry(0.009, 6, 5), dark, 0.012, 0.1, 0.121); // nostrils
      E(new THREE.ConeGeometry(0.022, 0.04, 4), gold, -0.04, 0.165, 0.05); E(new THREE.ConeGeometry(0.022, 0.04, 4), gold, 0.04, 0.165, 0.05); // ears
      for (const [x, z] of [[-0.04, 0.05], [0.04, 0.05], [-0.04, -0.05], [0.04, -0.05]]) E(new THREE.CylinderGeometry(0.016, 0.016, 0.05, 8), gold, x, 0.03, z); // legs
      E(new THREE.BoxGeometry(0.045, 0.006, 0.01), dark, 0, 0.168, -0.01);                              // coin slot
      E(new THREE.SphereGeometry(0.008, 6, 5), dark, -0.03, 0.125, 0.085); E(new THREE.SphereGeometry(0.008, 6, 5), dark, 0.03, 0.125, 0.085); // eyes
    }
    if (p.secondLife) { // Second Life charm: a gold extra-life token standing on the bonnet
      const hp = prof(0.93), gold = VF.emblemMat || (VF.emblemMat = new THREE.MeshStandardMaterial({ color: 0xf6c94a, metalness: 0.85, roughness: 0.25, emissive: 0x5a3a00 }));
      const red = VF.tokenRed || (VF.tokenRed = new THREE.MeshStandardMaterial({ color: 0xe8384a, metalness: 0.2, roughness: 0.4, emissive: 0x3a0008 }));
      const g = new THREE.Group(); g.position.set(0, hp.ytop - 0.01, hp.z); g.scale.setScalar(1.5); chassis.add(g); chassis.userData.emblem = g;
      const E = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m; };
      E(new THREE.CylinderGeometry(0.03, 0.04, 0.03, 10), gold, 0, 0.015, 0);                                // little stand
      E(new THREE.CylinderGeometry(0.085, 0.085, 0.022, 20), gold, 0, 0.115, 0, Math.PI / 2);                // the coin, standing up and facing forward
      E(new THREE.TorusGeometry(0.075, 0.008, 6, 20), gold, 0, 0.115, 0);                                    // raised rim
      const heart = new THREE.Shape(); heart.moveTo(0, -0.04); heart.bezierCurveTo(-0.06, 0, -0.04, 0.045, 0, 0.022); heart.bezierCurveTo(0.04, 0.045, 0.06, 0, 0, -0.04);
      const hg = new THREE.ExtrudeGeometry(heart, { depth: 0.008, bevelEnabled: false, curveSegments: 6 });
      for (const s of [-1, 1]) { const h = E(hg, red, 0, 0.115, s * 0.012, 0, s < 0 ? Math.PI : 0); h.position.z = s * 0.011 + (s < 0 ? -0.008 : 0) * 0; } // a heart on both faces
    }
    if (p.hoodVents) { const hp = prof(0.74); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) box(chassis, trim, 0.26, 0.03, 0.05, s * hp.hw * 0.42, hp.ytop + 0.03, hp.z - 0.12 + k * 0.1); }
    if (p.blower) {
      const hp = prof(0.76), y = hp.ytop;
      box(chassis, chrome, 0.46, 0.22, 0.52, 0, y + 0.1, hp.z); box(chassis, chrome, 0.52, 0.05, 0.58, 0, y + 0.23, hp.z);
      box(chassis, trim, 0.36, 0.22, 0.36, 0, y + 0.37, hp.z + 0.05); box(chassis, chrome, 0.4, 0.05, 0.4, 0, y + 0.5, hp.z + 0.05);
      for (const s of [-1, 1]) box(chassis, chrome, 0.07, 0.2, 0.07, s * 0.13, y + 0.32, hp.z + 0.3);
    }
    if (p.intercooler) {
      const big = p.intercooler > 1, w = front.hw * (big ? 1.5 : 1.15), y = front.ybot + (big ? 0.15 : 0.12);
      box(chassis, chrome, w, big ? 0.2 : 0.14, 0.06, 0, y, zF + 0.005);
      for (let k = 0; k < (big ? 6 : 4); k++) box(chassis, trim, w * 0.96, 0.012, 0.07, 0, y - (big ? 0.075 : 0.05) + k * 0.03, zF + 0.01);
    }
    if (p.nos) {
      const dp = prof(0.13), n = p.nos > 1 ? 3 : 2, nm = new THREE.MeshStandardMaterial({ color: p.nos > 1 ? 0x7a3cff : 0x2a6aff, metalness: 0.55, roughness: 0.3 });
      for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * 0.25; cyl(chassis, nm, 0.09, 0.66, x, dp.ytop + 0.1, dp.z + 0.02, 'z'); cyl(chassis, chrome, 0.035, 0.1, x, dp.ytop + 0.1, dp.z + 0.4, 'z'); }
      for (const dz of [-0.18, 0.18]) box(chassis, trim, n * 0.25 + 0.06, 0.03, 0.05, 0, dp.ytop + 0.2, dp.z + dz);
    }
    if (p.bullbar) {
      const y0 = front.ybot + 0.06, y1 = Math.max(front.ybot + 0.5, hy + 0.12);
      for (const s of [-1, 1]) { box(chassis, trim, 0.07, y1 - y0, 0.07, s * front.hw * 0.6, (y0 + y1) / 2, zF + 0.16); box(chassis, trim, 0.06, 0.06, 0.2, s * front.hw * 0.6, y0 + 0.12, zF + 0.06); }
      box(chassis, trim, front.hw * 1.3, 0.07, 0.07, 0, y1, zF + 0.16); box(chassis, trim, front.hw * 1.55, 0.08, 0.08, 0, y0 + 0.1, zF + 0.18);
    }
    if (p.plates) {
      const mp = prof(0.5), steel = new THREE.MeshStandardMaterial({ color: 0x5c6064, metalness: 0.7, roughness: 0.45, flatShading: true }), hgt = (mp.ybelt - mp.ybot) * 0.62;
      for (const s of [-1, 1]) { box(chassis, steel, 0.04, hgt, b.WB * 0.78, s * (mp.hw + 0.03), mp.ybot + hgt / 2 + 0.06, b.wheelZ); for (let k = -2; k <= 2; k++) box(chassis, chrome, 0.05, 0.035, 0.035, s * (mp.hw + 0.055), mp.ybot + hgt + 0.02, b.wheelZ + k * b.WB * 0.17); }
    }
    if (p.cage && b.ws) {
      const r0 = prof(b.ws[1] + 0.02), r1 = prof(b.rw ? b.rw[1] - 0.02 : 0.25), len = r0.z - r1.z, zc = (r0.z + r1.z) / 2, y = Math.max(r0.ytop, r1.ytop) + 0.1;
      for (const s of [-1, 1]) { box(chassis, trim, 0.05, 0.05, len, s * r0.rw * 0.85, y, zc); for (const z of [r0.z, r1.z]) box(chassis, trim, 0.05, 0.12, 0.05, s * r0.rw * 0.85, y - 0.06, z); }
      for (let k = 0; k < 4; k++) box(chassis, trim, r0.rw * 1.7, 0.04, 0.04, 0, y, r1.z + (k / 3) * len);
    }
    // ---- rally details (only on rally / off-road cars): mud flaps, lamp pods, door number roundels
    if (detail > 0.5 && (p.rally || p.offroad || p.tire === 'mud' || (def.stats && def.stats.offroad))) {
      const hash = [...def.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
      for (const [zw, back] of [[b.wheelZ + b.WB / 2, false], [b.wheelZ - b.WB / 2, true]]) for (const sx of [-1, 1])
        box(chassis, trim, b.wheelW * 0.95, 0.24, 0.03, sx * b.track, b.wheelR * 0.52, zw - (b.wheelR + 0.07) * (back ? 1 : 1));
      {
        const hp = prof(0.9), y = hp.ytop + 0.08, n = hash % 2 ? 4 : 2, sp = front.hw * (n === 4 ? 0.42 : 0.6);
        box(chassis, trim, sp * (n - 1) + 0.24, 0.05, 0.08, 0, y - 0.07, hp.z + 0.02);
        for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * sp; cyl(chassis, trim, 0.085, 0.08, x, y, hp.z + 0.04, 'z', 12); cyl(chassis, headLight, 0.07, 0.085, x, y, hp.z + 0.05, 'z', 12); }
      }
      if (!VF.numTex) VF.numTex = {};
      const num = 1 + hash % 99, key = String(num);
      if (!VF.numTex[key]) {
        const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
        g.fillStyle = '#f2efe6'; g.beginPath(); g.arc(32, 32, 30, 0, TAU); g.fill(); g.lineWidth = 4; g.strokeStyle = '#151515'; g.stroke();
        const t = key, sc = t.length > 1 ? 4 : 5; G.Pix.draw(g, t, 32 - G.Pix.width(t, sc) / 2, 32 - 3.5 * sc, sc, '#151515', null);
        const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.magFilter = THREE.NearestFilter;
        VF.numTex[key] = new THREE.MeshStandardMaterial({ map: tx, transparent: true, roughness: 0.6, alphaTest: 0.5 });
      }
      const dp = prof(b.side ? (b.side[0] + Math.min(b.side[1], b.ws ? b.ws[0] : 1)) / 2 : 0.45), dy = dp.ybot + (dp.ybelt - dp.ybot) * 0.55, R = Math.min(0.24, (dp.ybelt - dp.ybot) * 0.36);
      for (const sx of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(R * 2, R * 2), VF.numTex[key]); m.position.set(sx * (dp.hw + 0.008), dy, dp.z); m.rotation.y = sx * Math.PI / 2; chassis.add(m); }
    }
    if (p.mirrors !== false && b.ws && !b.open) { const mp = prof(b.ws[0] - 0.02); for (const s of [-1, 1]) { box(chassis, paint, 0.2, 0.1, 0.12, s * (mp.hw + 0.07), mp.ybelt + 0.1, mp.z); box(chassis, VF.mirrorGlass, 0.17, 0.075, 0.012, s * (mp.hw + 0.07), mp.ybelt + 0.1, mp.z - 0.066); box(chassis, trim, 0.03, 0.03, 0.08, s * (mp.hw + 0.01), mp.ybelt + 0.06, mp.z); } }
    if (p.lightbar === 'police') {
      const rp = prof((b.ws[1] + b.side[0]) / 2 + 0.06); box(chassis, Mt.trim, rp.rw * 1.5, 0.08, 0.3, 0, rp.ytop + 0.07, rp.z);
      const red = new THREE.MeshBasicMaterial({ color: 0xff2020 }), blue = new THREE.MeshBasicMaterial({ color: 0x2050ff });
      box(chassis, red, rp.rw * 0.66, 0.11, 0.26, rp.rw * 0.38, rp.ytop + 0.15, rp.z); box(chassis, blue, rp.rw * 0.66, 0.11, 0.26, -rp.rw * 0.38, rp.ytop + 0.15, rp.z);
      box(chassis, Mt.trim, rp.rw * 1.62, 0.025, 0.34, 0, rp.ytop + 0.12, rp.z); box(chassis, headLight, 0.14, 0.1, 0.27, 0, rp.ytop + 0.15, rp.z); // base + white takedown lamp
      for (const s of [-1, 1]) box(chassis, Mt.trim, 0.04, 0.13, 0.3, s * rp.rw * 0.74, rp.ytop + 0.13, rp.z);
      box(chassis, red, 0.2, 0.05, 0.05, -front.hw * 0.3, hy - 0.04, zF + 0.025); box(chassis, blue, 0.2, 0.05, 0.05, front.hw * 0.3, hy - 0.04, zF + 0.025); // grille LEDs
      { const dk = prof(0.1); box(chassis, red, 0.26, 0.04, 0.05, -dk.hw * 0.32, dk.ytop + 0.02, dk.z); box(chassis, blue, 0.26, 0.04, 0.05, dk.hw * 0.32, dk.ytop + 0.02, dk.z); } // rear deck LEDs
      lights.police = [red, blue];
    }
    if (p.lightbar === true) { const rp = prof(b.ws[1] - 0.01); box(chassis, trim, rp.rw * 1.9, 0.08, 0.1, 0, rp.ytop + 0.1, rp.z); for (let k = -4; k <= 4; k++) box(chassis, headLight, 0.12, 0.05, 0.03, k * rp.rw * 0.2, rp.ytop + 0.1, rp.z + 0.05); for (const s of [-1, 1]) box(chassis, trim, 0.04, 0.12, 0.04, s * rp.rw * 0.8, rp.ytop + 0.03, rp.z); }
    if (p.lightpod) { const hp = prof(0.94); box(chassis, trim, hp.hw * 1.4, 0.05, 0.05, 0, hp.ytop + 0.12, hp.z); for (let k = 0; k < 4; k++) { const x = (k - 1.5) * hp.hw * 0.42; cyl(chassis, trim, 0.09, 0.08, x, hp.ytop + 0.2, hp.z, 'z'); cyl(chassis, headLight, 0.075, 0.09, x, hp.ytop + 0.2, hp.z + 0.01, 'z'); } }
    if (p.rack) { const rp = prof((b.side[0] + b.side[1]) / 2); for (const s of [-1, 1]) box(chassis, trim, 0.05, 0.05, (b.side[1] - b.side[0]) * L * 0.9, s * rp.rw * 0.85, rp.ytop + 0.1, rp.z); for (let k = -2; k <= 2; k++) box(chassis, trim, rp.rw * 1.7, 0.04, 0.04, 0, rp.ytop + 0.12, rp.z + k * 0.35); }
    if (p.snorkel) { const sp = prof(b.ws[0]); box(chassis, trim, 0.1, (sp.ytop - sp.ybelt) + 0.25, 0.1, sp.hw + 0.06, (sp.ytop + sp.ybelt) / 2 + 0.05, sp.z); }
    if (p.mudflaps) for (const s of [-1, 1]) for (const zw of [b.wheelZ + b.WB / 2, b.wheelZ - b.WB / 2]) box(chassis, trim, 0.32, 0.26, 0.02, s * b.track, b.clear + 0.1, zw - b.wheelR - 0.12);
    if (p.taxiSign) { const rp = prof((b.side[0] + b.side[1]) / 2); box(chassis, Mt.trim, 0.7, 0.04, 0.3, 0, rp.ytop + 0.03, rp.z); const sign = box(chassis, Mt.lamp, 0.62, 0.18, 0.24, 0, rp.ytop + 0.13, rp.z); lights.taxi = sign; }
    // ---- extra detail: trim, handles, skirts, canards, third brake light, grille slats, plate, antenna
    {
      const sd = b.side && b.side[1] > b.side[0] + 0.05 ? b.side : null;
      if (sd) {
        const zA = -L / 2 + sd[0] * L, zB = -L / 2 + sd[1] * L, pm = prof((sd[0] + sd[1]) / 2);
        for (const s of [-1, 1]) {
          box(chassis, Mt.trim, 0.03, 0.035, zB - zA, s * (pm.hw * 0.955 + 0.012), pm.ybelt + 0.012, (zA + zB) / 2);
          const hp = prof(Math.min(sd[1] - 0.04, (sd[0] + (b.ws ? b.ws[0] : sd[1])) / 2));
          box(chassis, Mt.chrome, 0.03, 0.025, 0.14, s * (hp.hw + 0.012), hp.ybelt - 0.13, hp.z);
        }
      }
      if (p.skirts) for (const s of [-1, 1]) { const sp = prof(0.5); box(chassis, Mt.carbon, 0.05, 0.08, b.WB - b.wheelR * 2.2, s * (sp.hw + 0.02), sp.ybot + 0.03, b.wheelZ); }
      if (p.canards) for (const s of [-1, 1]) box(chassis, Mt.carbon, 0.16, 0.02, 0.22, s * front.hw * 0.92, front.ybot + 0.18, zF - 0.18, 0, 0, s * 0.35);
      if (b.rw && b.rw[1] > b.rw[0] + 0.02) { const rp = prof(b.rw[1] - 0.01); box(chassis, tailLight, rp.rw * 0.8, 0.025, 0.03, 0, rp.ytop - 0.03, rp.z); }
      const gh = Math.max(0.08, (hy - front.ybot) * 0.55);
      for (let k = 0; k < 3; k++) box(chassis, Mt.chrome, front.hw * 0.82, 0.012, 0.02, 0, front.ybot + (hy - front.ybot) * 0.35 - gh / 2 + (k + 0.5) * gh / 3, zF - 0.035);
      box(chassis, VF.plateFor(def, false), 0.46, 0.11, 0.02, 0, front.ybot + 0.12, zF - 0.02); box(chassis, Mt.chrome, 0.07, 0.045, 0.02, 0, hy - 0.01, zF - 0.02); // badge
      if (detail > 0.5 && b.top.length > 3) { const rp = prof(b.rw ? Math.min(0.95, b.rw[1] + 0.03) : 0.25); box(chassis, Mt.trim, 0.05, 0.06, 0.16, 0, rp.ytop + 0.03, rp.z); }
    }
    // ---- special-car hardware (15d_specials.js): animated by 17c_specials.js through visual.spec
    const spec = {};
    if (p.swan) { // the Swanmobile: a swan pedalo on wheels. Neck and head at the front, fanned tail, wings that fold up the sides and spread to fly (17_vehicle.js)
      const orange = Mt.paint(def.accent || '#ff8a1a', 'none', '#111'), black = Mt.trim, S3 = (x, y, z) => new THREE.Vector3(x, y, z);
      const add = (geo, mat, par, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; par.add(m); return m; }; // swan parts never tear off (a snapped neck left the head floating)
      const fp = prof(0.88), y0 = fp.ytop, z0 = fp.z;
      const neck = new THREE.CatmullRomCurve3([S3(0, y0 - 0.15, z0 - 0.3), S3(0, y0 + 0.45, z0 - 0.05), S3(0, y0 + 0.95, z0 - 0.42), S3(0, y0 + 1.45, z0 - 0.3), S3(0, y0 + 1.68, z0 + 0.02)]);
      add(new THREE.TubeGeometry(neck, 24, 0.14, 8, false), paint, chassis, 0, 0, 0);
      const hy = y0 + 1.74, hz = z0 + 0.1;
      add(new THREE.SphereGeometry(0.22, 12, 10), paint, chassis, 0, hy, hz).scale.set(0.9, 0.95, 1.3);
      add(new THREE.ConeGeometry(0.09, 0.36, 8), orange, chassis, 0, hy - 0.04, hz + 0.42, Math.PI / 2);
      add(new THREE.SphereGeometry(0.075, 8, 6), black, chassis, 0, hy + 0.02, hz + 0.25);
      for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.04, 8, 6), black, chassis, s * 0.17, hy + 0.07, hz + 0.14);
      const tp = prof(0.04); for (let k = -2; k <= 2; k++) add(new THREE.BoxGeometry(0.2, 0.05, 0.55), paint, chassis, k * 0.16, tp.ytop + 0.12 + (2 - Math.abs(k)) * 0.06, tp.z - 0.12, -0.7, k * 0.25, 0); // tail fan
      spec.swanWings = [];
      const mp = prof(0.5);
      for (const s of [-1, 1]) {
        const g = new THREE.Group(); g.position.set(s * (mp.hw - 0.05), mp.ybelt - 0.05, mp.z - 0.1); chassis.add(g);
        for (let k = 0; k < 5; k++) { const span = 1.9 - k * 0.26; add(new THREE.BoxGeometry(span, 0.05, 0.34), paint, g, s * span / 2, 0, 0.45 - k * 0.3, 0, s * (0.08 + k * 0.05), 0); }
        add(new THREE.BoxGeometry(0.5, 0.06, 1.4), paint, g, s * 0.25, 0.01, -0.1);
        g.rotation.z = s * 0.5; g.scale.x = 0.38; spec.swanWings.push(g);
      }
      const cp = prof(0.42); for (const dz of [-0.25, 0.35]) for (const s of [-1, 1]) { add(new THREE.BoxGeometry(0.42, 0.08, 0.42), black, chassis, s * 0.32, cp.ybot + 0.45, cp.z + dz); add(new THREE.BoxGeometry(0.42, 0.42, 0.08), black, chassis, s * 0.32, cp.ybot + 0.66, cp.z + dz - 0.2, -0.15); }
    }
    if (p.saw || p.turret || p.cannon || p.tracks || p.bigRockets || p.springs || p.cozy || p.busStripes || p.armourSlits || p.chainsaws || p.guns) {
      const steel = VF.steelMat || (VF.steelMat = new THREE.MeshStandardMaterial({ color: 0x8a9098, metalness: 0.6, roughness: 0.5, flatShading: true }));
      const dark = Mt.trim, M2 = (geo, mat, par, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; par.add(m); return m; };
      if (p.saw) {
        spec.saws = [];
        const R = 0.46, bladeGeo = new THREE.CylinderGeometry(R, R, 0.04, 24).rotateZ(Math.PI / 2), toothGeo = new THREE.BoxGeometry(0.035, 0.1, 0.1);
        const yS = front.ybot + R * 0.62;
        for (const s of [-1, 1]) {
          const x = s * front.hw * 0.56, z = zF + R * 0.72;
          box(chassis, dark, 0.08, 0.1, R * 1.1, x, yS, zF + 0.1); // arm
          const g = new THREE.Group(); g.position.set(x, yS, z); chassis.add(g);
          const bright = VF.bladeMat || (VF.bladeMat = new THREE.MeshStandardMaterial({ color: 0xd8dde4, metalness: 0.35, roughness: 0.4, emissive: 0x30343a, flatShading: true })); M2(bladeGeo, bright, g, 0, 0, 0); M2(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 10).rotateZ(Math.PI / 2), dark, g, 0, 0, 0);
          for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; M2(toothGeo, bright, g, 0, Math.cos(a) * R, Math.sin(a) * R, a + 0.5); }
          spec.saws.push(g);
        }
        box(chassis, Mt.lamp, front.hw * 1.2, 0.04, 0.04, 0, yS + R + 0.02, zF + R * 0.72); // hazard guard rail
      }
      if (p.turret) {
        const bp = prof(0.16), y0 = Math.max(bp.ybelt, bp.ybot + 0.4);
        M2(new THREE.CylinderGeometry(0.34, 0.42, 0.3, 12), dark, chassis, 0, y0 + 0.15, bp.z); M2(new THREE.CylinderGeometry(0.12, 0.12, 0.6, 8), dark, chassis, 0, y0 + 0.55, bp.z);
        const yaw = new THREE.Group(); yaw.position.set(0, y0 + 0.95, bp.z); yaw.scale.setScalar(1.25); chassis.add(yaw);
        M2(new THREE.BoxGeometry(0.62, 0.36, 0.7), Mt.paint(def.paint || '#666', 'none', '#111'), yaw, 0, 0, 0);
        M2(new THREE.BoxGeometry(0.5, 0.08, 0.6), dark, yaw, 0, 0.2, -0.04);
        for (const s of [-1, 1]) M2(new THREE.CylinderGeometry(0.045, 0.05, 1.0, 8).rotateX(Math.PI / 2), dark, yaw, s * 0.12, 0.02, 0.8);
        M2(new THREE.BoxGeometry(0.1, 0.1, 0.06), Mt.lamp, yaw, 0, 0.2, 0.3);
        spec.turret = yaw; spec.muzzle = [0, 0.02, 1.32];
      }
      if (p.tracks) {
        const tl = b.WB + b.wheelR * 2.3, th = b.wheelR * 2 + 0.12, x = b.track + b.wheelW / 2 - 0.02, tw = b.wheelW + 0.16;
        for (const s of [-1, 1]) {
          box(chassis, dark, tw, th, tl, s * x, th / 2 + 0.02, b.wheelZ);
          for (let k = 0; k < 22; k++) box(chassis, steel, tw + 0.02, 0.05, 0.08, s * x, 0.05, b.wheelZ - tl / 2 + (k + 0.5) * tl / 22);
          box(chassis, Mt.paint(def.paint || '#666', 'none', '#111'), tw + 0.12, 0.06, tl + 0.2, s * x, th + 0.06, b.wheelZ); // fender
        }
      }
      if (p.cannon) {
        const tp = prof(0.42), yaw = new THREE.Group(); yaw.position.set(0, tp.ytop, tp.z); chassis.add(yaw);
        const hull = Mt.paint(def.paint || '#56613f', 'none', '#111');
        M2(new THREE.CylinderGeometry(0.95, 1.15, 0.6, 10), hull, yaw, 0, 0.3, 0);
        M2(new THREE.BoxGeometry(1.6, 0.5, 2.0), hull, yaw, 0, 0.42, 0.15);
        M2(new THREE.CylinderGeometry(0.32, 0.32, 0.3, 10), dark, yaw, 0.45, 0.82, -0.35); // hatch
        M2(new THREE.CylinderGeometry(0.11, 0.14, 3.0, 10).rotateX(Math.PI / 2), dark, yaw, 0, 0.45, 2.55);
        M2(new THREE.CylinderGeometry(0.17, 0.17, 0.35, 10).rotateX(Math.PI / 2), dark, yaw, 0, 0.45, 3.95);
        spec.turret = yaw; spec.muzzle = [0, 0.45, 4.15]; spec.big = true;
      }
      if (p.bigRockets) { // (big trucks: along the bed edges, leaving the middle for a gun)
        const k = p.rocketScale || 1, rp = prof(k > 1 ? 0.1 : 0.2), y = rp.ytop + 0.18 * k, orange = Mt.paint(def.accent || '#ff5a1f', 'none', '#111');
        for (const s of [-1, 1]) {
          const x = s * rp.hw * (k > 1 ? 0.76 : 0.62), g = new THREE.Group(); g.position.set(x, y, rp.z); g.scale.setScalar(k); chassis.add(g);
          M2(new THREE.CylinderGeometry(0.2, 0.2, 1.5, 12).rotateX(Math.PI / 2), steel, g, 0, 0, 0.2);
          M2(new THREE.ConeGeometry(0.2, 0.42, 12).rotateX(Math.PI / 2), orange, g, 0, 0, 1.16);
          M2(new THREE.CylinderGeometry(0.21, 0.21, 0.08, 12).rotateX(Math.PI / 2), orange, g, 0, 0, -0.2);
          M2(new THREE.CylinderGeometry(0.16, 0.24, 0.24, 12).rotateX(Math.PI / 2), dark, g, 0, 0, -0.62);
          for (const r of [0, Math.PI / 2]) M2(new THREE.BoxGeometry(0.02, 0.5, 0.3), orange, g, 0, 0, -0.4, 0, 0, r);
          (spec.boost = spec.boost || []).push([x, y, rp.z - 0.78 * k]);
        }
      }
      if (p.chainsaws) { // two chainsaw bars out front; the chain (teeth) runs round the bar (VF.chainStep, animated in 17c_specials / 18d_chief)
        spec.chains = []; const len = 2.1, hh = 0.2, yS = front.ybot + 0.5, orange = Mt.paint(def.accent || '#d8261e', 'none', '#111'), tGeo = new THREE.BoxGeometry(0.09, 0.07, 0.12);
        for (const s of [-1, 1]) {
          const x = s * front.hw * 0.6, z0 = zF + 0.1;
          box(chassis, orange, 0.42, 0.5, 0.7, x, yS, zF - 0.15); box(chassis, dark, 0.44, 0.1, 0.5, x, yS + 0.3, zF - 0.15); // motor housing
          M2(new THREE.BoxGeometry(0.06, hh * 2, len), steel, chassis, x, yS, z0 + len / 2);
          M2(new THREE.CylinderGeometry(hh, hh, 0.06, 14).rotateZ(Math.PI / 2), steel, chassis, x, yS, z0 + len);
          const tg = new THREE.Group(); tg.position.set(x, yS, z0); chassis.add(tg); const teeth = [];
          for (let k = 0; k < 22; k++) teeth.push(M2(tGeo, dark, tg, 0, 0, 0));
          const c = { teeth, len, r: hh + 0.04, t: s * 0.3 }; VF.chainStep(c, 0); spec.chains.push(c);
        }
      }
      if (p.guns) { // two machine-gun turrets on the cab roof, a cannon on the bed, two rocket pods
        spec.guns = []; const hull = Mt.paint(def.paint || '#111', 'none', '#111'), red = Mt.paint(def.accent || '#d8261e', 'none', '#111');
        const cp = prof(0.69);
        for (const s of [-1, 1]) {
          const yaw = new THREE.Group(); yaw.position.set(s * cp.hw * 0.5, cp.ytop + 0.32, cp.z); chassis.add(yaw);
          M2(new THREE.CylinderGeometry(0.3, 0.36, 0.3, 10), dark, chassis, s * cp.hw * 0.5, cp.ytop + 0.12, cp.z);
          M2(new THREE.BoxGeometry(0.62, 0.38, 0.8), hull, yaw, 0, 0.08, 0); M2(new THREE.BoxGeometry(0.64, 0.06, 0.3), red, yaw, 0, 0.29, -0.1);
          for (const b2 of [-1, 1]) M2(new THREE.CylinderGeometry(0.05, 0.06, 1.1, 8).rotateX(Math.PI / 2), dark, yaw, b2 * 0.13, 0.08, 0.9);
          spec.guns.push({ yaw, muzzle: [0, 0.08, 1.45], kind: 'mg', fireT: 0 });
        }
        const tp = prof(0.3), cy = new THREE.Group(); cy.position.set(0, tp.ytop, tp.z); chassis.add(cy);
        M2(new THREE.CylinderGeometry(0.85, 1.0, 0.55, 12), hull, cy, 0, 0.28, 0); M2(new THREE.BoxGeometry(1.4, 0.5, 1.7), hull, cy, 0, 0.45, 0.1); M2(new THREE.BoxGeometry(1.42, 0.08, 0.5), red, cy, 0, 0.72, -0.3);
        M2(new THREE.CylinderGeometry(0.13, 0.16, 2.8, 10).rotateX(Math.PI / 2), dark, cy, 0, 0.45, 2.2); M2(new THREE.CylinderGeometry(0.2, 0.2, 0.35, 10).rotateX(Math.PI / 2), dark, cy, 0, 0.45, 3.5);
        spec.guns.push({ yaw: cy, muzzle: [0, 0.45, 3.75], kind: 'cannon', fireT: 1 });
        const pp = prof(0.64); // rocket pods hang off the sides of the cab
        for (const s of [-1, 1]) {
          const px = s * (pp.hw + 0.42), yaw = new THREE.Group(); yaw.position.set(px, pp.ybelt + 0.35, pp.z); chassis.add(yaw);
          M2(new THREE.BoxGeometry(0.5, 0.14, 0.3), dark, chassis, s * (pp.hw + 0.2), pp.ybelt + 0.02, pp.z);
          M2(new THREE.BoxGeometry(0.8, 0.62, 1.0), red, yaw, 0, 0, 0);
          for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) M2(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 10).rotateX(Math.PI / 2), dark, yaw, (i - 1) * 0.24, (j - 0.5) * 0.26, 0.5);
          spec.guns.push({ yaw, muzzle: [0, 0, 0.6], kind: 'rocket', fireT: 2 + (s > 0 ? 0.6 : 0) });
        }
      }
      if (p.springs) {
        const rp = prof(0.42), y = rp.ytop, g = new THREE.Group(); g.position.set(0, y, rp.z); chassis.add(g);
        const coil = new THREE.TorusGeometry(0.16, 0.03, 6, 14).rotateX(Math.PI / 2);
        for (let k = 0; k < 6; k++) M2(coil, steel, g, 0, 0.06 + k * 0.08, 0);
        M2(new THREE.SphereGeometry(0.2, 12, 8), Mt.paint(def.accent || '#fff', 'none', '#111'), g, 0, 0.66, 0);
        spec.spring = g;
      }
      if (p.cozy) {
        const yel = Mt.paint(def.accent || '#f2c230', 'none', '#111'), r0 = prof(0.07), r1 = prof(0.67), y = Math.max(r0.ytop, r1.ytop) + 0.04;
        box(chassis, yel, Math.max(r0.hw, r1.hw) * 2.1, 0.08, r1.z - r0.z + 0.24, 0, y, (r0.z + r1.z) / 2);
        for (const s of [-1, 1]) for (const rp of [r0, r1]) M2(new THREE.CylinderGeometry(0.045, 0.045, y - rp.ybelt, 8), yel, chassis, s * rp.hw * 0.86, (y + rp.ybelt) / 2, rp.z);
        const fp = prof(0.97); for (const s of [-1, 1]) { M2(new THREE.SphereGeometry(0.09, 10, 8), Mt.paint('#f4f4f0', 'none', '#111'), chassis, s * fp.hw * 0.45, fp.ytop + 0.05, fp.z); M2(new THREE.SphereGeometry(0.04, 8, 6), dark, chassis, s * fp.hw * 0.45, fp.ytop + 0.06, fp.z + 0.07); } // googly eyes
      }
      if (p.busStripes) {
        for (const s of [-1, 1]) for (const y of [b.belt[0] - 0.12, b.clear + 0.55]) box(chassis, dark, 0.02, 0.07, b.L * 0.96, s * (prof(0.5).hw + 0.01), y, 0);
        const sp = prof(0.74), sx = sp.hw + 0.06;
        M2(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 8).rotateZ(Math.PI / 2), Mt.paint('#c8102e', 'none', '#111'), chassis, -sx - 0.12, b.belt[0] - 0.05, sp.z);
        box(chassis, dark, 0.14, 0.04, 0.04, -sx, b.belt[0] - 0.05, sp.z);
      }
      if (p.armourSlits) { const mp = prof(0.45); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) box(chassis, dark, 0.02, 0.06, 0.34, s * (mp.hw + 0.012), mp.ybelt + 0.25, mp.z - 0.9 + k * 0.8); }
    }
    // ---- rocket boosters (nitro) with a shader plume
    const boosters = spec.boost ? spec.boost.slice() : [];
    for (const s of [-1, 1]) {
      const x = s * rear.hw * 0.42, y = rear.ybot + 0.1, z = zR + 0.02;
      const n = new THREE.Mesh(VF.nozzleGeo, VF.nozzleMat); n.rotation.x = Math.PI / 2; n.position.set(x, y, z - 0.06); chassis.add(n);
      const ring = new THREE.Mesh(VF.ringGeo, VF.ringMat); ring.position.set(x, y, z + 0.03); ring.rotation.y = Math.PI; chassis.add(ring);
      boosters.push([x, y, z - 0.17]);
    }
    const plumeMat = VF.plumeMaterial(p.booster || '#58a8ff');
    const plumeGroup = new THREE.Group();
    for (const [x, y, z] of boosters) for (const rz of [0, Math.PI / 2]) { const m = new THREE.Mesh(VF.plumeGeo, plumeMat); m.position.set(x, y, z); m.rotation.z = rz; m.frustumCulled = false; m.renderOrder = 35; plumeGroup.add(m); }
    plumeGroup.visible = false; chassis.add(plumeGroup);
    // exhausts
    const exh = [];
    const ey = rear.ybot + 0.08, ez = zR - 0.01;
    switch (p.exhaust) {
      case 'quad': for (const x of [-0.32, -0.18, 0.18, 0.32]) exh.push([x, ey, ez]); break;
      case 'twinSide': for (const x of [-rear.hw * 0.72, rear.hw * 0.72]) exh.push([x, ey, ez]); break;
      case 'center': exh.push([-0.08, ey, ez], [0.08, ey, ez]); break;
      case 'none': break;
      default: exh.push([rear.hw * 0.55, ey, ez]);
    }
    for (const e of exh) { cyl(chassis, chrome, 0.05, 0.16, e[0], e[1], e[2] + 0.04, 'z', 10); cyl(chassis, Mt.trim, 0.038, 0.17, e[0], e[1], e[2] + 0.04, 'z', 8); }
    if (!exh.length) exh.push([0, ey, ez]);

    chassis.userData.partsList = chassis.userData.parts; chassis.userData.parts = null;
    const nInner0 = chassis.children.length; // everything from here to the wheels (cabin, driver, wheel wells) is 'inner': it crushes with the body (17a)
    // interior (visible through glass): a real cabin tub + a driver
    if (detail > 0.5 && opts.interior !== false) {
      const sp = prof(b.ws ? b.ws[0] - 0.05 : 0.5), back = prof(b.rw ? Math.min(b.rw[1] + 0.03, 0.4) : 0.25), mid = prof(((b.ws ? b.ws[0] : 0.6) + (b.rw ? b.rw[1] : 0.25)) / 2);
      const z0 = back.z, z1 = sp.z + 0.1, len = z1 - z0, zc = (z0 + z1) / 2, iw = mid.hw * 0.9;
      const floor = mid.ybot + 0.12, belt = mid.ybelt, roofY = mid.ytop - 0.06, seatH = Math.max(0.3, (mid.ytop - floor) * 0.5);
      const cab = new THREE.MeshStandardMaterial({ color: 0x2b2e34, roughness: 0.85, flatShading: true }), seatM = new THREE.MeshStandardMaterial({ color: 0x3a2a24, roughness: 0.8, flatShading: true }), head = new THREE.MeshStandardMaterial({ color: 0xb9b4aa, roughness: 0.9 });
      box(chassis, cab, iw * 2, 0.05, len, 0, floor, zc);                                         // floor
      for (const s of [-1, 1]) box(chassis, cab, 0.05, belt - floor, len, s * iw, (belt + floor) / 2, zc); // door cards
      box(chassis, cab, iw * 2, belt - floor, 0.05, 0, (belt + floor) / 2, z0);                      // rear bulkhead
      box(chassis, head, iw * 1.9, 0.03, len * 0.8, 0, roofY, zc - len * 0.05);                      // headliner
      const seatZ = sp.z - 0.42;
      for (const s of [-1, 1]) { box(chassis, seatM, 0.5, 0.13, 0.5, s * iw * 0.48, floor + 0.14, seatZ); box(chassis, seatM, 0.48, seatH, 0.11, s * iw * 0.48, floor + 0.14 + seatH / 2, seatZ - 0.27, -0.18); box(chassis, seatM, 0.26, 0.14, 0.09, s * iw * 0.48, floor + 0.2 + seatH, seatZ - 0.31, -0.18); }
      if (len > 1.5) box(chassis, seatM, iw * 1.7, 0.34, 0.45, 0, floor + 0.2, z0 + 0.32);            // rear bench
      box(chassis, cab, iw * 1.9, 0.18, 0.34, 0, belt - 0.02, sp.z + 0.04);                          // dashboard
      box(chassis, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.75, 0.85) }), 0.3, 0.07, 0.02, iw * 0.48, belt + 0.06, sp.z - 0.13); // gauges
      box(chassis, cab, 0.2, belt - floor - 0.1, 0.7, 0, (belt + floor) / 2 - 0.05, seatZ + 0.1);     // centre console
      box(chassis, Mt.chrome, 0.03, 0.16, 0.03, 0, belt - 0.05, seatZ + 0.25, 0.3);                  // gear stick
      const wz = sp.z - 0.12, wy = belt + 0.08, dx = iw * 0.48;
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 6, 16), Mt.trim); wheel.position.set(dx, wy, wz); wheel.rotation.x = -0.5; chassis.add(wheel);
      // driver: jacket, arms on the wheel, head, cap or helmet, shades
      const jacket = new THREE.MeshStandardMaterial({ color: new THREE.Color(def.accent || '#2a3a5a').lerp(new THREE.Color('#40506a'), 0.5), roughness: 0.8, flatShading: true });
      const skin = new THREE.MeshStandardMaterial({ color: 0xc89070, roughness: 0.7, flatShading: true });
      const ty = floor + 0.14 + seatH * 0.6;
      box(chassis, jacket, 0.38, 0.46, 0.24, dx, ty, seatZ - 0.13, -0.15);
      for (const s of [-1, 1]) { const arm = box(chassis, jacket, 0.08, 0.08, 0.46, dx + s * 0.15, ty + 0.12, (seatZ - 0.05 + wz) / 2, 0.35); box(chassis, skin, 0.07, 0.07, 0.07, dx + s * 0.13, wy + 0.04, wz - 0.04); }
      const hy = ty + 0.36, hz = seatZ - 0.16;
      const headM = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), skin); headM.position.set(dx, hy, hz); chassis.add(headM);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 5, 0, TAU, 0, Math.PI * 0.5), Mt.paint(def.paint || '#d43', 'none', '#111')); cap.position.set(dx, hy + 0.02, hz); chassis.add(cap);
      box(chassis, Mt.trim, 0.2, 0.04, 0.04, dx, hy + 0.01, hz + 0.11);                            // shades
    }

    const zMid = b.wheelZ - b.WB / 2 + b.wheelR * 2 + 0.25; // six-wheelers: a second rear axle just ahead of the first
    for (const [s, zw] of [[1, b.wheelZ + b.WB / 2], [-1, b.wheelZ + b.WB / 2], [1, b.wheelZ - b.WB / 2], [-1, b.wheelZ - b.WB / 2]].concat(p.sixWheel ? [[1, zMid], [-1, zMid]] : [])) { // dark wheel wells: the gap round each tyre reads as depth
      const ww = Math.max(b.wheelW, b.rearWheelW || 0) + 0.14, wl = new THREE.Mesh(new THREE.CylinderGeometry(b.wheelR + 0.06, b.wheelR + 0.06, ww, detail > 0.5 ? 14 : 8, 1, true, 0, Math.PI), VF.armMat); wl.rotation.z = Math.PI / 2; wl.position.set(s * (b.track - 0.04), b.wheelR, zw); chassis.add(wl);
    }
    for (let i = nInner0; i < chassis.children.length; i++) chassis.children[i].userData.inner = true;
    // wheels
    const wheels = [], tg = tireGeo(b.wheelR, b.wheelW, detail, p.tire === 'mud'), rg = rimGeo(b.wheelR, b.wheelW, p.rims || 'y5', detail);
    const tgR = b.rearWheelW ? tireGeo(b.wheelR, b.rearWheelW, detail, p.tire === 'mud') : tg;
    const rimMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.25, color: new THREE.Color(p.rimTint || '#ffffff') });
    const caliperMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(p.caliper || '#444'), roughness: 0.4, metalness: 0.2 });
    const bandMat = p.tyreBand ? new THREE.MeshBasicMaterial({ color: new THREE.Color(p.tyreBand), side: THREE.DoubleSide }) : null;
    const bandGeos = bandMat ? [0, 1, 2, 3, 4, 5].map(k => new THREE.RingGeometry(b.wheelR * 0.74, b.wheelR * 0.82, 6, 1, k * TAU / 6, TAU / 6 * 0.62)) : null;
    const dg = discGeo(b.wheelR);
    for (const [s, zw, front] of [[1, b.wheelZ + b.WB / 2, true], [-1, b.wheelZ + b.WB / 2, true], [1, b.wheelZ - b.WB / 2, false], [-1, b.wheelZ - b.WB / 2, false]].concat(p.sixWheel ? [[1, zMid, false], [-1, zMid, false]] : [])) {
      const pivot = new THREE.Group(); pivot.position.set(s * b.track, b.wheelR, zw);
      const spin = new THREE.Group(); spin.scale.x = s; pivot.add(spin);
      const tire = new THREE.Mesh(front || !b.rearWheelW ? tg : tgR, Mt.rubber); tire.castShadow = true; spin.add(tire);
      const rim = new THREE.Mesh(rg, rimMat); spin.add(rim);
      if (bandMat) for (const bg of bandGeos) { const band = new THREE.Mesh(bg, bandMat); band.rotation.y = Math.PI / 2; band.position.x = (front || !b.rearWheelW ? b.wheelW : b.rearWheelW) / 2 + 0.004; spin.add(band); } // tyre lettering
      if (detail > 0.5) {
        const disc = new THREE.Mesh(dg, new THREE.MeshStandardMaterial({ color: 0x55585e, metalness: 0.8, roughness: 0.35 })); disc.scale.set(s, p.bigDisc ? 1.18 : 1, p.bigDisc ? 1.18 : 1); pivot.add(disc);
        const cal = new THREE.Mesh(new THREE.BoxGeometry(0.07, b.wheelR * 0.42, b.wheelR * 0.5), caliperMat); cal.position.set(s * 0.02, b.wheelR * 0.32, -b.wheelR * 0.22); pivot.add(cal);
      }
      root.add(pivot);
      wheels.push({ pivot, spin, front, side: s, z: zw, baseY: b.wheelR });
    }
    if (p.hover) for (const w of wheels) w.pivot.visible = false; // hover cars float on their pads
    // underglow
    let glow = null;
    if (p.underglow) {
      const gm = new THREE.MeshBasicMaterial({ map: G.Tex.glow, color: new THREE.Color(p.underglow).multiplyScalar(2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      glow = new THREE.Mesh(new THREE.PlaneGeometry(b.W * 2.2, b.L * 1.5), gm); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.04; glow.renderOrder = 6; root.add(glow);
    }
    // contact shadow blob
    const blobMat = new THREE.MeshBasicMaterial({ map: G.Tex.glow, color: 0x000000, transparent: true, opacity: 0.75, depthWrite: false });
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(b.W * 1.5, b.L * 1.25), blobMat); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.03; blob.renderOrder = 4;
    root.add(blob);

    if (p.carbonHood) for (const pn of panels) if (pn.name === 'hood' || pn.name === 'trunk') pn.mesh.material = Mt.carbon;
    const parts = (chassis.userData.partsList || []);
    return { spec, ride: p.ride || 0, root, chassis, body, panels, parts, wheels, lights, exhausts: exh, boosters, plume: { group: plumeGroup, mat: plumeMat }, paint, glass, glow, blob, blobMat, def, prof, dims: { L: b.L, W: b.W, H: Math.max(...b.top.map(t => t[1])) } };
  };

  // ---- bake a low-detail vehicle into merged geometries for instanced traffic
  VF.bake = function (def) {
    const v = VF.build(def, { paint: '#ffffff', livery: 'none' }, { detail: 0, interior: false });
    v.root.updateMatrixWorld(true);
    const out = { paint: new G.Geo({ uv: false }), glass: new G.Geo({ uv: false }), detail: new G.Geo({ uv: false }), head: new G.Geo({ uv: false }), tail: new G.Geo({ uv: false }) };
    const cat = (mat) => mat === v.paint || (mat.userData && mat.userData.uLivery) ? 'paint' : mat === Mt.glass || mat === Mt.glassClear || mat === VF.glassClear ? 'glass' : mat === Mt.headlight || mat === Mt.lamp ? 'head' : mat === Mt.taillight ? 'tail' : 'detail';
    const wheelSet = new Set(); for (const w of v.wheels) w.pivot.traverse(o => wheelSet.add(o));
    v.root.traverse(o => {
      if (!o.isMesh || o.name === 'shell' || wheelSet.has(o) || o === v.blob || o === v.glow || (v.plume && o.parent === v.plume.group)) return;
      const g = o.geometry, mats = Array.isArray(o.material) ? o.material : [o.material];
      const groups = g.groups.length ? g.groups : [{ start: 0, count: g.index ? g.index.count : g.attributes.position.count, materialIndex: 0 }];
      for (const grp of groups) {
        const mat = mats[grp.materialIndex] || mats[0]; const c = cat(mat);
        const sub = extract(g, grp.start, grp.count);
        out[c].merge(sub, o.matrixWorld, c === 'detail' ? (mat.color || new THREE.Color(0.2, 0.2, 0.2)) : new THREE.Color(1, 1, 1));
      }
    });
    const res = {};
    for (const k in out) res[k] = out[k].empty ? null : out[k].build();
    res.wheels = v.wheels.map(w => ({ x: w.pivot.position.x, y: w.pivot.position.y, z: w.pivot.position.z, side: w.side, front: w.front }));
    res.def = def; res.dims = v.dims;
    return res;
  };
  function extract(g, start, count) {
    const pos = g.attributes.position, nor = g.attributes.normal, col = g.attributes.color;
    const ng = new THREE.BufferGeometry(), p = [], n = [], c = [];
    for (let i = start; i < start + count; i++) {
      const vi = g.index ? g.index.getX(i) : i;
      p.push(pos.getX(vi), pos.getY(vi), pos.getZ(vi)); n.push(nor.getX(vi), nor.getY(vi), nor.getZ(vi));
      if (col) c.push(col.getX(vi), col.getY(vi), col.getZ(vi));
    }
    ng.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); ng.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    if (col) ng.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    return ng;
  }
  // shared generic wheel for traffic (tyre + steel rim merged, unit radius 1)
  VF.genericWheel = function () {
    const g = new G.Geo({ uv: false });
    g.merge(tireGeo(1, 0.7, 0, false), new THREE.Matrix4());
    g.merge(rimGeo(1, 0.7, 'steel', 0), new THREE.Matrix4());
    return g.build();
  };
  return VF;
})();
