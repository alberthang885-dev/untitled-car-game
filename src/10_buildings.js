// ---------------------------------------------------------------------------
// BUILDINGS — archetype generators. Each writes merged facade geometry into
// the chunk builder, registers its solids (walls + drivable roofs), and adds
// details: crowns, light bands, spires, beacons, rooftop plant, balconies,
// cornices, awnings, neon shop signs and billboards.
// ---------------------------------------------------------------------------
G.Buildings = (() => {
  const B = {};
  const BASE = 0.15;
  const PAL = {
    glassFrame: ['#2b323b', '#3a434e', '#8a949e', '#5a4a3a', '#c6cbd0', '#1f2833', '#6b737c'],
    concrete: ['#9a968e', '#b8b2a6', '#7c7f84', '#a5a9ad', '#c4bfb3', '#8f8a80'],
    brick: ['#8a3b2a', '#9c5a3c', '#6e2e24', '#b0704a', '#7a4a3a', '#93503a'],
    plaster: ['#d8c8a8', '#c9a17a', '#a8b89a', '#d0a090', '#b9c4cc', '#e0d2bc', '#c7b299'],
    deco: ['#c2b49a', '#b5a48a', '#d0c4ae', '#a89c88'],
    industrial: ['#6b7680', '#8a5a3a', '#4f6a5a', '#a0a4a8', '#5d6670', '#7a3e2e'],
    roof: ['#4a4c50', '#55575a', '#3e4044', '#5e5a54'],
  };
  B.PAL = PAL;
  const col = (rng, list) => new THREE.Color(rng.pick(list));

  function fac(ctx, rng, style, o = {}) {
    const winW = o.winW || rng.pick([2.4, 2.8, 3.0, 3.2, 3.6]);
    const floorH = o.floorH || rng.pick([3.4, 3.6, 3.8, 4.0]);
    ctx.fb.facade(style, winW, floorH, rng.range(0, 97), o.groundH || 0, o.tint != null ? o.tint : rng.int(0, 5), o.density || rng.range(0.25, 0.55), o.accent != null ? o.accent : rng.int(0, 3));
    return { winW, floorH };
  }
  function solid(ctx, cx, cz, w, d, rot, y0, y1, surf = 'roof') {
    G.World.add({ kind: 'box', cx, cz, hx: w / 2, hz: d / 2, rot, y0, y1, surf });
  }
  function roofDetails(ctx, rng, cx, cz, w, d, y, rot, opts = {}) {
    const fb = ctx.fb, saved = fb.b.f.slice();
    fb.style(0);
    const n = rng.int(1, opts.many ? 5 : 3);
    for (let i = 0; i < n; i++) {
      const bw = rng.range(2, Math.min(7, w * 0.35)), bd = rng.range(2, Math.min(7, d * 0.35)), bh = rng.range(1.2, 3.5);
      const ox = rng.range(-w / 2 + bw / 2 + 1, w / 2 - bw / 2 - 1), oz = rng.range(-d / 2 + bd / 2 + 1, d / 2 - bd / 2 - 1);
      const c = Math.cos(rot), s = Math.sin(rot), px = cx + ox * c + oz * s, pz = cz - ox * s + oz * c, k = rng.next();
      if (k < 0.4) { // AC / plant housing with a fan on top
        fb.color(rng.pick(['#8c9096', '#a3a7ab', '#6f7378'])); fb.box(px, y, pz, bw, bh * 0.6, bd, rot);
        fb.color('#2a2d31'); fb.box(px, y + bh * 0.6, pz, Math.min(bw, bd) * 0.6, 0.12, Math.min(bw, bd) * 0.6, rot); // fan
      } else if (k < 0.65) { // stair hatch with a door
        fb.color('#9a9ea2'); fb.box(px, y, pz, bw * 0.8, 2.4, bd * 0.8, rot, { roofColor: '#6e7276' });
        fb.color('#3a3d42'); fb.box(px + s * bd * 0.41, y, pz + c * bd * 0.41, Math.min(1.2, bw * 0.5), 1.9, 0.1, rot);
      } else if (k < 0.85) { // vent stacks
        fb.color('#7a7e82'); fb.cyl(px, y, pz, 0.4, 1.8, 6, true);
      } else { fb.color(rng.pick(['#8c9096', '#a3a7ab', '#6f7378'])); fb.box(px, y, pz, bw, bh, bd, rot); }
    }
    if (opts.chimney) { fb.color('#7a4a3a'); for (let i = 0; i < 1; i++) { const px = cx + rng.range(-w / 2 + 1.5, w / 2 - 1.5), pz = cz + rng.range(-d / 2 + 1.5, d / 2 - 1.5); fb.box(px, y, pz, 0.9, 2.6, 0.9, 0); fb.color('#3a3d42'); fb.box(px, y + 2.6, pz, 1.1, 0.15, 1.1, 0); fb.color('#7a4a3a'); } }
    if (opts.tank && rng.chance(0.7)) { // wooden water tank on legs
      const ox = rng.range(-w / 4, w / 4), oz = rng.range(-d / 4, d / 4);
      fb.color('#5a5048');
      for (const [lx, lz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) fb.beam([cx + ox + lx * 1.2, y, cz + oz + lz * 1.2], [cx + ox + lx * 1.2, y + 3, cz + oz + lz * 1.2], 0.2);
      fb.color('#7a5a40'); fb.cyl(cx + ox, y + 3, cz + oz, 1.7, 3.6, 10, true);
      fb.color('#4a3a30'); fb.cone(cx + ox, y + 6.6, cz + oz, 1.9, 1.3, 10);
    }
    if (opts.antenna) {
      fb.color('#9aa0a6');
      const h = opts.antenna;
      fb.beam([cx, y, cz], [cx, y + h, cz], 0.35);
      fb.beam([cx, y + h * 0.3, cz], [cx + 1.5, y + h * 0.3, cz], 0.12);
      ctx.beacons.push([cx, y + h + 0.3, cz]);
    }
    fb.b.f = saved;
  }
  function band(ctx, cx, y, cz, w, d, rot, accent, h = 0.7) {
    const fb = ctx.fb, saved = fb.b.f.slice(), s2 = fb.b.f2.slice();
    fb.b.f = [9, 3, 3, saved[3]]; fb.b.f2 = [0, 0, 0, accent];
    fb.color('#111'); fb.box(cx, y, cz, w + 0.3, h, d + 0.3, rot, { top: false });
    fb.b.f = saved; fb.b.f2 = s2;
  }
  function bandPrism(ctx, cx, y, cz, r, sides, rot, accent, h = 0.7) {
    const fb = ctx.fb, saved = fb.b.f.slice(), s2 = fb.b.f2.slice();
    fb.b.f = [9, 3, 3, saved[3]]; fb.b.f2 = [0, 0, 0, accent];
    fb.prism(cx, cz, r + 0.2, sides, y, y + h, rot, { top: false });
    fb.b.f = saved; fb.b.f2 = s2;
  }

  // -------------------------------------------------------------- towers
  B.towerSetback = function (ctx, lot, H, rng) {
    const fb = ctx.fb, { cx, cz, w, d } = lot, rot = lot.rot || 0;
    const podH = rng.pick([8, 10, 12, 14]);
    fac(ctx, rng, rng.pick([2, 7, 5]), { groundH: 5, density: 0.5 }); fb.color(col(rng, PAL.concrete));
    fb.box(cx, BASE, cz, w, podH, d, rot, { uvBaseY: BASE, roofColor: col(rng, PAL.roof) });
    solid(ctx, cx, cz, w, d, rot, 0, BASE + podH);
    const tw = w * rng.range(0.55, 0.72), td = d * rng.range(0.55, 0.72);
    const ox = rng.range(-(w - tw) / 3, (w - tw) / 3), oz = rng.range(-(d - td) / 3, (d - td) / 3);
    const tx = cx + ox, tz = cz + oz;
    const style = rng.pick([1, 1, 7, 2]);
    const f = fac(ctx, rng, style, { density: rng.range(0.3, 0.6) }); fb.color(col(rng, PAL.glassFrame));
    const h1 = H * rng.range(0.52, 0.66), h2 = H * rng.range(0.8, 0.88);
    const tiers = [[tw, td, BASE + podH, h1], [tw * 0.8, td * 0.8, h1, h2], [tw * 0.6, td * 0.6, h2, H]];
    const accent = rng.int(0, 3);
    for (const [a, b, y0, y1] of tiers) {
      fb.box(tx, y0, tz, a, y1 - y0, b, rot, { uvBaseY: BASE, roofColor: col(rng, PAL.roof) });
      solid(ctx, tx, tz, a, b, rot, y0, y1);
      band(ctx, tx, y1 - 0.7, tz, a, b, rot, accent);
    }
    roofDetails(ctx, rng, tx, tz, tw * 0.6, td * 0.6, H, rot, { antenna: rng.chance(0.6) ? rng.range(12, 30) : 0 });
  };

  B.towerCylinder = function (ctx, lot, H, rng) {
    const fb = ctx.fb, { cx, cz, w, d } = lot;
    const podH = rng.pick([6, 9, 12]);
    fac(ctx, rng, 5, { groundH: podH, density: 0.6 }); fb.color(col(rng, PAL.concrete));
    fb.box(cx, BASE, cz, w, podH, d, 0, { uvBaseY: BASE, roofColor: col(rng, PAL.roof) });
    solid(ctx, cx, cz, w, d, 0, 0, BASE + podH);
    const r = Math.min(w, d) * rng.range(0.32, 0.4), sides = rng.pick([12, 16, 20]);
    fac(ctx, rng, rng.pick([1, 7]), { density: rng.range(0.3, 0.55), winW: (TAU * r) / sides / 2 }); fb.color(col(rng, PAL.glassFrame));
    const h1 = H * rng.range(0.7, 0.85), accent = rng.int(0, 3);
    fb.prism(cx, cz, r, sides, BASE + podH, h1, 0, { uvBaseY: BASE, roofColor: '#3a3d42' });
    bandPrism(ctx, cx, h1 - 0.7, cz, r, sides, 0, accent);
    fb.prism(cx, cz, r * 0.78, sides, h1, H, 0, { uvBaseY: BASE, roofColor: '#3a3d42', taper: rng.chance(0.5) ? 0.86 : 1 });
    bandPrism(ctx, cx, H - 0.7, cz, r * 0.7, sides, 0, accent);
    G.World.add({ kind: 'cyl', cx, cz, r, y0: BASE + podH, y1: H, surf: 'roof' });
    if (rng.chance(0.5)) { // helipad ring
      const saved = fb.b.f.slice(); fb.style(0); fb.color('#2c2f33'); fb.prism(cx, cz, r * 0.6, 16, H, H + 0.4, 0); fb.b.f = saved;
      ctx.beacons.push([cx + r * 0.6, H + 0.6, cz], [cx - r * 0.6, H + 0.6, cz]);
    } else roofDetails(ctx, rng, cx, cz, r, r, H, 0, { antenna: rng.range(10, 24) });
  };

  B.towerTwist = function (ctx, lot, H, rng) {
    const fb = ctx.fb, { cx, cz, w, d } = lot;
    const podH = 8;
    fac(ctx, rng, 5, { groundH: podH, density: 0.6 }); fb.color(col(rng, PAL.concrete));
    fb.box(cx, BASE, cz, w, podH, d, 0, { uvBaseY: BASE, roofColor: col(rng, PAL.roof) });
    solid(ctx, cx, cz, w, d, 0, 0, BASE + podH);
    const s = Math.min(w, d) * rng.range(0.5, 0.58);
    const f = fac(ctx, rng, rng.pick([1, 7]), { density: rng.range(0.3, 0.55) }); fb.color(col(rng, PAL.glassFrame));
    const slabH = f.floorH * 3, n = Math.floor((H - podH) / slabH), twist = rng.range(0.9, 1.6) * (rng.chance(0.5) ? 1 : -1);
    for (let i = 0; i < n; i++) {
      const y0 = BASE + podH + i * slabH, a = (i / n) * twist;
      fb.box(cx, y0, cz, s, slabH, s, a, { uvBaseY: BASE, roofColor: '#3a3d42' });
    }
    const top = BASE + podH + n * slabH;
    band(ctx, cx, top - 0.7, cz, s, s, twist, rng.int(0, 3));
    G.World.add({ kind: 'cyl', cx, cz, r: s * 0.62, y0: BASE + podH, y1: top, surf: 'roof' });
    ctx.beacons.push([cx, top + 0.5, cz]);
  };

  B.towerDeco = function (ctx, lot, H, rng) {
    const fb = ctx.fb, { cx, cz, w, d } = lot;
    fac(ctx, rng, 4, { groundH: 6, density: rng.range(0.35, 0.55), floorH: 3.8, winW: 2.6 }); fb.color(col(rng, PAL.deco));
    let y = BASE, sw = w * 0.92, sd = d * 0.92;
    const fr = [0.34, 0.24, 0.16, 0.11, 0.08];
    const top = H * 0.86;
    let acc = 0;
    for (let i = 0; i < fr.length; i++) {
      const h = (top - BASE) * fr[i] / 0.93;
      const y1 = Math.min(top, y + h);
      fb.box(cx, y, cz, sw, y1 - y, sd, 0, { uvBaseY: BASE, roofColor: '#6a645a' });
      solid(ctx, cx, cz, sw, sd, 0, y, y1);
      // cornice
      const saved = fb.b.f.slice(); fb.style(0); fb.color('#d8ccb4'); fb.box(cx, y1 - 0.5, cz, sw + 0.8, 0.5, sd + 0.8, 0); fb.b.f = saved; fb.color(col(rng, PAL.deco));
      y = y1; sw *= 0.8; sd *= 0.8; acc++;
      if (y >= top - 0.1) break;
    }
    // pyramid crown + spire
    const saved = fb.b.f.slice(); fb.style(0); fb.color('#8c7a5a');
    fb.prism(cx, cz, Math.min(sw, sd) * 0.72, 4, y, y + (H - y) * 0.6, Math.PI / 4, { taper: 0.15 });
    fb.color('#c9b48a'); fb.beam([cx, y, cz], [cx, H + 14, cz], 0.6, 0.6);
    fb.b.f = saved;
    band(ctx, cx, y - 0.9, cz, sw / 0.8, sd / 0.8, 0, 1, 0.9);
    ctx.beacons.push([cx, H + 14.5, cz]);
  };

  B.towerTaper = function (ctx, lot, H, rng) {
    const fb = ctx.fb, { cx, cz, w, d } = lot;
    const podH = rng.pick([6, 10]);
    fac(ctx, rng, 2, { groundH: podH, density: 0.5 }); fb.color(col(rng, PAL.concrete));
    fb.box(cx, BASE, cz, w, podH, d, 0, { uvBaseY: BASE, roofColor: col(rng, PAL.roof) });
    solid(ctx, cx, cz, w, d, 0, 0, BASE + podH);
    const s = Math.min(w, d) * 0.66, r = s * Math.SQRT1_2;
    fac(ctx, rng, 1, { density: rng.range(0.3, 0.5) }); fb.color(col(rng, PAL.glassFrame));
    const taper = rng.range(0.45, 0.65);
    fb.prism(cx, cz, r, 4, BASE + podH, H, Math.PI / 4, { uvBaseY: BASE, taper, roofColor: '#3a3d42' });
    bandPrism(ctx, cx, H - 0.8, cz, r * taper, 4, Math.PI / 4, rng.int(0, 3), 0.8);
    G.World.add({ kind: 'box', cx, cz, hx: s / 2 * 0.9, hz: s / 2 * 0.9, rot: 0, y0: BASE + podH, y1: H, surf: 'roof' });
    roofDetails(ctx, rng, cx, cz, s * taper * 0.7, s * taper * 0.7, H, 0, { antenna: rng.range(15, 35) });
  };

  // Apex Tower — the city's signature skyscraper
  B.apex = function (ctx, cx, cz, rng) {
    const fb = ctx.fb;
    fac(ctx, rng, 5, { groundH: 9, density: 0.8, tint: 5 }); fb.color('#2b323b');
    fb.prism(cx, cz, 34, 8, BASE, 10, Math.PI / 8, { uvBaseY: BASE, roofColor: '#3a3d42' });
    G.World.add({ kind: 'cyl', cx, cz, r: 33, y0: 0, y1: 10, surf: 'roof' });
    fac(ctx, rng, 1, { density: 0.55, tint: 5, winW: 2.2, floorH: 3.9 }); fb.color('#9aa6b2');
    const tiers = [[25, 10, 175, 0.92], [20, 175, 252, 0.94], [14.5, 252, 305, 0.9]];
    for (const [r, y0, y1, tp] of tiers) {
      fb.prism(cx, cz, r, 8, y0, y1, Math.PI / 8, { uvBaseY: BASE, taper: tp, roofColor: '#30343a' });
      bandPrism(ctx, cx, y1 - 1.2, cz, r * tp, 8, Math.PI / 8, 0, 1.2);
      G.World.add({ kind: 'cyl', cx, cz, r: r * 0.95, y0, y1, surf: 'roof' });
    }
    // crown fins
    const saved = fb.b.f.slice(); fb.style(0); fb.color('#b9c2cc');
    for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i / 8) * TAU; const r = 13; fb.beam([cx + Math.cos(a) * r, 300, cz + Math.sin(a) * r], [cx + Math.cos(a) * 4, 336, cz + Math.sin(a) * 4], 0.9, 2.4); }
    fb.color('#d0d6dc'); fb.beam([cx, 300, cz], [cx, 372, cz], 1.4, 1.4); fb.beam([cx, 372, cz], [cx, 384, cz], 0.5);
    fb.b.f = saved;
    ctx.beacons.push([cx, 384.5, cz], [cx, 340, cz], [cx + 13, 306, cz], [cx - 13, 306, cz]);
    ctx.crownLights.push({ x: cx, y: 305, z: cz, r: 13 });
  };

  // -------------------------------------------------------------- mid/low rise
  B.office = function (ctx, lot, H, rng) {
    const fb = ctx.fb, { cx, cz, w, d } = lot, rot = lot.rot || 0;
    fac(ctx, rng, rng.pick([2, 7, 2, 4]), { groundH: rng.chance(0.6) ? 4.8 : 0, density: rng.range(0.3, 0.55) }); fb.color(col(rng, rng.chance(0.5) ? PAL.concrete : PAL.glassFrame));
    if (rng.chance(0.35) && w > 22 && d > 22) { // L-shape
      const w2 = w * rng.range(0.45, 0.6), d2 = d * rng.range(0.45, 0.6);
      fb.box(cx - (w - w2) / 2, BASE, cz, w2, H, d, rot, { uvBaseY: BASE, roofColor: col(rng, PAL.roof) });
      solid(ctx, cx - (w - w2) / 2, cz, w2, d, rot, 0, H);
      const H2 = H * rng.range(0.55, 0.85);
      fb.box(cx + w2 / 2, BASE, cz - (d - d2) / 2, w - w2, H2, d2, rot, { uvBaseY: BASE, roofColor: col(rng, PAL.roof) });
      solid(ctx, cx + w2 / 2, cz - (d - d2) / 2, w - w2, d2, rot, 0, H2);
      roofDetails(ctx, rng, cx - (w - w2) / 2, cz, w2, d, H, rot, { many: true });
    } else {
      fb.box(cx, BASE, cz, w, H, d, rot, { uvBaseY: BASE, roofColor: col(rng, PAL.roof) });
      solid(ctx, cx, cz, w, d, rot, 0, H);
      if (H > 30 && rng.chance(0.5)) { band(ctx, cx, H - 0.6, cz, w, d, rot, rng.int(0, 3), 0.6); }
      roofDetails(ctx, rng, cx, cz, w, d, H, rot, { many: true, antenna: H > 45 && rng.chance(0.4) ? rng.range(6, 14) : 0 });
    }
    if (H < 40 && rng.chance(0.25)) B.billboardOnRoof(ctx, cx, cz, w, d, H, rng, lot.face || 0);
  };

  B.apartment = function (ctx, lot, H, rng) {
    const fb = ctx.fb, { cx, cz, w, d } = lot, rot = lot.rot || 0;
    const brick = rng.chance(0.55);
    const f = fac(ctx, rng, brick ? 3 : 2, { density: rng.range(0.35, 0.6), floorH: 3.2, winW: rng.pick([3, 3.4, 4]) });
    const wallC = col(rng, brick ? PAL.brick : PAL.plaster); fb.color(wallC);
    fb.box(cx, BASE, cz, w, H, d, rot, { uvBaseY: BASE, roofColor: col(rng, PAL.roof) });
    solid(ctx, cx, cz, w, d, rot, 0, H);
    // cornice
    const saved = fb.b.f.slice(); fb.style(0); fb.color(brick ? '#cfc6b6' : '#ece6da');
    fb.box(cx, H - 0.45, cz, w + 0.7, 0.45, d + 0.7, rot);
    // balconies on long faces
    if (rng.chance(0.75)) {
      const floors = Math.floor((H - 4) / f.floorH), long = w >= d;
      const span = (long ? w : d) - 4, n = Math.max(1, Math.floor(span / (f.winW * 2)));
      const railC = rng.pick(['#2a2c30', '#e8e4dc', '#4a5058']);
      for (let fl = 1; fl < floors; fl++) {
        const y = BASE + fl * f.floorH;
        for (let k = 0; k < n; k++) {
          if ((k + fl) % 2 === 1 && rng.chance(0.4)) continue;
          const t = -span / 2 + (k + 0.5) * (span / n);
          for (const sgn of [-1, 1]) {
            const bx = long ? cx + t : cx + sgn * (w / 2 + 0.6), bz = long ? cz + sgn * (d / 2 + 0.6) : cz + t;
            const bw = long ? f.winW * 1.4 : 1.2, bd = long ? 1.2 : f.winW * 1.4;
            fb.color('#b8b4ac'); fb.box(bx, y - 0.2, bz, bw, 0.2, bd, 0);
            fb.color(railC); fb.box(long ? bx : bx + sgn * 0.55, y, long ? bz + sgn * 0.55 : bz, long ? bw : 0.08, 1.0, long ? 0.08 : bd, 0, { top: true });
          }
        }
      }
    }
    fb.b.f = saved;
    roofDetails(ctx, rng, cx, cz, w, d, H, rot, { tank: true });
  };

  // Perimeter block: an unbroken street wall of narrow buildings, shops at street level.
  // opt: { hMin, hMax, styles, shopP, depth: [min,max] }
  B.rowBlock = function (ctx, b, rng, opt) {
    const C = G.City, fb = ctx.fb, LX = C.LXI, LZ = C.LZI;
    // the north and south rows run back to back and meet in the middle: a solid block with no
    // walled courtyard to fall into (rooftop blocks: one height -> one big drivable roof)
    const dNS = [LZ, LZ];
    const sides = [
      { nx: 0, nz: -1, lim: LX, L: LZ, d: dNS }, { nx: 0, nz: 1, lim: LX, L: LZ, d: dNS },
    ];
    const floorH = 3.4;
    for (const s of sides) {
      const tx = Math.abs(s.nz), tz = Math.abs(s.nx); // tangent axis
      let t = -s.lim + (opt.rooftop && s === sides[0] ? opt.rooftop.skip : 0); // leave room for the access ramp
      while (t < s.lim - 3) {
        let fw = Math.min(s.lim - t, rng.range(5.5, 10)); // narrow lots: more, smaller buildings
        if (s.lim - t - fw < 4) fw = s.lim - t;
        const depth = rng.range(s.d[0], s.d[1]);
        const floors = opt.rooftop ? opt.rooftop.floors : Math.max(2, Math.round(rng.range(opt.hMin, opt.hMax) / floorH));
        const H = 0.15 + floors * floorH + 0.8;
        const mid = t + fw / 2;
        const cx = b.cx + s.nx * (s.L - depth / 2) + tx * mid, cz = b.cz + s.nz * (s.L - depth / 2) + tz * mid;
        const w = tx * fw + Math.abs(s.nx) * depth, d = tz * fw + Math.abs(s.nz) * depth;
        const style = rng.pick(opt.styles);
        const shop = rng.chance(opt.shopP);
        const roofC = col(rng, PAL.roof);
        const setback = !opt.rooftop && floors >= 5 && rng.chance(0.4); // upper storeys step back from the street
        const Hl = setback ? 0.15 + (floors - 2) * floorH : H; // roof of the street-front part
        fac(ctx, rng, style, { groundH: shop ? 4.2 : 0, density: rng.range(0.3, 0.6), floorH, winW: rng.pick([2.4, 2.8, 3.2]) });
        const wallC = col(rng, style === 3 ? PAL.brick : style === 1 || style === 7 ? PAL.glassFrame : rng.chance(0.5) ? PAL.plaster : PAL.concrete);
        fb.color(wallC);
        fb.box(cx, 0.15, cz, w, Hl - 0.15, d, 0, { uvBaseY: 0.15, roofColor: roofC });
        solid(ctx, cx, cz, w, d, 0, 0, Hl);
        let ux = cx, uz = cz, uw = w, ud = d; // footprint of the topmost part (roof details go here)
        if (setback) {
          const sb = 3;
          ux = cx - s.nx * sb / 2; uz = cz - s.nz * sb / 2; uw = tx * fw + Math.abs(s.nx) * (depth - sb); ud = tz * fw + Math.abs(s.nz) * (depth - sb);
          fb.color(wallC); fb.box(ux, Hl, uz, uw, H - Hl, ud, 0, { uvBaseY: 0.15, roofColor: roofC });
          solid(ctx, ux, uz, uw, ud, 0, Hl, H);
        }
        const saved = fb.b.f.slice(); fb.style(0);
        const trim = rng.pick(['#ece6da', '#d6ccba', '#8a8078', '#f2efe8', '#bfc4c8']), nxA = Math.abs(s.nx), nzA = Math.abs(s.nz);
        const fx = b.cx + s.nx * s.L + tx * mid, fz = b.cz + s.nz * s.L + tz * mid;
        const along = (u, h, out) => [fx + tx * u + s.nx * out, h, fz + tz * u + s.nz * out];
                // cornice collar (top sits 14 cm under the roof: 4 cm still striped past ~400 m, near plane is 0.3) + low parapet round the roof edge
        const collar = (kx, kz, kw, kd, y) => { fb.color(trim); fb.box(kx + s.nx * 0.3, y - 0.65, kz + s.nz * 0.3, kw + tx * 0.1 + nxA * 0.6, 0.51, kd + tz * 0.1 + nzA * 0.6, 0); };
        collar(cx, cz, w, d, Hl);
        if (setback) collar(ux, uz, uw, ud, H);
        const N = [s.nx, 0, s.nz], N2 = [-s.nx, 0, -s.nz], T = [tx, 0, tz], Q = (u0, u1, h0, h1, o0, o1, n) => fb.quad(along(u0, h0, o0), along(u1, h0, o1), along(u1, h1, o1), along(u0, h1, o0), n); // flat strip on / off the wall: cheap detail (2 tris)
        if (!opt.rooftop) { Q(-fw / 2, fw / 2, Hl, Hl + 0.35, 0, 0, N); fb.color(trim, 0.7); fb.quad(along(-fw / 2, Hl + 0.35, 0), along(fw / 2, Hl + 0.35, 0), along(fw / 2, Hl + 0.35, -0.22), along(-fw / 2, Hl + 0.35, -0.22), [0, 1, 0]); Q(-fw / 2, fw / 2, Hl, Hl + 0.35, -0.22, -0.22, N2); } // front parapet, 35 cm high
        // pilaster on one lot edge (front + inner side face): separates neighbours and gives the street wall a rhythm
        fb.color(trim, 0.8); Q(-fw / 2, -fw / 2 + 0.34, 0.15, Hl - 0.75, 0.2, 0.2, N); Q(-fw / 2 + 0.34, -fw / 2 + 0.34, 0.15, Hl - 0.75, 0.2, 0, T);
        // plinth: a dark stall-riser / foundation band
        fb.color(wallC, 0.42); Q(-fw / 2 + 0.34, fw / 2, 0.15, 1.0, 0.05, 0.05, N);
        // facade AC units / small boxes
        const nAC = floors > 2 ? rng.int(0, 3) : 0;
        for (let k = 0; k < nAC; k++) {
          const u = rng.range(-fw / 2 + 1, fw / 2 - 1), h = 0.15 + rng.int(2, floors - 1) * floorH + 0.4;
          const p = along(u, h, 0.25); fb.color('#c9ccd0'); fb.box(p[0], p[1], p[2], tx * 0.9 + tz * 0.5, 0.6, tz * 0.9 + tx * 0.5, 0);
        }
        // front door (shops: tucked under the awning; houses: with a small canopy)
        { const du = shop ? fw / 2 - 1.3 : rng.range(-fw / 2 + 1.3, fw / 2 - 1.3); fb.color(rng.pick(['#2f4f7a', '#8a2f2f', '#2f6a55', '#3a3d42', '#c9a227', '#5a3a2a'])); Q(du - 0.65, du + 0.65, 0.15, 2.6, 0.07, 0.07, N);
          if (!shop) { fb.color(trim, 0.7); fb.quad(along(du - 1, 2.9, 0), along(du + 1, 2.9, 0), along(du + 1, 2.75, 1.0), along(du - 1, 2.75, 1.0), [s.nx * 0.2, 0.97, s.nz * 0.2]); } }
        if (shop) {
          if (rng.chance(0.65)) { // awning
            fb.color(rng.pick(['#c8414f', '#2f7d6a', '#3a5f9a', '#d08a3a', '#6a4a7a', '#3a3d42', '#e8e2d4', '#d86f5a', '#4a8a5a']));
            const aw = fw - 1.2;
            fb.quad(along(-aw / 2, 4.05, 0), along(aw / 2, 4.05, 0), along(aw / 2, 3.25, 1.5), along(-aw / 2, 3.25, 1.5), [s.nx * 0.47, 0.88, s.nz * 0.47]);
            fb.quad(along(-aw / 2, 3.25, 1.5), along(aw / 2, 3.25, 1.5), along(aw / 2, 2.95, 1.5), along(-aw / 2, 2.95, 1.5), [s.nx, 0, s.nz]);
          }
          if (rng.chance(0.75)) { // sign on a dark fascia board
            ctx.signs.push({ x: fx + s.nx * 0.12, y: 4.75, z: fz + s.nz * 0.12, nx: s.nx, nz: s.nz, w: Math.min(4.4, fw - 1.4), idx: rng.int(0, G.Tex.signNames.length - 1) });
            fb.color('#24272b'); Q(-fw / 2 + 0.3, fw / 2 - 0.3, 3.9, 5.65, 0.06, 0.06, N);
          }
          // shopfront clutter on the sidewalk
          const r = rng.next(), ox = fx + s.nx * 1.3, oz = fz + s.nz * 1.3;
          const rot = Math.atan2(s.nx, s.nz);
          if (r < 0.18) G.CityBlocks.props.push({ type: 'cafe', x: ox + tx * rng.range(-2, 2) + s.nx * 0.6, z: oz + tz * rng.range(-2, 2) + s.nz * 0.6, rot });
          else if (r < 0.36) G.CityBlocks.props.push({ type: 'aboard', x: ox + tx * rng.range(-2, 2), z: oz + tz * rng.range(-2, 2), rot });
          else if (r < 0.5) G.CityBlocks.props.push({ type: 'planter', x: ox + tx * (fw / 2 - 1), z: oz + tz * (fw / 2 - 1), rot });
        }
        fb.b.f = saved;
        if (!opt.rooftop && rng.chance(0.4)) roofDetails(ctx, rng, ux, uz, uw, ud, H, 0, { tank: rng.chance(style === 3 ? 0.4 : 0.2), chimney: style === 3 });
        t += fw;
      }
    }
  };

  B.warehouse = function (ctx, lot, rng) {
    const fb = ctx.fb, { cx, cz, w, d } = lot;
    const H = rng.range(9, 14);
    fac(ctx, rng, 6, { floorH: H, density: 0.4 }); fb.color(col(rng, PAL.industrial));
    fb.box(cx, BASE, cz, w, H, d, 0, { uvBaseY: BASE, roofColor: '#5a5e62', top: false });
    solid(ctx, cx, cz, w, d, 0, 0, H + 3);
    // sawtooth roof
    const saved = fb.b.f.slice(); fb.style(0);
    const n = Math.max(2, Math.floor(w / 9)), sw = w / n;
    for (let i = 0; i < n; i++) {
      const x0 = cx - w / 2 + i * sw, x1 = x0 + sw;
      fb.color('#6a6e72');
      fb.quad([x0, H, cz - d / 2], [x0, H, cz + d / 2], [x1, H + 3, cz + d / 2], [x1, H + 3, cz - d / 2], [-0.32, 0.95, 0]);
      fb.color('#2a3440');
      fb.quad([x1, H, cz - d / 2], [x1, H, cz + d / 2], [x1, H + 3, cz + d / 2], [x1, H + 3, cz - d / 2], [1, 0, 0]);
      fb.color(col(rng, PAL.industrial));
      fb.tri([x0, H, cz - d / 2], [x1, H, cz - d / 2], [x1, H + 3, cz - d / 2], [0, 0, -1]);
      fb.tri([x0, H, cz + d / 2], [x1, H, cz + d / 2], [x1, H + 3, cz + d / 2], [0, 0, 1]);
    }
    // loading doors
    fb.color('#3a3f44');
    const nd = Math.floor(w / 12);
    for (let i = 0; i < nd; i++) { const x = cx - w / 2 + (i + 0.5) * (w / nd); fb.box(x, BASE, cz + d / 2 + 0.05, 5, 5.2, 0.2, 0); fb.color('#c9a227'); fb.box(x, BASE + 5.2, cz + d / 2 + 0.15, 5.6, 0.25, 0.3, 0); fb.color('#3a3f44'); }
    fb.b.f = saved;
  };

  // -------------------------------------------------------------- billboards
  B.billboardOnRoof = function (ctx, cx, cz, w, d, H, rng, face) {
    const fb = ctx.fb, saved = fb.b.f.slice(); fb.style(0); fb.color('#2a2d31');
    const bw = 12, bh = 6, y0 = H + 2;
    const ax = face % 2 === 0;
    const nx = face === 1 ? 1 : face === 3 ? -1 : 0, nz = face === 0 ? -1 : face === 2 ? 1 : 0;
    const px = cx + nx * (w / 2 - 2), pz = cz + nz * (d / 2 - 2);
    const tx = -nz, tz = nx;
    for (const s of [-1, 1]) fb.beam([px + tx * s * 4.5, H, pz + tz * s * 4.5], [px + tx * s * 4.5, y0 + bh, pz + tz * s * 4.5], 0.4);
    fb.box(px - nx * 0.3, y0 - 0.2, pz - nz * 0.3, Math.abs(tx) * bw + Math.abs(nx) * 0.4, 0.2, Math.abs(tz) * bw + Math.abs(nz) * 0.4, 0);
    fb.b.f = saved;
    ctx.billboards.push({ x: px, y: y0 + bh / 2, z: pz, nx, nz, w: bw, h: bh, idx: rng.int(0, G.Tex.billboardCount - 1) });
  };
  B.billboardOnWall = function (ctx, x, y, z, nx, nz, w, h, idx) {
    ctx.billboards.push({ x: x + nx * 0.25, y, z: z + nz * 0.25, nx, nz, w, h, idx });
  };
  return B;
})();
