<p align="center">
  <img src="assets/ClaudeCode Launchpad CLI.jpeg" width="700" alt="ClaudeCode Launchpad CLI">
</p>

<p align="center">
  <img src="assets/launchpad-demo.gif" width="700" alt="ClaudeCode Launchpad CLI in action: pick a project, Claude Code works on real files, several projects in tabs, voice alerts, right-click any folder, one installer">
</p>

<p align="center">
  <em>📹 Demo: pick a project and Claude Code works on your own files, in your language, several projects at once.
  Full video with voice (2:10): <a href="https://github.com/noambrand/Launchpad-CLI/releases/download/v3.10.0/ClaudeCode_Launchpad_demo_3.10.0.mp4">download MP4 (9 MB)</a>.</em>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT License"></a>
  <a href="https://github.com/noambrand/launchpad-cli/releases/latest"><img src="https://img.shields.io/github/v/release/noambrand/launchpad-cli?label=version&color=brightgreen&cb=v3.22.0-lc" alt="Latest release"></a>
  <img src="https://img.shields.io/badge/platform-Windows%2010%2F11%20%7C%20macOS%2012%2B-lightgrey" alt="Platform">
  <img src="https://img.shields.io/badge/languages-24%2B-orange" alt="24+ Languages">
  <a href="https://github.com/noambrand/launchpad-cli/stargazers"><img src="https://img.shields.io/github/stars/noambrand/launchpad-cli?style=flat&color=yellow&cb=lc1" alt="GitHub Stars"></a>
  <img src="https://img.shields.io/github/last-commit/noambrand/launchpad-cli?label=last%20commit&color=brightgreen&cb=lc1" alt="Last Commit">
  <img src="https://img.shields.io/badge/downloads-2186%2B-blue" alt="Total Downloads">

</p>

<h3 align="center">Claude Code in a window anyone can use: pick a folder, say what you need in your own language, and watch it work on your files, with the full terminal still underneath.</h3>

<p align="center">
  <b>For people who do not write code, and for developers who want a folder picker, a live usage-limit bar, voice alerts and saved profiles around the real Claude Code terminal.</b> Every flag, slash command and keyboard shortcut works as it does in a plain terminal. Anthropic's Claude Code, OpenAI's Codex, GitHub Copilot CLI and Google's Antigravity CLI are genuinely capable AI agents, but they live in a terminal built for programmers, and that is where most people stop. This puts a normal window in front of them: pick your folder, type a sentence, watch it work. On Windows, the installer asks which agent you want; on macOS, it sets up Claude Code. Nothing to configure, no commands to memorise, no administrator rights.
</p>

<p align="center">⭐ <b>If Launchpad saves you time, a star on GitHub helps other people find it.</b></p>

<table align="center">
<tr><th align="left">Instead of doing this by hand</th><th align="left">You type this</th></tr>
<tr><td>Combining 40 monthly spreadsheets into one summary</td><td><em>"Take all the files in this folder and build one summary sheet, one row per month."</em></td></tr>
<tr><td>Renaming and sorting a folder of hundreds of documents</td><td><em>"Rename these by date and client, and sort them into folders per year."</em></td></tr>
<tr><td>Hunting for what changed between two versions</td><td><em>"Compare last month's list to this one and show me only what changed."</em></td></tr>
<tr><td>Reading a file someone else built and left behind</td><td><em>"Explain what this workbook calculates and flag anything broken."</em></td></tr>
</table>

<p align="center"><sub>It works on the real files on your disk, across as many of them as you like, and saves the results back. There is no uploading and no size limit to work around, which is the part a chat window cannot do.</sub></p>

<p align="center">
  <a href="#-quick-start">Quick Start</a> &bull;
  <a href="#-why-launchpad-cli">Why Launchpad CLI?</a> &bull;
  <a href="#-status-bar">Status Bar</a> &bull;
  <a href="#-architecture">Architecture</a> &bull;
  <a href="#-configuration">Configuration</a> &bull;
  <a href="docs/CHANGELOG.md">Changelog</a> &bull;
  <a href="TROUBLESHOOTING.md">Troubleshooting</a>
</p>

---

## Why Launchpad CLI?

|  | Manual Setup | Launchpad CLI |
|---|---|---|
| **Get Claude Code, Codex, GitHub Copilot or Antigravity running** | Find Node.js, Git and the agent's installer, run them in order, fix PATH | One installer, one click |
| **Live status bar** (model, context %, usage) | Write your own statusline script + configure `settings.json` | Pre-installed |
| **Desktop shortcut + right-click "Open with..."** | Manual `.lnk` files + registry edits | Included |
| **Pick a folder before launching** | `cd` into every project | GUI picker dialog (browse tree or paste a path) |
| **Default Claude flags + startup slash commands** | Type them every session | Set once in the picker, reused every launch |
| **Named profiles per project** (folder + model + flags + env vars + startup slash-commands) | Track combos in your head, retype every session | 🆕 v2.6.0 — chip row at top of picker, click to switch; `ANTHROPIC_API_KEY` etc. masked in preview by default |
| **Time to first prompt** | 20+ minutes | ~1 minute |

