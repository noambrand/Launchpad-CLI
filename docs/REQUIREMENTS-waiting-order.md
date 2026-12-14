# Requirements: the tabs that wait for you are numbered in the order they started waiting (Windows)

*Feature files: `source/waiting-order.js` (Claude Code's hooks call it), `source/configure-waiting-order.js` (adds and
removes the hooks), two modes of Launchpad's signed program `LaunchpadPicker.exe` (`picker-app/TabTitles.cs`), the
launcher `source/claudecode-launchpad.bat`, the "Number the tabs that wait for me" tick in `source/folder-picker.hta`
(and the generated `.html`), `WAITING_ORDER` in `config.txt`, the installer. Tests: `UT_WaitingOrder.js`,
`UT_WaitingOrder_Launcher.js`, `UT_WaitingOrder_Install.js`, `UT_WaitingOrder_Picker.js`, `UT_WaitingOrder_Program.js`.*

## Business intent

A user wrote to Noam on 2026-12-14: the voice alert when a project waits is exactly what was missing when working on
several projects at once; next, show in the tab how long it has been waiting, to know where to jump first. Noam chose a
number: "(1)" on the tab that has waited longest, "(2)", "(3)" and so on for the others, and then the hour it started
waiting next to the bell ("it would be good if the hour is next to the bell"). The number says where to go first at a
glance; the hour says how long. When a tab is answered, the tabs behind it move up, so "(1)" is always the next one to
look at.

Checked on this PC on 2026-12-14 (Windows Terminal 1.25, Claude Code 2.1.346), before any code: with the tab name locked
as Launchpad sets it today (`suppressApplicationTitle`), nothing can change it while Claude runs. A tab opened with
`new-tab --useApplicationTitle` and `CLAUDE_CODE_DISABLE_TERMINAL_TITLE=1` keeps the name Launchpad gives it, and a
program outside the tab that joins the tab's console can set a new name ("(2) name" showed and stayed). Without that
variable Claude Code renames the tab "✳ Claude Code". Claude Code's hooks run in a console of their own (a hook that set its
console's name left the tab name unchanged), so the rename has to join the tab's console from outside.

## Invariants

- WO1. **What shows.** Every Claude Code tab that Launchpad opened in Windows Terminal shows, while Claude waits for the
  person, the hour it started waiting and its place in line before its name: `13:05 (1) ` and the name on the tab that
  has waited longest, `13:20 (2) ` on the next, and so on, with no gaps and no repeats in the numbers. The hour is the
  PC's local time in 24-hour `HH:MM`, as the status bar writes times; it sits first in the name, next to the bell that
  Windows Terminal puts on a tab that needs you. A tab that is not waiting shows only its name, exactly the name Launchpad gives
  it today (the folder name between two invisible U+200B characters).
- WO2. **When a tab starts waiting.** At the first of these since it last worked: the turn ends (Stop); the turn ends on an
  error other than the usage limit (StopFailure whose `error` is not `rate_limit`); Claude asks for a permission
  (PermissionRequest); Claude asks a question or wants a plan approved (PreToolUse whose `tool_name` is `AskUserQuestion` or
  `ExitPlanMode`); a notification that the person is needed (Notification whose `notification_type` is `permission_prompt`,
  `idle_prompt`, `agent_needs_input`, `elicitation_dialog` or `elicitation_url_dialog`). The tab's place in line is the
  time of that first event: a later one while it already waits (the idle notification a minute after the turn ended)
  keeps the earlier time, so the tab does not move back in line.
- WO3. **When it stops waiting.** The person sends a message (UserPromptSubmit), or Claude carries on (PreToolUse of any
  other tool, PostToolUse, PostToolUseFailure, Notification `quota_auto_resume_fired`). The tab loses its number at once
  and every tab behind it moves up one. A turn that ends on the usage limit (StopFailure with `rate_limit`) also takes the
  number away: the tab waits for the limit, not for the person. Any other event changes nothing.
- WO4. **A tab that ends.** When the session ends (SessionEnd), or its tab is gone (the tab's first program is no longer
  running), the tab leaves the line and the tabs behind it move up. A session that ends gets its plain name back in its
  tab. A gone tab is found and removed at the next change of the line in any tab.
