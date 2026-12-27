// What a first-time user and a user with saved projects see in the picker (docs/REQUIREMENTS-picker-order.md, PO5-PO12).
// Runs the picker's real script in a sealed folder; nothing starts.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { openPicker } = require('./picker-sim');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');
const HTA = path.join(SOURCE, 'folder-picker.hta');
const PAGE = fs.readFileSync(HTA, 'utf8');
const BODY = PAGE.slice(PAGE.indexOf('<body'));
const prof = (name, folder) => ({ name, folder: folder || '', model: 'opus', conv: '', customFlags: '', startupCmds: '', envVars: '' });

// opts: profiles (names besides Default), agents (installed besides Claude Code), claude: false, projects (~/.claude/projects exists), history
function open(name, opts) {
  opts = opts || {};
  const root = path.join(ROOT, 'newuser', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const kivun = path.join(root, 'LAD', 'LaunchpadAI'), user = path.join(root, 'User'), work = path.join(root, 'Monthly reports');
  for (const d of [kivun, work, path.join(user, '.local', 'bin')]) fs.mkdirSync(d, { recursive: true });
  if (opts.claude !== false) fs.writeFileSync(path.join(user, '.local', 'bin', 'claude.exe'), '');
  if (opts.projects) fs.mkdirSync(path.join(user, '.claude', 'projects'), { recursive: true });
  if (opts.history) fs.writeFileSync(path.join(kivun, 'project-history.json'), '[]');
  fs.writeFileSync(path.join(kivun, 'config.txt'), 'RESPONSE_LANGUAGE=english\r\nTERMINAL_COLOR=kivun\r\nCLAUDE_FLAGS=\r\n');
  fs.writeFileSync(path.join(kivun, 'claudecode-launchpad.bat'), '@rem stand-in\r\n');
  for (const a of opts.agents || []) fs.writeFileSync(path.join(kivun, 'kivun-' + a + '-path.txt'), a === 'codex' ? '{}' : process.execPath);
  if (opts.profiles || opts.agent) fs.writeFileSync(path.join(kivun, 'profiles.json'), JSON.stringify({ version: 1, active: 'Default',
    profiles: [Object.assign(prof('Default'), opts.agent ? { agent: opts.agent } : {})].concat((opts.profiles || []).map(n => prof(n, work))) }));
  const p = openPicker({ hta: HTA, helpers: path.join(SOURCE, 'agent-helpers.js'), kivunDir: kivun,
    env: { USERPROFILE: user, LOCALAPPDATA: path.join(root, 'LAD'), PATH: 'C:\\Windows\\System32' } });
  p.asked = [];
  p.ctx.window.prompt = (text, suggestion) => { p.asked.push({ text, suggestion }); return p.state.prompt; };
  p.ctx.window.confirm = text => { p.asked.push({ text }); return p.state.confirm !== false; };
  p.ctx.init();
  p.work = work;
  p.saved = () => JSON.parse(fs.readFileSync(path.join(kivun, 'profiles.json'), 'utf8')).profiles;
  p.shown = id => p.el(id).style.display !== 'none';
  return p;
}

test('UT_NewUser_FirstTime (PO6, PO7): with nothing saved there is no Saved projects row, and the line beside Save as a project shows', () => {
  const p = open('first');
  assert.ok(!p.shown('saved-row'));
  assert.ok(p.shown('save-hint'));
  assert.strictEqual(p.el('save-hint').innerText, 'Next time, one click brings all of this back.');
});

test('UT_NewUser_WithProjects (PO6, PO7): with a saved project the row shows and the line is gone', () => {
  const p = open('saved', { profiles: ['reports'] });
  assert.ok(p.shown('saved-row'));
  assert.ok(!p.shown('save-hint'));
  assert.match(p.el('profile-chips').innerHTML, /reports/);
});

test('UT_NewUser_SaveAsProject (PO7): it offers the folder\'s name, saves every choice, and the row appears', () => {
  const p = open('save');
  p.el('path').value = p.work;
  p.state.prompt = 'reports';
  p.ctx.saveProfileAs();
  assert.strictEqual(p.asked.length, 1);
  assert.strictEqual(p.asked[0].suggestion, 'Monthly reports', 'the folder\'s own name');
  assert.deepStrictEqual(p.saved().map(x => [x.name, x.folder]), [['Default', ''], ['reports', p.work]]);
  assert.ok(p.shown('saved-row') && !p.shown('save-hint'));
});

test('UT_NewUser_SaveNameTaken (PO7): a folder name that is taken is not offered, and Cancel saves nothing', () => {
  const p = open('taken', { profiles: ['Monthly reports'] });
  p.el('path').value = p.work;
  p.state.prompt = null;
  p.ctx.saveProfileAs();
  assert.strictEqual(p.asked[0].suggestion, '');
  assert.strictEqual(p.saved().length, 2);
});

test('UT_NewUser_Remove (PO10, PO6): the question says the files stay; after the last one the row is gone; Default is never removed', () => {
  const p = open('remove', { profiles: ['reports'] });
  p.ctx.deleteProfile();
  assert.match(p.error(), /^Default can't be removed/);
  assert.strictEqual(p.asked.length, 0);
  p.ctx.switchToProfile('reports');
  p.ctx.deleteProfile();
  assert.match(p.asked[0].text, /reports/);
  assert.match(p.asked[0].text, /folder and its files stay/);
  assert.deepStrictEqual(p.saved().map(x => x.name), ['Default']);
  assert.ok(fs.existsSync(p.work), 'the folder is still there');
  assert.ok(!p.shown('saved-row') && p.shown('save-hint'));
});

test('UT_NewUser_OneAI (PO8): with one AI, section 2 names it and says how to add the others', () => {
  const line = p => p.el('agent-only-name').innerText + ' | ' + p.el('agent-only-add').innerText;
  const one = open('one');
  assert.ok(one.shown('agent-only') && !one.shown('agent-row'));
  assert.strictEqual(line(one), 'Claude Code | To add Codex, GitHub Copilot or Antigravity, run the Launchpad AI installer again.');
  const codex = open('codex', { claude: false, agents: ['codex'], agent: 'codex' });
  assert.ok(codex.shown('agent-only'));
  assert.strictEqual(line(codex), 'Codex | To add Claude Code, GitHub Copilot or Antigravity, run the Launchpad AI installer again.');
  const two = open('two', { agents: ['codex'] });
  assert.ok(!two.shown('agent-only') && two.shown('agent-row'));
});

test('UT_NewUser_RecentFolders (PO9): shown when Claude Code has worked here before, hidden on a new PC', () => {
  assert.ok(!open('recent-new').shown('history-btn'));
  assert.ok(open('recent-claude', { projects: true }).shown('history-btn'));
  assert.ok(open('recent-launchpad', { history: true }).shown('history-btn'));
});

test('UT_NewUser_SaysProject (PO10): nothing the person reads says "profile"', () => {
  const read = BODY.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)[\s\S]*?<\/\1>/g, '');
  const texts = [...read.matchAll(/>([^<]+)</g)].map(m => m[1]).concat([...read.matchAll(/(?:title|placeholder|aria-label)="([^"]*)"/g)].map(m => m[1]));
  // "Windows Terminal profile" is Windows Terminal's own word.
  assert.deepStrictEqual(texts.filter(t => /profile/i.test(t.replace(/(Windows )?Terminal profile/gi, ''))), []);
  const p = open('words', { profiles: ['reports'] });
  assert.doesNotMatch(p.el('profile-chips').innerHTML.replace(/class="[^"]*"|onclick="[^"]*"/g, ''), /profile/i);
  p.ctx.toggleMultiMode();
  assert.strictEqual(p.el('multi-btn').innerText, 'Back to one project');
  assert.doesNotMatch(p.el('profile-chips').innerHTML.replace(/class="[^"]*"|onclick="[^"]*"/g, ''), /profile/i);
});

test('UT_NewUser_Launch (PO11, PO12): each AI has its own button, and a launch hands over the same folder file', () => {
  const p = open('launch', { agents: ['codex', 'copilot', 'antigravity'] });
  for (const [a, label] of [['codex', 'Launch Codex'], ['copilot', 'Launch Copilot'], ['antigravity', 'Launch Antigravity'], ['claude', 'Launch Claude Code']]) {
    p.ctx.onAgentChange(a);
    assert.strictEqual(p.el('launch-btn').innerText, label);
  }
  p.el('path').value = p.work;
  p.ctx.ok();
  assert.strictEqual(p.error(), '');
  assert.strictEqual(fs.readFileSync(path.join(p.work, '..', 'LAD', 'LaunchpadAI', 'kivun-workdir.txt'), 'utf8').trim(), p.work);
});
