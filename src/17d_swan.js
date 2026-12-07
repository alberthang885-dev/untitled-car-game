// ---------------------------------------------------------------------------
// SWANMOBILE — promo code SWANWAY. A swan pedalo on wheels (Special rarity,
// never in cases or the dealer). It copies the unmodified stats of the best
// car you own, and has built-in SWAN WINGS on E (17_vehicle.js) instead of a
// balloons slot. Body parts live in 16_vehicle_mesh.js (p.swan).
// ---------------------------------------------------------------------------
(() => {
  G.Vehicles.add('swan', { name: 'SWANMOBILE', maker: 'LAKESIDE PEDALOS', cls: 'PEDALO', price: 0, paint: '#f6f6f2', accent: '#ff8a1a',
    special: 'swan', rarity: 'special', event: 'special', copyBest: true, noBalloons: true,
    desc: 'SPECIAL rarity. A swan pedalo someone bolted wheels to. Always as quick as the best car you own (without its upgrades). Press E to spread its wings and fly.',
    body: { L: 3.4, W: 1.8, clear: 0.16, WB: 2.2, wheelZ: 0, track: 0.72, wheelR: 0.3, wheelW: 0.22,
      top: [[0, 1.3], [0.06, 1.24], [0.14, 1.0], [0.3, 0.95], [0.7, 0.95], [0.86, 0.92], [1, 0.72]], belt: [0.95, 0.9], tumble: 0.9, plan: [0.26, 0.34], flare: 0, bumper: [0.36, 0.36], crown: 0.1,
      ws: [0.96, 0.97], rw: [0, 0.001], side: [0.01, 0.02], bPillar: 0, open: [0.16, 0.84] },
    parts: { swan: true, head: 'none', tail: 'none', exhaust: 'none', mirrors: false, rims: 'steel', rimTint: '#ff8a1a', caliper: '#ff8a1a' },
    stats: { topSpeed: 60, accel: 10, brake: 28, grip: 13, turn: 2.1, drift: 0.7, driftGrip: 1.7, driftAngle: 0.45, nitro: 4, nitroAccel: 9, mass: 900, drive: 'AWD' },
    sound: { cyl: 2, base: 1.4, rough: 0.2, whine: 0.25 } });
  G.Promo.add('SWANWAY', () => {
    const P = G.Save.data.player;
    if (!P.owned.includes('swan')) { P.owned.push('swan'); G.Save.carConfig('swan'); G.Save.save(); }
    G.Achievements && G.Achievements.toast && G.Achievements.toast('SWANMOBILE UNLOCKED');
    return 'The Swanmobile is in your garage. Press E while driving it to fly.';
  });
})();
