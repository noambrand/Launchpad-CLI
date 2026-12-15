# Requirements: no old voice after an update (Windows and macOS)

*Feature file: `source/sounds/configure-sound-hooks.js` (run by the installers). Test: `UT_SoundHooks_OldVoice.js`.*

## Business intent

Noam, 2026-12-15: "i still hear the old voice that was before jon in some windows instead of only jon". His Claude
Code settings still held three hooks of the voice set that came before Launchpad's voices: `notify.py decision` and
`reminder.py arm decision` on PreToolUse (AskUserQuestion), and `reminder.py disarm` on SessionStart. The installer
removed old sound hooks only on the five events Launchpad uses (Stop, PermissionRequest, Notification,
UserPromptSubmit, PostToolUse), so these stayed, and every question Claude asked played the old "decision" clip. The
person hears one voice, the one they picked.

## Invariants

- OV1. On every install or update, each hook that runs one of the old voice scripts from Claude Code's sounds folder
  (`<home>/.claude/sounds/notify.py` or `reminder.py`, by any interpreter), on any event, is removed.
- OV2. Launchpad's own hooks (play.js, reminder.js) end up exactly once each, on their events, as before (no second
  copy on any event).
- OV3. Every other hook and setting stays as it was: hooks that run anything else, on any event, keep their place
  and matcher. A group left with no hook is removed, and so is an event left with no group.
- OV4. The output for settings without old voice hooks on other events is unchanged (the v3.2.2 comparison in
  UT_Sounds stays identical).

## Money and data consequences

- A hook of the person's own removed by mistake would silently stop something they set up: OV1 matches only the old
  script names inside Claude Code's sounds folder.

## Out of scope

- The old sound files themselves (`decision.wav`, `notify.py` ...) stay in the sounds folder; nothing runs them.
- Claude Code windows already open keep the hooks they read when they started, until they are opened again.

## Known misuse paths

- A person who copied an old hook into a project's own `.claude/settings.json`: project settings are not touched.
