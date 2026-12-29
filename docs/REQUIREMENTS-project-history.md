# Requirements: Project history in the picker

*Feature files: `source/reopen-tabs.js` (`history-list`, `open-history`, the history kept with each tab's record),
`source/folder-picker.hta` (and the generated `.html`): the "Project history" button and list,
`source/claudecode-launchpad.bat` (a tab Launchpad opens for you starts with its own choices). Tests:
`UT_ProjectHistory.js`, `UT_ProjectHistory_Picker.js`, `UT_ProjectHistory_Launch.js`.*

## Business intent

Noam, 2026-12-12 13:00, after Windows Update restarted the PC at 04:29 and an install closed his sessions at 12:15:
"i want to be able to see the past open projects and select which to open from them", "it should be called project
history, or something like that that a user can select and pick from to launch". The person sees the project folders
they worked in with Claude Code, newest first, ticks the ones to open and gets each back in its own tab, in its last
conversation, with the choices it had. While building it, a gap in 3.15.0 showed up: a tab reopened after a restart got
the model, Mode, Effort and Advisor of the last picker launch instead of its own (the record held only the one-time
choices). PH8 closes it.

## Invariants

- PH1. **The list.** Beside the path box the picker has a **Recent folders** button (**Project history** until 3.24.1; when it
  shows: REQUIREMENTS-picker-order.md PO9). It shows the folders Claude Code worked in,
  newest first, at most 30: the folders in Claude Code's own list of projects (when each was last used is the time of
  its newest conversation) together with the folders Launchpad opened Claude Code in. Each row has a tick, the folder's
  name, its full path and when it was last used. A folder written two ways (upper or lower case, / or \) is one row.
  Folders that no longer exist, and folders inside the Windows temporary folder, are not shown. The button again hides
  the list; with the list hidden the picker is exactly as before.
- PH2. **Open now.** A folder whose Claude Code tab is open right now (its reopen record was seen in this Windows
  session) says "open now" and cannot be ticked, so two sessions never continue one conversation.
- PH3. **Open the ticked ones.** The list's button reads "Open N projects" for N ticked. It opens each ticked folder in its
  own tab of the Launchpad window, one at a time, the way Open several does, in that folder's last conversation (a
  folder with none starts fresh). Each opens with the choices Launchpad last opened it with (model, Mode, Effort,
  Advisor, the profile's environment variables); a folder Launchpad never opened uses the settings of the last picker
  launch. Nothing is typed into the tabs. The picker closes once the opening has started.
- PH4. **Nothing ticked.** "Tick the projects to open." Nothing opens.
- PH5. **Launchpad's own history.** Each Claude Code tab Launchpad records (REQUIREMENTS-reopen-after-restart.md, RR1)
  also adds or updates its folder in `project-history.json` in Launchpad's folder: the folder, the tab's whole choices
  and the time; one entry per folder, newest first, at most 50.
- PH6. **Read only, never in the way.** Claude Code's own files are only read, never changed. When they can't be read,
  the list shows Launchpad's own history. Any failure leaves the picker working and says so in one line; nothing opens
  a window but the tabs themselves.
- PH7. **Log.** Each folder opened from the list is a line in `reopen.log`, like a reopened tab (RR13).
- PH8. **Own choices.** A tab's record holds its whole choices: the settings the launcher read for it (CLAUDE_FLAGS)
  and its one-time choices. A tab Launchpad opens for you (after a restart or from Project history) starts with exactly
  those, with the conversation set to continue the last one, and not with the settings of the last picker launch.

- PH9. **The big button opens the ticks.** While the list is open with N folders ticked, the window's big button reads
  "Launch N projects", and it (or Enter) opens the ticked folders, exactly like the list's own button (PH3). With no tick, or
  with the list hidden, it names the AI and launches the folder of step 1, as before. (Noam, 2026-12-29: "the launch of a few
  tabs opened just one": he ticked folders in the list and clicked the big button, which opened the folder of step 1 only
  and said nothing.)
- PH10. **One list at a time.** Opening the list leaves "Open several..." (REQUIREMENTS-multi-launch.md), and choosing "Open
  several..." hides the list, so a tick is never left behind in the one that isn't launched.

## Money and data consequences

- PH9 broken: one project opens instead of several, without a word, and the person thinks the others opened too.
- PH2 broken: two sessions write to one conversation; the person loses track of which one has the latest work.
- PH3 broken: a project opens with another project's model or Mode (a Bypass permissions choice reaching a project that
  never had it), or in a fresh conversation instead of its last one.
- PH6 broken: Claude Code's own list damaged, or a picker that no longer opens.
- PH8 broken (the 3.15.0 gap): after a restart every project reopens on the model and Mode of whichever profile was
  launched last: an Opus project on Sonnet, a Plan-mode project in Auto.

## Out of scope

- Codex, GitHub Copilot and Antigravity folders: the list is of Claude Code projects.
- Removing a folder from the list: Claude Code's own list decides which folders it knew; a folder that is deleted or
  moved drops out by itself.
- Launchpad's own history while "Reopen my open projects after a restart" is off: the launcher records tabs only with
  it on, so those tabs open with the settings of the last picker launch; Claude Code's own list still shows them.
- The Mac: it has no picker.

## Known misuse paths

- Ticking a folder that was just closed in another window: it opens again in its last conversation, as intended.
- A long list of old one-time folders: the 30 newest show; older ones drop off as new projects are used.
