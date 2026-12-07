// ---------------------------------------------------------------------------
// DOMAIN OF NUBTHONG — Thailand-themed story map.
//  * Unlock: reach wanted 15 on any map, then buy the $100,000 plane ticket to
//    a "Random Location" in Map Select (24_ui.js).
//  * A golden-hour city with palm-lined streets, gold-roofed temples (wat) and
//    chedi stupas. Nubthong is on the radio instead of the army operator.
//  * Reach wanted 15 and Nubthong gives you his car: Nubthong's Car, a Mythic.
// ---------------------------------------------------------------------------
G.Thai = (() => {
  const TH = { on: G.MAP === 'thai' };
  TH.MILESTONES = [
    { lv: 2, line: 'WELCOME TO MY DOMAIN!', sub: 'THE POLICE HERE WORK FOR ME', color: '#ffcc33', who: 'nubthong' },
    { lv: 3, line: 'CHOPPER UP!', sub: 'I CAN SEE YOU FROM HERE', color: '#6aa8ff', who: 'nubthong' },
    { lv: 5, line: 'SEND THE ARMY!', sub: 'NOBODY OUTDRIVES NUBTHONG', color: '#c8d860', who: 'nubthong' },
    { lv: 7, line: 'TANKS!', sub: 'OKAY THIS IS GETTING SERIOUS', color: '#ff5a64', who: 'nubthong' },
    { lv: 10, line: 'STILL GOING?!', sub: 'FIVE MORE AND I\'LL BE IMPRESSED', color: '#ffa53c', who: 'nubthong' },
    { lv: 12, line: 'ORBITAL BARRAGE!', sub: 'I CALLED IN A FAVOUR', color: '#6aff8a', who: 'nubthong' },
    { lv: 14, line: 'ONE MORE LEVEL!', sub: 'YOU WON\'T. NOBODY EVER HAS.', color: '#c77dff', who: 'nubthong' },
  ];

  // Nubthong's own car: a Mythic that is never in a case and never at the dealer
  { const base = G.Vehicles.get('vanta').body, B = JSON.parse(JSON.stringify(base));
    Object.assign(B, { L: 4.7, W: 2.04, clear: 0.1, WB: 2.74, wheelR: 0.36, wheelW: 0.32, rearWheelW: 0.37, track: 0.89,
      top: [[0, 0.82], [0.1, 0.9], [0.24, 0.98], [0.38, 1.08], [0.5, 1.1], [0.62, 1.02], [0.74, 0.78], [0.9, 0.62], [1, 0.48]], belt: [0.82, 0.62], tumble: 0.7, plan: [0.1, 0.22], flare: 0.08, ws: [0.55, 0.72], rw: [0.32, 0.42], side: [0.38, 0.64] });
    G.Vehicles.add('nubthong', { name: "NUBTHONG'S CAR", maker: 'NUBTHONG', cls: 'HYPERCAR', rarity: 'mythic', event: 'nubthong', price: 400000, paint: '#0f5a3c', accent: '#e8b020',
      desc: 'Given, not won. The fastest thing in the Domain, in temple green and gold. Do not scratch it.',
      body: B,
      parts: { head: 'slim', tail: 'bar', wing: 'big', canards: true, diffuser: true, splitter: true, sideIntake: true, louvres: true, exhaust: 'quad', rims: 'aero', caliper: '#e8b020', midEngine: true, mirrors: true },
      stats: { topSpeed: 118, accel: 18.5, brake: 33, grip: 15, turn: 2.1, drift: 0.62, driftGrip: 1.7, driftAngle: 0.5, nitro: 6.5, nitroAccel: 14.5, mass: 1380, drive: 'AWD' },
      sound: { cyl: 10, base: 1.0, rough: 0.28, whine: 0.1 } }); }

  // ------------------------------------------------------------ wanted 15: Nubthong hands over the keys
  TH.gift = function () {
    const P = G.Save.data.player; if (P.owned.includes('nubthong')) return;
    const Gm = G.Game; Gm.state = 'cine'; G.Player.enabled = false;
    const el = document.createElement('div'); el.id = 'nubGift';
    el.style.cssText = 'position:fixed;inset:0;z-index:70;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 40%,rgba(60,36,10,.9),rgba(8,6,4,.96))';
    el.innerHTML = `<div style="display:flex;gap:28px;align-items:center;max-width:860px;padding:28px;color:#f6ecd8">
      <canvas width="32" height="35" style="width:224px;height:245px;image-rendering:pixelated;background:#2a1c0e;border:3px solid #e8b020"></canvas>
      <div style="flex:1"><div class="nt" style="margin-bottom:12px"></div>
        <div style="font-size:19px;line-height:1.5">"Okay, okay. You win. Nobody has ever reached wanted fifteen in my domain.<br>Here. Take my car. Don't scratch it."</div>
        <div style="display:flex;align-items:center;gap:16px;margin:18px 0"><img class="ci" style="width:220px;height:124px;object-fit:contain;background:#1a140c;border:2px solid #5a4020"><div><div style="color:#ff9a3c;font-size:12px;letter-spacing:.16em">MYTHIC</div><div style="font-size:22px;font-weight:800">NUBTHONG'S CAR</div><div style="color:#c8b898;font-size:13px">Top speed beats every other car in the game.</div></div></div>
        <button class="btn primary">TAKE THE KEYS</button></div></div>`;
    const cv = el.querySelector('canvas'); let k = 0; G.HUD.drawOp(cv, true, 'nubthong', 0);
    const talk = setInterval(() => { k++; G.HUD.drawOp(cv, k < 30 && (k % 3) !== 2, 'nubthong', k); }, 105);
    el.querySelector('.nt').appendChild(G.Pix.canvas(null, 'NUBTHONG', 5, '#ffcc33', '#0b0d12'));
    try { el.querySelector('.ci').src = G.CarThumb('nubthong'); } catch (e) {}
    document.body.appendChild(el);
    const done = () => {
      clearInterval(talk); document.removeEventListener('keydown', key, true); el.remove();
      if (!P.owned.includes('nubthong')) { P.owned.push('nubthong'); G.Save.carConfig('nubthong'); }
      G.Save.saveNow(); G.Audio && G.Audio.ui && G.Audio.ui('ok'); G.HUD.toast && G.HUD.toast("NUBTHONG'S CAR is in your garage");
      Gm.state = 'play'; G.Player.enabled = true; Gm.last = performance.now();
    };
    const key = e => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(); } };
    setTimeout(() => document.addEventListener('keydown', key, true), 700); // don't let a held key skip it
    el.querySelector('button').addEventListener('click', done);
  };
  G.events.on('wanted', e => { if (TH.on && e.level >= 15 && G.Game.state === 'play' && !(G.Tutorial && G.Tutorial.active)) setTimeout(() => TH.gift(), 1800); });
  if (!TH.on) return TH;

  // ------------------------------------------------------------ golden hour, always
  const sky = G.Sky, su = sky.update;
  sky.update = function (dt, focus) { sky.mode = 'fixed'; sky.hour = 17.0; su.call(sky, dt, focus); };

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
