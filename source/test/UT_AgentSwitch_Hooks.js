// The phrase typed in Claude, and what a resumed Claude is told (docs/REQUIREMENTS-agent-switch.md, AS1, AS13, AS15, AS18).
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), cp = require('child_process');
const fx = require('./agent-switch-fixture');
function ready(name) { const d = fx.makeEnv(name), f = fx.claudeFile(d, 's1', [fx.user(0, 'Start HERON-17'), fx.reply(1, 'Done')]); fx.start(d, 's1', f); return { d, f }; }
function fakeClaude(d, session) {
  const p = cp.spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { stdio: 'ignore', windowsHide: true });
  fs.writeFileSync(path.join(d.claude, 'sessions', p.pid + '.json'), JSON.stringify({ pid: p.pid, sessionId: session, cwd: d.work, kind: 'interactive' }));
  return p;
}
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return false; } };

test('UT_AgentSwitch_Hooks_Phrase (AS1): the phrase stops before the model, ends this Claude and leaves the request for the tab', () => {
  for (const phrase of ['switch to codex', '  Switch To Codex. ', 'SWITCH TO CODEX']) {
    const { d, f } = ready('hk-phrase'), p = fakeClaude(d, 's1'), other = fakeClaude(d, 's2');
    try {
      const r = fx.say(d, 's1', f, phrase);
      assert.strictEqual(r.status, 2, 'blocked: ' + phrase); assert.match(r.stderr, /Codex/);
      assert.ok(fs.existsSync(fx.tabFile(d, 'request')));
      for (let i = 0; i < 50 && alive(p.pid); i++) fx.sleep(100);
      assert.ok(!alive(p.pid), 'this tab\'s Claude has ended'); assert.ok(alive(other.pid), 'another Claude goes on');
    } finally { p.kill(); other.kill(); }
  }
});

test('UT_AgentSwitch_Hooks_OtherPrompts (AS18): every other message goes to Claude unchanged', () => {
  const { d, f } = ready('hk-others');
  for (const t of ['switch to codex and fix the tests', 'please switch to codex', 'codex', '/clear', '', 'שלום']) {
    const r = fx.say(d, 's1', f, t); assert.strictEqual(r.status, 0, t); assert.strictEqual(r.stdout + r.stderr, '', t);
  }
  assert.ok(!fs.existsSync(fx.tabFile(d, 'request')));
});

test('UT_AgentSwitch_Hooks_Elsewhere (AS18): in a Claude that Launchpad did not open the phrase is an ordinary message', () => {
  const { d, f } = ready('hk-elsewhere'), p = fakeClaude(d, 's1');
  try { const r = fx.say(d, 's1', f, 'switch to codex', { LAUNCHPAD_SWITCH_TAB: '' }); assert.strictEqual(r.status, 0); assert.strictEqual(r.stdout + r.stderr, ''); fx.sleep(1200); assert.ok(alive(p.pid)); } finally { p.kill(); }
});

test('UT_AgentSwitch_Hooks_NoProcess (AS1, AS13): when Claude can\'t be ended from inside, the person is told what to type', () => {
  const { d, f } = ready('hk-noprocess');
  const r = fx.say(d, 's1', f, 'switch to codex');
  assert.strictEqual(r.status, 2); assert.match(r.stderr, /\/exit/); assert.match(r.stderr, /codex/); assert.ok(!fs.existsSync(fx.tabFile(d, 'request')));
});

test('UT_AgentSwitch_Hooks_OpenedAnotherWay (AS15): Claude opened from anywhere is told what Codex did, also when Codex\'s tab was just closed', () => {
  const { d, f } = ready('hk-another');
  const one = fx.toCodex(d);
  fx.codexFile(d, fx.uuid(), [fx.cxUser(20, one.text), fx.cxReply(21, 'Codex wrote CEDAR-52')]);   // no "ended codex": the tab was closed
  assert.match(fx.context(fx.start(d, 's1', f, 'resume', { LAUNCHPAD_SWITCH_TAB: '' })), /CEDAR-52/);
});

test('UT_AgentSwitch_Hooks_Unrelated (AS15): a new or unrelated conversation is told nothing', () => {
  const { d } = ready('hk-unrelated');
  const one = fx.toCodex(d);
  fx.codexFile(d, fx.uuid(), [fx.cxUser(20, one.text), fx.cxReply(21, 'Codex wrote CEDAR-52')]);
  const g = fx.claudeFile(d, 's9', [fx.user(0, 'x')]), r = fx.start(d, 's9', g, 'startup');
  assert.strictEqual(r.status, 0); assert.strictEqual(fx.context(r), ''); assert.strictEqual(r.stdout, '');
});

test('UT_AgentSwitch_Hooks_Silent (AS18): broken input or a missing folder never fails and never prints', () => {
  const { d } = ready('hk-silent');
  for (const [ev, env] of [['', {}], ['{broken', {}], ['[]', {}], ['{"hook_event_name":"SessionStart"}', {}], ['{"hook_event_name":"UserPromptSubmit","prompt":5}', {}],
    ['{"hook_event_name":"SessionStart","session_id":"s1","source":"resume","cwd":"X:\\\\gone"}', { LOCALAPPDATA: 'X:\\gone', KIVUN_DIR: 'X:\\gone' }]]) {
    const r = fx.hook(d, ev, env); assert.strictEqual(r.status, 0, ev + r.stderr); assert.strictEqual(r.stdout + r.stderr, '', ev);
  }
});

test('UT_AgentSwitch_Hooks_CodexFirst (AS1, AS4): a Codex conversation that never was in Claude goes on in a new Claude conversation', () => {
  const d = fx.makeEnv('hk-codexfirst'), id = fx.uuid();
  fx.codexFile(d, id, [fx.cxUser(1, 'Build the menu WILLOW-4'), fx.cxReply(2, 'Menu half done')]);
  const r = fx.begin(d, 'claude'); assert.strictEqual(r.status, 0, r.stdout + r.stderr); assert.strictEqual(fx.next(d), '', 'a new Claude conversation');
  const g = fx.claudeFile(d, 'new1', []), ctx = fx.context(fx.start(d, 'new1', g, 'startup'));
  assert.match(ctx, /WILLOW-4/); assert.match(ctx, /Menu half done/);
  fx.add(d, g, [fx.user(30, 'Go on'), fx.reply(31, 'Claude finished the menu')]);
  const back = fx.toCodex(d); assert.strictEqual(back.launch.sessionId, id); assert.match(back.text, /Claude finished the menu/); assert.ok(!/WILLOW-4/.test(back.text));
});
