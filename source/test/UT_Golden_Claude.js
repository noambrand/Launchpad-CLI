// Golden comparison (handout 9.2, requirement A1): every Claude setup must behave byte-for-byte
// like v3.2.2. Each case runs the v3.2.2 launcher and the current one in the same sealed folder
// and compares the stand-ins' arguments, working folder and environment, the helper calls and
// the files created or deleted in the Kivun folder.
// KIVUN_LAUNCHER_UNDER_TEST overrides the launcher being checked (used to prove the test fails
// on a deliberately broken copy).
'use strict';
const test = require('./standin-guard').test;   // skips a test that needs stand-in programs where Smart App Control blocks them
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const h = require('./launcher/harness');
const cases = require('./launcher/cases');

const baseline = fs.readFileSync(path.join(__dirname, 'launcher', 'baseline-v3.2.2', 'claudecode-launchpad.bat'), 'utf8');
const current = fs.readFileSync(process.env.KIVUN_LAUNCHER_UNDER_TEST || path.join(h.SOURCE, 'claudecode-launchpad.bat'), 'utf8');

// Intended differences from v3.2.2, applied to what v3.2.2 did, each with the version that made it.
// 3.8.3: the launcher sets NoDefaultCurrentDirectoryInExePath=1 (programs come from PATH only), so
// every program it starts has it in its environment.
// 3.8.3: the Claude tab title has an invisible U+200B at each end, and auto-continue.js and
// dedupe-launch-tab.js get that same title.
const Z = "\u200B";
function withIntendedChanges(r) {
  for (const s of r.standIns) if (s.env) s.env.NoDefaultCurrentDirectoryInExePath = '1';
  for (const s of r.standIns.filter(x => x.name === 'wt')) {
    const i = s.args.indexOf('--title');
    if (i < 0) continue;
    const t = s.args[i + 1];
    s.args[i + 1] = Z + t + Z;
    s.commandLine = s.commandLine.replace('--title "' + t + '"', '--title "' + Z + t + Z + '"');
  }
  for (const s of r.stubs) if (s.stub === 'auto-continue.js' || s.stub === 'dedupe-launch-tab.js') s.args[0] = Z + s.args[0] + Z;
  return r;
}

for (const c of cases) {
  test('UT_Golden_Claude ' + c.id, () => {
    const expected = withIntendedChanges(h.runCase(c, baseline));
    const actual = h.runCase(c, current);
    assert.ok(expected.standIns.some(r => r.name === 'claude'), 'v3.2.2 did not start claude in ' + c.id);
    assert.deepStrictEqual(actual, expected);
  });
}
