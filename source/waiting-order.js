// waiting-order.js hook|front <number>|clear
// The Claude Code tabs that wait for the person show the hour they started waiting, next to the bell, until the person
// answers: "13:05 project". Green = Claude finished, yellow = Claude can't go on without the person; the tab the person is
// in is never colored. Requirements: docs/REQUIREMENTS-waiting-order.md, WO1-WO16.
//
// Claude Code's hooks (added by configure-waiting-order.js) run `node waiting-order.js hook` in the background with the
// event as JSON on stdin. Each session has a record in %LOCALAPPDATA%\LaunchpadAI\waiting\<session>.json:
// {"session", "name", "tab", "since", "kind"}: the tab's plain name (from LAUNCHPAD_TAB_TITLE, which only Launchpad's
// launcher sets), the number of the program Windows Terminal started in that tab (found once with LaunchpadPicker.exe
// --tab-of), the time it started waiting (null while Claude works) and why ("finished" or "stuck"). When what the tabs show
// changes, it goes to LaunchpadPicker.exe --tab-titles, which names and colors each tab by joining its console
// (picker-app/TabTitles.cs). Claude Code's hooks run in a console of their own, so a hook can't change its tab itself.
//
// While a tab waits, LaunchpadPicker.exe --tab-front (picker-app/TabFront.cs) watches which waiting tab is in front and runs
// `node waiting-order.js front <number>` when that changes (0 = none of them).
//
// `node waiting-order.js clear` (the picker's untick) puts every recorded tab's plain name back and removes the records.
// It never prints and never fails a turn: any error means no change.
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const cp = require('child_process');

const PERSON = new Set(['permission_prompt', 'agent_needs_input', 'elicitation_dialog', 'elicitation_url_dialog']);
const ASKS = new Set(['AskUserQuestion', 'ExitPlanMode']);
const LOCK_WAIT_MS = 5000;    // WO10: a hook gives up (no change) rather than hold Claude's background work
const LOCK_STALE_MS = 15000;  // a lock left by a hook that died is taken over
const PROGRAM_MS = 10000;
const MARK = '\u200B';         // invisible; the launcher puts one on each side of a tab's plain name

function launchpadDir() {
  return path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'LaunchpadAI');
}
const recordsDir = () => path.join(launchpadDir(), 'waiting');
const frontFile = dir => path.join(dir, 'front.txt');
const shownFile = dir => path.join(dir, 'shown.txt');
const cleanId = s => String(s == null ? '' : s).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 100);

// WO8: on unless config.txt says WAITING_ORDER=false.
function switchOn() {
  let text = '';
  try { text = fs.readFileSync(path.join(launchpadDir(), 'config.txt'), 'utf8'); } catch (e) { return true; }
  const m = /^[ \t]*WAITING_ORDER[ \t]*=(.*)$/m.exec(text);
  return !(m && m[1].trim().toLowerCase() === 'false');
}

// WO2-WO4, WO14: 'finished' or 'stuck' (waiting), 'reminder' (waiting; never turns stuck into finished), 'work' (not
// waiting), 'end', or null (changes nothing).
function classify(ev) {
  switch (ev && ev.hook_event_name) {
    case 'Stop': return 'finished';
    case 'StopFailure': return ev.error === 'rate_limit' ? 'work' : 'stuck';
    case 'PermissionRequest': return 'stuck';
    case 'PreToolUse': return ASKS.has(ev.tool_name) ? 'stuck' : 'work';
    case 'PostToolUse': case 'PostToolUseFailure': case 'UserPromptSubmit': return 'work';
    case 'Notification':
      if (ev.notification_type === 'idle_prompt') return 'reminder';
      if (PERSON.has(ev.notification_type)) return 'stuck';
      return ev.notification_type === 'quota_auto_resume_fired' ? 'work' : null;
    case 'SessionEnd': return 'end';
    default: return null;
  }
}

// WO1: the PC's local time, 24-hour HH:MM, as the status bar writes times.
function hhmm(ms) {
  const t = new Date(ms);
  return String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
}

// WO1, WO14, WO15: tab number -> { name, color, waits }: what each tab should show while tab `front` is in front. Two
// waiting tabs with the same hour and name get a different number of invisible marks before the name. Records without a
// tab can't be shown.
function lineOf(records, front) {
  const out = new Map();
  const taken = new Set();
  for (const r of records.filter(x => x && x.tab > 0).sort((x, y) => (x.session < y.session ? -1 : x.session > y.session ? 1 : 0))) {
    if (typeof r.since !== 'number') { out.set(r.tab, { name: r.name, color: 'none', waits: false }); continue; }
    let hour = hhmm(r.since) + ' ';
    while (taken.has(hour + r.name)) hour += MARK;
    taken.add(hour + r.name);
    out.set(r.tab, { name: hour + r.name, color: r.tab === front ? 'none' : r.kind === 'stuck' ? 'yellow' : 'green', waits: true });
  }
  return out;
}

