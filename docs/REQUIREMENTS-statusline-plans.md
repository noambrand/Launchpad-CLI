# Requirements: the status bar names the plan as Anthropic does, and Session reads "unlimited" on Ultra

*Feature file: `source/statusline.mjs` (`planLabel`, `fieldUsage5h`). Tests: `UT_Statusline_Ultra.js`; the plan names
in `UT_Statusline_Plan.js` and `UT_Statusline_AgentTokens.js`. Sources: Anthropic's help center, "What is the Ultra
plan?" (support.claude.com/en/articles/17728952) and "Use Claude Code with your Pro, Max, or Ultra plan"
(support.claude.com/en/articles/11145838); Claude Code's status line page (code.claude.com/docs/en/statusline,
`rate_limits`).*

## Business intent

Anthropic renamed its plans: Max 20x is **Ultra** and Max 5x is **Max**. Verified Ultra accounts have no 5-hour limit,
only weekly ones, so Claude Code sends the status bar no 5-hour figure for them, and the Session part read
"-- undefined --" on every Ultra session. Noam (2026-12-02): keep the Session part and note that it is unlimited on
Ultra, in one word ("not so long (just unlimited)"); show the plans by their current names.

## Invariants

- PL1. Plan names, from `oauthAccount` in `.claude.json` (Claude Code still stores the old tier ids):
  `organizationType` `claude_max` with an `organizationRateLimitTier` that ends in `_20x` reads **Ultra**;
  `claude_max` with any other tier reads **Max**. Every other type reads as before: its name without `claude_`,
  first letter capital, plus the tier's trailing `<n>x` when it has one (`claude_pro` reads Pro, `claude_team` reads
  Team, a future `claude_ultra` reads Ultra). No `organizationType`: no plan part.
- PL2. The Session part, when Claude Code sends `rate_limits.five_hour`: the bar, percentage and reset as before,
  whatever the plan (an Ultra account that is not verified yet has a temporary 5-hour limit and shows it).
- PL3. The Session part, when no `rate_limits.five_hour` comes and the plan reads Ultra (PL1): `Session unlimited`.
- PL4. The Session part, when no `rate_limits.five_hour` comes and the plan is anything else or unknown:
  `Session -- undefined --`, as before.
- PL5. Nothing else changes: the Weekly part and its trial note, the token counts, the version, and the rate-limit
  state file for auto-continue (still written only when a 5-hour figure comes).

## Money and data consequences

- Display only. A wrong plan name or Session note misleads the person about their limits; no money, file or setting
  is touched.

## Out of scope

- Auto-continue for Ultra: with no 5-hour limit there is no 5-hour reset to wait for, and the weekly limit is days
  away. Auto-continue is unchanged.
- The separate weekly limit for Fable: Claude Code does not send per-model weekly windows to the status bar.
- Plans Anthropic adds or renames later.

## Known misuse paths

- An Ultra account that is not verified yet has a temporary 5-hour limit. Right after that window resets, Claude Code
  drops the 5-hour figure until Claude's next reply, so for that moment the bar reads "Session unlimited".
- Reading "unlimited" as no limits at all: the Weekly part still shows the weekly limit.
