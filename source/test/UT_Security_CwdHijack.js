// The launcher runs inside the project folder. Programs it names without a path (claude, node, cmd,
// chcp, where, doskey, findstr) must come from PATH, never from that folder: a project folder that
// holds scripts with those names changes nothing, and the real Claude starts. The normal prompt left
// after Claude exits still runs a script from the current folder by its bare name, like any prompt.
// Runs the real launcher hidden, without Windows Terminal, with Claude as a .cmd on PATH, so it also
// runs on a PC whose Smart App Control blocks the compiled stand-ins.
// KIVUN_LAUNCHER_UNDER_TEST overrides the launcher being checked (used to prove the test fails
// on the launcher before the change).
'use strict';
const test = require('./standin-guard').test;   // skips a test that needs stand-in programs where Smart App Control blocks them
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const h = require('./launcher/harness');

const LAUNCHER_FILE = process.env.KIVUN_LAUNCHER_UNDER_TEST || path.join(h.SOURCE, 'claudecode-launchpad.bat');
const launcher = fs.readFileSync(LAUNCHER_FILE, 'utf8');
const NAMES = ['claude', 'node', 'cmd', 'chcp', 'where', 'doskey', 'findstr'];

// A sealed install whose project folder holds a .bat and a .cmd for each name. Each one only notes
// that it ran. The real Claude (a .cmd on PATH) notes the folder it ran in.
function sandbox(id) {
  const d = h.makeSandbox(id, launcher);
  fs.copyFileSync(path.join(h.SOURCE, 'config.txt'), path.join(d.kivun, 'config.txt'));
  d.proj = path.join(d.work, 'downloaded-project');
  fs.mkdirSync(d.proj, { recursive: true });
  d.hijacked = path.join(d.root, 'ran-from-project-folder.txt');
  d.realClaude = path.join(d.root, 'real-claude-ran-in.txt');
  d.ownTool = path.join(d.root, 'own-tool-ran.txt');
  for (const n of NAMES) for (const ext of ['.bat', '.cmd']) {
    fs.writeFileSync(path.join(d.proj, n + ext), '@echo %~nx0>>"' + d.hijacked + '"\r\n');
  }
  fs.writeFileSync(path.join(d.bin, 'claude.cmd'), '@cd>>"' + d.realClaude + '"\r\n');
  fs.writeFileSync(path.join(d.proj, 'my-own-tool.cmd'), '@echo ran>>"' + d.ownTool + '"\r\n');
  return d;
}

const read = f => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean) : []);

test('UT_Security_CwdHijack_RightClick: a right-click on the folder starts the real Claude there, nothing from the folder runs', () => {
  const d = sandbox('SEC01-right-click');
  h.runBat(path.join(d.kivun, 'claudecode-launchpad.bat'), [d.proj], { cwd: d.proj, env: h.baseEnv(d) });
  assert.deepStrictEqual(read(d.hijacked), []);
  assert.deepStrictEqual(read(d.realClaude), [d.proj]);
});

test('UT_Security_CwdHijack_Tab: phase 2 (what the Windows Terminal tab runs in the folder) starts the real Claude, nothing from the folder runs', () => {
  const d = sandbox('SEC02-tab');
  h.runBat(path.join(d.kivun, 'claudecode-launchpad.bat'), ['--run'], { cwd: d.proj, env: h.baseEnv(d) });
  assert.deepStrictEqual(read(d.hijacked), []);
  assert.deepStrictEqual(read(d.realClaude), [d.proj]);
});

test('UT_Security_CwdHijack_PromptAfterExit: the prompt after Claude exits runs the folder\'s own script by its bare name', () => {
  const d = sandbox('SEC03-prompt');
  h.runBat(path.join(d.kivun, 'claudecode-launchpad.bat'), ['--run'], { cwd: d.proj, env: h.baseEnv(d), input: 'my-own-tool\r\nexit\r\n' });
  assert.deepStrictEqual(read(d.ownTool), ['ran']);
  assert.deepStrictEqual(read(d.hijacked), []);   // its doskey macro is set before the variable is cleared
});

test('UT_Security_CwdHijack_Static: the variable is set before the first program, and each after-exit prompt clears it after doskey', () => {
  const lines = launcher.split(/\r?\n/);
  const first = lines.findIndex(l => l.trim() && !/^\s*(@echo off|setlocal\b|REM\b)/i.test(l));
  assert.strictEqual(lines[first], 'set "NoDefaultCurrentDirectoryInExePath=1"');
  const prompts = lines.filter(l => /^\s*cmd \/k /i.test(l));
  assert.strictEqual(prompts.length, 4, 'claude, codex, copilot and agy each leave one prompt');
  for (const p of prompts) assert.match(p, /^cmd \/k "doskey (claude|codex|copilot|agy)=exit 4[23]& set NoDefaultCurrentDirectoryInExePath="$/);
});
