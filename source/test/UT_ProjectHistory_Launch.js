// The window's big Launch button and the ticks in Recent folders (docs/REQUIREMENTS-project-history.md, PH9, PH10). Runs the
// picker's real script in the simulator; reopen-tabs.js is not run: the test reads the request file the picker writes.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { openPicker } = require('./picker-sim');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');

function open(name, view) {
  const root = path.join(ROOT, 'phl', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const kivun = path.join(root, 'LAD', 'LaunchpadAI'), user = path.join(root, 'User'), work = path.join(root, 'work');
  fs.mkdirSync(kivun, { recursive: true });
  fs.mkdirSync(path.join(user, '.local', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(user, '.local', 'bin', 'claude.exe'), '');
  fs.writeFileSync(path.join(kivun, 'config.txt'), 'RESPONSE_LANGUAGE=english\r\nTERMINAL_COLOR=kivun\r\nCLAUDE_FLAGS=\r\n');
  fs.writeFileSync(path.join(kivun, 'claudecode-launchpad.bat'), '@rem stand-in\r\n');
  fs.writeFileSync(path.join(kivun, 'reopen-tabs.js'), '// stand-in\n');
  fs.writeFileSync(path.join(kivun, 'profiles.json'), JSON.stringify({ version: 1, active: 'Default',
    profiles: [{ name: 'Default', folder: work, model: 'opus', conv: '', customFlags: '', startupCmds: '', envVars: '' }] }));
  const folders = ['alpha', 'beta', 'gamma'].map(n => path.join(work, n));
  folders.forEach(f => fs.mkdirSync(f, { recursive: true }));
  if (view !== undefined) fs.writeFileSync(path.join(kivun, 'project-history-view.json'), typeof view === 'function' ? view(folders) : view);
  const p = openPicker({ hta: path.join(SOURCE, 'folder-picker.hta'), helpers: path.join(SOURCE, 'agent-helpers.js'), kivunDir: kivun,
    env: { USERPROFILE: user, LOCALAPPDATA: path.join(root, 'LAD'), PATH: 'C:\\Windows\\System32' } });
  p.ctx.init();
  return { p, kivun, folders, read: n => { const f = path.join(kivun, n); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null; } };
}
const THREE = fs3 => JSON.stringify({ projects: [
  { folder: fs3[0], name: 'alpha', last: Date.now() - 3600 * 1000, openNow: false },
  { folder: fs3[1], name: 'beta', last: Date.now() - 2 * 86400 * 1000, openNow: true },
  { folder: fs3[2], name: 'gamma', last: Date.now() - 40 * 86400 * 1000, openNow: false },
] });

const big = o => o.p.el('launch-btn').innerText;
const handedOver = o => { const t = o.read('kivun-open-history.json'); return t && JSON.parse(t).folders; };
const single = o => o.p.runs.some(r => /"READFILE"/.test(r.cmd));

test('UT_ProjectHistory_Launch_Ticks (PH9): the big button counts the ticks and opens those folders, not the one of step 1', () => {
  const o = open('ticks', THREE), before = big(o);
  assert.match(before, /^Launch Claude/);
  o.p.ctx.toggleHistory();
  assert.strictEqual(big(o), before, 'nothing ticked yet');
  o.p.ctx.onHistoryTick(0);
  assert.strictEqual(big(o), 'Launch 1 project');
  o.p.ctx.onHistoryTick(2);
  assert.strictEqual(big(o), 'Launch 2 projects');
  o.p.ctx.ok();
  assert.deepStrictEqual(handedOver(o), [o.folders[0], o.folders[2]]);
  assert.strictEqual(single(o), false, 'the folder of step 1 is not launched');
  assert.strictEqual(o.p.state.closed, true);
});

test('UT_ProjectHistory_Launch_Twice (PH9): a double click opens them once', () => {
  const o = open('twice', THREE);
  o.p.ctx.toggleHistory();
  o.p.ctx.onHistoryTick(0);
  o.p.ctx.ok();
  o.p.ctx.ok();
  assert.strictEqual(o.p.runs.filter(r => /open-history/.test(r.cmd)).length, 1);
  assert.strictEqual(single(o), false);
});

test('UT_ProjectHistory_Launch_None (PH9): no tick, or the list hidden: the big button launches the folder of step 1', () => {
  const o = open('untick', THREE), before = big(o);
  o.p.ctx.toggleHistory();
  o.p.ctx.onHistoryTick(0);
  o.p.ctx.onHistoryTick(0);
  assert.strictEqual(big(o), before, 'unticked again');
  o.p.ctx.ok();
  assert.strictEqual(handedOver(o), null);
  assert.strictEqual(single(o), true);
  const h = open('hidden', THREE);
  h.p.ctx.toggleHistory();
  h.p.ctx.onHistoryTick(0);
  h.p.ctx.toggleHistory();
  assert.strictEqual(big(h), before, 'the list is hidden');
  h.p.ctx.ok();
  assert.strictEqual(handedOver(h), null);
  assert.strictEqual(single(h), true);
});

test('UT_ProjectHistory_Launch_OneList (PH10): the list and Open several... are never on together', () => {
  const o = open('onelist', THREE), before = big(o), shown = () => o.p.el('history-panel').style.display !== 'none';
  o.p.ctx.toggleHistory();
  o.p.ctx.onHistoryTick(0);
  o.p.ctx.toggleMultiMode();
  assert.strictEqual(shown(), false, 'Open several... hides the list');
  assert.strictEqual(big(o), 'Launch 0 projects');
  o.p.ctx.toggleHistory();
  assert.strictEqual(shown(), true);
  assert.strictEqual(o.p.el('multi-btn').innerText, 'Open several...', 'the list leaves Open several...');
  assert.strictEqual(big(o), before);
  o.p.ctx.onHistoryTick(2);
  o.p.ctx.ok();
  assert.deepStrictEqual(handedOver(o), [o.folders[2]]);
});
