// ---------------------------------------------------------------------------
// MEGACITY (Zone: Purple only) — every block is a canyon wall of tall row
// buildings with one unique megastructure rising out of it (monolith,
// ziggurat, twin towers with a skybridge, a twisted stack, a cantilever),
// and bridges span the streets overhead. Everything is built from boxes so
// it can be driven on (wall-ride, 24g). Heights stop at 35 m: the upside-down
// city hangs down to 41 m, so looking up you see towers, not sky.
// Anything close to a skyway is cut down below its deck (capAt).
// ---------------------------------------------------------------------------
G.Mega = (() => {
  const MG = { on: G.MAP === 'purple' };
  if (!MG.on) return MG;
  const C = G.City, TOP = 35;
  MG.TOP = TOP;
  MG.opt = o => Object.assign({}, o, { hMin: Math.max(14, o.hMin + 8), hMax: Math.min(32, o.hMax + 14), styles: [1, 7, 2, 5, 1] });

  // ---- keep buildings out of the skyways: clamp every box, prism, wall strip and solid below the deck
  const cap = (x, z, w, d, rot) => G.AntiGrav.capAt ? G.AntiGrav.capAt(x, z, w, d, rot) : Infinity;
  const GP = G.Geo.prototype, box0 = GP.box, prism0 = GP.prism, quad0 = GP.quad;
  GP.box = function (cx, y0, cz, w, h, d, rot = 0, o = {}) {
    const c = cap(cx, cz, w, d, rot); if (y0 >= c - 0.2) return; if (y0 + h > c) { h = c - y0; o = Object.assign({}, o, { roofColor: o.roofColor || '#2a2633' }); }
    return box0.call(this, cx, y0, cz, w, h, d, rot, o);
  };
  GP.prism = function (cx, cz, r, sides, y0, y1, rot = 0, o = {}) {
    const c = cap(cx, cz, 2 * r, 2 * r, 0); if (y0 >= c - 0.2) return; return prism0.call(this, cx, cz, r, sides, y0, Math.min(y1, c), rot, o);
  };
  GP.quad = function (a, b, c, d, n, uv) {
    const mx = (a[0] + c[0]) / 2, mz = (a[2] + c[2]) / 2, top = Math.max(a[1], b[1], c[1], d[1]);
    if (top > cap(mx, mz, 0.5, 0.5, 0)) return; return quad0.call(this, a, b, c, d, n, uv);
  };
  const W = G.World, add0 = W.add;
  W.add = function (s) {
    if (s.kind === 'box' || s.kind === 'cyl') {
      const c = s.kind === 'cyl' ? cap(s.cx, s.cz, 2 * s.r, 2 * s.r, 0) : cap(s.cx, s.cz, 2 * s.hx, 2 * s.hz, s.rot || 0);
      if ((s.y0 || 0) >= c - 0.2) { s.ext = 0; s.extZ = 0; s.r = s.r || 0; s.dropped = true; return s; } // never registered
      if (s.y1 > c) s.y1 = c;
    }
    return add0.call(W, s);
  };

  // ---- building pieces
  const PAL = ['#2a2438', '#1f2a3a', '#33283f', '#262633', '#3a2f4a', '#1c2030'];
  function look(fb, rng, style) {
    fb.facade(style != null ? style : rng.pick([1, 7, 2, 5]), rng.pick([2.4, 2.8, 3.2]), rng.pick([3.4, 3.8, 4.2]), rng.range(0, 97), 0, rng.int(0, 5), rng.range(0.35, 0.7), rng.int(0, 3));
    fb.color(rng.pick(PAL));
  }
  function piece(ctx, rng, cx, cz, w, d, rot, y0, y1, o = {}) {
    if (y1 - y0 < 1) return;
    const fb = ctx.fb; if (!o.keepLook) look(fb, rng, o.style);
    fb.box(cx, y0, cz, w, y1 - y0, d, rot, { uvBaseY: 0.15, roofColor: '#2a2633', bottom: y0 > 0.5 });
    W.add({ kind: 'box', cx, cz, hx: w / 2, hz: d / 2, rot, y0, y1, surf: 'roof', mega: true });
  }
  function band(ctx, cx, y, cz, w, d, rot, accent) { // glowing ring round a piece
    const fb = ctx.fb, sf = fb.b.f.slice(), s2 = fb.b.f2.slice();
    fb.b.f = [9, 3, 3, sf[3]]; fb.b.f2 = [0, 0, 0, accent]; fb.color('#111'); fb.box(cx, y, cz, w + 0.3, 0.7, d + 0.3, rot, { top: false });
    fb.b.f = sf; fb.b.f2 = s2;
  }
  const LX = () => C.LXI, LZ = () => C.LZI;

  const SHAPES = {
    monolith(ctx, b, rng) {
      const w = rng.range(30, 52), d = rng.range(30, 2 * LZ() - 2), cx = b.cx + rng.range(-1, 1) * (LX() - w / 2 - 2), H = rng.range(30, TOP), acc = rng.int(0, 3);
      piece(ctx, rng, cx, b.cz, w, d, 0, 0.15, H);
      for (let y = 10; y < H - 2; y += rng.pick([7, 9, 11])) band(ctx, cx, y, b.cz, w, d, 0, acc);
      band(ctx, cx, H - 0.7, b.cz, w, d, 0, acc);
    },
    ziggurat(ctx, b, rng) {
      const cx = b.cx + rng.range(-20, 20), acc = rng.int(0, 3); let w = rng.range(48, 60), d = 2 * LZ() - 4, y = 0.15;
      const tiers = rng.int(3, 4), th = (rng.range(31, TOP) - y) / tiers;
      for (let i = 0; i < tiers; i++) { piece(ctx, rng, cx, b.cz, w, d, 0, y, y + th); band(ctx, cx, y + th - 0.7, b.cz, w, d, 0, acc); y += th; w *= 0.72; d *= 0.74; }
    },
    twins(ctx, b, rng) {
      const gap = rng.range(18, 30), cx = b.cx + rng.range(-14, 14), w = rng.range(14, 20), d = rng.range(18, 2 * LZ() - 6), acc = rng.int(0, 3);
      const H1 = rng.range(29, TOP), H2 = rng.range(29, TOP);
      piece(ctx, rng, cx - gap / 2 - w / 2, b.cz, w, d, 0, 0.15, H1); band(ctx, cx - gap / 2 - w / 2, H1 - 0.7, b.cz, w, d, 0, acc);
      piece(ctx, rng, cx + gap / 2 + w / 2, b.cz, w, d, 0, 0.15, H2); band(ctx, cx + gap / 2 + w / 2, H2 - 0.7, b.cz, w, d, 0, acc);
      for (const by of rng.chance(0.5) ? [rng.range(17, 21)] : [rng.range(13, 16), rng.range(22, 25)]) { // skybridge(s): elevated, so you can drive the underside
        piece(ctx, rng, cx, b.cz + rng.range(-4, 4), gap + 2, rng.range(7, 10), 0, by, by + 3.2, { style: 1 }); band(ctx, cx, by + 1.2, b.cz, gap + 2, 8, 0, acc);
      }
    },
    stack(ctx, b, rng) { // jenga: boxes stacked out of line, each one twisted a little further
      let cx = b.cx + rng.range(-20, 20), cz = b.cz, y = 0.15, rot = 0; const acc = rng.int(0, 3), turn = rng.range(0.12, 0.3) * (rng.chance(0.5) ? 1 : -1);
      piece(ctx, rng, cx, cz, 34, 2 * LZ() - 6, 0, y, (y = rng.range(10, 14)));
      while (y < TOP - 4) {
        const h = rng.range(5, 8), w = rng.range(20, 30), d = rng.range(16, 24), y1 = Math.min(TOP, y + h);
        rot += turn; const ox = cx + rng.range(-5, 5), oz = cz + rng.range(-4, 4);
        piece(ctx, rng, ox, oz, w, d, rot, y, y1); band(ctx, ox, y1 - 0.7, oz, w, d, rot, acc); y = y1;
      }
    },
    cantilever(ctx, b, rng) { // a core with a long slab on top hanging out over the cross street
      const sd = rng.chance(0.5) ? 1 : -1, cx = b.cx + sd * (LX() - 14), acc = rng.int(0, 3), H = rng.range(22, 27), L = rng.range(46, 60);
      piece(ctx, rng, cx, b.cz, 20, 22, 0, 0.15, H); band(ctx, cx, H - 0.7, b.cz, 20, 22, 0, acc);
      const sx = cx + sd * (L / 2 - 14);
      piece(ctx, rng, sx, b.cz, L, 18, 0, H, Math.min(TOP, H + rng.range(7, 10)), { style: 7 }); band(ctx, sx, H + 2, b.cz, L, 18, 0, acc);
    },
  };
  const KINDS = Object.keys(SHAPES);
  // bridges over the streets between this block and its neighbours (east / south)
  function bridges(ctx, b, rng) {
    const acc = rng.int(0, 3);
    if (rng.chance(0.55)) { // across the z-road to the south
      const x = b.cx + rng.range(-LX() + 10, LX() - 10), y0 = rng.range(16, 26), z0 = b.cz + LZ() - 8, z1 = b.cz + LZ() + 21 + 8;
      piece(ctx, rng, x, (z0 + z1) / 2, rng.range(8, 14), z1 - z0, 0, y0, y0 + rng.range(3, 6), { style: 1 }); band(ctx, x, y0 + 1, (z0 + z1) / 2, 10, z1 - z0, 0, acc);
    }
    if (rng.chance(0.45)) { // across the x-road to the east
      const z = b.cz + rng.range(-LZ() + 6, LZ() - 6), y0 = rng.range(16, 26), x0 = b.cx + LX() - 8, x1 = b.cx + LX() + 21 + 8;
      piece(ctx, rng, (x0 + x1) / 2, z, x1 - x0, rng.range(8, 12), 0, y0, y0 + rng.range(3, 6), { style: 1 }); band(ctx, (x0 + x1) / 2, y0 + 1, z, x1 - x0, 10, 0, acc);
    }
  }
  MG.fill = function (ctx, b, rng) {
    SHAPES[rng.pick(KINDS)](ctx, b, rng);
    bridges(ctx, b, rng);
    MG.count = (MG.count || 0) + 1;
  };
  return MG;
})();
