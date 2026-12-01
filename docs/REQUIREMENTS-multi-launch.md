# Requirements: open several projects at once

*Feature files: `source/folder-picker.hta` (and the generated `source/folder-picker.html`). The launcher
(`claudecode-launchpad.bat`) is not changed. Test: `source/test/UT_Picker_MultiLaunch.js`.*

## Business intent

A person who works on several projects every day starts each one by hand: pick the profile, Launch, open the
picker again, pick the next. They want to tick the projects they work on and open them all with one click, each in
its own tab of the one Launchpad window, each exactly as it opens alone.

## Invariants

- ML1. The profile bar has an "Open several..." button. It turns the profile chips into ticks (a ticked chip shows
  ☑, an unticked one ☐) and the Launch button reads "Launch N profiles" for N ticked. Clicking "Back to one
  profile" leaves this mode and shows the picker as before. In this mode a chip click ticks or unticks; it does not
  switch the shown profile.
- ML2. Each ticked profile opens in its own tab of the Launchpad window, in the order of the chips, with exactly
  what launching it alone gives: its agent, folder, model, conversation choice, flags, startup text and
  environment. Claude Code profiles go through the launcher's usual hand-off files; Codex, Copilot and Antigravity
  profiles through their own launch folders, as today.
- ML3. Everything is checked before anything opens: a profile with no folder, a folder that does not exist, an
  agent that is not installed, or the same folder in two ticked profiles. The error names the profile(s) and
  nothing opens. No tick is an error too ("Tick the profiles to open").
- ML4. Claude Code profiles open one at a time: the next one starts only after the launcher has taken the previous
  one's hand-off files (the one-time flags file is gone), its startup text has been typed (the startup file is
  gone), and 1.5 seconds more have passed. If that takes more than 30 seconds for one profile, the picker stops,
  says which profiles did not open, and stays open; the ones already opened stay open. Other agents' profiles leave
  1.5 seconds between tabs.
- ML5. A launch with "Open several..." off behaves exactly as before, file for file.
- ML6. After a launch of several, the profile that was active before stays active (profiles.json), and the edits
  shown in the picker for that profile are saved first.

## Money and data consequences

- Wrong: one project's settings reach another project's tab. A model, a conversation (`--continue` picks up the
  wrong history) or a startup message typed into the wrong project. ML4 waits until each Claude launch has taken its
  files and its startup text has been typed before the next profile writes its own.
- Wrong: a partial launch with no word. The person thinks every project opened. ML4 names what did not open.
- Wrong: the person's active profile or its unsaved edits are lost. ML6.

## Out of scope

- The Mac: it has no picker.
- Remembering the ticked set between picker openings. Each opening starts with no ticks.
- Opening tabs side by side in one tab (Windows Terminal panes).
- A second Launchpad window: every tab opens in the one Launchpad window, as a single launch does.

## Known misuse paths

- Clicking another window while the tabs open: a startup text is typed into whatever tab is in front (as for a
  single launch). The picker waits for each startup text before the next launch, which keeps this to the person's
  own click.
- Ticking two profiles that point at the same folder: refused by ML3, because two Claude sessions in one folder
  share history and confuse "continue last conversation".
- Closing the picker while it opens the tabs: the tabs already started stay; the rest do not open.
