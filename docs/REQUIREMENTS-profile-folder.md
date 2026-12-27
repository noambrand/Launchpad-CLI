# Requirements: a saved project's folder changes only when the person saves it

*Feature files: `captureDialogToProfile()`, `saveFolderToProfile()` and the "Save folder" button next to the path box in
`source/folder-picker.hta` (and the generated `.html`). Tests: `UT_Picker_ProfileFolder.js`.*

## Business intent

Noam, 2026-12-10: "should check why the saved projects keep switching the path i gave them, without me saving a changed
path. must save to change a path to a project, not just because it changed when i used the tree picker". Until 3.11.0
the picker copied the whole window into the active profile on every launch, profile switch, agent switch and "Open
several", folder included, so one launch in another folder (picked with Browse or typed) became the project's folder
for good. A project's folder is the person's decision: it changes only when they save it.

## Invariants

- PF1. A named profile's saved folder changes only through the "Save folder" button (PF2) or "Save as a project..." (PF6). Launching,
  switching profiles, changing the agent, "Open several", Browse... and typing in the path box never change it.
- PF2. While the path box differs from the active named profile's saved folder, a **Save folder** button
  (`save-folder-btn`) shows right after the path box; clicking it saves the path box into that profile's folder, and only
  the folder, writes `profiles.json` and hides the button. With the two equal it is hidden. The comparison ignores
  letter case, surrounding spaces and quotes, and a trailing backslash.
- PF3. A launch always uses the folder in the path box for that launch (the hand-off to the launcher), whatever the
  profile holds.
- PF4. Opening or switching to a profile shows its saved folder; a path that was typed or browsed and not saved is
  dropped.
- PF5. The Default profile keeps the folder of its last launch, as before: it is the everyday profile, not a project.
  The Save folder button never shows for it.
- PF6. "Save as a project..." saves the folder in the path box into the new profile, with the rest of the window (that is a save).
- PF7. Every other part of a profile (model, mode, effort, quick options and Custom text, startup commands, environment
  variables, agent settings) is kept on launch exactly as before.

## Money and data consequences

- Wrong: a project's folder changes without the person noticing. The next launch of that profile, or "Open several",
  opens Claude in the other folder, where it reads and changes the wrong project's files. PF1 removes every silent path.
- Wrong: a folder the person meant to keep is lost. PF2 shows the button for as long as the path differs; PF4 says a
  switch drops it, which the person sees right away in the path box.

## Out of scope

- Asking "save the folder?" on launch or on switch: the button is in view the whole time, and a box at launch would slow
  every launch.
- Codex, Copilot and Antigravity keep their settings in the same profile; their folder is the same `folder` field and
  follows the same rule.

## Known misuse paths

- Changing the path, launching, and expecting the profile to remember it: the Save folder button stays in view until
  it is pressed or the path matches again.
- Using the Default profile as a project: it keeps its last launch's folder (PF5), as before.
