// Keep the PC awake while Claude works or waits for its limit (docs/REQUIREMENTS-keep-awake.md, KA1-KA7, KA9).
// Runs keep-awake.js in a sealed folder with a fixed clock; the holder test starts the real holder (Windows only).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const fx = require('./codex-fixture');

const MODULE = path.join(fx.SOURCE, 'keep-awake.js');
const ka = require(MODULE);
const NOW = 4102444800;          // 2100-01-01, a fixed clock
const HOUR = 3600;

function sandbox(name, config) {
  const d = fx.makeEnv('ka-' + name, { fakeCodex: false });
  d.lp = path.join(d.env.LOCALAPPDATA, 'LaunchpadAI');
  d.awake = path.join(d.lp, 'awake');
  fs.mkdirSync(d.lp, { recursive: true });
  fs.writeFileSync(path.join(d.lp, 'config.txt'), config != null ? config : 'RESPONSE_LANGUAGE=english\r\nAUTO_CONTINUE=false\r\n');
  d.started = 0;
  d.opts = (now) => ({ now: now != null ? now : NOW, launchpadDir: d.lp, startHolder: () => { d.started++; } });
  return d;
}
const ev = (d, name, extra) => Object.assign({ session_id: 's1', cwd: d.work, hook_event_name: name }, extra || {});
const fire = (d, name, extra, now) => ka.handle(ev(d, name, extra), d.opts(now));
// What this session asks for, as saved: 0 when it asks for nothing.
function asked(d, sid) {
  const f = path.join(d.awake, (sid || 's1') + '.json');
  if (!fs.existsSync(f)) return 0;
  return JSON.parse(fs.readFileSync(f, 'utf8')).until || 0;
}
// The status bar saves the 5-hour reset for the folder, the way Claude Code hands it over.
function statusBar(d, fiveHour) {
  const r = cp.spawnSync(process.execPath, [path.join(fx.SOURCE, 'statusline.mjs')], {
    input: JSON.stringify({ rate_limits: { five_hour: fiveHour }, workspace: { current_dir: d.work } }),
    env: d.env, encoding: 'utf8', windowsHide: true,
  });
  assert.strictEqual(r.status, 0, r.stderr);
}

test('UT_KeepAwake_Working (KA1): a prompt and every tool ask for the next 60 minutes, and move it on', () => {
  const d = sandbox('work');
  assert.strictEqual(fire(d, 'UserPromptSubmit'), NOW + HOUR);
  assert.strictEqual(asked(d), NOW + HOUR);
  assert.ok(d.started >= 1, 'the holder is started');
  fire(d, 'PostToolUse', { tool_name: 'Bash' }, NOW + 1800);
  assert.strictEqual(asked(d), NOW + 1800 + HOUR, 'a tool moves it on');
  fire(d, 'PostToolUseFailure', { tool_name: 'Bash' }, NOW + 2000);
  assert.strictEqual(asked(d), NOW + 2000 + HOUR, 'a failed tool is work too');
});

test('UT_KeepAwake_Limit (KA2): a 5-hour limit holds until 10 minutes after its reset, and only then', () => {
  const d = sandbox('limit');
  fire(d, 'UserPromptSubmit');
  statusBar(d, { used_percentage: 100, resets_at: NOW + 2 * HOUR });
  assert.strictEqual(fire(d, 'StopFailure', { error: 'rate_limit' }), NOW + 2 * HOUR + 600);
  assert.strictEqual(asked(d), NOW + 2 * HOUR + 600);
  assert.strictEqual(fire(d, 'Notification', { notification_type: 'quota_auto_resume_fired' }, NOW + 2 * HOUR + 60), NOW + 2 * HOUR + 60 + HOUR, 'the continue counts as work');
  for (const t of ['quota_auto_resume_stale', 'quota_auto_resume_disabled']) {
    fire(d, 'UserPromptSubmit');
    assert.strictEqual(fire(d, 'Notification', { notification_type: t }), 0, t);
    assert.strictEqual(asked(d), 0, t);
  }
});

