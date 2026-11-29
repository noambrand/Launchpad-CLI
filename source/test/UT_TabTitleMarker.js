// The Claude tab's title is the folder name between two invisible U+200B characters, and
// auto-continue.js and dedupe-launch-tab.js get that same title. auto-continue finds its window
// with WScript.Shell.AppActivate, which also accepts a window whose title starts or ends with the
// text: with the marks, only the Launchpad tab's window matches (a File Explorer window named
// "<folder> - File Explorer" doesn't). Codex, Copilot and Antigravity tabs (no auto-continue) keep
// the plain name. The real-launch checks are in UT_Security_WtSemicolon and UT_Golden_Claude.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');

const bat = fs.readFileSync(path.join(__dirname, '..', 'claudecode-launchpad.bat'), 'utf8').split(/\r?\n/);
const Z = '\u200B';
const marked = Z + '!WT_TAB!' + Z;

test('UT_TabTitleMarker_Claude: tab title, auto-continue and de-dupe all get the marked title', () => {
  const line = re => { const l = bat.filter(x => re.test(x)); assert.strictEqual(l.length, 1, String(re)); return l[0]; };
  assert.ok(line(/--maximized new-tab .*--run$/).includes('--title "' + Z + '!WT_TAB:;=\\;!' + Z + '"'));
  assert.ok(line(/auto-continue\.js"/).includes('"' + marked + '" "!WORK_DIR!"'));
  assert.ok(line(/dedupe-launch-tab\.js" "[^%]/).includes('"' + marked + '" "!WORK_DIR!"'));
});

test('UT_TabTitleMarker_AgentsPlain: Codex, Copilot and Antigravity tabs carry the plain name', () => {
  const agents = bat.filter(x => /--maximized new-tab .*--run-(codex|copilot|antigravity) /.test(x));
  assert.strictEqual(agents.length, 3);
  for (const l of agents) assert.ok(!l.includes(Z), l);
});

test('UT_TabTitleMarker_Matching: AppActivate-style matching finds only the marked window', () => {
  // WScript.Shell.AppActivate: an exact title first, then a title that starts with the text, then
  // one that ends with it.
  const activates = (want, title) => title === want || title.startsWith(want) || title.endsWith(want);
  const want = Z + 'proj' + Z;
  assert.ok(activates(want, want), 'the Launchpad tab');
  for (const other of ['proj - File Explorer', 'proj', Z + 'proj2' + Z, Z + 'myproj' + Z, 'C:\\work\\proj'])
    assert.ok(!activates(want, other), other);
  assert.ok(activates('proj', 'proj - File Explorer'), 'the plain name also matched File Explorer');
});
