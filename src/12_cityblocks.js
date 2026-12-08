// ---------------------------------------------------------------------------
// CITY BLOCKS — every block is a continuous street wall of shops and
// buildings (district sets the height and style); downtown blocks also grow
// a tower out of the courtyard. Emits shared detail meshes (neon signs,
// billboards, beacons, ramps) and spawn lists for props/trees/parked cars.
// ---------------------------------------------------------------------------
G.CityBlocks = (() => {
  const CB = {};
  const C = G.City, Bd = G.Buildings;
  CB.trees = []; CB.props = []; CB.parked = []; CB.ramps = []; CB.fountains = [];

  function ctxFor(x, z) {
    const ch = G.Ground.chunk(x, z);
    return { fb: ch.fb, beacons: CB.beacons, signs: CB.signs, billboards: CB.billboards, crownLights: CB.crownLights };
  }
  CB.addRamp = function (cx, cz, rot, len, width, hA, hB, curve = 1, color = '#d9a02a') {
    const s = G.World.add({ kind: 'ramp', cx, cz, hx: width / 2, hz: len / 2, rot, hA, hB, y0: 0, curve, surf: 'metal' });
    s.color = color; CB.ramps.push(s); return s;
  };

  const DOPT = {
    OLDTOWN: { hMin: 6, hMax: 12, styles: [3, 3, 2], shopP: 0.9 },
    MIDTOWN: { hMin: 7, hMax: 16, styles: [2, 3, 7, 2], shopP: 0.85 },
    DOWNTOWN: { hMin: 9, hMax: 24, styles: [1, 7, 2, 4], shopP: 0.8 },
    LAKEFRONT: { hMin: 7, hMax: 16, styles: [7, 1, 2], shopP: 0.8 },
    HEIGHTS: { hMin: 6, hMax: 12, styles: [3, 2, 2], shopP: 0.6 },
    PORT: { hMin: 6, hMax: 9, styles: [6, 2], shopP: 0.2 },
    WESTEND: { hMin: 6, hMax: 14, styles: [3, 2, 7], shopP: 0.85 },
    NORTHSIDE: { hMin: 6, hMax: 12, styles: [3, 2, 2], shopP: 0.7 },
    SOUTHSIDE: { hMin: 7, hMax: 16, styles: [2, 3, 7], shopP: 0.8 },
    FARSHORE: { hMin: 7, hMax: 18, styles: [7, 1, 2], shopP: 0.8 },
  };

  function fillNormal(b, rng) {
    if (G.MAP === 'moon' && G.Moon) { G.Moon.fill(ctxFor(b.cx, b.cz), b, rng); return; } // M.O.O.N.: craters and a few base modules, no rows or trees
    if (G.MAP === 'thai' && G.Thai && G.Thai.fill(ctxFor(b.cx, b.cz), b, rng)) { treesAlongCurb(b, rng, 0.7, true); return; } // Nubthong's Sanctuary: the odd temple block
    if (G.Extra && G.Extra.on && G.Extra.fill) { const p = G.Extra.fill(ctxFor(b.cx, b.cz), b, rng); if (p) treesAlongCurb(b, rng, p, false); return; } // Frostbite / Midnight / Dust Bowl: their own blocks (24l_extra.js)
    const ctx = ctxFor(b.cx, b.cz);
    const key = Object.keys(C.DIST).find(k => C.DIST[k] === b.district) || 'MIDTOWN';
    const PU = G.MAP === 'purple' && G.Mega && G.Mega.on; // Zone: Purple: taller canyon rows + a megastructure per block (24f_megacity.js)
    const opt = PU ? G.Mega.opt(DOPT[key] || DOPT.MIDTOWN) : DOPT[key] || DOPT.MIDTOWN;
    // ~30% of ordinary blocks are rooftop blocks: equal-height roofs you reach by a long concrete ramp
    const roof = !PU && key !== 'DOWNTOWN' && key !== 'PORT' && rng.chance(0.3) ? { floors: rng.pick([2, 2, 3]), skip: 36 } : null;
    if (!PU) Bd.rowBlock(ctx, b, rng, roof ? Object.assign({}, opt, { rooftop: roof }) : opt); // Zone: Purple has open plazas instead of rows
    if (roof) rooftopRamps(b, roof);
    if (PU) G.Mega.fill(ctx, b, rng);
    else if ((key === 'DOWNTOWN' && rng.chance(0.35)) || (key === 'LAKEFRONT' && rng.chance(0.15))) { // the odd landmark tower; most of the city stays low
      const lot = { cx: b.cx + rng.range(-12, 12), cz: b.cz, w: rng.range(30, 46), d: 22 };
      const H = key === 'DOWNTOWN' ? rng.range(34, 58) : rng.range(26, 40);
      rng.pick([Bd.towerSetback, Bd.towerTaper, Bd.towerSetback])(ctx, lot, H, rng);
    }
    treesAlongCurb(b, rng, key === 'HEIGHTS' || key === 'OLDTOWN' ? 0.7 : 0.45, key === 'LAKEFRONT');
  }

  function rooftopRamps(b, roof) {
    const H = 0.15 + roof.floors * 3.4 + 0.8, zN = b.cz - (C.LZI - 7), zS = b.cz + (C.LZI - 7);
    CB.addRamp(b.cx - C.LXI + roof.skip / 2, zN, Math.PI / 2, roof.skip, 13.6, C.CURB, H, 1, '#8f959c'); // access ramp up from the corner
    // kickers at the roof ends: launch across the cross streets
    CB.addRamp(b.cx + C.LXI - 5, zN, Math.PI / 2, 8, 6, H, H + 2.2, 1.6, '#e8b31e');
    CB.addRamp(b.cx + C.LXI - 5, zS, Math.PI / 2, 8, 6, H, H + 2.2, 1.6, '#e8b31e');
    CB.addRamp(b.cx - C.LXI + 5, zS, -Math.PI / 2, 8, 6, H, H + 2.2, 1.6, '#e8b31e');
    CB.roofBlocks = (CB.roofBlocks || 0) + 1;
  }

  // stunt park: an open lot with two mega kickers, long landing slopes and a container wall in between
  function fillPark(b, rng) { if (G.MAP === 'moon' || (G.Extra && G.Extra.on)) return fillNormal(b, rng);
    b.park = true; // open lot: no enclosed courtyard
    const ctx = ctxFor(b.cx, b.cz), cx = b.cx, cz = b.cz;
    CB.addRamp(cx - 48, cz - 14, Math.PI / 2, 24, 8, C.CURB, 6.5, 1.5, '#e07a3a');
    CB.addRamp(cx + 17, cz - 14, -Math.PI / 2, 34, 10, C.CURB, 6, 1, '#d9a02a');
    CB.addRamp(cx + 48, cz + 14, -Math.PI / 2, 24, 8, C.CURB, 6.5, 1.5, '#e07a3a');
    CB.addRamp(cx - 17, cz + 14, Math.PI / 2, 34, 10, C.CURB, 6, 1, '#d9a02a');
    containerRow(ctx, cx - 13, cz, rng, 3, 0, 2);
    for (const sx of [-1, 1]) CB.addRamp(cx + sx * 56, cz, sx > 0 ? 0 : Math.PI, 10, 5, C.CURB, 2.6, 1.6, '#e8b31e');
    for (let k = 0; k < 14; k++) CB.props.push({ type: 'cone', x: cx + rng.range(-60, 60), z: cz + rng.pick([-25, 25]) + rng.range(-3, 3), rot: 0 });
    treesAlongCurb(b, rng, 0.5, false);
    CB.parks = (CB.parks || 0) + 1;
  }

  function treesAlongCurb(b, rng, p, palms) { if (G.MAP === 'moon') return; if (G.MAP === 'thai') palms = true;
    for (const [nx, nz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const half = nz ? C.HXI : C.HZI, O = (nz ? C.HZI : C.HXI) - 1.8;
      for (let t = -half + 13; t < half - 8; t += 26) {
        if (!rng.chance(p)) continue;
        const tx = Math.abs(nz), tz = Math.abs(nx);
        const ts = rng.range(0.8, 1.05); CB.trees.push([b.cx + nx * O + tx * t, C.CURB, b.cz + nz * O + tz * t, ts, palms ? 2 : G.MAP === 'winter' ? 1 : 0]);
        G.Ground.pit(b.cx + nx * O + tx * t, b.cz + nz * O + tz * t, ts);
      }
    }
  }

  function containerRow(ctx, x0, z, rng, n, rot, maxStack = 3) {
    const fb = ctx.fb, saved = fb.b.f.slice();
    fb.facade(10, 3, 3, rng.int(0, 50));
    const cols = ['#b8442e', '#2d6a9a', '#c99a2a', '#3f7a4a', '#7a3a7a', '#d0d0cc', '#2a4a6a', '#a85a1a'];
    for (let i = 0; i < n; i++) {
      const stack = rng.int(1, maxStack);
      for (let s = 0; s < stack; s++) { fb.color(rng.pick(cols)); fb.box(x0 + i * 13, C.CURB + s * 2.6, z, 12.2, 2.6, 2.5, rot); }
      G.World.add({ kind: 'box', cx: x0 + i * 13, cz: z, hx: 6.1, hz: 1.25, rot, y0: 0, y1: C.CURB + stack * 2.6, surf: 'metal' });
    }
    fb.b.f = saved;
  }
  CB.containerRow = containerRow;

  function fillYard(b, rng) { if (G.MAP === 'moon' || (G.Extra && G.Extra.on)) return fillNormal(b, rng);
    const ctx = ctxFor(b.cx, b.cz);
    Bd.warehouse(ctx, { cx: b.cx - 30, cz: b.cz - 8, w: 52, d: 30 }, rng);
    for (let r = 0; r < 2; r++) containerRow(ctx, b.cx + 12, b.cz - 18 + r * 7, rng, 4, 0);
    for (let k = 0; k < 12; k++) CB.props.push({ type: 'barrel', x: b.cx + rng.range(-55, 55), z: b.cz + rng.range(12, 26), rot: rng.range(0, TAU) });
    for (let k = 0; k < 10; k++) CB.props.push({ type: 'cone', x: b.cx + rng.range(-55, 55), z: b.cz + rng.range(8, 26), rot: 0 });
    CB.addRamp(b.cx + 20, b.cz + 18, Math.PI / 2, 14, 7, C.CURB, 3, 1.5, '#e8b31e');
    CB.addRamp(b.cx - 30, b.cz + 18, -Math.PI / 2, 12, 6, C.CURB, 2.4, 1.5, '#e8b31e');
  }

  function fillWaterfront(rng) {
    for (let z = C.WALL_N + 12; z < C.WALL_S - 6; z += 16) {
      if (Math.abs(z) < 14 || Math.abs(z - C.PIER.z) < 18 || Math.abs(z - C.JETTY.z) < 10 || z > 190) continue;
      CB.trees.push([C.SHORE_X - 6, C.CURB, z, rng.range(0.9, 1.15), 2]);
      if (rng.chance(0.5)) CB.props.push({ type: 'bench', x: C.SHORE_X - 3, z: z + 5, rot: -Math.PI / 2 });
    }
    CB.addRamp(C.JETTY.x1 - 9, C.JETTY.z, Math.PI / 2, 14, 7, C.CURB, 3.2, 1.5, '#e8b31e');
    CB.addRamp(C.PROM_X0 + 17, -60, Math.PI, 12, 7, C.CURB, 2.2, 1.4, '#e8b31e');
    const I = C.ISLAND;
    for (let k = 0; k < 50; k++) {
      const a = rng.range(0, TAU), r = rng.range(12, I.r - 15);
      if (Math.abs(r - I.ringR) < 10) continue;
      const x = I.x + Math.cos(a) * r, z = I.z + Math.sin(a) * r;
      if (Math.abs(z) < 12 && x < I.x) continue;
      CB.trees.push([x, C.CURB, z, rng.range(0.8, 1.3), r > I.ringR ? 2 : (rng.chance(0.5) ? 1 : 0)]);
    }
    CB.addRamp(I.x + 65, I.z + 25, 0.5, 14, 7, C.CURB, 3.6, 1.5, '#e8b31e');
    const ctx = ctxFor(C.PROM_X0 + 15, 225);
    containerRow(ctx, C.PROM_X0 + 8, C.WALL_S - 6, rng, 2, 0);
  }

  CB.signMesh = function (list) {
    const rows = G.Tex.signRows || 4, gb = new G.Geo({});
    for (const s of list) {
      const col = s.idx % 4, row = Math.floor(s.idx / 4), u0 = col / 4, u1 = (col + 1) / 4, v0 = 1 - (row + 1) / rows, v1 = 1 - row / rows;
      const tx = -s.nz, tz = s.nx, hw = s.w / 2, hh = s.w * 0.375 / 2, p = (u, v) => [s.x + tx * u, s.y + v, s.z + tz * u];
      gb.quad(p(-hw, -hh), p(hw, -hh), p(hw, hh), p(-hw, hh), [s.nx, 0, s.nz], [[u1, v0], [u0, v0], [u0, v1], [u1, v1]]);
    }
    return new THREE.Mesh(gb.build(), G.Materials.sign);
  };
  CB.billboardMesh = function (list) {
    const gb = new G.Geo({});
    for (const s of list) {
      const col = s.idx % 4, row = Math.floor(s.idx / 4), u0 = col / 4, u1 = (col + 1) / 4, v0 = 1 - (row + 1) / 2, v1 = 1 - row / 2;
      const tx = -s.nz, tz = s.nx, hw = s.w / 2, hh = s.h / 2, p = (u, v) => [s.x + tx * u, s.y + v, s.z + tz * u];
      gb.quad(p(-hw, -hh), p(hw, -hh), p(hw, hh), p(-hw, hh), [s.nx, 0, s.nz], [[u1, v0], [u0, v0], [u0, v1], [u1, v1]]);
    }
    const m = new THREE.Mesh(gb.build(), G.Materials.billboard); m.receiveShadow = true; return m;
  };
  CB.rampMesh = function (list, mat) {
    const rb = new G.Geo({});
    for (const s of list) {
      const c = new THREE.Color(s.color || '#d9a02a');
      const L = (lx, lz, y) => [s.cx + lx * s.c + lz * s.s, y, s.cz - lx * s.s + lz * s.c];
      const segs = s.curve !== 1 ? 8 : 1;
      for (let k = 0; k < segs; k++) {
        const t0 = k / segs, t1 = (k + 1) / segs, f = t => s.hA + (s.hB - s.hA) * Math.pow(t, s.curve);
        const z0 = -s.hz + t0 * 2 * s.hz, z1 = -s.hz + t1 * 2 * s.hz, y0 = f(t0), y1 = f(t1), sl = (y1 - y0) / (z1 - z0), nl = Math.hypot(sl, 1);
        rb.color(k % 2 === 0 ? c : c.clone().multiplyScalar(0.85));
        rb.quad(L(-s.hx, z0, y0 + 0.02), L(s.hx, z0, y0 + 0.02), L(s.hx, z1, y1 + 0.02), L(-s.hx, z1, y1 + 0.02), [(-sl / nl) * s.s, 1 / nl, (-sl / nl) * s.c]);
        rb.color('#3a3d42');
        for (const sx of [-1, 1]) rb.quad(L(sx * s.hx, z0, 0), L(sx * s.hx, z1, 0), L(sx * s.hx, z1, y1), L(sx * s.hx, z0, y0), [sx * s.c, 0, -sx * s.s]);
      }
      const hiZ = s.hB > s.hA ? s.hz : -s.hz, hi = Math.max(s.hA, s.hB);
      rb.color('#2a2d31'); rb.quad(L(-s.hx, hiZ, 0), L(s.hx, hiZ, 0), L(s.hx, hiZ, hi), L(-s.hx, hiZ, hi), [Math.sign(hiZ) * s.s, 0, Math.sign(hiZ) * s.c]);
    }
    const m = new THREE.Mesh(rb.build(), mat || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 })); m.castShadow = true; m.receiveShadow = true; return m;
  };
  function buildDetailMeshes(scene) {
    const rows = G.Tex.signRows || 4;
    if (CB.signs.length) {
      const gb = new G.Geo({});
      for (const s of CB.signs) {
        const col = s.idx % 4, row = Math.floor(s.idx / 4);
        const u0 = col / 4, u1 = (col + 1) / 4, v0 = 1 - (row + 1) / rows, v1 = 1 - row / rows;
        const tx = -s.nz, tz = s.nx, hw = s.w / 2, hh = s.w * 0.375 / 2;
        const p = (u, v) => [s.x + tx * u, s.y + v, s.z + tz * u];
        gb.quad(p(-hw, -hh), p(hw, -hh), p(hw, hh), p(-hw, hh), [s.nx, 0, s.nz], [[u1, v0], [u0, v0], [u0, v1], [u1, v1]]);
      }
      scene.add(new THREE.Mesh(gb.build(), G.Materials.sign));
    }
    if (CB.billboards.length) {
      const gb = new G.Geo({});
      for (const s of CB.billboards) {
        const col = s.idx % 4, row = Math.floor(s.idx / 4);
        const u0 = col / 4, u1 = (col + 1) / 4, v0 = 1 - (row + 1) / 2, v1 = 1 - row / 2;
        const tx = -s.nz, tz = s.nx, hw = s.w / 2, hh = s.h / 2;
        const p = (u, v) => [s.x + tx * u, s.y + v, s.z + tz * u];
        gb.quad(p(-hw, -hh), p(hw, -hh), p(hw, hh), p(-hw, hh), [s.nx, 0, s.nz], [[u1, v0], [u0, v0], [u0, v1], [u1, v1]]);
      }
      const m = new THREE.Mesh(gb.build(), G.Materials.billboard); m.receiveShadow = true; scene.add(m);
    }
    if (CB.beacons.length) {
      const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.45, 6, 4), G.Materials.redBeacon, CB.beacons.length);
      const mm = new THREE.Matrix4();
      CB.beacons.forEach((p, i) => { mm.makeTranslation(p[0], p[1], p[2]); bm.setMatrixAt(i, mm); });
      bm.frustumCulled = false; scene.add(bm); CB.beaconMesh = bm;
    }
    const rb = new G.Geo({});
    for (const s of CB.ramps) {
      const c = new THREE.Color(s.color || '#d9a02a');
      const L = (lx, lz, y) => [s.cx + lx * s.c + lz * s.s, y, s.cz - lx * s.s + lz * s.c];
      const segs = s.curve !== 1 ? 8 : 1;
      for (let k = 0; k < segs; k++) {
        const t0 = k / segs, t1 = (k + 1) / segs;
        const f = t => s.hA + (s.hB - s.hA) * Math.pow(t, s.curve);
        const z0 = -s.hz + t0 * 2 * s.hz, z1 = -s.hz + t1 * 2 * s.hz, y0 = f(t0), y1 = f(t1);
        const sl = (y1 - y0) / (z1 - z0), nl = Math.hypot(sl, 1);
        rb.color(k % 2 === 0 ? c : c.clone().multiplyScalar(0.85));
        rb.quad(L(-s.hx, z0, y0 + 0.02), L(s.hx, z0, y0 + 0.02), L(s.hx, z1, y1 + 0.02), L(-s.hx, z1, y1 + 0.02), [(-sl / nl) * s.s, 1 / nl, (-sl / nl) * s.c]);
        rb.color('#3a3d42');
        for (const sx of [-1, 1]) rb.quad(L(sx * s.hx, z0, 0), L(sx * s.hx, z1, 0), L(sx * s.hx, z1, y1), L(sx * s.hx, z0, y0), [sx * s.c, 0, -sx * s.s]);
      }
      const hiZ = s.hB > s.hA ? s.hz : -s.hz, hi = Math.max(s.hA, s.hB);
      rb.color('#2a2d31'); rb.quad(L(-s.hx, hiZ, 0), L(s.hx, hiZ, 0), L(s.hx, hiZ, hi), L(-s.hx, hiZ, hi), [Math.sign(hiZ) * s.s, 0, Math.sign(hiZ) * s.c]);
    }
    const rm = new THREE.Mesh(rb.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 }));
    rm.castShadow = true; rm.receiveShadow = true; scene.add(rm);
  }

  CB.build = function () {
    CB.beacons = []; CB.signs = []; CB.billboards = []; CB.crownLights = []; CB.floods = [];
    for (const b of C.blocks) {
      const r = new G.RNG(C.seed + b.bi * 131 + b.bj * 977);
      if (b.kind === 'yard') fillYard(b, r); else if (b.kind === 'normal' && r.chance(0.12)) fillPark(b, r); else fillNormal(b, r);
    }
    if (!C.LAND) fillWaterfront(new G.RNG(C.seed));
    streetHumps(new G.RNG(C.seed + 4242));
  };

  // stunt humps on the centre line: two back-to-back kicker ramps, ridable from either direction,
  // narrow enough (1.6 m) to sit between the inner traffic lanes
  function fillPond(b, rng) {
    const P = b.pond;
    for (let t = -P.hx; t <= P.hx; t += 9) for (const s of [-1, 1]) if (rng.chance(0.8)) CB.trees.push([b.cx + t, C.CURB, b.cz + s * (P.hz + 4), rng.range(0.8, 1.2), 0]);
    for (let t = -P.hz; t <= P.hz; t += 9) for (const s of [-1, 1]) if (rng.chance(0.8)) CB.trees.push([b.cx + s * (P.hx + 4), C.CURB, b.cz + t, rng.range(0.8, 1.2), 0]);
    treesAlongCurb(b, rng, 0.6, false);
  }
  CB.fillBlock = function (b, rng) {
    if (b.pond) { fillPond(b, rng); return; } if (rng.chance(0.12)) fillPark(b, rng); else fillNormal(b, rng); };
  CB.humpSeg = function (i, j, alongX, rng) {
    const H = 1.3, L = 6, x = alongX ? C.rx(i) + C.BX / 2 + rng.range(-35, 35) : C.rx(i), z = alongX ? C.rz(j) : C.rz(j) + C.BZ / 2 + rng.range(-12, 12);
    const col = rng.pick(['#e8b31e', '#e07a3a', '#d9a02a']);
    const rs = alongX ? [CB.addRamp(x - L / 2, z, Math.PI / 2, L, 1.6, 0, H, 1.6, col), CB.addRamp(x + L / 2, z, -Math.PI / 2, L, 1.6, 0, H, 1.6, col)]
      : [CB.addRamp(x, z - L / 2, 0, L, 1.6, 0, H, 1.6, col), CB.addRamp(x, z + L / 2, Math.PI, L, 1.6, 0, H, 1.6, col)];
    for (const r of rs) r.noCollide = true;
  };
  function streetHumps(rng) {
    const H = 1.3, L = 6, put = (x, z, alongX) => {
      for (const s of G.World.query(x, z, 9)) if (s.kind !== 'ramp' && s.y1 > 0.3 && G.World.contains(s, x, z, 7)) return;
      const col = rng.pick(['#e8b31e', '#e07a3a', '#d9a02a']);
      const rs = alongX ? [CB.addRamp(x - L / 2, z, Math.PI / 2, L, 1.6, 0, H, 1.6, col), CB.addRamp(x + L / 2, z, -Math.PI / 2, L, 1.6, 0, H, 1.6, col)]
        : [CB.addRamp(x, z - L / 2, 0, L, 1.6, 0, H, 1.6, col), CB.addRamp(x, z + L / 2, Math.PI, L, 1.6, 0, H, 1.6, col)];
      for (const r of rs) r.noCollide = true; // pure ground surface: the two halves meet at the peak, never a wall
    };
    for (let j = 0; j <= C.NZ; j++) for (let i = 0; i < C.NX; i++) if (rng.chance(0.5)) put(C.rx(i) + C.BX / 2 + rng.range(-35, 35), C.rz(j), true);
    for (let i = 0; i <= C.NX; i++) for (let j = 0; j < C.NZ; j++) if (rng.chance(0.35)) put(C.rx(i), C.rz(j) + C.BZ / 2 + rng.range(-12, 12), false);
  }
  CB.finish = function (scene) { buildDetailMeshes(scene); };
  CB.tick = function () {
    if (CB.beaconMesh) { const on = (Math.sin(G.realTime * 2.4) > 0.2) ? 1 : 0.08; G.Materials.redBeacon.color.setRGB(1, 0.04, 0.02).multiplyScalar(3 * on); }
  };
  return CB;
})();
