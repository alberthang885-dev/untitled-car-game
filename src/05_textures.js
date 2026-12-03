// ---------------------------------------------------------------------------
// TEXTURES — everything is generated at boot: tileable noise, particle
// sprites, billboard and shop-sign atlases (all brands are fictional).
// ---------------------------------------------------------------------------
G.Tex = (() => {
  const T = {};

  function periodicNoise(size, period, octaves, seed, ridged = false) {
    const out = new Float32Array(size * size);
    const rng = new G.RNG(seed);
    let amp = 0.5, per = period, total = 0;
    for (let o = 0; o < octaves; o++) {
      const lat = new Float32Array(per * per);
      for (let i = 0; i < lat.length; i++) lat[i] = rng.next();
      for (let y = 0; y < size; y++) {
        const fy = (y / size) * per, iy = Math.floor(fy), ty = fy - iy, uy = ty * ty * (3 - 2 * ty);
        const y0 = iy % per, y1 = (iy + 1) % per;
        for (let x = 0; x < size; x++) {
          const fx = (x / size) * per, ix = Math.floor(fx), tx = fx - ix, ux = tx * tx * (3 - 2 * tx);
          const x0 = ix % per, x1 = (ix + 1) % per;
          const a = lat[y0 * per + x0], b = lat[y0 * per + x1], c = lat[y1 * per + x0], d = lat[y1 * per + x1];
          let v = (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy;
          if (ridged) v = 1 - Math.abs(v * 2 - 1);
          out[y * size + x] += v * amp;
        }
      }
      total += amp; amp *= 0.5; per *= 2;
    }
    for (let i = 0; i < out.length; i++) out[i] /= total;
    return out;
  }
  function stretch(a) { let lo = 1, hi = 0; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; } for (let i = 0; i < a.length; i++) a[i] = (a[i] - lo) / (hi - lo); return a; }

  function dataTex(size, fill, opts = {}) {
    const d = new Uint8Array(size * size * 4);
    fill(d);
    const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat);
    t.wrapS = t.wrapT = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    t.anisotropy = opts.aniso || 1;
    t.needsUpdate = true;
    return t;
  }

  T.init = function () {
    const aniso = Math.min(8, G.Render.maxAniso || 1);
    // General purpose tileable noise: R fine, G medium, B large, A ridged cracks
    const S = 256;
    const r = stretch(periodicNoise(S, 32, 3, 11)), g = stretch(periodicNoise(S, 8, 5, 23)), b = stretch(periodicNoise(S, 2, 5, 37)), a = stretch(periodicNoise(S, 4, 4, 51, true));
    T.noise = dataTex(S, d => { for (let i = 0; i < S * S; i++) { d[i * 4] = r[i] * 255; d[i * 4 + 1] = g[i] * 255; d[i * 4 + 2] = b[i] * 255; d[i * 4 + 3] = a[i] * 255; } }, { aniso });

    // Water normal-ish height texture
    const w1 = stretch(periodicNoise(S, 8, 5, 91)), w2 = stretch(periodicNoise(S, 16, 4, 92));
    T.waterNoise = dataTex(S, d => { for (let i = 0; i < S * S; i++) { d[i * 4] = w1[i] * 255; d[i * 4 + 1] = w2[i] * 255; d[i * 4 + 2] = 128; d[i * 4 + 3] = 255; } }, { aniso });

    // Particle sprites: 2x2 atlas [smoke puff A, smoke puff B, soft glow, spark/flare]
    const P = 256, H = P / 2;
    const n1 = stretch(periodicNoise(H, 4, 5, 301)), n2 = stretch(periodicNoise(H, 6, 5, 302));
    T.particles = dataTex(P, d => {
      for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) {
        const cx = x % H, cy = y % H, q = (x >= H ? 1 : 0) + (y >= H ? 2 : 0);
        const u = (cx + 0.5) / H * 2 - 1, v = (cy + 0.5) / H * 2 - 1, rr = Math.sqrt(u * u + v * v);
        let al = 0, lum = 255;
        if (q < 2) {
          const nn = (q === 0 ? n1 : n2)[cy * H + cx];
          const edge = 1 - M.smoothstep(0.35, 1.0, rr + (nn - 0.5) * 0.55);
          al = edge * (0.55 + 0.45 * nn);
          lum = 200 + 55 * nn;
        } else if (q === 2) {
          al = Math.pow(Math.max(0, 1 - rr), 2.2);
        } else {
          al = Math.pow(Math.max(0, 1 - rr), 6) + Math.max(0, 1 - Math.abs(v) * 14) * Math.max(0, 1 - Math.abs(u)) * 0.6;
        }
        const i = (y * P + x) * 4; d[i] = d[i + 1] = d[i + 2] = lum; d[i + 3] = M.clamp(al, 0, 1) * 255;
      }
    }, { clamp: true });

    // Soft radial glow (light pools / sprites)
    T.glow = dataTex(128, d => {
      for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
        const u = (x + 0.5) / 64 - 1, v = (y + 0.5) / 64 - 1, rr = Math.min(1, Math.sqrt(u * u + v * v));
        const a = Math.pow(1 - rr, 2.0) * (1 - rr * 0.2);
        const i = (y * 128 + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = a * 255;
      }
    }, { clamp: true });

    T.billboards = makeBillboards();
    T.signs = makeSigns();
  };

  // ------------------------------------------------------------ billboards
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
  const HF = '"Chakra Petch","Segoe UI",Arial,sans-serif';
  T.billboardCount = 8;
  function makeBillboards() {
    const W = 512, H = 256, [cv, x] = canvas(W * 4, H * 2);
    const ads = [
      (g) => { // NOVA COLA
        grad(g, ['#ff2a3d', '#8c0016']); circles(g, 26, 'rgba(255,255,255,0.18)');
        g.fillStyle = '#fff'; g.font = `italic 700 92px ${HF}`; g.fillText('NOVA', 40, 128); g.font = `700 64px ${HF}`; g.fillText('COLA', 52, 190);
        bottle(g, 400, 30); g.font = `600 20px ${HF}`; g.fillStyle = '#ffd7dc'; g.fillText('TASTE THE SPARK', 44, 232);
      },
      (g) => { // ZEPHYR AIR
        grad(g, ['#6ec9ff', '#1a5fd0']); g.fillStyle = 'rgba(255,255,255,0.9)';
        for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(90 + i * 120, 200 - i * 8, 90, 22, 0, 0, TAU); g.fill(); }
        plane(g, 330, 70); g.fillStyle = '#fff'; g.font = `700 74px ${HF}`; g.fillText('ZEPHYR', 34, 100); g.font = `600 26px ${HF}`; g.fillText('AIR  ·  FLY ANYWHERE', 38, 140);
      },
      (g) => { // KAIJU BURGER
        grad(g, ['#ffb400', '#ff5a00']); burger(g, 395, 130);
        g.fillStyle = '#2b0d00'; g.font = `700 78px ${HF}`; g.fillText('KAIJU', 30, 104); g.font = `700 56px ${HF}`; g.fillText('BURGER', 32, 160);
        g.font = `600 22px ${HF}`; g.fillText('MONSTER SIZE · $4.99', 34, 214);
      },
      (g) => { // LUMEN X
        grad(g, ['#07060f', '#1c0f3a']); g.save(); g.translate(380, 128); g.rotate(-0.18);
        const lg = g.createLinearGradient(-50, -100, 50, 100); lg.addColorStop(0, '#ff3cac'); lg.addColorStop(0.5, '#784ba0'); lg.addColorStop(1, '#2b86c5');
        rr(g, -58, -108, 116, 216, 18, lg); rr(g, -50, -98, 100, 196, 12, '#0b0b16'); g.fillStyle = lg; g.globalAlpha = 0.5; g.fillRect(-50, -98, 100, 196); g.restore(); g.globalAlpha = 1;
        g.fillStyle = '#fff'; g.font = `700 86px ${HF}`; g.fillText('LUMEN', 30, 120); g.fillStyle = '#ff3cac'; g.fillText('X', 290, 120);
        g.fillStyle = '#b9b3e8'; g.font = `500 22px ${HF}`; g.fillText('SEE EVERYTHING.', 34, 170);
      },
      (g) => { // HYPERION MOTORS
        grad(g, ['#0b1020', '#1e2c50']); g.strokeStyle = 'rgba(54,230,255,0.25)'; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(0, 200 + i * 6); g.lineTo(W, 120 + i * 14); g.stroke(); }
        carSil(g, 250, 190); g.fillStyle = '#fff'; g.font = `700 58px ${HF}`; g.fillText('HYPERION', 30, 80); g.fillStyle = '#36e6ff'; g.font = `600 24px ${HF}`; g.fillText('M O T O R S', 34, 114);
      },
      (g) => { // RADIO LAKESIDE
        grad(g, ['#4a0f6b', '#d1335b']); g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 4;
        for (let k = 0; k < 3; k++) { g.beginPath(); for (let i = 0; i <= W; i += 4) g.lineTo(i, 200 + Math.sin(i * 0.04 + k) * (16 + k * 9)); g.stroke(); }
        g.fillStyle = '#fff'; g.font = `700 112px ${HF}`; g.fillText('98.4', 40, 130); g.font = `600 30px ${HF}`; g.fillText('RADIO LAKESIDE', 300, 70); g.font = `500 20px ${HF}`; g.fillText('THE SOUND OF THE CITY', 300, 104);
      },
      (g) => { // ORBIT ENERGY
        grad(g, ['#003a3a', '#00b38f']); g.save(); g.translate(400, 128); g.fillStyle = '#c8ffe9'; g.beginPath(); g.arc(0, 0, 58, 0, TAU); g.fill();
        g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.ellipse(0, 0, 100, 26, -0.35, 0, TAU); g.stroke(); g.restore();
        g.fillStyle = '#fff'; g.font = `700 76px ${HF}`; g.fillText('ORBIT', 30, 110); g.font = `600 26px ${HF}`; g.fillText('ENERGY  DRINK', 34, 152); g.fillStyle = '#c8ffe9'; g.font = `500 20px ${HF}`; g.fillText('ZERO GRAVITY · ZERO SUGAR', 34, 210);
      },
      (g) => { // ARCADIA PIER
        grad(g, ['#1a0b3a', '#ff6f91']); g.save(); g.translate(400, 150); g.strokeStyle = '#ffe66d'; g.lineWidth = 3;
        g.beginPath(); g.arc(0, 0, 80, 0, TAU); g.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 80, Math.sin(a) * 80); g.stroke(); g.fillStyle = '#ffe66d'; g.beginPath(); g.arc(Math.cos(a) * 80, Math.sin(a) * 80, 7, 0, TAU); g.fill(); }
        g.restore(); g.fillStyle = '#fff'; g.font = `700 70px ${HF}`; g.fillText('ARCADIA', 28, 100); g.font = `600 24px ${HF}`; g.fillText('PIER · OPEN LATE', 32, 142);
      },
    ];
    ads.forEach((fn, i) => {
      x.save(); x.translate((i % 4) * W, Math.floor(i / 4) * H); x.beginPath(); x.rect(0, 0, W, H); x.clip();
      x.textBaseline = 'alphabetic'; fn(x); x.restore();
      x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = 6; x.strokeRect((i % 4) * W + 3, Math.floor(i / 4) * H + 3, W - 6, H - 6);
    });
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;

    function grad(g, cols) { const lg = g.createLinearGradient(0, 0, W, H); cols.forEach((c, i) => lg.addColorStop(i / (cols.length - 1), c)); g.fillStyle = lg; g.fillRect(0, 0, W, H); }
    function circles(g, n, c) { const r = new G.RNG(5); g.fillStyle = c; for (let i = 0; i < n; i++) { g.beginPath(); g.arc(r.range(250, 512), r.range(0, 256), r.range(3, 16), 0, TAU); g.fill(); } }
    function rr(g, X, Y, w, h, r, fill) { g.beginPath(); g.roundRect ? g.roundRect(X, Y, w, h, r) : g.rect(X, Y, w, h); g.fillStyle = fill; g.fill(); }
    function bottle(g, X, Y) { g.save(); g.translate(X, Y); g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.moveTo(30, 0); g.lineTo(50, 0); g.lineTo(52, 40); g.quadraticCurveTo(78, 70, 74, 120); g.lineTo(74, 200); g.quadraticCurveTo(40, 214, 6, 200); g.lineTo(6, 120); g.quadraticCurveTo(2, 70, 28, 40); g.closePath(); g.fill(); g.fillStyle = '#ff2a3d'; g.fillRect(8, 110, 64, 44); g.restore(); }
    function plane(g, X, Y) { g.save(); g.translate(X, Y); g.rotate(-0.2); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 90, 12, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(-10, 0); g.lineTo(-40, 60); g.lineTo(-20, 60); g.lineTo(30, 0); g.fill(); g.beginPath(); g.moveTo(-10, 0); g.lineTo(-30, -50); g.lineTo(-16, -50); g.lineTo(24, 0); g.fill(); g.beginPath(); g.moveTo(-80, 0); g.lineTo(-96, -30); g.lineTo(-84, -30); g.lineTo(-66, 0); g.fill(); g.restore(); }
    function burger(g, X, Y) { g.save(); g.translate(X, Y); g.fillStyle = '#f0a030'; g.beginPath(); g.ellipse(0, -30, 90, 55, 0, Math.PI, TAU); g.fill(); g.fillStyle = '#5cb82e'; g.fillRect(-92, -32, 184, 14); g.fillStyle = '#6b2a10'; g.fillRect(-88, -18, 176, 30); g.fillStyle = '#ffd93b'; g.fillRect(-90, 10, 180, 9); g.fillStyle = '#e08c2a'; g.beginPath(); g.ellipse(0, 20, 88, 30, 0, 0, Math.PI); g.fill(); g.fillStyle = '#fff6'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(-60 + i * 15, -60 + (i % 2) * 10, 4, 2, 0.4, 0, TAU); g.fill(); } g.restore(); }
    function carSil(g, X, Y) { g.save(); g.translate(X, Y); g.fillStyle = '#e8f6ff'; g.beginPath(); g.moveTo(-200, 0); g.lineTo(-196, -26); g.quadraticCurveTo(-120, -40, -70, -44); g.quadraticCurveTo(-20, -80, 50, -78); g.quadraticCurveTo(120, -60, 180, -34); g.lineTo(206, -22); g.lineTo(204, 0); g.closePath(); g.fill(); g.fillStyle = '#0b1020'; [-120, 120].forEach(wx => { g.beginPath(); g.arc(wx, 0, 30, 0, TAU); g.fill(); }); g.fillStyle = '#36e6ff'; g.fillRect(190, -26, 14, 5); g.restore(); }
  }

  // ------------------------------------------------------------ shop signs (neon)
  T.signNames = ['CAFÉ LUNA', 'PIZZA', 'NOODLE BAR', '24/7', 'BOOKS', 'DINER', 'HOTEL', 'PHARMACY', 'RECORDS', 'GYM', 'FLOWERS', 'TATTOO', 'LAUNDRY', 'TACOS', 'SUSHI', 'ARCADE', 'BAKERY', 'DONUTS', 'BARBER', 'PAWN', 'DELI', 'BURGERS', 'VINTAGE', 'PETS', 'TOYS', 'BIKES', 'SHOES', 'GROCER', 'BAR', 'RAMEN', 'KEBAB', 'POOL HALL'];
  T.signRows = 8;
  function makeSigns() {
    const W = 256, H = 96, [cv, x] = canvas(W * 4, H * T.signRows);
    const cols = ['#ff3d7f', '#36e6ff', '#ffd23f', '#7cff6b', '#c77dff', '#ff8c42'];
    T.signNames.forEach((name, i) => {
      const ox = (i % 4) * W, oy = Math.floor(i / 4) * H, c = cols[i % cols.length];
      x.fillStyle = '#0c0f16'; x.fillRect(ox, oy, W, H);
      x.strokeStyle = c; x.lineWidth = 3; x.strokeRect(ox + 6, oy + 6, W - 12, H - 12);
      x.font = `700 ${name.length > 8 ? 34 : 44}px ${HF}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.shadowColor = c; x.shadowBlur = 18; x.fillStyle = c; x.fillText(name, ox + W / 2, oy + H / 2 + 2);
      x.shadowBlur = 4; x.fillStyle = '#fff'; x.globalAlpha = 0.75; x.fillText(name, ox + W / 2, oy + H / 2 + 2); x.globalAlpha = 1; x.shadowBlur = 0;
    });
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }

  // Big hillside letters / text helper for landmarks
  T.textTexture = function (text, w, h, font, color, bg) {
    const [cv, x] = canvas(w, h);
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
    x.font = font; x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  return T;
})();
