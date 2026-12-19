'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { updateUsageHistory, formatUsageFields, formatPCUsageFields, trendToleranceFromConfig } = require('../statusline-usage.cjs');

const BASE = 1_000_000;
const RESET_SESSION = BASE + 5 * 60 * 60;
const RESET_WEEK = BASE + 7 * 24 * 60 * 60;

function observe(history, at, { session = 'session-a', cost = 1, five = 20, week = 10,
  reset5 = RESET_SESSION, reset7 = RESET_WEEK, hasFive = true, hasWeek = true } = {}) {
  const rate_limits = {};
  if (hasFive) rate_limits.five_hour = { used_percentage: five, resets_at: reset5 };
  if (hasWeek) rate_limits.seven_day = { used_percentage: week, resets_at: reset7 };
  const data = { session_id: session, cost: { total_cost_usd: cost }, rate_limits };
  const persistedHistory = JSON.parse(JSON.stringify(history || {}));
  return updateUsageHistory(persistedHistory, data, at, 0.2);
}

function prime() {
  return observe({}, BASE, {}).history;
}

test('UT_StatuslineUsage_ExactDisplayAndIndependentWindows: separate totals, PC estimates, rates, averages and trend', () => {
  let state = observe({}, BASE, { five: 20, week: 10, cost: 1 }).history;
  state = observe(state, BASE + 300, { five: 20, week: 10, cost: 1.1 }).history;
  state = observe(state, BASE + 600, { five: 21, week: 11, cost: 1.2 }).history;
  const result = observe(state, BASE + 900, { five: 22, week: 12, cost: 1.3 });
  assert.equal(result.stats.five_hour.pcUsed, 2);
  assert.equal(result.stats.seven_day.pcUsed, 2);
  assert.equal(`Session: ${formatUsageFields(22, result.stats.five_hour)}`, 'Session: 22% | PC 2% | 8.0%/h | --%/h avg | —');
  assert.equal(`Weekly:  ${formatUsageFields(12, result.stats.seven_day)}`, 'Weekly:  12% | PC 2% | 8.0%/h | --%/h avg | —');
  assert.equal(formatPCUsageFields(null), 'PC -- | --%/h | --%/h avg | —');
  assert.equal(formatUsageFields(null, null), '-- | PC -- | --%/h | --%/h avg | —');
});

test('UT_StatuslineUsage_IntensiveThenIdle: current rate responds, average smooths, and trend falls after inactivity', () => {
  let state = prime();
  let now = BASE;
  let cost = 1;
  let pct = 20;
  // An hour of observations: the first half is slow, the next half is intensive.
  let busy;
  for (let i = 1; i <= 12; i++) {
    now = BASE + i * 300;
    const increase = i <= 6 ? 0.1 : 0.5;
    pct += increase;
    cost += 0.1;
    busy = observe(state, now, { cost, five: pct });
    state = busy.history;
  }
  assert.equal(busy.stats.five_hour.current, 6);
  assert.equal(busy.stats.five_hour.trend, '↑');
  assert.ok(busy.stats.five_hour.average < busy.stats.five_hour.current);

  state = busy.history;
  let idle;
  for (let i = 1; i <= 7; i++) {
    now += 300;
    idle = observe(state, now, { cost, five: pct });
    state = idle.history;
  }
  assert.equal(idle.stats.five_hour.current, 0);
  assert.equal(idle.stats.five_hour.trend, '↓');
  assert.ok(idle.stats.five_hour.average > 0, 'average includes recent activity but does not treat unobserved time as zero');
});

test('UT_StatuslineUsage_LocalConcurrency: overlapping local sessions suppress PC attribution and rates', () => {
  let state = observe({}, BASE, { five: 20, cost: 1 }).history;
  state = observe(state, BASE + 60, { session: 'session-b', five: 21, cost: 2 });
  assert.equal(state.history.windows.five_hour.pcUsed, 0);
  assert.equal(state.history.windows.five_hour.unreliableReason, 'multiple-local-sessions');
  assert.equal(state.stats.five_hour.pcUsed, null);
  assert.equal(formatUsageFields(21, state.stats.five_hour), '21% | PC -- | --%/h | --%/h avg | —');
});

test('UT_StatuslineUsage_OtherComputer: account increase without local session activity is not assigned to this PC', () => {
  let state = observe({}, BASE, { five: 20, cost: 1 }).history;
  state = observe(state, BASE + 300, { five: 22, cost: 1 });
  assert.equal(state.history.windows.five_hour.pcUsed, 0);
  assert.equal(state.history.windows.five_hour.unreliableReason, 'account-increase-without-local-activity');
  assert.equal(state.stats.five_hour.pcUsed, null);
});

