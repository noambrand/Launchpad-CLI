// configure-window-keeper.js on|off|status
// Adds (on) or removes (off) the person's own scheduled task "ClaudeCode Launchpad\Window keeper", which runs
// LaunchpadPicker.exe --window-keeper from this folder every 10 minutes while they are signed in. No admin rights.
// The picker's tick runs it; the uninstaller deletes the same task. Requirements: docs/REQUIREMENTS-window-keeper.md,
// WK1 and WK8.
//
// Exit codes: 0 = done (off also when there was no task), 1 = Windows refused, 2 = usage. status prints on or off.
'use strict';
const path = require('path');
const cp = require('child_process');

const TASK = 'ClaudeCode Launchpad\\Window keeper';

function taskArgs(mode, exe) {
  if (mode === 'on') return ['/Create', '/TN', TASK, '/SC', 'MINUTE', '/MO', '10', '/TR', '"' + exe + '" --window-keeper', '/F'];
  if (mode === 'off') return ['/Delete', '/TN', TASK, '/F'];
  return ['/Query', '/TN', TASK];
}

function schtasks(args) {
  const sys = process.env.SystemRoot || process.env.windir || 'C:\\Windows';
  return cp.spawnSync(path.join(sys, 'System32', 'schtasks.exe'), args, { windowsHide: true, stdio: 'ignore' });
}

function main(mode) {
  if (mode === 'on') return schtasks(taskArgs('on', path.join(__dirname, 'LaunchpadPicker.exe'))).status === 0 ? 0 : 1;
  if (mode === 'off') { schtasks(taskArgs('off')); return 0; }
  if (mode === 'status') { process.stdout.write((schtasks(taskArgs('status')).status === 0 ? 'on' : 'off') + '\n'); return 0; }
  process.stderr.write('usage: node configure-window-keeper.js on|off|status\n');
  return 2;
}

module.exports = { taskArgs, TASK };

if (require.main === module) {
  let code = 1;
  try { code = main(String(process.argv[2] || '').toLowerCase()); } catch (e) { code = 1; }
  process.exitCode = code;
}
