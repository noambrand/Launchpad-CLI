// Installing and removing the hooks that number the waiting tabs (docs/REQUIREMENTS-waiting-order.md, WO2-WO4, WO13).
// Runs configure-waiting-order.js against a sealed home folder and reads the installer script.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const REPO = path.resolve(SOURCE, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(REPO, '.test-run');
const CONFIGURE = path.join(SOURCE, 'configure-waiting-order.js');
const NSI = fs.readFileSync(path.join(REPO, 'ClaudeCode_Launchpad_CLI_Setup.nsi'), 'utf8');
// Every event WO2, WO3 and WO4 name.
const EVENTS = ['Stop', 'StopFailure', 'PermissionRequest', 'PreToolUse', 'PostToolUse', 'PostToolUseFailure',
  'UserPromptSubmit', 'Notification', 'SessionEnd'];
const OURS = 'node "' + path.join(SOURCE, 'waiting-order.js').replace(/\\/g, '/') + '" hook';

function home(name, settings) {
  const d = path.join(ROOT, 'wo-install', name);
  fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  fs.mkdirSync(path.join(d, '.claude'), { recursive: true });
  if (settings != null) fs.writeFileSync(path.join(d, '.claude', 'settings.json'), typeof settings === 'string' ? settings : JSON.stringify(settings, null, 2));
  return d;
}
function configure(d, mode) {
  return cp.spawnSync(process.execPath, [CONFIGURE, mode], {
    env: Object.assign({}, process.env, { HOME: d, USERPROFILE: d }), encoding: 'utf8', windowsHide: true, timeout: 30000,
  });
}
const settingsOf = d => JSON.parse(fs.readFileSync(path.join(d, '.claude', 'settings.json'), 'utf8'));
const oursOn = (s, ev) => ((s.hooks || {})[ev] || []).flatMap(g => g.hooks || []).filter(x => x.command === OURS);

test('UT_WaitingOrder_Install_Adds (WO13): install adds one background hook on every event the line needs', () => {
  const d = home('adds', null);
  const r = configure(d, 'install');
  assert.strictEqual(r.status, 0, r.stderr);
  const s = settingsOf(d);
  for (const ev of EVENTS) {
    const ours = oursOn(s, ev);
    assert.strictEqual(ours.length, 1, ev + ': ' + JSON.stringify(s.hooks && s.hooks[ev]));
    assert.strictEqual(ours[0].async, true, ev + ' runs in the background');
    assert.strictEqual(ours[0].type, 'command');
  }
});

test('UT_WaitingOrder_Install_KeepsOthers (WO13): every other setting and hook stays; a second install adds nothing', () => {
  const other = { type: 'command', command: 'node "C:/elsewhere/mine.js"' };
  const d = home('keeps', { model: 'opus', hooks: { Stop: [{ hooks: [other] }], PreToolUse: [{ matcher: 'Bash', hooks: [other] }] } });
  assert.strictEqual(configure(d, 'install').status, 0);
  assert.strictEqual(configure(d, 'install').status, 0);
  const s = settingsOf(d);
  assert.strictEqual(s.model, 'opus');
  for (const ev of EVENTS) assert.strictEqual(oursOn(s, ev).length, 1, ev + ' once');
  const mine = ev => (s.hooks[ev] || []).flatMap(g => g.hooks || []).filter(x => x.command === other.command);
  assert.strictEqual(mine('Stop').length, 1, 'the person\'s own Stop hook stays');
  assert.strictEqual(mine('PreToolUse').length, 1, 'the person\'s own PreToolUse hook stays');
});

test('UT_WaitingOrder_Install_Uninstall (WO13): uninstall removes only these hooks', () => {
  const other = { type: 'command', command: 'node "C:/elsewhere/mine.js"' };
  const d = home('uninstall', { hooks: { Notification: [{ hooks: [other] }] } });
  assert.strictEqual(configure(d, 'install').status, 0);
  assert.strictEqual(configure(d, 'uninstall').status, 0);
  const s = settingsOf(d);
  for (const ev of EVENTS) assert.strictEqual(oursOn(s, ev).length, 0, ev);
  assert.deepStrictEqual(s.hooks.Notification, [{ hooks: [other] }], 'the person\'s hook stays as it was');
});

test('UT_WaitingOrder_Install_Unreadable (WO10): a settings file that is not JSON is never written', () => {
  const d = home('unreadable', '{ not json');
  const r = configure(d, 'install');
  assert.notStrictEqual(r.status, 0, 'it says it could not');
  assert.strictEqual(fs.readFileSync(path.join(d, '.claude', 'settings.json'), 'utf8'), '{ not json');
});

test('UT_WaitingOrder_Install_Installer (WO13): the installer copies both scripts, adds the hooks, writes the switch on, and removes the hooks', () => {
  assert.match(NSI, /File\s+"source\\waiting-order\.js"/);
  assert.match(NSI, /File\s+"source\\configure-waiting-order\.js"/);
  assert.match(NSI, /configure-waiting-order\.js\\?"\s+install'/, 'install adds the hooks');
  assert.match(NSI, /configure-waiting-order\.js\\?"\s+uninstall'/, 'uninstall removes them');
  assert.match(NSI, /FileWrite\s+\$\d\s+"WAITING_ORDER=true\$\\r\$\\n"/, 'a new config.txt has the switch on');
});
