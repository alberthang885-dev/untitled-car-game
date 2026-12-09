// ---------------------------------------------------------------------------
// NUBTHONG'S SANCTUARY — Thailand-themed story map.
//  * Unlock: reach wanted 15 on any map, then buy the $100,000 plane ticket to
//    a "Random Location" in Map Select (24_ui.js).
//  * A golden-hour city with palm-lined streets, gold-roofed temples (wat) and
//    chedi stupas. Nubthong is on the radio instead of the army operator.
//  * Nubthong: wanted 15 invites you to his home (24m_switch.js);
//    wanted 20 opens his ten games there;
//    beat all ten for Nubthong's Car (a Unique).
// ---------------------------------------------------------------------------
G.Thai = (() => {
  const TH = { on: G.MAP === 'thai' };
  TH.MILESTONES = [
    { lv: 2, line: "WELCOME TO MY SANCTUARY!", sub: 'THE POLICE HERE WORK FOR ME', color: '#ffcc33', who: 'nubthong' },
    { lv: 3, line: 'CHOPPER UP!', sub: 'I CAN SEE YOU FROM HERE', color: '#6aa8ff', who: 'nubthong' },
    { lv: 5, line: 'SEND THE ARMY!', sub: 'NOBODY OUTDRIVES NUBTHONG', color: '#c8d860', who: 'nubthong' },
    { lv: 7, line: 'TANKS!', sub: 'OKAY THIS IS GETTING SERIOUS', color: '#ff5a64', who: 'nubthong' },
    { lv: 10, line: 'STILL GOING?!', sub: 'FIVE MORE AND I\'LL BE IMPRESSED', color: '#ffa53c', who: 'nubthong' },
    { lv: 12, line: 'ORBITAL BARRAGE!', sub: 'I CALLED IN A FAVOUR', color: '#6aff8a', who: 'nubthong' },
    { lv: 15, line: 'FIFTEEN?!', sub: 'OKAY. COME TO MY HOUSE.', color: '#c77dff', who: 'nubthong' },
    { lv: 19, line: 'ONE MORE LEVEL!', sub: 'NOBODY HAS EVER HIT TWENTY.', color: '#ff3d8b', who: 'nubthong' },
  ];

  // Nubthong's own car: a Mythic that is never in a case and never at the dealer
  { const base = G.Vehicles.get('vanta').body, B = JSON.parse(JSON.stringify(base));
    Object.assign(B, { L: 4.7, W: 2.04, clear: 0.1, WB: 2.74, wheelR: 0.36, wheelW: 0.32, rearWheelW: 0.37, track: 0.89,
      top: [[0, 0.82], [0.1, 0.9], [0.24, 0.98], [0.38, 1.08], [0.5, 1.1], [0.62, 1.02], [0.74, 0.78], [0.9, 0.62], [1, 0.48]], belt: [0.82, 0.62], tumble: 0.7, plan: [0.1, 0.22], flare: 0.08, ws: [0.55, 0.72], rw: [0.32, 0.42], side: [0.38, 0.64] });
    G.Vehicles.add('nubthong', { name: "NUBTHONG'S CAR", maker: 'NUBTHONG', cls: 'HYPERCAR', rarity: 'unique', event: 'nubthong', price: 400000, paint: '#0f5a3c', accent: '#e8b020',
      desc: 'Given, not won. The fastest thing in the Sanctuary, in temple green and gold. Do not scratch it.',
      body: B,
      parts: { head: 'slim', tail: 'bar', wing: 'big', canards: true, diffuser: true, splitter: true, sideIntake: true, louvres: true, exhaust: 'quad', rims: 'aero', caliper: '#e8b020', midEngine: true, mirrors: true },
      stats: { topSpeed: 118, accel: 18.5, brake: 33, grip: 15, turn: 2.1, drift: 0.62, driftGrip: 1.7, driftAngle: 0.5, nitro: 6.5, nitroAccel: 14.5, mass: 1380, drive: 'AWD' },
      sound: { cyl: 10, base: 1.0, rough: 0.28, whine: 0.1 } }); }

  // ------------------------------------------------------------ Nubthong talks to you: a pixel portrait + his line
  // o = { text, car (show his car card), btn, done }. Pauses the game while it is up when a run is live.
  // v2.6.3: also used by the Chief: o.who / o.name / o.carId / o.carName / o.carSub / o.frame override the Nubthong defaults
  TH.say = function (o) {
    const who = o.who || 'nubthong', carId = o.carId || 'nubthong';
    const Gm = G.Game, live = Gm.state === 'play'; if (live) { Gm.state = 'cine'; G.Player.enabled = false; }
    const el = document.createElement('div'); el.id = 'nubGift';
    el.style.cssText = 'position:fixed;inset:0;z-index:75;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 40%,rgba(30,40,64,.92),rgba(6,8,12,.96))';
    el.innerHTML = `<div style="display:flex;gap:28px;align-items:center;max-width:860px;padding:28px;color:#f6ecd8">
      <canvas width="32" height="35" style="width:224px;height:245px;image-rendering:pixelated;background:#e9e4d6;border:3px solid ${o.frame || '#2f5fc0'}"></canvas>
      <div style="flex:1"><div class="nt" style="margin-bottom:12px"></div>
        <div style="font-size:19px;line-height:1.5">${o.text}</div>
        ${o.car ? `<div style="display:flex;align-items:center;gap:16px;margin:18px 0"><img class="ci" style="width:220px;height:124px;object-fit:contain;background:#141822;border:2px solid #2f3a58"><div><div style="color:#ff5fc8;font-size:12px;letter-spacing:.16em">UNIQUE</div><div style="font-size:22px;font-weight:800">${o.carName || "NUBTHONG'S CAR"}</div><div style="color:#c8b898;font-size:13px">${o.carSub || 'Top speed beats every other car in the game.'}</div></div></div>` : '<div style="height:18px"></div>'}
        <button class="btn primary">${o.btn || 'OKAY'}</button></div></div>`;
    const cv = el.querySelector('canvas'); let k = 0, words = (o.text.match(/\S+/g) || []).length; G.HUD.drawOp(cv, true, who, 0);
    const talk = setInterval(() => { k++; G.HUD.drawOp(cv, k < words * 2.2 && (k % 3) !== 2, who, k); }, 105);
    el.querySelector('.nt').appendChild(G.Pix.canvas(null, o.name || 'NUBTHONG', 5, '#ffcc33', '#0b0d12'));
    if (o.car) try { el.querySelector('.ci').src = G.CarThumb(carId); } catch (e) {}
    document.body.appendChild(el);
    const done = () => {
      clearInterval(talk); document.removeEventListener('keydown', key, true); el.remove(); G.Audio && G.Audio.ui && G.Audio.ui('ok');
      if (live) { Gm.state = 'play'; G.Player.enabled = true; Gm.last = performance.now(); }
      o.done && o.done();
    };
    const key = e => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(); } };
    setTimeout(() => document.addEventListener('keydown', key, true), 700); // don't let a held key skip it
    el.querySelector('button').addEventListener('click', done);
  };
  // the Switch games open at wanted 20; saves from before the wanted-15 invite (unlocked at 20) count as ready
  TH.ready = () => { const sv = G.Save.data; return !!(sv.nub20 || (sv.unlocked && sv.unlocked.nswitch && !sv.nubInvite)); };
  // wanted 15: he invites you to his home
  TH.invite = function () {
    const sv = G.Save.data; sv.unlocked = sv.unlocked || {}; if (sv.unlocked.nswitch) return;
    sv.unlocked.nswitch = Date.now(); sv.nubInvite = Date.now(); G.Save.saveNow();
    TH.say({ text: '"Wanted FIFTEEN? In MY sanctuary? Okay, you can drive.<br>Come and meet me at my home. Beat me in my games and my car is yours."', car: true, btn: "I'M COMING",
      done: () => G.HUD.toast && G.HUD.toast("NUBTHONG'S SWITCH unlocked in Map Select") });
  };
  // wanted 20: his games open
  TH.gift = function () {
    const sv = G.Save.data; if (sv.nub20) return; sv.unlocked = sv.unlocked || {}; sv.unlocked.nswitch = sv.unlocked.nswitch || Date.now(); sv.nub20 = Date.now(); G.Save.saveNow();
    TH.say({ text: '"TWENTY?! Nobody has ever hit twenty.<br>Fine. Come to my home: you can play against me in my games now. All ten of them."', car: true, btn: 'CHALLENGE ACCEPTED',
      done: () => G.HUD.toast && G.HUD.toast("NUBTHONG'S GAMES are open in his Switch map") });
  };
  G.events.on('wanted', e => { if (!TH.on || G.Game.state !== 'play' || (G.Tutorial && G.Tutorial.active)) return;
    if (e.level >= 20) setTimeout(() => TH.gift(), 1800); else if (e.level >= 15) setTimeout(() => TH.invite(), 1800); });
  // ------------------------------------------------------------ Bangkok: tuk-tuks, pink taxis, packed streets
  { const V = G.Vehicles, base = V.get('t_sedan').stats;
    V.add('t_tuktuk', { name: 'Tuk-tuk', traffic: true, body: { L: 3.0, W: 1.42, clear: 0.2, WB: 1.95, wheelZ: 0, track: 0.58, wheelR: 0.25, wheelW: 0.15,
      top: [[0, 0.8], [0.04, 0.95], [0.1, 1.82], [0.92, 1.86], [0.97, 1.8], [1, 0.95]], belt: [0.9, 0.9], tumble: 0.92, plan: [0.08, 0.12], flare: 0, bumper: [0.3, 0.3], crown: 0.06, ws: [0.06, 0.16], rw: [0, 0.02], side: [0.14, 0.9], bPillar: 0 },
      parts: { head: 'round', tail: 'square', rims: 'steel' }, colors: ['#1f5fbf', '#17a05a', '#d62a2a', '#f0b020', '#7a3ac8'],
      stats: Object.assign({}, base, { topSpeed: 30, accel: 5, mass: 450 }) });
    V.add('t_bkktaxi', { name: 'Bangkok Taxi', traffic: true, body: V.get('cab').body, parts: { head: 'square', tail: 'square', taxiSign: true, rims: 'steel' }, colors: ['#ff4f9e', '#ff4f9e', '#ff4f9e', '#2fb85a', '#f2d21a'], stats: base });
  }
  if (!TH.on) return TH;
  G.Traffic.MODEL_IDS.push(['t_tuktuk', 34], ['t_bkktaxi', 30]);
  for (const m of G.Traffic.MODEL_IDS) if (m[0] === 't_taxi') m[1] = 0;
  G.Traffic.maxMoving = 165; G.Traffic.target = 150;

  // ------------------------------------------------------------ skytrain, wire poles, neon signs
  const NEON = ['#ff3d8b', '#ffd23d', '#3df2ff', '#7dff5a', '#ff7a2a', '#c86bff', '#ffffff'];
  TH.init = function (scene) {
    const C = G.City, rng = new G.RNG(808);
    const st = new G.Geo({}), sg = new G.Geo({});
    const solid = (o) => G.World.add(Object.assign({ noCamera: true }, o));
    const ok = e => !e.a.island && !e.b.island;
    // the skytrain runs above the busiest east-west avenue
    const rows = new Map();
    for (const e of C.edges) if (ok(e) && Math.abs(e.uz) < 0.01) { const k = Math.round(e.z0); rows.set(k, (rows.get(k) || 0) + e.L - Math.abs(e.z0) * 0.3); }
    let zRow = 0, best = -1e9; for (const [k, v] of rows) if (v > best) { best = v; zRow = k; }
    let xMin = 1e9, xMax = -1e9;
    const DECK = 10.4, TOP = DECK + 1.1;
    for (const e of C.edges) {
      if (!ok(e) || Math.abs(e.uz) > 0.01 || Math.round(e.z0) !== zRow) continue;
      const xa = Math.min(e.x0, e.x0 + e.ux * e.L), xb = Math.max(e.x0, e.x0 + e.ux * e.L);
      xMin = Math.min(xMin, xa); xMax = Math.max(xMax, xb);
      st.color('#b8b4ac'); st.box((xa + xb) / 2, DECK, zRow, xb - xa + 0.02, 1.1, 9.4);
      st.color('#8e8a84'); st.box((xa + xb) / 2, TOP, zRow - 4.5, xb - xa + 0.02, 0.9, 0.3); st.box((xa + xb) / 2, TOP, zRow + 4.5, xb - xa + 0.02, 0.9, 0.3);
      solid({ kind: 'box', cx: (xa + xb) / 2, cz: zRow, hx: (xb - xa) / 2, hz: 4.7, rot: 0, y0: DECK, y1: TOP, surf: 'concrete' });
      for (let x = xa + 12; x < xb - 10; x += 24) {
        for (const sz of [-1, 1]) { const pz = zRow + sz * (C.HR + 1.3); st.color('#c8c4bc'); st.cyl(x, 0, pz, 0.7, DECK, 10); solid({ kind: 'cyl', cx: x, cz: pz, r: 0.7, y0: 0, y1: DECK, surf: 'concrete' }); }
        st.color('#b0aca4'); st.box(x, DECK - 1.2, zRow, 1.4, 1.2, (C.HR + 1.3) * 2 + 1.4);
      }
      if (e.L > 90) { const x = (xa + xb) / 2; st.color('#d9d4c8'); st.box(x, TOP, zRow, 46, 4.2, 13); st.color('#1d6e4a'); st.box(x, TOP + 4.2, zRow, 48, 0.6, 14); st.color('#2a2f36'); for (let k = -20; k <= 20; k += 4) st.box(x + k, TOP + 1.4, zRow - 6.52, 2.6, 1.6, 0.06); }
    }
    // concrete poles on one side of every street, strung with sagging cable bundles and hung with shop signs
    for (const e of C.edges) {
      if (!ok(e) || e.L < 30 || (Math.abs(e.uz) < 0.01 && Math.round(e.z0) === zRow)) continue;
      const side = rng.chance(0.5) ? 1 : -1, off = C.HR + 0.55, pts = [];
      for (let s = 9; s < e.L - 9; s += rng.range(22, 30)) pts.push([e.x0 + e.ux * s + e.rx * off * side, e.z0 + e.uz * s + e.rz * off * side]);
      for (let i = 0; i < pts.length; i++) {
        const [x, z] = pts[i];
        st.color('#9c978e'); st.cyl(x, 0, z, 0.2, 9.2, 6, true, 0.14); st.color('#6a665e'); st.beam([x - e.ux * 0.9, 8.4, z - e.uz * 0.9], [x + e.ux * 0.9, 8.4, z + e.uz * 0.9], 0.12);
        solid({ kind: 'cyl', cx: x, cz: z, r: 0.24, y0: 0, y1: 9, surf: 'metal' });
        if (rng.chance(0.65)) { // vertical shop sign sticking out over the pavement
          const c = rng.pick(NEON), h = rng.range(1.8, 3.2), y0 = rng.range(3.2, 4.6), ox = x - e.rx * side * 0.9, oz = z - e.rz * side * 0.9;
          sg.color(c); sg.box(ox, y0, oz, Math.abs(e.ux) > 0.5 ? 0.16 : 0.95, h, Math.abs(e.ux) > 0.5 ? 0.95 : 0.16);
          sg.color('#fff8e0'); for (let k = 0; k < 3; k++) sg.box(ox - e.rx * side * 0.02, y0 + 0.35 + k * (h - 0.5) / 3, oz - e.rz * side * 0.02, Math.abs(e.ux) > 0.5 ? 0.18 : 0.5, 0.32, Math.abs(e.ux) > 0.5 ? 0.5 : 0.18);
        }
        if (i + 1 < pts.length) {
          const [x2, z2] = pts[i + 1];
          st.color('#15161a');
          for (let w = 0; w < 4; w++) {
            const y = 8.3 - w * 0.28, sag = 0.7 + w * 0.25 + rng.range(0, 0.4), jx = (w - 1.5) * 0.12 * e.rx, jz = (w - 1.5) * 0.12 * e.rz;
            let px = x + jx, py = y, pz = z + jz;
            for (let k = 1; k <= 5; k++) { const u = k / 5, nx = x + (x2 - x) * u + jx, nz = z + (z2 - z) * u + jz, ny = y - sag * 4 * u * (1 - u); st.beam([px, py, pz], [nx, ny, nz], 0.035); px = nx; py = ny; pz = nz; }
          }
        }
      }
    }
    const sm = new THREE.Mesh(st.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
    sm.castShadow = true; sm.receiveShadow = true; sm.frustumCulled = false; scene.add(sm);
    const nm = new THREE.Mesh(sg.build(), new THREE.MeshBasicMaterial({ vertexColors: true }));
    nm.frustumCulled = false; scene.add(nm);
    // two trains shuttle along the line in opposite directions
    if (xMax > xMin) {
      const tg = new G.Geo({});
      for (let k = 0; k < 4; k++) {
        const x = k * 14.6 - 21.9;
        tg.color('#e9ecef'); tg.box(x, 0.5, 0, 14, 3.0, 3.0);
        tg.color('#1e8a4c'); tg.box(x, 0.9, 0, 14.04, 0.45, 3.04); tg.color('#1d4fa8'); tg.box(x, 1.35, 0, 14.04, 0.18, 3.04);
        tg.color('#20262e'); tg.box(x, 2.0, 0, 13.2, 0.9, 3.06);
        tg.color('#5a5e66'); tg.box(x, 0, 0, 12, 0.5, 2.4);
      }
      const tgeo = tg.build(), tmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.3 });
      TH.trains = [-1, 1].map((d, i) => { const m = new THREE.Mesh(tgeo, tmat); m.castShadow = true; m.frustumCulled = false; scene.add(m); return { m, z: zRow + d * 2.1, x: i ? xMax - 40 : xMin + 40, dir: d, wait: 0 }; });
      TH.line = { xMin: xMin + 32, xMax: xMax - 32, y: TOP };
    }
    TH.skyZ = zRow;
  };
  TH.update = function (dt) {
    if (!TH.trains) return;
    const L = TH.line;
    for (const t of TH.trains) {
      if (t.wait > 0) { t.wait -= dt; continue; }
      t.x += t.dir * 17 * dt;
      if (t.x > L.xMax) { t.x = L.xMax; t.dir = -1; t.wait = 4; } else if (t.x < L.xMin) { t.x = L.xMin; t.dir = 1; t.wait = 4; }
      t.m.position.set(t.x, L.y, t.z);
    }
  };

  // ------------------------------------------------------------ golden hour, always
  const sky = G.Sky, su = sky.update;
  sky.update = function (dt, focus) { sky.mode = 'fixed'; sky.hour = 17.0; su.call(sky, dt, focus); TH.update(dt); };

  // ------------------------------------------------------------ temples: an ordination hall with stacked gold-trimmed roofs, and a chedi
  const C = G.City, GOLD = '#e8b020', RED = '#b8281e', CREAM = '#f3e6c8';
  function gable(fb, cx, y, cz, w, d, h, color, trim) { // a pitched roof along x: two slopes and two gable ends
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, yt = y + h, l = Math.hypot(d / 2, h), ny = (d / 2) / l, nz = h / l;
    fb.color(color);
    fb.quad([x0, y, z0], [x0, yt, cz], [x1, yt, cz], [x1, y, z0], [0, ny, -nz]);
    fb.quad([x1, y, z1], [x1, yt, cz], [x0, yt, cz], [x0, y, z1], [0, ny, nz]);
    fb.color(trim);
    fb.tri([x0, y, z1], [x0, yt, cz], [x0, y, z0], [-1, 0, 0]);
    fb.tri([x1, y, z0], [x1, yt, cz], [x1, y, z1], [1, 0, 0]);
    fb.box(cx, yt - 0.15, cz, w + 0.4, 0.3, 0.4); // gold ridge
    for (const sx of [-1, 1]) fb.cone(cx + sx * (w / 2 + 0.2), yt, cz, 0.35, 2.2, 6); // chofa finials
  }
  function temple(ctx, b, rng) {
    const fb = ctx.fb, cx = b.cx + rng.range(-12, 12), cz = b.cz, w = rng.range(26, 34), d = 14, h = 6.5, y = C.CURB;
    fb.facade(0, 3, 3, 3);
    fb.color('#e8dcc0'); fb.box(cx, y, cz, w + 6, 1.0, d + 6); // stepped platform
    fb.color(CREAM); fb.box(cx, y + 1, cz, w, h, d, 0, { roofColor: RED });
    gable(fb, cx, y + 1 + h, cz, w + 3, d + 4, 4.2, RED, GOLD);
    gable(fb, cx, y + 1 + h + 2.6, cz, w * 0.66, d * 0.7, 3.6, '#d8501e', GOLD);
    G.World.add({ kind: 'box', cx, cz, hx: (w + 6) / 2, hz: (d + 6) / 2, rot: 0, y0: 0, y1: y + 1 + h + 6, surf: 'roof' });
    // chedi: white base, gold bell, tall gold spire
    const sx = cx + (rng.chance(0.5) ? -1 : 1) * (w / 2 + 16), sz = cz + rng.range(-4, 4);
    if (Math.abs(sx - b.cx) < C.LXI - 9) {
      fb.color('#f2ece0'); fb.cyl(sx, y, sz, 6.5, 2.2, 16, true, 5.8); fb.cyl(sx, y + 2.2, sz, 5.4, 1.4, 16, true, 5.0);
      fb.color(GOLD); fb.cyl(sx, y + 3.6, sz, 5.0, 6.5, 16, true, 2.0); fb.cyl(sx, y + 10.1, sz, 2.0, 1.2, 12, true, 1.6);
      fb.cone(sx, y + 11.3, sz, 1.6, 13, 12);
      G.World.add({ kind: 'cyl', cx: sx, cz: sz, r: 6.5, y0: 0, y1: y + 24, surf: 'roof' });
    }
    ctx.beacons && ctx.beacons.push([cx, y + 1 + h + 6.8, cz]);
    TH.temples = (TH.temples || 0) + 1;
  }
  TH.fill = function (ctx, b, rng) {
    if (!rng.chance(0.3)) return false; // most blocks stay city
    temple(ctx, b, rng);
    return true;
  };
  return TH;
})();
