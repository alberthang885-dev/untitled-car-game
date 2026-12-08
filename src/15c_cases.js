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
    { id: 'street', name: 'Street Case', price: 2500, color: '#4f9dff', odds: { common: 0.82, rare: 0.152, epic: 0.025, legendary: 0.003 } },
    { id: 'sport', name: 'Sport Case', price: 7500, color: '#8c5cff', odds: { common: 0.45, rare: 0.43, epic: 0.11, legendary: 0.01 } },
    { id: 'exotic', name: 'Exotic Case', price: 20000, color: '#ffb020', odds: { common: 0, rare: 0.55, epic: 0.32, legendary: 0.08, mythic: 0.05 } },
    { id: 'mythic', name: 'Mythic Case', price: 45000, color: '#ff4d64', odds: { common: 0, rare: 0.3, epic: 0.4, legendary: 0.2, mythic: 0.1 } },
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
    for (const uid in cars) { const c = cars[uid]; if ((c.sheet && !c.sheet.v6) || c.golden) { let h = 7; for (const ch of uid) h = (h * 31 + ch.charCodeAt(0)) >>> 0; c.sheet = rollWrap(new G.RNG(h)); c.golden = false; c.paint = c.sheet.pb; c.accent = c.sheet.pa; } }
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
    if (s && s.v6) { const F = K.FINISHES[s.fin || 0], V = K.VINYLS[s.vy] || K.VINYLS[0]; return { name: F.name, mult: F.mult * V.value, color: F.color }; }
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
  // ------------------------------------------------------------ vinyl wraps (v2.1)
  // Need-for-Speed-style vinyls: a design, a matched colour scheme, a seed that reshapes the
  // design, and a finish grade (Gloss / Pearl / Chameleon / Holo) that sets the value.
  K.VINYLS = [
    { name: 'Shards', w: 0.2, value: 1 }, { name: 'Speed Stripes', w: 0.22, value: 1 }, { name: 'Halftone Fade', w: 0.18, value: 1.1 },
    { name: 'Race Livery', w: 0.16, value: 1.15 }, { name: 'Tribal Swoosh', w: 0.14, value: 1.2 }, { name: 'Hex Tech', w: 0.1, value: 1.3 },
  ];
  K.SCHEMES = [ // [base paint, accent, second accent]
    { name: 'Midnight Volt', c: ['#101216', '#c6ff1a', '#ffffff'] }, { name: 'Sakura', c: ['#f2f0f2', '#ff4f8b', '#1a1a1e'] },
    { name: 'Gulf', c: ['#8fc8e8', '#ff7a1a', '#14161a'] }, { name: 'Inferno', c: ['#16161a', '#ff3a1a', '#ffc21a'] },
    { name: 'Ice', c: ['#e8f0f6', '#2a8aff', '#0e1a2e'] }, { name: 'Toxic', c: ['#1a1e18', '#7cff3a', '#b06aff'] },
    { name: 'Royal', c: ['#1a2a6a', '#ffd04a', '#ffffff'] }, { name: 'Racing Red', c: ['#c8102e', '#ffffff', '#111111'] },
    { name: 'Carbon Gold', c: ['#1c1d20', '#d8a840', '#6a6a70'] }, { name: 'Miami', c: ['#f4f4f4', '#ff4fd8', '#3ad8ff'] },
    { name: 'Stealth', c: ['#3a3e44', '#121315', '#ff3a3a'] }, { name: 'Sunset', c: ['#ff7a3a', '#5a1aff', '#ffe04a'] },
    { name: 'Mint', c: ['#d8f4e8', '#13b38a', '#16302a'] }, { name: 'Night Purple', c: ['#1a1024', '#b44aff', '#ff8af0'] },
  ];
  K.FINISHES = [
    { name: 'GLOSS', w: 0.8, mult: 1, color: '#c9a24a' }, { name: 'PEARL', w: 0.13, mult: 1.25, color: '#e8e0ff' },
    { name: 'CHAMELEON', w: 0.055, mult: 2, color: '#3ddc84' }, { name: 'HOLO GEM', w: 0.015, mult: 5, color: '#ff5fd8' },
  ];
  const wpick = (rng, L) => { let r = rng.next(), i = 0; for (; i < L.length - 1; i++) { if (r < L[i].w) break; r -= L[i].w; } return i; };
  function rollWrap(rng) {
    const vy = wpick(rng, K.VINYLS), sc = rng.int(0, K.SCHEMES.length - 1), fin = wpick(rng, K.FINISHES), seed = rng.int(1, 999), S = K.SCHEMES[sc];
    return { v6: true, vy, sc, fin, seed, pb: S.c[0], pa: S.c[1], pc: S.c[2], name: `${K.VINYLS[vy].name} · ${S.name} · #${seed}` };
  }
  K.rollWrap = rollWrap;
  // CPU copy of the vinyl shader's side view, for 2D previews (reel cards, lists)
  const fr = x => x - Math.floor(x), md = (x, y) => x - y * Math.floor(x / y), stp = (e, x) => x < e ? 0 : 1;
  const lh = (x, y, z) => { x = fr(x * 0.3183099 + 0.1) * 17; y = fr(y * 0.3183099 + 0.1) * 17; z = fr(z * 0.3183099 + 0.1) * 17; return fr(x * y * z * (x + y + z)); };
  const ln3 = (x, y, z) => { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z); let fx = x - ix, fy = y - iy, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
    const L = (a, b, c) => lh(ix + a, iy + b, iz + c), m = (a, b, k) => a + (b - a) * k;
    return m(m(m(L(0, 0, 0), L(1, 0, 0), fx), m(L(0, 1, 0), L(1, 1, 0), fx), fy), m(m(L(0, 0, 1), L(1, 0, 1), fx), m(L(0, 1, 1), L(1, 1, 1), fx), fy), fz); };
  const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  K.vinylSide = function (s, z, y, len = 4.5, belt = 0.8) { // returns [r,g,b] 0..1
    const sd = s.seed % 97 + 0.37, st = s.vy, B2 = hex(s.pc); let A = hex(s.pa), c = hex(s.pb);
    const r1 = lh(sd, 1.7, 3.1), r2 = lh(sd, 5.3, 0.7), r3 = lh(sd, 2.9, 8.3), zf = z / len, mixc = (a, b, k) => k <= 0 ? a : k >= 1 ? b : a.map((v, i) => v + (b[i] - v) * k);
    if (s.fin === 3) A = [0, 0.33, 0.67].map(o => 0.55 + 0.45 * Math.cos(6.2831 * (z * 0.35 + 0.3 + o)));
    else if (s.fin === 2) A = mixc(A, [A[2], A[0], A[1]], 0.5 + 0.5 * Math.sin(3 + z * 1.5));
    if (st === 0) { const dir = r1 > 0.5 ? 1 : -1; let qx = z * (2.2 + r2 * 1.6), qy = y * 3.2; qx += qy * (0.4 + r3 * 0.8);
      const cx = Math.floor(qx), cy = Math.floor(qy), fx = qx - cx, fy = qy - cy, tri = stp(fx, fy), h = lh(cx + 11, cy + 11, tri + sd), cov = Math.min(1, Math.max(0, dir * zf * 1.6 + 0.35 + (r3 - 0.5) * 0.4));
      const m = stp(1 - cov, h), e = Math.min(fx, 1 - fy, Math.abs(fx - fy)); c = mixc(c, h > 1 - cov * 0.35 ? B2 : A, m); c = mixc(c, B2.map(v => v * 0.5 + 0.015), m * (1 - stp(0.05, e))); }
    else if (st === 1) { const k = 0.3 + r3 * 0.6, d = zf - (r2 - 0.5) * 0.4 + (y - belt) * k * 0.5, sw = 0.035 + r1 * 0.04;
      c = mixc(c, A, Math.max(stp(Math.abs(d), sw), stp(Math.abs(d + sw * 2.2), sw * 0.5))); c = mixc(c, B2, Math.abs(d - sw - 0.02) <= 0.01 ? 1 : 0); }
    else if (st === 2) { const dir = r1 > 0.5 ? 1 : -1, g = Math.min(1, Math.max(0, dir * zf * (1.6 + r2) + 0.45 + (r3 - 0.5) * 0.3)), sc = 8 + r3 * 4, fx = fr(z * sc) - 0.5, fy = fr(y * sc) - 0.5;
      c = mixc(c, A, Math.hypot(fx, fy) <= g * 0.78 ? 1 : 0); c = mixc(c, B2, Math.abs(y - (belt - 0.1)) <= 0.015 ? 1 : 0); }
    else if (st === 3) { const wv = belt - 0.2 + Math.sin(zf * 6.2831 * (0.5 + r1 * 0.6) + r2 * 6.2831) * (0.08 + r3 * 0.08);
      c = mixc(c, A, y <= wv ? 1 : 0); c = mixc(c, B2, Math.abs(y - wv - 0.03) <= 0.018 ? 1 : 0);
      const dx = z - (r1 - 0.5) * len * 0.2, dy = y - (belt - 0.28), dd = Math.hypot(dx, dy);
      if (dd < 0.2) c = [0.96, 0.96, 0.96]; else if (dd < 0.24) c = B2; if (Math.abs(dx + dy * 0.2) <= 0.03 && Math.abs(dy) <= 0.12) c = [0.06, 0.06, 0.06]; }
    else if (st === 4) { const n = ln3(z * 1.3 + sd * 3.7, y * 1.3, 0.5), wv = belt - 0.18 + (n - 0.5) * 0.6 + Math.sin(z * (2 + r1 * 3) + r2 * 6.2831) * 0.1, lo = wv - 0.18 - r3 * 0.2 + Math.sin(z * 5 + r1 * 9) * 0.06;
      if (y <= wv && y >= lo) c = A; if (Math.abs(y - wv) <= 0.022 || Math.abs(y - lo) <= 0.014) c = B2; }
    else { const s2 = 5 + r2 * 3, qx = z * s2, qy = y * s2, rx = 1, ry = 1.7320508; const ax = md(qx, rx) - 0.5, ay = md(qy, ry) - ry / 2, bx = md(qx - 0.5, rx) - 0.5, by = md(qy - ry / 2, ry) - ry / 2;
      const useA = ax * ax + ay * ay < bx * bx + by * by, gx = useA ? ax : bx, gy = useA ? ay : by, idx = qx - gx, idy = qy - gy, hd = Math.max(Math.abs(gx) * 0.5 + Math.abs(gy) * 0.8660254, Math.abs(gx));
      const dir = r1 > 0.5 ? 1 : -1, cov = Math.min(1, Math.max(0, dir * zf * 1.4 + 0.3 + (belt - y) * 0.4)), h = lh(Math.floor(idx * 4) + sd, Math.floor(idy * 4) + sd, 5 + sd);
      if (h <= cov && hd <= 0.42) c = h < cov * 0.3 ? B2 : A; if (hd >= 0.46 && h <= cov + 0.2) c = mixc(A, [0.04, 0.04, 0.04], 0.6); }
    return c;
  };
  function rollWrapOld(rng) {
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
      ...(() => { const sh = rollWrap(rng); return { paint: caseDef.event ? def.paint : sh.pb, accent: caseDef.event ? rng.pick(G.PAINTS) : sh.pa, golden: false, sheet: sh }; })(),
    };
  };
  // add an unboxed (or bought) car to the garage as its own instance
  K.grant = function (item) {
    if (item.wrapOnly) { // wrap crates re-wrap the car you drive
      const P = G.Save.data.player, cfg = G.Save.carConfig(P.selectedCar);
      cfg.sheet = item.sheet; cfg.golden = false; if (item.sheet.pb) { cfg.paint = item.sheet.pb; cfg.accent = item.sheet.pa; } delete cfg.mods.wrap; G.Save.save(); return P.selectedCar;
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
    const RV = { common: 800, rare: 4700, epic: 12000, legendary: 30000, mythic: 80000 }; // patterns multiply this (avg x1.5)
    const r = (cfg && cfg.rarity) || G.rarityOf(def).id;
    return Math.round((RV[r] || 900) * K.gradeOf(cfg && cfg.sheet).mult / 50) * 50; // blue patterns are worth more
  };
  K.sell = function (uid) {
    { const d0 = G.Save.defOf(uid); if (d0 && G.rarityOf(d0).id === 'unique') return false; } // Unique cars can't be sold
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
    if (sheet && sheet.v6) { // side view of the vinyl, 2.2 m tall window over a 4.5 m car
      const im = g.createImageData(w, h), d = im.data;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const col = K.vinylSide(sheet, (i / w - 0.5) * 4.5, (1 - j / h) * 1.25), k = (j * w + i) * 4; d[k] = col[0] * 255; d[k + 1] = col[1] * 255; d[k + 2] = col[2] * 255; d[k + 3] = 255; }
      g.putImageData(im, 0, 0); return c.toDataURL();
    }
    if (!sheet || !K.canvas) { g.fillStyle = '#d8a830'; g.fillRect(0, 0, w, h); return c.toDataURL(); }
    g.drawImage(K.canvas, sheet.u0 * S, (1 - sheet.v0 - sheet.sv) * S, sheet.su * S, sheet.sv * S, 0, 0, w, h);
    return c.toDataURL();
  };
  return K;
})();
