// ---------------------------------------------------------------------------
// PIXEL FONT — a 5x7 bitmap font drawn as hard square pixels (no smoothing),
// with a chunky dark outline + drop shadow. Used for cash, the wanted number,
// the trick score panel and the game-over screen.
// ---------------------------------------------------------------------------
G.Pix = (() => {
  const F = {
    '0': [14, 17, 19, 21, 25, 17, 14], '1': [4, 12, 4, 4, 4, 4, 14], '2': [14, 17, 1, 2, 4, 8, 31], '3': [31, 2, 4, 2, 1, 17, 14],
    '4': [2, 6, 10, 18, 31, 2, 2], '5': [31, 16, 30, 1, 1, 17, 14], '6': [6, 8, 16, 30, 17, 17, 14], '7': [31, 1, 2, 4, 8, 8, 8],
    '8': [14, 17, 17, 14, 17, 17, 14], '9': [14, 17, 17, 15, 1, 2, 12],
    A: [14, 17, 17, 17, 31, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [28, 18, 17, 17, 17, 18, 28],
    E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
    I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
    M: [17, 27, 21, 21, 17, 17, 17], N: [17, 17, 25, 21, 19, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
    Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
    U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17],
    Y: [17, 17, 17, 10, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
    '$': [4, 15, 20, 14, 5, 30, 4], 'x': [0, 17, 10, 4, 10, 17, 0], '.': [0, 0, 0, 0, 0, 12, 12], ',': [0, 0, 0, 0, 12, 4, 8],
    '!': [4, 4, 4, 4, 4, 0, 4], '+': [0, 4, 4, 31, 4, 4, 0], '-': [0, 0, 0, 31, 0, 0, 0], ':': [0, 12, 12, 0, 12, 12, 0],
    '%': [24, 25, 2, 4, 8, 19, 3], '°': [12, 18, 18, 12, 0, 0, 0], '/': [0, 1, 2, 4, 8, 16, 0], "'": [12, 4, 8, 0, 0, 0, 0],
    '?': [14, 17, 1, 2, 4, 0, 4], ' ': [0, 0, 0, 0, 0, 0, 0],
  };
  const X = {};
  const glyph = ch => F[ch] || F[ch.toUpperCase()] || F['?'];
  const RING = [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 2], [1, 2], [-1, 2]];
  X.width = (t, s) => String(t).length * 6 * s - s;
  // draw at (x,y) top-left; s = size of one font pixel. hi = lighter colour for the top two rows (a pixel highlight)
  X.draw = function (g, t, x, y, s, col, out = '#0b0d12', hi = null) {
    t = String(t);
    const pass = (c, ox, oy, top) => {
      g.fillStyle = c;
      for (let i = 0; i < t.length; i++) {
        const gl = glyph(t[i]), bx = x + i * 6 * s + ox * s;
        for (let r = 0; r < 7; r++) {
          if (top !== undefined && (r < 2) !== top) continue;
          const row = gl[r]; if (!row) continue;
          for (let b = 0; b < 5; b++) if (row & (16 >> b)) g.fillRect(bx + b * s, y + (r + oy) * s, s, s);
        }
      }
    };
    if (out) for (const [ox, oy] of RING) pass(out, ox, oy);
    if (hi) { pass(col, 0, 0, false); pass(hi, 0, 0, true); } else pass(col, 0, 0);
  };
  // (re)draw text into a canvas sized to fit, padding for outline + shadow included
  X.canvas = function (cv, t, s, col, out = '#0b0d12', hi = null) {
    cv = cv || document.createElement('canvas'); t = String(t);
    const w = X.width(t, s) + 2 * s, h = 10 * s;
    if (cv.width !== w) cv.width = w; if (cv.height !== h) cv.height = h;
    const g = cv.getContext('2d'); g.clearRect(0, 0, w, h);
    X.draw(g, t, s, s, s, col, out, hi);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    return cv;
  };
  X.money = n => '$' + Math.round(n).toLocaleString('en-US');
  // 16x16 pixel-art icon for a mod slot (scaled up with hard pixels by CSS)
  X.icon = function (slot, col = '#ffcf4a') {
    const c = document.createElement('canvas'); c.width = c.height = 16; c.className = 'micon';
    const g = c.getContext('2d'), D = '#0b0d12', Wt = '#f2efe6';
    const R = (x, y, w, h, k = col) => { g.fillStyle = k; g.fillRect(x, y, w, h); };
    const O = (cx, cy, r, k = col, r0 = -1) => { g.fillStyle = k; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d <= r && d > r0) g.fillRect(x, y, 1, 1); } };
    switch (slot) {
      case 'engine': R(3, 6, 10, 7); R(5, 3, 6, 3); R(1, 8, 2, 3); R(13, 8, 2, 3); R(5, 8, 2, 2, D); R(9, 8, 2, 2, D); R(6, 4, 4, 1, D); break;
      case 'turbo': O(7, 8, 6); O(7, 8, 3, D); O(7, 8, 1.5); R(10, 2, 5, 4); R(12, 3, 2, 2, D); break;
      case 'tyres': O(8, 8, 7.5, D); O(8, 8, 7, col, 4.2); O(8, 8, 3, '#8a93a6'); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; R(Math.round(8 + Math.cos(a) * 5.6) - 1, Math.round(8 + Math.sin(a) * 5.6) - 1, 2, 2, D); } break;
      case 'suspension': for (let k = 0; k < 6; k++) R(k % 2 ? 4 : 9, 2 + k * 2, 4, 2); R(6, 2, 4, 1, Wt); R(6, 14, 4, 1, Wt); R(7, 1, 2, 14, D); for (let k = 0; k < 6; k++) R(k % 2 ? 4 : 9, 2 + k * 2, 3, 2); break;
      case 'brakes': O(8, 8, 7, '#8a93a6'); O(8, 8, 2.5, D); R(10, 2, 4, 7, '#e04848'); break;
      case 'nitro': R(5, 4, 6, 11); R(6, 2, 4, 2, '#8a93a6'); R(7, 0, 2, 2, Wt); R(5, 8, 6, 2, D); R(6, 5, 1, 2, Wt); break;
      case 'armor': R(3, 2, 10, 7); R(4, 9, 8, 2); R(5, 11, 6, 2); R(7, 13, 2, 2); R(7, 4, 2, 7, D); R(5, 6, 6, 2, D); break;
      case 'weight': R(6, 2, 4, 1, D); R(5, 3, 1, 3, D); R(10, 3, 1, 3, D); R(3, 6, 10, 2); R(2, 8, 12, 6); R(5, 10, 6, 2, D); break;
      case 'bodykit': R(1, 8, 14, 4); R(4, 5, 7, 3); R(5, 6, 5, 2, '#8a93a6'); O(4, 12.5, 2, D); O(12, 12.5, 2, D); R(0, 12, 4, 1, Wt); R(12, 12, 4, 1, Wt); break;
      case 'spoiler': R(1, 4, 14, 2); R(0, 3, 2, 5); R(14, 3, 2, 5); R(4, 6, 2, 5, '#8a93a6'); R(10, 6, 2, 5, '#8a93a6'); R(2, 11, 12, 3, D); break;
      case 'rims': O(8, 8, 7, '#8a93a6'); O(8, 8, 5.5, D); for (let k = 0; k < 5; k++) { const a = k * TAU / 5 - Math.PI / 2; for (let r = 1; r < 6; r++) R(Math.round(7.5 + Math.cos(a) * r), Math.round(7.5 + Math.sin(a) * r), 1, 1); } O(8, 8, 1.5, Wt); break;
      case 'rimfinish': O(8, 10, 4.5); R(7, 2, 2, 4); R(6, 4, 4, 3); R(6, 9, 2, 2, Wt); break;
      case 'booster': R(6, 2, 4, 9, '#8a93a6'); R(7, 0, 2, 2, '#8a93a6'); R(4, 8, 2, 4, '#8a93a6'); R(10, 8, 2, 4, '#8a93a6'); R(6, 11, 4, 2, col); R(7, 13, 2, 3, '#ffcf4a'); break;
      case 'smoke': O(5, 10, 3.5); O(10, 9, 4); O(8, 5, 3.5); O(5, 10, 1.5, Wt); break;
      case 'exhaustfx': R(1, 9, 6, 4, '#8a93a6'); R(1, 10, 6, 2, D); O(10, 11, 4); O(12, 9, 3); O(10, 11, 2, '#ffcf4a'); break;
      case 'wrap': for (let k = -16; k < 16; k += 5) for (let y = 0; y < 14; y++) R(k + y, y + 1, 2, 1, (k / 5) % 2 ? col : '#5aa0ff'); break;
      case 'underglow': R(2, 5, 12, 4, '#8a93a6'); R(4, 3, 7, 2, '#8a93a6'); O(4, 9.5, 1.8, D); O(12, 9.5, 1.8, D); R(1, 12, 14, 2); R(3, 14, 10, 1); break;
      case 'tint': R(2, 4, 12, 8, '#8a93a6'); R(3, 5, 10, 6, D); R(4, 6, 2, 1, '#5a6070'); R(4, 7, 1, 2, '#5a6070'); break;
      default: R(4, 4, 8, 8); R(6, 6, 4, 4, D);
    }
    return c;
  };
  return X;
})();
