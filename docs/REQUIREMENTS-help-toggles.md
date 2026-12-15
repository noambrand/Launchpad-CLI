# Requirements: explanations behind a "?"

*Feature files: the `help-q` buttons, `toggleHelp()` and the help texts in `source/folder-picker.hta` (and the
generated `.html`). Tests: `UT_Picker_HelpToggles.js`.*

## Business intent

Noam, 2026-12-10: "any explination should be under a "?" so it does not clutter the ui"; on the line under the title:
"choose one of the options below - but is it above and we should hide it from the ui". The window shows the choices;
the sentences that explain them open only when the person asks.

## Invariants

- HT1. Each explanation is hidden when the picker opens and has a small round **?** button (`class="help-q"`) next to
  the title, row label or control it explains; one click shows the explanation, the next hides it. The fifteen
  explanations: the hint under the title (`hint`), the Copilot and the Antigravity model notes, Mode (Shift+Tab), Effort,
  Advisor (3.14.0, docs/REQUIREMENTS-advisor.md AV1), "Read the last one as a page" (`help-readconv`, Noam 2026-12-15:
  "this needs a "?" to explain what it is for"), Custom (`custom-help`), Alerts, Sound alerts (global settings),
  Auto-continue, Terminal color, Startup commands (`startup-help`) and Environment variables, and the Open config.txt
  note.
- HT2. What reports a state or a risk is never behind a "?": the red Bypass permissions warning (`mode-warning`), "Voice
  alerts aren't installed" (`sound-na`), the agent notes box (`codex-notes`), errors and status texts.
- HT3. Each "?" says what it is to a screen reader (`aria-label="What is this?"`) and whether it is open
  (`aria-expanded`). An explanation keeps its id and text, so the code that rewrites it for Codex, Copilot or Antigravity
  (`custom-help`, `startup-help`, `hint-flags`, `hint-launch`) works as before.
- HT4. Opening an explanation re-fits the window to its content, so nothing is cut off.
- HT5. The hint names the parts where they are: "Choose a folder in 1 or 2, optionally tune the Claude flags + startup
  commands, then click Launch ClaudeCode CLI. A profile at the top loads a saved folder with its settings." (the two
  spans keep their agent wording).

## Money and data consequences

- Wrong: a warning hides behind a "?" and the person misses it. HT2 keeps every warning and state in view.
- Wrong: a "?" opens text that no longer matches the agent. HT3 keeps the same elements the agent switch rewrites.

## Out of scope

- Tooltips on choices (`title`), which already show on hover, stay as they are.

## Known misuse paths

- Looking for an explanation that used to sit under a row: the "?" sits next to the row's label or the section title.
