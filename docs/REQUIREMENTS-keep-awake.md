# Requirements: keep the PC awake while Claude works or waits for its limit (Windows)

*Feature files: `source/keep-awake.js` (Claude Code's hooks call it; it starts the holder), the holder
`LaunchpadPicker.exe --keep-awake` (`picker-app/KeepAwake.cs`, signed), `source/configure-keep-awake.js`
(adds and removes the hooks), the "Keep the PC awake" tick in `source/folder-picker.hta` (and the generated `.html`),
`KEEP_AWAKE` in `config.txt`, the installer. Tests: `UT_KeepAwake.js`, `UT_KeepAwake_Install.js`, `UT_KeepAwake_Picker.js`.*

## Business intent

Noam, 2026-12-10, on the sleepytoken project ("integrate features from this?") and the 5-hour window tip: people leave
Claude working and walk away. Claude Code continues a task by itself after the 5-hour usage limit resets, but only if the
PC is still awake: after more than about 30 minutes of sleep it waits for Enter (code.claude.com/docs/en/interactive-mode,
"Wait for a usage limit to reset"). On a Mac Claude Code holds the machine awake while it works; on Windows nothing does
(anthropics/claude-code issue 96679, open), so Windows goes to sleep by its own timer in the middle of a long task or a
limit wait, and the work stops until the person comes back. Launchpad keeps Windows awake exactly while Claude works or
waits for its reset, and lets it sleep normally the rest of the time.

## Invariants

- KA1. **Working.** From the moment a prompt is sent (UserPromptSubmit) and after every tool Claude runs (PostToolUse,
  PostToolUseFailure), that session asks Windows to stay awake for the next 60 minutes. Each new sign of work moves the
  60 minutes on.
- KA2. **Waiting for the 5-hour limit.** When a turn ends on the usage limit (StopFailure with `error` = `rate_limit`) and
  the status bar's saved reset time for that folder (`five_hour.resets_at` in `ratelimit-<folder>.json`) is in the future
  and at most 5 hours 10 minutes away, the session asks to stay awake until 10 minutes after that reset, so Claude Code's
  own continue runs. With no saved reset time, or one further away (a weekly limit), it asks for nothing.
  When Claude Code's own continue fires (Notification `quota_auto_resume_fired`), it counts as work (KA1); when that continue
  is stale or turned off (`quota_auto_resume_stale`, `quota_auto_resume_disabled`), the session stops asking.
- KA3. **Waiting for the person.** When the turn ends (Stop), Claude waits for an answer (Notification `permission_prompt`,
  `idle_prompt`, `agent_needs_input`, `elicitation_dialog`, `elicitation_url_dialog`), or the session ends (SessionEnd),
  the session stops asking at once; Windows' own sleep timer applies again. Any other notification changes nothing.
- KA4. **Many sessions.** The PC stays awake while at least one session's request is still running; one holder process does
  this for all of them and lets go when the last request runs out.
- KA5. **Never stuck awake.** A session that crashes or whose tab is closed without an ending event keeps the PC awake at
  most until its own request runs out (60 minutes after its last work, or 10 minutes after its reset). The holder exits by
  itself within 2 minutes after no request is running. The PC is never kept awake by a request that ended.
- KA6. **Only idle sleep.** Launchpad only asks Windows not to sleep by its idle timer (the same request a video player
  makes). Closing the lid, the power button and Start, Sleep still put the PC to sleep. No power setting is changed and
  nothing needs admin rights. The request comes from Launchpad's own signed program with no window, never from a hidden
  script window (antivirus programs flag hidden PowerShell, as they once flagged the old mshta picker).
- KA7. **On by default, one switch.** `KEEP_AWAKE=true` is the default (a `config.txt` without the line counts as true). The
  picker's Advanced options, section 6, has the tick **Keep the PC awake while Claude works or waits for its limit**, ticked
  by default; it writes `KEEP_AWAKE` at once, like the Auto-continue tick. With `KEEP_AWAKE=false` no session asks to stay
  awake, and the requests already running are dropped within a minute.
- KA8. **Hooks in, hooks out.** The installer adds Launchpad's keep-awake hooks to `~/.claude/settings.json` (every Claude
  Code session on the PC gets them, like the voice-alert hooks); running it again leaves one set. Every other hook and
  setting stays as it was. A `settings.json` that isn't a JSON object is never written. The uninstaller removes only
  Launchpad's keep-awake hooks.
- KA9. **Silent and harmless.** The hook never prints, never blocks Claude (it runs in the background) and never fails a
  turn: a missing Node, PowerShell or folder, or a broken file, means no request, not an error.

## Money and data consequences

- Wrong: the PC sleeps in the middle of an overnight task. The person loses the night's work hours and part of a 5-hour
  window they paid for. KA1 and KA2 hold it awake.
- Wrong: the PC never sleeps. A laptop on battery drains, a desktop runs all night for nothing. KA3, KA5 and KA6 bound it.
- Wrong: the person's own Claude settings get lost. KA8 merges and never writes a broken file.

## Out of scope

- macOS: Claude Code keeps a Mac awake while it works; the Mac launcher is unchanged.
- Codex, Copilot and Antigravity sessions.
- Waking a PC that is already asleep, or one whose lid is closed.
- Typing into the tab: Launchpad's older Auto-type continue stays as it is, off by default.

## Known misuse paths

- Closing the laptop lid and expecting Claude to go on: the lid still sleeps the PC (KA6). The explanation behind the "?"
  says so.
- A task that runs one tool for more than an hour with no other sign of work: the request runs out after 60 minutes and
  Windows' own timer decides.
