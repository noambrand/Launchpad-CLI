// ";" is legal in a Windows folder name, and Windows Terminal reads a ";" anywhere in its arguments as
// the start of another command, even inside quotes; "\;" is a plain ";". So the launcher hands
// Windows Terminal the tab title and the folder with every ";" escaped, and one new-tab only. The
// helpers that match the title Windows Terminal shows (auto-continue.js, dedupe-launch-tab.js) get the
// plain name. The "Folder not found" tab prints the folder through folder-not-found.js, with the folder
// as an argument, never inside a cmd command line.
// Uses the wt.exe stand-in (it records its arguments; nothing opens on screen).
'use strict';
const test = require('./standin-guard').test;   // skips a test that needs stand-in programs where Smart App Control blocks them
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const h = require('./launcher/harness');
const ch = require('./launcher/codex-harness');
const cph = require('./launcher/copilot-harness');

const LAUNCHER = path.join(h.SOURCE, 'claudecode-launchpad.bat');
const launcher = fs.readFileSync(LAUNCHER, 'utf8');
const esc = s => s.split(';').join('\\;');
const Z = "\u200B";   // the invisible mark around the Claude tab title (see the launcher)
const folder = (d, name) => { const p = path.join(d.work, name); fs.mkdirSync(p, { recursive: true }); return p; };
const argAfter = (args, flag) => args[args.indexOf(flag) + 1];

// The wt.exe arguments of one Claude launch, plus the helper stubs' calls.
function claudeLaunch(id, setup, args) {
  const d = h.makeSandbox(id, launcher);
  fs.copyFileSync(path.join(h.SOURCE, 'config.txt'), path.join(d.kivun, 'config.txt'));
  fs.copyFileSync(path.join(h.SOURCE, 'folder-not-found.js'), path.join(d.kivun, 'folder-not-found.js'));
  const si = h.buildStandIns();
  fs.copyFileSync(path.join(si, 'wt.exe'), path.join(d.bin, 'wt.exe'));
  fs.copyFileSync(path.join(si, 'claude.exe'), path.join(d.bin, 'claude.exe'));
  const ctx = setup(d);
  h.runBat(LAUNCHER_IN(d), args(d, ctx), { cwd: d.user, env: h.baseEnv(d) });
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1500); // detached wscript stubs finish
  return { d, ctx, wt: h.readStandIns(d.log).filter(r => r.name === 'wt'), stubs: h.readStubs(d.stubs) };
}
const LAUNCHER_IN = d => path.join(d.kivun, 'claudecode-launchpad.bat');

test('UT_Security_WtSemicolon_Claude: a folder named a;b gives one tab, title a\\;b and -d ...\\a\\;b; the helpers get the plain name', () => {
  const r = claudeLaunch('WS01-claude', d => {
    fs.appendFileSync(path.join(d.kivun, 'config.txt'), '\r\nAUTO_CONTINUE=true\r\n');
    return { p: folder(d, 'a;b') };
  }, (d, c) => [c.p]);
  assert.strictEqual(r.wt.length, 1);
  const a = r.wt[0].args;
  assert.strictEqual(a.filter(x => x === 'new-tab').length, 1);
  assert.strictEqual(argAfter(a, '--title'), Z + 'a\\;b' + Z);
  assert.strictEqual(argAfter(a, '-d'), esc(r.ctx.p));
  assert.deepStrictEqual(a.slice(a.indexOf('--') + 1), [LAUNCHER_IN(r.d), '--run']);
  const call = n => r.stubs.find(s => s.stub === n);
  assert.deepStrictEqual(call('auto-continue.js').args, [Z + 'a;b' + Z, r.ctx.p]);
  assert.deepStrictEqual(call('dedupe-launch-tab.js').args, [Z + 'a;b' + Z, r.ctx.p]);
});

test('UT_Security_WtSemicolon_LeadingSemicolon: a folder whose name starts with ; is escaped too (\\\\; reads back as \\;)', () => {
  const r = claudeLaunch('WS02-lead', d => ({ p: folder(d, ';lead') }), (d, c) => [c.p]);
  assert.strictEqual(argAfter(r.wt[0].args, '-d'), r.ctx.p.slice(0, -';lead'.length) + '\\;lead');
  assert.strictEqual(argAfter(r.wt[0].args, '--title'), Z + '\\;lead' + Z);
});

test('UT_Security_WtSemicolon_Codex: OPEN-CODEX on a folder named c;d gives one tab with the escaped title and folder', () => {
  let p;
  const r = ch.runCodexCase({ id: 'WS03-codex', skipPhase2: true, setup: d => fs.writeFileSync(path.join(d.kivun, 'config.txt'), 'TERMINAL_COLOR=kivun\r\n'),
    args: d => ['OPEN-CODEX', p = folder(d, 'c;d')] });
  assert.ok(r.wt, 'a tab was opened');
  assert.strictEqual(r.wt.args.filter(x => x === 'new-tab').length, 1);
  assert.strictEqual(argAfter(r.wt.args, '--title'), 'c\\;d');
  assert.strictEqual(argAfter(r.wt.args, '-d'), esc(p));
});

