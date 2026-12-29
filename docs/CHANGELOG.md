# Changelog

## [3.26.2] - 2026-12-29

### Fixed: the Launch button opens the projects you ticked in Recent folders (Windows)

With folders ticked in **Recent folders**, the big button reads **Launch 3 projects** and opens each of them in its own tab, as
the list's own button does. It used to open only the folder shown in step 1. Opening the list closes **Open several...**, and
the other way round, so the ticks you see are the ones that open.

### Fixed: the taskbar menu says Launchpad AI after an update (Windows)

Windows kept showing the program's earlier name, "ClaudeCode Launchpad CLI Folder Picker", when you right-click its taskbar
icon. An update now clears the name Windows had saved for it.

## [3.26.1] - 2026-12-29

### Fixed: a busy program no longer holds up the install (Windows)

The installer tells every open window about the changed environment variables, and waited up to 5 seconds for each window
of a program that wasn't responding. Next to a program with many windows, busy with a long task, it stood still for several
minutes on "install.cmd /claude exit code: 0". A program that misses one answer (2 seconds) is now skipped, in the install
and the uninstall.

### Changed: the Windows installer is named Launchpad_AI_CLI_Setup.exe

The file to download carries the product's name. Every release, 3.26.0 included, also holds the same signed file under its
earlier name, `ClaudeCode_Launchpad_CLI_Setup.exe`, so older links and the update button of earlier versions keep working.

## [3.26.0] - 2026-12-29

### Changed: a green or yellow dot on the tabs that wait for you, and the hour until you answer (Windows)

A tab where Claude finished gets a **green dot**. A tab where Claude can't go on without you gets a **yellow dot**: a
permission, a question, a plan to approve, or an error. After the dot comes the hour Claude started waiting,
`🟢 13:05 reports`. Both stay until you answer; the place in line, (1), (2), is gone. After you approve a command, the dot
stays yellow until that command ends. The tick under Sound alerts is now **Show the hour and a color on tabs that wait for
me**; tabs opened before the update get their dot at Claude's next stop or question.

## [3.25.0] - 2026-12-27

### Changed: the window asks three things, in the order a new user can answer them (Windows)

1. **Choose your project folder**, with your saved projects, the path box, **Browse...** and **Recent folders** in one place
2. **Choose the AI**. With only one on the PC, the window says how to add Codex, GitHub Copilot or Antigravity
3. **Choose how Claude works**: the model, Mode, Effort and conversation, ready for most work

Beside each title one line says why it is there. What was called a profile is a **saved project**: **Save as a project...**
stands beside Launch and offers the folder's name, and a new user sees no list until the first one is saved. **Project
history** is **Recent folders**. **Remove** takes a project off the list; its folder and files stay. Your saved profiles are all
there.

### Changed: the window, the shortcuts, the installer and the release titles say Launchpad AI (Windows)

The desktop icon, the Start menu entry and Send To get the new name in place. A taskbar pin made earlier keeps working and
keeps its old label until you pin again; if you pinned Launchpad to the Start menu, pin it once more.

### Fixed

- At a display scale of 125% or more the window could open too small.

## [3.24.1] - 2026-12-27

### Changed: the folder picker shows more profiles and keeps Launch in view (Windows)

- The buttons of the **Profile** row stand at its right edge, in two lines when you have many profiles, so the profile names
  get the rest of the row.
- With **Advanced options** closed, the whole window fits a 1536x864 screen with no scroll bar, with nine profiles and the
  update notice too. **Browse Folder Tree** stands beside its title, and the boxes stand closer together.
- **Cancel** and **Launch** stay at the bottom of the window while the page scrolls above them, on a small screen and with
  Advanced options open. An error message shows beside them.

### Fixed

- On a small or enlarged screen the bottom of the picker window no longer goes behind the taskbar.
- "loaded" and "saved" no longer move the profile names, and the arrow of Advanced options points down when it is open.

## [3.24.0] - 2026-12-27

### Added: carry a conversation on in Codex when Claude stops, and back (Windows)

When Claude Code reaches its usage limit in the middle of a job, the same tab carries it on in Codex. Type `switch to codex`
in Claude, `codex` after Claude has ended, or choose Codex and **Carry on from Claude** in the folder picker. Codex gets a
note with your requests, your decisions, the approved plan, the changed files, the last results and what is left. Type
`claude` after Codex has ended, and the same Claude conversation opens and knows what Codex did.

- **When Claude reaches its limit, carry on in Codex** (Advanced options, section 5; off until you tick it) does it by itself
  when Codex is ready, once per limit. The PC stays awake while Codex works.
- Each agent keeps its own conversation and is told only what happened since its last turn.
- Launchpad writes the note on your PC and takes out the keys and passwords it recognizes. Before the first switch it tells
  you that the summary goes to OpenAI and uses your ChatGPT plan.
- When Codex isn't signed in or is at its own limit, the tab says so and your Claude conversation opens again.

## [3.23.2] - 2026-12-22

### Fixed: the detailed usage statusline shows when each limit resets

With **Detailed usage statusline** on, Session and Weekly end with the reset time, as in the simple view:
`Weekly: 34% | 0.4%/h | 0.3%/h avg | → | resets in 3d11h (Sat Dec 26 03:00)`.

## [3.23.1] - 2026-12-20

### Fixed: Hebrew and Arabic replies show no `<U+200F>` codes (Windows)

Claude Code shows invisible characters as `U+` codes, so the direction marks around numbers and English words in a
right-to-left reply, in your prompts and in the draft preview appeared as text. Launchpad bundles
rtl-terminal 1.0.8, which lays these rows out without the marks.

### Fixed: the Effort row keeps your own level (Windows)

**Effort** opens on the level you last picked in that profile, the Default profile included, else on the level you saved
in Claude Code with `/effort` for that model. It opens on **Extra high** only when you have neither.

## [3.23.0] - 2026-12-20

### Changed: detailed Claude Code statusline shows account-wide rates only

The optional detailed view shows total Session and Weekly usage with observed short-term rates, smoothed averages, and
trends. Per-PC estimates have been removed because Claude Code does not reliably identify which computer consumed the
shared allowance. Each Claude session keeps its own sample history so different cached account snapshots do not reset
one another's rates. Rates include all Claude sessions and devices on the account and do not forecast future usage.

When history is not yet sufficient, the statusline shows only the Session or Weekly percentage. Rates appear after
enough samples have accumulated.

### Changed: retire the old Hebrew demo from releases

The old `kivun_terminal_Hebrew_2_0_2.mp4` demo is archived in the repository and is no longer attached to new releases.
GitHub release titles now use **Launchpad AI CLI**.

## [3.22.0] - 2026-12-18

### Added: account-wide usage rates in Claude Code's statusline (optional)

Turn on **Detailed usage statusline** under **Advanced options** to see account-wide session and weekly usage with
smoothed consumption rates. It is off by default, so the simple statusline stays unchanged. Rates include usage from
other Claude sessions and devices on the account; they do not identify a particular PC or predict future usage.

### Added: Codex profile and provider in the statusline

The Codex statusline shows the selected Codex profile and model provider. These fields identify the configuration and
provider; they do not show the signed-in account name or subscription type.

## [3.21.0] - 2026-12-15

### Added: each agent choice shows its maker's mark (Windows)

When more than one agent is set up, the agent row in the picker shows the Claude mark next to Claude Code, the OpenAI
mark next to Codex, the Copilot mark next to Copilot and the Antigravity mark next to Antigravity, so you see at a
glance which agent each choice opens. The marks are drawn inside the picker and nothing is loaded from the internet;
THIRD-PARTY-NOTICES.md, installed beside the README, names where each one comes from.

## [3.20.0] - 2026-12-15

### Added: a moved project keeps its conversations (Windows)

When Find it saves a project's new place, its saved Claude Code conversations are copied there, so Continue last and
"Read the last one as a page" pick up where the last conversation ended; the line says how many came along, and the old
copies stay. Launch on a folder with no conversations of its own, when earlier conversations of a folder with the same
name are saved under a place that no longer exists, offers **Bring them here and launch** or **Launch without them**.

### Changed: the picker's Advanced options

Sound alerts, the auto-continue, sleep and restart settings and the terminal color come first (sections 4 to 6); Quick
options and custom flags, with the Advisor, follow as section 7. "Read the last one as a page" has a **?** that says
what it does.

### Fixed: one voice

The sound setup removes the hooks of the voice set used before Launchpad's voices on every event, so a question from
Claude plays the voice you picked.

## [3.19.0] - 2026-12-14

### Added: the tabs that wait for you show the hour and their place in line (Windows)

Every Launchpad tab where Claude waits for you (its turn ended, it asks for a permission, a question or a plan approval)
shows the hour it started waiting and its place in line before the project's name: `13:05 (1) reports`,
`13:20 (2) website`. (1) has waited longest, so it is the next one to look at; when you answer it, the others move up,
and a tab where Claude works again shows its plain name. A turn that ends on the usage limit gets no number, since that
tab waits for the limit, not for you. Claude Code's own tab names stay off in these tabs, so each tab keeps the
project's name. Turn it off with **Number the tabs that wait for me** under Sound alerts; tabs opened before the update
keep their plain name until they are opened again.

## [3.18.0] - 2026-12-13

### Added: a project folder that moved is found (Windows)

When a profile's folder is no longer where it was saved, Launch, Open several and "Read the last one as a page" keep
their message and add a line with **Find it**. Find it looks for a folder with the same name near the old place and in
your Desktop, Documents, Downloads, OneDrive and home folder: one found asks **Use this?**, two to five are offered as
buttons, otherwise the folder browser opens. The folder you pick is saved in every profile that had the old place and
in Project history. A tab skipped after a restart because its folder was gone shows the same line the next time the
picker opens, with **Find it** and **Forget it**; the other tabs open as before.

## [3.17.0] - 2026-12-13

### Security: a profile's environment variables are stored encrypted (Windows)

A profile's environment variables (an API key, for example) are stored encrypted with Windows Data Protection (DPAPI)
for your Windows account: in `profiles.json`, in the files Launchpad hands them over in when an agent starts, and in
the records it keeps to reopen your projects. Launchpad decrypts them in memory only when Claude Code, Codex, GitHub
Copilot or Antigravity starts. Installing or updating Launchpad, and opening the picker, encrypt any value found in
plain text in these files. The README and SECURITY.md say where Launchpad keeps your settings.

### Added: check your download

Every release carries `SHA256SUMS.txt` with the SHA-256 of each of its files, made after the Windows installer is
signed, and the macOS package carries a GitHub build attestation (`gh attestation verify`). The README, SECURITY.md
and the release notes show how to check the Windows installer's signature and each file's hash.

## [3.16.0] - 2026-12-12

### Added: Project history

**Project history** next to the profiles lists the project folders you worked in with Claude Code, newest first, with
when each was last used. Tick the ones you want and click **Open N projects**: each opens in its own tab of the
Launchpad window, in its last conversation, with the choices it had (model, Mode, Effort, Advisor, the profile's
environment variables). A project whose tab is open right now says **open now**. Nothing is typed into the tabs.

### Changed: each project comes back after a restart with its own choices

A tab that opens again after a restart, or from Project history, starts with its own model, Mode, Effort and Advisor,
whatever profile you launched last.

## [3.15.1] - 2026-12-12

### Changed: installing or updating keeps your open sessions running (Windows)

Installing or updating Launchpad leaves Windows Terminal and every session in it running: Claude Code carries on with
its task while the update installs. Launchpad writes its Windows Terminal settings only when one of them needs a change,
and open windows pick the change up by themselves. The installer goes straight to its first step, with no request to
close your sessions first.

### Changed: section 6 of Advanced options is called Auto-continue when limit resets, sleep and restarts

It holds **Keep the PC awake while Claude works or waits for its limit**, **Reopen my open projects after a restart**,
**Keep my 5-hour windows running** and **Auto-type continue after the 5-hour limit resets**.

## [3.15.0] - 2026-12-12

### Added: your open projects come back after a restart (Windows)

When Windows restarts (an update restart at night included), shuts down or signs you out while Claude Code tabs are
open, they open again at your next sign-in: each in its folder, with the same choices, back in its last conversation,
waiting for you. Nothing is typed into them. Tabs you close yourself stay closed. It's on by default: **Advanced
options**, section 6, **Reopen my open projects after a restart**, or `REOPEN_AFTER_RESTART` in `config.txt`. Each tab
is watched by Launchpad's own signed program with no window, and the sign-in entry is your own (Task Manager, Startup
apps). The log is `%LOCALAPPDATA%\LaunchpadAI\reopen.log`.

## [3.14.0] - 2026-12-10

### Added: the Advisor choice

Under **Advanced options**, section 4, **Advisor** picks a second, stronger model Claude asks for advice at key moments: before it settles on an
approach, when an error comes back, and before it says the task is done. **None** is picked; **Opus** or **Fable**
(needs Fable access) adds Claude Code's `--advisor`, with Launchpad's rules for when to ask. Sonnet with an Opus advisor
suits routine work, Opus with a Fable advisor hard work; each consultation uses more of your plan. A named profile keeps
its advisor, and right-click launches use the last one picked. When the advisor can't start (for example Fable without
Fable access), Claude starts without it and says so.

## [3.13.0] - 2026-12-10

### Added: the PC stays awake while Claude works or waits for its limit (Windows)

While Claude works on a task, or waits for its 5-hour usage limit to reset, Windows doesn't go to sleep by its own
timer, so a long task carries on and Claude Code continues by itself after the reset. When Claude finishes or waits for
you, the PC sleeps as usual; closing the lid or choosing Sleep still sleeps it. It's on by default: **Advanced options**,
section 6, **Keep the PC awake while Claude works or waits for its limit**, or `KEEP_AWAKE` in `config.txt`. The request
comes from Launchpad's own signed program, with no window and no change to your power settings.

### Added: keep your 5-hour windows running in the hours you pick (Windows, off by default)

Tick **Keep my 5-hour windows running from [hour] to [hour]** in **Advanced options**, section 6. In those hours,
whenever no 5-hour window is running, Launchpad sends Claude a one-word "hi" with Haiku so a window starts; when you
sit down, part of a window has already passed and the next one comes sooner. Each "hi" uses a small part of your plan.
A scheduled task of yours checks every 10 minutes while you're signed in; the PC has to be on and awake. The log is
`window-keeper.log` in the Launchpad folder; untick the box to stop it.

## [3.12.0] - 2026-12-10

### Changed: Extra high effort and Continue last are picked when the picker opens

**Effort** opens on **Extra high**, and **Conversation** on **Continue last** for Claude. A folder with no earlier
conversation still opens Claude: it starts fresh by itself. The Effort row holds the five levels, Low to Max; a named
profile still opens on the level it was last launched with.

### Fixed: a saved profile keeps its folder until you save a new one

Launching in another folder, picking one with Browse Folder Tree, switching profiles or changing the AI agent no
longer changes a profile's saved folder. While the path box differs from the profile's folder, a **Save folder**
button beside it saves the new one. The Default profile keeps the folder of its last launch, as before.

### Changed: explanations open from a "?"

The explanations under the rows and sections (and the line under the title) open from a small **?** next to them,
so the window shows the choices. Warnings, such as the red line for Bypass permissions, stay in view.

## [3.11.0] - 2026-12-10

### Added: the Effort choice in the picker

Under Mode, **Effort** sets how hard Claude thinks before it answers: **Low (fastest)**, **Medium**,
**High**, **Extra high**, **Max (most thorough)**, or **Default** (picked every time the picker opens),
which sends no level, so Claude Code keeps the level saved with `/effort`, or the model's own. Higher levels
take longer and use more of the usage limit. A named profile opens on the effort it was last launched with,
and right-click launches use the last one picked. The quick option "+ High effort" moved into this row.

### Changed: Mode uses Claude Code's own names, right under the model

The Mode choices read **Auto**, **Manual**, **Plan**, **Accept edits** and **Bypass permissions**, the names
Claude Code shows in its mode line. The rows read Model, Mode, Effort, Conversation.

## [3.10.0] - 2026-12-07

### Added: the Mode choice in the picker

Under the model and conversation choices, **Mode** sets how much Claude may do without asking when it
starts: **Auto** (picked every time the picker opens), **Manual (asks first)**, **Plan first**,
**Auto-accept file edits**, or **Skip all permission checks**, which applies to that one launch only and
shows a red line saying what it does. A named profile opens on the mode it was last launched with. The
quick option "+ Auto-accept file edits" moved into this row. Claude Code starts in Manual by itself when
Auto isn't open to the account or model.

### Added: each voice alert on or off

Under Sound alerts, **Alerts** has a tick for each of the five alerts (Done, Error, Permission, Waiting for
you, Do it by hand): ticked ones speak, unticked ones stay silent, for every agent. Also
`node voice.js alert <name> on|off`.

