// Converts three.module.min.js (ES module) into a classic script that defines window.THREE.
const fs = require('fs');
const [,, src, out] = process.argv;
let code = fs.readFileSync(src, 'utf8');
const i = code.lastIndexOf('export{');
if (i < 0) throw new Error('export block not found');
const body = code.slice(i + 7, code.indexOf('}', i));
const pairs = body.split(',').map(s => {
  const m = s.trim().match(/^(\S+)\s+as\s+(\S+)$/);
  return m ? `${m[2]}:${m[1]}` : `${s.trim()}:${s.trim()}`;
});
code = code.slice(0, i) + 'window.THREE={' + pairs.join(',') + '};';
fs.writeFileSync(out, '(function(){' + code + '\n})();\n');
console.log('THREE exports:', pairs.length, 'bytes:', fs.statSync(out).size);
