# Requirements: the Profile row and the Launch button fit the picker window (Windows)

*Feature files: `source/folder-picker.hta` (and the generated `.html`), `source/webview-shim.js` (and its copy in
`picker-app`). Tests: `UT_Picker_LaunchInView.js` (measures the real page in a hidden browser) and `UT_Picker_WindowFit.js`
(the window-height rule of v3.5.1, unchanged).*

## Business intent

Noam, 2026-12-27: "in the Profile the buttons need to be at the right so we have enough room for the Profile tags. also it
is preferable that when the advanced is not open the user will see the launch button and not need to scroll down." On his PC
(9 profiles, all four agents, a 1536x864 screen at 125%) the tags took three lines beside an empty strip, and the Launch
button was cut off at the bottom.

## Invariants

- PW1. The Profile row's buttons (+ New, Rename, Delete, Open several..., Project history) end at the row's right edge. No
  empty strip follows them.
- PW2. The profile tags get all the room between "Profile:" and the buttons. When they need more than one line, the buttons
  stand in two lines so the tags get more width. When the tags fit in one line beside one line of buttons, the row is one
  line high.
- PW3. "saved", "loaded" and "Opening 2 of 5: name" show without moving a tag or a button.
- PW4. Pressing "Open several..." or ticking tags does not move the buttons to other lines.
- PW5. With Advanced options closed, the whole page, Launch button included, fits the window with no scroll bar on a
  1536x864 screen (125%) with 9 profiles and all four agents, and also with the update notice on top, and
  right after profiles are added that take one more line.
- PW6. On any screen down to 1280x720 (150% on a full HD laptop), with Advanced options open or closed, the Launch button is in
  view without scrolling: the row with Cancel and Launch stays at the bottom of the window while the page scrolls above it.
- PW7. The window, title bar included, never reaches past the screen's free area (behind the taskbar).
- PW8. An error message, and the lines about a folder that moved, show in the same bottom part as Launch, so they are in view
  too. Many such lines scroll in their own box and never push Launch out.
- PW9. Every control stays: same texts, same order of sections (REQUIREMENTS-picker-order.md), same actions.
- PW10. At a display scale of 125% or 150% the window and the row come out as at 100%: no empty strip under Launch beyond the
  window's smallest height (690).
- PW11. The arrow of Advanced options points right while closed and down while open.

## Money and data consequences

- None: layout only. No setting, file or command changes.

## Out of scope

- A window the person can resize.
- More than about 25 profiles, where the tags alone fill the window; PW6 still holds.

## Known misuse paths

- A profile with a very long name: its tag ends in "..." at the row's width and never pushes the buttons out.
