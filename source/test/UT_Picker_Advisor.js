// The Advisor row in "Claude model and conversation" (docs/REQUIREMENTS-advisor.md, AV1, AV2, AV4).
// Runs the picker's real script in a sealed folder; nothing starts.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { openPicker } = require('./picker-sim');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');
const HTA = path.join(SOURCE, 'folder-picker.hta');
const HELPERS = path.join(SOURCE, 'agent-helpers.js');
const HTML = fs.readFileSync(HTA, 'utf8');
const BODY = HTML.slice(HTML.indexOf('<body'));
const CONFIG = 'RESPONSE_LANGUAGE=english\r\nTERMINAL_COLOR=kivun\r\nCLAUDE_FLAGS=\r\nSTARTUP_CMD=\r\nAUTO_CONTINUE=false\r\n';
const prof = (name, extra) => Object.assign({ name, folder: '', model: 'opus', conv: '', customFlags: '', startupCmds: '', envVars: '' }, extra || {});
const PROFILES = (list, active) => JSON.stringify({ version: 1, active: active || list[0].name, profiles: list }, null, 2);

function sandbox(name, opts) {
  opts = opts || {};
  const root = path.join(ROOT, 'advisor', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const d = { root, kivun: path.join(root, 'LAD', 'LaunchpadAI'), user: path.join(root, 'User'), work: path.join(root, 'work') };
  for (const k of ['kivun', 'user', 'work']) fs.mkdirSync(d[k], { recursive: true });
  fs.writeFileSync(path.join(d.kivun, 'config.txt'), opts.config || CONFIG);
  fs.writeFileSync(path.join(d.kivun, 'claudecode-launchpad.bat'), '@rem stand-in\r\n');
  if (opts.profiles !== null) fs.writeFileSync(path.join(d.kivun, 'profiles.json'), opts.profiles || PROFILES([prof('Default')]));
  fs.mkdirSync(path.join(d.user, '.local', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(d.user, '.local', 'bin', 'claude.exe'), '');
  if (opts.codex) fs.writeFileSync(path.join(d.kivun, 'kivun-codex-path.txt'), '{}');
  d.env = { USERPROFILE: d.user, LOCALAPPDATA: path.join(root, 'LAD'), PATH: 'C:\\Windows\\System32' };
  return d;
}
function open(d) { const p = openPicker({ hta: HTA, helpers: HELPERS, kivunDir: d.kivun, env: d.env }); p.ctx.init(); return p; }
const read = (d, n) => { const f = path.join(d.kivun, n); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null; };
const claudeFlags = d => /^CLAUDE_FLAGS=(.*)$/m.exec(read(d, 'config.txt'))[1];
const checked = (p, name) => { const r = p.radios(name).find(x => x.checked); return r ? r.value : null; };
function pick(p, adv) { p.setRadio('flag-advisor', adv); p.ctx.updateFlagPreview(); }
function launch(d, p) { p.el('path').value = d.work; p.ctx.ok(); assert.strictEqual(p.error(), ''); }

test('UT_Advisor_Row (AV1): None, Opus, Fable (needs Fable access), None picked, under Advanced options in section 4, with a "?"', () => {
  const p = open(sandbox('row'));
  assert.deepStrictEqual(p.radios('flag-advisor').map(r => r.value), ['', 'opus', 'fable']);
  assert.strictEqual(checked(p, 'flag-advisor'), '');
  const at = BODY.indexOf('name="flag-advisor"');
  assert.ok(at > BODY.indexOf('<span class="opt-num">4</span>') && at < BODY.indexOf('Quick options:</div>') && at > BODY.indexOf('id="advanced-body"'),
    'under Advanced options, at the top of section 4');
  let last = BODY.indexOf('name="flag-advisor"') - 1;
  for (const l of ['None', 'Opus', 'Fable (needs Fable access)']) { const i = BODY.indexOf(l, last + 1); assert.ok(i > last, l + ' in order'); last = i; }
  assert.ok(p.el('advisor-lbl') && p.el('claude-advisor'), 'the row');
  assert.match(BODY, /<div class="lbl" id="advisor-lbl">Advisor:<button[^>]*onclick="toggleHelp\(this, 'help-advisor'\)"/);
  const help = p.el('help-advisor');
  assert.ok(help && help.style.display === 'none', 'the explanation is hidden until the "?" opens it');
  const text = HTML.slice(HTML.indexOf('id="help-advisor"'), HTML.indexOf('</div>', HTML.indexOf('id="help-advisor"'))).replace(/<[^>]+>/g, '');
  for (const words of [/more of your plan/i, /usage credits/i, /Sonnet.*Opus advisor/i, /Opus.*Fable advisor/i, /weaker/i, /\/advisor/]) assert.match(text, words);
});

test('UT_Advisor_Flag (AV2): each advisor right after the effort, in the preview, the launch and config.txt; None adds nothing', () => {
  for (const adv of ['opus', 'fable']) {
    const d = sandbox('flag-' + adv);
    const p = open(d);
    p.setRadio('flag-model', 'sonnet');
    p.setRadio('flag-effort', 'high');
    pick(p, adv);
    assert.strictEqual(p.el('flag-effective').innerText, '--model sonnet --permission-mode auto --effort high --advisor ' + adv + ' --continue');
    launch(d, p);
    assert.strictEqual(claudeFlags(d), '--model sonnet --permission-mode auto --effort high --advisor ' + adv);
    assert.strictEqual(read(d, 'kivun-claude-flags.txt'), '--continue');
  }
  const d = sandbox('flag-none');
  const p = open(d);
  pick(p, '');
  assert.doesNotMatch(p.el('flag-effective').innerText, /--advisor/);
  launch(d, p);
  assert.doesNotMatch(claudeFlags(d), /--advisor/);
});

test('UT_Advisor_Custom (AV2): an advisor typed in Custom decides; Claude never gets two', () => {
  const d = sandbox('custom');
  const p = open(d);
  p.el('flag-custom').value = '--advisor sonnet';
  pick(p, 'fable');
  const shown = p.el('flag-effective').innerText;
  assert.strictEqual((shown.match(/--advisor/g) || []).length, 1, shown);
  assert.match(shown, /--advisor sonnet/);
  launch(d, p);
  assert.strictEqual((claudeFlags(d).match(/--advisor/g) || []).length, 1);
});

test('UT_Advisor_Profiles (AV4): a named profile reopens on its advisor; Default opens on None', () => {
  const list = [prof('Default'), prof('Hard')];
  const d = sandbox('profiles', { profiles: PROFILES(list, 'Hard') });
  const p = open(d);
  pick(p, 'fable');
  launch(d, p);
  const q = open(d);
  assert.strictEqual(checked(q, 'flag-advisor'), 'fable', 'Hard reopens on Fable');
  q.ctx.switchToProfile('Default');
  assert.strictEqual(checked(q, 'flag-advisor'), '', 'Default opens on None');
  pick(q, 'opus');
  q.ctx.switchToProfile('Hard');
  q.ctx.switchToProfile('Default');
  assert.strictEqual(checked(q, 'flag-advisor'), '', 'Default keeps no advisor');
  const saved = JSON.parse(read(d, 'profiles.json')).profiles;
  assert.ok(!('advisor' in saved.find(x => x.name === 'Default')), 'Default saves no advisor field');
});

test('UT_Advisor_ConfigRead (AV4): an advisor in CLAUDE_FLAGS never shows in the Custom box', () => {
  const d = sandbox('config', { profiles: null, config: CONFIG.replace('CLAUDE_FLAGS=', 'CLAUDE_FLAGS=--model sonnet --advisor opus --verbose') });
  const p = open(d);
  assert.doesNotMatch(p.el('flag-custom').value, /--advisor|opus/);
  assert.match(p.el('flag-custom').value, /--verbose/);
});

test('UT_Advisor_OtherAgents (AV1): Codex hides the row', () => {
  const d = sandbox('codex', { codex: true, profiles: PROFILES([prof('Default', { agent: 'codex', codex: { model: '', conv: 'fresh', customFlags: '', startupCmds: '' } })]) });
  const p = open(d);
  assert.strictEqual(p.ctx.currentAgent, 'codex');
  assert.strictEqual(p.el('advisor-lbl').style.display, 'none');
  assert.strictEqual(p.el('claude-advisor').style.display, 'none');
});
