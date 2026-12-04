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
    const d = G.City.districtAt(vc.pos.x, vc.pos.z, vc.pos.y);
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
  H.big = function (msg, color) { const b = $('bigmsg'); b.textContent = msg; b.style.color = color || '#fff'; b.classList.add('show'); clearTimeout(H._bg); H._bg = setTimeout(() => b.classList.remove('show'), 2600); };
  // comic panel that slides in from the left: a pixel-art radio operator shouting a line
  const OP = [
    '......HHHHHHHH......', '....HHHHHHHHHHHH....', '...HHHHHHHHHHHHHH...', '..HHHHHHhHHHHHHHHH..',
    '..HHHHHHHHHHHHHHHH..', '..hhhhhhhhhhhhhhhh..', '..hSSSSSSSSSSSSSSh..', '...SVVVVVVSVVVVVVS..',
    '...SVvVVVVSVvVVVVS..', '...SSVVVVSSSVVVVSS..', '...SSSSSSSsSSSSSSS..', '...SSSSSSsSSSSSSSS..',
    '..mSSSSSSSSSSSSSSS..', '..mmSSSMMMMMMSSSS...', '...mmmSSMMMMSSSSS...', '....mmmSSSSSSSSs....',
    '.....WSSSSSSSSsW....', '...UUUUUsssssUUUUU..', '.UUUUUUUUUUUUUUUUUU.', 'UUUuUUUUBBUUUUUuUUUU',
    'UUUuUUUUBBUUUUUuUUUU', 'UUUuUUUUUUUUUUUuUUUU'];
  const OPC = { H: '#4b5a2a', h: '#2f3a1a', S: '#d9a37a', s: '#a8724e', V: '#121418', v: '#6aff8a', M: '#4a1416', m: '#1c1e22', W: '#2f3a1a', U: '#56663a', u: '#38441f', B: '#e8c84a' };
  // speakers: the army radio operator, or a police dispatcher in navy with blue-tinted shades
  const WHO = { army: {}, cop: { H: '#1d2b46', h: '#0f1628', U: '#22325a', u: '#141e3a', W: '#0f1628', v: '#6aa8ff', B: '#e8c84a' } };
  function drawOp(cv, open, who) {
    const g = cv.getContext('2d'), pal = Object.assign({}, OPC, WHO[who] || {}); g.clearRect(0, 0, 20, 22);
    OP.forEach((row, y) => { for (let x = 0; x < 20; x++) { let c = row[x] || '.'; if (c === 'M' && !open && y === 14) c = 'S'; if (c === 'M' && !open && y === 13 && (x < 8 || x > 11)) c = 'S'; if (c === '.') continue; g.fillStyle = pal[c]; g.fillRect(x, y, 1, 1); } });
  }
  H.comic = function (line, sub, color = '#6aff8a', dur = 3600, who = 'army') {
    let el = $('comic');
    if (!el) { el = document.createElement('div'); el.id = 'comic'; el.innerHTML = '<div class="cface"><canvas width="20" height="22"></canvas></div><div class="cbub"><div class="cl"></div><div class="cs"></div></div>'; $('hud').appendChild(el); }
    const cv = el.querySelector('canvas'); drawOp(cv, true, who); el.dataset.who = who;
    const l = el.querySelector('.cl'); l.innerHTML = ''; l.appendChild(G.Pix.canvas(null, line, 3, color, '#0b0d12'));
    const sl = el.querySelector('.cs'); sl.innerHTML = ''; if (sub) sl.appendChild(G.Pix.canvas(null, sub, 2, '#0b0d12', null));
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearInterval(H._ct); let k = 0; H._ct = setInterval(() => { k++; drawOp(cv, k < 14 && k % 2 === 0, who); }, 110); // mouth flaps while he talks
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
