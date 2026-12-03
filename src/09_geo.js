// ---------------------------------------------------------------------------
// GEO — a small mesh builder that emits merged, flat-shaded geometry with the
// attributes the custom shaders need (facade params, ground params, vertex
// colours). Static city content is merged per chunk for few draw calls.
// ---------------------------------------------------------------------------
G.Geo = class GeoBuilder {
  constructor(opts = {}) {
    this.fac = !!opts.fac; this.gr = !!opts.gr; this.uvs = opts.uv !== false;
    this.p = []; this.n = []; this.uv = []; this.c = []; this.f = []; this.f2 = []; this.g = []; this.idx = []; this.vc = 0;
    this.b = { r: 1, g: 1, b: 1, f: [0, 3, 3.6, 0], f2: [0, 0, 0.3, 0], gr: [0, 0, 0, 0] };
  }
  color(c, k = 1) { if (typeof c === 'string' || typeof c === 'number') c = new THREE.Color(c); this.b.r = c.r * k; this.b.g = c.g * k; this.b.b = c.b * k; return this; }
  rgb(r, g, b) { this.b.r = r; this.b.g = g; this.b.b = b; return this; }
  facade(style, winW = 3, floorH = 3.6, seed = 0, groundH = 0, tint = 0, density = 0.35, accent = 0) {
    this.b.f = [style, winW, floorH, seed]; this.b.f2 = [groundH, tint, density, accent]; return this;
  }
  style(s) { this.b.f = [s, this.b.f[1], this.b.f[2], this.b.f[3]]; return this; }
  v(x, y, z, nx, ny, nz, u = 0, v = 0) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz);
    if (this.uvs) this.uv.push(u, v);
    this.c.push(this.b.r, this.b.g, this.b.b);
    if (this.fac) { this.f.push(...this.b.f); this.f2.push(...this.b.f2); }
    if (this.gr) this.g.push(...this.b.gr);
    return this.vc++;
  }
  // quad a,b,c,d (each [x,y,z]) with explicit normal; winding fixed to match normal
  quad(a, b, c, d, n, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) {
    const i0 = this.v(a[0], a[1], a[2], n[0], n[1], n[2], uv[0][0], uv[0][1]);
    const i1 = this.v(b[0], b[1], b[2], n[0], n[1], n[2], uv[1][0], uv[1][1]);
    const i2 = this.v(c[0], c[1], c[2], n[0], n[1], n[2], uv[2][0], uv[2][1]);
    const i3 = this.v(d[0], d[1], d[2], n[0], n[1], n[2], uv[3][0], uv[3][1]);
    const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2], e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
    const fx = e1y * e2z - e1z * e2y, fy = e1z * e2x - e1x * e2z, fz = e1x * e2y - e1y * e2x;
    if (fx * n[0] + fy * n[1] + fz * n[2] >= 0) this.idx.push(i0, i1, i2, i0, i2, i3);
    else this.idx.push(i0, i2, i1, i0, i3, i2);
  }
  tri(a, b, c, n, uv = [[0, 0], [1, 0], [0, 1]]) {
    if (!n) { const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...n) || 1; n = n.map(q => q / l); }
    const i0 = this.v(a[0], a[1], a[2], n[0], n[1], n[2], uv[0][0], uv[0][1]);
    const i1 = this.v(b[0], b[1], b[2], n[0], n[1], n[2], uv[1][0], uv[1][1]);
    const i2 = this.v(c[0], c[1], c[2], n[0], n[1], n[2], uv[2][0], uv[2][1]);
    const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2], e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
    const fx = e1y * e2z - e1z * e2y, fy = e1z * e2x - e1x * e2z, fz = e1x * e2y - e1y * e2x;
    if (fx * n[0] + fy * n[1] + fz * n[2] >= 0) this.idx.push(i0, i1, i2); else this.idx.push(i0, i2, i1);
  }
  // convex polygon fan with a normal hint
  poly(pts, n, uvFn) {
    const ids = pts.map(p => { const uv = uvFn ? uvFn(p) : [p[0], p[2]]; return this.v(p[0], p[1], p[2], n[0], n[1], n[2], uv[0], uv[1]); });
    const a = pts[0], b = pts[1], c = pts[2];
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const f = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const flip = f[0] * n[0] + f[1] * n[1] + f[2] * n[2] < 0;
    for (let i = 1; i < ids.length - 1; i++) flip ? this.idx.push(ids[0], ids[i + 1], ids[i]) : this.idx.push(ids[0], ids[i], ids[i + 1]);
  }

  // Ring of wall quads around a closed footprint (array of [x,z]), uv = metres along / up.
  walls(foot, y0, y1, opts = {}) {
    const base = opts.uvBaseY != null ? opts.uvBaseY : y0;
    let cx = 0, cz = 0; for (const p of foot) { cx += p[0]; cz += p[1]; } cx /= foot.length; cz /= foot.length;
    const topFoot = opts.topFoot || foot;
    let u = opts.u0 || 0;
    for (let i = 0; i < foot.length; i++) {
      const a = foot[i], b = foot[(i + 1) % foot.length], at = topFoot[i], bt = topFoot[(i + 1) % foot.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let nx = -(b[1] - a[1]), nz = b[0] - a[0]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      const mx = (a[0] + b[0]) / 2 - cx, mz = (a[1] + b[1]) / 2 - cz;
      if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz; }
      // slanted walls (taper): tilt the normal
      const dxT = ((at[0] + bt[0]) - (a[0] + b[0])) / 2, dzT = ((at[1] + bt[1]) - (a[1] + b[1])) / 2;
      const inward = -(dxT * nx + dzT * nz), hgt = y1 - y0;
      let ny = inward / Math.max(hgt, 1e-3); const ln = Math.hypot(nx, ny, nz);
      this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [bt[0], y1, bt[1]], [at[0], y1, at[1]], [nx / ln, ny / ln, nz / ln],
        [[u, y0 - base], [u + len, y0 - base], [u + len, y1 - base], [u, y1 - base]]);
      u += len;
      if (opts.snap) u = Math.ceil(u / opts.snap) * opts.snap;
    }
  }
  cap(foot, y, up = true) { this.poly(foot.map(p => [p[0], y, p[1]]), up ? [0, 1, 0] : [0, -1, 0]); }

  static rect(cx, cz, w, d, rot = 0) {
    const c = Math.cos(rot), s = Math.sin(rot), hw = w / 2, hd = d / 2;
    return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([lx, lz]) => [cx + lx * c + lz * s, cz - lx * s + lz * c]);
  }
  static ngon(cx, cz, r, sides, rot = 0) {
    const out = []; for (let i = 0; i < sides; i++) { const a = rot + (i / sides) * TAU; out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } return out;
  }
  // Box with facade walls; roof drawn with style 0 using roofColor
  box(cx, y0, cz, w, h, d, rot = 0, o = {}) {
    const foot = GeoBuilder.rect(cx, cz, w, d, rot);
    if (o.walls !== false) this.walls(foot, y0, y0 + h, o);
    if (o.top !== false) this._roof(foot, y0 + h, o);
    if (o.bottom) this.cap(foot, y0, false);
  }
  prism(cx, cz, r, sides, y0, y1, rot = 0, o = {}) {
    const foot = GeoBuilder.ngon(cx, cz, r, sides, rot);
    const top = o.taper ? GeoBuilder.ngon(cx, cz, r * o.taper, sides, rot) : foot;
    this.walls(foot, y0, y1, Object.assign({}, o, { topFoot: top }));
    if (o.top !== false) this._roof(top, y1, o);
    if (o.bottom) this.cap(foot, y0, false);
  }
  _roof(foot, y, o) {
    const savedF = this.b.f.slice(), sr = this.b.r, sg = this.b.g, sb = this.b.b;
    if (this.fac) this.b.f = [o.roofStyle || 0, 3, 3, this.b.f[3]];
    if (o.roofColor) this.color(o.roofColor);
    this.cap(foot, y, true);
    this.b.f = savedF; this.b.r = sr; this.b.g = sg; this.b.b = sb;
  }
  cone(cx, y0, cz, r, h, sides = 8, rot = 0) {
    const foot = GeoBuilder.ngon(cx, cz, r, sides, rot);
    for (let i = 0; i < sides; i++) { const a = foot[i], b = foot[(i + 1) % sides]; this.tri([a[0], y0, a[1]], [b[0], y0, b[1]], [cx, y0 + h, cz]); }
  }
  // oriented beam between two points (square section)
  beam(a, b, t, t2 = t) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d); if (L < 1e-4) return;
    const f = d.map(x => x / L);
    let up = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let r = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]]; const lr = Math.hypot(...r); r = r.map(x => x / lr);
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const P = (p, sx, sy) => [p[0] + r[0] * sx + u[0] * sy, p[1] + r[1] * sx + u[1] * sy, p[2] + r[2] * sx + u[2] * sy];
    const h = t / 2, h2 = t2 / 2;
    const ca = [P(a, -h, -h2), P(a, h, -h2), P(a, h, h2), P(a, -h, h2)], cb = [P(b, -h, -h2), P(b, h, -h2), P(b, h, h2), P(b, -h, h2)];
    const ns = [[-u[0], -u[1], -u[2]], r, u, [-r[0], -r[1], -r[2]]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(ca[i], ca[j], cb[j], cb[i], ns[i]); }
    this.quad(ca[0], ca[3], ca[2], ca[1], [-f[0], -f[1], -f[2]]); this.quad(cb[0], cb[1], cb[2], cb[3], f);
  }
  // simple axis box with given rotation about Y (no facade semantics) — for props
  cube(cx, cy, cz, w, h, d, rot = 0) {
    const foot = GeoBuilder.rect(cx, cz, w, d, rot);
    this.walls(foot, cy - h / 2, cy + h / 2); this.cap(foot, cy + h / 2, true); this.cap(foot, cy - h / 2, false);
  }
  cyl(cx, cy0, cz, r, h, sides = 10, smooth = true, rTop = r) {
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * TAU, a1 = ((i + 1) / sides) * TAU;
      const p = (a, rr, y) => [cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr];
      if (smooth) {
        const n0 = [Math.cos(a0), (r - rTop) / h, Math.sin(a0)], n1 = [Math.cos(a1), (r - rTop) / h, Math.sin(a1)];
        const i0 = this.v(...p(a0, r, cy0), ...n0), i1 = this.v(...p(a1, r, cy0), ...n1), i2 = this.v(...p(a1, rTop, cy0 + h), ...n1), i3 = this.v(...p(a0, rTop, cy0 + h), ...n0);
        this.idx.push(i0, i2, i1, i0, i3, i2);
      } else {
        const am = (a0 + a1) / 2; this.quad(p(a0, r, cy0), p(a1, r, cy0), p(a1, rTop, cy0 + h), p(a0, rTop, cy0 + h), [Math.cos(am), 0, Math.sin(am)]);
      }
    }
    this.poly(Array.from({ length: sides }, (_, i) => { const a = (i / sides) * TAU; return [cx + Math.cos(a) * rTop, cy0 + h, cz + Math.sin(a) * rTop]; }), [0, 1, 0]);
  }
  sphere(cx, cy, cz, r, ws = 8, hs = 6, sy = 1) {
    const ring = (j) => { const t = j / hs, ph = t * Math.PI; return [Math.sin(ph), Math.cos(ph)]; };
    for (let j = 0; j < hs; j++) for (let i = 0; i < ws; i++) {
      const [s0, c0] = ring(j), [s1, c1] = ring(j + 1), a0 = (i / ws) * TAU, a1 = ((i + 1) / ws) * TAU;
      const P = (s, c, a) => [cx + Math.cos(a) * s * r, cy + c * r * sy, cz + Math.sin(a) * s * r];
      const A = P(s0, c0, a0), B = P(s0, c0, a1), Cc = P(s1, c1, a1), D = P(s1, c1, a0);
      const mid = [(A[0] + Cc[0]) / 2 - cx, (A[1] + Cc[1]) / 2 - cy, (A[2] + Cc[2]) / 2 - cz]; const l = Math.hypot(...mid) || 1;
      const n = mid.map(q => q / l);
      if (j === 0) this.tri(A, Cc, D, n); else if (j === hs - 1) this.tri(A, B, Cc, n); else this.quad(A, B, Cc, D, n);
    }
  }
  // Append an existing BufferGeometry (positions/normals; optional colour override)
  merge(geo, matrix, color) {
    const pos = geo.attributes.position, nor = geo.attributes.normal, col = geo.attributes.color, uv = geo.attributes.uv;
    const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(matrix);
    const base = this.vc;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(matrix); n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
      if (color) this.color(color); else if (col) this.rgb(col.getX(i), col.getY(i), col.getZ(i));
      this.v(v.x, v.y, v.z, n.x, n.y, n.z, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) this.idx.push(base + geo.index.getX(i));
    else for (let i = 0; i < pos.count; i++) this.idx.push(base + i);
  }
  get empty() { return this.vc === 0; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    if (this.uvs) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.fac) { g.setAttribute('aFac', new THREE.Float32BufferAttribute(this.f, 4)); g.setAttribute('aFac2', new THREE.Float32BufferAttribute(this.f2, 4)); }
    if (this.gr) g.setAttribute('aGr', new THREE.Float32BufferAttribute(this.g, 4));
    g.setIndex(this.vc > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
};
