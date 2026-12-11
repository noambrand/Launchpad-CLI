// reopen-tabs.js
// Brings back the Claude Code tabs that were open when Windows shut down, restarted or signed the person out, each in its
// folder, with its own choices, back in its last conversation. Requirements: docs/REQUIREMENTS-reopen-after-restart.md.
//
//   node reopen-tabs.js record      The launcher, in each Claude Code tab, before it deletes the one-time choices (RR1):
//                                   records this tab (the folder it runs in) and prints the record folder, which the
//                                   launcher hands to the watcher (LaunchpadPicker.exe --tab-watch, picker-app/TabWatch.cs).
//   node reopen-tabs.js reopen      LaunchpadPicker.exe --reopen at sign-in (RR4): reopens the kept tabs one at a time.
//   node reopen-tabs.js on | off    The picker's tick (RR10): the setting, the sign-in entry; off removes every record.
//   node reopen-tabs.js install | uninstall    The installer (RR10, RR12).
//
// A record is a folder under <install folder>\open-tabs\: tab.json (folder, the one-time choices, the profile's
// environment variables, when it was made), "seen" (its time is when the tab was last seen open; the watcher touches it
// every 10 minutes) and, when Windows ended the session, "keep" (written by the watcher). The watcher removes the whole
// record when the person closes the tab (RR2). Records of the Windows session still running are never reopened unless
// marked "keep": their tabs may be open right now.
// Nothing here ever fails a launch or prints anything but the record folder; any error means that tab is not reopened.
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const cp = require('child_process');

const RUN_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
const RUN_VALUE = 'ClaudeCode Launchpad reopen';
const FRESH_MS = 4 * 24 * 3600 * 1000;   // RR6
const LOG_KEEP = 200;                    // RR13
const FILES = {
  workdir: 'kivun-workdir.txt', flags: 'kivun-claude-flags.txt', env: 'kivun-env.txt', mark: 'kivun-reopen.txt',
  startcmd: 'kivun-claude-startcmd.txt', config: 'config.txt', log: 'reopen.log', records: 'open-tabs',
  bat: 'claudecode-launchpad.bat', exe: 'LaunchpadPicker.exe',
};

const installDir = () => process.env.KIVUN_DIR || __dirname;
const sleep = ms => { if (ms > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); };
const rmrf = p => { try { fs.rmSync(p, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); } catch (e) { /* next time */ } };

function readText(p) {
  try { return fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''); } catch (e) { return null; }
}

// RR10: on unless config.txt says REOPEN_AFTER_RESTART=false.
function isOn(dir) {
  const m = /^[ \t]*REOPEN_AFTER_RESTART[ \t]*=(.*)$/m.exec(readText(path.join(dir, FILES.config)) || '');
  return !(m && m[1].trim().toLowerCase() === 'false');
}

function setConfig(dir, on) {
  const file = path.join(dir, FILES.config);
  let text = readText(file) || '';
  const nl = /\r\n/.test(text) || !text ? '\r\n' : '\n';
  const line = 'REOPEN_AFTER_RESTART=' + (on ? 'true' : 'false');
  if (/^[ \t]*REOPEN_AFTER_RESTART[ \t]*=.*$/m.test(text)) text = text.replace(/^[ \t]*REOPEN_AFTER_RESTART[ \t]*=.*$/m, line);
  else text += (text && !/\r?\n$/.test(text) ? nl : '') + line + nl;
  fs.writeFileSync(file, text);
}

function stamp(ms) {
  const d = new Date(ms), p = n => String(n).padStart(2, '0');
  return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
}

