// agent-switch.js
// Carries a conversation on in Codex when Claude Code stops, and back, in the same tab.
// Requirements: docs/REQUIREMENTS-agent-switch.md (AS1-AS20). What was checked first: docs/STEP0-results-agent-switch.md.
//
//   node agent-switch.js hook                 Claude Code's hooks (added by configure-agent-switch.js), one event as JSON on
//                                             stdin. SessionStart: records the conversation open in this tab, and tells a
//                                             resumed Claude what Codex did since. UserPromptSubmit: catches "switch to codex".
//                                             StopFailure: Claude's own usage limit (AS22-AS26).
//   node agent-switch.js begin codex|claude   The launcher, in the tab, after an agent ended. Exit 0: go on, <tab>.next holds
//                                             the Codex launch number or the Claude conversation number (empty: a new one).
//                                             Exit 1: no switch. Exit 3: no switch, open the same Claude conversation again.
//   node agent-switch.js ended codex          The launcher, after Codex ended: stores Codex's conversation number.
//   node agent-switch.js tab                  A number for a tab, digits only, never given twice (AS21).
//   node agent-switch.js end-claude <pid> <conversation> <tab>   Started by the hook: ends this tab's Claude (STEP0, S3).
//   node agent-switch.js auto <pid> <conversation> <tab>   Started by the hook at the limit: ends Claude if Codex is ready.
//   node agent-switch.js awake <tab>          Started by a switch: keeps the PC awake while Codex works (AS27).
//   node agent-switch.js codex-status         Codex's sign-in and limits, as one line of JSON (STEP0, S11).
//
// The two agents' own saved conversations are only read (AS4). Everything Launchpad keeps is under
// %LOCALAPPDATA%\LaunchpadAI\conversations (AS16). Nothing in the project folder is written (AS9).
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const cp = require('child_process');
const crypto = require('crypto');
const { readClaude, readCodex, MARK } = require('./conversation-read.js');

const LIMIT = 9800;                       // AS5: Claude Code cuts what a hook tells it at 10,000 characters
const STATUS_MS = 10000;                  // AS13
// AS23: the person's own limit, never "not your usage limit", a busy server (429) or the fast-mode limit.
const OWN_LIMIT = /^\s*You['’]ve (hit|reached) your (?!fast\b)[^\n]{0,60}?\blimit\b|\busage limit reached\b/i;
const PHRASE = /^\s*switch\s+to\s+codex\s*\.?\s*$/i;
// STEP0, S4: what Claude's full-screen page leaves switched on in the terminal.
const CLEAN = '\x1b[?1049l\x1b[?1000l\x1b[?1002l\x1b[?1003l\x1b[?1006l\x1b[?1004l\x1b[?2004l\x1b[?2031l\x1b[<u\x1b[>4;0m\x1b[?25h\x1b[0m';

const env = process.env;
const home = () => env.USERPROFILE || env.HOME || os.homedir();
let given = null;                         // configure-codex.js hands its own functions over when it is the running program
const codexTools = () => given || require('./configure-codex.js');
const lpDir = () => env.KIVUN_DIR || __dirname;                       // the install folder, %LOCALAPPDATA%\LaunchpadAI
const root = () => path.join(lpDir(), 'conversations');
const claudeHome = () => env.CLAUDE_CONFIG_DIR || path.join(home(), '.claude');
const cleanId = s => String(s == null ? '' : s).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 100);
const tabId = () => (/^\d{4,40}$/.test(env.LAUNCHPAD_SWITCH_TAB || '') ? env.LAUNCHPAD_SWITCH_TAB : '');
const tabFile = (ext, tab) => path.join(root(), 'tabs', (tab || tabId()) + '.' + ext);
const samePath = (a, b) => { const n = p => String(p || '').replace(/\//g, '\\').replace(/\\+$/, '').toLowerCase(); return !!n(a) && n(a) === n(b); };
const sleep = ms => { if (ms > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); };
const isFile = f => { try { return fs.statSync(f).isFile(); } catch (e) { return false; } };
const drop = f => { try { fs.unlinkSync(f); } catch (e) { /* gone */ } };
function readJson(f) { try { const o = JSON.parse(fs.readFileSync(f, 'utf8')); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch (e) { return null; } }
// Written under a temporary name and renamed, so a write that is cut off leaves the old file (AS16).
function write(f, text) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, f);
}
const list = d => { try { return fs.readdirSync(d); } catch (e) { return []; } };

// ---------------------------------------------------------------- secrets (AS8)
const SECRETS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g,
  /\bsk-(?:ant-|proj-|live-|test-)?[A-Za-z0-9_-]{16,}/g,
  /\b(?:sk|pk|rk|whsec)_(?:live_|test_)?[A-Za-z0-9]{12,}/g,
  /\bcreem_[A-Za-z0-9_]{12,}/g,
  /\bgh[pousr]_[A-Za-z0-9]{20,}|\bgithub_pat_[A-Za-z0-9_]{20,}/g,
  /\bxox[abprs]-[A-Za-z0-9-]{10,}/g,
  /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g,
  /\bAIza[A-Za-z0-9_-]{30,}/g,
  /\bnfp_[A-Za-z0-9]{20,}|\bre_[A-Za-z0-9]{6,}_[A-Za-z0-9]{16,}/g,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g,
];
const BEARER = /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{12,}/g;
const ASSIGN = /\b([A-Za-z0-9_.-]*(?:password|passwd|pwd|secret|token|api[_-]?key|access[_-]?key|private[_-]?key|client[_-]?secret)[A-Za-z0-9_-]*["']?[ \t]*[:=][ \t]*)(["']?)([^\s"',;]{6,})\2/gi;
const URL_LOGIN = /(:\/\/[^\s:/@]+:)[^\s@/]+@/g;
function redact(text) {
  let s = String(text == null ? '' : text);
  for (const rx of SECRETS) s = s.replace(rx, '[REDACTED]');
  return s.replace(BEARER, '$1 [REDACTED]').replace(URL_LOGIN, '$1[REDACTED]@')
    .replace(ASSIGN, (m, head, q, value) => (/^\[REDACTED\]/.test(value) ? m : head + q + '[REDACTED]' + q));
}

