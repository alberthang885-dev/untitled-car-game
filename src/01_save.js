// ---------------------------------------------------------------------------
// SAVE — versioned persistent storage. Each version bump adds a migration so
// old saves are upgraded in place and never discarded.
// ---------------------------------------------------------------------------
G.Save = {
  KEY: 'lakesideRush.save.v1',
  VERSION: 11,
  data: null,
  _timer: 0,

  defaults() {
    return {
      version: this.VERSION,
      created: Date.now(),
      settings: {
        quality: 'high',          // low | medium | high | ultra
        shadows: true,
        reflections: false,       // planar lake mirror (off: simpler look)
        bloom: true,
        grain: 0.15,
        motionFx: true,
        renderScale: 1.0,
        traffic: 1.0,
        peds: 1.0,
        units: 'kmh',
        volume: 0.75,
        musicVolume: 1.0,
        shake: true,
        showFps: false,
        crt: 0,
        gfx: 'cinematic',         // lite | cinematic (soft shadows, tilt-shift, film tones)
        retroRes: 480,            // render height in lines (0 = native); no AA, hard-pixel upscale
        camera: 0,
      },
      player: {
        selectedCar: 'comet',
        money: 2500,
        owned: ['comet', 'cab'],
        cars: {},                 // id -> { paint, accent, livery, mods: {slot: modId}, bought: [modId] }
      },
      tutorialDone: false,        // guided tutorial finished or skipped
      mapsDone: {},               // mapId -> true once wanted 10 was reached on it
      ach: {},                    // achievementId -> unlock time
      notices: {},                // one-time messages already shown (id -> time)
      unlocked: {},               // story maps unlocked (moon, thai)
      reached15: false,           // hit wanted 15 somewhere: the plane ticket to a "Random Location" is on sale
      cnt: {},                    // achievement counters (cops wrecked, ...)
      stats: { distance: 0, topSpeed: 0, bestDrift: 0, longestAir: 0, nearMisses: 0, playTime: 0, wrecks: 0, kills: 0, earned: 0 },
    };
  },

  migrations: {
    1: (d) => { // Stage 1 -> economy update
      d.player = d.player || {};
      if (!Array.isArray(d.player.owned) || !d.player.owned.length) { d.player.money = 2500; d.player.owned = ['comet', 'cab']; d.player.selectedCar = 'comet'; d.player.cars = {}; } // keep an existing economy
      if (d.settings) { d.settings.reflections = false; d.settings.grain = 0.15; delete d.settings.timeOfDay; }
      d.version = 2;
    },
    2: (d) => { if (d.settings) { d.settings.crt = 0; } d.version = 3; },
    3: (d) => { if (d.settings) d.settings.retroRes = 480; d.version = 4; },
    5: (d) => { if (d.settings) d.settings.gfx = 'cinematic'; d.version = 6; },
    6: (d) => { d.tutorialDone = !!(d.stats && d.stats.playTime > 120); d.mapsDone = d.mapsDone || {}; d.ach = d.ach || {}; d.cnt = d.cnt || {}; d.version = 7; }, // existing players skip the first-launch tutorial prompt
    // v2.1: the Lil' Red Buggy is taken back from everyone (it becomes a Special car nobody can get for now)
    7: (d) => {
      const P = d.player || {}, isBuggy = id => id === 'redbuggy' || (P.cars && P.cars[id] && P.cars[id].model === 'redbuggy');
      if (Array.isArray(P.owned)) { const gone = new Set(P.owned.filter(isBuggy)); if (isBuggy(P.selectedCar)) gone.add(P.selectedCar); for (const id of gone) { if (P.cars) delete P.cars[id]; } P.owned = P.owned.filter(id => !gone.has(id)); if (gone.has(P.selectedCar)) P.selectedCar = null; if (!P.owned.length) P.owned = ['comet', 'cab']; if (isBuggy(P.selectedCar) || !P.owned.includes(P.selectedCar)) P.selectedCar = P.owned[0]; }
      d.notices = d.notices || {}; d.version = 8;
    },
    // v2.6: Nubthong's Car is now won on Nubthong's Switch, so every copy given out before is taken back;
    // the plane ticket must now be earned at wanted 15 on Lakeside (unless Thailand is already unlocked)
    8: (d) => {
      const P = d.player || {}, isNub = id => id === 'nubthong' || (P.cars && P.cars[id] && P.cars[id].model === 'nubthong');
      if (Array.isArray(P.owned)) { const gone = P.owned.filter(isNub); for (const id of gone) if (P.cars) delete P.cars[id]; P.owned = P.owned.filter(id => !isNub(id)); if (!P.owned.length) P.owned = ['comet', 'cab']; if (!P.owned.includes(P.selectedCar)) P.selectedCar = P.owned[0]; }
      if (!(d.unlocked || {}).thai) d.reached15 = false;
      d.version = 9;
    },
    // v2.6.3: the achievement Unique cars now need several long achievements each, so every copy given out before is taken back
    9: (d) => {
      const U = ['u_halo', 'u_goldrush', 'u_museo', 'u_globe'], P = d.player || {}, isU = id => U.includes(id) || (P.cars && P.cars[id] && U.includes(P.cars[id].model));
      if (Array.isArray(P.owned)) { const gone = new Set(P.owned.filter(isU)); P.owned = P.owned.filter(id => !gone.has(id)); for (const id of gone) if (P.cars) delete P.cars[id]; if (!P.owned.length) P.owned = ['comet', 'cab']; if (!P.owned.includes(P.selectedCar)) P.selectedCar = P.owned[0]; }
      d.version = 10;
    },
    10: (d) => { if (d.ach) delete d.ach.tutorial; d.version = 11; }, // the Licensed Driver achievement is gone
    4: (d) => { if (d.settings && (d.settings.musicVolume ?? 0.6) <= 0.6) d.settings.musicVolume = 1.0; d.version = 5; },
  },

  load() {
    let d = null;
    try { const raw = localStorage.getItem(this.KEY); if (raw) d = JSON.parse(raw); } catch (e) { d = null; }
    const def = this.defaults();
    if (!d || typeof d !== 'object') d = def;
    while ((d.version || 1) < this.VERSION) {
      const mig = this.migrations[d.version || 1];
      if (!mig) { d.version = this.VERSION; break; }
      mig(d);
    }
    this.data = this._merge(def, d);
    return this.data;
  },
  _merge(def, d) {
    if (Array.isArray(def)) return Array.isArray(d) ? d : def;
    if (def && typeof def === 'object') {
      const out = {};
      for (const k of Object.keys(def)) out[k] = d && k in d ? this._merge(def[k], d[k]) : def[k];
      if (d && typeof d === 'object') for (const k of Object.keys(d)) if (!(k in out)) out[k] = d[k];
      return out;
    }
    return d === undefined || (typeof d !== typeof def && def !== null) ? def : d;
  },
  save() { clearTimeout(this._timer); this._timer = setTimeout(() => this.saveNow(), 400); },
  // wipe all progress (money, cars, unlocks, achievements) but keep the player's settings, then restart the game
  reset() {
    const keep = this.data && this.data.settings, d = this.defaults();
    if (keep) d.settings = Object.assign(d.settings, keep);
    clearTimeout(this._timer); this.data = d; this.saveNow();
    this.saveNow = () => {}; this.save = () => {}; // nothing may write the old state back before the reload
    location.reload();
  },
  saveNow() { try { localStorage.setItem(this.KEY, JSON.stringify(this.data)); } catch (e) { /* private mode */ } },
  get settings() { return this.data.settings; },
  defOf(id) { const c = this.data.player.cars[id]; return G.Vehicles.get((c && c.model) || id); },
  carConfig(id) {
    const cars = this.data.player.cars;
    const def = this.defOf(id);
    if (!cars[id]) cars[id] = { paint: def ? def.paint : '#c0c6cc', accent: def ? def.accent : '#111111', livery: 'none', mods: {}, bought: [] };
    const c = cars[id];
    if (!c.mods) c.mods = {}; if (!c.bought) c.bought = []; if (!c.accent) c.accent = def ? def.accent : '#111111';
    return c;
  },
  owns(id) { return this.data.player.owned.includes(id); },
};
G.Save.load();

G.Settings = {
  presets: {
    low:    { shadows: false, bloom: true, renderScale: 0.75, traffic: 0.6, peds: 0.5 },
    medium: { shadows: true,  bloom: true, renderScale: 0.9,  traffic: 0.8, peds: 0.75 },
    high:   { shadows: true,  bloom: true, renderScale: 1.0,  traffic: 1.0, peds: 1.0 },
    ultra:  { shadows: true,  bloom: true, renderScale: 1.25, traffic: 1.25, peds: 1.3 },
  },
  shadowSize() { return { low: 0, medium: 1024, high: 2048, ultra: 4096 }[G.Save.settings.quality] || 2048; },
  msaa() { return G.Save.settings.retroRes > 0 ? 0 : { low: 0, medium: 2, high: 4, ultra: 4 }[G.Save.settings.quality]; },
  applyPreset(q) {
    const s = G.Save.settings; s.quality = q; Object.assign(s, this.presets[q]);
    G.Save.save(); G.events.emit('settings', s);
  },
  set(key, value) { G.Save.settings[key] = value; G.Save.save(); G.events.emit('settings', G.Save.settings); },
};
