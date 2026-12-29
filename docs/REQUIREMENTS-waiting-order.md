# Requirements: the tabs that wait for you show the hour, and green or yellow (Windows)

*Feature files: `source/waiting-order.js` (Claude Code's hooks call it), `source/configure-waiting-order.js` (adds and
removes the hooks), three modes of Launchpad's signed program `LaunchpadPicker.exe` (`picker-app/TabTitles.cs`,
`picker-app/TabFront.cs`), the launcher `source/claudecode-launchpad.bat`, the "Show the hour and a color on tabs that wait
for me" tick in `source/folder-picker.hta` (and the generated `.html`), `WAITING_ORDER` in `config.txt`, the installer.
Tests: `UT_WaitingOrder.js`, `UT_WaitingOrder_Launcher.js`, `UT_WaitingOrder_Install.js`, `UT_WaitingOrder_Picker.js`,
`UT_WaitingOrder_Program.js`, `UT_TabColors.js`, `UT_TabColors_Program.js`.*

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
color and gives no way to change it alone (`TabHeaderControl.xaml`, release 1.25), so the color goes on the tab, behind the
bell.

Checked on this PC on 2026-12-14 (Windows Terminal 1.25, Claude Code 2.1.346), before any code: with the tab name locked
as Launchpad sets it today (`suppressApplicationTitle`), nothing can change it while Claude runs. A tab opened with
`new-tab --useApplicationTitle` and `CLAUDE_CODE_DISABLE_TERMINAL_TITLE=1` keeps the name Launchpad gives it, and a
program outside the tab that joins the tab's console can set a new name ("(2) name" showed and stayed). Without that
variable Claude Code renames the tab "✳ Claude Code". Claude Code's hooks run in a console of their own (a hook that set its
console's name left the tab name unchanged), so the rename has to join the tab's console from outside.

## Invariants

- WO1. **What shows.** Every Claude Code tab that Launchpad opened in Windows Terminal shows, while Claude waits for the
  person, the hour it started waiting before its name: `13:05 ` and the name. No number. The hour is the PC's local time
  in 24-hour `HH:MM`, as the status bar writes times; it sits first in the name, next to the bell that Windows Terminal puts
  on a tab that needs you. A tab that is not waiting shows only its name, exactly the name Launchpad gives it today (the
  folder name between two invisible U+200B characters). Two waiting tabs whose hour and name are the same get a different
  number of extra invisible U+200B characters between the hour and the name, so no two waiting tabs have the same name.
- WO2. **When a tab starts waiting.** At the first of these since it last worked: the turn ends (Stop); the turn ends on an
  error other than the usage limit (StopFailure whose `error` is not `rate_limit`); Claude asks for a permission
  (PermissionRequest); Claude asks a question or wants a plan approved (PreToolUse whose `tool_name` is `AskUserQuestion` or
  `ExitPlanMode`); a notification that the person is needed (Notification whose `notification_type` is `permission_prompt`,
  `idle_prompt`, `agent_needs_input`, `elicitation_dialog` or `elicitation_url_dialog`). The hour is the time of that
  first event: a later one while it already waits (the idle notification a minute after the turn ended) keeps the earlier
  hour.
- WO3. **When it stops waiting.** The person sends a message (UserPromptSubmit), or Claude carries on (PreToolUse of any
  other tool, PostToolUse, PostToolUseFailure, Notification `quota_auto_resume_fired`). The tab loses its hour and its color
  at once; the other tabs do not change. Opening the tab, or looking at it, does not take the hour away. A turn that ends
  on the usage limit (StopFailure with `rate_limit`) also takes both away: the tab waits for the limit, not for the person.
  Any other event changes nothing.
- WO4. **A tab that ends.** A session that ends (SessionEnd) gets its plain name back in its tab, without a color. A tab
  that is gone (its first program is no longer running) is found at the next change in any tab, and is not touched again.