// ---------------------------------------------------------------- the record (AS16)
// conversation.json: { schema, id, folder, active, created, updated, n, claude: {session, file}, codex: {session, file},
// told: {claude, codex} }. told.<agent>: the moment in the other agent's conversation up to which it was told.
const convDir = id => path.join(root(), id);
function loadConv(id) {
  const c = readJson(path.join(convDir(id), 'conversation.json'));
  return c && c.schema === 1 && c.id === id && c.claude && c.codex && c.told ? c : null;
}
const conversations = () => list(root()).filter(n => /^[0-9a-f]{12}$/.test(n)).map(loadConv).filter(Boolean);
const findConv = (agent, session) => (session && conversations().filter(c => c[agent].session === session).sort((a, b) => b.updated - a.updated)[0]) || null;
function newConv(folder) {
  const now = Date.now();
  return { schema: 1, id: crypto.randomBytes(6).toString('hex'), folder, active: null, created: now, updated: now, n: 0,
    claude: { session: null, file: null }, codex: { session: null, file: null }, told: { claude: 0, codex: 0 } };
}
function saveConv(c) { c.updated = Date.now(); write(path.join(convDir(c.id), 'conversation.json'), JSON.stringify(c, null, 2) + '\n'); }
function journal(c, from, to, result, handoff) {
  fs.mkdirSync(convDir(c.id), { recursive: true });
  fs.appendFileSync(path.join(convDir(c.id), 'journal.jsonl'), JSON.stringify({ at: new Date().toISOString(), from, to, result, handoff: handoff || null }) + '\n');
}

// ---------------------------------------------------------------- Claude's running sessions (AS3)
function alive(pid) { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } }
// A leftover sessions file can name a number that now belongs to another program, so the program's name is checked too.
function isClaude(pid) {
  if (!(pid > 0) || !alive(pid)) return false;
  const r = cp.spawnSync('tasklist.exe', ['/FI', 'PID eq ' + pid, '/FO', 'CSV', '/NH'], { encoding: 'utf8', windowsHide: true, timeout: 5000 });
  return r.status === 0 ? /^"(claude|node|bun)\.exe"/im.test(r.stdout || '') : true;
}
function running(match) {
  const dir = path.join(claudeHome(), 'sessions');
  return list(dir).filter(n => /^\d+\.json$/.test(n)).map(n => readJson(path.join(dir, n)))
    .filter(s => s && Number.isInteger(s.pid) && match(s) && isClaude(s.pid));
}

// ---------------------------------------------------------------- the agents' saved conversations
// Codex's conversation files, newest day first.
function* codexFiles() {
  const base = path.join(codexTools().paths(env).codexHome, 'sessions'), down = d => list(d).filter(n => /^\d+$/.test(n)).sort().reverse();
  let days = 0;
  for (const y of down(base)) for (const m of down(path.join(base, y))) for (const d of down(path.join(base, y, m))) {
    if (++days > 90) return;
    const dir = path.join(base, y, m, d);
    for (const n of list(dir)) if (/^rollout-.*\.jsonl$/.test(n)) { try { const f = path.join(dir, n); yield { file: f, ms: fs.statSync(f).mtimeMs }; } catch (e) { /* gone */ } }
  }
}
function firstPart(file, len) {
  let fd;
  try { fd = fs.openSync(file, 'r'); const b = Buffer.alloc(len); return b.toString('utf8', 0, fs.readSync(fd, b, 0, len, 0)); } catch (e) { return ''; } finally { if (fd !== undefined) fs.closeSync(fd); }
}
function metaOf(file) { try { const o = JSON.parse(firstPart(file, 512 * 1024).split('\n')[0]); return o.type === 'session_meta' ? o.payload : null; } catch (e) { return null; } }
// STEP0, S10: the conversation whose first message carries this record's mark, also when its tab was simply closed.
function codexOf(c) {
  if (c.codex.file && isFile(c.codex.file)) return c.codex.file;
  c.codex = { session: c.codex.session, file: null };
  let best = null;
  for (const f of codexFiles()) {
    if (f.ms < c.created - 60000 || (best && f.ms <= best.ms)) continue;
    const text = firstPart(f.file, 1024 * 1024), meta = metaOf(f.file);
    if (meta && (meta.id === c.codex.session || text.includes('[launchpad-handoff ' + c.id + '-'))) best = { file: f.file, ms: f.ms, id: meta.id || meta.session_id };
  }
  if (best) c.codex = { session: best.id, file: best.file };
  return c.codex.file;
}
function newestCodexIn(folder) {
  let best = null;
  for (const f of codexFiles()) { if (best && f.ms <= best.ms) continue; const m = metaOf(f.file); if (m && samePath(m.cwd, folder)) best = { file: f.file, ms: f.ms, id: m.id || m.session_id }; }
  return best;
}
// The record a Codex conversation belongs to: by its number, or by the mark of the note it started with.
function recordOfCodex(x) {
  const c = findConv('codex', x.id); if (c) return c;
  const m = /\[launchpad-handoff ([0-9a-f]{12})-\d+\]/.exec(firstPart(x.file, 1024 * 1024));
  return m ? loadConv(m[1]) : null;
}
function newestClaudeIn(folder) {
  const dir = path.join(claudeHome(), 'projects', String(folder).replace(/[^A-Za-z0-9]/g, '-'));
  const files = list(dir).filter(n => /\.jsonl$/.test(n)).map(n => { try { return { file: path.join(dir, n), ms: fs.statSync(path.join(dir, n)).mtimeMs }; } catch (e) { return null; } }).filter(Boolean).sort((a, b) => b.ms - a.ms);
  for (const f of files.slice(0, 5)) { const c = readClaude(f.file); if (c && c.events.length && (!c.cwd || samePath(c.cwd, folder))) return { session: path.basename(f.file, '.jsonl'), file: f.file }; }
  return null;
}

