// Reopen the open projects after a restart (docs/REQUIREMENTS-reopen-after-restart.md, RR1, RR3-RR8, RR10-RR13).
// Runs reopen-tabs.js in a sealed folder with a fixed clock; the launcher is a stand-in function and the startup entry
// goes to a log file (LAUNCHPAD_REG_LOG), so nothing opens and the registry is never touched.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const fx = require('./codex-fixture');

const MODULE = path.join(fx.SOURCE, 'reopen-tabs.js');
const rt = require(MODULE);
const H = 3600 * 1000, DAY = 24 * H;
const NOW = new Date(2100, 0, 10, 9, 0).getTime();
const BOOT = NOW - 10 * 60 * 1000;   // Windows started 10 minutes ago

function sandbox(name, config) {
  const d = fx.makeEnv('rt-' + name, { fakeCodex: false });
  fs.writeFileSync(path.join(d.kivun, 'config.txt'), config != null ? config : 'RESPONSE_LANGUAGE=english\r\nCLAUDE_FLAGS=\r\n');
  d.regLog = path.join(d.root, 'reg.log');
  d.env.LAUNCHPAD_REG_LOG = d.regLog;
  d.project = name2 => { const p = path.join(d.work, name2); fs.mkdirSync(p, { recursive: true }); return p; };
  d.handoff = (flags, env) => {
    if (flags != null) fs.writeFileSync(path.join(d.kivun, 'kivun-claude-flags.txt'), flags);
    if (env != null) fs.writeFileSync(path.join(d.kivun, 'kivun-env.txt'), env);
  };
  d.records = () => fs.existsSync(path.join(d.kivun, 'open-tabs')) ? fs.readdirSync(path.join(d.kivun, 'open-tabs')) : [];
  d.cli = (args, cwd) => cp.spawnSync(process.execPath, [MODULE, ...args], { env: d.env, cwd: cwd || d.work, encoding: 'utf8', windowsHide: true, timeout: 60000 });
  d.config = () => fs.readFileSync(path.join(d.kivun, 'config.txt'), 'utf8');
  d.reg = () => fs.existsSync(d.regLog) ? fs.readFileSync(d.regLog, 'utf8') : '';
  d.log = () => fs.existsSync(path.join(d.kivun, 'reopen.log')) ? fs.readFileSync(path.join(d.kivun, 'reopen.log'), 'utf8') : '';
  return d;
}
// A kept record made the way the launcher makes it, then aged: seenMs is when its tab was last seen open.
function kept(d, folder, flags, seenMs, extra) {
  d.handoff(flags != null ? flags : '', (extra && extra.env) || '');
  const rec = rt.record({ dir: d.kivun, cwd: folder, now: seenMs });
  assert.ok(rec, 'recorded');
  rt.seen(rec, seenMs);
  if (extra && extra.keep) fs.writeFileSync(path.join(rec, 'keep'), '');
  return rec;
}
// A stand-in launcher: it takes the hand-off the way the real launcher's tab does (reads, then deletes the flags file).
function launcher(d, taken) {
  return () => {
    const read = n => { const p = path.join(d.kivun, n); return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null; };
    taken.push({ workdir: read('kivun-workdir.txt'), flags: read('kivun-claude-flags.txt'), env: read('kivun-env.txt'),
      mark: read('kivun-reopen.txt') != null, startcmd: read('kivun-claude-startcmd.txt') });
    fs.rmSync(path.join(d.kivun, 'kivun-claude-flags.txt'), { force: true });
  };
}
const quick = { pauseMs: 0, pollMs: 5, takeTimeoutMs: 2000 };

test('UT_ReopenTabs_Record (RR1): a tab is recorded with its folder, its launch choices and its environment', () => {
  const d = sandbox('record');
  const p = d.project('site');
  d.handoff('--model opus --permission-mode plan --effort high --continue', 'API_BASE=https://x\r\n');
  const rec = rt.record({ dir: d.kivun, cwd: p, now: NOW });
  assert.ok(rec && fs.existsSync(rec), 'a record folder');
  assert.strictEqual(path.dirname(rec), path.join(d.kivun, 'open-tabs'), 'under open-tabs');
  const tab = rt.readRecord(rec);
  assert.strictEqual(tab.folder, p);
  assert.strictEqual(tab.flags, '--model opus --permission-mode plan --effort high --continue');
  assert.strictEqual(tab.env, 'API_BASE=https://x\r\n');
  assert.ok(fs.existsSync(path.join(d.kivun, 'kivun-claude-flags.txt')), 'the launcher\'s hand-off file is left for the launcher');
  const rec2 = rt.record({ dir: d.kivun, cwd: d.project('other'), now: NOW });
  assert.notStrictEqual(rec2, rec, 'one record per tab');
  assert.strictEqual(d.records().length, 2);
});

