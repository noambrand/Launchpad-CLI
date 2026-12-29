# Requirements: a program that is busy never holds up the install (Windows)

*Feature files: `ClaudeCode_Launchpad_CLI_Setup.nsi`, the macro `ANNOUNCE_ENVIRONMENT`. Tests: `UT_Installer_NoWait.js`, and
`full-install-check.js`, which GitHub runs as a whole install and uninstall.*

## Business intent

Noam, 2026-12-29: "the install is getting stuck". After it changes the person's environment variables, the installer tells
every open window, so Explorer and new terminals use them without a sign-out. It waited up to 5 seconds for each window.
Excel was busy with a long macro and had 110 windows that didn't answer, and the installer stood still for over 7 minutes
on "install.cmd /claude exit code: 0". The person sees a frozen installer, closes it, and is left with half an install.

## Invariants

- IW1. **No long wait.** One announcement takes at most 15 seconds, however many windows a program that isn't responding has.
- IW2. **The others still hear it.** A program that responds gets the same announcement as before ("Environment"), also
  while another program isn't responding.
- IW3. **Everywhere.** All three announcements go this way: after the files are copied, after the Claude Code step, and at
  the end of the uninstall.
- IW4. **Nothing else changes.** The announcement closes no program, changes no result of the step before it, and shows
  no message.

## Money and data consequences

- Wrong in one direction: the install looks frozen, the person closes it, and Launchpad is missing its settings.
- Wrong in the other: a program misses the announcement, and a terminal opened from it doesn't find Claude until the next
  sign-in.

## Out of scope

- A program that isn't responding misses the announcement and reads the variables when it starts again.
- Programs on another desktop of the same Windows session (a hidden one that a test tool opened).
- The time winget, a download or Claude Code's own commands take.

## Known misuse paths

- The person starts the installer a second time while the first one waits. Both then wait on the same program.
