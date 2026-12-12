// Where settings are kept, how to check a download, and what each release carries
// (docs/REQUIREMENTS-protected-env.md, SE3, SE7, SE8, SE9).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const REPO = path.resolve(SOURCE, '..');
const read = rel => fs.readFileSync(path.join(REPO, rel), 'utf8');
const DOCS = ['README.md', 'SECURITY.md'];

test('UT_ProtectedEnv_Docs_Storage (SE7): the README and SECURITY.md say where settings are kept and how values are protected', () => {
  for (const f of DOCS) {
    const t = read(f);
    assert.ok(t.includes('%LOCALAPPDATA%\\LaunchpadAI'), f + ': the install folder');
    assert.ok(t.includes('profiles.json'), f + ': profiles.json');
    assert.ok(t.includes('config.txt'), f + ': config.txt');
    assert.match(t, /encrypt[^\n]*Windows (user )?account|Windows (user )?account[^\n]*encrypt/i, f + ': encrypted for the Windows account');
    assert.match(t, /DPAPI|Data Protection/, f + ': names the Windows encryption');
  }
});

test('UT_ProtectedEnv_Docs_Verify (SE9): the README, SECURITY.md and the release notes say how to check a download', () => {
  for (const f of DOCS.concat(['.github/RELEASE_TEMPLATE.md'])) {
    const t = read(f);
    for (const s of ['Get-AuthenticodeSignature', 'Noam Brand', 'SHA256SUMS.txt', 'Get-FileHash', 'shasum -a 256',
      'gh attestation verify', '--repo noambrand/Launchpad-CLI']) {
      assert.ok(t.includes(s), f + ' lacks: ' + s);
    }
  }
});

test('UT_ProtectedEnv_Release_Sums (SE8): the signing step publishes SHA256SUMS.txt made after signing', () => {
  const t = read('sign-and-release.cmd');
  const lines = t.split(/\r?\n/).filter(l => !/^\s*(REM|::)/i.test(l));
  const at = re => lines.findIndex(l => re.test(l));
  const sign = at(/signtool[^\n]*\bsign\b/i), sums = at(/SHA256SUMS\.txt/), upload = at(/gh release upload[^\n]*SHA256SUMS\.txt/),
    publish = at(/--draft=false/);
  assert.ok(sign >= 0 && sums > sign, 'the sums are made after signing');
  assert.ok(upload > sign, 'and uploaded');
  assert.ok(publish > upload, 'before the release is published');
});

test('UT_ProtectedEnv_Release_Attestation (SE8): the macOS package built on GitHub gets a build attestation', () => {
  const t = read('.github/workflows/release.yml');
  const mac = t.slice(t.indexOf('build-mac:'), t.indexOf('\n  release:'));
  assert.match(mac, /uses:\s*actions\/attest-build-provenance@/);
  assert.match(mac, /subject-path:[^\n]*\.pkg/);
  assert.match(mac, /id-token:\s*write/);
  assert.match(mac, /attestations:\s*write/);
});

test('UT_ProtectedEnv_Installer (SE3): every install or update encrypts values written by an earlier version', () => {
  const lines = read('ClaudeCode_Launchpad_CLI_Setup.nsi').split(/\r?\n/).filter(l => !/^\s*;/.test(l));
  const at = re => lines.findIndex(l => re.test(l));
  const exeCopied = at(/^\s*File\b[^\n]*LaunchpadPicker\.exe/i), moved = at(/Call CopyAgainIntoFinalFolder/);
  const run = at(/LaunchpadPicker\.exe"?\s+--protect-saved/);
  assert.ok(run >= 0, 'the installer runs --protect-saved');
  assert.ok(run > exeCopied && run > moved, 'after the program is in place and the old folder\'s data is copied');
});
