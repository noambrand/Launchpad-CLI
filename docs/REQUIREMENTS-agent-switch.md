# Requirements: carry on in Codex when Claude stops, and back (Windows)

*Feature files: `source/agent-switch.js` (the record, the handoff, the switch, the hooks), `source/conversation-read.js` (reads the agents' saved conversations), `source/configure-agent-switch.js` (adds and removes the hooks), the launcher `source/claudecode-launchpad.bat`, `source/configure-codex.js`, `source/agent-helpers.js`, `source/auto-continue.js`, the Conversation row in `source/folder-picker.hta` (and the generated `.html`), the installer. Tests: `UT_AgentSwitch_*.js`. Facts checked first: `docs/STEP0-results-agent-switch.md`.*

## Business intent

Claude Code reaches a usage limit, or the person wants the other agent, in the middle of a task. Today the person waits, or opens Codex and explains everything again. With this, the same tab goes on in Codex with what was asked, decided, done and left, and later goes back to the same Claude conversation, which then knows what Codex did.

Noam, 2026-12-27: the conversation stays in the same tab (no chat window of Launchpad's own), and the switch at the limit happens by itself only when the person ticked it (stage 2).

## Invariants

- AS1. **Three ways to switch.** (a) After Claude or Codex has ended, `codex` or `claude` at the tab's prompt; the prompt says so. (b) `switch to codex` typed in Claude Code as the whole message (any letter case, spaces around it and a final period allowed). It never reaches the model, so it works at the limit too. (c) In the picker with Codex chosen, the Conversation choice "Carry on from Claude".
- AS2. **Same tab.** The switch opens no window and no tab. The tab keeps its name. One line names both agents.
- AS3. **Never two at once.** The next agent starts only after the other agent's process of this tab has ended. When it is still running after 15 seconds, there is no switch. When another Claude Code session is open in the same folder, the tab says so and goes on only if the person confirms.
- AS4. **Each agent keeps its own conversation.** The first switch starts a new Codex conversation; every later one resumes that same one by its number. Going back resumes the Claude conversation by its number, never "the last one". Launchpad never writes into either agent's saved conversation.
- AS5. **The handoff.** A text of at most 10,000 characters, made without any AI from the saved conversation and the project: the first request, the latest requests (also those sent while the agent was working), the person's answers to the agent's questions and the plan the person approved, the latest replies, Claude's own last compaction summary, the task list, the files changed, the git state, the last commands with their results, errors, and programs still running. When the project has rules only the other agent reads by itself (`CLAUDE.md`, `AGENTS.md`), it names that file. It tells the next agent to look at the current files first, not to repeat finished steps, and that earlier approvals don't carry over.
- AS6. **Nothing left out in silence.** When something is shortened or left out, the handoff says what, and it always gives the full path of the other agent's saved conversation.
- AS7. **Only what is new.** The first handoff to an agent covers the whole conversation. Later ones cover only what happened after the last thing that agent was told. With nothing new, the agent is resumed without a handoff.
- AS8. **Secrets.** Keys, tokens, passwords, sign-in addresses and private keys are replaced by `[REDACTED]` in every file Launchpad writes and in every handoff. A profile's environment values never reach the other agent and are never written down.
- AS9. **Nothing in the project changes.** The switch writes no file in the project folder and runs no git command that changes anything. Uncommitted work stays as it is.
- AS10. **Permissions stay with each agent.** Codex starts with the person's own Codex settings, never with more rights because Claude had them, and the other way round.
- AS11. **Programs Claude left running** are not stopped. The handoff names them.
- AS12. **The person is told where it goes.** Before the first switch to Codex on this PC, the tab says that a summary of the conversation goes to OpenAI and uses the person's ChatGPT plan, and waits for Enter; `n` stays with Claude. After a yes it isn't asked again.
- AS13. **A switch that can't work changes nothing.** Codex missing, signed out or at its own limit, no saved Claude conversation, or a handoff that can't be made: the tab says why in one plain sentence. After `switch to codex` it opens the same Claude conversation again; at the prompt it stays at the prompt. When Codex's sign-in or limit can't be read within 10 seconds, the switch goes on.
- AS14. **Launchpad's other helpers follow.** While Codex carries on, auto-continue types nothing in this folder, and Claude's keep-awake request and waiting number are taken back. They work again when Claude runs in the folder again.
- AS15. **Claude knows even when it is opened another way.** Whenever a Claude conversation is resumed (picker, after a restart, by hand) and Codex has worked on it since, the handoff is given to it. A new or unrelated Claude conversation gets nothing.
- AS16. **The record.** `%LOCALAPPDATA%\LaunchpadAI\conversations\<id>\` holds `conversation.json` (the folder, both conversation numbers, who is active, how far each agent has been told), `journal.jsonl` (one line per switch: when, from, to, result, handoff file; only ever added to) and the handoffs `handoff-<n>.md`. A damaged or half-written record is treated as missing and never stops an agent from starting.
- AS17. **No switch, no difference.** Without `agent-switch.js`, or on a PC where Codex isn't set up, the launcher starts Claude Code exactly as before: same command, options, environment and prompt text. The hooks are added only when Codex is set up.
- AS18. **The hooks never get in the way.** They fail silently, and any other prompt goes to Claude unchanged. In a Claude Code that Launchpad didn't open, `switch to codex` is an ordinary message.
- AS19. **Screen.** After Claude is ended by a switch, the tab is a normal terminal again: no leftover full-screen page, mouse codes or lost typing.
- AS20. **Installer.** Installing copies the three scripts and adds the hooks when Codex is set up, keeping every other setting; uninstalling removes only these hooks. Launchpad's records go with its folder; the agents' own saved conversations
  are never touched.
- AS21. **Tabs never mix.** Each tab has a number of its own, also when several tabs open in the same second (Open N
  projects, a restart). Found in the real trials on 2026-12-27: `%RANDOM%` gives two tabs of the same second the same
  number, and each got the other one's conversation.

### By itself at the limit (stage 2)

- AS22. **Only when ticked.** "When Claude reaches its limit, carry on in Codex" in the picker's section 5, shown only when
  Codex is set up. Off until the person ticks it; saved at once as `SWITCH_AT_LIMIT=true|false` in `config.txt`; a missing
  line means off. The tick says that a summary of the conversation goes to OpenAI and uses the ChatGPT plan; ticking it is
  the yes of AS12.
- AS23. **Only a real usage limit.** Claude Code reports `rate_limit` also when its servers are busy. The switch happens only
  when the message says that the person's own limit is reached ("You've hit your session limit", "... weekly limit",
  "You've reached your Fable limit for this week", "usage limit reached"). Not for "not your usage limit", the fast-mode
  limit, "Request rejected (429)", a sign-in error, a network error or any other error.
- AS24. **Claude is ended only when Codex can take over.** Codex is found, signed in and not at its own limit, and no other
  Claude Code is open in the folder; all of it is checked while Claude is still open. Otherwise nothing is ended: Claude
  waits for its reset and goes on by itself, as without the tick.
- AS25. **Once per limit.** The same limit (the same conversation and the same reset time) switches by itself once. A person who
  goes back to Claude before the reset is not sent to Codex again.
- AS26. **Not ticked, or not possible:** the status line says how: `type: switch to codex`. It goes away with the person's next
  message, a switch, or a new session.
- AS27. **The PC stays awake while Codex works** after a switch, as it does for Claude, unless `KEEP_AWAKE=false`. When Codex has
  not written anything for 15 minutes, or has ended, the PC sleeps as usual.
- AS28. **Going back is the person's choice**, also after the reset (as in stage 1).

## Interfaces

- `conversation-read.js`: `readClaude(file, {sinceMs})` and `readCodex(file, {sinceMs})` return `{agent, session, cwd, file, firstRequest, events, summary, truncated, lastMs}`. An event is `{ms, kind, ...}` with `kind` `user`, `reply`, `decision` (`text`: an answer to a question, or an approved plan with its file), `command` (`command`, `result`, `ok`), `file` (`path`) or `error` (`error`, `text`). At most the last 24 MB of a file and its first 2 MB are read; `truncated` says that the middle was skipped. Unknown lines are ignored. Launchpad's own handoffs are not events.
- `agent-switch.js hook`: one Claude Code event as JSON on stdin. `SessionStart` records the tab's conversation and gives a pending handoff; `UserPromptSubmit` catches the phrase. Reads `LAUNCHPAD_SWITCH_TAB`, set by the launcher.
- `agent-switch.js begin codex|claude`: run by the launcher in the tab. Exit 0: ready, `tabs\<tab>.next` holds the Codex launch number or the Claude conversation number (empty: a new one). Exit 1: no switch, the reason was printed. Exit 3: no switch and the Claude conversation should be opened again.
- `agent-switch.js tab`: prints a new tab number, digits only (AS21).
- `agent-switch.js ended codex`: after Codex ends, stores its conversation number.
- A handoff starts with `[launchpad-handoff <conversation id>-<n>]`.
- `LAUNCHPAD_SWITCH_TAB` is digits only and set only when AS17's conditions hold.
- A launch record made by a switch holds `conv: "session"`, `sessionId` (Codex's conversation number, or null for a new
  one) and `handoff` (the path of the handoff file, or null). `configure-codex.js` turns it into `codex [resume <number>]
  ... -- <handoff text>`; `--relaunch` resumes the same conversation without the handoff.
- The picker's "Carry on from Claude" launches with `conv: "claude"`: when Codex starts, the newest Claude conversation of
  that folder is handed over the same way. With none, Codex starts fresh and says so.
- While Codex carries on, `%LOCALAPPDATA%\LaunchpadAI\switched-<folder hash>.txt` exists (the folder hash of
  `ratelimit-<folder hash>.json`); `auto-continue.js` types nothing while it is there and less than 24 hours old. The next
  Claude Code session in that folder removes it.
- The tab's records: `conversations\tabs\<tab>.json` (`session`, `transcript`, `cwd`), `<tab>.request` (a switch was asked
  for from inside Claude), `<tab>.next`.
- `StopFailure` is a third hook event. `agent-switch.js auto <pid> <conversation> <tab>` (started by it, in the background) does
  the checks of AS24, writes `<tab>.request` with `auto` and ends Claude. `<tab>.limit` exists while AS26's line should show.
- `conversations\auto.json`: the last limit that switched by itself, per conversation (AS25).
- `agent-switch.js awake <tab>`: started by a switch to Codex; asks for wakefulness through `keep-awake.js` as session
  `codex-<tab>`, and ends when `<tab>.codex` is gone (AS27).
- Tests only: `LAUNCHPAD_TEST_CODEX_STATUS` (`{"signedIn":true,"atLimit":false,"resetsAt":0}`) stands in for Codex's answer
  (S11); `LAUNCHPAD_TEST_WAIT_MS` shortens the 15 seconds of AS3; with a stand-in answer the helper of AS27
  starts only when `LAUNCHPAD_TEST_AWAKE_MS` (its step) is set.
- The background helpers run from Node's own folder, so they never hold the project folder.

## Money and data consequences

- Two agents edit the same files at once: work is overwritten. AS3 and AS14 (auto-continue waking Claude up while Codex works) are there for this.
- A finished step is repeated (a payment test, a sent email, a migration): real cost to the person. AS5 and AS7.
- A key from the conversation or the profile reaches another company: the person has to replace it. AS8.
- The conversation goes to OpenAI without the person knowing: loss of trust that can't be taken back. AS12.
- The Claude conversation is lost: hours of context. AS4, AS13, AS16.

## Out of scope

- A chat window of Launchpad's own; choosing the agent by task; Copilot and Antigravity; macOS (Launchpad's Codex option is Windows only).
- Passing on images, Claude's thinking, or what helper agents said to each other (their results are in the conversation).
- `switch to claude` typed inside Codex: end Codex and type `claude`.

## Known misuse paths

- **The phrase behind other text.** After Esc, Claude Code puts the stopped message back in the box; `switch to codex` typed
  behind it is an ordinary message. The guide says: as the whole message.
- **Closing the tab while Codex works.** The record stays; the next time that Claude conversation opens, it gets the handoff (AS15).
- **`/clear` or another conversation opened in Claude.** The switch follows the conversation that is open in the tab at that moment.
- **`/new` typed in Codex.** The conversation that carries the handoff mark stays the one that is resumed.
- **Switching with nothing said yet.** There is no saved conversation: AS13.
- **A second Claude tab in the same folder.** AS3 asks first.
- **Very long conversations.** Only the end and the beginning are read; the handoff says so (AS6).
