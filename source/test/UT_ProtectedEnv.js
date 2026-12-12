// Saved environment values are encrypted at rest (docs/REQUIREMENTS-protected-env.md, SE1-SE5).
// Runs the real signed LaunchpadPicker.exe (its command-line modes, and its picker file bridge loaded by Windows
// PowerShell) and the real runners against sealed folders under .test-run. The "secrets" are made-up strings.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const REPO = path.resolve(SOURCE, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(REPO, '.test-run');
const EXE = path.join(SOURCE, 'LaunchpadPicker.exe');
const S_ANT = 'sk-ant-TESTSECRET-a1b2c3', S_OAI = 'sk-openai-TESTSECRET-d4e5', S_GH = 'ghp_TESTSECRET_f6g7', S_AGY = 'agy-TESTSECRET-h8';
const SECRETS = [S_ANT, S_OAI, S_GH, S_AGY];
const ENVVARS_RE = /"envVars": ("(?:[^"\\]|\\.)*")/g;
const ENV_RE = /"env": ("(?:[^"\\]|\\.)*")/g;

function sandbox(name) {
  const d = path.join(ROOT, 'protected-env', name);
  fs.rmSync(d, { recursive: true, force: true });
  fs.mkdirSync(d, { recursive: true });
  return d;
}
// An older program without these modes would open the picker window instead: refuse to start it.
const knows = mode => fs.readFileSync(EXE).includes(Buffer.from(mode, 'utf16le'));
function exe(args, input) {
  if (!knows(args[0])) throw new Error('LaunchpadPicker.exe has no ' + args[0] + ' mode');
  return exeRun(args, input);
}
const exeRun = (args, input) => cp.spawnSync(EXE, args, { input: input == null ? '' : input, encoding: 'utf8', windowsHide: true, timeout: 60000 });
const protectSaved = d => { const r = exe(['--protect-saved', d]); assert.strictEqual(r.status, 0, 'protect-saved exit: ' + r.status + ' ' + (r.stderr || '')); return r; };
const unprotect = v => exe(['--unprotect'], v);
const read = f => fs.readFileSync(f, 'utf8');
function noSecretIn(text, where) { for (const s of SECRETS) assert.ok(!text.includes(s), s + ' is readable in ' + where); }
// SE2: the converted file equals the original with only the non-empty values replaced by the encrypted ones, in order.
function onlyValuesChanged(before, after, re) {
  const enc = [];
  after.replace(re, (m, lit) => { const v = JSON.parse(lit); if (v) enc.push(v); return m; });
  for (const v of enc) assert.match(v, /^dpapi:[A-Za-z0-9+/=]+$/);
  const expected = before.replace(re, (m, lit) => (JSON.parse(lit) === '' ? m : m.replace(lit, JSON.stringify(enc.shift()))));
  assert.strictEqual(after, expected, 'only the environment values changed');
}
const allValues = (text, re) => { const out = []; text.replace(re, (m, lit) => { out.push(JSON.parse(lit)); return m; }); return out; };

function sampleProfiles() {
  return JSON.stringify({ version: 1, active: 'Work', profiles: [
    { name: 'Default', folder: '', model: 'opus', conv: '', customFlags: '', startupCmds: 'say "hi" \\ to = all', envVars: '' },
    { name: 'Work', folder: 'C:\\Projects\\Acme', model: 'sonnet', conv: 'last', customFlags: '--verbose', startupCmds: '',
      envVars: 'ANTHROPIC_API_KEY=' + S_ANT + '\nGREETING=shalom "olam" \u05e9\u05dc\u05d5\u05dd',
      codex: { model: '', conv: 'fresh', customFlags: '', startupCmds: '', envVars: 'OPENAI_API_KEY=' + S_OAI },
      copilot: { model: '', conv: 'fresh', customFlags: '', startupCmds: '', envVars: 'GH_TOKEN=' + S_GH },
      antigravity: { model: '', conv: 'fresh', customFlags: '', startupCmds: '', envVars: 'AGY_KEY=' + S_AGY } }] }, null, 2);
}

