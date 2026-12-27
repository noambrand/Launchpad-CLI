// The record of the switches, and switches that can't work (docs/REQUIREMENTS-agent-switch.md, AS3, AS12-AS14, AS16).
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), cp = require('child_process');
const fx = require('./agent-switch-fixture');
function ready(name, opts) { const d = fx.makeEnv(name, opts), f = fx.claudeFile(d, 's1', [fx.user(0, 'Start HERON-17'), fx.reply(1, 'Done')]); fx.start(d, 's1', f); return { d, f }; }
const journal = c => fs.readFileSync(path.join(c, 'journal.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l));
const status = o => ({ LAUNCHPAD_TEST_CODEX_STATUS: JSON.stringify(Object.assign({ signedIn: true, atLimit: false, resetsAt: 0 }, o)) });
const askSwitch = (d, f) => fs.writeFileSync(fx.tabFile(d, 'request'), 'codex');

test('UT_AgentSwitch_Record_Files (AS16): the record, one line per switch, and the handoff file', () => {
  const { d } = ready('rec-files');
  const s = fx.toCodex(d), [c] = fx.conversations(d), rec = JSON.parse(fs.readFileSync(path.join(c, 'conversation.json'), 'utf8'));
  assert.strictEqual(rec.folder, d.work); assert.strictEqual(rec.active, 'codex'); assert.ok(JSON.stringify(rec).includes('s1'));
  const j = journal(c); assert.strictEqual(j.length, 1);
  assert.strictEqual(j[0].from, 'claude'); assert.strictEqual(j[0].to, 'codex'); assert.strictEqual(j[0].result, 'ok');
  assert.strictEqual(fs.readFileSync(path.join(c, 'handoff-1.md'), 'utf8').trim(), s.text.trim()); assert.strictEqual(s.launch.handoff, path.join(c, 'handoff-1.md'));
});

test('UT_AgentSwitch_Record_Damaged (AS16): a damaged record counts as missing and stops nothing', () => {
  const { d, f } = ready('rec-damaged');
  fx.toCodex(d);
  for (const c of fx.conversations(d)) fs.writeFileSync(path.join(c, 'conversation.json'), '{"schema":1,"fol');
  const r = fx.start(d, 's1', f, 'resume'); assert.strictEqual(r.status, 0); assert.strictEqual(fx.context(r), '');
  const again = fx.toCodex(d); assert.strictEqual(again.r.status, 0, again.r.stdout + again.r.stderr); assert.match(again.text, /HERON-17/);
});

test('UT_AgentSwitch_Record_Two (AS15, AS16): two conversations of one folder stay apart', () => {
  const { d } = ready('rec-two');
  fx.toCodex(d);
  const g = fx.claudeFile(d, 's2', [fx.user(0, 'Another job'), fx.reply(1, 'Ok')]); fx.start(d, 's2', g);
  const two = fx.toCodex(d);
  assert.strictEqual(fx.conversations(d).length, 2); assert.match(two.text, /Another job/); assert.ok(!/HERON-17/.test(two.text)); assert.strictEqual(two.launch.sessionId, null);
});

test('UT_AgentSwitch_Told (AS12): before the first switch the person is told where it goes and can say no', () => {
  const { d } = ready('rec-told', { told: false });
  const no = fx.begin(d, 'codex', 'n\n');
  assert.notStrictEqual(no.status, 0); assert.match(no.stdout, /OpenAI/); assert.match(no.stdout, /ChatGPT/); assert.match(no.stdout, /Enter/);
  assert.ok(!fs.existsSync(fx.tabFile(d, 'next'))); assert.strictEqual(fx.conversations(d).filter(c => fs.existsSync(path.join(c, 'handoff-1.md'))).length, 0, 'nothing prepared after a no');
  const yes = fx.begin(d, 'codex', '\n'); assert.strictEqual(yes.status, 0, yes.stdout + yes.stderr); assert.match(yes.stdout, /OpenAI/);
  const later = fx.begin(d, 'codex', ''); assert.strictEqual(later.status, 0); assert.doesNotMatch(later.stdout, /Enter/, 'asked once');
});

test('UT_AgentSwitch_Refused (AS13): signed out, at its limit or missing: a plain sentence, and Claude goes on', () => {
  const { d, f } = ready('rec-refused');
  const cases = [[status({ signedIn: false }), /sign/i], [status({ atLimit: true, resetsAt: Math.floor(Date.now() / 1000) + 3600 }), /limit/i]];
  for (const [env, re] of cases) {
    const atPrompt = fx.begin(d, 'codex', '\n', env); assert.strictEqual(atPrompt.status, 1); assert.match(atPrompt.stdout, re);
    askSwitch(d, f);
    const inside = fx.begin(d, 'codex', '\n', env); assert.strictEqual(inside.status, 3, 'the same Claude conversation opens again'); assert.strictEqual(fx.next(d), 's1');
    assert.ok(!fs.existsSync(fx.tabFile(d, 'request')), 'the request is used up');
  }
  const m = fx.makeEnv('rec-nocodex', { fakeCodex: false, told: false }), g = fx.claudeFile(m, 's1', [fx.user(0, 'x')]); fx.start(m, 's1', g);
  const none = fx.begin(m, 'codex', '\n', { PATH: path.join(process.env.SystemRoot || 'C:\\Windows', 'System32') + ';' + path.dirname(process.execPath), APPDATA: m.root });
  assert.strictEqual(none.status, 1); assert.match(none.stdout, /Codex/); assert.doesNotMatch(none.stdout + none.stderr, /at .*\.js:\d+/, 'no program error text');
});

test('UT_AgentSwitch_NoConversation (AS13): with nothing said yet there is no switch', () => {
  const d = fx.makeEnv('rec-none');
  const r = fx.begin(d, 'codex'); assert.strictEqual(r.status, 1); assert.match(r.stdout, /conversation/i);
});

test('UT_AgentSwitch_StillRunning (AS3): while this tab\'s Claude still runs there is no switch', async () => {
  const { d } = ready('rec-running');
  const p = cp.spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { stdio: 'ignore', windowsHide: true });
  try {
    fs.writeFileSync(path.join(d.claude, 'sessions', p.pid + '.json'), JSON.stringify({ pid: p.pid, sessionId: 's1', cwd: d.work, kind: 'interactive' }));
    const r = fx.begin(d, 'codex'); assert.notStrictEqual(r.status, 0); assert.match(r.stdout, /still running/i); assert.ok(!fs.existsSync(fx.tabFile(d, 'next')) || fx.next(d) === 's1');
  } finally { p.kill(); }
});

test('UT_AgentSwitch_OtherTab (AS3): another Claude in the same folder is named, and it goes on only after a yes', () => {
  const { d } = ready('rec-other');
  const p = cp.spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { stdio: 'ignore', windowsHide: true });
  try {
    fs.writeFileSync(path.join(d.claude, 'sessions', p.pid + '.json'), JSON.stringify({ pid: p.pid, sessionId: 'other', cwd: d.work.toUpperCase(), kind: 'interactive' }));
    const no = fx.begin(d, 'codex', 'n\n'); assert.notStrictEqual(no.status, 0); assert.match(no.stdout, /same folder/i);
    assert.strictEqual(fx.begin(d, 'codex', '\n').status, 0);
  } finally { p.kill(); }
});

test('UT_AgentSwitch_AutoContinue (AS14): the folder is marked while Codex carries on, and freed when Claude is back', () => {
  const { d, f } = ready('rec-auto');
  const marks = () => fs.readdirSync(d.lp).filter(n => /^switched-[0-9a-f]{8}\.txt$/.test(n));
  fx.toCodex(d); assert.strictEqual(marks().length, 1);
  const { hashCwd } = require(path.join(fx.SOURCE, 'keep-awake.js')); assert.strictEqual(marks()[0], 'switched-' + hashCwd(d.work) + '.txt');
  fx.start(d, 's1', f, 'resume'); assert.strictEqual(marks().length, 0);
});
