// ---------------------------------------------------------------------------
// PROPS — street furniture (instanced), knockable props that become pooled
// physics debris, light pools, vegetation and traffic signals.
// Prop types are a registry so later stages can add more destructibles.
// ---------------------------------------------------------------------------
G.Props = (() => {
  const P = { types: {}, list: [], grid: new Map(), CELL: 16, debris: [], poolsSrc: [] };
  const C = G.City;
  const Mm = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), V = new THREE.Vector3(), E = new THREE.Euler();
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

  // ------------------------------------------------------------ type registry
  P.define = function (id, def) {
    def.id = id; def.inst = []; P.types[id] = def;
    const parts = def.build();
    def.parts = parts; // [{geo, mat}]
    return def;
  };
  function geo(fn) { const g = new G.Geo({}); fn(g); return g.build(); }
  function defineTypes() {
    const M_ = G.Materials;
    P.define('lamp', {
      r: 0.3, mass: 140, h: 8.6, knock: true, pool: [0, 0, 2.7, 13],
      build: () => [
        { geo: geo(g => { g.color('#2b2f35'); g.cyl(0, 0, 0, 0.26, 0.6, 8); g.cyl(0, 0.6, 0, 0.13, 7.9, 8, true, 0.1); g.beam([0, 8.3, 0], [0, 8.45, 2.5], 0.12); g.color('#3a3f46'); g.cube(0, 8.32, 2.75, 0.55, 0.28, 1.2); }), mat: M_.flatMetal },
        { geo: geo(g => { g.color('#fff'); g.cube(0, 8.15, 2.75, 0.4, 0.06, 0.9); }), mat: M_.lamp },
      ],
    });
    P.define('lamp2', {
      r: 0.25, mass: 70, h: 4.2, knock: true, pool: [0, 0, 0, 8],
      build: () => [
        { geo: geo(g => { g.color('#1f2a24'); g.cyl(0, 0, 0, 0.2, 0.5, 8); g.cyl(0, 0.5, 0, 0.09, 3.4, 8, true, 0.07); g.cyl(0, 3.9, 0, 0.22, 0.12, 8); }), mat: M_.flatMetal },
        { geo: geo(g => { g.color('#fff'); g.sphere(0, 4.25, 0, 0.32, 10, 6); }), mat: M_.lamp },
      ],
    });
    P.define('hydrant', {
      r: 0.3, mass: 90, h: 0.9, knock: true, onHit: 'geyser',
      build: () => [{ geo: geo(g => { g.color('#c42a22'); g.cyl(0, 0, 0, 0.24, 0.12, 10); g.cyl(0, 0.12, 0, 0.17, 0.6, 10, true); g.cyl(0, 0.72, 0, 0.19, 0.08, 10); g.color('#d8b13a'); g.sphere(0, 0.82, 0, 0.15, 8, 5); g.color('#c42a22'); g.beam([-0.28, 0.5, 0], [0.28, 0.5, 0], 0.12); g.beam([0, 0.45, 0], [0, 0.45, 0.27], 0.14); }), mat: M_.flat }],
    });
    P.define('bench', {
      r: 0.9, mass: 60, h: 0.9, knock: true,
      build: () => [{ geo: geo(g => { g.color('#2a2c30'); for (const x of [-0.75, 0.75]) { g.cube(x, 0.22, 0, 0.08, 0.44, 0.55); g.cube(x, 0.62, -0.25, 0.08, 0.5, 0.08); } g.color('#8a5a34'); for (let k = 0; k < 3; k++) g.cube(0, 0.46, -0.18 + k * 0.18, 1.8, 0.05, 0.14); for (let k = 0; k < 2; k++) g.cube(0, 0.66 + k * 0.17, -0.28, 1.8, 0.12, 0.04); }), mat: M_.flat }],
    });
    P.define('bin', {
      r: 0.32, mass: 25, h: 1.0, knock: true,
      build: () => [{ geo: geo(g => { g.color('#1f4a34'); g.cyl(0, 0, 0, 0.3, 0.95, 10, true, 0.33); g.color('#16362a'); g.cyl(0, 0.95, 0, 0.35, 0.08, 10); }), mat: M_.flat }],
    });
    P.define('newsbox', {
      r: 0.35, mass: 30, h: 1.1, knock: true,
      build: () => [{ geo: geo(g => { g.color('#2a5aa8'); g.cube(0, 0.62, 0, 0.5, 0.9, 0.45); g.color('#1a1c20'); g.cube(0, 0.08, 0, 0.42, 0.16, 0.4); g.color('#dfe6f0'); g.cube(0, 0.82, 0.23, 0.36, 0.3, 0.02); }), mat: M_.flat }],
    });
    P.define('mailbox', {
      r: 0.35, mass: 35, h: 1.2, knock: true,
      build: () => [{ geo: geo(g => { g.color('#24427a'); g.cube(0, 0.75, 0, 0.5, 0.75, 0.55); g.color('#1a1c20'); for (const x of [-0.18, 0.18]) for (const z of [-0.2, 0.2]) g.cube(x, 0.18, z, 0.06, 0.36, 0.06); }), mat: M_.flat }],
    });
    P.define('cone', {
      r: 0.25, mass: 4, h: 0.75, knock: true,
      build: () => [{ geo: geo(g => { g.color('#ff6a10'); g.cube(0, 0.025, 0, 0.5, 0.05, 0.5); g.cyl(0, 0.05, 0, 0.2, 0.7, 10, true, 0.03); g.color('#f2f2f2'); g.cyl(0, 0.36, 0, 0.125, 0.12, 10, true, 0.105); }), mat: M_.flat }],
    });
    P.define('barrel', {
      r: 0.42, mass: 45, h: 1.1, knock: true, onHit: 'explode',
      build: () => [{ geo: geo(g => { g.color('#b8241c'); g.cyl(0, 0, 0, 0.42, 1.1, 12, true); g.color('#e8c020'); g.cyl(0, 0.42, 0, 0.425, 0.22, 12, true); g.color('#2a2a2a'); g.cyl(0, 1.1, 0, 0.36, 0.03, 12); }), mat: M_.flat }],
    });
    P.define('cafe', {
      r: 0.9, mass: 35, h: 2.4, knock: true,
      build: () => [{ geo: geo(g => { g.color('#3a3d42'); g.cyl(0, 0, 0, 0.04, 0.74, 6); g.color('#f2efe8'); g.cyl(0, 0.74, 0, 0.42, 0.04, 12);
        for (const s of [-1, 1]) { g.color('#8a5a34'); g.cube(s * 0.62, 0.44, 0, 0.38, 0.05, 0.38); g.cube(s * 0.8, 0.68, 0, 0.04, 0.45, 0.38); g.color('#3a3d42'); g.cube(s * 0.62, 0.22, 0, 0.3, 0.44, 0.3); }
        g.color('#d8d8d0'); g.cyl(0, 0.78, 0, 0.03, 1.4, 6); g.color(['#d04a4a', '#2f7d6a', '#e8b040', '#3a6ab0'][Math.floor(Math.random() * 4)]); g.cone(0, 1.9, 0, 1.25, 0.45, 8); }), mat: M_.flat }],
    });
    P.define('aboard', {
      r: 0.35, mass: 8, h: 1.0, knock: true,
      build: () => [{ geo: geo(g => { g.color('#2a2c30'); g.quad([-0.3, 0, -0.35], [0.3, 0, -0.35], [0.3, 0.95, 0], [-0.3, 0.95, 0], [0, 0.35, -0.94]); g.quad([-0.3, 0, 0.35], [0.3, 0, 0.35], [0.3, 0.95, 0], [-0.3, 0.95, 0], [0, 0.35, 0.94]);
        g.color('#f2efe8'); g.quad([-0.24, 0.12, 0.31], [0.24, 0.12, 0.31], [0.24, 0.82, 0.04], [-0.24, 0.82, 0.04], [0, 0.35, 0.94]); }), mat: M_.flat }],
    });
    P.define('planter', {
      r: 0.5, mass: 70, h: 1.2, knock: true,
      build: () => [{ geo: geo(g => { g.color('#8a8078'); g.cube(0, 0.3, 0, 0.9, 0.6, 0.9); g.color('#3f6e2a'); g.sphere(0, 0.85, 0, 0.5, 6, 4); g.color('#4c7c30'); g.sphere(0.15, 1.05, 0.1, 0.3, 6, 4); }), mat: M_.flat }],
    });
    P.define('bollard', {
      r: 0.15, mass: 20, h: 0.9, knock: true,
      build: () => [{ geo: geo(g => { g.color('#2b2f35'); g.cyl(0, 0, 0, 0.11, 0.85, 8, true, 0.09); g.color('#e8c020'); g.cyl(0, 0.62, 0, 0.1, 0.08, 8, true); }), mat: M_.flat }],
    });
    P.define('shelter', { // knockable like everything else on the pavement (heavy: it slows you down)
      r: 1.3, mass: 260, h: 2.6, knock: true,
      build: () => [
        { geo: geo(g => { g.color('#30353c'); for (const x of [-2, 2]) for (const z of [-0.7, 0.7]) g.beam([x, 0, z], [x, 2.5, z], 0.1); g.color('#cfd6de'); g.cube(0, 2.55, 0, 4.4, 0.12, 1.8); g.color('#2a2d31'); g.cube(0, 0.45, -0.5, 3.4, 0.08, 0.4); }), mat: M_.flatMetal },
        { geo: geo(g => { g.color('#9fb8c8'); g.cube(0, 1.35, -0.72, 3.9, 2.0, 0.04); }), mat: M_.glass },
      ],
    });
  }

  // ------------------------------------------------------------ placement
  P.place = function (type, x, z, rot, y) {
    const T = P.types[type]; if (!T) return null;
    if (y == null) y = G.World.groundHeight(x, z, 1, 0.6);
    const p = { type: T, x, z, y, rot, alive: true, i: T.inst.length, idx: P.list.length, pool: -1 };
    T.inst.push(p); P.list.push(p);
    if (!T.static) {
      const k = Math.floor(x / P.CELL) + ',' + Math.floor(z / P.CELL);
      let a = P.grid.get(k); if (!a) P.grid.set(k, (a = [])); a.push(p);
    }
    if (T.pool) {
      const c = Math.cos(rot), s = Math.sin(rot), [ox, , oz, sz] = T.pool;
      p.pool = P.poolsSrc.length; P.poolsSrc.push([x + ox * c + oz * s, y + 0.03, z - ox * s + oz * c, sz]);
    }
    return p;
  };
  P.addPools = function (list) { for (const p of list) P.poolsSrc.push(p); };

  // one block's street furniture; place(type, x, z, rot) is P.place for the core and a block-local placer for streamed blocks
  function blockFurniture(b, rng, place) {
    const busy = b.district !== C.DIST.PORT;
    const hyd = rng.int(0, 3);
    [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([nx, nz], side) => {
      const half = nz ? C.HXI : C.HZI, O = nz ? C.HZI : C.HXI;
      const tx = Math.abs(nz), tz = Math.abs(nx), rot = Math.atan2(nx, nz);
      const at = (t, off) => [b.cx + nx * off + tx * t, b.cz + nz * off + tz * t];
      for (let t = -half + 26; t <= half - 20; t += 26) { const [x, z] = at(t, O - 0.7); place('lamp', x, z, rot); }
      if (side === hyd) { const [x, z] = at(half - 7, O - 1.0); place('hydrant', x, z, rot); }
      if (rng.chance(busy ? 0.8 : 0.4)) { const [x, z] = at(rng.range(-half + 10, half - 10), O - 1.0); place('bin', x, z, rot); }
      if (rng.chance(busy ? 0.45 : 0.15)) { const [x, z] = at(-half + 6, O - 1.1); place('newsbox', x, z, rot + Math.PI); }
      if (rng.chance(0.2)) { const [x, z] = at(half - 10, O - 1.1); place('mailbox', x, z, rot + Math.PI); }
      if (nz && rng.chance(0.4)) { const [x, z] = at(rng.range(-30, 30), O - 2.0); place('shelter', x, z, rot + Math.PI); }
      if (nz && rng.chance(0.5)) { const [x, z] = at(rng.range(-half + 15, half - 15), O - 2.6); place('bench', x, z, rot); }
      for (let k = 0; k < 2; k++) if (rng.chance(0.5)) { const [x, z] = at(rng.range(-half + 4, half - 4), O - 0.45); place('bollard', x, z, rot); }
    });
  }
  function placeStreetFurniture() {
    const rng = new G.RNG(C.seed + 5);
    for (const b of C.blocks) blockFurniture(b, rng, P.place);
    if (!C.LAND) {
    for (let z = C.WALL_N + 20; z < C.WALL_S; z += 30) {
      if (Math.abs(z) < 14) continue;
      P.place('lamp2', C.SHORE_X - 9, z, 0); P.place('lamp2', C.PROM_X0 + 14, z + 15, 0);
    }
    const I = C.ISLAND;
    for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU; P.place('lamp2', I.x + Math.cos(a) * (I.ringR + 9), I.z + Math.sin(a) * (I.ringR + 9), 0); }
    for (let x = C.PIER.x0 + 10; x < C.PIER.x1 - 30; x += 14) for (const sg of [-1, 1]) P.place('lamp2', x, C.PIER.z + sg * (C.PIER.halfW - 1.5), 0);
    }
    for (const p of G.CityBlocks.props) P.place(p.type, p.x, p.z, p.rot || 0);
  }

  // ------------------------------------------------------------ vegetation
  function treeGeos() {
    const round = { bark: geo(g => { g.color('#4a3426'); g.cyl(0, 0, 0, 0.26, 3.2, 6, false, 0.16); g.beam([0, 2.4, 0], [0.9, 3.6, 0.2], 0.16); g.beam([0, 2.6, 0], [-0.7, 3.7, -0.4], 0.14); }),
      leaf: geo(g => { // stylised clump: dark underside, light crown (two-tone), chunky 6x4 blobs
        [[0, 3.9, 0, 2.5, '#2b5420', 0.8], [1.3, 4.3, 0.5, 1.7, '#3a6a28', 0.9], [-1.2, 4.4, -0.6, 1.8, '#376526', 0.9], [0.1, 5.4, 0, 1.9, '#58903a', 0.9], [0.8, 6.0, -0.4, 1.1, '#76ab44', 0.9]]
          .forEach(([x, y, z, r, c, sy]) => { g.color(c); g.sphere(x, y, z, r, 6, 4, sy); }); }) };
    const conifer = { bark: geo(g => { g.color('#3e2c20'); g.cyl(0, 0, 0, 0.22, 2.0, 6, false, 0.18); }),
      leaf: geo(g => { [[1.0, 2.2, 2.6], [3.2, 1.8, 2.2], [5.0, 1.3, 1.9], [6.6, 0.8, 1.5]].forEach(([y, r, h], i) => { g.color(['#1f4a2a', '#24532e', '#2a5c33', '#2f6638'][i]); g.cone(0, y, 0, r * 1.1, h, 8, i * 0.3); }); }) };
    const palm = { bark: geo(g => { g.color('#7a6448'); let p = [0, 0, 0]; for (let k = 1; k <= 7; k++) { const q = [Math.sin(k * 0.18) * 0.9, k * 1.25, 0]; g.beam(p, q, 0.34 - k * 0.025); p = q; } g.color('#4a3a22'); g.sphere(p[0], p[1] - 0.2, p[2], 0.45, 6, 4); }),
      leaf: geo(g => { const top = [Math.sin(7 * 0.18) * 0.9, 8.75, 0]; for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.2; const dx = Math.cos(a), dz = Math.sin(a);
        g.color(k % 2 ? '#3c7a2a' : '#4a8a30');
        const mid = [top[0] + dx * 2.2, top[1] + 0.5, top[2] + dz * 2.2], tip = [top[0] + dx * 4.4, top[1] - 1.2, top[2] + dz * 4.4];
        const sx = -dz * 0.7, sz = dx * 0.7;
        g.tri(top, [mid[0] + sx, mid[1], mid[2] + sz], [mid[0] - sx, mid[1], mid[2] - sz]); g.tri(top, [mid[0] - sx, mid[1], mid[2] - sz], [mid[0] + sx, mid[1], mid[2] + sz]);
        g.tri([mid[0] + sx, mid[1], mid[2] + sz], tip, [mid[0] - sx, mid[1], mid[2] - sz]); g.tri([mid[0] - sx, mid[1], mid[2] - sz], tip, [mid[0] + sx, mid[1], mid[2] + sz]); } }) };
    return [round, conifer, palm];
  }
  function buildTrees(scene) {
    const types = treeGeos();
    const groups = [[], [], []];
    for (const t of G.CityBlocks.trees) {
      groups[t[4]].push(t);
      t.solid = G.World.add({ kind: 'cyl', cx: t[0], cz: t[2], r: 0.35 * t[3], y0: 0, y1: 6, surf: 'wood', noCamera: true });
    }
    const rng = new G.RNG(31);
    const tint = new THREE.Color();
    groups.forEach((all, ti) => { for (const list of tiles(all, t => [t[0], t[2]])) {
      const bark = new THREE.InstancedMesh(types[ti].bark, G.Materials.bark, list.length);
      const leaf = new THREE.InstancedMesh(types[ti].leaf, G.Materials.foliage, list.length);
      list.forEach((t, i) => {
        Q.setFromAxisAngle(V.set(0, 1, 0), rng.range(0, TAU)); S.setScalar(t[3]); Mm.compose(V.set(t[0], t[1], t[2]), Q, S);
        bark.setMatrixAt(i, Mm); leaf.setMatrixAt(i, Mm);
        addBreak({ kind: 'tree', x: t[0], y: t[1], z: t[2], rot: 0, scale: t[3], r: 0.35 * t[3] + 0.15, solid: t.solid, ims: [bark, leaf], idx: i, m: Mm.clone(), parts: [{ geo: types[ti].bark, mat: G.Materials.bark }, { geo: types[ti].leaf, mat: G.Materials.foliage }], tid: 'tree' + ti });
        tint.setHSL(0.27 + rng.range(-0.06, 0.05), rng.range(0.35, 0.6), rng.range(0.42, 0.58)); tint.multiplyScalar(1.9);
        if (rng.chance(0.08) && ti === 0) tint.setRGB(1.6, 0.9, 0.4);
        leaf.setColorAt(i, tint);
      });
      for (const m of [bark, leaf]) { m.castShadow = true; m.receiveShadow = true; m.computeBoundingSphere(); m.userData.cullTile = true; scene.add(m); }
    } });
    // hill trees: cheaper merged trunk+canopy, no shadows
    const hill = [[], []];
    for (const t of G.Ground.hillTrees) hill[t[4]].push(t);
    const hg = [geo(g => { g.color('#3e2c20'); g.cyl(0, 0, 0, 0.35, 3, 5, false); g.color('#2e5a26'); g.sphere(0, 5.2, 0, 3.0, 6, 4, 1.1); }),
      geo(g => { g.color('#3e2c20'); g.cyl(0, 0, 0, 0.3, 2, 5, false); g.color('#1f4a2a'); g.cone(0, 1.5, 0, 2.6, 4, 6); g.color('#24532e'); g.cone(0, 4.2, 0, 1.9, 4, 6); })];
    hill.forEach((list, ti) => {
      const im = new THREE.InstancedMesh(hg[ti], G.Materials.foliage, list.length);
      list.forEach((t, i) => { Q.setFromAxisAngle(V.set(0, 1, 0), rng.range(0, TAU)); S.setScalar(t[3] * 1.4); Mm.compose(V.set(t[0], t[1], t[2]), Q, S); im.setMatrixAt(i, Mm); tint.setHSL(0.28 + rng.range(-0.05, 0.05), 0.45, 0.5); tint.multiplyScalar(1.7); im.setColorAt(i, tint); });
      im.receiveShadow = true; scene.add(im);
    });
  }

  // ------------------------------------------------------------ traffic signals
  const SIG = { lamps: null, list: [], blocks: new Set() };
  function sigGeo() {
    return SIG.pg || (SIG.pg = geo(g => {
      g.color('#2a2e34'); g.cyl(0, 0, 0, 0.3, 0.5, 8); g.cyl(0, 0.5, 0, 0.17, 6.6, 8, true, 0.13);
      g.beam([0, 6.6, 0], [7.2, 6.75, 0], 0.16); g.beam([0, 5.6, 0], [2.4, 6.65, 0], 0.08);
      g.color('#1d2024'); g.cube(6.5, 6.15, 0.05, 0.5, 1.45, 0.42); g.color('#f0c419'); g.cube(6.5, 6.15, 0.3, 0.72, 1.7, 0.04);
      g.color('#1d2024'); for (let k = 0; k < 3; k++) g.cube(6.5, 6.6 - k * 0.45, -0.25, 0.42, 0.06, 0.25);
    }));
  }
  function buildSignals(scene) {
    const poles = [];
    for (const n of C.nodes) {
      if (n.island || n.degree <= 2) continue;
      for (const e of C.edges) {
        if (e.b !== n) continue;
        const po = C.HR + 1.3, px = n.x - e.ux * po + e.rx * po, pz = n.z - e.uz * po + e.rz * po;
        const rot = Math.atan2(e.ux, e.uz);
        poles.push({ x: px, z: pz, rot, node: n, axis: e.axis, solid: G.World.add({ kind: 'cyl', cx: px, cz: pz, r: 0.28, y0: 0, y1: 7, surf: 'metal', noCamera: true }) });
      }
    }
    const pg = sigGeo();
    const pm = new THREE.InstancedMesh(pg, G.Materials.flatMetal, poles.length);
    const lg = SIG.lg || (SIG.lg = new THREE.IcosahedronGeometry(0.16, 0));
    const lm = new THREE.InstancedMesh(lg, SIG.lmat || (SIG.lmat = new THREE.MeshBasicMaterial({ color: 0xffffff })), poles.length * 3);
    poles.forEach((p, i) => {
      Q.setFromAxisAngle(V.set(0, 1, 0), p.rot); S.setScalar(1); Mm.compose(V.set(p.x, C.CURB, p.z), Q, S); pm.setMatrixAt(i, Mm);
      for (let k = 0; k < 3; k++) {
        const lx = 6.5, ly = C.CURB + 6.6 - k * 0.45, lz = -0.24;
        const c = Math.cos(p.rot), s = Math.sin(p.rot);
        Mm.makeTranslation(p.x + lx * c + lz * s, ly, p.z - lx * s + lz * c); lm.setMatrixAt(i * 3 + k, Mm);
        lm.setColorAt(i * 3 + k, new THREE.Color(0.1, 0.1, 0.1));
      }
    });
    poles.forEach((p, i) => { const m = new THREE.Matrix4(); pm.getMatrixAt(i, m); const lms = [0, 1, 2].map(k => { const q = new THREE.Matrix4(); lm.getMatrixAt(i * 3 + k, q); return q; });
      addBreak({ kind: 'signal', x: p.x, y: C.CURB, z: p.z, rot: p.rot, scale: 1, r: 0.45, solid: p.solid, ims: [pm], idx: i, m, lamps: lm, lms, li: i * 3, parts: [{ geo: pg, mat: G.Materials.flatMetal }], tid: 'signal' }); });
    pm.castShadow = true; pm.frustumCulled = false; lm.frustumCulled = false;
    scene.add(pm); scene.add(lm);
    SIG.lamps = lm; SIG.list = poles;
  }
  const cR = new THREE.Color(), cOff = new THREE.Color(0.06, 0.06, 0.06);
  let sigTimer = 0;
  function lightLamps(lamps, i, p, k) {
    const st = C.signal(p.node, p.axis, G.time);
    lamps.setColorAt(i * 3, st === 'R' ? cR.setRGB(4, 0.12, 0.08).multiplyScalar(k / 3) : cOff);
    lamps.setColorAt(i * 3 + 1, st === 'Y' ? cR.setRGB(4, 2.2, 0.1).multiplyScalar(k / 3) : cOff);
    lamps.setColorAt(i * 3 + 2, st === 'G' ? cR.setRGB(0.2, 4, 1.6).multiplyScalar(k / 3) : cOff);
  }
  function updateSignals(dt) {
    sigTimer -= dt; if (sigTimer > 0) return; sigTimer = 0.2;
    const k = 1.5 + G.Sky.lights * 5;
    if (SIG.lamps) { SIG.list.forEach((p, i) => lightLamps(SIG.lamps, i, p, k)); SIG.lamps.instanceColor.needsUpdate = true; }
    if (SP.sig && SP.sig.on.size) { for (const p of SP.sig.on) lightLamps(SP.sig.lm, p.slot, p, k); SP.sig.lm.instanceColor.needsUpdate = true; }
  }

  // ------------------------------------------------------------ streamed blocks
  // Streamed blocks get the core's street furniture and signal poles, but through fixed instance
  // pools (a few dozen draw calls in total, however far the city runs) that are only filled for
  // blocks near the camera; lamps beyond ~250 m are lost in the haze anyway.
  const SP = { ready: false, pools: {}, sig: null, pool: null, ACT: 250, DEACT: 310 };
  const CAP = { lamp: 520, hydrant: 100, bench: 120, bin: 260, newsbox: 120, mailbox: 100, cone: 160, barrel: 80, bollard: 420, shelter: 80 };
  function spInit() {
    SP.ready = true;
    for (const id in P.types) {
      const T = P.types[id], cap = CAP[id] || 60;
      const ms = T.parts.map(part => {
        const im = new THREE.InstancedMesh(part.geo, part.mat, cap);
        for (let i = 0; i < cap; i++) im.setMatrixAt(i, ZERO);
        im.count = 0; im.frustumCulled = false; im.castShadow = part.mat !== G.Materials.lamp; im.receiveShadow = true; im.layers.set(2); P.scene.add(im); return im;
      });
      SP.pools[id] = { ms, cap, free: [], top: 0, used: 0 };
    }
    const pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2);
    const pim = new THREE.InstancedMesh(pg, G.Materials.pool, CAP.lamp); for (let i = 0; i < CAP.lamp; i++) pim.setMatrixAt(i, ZERO);
    pim.count = 0; pim.frustumCulled = false; pim.layers.set(2); pim.renderOrder = 5; P.scene.add(pim);
    SP.pool = { ms: [pim], cap: CAP.lamp, free: [], top: 0, used: 0 };
    const nS = 240, pm = new THREE.InstancedMesh(sigGeo(), G.Materials.flatMetal, nS);
    const lm = new THREE.InstancedMesh(SIG.lg || (SIG.lg = new THREE.IcosahedronGeometry(0.16, 0)), SIG.lmat || (SIG.lmat = new THREE.MeshBasicMaterial({ color: 0xffffff })), nS * 3);
    for (let i = 0; i < nS; i++) pm.setMatrixAt(i, ZERO); for (let i = 0; i < nS * 3; i++) { lm.setMatrixAt(i, ZERO); lm.setColorAt(i, cOff); }
    pm.count = 0; lm.count = 0; pm.castShadow = true; pm.frustumCulled = lm.frustumCulled = false; P.scene.add(pm, lm);
    SP.sig = { pm, lm, pool: { ms: [pm], cap: nS, free: [], top: 0, used: 0 }, on: new Set() };
  }
  function slotAlloc(pl) { const i = pl.free.length ? pl.free.pop() : pl.top < pl.cap ? pl.top++ : -1; if (i >= 0) { pl.used++; for (const m of pl.ms) m.count = Math.max(m.count, i + 1); } return i; }
  function slotFree(pl, i) { for (const m of pl.ms) { m.setMatrixAt(i, ZERO); m.instanceMatrix.needsUpdate = true; } pl.free.push(i); if (--pl.used === 0) { pl.free.length = 0; pl.top = 0; for (const m of pl.ms) m.count = 0; } }
  // called while the block's solids are being captured: furniture positions, tree-like collision for poles
  P.streamBlock = function (b, extra, edges) {
    const rng = new G.RNG(C.seed + b.bi * 4099 + b.bj * 811 + 5), props = [], poles = [];
    const place = (type, x, z, rot) => {
      const T = P.types[type]; if (!T) return;
      const p = { type: T, x, z, y: G.World.groundHeight(x, z, 1, 0.6), rot, alive: true, i: -1, idx: -1, pool: -1, stream: true };
      props.push(p);
    };
    blockFurniture(b, rng, place);
    for (const p of extra) place(p.type, p.x, p.z, p.rot || 0);
    for (const e of edges) {
      if (e.b.island) continue;
      const po = C.HR + 1.3, px = e.b.x - e.ux * po + e.rx * po, pz = e.b.z - e.uz * po + e.rz * po;
      poles.push({ x: px, z: pz, rot: Math.atan2(e.ux, e.uz), node: e.b, axis: e.axis, slot: -1, solid: G.World.add({ kind: 'cyl', cx: px, cz: pz, r: 0.28, y0: 0, y1: 7, surf: 'metal', noCamera: true }) });
    }
    b.sp = { props, poles, on: false };
  };
  function spOn(b) {
    const sp = b.sp; sp.on = true;
    for (const p of sp.props) {
      if (p.dead) continue; const T = p.type, pl = SP.pools[T.id]; if (!pl) continue; // knocked props stay gone
      const li = slotAlloc(pl); if (li < 0) continue;
      p.cm = pl.ms; p.li = li; p.alive = true; setInst(p);
      if (T.pool) { const c = Math.cos(p.rot), s = Math.sin(p.rot), [ox, , oz, sz] = T.pool, pi = slotAlloc(SP.pool); if (pi >= 0) { p.pool = pi; p.poolMesh = SP.pool.ms[0]; p.poolSrc = [p.x + ox * c + oz * s, p.y + 0.03, p.z - ox * s + oz * c, sz]; setInst(p); } }
      if (!T.static) { const k = Math.floor(p.x / P.CELL) + ',' + Math.floor(p.z / P.CELL); let a = P.grid.get(k); if (!a) P.grid.set(k, (a = [])); a.push(p); }
    }
    for (const p of sp.poles) {
      if (p.brk && p.brk.dead) continue; // smashed earlier on this visit: stays down
      const i = slotAlloc(SP.sig.pool); if (i < 0) continue; p.slot = i;
      Q.setFromAxisAngle(V.set(0, 1, 0), p.rot); S.setScalar(1); Mm.compose(V.set(p.x, C.CURB, p.z), Q, S); SP.sig.pm.setMatrixAt(i, Mm); SP.sig.pm.instanceMatrix.needsUpdate = true;
      const c = Math.cos(p.rot), s = Math.sin(p.rot);
      for (let k = 0; k < 3; k++) { Mm.makeTranslation(p.x + 6.5 * c - 0.24 * s, C.CURB + 6.6 - k * 0.45, p.z - 6.5 * s - 0.24 * c); SP.sig.lm.setMatrixAt(i * 3 + k, Mm); }
      SP.sig.lm.instanceMatrix.needsUpdate = true; SP.sig.on.add(p);
      const lms = []; for (let k = 0; k < 3; k++) { const mk = new THREE.Matrix4(); SP.sig.lm.getMatrixAt(i * 3 + k, mk); lms.push(mk); }
      p.brk = { kind: 'signal', x: p.x, y: C.CURB, z: p.z, rot: p.rot, scale: 1, r: 0.45, solid: p.solid, ims: [SP.sig.pm], idx: i, m: (() => { const mk = new THREE.Matrix4(); SP.sig.pm.getMatrixAt(i, mk); return mk; })(), solids: b.solids, lamps: SP.sig.lm, lms, li: i * 3, parts: [{ geo: sigGeo(), mat: G.Materials.flatMetal }], tid: 'signal', owner: p };
      addBreak(p.brk);
    }
    SP.sig.lm.count = SP.sig.pm.count * 3; sigTimer = 0;
  }
  function spOff(b) {
    const sp = b.sp; if (!sp || !sp.on) return; sp.on = false;
    for (const p of sp.props) {
      if (p.cm) { slotFree(SP.pools[p.type.id], p.li); p.cm = null; }
      if (p.pool >= 0) { slotFree(SP.pool, p.pool); p.pool = -1; p.poolMesh = null; }
      if (!p.type.static) { const a = P.grid.get(Math.floor(p.x / P.CELL) + ',' + Math.floor(p.z / P.CELL)), i = a ? a.indexOf(p) : -1; if (i >= 0) a.splice(i, 1); }
    }
    for (const p of sp.poles) if (p.brk) { const dead = p.brk.dead; P.dropBreaks([p.brk]); if (!dead) p.brk = null; }
    for (const p of sp.poles) if (p.slot >= 0) { SP.sig.on.delete(p); slotFree(SP.sig.pool, p.slot); for (let k = 0; k < 3; k++) SP.sig.lm.setMatrixAt(p.slot * 3 + k, ZERO); SP.sig.lm.instanceMatrix.needsUpdate = true; p.slot = -1; }
    if (!SP.sig.pool.used) SP.sig.lm.count = 0; else SP.sig.lm.count = SP.sig.pm.count * 3;
  }
  P.streamDrop = function (b) { spOff(b); b.sp = null; };
  // one block switched on or off per call, nearest first
  P.streamTick = function (blocks, fx, fz) {
    if (!SP.ready) { if (!P.scene) return; spInit(); }
    let best = null, bd = SP.ACT;
    for (const b of blocks) {
      if (!b.sp) continue; const d = Math.hypot(b.cx - fx, b.cz - fz);
      if (b.sp.on) { if (d > SP.DEACT) { spOff(b); return; } } else if (d < bd) { bd = d; best = b; }
    }
    if (best) spOn(best);
  };

  // static instances are split into ~100 m tiles, each its own InstancedMesh with a tight bounding
  // sphere, so the renderer skips every tile outside the camera (and the shadow camera)
  const TILE = 200;
  function tiles(list, xz) { const m = new Map(); for (const it of list) { const [x, z] = xz(it), k = Math.floor(x / TILE) + ',' + Math.floor(z / TILE); if (!m.has(k)) m.set(k, []); m.get(k).push(it); } return [...m.values()]; }
  P.tiles = tiles;
  // ------------------------------------------------------------ instanced meshes for prop types
  function buildPropMeshes(scene) {
    for (const id in P.types) {
      const T = P.types[id]; if (!T.inst.length) continue;
      T.meshes = [];
      for (const cell of tiles(T.inst, p => [p.x, p.z])) {
        const ms = T.parts.map(part => {
          const im = new THREE.InstancedMesh(part.geo, part.mat, cell.length);
          im.castShadow = part.mat !== G.Materials.lamp; im.receiveShadow = true;
          im.layers.set(2); im.userData.cullTile = true; scene.add(im); T.meshes.push(im); return im;
        });
        cell.forEach((p, li) => { p.cm = ms; p.li = li; setInst(p); });
        for (const im of ms) { im.computeBoundingSphere(); im.boundingSphere.radius += 3; }
      }
    }
  }
  function setInst(p) {
    const T = p.type;
    if (p.alive) { Q.setFromAxisAngle(V.set(0, 1, 0), p.rot); S.setScalar(1); Mm.compose(V.set(p.x, p.y, p.z), Q, S); }
    if (p.cm) for (const m of p.cm) { m.setMatrixAt(p.li, p.alive ? Mm : ZERO); m.instanceMatrix.needsUpdate = true; }
    const pmesh = p.poolMesh || P.poolMesh;
    if (p.pool >= 0 && pmesh) { if (p.alive) { const s = p.poolSrc || P.poolsSrc[p.pool]; Mm.makeScale(s[3], 1, s[3]).setPosition(s[0], s[1], s[2]); } pmesh.setMatrixAt(p.pool, p.alive ? Mm : ZERO); pmesh.instanceMatrix.needsUpdate = true; }
  }
  function buildPools(scene) {
    const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    const im = new THREE.InstancedMesh(g, G.Materials.pool, P.poolsSrc.length);
    P.poolsSrc.forEach((s, i) => { Mm.makeScale(s[3], 1, s[3]).setPosition(s[0], s[1], s[2]); im.setMatrixAt(i, Mm); });
    im.frustumCulled = false; im.layers.set(2); im.renderOrder = 5; scene.add(im); P.poolMesh = im;
  }

  // ------------------------------------------------------------ breakables (street trees, signal poles)
  // Solid until hit fast enough; then the solid is pulled, the instance hidden, and a debris copy topples over.
  P.breaks = new Map();
  P.addBreak = b => addBreak(b);
  // forget breakables whose meshes are going away (streamed blocks unloading / switching off)
  P.dropBreaks = function (list) { for (const o of list) { o.gone = true; const a = P.breaks.get(Math.floor(o.x / P.CELL) + ',' + Math.floor(o.z / P.CELL)), i = a ? a.indexOf(o) : -1; if (i >= 0) a.splice(i, 1); } };
  function addBreak(b) { b.dead = false; b.gone = false; const k = Math.floor(b.x / P.CELL) + ',' + Math.floor(b.z / P.CELL); let a = P.breaks.get(k); if (!a) P.breaks.set(k, (a = [])); a.push(b); }
  function showBreak(b, on) {
    for (const im of b.ims) { im.setMatrixAt(b.idx, on ? b.m : ZERO); im.instanceMatrix.needsUpdate = true; }
    if (b.lamps) { for (let k = 0; k < 3; k++) b.lamps.setMatrixAt(b.li + k, on ? b.lms[k] : ZERO); b.lamps.instanceMatrix.needsUpdate = true; }
  }
  P.BREAK_SPEED = 9;
  // call BEFORE world collision so a fast car smashes through instead of bouncing
  P.breakThrough = function (b, source) {
    const sp = Math.hypot(b.vx, b.vz); b.broke = 0;
    if (sp < P.BREAK_SPEED) return 0;
    const ca = Math.cos(b.heading), sa = Math.sin(b.heading), r = Math.max(b.hw, b.hl) + 1;
    const x0 = Math.floor((b.x - r) / P.CELL), x1 = Math.floor((b.x + r) / P.CELL), z0 = Math.floor((b.z - r) / P.CELL), z1 = Math.floor((b.z + r) / P.CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const a = P.breaks.get(i + ',' + j); if (!a) continue;
      for (const o of a) {
        if (o.dead || o.y > b.y + 1.6) continue;
        const dx = o.x - b.x, dz = o.z - b.z, lx = dx * ca - dz * sa, lz = dx * sa + dz * ca;
        if (Math.abs(lx) > b.hw + o.r + 0.15 || Math.abs(lz) > b.hl + o.r + 0.15) continue;
        P.smash(o, b.vx, b.vz, source);
        const k = o.kind === 'tree' ? 0.3 : 0.22; b.vx *= 1 - k; b.vz *= 1 - k; b.broke++;
      }
    }
    return b.broke;
  };
  P.smash = function (o, vx, vz, source) {
    if (o.dead) return;
    o.dead = true; showBreak(o, false); G.World.removeMany([o.solid]);
    const sp = Math.hypot(vx, vz) || 1;
    const fake = { type: { id: o.tid, parts: o.parts }, x: o.x, y: o.y, z: o.z, rot: o.rot, alive: false,
      restore() { if (o.gone) return; o.dead = false; showBreak(o, true); o.solid = G.World.add(o.solid); if (o.solids) o.solids.push(o.solid); } };
    const d = spawnDebris(fake);
    if (d) {
      if (o.kind === 'tree') d.g.quaternion.setFromRotationMatrix(new THREE.Matrix4().extractRotation(o.m));
      d.g.scale.setScalar(o.scale);
      d.vel.set(vx * 0.35, 1.5 + sp * 0.05, vz * 0.35);
      d.w.set(vz / sp, 0, -vx / sp).multiplyScalar(o.kind === 'tree' ? 1.6 : 2.2); // topple away from the car
    }
    G.events.emit('propHit', { prop: fake, type: o.kind, speed: sp, x: o.x, y: o.y, z: o.z, source });
    if (G.FX && G.FX.impactSparks && o.kind === 'signal') G.FX.impactSparks(o.x, o.y + 0.8, o.z, 0, 0, 6);
  };

  // ------------------------------------------------------------ collisions & knocking
  const near = [];
  P.queryNear = function (x, z, r) {
    near.length = 0;
    const x0 = Math.floor((x - r) / P.CELL), x1 = Math.floor((x + r) / P.CELL), z0 = Math.floor((z - r) / P.CELL), z1 = Math.floor((z + r) / P.CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const a = P.grid.get(i + ',' + j); if (a) for (const p of a) near.push(p); }
    return near;
  };
  // body: {x,z,y,heading,hw,hl,vx,vz,mass}; returns number knocked
  P.collideBody = function (b, source) {
    let n = 0; b.hitMass = 0; b.hitH = 0;
    const list = P.queryNear(b.x, b.z, Math.max(b.hw, b.hl) + 1.5);
    const ca = Math.cos(b.heading), sa = Math.sin(b.heading);
    for (const p of list) {
      if (!p.alive || p.y > b.y + 1.6 || p.y + p.type.h < b.y - 0.3) continue;
      const dx = p.x - b.x, dz = p.z - b.z;
      const lx = dx * ca - dz * sa, lz = dx * sa + dz * ca;
      if (Math.abs(lx) > b.hw + p.type.r || Math.abs(lz) > b.hl + p.type.r) continue;
      P.knock(p, b.vx, b.vz, source);
      b.hitMass = Math.max(b.hitMass, p.type.mass); b.hitH = Math.max(b.hitH, p.type.h);
      const k = p.type.mass / (p.type.mass + (b.mass || 1400));
      b.vx *= 1 - k * 0.9; b.vz *= 1 - k * 0.9;
      n++;
    }
    return n;
  };
  P.knock = function (p, vx, vz, source) {
    if (!p.alive) return;
    p.alive = false; p.dead = true; setInst(p);
    const sp = Math.hypot(vx, vz), rng = G.rand;
    const d = spawnDebris(p);
    if (d) {
      d.vel.set(vx * rng.range(0.9, 1.35) + rng.range(-2, 2), 2.5 + sp * rng.range(0.12, 0.25), vz * rng.range(0.9, 1.35) + rng.range(-2, 2));
      d.w.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).multiplyScalar(2 + sp * 0.35);
    }
    G.events.emit('propHit', { prop: p, type: p.type.id, speed: sp, x: p.x, y: p.y, z: p.z, source });
    if (p.type.onHit === 'geyser') G.FX && G.FX.geyser(p.x, p.y + 0.4, p.z);
    if (p.type.onHit === 'explode') setTimeout(() => G.FX && G.FX.explosion(p.x, p.y + 0.6, p.z, 1.0, 'barrel'), 120 + Math.random() * 120);
  };
  // explosion pushes props away (chain reactions)
  P.blast = function (x, y, z, radius, power) {
    const list = P.queryNear(x, z, radius).slice();
    for (const p of list) {
      if (!p.alive) continue;
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) + 0.01;
      if (d > radius) continue;
      const f = power * (1 - d / radius) * 22;
      P.knock(p, (dx / d) * f, (dz / d) * f, 'blast');
    }
  };

  // ------------------------------------------------------------ debris
  const debrisPools = {};
  function spawnDebris(p) {
    if (P.debris.length >= 40) { const old = P.debris.shift(); releaseDebris(old, true); }
    const T = p.type;
    let pool = debrisPools[T.id]; if (!pool) pool = debrisPools[T.id] = [];
    let g = pool.pop();
    if (!g) { g = new THREE.Group(); for (const part of T.parts) { const m = new THREE.Mesh(part.geo, part.mat); m.castShadow = true; g.add(m); } P.scene.add(g); }
    g.visible = true;
    g.position.set(p.x, p.y, p.z); g.quaternion.setFromAxisAngle(V.set(0, 1, 0), p.rot); g.scale.setScalar(1);
    const d = { p, g, vel: new THREE.Vector3(), w: new THREE.Vector3(), life: 0, rest: 0 };
    P.debris.push(d); return d;
  }
  function releaseDebris(d, restore) {
    d.g.visible = false; (debrisPools[d.p.type.id] || []).push(d.g);
    if (restore && d.p.restore) { d.p.restore(); return; }
    if (restore) { d.p.alive = true; d.p.dead = false; setInst(d.p); }
  }
  const dq = new THREE.Quaternion(), wv = new THREE.Vector3(), dc = new THREE.Vector3();
  P.update = function (dt, focus) {
    updateSignals(dt);
    for (let i = P.debris.length - 1; i >= 0; i--) {
      const d = P.debris[i], g = d.g;
      d.life += dt;
      if (d.rest < 1) {
        d.vel.y -= 22 * dt;
        const nx = g.position.x + d.vel.x * dt, nz = g.position.z + d.vel.z * dt;
        // bounce off buildings
        const list = G.World.query(nx, nz, 0);
        let blocked = false;
        for (const s of list) if (G.World.contains(s, nx, nz) && G.World.topAt(s, nx, nz) > g.position.y + 0.3 && s.y0 < g.position.y + 0.5) { blocked = true; break; }
        if (blocked) { d.vel.x *= -0.35; d.vel.z *= -0.35; } else { g.position.x = nx; g.position.z = nz; }
        g.position.y += d.vel.y * dt;
        const gh = G.World.groundHeight(g.position.x, g.position.z, g.position.y + 0.5);
        if (g.position.y < gh) {
          g.position.y = gh;
          if (d.vel.y < -2) { d.vel.y *= -0.32; d.vel.x *= 0.75; d.vel.z *= 0.75; d.w.multiplyScalar(0.6); }
          else { d.vel.y = 0; d.vel.x *= 1 - Math.min(1, 5 * dt); d.vel.z *= 1 - Math.min(1, 5 * dt); d.w.multiplyScalar(1 - Math.min(1, 5 * dt)); }
          // settle toward lying on the side
        }
        const wl = d.w.length();
        if (wl > 1e-3) { dq.setFromAxisAngle(wv.copy(d.w).divideScalar(wl), wl * dt); g.quaternion.premultiply(dq); }
        if (d.vel.lengthSq() < 0.05 && g.position.y - gh < 0.05) d.rest += dt;
      }
      // (v2.6.3) a knocked prop flying along with you (a lamp post knocked at speed) used to fill the screen: hide it while it's at the lens
      { const h = d.p.type.h || 1; dc.set(0, h / 2, 0).applyQuaternion(g.quaternion).add(g.position); g.visible = dc.distanceToSquared(G.CameraRig.cam.position) > (h / 2 + 2.5) ** 2; }
      const far = !focus || (g.position.x - focus.x) ** 2 + (g.position.z - focus.z) ** 2 > 90 * 90;
      if (d.life > 25 && far) { P.debris.splice(i, 1); releaseDebris(d, true); }
      else if (d.life > 60) { P.debris.splice(i, 1); releaseDebris(d, true); }
    }
  };

  P.build = function (scene) {
    P.scene = scene;
    defineTypes();
    placeStreetFurniture();
    buildTrees(scene);
    buildSignals(scene);
  };
  P.finish = function (scene) { buildPropMeshes(scene); buildPools(scene); };
  return P;
})();
