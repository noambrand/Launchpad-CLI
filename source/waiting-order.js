// waiting-order.js hook|clear
// Numbers the Claude Code tabs that wait for the person, in the order they started waiting, with the hour next to the
// bell: "13:05 (1) project". Requirements: docs/REQUIREMENTS-waiting-order.md, WO1-WO13.
//
// Claude Code's hooks (added by configure-waiting-order.js) run `node waiting-order.js hook` in the background with the
// event as JSON on stdin. Each session has a record in %LOCALAPPDATA%\LaunchpadAI\waiting\<session>.json:
// {"session", "name", "tab", "since"}: the tab's plain name (from LAUNCHPAD_TAB_TITLE, which only Launchpad's launcher
// sets), the number of the program Windows Terminal started in that tab (found once with LaunchpadPicker.exe --tab-of),
// and the time it started waiting (null while Claude works). When the line changes, the whole line goes to
// LaunchpadPicker.exe --tab-titles, which renames each tab by joining its console (picker-app/TabTitles.cs). Claude Code's
// hooks run in a console of their own, so a hook can't rename its tab itself.
//
// `node waiting-order.js clear` (the picker's untick) puts every recorded tab's plain name back and removes the records.
// It never prints and never fails a turn: any error means no change.
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const cp = require('child_process');

const PERSON = new Set(['permission_prompt', 'idle_prompt', 'agent_needs_input', 'elicitation_dialog', 'elicitation_url_dialog']);
const ASKS = new Set(['AskUserQuestion', 'ExitPlanMode']);
const LOCK_WAIT_MS = 5000;    // WO10: a hook gives up (no change) rather than hold Claude's background work
const LOCK_STALE_MS = 15000;  // a lock left by a hook that died is taken over
const PROGRAM_MS = 10000;

function launchpadDir() {
  return path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'LaunchpadAI');
}
const recordsDir = () => path.join(launchpadDir(), 'waiting');
const cleanId = s => String(s == null ? '' : s).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 100);

// WO8: on unless config.txt says WAITING_ORDER=false.
function switchOn() {
  let text = '';
  try { text = fs.readFileSync(path.join(launchpadDir(), 'config.txt'), 'utf8'); } catch (e) { return true; }
  const m = /^[ \t]*WAITING_ORDER[ \t]*=(.*)$/m.exec(text);
  return !(m && m[1].trim().toLowerCase() === 'false');
}

// WO2-WO4: 'wait', 'work' (not waiting), 'end', or null (changes nothing).
function classify(ev) {
  switch (ev && ev.hook_event_name) {
    case 'Stop': return 'wait';
    case 'StopFailure': return ev.error === 'rate_limit' ? 'work' : 'wait';
    case 'PermissionRequest': return 'wait';
    case 'PreToolUse': return ASKS.has(ev.tool_name) ? 'wait' : 'work';
    case 'PostToolUse': case 'PostToolUseFailure': case 'UserPromptSubmit': return 'work';
    case 'Notification':
      if (PERSON.has(ev.notification_type)) return 'wait';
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

// WO1: tab number -> the name it should show. Waiting tabs in the order they started waiting (then by session id),
// numbered from 1 with no gaps; the others show their plain name. Records without a tab can't be shown and take no place.
function lineOf(records) {
  const shown = records.filter(r => r && r.tab > 0);
  const waiting = shown.filter(r => typeof r.since === 'number')
    .sort((x, y) => (x.since - y.since) || (x.session < y.session ? -1 : x.session > y.session ? 1 : 0));
  const place = new Map(waiting.map((r, i) => [r.session, i + 1]));
  const out = new Map();
  for (const r of shown) {
    const n = place.get(r.session);
    out.set(r.tab, n ? hhmm(r.since) + ' (' + n + ') ' + r.name : r.name);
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
  fs.writeFileSync(tmp, JSON.stringify({ session: r.session, name: r.name, tab: r.tab, since: r.since }));
  fs.renameSync(tmp, f);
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

// Hands the whole line over: in tests to LAUNCHPAD_TEST_WO_PLAN, else to LaunchpadPicker.exe --tab-titles.
// Returns the tab numbers the program found gone.
function apply(dir, line) {
  const text = Array.from(line, ([tab, name]) => tab + '\t' + name).join('\r\n') + '\r\n';
  const testPlan = process.env.LAUNCHPAD_TEST_WO_PLAN;
  if (testPlan) { fs.writeFileSync(testPlan, text, 'utf8'); return []; }
  const exe = program();
  if (!fs.existsSync(exe)) return [];
  const plan = path.join(dir, 'line-' + process.pid + '.txt');
  const gone = [];
  try {
    fs.writeFileSync(plan, text, 'utf8');
    cp.spawnSync(exe, ['--tab-titles', plan], { windowsHide: true, timeout: PROGRAM_MS, stdio: 'ignore' });
    let out = '';
    try { out = fs.readFileSync(plan + '.out', 'utf8'); } catch (e) { /* no answer */ }
    for (const l of out.split(/\r?\n/)) {
      const m = /^(\d+)\tgone$/.exec(l);
      if (m) gone.push(Number(m[1]));
    }
  } finally {
    try { fs.unlinkSync(plan); } catch (e) { /* gone */ }
    try { fs.unlinkSync(plan + '.out'); } catch (e) { /* gone */ }
  }
  return gone;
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
    const before = lineOf(records);
    let rec = records.find(r => r.session === session);
    if (!rec && kind === 'end') return;
    if (!rec) { rec = { session, name, tab: findTab(), since: null }; records.push(rec); }
    rec.name = name;
    const now = Date.now();
    let ended = null;
    if (kind === 'wait') { if (typeof rec.since !== 'number') rec.since = now; }
    else if (kind === 'work') rec.since = null;
    else ended = rec;
    const keep = [];
    for (const r of records) {
      if (r === ended) { dropRecord(dir, r.session); continue; }
      if (r !== rec && r.tab > 0 && !alive(r.tab)) { dropRecord(dir, r.session); continue; }   // WO4
      keep.push(r);
    }
    if (!ended) writeRecord(dir, rec);
    const after = lineOf(keep);
    if (ended && ended.tab > 0) after.set(ended.tab, ended.name);                               // WO4: its name back
    let changed = false;
    for (const [tab, title] of after) {
      const was = before.has(tab) ? before.get(tab) : (tab === rec.tab ? rec.name : undefined);
      if (was !== title) { changed = true; break; }
    }
    if (!changed) return;                                                                       // WO10
    for (const tab of apply(dir, after)) {
      const r = keep.find(x => x.tab === tab);
      if (r) dropRecord(dir, r.session);                                                        // WO5
    }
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
    const line = new Map(records.filter(r => r.tab > 0).map(r => [r.tab, r.name]));
    if (line.size) apply(dir, line);
    for (const r of records) dropRecord(dir, r.session);
  } finally {
    unlock();
  }
}

function main(mode) {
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

if (require.main === module) main(process.argv[2]);
module.exports = { classify, lineOf, hhmm, switchOn };