test('UT_ReopenTabs_RecordCli (RR1, RR11): the launcher\'s call records the folder it runs in and prints the record', () => {
  const d = sandbox('cli');
  const p = d.project('app');
  d.handoff('--model sonnet', '');
  const r = d.cli(['record'], p);
  assert.strictEqual(r.status, 0, r.stderr);
  const rec = r.stdout.trim();
  assert.ok(rec && fs.existsSync(rec), r.stdout);
  assert.strictEqual(rt.readRecord(rec).folder.toLowerCase(), p.toLowerCase());
  // A broken hand-off never fails the launch: still exit 0.
  fs.rmSync(path.join(d.kivun, 'open-tabs'), { recursive: true, force: true });
  fs.writeFileSync(path.join(d.kivun, 'open-tabs'), 'a file where the folder should be');
  const bad = d.cli(['record'], p);
  assert.strictEqual(bad.status, 0, 'never fails the launch');
  assert.strictEqual(bad.stdout.trim(), '', 'no record, nothing printed');
});

test('UT_ReopenTabs_RecordOff (RR10): with REOPEN_AFTER_RESTART=false nothing is recorded', () => {
  const d = sandbox('off', 'RESPONSE_LANGUAGE=english\r\nREOPEN_AFTER_RESTART=false\r\n');
  assert.strictEqual(rt.record({ dir: d.kivun, cwd: d.project('x'), now: NOW }), null);
  assert.strictEqual(d.records().length, 0);
  const r = d.cli(['record'], d.project('y'));
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.stdout.trim(), '');
  assert.strictEqual(rt.isOn(d.kivun), false);
  assert.strictEqual(rt.isOn(sandbox('on-default').kivun), true, 'no line means on');
});

test('UT_ReopenTabs_Continue (RR4): any conversation choice becomes "continue the last one"; every other choice stays', () => {
  const f = rt.continueFlags;
  const words = s => s.trim().split(/\s+/);
  assert.deepStrictEqual(words(f('--model opus --resume 1234-abcd --effort high')), ['--model', 'opus', '--effort', 'high', '--continue']);
  assert.deepStrictEqual(words(f('--resume')), ['--continue']);
  assert.deepStrictEqual(words(f('-r 1234-abcd --model sonnet')), ['--model', 'sonnet', '--continue']);
  assert.deepStrictEqual(words(f('--resume=1234-abcd')), ['--continue']);
  assert.deepStrictEqual(words(f('-c --permission-mode plan')), ['--permission-mode', 'plan', '--continue']);
  assert.deepStrictEqual(words(f('--continue')), ['--continue'], 'never twice');
  assert.deepStrictEqual(words(f('')), ['--continue'], 'a new conversation becomes the last one');
  assert.deepStrictEqual(words(f('--model opus --advisor fable')), ['--model', 'opus', '--advisor', 'fable', '--continue']);
});

test('UT_ReopenTabs_Reopen (RR3, RR4, RR5): kept tabs reopen one at a time, in their folders, with their choices, nothing typed', () => {
  const d = sandbox('reopen');
  const a = d.project('alpha'), b = d.project('beta');
  kept(d, a, '--model opus --resume 77', NOW - 2 * H, { env: 'K=1\r\n' });
  kept(d, b, '--permission-mode plan', NOW - 2 * H + 60000);
  fs.writeFileSync(path.join(d.kivun, 'kivun-claude-startcmd.txt'), '/some-command');
  const taken = [];
  const res = rt.reopen(Object.assign({ dir: d.kivun, now: NOW, bootMs: BOOT, launch: launcher(d, taken) }, quick));
  assert.strictEqual(taken.length, 2, JSON.stringify(taken));
  assert.strictEqual(taken[0].workdir, a, 'in the order they were opened');
  assert.deepStrictEqual(taken[0].flags.trim().split(/\s+/), ['--model', 'opus', '--continue']);
  assert.strictEqual(taken[0].env, 'K=1\r\n');
  assert.strictEqual(taken[1].workdir, b);
  assert.deepStrictEqual(taken[1].flags.trim().split(/\s+/), ['--permission-mode', 'plan', '--continue']);
  assert.strictEqual(taken[1].env, '', 'a tab without variables gets none (no leftover from another launch)');
  for (const t of taken) {
    assert.ok(t.mark, 'the launcher is told this is a reopen (RR5: no startup command)');
    assert.strictEqual(t.startcmd, null, 'no startup command is waiting to be typed');
  }
  assert.strictEqual(d.records().length, 0, 'the kept records go once their tabs opened');
  assert.strictEqual(res.opened.length, 2);
});

