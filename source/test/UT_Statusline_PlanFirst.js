// The plan opens line 2 of the status bar, before Session (Noam, 2026-12-02: "move the plan ( Ultra) before the
// Session"). Rule AT1: docs/REQUIREMENTS-statusline-agent-tokens.md.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const fx = require('./codex-fixture');

const RESET = Date.UTC(2099, 0, 6, 23, 5) / 1000;   // far ahead, so the dates never pass
const BOTH = { five_hour: { used_percentage: 10, resets_at: RESET - 3600 }, seven_day: { used_percentage: 20, resets_at: RESET } };
const WEEKLY = { seven_day: { used_percentage: 20, resets_at: RESET } };
const MAX = { organizationType: 'claude_max', organizationRateLimitTier: 'default_claude_max_5x' };
const ULTRA = { organizationType: 'claude_max', organizationRateLimitTier: 'default_claude_max_20x' };

// One reply as Claude Code writes it in a helper's transcript.
function call(id, input, cacheWrite, cacheRead, output) {
  return JSON.stringify({
    type: 'assistant', isSidechain: true,
    message: { id, model: 'claude-opus-5-5', role: 'assistant', content: [{ type: 'text', text: 'ok' }],
      usage: { input_tokens: input, cache_creation_input_tokens: cacheWrite, cache_read_input_tokens: cacheRead, output_tokens: output } },
  });
}

// Runs the bar the way Claude Code does, with the account in .claude.json and helpers in the session's folder.
function render(name, input, account, helpers) {
  const d = fx.makeEnv('slplanfirst-' + name, { fakeCodex: false });
  const env = Object.assign({}, d.env, { TZ: 'UTC' });
  if (account) {
    fs.mkdirSync(d.home, { recursive: true });
    fs.writeFileSync(path.join(d.home, '.claude.json'), JSON.stringify({ oauthAccount: account }));
  }
  const proj = path.join(d.root, 'projects', 'C--work');
  fs.mkdirSync(proj, { recursive: true });
  const transcript = path.join(proj, 'sess-1.jsonl');
  fs.writeFileSync(transcript, JSON.stringify({ type: 'user', message: { role: 'user', content: 'hello' } }) + '\n');
  if (helpers) {
    const dir = path.join(proj, 'sess-1', 'subagents');
    fs.mkdirSync(dir, { recursive: true });
    for (const [f, body] of Object.entries(helpers)) fs.writeFileSync(path.join(dir, f), body);
  }
  const data = Object.assign({ transcript_path: transcript }, input);
  const r = cp.spawnSync(process.execPath, [path.join(fx.SOURCE, 'statusline.mjs')],
    { input: JSON.stringify(data), env, encoding: 'utf8', windowsHide: true });
  assert.strictEqual(r.status, 0, r.stderr);
  const lines = r.stdout.replace(/\x1b\[\d+m/g, '').split('\n');
  return { line1: lines[0], line2: lines[1] };
}

test('UT_StatuslinePlanFirst_Order: line 2 reads plan, Session, Weekly, main tokens, agent tokens, version (AT1)', () => {
  const helpers = { 'agent-a1.jsonl': call('m1', 2, 1000, 100000, 500) + '\n', 'agent-a2.jsonl': call('m2', 1, 500, 20000, 499) + '\n' };
  const { line1, line2 } = render('order',
    { version: '2.1.332', rate_limits: BOTH, context_window: { total_input_tokens: 200000, total_output_tokens: 84000 } }, MAX, helpers);
  assert.match(line2, /^Max\s+\|\s+Session .* 10% resets in [^|]*\|\s+Weekly .* 20% resets in [^|]*\|\s+main: 284K tokens\s+\|\s+agents: 123K tokens\s+\|\s+v2\.1\.332$/);
  assert.ok(!/\bMax\b|tokens/.test(line1), line1);
});

test('UT_StatuslinePlanFirst_Ultra: on Ultra with no 5-hour limit, line 2 opens "Ultra | Session unlimited" (AT1)', () => {
  const { line1, line2 } = render('ultra', { version: '2.1.334', rate_limits: WEEKLY }, ULTRA);
  assert.match(line2, /^Ultra\s+\|\s+Session unlimited\s+\|\s+Weekly .* 20% resets in [^|]*\|\s+agents: 0 tokens\s+\|\s+v2\.1\.334$/);
  assert.ok(!/\bUltra\b/.test(line1), line1);
});

test('UT_StatuslinePlanFirst_NoPlan: with no plan, line 2 starts with Session and no separator (AT1)', () => {
  const { line2 } = render('noplan', { version: '2.1.332', rate_limits: BOTH }, null);
  assert.match(line2, /^Session .* 10% resets in [^|]*\|\s+Weekly .* 20% resets in [^|]*\|\s+agents: 0 tokens\s+\|\s+v2\.1\.332$/);
});

test('UT_StatuslinePlanFirst_NoVersion: with no version, line 2 ends with its last part and no separator (AT1)', () => {
  const { line2 } = render('noversion', { rate_limits: BOTH }, MAX);
  assert.match(line2, /^Max\s+\|\s+Session .* 10% resets in [^|]*\|\s+Weekly .* 20% resets in [^|]*\|\s+agents: 0 tokens$/);
});