function readRecords(dir) {
  let names = [];
  try { names = fs.readdirSync(dir); } catch (e) { return []; }
  const out = [];
  for (const n of names) {
    if (!/\.json$/.test(n)) continue;
    try {
      const r = JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8'));
      if (r && typeof r === 'object' && r.session) out.push(r);
    } catch (e) { /* half-written or broken: skip */ }
  }
  return out;
}
const recordFile = (dir, session) => path.join(dir, cleanId(session) + '.json');
function writeRecord(dir, r) {
  const f = recordFile(dir, r.session);
  const tmp = f + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify({ session: r.session, name: r.name, tab: r.tab, since: r.since, kind: r.kind || null }));
  fs.renameSync(tmp, f);
}
function readFront(dir) {
  try { return Number(fs.readFileSync(frontFile(dir), 'utf8').trim()) || 0; } catch (e) { return 0; }
}
// Written like a record, so the watcher never reads half a file; nothing to say removes the file.
function writeWhole(file, text) {
  if (!text) { try { fs.unlinkSync(file); } catch (e) { /* gone */ } return; }
  const tmp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, text, 'utf8');
  fs.renameSync(tmp, file);
}
const dropRecord = (dir, session) => { try { fs.unlinkSync(recordFile(dir, session)); } catch (e) { /* gone */ } };

function sleepMs(ms) {
  try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch (e) { /* no wait */ }
}
// WO11: one hook at a time works out and writes the line.
function lock(dir) {
  const l = path.join(dir, '.lock');
  const until = Date.now() + LOCK_WAIT_MS;
  for (;;) {
    try { fs.mkdirSync(l); return () => { try { fs.rmdirSync(l); } catch (e) { /* gone */ } }; } catch (e) {
      if (e.code !== 'EEXIST') return null;
    }
    try { if (Date.now() - fs.statSync(l).mtimeMs > LOCK_STALE_MS) { fs.rmdirSync(l); continue; } } catch (e) { continue; }
    if (Date.now() > until) return null;
    sleepMs(25 + Math.floor(Math.random() * 25));
  }
}

const program = () => path.join(__dirname, 'LaunchpadPicker.exe');

