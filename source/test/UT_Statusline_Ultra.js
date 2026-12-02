// The status bar names the plan as Anthropic does (Max 20x is Ultra, Max 5x is Max), and the Session part reads
// "unlimited" on Ultra, which has no 5-hour limit (Noam, 2026-12-02). Rules PL1-PL5:
// docs/REQUIREMENTS-statusline-plans.md.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const fx = require('./codex-fixture');

const RESET = Date.UTC(2099, 0, 6, 23, 5) / 1000;   // far ahead, so the dates never pass
const WEEKLY = { seven_day: { used_percentage: 20, resets_at: RESET } };
const BOTH = { five_hour: { used_percentage: 10, resets_at: RESET - 3600 }, seven_day: { used_percentage: 20, resets_at: RESET } };
const ULTRA = { organizationType: 'claude_max', organizationRateLimitTier: 'default_claude_max_20x' };
const MAX = { organizationType: 'claude_max', organizationRateLimitTier: 'default_claude_max_5x' };

// Runs the bar in a sealed folder. account: the oauthAccount in .claude.json, or none.
// Returns line 2 (colors removed) and the auto-continue state files the bar wrote.
function render(name, input, account) {
  const d = fx.makeEnv('slultra-' + name, { fakeCodex: false });
  const env = Object.assign({}, d.env, { TZ: 'UTC' });
  if (account) {
    fs.mkdirSync(d.home, { recursive: true });
    fs.writeFileSync(path.join(d.home, '.claude.json'), JSON.stringify({ oauthAccount: account }));
  }
  const data = Object.assign({ version: '2.1.334', workspace: { current_dir: d.work } }, input);
  const r = cp.spawnSync(process.execPath, [path.join(fx.SOURCE, 'statusline.mjs')],
    { input: JSON.stringify(data), env, encoding: 'utf8', windowsHide: true });
  assert.strictEqual(r.status, 0, r.stderr);
  let state = [];
  try { state = fs.readdirSync(path.join(d.env.LOCALAPPDATA, 'LaunchpadAI')).filter(f => /^ratelimit-/.test(f)); } catch {}
  return { line2: r.stdout.replace(/\x1b\[\d+m/g, '').split('\n')[1], state };
}
// The plan opens line 2 and the version closes it (AT1 in docs/REQUIREMENTS-statusline-agent-tokens.md).
const planAndVersion = account => {
  const parts = render('plan', { rate_limits: BOTH }, account).line2.split('|').map(s => s.trim());
  return parts[0] + ' | ' + parts[parts.length - 1];
};

test('UT_StatuslineUltra_UnlimitedSession: on Ultra with no 5-hour figure, Session reads "unlimited" (PL3)', () => {
  const { line2 } = render('unlimited', { rate_limits: WEEKLY }, ULTRA);
  assert.match(line2, /^Ultra\s+\|\s+Session unlimited\s+\|\s+Weekly .* 20% resets in [^|]*\|\s+v2\.1\.334$/);
});

test('UT_StatuslineUltra_TemporaryLimit: an Ultra account that still gets a 5-hour figure shows the Session bar (PL2)', () => {
  const { line2 } = render('temporary', { rate_limits: BOTH }, ULTRA);
  assert.match(line2, /^Ultra\s+\|\s+Session .* 10% resets in /);
  assert.ok(!/unlimited/.test(line2), line2);
});

test('UT_StatuslineUltra_OthersUndefined: with no 5-hour figure, Max and an unknown plan read as before (PL4)', () => {
  assert.match(render('max', { rate_limits: WEEKLY }, MAX).line2, /^Max\s+\|\s+Session -- undefined --\s+\|\s+Weekly /);
  assert.match(render('noacct', { rate_limits: WEEKLY }, null).line2, /^Session -- undefined --\s+\|\s+Weekly /);
});

test('UT_StatuslineUltra_PlanNames: Max 20x reads Ultra, Max 5x reads Max, other plans as before (PL1)', () => {
  assert.strictEqual(planAndVersion(ULTRA), 'Ultra | v2.1.334');
  assert.strictEqual(planAndVersion(MAX), 'Max | v2.1.334');
  assert.strictEqual(planAndVersion({ organizationType: 'claude_max', organizationRateLimitTier: 'default_claude_max' }), 'Max | v2.1.334');
  assert.strictEqual(planAndVersion({ organizationType: 'claude_ultra', organizationRateLimitTier: 'default_claude_ultra' }), 'Ultra | v2.1.334');
  assert.strictEqual(planAndVersion({ organizationType: 'claude_pro', organizationRateLimitTier: 'default_claude_ai' }), 'Pro | v2.1.334');
  assert.strictEqual(planAndVersion({ organizationType: 'claude_team' }), 'Team | v2.1.334');
});

test('UT_StatuslineUltra_WatcherUnchanged: the auto-continue state is written only when a 5-hour figure comes (PL5)', () => {
  assert.strictEqual(render('state-none', { rate_limits: WEEKLY }, ULTRA).state.length, 0);
  assert.strictEqual(render('state-five', { rate_limits: BOTH }, ULTRA).state.length, 1);
});
