// The tabs that wait show a dot and the hour until the person answers: green = Claude finished, yellow = Claude can't go on
// without the person (docs/REQUIREMENTS-waiting-order.md, WO1-WO5, WO7, WO8, WO10, WO12, WO14, WO15). Runs
// `node waiting-order.js hook` and `clear` as Claude Code's hooks and the picker run them, in a sealed folder, with the
// test switches from the requirements: what the hook would hand to the program goes to a file.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');
const SCRIPT = path.join(SOURCE, 'waiting-order.js');
const Z = '\u200B', GREEN = '\u{1F7E2}', YELLOW = '\u{1F7E1}';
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
  return { dir: d, lp, waiting: path.join(lp, 'waiting'), plan: path.join(d, 'plan.txt'), alive: ALL.map(x => x.t) };
}
function envFor(box, tab) {
  const e = Object.assign({}, process.env, {
    LOCALAPPDATA: path.join(box.dir, 'LAD'), LAUNCHPAD_TEST_WO_PLAN: box.plan, LAUNCHPAD_TEST_WO_ALIVE: box.alive.join(','),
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
// What was handed over: tab number -> name. null: nothing was handed over.
function plan(box) {
  if (!fs.existsSync(box.plan)) return null;
  const out = {};
  for (const line of fs.readFileSync(box.plan, 'utf8').split(/\r?\n/)) {
    if (!line) continue;
    const f = line.split('\t');
    assert.strictEqual(f.length, 2, 'a line is the number and the name, nothing about the tab\'s own color (WO15): ' + JSON.stringify(line));
    out[f[0]] = f[1];
  }
  return out;
}
const record = (box, tab) => {
  const f = path.join(box.waiting, tab.s + '.json');
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
};
const hhmm = ms => { const t = new Date(ms); return String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0'); };
const waits = (box, tab, dot) => dot + ' ' + hhmm(record(box, tab).since) + ' ' + marked(tab.n);

test('UT_TabColors_DotHourName (WO1): a waiting tab shows the dot, the hour and its name, no number, also when several wait', () => {
  const box = sandbox('hour');
  hook(box, A, 'Stop');
  hook(box, B, 'Stop');
  const p = hook(box, C, 'PermissionRequest', { tool_name: 'Bash' });
  assert.deepStrictEqual(p, { [A.t]: waits(box, A, GREEN), [B.t]: waits(box, B, GREEN), [C.t]: waits(box, C, YELLOW) });
  for (const name of Object.values(p)) {
    assert.match(name, /^(\u{1F7E2}|\u{1F7E1}) \d\d:\d\d \u200B/u, 'the dot, the hour, then the name');
    assert.doesNotMatch(name, /\(\d+\)/, 'no number');
  }
});

test('UT_TabColors_Green (WO14): finished is green: the turn ended, or Claude says it is idle', () => {
  const box = sandbox('green');
  assert.strictEqual(hook(box, A, 'Stop')[A.t], waits(box, A, GREEN));
  assert.strictEqual(hook(box, B, 'Notification', { notification_type: 'idle_prompt' })[B.t], waits(box, B, GREEN));
});

test('UT_TabColors_Yellow (WO14): stuck is yellow: a permission, a question, a plan, an error, and the notices that ask', () => {
  const stuck = [['PermissionRequest', { tool_name: 'Bash' }], ['PreToolUse', { tool_name: 'AskUserQuestion' }],
    ['PreToolUse', { tool_name: 'ExitPlanMode' }], ['StopFailure', { error: 'server_error' }]]
    .concat(['permission_prompt', 'agent_needs_input', 'elicitation_dialog', 'elicitation_url_dialog'].map(n => ['Notification', { notification_type: n }]));
  stuck.forEach(([event, extra], i) => {
    const box = sandbox('yellow-' + i);
    assert.strictEqual(hook(box, A, event, extra)[A.t], waits(box, A, YELLOW), event + ' ' + JSON.stringify(extra));
  });
});

test('UT_TabColors_Answered (WO3): an answer, or Claude carrying on, takes the dot and the hour away', () => {
  for (const [event, extra] of [['UserPromptSubmit', {}], ['PostToolUse', { tool_name: 'Bash' }], ['PreToolUse', { tool_name: 'Read' }]]) {
    const box = sandbox('answered-' + event);
    hook(box, A, 'PermissionRequest', { tool_name: 'Bash' });
    hook(box, B, 'Stop');
    const p = hook(box, A, event, extra);
    assert.deepStrictEqual(p, { [A.t]: marked(A.n), [B.t]: waits(box, B, GREEN) }, event + ': only A changes');
  }
});

test('UT_TabColors_LaterEvents (WO2, WO14): finished then asks turns yellow; the idle reminder never turns yellow green; the hour stays', () => {
  const box = sandbox('later');
  hook(box, A, 'Stop');
  const since = record(box, A).since;
  assert.strictEqual(hook(box, A, 'Notification', { notification_type: 'agent_needs_input' })[A.t], waits(box, A, YELLOW));
  assert.strictEqual(hook(box, A, 'Notification', { notification_type: 'idle_prompt' }), null, 'a reminder changes nothing');
  assert.strictEqual(record(box, A).kind, 'stuck');
  assert.strictEqual(hook(box, A, 'Stop')[A.t], waits(box, A, GREEN), 'the turn really ended');
  assert.strictEqual(record(box, A).since, since, 'the first hour');
});

test('UT_TabColors_Limit (WO3): a turn that ends on the usage limit has no dot and no hour', () => {
  const box = sandbox('limit');
  hook(box, A, 'Stop');
  assert.strictEqual(hook(box, A, 'StopFailure', { error: 'rate_limit' })[A.t], marked(A.n));
});

test('UT_TabColors_OnlyWhenChanged (WO10): the program is started only when what the tabs show changes', () => {
  const box = sandbox('only-changed');
  assert.strictEqual(hook(box, A, 'UserPromptSubmit'), null, 'a new session that works');
  hook(box, A, 'Stop');
  assert.strictEqual(hook(box, A, 'Stop'), null, 'the same again');
  hook(box, A, 'UserPromptSubmit');
  assert.strictEqual(hook(box, A, 'PostToolUse', { tool_name: 'Bash' }), null, 'it works on');
});

test('UT_TabColors_SameName (WO7): two waiting tabs of one folder each get their own line, ending with the marked folder name', () => {
  const box = sandbox('same');
  hook(box, D, 'Stop');
  const p = hook(box, E, 'PermissionRequest', { tool_name: 'Bash' });
  assert.deepStrictEqual(p, { [D.t]: waits(box, D, GREEN), [E.t]: waits(box, E, YELLOW) });
  for (const t of [D, E]) assert.ok(p[t.t].endsWith(marked('same')), 'ends with the marked name');
});

test('UT_TabColors_Ends (WO4): a session that ends gets its plain name back', () => {
  const box = sandbox('ends');
  hook(box, A, 'PermissionRequest', { tool_name: 'Bash' });
  assert.strictEqual(hook(box, A, 'SessionEnd')[A.t], marked(A.n));
  assert.strictEqual(record(box, A), null);
});

test('UT_TabColors_Gone (WO4, WO5): a tab whose program is gone gets no line', () => {
  const box = sandbox('gone');
  hook(box, A, 'Stop');
  box.alive = [B.t];
  assert.deepStrictEqual(Object.keys(hook(box, B, 'Stop')), [String(B.t)]);
  assert.strictEqual(record(box, A), null);
});

test('UT_TabColors_Clear (WO8): unticking puts every plain name back and leaves nothing behind', () => {
  const box = sandbox('clear');
  hook(box, A, 'Stop');
  hook(box, B, 'PermissionRequest', { tool_name: 'Bash' });
  assert.deepStrictEqual(run(box, ['clear']), { [A.t]: marked(A.n), [B.t]: marked(B.n) });
  assert.deepStrictEqual(fs.readdirSync(box.waiting), []);
});

test('UT_TabColors_Off (WO8): with the switch off the hooks change nothing', () => {
  const box = sandbox('off', 'WAITING_ORDER=false\r\n');
  assert.strictEqual(hook(box, A, 'Stop'), null);
});

test('UT_TabColors_Record (Interfaces, WO12): the record says why the tab waits, and is the only file kept', () => {
  const box = sandbox('files');
  hook(box, A, 'UserPromptSubmit');
  assert.deepStrictEqual(Object.keys(record(box, A)).sort(), ['kind', 'name', 'session', 'since', 'tab']);
  assert.deepStrictEqual([record(box, A).since, record(box, A).kind], [null, null], 'it has not waited');
  hook(box, B, 'Stop');
  assert.strictEqual(record(box, B).kind, 'finished');
  hook(box, C, 'PermissionRequest', { tool_name: 'Bash' });
  assert.strictEqual(record(box, C).kind, 'stuck');
  hook(box, C, 'UserPromptSubmit');
  assert.deepStrictEqual([record(box, C).since, record(box, C).kind], [null, null], 'answered');
  assert.deepStrictEqual(fs.readdirSync(box.waiting).sort(), [A, B, C].map(t => t.s + '.json'));
});

test('UT_TabColors_OldRecord (WO14): a waiting tab recorded by an earlier version is green', () => {
  const box = sandbox('old-record');
  fs.mkdirSync(box.waiting, { recursive: true });
  fs.writeFileSync(path.join(box.waiting, A.s + '.json'), JSON.stringify({ session: A.s, name: marked(A.n), tab: A.t, since: Date.now() }));
  assert.strictEqual(hook(box, B, 'Stop')[A.t], waits(box, A, GREEN));
});
