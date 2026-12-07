// ---------------------------------------------------------------------------
// PROMO CODES — typed into Settings. Each code runs once per save and is
// remembered in G.Save.data.codes. Codes register themselves here (the
// Swanmobile adds SWANWAY in 17d_swan.js).
// ---------------------------------------------------------------------------
G.Promo = (() => {
  const PR = { codes: {} };
  // add(code, fn): fn() grants the reward and returns the message to show
  PR.add = (code, fn) => { PR.codes[code.toUpperCase()] = fn; };
  PR.redeem = function (raw) {
    const code = String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!code) return { ok: false, msg: 'Type a code first.' };
    const fn = PR.codes[code]; if (!fn) return { ok: false, msg: 'That code does not exist.' };
    const d = G.Save.data; d.codes = d.codes || {};
    if (d.codes[code]) return { ok: false, msg: 'You already used that code.' };
    const msg = fn(); d.codes[code] = Date.now(); G.Save.save();
    return { ok: true, msg: msg || 'Code redeemed!' };
  };
  return PR;
})();
