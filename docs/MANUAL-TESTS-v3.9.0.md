# Manual release tests: conversation page, open several, the tab that needs you, quiet hours (v3.9.0)

*Noam released 3.9.0 on 2026-12-01 without a test install first, so these rows are checked after an install of
the released 3.9.1 installer (3.9.0's features plus the picker layout of 3.9.1, row M9). Who: **C** means Claude Code can drive and check it; **N** means it needs Noam. Empty
means not run yet. Requirements: `REQUIREMENTS-conversation-page.md` (CP), `REQUIREMENTS-multi-launch.md` (ML),
`REQUIREMENTS-tab-alerts.md` (TA).*

| ID | Scenario and required result | Who | Commit | Date | Result | Evidence |
|---|---|---|---|---|---|---|
| M1 | Install 3.9.1 over 3.8.3 on a PC whose `~\.claude\settings.json` has no `preferredNotifChannel`: afterwards it reads `terminal_bell`, `%LOCALAPPDATA%\LaunchpadAI\kivun-claude-bell.json` exists, every other key of the file is unchanged | N, C | | | | |
| M2 | Two Launchpad tabs, Claude waiting in the one not in front (a finished reply, about a minute later; and a permission prompt): that tab shows a bell, the tab in front doesn't, no beep. Window minimized: the taskbar button flashes (TA4) | N, C | | | | |
| M3 | Picker → Advanced options → Sound alerts: **Mark the tab that needs me** is ticked; untick: the key is gone from settings.json (or the earlier value is back); tick again: back to `terminal_bell` | N, C | | | | |
| M4 | Quiet hours around the current time in the picker: a permission prompt plays no voice, `alerts.log` says "quiet hours - not played", **Test Sounds** still plays; untick: alerts play again (TA5, TA7) | N, C | | | | |
| M5 | **Read the last one as a page** (conversation row of section 3) on a folder with a Hebrew conversation: the page opens in the default browser, Hebrew paragraphs, lists and tables right to left, code left to right, tools collapsed; printing leaves the tools out; on a folder with no conversation: the "No Claude Code conversation" page (CP1-CP7) | N, C | | | | |
| M6 | **Open several...**: tick a Claude profile with a startup text, a second Claude profile and a Codex profile; **Launch 3 profiles**: three tabs in chip order, each with its own folder, model and conversation choice; the startup text lands in its own tab; the picker closes; the active profile is unchanged (ML1-ML6) | N, C | | | | |
| M7 | **Open several...** with a profile whose folder is gone: the error names it and nothing opens (ML3) | C | | | | |
| M8 | Uninstall: `preferredNotifChannel` is gone from settings.json (or the earlier value is back), and `kivun-claude-bell.json` with the install folder (TA2) | N, C | | | | |
| M9 | Picker layout (3.9.1): **Read the last one as a page** sits in the conversation row of section 3 and hides when another agent is chosen; **Open config.txt** sits at the end of Advanced options with its help line; the bottom row has only **Cancel** and **Launch**; at 100% and 150% scaling nothing needs scrolling with Advanced options closed (CP9) | N, C | | | | |
