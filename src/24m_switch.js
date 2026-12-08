// ---------------------------------------------------------------------------
// NUBTHONG'S SWITCH — a map of four arenas floating high above the city. You
// drive your own selected car; Nubthong drives his. His handheld is the menu:
// pick a game, get dropped into its arena, beat him.
//  * Temple Circuit : 3-lap race on one walled track; ? boxes refill nitro
//  * Rocket Ball    : car football with a big ball, first to 3
//  * Bump Ring      : car sumo on a shrinking platform, best of 3
//  * Coin Rush      : grab more coins than him in 45 seconds
// Unlocked by reaching wanted 20 in the Nubthong's Sanctuary (24i_thai.js).
// Win all four and Nubthong hands over his car.
// ---------------------------------------------------------------------------
G.NSwitch = (() => {
  const NS = { on: G.MAP === 'nswitch' }, TAU = Math.PI * 2;
  const GAMES = [
    { id: 'kart', name: 'TEMPLE CIRCUIT', sub: '3 laps · ? boxes refill nitro', col: '#e8b020' },
    { id: 'ball', name: 'ROCKET BALL', sub: 'car football · first to 3', col: '#3df2ff' },
    { id: 'sumo', name: 'BUMP RING', sub: 'push him off · best of 3', col: '#ff3d8b' },
    { id: 'coin', name: 'COIN RUSH', sub: 'most coins in 45 s', col: '#7dff5a' },
  ];
  const save = () => { const d = G.Save.data; d.nswitch = d.nswitch || {}; return d.nswitch; };
  NS.beaten = id => !!save()[id];
  NS.GAMES = GAMES;
  NS.reward = function () {
    const P = G.Save.data.player;
    G.Achievements && G.Achievements.unlock && G.Achievements.unlock('switchmaster');
    if (P.owned.includes('nubthong')) return false;
    P.owned.push('nubthong'); G.Save.carConfig('nubthong'); G.Save.saveNow();
    return true;
  };
  if (!NS.on) return NS;

  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
  const C = G.City, Y = 230; // the arenas float this high over the city
  const CX = (C.X0 + C.XMAX) / 2, CZ = (C.rz(0) + C.ZMAX) / 2;
  const SITES = { kart: [CX - 200, CZ - 130], ball: [CX + 160, CZ - 150], sumo: [CX - 180, CZ + 150], coin: [CX + 170, CZ + 140] };
  const solid = o => G.World.add(Object.assign({ noCamera: true, surf: 'road' }, o));
  const mats = {};
  const mat = basic => mats[basic ? 'b' : 's'] || (mats[basic ? 'b' : 's'] = basic ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
  const meshOf = (g, basic) => { const m = new THREE.Mesh(g.build(), mat(basic)); m.receiveShadow = !basic; m.castShadow = !basic; m.frustumCulled = false; NS.scene.add(m); return m; };
  function plate(g, x, z, w, d, col) { g.color(col); g.box(x, Y - 2, z, w, 2, d); solid({ kind: 'box', cx: x, cz: z, hx: w / 2, hz: d / 2, rot: 0, y0: Y - 2, y1: Y }); }
  function wall(g, ax, az, bx, bz, h, col, t = 0.8) {
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), rot = Math.atan2(dx, dz);
    g.color(col); g.box((ax + bx) / 2, Y, (az + bz) / 2, t, h, L + t * 0.5, rot);
    solid({ kind: 'box', cx: (ax + bx) / 2, cz: (az + bz) / 2, hx: t / 2, hz: L / 2 + t * 0.25, rot, y0: Y - 2, y1: Y + h, surf: 'metal' });
  }

  // ------------------------------------------------------------ arenas
  const A = {};
  function buildKart() {
    const [ox, oz] = SITES.kart, N = 200, pts = [], TW = 18;
    for (let i = 0; i < N; i++) { const t = i / N * TAU, r = 1 + 0.14 * Math.sin(3 * t) + 0.05 * Math.sin(5 * t + 1);
      pts.push([ox + 125 * r * Math.cos(t), oz + 66 * (1 + 0.12 * Math.sin(3 * t + 1)) * Math.sin(t)]); }
    const tan = i => { const a = pts[(i + 1) % N], b = pts[(i + N - 1) % N]; return Math.atan2(a[0] - b[0], a[1] - b[1]); }; // heading convention: (sin h, cos h)
    const side = (i, o) => { const h = tan(i); return [pts[i][0] + Math.cos(h) * o, pts[i][1] - Math.sin(h) * o]; };
    const g = new G.Geo({}), gl = new G.Geo({});
    plate(g, ox, oz, 330, 200, '#3a8a44');
    // asphalt ribbon + kerbs (visual), barriers (solid)
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N, a0 = side(i, -TW / 2), a1 = side(i, TW / 2), b0 = side(j, -TW / 2), b1 = side(j, TW / 2);
      g.color('#4a4d55'); g.quad([a0[0], Y + 0.03, a0[1]], [a1[0], Y + 0.03, a1[1]], [b1[0], Y + 0.03, b1[1]], [b0[0], Y + 0.03, b0[1]], [0, 1, 0]);
      for (const o of [-1, 1]) { const k0 = side(i, o * (TW / 2 + 1.2)), k1 = side(j, o * (TW / 2 + 1.2)), c0 = side(i, o * TW / 2), c1 = side(j, o * TW / 2);
        g.color(i & 2 ? '#e8e8e8' : '#c8302a'); g.quad([c0[0], Y + 0.05, c0[1]], [k0[0], Y + 0.05, k0[1]], [k1[0], Y + 0.05, k1[1]], [c1[0], Y + 0.05, c1[1]], [0, 1, 0]);
        if (i % 2 === 0) { const w0 = side(i, o * (TW / 2 + 7)), w1 = side((i + 2) % N, o * (TW / 2 + 7)); wall(g, w0[0], w0[1], w1[0], w1[1], 1.3, (i / 2) & 1 ? '#f2f2f2' : '#e8b020'); } }
    }
    // start line
    for (let k = -4; k < 4; k++) for (let r = 0; r < 2; r++) { const p = side(0, (k + 0.5) * TW / 8); g.color((k + r) & 1 ? '#111' : '#fff'); g.box(p[0] + Math.sin(tan(0)) * (r - 0.5) * 1.1, Y + 0.04, p[1] + Math.cos(tan(0)) * (r - 0.5) * 1.1, 1.1, 0.03, 1.1, tan(0)); }
    // a temple in the infield
    g.color('#f3e6c8'); g.box(ox, Y, oz, 30, 8, 16); g.color('#b8281e'); g.box(ox, Y + 8, oz, 34, 2.5, 20); g.color('#e8b020'); g.cone(ox, Y + 10.5, oz, 3, 12, 8);
    solid({ kind: 'box', cx: ox, cz: oz, hx: 15, hz: 8, rot: 0, y0: Y - 2, y1: Y + 8, surf: 'metal' });
    meshOf(g);
    const boxes = [35, 85, 135, 175].flatMap(i => [-1, 0, 1].map(o => { const p = side(i, o * 5.5); return { x: p[0], z: p[1], t: 0 }; }));
    const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 1.6, 1.6), new THREE.MeshBasicMaterial({ color: 0xffcc33 }), boxes.length); bm.frustumCulled = false; NS.scene.add(bm);
    A.kart = { pts, N, TW, tan, side, boxes, bm };
  }
  function buildBall() {
    const [ox, oz] = SITES.ball, HX = 42, HZ = 25, GW = 8, g = new G.Geo({});
    plate(g, ox, oz, HX * 2 + 24, HZ * 2 + 6, '#2a7a3c');
    for (let i = 0; i < 12; i++) { g.color(i & 1 ? '#2f8a44' : '#2a7a3c'); g.box(ox - HX + (i + 0.5) * HX * 2 / 12, Y + 0.02, oz, HX * 2 / 12, 0.02, HZ * 2); }
    g.color('#ffffff'); g.box(ox, Y + 0.04, oz, 0.4, 0.02, HZ * 2); for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; g.box(ox + Math.cos(a) * 9, Y + 0.04, oz + Math.sin(a) * 9, 0.5, 0.02, 2.4, a); }
    const W = '#d8dce2';
    wall(g, ox - HX, oz - HZ, ox + HX, oz - HZ, 5, W); wall(g, ox - HX, oz + HZ, ox + HX, oz + HZ, 5, W);
    for (const s of [-1, 1]) {
      const x = ox + s * HX, col = s > 0 ? '#3d9aff' : '#ff9a3a';
      wall(g, x, oz - HZ, x, oz - GW, 5, W); wall(g, x, oz + GW, x, oz + HZ, 5, W);
      wall(g, x, oz - GW, x + s * 8, oz - GW, 5, col); wall(g, x, oz + GW, x + s * 8, oz + GW, 5, col); wall(g, x + s * 8, oz - GW, x + s * 8, oz + GW, 5, col);
      g.color(col); g.box(x + s * 4, Y + 5, oz, 8, 0.4, GW * 2);
    }
    meshOf(g);
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 1), new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.5, flatShading: true }));
    ball.castShadow = true; NS.scene.add(ball);
    A.ball = { ox, oz, HX, HZ, GW, mesh: ball, b: { x: ox, y: Y + 1.7, z: oz, vx: 0, vy: 0, vz: 0, r: 1.7 } };
  }
  function buildSumo() {
    const [ox, oz] = SITES.sumo, g = new G.Geo({});
    g.color('#e8d8b0'); g.cyl(0, -2, 0, 1, 2, 40); g.color('#c8302a'); g.cyl(0, 0, 0, 1.005, 0.06, 40, true, 0.96);
    const m = meshOf(g); m.position.set(ox, Y, oz);
    A.sumo = { ox, oz, mesh: m, R: 26, sol: null };
    setRing(26);
  }
  function setRing(R) {
    const S = A.sumo; S.R = R; S.mesh.scale.set(R, 1, R);
    if (S.sol) G.World.removeMany([S.sol]);
    S.sol = solid({ kind: 'cyl', cx: S.ox, cz: S.oz, r: R, y0: Y - 2, y1: Y });
  }
  function buildCoin() {
    const [ox, oz] = SITES.coin, H = 36, g = new G.Geo({});
    plate(g, ox, oz, H * 2 + 4, H * 2 + 4, '#3a3f46');
    for (let i = -H; i < H; i += 8) for (let k = -H; k < H; k += 8) if (((i + k) / 8) & 1) { g.color('#454b53'); g.box(ox + i + 4, Y + 0.02, oz + k + 4, 8, 0.02, 8); }
    const W = '#e8b020';
    wall(g, ox - H, oz - H, ox + H, oz - H, 3, W); wall(g, ox - H, oz + H, ox + H, oz + H, 3, W); wall(g, ox - H, oz - H, ox - H, oz + H, 3, W); wall(g, ox + H, oz - H, ox + H, oz + H, 3, W);
    const pil = [[-16, -16], [16, -16], [-16, 16], [16, 16], [0, 0]].map(([x, z]) => [ox + x, oz + z]);
    for (const [x, z] of pil) { g.color('#c8302a'); g.cyl(x, Y, z, 3, 4, 12); g.color('#e8b020'); g.cyl(x, Y + 4, z, 3.3, 0.6, 12); solid({ kind: 'cyl', cx: x, cz: z, r: 3, y0: Y - 2, y1: Y + 4.6, surf: 'metal' }); }
    meshOf(g);
    const cm = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 0.25, 14).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23d }), 12); cm.frustumCulled = false; NS.scene.add(cm);
    A.coin = { ox, oz, H, pil, cm, coins: [] };
  }

  // ------------------------------------------------------------ Nubthong's car
  let nub = null;
  function makeNub() {
    const def = G.Vehicles.get('nubthong'), st = Object.assign({}, G.Mods.statsFor(def, null));
    st.topSpeed *= 0.62; st.accel *= 0.78; st.nitro = 4; // fast, but a car you can beat with good driving
    const vc = new G.VehicleController(def); vc.setDef(def, st);
    const v = G.VehicleFactory.build(def, { paint: def.paint, livery: 'none', accent: def.accent }, { detail: 0.8, interior: false, uniqueLights: true });
    v.root.remove(v.blob); NS.scene.add(v.root);
    const dmg = new G.Damage.Model(v, vc, { armor: 40 }); vc.dmg = dmg; vc.dmgModel = dmg;
    nub = { vc, v, dmg, stuckT: 0, revT: 0 };
    NS.nub = nub;
  }
  const NUBSTATS = () => nub.vc.s;
  function drive(tx, tz, opt = {}) { // steer Nubthong toward a point; returns the heading error
    const vc = nub.vc, inp = vc.input, err = wrap(Math.atan2(tx - vc.pos.x, tz - vc.pos.z) - vc.heading);
    let steer = clamp(-err * 2.4, -1, 1), thr = opt.thr != null ? opt.thr : 1, brake = 0;
    if (Math.abs(err) > 1.9 && vc.speed < 8) { thr = 0; brake = 1; steer = -steer; } // target behind: back round
    if (thr > 0.2 && vc.speed < 1.5) nub.stuckT += Game().STEP; else nub.stuckT = 0;
    if (nub.stuckT > 1.1) { nub.revT = 0.9; nub.stuckT = 0; }
    if (nub.revT > 0) { nub.revT -= Game().STEP; thr = 0; brake = 1; steer = -Math.sign(err || 1); }
    inp.throttle = thr; inp.brake = brake; inp.steer = steer; inp.handbrake = 0; inp.nitro = opt.nitro ? 1 : 0;
    return err;
  }
  const Game = () => G.Game;
  const P = () => G.Player;
  function place(vc, x, z, h) { vc.reset(x, Y + 0.05, z, h); }

  // ------------------------------------------------------------ HUD
  let hudEl = null;
  function hud(main, sub, big) {
    if (!hudEl) { hudEl = document.createElement('div'); hudEl.style.cssText = 'position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:40;text-align:center;pointer-events:none;font-family:var(--hfont,monospace);color:#fff;text-shadow:0 2px 0 #000'; document.body.appendChild(hudEl); }
    hudEl.innerHTML = '<div style="font:800 26px var(--hfont,monospace);letter-spacing:.06em">' + main + '</div><div style="font:700 13px var(--hfont,monospace);letter-spacing:.14em;color:#ffcc33">' + (sub || '') + '</div>' + (big ? '<div style="margin-top:22vh;font:900 64px var(--hfont,monospace);color:' + (big.c || '#fff') + '">' + big.t + '</div>' : '');
    hudEl.style.display = main || big ? 'block' : 'none';
  }

  // ------------------------------------------------------------ the games
  let cur = null; // { id, t, cd, state, ... }
  const GM = {};
  GM.kart = {
    start(s) {
      const K = A.kart, h = K.tan(K.N - 6), a = K.side(K.N - 6, -4), b = K.side(K.N - 6, 4);
      place(P().vc, a[0], a[1], h); place(nub.vc, b[0], b[1], h);
      s.me = { idx: K.N - 6, prog: -6 }; s.nb = { idx: K.N - 6, prog: -6 };
      P().vc.nitro = 0; nub.vc.nitro = 0;
    },
    track(o, vc) { const K = A.kart; let best = 1e9, bi = o.idx; for (let k = -12; k <= 12; k++) { const i = (o.idx + k + K.N) % K.N, d = (K.pts[i][0] - vc.pos.x) ** 2 + (K.pts[i][1] - vc.pos.z) ** 2; if (d < best) { best = d; bi = i; } }
      let dI = bi - o.idx; if (dI < -K.N / 2) dI += K.N; if (dI > K.N / 2) dI -= K.N; o.idx = bi; o.prog += dI; return Math.sqrt(best); },
    fixed(s, dt) {
      const K = A.kart;
      for (const [o, vc] of [[s.me, P().vc], [s.nb, nub.vc]]) {
        const dist = this.track(o, vc);
        if (dist > K.TW / 2 + 1.5 && vc.grounded) { const k = 1 - 1.6 * dt; vc.vel.x *= k; vc.vel.z *= k; } // grass is slow
        for (const b of K.boxes) if (b.t <= 0 && Math.hypot(b.x - vc.pos.x, b.z - vc.pos.z) < 2.6) { b.t = 5; vc.nitro = vc.nitroMax; if (vc === P().vc) G.HUD.toast && G.HUD.toast('NITRO FULL'); }
      }
      // Nubthong: look ahead on the racing line, ease off for corners, nitro on straights, rubber-band a little
      const i = s.nb.idx, look = K.pts[(i + 7) % K.N], curv = Math.abs(wrap(K.tan((i + 18) % K.N) - K.tan(i)));
      const gap = s.me.prog - s.nb.prog, want = NUBSTATS().topSpeed * (1 - clamp(curv * 0.5, 0, 0.42)) * (gap > 15 ? 1.08 : 1);
      drive(look[0], look[1], { thr: nub.vc.speed < want ? 1 : 0, nitro: curv < 0.15 && nub.vc.nitro > 0.5 });
      if (s.me.prog >= K.N * 3) return 'win'; if (s.nb.prog >= K.N * 3) return 'lose';
    },
    frame(s, dt) {
      const K = A.kart, lap = o => clamp(Math.floor(o.prog / K.N) + 1, 1, 3);
      for (const b of K.boxes) if (b.t > 0) b.t -= dt;
      const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 1, 0).normalize(), G.time * 2);
      K.boxes.forEach((b, k) => { M4.compose(new THREE.Vector3(b.x, Y + 1.4 + Math.sin(G.time * 3 + k) * 0.2, b.z), Q, new THREE.Vector3().setScalar(b.t > 0 ? 0 : 1)); K.bm.setMatrixAt(k, M4); }); K.bm.instanceMatrix.needsUpdate = true;
      return ['LAP ' + lap(s.me) + ' / 3', (s.me.prog >= s.nb.prog ? '1ST' : '2ND') + '  ·  NUBTHONG LAP ' + lap(s.nb) + ' / 3'];
    },
  };
  GM.ball = {
    start(s) { const B = A.ball; s.sc = [0, 0]; s.clock = 120; this.kick(s); },
    kick(s) { const B = A.ball; place(P().vc, B.ox - 24, B.oz, Math.PI / 2); place(nub.vc, B.ox + 24, B.oz, -Math.PI / 2); Object.assign(B.b, { x: B.ox, y: Y + B.b.r + 4, z: B.oz, vx: 0, vy: 0, vz: 0 }); s.cd = Math.max(s.cd, 1.5); s.react = 0.75; },
    fixed(s, dt) {
      const B = A.ball, b = B.b;
      s.clock -= dt;
      if (s.react > 0) { s.react -= dt; drive(B.ox + 30, B.oz, { thr: 0 }); s.aimZ = G.rand.range(-2.2, 2.2); } // human-ish reaction at kickoff
      else {
      // Nubthong attacks the -x goal (yours); gets goal-side of the ball first
      const behind = nub.vc.pos.x > b.x + 2, ownX = B.ox + B.HX;
      let tx, tz, nitro = false;
      if (!behind) { tx = b.x + 9; tz = b.z + (nub.vc.pos.z < b.z ? -7 : 7); }
      else if (b.x > B.ox + B.HX * 0.45 && P().vc.pos.x > b.x - 12) { tx = (ownX + b.x) / 2; tz = (B.oz + b.z) / 2; }
      else { tx = b.x + b.vx * 0.2; tz = b.z + b.vz * 0.2 + (s.aimZ || 0); nitro = Math.abs(wrap(Math.atan2(tx - nub.vc.pos.x, tz - nub.vc.pos.z) - nub.vc.heading)) < 0.25 && Math.hypot(b.x - nub.vc.pos.x, b.z - nub.vc.pos.z) < 30; }
      drive(tx, tz, { nitro });
      }
      // ball physics
      b.vy -= 15 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.y < Y + b.r) { b.y = Y + b.r; if (b.vy < -2) b.vy *= -0.55; else b.vy = 0; b.vx *= 1 - 0.5 * dt; b.vz *= 1 - 0.5 * dt; }
      const inMouth = Math.abs(b.z - B.oz) < B.GW - b.r;
      if (Math.abs(b.z - B.oz) > B.HZ - b.r - 0.4) { b.z = B.oz + Math.sign(b.z - B.oz) * (B.HZ - b.r - 0.4); b.vz *= -0.8; }
      if (!inMouth && Math.abs(b.x - B.ox) > B.HX - b.r - 0.4) { b.x = B.ox + Math.sign(b.x - B.ox) * (B.HX - b.r - 0.4); b.vx *= -0.8; }
      if (inMouth && Math.abs(b.x - B.ox) > B.HX + 7 - b.r) { b.x = B.ox + Math.sign(b.x - B.ox) * (B.HX + 7 - b.r); b.vx *= -0.3; }
      for (const vc of [P().vc, nub.vc]) {
        if (Math.abs(vc.pos.y + 0.7 - b.y) > b.r + 1.2) continue;
        const dx = b.x - vc.pos.x, dz = b.z - vc.pos.z, sh = Math.sin(vc.heading), ch = Math.cos(vc.heading);
        const lx = dx * ch - dz * sh, lz = dx * sh + dz * ch, cx = clamp(lx, -vc.hw, vc.hw), cz = clamp(lz, -vc.hl, vc.hl);
        const ex = lx - cx, ez = lz - cz, d = Math.hypot(ex, ez); if (d > b.r || d < 1e-4 && (Math.abs(lx) > vc.hw || Math.abs(lz) > vc.hl)) continue;
        let nx, nz; if (d > 1e-4) { const wx = ex * ch + ez * sh, wz = -ex * sh + ez * ch; nx = wx / d; nz = wz / d; } else { const l = Math.hypot(dx, dz) || 1; nx = dx / l; nz = dz / l; }
        b.x += nx * (b.r - d); b.z += nz * (b.r - d);
        const rv = (b.vx - vc.vel.x) * nx + (b.vz - vc.vel.z) * nz;
        if (rv < 0) { const j = -1.4 * rv; b.vx += nx * j; b.vz += nz * j; b.vy += Math.min(9, -rv * 0.28); vc.vel.x += nx * rv * 0.06; vc.vel.z += nz * rv * 0.06; G.Audio && G.Audio.propHit && G.Audio.propHit('cone', -rv); }
      }
      const sp = Math.hypot(b.vx, b.vz); if (sp > 38) { b.vx *= 38 / sp; b.vz *= 38 / sp; }
      if (Math.abs(b.x - B.ox) > B.HX + 1 && inMouth) { const you = b.x > B.ox; s.sc[you ? 0 : 1]++; s.flash = { t: you ? 'GOAL!' : 'NUBTHONG SCORES', c: you ? '#7dff5a' : '#ff5a64', T: 2 }; this.kick(s); }
      if (s.sc[0] >= 3) return 'win'; if (s.sc[1] >= 3) return 'lose';
      if (s.clock <= 0 && s.sc[0] !== s.sc[1]) return s.sc[0] > s.sc[1] ? 'win' : 'lose';
    },
    frame(s) { const b = A.ball.b; A.ball.mesh.position.set(b.x, b.y, b.z); A.ball.mesh.rotation.x += b.vz * 0.01; A.ball.mesh.rotation.z -= b.vx * 0.01;
      const t = Math.max(0, Math.ceil(s.clock)); return ['YOU ' + s.sc[0] + '  —  ' + s.sc[1] + ' NUBTHONG', s.clock > 0 ? Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') + '  ·  NITRO TO BOOST' : 'GOLDEN GOAL']; },
  };
  GM.sumo = {
    start(s) { s.w = [0, 0]; s.round = 0; this.round(s); },
    round(s) { const S = A.sumo; s.round++; setRing(26); s.rt = 0; place(P().vc, S.ox - 12, S.oz, Math.PI / 2); place(nub.vc, S.ox + 12, S.oz, -Math.PI / 2); P().vc.nitro = P().vc.nitroMax; nub.vc.nitro = nub.vc.nitroMax; s.cd = Math.max(s.cd, 1.5); },
    fixed(s, dt) {
      const S = A.sumo, me = P().vc, n = nub.vc;
      s.rt += dt; const R = Math.max(12, 26 - s.rt * 0.35); if (Math.abs(R - S.R) > 0.25) setRing(R);
      const dc = Math.hypot(n.pos.x - S.ox, n.pos.z - S.oz);
      if (dc > S.R * 0.7) drive(S.ox, S.oz, { thr: 1 });
      else { const err = drive(me.pos.x + me.vel.x * 0.3, me.pos.z + me.vel.z * 0.3, {}); n.input.nitro = Math.abs(err) < 0.25 && Math.hypot(me.pos.x - n.pos.x, me.pos.z - n.pos.z) < 16 ? 1 : 0; }
      const out = vc => vc.pos.y < Y - 3;
      const mo = out(me), no = out(n);
      if (mo || no) {
        if (no && !mo) { s.w[0]++; s.flash = { t: 'NUBTHONG IS OUT!', c: '#7dff5a', T: 2 }; } else if (mo && !no) { s.w[1]++; s.flash = { t: 'YOU FELL OFF', c: '#ff5a64', T: 2 }; } else s.flash = { t: 'DRAW', c: '#fff', T: 2 };
        if (s.w[0] >= 2) return 'win'; if (s.w[1] >= 2) return 'lose';
        this.round(s);
      }
    },
    frame(s) { return ['YOU ' + s.w[0] + '  —  ' + s.w[1] + ' NUBTHONG', 'ROUND ' + s.round + '  ·  THE RING SHRINKS · NITRO TO RAM']; },
  };
  GM.coin = {
    start(s) { const Cn = A.coin; s.sc = [0, 0]; s.clock = 45; Cn.coins.length = 0; for (let i = 0; i < 8; i++) this.spawn(); place(P().vc, Cn.ox - 28, Cn.oz, Math.PI / 2); place(nub.vc, Cn.ox + 28, Cn.oz, -Math.PI / 2); s.target = null; },
    spawn() { const Cn = A.coin; for (let k = 0; k < 30; k++) { const x = Cn.ox + G.rand.range(-Cn.H + 4, Cn.H - 4), z = Cn.oz + G.rand.range(-Cn.H + 4, Cn.H - 4); if (Cn.pil.every(p => Math.hypot(p[0] - x, p[1] - z) > 6.5)) { Cn.coins.push({ x, z }); return; } } },
    fixed(s, dt) {
      const Cn = A.coin, me = P().vc, n = nub.vc;
      s.clock -= dt;
      if (!s.target || !Cn.coins.includes(s.target) || Math.random() < dt * 0.4) {
        let best = 1e9; for (const c of Cn.coins) { const d = Math.hypot(c.x - n.pos.x, c.z - n.pos.z) + Math.abs(wrap(Math.atan2(c.x - n.pos.x, c.z - n.pos.z) - n.heading)) * 10 - Math.hypot(c.x - me.pos.x, c.z - me.pos.z) * 0.3; if (d < best) { best = d; s.target = c; } }
      }
      if (s.target) { const err = Math.abs(wrap(Math.atan2(s.target.x - n.pos.x, s.target.z - n.pos.z) - n.heading)), dist = Math.hypot(s.target.x - n.pos.x, s.target.z - n.pos.z);
        const want = clamp(dist * 1.1 + 6, 9, 30) * (err > 0.9 ? 0.45 : 1); drive(s.target.x, s.target.z, { thr: n.speed < want ? 1 : 0 }); if (n.speed > want + 5) n.input.brake = 0.6; }
      for (const [k, vc] of [[0, me], [1, n]]) for (let i = Cn.coins.length - 1; i >= 0; i--) if (Math.hypot(Cn.coins[i].x - vc.pos.x, Cn.coins[i].z - vc.pos.z) < 3) { Cn.coins.splice(i, 1); s.sc[k]++; this.spawn(); if (k === 0) G.Audio && G.Audio.ui && G.Audio.ui('ok'); }
      if (s.clock <= 0) return s.sc[0] > s.sc[1] ? 'win' : 'lose';
    },
    frame(s) { const Cn = A.coin, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), G.time * 3);
      for (let k = 0; k < 12; k++) { const c = Cn.coins[k]; M4.compose(new THREE.Vector3(c ? c.x : 0, Y + 1.3, c ? c.z : 0), Q, new THREE.Vector3().setScalar(c ? 1 : 0)); Cn.cm.setMatrixAt(k, M4); } Cn.cm.instanceMatrix.needsUpdate = true;
      return ['YOU ' + s.sc[0] + '  —  ' + s.sc[1] + ' NUBTHONG', '0:' + String(Math.max(0, Math.ceil(s.clock))).padStart(2, '0') + ' LEFT']; },
  };

  // ------------------------------------------------------------ flow
  NS.init = function (scene) { NS.scene = scene; buildKart(); buildBall(); buildSumo(); buildCoin(); makeNub(); G.Police.crime = () => {}; };
  NS.start = function (id) {
    closeMenu();
    const p = P(); p.repair(); p.dmg.armor = 40; nub.dmg.repairAll && nub.dmg.repairAll();
    cur = { id, cd: 3.2, flash: null, done: null, doneT: 0 }; GM[id].start(cur);
    p.safe = { x: p.vc.pos.x, z: p.vc.pos.z, heading: p.vc.heading, y: Y };
    G.CameraRig.snap(p.vc); p.enabled = false;
    nub.v.root.visible = true;
  };
  NS.fixedStep = function (dt) {
    if (!nub) return;
    const n = nub.vc;
    if (!cur || cur.cd > 0 || cur.done) { n.input.throttle = 0; n.input.brake = 0; n.input.handbrake = 1; n.input.steer = 0; n.input.nitro = 0; if (cur && cur.cd > 0) { n.vel.x *= 0.8; n.vel.z *= 0.8; } }
    else { const r = GM[cur.id].fixed(cur, dt); if (r) finish(r); }
    n.step(dt);
    G.Police.vcPair && G.Police.vcPair(P().vc, n, 0.2);
    // fell off an arena outside the sumo game: put the car back
    for (const vc of [P().vc, n]) if (vc.pos.y < Y - 40 && cur && cur.id !== 'sumo') { const s = cur.id; vc.reset(SITES[s][0], Y + 0.5, SITES[s][1], 0); }
  };
  NS.update = function (dt) {
    if (!nub) return;
    nub.vc.applyVisual(nub.v, dt); nub.v.chassis.updateMatrixWorld(true); nub.dmg.update(dt); G.FX.vehicleEffects(nub.vc, nub.v, dt, false);
    if (!cur) { hud('', ''); return; }
    if (cur.cd > 0) { cur.cd -= dt; P().enabled = false; if (cur.cd <= 0) P().enabled = true; }
    const [a, b] = GM[cur.id].frame(cur, dt);
    let big = null;
    if (cur.cd > 0) big = { t: cur.cd > 3 ? '' : String(Math.ceil(cur.cd)), c: '#ffcc33' };
    if (cur.flash && cur.flash.T > 0) { cur.flash.T -= dt; big = cur.flash; }
    if (cur.done) {
      cur.doneT += dt; big = cur.done === 'win' ? { t: 'YOU BEAT NUBTHONG!', c: '#7dff5a' } : { t: 'NUBTHONG WINS', c: '#ff5a64' };
      if (cur.doneT > 3.2) { cur = null; hud(''); openMenu(); return; }
    }
    hud(a, b, big);
  };
  function finish(r) {
    if (cur.done) return; cur.done = r; P().enabled = false;
    if (r === 'win') { if (!NS.beaten(cur.id)) { save()[cur.id] = Date.now(); G.Save.saveNow(); } G.Audio && G.Audio.ui && G.Audio.ui('ok');
      if (GAMES.every(x => NS.beaten(x.id)) && NS.reward()) NS.gotCar = true; }
  }
  NS.enter = function () { // run started on this map: show the handheld
    const p = P(); const [x, z] = SITES.kart; p.vc.reset(x, Y + 0.05, z - 90, Math.PI / 2); p.safe = { x, z: z - 90, heading: Math.PI / 2, y: Y };
    G.CameraRig.snap(p.vc); openMenu();
  };

  // ------------------------------------------------------------ the handheld (menu)
  let menu = null;
  function closeMenu() { if (!menu) return; menu.close(); menu = null; }
  function openMenu() {
    if (menu) return;
    P().enabled = false;
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:rgba(6,5,8,.72)';
    el.innerHTML = `<div style="display:flex;align-items:stretch;filter:drop-shadow(0 16px 30px rgba(0,0,0,.6))">
      <div style="width:64px;background:linear-gradient(#f4f5f7,#d4d7dc);border-radius:32px 0 0 32px;position:relative">
        <div style="position:absolute;left:14px;top:40px;width:36px;height:36px;border-radius:50%;background:#1a1c20;box-shadow:inset 0 -4px 0 #000"></div>
        <div style="position:absolute;left:19px;top:120px;width:26px;height:26px;background:#1a1c20;clip-path:polygon(35% 0,65% 0,65% 35%,100% 35%,100% 65%,65% 65%,65% 100%,35% 100%,35% 65%,0 65%,0 35%,35% 35%)"></div></div>
      <div style="background:#1a1c22;padding:16px 16px 8px;display:flex;flex-direction:column;align-items:center">
        <div class="scr" style="width:min(70vw,880px);aspect-ratio:16/9;background:#101218;border-radius:3px;padding:22px 26px;box-sizing:border-box;display:flex;flex-direction:column;font-family:var(--hfont,monospace)"></div>
        <div style="color:#6a6e78;font:700 11px monospace;letter-spacing:.3em;margin-top:8px">NUB · SWITCH</div></div>
      <div style="width:64px;background:linear-gradient(#f4f5f7,#d4d7dc);border-radius:0 32px 32px 0;position:relative">
        ${['top:26px;left:22px', 'top:48px;left:4px', 'top:48px;left:40px', 'top:70px;left:22px'].map(p => `<div style="position:absolute;${p};width:20px;height:20px;border-radius:50%;background:#1a1c20"></div>`).join('')}
        <div style="position:absolute;left:14px;top:118px;width:36px;height:36px;border-radius:50%;background:#1a1c20;box-shadow:inset 0 -4px 0 #000"></div></div></div>`;
    document.body.appendChild(el);
    const scr = el.querySelector('.scr');
    let sel = 0;
    const render = () => {
      const n = GAMES.filter(x => NS.beaten(x.id)).length;
      scr.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:baseline"><b style="color:#ffcc33;font-size:22px">NUBTHONG'S GAMES</b><span style="color:#aab;font-size:12px">${n === 4 ? "BEATEN 4/4 · NUBTHONG'S CAR IS YOURS" : 'BEATEN ' + n + '/4 · BEAT ALL FOUR FOR HIS CAR'}</span></div>
        <div style="flex:1;display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:16px 0 10px">${GAMES.map((g, i) => `<div data-i="${i}" style="cursor:pointer;background:${i === sel ? '#2a2e3a' : '#1a1d26'};border:${i === sel ? 3 : 1}px solid ${i === sel ? g.col : '#2e3240'};border-left:8px solid ${g.col};padding:14px 18px;display:flex;flex-direction:column;justify-content:center">
          <b style="color:#fff;font-size:20px">${g.name}</b><span style="color:#9aa0ae;font-size:12px;margin-top:4px">${g.sub.toUpperCase()}</span>
          <span style="margin-top:12px;font-size:12px;font-weight:800;color:${NS.beaten(g.id) ? '#7dff5a' : '#ff7a6a'}">${NS.beaten(g.id) ? '✓ BEATEN' : 'NOT BEATEN YET'}</span></div>`).join('')}</div>
        <div style="color:#8a8e98;font-size:11px;text-align:center">ARROWS / CLICK to choose · ENTER to play · ESC to leave · you drive your selected car</div>`;
      scr.querySelectorAll('[data-i]').forEach(d => d.addEventListener('click', () => { sel = +d.dataset.i; go(); }));
    };
    const go = () => { G.Audio && G.Audio.ui && G.Audio.ui('ok'); NS.start(GAMES[sel].id); };
    const key = e => {
      const k = e.key; let used = true;
      if (k === 'ArrowRight' || k === 'd') sel = (sel + 1) % 4; else if (k === 'ArrowLeft' || k === 'a') sel = (sel + 3) % 4;
      else if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'w' || k === 's') sel = (sel + 2) % 4;
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); e.stopPropagation(); go(); return; }
      else if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); G.Game.quitToMenu(); return; }
      else used = false;
      if (used) { e.preventDefault(); e.stopPropagation(); render(); G.Audio && G.Audio.ui && G.Audio.ui('nav'); }
    };
    window.addEventListener('keydown', key, true);
    render();
    if (NS.gotCar) { NS.gotCar = false; setTimeout(() => G.HUD && G.HUD.toast && G.HUD.toast("NUBTHONG'S CAR is in your garage!"), 300); }
    menu = { el, close() { window.removeEventListener('keydown', key, true); el.remove(); } };
    NS.menu = menu; NS._sel = i => { sel = i; render(); }; NS._go = go;
  }
  NS.exitRun = function () { closeMenu(); cur = null; hud(''); };
  NS._A = A; NS._cur = () => cur; // test hooks
  return NS;
})();
