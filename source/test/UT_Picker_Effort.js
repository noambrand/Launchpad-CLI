// The Effort row in "Claude model and conversation" (docs/REQUIREMENTS-effort.md, EF1-EF8).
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
const LEVELS = ['low', 'medium', 'high', 'xhigh', 'max'];

function sandbox(name, opts) {
  opts = opts || {};
  const root = path.join(ROOT, 'effort', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const d = { root, kivun: path.join(root, 'LAD', 'LaunchpadAI'), user: path.join(root, 'User'), work: path.join(root, 'work') };
  for (const k of ['kivun', 'user', 'work']) fs.mkdirSync(d[k], { recursive: true });
  fs.writeFileSync(path.join(d.kivun, 'config.txt'), opts.config || CONFIG);
  fs.writeFileSync(path.join(d.kivun, 'claudecode-launchpad.bat'), '@rem stand-in\r\n');
  if (opts.profiles !== null) fs.writeFileSync(path.join(d.kivun, 'profiles.json'), opts.profiles || PROFILES([prof('Default')]));
  fs.mkdirSync(path.join(d.user, '.local', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(d.user, '.local', 'bin', 'claude.exe'), '');
  if (opts.codex) fs.writeFileSync(path.join(d.kivun, 'kivun-codex-path.txt'), '{}');
  d.env = { USERPROFILE: d.user, LOCALAPPDATA: path.join(root, 'LAD'), PATH: 'C:\\Windows\\System32' };
  return d;
}
function open(d) { const p = openPicker({ hta: HTA, helpers: HELPERS, kivunDir: d.kivun, env: d.env }); p.ctx.init(); return p; }
const read = (d, n) => { const f = path.join(d.kivun, n); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null; };
const claudeFlags = d => /^CLAUDE_FLAGS=(.*)$/m.exec(read(d, 'config.txt'))[1];
const profiles = d => JSON.parse(read(d, 'profiles.json')).profiles;
const checked = (p, name) => { const r = p.radios(name).find(x => x.checked); return r ? r.value : null; };
function pick(p, level) { p.setRadio('flag-effort', level); p.ctx.updateFlagPreview(); }
function launch(d, p) { p.el('path').value = d.work; p.ctx.ok(); assert.strictEqual(p.error(), ''); }

test('UT_Effort_Row (EF1): six choices in order, Default last and picked, under Mode and above Conversation', () => {
  const p = open(sandbox('row'));
  assert.deepStrictEqual(p.radios('flag-effort').map(r => r.value), [...LEVELS, '']);
  assert.strictEqual(checked(p, 'flag-effort'), '');
  const html = fs.readFileSync(HTA, 'utf8');
  const at = html.indexOf('name="flag-effort"');
  assert.ok(at > html.indexOf('name="flag-mode"') && at < html.indexOf('name="flag-conv"'), 'under Mode, above Conversation');
  const body = html.slice(html.indexOf('<body'));
  const labels = ['Low (fastest)', 'Medium', 'High', 'Extra high', 'Max (most thorough)', 'Default'];
  let last = body.indexOf('name="flag-effort"') - 1;
  for (const l of labels) { const i = body.indexOf(l, last + 1); assert.ok(i > last, l + ' in order'); last = i; }
  assert.ok(p.el('effort-lbl') && p.el('claude-effort'), 'the row');
  assert.ok(!body.slice(at - html.indexOf('<body')).split('name="flag-conv"')[0].includes('Let Claude decide'), 'Default is not called "Let Claude decide"');
  assert.match(html.slice(at, html.indexOf('name="flag-conv"')).replace(/<[^>]+>/g, ''), /Default is the level you saved with \/effort/, 'the help says what Default uses');
});

test('UT_Effort_FlagEach (EF2, EF5): each level after the model and the mode, in the preview, the launch and config.txt', () => {
  for (const level of LEVELS) {
    const d = sandbox('flag-' + level);
    const p = open(d);
    pick(p, level);
    assert.strictEqual(p.el('flag-effective').innerText, '--model opus --permission-mode auto --effort ' + level, level + ' preview');
    launch(d, p);
    assert.strictEqual(claudeFlags(d), '--model opus --permission-mode auto --effort ' + level, level + ' in config.txt');
    assert.strictEqual(read(d, 'kivun-claude-flags.txt'), null, level + ': no one-launch file');
  }
});

test('UT_Effort_Default (EF2, EF5): no effort flag anywhere', () => {
  const d = sandbox('decide');
  const p = open(d);
  pick(p, 'high');
  pick(p, '');
  assert.doesNotMatch(p.el('flag-effective').innerText, /--effort/);
  launch(d, p);
  assert.strictEqual(claudeFlags(d), '--model opus --permission-mode auto');
  assert.doesNotMatch(read(d, 'profiles.json'), /"effort"/);
});

test('UT_Effort_Order (EF2): model, mode, effort, conversation, custom, as the rows read; the conversation stays one-launch', () => {
  const d = sandbox('order');
  const p = open(d);
  p.setRadio('flag-model', 'sonnet');
  p.setRadio('flag-conv', '--continue');
  p.setRadio('flag-mode', 'plan');
  p.el('flag-custom').value = '--verbose';
  pick(p, 'xhigh');
  assert.strictEqual(p.el('flag-effective').innerText, '--model sonnet --permission-mode plan --effort xhigh --continue --verbose');
  launch(d, p);
  assert.strictEqual(claudeFlags(d), '--model sonnet --permission-mode plan --effort xhigh --verbose');
  assert.strictEqual(read(d, 'kivun-claude-flags.txt'), '--continue');
});

test('UT_Effort_NoModel (EF2): with Let Claude decide on the model, the mode then the effort', () => {
  const d = sandbox('nomodel');
  const p = open(d);
  p.setRadio('flag-model', '');
  pick(p, 'low');
  assert.strictEqual(p.el('flag-effective').innerText, '--permission-mode auto --effort low');
});

test('UT_Effort_CustomWins (EF3): an effort typed in Custom is the only one Claude gets', () => {
  const d = sandbox('custom');
  const p = open(d);
  pick(p, 'max');
  p.el('flag-custom').value = '--effort low';
  p.ctx.updateFlagPreview();
  assert.strictEqual(p.el('flag-effective').innerText, '--model opus --permission-mode auto --effort low');
  launch(d, p);
  const all = claudeFlags(d) + ' ' + (read(d, 'kivun-claude-flags.txt') || '');
  assert.strictEqual((all.match(/--effort/g) || []).length, 1, all);
});

test('UT_Effort_DefaultProfile (EF4): the Default profile opens on the Default level after any launch and keeps no effort', () => {
  const d = sandbox('default');
  const p = open(d);
  pick(p, 'max');
  launch(d, p);
  assert.ok(!('effort' in profiles(d)[0]), 'no effort field in Default');
  assert.strictEqual(checked(open(d), 'flag-effort'), '');
});

test('UT_Effort_NamedRemembers (EF4): a named profile reopens on its level; Default adds no field', () => {
  for (const level of [...LEVELS, '']) {
    const d = sandbox('named-' + (level || 'decide'), { profiles: PROFILES([prof('Default'), prof('Work', { model: 'sonnet' })], 'Work') });
    const p = open(d);
    pick(p, level);
    launch(d, p);
    const work = profiles(d).find(x => x.name === 'Work');
    if (level) assert.strictEqual(work.effort, level, level + ' saved');
    else assert.deepStrictEqual(Object.keys(work).sort(), Object.keys(prof('Work')).sort(), 'Default: the old fields only');
    assert.strictEqual(checked(open(d), 'flag-effort'), level, (level || 'decide') + ' reopened');
  }
});

test('UT_Effort_OldQuickOption (EF6): --effort in a saved Custom text moves into the row; the quick option is gone', () => {
  const d = sandbox('old-chip', { profiles: PROFILES([prof('Default'), prof('Work', { customFlags: '--verbose --effort high' })], 'Work') });
  const p = open(d);
  assert.strictEqual(checked(p, 'flag-effort'), 'high');
  assert.strictEqual(p.el('flag-custom').value, '--verbose');
  assert.strictEqual(p.el('flag-effective').innerText, '--model opus --permission-mode auto --effort high --verbose');
  assert.ok(!p.el('chip-effort-high'), 'no "+ High effort" quick option');
  assert.ok(!fs.readFileSync(HTA, 'utf8').includes('+ High effort'), 'its label is gone too');
});

test('UT_Effort_ConfigNotInCustom (EF7): first run from config.txt keeps the effort flag out of the Custom box', () => {
  const d = sandbox('migrate', { profiles: null, config: CONFIG.replace('CLAUDE_FLAGS=', 'CLAUDE_FLAGS=--model sonnet --effort high --permission-mode plan --verbose') });
  const p = open(d);
  assert.strictEqual(p.el('flag-custom').value, '--verbose');
  assert.doesNotMatch(p.el('flag-effective').innerText, /--effort/);
  assert.strictEqual(checked(p, 'flag-effort'), '', 'the Default profile opens on the Default level');
});

test('UT_Effort_ClaudeOnly (EF1, EF8): hidden for Codex, and a Codex launch gets no Claude effort flag', () => {
  const d = sandbox('codex', { codex: true, profiles: PROFILES([prof('Default', { agent: 'codex', codex: { model: '', conv: 'fresh', customFlags: '', startupCmds: '' } })]) });
  const p = open(d);
  assert.strictEqual(p.ctx.currentAgent, 'codex');
  assert.strictEqual(p.el('claude-effort').style.display, 'none');
  assert.strictEqual(p.el('effort-lbl').style.display, 'none');
  pick(p, 'max');
  assert.doesNotMatch(p.el('flag-effective').innerText, /--effort/);
  p.ctx.onAgentChange('claude');
  assert.notStrictEqual(p.el('claude-effort').style.display, 'none', 'shown again for Claude');
});
