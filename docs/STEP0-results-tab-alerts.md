# Step 0 results: tab alerts and multi-launch (2026-12-01)

Windows Terminal 1.25.3131.0 (stable), Claude Code 2.1.333, Windows 11. Probes ran in separate Windows Terminal
windows (`wt -w probe-bell`, `q1probe`, `q1probe0`), closed afterwards. Claude was started through a small launcher
that clears every `CLAUDE*` variable first, with `--settings` holding only `{"preferredNotifChannel":"terminal_bell"}`,
so the user's own `~/.claude/settings.json` was not changed. Four short messages were sent.

| Probe | Result |
|---|---|
| P1, the waiting tab shows it | **PASS** for "Claude finished and waits for you". Three Claude tabs in the background each got Windows Terminal's bell icon on their tab after Claude went idle (the `idle_prompt` notification, about 60 s after the reply). The focused tab got nothing. |
| P1, permission prompt | **Not seen on this PC.** This PC's own permission rules allowed or denied every tool tried (Write, Bash `sleep`, WebFetch allowed; `rm` denied), so no permission prompt appeared. Claude Code's docs say the same notification fires "when Claude finishes a task or pauses for a permission prompt, and you appear to be away". Check at the test install. |
| P2, `bellStyle: "taskbar"` | **Not run live.** Windows Terminal reads fragments when it starts, and this session runs inside it. Microsoft's docs: `taskbar` flashes the taskbar button, `audible` plays a sound, `window` flashes the window. Check at the test install. |
| P3, `bellStyle: "notification"` | **Not run.** The value exists only in Windows Terminal 1.26 Preview. On 1.25 an unknown value risks a settings warning on every start, so the Windows notification (TA6) waits for 1.26 stable. |
| P4, a hook ringing the tab | **Not run.** The design uses Claude Code's own bell, so it doesn't depend on hooks (hooks have no terminal of their own). |
| Q1, several `wt -w <name> new-tab` calls | **PASS.** Three calls 1 s apart, and three calls back to back, each gave one window with the tabs in call order (Windows Terminal already running). A cold start (no Windows Terminal running) was not tried: it would close this session. |
| Q2, READFILE to flags-file deletion | **Deferred to F2**, measured with the real launcher. |

Also seen:
- With the default profile (title not suppressed), Claude Code sets the tab title to a status mark plus a topic
  ("✱ Probe.txt file creation"). Launchpad's profile keeps the folder name (`suppressApplicationTitle`), so the
  bell icon is the marker there.
- A tab opened with `wt` from inside a Claude session inherits that session's `CLAUDE_*` variables (Windows
  Terminal passes the caller's environment). The first probe session showed "Transcript saving is off - inherited
  CLAUDE_CODE_CHILD_SESSION marker". Launchpad's own launches start from the picker or Explorer, not from Claude.
