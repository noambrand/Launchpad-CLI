// A release stays a draft until sign-and-release.cmd has signed, verified and uploaded the Windows
// installer; only then is it published as latest. release.yml never replaces files on a published
// release. Reads the two files: neither can run outside GitHub Actions / Noam's signing PC.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');

const REPO = path.resolve(__dirname, '..', '..');
const yml = fs.readFileSync(path.join(REPO, '.github', 'workflows', 'release.yml'), 'utf8');
const sign = fs.readFileSync(path.join(REPO, 'sign-and-release.cmd'), 'utf8');
const releaseDocs = fs.readFileSync(path.join(REPO, 'docs', 'RELEASING.md'), 'utf8');

// The run: block of the "Create or update release" step.
function createStep() {
  const i = yml.indexOf('- name: Create or update release');
  assert.ok(i >= 0, 'step found');
  const j = yml.indexOf('\n      - name:', i + 1);
  return yml.slice(i, j < 0 ? undefined : j);
}

test('UT_Release_CreatesDraft: release.yml creates the release as a draft, never as latest', () => {
  const s = createStep();
  assert.match(s, /gh release create "\$TAG"[\s\S]*--draft\b/);
  assert.doesNotMatch(s, /--latest\b/);
});

test('UT_Release_ArchivesOldDemo: new releases use the current name and omit the retired demo', () => {
  assert.match(yml, /--title "Launchpad AI CLI \$TAG"/);
  assert.doesNotMatch(yml, /kivun_terminal_Hebrew_2_0_2\.mp4/);
  assert.ok(fs.existsSync(path.join(REPO, 'archive', 'release-demos', 'kivun_terminal_Hebrew_2_0_2.mp4')));
  assert.ok(!fs.existsSync(path.join(REPO, 'assets', 'kivun_terminal_Hebrew_2_0_2.mp4')));
  assert.match(releaseDocs, /archived in `archive\/release-demos\//);
});

test('UT_Release_PublishedIsLeftAlone: a re-run stops before uploading when the release is already published', () => {
  const s = createStep();
  const check = s.search(/if \[ "\$IS_DRAFT" != "true" \]; then\s+echo "::error::[^\n]*"\s+exit 1/);
  const upload = s.indexOf('gh release upload');
  assert.ok(check >= 0, 'published check found');
  assert.ok(upload > check, 'upload only after the check');
  assert.match(s, /IS_DRAFT=\$\(gh release view "\$TAG" --json isDraft --jq '\.isDraft'\)/);
});

test('UT_Release_SignThenPublish: sign-and-release.cmd picks the newest draft and publishes only after sign, verify and upload', () => {
  assert.match(sign, /gh release list -R %REPO% [^\n]*--json "tagName,isDraft" --jq "map\(select\(\.isDraft\)\)\[0\]\.tagName \/\/ empty"/);
  const at = re => { const m = sign.search(re); assert.ok(m >= 0, String(re)); return m; };
  const signAt = at(/"%SIGNTOOL%" sign /);
  const verifyAt = at(/"%SIGNTOOL%" verify /);
  const uploadAt = at(/gh release upload "%TAG%" "%WORK%\\%EXE%"/);
  const publishAt = at(/gh release edit "%TAG%" -R %REPO% --draft=false --latest/);
  assert.ok(signAt < verifyAt && verifyAt < uploadAt && uploadAt < publishAt, 'sign, verify, upload, then publish');
  // Only a draft is published: re-signing an older, already published release must not make it latest.
  assert.match(sign, /if \/i "%IS_DRAFT%"=="true" \(\r?\n[^\n]*\r?\n\s*gh release edit "%TAG%" -R %REPO% --draft=false --latest/);
});
