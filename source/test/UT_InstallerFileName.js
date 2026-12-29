// The file people download is Launchpad_AI_CLI_Setup.exe; the earlier name stays beside it for the copies that look for it
// (docs/REQUIREMENTS-product-name.md, PN7 to PN9).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), vm = require('vm');

const REPO = path.resolve(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(REPO, f), 'utf8').replace(/\r\n/g, '\n');
const NEW = 'Launchpad_AI_CLI_Setup.exe', OLD = 'ClaudeCode_Launchpad_CLI_Setup.exe';
const GUIDES = ['README.md', 'README.ar.md', 'README.fa.md', 'docs/QUICK_START.md', 'TROUBLESHOOTING.md', 'SECURITY.md', 'START_HERE.txt'];

test('UT_InstallerFileName_Guides (PN7): every guide names the Windows installer by its new name only', () => {
  for (const f of GUIDES) {
    const t = read(f);
    assert.ok(t.includes(NEW), f + ' names ' + NEW);
    assert.ok(!t.includes(OLD), f + ' still says ' + OLD);
  }
});

test('UT_InstallerFileName_Links (PN7): the download buttons lead to the new name', () => {
  for (const f of ['README.md', 'README.ar.md', 'README.fa.md']) {
    const links = read(f).match(/releases\/latest\/download\/[^"')\s]+\.exe/g) || [];
    assert.ok(links.length >= 2, f + ': ' + links.length + ' links');
    for (const l of links) assert.strictEqual(l, 'releases/latest/download/' + NEW, f);
  }
});

test('UT_InstallerFileName_ReleaseText (PN7): the release text offers the new name and explains the earlier one once', () => {
  const t = read('.github/RELEASE_TEMPLATE.md');
  assert.match(t, /1\. Download \*\*Launchpad_AI_CLI_Setup\.exe\*\*/);
  const old = t.split('\n').filter(l => l.includes(OLD));
  assert.strictEqual(old.length, 1, 'one line about the earlier name');
  assert.match(old[0], /same file/);
});

test('UT_InstallerFileName_Signing (PN8): one signed file goes out under both names, before the checksums and before publishing', () => {
  const lines = read('sign-and-release.cmd').split('\n').filter(l => !/^\s*REM\b/i.test(l));
  const one = (re, what) => { const i = lines.findIndex(l => re.test(l)); assert.ok(i >= 0, what); return i; };
  assert.ok(lines.includes('set "EXE=' + OLD + '"'));
  assert.ok(lines.includes('set "DOWNLOAD_EXE=' + NEW + '"'));
  const verify = one(/"%SIGNTOOL%" verify /, 'verify');
  const copy = one(/^copy \/b \/y "%WORK%\\%EXE%" "%WORK%\\%DOWNLOAD_EXE%"/, 'copy of the signed file');
  const upload = one(/^gh release upload "%TAG%" "%WORK%\\%EXE%" "%WORK%\\%DOWNLOAD_EXE%" .*--clobber/, 'both names in one upload');
  const all = one(/^gh release download "%TAG%" .*"%WORK%\\all"/, 'files for the checksums');
  const publish = one(/--draft=false/, 'publish');
  assert.ok(verify < copy && copy < upload && upload < all && all < publish, 'verify, copy, upload, checksums, publish');
  assert.match(lines[copy + 1], /if errorlevel 1/, 'a failed copy stops the release');
  assert.match(lines[upload + 1], /if errorlevel 1/, 'a failed upload stops the release');
});

// The real check from the picker, with the release GitHub would answer.
function offered(names, page) {
  const file = read('source/' + page);
  const from = file.indexOf('var GITHUB_REPO'), to = file.indexOf('// Stashed at banner-render time');
  assert.ok(from > 0 && to > from, 'the update check is found in ' + page);
  const release = { tag_name: 'v99.0.0', html_url: 'https://github.com/page', assets: names.map(n => ({ name: n, browser_download_url: 'https://github.com/dl/' + n })) };
  const seen = [];
  const box = {
    installDir: 'C:\\x', fso: { FileExists: () => false }, readUtf8: () => '',
    showUpdateBanner: (have, latest, page_, download) => seen.push(download),
    ActiveXObject: function () { this.Open = this.SetRequestHeader = this.Send = () => {}; this.Status = 200; this.ResponseText = JSON.stringify(release); },
  };
  vm.runInNewContext(file.slice(from, to) + '\ncheckForUpdate();', box);
  assert.strictEqual(seen.length, 1, 'the update is offered once');
  return seen[0];
}

for (const page of ['folder-picker.hta', 'folder-picker.html']) {
  test('UT_InstallerFileName_Update (PN9): ' + page + ' offers the new name, else the earlier one, else the release page', () => {
    assert.strictEqual(offered([OLD, 'x_mac.pkg', NEW, 'SHA256SUMS.txt'], page), 'https://github.com/dl/' + NEW);
    assert.strictEqual(offered([NEW, OLD], page), 'https://github.com/dl/' + NEW);
    assert.strictEqual(offered([OLD, 'x_mac.pkg'], page), 'https://github.com/dl/' + OLD);
    assert.strictEqual(offered(['x_mac.pkg', 'Launchpad_AI_CLI_Setup.exe.txt', 'other.exe'], page), 'https://github.com/page');
  });
}
