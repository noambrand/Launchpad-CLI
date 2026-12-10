// A saved project's folder changes only when the person saves it (docs/REQUIREMENTS-profile-folder.md, PF1-PF7).
// Runs the picker's real script in a sealed folder; nothing starts.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { openPicker } = require('./picker-sim');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');
const HTA = path.join(SOURCE, 'folder-picker.hta');
const HELPERS = path.join(SOURCE, 'agent-helpers.js');
const CONFIG = 'RESPONSE_LANGUAGE=english\r\nTERMINAL_COLOR=kivun\r\nCLAUDE_FLAGS=\r\nSTARTUP_CMD=\r\nAUTO_CONTINUE=false\r\n';
const prof = (name, extra) => Object.assign({ name, folder: '', model: 'opus', conv: '', customFlags: '', startupCmds: '', envVars: '' }, extra || {});

function sandbox(name, opts) {
  opts = opts || {};
  const root = path.join(ROOT, 'pfolder', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const d = { root, kivun: path.join(root, 'LAD', 'LaunchpadAI'), user: path.join(root, 'User'),
    a: path.join(root, 'ProjA'), b: path.join(root, 'ProjB'), other: path.join(root, 'Other') };
  for (const k of ['kivun', 'user', 'a', 'b', 'other']) fs.mkdirSync(d[k], { recursive: true });
  fs.writeFileSync(path.join(d.kivun, 'config.txt'), CONFIG);
  fs.writeFileSync(path.join(d.kivun, 'claudecode-launchpad.bat'), '@rem stand-in\r\n');
  const list = [prof('Default', { folder: d.a }), prof('Work', { folder: d.b })];
  fs.writeFileSync(path.join(d.kivun, 'profiles.json'), JSON.stringify({ version: 1, active: opts.active || 'Work', profiles: list }, null, 2));
  fs.mkdirSync(path.join(d.user, '.local', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(d.user, '.local', 'bin', 'claude.exe'), '');
  if (opts.codex) fs.writeFileSync(path.join(d.kivun, 'kivun-codex-path.txt'), '{}');
  d.env = { USERPROFILE: d.user, LOCALAPPDATA: path.join(root, 'LAD'), PATH: 'C:\\Windows\\System32' };
  return d;
}
function open(d) { const p = openPicker({ hta: HTA, helpers: HELPERS, kivunDir: d.kivun, env: d.env }); p.ctx.init(); return p; }
const read = (d, n) => { const f = path.join(d.kivun, n); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null; };
const saved = (d, name) => JSON.parse(read(d, 'profiles.json')).profiles.find(x => x.name === name);
const btnShown = p => p.el('save-folder-btn').style.display !== 'none';
function typePath(p, v) { p.el('path').value = v; p.ctx.updateFolderSaveButton(); }

test('UT_ProfileFolder_LaunchKeeps (PF1, PF3, PF7): a launch in another folder uses it, the profile keeps its own', () => {
  const d = sandbox('launch');
  const p = open(d);
  assert.strictEqual(p.el('path').value, d.b, 'Work opens on its folder');
  typePath(p, d.other);
  p.setRadio('flag-model', 'sonnet');
  p.ctx.ok();
  assert.strictEqual(p.error(), '');
  assert.ok(read(d, 'kivun-workdir.txt').includes(d.other), 'this launch opens the folder in the path box');
  assert.strictEqual(saved(d, 'Work').folder, d.b, 'the saved folder is unchanged');
  assert.strictEqual(saved(d, 'Work').model, 'sonnet', 'the rest of the profile is still kept on launch');
});

test('UT_ProfileFolder_BrowseKeeps (PF1): a folder picked with Browse Folder Tree is not saved by a launch', () => {
  const d = sandbox('browse');
  const p = open(d);
  p.state.browse = d.other;
  p.ctx.browseFolder();
  assert.strictEqual(p.el('path').value, d.other);
  assert.ok(btnShown(p), 'the Save folder button shows');
  p.ctx.ok();
  assert.strictEqual(saved(d, 'Work').folder, d.b);
});

test('UT_ProfileFolder_SwitchDrops (PF1, PF4): switching profiles neither saves nor keeps an unsaved folder', () => {
  const d = sandbox('switch');
  const p = open(d);
  typePath(p, d.other);
  p.ctx.switchToProfile('Default');
  assert.strictEqual(p.el('path').value, d.a, 'Default shows its own folder');
  p.ctx.switchToProfile('Work');
  assert.strictEqual(p.el('path').value, d.b, 'Work shows its saved folder again');
  assert.strictEqual(saved(d, 'Work').folder, d.b);
});

test('UT_ProfileFolder_AgentSwitchKeeps (PF1): changing the agent does not save the folder', () => {
  const d = sandbox('agent', { codex: true });
  const p = open(d);
  typePath(p, d.other);
  p.ctx.onAgentChange('codex');
  p.ctx.onAgentChange('claude');
  assert.strictEqual(saved(d, 'Work').folder, d.b);
});

test('UT_ProfileFolder_SaveButton (PF2): shows only while the path differs; saving stores the folder and only the folder', () => {
  const d = sandbox('save');
  const p = open(d);
  assert.ok(!btnShown(p), 'hidden when the path is the saved folder');
  for (const same of [d.b.toUpperCase(), '  ' + d.b + '  ', '"' + d.b + '"', d.b + '\\']) {
    typePath(p, same);
    assert.ok(!btnShown(p), JSON.stringify(same) + ' counts as the same folder');
  }
  typePath(p, d.other);
  assert.ok(btnShown(p), 'shown when the path differs');
  const before = saved(d, 'Work');
  p.setRadio('flag-model', 'haiku');
  p.ctx.saveFolderToProfile();
  const after = saved(d, 'Work');
  assert.strictEqual(after.folder, d.other, 'the folder is saved');
  assert.strictEqual(after.model, before.model, 'nothing else is saved by this button');
  assert.ok(!btnShown(p), 'hidden again');
  p.ctx.switchToProfile('Default');
  p.ctx.switchToProfile('Work');
  assert.strictEqual(p.el('path').value, d.other, 'the saved folder comes back');
});

test('UT_ProfileFolder_Default (PF5): the Default profile keeps its last launch folder; no Save folder button', () => {
  const d = sandbox('default', { active: 'Default' });
  const p = open(d);
  typePath(p, d.other);
  assert.ok(!btnShown(p), 'never shown for Default');
  p.ctx.ok();
  assert.strictEqual(saved(d, 'Default').folder, d.other);
});

test('UT_ProfileFolder_New (PF6): + New saves the folder in the path box into the new profile', () => {
  const d = sandbox('new');
  const p = open(d);
  typePath(p, d.other);
  p.state.prompt = 'Fresh';
  p.ctx.saveProfileAs();
  assert.strictEqual(saved(d, 'Fresh').folder, d.other);
  assert.strictEqual(saved(d, 'Work').folder, d.b, 'the profile it came from is unchanged');
  assert.ok(!btnShown(p), 'the new profile holds the shown folder');
});
