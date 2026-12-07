// The "Alerts:" row under Sound alerts (docs/REQUIREMENTS-alert-switches.md, AS4).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { openPicker } = require('./picker-sim');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');
const NAMES = ['done', 'error', 'permission', 'waiting', 'save'];

function open(name, soundCfg) {
  const root = path.join(ROOT, 'palert', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const kivun = path.join(root, 'LAD', 'LaunchpadAI'), user = path.join(root, 'User');
  const sounds = path.join(user, '.claude', 'sounds');
  fs.mkdirSync(kivun, { recursive: true });
  fs.mkdirSync(sounds, { recursive: true });
  fs.mkdirSync(path.join(user, '.local', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(user, '.local', 'bin', 'claude.exe'), '');
  fs.writeFileSync(path.join(kivun, 'config.txt'), 'RESPONSE_LANGUAGE=english\r\nTERMINAL_COLOR=kivun\r\nCLAUDE_FLAGS=\r\n');
  fs.writeFileSync(path.join(kivun, 'claudecode-launchpad.bat'), '@rem stand-in\r\n');
  fs.writeFileSync(path.join(kivun, 'profiles.json'), JSON.stringify({ version: 1, active: 'Default', profiles: [
    { name: 'Default', folder: '', model: 'opus', conv: '', customFlags: '', startupCmds: '', envVars: '' }] }));
  fs.writeFileSync(path.join(sounds, 'config.json'), JSON.stringify(soundCfg, null, 2));
  const p = openPicker({ hta: path.join(SOURCE, 'folder-picker.hta'), helpers: path.join(SOURCE, 'agent-helpers.js'), kivunDir: kivun,
    env: { USERPROFILE: user, LOCALAPPDATA: path.join(root, 'LAD'), PATH: 'C:\\Windows\\System32' } });
  p.ctx.init();
  return { p, cfg: path.join(sounds, 'config.json') };
}
const cfgOf = o => JSON.parse(fs.readFileSync(o.cfg, 'utf8'));
const ticks = o => NAMES.map(n => o.p.el('snd-alert-' + n).checked);
function toggle(o, name, on) { o.p.el('snd-alert-' + name).checked = on; o.p.ctx.onAlertSwitchChange(); }

test('UT_Picker_AlertSwitches_Row (AS4): five ticks in order with their labels, under Sound alerts', () => {
  const html = fs.readFileSync(path.join(SOURCE, 'folder-picker.hta'), 'utf8');
  const start = html.indexOf('id="sound-block"'), end = html.indexOf('id="snd-status"');
  assert.ok(start > 0 && end > start);
  const block = html.slice(start, end);
  let last = -1;
  for (const [n, label] of [['done', 'Done'], ['error', 'Error'], ['permission', 'Permission'], ['waiting', 'Waiting for you'], ['save', 'Do it by hand']]) {
    const i = block.indexOf('id="snd-alert-' + n + '"');
    assert.ok(i > last, n + ' in order');
    assert.ok(block.indexOf(label, i) > i, label + ' after its tick');
    last = i;
  }
});

test('UT_Picker_AlertSwitches_Shown (AS4): ticks show what config.json says; opening writes nothing', () => {
  const o = open('shown', { enabled: true, mode: 'funny', silent_alerts: ['waiting', 'nonsense'] });
  const before = fs.readFileSync(o.cfg, 'utf8');
  assert.deepStrictEqual(ticks(o), [true, true, true, false, true]);
  assert.strictEqual(fs.readFileSync(o.cfg, 'utf8'), before);
  assert.deepStrictEqual(ticks(open('none', { enabled: true })), [true, true, true, true, true], 'no key: all on');
});

test('UT_Picker_AlertSwitches_Saves (AS4): a change saves at once in the order of AS1, keeps other keys; all on removes the key', () => {
  const o = open('save', { enabled: true, mode: 'funny', voice: 'jessica', quiet_hours: '22:00-07:00' });
  // The picker writes the sound switches it knows (repeat_enabled, repeat_minutes) on any change, as for quiet
  // hours (UT_Picker_TabAlerts_QuietSaves), so the other keys are checked one by one.
  const kept = c => { assert.strictEqual(c.enabled, true); assert.strictEqual(c.mode, 'funny'); assert.strictEqual(c.voice, 'jessica'); assert.strictEqual(c.quiet_hours, '22:00-07:00'); };
  toggle(o, 'save', false);
  toggle(o, 'done', false);
  assert.deepStrictEqual(cfgOf(o).silent_alerts, ['done', 'save']);
  kept(cfgOf(o));
  toggle(o, 'done', true);
  toggle(o, 'save', true);
  assert.ok(!('silent_alerts' in cfgOf(o)), JSON.stringify(cfgOf(o)));
  kept(cfgOf(o));
});
