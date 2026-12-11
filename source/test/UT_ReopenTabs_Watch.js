// The tab watcher, Launchpad's own signed program in its --tab-watch mode (docs/REQUIREMENTS-reopen-after-restart.md,
// RR2, RR3, RR6, RR11). Runs the real source\LaunchpadPicker.exe (Windows only). A hidden cmd.exe stands in for the tab:
// it starts the watcher the way the launcher does (`start "" ... --tab-watch "<record>"`), waits, then ends.
// LAUNCHPAD_TEST_SHUTTING_DOWN=1 makes the watcher see Windows shutting down; LAUNCHPAD_TEST_SEEN_SEC shortens the
// 10-minute "seen" interval. Both are read only by the watcher.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');
const EXE = path.join(SOURCE, 'LaunchpadPicker.exe');
const skip = process.platform !== 'win32' ? 'Windows only' : (!fs.existsSync(EXE) ? 'no LaunchpadPicker.exe' : false);
const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function record(name) {
  const root = path.join(ROOT, 'rrwatch', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const rec = path.join(root, 'open-tabs', 'r1');
  fs.mkdirSync(rec, { recursive: true });
  fs.writeFileSync(path.join(rec, 'tab.json'), JSON.stringify({ folder: root, flags: '', env: '', created: Date.now() }));
  fs.writeFileSync(path.join(rec, 'seen'), '');
  const old = new Date(Date.now() - 3600 * 1000);
  fs.utimesSync(path.join(rec, 'seen'), old, old);
  return rec;
}
// The stand-in tab: starts the watcher, lives for holdSec, then ends (as a tab the person closes).
function tab(rec, holdSec, extraEnv) {
  const comspec = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'cmd.exe');
  const line = '/d /s /c "start "" "' + EXE + '" --tab-watch "' + rec + '" & ping -n ' + (holdSec + 1) + ' 127.0.0.1 >nul"';
  return cp.spawn(comspec, [line], { windowsVerbatimArguments: true, windowsHide: true, stdio: 'ignore',
    env: Object.assign({}, process.env, extraEnv || {}) });
}
function waitFor(cond, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (cond()) return true; sleep(200); }
  return cond();
}
const ended = child => new Promise(res => child.on('exit', res));

test('UT_ReopenTabs_Watch_Closed (RR2): a tab that ends while Windows keeps running loses its record within 10 seconds', { skip }, async () => {
  const rec = record('closed');
  await ended(tab(rec, 1));
  assert.ok(waitFor(() => !fs.existsSync(rec), 10000), 'the record is gone');
});

test('UT_ReopenTabs_Watch_Shutdown (RR3): a tab that ends while Windows is shutting down keeps its record', { skip }, async () => {
  const rec = record('shutdown');
  await ended(tab(rec, 1, { LAUNCHPAD_TEST_SHUTTING_DOWN: '1' }));
  sleep(8000);
  assert.ok(fs.existsSync(rec), 'the record stays for the next sign-in');
  assert.ok(fs.existsSync(path.join(rec, 'tab.json')));
});

test('UT_ReopenTabs_Watch_Seen (RR6): while the tab is open its record is marked as seen', { skip }, async () => {
  const rec = record('seen');
  const before = fs.statSync(path.join(rec, 'seen')).mtimeMs;
  const child = tab(rec, 5, { LAUNCHPAD_TEST_SEEN_SEC: '1' });
  assert.ok(waitFor(() => fs.statSync(path.join(rec, 'seen')).mtimeMs > before + 30 * 60 * 1000, 4500), 'seen moves to now');
  await ended(child);
  assert.ok(waitFor(() => !fs.existsSync(rec), 10000), 'and goes when the tab ends');
});

test('UT_ReopenTabs_Watch_NoRecord (RR11): a watcher given no usable record ends quietly', { skip }, () => {
  const r = cp.spawnSync(EXE, ['--tab-watch', path.join(ROOT, 'rrwatch', 'no-such-record')], { windowsHide: true, timeout: 15000 });
  assert.ok(!r.error, String(r.error));
  assert.strictEqual(r.status, 0);
});
