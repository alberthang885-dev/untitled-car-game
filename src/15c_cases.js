// ---------------------------------------------------------------------------
// CASES — CS2-style car cases. A 2048² procedural sprite sheet (sticker bomb,
// flames, camo/splatter, neon geometry) is the wrap source: every unboxed car
// gets a random region of the sheet (position, size, rotation) wrapped over
// its body, a random car from the rolled rarity, and a wear float that sets
// its condition. Unboxed cars are separate garage instances and can be sold.
// ---------------------------------------------------------------------------
G.Cases = (() => {
  const K = {};
  const S = 2048;
  K.LIST = [
    { id: 'street', name: 'Street Case', price: 2500, color: '#4f9dff', odds: { common: 0.62, uncommon: 0.28, rare: 0.08, epic: 0.018, legendary: 0.002 } },
    { id: 'sport', name: 'Sport Case', price: 7500, color: '#8c5cff', odds: { common: 0.25, uncommon: 0.45, rare: 0.22, epic: 0.07, legendary: 0.01 } },
    { id: 'exotic', name: 'Exotic Case', price: 20000, color: '#ffb020', odds: { common: 0, uncommon: 0.3, rare: 0.4, epic: 0.24, legendary: 0.06 } },
    { id: 'mythic', name: 'Mythic Case', price: 45000, color: '#ff4d64', odds: { common: 0, uncommon: 0, rare: 0.3, epic: 0.45, legendary: 0.25 } },
  ];

  // ------------------------------------------------------------ sprite sheet
  // 16 big panels (4x4), each one colour family with a bold tone-on-tone pattern.
  // A car's wrap is a random cut from inside one panel, so it reads as one colour.
  K.PANELS = [
    ['Crimson', '#d8343c'], ['Tangerine', '#f07a22'], ['Sunflower', '#f2c230'], ['Lime', '#8ccf3a'],
    ['Emerald', '#2fae6a'], ['Teal', '#1fa8a0'], ['Sky', '#3a9fe0'], ['Cobalt', '#2f5bd0'],
    ['Indigo', '#5a43c8'], ['Grape', '#8e3fc0'], ['Magenta', '#d83a9a'], ['Bubblegum', '#f07ab0'],
    ['Bone', '#e8e2d2'], ['Graphite', '#3a3d44'], ['Midnight', '#1c2236'], ['Gold', '#c99a2e'],
  ].map(([name, hex], i) => ({ name, hex, i }));
  const PATTERNS = ['Stripe', 'Chevron', 'Dots', 'Slash', 'Check', 'Camo', 'Flame', 'Pixel', 'Wave', 'Bolt', 'Sunburst', 'Zigzag', 'Shards', 'Rings', 'Grid', 'Ribbon'];
  // the sheet is a 3x3 atlas of nine finishes: the four case-hardened metals plus polka dots, paint
  // splash, monochrome, tiger and digital camo. Each finish has a rare feature (a colour, white
  // fur, chrome...); a car's cut stays inside one finish, and the more of the rare feature the
  // cut catches, the rarer and more valuable the car. Grade thresholds are measured per finish
  // (quantiles over thousands of cuts), so a GEM is ~1.5% of cuts whatever the style.
  const N = 768, H = N / 3;
  K.VARIANTS = [
    { name: 'Case Hardened', style: 'patina', rare: 'BLUE', plain: 'GOLD', w: 0.2, value: 1, color: '#4f9dff', base: [[118, 112, 82], [172, 140, 92]], patch: [[50, 90, 190], [120, 160, 255]] },
    { name: 'Heat Treated', style: 'patina', rare: 'PURPLE', plain: 'STEEL', w: 0.12, value: 1.15, color: '#b06aff', base: [[104, 108, 116], [168, 172, 180]], patch: [[100, 45, 165], [200, 120, 255]] },
    { name: 'Emerald Oxide', style: 'patina', rare: 'GREEN', plain: 'COPPER', w: 0.1, value: 1.3, color: '#3ddc84', base: [[122, 76, 48], [196, 124, 72]], patch: [[24, 120, 84], [90, 220, 160]] },
    { name: 'Polka Pop', style: 'dots', rare: 'PINK', plain: 'CREAM', w: 0.14, value: 1.05, color: '#ff5fb0' },
    { name: 'Paint Splash', style: 'splash', rare: 'MAGENTA', plain: 'PRIMARY', w: 0.12, value: 1.2, color: '#e040c8' },
    { name: 'Noir', style: 'noir', rare: 'CHROME', plain: 'GREYSCALE', w: 0.12, value: 1.1, color: '#e8eef4' },
    { name: 'Ruby Temper', style: 'patina', rare: 'RED', plain: 'SILVER', w: 0.06, value: 1.6, color: '#ff4d64', base: [[150, 150, 158], [210, 210, 218]], patch: [[140, 18, 36], [240, 70, 84]] },
    { name: 'Tiger', style: 'tiger', rare: 'WHITE', plain: 'BENGAL', w: 0.08, value: 1.35, color: '#f4f0e8' },
    { name: 'Digital Camo', style: 'camo', rare: 'ARCTIC', plain: 'WOODLAND', w: 0.06, value: 1.25, color: '#6ad0ff' },
  ];
  const mix = (a, b, t) => a + (b - a) * t, ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const mix3 = (A, B, t) => [mix(A[0], B[0], t), mix(A[1], B[1], t), mix(A[2], B[2], t)];
  // one texel of a finish: x,y in 0..H inside the cell; returns [r,g,b,rare]
  function finish(V, q, x, y, fbm) {
    const sx = q * 31.7, sy = q * 17.3, px = x / H * 5 + sx, py = y / H * 5 + sy;
    const wx = px + 1.8 * fbm(px * 0.6 + 3.1, py * 0.6), wy = py + 1.8 * fbm(px * 0.6, py * 0.6 + 7.7);
    const n = fbm(wx, wy), metal = fbm(px * 2.5, py * 2.5);
    if (V.style === 'patina') {
      const bl = fbm(px * 3 + 5, py * 3), patch = ss(0.585, 0.61, n), edge = Math.max(0, 1 - Math.abs(n - 0.585) / 0.03);
      let c = mix3(mix3(V.base[0], V.base[1], metal), mix3(V.patch[0], V.patch[1], bl), patch);
      if (edge > 0) { const hue = fbm(px * 4, py * 4 + 2); c = mix3(c, [mix(120, 210, hue), mix(40, 130, hue), mix(130, 40, hue)], edge * 0.8); }
      return [c[0], c[1], c[2], patch > 0.5 ? 1 : 0];
    }
    if (V.style === 'dots') { // cream with black dots that swell and turn hot pink where the field runs high
      const cell = 11, cx = (Math.floor(x / cell) + 0.5) * cell, cy = (Math.floor(y / cell) + 0.5) * cell;
      const nc = fbm(...(() => { const qx = cx / H * 5 + sx, qy = cy / H * 5 + sy; return [qx + 1.8 * fbm(qx * 0.6 + 3.1, qy * 0.6), qy + 1.8 * fbm(qx * 0.6, qy * 0.6 + 7.7)]; })());
      const rad = cell * (0.18 + 0.3 * ss(0.4, 0.68, nc)), inDot = Math.hypot(x - cx, y - cy) < rad, pink = nc > 0.56;
      const base = mix3([236, 228, 208], [248, 242, 226], metal);
      if (!inDot) return [base[0], base[1], base[2], 0];
      return pink ? [255, 72, 150, 1] : [28, 30, 36, 0];
    }
    if (V.style === 'splash') { // white with overlapping paint blobs in four bright colours; magenta is the rare one
      let c = [242, 240, 234]; const cols = [[255, 205, 40], [40, 190, 235], [255, 120, 40], [80, 210, 110]];
      for (let k = 0; k < 4; k++) { const f = fbm(px * 1.6 + k * 13.1, py * 1.6 - k * 7.3); if (f > 0.6) c = cols[k]; }
      const mag = n > 0.6; if (mag) c = [224, 50, 196];
      const spk = fbm(px * 14, py * 14); if (spk > 0.72) c = [20, 22, 28];
      return [c[0], c[1], c[2], mag ? 1 : 0];
    }
    if (V.style === 'noir') { // monochrome brushed greys; bright mirror chrome where the field peaks
      const brush = fbm(px * 0.8, py * 9), g = mix(38, 150, brush * 0.7 + metal * 0.3), chrome = ss(0.6, 0.62, n);
      const v = mix(g, 236 + 18 * Math.sin(px * 9 + py * 3), chrome);
      return [v, v, v + 4 * chrome, chrome > 0.5 ? 1 : 0];
    }
    if (V.style === 'tiger') { // orange fur, black stripes; it fades to white tiger in the rare zones
      const st = Math.sin(px * 5.5 + 5 * fbm(px * 0.9, py * 2.2)) * 0.5 + 0.5, stripe = st > 0.72 + 0.12 * fbm(px * 3, py * 3);
      const white = ss(0.585, 0.61, n), fur = mix3(mix3([214, 112, 32], [240, 150, 60], metal), [244, 240, 230], white);
      return stripe ? [20, 18, 16, white > 0.5 ? 1 : 0] : [fur[0], fur[1], fur[2], white > 0.5 ? 1 : 0];
    }
    // digital camo: 8px blocks in four woodland tones, swapping to arctic blues in the rare zones
    const bx = Math.floor(x / 8) * 8, by = Math.floor(y / 8) * 8, qx = bx / H * 5 + sx, qy = by / H * 5 + sy;
    const f = fbm(qx * 1.4, qy * 1.4), nb = fbm(qx + 1.8 * fbm(qx * 0.6 + 3.1, qy * 0.6), qy + 1.8 * fbm(qx * 0.6, qy * 0.6 + 7.7)), arctic = nb > 0.58;
    const pal = arctic ? [[220, 236, 246], [140, 196, 230], [70, 130, 190], [30, 60, 100]] : [[150, 140, 96], [96, 110, 62], [70, 60, 40], [36, 40, 30]];
    const c = pal[Math.min(3, Math.floor(f * 4.4 - 0.4 < 0 ? 0 : f * 4.4 - 0.4))];
    return [c[0], c[1], c[2], arctic ? 1 : 0];
  }
  K.init = function () {
    const rng = new G.RNG(1337), perm = new Uint8Array(512); for (let i = 0; i < 256; i++) perm[i] = i;
    for (let i = 255; i > 0; i--) { const j = rng.int(0, i), t = perm[i]; perm[i] = perm[j]; perm[j] = t; } for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
    const hsh = (x, y) => perm[(perm[x & 255] + y) & 511] / 255;
    const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      return (hsh(xi, yi) * (1 - u) + hsh(xi + 1, yi) * u) * (1 - v) + (hsh(xi, yi + 1) * (1 - u) + hsh(xi + 1, yi + 1) * u) * v; };
    const fbm = (x, y) => { let s = 0, a = 0.5; for (let o = 0; o < 5; o++) { s += a * vn(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; a *= 0.5; } return s; };
    const small = document.createElement('canvas'); small.width = small.height = N; const sg = small.getContext('2d'), img = sg.createImageData(N, N), d = img.data;
    K.blue = new Uint8Array(N * N);
    K.VARIANTS.forEach((V, q) => {
      const ox = (q % 3) * H, oy = Math.floor(q / 3) * H;
      for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) {
        const c = finish(V, q, x, y, fbm), X = ox + x, Y = oy + y, k = (Y * N + X) * 4;
        d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255; K.blue[Y * N + X] = c[3];
      }
      // measured grade thresholds for this finish: GEM = top 1.5% of cuts, TIER 1 = top 10%, TOP = top 30%
      const tr = new G.RNG(900 + q), xs = [];
      for (let i = 0; i < 1500; i++) xs.push(K.blueOf(cutIn(q, tr)));
      xs.sort((a, b) => a - b); const at = p => xs[Math.floor(p * (xs.length - 1))];
      V.th = { gem: Math.max(0.05, at(0.985)), t1: Math.max(0.03, at(0.9)), top: Math.max(0.01, at(0.7)) };
    });
    sg.putImageData(img, 0, 0);
    const cv = document.createElement('canvas'); cv.width = cv.height = S; const g2 = cv.getContext('2d');
    g2.imageSmoothingEnabled = false; g2.drawImage(small, 0, 0, S, S);
    K.canvas = cv;
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    K.tex = t;
    const cars = G.Save.data.player.cars;
    for (const uid in cars) { const c = cars[uid]; if ((c.sheet && !c.sheet.v5) || c.golden) { let h = 7; for (const ch of uid) h = (h * 31 + ch.charCodeAt(0)) >>> 0; c.sheet = rollWrap(new G.RNG(h)); c.golden = false; } }
  };
  // share of the rare feature in a cut (0..1), sampled from the mask
  K.blueOf = function (s) {
    if (!K.blue || !s) return 0; let n = 0, b = 0;
    for (let j = 0; j < 24; j++) for (let i = 0; i < 24; i++) {
      const u = s.u0 + (i + 0.5) / 24 * s.su, v = s.v0 + (j + 0.5) / 24 * s.sv;
      const x = Math.min(N - 1, Math.floor(u * N)), y = Math.min(N - 1, Math.floor((1 - v) * N)); b += K.blue[y * N + x]; n++;
    }
    return b / n;
  };
  const MULT = { gem: 5, t1: 2, top: 1.25, plain: 1 };
  K.gradeOf = function (s) {
    const V = K.VARIANTS[(s && s.var) || 0], b = (s && s.blue) || 0, th = V.th || { gem: 0.72, t1: 0.5, top: 0.3 };
    const k = b > 0 && b >= th.gem ? 'gem' : b > 0 && b >= th.t1 ? 't1' : b > 0 && b >= th.top ? 'top' : 'plain';
    const name = k === 'gem' ? V.rare + ' GEM' : k === 't1' ? 'TIER 1 ' + V.rare : k === 'top' ? V.rare + ' TOP' : V.plain;
    return { name, mult: MULT[k] * V.value, color: k === 'plain' ? '#c9a24a' : V.color };
  };

  // ------------------------------------------------------------ rolls
  const third = 1 / 3, pad = 0.003;
  function cutIn(q, rng) {
    const su = rng.range(0.06, 0.113), sv = su * rng.range(0.6, 1.0), col = q % 3, row = Math.floor(q / 3);
    return { v5: true, var: q, u0: col * third + pad + rng.range(0, third - pad * 2 - su), v0: 1 - (row + 1) * third + pad + rng.range(0, third - pad * 2 - sv), su, sv, rot: rng.pick([0, 0, Math.PI / 2, Math.PI]) };
  }
  function rollWrap(rng) {
    let r = rng.next(), q = 0; for (; q < K.VARIANTS.length - 1; q++) { if (r < K.VARIANTS[q].w) break; r -= K.VARIANTS[q].w; }
    const V = K.VARIANTS[q], s = cutIn(q, rng);
    s.blue = +K.blueOf(s).toFixed(3); s.seed = rng.int(1, 999);
    s.name = `${V.name} · Pattern ${s.seed} · ${Math.round(s.blue * 100)}% ${V.rare.toLowerCase()}`;
    return s;
  }

  // ------------------------------------------------------------ events
  // two limited-time event cases at a time, a new pair every 30 minutes, each with exclusive cars
  K.THEMES = [
    { id: 'neon', name: 'Neon Nights', color: '#ff4fd8', panels: [10, 11, 14], bases: ['vanta', 'aurora', 'kestrel'], cars: ['VAPORWAVE', 'AFTERGLOW', 'SYNTH RIDER'], parts: { underglow: '#ff4fd8' } },
    { id: 'desert', name: 'Desert Rally', color: '#f07a22', panels: [1, 2, 15], bases: ['rally', 'brawler', 'halfpipe'], cars: ['DUNE RAIDER', 'SANDSTORM', 'SCORPION'], parts: { rally: true } },
    { id: 'cop', name: 'Police Auction', color: '#3a9fe0', panels: [7, 13, 12], bases: ['wagon', 'ironhide', 'heron'], cars: ['DECOMMISSIONED', 'EVIDENCE LOCKER', 'BADGE 404'], parts: { bullbar: true } },
    { id: 'alien', name: 'Code Green', color: '#5cffab', panels: [3, 4, 5], bases: ['tinytim', 'sunburn', 'heron'], cars: ['ABDUCTEE', 'AREA 52', 'LITTLE GREEN'], parts: { underglow: '#7cff6b' } },
    { id: 'chrome', name: 'Golden Age', color: '#c99a2e', panels: [15, 12, 0], bases: ['brick', 'wagon', 'comet'], cars: ['CHROME DOME', 'JUKEBOX', 'SUNDAE DRIVE'], parts: { rimTint: '#e8c060' } },
    { id: 'monster', name: 'Monster Mayhem', color: '#8ccf3a', panels: [3, 13, 5], bases: ['ironhide', 'brawler', 'rally'], cars: ['BIGFOOT JR', 'MUD HOG', 'CRUSHER'], parts: { ride: 0.16, tire: 'mud', rally: true } },
  ];
  const EVENT_RAR = ['rare', 'epic', 'legendary'], EVENT_PRICE = [24000, 42000, 68000];
  for (const th of K.THEMES) th.ids = th.bases.map((b, k) => {
    const base = G.Vehicles.get(b); if (!base) return null;
    const d = JSON.parse(JSON.stringify(base)), id = 'ev_' + th.id + k;
    d.name = th.cars[k]; d.maker = 'EVENT'; d.cls = th.name.toUpperCase(); d.event = th.id; d.price = EVENT_PRICE[k];
    d.paint = K.PANELS[th.panels[k % th.panels.length]].hex; d.parts = Object.assign({}, d.parts, th.parts);
    d.stats.topSpeed *= 1.04 + k * 0.03; d.stats.accel *= 1.05 + k * 0.04; d.desc = `Event exclusive from the ${th.name} case.`;
    G.Vehicles.add(id, d); return id;
  }).filter(Boolean);
  const EVENT_MS = 30 * 60 * 1000;
  K.events = function () {
    const slot = Math.floor(Date.now() / EVENT_MS), rng = new G.RNG(slot * 7919 + 3), pool = K.THEMES.slice(), out = [];
    while (out.length < 2 && pool.length) out.push(pool.splice(rng.int(0, pool.length - 1), 1)[0]);
    const ends = (slot + 1) * EVENT_MS;
    return out.map(th => ({ id: 'event_' + th.id, name: th.name + ' Case', price: 15000, color: th.color, event: th, ends, odds: { rare: 0.7, epic: 0.25, legendary: 0.05 } }));
  };
  K.cases = () => K.events().concat(K.LIST);

  K.roll = function (caseDef, seed) {
    const rng = new G.RNG(seed >>> 0);
    let r = rng.next(), tier = 'common';
    for (const t of G.RARITY) { const p = caseDef.odds[t.id] || 0; if (r < p) { tier = t.id; break; } r -= p; }
    let def;
    if (caseDef.event) { const th = caseDef.event, k = Math.max(0, EVENT_RAR.indexOf(tier)); def = G.Vehicles.get(th.ids[Math.min(k, th.ids.length - 1)]); }
    else {
      let pool = G.Vehicles.all(d => !d.traffic && !d.event && G.rarityOf(d).id === tier);
      if (!pool.length) pool = G.Vehicles.all(d => !d.traffic && !d.event);
      def = rng.pick(pool);
    }
    return {
      model: def.id, rarity: tier,
      paint: caseDef.event ? def.paint : rng.pick(G.PAINTS), accent: rng.pick(G.PAINTS), golden: false,
      sheet: rollWrap(rng),
    };
  };
  // add an unboxed (or bought) car to the garage as its own instance
  K.grant = function (item) {
    if (item.wrapOnly) { // wrap crates re-wrap the car you drive
      const P = G.Save.data.player, cfg = G.Save.carConfig(P.selectedCar);
      cfg.sheet = item.sheet; cfg.golden = false; delete cfg.mods.wrap; G.Save.save(); return P.selectedCar;
    }
    const uid = 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
    const P = G.Save.data.player;
    P.cars[uid] = { model: item.model, paint: item.paint, accent: item.accent, livery: 'none', sheet: item.sheet, mods: {}, bought: [], golden: false, rarity: item.rarity, from: item.from || 'case' };
    P.owned.push(uid); G.Save.save();
    return uid;
  };
  K.value = function (uid) {
    const cfg = G.Save.data.player.cars[uid]; const def = G.Save.defOf(uid);
    if (!def) return 0;
    const RV = { common: 600, uncommon: 1500, rare: 4700, epic: 12000, legendary: 30000 }; // patterns multiply this (avg x1.5)
    const r = (cfg && cfg.rarity) || G.rarityOf(def).id;
    return Math.round((RV[r] || 900) * K.gradeOf(cfg && cfg.sheet).mult / 50) * 50; // blue patterns are worth more
  };
  K.sell = function (uid) {
    const P = G.Save.data.player, i = P.owned.indexOf(uid);
    if (i < 0 || P.owned.length <= 1) return false;
    const v = K.value(uid);
    P.owned.splice(i, 1); delete P.cars[uid];
    if (P.selectedCar === uid) P.selectedCar = P.owned[0];
    G.Save.save(); G.Economy.add(v, 'SOLD');
    return v;
  };
  // small preview of a wrap region (for reel cards and lists)
  K.thumb = function (sheet, w = 96, h = 54) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    if (!sheet || !K.canvas) { g.fillStyle = '#d8a830'; g.fillRect(0, 0, w, h); return c.toDataURL(); }
    g.drawImage(K.canvas, sheet.u0 * S, (1 - sheet.v0 - sheet.sv) * S, sheet.su * S, sheet.sv * S, 0, 0, w, h);
    return c.toDataURL();
  };
  return K;
})();
