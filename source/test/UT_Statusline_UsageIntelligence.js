'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { updateUsageHistory, formatUsageFields, trendToleranceFromConfig } = require('../statusline-usage.cjs');

const BASE = 1_000_000;
const RESET_SESSION = BASE + 5 * 60 * 60;
const RESET_WEEK = BASE + 7 * 24 * 60 * 60;

function observe(history, at, { five = 20, week = 10, reset5 = RESET_SESSION, reset7 = RESET_WEEK,
  hasFive = true, hasWeek = true, sessionId = 'session-a' } = {}) {
  const rate_limits = {};
  if (hasFive) rate_limits.five_hour = { used_percentage: five, resets_at: reset5 };
  if (hasWeek) rate_limits.seven_day = { used_percentage: week, resets_at: reset7 };
  const data = { rate_limits };
  if (sessionId) data.session_id = sessionId;
  return updateUsageHistory(JSON.parse(JSON.stringify(history || {})), data, at, 0.2);
}

function prime() { return observe({}, BASE, {}).history; }

test('UT_StatuslineUsage_AccountWideDisplay: separate windows show percentages and rates without PC fields', () => {
  let state = observe({}, BASE, { five: 20, week: 10 }).history;
  state = observe(state, BASE + 300, { five: 20, week: 10 }).history;
  state = observe(state, BASE + 600, { five: 21, week: 11 }).history;
  const result = observe(state, BASE + 900, { five: 22, week: 12 });
  assert.equal(result.stats.five_hour.current, 8);
  assert.equal(result.stats.seven_day.current, 8);
  assert.equal(`Session: ${formatUsageFields(22, result.stats.five_hour)}`, 'Session: 22% | 8.0%/h');
  assert.equal(`Weekly: ${formatUsageFields(12, result.stats.seven_day)}`, 'Weekly: 12% | 8.0%/h');
  assert.equal(formatUsageFields(15, null), '15%');
  assert.equal(formatUsageFields(15, { current: 2.5, average: null, trend: null }), '15% | 2.5%/h');
  assert.equal(formatUsageFields(null, null), '--');
});

test('UT_StatuslineUsage_IntensiveThenIdle: current rate responds, average smooths, trend falls after inactivity', () => {
  let state = prime();
  let now = BASE;
  let pct = 20;
  let busy;
  for (let i = 1; i <= 12; i++) {
    now = BASE + i * 300;
    pct += i <= 6 ? 0.1 : 0.5;
    busy = observe(state, now, { five: pct });
    state = busy.history;
  }
  assert.equal(busy.stats.five_hour.current, 6);
  assert.equal(busy.stats.five_hour.trend, '↑');
  assert.ok(busy.stats.five_hour.average < busy.stats.five_hour.current);

  state = busy.history;
  let idle;
  for (let i = 1; i <= 7; i++) {
    now += 300;
    idle = observe(state, now, { five: pct });
    state = idle.history;
  }
  assert.equal(idle.stats.five_hour.current, 0);
  assert.equal(idle.stats.five_hour.trend, '↓');
  assert.ok(idle.stats.five_hour.average > 0, 'average excludes unobserved time and preserves recent activity');
});

test('UT_StatuslineUsage_AllAccountSessions: account changes count without session cost evidence', () => {
  let state = observe({}, BASE, { five: 20 }).history;
  state = observe(state, BASE + 300, { five: 21 }).history;
  state = observe(state, BASE + 600, { five: 22 }).history;
  const result = observe(state, BASE + 900, { five: 23 });
  assert.equal(result.stats.five_hour.current, 12);
  assert.equal(result.history.schema, 4);
  assert.equal(result.history.sessions['session-a'].windows.five_hour.accountPct, 23);
  assert.equal(Object.hasOwn(result.history.sessions['session-a'].windows.five_hour, 'pcUsed'), false);
});

test('UT_StatuslineUsage_ParallelSnapshots: concurrent Claude sessions do not reset each other’s account sample history', () => {
  let state = observe({}, BASE, { five: 20, sessionId: 'session-a' }).history;
  state = observe(state, BASE + 60, { five: 12, sessionId: 'session-b' }).history;
  state = observe(state, BASE + 300, { five: 20, sessionId: 'session-a' }).history;
  state = observe(state, BASE + 600, { five: 21, sessionId: 'session-a' }).history;
  const result = observe(state, BASE + 900, { five: 22, sessionId: 'session-a' });
  assert.equal(result.stats.five_hour.current, 8);
  assert.equal(result.history.sessions['session-b'].windows.five_hour.accountPct, 12);
  assert.equal(result.history.sessions['session-a'].windows.five_hour.accountPct, 22);
});

