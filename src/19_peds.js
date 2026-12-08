// ---------------------------------------------------------------------------
// PEDESTRIANS — one instanced, articulated low-poly human with a face,
// hands, shoes, and per-person variety (long hair, bun, cap, jacket,
// backpack, skirt) selected by instance attributes. Limbs are animated in
// the vertex shader, so a whole crowd is one draw call. People walk the
// sidewalk loops, cross at crosswalks, dive away from fast cars, get bowled
// over at low speed, and die as full ragdolls at high speed (19a_ragdoll).
// ---------------------------------------------------------------------------
G.Peds = (() => {
  const Pd = { list: [], cap: G.MAP === 'thai' ? 300 : 200, base: G.MAP === 'thai' ? 250 : G.MAP === 'dust' ? 45 : 150 };
  const C = G.City;
  const SKIN = ['#f1c9a5', '#e0ac82', '#c68642', '#8d5524', '#5a3a22', '#ffdbac', '#d9a27a'];
  const HAIR = ['#1a1410', '#3a2414', '#6a4422', '#b88a4a', '#d8c08a', '#8a8a8a', '#a8321e', '#222', '#4a2a1a'];
  const SHIRT = ['#cf4a45', '#ece6d8', '#8fb8c4', '#3f6f94', '#26385c', '#2f8f7f', '#dcb455', '#e08a52', '#2d4a52', '#7d5bb0', '#d9739e', '#e8d24a', '#3aa3d0', '#454a50', '#c9ccd0', '#6f9a52', '#f4f1ea', '#b8a299'];
  const PANTS = ['#2a4a78', '#2b2d42', '#3a3a3a', '#5c4b3a', '#264653', '#6c757d', '#6f86b0', '#14213d', '#a68a64', '#3d405b', '#222222', '#34507a'];
  const JACKET = ['#2b2d42', '#5c4033', '#3a5a40', '#8d0801', '#1d3557', '#6b705c', '#e9c46a', '#111111', '#b5838d'];

  // ---- body dimensions (metres, feet at y=0, facing +z). One source of truth for the mesh, the shader pivots and the ragdoll skeleton.
  const D = { hip: 0.86, knee: 0.47, ank: 0.09, lx: 0.105, sh: 1.27, sx: 0.25, el: 1.0, ex: 0.268, wr: 0.76, wx: 0.274, neck: 1.33, head: 1.52, waist: 0.96 };
  Pd.D = D;
  // ---- geometry: colour attribute encodes (bone part, material id, optional-feature id)
  // parts: 0 chest, 1 pelvis, 2 head+neck, 4/5 L upper/forearm, 6/7 R upper/forearm, 8/9/10 L thigh/shin/foot, 11/12/13 R thigh/shin/foot
  // mats: 0 shirt 1 pants 2 skin 3 hair 4 belt 5 jacket 6 black 7 dark jacket 8 white 9 cap 10 skirt 11 skin shade 12 shoe
  // opts: 16 belt (not with skirt), 1 long hair 2 bun 3 cap 4 coat panels 5 backpack 6 skirt 7 hair top 8 hoodie 9 hood 10 beanie 11 sleeves 12 fringe 13 side bag 14 shades 15 beard
  function humanGeo() {
    const g = new G.Geo({ uv: false });
    const set = (p, m, o = 0) => g.rgb(p, m, o);
    const seg = (a, b, w0, w1, d0, d1) => {
      const [ax, ay, az] = a, [bx, by, bz] = b;
      const P = [[ax - w0, ay, az - d0], [ax + w0, ay, az - d0], [ax + w0, ay, az + d0], [ax - w0, ay, az + d0], [bx - w1, by, bz - d1], [bx + w1, by, bz - d1], [bx + w1, by, bz + d1], [bx - w1, by, bz + d1]];
      const f = (i0, i1, i2, i3, n) => g.quad(P[i0], P[i1], P[i2], P[i3], n);
      f(0, 1, 2, 3, [0, 1, 0]); f(4, 7, 6, 5, [0, -1, 0]); f(0, 4, 5, 1, [0, 0, -1]); f(3, 2, 6, 7, [0, 0, 1]); f(0, 3, 7, 4, [-1, 0, 0]); f(1, 5, 6, 2, [1, 0, 0]);
    };
    const limb = (x0, y0, z0, x1, y1, z1, r0, r1) => { const sides = 6; for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * TAU, a1 = ((i + 1) / sides) * TAU, am = (a0 + a1) / 2;
      g.quad([x0 + Math.cos(a0) * r0, y0, z0 + Math.sin(a0) * r0], [x0 + Math.cos(a1) * r0, y0, z0 + Math.sin(a1) * r0], [x1 + Math.cos(a1) * r1, y1, z1 + Math.sin(a1) * r1], [x1 + Math.cos(a0) * r1, y1, z1 + Math.sin(a0) * r1], [Math.cos(am), 0, Math.sin(am)]);
    } };
    const H = D.head;
    for (const s of [1, -1]) {
      const o = s > 0 ? 0 : 3, oa = s > 0 ? 0 : 2, x = D.lx * s, sx = D.sx * s, ex = D.ex * s, wx = D.wx * s;
      // shoes: white sole, upper and toe cap in the shoe colour
      set(10 + o, 8); g.cube(x, 0.02, 0.05, 0.116, 0.04, 0.31);
      set(10 + o, 12); g.cube(x, 0.073, 0.015, 0.106, 0.066, 0.2); g.cube(x, 0.055, 0.14, 0.1, 0.05, 0.1);
      // legs (knee sphere hides the hinge gap)
      set(9 + o, 1); limb(x, D.knee, 0.01, x, D.ank + 0.03, 0, 0.07, 0.054); g.sphere(x, D.knee, 0.01, 0.073, 6, 4);
      set(8 + o, 1); limb(x, D.hip + 0.05, 0, x, D.knee, 0.01, 0.1, 0.074);
      // arms: shirt sleeve, skin forearm, chunky hand; opt 11 = long sleeve over the whole arm
      set(4 + oa, 0); limb(sx, D.sh + 0.01, 0, ex, D.el, 0, 0.064, 0.053); g.sphere(sx, D.sh - 0.005, 0, 0.074, 6, 4);
      set(4 + oa, 5, 11); limb(sx, D.sh + 0.01, 0, ex, D.el, 0, 0.073, 0.06); g.sphere(sx, D.sh - 0.005, 0, 0.082, 6, 4);
      set(5 + oa, 2); limb(ex, D.el, 0, wx, D.wr + 0.03, 0.015, 0.048, 0.04); g.sphere(ex, D.el, 0, 0.05, 6, 4);
      g.cube(wx, D.wr - 0.045, 0.02, 0.07, 0.1, 0.055); g.cube(wx - s * 0.04, D.wr - 0.03, 0.05, 0.025, 0.055, 0.03);
      set(5 + oa, 5, 11); limb(ex, D.el, 0, wx, D.wr + 0.04, 0.015, 0.058, 0.05); g.sphere(ex, D.el, 0, 0.062, 6, 4);
      set(5 + oa, 11, 11); g.cube(wx, D.wr + 0.035, 0.015, 0.092, 0.03, 0.09); // cuff
    }
    // pelvis + skirt
    set(1, 1); seg([0, D.waist, 0], [0, D.hip - 0.04, 0], 0.185, 0.195, 0.115, 0.12);
    set(1, 10, 6); limb(0, D.hip + 0.12, 0, 0, 0.5, 0, 0.17, 0.27);
    // torso
    set(0, 0); seg([0, 1.385, 0], [0, D.waist, 0], 0.215, 0.18, 0.125, 0.11);
    set(0, 4, 16); g.cube(0, D.waist - 0.005, 0, 0.372, 0.04, 0.226);
    set(0, 5, 4); seg([0, 1.395, -0.03], [0, 0.8, -0.03], 0.228, 0.205, 0.095, 0.09);
    for (const s of [1, -1]) seg([s * 0.14, 1.395, 0.078], [s * 0.125, 0.8, 0.072], 0.088, 0.078, 0.05, 0.045);
    set(0, 5, 8); seg([0, 1.395, 0], [0, 0.88, 0], 0.232, 0.212, 0.138, 0.128);
    set(0, 7, 8); g.cube(0, 1.04, 0.13, 0.2, 0.1, 0.03);
    set(0, 7, 5); g.cube(0, 1.14, -0.17, 0.28, 0.34, 0.12); g.cube(0, 1.04, -0.235, 0.2, 0.12, 0.04); for (const s of [1, -1]) g.cube(s * 0.12, 1.25, 0.0, 0.045, 0.3, 0.27);
    set(0, 7, 13); g.beam([-0.17, 1.4, 0], [0.2, 0.93, 0], 0.27, 0.045); g.cube(0.1, 0.89, -0.15, 0.24, 0.2, 0.085);
    // neck + head
    set(2, 2); limb(0, D.neck - 0.05, 0, 0, D.neck + 0.08, 0.005, 0.052, 0.046);
    g.sphere(0, H, 0.005, 0.135, 9, 7, 1.1);
    for (const s of [1, -1]) g.cube(s * 0.133, H, 0.0, 0.022, 0.05, 0.04);
    set(2, 11); g.cube(0, H - 0.005, 0.14, 0.034, 0.05, 0.04); g.cube(0, H - 0.058, 0.121, 0.056, 0.012, 0.02);
    set(2, 8); for (const s of [1, -1]) g.cube(s * 0.052, H + 0.025, 0.12, 0.05, 0.044, 0.03);
    set(2, 6); for (const s of [1, -1]) g.cube(s * 0.046, H + 0.025, 0.128, 0.026, 0.04, 0.03);
    set(2, 3); for (const s of [1, -1]) g.cube(s * 0.052, H + 0.062, 0.118, 0.062, 0.014, 0.02);
    set(2, 3, 7); g.sphere(0, H + 0.055, -0.035, 0.15, 9, 6, 0.92);
    set(2, 3, 12); g.cube(0, H + 0.098, 0.1, 0.22, 0.048, 0.07);
    set(2, 3, 1); g.cube(0, H - 0.1, -0.085, 0.3, 0.32, 0.08); for (const s of [1, -1]) g.cube(s * 0.14, H - 0.02, -0.02, 0.035, 0.2, 0.1);
    set(2, 3, 2); g.sphere(0, H + 0.18, -0.095, 0.07, 6, 4);
    set(2, 3, 15); g.cube(0, H - 0.075, 0.075, 0.2, 0.07, 0.1);
    set(2, 9, 3); g.cyl(0, H + 0.04, -0.005, 0.15, 0.075, 10, true, 0.14); g.cube(0, H + 0.055, 0.14, 0.22, 0.02, 0.12);
    set(2, 5, 10); g.sphere(0, H + 0.045, -0.015, 0.158, 9, 5, 0.95); g.cyl(0, H + 0.02, -0.015, 0.16, 0.05, 9, true); g.sphere(0, H + 0.19, -0.015, 0.03, 5, 3);
    set(2, 5, 9); g.cube(0, 1.405, -0.07, 0.27, 0.13, 0.15);
    set(2, 6, 14); g.cube(0, H + 0.025, 0.127, 0.17, 0.04, 0.025); for (const s of [1, -1]) g.cube(s * 0.136, H + 0.025, 0.03, 0.012, 0.02, 0.2);
    return g.build();
  }
  Pd.getGeo = () => Pd._geo || (Pd._geo = humanGeo());
  const f3 = v => v.toFixed(3);
  const ANIM = /* glsl */`
    float ph = aAnim.x, amp = aAnim.y, mode = aAnim.z, vr = aAnim.w;
    float part = color.r, matId = color.g, opt = color.b;
    float act = step(0.5, amp), ru = clamp((amp - 1.0) * 2.5, 0.0, 1.0);
    float thm = 0.46 + ru * 0.24, sn = sin(ph), cs = cos(ph);
    float thL = thm * sn * act;
    hipL = -thL; hipR = thL;
    float kmax = 0.95 + ru * 0.65;
    kneeL = act * (0.06 + kmax * pow(max(0.0, cs), 2.0)); kneeR = act * (0.06 + kmax * pow(max(0.0, -cs), 2.0));
    ankL = 0.3 * thL - 0.6 * kneeL; ankR = -0.3 * thL - 0.6 * kneeR;
    shL = (0.85 + ru * 0.5) * thL; shR = -shL;
    elL = -(0.22 + 0.6 * max(0.0, -shL) + ru * 0.9) * act; elR = -(0.22 + 0.6 * max(0.0, -shR) + ru * 0.9) * act;
    abL = 0.07 * act; abR = -abL;
    gTw = 0.1 * sn * act * (1.0 + ru * 0.5); gSw = 0.035 * cs * act; gLn = (0.04 + ru * 0.2) * act;
    gHy = 0.12 * sin(ph * 0.37 + vr * 20.0) * act; gHp = -0.8 * gLn + 0.03 * cos(2.0 * ph) * act;
    float bob = act * (-${f3(D.hip)} * (1.0 - cos(thL)) * (1.0 - 0.55 * ru) + ru * 0.05 * cos(2.0 * ph));
    if (mode > 0.5 && mode < 1.5) { // standing about: weight shift, breathing, looking around, sometimes on the phone
      float sw = sin(ph * 0.45 + vr * 40.0);
      kneeL = max(0.0, sw) * 0.18; kneeR = max(0.0, -sw) * 0.18; ankL = -0.5 * kneeL; ankR = -0.5 * kneeR;
      gSw = 0.03 * sw; shL = 0.05 + 0.04 * sin(ph * 0.9); shR = 0.05 - 0.04 * sin(ph * 0.9 + 1.0); elL = elR = -0.18; abL = 0.09; abR = -0.09;
      gHy = 0.5 * sin(ph * 0.31 + vr * 17.0) * sin(ph * 0.17 + vr * 5.0); gHp = 0.05 * sin(ph * 0.5); bob = 0.004 * sin(ph * 1.8);
      if (vr > 0.6 && vr < 0.85) { shR = -1.05; elR = -1.35; abR = 0.0; gHp = 0.38; gHy = 0.0; }
    }
    if (mode > 1.5 && mode < 2.5) { hipL = 0.35 * sin(ph * 3.0); hipR = -hipL; kneeL = kneeR = 0.5; ankL = ankR = 0.0; shL = -2.7 + 0.3 * sin(ph * 4.0); shR = -2.7 - 0.3 * sin(ph * 4.0); elL = elR = 0.0; abL = -0.4; abR = 0.4; gHp = -0.3; gHy = 0.0; gTw = gSw = gLn = 0.0; bob = 0.0; }
    if (mode > 2.5 && mode < 3.5) { hipL = 0.15; hipR = -0.1; kneeL = 0.3; kneeR = 0.1; ankL = ankR = 0.0; shL = -2.9; shR = -0.4; elL = -0.2; elR = -0.6; abL = -0.2; abR = 0.2; gTw = gSw = gLn = 0.0; gHy = gHp = 0.0; bob = 0.0; }
    if (mode > 3.5) { // cheering: arms up in a V, hopping
      float cb = abs(sin(ph * 9.0));
      hipL = hipR = -0.12 * cb; kneeL = kneeR = 0.15 + 0.35 * cb; ankL = ankR = -(hipL + kneeL) * 0.8;
      shL = -2.75 + 0.35 * sin(ph * 9.0); shR = -2.75 - 0.35 * sin(ph * 9.0); elL = elR = 0.3; abL = -0.28; abR = 0.28;
      bob = 0.09 * cb; gSw = 0.06 * sin(ph * 4.5); gHp = -0.25; gLn = -0.08; gHy = 0.2 * sin(ph * 3.0); gTw = 0.0;
    }
    float lng = aStyle.x, bun = aStyle.y, cap = aStyle.z, coat = aStyle.w, bag = aStyle2.x, skirt = aStyle2.y, ex = aStyle2.w;
    float hoodie = step(0.5, ex) * step(ex, 1.5), beanie = step(1.5, ex) * step(ex, 2.5), shades = step(2.5, ex) * step(ex, 3.5);
    float vis = 1.0; int oi = int(opt + 0.5);
    if (oi == 1) vis = lng; else if (oi == 2) vis = bun; else if (oi == 3) vis = cap; else if (oi == 4) vis = coat; else if (oi == 5) vis = bag * step(vr, 0.5);
    else if (oi == 6) vis = skirt; else if (oi == 7) vis = 1.0 - max(cap, beanie); else if (oi == 8 || oi == 9) vis = hoodie; else if (oi == 10) vis = beanie;
    else if (oi == 11) vis = max(coat, hoodie); else if (oi == 12) vis = step(0.35, vr) * step(vr, 0.75) * (1.0 - max(cap, beanie));
    else if (oi == 13) vis = bag * step(0.5, vr); else if (oi == 14) vis = shades; else if (oi == 15) vis = step(0.72, vr) * (1.0 - lng) * (1.0 - skirt); else if (oi == 16) vis = 1.0 - skirt;
  `;
  const ROT = /* glsl */`
    float hipL, hipR, kneeL, kneeR, ankL, ankR, shL, shR, elL, elR, abL, abR, gTw, gSw, gLn, gHy, gHp;
    vec3 rX(vec3 p, vec3 piv, float a){ p -= piv; float c = cos(a), s = sin(a); return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c) + piv; }
    vec3 rY(vec3 p, vec3 piv, float a){ p -= piv; float c = cos(a), s = sin(a); return vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c) + piv; }
    vec3 rZ(vec3 p, vec3 piv, float a){ p -= piv; float c = cos(a), s = sin(a); return vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z) + piv; }
    vec3 animate(vec3 p, float part){
      const vec3 aL = vec3(${f3(D.lx)}, ${f3(D.ank)}, 0.0), aR = vec3(-${f3(D.lx)}, ${f3(D.ank)}, 0.0), kL = vec3(${f3(D.lx)}, ${f3(D.knee)}, 0.01), kR = vec3(-${f3(D.lx)}, ${f3(D.knee)}, 0.01), hL = vec3(${f3(D.lx)}, ${f3(D.hip)}, 0.0), hR = vec3(-${f3(D.lx)}, ${f3(D.hip)}, 0.0);
      const vec3 sL = vec3(${f3(D.sx)}, ${f3(D.sh)}, 0.0), sR = vec3(-${f3(D.sx)}, ${f3(D.sh)}, 0.0), eL = vec3(${f3(D.ex)}, ${f3(D.el)}, 0.0), eR = vec3(-${f3(D.ex)}, ${f3(D.el)}, 0.0);
      const vec3 nk = vec3(0.0, ${f3(D.neck)}, 0.0), wa = vec3(0.0, ${f3(D.waist)}, 0.0);
      if (part > 9.5 && part < 10.5) p = rX(p, aL, ankL);
      if (part > 12.5 && part < 13.5) p = rX(p, aR, ankR);
      if (part > 8.5 && part < 10.5) p = rX(p, kL, kneeL);
      if (part > 7.5 && part < 10.5) p = rX(p, hL, hipL);
      if (part > 11.5 && part < 13.5) p = rX(p, kR, kneeR);
      if (part > 10.5 && part < 13.5) p = rX(p, hR, hipR);
      if (part > 4.5 && part < 5.5) p = rX(p, eL, elL);
      if (part > 3.5 && part < 5.5) { p = rX(p, sL, shL); p = rZ(p, sL, abL); }
      if (part > 6.5 && part < 7.5) p = rX(p, eR, elR);
      if (part > 5.5 && part < 7.5) { p = rX(p, sR, shR); p = rZ(p, sR, abR); }
      if (part > 1.5 && part < 2.5) { p = rY(p, nk, gHy); p = rX(p, nk, gHp); }
      if (part < 0.5 || (part > 1.5 && part < 7.5)) { p = rY(p, vec3(0.0), gTw); p = rX(p, wa, gLn); p = rZ(p, wa, gSw); }
      else if (part < 1.5) p = rY(p, vec3(0.0), -gTw * 0.6);
      return p;
    }`;
  const ATTRS = 'attribute vec3 color; attribute vec4 aAnim; attribute vec4 aStyle; attribute vec4 aStyle2; attribute vec3 aShirt; attribute vec3 aPants; attribute vec3 aSkin; attribute vec3 aHair; attribute vec3 aJacket;';

  // JS mirrors of the shader's feature switches and colours (the ragdoll bakes them into vertex colours)
  const _c = {};
  const fr = x => x - Math.floor(x);
  Pd.partVis = (oi, L, vr) => {
    const ex = L.extra || 0, hoodie = ex > 0.5 && ex < 1.5, beanie = ex > 1.5 && ex < 2.5, shades = ex > 2.5 && ex < 3.5;
    switch (oi) {
      case 0: return true; case 1: return !!L.long; case 2: return !!L.bun; case 3: return !!L.cap; case 4: return !!L.coat; case 5: return !!L.bag && vr <= 0.5; case 6: return !!L.skirt;
      case 7: return !(L.cap || beanie); case 8: case 9: return hoodie; case 10: return beanie; case 11: return !!L.coat || hoodie;
      case 12: return vr >= 0.35 && vr <= 0.75 && !(L.cap || beanie); case 13: return !!L.bag && vr >= 0.5; case 14: return shades; case 15: return vr >= 0.72 && !L.long && !L.skirt; case 16: return !L.skirt;
    }
    return true;
  };
  Pd.partCol = (m, part, y, L, vr, out) => {
    const C = (k, hex) => (_c[k + hex] || (_c[k + hex] = new THREE.Color(hex)));
    const sh = C('s', L.shirt), pa = C('p', L.pants), sk = C('k', L.skin), ha = C('h', L.hair), ja = C('j', L.jacket);
    let r = sh.r, g = sh.g, b = sh.b;
    const set = (a, c, d) => { r = a; g = c; b = d; };
    switch (m) {
      case 1: if (L.skirt && part > 7.5) set(sk.r, sk.g, sk.b); else set(pa.r, pa.g, pa.b); break;
      case 2: set(sk.r, sk.g, sk.b); break; case 3: set(ha.r, ha.g, ha.b); break; case 4: set(pa.r * 0.3 + 0.04, pa.g * 0.3 + 0.04, pa.b * 0.3 + 0.04); break;
      case 5: set(ja.r, ja.g, ja.b); break; case 6: set(0.04, 0.035, 0.04); break; case 7: set(ja.r * 0.6 + 0.05, ja.g * 0.6 + 0.05, ja.b * 0.6 + 0.05); break;
      case 8: set(0.85, 0.85, 0.85); break; case 9: set(sh.r * 0.7, sh.g * 0.7, sh.b * 0.7); break;
      case 10: if (fr(ha.r * 37 + pa.g * 11) > 0.5) set(sh.r, sh.g, sh.b); else set(pa.r * 1.2 + 0.03, pa.g * 1.2 + 0.03, pa.b * 1.2 + 0.03); break;
      case 11: set(sk.r * 0.8, sk.g * 0.62, sk.b * 0.6); break;
      case 12: { const t = L.shoe || 0; if (t < 0.5) set(0.07, 0.07, 0.08); else if (t < 1.5) set(0.88, 0.88, 0.88); else if (t < 2.5) set(sh.r * 0.9, sh.g * 0.9, sh.b * 0.9); else set(0.3, 0.2, 0.12); break; }
    }
    const k = 0.82 + 0.18 * M.clamp01((y - 0.02) / 0.48);
    out[0] = r * k; out[1] = g * k; out[2] = b * k;
  };

  function makeMaterial() {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0.0, flatShading: true });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\n ${ATTRS}\n varying vec3 vPedCol;\n ${ROT}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          ${ANIM}
          transformed = animate(transformed, part);
          transformed.y += bob;
          if (vis < 0.5) transformed = vec3(0.0);
          vec3 col = aShirt; int mi = int(matId + 0.5);
          if (mi == 1) col = (skirt > 0.5 && part > 7.5) ? aSkin : aPants;
          else if (mi == 2) col = aSkin; else if (mi == 3) col = aHair; else if (mi == 4) col = aPants * 0.3 + 0.04; else if (mi == 5) col = aJacket;
          else if (mi == 6) col = vec3(0.04, 0.035, 0.04); else if (mi == 7) col = aJacket * 0.6 + 0.05; else if (mi == 8) col = vec3(0.85); else if (mi == 9) col = aShirt * 0.7;
          else if (mi == 10) col = fract(aHair.r * 37.0 + aPants.g * 11.0) > 0.5 ? aShirt : aPants * 1.2 + 0.03;
          else if (mi == 11) col = aSkin * vec3(0.8, 0.62, 0.6);
          else if (mi == 12) { float sht = aStyle2.z; col = sht < 0.5 ? vec3(0.07, 0.07, 0.08) : sht < 1.5 ? vec3(0.88) : sht < 2.5 ? aShirt * 0.9 : vec3(0.3, 0.2, 0.12); }
          col *= 0.82 + 0.18 * smoothstep(0.02, 0.5, position.y);
          vPedCol = col;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\n varying vec3 vPedCol;')
        .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = vPedCol;');
    };
    m.customProgramCacheKey = () => 'ped3';
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    d.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\n ${ATTRS}\n ${ROT}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n ${ANIM}\n transformed = animate(transformed, part); transformed.y += bob; if (vis < 0.5) transformed = vec3(0.0);`);
    };
    d.customProgramCacheKey = () => 'pedDepth3';
    return [m, d];
  }

  const ATTR_LIST = [['aAnim', 4], ['aStyle', 4], ['aStyle2', 4], ['aShirt', 3], ['aPants', 3], ['aSkin', 3], ['aHair', 3], ['aJacket', 3]];
  Pd.init = function (scene) {
    const geo = Pd.getGeo();
    const [mat, depth] = makeMaterial();
    const n = Pd.cap;
    for (const [name, k] of ATTR_LIST) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); Pd[name] = a; geo.setAttribute(name, a); }
    const im = new THREE.InstancedMesh(geo, mat, n);
    im.customDepthMaterial = depth; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.count = 0;
    im.layers.set(2);
    scene.add(im); Pd.mesh = im;
    Pd.blocks = C.blocks.filter(b => b.kind !== 'yard');
  };

  const col = new THREE.Color();
  function setLook(p, rng) {
    const r = rng.next();
    p.look = {
      shirt: rng.pick(SHIRT), pants: rng.pick(PANTS), skin: rng.pick(SKIN), hair: rng.pick(HAIR), jacket: rng.pick(JACKET),
      long: r < 0.3 ? 1 : 0, bun: r >= 0.3 && r < 0.4 ? 1 : 0, cap: rng.chance(0.18) ? 1 : 0, coat: rng.chance(0.35) ? 1 : 0,
      bag: rng.chance(0.25) ? 1 : 0, skirt: r < 0.3 && rng.chance(0.45) ? 1 : 0,
      shoe: (q => q < 0.42 ? 0 : q < 0.72 ? 1 : q < 0.88 ? 2 : 3)(rng.next()), extra: 0, var: rng.next(),
    };
    { const q = rng.next(), L = p.look; if (!L.coat && q < 0.2) L.extra = 1; else if (!L.cap && q > 0.2 && q < 0.31) L.extra = 2; else if (q > 0.84) L.extra = 3; }
    p.build = rng.range(0.9, 1.13);
    if (G.MAP === 'moon') { // M.O.O.N.: colonists in white spacesuits (dark visor, white helmet, backpack), and the odd alien
      if (rng.chance(0.22)) { p.look = Object.assign({}, ALIEN, { shoe: 0, extra: 0, var: p.look.var }); p.alien = true; }
      else Object.assign(p.look, { shirt: '#eceef0', pants: '#dfe2e6', jacket: '#f4f5f6', skin: '#24303c', hair: '#f2f2f2', coat: 1, long: 0, bun: 0, cap: 0, skirt: 0, bag: 1, extra: 0, shoe: 0 });
    }
    writeLook(p);
  }
  // CODE GREEN: aliens in silver suits walk among the crowd; tractor beams abduct people
  const ALIEN = { shirt: '#b8c0c8', pants: '#9aa2aa', skin: '#7cdc6a', hair: '#7cdc6a', jacket: '#c8d0d8', long: 0, bun: 0, cap: 0, coat: 1, bag: 0, skirt: 0 };
  Pd.makeAlien = p => { p.look = Object.assign({}, ALIEN); p.alien = true; writeLook(p); };
  Pd.alienize = (x, z, r, f) => { for (const p of Pd.list) if (!p.alien && Math.hypot(p.x - x, p.z - z) < r && G.rand.chance(f)) Pd.makeAlien(p); };
  Pd.abduct = (x, z, r, topY) => { for (const p of Pd.list) if (p.state !== 'abduct' && !p.gone && Math.hypot(p.x - x, p.z - z) < r) { p.state = 'abduct'; p.abY = topY; } };
  function writeLook(p) {
    const i = p.i, L = p.look;
    col.set(L.shirt).toArray(Pd.aShirt.array, i * 3); col.set(L.pants).toArray(Pd.aPants.array, i * 3);
    col.set(L.skin).toArray(Pd.aSkin.array, i * 3); col.set(L.hair).toArray(Pd.aHair.array, i * 3); col.set(L.jacket).toArray(Pd.aJacket.array, i * 3);
    Pd.aStyle.array.set([L.long, L.bun, L.cap, L.coat], i * 4); Pd.aStyle2.array.set([L.bag, L.skirt, L.shoe || 0, L.extra || 0], i * 4); Pd.aAnim.array[i * 4 + 3] = L.var || 0;
    for (const [name] of ATTR_LIST) if (name !== 'aAnim') Pd[name].needsUpdate = true;
  }
  function loopFor(b, inset) { return C.pedLoop(b, inset); }
  function spawn(fx, fz, initial) {
    const rng = G.rand;
    for (let tries = 0; tries < 30; tries++) {
      const b = Pd.blocks[Math.floor(rng.next() * Pd.blocks.length)];
      if (Math.hypot(b.cx - fx, b.cz - fz) > 230) continue;
      const inset = rng.range(0.7, 2.7), loop = loopFor(b, inset);
      const seg = rng.int(0, 3), len = Math.hypot(loop[(seg + 1) % 4].x - loop[seg].x, loop[(seg + 1) % 4].z - loop[seg].z);
      const p = { b, inset, loop, seg, t: rng.range(0, len), dir: rng.chance(0.5) ? 1 : -1, speed: rng.range(1.1, 1.65), phase: rng.range(0, TAU),
        state: rng.chance(0.12) ? 'idle' : 'walk', timer: rng.range(2, 10), x: 0, z: 0, y: C.CURB, heading: 0, tilt: 0, vx: 0, vy: 0, vz: 0, scale: rng.range(0.9, 1.08), spin: 0 };
      if (p.dir < 0) p.seg = (seg + 1) % 4;
      p.i = Pd.list.length;
      Pd.list.push(p); setLook(p, rng); if (Pd.alienMode && rng.chance(0.35)) Pd.makeAlien(p);
      posOnLoop(p);
      const d = Math.hypot(p.x - fx, p.z - fz); // never pop in on screen: spawn out of the camera's view, or far away
      if (d > 170 || (!initial && (d < 28 || (d < 130 && G.CameraRig.inView(p.x, 1.5, p.z))))) { Pd.list.pop(); continue; }
      return p;
    }
    return null;
  }
  function edgeOf(p) { const a = p.loop[p.seg], b = p.loop[(p.seg + p.dir + 4) % 4]; return [a, b]; }
  function posOnLoop(p) {
    const [a, b] = edgeOf(p); const len = Math.hypot(b.x - a.x, b.z - a.z) || 1, t = Math.min(p.t, len) / len;
    p.bx = a.x + (b.x - a.x) * t; p.bz = a.z + (b.z - a.z) * t; p.heading = Math.atan2(b.x - a.x, b.z - a.z); p.len = len;
    const lat = p.lat || 0; p.x = p.bx + Math.cos(p.heading) * lat + (p.ox || 0); p.z = p.bz - Math.sin(p.heading) * lat + (p.oz || 0);
  }
  // props (lamp posts, trees, hydrants, walls) a person must not walk through
  function blocked(x, z) {
    for (const s of G.World.query(x, z, 0.6)) { if (s.noCollide || s.kind === 'ramp' || s.y0 > 1.8 || s.y1 < C.CURB + 0.3) continue; if (G.World.contains(s, x, z, 0.38)) return true; }
    return false;
  }
  // can a person stand here: on the pavement strip and clear of props
  function walkable(b, x, z, wide) { const m = Math.min(C.HXI - Math.abs(x - b.cx), C.HZI - Math.abs(z - b.cz)); return m > (wide ? -1.3 : 0.3) && m < 3.3 && !blocked(x, z); }
  const AHEAD = [0, 1, 2.2, 3.4];
  const CANDS = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 2.5, -2.5];
  // steer sideways round whatever is on the path ahead (checked a few times a second), drifting back to the line once clear
  function avoid(p, dt) {
    p.chk = (p.chk || 0) - dt;
    if (p.chk <= 0) {
      p.chk = 0.1 + G.rand.next() * 0.06;
      const hx = Math.sin(p.heading), hz = Math.cos(p.heading), px = Math.cos(p.heading), pz = -Math.sin(p.heading); let best = p.latT || 0, bs = 1e9;
      for (let pass = 0; pass < 2 && bs > 1e8; pass++) for (const c of CANDS) { // second pass may step out round a kiosk-sized obstacle
        if (!pass && Math.abs(c) > 1.5) continue;
        let ok = true;
        for (const ah of AHEAD) { const al = Math.min(p.len, p.t + ah * (p.state === 'run' ? 1.8 : 1)); const ax = p.bx + hx * (al - p.t) + px * c, az = p.bz + hz * (al - p.t) + pz * c; if (!walkable(p.b, ax, az, pass)) { ok = false; break; } }
        if (!ok) continue;
        const sc = Math.abs(c - (p.lat || 0)) + Math.abs(c) * 0.6; if (sc < bs) { bs = sc; best = c; }
      }
      p.latT = best;
    }
    { const d = (p.latT || 0) - (p.lat || 0), mx = (p.state === 'run' ? 3.2 : 1.7) * dt; p.lat = (p.lat || 0) + (d > mx ? mx : d < -mx ? -mx : d); }
  }
  function flip(p) { p.lat = -(p.lat || 0); p.latT = -(p.latT || 0); p.seg = (p.seg + p.dir + 4) % 4; p.dir = -p.dir; p.t = Math.max(0, p.len - p.t); posOnLoop(p); }
  function fleeFrom(p, x, z) { if (p.state === 'cross') return; if ((p.x - x) * Math.sin(p.heading) + (p.z - z) * Math.cos(p.heading) < 0) flip(p); p.state = 'run'; p.timer = G.rand.range(4, 8); }

  Pd.roadObstacles = function () {
    const out = Pd._obs || (Pd._obs = []); out.length = 0;
    for (const p of Pd.list) if (p.state === 'cross') out.push({ x: p.x, z: p.z, hw: 0.4, hl: 0.4, state: 'ped', y: p.y });
    return out;
  };

  // killed people leave the crowd and become ragdolls
  Pd.kill = function (p, vx, vz, sp, hitY) {
    if (p.gone) return;
    p.gone = true;
    G.Ragdoll.spawn(p, vx, vz, sp, hitY);
    G.FX.blood(p.x, p.y + 1, p.z, vx, vz, Math.min(1.6, 0.6 + sp / 30));
    G.Save.data.stats.kills++;
    G.events.emit('pedKilled', { x: p.x, y: p.y, z: p.z, speed: sp });
    for (const q of Pd.list) { if (q === p || q.gone) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < 32 && (q.state === 'walk' || q.state === 'idle' || q.state === 'wait')) fleeFrom(q, p.x, p.z); }
  };
  Pd.blast = function (x, z, r, power) {
    for (const p of Pd.list) {
      if (p.gone) continue;
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) + 0.01; if (d > r) continue;
      const f = (1 - d / r) * 18 * power;
      Pd.kill(p, dx / d * f, dz / d * f, f + 4, 0.9);
    }
  };
  G.events.on('explosion', e => Pd.blast(e.x, e.z, 10 * e.power, e.power));

  // crowds cheer a big jump that lands near them
  Pd.cheer = function (x, z, r = 45) {
    for (const p of Pd.list) if ((p.state === 'walk' || p.state === 'idle' || p.state === 'wait') && Math.hypot(p.x - x, p.z - z) < r && G.rand.chance(0.8)) { p.state = 'cheer'; p.timer = G.rand.range(2.2, 3.8); p.heading = Math.atan2(x - p.x, z - p.z); p.phase = G.rand.range(0, 6); }
  };
  Pd.update = function (dt, player) {
    const fx = player.pos.x, fz = player.pos.z;
    const target = Math.min(Pd.cap, Math.round(Pd.base * (G.Save.settings.peds || 1)));
    if (!Pd.inited) { Pd.inited = true; for (let k = 0; k < target; k++) spawn(fx, fz, true); }
    for (let k = 0; k < 2 && Pd.list.length < target; k++) spawn(fx, fz, false);
    const vx = player.vel.x, vz = player.vel.z, sp = player.speed;
    for (let i = Pd.list.length - 1; i >= 0; i--) {
      const p = Pd.list[i];
      if (p.gone) { removeAt(i); continue; }
      const dxp = p.x - fx, dzp = p.z - fz, dist = Math.hypot(dxp, dzp);
      if (dist > 180 && !G.CameraRig.inView(p.x, 1, p.z)) { removeAt(i); continue; }
      if ((p.state === 'walk' || p.state === 'idle' || p.state === 'wait' || p.state === 'cross' || p.state === 'run') && dist < 30 && sp > 6 && Math.abs(player.pos.y - p.y) < 2.5) {
        const tc = -(dxp * vx + dzp * vz) / (sp * sp);
        const cx = dxp + vx * tc, cz = dzp + vz * tc, cd = Math.hypot(cx, cz);
        if (tc > -0.1 && tc < 1.1 && cd < player.hw + 1.4 && G.rand.chance(0.85)) {
          const side = (vx * dzp - vz * dxp) > 0 ? 1 : -1;
          const nx = -vz / sp * side, nz = vx / sp * side;
          p.state = 'dive'; p.timer = 0.75; p.vx = -nx * 5.5; p.vz = -nz * 5.5; p.heading = Math.atan2(p.vx, p.vz); p.vy = 2.2;
        }
      }
      if (p.state === 'walk' || p.state === 'idle' || p.state === 'cheer' || p.state === 'wait') { if (dist < 35 && G.Police.wanted() >= 3 && G.rand.chance(dt * 2)) fleeFrom(p, fx, fz); }
      if (p.state !== 'knocked' && p.state !== 'down' && dist < 3.6 && Math.abs(player.pos.y - p.y) < 1.8 && sp > 2) {
        const ca = Math.cos(player.heading), sa = Math.sin(player.heading);
        const lx = dxp * ca - dzp * sa, lz = dxp * sa + dzp * ca;
        if (Math.abs(lx) < player.hw + 0.3 && Math.abs(lz) < player.hl + 0.3) {
          player.vel.x *= 0.97; player.vel.z *= 0.97;
          G.events.emit('pedHit', { x: p.x, y: p.y, z: p.z, speed: sp });
          if (sp > 7) { Pd.kill(p, vx, vz, sp, 0.55); removeAt(i); continue; }
          p.state = 'knocked'; p.timer = 0; p.vx = vx * 0.85 + G.rand.range(-1.5, 1.5); p.vz = vz * 0.85 + G.rand.range(-1.5, 1.5); p.vy = 3 + sp * 0.12; p.spin = G.rand.range(6, 11) * (G.rand.chance(0.5) ? 1 : -1);
        }
      }
      step(p, dt);
      writeInstance(p, i, dt);
    }
    Pd.mesh.count = Pd.list.length;
    Pd.mesh.instanceMatrix.needsUpdate = true; Pd.aAnim.needsUpdate = true;
  };
  function removeAt(i) {
    const last = Pd.list.length - 1;
    if (i !== last) {
      const q = Pd.list[last]; Pd.list[i] = q; q.i = i;
      for (const [name, k] of ATTR_LIST) { const a = Pd[name].array; for (let c = 0; c < k; c++) a[i * k + c] = a[last * k + c]; Pd[name].needsUpdate = true; }
    }
    Pd.list.pop();
  }

  function step(p, dt) {
    switch (p.state) {
      case 'abduct': p.y += 6 * dt; p.tilt += dt * 1.5; p.phase += dt * 5; if (p.y > p.abY) p.gone = true; break;
      case 'cheer': // arms up for a stunt, facing the car
        p.phase += dt; p.timer -= dt; if (p.timer <= 0) { p.state = 'walk'; p.timer = G.rand.range(8, 25); }
        break;
      case 'idle':
        p.phase += dt; p.timer -= dt; if (p.timer <= 0) { p.state = 'walk'; p.timer = G.rand.range(8, 25); }
        break;
      case 'walk': case 'run': {
        const v = p.state === 'run' ? 4.2 : p.speed;
        const lo = p.lat || 0, oh = p.heading, seg0 = p.seg;
        p.t += v * dt; p.phase += dt * v * (p.state === 'run' ? 2.3 : 4.0);
        if (p.state === 'run') { p.timer -= dt; if (p.timer <= 0) p.state = 'walk'; }
        if (p.t >= p.len) {
          p.t -= p.len; p.seg = (p.seg + p.dir + 4) % 4;
          if (G.rand.chance(0.22)) { if (startCross(p)) return; }
          if (G.rand.chance(0.08) && p.state === 'walk') { p.state = 'idle'; p.timer = G.rand.range(2, 7); }
        }
        posOnLoop(p);
        if (p.seg !== seg0 && lo) { p.ox = (p.ox || 0) + (Math.cos(oh) - Math.cos(p.heading)) * lo; p.oz = (p.oz || 0) + (Math.sin(p.heading) - Math.sin(oh)) * lo; } // keep the sidestep continuous round a corner, then let it ease out
        avoid(p, dt); posOnLoop(p);
        if (p.ox) { const k = Math.exp(-2.5 * dt); p.ox *= k; p.oz *= k; if (Math.abs(p.ox) + Math.abs(p.oz) < 0.02) p.ox = p.oz = 0; }
        break;
      }
      case 'wait': { // stand at the kerb until the lights stop the cars
        p.phase += dt; p.wt -= dt;
        if (p.wt <= 0) { p.state = 'walk'; p.t = 0; p.lat = p.latT = 0; posOnLoop(p); break; }
        if (canGo(p)) { p.state = 'cross'; p.ct = 0; }
        break;
      }
      case 'cross': {
        p.ct += p.speed * 1.15 * dt; p.phase += dt * p.speed * 1.15 * 4.0;
        const t = Math.min(1, p.ct / p.clen);
        p.x = p.cx0 + (p.cx1 - p.cx0) * t; p.z = p.cz0 + (p.cz1 - p.cz0) * t; p.y = M.lerp(C.CURB, 0, Math.min(1, Math.min(t, 1 - t) * 6));
        if (t >= 1) { p.b = p.nb; p.loop = loopFor(p.b, p.inset); p.seg = p.nseg; p.t = 0; p.state = 'walk'; p.y = C.CURB; p.lat = p.latT = 0; p.ox = p.oz = 0; posOnLoop(p); }
        break;
      }
      case 'dive':
        p.timer -= dt; { const nx = p.x + p.vx * dt, nz = p.z + p.vz * dt; if (blocked(nx, nz)) { p.vx = p.vz = 0; } else { p.x = nx; p.z = nz; } } p.vx *= 1 - 2.5 * dt; p.vz *= 1 - 2.5 * dt;
        p.tilt = M.damp(p.tilt, 1.45, 9, dt); p.phase += dt;
        if (p.timer <= 0) { p.state = 'down'; p.timer = 1.4; }
        break;
      case 'knocked':
        p.timer += dt; p.vy -= 20 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; p.tilt += p.spin * dt; p.phase += dt * 4;
        { const gh = G.World.groundHeight(p.x, p.z, p.y + 0.5); if (p.y < gh) { p.y = gh; p.vy = Math.abs(p.vy) > 3 ? -p.vy * 0.3 : 0; p.vx *= 0.6; p.vz *= 0.6; p.spin *= 0.5; if (Math.abs(p.vy) < 0.5 && Math.hypot(p.vx, p.vz) < 0.8) { p.state = 'down'; p.timer = 2.6; p.tilt = Math.sin(p.tilt) >= 0 ? 1.5 : -1.5; } } }
        break;
      case 'down':
        p.timer -= dt; p.tilt = M.damp(p.tilt, p.tilt >= 0 ? 1.5 : -1.5, 6, dt);
        if (p.timer <= 0) { p.state = 'getup'; p.timer = 0.7; }
        break;
      case 'getup':
        p.timer -= dt; p.tilt = M.damp(p.tilt, 0, 7, dt);
        if (p.timer <= 0) { p.tilt = 0; rejoin(p); p.state = 'run'; p.timer = 3; }
        break;
    }
  }
  // cross only while the lights hold the cars on that road, and for long enough to get over
  function canGo(p) { if (!p.node) return true; const T = (p.clen || 16) / (p.speed * 1.15) + 1.5; return C.signal(p.node, p.axis, G.time) === 'R' && C.signal(p.node, p.axis, G.time + T) === 'R'; }
  function startCross(p) {
    const corner = p.loop[p.seg];
    const ux = Math.sign(Math.round(corner.x - p.b.cx)), uz = Math.sign(Math.round(corner.z - p.b.cz));
    const alongX = G.rand.chance(0.5);
    const nbx = alongX ? p.b.bi + ux : p.b.bi, nbz = alongX ? p.b.bj : p.b.bj + uz;
    const nb = C.blockAt(C.rx(nbx) + 1, C.rz(nbz) + 1);
    if (!nb || nb.kind === 'yard' || !Pd.blocks.includes(nb)) return false;
    const nl = loopFor(nb, p.inset);
    let best = 0, bd = 1e9; nl.forEach((c, k) => { const d = Math.hypot(c.x - corner.x, c.z - corner.z); if (d < bd) { bd = d; best = k; } });
    if (bd > 40) return false;
    const node = C.nodeAt(ux > 0 ? p.b.bi + 1 : p.b.bi, uz > 0 ? p.b.bj + 1 : p.b.bj);
    p.node = node && node.degree > 2 ? node : null; p.axis = alongX ? 'NS' : 'EW';
    p.state = 'cross'; p.x = corner.x; p.z = corner.z; p.lat = p.latT = 0; p.ox = p.oz = 0; p.cx0 = corner.x; p.cz0 = corner.z; p.cx1 = nl[best].x; p.cz1 = nl[best].z; p.ct = 0; p.clen = bd; p.nb = nb; p.nseg = best;
    p.heading = Math.atan2(p.cx1 - p.cx0, p.cz1 - p.cz0);
    if (p.node && !canGo(p)) { p.state = 'wait'; p.wt = 22; }
    return true;
  }
  function rejoin(p) {
    let best = 0, bd = 1e9;
    for (let s = 0; s < 4; s++) { const a = p.loop[s], b = p.loop[(s + 1) % 4]; const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz; const t = M.clamp01(((p.x - a.x) * dx + (p.z - a.z) * dz) / l2); const d = Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z); if (d < bd) { bd = d; best = s; p._t = t * Math.sqrt(l2); } }
    const ox = p.x, oz = p.z; p.dir = 1; p.seg = best; p.t = p._t; p.lat = p.latT = 0; p.ox = p.oz = 0; posOnLoop(p); p.ox = ox - p.x; p.oz = oz - p.z; p.x = ox; p.z = oz; p.y = C.CURB;
  }

  const Mm = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = new THREE.Vector3(), P = new THREE.Vector3();
  function writeInstance(p, i, dt) {
    if (p.hd === undefined) p.hd = p.heading; else { let d = p.heading - p.hd; d -= TAU * Math.round(d / TAU); p.hd += d * Math.min(1, (p.state === 'dive' ? 25 : 9) * dt); }
    E.set(p.tilt, p.hd, 0, 'YXZ'); Q.setFromEuler(E); S.set(p.scale * (p.build || 1), p.scale, p.scale * (p.build || 1)); P.set(p.x, p.y + Math.abs(Math.sin(p.tilt)) * 0.14, p.z);
    Mm.compose(P, Q, S); Pd.mesh.setMatrixAt(i, Mm);
    const a = Pd.aAnim.array;
    const mode = (p.state === 'idle' || p.state === 'wait') ? 1 : (p.state === 'dive' || p.state === 'knocked' || p.state === 'abduct') ? 2 : (p.state === 'down' || p.state === 'getup') ? 3 : p.state === 'cheer' ? 4 : 0;
    a[i * 4] = p.phase; a[i * 4 + 1] = p.state === 'run' ? 1.4 : mode === 0 ? 1 : 0; a[i * 4 + 2] = mode; a[i * 4 + 3] = p.look.var || 0;
  }
  return Pd;
})();
