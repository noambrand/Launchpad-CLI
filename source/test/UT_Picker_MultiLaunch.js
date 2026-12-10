// "Open several..." in the picker: tick profiles, open them all (docs/REQUIREMENTS-multi-launch.md, ML1-ML6).
// The picker's timer does nothing in the simulator, so each test drives the launch steps itself with
// multiStep() and moves the picker's clock (nowMs) forward.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { openPicker } = require('./picker-sim');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');

const base = { model: 'opus', conv: '', customFlags: '', startupCmds: '', envVars: '' };

function open(name, profiles, opts) {
  opts = opts || {};
  const root = path.join(ROOT, 'pml', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const kivun = path.join(root, 'LAD', 'LaunchpadAI'), user = path.join(root, 'User'), work = path.join(root, 'work');
  fs.mkdirSync(kivun, { recursive: true });
  fs.mkdirSync(path.join(user, '.local', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(user, '.local', 'bin', 'claude.exe'), '');
  for (const f of ['a', 'b', 'c', 'd']) fs.mkdirSync(path.join(work, f), { recursive: true });
  fs.writeFileSync(path.join(kivun, 'config.txt'), 'RESPONSE_LANGUAGE=english\r\nTERMINAL_COLOR=kivun\r\nCLAUDE_FLAGS=\r\n');
  fs.writeFileSync(path.join(kivun, 'claudecode-launchpad.bat'), '@rem stand-in\r\n');
  if (opts.codex !== false) fs.writeFileSync(path.join(kivun, 'kivun-codex-path.txt'), '{}');
  const list = profiles(work).map(p => Object.assign({}, base, p));
  fs.writeFileSync(path.join(kivun, 'profiles.json'), JSON.stringify({ version: 1, active: list[0].name, profiles: list }));
  const p = openPicker({ hta: path.join(SOURCE, 'folder-picker.hta'), helpers: path.join(SOURCE, 'agent-helpers.js'), kivunDir: kivun,
    env: { USERPROFILE: user, LOCALAPPDATA: path.join(root, 'LAD'), PATH: 'C:\\Windows\\System32' } });
  p.ctx.init();
  let clock = Date.now();
  p.ctx.nowMs = () => clock;
  const o = {
    p, kivun, work,
    file: n => path.join(kivun, n),
    read: n => fs.readFileSync(path.join(kivun, n), 'utf8'),
    has: n => fs.existsSync(path.join(kivun, n)),
    gone: n => fs.rmSync(path.join(kivun, n), { force: true }),
    later: ms => { clock += ms; },
    readfiles: () => p.runs.filter(r => /"READFILE"/.test(r.cmd)).length,
    launches: () => p.runs.filter(r => /"LAUNCH[A-Z-]*" "/.test(r.cmd)),
    err: () => p.el('err').innerText,
    profiles: () => JSON.parse(fs.readFileSync(path.join(kivun, 'profiles.json'), 'utf8')),
  };
  return o;
}

// Default (Claude, folder a), Sonnet B (Claude, folder b, continue), Codex C (Codex, folder c), Claude D (folder d, startup text).
const FOUR = w => [
  { name: 'Default', folder: path.join(w, 'a') },
  { name: 'Sonnet B', folder: path.join(w, 'b'), model: 'sonnet', conv: '--continue' },
  { name: 'Codex C', folder: path.join(w, 'c'), agent: 'codex', codex: { conv: 'fresh' } },
  { name: 'Claude D', folder: path.join(w, 'd'), startupCmds: 'hello there' },
];

test('UT_Picker_MultiLaunch_Mode (ML1): Open several turns chips into ticks and counts them on the Launch button; Back undoes it', () => {
  const o = open('mode', FOUR);
  const label = () => o.p.el('launch-btn').innerText;
  const before = label();
  o.p.ctx.toggleMultiMode();
  o.p.ctx.onChipTick(1);
  o.p.ctx.onChipTick(2);
  const chips = o.p.el('profile-chips').innerHTML;
  assert.match(chips, /☑ Sonnet B/);
  assert.match(chips, /☑ Codex C/);
  assert.match(chips, /☐ Default/);
  assert.strictEqual(label(), 'Launch 2 profiles');
  o.p.ctx.onChipTick(2);
  assert.strictEqual(label(), 'Launch 1 profile');
  assert.strictEqual(o.profiles().active, 'Default', 'a tick switched the shown profile');
  o.p.ctx.toggleMultiMode();
  assert.doesNotMatch(o.p.el('profile-chips').innerHTML, /☑|☐/);
  assert.strictEqual(label(), before);
});

test('UT_Picker_MultiLaunch_EachAsAlone (ML2, ML4, ML6): a Claude and a Codex profile open in turn, each with its own settings', () => {
  const o = open('each', FOUR);
  o.p.ctx.toggleMultiMode();
  o.p.ctx.onChipTick(1);   // Sonnet B
  o.p.ctx.onChipTick(2);   // Codex C
  o.p.ctx.ok();
  assert.strictEqual(o.err(), '');
  // Sonnet B: the hand-off files, then one READFILE.
  assert.strictEqual(o.read('kivun-workdir.txt'), path.join(o.work, 'b'));
  assert.strictEqual(o.read('kivun-claude-flags.txt'), '--continue');
  assert.match(o.read('config.txt'), /CLAUDE_FLAGS=.*sonnet/);
  assert.strictEqual(o.readfiles(), 1);
  // Nothing more while the launcher hasn't taken the files.
  o.later(5000); o.p.ctx.multiStep();
  assert.strictEqual(o.readfiles(), 1);
  assert.strictEqual(o.launches().length, 0);
  // The launcher takes them; 1.5 s later Codex C opens through its own launch folder.
  o.gone('kivun-claude-flags.txt');
  o.p.ctx.multiStep();
  assert.strictEqual(o.launches().length, 0, 'the next profile started before the 1.5 s pause');
  o.later(1600); o.p.ctx.multiStep();
  const runs = o.launches();
  assert.strictEqual(runs.length, 1);
  const id = /"LAUNCH" "([^"]+)"/.exec(runs[0].cmd)[1];
  const data = JSON.parse(fs.readFileSync(path.join(o.kivun, 'launch', id, 'launch.json'), 'utf8'));
  assert.ok(JSON.stringify(data).includes(JSON.stringify(path.join(o.work, 'c')).slice(1, -1)), JSON.stringify(data));
  assert.strictEqual(o.p.state.closed, false);
  // After the last one, the picker closes, and Default is still the active profile.
  o.later(1600); o.p.ctx.multiStep();
  assert.strictEqual(o.p.state.closed, true);
  assert.strictEqual(o.profiles().active, 'Default');
  assert.strictEqual(o.readfiles(), 1);
});

test('UT_Picker_MultiLaunch_StartupTextWaits (ML4): the next profile waits until the startup text was typed', () => {
  const o = open('startup', FOUR);
  o.p.ctx.toggleMultiMode();
  o.p.ctx.onChipTick(3);   // Claude D, with startup text
  o.p.ctx.onChipTick(0);   // Default
  o.p.ctx.ok();
  assert.strictEqual(o.read('kivun-workdir.txt'), path.join(o.work, 'a'), 'chip order: Default first');
  assert.ok(o.has('kivun-claude-flags.txt'), 'no hand-off token');
  o.gone('kivun-claude-flags.txt');
  o.p.ctx.multiStep();                      // sees the token gone: the 1.5 s pause starts
  o.later(1600); o.p.ctx.multiStep();
  assert.strictEqual(o.readfiles(), 2, 'Default has no startup text, so Claude D follows');
  assert.strictEqual(o.read('kivun-workdir.txt'), path.join(o.work, 'd'));
  assert.ok(o.has('kivun-claude-startcmd.txt'));
  o.gone('kivun-claude-flags.txt');
  o.later(5000); o.p.ctx.multiStep();
  o.later(5000); o.p.ctx.multiStep();
  assert.strictEqual(o.p.state.closed, false, 'closed before the startup text was typed');
  o.gone('kivun-claude-startcmd.txt');
  o.p.ctx.multiStep();
  o.later(1600); o.p.ctx.multiStep();
  assert.strictEqual(o.p.state.closed, true);
});

test('UT_Picker_MultiLaunch_CheckedFirst (ML3): missing folder, missing agent, a folder twice or no tick: an error, nothing opens', () => {
  const cases = [
    ['nofolder', w => [{ name: 'Default', folder: path.join(w, 'a') }, { name: 'Empty', folder: '' }], [0, 1], /Empty/],
    ['gone', w => [{ name: 'Default', folder: path.join(w, 'a') }, { name: 'Gone', folder: path.join(w, 'zz') }], [0, 1], /Gone/],
    ['agent', w => [{ name: 'Default', folder: path.join(w, 'a') }, { name: 'Pilot', folder: path.join(w, 'b'), agent: 'copilot' }], [0, 1], /Pilot/],
    ['twice', w => [{ name: 'Default', folder: path.join(w, 'a') }, { name: 'Same', folder: path.join(w, 'a') + '\\' }], [0, 1], /Default[\s\S]*Same|Same[\s\S]*Default/],
    ['none', FOUR, [], /Tick the profiles/],
  ];
  for (const [name, profiles, ticks, msg] of cases) {
    const o = open('check-' + name, profiles);
    o.p.ctx.toggleMultiMode();
    for (const i of ticks) o.p.ctx.onChipTick(i);
    o.p.ctx.ok();
    assert.match(o.err(), msg, name);
    assert.strictEqual(o.readfiles() + o.launches().length, 0, name);
    assert.strictEqual(o.p.state.closed, false, name);
    assert.ok(!o.p.ctx.window.__ccLaunched, name);
  }
});

test('UT_Picker_MultiLaunch_Timeout (ML4): a hand-off not taken in 30 s stops the run and names what did not open', () => {
  const o = open('timeout', FOUR);
  o.p.ctx.toggleMultiMode();
  o.p.ctx.onChipTick(0);
  o.p.ctx.onChipTick(1);
  o.p.ctx.onChipTick(3);
  o.p.ctx.ok();
  o.later(29000); o.p.ctx.multiStep();
  assert.strictEqual(o.err(), '');
  o.later(2000); o.p.ctx.multiStep();
  assert.match(o.err(), /did not open: Sonnet B, Claude D/);
  assert.strictEqual(o.readfiles(), 1);
  assert.strictEqual(o.p.state.closed, false);
  assert.ok(!o.p.ctx.window.__ccLaunched);
});

test('UT_Picker_MultiLaunch_SingleUnchanged (ML5): with Open several off, Launch writes and runs what it always did', () => {
  const o = open('single', FOUR);
  o.p.ctx.ok();
  assert.strictEqual(o.read('kivun-workdir.txt'), path.join(o.work, 'a'));
  // Claude opens on Continue last (docs/REQUIREMENTS-conversation-default.md CD1, CD2; Noam 2026-12-10), so a single
  // launch writes the one-launch file with --continue; it is still one launch of one folder.
  assert.strictEqual(o.read('kivun-claude-flags.txt'), '--continue', 'the conversation default goes in the one-launch file');
  assert.strictEqual(o.readfiles(), 1);
  assert.strictEqual(o.p.state.closed, true);
});

test('UT_Picker_MultiLaunch_ButtonShown (ML1): the page has the button, and the built page matches', () => {
  for (const f of ['folder-picker.hta', 'folder-picker.html']) {
    const html = fs.readFileSync(path.join(SOURCE, f), 'utf8');
    assert.match(html, /<button[^>]*id="multi-btn"[^>]*onclick="toggleMultiMode\(\)"[^>]*>Open several\.\.\.<\/button>/, f);
  }
});