<p align="center">
  <a href="https://github.com/noambrand/launchpad-cli/releases/latest/download/ClaudeCode_Launchpad_CLI_Setup.exe"><img src="https://img.shields.io/badge/Download%20for%20Windows-0078D6?style=for-the-badge&logo=data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iI2ZmZmZmZiI%2BPHBhdGggZD0iTTAgMy40NDkgOS43NSAyLjF2OS40NTFIMG0xMC45NDktOS42MDJMMjQgMHYxMS40SDEwLjk0OU0wIDEyLjZoOS43NXY5LjQ1MUwwIDIwLjY5OU0xMC45NDkgMTIuNkgyNFYyNGwtMTIuOS0xLjgwMSIvPjwvc3ZnPg%3D%3D&logoColor=white" alt="Download for Windows" height="42"></a>
  &nbsp;
  <a href="https://github.com/noambrand/launchpad-cli/releases/latest/download/ClaudeCode_Launchpad_CLI_Setup_mac.pkg"><img src="https://img.shields.io/badge/Download%20for%20macOS-000000?style=for-the-badge&logo=apple&logoColor=white" alt="Download for macOS" height="42"></a>
</p>

### Here's the picker you'll get

<p align="center">
  <img src="assets/picker.png" alt="ClaudeCode Launchpad CLI folder picker (v3.12.0): saved profiles at the top, a choice of four AI agents (Claude Code, Codex, GitHub Copilot, Antigravity), a path box, a folder tree button, the Model, Mode (Auto, Manual, Plan, Accept edits, Bypass permissions), Effort (Low to Max, Extra high picked) and Conversation (Continue last picked) choices with ? buttons for their explanations, an Advanced options toggle, and the Launch button" width="780">
</p>