test('UT_ProtectedEnv_Profiles (SE1, SE2): every profile value is encrypted in profiles.json; nothing else changes', () => {
  const d = sandbox('profiles');
  const before = sampleProfiles();
  fs.writeFileSync(path.join(d, 'profiles.json'), before, 'utf8');
  protectSaved(d);
  const after = read(path.join(d, 'profiles.json'));
  noSecretIn(after, 'profiles.json');
  onlyValuesChanged(before, after, ENVVARS_RE);
  assert.strictEqual(allValues(after, ENVVARS_RE).filter(v => v.startsWith('dpapi:')).length, 4, "Claude's and each agent's own values");
});

test('UT_ProtectedEnv_RoundTrip (SE4): each encrypted value reads back exactly as typed', () => {
  const d = sandbox('roundtrip');
  const before = sampleProfiles();
  fs.writeFileSync(path.join(d, 'profiles.json'), before, 'utf8');
  protectSaved(d);
  const plain = allValues(before, ENVVARS_RE).filter(Boolean);
  const enc = allValues(read(path.join(d, 'profiles.json')), ENVVARS_RE).filter(Boolean);
  assert.strictEqual(enc.length, plain.length);
  enc.forEach((v, i) => {
    const r = unprotect(v);
    assert.strictEqual(r.status, 0);
    assert.strictEqual(r.stdout, plain[i]);
  });
});

test('UT_ProtectedEnv_EnvFile (SE1, SE4): kivun-env.txt is encrypted, and the launcher\'s reader gives back its lines', () => {
  const d = sandbox('envfile');
  const f = path.join(d, 'kivun-env.txt');
  fs.writeFileSync(f, 'ANTHROPIC_API_KEY=' + S_ANT + '\nGREETING=hello world\n', 'utf8');
  protectSaved(d);
  const after = read(f);
  assert.match(after, /^dpapi:/);
  noSecretIn(after, 'kivun-env.txt');
  const r = exe(['--env-read', f]);
  assert.strictEqual(r.status, 0);
  assert.deepStrictEqual(r.stdout.split(/\r?\n/).filter(Boolean), ['ANTHROPIC_API_KEY=' + S_ANT, 'GREETING=hello world']);
});

test('UT_ProtectedEnv_LaunchJson (SE1): a Codex, Copilot or Antigravity launch file keeps its values encrypted', () => {
  const d = sandbox('launchjson');
  const dir = path.join(d, 'launch', crypto.randomBytes(16).toString('hex'));
  fs.mkdirSync(dir, { recursive: true });
  const data = { agent: 'codex', workdir: 'C:\\Projects\\Acme', conv: 'fresh', model: null, customFlags: '', startup: ['hi \u05e9\u05dc\u05d5\u05dd'],
    env: { OPENAI_API_KEY: S_OAI, GREETING: 'a=b "c"' } };
  fs.writeFileSync(path.join(dir, 'launch.json'), JSON.stringify(data, null, 2), 'utf8');
  protectSaved(d);
  const text = read(path.join(dir, 'launch.json'));
  noSecretIn(text, 'launch.json');
  const j = JSON.parse(text);
  assert.match(j.env, /^dpapi:/);
  const rest = Object.assign({}, j); delete rest.env;
  const restBefore = Object.assign({}, data); delete restBefore.env;
  assert.deepStrictEqual(rest, restBefore, 'the other fields are kept');
  const r = unprotect(j.env);
  assert.strictEqual(r.status, 0);
  assert.deepStrictEqual(JSON.parse(r.stdout), data.env);
});

