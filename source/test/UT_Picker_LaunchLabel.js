// The picker's launch button names the AI it will start, and the title of section 3 agrees (docs/REQUIREMENTS-picker-order.md,
// PO1, PO12; Noam approved the picture 2026-12-27). Before: "Launch ClaudeCode CLI" (2026-11-05).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { openPicker } = require('./picker-sim');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');

function open(name, profile) {
  const root = path.join(ROOT, 'pl', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const kivun = path.join(root, 'LAD', 'LaunchpadAI'), user = path.join(root, 'User');
  fs.mkdirSync(kivun, { recursive: true });
  fs.mkdirSync(path.join(user, '.local', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(user, '.local', 'bin', 'claude.exe'), '');
  fs.writeFileSync(path.join(kivun, 'config.txt'), 'RESPONSE_LANGUAGE=english\r\nTERMINAL_COLOR=kivun\r\nCLAUDE_FLAGS=\r\n');
  fs.writeFileSync(path.join(kivun, 'claudecode-launchpad.bat'), '@rem stand-in\r\n');
  fs.writeFileSync(path.join(kivun, 'kivun-codex-path.txt'), '{}');
  fs.writeFileSync(path.join(kivun, 'profiles.json'), JSON.stringify({ version: 1, active: 'Default', profiles: [Object.assign(
    { name: 'Default', folder: '', model: 'opus', conv: '', customFlags: '', startupCmds: '', envVars: '' }, profile)] }));
  const p = openPicker({ hta: path.join(SOURCE, 'folder-picker.hta'), helpers: path.join(SOURCE, 'agent-helpers.js'), kivunDir: kivun,
    env: { USERPROFILE: user, LOCALAPPDATA: path.join(root, 'LAD'), PATH: 'C:\\Windows\\System32' } });
  p.ctx.init();
  return p;
}
const shown = p => [p.el('launch-btn').innerText, p.el('flags-title').innerText];
const CLAUDE = ['Launch Claude Code', 'Choose how Claude works'], CODEX = ['Launch Codex', 'Choose how Codex works'];

test('UT_Picker_LaunchLabel: each agent has its own wording, and switching back restores it', () => {
  const p = open('switch');
  assert.deepStrictEqual(shown(p), CLAUDE);
  p.ctx.onAgentChange('codex');
  assert.deepStrictEqual(shown(p), CODEX);
  p.ctx.onAgentChange('claude');
  assert.deepStrictEqual(shown(p), CLAUDE);
});

test('UT_Picker_LaunchLabel: a profile saved on Codex opens already saying Codex', () => {
  assert.deepStrictEqual(shown(open('saved', { agent: 'codex', codex: { model: '', conv: 'fresh', customFlags: '', startupCmds: '' } })), CODEX);
});

test('UT_Picker_LaunchLabel: the old wordings are gone from the page', () => {
  const page = fs.readFileSync(path.join(SOURCE, 'folder-picker.hta'), 'utf8').replace(/<[^>]+>/g, '');
  for (const old of ['Launch ClaudeCode Launchpad CLI', 'Launch ClaudeCode CLI', 'then click']) assert.ok(!page.includes(old), old);
});
