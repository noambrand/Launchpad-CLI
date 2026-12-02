# Requirements: main tokens and agent tokens on the status bar's line 2

*Feature file: `source/statusline.mjs` (`fmtTokens`, `fieldTokens`, `lastCallTokens`, `agentTokens`,
`workflowTokens`, `fieldAgentTokens`, `LINE1`, `LINE2`). Tests: `UT_Statusline_AgentTokens.js` (AT1-AT6),
`UT_Statusline_WorkflowTokens.js` (AT7-AT9), `UT_Statusline_PlanFirst.js` (AT1, the plan first);
`UT_StatuslinePlan_MainTokens` in `UT_Statusline_Plan.js` (reads line 2). Sources: Claude Code's status line page (code.claude.com/docs/en/statusline: "Available data", "Context
window fields", "When the status line updates") and its sub-agents page (code.claude.com/docs/en/sub-agents: where
helper transcripts are kept). Where workflows keep their helpers and their totals (AT7-AT9) is not in the docs: it
was read from this PC's sessions (Claude Code 2.1.333 and 2.1.334) on 2026-12-02.*

## Business intent

The person sees how many tokens the session uses, and the helper agents Claude starts are part of that: a
session can look small on the bar while its helpers use far more. Noam (2026-12-02) asked for the helpers' tokens
as a plain number, added up as each helper finishes, with no change to how the bar works, and for both counts on
line 2 just before the plan ("Max 20x") instead of on line 1.

Noam (2026-12-02, after 3.9.3): "the agent count usage is not reliable, even after the agents finishes it does
not sum the same as what the runtime showed." The cause: helpers started by a workflow were never counted, and a
workflow's total is counted by Claude Code in its own way (AT7). agent tokens adds up the numbers Claude Code
shows for each helper and each workflow.

Noam (2026-12-02, after 3.9.4): "move the plan ( Ultra) before the Session". The plan opens line 2. Then, on a
session whose bar showed no agent tokens ("the agent tokens does not show"): show agent tokens from the start of
every session instead of hiding it until a helper runs (AT4); and "let do: main: 428K tokens | agents :0 tokens":
the two counts read `main: 428K tokens` and `agents: 0 tokens` (AT2, AT3).

## Invariants

- AT1. Line 2 reads, in this order: plan, Session, Weekly, main tokens, agent tokens, version. Each part that has
  nothing to show is left out, with its separator, so with no plan line 2 starts with Session. Line 1 holds no
  token count and no plan.
