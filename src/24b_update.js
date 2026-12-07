// In-game updater. Every build stamps window.UCG_BUILD = {v: hash, t: time} and writes dist/version.json, which is
// committed to the public repo. On start the game reads that file; if it's a different, newer build, the main menu
// shows an UPDATE button. One click downloads the new game and - where the browser allows it (Chrome/Edge) - writes
// it straight over the file you're playing, then reloads. The chosen file is remembered, so later updates are one
// click plus the browser's "allow" prompt. Elsewhere it falls back to a normal download. Saves live in the browser,
// not in the file, so progress is kept either way.
(function () {
  const RAW = 'https://raw.githubusercontent.com/alberthang885-dev/untitled-car-game/main/dist/';
  const FILE = 'Untitled Car Game.html';
  const U = G.Update = { remote: null, busy: false };
  const me = window.UCG_BUILD || { v: 'dev', t: 0 };

  // ---- remembered file handle (IndexedDB; handles can't go in localStorage)
  const idb = (mode, fn) => new Promise((res, rej) => {
    const rq = indexedDB.open('ucg-update', 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore('h');
    rq.onerror = () => rej(rq.error);
    rq.onsuccess = () => { const tx = rq.result.transaction('h', mode), r = fn(tx.objectStore('h')); tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error); };
  });
  const getHandle = () => idb('readonly', s => s.get('self')).catch(() => null);
  const putHandle = h => idb('readwrite', s => s.put(h, 'self')).catch(() => {});

  U.check = async function () {
    if (G.Web && G.Web.hosted) return; // the website is always the newest version
    const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    if (local && !/[?&]updtest/.test(location.search)) return; // the dev preview is always newest
    try {
      const r = await fetch(RAW + 'version.json?ts=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return;
      const v = await r.json();
      if (v && v.v && v.v !== me.v && v.t > me.t) { U.remote = v; U.render(); }
    } catch (e) { /* offline: nothing to do */ }
  };

  // ---- the menu badge (re-rendered whenever the main menu is built)
  U.render = function () {
    if (G.Web && !G.Web.hosted) return U.renderMoved(); // downloaded copies: updates live on the website now
    if (!U.remote) return;
    const host = document.querySelector('.screen.hub');
    if (!host || host.querySelector('.upd')) return;
    const box = document.createElement('div'); box.className = 'upd';
    const when = new Date(U.remote.t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    box.innerHTML = `<button class="upd-b"><span class="upd-dot"></span><b>UPDATE AVAILABLE</b><small>new build · ${when} · click to update</small></button><div class="upd-msg"></div><div class="upd-bar"><i></i></div>`;
    box.querySelector('.upd-b').addEventListener('click', () => U.run(box));
    host.appendChild(box);
  };

  U.renderMoved = function () {
    const host = document.querySelector('.screen.hub');
    if (!host || host.querySelector('.upd')) return;
    const box = document.createElement('div'); box.className = 'upd';
    box.innerHTML = '<button class="upd-b"><span class="upd-dot"></span><b>PLAY ON THE WEBSITE</b><small>new versions are only there · click to move your progress</small></button><div class="upd-msg"></div><div class="upd-bar"><i></i></div>';
    box.querySelector('.upd-b').addEventListener('click', async () => { G.Audio.ui('ok'); const ok = await G.Web.move(); say(box, ok ? 'Opened the website with your progress. Click Import it there.' : 'Pop-up blocked. Go to ' + G.Web.SITE + ' and use Settings → Paste save code.'); });
    host.appendChild(box);
  };
  const say = (box, t) => { box.querySelector('.upd-msg').textContent = t; box.classList.toggle('msg', !!t); };
  const bar = (box, f) => { box.classList.add('dl'); box.querySelector('.upd-bar i').style.width = Math.round(f * 100) + '%'; };

  async function download(box) {
    const r = await fetch(RAW + encodeURIComponent(FILE) + '?ts=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('download failed (' + r.status + ')');
    const total = (U.remote && U.remote.s) || 6e6, rd = r.body && r.body.getReader();
    if (!rd) return await r.blob();
    const parts = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; bar(box, Math.min(0.99, got / total)); }
    bar(box, 1);
    const blob = new Blob(parts, { type: 'text/html' });
    if (blob.size < 1e6 || !(await blob.slice(0, 200).text()).includes('<!')) throw new Error('download looked broken');
    return blob;
  }

  U.run = async function (box) {
    if (U.busy) return; U.busy = true; G.Audio.ui('ok');
    try {
      let handle = null;
      if (window.showSaveFilePicker && location.protocol === 'file:') {
        // pick (or re-use) the file to overwrite first - browsers only allow the picker straight after a click
        handle = await getHandle();
        if (handle && (await handle.requestPermission({ mode: 'readwrite' })) !== 'granted') handle = null;
        if (!handle) {
          say(box, 'Choose your current game file and click Save → Replace. Progress is kept.');
          const here = decodeURIComponent(location.pathname.split('/').pop() || FILE);
          try { handle = await window.showSaveFilePicker({ suggestedName: here, startIn: 'downloads', types: [{ description: 'Game', accept: { 'text/html': ['.html'] } }] }); }
          catch (e) { if (e.name === 'AbortError') { say(box, ''); U.busy = false; return; } handle = null; }
          if (handle) putHandle(handle);
        }
      }
      say(box, 'Downloading…');
      const blob = await download(box);
      if (handle) {
        const w = await handle.createWritable(); await w.write(blob); await w.close();
        const here = decodeURIComponent(location.pathname.split('/').pop() || '');
        if (handle.name === here) { say(box, 'Updated! Restarting…'); setTimeout(() => location.reload(), 700); }
        else { say(box, `Saved as "${handle.name}" - open that file to play the new version.`); box.classList.add('done'); }
      } else {
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = FILE; document.body.appendChild(a); a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
        say(box, 'Downloaded - open the new file from your Downloads to play it. Progress is kept.'); box.classList.add('done');
      }
    } catch (e) {
      say(box, 'Update failed: ' + (e.message || e) + ' - try again, or grab it from GitHub Releases.');
    }
    U.busy = false;
  };

  setTimeout(U.check, 1500);
})();