// A 3.16.0 install: the launcher's reopen record and Project history were made from a plain kivun-env.txt.
function oldRecords(d) {
  fs.writeFileSync(path.join(d, 'config.txt'), 'REOPEN_AFTER_RESTART=true\r\n', 'utf8');
  fs.writeFileSync(path.join(d, 'kivun-env.txt'), 'ANTHROPIC_API_KEY=' + S_ANT + '\n', 'utf8');
  const rt = require(path.join(SOURCE, 'reopen-tabs.js'));
  const rec = rt.record({ dir: d, cwd: 'C:\\Projects\\Acme', now: Date.now(), configFlags: '--model opus' });
  assert.ok(rec, 'a reopen record was made');
  return rec;
}

test('UT_ProtectedEnv_RecordsHistory (SE1, SE2, SE3): reopen records and Project history from an earlier version are encrypted', () => {
  const d = sandbox('records');
  const rec = oldRecords(d);
  const tabFile = path.join(rec, 'tab.json'), hist = path.join(d, 'project-history.json');
  const tabBefore = read(tabFile), histBefore = read(hist);
  assert.ok(tabBefore.includes(S_ANT) && histBefore.includes(S_ANT), 'the earlier version wrote them in plain text');
  protectSaved(d);
  const tabAfter = read(tabFile), histAfter = read(hist);
  noSecretIn(tabAfter, 'tab.json');
  noSecretIn(histAfter, 'project-history.json');
  onlyValuesChanged(tabBefore, tabAfter, ENV_RE);
  onlyValuesChanged(histBefore, histAfter, ENV_RE);
});

test('UT_ProtectedEnv_Twice (SE3): converting again changes nothing', () => {
  const d = sandbox('twice');
  fs.writeFileSync(path.join(d, 'profiles.json'), sampleProfiles(), 'utf8');
  oldRecords(d);
  protectSaved(d);
  const snap = () => {
    const out = {};
    (function walk(p) { for (const n of fs.readdirSync(p)) { const f = path.join(p, n); if (fs.statSync(f).isDirectory()) walk(f); else out[path.relative(d, f)] = fs.readFileSync(f, 'base64'); } })(d);
    return out;
  };
  const first = snap();
  protectSaved(d);
  assert.deepStrictEqual(snap(), first);
});

test('UT_ProtectedEnv_OtherAccount (SE5): a value this account can\'t read counts as empty', () => {
  const d = sandbox('otheraccount');
  const f = path.join(d, 'kivun-env.txt');
  const foreign = 'dpapi:' + crypto.randomBytes(180).toString('base64');
  fs.writeFileSync(f, foreign + '\n', 'utf8');
  const r = exe(['--env-read', f]);
  assert.strictEqual(r.status, 0);
  assert.deepStrictEqual(r.stdout.split(/\r?\n/).filter(Boolean), [':unreadable']);
  const u = unprotect(foreign);
  assert.strictEqual(u.status, 2);
  assert.strictEqual(u.stdout, '');
});

// The picker's own file reads and writes (the bridge its page calls), loaded from the signed program by Windows
// PowerShell: no picker window opens.
function bridge(d, steps) {
  const ps = path.join(d, 'bridge.ps1');
  const lines = [
    '$ErrorActionPreference = "Stop"',
    'Add-Type -AssemblyName System.Windows.Forms',
    '[void][Reflection.Assembly]::LoadFrom("' + EXE + '")',
    '$b = [LaunchpadPicker.HostBridge]::new([System.Windows.Forms.Form]$null)',
    '$u = New-Object System.Text.UTF8Encoding($false)',
  ];
  for (const s of steps) {
    if (s.write) lines.push('$b.WriteFile("' + s.write + '", [IO.File]::ReadAllText("' + s.from + '", $u))');
    if (s.read) lines.push('[IO.File]::WriteAllText("' + s.to + '", $b.ReadFile("' + s.read + '"), $u)');
  }
  fs.writeFileSync(ps, lines.join('\r\n'), 'utf8');
  const r = cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps], { encoding: 'utf8', windowsHide: true, timeout: 60000 });
  assert.strictEqual(r.status, 0, r.stderr);
}