- AT2. **main tokens** is `context_window.total_input_tokens + context_window.total_output_tokens`, as Claude Code
  sends them: the size of the main conversation at Claude's last reply (input with cache reads and writes, plus
  that reply's output). It is not a running sum and drops after /compact. Shown as `main: <n> tokens`: <n> under
  1,000 as is, under 1,000,000 as whole thousands (`284K`), from 1,000,000 with one decimal (`1.2M`). It is left
  out when the sum is 0 (before Claude's first reply, or when the fields are absent).
- AT3. **agent tokens** adds up, over every file named `agent-*.jsonl` in `<transcript_path without .jsonl>/subagents/`
  (where Claude Code keeps each helper's transcript), that file's last line with `"type": "assistant"` and a
  `message.usage` object: `input_tokens + cache_creation_input_tokens + cache_read_input_tokens + output_tokens`.
  For a helper that finishes with a "finished" notice, that is the number Claude Code prints then (checked on this
  PC on 2026-12-02: 90 of 110 helpers that printed one; for the others see "Out of scope"). Helpers that never
  print one (team helpers, helpers started by other helpers, helpers stopped early) count the same way, and a
  helper still working counts with its latest call. A line whose `message.model` is `<synthetic>` (Claude Code
  writes those without calling the model) is skipped, and the line before it counts. Shown as `agents: <n> tokens`,
  formatted as in AT2. agent tokens is the sum of AT3 and AT7.
- AT4. agent tokens shows from the start of every session: `agents: 0 tokens` while no helper file (AT3) and no
  workflow run (AT7) gives a number, or when the sum is 0. It is left out only when `transcript_path` is absent or
  is not a `.jsonl` path (Claude Code sends one for every session; without it the bar cannot know the helpers).
- AT5. The bar never breaks on these files. A half-written last line, lines that are not JSON, lines of other
  types (a user line that mentions `"usage"` included), other files in the folder (`agent-*.meta.json`), and files
  that cannot be read are skipped. The script exits 0 and prints both lines.
- AT6. Each helper file is read from its end: the last 64 KB, and more of that file only when its last usage line
  lies further back. The status line writes no new file; the rate-limit state file for auto-continue is written
  as before.
- AT7. **Workflows.** Claude Code keeps the helpers of each workflow run in their own folder,
  `<transcript_path without .jsonl>/subagents/workflows/<run>/agent-*.jsonl`, and when a run ends (finished or
  stopped) it saves `<transcript_path without .jsonl>/workflows/<run>.json`, whose `totalTokens` is the number it
  shows for that run (checked on this PC: 17 of 17 saved runs equal the `<subagent_tokens>` of their notice).
  Claude Code counts a workflow's helper by its last reply as that reply starts to arrive, before its output is
  known, so that number is not the AT3 sum of the run's helpers. agent tokens adds, for each run: the saved
  `totalTokens` when the run has one; otherwise (the run is still working, or the saved file is missing or
  damaged, AT9) the sum over the run's `agent-*.jsonl` files of the last reply's
  `input_tokens + cache_creation_input_tokens + cache_read_input_tokens`, without `output_tokens`. The last reply
  is chosen as in AT3 (`<synthetic>` skipped) and each file is read as in AT6. Checked on this PC: for the
  finished runs in which no helper was started again, this sum is within 1% of Claude Code's number.
- AT8. Each run counts once. A saved file and a folder with the same `<run>` name are one run; a saved file with
  no folder counts its `totalTokens`; a folder with no saved file counts its helpers as in AT7. Files directly in
  `subagents/workflows/`, `journal.jsonl` and `agent-*.meta.json` in a run's folder, and folders in `workflows/`
  (Claude Code keeps its workflow scripts in `workflows/scripts/`) are skipped. The helper files of AT3 are only
  those directly in `subagents/`.
- AT9. A saved file that cannot be read, is not JSON, has no `totalTokens`, or whose `totalTokens` is not a whole
  number of 0 or more counts as missing: its run's folder counts instead (AT7). Saved files are read whole (the
  largest on this PC is 231 KB). The bar never breaks on them, as in AT5.

## Money and data consequences

- Display only. A wrong number misleads the person about how much a session used (for example, why the weekly
  limit fell quickly), but no money, file or setting is touched.
- A slow read would delay the bar. Claude Code cancels a status line run when the next update arrives, so the
  worst case is a bar that lags; measured: about 10 ms for a usual session, 90-126 ms for this PC's largest
  session (122 helpers, 360 MB of helper transcripts). Reading workflows (AT7-AT9) added no measurable time:
  234 ms with them and 242 ms without, for that session's whole run with Node's own start (about 105 ms).

## Out of scope

- Redrawing while Claude is idle. The bar redraws when Claude replies, and Claude replies to each helper's
  "finished" notice; Claude Code's `refreshInterval` setting is not set.
- A combined total: main tokens is the conversation's size now and drops after /compact, so a sum would shrink.
- Kivun Terminal's own status bar, and the Antigravity, Codex and Copilot bars.
- Helper transcripts Claude Code has deleted (after `cleanupPeriodDays`, 30 days by default) or that it keeps
  anywhere other than the session's `subagents` folder and its `subagents/workflows/<run>` folders.
- Matching Claude Code to the token for every helper. When a helper ends by handing its report back, Claude Code
  can print a little more than the helper's last reply: the larger of that reply and its own estimate made while
  the reply arrived, which it does not save (checked: 19 of 110 helpers, 18 to 2,485 tokens, under 1%; every one
  ended with a hand-back).
- Matching a workflow while it still runs. Until the run ends, the bar adds its helpers as in AT7, and Claude
  Code's own running total can differ, most when a helper was started again (after a usage limit, a stall or a
  retry); when the run ends, the bar shows Claude Code's number.
- A workflow helper that hands its report back and then goes on working writes the rest to a file directly in
  `subagents/`; it counts there (AT3) and in its run (AT7). One such file on this PC.

## Known misuse paths

- Reading main tokens as everything the session used so far. The README says what it is: the conversation's
  size at Claude's last reply.
- Comparing agent tokens with the Weekly percentage: the limit counts every request, and agent tokens is each
  helper's size at its end, so the two do not move together.
- A session resumed under a new session id starts agent tokens again from that id's helpers.
- Adding up every "finished" notice by hand. A helper that is sent another message and finishes again prints a
  new number that already includes the earlier one; the bar counts each helper once, with its latest number.
