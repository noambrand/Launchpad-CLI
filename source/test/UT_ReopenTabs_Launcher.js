// The launcher's part of reopening the open projects after a restart (docs/REQUIREMENTS-reopen-after-restart.md, RR1,
// RR2, RR5, RR9, RR10, RR11). The first tests read the launcher; the rest run claudecode-launchpad.bat in a sealed folder
// with the stand-in claude.exe and wt.exe, and the stand-in in place of LaunchpadPicker.exe records the watcher's start.
'use strict';
const nodeTest = require('node:test');
const test = require('./standin-guard').test;   // skips where Smart App Control blocks the stand-in programs
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const h = require('./launcher/harness');

const LAUNCHER = fs.readFileSync(process.env.KIVUN_LAUNCHER_UNDER_TEST || path.join(h.SOURCE, 'claudecode-launchpad.bat'), 'utf8');
const TEMPLATE = fs.readFileSync(path.join(h.SOURCE, 'config.txt'), 'utf8');
const RUN = LAUNCHER.slice(LAUNCHER.search(/^:run_claude\b/m));   // the label, not the goto
const lines = s => s.split(/\r?\n/);
const firstLine = (s, re) => lines(s).findIndex(l => re.test(l) && !/^\s*REM\b/i.test(l));

nodeTest('UT_ReopenTabs_Launcher_Order (RR1): the tab is recorded before the launcher deletes the one-time choices', () => {
  const rec = firstLine(RUN, /reopen-tabs\.js"?\s+record/i);
  const del = firstLine(RUN, /del\s+"%~dp0kivun-claude-flags\.txt"/i);
  assert.ok(rec >= 0, 'the tab is recorded in the tab\'s part of the launcher');
  assert.ok(del >= 0);
  assert.ok(rec < del, 'recorded while the choices are still there');
});

nodeTest('UT_ReopenTabs_Launcher_Guarded (RR10, RR11): recording depends on the setting and on the files being there', () => {
  assert.match(RUN, /"%%A"=="REOPEN_AFTER_RESTART"/, 'the tab reads the setting from config.txt');
  const recLine = lines(RUN)[firstLine(RUN, /reopen-tabs\.js"?\s+record/i)];
  const block = RUN.slice(0, RUN.indexOf(recLine));
  assert.match(block.slice(-800), /REOPEN_AFTER_RESTART/, 'only when the setting is not false');
  assert.match(block.slice(-800), /exist\s+"[^"]*reopen-tabs\.js"/i, 'only when the script is there');
  assert.match(RUN, /exist\s+"[^"]*LaunchpadPicker\.exe"/i, 'the watcher only when the program is there');
  assert.match(RUN, /start\s+""\s+"[^"]*LaunchpadPicker\.exe"\s+--tab-watch\s+"!REOPEN_REC!"/i, 'the watcher gets the record');
  assert.doesNotMatch(RUN, /powershell/i, 'no PowerShell');
});

nodeTest('UT_ReopenTabs_Launcher_NothingTyped (RR5): a reopened tab gets no startup command', () => {
  const mark = firstLine(RUN, /kivun-reopen\.txt/i);
  const inject = firstLine(RUN, /inject-startup-cmd\.js/i);
  assert.ok(mark >= 0, 'the launcher looks for the reopen mark');
  assert.ok(mark < inject, 'before the startup command would be typed');
  const markBlock = RUN.slice(RUN.indexOf(lines(RUN)[mark]), RUN.indexOf(lines(RUN)[inject]));
  assert.match(markBlock, /del\s+"%~dp0kivun-claude-startcmd\.txt"/i, 'a waiting startup command is dropped');
  assert.match(markBlock, /del\s+"%~dp0kivun-reopen\.txt"/i, 'the mark is used once');
});

function setup(config, flags, extra) {
  return d => {
    fs.writeFileSync(path.join(d.kivun, 'config.txt'), config != null ? config : TEMPLATE);
    fs.copyFileSync(path.join(h.SOURCE, 'reopen-tabs.js'), path.join(d.kivun, 'reopen-tabs.js'));
    fs.copyFileSync(path.join(h.buildStandIns(), 'wt.exe'), path.join(d.kivun, 'LaunchpadPicker.exe'));   // the windowless stand-in
    const p = path.join(d.work, 'project');
    fs.mkdirSync(p, { recursive: true });
    fs.writeFileSync(path.join(d.kivun, 'kivun-workdir.txt'), p, 'utf8');
    if (flags != null) fs.writeFileSync(path.join(d.kivun, 'kivun-claude-flags.txt'), flags, 'utf8');
    if (extra) extra(d);
  };
}
const recordsOf = r => {
  const dir = path.join(r.kivunDir || '', 'open-tabs');
  return fs.existsSync(dir) ? fs.readdirSync(dir).map(n => path.join(dir, n)) : [];
};
function run(id, config, flags, extra) {
  let dirs = null;
  const r = h.runCase({ id, setup: d => { dirs = d; setup(config, flags, extra)(d); }, args: () => ['READFILE'] }, LAUNCHER);
  r.kivunDir = dirs.kivun;
  return r;
}
const watchers = r => r.standIns.filter(x => x.name === 'launchpadpicker').map(x => x.args);

test('UT_ReopenTabs_Launcher_Records (RR1): a picker launch records the tab and starts its watcher', () => {
  const r = run('rr1-records', null, '--model opus --resume 55');
  const recs = recordsOf(r);
  assert.strictEqual(recs.length, 1, 'one record');
  const tab = JSON.parse(fs.readFileSync(path.join(recs[0], 'tab.json'), 'utf8'));
  assert.match(tab.folder, /[\\/]project$/);
  assert.strictEqual(tab.flags, '--model opus --resume 55');
  const w = watchers(r);
  assert.strictEqual(w.length, 1, JSON.stringify(r.standIns.map(x => x.name)));
  assert.strictEqual(w[0][0], '--tab-watch');
  assert.ok(/open-tabs/i.test(w[0][1]), w[0][1]);
  assert.ok(r.standIns.some(x => x.name === 'claude'), 'Claude still starts');
});

test('UT_ReopenTabs_Launcher_Off (RR10): with REOPEN_AFTER_RESTART=false no record and no watcher', () => {
  const r = run('rr10-off', TEMPLATE + '\r\nREOPEN_AFTER_RESTART=false\r\n', '--continue');
  assert.strictEqual(recordsOf(r).length, 0);
  assert.strictEqual(watchers(r).length, 0);
  assert.ok(r.standIns.some(x => x.name === 'claude'), 'Claude still starts');
});

test('UT_ReopenTabs_Launcher_Reopened (RR5): with the reopen mark the startup command is not typed', () => {
  const r = run('rr5-mark', null, '--continue', d => {
    fs.writeFileSync(path.join(d.kivun, 'kivun-reopen.txt'), '');
    fs.writeFileSync(path.join(d.kivun, 'kivun-claude-startcmd.txt'), '/go');
  });
  assert.ok(!r.stubs.some(s => s.stub === 'inject-startup-cmd.js'), 'nothing typed');
  assert.ok(r.standIns.some(x => x.name === 'claude'));
  assert.strictEqual(fs.existsSync(path.join(r.kivunDir, 'kivun-reopen.txt')), false, 'the mark is used once');
});

test('UT_ReopenTabs_Launcher_NoScript (RR11): without reopen-tabs.js the launch is exactly as before', () => {
  const r = run('rr11-noscript', null, '--continue', d => fs.rmSync(path.join(d.kivun, 'reopen-tabs.js')));
  assert.strictEqual(recordsOf(r).length, 0);
  assert.strictEqual(watchers(r).length, 0);
  assert.ok(r.standIns.some(x => x.name === 'claude'));
});
