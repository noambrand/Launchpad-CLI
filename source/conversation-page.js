#!/usr/bin/env node
// conversation-page.js <folder> - shows a folder's newest Claude Code conversation as a web page.
//
// Claude Code keeps each conversation as a .jsonl file under <config>/projects/<folder name with every
// character other than A-Z a-z 0-9 replaced by "-">. This script finds the newest one whose lines name the
// folder as their "cwd", turns the person's messages and Claude's replies into one self-contained HTML page
// (each paragraph dir="auto", so the browser lays out Hebrew and Arabic right to left), writes it to
// Launchpad's own folder and opens it in the default browser. Nothing leaves the computer.
// Requirements: docs/REQUIREMENTS-conversation-page.md (CP1-CP8). No dependencies; Node 18 or later.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');

const CHUNK = 2 * 1024 * 1024;       // CP5: a conversation is read from its end in 2 MiB pieces...
const MAX_READ = 16 * 1024 * 1024;   // ...and never more than 16 MiB of it
const MAX_MESSAGES = 300;            // CP5: show at most the last 300 messages
const MAX_CANDIDATES = 10;           // CP2: files tried, newest first, when the newest has no reply from Claude
const KEEP_DAYS = 7;                 // CP6: pages older than this are deleted
const PROBE_BYTES = 64 * 1024;       // how much of a file is read to learn its folder (cwd)

// ---------- where things are ----------

