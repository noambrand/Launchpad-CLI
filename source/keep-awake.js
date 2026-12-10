// keep-awake.js hook
// Keeps Windows from going to sleep by its idle timer while Claude Code works, or waits for its 5-hour usage limit to
// reset, so Claude Code's own continue runs after the reset. Requirements: docs/REQUIREMENTS-keep-awake.md, KA1-KA9.
//
// Claude Code's hooks (added by configure-keep-awake.js) run `node keep-awake.js hook` in the background with the
// event as JSON on stdin. Each session writes how long it wants the PC awake to %LOCALAPPDATA%\LaunchpadAI\awake\
// <session>.json ({"until": epoch seconds}); a missing file asks for nothing. One holder, Launchpad's own signed program
// with no window (LaunchpadPicker.exe --keep-awake, picker-app/KeepAwake.cs), asks Windows not to idle-sleep (the request a
// video player makes) while any file's time is still ahead, and exits by itself once none is.
// The lid, the power button and Start, Sleep still sleep the PC. Nothing here changes power settings or needs admin.
// It never prints and never fails a turn: any error means no request.
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const cp = require('child_process');

const BUSY_SEC = 60 * 60;                  // KA1: each sign of work asks for the next 60 minutes
const AFTER_RESET_SEC = 10 * 60;           // KA2: held until 10 minutes after the 5-hour reset
const MAX_WAIT_SEC = 5 * 60 * 60 + 10 * 60; // KA2: a reset further away than this is not the 5-hour one
const HOLDER_FRESH_MS = 60 * 1000;         // a holder that hasn't touched its pid file for a minute is gone
const POLL_SEC = 20, GRACE_SEC = 90;        // KA5: the holder exits within 2 minutes after the last request

const WORK = new Set(['UserPromptSubmit', 'PostToolUse', 'PostToolUseFailure']);
const ENDS = new Set(['Stop', 'SessionEnd']);
const PERSON = new Set(['permission_prompt', 'idle_prompt', 'agent_needs_input', 'elicitation_dialog', 'elicitation_url_dialog',
  'quota_auto_resume_stale', 'quota_auto_resume_disabled']);

const nowSec = () => Math.floor(Date.now() / 1000);
function defaultDir() {
  return path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'LaunchpadAI');
}
const cleanId = s => String(s == null ? '' : s).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 100);

// Must stay identical to hashCwd() in statusline.mjs and auto-continue.js: the status bar names its saved 5-hour
// state ratelimit-<hash>.json after the working folder.
function hashCwd(s) {
  s = String(s || '').toLowerCase().replace(/\//g, '\\').replace(/\\+$/, '');
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return ('0000000' + (h >>> 0).toString(16)).slice(-8);
}

// KA7: on unless config.txt says KEEP_AWAKE=false.
function switchOn(lpDir) {
  let text = '';
  try { text = fs.readFileSync(path.join(lpDir, 'config.txt'), 'utf8'); } catch (e) { return true; }
  const m = /^[ \t]*KEEP_AWAKE[ \t]*=(.*)$/m.exec(text);
  return !(m && m[1].trim().toLowerCase() === 'false');
}

// KA2: 10 minutes past the folder's saved 5-hour reset, when that reset is ahead and at most 5 h 10 min away; else 0.
function limitUntil(lpDir, cwd, now) {
  try {
    const st = JSON.parse(fs.readFileSync(path.join(lpDir, 'ratelimit-' + hashCwd(cwd) + '.json'), 'utf8'));
    const ra = st && st.five_hour && st.five_hour.resets_at;
    if (typeof ra === 'number' && ra > now && ra - now <= MAX_WAIT_SEC) return ra + AFTER_RESET_SEC;
  } catch (e) { /* no saved reset */ }
  return 0;
}

function readUntil(file) {
  try { const u = JSON.parse(fs.readFileSync(file, 'utf8')).until; return typeof u === 'number' ? u : 0; } catch (e) { return 0; }
}
function sessionFiles(dir) {
  try { return fs.readdirSync(dir).filter(n => /\.json$/i.test(n)).map(n => path.join(dir, n)); } catch (e) { return []; }
}
// KA4: awake while at least one session's request is still ahead.
function needAwake(dir, now) {
  return sessionFiles(dir).some(f => readUntil(f) > now);
}

function writeUntil(dir, sid, until) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, sid + '.json'), tmp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify({ until }));
  fs.renameSync(tmp, file);
}
function removeQuietly(file) { try { fs.unlinkSync(file); } catch (e) { /* gone */ } }

