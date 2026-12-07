// ---------------------------------------------------------------------------
// WEBSITE + SAVE TRANSFER. The game now lives at untitled-car-game.pages.dev.
//  * Hosted (the website): always the newest build, so no updater; instead the
//    patch notes for each new version pop up once (window.UCG_NOTES, from the
//    build's RELEASE_NOTES.md).
//  * Downloaded file: a "the game moved" box and a MOVE MY PROGRESS button that
//    opens the website with the save packed into the URL #fragment (never sent
//    to any server). The website asks before replacing its own progress.
//  * Anywhere: copy a save code / paste a save code (Settings) as a manual way.
// ---------------------------------------------------------------------------
G.Web = (() => {
  const SITE = 'https://untitled-car-game.pages.dev/';
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const W = { SITE, hosted: (/^https?:$/.test(location.protocol) && !local) || /[?&]web\b/.test(location.search), pending: null, pendingErr: null };
  W.notes = window.UCG_NOTES || null;

  const b64u = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64u = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const pipe = async (u8, stream) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer());

  W.exportCode = async function () {
    G.Save.saveNow();
    const raw = new TextEncoder().encode(JSON.stringify(G.Save.data));
    if (window.CompressionStream) return 'UCG1g.' + b64u(await pipe(raw, new CompressionStream('gzip')));
    return 'UCG1p.' + b64u(raw);
  };
  W.decode = async function (code) {
    const m = String(code || '').replace(/\s+/g, '').match(/^UCG1([gp])\.([A-Za-z0-9_-]+)$/);
    if (!m) throw new Error("That isn't a save code. It should start with UCG1.");
    let u8 = unb64u(m[2]);
    if (m[1] === 'g') { if (!window.DecompressionStream) throw new Error('This browser is too old to read the code. Try Chrome or Edge.'); u8 = await pipe(u8, new DecompressionStream('gzip')); }
    const d = JSON.parse(new TextDecoder().decode(u8));
    if (!d || !d.player || !Array.isArray(d.player.owned)) throw new Error('That save code looks broken.');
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
  W.move = async function () {
    const code = await W.exportCode();
    const w = window.open(SITE + '#import=' + code, '_blank');
    return !!w;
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
