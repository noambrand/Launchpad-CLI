// The Effort row opens on the person's own level (docs/REQUIREMENTS-effort.md, EF4, EF6, EF9).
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
const PROFILES = (list, active) => JSON.stringify({ version: 1, active: active || list[0].name, profiles: list }, null, 2);
const perModel = o => { const m = {}; for (const k of Object.keys(o)) m[k] = { effortLevel: o[k] }; return { modelSettings: m }; };

// settings: what Claude Code's own settings.json holds (an object, or the raw text); configDir: in CLAUDE_CONFIG_DIR.
function sandbox(name, opts) {
  opts = opts || {};
  const root = path.join(ROOT, 'effort-own', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const d = { root, kivun: path.join(root, 'LAD', 'LaunchpadAI'), user: path.join(root, 'User'), work: path.join(root, 'work') };
  for (const k of ['kivun', 'user', 'work']) fs.mkdirSync(d[k], { recursive: true });
  fs.writeFileSync(path.join(d.kivun, 'config.txt'), CONFIG);
  fs.writeFileSync(path.join(d.kivun, 'claudecode-launchpad.bat'), '@rem stand-in\r\n');
  fs.writeFileSync(path.join(d.kivun, 'profiles.json'), opts.profiles || PROFILES([prof('Default')]));
  fs.mkdirSync(path.join(d.user, '.local', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(d.user, '.local', 'bin', 'claude.exe'), '');
  d.env = { USERPROFILE: d.user, LOCALAPPDATA: path.join(root, 'LAD'), PATH: 'C:\\Windows\\System32' };
  if (opts.configDir) { d.env.CLAUDE_CONFIG_DIR = path.join(root, 'claude-config'); fs.mkdirSync(d.env.CLAUDE_CONFIG_DIR); }
  d.settings = path.join(opts.configDir ? d.env.CLAUDE_CONFIG_DIR : path.join(d.user, '.claude'), 'settings.json');
  if (opts.settings !== undefined) setSettings(d, opts.settings);
  return d;
}
function setSettings(d, s) {
  fs.mkdirSync(path.dirname(d.settings), { recursive: true });
  fs.writeFileSync(d.settings, typeof s === 'string' ? s : JSON.stringify(s, null, 2));
}
function open(d) { const p = openPicker({ hta: HTA, helpers: HELPERS, kivunDir: d.kivun, env: d.env }); p.ctx.init(); return p; }
const level = p => { const r = p.radios('flag-effort').find(x => x.checked); return r ? r.value : null; };
const profile = (d, name) => JSON.parse(fs.readFileSync(path.join(d.kivun, 'profiles.json'), 'utf8')).profiles.find(x => x.name === (name || 'Default'));
const sent = d => /--effort (\S+)/.exec(/^CLAUDE_FLAGS=(.*)$/m.exec(fs.readFileSync(path.join(d.kivun, 'config.txt'), 'utf8'))[1])[1];
function pick(p, l) { p.setRadio('flag-effort', l); p.ctx.updateFlagPreview(); }
function launch(d, p) { p.el('path').value = d.work; p.ctx.ok(); assert.strictEqual(p.error(), ''); }

test('UT_EffortOwn_SavedInClaude (EF4, EF9): /effort medium saved in Claude Code opens and launches on Medium, not Extra high', () => {
  const d = sandbox('saved', { settings: perModel({ 'claude-opus-5-5': 'medium' }) });
  const before = fs.readFileSync(d.settings, 'utf8');
  const p = open(d);
  assert.strictEqual(level(p), 'medium');
  assert.match(p.el('flag-effective').innerText, /(^|\s)--effort medium(\s|$)/);
  launch(d, p);
  assert.strictEqual(sent(d), 'medium');
  assert.ok(!('effort' in profile(d)), 'the saved level adds no field');
  assert.strictEqual(fs.readFileSync(d.settings, 'utf8'), before, "Claude Code's settings are only read");
});

test('UT_EffortOwn_FollowsLaterEffort (EF4): a launch on the saved level follows a later /effort', () => {
  const d = sandbox('follows', { settings: perModel({ 'claude-opus-5-5': 'medium' }) });
  launch(d, open(d));
  setSettings(d, perModel({ 'claude-opus-5-5': 'low' }));
  assert.strictEqual(level(open(d)), 'low');
});

test('UT_EffortOwn_PerModel (EF9): the level of the profile\'s model, from its newest entry that has one', () => {
  const settings = perModel({ 'claude-opus-4-8': 'low', 'claude-opus-5-5': 'high', 'claude-opus-5': 'low', 'claude-sonnet-5-5': 'medium' });
  settings.modelSettings['claude-opus-5-10'] = {};   // newest, with no level
  settings.effortLevel = 'low';
  const list = [prof('Default'), prof('Son', { model: 'sonnet' }), prof('Hai', { model: 'haiku' }), prof('Auto', { model: '' })];
  const at = active => level(open(sandbox('model-' + active, { settings, profiles: PROFILES(list, active) })));
  assert.strictEqual(at('Default'), 'high', 'Opus');
  assert.strictEqual(at('Son'), 'medium', 'Sonnet');
  assert.strictEqual(at('Hai'), 'low', "Haiku has no entry: the file's own level");
});

test('UT_EffortOwn_FileLevel (EF9): with no level per model, the file\'s own effortLevel', () => {
  assert.strictEqual(level(open(sandbox('file', { settings: { effortLevel: 'medium' } }))), 'medium');
});

test('UT_EffortOwn_NoSavedLevel (EF4, EF9): no file, a broken file or another value opens on Extra high', () => {
  const cases = { none: undefined, empty: '', broken: '{ "effortLevel": "medium"', nolevel: {}, max: { effortLevel: 'max' }, word: { effortLevel: 'ultracode' },
    number: { effortLevel: 2 }, proto: { effortLevel: 'constructor' }, list: '[]', nul: 'null', badmodels: { modelSettings: null }, badentry: { modelSettings: { 'claude-opus-5-5': null } } };
  for (const k of Object.keys(cases)) assert.strictEqual(level(open(sandbox('none-' + k, { settings: cases[k] }))), 'xhigh', k);
});

test('UT_EffortOwn_ConfigDir (EF9): the settings in CLAUDE_CONFIG_DIR', () => {
  assert.strictEqual(level(open(sandbox('configdir', { configDir: true, settings: perModel({ 'claude-opus-5-5': 'medium' }) }))), 'medium');
});

test('UT_EffortOwn_PickKept (EF4): a level picked in the row stays, in the Default profile and in a named one', () => {
  for (const name of ['Default', 'Work']) for (const saved of [null, 'medium']) for (const l of ['low', 'medium', 'high', 'xhigh', 'max']) {
    const list = [prof('Default'), prof('Work')];
    const d = sandbox(['pick', name, saved, l].join('-'), { profiles: PROFILES(list, name), settings: saved ? perModel({ 'claude-opus-5-5': saved }) : undefined });
    const p = open(d);
    pick(p, l);
    launch(d, p);
    const what = name + ', saved ' + saved + ', picked ' + l;
    assert.strictEqual(sent(d), l, what);
    if (l === (saved || 'xhigh')) assert.ok(!('effort' in profile(d, name)), what + ': no field');
    else assert.strictEqual(profile(d, name).effort, l, what);
    assert.strictEqual(level(open(d)), l, what + ': reopened');
  }
});

test('UT_EffortOwn_PickBeatsSaved (EF4): the level picked in Launchpad wins over a later /effort; picking the saved one lets go', () => {
  const d = sandbox('beats', { settings: perModel({ 'claude-opus-5-5': 'medium' }) });
  let p = open(d); pick(p, 'high'); launch(d, p);
  setSettings(d, perModel({ 'claude-opus-5-5': 'low' }));
  p = open(d);
  assert.strictEqual(level(p), 'high');
  pick(p, 'low'); launch(d, p);
  assert.ok(!('effort' in profile(d)));
});

test('UT_EffortOwn_OldCustomText (EF4, EF6): --effort medium in the Default profile\'s Custom text is still there at the second opening', () => {
  const d = sandbox('custom', { profiles: PROFILES([prof('Default', { customFlags: '--verbose --effort medium' })]) });
  const p = open(d);
  assert.strictEqual(level(p), 'medium');
  launch(d, p);
  assert.strictEqual(level(open(d)), 'medium');
});
