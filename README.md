<p align="center">
  <a href="https://github.com/noambrand/Launchpad-CLI/releases/latest"><picture>
    <source media="(max-width: 600px)" srcset="https://raw.githubusercontent.com/noambrand/Launchpad-CLI/main/assets/hero/en-phone.png">
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/noambrand/Launchpad-CLI/main/assets/hero/en-dark.png">
    <img src="https://raw.githubusercontent.com/noambrand/Launchpad-CLI/main/assets/hero/en-light.png" alt="Launchpad AI: pick a folder, Claude Code gets to work. For Windows and Mac, free and open source. The Launchpad AI window with a saved project, the AI and the model picked, and Claude Code at work in that folder, with Launchpad's colors and status line: it read 12 monthly reports and lists who still owes money.">
  </picture></a>
</p>

<p align="center">
  <img src="assets/launchpad-demo.gif" width="700" alt="Launchpad AI in action: pick a project, Claude Code works on real files, several projects in tabs, voice alerts, right-click any folder, one installer">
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
  <a href="#right-to-left-on-windows-hebrew-arabic-persian-and-urdu"><img src="https://img.shields.io/badge/right%20to%20left%20on%20Windows-Hebrew%20%7C%20Arabic%20%7C%20Persian%20%7C%20Urdu-blueviolet" alt="Right to left on Windows: Hebrew, Arabic, Persian, Urdu"></a>
  <a href="https://github.com/noambrand/launchpad-cli/stargazers"><img src="https://img.shields.io/github/stars/noambrand/launchpad-cli?style=flat&color=yellow&cb=lc1" alt="GitHub Stars"></a>
  <img src="https://img.shields.io/github/last-commit/noambrand/launchpad-cli?label=last%20commit&color=brightgreen&cb=lc1" alt="Last Commit">
  <img src="https://img.shields.io/badge/downloads-2246%2B-blue" alt="Total Downloads">

</p>

<h3 align="center">Claude Code in a window anyone can use: pick a folder, say what you need in your own language, and watch it work on your files, with the full terminal still underneath.</h3>

<p align="center">
  <b>For people who do not write code, and for developers who want a folder picker, a live usage-limit bar, voice alerts and saved projects around the real Claude Code terminal.</b> Every flag, slash command and keyboard shortcut works as it does in a plain terminal. Anthropic's Claude Code, OpenAI's Codex, GitHub Copilot CLI and Google's Antigravity CLI are genuinely capable AI agents, but they live in a terminal built for programmers, and that is where most people stop. This puts a normal window in front of them: pick your folder, type a sentence, watch it work. On Windows, the installer asks which agent you want; on macOS, it sets up Claude Code. Nothing to configure, no commands to memorise, no administrator rights.
</p>

<p align="center">⭐ <b>If Launchpad saves you time, a star on GitHub helps other people find it.</b></p>

<table align="center">
<tr><th align="left">Instead of doing this by hand</th><th align="left">You type this</th></tr>
<tr><td>Combining 40 monthly spreadsheets into one summary</td><td><em>"Take all the files in this folder and build one summary sheet, one row per month."</em></td></tr>
<tr><td>Renaming and sorting a folder of hundreds of documents</td><td><em>"Rename these by date and client, and sort them into folders per year."</em></td></tr>
<tr><td>Searching hundreds of contracts for one detail</td><td><em>"Go through every contract in this folder and list the ones that end in the next three months, with the file name."</em></td></tr>
<tr><td>Correcting the same detail in dozens of files</td><td><em>"Replace the old phone number with the new one in every document here, and tell me which files you changed."</em></td></tr>
</table>

<p align="center"><sub>It works on the real files on your disk, across as many of them as you like, and saves the results back. There is no uploading and no size limit to work around, which is the part a chat window cannot do.</sub></p>

<p align="center">
  <a href="#quick-start">Quick Start</a> &bull;
  <a href="#why-launchpad-ai">Why Launchpad AI?</a> &bull;
  <a href="#right-to-left-on-windows-hebrew-arabic-persian-and-urdu">Right to left</a> &bull;
  <a href="#status-bar">Status Bar</a> &bull;
  <a href="#tech-stack">Tech Stack</a> &bull;
  <a href="#configuration">Configuration</a> &bull;
  <a href="docs/CHANGELOG.md">Changelog</a> &bull;
  <a href="TROUBLESHOOTING.md">Troubleshooting</a>
</p>

---

<table align="center" border="0" cellspacing="0" cellpadding="6"><tr>
<td valign="middle"><img src="https://flagcdn.com/20x15/gb.png" alt="GB" width="20" height="15"></td>
<td valign="middle"><a href="#english"><b>English</b></a></td>
<td valign="middle"><img src="https://flagcdn.com/20x15/il.png" alt="IL" width="20" height="15"></td>
<td valign="middle"><a href="#%D7%A2%D7%91%D7%A8%D7%99%D7%AA"><b>עברית</b></a></td>
<td valign="middle">🌐</td>
<td valign="middle"><a href="README.ar.md"><b>العربية</b></a></td>
<td valign="middle">🌐</td>
<td valign="middle"><a href="README.fa.md"><b>فارسی</b></a></td>
</tr></table>

## English

## Why Launchpad AI?

