// ---------------------------------------------------------------------------
// UI — title, main menu, free-roam setup (time of day), garage showroom
// (3D turntable studio with softbox reflections, mirrored floor, paint and
// livery pickers, stat bars), settings, controls and pause menu. Fully
// keyboard/gamepad navigable. New screens register in UI.screens.
// ---------------------------------------------------------------------------
G.UI = (() => {
  const U = { cur: null, screens: {}, focus: 0, stack: [] };
  const root = () => document.getElementById('ui');
  const ICON = {
    road: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 21 9 3M20 21 15 3M12 5v3M12 11v3M12 17v3"/></svg>',
    car: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 14l2-5a3 3 0 0 1 3-2h8a3 3 0 0 1 3 2l2 5v4H3z"/><circle cx="7.5" cy="17.5" r="1.8"/><circle cx="16.5" cy="17.5" r="1.8"/></svg>',
    gear: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/></svg>',
    keys: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/></svg>',
    play: '<svg class="ico" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg>',
    sun: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/></svg>',
    exit: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11"/></svg>',
  };

  // ------------------------------------------------------------ framework
  U.init = function () {
    G.Input.menuHandler = (nav) => U.nav(nav);
    document.addEventListener('mousemove', () => { document.body.style.cursor = ''; });
  };
  U.show = function (name, opts = {}) {
    const r = root();
    const old = r.querySelector('.screen');
    if (old) { old.classList.remove('show'); setTimeout(() => old.remove(), 300); }
    U.cur = name;
    if (!name) { G.Input.menuHandler = null; return; }
    G.Input.menuHandler = (nav) => U.nav(nav);
    const el = document.createElement('div');
    el.className = 'screen';
    r.appendChild(el);
    U.screens[name](el, opts);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('show')));
    U.el = el; U.focus = 0; U.refreshFocus();
    el.querySelectorAll('.btn,[data-nav]').forEach(b => b.addEventListener('mouseenter', () => { G.Audio.ui('hover'); }));
  };
  U.navItems = () => U.el ? [...U.el.querySelectorAll('.btn:not([disabled]),[data-nav]')] : [];
  U.refreshFocus = function () { const it = U.navItems(); it.forEach((b, i) => b.classList.toggle('focus', i === U.focus)); };
  U.nav = function (dir) {
    const it = U.navItems();
    if (U.cur === 'title') { if (dir === 'confirm' || dir === 'back') { G.Audio.ui('ok'); U.show('main'); } return; }
    if (U.onNav && U.onNav(dir)) return;
    if (!it.length) return;
    if (dir === 'down' || dir === 'right') U.focus = (U.focus + 1) % it.length;
    else if (dir === 'up' || dir === 'left') U.focus = (U.focus - 1 + it.length) % it.length;
    else if (dir === 'confirm') { it[U.focus] && it[U.focus].click(); return; }
    else if (dir === 'back') { const b = U.el.querySelector('[data-back]'); if (b) b.click(); return; }
    G.Audio.ui('hover'); U.refreshFocus();
  };
  function btn(label, fn, o = {}) {
    const b = document.createElement('button'); b.className = 'btn' + (o.primary ? ' primary' : '') + (o.small ? ' small' : '');
    // pixel-font label (the plain text stays for screen readers / lookups)
    b.innerHTML = (o.icon ? ICON[o.icon] : '') + `<span class="sr">${label}</span>` + (o.key ? `<span class="k">${o.key}</span>` : '');
    const pl = G.Pix.canvas(null, String(label).toUpperCase(), o.small ? 2 : 3, '#f2efe6', '#0b0d12'); pl.className = 'pl'; b.insertBefore(pl, b.querySelector('.k'));
    if (o.back) b.classList.add('backb');
    if (o.back) b.dataset.back = '1';
    b.addEventListener('click', () => { G.Audio.ui(o.back ? 'back' : 'ok'); fn(); });
    return b;
  }
  const logoHTML = (() => { // pixel logo, baked once into images
    const a = G.Pix.canvas(null, 'UNTITLED', 9, '#ffcf4a', '#0b0d12', '#fff1b8').toDataURL(), b = G.Pix.canvas(null, 'CAR GAME', 7, '#f2efe6', '#0b0d12', '#ffffff').toDataURL(), c = G.Pix.canvas(null, 'DRIVE - CRASH - REPEAT', 2, '#8a93a6', '#0b0d12').toDataURL();
    return `<div class="logo px"><img src="${a}"><img src="${b}"><img class="tg" src="${c}"></div>`;
  })();
  // dialog heading -> pixel title
  const ptitle = d => { const h = d.querySelector('h2'); if (!h) return; const t = h.textContent.trim(); h.innerHTML = `<span class="sr">${t}</span>`; h.appendChild(G.Pix.canvas(null, t, 4, '#ffcf4a', '#0b0d12', '#fff1b8')); };
  // swap a plain-text button's label for pixel text
  U.pixify = (b, s = 2, col = '#f2efe6') => { const t = b.textContent.trim(); if (!t) return b; b.innerHTML = `<span class="sr">${t}</span>`; const c = G.Pix.canvas(null, t.toUpperCase(), s, col, '#0b0d12'); c.className = 'pl'; b.appendChild(c); return b; };

  // ------------------------------------------------------------ screens
  U.screens.title = (el) => {
    el.classList.add('title', 'letterbox');
    el.innerHTML = logoHTML + `<div class="press"><img src="${G.Pix.canvas(null, 'PRESS ENTER', 3, '#f2efe6').toDataURL()}"></div>`;
    el.addEventListener('click', () => { G.Audio.unlock(); G.Audio.ui('ok'); U.show('main'); });
    G.Render.fx.letterbox = 0;
  };
  U.screens.main = (el) => {
    el.classList.add('menu', 'hub'); U.onNav = null;
    el.insertAdjacentHTML('afterbegin', '<div class="blogo">' + logoHTML + '</div>');
    const col = document.createElement('div'); col.className = 'col brow';
    col.appendChild(btn('Drive', () => G.Save.data.tutorialDone ? G.Game.startFreeRoam() : G.Tutorial.start(), { icon: 'road', primary: true }));
    col.appendChild(btn('Map: ' + G.MAPS[G.MAP].name, () => U.show('maps', { back: 'main' }), { icon: 'road' }));
    col.appendChild(btn('Garage', () => G.Game.openGarage('main'), { icon: 'car' }));
    col.appendChild(btn('Cases', () => G.Game.openGarage('main', 'cases'), { icon: 'gear' }));
    col.appendChild(btn('Settings', () => U.show('settings', { back: 'main' }), { icon: 'gear' }));
    col.appendChild(btn('Controls', () => U.show('controls', { back: 'main' }), { icon: 'keys' }));
    col.appendChild(btn('Achievements', () => U.show('achievements', { back: 'main' }), { icon: 'gear' }));
    [...col.children].forEach((b, i) => b.classList.add(['bb', 'bo', 'br', 'bg', 'bk'][i] || 'bk'));
    el.appendChild(col);
    const st = G.Save.data.stats, kmh = G.Save.settings.units !== 'mph';
    const dist = (st.distance / 1000 * (kmh ? 1 : 0.621)).toFixed(1), top = Math.round(st.topSpeed * (kmh ? 3.6 : 2.237));
    const foot = document.createElement('div'); foot.className = 'foot';
    const car = G.Vehicles.get(G.Save.data.player.selectedCar);
    foot.innerHTML = `<b>${car ? car.name : ''}</b> &nbsp;·&nbsp; ${dist} ${kmh ? 'KM' : 'MI'} DRIVEN &nbsp;·&nbsp; TOP ${top} ${kmh ? 'KM/H' : 'MPH'} &nbsp;·&nbsp; ${G.VERSION}`;
    el.appendChild(foot);
    setTimeout(() => G.Update && G.Update.render(), 0);
    const sv = G.Save.data, seen = sv.notices = sv.notices || {}, Wb = G.Web, N = Wb && Wb.notes;
    let next = null;
    if (Wb && Wb.pending) next = ['transfer', { data: Wb.pending }];
    else if (Wb && Wb.pendingErr) { next = ['transfer', { err: Wb.pendingErr }]; Wb.pendingErr = null; Wb.clearHash(); }
    else if (Wb && N && N.ver !== 'dev' && !seen['notes-' + N.ver]) { if ((sv.stats.playTime || 0) < 60) { seen['notes-' + N.ver] = Date.now(); G.Save.save(); } else next = ['patchnotes', {}]; } // brand-new players skip "what's new"
    if (!next) { const nt = U.NOTICES.find(n => !seen[n.id]); if (nt) next = ['notice', nt]; }
    if (next) setTimeout(() => { if (U.cur === 'main') U.show(next[0], next[1]); }, 500);
  };
  // one-time messages from the developer: each shows once per player, the first time they reach the main menu
  U.NOTICES = [
    { id: 'players-1', title: 'A MESSAGE FROM ALBERT', text: 'whoever has this game, can u msg or email albert i just wanna know how many ppl r playing it' },
  ];
  // what's new in this version (once per version)
  U.screens.patchnotes = (el, o) => {
    el.classList.add('center');
    const N = G.Web.notes, d = document.createElement('div'); d.className = 'dialog panel';
    d.innerHTML = '<div class="close-x" data-back="1">ESC · BACK</div><h2>WHAT\'S NEW</h2><div class="sub" style="color:#8bd12a;font-weight:700;letter-spacing:.08em"></div><div class="pnotes"></div>';
    d.querySelector('.sub').textContent = (N.title || '').toUpperCase(); d.querySelector('.pnotes').innerHTML = G.Web.md(N.md || ''); ptitle(d);
    const close = () => { (G.Save.data.notices = G.Save.data.notices || {})['notes-' + N.ver] = Date.now(); G.Save.save(); U.show(o.back || 'main'); };
    const act = document.createElement('div'); act.className = 'actions';
    act.appendChild(btn("LET'S DRIVE", close, { small: true, primary: true, back: true }));
    d.appendChild(act); d.querySelector('.close-x').addEventListener('click', close); el.appendChild(d);
  };
  // save transfer: confirm an imported save, or paste a save code
  U.screens.transfer = (el, o) => {
    el.classList.add('center');
    const d = document.createElement('div'), Wb = G.Web; d.className = 'dialog panel'; el.appendChild(d);
    const back = () => { Wb.pending = null; Wb.clearHash(); U.show(o.back || 'main'); };
    const confirmView = data => {
      d.innerHTML = '<h2>IMPORT PROGRESS?</h2><div class="sub" style="font-size:16px;line-height:1.5;color:#f2efe6;margin:12px 0 6px">Progress from your other copy of the game:</div><div class="sub sumy" style="font-size:20px;color:#ffcf4a;font-weight:800;margin-bottom:10px"></div><div class="sub" style="color:#ff9a9a">This replaces the progress saved here (' + Wb.summary(G.Save.data) + ').</div>';
      d.querySelector('.sumy').textContent = Wb.summary(data); ptitle(d);
      const act = document.createElement('div'); act.className = 'actions';
      act.appendChild(btn('Import it', () => { G.Audio.ui('ok'); Wb.apply(data); }, { small: true, primary: true }));
      act.appendChild(btn('Cancel', back, { small: true, back: true }));
      d.appendChild(act);
    };
    if (o.data) return confirmView(o.data);
    d.innerHTML = '<div class="close-x" data-back="1">ESC · BACK</div><h2>PASTE SAVE CODE</h2><div class="sub">Paste a code from <b style="color:#fff">Settings → Copy save code</b> in your other copy of the game.</div><textarea class="scode" spellcheck="false" placeholder="UCG1..."></textarea><div class="serr" style="color:#ff8a8a;min-height:18px;font-size:13px"></div>';
    if (o.err) d.querySelector('.serr').textContent = o.err;
    ptitle(d);
    const ta = d.querySelector('textarea'); ta.addEventListener('keydown', e => e.stopPropagation());
    const act = document.createElement('div'); act.className = 'actions';
    act.appendChild(btn('Import', async () => { try { confirmView(await Wb.decode(ta.value)); } catch (e) { G.Audio.ui('back'); d.querySelector('.serr').textContent = e.message; } }, { small: true, primary: true }));
    act.appendChild(btn('Back', back, { small: true, back: true }));
    d.appendChild(act); d.querySelector('.close-x').addEventListener('click', back);
  };
  U.screens.notice = (el, o) => {
    el.classList.add('center');
    const d = document.createElement('div'); d.className = 'dialog panel';
    d.innerHTML = '<h2></h2><div class="sub" style="font-size:17px;line-height:1.5;color:#f2efe6;margin:14px 0 22px"></div>';
    d.querySelector('h2').textContent = o.title; d.querySelector('.sub').textContent = o.text; ptitle(d);
    const close = () => { (G.Save.data.notices = G.Save.data.notices || {})[o.id] = Date.now(); G.Save.save(); U.show('main'); };
    const act = document.createElement('div'); act.className = 'actions';
    act.appendChild(btn('OK', close, { small: true, primary: true, back: true }));
    d.appendChild(act); el.appendChild(d);
  };
  U.screens.gameover = (el, o) => {
    el.classList.add('menu', 'gameover'); U.onNav = null;
    const r = o.run || { earned: 0, top: 0, bestAir: 0, tricks: 0, maxW: 0, time: 0 };
    const col = document.createElement('div'); col.className = 'col go';
    const add = (cv, cls) => { if (cls) cv.className = cls; col.appendChild(cv); return cv; };
    add(G.Pix.canvas(null, 'GAME OVER', 9, '#ff5a64', '#0b0d12', '#ffb4b8'), 'go-t');
    add(G.Pix.canvas(null, 'YOU MADE', 3, '#d8dce6'));
    const gold = v => G.Pix.canvas(m, G.Pix.money(v), 8, '#ffcf4a', '#0b0d12', '#fff1b8');
    const m = add(G.Pix.canvas(null, '$0', 8, '#ffcf4a', '#0b0d12', '#fff1b8'), 'go-m');
    const kmh = G.Save.settings.units !== 'mph', mins = Math.floor((r.time || 0) / 60), secs = Math.floor((r.time || 0) % 60);
    const st = document.createElement('div'); st.className = 'go-st';
    for (const [a, b] of [['TOP SPEED', Math.round(r.top * (kmh ? 3.6 : 2.237)) + (kmh ? ' KM/H' : ' MPH')], ['BEST AIR', r.bestAir.toFixed(1) + 'S'], ['TRICKS', r.tricks], ['MAX WANTED', r.maxW], ['SURVIVED', mins + ':' + String(secs).padStart(2, '0')]]) {
      const row = document.createElement('div'); row.append(G.Pix.canvas(null, a, 3, '#8a93a6'), G.Pix.canvas(null, String(b), 3, '#f2efe6')); st.appendChild(row);
    }
    col.appendChild(st);
    col.appendChild(btn('Drive Again', () => G.Game.startFreeRoam(), { icon: 'road', primary: true }));
    col.appendChild(btn('Main Menu', () => U.show('main'), { icon: 'car' }));
    el.appendChild(col);
    const t0 = performance.now(), dur = Math.min(2.4, 0.7 + r.earned / 5000); let lastB = 0;
    const tick = now => {
      if (!m.isConnected) return;
      const k = Math.min(1, (now - t0) / 1000 / dur), e = 1 - Math.pow(1 - k, 3);
      gold(r.earned * e);
      if (k < 1 && now - lastB > 70) { lastB = now; G.Audio.blip && G.Audio.blip(420 + 700 * e, 0.03); }
      if (k < 1) requestAnimationFrame(tick); else { m.classList.add('slam'); G.Audio.thump && G.Audio.thump(); G.Audio.cash && G.Audio.cash(); }
    };
    setTimeout(() => requestAnimationFrame(tick), 450);
  };
  const TODS = [
    { id: 'dawn', name: 'DAWN', time: '06:20', bg: 'linear-gradient(180deg,#2c3f6e 0%,#c98a86 55%,#f0a27c 70%,#2a2026 100%)' },
    { id: 'day', name: 'DAY', time: '12:30', bg: 'linear-gradient(180deg,#2a62c8 0%,#a8cbef 65%,#6b7a5a 100%)' },
    { id: 'sunset', name: 'SUNSET', time: '18:20', bg: 'linear-gradient(180deg,#26326a 0%,#d4825e 50%,#ff8f52 66%,#2c1e1e 100%)' },
    { id: 'night', name: 'NIGHT', time: '22:40', bg: 'radial-gradient(circle at 70% 25%,#c8d4ff 0 3%,transparent 4%),linear-gradient(180deg,#050916 0%,#1b2240 65%,#3a2a40 80%,#05070c 100%)' },
    { id: 'cycle', name: 'LIVE', time: '24H CYCLE', bg: 'linear-gradient(90deg,#f0a27c,#a8cbef 30%,#ff8f52 60%,#1b2240)' },
  ];
  U.screens.freeroam = (el, o) => {
    el.classList.add('center');
    const s = G.Save.settings;
    const d = document.createElement('div'); d.className = 'dialog panel';
    const car = G.Vehicles.get(G.Save.data.player.selectedCar);
    d.innerHTML = `<div class="close-x" data-back="1">ESC · BACK</div><h2>FREE ROAM</h2><div class="sub">Lakeside City is yours. Pick the light, then hit the streets in the <b style="color:#fff">${car.name}</b>.</div><div class="sectionT">TIME OF DAY</div>`;
    const tod = document.createElement('div'); tod.className = 'tod';
    TODS.forEach((t) => {
      const c = document.createElement('div'); c.className = 'card' + (s.timeOfDay === t.id ? ' on' : ''); c.style.background = t.bg; c.dataset.nav = '1';
      c.innerHTML = `<i>${t.time}</i><span>${t.name}</span>`;
      c.addEventListener('click', () => { s.timeOfDay = t.id; G.Save.save(); G.Sky.setMode(t.id); tod.querySelectorAll('.card').forEach(x => x.classList.remove('on')); c.classList.add('on'); G.Audio.ui('ok'); });
      tod.appendChild(c);
    });
    d.appendChild(tod); ptitle(d);
    const act = document.createElement('div'); act.className = 'actions';
    act.appendChild(btn('Change Car', () => G.Game.openGarage('freeroam'), { small: true, icon: 'car' }));
    act.appendChild(btn(o.resume ? 'Resume' : 'Drive', () => o.resume ? G.Game.resume() : G.Game.startFreeRoam(), { small: true, primary: true, icon: 'play' }));
    d.appendChild(act);
    d.querySelector('[data-back]').addEventListener('click', () => { G.Audio.ui('back'); o.resume ? U.show('pause') : U.show('main'); });
    el.appendChild(d);
    el.addEventListener('click', e => { if (e.target === el) d.querySelector('[data-back]').click(); });
  };
  U.screens.maps = (el, o) => {
    el.classList.add('center');
    const d = document.createElement('div'); d.className = 'dialog panel';
    const done = G.Save.data.mapsDone || {};
    d.innerHTML = '<div class="close-x" data-back="1">ESC · BACK</div><h2>MAP SELECT</h2><div class="sub">Reach each map&#39;s target <b style="color:#fff">WANTED</b> level in one run to complete it. Mythic cars drop from Exotic and Mythic cases.</div>';
    const row = document.createElement('div'); row.className = 'maps';
    const ART = { lakeside: 'linear-gradient(160deg,#f2a65a 0%,#e0645a 38%,#3a5a8a 70%,#1c2a3a 100%)', purple: 'linear-gradient(160deg,#1a0830 0%,#5a1a8a 40%,#ff3ad0 72%,#20e0ff 100%)',
      moon: 'radial-gradient(circle at 78% 22%,#3a7ad8 0 9%,transparent 10%),linear-gradient(170deg,#000 0%,#0b0d14 55%,#5a5a60 56%,#8a8a90 100%)', thai: 'linear-gradient(160deg,#ffb347 0%,#ff7a3a 35%,#c8302a 62%,#2a6a3a 100%)',
      winter: 'linear-gradient(170deg,#8e9aa8 0%,#d6dde4 50%,#f4f8fb 51%,#c9d3dc 100%)', midnight: 'radial-gradient(circle at 75% 25%,#f4f0d8 0 5%,transparent 6%),linear-gradient(170deg,#05060f 0%,#1a1440 55%,#ff3d8b 56%,#2a1a4a 100%)', dust: 'linear-gradient(170deg,#c79a62 0%,#ecc994 52%,#b98a58 53%,#8a6440 100%)', nswitch: 'linear-gradient(90deg,#eef0f3 0 16%,#1a1c22 16% 84%,#eef0f3 84% 100%)' };
    const SHOT = G.MAP_SHOTS || {}, sv = G.Save.data, money = () => sv.player.money;
    Object.values(G.MAPS).filter(m => m.id !== 'nswitch' || G.mapOpen('nswitch')).forEach(m => {
      const open = G.mapOpen(m.id), c = document.createElement('div');
      c.className = 'mapc' + (G.MAP === m.id ? ' on' : '') + (open ? '' : ' locked'); c.dataset.nav = '1';
      c.style.background = (SHOT[m.id] && open ? 'url(' + SHOT[m.id] + ') center/cover no-repeat,' : '') + (ART[m.id] || '#333');
      const ticket = m.id === 'thai' && !open && sv.reached15;
      if (ticket) { // wanted 15 somewhere: a one-way ticket to a "Random Location"
        c.classList.add('ticket'); c.classList.remove('locked'); c.style.background = 'repeating-linear-gradient(90deg,#f4ecd8 0 12px,#ece2c8 12px 24px)';
        c.innerHTML = '<span class="diff">✈ PLANE TICKET</span><b style="color:#1a1a1a;text-shadow:none">RANDOM LOCATION</b><i style="color:#5a4a2a">ONE WAY · ECONOMY</i><i class="price" style="color:#1a7a2a;font-size:15px">$100,000</i>';
      } else if (!open) {
        c.innerHTML = '<span class="diff">LOCKED</span><b>' + (m.id === 'thai' ? '???' : m.name.toUpperCase()) + '</b><i>🔒 ' + (m.id === 'thai' ? 'Reach WANTED 15 on Lakeside' : m.lock) + '</i>';
      } else {
        c.innerHTML = '<span class="diff ' + m.diff.toLowerCase() + '">' + m.diff + '</span><b>' + m.name.toUpperCase() + '</b>' + (m.sub ? '<i>' + m.sub.toUpperCase() + '</i>' : '') + (done[m.id] ? '<i class="done">✓ COMPLETED</i>' : '<i>COMPLETE AT WANTED ' + m.done + '</i>') + (G.MAP === m.id ? '<em>CURRENT</em>' : '');
      }
      if (open && m.id === 'nswitch') { const NG = G.NSwitch.GAMES.length, n = G.NSwitch.GAMES.map(x => x.id).filter(G.NSwitch.beaten).length; c.innerHTML = '<span class="diff hard">BOSS</span><b>NUBTHONG&#39;S SWITCH</b><i>' + NG + ' GAMES · BEAT THEM ALL FOR HIS CAR</i><i class="done">' + n + ' / ' + NG + ' BEATEN</i>'; }
      c.addEventListener('click', () => {
        if (ticket) {
          if (money() < 100000) { G.Audio.ui('back'); c.querySelector('.price').textContent = 'NEED $100,000'; return; }
          G.Economy.spend(100000); sv.unlocked = sv.unlocked || {}; sv.unlocked.thai = Date.now(); G.Save.saveNow(); G.Audio.ui('ok');
          c.querySelector('.price').textContent = 'BOARDING...'; const go = () => G.setMap('thai'); if (G.PlaneFX) G.PlaneFX.play(go); else setTimeout(go, 400); return;
        }
        if (!open) { G.Audio.ui('back'); return; }
        G.Audio.ui('ok'); if (m.id === G.MAP) { U.show(o.back || 'main'); return; } c.querySelector('i').textContent = 'LOADING...'; setTimeout(() => G.setMap(m.id), 150);
      });
      row.appendChild(c);
    });
    d.appendChild(row); ptitle(d);
    const act = document.createElement('div'); act.className = 'actions';
    act.appendChild(btn('Back', () => U.show(o.back || 'main'), { small: true, back: true }));
    d.appendChild(act);
    d.querySelector('.close-x').addEventListener('click', () => U.show(o.back || 'main'));
    el.appendChild(d);
  };
  U.screens.achievements = (el, o) => {
    el.classList.add('center');
    const d = document.createElement('div'); d.className = 'dialog panel';
    const A = G.Achievements, got = A.LIST.filter(a => A.has(a.id)).length;
    // questlines (v2.6.3): every unique car is a chain of steps; the next one you haven't done is highlighted with its progress
    const byId = id => A.LIST.find(x => x.id === id) || { name: id, desc: '' }, prog = a => { const pr = A.progress(a); return pr != null && a.goal ? ' (' + pr.toLocaleString() + ' / ' + a.goal.toLocaleString() + ')' : ''; };
    const quests = A.LIST.filter(a => a.needs).map(a => ({ name: a.name, steps: a.needs, done: A.has(a.id), cash: a.car ? 0 : a.reward })).concat(Object.entries(A.QUESTS || {}).map(([id, steps]) => ({ name: (G.Vehicles.get(id) || {}).name || id.toUpperCase(), steps, done: A.has(id), chief: true })));
    const qhtml = '<div class="qlines">' + quests.map(q => { const n = q.steps.filter(A.has).length, next = q.steps.find(id => !A.has(id)), na = next && byId(next);
      return '<div class="qline' + (q.done ? ' got' : '') + '"><div class="qh"><b>' + (q.done ? '✓ ' : '') + (q.cash ? 'QUESTLINE · ' : 'UNIQUE CAR · ') + q.name + (q.cash ? ' · $' + q.cash.toLocaleString() : '') + '</b><em>' + (q.done ? (q.cash ? 'PAID' : 'IN GARAGE') : n + ' / ' + q.steps.length) + '</em></div><div class="qs">' +
        q.steps.map((id, i) => '<i class="' + (A.has(id) ? 'd' : id === next ? 'c' : '') + '">' + (i + 1) + '. ' + (A.has(id) ? '✓ ' : '') + byId(id).name + '</i>').join('') + '</div>' +
        (na ? '<div class="qn">NEXT: <b>' + na.name + '</b> · ' + na.desc + prog(na) + '</div>' : '') + '</div>'; }).join('') + '</div>';
    d.innerHTML = '<div class="close-x" data-back="1">ESC · BACK</div><h2>ACHIEVEMENTS</h2><div class="sub">' + got + ' / ' + A.LIST.length + ' unlocked. Each one pays a cash bonus, once. Finish a questline to win its Unique car or its cash prize.</div><div class="achl">' + qhtml +
      A.LIST.filter(a => !a.needs).map(a => { const pr = A.progress(a), has = A.has(a.id), nm = id => (A.LIST.find(x => x.id === id) || {}).name;
        if (a.needs) return '<div class="ach' + (has ? ' got' : '') + '"><b style="color:#ff5fc8">' + (has ? '✓ ' : '') + 'UNIQUE CAR · ' + a.name + '</b><span>Needs ' + a.needs.map(id => (A.has(id) ? '✓ ' : '') + nm(id)).join(', ') + (has ? '' : ' (' + pr + '/' + a.needs.length + ')') + '</span><em>' + (has ? 'IN GARAGE' : 'CAR') + '</em></div>';
        return '<div class="ach' + (has ? ' got' : '') + '"><b>' + (has ? '✓ ' : '') + a.name + '</b><span>' + a.desc + (pr != null && !has ? ' (' + pr.toLocaleString() + '/' + a.goal.toLocaleString() + ')' : '') + '</span><em>+$' + a.reward.toLocaleString() + '</em></div>'; }).join('') + '</div>';
    ptitle(d);
    const act = document.createElement('div'); act.className = 'actions';
    act.appendChild(btn('Back', () => U.show(o.back || 'main'), { small: true, back: true }));
    d.appendChild(act);
    d.querySelector('.close-x').addEventListener('click', () => U.show(o.back || 'main'));
    el.appendChild(d);
  };
  U.screens.controls = (el, o) => {
    el.classList.add('center');
    const d = document.createElement('div'); d.className = 'dialog panel';
    const groups = [['DRIVING', [['Accelerate', ['W', '↑']], ['Brake / Reverse', ['S', '↓']], ['Steer', ['A', 'D']], ['Drift (handbrake)', ['SPACE']], ['Nitro', ['SHIFT']], ['Balloons (mod)', ['E']], ['Horn', ['H']]]],
      ['AIR', [['Jump / flip back / unstick', ['Q']], ['Pitch (hold Space)', ['W', 'S']], ['Spin', ['A', 'D']]]],
      ['VIEW', [['Camera', ['C']], ['Look back', ['B']], ['Pause', ['ESC']]]]];
    d.innerHTML = `<div class="close-x" data-back="1">ESC · BACK</div><h2>CONTROLS</h2><div class="sub">Keyboard shown. Gamepads work too: RT/LT drive, left stick steers, X/RB drift, B/LB nitro, A jump, Y camera, D-pad up balloons.</div>
      ${groups.map(([t, rows]) => `<div class="sectionT">${t}</div><div class="keys">${rows.map(([a, ks]) => `<div><span>${a}</span><span>${ks.map(k => `<kbd>${k}</kbd>`).join('')}</span></div>`).join('')}</div>`).join('')}
      <div class="sub tip">Tip: tap Space while steering to kick the tail out, then balance the slide with throttle and counter-steer. Nitro (Shift) refills slowly on its own.</div>`;
    ptitle(d);
    const act = document.createElement('div'); act.className = 'actions';
    if (o.back === 'main') act.appendChild(btn('Replay Tutorial', () => G.Tutorial.start(), { small: true, icon: 'play' }));
    act.appendChild(btn('Back', () => U.show(o.back || 'main'), { small: true, back: true }));
    d.appendChild(act);
    d.querySelector('.close-x').addEventListener('click', () => U.show(o.back || 'main'));
    el.appendChild(d);
  };
  U.screens.settings = (el, o) => {
    el.classList.add('center');
    const s = G.Save.settings;
    const d = document.createElement('div'); d.className = 'dialog panel';
    d.innerHTML = `<div class="close-x">ESC · BACK</div><h2>SETTINGS</h2><div class="sub">Changes apply instantly and are saved on this device.</div>`; ptitle(d);
    const row = (label, help, control) => { const r = document.createElement('div'); r.className = 'row'; r.innerHTML = `<label>${label}${help ? `<small>${help}</small>` : ''}</label>`; r.appendChild(control); d.appendChild(r); };
    const seg = (opts, get, set) => {
      const w = document.createElement('div'); w.className = 'seg';
      const draw = () => w.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === String(get())));
      for (const [v, l] of opts) { const b = document.createElement('button'); b.textContent = l; b.dataset.v = String(v); b.addEventListener('click', () => { set(v); draw(); G.Audio.ui('ok'); refresh(); }); w.appendChild(b); }
      draw(); w._draw = draw; return w;
    };
    const slider = (min, max, step, key, fmt) => {
      const w = document.createElement('div'); w.style.display = 'flex'; w.style.alignItems = 'center'; w.style.gap = '12px';
      const inp = document.createElement('input'); inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.value = s[key];
      const lab = document.createElement('span'); lab.style.cssText = 'font-family:var(--hfont);font-size:13px;width:44px;text-align:right'; lab.textContent = fmt(s[key]);
      inp.addEventListener('input', () => { lab.textContent = fmt(+inp.value); G.Settings.set(key, +inp.value); });
      w.appendChild(inp); w.appendChild(lab); w._inp = inp; w._lab = lab; w._key = key; w._fmt = fmt; return w;
    };
    const onoff = (key) => seg([[true, 'On'], [false, 'Off']], () => s[key], v => G.Settings.set(key, v));
    const ctrls = [];
    const q = seg([['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']], () => s.quality, v => G.Settings.applyPreset(v));
    row('Graphics quality', 'Preset for shadows, resolution and pedestrian crowds', q);
    row('Graphics style', 'Lite: crisp and fast. Cinematic: soft shadows, tilt-shift focus and soft film tones (resolution stays retro)', seg([['lite', 'Lite'], ['cinematic', 'Cinematic']], () => s.gfx, v => G.Settings.set('gfx', v)));
    row('Retro resolution', 'Renders at a low line count with no anti-aliasing, then scales up with hard pixels', seg([[360, '360p'], [480, '480p'], [720, '720p'], [0, 'Native']], () => s.retroRes, v => G.Settings.set('retroRes', v)));
    // music: the player's own track
    const mus = document.createElement('div'); mus.style.cssText = 'display:flex;gap:8px;align-items:center';
    const name = document.createElement('span'); name.style.cssText = 'font-size:12px;color:var(--muted);max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
    const file = document.createElement('input'); file.type = 'file'; file.accept = 'audio/*'; file.style.display = 'none';
    const pick = document.createElement('button'); pick.className = 'btn small'; pick.textContent = 'Load file';
    const clr = document.createElement('button'); clr.className = 'btn small'; clr.textContent = 'Clear';
    const showName = () => { name.textContent = (G.Audio.music && G.Audio.music.name) || 'No track'; };
    pick.addEventListener('click', () => { G.Audio.unlock(); file.click(); });
    file.addEventListener('change', () => { if (file.files[0]) G.Audio.setMusicFile(file.files[0]).then(showName); setTimeout(showName, 100); });
    clr.addEventListener('click', () => { G.Audio.clearMusic().then(showName); });
    mus.append(name, pick, clr, file); showName();
    row('Music', 'Play your own audio file while you drive (saved on this device)', mus);
    row('Music volume', '', slider(0, 1, 0.05, 'musicVolume', v => Math.round(v * 100) + '%'));
    const pct = v => Math.round(v * 100) + '%';
    for (const [label, help, c] of [
      ['Shadows', 'Sun & moon shadow maps', onoff('shadows')],
      ['Bloom', 'Glow from lights, neon and the sun', onoff('bloom')],
      ['Motion effects', 'Speed blur, chromatic aberration, nitro streaks', onoff('motionFx')],
      ['Film grain', '', slider(0, 1, 0.05, 'grain', pct)],
      ['Render scale', 'Lower for speed, higher for sharpness', slider(0.5, 1.5, 0.05, 'renderScale', pct)],
      ['Pedestrian density', '', slider(0, 1.5, 0.05, 'peds', pct)],
      ['Speed units', '', seg([['kmh', 'KM/H'], ['mph', 'MPH']], () => s.units, v => G.Settings.set('units', v))],
      ['Camera shake', '', onoff('shake')],
      ['Master volume', '', slider(0, 1, 0.05, 'volume', pct)],
      ['Show FPS', '', onoff('showFps')],
    ]) { row(label, help, c); ctrls.push(c); }
    { // collection progress
      const c = G.completion(), w = document.createElement('div'); w.style.cssText = 'text-align:right;font:800 16px var(--hfont);color:#ffcf4a';
      w.textContent = c.pct + '%  ·  ' + c.got + ' / ' + c.total + ' cars';
      row('Collection', 'Every car in the game has a number; collect them all', w);
    }
    { // save codes: back up progress or move it to another copy of the game
      const w = document.createElement('div'); w.style.cssText = 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:flex-end';
      const msg = document.createElement('div'); msg.style.cssText = 'width:100%;text-align:right;font-size:12px;min-height:15px;color:#5cffab';
      const mk = (t, fn) => { const b = document.createElement('button'); b.className = 'btn small'; b.textContent = t; b.addEventListener('click', fn); w.appendChild(b); };
      mk('Copy save code', async () => { G.Audio.ui('ok'); const code = await G.Web.exportCode(); try { await navigator.clipboard.writeText(code); msg.textContent = 'Copied! Paste it with Paste save code in the other copy.'; } catch (e) { U.show('transfer', { back: 'settings' }); const ta = document.querySelector('.scode'); if (ta) { ta.value = code; ta.select(); } msg.textContent = ''; } });
      mk('Paste save code', () => { G.Audio.ui('ok'); U.show('transfer', { back: 'settings' }); });
      w.appendChild(msg);
      row('Save code', 'Back up your progress as a code, or bring it in from another copy of the game', w);
    }
    { // promo codes
      const w = document.createElement('div'); w.style.cssText = 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:flex-end';
      const inp = document.createElement('input'); inp.type = 'text'; inp.placeholder = 'ENTER CODE'; inp.maxLength = 24; inp.spellcheck = false;
      inp.style.cssText = 'width:150px;padding:8px 10px;background:#0b0d12;border:2px solid #2c303a;border-radius:7px;color:#f2efe6;font:700 13px var(--hfont),sans-serif;letter-spacing:.12em;text-transform:uppercase';
      const go = document.createElement('button'); go.className = 'btn small'; go.textContent = 'Redeem';
      const msg = document.createElement('div'); msg.style.cssText = 'width:100%;text-align:right;font-size:12px;min-height:15px';
      const redeem = () => { const r = G.Promo.redeem(inp.value); msg.textContent = r.msg; msg.style.color = r.ok ? '#5cffab' : '#ff8a8a'; G.Audio.ui(r.ok ? 'ok' : 'back'); if (r.ok) inp.value = ''; };
      go.addEventListener('click', redeem); inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') redeem(); });
      w.append(inp, go, msg);
      row('Promo code', 'Got a code? Type it here for a reward. Each code works once.', w);
    }
    { // reset progress: two clicks, the second within 4 s
      const rb = document.createElement('button'); rb.className = 'btn small'; rb.textContent = 'Reset progress'; let armT = 0, tm = 0;
      rb.addEventListener('click', () => {
        if (Date.now() < armT) { rb.textContent = 'Erasing…'; G.Save.reset(); return; }
        armT = Date.now() + 4000; rb.textContent = 'Click again to erase'; rb.classList.add('br'); G.Audio.ui('ok');
        clearTimeout(tm); tm = setTimeout(() => { rb.textContent = 'Reset progress'; rb.classList.remove('br'); }, 4000);
      });
      row('Reset progress', 'Erases your money, cars, unlocks and achievements on this device and starts over. Settings are kept. Cannot be undone.', rb);
    }
    function refresh() { for (const c of ctrls) { if (c._draw) c._draw(); if (c._inp) { c._inp.value = s[c._key]; c._lab.textContent = c._fmt(s[c._key]); } } q._draw(); }
    const act = document.createElement('div'); act.className = 'actions';
    act.appendChild(btn('Done', () => U.show(o.back || 'main'), { small: true, primary: true, back: true }));
    d.appendChild(act);
    d.querySelector('.close-x').addEventListener('click', () => U.show(o.back || 'main'));
    el.appendChild(d);
  };
  U.screens.pause = (el) => {
    el.classList.add('menu', 'pausev'); U.onNav = null;
    const col = document.createElement('div'); col.className = 'col pcol panel';
    const hd = document.createElement('div'); hd.className = 'phead';
    hd.append(G.Pix.canvas(null, 'PAUSED', 6, '#ffcf4a', '#0b0d12', '#fff1b8'), G.Pix.canvas(null, 'LAKESIDE CITY - FREE ROAM', 2, '#8a93a6')); col.appendChild(hd);
    col.appendChild(btn('Resume', () => G.Game.resume(), { icon: 'play', primary: true, key: 'ESC', back: true }));
    col.appendChild(btn('Garage', () => G.Game.openGarage('pause'), { icon: 'car' }));
    col.appendChild(btn('Settings', () => U.show('settings', { back: 'pause' }), { icon: 'gear' }));
    col.appendChild(btn('Controls', () => U.show('controls', { back: 'pause' }), { icon: 'keys' }));
    col.appendChild(btn('Quit to Menu', () => G.Game.quitToMenu(), { icon: 'exit' }));
    const bs = col.querySelectorAll('.btn'); ['bb', 'bo', 'bg', 'bk', 'br'].forEach((c, i) => bs[i].classList.add(c)); bs[0].classList.remove('backb');
    el.appendChild(col);
  };

  // ------------------------------------------------------------ garage (my cars / dealer / cases)
  U.screens.garage = (el, o) => {
    el.classList.add('garage');
    const P = G.Save.data.player;
    let sortBy = 'recent', armed = null, tab = o.tab || 'mine', sel = 0, modTab = 'perf', spinning = false;
    if (tab === 'cases' && U.lastCase) sel = Math.max(0, G.Cases.cases().findIndex(x => x.id === U.lastCase));
    el.innerHTML = `<div class="topbar"><h1>GARAGE</h1><div class="gtabs"><button data-t="cases" class="star">Cases</button><button data-t="mine">My Cars</button><button data-t="dealer">Used Lot</button></div><span class="cash"></span></div>
      <div class="left"></div><div class="right panel"></div><div class="bottom"></div><div class="reel hidden"><div class="strip"></div><div class="marker"></div></div><div class="hint">DRAG TO LOOK AROUND · SCROLL TO ZOOM</div>`;
    const left = el.querySelector('.left'), right = el.querySelector('.right'), bottom = el.querySelector('.bottom'), cash = el.querySelector('.cash'), reel = el.querySelector('.reel');
    el.querySelectorAll('.gtabs button').forEach(b => { U.pixify(b, 2); b.addEventListener('click', () => { if (spinning) return; tab = b.dataset.t; sel = 0; G.Audio.ui('ok'); draw(); }); });
    { const h = el.querySelector('.topbar h1'); h.innerHTML = '<span class="sr">GARAGE</span>'; h.appendChild(G.Pix.canvas(null, 'GARAGE', 4, '#ffcf4a', '#0b0d12', '#fff1b8')); }
    const money = () => '$' + G.Economy.money.toLocaleString();
    const rarBar = (def) => { const r = G.rarityOf(def); return `<i class="rar" style="background:${r.color}"></i>`; };
    // the used lot: only four cars at a time, marked up, new stock every 10 minutes (cases are the real shop)
    const lotSlot = () => Math.floor(Date.now() / 600000);
    const dealerList = () => { const all = G.Vehicles.all(d => !d.traffic && !d.event && !d.rarity && d.price > 0).sort((a, b) => a.price - b.price), rng = new G.RNG(lotSlot() * 7919 + 13), out = []; while (out.length < Math.min(4, all.length)) { const d = rng.pick(all); if (!out.includes(d)) out.push(d); } return out.sort((a, b) => a.price - b.price); };
    const lotPrice = def => Math.round(def.price * 1.6 / 50) * 50;
    const stats = (def, cfg) => {
      const st = G.Mods.statsFor(def, cfg), r = G.displayRatings(def, st), base = G.displayRatings(def, G.Mods.statsFor(def, null)), kmh = G.Save.settings.units !== 'mph';
      const W = v => Math.round(6 + Math.min(v, 1.45) * 94); // past 100% the bar runs off the end of the box (capped so it stays on screen)
      const bar = (n, k, txt) => `<div class="stat${r[k] > 1.001 ? ' over' : ''}"><div class="lbl">${n}<b>${txt || ''}</b></div><div class="track"><i style="width:${W(base[k])}%"></i><u style="left:${W(base[k])}%;width:${Math.max(0, W(r[k]) - W(base[k]))}%"></u></div></div>`;
      return bar('Top speed', 'speed', Math.round(st.topSpeed * (kmh ? 3.6 : 2.237)) + (kmh ? ' KM/H' : ' MPH')) + bar('Acceleration', 'accel') + bar('Handling', 'handling') + bar('Drift', 'drift') + bar('Nitro', 'nitro', st.nitro.toFixed(1) + 's') + bar('Toughness', 'armor');
    };
    function draw() {
      el.querySelectorAll('.gtabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
      cash.textContent = money(); left.innerHTML = ''; right.innerHTML = ''; bottom.innerHTML = '';
      bottom.appendChild(btn('Back', () => { if (!spinning) G.Game.closeGarage(o.from, false); }, { small: true, back: true }));
      if (tab === 'mine') drawMine(); else if (tab === 'dealer') drawDealer(); else drawCases();
    }
    // ---- my cars
    function drawMine() {
      const rk = u => G.RARITY.findIndex(r => r.id === ((P.cars[u] && P.cars[u].rarity) || G.rarityOf(G.Save.defOf(u)).id));
      const ids = P.owned.slice(); if (sortBy === 'rarity') ids.sort((a, b) => rk(b) - rk(a) || G.Cases.value(b) - G.Cases.value(a)); else if (sortBy === 'value') ids.sort((a, b) => G.Cases.value(b) - G.Cases.value(a)); else if (sortBy === 'id') ids.sort((a, b) => (G.carNum(G.Save.defOf(a)) || 1e9) - (G.carNum(G.Save.defOf(b)) || 1e9)); else if (sortBy === 'name') ids.sort((a, b) => G.Save.defOf(a).name.localeCompare(G.Save.defOf(b).name)); if (sel >= ids.length) sel = 0;
      if (ids.length > 3) { const sr = document.createElement('div'); sr.className = 'sortrow'; sr.innerHTML = 'SORT ' + ['recent', 'rarity', 'value', 'name', 'id'].map(k => `<button data-s="${k}" class="${k === sortBy ? 'on' : ''}">${k}</button>`).join(''); sr.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { sortBy = b.dataset.s; sel = 0; G.Audio.ui('ok'); draw(); })); left.appendChild(sr); }
      ids.forEach((uid, i) => {
        const def = G.Save.defOf(uid), cfg = G.Save.carConfig(uid); if (!def) return;
        const it = document.createElement('div'); it.className = 'carItem' + (i === sel ? ' on' : '');
        const wrapName = cfg.sheet ? cfg.sheet.name : cfg.golden ? '★ Golden' : 'Factory paint';
        it.innerHTML = `${rarBar(def)}<div class="nm">${def.name}</div><div class="cl">${wrapName}</div><div class="price own">${P.selectedCar === uid ? 'DRIVING' : ''}</div>`;
        it.addEventListener('click', () => { sel = i; armed = null; G.Audio.ui('ok'); draw(); });
        left.appendChild(it);
      });
      const uid = ids[sel], def = G.Save.defOf(uid), cfg = G.Save.carConfig(uid);
      right.innerHTML = `<div class="maker">${def.maker} · ${def.cls}</div><h3>${def.name}</h3>
        <div class="desc">${cfg.sheet ? `<b style="color:${G.Cases.gradeOf(cfg.sheet).color}">${G.Cases.gradeOf(cfg.sheet).name}</b> · ${cfg.sheet.name}` : 'Factory paint'} · <b style="color:${G.rarityOf(def).color}">${G.rarityOf(def).name.toUpperCase()}</b>${def.event ? ' · EVENT EXCLUSIVE' : ''}</div>${stats(def, cfg)}
        <div class="tabs"><button data-t="perf">Performance</button><button data-t="style">Style</button><button data-t="paint">Paint</button></div><div class="mods"></div>`;
      right.querySelectorAll('.tabs button').forEach(b => { U.pixify(b, 2); b.classList.toggle('on', b.dataset.t === modTab); b.addEventListener('click', () => { modTab = b.dataset.t; G.Audio.ui('ok'); draw(); }); });
      const box = right.querySelector('.mods');
      if (modTab === 'paint') {
        box.insertAdjacentHTML('beforeend', '<div class="sectionT">BODY COLOUR · FREE</div><div class="swatches sw1"></div><div class="sectionT">ACCENT · USED BY WRAPS</div><div class="swatches sw2"></div>');
        const mk = (cls, key) => G.PAINTS.forEach(c => { const s = document.createElement('div'); s.className = 'swatch' + (cfg[key] === c ? ' on' : ''); s.style.background = c; s.addEventListener('click', () => { cfg[key] = c; G.Save.save(); G.Audio.ui('ok'); U.garage.setCar(def, cfg); draw(); }); box.querySelector(cls).appendChild(s); });
        mk('.sw1', 'paint'); mk('.sw2', 'accent');
      } else for (const slot of G.MOD_SLOTS.filter(s => s.cat === modTab && !(def.noBalloons && s.id === 'balloons'))) {
        box.insertAdjacentHTML('beforeend', `<div class="sectionT">${slot.name}</div>`);
        for (const m of G.Mods.all(x => x.slot === slot.id)) {
          const bought = cfg.bought.includes(m.id), eq = cfg.mods[slot.id] === m.id;
          const row = document.createElement('div'); row.className = 'modrow' + (eq ? ' eq' : '');
          row.innerHTML = `<div class="mt"><b>${m.name}</b><small>${m.desc}</small></div><button ${bought || G.Economy.money >= m.price ? '' : 'disabled'}>${eq ? 'EQUIPPED' : bought ? 'EQUIP' : '$' + m.price.toLocaleString()}</button>`;
          row.querySelector('button').addEventListener('click', () => { if (eq) { G.Mods.unequip(uid, slot.id); G.Audio.ui('back'); } else if (G.Mods.buy(uid, m.id)) G.Audio.ui('ok'); U.garage.setCar(def, cfg, true); draw(); });
          row.prepend(G.Pix.icon(slot.id, eq ? '#5cffab' : bought ? '#f2efe6' : '#ffcf4a')); U.pixify(row.querySelector('button'), 2, eq ? '#5cffab' : '#ffcf4a');
          row.addEventListener('mouseenter', () => { if (eq) return; const pv = JSON.parse(JSON.stringify(cfg)); pv.mods[slot.id] = m.id; U.garage.setCar(def, pv, true); U.garage.focus(slot.id); row.classList.add('pv'); });
          row.addEventListener('mouseleave', () => { if (eq) return; U.garage.setCar(def, cfg, true); row.classList.remove('pv'); });
          box.appendChild(row);
        }
      }
      if (P.owned.length > 1 && G.rarityOf(def).id !== 'unique') { const sb = btn(armed === uid ? 'Confirm sell $' + G.Cases.value(uid).toLocaleString() : 'Sell $' + G.Cases.value(uid).toLocaleString(), () => { if (armed !== uid) { armed = uid; G.Audio.ui('ok'); draw(); setTimeout(() => { if (armed === uid) { armed = null; if (el.isConnected) draw(); } }, 3000); return; } armed = null; if (G.Cases.sell(uid)) { G.Audio.ui('ok'); G.Save.saveNow(); sel = 0; draw(); } }, { small: true }); bottom.appendChild(sb); }
      bottom.appendChild(btn('Drive This', () => { P.selectedCar = uid; G.Save.save(); G.Game.closeGarage(o.from, true); }, { small: true, primary: true, icon: 'play' }));
      U.garage.setCar(def, cfg);
    }
    // ---- dealer (fixed prices)
    function drawDealer() {
      const list = dealerList(); if (sel >= list.length) sel = 0;
      list.forEach((def, i) => {
        const own = G.Save.owns(def.id);
        const it = document.createElement('div'); it.className = 'carItem' + (i === sel ? ' on' : '');
        it.innerHTML = `${rarBar(def)}<div class="nm">${def.name}</div><div class="cl">${def.maker} · ${def.cls}</div><div class="price ${own ? 'own' : ''}">${own ? 'OWNED' : '$' + lotPrice(def).toLocaleString()}</div>`;
        it.addEventListener('click', () => { sel = i; G.Audio.ui('ok'); draw(); });
        left.appendChild(it);
      });
      const def = list[sel], cfg = { paint: def.paint, accent: def.accent, mods: {}, bought: [], condition: 'pristine' };
      right.innerHTML = `<div class="maker">#${G.carNum(def)} · ${def.maker} · ${def.cls} · <span style="color:${G.rarityOf(def).color}">${G.rarityOf(def).name.toUpperCase()}</span></div><h3>${def.name}</h3><div class="desc">${def.desc}</div>${stats(def, cfg)}<div class="sectionT">${def.stats.drive} · ${Math.round(def.stats.mass)} KG · PRISTINE</div>`;
      if (!G.Save.owns(def.id)) { const b = btn('Buy $' + lotPrice(def).toLocaleString(), () => { if (G.Economy.buyCar(def.id, lotPrice(def))) { G.Save.carConfig(def.id).condition = 'pristine'; G.Save.save(); G.Audio.ui('ok'); draw(); } }, { small: true, primary: true, icon: 'car' }); if (G.Economy.money < lotPrice(def)) b.setAttribute('disabled', ''); bottom.appendChild(b); }
      { const left = 600 - Math.floor(Date.now() / 1000) % 600; right.insertAdjacentHTML('beforeend', `<div class="sectionT">NEW STOCK IN ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} · CASES ARE CHEAPER</div>`); }
      U.garage.setCar(def, cfg);
    }
    // ---- cases
    function drawCases() {
      const fmtLeft = ms => { const t = Math.max(0, Math.floor(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
      G.Cases.cases().forEach((c, i) => {
        const it = document.createElement('div'); it.className = 'carItem caseItem' + (i === sel ? ' on' : '');
        it.style.setProperty('--cc', c.color);
        it.innerHTML = `<i class="rar" style="background:${c.color}"></i><div class="nm">${c.name.toUpperCase()}</div><div class="cl">${c.event ? 'LIMITED EVENT · ENDS IN ' + fmtLeft(c.ends - Date.now()) : 'Random car · random sheet wrap'}</div><div class="price">$${c.price.toLocaleString()}</div>`;
        it.addEventListener('click', () => { if (spinning) return; sel = i; U.lastCase = c.id; G.Audio.ui('ok'); draw(); });
        left.appendChild(it);
      });
      const c = G.Cases.cases()[sel] || G.Cases.cases()[0];
      U.garage.setCase(c);
      const ex = []; for (let k = 0; k < 4; k++) ex.push(G.Cases.roll(c, 9000 + sel * 31 + k));
      right.innerHTML = `<div class="maker">${c.event ? 'EVENT CASE · ENDS IN ' + fmtLeft(c.ends - Date.now()) : 'CAR CASE'}</div><h3>${c.name.toUpperCase()}</h3><div class="desc">${c.event ? 'Event exclusive cars you cannot get anywhere else: ' + c.event.ids.map(id => G.Vehicles.get(id).name).join(', ') + '. Gone when the event ends.' : 'A random car, wrapped in a random cut of the sticker sheet. Sell duplicates for cash.'}</div>
        <div class="sectionT">YOU MIGHT GET</div><div class="peek">${ex.map(it => `<img src="${G.Cases.thumb(it.sheet)}" style="--rc:${(G.RARITY.find(r => r.id === it.rarity) || {}).color}">`).join('')}</div>
        <div class="sectionT">ODDS</div>${G.RARITY.filter(r => r.id !== 'unique' && (r.id !== 'mythic' || c.odds.mythic)).map(r => `<div class="odds"><i style="background:${r.color}"></i>${r.name}<b>${((c.odds[r.id] || 0) * 100).toFixed(1)}%</b></div>`).join('')}
        `;
      const b = btn('Open $' + c.price.toLocaleString(), () => openCase(c), { small: true, primary: true, icon: 'play' });
      if (G.Economy.money < c.price || spinning) b.setAttribute('disabled', '');
      bottom.appendChild(b);
    }
    function card(item) {
      const def = item.model && G.Vehicles.get(item.model), r = G.RARITY.find(x => x.id === item.rarity) || G.rarityOf(def);
            return `<div class="rcard${item.golden ? ' gold' : ''}" style="--rc:${r.color}">${def ? `<img class="car" data-m="${def.id}" data-p="${item.paint || ''}" data-a="${item.accent || ''}">` : ''}<img class="wrap" src="${G.Cases.thumb(item.sheet)}"><div class="rn">${def ? def.name : item.sheet.name.split(' #')[0]}</div><div class="rb"></div></div>`;
    }
    function openCase(c) {
      if (spinning || !G.Economy.spend(c.price)) return;
      spinning = true; draw(); U.garage.crate('shake'); { const cn = G.Save.data.cnt; cn.cases = (cn.cases || 0) + 1; } // for the Case Opener achievements
      const seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
      const win = G.Cases.roll(c, seed);
      const items = []; for (let i = 0; i < 56; i++) items.push(i === 48 ? win : G.Cases.roll(c, seed + 1000 + i));
      const strip = reel.querySelector('.strip');
      strip.innerHTML = items.map(card).join('');
      { // car renders fill in a few per tick (winner first) so opening the case never hitches
        const imgs = [...strip.querySelectorAll('img.car')], order = imgs.map((im, i) => i).sort((a, b) => (a === 48 ? -1 : b === 48 ? 1 : a - b));
        const fill = () => { for (let k = 0; k < 4 && order.length; k++) { const im = imgs[order.shift()]; if (im) im.src = G.CarThumb(im.dataset.m, im.dataset.p, im.dataset.a); } if (order.length) setTimeout(fill, 16); };
        fill();
      }
      strip.style.transition = 'none'; strip.style.transform = 'translateX(0)';
      reel.classList.remove('hidden');
      setTimeout(() => { // timer, not rAF: the reel must finish even if the tab throttles frames
        const cw = 150, center = reel.clientWidth / 2, target = 48 * cw + cw / 2 - center + (Math.random() - 0.5) * cw * 0.7;
        strip.style.transition = 'transform 6.2s cubic-bezier(0.08, 0.6, 0.12, 1)'; strip.style.transform = `translateX(${-target}px)`;
        let last = -1; const t0 = performance.now();
        const tick = () => {
          const m = new DOMMatrix(getComputedStyle(strip).transform), idx = Math.floor((-m.m41 + center) / cw);
          if (idx !== last) { last = idx; G.Audio.click(0.05); }
          if (performance.now() - t0 < 6300) requestAnimationFrame(tick);
        };
        tick();
        setTimeout(() => { reel.classList.add('hidden'); U.garage.crate('open', (G.RARITY.find(x => x.id === win.rarity) || {}).color || '#ffffff'); G.Audio.thump && G.Audio.thump(); }, 6400);
        setTimeout(() => {
          const uid = G.Cases.grant(Object.assign({ from: c.id }, win)); G.Save.saveNow();
          const def = win.model ? G.Vehicles.get(win.model) : G.Save.defOf(uid), r = G.RARITY.find(x => x.id === win.rarity);
          G.Audio.ui('ok'); G.Audio.cash();
          spinning = false;
          tab = 'cases'; U.lastCase = c.id; sel = Math.max(0, G.Cases.cases().findIndex(x => x.id === c.id)); draw(); // back on the case you just opened, ready to open another
          const ub = document.createElement('div'); ub.className = 'unbox'; ub.style.setProperty('--rc', r.color);
          ub.innerHTML = win.wrapOnly ? `<small>${r.name.toUpperCase()} WRAP</small><b>${win.sheet.name}</b><span>now on your ${def.name}</span>` : `<small>${r.name.toUpperCase()}</small><b>${def.name}</b><span><b style="color:${G.Cases.gradeOf(win.sheet).color}">${G.Cases.gradeOf(win.sheet).name}</b> · ${win.sheet.name}${def.event ? ' · EVENT EXCLUSIVE' : ''}</span>`;
          el.appendChild(ub); setTimeout(() => ub.remove(), 4200);
        }, 7500);
      }, 60);
    }
    U.onNav = (dir) => {
      if (spinning) return true;
      if (dir === 'back') { G.Game.closeGarage(o.from, false); return true; }
      const n = tab === 'mine' ? P.owned.length : tab === 'dealer' ? dealerList().length : G.Cases.cases().length;
      if (dir === 'up') { sel = (sel - 1 + n) % n; G.Audio.ui('hover'); draw(); return true; }
      if (dir === 'down') { sel = (sel + 1) % n; G.Audio.ui('hover'); draw(); return true; }
      if (dir === 'left' || dir === 'right') { const T = ['cases', 'mine', 'dealer']; tab = T[(T.indexOf(tab) + (dir === 'right' ? 1 : 2)) % 3]; sel = 0; armed = null; G.Audio.ui('hover'); draw(); return true; }
      if (dir === 'confirm') { const bs = [...bottom.querySelectorAll('.btn:not([disabled]):not(.backb)')]; const b = bs[bs.length - 1]; if (b) b.click(); return true; }
      return true;
    };
    draw();
  };

  // 3D workshop
  U.garage = (() => {
    const S = { scene: null, cam: null, car: null, az: 0.75, el: 0.2, dist: 7.2, drag: null };
    function tex(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
    S.build = function () {
      const sc = S.scene = new THREE.Scene();
      sc.background = new THREE.Color(0x1a1d22);
      S.cam = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
      const W = 26, D = 18, H = 6;
      // concrete floor with stains and bay lines
      const floorT = tex(1024, 1024, (g, w, h) => {
        g.fillStyle = '#7d7f82'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
        for (let i = 0; i < 14; i++) { const x = Math.random() * w, y = Math.random() * h, r = 20 + Math.random() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(20,18,15,0.35)'); gr.addColorStop(1, 'rgba(20,18,15,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
        g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2; for (let x = 0; x < w; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
        g.strokeStyle = '#e8c020'; g.lineWidth = 10; g.strokeRect(w * 0.3, h * 0.27, w * 0.4, h * 0.46);
      });
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: floorT, roughness: 0.75, metalness: 0.05 }));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; sc.add(floor);
      // block walls with a stripe
      const wallT = tex(1024, 256, (g, w, h) => { g.fillStyle = '#b9bdc2'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 2; for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = ((y / 32) % 2) * 32; x < w; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } } g.fillStyle = '#c8323a'; g.fillRect(0, h * 0.62, w, h * 0.08); g.fillStyle = '#3a3e44'; g.fillRect(0, h * 0.86, w, h * 0.14); });
      wallT.wrapS = THREE.RepeatWrapping; wallT.repeat.set(3, 1);
      const wallM = new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.9 });
      const wall = (w, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, H), wallM); m.position.set(x, H / 2, z); m.rotation.y = ry; m.receiveShadow = true; sc.add(m); return m; };
      wall(W, 0, -D / 2, 0); wall(D, -W / 2, 0, Math.PI / 2); wall(W, 0, D / 2, Math.PI);
      // right wall with an open roll-up door showing daylight
      const rw = new THREE.Group(); sc.add(rw);
      for (const [w, z] of [[4, -D / 2 + 2], [4, D / 2 - 2]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, H), wallM); m.position.set(W / 2, H / 2, z); m.rotation.y = -Math.PI / 2; rw.add(m); }
      const lintel = new THREE.Mesh(new THREE.PlaneGeometry(D - 8, 1.6), wallM); lintel.position.set(W / 2, H - 0.8, 0); lintel.rotation.y = -Math.PI / 2; rw.add(lintel);
      const outside = new THREE.Mesh(new THREE.PlaneGeometry(D - 8, H - 1.6), new THREE.MeshBasicMaterial({ map: tex(256, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#bcd8f2'); gr.addColorStop(0.62, '#eef4f8'); gr.addColorStop(0.64, '#8a8f88'); gr.addColorStop(1, '#6f7268'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }), color: new THREE.Color(1.6, 1.6, 1.6) }));
      outside.position.set(W / 2 + 0.6, (H - 1.6) / 2, 0); outside.rotation.y = -Math.PI / 2; sc.add(outside);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.9, D - 8), new THREE.MeshStandardMaterial({ color: 0x8a9098, metalness: 0.5, roughness: 0.5 })); door.position.set(W / 2 - 0.2, H - 1.9, 0); sc.add(door);
      // ceiling + beams + fluorescent tubes
      const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ color: 0x5a5e64, roughness: 1 })); ceil.rotation.x = Math.PI / 2; ceil.position.y = H; sc.add(ceil);
      const beamM = new THREE.MeshStandardMaterial({ color: 0x3a3e44, metalness: 0.6, roughness: 0.5 }), tubeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.4, 2.3) });
      for (let x = -9; x <= 9; x += 6) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, D), beamM); b.position.set(x, H - 0.2, 0); sc.add(b); }
      for (const x of [-6, 0, 6]) for (const z of [-4, 0, 4]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 2.4), tubeM); t.position.set(x, H - 0.6, z); sc.add(t); const h = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 2.5), beamM); h.position.set(x, H - 0.53, z); sc.add(h); }
      // props
      const box = (w, h, d, x, y, z, c, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.2 })); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; sc.add(m); return m; };
      const cyl = (r, h, x, y, z, c, seg = 16) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.3 })); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; sc.add(m); return m; };
      // drive-on scissor lift: hazard-striped bay + two low runways (nothing tall between camera and car)
      const bay = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 6.0), new THREE.MeshStandardMaterial({ roughness: 0.85, map: tex(256, 448, (g, w, h) => {
        g.fillStyle = '#e8b820'; g.fillRect(0, 0, w, h); g.fillStyle = '#1a1a1c';
        for (let k = -h; k < w + h; k += 40) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 20, 0); g.lineTo(k + 20 + h, h); g.lineTo(k + h, h); g.fill(); }
        g.fillStyle = '#34383e'; g.fillRect(16, 16, w - 32, h - 32); g.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 40; y < h - 30; y += 34) g.fillRect(30, y, w - 60, 3); }) }));
      bay.rotation.x = -Math.PI / 2; bay.position.y = 0.004; bay.receiveShadow = true; sc.add(bay);
      for (const s of [-1, 1]) {
        box(0.5, 0.03, 4.9, s * 0.8, 0.015, 0, 0xe8b820);
        for (const z of [-2.0, 2.0]) box(0.5, 0.012, 0.5, s * 0.8, 0.006, z * 1.32, 0x9a7a18);
        box(0.06, 0.06, 1.6, s * 1.32, 0.03, 0, 0x3a3e44);
      }
      box(0.5, 0.5, 0.36, 2.2, 0.25, -2.9, 0x3a3e44); box(0.36, 0.1, 0.06, 2.2, 0.42, -2.71, 0x2fd060);
      // tool chest (red, drawers)
      const chest = box(1.6, 1.0, 0.65, -10.5, 0.55, -6.5, 0xc0282e); for (let k = 0; k < 5; k++) box(1.5, 0.02, 0.02, -10.5, 0.25 + k * 0.16, -6.16, 0x222222);
      box(1.6, 0.7, 0.6, -10.5, 1.4, -6.55, 0xc0282e); box(1.62, 0.04, 0.62, -10.5, 1.06, -6.5, 0x888888);
      // workbench + vise
      box(3.2, 0.08, 0.9, -5.5, 0.95, -8.4, 0x8a5a34); for (const sx of [-1.5, 1.5]) for (const sz of [-0.38, 0.38]) box(0.08, 0.95, 0.08, -5.5 + sx, 0.47, -8.4 + sz, 0x333333);
      box(0.25, 0.2, 0.18, -4.3, 1.1, -8.2, 0x3a5a8a);
      // pegboard with tools
      const peg = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.6), new THREE.MeshStandardMaterial({ roughness: 0.9, map: tex(512, 256, (g, w, h) => { g.fillStyle = '#c8a878'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.35)'; for (let x = 8; x < w; x += 16) for (let y = 8; y < h; y += 16) { g.beginPath(); g.arc(x, y, 2, 0, TAU); g.fill(); } g.fillStyle = '#2a2c30'; for (let i = 0; i < 10; i++) { const x = 30 + i * 46; g.fillRect(x, 50, 8, 120); g.fillRect(x - 8, 40, 24, 18); } g.fillStyle = '#c0282e'; for (let i = 0; i < 4; i++) g.fillRect(40 + i * 110, 190, 70, 18); }) }));
      peg.position.set(-5.5, 2.1, -D / 2 + 0.02); sc.add(peg);
      // tyre stacks + oil drums + shelf + extinguisher + cones
      for (const [x, z] of [[9.6, -7.4], [8.6, -7.6], [-11.6, 6.5]]) for (let k = 0; k < 4; k++) { const t = cyl(0.36, 0.26, x, 0.14 + k * 0.27, z, 0x141416, 18); t.material.roughness = 0.95; }
      for (const [x, z, c] of [[-11.8, -2.5, 0x2a5aa8], [-11.8, -1.6, 0x2a5aa8], [-11.0, -2.1, 0xc0282e]]) cyl(0.3, 0.9, x, 0.45, z, c, 14);
      box(2.8, 0.05, 0.6, 3.5, 1.2, -8.6, 0x555b62); box(2.8, 0.05, 0.6, 3.5, 2.1, -8.6, 0x555b62);
      for (let k = 0; k < 6; k++) box(0.4, 0.35, 0.4, 2.4 + (k % 3) * 0.9, 1.4 + Math.floor(k / 3) * 0.9, -8.6, [0xb8874a, 0x7a8a5a, 0xb8874a][k % 3]);
      cyl(0.12, 0.55, -12.6, 0.4, 3.5, 0xd02020, 10);
      // posters + neon sign
      const bb = G.Tex.billboards;
      [[-0.5, 3.2], [7.5, 3.2]].forEach(([x, y], i) => { const t = bb.clone(); t.needsUpdate = true; t.repeat.set(0.25, 0.5); t.offset.set((i % 4) * 0.25, 0.5); const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 })); m.position.set(x, y, -D / 2 + 0.03); sc.add(m); });
      const signT = tex(1024, 256, (g) => { g.font = '700 120px "Chakra Petch", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ff4f5a'; g.shadowBlur = 24; g.fillStyle = '#ff7a82'; g.fillText('UNTITLED', 512, 92); g.font = '600 64px "Chakra Petch", sans-serif'; g.shadowColor = '#36e6ff'; g.fillStyle = '#8af2ff'; g.fillText('M O T O R S', 512, 196); });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshBasicMaterial({ map: signT, transparent: true, color: new THREE.Color(1.6, 1.6, 1.6) }));
      sign.position.set(3.5, 4.2, -D / 2 + 0.05); sc.add(sign);
      // lighting: tubes overhead + daylight through the door
      sc.add(new THREE.HemisphereLight(0xdfe6f0, 0x4a4640, 1.1));
      const key = new THREE.DirectionalLight(0xfff6ea, 1.8); key.position.set(2, 10, 3); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
      const kc = key.shadow.camera; kc.left = -8; kc.right = 8; kc.top = 8; kc.bottom = -8; kc.near = 1; kc.far = 25; key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03; sc.add(key);
      const day = new THREE.DirectionalLight(0xdbe8ff, 1.2); day.position.set(20, 4, 0); sc.add(day);
      // environment for paint reflections: bright tubes + the door
      const env = new THREE.Scene();
      env.add(new THREE.Mesh(new THREE.SphereGeometry(30, 24, 12), new THREE.MeshBasicMaterial({ color: 0x5a5e66, side: THREE.BackSide })));
      for (const x of [-6, 0, 6]) for (const z of [-4, 0, 4]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 2.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 6, 5.8) })); t.position.set(x, 6, z); env.add(t); }
      const dl = new THREE.Mesh(new THREE.PlaneGeometry(10, 4.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 2.8, 3.2), side: THREE.DoubleSide })); dl.position.set(14, 2.2, 0); dl.rotation.y = Math.PI / 2; env.add(dl);
      const pm = new THREE.PMREMGenerator(G.Render.renderer); sc.environment = pm.fromScene(env, 0.02).texture;
      S.holder = new THREE.Group(); S.holder.position.set(0, 0, 0.4); sc.add(S.holder);
      // input (camera orbit stays inside the room)
      const cvs = G.Render.canvas;
      cvs.addEventListener('pointerdown', e => { if (G.Game.state === 'garage') S.drag = { x: e.clientX, y: e.clientY, az: S.az, el: S.el }; });
      window.addEventListener('pointermove', e => { if (S.drag) { S.az = S.drag.az - (e.clientX - S.drag.x) * 0.006; S.el = M.clamp(S.drag.el + (e.clientY - S.drag.y) * 0.003, 0.04, 0.55); S.lastDrag = G.realTime; } });
      window.addEventListener('pointerup', () => { S.drag = null; });
      cvs.addEventListener('wheel', e => { if (G.Game.state === 'garage') S.dist = M.clamp(S.dist + e.deltaY * 0.004, 4.8, 8.2); }, { passive: true });
      G.events.on('resize', ({ w, h }) => { S.cam.aspect = w / h; S.cam.updateProjectionMatrix(); });
      S.cam.aspect = G.Render.w / G.Render.h; S.cam.updateProjectionMatrix();
    };
    function dispose(o) { o.traverse(m => { if (m.isMesh && m.geometry && !m.geometry.userData.shared) m.geometry.dispose(); }); }
    // ---- the case crate on the lift: idle bob, shakes while the reel spins, bursts open in the rarity colour
    function crateTex(c) {
      return G.Tex && tex(256, 256, (g, w, h) => {
        g.fillStyle = '#1b1e26'; g.fillRect(0, 0, w, h); g.fillStyle = c.color; g.fillRect(0, 0, w, 18); g.fillRect(0, h - 18, w, 18);
        for (const [x, y] of [[0, 0], [w - 40, 0], [0, h - 40], [w - 40, h - 40]]) { g.fillRect(x, y, 40, 10); g.fillRect(x, y, 10, 40); g.fillRect(x + 30, y, 10, 40); g.fillRect(x, y + 30, 40, 10); }
        g.fillStyle = 'rgba(255,255,255,0.06)'; for (let y = 26; y < h - 26; y += 12) g.fillRect(14, y, w - 28, 4);
        const t = c.wrapOnly ? 'WRAP' : 'CASE', s = 7; G.Pix.draw(g, t, (w - G.Pix.width(t, s)) / 2, 70, s, c.color, '#0b0d12');
        G.Pix.draw(g, '?', (w - G.Pix.width('?', 9)) / 2, 128, 9, '#f2efe6', '#0b0d12');
      });
    }
    S.setCase = function (c) {
      if (!S.scene) S.build();
      if (!S.crateG) {
        S.crateG = new THREE.Group(); S.crateG.position.set(0, 0, 0.4); S.scene.add(S.crateG);
        S.crateMat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.25 });
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.0, 1.2), S.crateMat); body.position.y = 0.5; body.castShadow = true; S.crateG.add(body);
        S.lid = new THREE.Group(); S.lid.position.set(0, 1.0, -0.6); S.crateG.add(S.lid);
        const lid = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.18, 1.28), S.crateMat); lid.position.set(0, 0.09, 0.6); lid.castShadow = true; S.lid.add(lid);
        S.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.55, 7, 20, 1, true), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        S.beam.position.y = 4.4; S.crateG.add(S.beam);
        S.sparks = []; for (let k = 0; k < 40; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), S.beam.material.clone()); m.visible = false; S.crateG.add(m); S.sparks.push({ m, v: new THREE.Vector3() }); }
      }
      if (S.crateCase !== c.id) { if (S.crateMat.map) S.crateMat.map.dispose(); S.crateMat.map = crateTex(c); S.crateMat.needsUpdate = true; S.crateCase = c.id; }
      S.crateG.visible = true; S.holder.visible = false; S.crateState = 'idle'; S.crateT = 0; S.lid.rotation.x = 0; S.beam.material.opacity = 0; S.sparks.forEach(s => s.m.visible = false);
    };
    S.crate = function (state, color) {
      if (!S.crateG) return; S.crateState = state; S.crateT = 0;
      if (state === 'open') {
        const col = new THREE.Color(color).multiplyScalar(2.2); S.beam.material.color.copy(col);
        S.sparks.forEach(s => { s.m.visible = true; s.m.material.color.copy(col); s.m.material.opacity = 1; s.m.position.set(G.rand.range(-0.5, 0.5), 1.0, G.rand.range(-0.4, 0.4)); s.v.set(G.rand.range(-2.5, 2.5), G.rand.range(3, 8), G.rand.range(-2.5, 2.5)); });
      }
    };
    S.setCar = function (def, cfg, force) {
      if (!S.scene) S.build();
      if (S.crateG && S.crateState !== 'open') S.crateG.visible = false;
      S.holder.visible = true;
      const key = JSON.stringify([def.id, cfg.mods || {}, cfg.sheet || 0, !!cfg.golden, cfg.condition || 'good']);
      if (S.car && S.carKey === key && !force) { G.Materials.setPaint(S.car.paint, cfg.paint, G.Mods.liveryFor(cfg), cfg.accent, cfg.sheet); return; }
      if (S.car) { S.holder.remove(S.car.root); dispose(S.car.root); }
      S.car = G.VehicleFactory.build(def, { paint: cfg.paint, livery: G.Mods.liveryFor(cfg), accent: cfg.accent, sheet: cfg.sheet, golden: cfg.golden }, { detail: 1, uniquePaint: true, clearGlass: true, uniqueLights: true, parts: G.Mods.partsFor(def, cfg) });
      S.car.root.remove(S.car.blob);
      S.car.root.traverse(o => { if (o.isMesh) { o.castShadow = !(o.material && o.material.transparent); o.receiveShadow = true; } });
      G.Damage.wear(S.car, G.conditionOf(cfg).wear, def.id.length * 97 + (cfg.float || 0) * 1e4);
      S.holder.add(S.car.root); { const bx = new THREE.Box3().setFromObject(S.car.root), sz = bx.getSize(new THREE.Vector3()); S.fitD = M.clamp(Math.max(sz.x, sz.z) / 6.2, 0.85, 1.7); } if (S.carId !== def.id) S.pop = 0; S.carId = def.id; S.carKey = key;
    };
    const FOCUS = { engine: [0.45, 0.42], turbo: [0.25, 0.18], tyres: [1.45, 0.12], brakes: [1.45, 0.1], rims: [1.45, 0.12], rimfinish: [1.45, 0.12], suspension: [1.5, 0.08], nitro: [2.7, 0.45], armor: [0.5, 0.2], weight: [0.5, 0.45], spoiler: [2.6, 0.3], bodykit: [0.9, 0.12], booster: [2.8, 0.15], smoke: [2.8, 0.15], exhaustfx: [2.8, 0.15], wrap: [1.2, 0.25], underglow: [1.1, 0.06], tint: [1.0, 0.2] };
    S.focus = function (slot) { const f = FOCUS[slot]; if (!f) return; S.az = f[0]; S.el = f[1]; S.lastDrag = G.realTime; };
    S.paint = function (def, cfg) { if (S.car) G.Materials.setPaint(S.car.paint, cfg.paint, G.Mods.liveryFor(cfg), cfg.accent, cfg.sheet); };
    S.render = function (dt) {
      S.pop = Math.min(1, (S.pop || 0) + dt * 2.5);
      if (S.crateG && S.crateG.visible) {
        S.crateT += dt; const t = S.crateT, cg = S.crateG;
        if (S.crateState === 'idle') { cg.position.y = 0.05 + Math.sin(G.realTime * 1.6) * 0.04; cg.rotation.set(0, Math.sin(G.realTime * 0.5) * 0.25, 0); }
        else if (S.crateState === 'shake') { const k = Math.min(1, t / 6.2) * 0.06 + 0.01; cg.position.set(G.rand.range(-k, k), 0.05 + G.rand.range(0, k), 0.4 + G.rand.range(-k, k)); cg.rotation.z = G.rand.range(-k, k) * 1.5; }
        else if (S.crateState === 'open') {
          cg.position.set(0, 0.05, 0.4); cg.rotation.z = 0;
          S.lid.rotation.x = -Math.min(2.3, t * 9); S.beam.material.opacity = Math.max(0, Math.min(1, t * 4) * (1 - t / 1.1)) * 0.9; S.beam.scale.set(1 + t * 0.6, 1, 1 + t * 0.6);
          for (const s of S.sparks) { s.v.y -= 9 * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += dt * 6; s.m.material.opacity = Math.max(0, 1 - t / 1.1); }
          if (t > 1.1) { cg.visible = false; S.crateState = 'done'; }
        }
      }
      if (!S.drag && G.realTime - (S.lastDrag || -9) > 3) S.az += dt * 0.12;
      if (S.car) {
        S.car.root.position.y = (1 - M.smoothstep(0, 1, S.pop)) * 0.4;
        S.car.lights.head.color.setRGB(1, 0.98, 0.92).multiplyScalar(1.2); S.car.lights.tail.color.setRGB(1, 0.06, 0.04).multiplyScalar(1.4);
        if (S.car.glow) S.car.glow.material.opacity = 1;
      }
      const c = S.cam;
      c.position.set(Math.sin(S.az) * Math.cos(S.el) * S.dist * (S.fitD || 1), 0.55 + Math.sin(S.el) * S.dist * (S.fitD || 1), 0.4 + Math.cos(S.az) * Math.cos(S.el) * S.dist * (S.fitD || 1));
      c.lookAt(0, 0.7, 0.4);
      const fx = G.Render.fx;
      fx.exposure = 1.0; fx.bloomThreshold = 1.6; fx.saturation = 1.05; fx.contrast = 1.04; fx.lift.set(0, 0, 0); fx.gain.set(1, 1, 1); fx.speed = 0; fx.streaks = 0; fx.ca = 0.06; fx.fade = 0; fx.letterbox = 0;
      G.Render.render(S.scene, c, dt);
    };
    return S;
  })();
  return U;
})();
