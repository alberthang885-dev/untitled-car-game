// ---------------------------------------------------------------------------
// GROUND — roads, intersections, sidewalks & curbs, lots, promenade, island,
// bridge deck, piers, terrain hills, the lake with planar reflections.
// ---------------------------------------------------------------------------
G.Ground = (() => {
  const Gd = {};
  const C = G.City;
  const CH = 192;
  Gd.chunks = new Map();
  Gd.chunk = function (x, z) {
    if (Gd.capture) return Gd.capture; // a streamed block is being built
    const k = Math.floor((x + 768) / CH) + ',' + Math.floor((z + 768) / CH);
    let c = Gd.chunks.get(k);
    if (!c) { c = { gb: new G.Geo({ gr: true, uv: false }), fb: new G.Geo({ fac: true }) }; Gd.chunks.set(k, c); }
    return c;
  };
  Gd.misc = null; // global facade builder for structures

  // ground quad with per-vertex params (type, u, v, L)
  function gq(gb, type, P, UV, L = 0, n = [0, 1, 0]) {
    const ids = [];
    for (let i = 0; i < 4; i++) { gb.b.gr = [type, UV[i][0], UV[i][1], L]; ids.push(gb.v(P[i][0], P[i][1], P[i][2], n[0], n[1], n[2])); }
    const a = P[0], b = P[1], c = P[2];
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const f = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (f[0] * n[0] + f[1] * n[1] + f[2] * n[2] >= 0) gb.idx.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
    else gb.idx.push(ids[0], ids[2], ids[1], ids[0], ids[3], ids[2]);
  }
  Gd.gq = gq;
  // flat rectangle (axis aligned) of a ground type with world-derived u/v
  function rectG(type, x0, z0, x1, z1, y, uvMode = 'world', L = 0) {
    const gb = Gd.chunk((x0 + x1) / 2, (z0 + z1) / 2).gb;
    const P = [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
    const UV = P.map(p => uvMode === 'world' ? [p[0], p[2]] : [0, 0]);
    gq(gb, type, P, UV, L);
  }
  // vertical curb face along an axis-aligned edge
  function curb(x0, z0, x1, z1, yTop, yBot, nx, nz) {
    const gb = Gd.chunk((x0 + x1) / 2, (z0 + z1) / 2).gb;
    gq(gb, 3, [[x0, yBot, z0], [x1, yBot, z1], [x1, yTop, z1], [x0, yTop, z0]], [[0, 0], [1, 0], [1, 1], [0, 1]], 0, [nx, 0, nz]);
  }

  // ------------------------------------------------------------ city ground pieces (also used by streamed blocks)
  Gd.inter = function (i, j) { const HR = C.HR, x = C.rx(i), z = C.rz(j); gq(Gd.chunk(x, z).gb, 1, [[x - HR, 0, z - HR], [x + HR, 0, z - HR], [x + HR, 0, z + HR], [x - HR, 0, z + HR]], [[-HR, -HR], [HR, -HR], [HR, HR], [-HR, HR]]); };
  Gd.roadX = function (i, j) { // along +x
    const HR = C.HR, z = C.rz(j), x0 = C.rx(i) + HR, x1 = C.rx(i + 1) - HR, L = x1 - x0;
    gq(Gd.chunk((x0 + x1) / 2, z).gb, 0, [[x0, 0, z - HR], [x1, 0, z - HR], [x1, 0, z + HR], [x0, 0, z + HR]], [[-HR, 0], [-HR, L], [HR, L], [HR, 0]], L);
  };
  Gd.roadZ = function (i, j) { // along +z: right of +z is -x, so u = -(x' - x)
    const HR = C.HR, x = C.rx(i), z0 = C.rz(j) + HR, z1 = C.rz(j + 1) - HR, L = z1 - z0;
    gq(Gd.chunk(x, (z0 + z1) / 2).gb, 0, [[x - HR, 0, z0], [x + HR, 0, z0], [x + HR, 0, z1], [x - HR, 0, z1]], [[HR, 0], [-HR, 0], [-HR, L], [HR, L]], L);
  };
  Gd.blockGround = function (b) { // sidewalk ring + lot + curbs
    const CB = C.CURB, OX = C.HXI, OZ = C.HZI, IX = C.LXI, IZ = C.LZI, cx = b.cx, cz = b.cz;
    rectG(2, cx - OX, cz - OZ, cx + OX, cz - IZ, CB); rectG(2, cx - OX, cz + IZ, cx + OX, cz + OZ, CB);
    rectG(2, cx - OX, cz - IZ, cx - IX, cz + IZ, CB); rectG(2, cx + IX, cz - IZ, cx + OX, cz + IZ, CB);
      if (b.pond) { // pond park: lot around a sunken pond
        const PX = b.pond.hx, PZ = b.pond.hz, D = -1.6;
        rectG(2, cx - IX, cz - IZ, cx + IX, cz - PZ, CB); rectG(2, cx - IX, cz + PZ, cx + IX, cz + IZ, CB);
        rectG(2, cx - IX, cz - PZ, cx - PX, cz + PZ, CB); rectG(2, cx + PX, cz - PZ, cx + IX, cz + PZ, CB);
        rectG(7, cx - PX, cz - PZ, cx + PX, cz + PZ, D);
        curb(cx - PX, cz - PZ, cx + PX, cz - PZ, CB, D, 0, 1); curb(cx - PX, cz + PZ, cx + PX, cz + PZ, CB, D, 0, -1); // (an extra 0 here gave these walls zero normals -> NaN pixels -> black squares)
        curb(cx - PX, cz - PZ, cx - PX, cz + PZ, CB, D, 1, 0); curb(cx + PX, cz - PZ, cx + PX, cz + PZ, CB, D, -1, 0);
      } else rectG(b.kind === 'yard' ? 7 : 2, cx - IX, cz - IZ, cx + IX, cz + IZ, CB);
    curb(cx - OX, cz - OZ, cx + OX, cz - OZ, CB, 0, 0, -1); curb(cx - OX, cz + OZ, cx + OX, cz + OZ, CB, 0, 0, 1);
    curb(cx - OX, cz - OZ, cx - OX, cz + OZ, CB, 0, -1, 0); curb(cx + OX, cz - OZ, cx + OX, cz + OZ, CB, 0, 1, 0);

    // kerb top: a lighter 30 cm lip along the whole sidewalk edge
    const K = CB + 0.015, kw = 0.3;
    rectG(3, cx - OX, cz - OZ, cx + OX, cz - OZ + kw, K); rectG(3, cx - OX, cz + OZ - kw, cx + OX, cz + OZ, K);
    rectG(3, cx - OX, cz - OZ + kw, cx - OX + kw, cz + OZ - kw, K); rectG(3, cx + OX - kw, cz - OZ + kw, cx + OX, cz + OZ - kw, K);
    // street decals (merged into the block's facade mesh, 3 cm proud of the asphalt): storm drains at the kerb, manholes in the lanes
    const fb = Gd.chunk(cx, cz).fb, sf = fb.b.f.slice();
    fb.style(0);
    const flat = (x0, z0, x1, z1, y) => fb.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, 1, 0]);
    const drain = (x, z, ax) => { const hx = ax ? 0.25 : 0.55, hz = ax ? 0.55 : 0.25; fb.color('#101214'); flat(x - hx, z - hz, x + hx, z + hz, 0.03); };
    for (const sg of [-1, 1]) { drain(cx + sg * (OX + 0.35), cz + sg * (OZ - 16), true); drain(cx - sg * (OX + 0.35), cz + sg * (OZ - 30), true); drain(cx + sg * (OX - 14), cz + sg * (OZ + 0.35), false); }
    const man = (x, z) => { fb.color('#26292d'); fb.poly(Array.from({ length: 8 }, (_, i) => [x + Math.cos(i * Math.PI / 4 + 0.4) * 0.62, 0.03, z + Math.sin(i * Math.PI / 4 + 0.4) * 0.62]), [0, 1, 0]); };
    man(cx - OX - C.HR + C.LANES[1], cz + OZ - 26); man(cx + 20, cz - OZ - C.HR - C.LANES[0]);
    fb.b.f = sf;
  };
  // tree pit: a patch of dark earth round a kerb tree
  Gd.pit = function (x, z, s = 1) { const r = 0.95 * s; rectG(7, x - r, z - r, x + r, z + r, C.CURB + 0.02); };
  function buildCityGround() {
    const HR = C.HR, CB = C.CURB;
    // road segments + intersections
    for (let i = 0; i <= C.NX; i++) for (let j = 0; j <= C.NZ; j++) { Gd.inter(i, j); if (i < C.NX) Gd.roadX(i, j); if (j < C.NZ) Gd.roadZ(i, j); }
    // blocks: sidewalk ring + lot + curbs
    for (const b of C.blocks) Gd.blockGround(b);
    if (!C.ENDLESS) { // the old city edge: streamed blocks replace it
    // perimeter sidewalks (W, N, S) + walls
    const xw = C.X0 - HR, zn = C.Z0 - HR, zs = C.ZMAX + HR;
    for (let z = C.WALL_N; z < C.WALL_S; z += 96) { const z1 = Math.min(C.WALL_S, z + 96); rectG(2, C.WALL_W, z, xw, z1, CB); curb(xw, z, xw, z1, CB, 0, 1, 0); }
    for (let x = xw; x < C.PROM_X0; x += 96) {
      const x1 = Math.min(C.PROM_X0, x + 96);
      rectG(2, x, C.WALL_N, x1, zn, CB); curb(x, zn, x1, zn, CB, 0, 0, 1);
      rectG(2, x, zs, x1, C.WALL_S, CB); curb(x, zs, x1, zs, CB, 0, 0, -1);
    }
    }
    if (!C.LAND) {
    // promenade (plaza tiles) and sea wall
    for (let z = C.WALL_N; z < C.WALL_S; z += 96) {
      const z1 = Math.min(C.WALL_S, z + 96);
      rectG(5, C.PROM_X0, z, C.SHORE_X, z1, CB);
      curb(C.PROM_X0, z, C.PROM_X0, z1, CB, 0, -1, 0);
      const fb = Gd.misc; fb.facade(0, 3, 3, 1); fb.color('#7d7a72');
      fb.quad([C.SHORE_X, CB, z], [C.SHORE_X, CB, z1], [C.SHORE_X, -5, z1], [C.SHORE_X, -5, z], [1, 0, 0], [[z, 0], [z1, 0], [z1, 5], [z, 5]]);
    }
    }
    if (!C.ENDLESS) {
    // barrier walls around the city edge (solid)
    const wallC = '#8d8a82', fb = Gd.misc;
    fb.facade(0, 3, 3, 2); fb.color(wallC);
    const W = [[C.WALL_W, 0, C.WALL_W + 0.6, C.WALL_S - C.WALL_N], [0, C.WALL_N, C.SHORE_X - C.WALL_W, 0.6], [0, C.WALL_S, C.SHORE_X - C.WALL_W, 0.6]];
    // west wall
    fb.box(C.WALL_W - 0.3, 0, 0, 0.6, 1.3, C.WALL_S - C.WALL_N, 0);
    G.World.add({ kind: 'box', cx: C.WALL_W - 0.3, cz: 0, hx: 0.3, hz: (C.WALL_S - C.WALL_N) / 2, y0: 0, y1: 1.3, surf: 'concrete', noCamera: true });
    for (const zz of [C.WALL_N - 0.3, C.WALL_S + 0.3]) {
      const cx = (C.WALL_W + C.SHORE_X) / 2, w = C.SHORE_X - C.WALL_W;
      fb.box(cx, 0, zz, w, 1.3, 0.6, 0);
      G.World.add({ kind: 'box', cx, cz: zz, hx: w / 2, hz: 0.3, y0: 0, y1: 1.3, surf: 'concrete', noCamera: true });
    }
    }
    if (!C.LAND) {
    // promenade railing along the sea wall (except jetty & pier openings)
    const gaps = [[C.PIER.z - C.PIER.halfW, C.PIER.z + C.PIER.halfW], [C.JETTY.z - C.JETTY.halfW, C.JETTY.z + C.JETTY.halfW], [-C.HR - 1, C.HR + 1]];
    let z = C.WALL_N;
    const segs = [];
    for (const g of gaps.sort((a, b) => a[0] - b[0])) { segs.push([z, g[0]]); z = g[1]; }
    segs.push([z, C.WALL_S]);
    for (const [z0, z1] of segs) {
      if (z1 - z0 < 1) continue;
      G.World.add({ kind: 'box', cx: C.SHORE_X - 0.4, cz: (z0 + z1) / 2, hx: 0.2, hz: (z1 - z0) / 2, y0: 0, y1: 1.2, surf: 'metal', noCamera: true });
      Gd.railings.push([C.SHORE_X - 0.4, z0, C.SHORE_X - 0.4, z1, CB]);
    }
    }
  }
  Gd.railings = []; // [x0,z0,x1,z1,y]

  // ------------------------------------------------------------ island
  function buildIsland() {
    const I = C.ISLAND, gb = new G.Geo({ gr: true, uv: false });
    const radii = [0, I.ringR - 7, I.ringR + 7, I.r - 14, I.r];
    const types = [4, 9, 4, 10];
    const segs = 72, y = C.CURB;
    for (let k = 0; k < radii.length - 1; k++) {
      const r0 = radii[k], r1 = radii[k + 1], t = types[k];
      for (let s = 0; s < segs; s++) {
        const a0 = (s / segs) * TAU, a1 = ((s + 1) / segs) * TAU;
        const P = [[I.x + Math.cos(a0) * r0, y, I.z + Math.sin(a0) * r0], [I.x + Math.cos(a1) * r0, y, I.z + Math.sin(a1) * r0], [I.x + Math.cos(a1) * r1, y, I.z + Math.sin(a1) * r1], [I.x + Math.cos(a0) * r1, y, I.z + Math.sin(a0) * r1]];
        const mx = (P[0][0] + P[2][0]) / 2, mz = (P[0][2] + P[2][2]) / 2;
        if (Math.abs(mz) < C.HR + 1 && mx < I.x - I.ringR + 5 && t !== 9) continue; // connector road gap
        let UV;
        if (t === 9) { const arc0 = a0 * I.ringR, arc1 = a1 * I.ringR; UV = [[r0 - I.ringR, arc0], [r0 - I.ringR, arc1], [r1 - I.ringR, arc1], [r1 - I.ringR, arc0]]; UV = UV.map(([u, v]) => [-u, v]); }
        else UV = P.map(p => [p[0], p[2]]);
        gq(gb, t, P, UV, 0);
      }
    }
    // connector road from bridge to ring road
    const x0 = C.BRIDGE.x1, x1 = I.x - I.ringR + 1;
    gq(gb, 9, [[x0, y + 0.012, -C.HR], [x1, y + 0.012, -C.HR], [x1, y + 0.012, C.HR], [x0, y + 0.012, C.HR]], [[-C.HR, 0], [-C.HR, x1 - x0], [C.HR, x1 - x0], [C.HR, 0]], 999);
    // beach skirt down into the water
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * TAU, a1 = ((s + 1) / segs) * TAU, r0 = I.r, r1 = I.r + 10;
      gq(gb, 10, [[I.x + Math.cos(a0) * r0, y, I.z + Math.sin(a0) * r0], [I.x + Math.cos(a1) * r0, y, I.z + Math.sin(a1) * r0], [I.x + Math.cos(a1) * r1, -3, I.z + Math.sin(a1) * r1], [I.x + Math.cos(a0) * r1, -3, I.z + Math.sin(a0) * r1]],
        [[0, 0], [1, 0], [1, 1], [0, 1]].map((_, i) => [I.x + Math.cos(i === 0 || i === 3 ? a0 : a1) * 100, i]), 0, [Math.cos((a0 + a1) / 2) * 0.3, 0.95, Math.sin((a0 + a1) / 2) * 0.3]);
    }
    Gd.islandGeo = gb.build();
  }

  // ------------------------------------------------------------ bridge deck
  function buildBridgeDeck() {
    const B = C.BRIDGE, gb = new G.Geo({ gr: true, uv: false }), fb = Gd.misc;
    const hAt = x => x < B.xr1 ? M.lerp(C.CURB, B.deck, (x - B.x0) / (B.xr1 - B.x0)) : x < B.xr2 ? B.deck : M.lerp(B.deck, C.CURB, (x - B.xr2) / (B.x1 - B.xr2));
    Gd.bridgeHeight = hAt;
    const xs = []; for (let x = B.x0; x < B.x1; x += 10) xs.push(x); xs.push(B.x1);
    const L = B.x1 - B.x0;
    for (let k = 0; k < xs.length - 1; k++) {
      const x0 = xs[k], x1 = xs[k + 1], y0 = hAt(x0), y1 = hAt(x1);
      const sl = (y1 - y0) / (x1 - x0), nl = Math.hypot(sl, 1);
      gq(gb, 9, [[x0, y0, -B.halfW], [x1, y1, -B.halfW], [x1, y1, B.halfW], [x0, y0, B.halfW]], [[-B.halfW, x0 - B.x0], [-B.halfW, x1 - B.x0], [B.halfW, x1 - B.x0], [B.halfW, x0 - B.x0]], 999, [-sl / nl, 1 / nl, 0]);
      // walkways
      for (const s of [-1, 1]) {
        const za = s * B.halfW, zb = s * (B.halfW + 2.6);
        gq(gb, 2, [[x0, y0 + 0.2, za], [x1, y1 + 0.2, za], [x1, y1 + 0.2, zb], [x0, y0 + 0.2, zb]], [[x0, za], [x1, za], [x1, zb], [x0, zb]], 0, [-sl / nl, 1 / nl, 0]);
      }
      // sides + underside
      fb.facade(0, 3, 3, 4); fb.color('#9aa0a6');
      const over = x1 > C.SHORE_X - 2;
      const yb0 = over ? y0 - 1.6 : 0, yb1 = over ? y1 - 1.6 : 0;
      for (const s of [-1, 1]) {
        const zz = s * (B.halfW + 2.6);
        fb.quad([x0, yb0, zz], [x1, yb1, zz], [x1, y1 + 0.2, zz], [x0, y0 + 0.2, zz], [0, 0, s], [[x0, yb0], [x1, yb1], [x1, y1], [x0, y0]]);
      }
      if (over) { fb.color('#6a6e72'); fb.quad([x0, y0 - 1.6, -B.halfW - 2.6], [x1, y1 - 1.6, -B.halfW - 2.6], [x1, y1 - 1.6, B.halfW + 2.6], [x0, y0 - 1.6, B.halfW + 2.6], [0, -1, 0]); }
    }
    // pillars over water
    fb.facade(0, 3, 3, 5); fb.color('#8c9096');
    for (let x = C.SHORE_X + 20; x < B.x1 - 10; x += 36) {
      if (Math.abs(x - (B.xr1 + 30)) < 10 || Math.abs(x - (B.xr2 - 30)) < 10) continue;
      const top = hAt(x) - 1.6;
      for (const s of [-1, 1]) fb.box(x, C.LAKE_BED, s * 6.5, 2.2, top - C.LAKE_BED, 2.2, 0, { top: false });
      fb.box(x, top - 1.2, 0, 2.6, 1.2, 17, 0);
    }
    // physics: ramps + deck + rails
    const rampA = { kind: 'ramp', cx: (B.x0 + B.xr1) / 2, cz: 0, hx: B.halfW + 2.6, hz: (B.xr1 - B.x0) / 2, rot: Math.PI / 2, hA: C.CURB, hB: B.deck, y0: 0, surf: 'road' };
    const rampB = { kind: 'ramp', cx: (B.xr2 + B.x1) / 2, cz: 0, hx: B.halfW + 2.6, hz: (B.x1 - B.xr2) / 2, rot: Math.PI / 2, hA: B.deck, hB: C.CURB, y0: B.deck - 4, surf: 'road' };
    G.World.add(rampA); G.World.add(rampB);
    G.World.add({ kind: 'box', cx: (B.xr1 + B.xr2) / 2, cz: 0, hx: (B.xr2 - B.xr1) / 2, hz: B.halfW + 2.6, rot: 0, y0: B.deck - 1.6, y1: B.deck, surf: 'road' });
    for (const s of [-1, 1]) {
      const z = s * (B.halfW + 2.8);
      G.World.add({ kind: 'ramp', cx: rampA.cx, cz: z, hx: 0.25, hz: rampA.hz, rot: Math.PI / 2, hA: C.CURB + 1.1, hB: B.deck + 1.1, y0: 0, surf: 'metal', noCamera: true });
      G.World.add({ kind: 'box', cx: (B.xr1 + B.xr2) / 2, cz: z, hx: (B.xr2 - B.xr1) / 2, hz: 0.25, y0: B.deck - 1, y1: B.deck + 1.1, surf: 'metal', noCamera: true });
      G.World.add({ kind: 'ramp', cx: rampB.cx, cz: z, hx: 0.25, hz: rampB.hz, rot: Math.PI / 2, hA: B.deck + 1.1, hB: C.CURB + 1.1, y0: B.deck - 6, surf: 'metal', noCamera: true });
      // railing visuals along the deck
      for (let k = 0; k < xs.length - 1; k++) Gd.railings.push([xs[k], z, xs[k + 1], z, null, hAt(xs[k]) + 0.2, hAt(xs[k + 1]) + 0.2]);
    }
    Gd.bridgeGeo = gb.build();
  }

  // ------------------------------------------------------------ piers / jetty
  function buildPiers() {
    const gb = new G.Geo({ gr: true, uv: false }), fb = Gd.misc, CB = C.CURB;
    const deck = (x0, x1, z0, z1, rails) => {
      gq(gb, 8, [[x0, CB, z0], [x1, CB, z0], [x1, CB, z1], [x0, CB, z1]], [[z0, x0], [z0, x1], [z1, x1], [z1, x0]].map(([u, v]) => [u, v]), 0);
      fb.facade(0, 3, 3, 6); fb.color('#4a3a2c');
      fb.box((x0 + x1) / 2, -0.9, (z0 + z1) / 2, x1 - x0, 1.0, z1 - z0, 0, { top: false });
      fb.color('#3a2e24');
      for (let x = x0 + 2; x < x1; x += 7) for (const z of [z0 + 1, (z0 + z1) / 2, z1 - 1]) fb.cyl(x, C.LAKE_BED, z, 0.38, -0.9 - C.LAKE_BED, 6, false);
      G.World.add({ kind: 'box', cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, y0: -3, y1: CB, surf: 'wood' });
      if (rails) for (const r of rails) {
        Gd.railings.push([r[0], r[1], r[2], r[3], CB]);
        const cx = (r[0] + r[2]) / 2, cz = (r[1] + r[3]) / 2;
        G.World.add({ kind: 'box', cx, cz, hx: Math.max(0.2, Math.abs(r[2] - r[0]) / 2), hz: Math.max(0.2, Math.abs(r[3] - r[1]) / 2), y0: 0, y1: 1.25, surf: 'metal', noCamera: true });
      }
    };
    const P = C.PIER;
    deck(P.x0, P.x1, P.z - P.halfW, P.z + P.halfW, [[P.x0 + 2, P.z - P.halfW + 0.3, P.x1, P.z - P.halfW + 0.3], [P.x0 + 2, P.z + P.halfW - 0.3, P.x1, P.z + P.halfW - 0.3], [P.x1 - 0.3, P.z - P.halfW, P.x1 - 0.3, P.z + P.halfW]]);
    const J = C.JETTY;
    deck(J.x0, J.x1, J.z - J.halfW, J.z + J.halfW, null);
    // marina docks (visual only, low)
    const Mr = C.MARINA;
    fb.facade(0, 3, 3, 7); fb.color('#5a4636');
    fb.box(Mr.x0 + 4, -0.5, (Mr.z0 + Mr.z1) / 2, 3, 0.4, Mr.z1 - Mr.z0, 0);
    for (let z = Mr.z0 + 12; z < Mr.z1; z += 26) fb.box((Mr.x0 + Mr.x1) / 2 + 2, -0.5, z, Mr.x1 - Mr.x0 - 6, 0.4, 2.4, 0);
    Gd.pierGeo = gb.build();
  }

  // ------------------------------------------------------------ terrain
  function sdBox(px, pz, hx, hz) { const dx = Math.abs(px) - hx, dz = Math.abs(pz) - hz; return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0); }
  Gd.lakeSD = (x, z) => sdBox(x - 1100, z, 790 + 40 * Math.sin(z / 230), 640 + 60 * Math.sin(x / 170) + 30 * Math.sin(x / 61));
  Gd.terrainH = function (x, z) {
    if (C.LAND) return -0.35;
    if (C.ENDLESS) { // flat land with the lake sunk into it; the city wraps all the way round
      const lake = x > C.SHORE_X - 30 ? Gd.lakeSD(x, z) : 1e9;
      if (lake < 0) return C.LAKE_BED + Math.max(-1, lake * 0.002);
      return lake < 40 ? M.lerp(-1.4, -0.35, lake / 40) : -0.35;
    }
    const city = C.ENDLESS ? x - C.SHORE_X : sdBox(x - (C.WALL_W + C.SHORE_X) / 2, z, (C.SHORE_X - C.WALL_W) / 2, C.WALL_S); // endless: flat land everywhere west of the shore
    const lake = x > C.SHORE_X - 30 ? Gd.lakeSD(x, z) : 1e9;
    if (lake < 0) return C.LAKE_BED + Math.max(-1, lake * 0.002);
    if (city < 0) return C.ENDLESS ? -0.35 : -3;
    const d = Math.min(city, lake);
    let h = M.smoothstep(0, 40, d) * 2.5 + d * 0.11;
    h += (M.fbm2(x / 380, z / 380, 4) - 0.45) * Math.min(d, 420) * 0.45;
    h += Math.max(0, M.fbm2(x / 140 + 7, z / 140, 3) - 0.5) * Math.min(d, 300) * 0.3;
    if (x > 1850) h += (x - 1850) * 0.22 * (0.6 + 0.8 * M.fbm2(x / 500, z / 500 + 3, 4));
    if (lake < 60 && lake >= 0) h = Math.min(h, M.lerp(-0.5, h, lake / 60));
    return Math.max(h, lake < 200 ? -2 : 0.5);
  };
  function buildTerrain() {
    const x0 = -2400, x1 = 4400, z0 = -2800, z1 = 2800, cs = G.City.LAND ? 200 : 40; // all-land map: the base terrain is flat, so big cells (25x fewer triangles)
    const nx = Math.round((x1 - x0) / cs), nz = Math.round((z1 - z0) / cs);
    const H = new Float32Array((nx + 1) * (nz + 1));
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) H[j * (nx + 1) + i] = Gd.terrainH(x0 + i * cs, z0 + j * cs);
    const pos = [], colr = [];
    const cGrass = new THREE.Color('#3b5a26'), cForest = new THREE.Color('#24401c'), cDry = new THREE.Color('#6a6a3a'), cRock = new THREE.Color('#5d5852'), cSnow = new THREE.Color('#e8edf2'), cSand = new THREE.Color('#9a8a66');
    const tmp = new THREE.Color();
    const rng = new G.RNG(404);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const xa = x0 + i * cs, za = z0 + j * cs;
      const h00 = H[j * (nx + 1) + i], h10 = H[j * (nx + 1) + i + 1], h01 = H[(j + 1) * (nx + 1) + i], h11 = H[(j + 1) * (nx + 1) + i + 1];
      if (h00 < -2.5 && h10 < -2.5 && h01 < -2.5 && h11 < -2.5) continue;
      const tris = [[[xa, h00, za], [xa, h01, za + cs], [xa + cs, h10, za]], [[xa + cs, h10, za], [xa, h01, za + cs], [xa + cs, h11, za + cs]]];
      for (const t of tris) {
        const e1 = [t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]], e2 = [t[2][0] - t[0][0], t[2][1] - t[0][1], t[2][2] - t[0][2]];
        const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        const ln = Math.hypot(...n); const ny = Math.abs(n[1] / ln);
        const hy = (t[0][1] + t[1][1] + t[2][1]) / 3;
        if (hy < 1.2) tmp.copy(cSand);
        else { tmp.copy(cGrass).lerp(cForest, M.smoothstep(10, 60, hy) * 0.8).lerp(cDry, M.fbm2(t[0][0] / 300, t[0][2] / 300) * 0.5); }
        tmp.lerp(cRock, M.smoothstep(0.86, 0.66, ny));
        tmp.lerp(cSnow, M.smoothstep(260, 340, hy) * M.smoothstep(0.6, 0.8, ny));
        tmp.multiplyScalar(0.9 + rng.next() * 0.2);
        for (const p of t) { pos.push(p[0], p[1], p[2]); colr.push(tmp.r, tmp.g, tmp.b); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
    m.receiveShadow = true; m.castShadow = false;
    Gd.terrain = m;
    // tree scatter positions for vegetation
    Gd.hillTrees = [];
    const r2 = new G.RNG(808);
    for (let k = 0; k < 9000 && Gd.hillTrees.length < 2600; k++) {
      const x = r2.range(-1500, 3200), z = r2.range(-2200, 2200);
      const h = Gd.terrainH(x, z);
      if (h < 2 || h > 230) continue;
      if (x > 2600 && r2.chance(0.6)) continue;
      const dens = M.fbm2(x / 260, z / 260, 3);
      if (dens < 0.42) continue;
      Gd.hillTrees.push([x, h - 0.3, z, r2.range(0.8, 1.6), r2.chance(0.55) ? 1 : 0]);
    }
  }

  // ------------------------------------------------------------ water + planar reflection
  const Wt = { rt: null, cam: new THREE.PerspectiveCamera(), texMat: new THREE.Matrix4(), plane: new THREE.Plane(), clip: new THREE.Vector4(), q: new THREE.Vector4(), on: false };
  function buildWater(scene) {
    const mat = G.Materials.makeWater({ x: C.SHORE_X, ix: C.ISLAND.x, iz: C.ISLAND.z, ir: C.ISLAND.r });
    const geo = new THREE.PlaneGeometry(7600, 7600, 1, 1); geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat); m.position.set(1000, C.WATER_Y, 0);
    m.renderOrder = 10; m.frustumCulled = false;
    scene.add(m); Wt.mesh = m;
    Wt.box = new THREE.Box3(new THREE.Vector3(C.SHORE_X, C.WATER_Y - 1, -3000), new THREE.Vector3(C.SHORE_X + 6000, C.WATER_Y + 1, 3000));
    Wt.cam.layers.set(0);
    G.events.on('resize', () => Wt.resize()); Wt.resize();
  }
  Wt.resize = function () {
    if (Wt.rt) Wt.rt.dispose();
    const w = Math.max(2, Math.floor(G.Render.w * G.Render.pr * 0.5)), h = Math.max(2, Math.floor(G.Render.h * G.Render.pr * 0.5));
    Wt.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: true });
    G.Materials.water.uniforms.uReflTex.value = Wt.rt.texture;
  };
  const _frustum = new THREE.Frustum(), _pm = new THREE.Matrix4();
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), rotM = new THREE.Matrix4(), N = new THREE.Vector3(0, 1, 0);
  Wt.update = function (scene, camera) {
    const u = G.Materials.water.uniforms;
    const s = G.Save.settings;
    _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); _frustum.setFromProjectionMatrix(_pm);
    const camPos = v1.setFromMatrixPosition(camera.matrixWorld);
    const want = s.reflections && _frustum.intersectsBox(Wt.box) && (camPos.x > 330 || camPos.y > 45) && camPos.y > C.WATER_Y + 0.2;
    u.uHasRefl.value = want ? 1 : 0;
    if (!want) return;
    const wp = v2.set(0, C.WATER_Y, 0);
    const view = v3.subVectors(wp, camPos);
    view.reflect(N).negate().add(wp);
    rotM.extractRotation(camera.matrixWorld);
    const look = new THREE.Vector3(0, 0, -1).applyMatrix4(rotM).add(camPos);
    const target = new THREE.Vector3().subVectors(wp, look).reflect(N).negate().add(wp);
    const vc = Wt.cam;
    vc.position.copy(view); vc.up.set(0, 1, 0).applyMatrix4(rotM).reflect(N); vc.lookAt(target);
    vc.far = camera.far; vc.near = camera.near; vc.updateMatrixWorld(); vc.projectionMatrix.copy(camera.projectionMatrix);
    Wt.texMat.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    u.uTexMat.value.copy(Wt.texMat);
    Wt.plane.setFromNormalAndCoplanarPoint(N, wp).applyMatrix4(vc.matrixWorldInverse);
    const cp = Wt.clip.set(Wt.plane.normal.x, Wt.plane.normal.y, Wt.plane.normal.z, Wt.plane.constant);
    const pm = vc.projectionMatrix, e = pm.elements, q = Wt.q;
    q.x = (Math.sign(cp.x) + e[8]) / e[0]; q.y = (Math.sign(cp.y) + e[9]) / e[5]; q.z = -1; q.w = (1 + e[10]) / e[14];
    cp.multiplyScalar(2 / cp.dot(q));
    e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1 - 0.003; e[14] = cp.w;
    const r = G.Render.renderer;
    Wt.mesh.visible = false;
    const fogD = scene.fog.density; scene.fog.density = fogD * 0.9;
    r.setRenderTarget(Wt.rt); r.clear(); r.render(scene, vc);
    scene.fog.density = fogD;
    Wt.mesh.visible = true;
  };
  Gd.water = Wt;

  Gd.build = function (scene) {
    Gd.misc = new G.Geo({ fac: true });
    buildCityGround();
    if (!C.LAND) { buildIsland(); buildBridgeDeck(); buildPiers(); }
    buildTerrain();
    scene.add(Gd.terrain);
    const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; scene.add(m); return m; };
    if (!C.LAND) { add(Gd.islandGeo, G.Materials.ground); add(Gd.bridgeGeo, G.Materials.ground).castShadow = true; add(Gd.pierGeo, G.Materials.ground); }
    buildWater(scene);
    if (C.LAND && Gd.water && Gd.water.mesh) Gd.water.mesh.visible = false;
  };
  // after buildings are generated: flush chunk builders into meshes
  Gd.flush = function (scene) {
    for (const [, c] of Gd.chunks) {
      if (!c.gb.empty) { const m = new THREE.Mesh(c.gb.build(), G.Materials.ground); m.receiveShadow = true; scene.add(m); }
      if (!c.fb.empty) { const m = new THREE.Mesh(c.fb.build(), G.Materials.facade); m.castShadow = true; m.receiveShadow = true; scene.add(m); }
    }
    if (!Gd.misc.empty) { const m = new THREE.Mesh(Gd.misc.build(), G.Materials.facade); m.castShadow = true; m.receiveShadow = true; scene.add(m); }
  };
  return Gd;
})();
