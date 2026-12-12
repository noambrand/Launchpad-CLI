// Prints SHA256SUMS.txt for the files of one folder: "<sha256>  <file name>" per line, sorted by name, the format
// `shasum -a 256 -c` and `sha256sum -c` read. sign-and-release.cmd runs it on the release's files after signing
// (docs/REQUIREMENTS-protected-env.md, SE8). An earlier SHA256SUMS.txt in the folder is left out.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const dir = process.argv[2];
if (!dir || !fs.existsSync(dir)) { console.error('usage: node sha256sums.js <folder>'); process.exit(1); }
const names = fs.readdirSync(dir).filter(n => n !== 'SHA256SUMS.txt' && fs.statSync(path.join(dir, n)).isFile()).sort();
if (!names.length) { console.error('no files in ' + dir); process.exit(1); }
for (const n of names) {
  const h = crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, n))).digest('hex');
  process.stdout.write(h + '  ' + n + '\n');
}
