// conversation-read.js
// Reads the conversations Claude Code and Codex save on this PC and turns both into one list of events, so one agent can
// be told what the other did. Requirements: docs/REQUIREMENTS-agent-switch.md (Interfaces, AS5-AS7).
//
//   readClaude(file, { sinceMs })   ~/.claude/projects/<folder>/<conversation>.jsonl
//   readCodex(file, { sinceMs })    ~/.codex/sessions/<year>/<month>/<day>/rollout-<time>-<conversation>.jsonl
//
// Both return { agent, session, cwd, file, firstRequest, events, summary, truncated, lastMs, background }, or null when
// there is nothing to read. An event is { ms, kind } with kind user | reply (text), command (command, result, ok),
// decision (text: an answer to a question, or an approved plan), file (path) or error (error, text). background: commands started in the background and not known to have ended.
// Files can be over 100 MB, so only the beginning and the end are read (AS6); a line that isn't known is skipped, so a new
// version of an agent that adds lines changes nothing here. Never writes.
'use strict';
const fs = require('fs');

const HEAD = 2 * 1024 * 1024, TAIL = 24 * 1024 * 1024;
const MARK = /^\s*\[launchpad-handoff ([A-Za-z0-9-]+)-(\d+)\]/;
const OWN = /^Launchpad: Codex worked on this/;   // the message a switch back to Claude starts with (agent-switch.js)
const EDITS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);

// The file's lines as objects: all of them, or those of its first 2 MB and its last 24 MB.
function load(file) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const size = fs.fstatSync(fd).size;
    const part = (from, len) => { const b = Buffer.alloc(len); let got = 0; while (got < len) { const n = fs.readSync(fd, b, got, len - got, from + got); if (!n) break; got += n; } return b.toString('utf8', 0, got); };
    if (size <= HEAD + TAIL) return { head: [], tail: parse(part(0, size).split('\n')), truncated: false };
    const head = part(0, HEAD).split('\n'), tail = part(size - TAIL, TAIL).split('\n');
    head.pop(); tail.shift();                       // the lines cut in two
    return { head: parse(head), tail: parse(tail), truncated: true };
  } catch (e) { return null; } finally { if (fd !== undefined) try { fs.closeSync(fd); } catch (e) { /* closed */ } }
}
function parse(lines) {
  const out = [];
  for (const l of lines) {
    if (!l || l[0] !== '{' || l.startsWith('{"type":"api-request')) continue;
    try { const o = JSON.parse(l); if (o && typeof o === 'object') out.push(o); } catch (e) { /* half-written */ }
  }
  return out;
}
const msOf = o => { const t = Date.parse(o.timestamp || ''); return Number.isFinite(t) ? t : 0; };
const textOf = c => typeof c === 'string' ? c : Array.isArray(c) ? c.filter(b => b && typeof b.text === 'string' && /^(text|Text|input_text|output_text)$/.test(b.type || '')).map(b => b.text).join('\n') : '';
const clean = t => String(t || '').replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').replace(/<\/?pasted_content[^>]*>/g, '').trim();
const lastOf = list => list.reduce((m, o) => Math.max(m, msOf(o)), 0);

