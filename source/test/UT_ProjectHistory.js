// Project history (docs/REQUIREMENTS-project-history.md, PH1-PH8): the list and the opening, in reopen-tabs.js.
// Runs in a sealed folder with a fixed clock; Claude Code's own files are a fake home folder (HOME), the launcher is a
// stand-in function, so nothing opens.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const fx = require('./codex-fixture');

const MODULE = path.join(fx.SOURCE, 'reopen-tabs.js');
const rt = require(MODULE);
const H = 3600 * 1000, DAY = 24 * H;
const NOW = new Date(2100, 0, 10, 9, 0).getTime();
const BOOT = NOW - 10 * 60 * 1000;

function sandbox(name, flags) {
  const d = fx.makeEnv('ph-' + name, { fakeCodex: false });
  fs.writeFileSync(path.join(d.kivun, 'config.txt'), 'RESPONSE_LANGUAGE=english\r\nCLAUDE_FLAGS=' + (flags || '') + '\r\n');
  d.home = path.join(d.root, 'home');
  fs.mkdirSync(path.join(d.home, '.claude', 'projects'), { recursive: true });
  d.project = n => { const p = path.join(d.work, n); fs.mkdirSync(p, { recursive: true }); return p; };
  // Claude Code's own list: ~/.claude.json "projects" keys, and a conversation file whose time is the last use.
  d.claude = (entries) => {
    const projects = {};
    entries.forEach((e, i) => {
      projects[e.key] = { allowedTools: [] };
      if (e.used) {
        // Windows folder names ignore case, so two spellings of one folder share this conversation folder.
        const dir = path.join(d.home, '.claude', 'projects', e.key.replace(/[^A-Za-z0-9]/g, '-'));
        fs.mkdirSync(dir, { recursive: true });
        const f = path.join(dir, 'conv-' + i + '.jsonl');
        fs.writeFileSync(f, '{}\n');
        fs.utimesSync(f, e.used / 1000, e.used / 1000);
      }
    });
    fs.writeFileSync(path.join(d.home, '.claude.json'), JSON.stringify({ numStartups: 3, projects }));
  };
  d.list = () => rt.historyList({ dir: d.kivun, home: d.home, now: NOW, bootMs: BOOT, tmp: path.join(d.root, 'tmp') });
  d.handoff = (flags1, env) => {
    if (flags1 != null) fs.writeFileSync(path.join(d.kivun, 'kivun-claude-flags.txt'), flags1);
    if (env != null) fs.writeFileSync(path.join(d.kivun, 'kivun-env.txt'), env);
  };
  d.read = n => { const p = path.join(d.kivun, n); return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null; };
  return d;
}
function launcher(d, taken) {
  return () => {
    taken.push({ workdir: d.read('kivun-workdir.txt'), flags: d.read('kivun-claude-flags.txt'), env: d.read('kivun-env.txt'),
      mark: d.read('kivun-reopen.txt') != null, startcmd: d.read('kivun-claude-startcmd.txt') });
    fs.rmSync(path.join(d.kivun, 'kivun-claude-flags.txt'), { force: true });
  };
}
const quick = { pauseMs: 0, pollMs: 5, takeTimeoutMs: 2000 };
const words = s => String(s).trim().split(/\s+/);
const history = d => JSON.parse(d.read('project-history.json')).projects;

test('UT_ProjectHistory_Recorded (PH5, PH8): each recorded tab adds or updates its folder, with its whole choices', () => {
  const d = sandbox('recorded');
  const a = d.project('alpha'), b = d.project('beta');
  d.handoff('--continue', 'K=1\r\n');
  rt.record({ dir: d.kivun, cwd: a, now: NOW - 3 * H, configFlags: '--model opus --effort high' });
  d.handoff('--permission-mode plan', '');
  rt.record({ dir: d.kivun, cwd: b, now: NOW - 2 * H, configFlags: '--model sonnet' });
  d.handoff('--resume 9', '');
  rt.record({ dir: d.kivun, cwd: a.toUpperCase(), now: NOW - H, configFlags: '--model opus' });
  const h = history(d);
  assert.strictEqual(h.length, 2, 'one entry per folder');
  assert.strictEqual(h[0].folder.toLowerCase(), a.toLowerCase(), 'newest first');
  assert.strictEqual(h[0].configFlags, '--model opus');
  assert.strictEqual(h[0].flags, '--resume 9');
  assert.strictEqual(h[0].last, NOW - H);
  assert.strictEqual(h[1].configFlags, '--model sonnet');
  const rec = fs.readdirSync(path.join(d.kivun, 'open-tabs')).map(n => rt.readRecord(path.join(d.kivun, 'open-tabs', n)));
  assert.ok(rec.every(t => typeof t.configFlags === 'string'), 'the record holds the settings the launcher read (PH8)');
});