test('UT_ReopenTabs_StillOpen (RR2, RR3): a record from this Windows session without the shutdown mark is not reopened', () => {
  const d = sandbox('stillopen');
  const live = kept(d, d.project('live'), '', BOOT + 5 * 60 * 1000);                 // its tab may well be open now
  const signedOut = kept(d, d.project('signedout'), '', BOOT + 6 * 60 * 1000, { keep: true }); // signed out, kept
  const taken = [];
  rt.reopen(Object.assign({ dir: d.kivun, now: NOW, bootMs: BOOT, launch: launcher(d, taken) }, quick));
  assert.deepStrictEqual(taken.map(t => path.basename(t.workdir)), ['signedout']);
  assert.ok(fs.existsSync(live), 'a tab that may be open keeps its record');
  assert.ok(!fs.existsSync(signedOut), 'the reopened one is gone');
});

test('UT_ReopenTabs_Recent (RR6): a record not seen in the last 4 days is not reopened and is removed', () => {
  const d = sandbox('recent');
  const old = kept(d, d.project('old'), '', NOW - 4 * DAY - H);
  kept(d, d.project('weekend'), '', NOW - 3 * DAY - 20 * H);
  const taken = [];
  rt.reopen(Object.assign({ dir: d.kivun, now: NOW, bootMs: BOOT, launch: launcher(d, taken) }, quick));
  assert.deepStrictEqual(taken.map(t => path.basename(t.workdir)), ['weekend']);
  assert.ok(!fs.existsSync(old), 'removed');
  assert.match(d.log(), /old/);
});

test('UT_ReopenTabs_MissingFolder (RR7, RR13): a missing folder is skipped and named in the log; the others open', () => {
  const d = sandbox('missing');
  const gone = d.project('gone');
  kept(d, gone, '', NOW - H);
  kept(d, d.project('here'), '', NOW - H + 1000);
  fs.rmSync(gone, { recursive: true, force: true });
  const taken = [];
  rt.reopen(Object.assign({ dir: d.kivun, now: NOW, bootMs: BOOT, launch: launcher(d, taken) }, quick));
  assert.deepStrictEqual(taken.map(t => path.basename(t.workdir)), ['here']);
  const log = d.log();
  assert.match(log, /gone/);
  assert.match(log, /not found|does not exist|missing/i);
  assert.match(log, /here/);
  assert.strictEqual(d.records().length, 0);
});

test('UT_ReopenTabs_OnePerFolder (RR8): two kept tabs in one folder reopen as one, the one seen last', () => {
  const d = sandbox('dupe');
  const p = d.project('shared');
  kept(d, p, '--model sonnet', NOW - 3 * H);
  kept(d, p + '\\', '--model opus', NOW - 2 * H);
  const taken = [];
  rt.reopen(Object.assign({ dir: d.kivun, now: NOW, bootMs: BOOT, launch: launcher(d, taken) }, quick));
  assert.strictEqual(taken.length, 1, JSON.stringify(taken));
  assert.match(taken[0].flags, /--model opus/);
  assert.strictEqual(d.records().length, 0);
});

test('UT_ReopenTabs_NotTaken (RR4, RR11): when the launcher does not take a tab, the rest wait for the next sign-in', () => {
  const d = sandbox('nottaken');
  kept(d, d.project('one'), '', NOW - 2 * H);
  kept(d, d.project('two'), '', NOW - H);
  let calls = 0;
  const res = rt.reopen(Object.assign({ dir: d.kivun, now: NOW, bootMs: BOOT, launch: () => { calls++; } }, quick, { takeTimeoutMs: 50 }));
  assert.strictEqual(calls, 1, 'stops after the first tab was not taken');
  assert.strictEqual(res.opened.length, 0);
  assert.strictEqual(d.records().length, 2, 'nothing is lost');
});

