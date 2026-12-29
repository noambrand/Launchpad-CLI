// The tabs that wait show the hour until the person answers, and a color: green = Claude finished, yellow = Claude can't
// go on without the person (docs/REQUIREMENTS-waiting-order.md, WO1-WO5, WO7, WO8, WO10-WO12, WO14, WO15). Runs
// `node waiting-order.js hook`, `front` and `clear` as Claude Code's hooks, the watcher and the picker run them, in a
// sealed folder, with the test switches from the requirements: what the hook would hand to the program goes to a file.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');
const SCRIPT = path.join(SOURCE, 'waiting-order.js');
const Z = '\u200B';
const marked = name => Z + name + Z;

// Three tabs: a session id, the plain folder name, the tab's program number. D and E are two tabs of one folder.
const A = { s: 'sess-a', n: 'alpha', t: 4101 }, B = { s: 'sess-b', n: 'beta', t: 4102 }, C = { s: 'sess-c', n: 'gamma', t: 4103 };
const D = { s: 'sess-d', n: 'same', t: 4104 }, E = { s: 'sess-e', n: 'same', t: 4105 };
const ALL = [A, B, C, D, E];

function sandbox(name, config) {
  const d = path.join(ROOT, 'tab-colors', name);
  fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const lp = path.join(d, 'LAD', 'LaunchpadAI');
  fs.mkdirSync(lp, { recursive: true });
  fs.writeFileSync(path.join(lp, 'config.txt'), config != null ? config : 'RESPONSE_LANGUAGE=english\r\n');
  return { dir: d, lp, waiting: path.join(lp, 'waiting'), plan: path.join(d, 'plan.txt'), alive: ALL.map(x => x.t), front: 0 };
}
function envFor(box, tab) {
  const e = Object.assign({}, process.env, {
    LOCALAPPDATA: path.join(box.dir, 'LAD'), LAUNCHPAD_TEST_WO_PLAN: box.plan, LAUNCHPAD_TEST_WO_ALIVE: box.alive.join(','),
    LAUNCHPAD_TEST_WO_FRONT: String(box.front),
  });
  delete e.LAUNCHPAD_TAB_TITLE; delete e.LAUNCHPAD_TEST_WO_TAB;
  if (tab) { e.LAUNCHPAD_TAB_TITLE = marked(tab.n); e.LAUNCHPAD_TEST_WO_TAB = String(tab.t); }
  return e;
}
function run(box, args, tab, input) {
  fs.rmSync(box.plan, { force: true });
  const r = cp.spawnSync(process.execPath, [SCRIPT, ...args], { input: input || '', env: envFor(box, tab), encoding: 'utf8', windowsHide: true, timeout: 30000 });
  assert.strictEqual(r.status, 0, args + ' exit ' + r.status + ' ' + (r.stderr || ''));
  assert.strictEqual(r.stdout + r.stderr, '', args + ' prints nothing');
  return plan(box);
}
const hook = (box, tab, event, extra) =>
  run(box, ['hook'], tab, JSON.stringify(Object.assign({ session_id: tab.s, cwd: box.dir, hook_event_name: event }, extra || {})));
