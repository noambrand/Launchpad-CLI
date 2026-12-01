// Claude Code's terminal bell for the tab that needs you: configure-tab-alerts.js and ~/.claude/settings.json.
// Written from docs/REQUIREMENTS-tab-alerts.md, TA1-TA3.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');
const SCRIPT = path.join(SOURCE, 'configure-tab-alerts.js');
const KEY = 'preferredNotifChannel', BELL = 'terminal_bell';

// A sealed user: a home with .claude, and LOCALAPPDATA with LaunchpadAI. settings: an object, a raw
// string written as is, or undefined for no settings.json at all.
function user(name, settings) {
  const root = path.join(ROOT, 'tabalerts', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const home = path.join(root, 'home'), lad = path.join(root, 'LAD');
  fs.mkdirSync(path.join(home, '.claude'), { recursive: true });
  fs.mkdirSync(path.join(lad, 'LaunchpadAI'), { recursive: true });
  const u = {
    settings: path.join(home, '.claude', 'settings.json'),
    record: path.join(lad, 'LaunchpadAI', 'kivun-claude-bell.json'),
    env: Object.assign({}, process.env, { HOME: home, USERPROFILE: home, LOCALAPPDATA: lad }),
  };
  if (typeof settings === 'string') fs.writeFileSync(u.settings, settings);
  else if (settings !== undefined) fs.writeFileSync(u.settings, JSON.stringify(settings, null, 2) + '\n');
  return u;
}
function run(u, mode) {
  return cp.spawnSync(process.execPath, [SCRIPT, mode], { env: u.env, encoding: 'utf8', windowsHide: true, timeout: 15000 });
}
const read = u => JSON.parse(fs.readFileSync(u.settings, 'utf8'));
const bytes = u => fs.readFileSync(u.settings);
// What a real settings.json holds besides our key: hooks, permissions, model.
const REAL = () => ({
  model: 'opus',
  permissions: { allow: ['Bash(git status)'], deny: ['Bash(rm *)'] },
  hooks: { PermissionRequest: [{ hooks: [{ type: 'command', command: 'node "C:/x/play.js" permission', timeout: 10, async: true }] }] },
  statusLine: { type: 'command', command: 'node "C:/x/statusline.mjs"' },
});

test('UT_TabAlerts_InstallSetsWhenAbsent (TA1, TA3): absent key is set, recorded, every other key kept', () => {
  const u = user('absent', REAL());
  const r = run(u, 'install');
  assert.strictEqual(r.status, 0, r.stderr);
  const s = read(u);
  assert.strictEqual(s[KEY], BELL);
  delete s[KEY];
  assert.deepStrictEqual(s, REAL());
  assert.ok(fs.existsSync(u.record), 'no record of the change');
});

test('UT_TabAlerts_InstallNoSettingsFile (TA1): with no settings.json, one is made holding the key', () => {
  const u = user('nofile');
  assert.strictEqual(run(u, 'install').status, 0);
  assert.deepStrictEqual(read(u), { [KEY]: BELL });
  assert.ok(fs.existsSync(u.record));
});

test('UT_TabAlerts_InstallKeepsOwnValue (TA1): a value the person has is left exactly as it is', () => {
  const u = user('own', Object.assign(REAL(), { [KEY]: 'iterm2' }));
  const before = bytes(u);
  assert.strictEqual(run(u, 'install').status, 0);
  assert.deepStrictEqual(bytes(u), before);
  assert.ok(!fs.existsSync(u.record), 'a record was written for a value Launchpad did not set');
});

test('UT_TabAlerts_UnreadableNeverWritten (TA3): malformed JSON, or JSON that is not an object, exits 1 and stays as it was', () => {
  for (const [name, raw] of [['broken', '{ "model": "opus", '], ['array', '[1, 2]'], ['null', 'null']]) {
    const u = user('unreadable-' + name, raw);
    for (const mode of ['install', 'on']) {
      const r = run(u, mode);
      assert.strictEqual(r.status, 1, name + ' ' + mode);
      assert.strictEqual(fs.readFileSync(u.settings, 'utf8'), raw, name + ' ' + mode);
      assert.ok(!fs.existsSync(u.record), name + ' ' + mode);
    }
  }
});

test('UT_TabAlerts_OnThenOffRestores (TA2): ticking over the person\'s value, then unticking, puts their value back', () => {
  const u = user('onoff', Object.assign(REAL(), { [KEY]: 'iterm2' }));
  assert.strictEqual(run(u, 'on').status, 0);
  assert.strictEqual(read(u)[KEY], BELL);
  assert.strictEqual(run(u, 'off').status, 0);
  assert.deepStrictEqual(read(u), Object.assign(REAL(), { [KEY]: 'iterm2' }));
  assert.ok(!fs.existsSync(u.record));
});

test('UT_TabAlerts_UninstallRemovesOurs (TA2): after install, uninstall removes the key and the record, nothing else', () => {
  const u = user('uninstall', REAL());
  run(u, 'install');
  assert.strictEqual(run(u, 'uninstall').status, 0);
  assert.deepStrictEqual(read(u), REAL());
  assert.ok(!fs.existsSync(u.record));
});

test('UT_TabAlerts_ChangedByHandIsKept (TA2): a value changed by hand since is not touched; the record goes', () => {
  const u = user('byhand', REAL());
  run(u, 'install');
  const s = read(u); s[KEY] = 'kitty';
  fs.writeFileSync(u.settings, JSON.stringify(s, null, 2) + '\n');
  const before = bytes(u);
  for (const mode of ['off', 'uninstall']) assert.strictEqual(run(u, mode).status, 0, mode);
  assert.deepStrictEqual(bytes(u), before);
  assert.ok(!fs.existsSync(u.record));
});

test('UT_TabAlerts_OffWithoutRecord (TA2): with no record, off and uninstall change nothing', () => {
  const u = user('norecord', Object.assign(REAL(), { [KEY]: BELL }));
  const before = bytes(u);
  for (const mode of ['off', 'uninstall']) assert.strictEqual(run(u, mode).status, 0, mode);
  assert.deepStrictEqual(bytes(u), before);
});

test('UT_TabAlerts_OnTwiceKeepsFirstRecord (TA2): a second tick does not forget the value from before the first', () => {
  const u = user('twice', Object.assign(REAL(), { [KEY]: 'ghostty' }));
  run(u, 'on');
  run(u, 'on');
  run(u, 'off');
  assert.strictEqual(read(u)[KEY], 'ghostty');
});

test('UT_TabAlerts_Status (TA2): status prints on or off', () => {
  const u = user('status', REAL());
  assert.strictEqual(run(u, 'status').stdout.trim(), 'off');
  run(u, 'install');
  assert.strictEqual(run(u, 'status').stdout.trim(), 'on');
});

test('UT_TabAlerts_NoTempLeftBehind (TA3): the write leaves no temporary file next to settings.json', () => {
  const u = user('tmp', REAL());
  run(u, 'install');
  run(u, 'off');
  assert.deepStrictEqual(fs.readdirSync(path.dirname(u.settings)), ['settings.json']);
});