// ---------------------------------------------------------------- the handoff (AS5-AS8, AS11)
const NAME = { claude: 'Claude Code', codex: 'Codex' };
function tasksOf(session) {
  for (const n of [cleanId(session), 'session-' + cleanId(session).slice(0, 8)]) {
    const dir = path.join(claudeHome(), 'tasks', n), t = list(dir).filter(x => /^\d+\.json$/.test(x)).map(x => readJson(path.join(dir, x))).filter(x => x && x.subject);
    if (t.length) return t.sort((a, b) => Number(a.id) - Number(b.id)).map(x => (x.status || 'pending') + ': ' + x.subject);
  }
  return [];
}
function git(folder, ...args) {
  const r = cp.spawnSync('git', ['-C', folder, '--no-optional-locks', '-c', 'core.quotepath=false', ...args], { encoding: 'utf8', timeout: 6000, windowsHide: true });
  return r.status === 0 ? String(r.stdout || '').replace(/\s+$/, '') : null;
}
function gitLines(folder) {
  const s = git(folder, 'status', '--porcelain', '--branch');
  if (s === null) return [];
  const lines = s.split('\n').filter(Boolean), last = git(folder, 'log', '-1', '--format=%h %s');
  return [lines[0].replace(/^## /, 'Branch: '), last ? 'Last commit: ' + last : 'No commits yet', lines.length > 1 ? 'Not committed:' : 'Nothing uncommitted'].concat(lines.slice(1));
}
// One text of at most LIMIT characters. Every part has a largest size; when all parts together are too long, all of them
// shrink together until they fit, and what was cut or left out is counted and said.
function handoff(o) {
  const { conv, n, from, to, data, first } = o, ev = data.events, of = k => ev.filter(e => e.kind === k);
  const asked = of('user').map(e => e.text), said = of('reply').map(e => e.text), commands = of('command'), errors = of('error');
  const files = [...new Map(of('file').map(e => [e.path.toLowerCase(), e.path])).values()].reverse();
  if (first && asked.length && asked[0] === data.firstRequest) asked.shift();
  const tasks = from === 'claude' ? tasksOf(data.session) : [], repo = gitLines(conv.folder);
  const make = scale => {
    const left = [], size = (x, min) => Math.max(min, Math.round(x * scale)), out = [];
    const cut = (t, max, what) => { const s = redact(t).trim(); if (s.length <= max) return s; if (what) left.push(what + ' shortened'); return s.slice(0, max - 1).trimEnd() + '…'; };
    const line = (t, max) => cut(String(t).replace(/\s+/g, ' '), max);
    const part = (title, body) => { if (body && body.length) out.push('## ' + title + '\n' + (Array.isArray(body) ? body.map(x => '- ' + x).join('\n') : body)); };
    // The newest ones of a list, in their order, and how many older ones are missing.
    const newest = (items, max, what, show) => { const k = items.slice(-max); if (items.length > k.length) left.push((items.length - k.length) + ' earlier ' + what); return k.map(show); };
    if (first) part('What the person asked for first', cut(data.firstRequest, size(1500, 200), 'the first request'));
    const later = asked.slice(0, -1), last = asked[asked.length - 1];
    part('What the person asked after that', newest(later, size(10, 1), 'requests', t => line(t, size(400, 80))));
    if (last) part('The latest request', cut(last, size(2000, 250), 'the latest request'));
    part('What the person decided', newest(of('decision'), size(8, 2), 'decisions', e => line(e.text, size(/^Approved plan/.test(e.text) ? 2000 : 700, 200))));
    if (data.summary) part('Summary ' + NAME[from] + ' kept of the earlier part (decisions, rejected ideas, state)', cut(data.summary, size(6000, 300), 'the summary of the earlier part'));
    part('What ' + NAME[from] + ' said on the way', newest(said.slice(0, -1), size(16, 1), 'replies', t => line(t, size(350, 80))));
    if (said.length) part('Where it stands: the last reply of ' + NAME[from], cut(said[said.length - 1], size(2500, 300), 'the last reply'));
    part('Task list', newest(tasks, size(40, 5), 'tasks', t => line(t, 120)));
    if (files.length) { const k = files.slice(0, size(40, 5)); if (files.length > k.length) left.push((files.length - k.length) + ' more files'); part('Files ' + NAME[from] + ' changed (newest first)', k.map(redact)); }
    if (repo.length) { const k = repo.slice(0, 3 + size(25, 5)); if (repo.length > k.length) left.push((repo.length - k.length) + ' more files in the git state'); part('Git state now', k.map(x => line(x, 200))); }
    part('Last commands and their results', newest(commands, size(10, 2), 'commands', c => '`' + line(c.command, size(180, 60)) + '` ' + (c.ok ? '→ ' : '→ FAILED: ') + (line(c.result, size(c.ok ? 120 : 500, 60)) || 'no output')));
    part('Errors', newest(errors, 3, 'errors', e => (e.error === 'rate_limit' ? NAME[from] + ' reached its usage limit. ' : '') + line(e.text, 200)));
    part('Started in the background, may still be running (don\'t start it twice)', data.background.slice(-6).map(c => line(c, 200)));
    if (data.truncated) left.push('the middle of a very long conversation was not read');
    const head = '[launchpad-handoff ' + conv.id + '-' + n + ']\n' + (first
      ? 'You are carrying on a task that ' + NAME[from] + ' worked on in this folder (' + conv.folder + '). Launchpad wrote this note from the saved conversation.'
      : NAME[from] + ' worked on this task since your last turn. This note says what happened; Launchpad wrote it from the saved conversation.');
    const own = to === 'codex' ? ['CLAUDE.md', '.claude\\CLAUDE.md'] : ['AGENTS.md'], theirs = to === 'codex' ? ['AGENTS.md'] : ['CLAUDE.md', '.claude\\CLAUDE.md'];
    const book = theirs.some(f => isFile(path.join(conv.folder, f))) ? null : own.map(f => path.join(conv.folder, f)).find(isFile);
    const rules = '## How to go on\n' + (book ? '- Read this project\'s rules first: ' + book + '\n' : '') + '- Look at the current files first; they are the truth when this note differs.\n- Do not repeat steps that are done, above all ones that send, pay, publish or delete.\n- Approvals the person gave to ' + NAME[from] + ' do not carry over to you.\n- Keep to the decisions above. Before you change direction, search the full conversation for the reason.\n- Full conversation (one JSON record per line): ' + data.file + '\n- Left out of this note: ' + (left.length ? [...new Set(left)].join('; ') + '.' : 'nothing.');
    const now = to === 'codex' ? 'Tell the person in two short lines where the task stands, then carry on with it.' : '';
    return [head, ...out, rules].concat(now || []).join('\n\n');
  };
  let text = '';
  for (let s = 1; s >= 0; s -= 0.04) { text = make(s); if (text.length <= LIMIT) return text; }
  // Only lists that keep a smallest size are left (very long paths): keep the head and the rules.
  const i = text.indexOf('## How to go on'), tail = text.slice(i), room = LIMIT - tail.length - 60;
  return text.slice(0, room) + '…\n(shortened here)\n\n' + tail;
}
function writeHandoff(conv, from, to, data, first) {
  const n = conv.n + 1, text = handoff({ conv, n, from, to, data, first }), file = path.join(convDir(conv.id), 'handoff-' + n + '.md');
  write(file, text + '\n');
  conv.n = n;
  return { text, file };
}

// ---------------------------------------------------------------- talking to the person in the tab
const say = t => process.stdout.write(t + '\n');
let typed = '';
// One line from the tab; null when there is nobody to answer.
function readLine() {
  const b = Buffer.alloc(1024);
  for (;;) {
    const i = typed.indexOf('\n');
    if (i >= 0) { const l = typed.slice(0, i).replace(/\r$/, ''); typed = typed.slice(i + 1); return l; }
    let n = 0;
    try { n = fs.readSync(0, b, 0, b.length, null); } catch (e) { if (e.code === 'EAGAIN') { sleep(50); continue; } n = 0; }
    if (!n) { const l = typed; typed = ''; return l ? l : null; }
    typed += b.toString('utf8', 0, n);
  }
}
function agree(text) { say(''); say(text); const a = readLine(); return a !== null && !/^\s*(n|no)\s*$/i.test(a); }
class Refused extends Error {}
const refuse = m => { throw new Refused(m); };

// ---------------------------------------------------------------- Codex's sign-in and limits (AS13)
function codexStatus(codex) {
  const parse = t => { try { return JSON.parse(String(t).trim().split('\n').pop()); } catch (e) { return null; } };
  if (env.LAUNCHPAD_TEST_CODEX_STATUS) return parse(env.LAUNCHPAD_TEST_CODEX_STATUS);
  const r = cp.spawnSync(process.execPath, [__filename, 'codex-status'], { input: JSON.stringify(codex), encoding: 'utf8', windowsHide: true, timeout: STATUS_MS });
  return r.status === 0 ? parse(r.stdout) : null;
}
function askCodexStatus() {
  const codex = JSON.parse(fs.readFileSync(0, 'utf8'));
  const p = codex.kind === 'npm' ? cp.spawn(process.execPath, [codex.codexJs, 'app-server'], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true })
    : cp.spawn(codex.exe, ['app-server'], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
  const send = o => p.stdin.write(JSON.stringify(o) + '\n'), out = {};
  let buf = '';
  const done = () => { process.stdout.write(JSON.stringify({ signedIn: out.signedIn !== false, atLimit: !!out.atLimit, resetsAt: out.resetsAt || 0 }) + '\n'); p.stdin.end(); setTimeout(() => process.exit(0), 200); };
  p.on('error', () => process.exit(1)); p.on('exit', () => process.exit(1));
  p.stdout.on('data', d => {
    buf += d;
    for (let i; (i = buf.indexOf('\n')) >= 0;) {
      let o = null; try { o = JSON.parse(buf.slice(0, i)); } catch (e) { /* not ours */ } buf = buf.slice(i + 1);
      if (!o) continue;
      if (o.id === 1) { send({ method: 'initialized' }); send({ id: 2, method: 'account/read', params: {} }); }
      if (o.id === 2) { if (o.result && !o.result.account && o.result.requiresOpenaiAuth !== false) { out.signedIn = false; return done(); } send({ id: 3, method: 'account/rateLimits/read' }); }
      if (o.id === 3) {
        const r = o.result || {}, l = r.rateLimits || {}, full = [l.primary, l.secondary].filter(w => w && w.usedPercent >= 100);
        out.atLimit = r.ordinaryUsageAllowed === false || !!l.rateLimitReachedType || full.length > 0;
        out.resetsAt = Math.max(0, ...(full.length ? full : [l.primary]).map(w => (w && w.resetsAt) || 0));
        return done();
      }
    }
  });
  send({ id: 1, method: 'initialize', params: { clientInfo: { name: 'launchpad', title: 'Launchpad', version: '1' } } });
}

// ---------------------------------------------------------------- Launchpad's other helpers (AS14)
function switchedFile(folder) { return path.join(lpDir(), 'switched-' + require('./keep-awake.js').hashCwd(folder) + '.txt'); }
// Claude was ended without its own SessionEnd (STEP0, S3): the keep-awake request and the tab's waiting number are told.
function claudeIsGone(session, folder) {
  for (const f of ['keep-awake.js', 'waiting-order.js']) {
    const p = path.join(__dirname, f);
    if (!isFile(p)) continue;
    try {
      const c = cp.spawn(process.execPath, [p, 'hook'], { cwd: path.dirname(process.execPath), detached: true, stdio: ['pipe', 'ignore', 'ignore'], windowsHide: true });
      c.on('error', () => {}); c.stdin.on('error', () => {});
      c.stdin.end(JSON.stringify({ hook_event_name: 'SessionEnd', session_id: session, cwd: folder, reason: 'other' }));
      c.unref();
    } catch (e) { /* they end their requests by themselves later */ }
  }
}

// Config switches Launchpad's picker writes: KEEP_AWAKE (on unless false), SWITCH_AT_LIMIT (off unless true).
function setting(name) {
  try { const m = new RegExp('^[ \\t]*' + name + '[ \\t]*=(.*)$', 'm').exec(fs.readFileSync(path.join(lpDir(), 'config.txt'), 'utf8')); return m ? m[1].trim().toLowerCase() : ''; } catch (e) { return ''; }
}
// Started from Node's own folder: a program that runs in the project folder would keep it from being renamed or deleted.
function helper(...args) { cp.spawn(process.execPath, [__filename, ...args], { cwd: path.dirname(process.execPath), detached: true, stdio: 'ignore', windowsHide: true }).unref(); }
// AS27: Codex has no hooks of its own that say it works, but it writes its conversation file all the time.
function awake(tab) {
  if (!/^\d{4,40}$/.test(tab || '')) return 0;
  const ka = require('./keep-awake.js'), step = Number(env.LAUNCHPAD_TEST_AWAKE_MS) || 60000, session = 'codex-' + tab, mark = tabFile('codex', tab), started = Date.now();
  const ask = on => ka.handle({ hook_event_name: on ? 'UserPromptSubmit' : 'Stop', session_id: session }, { launchpadDir: lpDir() });
  for (let quiet = 0; isFile(mark) && Date.now() - started < 24 * 3600 * 1000 && quiet < 60; sleep(step)) {
    const c = loadConv(fs.readFileSync(mark, 'utf8').trim()), f = c && codexOf(c);
    let last = started; try { if (f) last = Math.max(last, fs.statSync(f).mtimeMs); } catch (e) { /* not there yet */ }
    const busy = Date.now() - last < 15 * 60000;
    quiet = busy ? 0 : quiet + 1;
    ask(busy);
  }
  ask(false);
  return 0;
}

// ---------------------------------------------------------------- to Codex
// The checks and the handoff, for the launcher (begin codex) and for the picker's "Carry on from Claude".
// claude: { session, file }. Returns { conv, sessionId, handoff }. Throws Refused with the sentence for the person.
function toCodex(claude, folder, auto) {
  const data = readClaude(claude.file);
  if (!data || !data.events.length) refuse('There is no saved Claude conversation here yet, so there is nothing to carry on.');
  const wait = Number(env.LAUNCHPAD_TEST_WAIT_MS) || 15000, until = Date.now() + wait, mine = () => running(s => s.sessionId === claude.session);
  while (mine().length) { if (Date.now() > until) refuse('Claude is still running with this conversation. End it first (type /exit there), then try again.'); sleep(300); }
  const codex = codexTools().resolveCodex(env);
  if (codex.missing) refuse('Codex was not found on this PC. Run the Launchpad installer again and choose Codex.');
  if (othersIn(folder, claude.session).length && (auto ||
    !agree('Another Claude Code tab is open in the same folder. Two agents that change the same files can overwrite each other.\nPress Enter to carry on in Codex anyway, or type n to stop.'))) refuse('Another Claude Code tab is open in the same folder, so Codex was not started.');
  const told = path.join(root(), 'told.txt');
  if (!isFile(told)) {
    if (!auto && !agree('To carry on, Codex gets a summary of this conversation. It is sent to OpenAI and uses your ChatGPT plan.\nKeys and passwords Launchpad recognizes are taken out first.\nPress Enter to carry on in Codex, or type n to stay with Claude.')) refuse('Codex was not started.');
    write(told, new Date().toISOString() + '\n');
  }
  const st = codexStatus(codex);
  if (st && st.signedIn === false) refuse('Codex is not signed in. Type codex login in a command prompt, sign in, then try again.');
  if (st && st.atLimit) refuse('Codex is at its own usage limit' + (st.resetsAt ? ' until ' + when(st.resetsAt) : '') + '.');

  const conv = findConv('claude', claude.session) || newConv(folder);
  conv.claude = { session: claude.session, file: claude.file };
  // With no Codex conversation to go back to, Codex is told everything (AS4, AS7).
  const known = conv.n > 0 || conv.codex.session ? codexOf(conv) : null, first = !known;
  const news = first ? data : readClaude(claude.file, { sinceMs: conv.told.codex });
  const note = news && news.events.length ? writeHandoff(conv, 'claude', 'codex', news, first) : null;
  conv.told.codex = data.lastMs;
  if (first) conv.told.claude = 0;
  conv.active = 'codex';
  saveConv(conv);
  journal(conv, 'claude', 'codex', 'ok', note && note.file);
  try { write(switchedFile(folder), new Date().toISOString() + '\n'); } catch (e) { /* auto-continue only types into a waiting Claude */ }
  return { conv, sessionId: known ? conv.codex.session : null, handoff: note && note.file };
}
const othersIn = (folder, session) => running(s => s.sessionId !== session && s.kind !== 'background' && samePath(s.cwd, folder));
function when(sec) { const t = new Date(sec * 1000), p = n => String(n).padStart(2, '0'); return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][t.getDay()] + ' ' + p(t.getHours()) + ':' + p(t.getMinutes()); }

function beginCodex() {
  const inside = isFile(tabFile('request')), tab = readJson(tabFile('json')) || {};
  const auto = inside && /^auto/.test(fs.readFileSync(tabFile('request'), 'utf8'));
  drop(tabFile('request')); drop(tabFile('next')); drop(tabFile('limit'));
  if (inside && process.stdout.isTTY) process.stdout.write(CLEAN);
  try {
    if (!tab.session || !tab.transcript) refuse('There is no saved Claude conversation in this tab yet, so there is nothing to carry on.');
    const folder = tab.cwd || process.cwd(), s = toCodex({ session: tab.session, file: tab.transcript }, folder, auto);
    const id = codexTools().createLaunch({ agent: 'codex', workdir: codexTools().workFolder(folder), conv: 'session', sessionId: s.sessionId, handoff: s.handoff, model: null, customFlags: '', startup: [] }, env);
    write(tabFile('json'), JSON.stringify(Object.assign(tab, { conversation: s.conv.id, launch: id })) + '\n');
    write(tabFile('next'), id + '\n');
    claudeIsGone(tab.session, folder);
    write(tabFile('codex'), s.conv.id + '\n');
    if (setting('KEEP_AWAKE') !== 'false' && (!env.LAUNCHPAD_TEST_CODEX_STATUS || env.LAUNCHPAD_TEST_AWAKE_MS)) helper('awake', tabId());
    if (auto) { say(''); say('  Claude Code reached its usage limit.'); }
    say(''); say('  Claude Code → Codex: Codex carries on with this conversation, in this tab.'); say('');
    return 0;
  } catch (e) {
    say(''); say('  ' + (e instanceof Refused ? e.message : 'Launchpad could not hand this conversation to Codex.')); say('');
    if (!inside || !tab.session) return 1;
    write(tabFile('next'), tab.session + '\n');
    return 3;
  }
}
// Used by configure-codex.js for a launch with conv "claude" (the picker's "Carry on from Claude").
// tools: its own { paths, resolveCodex }. Returns { sessionId, handoff, notice }.
function fromPicker(folder, tools) {
  given = tools || null;
  try {
    const c = newestClaudeIn(folder);
    if (!c) return { sessionId: null, handoff: null, notice: 'There is no Claude conversation in this folder, so Codex starts fresh.' };
    const s = toCodex(c, folder);
    return { sessionId: s.sessionId, handoff: s.handoff, notice: 'Claude Code → Codex: Codex carries on with this folder\'s last Claude conversation.' };
  } catch (e) {
    return { sessionId: null, handoff: null, refused: true, notice: e instanceof Refused ? e.message : 'Launchpad could not hand the conversation to Codex.' };
  }
}
function endedCodex() {
  drop(tabFile('codex'));
  const tab = readJson(tabFile('json')), c = tab && tab.conversation && loadConv(tab.conversation);
  if (!c || !codexOf(c)) return 0;
  saveConv(c);
  // "codex" typed again in this tab goes back to this conversation (Interfaces, --relaunch).
  const f = path.join(codexTools().paths(env).launches, cleanId(tab.launch), 'launch.json'), l = tab.launch && readJson(f);
  if (l) write(f, JSON.stringify(Object.assign(l, { sessionId: c.codex.session }), null, 2) + '\n');
  return 0;
}

// ---------------------------------------------------------------- back to Claude
function beginClaude() {
  const tab = readJson(tabFile('json')) || {}, folder = tab.cwd || process.cwd();
  drop(tabFile('next')); drop(tabFile('new')); drop(tabFile('news'));
  try {
    let c = tab.conversation ? loadConv(tab.conversation) : null;
    if (!c) {
      const x = newestCodexIn(folder);
      if (!x) refuse('There is no saved Codex conversation in this folder yet, so there is nothing to carry on.');
      c = recordOfCodex(x) || newConv(folder);
      c.codex = { session: x.id, file: x.file };
    }
    if (running(s => s.kind !== 'background' && (samePath(s.cwd, folder) || s.sessionId === c.claude.session)).length &&
      !agree('Another Claude Code tab is open in the same folder. Two agents that change the same files can overwrite each other.\nPress Enter to go on anyway, or type n to stop.')) refuse('Claude was not started.');
    saveConv(c);
    const known = c.claude.session && isFile(c.claude.file);
    if (!known) write(tabFile('new'), c.id + '\n');
    write(tabFile('json'), JSON.stringify(Object.assign(tab, { cwd: folder, conversation: c.id })) + '\n');
    write(tabFile('next'), (known ? c.claude.session : '') + '\n');
    const done = codexOf(c) && readCodex(c.codex.file, { sinceMs: c.told.claude }), news = !!(done && done.events.length);
    if (news) write(tabFile('news'), '1\n');   // the launcher then has Claude say where things stand
    say(''); say('  Codex → Claude Code: Claude carries on ' + (known ? 'in its own conversation' : 'in a new conversation') + (news ? ' and is told what Codex did.' : '.')); say('');
    return 0;
  } catch (e) {
    say(''); say('  ' + (e instanceof Refused ? e.message : 'Launchpad could not hand this conversation to Claude.')); say('');
    return 1;
  }
}

// ---------------------------------------------------------------- Claude Code's hooks (AS1, AS15, AS18)
function onStart(ev) {
  const session = cleanId(ev.session_id), tab = tabId();
  if (!session) return;
  let c = null;
  if (fs.existsSync(lpDir())) {
    if (ev.cwd) try { drop(switchedFile(ev.cwd)); } catch (e) { /* none */ }
    if (tab) {
      const fresh = isFile(tabFile('new')) ? fs.readFileSync(tabFile('new'), 'utf8').trim() : '';
      if (fresh) { drop(tabFile('new')); c = loadConv(fresh); if (c) c.claude = { session, file: ev.transcript_path || null }; }
      drop(tabFile('limit'));
      const old = readJson(tabFile('json')) || {};
      write(tabFile('json'), JSON.stringify({ session, transcript: ev.transcript_path || null, cwd: ev.cwd || process.cwd(), conversation: c ? c.id : old.session === session ? old.conversation : undefined }) + '\n');
    }
  }
  c = c || findConv('claude', session);
  if (!c) return;
  const file = codexOf(c), first = !c.told.claude && !c.told.codex;
  const data = file ? readCodex(file, { sinceMs: c.told.claude }) : null;
  let note = null;
  if (data && data.events.length) { note = writeHandoff(c, 'codex', 'claude', data, first); c.told.claude = data.lastMs; journal(c, 'codex', 'claude', 'ok', note.file); }
  if (first) c.told.codex = 1;                    // a new Claude conversation: all of it will be new to Codex, nothing before it is
  c.active = 'claude';
  saveConv(c);
  if (note) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: note.text } }));
}
function onPrompt(ev) {
  const session = cleanId(ev.session_id), tab = tabId();
  if (tab) drop(tabFile('limit'));
  if (!tab || !session || typeof ev.prompt !== 'string' || !PHRASE.test(ev.prompt)) return 0;
  const me = running(s => s.sessionId === session)[0];
  if (!me) { process.stderr.write('To carry on in Codex: type /exit, then type codex.'); return 2; }
  write(tabFile('request'), 'codex\n');
  if (ev.transcript_path) { const old = readJson(tabFile('json')) || {}; write(tabFile('json'), JSON.stringify(Object.assign(old, { session, transcript: ev.transcript_path, cwd: ev.cwd || old.cwd })) + '\n'); }
  helper('end-claude', String(me.pid), session, tab);
  process.stderr.write('Codex carries on in this tab in a moment.');
  return 2;
}
// AS22-AS26. Only notes and a background helper here: Claude Code doesn't wait for this event's answer.
function onLimit(ev) {
  const session = cleanId(ev.session_id), tab = tabId(), text = String(ev.last_assistant_message || '');
  if (!tab || !session || ev.agent_id || ev.error !== 'rate_limit' || !OWN_LIMIT.test(text) || /not your usage limit/i.test(text)) return;
  const me = setting('SWITCH_AT_LIMIT') === 'true' ? running(s => s.sessionId === session)[0] : null;
  // The same limit is told by its reset time; without one, by its whole sentence (AS25).
  const key = ((/resets?\b[^\n]*/i.exec(text) || [text])[0]).trim().slice(0, 200), file = path.join(root(), 'auto.json'), all = readJson(file) || {}, before = all[session];
  if (!me || (before && before.key === key && Date.now() - before.at < 8 * 24 * 3600 * 1000)) { write(tabFile('limit'), '1\n'); return; }
  const j = readJson(tabFile('json')) || {};
  write(tabFile('json'), JSON.stringify(Object.assign(j, { session, transcript: ev.transcript_path || j.transcript, cwd: ev.cwd || j.cwd, limit: key })) + '\n');
  helper('auto', String(me.pid), session, tab);
}
// AS24: everything a switch needs is checked while Claude is still open; if something is missing, Claude is left alone and
// goes on by itself after its reset.
function autoSwitch(pid, session, tab) {
  const j = readJson(tabFile('json', tab)) || {}, folder = j.cwd || process.cwd();
  let ready = false;
  try {
    const data = j.transcript && readClaude(j.transcript), codex = codexTools().resolveCodex(env), st = codex.missing ? null : codexStatus(codex);
    ready = !!(data && data.events.length) && !codex.missing && !!st && st.signedIn !== false && !st.atLimit && !othersIn(folder, session).length;
  } catch (e) { ready = false; }
  if (!ready) { write(tabFile('limit', tab), '1\n'); return 0; }
  const file = path.join(root(), 'auto.json'), all = readJson(file) || {};
  for (const k of Object.keys(all)) if (Date.now() - all[k].at > 30 * 24 * 3600 * 1000) delete all[k];
  all[session] = { key: j.limit, at: Date.now() };
  write(file, JSON.stringify(all) + '\n');
  write(tabFile('request', tab), 'auto\n');
  return endClaude(pid, session, tab);
}
function endClaude(pid, session, tab) {
  sleep(700);                                     // Claude shows the hook's line and saves the conversation first
  const me = running(s => s.sessionId === session && String(s.pid) === String(pid))[0];
  try { if (!me) throw new Error('gone'); process.kill(me.pid); } catch (e) { if (me) drop(tabFile('request', tab)); }
  return 0;
}
function hook() {
  let ev = null;
  try { ev = JSON.parse(fs.readFileSync(0, 'utf8')); } catch (e) { return 0; }
  if (!ev || typeof ev !== 'object') return 0;
  try {
    if (ev.hook_event_name === 'SessionStart') onStart(ev);
    if (ev.hook_event_name === 'UserPromptSubmit') return onPrompt(ev);
    if (ev.hook_event_name === 'StopFailure') onLimit(ev);
  } catch (e) { /* AS18: a turn never fails because of this */ }
  return 0;
}

