'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const fx = require('./codex-fixture');

function run(name, used, resetOffsetSec, seed, extraEnv, account, mode = 'advanced') {
  const d = fx.makeEnv('slusage-' + name, { fakeCodex: false });
  const claudeDir = path.join(d.home, '.claude');
  fs.mkdirSync(claudeDir, { recursive: true });
  if (account) fs.writeFileSync(path.join(d.home, '.claude.json'), JSON.stringify({ oauthAccount: account }));
  const installDir = path.join(d.root, 'installed');
  fs.mkdirSync(installDir, { recursive: true });
  fs.copyFileSync(path.join(fx.SOURCE, 'statusline.mjs'), path.join(installDir, 'statusline.mjs'));
  fs.writeFileSync(path.join(installDir, 'config.txt'), `STATUSLINE_USAGE_DETAILS=${mode === 'advanced' ? 'true' : 'false'}\n`);
  const now = Math.floor(Date.now() / 1000);
  if (seed) fs.writeFileSync(path.join(claudeDir, 'statusline-usage-history.json'), JSON.stringify(seed(now)));
  const limits = {};
  if (used.session !== undefined) limits.five_hour = { used_percentage: used.session, resets_at: resetOffsetSec.session == null ? undefined : now + resetOffsetSec.session };
  if (used.weekly !== undefined) limits.seven_day = { used_percentage: used.weekly, resets_at: resetOffsetSec.weekly == null ? undefined : now + resetOffsetSec.weekly };
  const r = cp.spawnSync(process.execPath, [path.join(installDir, 'statusline.mjs')], {
    input: JSON.stringify({ rate_limits: limits }),
    env: Object.assign({}, d.env, { TZ: 'UTC' }, extraEnv || {}),
    encoding: 'utf8', windowsHide: true,
  });
  assert.strictEqual(r.status, 0, r.stderr);
  return r.stdout.replace(/\x1b\[\d+m/g, '');
}

function history(now, { resetAt, pct, points, pcUsed = 0, lastPct = pct }) {
  return { resetAt, lastPct, lastTs: now - 720, pcUsed,
    samples: points.map(([minutesAgo, value]) => ({ ts: now - minutesAgo * 60, pct: value })) };
}

test('UT_StatuslineUsage_NormalAndIndependentWindows: rates and projections use each window separately', () => {
  const out = run('normal', { session: 40, weekly: 11 }, { session: 3600, weekly: 86400 }, now => ({
    five_hour: history(now, { resetAt: now + 3600, pct: 40, lastPct: 39, pcUsed: 4, points: [[20, 38], [10, 39], [0, 40]] }),
    seven_day: history(now, { resetAt: now + 86400, pct: 11, lastPct: 10, pcUsed: 3, points: [[20, 10.33], [10, 10.67], [0, 11]] }),
  }));
  assert.match(out, /Session .*40%.*PC est\. 5% tracked.*%\/h.*at reset.*NORMAL/);
  assert.match(out, /Weekly .*11%.*PC est\. 4% tracked.*%\/h.*at reset.*NORMAL/);
});

test('UT_StatuslineUsage_Critical: projected use beyond remaining allowance is critical', () => {
  const out = run('critical', { session: 80 }, { session: 1800 }, now => ({
    five_hour: history(now, { resetAt: now + 1800, pct: 80, lastPct: 79, points: [[20, 60], [10, 70], [0, 80]] }),
  }));
  assert.match(out, /Session .*80%.*~20m to limit.*~110% at reset CRITICAL/);
});

test('UT_StatuslineUsage_ConfigurableWarning: the warning ratio can be changed', () => {
  const out = run('warning-config', { session: 50 }, { session: 3600 }, now => ({
    five_hour: history(now, { resetAt: now + 3600, pct: 50, lastPct: 50, points: [[20, 40], [10, 45], [0, 50]] }),
  }), { KIVUN_SL_RISK_WARNING_RATIO: '0.5', KIVUN_SL_RISK_CRITICAL_RATIO: '1' });
  assert.match(out, /at reset.*WARNING/);
});

test('UT_StatuslineUsage_ZeroAndInsufficientHistory: no forecast is shown', () => {
  const zero = run('zero', { session: 20 }, { session: 3600 }, now => ({
    five_hour: history(now, { resetAt: now + 3600, pct: 20, lastPct: 20, points: [[20, 20], [10, 20], [0, 20]] }),
  }));
  assert.match(zero, /Session .*PC est\. 0% tracked.*rate --/);
  assert.ok(!zero.includes('at reset'));
  const sparse = run('sparse', { session: 20 }, { session: 3600 }, now => ({
    five_hour: history(now, { resetAt: now + 3600, pct: 20, lastPct: 20, points: [[2, 19], [1, 20]] }),
  }));
  assert.match(sparse, /rate --/);
  assert.ok(!sparse.includes('at reset'));
});

test('UT_StatuslineUsage_StaleResetAndDecrease: stale samples prune; resets and decreases restart tracking', () => {
  const stale = run('stale', { session: 30 }, { session: 3600 }, now => ({
    five_hour: history(now, { resetAt: now + 3600, pct: 30, lastPct: 29, pcUsed: 9, points: [[600, 10], [500, 20], [400, 29]] }),
  }));
  assert.match(stale, /rate --/);
  const reset = run('reset', { session: 5 }, { session: 3600 }, now => ({
    five_hour: history(now, { resetAt: now + 7200, pct: 80, lastPct: 80, pcUsed: 50, points: [[20, 70], [10, 75], [0, 80]] }),
  }));
  assert.match(reset, /PC est\. 0% tracked.*rate --/);
  const decrease = run('decrease', { session: 30 }, { session: 3600 }, now => ({
    five_hour: history(now, { resetAt: now + 3600, pct: 40, lastPct: 40, pcUsed: 12, points: [[20, 20], [10, 30], [0, 40]] }),
  }));
  assert.match(decrease, /PC est\. 0% tracked.*rate --/);
});

test('UT_StatuslineUsage_MissingWindows: missing windows are labeled; verified Ultra remains unlimited', () => {
  const missing = run('missing', {}, {}, null);
  assert.match(missing, /Session -- rate data unavailable --/);
  assert.match(missing, /Weekly -- rate data unavailable --/);
  const ultra = run('ultra', {}, {}, null, {}, { organizationType: 'claude_max', organizationRateLimitTier: 'default_claude_max_20x' });
  assert.match(ultra, /Session unlimited/);
  assert.match(ultra, /Weekly -- rate data unavailable --/);
});

test('UT_StatuslineUsage_DefaultSimple: with no opt-in, the old compact statusline stays free of estimates', () => {
  const out = run('simple-default', { session: 40, weekly: 11 }, { session: 3600, weekly: 86400 }, null, {}, null, 'simple');
  assert.match(out, /Session .*40%/);
  assert.match(out, /Weekly .*11%/);
  assert.ok(!out.includes('PC est.'), out);
  assert.ok(!out.includes('%/h'), out);
});
