// The status bar's line 2 shows the main and agents token counts ("main: 284K tokens | agents: 0 tokens"), after
// the usage and before the version
// (Noam, 2026-12-02). Rules AT1-AT6: docs/REQUIREMENTS-statusline-agent-tokens.md.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const fx = require('./codex-fixture');

const RESET = Date.UTC(2099, 0, 6, 23, 5) / 1000;   // far ahead, so the dates never pass
const LIMITS = { five_hour: { used_percentage: 10, resets_at: RESET - 3600 }, seven_day: { used_percentage: 20, resets_at: RESET } };
const MAX5 = { organizationType: 'claude_max', organizationRateLimitTier: 'default_claude_max_5x' };

// One reply as Claude Code writes it in a helper's transcript: a JSON line with the API's usage counts.
function call(id, input, cacheWrite, cacheRead, output, opts) {
  opts = opts || {};
  return JSON.stringify({
    type: 'assistant', isSidechain: true,
    message: {
      id, model: opts.model || 'claude-opus-5-5', role: 'assistant', content: [{ type: 'text', text: opts.text || 'ok' }],
      usage: { input_tokens: input, cache_creation_input_tokens: cacheWrite, cache_read_input_tokens: cacheRead, output_tokens: output },
    },
  });
}
const userLine = text => JSON.stringify({ type: 'user', isSidechain: true, message: { role: 'user', content: text } });

