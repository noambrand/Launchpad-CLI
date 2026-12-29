# Requirements: the tabs that wait for you show a green or yellow dot and the hour (Windows)

*Feature files: `source/waiting-order.js` (Claude Code's hooks call it), `source/configure-waiting-order.js` (adds and
removes the hooks), two modes of Launchpad's signed program `LaunchpadPicker.exe` (`picker-app/TabTitles.cs`), the launcher
`source/claudecode-launchpad.bat`, the "Show the hour and a color on tabs that wait for me" tick in
`source/folder-picker.hta` (and the generated `.html`), `WAITING_ORDER` in `config.txt`, the installer.
Tests: `UT_WaitingOrder.js`, `UT_WaitingOrder_Launcher.js`, `UT_WaitingOrder_Install.js`, `UT_WaitingOrder_Picker.js`,
`UT_WaitingOrder_Program.js`, `UT_TabColors.js`.*

## Business intent

A user wrote to Noam on 2026-12-14: the voice alert when a project waits is exactly what was missing when working on
several projects at once; next, show in the tab how long it has been waiting, to know where to jump first. Noam chose a
number: "(1)" on the tab that has waited longest, "(2)", "(3)" and so on for the others, and then the hour it started
waiting next to the bell ("it would be good if the hour is next to the bell"). The number says where to go first at a
glance; the hour says how long. When a tab is answered, the tabs behind it move up, so "(1)" is always the next one to
look at. (That was 3.19.0.)

Noam on 2026-12-29, after using it: the number is not needed; the hour is good and stays until you answer; the tabs could
have a color, they are all black; the tab you are on turns blue and that helps. A user suggested the two colors in the
discussion under a post: green = finished, yellow = waiting on a prompt, "then you know at a glance without opening the
tab". Noam asked whether the bell could have the color instead of a dot: Windows Terminal draws its bell in the tab's text
color and gives no way to change it alone (`TabHeaderControl.xaml`, release 1.25). Coloring the whole tab was built and
photographed: Windows Terminal draws a tab that is not open at 30% strength with no setting for it (`Tab.cpp`,
`with_alpha(77)`), so on the black strip yellow comes out brown and pure white comes out gray. Noam saw the photos
(`docs/STEP0-results-tab-colors.md`) and chose a bright dot before the hour, with the tabs staying black.

Checked on this PC on 2026-12-14 (Windows Terminal 1.25, Claude Code 2.1.346), before any code: with the tab name locked
as Launchpad sets it today (`suppressApplicationTitle`), nothing can change it while Claude runs. A tab opened with
`new-tab --useApplicationTitle` and `CLAUDE_CODE_DISABLE_TERMINAL_TITLE=1` keeps the name Launchpad gives it, and a
program outside the tab that joins the tab's console can set a new name ("(2) name" showed and stayed). Without that
variable Claude Code renames the tab "✳ Claude Code". Claude Code's hooks run in a console of their own (a hook that set its
console's name left the tab name unchanged), so the rename has to join the tab's console from outside.

## Invariants

- WO1. **What shows.** Every Claude Code tab that Launchpad opened in Windows Terminal shows, while Claude waits for the
  person, a dot and the hour it started waiting before its name: `🟢 13:05 ` or `🟡 13:05 ` (WO14) and the name. No number.
  The hour is the PC's local time in 24-hour `HH:MM`, as the status bar writes times. The dot comes first, next to the bell
  that Windows Terminal puts on a tab that needs you, so it still shows when the tab is too narrow for the name. A tab that
  is not waiting shows only its name, exactly the name Launchpad gives it today (the folder name between two invisible
  U+200B characters).