- WO5. **Only its own tab.** A new name is written only into the tab recorded for that session: the program Windows
  Terminal started in that tab (the launcher's `cmd.exe`, whose parent is `WindowsTerminal.exe`), and only while that
  program is still running with that parent. A process number that now belongs to another program is never renamed; that
  tab is dropped instead. No other window is ever touched.
- WO6. **The name stays Launchpad's.** Launchpad's Claude tabs start with Windows Terminal letting the tab's programs set
  its name (`--useApplicationTitle` on that tab only) and with Claude Code's own tab names off
  (`CLAUDE_CODE_DISABLE_TERMINAL_TITLE=1`). The launcher's own `title` inside the tab sets the same name Launchpad gave the
  tab, so the tab never shows "ClaudeCode Launchpad CLI" or Claude Code's name. When Claude ends and the tab drops to the
  command prompt, the tab keeps its name.
- WO7. **Auto-continue still finds the tab.** A numbered name (hour, number, name) ends with the same marked name, so the auto-continue
  watcher's match by name (exact, starts with, ends with) still finds only that tab's window.
- WO8. **The switch.** The tick "Number the tabs that wait for me" sits in Sound alerts, under Tabs, below "Mark the tab
  that needs me". It is on by default and saves at once as `WAITING_ORDER=true|false` in `config.txt`; a missing line means
  on. Off: tabs opened afterwards open exactly as before this feature (name locked), the hooks change nothing, and unticking
  puts every open tab's name back without its number. On again: tabs opened afterwards are numbered; tabs opened while it
  was off keep their locked name until they are opened again.
- WO9. **Only where it works.** Windows, Claude Code tabs that Launchpad opened in Windows Terminal. Not Codex, Copilot or
  Antigravity tabs, not the plain command window used when Windows Terminal is missing, not macOS, and not a Claude Code
  started outside Launchpad (its environment has no `LAUNCHPAD_TAB_TITLE`). When `waiting-order.js` is not installed next
  to the launcher, the launcher runs exactly as before this feature.
- WO10. **Never in the way.** The hooks run in the background, print nothing and never fail or slow a turn; any error
  means no number change, and the tab keeps a correct name or its plain name, never a number that belongs to another tab
  on purpose. Launchpad's signed program starts only when the line changes (a tab starts or stops waiting, ends, or is
  found gone), not on every tool call.
- WO11. **One current line.** Two tabs that change at the same moment never leave an older line on the screen over a newer
  one: the line is worked out and written while holding a lock, from the records as they are at that moment.
- WO12. **New sessions.** A session that has not waited yet has no number, including a tab reopened after a restart.
- WO13. **Installer.** The installer adds the hooks to `~/.claude/settings.json` (every other setting and hook stays),
  copies `waiting-order.js` and `configure-waiting-order.js`, and writes `WAITING_ORDER=true` into a new `config.txt`.
  Uninstalling removes only these hooks.

## Interfaces

- `node waiting-order.js hook`: one Claude Code event as JSON on stdin (`hook_event_name`, `session_id`, `cwd`,
  `tool_name`, `notification_type`, `error`). Reads `LAUNCHPAD_TAB_TITLE` from its environment; without it, does nothing.
- `node waiting-order.js clear`: puts back every recorded tab's plain name and removes the records (the picker's untick).
- Records: `%LOCALAPPDATA%\LaunchpadAI\waiting\<session id>.json` with `{"session", "name", "tab", "since"}`: the plain
  name, the tab's program number, and the time it started waiting in milliseconds (`null` when not waiting).
- `LaunchpadPicker.exe --tab-of <process number>`: prints the number of the program Windows Terminal started in the tab
  that this process runs in (its first ancestor whose parent is `WindowsTerminal.exe`), exit 0; prints nothing and exits 1
  when there is none.
- `LaunchpadPicker.exe --tab-titles <file>`: the file holds lines `<process number><TAB><name>` (UTF-8). For each line,
  only when that process is running, is `cmd.exe` and its parent is `WindowsTerminal.exe`, it joins that console and sets
  the name; it writes `<process number><TAB>ok|gone|fail` lines to `<file>.out` and exits 0.
- When the line changes, the hook hands the program the whole line: one line for every recorded tab with the name it
  should show now, plus the plain name for a session that just ended.
- Tests only: `LAUNCHPAD_TEST_WO_PLAN=<file>` makes the hook write that whole line (the same lines as `--tab-titles`)
  to that file instead of starting the program, and `LAUNCHPAD_TEST_WO_TAB=<number>` stands in for `--tab-of`; with
  `LAUNCHPAD_TEST_WO_ALIVE=<numbers, comma separated>` only those tab numbers count as still running.

## Money and data consequences

- A wrong number sends the person to the wrong tab first: a few seconds lost, and a project left waiting longer.
- A rename of the wrong window would change another program's title: WO5 makes that impossible by checking the program and
  its parent before every rename.
- A tab that loses its project name (shows "ClaudeCode Launchpad CLI" or "✳ Claude Code") is harder to find among
  several: WO6 keeps the name.
- Nothing is sent anywhere and no file outside `%LOCALAPPDATA%\LaunchpadAI\waiting\` and `~/.claude/settings.json` (the
  hooks) is written.

## Out of scope

- A running count of minutes in the tab (the hour stays fixed; nothing in the tab ticks).
- Codex, Copilot and Antigravity tabs; macOS; the plain command window.
- Renaming a tab that was opened before this version or while the switch was off (its name is locked by Windows Terminal).
- Sorting or moving the tabs themselves.

## Known misuse paths

- The person renames a tab by hand in Windows Terminal: Windows Terminal then keeps that name and the number does not show
  in it. Nothing breaks.
- Claude is closed with the tab's X while it waits: the session may end without SessionEnd; the tab leaves the line at the
  next change of the line (WO4).
- Two Launchpad windows: the line covers every Launchpad Claude tab in every window.
