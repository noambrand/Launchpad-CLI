// Detailed usage mode keeps the reset times of the simple mode (docs/REQUIREMENTS-statusline-usage-intelligence.md SU12).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const fx = require('./codex-fixture');

const SOON = Date.UTC(2099, 0, 6, 20, 0) / 1000;     // far ahead, so the dates never pass
const LATER = Date.UTC(2099, 0, 6, 23, 5) / 1000;
const SOON_TEXT = /resets in \d+d\d+h \(Tue Jan 6 20:00\)/, LATER_TEXT = /resets in \d+d\d+h \(Tue Jan 6 23:05\)/;

// Runs a copy of the bar with the detailed mode on or off, in a sealed folder. history(now) gives the saved usage
// samples, account the signed-in account. Returns the fields of the Session and the Weekly part.
function render(name, limits, { details = true, account = null, history = null } = {}) {
  const d = fx.makeEnv('sldet-' + name);
  const app = path.join(d.root, 'app'), cfg = path.join(d.root, 'cfg');
  fs.mkdirSync(app, { recursive: true });
  fs.mkdirSync(cfg, { recursive: true });
  for (const f of ['statusline.mjs', 'statusline-usage.cjs']) fs.copyFileSync(path.join(fx.SOURCE, f), path.join(app, f));
  fs.writeFileSync(path.join(app, 'config.txt'), `STATUSLINE_USAGE_DETAILS=${details}\r\nSTATUSLINE_USAGE_TREND_TOLERANCE=0.2\r\n`);
  fs.writeFileSync(path.join(cfg, '.claude.json'), JSON.stringify(account ? { oauthAccount: account } : { oauthAccount: {} }));
  if (history) fs.writeFileSync(path.join(cfg, 'statusline-usage-history.json'), JSON.stringify(history(Math.floor(Date.now() / 1000))));
  const r = cp.spawnSync(process.execPath, [path.join(app, 'statusline.mjs')], {
    input: JSON.stringify({ session_id: 's1', rate_limits: limits, workspace: { current_dir: d.work } }),
    env: Object.assign({}, d.env, { TZ: 'UTC', CLAUDE_CONFIG_DIR: cfg }), encoding: 'utf8', windowsHide: true,
  });
  assert.strictEqual(r.status, 0, r.stderr);
  const line = r.stdout.replace(/\x1b\[[\d;]+m/g, '').split('\n')[1];
  const at = line.indexOf('Weekly');
  assert.ok(at > 0, line);
  const fields = s => s.split('|').map(x => x.trim()).filter(Boolean);
  return { line, session: fields(line.slice(line.indexOf('Session'), at)), weekly: fields(line.slice(at)) };
}

// An hour of samples, one every 5 minutes: enough for the rate, the average and the arrow.
function hourOfSamples(resetAt, pct) {
  return (now) => {
    const observations = [];
    for (let t = now - 3660; t < now - 60; t += 300) observations.push({ fromTs: t, ts: t + 300, delta: 0, segment: 0 });
    return { schema: 4, sessions: { s1: { lastSeen: now - 60, windows: { seven_day: { resetAt, accountPct: pct, lastTs: now - 60, segment: 0, observations } } } } };
  };
}

test('UT_StatuslineDetailedReset_FirstRender: both windows show their reset before any rate is known', () => {
  const { session, weekly } = render('first', { five_hour: { used_percentage: 40, resets_at: SOON }, seven_day: { used_percentage: 34, resets_at: LATER } });
  assert.strictEqual(session[0], 'Session: 40%');
  assert.match(session[1], SOON_TEXT);
  assert.strictEqual(weekly[0], 'Weekly: 34%');
  assert.match(weekly[1], LATER_TEXT);
});

test('UT_StatuslineDetailedReset_WithRates: the reset is the last field, after the rates and the arrow', () => {
  const { weekly, line } = render('rates', { seven_day: { used_percentage: 34, resets_at: LATER } }, { history: hourOfSamples(LATER, 34) });
  assert.deepStrictEqual(weekly.slice(0, 4), ['Weekly: 34%', '0.0%/h', '0.0%/h avg', '→'], line);
  assert.match(weekly[4], LATER_TEXT);
});

test('UT_StatuslineDetailedReset_SessionCap: the session reset is never later than the weekly one', () => {
  const { session } = render('cap', { five_hour: { used_percentage: 40, resets_at: LATER }, seven_day: { used_percentage: 90, resets_at: SOON } });
  assert.match(session[1], SOON_TEXT);
});

test('UT_StatuslineDetailedReset_NoResetTime: a window without a reset time shows no reset field', () => {
  const { line } = render('none', { five_hour: { used_percentage: 40 }, seven_day: { used_percentage: 34 } });
  assert.doesNotMatch(line, /resets in|undefined|NaN/);
  assert.match(line, /Session: 40%\s+\|\s+Weekly: 34%/);
});

test('UT_StatuslineDetailedReset_Ultra: an unlimited Session shows no reset, the Weekly part does', () => {
  const { session, weekly } = render('ultra', { seven_day: { used_percentage: 34, resets_at: LATER } },
    { account: { organizationType: 'claude_max', organizationRateLimitTier: 'default_claude_max_20x' } });
  assert.deepStrictEqual(session, ['Session: unlimited']);
  assert.match(weekly[1], LATER_TEXT);
});

test('UT_StatuslineDetailedReset_TrialAfterReset: the trial-end note stays after the reset', () => {
  const { line } = render('trial', { seven_day: { used_percentage: 34, resets_at: LATER } },
    { account: { claudeCodeTrialEndsAt: '2099-01-04T23:05:00Z' } });
  assert.match(line, /Weekly: 34% \| resets in \d+d\d+h \(Tue Jan 6 23:05\) trial ends Sun Jan 4 23:05/);
});

test('UT_StatuslineDetailedReset_SameTextAsSimple: detailed and simple mode give the same reset text', () => {
  const limits = { seven_day: { used_percentage: 34, resets_at: LATER } };
  const reset = r => /resets in \d+d\d+h \([^)]*\)/.exec(r.line)?.[0];
  const simple = reset(render('simple', limits, { details: false }));
  assert.ok(simple);
  assert.strictEqual(reset(render('detailed', limits)), simple);
});