// WO4: is the tab's program still running? (The signed program checks it again before any rename, WO5.)
function alive(tab) {
  const t = process.env.LAUNCHPAD_TEST_WO_ALIVE;
  if (t != null) return t.split(',').map(Number).includes(tab);
  try { process.kill(tab, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

// The number of the program Windows Terminal started in this hook's tab; 0 when there is none.
function findTab() {
  if (process.env.LAUNCHPAD_TEST_WO_TAB != null) return Number(process.env.LAUNCHPAD_TEST_WO_TAB) || 0;
  const exe = program();
  if (!fs.existsSync(exe)) return 0;
  const r = cp.spawnSync(exe, ['--tab-of', String(process.pid)], { encoding: 'utf8', windowsHide: true, timeout: PROGRAM_MS });
  const n = r.status === 0 ? Number(String(r.stdout || '').trim()) : 0;
  return Number.isInteger(n) && n > 0 ? n : 0;
}

// Hands the lines over: in tests to LAUNCHPAD_TEST_WO_PLAN, else to LaunchpadPicker.exe --tab-titles. Returns the tab
// numbers the program found gone, and the one it left uncolored because it is in front.
function apply(dir, text) {
  const res = { gone: [], front: 0 };
  const testPlan = process.env.LAUNCHPAD_TEST_WO_PLAN;
  if (testPlan) {
    fs.writeFileSync(testPlan, text, 'utf8');
    const f = process.env.LAUNCHPAD_TEST_WO_FRONT;
    if (Number(f) > 0 && new RegExp('^' + f + '\\t.*\\t(green|yellow)\\r?$', 'm').test(text)) res.front = Number(f);
    return res;
  }
  const exe = program();
  if (!fs.existsSync(exe)) return res;
  const plan = path.join(dir, 'line-' + process.pid + '.txt');
  try {
    fs.writeFileSync(plan, text, 'utf8');
    cp.spawnSync(exe, ['--tab-titles', plan], { windowsHide: true, timeout: PROGRAM_MS, stdio: 'ignore' });
    let out = '';
    try { out = fs.readFileSync(plan + '.out', 'utf8'); } catch (e) { /* no answer */ }
    for (const l of out.split(/\r?\n/)) {
      const m = /^(\d+)\t(gone|front)$/.exec(l);
      if (m && m[2] === 'gone') res.gone.push(Number(m[1]));
      else if (m) res.front = Number(m[1]);
    }
  } finally {
    try { fs.unlinkSync(plan); } catch (e) { /* gone */ }
    try { fs.unlinkSync(plan + '.out'); } catch (e) { /* gone */ }
  }
  return res;
}

// WO16: the watcher of the tab in front. A second one ends at once, so it is simply started whenever a tab waits.
function startWatcher(dir) {
  if (process.env.LAUNCHPAD_TEST_WO_PLAN || !fs.existsSync(program())) return;
  try {
    const c = cp.spawn(program(), ['--tab-front', dir], { cwd: __dirname, detached: true, stdio: 'ignore', windowsHide: true });
    c.on('error', () => {});
    c.unref();
  } catch (e) { /* the colors then stay until an answer */ }
}

// Puts `after` on the tabs, given what they show now (`before`). A color is handed over only for a tab whose color changes
// (WO10). When the program finds another waiting tab in front than we knew, the one we took for it gets its color too.
function show(dir, before, records, front, ended) {
  for (let round = 0; round < 2; round++) {
    const after = lineOf(records, front);
    if (ended && ended.tab > 0 && !after.has(ended.tab)) after.set(ended.tab, { name: ended.name, color: 'none', waits: false });   // WO4
    let changed = false, text = '';
    for (const [tab, x] of after) {
      const was = before.get(tab);
      const color = !was || was.color !== x.color;
      if (!was || was.name !== x.name || color) changed = true;
      text += tab + '\t' + x.name + (color ? '\t' + x.color : '') + '\r\n';
    }
    if (!changed) return;                                                                        // WO10
    writeWhole(shownFile(dir), Array.from(after).filter(([, x]) => x.waits).map(([tab, x]) => tab + '\t' + x.name + '\r\n').join(''));
    const res = apply(dir, text);
    for (const tab of res.gone) {
      const r = records.find(x => x.tab === tab);
      if (r) dropRecord(dir, r.session);                                                         // WO5
    }
    if (Array.from(after.values()).some(x => x.waits)) startWatcher(dir);
    if (!res.front || res.front === front) return;
    before = after;
    before.set(res.front, Object.assign({}, before.get(res.front), { color: 'none' }));
    front = res.front;
    writeWhole(frontFile(dir), String(front));
    records = records.filter(r => !res.gone.includes(r.tab));
    ended = null;
  }
}

function handle(ev) {
  const name = process.env.LAUNCHPAD_TAB_TITLE;
  if (!name || !switchOn()) return;                          // WO9, WO8
  const kind = classify(ev);
  const session = cleanId(ev && ev.session_id);
  if (!kind || !session) return;
  const dir = recordsDir();
  fs.mkdirSync(dir, { recursive: true });
  const unlock = lock(dir);
  if (!unlock) return;
  try {
    const records = readRecords(dir);
    const front = readFront(dir);
    let rec = records.find(r => r.session === session);
    if (!rec && kind === 'end') return;
    if (!rec) { rec = { session, name, tab: findTab(), since: null, kind: null }; records.push(rec); }
    rec.name = name;
    const before = lineOf(records, front);
    let ended = null;
    if (kind === 'work') { rec.since = null; rec.kind = null; }
    else if (kind === 'end') ended = rec;
    else {
      if (typeof rec.since !== 'number') { rec.since = Date.now(); rec.kind = null; }             // WO2
      if (kind !== 'reminder') rec.kind = kind;                                                   // WO14
      else if (!rec.kind) rec.kind = 'finished';
    }
    const keep = [];
    for (const r of records) {
      if (r === ended) { dropRecord(dir, r.session); continue; }
      if (r !== rec && r.tab > 0 && !alive(r.tab)) { dropRecord(dir, r.session); continue; }      // WO4
      keep.push(r);
    }
    if (!ended) writeRecord(dir, rec);
    let now = front;
    if (front && front === rec.tab && (ended || rec.since === null)) { now = 0; writeWhole(frontFile(dir), ''); }   // it waits no more
    show(dir, before, keep, now, ended);
  } finally {
    unlock();
  }
}

// WO15: the watcher says which waiting tab is in front now (0 = none of them).
function setFront(arg) {
  if (!/^\d{1,10}$/.test(String(arg)) || !switchOn()) return;
  const now = Number(arg);
  const dir = recordsDir();
  if (!fs.existsSync(dir)) return;
  const unlock = lock(dir);
  if (!unlock) return;
  try {
    const was = readFront(dir);
    if (was === now) return;
    const records = readRecords(dir).filter(r => !(r.tab > 0) || alive(r.tab));
    writeWhole(frontFile(dir), now ? String(now) : '');
    show(dir, lineOf(records, was), records, now, null);
  } finally {
    unlock();
  }
}

function clear() {
  const dir = recordsDir();
  if (!fs.existsSync(dir)) return;
  const unlock = lock(dir);
  if (!unlock) return;
  try {
    const records = readRecords(dir);
    writeWhole(shownFile(dir), '');
    writeWhole(frontFile(dir), '');
    const text = records.filter(r => r.tab > 0).map(r => r.tab + '\t' + r.name + '\tnone\r\n').join('');
    if (text) apply(dir, text);
    for (const r of records) dropRecord(dir, r.session);
  } finally {
    unlock();
  }
}

function main(mode, arg) {
  if (mode === 'front') { try { setFront(arg); } catch (e) { /* never fails */ } return; }
  if (mode === 'clear') { try { clear(); } catch (e) { /* never fails */ } return; }
  if (mode !== 'hook') return;
  let input = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', d => { input += d; });
  process.stdin.on('end', () => {
    let ev = null;
    try { ev = JSON.parse(input); } catch (e) { return; }
    try { handle(ev); } catch (e) { /* WO10: no change */ }
  });
  process.stdin.on('error', () => {});
}

if (require.main === module) main(process.argv[2], process.argv[3]);
module.exports = { classify, lineOf, hhmm, switchOn };
