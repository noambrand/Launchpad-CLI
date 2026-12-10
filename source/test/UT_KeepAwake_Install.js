// The installer adds the keep-awake hooks and the uninstaller removes only them (docs/REQUIREMENTS-keep-awake.md, KA8).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const fx = require('./codex-fixture');

const CONFIGURE = path.join(fx.SOURCE, 'configure-keep-awake.js');
const EVENTS = ['UserPromptSubmit', 'PostToolUse', 'PostToolUseFailure', 'Stop', 'StopFailure', 'Notification', 'SessionEnd'];

function sandbox(name, settingsText) {
  const d = fx.makeEnv('kai-' + name, { fakeCodex: false });
  d.settings = path.join(d.home, '.claude', 'settings.json');
  fs.mkdirSync(path.dirname(d.settings), { recursive: true });
  if (settingsText != null) fs.writeFileSync(d.settings, settingsText);
  d.run = (mode) => cp.spawnSync(process.execPath, [CONFIGURE, mode], { env: d.env, encoding: 'utf8', windowsHide: true });
  d.read = () => JSON.parse(fs.readFileSync(d.settings, 'utf8'));
  return d;
}
const ours = c => typeof c === 'string' && /keep-awake\.js" hook$/.test(c);
const commands = (s, ev) => ((s.hooks || {})[ev] || []).flatMap(g => (g.hooks || []).map(h => h.command));

test('UT_KeepAwake_Install_Adds (KA8): one keep-awake hook on each event, in the background', () => {
  const d = sandbox('adds');
  const r = d.run('install');
  assert.strictEqual(r.status, 0, r.stderr);
  const s = d.read();
  for (const ev of EVENTS) {
    const mine = (s.hooks[ev] || []).flatMap(g => g.hooks || []).filter(h => ours(h.command));
    assert.strictEqual(mine.length, 1, ev);
    assert.strictEqual(mine[0].type, 'command', ev);
    assert.strictEqual(mine[0].async, true, ev + ' runs in the background');
    assert.ok(mine[0].timeout > 0 && mine[0].timeout <= 10, ev);
    const file = /node "([^"]+)" hook$/.exec(mine[0].command);
    assert.ok(file && path.resolve(file[1]) === path.resolve(path.join(fx.SOURCE, 'keep-awake.js')), mine[0].command);
  }
});

test('UT_KeepAwake_Install_Keeps (KA8): other hooks and settings stay; a second run leaves one set', () => {
  const before = {
    model: 'opus', statusLine: { type: 'command', command: 'node x.mjs' },
    hooks: {
      Stop: [{ hooks: [{ type: 'command', command: 'node "C:/u/.claude/sounds/play.js" done' }] }],
      PostToolUse: [{ matcher: 'Edit', hooks: [{ type: 'command', command: 'my-linter' }] }],
      PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'guard.js' }] }],
    },
  };
  const d = sandbox('keeps', JSON.stringify(before, null, 2));
  assert.strictEqual(d.run('install').status, 0);
  assert.strictEqual(d.run('install').status, 0);
  const s = d.read();
  assert.strictEqual(s.model, 'opus');
  assert.deepStrictEqual(s.statusLine, before.statusLine);
  assert.deepStrictEqual(s.hooks.PreToolUse, before.hooks.PreToolUse);
  assert.ok(commands(s, 'Stop').includes('node "C:/u/.claude/sounds/play.js" done'));
  assert.ok(commands(s, 'PostToolUse').includes('my-linter'));
  for (const ev of EVENTS) assert.strictEqual(commands(s, ev).filter(ours).length, 1, ev + ' once');
});

test('UT_KeepAwake_Install_Broken (KA8): a settings.json that is not a JSON object is never written', () => {
  for (const text of ['{ "model": ', '[1,2]', '"text"']) {
    const d = sandbox('broken-' + text.length, text);
    const r = d.run('install');
    assert.notStrictEqual(r.status, 0, text);
    assert.strictEqual(fs.readFileSync(d.settings, 'utf8'), text, text);
  }
  const none = sandbox('none');
  assert.strictEqual(none.run('install').status, 0, 'no settings.json yet');
  assert.strictEqual(commands(none.read(), 'Stop').filter(ours).length, 1);
});

test('UT_KeepAwake_Install_Removes (KA8): the uninstaller removes only the keep-awake hooks', () => {
  const d = sandbox('removes', JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: 'command', command: 'mine.cmd' }] }] } }));
  assert.strictEqual(d.run('install').status, 0);
  assert.strictEqual(d.run('uninstall').status, 0);
  const s = d.read();
  for (const ev of EVENTS) assert.strictEqual(commands(s, ev).filter(ours).length, 0, ev);
  assert.deepStrictEqual(commands(s, 'Stop'), ['mine.cmd']);
  assert.ok(!('SessionEnd' in s.hooks) && !('StopFailure' in s.hooks), 'no empty event left behind');
  assert.strictEqual(d.run('uninstall').status, 0, 'twice is fine');
});
