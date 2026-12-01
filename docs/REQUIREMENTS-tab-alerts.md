# Requirements: the tab that needs you shows it, and quiet hours

*Feature files: `source/configure-tab-alerts.js`; `bellStyle` in `source/claudecode-launchpad-wt-fragment.json`,
`source/claudecode-launchpad-wt-fragment-nocolor.json` and `writeFragment()` in `source/apply-terminal-color.js`;
quiet hours in `source/sounds/play.js`, `source/sounds/reminder.js` and `source/sounds/voice.js`; the two rows under
Sound alerts in `source/folder-picker.hta` (and the generated `.html`); the install and uninstall steps in
`ClaudeCode_Launchpad_CLI_Setup.nsi`. Tests: `UT_TabAlerts_Settings.js`, `UT_TabAlerts_Fragment.js`,
`UT_QuietHours.js`, `UT_Picker_TabAlerts.js`. Probe results: `docs/STEP0-results-tab-alerts.md`.*

## Business intent

People run several projects at once, each in its own Launchpad tab. When Claude finishes or stops to ask, the voice
says so, but not which tab. The person wants to see at a glance which tab needs them, without a sound from the
terminal on top of the voice, and wants the voice quiet at night while work runs unattended.

## Invariants

- TA1. Claude Code rings the terminal bell when it needs the person and they are away from its tab. For that, the
  installer sets `"preferredNotifChannel": "terminal_bell"` in `~/.claude/settings.json` **only when the key is
  absent**, and records that it did in `%LOCALAPPDATA%\LaunchpadAI\kivun-claude-bell.json` before writing. A value
  the person already has, whatever it is, is left as it is.
- TA2. The picker's "Mark the tab that needs me" tick shows whether the key is `terminal_bell`. Ticking it sets the
  key, recording the value it had (or that it had none). Unticking it, and uninstalling, put back what the record
  says, only while the key still reads `terminal_bell`; a value the person changed by hand since is left alone. The
  record is deleted afterwards.
- TA3. A `settings.json` that exists but cannot be read as a JSON object is never written. The step exits 1, and the
  installer carries on. Every other key of the file, Claude's hooks included, stays as it was; the file is written
  to a temporary file first and then renamed over the old one.
- TA4. Launchpad's Windows Terminal profile has `"bellStyle": "taskbar"`: the bell makes no sound, the taskbar
  button flashes while the window is not in front, and Windows Terminal shows a bell on the tab that rang. Both
  shipped fragments and the fragment `apply-terminal-color.js` writes carry it, and stay equal. A `bellStyle` the
  person set for that profile in Windows Terminal's own settings wins, so Launchpad never writes it there.
- TA5. Quiet hours: `config.json` (the voice alerts' settings) key `"quiet_hours": "HH:MM-HH:MM"`, local time, with
  the same meaning as auto-continue's `AUTO_CONTINUE_QUIET`: a window may cross midnight; an empty, unreadable or
  zero-length window means no quiet hours. Inside the window no voice alert plays, for any agent (Claude Code, Codex,
  GitHub Copilot, Antigravity), and the repeat reminder stays silent; the alert log says "quiet hours - not played".
  Test Sounds and Preview still play. The tab marker (TA1, TA4) is not affected.
- TA6. `voice.js quiet 22:00-07:00` sets quiet hours; `voice.js quiet off` removes them; a malformed window exits 1
  with a one-line message and changes nothing. `voice.js status` shows the window. Other keys of `config.json` stay.
- TA7. The picker's Sound alerts section has a "Quiet hours" row: a tick and two HH:MM boxes. A valid window saves
  at once; an invalid time shows an error and saves nothing; unticking removes the window.
- TA8. Hooks still print nothing and always exit 0. Claude's hook entries and the launch command are unchanged
  (the "Claude is frozen" rule of `REQUIREMENTS-codex-option.md`; the one new `settings.json` key is this
  requirement's own, deliberate exception).

## Money and data consequences

- Wrong: `settings.json` is damaged or a key is lost. It holds the person's hooks, permissions and model; a broken
  file costs them a working day. TA3 forbids writing what can't be parsed and writes atomically.
- Wrong: the person's own `preferredNotifChannel` (for example `iterm2` on a machine they share settings with) is
  replaced or removed. TA1 and TA2 touch only a value Launchpad set, and only while it is still Launchpad's.
- Wrong: the voice speaks at night in a shared room, or stays silent by day when work waits. TA5 uses the same
  tested window rules as auto-continue.
- Wrong: every Claude Code tab on the PC beeps. `terminal_bell` is global, so a Claude started outside Launchpad
  in Windows Terminal's default profile beeps once when the person is away. Accepted: one untick turns it off (TA2).

## Out of scope

- A Windows notification that names the project. Windows Terminal adds it as `bellStyle: "notification"` in 1.26
  (Preview today); on 1.25, the current stable, an unknown value risks a settings warning on every start.
- The Mac. The Mac installer does not change `preferredNotifChannel`; quiet hours work there through the same
  `play.js`.
- Changing the tab title. Launchpad's profile keeps the folder name as the title (`suppressApplicationTitle`), which
  auto-continue depends on; the bell on the tab is the marker.
- Windows Terminal windows open during the install: they read the profile again when Windows Terminal restarts.
  The installer closes them anyway.

## Known misuse paths

- Unticking "Mark the tab that needs me" after setting the same value by hand: the record says Launchpad set it, so
  it is removed. The person ticks it again or sets it by hand again.
- Setting quiet hours to the same start and end time, expecting "all day": that is no quiet hours (as for
  auto-continue). Sounds Off is the all-day switch.
- Expecting a beep: the bell is silent on purpose; the voice alerts are the sound.
