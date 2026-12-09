// ---------------------------------------------------------------------------
// HUD — canvas speedometer/tachometer with nitro ring, rotating minimap drawn
// from a pre-rendered city map, district banner, clock, stunt callouts
// (drift / air / spins / near misses — Stage 2 turns these into cash),
// live drift meter, toasts, control hints and an FPS readout.
// ---------------------------------------------------------------------------
G.HUD = (() => {
  const H = { visible: false };
  const $ = id => document.getElementById(id);
  let speedo, sg, mm, mg, mapCanvas, mapScale = 0.75, mapX0 = -420, mapZ0 = -380;

  H.init = function () {
    speedo = $('speedo'); sg = speedo.getContext('2d');
    mm = $('minimap'); mg = mm.getContext('2d');
    buildMap();
    G.events.on('driftEnd', () => { H.maxDriftAngle = 0; });
    G.events.on('driftStart', () => { H.maxDriftAngle = 0; });
    G.events.on('land', e => {
      if (!e.self || e.self !== G.Player.vc) return;
      if (e.grade === 'crash') { H.callout('WIPEOUT', '', '#ff4d64'); return; }
      const spins = Math.floor(Math.abs(e.spin) / (TAU * 0.92)), flips = Math.floor(e.flips / (TAU * 0.92));
      const st = G.Save.data.stats; st.longestAir = Math.max(st.longestAir, e.airTime);
    });
    G.events.on('nearMiss', () => { H.callout('NEAR MISS', '', '#ffa53c'); G.Save.data.stats.nearMisses++; });
    G.events.on('respawn', () => H.toast('CAR REPAIRED'));
    G.events.on('money', e => { if (e.amount > 0 && e.label) H.callout('+$' + e.amount.toLocaleString(), e.label, e.color || '#7dffb2'); if (e.amount > 0) G.Audio && G.Audio.cash(); });
    G.events.on('wanted', e => { if (e.escaped) H.big('ESCAPED', '#5cffab'); });
    G.events.on('pedKilled', () => { if (G.Game.state === 'play' && Math.random() < 0.5) H.callout(['SPLAT', 'OOF', 'ROADKILL', 'TERRIBLE DRIVING'][Math.floor(Math.random() * 4)], '', '#ff4d64'); });
    G.events.on('wheelLost', e => { if (e.model === G.Player.dmg) H.callout('WHEEL GONE', '', '#ffa53c'); });
    H.shownMoney = G.Economy.money;
  };

  // ---------------------------------------------------------------- map
  function buildMap() {
    const C = G.City;
    const W = Math.round((880 - mapX0) / mapScale), Hh = Math.round((380 - mapZ0) / mapScale);
    mapCanvas = document.createElement('canvas'); mapCanvas.width = W; mapCanvas.height = Hh;
    const g = mapCanvas.getContext('2d');
    const X = x => (x - mapX0) / mapScale, Z = z => (z - mapZ0) / mapScale, S = v => v / mapScale;
    g.fillStyle = '#0d1a14'; g.fillRect(0, 0, W, Hh);
    if (!C.LAND) {
    // lake
    g.fillStyle = '#0b2a3c'; g.fillRect(X(C.SHORE_X), 0, W, Hh);
    g.fillStyle = '#0d1a14';
    g.fillRect(X(C.SHORE_X), 0, W, Z(-640)); g.fillRect(X(C.SHORE_X), Z(640), W, Hh);
    }
    // city base
    g.fillStyle = '#1a2230'; g.fillRect(X(C.WALL_W), Z(C.WALL_N), S(C.SHORE_X - C.WALL_W), S(C.WALL_S - C.WALL_N));
    // blocks
    for (const b of C.blocks) {
      g.fillStyle = b.kind === 'yard' ? '#3a3226' : '#2a3242'; g.fillRect(X(b.cx - C.HXI), Z(b.cz - C.HZI), S(C.HXI * 2), S(C.HZI * 2));
    }
    // building footprints from solids (roofs)
    g.fillStyle = 'rgba(160,190,230,0.22)';
    for (const s of G.World.solids) {
      if (s.surf !== 'roof' || s.y1 < 6) continue;
      if (s.kind === 'cyl') { g.beginPath(); g.arc(X(s.cx), Z(s.cz), S(s.r), 0, TAU); g.fill(); }
      else { g.save(); g.translate(X(s.cx), Z(s.cz)); g.rotate(-s.rot); g.fillRect(-S(s.hx), -S(s.hz), S(s.hx * 2), S(s.hz * 2)); g.restore(); }
    }
    // roads
    g.fillStyle = '#8b97a8';
    for (let i = 0; i <= C.NX; i++) g.fillRect(X(C.rx(i) - C.HR), Z(C.Z0 - C.HR), S(C.HR * 2), S(C.ZMAX - C.Z0 + C.HR * 2));
    for (let j = 0; j <= C.NZ; j++) g.fillRect(X(C.X0 - C.HR), Z(C.rz(j) - C.HR), S(C.XMAX - C.X0 + C.HR * 2), S(C.HR * 2));
    if (!C.LAND) {
    // promenade + bridge + island
    g.fillStyle = '#3a4656'; g.fillRect(X(C.PROM_X0), Z(C.WALL_N), S(C.SHORE_X - C.PROM_X0), S(C.WALL_S - C.WALL_N));
    g.fillStyle = '#1f4a2a'; g.beginPath(); g.arc(X(C.ISLAND.x), Z(C.ISLAND.z), S(C.ISLAND.r), 0, TAU); g.fill();
    g.strokeStyle = '#8b97a8'; g.lineWidth = S(14); g.beginPath(); g.arc(X(C.ISLAND.x), Z(C.ISLAND.z), S(C.ISLAND.ringR), 0, TAU); g.stroke();
    g.fillStyle = '#b8c4d4'; g.fillRect(X(C.BRIDGE.x0), Z(-9), S(C.BRIDGE.x1 - C.BRIDGE.x0 + 60), S(18));
    g.fillStyle = '#5a4636'; g.fillRect(X(C.PIER.x0), Z(C.PIER.z - C.PIER.halfW), S(C.PIER.x1 - C.PIER.x0), S(C.PIER.halfW * 2));
    g.fillRect(X(C.JETTY.x0), Z(C.JETTY.z - C.JETTY.halfW), S(C.JETTY.x1 - C.JETTY.x0), S(C.JETTY.halfW * 2));
    }
    // landmark icons
    const dot = (x, z, c, r = 4) => { g.fillStyle = c; g.beginPath(); g.arc(X(x), Z(z), r, 0, TAU); g.fill(); };
    if (!C.LAND) { dot(C.ISLAND.x, 0, '#ffe08a', 5); dot(C.PIER.x1 - 24, C.PIER.z, '#ff6f91', 5); }
    const sy = C.blocks.find(b => b.kind === 'yard'); if (sy) dot(sy.cx, sy.cz, '#ffa53c', 5);
  }

  // ---------------------------------------------------------------- per frame
  H.update = function (dt, vc) {
    if (!H.visible || !vc) return;
    drawSpeedo(vc);
    drawMinimap(vc);
    // district
    const d = G.NSwitch && G.NSwitch.on ? G.NSwitch.district() : G.City.districtAt(vc.pos.x, vc.pos.z, vc.pos.y); // the Switch: the game you're in
    if (d !== H.district) {
      H.district = d; $('district').textContent = d.name;
      H.districtTimer = (H.districtTimer || 0);
      if (H.started) H.banner(d.name, d.tint);
    }
    $('clock').textContent = M.fmtTime(G.Sky.hour);
    const target = G.Economy.money;
    H.shownMoney = Math.abs(target - H.shownMoney) < 1 ? target : M.lerp(H.shownMoney, target, Math.min(1, dt * 8));
    const mv = Math.round(H.shownMoney), mEl = $('money');
    if (!H.moneyCv) { mEl.innerHTML = ''; H.moneyCv = mEl.appendChild(document.createElement('canvas')); mEl.appendChild(G.Pix.canvas(null, 'CASH', 2, '#8a93a6')); }
    if (mv !== H.moneyDrawn) {
      if (H.moneyDrawn !== undefined && mv > H.moneyDrawn && !mEl.classList.contains('pop')) { mEl.classList.add('pop'); setTimeout(() => mEl.classList.remove('pop'), 320); }
      H.moneyDrawn = mv; G.Pix.canvas(H.moneyCv, G.Pix.money(mv), 4, '#8df0b4', '#0b0d12', '#d8ffe8');
    }
    const W = G.Police.wanted();
    const fl = W > 0 && G.Police.seen ? Math.floor(G.realTime * 4) % 2 : -1;
    if (W !== H.lastW || fl !== H.lastFl) {
      const wc = $('wanted');
      if (!H.wantCv) { wc.innerHTML = ''; wc.appendChild(G.Pix.canvas(null, 'WANTED', 2, '#8a93a6')); H.wantCv = wc.appendChild(document.createElement('canvas')); }
      if (W > (H.lastW || 0)) { wc.classList.remove('on'); void wc.offsetWidth; }
      H.lastW = W; H.lastFl = fl; wc.classList.toggle('on', W > 0);
      const wcol = W === 0 ? '#5a6070' : fl === 1 ? '#ff5a64' : fl === 0 ? '#6aa8ff' : '#ffcf4a', sz = 5, num = String(W), cw = 6 + 9 * sz + 12 + G.Pix.width(num, 6) + 12, cv = H.wantCv;
      if (cv.width !== cw) { cv.width = cw; cv.height = 60; cv.style.width = cw + 'px'; cv.style.height = '60px'; } const wg = cv.getContext('2d'); wg.clearRect(0, 0, cv.width, cv.height);
      STAR.forEach((row, y) => { for (let x = 0; x < 9; x++) if (row[x] === '#') { wg.fillStyle = '#0b0d12'; wg.fillRect(6 + x * sz - 2, 12 + y * sz - 2, sz + 4, sz + 4); } });
      STAR.forEach((row, y) => { for (let x = 0; x < 9; x++) if (row[x] === '#') { wg.fillStyle = wcol; wg.fillRect(6 + x * sz, 12 + y * sz, sz, sz); } });
      G.Pix.draw(wg, num, 6 + 9 * sz + 12, 6, 6, wcol, '#0b0d12');
    }
    { const Pc = G.Police, lo = Pc.need(W), hi = Pc.need(W + 1), fr = M.clamp01((Pc.crimePts - lo) / (hi - lo)), imm = Pc.immuneT > 0;
      const key = imm ? 100 + (Math.floor(G.realTime * 3) % 2) : Math.round(fr * 38);
      if (key !== H.wantBarKey) {
        H.wantBarKey = key;
        if (!H.wantBar) { H.wantBar = $('wanted').appendChild(document.createElement('canvas')); H.wantBar.width = 84; H.wantBar.height = 12; H.wantBar.className = 'wbar'; }
        const g = H.wantBar.getContext('2d'); g.fillStyle = '#0b0d12'; g.fillRect(0, 0, 84, 12); g.fillStyle = '#2a2e38'; g.fillRect(3, 3, 78, 6);
        g.fillStyle = imm ? (key % 2 ? '#a0a8b8' : '#5a6070') : '#ffcf4a'; g.fillRect(3, 3, imm ? 78 : Math.round(78 * fr), 6);
      } }
    const hp = G.Player.dmg ? G.Player.dmg.health : 1;
    $('dmgbar').querySelector('i').style.width = Math.round(hp * 100) + '%'; $('dmgbar').classList.toggle('on', hp < 0.97); $('dmgbar').classList.toggle('low', hp < 0.35);
    // balloons: drains while you float, refills during the recharge, READY when full
    { const b = G.Player.bal, bb = $('balbar'), on = !!(b && b.dur) && !G.Player.dmg.wrecked; bb.classList.toggle('on', on);
      if (on) { const up = b.t > 0, cd = !up && b.cd > 0, full = b.full || (b.dur >= 9 ? 16 : 20), nm = b.wings ? 'WINGS' : 'BALLOONS', f = up ? b.t / b.dur : cd ? 1 - b.cd / full : 1;
        bb.classList.toggle('up', up); bb.classList.toggle('cd', cd); bb.classList.toggle('ready', !up && !cd);
        bb.querySelector('i').style.width = Math.round(f * 100) + '%'; bb.style.bottom = hp < 0.97 ? '122px' : '74px';
        const txt = up ? nm + ' ' + b.t.toFixed(1) + 'S' : cd ? nm + ' ' + Math.ceil(b.cd) + 'S' : nm + ' READY · E'; const sp = bb.querySelector('span'); if (sp.textContent !== txt) sp.textContent = txt; } }
    // live drift meter
    const live = $('live');
    if (vc.drifting && vc.driftTime > 0.4) {
      H.maxDriftAngle = Math.max(H.maxDriftAngle || 0, Math.abs(vc.slip));
      live.classList.add('show'); live.querySelector('.lt').textContent = 'DRIFT';
      live.querySelector('.lv').textContent = `${vc.driftTime.toFixed(1)}s  ${Math.round(Math.abs(vc.slip) * 57.3)}°`;
    } else if (!vc.grounded && vc.airTime > 0.5) {
      live.classList.add('show'); live.querySelector('.lt').textContent = 'AIRTIME';
      live.querySelector('.lv').textContent = `${vc.airTime.toFixed(1)}s`;
    } else live.classList.remove('show');
    // fps
    if (G.Save.settings.showFps) {
      H.fpsAcc = (H.fpsAcc || 0) + dt; H.fpsN = (H.fpsN || 0) + 1;
      if (H.fpsAcc > 0.5) { H.fps = H.fpsN / H.fpsAcc; H.fpsAcc = 0; H.fpsN = 0;
        const st = G.Render.stats;
        $('fps').textContent = `${H.fps.toFixed(0)} FPS\n${st.calls} calls · ${(st.tris / 1000).toFixed(0)}k tris\n${G.Traffic.count()} cars · ${G.Peds.list.length} peds`; }
    } else $('fps').textContent = '';
  };

  const STAR = ['....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '..##.##..', '.##...##.', '.#.....#.'];
  function drawSpeedo(vc) {
    const g = sg, W = speedo.width, cx = W / 2, cy = W / 2, R = W * 0.4;
    g.clearRect(0, 0, W, W);
    const kmh = G.Save.settings.units !== 'mph';
    const spd = vc.speed * (kmh ? 3.6 : 2.237);
    const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
    // backing disc
    g.fillStyle = 'rgba(16,18,24,0.9)'; g.beginPath(); g.arc(cx, cy, R * 1.12, 0, TAU); g.fill();
    g.strokeStyle = '#0b0d12'; g.lineWidth = 8; g.stroke(); g.strokeStyle = '#2c303a'; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, R * 1.12 - 6, 0, TAU); g.stroke();
    // rpm arc ticks
    const red = vc.redline || 7600, maxR = vc.s.ev ? 12000 : 8000, rf = vc.rpm / maxR;
    for (let i = 0; i <= 40; i++) {
      const f = i / 40, a = a0 + (a1 - a0) * f, major = i % 5 === 0;
      const isRed = f * maxR > red * 0.92;
      g.strokeStyle = f <= rf ? (isRed ? '#ff5a64' : '#ffcf4a') : (isRed ? 'rgba(255,90,100,0.3)' : 'rgba(255,255,255,0.16)');
      g.lineWidth = major ? 5 : 3;
      const r0 = R * (major ? 0.86 : 0.9), r1 = R * 0.98;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke();
      if (major && !vc.s.ev) { g.fillStyle = 'rgba(242,239,230,0.6)'; g.font = `600 ${W * 0.04}px "Chakra Petch",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(Math.round(f * maxR / 1000)), cx + Math.cos(a) * R * 0.74, cy + Math.sin(a) * R * 0.74); }
    }
    // glowing rpm sweep
    g.save();
    g.strokeStyle = rf * maxR > red * 0.92 ? '#ff5a64' : '#ffcf4a'; g.lineWidth = 6; g.lineCap = 'butt';
    g.beginPath(); g.arc(cx, cy, R * 1.03, a0, a0 + (a1 - a0) * Math.min(1, rf)); g.stroke(); g.restore();
    // nitro ring (bottom)
    const nf = vc.nitro / vc.nitroMax, na0 = Math.PI * 0.32, na1 = Math.PI * 0.68;
    g.lineCap = 'butt'; g.lineWidth = 9; g.strokeStyle = 'rgba(74,168,255,0.18)';
    g.beginPath(); g.arc(cx, cy, R * 0.66, na1, na0, true); g.stroke();
    g.save(); 
    const ng = g.createLinearGradient(cx - R * 0.5, 0, cx + R * 0.5, 0); ng.addColorStop(0, '#4aa8ff'); ng.addColorStop(1, '#bff6ff');
    g.strokeStyle = ng; g.beginPath(); g.arc(cx, cy, R * 0.66, na1, na1 - (na1 - na0) * nf, true); g.stroke(); g.restore();
    g.fillStyle = vc.nitroActive ? '#bff6ff' : 'rgba(140,190,255,0.8)'; g.font = `700 ${W * 0.036}px "Chakra Petch",sans-serif`; g.textAlign = 'center';
    g.fillText('NITRO', cx, cy + R * 0.86);
    // speed
    g.font = `700 ${W * 0.2}px "Chakra Petch",sans-serif`; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.strokeStyle = '#0b0d12'; g.lineWidth = 10; g.strokeText(String(Math.round(spd)), cx, cy - R * 0.06); g.fillStyle = '#f2efe6'; g.fillText(String(Math.round(spd)), cx, cy - R * 0.06);
    g.fillStyle = '#8a93a6'; g.font = `600 ${W * 0.045}px "Chakra Petch",sans-serif`; g.fillText(kmh ? 'KM/H' : 'MPH', cx, cy + R * 0.2);
    // gear
    const gear = vc.s.ev ? 'D' : (vc.fwdSpeed < -0.5 && vc.input.brake > 0 ? 'R' : String(vc.gear));
    g.fillStyle = vc.shift > 0 ? '#e0842a' : '#ffcf4a'; g.font = `700 ${W * 0.075}px "Chakra Petch",sans-serif`;
    g.fillText(gear, cx, cy + R * 0.42);
  }

  function drawMinimap(vc) {
    const g = mg, W = mm.width, c = W / 2, view = 300; // metres across
    g.clearRect(0, 0, W, W);
    g.save();
    g.beginPath(); g.arc(c, c, c - 6, 0, TAU); g.clip();
    g.fillStyle = '#081018'; g.fillRect(0, 0, W, W);
    const k = W / view * mapScale; // px per map px
    g.translate(c, c);
    g.rotate(Math.PI + vc.heading);
    if (G.NSwitch && G.NSwitch.on) { const s = W / view; g.scale(s, s); g.translate(-vc.pos.x, -vc.pos.z); G.NSwitch.mini(g); } else {
    g.scale(k, k);
    g.translate(-(vc.pos.x - mapX0) / mapScale, -(vc.pos.z - mapZ0) / mapScale);
    g.imageSmoothingEnabled = true;
    g.drawImage(mapCanvas, 0, 0);
    if (G.Stream && G.Stream.blocks.size) {
      const Cc = G.City, X = x => (x - mapX0) / mapScale, Z = z => (z - mapZ0) / mapScale, Sz = v => v / mapScale;
      for (const b of G.Stream.blocks.values()) {
        g.fillStyle = '#1a2230'; g.fillRect(X(b.cx - Cc.BX / 2 - Cc.HR), Z(b.cz - Cc.BZ / 2 - Cc.HR), Sz(Cc.BX + 2 * Cc.HR), Sz(Cc.BZ + 2 * Cc.HR));
      }
      g.fillStyle = '#2a3242';
      for (const b of G.Stream.blocks.values()) g.fillRect(X(b.cx - Cc.HXI), Z(b.cz - Cc.HZI), Sz(Cc.HXI * 2), Sz(Cc.HZI * 2));
    }
    // traffic dots
    g.fillStyle = 'rgba(255,255,255,0.55)';
    for (const t of G.Traffic.cars) { if (t.dead || t.dist > 260) continue; g.fillRect((t.x - mapX0) / mapScale - 1.2, (t.z - mapZ0) / mapScale - 1.2, 2.4, 2.4); }
    const fl = Math.sin(G.realTime * 12) > 0;
    for (const u of G.Police.units) { g.fillStyle = u.dmg.wrecked ? '#555' : fl ? '#ff3040' : '#3a70ff'; g.beginPath(); g.arc((u.vc.pos.x - mapX0) / mapScale, (u.vc.pos.z - mapZ0) / mapScale, 4.5, 0, TAU); g.fill(); }
    }
    g.restore();
    // vignette ring
    const rg = g.createRadialGradient(c, c, c * 0.65, c, c, c);
    rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(0,0,0,0.6)');
    g.fillStyle = rg; g.beginPath(); g.arc(c, c, c - 6, 0, TAU); g.fill();
    g.strokeStyle = '#0b0d12'; g.lineWidth = 12; g.beginPath(); g.arc(c, c, c - 8, 0, TAU); g.stroke();
    g.strokeStyle = '#2c303a'; g.lineWidth = 6; g.beginPath(); g.arc(c, c, c - 8, 0, TAU); g.stroke();
    // player arrow
    g.save(); g.translate(c, c); g.fillStyle = '#ffcf4a'; g.strokeStyle = '#0b0d12'; g.lineWidth = 5; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(0, -18); g.lineTo(13, 14); g.lineTo(0, 7); g.lineTo(-13, 14); g.closePath(); g.stroke(); g.fill(); g.restore();
    // north marker
    const na = Math.PI + vc.heading; // map rotation; north (-z) is canvas up rotated by na
    g.font = '700 24px "Chakra Petch",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = '#0b0d12'; g.fillStyle = '#ff5a64';
    g.strokeText('N', c + Math.sin(na) * (c - 28), c - Math.cos(na) * (c - 28)); g.fillText('N', c + Math.sin(na) * (c - 28), c - Math.cos(na) * (c - 28));
  }

  // ---------------------------------------------------------------- overlays
  H.show = function (v) { H.visible = v; $('hud').classList.toggle('hidden', !v); };
  H.banner = function (name, tint) {
    const b = $('banner'); b.querySelector('.b2').textContent = name; b.querySelector('.b1').style.color = tint || '#ffcf4a';
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    clearTimeout(H._bt); H._bt = setTimeout(() => b.classList.remove('show'), 2600);
  };
  // SECOND LIFE: gold vignette, big pixel title and a heart that pops in, then fades (about 2 s)
  H.revive = function () {
    let el = $('revive'); if (!el) { el = document.createElement('div'); el.id = 'revive'; ($('hud') || document.body).appendChild(el); }
    el.innerHTML = '<div class="rv-glow"></div><div class="rv-box"><div class="rv-heart">♥</div></div>';
    const box = el.querySelector('.rv-box'); box.appendChild(G.Pix.canvas(null, 'SECOND LIFE', 6, '#ffcf4a', '#0b0d12', '#fff1b8')); box.appendChild(G.Pix.canvas(null, 'FULLY REPAIRED', 3, '#f2efe6', '#0b0d12'));
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); clearTimeout(H._rv); H._rv = setTimeout(() => el.classList.remove('show'), 2300);
  };
  H.big = function (msg, color) { const b = $('bigmsg'); b.textContent = msg; b.style.color = color || '#fff'; b.classList.add('show'); clearTimeout(H._bg); H._bg = setTimeout(() => b.classList.remove('show'), 2600); };
  // comic panel that slides in from the left: a shaded pixel-art radio operator (32x35) shouting a line.
  // Drawn from shapes, not a bitmap, so every speaker gets 3-tone shading, blinking, a head bob and a talking mouth.
  const WHO = {
    chief:  { hel: ['#1b2440', '#121a30', '#0a0f1e'], uni: ['#2a3a62', '#1f2c4c', '#141d34'], visor: null, cap: true, fat: true, shades: true, bigStache: '#4e3624', badge: '#ffd24a', eye: '#0b0c10', skin: ['#e2a47e', '#c68660', '#9c6446'], phone: '#1a1d24', light: '#ff5a5a' }, // v2.6.3: the Chief, on the radio from wanted 15
    army:   { hel: ['#5d6e34', '#46542a', '#2e381b'], uni: ['#617140', '#4a5730', '#323c20'], visor: null, badge: '#e8c84a', eye: '#1a1c20', skin: ['#e2ae84', '#c48f66', '#9c6c4a'], phone: '#2a2d33', light: '#7dff9a' },
    cop:    { hel: ['#2a3c62', '#1d2b48', '#111a2e'], uni: ['#2c4070', '#203054', '#142038'], visor: null, badge: '#ffd24a', eye: '#1a1c20', skin: ['#d9a37a', '#b8835c', '#8f6040'], phone: '#1a1d24', light: '#7ab8ff', cap: true },
    alien:  { hel: ['#86e070', '#62bd52', '#3e8a34'], uni: ['#b8c0c8', '#8a929a', '#5c636a'], visor: null, alien: true, badge: '#3dff8a', eye: '#0a0c0a', skin: ['#86e070', '#62bd52', '#3e8a34'], phone: '#20262a', light: '#3dff8a' },
    nubthong: { hel: ['#4a2614', '#361a0e', '#1f0e07'], hairHi: ['#7a4222', '#9a5430'], uni: ['#1e2a40', '#151e30', '#0d1320'], visor: null, hair: true, glasses: true, frame: '#cbb9a4', stache: '#6e4030', lip: '#a2553e', polo: true, slim: true, badge: '#f2f2f2', eye: '#24140c', skin: ['#d0925f', '#b5744a', '#8d5434'], phone: '#1a1d24', light: '#ffd166' }, // matched to his photo: reddish-brown curls, warm tan skin, thin round wire glasses, navy polo
    purple: { hel: ['#3a2350', '#26163a', '#150b22'], uni: ['#2a1a3c', '#1d1129', '#110a18'], visor: ['#ff4ad8', '#c21aa8', '#ffd0f4'], badge: '#4af0ff', eye: '#ff4ad8', skin: ['#cf9c78', '#ad7c5a', '#865c40'], phone: '#0e0a14', light: '#ff4ad8' },
  };
  function drawOp(cv, open, who, t = 0) {
    const g = cv.getContext('2d'), P = WHO[who] || WHO.army, W = 32, Hh = 35; g.clearRect(0, 0, W, Hh);
    const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const bob = Math.round(Math.sin(t * 0.9) * 0.6 + (open ? 0.4 : 0)), blink = (t % 38) < 2;
    // shoulders + uniform (3 tones), collar, chest patch, shoulder patches
    const U = P.uni; if (P.slim) { r(4, 26, 24, 9, U[1]); r(5, 25, 22, 2, U[0]); r(13, 25, 6, 4, U[0]); if (P.polo) { r(12, 25, 3, 2, U[2]); r(17, 25, 3, 2, U[2]); r(15, 26, 2, 3, P.skin[1]); r(15, 28, 2, 1, U[2]); } else { r(15, 25, 2, 3, '#f2f2f2'); r(16, 28, 1, 2, '#f2f2f2'); } } else { r(1, 26, 30, 9, U[1]); r(3, 25, 26, 2, U[0]); r(1, 28, 3, 7, U[2]); r(28, 28, 3, 7, U[2]); r(4, 26, 5, 3, U[0]); r(23, 26, 5, 3, U[0]);
    r(12, 25, 8, 3, U[2]); r(13, 25, 6, 1, P.skin[2]); // collar + neck shadow
    r(5, 29, 3, 3, P.badge); r(6, 30, 1, 1, U[2]); r(22, 30, 5, 2, U[2]); r(23, 30, 3, 1, P.light); } // badge + name tag light (polo for the slim look)
    if (P.fat) { r(2, 24, 28, 11, U[1]); r(7, 26, 18, 9, U[0]); r(15, 25, 2, 8, '#14161c'); r(14, 25, 4, 1, '#f2f2f2'); r(11, 30, 1, 1, P.badge); r(20, 30, 1, 1, P.badge); r(4, 29, 3, 3, P.badge); } // a big belly in a tight shirt, tie, buttons
    // neck + head (bobs)
    const y0 = 4 + bob; const S = P.skin;
    r(13, y0 + 18, 6, 4, S[1]); r(13, y0 + 20, 6, 1, S[2]);
    r(9, y0 + 7, 14, 13, S[0]); r(10, y0 + 19, 12, 2, S[0]); r(21, y0 + 8, 2, 11, S[1]); r(11, y0 + 20, 10, 1, S[1]); // face, shaded right side + jaw
    r(8, y0 + 11, 1, 4, S[1]); r(23, y0 + 11, 1, 4, S[2]); // ears
    if (P.fat) { r(7, y0 + 8, 18, 13, S[0]); r(8, y0 + 20, 16, 2, S[0]); r(10, y0 + 21, 12, 2, S[1]); r(11, y0 + 23, 10, 1, S[2]); r(22, y0 + 9, 3, 12, S[1]); r(6, y0 + 12, 1, 4, S[1]); r(25, y0 + 12, 1, 4, S[2]); r(8, y0 + 17, 3, 2, '#e88a76'); r(21, y0 + 17, 2, 2, '#d07a68'); } // wide face, jowls, double chin, red cheeks
    // helmet / cap with rim shadow and insignia
    const Hc = P.hel;
    if (P.hair) { // big loose reddish-brown curls: a full mop, a fringe down to the glasses, sides past the ears
      const Hh2 = P.hel, Hi = P.hairHi || [Hh2[0], Hh2[0]]; r(7, y0, 18, 7, Hh2[0]); r(5, y0 + 2, 4, 12, Hh2[1]); r(23, y0 + 2, 4, 12, Hh2[1]); r(6, y0 + 12, 3, 3, Hh2[2]); r(24, y0 + 12, 3, 3, Hh2[2]);
      for (const [x, y] of [[6, -1], [9, -2], [12, -1], [15, -2], [18, -1], [21, -2], [24, 0], [4, 2], [26, 3], [4, 6], [26, 7], [5, 10], [25, 10], [8, 1], [20, 2]]) r(x, y0 + y, 3, 3, Hh2[(x + y) & 1]);
      for (const [x, y] of [[9, 6], [12, 7], [15, 6], [18, 7], [20, 6], [8, 7]]) { r(x, y0 + y, 3, 2, Hh2[0]); r(x + 1, y0 + y + 2, 1, 1, Hh2[1]); } // fringe
      for (const [x, y] of [[10, 0], [14, -1], [19, 0], [8, 3], [22, 4], [12, 3], [17, 2], [25, 6], [6, 5]]) { r(x, y0 + y, 2, 1, Hi[0]); r(x + 1, y0 + y - 1, 1, 1, Hi[1]); } // sunlit curl tips
      for (const [x, y] of [[9, 2], [13, 4], [18, 4], [21, 3], [7, 9], [24, 8], [11, 6], [16, 5]]) r(x, y0 + y, 1, 1, Hh2[2]);
    } else if (P.alien) { r(8, y0 + 1, 16, 9, S[0]); r(10, y0 - 1, 12, 2, S[0]); r(19, y0 + 1, 5, 9, S[1]); r(10, y0, 3, 1, '#ffffff33'); }
    else if (P.cap && P.fat) { r(7, y0 + 1, 18, 7, Hc[0]); r(9, y0, 14, 1, Hc[0]); r(5, y0 + 7, 22, 2, Hc[2]); r(7, y0 + 2, 18, 1, Hc[1]); r(13, y0 + 2, 6, 4, P.badge); r(14, y0 + 3, 4, 2, Hc[1]); r(15, y0 + 3, 2, 1, P.badge); r(6, y0 + 9, 20, 1, '#00000040'); } // peaked chief's cap, gold badge
    else if (P.cap) { r(8, y0 + 2, 16, 6, Hc[0]); r(9, y0 + 1, 14, 1, Hc[0]); r(7, y0 + 7, 19, 2, Hc[2]); r(8, y0 + 3, 16, 1, Hc[1]); r(14, y0 + 3, 4, 3, P.badge); r(15, y0 + 4, 2, 1, Hc[1]); }
    else { r(8, y0 + 1, 16, 8, Hc[0]); r(10, y0, 12, 1, Hc[0]); r(7, y0 + 3, 1, 6, Hc[1]); r(24, y0 + 3, 1, 6, Hc[2]); r(19, y0 + 1, 5, 7, Hc[1]); r(7, y0 + 8, 18, 2, Hc[2]); r(10, y0 + 2, 3, 1, '#ffffff22'); r(13, y0 + 3, 3, 3, P.badge); r(14, y0 + 4, 1, 1, Hc[2]); }
    // eyes: visor for purple, otherwise brows + eyes that blink
    if (P.alien) { r(9, y0 + 10, 5, 3, P.eye); r(18, y0 + 10, 5, 3, P.eye); r(10, y0 + 13, 3, 1, P.eye); r(19, y0 + 13, 3, 1, P.eye); r(10, y0 + 10, 1, 1, '#ffffff'); r(19, y0 + 10, 1, 1, '#ffffff'); }
    else if (P.visor) { r(9, y0 + 10, 14, 4, P.visor[1]); r(10, y0 + 11, 12, 2, P.visor[0]); r(11, y0 + 11, 3, 1, P.visor[2]); if (blink) r(10, y0 + 12, 12, 1, P.visor[1]); }
    else if (P.shades) { const k = '#0b0c10'; r(8, y0 + 10, 7, 3, k); r(17, y0 + 10, 7, 3, k); r(9, y0 + 13, 5, 1, k); r(18, y0 + 13, 5, 1, k); r(15, y0 + 10, 2, 1, k); r(6, y0 + 10, 2, 1, k); r(24, y0 + 10, 2, 1, k); r(9, y0 + 10, 2, 1, '#6d84b4'); r(18, y0 + 10, 2, 1, '#6d84b4'); r(9, y0 + 9, 6, 1, '#3a2a20'); r(17, y0 + 9, 6, 1, '#3a2a20'); } // mirrored aviators
    else {
      if (!P.hair) { r(10, y0 + 10, 4, 1, Hc[2]); r(18, y0 + 10, 4, 1, Hc[2]); } // brows (angled: shouting)
      r(11, y0 + 9 + (open ? 0 : 1), 3, 1, Hc[P.hair ? 1 : 2]); r(18, y0 + 9 + (open ? 0 : 1), 3, 1, Hc[P.hair ? 1 : 2]);
      if (blink) { r(11, y0 + 12, 3, 1, S[2]); r(18, y0 + 12, 3, 1, S[2]); }
      else { r(11, y0 + 11, 3, 2, '#f4f0e8'); r(18, y0 + 11, 3, 2, '#f4f0e8'); r(12, y0 + 11, 2, 2, P.eye); r(19, y0 + 11, 2, 2, P.eye); }
    }
    if (P.glasses) { const fr = P.frame || '#2a2420'; for (const x of [10, 17]) { r(x, y0 + 10, 5, 1, fr); r(x, y0 + 14, 5, 1, fr); r(x - 1, y0 + 11, 1, 3, fr); r(x + 5, y0 + 11, 1, 3, fr); r(x, y0 + 11, 1, 1, '#ffffff55'); } r(15, y0 + 11, 2, 1, fr); r(8, y0 + 11, 1, 1, fr); r(23, y0 + 11, 1, 1, fr); } // round glasses + arms to the ears
    if (!P.alien) { r(15, y0 + 13, 2, 3, S[1]); r(16, y0 + 15, 1, 1, S[2]); } // nose
    // mouth: shouting open / closed
    if (open && P.stache) { r(14, y0 + 16, 4, 2, '#4a1a14'); r(14, y0 + 17, 4, 1, P.lip); } // calm talker
    else if (open) { r(13, y0 + 16, 6, 3, '#3a0e12'); r(14, y0 + 16, 4, 1, '#f4f0e8'); r(14, y0 + 18, 4, 1, '#b83040'); }
    else { r(13, y0 + 17, 6, 1, P.lip || S[2]); }
    if (P.stache) { r(13, y0 + 15, 2, 1, P.stache); r(17, y0 + 15, 2, 1, P.stache); } // faint moustache
    if (P.bigStache) { r(11, y0 + 15, 10, 2, P.bigStache); r(10, y0 + 16, 1, 2, P.bigStache); r(21, y0 + 16, 1, 2, P.bigStache); r(13, y0 + 15, 6, 1, '#6a4a32'); } // a big walrus moustache
    // headset: band, ear cup, boom mic to the mouth
    if (!P.hair) { r(7, y0 + 9, 2, 6, '#22252b'); r(6, y0 + 10, 2, 4, '#33373f'); r(8, y0 + 14, 1, 1, '#33373f');
    r(8, y0 + 15, 1, 2, '#22252b'); r(9, y0 + 17, 3, 1, '#22252b'); r(11, y0 + 16, 2, 2, '#44484f'); r(12, y0 + 16, 1, 1, P.light); }
    // hand keying a radio handset (rises a pixel while talking)
    const hy = 27 - (open ? 1 : 0); r(22, hy, 6, 7, S[0]); r(22, hy + 5, 6, 2, S[1]); r(27, hy, 1, 7, S[2]);
    r(23, hy - 5, 4, 6, P.phone); r(24, hy - 6, 1, 1, P.phone); r(24, hy - 4, 2, 1, P.light); r(23, hy - 2, 4, 1, '#3a3e46');
    // dark outline pass: any empty pixel touching a filled one becomes ink (reads like a comic line)
    const img = g.getImageData(0, 0, W, Hh), d = img.data, filled = i => d[i * 4 + 3] > 0, out = [];
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (filled(i)) continue; if ((x > 0 && filled(i - 1)) || (x < W - 1 && filled(i + 1)) || (y > 0 && filled(i - W)) || (y < Hh - 1 && filled(i + W))) out.push(i); }
    for (const i of out) { d[i * 4] = 11; d[i * 4 + 1] = 13; d[i * 4 + 2] = 18; d[i * 4 + 3] = 255; }
    g.putImageData(img, 0, 0);
  }
  H.drawOp = drawOp;
  H.comic = function (line, sub, color = '#6aff8a', dur = 3600, who = 'army') {
    if (G.MAP === 'thai' && who !== 'alien') who = 'nubthong'; else if (G.MAP === 'moon') who = 'alien'; // story maps have their own voice on the radio
    else if (G.Chief && G.Chief.onRadio()) who = 'chief'; // v2.6.3: from wanted 15 the Chief himself is on the radio
    let el = $('comic');
    if (!el) { el = document.createElement('div'); el.id = 'comic'; el.innerHTML = '<div class="cface"><canvas width="32" height="35"></canvas></div><div class="cbub"><div class="cl"></div><div class="cs"></div></div>'; $('hud').appendChild(el); }
    let cv = el.querySelector('canvas'); if (cv.width !== 32) { cv.width = 32; cv.height = 35; } drawOp(cv, true, who, 0); el.dataset.who = who;
    const l = el.querySelector('.cl'); l.innerHTML = ''; l.appendChild(G.Pix.canvas(null, line, 3, color, '#0b0d12'));
    const sl = el.querySelector('.cs'); sl.innerHTML = ''; if (sub) sl.appendChild(G.Pix.canvas(null, sub, 2, '#0b0d12', null));
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearInterval(H._ct); let k = 0; H._ct = setInterval(() => { k++; drawOp(cv, k < 16 && (k % 3) !== 2, who, k); }, 105); // talks, bobs and blinks
    clearTimeout(H._cx); H._cx = setTimeout(() => { el.classList.remove('show'); clearInterval(H._ct); }, dur);
    G.Audio && G.Audio.say && G.Audio.say(line);
  };
  H.toast = function (msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(H._tt); H._tt = setTimeout(() => t.classList.remove('show'), 1600); };
  H.callout = function (title, sub, color) {
    const box = $('popups');
    const el = document.createElement('div'); el.className = 'pop';
    el.innerHTML = `<div class="t" style="color:${color}">${title}</div>${sub ? `<div class="s">${sub}</div>` : ''}`;
    box.appendChild(el);
    while (box.children.length > 4) box.firstChild.remove();
    setTimeout(() => el.classList.add('out'), 2100); setTimeout(() => el.remove(), 2700);
  };
  H.hints = function (show) {
    const h = $('hints');
    h.innerHTML = ['<b>W/S</b> drive', '<b>A/D</b> steer', '<b>SPACE</b> drift', '<b>SHIFT</b> nitro', '<b>Q</b> jump', '<b>C</b> camera', '<b>ESC</b> pause'].map(x => `<span>${x}</span>`).join('');
    h.classList.toggle('fade', !show);
  };
  return H;
})();
