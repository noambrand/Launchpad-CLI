// How the installer and the uninstaller find node.exe: one function, ResolveNodeExe (un.ResolveNodeExe
// in the uninstaller, from the same macro), used by every place that runs Node. In order: the three
// folders Node's installers use, then the first node.exe on PATH as `where.exe $PATH:node.exe` finds
// it (PATH only, not the current folder), and only then a bare "node".
// The function is cut out of the real script, compiled with makensis into a small silent installer and
// run with $PROGRAMFILES / $LOCALAPPDATA pointing into a sealed folder and a PATH set by the test.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = path.join(process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run'), 'nodeexe');
const NSI_FILE = process.env.KIVUN_NSI || path.resolve(SOURCE, '..', 'ClaudeCode_Launchpad_CLI_Setup.nsi');
const NSI = fs.readFileSync(NSI_FILE, 'utf8').replace(/\r\n/g, '\n');
const MAKENSIS = process.env.MAKENSIS || path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'NSIS', 'makensis.exe');
const SKIP = fs.existsSync(MAKENSIS) ? false : 'makensis not found (' + MAKENSIS + ')';
const SYS32 = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32');

function cut(text, start, end) {
  const i = text.indexOf(start);
  assert.ok(i >= 0, 'not found in the installer script: ' + start);
  const j = text.indexOf(end, i + start.length);
  assert.ok(j >= 0, 'end not found after: ' + start);
  return text.slice(i, j + end.length);
}
const MACRO = cut(NSI, '!macro RESOLVE_NODE_EXE un\n', '!macroend\n');
const seams = s => s.replace(/\$LOCALAPPDATA\b/g, '$TestLocal').replace(/\$PROGRAMFILES(64)?\b/g, '$TestProgramFiles');
// Every section and function of the real script, by its first line.
const blocks = () => NSI.split(/\n(?=(?:Section|Function) )/).filter(b => /^(Section|Function) /.test(b))
  .map(b => ({ head: b.split('\n')[0], body: b.slice(0, b.search(/\n(SectionEnd|FunctionEnd)\b/) + 1) }));

// ---------------------------------------------------------------- the script
test('UT_InstallerNodeExe_OneLookup: "node" and the three Node folders are set only inside ResolveNodeExe', () => {
  const outside = NSI.replace(MACRO, '');
  assert.doesNotMatch(outside, /StrCpy \$NodeExe /, 'no other place sets $NodeExe itself');
  assert.doesNotMatch(outside, /nodejs\\node\.exe/, 'no other place looks in the Node folders');
  assert.doesNotMatch(NSI, /FindNodeExe/);
  assert.strictEqual((MACRO.match(/StrCpy \$NodeExe "node"/g) || []).length, 1);
  assert.match(NSI, /\n!macroend\n!insertmacro RESOLVE_NODE_EXE ""\n!insertmacro RESOLVE_NODE_EXE "un\."\n/, 'an installer and an uninstaller copy');
  assert.match(MACRO, /^!macro RESOLVE_NODE_EXE un\nFunction \$\{un\}ResolveNodeExe\n/);
});

test('UT_InstallerNodeExe_EveryUserCalls: each section that runs Node finds it with ResolveNodeExe first', () => {
  // SecClaudeCode finds Node for itself and for the sections right after it (the Claude-only steps).
  const after = { 'Section "-Use Claude Code" SecAgentClaude': 'Section "!Install Claude Code (Required)" SecClaudeCode' };
  const users = blocks().filter(b => b.body.includes('"$NodeExe"') && !b.head.startsWith('Function ${un}ResolveNodeExe'));
  const heads = users.map(b => b.head);
  for (const want of ['SecClaudeCode', 'SecCodex', 'SecCopilot', 'SecAntigravity', 'SecCodexPlugin', 'SecCodexPluginOff', 'SecMoveOld', 'Section "Uninstall"']) {
    assert.ok(heads.some(h => h.endsWith(want) || h.startsWith(want)), want + ' runs Node');
  }
  for (const b of users) {
    if (after[b.head]) {
      assert.ok(NSI.indexOf(after[b.head]) < NSI.indexOf(b.head), b.head + ' comes after ' + after[b.head]);
      continue;
    }
    const call = b.head === 'Section "Uninstall"' ? 'Call un.ResolveNodeExe' : 'Call ResolveNodeExe';
    for (let at = b.body.indexOf('"$NodeExe"'); at >= 0; at = b.body.indexOf('"$NodeExe"', at + 1)) {
      assert.ok(b.body.lastIndexOf(call, at) >= 0, b.head + ': ' + call + ' before it runs "$NodeExe"');
    }
  }
  // Uninstall: both Node steps (Codex, Copilot) call it inside their own If, before running Node.
  const un = cut(NSI, 'Section "Uninstall"\n', '\nSectionEnd\n');
  for (const tool of ['configure-codex.js', 'configure-copilot.js']) {
    const at = un.indexOf('"$NodeExe" "$INSTDIR\\' + tool + '" uninstall');
    const c = un.lastIndexOf('    Call un.ResolveNodeExe\n', at);
    assert.ok(at > 0 && c > un.lastIndexOf('${If} ${FileExists} "$INSTDIR\\kivun-', at), tool + ': called in its own If');
  }
  // Nine calls in all: four agent sections, the Codex add-on (on and off), the old-folder move, the uninstaller's two.
  assert.strictEqual((NSI.match(/^\s*Call ResolveNodeExe$/gm) || []).length, 7);
  assert.strictEqual((NSI.match(/^\s*Call un\.ResolveNodeExe$/gm) || []).length, 2);
});

