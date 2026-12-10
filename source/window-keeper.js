// window-keeper.js tick
// Keeps Claude's 5-hour usage windows running in the hours the person picks: when no window runs, it sends a one-word
// "hi" with Haiku so the next window starts. Off by default (WINDOW_KEEPER=false in config.txt). The scheduled task
// "ClaudeCode Launchpad\Window keeper" runs LaunchpadPicker.exe --window-keeper every 10 minutes, which runs
// `node window-keeper.js tick` with no window. Requirements: docs/REQUIREMENTS-window-keeper.md, WK1-WK9.
//
// The running window ends at Claude's own reset time (the newest reading the status bar saved in ratelimit-*.json)
// when that reading is newer than the last "hi"; otherwise 5 hours after the last "hi". State: window-keeper.json;
// one log line per "hi": window-keeper.log. It never prints and never fails: an error is a logged failed "hi".
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const cp = require('child_process');

const WINDOW_SEC = 5 * 60 * 60;        // WK3: a window lasts 5 hours
const RETRY_SEC = 30 * 60;             // WK4: after a failed "hi", wait 30 minutes
const LOCK_STALE_MS = 10 * 60 * 1000;  // WK4: a lock older than 10 minutes is gone
const STARTUP_SEC = 90;                // WK6: nothing in the first 90 seconds after Windows starts
const TIMEOUT_MS = 2 * 60 * 1000;      // WK5: a "hi" is stopped after 2 minutes
const DEFAULT_HOURS = [0, 8 * 60];     // WK1: 00:00 to 08:00
const LOG_MAX = 256 * 1024;

function defaultDir() {
  return path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'LaunchpadAI');
}
const pad = n => (n < 10 ? '0' : '') + n;
function stamp(ms) {
  const d = new Date(ms);
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

// WK1: the switch and the hours, as minutes of the day.
function readConfig(lpDir) {
  let text = '';
  try { text = fs.readFileSync(path.join(lpDir, 'config.txt'), 'utf8'); } catch (e) { /* none: off */ }
  const on = /^[ \t]*WINDOW_KEEPER[ \t]*=(.*)$/m.exec(text);
  const hours = /^[ \t]*WINDOW_KEEPER_HOURS[ \t]*=(.*)$/m.exec(text);
  let from = DEFAULT_HOURS[0], to = DEFAULT_HOURS[1];
  const m = hours && /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/.exec(hours[1].trim());
  if (m && +m[1] < 24 && +m[2] < 60 && +m[3] < 24 && +m[4] < 60) { from = +m[1] * 60 + +m[2]; to = +m[3] * 60 + +m[4]; }
  return { on: !!(on && on[1].trim().toLowerCase() === 'true'), from, to };
}

// WK2: from included, to excluded; the same on both sides = all day; may cross midnight.
function inHours(minute, from, to) {
  if (from === to) return true;
  return from < to ? (minute >= from && minute < to) : (minute >= from || minute < to);
}

// WK3: the status bar's newest reading of the 5-hour reset, in epoch seconds.
function latestReading(lpDir) {
  let best = null;
  let names = [];
  try { names = fs.readdirSync(lpDir).filter(n => /^ratelimit-[0-9a-f]+\.json$/i.test(n)); } catch (e) { return null; }
  for (const n of names) {
    try {
      const r = JSON.parse(fs.readFileSync(path.join(lpDir, n), 'utf8'));
      const ra = r && r.five_hour && r.five_hour.resets_at;
      if (typeof ra !== 'number' || typeof r.ts !== 'number') continue;
      if (!best || r.ts > best.ts || (r.ts === best.ts && ra > best.resetsAt)) best = { ts: r.ts, resetsAt: ra };
    } catch (e) { /* a broken reading is no reading */ }
  }
  return best;
}

function windowEnd(state, reading) {
  const ok = typeof state.lastOkAt === 'number' ? state.lastOkAt : null;
  if (reading && (ok === null || reading.ts > ok)) return reading.resetsAt;
  if (ok !== null) return ok + WINDOW_SEC;
  return null;
}

function readState(lpDir) {
  try {
    const s = JSON.parse(fs.readFileSync(path.join(lpDir, 'window-keeper.json'), 'utf8'));
    return s && typeof s === 'object' && !Array.isArray(s) ? s : {};
  } catch (e) { return {}; }
}
// WK7: a new file renamed over the old one.
function writeState(lpDir, s) {
  const file = path.join(lpDir, 'window-keeper.json'), tmp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(s));
  fs.renameSync(tmp, file);
}
function log(lpDir, line) {
  const file = path.join(lpDir, 'window-keeper.log');
  try {
    if (fs.existsSync(file) && fs.statSync(file).size > LOG_MAX) {
      const keep = fs.readFileSync(file, 'utf8').split(/\r?\n/).slice(-500).join('\n');
      fs.writeFileSync(file, keep);
    }
    fs.appendFileSync(file, line + '\r\n');
  } catch (e) { /* no log is no error */ }
}

