# Tab colors: what was checked on real tabs (2026-12-29)

**Chosen: a bright dot before the hour, `🟢 13:05 chess` or `🟡 13:05 chess`; the tabs stay black.** Coloring the whole tab was
built, worked, and was dropped after Noam saw the photos: Windows Terminal draws a tab that is not open at 30% strength
(`Tab.cpp`, `with_alpha(77)`, release 1.25) and has no setting for it. On the black strip the yellow comes out brown, the
green dark, and even pure white comes out gray, so no color code gives a bright tab. A dot is part of the tab's text, which is
drawn at full strength. The sections below up to "The dot" are about the dropped way; its program parts (coloring from
outside, a watcher for the tab in front) are in this branch's history only.

Requirements: `docs/REQUIREMENTS-waiting-order.md` (WO14, WO15). Windows Terminal 1.25.3551.0, Microsoft's portable copy,
on a hidden desktop, with Launchpad's color scheme. Tabs opened with `new-tab --useApplicationTitle`, as Launchpad does.

## Can a program outside the tab color it?

Yes. A small program joined the tab's console (as `picker-app/TabTitles.cs` does) and wrote one of these. Photographed after
each step.

| Written into the tab | Result |
|---|---|
| `ESC[2;16;46,\|` | green |
| `ESC[2;16;220,\|` | yellow |
| `ESC[2;263;264,\|` | the plain look is back, also on the open tab (light blue again) |
| `OSC 4;264;rgb:ff/d7/00` | yellow (second way, not used) |
| `OSC 104;264` | the plain look is back (second way, not used) |

- The first pair is used: its undo does not need `OSC 104`.
- Nothing appeared in the tab's own text.
- The bell stays on the tab, in the tab's text color, on top of the green or yellow.
- On a tab that is not open, Windows Terminal draws the color dimmed: green comes out dark green, yellow comes out brown.
- On the open tab the color is drawn at full strength (bright green).

## The colored tab: the real program on real tabs

`waiting-order.js` and the signed `LaunchpadPicker.exe`, four tabs, a stand-in for Claude Code in each tab that runs the hook
with the real events:

| Step | Tabs |
|---|---|
| nobody waits | `chess`, `shop`, `book` plain, `site` open |
| Stop in shop, PermissionRequest in book | `13:45 shop` green, `13:45 book` yellow, each with the bell |
| an answer in shop, the command ends in book | both plain again, at once |
| everything answered | all plain, the watcher ended by itself |

A hook took 0.4 to 0.8 seconds, in the background.

A hidden desktop has no window in front, so the tab in front can't be told apart there.

## The colored tab: the tab in front, on the real screen

The same program and stand-in, three tabs in a window in front, photographed after each step:

| Step | Tabs |
|---|---|
| Claude finishes in the open tab `site` | `13:48 site` stays light blue, with its hour; it never turns green first |
| Stop in shop, PermissionRequest in book | `13:48 shop` green, `13:48 book` yellow, `site` still light blue |
| shop is opened | after 0.6 seconds shop is light blue with its hour, and site turns green |
| another program comes in front | shop turns green (at full strength, because it is its window's open tab) |
| back to the terminal | shop is light blue again |
| an answer in shop | its hour goes; book and site do not change |

## The dot: the real program on real tabs

`waiting-order.js` with the dot and the published 3.25.0 `LaunchpadPicker.exe` (unchanged), the same four tabs and stand-in,
hidden desktop, photographed after each step:

| Step | Tabs |
|---|---|
| nobody waits | `chess`, `shop`, `book` plain, `site` open |
| Stop in shop, PermissionRequest in book | `🟢 14:35 shop`, `🟡 14:35 book`, each after its bell |
| the "still idle" notice in book, Stop in site (the open tab) | book stays yellow; `🟢 14:35 site` on the light blue tab |
| shop is opened | its bell goes, its dot and hour stay |
| a question in shop | shop's dot turns yellow, the hour stays |
| an answer in shop, the command ends in book | both plain, site unchanged |
| the session in site ends | site plain |

Both dots show at full brightness on the tabs that are not open. A hook took 0.2 to 1.1 seconds, in the background, while the
full test run was using the PC.

Not tried: a real permission question in Claude Code itself (the stand-in sends the same event), and two terminal windows.