function configDir(env) { return env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'); }

function stateDir(env, platform) {
  if (platform === 'win32') return path.join(env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'LaunchpadAI');
  return path.join(os.homedir(), 'Library', 'Application Support', 'ClaudeCode-Launchpad');
}

function outputDir(env, platform) { return path.join(stateDir(env, platform), 'conversation-pages'); }

// Claude Code's name for a folder's projects folder.
function encodeCwd(folder) { return String(folder).replace(/[^A-Za-z0-9]/g, '-'); }

// A folder as compared: absolute, no trailing separator (except a drive or filesystem root),
// and on Windows without regard to letter case.
function normFolder(folder, platform) {
  let f = String(folder).trim().replace(/^"+|"+$/g, '');
  if (/^[A-Za-z]:$/.test(f)) f += '\\';
  f = (platform === 'win32' ? path.win32 : path.posix).resolve(f);
  const root = (platform === 'win32' ? path.win32 : path.posix).parse(f).root;
  while (f.length > root.length && /[\\/]$/.test(f)) f = f.slice(0, -1);
  return f;
}
function sameFolder(a, b, platform) {
  if (a == null || b == null) return false;
  const x = normFolder(a, platform), y = normFolder(b, platform);
  return platform === 'win32' ? x.toLowerCase() === y.toLowerCase() : x === y;
}

// ---------- finding the conversation ----------

function readSlice(file, start, length) {
  const fd = fs.openSync(file, 'r');
  try {
    const buf = Buffer.alloc(length);
    const n = fs.readSync(fd, buf, 0, length, start);
    return buf.slice(0, n);
  } finally { fs.closeSync(fd); }
}

// The first "cwd" named in a piece of a .jsonl file, or null. Only whole lines are parsed.
function cwdIn(text) {
  for (const line of text.split('\n')) {
    if (line.indexOf('"cwd"') < 0) continue;
    try { const j = JSON.parse(line); if (typeof j.cwd === 'string') return j.cwd; } catch (e) { /* a cut line */ }
  }
  return null;
}

// The folder a conversation file belongs to: looked up in its first 64 KB, then in its last 64 KB.
function fileCwd(file) {
  try {
    const size = fs.statSync(file).size;
    const head = cwdIn(readSlice(file, 0, Math.min(size, PROBE_BYTES)).toString('utf8'));
    if (head || size <= PROBE_BYTES) return head;
    return cwdIn(readSlice(file, size - PROBE_BYTES, PROBE_BYTES).toString('utf8'));
  } catch (e) { return null; }
}

function jsonlFiles(dir) {
  let names = [];
  try { names = fs.readdirSync(dir); } catch (e) { return []; }
  const out = [];
  for (const n of names) {
    if (!n.endsWith('.jsonl')) continue;
    const f = path.join(dir, n);
    try { const st = fs.statSync(f); if (st.isFile()) out.push({ file: f, mtime: st.mtimeMs }); } catch (e) { /* gone */ }
  }
  return out;
}

const newestFirst = list => list.sort((a, b) => b.mtime - a.mtime);

// CP2: this folder's conversation files, newest first: those of the folder's own projects folder whose cwd is
// this folder; when there are none, such files from any projects folder.
function transcriptsOf(folder, env, platform) {
  const projects = path.join(configDir(env), 'projects');
  const own = path.join(projects, encodeCwd(normFolder(folder, platform)));
  const mine = list => newestFirst(list).filter(c => sameFolder(fileCwd(c.file), folder, platform)).map(c => c.file);
  const found = mine(jsonlFiles(own));
  if (found.length) return found;
  let all = [];
  let dirs = [];
  try { dirs = fs.readdirSync(projects); } catch (e) { return []; }
  for (const d of dirs) {
    const full = path.join(projects, d);
    if (full !== own) all = all.concat(jsonlFiles(full));
  }
  return mine(all);
}

// CP5: whole lines from the end of a file, read backwards in 2 MiB pieces until enough messages are found,
// the start of the file is reached, or 16 MiB has been read. complete = the whole file was read.
function readBackwards(file) {
  const size = fs.statSync(file).size;
  const pieces = [];
  let end = size, carry = Buffer.alloc(0), read = 0, found = 0;
  while (end > 0 && read < MAX_READ) {
    const start = Math.max(0, end - CHUNK);
    let data = Buffer.concat([readSlice(file, start, end - start), carry]);
    read += end - start;
    end = start;
    if (start > 0) {
      const nl = data.indexOf(0x0a);
      if (nl < 0) { carry = data; continue; }   // one line longer than a piece: keep reading
      carry = data.slice(0, nl);
      data = data.slice(nl + 1);
    } else carry = Buffer.alloc(0);
    const text = data.toString('utf8');
    pieces.unshift(text);
    found += parseMessages(text).messages.length;
    if (found > MAX_MESSAGES) break;
  }
  return { text: pieces.join('\n'), complete: end === 0 && carry.length === 0 };
}

// The conversation to show: the newest of the folder's files in which Claude replied (CP2).
function findConversation(folder, env, platform) {
  for (const file of transcriptsOf(folder, env, platform).slice(0, MAX_CANDIDATES)) {
    const r = readBackwards(file);
    const parsed = parseMessages(r.text);
    if (parsed.messages.some(m => m.role === 'claude')) return { file, parsed, complete: r.complete };
  }
  return null;
}

// ---------- reading the conversation ----------

// What the person wrote. Pictures and tool results are not text, so they give nothing.
function userText(content) {
  if (typeof content === 'string') {
    // Typed slash commands and their output are not part of the conversation (CP3).
    if (/^\s*<(local-command-[a-z]+|command-name|command-message|command-args)>/.test(content)) return '';
    return content;
  }
  if (Array.isArray(content)) return content.filter(p => p && p.type === 'text' && typeof p.text === 'string').map(p => p.text).join('\n\n');
  return '';
}

// CP3: the person's messages and Claude's replies, in order. Reply parts that share a message id form one reply.
function parseMessages(text) {
  let title = '';
  const messages = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let j;
    try { j = JSON.parse(line); } catch (e) { continue; }
    if (!j || typeof j !== 'object') continue;
    if (j.type === 'ai-title' && typeof j.aiTitle === 'string') { title = j.aiTitle; continue; }
    if (j.isSidechain || j.isMeta) continue;
    const msg = j.message || {};
    if (j.type === 'user') {
      const t = userText(msg.content);
      if (t.trim()) messages.push({ role: 'user', parts: [{ kind: 'text', text: t }] });
      continue;
    }
    if (j.type === 'assistant') {
      const parts = [];
      for (const p of Array.isArray(msg.content) ? msg.content : []) {
        if (!p) continue;
        if (p.type === 'text' && typeof p.text === 'string' && p.text.trim()) parts.push({ kind: 'text', text: p.text });
        else if (p.type === 'tool_use') parts.push({ kind: 'tool', name: String(p.name || 'tool'), input: p.input });
      }
      if (!parts.length) continue;
      const last = messages[messages.length - 1];
      if (last && last.role === 'claude' && msg.id && last.id === msg.id) last.parts = last.parts.concat(parts);
      else messages.push({ role: 'claude', id: msg.id || null, parts });
    }
  }
  return { title, messages };
}

