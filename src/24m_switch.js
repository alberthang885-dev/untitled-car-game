// ---------------------------------------------------------------------------
// NUBTHONG'S SWITCH — a map of ten arenas floating high above the city. You
// drive your own selected car; Nubthong drives his. His handheld is the menu:
// pick a game, get dropped into its arena, beat him.
//  * Temple Circuit : 3-lap race on one walled track; ? boxes refill nitro
//  * Rocket Ball    : car football with a big ball, first to 3
//  * Bump Ring      : car sumo on a shrinking platform, best of 3
//  * Coin Rush      : grab more coins than him in 50 seconds
//  * Bomb Tag       : a bomb passes on contact; don't hold it when the fuse runs out
//  * Hill Hold      : hold the top of the hill alone for 20 seconds
//  * Gate Dash      : the same 10 gates for both, in order
//  * Bullseye       : jump, then stop on the target; closest wins
//  * Crumble        : tiles drop where you drive; last car standing
//  * Wreck It       : points for ramming him hard; first to 100
// Unlocked by reaching wanted 20 in the Nubthong's Sanctuary (24i_thai.js).
// Win all ten and Nubthong hands over his car.
// ---------------------------------------------------------------------------
G.NSwitch = (() => {
  const NS = { on: G.MAP === 'nswitch' }, TAU = Math.PI * 2;
  const GAMES = [
    { id: 'kart', name: 'TEMPLE CIRCUIT', sub: '3 laps · ? boxes refill nitro', col: '#e8b020' },
    { id: 'ball', name: 'ROCKET BALL', sub: 'car football · first to 3', col: '#3df2ff' },
    { id: 'sumo', name: 'BUMP RING', sub: 'push him off · best of 3', col: '#ff3d8b' },
    { id: 'coin', name: 'COIN RUSH', sub: 'most coins in 50 s', col: '#7dff5a' },
    { id: 'tag', name: 'BOMB TAG', sub: 'pass the bomb · best of 3', col: '#ff8a3a' },
    { id: 'hill', name: 'HILL HOLD', sub: 'hold the top alone · 20 s', col: '#b8ff3a' },
    { id: 'gates', name: 'GATE DASH', sub: '10 gates in order', col: '#3d8bff' },
    { id: 'bull', name: 'BULLSEYE', sub: 'jump, stop on target · best of 3', col: '#ff3d3d' },
    { id: 'crumble', name: 'CRUMBLE', sub: 'tiles fall away · best of 3', col: '#5ad0ff' },
    { id: 'derby', name: 'WRECK IT', sub: 'ram him · first to 100', col: '#c89a5a' },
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
  const SITES = { kart: [CX - 330, CZ - 330], ball: [CX + 300, CZ - 330], sumo: [CX - 330, CZ + 40], coin: [CX + 300, CZ + 40], tag: [CX - 330, CZ + 340],
    hill: [CX + 300, CZ + 340], gates: [CX - 330, CZ + 680], bull: [CX + 300, CZ + 640], crumble: [CX + 300, CZ + 900], derby: [CX - 330, CZ + 1000] };
  const solid = o => G.World.add(Object.assign({ noCamera: true, surf: 'road' }, o));
  const mats = {};
  const mat = basic => mats[basic ? 'b' : 's'] || (mats[basic ? 'b' : 's'] = basic ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
  const meshOf = (g, basic) => { const m = new THREE.Mesh(g.build(), mat(basic)); m.receiveShadow = !basic; m.castShadow = !basic; m.frustumCulled = false; NS.scene.add(m); return m; };
  function plate(g, x, z, w, d, col) { g.color(col); g.box(x, Y - 2, z, w, 2, d); solid({ kind: 'box', cx: x, cz: z, hx: w / 2, hz: d / 2, rot: 0, y0: Y - 2, y1: Y }); }
  // invisible 40 m walls round an arena's edge so nobody drives (or launches) off by accident; a glowing strip marks the edge
  function cage(g, x, z, w, d) {
    const hw = w / 2, hd = d / 2, T = 2;
    for (const [cx, cz, hx, hz] of [[x, z - hd - T / 2, hw + T, T / 2], [x, z + hd + T / 2, hw + T, T / 2], [x - hw - T / 2, z, T / 2, hd], [x + hw + T / 2, z, T / 2, hd]]) solid({ kind: 'box', cx, cz, hx, hz, rot: 0, y0: Y - 2, y1: Y + 40, surf: 'metal' });
    g.color('#7fe8ff'); for (const [cx, cz, ww, dd] of [[x, z - hd + 0.2, w, 0.4], [x, z + hd - 0.2, w, 0.4], [x - hw + 0.2, z, 0.4, d], [x + hw - 0.2, z, 0.4, d]]) g.box(cx, Y, cz, ww, 0.08, dd);
  }
  function wall(g, ax, az, bx, bz, h, col, t = 0.8) {
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), rot = Math.atan2(dx, dz);
    g.color(col); g.box((ax + bx) / 2, Y, (az + bz) / 2, t, h, L + t * 0.5, rot);
    solid({ kind: 'box', cx: (ax + bx) / 2, cz: (az + bz) / 2, hx: t / 2, hz: L / 2 + t * 0.25, rot, y0: Y - 2, y1: Y + h, surf: 'metal' });
  }

  // ------------------------------------------------------------ arenas
  const A = {};
  function buildKart() {
    const [ox, oz] = SITES.kart, N = 240, pts = [], TW = 20;
    for (let i = 0; i < N; i++) { const t = i / N * TAU, r = 1 + 0.14 * Math.sin(3 * t) + 0.05 * Math.sin(5 * t + 1);
      pts.push([ox + 175 * r * Math.cos(t), oz + 94 * (1 + 0.12 * Math.sin(3 * t + 1)) * Math.sin(t)]); }
    const tan = i => { const a = pts[(i + 1) % N], b = pts[(i + N - 1) % N]; return Math.atan2(a[0] - b[0], a[1] - b[1]); }; // heading convention: (sin h, cos h)
    const side = (i, o) => { const h = tan(i); return [pts[i][0] + Math.cos(h) * o, pts[i][1] - Math.sin(h) * o]; };
    const g = new G.Geo({}), gl = new G.Geo({});
    plate(g, ox, oz, 460, 280, '#3a8a44'); cage(g, ox, oz, 460, 280);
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
    const boxes = [40, 100, 160, 210].flatMap(i => [-1, 0, 1].map(o => { const p = side(i, o * 5.5); return { x: p[0], z: p[1], t: 0 }; }));
    const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 1.6, 1.6), new THREE.MeshBasicMaterial({ color: 0xffcc33 }), boxes.length); bm.frustumCulled = false; NS.scene.add(bm);
    A.kart = { pts, N, TW, tan, side, boxes, bm };
  }
  function buildBall() {
    const [ox, oz] = SITES.ball, HX = 60, HZ = 36, GW = 11, g = new G.Geo({});
    plate(g, ox, oz, HX * 2 + 24, HZ * 2 + 6, '#2a7a3c'); cage(g, ox, oz, HX * 2 + 24, HZ * 2 + 6);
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
    A.sumo = { ox, oz, mesh: m, R: 36, sol: null };
    setRing(36);
  }
  function setRing(R) {
    const S = A.sumo; S.R = R; S.mesh.scale.set(R, 1, R);
    if (S.sol) G.World.removeMany([S.sol]);
    S.sol = solid({ kind: 'cyl', cx: S.ox, cz: S.oz, r: R, y0: Y - 2, y1: Y });
  }
  function buildCoin() {
    const [ox, oz] = SITES.coin, H = 52, g = new G.Geo({});
    plate(g, ox, oz, H * 2 + 4, H * 2 + 4, '#3a3f46'); cage(g, ox, oz, H * 2 + 4, H * 2 + 4);
    for (let i = -H; i < H; i += 8) for (let k = -H; k < H; k += 8) if (((i + k) / 8) & 1) { g.color('#454b53'); g.box(ox + i + 4, Y + 0.02, oz + k + 4, 8, 0.02, 8); }
    const W = '#e8b020';
    wall(g, ox - H, oz - H, ox + H, oz - H, 3, W); wall(g, ox - H, oz + H, ox + H, oz + H, 3, W); wall(g, ox - H, oz - H, ox - H, oz + H, 3, W); wall(g, ox + H, oz - H, ox + H, oz + H, 3, W);
    const pil = [[-24, -24], [24, -24], [-24, 24], [24, 24], [0, 0], [-40, 0], [40, 0]].map(([x, z]) => [ox + x, oz + z]);
    for (const [x, z] of pil) { g.color('#c8302a'); g.cyl(x, Y, z, 3, 4, 12); g.color('#e8b020'); g.cyl(x, Y + 4, z, 3.3, 0.6, 12); solid({ kind: 'cyl', cx: x, cz: z, r: 3, y0: Y - 2, y1: Y + 4.6, surf: 'metal' }); }
    meshOf(g);
    const cm = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 0.25, 14).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23d }), 12); cm.frustumCulled = false; NS.scene.add(cm);
    A.coin = { ox, oz, H, pil, cm, coins: [] };
  }

  // ------------------------------------------------------------ six more arenas
  function arena(g, x, z, w, d, col) { plate(g, x, z, w, d, col); cage(g, x, z, w, d); }
  function rampVis(g, cx, cz, rot, len, w, h0, h1, col) { // a solid-looking wedge for G.World ramps
    const s = Math.sin(rot), c = Math.cos(rot), P = (lx, lz, y) => [cx + lx * c + lz * s, y, cz - lx * s + lz * c];
    g.color(col); const a = P(-w / 2, -len / 2, h0), b = P(w / 2, -len / 2, h0), cc = P(w / 2, len / 2, h1), d = P(-w / 2, len / 2, h1);
    g.quad(a, b, cc, d, [0, 1, 0]);
    g.color('#2a2d33'); for (const sx of [-1, 1]) g.tri(P(sx * w / 2, -len / 2, Y), P(sx * w / 2, len / 2, Y), P(sx * w / 2, len / 2, h1), [sx * c, 0, -sx * s]);
  }
  function addRamp(g, cx, cz, rot, len, w, h0, h1, col) { rampVis(g, cx, cz, rot, len, w, h0, h1, col); solid({ kind: 'ramp', cx, cz, hx: w / 2, hz: len / 2, rot, hA: h0, hB: h1, y0: Y - 2, curve: 1, surf: 'metal' }); }
  function blockS(g, x, z, w, d, h, col) { g.color(col); g.box(x, Y, z, w, h, d); solid({ kind: 'box', cx: x, cz: z, hx: w / 2, hz: d / 2, rot: 0, y0: Y - 2, y1: Y + h, surf: 'metal' }); }
  function buildTag() {
    const [ox, oz] = SITES.tag, H = 70, g = new G.Geo({});
    arena(g, ox, oz, H * 2, H * 2, '#3a3150');
    for (let i = -H; i < H; i += 10) { g.color(((i / 10) & 1) ? '#433a5c' : '#3a3150'); g.box(ox + i + 5, Y + 0.02, oz, 10, 0.02, H * 2); }
    for (const [x, z] of [[-30, -30], [30, -30], [-30, 30], [30, 30]]) blockS(g, ox + x, oz + z, 12, 12, 6, '#ff3d8b');
    blockS(g, ox, oz, 6, 20, 3, '#c8c4d8');
    meshOf(g);
    const bomb = new THREE.Group(), bm = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.4 })), fuse = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff5a20 }));
    fuse.position.y = 1.0; bomb.add(bm, fuse); NS.scene.add(bomb); bomb.visible = false;
    A.tag = { ox, oz, H, bomb, fuse };
  }
  function buildHill() {
    const [ox, oz] = SITES.hill, H = 75, g = new G.Geo({}), T = 9, HH = 4.5, L = 18;
    arena(g, ox, oz, H * 2, H * 2, '#2f5a36');
    g.color('#3f7a44'); g.box(ox, Y, oz, T * 2, HH, T * 2); solid({ kind: 'box', cx: ox, cz: oz, hx: T, hz: T, rot: 0, y0: Y - 2, y1: Y + HH, surf: 'metal' });
    g.color('#ffcc33'); g.box(ox, Y + HH, oz, T * 2 - 1, 0.05, T * 2 - 1);
    addRamp(g, ox, oz - T - L / 2, 0, L, T * 2, Y, Y + HH, '#8a7a5a'); addRamp(g, ox, oz + T + L / 2, Math.PI, L, T * 2, Y, Y + HH, '#8a7a5a');
    addRamp(g, ox - T - L / 2, oz, Math.PI / 2, L, T * 2, Y, Y + HH, '#8a7a5a'); addRamp(g, ox + T + L / 2, oz, -Math.PI / 2, L, T * 2, Y, Y + HH, '#8a7a5a');
    for (const [x, z] of [[-45, -45], [45, -45], [-45, 45], [45, 45]]) blockS(g, ox + x, oz + z, 8, 8, 3, '#c8302a');
    meshOf(g);
    A.hill = { ox, oz, T, HH };
  }
  function buildGates() {
    const [ox, oz] = SITES.gates, HX = 160, HZ = 110, g = new G.Geo({});
    arena(g, ox, oz, HX * 2, HZ * 2, '#24425e');
    const pil = []; const rng = new G.RNG(404);
    for (let i = 0; i < 14; i++) { const x = ox + rng.range(-HX + 25, HX - 25), z = oz + rng.range(-HZ + 25, HZ - 25); if (pil.some(p => Math.hypot(p[0] - x, p[1] - z) < 30)) continue; pil.push([x, z]); g.color('#d8dce2'); g.cyl(x, Y, z, 3.2, 7, 12); solid({ kind: 'cyl', cx: x, cz: z, r: 3.2, y0: Y - 2, y1: Y + 7, surf: 'metal' }); }
    meshOf(g);
    const gm = new THREE.InstancedMesh(new THREE.TorusGeometry(6, 0.55, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffffff }), 12); gm.frustumCulled = false; gm.count = 0; NS.scene.add(gm);
    A.gates = { ox, oz, HX, HZ, pil, gm, list: [] };
  }
  function buildBull() {
    const [ox, oz] = SITES.bull, HL = 170, HW = 26, g = new G.Geo({});
    arena(g, ox, oz, HL * 2, HW * 2, '#3a3f46');
    wall(g, ox - HL, oz, ox + HL, oz, 1.6, '#e8b020');
    for (const s of [-1, 1]) {
      const lz = oz + s * HW / 2, tx = ox + 100;
      addRamp(g, ox - 20, lz, Math.PI / 2, 16, 14, Y, Y + 3.4, '#e8b020');
      for (const [r, col] of [[12, '#f2f2f2'], [9, '#c8302a'], [6, '#f2f2f2'], [3, '#c8302a']]) { g.color(col); g.cyl(tx, Y + 0.02 + (12 - r) * 0.002, lz, r, 0.02, 28); }
    }
    meshOf(g);
    A.bull = { ox, oz, HL, HW, tx: ox + 100, rampX: ox - 12 };
  }
  function buildCrumble() {
    const [ox, oz] = SITES.crumble, N = 14, S = 6, g = new G.Geo({});
    cage(g, ox, oz, N * S, N * S); meshOf(g);
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(S - 0.25, 2, S - 0.25), new THREE.MeshStandardMaterial({ roughness: 0.8 }), N * N); im.frustumCulled = false; im.receiveShadow = true; NS.scene.add(im);
    const tiles = []; const c = new THREE.Color(), M4 = new THREE.Matrix4();
    for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) { const t = { x: ox + (i - N / 2 + 0.5) * S, z: oz + (k - N / 2 + 0.5) * S, t: -1, y: 0, vy: 0, sol: null }; tiles.push(t); im.setColorAt(i * N + k, c.set((i + k) & 1 ? '#5ad0ff' : '#3a9ad8')); M4.makeTranslation(t.x, Y - 1, t.z); im.setMatrixAt(i * N + k, M4); }
    A.crumble = { ox, oz, N, S, tiles, im };
  }
  function crumbleReset() {
    const Cr = A.crumble;
    for (const t of Cr.tiles) { if (t.sol) G.World.removeMany([t.sol]); t.t = -1; t.y = 0; t.vy = 0; t.sol = solid({ kind: 'box', cx: t.x, cz: t.z, hx: Cr.S / 2, hz: Cr.S / 2, rot: 0, y0: Y - 2, y1: Y }); }
  }
  function buildDerby() {
    const [ox, oz] = SITES.derby, H = 62, g = new G.Geo({});
    arena(g, ox, oz, H * 2, H * 2, '#5a4632');
    const W = '#d8dce2'; wall(g, ox - H + 1, oz - H + 1, ox + H - 1, oz - H + 1, 1.4, W); wall(g, ox - H + 1, oz + H - 1, ox + H - 1, oz + H - 1, 1.4, W); wall(g, ox - H + 1, oz - H + 1, ox - H + 1, oz + H - 1, 1.4, W); wall(g, ox + H - 1, oz - H + 1, ox + H - 1, oz + H - 1, 1.4, W);
    for (const [x, z] of [[-24, 0], [24, 0], [0, -24], [0, 24]]) { g.color('#1c1d20'); for (let k = 0; k < 3; k++) g.cyl(ox + x, Y + k * 0.8, oz + z, 2.2, 0.75, 12); solid({ kind: 'cyl', cx: ox + x, cz: oz + z, r: 2.2, y0: Y - 2, y1: Y + 2.4, surf: 'metal' }); }
    meshOf(g);
    A.derby = { ox, oz, H };
  }
  // ------------------------------------------------------------ Nubthong's car
  let nub = null;
  function makeNub() {
    const def = G.Vehicles.get('nubthong'), st = Object.assign({}, G.Mods.statsFor(def, null));
    st.topSpeed *= 0.62; st.accel *= 0.8; st.nitro = 4; // fast, but a car you can beat with good driving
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
      const gap = s.me.prog - s.nb.prog, want = NUBSTATS().topSpeed * (1 - clamp(curv * 0.5, 0, 0.42)) * (gap > 15 ? 1.08 : gap < -10 ? 0.9 : 1);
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
    kick(s) { const B = A.ball; place(P().vc, B.ox - 32, B.oz, Math.PI / 2); place(nub.vc, B.ox + 32, B.oz, -Math.PI / 2); Object.assign(B.b, { x: B.ox, y: Y + B.b.r + 4, z: B.oz, vx: 0, vy: 0, vz: 0 }); s.cd = Math.max(s.cd, 1.5); s.react = 0.4; },
    fixed(s, dt) {
      const B = A.ball, b = B.b;
      s.clock -= dt;
      if (s.react > 0) { s.react -= dt; drive(B.ox + 30, B.oz, { thr: 0 }); s.aimZ = G.rand.range(-1.2, 1.2); } // human-ish reaction at kickoff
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
    round(s) { const S = A.sumo; s.round++; setRing(36); s.rt = 0; place(P().vc, S.ox - 16, S.oz, Math.PI / 2); place(nub.vc, S.ox + 16, S.oz, -Math.PI / 2); P().vc.nitro = P().vc.nitroMax; nub.vc.nitro = nub.vc.nitroMax; s.cd = Math.max(s.cd, 1.5); },
    fixed(s, dt) {
      const S = A.sumo, me = P().vc, n = nub.vc;
      s.rt += dt; const R = Math.max(13, 36 - s.rt * 0.45); if (Math.abs(R - S.R) > 0.25) setRing(R);
      const dc = Math.hypot(n.pos.x - S.ox, n.pos.z - S.oz);
      if (dc > S.R * 0.7) drive(S.ox, S.oz, { thr: 1 });
      else { const err = drive(me.pos.x + me.vel.x * 0.3, me.pos.z + me.vel.z * 0.3, {}); n.input.nitro = Math.abs(err) < 0.3 && Math.hypot(me.pos.x - n.pos.x, me.pos.z - n.pos.z) < 24 ? 1 : 0; }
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
    start(s) { const Cn = A.coin; s.sc = [0, 0]; s.clock = 50; Cn.coins.length = 0; for (let i = 0; i < 10; i++) this.spawn(); place(P().vc, Cn.ox - 30, Cn.oz - 12, Math.PI / 2); place(nub.vc, Cn.ox + 30, Cn.oz + 12, -Math.PI / 2); s.target = null; },
    spawn() { const Cn = A.coin; for (let k = 0; k < 30; k++) { const x = Cn.ox + G.rand.range(-Cn.H + 4, Cn.H - 4), z = Cn.oz + G.rand.range(-Cn.H + 4, Cn.H - 4); if (Cn.pil.every(p => Math.hypot(p[0] - x, p[1] - z) > 6.5)) { Cn.coins.push({ x, z }); return; } } },
    fixed(s, dt) {
      const Cn = A.coin, me = P().vc, n = nub.vc;
      s.clock -= dt;
      if (!s.target || !Cn.coins.includes(s.target) || Math.random() < dt * 0.4) {
        let best = 1e9; for (const c of Cn.coins) { const d = Math.hypot(c.x - n.pos.x, c.z - n.pos.z) + Math.abs(wrap(Math.atan2(c.x - n.pos.x, c.z - n.pos.z) - n.heading)) * 10 - Math.hypot(c.x - me.pos.x, c.z - me.pos.z) * 0.3; if (d < best) { best = d; s.target = c; } }
      }
      if (s.target) { const err = Math.abs(wrap(Math.atan2(s.target.x - n.pos.x, s.target.z - n.pos.z) - n.heading)), dist = Math.hypot(s.target.x - n.pos.x, s.target.z - n.pos.z);
        const want = clamp(dist * 1.2 + 7, 10, 36) * (err > 0.9 ? 0.5 : 1); drive(s.target.x, s.target.z, { thr: n.speed < want ? 1 : 0 }); if (n.speed > want + 5) n.input.brake = 0.6; }
      for (const [k, vc] of [[0, me], [1, n]]) for (let i = Cn.coins.length - 1; i >= 0; i--) if (Math.hypot(Cn.coins[i].x - vc.pos.x, Cn.coins[i].z - vc.pos.z) < 3) { Cn.coins.splice(i, 1); s.sc[k]++; this.spawn(); if (k === 0) G.Audio && G.Audio.ui && G.Audio.ui('ok'); }
      if (s.clock <= 0) return s.sc[0] > s.sc[1] ? 'win' : 'lose';
    },
    frame(s) { const Cn = A.coin, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), G.time * 3);
      for (let k = 0; k < 12; k++) { const c = Cn.coins[k]; M4.compose(new THREE.Vector3(c ? c.x : 0, Y + 1.3, c ? c.z : 0), Q, new THREE.Vector3().setScalar(c ? 1 : 0)); Cn.cm.setMatrixAt(k, M4); } Cn.cm.instanceMatrix.needsUpdate = true;
      return ['YOU ' + s.sc[0] + '  —  ' + s.sc[1] + ' NUBTHONG', '0:' + String(Math.max(0, Math.ceil(s.clock))).padStart(2, '0') + ' LEFT']; },
  };

  // ------------------------------------------------------------ the six new games
  const dist2 = (a, b) => Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
  GM.tag = { // a bomb passes on contact; whoever holds it when the fuse runs out loses the round
    start(s) { s.w = [0, 0]; s.round = 0; this.round(s); },
    round(s) { const T = A.tag; s.round++; place(P().vc, T.ox - 45, T.oz, Math.PI / 2); place(nub.vc, T.ox + 45, T.oz, -Math.PI / 2); s.holder = s.round % 2 ? 1 : 0; s.fuse = 30; s.passCd = 1.5; s.cd = Math.max(s.cd, 1.5); s.flee = null; s.fleeT = 0; P().vc.nitro = P().vc.nitroMax; nub.vc.nitro = nub.vc.nitroMax; },
    fixed(s, dt) {
      const T = A.tag, me = P().vc, n = nub.vc;
      s.fuse -= dt; s.passCd -= dt;
      if (dist2(me, n) < 5.4 && s.passCd <= 0) { s.holder = 1 - s.holder; s.passCd = 1.3; s.flash = { t: s.holder ? 'TAGGED HIM!' : 'TAGGED!', c: s.holder ? '#7dff5a' : '#ff5a64', T: 0.9 }; }
      if (s.holder === 1) { const lead = clamp(dist2(me, n) / 30, 0, 0.9), err = drive(me.pos.x + me.vel.x * lead, me.pos.z + me.vel.z * lead, {}); n.input.nitro = Math.abs(err) < 0.3 && dist2(me, n) < 40 && s.passCd < 0 ? 1 : 0; }
      else { // flee: pick the open spot farthest from you, re-think often
        s.fleeT -= dt;
        if (!s.flee || s.fleeT <= 0 || Math.hypot(s.flee[0] - n.pos.x, s.flee[1] - n.pos.z) < 10) { let best = -1e9; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, x = T.ox + Math.cos(a) * 52, z = T.oz + Math.sin(a) * 52, sc = Math.hypot(x - me.pos.x, z - me.pos.z) - Math.abs(wrap(Math.atan2(x - n.pos.x, z - n.pos.z) - n.heading)) * 12; if (sc > best) { best = sc; s.flee = [x, z]; } } s.fleeT = 0.7; }
        drive(s.flee[0], s.flee[1], { nitro: dist2(me, n) < 14 });
      }
      if (s.fuse <= 0) { const youLose = s.holder === 0; s.w[youLose ? 1 : 0]++; s.flash = { t: youLose ? 'BOOM! YOU HAD IT' : 'BOOM! HE HAD IT', c: youLose ? '#ff5a64' : '#7dff5a', T: 2 };
        if (s.w[0] >= 2) return 'win'; if (s.w[1] >= 2) return 'lose'; this.round(s); }
    },
    frame(s) { const T = A.tag, h = s.holder ? nub.vc : P().vc; T.bomb.visible = true; T.bomb.position.set(h.pos.x, h.pos.y + 2.6, h.pos.z); T.fuse.scale.setScalar(1 + Math.sin(G.time * 18) * 0.4);
      return ['YOU ' + s.w[0] + '  —  ' + s.w[1] + ' NUBTHONG', (s.holder ? 'HE HAS THE BOMB · RUN!' : 'YOU HAVE THE BOMB · TAG HIM!') + '  ·  ' + Math.max(0, Math.ceil(s.fuse)) + ' S']; },
    end() { A.tag.bomb.visible = false; },
  };
  GM.hill = { // hold the top of the hill alone; first to 20 seconds
    start(s) { const Hl = A.hill; s.sc = [0, 0]; place(P().vc, Hl.ox - 55, Hl.oz - 55, Math.PI / 4); place(nub.vc, Hl.ox + 55, Hl.oz + 55, -3 * Math.PI / 4); P().vc.nitro = P().vc.nitroMax; nub.vc.nitro = nub.vc.nitroMax; },
    on(vc) { const Hl = A.hill; return Math.abs(vc.pos.x - Hl.ox) < Hl.T && Math.abs(vc.pos.z - Hl.oz) < Hl.T && vc.pos.y > Y + Hl.HH - 0.6; },
    fixed(s, dt) {
      const Hl = A.hill, me = P().vc, n = nub.vc, mi = this.on(me), ni = this.on(n);
      if (mi && !ni) s.sc[0] += dt; else if (ni && !mi) s.sc[1] += dt;
      if (ni && mi) { const err = drive(me.pos.x, me.pos.z, {}); n.input.nitro = Math.abs(err) < 0.3 ? 1 : 0; }
      else if (ni) { const a = G.time * 0.9; drive(Hl.ox + Math.cos(a) * 3, Hl.oz + Math.sin(a) * 3, { thr: n.speed < 5 ? 0.7 : 0 }); }
      else { // get up there: line up on the nearest ramp, then climb; knock you off if you're up first
        const dx = n.pos.x - Hl.ox, dz = n.pos.z - Hl.oz, onRamp = (Math.abs(dz) < Hl.T - 2.5 && Math.abs(dx) < Hl.T + 24) || (Math.abs(dx) < Hl.T - 2.5 && Math.abs(dz) < Hl.T + 24);
        if (onRamp || Math.max(Math.abs(dx), Math.abs(dz)) < Hl.T + 4) drive(mi ? me.pos.x : Hl.ox, mi ? me.pos.z : Hl.oz, { nitro: mi });
        else { const ax = Math.abs(dx) > Math.abs(dz); drive(ax ? Hl.ox + Math.sign(dx) * (Hl.T + 26) : Hl.ox, ax ? Hl.oz : Hl.oz + Math.sign(dz) * (Hl.T + 26), {}); }
      }
      if (s.sc[0] >= 20) return 'win'; if (s.sc[1] >= 20) return 'lose';
    },
    frame(s) { return ['YOU ' + s.sc[0].toFixed(1) + '  —  ' + s.sc[1].toFixed(1) + ' NUBTHONG', 'HOLD THE HILL ALONE · FIRST TO 20 SECONDS']; },
  };
  GM.gates = { // the same 10 gates for both of you, in order; first through all of them wins
    start(s) {
      const Gt = A.gates, rng = G.rand; Gt.list.length = 0; let px = Gt.ox - Gt.HX + 30, pz = Gt.oz;
      for (let tries = 0; Gt.list.length < 10 && tries < 5000; tries++) { const x = Gt.ox + rng.range(-Gt.HX + 18, Gt.HX - 18), z = Gt.oz + rng.range(-Gt.HZ + 18, Gt.HZ - 18), d = Math.hypot(x - px, z - pz);
        if (d < 55 || d > 140 || Gt.pil.some(p => Math.hypot(p[0] - x, p[1] - z) < 14)) continue; Gt.list.push({ x, z, h: Math.atan2(x - px, z - pz) }); px = x; pz = z; }
      place(P().vc, Gt.ox - Gt.HX + 22, Gt.oz - 6, Math.PI / 2); place(nub.vc, Gt.ox - Gt.HX + 22, Gt.oz + 6, Math.PI / 2); s.gi = [0, 0];
    },
    fixed(s, dt) {
      const Gt = A.gates, me = P().vc, n = nub.vc;
      [me, n].forEach((vc, k) => { const gt = Gt.list[s.gi[k]]; if (gt && Math.hypot(gt.x - vc.pos.x, gt.z - vc.pos.z) < 6.8) { s.gi[k]++; if (k === 0) G.Audio && G.Audio.ui && G.Audio.ui('ok'); } });
      const gt = Gt.list[s.gi[1]], nx = Gt.list[s.gi[1] + 1];
      if (gt) { const dd = Math.hypot(gt.x - n.pos.x, gt.z - n.pos.z), turn = nx ? Math.abs(wrap(Math.atan2(nx.x - gt.x, nx.z - gt.z) - Math.atan2(gt.x - n.pos.x, gt.z - n.pos.z))) : 0;
        const want = dd > 35 ? 99 : 18 + (1 - clamp(turn / 2, 0, 1)) * 30, err = drive(gt.x, gt.z, { thr: n.speed < want ? 1 : 0 }); n.input.nitro = Math.abs(err) < 0.15 && dd > 45 ? 1 : 0; if (n.speed > want + 4) n.input.brake = 0.7; }
      if (s.gi[0] >= Gt.list.length) return 'win'; if (s.gi[1] >= Gt.list.length) return 'lose';
    },
    frame(s) { const Gt = A.gates, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), c = new THREE.Color();
      Gt.list.forEach((gt, k) => { Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), gt.h); const done = k < s.gi[0]; M4.compose(V.set(gt.x, Y + 6.2, gt.z), Q, Sc.setScalar(done ? 0.35 : 1)); Gt.gm.setMatrixAt(k, M4);
        Gt.gm.setColorAt(k, c.set(k === s.gi[0] ? '#7dff5a' : k === s.gi[1] ? '#ff5a64' : done ? '#555a66' : '#ffcc33')); });
      Gt.gm.count = Gt.list.length; Gt.gm.instanceMatrix.needsUpdate = true; Gt.gm.instanceColor && (Gt.gm.instanceColor.needsUpdate = true);
      return ['GATE ' + Math.min(10, s.gi[0] + 1) + ' / 10', 'NUBTHONG ON GATE ' + Math.min(10, s.gi[1] + 1) + '  ·  GREEN = YOURS, RED = HIS']; },
    end() { A.gates.gm.count = 0; },
  };
  GM.bull = { // hit the kicker, land, stop dead on the bullseye; closest wins the round, best of 3
    start(s) { s.w = [0, 0]; s.round = 0; this.round(s); },
    round(s) { const B = A.bull; s.round++; place(P().vc, B.ox - B.HL + 12, B.oz - B.HW / 2, Math.PI / 2); place(nub.vc, B.ox - B.HL + 12, B.oz + B.HW / 2, Math.PI / 2); s.t = 0; s.res = [null, null]; s.cd = Math.max(s.cd, 1.5); s.miss = G.rand.range(-0.3, 0.34); P().vc.nitro = P().vc.nitroMax; nub.vc.nitro = 0; },
    fixed(s, dt) {
      const B = A.bull, me = P().vc, n = nub.vc; s.t += dt;
      const lz = B.oz + B.HW / 2, past = n.pos.x > B.rampX + 6, rem = B.tx - n.pos.x;
      if (s.res[1] != null) drive(B.tx + 60, lz, { thr: 0 });
      else if (!past || !n.grounded) drive(B.tx + 60, lz, { thr: past ? 0 : 1 });
      else { const stop = n.speed * n.speed / (2 * 24) * (1 + s.miss); drive(B.tx + 60, lz, { thr: rem > stop + 6 ? 0.5 : 0 }); if (rem < stop) { n.input.throttle = 0; n.input.brake = 0; n.vel.x *= 1 - clamp(24 * dt / Math.max(1, n.speed), 0, 1); n.vel.z *= 1 - clamp(24 * dt / Math.max(1, n.speed), 0, 1); } }
      [me, n].forEach((vc, k) => { if (s.res[k] == null && ((vc.pos.x > B.rampX + 6 && vc.grounded && vc.speed < 0.6) || s.t > 16)) s.res[k] = Math.hypot(vc.pos.x - B.tx, vc.pos.z - (B.oz + (k ? 1 : -1) * B.HW / 2)) + (vc.pos.x > B.rampX + 6 ? 0 : 200); });
      if (s.res[0] != null && s.res[1] != null) { const you = s.res[0] < s.res[1]; s.w[you ? 0 : 1]++; s.flash = { t: (you ? 'YOUR ROUND · ' : 'HIS ROUND · ') + s.res[0].toFixed(1) + ' M VS ' + s.res[1].toFixed(1) + ' M', c: you ? '#7dff5a' : '#ff5a64', T: 2.4 };
        if (s.w[0] >= 2) return 'win'; if (s.w[1] >= 2) return 'lose'; this.round(s); }
    },
    frame(s) { return ['YOU ' + s.w[0] + '  —  ' + s.w[1] + ' NUBTHONG', 'ROUND ' + s.round + '  ·  JUMP, THEN STOP ON THE BULLSEYE' + (s.res[0] != null ? '  ·  YOURS: ' + s.res[0].toFixed(1) + ' M' : '')]; },
  };
  GM.crumble = { // every tile you touch drops away a moment later; last car standing, best of 3
    start(s) { s.w = [0, 0]; s.round = 0; this.round(s); },
    round(s) { const Cr = A.crumble; s.round++; crumbleReset(); place(P().vc, Cr.ox - 24, Cr.oz, Math.PI / 2); place(nub.vc, Cr.ox + 24, Cr.oz, -Math.PI / 2); s.cd = Math.max(s.cd, 1.5); s.tg = null; s.tgT = 0; s.grace = 0; s.rt = 0; s.fall = [0, 0]; },
    tileAt(x, z) { const Cr = A.crumble, i = Math.floor((x - Cr.ox) / Cr.S + Cr.N / 2), k = Math.floor((z - Cr.oz) / Cr.S + Cr.N / 2); return i >= 0 && k >= 0 && i < Cr.N && k < Cr.N ? Cr.tiles[i * Cr.N + k] : null; },
    fixed(s, dt) {
      const Cr = A.crumble, me = P().vc, n = nub.vc;
      s.rt += dt;
      if (s.rt > 1.5) for (const vc of [me, n]) if (vc.grounded && vc.pos.y > Y - 0.5) for (const f of [0, 1.6, -1.6]) { const t = this.tileAt(vc.pos.x + Math.sin(vc.heading) * f, vc.pos.z + Math.cos(vc.heading) * f); if (t && t.t < 0) t.t = 0.95; }
      for (const t of Cr.tiles) if (t.t > 0) { t.t -= dt; if (t.t <= 0) { t.t = 0; G.World.removeMany([t.sol]); t.sol = null; } }
      s.tgT -= dt;
      if (s.rt > 20 && Math.random() < dt * (1 + (s.rt - 20) * 0.25)) { const t = Cr.tiles[Math.floor(Math.random() * Cr.tiles.length)]; if (t.t < 0) t.t = 0.9; } // the floor starts going by itself
      const ok = t => t && t.t < 0, holes = t => { let h = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = this.tileAt(t.x + a * Cr.S, t.z + b * Cr.S); if (!ok(q)) h++; } return h; };
      if (!s.tg || !ok(s.tg) || s.tgT <= 0 || Math.hypot(s.tg.x - n.pos.x, s.tg.z - n.pos.z) < 5) { let best = -1e9; for (let k = 0; k < 40; k++) { const t = Cr.tiles[Math.floor(Math.random() * Cr.tiles.length)]; if (!ok(t)) continue; const d = Math.hypot(t.x - n.pos.x, t.z - n.pos.z); if (d < 8) continue;
        let clear = 0; for (let f = 0.2; f < 1; f += 0.2) clear += ok(this.tileAt(n.pos.x + (t.x - n.pos.x) * f, n.pos.z + (t.z - n.pos.z) * f)) ? 0 : 1;
        const sc = -holes(t) * 6 - clear * 25 - d * 0.15 - Math.hypot(t.x - Cr.ox, t.z - Cr.oz) * 0.25 - Math.abs(wrap(Math.atan2(t.x - n.pos.x, t.z - n.pos.z) - n.heading)) * 8; if (sc > best) { best = sc; s.tg = t; } } s.tgT = 0.8; }
      if (s.tg) drive(s.tg.x, s.tg.z, { thr: n.speed < 13 ? 1 : 0 });
      let mo = me.pos.y < Y - 4, no = n.pos.y < Y - 4;
      if (mo && !s.fall[0]) s.fall[0] = s.rt; if (no && !s.fall[1]) s.fall[1] = s.rt;
      if (mo || no) { s.grace += dt; if (s.grace > 0.4 || (mo && no)) {
        if (mo && no && s.fall[0] !== s.fall[1]) { if (s.fall[0] < s.fall[1]) no = false; else mo = false; } // both went: whoever dropped first loses
        if (no && !mo) { s.w[0]++; s.flash = { t: 'HE FELL THROUGH!', c: '#7dff5a', T: 2 }; } else if (mo && !no) { s.w[1]++; s.flash = { t: 'YOU FELL THROUGH', c: '#ff5a64', T: 2 }; } else s.flash = { t: 'DRAW', c: '#fff', T: 2 };
        if (s.w[0] >= 2) return 'win'; if (s.w[1] >= 2) return 'lose'; this.round(s); } }
    },
    frame(s, dt) { const Cr = A.crumble, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Sc = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
      Cr.tiles.forEach((t, k) => { if (!t.sol && t.t === 0) { t.vy -= 20 * dt; t.y += t.vy * dt; } const shake = t.t > 0 ? Math.sin(G.time * 60 + k) * 0.06 : 0; M4.compose(V.set(t.x + shake, Y - 1 + t.y, t.z), Q, Sc.setScalar(t.y < -60 ? 0 : 1)); Cr.im.setMatrixAt(k, M4);
        if (t.t > 0) Cr.im.setColorAt(k, c.set('#ff8a3a')); else if (t.t < 0) Cr.im.setColorAt(k, c.set(((Math.floor(k / Cr.N) + k % Cr.N) & 1) ? '#5ad0ff' : '#3a9ad8')); });
      Cr.im.instanceMatrix.needsUpdate = true; Cr.im.instanceColor && (Cr.im.instanceColor.needsUpdate = true);
      return ['YOU ' + s.w[0] + '  —  ' + s.w[1] + ' NUBTHONG', 'ROUND ' + s.round + '  ·  TILES DROP WHERE YOU DRIVE · KEEP MOVING']; },
  };
  GM.derby = { // ram him: the harder you hit, the more points; first to 100
    start(s) { const D = A.derby; s.sc = [0, 0]; s.hitCd = 0; s.clock = 120; place(P().vc, D.ox - 40, D.oz, Math.PI / 2); place(nub.vc, D.ox + 40, D.oz, -Math.PI / 2); P().vc.nitro = P().vc.nitroMax; nub.vc.nitro = nub.vc.nitroMax; s.back = 0; },
    fixed(s, dt) {
      const me = P().vc, n = nub.vc; s.hitCd -= dt; s.clock -= dt;
      const d = dist2(me, n);
      if (d < 5.6 && s.hitCd <= 0) {
        const ux = (n.pos.x - me.pos.x) / (d || 1), uz = (n.pos.z - me.pos.z) / (d || 1), a = me.vel.x * ux + me.vel.z * uz, b = -(n.vel.x * ux + n.vel.z * uz);
        if (Math.max(a, b) > 5) { const k = a > b ? 0 : 1, pts = Math.round((Math.max(a, b) - Math.max(0, Math.min(a, b)) * 0.5) * (a > b ? 1.6 : 1.1)); s.sc[k] += pts; s.hitCd = 0.8; s.flash = { t: (k ? 'HE HIT YOU +' : 'SMASH +') + pts, c: k ? '#ff5a64' : '#7dff5a', T: 0.9 }; if (k === 1) s.back = 0.7; }
      }
      if (s.back > 0) { s.back -= dt; drive(n.pos.x * 2 - me.pos.x, n.pos.z * 2 - me.pos.z, {}); } // back off for a run-up
      else if (d < 9 && n.speed < 5) { nub.revT = 0.8; drive(me.pos.x, me.pos.z, {}); }
      else { const lead = clamp(d / 35, 0, 0.8), err = drive(me.pos.x + me.vel.x * lead, me.pos.z + me.vel.z * lead, {}); n.input.nitro = Math.abs(err) < 0.25 && d > 12 && d < 45 ? 1 : 0; }
      if (s.sc[0] >= 100) return 'win'; if (s.sc[1] >= 100) return 'lose';
      if (s.clock <= 0 && s.sc[0] !== s.sc[1]) return s.sc[0] > s.sc[1] ? 'win' : 'lose';
    },
    frame(s) { const t = Math.max(0, Math.ceil(s.clock)); return ['YOU ' + s.sc[0] + '  —  ' + s.sc[1] + ' NUBTHONG', (s.clock > 0 ? Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') : 'NEXT HIT WINS') + '  ·  HIT HIM HARD · FIRST TO 100']; },
  };
  // ------------------------------------------------------------ flow
  NS.init = function (scene) { NS.scene = scene; buildKart(); buildBall(); buildSumo(); buildCoin(); buildTag(); buildHill(); buildGates(); buildBull(); buildCrumble(); buildDerby(); makeNub(); G.Police.crime = () => {}; };
  NS.start = function (id) {
    closeMenu();
    const p = P(); p.repair(); p.dmg.armor = 40;
    if (nub.dmg.health < 0.999 || nub.dmg.wrecked) { NS.scene.remove(nub.v.root); makeNub(); } // a fresh, undamaged Nubthong every game (damage used to carry over and leave him wrecked)
    if (cur && GM[cur.id].end) GM[cur.id].end(cur); cur = { id, cd: 3.2, flash: null, done: null, doneT: 0 }; GM[id].start(cur);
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
    for (const vc of [P().vc, n]) if (vc.pos.y < Y - 40 && cur && cur.id !== 'sumo' && cur.id !== 'crumble') { const s = cur.id; vc.reset(SITES[s][0], Y + 0.5, SITES[s][1], 0); }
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
      if (cur.doneT > 3.2) { GM[cur.id].end && GM[cur.id].end(cur); cur = null; hud(''); openMenu(); return; }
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
    G.CameraRig.snap(p.vc); P().enabled = false;
    const T = G.Thai, ready = T && T.ready ? T.ready() : true;
    if (T && T.say) T.say({ text: ready ? '"Welcome back to my home. Pick a game on my Switch.<br>Beat me in all ten and my car is yours."' : '"Welcome to my home! These are my games.<br>Get to WANTED 20 in my Sanctuary and you can play against me in them."', btn: ready ? "LET'S PLAY" : 'OKAY', done: openMenu });
    else openMenu();
  };
  NS.ready = () => (G.Thai && G.Thai.ready ? G.Thai.ready() : true);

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
      scr.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:baseline"><b style="color:#ffcc33;font-size:22px">NUBTHONG'S GAMES</b><span style="color:#aab;font-size:12px">${!NS.ready() ? '<b style="color:#ff7a6a">LOCKED · REACH WANTED 20 IN HIS SANCTUARY</b>' : n === GAMES.length ? 'BEATEN ' + n + '/' + n + " · NUBTHONG'S CAR IS YOURS" : 'BEATEN ' + n + '/' + GAMES.length + ' · BEAT ALL ' + GAMES.length + ' FOR HIS CAR'}</span></div>
        <div style="flex:1;display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin:14px 0 8px">${GAMES.map((g, i) => `<div data-i="${i}" style="cursor:pointer;background:${i === sel ? '#2a2e3a' : '#1a1d26'};border:${i === sel ? 3 : 1}px solid ${i === sel ? g.col : '#2e3240'};border-left:8px solid ${g.col};padding:10px 10px;display:flex;flex-direction:column;justify-content:center">
          <b style="color:#fff;font-size:15px">${g.name}</b><span style="color:#9aa0ae;font-size:10px;margin-top:4px">${g.sub.toUpperCase()}</span>
          <span style="margin-top:8px;font-size:10px;font-weight:800;color:${NS.beaten(g.id) ? '#7dff5a' : '#ff7a6a'}">${NS.beaten(g.id) ? '✓ BEATEN' : 'NOT BEATEN YET'}</span></div>`).join('')}</div>
        <div style="color:#8a8e98;font-size:11px;text-align:center">ARROWS / CLICK to choose · ENTER to play · ESC to leave · you drive your selected car</div>`;
      scr.querySelectorAll('[data-i]').forEach(d => d.addEventListener('click', () => { sel = +d.dataset.i; go(); }));
    };
    const go = () => { if (!NS.ready()) { G.Audio && G.Audio.ui && G.Audio.ui('back'); G.HUD.toast && G.HUD.toast("Reach WANTED 20 in Nubthong's Sanctuary to play his games"); return; } G.Audio && G.Audio.ui && G.Audio.ui('ok'); NS.start(GAMES[sel].id); };
    const key = e => {
      const k = e.key; let used = true;
      const NG = GAMES.length; if (k === 'ArrowRight' || k === 'd') sel = (sel + 1) % NG; else if (k === 'ArrowLeft' || k === 'a') sel = (sel + NG - 1) % NG;
      else if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'w' || k === 's') sel = (sel + 5) % NG;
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
  NS.exitRun = function () { closeMenu(); if (cur && GM[cur.id].end) GM[cur.id].end(cur); cur = null; hud(''); };
  NS._A = A; NS._cur = () => cur; // test hooks
  return NS;
})();
