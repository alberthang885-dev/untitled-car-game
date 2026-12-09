// ---------------------------------------------------------------------------
// SCORE — Balatro-style trick payouts. Each trick shows a panel near the top
// of the screen: CASH (blue) x MULT (red); multiplier tags drop in one by one
// (air time, perfect landing, flips, combo, wanted...), each bumping the mult
// with a rising blip and a shake; then the total slams in and flies into the
// money counter, and only then is the cash added. Also tracks the current run
// for the game-over screen.
// ---------------------------------------------------------------------------
G.Score = (() => {
  const S = { queue: [], cur: null, combo: 0, lastT: -99, pending: 0 };
  let el, ttl, chipsC, multC, xC, tags, tot, cm;

  S.init = function () {
    el = document.createElement('div'); el.id = 'score';
    el.innerHTML = '<canvas class="ttl"></canvas><div class="cm"><div class="chips"><canvas></canvas></div><canvas class="x"></canvas><div class="mult"><canvas></canvas></div></div><div class="tags"></div><canvas class="tot"></canvas>';
    document.getElementById('hud').appendChild(el);
    ttl = el.querySelector('.ttl'); cm = el.querySelector('.cm'); chipsC = el.querySelector('.chips canvas'); multC = el.querySelector('.mult canvas');
    xC = el.querySelector('canvas.x'); tags = el.querySelector('.tags'); tot = el.querySelector('.tot');
    G.Pix.canvas(xC, 'x', 5, '#f2efe6');
    let last = performance.now();
    const loop = now => { requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000); last = now; S.update(dt); };
    requestAnimationFrame(loop);
  };

  // chips = base cash; mults = [{ name, v }] applied in order (multiplicative)
  S.trick = function (title, chips, mults, cap = 0) { // cap: the most this trick can pay (spins: $20,000)
    const now = G.realTime;
    S.combo = now - S.lastT < 5 ? S.combo + 1 : 1; S.lastT = now;
    if (S.combo > 1) mults.push({ name: 'COMBO ' + S.combo, add: Math.min(1, 0.2 * (S.combo - 1)) });
    const p = G.Player.vc && G.Player.vc.pos;
    if (p && title !== 'ESCAPED') {
      S.spots = (S.spots || []).filter(s => now - s.t < 90);
      const n = S.spots.filter(s => Math.hypot(s.x - p.x, s.z - p.z) < 35).length;
      if (n) mults.push({ name: 'SAME SPOT', mul: Math.max(0.125, Math.pow(0.5, n)) });
      S.spots.push({ x: p.x, z: p.z, t: now }); if (S.spots.length > 10) S.spots.shift();
    }
    for (const m of mults) { if (m.add != null) m.add = Math.round(m.add * 10) / 10; if (m.mul != null) m.mul = Math.round(m.mul * 1000) / 1000; }
    const mult = mults.reduce((a, m) => m.add != null ? a + m.add : a * m.mul, 1);
    const total = Math.min(cap ? Math.round(cap / (G.Economy.bonus || 1)) : Infinity, Math.max(5, Math.round(chips * mult / 5) * 5)); // the moon's x1.5 cash is added on payout, so the cap is what actually lands
    S.queue.push({ title, chips, mults, total, t: 0, shown: 0, mult: 1, paid: false });
    S.pending += total;
    if (G.Game.run) G.Game.run.tricks++;
  };
  S.bump = function () { if (G.realTime - S.lastT < 5) S.lastT = G.realTime; }; // near misses keep a combo alive
  function pay(it) { if (it.paid) return; it.paid = true; S.pending -= it.total; G.Economy.add(it.total); }
  // pay everything now (death / quitting)
  S.flush = function () { if (S.cur) pay(S.cur); for (const it of S.queue) pay(it); S.queue.length = 0; S.cur = null; if (el) el.className = ''; };

  function draw(it) {
    G.Pix.canvas(ttl, it.title, 5, '#ffe7a3', '#0b0d12', '#fff8dc');
    const k = Math.min(1, it.t / 0.3);
    G.Pix.canvas(chipsC, G.Pix.money(it.chips * k), 5, '#ffffff', '#163a6a');
    G.Pix.canvas(multC, (Math.round(it.mult * 10) / 10).toString(), 5, '#ffffff', '#6a1820');
  }

  S.update = function (dt) {
    if (!el) return;
    if (!S.cur && S.queue.length) {
      S.cur = S.queue.shift(); tags.innerHTML = ''; tot.style.visibility = 'hidden'; el.className = 'show pop';
      setTimeout(() => el && el.classList.remove('pop'), 200);
    }
    const it = S.cur; if (!it) return;
    const speed = 1 + 0.7 * S.queue.length;
    it.t += dt * speed;
    let shake = 0;
    // multiplier tags, one every 0.32 s
    while (it.shown < it.mults.length && it.t > 0.3 + it.shown * 0.27) {
      const m = it.mults[it.shown++]; it.mult = m.add != null ? it.mult + m.add : it.mult * m.mul;
      const tg = document.createElement('div'); tg.className = 'tag';
      const a = G.Pix.canvas(null, m.name.replace(/(\d)S\b/g, '$1 SEC'), 2, '#d8dce6'), b = G.Pix.canvas(null, m.add != null ? '+' + m.add : 'x' + m.mul, 2, m.add != null ? '#6aa8ff' : '#ff6a72');
      tg.append(a, b); tags.appendChild(tg);
      G.Audio.blip && G.Audio.blip(440 * Math.pow(1.122, it.shown + 2));
      it.shakeT = 0.16;
    }
    const tT = 0.3 + it.mults.length * 0.27 + 0.15;
    if (it.t > tT && tot.style.visibility === 'hidden') {
      tot.style.visibility = 'visible';
      const big = it.total >= 600;
      G.Pix.canvas(tot, '+' + G.Pix.money(it.total), big ? 9 : 7, big ? '#ffcf4a' : '#8df0b4', '#0b0d12', big ? '#fff1b8' : '#d8ffe8');
      tot.classList.remove('slam'); void tot.offsetWidth; tot.classList.add('slam');
      G.Audio.thump && G.Audio.thump(); G.Audio.cash && G.Audio.cash();
      G.Game.punch && G.Game.punch({ shake: big ? 0.5 : 0.22, stop: big ? 0.07 : 0.03, flash: big ? 0.22 : 0.08, color: big ? [1, 0.85, 0.35] : [0.6, 1, 0.75] });
      it.shakeT = big ? 0.4 : 0.25;
    }
    if (it.shakeT > 0) { it.shakeT -= dt; shake = it.shakeT * (it.t > tT ? 26 : 14); }
    cm.style.transform = shake > 0 ? `translate(${(Math.random() - 0.5) * shake}px,${(Math.random() - 0.5) * shake}px) rotate(${(Math.random() - 0.5) * shake * 0.12}deg)` : '';
    draw(it);
    if (it.t > tT + 0.8 && !el.classList.contains('fly')) el.classList.add('fly');
    if (it.t > tT + 1.2) { pay(it); S.cur = null; el.className = ''; }
  };
  return S;
})();
