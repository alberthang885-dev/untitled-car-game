// ---------------------------------------------------------------------------
// CORE — namespace, math helpers, seeded RNG, event bus, content registries.
// Every other module hangs off the single global `G` so later stages can add
// systems (missions, police, garage, economy) without touching existing ones.
// ---------------------------------------------------------------------------
const G = (window.G = window.G || {});
G.VERSION = (window.UCG_NOTES && window.UCG_NOTES.ver) || 'dev';
G.TITLE = 'UNTITLED CAR GAME';
G.time = 0;        // seconds of unpaused game time
G.realTime = 0;    // seconds since boot
G.frame = 0;
// maps: the world is generated once at boot, so switching map stores the choice and reloads the page
// done: the wanted level that completes the map; lock: how a locked map is unlocked (G.Save.data.unlocked)
G.MAPS = {
  lakeside: { id: 'lakeside', name: 'Lakeside', diff: 'MEDIUM', done: 10 },
  purple: { id: 'purple', name: 'Zone: Purple', diff: 'HARD', done: 10 },
  moon: { id: 'moon', name: 'M.O.O.N.', sub: 'Motor Overdrive Orbital Nightmare', diff: 'HARDER', done: 15, lock: 'Get wrecked on Lakeside at wanted 10 or higher' },
  winter: { id: 'winter', name: 'Frostbite', sub: 'Extra map', diff: 'MEDIUM', done: 10, extra: true },
  midnight: { id: 'midnight', name: 'Midnight', sub: 'Extra map', diff: 'MEDIUM', done: 10, extra: true },
  dust: { id: 'dust', name: 'Dust Bowl', sub: 'Extra map', diff: 'EASY', done: 10, extra: true },
  nswitch: { id: 'nswitch', name: "Nubthong's Switch", sub: 'Beat him at 10 games for his car', diff: 'BOSS', lock: "Reach WANTED 15 in Nubthong's Sanctuary" },
  thai: { id: 'thai', name: "Nubthong's Sanctuary", diff: 'HARD', done: 15, lock: 'Reach wanted 15, then buy a plane ticket' },
};
G.mapOpen = id => !!G.MAPS[id] && (!G.MAPS[id].lock || !!(G.Save && G.Save.data && (G.Save.data.unlocked || {})[id]));
G.MAP = (() => { try { const m = new URLSearchParams(location.search).get('map') || localStorage.getItem('ucg_map'); return G.MAPS[m] && !G.MAPS[m].overlay ? m : 'lakeside'; } catch (e) { return 'lakeside'; } })();
G.setMap = id => { if (!G.MAPS[id]) return; try { localStorage.setItem('ucg_map', id); } catch (e) {} if (id !== G.MAP) location.reload(); };

const TAU = Math.PI * 2;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const M = (G.M = {
  clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
  clamp01: v => (v < 0 ? 0 : v > 1 ? 1 : v),
  lerp: (a, b, t) => a + (b - a) * t,
  invLerp: (a, b, v) => (v - a) / (b - a),
  smoothstep(a, b, v) { const t = M.clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); },
  damp: (a, b, lambda, dt) => a + (b - a) * (1 - Math.exp(-lambda * dt)),
  approach(v, target, step) { return v < target ? Math.min(v + step, target) : Math.max(v - step, target); },
  wrap(a) { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; },
  dampAngle(a, b, lambda, dt) { return a + M.wrap(b - a) * (1 - Math.exp(-lambda * dt)); },
  sign: v => (v < 0 ? -1 : 1),
  hash1(n) { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); },
  hash2(x, y) { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); },
  // smooth 1D value noise (for camera shake, flicker)
  noise1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return M.lerp(M.hash1(i), M.hash1(i + 1), u) * 2 - 1; },
  // smooth 2D value noise
  noise2(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = M.hash2(ix, iy), b = M.hash2(ix + 1, iy), c = M.hash2(ix, iy + 1), d = M.hash2(ix + 1, iy + 1);
    return M.lerp(M.lerp(a, b, ux), M.lerp(c, d, ux), uy);
  },
  fbm2(x, y, oct = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += a * M.noise2(x * f, y * f); f *= 2.03; a *= 0.5; } return s; },
  // critically damped spring for scalars: returns [value, velocity]
  spring(x, v, target, omega, dt) {
    const f = 1 + 2 * dt * omega, oo = omega * omega, hoo = dt * oo, hhoo = dt * hoo;
    const detInv = 1 / (f + hhoo);
    const nx = (f * x + dt * v + hhoo * target) * detInv;
    const nv = (v + hoo * (target - x)) * detInv;
    return [nx, nv];
  },
  fmtTime(h) { const hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60); return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); },
});

// Deterministic RNG (mulberry32). The city is generated from a fixed seed so
// mission placement and saved progress can rely on stable world layout.
G.RNG = class RNG {
  constructor(seed = 1) { this.s = seed >>> 0; }
  next() { let t = (this.s += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  chance(p) { return this.next() < p; }
  weighted(list) { // [{w, v}]
    let t = 0; for (const e of list) t += e.w;
    let r = this.next() * t; for (const e of list) { if ((r -= e.w) <= 0) return e.v; }
    return list[list.length - 1].v;
  }
};
G.rand = new G.RNG((Date.now() & 0xffffff) ^ 0x51ab);

// Event bus — gameplay systems talk through events so later stages
// (scoring, money, wanted level) can listen without editing emitters.
G.events = {
  _h: new Map(),
  on(type, fn) { if (!this._h.has(type)) this._h.set(type, new Set()); this._h.get(type).add(fn); return () => this.off(type, fn); },
  off(type, fn) { const s = this._h.get(type); if (s) s.delete(fn); },
  emit(type, data) { const s = this._h.get(type); if (s) for (const fn of [...s]) { try { fn(data); } catch (e) { console.error('[event ' + type + ']', e); } } },
};

// Generic content registry (vehicles now; modifications, missions, shop items later).
G.Registry = class Registry {
  constructor(name) { this.name = name; this.map = new Map(); this.list = []; }
  add(id, def) { def.id = id; if (this.map.has(id)) this.list.splice(this.list.indexOf(this.map.get(id)), 1); this.map.set(id, def); this.list.push(def); return def; }
  get(id) { return this.map.get(id); }
  has(id) { return this.map.has(id); }
  all(filter) { return filter ? this.list.filter(filter) : this.list.slice(); }
};

// Simple object pool.
G.Pool = class Pool {
  constructor(create, size = 0) { this.create = create; this.free = []; for (let i = 0; i < size; i++) this.free.push(create()); }
  get() { return this.free.length ? this.free.pop() : this.create(); }
  put(o) { this.free.push(o); }
};

// Boot-time progress reporting for the loading screen.
G.loading = {
  set(frac, msg) {
    const bar = document.querySelector('#loading .bar i'); if (bar) bar.style.width = Math.round(frac * 100) + '%';
    if (msg) { const m = document.querySelector('#loading .msg'); if (m) m.textContent = msg; }
  },
  done() { const l = document.getElementById('loading'); if (l) { l.classList.add('done'); setTimeout(() => l.remove(), 1000); } },
};
const nextFrame = () => new Promise(r => setTimeout(r, 0));
