// Quiet hours for the voice alerts (docs/REQUIREMENTS-tab-alerts.md, TA5, TA6, TA8).
// Runs a copy of the sounds bundle in a sealed folder; the player is replaced by a stand-in that only
// leaves a mark, so nothing is heard.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process'), vm = require('vm');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const SOUNDS = path.join(SOURCE, 'sounds');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');

// auto-continue.js is Windows Script Host code; its test switch keeps it from starting its loop.
function autoContinue() {
  const ctx = { AC_TEST_MODE: 1 };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(SOURCE, 'auto-continue.js'), 'utf8'), ctx);
  return ctx;
}

const pad = n => (n < 10 ? '0' : '') + n;
const hhmm = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
// A window around now: from 2 minutes ago to 3 minutes ahead (it may cross midnight).
function windowAroundNow() {
  const now = Date.now();
  return hhmm(new Date(now - 2 * 60000)) + '-' + hhmm(new Date(now + 3 * 60000));
}
// A window that surely excludes now: 3 to 2 hours ago.
function windowNotNow() {
  const now = Date.now();
  return hhmm(new Date(now - 3 * 3600000)) + '-' + hhmm(new Date(now - 2 * 3600000));
}

function copyDir(a, b) {
  fs.mkdirSync(b, { recursive: true });
  for (const n of fs.readdirSync(a)) {
    if (n === 'alerts.log' || n === '.nag.lock' || n === 'config.json') continue;
    const s = path.join(a, n), t = path.join(b, n);
    if (fs.statSync(s).isDirectory()) copyDir(s, t); else fs.copyFileSync(s, t);
  }
}

// A sealed copy of the sounds folder with config.json, and a stand-in player that writes played.txt.
function bundle(name, config) {
  const root = path.join(ROOT, 'quiet', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const dir = path.join(root, 'sounds'), bin = path.join(root, 'bin');
  copyDir(SOUNDS, dir);
  fs.mkdirSync(bin, { recursive: true });
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(config, null, 2) + '\n');
  const mark = path.join(root, 'played.txt');
  // Windows plays through play.vbs; the Mac through afplay, found on PATH.
  fs.writeFileSync(path.join(dir, 'play.vbs'),
    'Set f = CreateObject("Scripting.FileSystemObject").OpenTextFile("' + mark + '", 8, True)\r\nf.WriteLine WScript.Arguments(0)\r\nf.Close\r\n');
  fs.writeFileSync(path.join(bin, 'afplay'), '#!/bin/sh\necho "$1" >> "' + mark + '"\n', { mode: 0o755 });
  const env = Object.assign({}, process.env, { PATH: bin + path.delimiter + process.env.PATH });
  return { dir, mark, env, log: path.join(dir, 'alerts.log'), cfg: path.join(dir, 'config.json') };
}
function hook(b, name, payload) {
  return cp.spawnSync(process.execPath, [path.join(b.dir, 'play.js'), name],
    { env: b.env, input: JSON.stringify(payload || {}), encoding: 'utf8', windowsHide: true, timeout: 15000 });
}
const played = b => fs.existsSync(b.mark);
const logText = b => (fs.existsSync(b.log) ? fs.readFileSync(b.log, 'utf8') : '');
function waitFor(cond, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (cond()) return true; cp.spawnSync(process.execPath, ['-e', 'setTimeout(()=>{},150)']); }
  return cond();
}

test('UT_QuietHours_SameRulesAsAutoContinue (TA5): play.js reads a window exactly as auto-continue does', () => {
  const ac = autoContinue();
  const { inQuietHours } = require(path.join(SOUNDS, 'play.js'));
  const specs = ['22:00-07:00', '08:00-17:00', '00:00-00:00', '', 'garbage', '25:00-07:00', '7:05-7:06',
    '23:59-00:01', '12:00-12:00', ' 06:30 - 06:45 ', '9:60-10:00'];
  for (const spec of specs) {
    for (let m = 0; m < 24 * 60; m += 7) {
      const d = new Date(2026, 11, 1, Math.floor(m / 60), m % 60);
      assert.strictEqual(inQuietHours(spec, d), ac.inQuietHours(spec, d), spec + ' at ' + hhmm(d));
    }
  }
});

