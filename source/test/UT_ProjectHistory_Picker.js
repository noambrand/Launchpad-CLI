// Project history in the picker (docs/REQUIREMENTS-project-history.md, PH1-PH4, PH6). Runs the picker's real script in
// the simulator; reopen-tabs.js is not run: the test writes the list file it would write and reads the request file
// the picker writes.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { openPicker } = require('./picker-sim');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');
const HTA = fs.readFileSync(path.join(SOURCE, 'folder-picker.hta'), 'utf8');

function open(name, view) {
  const root = path.join(ROOT, 'php', name);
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

test('UT_ProjectHistory_Picker_Button (PH1): Recent folders stands beside the path box and Browse', () => {
  assert.match(HTA, /<button[^>]*id="history-btn"[^>]*onclick="toggleHistory\(\)"[^>]*>Recent folders<\/button>/);
  const row = HTA.slice(HTA.indexOf('<div class="path-row">'), HTA.indexOf('<div id="history-panel"'));
  assert.ok(row.indexOf('id="path"') > 0 && row.indexOf('browseFolder()') > 0 && row.indexOf('id="history-btn"') > 0, 'all in the path row, the list right under it');
  assert.match(HTA, /<div id="history-panel"[^>]*style="display:none"/, 'the list is hidden until asked for');
});

test('UT_ProjectHistory_Picker_List (PH1, PH2): the list shows each folder, when it was last used, and which are open now', () => {
  const o = open('list', THREE);
  o.p.ctx.toggleHistory();
  const run = o.p.runs.find(r => /reopen-tabs\.js"\s+history-list/.test(r.cmd));
  assert.ok(run, JSON.stringify(o.p.runs));
  assert.strictEqual(run.style, 0, 'no window');
  assert.strictEqual(run.wait, true, 'the picker waits for the list');
  assert.strictEqual(o.p.el('history-panel').style.display, '', 'shown');
  const html = o.p.el('history-list').innerHTML;
  for (const f of o.folders) assert.ok(html.indexOf(f) >= 0, f);
  assert.ok(html.indexOf('alpha') < html.indexOf('beta') && html.indexOf('beta') < html.indexOf('gamma'), 'in the order given (newest first)');
  assert.match(html, /open now/i);
  assert.strictEqual((html.match(/disabled/g) || []).length, 1, 'only the open one cannot be ticked');
  assert.match(html, /today|ago|\d/, 'when it was last used');
  o.p.ctx.toggleHistory();
  assert.strictEqual(o.p.el('history-panel').style.display, 'none', 'the button again hides it');
});

test('UT_ProjectHistory_Picker_Open (PH3, PH4): tick, the button counts them, and opening hands them over', () => {
  const o = open('open', THREE);
  o.p.ctx.toggleHistory();
  o.p.ctx.openHistory();
  assert.match(o.p.error(), /Tick the projects to open/);
  assert.strictEqual(o.read('kivun-open-history.json'), null, 'nothing handed over');
  assert.strictEqual(o.p.state.closed, false);
  o.p.ctx.onHistoryTick(0);
  o.p.ctx.onHistoryTick(1);   // open now: stays unticked (PH2)
  o.p.ctx.onHistoryTick(2);
  assert.strictEqual(o.p.el('history-open').innerText, 'Open 2 projects');
  o.p.ctx.onHistoryTick(2);
  assert.strictEqual(o.p.el('history-open').innerText, 'Open 1 project');
  o.p.ctx.onHistoryTick(2);
  o.p.ctx.openHistory();
  assert.deepStrictEqual(JSON.parse(o.read('kivun-open-history.json')).folders, [o.folders[0], o.folders[2]]);
  const run = o.p.runs.find(r => /reopen-tabs\.js"\s+open-history/.test(r.cmd));
  assert.ok(run, JSON.stringify(o.p.runs));
  assert.strictEqual(run.style, 0, 'no window');
  assert.strictEqual(o.p.state.closed, true, 'the picker closes once the opening started');
});

test('UT_ProjectHistory_Picker_Unreadable (PH6): a list that cannot be read says so; the picker keeps working', () => {
  const o = open('unreadable', '{ broken');
  o.p.ctx.toggleHistory();
  assert.match(o.p.el('history-list').innerHTML, /could not be read/i);
  o.p.ctx.openHistory();
  assert.match(o.p.error(), /Tick the projects to open/);
  assert.strictEqual(o.p.state.closed, false);
});

test('UT_ProjectHistory_Picker_Empty (PH1): no folders yet says so', () => {
  const o = open('empty', JSON.stringify({ projects: [] }));
  o.p.ctx.toggleHistory();
  assert.match(o.p.el('history-list').innerHTML, /no projects yet/i);
});
