# Requirements: each voice alert on or off

*Feature files: `source/sounds/play.js`, `source/sounds/reminder.js`, `source/sounds/voice.js`, the "Alerts:" row
under Sound alerts in `source/folder-picker.hta` (and the generated `.html`). Tests: `UT_AlertSwitches.js`,
`UT_Picker_AlertSwitches.js`.*

## Business intent

Noam, 2026-12-07: "in the voice mode the user will be able to make some notification with voice and some silent ...
by selecting which are on and which are off". Someone may want to hear "Permission required" and "Attention
required" (Claude is stuck until they answer) but not "Done" after every task, or the other way round. Today the
only switch is all on or all off.

## Invariants

- AS1. The five alerts are `done`, `error`, `permission`, `waiting` and `save`. Each one is on (it speaks) or off
  (silent). The sounds `config.json` key `"silent_alerts"` lists the ones that are off. No key, an empty list, or a
  value that is not a list means every alert is on, so a person who never touches this hears exactly what they
  heard before. Names that are not one of the five are ignored.
- AS2. An alert that is off makes no sound, for every agent (Claude Code, Codex, GitHub Copilot, Antigravity), and
  the alert log records it with the reason "alert switched off - not played". The check is on the clip that would
  play: a permission prompt that is really a question (AskUserQuestion, ExitPlanMode) plays `waiting`, so it is
  silent when `waiting` is off. The general Sounds On/Off switch and quiet hours keep working as before.
- AS3. The repeat reminder replays `waiting`; while `waiting` is off it plays nothing.
- AS4. The picker's Sound alerts section has an **Alerts:** row with five ticks, in the order of AS1, labelled
  "Done", "Error", "Permission", "Waiting for you", "Do it by hand" (checkboxes `snd-alert-<name>`, each calling
  `onAlertSwitchChange()`). A tick shows the alert is on. Ticking or
  unticking saves at once and keeps every other key of `config.json`; when all five are ticked the key is removed.
  Opening the picker writes nothing.
- AS5. `node voice.js alert <name> on|off` switches one alert (other keys kept); a name or state it doesn't know
  exits 1 with a one-line message and changes nothing. `node voice.js status` shows a line "Silent alerts:" with
  the ones that are off, or "none".
- AS6. Test Sounds plays the alerts that are on (it plays through the same player). `node voice.js test <name>`
  and the picker's Preview still play the clip whatever the switch says, to hear the voice.
- AS7. Hooks still print nothing and always exit 0; a broken or missing `config.json` never stops an alert that is
  on from playing (AS1).

## Money and data consequences

- Wrong: an alert the person needs stays silent (a permission prompt left waiting while they're away). Work stops
  for hours unnoticed. AS1 makes every alert on unless the person unticked it.
- Wrong: an alert they switched off keeps speaking, e.g. "Done" in a shared office. AS2 checks the clip that
  actually plays, for every agent, and AS3 covers the reminder.
- Wrong: `config.json` loses the voice, pack or quiet hours when a tick changes. AS4 and AS5 keep the other keys.

## Out of scope

- Per-project or per-profile switches: like the other sound settings these are global.
- The tab marker (bell on the tab, flashing taskbar button): it is not a voice alert and keeps working for every
  alert.
- Telling Claude not to run `done`, `error` or `save` at all: Claude still runs the player; the player stays quiet.

## Known misuse paths

- Unticking "Waiting for you" and then missing a question Claude asked: the tab marker still shows which tab needs
  them; the row's own text says that ticks only change the voice.
- Unticking all five instead of using Sounds: Off. Same result; both are saved.
