// ---------------------------------------------------------------------------
// MODS & ECONOMY — every upgrade is a registry entry in a slot. Performance
// mods rewrite stats; style mods add parts or a wrap. Cars start plain:
// no wrap until one is bought. Money comes from stunts and carnage.
// ---------------------------------------------------------------------------
G.Mods = new G.Registry('mods');
G.MOD_SLOTS = [
  { id: 'engine', name: 'Engine', cat: 'perf' }, { id: 'turbo', name: 'Forced induction', cat: 'perf' }, { id: 'tyres', name: 'Tyres', cat: 'perf' },
  { id: 'suspension', name: 'Suspension', cat: 'perf' }, { id: 'brakes', name: 'Brakes', cat: 'perf' }, { id: 'nitro', name: 'Nitro', cat: 'perf' },
  { id: 'armor', name: 'Armour', cat: 'perf' }, { id: 'weight', name: 'Weight', cat: 'perf' }, { id: 'charm', name: 'Charm', cat: 'perf' }, { id: 'balloons', name: 'Balloons (E)', cat: 'perf' },
  { id: 'wrap', name: 'Wrap', cat: 'style' }, { id: 'rims', name: 'Rims', cat: 'style' }, { id: 'spoiler', name: 'Spoiler', cat: 'style' },
  { id: 'bodykit', name: 'Body kit', cat: 'style' }, { id: 'rimfinish', name: 'Rim finish', cat: 'style' }, { id: 'booster', name: 'Rocket boosters', cat: 'style' }, { id: 'smoke', name: 'Tyre smoke', cat: 'style' },
  { id: 'exhaustfx', name: 'Exhaust flames', cat: 'style' }, { id: 'underglow', name: 'Underglow', cat: 'style' }, { id: 'tint', name: 'Windows', cat: 'style' },
];
(() => {
  const A = (id, d) => G.Mods.add(id, d);
  const mul = (k, f) => s => { s[k] *= f; };
  // performance
  A('eng1', { slot: 'engine', parts: { hoodVents: true }, name: 'Street Tune', price: 1200, desc: '+8% acceleration, +4% top speed', stats: s => { s.accel *= 1.08; s.topSpeed *= 1.04; } });
  A('eng2', { slot: 'engine', parts: { hoodScoop: true }, name: 'Race Tune', price: 4500, desc: '+16% acceleration, +8% top speed', stats: s => { s.accel *= 1.16; s.topSpeed *= 1.08; } });
  A('eng3', { slot: 'engine', parts: { blower: true }, name: 'Monster Swap', price: 12000, desc: '+28% acceleration, +14% top speed', stats: s => { s.accel *= 1.28; s.topSpeed *= 1.14; } });
  A('turbo1', { slot: 'turbo', parts: { intercooler: 1 }, name: 'Single Turbo', price: 2500, desc: '+10% acceleration', stats: mul('accel', 1.1) });
  A('turbo2', { slot: 'turbo', parts: { intercooler: 2 }, name: 'Twin Turbo', price: 7500, desc: '+20% acceleration, a little more top end', stats: s => { s.accel *= 1.2; s.topSpeed *= 1.03; } });
  A('tyre1', { slot: 'tyres', parts: { tyreBand: '#e8e8e2' }, name: 'Sport Rubber', price: 900, desc: '+8% grip', stats: mul('grip', 1.08) });
  A('tyre2', { slot: 'tyres', parts: { tyreBand: '#ffd23a' }, name: 'Race Slicks', price: 3200, desc: '+16% grip, sharper turn-in', stats: s => { s.grip *= 1.16; s.turn *= 1.05; } });
  A('tyre3', { slot: 'tyres', parts: { tyreBand: '#ff5fc8' }, name: 'Drift Compound', price: 1500, desc: 'Less grip, much easier, wider slides', stats: s => { s.grip *= 0.9; s.drift = Math.min(1, s.drift + 0.3); s.driftAngle += 0.1; s.driftGrip *= 0.9; } });
  A('susp1', { slot: 'suspension', parts: { ride: -0.07 }, name: 'Lowered Coilovers', price: 1800, desc: '+6% turning, less body roll', stats: s => { s.turn *= 1.06; s.grip *= 1.03; s.susp = (s.susp || 1) * 0.8; } });
  A('susp2', { slot: 'suspension', parts: { ride: 0.11 }, name: 'Long-Travel Kit', price: 2200, desc: 'Soaks up big landings and kerbs', stats: s => { s.susp = (s.susp || 1) * 1.4; s.armor = (s.armor || 1) * 1.05; } });
  A('brake1', { slot: 'brakes', parts: { caliper: '#d42a2a', bigDisc: true }, name: 'Big Brake Kit', price: 1100, desc: '+25% braking', stats: mul('brake', 1.25) });
  A('nos1', { slot: 'nitro', parts: { nos: 1 }, name: 'Bigger Bottle', price: 2000, desc: '+40% nitro capacity', stats: mul('nitro', 1.4) });
  A('nos2', { slot: 'nitro', parts: { nos: 2 }, name: 'Purple Haze', price: 5500, desc: '+70% nitro, +15% nitro thrust', stats: s => { s.nitro *= 1.7; s.nitroAccel *= 1.15; } });
  A('arm1', { slot: 'armor', parts: { bullbar: true }, name: 'Reinforced Frame', price: 3000, desc: 'Takes 30% less damage', stats: s => { s.armor = (s.armor || 1) * 1.45; } });
  A('arm2', { slot: 'armor', parts: { bullbar: true, plates: true, cage: true }, name: 'Battle Armour', price: 9000, desc: 'Takes 55% less damage, +10% weight', stats: s => { s.armor = (s.armor || 1) * 2.2; s.mass *= 1.1; s.accel *= 0.96; } });
  A('wt1', { slot: 'weight', parts: { carbonHood: true }, name: 'Diet Plan', price: 2400, desc: '-8% weight, +3% acceleration', stats: s => { s.mass *= 0.92; s.accel *= 1.03; } });
  A('charm_second', { slot: 'charm', parts: { secondLife: true }, name: 'Second Life', price: 30000, desc: 'Once per run, a wreck restores the car to full durability instead' });
  A('charm_money', { slot: 'charm', parts: { moneyCharm: true }, name: 'Golden Piggy', price: 30000, desc: '+25% on all cash you earn while driving this car. One charm per car: it takes the Second Life slot' });
  A('balloons1', { slot: 'balloons', parts: { balloons: 6 }, name: 'Party Balloons', price: 3500, desc: 'Press E: float up and drift for 6 s, then they pop. 20 s recharge' });
  A('balloons2', { slot: 'balloons', parts: { balloons: 9 }, name: 'Jumbo Balloons', price: 8000, desc: 'Press E: 9 s of lift, 16 s recharge' });
  // style — wraps
  const W = [['stripes', 'Racing Stripes', 600], ['twotone', 'Two-Tone', 500], ['side', 'Side Stripe', 400], ['checker', 'Checkerboard', 800], ['flames', 'Hot Flames', 1500],
    ['camo', 'Camouflage', 1200], ['carbon', 'Carbon Hood & Roof', 1800], ['tiger', 'Tiger', 1400], ['digital', 'Digital Glitch', 2000], ['number', 'Race Number', 700]];
  for (const [l, n, p] of W) A('wrap_' + l, { slot: 'wrap', name: n, price: p, desc: 'Vinyl wrap · uses your accent colour', livery: l });
  // rims
  for (const [r, n, p] of [['y5', 'Y-Spoke Alloys', 600], ['multi', 'Multi-Spoke', 500], ['deep', 'Deep Dish', 800], ['mesh', 'Gold Mesh', 900], ['aero', 'Aero Discs', 700], ['offroad', 'Beadlocks', 750], ['rally', 'Rally Whites', 650]])
    A('rims_' + r, { slot: 'rims', name: n, price: p, desc: 'Wheels', parts: { rims: r } });
  A('sp_duck', { slot: 'spoiler', name: 'Ducktail', price: 500, desc: 'Subtle rear lip', parts: { wing: 'ducktail' } });
  A('sp_roof', { slot: 'spoiler', name: 'Roof Spoiler', price: 600, desc: 'Hatch-style roof wing', parts: { wing: 'roof' } });
  A('sp_gt', { slot: 'spoiler', name: 'GT Wing', price: 1200, desc: '+3% grip at speed', parts: { wing: 'gt' }, stats: mul('grip', 1.03) });
  A('sp_big', { slot: 'spoiler', name: 'Big Wing', price: 2200, desc: '+5% grip, looks illegal', parts: { wing: 'big' }, stats: mul('grip', 1.05) });
  A('kit1', { slot: 'bodykit', name: 'Street Kit', price: 1400, desc: 'Front splitter & rear diffuser', parts: { splitter: true, diffuser: true } });
  for (const [c, n] of [['#36e6ff', 'Cyan'], ['#ff4fd8', 'Pink'], ['#7cff6b', 'Lime'], ['#ffa53c', 'Amber']]) A('glow_' + n.toLowerCase(), { slot: 'underglow', name: n + ' Underglow', price: 900, desc: 'Neon under the chassis', parts: { underglow: c } });
  A('tint1', { slot: 'tint', name: 'Limo Tint', price: 300, desc: 'Blacked-out glass', parts: { tint: true } });

  A('kit2', { slot: 'bodykit', name: 'Drift Kit', price: 2200, desc: 'Splitter, canards, side skirts & ducktail', parts: { splitter: true, canards: true, skirts: true, wing: 'ducktail' } });
  A('kit3', { slot: 'bodykit', name: 'Time Attack Kit', price: 4800, desc: 'Splitter, canards, skirts, diffuser & big wing (+6% grip)', parts: { splitter: true, canards: true, skirts: true, diffuser: true, wing: 'big' }, stats: s => { s.grip *= 1.06; } });
  A('kit4', { slot: 'bodykit', name: 'Rally Kit', price: 1900, desc: 'Mud flaps, light pod & roof scoop', parts: { mudflaps: true, lightpod: true, roofScoop: true } });
  for (const [c, n] of [['#e8c060', 'Gold'], ['#3a3a3e', 'Black'], ['#c07a4a', 'Bronze'], ['#ff4a4a', 'Red']]) A('rf_' + n.toLowerCase(), { slot: 'rimfinish', name: n + ' Finish', price: 400, desc: 'Rim colour', parts: { rimTint: c } });
  for (const [c, n] of [['#ff7a2a', 'Classic'], ['#b06aff', 'Plasma'], ['#5cff8a', 'Toxic'], ['#ff4fd8', 'Neon Pink']]) A('boost_' + n.toLowerCase().replace(' ', ''), { slot: 'booster', name: n + ' Rockets', price: 800, desc: 'Nitro rocket flame colour', parts: { booster: c } });
  for (const [c, n] of [['#ff6a9a', 'Pink'], ['#6ab8ff', 'Blue'], ['#7aff8a', 'Green'], ['#ffd04a', 'Yellow'], ['#b07aff', 'Purple'], ['#2a2a2a', 'Black']]) A('smoke_' + n.toLowerCase(), { slot: 'smoke', name: n + ' Smoke', price: 600, desc: 'Coloured tyre smoke', parts: { smoke: c } });
  for (const [c, n] of [['#ff8a2a', 'Backfire'], ['#4aa8ff', 'Blue Flame'], ['#6aff6a', 'Green Flame']]) A('fx_' + n.toLowerCase().replace(' ', ''), { slot: 'exhaustfx', name: n, price: 1100, desc: 'Flames from the exhaust at full throttle', parts: { flames: c } });
  G.Mods.equippedList = (cfg) => Object.values(cfg.mods || {}).map(id => G.Mods.get(id)).filter(Boolean);
  // [topSpeed, accel, nitro capacity] multipliers per rarity
  G.Mods.RARITY_MUL = { common: [0.88, 0.82, 0.9], rare: [1.02, 1.0, 1.0], epic: [1.1, 1.1, 1.08], legendary: [1.2, 1.22, 1.15], mythic: [1.32, 1.38, 1.25], unique: [1.38, 1.42, 1.3] };
  // best car the player owns, judged on unmodified pace (the Swanmobile copies it)
  G.Mods.bestDef = function () {
    let best = null, bs = -1; G.Mods._bestUid = null;
    // v2.6.3: strictly your FASTEST car (top speed; acceleration only breaks ties), so a slow tank like the Chimera is never the one it copies
    for (const uid of G.Save.data.player.owned) { const d = G.Save.defOf(uid); if (!d || d.copyBest) continue; const s = G.Mods.statsFor(d, null), sc = s.topSpeed * 1000 + s.accel; if (sc > bs) { bs = sc; best = d; G.Mods._bestUid = uid; } }
    return best;
  };
  G.Mods.statsFor = function (def, cfg) {
    if (def.copyBest) { // the Swanmobile: your fastest car's stock stats, then its own upgrades on top; extra tough
      const b = G.Mods.bestDef(), bu = G.Mods._bestUid; const s = b ? G.Mods.statsFor(b, null) : Object.assign({}, def.stats); s.mass = def.stats.mass;
      if (cfg) for (const sl of G.MOD_SLOTS) { const m = G.Mods.get((cfg.mods || {})[sl.id]); if (m && m.stats) m.stats(s); }
      // never tougher than the car it copies, as you have it built (it used to get a free 1.8x armour)
      const cap = b ? (G.Mods.statsFor(b, bu ? G.Save.carConfig(bu) : null).armor || 1) : 1; s.armor = Math.min(s.armor || 1, cap);
      return s;
    }
    const s = Object.assign({}, def.stats);
    // calmer, easier cars: top speeds pulled together (fast cars lose most), more grip, gentler steering
    s.topSpeed = (30 + (s.topSpeed - 30) * 0.6) * 0.85; s.accel *= 0.85 * 0.9; s.nitroAccel *= 0.85 * 0.9; // 2026-12-05: every car 15% slower (user call: easier)
    // every car handles the same (user call): one grip/steer/brake/drift setup; only pace (speed, accel, nitro) differs
    // rarity spread (v2.1, user call: bigger gaps between rarities): pace scales with the car's rarity
    const rid = G.rarityOf ? (G.rarityOf(def) || {}).id : null, RM = G.Mods.RARITY_MUL[rid];
    if (RM) { s.topSpeed *= RM[0]; s.accel *= RM[1]; s.nitroAccel *= RM[1]; s.nitro = (s.nitro || 1) * RM[2]; }
    if (def.id === 'comet') { s.topSpeed *= 0.92; s.accel *= 0.88; s.nitroAccel *= 0.85; } // Pocket Rocket nerf (user call)
    Object.assign(s, { grip: 13 * 1.15, turn: 2.1 * 0.92, brake: 28, drift: 0.7, driftAngle: 0.45, driftGrip: 1.75, drive: 'AWD', offroad: false });
    if (cfg) { const cd = G.conditionOf(cfg); s.accel *= cd.mult; s.topSpeed *= Math.sqrt(cd.mult); s.grip *= Math.sqrt(cd.mult); }
    if (cfg) for (const sl of G.MOD_SLOTS) { const m = G.Mods.get((cfg.mods || {})[sl.id]); if (m && m.stats) m.stats(s); }
    return s;
  };
  G.Mods.partsFor = function (def, cfg) {
    const p = {};
    if (cfg) for (const m of G.Mods.equippedList(cfg)) if (m.parts && !(def.noBalloons && m.slot === 'balloons')) Object.assign(p, m.parts);
    return p;
  };
  G.Mods.liveryFor = function (cfg) { const m = cfg && G.Mods.get((cfg.mods || {}).wrap); return m ? m.livery : (cfg && cfg.sheet ? (cfg.sheet.vy != null ? 'vinyl' : 'sheet') : 'none'); };
  G.Mods.buy = function (carId, modId) {
    const m = G.Mods.get(modId), cfg = G.Save.carConfig(carId);
    if (!m) return false;
    if (!cfg.bought.includes(modId)) { if (!G.Economy.spend(m.price)) return false; cfg.bought.push(modId); }
    cfg.mods[m.slot] = modId; G.Save.save(); return true;
  };
  G.Mods.unequip = function (carId, slot) { const cfg = G.Save.carConfig(carId); delete cfg.mods[slot]; G.Save.save(); };
})();

