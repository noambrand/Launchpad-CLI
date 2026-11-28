// install.cmd /node and /git on a PC without winget: the official installer that curl downloads runs
// only when its SHA-256 is the pinned one. Otherwise the file is deleted, the user is told, and
// install.cmd exits 11, which the installer reports. Also: the curl settings install.cmd writes ask
// for ssl-revoke-best-effort from curl 7.70 on, and ssl-no-revoke before that.
//
// install.cmd runs for real, from a copy whose download URL points at a local file (file:///), so
// nothing is downloaded. The Node MSI is run by install-node-elevated.js, here a stand-in that records
// its call. The Git installer is stood in for by a copy of this node.exe that a --require script
// (NODE_OPTIONS) turns into a program that records its call, so no window or UAC prompt opens. For the
// curl versions, the copy reads the version line from a file instead of asking curl.exe; this PC's own
// curl.exe is asked in UT_DownloadHash_Curlrc_ThisPC.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const REPO = path.resolve(SOURCE, '..');
const ROOT = path.join(process.env.KIVUN_TEST_ROOT || path.join(REPO, '.test-run'), 'dlhash');
const NSI_FILE = process.env.KIVUN_NSI || path.join(REPO, 'ClaudeCode_Launchpad_CLI_Setup.nsi');
const NSI = fs.readFileSync(NSI_FILE, 'utf8').replace(/\r\n/g, '\n');
const INSTALL_CMD = fs.readFileSync(path.join(SOURCE, 'install.cmd'), 'utf8');
const SYS = process.env.SystemRoot || 'C:\\Windows';
const SYS32 = path.join(SYS, 'System32');
const HASH_EXIT = 11;