## [3.9.5] - 2026-12-02

### Changed: the plan opens line 2, and the token counts read "main" and "agents"

Line 2 of the status bar starts with your Claude plan (for example **Ultra**), before Session, and ends
with the Claude Code version. The two token counts read `main: 428K tokens` and `agents: 0 tokens`.
The agents count shows from the start of every session, at 0 until a helper agent runs.

## [3.9.4] - 2026-12-02

### Changed: agent tokens counts the helpers a workflow starts

**agent tokens** on line 2 adds up every helper agent of the session, including the helpers a workflow
starts, which Claude Code keeps in a folder of their own. Each helper counts with the number Claude Code
shows when it finishes, and a finished workflow counts with the total Claude Code shows for it. While a
workflow is still working, its helpers count with their latest reply.

## [3.9.3] - 2026-12-02

### Changed: the status bar names the plans Max and Ultra, and Session reads "unlimited" on Ultra

Anthropic renamed Max 5x to **Max** and Max 20x to **Ultra**, and the end of line 2 uses those names. Verified
Ultra accounts have no 5-hour limit, so Claude Code sends no 5-hour figure for them: the Session part reads
**unlimited** there instead of "-- undefined --". The Weekly part still shows the weekly limit.

## [3.9.2] - 2026-12-02

### Added: agent tokens on the status bar

Line 2 shows **agent tokens**: all helper agents of the session, added up, each with its size at its
last reply (the number Claude Code shows when that helper finishes). It reads them from the helpers'
transcripts that Claude Code keeps next to the session, and shows once a helper has run.

### Changed: the token counts sit on line 2

**main tokens** moved from line 1 to line 2, before the plan and version, next to agent tokens. It is
the size of the main conversation at Claude's last reply, so it drops after /compact; before Claude's
first reply it is not shown. Line 1 holds the project, model, effort, context, duration and path.

## [3.9.1] - 2026-12-01

### Changed: the conversation page button sits with the conversation choice

It moved from the folder row, where it read like another way to pick a folder, into the
conversation row: **Read the last one as a page**, next to Start fresh, Continue last and Pick from
history. It shows only while Claude Code is the chosen agent.

### Changed: Open config.txt is under Advanced options

The bottom row holds only Cancel and Launch. **Open config.txt** sits at the end of Advanced
options, with what it is for: the reply language, which AI a right-click opens and its default
options and first message, and auto-continue's limits.

## [3.9.0] - 2026-12-01

### Added: read a conversation as a page

The picker has a "Read last conversation" button under the folder. It opens the folder's latest
Claude Code conversation as a page in your browser: your messages and Claude's replies, each
paragraph in its own direction, so Hebrew and Arabic read right to left and English, file names and
code read left to right. Tables and lists follow the direction of their text. The tools Claude used
show as one line each that opens on a click, and they are left out when you print. The page is a
file on your computer (`%LOCALAPPDATA%\LaunchpadAI\conversation-pages`); nothing is sent anywhere.
Windows, with Claude Code.

### Added: open several projects at once

Next to the profiles, **Open several...** turns the profile chips into ticks. Tick the projects you
work on and click **Launch N profiles**: each opens in its own tab of the one Launchpad window, in
the order of the chips, exactly as it opens alone (agent, folder, model, conversation choice, flags,
startup text, environment). Everything is checked before anything opens: a missing folder, an agent
that isn't installed, or the same folder twice stops it with the profile's name. Claude Code
profiles open one after another, each once the launcher has taken the one before and its startup
text was typed. If one isn't taken in 30 seconds, the picker stops, says what opened and what
didn't, and stays open. Windows.

### Added: the tab that needs you shows it

With several projects open, the Windows Terminal tab where Claude waits for you gets a bell, and
the taskbar button flashes while the window is behind other windows. It makes no sound. The
installer sets Claude Code's own `"preferredNotifChannel": "terminal_bell"` in
`~/.claude/settings.json` only when you have no value of your own, records that, and puts it back
on uninstall. Launchpad's Windows Terminal profile rings with `"bellStyle": "taskbar"`. The tick
**Mark the tab that needs me** under Sound alerts turns it on and off.

### Added: quiet hours for the voice alerts

Choose two times, for example 22:00 to 07:00, and no voice alert plays between them, for Claude
Code, Codex, GitHub Copilot and Antigravity, nor the repeat reminder. The window may cross
midnight. Set it in the picker under Sound alerts, or with `voice.js quiet 22:00-07:00`
(`quiet off` removes it). Test Sounds and Preview still play.

## [3.8.3] - 2026-11-29

### Changed: the plan and the version are separate parts of the status bar

They are set apart with the same "|" as the rest of the bar: "Max 5x | v2.1.332".

### Changed: the Mac install log is in /Library/Logs

On a Mac, the installer writes its log to `/Library/Logs/ClaudeCodeLaunchpad/install.log`. Each
install adds to the end of the file and starts with a line that has the date.

### Added: the Node.js and Git installers are checked before they run

On a PC without winget, the installer downloads the official Node.js or Git installer itself. It
runs that file only when its SHA-256 matches the one Node.js or Git for Windows published for that
version. When it doesn't match, the installer deletes the file, says so, and points to the manual
download; the details show "install.cmd /node exit code: 11" (or /git).

### Changed: the Mac installer needs no Homebrew

On a Mac without Node.js, the installer installs Node.js 22.15.0 from nodejs.org's installer
package, the version the Windows installer uses. On a Mac with Homebrew, Homebrew installs it.
Git comes with Apple's Command Line Tools, which the installer sets up when they are missing.

### Fixed: folders with ";" in the name

A folder whose name contains ";" opens in one Windows Terminal tab named after the folder, for
Claude, Codex, Copilot and Antigravity. When a folder can't be reached, the "Folder not found" tab
shows its full name, whatever characters it has; press Enter to close that tab.

### Fixed: folders with "!" in the name

A folder whose name contains "!" opens with Claude in that folder, from a right-click and from
the picker, and its Windows Terminal tab shows the full name.

## [3.8.2] - 2026-11-26

### Added: the plan and the Claude Code version on the status bar

Line 2 of the status bar ends with your Claude plan and the Claude Code version number, for example
"Max 5x · v2.1.332". On a Claude Code trial that ends before the weekly reset, the Weekly part also
shows when the trial ends.

### Changed: "main tokens" on the status bar

The token count on line 1 reads "main tokens": it covers the main conversation, and tokens used
by helper agents are not in it.

## [3.8.1] - 2026-11-26

### Changed: the model and conversation choice are always in view

The picker shows the AI's model and the conversation choice (start fresh, continue last, pick from
history) right under the folder, for whichever AI is chosen. Advanced options holds the rest, most
used first: quick options and custom flags, sound alerts, auto-continue, terminal color, startup
slash commands, environment variables.

## [3.8.0] - 2026-11-26

### Fixed: "Attention required" when nothing was asked

The "Attention required" voice alert plays only when Claude's last reply asks you something.
Claude Code also sends its "waiting for your input" signal a minute after replies that ask
nothing, for example while a background task keeps going; those stay silent.

### Changed: Launchpad lives in %LOCALAPPDATA%\LaunchpadAI

Launchpad installs into `%LOCALAPPDATA%\LaunchpadAI`, and the setup no longer shows the word "Kivun".

- **An upgrade moves everything across:** settings, saved profiles, the AI agent choice, the Codex,
  Copilot and Antigravity records, and the logs. Shortcuts, right-click menus, the status line, the
  terminal profile, Copilot's sound alerts and Claude's add-ons point at the new folder, and the old
  `%LOCALAPPDATA%\Kivun` folder is removed.
- **Saved profiles and settings are never lost:** the old folder is removed only once `config.txt`
  and `profiles.json` are in the new one. If the new folder has no profiles, the picker reads them
  from the old folder. A folder picked on the setup's folder page gets them too.
- **This works whichever AI agent you use:** Claude's status line and add-ons move even when Codex,
  Copilot or Antigravity is the agent the setup starts.
- **Installing into the old folder on purpose** (for example with `/D=`) keeps it as it is.
- **Kivun Terminal** (`%LOCALAPPDATA%\Kivun-WSL`) is a different product and folder, and stays as it is.
- **A shortcut you made yourself** to the old folder's launcher needs to be made again.
- **The picker's theme choice** "Kivun (light blue)" reads "Light blue".

### Changed: Jon and Jessica are the default voices

Anyone who hasn't picked a voice hears **Jon**, and **Jessica** is the default when you pick
Female. Each default comes first in its list in the picker and in Choose Voice. A voice you picked
yourself stays as it is.

### Fixed: a Claude session that stops running commands after many resumes

With "Let Claude hand work to Codex" on, every resume or compact of a Claude session added three
more lines to that session's shell setup file. After about 25 resumes the file was cut mid-line and
every command Claude ran in that session failed. The Codex add-on now keeps one line per setting, and
a file that already grew goes back to three lines at the session's next start.

### Fixed: Windows Terminal's "invalid colorScheme" warning right after an install

The terminal fragment the installer copies now uses the same color scheme name, "Launchpad Color", as
the rest of Launchpad, and the color step defines the scheme before pointing the profile at it. A
Windows Terminal that was open during the install no longer reports a missing scheme.

### Changed: the setup no longer shows the word "Kivun"

The configuration page's checkbox reads "Apply the light-blue terminal theme (recommended)".

## [3.7.0] - 2026-11-22

### Changed: the developer options come last in Advanced options

The picker's Advanced options now list the everyday settings first: 4 Sound alerts, 5 Terminal
color and 6 Auto-continue. The developer tools, 7 Startup slash commands and 8 Environment
variables, moved to the end. The Advanced options button now names the everyday settings too.

### Added: 10 new voices for the voice alerts, and a Voice choice in the picker

Every alert now comes in 11 voices: the Original one, plus 10 new American voices made with
ElevenLabs, with the same text and the same triggers as before: 8 male (Adam, Will, Eric, Chris, Jon, Vincent, Hale, and the Original
voice) and 3 female (Bella, Laura, Jessica).

- **Adam is the new default.** Anyone who hasn't picked a voice hears Adam, upgrades included.
  The Original voice is still in the list. **Bella** is the default when you pick Female.
- **In the picker:** Advanced options → 🔊 Sound alerts → **Voice**: Male / Female, one chip per
  voice, and **▶ Preview** to hear the permission alert in the selected voice and pack.
- **Without the picker:** the new **Choose Voice** launcher, or `voice.js voice <name>` /
  `voice.js voices`. `voice.js status` shows the voice.
- Every agent (Claude, Codex, Copilot, Antigravity) uses the chosen voice. A clip a voice lacks
  plays the Original clip, so an alert never goes silent.
- The clips add about 16 MB to the sounds folder; the Windows installer grows from about 1.7 MB
  to about 11 MB.

### Changed: the Session bar never shows a reset later than the Weekly bar

When the weekly limit resets before the session would, the Session bar in the status bar now
shows the weekly reset time. The auto-continue watcher still waits for the session's own reset time.

## [3.6.0] - 2026-11-10

### Added: Claude hands work to Codex, on Windows

