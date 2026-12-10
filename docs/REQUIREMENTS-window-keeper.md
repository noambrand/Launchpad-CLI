# Requirements: keep the 5-hour windows running in the hours the person picks (Windows)

*Feature files: `source/window-keeper.js` (the check and the "hi"), `source/configure-window-keeper.js` (adds and removes
the scheduled task), `LaunchpadPicker.exe --window-keeper` (`picker-app/WindowKeeper.cs`, signed), the row in section 6
of `source/folder-picker.hta` (and the generated `.html`), `WINDOW_KEEPER` and `WINDOW_KEEPER_HOURS` in `config.txt`, the
installer. Tests: `UT_WindowKeeper.js`, `UT_WindowKeeper_Task.js`, `UT_WindowKeeper_Picker.js`.*

## Business intent

Noam, 2026-12-10, from a tip he pasted ("I wanted Claude to work while I sleep ... the script sends Claude "Hi" each time
the window ends"), then: "add the window keeper too, off by default. the user configues his own hours". A Claude plan's
5-hour usage window starts with the first message. Someone who starts work at 07:00 opens a window that resets at 12:00.
If a window had started at 03:00, they would use its fresh quota until 08:00 and get a new window at 08:00. Within the
hours the person picks, Launchpad sends a one-word "hi" with the smallest model whenever no window is running, so a
window is already under way when they sit down. Anthropic's pages allow scripted runs of Claude Code ("for example in a
scheduled job", code.claude.com/docs/en/headless); the plan limits "assume ordinary, individual usage"
(code.claude.com/docs/en/legal-and-compliance), and one "hi" every 5 hours is a tiny part of it.

## Invariants

- WK1. **Off by default; the person's hours.** `WINDOW_KEEPER=false` is the default (no line counts as off). The picker's
  Advanced options, section 6, has the row **Keep my 5-hour windows running from [hour] to [hour]**, unticked by default,
  with hours on the hour, 00:00 to 23:00, from 00:00 to 08:00 until the person changes them (`WINDOW_KEEPER_HOURS=00:00-08:00`).
  Ticking writes `WINDOW_KEEPER=true` and adds the scheduled task; unticking writes `false` and removes it; changing an
  hour writes `WINDOW_KEEPER_HOURS` at once. The same hour on both sides means all day; a range may cross midnight
  (22:00 to 06:00). An unreadable value counts as 00:00 to 08:00.
- WK2. **Only inside the hours.** A "hi" is sent only when the local time is inside the range (from included, to
  excluded). Outside it, and while the switch is off, nothing is sent.
- WK3. **Only when no window runs.** The running window ends at Claude's own reset time, the latest
  `five_hour.resets_at` the status bar saved (`ratelimit-*.json`), when that reading is newer than the last "hi";
  otherwise at the last successful "hi" plus 5 hours; with neither, no window is known and one is started. A "hi" is
  sent only when that end has passed.
- WK4. **One at a time, no rapid retries.** However many windows the PC slept through, a check sends at most one "hi",
  and the next is due only after the window it started ends. No "hi" starts while another is running (a lock that counts
  as gone after 10 minutes). After a "hi" that failed, the next try waits 30 minutes.
- WK5. **The "hi".** `claude -p "hi" --model haiku`, from an empty folder of Launchpad's own, with the person's own
  Claude sign-in and normal permissions (no permission flag), and with hooks off for that run (`--settings
  {"disableAllHooks":true}`), so it plays no sound and keeps nothing awake. It is stopped after 2 minutes.
- WK6. **Not right after start-up.** No check acts in the first 90 seconds after Windows starts.
- WK7. **Saved and logged.** The state (last "hi", its result, last failure) is saved in `window-keeper.json` by writing
  a new file and renaming it over the old one, so a restart keeps it. `window-keeper.log` gets one line per "hi": the
  local time, ok or failed (with the reason), and when the next window is expected.
- WK8. **The schedule.** While the person is signed in to Windows, the scheduled task `ClaudeCode Launchpad\Window keeper`
  runs every 10 minutes. It starts Launchpad's own signed program with no window (`LaunchpadPicker.exe --window-keeper`),
  which runs the check. The task belongs to the person, needs no admin rights, and the uninstaller removes it. Like any
  task made this way, Windows doesn't start it while a laptop runs on battery.
- WK9. **Silent.** Nothing opens a window or prints; a missing Claude, Node or network is a failed "hi" in the log, never
  an error on screen.

## Money and data consequences

- Each "hi" uses a small part of the plan, which also counts toward the weekly limit. Off by default, and the
  explanation behind the "?" says so.
- Wrong: a "hi" every 10 minutes instead of every 5 hours (a lost state or a broken clock). WK3 and WK4 bound it to one
  per window, and one try per 30 minutes after a failure.
- Wrong: the task left behind after the person unticks or uninstalls. WK1 and WK8 remove it.

## Out of scope

- macOS, and Codex, Copilot and Antigravity plans.
- Waking a PC that is asleep or off: the PC has to be on and awake in the chosen hours.
- Reading the reset time from the "hi" itself.

## Known misuse paths

- Picking hours when the PC is asleep: nothing is sent; the log shows no lines for those hours.
- Expecting more total usage: the plan's limits stay the same; the window only starts earlier.
