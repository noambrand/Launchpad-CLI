// A moved project keeps its conversations (docs/REQUIREMENTS-conversations-follow.md, CF1-CF4, CF6, CF7, Interfaces).
// Runs reopen-tabs.js relocate / find-conversations / bring-conversations against a sealed Claude Code folder
// (CLAUDE_CONFIG_DIR) and a sealed Launchpad folder. Nothing opens a window.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const fx = require('./codex-fixture');

const MODULE = path.join(fx.SOURCE, 'reopen-tabs.js');
const DAY = 24 * 3600 * 1000;
const enc = place => String(place).replace(/[^A-Za-z0-9]/g, '-');

function sandbox(name) {
  const d = fx.makeEnv('cf-' + name, { fakeCodex: false });
  fs.writeFileSync(path.join(d.kivun, 'config.txt'), 'RESPONSE_LANGUAGE=english\r\nCLAUDE_FLAGS=\r\n');
  d.claude = path.join(d.root, 'claude-config');
  d.env.CLAUDE_CONFIG_DIR = d.claude;
  d.env.LAUNCHPAD_REG_LOG = path.join(d.root, 'reg.log');
  d.mk = (...parts) => { const p = path.join(...parts); fs.mkdirSync(p, { recursive: true }); return p; };
  d.convDir = place => path.join(d.claude, 'projects', enc(place));
  // A conversation file: lines naming a folder ("cwd") and a message that mentions the same place in its text.
  d.conv = (place, id, cwd, opts) => {
    const dir = d.mk(d.convDir(place));
    const lines = cwd == null
      ? [JSON.stringify({ type: 'summary', summary: 'no folder named here' })]
      : [JSON.stringify({ type: 'user', cwd, sessionId: id, message: { role: 'user', content: 'look at ' + cwd + '\\notes.txt' } }),
        JSON.stringify({ type: 'assistant', cwd, sessionId: id, message: { role: 'assistant', content: 'done in ' + cwd } })];
    const f = path.join(dir, id + '.jsonl');
    fs.writeFileSync(f, lines.join('\n') + '\n');
    if (opts && opts.mtime) fs.utimesSync(f, opts.mtime / 1000, opts.mtime / 1000);
    return f;
  };
  d.cli = args => cp.spawnSync(process.execPath, [MODULE, ...args], { env: d.env, cwd: d.work, encoding: 'utf8', windowsHide: true, timeout: 60000 });
  d.json = n => { const f = path.join(d.kivun, n); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')) : null; };
  d.lines = f => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
  d.tree = dir => {
    const out = [];
    const walk = (p, rel) => { for (const n of fs.readdirSync(p)) { const f = path.join(p, n), r = rel ? rel + '/' + n : n; if (fs.statSync(f).isDirectory()) walk(f, r); else out.push(r); } };
    if (fs.existsSync(dir)) walk(dir, '');
    return out.sort();
  };
  return d;
}
const bytes = f => fs.readFileSync(f).toString('base64');

// The old place (gone) with: two conversations of the place (one in a folder inside it), one with no folder, one of
// another place that has the same Claude Code folder name, a conversation's own folder, and a file that is not a
// conversation.
function oldPlace(d) {
  const old = path.join(d.work, 'Old', 'proj-x');
  const moved = d.mk(d.work, 'New', 'proj-x');
  const files = {
    a: d.conv(old, 'aaa', old),
    b: d.conv(old, 'bbb', path.join(old, 'sub')),
    n: d.conv(old, 'nnn', null),
    o: d.conv(old, 'ooo', path.join(d.work, 'Old', 'proj x')),   // "proj x" has the same Claude Code folder name
  };
  fs.mkdirSync(path.join(d.convDir(old), 'aaa', 'tool-results'), { recursive: true });
  fs.writeFileSync(path.join(d.convDir(old), 'aaa', 'tool-results', 'r1.txt'), 'result one');
  fs.writeFileSync(path.join(d.convDir(old), 'memory.md'), 'not a conversation');
  const before = {};
  for (const r of d.tree(d.convDir(old))) before[r] = bytes(path.join(d.convDir(old), r));
  return { old, moved, files, before };
}

test('UT_ConversationsFollow_Relocate (CF1, CF3): saving a move copies the old place\'s conversations to the new place', () => {
  const d = sandbox('relocate');
  const o = oldPlace(d);
  const r = d.cli(['relocate', o.old, o.moved]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.deepStrictEqual(d.tree(d.convDir(o.moved)), ['aaa.jsonl', 'aaa/tool-results/r1.txt', 'bbb.jsonl', 'nnn.jsonl'],
    'the place\'s conversations, the one naming no folder, and the conversation\'s own folder; not another place\'s, not other files');
  const a = d.lines(path.join(d.convDir(o.moved), 'aaa.jsonl'));
  assert.deepStrictEqual(a.map(l => l.cwd), [o.moved, o.moved], 'the folder names the new place');
  assert.strictEqual(a[0].message.content, 'look at ' + o.old + '\\notes.txt', 'nothing else in the file changes');
  assert.deepStrictEqual(d.lines(path.join(d.convDir(o.moved), 'bbb.jsonl')).map(l => l.cwd), [path.join(o.moved, 'sub'), path.join(o.moved, 'sub')],
    'a folder inside the old place becomes the same folder inside the new place');
  assert.strictEqual(bytes(path.join(d.convDir(o.moved), 'nnn.jsonl')), bytes(o.files.n), 'a file naming no folder is copied byte for byte');
  assert.strictEqual(fs.readFileSync(path.join(d.convDir(o.moved), 'aaa', 'tool-results', 'r1.txt'), 'utf8'), 'result one');
  const c = d.json('conversations-copied.json');
  assert.ok(c, 'conversations-copied.json written');
  assert.ok(path.resolve(c.old).toLowerCase() === path.resolve(o.old).toLowerCase() && path.resolve(c.new).toLowerCase() === path.resolve(o.moved).toLowerCase(), JSON.stringify(c));
  assert.strictEqual(c.copied, 3, 'three conversation files copied');
});

test('UT_ConversationsFollow_OldStays (CF2): the old files stay exactly as they were', () => {
  const d = sandbox('oldstays');
  const o = oldPlace(d);
  assert.strictEqual(d.cli(['relocate', o.old, o.moved]).status, 0);
  const after = {};
  for (const r of d.tree(d.convDir(o.old))) after[r] = bytes(path.join(d.convDir(o.old), r));
  assert.deepStrictEqual(after, o.before);
});

test('UT_ConversationsFollow_NeverOverwrite (CF2): a file already in the new place stays; the others join it', () => {
  const d = sandbox('nooverwrite');
  const o = oldPlace(d);
  const mine = d.conv(o.moved, 'aaa', o.moved);
  fs.appendFileSync(mine, JSON.stringify({ type: 'user', cwd: o.moved, message: { content: 'the new place\'s own' } }) + '\n');
  const own = bytes(mine);
  const keep = d.conv(o.moved, 'zzz', o.moved);
  const r = d.cli(['bring-conversations', o.old, o.moved]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(bytes(mine), own, 'never overwritten');
  assert.ok(fs.existsSync(keep), 'the new place\'s own conversations stay');
  assert.ok(fs.existsSync(path.join(d.convDir(o.moved), 'bbb.jsonl')), 'the others are copied');
  assert.strictEqual(d.json('conversations-copied.json').copied, 2, 'only the files copied are counted');
});

test('UT_ConversationsFollow_NoHalfFiles (CF4): nothing but the copied files is left in the new place', () => {
  const d = sandbox('nohalf');
  const o = oldPlace(d);
  assert.strictEqual(d.cli(['bring-conversations', o.old, o.moved]).status, 0);
  for (const r of d.tree(d.convDir(o.moved))) assert.doesNotMatch(r, /\.tmp$|~$|\.part$/i, 'a temporary file was left: ' + r);
});

test('UT_ConversationsFollow_SameFolderName (CF7): two places with the same Claude Code folder name copy nothing', () => {
  const d = sandbox('samename');
  const old = path.join(d.work, 'a b');
  const to = d.mk(d.work, 'a-b');
  const f = d.conv(old, 'aaa', old);
  const before = bytes(f);
  const r = d.cli(['bring-conversations', old, to]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(bytes(f), before, 'untouched');
  assert.deepStrictEqual(d.tree(d.convDir(to)), ['aaa.jsonl'], 'the same folder, nothing added');
  assert.strictEqual(d.json('conversations-copied.json').copied, 0);
});

test('UT_ConversationsFollow_Find (CF5, Interfaces): old places that are gone and have the same name are listed, newest first, at most 3', () => {
  const d = sandbox('find');
  const now = Date.now();
  const folder = d.mk(d.work, 'Projects', 'Reports');
  const g1 = path.join(d.work, 'A', 'Reports'), g2 = path.join(d.work, 'B', 'reports'), g3 = path.join(d.work, 'C', 'Reports');
  const g4 = path.join(d.work, 'D', 'Reports'), other = path.join(d.work, 'E', 'Budget');
  const here = d.mk(d.work, 'F', 'Reports');                         // still exists: not a moved place
  d.conv(g1, 'g1a', g1, { mtime: now - 1 * DAY }); d.conv(g1, 'g1b', g1, { mtime: now - 3 * DAY });
  d.conv(g2, 'g2a', g2, { mtime: now - 5 * DAY });
  d.conv(g3, 'g3a', g3, { mtime: now - 2 * DAY });
  d.conv(g4, 'g4a', g4, { mtime: now - 9 * DAY });
  d.conv(other, 'oa', other, { mtime: now });
  d.conv(here, 'ha', here, { mtime: now });
  const r = d.cli(['find-conversations', folder]);
  assert.strictEqual(r.status, 0, r.stderr);
  const j = d.json('conversations-found.json');
  assert.ok(j, 'conversations-found.json written');
  assert.strictEqual(path.resolve(j.folder).toLowerCase(), path.resolve(folder).toLowerCase(), 'it names the folder asked about');
  assert.deepStrictEqual(j.places.map(p => path.resolve(p.old).toLowerCase()), [g1, g3, g2].map(p => path.resolve(p).toLowerCase()),
    'gone places with the same name (case ignored), newest first, at most 3');
  assert.strictEqual(j.places[0].count, 2, 'how many conversations');
  assert.ok(Math.abs(j.places[0].last - (now - DAY)) < 5000, 'the last one\'s time');
});

test('UT_ConversationsFollow_FindOwn (CF5): a folder with conversations of its own gets no places', () => {
  const d = sandbox('findown');
  const folder = d.mk(d.work, 'Reports');
  d.conv(folder, 'mine', folder);
  const g1 = path.join(d.work, 'A', 'Reports');
  d.conv(g1, 'g1a', g1);
  assert.strictEqual(d.cli(['find-conversations', folder]).status, 0);
  assert.deepStrictEqual(d.json('conversations-found.json').places, []);
});

test('UT_ConversationsFollow_FindDeclined (CF5, Interfaces): an old place declined for this folder is left out', () => {
  const d = sandbox('declined');
  const folder = d.mk(d.work, 'Reports');
  const g1 = path.join(d.work, 'A', 'Reports'), g2 = path.join(d.work, 'B', 'Reports');
  d.conv(g1, 'g1a', g1); d.conv(g2, 'g2a', g2);
  fs.writeFileSync(path.join(d.kivun, 'conversations-declined.json'), JSON.stringify({ pairs: [{ folder, old: g1 }] }));
  assert.strictEqual(d.cli(['find-conversations', folder]).status, 0);
  assert.deepStrictEqual(d.json('conversations-found.json').places.map(p => path.resolve(p.old).toLowerCase()), [path.resolve(g2).toLowerCase()]);
});

test('UT_ConversationsFollow_Quiet (CF6): no Claude Code folder at all: an empty answer, exit 0, nothing printed', () => {
  const d = sandbox('quiet');
  const folder = d.mk(d.work, 'Reports');
  const r = d.cli(['find-conversations', folder]);
  assert.strictEqual(r.status, 0);
  assert.strictEqual((r.stdout || '') + (r.stderr || ''), '');
  assert.deepStrictEqual(d.json('conversations-found.json').places, []);
  const b = d.cli(['bring-conversations', path.join(d.work, 'gone'), folder]);
  assert.strictEqual(b.status, 0);
  assert.strictEqual(d.json('conversations-copied.json').copied, 0);
});
