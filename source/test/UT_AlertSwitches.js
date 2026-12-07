// Each voice alert on or off (docs/REQUIREMENTS-alert-switches.md, AS1-AS3, AS5-AS7).
// Runs a copy of the sounds bundle in a sealed folder; the player is replaced by a stand-in that only
// leaves a mark, so nothing is heard. Runs on Windows and macOS.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const SOUNDS = path.join(SOURCE, 'sounds');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');

function copyDir(a, b) {
  fs.mkdirSync(b, { recursive: true });
  for (const n of fs.readdirSync(a)) {
    if (n === 'alerts.log' || n === '.nag.lock' || n === 'config.json') continue;
    const s = path.join(a, n), t = path.join(b, n);
    if (fs.statSync(s).isDirectory()) copyDir(s, t); else fs.copyFileSync(s, t);
  }
}
// config: an object (written as JSON), a string (written as is), or undefined (no config.json).
function bundle(name, config) {
  const root = path.join(ROOT, 'alertsw', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const dir = path.join(root, 'sounds'), bin = path.join(root, 'bin');
  copyDir(SOUNDS, dir);
  fs.mkdirSync(bin, { recursive: true });
  if (config !== undefined) fs.writeFileSync(path.join(dir, 'config.json'), typeof config === 'string' ? config : JSON.stringify(config, null, 2) + '\n');
  const mark = path.join(root, 'played.txt');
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
const voice = (b, args) => cp.spawnSync(process.execPath, [path.join(b.dir, 'voice.js')].concat(args), { env: b.env, encoding: 'utf8', windowsHide: true, timeout: 15000 });
const played = b => fs.existsSync(b.mark);
const playedText = b => (played(b) ? fs.readFileSync(b.mark, 'utf8') : '');
const logText = b => (fs.existsSync(b.log) ? fs.readFileSync(b.log, 'utf8') : '');
const cfgOf = b => JSON.parse(fs.readFileSync(b.cfg, 'utf8'));
function waitFor(cond, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (cond()) return true; cp.spawnSync(process.execPath, ['-e', 'setTimeout(()=>{},150)']); }
  return cond();
}
const BASH = { hook_event_name: 'PermissionRequest', tool_name: 'Bash', tool_input: { command: 'ls' } };

test('UT_AlertSwitches_OffIsSilent (AS1, AS2, AS7): a switched-off alert plays nothing, prints nothing, exits 0, and is logged', () => {
  const b = bundle('off', { enabled: true, silent_alerts: ['done', 'save'] });
  for (const name of ['done', 'save']) {
    const r = hook(b, name, {});
    assert.strictEqual(r.status, 0, name);
    assert.strictEqual(r.stdout, '', name);
  }
  assert.ok(!waitFor(() => played(b), 1500), 'a switched-off alert played');
  assert.strictEqual((logText(b).match(/alert switched off - not played/g) || []).length, 2, logText(b));
});

test('UT_AlertSwitches_OthersStillPlay (AS1): an alert that is on plays while others are off', () => {
  const b = bundle('others', { enabled: true, silent_alerts: ['done', 'waiting'] });
  assert.strictEqual(hook(b, 'permission', BASH).status, 0);
  assert.ok(waitFor(() => played(b), 8000), 'permission did not play');
  assert.match(playedText(b), /permission\.wav/i);
});

test('UT_AlertSwitches_AllOnByDefault (AS1, AS7): no key, an empty list, not a list, unknown names, broken or missing config: it plays', () => {
  const cases = [['nokey', { enabled: true }], ['empty', { enabled: true, silent_alerts: [] }], ['notlist', { enabled: true, silent_alerts: 'permission' }],
    ['unknown', { enabled: true, silent_alerts: ['nonsense', 'PERMISSION '] }], ['broken', '{oops'], ['missing', undefined]];
  for (const [label, config] of cases) {
    const b = bundle('allon-' + label, config);
    const r = hook(b, 'permission', BASH);
    assert.strictEqual(r.status, 0, label);
    assert.ok(waitFor(() => played(b), 8000), label + ': permission did not play');
  }
});

test('UT_AlertSwitches_TheClipThatPlays (AS2): a question shown as a permission prompt follows the waiting switch', () => {
  const b = bundle('question', { enabled: true, silent_alerts: ['waiting'] });
  hook(b, 'permission', { hook_event_name: 'PermissionRequest', tool_name: 'AskUserQuestion' });
  assert.ok(!waitFor(() => played(b), 1500), 'a question played with waiting switched off');
  assert.match(logText(b), /alert=waiting.*alert switched off - not played/);
  const c = bundle('question-perm-off', { enabled: true, silent_alerts: ['permission'] });
  hook(c, 'permission', { hook_event_name: 'PermissionRequest', tool_name: 'AskUserQuestion' });
  assert.ok(waitFor(() => played(c), 8000), 'a question is a waiting alert: switching off permission must not silence it');
});

test('UT_AlertSwitches_OtherSwitchesKept (AS2): Sounds Off still silences an alert that is on', () => {
  const b = bundle('master', { enabled: false, silent_alerts: ['done'] });
  hook(b, 'permission', BASH);
  assert.ok(!waitFor(() => played(b), 1500));
  assert.match(logText(b), /sound OFF/);
});

test('UT_AlertSwitches_Reminder (AS3): the repeat reminder plays nothing while waiting is off', () => {
  for (const [label, silent, expectPlay] of [['off', ['waiting'], false], ['control', ['done'], true]]) {
    const b = bundle('reminder-' + label, { enabled: true, repeat_enabled: true, silent_alerts: silent });
    fs.writeFileSync(path.join(b.dir, '.nag.lock'), 'T1');
    const child = cp.spawn(process.execPath, [path.join(b.dir, 'reminder.js'), 'wait', 'T1'],
      { env: Object.assign({}, b.env, { REMIND_INTERVAL: '1' }), stdio: 'ignore', windowsHide: true });
    const got = waitFor(() => played(b), 4500);
    child.kill();
    assert.strictEqual(got, expectPlay, label);
  }
});

test('UT_AlertSwitches_VoiceCommand (AS5): alert <name> on|off keeps other keys; status lists them; bad input changes nothing', () => {
  const b = bundle('cmd', { enabled: true, mode: 'funny', voice: 'jessica', quiet_hours: '22:00-07:00' });
  assert.match(voice(b, ['status']).stdout, /Silent alerts:\s+none/);
  assert.strictEqual(voice(b, ['alert', 'waiting', 'off']).status, 0);
  assert.strictEqual(voice(b, ['alert', 'done', 'off']).status, 0);
  assert.deepStrictEqual(cfgOf(b), { enabled: true, mode: 'funny', voice: 'jessica', quiet_hours: '22:00-07:00', silent_alerts: ['done', 'waiting'] },
    'the order of AS1');
  assert.match(voice(b, ['status']).stdout, /Silent alerts:\s+done, waiting/);
  const before = fs.readFileSync(b.cfg, 'utf8');
  for (const bad of [['alert', 'nonsense', 'off'], ['alert', 'done', 'maybe'], ['alert', 'done'], ['alert']]) {
    const r = voice(b, bad);
    assert.strictEqual(r.status, 1, bad.join(' '));
    assert.ok(r.stdout.trim().split(/\r?\n/).length === 1, 'one line: ' + r.stdout);
    assert.strictEqual(fs.readFileSync(b.cfg, 'utf8'), before, bad.join(' '));
  }
  assert.strictEqual(voice(b, ['alert', 'waiting', 'on']).status, 0);
  assert.strictEqual(voice(b, ['alert', 'done', 'on']).status, 0);
  assert.deepStrictEqual(cfgOf(b), { enabled: true, mode: 'funny', voice: 'jessica', quiet_hours: '22:00-07:00' }, 'all on: the key is removed');
});

test('UT_AlertSwitches_TestStillPlays (AS6): voice.js test plays a switched-off alert, to hear the voice', () => {
  const b = bundle('test', { enabled: true, silent_alerts: ['done'] });
  assert.strictEqual(voice(b, ['test', 'done']).status, 0);
  assert.ok(waitFor(() => played(b), 8000), 'Test did not play');
});
