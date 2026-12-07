// ---------------------------------------------------------------------------
// INFINITY CITY (Zone: Purple only) — a second city hangs upside down above
// you, and roads stretch off into the air between the two.
//  * The city above is the real streamed city drawn a second time through a
//    mirror: T(p) = (x + D.x, H - y, z + D.z). It is a second render pass
//    (G.Render.extraPass) into the same depth buffer, so it always matches
//    what is loaded and costs no extra geometry.
//  * Skyways: drivable elevated roads (ramp solids) that climb out of the
//    street, turn off in different directions above the rooftops and end in a
//    kicker. Floating road slabs at odd angles fill the gap between cities.
//  * GRAVITY SHIFT: rise past the midline (y > H/2) and gravity flips: the
//    car is carried through T^-1 into the "other" section (same physics
//    world, offset by D), the camera rolls the world over, the car rights
//    itself and floats down onto the city that used to be the ceiling.
// ---------------------------------------------------------------------------
G.AntiGrav = (() => {
  const A = { active: false, roll: 0, featherT: 0, shifts: 0, floaters: [], hide: [] };
  A.step = () => false; A.visual = () => {}; A.camera = () => {};
  if (G.MAP !== 'purple') return A;
  const C = G.City, H = 100, D = { x: C.BX, z: C.BZ * 2 }, MID = H / 2;
  A.H = H; A.D = D;
  const WADD = G.World.add; // the real one: the city streamer swaps World.add while it builds a block, and would unload our decks with it
  const wadd = o => WADD.call(G.World, o);

  // ------------------------------------------------------------ the city overhead
  const T = new THREE.Matrix4().makeTranslation(D.x, H, D.z).multiply(new THREE.Matrix4().makeScale(1, -1, 1));
  const Ti = T.clone().invert(), cam2 = new THREE.PerspectiveCamera();
  cam2.matrixAutoUpdate = false; cam2.matrixWorldAutoUpdate = false;
  const det = THREE.Matrix4.prototype.determinant, detFlip = function () { return -det.call(this); };
  A.passOn = true;
  G.Render.extraPass = function (r, scene, camera) {
    if (!A.passOn || !A.ready || G.Game.state === 'garage') return;
    cam2.projectionMatrix.copy(camera.projectionMatrix); cam2.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    cam2.matrix.multiplyMatrices(Ti, camera.matrixWorld); cam2.matrixWorld.copy(cam2.matrix); cam2.matrixWorldInverse.copy(cam2.matrix).invert();
    const ac = r.autoClear, su = r.shadowMap.autoUpdate, sa = scene.matrixWorldAutoUpdate, vis = A.hide.map(o => o.visible);
    r.autoClear = false; r.shadowMap.autoUpdate = false; scene.matrixWorldAutoUpdate = false; A.hide.forEach(o => { o.visible = false; });
    THREE.Matrix4.prototype.determinant = detFlip; // a mirrored view flips triangle winding: make three.js flip its front faces
    try { r.render(scene, cam2); } finally { THREE.Matrix4.prototype.determinant = det; r.autoClear = ac; r.shadowMap.autoUpdate = su; scene.matrixWorldAutoUpdate = sa; A.hide.forEach((o, i) => { o.visible = vis[i]; }); }
  };

  // ------------------------------------------------------------ skyways
  // polylines of [x, z, y]; consecutive points become ramp solids, joints get a flat pad
  const rx = C.rx, rz = C.rz;
  function spiral(cx, cz, r, a0, turns, y0, y1, step = 0.35) { const out = [], n = Math.ceil(Math.abs(turns) * TAU / step), sg = Math.sign(turns); for (let k = 1; k <= n; k++) { const a = a0 + sg * k * step, t = k / n; out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r, y0 + (y1 - y0) * t]); } return out; }
  // each skyway: on-ramp out of a street, a climb above the rooftops, a turn off in its own direction, a kicker that
  // throws you up towards the midline (a jump off the lip takes you through it)
  const KICK = 36; // the kickers end in a GRAVITY GATE (the ring): fly through it and gravity flips, whatever height you reach
  const SKY = [
    { name: 'THE ASCENT', col: '#20e0ff', pts: [[rx(1) + 50, rz(3), 0], [rx(2) + 30, rz(3), 22], [rx(3), rz(3), 27], [rx(3) + 15, rz(3) + 110, 28], [rx(3) + 20, rz(3) + 129, KICK]] },
    { name: 'SIDEWINDER', col: '#ff3ad0', pts: [[rx(1), rz(3) - 14, 0], [rx(1), rz(2) - 20, 18], [rx(1), rz(1) - 20, 25], [rx(1) + 70, rz(1) - 75, 28], [rx(1) + 150, rz(0) + 5, 29], [rx(1) + 172, rz(0) + 4, KICK]] },
    (() => { const sp = spiral(rx(1) + 45, rz(5) + 40, 45, Math.PI, -1.25, 22, 30); const a = sp[sp.length - 1], b = sp[sp.length - 2], dx = a[0] - b[0], dz = a[1] - b[1], l = Math.hypot(dx, dz);
      return { name: 'THE CORKSCREW', col: '#b04dff', pts: [[rx(2) - 20, rz(4), 0], [rx(1), rz(4), 16], [rx(1), rz(5) + 40, 22], ...sp, [a[0] + dx / l * 19, a[1] + dz / l * 19, KICK]] }; })(),
  ];
  A.SKY = SKY;
  const W = 12, EXT = 1.0;
  for (const sk of SKY) sk.path = smoothPath(sk.pts);
  A.capAt = (x, z, w, d, rot) => { // highest a building at this footprint may reach without touching a skyway
    const c = Math.cos(rot || 0), sn = Math.sin(rot || 0); let best = Infinity;
    for (const sk of SKY) for (const p of sk.path) {
      const dx = p[0] - x, dz = p[1] - z, lx = Math.abs(dx * c - dz * sn) - w / 2, lz = Math.abs(dx * sn + dz * c) - d / 2;
      if (Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) < W / 2 + 3) best = Math.min(best, p[2] - 4);
    }
    return best;
  };
  // round every corner of a control polyline into a curve (quadratic bezier with cut-back r); height follows distance
  function smoothPath(P, R = 45) {
    const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const yAt = d => { for (let i = 1; i < P.length; i++) if (d <= s[i] || i === P.length - 1) { const t = M.clamp((d - s[i - 1]) / (s[i] - s[i - 1] || 1), 0, 1); return P[i - 1][2] + (P[i][2] - P[i - 1][2]) * t; } };
    const out = [[P[0][0], P[0][1], 0, 0]];
    for (let i = 1; i < P.length - 1; i++) {
      const a = P[i - 1], c = P[i], b = P[i + 1], l0 = s[i] - s[i - 1], l1 = s[i + 1] - s[i];
      const r = Math.min(R, l0 / 2, l1 / 2), d0 = [(c[0] - a[0]) / l0, (c[1] - a[1]) / l0], d1 = [(b[0] - c[0]) / l1, (b[1] - c[1]) / l1];
      const A0 = [c[0] - d0[0] * r, c[1] - d0[1] * r], B0 = [c[0] + d1[0] * r, c[1] + d1[1] * r], n = Math.max(2, Math.ceil(r / 6));
      for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; out.push([u * u * A0[0] + 2 * u * t * c[0] + t * t * B0[0], u * u * A0[1] + 2 * u * t * c[1] + t * t * B0[1], 0, s[i] + (2 * t - 1) * r]); }
    }
    const e = P[P.length - 1], tot = s[s.length - 1]; out.push([e[0], e[1], 0, tot]);
    const f = out.filter((p, i) => i === 0 || Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]) > 0.5);
    // ease the height profile too (a moving average that shrinks to nothing at the ends): a sudden change of slope is a
    // crest that throws the car off in this gravity
    for (const p of f) { const d = p[3], w = Math.min(12, d, tot - d); let a = 0; for (let k = -4; k <= 4; k++) a += yAt(d + k * w / 4); p[2] = a / 9; }
    return f;
  }
  function deckMat(col) {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const g = cv.getContext('2d');
    g.fillStyle = '#16121c'; g.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`; g.fillRect(Math.random() * 128, Math.random() * 256, 2, 2); }
    g.fillStyle = '#e8e0f0'; g.fillRect(61, 20, 6, 90); g.fillRect(61, 148, 6, 90); // centre dashes
    g.fillStyle = col; g.fillRect(0, 0, 7, 256); g.fillRect(121, 0, 7, 256); // neon edges
    const t = new THREE.CanvasTexture(cv); t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const o = { top: new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, metalness: 0 }), side: new THREE.MeshStandardMaterial({ color: 0x241c30, roughness: 0.9, flatShading: true }), glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(1.15) }) };
    o.side.side = THREE.DoubleSide; o.top.side = THREE.DoubleSide; o.glow.side = THREE.DoubleSide; // ribbons are built without caring about winding
    return o;
  }
  // one straight deck piece from a to b (each [x, z, y]) with thickness th
  const s0 = (P, i) => { let d = 0; for (let j = 1; j <= i; j++) d += Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1]); return d; };
  function deckMesh(grp, m, a, b, w, th, rail) {
    const dx = b[0] - a[0], dz = b[1] - a[1], dy = b[2] - a[2], hl = Math.hypot(dx, dz), L = Math.hypot(hl, dy) + 0.1;
    const geo = new THREE.BoxGeometry(w, th, L); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * L / 12); // repeat the road texture
    const mesh = new THREE.Mesh(geo, [m.side, m.side, m.top, m.side, m.side, m.side]);
    mesh.position.set((a[0] + b[0]) / 2, (a[2] + b[2]) / 2 - th / 2, (a[1] + b[1]) / 2);
    mesh.rotation.order = 'YXZ'; mesh.rotation.y = Math.atan2(dx, dz); mesh.rotation.x = -Math.atan2(dy, hl);
    mesh.castShadow = true; mesh.receiveShadow = true; grp.add(mesh);
    for (const s of [-1, 1]) {
      if (rail) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.95, L), m.side); b.position.set(s * (w / 2 - 0.15), th / 2 + 0.47, 0); mesh.add(b); }
      const e = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, L), m.glow); e.position.set(s * (w / 2 - (rail ? 0.15 : -0.05)), th / 2 + (rail ? 1.0 : 0.06), 0); mesh.add(e);
    }
    return mesh;
  }
  // the visible road: ONE continuous mitred ribbon along the path (deck, rails, neon strip), so there are no
  // overlapping pieces to flicker and no seams at the joins (the physics pieces underneath do overlap)
  function buildRibbon(P, m, grp) {
    const n = P.length, cs = [], acc = [0];
    for (let i = 1; i < n; i++) acc.push(acc[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]));
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz); tx /= tl; tz /= tl;
      let sc = 1; if (i > 0 && i < n - 1) { const sx = P[i + 1][0] - P[i][0], sz = P[i + 1][1] - P[i][1], sl = Math.hypot(sx, sz); sc = Math.min(1.5, 1 / Math.max(0.5, (tx * sx + tz * sz) / sl)); }
      cs.push({ x: P[i][0], z: P[i][1], y: P[i][2], nx: tz * sc, nz: -tx * sc, v: acc[i] / 12, rail: P[i][2] > 3 });
    }
    // a "tube" of rectangular cross-section: lateral offsets o0..o1, heights h0..h1 above the deck surface
    function tube(mat, o0, o1, h0, h1, only, caps) {
      const pos = [], uv = [], at = (c, o, h) => [c.x + c.nx * o, c.y + h, c.z + c.nz * o];
      const quad = (A, B, C, Dd, ua, ub, va, vb) => { pos.push(...A, ...B, ...C, ...A, ...C, ...Dd); uv.push(ua, va, ub, va, ub, vb, ua, va, ub, vb, ua, vb); };
      for (let i = 0; i < n - 1; i++) {
        const c = cs[i], e = cs[i + 1]; if (only && !(only(c) && only(e))) continue;
        quad(at(c, o0, h1), at(c, o1, h1), at(e, o1, h1), at(e, o0, h1), 0, 1, c.v, e.v);   // top
        quad(at(c, o0, h0), at(e, o0, h0), at(e, o1, h0), at(c, o1, h0), 0, 1, c.v, e.v);   // bottom
        quad(at(c, o0, h0), at(c, o0, h1), at(e, o0, h1), at(e, o0, h0), 0, 0.05, c.v, e.v); // left side
        quad(at(c, o1, h0), at(e, o1, h0), at(e, o1, h1), at(c, o1, h1), 0, 0.05, c.v, e.v); // right side
      }
      if (caps) for (const c of [cs[0], cs[n - 1]]) quad(at(c, o0, h0), at(c, o1, h0), at(c, o1, h1), at(c, o0, h1), 0, 0.05, 0, 0.05);
      if (!pos.length) return;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, mat); mesh.castShadow = mat !== m.glow; mesh.receiveShadow = true; grp.add(mesh);
    }
    const w = W / 2, railed = c => c.rail;
    tube(m.top, -w, w, -0.02, 0, null, false);              // road surface (textured)
    tube(m.side, -w, w, -1.2, -0.02, null, true);           // the slab under it
    for (const sd of [-1, 1]) {
      const o0 = sd < 0 ? -w : w - 0.3, o1 = sd < 0 ? -w + 0.3 : w;
      tube(m.side, o0, o1, 0, 0.95, railed, true);          // barrier
      tube(m.glow, o0 + 0.08, o1 - 0.08, 0.95, 1.04, railed, false); // neon along its top
    }
  }
  function buildSkyway(d, grp) {
    const m = deckMat(d.col), P = d.path;
    buildRibbon(P, m, grp);
    let lastCol = -99; const total = s0(P, P.length - 1);
    for (let i = 0; i < P.length - 1; i++) {
      const a0 = P[i], b0 = P[i + 1], dx = b0[0] - a0[0], dz = b0[1] - a0[1], hl = Math.hypot(dx, dz), ux = dx / hl, uz = dz / hl, k = (b0[2] - a0[2]) / hl;
      // overlap each piece into its neighbours so curves have no seams or gaps (not past the on-ramp foot)
      const e0 = i === 0 ? 0 : EXT, e1 = i === P.length - 2 ? 0 : EXT;
      const a = [a0[0] - ux * e0, a0[1] - uz * e0, a0[2] - k * e0], b = [b0[0] + ux * e1, b0[1] + uz * e1, b0[2] + k * e1], L = hl + e0 + e1;
      const cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, rot = Math.atan2(dx, dz);
      wadd({ kind: 'ramp', cx, cz, hx: W / 2, hz: L / 2, rot, hA: a[2], hB: b[2], y0: Math.min(a[2], b[2]) - 1.2, surf: 'metal', curve: 1, skyway: true, kicker: total - s0(P, i + 1) < 22 });
      // guard rails once the deck is off the ground: walls that don't launch you over them
      if (Math.max(a[2], b[2]) > 3) for (const sd of [-1, 1]) wadd({ kind: 'ramp', cx: cx + uz * sd * (W / 2 - 0.15), cz: cz - ux * sd * (W / 2 - 0.15), hx: 0.15, hz: L / 2, rot, hA: a[2] + 1.0, hB: b[2] + 1.0, y0: Math.min(a[2], b[2]) - 1.2, surf: 'metal', curve: 1, noLaunch: true, skyway: true });
      if (a0[2] > 6 && s0(P, i) - lastCol > 34) { lastCol = s0(P, i); const col = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.0, a0[2], 8), m.side); col.position.set(a0[0], a0[2] / 2 - 0.6, a0[1]); grp.add(col); }
    }
    // the kicker end gets a glowing gate
    const e = P[P.length - 1], f = P[P.length - 2], ring = new THREE.Mesh(new THREE.TorusGeometry(W * 0.75, 0.3, 6, 32), m.glow);
    ring.position.set(e[0], e[2] + 2, e[1]); ring.rotation.y = Math.atan2(e[0] - f[0], e[1] - f[1]); grp.add(ring);
    // name sign over the on-ramp
    const q0 = P[0], q1 = P[1], sc = document.createElement('canvas'); sc.width = 512; sc.height = 96; const g = sc.getContext('2d');
    g.fillStyle = '#0a0612'; g.fillRect(0, 0, 512, 96); g.font = '900 44px "Arial Black",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = d.col; g.shadowBlur = 18; g.fillStyle = d.col; g.fillText('SKYWAY · ' + d.name, 256, 50); g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText('SKYWAY · ' + d.name, 256, 50);
    const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.25), new THREE.MeshBasicMaterial({ map: st, color: new THREE.Color(2, 2, 2), side: THREE.DoubleSide }));
    const h = Math.atan2(q1[0] - q0[0], q1[1] - q0[1]); sign.position.set(q0[0] - Math.sin(h) * 2, 7, q0[1] - Math.cos(h) * 2); sign.rotation.y = h + Math.PI; grp.add(sign);
    for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, 7, 0.3), m.side); p.position.set(sign.position.x + Math.cos(h) * sd * 6, 3.5, sign.position.z - Math.sin(h) * sd * 6); grp.add(p); }
  }
  // decorative road slabs drifting between the two cities, at every angle
  function buildFloaters(grp) {
    const rng = new G.RNG(31337), mats = ['#20e0ff', '#ff3ad0', '#b04dff', '#ffe14a'].map(deckMat);
    // keep-out: every skyway point, plus the flight out of each kicker towards the midline
    const keep = [];
    for (const d of SKY) {
      for (const p of d.path) keep.push(p);
      const e = d.path[d.path.length - 1], f = d.path[d.path.length - 2], l = Math.hypot(e[0] - f[0], e[1] - f[1]);
      for (let s = 6; s <= 90; s += 6) keep.push([e[0] + (e[0] - f[0]) / l * s, e[1] + (e[1] - f[1]) / l * s, MID]);
    }
    const v = new THREE.Vector3(), clear = (g, L) => {
      g.updateMatrixWorld(true);
      for (let s = -L / 2; s <= L / 2; s += 5) for (const w of [-6, 0, 6]) {
        v.set(w, 0, s).applyMatrix4(g.matrixWorld);
        if (v.y < 28) return false;                                                        // never down among the roofs
        for (const p of keep) if (Math.abs(v.y - p[2]) < 16 && Math.hypot(v.x - p[0], v.z - p[1]) < 30) return false;
      }
      return true;
    };
    let tries = 0;
    for (let n = 0; n < 40 && tries < 600; tries++) {
      const a = rng.range(0, TAU), r = rng.range(70, 520), x = Math.cos(a) * r + D.x * 0.5, z = Math.sin(a) * r + D.z * 0.5, y = rng.range(MID + 5, MID + 12), L = rng.range(30, 85);
      // gentle tilts only: big flat slabs drifting at angles, not walls standing on end
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(rng.range(-0.22, 0.22), rng.range(0, TAU), rng.range(-0.3, 0.3));
      if (!clear(g, L)) continue;
      grp.add(g); n++; A.nFloat = n;
      const piece = deckMesh(g, rng.pick(mats), [0, -L / 2, 0], [0, L / 2, 0], rng.pick([8, 10, 14]), 1.0); piece.position.y = 0; piece.castShadow = false;
    }
  }
  // bake every static piece into one mesh per material: ~700 little meshes would be drawn twice a frame (the mirror pass)
  function mergeStatic(grp) {
    grp.updateMatrixWorld(true);
    const buckets = new Map();
    grp.traverse(o => {
      if (!o.isMesh) return;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
      const mats = Array.isArray(o.material) ? o.material : [o.material], pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
      const groups = g.groups.length ? g.groups : [{ start: 0, count: pos.count, materialIndex: 0 }];
      for (const gr of groups) {
        const m = mats[gr.materialIndex]; let b = buckets.get(m); if (!b) buckets.set(m, (b = { p: [], n: [], u: [], cast: false }));
        b.cast = b.cast || o.castShadow;
        for (let i = gr.start; i < gr.start + gr.count; i++) { b.p.push(pos.getX(i), pos.getY(i), pos.getZ(i)); b.n.push(nor.getX(i), nor.getY(i), nor.getZ(i)); b.u.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0); }
      }
      g.dispose(); o.geometry.dispose();
    });
    const out = new THREE.Group(); out.name = 'skyways';
    for (const [m, b] of buckets) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
      g.computeBoundingSphere(); const mesh = new THREE.Mesh(g, m); mesh.castShadow = b.cast; mesh.receiveShadow = true; mesh.frustumCulled = false; out.add(mesh);
    }
    return out;
  }
  A.init = function (scene) {
    if (A.ready) return; A.ready = true;
    const grp = new THREE.Group(); grp.name = 'skyways';
    for (const d of SKY) buildSkyway(d, grp);
    const fl = new THREE.Group(); buildFloaters(fl);
    A.grp = mergeStatic(grp); scene.add(A.grp);
    A.float = mergeStatic(fl); A.float.name = 'floaters'; A.float.children.forEach(m => { m.castShadow = false; }); scene.add(A.float);
    A.hide.push(A.float); // the slabs live in the gap between the cities: no mirrored copies doubling up
    // gravity gates at the kicker ends
    A.gates = SKY.map(d => { const e = d.path[d.path.length - 1], f = d.path[d.path.length - 2], l = Math.hypot(e[0] - f[0], e[1] - f[1]); return { x: e[0], z: e[1], y: e[2] + 2, dx: (e[0] - f[0]) / l, dz: (e[1] - f[1]) / l }; });
    // the midline: a faint purple grid where gravity flips, drawn round the camera (not mirrored: it would draw twice)
    { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); g.strokeStyle = 'rgba(224,120,255,1)'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128); g.fillStyle = 'rgba(160,60,255,0.08)'; g.fillRect(0, 0, 128, 128);
      const tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(70, 70); tx.anisotropy = 4;
      A.mid = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: true }));
      A.mid.position.y = MID; A.mid.renderOrder = 5; scene.add(A.mid); A.hide.push(A.mid); }
    // gravity lift beams (positions from the megacity plazas): a pool of meshes placed round the camera each frame
    A.beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.75, 0.25, 1.4), transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    A.coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 0.8, 1.6), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
    A.beams = [];
    for (let i = 0; i < 10; i++) {
      const g = new THREE.Group(), beam = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, MID, 20, 1, true), A.beamMat), core = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, MID, 10, 1, true), A.coreMat);
      beam.position.y = core.position.y = MID / 2; const pad = new THREE.Mesh(new THREE.RingGeometry(4.2, 6.2, 28).rotateX(-Math.PI / 2), A.coreMat); pad.position.y = 0.2;
      g.add(beam, core, pad); g.visible = false; scene.add(g); A.beams.push(g);
    }
    if (G.Purple.dome) A.hide.push(G.Purple.dome);
  };

  // ------------------------------------------------------------ gravity shift
  let flash = null;
  function flashFx() {
    if (!flash) { flash = document.createElement('div'); flash.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:40;opacity:0;background:radial-gradient(circle at 50% 50%,rgba(255,255,255,.9),rgba(224,77,255,.75) 35%,rgba(40,0,70,.9) 100%)'; document.body.appendChild(flash); }
    flash.style.transition = 'none'; flash.style.opacity = '1'; void flash.offsetWidth; flash.style.transition = 'opacity .9s ease-out'; flash.style.opacity = '0';
  }
  A.shift = function () {
    const P = G.Player, vc = P.vc;
    A.cool = G.time + 3; A.liftLock = true; A.liftShift = !!A.fromLift; A.fromLift = false; // no flipping straight back: one shift, then you fall to the other city
    if (P.bal && P.bal.t > 0) P.popBalloons(); // balloons / swan wings end at the flip (they used to carry you back and forth across the midline)
    vc.pos.x -= D.x; vc.pos.z -= D.z; vc.pos.y = H - vc.pos.y;           // carried through the mirror into the other section
    vc.vel.y = -vc.vel.y; vc.pitch = -vc.pitch; vc.pitchRate = -vc.pitchRate;
    vc.rollRate = 0; vc.grounded = false; // the car stays upright: it is the world that turns over (the camera roll below)
    P.rightT = 1.6;                       // and it levels out for the landing
    A.featherT = 5; A.roll = Math.PI; A.rollT = 0; A.shifts++;
    G.CameraRig.snap(vc);
    G.Stream.update(vc.pos.x, vc.pos.z);
    flashFx(); G.HUD.big('GRAVITY SHIFT', '#e04dff');
    G.Audio && G.Audio.whoosh && G.Audio.whoosh();
    if (G.time - (A.lastPay || -99) > 8) { A.lastPay = G.time; try { G.Score.trick('GRAVITY SHIFT', 250, [{ name: 'INFINITY CITY', add: 1 }]); } catch (e) {} } // pays at most once every 8 s
    G.events.emit('gravityShift', { n: A.shifts });
  };
  A.step = function (dt) {
    const vc = G.Player.vc; if (!A.ready || !vc) return false;
    const can = !G.Player.dmg.wrecked && G.Game.state === 'play' && G.time > (A.cool || 0);
    if (vc.grounded) { A.liftLock = false; A.fromLift = false; A.liftShift = false; } else if (A.liftShift) vc.airTime = 0;
    if (can && vc.pos.y > MID) A.shift();
    else if (can && !vc.grounded && A.gates) for (const g of A.gates) { // through a gravity gate at the end of a skyway
      const rx = vc.pos.x - g.x, rz = vc.pos.z - g.z, fwd = rx * g.dx + rz * g.dz, lat = Math.abs(rx * g.dz - rz * g.dx);
      if (fwd > 0 && fwd < 7 && lat < 9 && Math.abs(vc.pos.y - g.y) < 9) { A.shift(); break; }
    }
    // gravity lifts: a beam carries you straight up to the midline
    if (!A.liftLock && G.Mega && G.Mega.lifts && vc.pos.y < MID) for (const L of G.Mega.lifts.values()) {
      const dx = vc.pos.x - L.x, dz = vc.pos.z - L.z; if (dx * dx + dz * dz > L.r * L.r * (vc.grounded ? 1 : 1.8)) continue; // a little sticky once you're in
      if (vc.grounded) vc.launch(6, 0);
      vc.vel.y += (G.GRAVITY + (15 - vc.vel.y) * 3) * dt; const k = 1 - Math.exp(-6 * dt); vc.vel.x += (-dx * 1.5 - vc.vel.x) * k; vc.vel.z += (-dz * 1.5 - vc.vel.z) * k; // held in the middle of the beam (air control can't push you out)
      vc.airTime = 0; A.fromLift = true; // a lift ride (and the drop after it) is not airtime: no free AIR cash
      if (!A.liftHint) { A.liftHint = true; G.HUD.toast && G.HUD.toast('GRAVITY LIFT: HOLD ON'); }
      break;
    }
    // magnetic decks: low gravity would throw the car off every crest, so a skyway holds you down,
    // except on the kicker and after you jump (that is how you get high enough to shift)
    if (!vc.grounded && A.featherT <= 0 && !((G.Player.jumpCd || 0) > G.time - 0.6)) {
      const gh = G.World.groundHeight(vc.pos.x, vc.pos.z, vc.pos.y + 0.3), sd = G.World.lastSolid;
      if (sd && sd.skyway && !sd.kicker && !sd.noLaunch && vc.pos.y - gh < 3) {
        const la = 0.15, rate = (G.World.topAt(sd, vc.pos.x + vc.vel.x * la, vc.pos.z + vc.vel.z * la) - G.World.topAt(sd, vc.pos.x, vc.pos.z)) / la;
        if (vc.vel.y > rate + 1) vc.vel.y = rate + 1; // no launching off the joins between deck pieces
        vc.vel.y -= 60 * dt;
      }
    }
    if (vc.grounded && !A.hinted) { const gh = G.World.groundHeight(vc.pos.x, vc.pos.z, vc.pos.y + 0.3), sd = G.World.lastSolid; if (sd && sd.kicker) { A.hinted = true; G.HUD.toast && G.HUD.toast('KICKER! JUMP [Q] OFF THE LIP TO SHIFT GRAVITY'); } }
    if (A.featherT > 0) { // float down after a shift instead of slamming into the street
      A.featherT -= dt; if (vc.grounded) A.featherT = 0;
      if (vc.vel.y < -11) vc.vel.y = M.damp(vc.vel.y, -11, 8, dt);
    }
    return false;
  };
  A.visual = function () {
    const t = G.realTime, cam = G.CameraRig && G.CameraRig.cam;
    if (cam && A.mid) { A.mid.position.x = Math.round(cam.position.x / 20) * 20; A.mid.position.z = Math.round(cam.position.z / 20) * 20; A.mid.material.opacity = 0.22 + 0.13 * Math.sin(t * 1.7); }
    if (cam && A.beams && G.Mega && G.Mega.lifts) { // the 10 nearest lifts get a beam
      const near = [...G.Mega.lifts.values()].map(L => [L, Math.hypot(L.x - cam.position.x, L.z - cam.position.z)]).filter(a => a[1] < 700).sort((a, b) => a[1] - b[1]);
      A.beams.forEach((g, i) => { const a = near[i]; g.visible = !!a; if (a) { g.position.set(a[0].x, 0, a[0].z); g.children[1].scale.setScalar(1 + 0.25 * Math.sin(t * 6 + i)); } });
      A.beamMat.opacity = 0.22 + 0.08 * Math.sin(t * 3);
    } for (const f of A.floaters) { f.g.rotation.y += f.spin * 0.016; f.g.position.y = f.y + Math.sin(t * 0.4 + f.bob) * 1.5; }
  };
  // a jump off a climbing skyway ADDS to the climb (a plain jump sets vy = 8, which on a kicker at speed is less than
  // the deck was already giving you: jumping at the lip used to make you fly lower)
  G.events.on('jump', e => {
    const vc = G.Player.vc; if (!A.ready || e.self !== vc) return;
    const gh = G.World.groundHeight(vc.pos.x, vc.pos.z, vc.pos.y + 0.6), sd = G.World.lastSolid; if (!sd || !sd.skyway || vc.pos.y - gh > 1.5) return;
    const la = 0.15, rate = (G.World.topAt(sd, vc.pos.x + vc.vel.x * la, vc.pos.z + vc.vel.z * la) - G.World.topAt(sd, vc.pos.x, vc.pos.z)) / la;
    if (rate > 0) vc.vel.y += rate;
  });
  // camera: after a shift the view starts upside down and rolls the world back over
  const fol = G.CameraRig.follow;
  G.CameraRig.follow = function (vc, dt) {
    const out = fol.call(G.CameraRig, vc, dt);
    if (A.roll > 0.001) { A.rollT += dt; const k = Math.min(1, A.rollT / 1.3), e = k * k * (3 - 2 * k); A.roll = Math.PI * (1 - e); G.CameraRig.cam.rotateZ(A.roll); }
    return out;
  };
  return A;
})();
