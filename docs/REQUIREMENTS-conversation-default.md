# Requirements: Claude opens on "Continue last"

*Feature files: the Conversation row and `applyProfileToDialog()` / `loadFlagsFromConfig()` in
`source/folder-picker.hta` (and the generated `.html`). Tests: `UT_Picker_ConversationDefault.js`. Facts: Claude Code
2.1.341 `claude -p --continue` in a folder with no earlier conversation starts a fresh one (run 2026-12-10); the
launcher's safety net (`claudecode-launchpad.bat`, v2.7.6) reopens Claude without `--continue` when it exits at once
because there is nothing to continue.*

## Business intent

Noam, 2026-12-10: "defult should be continue last". Most launches pick up the work from last time in the same folder,
so the picker starts there; Start fresh and Pick from history are one click away.

## Invariants

- CD1. With Claude as the agent, the Conversation row opens on **Continue last** every time the picker opens and on
  every profile switch, for the Default profile and every named profile.
- CD2. The conversation stays a per-launch choice, as before: `--continue` goes in the one-launch file
  (`kivun-claude-flags.txt`), never in `config.txt`, so right-click launches are unchanged.
- CD3. A folder with no earlier conversation still opens Claude: the launcher's safety net starts a fresh session
  (unchanged).
- CD4. Codex, Copilot and Antigravity open on the conversation choice saved for them in the profile, as before.

## Money and data consequences

- Wrong: Claude continues an old conversation the person meant to leave. It carries the old context, which uses more of
  the usage limit. The row shows Continue last before every launch; Start fresh is one click.
- Wrong: the launch shows nothing because there is no conversation to continue. CD3: the safety net starts fresh.

## Out of scope

- Remembering Start fresh or Pick from history per profile for Claude: the conversation is chosen per launch.

## Known misuse paths

- Expecting a named profile to reopen on Pick from history: CD1, it opens on Continue last.
