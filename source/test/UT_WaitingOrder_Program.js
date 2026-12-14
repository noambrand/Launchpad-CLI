// The two modes of Launchpad's signed program that find a tab and rename it (docs/REQUIREMENTS-waiting-order.md, WO5,
// Interfaces). Runs the real LaunchpadPicker.exe. Only the cases that must never rename anything are checked here: a
// process that is not the program Windows Terminal started in a tab is never touched. The rename itself is checked on a
// real Windows Terminal tab by hand (it would open a window).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const REPO = path.resolve(SOURCE, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(REPO, '.test-run');
const EXE = path.join(SOURCE, 'LaunchpadPicker.exe');

// An older program without these modes would open the picker window instead: refuse to start it.
const knows = mode => fs.readFileSync(EXE).includes(Buffer.from(mode, 'utf16le'));
function exe(args) {
  if (!knows(args[0])) throw new Error('LaunchpadPicker.exe has no ' + args[0] + ' mode');
  return cp.spawnSync(EXE, args, { encoding: 'utf8', windowsHide: true, timeout: 60000 });
}
function box(name) {
  const d = path.join(ROOT, 'wo-program', name);
  fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  fs.mkdirSync(d, { recursive: true });
  return d;
}
// A process number that no running program has: a child that already ended.
function endedPid() {
  const r = cp.spawnSync(process.execPath, ['-e', 'process.stdout.write(String(process.pid))'], { encoding: 'utf8', windowsHide: true });
  return Number(r.stdout);
}

test('UT_WaitingOrder_Program_TabOfNone (Interfaces): --tab-of a process that is not running prints nothing and exits 1', () => {
  const r = exe(['--tab-of', String(endedPid())]);
  assert.strictEqual(r.status, 1, 'exit ' + r.status);
  assert.strictEqual((r.stdout || '').trim(), '');
  const bad = exe(['--tab-of', 'not-a-number']);
  assert.strictEqual(bad.status, 1, 'a number that is not one: exit ' + bad.status);
});

test('UT_WaitingOrder_Program_OnlyTabs (WO5): --tab-titles renames nothing that is not a tab\'s program, and says so', () => {
  const d = box('only-tabs');
  const sleeper = cp.spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { windowsHide: true, stdio: 'ignore' });
  const shell = cp.spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/c', 'ping -n 60 127.0.0.1 >nul'], { windowsHide: true, stdio: 'ignore' });
  try {
    const gone = endedPid();
    const plan = path.join(d, 'plan.txt');
    fs.writeFileSync(plan, [sleeper.pid + '\t(1) a', shell.pid + '\t(2) b', gone + '\t(3) c'].join('\r\n') + '\r\n', 'utf8');
    const r = exe(['--tab-titles', plan]);
    assert.strictEqual(r.status, 0, 'exit ' + r.status + ' ' + (r.stderr || ''));
    const out = fs.readFileSync(plan + '.out', 'utf8').split(/\r?\n/).filter(Boolean);
    assert.deepStrictEqual(out, [sleeper.pid + '\tgone', shell.pid + '\tgone', gone + '\tgone'],
      'a program that is not cmd.exe, a cmd.exe whose parent is not Windows Terminal, and an ended process are all left alone');
  } finally {
    try { sleeper.kill(); } catch (e) { /* ended */ }
    try { shell.kill(); } catch (e) { /* ended */ }
  }
});
