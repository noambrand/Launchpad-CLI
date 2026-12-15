// A moved project keeps its conversations, in the picker (docs/REQUIREMENTS-conversations-follow.md, CF1, CF5).
// Runs the picker's real script in the simulator; reopen-tabs.js is not run: the test writes the answer files it would
// write (conversations-found.json, conversations-copied.json) and reads the commands the picker starts.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { openPicker } = require('./picker-sim');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');
const enc = place => String(place).replace(/[^A-Za-z0-9]/g, '-');
const DAY = 24 * 3600 * 1000;

// profiles: [{ name, folder, agent? }]; the first is the active one.
function open(name, profiles) {
  const root = path.join(ROOT, 'cfp', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const kivun = path.join(root, 'LAD', 'LaunchpadAI'), user = path.join(root, 'User'), work = path.join(root, 'work');
  fs.mkdirSync(kivun, { recursive: true });
  fs.mkdirSync(work, { recursive: true });
  fs.mkdirSync(path.join(user, '.local', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(user, '.local', 'bin', 'claude.exe'), '');
  fs.writeFileSync(path.join(kivun, 'config.txt'), 'RESPONSE_LANGUAGE=english\r\nTERMINAL_COLOR=kivun\r\nCLAUDE_FLAGS=\r\n');
  fs.writeFileSync(path.join(kivun, 'claudecode-launchpad.bat'), '@rem stand-in\r\n');
  fs.writeFileSync(path.join(kivun, 'reopen-tabs.js'), '// stand-in\n');
  const list = profiles(work).map(p => Object.assign({ model: 'opus', conv: '', customFlags: '', startupCmds: '', envVars: '' }, p));
  for (const p of list) fs.mkdirSync(p.folder, { recursive: true });
  fs.writeFileSync(path.join(kivun, 'profiles.json'), JSON.stringify({ version: 1, active: list[0].name, profiles: list }));
  const p = openPicker({ hta: path.join(SOURCE, 'folder-picker.hta'), helpers: path.join(SOURCE, 'agent-helpers.js'), kivunDir: kivun,
    env: { USERPROFILE: user, LOCALAPPDATA: path.join(root, 'LAD'), PATH: 'C:\\Windows\\System32' } });
  p.ctx.init();
  const o = {
    p, kivun, work, user,
    read: n => { const f = path.join(kivun, n); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null; },
    panel: () => { const el = p.el('moved-panel'); return el ? (el.innerHTML || '') + ' ' + (el.innerText || '') : ''; },
    shown: () => { const el = p.el('moved-panel'); return !!el && el.style.display !== 'none' && /\S/.test(o.panel()); },
    found: (folder, places) => fs.writeFileSync(path.join(kivun, 'conversations-found.json'), JSON.stringify({ folder, places })),
    copied: (old, to, n) => fs.writeFileSync(path.join(kivun, 'conversations-copied.json'), JSON.stringify({ old, new: to, copied: n })),
    own: folder => { const d = path.join(user, '.claude', 'projects', enc(folder)); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'x.jsonl'), '{}\n'); },
    runs: re => p.runs.filter(r => re.test(r.cmd)),
    launched: () => o.read('kivun-workdir.txt') != null || p.runs.some(r => /claudecode-launchpad\.bat/i.test(r.cmd)),
  };
  return o;
}
const PROJ = w => path.join(w, 'New', 'Reports');
const OLD = w => path.join(w, 'Old', 'Reports');
const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();