// Tabs closed more than 30 days ago leave small files; the conversations themselves stay.
function tidyTabs() {
  const dir = path.join(root(), 'tabs');
  for (const n of list(dir)) try { const f = path.join(dir, n); if (Date.now() - fs.statSync(f).mtimeMs > 30 * 24 * 3600 * 1000) fs.unlinkSync(f); } catch (e) { /* next time */ }
}

function main(argv) {
  const [mode, a, b, c] = argv;
  if (mode === 'hook') return hook();
  if (mode === 'end-claude') return endClaude(a, b, c);
  if (mode === 'auto') return autoSwitch(a, b, c);
  if (mode === 'awake') return awake(a);
  if (mode === 'codex-status') { askCodexStatus(); return undefined; }
  if (mode === 'tab') { tidyTabs(); process.stdout.write(BigInt('0x' + crypto.randomBytes(12).toString('hex')).toString().padStart(12, '1') + '\n'); return 0; }
  if (!tabId()) return 1;
  if (mode === 'begin' && a === 'codex') return beginCodex();
  if (mode === 'begin' && a === 'claude') return beginClaude();
  if (mode === 'ended' && a === 'codex') { try { return endedCodex(); } catch (e) { return 0; } }
  process.stderr.write('usage: node agent-switch.js hook | begin codex|claude | ended codex\n');
  return 2;
}

if (require.main === module) { const code = main(process.argv.slice(2)); if (code !== undefined) process.exitCode = code; }
module.exports = { fromPicker, redact, handoff, LIMIT, MARK };
