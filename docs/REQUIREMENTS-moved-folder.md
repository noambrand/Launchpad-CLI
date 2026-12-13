# Requirements: a saved project folder that moved

*Feature files: `source/reopen-tabs.js` (`find-moved`, `relocate`, `forget-moved`, the moved list kept when a tab's folder is
gone after a restart), `source/folder-picker.hta` (and the generated `.html`): the "moved" line with Find it. Tests:
`UT_MovedFolder.js`, `UT_MovedFolder_Picker.js`.*

## Business intent

A Facebook reader asked (2026-12-13) what happens when one project folder is moved overnight, and suggested finding it by
the project's Git address. Noam asked whether that works for a plain Windows folder; it does not (a plain folder has no
such address), and most people who use Launchpad work in plain folders. Noam chose (2026-12-13, "ok, do that"): when a
project's folder has moved, Launchpad says so and looks nearby for a folder with the same name; with one, it asks "use
this?"; otherwise the person points to the folder once; the new place is saved, and the other projects open as usual
meanwhile. No Git needed.

## Invariants

- MF1. **Where it shows.** A saved place whose folder is gone shows one line naming the project and its old place, with a
  **Find it** button:
  (a) Launch or "Read the last one as a page" while the path box holds the active profile's saved folder and that
  folder is gone;
  (b) Open several, for each ticked profile whose folder is gone;
  (c) when the picker opens, for each tab that was not reopened after a restart because its folder was gone (MF7).
  The messages shown today stay word for word ("Folder does not exist: <path>"; Open several's "Nothing opened. ...";
  its rule that nothing opens while one is wrong), and a reopen after a restart still opens the other tabs and names the
  missing one in its log.
- MF2. **Typed by hand.** A path typed into the box that is not the active profile's saved folder and does not exist shows
  only the message of today: it was never saved, so nothing moved.
- MF3. **The look-around.** Find it looks for folders with the same name as the old one (case does not matter):
  inside the nearest folder of the old place that still exists, up to two levels down; then inside the person's Desktop,
  Documents, Downloads, OneDrive and home folder, up to two levels down. It skips hidden folders (a name starting with a
  dot), `node_modules`, `AppData`, `Windows`, `Program Files`, `Program Files (x86)`, `$Recycle.Bin` and
  `System Volume Information`. It stops after 5,000 folders or 3 seconds, keeping what it found. The old place itself is
  never a match. Each match is listed once (a folder written two ways is one), the nearest first (in the order above).
- MF4. **One found.** "Found it at <new place>. Use this?" with **Use this** and **Pick another folder**.
- MF5. **Two to five found:** each is a button of its own, plus **Pick another folder**. **None, or more than five:** the
  Windows folder browser opens at once, starting at the nearest folder of the old place that still exists (else the home
  folder). Pick another folder opens the same browser. Cancelling it changes nothing.
- MF6. **Saved everywhere, only after a yes.** When the person picks a folder (Use this, one of the buttons, or the
  browser), and only then: every profile whose folder was the old place (written any way) gets the new place; the path
  box shows it when it is the active profile; Launchpad's project history moves the old place's entry (with its
  choices) to the new place; and the restart notice for the old place goes away. The line then says
  "<name> is saved at <new place>." Nothing is written before the pick. Claude Code's own files are never changed.
- MF7. **The restart notice.** A tab not reopened after a restart because its folder was gone is kept in
  `moved-folders.json` in Launchpad's folder: the folder, its name and when. One entry per folder, at most 10, entries
  older than 30 days dropped. The picker shows each, when it opens, as "<name> was not reopened after the restart: it is
  not at <old place> any more." with **Find it** and **Forget it**. Forget it removes that entry and nothing else.
- MF8. **Never in the way.** When the look-around cannot run or gives no answer, the folder browser opens as in MF5. Any
  failure leaves the picker working and says so in one line. The look-around and the saving run without a window.

## Interfaces (what the tests drive)

- `node reopen-tabs.js find-moved "<old folder>"` (no window) writes `moved-found.json` in Launchpad's folder:
  `{ "old": "<old folder>", "matches": ["<folder>", ...] }` (MF3 order, every match, the picker shows at most five).
- `node reopen-tabs.js relocate "<old folder>" "<new folder>"` moves the old place's entry in `project-history.json` to
  the new place (keeping its choices; an entry already at the new place is replaced) and removes the old place from
  `moved-folders.json`. `node reopen-tabs.js forget-moved "<old folder>"` removes it from `moved-folders.json` only.
- `moved-folders.json`: `{ "folders": [ { "folder": "...", "name": "...", "when": <ms> } ] }`, newest first. The reopen
  run (RR7) adds the folder it skipped.
- The picker: a `moved-panel` block above the error line holds one line per moved place. Its buttons call
  `findMoved(i)`, `useMoved(i, j)` (the j-th match), `pickMoved(i)` (the browser) and `forgetMoved(i)`, `i` being the
  line's number. The picker runs reopen-tabs.js with no window and waits for it, then reads `moved-found.json`, using
  it only when its `old` is the folder it asked about (else MF8: the browser).

## Money and data consequences

- MF6 broken: a profile pointing at the wrong folder, so Claude Code edits files in a project the person did not mean; or
  two profiles of one project left half moved.
- MF2 broken: a typing mistake treated as a moved project, offering someone else's folder of the same name.
- MF3 broken: a slow or endless search that freezes the picker on a large drive.
- MF1 broken: the old messages changed (other tests and people's habits rely on them) or Open several opening some
  profiles while one is wrong.

## Out of scope

- Claude Code's earlier conversations of the old place: Claude Code keeps them under the old place's name and Launchpad
  does not move them, so the moved project starts a fresh conversation in its new place.
- Finding a renamed folder automatically: a different name is found only through Pick another folder.
- Folders on another PC, a network share that is offline, or a drive that is not plugged in: the browser opens.
- Codex, GitHub Copilot and Antigravity tabs after a restart (Launchpad reopens Claude Code tabs only); their profiles
  are covered by MF1 (a) and (b) like any profile.
- The Git remote idea: a plain folder has none; not used.

## Known misuse paths

- Two copies of one project with the same name (a backup beside the real one): MF5 lists both; the person picks.
- The person moved the folder on purpose and deleted the profile's project: Forget it clears the notice.
- A folder moved to a USB drive that is later unplugged: it is gone again; the same line shows next time.