test('UT_ReopenTabs_Log (RR13): one line per tab, the last 200 kept', () => {
  const d = sandbox('log');
  fs.writeFileSync(path.join(d.kivun, 'reopen.log'), Array.from({ length: 250 }, (_, i) => 'old line ' + i).join('\r\n') + '\r\n');
  kept(d, d.project('p1'), '', NOW - H);
  rt.reopen(Object.assign({ dir: d.kivun, now: NOW, bootMs: BOOT, launch: launcher(d, []) }, quick));
  const lines = d.log().split(/\r?\n/).filter(Boolean);
  assert.strictEqual(lines.length, 200);
  assert.match(lines[lines.length - 1], /p1/);
  assert.match(lines[lines.length - 1], /open/i);
});

test('UT_ReopenTabs_OnOff (RR10, RR11): off removes the sign-in entry and every record; on brings the entry back', () => {
  const d = sandbox('onoff');
  kept(d, d.project('a'), '', NOW - H);
  const off = d.cli(['off']);
  assert.strictEqual(off.status, 0, off.stderr);
  assert.match(d.config(), /^REOPEN_AFTER_RESTART=false\r?$/m);
  assert.match(d.config(), /^RESPONSE_LANGUAGE=english\r?$/m, 'the other lines stay');
  assert.strictEqual(d.records().length, 0);
  assert.match(d.reg(), /delete/i);
  assert.match(d.reg(), /HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run/);
  assert.match(d.reg(), /ClaudeCode Launchpad reopen/);
  fs.writeFileSync(d.regLog, '');
  const on = d.cli(['on']);
  assert.strictEqual(on.status, 0, on.stderr);
  assert.match(d.config(), /^REOPEN_AFTER_RESTART=true\r?$/m);
  assert.strictEqual((d.config().match(/REOPEN_AFTER_RESTART=/g) || []).length, 1, 'one line');
  const reg = d.reg();
  assert.match(reg, /add/i);
  assert.match(reg, /ClaudeCode Launchpad reopen/);
  assert.ok(reg.includes(path.join(d.kivun, 'LaunchpadPicker.exe')), 'Launchpad\'s own program');
  assert.match(reg, /--reopen/);
  assert.doesNotMatch(reg, /powershell|wscript|mshta|cscript/i, 'no script host at sign-in');
});

test('UT_ReopenTabs_InstallUninstall (RR10, RR12): install adds the entry only when on; uninstall removes the entry and the records', () => {
  const on = sandbox('inst-on');
  assert.strictEqual(on.cli(['install']).status, 0);
  assert.match(on.reg(), /add/i);
  kept(on, on.project('open-during-update'), '', NOW - H);
  assert.strictEqual(on.cli(['install']).status, 0);
  assert.strictEqual(on.records().length, 0, 'an update stops the watchers, so their records go (RR12)');
  const off = sandbox('inst-off', 'REOPEN_AFTER_RESTART=false\r\n');
  assert.strictEqual(off.cli(['install']).status, 0);
  assert.doesNotMatch(off.reg(), /\badd\b/i);
  assert.match(off.config(), /REOPEN_AFTER_RESTART=false/, 'install never changes the choice');
  const un = sandbox('uninst');
  kept(un, un.project('a'), '', NOW - H);
  assert.strictEqual(un.cli(['uninstall']).status, 0);
  assert.match(un.reg(), /delete/i);
  assert.strictEqual(un.records().length, 0);
});

test('UT_ReopenTabs_NothingKept (RR4): with no kept tab the sign-in step opens nothing and exits', () => {
  const d = sandbox('nothing');
  const taken = [];
  const res = rt.reopen(Object.assign({ dir: d.kivun, now: NOW, bootMs: BOOT, launch: launcher(d, taken) }, quick));
  assert.strictEqual(taken.length, 0);
  assert.strictEqual(res.opened.length, 0);
  assert.strictEqual(fs.existsSync(path.join(d.kivun, 'kivun-reopen.txt')), false, 'no mark left behind');
});