test('UT_KeepAwake_LimitNotKnown (KA2): no reset saved, a far reset, a past reset or another error ask for nothing', () => {
  const none = sandbox('limit-none');
  fire(none, 'UserPromptSubmit');
  assert.strictEqual(fire(none, 'StopFailure', { error: 'rate_limit' }), 0, 'no reset saved');
  assert.strictEqual(asked(none), 0);
  const far = sandbox('limit-far');
  statusBar(far, { used_percentage: 100, resets_at: NOW + 3 * 24 * HOUR });
  assert.strictEqual(fire(far, 'StopFailure', { error: 'rate_limit' }), 0, 'a weekly-limit reset days away');
  const edge = sandbox('limit-edge');
  statusBar(edge, { used_percentage: 100, resets_at: NOW + 5 * HOUR + 600 });
  assert.strictEqual(fire(edge, 'StopFailure', { error: 'rate_limit' }), NOW + 5 * HOUR + 1200, '5 hours 10 minutes away still counts');
  statusBar(edge, { used_percentage: 100, resets_at: NOW + 5 * HOUR + 601 });
  assert.strictEqual(fire(edge, 'StopFailure', { error: 'rate_limit' }), 0, 'one second more does not');
  const past = sandbox('limit-past');
  statusBar(past, { used_percentage: 100, resets_at: NOW - 60 });
  assert.strictEqual(fire(past, 'StopFailure', { error: 'rate_limit' }), 0, 'a reset already gone');
  const other = sandbox('limit-other');
  statusBar(other, { used_percentage: 100, resets_at: NOW + HOUR });
  fire(other, 'UserPromptSubmit');
  assert.strictEqual(fire(other, 'StopFailure', { error: 'server_error' }), 0, 'another error ends the request');
  assert.strictEqual(asked(other), 0);
});

test('UT_KeepAwake_Person (KA3): the end of a turn, a question for the person or the end of the session stop at once', () => {
  const d = sandbox('person');
  for (const [name, extra] of [['Stop', {}], ['SessionEnd', { reason: 'exit' }],
    ['Notification', { notification_type: 'permission_prompt' }], ['Notification', { notification_type: 'idle_prompt' }],
    ['Notification', { notification_type: 'agent_needs_input' }], ['Notification', { notification_type: 'elicitation_dialog' }],
    ['Notification', { notification_type: 'elicitation_url_dialog' }]]) {
    fire(d, 'UserPromptSubmit');
    assert.strictEqual(fire(d, name, extra), 0, name + ' ' + (extra.notification_type || ''));
    assert.strictEqual(asked(d), 0, name + ' ' + (extra.notification_type || ''));
  }
  fire(d, 'UserPromptSubmit');
  fire(d, 'Notification', { notification_type: 'auth_success' }, NOW + 100);
  assert.strictEqual(asked(d), NOW + HOUR, 'another notification changes nothing');
});

test('UT_KeepAwake_Sessions (KA4, KA5): awake while one request runs; never on an ended or run-out one', () => {
  const d = sandbox('many');
  fire(d, 'UserPromptSubmit');
  ka.handle(Object.assign(ev(d, 'UserPromptSubmit'), { session_id: 's2' }), d.opts(NOW + 600));
  assert.strictEqual(ka.needAwake(d.awake, NOW + 700), true);
  fire(d, 'Stop', {}, NOW + 700);
  assert.strictEqual(ka.needAwake(d.awake, NOW + 800), true, 's2 still works');
  assert.strictEqual(ka.needAwake(d.awake, NOW + 600 + HOUR), false, 's2 crashed: its hour ran out');
  ka.handle(Object.assign(ev(d, 'SessionEnd'), { session_id: 's2' }), d.opts(NOW + 900));
  assert.strictEqual(ka.needAwake(d.awake, NOW + 901), false, 'both ended');
  assert.strictEqual(ka.needAwake(path.join(d.root, 'no-such-folder'), NOW), false, 'no folder, no request');
});

test('UT_KeepAwake_OneHolder (KA4): a live holder is not started twice; a dead or silent one is replaced', () => {
  const d = sandbox('holder');
  fs.mkdirSync(d.awake, { recursive: true });
  const pidFile = path.join(d.awake, 'holder.pid');
  fs.writeFileSync(pidFile, String(process.pid));          // alive, and just touched
  fire(d, 'UserPromptSubmit');
  assert.strictEqual(d.started, 0, 'the running holder is kept');
  const old = new Date(Date.now() - 10 * 60 * 1000);
  fs.utimesSync(pidFile, old, old);                         // not touched for 10 minutes
  fire(d, 'PostToolUse');
  assert.strictEqual(d.started, 1, 'a silent holder is replaced');
  fs.writeFileSync(pidFile, '999999');                     // no such process
  fire(d, 'PostToolUse');
  assert.strictEqual(d.started, 2, 'a dead holder is replaced');
  fire(d, 'Stop');
  assert.strictEqual(d.started, 2, 'ending a request starts nothing');
});

test('UT_KeepAwake_Switch (KA7): KEEP_AWAKE=false asks for nothing and drops the running requests; no line = on', () => {
  const on = sandbox('switch-on', 'RESPONSE_LANGUAGE=english\r\n');
  assert.strictEqual(fire(on, 'UserPromptSubmit'), NOW + HOUR, 'no line counts as on');
  const d = sandbox('switch-off', 'RESPONSE_LANGUAGE=english\r\nKEEP_AWAKE=true\r\n');
  fire(d, 'UserPromptSubmit');
  ka.handle(Object.assign(ev(d, 'UserPromptSubmit'), { session_id: 's2' }), d.opts());
  fs.writeFileSync(path.join(d.lp, 'config.txt'), 'RESPONSE_LANGUAGE=english\r\nKEEP_AWAKE = False\r\n');
  const before = d.started;
  assert.strictEqual(fire(d, 'PostToolUse', {}, NOW + 10), 0);
  assert.strictEqual(d.started, before, 'no holder started');
  assert.strictEqual(ka.needAwake(d.awake, NOW + 11), false, 'the other session\'s request is dropped too');
});

