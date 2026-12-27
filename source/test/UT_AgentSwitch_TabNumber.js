// Two tabs never share a number (docs/REQUIREMENTS-agent-switch.md, AS21).
'use strict';
const nodeTest = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), cp = require('child_process');
const fx = require('./agent-switch-fixture');
nodeTest('UT_AgentSwitch_TabNumber_Unique (AS21): tabs that open at the same moment get different numbers, digits only', async () => {
  const one = () => new Promise(done => cp.execFile(process.execPath, [fx.SWITCH, 'tab'], { windowsHide: true }, (e, out) => done(out.trim())));
  const all = await Promise.all(Array.from({ length: 12 }, one));
  for (const n of all) assert.match(n, /^\d{10,40}$/);
  assert.strictEqual(new Set(all).size, all.length);
});
nodeTest('UT_AgentSwitch_TabNumber_Launcher (AS21): the launcher asks agent-switch.js for the number, in both kinds of tab', () => {
  const code = fs.readFileSync(path.join(fx.SOURCE, 'claudecode-launchpad.bat'), 'utf8').split(/\r?\n/).filter(l => !/^\s*REM\b/i.test(l));
  assert.strictEqual(code.filter(l => /agent-switch\.js" tab\b/.test(l)).length, 2);
});