test('UT_StatuslineUsage_MissingSessionId: do not combine unknown sessions into a shared baseline', () => {
  const result = observe({}, BASE, { sessionId: null });
  assert.deepEqual(result.stats, {});
  assert.deepEqual(result.history.sessions, {});
});

test('UT_StatuslineUsage_ResetsAndDecreases: session and weekly resets reinitialize only their own windows', () => {
  let state = observe({}, BASE, { five: 20, week: 10 }).history;
  state = observe(state, BASE + 300, { five: 21, week: 11 }).history;
  const reset = observe(state, BASE + 600, { five: 5, week: 11, reset5: RESET_SESSION + 5 * 60 * 60 });
  assert.equal(reset.history.sessions['session-a'].windows.five_hour.accountPct, 5);
  assert.equal(reset.stats.five_hour.current, null);
  assert.equal(reset.history.sessions['session-a'].windows.seven_day.accountPct, 11);
  const weeklyReset = observe(reset.history, BASE + 900, {
    five: 5, week: 2, reset5: RESET_SESSION + 5 * 60 * 60, reset7: RESET_WEEK + 7 * 24 * 60 * 60
  });
  assert.equal(weeklyReset.stats.five_hour.current, null);
  assert.equal(weeklyReset.stats.seven_day.current, null);

  const decrease = observe(weeklyReset.history, BASE + 1200, {
    five: 3, week: 2, reset5: RESET_SESSION + 5 * 60 * 60,
    reset7: RESET_WEEK + 7 * 24 * 60 * 60
  });
  assert.equal(decrease.history.sessions['session-a'].windows.five_hour.accountPct, 3);
  assert.equal(decrease.stats.five_hour.current, null);
});

test('UT_StatuslineUsage_ClockRollback: timestamp rollback resets only the affected baseline', () => {
  let state = observe({}, BASE, {}).history;
  state = observe(state, BASE + 300, { five: 21 }).history;
  const rollback = observe(state, BASE - 60, { five: 20 });
  assert.equal(rollback.history.sessions['session-a'].windows.five_hour.accountPct, 20);
  assert.equal(rollback.stats.five_hour.current, null);
});

test('UT_StatuslineUsage_MissingSparseAndStale: unavailable, short, and stale history never invents a rate', () => {
  const missing = observe({}, BASE, { hasFive: false, hasWeek: false });
  assert.deepEqual(missing.stats, {});

  let state = prime();
  state = observe(state, BASE + 300, {}).history;
  const sparse = observe(state, BASE + 600, {});
  assert.equal(sparse.stats.five_hour.current, null);
  assert.equal(sparse.stats.five_hour.average, null);
  assert.equal(sparse.stats.five_hour.trend, null);

  const stale = observe(prime(), BASE + 20 * 60, { five: 21 });
  assert.equal(stale.history.sessions['session-a'].windows.five_hour.accountPct, 21);
  assert.equal(stale.stats.five_hour.current, null);
  assert.equal(stale.history.sessions['session-a'].windows.five_hour.segment, 1);
});

test('UT_StatuslineUsage_TrendTolerance: configured tolerance suppresses minor arrow changes', () => {
  assert.equal(trendToleranceFromConfig('STATUSLINE_USAGE_TREND_TOLERANCE=0.35'), 0.35);
  assert.equal(trendToleranceFromConfig('STATUSLINE_USAGE_TREND_TOLERANCE=4'), 0.2);
  let state = prime();
  let pct = 20;
  for (let i = 1; i <= 12; i++) {
    pct += i <= 6 ? 0.3 : 0.31;
    state = observe(state, BASE + i * 300, { five: pct }).history;
  }
  const final = observe(state, BASE + 3601, { five: pct });
  assert.equal(final.stats.five_hour.trend, '→');
});

test('UT_StatuslineUsage_LegacyStateMigration: old PC attribution history is discarded', () => {
  const legacy = { schema: 2, sessions: { old: { lastSeen: BASE } }, windows: { five_hour: { pcUsed: 45 } } };
  const migrated = observe(legacy, BASE + 300, { five: 30 });
  assert.equal(migrated.history.schema, 4);
  assert.deepEqual(migrated.history.sessions['session-a'].windows.five_hour.observations, []);
  assert.equal(migrated.stats.five_hour.current, null);
});