// Runs the bar the way Claude Code does. The session's transcript is <projects>/C--work/sess-1.jsonl and its
// helpers' transcripts sit in <projects>/C--work/sess-1/subagents (Claude Code's sub-agents page).
// helpers: { fileName: text, or { folder: true } for a folder with that name }; null: no subagents folder.
// opts.noPath: send no transcript_path; opts.transcriptName: another name for the session's transcript file;
// opts.account: the oauthAccount in .claude.json.
function render(name, input, helpers, opts) {
  opts = opts || {};
  const d = fx.makeEnv('slagent-' + name, { fakeCodex: false });
  const env = Object.assign({}, d.env, { TZ: 'UTC' });
  if (opts.account) {
    fs.mkdirSync(d.home, { recursive: true });
    fs.writeFileSync(path.join(d.home, '.claude.json'), JSON.stringify({ oauthAccount: opts.account }));
  }
  const proj = path.join(d.root, 'projects', 'C--work');
  fs.mkdirSync(proj, { recursive: true });
  const transcript = path.join(proj, opts.transcriptName || 'sess-1.jsonl');
  fs.writeFileSync(transcript, userLine('hello') + '\n');
  const dir = path.join(proj, 'sess-1', 'subagents');
  if (helpers) {
    fs.mkdirSync(dir, { recursive: true });
    for (const [f, body] of Object.entries(helpers)) {
      if (body && typeof body === 'object') fs.mkdirSync(path.join(dir, f));
      else fs.writeFileSync(path.join(dir, f), body);
    }
  }
  const data = Object.assign({}, input);
  if (!opts.noPath && !('transcript_path' in data)) data.transcript_path = transcript;
  const r = cp.spawnSync(process.execPath, [path.join(fx.SOURCE, 'statusline.mjs')],
    { input: JSON.stringify(data), env, encoding: 'utf8', windowsHide: true });
  assert.strictEqual(r.status, 0, r.stderr);
  const lines = r.stdout.replace(/\x1b\[\d+m/g, '').split('\n');
  return { line1: lines[0], line2: lines[1], d, dir };
}

test('UT_StatuslineAgent_LineTwoOrder: line 2 reads plan, Session, Weekly, main tokens, agent tokens, version; line 1 holds no token count (AT1)', () => {
  const helpers = {
    'agent-a1.jsonl': call('m1', 2, 1000, 100000, 500) + '\n',   // 101,502
    'agent-a2.jsonl': call('m2', 1, 500, 20000, 499) + '\n',     //  21,000
  };
  const { line1, line2 } = render('order',
    { version: '2.1.332', rate_limits: LIMITS, context_window: { total_input_tokens: 200000, total_output_tokens: 84000 } },
    helpers, { account: MAX5 });
  assert.match(line2, /^Max\s+\|\s+Session .*\|\s+Weekly .*\|\s+main: 284K tokens\s+\|\s+agents: 123K tokens\s+\|\s+v2\.1\.332$/);
  assert.ok(!/tokens/.test(line1), line1);
});

test('UT_StatuslineAgent_LastCallOnly: each helper counts with its last reply, the number Claude Code shows when it finishes (AT3)', () => {
  // The last reply, m3, is written on two lines (one reply with two parts): it counts once. 1+400+7000+50 = 7,451.
  const a = [call('m1', 3, 5000, 0, 100), userLine('tool result'), call('m2', 1, 2000, 5000, 300),
    call('m3', 1, 400, 7000, 50), call('m3', 1, 400, 7000, 50)].join('\n') + '\n';
  const b = call('n1', 10, 0, 0, 2539) + '\n';   // 2,549
  const { line2 } = render('lastcall', { rate_limits: LIMITS }, { 'agent-a.jsonl': a, 'agent-b.jsonl': b });
  assert.match(line2, /agents: 10K tokens$/);   // 7,451 + 2,549 = 10,000
});

test('UT_StatuslineAgent_Hidden: no path or a path that is not .jsonl shows no agents count; no folder, no helper file or a zero sum shows "agents: 0 tokens" (AT4)', () => {
  const base = { rate_limits: LIMITS, context_window: { total_input_tokens: 1000, total_output_tokens: 0 } };
  const one = { 'agent-a.jsonl': call('m1', 1, 1, 1, 1) + '\n' };
  const hidden = {
    nopath: render('nopath', base, one, { noPath: true }),
    notjsonl: render('notjsonl', base, one, { transcriptName: 'sess-1.txt' }),
  };
  for (const [k, { line2 }] of Object.entries(hidden)) {
    assert.ok(!/agents/.test(line2), k + ': ' + line2);
    assert.match(line2, /main: 1K tokens$/, k);
  }
  const zero = {
    nofolder: render('nofolder', base, null),
    empty: render('empty', base, {}),
    others: render('others', base, { 'agent-a.meta.json': JSON.stringify({ agentType: 'Explore' }), 'notes.jsonl': call('m1', 1, 1, 1, 1) + '\n' }),
    zero: render('zero', base, { 'agent-a.jsonl': call('m1', 0, 0, 0, 0) + '\n' }),
  };
  for (const [k, { line2 }] of Object.entries(zero)) assert.match(line2, /main: 1K tokens\s+\|\s+agents: 0 tokens$/, k);
});

test('UT_StatuslineAgent_Damaged: a half-written last line, junk, user lines, empty files and an unreadable entry are skipped (AT5)', () => {
  const a = [
    'not json at all',
    call('m1', 1, 100, 800, 98),                                                    // 999: the last whole reply
    userLine('the word "usage" in a tool result'),
    JSON.stringify({ type: 'user', toolUseResult: { usage: { input_tokens: 900000, output_tokens: 1 } } }),
    '{"type":"assistant","message":{"id":"m2","usage":{"input_tokens":5',          // still being written
  ].join('\n');
  const { line1, line2 } = render('damaged', { rate_limits: LIMITS },
    { 'agent-a.jsonl': a, 'agent-b.jsonl': '', 'agent-c.jsonl': '\n\n', 'agent-d.jsonl': { folder: true } });
  assert.match(line2, /agents: 999 tokens$/);
  assert.match(line1, /\S/);
});

test('UT_StatuslineAgent_FarFromEnd: a last reply more than 64 KB from the end, or longer than 64 KB, still counts (AT6)', () => {
  const big = userLine('x'.repeat(200 * 1024));   // long tool results after the helper's last reply
  const a = [call('m1', 1, 0, 0, 1), call('m2', 2, 1000, 3000, 995), big, big].join('\n') + '\n';   // 4,997
  const b = call('r1', 3, 0, 0, 5000, { text: 'y'.repeat(150 * 1024) }) + '\n';                     // 5,003
  const { line2 } = render('far', { rate_limits: LIMITS }, { 'agent-a.jsonl': a, 'agent-b.jsonl': b });
  assert.match(line2, /agents: 10K tokens$/);
});

test('UT_StatuslineAgent_Synthetic: a line Claude Code wrote without calling the model is skipped (AT3)', () => {
  const a = [call('m1', 1, 2000, 1000, 999), call('s1', 0, 0, 0, 0, { model: '<synthetic>' })].join('\n') + '\n';
  const { line2 } = render('synthetic', { rate_limits: LIMITS }, { 'agent-a.jsonl': a });
  assert.match(line2, /agents: 4K tokens$/);   // 1+2000+1000+999 = 4,000
});

test('UT_StatuslineAgent_MainHiddenAtZero: before Claude\'s first reply there is no main count, and agents reads 0 (AT2, AT4)', () => {
  for (const cw of [undefined, { total_input_tokens: 0, total_output_tokens: 0 }]) {
    const input = { rate_limits: LIMITS, version: '2.1.332' };
    if (cw) input.context_window = cw;
    const { line1, line2 } = render('mainzero', input, null);
    assert.ok(!/tokens/.test(line1), line1);
    assert.ok(!/main/.test(line2), line2);
    assert.match(line2, /Weekly .* 20% resets in [^|]*\|\s+agents: 0 tokens\s+\|\s+v2\.1\.332$/);
  }
});

test('UT_StatuslineAgent_Millions: from 1,000,000 the counts show one decimal (AT2, AT3)', () => {
  const { line2 } = render('millions',
    { rate_limits: LIMITS, context_window: { total_input_tokens: 1000000, total_output_tokens: 234567 } },
    { 'agent-a.jsonl': call('m1', 0, 0, 2000000, 400000) + '\n' });
  assert.match(line2, /main: 1\.2M tokens\s+\|\s+agents: 2\.4M tokens$/);
});

test('UT_StatuslineAgent_WritesNothing: the helpers\' files stay as they were and only the rate-limit state is written (AT6)', () => {
  const body = call('m1', 1, 2, 3, 4) + '\n';
  const { line2, d, dir } = render('nowrite', { rate_limits: LIMITS, workspace: { current_dir: 'C:\\work' } }, { 'agent-a.jsonl': body });
  assert.match(line2, /agents: 10 tokens$/);
  assert.deepStrictEqual(fs.readdirSync(dir), ['agent-a.jsonl']);
  assert.strictEqual(fs.readFileSync(path.join(dir, 'agent-a.jsonl'), 'utf8'), body);
  const state = fs.readdirSync(path.join(d.env.LOCALAPPDATA, 'LaunchpadAI'));
  assert.strictEqual(state.length, 1, state.join(','));
  assert.match(state[0], /^ratelimit-[0-9a-f]{8}\.json$/);
});
