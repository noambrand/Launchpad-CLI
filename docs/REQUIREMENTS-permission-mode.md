# Requirements: the Mode row (how much Claude may do without asking)

*Feature files: the "Mode:" row in section 3 of `source/folder-picker.hta` (and the generated `.html`).
Tests: `UT_Picker_PermissionMode.js`. Facts: Claude Code 2.1.337 `claude --help`, and the official pages
code.claude.com/docs/en/permission-modes and /cli-reference (read 2026-12-07).*

## Business intent

Noam, 2026-12-07: "Claude model and conversation should have the mode: auto mode on (default), and the other
options (manual mode on)/plan/dangerously skip permissions etc". Before Claude starts, the person picks how much it
may do on its own: work by itself with Claude Code's own safety check (Auto, the everyday choice), ask before each
action (Manual), only plan and change nothing until they approve (Plan), accept file edits without asking, or skip
every check. Inside the session Shift+Tab still moves between modes, as Claude Code always allows.

## Invariants

- PM1. Section 3 ("Claude model and conversation") has a **Mode:** row right under Model, above Effort (EF1) and
  Conversation (Noam, 2026-12-10: "order should be model, mode, effort, conversation"; it sat under Conversation in
  3.10.0),
  shown only while Claude is the agent (hidden for Codex, Copilot and Antigravity, like Claude's model choices).
  Radio group `flag-mode`, five choices in this order:
  `auto` "Auto", `manual` "Manual", `plan` "Plan", `acceptEdits` "Accept edits", `bypass` "Bypass permissions": the
  official names Claude Code uses for them (code.claude.com/docs/en/permission-modes, its mode line "auto mode on",
  "accept edits on", "bypass permissions on"; Noam, 2026-12-10: "mode needs to be writen like the offical way user
  knew it by"). Each choice's tooltip says what it does in plain words. While `bypass` is picked, a red line under the row (`mode-warning`) says what
  it does; otherwise that line is hidden. The row's label is `mode-lbl` and its choices sit in `claude-mode`; clicking a
  choice calls `updateFlagPreview()`.
- PM2. The flag each choice adds to the Claude command, after `--model X` and before the effort flag (EF2), the
  conversation flag and the Custom text; "Will run" shows the same:
  `auto` → `--permission-mode auto`; `manual` → `--permission-mode default`; `plan` → `--permission-mode plan`;
  `acceptEdits` → `--permission-mode acceptEdits`; `bypass` → `--dangerously-skip-permissions`.
  (`default` rather than its newer name `manual`, so older Claude Code versions accept it too.)
- PM3. Claude never gets two modes. When the Custom text holds `--permission-mode` or
  `--dangerously-skip-permissions`, the row adds nothing and the Custom text decides.
- PM4. The picker opens on **Auto** for the Default profile, every time, whatever was used last (as the model opens
  on Opus). A named profile opens on the mode it was last launched with, except `bypass`, which no profile keeps.
  A profile saved on Auto gets no new field, so its saved fields stay exactly as v3.2.2 wrote them; any other
  remembered mode is saved as `"mode"` in that profile.
- PM5. `config.txt` `CLAUDE_FLAGS` (read by right-click "Open with" launches) gets the row's flag for `auto`,
  `manual`, `plan` and `acceptEdits`, right after the model. `bypass` is never written to `config.txt`, and then
  `CLAUDE_FLAGS` holds no mode flag: it goes only into the one-launch file `kivun-claude-flags.txt` (before the
  conversation flag when there is one, so the launch runs in the order "Will run" shows), which the launcher applies to that launch and deletes. With no
  conversation choice and no `bypass`, no one-launch file is written, as before.
- PM6. A `--permission-mode <m>` already in a profile's saved Custom text (the old "Auto-accept file edits" quick
  option put `--permission-mode acceptEdits` there), for one of the four modes of PM2, moves into the row when the
  profile opens and leaves the Custom text. The quick option "+ Auto-accept file edits" is gone: the row holds it ("Accept edits").
- PM7. A `--permission-mode <m>` in `config.txt` never shows up in the Custom box when the picker reads
  `config.txt` (first-run migration to a Default profile, and any read of `CLAUDE_FLAGS`).

## Money and data consequences

- Wrong: Claude starts with all checks off when the person didn't ask for it. It can delete or overwrite files and
  run any command in their folder. PM4 and PM5 keep `bypass` to the one launch where it was picked; it is never the
  default, never remembered, never reaches right-click launches.
- Wrong: Claude does not start. Two different mode flags, or a mode the installed Claude Code doesn't know, stop it
  at launch: PM3 sends one at most; PM2 uses `default` for Manual. `auto` needs Claude Code 2.1 or later with
  auto mode (Launchpad keeps Claude Code updated).
- Wrong: a Codex, Copilot or Antigravity launch gets a Claude flag. PM1 hides the row for them and their commands
  are built apart (unchanged).

## Out of scope

- Whether auto mode is open to the person's plan or model. Claude Code decides: when auto isn't available it starts
  in Manual by itself (permission-modes page). The picker does not check the plan.
- Adding "Bypass permissions" to the in-session Shift+Tab cycle (`--allow-dangerously-skip-permissions`):
  not added, so it appears only when picked here.
- The Mac launcher (no picker window; it reads `CLAUDE_FLAGS` from its own config file as before).
- The `dontAsk` mode (meant for scripted runs).
- `--dangerously-skip-permissions` typed by hand into Custom: Custom text is saved and reused as before (power users).

## Known misuse paths

- Picking "Bypass permissions" for daily work to stop the questions. The red line under the row says what
  it does; Auto is the everyday answer to "too many questions" and is the default.
- Typing a mode in Custom and wondering why the row has no effect: PM3, the Custom text wins; "Will run" shows it.
- Expecting the Default profile to remember Plan from yesterday: PM4, it opens on Auto, like the model on Opus. A
  named profile remembers.
