// ---------------------------------------------------------------------------
// CITY LAYOUT — a compact grid of long rectangular blocks (few crossroads),
// lined edge-to-edge with buildings. Lake, bridge and island to the east.
// Base ground function, lane graph, signal timing, sidewalk loops.
// ---------------------------------------------------------------------------
G.City = (() => {
  const C = {
    BX: 150, BZ: 84, ROAD_W: 14, HR: 7, CURB: 0.15, SIDE: 3.5,
    NX: 4, NZ: 6,
    WATER_Y: -1.1, LAKE_BED: -7,
    LANES: [1.7, 5.1],
    seed: 20261130,
    ENDLESS: true, // the city streams on past the old walls (see 12a_stream.js)
    LAND: true,    // no lake/bridge/island: city and land in every direction
  };
  C.X0 = -C.NX * C.BX / 2; C.Z0 = -C.NZ * C.BZ / 2;
  C.rx = i => C.X0 + i * C.BX;
  C.rz = j => C.Z0 + j * C.BZ;
  C.XMAX = C.rx(C.NX); C.ZMAX = C.rz(C.NZ);
  C.HXI = C.BX / 2 - C.HR; C.HZI = C.BZ / 2 - C.HR;   // block half extents (incl. sidewalk)
  C.LXI = C.HXI - C.SIDE; C.LZI = C.HZI - C.SIDE;     // building lot half extents
  C.PROM_X0 = C.XMAX + C.HR;
  C.SHORE_X = C.PROM_X0 + 34;
  C.WALL_W = C.X0 - 14; C.WALL_N = C.Z0 - 14; C.WALL_S = C.ZMAX + 14;
  C.ISLAND = { x: 700, z: 0, r: 95, ringR: 44 };
  C.BRIDGE = { z: 0, x0: C.PROM_X0, xr1: 420, xr2: 560, x1: 612, deck: 12, halfW: 9 };
  C.PIER = { x0: C.SHORE_X - 2, x1: C.SHORE_X + 80, z: -150, halfW: 14 };
  C.MARINA = { x0: C.SHORE_X, x1: C.SHORE_X + 60, z0: 112, z1: 172 };
  C.JETTY = { x0: C.SHORE_X - 2, x1: C.SHORE_X + 50, z: 62, halfW: 7 };

  const DIST = {
    DOWNTOWN: { name: 'DOWNTOWN', tint: '#36e6ff' },
    LAKEFRONT: { name: 'LAKEFRONT', tint: '#6fe3ff' },
    MIDTOWN: { name: 'MIDTOWN', tint: '#9bb7ff' },
    OLDTOWN: { name: 'OLD TOWN', tint: '#ffb36b' },
    HEIGHTS: { name: 'NORTH HEIGHTS', tint: '#8dff9e' },
    PORT: { name: 'DOCKSIDE', tint: '#ffd166' },
    WATERFRONT: { name: 'THE PROMENADE', tint: '#6fe3ff' },
    ISLAND: { name: 'BEACON ISLAND', tint: '#ffe08a' },
    BRIDGE: { name: 'LAKE BRIDGE', tint: '#ffffff' },
    WESTEND: { name: 'WEST END', tint: '#ffb36b' },
    NORTHSIDE: { name: 'NORTHSIDE', tint: '#8dff9e' },
    SOUTHSIDE: { name: 'SOUTHSIDE', tint: '#ffd166' },
    FARSHORE: { name: 'EAST SIDE', tint: '#6fe3ff' },
  };
  C.DIST = DIST;
  C.districtOfBlock = function (bi, bj) {
    if (bj === C.NZ - 1 && bi >= 2) return DIST.PORT;
    if (bi === C.NX - 1) return DIST.LAKEFRONT;
    if (bi === 0) return DIST.OLDTOWN;
    if (bj === 0) return DIST.HEIGHTS;
    if (bj >= 2 && bj <= 3) return DIST.DOWNTOWN;
    return DIST.MIDTOWN;
  };
  C.outDistrict = (bi, bj) => bi >= C.NX && bj >= 0 && bj < C.NZ ? DIST.FARSHORE : bj < 0 ? DIST.NORTHSIDE : bj >= C.NZ ? DIST.SOUTHSIDE : DIST.WESTEND;
  C.extra = new Map(); // streamed blocks, 'bi,bj' -> block
  const SPECIAL = { '3,5': 'yard' };
  C.blocks = [];
  for (let bi = 0; bi < C.NX; bi++) for (let bj = 0; bj < C.NZ; bj++) {
    C.blocks.push({ bi, bj, cx: C.rx(bi) + C.BX / 2, cz: C.rz(bj) + C.BZ / 2, kind: SPECIAL[bi + ',' + bj] || 'normal', district: C.districtOfBlock(bi, bj) });
  }
  C.blockAt = function (x, z) {
    const bi = Math.floor((x - C.X0) / C.BX), bj = Math.floor((z - C.Z0) / C.BZ);
    if (bi < 0 || bj < 0 || bi >= C.NX || bj >= C.NZ) return C.extra.get(bi + ',' + bj) || null;
    return C.blocks[bi * C.NZ + bj];
  };

  C.onRoad = function (x, z) {
    if ((x > C.XMAX + C.HR && !(C.ENDLESS && C.streamCell(x, z))) || (!C.ENDLESS && (x < C.X0 - C.HR || z < C.Z0 - C.HR || z > C.ZMAX + C.HR))) return false;
    const i = Math.round((x - C.X0) / C.BX), j = Math.round((z - C.Z0) / C.BZ);
    return Math.abs(x - C.rx(i)) <= C.HR || Math.abs(z - C.rz(j)) <= C.HR;
  };

  C.onGrid = (x, z) => { const i = Math.round((x - C.X0) / C.BX), j = Math.round((z - C.Z0) / C.BZ); return Math.abs(x - C.rx(i)) <= C.HR || Math.abs(z - C.rz(j)) <= C.HR; };
  const cellAt = (x, z) => C.extra.get(Math.floor((x - C.X0) / C.BX) + ',' + Math.floor((z - C.Z0) / C.BZ));
  // the streamed block owning a point (roads on a block's edge count too)
  C.streamCell = function (x, z) {
    if (!C.extra.size) return null;
    let b = cellAt(x, z);
    if (!b && C.onGrid(x, z)) b = cellAt(x + C.HR + 0.5, z) || cellAt(x - C.HR - 0.5, z) || cellAt(x, z + C.HR + 0.5) || cellAt(x, z - C.HR - 0.5);
    return b || null;
  };
  const out = { h: 0, type: 'road' };
  C.base = function (x, z) {
    if (C.ENDLESS) {
      const b = C.streamCell(x, z);
      if (b) {
        if (C.onGrid(x, z)) { out.h = 0; out.type = 'road'; return out; }
        const lx = Math.abs(x - b.cx), lz = Math.abs(z - b.cz);
        if (b.pond && lx < b.pond.hx && lz < b.pond.hz) { out.h = -1.6; out.type = 'water'; return out; }
        out.h = C.CURB; out.type = (lx > C.LXI || lz > C.LZI) ? 'sidewalk' : 'concrete'; return out;
      }
    }
    if (!C.LAND && x > C.SHORE_X) {
      const I = C.ISLAND, d = Math.hypot(x - I.x, z - I.z);
      if (d < I.r) {
        out.h = C.CURB;
        out.type = d > I.r - 12 ? 'sand' : (Math.abs(d - I.ringR) < 7 || (Math.abs(z) < C.HR && x < I.x - I.ringR)) ? 'road' : 'grass';
        return out;
      }
      if (C.ENDLESS && G.Ground && G.Ground.lakeSD(x, z) > 0) { out.h = G.Ground.terrainH(x, z); out.type = 'grass'; return out; } // hills beside the lake
      out.h = C.LAKE_BED; out.type = 'water'; return out;
    }
    if (!C.LAND && x > C.PROM_X0) { if (C.ENDLESS && Math.abs(z) > C.WALL_S) { out.h = -0.35; out.type = 'grass'; return out; } out.h = C.CURB; out.type = 'plaza'; return out; }
    if (C.onRoad(x, z)) { out.h = 0; out.type = 'road'; return out; }
    const b = C.blockAt(x, z);
    out.h = C.CURB;
    if (!b) { out.type = 'sidewalk'; return out; }
    const lx = Math.abs(x - b.cx), lz = Math.abs(z - b.cz);
    out.type = (lx > C.LXI || lz > C.LZI) ? 'sidewalk' : (b.kind === 'yard' ? 'dirt' : 'concrete');
    return out;
  };

  C.districtAt = function (x, z, y = 0) {
    if (C.ENDLESS) { const b = C.streamCell(x, z); if (b) return b.district; }
    if (!C.LAND && x > C.SHORE_X) {
      if (Math.hypot(x - C.ISLAND.x, z - C.ISLAND.z) < C.ISLAND.r + 10) return DIST.ISLAND;
      if (Math.abs(z) < 14 && x < C.BRIDGE.x1 + 10) return DIST.BRIDGE;
      return DIST.WATERFRONT;
    }
    if (!C.LAND && x > C.PROM_X0) return (Math.abs(z) < 12 && y > 3) ? DIST.BRIDGE : DIST.WATERFRONT;
    if (C.ENDLESS && (x < C.X0 || z < C.Z0 || z > C.ZMAX)) return C.outDistrict(Math.floor((x - C.X0) / C.BX), Math.floor((z - C.Z0) / C.BZ));
    const bx = M.clamp(Math.floor((x - C.X0) / C.BX), 0, C.NX - 1), bz = M.clamp(Math.floor((z - C.Z0) / C.BZ), 0, C.NZ - 1);
    return C.districtOfBlock(bx, bz);
  };

  // ------------------------------------------------------------------ lanes
  C.nodes = [];
  const nodeId = (i, j) => i * (C.NZ + 1) + j;
  for (let i = 0; i <= C.NX; i++) for (let j = 0; j <= C.NZ; j++) C.nodes.push({ id: nodeId(i, j), i, j, x: C.rx(i), z: C.rz(j), out: [], phase: ((i * 7 + j * 11) % 32) });
  const island = { id: C.nodes.length, i: -1, j: -1, x: C.BRIDGE.x1 + 2, z: 0, out: [], island: true, phase: 0 };
  if (!C.LAND) C.nodes.push(island);
  C.edges = []; C.edgeSeq = 0;   // edge ids are a monotonic counter (path caches key on them), so edges can be pruned
  function addEdge(a, b, opts = {}) {
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    const ux = dx / len, uz = dz / len;
    const startTrim = a.island ? 0 : C.HR, endTrim = b.island ? 0 : C.HR;
    const e = { id: C.edgeSeq++, a, b, ux, uz, rx: -uz, rz: ux, len, x0: a.x + ux * startTrim, z0: a.z + uz * startTrim, L: len - startTrim - endTrim, axis: Math.abs(uz) > 0.5 ? 'NS' : 'EW', ...opts };
    a.out.push(e); C.edges.push(e); return e;
  }
  for (const n of C.nodes) {
    if (n.island) continue;
    for (const [i, j] of [[n.i + 1, n.j], [n.i - 1, n.j], [n.i, n.j + 1], [n.i, n.j - 1]]) if (i >= 0 && j >= 0 && i <= C.NX && j <= C.NZ) addEdge(n, C.nodes[nodeId(i, j)]);
  }
  const shoreNode = C.nodes[nodeId(C.NX, Math.round(-C.Z0 / C.BZ))];
  if (!C.LAND) { addEdge(shoreNode, island, { bridge: true }); addEdge(island, shoreNode, { bridge: true }); }
  for (const n of C.nodes) n.degree = n.out.length;
  C.nodeMap = new Map(); C.nodeSeq = C.nodes.length; // streamed intersections
  // drop streamed edges (and streamed nodes left with no edges); core nodes/edges are never passed in. Returns the removed edge set
  C.removeEdges = function (list) {
    const dead = new Set(list); if (!dead.size) return dead;
    C.edges = C.edges.filter(e => !dead.has(e));
    const touched = new Set(); for (const e of dead) { touched.add(e.a); touched.add(e.b); }
    for (const n of touched) { n.out = n.out.filter(e => !dead.has(e)); n.degree = n.out.length; }
    const live = new Set(); for (const e of C.edges) { live.add(e.a); live.add(e.b); }
    const gone = new Set(); for (const n of touched) if (C.nodeMap.get(n.i + ',' + n.j) === n && !live.has(n)) { C.nodeMap.delete(n.i + ',' + n.j); gone.add(n); }
    if (gone.size) C.nodes = C.nodes.filter(n => !gone.has(n));
    return dead;
  };
  C.nodeAt = (i, j) => (i >= 0 && j >= 0 && i <= C.NX && j <= C.NZ) ? C.nodes[nodeId(i, j)] : C.nodeMap.get(i + ',' + j);
  C.ensureNode = (i, j) => { let n = C.nodeAt(i, j); if (!n) { n = { id: C.nodeSeq++, i, j, x: C.rx(i), z: C.rz(j), out: [], phase: (((i * 7 + j * 11) % 32) + 32) % 32, degree: 0 }; C.nodes.push(n); C.nodeMap.set(i + ',' + j, n); } return n; };
  C.addEdge = (a, b) => { const e = addEdge(a, b); a.degree = a.out.length; b.degree = b.out.length; return e; };

  C.lanePoint = function (e, s, lane, outV) {
    const off = C.LANES[lane];
    outV.x = e.x0 + e.ux * s + e.rx * off; outV.z = e.z0 + e.uz * s + e.rz * off;
    return outV;
  };
  C.signal = function (node, axis, t) {
    if (node.island || node.degree <= 2) return 'G';
    const c = (t + node.phase) % 32;
    if (axis === 'NS') return c < 12 ? 'G' : c < 15 ? 'Y' : 'R';
    return c >= 16 && c < 28 ? 'G' : c >= 28 && c < 31 ? 'Y' : 'R';
  };
  C.turnPath = function (e, li, f, lo) {
    const p0 = C.lanePoint(e, e.L, li, { x: 0, z: 0 });
    const p2 = C.lanePoint(f, 0, lo, { x: 0, z: 0 });
    if (e.b.island) {
      const I = C.ISLAND, pts = [p0];
      const R = I.ringR + (lo === 0 ? -1.8 : 1.8);
      const a0 = Math.PI - 0.22, a1 = -Math.PI + 0.22;
      for (let k = 0; k <= 24; k++) { const a = a0 + (a1 - a0) * (k / 24); pts.push({ x: I.x + Math.cos(a) * R, z: I.z + Math.sin(a) * R }); }
      pts.push(p2);
      return polyPath(pts);
    }
    if (e.ux * f.ux + e.uz * f.uz > 0.9) return polyPath([p0, p2]);
    const alongX = Math.abs(e.ux) > 0.5;
    const cx = alongX ? p2.x : p0.x, cz = alongX ? p0.z : p2.z;
    const pts = [];
    for (let k = 0; k <= 10; k++) { const t = k / 10, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t; pts.push({ x: a * p0.x + b * cx + c * p2.x, z: a * p0.z + b * cz + c * p2.z }); }
    return polyPath(pts);
  };
  function polyPath(pts) {
    const seg = []; let L = 0;
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); seg.push(l); L += l; }
    return { pts, seg, L };
  }
  C.pathPoint = function (p, s, outV) {
    if (s <= 0) { outV.x = p.pts[0].x; outV.z = p.pts[0].z; outV.dx = p.pts[1].x - p.pts[0].x; outV.dz = p.pts[1].z - p.pts[0].z; return outV; }
    let i = 0;
    while (i < p.seg.length - 1 && s > p.seg[i]) { s -= p.seg[i]; i++; }
    const a = p.pts[i], b = p.pts[i + 1], t = M.clamp01(s / (p.seg[i] || 1));
    outV.x = a.x + (b.x - a.x) * t; outV.z = a.z + (b.z - a.z) * t; outV.dx = b.x - a.x; outV.dz = b.z - a.z;
    return outV;
  };
  C.nearestLane = function (x, z) {
    let best = null, bd = 1e18; const p = { x: 0, z: 0 };
    for (const e of C.edges) {
      const t = M.clamp((x - e.x0) * e.ux + (z - e.z0) * e.uz, 4, e.L - 4);
      C.lanePoint(e, t, 1, p);
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bd) { bd = d; best = { x: p.x, z: p.z, heading: Math.atan2(e.ux, e.uz), edge: e, s: t }; }
    }
    return best;
  };
  C.nearestNode = function (x, z) {
    let best = null, bd = 1e18;
    for (const n of C.nodes) { if (n.island) continue; const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; best = n; } }
    return best;
  };
  // BFS over the road graph: list of nodes from a to b
  C.route = function (a, b) {
    if (a === b) return [a];
    const prev = new Map([[a, null]]), q = [a];
    while (q.length) {
      const n = q.shift();
      for (const e of n.out) { if (prev.has(e.b)) continue; prev.set(e.b, n); if (e.b === b) { const path = [b]; let c = n; while (c) { path.unshift(c); c = prev.get(c); } return path; } q.push(e.b); }
    }
    return [a, b];
  };

  // sidewalk loop around a block (rectangle inset from the curb)
  C.pedLoop = function (b, inset) {
    const hx = C.HXI - inset, hz = C.HZI - inset;
    return [{ x: b.cx - hx, z: b.cz - hz }, { x: b.cx + hx, z: b.cz - hz }, { x: b.cx + hx, z: b.cz + hz }, { x: b.cx - hx, z: b.cz + hz }];
  };
  return C;
})();
G.World.baseFn = G.City.base;
