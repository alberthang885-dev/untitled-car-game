// ---------------------------------------------------------------------------
// PLANE CUTSCENE — plays when the one-way ticket is bought: a pixel-art
// airliner takes off from the Lakeside strip, climbs through clouds at sunset,
// and the screen washes out before the new map loads.
// ---------------------------------------------------------------------------
G.PlaneFX = (() => {
  const PF = {};
  const W = 320, H = 180, DUR = 4.6;
  PF.play = function (done) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#000;display:flex;align-items:center;justify-content:center';
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    cv.style.cssText = 'width:100vw;height:100vh;object-fit:cover;image-rendering:pixelated';
    wrap.appendChild(cv); document.body.appendChild(wrap);
    const g = cv.getContext('2d');
    const rng = new G.RNG(77), clouds = [];
    for (let i = 0; i < 18; i++) clouds.push({ x: rng.range(0, W * 2), y: rng.range(10, 150), w: rng.range(24, 70), s: rng.range(0.5, 1.6) });
    let t0 = performance.now(), finished = false;
    const finish = () => { if (finished) return; finished = true; wrap.remove(); done && done(); };
    if (G.Audio && G.Audio.ui) G.Audio.ui('ok');
    function plane(x, y, ang, k) {
      g.save(); g.translate(x, y); g.rotate(ang); g.scale(k, k);
      g.fillStyle = '#c9ccd2'; g.fillRect(-6, 1, 20, 3); // far wing
      g.fillStyle = '#f2f3f5'; g.beginPath(); g.moveTo(-30, -4); g.lineTo(22, -4); g.quadraticCurveTo(32, -3, 32, 0); g.quadraticCurveTo(32, 4, 22, 4); g.lineTo(-26, 4); g.closePath(); g.fill(); // fuselage
      g.fillStyle = '#1f6fd1'; g.fillRect(-28, 1, 52, 2); // cheat line
      g.fillStyle = '#f2f3f5'; g.beginPath(); g.moveTo(-30, -4); g.lineTo(-36, -15); g.lineTo(-29, -15); g.lineTo(-20, -4); g.fill(); // fin
      g.fillStyle = '#1f6fd1'; g.fillRect(-35, -14, 6, 3);
      g.fillStyle = '#e6e8ec'; g.fillRect(-34, -2, 9, 2); // tailplane
      g.fillStyle = '#2b3442'; for (let i = -20; i < 20; i += 3) g.fillRect(i, -2, 1, 1); // windows
      g.fillRect(26, -2, 3, 1); // cockpit
      g.fillStyle = '#dfe2e7'; g.beginPath(); g.moveTo(-2, 2); g.lineTo(10, 2); g.lineTo(-8, 12); g.lineTo(-13, 12); g.fill(); // near wing
      g.fillStyle = '#9aa1ab'; g.fillRect(-3, 5, 8, 3); // engine
      g.restore();
    }
    function frame(now) {
      if (finished) return;
      const t = (now - t0) / 1000, p = Math.min(1, t / DUR);
      // sky
      const sk = g.createLinearGradient(0, 0, 0, H);
      sk.addColorStop(0, '#3a2a5a'); sk.addColorStop(0.55, '#e0785a'); sk.addColorStop(1, '#ffc982');
      g.fillStyle = sk; g.fillRect(0, 0, W, H);
      g.fillStyle = '#ffe3a0'; g.beginPath(); g.arc(250, 120 + p * 30, 18, 0, Math.PI * 2); g.fill();
      // ground + runway drop away as we climb
      const lift = Math.max(0, t - 1.1) * 55;
      g.fillStyle = '#2c3a33'; g.fillRect(0, 150 + lift, W, 40);
      g.fillStyle = '#3a3f46'; g.fillRect(0, 152 + lift, W, 10);
      g.fillStyle = '#e8e8e8'; for (let i = 0; i < 12; i++) g.fillRect(((i * 34 - t * 160) % (W + 40) + W + 40) % (W + 40) - 20, 156 + lift, 14, 2);
      // clouds (parallax, thicken as we climb)
      for (const c of clouds) {
        const cx = ((c.x - t * 60 * c.s) % (W + 80) + W + 80) % (W + 80) - 80, cy = c.y + 40 - lift * 0.4 * c.s;
        g.globalAlpha = 0.55 + 0.3 * c.s / 1.6; g.fillStyle = '#ffeede';
        g.fillRect(cx, cy, c.w, 6); g.fillRect(cx + 6, cy - 4, c.w - 14, 4);
      }
      g.globalAlpha = 1;
      // plane: roll, rotate, climb
      let px, py, ang;
      if (t < 1.1) { px = 40 + t * 60; py = 147; ang = 0; }
      else { const u = t - 1.1; px = 106 + u * 38; py = 147 - u * 22 - u * u * 3; ang = -Math.min(0.32, u * 0.5); }
      plane(px, py, ang, 1 + Math.max(0, t - 2) * 0.25);
      // caption
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, 0, W, 18);
      g.fillStyle = '#fff'; g.font = 'bold 9px monospace'; g.textAlign = 'center';
      g.fillText('FLIGHT UCG-001  ·  LAKESIDE  ✈  RANDOM LOCATION', W / 2, 12);
      // white-out
      if (p > 0.8) { g.fillStyle = 'rgba(255,255,255,' + ((p - 0.8) / 0.2).toFixed(3) + ')'; g.fillRect(0, 0, W, H); }
      if (p >= 1) { finish(); return; }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    setTimeout(finish, DUR * 1000 + 900); // rAF can stall in a hidden window
    wrap.addEventListener('click', finish); // tap to skip
  };
  return PF;
})();
