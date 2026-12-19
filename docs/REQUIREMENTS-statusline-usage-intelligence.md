# Claude Code statusline: account and PC usage monitoring

Feature: `source/statusline.mjs` with pure sampling logic in `source/statusline-usage.cjs`.
Tests: `source/test/UT_Statusline_UsageIntelligence.js`.

## Requirements

- SU1. Keep the existing simple statusline as the default. The detailed display stays opt-in through the checkbox in
  Advanced options and uses separate colors for Session and Weekly.
- SU2. In detailed mode, show exactly `Session: 81% | PC 2% | 2.3%/h | 1.1%/h avg | ↑` and
  `Weekly:  11% | PC 4% | 1.2%/h | 0.4%/h avg | →`, with live values, dashes when data is unavailable, and no
  bars, reset countdowns, or future forecasts on these two lines.
- SU3. Read account-wide `rate_limits.five_hour` and `rate_limits.seven_day` percentages and reset timestamps from
  Claude Code's statusline JSON. Keep separate local histories per window, locally persisted with no network calls.
- SU4. Estimate PC percentage only when a sample interval is at most 15 minutes old, exactly one local session has
  been seen in the prior five minutes, and that session's own reported cost increased when the account percentage rose.
  The cost is activity evidence only and is never translated into allowance usage. Account increases during overlapping
  local sessions, with no local activity evidence, or after stale/missing observations are left unattributed.
- SU5. Store the reason for each unreliable interval in local history. Do not show PC percentage or rates while the most
  recent interval is unreliable. Claude Code does not expose other devices, so concurrent remote usage cannot always be
  distinguished when it coincides with local activity; the setting and picker disclose this limit. The PC amount remains
  an estimate, not device-level ground truth.
- SU6. Current rate uses reliable local observations from the latest 30 minutes and requires at least three intervals
  spanning 15 minutes. Average rate uses reliable observed intervals from the latest three hours and requires at least
  three intervals and 30 minutes of observed time. Unobserved gaps are excluded, never counted as zero.
- SU7. Trend compares the current 30-minute rate with the preceding 30-minute observation period. Use `↑`, `→`, or
  `↓`, with `STATUSLINE_USAGE_TREND_TOLERANCE` (default `0.2`) as the relative change required to move the arrow.
  Insufficient history displays `—`.
- SU8. On reset-time changes or usage decreases, reset that window's PC baseline and rates only. Missing fields, stale
  samples, missing session IDs/cost evidence, and plans without a five-hour window render dashes safely. A verified
  Ultra account retains its existing unlimited Session label.
- SU9. Do not show exhaustion estimates, usage-at-reset projections, risk labels, or universal usage thresholds.
  The average is descriptive and is never extrapolated.
- SU10. Serialize local tracker writes with a short-lived lock and atomically replace the state file. Tracker failures
  must not prevent the statusline from rendering. Preserve non-Claude statuslines and the existing simple Claude view.
- SU11. Set Claude Code's `refreshInterval` to 60 seconds so the local observation window can record inactivity and
  keep multiple local session heartbeats current without waiting for another assistant response.
- SU12. For a time-only sample invoked by a caching wrapper, skip the shared auto-continue rate-limit file write so
  an idle session cannot replace another session's more recent state.

## Validation cases

Tests cover account/PC display formatting, separate windows, normal use, intensive consumption, inactivity, rising and
falling trends, tolerance, local concurrency, account increases with no local activity (including another-device-like
input), session and weekly resets, downward corrections, missing windows, stale intervals, and insufficient history.

## Risks and limits

The input has no device identity. A concurrent remote device cannot be detected, and if it consumes usage while the
local session also incurs cost, the account-wide percentage delta remains contaminated. The tracker therefore skips
intervals it can identify as ambiguous and keeps the remaining PC figure explicitly approximate.
