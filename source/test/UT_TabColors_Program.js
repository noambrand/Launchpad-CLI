// Launchpad's signed program colors a waiting tab and watches which tab is in front (docs/REQUIREMENTS-waiting-order.md,
// WO5, WO16, Interfaces). Runs the real LaunchpadPicker.exe, only in the cases that must not touch any tab; the colors
// themselves are checked on real Windows Terminal tabs by hand.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');
const EXE = path.join(SOURCE, 'LaunchpadPicker.exe');

// An older program without the mode would open the picker window instead: refuse to start it.
function exe(args) {
  if (!fs.readFileSync(EXE).includes(Buffer.from(args[0], 'utf16le'))) throw new Error('LaunchpadPicker.exe has no ' + args[0] + ' mode');
  const t = Date.now();
  const r = cp.spawnSync(EXE, args, { encoding: 'utf8', windowsHide: true, timeout: 60000 });
  return Object.assign(r, { ms: Date.now() - t });
}
function box(name) {
  const d = path.join(ROOT, 'tab-colors-program', name);
  fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  fs.mkdirSync(d, { recursive: true });
  return d;
}
function endedPid() {
  return Number(cp.spawnSync(process.execPath, ['-e', 'process.stdout.write(String(process.pid))'], { encoding: 'utf8', windowsHide: true }).stdout);
}

test('UT_TabColors_Program_OnlyTabs (WO5): a color line for a program that is not a tab\'s is left alone and reported gone', () => {
  if (!fs.readFileSync(EXE).includes(Buffer.from('--tab-front', 'utf16le'))) throw new Error('LaunchpadPicker.exe has no colors yet');
  const d = box('only-tabs');
  const shell = cp.spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/c', 'ping -n 60 127.0.0.1 >nul'], { windowsHide: true, stdio: 'ignore' });
  try {
    const gone = endedPid(), file = path.join(d, 'plan.txt');
    fs.writeFileSync(file, [shell.pid + '\t13:05 a\tgreen', gone + '\t13:06 b\tyellow', gone + '\tb\tnone'].join('\r\n') + '\r\n', 'utf8');
    const r = exe(['--tab-titles', file]);
    assert.strictEqual(r.status, 0, 'exit ' + r.status);
    assert.deepStrictEqual(fs.readFileSync(file + '.out', 'utf8').split(/\r?\n/).filter(Boolean), [shell.pid + '\tgone', gone + '\tgone', gone + '\tgone']);
  } finally {
    try { shell.kill(); } catch (e) { /* ended */ }
  }
});

test('UT_TabColors_Program_WatcherEnds (WO16): the watcher ends by itself when no tab waits', () => {
  const d = box('none-waits');
  const missing = exe(['--tab-front', d]);
  assert.strictEqual(missing.status, 0, 'no shown.txt: exit ' + missing.status);
  fs.writeFileSync(path.join(d, 'shown.txt'), '');
  const empty = exe(['--tab-front', d]);
  assert.strictEqual(empty.status, 0, 'an empty shown.txt: exit ' + empty.status);
  assert.ok(missing.ms < 15000 && empty.ms < 15000, missing.ms + ' and ' + empty.ms + ' ms');
});

test('UT_TabColors_Program_WatcherGone (WO16): the watcher ends when every waiting tab is gone, and without its folder', () => {
  const d = box('all-gone');
  fs.writeFileSync(path.join(d, 'shown.txt'), endedPid() + '\t13:05 a\r\n', 'utf8');
  const r = exe(['--tab-front', d]);
  assert.strictEqual(r.status, 0, 'exit ' + r.status);
  assert.ok(r.ms < 15000, r.ms + ' ms');
  assert.strictEqual(exe(['--tab-front']).status, 0, 'no folder given: it ends, and never opens the picker');
});
