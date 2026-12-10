# Requirements: the Effort row (how long Claude thinks before it answers)

*Feature files: the "Effort:" row in section 3 of `source/folder-picker.hta` (and the generated `.html`).
Tests: `UT_Picker_Effort.js`. Facts: Claude Code 2.1.341 `claude --help` ("--effort <level>  Effort level for the
current session (low, medium, high, xhigh, max)"); runs on 2026-12-10: Haiku, Sonnet and Opus each start with every
level, and an unknown value only prints "Unknown --effort value ... ignoring it and using the default effort"; the
official page code.claude.com/docs/en/model-config (read 2026-12-10): with no `--effort`, the level comes from the
`CLAUDE_CODE_EFFORT_LEVEL` variable, else the level saved with `/effort` for that model, else the model's own default
(medium for Opus, Sonnet and Haiku 5.5); `--effort` beats a saved level; within a level the model decides per step
how much to think.*

## Business intent

Noam, 2026-12-10: "in Claude model and conversation part the effort level does not exist and should have"; "order
should be model, mode, effort, conversation"; "claude decided should be last, not sure that realy works"; in 3.12.0:
"defult effrort should be extra high (xhigh)". Before Claude starts, the person picks how hard it thinks before
answering, from Low for quick answers to Max for the hardest jobs; Extra high is picked. Until now the only way was the "+ High effort" quick
option inside Advanced options, which most people never open. Inside the session `/effort` still changes it, as
Claude Code always allows.

## Invariants

- EF1. Section 3 ("Claude model and conversation") has an **Effort:** row right under Mode and above Conversation,
  shown only while Claude is the agent (hidden for Codex, Copilot and Antigravity, like Claude's model choices).
  Radio group `flag-effort`, five choices in this order: `low` "Low (fastest)", `medium` "Medium", `high` "High",
  `xhigh` "Extra high" (picked), `max` "Max (most thorough)". There is no "no level" choice: with no level sent,
  Claude Code does not choose one per job, and a second "default" next to Extra high would confuse (3.11.0's "Default"
  choice is gone). Its explanation sits behind the row's "?" (HT1). The row's label is `effort-lbl` and its choices sit
  in `claude-effort`; clicking a choice calls `updateFlagPreview()`.
- EF2. Every Claude launch gets `--effort <value>` after `--model X` and the Mode flag (PM2), before the conversation
  flag and the Custom text, in the order the rows read. "Will run" shows the same.
- EF3. Claude never gets two effort levels. When the Custom text holds `--effort`, the row adds nothing and the
  Custom text decides.
- EF4. The picker opens on **Extra high** for the Default profile, every time, whatever was used last (as the model
  opens on Opus and the mode on Auto). A named profile opens on the effort it was last launched with. A profile saved
  on Extra high gets no `effort` field; any other level is saved as `"effort"` in that profile. A profile with no
  `effort` field (also one saved on 3.11.0's Default) opens on Extra high.
- EF5. `config.txt` `CLAUDE_FLAGS` (read by right-click "Open with" launches) gets the row's `--effort <value>` after
  the model and the mode, so a right-click launch thinks as hard as the last picker launch.
- EF6. A `--effort <value>` in a profile's saved Custom text (the "+ High effort" quick option put `--effort high`
  there), for one of the five levels of EF1, moves into the row when the profile opens and leaves the Custom text.
  The quick option "+ High effort" is gone: the row holds it.
- EF7. A `--effort <value>` in `config.txt` never shows up in the Custom box when the picker reads `config.txt`
  (first-run migration to a Default profile, and any read of `CLAUDE_FLAGS`).
- EF8. A Codex, Copilot or Antigravity launch never gets the row's `--effort`: their commands are built apart, as
  before.

## Money and data consequences

- Wrong: a high level stays on without the person noticing. Each answer takes longer and uses more of their plan's
  usage limit, and the 5-hour limit comes sooner. Extra high is Noam's chosen default; the row shows the level before
  every launch, and Low or Medium is one click.
- Wrong: the person believes Claude picks the level per job. There is no such choice (EF1).
- Wrong: Claude does not start. Not possible from this row: every model accepts every level, and an unknown value is
  ignored with a warning (Claude Code 2.1.341). EF3 still sends one level at most.
- Wrong: a Codex, Copilot or Antigravity launch gets a Claude flag. EF1 hides the row for them; EF8.

## Out of scope

- Codex's own reasoning effort, and Copilot's and Antigravity's: their options stay in their Custom boxes.
- The Mac launcher (no picker window; it reads `CLAUDE_FLAGS` from its own config file as before).
- The v1.4.3 clean-up that removes `--effort low` from saved Custom text on every load stays as it is; a profile whose
  Custom text held `--effort low` therefore opens on Extra high.
- A level saved with `/effort` inside Claude Code: the launcher's `--effort` outranks it (Claude Code's order).
- A `CLAUDE_CODE_EFFORT_LEVEL` variable set by the person outranks `--effort` (Claude Code's order); the picker does
  not read or change it.

## Known misuse paths

- Picking Max for every job "to get the best answers". The explanation behind the row's "?" says higher levels are
  slower and use more of the usage limit.
- Typing `--effort` in Custom and wondering why the row has no effect: EF3, the Custom text wins; "Will run" shows it.
- Expecting the Default profile to remember High from yesterday: EF4, it opens on Extra high. A named profile remembers.