With both Claude Code and Codex on your PC, the installer now offers **Let Claude hand work to Codex**
on its components page. It sets up OpenAI's own free Codex add-on for Claude Code
([openai/codex-plugin-cc](https://github.com/openai/codex-plugin-cc) v1.0.6, Apache-2.0), so two AIs
from two companies work on the same job:

- **A second opinion:** in Claude, `/codex:review` has Codex read your changes and list the mistakes it
  finds. `/codex:adversarial-review` asks Codex to question the approach itself.
- **Hand over a job:** `/codex:rescue` and the job, for example `/codex:rescue fix the failing test`.
  Codex does it, and Claude shows what Codex says.

How it works:

- **Only when you ask.** OpenAI's add-on lets Claude hand jobs to Codex on its own. Launchpad's copy
  changes four lines so Claude waits for you. What changed and why: `docs/CODEX-ADDON.md`.
- **Limits.** What Codex does counts toward your Codex (ChatGPT) limits, not Claude's.
- **The automatic review stays off.** The add-on's automatic review after every Claude reply can loop
  and use up the limits, so Launchpad never turns it on.
- **When it appears.** Each install still chooses one AI agent, so the tick shows when this install
  leaves both on the PC: the agent chosen now plus the other one installed before. It starts ticked.
- **Unticking.** Untick it to leave it out; the next install remembers that. Running the installer
  again with it unticked takes it out.
- **No Git needed to install.** The add-on ships inside the installer, the files OpenAI released, so
  installing it needs no network and no Git.
- **Your own copy.** If you installed OpenAI's add-on yourself, Launchpad leaves yours as it is.
- **Uninstall** takes Launchpad's copy out. Codex, its sign-in and your conversations stay.

## [3.5.1] - 2026-11-09

### Fixed: the folder picker opens with the Launch button in view

On a PC with display scaling above 100% (125% or 150%, as on most laptops), the folder picker
opened too small and showed a scroll bar, so the Launch button sat below the window's edge until
you scrolled. The window was 20% too small at 125% and a third too small at 150%; this goes back
to the picker's move to its own signed program in 3.0.0. The profile row and the agent choice
(3.3.0) then pushed the Launch button further down.

- The picker now opens at its intended size at any display scaling, with everything down to the
  Launch button in view, and grows when Antigravity's data-use note or an update notice needs the
  room. It never grows past the screen.
- At 100% display scaling the picker keeps its old size unless its content needs more room.
- The README shows the current picker, with the choice of four AI agents.

## [3.5.0] - 2026-11-09

### Added: Google Antigravity CLI as a fourth AI agent, on Windows

The installer now also offers **Antigravity (Google)**, Google's coding agent (`agy`). Claude Code works
exactly as it did in 3.3.0, Codex and GitHub Copilot work as in 3.4.0, apart from the install fixes below,
and macOS stays Claude-only.

**Why Antigravity and not Gemini CLI:** since 18 June 2026 Gemini CLI no longer serves free or Google AI
Pro and Ultra accounts. That access moved to Antigravity CLI.

When you choose Antigravity (Google):

- The installer downloads Google's own installer and runs it (about 225 MB). It puts `agy.exe` in
  `%LOCALAPPDATA%\agy\bin` and adds that folder to your PATH. It needs no administrator rights and no
  Node.js. Google's installer checks the download against Google's published checksum. Launchpad then
  looks for `agy.exe` itself and reads its version: 1.5.3 or newer is needed. A copy you already have
  is updated first (`agy update`, one minute at most); if that fails, the copy stays.
- If it can't be installed, the installer says so and prints one line to run yourself in Command
  Prompt. A PC that already had another AI agent keeps starting that agent until Antigravity installs.
- Google's installer won't run when its own command line holds any of `& | ; < > ^`. Launchpad starts it
  without those. Its download uses Launchpad's curl setting that skips certificate revocation checks,
  as Anthropic's Claude Code download already does.
- The folder picker, right-click and Send To start Antigravity. Right-clicking a folder adds **Open with
  Antigravity CLI** and, inside a folder, **Open Antigravity CLI here**. The picker's button says **Launch
  Antigravity CLI**, and each profile keeps Antigravity's own model, options, startup message and
  environment variables, apart from the other agents'.
- `config.txt` gets `AGENT=antigravity` for Send To, and two new lines: `ANTIGRAVITY_FLAGS` and
  `ANTIGRAVITY_STARTUP_CMD`.
- **Continue last** reopens that folder's conversation, or starts a new one if it has none. It never opens
  another folder's. **Pick from history** starts a normal session and prints "Type /resume to choose a
  conversation.": Antigravity's list can only be opened from inside a session.
- Launchpad starts Antigravity in the folder's real spelling. Antigravity treats `C:\Work\Notes` and
  `C:\work\notes` as two different folders, so Continue needs the same spelling each time.
- The installer page now has four choices, in two rows of two: Claude Code, Codex, GitHub Copilot and
  Antigravity (Google).

**Google uses what you type, unless you switch that off.** The first time Antigravity opens, after the
sign-in and the colour scheme, its "Terms of Service & Data Use" screen has a tick, already set, that lets
Google collect and use what you type. Antigravity keeps the choice with your Google account, so the
installer can't change it for you. Launchpad tells you instead: the installer's Antigravity note and finish
page, the picker's note and Quick Start. Press Enter to clear the tick, then press the Down arrow, then the
Right arrow to reach **Done**, and press Enter. You can turn it off later too: type `/config` in
Antigravity, then change **Enable Telemetry**.

**The response language:** Launchpad adds a small plugin of its own in `%USERPROFILE%\.gemini\config\plugins\launchpad`
(four files). When Launchpad starts Antigravity, the plugin adds the language line to the new
conversation. Nothing in your own Antigravity files is edited. Sessions you start by hand, and Google's
Antigravity app, get no language line.

**One sound, and a status line:**

- The **done** sound plays when Antigravity finishes a reply, once per turn. There is no *permission*
  sound, because Antigravity has no event for its approval question. The sound plays only in launches
  from Launchpad, and follows the on/off switch in the picker.
- For launches from Launchpad, Antigravity's bottom line also shows the model, how full the conversation
  is, and how much of your weekly free limit is left, with the day and hour it resets. It is passed for
  that session only and never saved. If you chose your own status line in Antigravity's `settings.json`,
  Launchpad leaves it alone. The line is `antigravity-statusline.cmd` in the Launchpad folder.
- For Antigravity's session only, Launchpad sets PowerShell's script policy to `RemoteSigned`, when
  nobody has chosen a policy on that PC. Without it, `npm` fails inside the agent. Nothing is saved.
- Launchpad refuses Antigravity's permission bypasses in a profile: `--dangerously-skip-permissions`,
  `--mode auto`, and `--settings` (it could switch off the permission questions, and Launchpad uses
  `--settings` itself). It also refuses `--remote-control` and `--remote-agent`. One dash counts as two
  (`-mode auto` is refused too), and a word that isn't an option or an option's value, such as
  `changelog`, is refused because Antigravity would run it as one of its own commands. Narrower choices
  such as `--mode plan`, `--model` and `--sandbox` stay yours.
- Uninstalling deletes Launchpad's plugin folder and the right-click entries. It leaves Antigravity, its
  sign-in and its conversations. To remove the sign-in, delete the `gemini:antigravity` entry in
  Windows Credential Manager.
- The model box in the picker is free text, passed as `--model`: Antigravity gives no list to read.

**Limits:**

- The free plan has a weekly limit. Antigravity shows it, and Launchpad's status line too.
- If a folder has its own `AGENTS.md`, Antigravity may miss it in the very first message, so the first
  reply can come in English. Changing a profile's language doesn't change a conversation that has
  already started.
- Antigravity asks about trusting every new folder.
- No idle reminder sound and no auto-continue after the usage limit resets.
- macOS is still Claude Code only.

### Fixed: installs of Codex and GitHub Copilot

- When a Codex or Copilot install fails, Launchpad keeps starting the agent you already had. That check
  looked only for Claude Code (and, for Copilot, a working Codex). It now also notices a working
  Copilot or Antigravity, so one failed install no longer shows the "nothing is installed" repair message
  on a PC that has another agent.
- A new `config.txt` now has the `COPILOT_FLAGS` and `COPILOT_STARTUP_CMD` lines. 3.4.0 documented them
  but didn't write them. A `config.txt` you already have is not changed.

### Changed: the contact address

Reports and questions now go to **launchpad@excel-armor.com**. It is the same address in the README,
Security, Start Here, Troubleshooting, Quick Start and the diagnostics tool.

### Changed: the diagnostics tool

**Diagnostics** now has a section for Antigravity. It shows whether `agy.exe` was found, its version,
and whether Launchpad's plugin folder (four files) and the status line file are in place. It also checks
Launchpad's four new files. It only reads file names and a version: no account details, no PowerShell.

## [3.4.0] - 2026-11-07

### Added: GitHub Copilot CLI as a third AI agent, on Windows

The installer now also offers GitHub Copilot, GitHub's coding agent. Claude Code works exactly as it did
in 3.3.0, Codex does too apart from how it updates (below), and macOS stays Claude-only.

When you choose GitHub Copilot:

- The installer downloads the newest version with npm (about 170 MB). A copy npm installed earlier is
  updated to the newest version. A copy installed any other way is used if it is version 1.0.105 or
  newer, and otherwise left alone with a message. npm's copy needs Node.js 22 or newer: if yours is
  older, Launchpad says so and gives the command to update it. A stand-alone copy doesn't use Node.js.
- The folder picker, right-click and Send To start Copilot. Right-clicking a folder adds **Open with
  Copilot CLI** and, inside a folder, **Open Copilot CLI here**. The picker's button says **Launch
  Copilot CLI**, and each profile keeps Copilot's own model, options, startup message and environment
  variables, apart from the other agents'.
- **Continue last** reopens the newest conversation of that exact folder, or starts a new one and says
  so. It reads Copilot's own session folders, because Copilot's `--continue` opens another folder's
  conversation when this one has none. Launchpad keeps no record of its own. **Pick from history** shows
  Copilot's list of every folder's conversations.
- The two sounds work: *done* at the end of a reply and *permission* when Copilot asks before acting. They
  come from one file of Launchpad's own in Copilot's settings folder, which uninstalling removes. Copilot
  shows no review screen for it.
- Copilot's own status line also shows how full the conversation is and how much of your plan's limit
  you've used. The installer turns on these two items in Copilot's `settings.json`, unless you already
  chose them, and leaves that file alone if it isn't plain JSON. Uninstalling takes them out again if
  they're still on. `/statusline` inside Copilot changes what it shows.
- The response language is added through a file Launchpad owns, alongside your own instructions.
- Launchpad refuses Copilot's permission bypasses: `--allow-all`, `--allow-all-tools`, `--allow-all-paths`,
  `--allow-all-urls`, `--yolo`, `--autopilot`, `--mode autopilot`, and `COPILOT_ALLOW_ALL` in a profile.
- For Copilot's session only, Launchpad sets PowerShell's script policy to `RemoteSigned`, when nobody has
  chosen a policy on that PC. Without it, Windows PowerShell blocks `npm.ps1`, so `npm` fails inside Copilot.
  Nothing is saved and nothing extra is installed. PowerShell 7 stays optional.
- Copilot uses the terminal's colors, so Launchpad's light blue shows. Copilot's standard theme paints its
  own background over it. The installer sets Copilot's theme to `default`, the terminal's own colors, in
  the same `settings.json`, unless you already chose a theme. Uninstalling takes it out again if it's
  still `default`. `/settings theme github` inside Copilot brings back its standard look.

### Changed: choosing an agent updates the copy you have

When you choose Codex or GitHub Copilot in the installer, a copy that npm installed is now updated to the
newest version. Before, Codex was only updated when it fell below the minimum version. If the update fails,
or npm can't be reached, the copy you have stays and the install still succeeds. A copy installed any
other way is never changed.

### Changed: the docs on Auto-continue

Claude Code now continues by itself after a usage limit resets, unless the PC slept through the reset.
The README and Quick Start now say so, and that most people can leave Launchpad's **Auto-continue when
limit resets** off. The option itself works as before.

## [3.3.0] - 2026-11-06

### Added: Codex (OpenAI) as a second AI agent, on Windows

The installer now asks which AI agent to set up: Claude Code (the default, unchanged) or Codex,
OpenAI's coding agent. Everything Launchpad does for Claude Code stays exactly as it was in
3.2.2: the same launch, the same files, the same settings. macOS stays Claude-only.

When you choose Codex:

- The installer downloads Codex with npm (about 500 MB) and uses a copy you already have if it
  is version 0.166.0 or newer. An older copy that npm installed is updated after a notice;
  any other older copy is left alone with a message. Claude Code is not installed, and a
  Claude Code you already have stays.
- The folder picker, right-click "Open with" and Send To start Codex. The picker shows an agent
  choice when both agents are installed, and each profile remembers its own agent, model,
  options and startup message.
- Right-clicking a folder offers one entry per agent: **Open with ClaudeCode CLI** and
  **Open with Codex CLI**, each starting that agent whichever one the installer chose. With only
  one agent installed, only its entry shows. Send To follows the installer's choice.
- The picker's button now says **Launch ClaudeCode CLI** or **Launch Codex CLI**, for the agent
  selected.
- Codex gets a status bar (model, context, tokens, usage limits, folder) and two sounds:
  permission, when Codex asks before acting, and done, when it finishes a reply. Codex asks you
  to trust them once: choose **Trust all and continue** on its **Hooks need review** screen.
- The response language is passed to Codex, unless your Codex settings already hold
  instructions of your own: then yours are kept.
- The picker's startup message is sent to Codex as your first message. Commands that start
  with / can't run at startup.

Not available with Codex: right-to-left display (Codex shows Hebrew and Arabic left to
right), the idle reminder sound, and auto-continue after the usage limit resets.

Install, upgrade and uninstall:

- An upgrade keeps the agent you use. Running the installer again and choosing the other agent
  switches right-click launches to it; profiles keep their own choice.
- If Codex can't be installed and Claude Code is on the PC, nothing changes. On a PC with no
  agent yet, Launchpad shows a repair message until the installer is run again.
- Uninstalling removes only what Launchpad added to Codex's settings. Neither agent is
  uninstalled, and your sign-in and conversations stay.

### Added: the exact reset date in the status bar

The Session and Weekly bars now show the day and hour of the reset next to the countdown, in your
PC's local time: `resets in 4d4h (Tue Nov 10 01:47)`.

### Fixed: right-clicking a folder showed a Windows error

Since 2.6.4, a new install left the two right-click entries without their command, so choosing
one showed "This
file does not have an app associated with it". The installer now writes them where a normal user
can. Running this installer repairs an existing install.

### Fixed: the diagnostic report always said the folder picker was missing

It looked for the old `folder-picker.hta`, which the installer removes since 3.0.0. It now
checks `LaunchpadPicker.exe` and `folder-picker.html`, and also reports the chosen agent and
the Codex version.

## [3.2.2] - 2026-10-12

### Fixed: slash commands in right-to-left replies

The bundled [rtl-terminal](https://github.com/MohammedSaud404/rtl-terminal) plugin is now
v1.0.7 (unmodified, MIT). When a Hebrew or Arabic reply mentions a slash command outside code
formatting, such as /rtl off or /copy, the slash now sits on the left of the word, where it
belongs. Before, it showed on the far side, as in "rtl off/". The same holds for a flag such as
--model, a file type such as .env, and a path such as ~/notes. A slash or hyphen inside a word
stays where it is. Reported by Noam Brand, fixed upstream from his pull request.

## [3.2.1] - 2026-10-10

### Fixed: web links in right-to-left replies outside Windows Terminal

The bundled [rtl-terminal](https://github.com/MohammedSaud404/rtl-terminal) plugin is now
v1.0.6 (unmodified, MIT). Where Claude Code cannot show clickable links, as in the old console
window (conhost) and VS Code's terminal, the plugin now writes each link the way Claude Code
does there: a bare address once, and a named link as its text followed by the address in
brackets. Windows Terminal is unchanged.

The launcher no longer sets `FORCE_HYPERLINK=1` in the old console window. That 3.2.0
workaround stopped a bare link from showing twice, but it also hid the address of a named
link. v1.0.6 fixes the cause, so the workaround is gone.

## [3.2.0] - 2026-10-10

### Added: right-to-left replies read right to left on Windows

Claude's replies in Hebrew, Arabic, Persian, Urdu and the other right-to-left languages now
read the way they are written. Each right-to-left paragraph sits against the right edge,
bullets, numbers and quote bars move to the right, brackets face the right way, and a line
that starts with an English word no longer comes out scrambled. While you type a
right-to-left message, a preview above the input box shows how it will read.

This comes from [rtl-terminal](https://github.com/MohammedSaud404/rtl-terminal) v1.0.4 by
MohammedSaud404 (MIT), bundled unmodified with its license in `plugins\rtl-terminal`. Type
`/rtl off` inside Claude to turn it off and `/rtl on` to bring it back. The choice is
remembered.

What it does not change:

- Tool output, question dialogs, permission prompts, tables, code blocks and the input box
  itself stay exactly as Claude Code draws them.
- Copying right-to-left text with the mouse still pastes it scrambled, as it did before.
  `/copy` copies Claude's last reply as clean text.

Install, upgrade and uninstall:

- The installer registers the bundled plugin folder with Claude Code and turns rtl-terminal
  on. Neither step needs a login or the network, and running the installer again changes
  nothing.
- An upgrade that ships a newer copy of the plugin takes effect at the next Claude session.
- Uninstalling Launchpad removes the plugin and its two settings entries before it deletes
  the files, so Claude does not report a missing plugin afterwards.
- The macOS package is unchanged.

When Windows Terminal is missing, Launchpad runs Claude in the old console window
(conhost), which cannot show clickable links. There the plugin printed a web link in a
right-to-left reply twice and pushed the next line into the middle of the screen. The
launcher now sets `FORCE_HYPERLINK=1` in that window only, so the link appears once.
Starting `claude` yourself in the old console window skips the launcher, and such a link can
still appear twice there. Windows Terminal is not affected.

### Changed

- A new weekly GitHub check confirms the bundled plugin is still byte for byte the pinned
  upstream release, still passes its own tests on the newest Claude Code, and is still
  registered by the installer and removed by the uninstaller.
- The README shows before and after screenshots of right-to-left replies.

## [3.1.0] - 2026-09-03

### Added: Claude Code now stays on Anthropic's current release channel

Anthropic publishes Claude Code on two channels. `stable` is conservative and can sit on
the same build for weeks; `latest` is the current one. Whichever channel a machine installed
from is the one its built-in auto-updater follows from then on, so a Claude installed without
an explicit channel quietly falls behind while reporting itself up to date. Measured on
2026-09-03: `stable` was at 2.1.236 and `latest` at 2.1.258, twenty-two releases apart.

Launchpad now puts Claude on `latest` on every install and every upgrade, on both platforms:

- A fresh install passes `latest` to Anthropic's installer, so the first build is the current
  one and the updater follows the current channel from then on.
- An upgrade on a machine that already has Claude runs the new `configure-fast-updates.js`,
  which writes one key, `"autoUpdatesChannel": "latest"`, into `~/.claude/settings.json`.
  It downloads nothing; Claude's own updater picks up the newer build on its next check.
  Everything else in the settings file is left exactly as it was, and a settings file that
  cannot be parsed is left alone rather than overwritten.
- The macOS package does the same: `latest` on a fresh install, `claude install latest` when
  Claude is already there.
- The server recovery script passes `latest` too, so a repaired server does not come back a
  month behind.

If the channel cannot be set, the installer says so and carries on. Claude still works; it
just updates on the slower schedule.

### Changed

- The picker screenshot in the README was refreshed.

## [3.0.3] - 2026-08-19

### Fixed — "the path was not found", so Claude never started

Reported from the field: picking a project folder ended with a path error in the terminal
and no Claude. Cause: a trailing backslash on the picked folder. Inside a quoted argument
a trailing backslash **escapes the closing quote**, so

```
wt.exe ... -d "Y:\" -- "<launcher>.bat" --run
```

reaches Windows Terminal as ONE mangled argument (`Y:" -- <launcher>.bat --run`) instead of
three — Windows Terminal reports the starting directory cannot be found and the tab dies
before Claude runs. Measured on a real path: with the trailing slash a child process
received 1 argument instead of 3; without it, all 3 arrive intact. It bites whenever the
picked folder is a drive root (the browse dialog returns `Y:\`) or the path was typed with
a trailing slash — a Hebrew folder name is NOT required, though that is where it surfaced.

The launcher now normalises the work directory before using it: strip a trailing backslash,
and restore a bare drive letter as `Y:\.` so it remains a real directory. The tab title
already did this; the directory itself did not. Same fix applied to Kivun Terminal.

### Changed — an unreachable folder now says so, and never opens a different one

If the chosen folder cannot be reached for any other reason (the classic one: a mapped
network drive that is not connected yet), Windows Terminal used to answer with a bare
`error 0x80070002 ... cannot find the file specified` and the tab died — the user could not
tell what was not found. The launcher now checks first and shows a plain message naming the
path, in a terminal tab, since phase 1 runs hidden and an `echo` there would be invisible.

**It stops rather than substituting another folder.** Opening Claude somewhere the user did
not choose is worse than not opening it at all: they would start working and only later
notice the project was never loaded. Same rule applied to Kivun Terminal, whose silent
fall-back to the home directory was exactly that failure.

### Added — `tools/DIAGNOSE-HEBREW-PATH.cmd`

A double-click diagnostic for a machine where a non-English project path fails. It reports
the console codepage before/after `chcp 65001`, dumps the raw bytes of the last picked path,
checks whether that folder resolves, and runs a live Windows Terminal round-trip into a
Hebrew-named folder — then writes it all to the Desktop. It changes nothing on the machine
it runs on. Built because this class of bug differs per PC and guessing across machines
wasted releases before.

### Added — a clear warning on old Windows (Server 2012 R2 / 8.1)

On Windows versions older than Windows 10 / Server 2016, the install would appear to
run but two steps silently failed: Claude never downloaded (that old Windows has no
built-in `curl`, which the installer uses to fetch Claude) and the folder picker never
opened (no Edge **WebView2** runtime to draw its window). The result looked like a
broken product with two confusing error popups.

- The installer now **detects old Windows up front** and shows one plain message
  explaining exactly what is missing and recommending Windows 10/11 or Server 2019/2022,
  with a choice to stop (default) or continue at your own risk.
- A standalone **`server-recovery/` kit** (double-click `FIX-CLAUDE-ON-THIS-SERVER.cmd`)
  is included for anyone who must use such a server: it fetches a real `curl` via Node,
  installs Claude Code with Anthropic's official installer, and reports plainly whether
  Claude actually runs on that OS. On a server you use `claude` in a terminal; the
  picker window still needs WebView2, which that old OS cannot provide.

### Added — auto-continue "safe resume" + an `error` voice alert

Two small quality-of-life changes, both opt-outable:

- **Safe resume for auto-continue.** When the 5-hour limit resets, the watcher used
  to type a bare `continue`. It now (by default) types a short prompt that asks Claude
  to **run `git status` and re-read the file it was mid-edit on first**, so a change
  that already landed before the pause is reconciled instead of silently duplicated.
  This only guards the clean limit-reset resume — a hard crash mid-edit is still
  Claude's own checkpointing, not this. Turn it off with `AUTO_CONTINUE_SAFE_RESUME=false`
  in `config.txt` for the old plain `continue`. Only Claude can reconcile state, so the
  guard lives in the injected words, not in the (screen-blind) watcher.
- **`error` voice alert.** A fifth clip that is the failure counterpart of `done`:
  Claude plays `done` when a run finishes clean and `error` when it ends in a failure,
  so the sound alone tells you whether you're returning to a green result or a wall of
  red. Both clips are short; regular and funny versions included.

## [3.0.2] - 2026-08-06

### Fixed — a taskbar pin from an old version showed "folder-picker.hta is missing - reinstall"

If you pinned an **older** (pre-v3.0.0) version to your taskbar, clicking that pin
popped up *"folder-picker.hta is missing from ...\Kivun. Try reinstalling."* even
though the app was installed fine and the Desktop / Start-menu shortcuts worked.

**Why:** back then the picker launched through `folder-picker-launcher.wsf`, which
opens `folder-picker.hta`. v3.0.0 replaced both with the signed **LaunchpadPicker.exe**
and removed the `.hta` (the old `mshta.exe` + `.hta` combo kept tripping Windows
Defender). The installer updated the Desktop and Start-menu shortcuts, but **Windows
does not let an installer re-pin the taskbar** — so a taskbar pin kept its old target
and went on launching the retired `.wsf`, which then couldn't find the deleted `.hta`.

**Fix (this release):**
- The installer now **repoints an existing taskbar pin** to `LaunchpadPicker.exe`.
- It also **deletes the obsolete launcher leftovers** (`folder-picker-launcher.wsf`,
  `folder-picker.vbs`, the old `.js` launchers, and `folder-picker.hta.bak.*`) so the
  old flow can't run again.
- Fresh installs were never affected (they never shipped the `.wsf`). If you're an
  upgrader and the pin still misbehaves right after updating, sign out and back in
  once, or unpin it and re-pin from the Start-menu entry.

## [3.0.1] - 2026-07-26

### Changed — the Windows Terminal icon fixer is now signed too (second HTA retired)

`fix-wt-icon.hta` was the last remaining HTA in the product. Like the folder
picker before it, `mshta.exe` opening it could trip Windows Defender's LOLBin
heuristic. v3.0.1 retires it: the same signed **LaunchpadPicker.exe** now hosts
the icon fixer too, launched with a page argument (`LaunchpadPicker.exe
fix-wt-icon.html`). The exe gained one small bridge method (`CopyFile`, used for
the settings.json backup/restore) and an argument that selects which page to
host — with no argument it's the folder picker exactly as before, so existing
shortcuts are unaffected.

- New Start-menu entry: **ClaudeCode Launchpad CLI → Fix Windows Terminal Icon**.
- `fix-wt-icon.hta` is no longer installed and is removed on upgrade.
- No more HTAs ship in the product.

## [3.0.0] - 2026-07-25

### Changed — the folder picker is now a signed program, not an HTA (fixes the Defender false alarm)

Windows Defender's machine-learning heuristic repeatedly flagged the folder
picker as malware. The detection was never about the picker's contents or its
signature — it fires on the *command line* pattern `mshta.exe <a local .hta>`,
which is a common malware-delivery technique (a "living off the land" binary),
so it tripped no matter what the HTA did. Signing the launcher could not clear
it, because the process Defender sees is Microsoft's own `mshta.exe`, and an
`.hta` cannot carry a signature.

v3.0.0 removes `mshta` from the picture entirely. The picker is now
**LaunchpadPicker.exe**, a small signed native program that shows the *same*
window by hosting the existing picker UI inside the Microsoft Edge **WebView2**
control. The UI (layout, flags, profiles, colors, sounds, update check) is
unchanged — it is generated from the same source at build time — while the
handful of Windows operations it needs (read/write files, browse for a folder,
run a command) are handled by the signed program instead of ActiveX/COM.

Benefits: no more `mshta` LOLBin pattern for Defender to flag, the picker
process now carries the publisher's Authenticode signature (which builds
SmartScreen reputation over time), and the Start-menu / desktop shortcuts launch
the signed exe directly.

Notes:
- Requires the Microsoft Edge WebView2 Runtime, which ships with Windows 11 and
  with Microsoft Edge (so it is present on essentially all target machines). If
  it is ever missing, the picker shows a friendly message pointing to the free
  Microsoft download instead of failing silently.
- The legacy `folder-picker.hta` is no longer installed, and any leftover copy
  from a previous version is removed on upgrade.
- `.NET Framework 4.8` (built into Windows 10 1903+/11) is the only runtime the
  program itself needs — nothing extra to download.

## [2.9.3] - 2026-07-16

### Fixed — statusline now appears on a fresh PC without hand-editing settings.json

On a computer that did NOT already have Node.js, the installer installed Node in
an earlier step, but the installer process kept its OLD PATH for the rest of the
run. So the post-install steps that call `node ...` (statusline config, voice
alerts, terminal color, Windows Terminal profile) could not find `node` and
silently did nothing — most visibly, `~/.claude/settings.json` never got its
`statusLine` block, so Claude showed no statusline until the file was edited by
hand later (once a re-login had refreshed PATH). The installer now resolves
`node.exe` by its real path (`Program Files\nodejs`, with fallbacks) and calls it
directly, so these steps run reliably on a first-time install.

### Fixed — duplicate tabs on a fresh PC (the de-dupe was being skipped)

Same stale-PATH cause: the launcher gates its tab de-dupe behind
`where node && node dedupe-launch-tab.js`. On a fresh PC where `node` wasn't yet
on the Explorer-inherited PATH, that check failed and the de-dupe was skipped
entirely, so Windows Terminal's restore + the launcher's new tab produced two
identical tabs (which then got saved permanently). The launcher now adds Node's
real install dir to its PATH at the top of the script (same treatment Claude's
`.local\bin` already got), so the de-dupe — and the runtime statusline command
Claude spawns — work even before the first re-login.

### Fixed — two "ClaudeCode Launchpad CLI" rows in Add/Remove Programs

Some PCs showed the product **twice** in Apps & Features (e.g. an old `2.4.1`
alongside the current one). Cause: the earliest releases (pre-v2.6.4) installed
system-wide and wrote their uninstall entry to `HKLM` (needing admin); from v2.6.4
the installer went per-user and writes to `HKCU`. A per-user process can't delete
an `HKLM` key, so the old system-wide row was orphaned and lingered as a second
listing. The installer and uninstaller now clear that legacy `HKLM` entry in both
registry views (best-effort — it only takes effect when running elevated). New
installs never write `HKLM`, so no new duplicate can appear. For an existing ghost
on a PC where you can't elevate the installer, run the new one-click cleaner
`tools/Remove-Duplicate-Entry.cmd` (it self-elevates and removes ONLY the old
system-wide entry — never your current install, never the separate Kivun Terminal).

### Changed — "Create Desktop Shortcut" on the finish page is now ticked by default

The final-page checkbox is checked (V) by default, so the desktop icon is created
unless the user unticks it.

## [2.9.2] - 2026-07-13

### Fixed — opening a session no longer shows two tabs with the same project name

If Windows Terminal was set to reopen your tabs on startup (its
"firstWindowPreference": "persistedWindowLayout" option), a cold start restored
the previously-saved Launchpad tab for a project AND the launcher then opened a
fresh tab for that same project — so you got two identical tabs side by side.

Rather than turn tab-restore off (which would lose it for every window), the
launcher now prunes ONLY the tab for the project you're opening from Windows
Terminal's saved layout, immediately before it opens the window. Restore still
brings back everything else — other projects, other windows, non-Launchpad tabs
— and the launcher supplies this one project exactly once. Full restore, no
duplicate.

New `source/dedupe-launch-tab.js` (run in phase 1 of the launcher) does the
prune. It is best-effort and defensive: on a missing/unparsable state file, or an
unexpected shape, it does nothing and the launch proceeds normally. It only ever
touches tabs whose command line is the Launchpad launcher AND whose working
folder/title matches the project being opened, so other tabs are never disturbed.
Verified with isolated tests (target pruned; other project + PowerShell tab kept;
match-by-folder; malformed-state left untouched; same-named non-Launchpad tab not
pruned).

Note: this targets the common cold-start case. If Windows Terminal is already
open and the same project's tab is already showing, opening it again can still add
a second tab in that running window.

## [2.9.1] - 2026-07-13

### Fixed — Windows Terminal "invalid colorScheme" warning on install

Some installs showed *"Found a profile with an invalid colorScheme. Defaulting
that profile to the default colors"* when Windows Terminal started. Cause:
`source/apply-terminal-color.js` is meant to also write our "Launchpad Color"
scheme *into* `settings.json` (so the profile's pin always resolves), but it read
the file with a strict `JSON.parse`. Windows Terminal's `settings.json` normally
contains `//` comments (JSONC), so the parse threw and the script hit its safety
bail — never writing the scheme. Windows Terminal still materialized the profile
with `colorScheme: "Launchpad Color"` (inherited from the fragment), so if the
fragment wasn't merged at that instant (install race / an already-open window),
the pin pointed at a scheme WT couldn't find, and it warned.

Fix: the script now strips `//` and `/* */` comments (carefully preserving any
that appear inside string values) and tolerates trailing commas before parsing,
so the scheme upsert reliably lands in `settings.json`. A file that is still
unparsable after that is treated as genuinely corrupt and left untouched, exactly
as before. The `default` un-pin path is unchanged. Verified against a simulated
JSONC `settings.json` in the failure state (dangling pin resolved, the user's own
schemes preserved) plus unit checks for malformed-bail and string preservation.

## [2.9.0] - 2026-07-12

### Added — auto-continue after the 5-hour limit resets (opt-in, default off)

When Claude Code hits the 5-hour usage cap, the session stays alive but idle
until you come back and type something after the limit resets. Turn on the new
**Auto-continue when limit resets** toggle (folder picker, Advanced options — or
set `AUTO_CONTINUE=true` in `config.txt`) and a small background watcher does it
for you: it waits until the limit's real reset time passes, focuses this tab, and
types `continue` once so work resumes on its own.

This does **not** bypass the limit — it waits for the real reset time and then
resumes. It is conservative and capped by design:

- `AUTO_CONTINUE_MAX=5` — most times it will auto-continue in one run, then it stops.
- `AUTO_CONTINUE_FALLBACK_MIN=300` — if the limit blocks with no known reset time,
  wait this many minutes, then continue once.
- `AUTO_CONTINUE_QUIET=` — optional quiet hours `HH:MM-HH:MM` (local); never
  auto-continues inside that window.

**How detection works (recorded per gate G3):** native Windows has no wrapper
around Claude's output, so the watcher cannot read the screen. Instead
`statusline.mjs` persists the 5-hour usage %, its reset epoch, and the working
folder to `%LOCALAPPDATA%\Kivun\ratelimit-<hash(cwd)>.json` each render, and the
watcher uses the **fallback heuristic** (`five_hour.pct >= 99` at the last render)
as the BLOCKED signal.

**Caveats (also in the README):**

- Resumes only: PC must be awake (not asleep), the tab still open, Claude still
  running. It does not restart a closed tab.
- The watcher briefly brings the Claude tab to the foreground at reset time to
  type `continue`; if you happen to be typing in another app at that exact moment
  the word may land there.
- Because it can't see the screen, a **permission prompt** pending at reset time
  would receive the keystrokes. The **Auto-accept file edits** chip
  (`--permission-mode acceptEdits`) helps but only auto-accepts *file-edit* prompts;
  a pending command or tool prompt still receives the keys.
- Focus targets this tab's title (the project folder name), which is the real
  Windows Terminal window title, with the static app name as a cmd.exe-fallback; it
  focuses the window but can't disambiguate multiple project tabs inside it.
- A session that blocks without a final statusline render won't auto-continue.
- **ToS:** unattended automated continuation may violate the provider's usage
  policy and can spend quota on unwanted work. Defaults are conservative; use at
  your own risk.

Files: new `source/auto-continue.js` (WSH JScript watcher, spawned detached by the
launcher), `source/statusline.mjs` (persists the state file), the launcher `.bat`,
`config.txt`, the folder picker, and the NSI installer. New `source/test/RunUT.cmd`
covers the watcher's pure logic (cscript).

## [2.8.1] - 2026-07-06

### Added — pick your terminal color in the folder picker

The picker's **Advanced options** now include a **Terminal color** control: choose
`kivun` (light blue), `dark`, `black`, `white`, keep your own Windows Terminal
theme, or type a custom hex like `#1e1e2e` — no need to hand-edit `config.txt`.
**Apply now** recolors open Windows Terminal windows immediately (and saves the
choice for future launches); the text color is picked automatically for
readability.

## [2.8.0] - 2026-07-06

### Added — pick any terminal background color

`TERMINAL_COLOR` in `config.txt` now accepts far more than the old light-blue-or-nothing:

- Named themes: `kivun` (the light blue), `dark`, `black`, `white`, and `default`
  (keep your own terminal theme, don't touch it).
- Any custom color as a hex code, e.g. `TERMINAL_COLOR=#1e1e2e`.
- The **text color is chosen automatically** — dark text on a light background, light
  text on a dark one — so every color stays readable.

The choice is applied to the Windows Terminal profile and color scheme, so it sticks for
new windows and updates an already-open window; a change takes effect on the next launch.

### Fixed — `TERMINAL_COLOR=default` now really turns the color off

Setting `TERMINAL_COLOR=default` used to leave the blue background in place, because the
color scheme was pinned into the Windows Terminal profile regardless of the setting. The
color is now owned by a single step (`apply-terminal-color.js`) that **un-pins** the scheme
for `default`, so your own terminal theme shows through — on a fresh install and on upgrade.

### Added — type `exit` to run commands, then `claude` to come back

When Claude ends, the window no longer closes. It drops to a normal command prompt in the
same tab so you can run an update, a `git` command, anything — then type **`claude`** to
return to Claude with the same language and flags, or **`exit`** to close the tab.

## [2.7.6] - 2026-06-29

### Fixed — "Continue last conversation" no longer closes the tab on a fresh folder

If you chose **Continue last** in the picker (or pinned `CLAUDE_FLAGS=--continue` in
`config.txt`) and then launched a folder with **no previous conversation**, Claude Code
printed *"No conversation found to continue"* and exited immediately — and because the whole
Windows Terminal tab is that single `claude` call, the tab closed on its own, looking like the
launcher never opened.

- `claudecode-launchpad.bat` now detects that fast failure and **automatically reopens a fresh
  Claude session** with the resume flag stripped, so you land in a working session instead of a
  vanished tab. The retry runs once; a real session you worked in and then quit lasts longer
  than the 10-second guard and is never retried. Affects `--continue`/`-c` and `--resume`/`-r`.

### Fixed — upgrading no longer wipes your `config.txt`

Previous builds rewrote `config.txt` on **every** install, silently resetting your language,
theme, `CLAUDE_FLAGS` and `STARTUP_CMD` to the wizard defaults each time you upgraded. The
installer now **only generates `config.txt` on a first install** and **preserves your existing
one on upgrade**. Your saved picker profiles (`profiles.json` — the folders/combos you saved)
were already kept across an install-over-install upgrade and remain untouched.

## [2.7.5] - 2026-06-28

### Changed — clearer "turn off all voice alerts" guidance

Documented and clarified the single **global** off switch for the voice alerts, so a
non-technical user can silence everything for good without commands:

- **README** gained a "Turn all voice alerts off" section: the on/off setting is **global**
  (every project, folder and window — *not* per-project/per-profile), takes effect
  **immediately** with no restart (the flag is re-read before every sound), and **survives
  updates/reinstalls**. Two no-command ways: the picker's **Sounds: Off**, or `Sound OFF.cmd`.
- **Picker** — the 🔊 Sound alerts help text now states plainly that it's a global, instant,
  persistent switch (not per-project).
- Corrected the stale **permission** alert row to match v2.7.4 (real tool permissions only;
  question boxes and plan approval play *waiting*).

No behavior change to the alert engine — discoverability and wording only.

## [2.7.4] - 2026-06-28

### Fixed — "permission" alert no longer fires for questions / plan approval

The voice alert wired to the `PermissionRequest` hook was playing the **"permission required"**
clip for **every** interactive prompt — including `AskUserQuestion` (multiple-choice question
boxes) and `ExitPlanMode` (plan approval), which aren't real "allow this tool?" requests. That
made it sound like permission was needed when nothing tool-related was being asked.

`play.js` now reads the hook's `tool_name` and, when a `permission` event is actually an
`AskUserQuestion` or `ExitPlanMode` prompt, plays the gentler **"waiting"** clip instead. The
**"permission"** clip now means only a genuine tool-permission request (e.g. a file edit or a
command). The hook payload is read once and reused for both reclassification and the trigger
log, so `alerts.log` records the reclassified alert while still showing the real tool.

## [2.7.3] - 2026-06-28

### Added — voice-alert controls in the folder picker

The picker now has a **🔊 Sound alerts (voice)** section (under **Advanced options**) so you
can manage the voice alerts without hunting for the `.cmd` files in `~/.claude/sounds`:

- **Sounds: On / Off**, **Voice pack: Regular / Funny**, and a **Repeat reminder** toggle
  with a minutes box (clamped to the system's 15-minute maximum).
- **▶ Test Sounds** plays the four alerts (done / permission / waiting / save) in the
  selected pack.

The controls read and write `~/.claude/sounds/config.json` directly — the same file the
alert scripts read, re-read on every play — so changes **apply immediately, no restart**.
These are **global** settings (one switch for every folder, profile and session), unlike the
per-profile options above them. Every handler is wrapped never-to-throw, and the section
hides itself with a clear note when voice alerts aren't installed yet.

## [2.7.2] - 2026-06-28

### Fixed — installer is now fully idempotent (no duplicate sound hooks)

`configure-sound-hooks.js` now treats **any** of our sound scripts as "ours" when it
de-dupes — the Node `play.js` / `reminder.js` **and** a legacy Python `notify.py` /
`reminder.py` from an earlier hand-install. Before, a machine that already had the
Python prototype wired would end up with **both** systems on every event, so each alert
played (and logged) twice. Now repeat installs — and a Python→Node switch — always
collapse to a single Node hook set.

## [2.7.1] - 2026-06-27

### Added — voice-alert trigger log (`alerts.log`)

`play.js` now records one line per alert to `alerts.log` in the sounds folder: **when**
it fired, **which** project/session triggered it, **why** (the hook event plus the tool
or idle message), and **which** `.wav` actually played. Open it with the new **View
Alert Log** launcher or `node voice.js log`.

This makes a phantom "permission" sound diagnosable at a glance — a real one logs
`event=PermissionRequest`, while a stale-session ghost (a window opened before the hooks
were wired) logs `event=Notification`. Logging never throws and self-trims to the last
2000 lines. `play.js` now also runs `main()` only when invoked directly, so requiring it
from `reminder.js` / `voice.js` no longer fires (or logs) a stray play.

## [2.7.0] - 2026-06-27

### Added — voice alerts (done / permission / waiting / save), regular or funny

Claude Code now speaks short clips so you don't have to watch the screen, each tied to
the moment that actually means it:

- **done** — on-demand; the assistant plays it when it has genuinely finished (not on
  `Stop`, which fires at the end of every turn, not at true task completion)
- **permission** — the numbered **1. Yes / 2. No** confirm appears (`PermissionRequest`,
  interactive prompts only — never auto-approved tools)
- **waiting** — Claude has been waiting on you / ~60s idle (`Notification` with
  `matcher: "idle_prompt"`, so it never fires just because a permission prompt appeared)
- **save** — manual intervention, act by hand (on-demand)

Each alert has two recordings — a plain one and a joke one. Switch with the **Regular /
Funny Sounds ON** launchers or `node voice.js mode regular|funny`; clips live under
`regular/` and `funny/` with a `funny → regular → flat` fallback. An optional repeat
reminder (off by default) re-plays the *waiting* clip every couple of minutes once
you've gone idle, disarming on `UserPromptSubmit` / `PostToolUse` (capped at 15).

Pure **Node.js** (the runtime the installer already provides) plus bundled `.wav`
clips — no Python and **no PowerShell** (Windows playback uses the Windows Media Player
COM via `cscript`, which keeps installers clear of antivirus heuristics); macOS uses
`afplay`. The installer copies `source/sounds/` (both clip sets) to `~/.claude/sounds/`
and runs `configure-sound-hooks.js`, which idempotently merges the
PermissionRequest / Notification / UserPromptSubmit / PostToolUse hooks (done and save
stay on-demand) and preserves the user's settings across upgrades. Wired into the Windows
NSIS installer, the macOS `pkg` postinstall, and the three macOS build workflows.

## [2.6.20] - 2026-06-17

### Fixed — picker no longer opens two Windows Terminal tabs per launch

Launching from the desktop icon could open **two identical tabs** for the same
folder. Instrumented logging proved the picker's `ok()` handler fired twice
~0.3s apart (a double-click on **Launch**, or Enter-plus-click after a radio had
focus), each running `claudecode-launchpad.bat READFILE` and adding its own
`wt new-tab`. `folder-picker.hta` `ok()` now carries an **idempotency guard**
(`window.__ccLaunched`): once a launch is committed, any second `ok()` returns
immediately, so at most one tab opens regardless of how the launch was triggered.
Validation failures (empty/missing folder) do not set the flag, so the user can
still correct a bad path and retry. This was **not** a Windows Terminal
`firstWindowPreference` / layout-restore issue.

### Fixed — "Download" / "release notes" buttons in the update banner did nothing

The update banner's **Download vX** and **release notes** links were silently
rejected by the `isTrustedUpdateUrl()` security allowlist. The GitHub Releases
API returns URLs with the repo's canonical casing
(`github.com/noambrand/Launchpad-CLI/...`), but the allowlist compared them
**case-sensitively** against the lower-cased `GITHUB_REPO`
(`noambrand/launchpad-cli`), so no prefix ever matched and the click was a no-op.
The comparison is now **case-insensitive** (GitHub org/repo names are
case-insensitive); the original-cased URL is still what gets opened, and the
`objects.githubusercontent.com` asset-CDN prefix is unchanged. Introduced by the
`kivun-terminal -> launchpad-cli` reference lowercasing (a5ccbdf).

### Fixed — installer now stamps the real version

`ClaudeCode_Launchpad_CLI_Setup.nsi` `PRODUCT_VERSION` was left at `2.6.18`
through the 2.6.19 release, so the installer wrote `2.6.18` to `$INSTDIR\VERSION`
and the picker's "you have vX" banner under-reported. Bumped to `2.6.20`
(`VIProductVersion` / `FileVersion` too).

## [2.6.19] - 2026-06-16

### Fixed — folder picker now applies the conversation choice (--continue / --resume) at launch

The picker's **Continue last / Pick from history** radio was shown in the flag
preview but **dropped at launch**. `composeFlagsForConfig()` deliberately keeps
`--continue` / `--resume` out of `config.txt` so a right-click "Open with..."
launch can't inherit them and crash a folder with no prior session
("No conversation found to continue") — but nothing else wrote the choice, so the
launcher's one-time-flags reader (`kivun-claude-flags.txt`) always saw an empty
file. `folder-picker.hta` now writes the choice to that one-time sidecar in `ok()`
(`writeOneTimeFlags`), which `claudecode-launchpad.bat :run_claude` applies to that
single launch then deletes; a phase-1 guard clears a stale sidecar on any
non-picker (right-click / direct) launch so it can never leak in. `config.txt`
still excludes the conversation flags. Ports the kivun-terminal-wsl v1.4.34
picker-resume fix to Launchpad's existing one-time-flags mechanism.

## [2.6.18] - 2026-06-10

### Fixed — diagnostics tool: install-log section was broken by a batch parsing bug

The v2.6.17 `launchpad-diagnostics.cmd` wrapped its install-log and Node-MSI-log
sections in an `if ... (…) else (… echo (…))` block. cmd.exe mis-parses the
parentheses *inside* the echoed text, so the compound statement errored with
"`)` was unexpected at this time" — and that parse error fires regardless of which
branch runs, which suppressed the **install-log dump** (the single most useful piece
of diagnostic data). Rewritten with plain `if exist` / `if not exist` statements (no
parenthesised blocks); the full report now generates cleanly (verified end-to-end:
all 11 sections, zero parse errors).

## [2.6.17] - 2026-06-10

### Added — one-click Diagnostics & Problem Report tool (bundled + downloadable from the release)

When something doesn't work, users can now send a complete diagnostic report in
one click instead of describing the problem from memory.

- New **`launchpad-diagnostics.cmd`**: writes `Launchpad-Report.txt` to the Desktop
  (and `%LOCALAPPDATA%\Kivun`) and opens it in Notepad. It captures the Launchpad +
  Windows version, whether each launcher file is present (a **missing** one is the
  tell-tale sign antivirus removed it), Claude Code / Node / Windows Terminal /
  winget / Git detection, running antivirus, a Windows Defender quarantine hint,
  and the install log. **No admin, no PowerShell, nothing is sent automatically** —
  the user chooses whether to email it (launchpad@excel-armor.com) or attach it to a GitHub
  issue.
- Reachable two ways: **Start Menu → ClaudeCode Launchpad CLI → Diagnostics**, and —
  crucially — as a **standalone download on the GitHub release page**, so a user
  whose *install itself* failed (Defender quarantine, a hung step) and therefore has
  no Start-Menu shortcut can still grab the tool and report back.

### Fixed — docs no longer tell Windows users to "Run as Administrator"

The installer has been per-user (no admin) since v2.6.4, but `START_HERE.txt` and
`QUICK_START.md` still said to run it as Administrator. Corrected — double-clicking
it normally is right; admin is only ever requested by Node's own MSI if needed.

## [2.6.16] - 2026-06-10

### Fixed — Windows Defender false-positive that quarantined the launcher (app wouldn't start)

On a Windows 11 PC, Defender's machine-learning heuristic flagged
`folder-picker-launcher.wsf` as `Trojan:Script/ObfusScript.A!ml` and quarantined
it **plus the Start-Menu shortcut** — so the app couldn't launch at all. It was a
false positive, but the script *pattern* (a `wscript`-run `.wsf` that runs
`mshta` and then a hidden `.bat`) is what its ML associates with droppers.

- Removed `folder-picker-launcher.wsf` entirely. The Start-Menu/Desktop shortcuts
  now run **`mshta.exe folder-picker.hta`** directly (the picker UI itself), and
  the HTA's Launch button starts `claudecode-launchpad.bat` from within — same
  one-click UX, with no separately-launched script file for Defender's ML to flag.

### Fixed — installer hung at the Windows Terminal step on PCs that already had it

On a PC that already had Windows Terminal, `where wt.exe` didn't see it (the
App-Execution-Alias dir isn't on the installer process's PATH), so install fell
through to `winget install` — which **hung the whole installer**.

- `install.cmd` now also checks `%LOCALAPPDATA%\Microsoft\WindowsApps\wt.exe`, so
  an already-installed WT is detected and skipped. When WT really is missing, the
  winget call uses `--disable-interactivity` (so it can never wait on a prompt)
  and is **optional** — it never hangs or fails the install (the launcher falls
  back to a plain console when WT is absent).

## [2.6.15] - 2026-06-08

### Fixed — removed the antivirus-flagged fallback (McAfee "terminated a suspicious app")

A fresh test PC showed McAfee blocking the install with a "Threat Blocked /
terminated a suspicious app" popup. The install log named the culprit:

```
[Claude Code] Primary download failed. Trying the built-in OS downloader...
The system cannot execute the specified program.    <- certutil terminated by McAfee
```

The `certutil -urlcache -split` fallback added in v2.6.13 is a well-known
malware download technique (a "LOLBin"), so McAfee terminates it on sight — the
fallback itself was the suspicious-looking action.

- `source/install.cmd` **no longer uses `certutil` (or any LOLBin) to download.**
  The Claude step relies on curl, which now carries the robust `.curlrc`
  (http1.1 + retry) from v2.6.14 and no longer needs a second downloader. If curl
  genuinely can't reach `claude.ai` (often AV web-protection blocking the
  domain — seen as `curl: (6) Could not resolve host: claude.ai`), it says so
  plainly and points at the manual installer instead of running a flagged tool.

### Changed — prefer Microsoft-signed winget over script-driven elevation

To stop the installer from *looking* like privilege-escalation malware:

- `source/install.cmd` now installs Node.js and Git via **winget first** —
  winget is Microsoft-signed and handles its own elevation through a trusted
  process. The official-MSI path that uses our `cscript`/`ShellExecute "runas"`
  elevation helper (`install-node-elevated.js`) is now only a fallback for PCs
  without winget, instead of the default. Same for Windows Terminal (already
  winget-only).

### Added — antivirus / SmartScreen reassurance for users

So a false-positive warning doesn't read as "this is malware":

- `README.md`, `TROUBLESHOOTING.md`, and the release-notes template now explain
  that the unsigned installer may trip SmartScreen/McAfee, why it's a false
  positive (open-source, official tools only, no LOLBin tricks), how to proceed
  (More info → Run anyway / allow `claude.ai`), and how to verify the file on
  VirusTotal. Code-signing is the durable fix and is tracked separately.

### Changed — version bump

- `ClaudeCode_Launchpad_CLI_Setup.nsi` — `PRODUCT_VERSION` 2.6.14 → 2.6.15;
  `VIProductVersion` / `FileVersion` → 2.6.15.0.
- `source/folder-picker.hta` — `FALLBACK_VERSION` → 2.6.15.
- `README.md` — badge cachebust `v2.6.14` → `v2.6.15`; picker.png alt-text bump.
- `START_HERE.txt` — banner → v2.6.15.

## [2.6.14] - 2026-06-08

### Fixed — root cause of the stalled/black Claude Code install (schannel + Anthropic's un-retried download)

v2.6.13 made *our* download retry, but a test on a clean personal PC (no
corporate proxy) showed the install still stalling on a silent black terminal,
and `claude.exe` never landing in `%USERPROFILE%\.local\bin`. Reading Anthropic's
actual installer chain (`claude.ai/install.cmd` → `bootstrap.cmd`) revealed the
true root cause:

- Windows' built-in `curl` uses the **schannel** TLS backend, which aborts large
  HTTPS downloads from Cloudflare/HTTP-2 CDNs with `(56) missing close_notify` or
  `(35) connection was reset` — it has no stream termination point and treats the
  missing TLS close as a possible truncation attack.
- Anthropic's `bootstrap.cmd` fetches the ~50 MB `claude.exe` with a **bare
  `curl -fsSL` and no retry**, so that schannel reset kills the binary download.
  We can't edit Anthropic's script.

**Fix:** `source/install.cmd` now writes a `.curlrc` (forcing `http1.1` +
`retry`/`ssl-no-revoke`) and points `CURL_HOME` at it. Forcing HTTP/1.1 gives
every response a `Content-Length` terminator, so curl never waits on
`close_notify`; the retries ride out transient resets. Because **child processes
inherit `CURL_HOME`**, Anthropic's own `curl -fsSL` picks up the same resilience
— fixing the binary download we don't control, without reimplementing it.
Verified on Windows 11 (curl 8.18.0 Schannel): the same `curl -fsSL` that failed
now completes against `downloads.claude.ai`. `CURL_HOME` is set only inside the
installer's process, so the user's own curl is unchanged afterward.

### Changed — install experience no longer looks frozen

The Claude step downloads a ~50 MB binary, but every phase's output was
redirected to the log file, so the installer console sat **black and silent** for
minutes and read as a freeze (the reported confusion).

- `source/install.cmd` now prints clean, user-facing milestones to the screen via
  a new `:say` helper (e.g. `[Claude Code] Downloading and installing Claude
  (~50 MB). This can take a minute or two — please don't close this window...`,
  then `[Claude Code] Installed.`), while the noisy curl/winget/msiexec output
  still goes only to `%LOCALAPPDATA%\Kivun\install-log.txt`. Each line is written
  to both screen and log.

### Changed — version bump

- `ClaudeCode_Launchpad_CLI_Setup.nsi` — `PRODUCT_VERSION` 2.6.13 → 2.6.14;
  `VIProductVersion` / `FileVersion` → 2.6.14.0.
- `source/folder-picker.hta` — `FALLBACK_VERSION` → 2.6.14.
- `README.md` — badge cachebust `v2.6.13` → `v2.6.14`; picker.png alt-text bump.
- `START_HERE.txt` — banner → v2.6.14.

## [2.6.13] - 2026-06-08

### Fixed — Claude Code step failed on networks that break curl ("installation may have failed")

On a real test PC the installer finished Node.js fine but then popped
"Claude Code installation may have failed." The new install log
(`%LOCALAPPDATA%\Kivun\install-log.txt`) pinned the cause precisely:

```
curl: (35) Send failure: Connection was reset          <- Node download
curl: (56) schannel: server closed abruptly (missing close_notify)   <- Claude download
[ERROR] Failed to download Claude Code installer.
```

Both curl downloads were being mangled by a TLS-inspecting proxy/antivirus on
that network. Node survived because `:install_node` falls back to **winget**
(which uses the OS HTTP stack); the Claude step had **no fallback** — a single
curl failure aborted it with exit code 3, which is what the dialog reports.

- `source/install.cmd` `:install_claude` is now resilient like the Node step:
  - **curl** is retried with `--retry 3 --retry-all-errors --retry-delay 2`
    (rides out transient resets/`close_notify`) and `--ssl-no-revoke` (skips the
    CRL/OCSP checks such proxies frequently break).
  - If curl still fails, it falls back to **`certutil`**, which downloads via the
    OS HTTP stack (WinINET / system proxy) — the same path winget used
    successfully on this network. Built into every Windows; no PowerShell, no
    extra prerequisites.
  - The no-curl case now also routes through certutil instead of failing
    immediately, and the final error message points at a proxy/firewall/AV as
    the likely blocker plus the manual https://claude.ai/download link.

### Changed — version bump

- `ClaudeCode_Launchpad_CLI_Setup.nsi` — `PRODUCT_VERSION` 2.6.12 → 2.6.13;
  `VIProductVersion` / `FileVersion` → 2.6.13.0.
- `source/folder-picker.hta` — `FALLBACK_VERSION` → 2.6.13.
- `README.md` — badge cachebust `v2.6.12` → `v2.6.13`; picker.png alt-text bump.
- `START_HERE.txt` — banner → v2.6.13.

## [2.6.12] - 2026-06-03

### Fixed — Node.js install failed with exit code 1 (MSI 1603 / Error 1925)

On a clean PC the installer aborted the Node.js step with "exit code: 1". The
verbose MSI log showed the real cause:

```
Error 1925. You do not have sufficient privileges to complete this
installation for all users of the machine.
... success or error status: 1603
```

Node's official MSI installs **per-machine** (`C:\Program Files\nodejs`), which
needs elevation. The Launchpad installer deliberately runs **per-user**
(`RequestExecutionLevel user`, since v2.6.4), so calling `msiexec /qn`
non-elevated could never succeed — it returned 1603 and `install.cmd` exited 1.

- New `source/install-node-elevated.js`: installs the Node MSI via a single UAC
  elevation prompt (`ShellExecute "runas"`), staying silent (`/qn /norestart`)
  and writing a verbose MSI log. It captures the real msiexec exit code through
  a sentinel file (absolute, invoking-user path, so it also works under
  over-the-shoulder UAC) and reports a distinct code when the user declines the
  prompt. The rest of the installer stays per-user — only msiexec elevates, and
  Node's install location does not depend on which account approves UAC.
- `source/install.cmd` `:install_node` now calls the helper instead of a bare
  `msiexec /qn`, and surfaces the failure code and log path on error.
- `source/install.cmd` now appends every phase's output to
  `%LOCALAPPDATA%\Kivun\install-log.txt`, and the Node MSI verbose log to
  `%LOCALAPPDATA%\Kivun\node-msi.log`, so a failed install always leaves
  evidence on disk (previously nothing was logged — NSI runs the script with a
  hidden console).
- `ClaudeCode_Launchpad_CLI_Setup.nsi`: bundles the new helper and, on Node
  failure, points the user at both log files and reminds them to approve the
  UAC prompt.

### Fixed — Claude Code step failed with "'curl.exe' is not recognized"

Exposed by the new install log on a real test PC: the Node.js step now succeeds,
but the Claude Code step then failed to download because `curl.exe` was suddenly
"not recognized" — even though curl had just worked for the Node download.

Root cause: `:refresh_path` **replaced** `PATH` with the raw registry `Path`
values. The system `Path` is a `REG_EXPAND_SZ`, and `reg query` returns it
**unexpanded** (literal `%SystemRoot%\system32;...`). cmd doesn't re-expand
those, so `C:\Windows\System32` effectively fell off `PATH` and `curl.exe` /
`where.exe` stopped resolving. The Node step was unaffected only because it uses
curl *before* the first `refresh_path`; the Claude step calls `refresh_path`
first.

- `source/install.cmd` `:refresh_path` now **appends** the registry entries to
  the existing (correctly expanded) `PATH` instead of replacing it — System32
  stays, and newly-installed dirs (e.g. `C:\Program Files\nodejs`, stored
  literally) are still picked up.

### Fixed — launcher falsely reported "Claude Code not found" right after install

On the same test PC, Claude's native installer placed `claude.exe` in
`%USERPROFILE%\.local\bin` and noted that dir "is not in your PATH" yet. The
launcher's `where claude` check would then fail and abort with
"Claude Code not found" (plus outdated `npm install` advice) even though Claude
was installed — because a shortcut-spawned shell keeps the old PATH until the
user logs out/in.

- `source/claudecode-launchpad.bat`: adds `%USERPROFILE%\.local\bin` to `PATH`
  (when `claude.exe` is there) at the top of the script, so both the initial
  launch and the Windows Terminal relaunch find Claude immediately — no reboot
  required. Also corrected the not-found message (point to the installer /
  claude.ai/download and the log-out/in hint, not `npm`).

### Changed — version bump

- `ClaudeCode_Launchpad_CLI_Setup.nsi` — `PRODUCT_VERSION` 2.6.11 → 2.6.12;
  `VIProductVersion` / `FileVersion` → 2.6.12.0.
- `source/folder-picker.hta` — `FALLBACK_VERSION` → 2.6.12.
- `README.md` — badge cachebust `v2.6.11` → `v2.6.12`; picker.png alt-text bump.
- `START_HERE.txt` — banner → v2.6.12.

## [2.6.11] - 2026-05-27

### Fixed — picker always opens with Opus as the default model

The Default profile now never persists the model selection. Previously, if a
user launched with Sonnet, the Default profile saved `model: "sonnet"` and the
picker would silently open on Sonnet next time — even though the user never
asked for Sonnet to be the permanent default.

- `captureDialogToProfile`: when saving the Default profile, always writes
  `"opus"` for the model field regardless of what was selected at Launch time.
- `applyProfileToDialog`: when loading the Default profile, always sets the
  model radio to Opus regardless of what is stored.
- Named project profiles are unaffected and continue to remember their own
  model as an explicit per-project choice.
- Applied to both `source/folder-picker.hta` (Windows) and
  `kivun-terminal-wsl/payload/folder-picker.hta` (WSL).

### Changed — version bump

- `ClaudeCode_Launchpad_CLI_Setup.nsi` — `PRODUCT_VERSION` 2.6.10 → 2.6.11;
  `VIProductVersion` / `FileVersion` → 2.6.11.0.
- `source/folder-picker.hta` — `FALLBACK_VERSION` → 2.6.11.
- `README.md` — badge cachebusts `v2.6.10` → `v2.6.11`; picker.png alt-text bump.
- `START_HERE.txt` — banner → v2.6.11.

## [2.6.10] - 2026-05-26

### Fixed — picker model selection now reliably honors Sonnet/Haiku

Selecting a non-default model (Sonnet/Haiku) in the picker's Advanced section
could silently launch Opus anyway. The model `<label>` radios were implicitly
associated with their `<input>` (no `for`/`id`), so under HTA's IE engine,
clicking the label *text* (e.g. "Sonnet") did not check the underlying radio —
`getRadioValue()` still returned the previously-checked `opus`, which is what
got written to `config.txt` and launched.

- `source/folder-picker.hta`: each model radio now has an explicit `id` with a
  matching `<label for>`, plus an `onclick` that force-checks the radio via
  `setRadioValue('flag-model', <value>)`. Clicking either the circle or the
  label text now registers the choice. No behavior change to the default
  (Opus remains the default); only deliberate picks are affected.

### Changed — version bump

- `ClaudeCode_Launchpad_CLI_Setup.nsi` — `PRODUCT_VERSION` 2.6.9 → 2.6.10;
  `VIProductVersion` / `FileVersion` → 2.6.10.0.
- `source/folder-picker.hta` — `FALLBACK_VERSION` → 2.6.10.
- `README.md` — badge cachebusts `v2.6.9` → `v2.6.10`; picker.png alt-text bump.
- `START_HERE.txt` — banner → v2.6.10.

## [2.6.9] - 2026-05-26

### Added — open new projects as tabs in one window, named by project

Launching ClaudeCode Launchpad always opened a brand-new Windows Terminal
window. Now a second (and every later) launch opens a **new tab** in the same
window, so you can work on multiple projects side by side.

- `source/claudecode-launchpad.bat`: the Windows Terminal launch now targets a
  named window — `wt.exe -w "ClaudeCodeLaunchpad" --maximized new-tab …` — so
  the first launch creates the window and subsequent launches add tabs to it.
  (`--maximized` only applies when the window is first created.)
- **Each tab is named by its project folder** (e.g. `gvSIG`). The launcher
  computes the folder basename and passes it as `--title`.
- `suppressApplicationTitle: true` is now set on the `ClaudeCode Launchpad CLI`
  Windows Terminal profile so Claude can't overwrite the tab title with its own
  "Claude Code". Applied in both WT fragments and `source/apply-wt-settings.js`,
  which also removes the old static `tabTitle` so the per-tab `--title` wins.

### Release sweep

- `ClaudeCode_Launchpad_CLI_Setup.nsi` — `PRODUCT_VERSION` 2.6.8 → 2.6.9;
  `VIProductVersion` / `FileVersion` → 2.6.9.0.
- `source/folder-picker.hta` — `FALLBACK_VERSION` → 2.6.9.
- `README.md` — badge cachebusts `v2.6.8` → `v2.6.9`; picker.png alt-text bump.
- `START_HERE.txt` — version bumped.

## [2.6.8] - 2026-05-25

### Hardened — upgrades no longer leave a stale "update available" banner

After installing a new build, a launcher window left open from the *previous*
build kept showing the old version's `🆕 Update available` banner (e.g. "you
have v2.6.6" right after installing v2.6.7). The launcher is an HTA hosted by
`mshta.exe`; it loads into memory and runs its GitHub update check only **once**
at window load, so an already-open window never re-checks against the newly
installed files. The on-disk install was correct — the open window was just
running old code.

Two belt-and-suspenders fixes:

- **Installer now closes running launcher windows before overwriting files.**
  New `source/close-launchers.js` (pure WSH + WMI, no PowerShell) terminates
  any `mshta.exe` whose command line references `folder-picker.hta` — targeted,
  so unrelated mshta windows and this product's own `fix-wt-icon.hta` are left
  alone. Run from the temp plugins dir at the start of `SecCore` (so it works
  even before `$INSTDIR` is touched, and on first installs) and again at the
  start of uninstall so `RMDir` isn't blocked by an open window. Best-effort:
  any failure is swallowed and never blocks the install.
- **Installer now writes `$INSTDIR\VERSION` as the single source of truth.**
  `readInstalledVersion()` already preferred this file and only fell back to the
  HTA's hardcoded `FALLBACK_VERSION` when it was absent — but nothing ever wrote
  it, so the self-reported "you have vX" figure depended entirely on the HTA
  constant being bumped. The figure now always matches what was actually
  installed.

### Docs

- `docs/QUICK_START.md` — added a "Pin it to your taskbar (Windows)" section, mirroring the installer finish-page tip, so the one-click blue icon is discoverable.

### Release sweep

- `ClaudeCode_Launchpad_CLI_Setup.nsi` — `PRODUCT_VERSION` 2.6.7 → 2.6.8;
  `VIProductVersion` / `FileVersion` → 2.6.8.0; ships `close-launchers.js`;
  writes `VERSION`; closes launchers on install + uninstall.
- `source/folder-picker.hta` — `FALLBACK_VERSION` → 2.6.8.
- `README.md` — badge cachebusts `v2.6.7` → `v2.6.8`; picker.png alt-text bump.
- `START_HERE.txt` — version bumped.

## [2.6.7] - 2026-05-25

### Fixed — Launchpad profile could open a bare cmd.exe instead of Claude

On a machine where the ClaudeCode Launchpad profile had been *materialized* into Windows Terminal's `settings.json` (`source: ClaudeCodeLaunchpad`), the materialized entry could end up with **no `commandline` key**. Windows Terminal then fell back to the global `defaultProfile` (Command Prompt), so the window opened a bare `cmd` shell **without Claude**. The same profile had also had its keys **duplicated 4×** by the legacy string-splicing `apply-wt-settings.js` (the duplication noted in the v2.6.6 follow-ups below).

- Repair: a materialized `ClaudeCodeLaunchpad` profile now always carries `"commandline": "cmd /c claude"`, and duplicate keys are collapsed to a single set.
- A leftover window restored by `"firstWindowPreference": "persistedWindowLayout"` can make this present as *"two windows open, one without Claude"* — closing all Windows Terminal windows once clears the restored layout.

### Changed — `source/apply-wt-settings.js` rewritten to parse real JSON (was string-splicing)

The previous version edited `settings.json` by raw string insertion. Its only idempotency guard was a text search for `"colorScheme"`, so repeated installs appended the same keys again and again (the 4× duplication above) and it never wrote a `commandline`. Rewritten to:

- `JSON.parse` → mutate the object → `JSON.stringify` — inherently idempotent, and collapses any pre-existing duplicate keys;
- always set `"commandline": "cmd /c claude"` on the materialized profile;
- strip a UTF-8 BOM before parsing and write UTF-8 (no BOM), the encoding Windows Terminal expects;
- back up `settings.json` first and **bail without writing** if the file can't be parsed (e.g. hand-edited JSONC), so a malformed file is never clobbered.

### Note — `fix-wt-icon.hta` tooling now actually committed

The v2.6.6 entry described `source/fix-wt-icon.hta` + `source/FIX_WT_ICON_README.txt`, but those files were never committed with that release. They are included here.

### Release sweep

- `ClaudeCode_Launchpad_CLI_Setup.nsi` — `PRODUCT_VERSION` 2.6.6 → 2.6.7; `VIProductVersion` / `FileVersion` → 2.6.7.0.
- `README.md` — badge cachebust `v2.6.6` → `v2.6.7`; picker.png alt-text version bump.
- `START_HERE.txt`, `source/folder-picker.hta` (`FALLBACK_VERSION`) — version bumped.

## [2.6.6] - 2026-05-24

### Fixed — Windows Terminal tab/taskbar icon (broken since v2.2.0)

The Windows Terminal profile pointed its `icon` at `%LOCALAPPDATA%\Kivun\claude_code.ico`, but v2.2.0 renamed the shipped icon to `claude_icon.ico` and updated everything **except** the two WT fragment files. Since then Windows Terminal has been pointing at a non-existent file, so the Launchpad profile showed the wrong/stale icon on the tab and no Kivun icon on the taskbar when minimized (on machines upgraded from a pre-v2.2.0 install, a leftover `claude_code.ico` made the tab show the *old* icon).

- `source/claudecode-launchpad-wt-fragment.json` and `source/claudecode-launchpad-wt-fragment-nocolor.json`: `icon` now references `claude_icon.ico` (the file the installer actually ships), matching the shortcut, Add/Remove Programs, and context-menu entries which were already correct.

No other behavior change. Users upgrading should close all Windows Terminal windows and relaunch so WT reloads the fragment; a leftover `claude_code.ico` from a very old install can be deleted.

> **Follow-up (2026-05-24): the fragment fix alone does not repair already-customized machines.** On a machine where the Launchpad profile was customized, WT materializes it into `settings.json` (`source: ClaudeCodeLaunchpad`) and that entry can shadow the fragment. On at least one upgraded machine the materialized profile also had its keys duplicated 4× (legacy `apply-wt-settings.js` appending on every install) and **no explicit `icon` key**, so the icon fell back to the generic WT icon. First manual fix: open `%LOCALAPPDATA%\Packages\Microsoft.WindowsTerminal_8wekyb3d8bbwe\LocalState\settings.json`, find the `ClaudeCodeLaunchpad` profile, remove the duplicated keys, add an `"icon"`, save, then fully close and relaunch WT (all windows).
>
> **Follow-up 2 (2026-05-24): the tab icon and the taskbar/window icon are loaded by *different* code paths in WT, and only the tab path is robust.** After adding the `icon` key above, the **tab** showed the Kivun icon correctly but the **taskbar button stayed generic** — even with the launch working directory and the icon both on `C:`. This is upstream bug [microsoft/terminal#16233](https://github.com/microsoft/terminal/issues/16233) (open, Priority-3): WT's window/taskbar icon loader is fragile about local `.ico` references and silently fails to render them while the tab loader succeeds. Confirmed *not* the cause on this machine: icon file is valid (16/32/48/64 px, 32bpp) and on the same drive as the launch dir. Suspected remaining trigger: the window-icon loader not resolving the `%LOCALAPPDATA%` environment variable that the tab loader resolves fine. **Current mitigation:** the profile `icon` was changed from `%LOCALAPPDATA%\\Kivun\\claude_icon.ico` to a **literal absolute path** (`C:\\Users\\<user>\\AppData\\Local\\Kivun\\claude_icon.ico`) on the same drive as the launch directory. Per #16233 the only *fully* reliable taskbar icons are same-drive literal paths or built-in `ms-appx:` icons; cross-drive paths and `https:` URLs are confirmed to fail. The installer should write the expanded literal path into the fragment at install time (the fragment can't carry a per-user absolute path); tracked as a follow-up.

### Added — `fix-wt-icon.hta` automated repair tool (+ two HTA bugs fixed during testing)

New `source/fix-wt-icon.hta` automates the manual `settings.json` repair above: backs up the file, locates the `ClaudeCodeLaunchpad` profile, sets `"icon"` to the **expanded literal absolute path** (`%LOCALAPPDATA%` resolved at runtime via `ExpandEnvironmentStrings`, e.g. `C:\Users\<user>\AppData\Local\Kivun\claude_icon.ico`) per Follow-up 2 above, and saves. Companion `source/FIX_WT_ICON_README.txt` documents both the automated and manual paths. No PowerShell — runs via `mshta.exe` ([[no-powershell]] project rule).

Two bugs surfaced and were fixed while testing the tool on a live machine:

- **`'JSON' is undefined`** — `mshta.exe` renders in IE7 document mode by default, where the native `JSON` object (IE8+ standards mode) does not exist, so `JSON.parse` threw. Fixed by adding `<meta http-equiv="X-UA-Compatible" content="IE=edge">` as the first `<head>` element, forcing the modern IE11 script engine — matching the already-working `source/folder-picker.hta`.
- **`Invalid character`** — the file was read with `OpenTextFile(..., -1)` (UTF-16) and written with `CreateTextFile(..., true)` (UTF-16), but Windows Terminal stores `settings.json` as **UTF-8 (no BOM)**. Reading UTF-8 bytes as UTF-16 mangled the text and broke `JSON.parse`; the write path would have corrupted the file. Replaced both with `ADODB.Stream`-based `readUtf8()` / `writeUtf8NoBom()` helpers, again mirroring `folder-picker.hta`. The backup-before-write step meant no settings files were harmed by the failed runs.

### Fixed — no longer deletes the sister Kivun Terminal (WSL) product's shortcut + right-click menu

This installer used to treat `Kivun Terminal` as its own former name and, on every install/uninstall, delete `$DESKTOP\Kivun Terminal.lnk`, `$SMPROGRAMS\Kivun Terminal`, and the `KivunTerminal` folder context-menu keys. Those now belong to a **separate, still-installed product** — the WSL-based Kivun Terminal (`noambrand/kivun-terminal-wsl`) — so this was wiping that product's desktop shortcut and "Open with Kivun Terminal" menu whenever this installer ran. Removed that cleanup from `SecCore`, the uninstaller, and the finish-page shortcut function. The two products now coexist: this one owns the `ClaudeCodeLaunchpad` namespace, the other owns `KivunTerminal`. (This installer still cleans up its *own* legacy `Kivun` ARP entry and Windows Terminal fragment.)

### Changed — finish-page checkboxes default to unchecked

"Create Desktop Shortcut" and "View Quick Start Guide" on the installer's finish page are now unchecked by default (`MUI_FINISHPAGE_RUN_NOTCHECKED`, `MUI_FINISHPAGE_SHOWREADME_NOTCHECKED`).

## [2.6.5] - 2026-05-18

### Added — statusline reasoning-effort field + opt-in extras

The bottom-of-session statusline (`source/statusline.mjs`, internal version bumped v2.1 → v2.2) now surfaces the reasoning effort level (low/medium/high/max) that Claude Code 2.1.x supports via `/effort`. Inspired by [jftuga/claude-statusline](https://github.com/jftuga/claude-statusline), which also exposes session cost, cache tokens, and tokens/minute — those land here as **opt-in** fields so the bar stays clean for users who don't want them.

#### `source/statusline.mjs`

- **New default field `effort:<level>` on line 1**, magenta, placed right after the model name. Three-tier resolution chain in `readEffort()`:
  1. `d.effort.level` from the JSON Claude Code pipes to the statusline. Forward-compat for [anthropics/claude-code#40261](https://github.com/anthropics/claude-code/issues/40261) (request to expose effort on the statusline payload) — still open as of 2026-05, also tracked under #38476, #31415, #27747.
  2. `CLAUDE_CODE_EFFORT_LEVEL` env var. Useful as an explicit override per shell.
  3. `effortLevel` key from `~/.claude/settings.json`. Picks up the user's saved default. **Known gap:** stale on mid-session `/effort` overrides — Claude Code doesn't rewrite `settings.json` when the user toggles effort during a session, so the statusline will show whatever was set at session start. Upstream limitation; no workaround until Anthropic ships #40261.

  If none of the three resolve, the field is hidden (cleaner than rendering a misleading `auto` placeholder).

- **Three opt-in fields, off by default** — each gated by a single env var matched by `truthy()` (`1`/`true`/`yes`/`on`):
  - `KIVUN_SL_COST=1` — renders `$X.XX` from `d.cost.total_cost_usd` in green.
  - `KIVUN_SL_CACHE=1` — renders `cache:<N>` (sum of `cache_read_input_tokens` + `cache_creation_input_tokens`, formatted as M/K/raw) in blue.
  - `KIVUN_SL_TPM=1` — renders `tpm:<output_tokens_per_minute>` in cyan, suppressed when session duration is under 5 s.
- **No installer changes.** Env vars beat installer-controlled flags here because adding new keys would have meant touching `ClaudeCode_Launchpad_CLI_Setup.nsi` and the macOS `.pkg` postinstall scripts. Env vars require touching neither — `setx KIVUN_SL_COST 1` on Windows or `export KIVUN_SL_COST=1` in shell rc on macOS, and the field appears. Trade-off: less discoverable; documented in `TROUBLESHOOTING.md` to compensate.
- **Imports added:** `fs`, `path`, `os` (needed for the `settings.json` fallback read). First time the file has imports.

#### Release sweep

- `ClaudeCode_Launchpad_CLI_Setup.nsi` — `PRODUCT_VERSION` 2.6.4 → 2.6.5; `VIProductVersion` and `FileVersion` → 2.6.5.0.
- `README.md` — cachebust `cb=v2.6.4` → `v2.6.5` (both badges); picker.png alt text version bumped.
- `source/folder-picker.hta` — `FALLBACK_VERSION = "2.6.4"` → `"2.6.5"`.
- `START_HERE.txt` — banner version bumped.
- `TROUBLESHOOTING.md` — new section documenting the four statusline env vars (`CLAUDE_CODE_EFFORT_LEVEL`, `KIVUN_SL_COST`, `KIVUN_SL_CACHE`, `KIVUN_SL_TPM`).

#### Sister repo

Same statusline change shipped same day in `noambrand/kivun-terminal-wsl` as Kivun Terminal v1.4.10.

## [2.6.4] - 2026-05-08

### Security fixes from internal audit

A security audit of the v2.6.3 codebase surfaced three HIGH-severity issues — one in the NSIS installer, two in the picker. All fixed in this release.

#### Fixed (HIGH)

- **`ClaudeCode_Launchpad_CLI_Setup.nsi` — installer no longer requests admin elevation (audit #1).** v2.6.3 and earlier shipped with `RequestExecutionLevel admin` while writing per-user files into `$LOCALAPPDATA\Kivun` and the right-click context menu into `HKLM`/`HKCR`. Under "over-the-shoulder" UAC (a regular user enters an admin's password), `$LOCALAPPDATA` resolves to the **admin's** profile, not the invoking user — so the desktop shortcut, picker, and Windows Terminal fragment land where the real user can't reach them. Fixed: `RequestExecutionLevel user`; uninstaller entry moved from `HKLM` to `HKCU`; right-click context menu moved from `HKCR Directory\shell\...` to `HKCU Software\Classes\Directory\shell\...`; `CLAUDE_CODE_STATUSLINE` env var moved from `HKLM SYSTEM\...\Environment` to `HKCU\Environment`. Uninstaller also best-effort cleans the legacy HKLM/HKCR locations from v2.6.3-and-older admin installs (silently no-ops without admin, which is fine).
- **`source/folder-picker.hta` — JScript injection via profile chip onclick (audit #2).** v2.6.0–v2.6.3's `populateProfileChips()` HTML-escaped profile names with `&#39;` for the single quote, then interpolated them into `onclick="switchToProfile('NAME')"`. IE/HTA HTML-decodes attributes **before** evaluating the JS, so `&#39;` becomes `'` again and a profile name like `x'); evil(); //` survives the escape and runs as JScript with full ActiveX privileges. Fixed by passing a profile **index** (a literal integer, no interpolation risk) and looking up the name from trusted state inside a new `switchToProfileByIndex()` handler.
- **`source/folder-picker.hta` — `WshShell.Run` trusted attacker-controllable URL in update banner (audit #3).** v2.6.1's update-check feature interpolated GitHub's `browser_download_url` into `onclick="openUpdateUrl('URL')"`. Two layers of risk: (a) `escapeHtml` did not escape `'`, so a hostile JSON response with `'` in the URL could break out of the JS string; (b) under a corp-MITM root CA, the JSON itself can be rewritten to point `browser_download_url` at any URL and ride the user's click into arbitrary download/run. Fixed two ways: (1) URLs stashed in module-scope `__pendingReleaseUrl`/`__pendingDownloadUrl` read by parameter-less click handlers — no string interpolation; (2) new `isTrustedUpdateUrl()` allowlists the URL prefix to `https://github.com/noambrand/kivun-terminal/`, `https://api.github.com/repos/noambrand/kivun-terminal/`, and `https://objects.githubusercontent.com/`; anything else is silently rejected.

#### Not fixed in this release (deferred)

- **MEDIUM #4 — `KIVUN_CLAUDE_BIN` env validation.** Applies to the WSL sister repo only (this repo doesn't ship the BiDi wrapper). N/A here.
- **MEDIUM #5 — synchronous WinHttp call hangs picker UI ≤ 5 s on hostile networks.** Marked as known limitation; async rewrite isn't worth destabilising a working feature.
- **MEDIUM #6 — quote injection if `installDir` contains `"` or `&`.** Theoretical; NTFS forbids `"` in paths.

#### Confirmed clean (negative findings)

- ✅ No hardcoded secrets in source
- ✅ Bash and batch launchers correctly quote user paths
- ✅ No DLL search-order hijacking opportunities
- ✅ NSIS uninstaller `RMDir /r` is path-bounded — can't be tricked into root delete
- ✅ `data.tag_name` from GitHub API is `escapeHtml`'d before innerHTML


## [2.6.3] - 2026-05-08

### Doc/version consistency sweep across bundled .txt files

User feedback: *"the txt has the old version noted, all txt should have the updated txt version number to prevent confusion. every release needs to check consistency for all documents and github notes on read me and release notes."*

- **`START_HERE.txt`** — header banner bumped from `ClaudeCode Launchpad CLI v2.0.1` to `v2.6.3`. The file ships inside the installer (visible to first-time users opening the install dir), so a stale "v2.0.1" header was misleading them.
- **`README.md`** — version cachebust query `cb=v2.6.2` → `v2.6.3` so shields.io re-fetches version + downloads badges.
- **`source/folder-picker.hta`** — `FALLBACK_VERSION = "2.6.2"` → `"2.6.3"`.
- **`ClaudeCode_Launchpad_CLI_Setup.nsi`** — `PRODUCT_VERSION` 2.6.2 → 2.6.3; `VIProductVersion` and `FileVersion` → 2.6.3.0.

### Process change

Going forward: every release scans `git ls-files` for stale version refs (any `v2.X.Y` older than the upcoming tag) in `*.txt` and `*.md` files BEFORE the tag is pushed. CI doesn't enforce this yet — it's a manual checklist item until a workflow validates it. The reason this slipped on v2.6.2: I bumped `.nsi PRODUCT_VERSION` and `docs/CHANGELOG.md` at release time but never grep'd the rest of the tree.


## [2.6.2] - 2026-05-08

### Update-available banner in the picker + table fixes + bigger collapsed window

User feedback after v2.6.1: comparison-table parenthetical in the README was missing `+ startup slash-commands` (the WSL sister repo had the full feature list, this one was clipped), and the picker should detect when a newer release is available and offer one-click download.

- **`source/folder-picker.hta`** — new yellow banner at the top of the picker (above the profile chip row) that reads *"🆕 Update available: vX.Y.Z (you have vA.B.C) — release notes — [Download vX.Y.Z]"*. Banner appears only when `compareVersions(latestTag, installed) > 0`. Hidden by default; rendered only after a successful API check. Has a `✕` dismiss button (hides until next launch) and a "release notes" link to the GitHub release page. The `Download` button shells out via `WSHShell.Run` to the asset URL — opens in the user's default browser, which starts downloading `ClaudeCode_Launchpad_CLI_Setup.exe` immediately.
- **`source/folder-picker.hta`** — new helpers: `readInstalledVersion()` (reads `installDir\VERSION`, falls back to a hardcoded `FALLBACK_VERSION = "2.6.2"` since this repo's `.nsi` doesn't yet write the file at install time); `compareVersions(a, b)` (numeric tuple compare); `checkForUpdate()` (synchronous `WinHttp.WinHttpRequest.5.1` GET against `https://api.github.com/repos/noambrand/kivun-terminal/releases/latest` with 5 s timeouts, picks the asset matching `/^ClaudeCode_Launchpad_CLI_Setup\.exe$/i`). All errors swallowed silently. The check is deferred via `setTimeout(checkForUpdate, 100)` from `init()` so the picker renders before the sync HTTP call blocks the UI thread.
- **`source/folder-picker.hta`** — collapsed-window height bumped from 615 px to 690 px so the optional update-banner fits without triggering scrollbars when shown.
- **`README.md`** — comparison table parentheticals at lines 48 and 61 updated from `(folder + model + flags + env vars)` to `(folder + model + flags + env vars + startup slash-commands)` to match the actual feature list and the WSL sister repo's table.
- **`ClaudeCode_Launchpad_CLI_Setup.nsi`** — `PRODUCT_VERSION` 2.6.1 → 2.6.2; `VIProductVersion` and `FileVersion` → 2.6.2.0.

### Why FALLBACK_VERSION exists

The picker reads `VERSION` from `installDir` to know what's installed. This `.nsi` doesn't currently write a `VERSION` file at install time (unlike the kivun-terminal-wsl sister), so on every install `readInstalledVersion()` falls back to the constant baked into the HTA. That means the "you have vX.Y.Z" line in the banner reflects the **picker's** version, not the original installer's — close enough until the .nsi grows a `FileWrite "${INSTDIR}\VERSION" "${PRODUCT_VERSION}"` line in a follow-up.


## [2.6.1] - 2026-05-07

### Collapse Advanced section in picker + fix sticky `--continue` bug

User feedback after v2.6.0: the picker's five-section layout (model / flags / startup-cmds / env-vars on top of folder selection) was overwhelming for first-time users, and a separate report that right-clicking a folder via the desktop shortcut crashed Claude with `No conversation found to continue` even when the user hadn't asked for `--continue`.

- **`source/folder-picker.hta`** — sections 3 (Claude flags), 4 (startup slash commands), 5 (environment variables) wrapped in a collapsible `<div id="advanced-body">` toggled by a single button labelled `▶ Advanced options — click to show model, flags, startup slash commands, env vars`. Default state is collapsed regardless of profile content. Window opens at a compact 615 px and grows to fit content when the toggle is clicked (`autoSizeToContent` switches between fixed 615 px collapsed and dynamic `scrollHeight + 60` expanded; HTA's scrollHeight measurement is unreliable when content is `display:none`, so the collapsed branch hardcodes the value rather than measuring).
- **`source/folder-picker.hta`** — new `composeFlagsForConfig()` helper used in the `writeFlagsToConfig` call. It excludes `--continue` and `--resume` (the two values from the `flag-conv` radio group). `composeFlags()` still includes them for the live preview and the actual launch. The reason: right-click "Open with ClaudeCode Launchpad CLI" reads `CLAUDE_FLAGS` from `config.txt` and runs `claude` with those flags in the chosen folder; if a previous picker session set `flag-conv=Continue last`, the resulting `CLAUDE_FLAGS=--continue` line poisoned every right-click launch on a folder with no prior session. Conversation flags are now per-launch only — they affect the current click but never become sticky.
- **`ClaudeCode_Launchpad_CLI_Setup.nsi`** — `PRODUCT_VERSION` 2.6.0 → 2.6.1; `VIProductVersion` and `FileVersion` → 2.6.1.0.


## [2.6.0] - 2026-05-06

### Named profiles + per-profile env vars (parity with kivun-terminal-wsl v1.4.x)

The picker dialog grows a **profile bar** (chip row) at the top so users with multiple projects can save folder + model + flags + startup commands + env vars as named combos and switch between them with one click. Direct port of the v1.4.x feature from the kivun-terminal-wsl sibling, adapted for Launchpad CLI's no-WSL-boundary architecture.

#### Added

- **`source/folder-picker.hta`** — top-of-dialog profile chip row (one chip per saved profile, active highlighted blue). `+ New` saves the current dialog state as a new named profile; `Rename` and `Delete` manage existing ones (Default is undeletable, auto-rebuilds from `config.txt` if `profiles.json` is missing). New §5 for `KEY=VAL` environment variables (one per line, `#` comments allowed, KEY validated as `[A-Za-z_][A-Za-z0-9_]*`). Resolved-command preview rebuilt: shows the full `$ claude <flags>` line plus secondary lines for startup-cmds and env-vars (`↳ then types: …`, `↳ with env (masked): KEY=…(set), …`). Env values **masked by default** for screenshot safety; `👁 show values` toggle reveals them. Profiles persist to `%LOCALAPPDATA%\Kivun\profiles.json`.
- **`source/claudecode-launchpad.bat`** — env-var loading block before the `claude` invocation. Reads `%LOCALAPPDATA%\Kivun\kivun-env.txt` (written by the picker on Launch) and `set`s each `KEY=VAL` in cmd scope. Unlike kivun-terminal-wsl, **no `WSLENV` plumbing needed** — Launchpad CLI runs natively on Windows so cmd-set env vars reach the spawned `claude` process directly.

#### Changed

- **`source/folder-picker.hta`** — chip rendering uses `innerHTML` with inline `onclick` attributes instead of `createElement + .onclick` (the latter is unreliable for dynamically-created HTA elements; the former works because IE parses the attribute string into a real handler at render time).
- **`source/folder-picker.hta`** — `+ Low effort` chip removed from the flag-chip palette. `+ High effort` remains. Existing profiles get `--effort low` auto-scrubbed from `customFlags` on load via `scrubDeprecatedFlags()` (persisted so the scrub runs once).
- **`source/folder-picker.hta`** — Custom flags textbox `placeholder` attribute emptied per user feedback.
- **`README.md`** — both compare tables get a new "Named profiles per project" row. Picker bullet copy updated to lead with profiles. Version + downloads badge URLs gain `&cb=v2.6.0` cachebust so GitHub camo refetches fresh SVGs immediately.
- **`ClaudeCode_Launchpad_CLI_Setup.nsi`** — `PRODUCT_VERSION` 2.5.0 → 2.6.0; `VIProductVersion` and `FileVersion` → 2.6.0.0.

#### Compatibility

- `profiles.json` is created on first run from the existing `CLAUDE_FLAGS=` line in `config.txt`. No data lost; existing pinned flags become the Default profile.
- macOS port of the profile feature is not in v2.6.0; the .pkg installer continues to ship the v2.5.0-equivalent picker. Mac parity is on the v2.7.x roadmap.

## [2.5.0] - 2026-05-06

### Folder picker dialog overhaul

Replaces the old single-purpose BrowseForFolder picker with a unified HTA dialog that combines path selection, model + flag selection, and startup commands into one window — parity with the kivun-terminal-wsl sibling.

#### Added

- **`source/folder-picker.hta`** — single dialog with four sections:
  1. Type or paste a Windows path
  2. Browse Folder Tree (native dialog still available)
  3. Claude flags (optional): model radio buttons (Opus default / Sonnet / Haiku / Let Claude decide), conversation radios (Start fresh / `--continue` / `--resume`), 10 simple-user chip buttons (Respond in Hebrew, Low effort, High effort, Concise responses, Step-by-step reasoning, Always include tests, Auto-accept file edits, Read-only, Don't fail if Opus is busy, Confirm before changes), free-text Custom field, live "Effective:" preview
  4. Startup slash commands textarea — multi-line support, each line typed into Claude after the TUI loads
- **`source/folder-picker-launcher.wsf`** rewritten — invokes `mshta.exe` on the HTA, terminates cleanly if the user cancels (no `%USERPROFILE%` fallback that looks like a phantom launch).
- **`source/inject-startup-cmd.js`** — handles multi-line startup commands; types each line + Enter with an inter-command delay so Claude registers each as a separate slash command.
- **`source/save-defaults.js`**, **`source/write-startcmd.js`** — UTF-8-safe helpers; `save-defaults.js` rewrites `config.txt` in place, preserving comments and other keys.
- **`STARTUP_CMD`** in `config.txt` for persistent default.

#### Removed

- **`source/folder-picker.wsf`** — superseded by the HTA, which has Browse, type-path, and flag selection in one window. The native `BrowseForFolder` dialog is still callable from inside the HTA via the **Browse Folder Tree** button.
- **`source/claudecode-launchpad-choose-folder.bat`** — the text-input + flag-prompts + save-as-default flow it implemented now lives inside the HTA, with no cmd-window prompts.

#### Changed

- **`source/claudecode-launchpad.bat`** — reads `STARTUP_CMD` from `config.txt`, spawns `inject-startup-cmd.js` when a startcmd file is queued, comments updated to reference the HTA picker.
- **NSI installer** — ships the HTA + helpers, no longer the deleted `folder-picker.wsf` or `choose-folder.bat`. Pre-install dialog warns users to close active CLI sessions before upgrading.
- **README.md** — `picker.png` screenshot at top showing the new dialog.

---

## [2.4.1] - 2026-04-12

### Security Fixes - IMPORTANT UPDATE

**macOS users should update immediately.** This release fixes critical security vulnerabilities in the macOS installer.

#### Fixed Vulnerabilities

1. **Command Injection via Configuration File** (Critical - CVE pending)
   - **Risk**: Malicious code execution if config.txt is modified
   - **Fix**: Removed `eval` usage, implemented proper argument passing
   - **Affected**: macOS installer v2.4.0 only
   - **Impact**: Desktop shortcut and Finder Quick Action now safely handle user-provided flags

2. **Privilege Escalation via Temporary Sudo** (High)
   - **Risk**: Passwordless sudo could persist if installer is interrupted
   - **Fix**: Added trap handler to ensure cleanup even on crash/Ctrl+C
   - **Affected**: macOS installer v2.4.0 only
   - **Impact**: `/etc/sudoers.d/` cleanup now guaranteed

3. **Unquoted Variable Expansion** (Medium)
   - **Risk**: Malformed paths or flags could break execution
   - **Fix**: Proper quoting throughout macOS scripts
   - **Affected**: macOS installer v2.4.0 only

#### Recommendation

If you installed v2.4.0 on macOS:
1. **Download and install v2.4.1** to get security fixes
2. **Verify no leftover sudo files**: `ls /etc/sudoers.d/kivun-brew-temp` (should not exist)
3. **Review your config.txt** if you edited it manually

Windows installer is **not affected** by these vulnerabilities.

See `SECURITY_REVIEW_v2.4.0.md` for full technical details.

---

## [2.4.0] - 2026-04-12

### Changed - Windows & macOS
- **Claude Code native installer**: Migrated from deprecated `npm install -g @anthropic-ai/claude-code` to Anthropic's official native installer
  - **Windows**: `curl -fsSL https://claude.ai/install.cmd` (CMD)
  - **macOS**: `curl -fsSL https://claude.ai/install.sh` (Bash)
  - **Why**: npm package is deprecated; native installer is the official supported method
  - **Benefits**: Works on Windows Server and LTSC builds where winget is unavailable; avoids PowerShell execution policy restrictions
  - **Node.js still required**: Only for statusline display (`statusline.mjs`, `configure-statusline.js`, `apply-wt-settings.js`)

### Changed - Windows Only
- **Dependency installation via `install.cmd`**: Replaced bundled MSI/EXE installers with a new `install.cmd` script that downloads Node.js and Git via `curl.exe` (built-in on Windows 10 1803+), with automatic winget fallback if curl is unavailable
- **No PowerShell dependency**: The entire install chain is now pure CMD - works in environments where PowerShell execution policy is restricted
- **Smaller installer**: No bundled binaries; Node.js and Git are downloaded at install time from official sources
- **NSIS sections simplified**: SecNodeJS, SecGit, SecWindowsTerminal, and SecClaudeCode now delegate to `install.cmd` with `/node`, `/git`, `/wt`, `/claude` flags
- **PATH refresh**: `install.cmd` re-reads PATH from the registry after each install, so subsequent steps see newly installed tools without requiring a restart
- **Installer messaging updated**: Welcome page, error messages, and section descriptions now reference the native installer instead of npm

### Added - macOS Feature Parity
- **Folder picker dialog**: Desktop shortcut now shows native macOS folder picker (AppleScript `choose folder`) before launching Claude - matches Windows folder picker experience
- **Right-click context menu**: Finder Quick Action adds "Open with ClaudeCode Launchpad" to right-click menu on any folder (appears in Services menu)
- **Language configuration**: `~/Library/Application Support/ClaudeCode-Launchpad/config.txt` with same options as Windows (24+ languages including Hebrew, Arabic, Persian, etc.)
- **Configuration file**: macOS now supports `config.txt` with `RESPONSE_LANGUAGE`, `TERMINAL_COLOR`, and `CLAUDE_FLAGS` settings - full feature parity with Windows

### Added - Windows Only
- `source/install.cmd`: Standalone dependency installer - can also be run outside the NSIS wizard to repair or reinstall components
- `TROUBLESHOOTING.md`: Added "Download failed during installation" section

## [2.3.0] - 2026-04-04

### Added
- **Optional color theme**: Installer checkbox (checked by default) - uncheck to keep your existing terminal colors instead of applying the Kivun light-blue theme
- **New no-color WT fragment** (`claudecode-launchpad-wt-fragment-nocolor.json`): registers the WT profile without overriding the color scheme
- **One-time Claude flags**: After typing a folder path in the text-input fallback, a prompt asks for optional Claude flags (e.g. `--continue`). Flags are written to `kivun-claude-flags.txt`, read at launch, then deleted
- **Persistent Claude flags**: `CLAUDE_FLAGS=` key in `config.txt` - set once, applied on every launch
- `docs/RELEASING.md`: Release checklist documenting required assets and build steps for every release

### Changed
- `claudecode-launchpad.bat`: Phase 2 config re-read moved before ANSI color block so `TERMINAL_COLOR` is available when Windows Terminal launches via `--run`
- `apply-wt-settings.js` is now only executed when the color theme checkbox is checked
- WT fragment copy is now conditional: color fragment for checked, no-color fragment for unchecked

## [2.2.0] - 2026-04-01

### Changed
- **VBS → JScript migration**: All `.vbs` scripts replaced with `.js` for better compatibility
- **Statusline fix**: Second line now shows on session start (configures `lines: 2` by default)
- **Folder picker paste support**: Cancelling the folder picker now falls through to a text input prompt where users can paste or type a folder path
- Icon renamed to `claude_icon.ico`
- NSIS installer updated for all file changes

## [2.1.0] - 2026-03-31

### Changed
- **Renamed product** from "Kivun Terminal" to "ClaudeCode Launchpad CLI" (v2.0+; v1.x keeps original name)
- Fixed WT color fallback: self-invoking ANSI pattern (`--run` flag) replaces profile dependency
  - WT path now calls `claudecode-launchpad.bat --run` instead of `cmd /c claude`
  - Phase 2 applies ANSI RGB escape sequences (#C8E6FF) directly inside the terminal
  - Colors work regardless of whether the WT profile/fragment is loaded
- Removed `color B0` fallback (replaced by 24-bit ANSI RGB)
- CMD fallback reuses the same ANSI color logic via `goto :run_claude`

## [2.0.2] - 2026-03-14

### Added
- Integrated `statusline.mjs` into both Windows (NSIS) and macOS (.pkg) installers
- Windows installer sets `CLAUDE_CODE_STATUSLINE` system environment variable and broadcasts change
- macOS installer copies statusline to `/usr/local/share/kivun/` and adds export to shell profile
- Uninstaller cleans up the environment variable on both platforms

### Changed
- Updated `START_HERE.txt` for v2.0.1 (removed v1.x references)
- Updated `SECURITY.md` with real policy and v2.0.x support
- Updated `LICENSE` third-party section (removed WSL/Ubuntu/Konsole/Hebrew Fonts, added Windows Terminal)
- Updated `.gitignore` to exclude `bundled/` directory
- Updated macOS build workflow to include `statusline.mjs` in .pkg payload

## [2.0.1] - 2026-03-13

### Fixed
- Fixed apply-wt-settings.vbs corrupting Windows Terminal settings.json when adding properties to the Kivun Terminal profile. The insertion point landed inside the opening `{` of the profile object, splitting the `"guid"` value and duplicating properties. The script now inserts after the first newline following the brace so existing fields stay intact.
- Fixed folder-picker.vbs writing a UTF-8 BOM to kivun-workdir.txt. The BOM prefix made the path appear relative, so Windows Terminal concatenated it with the install directory (e.g. `C:\...\Kivun\﻿C:\Users\...`), causing error 0x8007010b "directory name is invalid". The file is now written without BOM, matching write-path.vbs.

## [2.0.0] - 2026-03-13

### Major Release - Windows + macOS

Complete rewrite removing WSL/Ubuntu/Konsole dependency. Claude Code now runs natively on Windows. Added macOS installer.

### Changed
- Architecture: NSIS -> Node.js -> Claude Code -> Windows Terminal (was: NSIS -> WSL -> Ubuntu -> Konsole -> VcXsrv -> Claude Code)
- Launcher scripts rewritten as pure Windows batch files (no more bash/WSL)
- Config simplified to single setting: RESPONSE_LANGUAGE (english + 24 RTL languages)
- Installer simplified: Node.js + Claude Code + Windows Terminal (recommended) + Git (optional)

### Added
- macOS installer (.pkg) via pkgbuild - installs Homebrew, Node.js, Git, and Claude Code
- GitHub Actions workflows for building and testing macOS installer
- Windows Terminal integration with "Kivun Terminal" profile and Noam color scheme (light blue)
- Windows Terminal auto-installation via winget
- cmd.exe fallback with light blue color scheme when Windows Terminal is not available
- post-install.bat for Windows-native Claude Code installation

### Removed
- WSL and Ubuntu installation (no longer needed)
- Konsole terminal (replaced by Windows Terminal)
- VcXsrv X server (no longer needed)
- RTL-specific infrastructure (keyboard switching, Hebrew fonts, xkb, X11)
- Diagnostic/debug scripts (kivun-terminal-debug.bat, diagnose-shortcut.bat, fix-shortcuts.bat, COLLECT_LOGS.bat, etc.)
- Konsole profiles and color scheme files (replaced by Windows Terminal fragment)
- Ubuntu credentials configuration
- PRIMARY_LANGUAGE and USE_VCXSRV config options

## [1.0.5] - 2026-03-09

### Initial Public Release

RTL language support for Claude Code on Windows via Konsole terminal (WSL + Ubuntu).

### Features
- Smart installer - auto-detects existing components, skips what's installed, resumes after restart
- 10 RTL languages: Hebrew, Arabic, Persian, Urdu, Pashto, Kurdish, Dari, Uyghur, Sindhi, Azerbaijani
- Alt+Shift keyboard switching (via VcXsrv)
- Konsole terminal with custom profile, blue cursor, light blue color scheme
- Window auto-maximizes with "Kivun Terminal" title
- Desktop shortcuts: "Kivun Terminal" and "Kivun Terminal (Choose Folder)"
- Right-click context menu: "Open with Kivun Terminal"
- Send To integration
- Comprehensive diagnostic logging (Windows + Bash logs)
- Configurable response language (English/Hebrew)