// RR1: one record per tab, made from what the launcher received for this launch.
function record(opts) {
  const dir = opts.dir, now = opts.now || Date.now();
  if (!isOn(dir)) return null;
  const flagLines = (readText(path.join(dir, FILES.flags)) || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const tab = {
    folder: opts.cwd,
    flags: flagLines.length ? flagLines[flagLines.length - 1] : '',   // the launcher keeps the last line too
    env: readText(path.join(dir, FILES.env)) || '',
    created: now,
  };
  const base = path.join(dir, FILES.records);
  fs.mkdirSync(base, { recursive: true });
  let rec;
  for (let i = 0; i < 20; i++) {
    rec = path.join(base, stamp(now) + '-' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0'));
    try { fs.mkdirSync(rec); break; } catch (e) { rec = null; }
  }
  if (!rec) return null;
  fs.writeFileSync(path.join(rec, 'tab.json'), JSON.stringify(tab, null, 2));
  seen(rec, now);
  return rec;
}

// RR6: the tab was seen open at <now>.
function seen(rec, now) {
  const f = path.join(rec, 'seen');
  if (!fs.existsSync(f)) fs.writeFileSync(f, '');
  const t = (now || Date.now()) / 1000;
  fs.utimesSync(f, t, t);
}

function readRecord(rec) {
  try {
    const tab = JSON.parse(readText(path.join(rec, 'tab.json')));
    return tab && typeof tab.folder === 'string' && tab.folder ? tab : null;
  } catch (e) {
    return null;
  }
}

// RR4: every conversation choice becomes "continue the last one in this folder"; every other choice stays.
function continueFlags(flags) {
  const tokens = String(flags || '').match(/"[^"]*"|\S+/g) || [];
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === '--continue' || t === '-c' || /^--resume=/.test(t)) continue;
    if (t === '--resume' || t === '-r') {
      if (i + 1 < tokens.length && !/^-/.test(tokens[i + 1])) i++;   // the conversation it named
      continue;
    }
    out.push(t);
  }
  out.push('--continue');
  return out.join(' ');
}

function listRecords(dir) {
  const base = path.join(dir, FILES.records);
  let names = [];
  try { names = fs.readdirSync(base); } catch (e) { return []; }
  const out = [];
  for (const n of names) {
    const rec = path.join(base, n);
    try { if (!fs.statSync(rec).isDirectory()) continue; } catch (e) { continue; }
    const tab = readRecord(rec);
    let seenMs = tab && tab.created ? tab.created : 0;
    try { seenMs = fs.statSync(path.join(rec, 'seen')).mtimeMs; } catch (e) { /* keep created */ }
    out.push({ dir: rec, tab, seenMs, keep: fs.existsSync(path.join(rec, 'keep')), created: tab && tab.created || 0 });
  }
  return out;
}

const folderKey = f => path.resolve(f).replace(/[\\/]+$/, '').toLowerCase();
function isFolder(f) { try { return fs.statSync(f).isDirectory(); } catch (e) { return false; } }

// Which kept tabs to reopen, and which records to drop with the reason (RR3, RR6, RR7, RR8).
function plan(opts) {
  const now = opts.now || Date.now();
  const bootMs = opts.bootMs != null ? opts.bootMs : now - os.uptime() * 1000;
  const exists = opts.exists || isFolder;
  const candidates = [], skip = [];
  for (const r of listRecords(opts.dir)) {
    if (!r.tab) { skip.push({ r, why: 'record could not be read', remove: true }); continue; }
    if (now - r.seenMs > FRESH_MS) { skip.push({ r, why: 'not seen open in the last 4 days', remove: true }); continue; }
    if (r.seenMs >= bootMs && !r.keep) { skip.push({ r, why: 'may still be open', remove: false }); continue; }
    if (!exists(r.tab.folder)) { skip.push({ r, why: 'folder not found', remove: true }); continue; }
    candidates.push(r);
  }
  const byFolder = new Map();
  for (const r of candidates) {
    const k = folderKey(r.tab.folder), had = byFolder.get(k);
    if (!had) { byFolder.set(k, r); continue; }
    const [win, lose] = r.seenMs > had.seenMs ? [r, had] : [had, r];
    byFolder.set(k, win);
    skip.push({ r: lose, why: 'another tab in the same folder reopens', remove: true });
  }
  const open = [...byFolder.values()].sort((a, b) => (a.created - b.created) || (a.seenMs - b.seenMs));
  return { open, skip };
}

function log(dir, line, now) {
  const file = path.join(dir, FILES.log);
  const d = new Date(now || Date.now()), p = n => String(n).padStart(2, '0');
  const t = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  try {
    const lines = (readText(file) || '').split(/\r?\n/).filter(Boolean);
    lines.push(t + ' ' + line);
    fs.writeFileSync(file, lines.slice(-LOG_KEEP).join('\r\n') + '\r\n');
  } catch (e) { /* the log is only for reading */ }
}

// The real launch: the launcher, hidden, the way the picker starts it (it opens the tab in the Launchpad window).
function launchWithLauncher(dir) {
  const bat = path.join(dir, FILES.bat);
  const comspec = process.env.ComSpec || path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'cmd.exe');
  cp.spawnSync(comspec, ['/d /s /c ""' + bat + '" READFILE"'], { windowsVerbatimArguments: true, windowsHide: true, stdio: 'ignore', timeout: 60000 });
}