- WO5. **Only its own tab.** A new name or color is written only into the tab recorded for that session: the program Windows
  Terminal started in that tab (the launcher's `cmd.exe`, whose parent is `WindowsTerminal.exe`), and only while that
  program is still running with that parent. A process number that now belongs to another program is never renamed; that
  tab is dropped instead. No other window is ever touched.
- WO6. **The name stays Launchpad's.** Launchpad's Claude tabs start with Windows Terminal letting the tab's programs set
  its name (`--useApplicationTitle` on that tab only) and with Claude Code's own tab names off
  (`CLAUDE_CODE_DISABLE_TERMINAL_TITLE=1`). The launcher's own `title` inside the tab sets the same name Launchpad gave the
  tab, so the tab never shows "ClaudeCode Launchpad CLI" or Claude Code's name. When Claude ends and the tab drops to the
  command prompt, the tab keeps its name.
- WO7. **Auto-continue still finds the tab.** A waiting tab's name (hour, name) ends with the same marked name, so the auto-continue
  watcher's match by name (exact, starts with, ends with) still finds only that tab's window.
- WO8. **The switch.** The tick "Show the hour and a color on tabs that wait for me" sits in Sound alerts, under Tabs, below "Mark the tab
  that needs me". It is on by default and saves at once as `WAITING_ORDER=true|false` in `config.txt`; a missing line means
  on. Off: tabs opened afterwards open exactly as before this feature (name locked), the hooks change nothing, and unticking
  puts every open tab's name back without the hour and takes its color away. On again: tabs opened afterwards show them;
  tabs opened while it was off keep their locked name until they are opened again.
- WO9. **Only where it works.** Windows, Claude Code tabs that Launchpad opened in Windows Terminal. Not Codex, Copilot or
  Antigravity tabs, not the plain command window used when Windows Terminal is missing, not macOS, and not a Claude Code
  started outside Launchpad (its environment has no `LAUNCHPAD_TAB_TITLE`). When `waiting-order.js` is not installed next
  to the launcher, the launcher runs exactly as before this feature.
- WO10. **Never in the way.** The hooks run in the background, print nothing and never fail or slow a turn; any error
  means no change, and the tab keeps a correct name or its plain name. Launchpad's signed program starts only when what the
  tabs show changes (a tab starts or stops waiting, changes color, ends, or is found gone), not on every tool call. A color
  is written only into a tab whose color changes, so nothing is written into a tab where Claude is busy drawing, except
  once when it starts to work again.
- WO11. **One current state.** Two tabs that change at the same moment never leave an older name or color on the screen
  over a newer one: what the tabs show is worked out and written while holding a lock, from the records as they are at that moment.
- WO12. **New sessions.** A session that has not waited yet has no hour and no color, including a tab reopened after a restart.
- WO13. **Installer.** The installer adds the hooks to `~/.claude/settings.json` (every other setting and hook stays),
  copies `waiting-order.js` and `configure-waiting-order.js`, and writes `WAITING_ORDER=true` into a new `config.txt`.
  Uninstalling removes only these hooks.
- WO14. **Two colors.** A waiting tab is **green** when Claude finished: Stop, or the `idle_prompt` notice. It is **yellow**
  when Claude can't go on without the person: PermissionRequest, a question or a plan to approve (PreToolUse of
  `AskUserQuestion` or `ExitPlanMode`), a turn that ended on an error other than the usage limit (StopFailure), and the
  notices `permission_prompt`, `agent_needs_input`, `elicitation_dialog` and `elicitation_url_dialog`. While the tab waits, a
  later one of these changes the color, with one exception: the `idle_prompt` notice, which only reminds, never turns yellow
  into green. A tab that is not waiting has no color of ours: Windows Terminal shows it as it always does. A waiting tab
  recorded by an earlier version, which kept no reason, is green.