test('UT_KeepAwake_Silent (KA9): broken input or files never print, never fail', () => {
  const d = sandbox('silent');
  for (const input of ['', 'not json', '[]', '{"hook_event_name":"Stop"}']) {
    const r = cp.spawnSync(process.execPath, [MODULE, 'hook'], { input, env: d.env, encoding: 'utf8', windowsHide: true });
    assert.strictEqual(r.status, 0, JSON.stringify(input));
    assert.strictEqual(r.stdout + r.stderr, '', JSON.stringify(input));
  }
  fs.mkdirSync(d.awake, { recursive: true });
  fs.writeFileSync(path.join(d.awake, 'bad.json'), '{oops');
  assert.strictEqual(ka.needAwake(d.awake, NOW), false, 'a broken file is no request');
  fs.writeFileSync(path.join(d.lp, 'ratelimit-00000000.json'), 'garbage');
  assert.doesNotThrow(() => fire(d, 'StopFailure', { error: 'rate_limit' }));
  assert.doesNotThrow(() => ka.handle(null, d.opts()));
  assert.doesNotThrow(() => ka.handle({ hook_event_name: 'UserPromptSubmit', session_id: '..\\..\\evil' }, d.opts()));
  assert.ok(!fs.existsSync(path.join(d.lp, 'evil.json')) && !fs.existsSync(path.join(d.env.LOCALAPPDATA, 'evil.json')), 'a session id never leaves the folder');
});

test('UT_KeepAwake_IdleOnly (KA6): only the idle-sleep request, from the signed program; no power setting, no admin', () => {
  const holder = fs.readFileSync(path.join(fx.REPO || path.resolve(fx.SOURCE, '..'), 'picker-app', 'KeepAwake.cs'), 'utf8');
  assert.match(holder, /SetThreadExecutionState/);
  assert.match(holder, /HOLD\s*=\s*ES_CONTINUOUS\s*\|\s*ES_SYSTEM_REQUIRED\s*;/, 'ES_CONTINUOUS | ES_SYSTEM_REQUIRED');
  assert.doesNotMatch(holder, /AWAYMODE|0x00000040|DISPLAY_REQUIRED|0x00000002/i, 'no away mode, no screen hold');
  const both = holder + fs.readFileSync(MODULE, 'utf8');
  assert.doesNotMatch(both, /powercfg|RunAs|-Verb|powershell/i, 'no power settings, no admin, no script host');
  assert.match(fs.readFileSync(MODULE, 'utf8'), /LaunchpadPicker\.exe/, 'the holder is Launchpad\'s own program');
});

test('UT_KeepAwake_Holder (KA4, KA5): the real holder holds while a request runs and exits by itself after', { skip: process.platform !== 'win32' }, async () => {
  const d = sandbox('real');
  fs.mkdirSync(d.awake, { recursive: true });
  const now = () => Math.floor(Date.now() / 1000);
  fs.writeFileSync(path.join(d.awake, 's1.json'), JSON.stringify({ until: now() + 120 }));
  const pid = ka.startHolder(d.awake, { pollSec: 1, graceSec: 2 });
  assert.ok(pid > 0, 'started');
  const pidFile = path.join(d.awake, 'holder.pid'), log = path.join(d.awake, 'holder.log');
  const wait = async (ok, ms) => { const end = Date.now() + ms; while (Date.now() < end) { if (ok()) return true; await new Promise(r => setTimeout(r, 250)); } return ok(); };
  const alive = () => { try { process.kill(pid, 0); return true; } catch (e) { return false; } };
  assert.ok(await wait(() => fs.existsSync(log) && /^hold \d+/m.test(fs.readFileSync(log, 'utf8')), 30000), 'holds: ' + (fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : 'no log'));
  assert.ok(/^hold [1-9]/m.test(fs.readFileSync(log, 'utf8')), 'Windows took the request');
  assert.strictEqual(fs.readFileSync(pidFile, 'utf8').trim(), String(pid));
  fs.writeFileSync(path.join(d.awake, 's1.json'), JSON.stringify({ until: 0 }));
  assert.ok(await wait(() => !alive(), 20000), 'exits by itself after the request ended');
  assert.match(fs.readFileSync(log, 'utf8'), /^release/m);
  assert.ok(!fs.existsSync(pidFile), 'cleans up');
});