// RR4, RR5, RR13: reopen the kept tabs one at a time, the way Open several opens them.
function reopen(opts) {
  const dir = opts.dir, now = opts.now || Date.now();
  const pauseMs = opts.pauseMs != null ? opts.pauseMs : 1500;
  const pollMs = opts.pollMs != null ? opts.pollMs : 300;
  const takeTimeoutMs = opts.takeTimeoutMs != null ? opts.takeTimeoutMs : 30000;
  const launch = opts.launch || (() => launchWithLauncher(dir));
  const p = plan(opts);
  const result = { opened: [], skipped: [] };
  for (const s of p.skip) {
    if (!s.remove) continue;
    rmrf(s.r.dir);
    log(dir, 'skipped ' + (s.r.tab ? s.r.tab.folder : path.basename(s.r.dir)) + ': ' + s.why, now);
    result.skipped.push({ folder: s.r.tab && s.r.tab.folder, why: s.why });
  }
  const at = n => path.join(dir, n);
  for (const r of p.open) {
    try {
      fs.rmSync(at(FILES.startcmd), { force: true });          // RR5: nothing waits to be typed
      fs.writeFileSync(at(FILES.mark), '');                     // RR5: the launcher drops any startup command
      fs.writeFileSync(at(FILES.workdir), r.tab.folder, 'utf8');
      fs.writeFileSync(at(FILES.env), r.tab.env || '', 'utf8');
      fs.writeFileSync(at(FILES.flags), continueFlags(r.tab.flags), 'utf8');
    } catch (e) {
      log(dir, 'stopped before ' + r.tab.folder + ': the hand-off files could not be written', now);
      break;
    }
    launch(r);
    const until = Date.now() + takeTimeoutMs;
    while (fs.existsSync(at(FILES.flags)) && Date.now() < until) sleep(pollMs);
    if (fs.existsSync(at(FILES.flags))) {
      // The launcher did not take it: leave nothing behind for the next launch, keep the rest for the next sign-in.
      fs.rmSync(at(FILES.flags), { force: true });
      fs.rmSync(at(FILES.mark), { force: true });
      log(dir, 'stopped: the launcher did not open ' + r.tab.folder + ' in ' + Math.round(takeTimeoutMs / 1000) + ' seconds', now);
      break;
    }
    sleep(pauseMs);
    rmrf(r.dir);
    log(dir, 'opened ' + r.tab.folder, now);
    result.opened.push(r.tab.folder);
  }
  return result;
}

// RR10, RR11, RR12: the person's own startup entry, which starts Launchpad's own program at sign-in.
function reg(args) {
  if (process.env.LAUNCHPAD_REG_LOG) {   // tests: write what would run, never touch the registry
    fs.appendFileSync(process.env.LAUNCHPAD_REG_LOG, 'reg ' + args.join(' ') + '\n');
    return 0;
  }
  const r = cp.spawnSync(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'reg.exe'), args, { windowsHide: true, stdio: 'ignore' });
  return r.status;
}
const entryOn = dir => reg(['add', RUN_KEY, '/v', RUN_VALUE, '/t', 'REG_SZ', '/d', '"' + path.join(dir, FILES.exe) + '" --reopen', '/f']);
const entryOff = () => reg(['delete', RUN_KEY, '/v', RUN_VALUE, '/f']);
const removeRecords = dir => rmrf(path.join(dir, FILES.records));

function main(argv) {
  const cmd = argv[0], dir = installDir();
  try {
    if (cmd === 'record') {
      const rec = record({ dir, cwd: process.cwd(), now: Date.now() });
      if (rec) process.stdout.write(rec + '\n');
    } else if (cmd === 'reopen') {
      if (isOn(dir)) reopen({ dir, now: Date.now() });
    } else if (cmd === 'on') {
      setConfig(dir, true);
      entryOn(dir);
    } else if (cmd === 'off') {
      setConfig(dir, false);
      entryOff();
      removeRecords(dir);
    } else if (cmd === 'install') {
      // RR12: the installer stopped every copy of LaunchpadPicker.exe, the watchers too; a record without its watcher
      // could bring back a tab the person closes later, so the records of the tabs open now go.
      removeRecords(dir);
      if (isOn(dir)) entryOn(dir);
    } else if (cmd === 'uninstall') {
      entryOff();
      removeRecords(dir);
    }
  } catch (e) {
    // RR11: never fail a launch, an install or a click; that tab is simply not reopened.
  }
  return 0;
}

module.exports = { RUN_KEY, RUN_VALUE, FRESH_MS, isOn, setConfig, record, seen, readRecord, continueFlags, plan, reopen, log };

if (require.main === module) process.exitCode = main(process.argv.slice(2));