- WO2. **When a tab starts waiting.** At the first of these since it last worked: the turn ends (Stop); the turn ends on an
  error other than the usage limit (StopFailure whose `error` is not `rate_limit`); Claude asks for a permission
  (PermissionRequest); Claude asks a question or wants a plan approved (PreToolUse whose `tool_name` is `AskUserQuestion` or
  `ExitPlanMode`); a notification that the person is needed (Notification whose `notification_type` is `permission_prompt`,
  `idle_prompt`, `agent_needs_input`, `elicitation_dialog` or `elicitation_url_dialog`). The hour is the time of that
  first event: a later one while it already waits (the idle notification a minute after the turn ended) keeps the earlier
  hour.
- WO3. **When it stops waiting.** The person sends a message (UserPromptSubmit), or Claude carries on (PreToolUse of any
  other tool, PostToolUse, PostToolUseFailure, Notification `quota_auto_resume_fired`). The tab loses its dot and its hour
  at once; the other tabs do not change. Opening the tab, or looking at it, takes neither away. A turn that ends on the
  usage limit (StopFailure with `rate_limit`) also takes both away: the tab waits for the limit, not for the person.
  Any other event changes nothing.
- WO4. **A tab that ends.** A session that ends (SessionEnd) gets its plain name back in its tab. A tab that is gone (its
  first program is no longer running) is found at the next change in any tab, and is not touched again.