test('UT_InstallerNodeExe_Order: fixed folders, then where.exe by full path on $PATH: only, then "node"; $0-$3 kept', () => {
  const m = MACRO;
  const fixed = ['"$PROGRAMFILES64\\nodejs\\node.exe"', '"$PROGRAMFILES\\nodejs\\node.exe"', '"$LOCALAPPDATA\\Programs\\nodejs\\node.exe"'].map(p => m.indexOf('${FileExists} ' + p));
  assert.ok(fixed.every(i => i > 0) && fixed[0] < fixed[1] && fixed[1] < fixed[2], 'the three folders, in order');
  const where = m.indexOf("nsExec::ExecToStack /OEM '\"$SYSDIR\\where.exe\" $$PATH:node.exe'");
  assert.ok(where > fixed[2], 'where.exe by full path, PATH only ($$ is a literal $), after the folders');
  assert.ok(m.indexOf('StrCpy $NodeExe "node"') < where, '"node" is what is left when where.exe finds nothing');
  assert.ok(m.indexOf('StrCpy $NodeExe "$1"') > where, 'where.exe\'s first line wins');
  const pushes = (m.match(/^\s*Push \$\d$/gm) || []).map(l => l.trim());
  const pops = (m.match(/^\s*Pop \$\d$/gm) || []).map(l => l.trim()).slice(2);  // after the two pops of nsExec's results
  assert.deepStrictEqual(pushes, ['Push $0', 'Push $1', 'Push $2', 'Push $3']);
  assert.deepStrictEqual(pops, ['Pop $3', 'Pop $2', 'Pop $1', 'Pop $0']);
  assert.ok(!/[^\x00-\x7f]/.test(m), 'ASCII');
});

// ---------------------------------------------------------------- compiled and run
function testScript(out) {
  return [
    'Unicode True', '!include "LogicLib.nsh"',
    'Name "NodeExeTest"', 'OutFile "' + out + '"', 'RequestExecutionLevel user', 'SilentInstall silent', 'InstallDir "$TEMP\\unused"',
    'Var NodeExe', 'Var TestLocal', 'Var TestProgramFiles',
    'Function .onInit',
    '  ReadEnvStr $INSTDIR TEST_OUT', '  ReadEnvStr $TestLocal TEST_LOCALAPPDATA', '  ReadEnvStr $TestProgramFiles TEST_PROGRAMFILES',
    'FunctionEnd',
    seams(MACRO) + '!insertmacro RESOLVE_NODE_EXE ""',
    'Section "-test" SecTest',
    '  StrCpy $0 "r0"', '  StrCpy $1 "r1"', '  StrCpy $2 "r2"', '  StrCpy $3 "r3"',
    '  Call ResolveNodeExe',
    '  FileOpen $8 "$INSTDIR\\result.txt" w', '  FileWriteUTF16LE $8 "$NodeExe$\\r$\\n$0|$1|$2|$3"', '  FileClose $8',
    // What this process sees, for a failure message: its PATH, and where.exe's answer to it.
    '  ReadEnvStr $5 PATH', '  nsExec::ExecToStack /OEM \'"$SYSDIR\\where.exe" $$PATH:node.exe\'', '  Pop $6', '  Pop $7',
    '  FileOpen $8 "$INSTDIR\\seen.txt" w', '  FileWriteUTF16LE $8 "PATH=$5$\\nwhere=$6$\\noutput=$7"', '  FileClose $8',
    'SectionEnd',
  ].join('\r\n') + '\r\n';
}