function rmrf(p) { fs.rmSync(p, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
const sha256 = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function pin(name) {
  const m = INSTALL_CMD.match(new RegExp('^set "' + name + '=(.*)"\\r$', 'm'));
  assert.ok(m, name + ' is set in install.cmd');
  return m[1];
}
function sub(label) {
  const i = INSTALL_CMD.indexOf('\r\n' + label + '\r\n');
  assert.ok(i >= 0, label);
  return INSTALL_CMD.slice(i, INSTALL_CMD.indexOf('\r\ngoto :eof\r\n\r\n', i));
}
// A path that can go into a cmd `set` line and into NODE_OPTIONS as it is.
const plain = p => { assert.ok(!/[\s%!^&"]/.test(p), 'test path without spaces or cmd characters: ' + p); return p; };
const fileUrl = p => 'file:///' + plain(p).replace(/\\/g, '/');

// Turns a copy of node.exe into the stand-in Git installer: records its arguments in STANDIN_LOG and
// exits 0 before Node would read its first argument as a script.
const STANDIN_JS = "require('fs').appendFileSync(process.env.STANDIN_LOG, 'git-setup|' + process.argv.slice(1).join('|') + '\\n');\n" +
  'process.exit(0);\n';
// The stand-in install-node-elevated.js, run by cscript: records its arguments and exits 0.
const ELEVATED_JS = [
  'var sh = WScript.CreateObject("WScript.Shell");',
  'var fso = new ActiveXObject("Scripting.FileSystemObject");',
  'var f = fso.OpenTextFile(sh.ExpandEnvironmentStrings("%STANDIN_LOG%"), 8, true);',
  'var a = []; for (var i = 0; i < WScript.Arguments.length; i++) a.push(WScript.Arguments(i));',
  'f.WriteLine("elevated|" + a.join("|")); f.Close();',
  'WScript.Quit(0);',
].join('\r\n') + '\r\n';

// One copy of this node.exe for the Git tests (see STANDIN_JS).
let NODE_COPY = null;
function nodeCopy() {
  if (NODE_COPY) return NODE_COPY;
  const dir = path.join(ROOT, 'git-standin');
  rmrf(dir);
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(process.execPath, path.join(dir, 'git-standin.exe'));
  fs.writeFileSync(path.join(dir, 'standin.js'), STANDIN_JS);
  return (NODE_COPY = { exe: path.join(dir, 'git-standin.exe'), options: '--require "' + plain(path.join(dir, 'standin.js')).replace(/\\/g, '/') + '"' });
}

// A sealed folder: a copy of install.cmd (written by withInstallCmd), the stand-in elevation helper,
// and a `reg` that finds nothing, so the registry PATH (where this PC's own Node and Git are) stays out.
function sandbox(name) {
  const root = path.join(ROOT, name);
  rmrf(root);
  const d = { root, kivun: path.join(root, 'lad', 'LaunchpadAI'), noReg: path.join(root, 'no-reg'), tmp: path.join(root, 'tmp'), log: path.join(root, 'standin.log') };
  for (const k of ['kivun', 'noReg', 'tmp']) fs.mkdirSync(d[k], { recursive: true });
  fs.writeFileSync(path.join(d.noReg, 'reg.cmd'), '@exit /b 1\r\n');
  fs.writeFileSync(path.join(d.kivun, 'install-node-elevated.js'), ELEVATED_JS);
  return d;
}
// opts.url replaces <what>_URL (so nothing is downloaded), opts.hash replaces <what>_SHA256, and
// opts.curlVersion makes the curl version check read that version line instead of asking curl.exe.
const CURL_VERSION_CMD = "'curl.exe -q --version 2^>nul'";
function withInstallCmd(d, what, opts) {
  let text = INSTALL_CMD;
  if (opts.curlVersion !== undefined) {
    const file = path.join(d.root, 'curl-version.txt');
    fs.writeFileSync(file, 'curl ' + opts.curlVersion + ' (Windows) libcurl/' + opts.curlVersion + ' Schannel WinIDN\r\nRelease-Date: 2020-01-01\r\n');
    assert.strictEqual(text.split(CURL_VERSION_CMD).length, 2, 'one curl version check');
    text = text.replace(CURL_VERSION_CMD, "'type \"" + plain(file) + "\" 2^>nul'");
  }
  for (const [key, value] of [['URL', opts.url], ['SHA256', opts.hash]]) {
    if (value === undefined) continue;
    const before = text;
    text = text.replace(new RegExp('^set "' + what + '_' + key + '=.*\\r$', 'm'), 'set "' + what + '_' + key + '=' + value + '"\r');
    assert.notStrictEqual(text, before, what + '_' + key + ' replaced');
  }
  fs.writeFileSync(path.join(d.kivun, 'install.cmd'), text);
  return d;
}

// Runs install.cmd with System32 on PATH (no Node, Git or winget).
function run(d, args, extra) {
  const home = path.join(d.root, 'home');
  fs.mkdirSync(home, { recursive: true });
  const env = Object.assign({
    SystemRoot: SYS, windir: SYS, ComSpec: path.join(SYS32, 'cmd.exe'), PATHEXT: '.COM;.EXE;.BAT;.CMD',
    PATH: [d.noReg, SYS32].join(';'),
    USERPROFILE: home, LOCALAPPDATA: path.dirname(d.kivun), TEMP: d.tmp, TMP: d.tmp, STANDIN_LOG: d.log,
  }, extra || {});
  const line = '/d /s /c ""' + path.join(d.kivun, 'install.cmd') + '"' + args.map(a => ' "' + a + '"').join('') + '"';
  const r = cp.spawnSync(env.ComSpec, [line], { env, cwd: d.root, encoding: 'utf8', windowsHide: true, windowsVerbatimArguments: true, timeout: 180000 });
  const read = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
  return {
    status: r.status, stdout: (r.stdout || '') + (r.stderr || ''),
    log: read(path.join(d.kivun, 'install-log.txt')),
    standin: read(d.log).split(/\r?\n/).filter(Boolean),
    curlrc: read(path.join(d.kivun, '.curlrc')),
  };
}

// ---------------------------------------------------------------- the script
test('UT_DownloadHash_Pins: NODE_SHA256 and GIT_SHA256 are 64 hex digits, right after the URL of the file they are for', () => {
  const lines = INSTALL_CMD.split('\r\n');
  for (const what of ['NODE', 'GIT']) {
    assert.match(pin(what + '_SHA256'), /^[0-9a-f]{64}$/);
    const url = lines.findIndex(l => l.startsWith('set "' + what + '_URL='));
    const hash = lines.findIndex(l => l.startsWith('set "' + what + '_SHA256='));
    assert.strictEqual(hash, url + 2, what + '_SHA256 two lines after ' + what + '_URL');
    assert.match(lines[hash - 1], /^REM SHA-256 of .* - update together with the version\.$/);
  }
  // The comment names the file the URL downloads, for the pinned version, and where the hash comes from.
  const node = pin('NODE_VERSION'), git = pin('GIT_VERSION');
  assert.ok(pin('NODE_URL').endsWith('/v%NODE_VERSION%/node-v%NODE_VERSION%-x64.msi'));
  assert.ok(pin('GIT_URL').endsWith('/v%GIT_VERSION%.windows.1/Git-%GIT_VERSION%-64-bit.exe'));
  assert.ok(INSTALL_CMD.includes('REM SHA-256 of node-v' + node + '-x64.msi, from https://nodejs.org/dist/v' + node + '/SHASUMS256.txt - '));
  assert.ok(INSTALL_CMD.includes('REM SHA-256 of Git-' + git + '-64-bit.exe, from https://github.com/git-for-windows/git/releases/tag/v' + git + '.windows.1 - '));
});

test('UT_DownloadHash_CheckedBeforeRun: each download is checked right after curl, before anything runs it', () => {
  for (const [label, file, sha, runs] of [
    [':install_node', 'node-setup.msi', 'NODE_SHA256', 'cscript.exe //Nologo //B "%~dp0install-node-elevated.js"'],
    [':install_git', 'git-setup.exe', 'GIT_SHA256', '"%TEMP_DIR%\\git-setup.exe" /VERYSILENT'],
  ]) {
    const s = sub(label);
    const curl = s.indexOf('curl.exe -L -o "%TEMP_DIR%\\' + file + '"');
    const check = s.indexOf('call :check_sha256');
    assert.ok(curl > 0 && check > curl, label + ': curl, then the check');
    assert.ok(s.indexOf(runs) > check, label + ': the check comes before ' + runs);
    assert.strictEqual(s.indexOf(runs), s.lastIndexOf(runs), label + ': one place runs it');
    assert.match(s.slice(curl, check), new RegExp('set "KV_FILE=%TEMP_DIR%\\\\' + esc(file) + '"\\r\\n\\s*set "KV_SHA256=%' + sha + '%"\\r\\n\\s*$'));
    assert.match(s.slice(check), /^call :check_sha256\r\n\s*if errorlevel 1 \(\r\n(\s*call :say "[^"]*"\r\n)+\s*set "EXIT_CODE=11"\r\n\s*goto :eof\r\n\s*\)/);
  }
  // The path and the hash reach PowerShell only through the environment; a failed check deletes the file.
  const at = INSTALL_CMD.indexOf('\r\n:check_sha256\r\n');
  assert.ok(at >= 0, ':check_sha256');
  const fn = INSTALL_CMD.slice(at, INSTALL_CMD.indexOf('\r\nexit /b 1\r\n', at) + '\r\nexit /b 1'.length).split('\r\n').filter(Boolean);
  assert.match(fn[1], /^"%SystemRoot%\\System32\\WindowsPowerShell\\v1\.0\\powershell\.exe" -NoProfile -Command "[^"]*" >> "%KIVUN_LOG%" 2>&1$/);
  const ps = fn[1].match(/-Command "([^"]*)"/)[1];
  assert.match(ps, /Get-FileHash -Algorithm SHA256 -LiteralPath \$env:KV_FILE/);
  assert.match(ps, /\(\$h -eq \$env:KV_SHA256\)\) \{ exit 0 \}/);
  assert.doesNotMatch(ps, /[%!]/, 'no cmd variable inside the PowerShell command');
  assert.deepStrictEqual(fn.slice(2), ['if not errorlevel 1 goto :eof', 'del /f /q "!KV_FILE!" >nul 2>&1', 'exit /b 1']);
});

test('UT_DownloadHash_InstallerMessages: the installer explains exit code 11 for Node.js and for Git', () => {
  for (const [sec, msg] of [
    ['Section "!Install Node.js (Required)" SecNodeJS', 'Node.js was not installed: the downloaded installer is not the file Node.js published, so Launchpad deleted it without running it.'],
    ['Section "Install Git (Optional)" SecGit', 'Git was not installed: the downloaded installer is not the file Git for Windows published, so Launchpad deleted it without running it.'],
  ]) {
    const i = NSI.indexOf(sec + '\n');
    assert.ok(i >= 0, sec);
    const s = NSI.slice(i, NSI.indexOf('\nSectionEnd', i));
    const m = s.match(/\$\{ElseIf\} \$0 == 11\n\s*MessageBox MB_OK\|MB_ICONEXCLAMATION "([^"]*)" \/SD IDOK\n/);
    assert.ok(m, sec + ': a message for 11');
    assert.ok(m[1].startsWith(msg), m[1]);
    assert.ok(m[1].includes('$INSTDIR\\install-log.txt'));
    assert.ok(s.indexOf('${ElseIf} $0 == 11') < s.indexOf('${ElseIf} $0 != 0'), '11 is handled before the general failure');
    assert.ok(!/[^\x00-\x7f]/.test(m[0]), 'ASCII');
  }
});

// ---------------------------------------------------------------- run for real: Node.js
test('UT_DownloadHash_NodeWrongHash: a download that does not match is not run and install.cmd exits 11', () => {
  const d = sandbox('node-wrong');
  const stub = path.join(d.root, 'node-stub.msi');
  fs.writeFileSync(stub, 'not the Node.js installer\r\n');
  const r = run(withInstallCmd(d, 'NODE', { url: fileUrl(stub) }), ['/node']);
  assert.strictEqual(r.status, HASH_EXIT, r.stdout);
  assert.deepStrictEqual(r.standin, [], 'install-node-elevated.js never ran');
  assert.match(r.stdout, /\[Node\.js\] ERROR: the downloaded installer is not the file Node\.js published, so it was deleted without running it\./);
  assert.match(r.stdout, /\[Node\.js\] Check the internet connection and run this installer again, or install Node\.js from https:\/\/nodejs\.org\//);
  assert.match(r.log, new RegExp('SHA-256 of .*node-setup\\.msi is ' + sha256(stub).toUpperCase() + ', expected ' + pin('NODE_SHA256')));
  assert.ok(!fs.existsSync(path.join(d.tmp, 'ClaudeCodeSetup', 'node-setup.msi')));
});

test('UT_DownloadHash_NodeRightHash: a download with the pinned SHA-256 (lower case, as published) is run', () => {
  const d = sandbox('node-right');
  const stub = path.join(d.root, 'node-stub.msi');
  fs.writeFileSync(stub, 'stand-in for the Node.js installer\r\n');
  const r = run(withInstallCmd(d, 'NODE', { url: fileUrl(stub), hash: sha256(stub) }), ['/node']);
  assert.strictEqual(r.status, 0, r.stdout);
  assert.strictEqual(r.standin.length, 1, r.stdout);
  assert.match(r.standin[0], /^elevated\|.*\\ClaudeCodeSetup\\node-setup\.msi\|.*\\node-msi\.log$/i);
  assert.match(r.stdout, /\[Node\.js\] Installed\./);
});

test('UT_DownloadHash_NodeNoFile: when curl fails, nothing runs and install.cmd exits 10 (could not install)', () => {
  const d = sandbox('node-missing');
  const r = run(withInstallCmd(d, 'NODE', { url: fileUrl(path.join(d.root, 'not-there.msi')) }), ['/node']);
  // curl fails on a missing file:/// (exit 37), which is the earlier "could not install" path (10).
  assert.strictEqual(r.status, 10, r.stdout);
  assert.deepStrictEqual(r.standin, []);
});

// ---------------------------------------------------------------- run for real: Git
test('UT_DownloadHash_GitWrongHash: a Git installer that does not match is not run and install.cmd exits 11', () => {
  const nc = nodeCopy();
  const d = sandbox('git-wrong');
  const r = run(withInstallCmd(d, 'GIT', { url: fileUrl(nc.exe) }), ['/git'], { NODE_OPTIONS: nc.options });
  assert.strictEqual(r.status, HASH_EXIT, r.stdout);
  assert.deepStrictEqual(r.standin, [], 'git-setup.exe never ran');
  assert.match(r.stdout, /\[Git\] ERROR: the downloaded installer is not the file Git for Windows published, so it was deleted without running it\./);
  assert.match(r.stdout, /install Git from https:\/\/git-scm\.com\//);
  assert.match(r.log, new RegExp('SHA-256 of .*git-setup\\.exe is [0-9A-F]{64}, expected ' + pin('GIT_SHA256')));
});

test('UT_DownloadHash_GitRightHash: a Git installer with the pinned SHA-256 is run, silently', () => {
  const nc = nodeCopy();
  const d = sandbox('git-right');
  const r = run(withInstallCmd(d, 'GIT', { url: fileUrl(nc.exe), hash: sha256(nc.exe) }), ['/git'], { NODE_OPTIONS: nc.options });
  assert.strictEqual(r.status, 0, r.stdout);
  assert.strictEqual(r.standin.length, 1, r.stdout);
  // (Node turns the first argument into a full path, C:\VERYSILENT.)
  assert.match(r.standin[0], /^git-setup\|[^|]*VERYSILENT\|\/NORESTART\|\/NOCANCEL\|\/SP-\|/);
  assert.match(r.stdout, /\[Git\] Installed\./);
});

// ---------------------------------------------------------------- the curl settings
const curlrcRevoke = text => text.split(/\r?\n/).filter(l => /revoke/.test(l));

for (const [version, want] of [
  ['7.55.1', 'ssl-no-revoke'], ['7.69.1', 'ssl-no-revoke'], ['7.70.0', 'ssl-revoke-best-effort'],
  ['7.83.1', 'ssl-revoke-best-effort'], ['8.13.0', 'ssl-revoke-best-effort'], ['10.0.0', 'ssl-revoke-best-effort'],
  ['not-a-version', 'ssl-no-revoke'],
]) {
  test(`UT_DownloadHash_Curlrc_${version}: curl ${version} gets ${want}`, () => {
    const r = run(withInstallCmd(sandbox('curlrc-' + version), 'NODE', { curlVersion: version }), []);
    assert.strictEqual(r.status, 0, r.stdout);
    assert.deepStrictEqual(curlrcRevoke(r.curlrc), [want], r.curlrc);
    assert.match(r.curlrc, /^http1\.1\r\nretry = 5\r\nretry-all-errors\r\nretry-delay = 2\r\n[a-z-]+\r\nconnect-timeout = 30\r\n$/);
  });
}

test('UT_DownloadHash_Curlrc_NoCurl: without curl.exe, ssl-no-revoke', () => {
  const d = withInstallCmd(sandbox('curlrc-none'), 'NODE', {});
  // Only the folders cmd and the version check need, without System32's curl.exe.
  const r = run(d, [], { PATH: d.noReg });
  assert.strictEqual(r.status, 0, r.stdout);
  assert.deepStrictEqual(curlrcRevoke(r.curlrc), ['ssl-no-revoke']);
});

test("UT_DownloadHash_Curlrc_ThisPC: this PC's own curl.exe gets the option its version takes", () => {
  const v = cp.spawnSync(path.join(SYS32, 'curl.exe'), ['-q', '--version'], { encoding: 'utf8', windowsHide: true });
  const m = /^curl (\d+)\.(\d+)/.exec(v.stdout || '');
  const want = m && (Number(m[1]) > 7 || (Number(m[1]) === 7 && Number(m[2]) >= 70)) ? 'ssl-revoke-best-effort' : 'ssl-no-revoke';
  const d = withInstallCmd(sandbox('curlrc-real'), 'NODE', {});
  const r = run(d, []);
  assert.strictEqual(r.status, 0, r.stdout);
  assert.deepStrictEqual(curlrcRevoke(r.curlrc), [want], (v.stdout || '').split('\n')[0]);
});

test('UT_DownloadHash_TextFile: install.cmd stays CRLF and ASCII', () => {
  const b = fs.readFileSync(path.join(SOURCE, 'install.cmd')).toString('latin1');
  assert.ok(!/[^\x00-\x7f]/.test(b));
  assert.ok(!/(^|[^\r])\n/.test(b));
});
