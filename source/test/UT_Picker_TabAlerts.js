// The picker's two rows under Sound alerts: "Mark the tab that needs me" and "Quiet hours"
// (docs/REQUIREMENTS-tab-alerts.md, TA2, TA7).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { openPicker } = require('./picker-sim');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');

function open(name, claudeSettings, soundCfg) {
  const root = path.join(ROOT, 'ptab', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const kivun = path.join(root, 'LAD', 'LaunchpadAI'), user = path.join(root, 'User');
  const sounds = path.join(user, '.claude', 'sounds');
  fs.mkdirSync(kivun, { recursive: true });
  fs.mkdirSync(sounds, { recursive: true });
  fs.mkdirSync(path.join(user, '.local', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(user, '.local', 'bin', 'claude.exe'), '');
  fs.writeFileSync(path.join(kivun, 'config.txt'), 'RESPONSE_LANGUAGE=english\r\nTERMINAL_COLOR=kivun\r\nCLAUDE_FLAGS=\r\n');
  fs.writeFileSync(path.join(kivun, 'claudecode-launchpad.bat'), '@rem stand-in\r\n');
  fs.writeFileSync(path.join(kivun, 'configure-tab-alerts.js'), '// stand-in\n');
  fs.writeFileSync(path.join(kivun, 'kivun-codex-path.txt'), '{}');
  fs.writeFileSync(path.join(kivun, 'profiles.json'), JSON.stringify({ version: 1, active: 'Default', profiles: [
    { name: 'Default', folder: '', model: 'opus', conv: '', customFlags: '', startupCmds: '', envVars: '' }] }));
  if (claudeSettings) fs.writeFileSync(path.join(user, '.claude', 'settings.json'), JSON.stringify(claudeSettings, null, 2));
  fs.writeFileSync(path.join(sounds, 'config.json'), JSON.stringify(soundCfg || { enabled: true, mode: 'regular' }, null, 2));
  const p = openPicker({ hta: path.join(SOURCE, 'folder-picker.hta'), helpers: path.join(SOURCE, 'agent-helpers.js'), kivunDir: kivun,
    env: { USERPROFILE: user, LOCALAPPDATA: path.join(root, 'LAD'), PATH: 'C:\\Windows\\System32' } });
  p.ctx.init();
  return { p, kivun, cfg: path.join(sounds, 'config.json') };
}
const cfgOf = o => JSON.parse(fs.readFileSync(o.cfg, 'utf8'));

test('UT_Picker_TabAlerts_TickShowsSetting (TA2): the tick shows whether Claude rings the terminal bell', () => {
  assert.strictEqual(open('on', { preferredNotifChannel: 'terminal_bell' }).p.el('snd-tabmark').checked, true);
  assert.strictEqual(open('other', { preferredNotifChannel: 'iterm2' }).p.el('snd-tabmark').checked, false);
  assert.strictEqual(open('none', null).p.el('snd-tabmark').checked, false);
});

test('UT_Picker_TabAlerts_TickRunsScript (TA2): ticking and unticking run configure-tab-alerts.js on and off, hidden', () => {
  const o = open('run', {});
  const tick = o.p.el('snd-tabmark');
  tick.checked = true; o.p.ctx.onTabMarkChange();
  tick.checked = false; o.p.ctx.onTabMarkChange();
  const runs = o.p.runs.filter(r => /configure-tab-alerts\.js/.test(r.cmd));
  const script = path.join(o.kivun, 'configure-tab-alerts.js');
  assert.deepStrictEqual(runs.map(r => [r.cmd, r.style]), [['node "' + script + '" on', 0], ['node "' + script + '" off', 0]]);
});

test('UT_Picker_TabAlerts_QuietShown (TA7): saved quiet hours show ticked with their times', () => {
  const o = open('shown', null, { enabled: true, mode: 'regular', quiet_hours: '22:30-06:45' });
  assert.strictEqual(o.p.el('snd-quiet').checked, true);
  assert.strictEqual(o.p.el('snd-quiet-from').value, '22:30');
  assert.strictEqual(o.p.el('snd-quiet-to').value, '06:45');
});

test('UT_Picker_TabAlerts_QuietSaves (TA7): a valid window saves at once, other keys kept; unticking removes it', () => {
  const o = open('save', null, { enabled: true, mode: 'funny', voice: 'jessica' });
  o.p.el('snd-quiet').checked = true;
  o.p.el('snd-quiet-from').value = '22:00';
  o.p.el('snd-quiet-to').value = '7:00';
  o.p.ctx.onQuietHoursChange();
  const c = cfgOf(o);
  assert.strictEqual(c.quiet_hours, '22:00-07:00');
  assert.strictEqual(c.voice, 'jessica');
  assert.strictEqual(c.mode, 'funny');
  o.p.el('snd-quiet').checked = false;
  o.p.ctx.onQuietHoursChange();
  assert.ok(!('quiet_hours' in cfgOf(o)), JSON.stringify(cfgOf(o)));
});

test('UT_Picker_TabAlerts_QuietRejectsBadTime (TA7): an invalid time shows an error and saves nothing', () => {
  const o = open('bad', null, { enabled: true, mode: 'regular', quiet_hours: '22:00-07:00' });
  const before = fs.readFileSync(o.cfg, 'utf8');
  for (const [from, to] of [['25:00', '07:00'], ['22:00', '7:60'], ['', '07:00'], ['ten', '07:00']]) {
    o.p.el('snd-quiet').checked = true;
    o.p.el('snd-quiet-from').value = from;
    o.p.el('snd-quiet-to').value = to;
    o.p.ctx.onQuietHoursChange();
    assert.strictEqual(fs.readFileSync(o.cfg, 'utf8'), before, from + '-' + to);
    assert.match(o.p.el('snd-status').innerText, /HH:MM/, from + '-' + to);
  }
});

test('UT_Picker_TabAlerts_RowsShown (TA2, TA7): both rows are on the page, and the built page matches', () => {
  for (const f of ['folder-picker.hta', 'folder-picker.html']) {
    const html = fs.readFileSync(path.join(SOURCE, f), 'utf8');
    assert.match(html, /id="snd-tabmark"[^>]*onclick="onTabMarkChange\(\)"/, f);
    assert.match(html, /Mark the tab that needs me/, f);
    assert.match(html, /id="snd-quiet"[^>]*onclick="onQuietHoursChange\(\)"/, f);
  }
});