test('UT_StatuslineUsage_ResetsAndDecreases: session and weekly resets reinitialize only their own windows', () => {
  let state = observe({}, BASE, { five: 20, week: 10, cost: 1 }).history;
  state = observe(state, BASE + 300, { five: 21, week: 11, cost: 1.1 }).history;
  const reset = observe(state, BASE + 600, {
    five: 5, week: 11, cost: 1.2, reset5: RESET_SESSION + 5 * 60 * 60
  });
  assert.equal(reset.history.windows.five_hour.pcUsed, 0);
  assert.equal(reset.history.windows.seven_day.pcUsed, 1);
  const weeklyReset = observe(reset.history, BASE + 900, {
    five: 5, week: 2, cost: 1.3, reset5: RESET_SESSION + 5 * 60 * 60,
    reset7: RESET_WEEK + 7 * 24 * 60 * 60
  });
  assert.equal(weeklyReset.history.windows.five_hour.pcUsed, 0);
  assert.equal(weeklyReset.history.windows.seven_day.pcUsed, 0);

  const decrease = observe(weeklyReset.history, BASE + 1200, {
    five: 3, week: 2, cost: 1.4, reset5: RESET_SESSION + 5 * 60 * 60,
    reset7: RESET_WEEK + 7 * 24 * 60 * 60
  });
  assert.equal(decrease.history.windows.five_hour.pcUsed, 0);
  assert.equal(decrease.history.windows.five_hour.unreliableReason, 'usage-decrease');
});

test('UT_StatuslineUsage_ClockRollback: a timestamp rollback clears the affected sample baseline', () => {
  let state = observe({}, BASE, {}).history;
  state = observe(state, BASE + 300, { five: 21, cost: 1.1 }).history;
  const rollback = observe(state, BASE - 60, { five: 20, cost: 1.2 });
  assert.equal(rollback.history.windows.five_hour.pcUsed, 0);
  assert.equal(rollback.history.windows.five_hour.lastTs, BASE - 60);
  assert.equal(rollback.history.windows.five_hour.unreliableReason, 'clock-rollback');
  assert.deepEqual(Object.keys(rollback.history.sessions), ['session-a']);
});

test('UT_StatuslineUsage_MissingSparseAndStale: missing windows, short history and stale intervals do not invent rates', () => {
  const missing = observe({}, BASE, { hasFive: false, hasWeek: false });
  assert.deepEqual(missing.stats, {});

  let state = prime();
  state = observe(state, BASE + 300, {}).history;
  const sparse = observe(state, BASE + 600, {});
  assert.equal(sparse.stats.five_hour.pcUsed, 0);
  assert.equal(sparse.stats.five_hour.current, null);
  assert.equal(sparse.stats.five_hour.average, null);
  assert.equal(sparse.stats.five_hour.trend, null);

  const stale = observe(prime(), BASE + 20 * 60, { five: 21, cost: 1.1 });
  assert.equal(stale.history.windows.five_hour.pcUsed, 0);
  assert.equal(stale.history.windows.five_hour.unreliableReason, 'stale-or-short-interval');
  assert.equal(stale.stats.five_hour.pcUsed, null);
});

test('UT_StatuslineUsage_TrendTolerance: configured tolerance suppresses small arrow changes', () => {
  assert.equal(trendToleranceFromConfig('STATUSLINE_USAGE_TREND_TOLERANCE=0.35'), 0.35);
  assert.equal(trendToleranceFromConfig('STATUSLINE_USAGE_TREND_TOLERANCE=4'), 0.2);
  let state = prime();
  let cost = 1, pct = 20;
  let result;
  for (let i = 1; i <= 12; i++) {
    const add = i <= 6 ? 0.3 : 0.31;
    pct += add;
    cost += 0.1;
    result = updateUsageHistory(state, { session_id: 'session-a', cost: { total_cost_usd: cost },
      rate_limits: { five_hour: { used_percentage: pct, resets_at: RESET_SESSION } } }, BASE + i * 300, 0.2).history;
    state = result;
  }
  const final = updateUsageHistory(state, { session_id: 'session-a', cost: { total_cost_usd: cost },
    rate_limits: { five_hour: { used_percentage: pct, resets_at: RESET_SESSION } } }, BASE + 3601, 0.2);
  assert.equal(final.stats.five_hour.trend, '→');
});
