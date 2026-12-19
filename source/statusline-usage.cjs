// Local estimates from Claude Code's account-wide rate-limit percentages.
// Claude Code does not expose a per-device allowance counter, so only attribute
// an account increase when one recently active local session also shows usage.
const USAGE_WINDOWS = {
  five_hour: 5 * 60 * 60,
  seven_day: 7 * 24 * 60 * 60
};

const ACTIVE_SESSION_SECONDS = 5 * 60;
const MAX_INTERVAL_SECONDS = 15 * 60;
const CURRENT_WINDOW_SECONDS = 30 * 60;
const AVERAGE_WINDOW_SECONDS = 3 * 60 * 60;
const MIN_CURRENT_SPAN_SECONDS = 15 * 60;
const MIN_AVERAGE_COVERAGE_SECONDS = 30 * 60;

function cleanState(history) {
  if (!history || history.schema !== 2 || !history.sessions || !history.windows) {
    return { schema: 2, sessions: {}, windows: {} };
  }
  return history;
}

function blankWindow(resetAt, pct, now) {
  return {
    resetAt,
    accountPct: pct,
    pcUsed: 0,
    lastTs: now,
    segment: 0,
    attributionReliable: false,
    attributionConfidence: 'unknown',
    unreliableReason: 'baseline',
    observations: []
  };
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
  if (!state?.attributionReliable) return { pcUsed: null, current: null, average: null, trend: null };
  const observations = trimObservations(state.observations || [], now - AVERAGE_WINDOW_SECONDS);
  const segment = state.segment;
  const currentRecords = observations.filter(o => o.segment === segment &&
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
  const previousRecords = candidates.filter(o => o.segment === previousSegment);
  const previous = rateFor(previousRecords, MIN_CURRENT_SPAN_SECONDS, 3);
  let trend = null;
  if (current !== null && previous !== null) {
    const difference = current - previous;
    const boundary = Math.max(Math.abs(current), Math.abs(previous)) * tolerance;
    trend = difference > boundary ? '↑' : difference < -boundary ? '↓' : '→';
  }
  return { pcUsed: state.pcUsed, current, average, trend };
}

// Update account-wide samples and estimate PC usage. `sessionId` and `sessionCost`
// are supplied by Claude Code's statusline JSON; cost is used only as evidence
// that a local session was active, never converted to subscription percentage.
function updateUsageHistory(history, data, now = Math.floor(Date.now() / 1000), tolerance = 0.2) {
  const next = cleanState(history);
  next.remoteConfoundingPossible = true;
  const sessionId = typeof data?.session_id === 'string' ? data.session_id : '';
  const sessionCost = validNumber(data?.cost?.total_cost_usd);

  for (const [id, session] of Object.entries(next.sessions)) {
    if (!session || !Number.isFinite(session.lastSeen) || now < session.lastSeen || now - session.lastSeen > 60 * 60) delete next.sessions[id];
  }
  const previousSession = sessionId ? next.sessions[sessionId] : null;
  const costIncreased = previousSession && sessionCost !== null && Number.isFinite(previousSession.cost) &&
    now >= previousSession.lastSeen && now - previousSession.lastSeen <= MAX_INTERVAL_SECONDS &&
    sessionCost > previousSession.cost + 0.000001;
  if (sessionId) next.sessions[sessionId] = { lastSeen: now, cost: sessionCost };
  const activeSessions = Object.values(next.sessions).filter(s => Number.isFinite(s.lastSeen) && now - s.lastSeen <= ACTIVE_SESSION_SECONDS).length;

  const stats = {};
  for (const [key, windowSeconds] of Object.entries(USAGE_WINDOWS)) {
    const limit = data?.rate_limits?.[key];
    const pctValue = validNumber(limit?.used_percentage);
    if (pctValue === null) continue;
    const pct = Math.max(0, Math.min(100, pctValue));
    const resetValue = validNumber(limit?.resets_at);
    const resetAt = resetValue !== null && resetValue > 0 ? resetValue : null;
    let state = next.windows[key];
    const resetChanged = !state || state.resetAt !== resetAt;
    const clockRollback = state && Number.isFinite(state.lastTs) && now < state.lastTs;
    const usageDecrease = state && pct < state.accountPct;
    if (resetChanged || !Number.isFinite(state.lastTs) || clockRollback || usageDecrease) {
      state = blankWindow(resetAt, pct, now);
      if (!resetChanged && clockRollback) state.unreliableReason = 'clock-rollback';
      else if (!resetChanged && usageDecrease) state.unreliableReason = 'usage-decrease';
      next.windows[key] = state;
      stats[key] = metricsFor(state, now, tolerance);
      continue;
    }

    if (now === state.lastTs) {
      state.accountPct = pct;
      state.segment = (Number(state.segment) || 0) + 1;
      state.attributionReliable = false;
      state.attributionConfidence = 'unreliable';
      state.unreliableReason = 'short-interval';
      stats[key] = metricsFor(state, now, tolerance);
      continue;
    }

    const fromTs = state.lastTs;
    const elapsed = now - fromTs;
    const delta = pct - state.accountPct;
    state.accountPct = pct;
    state.lastTs = now;
    const fresh = elapsed > 0 && elapsed <= MAX_INTERVAL_SECONDS;
    let reliable = false;
    let reason = '';
    if (!fresh) reason = 'stale-or-short-interval';
    else if (activeSessions !== 1) reason = 'multiple-local-sessions';
    else if (!sessionId || !previousSession || !Number.isFinite(sessionCost)) reason = 'missing-local-session-evidence';
    else if (delta > 0 && !costIncreased) reason = 'account-increase-without-local-activity';
    else reliable = true;

    if (reliable) {
      state.pcUsed = Math.min(100, Math.max(0, Number(state.pcUsed) || 0) + delta);
      state.observations = Array.isArray(state.observations) ? state.observations : [];
      state.observations.push({ fromTs, ts: now, delta, segment: state.segment });
      state.attributionReliable = true;
      state.attributionConfidence = 'single-local-session-heuristic';
      state.unreliableReason = null;
    } else {
      state.segment = (Number(state.segment) || 0) + 1;
      state.attributionReliable = false;
      state.attributionConfidence = 'unreliable';
      state.unreliableReason = reason || 'unreliable';
    }
    state.observations = trimObservations(state.observations || [], now - Math.max(windowSeconds, AVERAGE_WINDOW_SECONDS));
    if (state.observations.length > 1000) state.observations = state.observations.slice(-1000);
    stats[key] = metricsFor(state, now, tolerance);
  }
  return { history: next, stats };
}

function trendToleranceFromConfig(configText) {
  const match = /^[ \t]*STATUSLINE_USAGE_TREND_TOLERANCE[ \t]*=\s*([\d.]+)\s*$/im.exec(configText || '');
  if (!match) return 0.2;
  const value = Number(match[1]);
  return Number.isFinite(value) && value >= 0 && value <= 1 ? value : 0.2;
}

function formatPCUsageFields(metrics) {
  if (!metrics || metrics.pcUsed === null) return 'PC -- | --%/h | --%/h avg | —';
  const pc = `${Math.round(metrics.pcUsed)}%`;
  const current = metrics.current === null ? '--%/h' : `${metrics.current.toFixed(1)}%/h`;
  const average = metrics.average === null ? '--%/h avg' : `${metrics.average.toFixed(1)}%/h avg`;
  return `PC ${pc} | ${current} | ${average} | ${metrics.trend || '—'}`;
}

function formatUsageFields(totalPct, metrics) {
  const total = totalPct !== null && totalPct !== undefined && Number.isFinite(Number(totalPct))
    ? `${Math.round(Number(totalPct))}%` : '--';
  return `${total} | ${formatPCUsageFields(metrics)}`;
}

module.exports = { USAGE_WINDOWS, updateUsageHistory, trendToleranceFromConfig, formatPCUsageFields, formatUsageFields };