// ---------- the page ----------

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Inline markdown on already-escaped text: `code` and **bold**. Code is kept apart so nothing inside it changes.
function inline(raw) {
  const codes = [];
  let s = escapeHtml(raw).replace(/`([^`\n]+)`/g, (m, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  return s.replace(/\u0000(\d+)\u0000/g, (m, i) => '<code dir="ltr">' + codes[Number(i)] + '</code>');
}

const LIST_ITEM = /^\s*([-*+]|\d+[.)])\s+(.*)$/;

// "rtl" or "ltr" by the first letter that has a direction. A list or a table needs it set on itself: the
// browser's dir="auto" skips children that carry their own dir, which every item and cell here does.
function blockDir(text) {
  const m = String(text).match(/[A-Za-zÀ-ʯͰ-ԯ]|[֐-ࣿיִ-﷿ﹰ-﻿]/);
  return m && /[֐-ࣿיִ-﷿ﹰ-﻿]/.test(m[0]) ? 'rtl' : 'ltr';
}
const isTableRow = l => /^\s*\|.*\|\s*$/.test(l);
const isTableRule = l => /^\s*\|?(\s*:?-{2,}:?\s*\|)+\s*:?-*:?\s*\|?\s*$/.test(l);

// Claude's markdown, enough of it for reading: paragraphs, lists, headings, fenced code and tables.
function renderMarkdown(text) {
  const lines = String(text).replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let para = [];
  const flush = () => { if (para.length) { out.push('<p dir="auto">' + para.map(inline).join('<br>') + '</p>'); para = []; } };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*```/.test(line)) {
      flush();
      const code = [];
      for (i++; i < lines.length && !/^\s*```/.test(lines[i]); i++) code.push(lines[i]);
      out.push('<pre dir="ltr"><code>' + escapeHtml(code.join('\n')) + '</code></pre>');
      continue;
    }
    if (isTableRow(line)) {
      flush();
      const rows = [];
      for (; i < lines.length && isTableRow(lines[i]); i++) if (!isTableRule(lines[i])) rows.push(lines[i]);
      i--;
      const cells = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      out.push('<table dir="' + blockDir(rows.join(' ')) + '">' + rows.map((r, n) => '<tr>' + cells(r).map(c => (n === 0 ? '<th dir="auto">' : '<td dir="auto">') + inline(c) + (n === 0 ? '</th>' : '</td>')).join('') + '</tr>').join('') + '</table>');
      continue;
    }
    const li = line.match(LIST_ITEM);
    if (li) {
      flush();
      const ordered = /\d/.test(li[1]);
      const items = [];
      for (; i < lines.length; i++) {
        const m = lines[i].match(LIST_ITEM);
        if (!m || /\d/.test(m[1]) !== ordered) break;
        items.push('<li dir="auto">' + inline(m[2]) + '</li>');
      }
      i--;
      // The list's numbers and bullets sit on the side its first item reads from.
      const d = blockDir(li[2]);
      out.push((ordered ? '<ol dir="' + d + '">' : '<ul dir="' + d + '">') + items.join('') + (ordered ? '</ol>' : '</ul>'));
      continue;
    }
    const h = line.match(/^\s*#{1,6}\s+(.*)$/);
    if (h) { flush(); out.push('<h3 dir="auto">' + inline(h[1]) + '</h3>'); continue; }
    if (!line.trim()) { flush(); continue; }
    para.push(line);
  }
  flush();
  return out.join('\n');
}

// The person's own words: paragraphs only, no markdown.
function renderPlain(text) {
  return String(text).replace(/\r\n/g, '\n').split(/\n\s*\n/).filter(p => p.trim())
    .map(p => '<p dir="auto">' + p.split('\n').map(escapeHtml).join('<br>') + '</p>').join('\n');
}

// A tool Claude used: one collapsed line, its input inside (CP3).
function renderTool(part) {
  const lines = [];
  const input = part.input && typeof part.input === 'object' ? part.input : {};
  for (const k of Object.keys(input).slice(0, 6)) {
    let v = input[k];
    if (typeof v !== 'string') v = JSON.stringify(v);
    if (v && v.length > 300) v = v.slice(0, 300) + '…';
    lines.push(k + ': ' + v);
  }
  return '<details class="tool"><summary dir="ltr">Used ' + escapeHtml(part.name) + '</summary>' +
    (lines.length ? '<pre dir="ltr">' + escapeHtml(lines.join('\n')) + '</pre>' : '') + '</details>';
}

function renderMessage(m) {
  const body = m.parts.map(p => (p.kind === 'tool' ? renderTool(p) : m.role === 'user' ? renderPlain(p.text) : renderMarkdown(p.text))).join('\n');
  const who = m.role === 'user' ? 'You' : 'Claude';
  return '<section class="msg ' + m.role + '"><div class="who">' + who + '</div>' + body + '</section>';
}

const STYLE = [
  ':root{color-scheme:light}',
  'body{margin:0;background:#f3f6fa;color:#1d2733;font:17px/1.6 "Segoe UI",system-ui,-apple-system,Arial,sans-serif}',
  'header,main,footer,.note{max-width:860px;margin:0 auto;padding:0 20px}',
  'header{padding-top:28px}',
  'h1{font-size:1.5rem;margin:0 0 4px}',
  '.meta{color:#5b6b7c;margin:0 0 20px;font-size:.95rem;word-break:break-all;text-align:start}',
  'header h1{text-align:start}',
  '.note{color:#7a4b00;background:#fff4de;border-radius:8px;padding:10px 20px;margin-bottom:16px}',
  '.msg{background:#fff;border:1px solid #d9e2ec;border-radius:12px;padding:12px 18px;margin:0 0 14px}',
  '.msg.user{background:#e7f1ff;border-color:#b9d4f5}',
  '.who{font-weight:600;font-size:.9rem;color:#5b6b7c;margin-bottom:4px}',
  'p,li,h3{text-align:start}',
  'p{margin:.4em 0}',
  'h3{font-size:1.1rem;margin:.8em 0 .3em}',
  'pre{background:#f6f8fa;border:1px solid #e1e6eb;border-radius:8px;padding:10px 12px;overflow-x:auto;font:14px/1.5 Consolas,Menlo,monospace;text-align:left;white-space:pre-wrap;word-break:break-word}',
  'code{font-family:Consolas,Menlo,monospace;font-size:.92em;background:#f0f3f6;border-radius:4px;padding:0 3px}',
  'pre code{background:none;padding:0}',
  'table{border-collapse:collapse;margin:.6em 0;display:block;overflow-x:auto}',
  'th,td{border:1px solid #d9e2ec;padding:4px 10px}',
  'details.tool{color:#5b6b7c;font-size:.9rem;margin:.3em 0}',
  'details.tool summary{cursor:pointer}',
  'footer{color:#7b8794;font-size:.85rem;padding-bottom:28px}',
  '@media print{body{background:#fff}details.tool{display:none}.msg{break-inside:avoid;border-color:#ccc}}',
].join('\n');

function renderPage(info) {
  const head = '<!doctype html>\n<html>\n<head>\n<meta charset="utf-8">\n' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '<title>' + escapeHtml((info.title ? info.title + ' - ' : '') + info.folderName) + '</title>\n<style>\n' + STYLE + '\n</style>\n</head>\n<body>\n';
  const header = '<header><h1 dir="auto">' + escapeHtml(info.title || info.folderName) + '</h1>' +
    // A path reads left to right, as Windows shows it, even with Hebrew folder names in it.
    '<p class="meta"><span dir="ltr">' + escapeHtml(info.folder) + '</span>' + (info.when ? '<br><bdi>' + escapeHtml(info.when) + '</bdi>' : '') + '</p></header>\n';
  let body;
  if (!info.messages) {
    body = '<main><section class="msg"><p dir="auto">No Claude Code conversation was found for this folder.</p>' +
      '<p dir="auto">Start Claude Code in this folder from Launchpad, talk to it, and click Read last conversation again.</p></section></main>\n';
  } else {
    const note = info.omitted ? 'The ' + info.omitted + ' earlier messages are not shown. This page shows the last ' + info.messages.length + '.'
      : info.partial ? 'Earlier messages of this conversation are not shown. This page shows the last ' + info.messages.length + '.' : '';
    body = (note ? '<p class="note">' + note + '</p>\n' : '') +
      '<main>\n' + info.messages.map(renderMessage).join('\n') + '\n</main>\n';
  }
  const footer = '<footer>Made by ClaudeCode Launchpad from Claude Code\'s own conversation file. It stays on this computer.</footer>\n';
  return head + header + body + footer + '</body>\n</html>\n';
}

// ---------- writing and opening ----------

function prune(dir) {
  const limit = Date.now() - KEEP_DAYS * 24 * 3600 * 1000;
  let names = [];
  try { names = fs.readdirSync(dir); } catch (e) { return; }
  for (const n of names) {
    if (!/^conversation-.*\.html$/.test(n)) continue;
    const f = path.join(dir, n);
    try { if (fs.statSync(f).mtimeMs < limit) fs.unlinkSync(f); } catch (e) { /* in use or gone */ }
  }
}

// CP8: one program, the file as one argument; never a shell.
function openCommand(file, platform) {
  return platform === 'win32' ? ['explorer.exe', [file]] : ['open', [file]];
}

function openFile(file, env, platform) {
  if (env.LAUNCHPAD_NO_OPEN === '1') return;
  const [cmd, args] = openCommand(file, platform);
  try { cp.spawn(cmd, args, { detached: true, stdio: 'ignore' }).unref(); } catch (e) { /* nothing to show it in */ }
}

function makePage(folderArg, env, platform) {
  const folder = normFolder(folderArg, platform);
  const folderName = (platform === 'win32' ? path.win32 : path.posix).basename(folder) || folder;
  const conv = findConversation(folder, env, platform);
  const info = { folder, folderName, title: '', messages: null, omitted: 0, partial: false, when: '' };
  let id = 'none';
  if (conv) {
    const all = conv.parsed.messages;
    info.title = conv.parsed.title;
    info.messages = all.slice(-MAX_MESSAGES);
    // The number left out is known only when the whole file was read.
    if (conv.complete) info.omitted = all.length - info.messages.length;
    else info.partial = true;
    info.when = new Date(fs.statSync(conv.file).mtimeMs).toLocaleString();
    id = path.basename(conv.file, '.jsonl').slice(0, 8).replace(/[^A-Za-z0-9-]/g, '') || 'conv';
  }
  const dir = outputDir(env, platform);
  fs.mkdirSync(dir, { recursive: true });
  prune(dir);
  const out = path.join(dir, 'conversation-' + id + '.html');
  fs.writeFileSync(out, renderPage(info), 'utf8');
  return out;
}

function main(argv, env, platform) {
  const arg = argv[0];
  if (!arg || !String(arg).trim()) {
    process.stderr.write('usage: node conversation-page.js <folder>\n');
    return 2;
  }
  const out = makePage(arg, env, platform);
  process.stdout.write(out + '\n');
  openFile(out, env, platform);
  return 0;
}

module.exports = { encodeCwd, normFolder, sameFolder, transcriptsOf, readBackwards, findConversation, parseMessages, renderMarkdown, renderPage, escapeHtml, outputDir, openCommand, makePage, main };

if (require.main === module) {
  let code = 1;
  try { code = main(process.argv.slice(2), process.env, process.platform); } catch (e) { code = 1; }
  process.exitCode = code;
}