test('UT_QuietHours_HookSilent (TA5, TA8): inside the window a hook alert does not play, prints nothing, exits 0, and is logged', () => {
  const b = bundle('hook', { enabled: true, quiet_hours: windowAroundNow() });
  for (const [name, payload] of [['permission', { hook_event_name: 'PermissionRequest', tool_name: 'Bash' }], ['done', {}]]) {
    const r = hook(b, name, payload);
    assert.strictEqual(r.status, 0, name);
    assert.strictEqual(r.stdout, '', name);
  }
  assert.ok(!waitFor(() => played(b), 1500), 'a clip played inside quiet hours');
  assert.strictEqual((logText(b).match(/quiet hours - not played/g) || []).length, 2, logText(b));
});

test('UT_QuietHours_OutsideWindowPlays (TA5): outside the window the alert plays as before', () => {
  const b = bundle('outside', { enabled: true, quiet_hours: windowNotNow() });
  const r = hook(b, 'permission', { hook_event_name: 'PermissionRequest', tool_name: 'Bash' });
  assert.strictEqual(r.status, 0);
  assert.ok(waitFor(() => played(b), 8000), 'no clip played outside quiet hours');
  assert.doesNotMatch(logText(b), /quiet hours/);
});

test('UT_QuietHours_ReminderSilent (TA5): the repeat reminder stays silent inside the window', () => {
  for (const [label, quiet, expectPlay] of [['quiet', windowAroundNow(), false], ['control', '', true]]) {
    const b = bundle('reminder-' + label, { enabled: true, repeat_enabled: true, quiet_hours: quiet });
    fs.writeFileSync(path.join(b.dir, '.nag.lock'), 'T1');
    const child = cp.spawn(process.execPath, [path.join(b.dir, 'reminder.js'), 'wait', 'T1'],
      { env: Object.assign({}, b.env, { REMIND_INTERVAL: '1' }), stdio: 'ignore', windowsHide: true });
    const got = waitFor(() => played(b), 4500);
    child.kill();
    assert.strictEqual(got, expectPlay, label);
  }
});

test('UT_QuietHours_TestSoundStillPlays (TA5): voice.js test plays inside the window', () => {
  const b = bundle('test', { enabled: true, quiet_hours: windowAroundNow() });
  const r = cp.spawnSync(process.execPath, [path.join(b.dir, 'voice.js'), 'test', 'done'], { env: b.env, encoding: 'utf8', windowsHide: true });
  assert.strictEqual(r.status, 0);
  assert.ok(waitFor(() => played(b), 8000), 'Test did not play inside quiet hours');
});

test('UT_QuietHours_VoiceCommand (TA6): quiet sets and removes the window, keeps other keys, and refuses a bad one', () => {
  const b = bundle('cmd', { enabled: true, mode: 'funny', voice: 'jessica' });
  const voice = args => cp.spawnSync(process.execPath, [path.join(b.dir, 'voice.js')].concat(args), { env: b.env, encoding: 'utf8', windowsHide: true });
  assert.strictEqual(voice(['quiet', '22:00-07:00']).status, 0);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(b.cfg, 'utf8')), { enabled: true, mode: 'funny', voice: 'jessica', quiet_hours: '22:00-07:00' });
  assert.match(voice(['status']).stdout, /22:00-07:00/);
  const before = fs.readFileSync(b.cfg, 'utf8');
  for (const bad of ['25:00-07:00', 'nonsense', '22:00']) {
    assert.strictEqual(voice(['quiet', bad]).status, 1, bad);
    assert.strictEqual(fs.readFileSync(b.cfg, 'utf8'), before, bad);
  }
  assert.strictEqual(voice(['quiet', 'off']).status, 0);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(b.cfg, 'utf8')), { enabled: true, mode: 'funny', voice: 'jessica' });
});