let EXE = null;
function build() {
  if (EXE) return EXE;
  const dir = path.join(ROOT, 'nsis');
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  fs.mkdirSync(dir, { recursive: true });
  const exe = path.join(dir, 'nodeexe-test.exe'), script = path.join(dir, 'nodeexe-test.nsi');
  fs.writeFileSync(script, '\uFEFF' + testScript(exe));
  const r = cp.spawnSync(MAKENSIS, ['/V2', script], { encoding: 'utf8', windowsHide: true, timeout: 120000 });
  assert.strictEqual(r.status, 0, 'makensis failed:\n' + r.stdout + r.stderr);
  assert.ok(!/warning/i.test(r.stdout), 'makensis warnings:\n' + r.stdout);
  // Next to the installer, as a node.exe in Downloads would sit next to Setup.exe.
  fs.writeFileSync(path.join(dir, 'node.exe'), '');
  return (EXE = exe);
}

// A sealed folder (with a space). opts.fixed: which of the Node folders hold a node.exe ('pf', 'local');
// opts.path: folders (made here, each with a node.exe) for PATH, before System32. A node.exe also sits
// next to the test installer and in its current folder, where a bare name would be found first.
function run(name, opts) {
  const root = path.join(ROOT, name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const d = { root, out: path.join(root, 'out'), pf: path.join(root, 'Program Files'), lad: path.join(root, 'Local App Data'), here: path.join(root, 'Downloads') };
  for (const k of ['out', 'pf', 'lad', 'here']) fs.mkdirSync(d[k], { recursive: true });
  const touch = f => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, ''); return f; };
  if ((opts.fixed || []).includes('pf')) touch(path.join(d.pf, 'nodejs', 'node.exe'));
  if ((opts.fixed || []).includes('local')) touch(path.join(d.lad, 'Programs', 'nodejs', 'node.exe'));
  const pathDirs = (opts.path || []).map(p => { const dir = path.join(root, p); touch(path.join(dir, 'node.exe')); return dir; });
  const exe = build();
  touch(path.join(d.here, 'node.exe'));
  const env = Object.assign({}, process.env);
  for (const k of Object.keys(env)) if (/^path$/i.test(k)) delete env[k];
  Object.assign(env, { TEST_OUT: d.out, TEST_LOCALAPPDATA: d.lad, TEST_PROGRAMFILES: d.pf, PATH: [...pathDirs, SYS32].join(';') });
  const r = cp.spawnSync(exe, [], { cwd: d.here, env, windowsHide: true, timeout: 60000 });
  assert.strictEqual(r.status, 0, 'test installer ran: ' + (r.error && r.error.message));
  const [node, regs] = fs.readFileSync(path.join(d.out, 'result.txt'), 'utf16le').replace(/^\uFEFF/, '').split('\r\n');
  const seen = JSON.stringify(fs.readFileSync(path.join(d.out, 'seen.txt'), 'utf16le').replace(/^\uFEFF/, ''));
  return { node, regs, d, pathDirs, seen, besideSetup: path.join(path.dirname(exe), 'node.exe') };
}

test('UT_InstallerNodeExe_RunProgramFiles: Program Files\\nodejs comes first', { skip: SKIP }, () => {
  const r = run('pf', { fixed: ['pf', 'local'], path: ['on path'] });
  assert.strictEqual(r.node, path.join(r.d.pf, 'nodejs', 'node.exe'));
  assert.strictEqual(r.regs, 'r0|r1|r2|r3');
});

test('UT_InstallerNodeExe_RunLocalAppData: then %LOCALAPPDATA%\\Programs\\nodejs', { skip: SKIP }, () => {
  const r = run('local', { fixed: ['local'], path: ['on path'] });
  assert.strictEqual(r.node, path.join(r.d.lad, 'Programs', 'nodejs', 'node.exe'));
});

test('UT_InstallerNodeExe_RunPath: then the first node.exe on PATH, by full path (folders with spaces)', { skip: SKIP }, () => {
  const r = run('path', { path: ['first on path', 'second on path'] });
  assert.strictEqual(r.node.toLowerCase(), path.join(r.pathDirs[0], 'node.exe').toLowerCase(), r.seen);
  assert.strictEqual(r.regs, 'r0|r1|r2|r3', '$0-$3 kept on the where.exe path too');
});

test('UT_InstallerNodeExe_RunNotNextToSetup: a node.exe next to Setup.exe or in its current folder is never chosen', { skip: SKIP }, () => {
  const r = run('none', {});
  assert.strictEqual(r.node, 'node', 'nothing found on PATH or in the folders: the bare name');
  assert.ok(fs.existsSync(r.besideSetup) && fs.existsSync(path.join(r.d.here, 'node.exe')), 'both stand-ins were there');
  assert.strictEqual(r.regs, 'r0|r1|r2|r3');
});
