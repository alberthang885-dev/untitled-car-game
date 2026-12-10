// ---------------------------------------------------------------------------
// SAVE CODES + PATCH NOTES. The game is a single HTML file (updates come from GitHub via the
//  * in-game UPDATE button, 24b_update.js). Patch notes for each new version pop up once
//    (window.UCG_NOTES, from the build's RELEASE_NOTES.md).
//  * Copy a save code / paste a save code (Settings) to move progress between copies.
// ---------------------------------------------------------------------------
G.Web = (() => {
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const W = { hosted: false, pending: null, pendingErr: null };
  W.notes = window.UCG_NOTES || null;

  const b64u = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64u = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const pipe = async (u8, stream) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer());

  // v2.6.3: short codes (UCG2). A code holds just the ids of your cars (plus a rarity digit for case cars) and your
  // progress: money, achievements, counters, stats, maps, Switch wins, used promo codes. Paint, wraps and mods are
  // left out (they made codes huge); a case car gets a fresh wrap, rolled from its slot, when the code is pasted.
  // Graphics/sound settings stay with each browser. Old UCG1 codes (the whole save) still paste fine.
  const keys = o => Object.keys(o || {}), num = v => Math.round((+v || 0) * 10) / 10;
  const nums = o => { const r = {}; for (const k in o || {}) if (+o[k]) r[k] = num(o[k]); return r; };
  W.compact = function (d) {
    const P = d.player, RI = G.RARITY.map(r => r.id);
    const c = P.owned.map(u => { const cf = P.cars[u]; if (!cf || !cf.model) return u; const ri = RI.indexOf(cf.rarity); return cf.model + (ri >= 0 ? '.' + ri : '.'); });
    return { m: Math.round(P.money || 0), c, s: Math.max(0, P.owned.indexOf(P.selectedCar)), a: keys(d.ach), n: nums(d.cnt), t: nums(d.stats), md: keys(d.mapsDone).filter(k => d.mapsDone[k]),
      u: keys(d.unlocked).filter(k => d.unlocked[k]), r: d.reached15 ? 1 : 0, td: d.tutorialDone ? 1 : 0, w: keys(d.nswitch), k: keys(d.codes), no: keys(d.notices) };
  };
  W.expand = function (o) {
    if (!o || !Array.isArray(o.c)) throw new Error('That save code looks broken.');
    const S = G.Save, d = S.defaults(), P = d.player, now = Date.now(), set = (l, v) => { const r = {}; for (const k of l || []) r[k] = v; return r; };
    d.settings = Object.assign(d.settings, JSON.parse(JSON.stringify(S.data.settings || {}))); // this browser's settings stay
    P.money = +o.m || 0; P.owned = []; P.cars = {};
    o.c.forEach((e, i) => {
      const [model, r] = String(e).split('.'); if (!G.Vehicles.get(model)) return; // a car that no longer exists
      let uid = model;
      if (r === undefined) { if (P.owned.includes(model)) return; }
      else { // a case car: its own instance, wrap rolled from its slot so the same code always gives the same wraps
        uid = 'k' + i.toString(36) + model; let h = 7; for (const ch of uid) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
        const sh = G.Cases.rollWrap(new G.RNG(h)), rar = G.RARITY[+r];
        P.cars[uid] = { model, paint: sh.pb, accent: sh.pa, livery: 'none', sheet: sh, mods: {}, bought: [], golden: false, from: 'code' };
        if (rar) P.cars[uid].rarity = rar.id;
      }
      P.owned.push(uid); if (i === o.s) P.selectedCar = uid;
    });
    if (!P.owned.length) { P.owned = ['comet', 'cab']; P.selectedCar = 'comet'; }
    if (!P.owned.includes(P.selectedCar)) P.selectedCar = P.owned[0];
    d.ach = set(o.a, now); d.cnt = Object.assign({}, o.n); d.stats = Object.assign(d.stats, o.t); d.mapsDone = set(o.md, true); d.unlocked = set(o.u, true);
    d.reached15 = !!o.r; d.tutorialDone = !!o.td; if (o.w && o.w.length) d.nswitch = set(o.w, now); if (o.k && o.k.length) d.codes = set(o.k, now); d.notices = set(o.no, now);
    return d;
  };
  W.exportCode = async function () {
    G.Save.saveNow();
    const raw = new TextEncoder().encode(JSON.stringify(W.compact(G.Save.data)));
    if (window.CompressionStream) return 'UCG2.' + b64u(await pipe(raw, new CompressionStream('deflate-raw')));
    return 'UCG2p.' + b64u(raw);
  };
  W.decode = async function (code) {
    const m = String(code || '').replace(/\s+/g, '').match(/^UCG([12])([gp]?)\.([A-Za-z0-9_-]+)$/);
    if (!m) throw new Error("That isn't a save code. It should start with UCG.");
    let u8 = unb64u(m[3]);
    const packed = m[1] === '2' ? m[2] !== 'p' : m[2] === 'g';
    if (packed) { if (!window.DecompressionStream) throw new Error('This browser is too old to read the code. Try Chrome or Edge.'); u8 = await pipe(u8, new DecompressionStream(m[1] === '2' ? 'deflate-raw' : 'gzip')); }
    let d; try { d = JSON.parse(new TextDecoder().decode(u8)); } catch (e) { throw new Error('That save code looks broken.'); }
    if (m[1] === '2') d = W.expand(d);
    if (!d || !d.player || !Array.isArray(d.player.owned)) throw new Error('That save code looks broken.');
    if ((+d.player.money || 0) >= 1e11 || d.created === 1796468120967) throw new Error("That save code has been disabled."); // (v2.6.7) the leaked maxed-out codes, and the unlock-everything code that was in the repo
    return d;
  };
  W.summary = d => '$' + Math.round(d.player.money || 0).toLocaleString() + ' · ' + d.player.owned.length + ' cars · ' + Object.keys(d.ach || {}).length + ' achievements';
  // replace this browser's progress with the imported save, then restart (migrations run on the next load)
  W.apply = function (d) {
    try { localStorage.setItem(G.Save.KEY, JSON.stringify(d)); } catch (e) { return false; }
    clearTimeout(G.Save._timer); G.Save.saveNow = () => {}; G.Save.save = () => {};
    history.replaceState(null, '', location.pathname + location.search);
    location.reload(); return true;
  };
  W.clearHash = () => { if (/#import=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); };
  { const h = location.hash.match(/#import=([A-Za-z0-9._-]+)/);
    if (h) W.decode(h[1]).then(d => { W.pending = d; if (G.UI && G.UI.cur === 'main') G.UI.show('transfer', { data: d }); }).catch(e => { W.pendingErr = e.message; }); }

  // tiny markdown for the patch notes: ### headings, - bullets, **bold**, `code`
  W.md = function (md) {
    const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const inl = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>');
    let out = '', ul = false;
    for (const line of md.split(/\r?\n/)) {
      const t = line.trim();
      if (/^- /.test(t)) { if (!ul) { out += '<ul>'; ul = true; } out += '<li>' + inl(t.slice(2)) + '</li>'; continue; }
      if (ul) { out += '</ul>'; ul = false; }
      if (/^#{2,4} /.test(t)) out += '<h3>' + inl(t.replace(/^#+ /, '')) + '</h3>'; else if (t) out += '<p>' + inl(t) + '</p>';
    }
    return out + (ul ? '</ul>' : '');
  };
  return W;
})();
