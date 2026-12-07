// ---------------------------------------------------------------------------
// MYTHIC CARS — lookalikes of real hypercars (parody names). Case-only: they
// drop from Exotic (5%) and Mythic (10%) cases and never appear at the dealer.
// Each has the real car's silhouette plus its signature details (horseshoe
// grille, C-line, Y lights, louvres, shark fin, swan-neck wing...).
// ---------------------------------------------------------------------------
(() => {
  const V = G.Vehicles, base = V.get('vanta').body;
  const B = o => Object.assign(JSON.parse(JSON.stringify(base)), o);
  const M = (id, d) => V.add(id, Object.assign({ rarity: 'mythic', price: 250000 }, d));
  M('m_toro', { name: 'TORO FURIOSO', maker: 'TAURINI', cls: 'HYPERCAR', paint: '#8fd43a', accent: '#111111',
    desc: 'A V12 doorstop with Y-shaped eyes. Doors go up, everything else goes away.',
    body: B({ L: 4.85, W: 2.06, clear: 0.1, WB: 2.72, wheelR: 0.36, wheelW: 0.34, rearWheelW: 0.38, track: 0.9,
      top: [[0, 0.86], [0.08, 0.95], [0.2, 1.0], [0.36, 1.07], [0.46, 1.1], [0.56, 1.06], [0.72, 0.76], [0.88, 0.6], [1, 0.44]], belt: [0.86, 0.64], plan: [0.12, 0.26], flare: 0.09, ws: [0.56, 0.75], rw: [0.32, 0.42], side: [0.38, 0.64] }),
    parts: { head: 'yshape', tail: 'split', wing: 'gt', louvres: true, sideIntake: true, diffuser: true, splitter: true, exhaust: 'center', rims: 'aero', caliper: '#e8b020', midEngine: true, mirrors: true },
    stats: { topSpeed: 97, accel: 16.5, brake: 31, grip: 14, turn: 2.05, drift: 0.6, driftGrip: 1.7, driftAngle: 0.48, nitro: 5.5, nitroAccel: 12, mass: 1550, drive: 'AWD' },
    sound: { cyl: 12, base: 0.95, rough: 0.3, whine: 0.06 } });
  M('m_chevron', { name: 'CHEVRON 16', maker: 'ETTORE', cls: 'HYPERCAR', paint: '#1d3f78', accent: '#0b0d12',
    desc: 'Sixteen cylinders, a horseshoe grille and a big chrome C down each side. Built for one straight line, very fast.',
    body: B({ L: 4.6, W: 2.06, clear: 0.12, WB: 2.72, wheelR: 0.37, wheelW: 0.33, rearWheelW: 0.38, track: 0.88,
      top: [[0, 0.98], [0.1, 1.04], [0.22, 1.1], [0.38, 1.19], [0.52, 1.2], [0.64, 1.02], [0.76, 0.84], [0.9, 0.72], [1, 0.58]], belt: [0.92, 0.76], tumble: 0.6, crown: 0.08, plan: [0.08, 0.18], ws: [0.52, 0.68], rw: [0.3, 0.42], side: [0.36, 0.62] }),
    parts: { head: 'quad', tail: 'bar', horseshoe: true, cline: true, wing: 'ducktail', exhaust: 'quad', diffuser: true, rims: 'multi', caliper: '#3a7aff', midEngine: true, mirrors: true },
    stats: { topSpeed: 104, accel: 15.5, brake: 30, grip: 13.5, turn: 2.0, drift: 0.55, driftGrip: 1.8, driftAngle: 0.45, nitro: 6, nitroAccel: 12.5, mass: 1950, drive: 'AWD' },
    sound: { cyl: 16, base: 0.8, rough: 0.25, whine: 0.12 } });
  M('m_elfer', { name: 'ELFER RS', maker: 'STUTZWAGEN', cls: 'TRACK CAR', paint: '#f0f0ec', accent: '#d4102a',
    desc: 'Frog eyes, a fastback that never ends and a wing on swan necks. Engine in the wrong place, somehow perfect.',
    body: B({ L: 4.57, W: 1.98, clear: 0.11, WB: 2.46, wheelR: 0.35, wheelW: 0.3, rearWheelW: 0.37, track: 0.86, wheelZ: 0.02,
      top: [[0, 0.9], [0.06, 0.98], [0.14, 1.08], [0.3, 1.24], [0.46, 1.32], [0.58, 1.3], [0.68, 0.98], [0.8, 0.86], [0.92, 0.8], [1, 0.62]], belt: [0.92, 0.84], tumble: 0.55, crown: 0.07, plan: [0.06, 0.14], flare: 0.08, ws: [0.58, 0.7], rw: [0.16, 0.34], side: [0.36, 0.62] }),
    parts: { head: 'round', tail: 'bar', wing: 'big', hoodVents: true, canards: true, diffuser: true, splitter: true, exhaust: 'center', rims: 'y5', caliper: '#e8b020', mirrors: true },
    stats: { topSpeed: 92, accel: 17, brake: 33, grip: 15, turn: 2.15, drift: 0.62, driftGrip: 1.7, driftAngle: 0.5, nitro: 5, nitroAccel: 11.5, mass: 1450, drive: 'RWD' },
    sound: { cyl: 6, base: 1.15, rough: 0.35, whine: 0.04 } });
  M('m_papaya', { name: 'PAPAYA ONE', maker: 'WOKINGHAM', cls: 'HYPERCAR', paint: '#ff7a00', accent: '#14161a',
    desc: 'A teardrop of orange carbon with a roof snorkel. Hybrid, which means it is fast twice.',
    body: B({ L: 4.59, W: 1.96, clear: 0.1, WB: 2.67, wheelR: 0.35, wheelW: 0.3, rearWheelW: 0.36, track: 0.86,
      top: [[0, 0.9], [0.08, 1.0], [0.22, 1.06], [0.36, 1.14], [0.48, 1.19], [0.58, 1.16], [0.7, 0.86], [0.84, 0.66], [1, 0.48]], belt: [0.9, 0.66], tumble: 0.75, crown: 0.07, plan: [0.1, 0.24], ws: [0.58, 0.72], rw: [0.3, 0.44], side: [0.38, 0.66] }),
    parts: { head: 'slim', tail: 'bar', wing: 'gt', roofScoop: true, sideIntake: true, diffuser: true, splitter: true, exhaust: 'center', rims: 'mesh', caliper: '#ffd04a', midEngine: true, mirrors: true },
    stats: { topSpeed: 99, accel: 17.5, brake: 32, grip: 14.5, turn: 2.1, drift: 0.6, driftGrip: 1.7, driftAngle: 0.48, nitro: 6, nitroAccel: 12, mass: 1450, drive: 'RWD' },
    sound: { cyl: 8, base: 1.0, rough: 0.3, whine: 0.1 } });
  M('m_godzirra', { name: 'GODZIRRA', maker: 'NISHIKO', cls: 'SUPERCAR', paint: '#8e959c', accent: '#111316',
    desc: 'The boxy everyman supercar with four round tail lights. Heavy, all-wheel drive and absolutely relentless.',
    body: B({ L: 4.71, W: 1.92, clear: 0.13, WB: 2.78, wheelR: 0.36, wheelW: 0.3, rearWheelW: 0.32, track: 0.85, wheelZ: 0,
      top: [[0, 1.0], [0.06, 1.04], [0.16, 1.1], [0.28, 1.3], [0.4, 1.37], [0.58, 1.36], [0.68, 1.06], [0.82, 0.98], [1, 0.8]], belt: [1.0, 0.94], tumble: 0.55, crown: 0.06, plan: [0.04, 0.1], flare: 0.05, bumper: [0.3, 0.22], ws: [0.58, 0.68], rw: [0.18, 0.3], side: [0.3, 0.62], bPillar: 0.44 }),
    parts: { head: 'slim', tail: 'quadRound', wing: 'gt', hoodVents: true, diffuser: true, exhaust: 'quad', rims: 'y5', caliper: '#ff2a2a', mirrors: true },
    stats: { topSpeed: 94, accel: 18, brake: 31, grip: 14.5, turn: 2.0, drift: 0.55, driftGrip: 1.8, driftAngle: 0.45, nitro: 5.5, nitroAccel: 12, mass: 1750, drive: 'AWD' },
    sound: { cyl: 6, base: 1.0, rough: 0.45, whine: 0.18 } });
  M('m_jester', { name: 'JESTER ABSOLUT', maker: 'KONIGSBURG', cls: 'HYPERCAR', paint: '#eef0f2', accent: '#16181c',
    desc: 'Shark fin, a wing like a dining table and ring tail lights. Swedish for "please slow down".',
    body: B({ L: 4.61, W: 2.03, clear: 0.1, WB: 2.7, wheelR: 0.36, wheelW: 0.31, rearWheelW: 0.37, track: 0.88,
      top: [[0, 0.84], [0.12, 0.92], [0.26, 1.0], [0.4, 1.1], [0.5, 1.12], [0.6, 1.06], [0.72, 0.78], [0.88, 0.62], [1, 0.46]], belt: [0.84, 0.64], tumble: 0.75, plan: [0.1, 0.22], flare: 0.07, ws: [0.56, 0.72], rw: [0.32, 0.42], side: [0.38, 0.64] }),
    parts: { head: 'slim', tail: 'twin', wing: 'big', sharkFin: true, canards: true, diffuser: true, splitter: true, sideIntake: true, exhaust: 'center', rims: 'aero', caliper: '#ff2a2a', midEngine: true, mirrors: true },
    stats: { topSpeed: 106, accel: 17, brake: 32, grip: 14.5, turn: 2.05, drift: 0.6, driftGrip: 1.7, driftAngle: 0.48, nitro: 6, nitroAccel: 13, mass: 1420, drive: 'RWD' },
    sound: { cyl: 8, base: 1.05, rough: 0.3, whine: 0.08 } });
  M('m_stradale', { name: 'STRADALE 90', maker: 'MARINELLI', cls: 'HYPERCAR', paint: '#c8102e', accent: '#14161a',
    desc: 'Red, low and electric-assisted. The prancing kind of fast, with a ducktail and bright slit eyes.',
    body: B({ L: 4.71, W: 2.0, clear: 0.1, WB: 2.65, wheelR: 0.35, wheelW: 0.3, rearWheelW: 0.36, track: 0.87,
      top: [[0, 0.88], [0.1, 0.96], [0.26, 1.04], [0.42, 1.18], [0.52, 1.18], [0.64, 0.94], [0.78, 0.74], [1, 0.5]], belt: [0.88, 0.68], tumble: 0.7, crown: 0.06, plan: [0.1, 0.22], flare: 0.07, ws: [0.52, 0.66], rw: [0.32, 0.42], side: [0.36, 0.62] }),
    parts: { head: 'slim', tail: 'split', wing: 'ducktail', sideIntake: true, diffuser: true, splitter: true, exhaust: 'twinSide', rims: 'y5', caliper: '#ffd04a', midEngine: true, mirrors: true },
    stats: { topSpeed: 100, accel: 17.5, brake: 32, grip: 14.5, turn: 2.1, drift: 0.62, driftGrip: 1.7, driftAngle: 0.5, nitro: 6, nitroAccel: 12.5, mass: 1570, drive: 'AWD', ev: false },
    sound: { cyl: 8, base: 1.05, rough: 0.28, whine: 0.1 } });
})();
