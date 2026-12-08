// ---------------------------------------------------------------------------
// STYLE — a rank meter on the right edge of the screen. Every stylish thing
// (near misses, air, flips, perfect landings, roadkill, wrecked cops, drifts,
// launches, explosions) fills the bar; it drains all the time, faster the
// higher the rank. Ranks: D DENTED, C CRUNCHY, B BONKERS, A AIRBORNE, S SAVAGE,
// SS SSUPERSONIC, SSS SSSKYSCRAPER and finally UNTITLED. A feed of recent
// moves stacks underneath, and the rank adds to every trick's multiplier.
// ---------------------------------------------------------------------------
G.Style = (() => {
  const S = { pts: 0, rank: 0, feed: [], dirty: true };
  S.RANKS = [
    { l: 'D', n: 'DENTED', c: '#6aa8ff' }, { l: 'C', n: 'CRUNCHY', c: '#5cffab' }, { l: 'B', n: 'BONKERS', c: '#ffe066' },
    { l: 'A', n: 'AIRBORNE', c: '#ffa53c' }, { l: 'S', n: 'SAVAGE', c: '#ff5a64' }, { l: 'SS', n: 'SSUPERSONIC', c: '#ff5fc8' },
    { l: 'SSS', n: 'SSSKYSCRAPER', c: '#c77dff' }, { l: 'U', n: 'UNTITLED', c: '#ffffff' },
  ];
  const TOP = S.RANKS.length - 1;
  let el, letter, name, bar, feedEl, lastKey = '';

  S.init = function () {
    el = document.createElement('div'); el.id = 'style';
    el.innerHTML = '<canvas class="sl"></canvas><canvas class="sn"></canvas><canvas class="sb" width="132" height="14"></canvas><div class="sf"></div>';
    document.getElementById('hud').appendChild(el);
    letter = el.querySelector('.sl'); name = el.querySelector('.sn'); bar = el.querySelector('.sb'); feedEl = el.querySelector('.sf');
    const on = (ev, f) => G.events.on(ev, e => { if (G.Game.state === 'play') f(e); });
    const me = e => e && e.self === G.Player.vc;
    on('nearMiss', () => S.add('NEAR MISS', 12));
    on('land', e => {
      if (!me(e)) return;
      if (e.grade === 'crash') { S.add('WIPEOUT', -35); return; }
      if (e.airTime > 1.5) S.add('AIR ' + e.airTime.toFixed(1) + 'S', Math.min(60, e.airTime * 14));
      const flips = Math.floor(e.flips / (TAU * 0.92)); if (flips) S.add(flips > 1 ? flips + 'X FLIP' : 'FLIP', Math.round(30 * (1 - Math.pow(0.55, flips)) / 0.45));
      if (e.airTime > 0.8 && e.grade === 'clean' && e.mis < 0.3) S.add('PERFECT LANDING', 20);
    });
    on('pedKilled', () => S.add('ROADKILL', 8));
    on('wrecked', e => { if (e.model === G.Player.dmg) return; S.add(e.model.police ? 'COP DOWN' : 'TOTALLED', e.model.police ? 45 : 15); });
    on('propHit', e => { if (e.source === 'player') S.add('SMASH', 3); });
    on('driftEnd', e => { if (e.self === G.Player.vc && !e.spun && e.time > 1) S.add('DRIFT', Math.min(50, e.time * 9)); });
    on('takeoff', e => { if (me(e) && e.kick && e.vy > 14) S.add('LAUNCHED', 15); });
    on('wanted', e => { if (e.level > 0 && !e.escaped) S.add('WANTED UP', 25); else if (e.escaped) S.add('GETAWAY', 30); });
    on('explosion', e => { const p = G.Player.vc && G.Player.vc.pos; if (p && Math.hypot(p.x - e.x, p.z - e.z) < 22) S.add('KABOOM', 10); });
    let last = performance.now();
    const loop = now => { requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000); last = now; S.update(dt); };
    requestAnimationFrame(loop);
  };
  S.reset = function () { S.pts = 0; S.rank = 0; S.feed.length = 0; S.dirty = true; };
  S.add = function (label, pts) {
    S.pts += pts;
    const f = S.feed[0];
    if (f && f.label === label && f.t < 1.2) { f.n++; f.t = 0; } else S.feed.unshift({ label, n: 1, t: 0, neg: pts < 0 });
    if (S.feed.length > 6) S.feed.length = 6;
    while (S.pts >= 100 && S.rank < TOP) { S.pts -= 100; S.rank++; rankUp(); }
    if (S.rank === TOP) S.pts = Math.min(S.pts, 100);
    S.dirty = true;
  };
  function rankUp() {
    const R = S.RANKS[S.rank]; el.classList.remove('up'); void el.offsetWidth; el.classList.add('up');
    G.Audio && G.Audio.blip && G.Audio.blip(520 + S.rank * 90, 0.05);
    if (S.rank >= 4 && G.Game.punch) G.Game.punch({ flash: 0.12 + 0.03 * S.rank, color: new THREE.Color(R.c).toArray(), shake: 0.2 });
  }
  S.update = function (dt) {
    if (!el) return;
    const live = G.Game.state === 'play';
    if (live) {
      S.pts -= (5 + S.rank * 5) * dt;
      if (S.pts < 0) { if (S.rank > 0) { S.rank--; S.pts += 85; } else S.pts = 0; }
      for (const f of S.feed) f.t += dt;
      while (S.feed.length && S.feed[S.feed.length - 1].t > 3.2) S.feed.pop();
    }
    const show = S.rank > 0 || S.pts > 1;
    el.classList.toggle('show', show && live);
    if (!show) return;
    const R = S.RANKS[S.rank], key = S.rank + '|' + Math.round(S.pts) + '|' + S.feed.map(f => f.label + f.n + (f.t > 2.6 ? 'o' : '')).join(',') + (S.rank === TOP ? Math.floor(G.realTime * 6) % 3 : '');
    if (key === lastKey) return; lastKey = key;
    const rainbow = S.rank === TOP ? ['#ff5a64', '#ffe066', '#5cffab', '#6aa8ff', '#c77dff'][Math.floor(G.realTime * 6) % 5] : R.c;
    G.Pix.canvas(letter, R.l, R.l.length > 2 ? 9 : 12, rainbow, '#0b0d12', '#ffffff');
    G.Pix.canvas(name, R.n, 2, rainbow, '#0b0d12');
    const g = bar.getContext('2d'); g.fillStyle = '#0b0d12'; g.fillRect(0, 0, 132, 14); g.fillStyle = '#2a2e38'; g.fillRect(3, 3, 126, 8);
    g.fillStyle = rainbow; g.fillRect(3, 3, Math.round(126 * M.clamp01(S.pts / 100)), 8);
    feedEl.innerHTML = '';
    for (const f of S.feed) {
      const c = G.Pix.canvas(null, (f.neg ? '- ' : '+ ') + f.label + (f.n > 1 ? ' x' + f.n : ''), 2, f.neg ? '#ff5a64' : '#f2efe6', '#0b0d12');
      c.style.opacity = f.t > 2.6 ? 0.35 : 1; feedEl.appendChild(c);
    }
  };
  return S;
})();
