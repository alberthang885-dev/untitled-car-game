# Untitled Car Game

A single-file 3D arcade driving game (three.js): endless procedural city, BeamNG-style damage,
stunts with Balatro-style payouts, police / military / alien escalation, CS-style cases with
case-hardened pattern wraps.

- Play: download `Untitled Car Game.html` from the **latest** release and double-click it.
- Build: `node build.js` (writes `../Untitled Car Game.html` and `dist/Untitled Car Game.html`).
- Source: `src/*.js` (concatenated in filename order into `template.html`), three.js r169 in `vendor/`.
- Music: the first `.mp3/.ogg` in `music/` is embedded by the build.

Every push to `main` rebuilds and republishes the latest release automatically.
