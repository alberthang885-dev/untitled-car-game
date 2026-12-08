// Lakeside Rush build script.
// Concatenates vendor/three.global.js + src/*.js (in filename order) into template.html
// and writes the single self-contained, double-clickable game file.
//   node build.js            -> ../Untitled Car Game.html
const fs = require('fs');
const path = require('path');

const root = __dirname;
const out = path.join(root, '..', 'Untitled Car Game.html');
const template = fs.readFileSync(path.join(root, 'template.html'), 'utf8');
const three = fs.readFileSync(path.join(root, 'vendor', 'three.global.js'), 'utf8');
const srcDir = path.join(root, 'src');
const files = fs.readdirSync(srcDir).filter(f => f.endsWith('.js')).sort();

let game = '';
for (const f of files) {
  const code = fs.readFileSync(path.join(srcDir, f), 'utf8');
  game += `\n// ===================================================================\n// ${f}\n// ===================================================================\n${code}\n`;
}
// Built-in soundtrack: the first audio file dropped into lakeside/music/ is embedded as the default track.
const musicDir = path.join(root, 'music');
const MIME = { '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.flac': 'audio/flac', '.opus': 'audio/ogg', '.webm': 'audio/webm' };
let musicNote = 'no built-in music';
if (fs.existsSync(musicDir)) {
  const rank = f => ['.mp3', '.ogg', '.opus', '.m4a', '.webm'].includes(path.extname(f).toLowerCase()) ? 0 : 1; // small lossy files first
  const tracks = fs.readdirSync(musicDir).filter(f => MIME[path.extname(f).toLowerCase()]).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  if (tracks.length) {
    const t = tracks[0], b64 = fs.readFileSync(path.join(musicDir, t)).toString('base64');
    game = `
window.UCG_MUSIC = { name: ${JSON.stringify(path.basename(t, path.extname(t)))}, src: "data:${MIME[path.extname(t).toLowerCase()]};base64,${b64}" };
` + game;
    musicNote = 'music: ' + t;
  }
  // per-map tracks: music/maps/<mapId>.mp3 (e.g. moon.mp3) plays on that map instead
  const mapDir = path.join(musicDir, 'maps'), mapMusic = {};
  if (fs.existsSync(mapDir)) for (const f of fs.readdirSync(mapDir).filter(f => MIME[path.extname(f).toLowerCase()]).sort((a, b) => rank(a) - rank(b))) {
    const id = path.basename(f, path.extname(f)).toLowerCase(); if (mapMusic[id]) continue;
    mapMusic[id] = { name: id, src: 'data:' + MIME[path.extname(f).toLowerCase()] + ';base64,' + fs.readFileSync(path.join(mapDir, f)).toString('base64') };
  }
  if (Object.keys(mapMusic).length) { game = 'window.UCG_MAP_MUSIC = ' + JSON.stringify(mapMusic) + ';' + String.fromCharCode(10) + game; musicNote += ' + map tracks: ' + Object.keys(mapMusic).join(', '); }
}
// Guard against accidentally closing the inline <script> tag.
if (/<\/script/i.test(game)) throw new Error('A source file contains "</script" — split it, e.g. "<\\/script".');

// Build stamp for the in-game updater: a hash of the inputs (line endings normalised, so a Windows build and the
// CI build of the same commit match) + build time. dist/version.json is what installed copies check against.
const hash = require('crypto').createHash('sha1').update((template + three + game).replace(/\r/g, '')).digest('hex').slice(0, 12);
const stamp = { v: hash, t: Date.now() };
// patch notes shown once per version on the website: the version from RELEASE_NOTES.md's title, and its "What's new" section
const notes = (() => {
  const rn = fs.existsSync(path.join(root, 'RELEASE_NOTES.md')) ? fs.readFileSync(path.join(root, 'RELEASE_NOTES.md'), 'utf8').replace(/\r/g, '') : '';
  const title = (rn.split('\n')[0] || '').replace(/^#\s*/, ''), ver = (title.match(/v\d+(\.\d+)+/) || ['dev'])[0];
  const a = rn.indexOf("## 🆕 What's new"), b = rn.indexOf('\n## ', a + 5);
  return { ver, title: title.replace(/^Untitled Car Game\s*/, ''), md: a < 0 ? '' : rn.slice(a, b < 0 ? undefined : b).split('\n').slice(1).join('\n').trim() };
})();
game = `
window.UCG_BUILD = ${JSON.stringify(stamp)};
window.UCG_NOTES = ${JSON.stringify(notes)};
` + game;
const html = template
  .replace('/*__THREE__*/', () => three)
  .replace('/*__GAME__*/', () => '"use strict";\n' + game);
fs.writeFileSync(out, html);
// a copy inside the repo for the GitHub release
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'Untitled Car Game.html'), html);
fs.writeFileSync(path.join(root, 'dist', 'version.json'), JSON.stringify(Object.assign({ s: Buffer.byteLength(html) }, stamp)) + '\n');
const kb = (fs.statSync(out).size / 1024).toFixed(0);
console.log(`Built ${path.basename(out)} — ${files.length} modules, ${game.split('\n').length} game lines, ${kb} KB, ${musicNote}, build ${hash}`);