// ---------------------------------------------------------------- Claude Code
// What the person typed: not a tool result, an internal note, a summary, a slash command's output or a message of ours.
function claudeTyped(o) {
  if (o.type !== 'user' || o.isMeta || o.isSidechain || o.isCompactSummary || !o.message) return '';
  const t = clean(textOf(o.message.content));
  if (!t || MARK.test(t) || /^<(command-|local-command|bash-|task-notification|teammate-message)/.test(t) || /^\[Request interrupted/.test(t) || OWN.test(t)) return '';
  return t;
}
// What the person decided: the questions with their answers, or the plan with the file it was saved in.
function decided(tool, res) {
  if (tool === 'AskUserQuestion') return res.replace(/^Your questions have been answered:\s*/, '').replace(/\s*You can now continue with these answers in mind\.?\s*$/, '');
  const file = /saved to:\s*(.+)/.exec(res), i = res.search(/^#+ Approved Plan/m);
  return 'Approved plan' + (file ? ' (' + file[1].trim() + ')' : '') + ': ' + (i >= 0 ? res.slice(i).replace(/^.*\n/, '') : res);
}
function readClaude(file, opts) {
  const since = (opts && opts.sinceMs) || 0, got = load(file);
  if (!got || !(got.head.length + got.tail.length)) return null;
  const all = got.head.concat(got.tail), events = [], calls = new Map(), background = new Map();
  let summary = '', session = '', cwd = '', firstRequest = '';
  for (const o of all) { session = session || o.sessionId || ''; if (o.cwd && !cwd) cwd = o.cwd; if (!firstRequest) firstRequest = claudeTyped(o); if (session && cwd && firstRequest) break; }
  for (const o of got.tail) {
    const ms = msOf(o);
    // The end of a background command: Claude Code tells the model in a message, a queued one or an attachment.
    const note = (o.attachment && o.attachment.prompt) || o.content || (o.message && textOf(o.message.content));
    const over = typeof note === 'string' && /<task-id>([\w-]+)<\/task-id>[\s\S]*<status>(completed|failed|killed|stopped)/.exec(note);
    if (over) background.delete(over[1]);
    // A message the person sent while Claude was working.
    if (o.type === 'attachment' && o.attachment && o.attachment.type === 'queued_command' && !o.isSidechain && ms > since) {
      const t = claudeTyped({ type: 'user', message: { content: o.attachment.prompt } });
      if (t && (o.attachment.commandMode || 'prompt') === 'prompt') events.push({ ms, kind: 'user', text: t });
    }
    if (o.isSidechain || !o.message) continue;
    const list = Array.isArray(o.message.content) ? o.message.content : [], fresh = ms > since;
    if (o.isCompactSummary) { if (fresh) summary = clean(textOf(o.message.content)); continue; }
    if (o.type === 'user') {
      for (const b of list) {
        if (!b || b.type !== 'tool_result') continue;
        const ev = calls.get(b.tool_use_id); if (!ev) continue;
        const res = clean(typeof b.content === 'string' ? b.content : textOf(b.content));
        if (ev.kind === 'decision') { if (b.is_error) ev.failed = true; else ev.text = decided(ev.tool, res); continue; }
        // A command the person stopped or refused: Claude Code's own words there are orders to Claude, not a result.
        if (ev.kind === 'command' && b.is_error && /^The user doesn't want to proceed with this tool use/.test(res)) { ev.result = 'the person stopped this command before it finished, or refused it'; ev.ok = false; continue; }
        if (ev.kind === 'command') { ev.result = res; ev.ok = !b.is_error; const id = /background with ID:\s*([\w-]+)/i.exec(res); if (id && ev.background) background.set(id[1], ev.command); } else if (b.is_error) ev.failed = true;
      }
      const t = claudeTyped(o);
      if (t && fresh) events.push({ ms, kind: 'user', text: t });
    } else if (o.type === 'assistant') {
      if (o.isApiErrorMessage || typeof o.error === 'string') { if (fresh) events.push({ ms, kind: 'error', error: String(o.error || 'error'), text: clean(textOf(o.message.content)) }); continue; }
      for (const b of list) {
        if (!b) continue;
        if (b.type === 'text' && clean(b.text) && fresh) events.push({ ms, kind: 'reply', text: clean(b.text) });
        if (b.type !== 'tool_use') continue;
        const inp = b.input || {}; let ev = null;
        if (/^(AskUserQuestion|ExitPlanMode)$/.test(b.name || '')) ev = { ms, kind: 'decision', tool: b.name, text: '' };
        else if (/^(Bash|PowerShell)$/.test(b.name || '')) ev = { ms, kind: 'command', command: String(inp.command || ''), result: '', ok: true, background: !!inp.run_in_background };
        else if (EDITS.has(b.name) && (inp.file_path || inp.notebook_path)) ev = { ms, kind: 'file', path: String(inp.file_path || inp.notebook_path) };
        if (/^(KillShell|TaskStop|KillBash)$/.test(b.name || '')) background.delete(inp.shell_id || inp.task_id || inp.bash_id);
        if (ev) { calls.set(b.id, ev); if (fresh) events.push(ev); }
      }
    }
  }
  return { agent: 'claude', session, cwd, file, firstRequest, events: events.filter(e => !e.failed && !(e.kind === 'decision' && !e.text)), summary, truncated: got.truncated, lastMs: lastOf(got.tail), background: [...background.values()] };
}

// ---------------------------------------------------------------- Codex
// Codex writes one finished item per message, command and file change (event_msg item_completed).
const codexText = i => clean(textOf(i.content));
const codexTyped = t => t && !MARK.test(t) && !/^<(environment_context|user_instructions|permissions)/.test(t) ? t : '';
function commandOf(c) {
  if (!Array.isArray(c)) return String(c || '');
  const i = c.findIndex(x => /^(-Command|-c|-lc|\/c)$/i.test(x));
  return i >= 0 && c[i + 1] ? c.slice(i + 1).join(' ') : c.join(' ');
}
function readCodex(file, opts) {
  const since = (opts && opts.sinceMs) || 0, got = load(file);
  if (!got || !(got.head.length + got.tail.length)) return null;
  const all = got.head.concat(got.tail), meta = all.find(o => o.type === 'session_meta' && o.payload), events = [];
  const item = o => (o.type === 'event_msg' && o.payload && o.payload.type === 'item_completed' && o.payload.item) || null;
  let firstRequest = '';
  for (const o of all) { const i = item(o); if (i && i.type === 'UserMessage') firstRequest = codexTyped(codexText(i)); if (firstRequest) break; }
  for (const o of got.tail) {
    const i = item(o), ms = msOf(o);
    if (ms <= since) continue;
    if (!i) { if (o.type === 'event_msg' && o.payload && o.payload.type === 'error') events.push({ ms, kind: 'error', error: 'error', text: clean(o.payload.message) }); continue; }
    if (i.type === 'UserMessage') { const t = codexTyped(codexText(i)); if (t) events.push({ ms, kind: 'user', text: t }); }
    else if (i.type === 'AgentMessage') { const t = codexText(i); if (t) events.push({ ms, kind: 'reply', text: t }); }
    else if (i.type === 'CommandExecution') events.push({ ms, kind: 'command', command: commandOf(i.command), result: clean(i.aggregated_output || i.output || ''), ok: !(i.exit_code || i.status === 'failed') });
    else if (i.type === 'FileChange' && i.status !== 'failed' && i.status !== 'declined') for (const p of Object.keys(i.changes || {})) events.push({ ms, kind: 'file', path: p });
  }
  const p = (meta && meta.payload) || {};
  return { agent: 'codex', session: p.id || p.session_id || '', cwd: p.cwd || '', file, firstRequest, events, summary: '', truncated: got.truncated, lastMs: lastOf(got.tail), background: [] };
}

module.exports = { readClaude, readCodex, MARK };
