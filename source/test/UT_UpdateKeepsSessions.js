// An install or update keeps the open sessions running (docs/REQUIREMENTS-update-keeps-sessions.md, UK1-UK6).
// The behaviour tests run apply-wt-settings.js against a sealed copy of Windows Terminal's settings.json
// (LOCALAPPDATA points into the test folder). They refuse to run a script that still closes programs, so the
// tests themselves can never close this PC's terminal windows.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const REPO = path.resolve(SOURCE, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(REPO, '.test-run');
const SCRIPT = path.join(SOURCE, 'apply-wt-settings.js');
const KILL_WT = /(taskkill|Stop-Process|\.Terminate\(|process\.kill\()[^\n]*(WindowsTerminal|OpenConsole|wt\.exe|claude|codex|copilot|antigravity|agy)/i;

// Every file the installer ships or runs: the installer script and the source folder's scripts (tests excluded).
function installerFiles() {
  const out = [path.join(REPO, 'ClaudeCode_Launchpad_CLI_Setup.nsi')];
  for (const f of fs.readdirSync(SOURCE)) {
    if (/\.(js|cmd|bat|wsf|vbs|hta)$/i.test(f)) out.push(path.join(SOURCE, f));
  }
  return out;
}

test('UT_UpdateKeepsSessions_NoKill (UK1): nothing the installer runs closes Windows Terminal or an agent', () => {
  const hits = [];
  for (const f of installerFiles()) {
    const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/);
    lines.forEach((l, i) => { if (KILL_WT.test(l)) hits.push(path.basename(f) + ':' + (i + 1) + ': ' + l.trim()); });
  }
  assert.deepStrictEqual(hits, []);
});

const WANT = {
  commandline: '"%LOCALAPPDATA%\\LaunchpadAI\\claudecode-launchpad.bat" --run',
  cursorShape: 'bar',
  scrollbarState: 'visible',
  suppressApplicationTitle: true,
};

function sandbox(name, settingsText) {
  const lad = path.join(ROOT, 'uk', name);
  fs.rmSync(lad, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const dir = path.join(lad, 'Packages', 'Microsoft.WindowsTerminal_8wekyb3d8bbwe', 'LocalState');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'settings.json');
  fs.writeFileSync(file, settingsText);
  const old = new Date(Date.now() - 3600 * 1000);
  fs.utimesSync(file, old, old);
  return { lad, dir, file };
}
function run(lad) {
  const src = fs.readFileSync(SCRIPT, 'utf8');
  if (/taskkill|Stop-Process|\.Terminate\(/i.test(src)) {
    assert.fail('apply-wt-settings.js still closes programs (UK1); not run, so this test cannot close the terminals on this PC');
  }
  const env = Object.assign({}, process.env, { LOCALAPPDATA: lad });
  return cp.spawnSync(process.execPath, [SCRIPT], { env, windowsHide: true, timeout: 20000, encoding: 'utf8' });
}
const backups = dir => fs.readdirSync(dir).filter(f => f.startsWith('settings.json.backup_'));
const settingsWith = profile => JSON.stringify({ profiles: { list: [profile, { name: 'PowerShell', guid: '{x}' }] } }, null, 4);

test('UT_UpdateKeepsSessions_NoChangeNoWrite (UK2): settings already right are not touched', () => {
  const text = settingsWith(Object.assign({ name: 'ClaudeCode Launchpad CLI', source: 'ClaudeCodeLaunchpad', font: { face: 'Consolas', size: 12 } }, WANT));
  const s = sandbox('nochange', text);
  const before = fs.statSync(s.file).mtimeMs;
  const r = run(s.lad);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(fs.readFileSync(s.file, 'utf8'), text, 'same bytes');
  assert.strictEqual(fs.statSync(s.file).mtimeMs, before, 'same modified time');
  assert.deepStrictEqual(backups(s.dir), [], 'no backup when nothing is written');
});

test('UT_UpdateKeepsSessions_ChangeWritten (UK2, UK4): a key that differs is written, after a backup', () => {
  const s = sandbox('change', settingsWith({ name: 'ClaudeCode Launchpad CLI', source: 'ClaudeCodeLaunchpad', cursorShape: 'filledBox' }));
  const r = run(s.lad);
  assert.strictEqual(r.status, 0, r.stderr);
  const profile = JSON.parse(fs.readFileSync(s.file, 'utf8')).profiles.list.find(p => p.source === 'ClaudeCodeLaunchpad');
  for (const k of Object.keys(WANT)) assert.strictEqual(profile[k], WANT[k], k);
  assert.ok(profile.font, 'a font when none was set');
  assert.strictEqual(backups(s.dir).length, 1, 'one backup before the write');
});

test('UT_UpdateKeepsSessions_Unreadable (UK4): a settings.json that cannot be read stays untouched', () => {
  const text = '{ "profiles": { "list": [ { "name": "ClaudeCode Launchpad CLI", ';
  const s = sandbox('unreadable', text);
  const r = run(s.lad);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(fs.readFileSync(s.file, 'utf8'), text);
});

test('UT_UpdateKeepsSessions_Section6 (UK5, PO1): the section headed by sleep, limit resets and restarts (number 5 since 3.20.0) holds the reopen tick', () => {
  const hta = fs.readFileSync(path.join(SOURCE, 'folder-picker.hta'), 'utf8');
  const start = hta.search(/<span class="opt-num">5<\/span>/);
  assert.ok(start >= 0, 'section 5');
  const next = hta.slice(start + 1).search(/<span class="opt-num">\d+<\/span>/);
  const section = next < 0 ? hta.slice(start) : hta.slice(start, start + 1 + next);
  const heading = section.slice(0, section.indexOf('<button'));
  assert.match(heading, /sleep/i);
  assert.match(heading, /limit/i);
  assert.match(heading, /restart/i);
  assert.match(section, /id="reopen-after-restart"/);
});

test('UT_UpdateKeepsSessions_NoCloseRequest (UK6): nothing asks the person to close their sessions before installing', () => {
  // Text the person reads; installer comments (lines starting with ; or #) are not shown.
  const ASK = /(close (them|your|any|open)[^\n]{0,40}(session|terminal|window))|(may close open terminal)|(close them now)|(close terminal windows)|(interrupt running sessions)|(save your work[^\n]{0,30}before)/i;
  const files = ['ClaudeCode_Launchpad_CLI_Setup.nsi', path.join('docs', 'QUICK_START.md'), path.join('.github', 'RELEASE_TEMPLATE.md')];
  const hits = [];
  for (const f of files) {
    fs.readFileSync(path.join(REPO, f), 'utf8').split(/\r?\n/).forEach((l, i) => { if (!/^\s*[;#]/.test(l) && ASK.test(l)) hits.push(f + ':' + (i + 1) + ': ' + l.trim().slice(0, 120)); });
  }
  assert.deepStrictEqual(hits, []);
});
