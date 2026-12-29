// The tabs that wait for the person show the hour they started waiting, and green or yellow (docs/REQUIREMENTS-waiting-order.md,
// WO1-WO5, WO8-WO12, WO14). Runs `node waiting-order.js hook` and `clear` the way Claude Code's hooks and the picker run them,
// in a sealed folder, with the test switches from the requirements: the line the hook would set is written to a file,
// a fixed tab number stands in for the program's `--tab-of`, and only the listed tab numbers count as running.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');
const SCRIPT = path.join(SOURCE, 'waiting-order.js');
const Z = '​';
const marked = name => Z + name + Z;

// Three tabs: a session id, the plain folder name, the tab's program number.
const TABS = { a: { s: 'sess-a', n: 'alpha', t: 4101 }, b: { s: 'sess-b', n: 'beta', t: 4102 }, c: { s: 'sess-c', n: 'gamma', t: 4103 } };

function sandbox(name, config) {
  const d = path.join(ROOT, 'waiting-order', name);
  fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const lp = path.join(d, 'LAD', 'LaunchpadAI');
  fs.mkdirSync(lp, { recursive: true });
  fs.writeFileSync(path.join(lp, 'config.txt'), config != null ? config : 'RESPONSE_LANGUAGE=english\r\nAUTO_CONTINUE=false\r\n');
  currentBox = { dir: d, lp, records: path.join(lp, 'waiting'), plan: path.join(d, 'plan.txt'), alive: Object.values(TABS).map(x => x.t) };
  return currentBox;
}
function envFor(box, tab, extra) {
  const e = Object.assign({}, process.env, {
    LOCALAPPDATA: path.join(box.dir, 'LAD'),
    LAUNCHPAD_TEST_WO_PLAN: box.plan,
    LAUNCHPAD_TEST_WO_ALIVE: box.alive.join(','),
  }, extra || {});
  if (tab) { e.LAUNCHPAD_TAB_TITLE = marked(tab.n); e.LAUNCHPAD_TEST_WO_TAB = String(tab.t); }
  else { delete e.LAUNCHPAD_TAB_TITLE; delete e.LAUNCHPAD_TEST_WO_TAB; }
  return e;
}
function hook(box, tab, event, extra, input) {
  const body = input != null ? input : JSON.stringify(Object.assign({ session_id: tab ? tab.s : 'sess-x', cwd: box.dir, hook_event_name: event }, extra || {}));
  const r = cp.spawnSync(process.execPath, [SCRIPT, 'hook'], { input: body, env: envFor(box, tab, extra && extra.__env), encoding: 'utf8', windowsHide: true, timeout: 30000 });
  assert.strictEqual(r.status, 0, 'hook exit ' + r.status + ' ' + (r.stderr || ''));
  return r;
}
function hookAsync(box, tab, event) {
  return new Promise((resolve, reject) => {
    const ch = cp.spawn(process.execPath, [SCRIPT, 'hook'], { env: envFor(box, tab), windowsHide: true });
    ch.on('error', reject);
    ch.on('exit', code => (code === 0 ? resolve() : reject(new Error('hook exit ' + code))));
    ch.stdin.end(JSON.stringify({ session_id: tab.s, cwd: box.dir, hook_event_name: event }));
  });
}
// Every line the hook handed over: tab number -> name, with <TAB><color> when the line carries a color.
function plan(box) {
  if (!fs.existsSync(box.plan)) return null;
  const out = {};
  for (const line of fs.readFileSync(box.plan, 'utf8').split(/\r?\n/)) {
    if (!line) continue;
    const i = line.indexOf('\t');
    assert.ok(i > 0, 'a line is <number><TAB><name>: ' + JSON.stringify(line));
    out[line.slice(0, i)] = line.slice(i + 1);
  }
  return out;
}
// The hour a tab started waiting, as WO1 writes it: the PC's local time, 24-hour HH:MM.
const hhmm = ms => { const t = new Date(ms); return String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0'); };
let currentBox = null;   // waits() reads the waiting time from this box's records
// A line carries a color only when that tab's color changes (Interfaces).
function waits(tab, color) {
  const r = record(currentBox, tab);
  assert.ok(r && typeof r.since === 'number', tab.n + ' is recorded as waiting');
  return [String(tab.t), hhmm(r.since) + ' ' + marked(tab.n) + (color ? '\t' + color : '')];
}
const plain = (tab, color) => [String(tab.t), marked(tab.n) + (color ? '\t' + color : '')];
const expectLine = (box, pairs, msg) => assert.deepStrictEqual(plan(box), Object.fromEntries(pairs), msg);
const record = (box, tab) => {
  const f = path.join(box.records, tab.s + '.json');
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
};
const dropPlan = box => fs.rmSync(box.plan, { force: true });
const { a: A, b: B, c: C } = TABS;

test('UT_WaitingOrder_Line (WO1, WO2, WO14): every waiting tab shows its hour, without a number, and gets its color once', () => {
  const box = sandbox('line');
  hook(box, A, 'Stop');
  expectLine(box, [waits(A, 'green')], 'one tab waits');
  hook(box, B, 'Stop');
  expectLine(box, [waits(A), waits(B, 'green')]);
  hook(box, C, 'PermissionRequest', { tool_name: 'Bash' });
  expectLine(box, [waits(A), waits(B), waits(C, 'yellow')], 'a permission question waits too');
});

test('UT_WaitingOrder_KeepsPlace (WO2, WO10): a later sign of waiting keeps the earlier hour and starts nothing', () => {
  const box = sandbox('keeps');
  hook(box, A, 'Stop');
  hook(box, B, 'Stop');
  dropPlan(box);
  const first = record(box, A).since;
  hook(box, A, 'Notification', { notification_type: 'idle_prompt' });
  assert.strictEqual(plan(box), null, 'nothing the tabs show changed, so nothing is handed to the program');
  assert.strictEqual(record(box, A).since, first, 'A kept the hour of its first sign');
  hook(box, C, 'Stop');
  expectLine(box, [waits(A), waits(B), waits(C, 'green')], 'A and B stay as they were');
});

test('UT_WaitingOrder_Answered (WO1, WO3): an answered tab loses its hour and its color, and the others do not change', () => {
  const box = sandbox('moves');
  hook(box, A, 'Stop');
  hook(box, B, 'Stop');
  hook(box, C, 'Stop');
  hook(box, B, 'UserPromptSubmit');
  expectLine(box, [waits(A), plain(B, 'none'), waits(C)], 'B answered');
  hook(box, A, 'PostToolUse', { tool_name: 'Bash' });
  expectLine(box, [plain(A, 'none'), plain(B), waits(C)], 'Claude carries on in A');
});

test('UT_WaitingOrder_Questions (WO2, WO3): a question or plan approval waits; any other tool, a tool result or a resume carries on', () => {
  for (const tool of ['AskUserQuestion', 'ExitPlanMode']) {
    const box = sandbox('q-' + tool);
    hook(box, A, 'PreToolUse', { tool_name: tool });
    expectLine(box, [waits(A, 'yellow')], tool + ' waits for the person');
  }
  const working = [['PreToolUse', { tool_name: 'Bash' }], ['PostToolUse', { tool_name: 'AskUserQuestion' }],
    ['PostToolUseFailure', { tool_name: 'Bash' }], ['Notification', { notification_type: 'quota_auto_resume_fired' }]];
  for (const [event, extra] of working) {
    const box = sandbox('w-' + event + '-' + Object.values(extra)[0]);
    hook(box, A, 'Stop');
    hook(box, A, event, extra);
    expectLine(box, [plain(A, 'none')], event + ' ' + JSON.stringify(extra) + ' ends the wait');
  }
});

test('UT_WaitingOrder_Notifications (WO2, WO3): the five person-needed notices start a wait; any other notice changes nothing', () => {
  for (const type of ['permission_prompt', 'idle_prompt', 'agent_needs_input', 'elicitation_dialog', 'elicitation_url_dialog']) {
    const box = sandbox('n-' + type);
    hook(box, A, 'Notification', { notification_type: type });
    expectLine(box, [waits(A, type === 'idle_prompt' ? 'green' : 'yellow')], type);
  }
  const box = sandbox('n-other');
  hook(box, A, 'Stop');
  dropPlan(box);
  hook(box, A, 'Notification', { notification_type: 'auth_success' });
  assert.strictEqual(plan(box), null, 'another notice starts nothing');
  assert.strictEqual(typeof record(box, A).since, 'number', 'and the tab still waits');
});

test('UT_WaitingOrder_Limit (WO2, WO3): a turn that ends on the usage limit has no hour and no color; one that ends on another error has both', () => {
  const box = sandbox('limit');
  hook(box, A, 'Stop');
  hook(box, A, 'StopFailure', { error: 'rate_limit' });
  expectLine(box, [plain(A, 'none')], 'waiting for the limit, not for the person');
  hook(box, B, 'StopFailure', { error: 'server_error' });
  expectLine(box, [plain(A), waits(B, 'yellow')], 'another error waits for the person');
});

test('UT_WaitingOrder_Ends (WO4): a session that ends gets its plain name back without a color, and the others do not change', () => {
  const box = sandbox('ends');
  hook(box, A, 'Stop');
  hook(box, B, 'Stop');
  hook(box, A, 'SessionEnd');
  expectLine(box, [plain(A, 'none'), waits(B)], 'A shows its plain name, B stays');
  assert.strictEqual(record(box, A), null, 'A is no longer recorded');
  hook(box, C, 'Stop');
  expectLine(box, [waits(B), waits(C, 'green')], 'A is not touched again');
});

test('UT_WaitingOrder_GoneTab (WO4, WO5): a tab whose program is gone is dropped at the next change and never renamed', () => {
  const box = sandbox('gone');
  hook(box, A, 'Stop');
  hook(box, B, 'Stop');
  box.alive = [B.t, C.t];
  hook(box, C, 'Stop');
  expectLine(box, [waits(B), waits(C, 'green')], 'no line for the gone tab');
  assert.strictEqual(record(box, A), null, 'its record is removed');
});

test('UT_WaitingOrder_NotLaunchpad (WO9): a Claude Code not started by Launchpad is left alone', () => {
  const box = sandbox('outside');
  hook(box, null, 'Stop');
  assert.strictEqual(plan(box), null, 'nothing handed over');
  assert.ok(!fs.existsSync(box.records) || fs.readdirSync(box.records).length === 0, 'nothing recorded');
});

test('UT_WaitingOrder_Off (WO8): with WAITING_ORDER=false the hooks change nothing', () => {
  const box = sandbox('off', 'RESPONSE_LANGUAGE=english\r\nWAITING_ORDER=false\r\n');
  hook(box, A, 'Stop');
  hook(box, B, 'PermissionRequest');
  assert.strictEqual(plan(box), null, 'nothing handed over');
  assert.ok(!fs.existsSync(box.records) || fs.readdirSync(box.records).length === 0, 'nothing recorded');
  const on = sandbox('on-true', 'RESPONSE_LANGUAGE=english\r\nWAITING_ORDER=true\r\n');
  hook(on, A, 'Stop');
  expectLine(on, [waits(A, 'green')], 'true means on');
});

test('UT_WaitingOrder_Clear (WO8): clear puts every recorded tab\'s plain name back, takes its color away and removes the records', () => {
  const box = sandbox('clear');
  hook(box, A, 'Stop');
  hook(box, B, 'UserPromptSubmit');
  hook(box, C, 'Stop');
  dropPlan(box);
  const r = cp.spawnSync(process.execPath, [SCRIPT, 'clear'], { env: envFor(box, null), encoding: 'utf8', windowsHide: true, timeout: 30000 });
  assert.strictEqual(r.status, 0, r.stderr);
  expectLine(box, [plain(A, 'none'), plain(B, 'none'), plain(C, 'none')], 'every tab gets its plain name and no color');
  assert.ok(!fs.existsSync(box.records) || fs.readdirSync(box.records).length === 0, 'no records left');
});

test('UT_WaitingOrder_Quiet (WO10): the hook prints nothing and exits 0, also on input it cannot read; work in a working tab starts nothing', () => {
  const box = sandbox('quiet');
  for (const input of ['not json', '', '{"hook_event_name":"Stop"}']) {
    const r = hook(box, A, 'Stop', null, input);
    assert.strictEqual(r.stdout, '', 'no output for ' + JSON.stringify(input));
    assert.strictEqual(r.stderr, '', 'no error output for ' + JSON.stringify(input));
  }
  const r = hook(box, A, 'UserPromptSubmit');
  assert.strictEqual(r.stdout + r.stderr, '');
  dropPlan(box);
  hook(box, A, 'PostToolUse', { tool_name: 'Bash' });
  hook(box, A, 'PreToolUse', { tool_name: 'Read' });
  assert.strictEqual(plan(box), null, 'nothing the tabs show changed, nothing handed over');
});

test('UT_WaitingOrder_Record (Interfaces, WO12): one record per session with its name, tab, the time it started waiting and why', () => {
  const box = sandbox('record');
  hook(box, A, 'UserPromptSubmit');
  assert.strictEqual(plan(box), null, 'a new session that has not waited needs no name change');
  const r1 = record(box, A);
  assert.deepStrictEqual(Object.keys(r1).sort(), ['kind', 'name', 'session', 'since', 'tab']);
  assert.deepStrictEqual([r1.session, r1.name, r1.tab, r1.since, r1.kind], [A.s, marked(A.n), A.t, null, null]);
  const before = Date.now();
  hook(box, A, 'Stop');
  const r2 = record(box, A);
  assert.ok(typeof r2.since === 'number' && r2.since >= before - 1000 && r2.since <= Date.now(), 'since is the time in milliseconds: ' + r2.since);
  assert.strictEqual(r2.kind, 'finished', 'Stop means Claude finished');
});

test('UT_WaitingOrder_Together (WO11): five tabs that start waiting at the same moment all end with their hour', async () => {
  const box = sandbox('together');
  const tabs = [1, 2, 3, 4, 5].map(i => ({ s: 'sess-' + i, n: 'proj' + i, t: 5000 + i }));
  box.alive = tabs.map(x => x.t);
  await Promise.all(tabs.map(t => hookAsync(box, t, 'Stop')));
  const line = plan(box);
  assert.ok(line, 'the tabs were handed over');
  assert.deepStrictEqual(Object.keys(line).sort(), tabs.map(t => String(t.t)).sort(), 'every tab in the last hand-over');
  for (const t of tabs) {
    const [name, color] = line[t.t].split('\t');
    assert.strictEqual(name, hhmm(record(box, t).since) + ' ' + marked(t.n), JSON.stringify(line));
    assert.ok(color === undefined || color === 'green', 'finished is green: ' + JSON.stringify(line));
  }
});
