// A sealed Launchpad folder, Claude settings folder, Codex home and project for the tests of switching agents
// (docs/REQUIREMENTS-agent-switch.md). Writes saved conversations in the two agents' own formats (docs/STEP0-results-
// agent-switch.md) and runs agent-switch.js the way the launcher and Claude Code's hooks do.
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto');
const cx = require('./codex-fixture');

const SOURCE = cx.SOURCE, SWITCH = path.join(SOURCE, 'agent-switch.js'), CONFIGURE = path.join(SOURCE, 'configure-codex.js');
const T0 = Date.now() - 6 * 3600 * 1000;                 // conversations start six hours ago
const iso = ms => new Date(ms).toISOString();
const READY = JSON.stringify({ signedIn: true, atLimit: false, resetsAt: 0 });

function makeEnv(name, opts) {
  opts = opts || {};
  const d = cx.makeEnv('as-' + name, { fakeCodex: opts.fakeCodex });
  d.lad = d.env.LOCALAPPDATA;
  d.lp = path.join(d.lad, 'LaunchpadAI');
  d.claude = path.join(d.home, '.claude');
  d.tab = '1234567890';
  for (const k of [d.lp, path.join(d.claude, 'projects', 'p'), path.join(d.claude, 'sessions')]) fs.mkdirSync(k, { recursive: true });
  d.kivun = d.lp;
  const git = String(cp.spawnSync('where.exe', ['git'], { encoding: 'utf8', windowsHide: true }).stdout || '').split(/\r?\n/)[0];
  if (git) d.env.PATH += ';' + path.dirname(git);
  Object.assign(d.env, { KIVUN_DIR: d.lp, LAUNCHPAD_SWITCH_TAB: d.tab, LAUNCHPAD_TEST_CODEX_STATUS: READY, LAUNCHPAD_TEST_WAIT_MS: '1500' });
  fs.writeFileSync(path.join(d.lp, 'config.txt'), 'RESPONSE_LANGUAGE=english\r\nAGENT=claude\r\n');
  if (opts.told !== false) tell(d);
  return d;
}
// AS12: the person already said yes on this PC. Done through the program itself, once, in a throwaway conversation.
function tell(d) {
  const s = claudeFile(d, 'told', [user(0, 'hello'), reply(1, 'hi')]);
  start(d, 'told', s);
  const r = begin(d, 'codex', '\n');
  if (r.status !== 0) d.tellFailed = r.stdout + r.stderr;
  const dir = path.join(d.lp, 'conversations');           // only the throwaway conversation goes, not the yes
  for (const n of fs.existsSync(dir) ? fs.readdirSync(dir) : []) if (fs.statSync(path.join(dir, n)).isDirectory()) cx.rmrf(path.join(dir, n));
}

// ---- Claude Code's saved conversation. m = minutes after the start.
const at = m => iso(T0 + m * 60000);
const user = (m, text, extra) => Object.assign({ type: 'user', timestamp: at(m), message: { role: 'user', content: text } }, extra);
const reply = (m, text, extra) => Object.assign({ type: 'assistant', timestamp: at(m), message: { role: 'assistant', content: [{ type: 'text', text }] } }, extra);
let n = 0;
function tool(m, name, input, result, isError) {
  const id = 'toolu_' + (++n);
  return [{ type: 'assistant', timestamp: at(m), message: { role: 'assistant', content: [{ type: 'tool_use', id, name, input }] } },
    { type: 'user', timestamp: at(m + 0.1), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: result, is_error: !!isError }] } }];
}
const summary = (m, text) => [{ type: 'system', subtype: 'compact_boundary', timestamp: at(m) }, user(m + 0.01, text, { isCompactSummary: true })];
const limit = m => ({ type: 'assistant', timestamp: at(m), error: 'rate_limit', isApiErrorMessage: true, apiErrorStatus: 429,
  message: { role: 'assistant', content: [{ type: 'text', text: "You've hit your 5-hour limit · resets 8:20pm" }] } });
function claudeFile(d, session, records) {
  const f = path.join(d.claude, 'projects', 'p', session + '.jsonl');
  fs.writeFileSync(f, records.flat().map(r => JSON.stringify(Object.assign({ sessionId: session, cwd: d.work, version: '2.1.358' }, r))).join('\n') + '\n');
  return f;
}
const add = (d, file, records) => fs.appendFileSync(file, records.flat().map(r => JSON.stringify(Object.assign({ sessionId: path.basename(file, '.jsonl'), cwd: d.work }, r))).join('\n') + '\n');

