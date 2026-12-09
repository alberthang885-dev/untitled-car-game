// ---------------------------------------------------------------------------
// CHIMERA MONSTROSITY (v2.6.3) — the Chief's own truck. A massive black six-
// wheeler with everything bolted on: two machine-gun turrets on the cab, a
// cannon on the bed, rocket pods, chainsaws on the front and rocket boosters
// on the back. At wanted 35 the Chief drives it after you himself (18d_chief.js);
// reach wanted 40 and he hands it over. Not quick, nearly unbreakable, and every
// weapon fires by itself at anything chasing you (17c_specials.js, 'chimera').
// Body parts: sixWheel, chainsaws, guns, bigRockets (16_vehicle_mesh.js).
// ---------------------------------------------------------------------------
(() => {
  G.Vehicles.add('chimera', { name: 'CHIMERA MONSTROSITY', maker: 'LAKESIDE PD', cls: 'WAR TRUCK', price: 300000, paint: '#111215', accent: '#d8261e',
    rarity: 'unique', event: 'unique', special: 'chimera', ram: 0.12,
    desc: "The Chief's own truck, handed over at wanted 40. Six wheels, two machine-gun turrets, a cannon, rocket pods, chainsaws and rocket boosters. Slow, and nearly impossible to break.",
    body: { L: 7.6, W: 2.9, clear: 0.6, WB: 4.9, wheelZ: -0.3, track: 1.18, wheelR: 0.72, wheelW: 0.56,
      top: [[0, 1.75], [0.03, 1.95], [0.5, 1.95], [0.53, 2.9], [0.56, 3.1], [0.8, 3.1], [0.85, 2.3], [0.93, 2.15], [1, 1.85]],
      belt: [2.2, 2.15], tumble: 0.94, plan: [0.03, 0.07], flare: 0.04, bumper: [0.85, 0.9], crown: 0.02, ws: [0.8, 0.85], rw: [0.53, 0.56], side: [0.57, 0.79], bPillar: 0 },
    parts: { head: 'bar', tail: 'square', exhaust: 'none', mirrors: true, rims: 'offroad', tire: 'mud', caliper: '#d8261e', bullbar: true, plates: true, mudflaps: true,
      lightbar: 'police', sixWheel: true, chainsaws: true, guns: true, bigRockets: true, rocketScale: 1.4, booster: '#ff6a1f', tint: true },
    stats: { topSpeed: 54, accel: 8.5, brake: 22, grip: 15, turn: 1.5, drift: 0.3, driftGrip: 2.2, driftAngle: 0.3, nitro: 7, nitroAccel: 15, mass: 9000, drive: 'AWD', armor: 5 },
    sound: { cyl: 12, base: 0.42, rough: 1, whine: 0.08 } });
})();
