// A saved project folder that moved, in the picker (docs/REQUIREMENTS-moved-folder.md, MF1, MF2, MF4-MF8). Runs the
// picker's real script in the simulator; reopen-tabs.js is not run: the test writes the answer file it would write
// (moved-found.json) and reads the commands the picker starts.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { openPicker } = require('./picker-sim');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');
const HTA = fs.readFileSync(path.join(SOURCE, 'folder-picker.hta'), 'utf8');

// profiles: [{ name, folder }]; the first is the active one. moved: entries for moved-folders.json.
function open(name, profiles, moved) {
  const root = path.join(ROOT, 'mfp', name);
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
  fs.writeFileSync(path.join(kivun, 'profiles.json'), JSON.stringify({ version: 1, active: list[0].name, profiles: list }));
  if (moved) fs.writeFileSync(path.join(kivun, 'moved-folders.json'), JSON.stringify({ folders: moved(work) }));
  const p = openPicker({ hta: path.join(SOURCE, 'folder-picker.hta'), helpers: path.join(SOURCE, 'agent-helpers.js'), kivunDir: kivun,
    env: { USERPROFILE: user, LOCALAPPDATA: path.join(root, 'LAD'), PATH: 'C:\\Windows\\System32' } });
  p.ctx.init();
  const o = {
    p, kivun, work,
    mk: (...parts) => { const f = path.join(work, ...parts); fs.mkdirSync(f, { recursive: true }); return f; },
    read: n => { const f = path.join(kivun, n); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null; },
    profiles: () => JSON.parse(o.read('profiles.json').replace(/^﻿/, '')).profiles,
    panel: () => { const el = p.el('moved-panel'); return el ? (el.innerHTML || '') + ' ' + (el.innerText || '') : ''; },
    shown: () => { const el = p.el('moved-panel'); return !!el && el.style.display !== 'none' && /\S/.test(o.panel()); },
    found: (old, matches) => fs.writeFileSync(path.join(kivun, 'moved-found.json'), JSON.stringify({ old, matches })),
    runs: re => p.runs.filter(r => re.test(r.cmd)),
    launched: () => o.read('kivun-workdir.txt') != null || p.runs.some(r => /claudecode-launchpad\.bat/i.test(r.cmd)),
  };
  return o;
}
const GONE = w => path.join(w, 'Old', 'projX');
const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();

test('UT_MovedFolder_Picker_Panel (MF1): the picker has a moved-panel block above the error line', () => {
  const i = HTA.indexOf('id="moved-panel"'), e = HTA.indexOf('id="err"');
  assert.ok(i > 0, 'moved-panel present');
  assert.ok(i < e, 'above the error line');
});

test('UT_MovedFolder_Picker_Launch (MF1 a): Launch on a profile whose folder is gone keeps today\'s message and adds the moved line', () => {
  const o = open('launch', w => [{ name: 'Reports', folder: GONE(w) }]);
  assert.strictEqual(o.p.el('path').value, GONE(o.work), 'the path box holds the saved folder');
  o.p.ctx.ok();
  assert.strictEqual(o.p.error(), 'Folder does not exist: ' + GONE(o.work), 'today\'s message, word for word');
  assert.ok(o.shown(), 'the moved line shows');
  assert.ok(o.panel().indexOf(GONE(o.work)) >= 0, 'it names the old place');
  assert.match(o.panel(), /projX|Reports/, 'it names the project');
  assert.match(o.panel(), /Find it/);
  assert.match(o.panel(), /findMoved\(0\)/);
  assert.ok(!o.launched(), 'nothing launched');
});

test('UT_MovedFolder_Picker_ReadPage (MF1 a): "Read the last one as a page" on a gone saved folder shows the moved line too', () => {
  const o = open('readpage', w => [{ name: 'Reports', folder: GONE(w) }]);
  o.p.ctx.readConversation();
  assert.strictEqual(o.p.error(), 'Folder does not exist: ' + GONE(o.work));
  assert.ok(o.shown());
});

test('UT_MovedFolder_Picker_Typed (MF2): a typed path that was never saved shows only today\'s message', () => {
  const o = open('typed', w => [{ name: 'Reports', folder: o0(w) }]);
  function o0(w) { const f = path.join(w, 'here'); fs.mkdirSync(f, { recursive: true }); return f; }
  const typed = path.join(o.work, 'typo', 'projZ');
  o.p.el('path').value = typed;
  o.p.ctx.ok();
  assert.strictEqual(o.p.error(), 'Folder does not exist: ' + typed);
  assert.ok(!o.shown(), 'no moved line for a typed path');
});

