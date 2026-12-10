// Claude opens on "Continue last" (docs/REQUIREMENTS-conversation-default.md, CD1-CD4).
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

function sandbox(name, profiles, active, opts) {
  opts = opts || {};
  const root = path.join(ROOT, 'convdef', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const d = { root, kivun: path.join(root, 'LAD', 'LaunchpadAI'), user: path.join(root, 'User'), work: path.join(root, 'work') };
  for (const k of ['kivun', 'user', 'work']) fs.mkdirSync(d[k], { recursive: true });
  fs.writeFileSync(path.join(d.kivun, 'config.txt'), opts.config || CONFIG);
  fs.writeFileSync(path.join(d.kivun, 'claudecode-launchpad.bat'), '@rem stand-in\r\n');
  fs.writeFileSync(path.join(d.kivun, 'profiles.json'), JSON.stringify({ version: 1, active: active || profiles[0].name, profiles }, null, 2));
  fs.mkdirSync(path.join(d.user, '.local', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(d.user, '.local', 'bin', 'claude.exe'), '');
  if (opts.codex) fs.writeFileSync(path.join(d.kivun, 'kivun-codex-path.txt'), '{}');
  d.env = { USERPROFILE: d.user, LOCALAPPDATA: path.join(root, 'LAD'), PATH: 'C:\\Windows\\System32' };
  return d;
}
function open(d) { const p = openPicker({ hta: HTA, helpers: HELPERS, kivunDir: d.kivun, env: d.env }); p.ctx.init(); return p; }
const read = (d, n) => { const f = path.join(d.kivun, n); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null; };
const checked = (p, name) => { const r = p.radios(name).find(x => x.checked); return r ? r.value : null; };

test('UT_ConversationDefault_Opens (CD1): every Claude profile opens on Continue last, also after a switch', () => {
  const list = [prof('Default'), prof('Fresh', { conv: '' }), prof('Hist', { conv: '--resume' })];
  for (const active of ['Default', 'Fresh', 'Hist']) {
    const p = open(sandbox('open-' + active, list, active));
    assert.strictEqual(checked(p, 'flag-conv'), '--continue', active);
  }
  const p = open(sandbox('switch', list, 'Default'));
  p.setRadio('flag-conv', '');
  p.ctx.switchToProfile('Hist');
  assert.strictEqual(checked(p, 'flag-conv'), '--continue', 'after switching');
});

test('UT_ConversationDefault_OneLaunch (CD2): --continue goes in the one-launch file, never in config.txt', () => {
  const d = sandbox('launch', [prof('Default')]);
  const p = open(d);
  p.el('path').value = d.work;
  p.ctx.ok();
  assert.strictEqual(p.error(), '');
  assert.match(read(d, 'kivun-claude-flags.txt'), /(^|\s)--continue(\s|$)/);
  assert.doesNotMatch(/^CLAUDE_FLAGS=(.*)$/m.exec(read(d, 'config.txt'))[1], /--continue/);
});

test('UT_ConversationDefault_ConfigRead (CD1): a first run from config.txt also opens on Continue last', () => {
  const d = sandbox('migrate', [prof('Default')], 'Default', { config: CONFIG.replace('CLAUDE_FLAGS=', 'CLAUDE_FLAGS=--model sonnet') });
  fs.rmSync(path.join(d.kivun, 'profiles.json'));
  const p = open(d);
  assert.strictEqual(checked(p, 'flag-conv'), '--continue');
});

test('UT_ConversationDefault_OtherAgents (CD4): Codex keeps the conversation choice saved for it', () => {
  const d = sandbox('codex', [prof('Default', { agent: 'codex', codex: { model: '', conv: 'fresh', customFlags: '', startupCmds: '' } })], 'Default', { codex: true });
  const p = open(d);
  assert.strictEqual(p.ctx.currentAgent, 'codex');
  assert.strictEqual(checked(p, 'flag-conv'), '', 'Start fresh, as saved for Codex');
});
