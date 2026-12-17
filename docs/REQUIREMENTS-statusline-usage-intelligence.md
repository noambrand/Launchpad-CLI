# Statusline usage rates, forecasts, and local estimates

Feature: `source/statusline.mjs`. Tests: `source/test/UT_Statusline_UsageIntelligence.js`.

## Requirements

- SU1. New installs default to the current simple statusline (`STATUSLINE_USAGE_DETAILS=false`). The detailed usage view is opt-in through a new checkbox in the Launchpad picker’s Advanced options. Keep the existing two-line statusline, context, plan, token, and reset information in both modes.
- SU1a. When detailed usage is enabled, show Session and Weekly labels in distinct ANSI colors. The option is global to Launchpad's installed statusline and applies on its next render; it does not affect non-Claude agents.
- SU2. For each available `rate_limits.five_hour` and `rate_limits.seven_day` window, persist timestamped `used_percentage` samples locally under the Claude config directory. Do not make network/API calls.
- SU3. Calculate separate rates in percentage points per hour from samples within each window's rolling five-hour or seven-day observation period. Smooth short-term variation with a least-squares trend. Require at least three samples spanning ten minutes; otherwise show no rate or forecast.
- SU4. Discard history on a reset-time change, timestamp rollback, or usage decrease. Prune samples outside the observation period. Do not report a negative rate or forecast from stale/missing data.
- SU5. Estimate this PC's observed usage as the sum of account-wide percentage increases seen by this local tracker since it began tracking the current allowance window. Label it `PC est.` and `tracked`. Claude Code does not identify which PC/session caused an increase, so this estimate is approximate and can include activity elsewhere on the account. It is not total PC usage since reset when tracking began mid-window.
- SU6. With a reliable positive rate and known future reset, show rate, estimated time to exhaustion, projected total usage at reset, and a risk label. Risk is based on projected additional use divided by current remaining allowance. Warning and critical ratios are configurable with `KIVUN_SL_RISK_WARNING_RATIO` and `KIVUN_SL_RISK_CRITICAL_RATIO`; defaults are 0.8 and 1.0.
- SU7. Do not show forecasts for zero/negative rates, insufficient history, missing reset times, missing rate-limit windows, or an exhausted allowance. Plans without a five-hour window remain supported; verified Ultra continues to show Session unlimited when identifiable.
- SU8. Keep local writes best-effort and atomic. Corrupt or missing history must not prevent the statusline from rendering.

## Validation cases

Tests cover normal and critical projections, warning configuration, zero rate, insufficient and stale history, reset/decrease handling, missing windows, and independent five-hour/seven-day values. Tests use isolated home/config directories and synthetic history; they do not access live usage data.

## Risks and limits

Another computer or another local session can change the account-wide percentage between samples, contaminating the PC estimate and rate. A percentage correction downward resets the local baseline. Risk projections assume the current smoothed rate continues until reset. Incorrect labels or rates could lead a user to change work unnecessarily; missing or unreliable data therefore suppresses forecasts.