test('UT_MovedFolder_Picker_FindOne (MF4, MF6): one found: "use this?"; nothing saved before the yes; Use this saves it everywhere', () => {
  const o = open('one', w => [{ name: 'Reports', folder: GONE(w) }, { name: 'Reports copy', folder: GONE(w).toUpperCase() + '\\' }, { name: 'Other', folder: w }]);
  const moved = o.mk('Archive', 'projX');
  o.p.ctx.ok();
  o.found(GONE(o.work), [moved]);
  const before = o.read('profiles.json');
  o.p.ctx.findMoved(0);
  const run = o.runs(/reopen-tabs\.js"?\s+find-moved/)[0];
  assert.ok(run, JSON.stringify(o.p.runs));
  assert.ok(run.cmd.indexOf(GONE(o.work)) >= 0, 'it asks about the old place');
  assert.strictEqual(run.style, 0, 'no window');
  assert.strictEqual(run.wait, true, 'the picker waits for the answer');
  assert.match(o.panel(), /Found it at/);
  assert.ok(o.panel().indexOf(moved) >= 0);
  assert.match(o.panel(), /Use this/);
  assert.match(o.panel(), /Pick another folder/);
  assert.strictEqual(o.read('profiles.json'), before, 'nothing saved before the yes');
  assert.strictEqual(o.runs(/relocate/).length, 0);
  o.p.ctx.useMoved(0, 0);
  const prof = o.profiles();
  assert.ok(same(prof[0].folder, moved) && same(prof[1].folder, moved), 'every profile that had the old place: ' + JSON.stringify(prof));
  assert.ok(same(prof[2].folder, o.work), 'the other profile is untouched');
  assert.ok(same(o.p.el('path').value, moved), 'the path box shows the new place');
  const rel = o.runs(/reopen-tabs\.js"?\s+relocate/)[0];
  assert.ok(rel && rel.cmd.indexOf(GONE(o.work)) >= 0 && rel.cmd.indexOf(moved) >= 0, 'the history moves too: ' + JSON.stringify(o.p.runs));
  assert.strictEqual(rel.style, 0);
  assert.match(o.panel(), /saved at/);
});

test('UT_MovedFolder_Picker_FindSome (MF5): two to five found: each is a button, plus Pick another folder', () => {
  const o = open('some', w => [{ name: 'Reports', folder: GONE(w) }]);
  const a = o.mk('A', 'projX'), b = o.mk('B', 'projX'), c = o.mk('C', 'projX');
  o.p.ctx.ok();
  o.found(GONE(o.work), [a, b, c]);
  o.p.ctx.findMoved(0);
  for (const f of [a, b, c]) assert.ok(o.panel().indexOf(f) >= 0, f);
  for (const j of [0, 1, 2]) assert.ok(o.panel().indexOf('useMoved(0, ' + j + ')') >= 0 || o.panel().indexOf('useMoved(0,' + j + ')') >= 0, 'button ' + j);
  assert.match(o.panel(), /Pick another folder/);
  o.p.ctx.useMoved(0, 1);
  assert.ok(same(o.profiles()[0].folder, b), 'the one picked');
});

test('UT_MovedFolder_Picker_FindNone (MF5, MF6): none found: the folder browser opens at once and the pick is saved', () => {
  const o = open('none', w => [{ name: 'Reports', folder: GONE(w) }]);
  const chosen = o.mk('Renamed', 'Reports-2025');
  o.p.ctx.ok();
  o.found(GONE(o.work), []);
  o.p.state.browse = chosen;
  o.p.ctx.findMoved(0);
  assert.ok(same(o.profiles()[0].folder, chosen), 'saved: ' + JSON.stringify(o.profiles()));
  assert.ok(o.runs(/relocate/).length === 1);
});

test('UT_MovedFolder_Picker_FindMany (MF5): more than five found: the folder browser opens', () => {
  const o = open('many', w => [{ name: 'Reports', folder: GONE(w) }]);
  const many = [1, 2, 3, 4, 5, 6].map(i => o.mk('M' + i, 'projX'));
  const chosen = many[3];
  o.p.ctx.ok();
  o.found(GONE(o.work), many);
  o.p.state.browse = chosen;
  o.p.ctx.findMoved(0);
  assert.ok(same(o.profiles()[0].folder, chosen));
});

test('UT_MovedFolder_Picker_Cancel (MF5): cancelling the browser changes nothing', () => {
  const o = open('cancel', w => [{ name: 'Reports', folder: GONE(w) }]);
  o.p.ctx.ok();
  o.found(GONE(o.work), []);
  const before = o.read('profiles.json');
  o.p.state.browse = null;
  o.p.ctx.findMoved(0);
  assert.strictEqual(o.read('profiles.json'), before);
  assert.strictEqual(o.runs(/relocate/).length, 0);
});

test('UT_MovedFolder_Picker_PickAnother (MF5): Pick another folder opens the browser and saves that folder', () => {
  const o = open('another', w => [{ name: 'Reports', folder: GONE(w) }]);
  const moved = o.mk('Archive', 'projX'), chosen = o.mk('Elsewhere', 'Reports');
  o.p.ctx.ok();
  o.found(GONE(o.work), [moved]);
  o.p.ctx.findMoved(0);
  o.p.state.browse = chosen;
  o.p.ctx.pickMoved(0);
  assert.ok(same(o.profiles()[0].folder, chosen));
});

test('UT_MovedFolder_Picker_NoAnswer (MF8): no answer from the look-around, or an answer about another folder: the browser opens', () => {
  const o = open('noanswer', w => [{ name: 'Reports', folder: GONE(w) }]);
  const chosen = o.mk('Elsewhere', 'projX');
  o.p.ctx.ok();
  o.found(path.join(o.work, 'some', 'other'), [o.mk('X', 'projX')]);   // a stale answer about another folder
  o.p.state.browse = chosen;
  o.p.ctx.findMoved(0);
  assert.ok(same(o.profiles()[0].folder, chosen), 'the stale answer is not used');
  assert.ok(o.p.error() === '' || /\S/.test(o.p.error()), 'the picker keeps working');
});

test('UT_MovedFolder_Picker_OpenSeveral (MF1 b): Open several keeps its rule and message, and shows the moved line for the gone one', () => {
  const o = open('several', w => {
    const here = path.join(w, 'here'); fs.mkdirSync(here, { recursive: true });
    return [{ name: 'Default', folder: here }, { name: 'Reports', folder: GONE(w) }, { name: 'Site', folder: here + '2' }];
  });
  fs.mkdirSync(path.join(o.work, 'here2'), { recursive: true });
  o.p.ctx.toggleMultiMode();
  o.p.ctx.onChipTick(1);
  o.p.ctx.onChipTick(2);
  o.p.ctx.ok();
  assert.match(o.p.error(), /^Nothing opened\. /, 'today\'s message');
  assert.ok(o.p.error().indexOf('Reports: the folder does not exist (' + GONE(o.work) + ')') >= 0, o.p.error());
  assert.ok(o.shown(), 'the moved line shows');
  assert.ok(o.panel().indexOf(GONE(o.work)) >= 0);
  assert.ok(!o.launched(), 'nothing opens while one is wrong');
});

test('UT_MovedFolder_Picker_RestartNotice (MF7): tabs not reopened after a restart show when the picker opens; Forget it removes one', () => {
  const o = open('restart', w => [{ name: 'Default', folder: w }],
    w => [{ folder: path.join(w, 'Old', 'projX'), name: 'projX', when: Date.now() - 3600 * 1000 },
          { folder: path.join(w, 'Old', 'site'), name: 'site', when: Date.now() - 7200 * 1000 }]);
  assert.ok(o.shown(), 'shown when the picker opens');
  assert.match(o.panel(), /not reopened after the restart/);
  assert.ok(o.panel().indexOf(path.join(o.work, 'Old', 'projX')) >= 0 && o.panel().indexOf(path.join(o.work, 'Old', 'site')) >= 0);
  assert.match(o.panel(), /Forget it/);
  assert.match(o.panel(), /forgetMoved\(1\)/);
  o.p.ctx.forgetMoved(1);
  const run = o.runs(/reopen-tabs\.js"?\s+forget-moved/)[0];
  assert.ok(run && run.cmd.indexOf(path.join(o.work, 'Old', 'site')) >= 0, JSON.stringify(o.p.runs));
  assert.strictEqual(run.style, 0);
  assert.ok(o.panel().indexOf(path.join(o.work, 'Old', 'site')) < 0, 'that line goes');
  assert.ok(o.panel().indexOf(path.join(o.work, 'Old', 'projX')) >= 0, 'the other stays');
});

test('UT_MovedFolder_Picker_RestartFind (MF6, MF7): Find it from the restart notice saves the new place in the profiles that had it', () => {
  const o = open('restartfind', w => [{ name: 'Default', folder: w }, { name: 'X', folder: path.join(w, 'Old', 'projX') }],
    w => [{ folder: path.join(w, 'Old', 'projX'), name: 'projX', when: Date.now() - 3600 * 1000 }]);
  const moved = o.mk('Archive', 'projX');
  o.found(path.join(o.work, 'Old', 'projX'), [moved]);
  o.p.ctx.findMoved(0);
  o.p.ctx.useMoved(0, 0);
  assert.ok(same(o.profiles()[1].folder, moved), JSON.stringify(o.profiles()));
  assert.ok(same(o.profiles()[0].folder, o.work), 'the active one is untouched');
  assert.ok(o.runs(/reopen-tabs\.js"?\s+relocate/).length === 1);
});