// ---- Codex's saved conversation
const cxLine = (m, type, payload) => ({ timestamp: at(m), type, payload });
const cxUser = (m, text) => [cxLine(m, 'response_item', { type: 'message', role: 'user', content: [{ type: 'input_text', text }] }),
  cxLine(m, 'event_msg', { type: 'item_completed', item: { type: 'UserMessage', id: 'u' + m, content: [{ type: 'text', text }] } })];
const cxReply = (m, text) => cxLine(m, 'event_msg', { type: 'item_completed', item: { type: 'AgentMessage', id: 'a' + m, content: [{ type: 'Text', text }], phase: 'final_answer' } });
const cxCommand = (m, command, output, code) => cxLine(m, 'event_msg', { type: 'item_completed', item: { type: 'CommandExecution', id: 'c' + m,
  command: ['powershell.exe', '-Command', command], aggregated_output: output, exit_code: code || 0, status: code ? 'failed' : 'completed' } });
const cxFile = (m, file, kind) => cxLine(m, 'event_msg', { type: 'item_completed', item: { type: 'FileChange', id: 'f' + m, changes: { [file]: { type: kind || 'update' } }, status: 'completed' } });
function codexFile(d, id, records, day) {
  const dir = path.join(d.codexHome, 'sessions', ...(day || '2026/12/27').split('/'));
  fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, 'rollout-2026-12-27T10-00-00-' + id + '.jsonl');
  fs.writeFileSync(f, [cxLine(0, 'session_meta', { id, session_id: id, cwd: d.work, timestamp: at(0), originator: 'codex-tui' })].concat(records.flat()).map(r => JSON.stringify(r)).join('\n') + '\n');
  return f;
}

// ---- running the program
function run(d, args, input, env) {
  return cp.spawnSync(process.execPath, [SWITCH, ...args], { cwd: d.work, env: Object.assign({}, d.env, env || {}), input: input == null ? '' : input,
    encoding: 'utf8', windowsHide: true, timeout: 45000 });
}
const hook = (d, ev, env) => run(d, ['hook'], typeof ev === 'string' ? ev : JSON.stringify(ev), env);
const start = (d, session, file, source, env) => hook(d, { hook_event_name: 'SessionStart', session_id: session, transcript_path: file, cwd: d.work, source: source || 'startup' }, env);
const say = (d, session, file, prompt, env) => hook(d, { hook_event_name: 'UserPromptSubmit', session_id: session, transcript_path: file, cwd: d.work, prompt }, env);
const begin = (d, to, input, env) => run(d, ['begin', to], input == null ? '\n' : input, env);
const context = r => { try { return JSON.parse(r.stdout).hookSpecificOutput.additionalContext || ''; } catch (e) { return ''; } };
const tabFile = (d, ext) => path.join(d.lp, 'conversations', 'tabs', d.tab + '.' + ext);
const next = d => fs.readFileSync(tabFile(d, 'next'), 'utf8').trim();
const launchOf = (d, id) => JSON.parse(fs.readFileSync(path.join(d.lp, 'launch', id, 'launch.json'), 'utf8'));
const compose = (d, id, ...rest) => JSON.parse(cp.spawnSync(process.execPath, [CONFIGURE, 'compose', id, ...rest], { cwd: d.work, env: d.env, encoding: 'utf8', windowsHide: true, timeout: 45000 }).stdout);
function conversations(d) {
  const dir = path.join(d.lp, 'conversations');
  return (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter(x => x !== 'tabs' && fs.statSync(path.join(dir, x)).isDirectory()).map(x => path.join(dir, x));
}
// What Codex would be handed: the text after "--", or null.
const handoffText = args => { const i = args.indexOf('--'); return i < 0 ? null : args[i + 1]; };
// Claude (stopped) to Codex: returns the launch number, the arguments and the handoff text.
function toCodex(d, input) {
  const r = begin(d, 'codex', input);
  if (r.status !== 0) return { r };
  const id = next(d), c = compose(d, id);
  return { r, id, args: c.args, text: handoffText(c.args), launch: launchOf(d, id) };
}

module.exports = { SOURCE, SWITCH, T0, at, iso, makeEnv, user, reply, tool, summary, limit, claudeFile, add, cxUser, cxReply, cxCommand, cxFile, codexFile,
  run, hook, start, say, begin, context, tabFile, next, launchOf, compose, conversations, handoffText, toCodex, rmrf: cx.rmrf, sleep: cx.sleep, uuid: () => crypto.randomUUID() };