test('UT_ProjectHistory_Cap (PH5): at most 50 folders are kept, the newest', () => {
  const d = sandbox('cap');
  for (let i = 0; i < 55; i++) {
    d.handoff('', '');
    rt.record({ dir: d.kivun, cwd: d.project('p' + i), now: NOW - (60 - i) * H, configFlags: '' });
  }
  const h = history(d);
  assert.strictEqual(h.length, 50);
  assert.ok(h[0].folder.endsWith('p54'));
  assert.ok(!h.some(e => e.folder.endsWith(path.sep + 'p0')), 'the oldest dropped');
});

test('UT_ProjectHistory_List (PH1): Claude Code\'s folders and Launchpad\'s, newest first, one row per folder', () => {
  const d = sandbox('list');
  const a = d.project('alpha'), b = d.project('beta'), c = d.project('gamma');
  const tmpProj = path.join(d.root, 'tmp', 'scratch');
  fs.mkdirSync(tmpProj, { recursive: true });
  d.claude([
    { key: a.replace(/\\/g, '/'), used: NOW - 5 * H },
    { key: a.replace(/\\/g, '/').toLowerCase(), used: NOW - 6 * H },          // the same folder written another way
    { key: b.replace(/\\/g, '/'), used: NOW - 1 * H },
    { key: path.join(d.work, 'gone').replace(/\\/g, '/'), used: NOW - 1 * H }, // deleted since
    { key: tmpProj.replace(/\\/g, '/'), used: NOW },                             // a temporary folder
  ]);
  d.handoff('', '');
  rt.record({ dir: d.kivun, cwd: c, now: NOW - 3 * H, configFlags: '' });
  const l = d.list();
  assert.deepStrictEqual(l.map(r => path.basename(r.folder)), ['beta', 'gamma', 'alpha']);
  assert.strictEqual(l[0].last, NOW - H);
  assert.strictEqual(l[2].last, NOW - 5 * H, 'the newest time of the two spellings');
  assert.ok(l.every(r => r.name && r.folder && typeof r.last === 'number'));
});

test('UT_ProjectHistory_Cap30 (PH1): at most 30 rows', () => {
  const d = sandbox('cap30');
  const entries = [];
  for (let i = 0; i < 35; i++) entries.push({ key: d.project('q' + i).replace(/\\/g, '/'), used: NOW - (40 - i) * H });
  d.claude(entries);
  const l = d.list();
  assert.strictEqual(l.length, 30);
  assert.strictEqual(path.basename(l[0].folder), 'q34');
});

test('UT_ProjectHistory_OpenNow (PH2): a folder whose tab is open in this Windows session says so', () => {
  const d = sandbox('opennow');
  const a = d.project('alpha'), b = d.project('beta');
  d.claude([{ key: a.replace(/\\/g, '/'), used: NOW - H }, { key: b.replace(/\\/g, '/'), used: NOW - 2 * H }]);
  d.handoff('', '');
  const rec = rt.record({ dir: d.kivun, cwd: a, now: NOW - 5 * 60 * 1000, configFlags: '' });
  rt.seen(rec, NOW - 60 * 1000);
  const l = d.list();
  assert.strictEqual(l.find(r => path.basename(r.folder) === 'alpha').openNow, true);
  assert.strictEqual(l.find(r => path.basename(r.folder) === 'beta').openNow, false);
});

test('UT_ProjectHistory_Unreadable (PH6): an unreadable Claude Code list leaves Launchpad\'s own history', () => {
  const d = sandbox('unreadable');
  const a = d.project('alpha');
  fs.writeFileSync(path.join(d.home, '.claude.json'), '{ "projects": { broken');
  d.handoff('', '');
  rt.record({ dir: d.kivun, cwd: a, now: NOW - H, configFlags: '' });
  const before = fs.readFileSync(path.join(d.home, '.claude.json'), 'utf8');
  const l = d.list();
  assert.deepStrictEqual(l.map(r => path.basename(r.folder)), ['alpha']);
  assert.strictEqual(fs.readFileSync(path.join(d.home, '.claude.json'), 'utf8'), before, 'Claude Code\'s file is never changed');
});

