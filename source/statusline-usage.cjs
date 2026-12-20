// Observed account-wide consumption rates from Claude Code's usage percentages.
// These rates include all Claude sessions and devices on the account; they do not estimate PC usage.
const USAGE_WINDOWS = {
  five_hour: 5 * 60 * 60,
  seven_day: 7 * 24 * 60 * 60
};

const MAX_INTERVAL_SECONDS = 15 * 60;
const CURRENT_WINDOW_SECONDS = 30 * 60;
const AVERAGE_WINDOW_SECONDS = 3 * 60 * 60;
const MIN_CURRENT_SPAN_SECONDS = 15 * 60;
const MIN_AVERAGE_COVERAGE_SECONDS = 30 * 60;

function cleanState(history) {
  if (!history || history.schema !== 4 || !history.sessions) return { schema: 4, sessions: {} };
  return history;
}

function blankWindow(resetAt, pct, now) {
  return { resetAt, accountPct: pct, lastTs: now, segment: 0, observations: [] };
}

function validNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function trimObservations(observations, cutoff) {
  return observations.filter(o => Number.isFinite(o.ts) && Number.isFinite(o.fromTs) &&
    Number.isFinite(o.delta) && Number.isFinite(o.segment) && o.ts >= cutoff && o.fromTs <= o.ts);
}

function rateFor(records, minSpan, minIntervals) {
  if (records.length < minIntervals) return null;
  const span = records[records.length - 1].ts - records[0].fromTs;
  if (span < minSpan) return null;
  const seconds = records.reduce((sum, o) => sum + (o.ts - o.fromTs), 0);
  if (seconds <= 0) return null;
  const delta = records.reduce((sum, o) => sum + o.delta, 0);
  return delta * 3600 / seconds;
}

function metricsFor(state, now, tolerance) {
  const observations = trimObservations(state.observations || [], now - AVERAGE_WINDOW_SECONDS);
  const currentRecords = observations.filter(o => o.segment === state.segment &&
    o.fromTs >= now - CURRENT_WINDOW_SECONDS && o.ts <= now);
  const current = rateFor(currentRecords, MIN_CURRENT_SPAN_SECONDS, 3);

  const averageRecords = observations.filter(o => o.ts >= now - AVERAGE_WINDOW_SECONDS && o.ts <= now);
  const observedSeconds = averageRecords.reduce((sum, o) => sum + (o.ts - o.fromTs), 0);
  const average = averageRecords.length >= 3 && observedSeconds >= MIN_AVERAGE_COVERAGE_SECONDS
    ? averageRecords.reduce((sum, o) => sum + o.delta, 0) * 3600 / observedSeconds
    : null;

  const previousStart = now - CURRENT_WINDOW_SECONDS * 2;
  const previousEnd = now - CURRENT_WINDOW_SECONDS;
  const candidates = observations.filter(o => o.fromTs >= previousStart && o.ts <= previousEnd);
  const previousSegment = candidates[candidates.length - 1]?.segment;
  const previous = rateFor(candidates.filter(o => o.segment === previousSegment), MIN_CURRENT_SPAN_SECONDS, 3);
  let trend = null;
  if (current !== null && previous !== null) {
    const difference = current - previous;
    const boundary = Math.max(Math.abs(current), Math.abs(previous)) * tolerance;
    trend = difference > boundary ? '↑' : difference < -boundary ? '↓' : '→';
  }
  return { current, average, trend };
}

// Track account-wide percentage changes. Local session identifiers and cost are deliberately not used:
// Claude's statusline input cannot reliably attribute account allowance use to one PC.
function updateUsageHistory(history, data, now = Math.floor(Date.now() / 1000), tolerance = 0.2) {
  const next = cleanState(history);
  const stats = {};
  const sessionId = typeof data?.session_id === 'string' ? data.session_id.trim() : '';
  if (!sessionId) return { history: next, stats };

  for (const [id, session] of Object.entries(next.sessions)) {
    if (!session || !Number.isFinite(session.lastSeen) || now < session.lastSeen || now - session.lastSeen > 8 * 24 * 60 * 60) {
      delete next.sessions[id];
    }
  }
  let session = next.sessions[sessionId];
  if (!session || !session.windows || !Number.isFinite(session.lastSeen)) session = { lastSeen: now, windows: {} };
  session.lastSeen = now;

  for (const [key, windowSeconds] of Object.entries(USAGE_WINDOWS)) {
    const limit = data?.rate_limits?.[key];
    const pctValue = validNumber(limit?.used_percentage);
    if (pctValue === null) continue;
    const pct = Math.max(0, Math.min(100, pctValue));
    const resetValue = validNumber(limit?.resets_at);
    const resetAt = resetValue !== null && resetValue > 0 ? resetValue : null;
    let state = session.windows[key];
    const clockRollback = state && Number.isFinite(state.lastTs) && now < state.lastTs;
    const resetChanged = !state || state.resetAt !== resetAt;
    const usageDecrease = state && pct < state.accountPct;
    if (resetChanged || !Number.isFinite(state.lastTs) || clockRollback || usageDecrease) {
      state = blankWindow(resetAt, pct, now);
      session.windows[key] = state;
      stats[key] = metricsFor(state, now, tolerance);
      continue;
    }

    const elapsed = now - state.lastTs;
    if (elapsed === 0) {
      // Let the next timestamped sample include any same-second correction.
      stats[key] = metricsFor(state, now, tolerance);
      continue;
    }

    const fromTs = state.lastTs;
    const delta = pct - state.accountPct;
    state.accountPct = pct;
    state.lastTs = now;
    if (elapsed > 0 && elapsed <= MAX_INTERVAL_SECONDS) {
      state.observations = Array.isArray(state.observations) ? state.observations : [];
      state.observations.push({ fromTs, ts: now, delta, segment: state.segment });
    } else {
      // A gap beyond the sampling limit breaks the rate baseline; never bridge stale samples.
      state.segment = (Number(state.segment) || 0) + 1;
    }
    state.observations = trimObservations(state.observations || [], now - Math.max(windowSeconds, AVERAGE_WINDOW_SECONDS));
    if (state.observations.length > 1000) state.observations = state.observations.slice(-1000);
    stats[key] = metricsFor(state, now, tolerance);
  }
  next.sessions[sessionId] = session;
  return { history: next, stats };
}

function trendToleranceFromConfig(configText) {
  const match = /^[ \t]*STATUSLINE_USAGE_TREND_TOLERANCE[ \t]*=\s*([\d.]+)\s*$/im.exec(configText || '');
  if (!match) return 0.2;
  const value = Number(match[1]);
  return Number.isFinite(value) && value >= 0 && value <= 1 ? value : 0.2;
}

function formatUsageFields(totalPct, metrics) {
  const total = totalPct !== null && totalPct !== undefined && Number.isFinite(Number(totalPct))
    ? `${Math.round(Number(totalPct))}%` : '--';
  if (total === '--' || metrics?.current === null || metrics?.current === undefined) return total;
  let fields = `${total} | ${metrics.current.toFixed(1)}%/h`;
  if (metrics.average !== null && metrics.average !== undefined) fields += ` | ${metrics.average.toFixed(1)}%/h avg`;
  if (metrics.trend) fields += ` | ${metrics.trend}`;
  return fields;
}

module.exports = { USAGE_WINDOWS, updateUsageHistory, trendToleranceFromConfig, formatUsageFields };
