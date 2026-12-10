// The Mode row in "Claude model and conversation" (docs/REQUIREMENTS-permission-mode.md, PM1-PM7).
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

const FLAG = { auto: '--permission-mode auto', manual: '--permission-mode default', plan: '--permission-mode plan',
  acceptEdits: '--permission-mode acceptEdits', bypass: '--dangerously-skip-permissions' };

function sandbox(name, opts) {
  opts = opts || {};
  const root = path.join(ROOT, 'pmode', name);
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
function pick(p, mode) { p.setRadio('flag-mode', mode); p.ctx.updateFlagPreview(); }
function launch(d, p) { p.el('path').value = d.work; p.ctx.ok(); assert.strictEqual(p.error(), ''); }
// 3.12.0: the Effort row opens on Extra high and the Conversation row on Continue last (REQUIREMENTS-effort.md EF2, EF4;
// REQUIREMENTS-conversation-default.md CD1). Tests here that are not about the conversation pick Start fresh first.
const EFFORT = '--effort xhigh';
function fresh(p) { p.setRadio('flag-conv', ''); p.ctx.updateFlagPreview(); }

test('UT_PermissionMode_Row (PM1): five choices in order with Claude Code\'s names, Auto picked, right under Model', () => {
  const p = open(sandbox('row'));
  assert.deepStrictEqual(p.radios('flag-mode').map(r => r.value), ['auto', 'manual', 'plan', 'acceptEdits', 'bypass']);
  assert.strictEqual(checked(p, 'flag-mode'), 'auto');
  const html = fs.readFileSync(HTA, 'utf8');
  const adv = html.indexOf('<div id="advanced-body"');
  const at = html.indexOf('name="flag-mode"');
  assert.ok(at > html.indexOf('name="flag-model"') && at < html.indexOf('name="flag-effort"') && at < html.indexOf('name="flag-conv"') && at < adv,
    'under Model, above Effort, Conversation and Advanced options');
  const body = html.slice(html.indexOf('<body'));
  const labels = ['Auto', 'Manual', 'Plan', 'Accept edits', 'Bypass permissions'];
  let last = -1;
  for (const l of labels) { const i = body.indexOf(l, last + 1); assert.ok(i > last, l + ' in order'); last = i; }
  assert.ok(p.el('mode-lbl') && p.el('claude-mode'), 'the row');
});

test('UT_PermissionMode_FlagEach (PM2, PM5): each choice\'s flag in the preview and the launch; one-launch file only for bypass', () => {
  for (const mode of Object.keys(FLAG)) {
    const d = sandbox('flag-' + mode);
    const p = open(d);
    fresh(p);
    pick(p, mode);
    // Bypass goes in the one-launch file, which comes after config.txt's flags: the effort shows first then (PM5).
    assert.strictEqual(p.el('flag-effective').innerText, mode === 'bypass' ? '--model opus ' + EFFORT + ' ' + FLAG[mode] : '--model opus ' + FLAG[mode] + ' ' + EFFORT, mode + ' preview');
    launch(d, p);
    if (mode === 'bypass') {
      assert.strictEqual(claudeFlags(d), '--model opus ' + EFFORT, 'bypass never in config.txt, and no other mode with it');
      assert.strictEqual(read(d, 'kivun-claude-flags.txt'), '--dangerously-skip-permissions');
    } else {
      assert.strictEqual(claudeFlags(d), '--model opus ' + FLAG[mode] + ' ' + EFFORT, mode + ' in config.txt');
      assert.strictEqual(read(d, 'kivun-claude-flags.txt'), null, mode + ': no one-launch file');
    }
  }
});

test('UT_PermissionMode_Order (PM2, PM5): model, mode, conversation, custom; the conversation stays one-launch', () => {
  const d = sandbox('order');
  const p = open(d);
  p.setRadio('flag-model', 'sonnet');
  p.setRadio('flag-conv', '--continue');
  p.el('flag-custom').value = '--verbose';
  pick(p, 'plan');
  assert.strictEqual(p.el('flag-effective').innerText, '--model sonnet --permission-mode plan ' + EFFORT + ' --continue --verbose');
  launch(d, p);
  assert.strictEqual(claudeFlags(d), '--model sonnet --permission-mode plan ' + EFFORT + ' --verbose');
  assert.strictEqual(read(d, 'kivun-claude-flags.txt'), '--continue');
});

test('UT_PermissionMode_BypassWithConversation (PM5): the one-launch file holds the bypass flag, then the conversation', () => {
  const d = sandbox('bypass-conv');
  const p = open(d);
  p.setRadio('flag-conv', '--resume');
  pick(p, 'bypass');
  assert.strictEqual(p.el('flag-effective').innerText, '--model opus ' + EFFORT + ' --dangerously-skip-permissions --resume');
  launch(d, p);
  assert.strictEqual(read(d, 'kivun-claude-flags.txt'), '--dangerously-skip-permissions --resume');
  assert.doesNotMatch(read(d, 'config.txt'), /dangerously|permission-mode/);
});

test('UT_PermissionMode_Warning (PM1): the red line shows only while Bypass permissions is picked', () => {
  const p = open(sandbox('warning'));
  assert.strictEqual(p.el('mode-warning').style.display, 'none', 'hidden on Auto');
  pick(p, 'bypass');
  assert.notStrictEqual(p.el('mode-warning').style.display, 'none', 'shown on bypass');
  assert.ok(p.el('mode-warning').innerText.trim().length > 20, 'it says what the mode does');
  pick(p, 'plan');
  assert.strictEqual(p.el('mode-warning').style.display, 'none', 'hidden again');
});

test('UT_PermissionMode_CustomWins (PM3): a mode typed in Custom is the only one Claude gets', () => {
  for (const typed of ['--permission-mode plan', '--dangerously-skip-permissions']) {
    const d = sandbox('custom-' + typed.length);
    const p = open(d);
    fresh(p);
    pick(p, 'acceptEdits');
    p.el('flag-custom').value = typed;
    p.ctx.updateFlagPreview();
    assert.strictEqual(p.el('flag-effective').innerText, '--model opus ' + EFFORT + ' ' + typed, typed);
    launch(d, p);
    const all = claudeFlags(d) + ' ' + (read(d, 'kivun-claude-flags.txt') || '');
    assert.strictEqual((all.match(/--permission-mode|--dangerously-skip-permissions/g) || []).length, 1, all);
  }
});

test('UT_PermissionMode_DefaultOpensOnAuto (PM4): the Default profile opens on Auto after any launch and keeps no mode', () => {
  for (const mode of ['plan', 'bypass']) {
    const d = sandbox('default-' + mode);
    const p = open(d);
    pick(p, mode);
    launch(d, p);
    assert.ok(!('mode' in profiles(d)[0]), mode + ': no mode field in Default');
    assert.strictEqual(checked(open(d), 'flag-mode'), 'auto', mode);
  }
});

test('UT_PermissionMode_NamedRemembers (PM4): a named profile reopens on its mode; Auto adds no field; bypass is not kept', () => {
  const cases = [['plan', 'plan', 'plan'], ['manual', 'manual', 'manual'], ['acceptEdits', 'acceptEdits', 'acceptEdits'], ['auto', 'auto', undefined], ['bypass', 'auto', undefined]];
  for (const [mode, reopened, saved] of cases) {
    const d = sandbox('named-' + mode, { profiles: PROFILES([prof('Default'), prof('Work', { model: 'sonnet' })], 'Work') });
    const p = open(d);
    pick(p, mode);
    launch(d, p);
    const work = profiles(d).find(x => x.name === 'Work');
    assert.strictEqual(work.mode, saved, mode + ' saved');
    if (saved === undefined) assert.deepStrictEqual(Object.keys(work).sort(), Object.keys(prof('Work')).sort(), mode + ': the v3.2.2 fields only');
    assert.strictEqual(checked(open(d), 'flag-mode'), reopened, mode + ' reopened');
  }
});

test('UT_PermissionMode_OldQuickOption (PM6): --permission-mode in a saved Custom text moves into the row; the quick option is gone', () => {
  const d = sandbox('old-chip', { profiles: PROFILES([prof('Default'), prof('Work', { customFlags: '--verbose --permission-mode acceptEdits' })], 'Work') });
  const p = open(d);
  assert.strictEqual(checked(p, 'flag-mode'), 'acceptEdits');
  assert.strictEqual(p.el('flag-custom').value, '--verbose');
  assert.strictEqual(p.el('flag-effective').innerText, '--model opus --permission-mode acceptEdits ' + EFFORT + ' --continue --verbose');
  assert.ok(!p.el('chip-acceptedits'), 'no "+ Auto-accept file edits" quick option');
});

test('UT_PermissionMode_ConfigNotInCustom (PM7): first run from config.txt keeps the mode flag out of the Custom box', () => {
  const d = sandbox('migrate', { profiles: null, config: CONFIG.replace('CLAUDE_FLAGS=', 'CLAUDE_FLAGS=--model sonnet --permission-mode plan --verbose') });
  const p = open(d);
  assert.strictEqual(p.el('flag-custom').value, '--verbose');
  assert.doesNotMatch(p.el('flag-effective').innerText, /permission-mode plan/);
  assert.strictEqual(checked(p, 'flag-mode'), 'auto', 'Default opens on Auto');
});

test('UT_PermissionMode_ClaudeOnly (PM1): hidden for Codex, and a Codex launch gets no Claude mode flag', () => {
  const d = sandbox('codex', { codex: true, profiles: PROFILES([prof('Default', { agent: 'codex', codex: { model: '', conv: 'fresh', customFlags: '', startupCmds: '' } })]) });
  const p = open(d);
  assert.strictEqual(p.ctx.currentAgent, 'codex');
  assert.strictEqual(p.el('claude-mode').style.display, 'none');
  assert.strictEqual(p.el('mode-lbl').style.display, 'none');
  assert.doesNotMatch(p.el('flag-effective').innerText, /permission-mode|dangerously/);
  p.ctx.onAgentChange('claude');
  assert.notStrictEqual(p.el('claude-mode').style.display, 'none', 'shown again for Claude');
});
