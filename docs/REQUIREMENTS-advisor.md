# Requirements: the Advisor choice (a stronger model Claude asks for advice)

*Feature files: the Advisor row (Advanced options, section 7 since 3.20.0, docs/REQUIREMENTS-picker-order.md), `pushAdvisor()` and the profile fields in `source/folder-picker.hta` (and the generated
`.html`), the advisor part of `:launch_claude` and the launch safety net in `source/claudecode-launchpad.bat`,
`source/advisor-prompt.txt`, the installer. Tests: `UT_Picker_Advisor.js`, `UT_Launcher_Advisor.js`.*

## Business intent

Noam, 2026-12-10: "C:\Users\noamb\Downloads\_toolbox\claude-launchers should have been part of how launcher can run, not
a standalone folder". That folder holds two double-click launchers: "Claude Opus + Fable advisor" (Opus 5.5, Extra high,
Fable 5.2 as advisor) and "Claude Sonnet + Opus advisor" (Sonnet 5.5, High, Opus 5.5 as advisor), both with
`executor-prompt.txt`, which tells Claude when to ask. Claude Code's advisor (`--advisor <model>`,
code.claude.com/docs/en/advisor) lets the working model ask a second, usually stronger model for advice at key moments:
before it settles on an approach, when an error comes back, and before it says the task is done. In Launchpad any
profile can use that pairing: pick the model and the effort as today, and an advisor.

## Invariants

- AV1. **The row.** For Claude, under **Advanced options**, at the top of section 7 (Quick options and custom flags; section 4 before 3.20.0;
  Noam, 2026-12-10: "ADVISER NEEDS TO BE UNDER ADVANCED OPTIONS"), **Advisor:** offers **None** (picked), **Opus**
  and **Fable (needs Fable access)**, with a "?" whose explanation says what the advisor does, that each consultation
  uses more of the plan (a Fable advisor bills to usage credits on some plans), the two usual pairings (Sonnet with an
  Opus advisor for routine work, Opus with a Fable advisor for hard work), that an advisor weaker than the model is
  skipped, and that with None an advisor set with `/advisor` inside Claude still applies. Codex, Copilot and
  Antigravity don't show the row.
- AV2. **The flag.** Opus or Fable adds `--advisor opus` or `--advisor fable` right after the effort, in the preview,
  the launch and `config.txt` (so a right-click launch uses the last picker launch's advisor, like the effort). None adds
  nothing. When the Custom text already holds `--advisor`, the row adds nothing, so Claude never gets two.
- AV3. **When to ask.** Whenever a launch carries `--advisor`, the launcher adds `--append-system-prompt-file` with
  Launchpad's `advisor-prompt.txt`, the rules from Noam's `executor-prompt.txt`: ask the advisor before settling on an
  approach or plan, when the same error comes back a second time, and before saying the task is done; not for routine
  steps; and when the advice conflicts with what the code or the tests show, say so instead of following it.
- AV4. **Profiles.** A named profile reopens on the advisor it was last launched with; the Default profile opens on
  None, like its other choices. An advisor read back from `config.txt` never shows in the Custom box.
- AV5. **Never a dead launch.** When a launch with `--advisor` ends with an error within 10 seconds (for example Fable
  without Fable access), the launcher starts Claude once more without the advisor and its rules, and says the advisor
  couldn't start. The conversation choice is kept on that retry; the existing safety net for a folder with no
  conversation still applies to each start.

## Money and data consequences

- Each consultation reads the whole conversation at the advisor's rates, so it uses more of the plan; a Fable advisor
  bills to usage credits on some plans. None is picked, and the "?" says so.
- Wrong: an advisor that can't start leaves the person with a tab that closes. AV5 restarts Claude without it.
- Wrong: the advisor sent twice, or kept after the person picked None. AV2 and AV4.

## Out of scope

- Sonnet or Haiku as advisors (they can be typed in Custom: `--advisor sonnet`).
- Codex, Copilot and Antigravity.
- Turning off an advisor saved with `/advisor` (Claude Code's own `/advisor off`).

## Known misuse paths

- Picking an advisor weaker than the model (none of the offered choices is weaker than Opus except none; Opus as the
  advisor of a Fable model): Claude Code then runs without it, as its documentation says.
- Expecting the advisor on every step: Claude decides when to ask, guided by the rules (AV3).
