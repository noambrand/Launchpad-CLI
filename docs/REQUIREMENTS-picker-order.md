# Requirements: the order of the picker's numbered sections (Windows)

*Feature file: `source/folder-picker.hta` (and the generated `.html`). Tests: `UT_Picker_Order.js` and the tests that
name a section by its number (`UT_KeepAwake_Picker`, `UT_ReopenTabs_Picker`, `UT_WindowKeeper_Picker`,
`UT_UpdateKeepsSessions`, `UT_Picker_Advisor`, `UT_Codex_Settings`). Documents the order those tests pinned from
Noam's 2026-11-15 and 2026-11-26 instructions, and his change of 2026-12-15.*

## Business intent

The person picks a folder and the AI's model and conversation without opening anything; Advanced options holds the
rest. Noam, 2026-12-27: "we need to consider if the order is user friendly. profile, agents and folder picking. what would
look most natural for a user so a new user will understand exactly what is needed from him and why it exists"; he approved the
picture of the order below. The window opened with "Profile", which means nothing before something is saved. Now it asks what a
first-time user can answer: which folder, which AI, how it should work. Noam, 2026-12-15: "Quick options and custom flags
should be after part 7": the choices most people change (sound
alerts, the auto-continue, sleep and restart settings, the terminal color) come first in Advanced options, and the
quick options and custom flags, which are for people who know Claude Code's flags, come after them, before the
developer tools.

## Invariants

- PO1. The numbered sections, top to bottom: 1 Choose your project folder; 2 Choose the AI; 3 Choose how it works, with the
  AI's own name (Choose how Claude works), always visible; then inside Advanced options: 4 Sound alerts; 5 Auto-continue
  when limit resets, sleep and restarts; 6 Terminal color; 7 Quick options and custom flags, with the Advisor row at its
  top (docs/REQUIREMENTS-advisor.md AV1); 8 Startup slash commands; 9 Environment variables.
- PO2. The numbers read 1 to 10 down the page, no gaps.
- PO3. Model and conversation sit above Advanced options; the quick option chips, Custom and the preview line inside it.
- PO4. Every text that names a section by number (the README, the picker's own help texts and hover texts) names the
  number it has in PO1.

- PO5. Beside the title of each of the first three sections, one line says why it is there: "The AI works on the files in this
  folder."; "It does the work in that folder."; "Ready for most work. Change only what you want."
- PO6. Section 1 holds, top to bottom, the row "Saved projects" (the saved ones as tags, with Rename, Remove and Open
  several...), then the path box with Browse... and Recent folders. The row shows only once something besides Default is
  saved; until then a new user sees one box to fill.
- PO7. "Save as a project..." stands at the left end of the bottom row, where all the choices have been made. It saves them
  (what "+ New" did) under a name the person gives; the folder's own name is offered. While nothing is saved, "Next time, one
  click brings all of this back." stands beside it; an error message takes that place.
- PO8. Section 2 always shows. With one AI on the PC it names it and says how to add the others: "To add Codex, GitHub Copilot
  or Antigravity, run the Launchpad AI installer again." With more than one, the choice, as before.
- PO9. Recent folders (docs/REQUIREMENTS-project-history.md) shows when Claude Code has worked on this PC before: its own
  list of projects or Launchpad's history exists.
- PO10. What the person reads says "project", never "profile". "Remove" says that the folder and its files stay. The files
  (`profiles.json`) and their fields do not change.
- PO11. What a launch does is unchanged, file for file.
- PO12. The Launch button names the AI: "Launch Claude Code", "Launch Codex", "Launch Copilot", "Launch Antigravity".

## Money and data consequences

- A wrong number in the README sends a person to the wrong section; nothing is lost.

## Out of scope

- The order of the rows inside a section.

## Known misuse paths

- A person who reads "Remove" as deleting the project's files: the question before it says they stay.
- A person who learned "section 6" for the auto-continue settings finds them in section 5 after the update.