|  | Manual Setup | Launchpad AI |
|---|---|---|
| **Get Claude Code, Codex, GitHub Copilot or Antigravity running** | Find Node.js, Git and the agent's installer, run them in order, fix PATH | One installer, one click |
| **Read Claude's replies in Hebrew, Arabic, Persian and Urdu** | Lines start at the left edge, brackets face backwards | On Windows, they read right to left as soon as you install |
| **Live status bar** (model, context %, usage) | Write your own statusline script + configure `settings.json` | Pre-installed |
| **Desktop shortcut + right-click "Open with..."** | Manual `.lnk` files + registry edits | Included |
| **Pick a folder before launching** | `cd` into every project | GUI picker dialog (browse tree or paste a path) |
| **Default Claude flags + startup slash commands** | Type them every session | Set once in the picker, reused every launch |
| **Saved projects** (folder + AI + model + flags + env vars + startup slash-commands) | Track combos in your head, retype every session | One click brings all of it back; `ANTHROPIC_API_KEY` etc. masked in preview by default |
| **Time to first prompt** | 20+ minutes | ~1 minute |

<p align="center">
  <a href="https://github.com/noambrand/launchpad-cli/releases/latest/download/ClaudeCode_Launchpad_CLI_Setup.exe"><img src="https://img.shields.io/badge/Download%20for%20Windows-0078D6?style=for-the-badge&logo=data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iI2ZmZmZmZiI%2BPHBhdGggZD0iTTAgMy40NDkgOS43NSAyLjF2OS40NTFIMG0xMC45NDktOS42MDJMMjQgMHYxMS40SDEwLjk0OU0wIDEyLjZoOS43NXY5LjQ1MUwwIDIwLjY5OU0xMC45NDkgMTIuNkgyNFYyNGwtMTIuOS0xLjgwMSIvPjwvc3ZnPg%3D%3D&logoColor=white" alt="Download for Windows" height="42"></a>
  &nbsp;
  <a href="https://github.com/noambrand/launchpad-cli/releases/latest/download/ClaudeCode_Launchpad_CLI_Setup_mac.pkg"><img src="https://img.shields.io/badge/Download%20for%20macOS-000000?style=for-the-badge&logo=apple&logoColor=white" alt="Download for macOS" height="42"></a>
</p>

<a id="hebrew-and-arabic-replies-on-windows"></a>

## Right to left on Windows: Hebrew, Arabic, Persian and Urdu

**Write to Claude in your own language, and read its replies the way your language is written.** In Claude Code on Windows, replies in Hebrew, Arabic, Persian, Urdu and every other right-to-left language read right to left. Paragraphs, headings and quotes start at the right edge, bullets and numbers stand on the right, brackets face the right way, and a line that opens with an English word reads in order. While you type, a preview above the input box shows how a message with English words, brackets or several lines reads. It is all on as soon as you install Launchpad.

| What you see in a plain terminal | What you see in Launchpad |
|---|---|
| Lines start at the left edge | Lines start at the right edge |
| Bullets and list numbers stand at the far end of the line | Bullets and list numbers stand on the right, where you start reading |
| A line that opens with an English word comes out scrambled | The line reads in order, English words included |
| Brackets face backwards: `)3.2.0(` | Brackets face the right way: `(3.2.0)` |
| A message with English words or brackets looks out of order while you type it | A preview above the input box shows it in order, right to left |
| You scroll back up to read a long conversation again | One click opens the whole conversation as a page in your browser, tables included |

**Claude answers in your language.** The installer asks which language Claude should reply in: Hebrew, Arabic, Persian, Urdu and 20 more right-to-left languages are on the list, next to English. To change it later, click **Open config.txt** under **Advanced options** in the picker and write the language, for example `RESPONSE_LANGUAGE=arabic`.

These are real screenshots of two Windows Terminal windows of the same size: Launchpad 3.1.0, without the right-to-left layout, above, and Launchpad 3.2.0, with it, below.

**A real answer in Hebrew.** In the upper window, lines that start with an English word are scrambled and the list numbers sit on the left. In the lower one, every line of the answer reads in order and the numbers stand on the right.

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

**A preview while you type.** In the lower window, the line above the input box shows how the message reads: from the right, with the English word in its place and the brackets facing the right way.

<p align="center">
  <img src="assets/rtl/rtl-preview.png" width="760" alt="A Hebrew draft in the input box: no preview in 3.1.0, a right-aligned preview line above the input box in 3.2.0">
</p>

**The whole conversation as a page.** In the picker, pick the folder and click **Read the last one as a page** in the conversation row (with Claude Code). The folder's latest Claude Code conversation opens in your browser, where every paragraph, list and table reads in its own direction, and copying Hebrew gives it in the right order. The page is a file on your computer; nothing is sent anywhere.

To copy a single reply, type `/copy`: Claude's last reply is copied as clean text.

