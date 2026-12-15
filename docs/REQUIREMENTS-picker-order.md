# Requirements: the order of the picker's numbered sections (Windows)

*Feature file: `source/folder-picker.hta` (and the generated `.html`). Tests: `UT_Picker_Order.js` and the tests that
name a section by its number (`UT_KeepAwake_Picker`, `UT_ReopenTabs_Picker`, `UT_WindowKeeper_Picker`,
`UT_UpdateKeepsSessions`, `UT_Picker_Advisor`, `UT_Codex_Settings`). Documents the order those tests pinned from
Noam's 2026-11-15 and 2026-11-26 instructions, and his change of 2026-12-15.*

## Business intent

The person picks a folder and the AI's model and conversation without opening anything; Advanced options holds the
rest. Noam, 2026-12-15: "Quick options and custom flags should be after part 7": the choices most people change (sound
alerts, the auto-continue, sleep and restart settings, the terminal color) come first in Advanced options, and the
quick options and custom flags, which are for people who know Claude Code's flags, come after them, before the
developer tools.

## Invariants

- PO1. The numbered sections, top to bottom: 1 Type or paste a Windows path; 2 Pick a folder from the Windows folder
  tree; 3 the AI's model and conversation (always visible); then inside Advanced options: 4 Sound alerts; 5 Auto-continue
  when limit resets, sleep and restarts; 6 Terminal color; 7 Quick options and custom flags, with the Advisor row at its
  top (docs/REQUIREMENTS-advisor.md AV1); 8 Startup slash commands; 9 Environment variables.
- PO2. The numbers read 1 to 9 down the page, no gaps.
- PO3. Model and conversation sit above Advanced options; the quick option chips, Custom and the preview line inside it.
- PO4. Every text that names a section by number (the README, the picker's own help texts and hover texts) names the
  number it has in PO1.

## Money and data consequences

- A wrong number in the README sends a person to the wrong section; nothing is lost.

## Out of scope

- The order of the rows inside a section.

## Known misuse paths

- A person who learned "section 6" for the auto-continue settings finds them in section 5 after the update.