function findClaude() {
  const home = process.env.USERPROFILE || os.homedir();
  const native = path.join(home, '.local', 'bin', 'claude.exe');
  if (fs.existsSync(native)) return native;
  for (const dir of String(process.env.PATH || '').split(';')) {
    const d = dir.trim().replace(/^"|"$/g, '');
    if (!d || !path.isAbsolute(d)) continue;
    const f = path.join(d, 'claude.exe');
    if (fs.existsSync(f)) return f;
  }
  return 'claude.exe';
}

// WK5: the "hi": Haiku, an empty folder of Launchpad's own, normal permissions, hooks off for this run.
function pingCommand(lpDir) {
  const cwd = path.join(lpDir || defaultDir(), 'window-keeper-empty');
  fs.mkdirSync(cwd, { recursive: true });
  return {
    file: findClaude(),
    args: ['-p', 'hi', '--model', 'haiku', '--settings', JSON.stringify({ disableAllHooks: true })],
    cwd,
    timeoutMs: TIMEOUT_MS,
  };
}

function realPing(lpDir) {
  const c = pingCommand(lpDir);
  const r = cp.spawnSync(c.file, c.args, { cwd: c.cwd, timeout: c.timeoutMs, windowsHide: true, encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'] });
  if (r.error) return { ok: false, error: r.error.code === 'ETIMEDOUT' ? 'no answer in 2 minutes' : (r.error.code || r.error.message) };
  if (r.status !== 0) {
    const first = String(r.stdout || r.stderr || '').trim().split(/\r?\n/)[0] || '';
    return { ok: false, error: (first || 'exit code ' + r.status).slice(0, 200) };
  }
  return { ok: true };
}

// One check. opts: { now (ms), launchpadDir, uptimeSec, runPing } (all optional).
// Returns { action: 'ping' | 'skip', reason, ok }.
function check(opts) {
  opts = opts || {};
  const skip = reason => ({ action: 'skip', reason });
  try {
    const now = typeof opts.now === 'number' ? opts.now : Date.now();
    const nowS = Math.floor(now / 1000);
    const lpDir = opts.launchpadDir || defaultDir();
    const cfg = readConfig(lpDir);
    if (!cfg.on) return skip('off');
    const uptime = typeof opts.uptimeSec === 'number' ? opts.uptimeSec : os.uptime();
    if (uptime < STARTUP_SEC) return skip('just started');
    const d = new Date(now);
    if (!inHours(d.getHours() * 60 + d.getMinutes(), cfg.from, cfg.to)) return skip('outside the hours');
    const state = readState(lpDir);
    if (typeof state.lastFailAt === 'number' && state.lastFailAt > (state.lastOkAt || 0) && nowS - state.lastFailAt < RETRY_SEC) {
      return skip('waiting after a failed hi');
    }
    const end = windowEnd(state, latestReading(lpDir));
    if (end !== null && end > nowS) return skip('a window runs');

    const lock = path.join(lpDir, 'window-keeper.lock');
    try { if (Date.now() - fs.statSync(lock).mtimeMs < LOCK_STALE_MS) return skip('a hi is running'); } catch (e) { /* no lock */ }
    fs.writeFileSync(lock, String(process.pid));
    let res;
    try {
      res = (opts.runPing || (() => realPing(lpDir)))();
    } catch (e) {
      res = { ok: false, error: String(e && e.message || e) };
    } finally {
      try { fs.unlinkSync(lock); } catch (e) { /* gone */ }
    }
    res = res || { ok: false, error: 'no result' };
    if (res.ok) {
      state.lastOkAt = nowS;
      log(lpDir, stamp(now) + '  hi ok; next window expected ' + stamp((nowS + WINDOW_SEC) * 1000));
    } else {
      state.lastFailAt = nowS;
      log(lpDir, stamp(now) + '  hi failed: ' + String(res.error || 'unknown').replace(/\s+/g, ' ') + '; next try after ' + stamp((nowS + RETRY_SEC) * 1000));
    }
    writeState(lpDir, state);
    return { action: 'ping', ok: !!res.ok };
  } catch (e) {
    return skip('error');
  }
}

module.exports = { check, pingCommand, inHours, readConfig, WINDOW_SEC, RETRY_SEC };

if (require.main === module && process.argv[2] === 'tick') {
  check();
  process.exitCode = 0;
}