test('UT_ProtectedEnv_PickerSaves (SE1, SE4): the picker writes the values encrypted and reads them back as typed', () => {
  const d = sandbox('picker');
  const inp = path.join(d, 'in'); fs.mkdirSync(inp);
  const k = path.join(d, 'k'); fs.mkdirSync(k);
  const id = crypto.randomBytes(16).toString('hex');
  const profiles = sampleProfiles();
  const envText = 'ANTHROPIC_API_KEY=' + S_ANT + '\nGREETING=hello\n';
  const launch = JSON.stringify({ agent: 'copilot', workdir: 'C:\\w', env: { GH_TOKEN: S_GH } }, null, 2);
  fs.writeFileSync(path.join(inp, 'p.json'), profiles, 'utf8');
  fs.writeFileSync(path.join(inp, 'e.txt'), envText, 'utf8');
  fs.writeFileSync(path.join(inp, 'l.json'), launch, 'utf8');
  const P = path.join(k, 'profiles.json'), E = path.join(k, 'kivun-env.txt'), L = path.join(k, 'launch', id, 'launch.json');
  bridge(d, [
    { write: P, from: path.join(inp, 'p.json') }, { write: E, from: path.join(inp, 'e.txt') }, { write: L, from: path.join(inp, 'l.json') },
    { read: P, to: path.join(inp, 'p.back') }, { read: E, to: path.join(inp, 'e.back') },
  ]);
  noSecretIn(read(P), 'profiles.json');
  noSecretIn(read(E), 'kivun-env.txt');
  noSecretIn(read(L), 'launch.json');
  onlyValuesChanged(profiles, read(P), ENVVARS_RE);
  assert.strictEqual(read(path.join(inp, 'p.back')), profiles, 'the picker gets its profiles back as saved');
  assert.strictEqual(read(path.join(inp, 'e.back')), envText);
});

test('UT_ProtectedEnv_Runners (SE4): Codex, Copilot and Antigravity get the values of an encrypted launch file', () => {
  for (const [agent, mod] of [['codex', 'configure-codex.js'], ['copilot', 'configure-copilot.js'], ['antigravity', 'configure-antigravity.js']]) {
    const d = sandbox('runner-' + agent);
    const env = { SystemRoot: process.env.SystemRoot, KIVUN_DIR: d, USERPROFILE: d, HOME: d, LOCALAPPDATA: path.join(d, 'lad'), PATH: process.env.PATH };
    const M = require(path.join(SOURCE, mod));
    const id = M.createLaunch({ agent, workdir: d, env: { LP_TEST_KEY: S_OAI, GREETING: 'a=b' } }, env);
    protectSaved(d);
    noSecretIn(read(path.join(d, 'launch', id, 'launch.json')), agent + ' launch.json');
    const pl = M.plan(id, env, false, null);
    assert.strictEqual(pl.runEnv.LP_TEST_KEY, S_OAI, agent);
    assert.strictEqual(pl.runEnv.GREETING, 'a=b', agent);
  }
});

test('UT_ProtectedEnv_RunnerOtherAccount (SE5): a launch file this account can\'t read starts without the values and says so', () => {
  const d = sandbox('runner-foreign');
  const env = { SystemRoot: process.env.SystemRoot, KIVUN_DIR: d, USERPROFILE: d, HOME: d, LOCALAPPDATA: path.join(d, 'lad'), PATH: process.env.PATH };
  const M = require(path.join(SOURCE, 'configure-codex.js'));
  const id = M.createLaunch({ agent: 'codex', workdir: d, env: 'dpapi:' + crypto.randomBytes(120).toString('base64') }, env);
  const pl = M.plan(id, env, false, null);
  assert.ok(!('LP_TEST_KEY' in pl.runEnv));
  assert.ok(pl.compose.notices.some(n => /could not read/i.test(n) && /Windows account/i.test(n)), JSON.stringify(pl.compose.notices));
});
