# Requirements: reopen the open projects after a restart (Windows)

*Feature files: `source/reopen-tabs.js` (records, the reopen plan, the sign-in entry), Launchpad's own signed program
`LaunchpadPicker.exe --tab-watch <record>` and `LaunchpadPicker.exe --reopen` (`picker-app/TabWatch.cs`),
`source/claudecode-launchpad.bat` (records each Claude Code tab and starts its watcher), the "Reopen my open projects after
a restart" tick in `source/folder-picker.hta` (and the generated `.html`), `REOPEN_AFTER_RESTART` in `config.txt`, the
installer. Tests: `UT_ReopenTabs.js`, `UT_ReopenTabs_Launcher.js`, `UT_ReopenTabs_Picker.js`, `UT_ReopenTabs_Install.js`.*

## Business intent

A member answered our 2026-12-10 post: "Keeping the PC awake solves one problem. What happens if Windows restarts
overnight: can Launchpad recover the session, or does it only help while the original process is still alive?" Today it
cannot: after a restart (a Windows update restart at night, a crash, a power cut) the tabs are gone, and the person opens
each project again by hand. Noam, 2026-12-11: "reopen my projects after a restart: can it know what were the last open
tabs?", then "I want you to do it now". Launchpad remembers which Claude Code tabs were open when Windows went down and
brings them back at the next sign-in, each in its folder, with its own choices, back in its last conversation, waiting for
the person. Tabs the person closed stay closed.

## Invariants

- RR1. **Record.** Every Claude Code tab Launchpad opens (from the picker, from Open several, or from a folder's right-click
  menu) is recorded as it starts: its folder, the launch's own choices as the launcher received them (model, Mode, Effort,
  Advisor, conversation, the profile's environment variables), and the time. The choices are whole: the settings the
  launcher read from config.txt and the one-time choices (REQUIREMENTS-project-history.md, PH8; 3.15.x recorded only
  the one-time part, so a reopened tab took the model of the last picker launch). One record per tab, a folder of its own under
  `%LOCALAPPDATA%\LaunchpadAI\open-tabs\`.
- RR2. **Closed by the person: never back.** A tab that ends while Windows is not shutting down, restarting or signing the
  person out (its tab closed, the whole window closed, `exit` typed, the launcher's window ended) loses its record within
  10 seconds, and is never reopened.
- RR3. **Open when Windows went down: kept.** When Windows shuts down, restarts (an update restart included) or signs the
  person out while a tab is open, that tab's record stays. The same after a crash or a power cut, when nothing runs at all.
- RR4. **Reopen at sign-in.** At the next sign-in Launchpad reopens every kept tab: in its folder, with its recorded choices,
  and with the conversation set to continue the last one in that folder (whatever conversation choice the record holds,
  a specific earlier conversation included), and with those choices only, not the settings of the last picker launch
  (PH8). The tabs open one at a time in the one Launchpad window, the way Open several
  opens them. A kept record goes away once its tab has opened; the reopened tab gets a record of its own (RR1).
- RR5. **Nothing typed.** No startup command, no prompt and no "continue" is sent into a reopened tab. Claude waits for the
  person in the last conversation. A folder with no earlier conversation starts fresh, as Continue last does.
- RR6. **Recent only.** While its tab is open, a record is marked as seen at least every 10 minutes. A record not seen in the
  last 4 days is not reopened and is removed (a PC shut down for a long weekend still gets its tabs back).
- RR7. **Missing folder.** A kept tab whose folder no longer exists is skipped and named in the log; the others open.
- RR8. **One tab per folder.** Two kept tabs in the same folder reopen as one tab (the one seen last), so two sessions never
  continue the same conversation.
- RR9. **Claude Code only.** Tabs of Codex, GitHub Copilot or Antigravity are not recorded and not reopened.
- RR10. **Off switch.** On unless `config.txt` says `REOPEN_AFTER_RESTART=false`. The picker's Advanced options, section 6,
  shows the tick "Reopen my open projects after a restart", ticked unless that line says false; it saves the instant it is
  clicked. Unticked: no tab is recorded, the sign-in entry is removed and every existing record is removed. Ticked again:
  the sign-in entry comes back; tabs opened from then on are recorded.
- RR11. **Quiet and safe.** The watcher and the sign-in step are Launchpad's own signed program with no window. No
  PowerShell, no hidden script window, no admin rights, no change to any Windows setting. The sign-in entry is the current
  person's own startup entry (`HKCU\Software\Microsoft\Windows\CurrentVersion\Run`, value `ClaudeCode Launchpad reopen`),
  so it shows in Task Manager's Startup apps. When anything goes wrong (the watcher cannot see its tab, a record cannot be
  read), that tab is not reopened: Launchpad never reopens a tab that was not open, and a failure never stops a launch.
  Claude Code itself starts exactly as before: the launcher's reopen values are cleared before Claude starts, so its
  arguments, folder and environment match the golden comparison (REQUIREMENTS-codex-option.md, A1).
- RR12. **Uninstall** removes the sign-in entry and every record. **An install or update** stops every running copy of
  Launchpad's program before it replaces it, the watchers included, so it removes the records of the tabs open at that
  moment: a record whose watcher is gone could bring back a tab the person closes later (RR2). Those tabs are not
  reopened after the next restart; tabs opened after the update are.
- RR13. **Log.** `reopen.log` in `%LOCALAPPDATA%\LaunchpadAI` gets one line per reopened or skipped tab (time, folder,
  opened or the reason it was skipped), keeping the last 200 lines.

## Money and data consequences

- RR2 broken: windows the person closed on purpose come back at every sign-in; they lose trust in the launcher and turn it
  off or uninstall. Nothing runs by itself (RR5), so no work or plan usage is lost.
- RR3 broken: the person reopens the projects by hand, as before the feature; the feature is worth nothing to them.
- RR5 broken: work could run unattended after an unknown interruption (a half-done edit continued blindly) and use the
  plan: never type into a reopened tab.
- RR8 broken: two sessions write to one conversation and the person loses track of which one has the latest work.
- RR11 broken: an antivirus flags the launcher (it once flagged the old mshta picker); a launch failing because the record
  failed would stop the person's daily work.

## Out of scope

- Continuing the task by itself after the reopen: the person decides (RR5).
- The profile's startup commands: not sent again into a reopened tab (RR5).
- Codex, GitHub Copilot and Antigravity tabs (RR9), and macOS.
- Tabs and windows that Launchpad did not open.
- Windows' own "restart apps after sign-in" setting, which may bring Windows Terminal back by itself; Launchpad does not
  turn it on or off.

## Known misuse paths

- The person shuts the PC down every night with the tabs still open: they come back every morning. That is the feature;
  the tick turns it off (RR10).
- A project folder moved or renamed after the restart: that tab is skipped and named in the log (RR7).
- Ending Windows Terminal from Task Manager while Windows keeps running counts as closing the tabs (RR2).
- The same folder opened twice by hand in two tabs: one tab comes back (RR8).
