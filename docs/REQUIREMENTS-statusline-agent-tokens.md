# Requirements: main tokens and agent tokens on the status bar's line 2

*Feature file: `source/statusline.mjs` (`fmtTokens`, `fieldTokens`, `lastCallTokens`, `agentTokens`,
`fieldAgentTokens`, `LINE1`, `LINE2`). Tests: `UT_Statusline_AgentTokens.js`; `UT_StatuslinePlan_MainTokens` in
`UT_Statusline_Plan.js` (reads line 2). Sources: Claude Code's status line page
(code.claude.com/docs/en/statusline: "Available data", "Context window fields", "When the status line updates")
and its sub-agents page (code.claude.com/docs/en/sub-agents: where helper transcripts are kept).*

## Business intent

The person sees how many tokens the session uses, and the helper agents Claude starts are part of that: a
session can look small on the bar while its helpers use far more. Noam (2026-12-02) asked for the helpers' tokens
as a plain number, added up as each helper finishes, with no change to how the bar works, and for both counts on
line 2 just before the plan ("Max 20x") instead of on line 1.

## Invariants

- AT1. Line 2 reads, in this order: Session, Weekly, main tokens, agent tokens, plan, version. Each part that has
  nothing to show is left out, with its separator. Line 1 holds no token count.
- AT2. **main tokens** is `context_window.total_input_tokens + context_window.total_output_tokens`, as Claude Code
  sends them: the size of the main conversation at Claude's last reply (input with cache reads and writes, plus
  that reply's output). It is not a running sum and drops after /compact. Shown as `main tokens:<n>`: under
  1,000 as is, under 1,000,000 as whole thousands (`284K`), from 1,000,000 with one decimal (`1.2M`). It is left
  out when the sum is 0 (before Claude's first reply, or when the fields are absent).
- AT3. **agent tokens** adds up, over every file named `agent-*.jsonl` in `<transcript_path without .jsonl>/subagents/`
  (where Claude Code keeps each helper's transcript), that file's last line with `"type": "assistant"` and a
  `message.usage` object: `input_tokens + cache_creation_input_tokens + cache_read_input_tokens + output_tokens`.
  For a helper that finishes with a "finished" notice, that is the number Claude Code prints then (checked on this
  PC: for the 11 helpers of one session that printed one, the bar's sum equals theirs to the token). Helpers that
  never print one (team helpers, helpers started by other helpers, helpers stopped early) count the same way, and
  a helper still working counts with its latest call. A line whose `message.model` is `<synthetic>` (Claude Code
  writes those without calling the model) is skipped, and the line before it counts. Shown as `agent tokens:<n>`,
  formatted as in AT2.
- AT4. agent tokens is left out when `transcript_path` is absent or is not a `.jsonl` path, when the `subagents`
  folder is missing or holds no `agent-*.jsonl` file, or when the sum is 0.
- AT5. The bar never breaks on these files. A half-written last line, lines that are not JSON, lines of other
  types (a user line that mentions `"usage"` included), other files in the folder (`agent-*.meta.json`), and files
  that cannot be read are skipped. The script exits 0 and prints both lines.
- AT6. Each helper file is read from its end: the last 64 KB, and more of that file only when its last usage line
  lies further back. The status line writes no new file; the rate-limit state file for auto-continue is written
  as before.

## Money and data consequences

- Display only. A wrong number misleads the person about how much a session used (for example, why the weekly
  limit fell quickly), but no money, file or setting is touched.
- A slow read would delay the bar. Claude Code cancels a status line run when the next update arrives, so the
  worst case is a bar that lags; measured: about 10 ms for a usual session, 90-126 ms for this PC's largest
  session (122 helpers, 360 MB of helper transcripts).

## Out of scope

- Redrawing while Claude is idle. The bar redraws when Claude replies, and Claude replies to each helper's
  "finished" notice; Claude Code's `refreshInterval` setting is not set.
- A combined total: main tokens is the conversation's size now and drops after /compact, so a sum would shrink.
- Kivun Terminal's own status bar, and the Antigravity, Codex and Copilot bars.
- Helper transcripts Claude Code has deleted (after `cleanupPeriodDays`, 30 days by default) or that it keeps
  anywhere other than the session's `subagents` folder.

## Known misuse paths

- Reading main tokens as everything the session used so far. The README says what it is: the conversation's
  size at Claude's last reply.
- Comparing agent tokens with the Weekly percentage: the limit counts every request, and agent tokens is each
  helper's size at its end, so the two do not move together.
- A session resumed under a new session id starts agent tokens again from that id's helpers.