// A holder runs when its pid file was touched in the last minute and that process exists.
function holderAlive(dir) {
  const file = path.join(dir, 'holder.pid');
  try {
    if (Date.now() - fs.statSync(file).mtimeMs > HOLDER_FRESH_MS) return false;
    const pid = parseInt(fs.readFileSync(file, 'utf8'), 10);
    if (!(pid > 0)) return false;
    try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
  } catch (e) { return false; }
}

// The holder is Launchpad's own signed program in this folder, started with no window:
// LaunchpadPicker.exe --keep-awake <folder> (picker-app/KeepAwake.cs).
function startHolder(dir, opts) {
  opts = opts || {};
  fs.mkdirSync(dir, { recursive: true });
  // Keep the log short: it only gets a line when the hold starts or ends.
  try { const log = path.join(dir, 'holder.log'); if (fs.statSync(log).size > 64 * 1024) fs.unlinkSync(log); } catch (e) { /* none */ }
  const exe = path.join(__dirname, 'LaunchpadPicker.exe');
  if (!fs.existsSync(exe)) return 0;
  const poll = Math.max(1, opts.pollSec || POLL_SEC), grace = Math.max(1, opts.graceSec || GRACE_SEC);
  const child = cp.spawn(exe, ['--keep-awake', dir, '--poll', String(poll), '--grace', String(grace)],
    { detached: true, stdio: 'ignore', windowsHide: true });
  child.on('error', () => {});
  child.unref();
  return child.pid || 0;
}

// One hook event. Returns the time this session now asks to stay awake until, 0 for none.
// opts: { now, launchpadDir, startHolder } (all optional).
function handle(p, opts) {
  try {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return 0;
    opts = opts || {};
    const now = typeof opts.now === 'number' ? opts.now : nowSec();
    const lpDir = opts.launchpadDir || defaultDir();
    const dir = path.join(lpDir, 'awake');
    const sid = cleanId(p.session_id);
    if (!sid) return 0;
    if (!switchOn(lpDir)) { sessionFiles(dir).forEach(removeQuietly); return 0; }   // KA7
    const ev = String(p.hook_event_name || ''), type = String(p.notification_type || '');
    let until = null;                                                              // null: no change
    if (WORK.has(ev)) until = now + BUSY_SEC;                                      // KA1
    else if (ev === 'StopFailure') until = p.error === 'rate_limit' ? limitUntil(lpDir, p.cwd, now) : 0;   // KA2
    else if (ENDS.has(ev)) until = 0;                                              // KA3
    else if (ev === 'Notification') {
      if (type === 'quota_auto_resume_fired') until = now + BUSY_SEC;              // KA2
      else if (PERSON.has(type)) until = 0;                                        // KA2, KA3
    }
    const file = path.join(dir, sid + '.json');
    if (until === null) { const u = readUntil(file); return u > now ? u : 0; }
    if (until <= now) { removeQuietly(file); return 0; }
    writeUntil(dir, sid, until);
    if (!holderAlive(dir)) (opts.startHolder || startHolder)(dir);
    return until;
  } catch (e) {
    return 0;                                                                      // KA9
  }
}

module.exports = { handle, needAwake, startHolder, hashCwd, BUSY_SEC, AFTER_RESET_SEC, MAX_WAIT_SEC };

if (require.main === module) {
  if (process.argv[2] === 'hook') {
    let input = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', c => { input += c; });
    process.stdin.on('end', () => {
      let p = null;
      try { p = JSON.parse(input.replace(/^\uFEFF/, '')); } catch (e) { p = null; }
      handle(p);
      process.exitCode = 0;
    });
    process.stdin.on('error', () => { process.exitCode = 0; });
  }
}