- WO5. **Only its own tab.** A new name is written only into the tab recorded for that session: the program Windows
  Terminal started in that tab (the launcher's `cmd.exe`, whose parent is `WindowsTerminal.exe`), and only while that
  program is still running with that parent. A process number that now belongs to another program is never renamed; that
  tab is dropped instead. No other window is ever touched.
- WO6. **The name stays Launchpad's.** Launchpad's Claude tabs start with Windows Terminal letting the tab's programs set
  its name (`--useApplicationTitle` on that tab only) and with Claude Code's own tab names off
  (`CLAUDE_CODE_DISABLE_TERMINAL_TITLE=1`). The launcher's own `title` inside the tab sets the same name Launchpad gave the
  tab, so the tab never shows "ClaudeCode Launchpad CLI" or Claude Code's name. When Claude ends and the tab drops to the
  command prompt, the tab keeps its name.
- WO7. **Auto-continue still finds the tab.** A waiting tab's name (dot, hour, name) ends with the same marked name, so the auto-continue
  watcher's match by name (exact, starts with, ends with) still finds only that tab's window.
- WO8. **The switch.** The tick "Show the hour and a color on tabs that wait for me" sits in Sound alerts, under Tabs, below "Mark the tab
  that needs me". It is on by default and saves at once as `WAITING_ORDER=true|false` in `config.txt`; a missing line means
  on. Off: tabs opened afterwards open exactly as before this feature (name locked), the hooks change nothing, and unticking
  puts every open tab's plain name back. On again: tabs opened afterwards show the dot and the hour;
  tabs opened while it was off keep their locked name until they are opened again.
- WO9. **Only where it works.** Windows, Claude Code tabs that Launchpad opened in Windows Terminal. Not Codex, Copilot or
  Antigravity tabs, not the plain command window used when Windows Terminal is missing, not macOS, and not a Claude Code
  started outside Launchpad (its environment has no `LAUNCHPAD_TAB_TITLE`). When `waiting-order.js` is not installed next
  to the launcher, the launcher runs exactly as before this feature.
- WO10. **Never in the way.** The hooks run in the background, print nothing and never fail or slow a turn; any error
  means no change, and the tab keeps a correct name or its plain name. Launchpad's signed program starts only when what the
  tabs show changes (a tab starts or stops waiting, its dot changes color, it ends, or is found gone), not on every tool call.
- WO11. **One current state.** Two tabs that change at the same moment never leave an older name on the screen
  over a newer one: what the tabs show is worked out and written while holding a lock, from the records as they are at that moment.
- WO12. **New sessions.** A session that has not waited yet has no dot and no hour, including a tab reopened after a restart.
- WO13. **Installer.** The installer adds the hooks to `~/.claude/settings.json` (every other setting and hook stays),
  copies `waiting-order.js` and `configure-waiting-order.js`, and writes `WAITING_ORDER=true` into a new `config.txt`.
  Uninstalling removes only these hooks.
- WO14. **Two colors.** The dot of a waiting tab is **green** (🟢 U+1F7E2) when Claude finished: Stop, or the `idle_prompt`
  notice. It is **yellow** (🟡 U+1F7E1) when Claude can't go on without the person: PermissionRequest, a question or a plan
  to approve (PreToolUse of `AskUserQuestion` or `ExitPlanMode`), a turn that ended on an error other than the usage limit
  (StopFailure), and the notices `permission_prompt`, `agent_needs_input`, `elicitation_dialog` and
  `elicitation_url_dialog`. While the tab waits, a later one of these changes the dot, with one exception: the
  `idle_prompt` notice, which only reminds, never turns yellow into green. A waiting tab recorded by an earlier version,
  which kept no reason, is green.
- WO15. **The tab itself is not colored.** Only its name changes: the strip stays as Windows Terminal draws it, and the tab
  the person is on keeps its usual look (light blue with Launchpad's own colors). Its dot and hour stay too, until the
  person answers. No program of Launchpad stays running for this.

## Interfaces

- `node waiting-order.js hook`: one Claude Code event as JSON on stdin (`hook_event_name`, `session_id`, `cwd`,
  `tool_name`, `notification_type`, `error`). Reads `LAUNCHPAD_TAB_TITLE` from its environment; without it, does nothing.
- `node waiting-order.js clear`: puts back every recorded tab's plain name and removes the records (the picker's untick).
- Records: `%LOCALAPPDATA%\LaunchpadAI\waiting\<session id>.json` with `{"session", "name", "tab", "since", "kind"}`: the plain
  name, the tab's program number, the time it started waiting in milliseconds (`null` when not waiting) and why it waits
  (`"finished"` or `"stuck"`, `null` when not waiting).
- `LaunchpadPicker.exe --tab-of <process number>`: prints the number of the program Windows Terminal started in the tab
  that this process runs in (its first ancestor whose parent is `WindowsTerminal.exe`), exit 0; prints nothing and exits 1
  when there is none.
- `LaunchpadPicker.exe --tab-titles <file>`: the file holds lines `<process number><TAB><name>` (UTF-8). For each line, only
  when that process is running, is `cmd.exe` and its parent is `WindowsTerminal.exe`, it joins that console and sets the
  name. It writes `<process number><TAB>ok|gone|fail` lines to `<file>.out` and exits 0.
- When something changes, the hook hands the program one line for every recorded tab with the name it should show now, plus
  the plain name for a session that just ended.
- Tests only: `LAUNCHPAD_TEST_WO_PLAN=<file>` makes the hook write those lines (the same as for `--tab-titles`) to that
  file instead of starting the program; `LAUNCHPAD_TEST_WO_TAB=<number>` stands in for `--tab-of`; with
  `LAUNCHPAD_TEST_WO_ALIVE=<numbers, comma separated>` only those tab numbers count as still running.

## Money and data consequences

- A wrong dot sends the person to the wrong tab first, or leaves a stuck project unseen: a few seconds lost, or a project
  left waiting longer.
- After a permission is approved the dot stays yellow until the approved command ends: Claude Code reports nothing at the
  moment of approval. The person may open a tab that needs nothing.
- A name in the wrong window would rename another program's tab: WO5 makes that impossible by checking the program and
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
- The color of the tab itself or of Windows Terminal's own bell, and colors of the person's own choosing.

## Known misuse paths

- The person renames a tab by hand in Windows Terminal: Windows Terminal then keeps that name: the dot and the
  hour do not show in it.
- An old Windows 10 without the two dots in its emoji font (before 1903) shows an empty box before the hour.
- Claude is closed with the tab's X while it waits: the session may end without SessionEnd; its record goes at the
  next change (WO4).
- Two Launchpad windows: every Launchpad Claude tab in every window is covered.
