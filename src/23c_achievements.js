// ---------------------------------------------------------------------------
// ACHIEVEMENTS + MAP COMPLETION — ten one-off goals that each pay a cash
// bonus once (saved in data.ach / data.cnt), and map completion: reach wanted
// 10 in one run on a map to complete it. Completing every map unlocks the
// (the Lil' Red Buggy is no longer a reward).
// ---------------------------------------------------------------------------
G.Achievements = (() => {
  const A = {};
  A.LIST = [
    { id: 'wreck', name: 'Totalled', desc: 'Get your car wrecked', reward: 500 },
    { id: 'wanted5', name: 'Most Wanted', desc: 'Reach wanted level 5', reward: 1500 },
    { id: 'cops10', name: 'Cop Crusher', desc: 'Wreck 10 police vehicles', reward: 2500, goal: 10, cnt: 'cops' },
    { id: 'air5', name: 'Frequent Flyer', desc: 'Stay airborne for 5 seconds in one jump', reward: 1500 },
    { id: 'drift8', name: 'Sideways Forever', desc: 'Hold one drift for 8 seconds', reward: 1500 },
    { id: 'collector', name: 'Car Collector', desc: 'Own 10 cars', reward: 3000, goal: 10 },
    { id: 'map_lakeside', name: 'Lakeside Legend', desc: 'Complete Lakeside (reach wanted 10)', reward: 5000 },
    { id: 'map_purple', name: 'Purple Reign', desc: 'Complete Zone: Purple (reach wanted 10)', reward: 10000 },
    // v2.6
    { id: 'map_moon', name: 'Moonwalker', desc: 'Complete M.O.O.N. (reach wanted 15)', reward: 15000 },
    { id: 'map_winter', name: 'Snow Day', desc: 'Complete Frostbite (reach wanted 10)', reward: 8000 },
    { id: 'map_midnight', name: 'Night Owl', desc: 'Complete Midnight (reach wanted 10)', reward: 8000 },
    { id: 'map_dust', name: 'Tumbleweed', desc: 'Complete Dust Bowl (reach wanted 10)', reward: 8000 },
    { id: 'map_thai', name: 'Bangkok Nights', desc: "Complete Nubthong's Sanctuary (reach wanted 15)", reward: 15000 },
    { id: 'wanted15', name: 'Public Enemy', desc: 'Reach wanted level 15', reward: 8000 },
    { id: 'wanted20', name: 'Untouchable', desc: 'Reach wanted level 20', reward: 20000 },
    { id: 'cops50', name: 'Police Problem', desc: 'Wreck 50 police vehicles', reward: 10000, goal: 50, cnt: 'cops' },
    { id: 'air10', name: 'Low Orbit', desc: 'Stay airborne for 10 seconds in one jump', reward: 5000 },
    { id: 'drift15', name: 'Drift King', desc: 'Hold one drift for 15 seconds', reward: 5000 },
    { id: 'flip3', name: 'Triple Threat', desc: 'Land a triple flip', reward: 4000 },
    { id: 'collector25', name: 'Showroom', desc: 'Own 25 cars', reward: 15000, goal: 25, own: true },
    { id: 'mythical', name: 'Mythical', desc: 'Own a Mythic car', reward: 10000 },
    { id: 'speed300', name: 'Ludicrous Speed', desc: 'Reach 300 km/h', reward: 10000 },
    { id: 'millionaire', name: 'Millionaire', desc: 'Earn $1,000,000 in total', reward: 25000, goal: 1000000, earned: true },
    { id: 'collector50', name: 'Car Museum', desc: 'Own 50 cars', reward: 30000, goal: 50, own: true },
    { id: 'worldtour', name: 'World Tour', desc: 'Complete all four story maps', reward: 50000 },
    { id: 'switchmaster', name: 'Game Over, Nubthong', desc: "Beat Nubthong at every game on his Switch", reward: 50000 },
    // v2.6.3: the long haul. Each Unique car needs several of these, so they take days of play
    { id: 'km2000', name: 'Road Trip', desc: 'Drive 2,000 km in total', reward: 40000, goal: 2000, km: true },
    { id: 'earn25m', name: 'Tycoon', desc: 'Earn $25,000,000 in total', reward: 100000, goal: 25000000, earned: true },
    { id: 'cops500', name: 'Police State', desc: 'Wreck 500 police vehicles', reward: 60000, goal: 500, cnt: 'cops' },
    { id: 'collector120', name: 'Hall of Fame', desc: 'Own 120 cars', reward: 80000, goal: 120, own: true },
    { id: 'hours48', name: 'No Life', desc: 'Play for 48 hours in total', reward: 100000, goal: 48, hours: true },
    { id: 'allmaps', name: 'Seen It All', desc: 'Complete every map, Frostbite, Midnight and Dust Bowl included', reward: 60000 },
    // v2.6.3: more steps for the unique-car questlines, and the Chief's chase
    { id: 'flip4', name: 'Quad Squad', desc: 'Land a quadruple flip', reward: 8000 },
    { id: 'speed350', name: 'Escape Velocity', desc: 'Reach 350 km/h', reward: 30000 },
    { id: 'nearmiss1000', name: 'Needle Threader', desc: 'Near-miss traffic 1,000 times', reward: 25000, goal: 1000, stat: 'nearMisses' },
    { id: 'bank10m', name: 'Money Bin', desc: 'Have $10,000,000 in the bank at once', reward: 50000, goal: 10000000, bank: true },
    { id: 'mythic5', name: 'Mythology', desc: 'Own 5 Mythic cars', reward: 40000, goal: 5, mythics: true },
    { id: 'cases100', name: 'Case Opener', desc: 'Open 100 cases', reward: 20000, goal: 100, cnt: 'cases' },
    { id: 'cases500', name: 'Case Closed', desc: 'Open 500 cases', reward: 80000, goal: 500, cnt: 'cases' },
    { id: 'km5000', name: 'Long Haul', desc: 'Drive 5,000 km in total', reward: 80000, goal: 5000, km: true },
    { id: 'wanted25', name: 'Most Hated', desc: 'Reach wanted level 25', reward: 40000 },
    { id: 'wanted30', name: 'Off The Charts', desc: 'Reach wanted level 30', reward: 60000 },
    { id: 'wanted35', name: 'Personal Business', desc: 'Reach wanted level 35: the Chief comes after you himself', reward: 80000 },
    { id: 'chiefwreck', name: 'The Bigger They Are', desc: "Wreck the Chief's truck", reward: 75000 },
    { id: 'chimera', name: 'Chimera Monstrosity', desc: 'Reach wanted level 40. The Chief gives up and hands you his truck', reward: 100000, car: 'chimera' },
    // v2.6.5: steps for the four new Unique cars. Each chain is as hard as Nubthong's car or the Chimera
    { id: 'moon25', name: 'Dark Side', desc: 'Reach wanted level 25 on M.O.O.N.', reward: 60000 },
    { id: 'moon30', name: 'Total Eclipse', desc: 'Reach wanted level 30 on M.O.O.N.', reward: 100000 },
    { id: 'aliens250', name: 'Close Encounters', desc: 'Wreck 250 alien vehicles on M.O.O.N.', reward: 60000, goal: 250, cnt: 'aliens' },
    { id: 'switch5', name: 'Undisputed', desc: 'Beat Nubthong five times at every one of his ten games', reward: 100000, goal: 50, fn: () => { const r = D().nswitchRec || {}; return ((G.NSwitch && G.NSwitch.GAMES) || []).reduce((t, g) => t + Math.min(5, (r[g.id] || [0])[0]), 0); } },
    { id: 'thai25', name: 'Sanctuary Siege', desc: "Reach wanted level 25 in Nubthong's Sanctuary", reward: 60000 },
    { id: 'thai30', name: 'Temple Raider', desc: "Reach wanted level 30 in Nubthong's Sanctuary", reward: 100000 },
    { id: 'chief3', name: 'Truck Stop', desc: "Wreck the Chief's truck three times", reward: 100000, goal: 3, cnt: 'chief' },
    { id: 'cops1000', name: 'Abolished', desc: 'Wreck 1,000 police vehicles', reward: 120000, goal: 1000, cnt: 'cops' },
    { id: 'nubcar', name: 'His Pride and Joy', desc: "Own Nubthong's car", reward: 0 },
    { id: 'km10000', name: 'Around the World', desc: 'Drive 10,000 km in total', reward: 150000, goal: 10000, km: true },
    { id: 'hours100', name: 'Lifer', desc: 'Play for 100 hours in total', reward: 200000, goal: 100, hours: true },
    // v2.6.6: more achievements, and cash questlines built from them
    { id: 'km500', name: 'Commuter', desc: 'Drive 500 km in total', reward: 15000, goal: 500, km: true },
    { id: 'drift30', name: 'Drift God', desc: 'Hold one drift for 30 seconds', reward: 30000 },
    { id: 'flip5', name: 'High Five', desc: 'Land a quintuple flip', reward: 30000 },
    { id: 'speed400', name: 'Light Speed', desc: 'Reach 400 km/h', reward: 60000 },
    { id: 'nearmiss5000', name: 'Ghost Rider', desc: 'Near-miss traffic 5,000 times', reward: 60000, goal: 5000, stat: 'nearMisses' },
    { id: 'cops100', name: 'Thin Blue Line', desc: 'Wreck 100 police vehicles', reward: 20000, goal: 100, cnt: 'cops' },
    { id: 'cops250', name: 'Riot Act', desc: 'Wreck 250 police vehicles', reward: 40000, goal: 250, cnt: 'cops' },
    { id: 'wreck50', name: 'Frequent Crasher', desc: 'Get your car wrecked 50 times', reward: 20000, goal: 50, cnt: 'wrecks' },
    { id: 'earn100m', name: 'Fortune 500', desc: 'Earn $100,000,000 in total', reward: 250000, goal: 100000000, earned: true },
    { id: 'bank100m', name: 'Dragon Hoard', desc: 'Have $100,000,000 in the bank at once', reward: 200000, goal: 100000000, bank: true },
    { id: 'collector150', name: 'Car Park', desc: 'Own 150 cars', reward: 120000, goal: 150, own: true },
    { id: 'collector180', name: 'Every Last One', desc: 'Own 180 cars', reward: 250000, goal: 180, own: true },
    { id: 'mythic10', name: 'Pantheon', desc: 'Own 10 Mythic cars', reward: 100000, goal: 10, mythics: true },
    { id: 'cases1000', name: 'Case Study', desc: 'Open 1,000 cases', reward: 150000, goal: 1000, cnt: 'cases' },
    { id: 'switch1', name: 'Player Two', desc: 'Beat Nubthong at any of his games', reward: 10000 },
    { id: 'switchwins100', name: 'Season Pass', desc: 'Win 100 games against Nubthong', reward: 150000, goal: 100, fn: () => { const r = D().nswitchRec || {}; return Object.values(r).reduce((t, q) => t + (q[0] || 0), 0); } },
    { id: 'w20_lakeside', name: 'Lakeside Lockdown', desc: 'Reach wanted level 20 on Lakeside', reward: 40000 },
    { id: 'w20_purple', name: 'Purple Haze', desc: 'Reach wanted level 20 on Zone: Purple', reward: 40000 },
    { id: 'w20_moon', name: 'Lunar Lockdown', desc: 'Reach wanted level 20 on M.O.O.N.', reward: 40000 },
    { id: 'w20_thai', name: 'Sanctuary Storm', desc: "Reach wanted level 20 in Nubthong's Sanctuary", reward: 40000 },
    { id: 'w20_winter', name: 'Black Ice', desc: 'Reach wanted level 20 on Frostbite', reward: 40000 },
    { id: 'w20_midnight', name: 'Witching Hour', desc: 'Reach wanted level 20 on Midnight', reward: 40000 },
    { id: 'w20_dust', name: 'Dust Devil', desc: 'Reach wanted level 20 on Dust Bowl', reward: 40000 },
    // the Unique cars: each one is a questline. Finish every step (any order) and the car is yours
    { id: 'u_halo', name: 'HALO X', desc: 'Unique car', reward: 0, car: 'u_halo', needs: ['air5', 'flip3', 'air10', 'drift15', 'speed300', 'flip4', 'nearmiss1000', 'speed350', 'km2000'] },
    { id: 'u_goldrush', name: 'GOLD RUSH', desc: 'Unique car', reward: 0, car: 'u_goldrush', needs: ['millionaire', 'wanted20', 'bank10m', 'cops500', 'earn25m', 'wanted25'] },
    { id: 'u_museo', name: 'MUSEO 1', desc: 'Unique car', reward: 0, car: 'u_museo', needs: ['collector50', 'mythical', 'cases100', 'mythic5', 'collector120', 'cases500'] },
    { id: 'u_globe', name: 'GLOBETROTTER', desc: 'Unique car', reward: 0, car: 'u_globe', needs: ['worldtour', 'allmaps', 'switchmaster', 'hours48', 'km5000'] },
    { id: 'u_eclipse', name: 'ECLIPSE', desc: 'Unique car', reward: 0, car: 'u_eclipse', needs: ['map_moon', 'moon25', 'aliens250', 'moon30'] },
    { id: 'u_crown', name: 'CROWN JEWEL', desc: 'Unique car', reward: 0, car: 'u_crown', needs: ['switchmaster', 'switch5', 'thai25', 'thai30'] },
    { id: 'u_warden', name: 'WARDEN', desc: 'Unique car', reward: 0, car: 'u_warden', needs: ['chimera', 'chief3', 'cops1000'] },
    { id: 'u_apex', name: 'APEX ZERO', desc: 'Unique car', reward: 0, car: 'u_apex', needs: ['u_halo', 'u_goldrush', 'u_museo', 'u_globe', 'u_eclipse', 'u_crown', 'u_warden', 'chimera', 'nubcar', 'km10000', 'hours100'] },
    // v2.6.6: cash questlines (no car): finish every step and the reward is paid
    { id: 'q_speed', name: 'SPEED FREAK', desc: 'Questline', reward: 500000, needs: ['speed300', 'speed350', 'speed400', 'nearmiss1000', 'nearmiss5000'] },
    { id: 'q_stunt', name: 'STUNT LEGEND', desc: 'Questline', reward: 500000, needs: ['air5', 'flip3', 'flip4', 'flip5', 'drift15', 'drift30'] },
    { id: 'q_law', name: 'PUBLIC ENEMY No. 1', desc: 'Questline', reward: 750000, needs: ['cops100', 'cops250', 'cops500', 'wanted25', 'wreck50'] },
    { id: 'q_world', name: 'WORLD CONQUEROR', desc: 'Questline', reward: 1000000, needs: ['w20_lakeside', 'w20_purple', 'w20_moon', 'w20_thai', 'w20_winter', 'w20_midnight', 'w20_dust'] },
    { id: 'q_rich', name: 'OLD MONEY', desc: 'Questline', reward: 1000000, needs: ['earn25m', 'earn100m', 'bank10m', 'bank100m'] },
    { id: 'q_collect', name: "COLLECTOR'S EDITION", desc: 'Questline', reward: 1000000, needs: ['collector150', 'mythic10', 'cases1000', 'collector180'] },
    { id: 'q_switch', name: "NUBTHONG'S RIVAL", desc: 'Questline', reward: 500000, needs: ['switch1', 'switchmaster', 'switchwins100'] },
  ];
  A.MAPS_ALL = ['lakeside', 'purple', 'moon', 'thai', 'winter', 'midnight', 'dust'];
  // the Chief's questline: shown like the others, but the last step is the wanted-40 hand-over (18d_chief.js)
  A.QUESTS = { chimera: ['wanted15', 'wanted20', 'wanted25', 'wanted30', 'wanted35', 'chimera'] };
  const mythicCount = () => D().player.owned.filter(id => { const c = D().player.cars[id], d = G.Save.defOf(id); return ((c && c.rarity) || (d && G.rarityOf(d).id)) === 'mythic'; }).length;
  A.mythicCount = mythicCount;
  const D = () => G.Save.data;
  A.has = id => !!(D().ach && D().ach[id]);
  A.progress = a => a.fn ? Math.min(a.goal, a.fn()) : a.needs ? a.needs.filter(A.has).length : a.stat ? Math.min(a.goal, Math.floor(D().stats[a.stat] || 0)) : a.bank ? Math.min(a.goal, Math.floor(D().player.money || 0)) : a.mythics ? Math.min(a.goal, mythicCount()) : a.km ? Math.min(a.goal, Math.floor((D().stats.distance || 0) / 1000)) : a.hours ? Math.min(a.goal, Math.floor((D().stats.playTime || 0) / 3600)) : a.cnt ? Math.min(a.goal, D().cnt[a.cnt] || 0) : (a.id === 'collector' || a.own) ? Math.min(a.goal, D().player.owned.length) : a.earned ? Math.min(a.goal, Math.round(D().stats.earned || 0)) : null;
  A.unlock = function (id) {
    const a = A.LIST.find(x => x.id === id); if (!a || A.has(id)) return false;
    D().ach[id] = Date.now(); G.Save.save();
    if (a.reward) G.Economy.add(a.reward, 'ACHIEVEMENT', '#ffd166');
    if (a.car) { const P = D().player; if (!P.owned.includes(a.car)) { P.owned.push(a.car); G.Save.carConfig(a.car); } G.Save.save(); setTimeout(() => G.HUD && G.HUD.toast && G.HUD.toast('UNIQUE CAR: ' + G.Vehicles.get(a.car).name + ' is in your garage'), 1500); }
    A.pop(a);
    G.Audio && G.Audio.cash && G.Audio.cash();
    G.events.emit('achievement', a); setTimeout(A.checkCars, 50); return true;
  };
  A.checkCars = function () { for (const a of A.LIST) if (a.needs && !A.has(a.id) && a.needs.every(A.has)) A.unlock(a.id);
  };
  A.pop = function (a) {
    let el = document.getElementById('achpop'); if (!el) { el = document.createElement('div'); el.id = 'achpop'; document.body.appendChild(el); }
    el.innerHTML = a.needs && a.car ? '<small>UNIQUE CAR UNLOCKED</small><b>' + a.name + '</b><span>Every achievement it needed is done. It is in your garage.</span>' : a.needs ? '<small>QUESTLINE COMPLETE</small><b>' + a.name + '</b><span>Every step is done &middot; +$' + a.reward.toLocaleString() + '</span>' : '<small>ACHIEVEMENT UNLOCKED</small><b>' + a.name + '</b><span>' + a.desc + ' &middot; +$' + a.reward.toLocaleString() + '</span>';
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); clearTimeout(A._t); A._t = setTimeout(() => el.classList.remove('show'), 4500);
  };
  const live = () => G.Game && G.Game.state === 'play';
  // a map is complete once you hit wanted 10 on it
  A.completeMap = function (id) {
    const d = D(); if (d.mapsDone[id]) return;
    d.mapsDone[id] = Date.now(); G.Save.save();
    G.HUD && G.HUD.big && G.HUD.big((G.MAPS[id] || {}).name.toUpperCase() + ' COMPLETE', '#ffd166');
    G.events.emit('mapComplete', { id });
    A.unlock('map_' + id);
  };
  A.init = function () {
    const on = (n, f) => G.events.on(n, f);
    on('wrecked', e => {
      if (!live()) return;
      if (e.model === G.Player.dmg) { A.unlock('wreck'); const c = D().cnt; c.wrecks = (c.wrecks || 0) + 1; if (c.wrecks >= 50) A.unlock('wreck50'); }
      else if (e.model && e.model.police) { const c = D().cnt; c.cops = (c.cops || 0) + 1; G.Save.save(); if (c.cops >= 10) A.unlock('cops10'); if (c.cops >= 50) A.unlock('cops50'); if (c.cops >= 500) A.unlock('cops500'); if (c.cops >= 1000) A.unlock('cops1000'); if (c.cops >= 100) A.unlock('cops100'); if (c.cops >= 250) A.unlock('cops250'); if (G.MAP === 'moon') { c.aliens = (c.aliens || 0) + 1; if (c.aliens >= 250) A.unlock('aliens250'); } }
    });
    on('wanted', e => { if (!live() || (G.Tutorial && G.Tutorial.active)) return; if (e.level >= 20 && A.LIST.some(x => x.id === 'w20_' + G.MAP)) A.unlock('w20_' + G.MAP); if (G.MAP === 'moon') { if (e.level >= 25) A.unlock('moon25'); if (e.level >= 30) A.unlock('moon30'); } if (G.MAP === 'thai') { if (e.level >= 25) A.unlock('thai25'); if (e.level >= 30) A.unlock('thai30'); } if (e.level >= 5) A.unlock('wanted5'); if (e.level >= 15) A.unlock('wanted15'); if (e.level >= 20) A.unlock('wanted20'); if (e.level >= 25) A.unlock('wanted25'); if (e.level >= 30) A.unlock('wanted30'); if (e.level >= 35) A.unlock('wanted35'); if (e.level >= ((G.MAPS[G.MAP] || {}).done || 10)) A.completeMap(G.MAP); if (e.level >= 15 && G.MAP === 'lakeside' && !D().reached15) { D().reached15 = true; G.Save.save(); if (!(D().unlocked || {}).thai) G.HUD && G.HUD.comic && G.HUD.comic('PLANE TICKET!', 'A RANDOM LOCATION AWAITS · MAP SELECT', '#ffd166', 4200, 'cop'); } });
    on('land', e => { if (!live() || e.self !== G.Player.vc) return; if (e.airTime >= 5) A.unlock('air5'); if (e.airTime >= 10 && G.MAP !== 'moon') A.unlock('air10'); if (e.grade !== 'crash' && e.flips >= TAU * 0.92 * 3) A.unlock('flip3'); if (e.grade !== 'crash' && e.flips >= TAU * 0.92 * 5) A.unlock('flip5'); if (e.grade !== 'crash' && e.flips >= TAU * 0.92 * 4) A.unlock('flip4'); });
    on('driftEnd', e => { if (live() && e.self === G.Player.vc && e.time >= 8 && !e.spun) A.unlock('drift8'); if (live() && e.self === G.Player.vc && e.time >= 15 && !e.spun) A.unlock('drift15'); if (live() && e.self === G.Player.vc && e.time >= 30 && !e.spun) A.unlock('drift30'); });
    on('mapComplete', () => { const m = D().mapsDone; if (['lakeside', 'purple', 'moon', 'thai'].every(k => m[k])) A.unlock('worldtour'); });
    setInterval(() => {
      const P = D().player, n = P.owned.length;
      if (n >= 10) A.unlock('collector'); if (n >= 25) A.unlock('collector25'); if (n >= 50) A.unlock('collector50'); if (n >= 120) A.unlock('collector120');
      const st = D().stats; if ((st.earned || 0) >= 25e6) A.unlock('earn25m'); if ((st.distance || 0) >= 2e6) A.unlock('km2000'); if ((st.playTime || 0) >= 48 * 3600) A.unlock('hours48');
      if (A.MAPS_ALL.every(k => D().mapsDone[k])) A.unlock('allmaps'); if ((st.distance || 0) >= 5e6) A.unlock('km5000'); if ((st.nearMisses || 0) >= 1000) A.unlock('nearmiss1000');
      if ((P.money || 0) >= 1e7) A.unlock('bank10m'); if (mythicCount() >= 5) A.unlock('mythic5'); const cs = D().cnt.cases || 0; if (cs >= 100) A.unlock('cases100'); if (cs >= 500) A.unlock('cases500'); if ((D().cnt.cops || 0) >= 500) A.unlock('cops500'); if ((D().cnt.cops || 0) >= 1000) A.unlock('cops1000'); if ((D().cnt.chief || 0) >= 3) A.unlock('chief3'); if ((D().cnt.aliens || 0) >= 250) A.unlock('aliens250');
      if (P.owned.includes('nubthong')) A.unlock('nubcar'); if ((st.distance || 0) >= 1e7) A.unlock('km10000'); if ((st.playTime || 0) >= 100 * 3600) A.unlock('hours100'); { const sw = A.LIST.find(x => x.id === 'switch5'); if (sw.fn() >= 50) A.unlock('switch5'); }
      { const cc = D().cnt; if ((cc.cops || 0) >= 100) A.unlock('cops100'); if ((cc.cops || 0) >= 250) A.unlock('cops250'); if ((cc.wrecks || 0) >= 50) A.unlock('wreck50'); if ((cc.cases || 0) >= 1000) A.unlock('cases1000'); }
      if ((st.distance || 0) >= 5e5) A.unlock('km500'); if ((st.nearMisses || 0) >= 5000) A.unlock('nearmiss5000'); if ((st.earned || 0) >= 1e8) A.unlock('earn100m'); if ((P.money || 0) >= 1e8) A.unlock('bank100m');
      if (n >= 150) A.unlock('collector150'); if (n >= 180) A.unlock('collector180'); if (mythicCount() >= 10) A.unlock('mythic10');
      { const sw = A.LIST.find(x => x.id === 'switchwins100').fn(); if (sw >= 1) A.unlock('switch1'); if (sw >= 100) A.unlock('switchwins100'); }
      A.checkCars();
      if (mythicCount() >= 1) A.unlock('mythical'); // counts Mythics from cases too (it used to check only the model's own rarity)
      if ((D().stats.earned || 0) >= 1000000) A.unlock('millionaire');
      const m = D().mapsDone; if (['lakeside', 'purple', 'moon', 'thai'].every(k => m[k])) A.unlock('worldtour');
    }, 3000);
    setInterval(() => { if (live() && G.Player.vc && G.Player.vc.speed * 3.6 >= 300) A.unlock('speed300'); if (live() && G.Player.vc && G.Player.vc.speed * 3.6 >= 350) A.unlock('speed350'); if (live() && G.Player.vc && G.Player.vc.speed * 3.6 >= 400) A.unlock('speed400'); }, 250);
  };
  return A;
})();