- WO15. **The tab you are on is never colored.** The tab in front is the open tab of the Windows Terminal window the person
  is working in. It keeps the look Windows Terminal gives the open tab (light blue with Launchpad's own colors); its hour
  stays (WO3). When the person opens a waiting tab its color goes within about a second; when they leave it unanswered, for
  another tab or another program, the color comes back within about a second. A tab where Claude finishes while the person
  is in it does not turn green first. When Windows Terminal is told not to show the tab's name in its window title
  (`showTerminalTitleInTitlebar: false`), the tab in front can't be known: waiting tabs then keep their color until answered.
- WO16. **The watcher.** Only while at least one tab shows an hour, one hidden Launchpad program (one for all tabs) looks a
  few times a second which tab is in front. It reads only the title of the window in front and only when that window belongs to
  Windows Terminal; it reads no keys and no screen. It ends by itself when no tab waits, or when every waiting tab is gone.

## Interfaces

- `node waiting-order.js hook`: one Claude Code event as JSON on stdin (`hook_event_name`, `session_id`, `cwd`,
  `tool_name`, `notification_type`, `error`). Reads `LAUNCHPAD_TAB_TITLE` from its environment; without it, does nothing.
- `node waiting-order.js clear`: puts back every recorded tab's plain name, takes its color away and removes the records
  (the picker's untick).
- `node waiting-order.js front <process number>`: the watcher says which waiting tab is in front now; `0` = none of them.
- Records: `%LOCALAPPDATA%\LaunchpadAI\waiting\<session id>.json` with `{"session", "name", "tab", "since", "kind"}`: the plain
  name, the tab's program number, the time it started waiting in milliseconds (`null` when not waiting) and why it waits
  (`"finished"` or `"stuck"`, `null` when not waiting). In the same folder: `front.txt`, the number of the waiting tab in
  front (`0` or missing = none), and `shown.txt`, the waiting tabs as they show now, lines `<process number><TAB><name>`.
- `LaunchpadPicker.exe --tab-of <process number>`: prints the number of the program Windows Terminal started in the tab
  that this process runs in (its first ancestor whose parent is `WindowsTerminal.exe`), exit 0; prints nothing and exits 1
  when there is none.
- `LaunchpadPicker.exe --tab-titles <file>`: the file holds lines `<process number><TAB><name>` or
  `<process number><TAB><name><TAB><color>` (UTF-8), color `green`, `yellow` or `none`. For each line, only when that process
  is running, is `cmd.exe` and its parent is `WindowsTerminal.exe`, it joins that console, sets the name and, when the line
  has a color, sets it (`none` = Windows Terminal's own look). A green or yellow line for the tab in front is not colored. It
  writes `<process number><TAB>ok|front|gone|fail` lines to `<file>.out` (`front` = named, not colored because it is in
  front) and exits 0.
- `LaunchpadPicker.exe --tab-front <waiting folder>`: the watcher (WO16). A second one for the same folder ends at once.
- When something changes, the hook hands the program one line for every recorded tab with the name it should show now, plus
  the plain name for a session that just ended; a line carries a color only when that tab's color changes.
- Tests only: `LAUNCHPAD_TEST_WO_PLAN=<file>` makes the hook write those lines (the same as for `--tab-titles`) to that
  file instead of starting the program or the watcher; `LAUNCHPAD_TEST_WO_FRONT=<number>` stands in for the program's
  answer `front` for that tab; `LAUNCHPAD_TEST_WO_TAB=<number>` stands in for `--tab-of`; with
  `LAUNCHPAD_TEST_WO_ALIVE=<numbers, comma separated>` only those tab numbers count as still running.

## Money and data consequences

- A wrong color sends the person to the wrong tab first, or leaves a stuck project unseen: a few seconds lost, or a project
  left waiting longer.
- After a permission is approved the tab stays yellow until the approved command ends: Claude Code reports nothing at the
  moment of approval. The person may open a tab that needs nothing.
- A name or color in the wrong window would change another program's tab: WO5 makes that impossible by checking the program and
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
- The color of Windows Terminal's own bell (it follows the tab's text color), and colors of the person's own choosing.

## Known misuse paths

- The person renames a tab by hand in Windows Terminal: Windows Terminal then keeps that name: the hour does not show
  in it, and its color does not go while the person is in it.
- The person colors a tab by hand in Windows Terminal: their color wins, ours does not show in that tab.
- Claude is closed with the tab's X while it waits: the session may end without SessionEnd; its record goes at the
  next change (WO4).
- Two Launchpad windows: every Launchpad Claude tab in every window is covered.
