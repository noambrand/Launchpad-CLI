// The launcher's part of the encrypted environment values (docs/REQUIREMENTS-protected-env.md, SE4-SE6).
// Runs claudecode-launchpad.bat in a sealed folder with the stand-in claude.exe and wt.exe, and the real signed
// LaunchpadPicker.exe copied beside it (it reads the encrypted kivun-env.txt for the launcher).
'use strict';
const test = require('./standin-guard').test;   // skips where Smart App Control blocks the stand-in programs
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto');
const h = require('./launcher/harness');

const LAUNCHER = fs.readFileSync(process.env.KIVUN_LAUNCHER_UNDER_TEST || path.join(h.SOURCE, 'claudecode-launchpad.bat'), 'utf8');
const EXE = path.join(h.SOURCE, 'LaunchpadPicker.exe');
const SECRET = 'sk-ant-TESTSECRET-launch-9z';

function setup(envText, encrypt) {
  return d => {
    fs.copyFileSync(EXE, path.join(d.kivun, 'LaunchpadPicker.exe'));
    const p = path.join(d.work, 'project');
    fs.mkdirSync(p, { recursive: true });
    fs.writeFileSync(path.join(d.kivun, 'kivun-workdir.txt'), p, 'utf8');
    if (envText == null) return;
    fs.writeFileSync(path.join(d.kivun, 'kivun-env.txt'), envText, 'utf8');
    if (encrypt) {
      // An older program without this mode would open the picker window instead: refuse to start it.
      assert.ok(fs.readFileSync(EXE).includes(Buffer.from('--protect-saved', 'utf16le')), 'LaunchpadPicker.exe has no --protect-saved mode');
      const r = cp.spawnSync(path.join(d.kivun, 'LaunchpadPicker.exe'), ['--protect-saved', d.kivun], { encoding: 'utf8', windowsHide: true, timeout: 60000 });
      assert.strictEqual(r.status, 0, r.stderr);
      assert.match(fs.readFileSync(path.join(d.kivun, 'kivun-env.txt'), 'utf8'), /^dpapi:/);
    }
  };
}
const claudeEnvs = r => r.standIns.filter(x => x.name === 'claude').map(x => x.env);
// h.runCase keeps only each launcher run's exit code. For what the launcher prints (SE5), the same two phases run
// here with their output kept: phase 1, then phase 2 as Windows Terminal would start it from the wt.exe arguments.
function runWithOutput(id, setupFn) {
  const d = h.makeSandbox(id, LAUNCHER);
  fs.copyFileSync(path.join(h.buildStandIns(), 'wt.exe'), path.join(d.bin, 'wt.exe'));
  fs.copyFileSync(path.join(h.buildStandIns(), 'claude.exe'), path.join(d.bin, 'claude.exe'));
  setupFn(d);
  const run = (bat, args, cwd) => {
    const env = h.baseEnv(d);
    const line = '/d /s /c ""' + bat + '"' + args.map(a => ' "' + a + '"').join('') + '"';
    const r = cp.spawnSync(env.ComSpec, [line], { cwd, env, input: 'exit\r\n\r\n\r\n', windowsVerbatimArguments: true,
      windowsHide: true, encoding: 'utf8', timeout: 60000 });
    return (r.stdout || '') + (r.stderr || '');
  };
  let out = run(path.join(d.kivun, 'claudecode-launchpad.bat'), ['READFILE'], d.user);
  const wt = h.readStandIns(d.log).find(x => x.name === 'wt');
  if (wt) { const a = wt.args, i = a.indexOf('-d'), j = a.indexOf('--'); out += run(a[j + 1], a.slice(j + 2), a[i + 1]); }
  return { out, standIns: h.readStandIns(d.log) };
}
const ENV_TEXT = 'ANTHROPIC_API_KEY=' + SECRET + '\nLP_GREETING=hello world\n';

test('UT_ProtectedEnv_Launch_Encrypted (SE4): Claude Code gets the values of an encrypted kivun-env.txt', () => {
  const r = h.runCase({ id: 'SE4-encrypted', setup: setup(ENV_TEXT, true), args: () => ['READFILE'] }, LAUNCHER);
  const envs = claudeEnvs(r);
  assert.strictEqual(envs.length, 1, JSON.stringify(r.standIns));
  assert.strictEqual(envs[0].ANTHROPIC_API_KEY, SECRET);
  assert.strictEqual(envs[0].LP_GREETING, 'hello world');
});

test('UT_ProtectedEnv_Launch_NothingDecryptedOnDisk (SE4): the launch leaves no plain copy of the values', () => {
  const r = h.runCase({ id: 'SE4-nodisk', setup: setup(ENV_TEXT, true), args: () => ['READFILE'] }, LAUNCHER);
  assert.strictEqual(claudeEnvs(r).length, 1);
  // Every file of the case except the test's own records of what the stand-in programs received.
  const root = path.join(h.ROOT, 'cases', 'SE4-nodisk');
  const hits = [];
  (function walk(p) {
    for (const n of fs.readdirSync(p)) {
      const f = path.join(p, n);
      if (fs.statSync(f).isDirectory()) { if (n !== 'stubs') walk(f); continue; }
      if (n === 'standin.jsonl') continue;
      if (fs.readFileSync(f).includes(SECRET)) hits.push(path.relative(root, f));
    }
  })(root);
  assert.deepStrictEqual(hits, []);
});

test('UT_ProtectedEnv_Launch_SameVariables (SE6): an encrypted file sets exactly the variables a plain one sets', () => {
  const enc = claudeEnvs(h.runCase({ id: 'SE6-enc', setup: setup(ENV_TEXT, true), args: () => ['READFILE'] }, LAUNCHER))[0];
  const plain = claudeEnvs(h.runCase({ id: 'SE6-plain', setup: setup(ENV_TEXT, false), args: () => ['READFILE'] }, LAUNCHER))[0];
  assert.deepStrictEqual(Object.keys(enc).map(k => k.toUpperCase()).sort(), Object.keys(plain).map(k => k.toUpperCase()).sort());
  assert.strictEqual(plain.ANTHROPIC_API_KEY, SECRET, 'a plain kivun-env.txt still works');
});

test('UT_ProtectedEnv_Launch_NoFileUnchanged (SE6): without saved values, nothing new reaches Claude Code', () => {
  const none = claudeEnvs(h.runCase({ id: 'SE6-none', setup: setup(null), args: () => ['READFILE'] }, LAUNCHER))[0];
  const plain = claudeEnvs(h.runCase({ id: 'SE6-plain2', setup: setup('LP_ONLY=1\n', false), args: () => ['READFILE'] }, LAUNCHER))[0];
  const extra = Object.keys(plain).filter(k => !(k in none)).map(k => k.toUpperCase());
  assert.deepStrictEqual(extra, ['LP_ONLY']);
});

test('UT_ProtectedEnv_Launch_OtherAccount (SE5): values this account can\'t read: one line, and Claude Code still starts', () => {
  const foreign = 'dpapi:' + crypto.randomBytes(160).toString('base64') + '\n';
  const r = runWithOutput('SE5-foreign', setup(foreign, false));
  const envs = claudeEnvs(r);
  assert.strictEqual(envs.length, 1, 'Claude Code started');
  assert.ok(!('ANTHROPIC_API_KEY' in envs[0]));
  assert.match(r.out, /could not read[^\n]*saved environment values[^\n]*Windows account/i);
});
