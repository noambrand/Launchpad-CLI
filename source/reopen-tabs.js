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
//   node reopen-tabs.js history-list   The picker's Project history (docs/REQUIREMENTS-project-history.md, PH1, PH2):
//                                   writes project-history-view.json, the folders to show, newest first.
//   node reopen-tabs.js open-history   The picker's "Open N projects" (PH3): opens the folders in kivun-open-history.json.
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
  history: 'project-history.json', view: 'project-history-view.json', request: 'kivun-open-history.json',
  convFound: 'conversations-found.json', copied: 'conversations-copied.json', declined: 'conversations-declined.json',
  moved: 'moved-folders.json', found: 'moved-found.json',
};
const HISTORY_KEEP = 50;   // PH5
const LIST_SHOW = 30;      // PH1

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

// The settings the launcher reads from config.txt for every launch (the active profile's model, Mode, Effort, ...).
function configFlagsOf(dir) {
  const m = /^[ \t]*CLAUDE_FLAGS[ \t]*=(.*)$/m.exec(readText(path.join(dir, FILES.config)) || '');
  return m ? m[1].trim() : '';
}

function stamp(ms) {
  const d = new Date(ms), p = n => String(n).padStart(2, '0');
  return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
}

// RR1, PH8: one record per tab, made from what the launcher received for this launch: the settings it read from
// config.txt (configFlags, passed in from the launcher's CLAUDE_FLAGS) and the one-time choices (flags).
function record(opts) {
  const dir = opts.dir, now = opts.now || Date.now();
  const flagLines = (readText(path.join(dir, FILES.flags)) || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const tab = {
    folder: opts.cwd,
    configFlags: String(opts.configFlags || '').trim(),
    flags: flagLines.length ? flagLines[flagLines.length - 1] : '',   // the launcher keeps the last line too
    env: readText(path.join(dir, FILES.env)) || '',
    created: now,
  };
  try { addHistory(dir, tab, now); } catch (e) { /* the list only loses this entry */ }
  if (!isOn(dir)) return null;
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

const folderKey = f => path.resolve(String(f).replace(/\//g, '\\')).replace(/[\\/]+$/, '').toLowerCase();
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

// RR4, PH8: the whole choices of a tab, with the conversation set to continue the last one in its folder.
function tabFlags(dir, tab) {
  const base = tab.configFlags != null ? tab.configFlags : configFlagsOf(dir);
  return continueFlags([base, tab.flags].filter(Boolean).join(' '));
}

// RR4, RR5, PH3: one tab through the launcher's hand-off files; true once the launcher took them.
function openTab(dir, tab, o) {
  const at = n => path.join(dir, n);
  try {
    fs.rmSync(at(FILES.startcmd), { force: true });          // RR5: nothing waits to be typed
    fs.writeFileSync(at(FILES.mark), '');                     // RR5, PH8: no startup command; only these choices
    fs.writeFileSync(at(FILES.workdir), tab.folder, 'utf8');
    fs.writeFileSync(at(FILES.env), tab.env || '', 'utf8');
    fs.writeFileSync(at(FILES.flags), tabFlags(dir, tab), 'utf8');
  } catch (e) {
    log(dir, 'stopped before ' + tab.folder + ': the hand-off files could not be written', o.now);
    return false;
  }
  o.launch(tab);
  const until = Date.now() + o.takeTimeoutMs;
  while (fs.existsSync(at(FILES.flags)) && Date.now() < until) sleep(o.pollMs);
  if (fs.existsSync(at(FILES.flags))) {
    // The launcher did not take it: leave nothing behind for the next launch.
    fs.rmSync(at(FILES.flags), { force: true });
    fs.rmSync(at(FILES.mark), { force: true });
    log(dir, 'stopped: the launcher did not open ' + tab.folder + ' in ' + Math.round(o.takeTimeoutMs / 1000) + ' seconds', o.now);
    return false;
  }
  sleep(o.pauseMs);
  return true;
}

function openOpts(opts) {
  const dir = opts.dir;
  return {
    now: opts.now || Date.now(),
    pauseMs: opts.pauseMs != null ? opts.pauseMs : 1500,
    pollMs: opts.pollMs != null ? opts.pollMs : 300,
    takeTimeoutMs: opts.takeTimeoutMs != null ? opts.takeTimeoutMs : 30000,
    launch: opts.launch || (() => launchWithLauncher(dir)),
  };
}

// RR4, RR5, RR13: reopen the kept tabs one at a time, the way Open several opens them.
function reopen(opts) {
  const dir = opts.dir, now = opts.now || Date.now();
  const o = openOpts(opts);
  const p = plan(opts);
  const result = { opened: [], skipped: [] };
  for (const s of p.skip) {
    if (!s.remove) continue;
    rmrf(s.r.dir);
    log(dir, 'skipped ' + (s.r.tab ? s.r.tab.folder : path.basename(s.r.dir)) + ': ' + s.why, now);
    result.skipped.push({ folder: s.r.tab && s.r.tab.folder, why: s.why });
  }
  // MF7: a tab not reopened because its folder is gone is kept for the picker's "moved" line.
  const gone = result.skipped.filter(x => x.folder && x.why === 'folder not found').map(x => x.folder);
  if (gone.length) { try { addMoved(dir, gone, now); } catch (e) { /* the picker simply shows nothing */ } }
  for (const r of p.open) {
    if (!openTab(dir, r.tab, o)) break;   // the rest stay for the next sign-in
    rmrf(r.dir);
    log(dir, 'opened ' + r.tab.folder, now);
    result.opened.push(r.tab.folder);
  }
  return result;
}

// ---- A saved project folder that moved (docs/REQUIREMENTS-moved-folder.md) -------------------------------------------

const MOVED_KEEP = 10, MOVED_DAYS_MS = 30 * 24 * 3600 * 1000;
const FIND_MAX_FOLDERS = 5000, FIND_MAX_MS = 3000;
const FIND_SKIP = /^(node_modules|appdata|windows|program files|program files \(x86\)|\$recycle\.bin|system volume information)$/i;

function readMoved(dir) {
  try {
    const j = JSON.parse(readText(path.join(dir, FILES.moved)));
    return Array.isArray(j && j.folders) ? j.folders.filter(e => e && typeof e.folder === 'string' && e.folder) : [];
  } catch (e) {
    return [];
  }
}
function writeMoved(dir, list) {
  fs.writeFileSync(path.join(dir, FILES.moved), JSON.stringify({ folders: list }, null, 2));
}

// MF7: one entry per folder, newest first, at most 10, none older than 30 days.
function addMoved(dir, folders, now) {
  const keys = new Set(folders.map(folderKey));
  let list = readMoved(dir).filter(e => !keys.has(folderKey(e.folder)) && now - (+e.when || 0) <= MOVED_DAYS_MS);
  const added = folders.map(f => ({ folder: f, name: path.basename(String(f).replace(/[\\/]+$/, '')), when: now }));
  list = added.concat(list).sort((a, b) => (+b.when || 0) - (+a.when || 0)).slice(0, MOVED_KEEP);
  writeMoved(dir, list);
}
function forgetMoved(dir, old) {
  const k = folderKey(old);
  const list = readMoved(dir), left = list.filter(e => folderKey(e.folder) !== k);
  if (left.length !== list.length) writeMoved(dir, left);
}

// MF3: folders with the old one's name, near the old place first, then in the person's own folders; two levels down.
function findMoved(old, opts) {
  opts = opts || {};
  const home = opts.home || process.env.USERPROFILE || os.homedir();
  const name = path.basename(String(old).replace(/[\\/]+$/, '')).toLowerCase();
  const oldKey = folderKey(old);
  const started = Date.now(), maxMs = opts.maxMs || FIND_MAX_MS, maxFolders = opts.maxFolders || FIND_MAX_FOLDERS;
  const roots = [];
  let cur = path.resolve(String(old));
  for (;;) {
    const up = path.dirname(cur);
    if (up === cur) break;
    cur = up;
    if (isFolder(cur)) { roots.push(cur); break; }
  }
  for (const sub of ['Desktop', 'Documents', 'Downloads', 'OneDrive']) roots.push(path.join(home, sub));
  roots.push(home);
  const found = [], seen = new Set();
  let read = 0;
  const done = () => read >= maxFolders || Date.now() - started > maxMs;
  const children = dirPath => {
    read++;
    try {
      return fs.readdirSync(dirPath, { withFileTypes: true })
        .filter(e => e.isDirectory() && !e.isSymbolicLink() && e.name[0] !== '.' && !FIND_SKIP.test(e.name))
        .map(e => path.join(dirPath, e.name));
    } catch (e) {
      return [];
    }
  };
  const take = f => {
    const k = folderKey(f);
    if (k === oldKey || seen.has(k)) return;
    seen.add(k);
    found.push(f);
  };
  for (const root of roots) {
    if (done()) break;
    if (!isFolder(root)) continue;
    for (const one of children(root)) {
      if (path.basename(one).toLowerCase() === name) take(one);
      if (done()) break;
      for (const two of children(one)) if (path.basename(two).toLowerCase() === name) take(two);
    }
  }
  return found;
}

// MF6: the old place's history entry moves to the new place with its choices; its restart notice goes.
function relocate(dir, old, to) {
  const ko = folderKey(old), kn = folderKey(to);
  const list = readHistory(dir);
  if (list.some(e => folderKey(e.folder) === ko)) {
    const out = [];
    for (const e of list) {
      const k = folderKey(e.folder);
      if (k === kn) continue;                                   // replaced by the moved entry
      out.push(k === ko ? Object.assign({}, e, { folder: to }) : e);
    }
    fs.writeFileSync(path.join(dir, FILES.history), JSON.stringify({ projects: out.slice(0, HISTORY_KEEP) }, null, 2));
  }
  forgetMoved(dir, old);
}

// ---- A moved project keeps its conversations (docs/REQUIREMENTS-conversations-follow.md) ----------------------------
// Claude Code keeps a project's conversations in <config>\projects\<the place with every character that is not a letter
// or a digit turned into "-">. When the folder moves, they are copied (never moved) to the new place's folder.
const CONV_SCAN_MAX = 400, CONV_SCAN_MS = 2000, CONV_PROBE = 64 * 1024, CONV_FIND_MAX = 3;   // CF6, CF5
const claudeConfigDir = () => process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
function placeOf(f) {
  let p = path.resolve(String(f).replace(/\//g, '\\'));
  const root = path.parse(p).root;
  while (p.length > root.length && /[\\/]$/.test(p)) p = p.slice(0, -1);
  return p;
}
const convName = place => placeOf(place).replace(/[^A-Za-z0-9]/g, '-');
const convDirOf = place => path.join(claudeConfigDir(), 'projects', convName(place));
const isInside = (f, base) => { const k = folderKey(f), b = folderKey(base); return k === b || k.startsWith(b + '\\'); };

// The folder a conversation file belongs to: the first "cwd" in its first 64 KB, else in its last 64 KB; null if none.
function cwdIn(text) {
  for (const line of text.split('\n')) {
    if (line.indexOf('"cwd"') < 0) continue;
    try { const j = JSON.parse(line); if (typeof j.cwd === 'string') return j.cwd; } catch (e) { /* a cut line */ }
  }
  return null;
}
function readPart(file, start, length) {
  const fd = fs.openSync(file, 'r');
  try { const b = Buffer.alloc(length); const n = fs.readSync(fd, b, 0, length, start); return b.slice(0, n).toString('utf8'); }
  finally { fs.closeSync(fd); }
}
function convCwd(file) {
  try {
    const size = fs.statSync(file).size;
    const head = cwdIn(readPart(file, 0, Math.min(size, CONV_PROBE)));
    if (head || size <= CONV_PROBE) return head;
    return cwdIn(readPart(file, size - CONV_PROBE, CONV_PROBE));
  } catch (e) { return null; }
}
const jsonlIn = dir => { try { return fs.readdirSync(dir).filter(n => /\.jsonl$/i.test(n)); } catch (e) { return []; } };

// CF4: written under a temporary name, renamed when complete.
function writeWhole(target, data, mtime) {
  const tmp = target + '.' + process.pid + '.tmp';
  try {
    fs.writeFileSync(tmp, data);
    if (mtime) fs.utimesSync(tmp, mtime, mtime);
    fs.renameSync(tmp, target);
  } catch (e) {
    try { fs.unlinkSync(tmp); } catch (_) { /* none */ }
    throw e;
  }
}
// CF3: every "cwd" value that is the old place or a folder inside it names the same folder under the new place.
function moveCwds(text, old, to) {
  return text.replace(/("cwd"\s*:\s*)("(?:[^"\\]|\\.)*")/g, (m, key, lit) => {
    let v;
    try { v = JSON.parse(lit); } catch (e) { return m; }
    if (typeof v !== 'string' || !isInside(v, old)) return m;
    return key + JSON.stringify(placeOf(to) + placeOf(v).slice(placeOf(old).length));
  });
}
// CF2: a file already there is never overwritten.
function copyTree(src, dst) {
  let names = [];
  try { names = fs.readdirSync(src); } catch (e) { return; }
  fs.mkdirSync(dst, { recursive: true });
  for (const n of names) {
    const a = path.join(src, n), b = path.join(dst, n);
    let st;
    try { st = fs.lstatSync(a); } catch (e) { continue; }
    if (st.isSymbolicLink()) continue;
    if (st.isDirectory()) copyTree(a, b);
    else if (st.isFile() && !fs.existsSync(b)) writeWhole(b, fs.readFileSync(a), st.mtime);
  }
}
// CF1-CF4, CF7: copies the old place's conversations to the new place; returns how many conversation files were copied.
function bringConversations(old, to) {
  const from = convDirOf(old), dest = convDirOf(to);
  if (folderKey(from) === folderKey(dest)) return 0;                                        // CF7
  let copied = 0;
  for (const n of jsonlIn(from)) {
    const src = path.join(from, n);
    let st;
    try { st = fs.statSync(src); } catch (e) { continue; }
    if (!st.isFile()) continue;
    const cwd = convCwd(src);
    if (cwd != null && !isInside(cwd, old)) continue;                                       // another place's
    fs.mkdirSync(dest, { recursive: true });
    const target = path.join(dest, n);
    if (!fs.existsSync(target)) {
      writeWhole(target, moveCwds(fs.readFileSync(src, 'utf8'), old, to), st.mtime);
      copied++;
    }
    const own = path.join(from, n.replace(/\.jsonl$/i, ''));
    if (isFolder(own)) copyTree(own, path.join(dest, path.basename(own)));
  }
  return copied;
}

function readDeclined(dir) {
  try {
    const j = JSON.parse(readText(path.join(dir, FILES.declined)));
    return Array.isArray(j && j.pairs) ? j.pairs.filter(p => p && typeof p.folder === 'string' && typeof p.old === 'string') : [];
  } catch (e) { return []; }
}

// CF5, CF6: gone places with the same last folder name whose conversations are saved, newest first, at most 3; none when
// the folder has conversations of its own.
function findConversations(dir, folder) {
  if (jsonlIn(convDirOf(folder)).length) return [];
  const name = path.basename(placeOf(folder));
  if (!name) return [];
  const tail = ('-' + name.replace(/[^A-Za-z0-9]/g, '-')).toLowerCase();
  const declined = new Set(readDeclined(dir).filter(p => folderKey(p.folder) === folderKey(folder)).map(p => folderKey(p.old)));
  const base = path.join(claudeConfigDir(), 'projects');
  let dirs = [];
  try { dirs = fs.readdirSync(base); } catch (e) { return []; }
  const t0 = Date.now(), out = [];
  for (let i = 0; i < dirs.length && i < CONV_SCAN_MAX && Date.now() - t0 < CONV_SCAN_MS; i++) {
    const d = dirs[i];
    if (!d.toLowerCase().endsWith(tail)) continue;
    const full = path.join(base, d);
    let place = null, count = 0, last = 0;
    const files = jsonlIn(full).map(n => path.join(full, n));
    for (const f of files) { const c = convCwd(f); if (c && convName(c) === d) { place = placeOf(c); break; } }
    if (!place || path.basename(place).toLowerCase() !== name.toLowerCase()) continue;
    if (isFolder(place) || folderKey(place) === folderKey(folder) || declined.has(folderKey(place))) continue;
    for (const f of files) {
      const c = convCwd(f);
      if (c != null && !isInside(c, place)) continue;
      count++;
      try { last = Math.max(last, fs.statSync(f).mtimeMs); } catch (e) { /* gone */ }
    }
    if (count) out.push({ old: place, count, last });
  }
  out.sort((a, b) => b.last - a.last);
  return out.slice(0, CONV_FIND_MAX);
}
const writeCopied = (dir, old, to, copied) =>
  fs.writeFileSync(path.join(dir, FILES.copied), JSON.stringify({ old, new: to, copied }));

// ---- Project history (docs/REQUIREMENTS-project-history.md) ----------------------------------------------------------

function readHistory(dir) {
  try {
    const j = JSON.parse(readText(path.join(dir, FILES.history)));
    return Array.isArray(j && j.projects) ? j.projects.filter(e => e && typeof e.folder === 'string' && e.folder) : [];
  } catch (e) {
    return [];
  }
}

// PH5: the folder moves to the top with the tab's whole choices; one entry per folder, the newest 50.
function addHistory(dir, tab, now) {
  const k = folderKey(tab.folder);
  const list = readHistory(dir).filter(e => folderKey(e.folder) !== k);
  list.unshift({ folder: tab.folder, configFlags: tab.configFlags || '', flags: tab.flags || '', env: tab.env || '', last: now });
  fs.writeFileSync(path.join(dir, FILES.history), JSON.stringify({ projects: list.slice(0, HISTORY_KEEP) }, null, 2));
}

// PH1, PH6: Claude Code's own list of project folders (read only); last use = its newest conversation file.
function claudeProjects(home) {
  let keys = [];
  try { keys = Object.keys(JSON.parse(readText(path.join(home, '.claude.json'))).projects || {}); } catch (e) { return []; }
  const base = path.join(home, '.claude', 'projects');
  return keys.map(k => {
    let last = 0;
    try {
      const conv = path.join(base, k.replace(/[^A-Za-z0-9]/g, '-'));
      for (const f of fs.readdirSync(conv)) {
        if (!/\.jsonl$/i.test(f)) continue;
        const m = fs.statSync(path.join(conv, f)).mtimeMs;
        if (m > last) last = m;
      }
    } catch (e) { /* never used for a conversation */ }
    return { folder: k.replace(/\//g, '\\'), last };
  });
}

// PH1, PH2: the rows the picker shows.
function historyList(opts) {
  const dir = opts.dir, now = opts.now || Date.now();
  const home = opts.home || os.homedir();
  const bootMs = opts.bootMs != null ? opts.bootMs : now - os.uptime() * 1000;
  const tmpKey = folderKey(opts.tmp || os.tmpdir()) + '\\';
  const exists = opts.exists || isFolder;
  const rows = new Map();
  for (const e of readHistory(dir).map(x => ({ folder: x.folder, last: x.last || 0, own: true })).concat(claudeProjects(home))) {
    const k = folderKey(e.folder), had = rows.get(k);
    if (!had) { rows.set(k, { folder: e.folder, last: e.last, own: !!e.own }); continue; }
    if (e.last > had.last) had.last = e.last;
    if (e.own && !had.own) { had.folder = e.folder; had.own = true; }   // Launchpad's spelling of the folder
  }
  const open = new Set(listRecords(dir).filter(r => r.tab && r.seenMs >= bootMs).map(r => folderKey(r.tab.folder)));
  const out = [];
  for (const [k, r] of rows) {
    if ((k + '\\').startsWith(tmpKey) || !exists(r.folder)) continue;
    out.push({ folder: r.folder, name: path.basename(r.folder) || r.folder, last: r.last, openNow: open.has(k) });
  }
  out.sort((a, b) => b.last - a.last);
  return out.slice(0, LIST_SHOW);
}

// PH3, PH7: open the folders the picker asked for, one at a time, each with its own choices, in its last conversation.
function openHistory(opts) {
  const dir = opts.dir, now = opts.now || Date.now();
  const o = openOpts(opts);
  const result = { opened: [], skipped: [] };
  const reqFile = path.join(dir, FILES.request);
  let folders = [];
  try { folders = JSON.parse(readText(reqFile)).folders; } catch (e) { folders = []; }
  fs.rmSync(reqFile, { force: true });
  if (!Array.isArray(folders)) return result;
  const hist = new Map(readHistory(dir).map(e => [folderKey(e.folder), e]));
  for (const f of folders) {
    if (typeof f !== 'string' || !f) continue;
    if (!isFolder(f)) {
      log(dir, 'skipped ' + f + ': folder not found', now);
      result.skipped.push({ folder: f, why: 'folder not found' });
      continue;
    }
    const e = hist.get(folderKey(f));
    const tab = e ? { folder: f, configFlags: e.configFlags, flags: e.flags, env: e.env } : { folder: f, flags: '', env: '' };
    if (!openTab(dir, tab, o)) break;
    log(dir, 'opened from project history ' + f, now);
    result.opened.push(f);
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
      const rec = record({ dir, cwd: process.cwd(), now: Date.now(), configFlags: process.env.CLAUDE_FLAGS || '' });
      if (rec) process.stdout.write(rec + '\n');
    } else if (cmd === 'reopen') {
      if (isOn(dir)) reopen({ dir, now: Date.now() });
    } else if (cmd === 'history-list') {
      fs.writeFileSync(path.join(dir, FILES.view), JSON.stringify({ projects: historyList({ dir, now: Date.now() }) }));
    } else if (cmd === 'open-history') {
      openHistory({ dir, now: Date.now() });
    } else if (cmd === 'find-moved') {
      let matches = [];
      try { matches = findMoved(argv[1] || ''); } catch (e) { matches = []; }
      fs.writeFileSync(path.join(dir, FILES.found), JSON.stringify({ old: argv[1] || '', matches }));
    } else if (cmd === 'relocate') {
      if (argv[1] && argv[2]) {
        relocate(dir, argv[1], argv[2]);
        let copied = 0;
        try { copied = bringConversations(argv[1], argv[2]); } catch (e) { copied = 0; }   // CF1
        writeCopied(dir, argv[1], argv[2], copied);
      }
    } else if (cmd === 'bring-conversations') {
      if (argv[1] && argv[2]) {
        let copied = 0;
        try { copied = bringConversations(argv[1], argv[2]); } catch (e) { copied = 0; }
        writeCopied(dir, argv[1], argv[2], copied);
      }
    } else if (cmd === 'find-conversations') {
      let places = [];
      try { places = findConversations(dir, argv[1] || ''); } catch (e) { places = []; }
      fs.writeFileSync(path.join(dir, FILES.convFound), JSON.stringify({ folder: argv[1] || '', places }));
    } else if (cmd === 'forget-moved') {
      if (argv[1]) forgetMoved(dir, argv[1]);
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

module.exports = { RUN_KEY, RUN_VALUE, FRESH_MS, isOn, setConfig, record, seen, readRecord, continueFlags, plan, reopen, log,
  historyList, openHistory, findMoved, relocate, forgetMoved, addMoved, bringConversations, findConversations };

if (require.main === module) process.exitCode = main(process.argv.slice(2));