const front = (box, n) => run(box, ['front', String(n)]);
// What was handed over: tab number -> { name, color } (color undefined: the line has none). null: nothing was handed over.
function plan(box) {
  if (!fs.existsSync(box.plan)) return null;
  const out = {};
  for (const line of fs.readFileSync(box.plan, 'utf8').split(/\r?\n/)) {
    if (!line) continue;
    const f = line.split('\t');
    assert.ok(f.length === 2 || f.length === 3, 'number, name and perhaps a color: ' + JSON.stringify(line));
    out[f[0]] = { name: f[1], color: f[2] };
  }
  return out;
}
const record = (box, tab) => {
  const f = path.join(box.waiting, tab.s + '.json');
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
};
const hhmm = ms => { const t = new Date(ms); return String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0'); };
const waits = (box, tab) => hhmm(record(box, tab).since) + ' ' + marked(tab.n);
const shown = box => fs.existsSync(path.join(box.waiting, 'shown.txt'))
  ? fs.readFileSync(path.join(box.waiting, 'shown.txt'), 'utf8').split(/\r?\n/).filter(Boolean) : [];

test('UT_TabColors_HourNoNumber (WO1): a waiting tab shows the hour and its name, no number, also when several wait', () => {
  const box = sandbox('hour');
  hook(box, A, 'Stop');
  hook(box, B, 'Stop');
  const p = hook(box, C, 'PermissionRequest', { tool_name: 'Bash' });
  for (const t of [A, B, C]) {
    assert.strictEqual(p[t.t].name, waits(box, t), t.n);
    assert.match(p[t.t].name, /^\d\d:\d\d \u200B/, 'the hour, then the name');
    assert.doesNotMatch(p[t.t].name, /\(\d+\)/, 'no number');
  }
});

test('UT_TabColors_Green (WO14): finished is green: the turn ended, or Claude says it is idle', () => {
  const box = sandbox('green');
  assert.strictEqual(hook(box, A, 'Stop')[A.t].color, 'green');
  assert.strictEqual(hook(box, B, 'Notification', { notification_type: 'idle_prompt' })[B.t].color, 'green');
});

test('UT_TabColors_Yellow (WO14): stuck is yellow: a permission, a question, a plan, an error, and the notices that ask', () => {
  const stuck = [['PermissionRequest', { tool_name: 'Bash' }], ['PreToolUse', { tool_name: 'AskUserQuestion' }],
    ['PreToolUse', { tool_name: 'ExitPlanMode' }], ['StopFailure', { error: 'server_error' }]]
    .concat(['permission_prompt', 'agent_needs_input', 'elicitation_dialog', 'elicitation_url_dialog'].map(n => ['Notification', { notification_type: n }]));
  stuck.forEach(([event, extra], i) => {
    const box = sandbox('yellow-' + i);
    assert.strictEqual(hook(box, A, event, extra)[A.t].color, 'yellow', event + ' ' + JSON.stringify(extra));
  });
});

test('UT_TabColors_StaysUntilAnswer (WO3): opening the tab and leaving it keeps the hour; only an answer takes hour and color away', () => {
  const box = sandbox('stays');
  hook(box, A, 'Stop');
  const hour = waits(box, A);
  const opened = front(box, A.t);
  assert.deepStrictEqual(opened[A.t], { name: hour, color: 'none' }, 'open: the hour stays, the color goes');
  const left = front(box, 0);
  assert.deepStrictEqual(left[A.t], { name: hour, color: 'green' }, 'left unanswered: the color is back, the same hour');
  const answered = hook(box, A, 'UserPromptSubmit');
  assert.deepStrictEqual(answered[A.t], { name: marked(A.n), color: 'none' }, 'answered: the plain name, no color');
});

test('UT_TabColors_AnsweredInFront (WO3, WO10): answering the tab in front takes the hour away; its color was already gone', () => {
  const box = sandbox('answered-front');
  hook(box, A, 'PermissionRequest', { tool_name: 'Bash' });
  front(box, A.t);
  const p = hook(box, A, 'PostToolUse', { tool_name: 'Bash' });
  assert.deepStrictEqual(p[A.t], { name: marked(A.n), color: undefined });
});

test('UT_TabColors_FromTabToTab (WO15): going from one waiting tab to another swaps which one is not colored', () => {
  const box = sandbox('swap');
  hook(box, A, 'Stop');
  hook(box, B, 'PermissionRequest', { tool_name: 'Bash' });
  front(box, A.t);
  const p = front(box, B.t);
  assert.strictEqual(p[A.t].color, 'green', 'A gets its own color back');
  assert.strictEqual(p[B.t].color, 'none', 'B is the open one now');
  assert.strictEqual(front(box, B.t), null, 'told the same again: nothing changes');
});

test('UT_TabColors_FinishInFront (WO15): Claude finishes in the tab the person is in: the hour, never a color', () => {
  const box = sandbox('finish-front');
  box.front = A.t;                       // the program answers: named, not colored, it is in front
  hook(box, A, 'Stop');
  assert.strictEqual(fs.readFileSync(path.join(box.waiting, 'front.txt'), 'utf8').trim(), String(A.t), 'remembered as the tab in front');
  box.front = 0;
  const p = hook(box, B, 'Stop');
  assert.deepStrictEqual(p[A.t], { name: waits(box, A), color: undefined }, 'A is not colored by the next change');
  assert.strictEqual(front(box, 0)[A.t].color, 'green', 'it turns green once the person leaves');
});

test('UT_TabColors_FrontMoved (WO15): when the program finds another waiting tab in front, the one that was in front gets its color', () => {
  const box = sandbox('front-moved');
  hook(box, A, 'PermissionRequest', { tool_name: 'Bash' });
  front(box, A.t);
  box.front = B.t;
  const p = hook(box, B, 'Stop');
  assert.strictEqual(p[A.t].color, 'yellow', 'the last thing handed over colors A again: ' + JSON.stringify(p));
});

test('UT_TabColors_LaterEvents (WO2, WO14): finished then asks turns yellow; the idle reminder never turns yellow green; the hour stays', () => {
  const box = sandbox('later');
  hook(box, A, 'Stop');
  const since = record(box, A).since;
  assert.strictEqual(hook(box, A, 'Notification', { notification_type: 'agent_needs_input' })[A.t].color, 'yellow');
  assert.strictEqual(hook(box, A, 'Notification', { notification_type: 'idle_prompt' }), null, 'a reminder changes nothing');
  assert.strictEqual(record(box, A).kind, 'stuck');
  assert.strictEqual(hook(box, A, 'Stop')[A.t].color, 'green', 'the turn really ended');
  assert.strictEqual(record(box, A).since, since, 'the first hour');
});

test('UT_TabColors_Limit (WO3): a turn that ends on the usage limit has no hour and no color', () => {
  const box = sandbox('limit');
  hook(box, A, 'Stop');
  assert.deepStrictEqual(hook(box, A, 'StopFailure', { error: 'rate_limit' })[A.t], { name: marked(A.n), color: 'none' });
});

test('UT_TabColors_OnlyChanged (WO10): a color is handed over only for the tab whose color changes', () => {
  const box = sandbox('only-changed');
  hook(box, A, 'Stop');
  const p = hook(box, B, 'Stop');
  assert.strictEqual(p[A.t].color, undefined, 'A is green already');
  assert.strictEqual(p[B.t].color, 'green');
  assert.strictEqual(hook(box, B, 'UserPromptSubmit')[A.t].color, undefined, 'B answered: A is left alone');
  assert.strictEqual(hook(box, B, 'PostToolUse', { tool_name: 'Bash' }), null, 'B works on: nothing is handed over');
});

test('UT_TabColors_SameName (WO1, WO7): two waiting tabs of one folder have different names, both ending with the folder name', () => {
  const box = sandbox('same');
  hook(box, D, 'Stop');
  hook(box, E, 'Stop');
  // The same minute for both, whatever the clock did between the two hooks.
  const f = path.join(box.waiting, E.s + '.json'), r = record(box, E);
  r.since = record(box, D).since;
  fs.writeFileSync(f, JSON.stringify(r));
  const p = hook(box, A, 'Stop');
  assert.notStrictEqual(p[D.t].name, p[E.t].name, 'told apart');
  const plainText = s => s.split(Z).join('');
  assert.strictEqual(plainText(p[D.t].name), plainText(p[E.t].name), 'they look the same');
  for (const t of [D, E]) assert.ok(p[t.t].name.endsWith(marked('same')), 'ends with the marked name');
});

test('UT_TabColors_Ends (WO4): a session that ends gets its plain name back without a color', () => {
  const box = sandbox('ends');
  hook(box, A, 'Stop');
  assert.deepStrictEqual(hook(box, A, 'SessionEnd')[A.t], { name: marked(A.n), color: 'none' });
  assert.strictEqual(record(box, A), null);
  assert.deepStrictEqual(shown(box), [], 'nothing left for the watcher');
});

test('UT_TabColors_Gone (WO4, WO5): a tab whose program is gone gets neither a name nor a color', () => {
  const box = sandbox('gone');
  hook(box, A, 'Stop');
  box.alive = [B.t];
  const p = hook(box, B, 'Stop');
  assert.deepStrictEqual(Object.keys(p), [String(B.t)]);
  assert.strictEqual(record(box, A), null);
});

test('UT_TabColors_Clear (WO8): unticking puts every plain name back and takes every color away', () => {
  const box = sandbox('clear');
  hook(box, A, 'Stop');
  hook(box, B, 'PermissionRequest', { tool_name: 'Bash' });
  const p = run(box, ['clear']);
  assert.deepStrictEqual(p, { [A.t]: { name: marked(A.n), color: 'none' }, [B.t]: { name: marked(B.n), color: 'none' } });
  assert.deepStrictEqual(shown(box), []);
});

test('UT_TabColors_Off (WO8): with the switch off neither the hooks nor the watcher change anything', () => {
  const box = sandbox('off', 'WAITING_ORDER=false\r\n');
  assert.strictEqual(hook(box, A, 'Stop'), null);
  assert.strictEqual(front(box, A.t), null);
});

test('UT_TabColors_Files (Interfaces, WO12, WO16): the record says why the tab waits; shown.txt lists only the waiting tabs', () => {
  const box = sandbox('files');
  hook(box, A, 'UserPromptSubmit');
  assert.deepStrictEqual(Object.keys(record(box, A)).sort(), ['kind', 'name', 'session', 'since', 'tab']);
  assert.deepStrictEqual([record(box, A).since, record(box, A).kind], [null, null], 'it has not waited');
  assert.deepStrictEqual(shown(box), []);
  hook(box, B, 'Stop');
  assert.strictEqual(record(box, B).kind, 'finished');
  assert.deepStrictEqual(shown(box), [B.t + '\t' + waits(box, B)]);
  hook(box, C, 'PermissionRequest', { tool_name: 'Bash' });
  assert.strictEqual(record(box, C).kind, 'stuck');
  assert.strictEqual(shown(box).length, 2);
  hook(box, B, 'UserPromptSubmit');
  assert.deepStrictEqual(shown(box), [C.t + '\t' + waits(box, C)]);
});

test('UT_TabColors_OldRecord (WO14): a waiting tab recorded by an earlier version is green', () => {
  const box = sandbox('old-record');
  fs.mkdirSync(box.waiting, { recursive: true });
  fs.writeFileSync(path.join(box.waiting, A.s + '.json'), JSON.stringify({ session: A.s, name: marked(A.n), tab: A.t, since: Date.now() }));
  front(box, A.t);
  assert.strictEqual(front(box, 0)[A.t].color, 'green');
});

test('UT_TabColors_BadFront (WO10): front with something that is not a number changes nothing', () => {
  const box = sandbox('bad-front');
  hook(box, A, 'Stop');
  assert.strictEqual(run(box, ['front', 'x']), null);
  assert.strictEqual(run(box, ['front']), null);
});
