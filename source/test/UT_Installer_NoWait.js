// A program that is busy never holds up the install (docs/REQUIREMENTS-installer-no-wait.md, IW1 to IW4). The announcement is
// cut out of the real installer script and compiled into a small silent installer, which runs next to two stand-in programs
// with invisible windows: one that doesn't respond and one that writes down what it hears.
// LAUNCHPAD_SIGN_WITH=<script> signs the small programs before they run, for a PC that blocks unsigned ones.
'use strict';
const guard = require('./standin-guard'), test = guard.test;
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const fx = require('./codex-fixture');

const NSI = process.env.KIVUN_NSI || path.resolve(fx.SOURCE, '..', 'ClaudeCode_Launchpad_CLI_Setup.nsi');
const MAKENSIS = process.env.MAKENSIS || path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'NSIS', 'makensis.exe');
const CSC = path.join(process.env.WINDIR || 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
const SKIP = fs.existsSync(MAKENSIS) && fs.existsSync(CSC) ? false : 'makensis or csc not found';
const DIR = path.join(fx.ROOT, 'nsis-nowait');
const WINDOWS = 40, LIMIT = 15000;
const script = () => fs.readFileSync(NSI, 'utf8').replace(/\r\n/g, '\n');
const macro = () => { const m = /!macro ANNOUNCE_ENVIRONMENT\n[\s\S]*?!macroend\n/.exec(script()); assert.ok(m, 'ANNOUNCE_ENVIRONMENT'); return m[0]; };

const STANDIN = `using System; using System.IO; using System.Threading; using System.Windows.Forms; using System.Runtime.InteropServices;
class Hears : NativeWindow { public string Log;
  protected override void WndProc(ref Message m) {
    if (m.Msg == 0x1A && m.LParam != IntPtr.Zero) File.AppendAllText(Log, Marshal.PtrToStringUni(m.LParam) + "\\n");
    base.WndProc(ref m); } }
static class P { [STAThread] static void Main(string[] a) {
  int n = int.Parse(a[2]); var keep = new Hears[n];
  for (int i = 0; i < n; i++) { keep[i] = new Hears { Log = a[1] + ".heard" }; keep[i].CreateHandle(new CreateParams { Caption = "Launchpad test" }); }
  new System.Threading.Timer(_ => Environment.Exit(0), null, 90000, -1);
  File.WriteAllText(a[1] + ".ready", "");
  if (a[0] == "busy") Thread.Sleep(90000); else Application.Run(); GC.KeepAlive(keep); } }`;

function make(tool, args, exe) {
  const r = cp.spawnSync(tool, args, { encoding: 'utf8', windowsHide: true, timeout: 60000 });
  assert.strictEqual(r.status, 0, path.basename(tool) + ' failed:\n' + r.stdout + r.stderr);
  if (process.env.LAUNCHPAD_SIGN_WITH) assert.strictEqual(cp.spawnSync('bash', [process.env.LAUNCHPAD_SIGN_WITH, exe], { windowsHide: true, timeout: 60000 }).status, 0, 'signing ' + exe);
  return exe;
}
function build() {
  guard.check();
  fx.rmrf(DIR);
  fs.mkdirSync(DIR, { recursive: true });
  const cs = path.join(DIR, 'standin.cs'), nsi = path.join(DIR, 'announce.nsi'), standin = path.join(DIR, 'standin.exe'), exe = path.join(DIR, 'announce.exe');
  fs.writeFileSync(cs, STANDIN);
  fs.writeFileSync(nsi, '\uFEFF' + ['Unicode True', '!include "LogicLib.nsh"', '!include "WinMessages.nsh"', 'Name "NoWait"', 'OutFile "' + exe + '"', 'RequestExecutionLevel user', 'SilentInstall silent',
    macro(), 'Section', '  StrCpy $0 "7"', '  !insertmacro ANNOUNCE_ENVIRONMENT', '  ${If} $0 != "7"', '    SetErrorLevel 9', '  ${EndIf}', 'SectionEnd'].join('\r\n') + '\r\n');
  return { standin: make(CSC, ['/nologo', '/target:winexe', '/out:' + standin, cs], standin), exe: make(MAKENSIS, ['/V2', nsi], exe) };
}
async function until(ok, ms, what) {
  for (const end = Date.now() + ms; !ok();) { assert.ok(Date.now() < end, what); await new Promise(r => setTimeout(r, 50)); }
}

test('UT_NoWait_Busy (IW1, IW2, IW4): a busy program with ' + WINDOWS + ' windows holds nothing up, and the others hear it', { skip: SKIP }, async () => {
  const { standin, exe } = build(), started = [];
  const start = (kind, n) => { const f = path.join(DIR, kind); started.push(cp.spawn(standin, [kind, f, String(n)], { stdio: 'ignore', windowsHide: true })); return f; };
  try {
    const busy = start('busy', WINDOWS), open = start('open', 1);
    await until(() => fs.existsSync(busy + '.ready') && fs.existsSync(open + '.ready'), 20000, 'the stand-in programs started');
    const t0 = Date.now(), run = cp.spawn(exe, [], { stdio: 'ignore', windowsHide: true });
    started.push(run);
    let code;
    run.on('exit', c => { code = c; });
    await until(() => code !== undefined, LIMIT, 'the announcement took longer than ' + LIMIT / 1000 + ' seconds');
    assert.strictEqual(code, 0, 'the result of the step before it is kept');
    await until(() => fs.existsSync(open + '.heard'), 2000, 'the responding program heard nothing');
    assert.ok(fs.readFileSync(open + '.heard', 'utf8').split('\n').includes('Environment'));
    assert.ok(started[0].exitCode === null, 'the busy program is still open');
    console.log('announcement: ' + (Date.now() - t0) + ' ms');
  } finally { for (const p of started) p.kill(); }
});

test('UT_NoWait_Everywhere (IW3): all three announcements go this way', () => {
  const t = script(), rest = t.replace(macro(), '').split('\n').filter(l => !/^\s*;/.test(l));
  assert.deepStrictEqual(rest.filter(l => /HWND_BROADCAST|WM_SETTINGCHANGE/.test(l)), [], 'an announcement outside the macro');
  const uses = rest.map((l, i) => /!insertmacro ANNOUNCE_ENVIRONMENT/.test(l) ? i : -1).filter(i => i >= 0);
  const section = i => rest.slice(0, i).reverse().find(l => /^Section /.test(l));
  assert.deepStrictEqual(uses.map(i => /SecCore|SecClaudeCode|"Uninstall"/.exec(section(i))[0]), ['SecCore', 'SecClaudeCode', '"Uninstall"']);
});