G.Economy = {
  get money() { return G.Save.data.player.money; },
  add(amount, label, color) {
    if (amount > 0 && G.Player && G.Player.moneyCharm && G.Game && G.Game.state === 'play') amount *= 1.25; // Golden Piggy charm
    amount = Math.round(amount);
    if (!amount) return;
    G.Save.data.player.money += amount; if (amount > 0) G.Save.data.stats.earned += amount;
    G.Save.save();
    G.events.emit('money', { amount, label, color });
  },
  spend(amount) {
    if (G.Save.data.player.money < amount) return false;
    G.Save.data.player.money -= amount; G.Save.save(); G.events.emit('money', { amount: -amount }); G.Audio && G.Audio.cash(); return true;
  },
  buyCar(id, price) {
    const def = G.Vehicles.get(id); if (!def || G.Save.owns(id)) return true;
    if (!this.spend(price ?? def.price)) return false;
    G.Save.data.player.owned.push(id); G.Save.save(); return true;
  },
  init() {
    const r10 = v => Math.round(v / 10) * 10;
    const live = () => G.Game && G.Game.state === 'play';
    G.events.on('driftEnd', e => { if (live() && e.self === G.Player.vc && e.time > 1.4 && !e.spun) G.Score.trick('DRIFT', Math.round(Math.min(e.time, 8) * 12 / 5) * 5, [{ name: e.time.toFixed(1) + 'S DRIFT', add: +(Math.min(e.time, 8) * 0.15).toFixed(1) }]); });
    G.events.on('land', e => {
      if (!live() || !e.self || e.self !== G.Player.vc || e.grade === 'crash') return;
      if (e.airTime < 1.5) return; // little hops don't pay
      const flips = Math.floor(e.flips / (TAU * 0.92)), spins = Math.floor(Math.abs(e.spin) / (TAU * 0.92));
      const air = Math.min(e.airTime, 6); // tractor beams and rockets can't print money
      const dim = n => (1 - Math.pow(0.55, n)) / 0.45; // each extra flip/spin is worth less: 1, 1.55, 1.85, 2.0 ... (max 2.2)
      // v2.6.3: spins pay properly now: 80 chips and +1.0 each, and from the third spin a growing x bonus. One spin jump pays at most $20,000
      const chips = Math.round((10 + air * 15 + dim(flips) * 50 + spins * 80) / 5) * 5;
      const mults = [];
      if (air > 1) mults.push({ name: 'AIR ' + e.airTime.toFixed(1) + 'S', add: +((air - 1) * 0.4).toFixed(1) });
      if (flips) mults.push({ name: (flips > 1 ? flips + 'X ' : '') + 'FLIP', add: +dim(flips).toFixed(1) });
      if (spins) mults.push({ name: (spins > 1 ? spins + 'X ' : '') + 'SPIN', add: spins });
      if (spins >= 3) mults.push({ name: 'SPIN FRENZY', mul: 1 + 0.25 * (spins - 2) });
      if (e.grade === 'clean' && e.impact < 17 && e.mis < 0.3) mults.push({ name: 'PERFECT LANDING', mul: 1.5 });
      G.Score.trick(flips ? 'STUNT' : spins ? 'SPIN' : e.airTime > 2.2 ? 'HUGE AIR' : 'AIR', chips, mults, spins ? 20000 : 0);
    });
    G.events.on('nearMiss', () => { if (live()) { this.add(10); G.Score.bump(); } });
    G.events.on('propHit', e => { if (live() && e.source === 'player') this.add(e.type === 'lamp' || e.type === 'hydrant' ? 4 : 1); });
    G.events.on('wrecked', e => { const r = e.model.v.root.position, p = G.Player.vc.pos; if (live() && e.model !== G.Player.dmg && Math.hypot(r.x - p.x, r.z - p.z) < 30) this.add(e.model.police ? 150 : 40, e.model.police ? 'COP WRECKED' : 'WRECKED'); });
  },
};
