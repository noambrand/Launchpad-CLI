# Requirements: an install or update keeps the open sessions running

*Feature files: `source/apply-wt-settings.js` (the Launchpad profile keys in Windows Terminal's `settings.json`), the
installer (`ClaudeCode_Launchpad_CLI_Setup.nsi`) and every script it runs, the section 6 heading in
`source/folder-picker.hta` (and the generated `.html`), `docs/QUICK_START.md`, `.github/RELEASE_TEMPLATE.md`. Tests: `UT_UpdateKeepsSessions.js`.*

## Business intent

Noam, 2026-12-12 12:25, after installing 3.15.0 at 12:15: "you caused the sessions to close while other sessions were
working!" Every install and update ran `taskkill /f /im WindowsTerminal.exe` before it even checked whether Windows
Terminal's settings needed a change, so every open terminal window closed: every Claude Code, Codex, Copilot and
Antigravity session in it stopped mid-task, Launchpad's own tabs and the person's other tabs alike. An update must leave
the person's running work alone. In the same minute he asked "where in the picker is the resume sessions after
restart?": the tick sits in section 6, whose heading named only the limit reset, so he could not find it.

## Invariants

- UK1. **No session closes.** An install, an update, a repair or a change of agent never closes Windows Terminal, any of
  its windows or tabs, or any program running in them. Nothing the installer runs calls `taskkill` on Windows Terminal or
  on an agent.
- UK2. **Written only when needed.** The Launchpad profile keys in Windows Terminal's `settings.json` (commandline, cursor,
  scrollbar, fixed tab title, font when absent) are written only when one of them differs from what it should be. When
  all are already right, `settings.json` is not touched: same bytes, same modified time.
- UK3. **Open windows pick it up.** A written change reaches the open Windows Terminal windows by Windows Terminal's own
  reload of `settings.json`, as the terminal color already does (`apply-terminal-color.js`); new tabs use it.
- UK4. **Same safety as before.** A `settings.json` that cannot be read stays untouched, and a timestamped backup is made
  before any write.
- UK5. **Section 6 names what it holds.** The heading of Advanced options section 6 names auto-continue at the limit
  reset, sleep and restarts, so the tick "Reopen my open projects after a restart" is found under a heading that says restarts.
- UK6. **No request to close sessions.** The installer, the quick start and the release notes don't ask the person to
  close their sessions before installing: they keep running (UK1).

## Money and data consequences

- UK1 broken: every running session stops mid-task at each update: an edit half done, a long test run lost, the plan
  usage spent on it wasted; people learn to fear updates and stay on old versions.
- UK2 broken: a write on every install costs nothing visible by itself, but a needless write is how a damaged or
  hand-edited `settings.json` gets rewritten.
- UK5 broken: a person looks for the reopen choice, doesn't find it, and believes the feature is missing.
- UK6 broken: people close their own work before every update for nothing, or skip updates to avoid it.

## Out of scope

- Launchpad's own helper programs (the picker window, the keep-awake helper, the tab watchers) are still closed by the
  installer so their files can be replaced; the open sessions and tabs keep running. The tabs that are open during an
  update are still not reopened after a later restart (REQUIREMENTS-reopen-after-restart.md, RR12).
- The person's own Windows Terminal settings other than the Launchpad profile.

## Known misuse paths

- A person who kept Windows Terminal's settings window open with unsaved edits during an update: Launchpad writes only
  when its own keys differ, so on an update the file is usually left alone.
