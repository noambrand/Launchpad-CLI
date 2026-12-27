// Carrying on in Codex by itself at Claude's usage limit (docs/REQUIREMENTS-agent-switch.md, AS22-AS28).
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), cp = require('child_process');
const fx = require('./agent-switch-fixture');
const REAL = "You've hit your session limit · resets 8:20pm (Asia/Jerusalem)";
function ready(name, on) {
  const d = fx.makeEnv(name), f = fx.claudeFile(d, 's1', [fx.user(0, 'Start HERON-17'), fx.reply(1, 'Half done')]);
  fs.writeFileSync(path.join(d.lp, 'config.txt'), 'AGENT=claude\r\n' + (on == null ? '' : 'SWITCH_AT_LIMIT=' + on + '\r\n'));
  fx.start(d, 's1', f); return { d, f };
}
function claude(d, session, cwd) {
  const p = cp.spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { stdio: 'ignore', windowsHide: true });
  fs.writeFileSync(path.join(d.claude, 'sessions', p.pid + '.json'), JSON.stringify({ pid: p.pid, sessionId: session, cwd: cwd || d.work, kind: 'interactive' })); return p;
}
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return false; } };
const fail = (d, f, error, text, env) => fx.hook(d, { hook_event_name: 'StopFailure', session_id: 's1', transcript_path: f, cwd: d.work, error, last_assistant_message: text }, env);
function until(ok, ms) { for (let i = 0; i < ms / 100; i++) { if (ok()) return true; fx.sleep(100); } return ok(); }
const atLimit = JSON.stringify({ signedIn: true, atLimit: true, resetsAt: 0 }), out = JSON.stringify({ signedIn: false });

