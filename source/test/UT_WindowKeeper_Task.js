// The window keeper's schedule (docs/REQUIREMENTS-window-keeper.md, WK1, WK8).
// Checks the task the script asks Windows for, the signed program's mode and the uninstaller; creates no task.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const fx = require('./codex-fixture');

const cfg = require(path.join(fx.SOURCE, 'configure-window-keeper.js'));
const REPO = path.resolve(fx.SOURCE, '..');
const NSI = fs.readFileSync(path.join(REPO, 'ClaudeCode_Launchpad_CLI_Setup.nsi'), 'utf8');
const TASK = 'ClaudeCode Launchpad\\Window keeper';

test('UT_WindowKeeper_Task_On (WK8): every 10 minutes, the signed program with --window-keeper, no admin', () => {
  const exe = 'C:\\Users\\x y\\AppData\\Local\\LaunchpadAI\\LaunchpadPicker.exe';
  const a = cfg.taskArgs('on', exe);
  const val = flag => a[a.findIndex(x => x.toUpperCase() === flag) + 1];
  assert.ok(a.some(x => x.toUpperCase() === '/CREATE'));
  assert.strictEqual(val('/TN'), TASK);
  assert.strictEqual(val('/SC').toUpperCase(), 'MINUTE');
  assert.strictEqual(val('/MO'), '10');
  assert.strictEqual(val('/TR'), '"' + exe + '" --window-keeper');
  assert.ok(a.some(x => x.toUpperCase() === '/F'), 'replaces an older copy');
  for (const f of ['/RU', '/RP', '/RL']) assert.ok(!a.some(x => x.toUpperCase() === f), f + ': the person\'s own task, no admin');
});

test('UT_WindowKeeper_Task_Off (WK1, WK8): off and the uninstaller remove the same task', () => {
  const a = cfg.taskArgs('off');
  assert.ok(a.some(x => x.toUpperCase() === '/DELETE'));
  assert.strictEqual(a[a.findIndex(x => x.toUpperCase() === '/TN') + 1], TASK);
  const un = NSI.slice(NSI.indexOf('Section "Uninstall"'));
  assert.ok(un.includes('schtasks.exe" /Delete /TN "' + TASK + '" /F'), 'the uninstaller deletes it');
});

test('UT_WindowKeeper_Task_Program (WK8, WK9): the signed program runs the check with no window and exits', () => {
  const prog = fs.readFileSync(path.join(REPO, 'picker-app', 'Program.cs'), 'utf8');
  assert.match(prog, /"--window-keeper"/);
  const cs = fs.readFileSync(path.join(REPO, 'picker-app', 'WindowKeeper.cs'), 'utf8');
  assert.match(cs, /window-keeper\.js/);
  assert.match(cs, /CreateNoWindow\s*=\s*true/);
  assert.match(cs, /UseShellExecute\s*=\s*false/);
  assert.match(cs, /"tick"/);
});
