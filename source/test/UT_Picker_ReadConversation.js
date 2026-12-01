// The picker's "Read last conversation" button (docs/REQUIREMENTS-conversation-page.md, CP9).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { openPicker } = require('./picker-sim');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');

function open(name) {
  const root = path.join(ROOT, 'prc', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const kivun = path.join(root, 'LAD', 'LaunchpadAI'), user = path.join(root, 'User'), work = path.join(root, 'My Work');
  fs.mkdirSync(kivun, { recursive: true });
  fs.mkdirSync(work, { recursive: true });
  fs.mkdirSync(path.join(user, '.local', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(user, '.local', 'bin', 'claude.exe'), '');
  fs.writeFileSync(path.join(kivun, 'config.txt'), 'RESPONSE_LANGUAGE=english\r\nTERMINAL_COLOR=kivun\r\nCLAUDE_FLAGS=\r\n');
  fs.writeFileSync(path.join(kivun, 'claudecode-launchpad.bat'), '@rem stand-in\r\n');
  fs.writeFileSync(path.join(kivun, 'conversation-page.js'), '// stand-in\n');
  fs.writeFileSync(path.join(kivun, 'kivun-codex-path.txt'), '{}');
  fs.writeFileSync(path.join(kivun, 'profiles.json'), JSON.stringify({ version: 1, active: 'Default', profiles: [
    { name: 'Default', folder: '', model: 'opus', conv: '', customFlags: '', startupCmds: '', envVars: '' }] }));
  const p = openPicker({ hta: path.join(SOURCE, 'folder-picker.hta'), helpers: path.join(SOURCE, 'agent-helpers.js'), kivunDir: kivun,
    env: { USERPROFILE: user, LOCALAPPDATA: path.join(root, 'LAD'), PATH: 'C:\\Windows\\System32' } });
  p.ctx.init();
  return { p, kivun, work };
}
const pageRuns = p => p.runs.filter(r => /conversation-page\.js/.test(r.cmd));
const err = p => p.el('err').innerText;

test('UT_Picker_ReadConversation_RunsHidden: the button runs the page script hidden for the folder in the box', () => {
  const { p, kivun, work } = open('runs');
  p.el('path').value = '  "' + work + '\\"  ';
  p.ctx.readConversation();
  const runs = pageRuns(p);
  assert.strictEqual(runs.length, 1, JSON.stringify(p.runs));
  assert.strictEqual(runs[0].style, 0);
  assert.strictEqual(runs[0].cmd, 'node "' + path.join(kivun, 'conversation-page.js') + '" "' + work + '"');
  assert.strictEqual(err(p), '');
});

test('UT_Picker_ReadConversation_NeverLaunches: the button neither launches the agent nor closes the picker', () => {
  const { p, work } = open('nolaunch');
  p.el('path').value = work;
  p.ctx.readConversation();
  assert.ok(!p.runs.some(r => /claudecode-launchpad\.bat/i.test(r.cmd)), JSON.stringify(p.runs));
  assert.strictEqual(p.state.closed, false);
  assert.ok(!p.ctx.window.__ccLaunched);
});

test('UT_Picker_ReadConversation_EmptyOrMissing: an empty box or a missing folder shows the usual error and runs nothing', () => {
  const { p, work } = open('bad');
  p.el('path').value = '   ';
  p.ctx.readConversation();
  assert.match(err(p), /Enter a folder path or click Browse/);
  p.el('path').value = path.join(work, 'not-there');
  p.ctx.readConversation();
  assert.match(err(p), /Folder does not exist/);
  assert.strictEqual(pageRuns(p).length, 0);
});

test('UT_Picker_ReadConversation_ClaudeOnly: with another agent chosen it says Claude Code only and runs nothing', () => {
  const { p, work } = open('agent');
  p.el('path').value = work;
  p.ctx.onAgentChange('codex');
  p.ctx.readConversation();
  assert.match(err(p), /Claude Code only/);
  assert.strictEqual(pageRuns(p).length, 0);
});

test('UT_Picker_ReadConversation_ButtonShown: the button sits in section 3 with the conversation choice, in both pages', () => {
  // CP9 (Noam, 2026-12-01): in section 2, next to Browse Folder Tree, it read as another way to pick a folder.
  for (const f of ['folder-picker.hta', 'folder-picker.html']) {
    const html = fs.readFileSync(path.join(SOURCE, f), 'utf8');
    const at = html.search(/<button[^>]*onclick="readConversation\(\)"[^>]*>Read the last one as a page<\/button>/);
    assert.ok(at > 0, f + ': no "Read the last one as a page" button');
    assert.ok(html.indexOf('id="flags-title"') < at && at < html.indexOf('id="advanced-toggle"'), f + ': not in section 3');
    assert.ok(html.lastIndexOf('value="--resume"', at) > html.indexOf('id="flags-title"'), f + ': not in the conversation row');
    assert.ok(html.indexOf('onclick="browseFolder()"') < html.indexOf('id="flags-title"'), f);
  }
});

test('UT_Picker_ReadConversation_ClaudeOnlyButton: the button shows with Claude Code and hides with another agent', () => {
  const { p } = open('row');
  assert.notStrictEqual(p.el('read-conv-btn').style.display, 'none');
  p.ctx.onAgentChange('codex');
  assert.strictEqual(p.el('read-conv-btn').style.display, 'none');
  p.ctx.onAgentChange('claude');
  assert.notStrictEqual(p.el('read-conv-btn').style.display, 'none');
});
