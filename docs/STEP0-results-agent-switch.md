# Step 0 results: switching between Claude Code and Codex

Run on 2026-12-27, Windows 11, Claude Code 2.1.358, codex-cli 0.179.0, before any product code. Claude ran hidden (test-tools/ptyrun.py) with its own settings folder against a local stand-in server, so no quota was used. Codex: two short real turns.

| # | Question | Result |
|---|---|---|
| S1 | Can a hook catch a typed phrase before the model, at the usage limit too | Yes. `UserPromptSubmit` with exit code 2 stops the prompt and shows the hook's text. It also fired while a permission question was open. No request reached the server |
| S2 | How does a usage limit arrive | `StopFailure` with `error: "rate_limit"`. A wrong key arrives as `authentication_failed` |
| S3 | Can Claude be ended from a hook | Yes. `<settings folder>/sessions/<pid>.json` names the process of a session. Ended from a detached helper 0.7 s later: the saved conversation had 73 lines, none damaged, and `--resume` opened it. `SessionEnd` does not fire. The `sessions` file stays behind |
| S4 | Is the tab usable afterwards | Only after a cleanup: Claude leaves the full-screen buffer, mouse reporting, bracketed paste and its keyboard mode on. Writing the "off" codes (below) gave back a clean tab that takes typing |
| S5 | A program Claude started in the background | Keeps running after Claude is ended. On resume Claude says the background command didn't finish |
| S6 | Does the handoff reach Claude on resume | Yes. `SessionStart` (source `resume`) with 9,847 characters of `additionalContext`: first word, last word and Hebrew all reached the model, with the old conversation. Claude Code cuts at 10,000 characters |
| S7 | Session number after a resume | Unchanged |
| S8 | Start Codex with a handoff of 9,500 characters, several lines, quotes, `%`, `!`, `&`, Hebrew | Works through an argument array. Codex answered with the first and the last word. A new folder shows Codex's trust question first, and the text is sent after it |
| S9 | Resume the same Codex conversation with a second handoff | `codex resume <number> -- "<text>"`: same conversation file, knew both handoffs |
| S10 | Find the number of a new Codex conversation | The first line of the newest file under `~/.codex/sessions` holds it; the handoff's own mark in the first message makes the match certain |
| S11 | Codex's sign-in and limits without a turn | `codex app-server`: `account/read`, `account/rateLimits/read` answered in 3.3 s, with `ordinaryUsageAllowed`, `rateLimitReachedType`, the used percentages and the reset times |

Cleanup codes (S4): `ESC[?1049l ESC[?1000l ESC[?1002l ESC[?1003l ESC[?1006l ESC[?1004l ESC[?2004l ESC[?2031l ESC[<u ESC[>4;0m ESC[?25h ESC[0m`.

Codex's own import of a Claude conversation (`externalAgentConfig/import`, read in its source at 0.179.0) is not used: it takes the whole conversation with no size limit, masks no keys, goes one way only, and adds to an imported conversation only while Codex has not worked in it.