test('UT_ConversationsFollow_Picker_Offer (CF5): Launch on a folder with no conversations, with some under a gone same-name place, shows the line and does not launch', () => {
  const o = open('offer', w => [{ name: 'Reports', folder: PROJ(w) }]);
  o.found(PROJ(o.work), [{ old: OLD(o.work), count: 3, last: Date.now() - DAY }]);
  o.p.ctx.ok();
  assert.ok(o.runs(/reopen-tabs\.js"? find-conversations/).length >= 1, 'the picker asked for them');
  assert.ok(!o.launched(), 'nothing launched yet');
  assert.ok(o.shown(), 'the line shows');
  assert.ok(o.panel().indexOf(OLD(o.work)) >= 0, 'it names the old place');
  assert.match(o.panel(), /Earlier conversations of Reports/);
  assert.match(o.panel(), /Bring them here and launch/);
  assert.match(o.panel(), /Launch without them/);
  assert.match(o.panel(), /bringConversations\(0\)/);
  assert.match(o.panel(), /skipConversations\(0\)/);
});

test('UT_ConversationsFollow_Picker_Bring (CF5): Bring them here and launch copies, then launches', () => {
  const o = open('bring', w => [{ name: 'Reports', folder: PROJ(w) }]);
  o.found(PROJ(o.work), [{ old: OLD(o.work), count: 3, last: Date.now() - DAY }]);
  o.p.ctx.ok();
  o.p.ctx.bringConversations(0);
  const b = o.runs(/reopen-tabs\.js"? bring-conversations/);
  assert.strictEqual(b.length, 1, JSON.stringify(o.p.runs.map(r => r.cmd)));
  assert.ok(b[0].cmd.indexOf('"' + OLD(o.work) + '"') > 0 && b[0].cmd.indexOf('"' + PROJ(o.work) + '"') > 0, b[0].cmd);
  assert.ok(o.launched(), 'then it launches');
  assert.ok(same(o.read('kivun-workdir.txt').replace(/^﻿/, '').trim(), PROJ(o.work)), 'in the folder chosen');
});

test('UT_ConversationsFollow_Picker_Skip (CF5): Launch without them remembers the pair, then launches', () => {
  const o = open('skip', w => [{ name: 'Reports', folder: PROJ(w) }]);
  o.found(PROJ(o.work), [{ old: OLD(o.work), count: 3, last: Date.now() - DAY }]);
  o.p.ctx.ok();
  o.p.ctx.skipConversations(0);
  const d = JSON.parse(o.read('conversations-declined.json').replace(/^﻿/, ''));
  assert.ok(d.pairs.some(x => same(x.folder, PROJ(o.work)) && same(x.old, OLD(o.work))), JSON.stringify(d));
  assert.strictEqual(o.runs(/bring-conversations/).length, 0, 'nothing copied');
  assert.ok(o.launched(), 'then it launches');
});

test('UT_ConversationsFollow_Picker_NothingFound (CF5): no places found: Launch launches as before', () => {
  const o = open('none', w => [{ name: 'Reports', folder: PROJ(w) }]);
  o.found(PROJ(o.work), []);
  o.p.ctx.ok();
  assert.ok(o.launched());
  assert.ok(!o.shown(), 'no line');
});

test('UT_ConversationsFollow_Picker_OtherFolderAnswer (Interfaces): an answer about another folder is not used', () => {
  const o = open('otherfolder', w => [{ name: 'Reports', folder: PROJ(w) }]);
  o.found(path.join(o.work, 'Elsewhere'), [{ old: OLD(o.work), count: 3, last: Date.now() }]);
  o.p.ctx.ok();
  assert.ok(o.launched());
  assert.ok(!o.shown());
});

test('UT_ConversationsFollow_Picker_OwnConversations (CF5): a folder with conversations of its own launches at once, without asking', () => {
  const o = open('own', w => [{ name: 'Reports', folder: PROJ(w) }]);
  o.own(PROJ(o.work));
  o.found(PROJ(o.work), [{ old: OLD(o.work), count: 3, last: Date.now() }]);
  o.p.ctx.ok();
  assert.ok(o.launched(), 'launched');
  assert.ok(!o.shown(), 'no line');
});

test('UT_ConversationsFollow_Picker_OtherAgent (CF5): a Codex launch never looks for Claude Code conversations', () => {
  const o = open('codex', w => [{ name: 'Reports', folder: PROJ(w), agent: 'codex' }]);
  o.found(PROJ(o.work), [{ old: OLD(o.work), count: 3, last: Date.now() }]);
  assert.strictEqual(o.p.ctx.currentAgent, 'codex');
  o.p.ctx.ok();
  assert.strictEqual(o.runs(/find-conversations/).length, 0);
  assert.ok(!o.shown(), 'no line');
});

test('UT_ConversationsFollow_Picker_MoveSays (CF1): after a move is saved, the line says how many conversations came along', () => {
  const o = open('movesays', w => [{ name: 'Reports', folder: OLD(w) }]);
  fs.rmSync(OLD(o.work), { recursive: true, force: true });
  const moved = path.join(o.work, 'Archive', 'Reports');
  fs.mkdirSync(moved, { recursive: true });
  o.p.ctx.ok();                                        // the saved folder is gone: the moved line shows (3.18.0)
  assert.ok(o.shown(), 'the moved line');
  fs.writeFileSync(path.join(o.kivun, 'moved-found.json'), JSON.stringify({ old: OLD(o.work), matches: [moved] }));
  o.copied(OLD(o.work), moved, 3);
  o.p.ctx.findMoved(0);
  o.p.ctx.useMoved(0, 0);
  assert.ok(o.runs(/reopen-tabs\.js"? relocate/).length === 1, 'the move is saved');
  assert.match(o.panel().replace(/\s+/g, ' '), /with its 3 conversations/);
});