The right-to-left layout comes from the bundled [rtl-terminal](https://github.com/MohammedSaud404/rtl-terminal) plugin. Type `/rtl off` inside Claude to turn it off, and `/rtl on` to bring it back.

## Here's the picker you'll get

<p align="center">
  <img src="assets/picker.png" alt="The Launchpad AI window. Step 1, Choose your project folder: saved projects, a path box, Browse and Recent folders. Step 2, Choose the AI: Claude Code, Codex, GitHub Copilot or Antigravity. Step 3, Choose how Claude works: the Model, Mode (Auto, Manual, Plan, Accept edits, Bypass permissions), Effort (Low to Max, Extra high picked) and Conversation (Continue last picked) choices with ? buttons for their explanations. Then Advanced options, Save as a project, Cancel and Launch Claude Code" width="780">
</p>

The desktop shortcut opens this window. It asks three things, and says beside each one why:

1. **Choose your project folder.** Type or paste its path, or click **Browse...**. Once you have saved projects they stand above the box: one click brings back the folder, the AI and every choice. **Recent folders** lists the ones you worked in with Claude Code.
2. **Choose the AI.** Claude Code, Codex, GitHub Copilot or Antigravity, whichever are on your PC. With only one, the window says how to add the others.
3. **Choose how it works.** This part opens ready for most work:
   - **Model:** Opus, Sonnet or Haiku.
   - **Mode**, how much Claude may do without asking: Auto, Manual, Plan, Accept edits, or Bypass permissions for one launch.
   - **Effort**, how hard it thinks: Low, Medium, High, Extra high or Max. It opens on your own level, or on Extra high when you have none.
   - **Conversation:** continue the last one (picked), start fresh, or pick from the earlier ones.

Then click **Launch Claude Code**. **Save as a project...** keeps the folder, the AI and all the choices under a name of your own, for next time.

Under **Advanced options** you can pick a stronger model Claude asks for advice at key moments (**Advisor**: None (picked), Opus, or Fable with Fable access; for example Sonnet with an Opus advisor, or Opus with a Fable advisor), tap common options (Respond in Hebrew, Read-only, Don't fail if Opus is busy, Confirm before changes), and add startup slash commands like `/voicemode:converse` that get typed into Claude after it opens. With Codex, GitHub Copilot or Antigravity, the window shows that AI's own options instead, and a saved project keeps each one's settings apart.

**Several projects at once:** click **Open several...** next to the saved projects, tick the ones you work on, and click **Launch N projects**. Each opens in its own tab of the one Launchpad window, in the order they are listed, exactly as it opens alone: its agent, folder, model, conversation choice, flags, startup text and environment. Everything is checked first (a missing folder, an agent that isn't installed, the same folder twice), and nothing opens until it all checks out.

**Recent folders:** click **Recent folders** beside the path box to see the project folders you worked in with Claude Code, newest first, each with when it was last used. Tick the ones you want and click **Open N projects**: each opens in its own tab, in its last conversation, with the choices it had. A project whose tab is open right now says **open now**.

**A project that moved:** when a saved project's folder is no longer where it was, the window says so and offers **Find it**. It looks near the old place, and in your Desktop, Documents, Downloads, OneDrive and home folder, for a folder with the same name: with one, it asks **Use this?**; with a few, you click the right one; otherwise you pick the folder once. The new place is saved in every saved project that had the old one and in Recent folders, and your other projects open as usual. Its saved Claude Code conversations come along to the new place, so **Continue last** picks up where it ended (the old copies stay). When you launch a folder that has no conversations of its own and earlier conversations of a folder with the same name are saved under a place that no longer exists, the picker offers **Bring them here and launch** or **Launch without them**.

## Launchpad or Kivun Terminal?

**Launchpad is the recommended choice, also when you work in Hebrew, Arabic, Persian or Urdu:** on Windows, Claude's replies read right to left. [Kivun Terminal](https://github.com/noambrand/kivun-terminal-wsl), by the same author, runs Claude Code in a Konsole window inside Ubuntu (WSL2) on Windows, or on Linux. Choose it only when one of these is a must:

- **You work on a Linux desktop.** Launchpad has no Linux version.
- **On Windows, Claude Code has to run inside Ubuntu (WSL2)**, with Linux tools and paths.
- **Right to left has to cover the whole screen**, not only Claude's replies: tool output, question boxes, permission prompts and the input box. Right-to-left text copied with the mouse also pastes in the right order.

For everything else, including Codex, GitHub Copilot, Antigravity and macOS, use Launchpad. The full comparison table is in [Kivun Terminal's README](https://github.com/noambrand/kivun-terminal-wsl#kivun-terminal-or-launchpad-cli).

## Codex (OpenAI) instead of Claude Code (Windows)

New in 3.3.0: the installer asks which AI agent to set up. Claude Code is the default and works
exactly as before. Choose **Codex** to get OpenAI's coding agent with the same folder picker,
right-click "Open with", saved projects, terminal theme and sounds.

- Codex is a download of about 500 MB, and you get the newest version. If npm installed the Codex you
  already have, Launchpad updates it. One installed any other way is used as is, if it's 0.166.0 or newer.
- The first time Codex opens, sign in with your ChatGPT account or an OpenAI API key. In a Git
  project folder, it asks whether to trust the folder. When it shows **Hooks need review**, choose **Trust all and continue** to turn on Launchpad's two sounds.
  Then answer its sandbox question: choose the default if you can approve the Windows administrator
  prompt, otherwise the non-admin sandbox.
- When both agents are installed, the picker lets you choose, each with its maker's mark beside its name, and each saved project keeps its own.
  Right-clicking a folder offers one entry for each agent. Send To follows the agent chosen in the installer.
- Not available with Codex: right-to-left display (Codex shows Hebrew and Arabic left to right),
  the idle reminder sound, and auto-continue. macOS stays Claude-only.

Details: [Quick Start](docs/QUICK_START.md#using-codex) and [Troubleshooting](TROUBLESHOOTING.md#codex).

## GitHub Copilot CLI instead of Claude Code (Windows)

New in 3.4.0: the installer also offers **GitHub Copilot**, with the same folder picker, right-click
"Open with", saved projects and sounds.

- It is a download of about 170 MB, and needs Node.js 22 or newer and a GitHub account with a Copilot
  plan (a free plan works). You get the newest version. If npm installed the copy you already have,
  Launchpad updates it. One installed any other way is used as is, if it's 1.0.105 or newer.
- The first time it opens, answer the folder trust question, press Esc on the terminal setup offer, and
  type `/login` if it asks you to sign in.
- With more than one agent installed, the picker shows a choice and each saved project keeps its own settings.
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
folder picker, right-click "Open with", saved projects and a sound. Since June 2026, Gemini CLI no longer serves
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
- With more than one agent installed, the picker shows a choice and each saved project keeps its own settings.
  Right-clicking a folder offers one entry for each agent.
- **Continue last** reopens that folder's conversation. **Pick from history** starts a normal session and
  tells you to type `/resume`.
- In a launch from Launchpad, Antigravity's bottom line shows the model, how full the conversation is, and
  how much of your weekly limit is left. The *done* sound plays at the end of a reply.
- For Antigravity's session only, Launchpad lets scripts on your own PC run in the PowerShell built into
  Windows, so `npm` works there. A script policy you or your company chose is left alone.
- Not available with Antigravity: the *permission* sound (it has no such signal), idle reminder sound and
  auto-continue. Launchpad refuses its permission bypasses in a saved project.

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

## Claude stopped in the middle? Carry on in Codex, and back (Windows)

Claude Code reaches its usage limit halfway through a job. With Codex on the same PC, the same tab carries the job on:
Codex knows what you asked for, what you decided and why, what is done and what is left. Later you go back to the same
Claude conversation, and Claude knows what Codex did.

- **In Claude:** type `switch to codex` as the whole message. It works at the usage limit too.
- **After Claude or Codex has ended:** type `codex` or `claude` in the tab.
- **In the folder picker:** choose Codex, then **Carry on from Claude**.
- **By itself:** tick **When Claude reaches its limit, carry on in Codex** in the picker's Advanced options, section 5. At
  Claude's usage limit the tab goes on in Codex while you are away, and the PC stays awake while Codex works.

Each agent keeps its own conversation and gets a short note about what happened since its last turn. Launchpad writes the
note on your PC from the saved conversation, takes out the keys and passwords it recognizes, and points to the full
conversation. The first time, Launchpad tells you that this summary goes to OpenAI and uses your ChatGPT plan, and waits
for your Enter. Your files stay as they are, and only one agent works in the tab at a time.

Details: [Quick Start](docs/QUICK_START.md#carry-on-in-codex-and-back).

## Quick Start

### Windows

1. **[Download `ClaudeCode_Launchpad_CLI_Setup.exe`](https://github.com/noambrand/launchpad-cli/releases/latest)**
2. Run it - no administrator rights needed. The wizard asks which AI agent to set up (Claude Code, Codex, GitHub Copilot or Antigravity) and detects what's already installed
3. Double-click the **"Launchpad AI"** desktop shortcut
4. Pick a folder and tell your agent what to do

> **SmartScreen / antivirus note:** the installer is **code-signed** by its verified publisher. A brand-new signature still builds Microsoft SmartScreen reputation over time, so for a short while you may still see *"Windows protected your PC"* (click **More info → Run anyway**), and some antivirus (e.g. McAfee) may warn. This is a **false positive**. Launchpad AI is open-source (MIT) with [auditable source](https://github.com/noambrand/launchpad-cli), installs only official tools (Node.js, Git, Windows Terminal, Claude via [Anthropic's official installer](https://claude.ai/install.cmd), Codex or GitHub Copilot from npm, and Antigravity via [Google's official installer](https://antigravity.google/cli/install.cmd)), and deliberately avoids the download/elevation tricks antivirus watches for. You can scan the file yourself on [VirusTotal](https://www.virustotal.com/). More detail in [TROUBLESHOOTING](TROUBLESHOOTING.md#antivirus-or-smartscreen-flags-the-installer-false-positive).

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
| **error** | Claude finished, and the task ended in an error | on-demand (Claude runs it) |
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

**The tabs that wait for you, by color** (Windows) — a tab where Claude finished turns green. A tab where Claude needs
your answer to go on, for a permission, a question or a plan to approve, turns yellow. Both show the hour Claude started
waiting before the project's name, `13:05 reports`, until you answer. The tab you are in keeps its usual color. Untick
**Show the hour and a color on tabs that wait for me** under Sound alerts to turn it off.

Controls: double-click **Sound ON/OFF**, **Regular/Funny Sounds ON**, **Choose Voice**, **Test Sounds** in
`~/.claude/sounds/`, or `node ~/.claude/sounds/voice.js on|off|mode <m>|voice <name>|alert <name> on|off|repeat on|off|status`.
Full details: `~/.claude/sounds/README.md`.

### Turn all voice alerts off (one global switch)

The on/off setting is **global** — a single switch for **every project, every folder, and
every window**. It is **not** per project. Turning it off silences
**all** of it: the five alerts *and* the repeat reminder.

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
- `profiles.json`: your saved projects (folder, model, conversation choice, flags, first message).
- A saved project's **environment variables** (an API key, for example) are stored **encrypted with Windows Data Protection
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

---

<div dir="rtl">

## עברית

### מה זה Launchpad?

**קלוד קוד (Claude Code) בחלון שכל אחד יכול לעבוד איתו.** בוחרים תיקייה, כותבים בעברית מה צריך, וקלוד עובד על הקבצים שלכם.

התוכנה מתאימה למי שלא כותב קוד, וגם למפתחים שרוצים לבחור תיקייה מתוך חלון, לראות בכל רגע כמה ניצלו ממגבלת השימוש, לשמוע התראה קולית כשקלוד מחכה להם ולשמור פרופיל לכל פרויקט. מאחורי החלון עובד קלוד קוד המלא, וכל האפשרויות, הפקודות וקיצורי המקלדת פועלים כמו בטרמינל רגיל.

קלוד קורא את הקבצים ישירות מהמחשב שלכם ושומר בו את התוצאות, בלי שתצטרכו להעלות אותם.

<table dir="rtl" align="right">
<thead><tr><th align="right">במקום לעשות את זה ידנית</th><th align="right">כותבים לקלוד</th></tr></thead>
<tbody>
<tr><td>לאחד 40 גיליונות חודשיים לסיכום אחד</td><td>"תאחד את כל הקבצים בתיקייה לגיליון סיכום אחד, שורה לכל חודש."</td></tr>
<tr><td>לשנות שמות למאות מסמכים ולסדר אותם</td><td>"תן לקבצים שמות לפי תאריך ולקוח, ותסדר אותם בתיקיות לפי שנה."</td></tr>
<tr><td>לחפש פרט אחד במאות חוזים</td><td>"תעבור על כל החוזים בתיקייה ותכין לי רשימה של אלה שנגמרים בשלושת החודשים הקרובים, עם שם הקובץ."</td></tr>
<tr><td>לתקן אותו פרט בעשרות קבצים</td><td>"תחליף את מספר הטלפון הישן בחדש בכל המסמכים בתיקייה, ותגיד לי אילו קבצים שינית."</td></tr>
</tbody>
</table>

<br clear="all">

התוכנה פועלת בווינדוס 10 ו-11, ובמק עם macOS 12 ומעלה. בווינדוס היא מותקנת בלי הרשאות מנהל, ובזמן ההתקנה בוחרים איזה סוכן בינה מלאכותית יעבוד אצלכם: קלוד קוד (ברירת המחדל), Copilot של גיטהאב, Codex של OpenAI או Antigravity של גוגל. במק מותקן קלוד קוד.

<p align="center">
  <a href="https://github.com/noambrand/launchpad-cli/releases/latest/download/ClaudeCode_Launchpad_CLI_Setup.exe"><img src="https://img.shields.io/badge/Download%20for%20Windows-0078D6?style=for-the-badge&logo=data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iI2ZmZmZmZiI%2BPHBhdGggZD0iTTAgMy40NDkgOS43NSAyLjF2OS40NTFIMG0xMC45NDktOS42MDJMMjQgMHYxMS40SDEwLjk0OU0wIDEyLjZoOS43NXY5LjQ1MUwwIDIwLjY5OU0xMC45NDkgMTIuNkgyNFYyNGwtMTIuOS0xLjgwMSIvPjwvc3ZnPg%3D%3D&logoColor=white" alt="הורדה לווינדוס" height="42"></a>
  &nbsp;
  <a href="https://github.com/noambrand/launchpad-cli/releases/latest/download/ClaudeCode_Launchpad_CLI_Setup_mac.pkg"><img src="https://img.shields.io/badge/Download%20for%20macOS-000000?style=for-the-badge&logo=apple&logoColor=white" alt="הורדה למק" height="42"></a>
</p>

### עברית מימין לשמאל בווינדוס

**כותבים לקלוד בעברית, וקוראים את התשובה מימין לשמאל.** בקלוד קוד בווינדוס, תשובות בעברית, בערבית, בפרסית, באורדו ובכל שפה אחרת שנכתבת מימין לשמאל מוצגות בכיוון שבו קוראים אותן. הפסקאות, הכותרות והציטוטים מתחילים בקצה הימני, התבליטים והמספרים עומדים מימין, והסוגריים פונים לכיוון הנכון. גם שורה שנפתחת במילה באנגלית נקראת לפי הסדר.

בזמן שאתם מקלידים, תצוגה מקדימה מעל תיבת הקלט מראה איך תיראה הודעה שיש בה מילים באנגלית, סוגריים או כמה שורות. הכול פועל מרגע ההתקנה.

<table dir="rtl" align="right">
<thead><tr><th align="right">מה רואים בטרמינל רגיל</th><th align="right">מה רואים עם Launchpad</th></tr></thead>
<tbody>
<tr><td>השורות מתחילות בקצה השמאלי</td><td>השורות מתחילות בקצה הימני</td></tr>
<tr><td>התבליטים והמספרים עומדים בקצה הרחוק של השורה</td><td>הם עומדים מימין, במקום שבו מתחילים לקרוא</td></tr>
<tr><td>שורה שנפתחת במילה באנגלית יוצאת מבולבלת</td><td>השורה נקראת לפי הסדר, כולל המילים באנגלית</td></tr>
<tr><td>הסוגריים הפוכים</td><td>הסוגריים פונים לכיוון הנכון</td></tr>
<tr><td>הודעה עם מילים באנגלית או סוגריים נראית מבולבלת בזמן ההקלדה</td><td>תצוגה מקדימה מעל תיבת הקלט מראה אותה לפי הסדר, מימין לשמאל</td></tr>
<tr><td>כדי לקרוא שוב שיחה ארוכה גוללים חזרה למעלה</td><td>לחיצה אחת פותחת את כל השיחה כעמוד בדפדפן, כולל הטבלאות</td></tr>
</tbody>
</table>

<br clear="all">

**קלוד עונה לכם בעברית.** בהתקנה בוחרים באיזו שפה הוא יענה. ברשימה יש אנגלית, עברית, ערבית, פרסית, אורדו ועוד 20 שפות שנכתבות מימין לשמאל. כדי לעבור לעברית אחרי ההתקנה, פתחו בחלון בחירת התיקייה את <strong>Advanced options</strong> (אפשרויות מתקדמות), לחצו על <strong>Open config.txt</strong>, שנו את שורת השפה ל-<code dir="ltr">RESPONSE_LANGUAGE=hebrew</code> ושמרו את הקובץ. תחת <strong>Advanced options</strong> יש גם כפתור מוכן, <strong>Respond in Hebrew</strong>, שמבקש מקלוד לענות בעברית.

בכל צילום מסך שלפניכם יש שני חלונות של Windows Terminal באותו גודל. למעלה גרסה 3.1.0 של Launchpad, בלי התצוגה מימין לשמאל. למטה גרסה 3.2.0, שבה היא פועלת.

**תשובה אמיתית בעברית.** בחלון העליון, שורות שנפתחות במילה באנגלית מבולבלות והמספרים עומדים משמאל. בחלון התחתון כל שורה נקראת לפי הסדר, והמספרים עומדים מימין.

<p align="center">
  <img src="assets/rtl/rtl-conversation.png" width="760" alt="תשובה בעברית על ההבדל בין גיט לגיטהאב: בגרסה 3.1.0 המספרים משמאל וחלק מהשורות מבולבלות, בגרסה 3.2.0 הטקסט מיושר לימין והמספרים מימין">
</p>

**תבליטים, וגם רשימה בתוך רשימה.**

<p align="center">
  <img src="assets/rtl/rtl-bullets.png" width="760" alt="רשימת תבליטים בעברית: בגרסה 3.1.0 התבליטים משמאל, בגרסה 3.2.0 התבליטים מימין וכל שורה נקראת לפי הסדר">
</p>

**סוגריים, תאריכים ומחירים.**

<p align="center">
  <img src="assets/rtl/rtl-brackets.png" width="760" alt="טקסט בעברית עם מספר גרסה, תאריך, אחוזים ומחיר: בגרסה 3.1.0 הסוגריים הפוכים, בגרסה 3.2.0 הם פונים לכיוון הנכון">
</p>

**תצוגה מקדימה בזמן ההקלדה.** בחלון התחתון, השורה שמעל תיבת הקלט מראה איך ההודעה נקראת: מימין לשמאל, עם המילה באנגלית במקומה והסוגריים בכיוון הנכון.

<p align="center">
  <img src="assets/rtl/rtl-preview.png" width="760" alt="טיוטה בעברית בתיבת הקלט: בגרסה 3.2.0 מופיעה מעליה שורת תצוגה מקדימה שמיושרת לימין">
</p>

**כל השיחה כעמוד בדפדפן.** בחלון בחירת התיקייה, בחרו תיקייה ולחצו על <strong>Read the last one as a page</strong> בשורה <strong>Conversation</strong> (שיחה). השיחה האחרונה של קלוד קוד באותה תיקייה נפתחת בדפדפן, וכל פסקה, רשימה וטבלה מוצגת בכיוון של השפה שלה. טקסט בעברית שמעתיקים משם יוצא בסדר הנכון. העמוד הוא קובץ במחשב שלכם, ושום דבר לא נשלח.

כדי להעתיק תשובה אחת, כתבו <code dir="ltr">/copy</code>: התשובה האחרונה של קלוד מועתקת כטקסט נקי.

כדי לכבות את התצוגה מימין לשמאל, כתבו בתוך קלוד <code dir="ltr">/rtl off</code>. כדי להפעיל אותה שוב, כתבו <code dir="ltr">/rtl on</code>. הבחירה נשמרת.

### התקנה

#### בווינדוס

<ol dir="rtl" align="right">
<li>הורידו את הקובץ <a href="https://github.com/noambrand/launchpad-cli/releases/latest/download/ClaudeCode_Launchpad_CLI_Setup.exe"><code>ClaudeCode_Launchpad_CLI_Setup.exe</code></a>.</li>
<li>פתחו אותו בלחיצה כפולה. אין צורך בהרשאות מנהל. האשף שואל מה שמכם, איזה סוכן להתקין ובאיזו שפה הוא יענה, ומזהה לבד מה כבר מותקן במחשב.</li>
<li>לחצו פעמיים על הקיצור <strong>Launchpad AI</strong> בשולחן העבודה.</li>
<li>בחרו תיקייה וכתבו לסוכן מה לעשות.</li>
</ol>

<blockquote dir="rtl" align="right">
קובץ ההתקנה חתום דיגיטלית בשמו של נועם ברנד. אם ווינדוס מציג את ההודעה <em>"Windows protected your PC"</em>, לחצו על <strong>More info</strong> (מידע נוסף) ואז על <strong>Run anyway</strong> (הפעל בכל זאת).
</blockquote>

#### במק

ההתקנה מורידה את קלוד קוד מהאינטרנט, לכן צריך להיות מחוברים לרשת.

<ol dir="rtl" align="right">
<li>הורידו את <a href="https://github.com/noambrand/launchpad-cli/releases/latest/download/ClaudeCode_Launchpad_CLI_Setup_mac.pkg">קובץ ההתקנה למק</a>.</li>
<li>פתחו אותו בלחיצה כפולה. כשהמק חוסם אותו, סגרו את ההודעה.</li>
<li>עברו אל <strong>System Settings &gt; Privacy &amp; Security</strong> (הגדרות המערכת, פרטיות ואבטחה), גללו עד למטה ולחצו על <strong>Allow Anyway</strong>.</li>
<li>פתחו את הקובץ שוב בלחיצה כפולה ולחצו על <strong>Open</strong>.</li>
<li>הקלידו את סיסמת המק כשתתבקשו.</li>
<li>בסיום, לחצו פעמיים על <strong>ClaudeCode Launchpad CLI</strong> בשולחן העבודה ובחרו תיקייה. אפשר גם לפתוח את <strong>Terminal</strong> ולכתוב <code>claude</code>.</li>
</ol>

אפשר לפתוח את קלוד קוד גם מתוך Finder: לחיצה ימנית על תיקייה, ואז <strong>Open with ClaudeCode Launchpad</strong>. האפשרות מופיעה בתפריט אחרי שיוצאים מהמשתמש במק ונכנסים אליו שוב.

#### איזה חשבון צריך

<ul dir="rtl" align="right">
<li><strong>לקלוד קוד:</strong> מנוי Claude Pro, Max, Ultra או Team, או <a href="https://console.anthropic.com">מפתח API של Anthropic</a>.</li>
<li><strong>ל-Codex:</strong> חשבון ChatGPT או מפתח API של OpenAI.</li>
<li><strong>ל-GitHub Copilot:</strong> חשבון גיטהאב עם תוכנית Copilot. גם התוכנית החינמית מתאימה.</li>
<li><strong>ל-Antigravity:</strong> חשבון גוגל. גם חשבון חינמי מתאים, עם מגבלת שימוש שבועית.</li>
</ul>

### חלון בחירת התיקייה (ווינדוס)

<p align="center">
  <img src="assets/picker.png" width="780" alt="החלון של Launchpad AI: בחירת תיקיית הפרויקט, בחירת סוכן, שורות לבחירת מודל, מצב, רמת מאמץ ושיחה, וכפתור ההפעלה">
</p>

הקיצור בשולחן העבודה פותח את החלון הזה. בוחרים תיקייה בלחיצה על <strong dir="ltr">Browse...</strong> או מדביקים נתיב, לוחצים על <strong>Launch Claude Code</strong>, וקלוד קוד נפתח באותה תיקייה עם הבחירות שלכם:

<ul dir="rtl" align="right">
<li><strong>פרויקטים שמורים:</strong> הכפתור <strong dir="ltr">Save as a project...</strong> שומר את התיקייה, את הסוכן ואת כל הבחירות בשם שתבחרו. בפעם הבאה לחיצה אחת בראש החלון מחזירה הכול.</li>
<li><strong>סוכן:</strong> מותקן אצלכם יותר מסוכן אחד? כאן בוחרים עם מי עובדים.</li>
<li><strong>מודל (Model):</strong> אפשר לבחור Opus, Sonnet או Haiku.</li>
<li><strong>כמה קלוד עושה בלי לשאול (Mode):</strong> במצב Auto הוא עובד לבד, ושואל אתכם לפני צעדים מסוכנים. במצב Manual הוא שואל לפני כל שינוי וכל פקודה. במצב Plan הוא כותב תוכנית ומחכה לאישור שלכם. במצב Accept edits הוא עורך קבצים בלי לשאול, ושואל לפני פקודות. במצב Bypass permissions הוא עושה הכול בלי לשאול, רק בהפעלה הזאת.</li>
<li><strong>כמה הוא חושב לפני שהוא עונה (Effort):</strong> חמש רמות: Low, Medium, High, Extra high ו-Max.</li>
<li><strong>שיחה (Conversation):</strong> האפשרות Continue last מסומנת מראש וממשיכה את השיחה האחרונה, Start fresh פותחת שיחה חדשה, ו-Pick from history מציגה את השיחות הקודמות לבחירה.</li>
</ul>

סימן השאלה שליד השורות פותח הסבר קצר.

אפשר גם לדלג על החלון: לחיצה ימנית על תיקייה בסייר הקבצים, ואז <strong>Open with ClaudeCode CLI</strong>, פותחת את קלוד קוד ישר באותה תיקייה.

### כמה פרויקטים במקביל (ווינדוס)

<ul dir="rtl" align="right">
<li><strong>פתיחה יחד:</strong> לחצו על <strong dir="ltr">Open several...</strong>, סמנו את הפרויקטים שאתם עובדים עליהם ולחצו על כפתור ההפעלה, למשל <strong>Launch 3 projects</strong>. כל אחד נפתח בלשונית משלו באותו חלון.</li>
<li><strong>תיקיות אחרונות:</strong> הכפתור <strong>Recent folders</strong> מציג את התיקיות שעבדתם בהן עם קלוד קוד, מהאחרונה לישנה. סמנו כמה שרוצים, וכל תיקייה נפתחת בשיחה האחרונה שלה.</li>
<li><strong>מי מחכה לכם:</strong> בלשונית שבה קלוד מחכה לתשובה מופיע פעמון, והכפתור בשורת המשימות מהבהב כשהחלון מוסתר מאחורי חלונות אחרים.</li>
<li><strong>לפי הצבע:</strong> הלשונית נצבעת בירוק כשקלוד סיים, ובצהוב כשהוא צריך תשובה מכם כדי להמשיך. השעה שבה התחיל לחכות מופיעה לפני שם הפרויקט, למשל <code dir="ltr">13:05 reports</code>, ונשארת עד שתענו.</li>
<li><strong>תיקייה שעברה מקום:</strong> הכפתור <strong>Find it</strong> מחפש אותה ושומר את המיקום המעודכן. השיחות שלה עוברות איתה.</li>
<li><strong>הפעלה מחדש של המחשב:</strong> לשוניות של קלוד קוד שהיו פתוחות נפתחות שוב כשאתם נכנסים לווינדוס, כל אחת בתיקייה שלה ובשיחה האחרונה שלה. שום דבר לא מוקלד בהן, וקלוד מחכה לכם.</li>
</ul>

### שורת המצב

בתחתית החלון של קלוד קוד, בווינדוס ובמק, שתי שורות מראות כמה ניצלתם ממגבלת השימוש ומתי היא מתאפסת. למשל:

<div dir="ltr">

```text
Session 77% resets in 4h15m (Fri Nov 6 02:00)  |  Weekly 16% resets in 6d18h (Thu Nov 12 16:00)
```

</div>

<ul dir="rtl" align="right">
<li><strong>בשורה הראשונה:</strong> שם הפרויקט, המודל, רמת המאמץ, כמה מהזיכרון של השיחה כבר תפוס (Context), משך השיחה והנתיב המלא של התיקייה. הזיכרון מסומן בירוק מתחת ל-50%, בצהוב בין 50% ל-79% ובאדום מ-80% ומעלה.</li>
<li><strong>בשורה השנייה:</strong> המנוי שלכם, מגבלת חמש השעות (Session) והמגבלה השבועית (Weekly), עם ספירה לאחור והיום והשעה המדויקים של כל איפוס. אחריהן מופיעים הטוקנים של השיחה הראשית ושל סוכני העזר, וגרסת קלוד קוד.</li>
</ul>

### התראות קוליות

קלוד קורא לכם בקול, כך שלא צריך לשבת מול המסך ולחכות. ההתראות פועלות בווינדוס ובמק מרגע ההתקנה:

<ul dir="rtl" align="right">
<li><strong>סיום (done):</strong> קלוד סיים את העבודה.</li>
<li><strong>שגיאה (error):</strong> העבודה הסתיימה בשגיאה.</li>
<li><strong>אישור (permission):</strong> קלוד מבקש רשות לפעולה, למשל לערוך קובץ או להריץ פקודה.</li>
<li><strong>המתנה (waiting):</strong> קלוד מחכה לכם, או מציג שאלה או תוכנית לאישור.</li>
<li><strong>צעד שלכם (save):</strong> יש משהו שצריך לעשות ידנית.</li>
</ul>

לכל התראה יש הקלטה רגילה והקלטה מצחיקה, ב-11 קולות באנגלית, 8 של גברים ו-3 של נשים. הקול של Jon מתנגן עד שתבחרו קול אחר.

בווינדוס, בחלון בחירת התיקייה, תחת <strong>Advanced options &gt; Sound alerts</strong>, בוחרים קול ושומעים אותו עם <strong>Preview</strong>, מפעילים או מכבים כל התראה בנפרד וקובעים שעות שקט, למשל מ-22:00 עד 07:00.

כדי להשתיק את כולן, בחרו באותו מקום <strong>Sounds: Off</strong>, או לחצו פעמיים על <strong>Sound OFF</strong> בתיקייה <code dir="ltr">.claude/sounds</code> שבתיקיית המשתמש שלכם. ההשתקה חלה מיד בכל החלונות הפתוחים, ונשמרת גם אחרי עדכונים.

### הגדרות

בווינדוס, רוב ההגדרות נמצאות בחלון בחירת התיקייה תחת <strong>Advanced options</strong>.

<ul dir="rtl" align="right">
<li><strong>המחשב נשאר ער:</strong> בווינדוס, המחשב לא נרדם מעצמו כל עוד קלוד עובד או מחכה לאיפוס מגבלת השימוש.</li>
<li><strong>מפתחות מוצפנים:</strong> בווינדוס, מפתחות API ששומרים בפרופיל מוצפנים לחשבון הווינדוס שלכם.</li>
</ul>

### עזרה ויצירת קשר

<ul dir="rtl" align="right">
<li><strong>בווינדוס:</strong> פתחו בתפריט התחל את <strong>Launchpad AI &gt; Diagnostics</strong> (אבחון). הדוח <code>Launchpad-Report.txt</code> נשמר בשולחן העבודה ונפתח על המסך. שום דבר לא נשלח מעצמו.</li>
<li><strong>ההתקנה לא הסתיימה?</strong> הורידו את <code>launchpad-diagnostics.cmd</code> מתוך <a href="https://github.com/noambrand/launchpad-cli/releases/latest">עמוד הגרסה האחרונה</a> ולחצו עליו פעמיים.</li>
<li><strong>במק:</strong> יומן ההתקנה נמצא בקובץ <code dir="ltr">/Library/Logs/ClaudeCodeLaunchpad/install.log</code>.</li>
<li><strong>לאן שולחים:</strong> צרפו את הדוח למייל אל <a href="mailto:launchpad@excel-armor.com">launchpad@excel-armor.com</a> או פתחו <a href="https://github.com/noambrand/launchpad-cli/issues">פנייה בגיטהאב</a> וצרפו אותו אליה.</li>
<li><strong>מדריכים באנגלית:</strong> <a href="docs/QUICK_START.md">התחלה מהירה</a>, <a href="TROUBLESHOOTING.md">פתרון תקלות</a> ו<a href="docs/CHANGELOG.md">יומן השינויים</a>.</li>
</ul>

**רוצים מישהו לצידכם במשימה הראשונה?** נועם ברנד, שבנה את Launchpad, מנחה פגישות זום לאנשים שעובדים באקסל ולא כותבים קוד. קלוד קוד עובד על עותק של הקובץ שלכם, ואתם מאשרים כל צעד. הפרטים והמחירים נמצאים באתר [קלוד קוד לאקסל](https://excel-claude-code.netlify.app).

### קרדיטים ורישיון

התצוגה מימין לשמאל מגיעה מהתוסף [rtl-terminal](https://github.com/MohammedSaud404/rtl-terminal) של MohammedSaud404 (רישיון MIT), שמצורף ל-Launchpad כמו שהוא.

בווינדוס, קלוד מעביר עבודה ל-Codex כשאתם מבקשים, בעזרת [התוסף של OpenAI](https://github.com/openai/codex-plugin-cc) (רישיון Apache-2.0). ההתאמות שנעשו בתוסף מפורטות [במסמך באנגלית](docs/CODEX-ADDON.md).

הקוד של Launchpad פתוח ומופץ ב[רישיון MIT](LICENSE). כתב אותו נועם ברנד.

</div>