test('UT_Security_WtSemicolon_Copilot: OPEN-COPILOT on a folder named e;f gives one tab with the escaped title and folder', () => {
  let p;
  const r = cph.runCopilotCase({ id: 'WS04-copilot', skipPhase2: true, setup: d => fs.writeFileSync(path.join(d.kivun, 'config.txt'), 'TERMINAL_COLOR=kivun\r\n'),
    args: d => ['OPEN-COPILOT', p = folder(d, 'e;f')] });
  assert.ok(r.wt, 'a tab was opened');
  assert.strictEqual(r.wt.args.filter(x => x === 'new-tab').length, 1);
  assert.strictEqual(argAfter(r.wt.args, '--title'), 'e\\;f');
  assert.strictEqual(argAfter(r.wt.args, '-d'), esc(p));
});

test('UT_Security_WtSemicolon_FolderNotFound: a missing folder named gone&x;y is printed by folder-not-found.js, not by cmd', () => {
  const r = claudeLaunch('WS05-missing', d => {
    const p = path.join(d.work, 'gone&x;y');
    fs.writeFileSync(path.join(d.kivun, 'kivun-workdir.txt'), p, 'utf8');
    return { p };
  }, () => ['READFILE']);
  assert.strictEqual(r.wt.length, 1);
  const a = r.wt[0].args;
  assert.strictEqual(argAfter(a, '--title'), 'Folder not found');
  assert.deepStrictEqual(a.slice(a.indexOf('--') + 1), ['cscript.exe', '//nologo', '//U', path.join(r.d.kivun, 'folder-not-found.js'), esc(r.ctx.p)]);
  assert.ok(!r.wt[0].commandLine.includes('cmd /c'), 'no cmd command line');
  assert.ok(!h.readStandIns(r.d.log).some(x => x.name === 'claude'), 'Claude is not started');
});

test('UT_Security_WtSemicolon_MessageScript: folder-not-found.js prints any folder name, & ; ! % ^ included; right-to-left words in reading order', () => {
  // cscript //U writes UTF-16 to a console or a file (a pipe gets nothing), so stdout is a file here.
  // The folders are made-up names under the test folder; none is opened.
  fs.mkdirSync(h.ROOT, { recursive: true });
  const outFile = path.join(h.ROOT, 'folder-not-found-out.txt');
  const base = path.join(h.ROOT, 'not-there');
  const cases = [
    [base + '\\gone&calc;x', base + '\\gone&calc;x'],
    // The terminal draws left to right: a Hebrew run is printed reversed so it reads right to left.
    [base + '\\פרויקט!%PATH%^(1)', base + '\\טקיורפ!%PATH%^(1)'],
    [base + '\\פרויקט חדש\\src 2', base + '\\שדח טקיורפ\\src 2'],
    [base + '\\مشروع;x', base + '\\عورشم;x'],
  ];
  for (const [name, shown] of cases) {
    const fd = fs.openSync(outFile, 'w');
    cp.spawnSync(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'cscript.exe'),
      ['//nologo', '//U', path.join(h.SOURCE, 'folder-not-found.js'), name], { stdio: ['pipe', fd, 'pipe'], input: '\r\n', windowsHide: true });
    fs.closeSync(fd);
    const out = fs.readFileSync(outFile).toString('utf16le');
    assert.ok(out.split(/\r?\n/).includes('    ' + shown), JSON.stringify(out));
    assert.match(out, /This folder could not be opened:/);
  }
});

test('UT_Security_WtSemicolon_Static: every tab launch uses the escaped title and folder; no cmd /c message; the installer ships the script', () => {
  const lines = launcher.split(/\r?\n/);
  const tabs = lines.filter(l => /^start "" wt\.exe .*--maximized new-tab/.test(l));
  assert.strictEqual(tabs.length, 4, 'claude, codex, copilot, agy');
  for (const t of tabs) {
    assert.match(t, /--title "\u200B?([!%])WT_TAB:;=\\;\1\u200B?"/);   // Claude's has the invisible marks
    assert.match(t, /-d "([!%])WORK_DIR:;=\\;\1"/);
  }
  assert.match(launcher, /-- cscript\.exe \/\/nologo \/\/U "!SCRIPT_DIR!folder-not-found\.js" "!WORK_DIR:;=\\;!"/);
  assert.ok(!/cmd \/c "echo/i.test(launcher), 'no message built into a cmd /c command line');
  const nsi = fs.readFileSync(path.join(h.REPO, 'ClaudeCode_Launchpad_CLI_Setup.nsi'), 'utf8');
  assert.match(nsi, /^\s*File "source\\folder-not-found\.js"\s*$/m);
});
