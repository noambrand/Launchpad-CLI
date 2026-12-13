// A saved project folder that moved (docs/REQUIREMENTS-moved-folder.md, MF3, MF6, MF7): the look-around, the saving
// and the restart notice, run in reopen-tabs.js against a sealed folder tree. Nothing opens a window.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const fx = require('./codex-fixture');

const MODULE = path.join(fx.SOURCE, 'reopen-tabs.js');
const rt = require(MODULE);
const H = 3600 * 1000, DAY = 24 * H;
const NOW = new Date(2100, 0, 10, 9, 0).getTime();
const BOOT = NOW - 10 * 60 * 1000;

function sandbox(name) {
  const d = fx.makeEnv('mf-' + name, { fakeCodex: false });
  fs.writeFileSync(path.join(d.kivun, 'config.txt'), 'RESPONSE_LANGUAGE=english\r\nCLAUDE_FLAGS=\r\n');
  d.env.LAUNCHPAD_REG_LOG = path.join(d.root, 'reg.log');
  d.mk = (...parts) => { const p = path.join(...parts); fs.mkdirSync(p, { recursive: true }); return p; };
  d.cli = args => cp.spawnSync(process.execPath, [MODULE, ...args], { env: d.env, cwd: d.work, encoding: 'utf8', windowsHide: true, timeout: 60000 });
  d.json = n => { const f = path.join(d.kivun, n); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')) : null; };
  d.find = old => {
    const r = d.cli(['find-moved', old]);
    assert.strictEqual(r.status, 0, r.stderr);
    const j = d.json('moved-found.json');
    assert.ok(j, 'moved-found.json written');
    assert.strictEqual(j.old, old, 'it names the folder asked about');
    return j.matches;
  };
  return d;
}
const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();

test('UT_MovedFolder_FindNear (MF3): a folder of the same name near the old place is found', () => {
  const d = sandbox('near');
  const old = path.join(d.work, 'Old', 'projX');           // Old\ is gone too: the nearest folder that exists is work
  const moved = d.mk(d.work, 'Archive', 'projX');           // two levels down from work
  const m = d.find(old);
  assert.strictEqual(m.length, 1, JSON.stringify(m));
  assert.ok(same(m[0], moved));
});

test('UT_MovedFolder_FindCase (MF3): case does not matter', () => {
  const d = sandbox('case');
  const moved = d.mk(d.work, 'Archive', 'ProjX');
  const m = d.find(path.join(d.work, 'Old', 'projx'));
  assert.strictEqual(m.length, 1);
  assert.ok(same(m[0], moved));
});

test('UT_MovedFolder_FindDepth (MF3): two levels down, not three', () => {
  const d = sandbox('depth');
  d.mk(d.work, 'a', 'b', 'projX');                          // three levels down: not looked at
  assert.deepStrictEqual(d.find(path.join(d.work, 'Old', 'projX')), []);
});

test('UT_MovedFolder_FindUserFolders (MF3): the Desktop, Documents, Downloads, OneDrive and home folder are looked at too, nearest first', () => {
  const d = sandbox('user');
  const near = d.mk(d.work, 'Moved', 'projX');
  const desk = d.mk(d.home, 'Desktop', 'projX');
  const docs = d.mk(d.home, 'Documents', 'Clients', 'projX');
  const dl = d.mk(d.home, 'Downloads', 'projX');
  const od = d.mk(d.home, 'OneDrive', 'Work', 'projX');
  const m = d.find(path.join(d.work, 'Old', 'projX'));
  assert.strictEqual(m.length, 5, JSON.stringify(m));
  assert.ok(same(m[0], near), 'the one near the old place comes first');
  for (const f of [desk, docs, dl, od]) assert.ok(m.some(x => same(x, f)), f);
});

test('UT_MovedFolder_FindOnce (MF3): a folder reachable two ways is listed once', () => {
  const d = sandbox('once');
  const docs = d.mk(d.home, 'Documents', 'projX');         // inside Documents and two levels down from home
  const m = d.find(path.join(d.work, 'Old', 'projX'));
  assert.strictEqual(m.length, 1, JSON.stringify(m));
  assert.ok(same(m[0], docs));
});

test('UT_MovedFolder_FindSkips (MF3): hidden folders, node_modules, AppData and system folders are skipped', () => {
  const d = sandbox('skips');
  d.mk(d.work, '.hidden', 'projX');
  d.mk(d.work, 'node_modules', 'projX');
  d.mk(d.home, 'AppData', 'projX');
  d.mk(d.work, 'Windows', 'projX');
  d.mk(d.work, 'Program Files', 'projX');
  assert.deepStrictEqual(d.find(path.join(d.work, 'Old', 'projX')), []);
});

test('UT_MovedFolder_FindNone (MF3): nothing of that name gives an empty list, and the old place is never a match', () => {
  const d = sandbox('none');
  d.mk(d.work, 'Other');
  assert.deepStrictEqual(d.find(path.join(d.work, 'Old', 'projX')), []);
  const still = d.mk(d.work, 'Here', 'projY');
  assert.deepStrictEqual(d.find(still), [], 'a folder that exists does not find itself');
});

test('UT_MovedFolder_Relocate (MF6): the old place moves to the new one in the project history, choices kept, and its notice goes', () => {
  const d = sandbox('relocate');
  const old = path.join(d.work, 'Old', 'projX'), moved = d.mk(d.work, 'New', 'projX'), other = d.mk(d.work, 'other');
  fs.writeFileSync(path.join(d.kivun, 'project-history.json'), JSON.stringify({ projects: [
    { folder: old.toUpperCase() + '\\', flags: '--model opus --permission-mode plan', env: 'K=1\r\n', time: NOW - H },
    { folder: other, flags: '--model sonnet', env: '', time: NOW - 2 * H },
    { folder: moved, flags: '--model haiku', env: '', time: NOW - 3 * H },
  ] }));
  fs.writeFileSync(path.join(d.kivun, 'moved-folders.json'), JSON.stringify({ folders: [
    { folder: old, name: 'projX', when: NOW - H }, { folder: path.join(d.work, 'gone2'), name: 'gone2', when: NOW - 2 * H }] }));
  const r = d.cli(['relocate', old, moved]);
  assert.strictEqual(r.status, 0, r.stderr);
  const h = d.json('project-history.json').projects;
  const at = h.filter(e => same(e.folder, moved));
  assert.strictEqual(at.length, 1, 'one entry at the new place: ' + JSON.stringify(h));
  assert.strictEqual(at[0].flags, '--model opus --permission-mode plan', 'it keeps the moved project\'s choices');
  assert.strictEqual(at[0].env, 'K=1\r\n');
  assert.ok(!h.some(e => same(e.folder, old)), 'no entry left at the old place');
  assert.ok(h.some(e => same(e.folder, other)), 'the others stay');
  const left = d.json('moved-folders.json').folders;
  assert.deepStrictEqual(left.map(e => e.name), ['gone2'], 'only that notice goes');
});

test('UT_MovedFolder_Forget (MF7): Forget it removes that notice and nothing else', () => {
  const d = sandbox('forget');
  const old = path.join(d.work, 'Old', 'projX');
  const hist = JSON.stringify({ projects: [{ folder: old, flags: '', env: '', time: NOW - H }] });
  fs.writeFileSync(path.join(d.kivun, 'project-history.json'), hist);
  fs.writeFileSync(path.join(d.kivun, 'moved-folders.json'), JSON.stringify({ folders: [
    { folder: old, name: 'projX', when: NOW - H }, { folder: path.join(d.work, 'gone2'), name: 'gone2', when: NOW - 2 * H }] }));
  const r = d.cli(['forget-moved', old]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.deepStrictEqual(d.json('moved-folders.json').folders.map(e => e.name), ['gone2']);
  assert.strictEqual(fs.readFileSync(path.join(d.kivun, 'project-history.json'), 'utf8'), hist, 'the history is untouched');
});

function launcher(d, taken) {
  return () => {
    const read = n => { const p = path.join(d.kivun, n); return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null; };
    taken.push({ workdir: read('kivun-workdir.txt') });
    fs.rmSync(path.join(d.kivun, 'kivun-claude-flags.txt'), { force: true });
    fs.rmSync(path.join(d.kivun, 'kivun-reopen.txt'), { force: true });
    return true;
  };
}
const quick = { pauseMs: 0, pollMs: 5, takeTimeoutMs: 2000 };
function kept(d, folder, seenMs) {
  fs.writeFileSync(path.join(d.kivun, 'kivun-claude-flags.txt'), '');
  fs.writeFileSync(path.join(d.kivun, 'kivun-env.txt'), '');
  const rec = rt.record({ dir: d.kivun, cwd: folder, now: seenMs });
  assert.ok(rec, 'recorded');
  rt.seen(rec, seenMs);
  return rec;
}

test('UT_MovedFolder_RestartNotice (MF7): a tab not reopened because its folder is gone is kept for the picker; the others open', () => {
  const d = sandbox('restart');
  const gone = d.mk(d.work, 'gone'), here = d.mk(d.work, 'here');
  kept(d, gone, NOW - H);
  kept(d, here, NOW - H + 1000);
  fs.rmSync(gone, { recursive: true, force: true });
  const taken = [];
  rt.reopen(Object.assign({ dir: d.kivun, now: NOW, bootMs: BOOT, launch: launcher(d, taken) }, quick));
  assert.deepStrictEqual(taken.map(t => path.basename(t.workdir)), ['here'], 'the others still open');
  const m = d.json('moved-folders.json');
  assert.ok(m && m.folders.length === 1, JSON.stringify(m));
  assert.ok(same(m.folders[0].folder, gone));
  assert.strictEqual(m.folders[0].name, 'gone');
  assert.ok(Math.abs(m.folders[0].when - NOW) < DAY, 'when it was found gone');
});

test('UT_MovedFolder_RestartKeep (MF7): one entry per folder, newest first, at most 10, none older than 30 days', () => {
  const d = sandbox('keep');
  const gone = d.mk(d.work, 'gone');
  const prior = [];
  for (let i = 0; i < 10; i++) prior.push({ folder: path.join(d.work, 'old' + i), name: 'old' + i, when: NOW - (i + 1) * H });
  prior[9].when = NOW - 31 * DAY;                           // too old
  prior.push({ folder: gone, name: 'gone', when: NOW - 5 * DAY });  // the same folder seen before
  fs.writeFileSync(path.join(d.kivun, 'moved-folders.json'), JSON.stringify({ folders: prior }));
  kept(d, gone, NOW - H);
  fs.rmSync(gone, { recursive: true, force: true });
  rt.reopen(Object.assign({ dir: d.kivun, now: NOW, bootMs: BOOT, launch: launcher(d, []) }, quick));
  const f = d.json('moved-folders.json').folders;
  assert.ok(f.length <= 10, f.length + ' entries');
  assert.strictEqual(f.filter(e => same(e.folder, gone)).length, 1, 'one entry for that folder');
  assert.ok(same(f[0].folder, gone), 'the newest first');
  assert.ok(!f.some(e => e.name === 'old9'), 'the one older than 30 days is dropped');
  for (let i = 1; i < f.length; i++) assert.ok(f[i - 1].when >= f[i].when, 'newest first');
});
