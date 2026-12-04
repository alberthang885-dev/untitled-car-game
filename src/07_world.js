// ---------------------------------------------------------------------------
// WORLD PHYSICS — static solids in a spatial hash. Solids are both walls and
// floors: anything whose top is within step height of a body becomes ground
// (rooftops, ramps, the bridge deck), anything taller blocks it.
//   box  : oriented footprint, flat top
//   ramp : oriented footprint, top rises from hA (local -z) to hB (local +z)
//   cyl  : circle footprint, flat top
// ---------------------------------------------------------------------------
G.World = (() => {
  const W = {
    CELL: 24, grid: new Map(), solids: [], stamp: 1,
    STEP: 0.55, baseFn: null,
    lastType: 'road', lastSmooth: false, lastSolid: null,
  };
  const key = (ix, iz) => (ix + 2048) * 8192 + (iz + 2048);

  W.add = function (s) {
    s.kind = s.kind || 'box';
    s.y0 = s.y0 != null ? s.y0 : 0;
    if (s.kind === 'cyl') { s.ext = s.r; }
    else {
      s.rot = s.rot || 0; s.c = Math.cos(s.rot); s.s = Math.sin(s.rot);
      s.ext = Math.abs(s.hx * s.c) + Math.abs(s.hz * s.s); // half AABB x
      s.extZ = Math.abs(s.hx * s.s) + Math.abs(s.hz * s.c);
      if (s.kind === 'ramp') { s.y1 = Math.max(s.hA, s.hB); s.smooth = true; s.curve = s.curve || 1; }
    }
    const ex = s.ext, ez = s.kind === 'cyl' ? s.r : s.extZ;
    const x0 = Math.floor((s.cx - ex) / W.CELL), x1 = Math.floor((s.cx + ex) / W.CELL);
    const z0 = Math.floor((s.cz - ez) / W.CELL), z1 = Math.floor((s.cz + ez) / W.CELL);
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
      const k = key(ix, iz); let a = W.grid.get(k); if (!a) W.grid.set(k, (a = [])); a.push(s);
    }
    s.surf = s.surf || 'concrete';
    s._stamp = 0;
    W.solids.push(s);
    return s;
  };

  W.removeMany = function (list) {
    if (!list || !list.length) return;
    const rm = new Set(list);
    for (const s of list) {
      const ex = s.ext, ez = s.kind === 'cyl' ? s.r : s.extZ;
      const x0 = Math.floor((s.cx - ex) / W.CELL), x1 = Math.floor((s.cx + ex) / W.CELL), z0 = Math.floor((s.cz - ez) / W.CELL), z1 = Math.floor((s.cz + ez) / W.CELL);
      for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) { const a = W.grid.get(key(ix, iz)); if (!a) continue; const i = a.indexOf(s); if (i >= 0) a.splice(i, 1); if (!a.length) W.grid.delete(key(ix, iz)); }
    }
    W.solids = W.solids.filter(s => !rm.has(s));
  };
  const tmp = [];
  W.query = function (x, z, r, out = tmp) {
    out.length = 0; const st = ++W.stamp;
    const x0 = Math.floor((x - r) / W.CELL), x1 = Math.floor((x + r) / W.CELL);
    const z0 = Math.floor((z - r) / W.CELL), z1 = Math.floor((z + r) / W.CELL);
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
      const a = W.grid.get(key(ix, iz)); if (!a) continue;
      for (const s of a) if (s._stamp !== st) { s._stamp = st; out.push(s); }
    }
    return out;
  };

  function local(s, x, z) { const dx = x - s.cx, dz = z - s.cz; return [dx * s.c - dz * s.s, dx * s.s + dz * s.c]; }
  W.contains = function (s, x, z, pad = 0) {
    if (s.kind === 'cyl') { const dx = x - s.cx, dz = z - s.cz; return dx * dx + dz * dz <= (s.r + pad) * (s.r + pad); }
    const [lx, lz] = local(s, x, z); return Math.abs(lx) <= s.hx + pad && Math.abs(lz) <= s.hz + pad;
  };
  W.topAt = function (s, x, z) {
    if (s.kind !== 'ramp') return s.y1;
    const [, lz] = local(s, x, z);
    let t = M.clamp01((lz + s.hz) / (2 * s.hz));
    if (s.curve !== 1) t = Math.pow(t, s.curve);
    return s.hA + (s.hB - s.hA) * t;
  };

  const q2 = [];
  // Highest walkable surface at (x,z) not more than STEP above yRef.
  W.groundHeight = function (x, z, yRef, step = W.STEP) {
    const b = W.baseFn(x, z);
    let best = b.h; W.lastType = b.type; W.lastSmooth = false; W.lastSolid = null;
    const list = W.query(x, z, 0, q2);
    for (const s of list) {
      if (!W.contains(s, x, z)) continue;
      const t = W.topAt(s, x, z);
      if (t <= yRef + step && t > best) { best = t; W.lastType = s.surf; W.lastSmooth = !!s.smooth; W.lastSolid = s; }
    }
    return best;
  };

  // ---- OBB vs solids (2D SAT + vertical range) ----
  const cand = [];
  const contact = { nx: 0, nz: 0, depth: 0, px: 0, pz: 0, solid: null };
  // body: {x, z, y, heading, hw, hl, h}; returns array of contacts (reused objects), mutates body.x/z
  const contacts = []; for (let i = 0; i < 8; i++) contacts.push({ nx: 0, nz: 0, depth: 0, px: 0, pz: 0, solid: null });
  W.collideBody = function (b, ignoreLow = true) {
    let n = 0;
    const list = W.query(b.x, b.z, Math.max(b.hw, b.hl) + 1, cand);
    for (let iter = 0; iter < 2; iter++) {
      for (const s of list) {
        if (s.noCollide) continue;
        if (s.y0 > b.y + (b.h || 1.4)) continue;
        let res = s.kind === 'cyl' ? obbCircle(b, s) : obbObb(b, s);
        if (!res) continue;
        // vertical: is the solid's top at the contact high enough to be a wall?
        // ramps: judge by the height under the body itself, so driving up one (even a narrow one) is never a wall
        const top = s.kind === 'ramp' ? W.topAt(s, b.x, b.z) : W.topAt(s, contact.px, contact.pz);
        if (top <= b.y + (ignoreLow ? W.STEP : 0.05)) continue;
        b.x += contact.nx * contact.depth; b.z += contact.nz * contact.depth;
        if (n < contacts.length) { const c = contacts[n++]; c.nx = contact.nx; c.nz = contact.nz; c.depth = contact.depth; c.px = contact.px; c.pz = contact.pz; c.solid = s; }
      }
    }
    contacts.count = n;
    return contacts;
  };

  function obbObb(b, s) {
    const ca = Math.cos(b.heading), sa = Math.sin(b.heading);
    // body axes: ax = (cos,-sin), az = (sin,cos)
    const A = [[ca, -sa], [sa, ca]], hA = [b.hw, b.hl];
    const B = [[s.c, -s.s], [s.s, s.c]], hB = [s.hx, s.hz];
    const dx = s.cx - b.x, dz = s.cz - b.z;
    let minO = 1e9, nx = 0, nz = 0;
    const axes = [A[0], A[1], B[0], B[1]];
    for (const a of axes) {
      const rA = hA[0] * Math.abs(A[0][0] * a[0] + A[0][1] * a[1]) + hA[1] * Math.abs(A[1][0] * a[0] + A[1][1] * a[1]);
      const rB = hB[0] * Math.abs(B[0][0] * a[0] + B[0][1] * a[1]) + hB[1] * Math.abs(B[1][0] * a[0] + B[1][1] * a[1]);
      const d = dx * a[0] + dz * a[1];
      const o = rA + rB - Math.abs(d);
      if (o <= 0) return false;
      if (o < minO) { minO = o; const sg = d > 0 ? -1 : 1; nx = a[0] * sg; nz = a[1] * sg; }
    }
    contact.nx = nx; contact.nz = nz; contact.depth = minO;
    // contact point: body center pushed toward the solid along -n by body extent on n
    const ext = hA[0] * Math.abs(A[0][0] * nx + A[0][1] * nz) + hA[1] * Math.abs(A[1][0] * nx + A[1][1] * nz);
    contact.px = b.x - nx * (ext - minO * 0.5); contact.pz = b.z - nz * (ext - minO * 0.5);
    return true;
  }
  function obbCircle(b, s) {
    const ca = Math.cos(b.heading), sa = Math.sin(b.heading);
    const dx = s.cx - b.x, dz = s.cz - b.z;
    const lx = dx * ca - dz * sa, lz = dx * sa + dz * ca; // circle center in body local
    const qx = M.clamp(lx, -b.hw, b.hw), qz = M.clamp(lz, -b.hl, b.hl);
    let ex = lx - qx, ez = lz - qz, d2 = ex * ex + ez * ez;
    let nlx, nlz, depth;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2); if (d >= s.r) return false;
      nlx = -ex / d; nlz = -ez / d; depth = s.r - d;
    } else { // center inside box: push along least penetration
      const px = b.hw - Math.abs(lx), pz = b.hl - Math.abs(lz);
      if (px < pz) { nlx = -Math.sign(lx) || 1; nlz = 0; depth = px + s.r; } else { nlx = 0; nlz = -Math.sign(lz) || 1; depth = pz + s.r; }
    }
    // back to world: local x axis (ca,-sa), local z axis (sa,ca)
    contact.nx = nlx * ca + nlz * sa; contact.nz = -nlx * sa + nlz * ca; contact.depth = depth;
    contact.px = s.cx + contact.nx * s.r; contact.pz = s.cz + contact.nz * s.r;
    return true;
  }

  // First blocked fraction along a segment (camera occlusion). Only tall solids.
  const qs = [];
  W.segmentHit = function (ax, ay, az, bx, by, bz, minTop = 3) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dz) + 1e-6;
    const steps = Math.ceil(len / 0.8);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, x = ax + dx * t, y = ay + dy * t, z = az + dz * t;
      const list = W.query(x, z, 0, qs);
      for (const s of list) {
        if (s.noCamera || s.y1 < minTop) continue;
        if (y < s.y0 || y > W.topAt(s, x, z) + 0.3) continue;
        if (W.contains(s, x, z, 0.35)) return (i - 1) / steps;
      }
    }
    return 1;
  };
  return W;
})();
