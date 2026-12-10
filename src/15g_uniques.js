// ---------------------------------------------------------------------------
// UNIQUE CARS — never in cases, never at the lot, can't be sold. Each one is
// the reward for an achievement (23c_achievements.js, `car:` field).
// ---------------------------------------------------------------------------
(() => {
  const V = G.Vehicles, base = V.get('vanta').body;
  const B = o => Object.assign(JSON.parse(JSON.stringify(base)), o);
  const U = (id, d) => V.add(id, Object.assign({ rarity: 'unique', event: 'unique', price: 300000 }, d));
  U('u_halo', { name: 'HALO X', maker: 'APEX LABS', cls: 'CONCEPT HYPERCAR', paint: '#f4f6f8', accent: '#3ef0ff',
    desc: 'Questline: big air, flips, drifts, 350 km/h, 1,000 near misses and 2,000 km driven. A concept car that escaped the motor show: closed wheels, glowing blue light bar.',
    body: B({ L: 4.9, W: 2.08, clear: 0.08, WB: 2.85, wheelR: 0.36, wheelW: 0.32, rearWheelW: 0.37, track: 0.9,
      top: [[0, 0.74], [0.1, 0.84], [0.26, 0.98], [0.42, 1.12], [0.52, 1.14], [0.64, 1.02], [0.8, 0.8], [1, 0.56]], belt: [0.76, 0.6], tumble: 0.9, crown: 0.16, plan: [0.16, 0.3], flare: 0.12, ws: [0.5, 0.74], rw: [0.3, 0.46], side: [0.4, 0.64] }),
    parts: { head: 'bar', tail: 'bar', wing: 'ducktail', diffuser: true, splitter: true, sideIntake: true, exhaust: 'none', rims: 'aero', caliper: '#3ef0ff', midEngine: true, mirrors: false },
    stats: { topSpeed: 106, accel: 18.4, brake: 33, grip: 15, turn: 2.1, drift: 0.6, driftGrip: 1.7, driftAngle: 0.48, nitro: 6.4, nitroAccel: 13.8, mass: 1400, drive: 'AWD', ev: true },
    sound: { cyl: 2, base: 1.5, rough: 0.05, whine: 1.0 } });
  U('u_goldrush', { name: 'GOLD RUSH', maker: 'MIDAS', cls: 'HYPERCAR', paint: '#d8a520', accent: '#1a1408',
    desc: 'Questline: $10 million in the bank, $25 million earned, wanted 25 and 500 police cars wrecked. Solid gold paint (not solid gold), quad pipes and a horseshoe grille.',
    body: B({ L: 4.6, W: 2.06, clear: 0.11, WB: 2.72, wheelR: 0.37, wheelW: 0.33, rearWheelW: 0.38, track: 0.88,
      top: [[0, 0.98], [0.1, 1.04], [0.22, 1.1], [0.38, 1.19], [0.52, 1.2], [0.64, 1.02], [0.76, 0.84], [0.9, 0.72], [1, 0.58]], belt: [0.92, 0.76], tumble: 0.6, crown: 0.08, plan: [0.08, 0.18], ws: [0.52, 0.68], rw: [0.3, 0.42], side: [0.36, 0.62] }),
    parts: { head: 'quad', tail: 'bar', horseshoe: true, cline: true, wing: 'ducktail', exhaust: 'quad', diffuser: true, rims: 'multi', caliper: '#1a1408', midEngine: true, mirrors: true },
    stats: { topSpeed: 107, accel: 17.6, brake: 32, grip: 14.5, turn: 2.05, drift: 0.6, driftGrip: 1.7, driftAngle: 0.48, nitro: 6.5, nitroAccel: 13.5, mass: 1850, drive: 'AWD' },
    sound: { cyl: 16, base: 0.85, rough: 0.3, whine: 0.1 } });
  U('u_museo', { name: 'MUSEO 1', maker: 'CURATOR', cls: 'HYPERCAR', paint: '#5a1a2a', accent: '#e8dcc0',
    desc: 'Questline: 120 cars, five Mythics and 500 cases opened. The exhibit you can drive: burgundy, cream leather, a wing like a gallery bench.',
    body: B({ L: 4.7, W: 2.02, clear: 0.1, WB: 2.74, wheelR: 0.36, wheelW: 0.31, rearWheelW: 0.36, track: 0.88,
      top: [[0, 0.84], [0.1, 0.92], [0.24, 1.0], [0.4, 1.12], [0.52, 1.14], [0.64, 1.0], [0.78, 0.8], [1, 0.54]], belt: [0.84, 0.66], tumble: 0.75, plan: [0.12, 0.24], flare: 0.08, ws: [0.55, 0.72], rw: [0.32, 0.42], side: [0.38, 0.62] }),
    parts: { head: 'yshape', tail: 'twin', wing: 'gt', louvres: true, diffuser: true, splitter: true, sideIntake: true, exhaust: 'twinSide', rims: 'y5', caliper: '#e8dcc0', midEngine: true, mirrors: true },
    stats: { topSpeed: 104, accel: 18, brake: 33, grip: 15, turn: 2.1, drift: 0.62, driftGrip: 1.7, driftAngle: 0.5, nitro: 6.3, nitroAccel: 13.4, mass: 1420, drive: 'RWD' },
    sound: { cyl: 10, base: 1.05, rough: 0.3, whine: 0.1 } });
  U('u_globe', { name: 'GLOBETROTTER', maker: 'APEX LABS', cls: 'HYPERCAR', paint: '#1a3a6a', accent: '#8bd12a',
    desc: 'Questline: every map, all of Nubthong’s games, 5,000 km and 48 hours of play. Earth blue with continent green, shark fin, and enough fuel for a world tour.',
    body: B({ L: 4.72, W: 2.04, clear: 0.09, WB: 2.72, wheelR: 0.36, wheelW: 0.32, rearWheelW: 0.37, track: 0.89,
      top: [[0, 0.82], [0.1, 0.9], [0.24, 0.98], [0.38, 1.1], [0.5, 1.13], [0.62, 1.04], [0.76, 0.8], [0.9, 0.64], [1, 0.5]], belt: [0.82, 0.62], tumble: 0.8, plan: [0.12, 0.24], flare: 0.09, ws: [0.55, 0.72], rw: [0.32, 0.42], side: [0.38, 0.64] }),
    parts: { head: 'slim', tail: 'bar', wing: 'big', sharkFin: true, canards: true, diffuser: true, splitter: true, sideIntake: true, exhaust: 'center', rims: 'aero', caliper: '#8bd12a', midEngine: true, mirrors: true },
    stats: { topSpeed: 108, accel: 18.2, brake: 33, grip: 15, turn: 2.1, drift: 0.6, driftGrip: 1.7, driftAngle: 0.48, nitro: 6.5, nitroAccel: 14, mass: 1380, drive: 'AWD' },
    sound: { cyl: 8, base: 1.1, rough: 0.28, whine: 0.12 } });
  // v2.6.5: four more, each as hard to earn as Nubthong's car or the Chimera (questlines in 23c_achievements.js)
  U('u_eclipse', { name: 'ECLIPSE', maker: 'ZORB', cls: 'ALIEN HYPERCAR', paint: '#14161e', accent: '#3dff8a',
    desc: 'Questline: complete M.O.O.N., reach wanted 25 and then 30 up there, and wreck 250 alien hovers. Their own tech, taken off them: it floats on glowing pads instead of wheels.',
    body: { L: 5.0, W: 2.05, clear: 0.3, WB: 2.9, wheelZ: 0, track: 0.84, wheelR: 0.34, wheelW: 0.26,
      top: [[0, 0.7], [0.08, 0.88], [0.26, 1.04], [0.46, 1.1], [0.64, 1.02], [0.8, 0.84], [0.92, 0.66], [1, 0.48]], belt: [0.78, 0.66], tumble: 0.92, plan: [0.3, 0.42], flare: 0, bumper: [0.4, 0.42], crown: 0.14,
      ws: [0.6, 0.82], rw: [0.18, 0.36], side: [0.36, 0.6], bPillar: 0 },
    parts: { head: 'bar', tail: 'bar', hover: true, exhaust: 'none', mirrors: false, rims: 'aero', underglow: '#3dff8a', sharkFin: true },
    stats: { topSpeed: 109, accel: 18.6, brake: 34, grip: 15.5, turn: 2.2, drift: 0.55, driftGrip: 1.8, driftAngle: 0.46, nitro: 7, nitroAccel: 14.2, mass: 1300, drive: 'AWD', ev: true },
    sound: { cyl: 2, base: 1.7, rough: 0.05, whine: 1.2 } });
  U('u_crown', { name: 'CROWN JEWEL', maker: 'NUBTHONG', cls: 'HYPERCAR', paint: '#e8b020', accent: '#5a1a8a',
    desc: "Questline: beat Nubthong at all ten of his games, then beat him five times at every one, and reach wanted 25 and 30 in his Sanctuary. The car he keeps for best: temple gold and royal purple.",
    body: B({ L: 4.8, W: 2.06, clear: 0.09, WB: 2.8, wheelR: 0.37, wheelW: 0.33, rearWheelW: 0.38, track: 0.9,
      top: [[0, 0.8], [0.1, 0.88], [0.24, 0.98], [0.4, 1.1], [0.52, 1.13], [0.64, 1.02], [0.78, 0.8], [1, 0.54]], belt: [0.8, 0.62], tumble: 0.82, plan: [0.12, 0.24], flare: 0.1, ws: [0.52, 0.72], rw: [0.3, 0.44], side: [0.38, 0.64] }),
    parts: { head: 'slim', tail: 'bar', wing: 'big', canards: true, louvres: true, diffuser: true, splitter: true, sideIntake: true, sharkFin: true, exhaust: 'quad', rims: 'y5', caliper: '#5a1a8a', midEngine: true, mirrors: true, underglow: '#b04dff' },
    stats: { topSpeed: 108, accel: 18.8, brake: 33, grip: 15.2, turn: 2.15, drift: 0.62, driftGrip: 1.7, driftAngle: 0.5, nitro: 6.8, nitroAccel: 14, mass: 1360, drive: 'AWD' },
    sound: { cyl: 12, base: 1.0, rough: 0.25, whine: 0.15 } });
  U('u_warden', { name: 'WARDEN', maker: 'LAKESIDE PD', cls: 'PURSUIT HYPERCAR', paint: '#101418', accent: '#f2f2f2',
    desc: "Questline: take the Chief's truck at wanted 40, wreck his truck three times and wreck 1,000 police vehicles. The department's last resort, built to catch you. Now it's yours.",
    body: B({ L: 4.9, W: 2.1, clear: 0.12, WB: 2.85, wheelR: 0.38, wheelW: 0.34, rearWheelW: 0.39, track: 0.9,
      top: [[0, 0.9], [0.1, 0.98], [0.24, 1.06], [0.4, 1.18], [0.52, 1.2], [0.64, 1.06], [0.78, 0.86], [1, 0.62]], belt: [0.86, 0.7], tumble: 0.7, plan: [0.1, 0.2], flare: 0.08, ws: [0.52, 0.7], rw: [0.3, 0.44], side: [0.38, 0.62] }),
    parts: { head: 'quad', tail: 'bar', wing: 'gt', lightbar: 'police', bullbar: true, diffuser: true, splitter: true, exhaust: 'quad', rims: 'multi', caliper: '#2a6aff', midEngine: true, mirrors: true },
    stats: { topSpeed: 104, accel: 17.8, brake: 36, grip: 15.5, turn: 2.05, drift: 0.55, driftGrip: 1.8, driftAngle: 0.45, nitro: 7, nitroAccel: 13.6, mass: 2300, drive: 'AWD', armor: 2.6 },
    sound: { cyl: 8, base: 0.9, rough: 0.35, whine: 0.2 } });
  U('u_apex', { name: 'APEX ZERO', maker: 'APEX LABS', cls: 'THE LAST CAR', paint: '#f2f4f8', accent: '#ff3d8b',
    desc: "Questline: own every other Unique car (Nubthong's car and the Chimera too), drive 10,000 km and play for 100 hours. The last car in the game, and the best one.",
    body: B({ L: 4.95, W: 2.1, clear: 0.07, WB: 2.9, wheelR: 0.37, wheelW: 0.34, rearWheelW: 0.39, track: 0.91,
      top: [[0, 0.7], [0.1, 0.8], [0.26, 0.94], [0.42, 1.08], [0.52, 1.1], [0.64, 0.98], [0.8, 0.76], [1, 0.52]], belt: [0.72, 0.58], tumble: 0.92, crown: 0.16, plan: [0.16, 0.3], flare: 0.12, ws: [0.5, 0.74], rw: [0.3, 0.46], side: [0.4, 0.64] }),
    parts: { head: 'bar', tail: 'bar', wing: 'big', canards: true, sharkFin: true, diffuser: true, splitter: true, sideIntake: true, louvres: true, exhaust: 'center', rims: 'aero', caliper: '#ff3d8b', midEngine: true, mirrors: false, underglow: '#ff3d8b' },
    stats: { topSpeed: 114, accel: 19.6, brake: 35, grip: 16, turn: 2.2, drift: 0.6, driftGrip: 1.75, driftAngle: 0.48, nitro: 7.4, nitroAccel: 15, mass: 1300, drive: 'AWD', armor: 1.6 },
    sound: { cyl: 12, base: 1.15, rough: 0.2, whine: 0.3 } });
})();