test('UT_ProjectHistory_Open (PH3, PH7, PH8): ticked folders open one at a time, own choices, last conversation, nothing typed', () => {
  const d = sandbox('open', '--model sonnet');
  const a = d.project('alpha'), b = d.project('beta');
  d.handoff('--resume 55', 'K=1\r\n');
  rt.record({ dir: d.kivun, cwd: a, now: NOW - 3 * H, configFlags: '--model opus --permission-mode plan' });
  fs.rmSync(path.join(d.kivun, 'open-tabs'), { recursive: true, force: true });   // its tab was closed since
  fs.writeFileSync(path.join(d.kivun, 'kivun-claude-startcmd.txt'), '/go');
  fs.writeFileSync(path.join(d.kivun, 'kivun-open-history.json'), JSON.stringify({ folders: [a, b] }));
  const taken = [];
  const res = rt.openHistory(Object.assign({ dir: d.kivun, now: NOW, launch: launcher(d, taken) }, quick));
  assert.strictEqual(taken.length, 2, JSON.stringify(taken));
  assert.strictEqual(taken[0].workdir, a);
  assert.deepStrictEqual(words(taken[0].flags), ['--model', 'opus', '--permission-mode', 'plan', '--continue'], 'its own choices');
  assert.strictEqual(taken[0].env, 'K=1\r\n');
  assert.strictEqual(taken[1].workdir, b);
  assert.deepStrictEqual(words(taken[1].flags), ['--model', 'sonnet', '--continue'], 'never opened by Launchpad: the last launch\'s settings');
  assert.strictEqual(taken[1].env, '');
  for (const t of taken) { assert.ok(t.mark, 'nothing is typed'); assert.strictEqual(t.startcmd, null); }
  assert.strictEqual(d.read('kivun-open-history.json'), null, 'the request is used once');
  assert.deepStrictEqual(res.opened, [a, b]);
  const log = d.read('reopen.log') || '';
  assert.match(log, /opened from project history .*alpha/);
  assert.match(log, /opened from project history .*beta/);
});

test('UT_ProjectHistory_OpenMissing (PH3, PH6): a ticked folder that is gone is skipped and logged; the rest open', () => {
  const d = sandbox('openmissing');
  const a = d.project('alpha');
  fs.writeFileSync(path.join(d.kivun, 'kivun-open-history.json'), JSON.stringify({ folders: [path.join(d.work, 'gone'), a] }));
  const taken = [];
  rt.openHistory(Object.assign({ dir: d.kivun, now: NOW, launch: launcher(d, taken) }, quick));
  assert.deepStrictEqual(taken.map(t => t.workdir), [a]);
  assert.match(d.read('reopen.log') || '', /skipped .*gone.*folder not found/);
});

test('UT_ProjectHistory_Cli (PH1, PH6): history-list writes the view the picker reads; a bad request opens nothing', () => {
  const d = sandbox('cli');
  const a = d.project('alpha');
  d.claude([{ key: a.replace(/\\/g, '/'), used: Date.now() - H }]);
  const tmp = path.join(d.root, 'tmp');
  fs.mkdirSync(tmp, { recursive: true });
  const env = Object.assign({}, d.env, { USERPROFILE: d.home, HOME: d.home, TEMP: tmp, TMP: tmp });
  const run = args => cp.spawnSync(process.execPath, [MODULE, ...args], { env, cwd: d.work, encoding: 'utf8', windowsHide: true, timeout: 60000 });
  const r = run(['history-list']);
  assert.strictEqual(r.status, 0, r.stderr);
  const view = JSON.parse(d.read('project-history-view.json'));
  assert.deepStrictEqual(view.projects.map(p => path.basename(p.folder)), ['alpha']);
  fs.writeFileSync(path.join(d.kivun, 'kivun-open-history.json'), 'not json');
  const r2 = run(['open-history']);
  assert.strictEqual(r2.status, 0);
  assert.strictEqual(d.read('kivun-workdir.txt'), null, 'nothing was handed to the launcher');
});

test('UT_ProjectHistory_Reopen (PH8): a tab reopened after a restart starts with its own whole choices', () => {
  const d = sandbox('reopen', '--model sonnet');
  const a = d.project('alpha');
  d.handoff('--continue', '');
  const rec = rt.record({ dir: d.kivun, cwd: a, now: NOW - 2 * H, configFlags: '--model opus --effort max' });
  rt.seen(rec, NOW - 2 * H);
  fs.writeFileSync(path.join(rec, 'keep'), '');
  const taken = [];
  rt.reopen(Object.assign({ dir: d.kivun, now: NOW, bootMs: BOOT, launch: launcher(d, taken) }, quick));
  assert.strictEqual(taken.length, 1);
  assert.deepStrictEqual(words(taken[0].flags), ['--model', 'opus', '--effort', 'max', '--continue'], 'not the last launch\'s --model sonnet');
});

test('UT_ProjectHistory_Launcher (PH8): a tab Launchpad opens for you uses only the choices handed to it', () => {
  const bat = fs.readFileSync(path.join(fx.SOURCE, 'claudecode-launchpad.bat'), 'utf8');
  const run = bat.slice(bat.search(/^:run_claude\b/m));
  const final = run.search(/set "FINAL_FLAGS=!CLAUDE_FLAGS!"/);
  assert.ok(final > 0);
  const after = run.slice(final, final + 600);
  assert.match(after, /if defined REOPENED set "FINAL_FLAGS=!ONE_TIME_FLAGS!"/, 'the reopen mark means: only the handed-over choices');
});