The desktop shortcut opens this picker: pick a profile from the chip row at the top (or `+ New` to save the current setup as a named profile — folder + model + flags + startup commands + env vars), choose the AI agent when you have more than one installed, type/paste a Windows path or browse the tree, optionally pick a model (Opus / Sonnet / Haiku), how much Claude may do without asking (**Mode**: Auto, Manual, Plan, Accept edits, or Bypass permissions for one launch) and how hard it thinks (**Effort**: Low, Medium, High, Extra high or Max; it opens on your own level, or on Extra high when you have none), whether to continue the last conversation (picked) or start fresh, under **Advanced options**, pick a stronger model Claude asks for advice at key moments (**Advisor**: None (picked), Opus, or Fable with Fable access; for example Sonnet with an Opus advisor, or Opus with a Fable advisor), tap chips for common options (Respond in Hebrew, Read-only, Don't fail if Opus is busy, Confirm before changes), and add startup slash commands like `/voicemode:converse` that get typed into Claude after it opens. With Codex, GitHub Copilot or Antigravity, the picker shows that agent's own options instead, and each profile keeps each agent's settings apart.

**Several projects at once:** click **Open several...** next to the profiles, tick the ones you work on, and click **Launch N profiles**. Each opens in its own tab of the one Launchpad window, in the order of the chips, exactly as it opens alone: its agent, folder, model, conversation choice, flags, startup text and environment. Everything is checked first (a missing folder, an agent that isn't installed, the same folder twice), and nothing opens until it all checks out.

**Project history:** click **Project history** next to the profiles to see the project folders you worked in with Claude Code, newest first, each with when it was last used. Tick the ones you want and click **Open N projects**: each opens in its own tab, in its last conversation, with the choices it had. A project whose tab is open right now says **open now**.

**A project that moved:** when a profile's folder is no longer where it was saved, the picker says so and offers **Find it**. It looks near the old place, and in your Desktop, Documents, Downloads, OneDrive and home folder, for a folder with the same name: with one, it asks **Use this?**; with a few, you click the right one; otherwise you pick the folder once. The new place is saved in every profile that had the old one and in Project history, and your other projects open as usual. Its saved Claude Code conversations come along to the new place, so **Continue last** picks up where it ended (the old copies stay). When you launch a folder that has no conversations of its own and earlier conversations of a folder with the same name are saved under a place that no longer exists, the picker offers **Bring them here and launch** or **Launch without them**.

## Launchpad or Kivun Terminal?

**Launchpad is the recommended choice.** [Kivun Terminal](https://github.com/noambrand/kivun-terminal-wsl), by the same author, runs Claude Code in a Konsole window inside Ubuntu (WSL2) on Windows, or on Linux. Choose it only when one of these is a must:

- **You work on a Linux desktop.** Launchpad has no Linux version.
- **On Windows, Claude Code has to run inside Ubuntu (WSL2)**, with Linux tools and paths.
- **Right to left has to cover the whole screen**, not only Claude's replies: tool output, question boxes, permission prompts and the input box. Right-to-left text copied with the mouse also pastes in the right order.

For everything else, including Codex, GitHub Copilot, Antigravity and macOS, use Launchpad. The full comparison table is in [Kivun Terminal's README](https://github.com/noambrand/kivun-terminal-wsl#kivun-terminal-or-launchpad-cli).

## Hebrew and Arabic replies on Windows

New in 3.2.0: Claude's replies in Hebrew, Arabic, Persian, Urdu and the other right-to-left languages now read right to left in Windows Terminal. They sit against the right edge, bullets and numbers move to the right, and brackets face the right way. This comes from the bundled [rtl-terminal](https://github.com/MohammedSaud404/rtl-terminal) plugin and is on after you install or upgrade. Type `/rtl off` inside Claude to turn it off.

Real screenshots from two Windows Terminal windows of the same size, Launchpad 3.1.0 above and 3.2.0 below.

**A real answer in Hebrew.** Before, lines that start with an English word came out scrambled and the list numbers sat at the wrong end.

<p align="center">
  <img src="assets/rtl/rtl-conversation.png" width="760" alt="A Hebrew answer about Git and GitHub: left-aligned and partly scrambled in Launchpad 3.1.0, right-aligned with numbers on the right in 3.2.0">
</p>

**Bullets and nested bullets.**

<p align="center">
  <img src="assets/rtl/rtl-bullets.png" width="760" alt="A Hebrew bullet list: bullets on the left and English-first lines scrambled in 3.1.0, bullets on the right and every line in order in 3.2.0">
</p>

**Brackets, dates and prices.**

<p align="center">
  <img src="assets/rtl/rtl-brackets.png" width="760" alt="Hebrew text with a version number, a date, a percentage and a price: brackets face backwards in 3.1.0 and the right way in 3.2.0">
</p>

**A preview while you type.** The input box itself stays as Claude Code draws it, so the plugin shows above it how your message will read.

<p align="center">
  <img src="assets/rtl/rtl-preview.png" width="760" alt="A Hebrew draft in the input box: no preview in 3.1.0, a right-aligned preview line above the input box in 3.2.0">
</p>

**The whole conversation as a page.** In the picker, pick the folder and click **Read the last one as a page** in the conversation row (with Claude Code). The folder's latest Claude Code conversation opens in your browser, where every paragraph, list and table reads in its own direction, and copying Hebrew gives it in the right order. The page is a file on your computer; nothing is sent anywhere.

## Codex (OpenAI) instead of Claude Code (Windows)

New in 3.3.0: the installer asks which AI agent to set up. Claude Code is the default and works
exactly as before. Choose **Codex** to get OpenAI's coding agent with the same folder picker,
right-click "Open with", profiles, terminal theme and sounds.

- Codex is a download of about 500 MB, and you get the newest version. If npm installed the Codex you
  already have, Launchpad updates it. One installed any other way is used as is, if it's 0.166.0 or newer.
- The first time Codex opens, sign in with your ChatGPT account or an OpenAI API key. In a Git
  project folder, it asks whether to trust the folder. When it shows **Hooks need review**, choose **Trust all and continue** to turn on Launchpad's two sounds.
  Then answer its sandbox question: choose the default if you can approve the Windows administrator
  prompt, otherwise the non-admin sandbox.
- When both agents are installed, the picker shows an agent choice, each with its maker's mark beside its name, and each profile keeps its own.
  Right-clicking a folder offers one entry for each agent. Send To follows the agent chosen in the installer.
- Not available with Codex: right-to-left display (Codex shows Hebrew and Arabic left to right),
  the idle reminder sound, and auto-continue. macOS stays Claude-only.

Details: [Quick Start](docs/QUICK_START.md#using-codex) and [Troubleshooting](TROUBLESHOOTING.md#codex).

## GitHub Copilot CLI instead of Claude Code (Windows)

New in 3.4.0: the installer also offers **GitHub Copilot**, with the same folder picker, right-click
"Open with", profiles and sounds.

- It is a download of about 170 MB, and needs Node.js 22 or newer and a GitHub account with a Copilot
  plan (a free plan works). You get the newest version. If npm installed the copy you already have,
  Launchpad updates it. One installed any other way is used as is, if it's 1.0.105 or newer.
- The first time it opens, answer the folder trust question, press Esc on the terminal setup offer, and
  type `/login` if it asks you to sign in.
- With more than one agent installed, the picker shows a choice and each profile keeps its own settings.
  Right-clicking a folder offers one entry for each agent.
- **Continue last** only ever reopens a conversation from that exact folder.
- The installer sets Copilot to use the terminal's colors, so Launchpad's terminal theme shows. A theme
  you had already chosen in Copilot stays.
- PowerShell 7 is not needed. For Copilot's session only, Launchpad lets scripts on your own PC run in
  the PowerShell built into Windows, so `npm` works there. A script policy you or your company chose is
  left alone.
- Not available with Copilot: right-to-left display (it shows Hebrew and Arabic left to right), the idle
  reminder sound, Launchpad's status bar (Copilot has its own, and the installer turns on its context and
  quota items) and auto-continue.

Details: [Quick Start](docs/QUICK_START.md#using-github-copilot) and [Troubleshooting](TROUBLESHOOTING.md#github-copilot).

## Antigravity (Google) instead of Claude Code (Windows)

New in 3.5.0: the installer also offers **Antigravity (Google)**, Google's coding agent, with the same
folder picker, right-click "Open with", profiles and a sound. Since June 2026, Gemini CLI no longer serves
free or Google AI Pro and Ultra accounts: those accounts moved to Antigravity CLI.

- It is a download of about 225 MB, from Google's own installer, and needs a Google account (a free one
  works, with a weekly limit). Antigravity itself doesn't need Node.js; Launchpad uses Node.js to install and
  start it. If you already have Antigravity, Launchpad updates it.
- The first time it opens: sign in with Google OAuth (your browser opens, then paste the code it shows
  back into the window), keep the colour scheme, and answer the folder trust question.
- **Before your first task, on the "Terms of Service & Data Use" screen** (shown once, after the sign-in and
  the colour scheme): a tick, already set, lets Google use what you type. Press Enter to clear it, then press
  the Down arrow, then the Right arrow to reach **Done**, and press Enter. To turn it off later, type `/config`
  in Antigravity, then change **Enable Telemetry**.
- With more than one agent installed, the picker shows a choice and each profile keeps its own settings.
  Right-clicking a folder offers one entry for each agent.
- **Continue last** reopens that folder's conversation. **Pick from history** starts a normal session and
  tells you to type `/resume`.
- In a launch from Launchpad, Antigravity's bottom line shows the model, how full the conversation is, and
  how much of your weekly limit is left. The *done* sound plays at the end of a reply.
- For Antigravity's session only, Launchpad lets scripts on your own PC run in the PowerShell built into
  Windows, so `npm` works there. A script policy you or your company chose is left alone.
- Not available with Antigravity: the *permission* sound (it has no such signal), idle reminder sound and
  auto-continue. Launchpad refuses its permission bypasses in a profile.

Details: [Quick Start](docs/QUICK_START.md#using-google-antigravity) and [Troubleshooting](TROUBLESHOOTING.md#google-antigravity).

## Claude hands work to Codex (Windows)

New in 3.6.0: with both Claude Code and Codex on your PC, Claude can hand work to Codex, so two AIs from
two companies work on the same job. The installer sets up OpenAI's own free add-on for Claude Code
(tick **Let Claude hand work to Codex** on the components page).

- **A second opinion:** in Claude, type `/codex:review`. Codex reads your changes and lists the mistakes it
  finds, and Claude fixes them.
- **Hand over a job:** type `/codex:rescue` and the job. Codex does it and Claude shows the result.
- Claude uses Codex **only when you ask**: Launchpad's copy of the add-on is changed so Claude never hands
  a job to Codex on its own. What Codex does counts toward your Codex (ChatGPT) limits.

Details: [Quick Start](docs/QUICK_START.md#claude-hands-work-to-codex) and [Troubleshooting](TROUBLESHOOTING.md#claude-hands-work-to-codex).

## Quick Start

### Windows

1. **[Download `ClaudeCode_Launchpad_CLI_Setup.exe`](https://github.com/noambrand/launchpad-cli/releases/latest)**
2. Run it - no administrator rights needed. The wizard asks which AI agent to set up (Claude Code, Codex, GitHub Copilot or Antigravity) and detects what's already installed
3. Double-click the **"ClaudeCode Launchpad CLI"** desktop shortcut
4. Pick a folder and tell your agent what to do

> **SmartScreen / antivirus note:** the installer is **code-signed** by its verified publisher. A brand-new signature still builds Microsoft SmartScreen reputation over time, so for a short while you may still see *"Windows protected your PC"* (click **More info → Run anyway**), and some antivirus (e.g. McAfee) may warn. This is a **false positive**. Launchpad CLI is open-source (MIT) with [auditable source](https://github.com/noambrand/launchpad-cli), installs only official tools (Node.js, Git, Windows Terminal, Claude via [Anthropic's official installer](https://claude.ai/install.cmd), Codex or GitHub Copilot from npm, and Antigravity via [Google's official installer](https://antigravity.google/cli/install.cmd)), and deliberately avoids the download/elevation tricks antivirus watches for. You can scan the file yourself on [VirusTotal](https://www.virustotal.com/). More detail in [TROUBLESHOOTING](TROUBLESHOOTING.md#antivirus-or-smartscreen-flags-the-installer-false-positive).

### macOS

1. **[Download the `.pkg` installer](https://github.com/noambrand/launchpad-cli/releases/latest)**
2. Double-click it, allow in **System Settings > Privacy & Security**, then run again
3. Open **Terminal** and type `claude`
4. Start coding with Claude

> **First time?** You'll need an account for your agent: a Claude Pro, Max, Ultra or Team plan or an [Anthropic API key](https://console.anthropic.com) for Claude Code, a ChatGPT account or OpenAI API key for Codex, a GitHub account with a Copilot plan (a free plan works) for GitHub Copilot, or a Google account (a free one works, with a weekly limit) for Antigravity.

### Check your download

Every release carries `SHA256SUMS.txt`: the SHA-256 of each of its files, made after the Windows installer is signed.

**Windows installer.** Right-click `ClaudeCode_Launchpad_CLI_Setup.exe` → **Properties** → **Digital Signatures**: the
signer is **Noam Brand** (a Certum code-signing certificate). Or in PowerShell, in the folder you downloaded it to:

```powershell
Get-AuthenticodeSignature .\ClaudeCode_Launchpad_CLI_Setup.exe | Format-List Status, SignerCertificate
Get-FileHash .\ClaudeCode_Launchpad_CLI_Setup.exe -Algorithm SHA256
```

`Status` reads `Valid`, the certificate's subject names Noam Brand, and the hash equals the installer's line in
`SHA256SUMS.txt`.

**macOS package.** Check its SHA-256 and its GitHub build attestation, which shows the package was built by this
repository's release workflow on GitHub (the second command needs the [GitHub CLI](https://cli.github.com)):

```bash
shasum -a 256 ClaudeCode_Launchpad_CLI_Setup_mac.pkg
gh attestation verify ClaudeCode_Launchpad_CLI_Setup_mac.pkg --repo noambrand/Launchpad-CLI
```

The first prints the hash in `SHA256SUMS.txt`; the second ends with a line that the verification succeeded.

## Want a hand with your first real task?

Launchpad gets Claude Code running. If you'd like someone beside you for the first real piece of work, Noam Brand, who makes Launchpad, runs guided Zoom sessions for people who live in Excel and don't code, one for an individual and one for a company. Claude Code works on a copy of your own file, and you approve every step. Details and prices: [Claude Code for Excel](https://excel-claude-code.netlify.app/en?utm_source=github&utm_medium=owned&utm_campaign=20261017-launchpad-1&utm_content=20261017-launchpad-1)

## Status Bar

A two-line live status bar at the bottom of every session:

> **BookWriter** | 🟡 Sonnet 4.6 | Context 🟨🟨🟨🟨🟨⬜⬜⬜⬜⬜ 51% | 24:13
>
> Max &nbsp;|&nbsp; Session 🟨🟨🟨🟨🟨🟨🟨🟨⬜⬜ 77% resets in 4h15m (Fri Nov 6 02:00) &nbsp;|&nbsp; Weekly 🟩🟩⬜⬜⬜⬜⬜⬜⬜⬜ 16% resets in 6d18h (Thu Nov 12 16:00) &nbsp;|&nbsp; main: 284K tokens &nbsp;|&nbsp; agents: 1.2M tokens &nbsp;|&nbsp; v2.1.332

| Field | What it shows |
|-------|---------------|
| **Project** | The name of the folder Claude Code works in |
| **Model** | Active Claude model (color-coded: green = Opus, yellow = Sonnet/Haiku) |
| **Effort** | The reasoning effort level, when the model has one |
| **Context** | % of context window consumed (green under 50%, yellow 50-79%, red from 80%) |
| **Duration** | How long the session has been running |
| **Full path** | The complete path of that folder |
| **Plan** | Your Claude plan (Pro, Max, Ultra, Team), at the start of line 2 |
| **Session / Weekly** | Usage limit % with countdown to reset, and the exact day and hour of the reset in your PC's local time. On a Claude Code trial that ends before the weekly reset, Weekly also shows when the trial ends. On Ultra, which has no 5-hour limit, Session reads "unlimited" |
| **main** | Tokens of the main conversation at Claude's last reply: everything Claude reads on a turn, plus that reply. It drops after /compact |
| **agents** | Tokens of all helper agents of this session, added up, including the helpers a workflow starts. Each helper counts with its size at its last reply, the number Claude Code shows when it finishes; a finished workflow counts with the total Claude Code shows for it. It reads 0 until a helper runs |
| **Version** | The Claude Code version number, at the end of line 2 |

## Voice Alerts

Short spoken clips so you don't have to watch the screen. Set up automatically and
**on by default** — each tied to the moment that actually means it:

| Alert | Plays when | Event |
|-------|-----------|-------|
| **done** | Claude has genuinely finished — nothing left to do | on-demand (Claude runs it) |
| **permission** | A genuine *allow this tool?* request (a file edit, a command) | `PermissionRequest` — real tool permissions only; question boxes & plan approval play *waiting* instead |
| **waiting** | Claude has been waiting on you (~60s idle), or a question / plan-approval prompt is up | `Notification` (idle) + reclassified prompts |
| **save** | Manual intervention — act by hand | on-demand |

**Regular or Funny mode** — every alert has a plain recording and a joke one (e.g. done:
*"Done."* vs *"Done. I'll pretend that took effort."*). Switch with **Regular Sounds ON** /
**Funny Sounds ON** or `node ~/.claude/sounds/voice.js mode regular|funny`.

**Pick the voice** — the Original voice plus 10 American voices made with ElevenLabs, the same text in each: 8 male (**Jon**,
Adam, Will, Eric, Chris, Vincent, Hale, and the Original) and 3 female (**Jessica**, Bella,
Laura). **Jon** plays until you pick one; **Jessica** is the default for Female. In the
picker: **Advanced options → 🔊 Sound alerts → Voice** — Male / Female, a chip per voice, and
**▶ Preview**. Or double-click **Choose Voice**, or `node ~/.claude/sounds/voice.js voice <name>`.

An optional **repeat reminder** (off by default) re-plays the *waiting* clip every couple
of minutes once you've gone idle, until you respond. Playback uses Windows Media Player on
Windows (no PowerShell) and `afplay` on macOS — no Python, no extra installs.

**Each alert on or off** — tick the alerts you want to hear and untick the rest, for example keep
**Permission** and **Waiting for you** and silence **Done**. In the picker: **Advanced options → 🔊 Sound
alerts → Alerts**, or `node ~/.claude/sounds/voice.js alert done off` (`on` turns it back on).

**Quiet hours** — no voice alert between two times you choose, for example 22:00 to 07:00, while
the work goes on. In the picker: **Advanced options → 🔊 Sound alerts → Quiet hours**, or
`node ~/.claude/sounds/voice.js quiet 22:00-07:00` (`quiet off` removes them). **Test Sounds** and
**▶ Preview** still play.

**The tab that needs you** (Windows) — with several projects open, the Windows Terminal tab where
Claude waits for you gets a bell, and the taskbar button flashes while the window is behind other
windows. It makes no sound; the voice alerts are the sound. Launchpad turns this on by setting
Claude Code's own `"preferredNotifChannel": "terminal_bell"` when you have no value of your own,
and puts it back when you uninstall. Untick **Mark the tab that needs me** under Sound alerts to
turn it off.

**The tabs that wait for you, in order** (Windows) — every tab where Claude waits for you shows the hour it started
waiting and its place in line before the project's name: `13:05 (1) reports`, `13:20 (2) website`. (1) has waited
longest; when you answer it, the others move up. Untick **Number the tabs that wait for me** under Sound alerts to turn
it off. Tabs opened before the update keep their plain name until you open them again.

Controls: double-click **Sound ON/OFF**, **Regular/Funny Sounds ON**, **Choose Voice**, **Test Sounds** in
`~/.claude/sounds/`, or `node ~/.claude/sounds/voice.js on|off|mode <m>|voice <name>|alert <name> on|off|repeat on|off|status`.
Full details: `~/.claude/sounds/README.md`.

### Turn all voice alerts off (one global switch)

The on/off setting is **global** — a single switch for **every project, every folder, and
every window**. It is **not** per-project and not per-profile. Turning it off silences
**all** of it: the four alerts *and* the repeat reminder.

Two ways to do it, no commands needed:

1. **In the launcher's picker** — open the launcher, expand **Advanced options → 🔊 Sound
   alerts**, and set **Sounds: Off**. It saves the instant you click, so you can just close
   the window; you don't have to start a session.
2. **Double-click `Sound OFF.cmd`** in `C:\Users\<you>\.claude\sounds`.

**When does it take effect?** Immediately — in every window that's already open, with **no
restart**. (The setting is re-read before every sound, so the very next alert obeys it.) It
also **survives updates and reinstalls**, so once it's off it stays off until you set it back
to **On** the same way. Nothing is removed or uninstalled — it's a reversible switch.

## Tech Stack

| Component | Technology | Purpose |
|-----------|-----------|---------|
| Windows installer | NSIS | Silent/wizard install with dependency detection |
| macOS installer | pkgbuild | .pkg with a postinstall script: Node.js from nodejs.org (Homebrew when present), Git from the Command Line Tools |
| Launcher | Batch / Shell | Folder picker, flag passing, WT/CMD fallback |
| Terminal profile | Windows Terminal JSON Fragment | Custom "Noam" color scheme (#C8E6FF) |
| Status bar | Node.js (`statusline.mjs`) | Live model, context, and usage display |
| Config scripts | Node.js | WT settings injection, statusline setup |
| CI/CD | GitHub Actions | Automated macOS .pkg builds |

## Configuration

Set the terminal color right in the **folder picker → Advanced options** (with an **Apply now**
button that recolors Windows Terminal instantly), or edit `%LOCALAPPDATA%\LaunchpadAI\config.txt`:

```ini
RESPONSE_LANGUAGE=english     # 24+ languages supported
TERMINAL_COLOR=kivun          # kivun / dark / black / white / default, or a hex like #1e1e2e
CLAUDE_FLAGS=                 # e.g. --continue
AUTO_CONTINUE=false           # auto-type "continue" when the 5-hour limit resets (see below)
KEEP_AWAKE=true               # Windows: the PC stays awake while Claude works or waits for its limit (see below)
WINDOW_KEEPER=false           # Windows: keep the 5-hour windows running in the hours below (see below)
WINDOW_KEEPER_HOURS=00:00-08:00
AGENT=                        # empty = Claude Code, codex = Codex, copilot = GitHub Copilot, antigravity = Antigravity (set by the installer)
CODEX_FLAGS=                  # Codex options for every Codex launch, e.g. --search
COPILOT_FLAGS=                # Copilot options for every Copilot launch, e.g. --add-dir C:\docs
ANTIGRAVITY_FLAGS=            # Antigravity options for every Antigravity launch, e.g. --mode plan
```

## Where Launchpad keeps your settings (Windows)

Everything Launchpad saves on Windows is in its install folder in your user profile,
`%LOCALAPPDATA%\LaunchpadAI`:

- `config.txt`: the defaults every launch starts from (language, color, model, Mode, Effort, sounds).
- `profiles.json`: your profiles (folder, model, conversation choice, flags, first message).
- A profile's **environment variables** (an API key, for example) are stored **encrypted with Windows Data Protection
  (DPAPI) for your Windows account**, in `profiles.json` and in every file Launchpad hands them over in when an agent
  starts (`kivun-env.txt`, `launch\<id>\launch.json`) or keeps to reopen your projects (`open-tabs\`,
  `project-history.json`). An encrypted value is written as `dpapi:` followed by base64. Launchpad decrypts the values
  in memory only when Claude Code, Codex, GitHub Copilot or Antigravity starts, and passes them to that agent as
  environment variables. Installing or updating Launchpad, and opening the picker, encrypt any value found in plain
  text in these files.
- Encrypted values belong to your Windows account on this PC: on another PC or account the picker shows the field
  empty and you enter them again.
- In the picker, the preview line hides the values until you click **show values**.

## Your open projects come back after a restart (Windows)

When Windows restarts (an update restart at night included), shuts down or signs you out while Claude Code tabs are
open, they open again at your next sign-in: each in its folder, with the same model, mode, effort and advisor, back in
its last conversation, waiting for you. Nothing is typed into them, so nothing runs until you say so. Tabs you close
yourself stay closed. A tab whose folder was moved is skipped, and the next time you open the picker it says so, with
**Find it** (below). On by default; turn it off with **Reopen my open projects
after a restart** (folder picker → **Advanced options**, section 5) or `REOPEN_AFTER_RESTART=false` in `config.txt`.

Each tab is watched by Launchpad's own signed program with no window, and the sign-in entry is your own
(Task Manager, Startup apps, "ClaudeCode Launchpad reopen"). What was reopened or skipped is in
`%LOCALAPPDATA%\LaunchpadAI\reopen.log`. Tabs open while Launchpad itself is updated are not reopened after the next
restart; tabs opened after the update are. Codex, GitHub Copilot and Antigravity tabs aren't reopened.

## Auto-continue after the 5-hour limit resets (opt-in)

**Most people can leave this off.** Claude Code (v2.1.234 or later, signed in with a claude.ai
subscription) waits in the open session and continues the task by itself after a usage limit
resets. It does this by default, with no Launchpad setting. To have it carry on by itself, keep the
PC awake through the reset: if the PC slept for more than about 30 minutes and the limit reset during
that sleep, Claude Code shows `Press enter to continue` and waits for you.

**On Windows, Launchpad keeps the PC awake for it** (on by default). While Claude works, or waits for
its 5-hour limit to reset, Windows doesn't go to sleep by its own timer; when Claude finishes or waits
for you, the PC sleeps as usual. Closing the lid or choosing Sleep still sleeps the PC. Turn it off with
**Keep the PC awake while Claude works or waits for its limit** (folder picker → **Advanced options**,
section 5) or `KEEP_AWAKE=false` in `config.txt`.

**Keep my 5-hour windows running** (Windows, off by default). In the hours you pick (folder picker →
**Advanced options**, section 5), whenever no 5-hour window is running, Launchpad sends Claude a one-word
"hi" with Haiku so a window starts: when you sit down, part of a window has already passed and the next one
comes sooner. Each "hi" uses a small part of your plan. A scheduled task of yours checks every 10 minutes
while you're signed in; the PC has to be on and awake, and Windows doesn't start it on battery. The log is
`%LOCALAPPDATA%\LaunchpadAI\window-keeper.log`; untick the box to stop it. Anthropic's page
[Wait for a usage limit to reset](https://code.claude.com/docs/en/interactive-mode#wait-for-a-usage-limit-to-reset)
has the details.

Launchpad's option is older and blunter, so it's only worth turning on when Claude Code's own
continue isn't available, for example with an older Claude Code or with `autoContinueAtUsageLimit`
turned off. With both on, they can overlap: the watcher types its message 1 to 2 minutes after the
reset, when Claude Code may already be working again.

Turn on **Auto-type continue after the 5-hour limit resets**
(folder picker → **Advanced options**, section 5, **Auto-continue when limit resets, sleep and restarts**, or set `AUTO_CONTINUE=true` in `config.txt`) and a small
background watcher waits until the limit's real reset time passes, focuses this tab, and resumes
your work once so it continues on its own. By default it doesn't type a bare `continue` — it asks
Claude to re-check its own git/file state first (see **Mid-edit resume** below).

This does **not** bypass the limit — it waits for the real reset time and then resumes. It is
off by default, conservative, and capped:

```ini
AUTO_CONTINUE=false            # master switch (off by default)
AUTO_CONTINUE_MAX=5            # most times it will auto-continue in one run, then stop
AUTO_CONTINUE_FALLBACK_MIN=300 # if blocked with no known reset time, wait this many minutes
AUTO_CONTINUE_QUIET=           # optional quiet hours "HH:MM-HH:MM" (local); never fire inside
AUTO_CONTINUE_SAFE_RESUME=true # re-check git/file state before resuming (see Mid-edit resume)
```

**Caveats — read before turning it on:**

- **Resumes only.** Your PC must be awake (**Keep the PC awake** above does this on Windows),
  the tab still open, and Claude still running. It does not restart a closed tab.
- **It briefly steals focus at reset time** to type `continue`. If you happen to be typing in
  another app at that exact moment, the word may land there. At 3am this is theoretical.
- **It can't see the screen.** If a permission prompt is showing at reset time, the keystrokes
  land in that prompt. **Mode: Auto** answers most of them by itself; **Accept edits**
  (`--permission-mode acceptEdits`) only auto-accepts *file-edit* prompts, so a pending command or tool
  prompt still gets the keys.
- **It focuses by the project's folder-name title, not an exact tab.** With several projects open
  it can't pick which one receives the keys — and because Windows matches window titles by prefix,
  a folder name that's a prefix of another (e.g. `Kivun` vs `Kivun_all`) could send `continue` to
  the wrong project's window. It's opt-in partly for this reason.
- **Mid-edit resume.** If the session paused while a file edit was in flight, a naive `continue`
  can make Claude redo work it already did — or re-apply a half-written patch (people have seen a
  function get duplicated this way). `AUTO_CONTINUE_SAFE_RESUME=true` (the default) guards this by
  asking Claude to run `git status` and re-read the file it was editing before continuing, so an
  edit that already landed is reconciled instead of repeated. It's a genuine mitigation, not a
  guarantee — the real safety net is to **commit (or `git add`) before you leave it running** and
  prefer whole-function edits, so a duplicate shows up in `git status` instead of shipping. Set it
  to `false` for the old plain `continue`.
- **No final-render gap.** A session that blocks without one last status-bar update won't
  auto-continue (known v1 limitation).
- **Terms of Service.** Unattended automated continuation may violate the provider's usage policy
  and can spend quota on unwanted work. Defaults are conservative; **use at your own risk.**

## Contributing

Contributions are welcome! Areas where help is especially useful:

- **Installer testing** -- different Windows/macOS versions and locales
- **Windows on ARM** -- the NSIS installer is x64-only today
- **macOS notarization** -- the .pkg is currently unsigned; users on stricter Gatekeeper settings have to right-click → Open

> **Looking for Linux, or RTL across the whole screen?** Use the sister project [kivun-terminal-wsl](https://github.com/noambrand/kivun-terminal-wsl) — Windows-via-WSL + Linux installers with full BiDi rendering.

Fork the repo, make your changes, and open a PR. Run the tests with `node source/test/run-node-tests.js`. On a Windows PC with Smart App Control on, the tests that build small stand-in programs (with `csc.exe` or `makensis`) report as skipped, since Windows would block each one with a security pop-up; GitHub's checks run them all (`LAUNCHPAD_RUN_STANDINS=1` runs them locally anyway).

## Community

Submitted to awesome lists (pending review):

- [awesome-claude-code](https://github.com/jqueryscript/awesome-claude-code/pull/166)
- [awesome-claude](https://github.com/webfuse-com/awesome-claude/pull/159)
- [awesome-claude-plugins](https://github.com/quemsah/awesome-claude-plugins/pull/85)

## Credits

Right-to-left layout in Claude's replies comes from [rtl-terminal](https://github.com/MohammedSaud404/rtl-terminal) by MohammedSaud404 (MIT), bundled unmodified in `source/plugins/rtl-terminal/` with its license. Turn it off any time with `/rtl off` inside Claude.

Claude handing work to Codex comes from OpenAI's [Codex plugin for Claude Code](https://github.com/openai/codex-plugin-cc) (Apache-2.0), bundled in `source/plugins/codex/` with its license and notice. Launchpad changed four lines so Claude uses Codex only when you ask: [docs/CODEX-ADDON.md](docs/CODEX-ADDON.md).

## License

[MIT](LICENSE)

---

<p align="center">
  <strong>Made by <a href="https://github.com/noambrand">Noam Brand</a></strong>
  <br><br>
  <a href="https://github.com/noambrand"><img src="https://img.shields.io/badge/GitHub-noambrand-181717?logo=github" alt="GitHub"></a>
  <a href="https://www.linkedin.com/in/noambrand/"><img src="https://img.shields.io/badge/LinkedIn-noambrand-0A66C2?logo=linkedin&logoColor=white" alt="LinkedIn"></a>
  <a href="https://www.facebook.com/noambbb/"><img src="https://img.shields.io/badge/Facebook-noambbb-1877F2?logo=facebook&logoColor=white" alt="Facebook"></a>
  <a href="mailto:launchpad@excel-armor.com"><img src="https://img.shields.io/badge/Email-launchpad%40excel--armor.com-EA4335?logo=gmail&logoColor=white" alt="Email"></a>
</p>