test('UT_AgentSwitch_Auto_Ticked (AS22): at the limit Claude is ended, and Codex carries on with no question', () => {
  const { d, f } = ready('au-on', 'true'), p = claude(d, 's1');
  try {
    const r = fail(d, f, 'rate_limit', REAL); assert.strictEqual(r.status, 0);
    assert.ok(until(() => !alive(p.pid), 9000), 'Claude has ended'); assert.ok(fs.existsSync(fx.tabFile(d, 'request')));
    fs.rmSync(path.join(d.lp, 'conversations', 'told.txt'), { force: true });
    const s = fx.toCodex(d, ''); assert.strictEqual(s.r.status, 0, s.r.stdout + s.r.stderr); assert.doesNotMatch(s.r.stdout, /Enter/); assert.match(s.text, /HERON-17/); assert.match(s.r.stdout, /limit/i);
  } finally { p.kill(); }
});
test('UT_AgentSwitch_Auto_Off (AS22, AS26): not ticked, nothing is ended and the status line gets its hint', () => {
  for (const on of [null, 'false']) { const { d, f } = ready('au-off', on), p = claude(d, 's1');
    try { fail(d, f, 'rate_limit', REAL); fx.sleep(1500); assert.ok(alive(p.pid)); assert.ok(!fs.existsSync(fx.tabFile(d, 'request'))); assert.ok(fs.existsSync(fx.tabFile(d, 'limit')));
      fx.say(d, 's1', f, 'go on'); assert.ok(!fs.existsSync(fx.tabFile(d, 'limit')), 'gone with the next message'); } finally { p.kill(); } }
});
test('UT_AgentSwitch_Auto_RealLimitOnly (AS23): every wording of the person\'s own limit, and nothing else', () => {
  const { d, f } = ready('au-real', 'false'), hint = () => { const h = fs.existsSync(fx.tabFile(d, 'limit')); fs.rmSync(fx.tabFile(d, 'limit'), { force: true }); return h; };
  for (const t of [REAL, "You've hit your weekly limit · resets Dec 30", "You've hit your 5-hour limit · resets 8:20pm", "You've reached your Fable limit for this week. Switch models?", "You've hit your usage limit", 'Claude usage limit reached. Your limit will reset at 7pm']) { fail(d, f, 'rate_limit', t); assert.ok(hint(), t); }
  for (const [e, t] of [['rate_limit', "API Error: Request rejected (429) · This request would exceed your account's rate limit."], ['rate_limit', 'Server is temporarily limiting requests (not your usage limit)'], ['rate_limit', "You've hit your fast limit"], ['rate_limit', ''],
    ['authentication_failed', 'Invalid API key'], ['server_error', REAL], ['unknown', REAL]]) { fail(d, f, e, t); assert.ok(!hint(), e + ' ' + t); }
});
test('UT_AgentSwitch_Auto_NotReady (AS24): Codex at its limit or signed out, or another Claude in the folder: Claude is left alone', () => {
  for (const [n, env, other] of [['limit', { LAUNCHPAD_TEST_CODEX_STATUS: atLimit }], ['out', { LAUNCHPAD_TEST_CODEX_STATUS: out }], ['other', {}, true]]) {
    const { d, f } = ready('au-no-' + n, 'true'), p = claude(d, 's1'), q = other ? claude(d, 's2') : null;
    try { fail(d, f, 'rate_limit', REAL, env); assert.ok(until(() => fs.existsSync(fx.tabFile(d, 'limit')), 9000), n + ': the hint shows'); fx.sleep(1200); assert.ok(alive(p.pid), n); assert.ok(!fs.existsSync(fx.tabFile(d, 'request'))); } finally { p.kill(); if (q) q.kill(); }
  }
});
test('UT_AgentSwitch_Auto_Once (AS25): the same limit switches once; the next limit again', () => {
  const { d, f } = ready('au-once', 'true'); let p = claude(d, 's1');
  fail(d, f, 'rate_limit', REAL); assert.ok(until(() => !alive(p.pid), 9000)); fx.toCodex(d, '');
  p = claude(d, 's1'); try { fail(d, f, 'rate_limit', REAL); fx.sleep(3000); assert.ok(alive(p.pid), 'not sent away again before the reset');
    fail(d, f, 'rate_limit', "You've hit your session limit · resets 1:20am (Asia/Jerusalem)"); assert.ok(until(() => !alive(p.pid), 9000), 'a new limit'); } finally { p.kill(); }
});
test('UT_AgentSwitch_Auto_Elsewhere (AS18, AS22): a Claude that Launchpad did not open is never ended', () => {
  const { d, f } = ready('au-else', 'true'), p = claude(d, 's1');
  try { const r = fail(d, f, 'rate_limit', REAL, { LAUNCHPAD_SWITCH_TAB: '' }); assert.strictEqual(r.stdout + r.stderr, ''); fx.sleep(2500); assert.ok(alive(p.pid)); } finally { p.kill(); }
});
test('UT_AgentSwitch_Auto_StatusLine (AS26): the hint shows on the status line only while its file is there', () => {
  const { d } = ready('au-line', 'false'), app = path.join(d.root, 'app'); fs.mkdirSync(path.join(app, 'conversations', 'tabs'), { recursive: true });
  for (const n of ['statusline.mjs', 'statusline-usage.cjs']) fs.copyFileSync(path.join(fx.SOURCE, n), path.join(app, n));
  const line = env => cp.spawnSync(process.execPath, [path.join(app, 'statusline.mjs')], { input: JSON.stringify({ session_id: 's1', workspace: { current_dir: d.work } }), env: Object.assign({}, d.env, env), encoding: 'utf8', windowsHide: true }).stdout.replace(/\x1b\[[\d;]*m/g, '');
  assert.doesNotMatch(line({}), /switch to codex/); fs.writeFileSync(path.join(app, 'conversations', 'tabs', d.tab + '.limit'), '1');
  assert.match(line({}), /type: switch to codex/); assert.doesNotMatch(line({ LAUNCHPAD_SWITCH_TAB: '' }), /switch to codex/); assert.doesNotMatch(line({ LAUNCHPAD_SWITCH_TAB: '../../x' }), /switch to codex/);
});
test('UT_AgentSwitch_Auto_Awake (AS27): the PC is asked to stay awake while Codex works, and no longer once it has ended', () => {
  const { d } = ready('au-awake', 'false'), wants = () => fs.existsSync(path.join(d.lp, 'awake', 'codex-' + d.tab + '.json'));
  const env = { LAUNCHPAD_TEST_AWAKE_MS: '200' }, s = fx.begin(d, 'codex', '\n', env); assert.strictEqual(s.status, 0, s.stdout);
  assert.ok(until(wants, 6000), 'asked'); fx.run(d, ['ended', 'codex'], '', env); assert.ok(until(() => !wants(), 6000), 'taken back');
  const o = ready('au-awake-off', 'false').d; fs.appendFileSync(path.join(o.lp, 'config.txt'), 'KEEP_AWAKE=false\r\n'); fx.begin(o, 'codex', '\n', env); fx.sleep(1500); assert.ok(!fs.existsSync(path.join(o.lp, 'awake', 'codex-' + o.tab + '.json')));
  fx.run(o, ['ended', 'codex'], '', env);
});
