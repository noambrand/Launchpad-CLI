# Claude Code statusline: account-wide usage rates

Feature: `source/statusline.mjs` with pure sampling logic in `source/statusline-usage.cjs`.
Tests: `source/test/UT_Statusline_UsageIntelligence.js`.

## Requirements

- SU1. Keep the existing simple statusline as the default. Detailed account-wide usage stays opt-in through the
  checkbox in Advanced options and uses separate colors for Session and Weekly.
- SU2. In detailed mode, show `Session: 81% | 12.4%/h | 1.1%/h avg | ↑` and
  `Weekly: 11% | 1.8%/h | 0.4%/h avg | →`, with live values. Until history supports a current rate, show only the
  account percentage, such as `Weekly: 15%`, without placeholder fields. Rates are percentage points of the account-wide
  allowance per hour. Do not show PC estimates or forecasts.
- SU12. Detailed mode keeps the reset time of the simple mode, with the same wording and the PC's local time, as the
  last field of each window: `Weekly: 34% | 0.4%/h | 0.3%/h avg | → | resets in 3d11h (Sat Dec 26 03:00)`. It shows from
  the first render, before any rate is known (`Weekly: 34% | resets in 3d11h (Sat Dec 26 03:00)`). The Session reset
  follows the simple mode's rule and is never later than the weekly one. A window without a reset time, or an unlimited
  Session, shows no reset field. A trial-end note stays after the reset.
- SU3. Read account-wide `rate_limits.five_hour` and `rate_limits.seven_day` percentages and reset timestamps from
  Claude Code's statusline JSON. Keep independent, timestamped histories for each window and each Claude session on
  disk. This prevents sessions with different cached account snapshots from resetting one another's samples. Use no
  network calls.
- SU4. Rates describe the account total across Claude sessions and devices. Do not claim to identify which PC or
  session consumed allowance.
- SU5. Current rate uses samples in the latest 30 minutes and requires at least three intervals spanning 15 minutes.
  Do not bridge observation gaps longer than 15 minutes.
- SU6. Average rate uses observed intervals from the latest three hours and requires at least three intervals and
  30 minutes of observed time. Exclude unobserved gaps rather than treating them as zero. Do not extrapolate the average.
- SU7. Trend compares the current 30-minute rate with the preceding 30-minute period. Use `↑`, `→`, or `↓`, with
  `STATUSLINE_USAGE_TREND_TOLERANCE` (default `0.2`) as the relative change required to move the arrow. Insufficient
  history displays `—`.
- SU8. A reset-time change, percentage decrease, or clock rollback reinitializes only the affected window. A schema
  change discards old PC-attribution history. Missing fields, plans without a five-hour window, and stale samples are
  handled safely; an Ultra account retains its existing unlimited Session label.
- SU9. Serialize local tracker writes with a short-lived lock and atomically replace the state file. Tracker failures
  must not prevent rendering. Preserve non-Claude statuslines and the existing simple Claude view.
- SU10. Set Claude Code's `refreshInterval` to 60 seconds so samples continue during inactivity. For a timed refresh
  invoked by the caching wrapper, skip the shared auto-continue rate-limit file write.
- SU11. Do not show estimated exhaustion time, projected usage at reset, risk labels, or universal usage thresholds.

## Validation cases

Tests cover separate session and weekly totals/rates, normal and intensive consumption, inactivity, trend changes,
configured tolerance, account usage without local cost/session evidence, resets, downward corrections, clock rollback,
missing windows, stale and long-gap samples, insufficient history, and migration away from PC-attribution data.
The reset time in detailed mode (SU12) is tested on the rendered bar in `source/test/UT_Statusline_DetailedReset.js`.
