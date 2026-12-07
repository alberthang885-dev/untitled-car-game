// ---------------------------------------------------------------------------
// MEGACITY (Zone: Purple only) — spaced-out super towers on open plazas
// (spire, arms over the streets, leaning blades, twisted stack, monolith),
// mirrored overhead by the upside-down city, so towers point in every
// direction. Everything is built from boxes so it can be driven on
// (wall-ride, 24g). Towers stop 5 m under the gravity midline.
// Anything close to a skyway is cut down below its deck (capAt).
// ---------------------------------------------------------------------------
G.Mega = (() => {
  const MG = { on: G.MAP === 'purple' };
  if (!MG.on) return MG;
  const C = G.City, TOP = (G.AntiGrav.H || 100) / 2 - 5; // towers stop 5 m under the midline; the city overhead hangs down to 5 m above it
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

  // ---- v2.1 layout (user call): no canyon rows. Each block is an open neon plaza with one or two
  // SUPER TOWERS (up to TOP), some with arms reaching out over the streets, so towers point up from
  // the ground, down from the city overhead and sideways across the gap. Some plazas have a
  // GRAVITY LIFT: a beam that carries any car up through the midline (24e) - the shift for everyone.
  const SHAPES = {
    spire(ctx, b, rng, cx, w) { // setback skyscraper with a crown and an antenna
      const acc = rng.int(0, 3), H = rng.range(TOP - 9, TOP), d = Math.min(w, 2 * LZ() - 8);
      piece(ctx, rng, cx, b.cz, w + 6, d + 4, 0, 0.15, 9); band(ctx, cx, 8.3, b.cz, w + 6, d + 4, 0, acc);
      piece(ctx, rng, cx, b.cz, w, d, 0, 9, H * 0.72); band(ctx, cx, H * 0.72 - 0.7, b.cz, w, d, 0, acc);
      for (let y = 16; y < H * 0.72 - 3; y += 8) band(ctx, cx, y, b.cz, w, d, 0, acc);
      piece(ctx, rng, cx, b.cz, w * 0.66, d * 0.66, 0, H * 0.72, H - 3); band(ctx, cx, H - 3.7, b.cz, w * 0.66, d * 0.66, 0, acc);
      piece(ctx, rng, cx, b.cz, w * 0.36, d * 0.36, 0, H - 3, H, { style: 1 });
    },
    arms(ctx, b, rng, cx, w, away) { // a core with long arms reaching out over the streets, in every direction it can
      const acc = rng.int(0, 3), H = rng.range(TOP - 6, TOP), cw = Math.min(w, 22);
      piece(ctx, rng, cx, b.cz, cw, cw, 0, 0.15, H); for (let y = 10; y < H - 2; y += 9) band(ctx, cx, y, b.cz, cw, cw, 0, acc); band(ctx, cx, H - 0.7, b.cz, cw, cw, 0, acc);
      const ys = [rng.range(14, 19), rng.range(24, 30), rng.range(33, TOP - 5)];
      ys.forEach((y, i) => {
        const th = rng.range(4, 6), sz = i % 2 ? 1 : -1, L = rng.range(LZ() + 14, LZ() + 30);
        piece(ctx, rng, cx, b.cz + sz * (L / 2), rng.range(9, 12), L, 0, y, y + th, { style: 7 }); band(ctx, cx, y + th / 2, b.cz + sz * (L / 2), 11, L, 0, acc); // across the street
        if (i === 1 && away) { const Lx = rng.range(26, 38); piece(ctx, rng, cx + away * (cw / 2 + Lx / 2), b.cz, Lx, rng.range(9, 12), 0, y + 7, y + 7 + th, { style: 7 }); } // out to the side, away from the plaza lift
      });
    },
    slabs(ctx, b, rng, cx, w) { // two thin blades leaning out of line, joined by sky bridges
      const acc = rng.int(0, 3), r = rng.range(0.25, 0.5) * (rng.chance(0.5) ? 1 : -1), gap = 16;
      const H1 = rng.range(TOP - 8, TOP), H2 = rng.range(TOP - 14, TOP - 3), L = Math.min(2 * LZ() - 6, 46);
      for (const [s, H] of [[-1, H1], [1, H2]]) { const x = cx + s * (gap / 2 + 5); piece(ctx, rng, x, b.cz, 10, L, r, 0.15, H); band(ctx, x, H - 0.7, b.cz, 10, L, r, acc); }
      for (const y of [rng.range(14, 18), rng.range(26, 31)]) { piece(ctx, rng, cx, b.cz, gap + 6, 8, 0, y, y + 3.2, { style: 1 }); band(ctx, cx, y + 1.2, b.cz, gap + 6, 8, 0, acc); }
    },
    twist(ctx, b, rng, cx, w) { // a stack of big floors, each turned a little further
      let y = 0.15, rot = 0; const acc = rng.int(0, 3), turn = rng.range(0.14, 0.3) * (rng.chance(0.5) ? 1 : -1), ww = Math.min(w, 34), dd = Math.min(w, 2 * LZ() - 10);
      piece(ctx, rng, cx, b.cz, ww, dd, 0, y, (y = rng.range(9, 12)));
      while (y < TOP - 3) { const h = rng.range(5, 7), y1 = Math.min(TOP, y + h); rot += turn; piece(ctx, rng, cx, b.cz, ww * 0.86, dd * 0.86, rot, y, y1); band(ctx, cx, y1 - 0.7, b.cz, ww * 0.86, dd * 0.86, rot, acc); y = y1; }
    },
    monolith(ctx, b, rng, cx, w) { // one huge slab of a building wrapped in neon rings
      const acc = rng.int(0, 3), H = rng.range(TOP - 5, TOP), d = Math.min(w + 4, 2 * LZ() - 6);
      piece(ctx, rng, cx, b.cz, w, d, 0, 0.15, H);
      for (let y = 8; y < H - 2; y += rng.pick([6, 8])) band(ctx, cx, y, b.cz, w, d, 0, acc);
      band(ctx, cx, H - 0.7, b.cz, w, d, 0, acc);
    },
  };
  const KINDS = Object.keys(SHAPES);
  MG.lifts = new Map();
  MG.fill = function (ctx, b, rng) {
    const two = rng.chance(0.4), lx = LX();
    let liftX = null;
    if (two) { // two towers at the ends, the plaza (and maybe a lift) between them
      for (const s of [-1, 1]) { const w = rng.range(26, 34), cx = b.cx + s * (lx - w / 2 - 6); const k = rng.pick(KINDS); SHAPES[k](ctx, b, rng, cx, w, k === 'arms' ? s : 0); }
      liftX = b.cx;
    } else { // one giant off to one side, an open plaza on the other
      const s = rng.chance(0.5) ? 1 : -1, w = rng.range(34, 46), cx = b.cx + s * rng.range(10, 20), k = rng.pick(KINDS);
      SHAPES[k](ctx, b, rng, cx, w, k === 'arms' ? s : 0);
      liftX = b.cx - s * (lx - 16);
    }
    // plaza furniture: low neon kiosks and planters along the edges (drivable round, not a maze)
    const fb = ctx.fb;
    for (let i = 0; i < 4; i++) { const x = b.cx + rng.range(-lx + 6, lx - 6), z = b.cz + rng.pick([-1, 1]) * (LZ() - 4); if (Math.abs(x - liftX) < 12) continue; look(fb, rng, 7); fb.box(x, 0.15, z, 4, 2.8, 3, 0, { roofColor: '#2a2633' }); W.add({ kind: 'box', cx: x, cz: z, hx: 2, hz: 1.5, rot: 0, y0: 0.15, y1: 2.95, surf: 'roof' }); }
    const key = Math.round(liftX) + ',' + Math.round(b.cz);
    if (liftX != null && rng.chance(0.45) && cap(liftX, b.cz, 14, 14, 0) > (G.AntiGrav.H || 100) / 2) MG.lifts.set(key, { x: liftX, z: b.cz, r: 5.5 });
    MG.count = (MG.count || 0) + 1;
  };
  return MG;
})();
