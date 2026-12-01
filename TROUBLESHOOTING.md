# Troubleshooting

Common issues and fixes for ClaudeCode Launchpad CLI.

---

## 🆘 Something not working? Send a 1-click diagnostic report

The fastest way to get help: run the **Diagnostics** tool and send us the report.

- **Installed OK?** Start Menu → **ClaudeCode Launchpad CLI** → **Diagnostics**.
- **Install failed / no shortcut?** Download **`launchpad-diagnostics.cmd`** from the
  [latest release](https://github.com/noambrand/launchpad-cli/releases/latest) and double-click it.

It writes **`Launchpad-Report.txt`** to your Desktop and opens it in Notepad, then you
choose what to do with it. It captures your Launchpad + Windows version, which launcher
files are present (a missing one usually means antivirus removed it), Claude / Node /
Windows Terminal / winget detection, running antivirus, a Defender-quarantine hint, and
the install log. **It needs no admin, runs no PowerShell, and sends nothing automatically.**

**Email it to launchpad@excel-armor.com** or attach it to a [GitHub issue](https://github.com/noambrand/launchpad-cli/issues).

---

## Status bar: customizing what shows on line 1 (v2.6.5+)

`source/statusline.mjs` (internal v2.2) reads four optional environment variables:

| Env var | Default | Effect |
|---|---|---|
| `CLAUDE_CODE_EFFORT_LEVEL` | *unset* | Forces the `effort:` field on line 1 to the given value (e.g. `low`, `medium`, `high`, `max`). Used when `d.effort.level` is absent from the statusline JSON (Anthropic [issue #40261](https://github.com/anthropics/claude-code/issues/40261) — open) and you don't want to rely on the `~/.claude/settings.json` fallback. |
| `KIVUN_SL_COST` | unset | Set to `1` / `true` / `yes` / `on` to render the session cost in USD (`$X.XX`, green) on line 1. |
| `KIVUN_SL_CACHE` | unset | Set to truthy to render cached tokens (`cache:N`, blue), summing `cache_read_input_tokens` + `cache_creation_input_tokens`. |
| `KIVUN_SL_TPM` | unset | Set to truthy to render tokens-per-minute throughput (`tpm:N`, cyan). Suppressed in the first 5 s of a session. |

**Windows (PowerShell)** — add to your `$PROFILE`:

```powershell
$env:KIVUN_SL_COST = '1'
$env:KIVUN_SL_CACHE = '1'
$env:KIVUN_SL_TPM = '1'
```

…or set persistently via `setx`:

```cmd
setx KIVUN_SL_COST 1
setx KIVUN_SL_CACHE 1
setx KIVUN_SL_TPM 1
```

**macOS / Linux** — add to `~/.zshrc` or `~/.bashrc`:

```bash
export KIVUN_SL_COST=1
export KIVUN_SL_CACHE=1
export KIVUN_SL_TPM=1
```

Restart your Claude Code session for changes to take effect.

**Effort resolution order** (`readEffort()` in `statusline.mjs`):
1. `d.effort.level` from the statusline JSON payload (forward-compatible — appears when Anthropic ships issue #40261).
2. `CLAUDE_CODE_EFFORT_LEVEL` env var.
3. `effortLevel` key in `~/.claude/settings.json`. **Known gap:** `settings.json` is not rewritten when you toggle effort mid-session via `/effort` — the statusline will show whatever was set at session start until #40261 lands.
4. If nothing resolves, the field is hidden entirely.

---

## Windows

### "Claude Code not found" on launch

Claude Code isn't in your PATH.

```
npm install -g @anthropic-ai/claude-code
```

Then close and reopen the terminal.

### Windows Terminal colors not applying

The installer uses ANSI escape sequences as a fallback, so colors should work even without the WT profile. If you see no colors:

1. Make sure **Windows Terminal** is installed (`winget install Microsoft.WindowsTerminal`)
2. Re-run the installer - it registers a WT JSON fragment automatically
3. If using CMD fallback, verify your Windows 10 build supports 24-bit ANSI (build 1903+)

### Windows Terminal warns "Found a profile with an invalid colorScheme"

On startup Windows Terminal showed *"Found a profile with an invalid colorScheme.
Defaulting that profile to the default colors."* and the Launchpad profile lost its
color.

**Fixed in v2.9.1+.** The launcher writes its color scheme (`Launchpad Color`) into
Windows Terminal's `settings.json`, but that file normally contains `//` comments,
and the old code couldn't read a commented file so it skipped writing the scheme —
leaving the profile pointing at a scheme Windows Terminal couldn't find. The reader
now handles comments, so the scheme is always present. Nothing to do on your side;
if you're on an older build, re-run the installer or update to v2.9.1+.

### Opening a session shows two tabs with the same project name

You opened one project but got **two identical tabs** side by side.

**Fixed in v2.9.2+.** This happens when Windows Terminal is set to reopen your tabs
on startup: it restored the project's saved tab *and* the launcher opened a fresh
one. Rather than switch that setting off (which would stop restore for every
window), the launcher now removes just that one project's saved tab a moment before
it opens the window — so restore still brings back everything else and the project
opens exactly once. Update to v2.9.2+ (or re-run the installer). *Edge case:* if
Windows Terminal is already open and that project's tab is already showing, opening
it again can still add a second tab in that running window.

**Also fixed in v2.9.3+ (fresh PCs):** the de-dupe step only runs if `node` is
found. On a brand-new PC — where the installer had *just* installed Node.js — the
launcher's inherited PATH didn't yet include Node, so the de-dupe was skipped
entirely and the duplicate tab got saved permanently. The launcher now adds Node's
own folder to PATH before that step, so the de-dupe runs on a fresh install too
(no re-login needed).

### Two "ClaudeCode Launchpad CLI" entries in Add/Remove Programs

You see the product listed **twice** in Apps & Features / Add or Remove Programs
(for example an old `2.4.1` next to your current version).

**Why:** the earliest releases (before v2.6.4) installed *system-wide* and needed
administrator rights, so they wrote their uninstall entry to the machine-wide
registry (`HKLM`). From v2.6.4 the installer became *per-user* and writes to your
own registry (`HKCU`). A per-user installer can't delete a machine-wide key (that
needs admin), so the old system-wide row was left behind as a second listing. It's
only a leftover label — you don't have two copies of the app.

**Fixed in v2.9.3+:** the installer and uninstaller now clear that legacy
system-wide entry when they can. New installs never create a machine-wide entry, so
no new duplicate can appear.

**To remove the leftover now** (one click, no typing):

1. Run **`tools/Remove-Duplicate-Entry.cmd`** (double-click it).
2. Click **Yes** on the Windows approval box.
3. Reopen Add/Remove Programs — you'll see just one entry.

It removes **only** the old system-wide "ClaudeCode Launchpad CLI" entry. It never
touches your current install, and never the separate **Kivun Terminal** product.

### Folder picker doesn't open

The GUI folder picker requires Windows Script Host. If it's disabled by policy:

- Cancel the picker - a text input prompt will appear where you can type or paste a path

### Desktop shortcut does nothing

Right-click the shortcut > Properties > verify the target points to:

```
%LOCALAPPDATA%\LaunchpadAI\claudecode-launchpad.bat
```

A shortcut you made yourself to `%LOCALAPPDATA%\Kivun\claudecode-launchpad.bat` points at the folder
Launchpad used before 3.8.0. The setup moves Launchpad to `LaunchpadAI` and removes that folder, so
make the shortcut again, or use the Desktop and Start menu shortcuts the setup creates.

### "folder-picker.hta is missing… Try reinstalling" popup

You click your icon and get a red error box: *"folder-picker.hta is missing from
…\Kivun. Try reinstalling ClaudeCode Launchpad CLI."* Reinstalling doesn't help.

**Your install is fine — this is a leftover from an old version.** It almost always
comes from a **taskbar pin** you created on a pre-v3.0.0 build. Back then the picker
was launched by `folder-picker-launcher.wsf`, which opens `folder-picker.hta`.
v3.0.0 replaced both with the signed **LaunchpadPicker.exe** and removed the `.hta`.
Windows updates your Desktop and Start-menu shortcuts on upgrade, but it **won't let
the installer touch a taskbar pin** — so that pin keeps launching the old `.wsf`,
which then can't find the deleted `.hta`.

**Fastest fix:** right-click the taskbar pin → **Unpin from taskbar**. Then click
**Start**, type *ClaudeCode Launchpad CLI*, right-click it and **Pin to taskbar**.
The new pin launches the correct signed picker.

**Fixed in v3.0.2+:** the installer now repoints an old taskbar pin automatically and
deletes the obsolete launcher files, so updating to v3.0.2 or later clears this for
good (a one-time sign-out/in may be needed for Windows to refresh the pinned icon).

### "Continue last conversation" closed the tab / it opened and shut by itself

If you picked **Continue last** in the picker (or set `CLAUDE_FLAGS=--continue` in
`config.txt`) and opened a folder that had **no earlier conversation**, Claude Code
printed *"No conversation found to continue"* and exited at once — and because the
whole terminal tab is that single `claude` call, the tab closed on its own.

**Fixed in v2.7.6+:** the launcher now detects this and **opens a fresh session
instead** (you'll see a short "No previous conversation found — starting fresh"
note). Nothing to do on your side. A real conversation you worked in and closed is
never affected.

### Did upgrading reset my settings?

**No (v2.7.6+).** Installing a newer version **keeps your existing `config.txt`** —
your language, theme, `CLAUDE_FLAGS` and `STARTUP_CMD` are preserved. Your saved
picker profiles (the folders/combos you saved) are kept too. Only a brand-new, first
install generates a fresh `config.txt` from the wizard choices. (Older builds rewrote
`config.txt` on every install — that's fixed.)

### Right-click context menu missing, or it says "This file does not have an app associated with it"

Run the installer again. It needs no administrator rights, and it adds the entries to the registry. Versions before 3.3.0 could leave the entry without its command, which shows that message.

The Codex entries appear once Codex is installed. A PC with only Codex has no Claude Code entry.

### Download failed during installation

The installer uses `curl.exe` (built-in on Windows 10 1803+) to download Node.js and Git. If downloads fail:

1. **Firewall/proxy** - corporate firewalls may block `nodejs.org` or `github.com`. Ask your IT team to whitelist these domains
2. **No internet** - an internet connection is required during installation
3. **curl missing** - on very old Windows 10 builds (before 1803), curl may not exist. The installer falls back to winget automatically
4. **Manual install** - if all else fails, install [Node.js](https://nodejs.org/) and [Git](https://git-scm.com/) manually, then re-run the installer (it will detect them and skip)

### Antivirus or SmartScreen flags the installer (false positive)

The installer is **code-signed** by its verified publisher, but a brand-new signature
still has to build Microsoft SmartScreen reputation. So for a while SmartScreen may still
warn at **download** time, again at **run** time (*"Windows protected your PC"*), and some
antivirus (e.g. McAfee) may warn or block a step. This is a **false positive**.

> **Why a NEW version can still be flagged:** SmartScreen reputation is tied both to the
> signing certificate and to the exact file. Every new release is a brand-new `.exe`, so it
> starts with **zero file reputation** until enough people have fetched it, even though the
> previous version downloaded fine. Signing with the same certificate every time helps this
> build up. Note: since 2024 even EV certificates no longer get instant SmartScreen trust,
> so this reputation-building step is normal for all signed apps and clears on its own over time.

**If the browser blocks the DOWNLOAD** ("…isn't commonly downloaded" / "blocked"):

- **Microsoft Edge:** open **Downloads** (Ctrl+J) → the blocked item → **⋯** → **Keep**
  → **Keep anyway**.
- **Chrome:** **Downloads** → on the blocked item, click **Keep** (or **Keep anyway**).

Then proceed with the run-time steps below.

Why this is safe:

- Launchpad CLI is **open source (MIT)** - the [full source](https://github.com/noambrand/launchpad-cli), including the NSIS script and `source/install.cmd`, is public and auditable.
- It installs **only official tools** from official sources: Node.js (winget / nodejs.org), Git (winget / git-scm.com), Windows Terminal (Microsoft Store), and Claude Code via **[Anthropic's official installer](https://claude.ai/install.cmd)**.
- It deliberately avoids the techniques antivirus watches for: **no `certutil`/`bitsadmin` downloads**, and it prefers Microsoft-signed **winget** (which handles its own trusted elevation) over script-driven UAC.

What to do:

1. **SmartScreen:** click **More info → Run anyway**.
2. **Antivirus blocked a step:** allow `ClaudeCode_Launchpad_CLI_Setup.exe` (and the install step), or temporarily turn off real-time scanning for the install, then re-run. The installer is resilient and will skip whatever already succeeded.
3. **McAfee Web Protection blocking `claude.ai`:** if the log (`%LOCALAPPDATA%\LaunchpadAI\install-log.txt`) shows `curl: (6) Could not resolve host: claude.ai`, your antivirus is blocking the domain - allow `claude.ai`, or install Claude manually from <https://claude.ai/download> (the installer will then detect it and skip).
4. **Verify it yourself:** upload the downloaded `.exe` to [VirusTotal](https://www.virustotal.com/) (the SHA256 is shown on the release page) to confirm it's clean.

### A tab shows a bell, or the taskbar button flashes

That is the tab where Claude waits for you (v3.9.0+): it finished, or it needs your permission or an answer. Click the tab and the bell goes. It makes no sound on purpose; the voice alerts are the sound. To turn it off, untick **Mark the tab that needs me** in the picker under **Advanced options → Sound alerts**. It works through Claude Code's own setting `"preferredNotifChannel": "terminal_bell"` in `%USERPROFILE%\.claude\settings.json`; Launchpad sets it only when you had no value of your own, and puts it back when you uninstall.

### No bell on the tab where Claude waits

- The bell shows only on a tab you aren't looking at, and only once Claude Code decides you are away (for a finished reply, about a minute later).
- Windows Terminal reads Launchpad's profile when it starts: close every Windows Terminal window once after installing 3.9.0.
- Check the tick **Mark the tab that needs me** under Sound alerts. If you set `preferredNotifChannel` to another value yourself, Launchpad left it alone; ticking the box sets it (and unticking puts yours back).
- A `bellStyle` you set for the ClaudeCode Launchpad CLI profile in Windows Terminal's settings wins over Launchpad's `taskbar`; `none` turns the bell off.

### A voice alert didn't play at night

Check **Quiet hours** under Sound alerts (or run `node "%USERPROFILE%\.claude\sounds\voice.js" status`). Inside the quiet hours no alert plays and `alerts.log` says "quiet hours - not played". Untick **Quiet hours** to hear them again.

### "Read the last one as a page" says there is no conversation

The page shows the newest Claude Code conversation started in exactly that folder in which Claude replied at least once. A conversation started in a parent or a subfolder belongs to that folder: pick it in the picker instead. Claude Code itself deletes conversations older than 30 days unless you changed `cleanupPeriodDays`. The page is written to `%LOCALAPPDATA%\LaunchpadAI\conversation-pages`; pages older than 7 days are deleted when a new one is made.

### "Open several..." stopped and says some profiles did not open

Before it opens anything, the picker checks every ticked profile: a missing folder, an agent that isn't installed, or two profiles with the same folder stop it, and nothing opens. Once it runs, each Claude Code profile waits until the launcher has taken the one before; if that doesn't happen in 30 seconds (Windows Terminal didn't open the tab), it stops and names what opened and what didn't. Open the rest again from the picker. Don't click other windows while the tabs open: a profile's startup text is typed into the tab in front.

---

## Codex

These apply when you chose **Codex** in the installer (Windows, v3.3.0+). The install log is
`%LOCALAPPDATA%\LaunchpadAI\install-log.txt`; the diagnostic report above includes it.

### "Codex could not be installed"

Run the installer again and choose Codex: it picks up where it stopped. If Claude Code is on the
PC, nothing was changed in the meantime. Common causes, as the log names them:

- **No internet, or the npm registry is blocked** ("couldn't reach the npm registry"): connect,
  or ask IT to allow `registry.npmjs.org`, then run the installer again.
- **"Missing optional dependency @openai/codex-win32-x64"**: a known npm problem on Windows.
  The installer already retries with the Windows part named explicitly; running it again
  repairs a half-finished copy.
- **"Node.js ... is too old"** or **"npm was not found"**: update or reinstall Node.js from
  <https://nodejs.org/>, then run the installer again.
- **An older Codex that npm did not install** (for example from winget or OpenAI's own
  installer): Launchpad doesn't change it. Update it the way you installed it, then run the
  installer again.
- **"The Codex folder path is too long for Windows"**: Windows can't start a program whose full
  path is over 260 characters. Install Codex into a shorter folder, then run the installer again.

### "Codex couldn't be updated"

The install still succeeded, and Launchpad keeps using the copy you have. Usually npm couldn't download
the update. Check the internet connection, then run the installer again to try once more.

### Launchpad says Codex was not found when it opens

`AGENT=codex` is set, but no usable Codex was found (it was removed, moved, or never finished
installing). Run the installer again and choose Codex. Launchpad never switches to Claude Code
on its own.

### "Codex was not started"

An option in `CODEX_FLAGS` (in `config.txt`) or in the picker's Codex options can't be used: a
quote mark that isn't closed, `resume` (use the picker's conversation choice instead), a bypass
option such as `--yolo`, an approval option other than `on-request` or `never`, or two models.
The line above the message names it. Launchpad doesn't start Codex without it, because that
would quietly change what you asked for. Fix the option, then launch again.

### "Launchpad's settings file is empty"

`config.txt` lost its contents, so Launchpad can't tell which agent to start. Delete
`%LOCALAPPDATA%\LaunchpadAI\config.txt`, then run the installer again: it writes a fresh one.

### No sounds in Codex

Codex runs new hooks only after you trust them. When it opens and shows **Hooks need review**,
choose **Trust all and continue**. If you chose **Continue without trusting**, Codex asks again
the next time it opens. To see or change them later, type `/hooks` in Codex. Starting Codex with
`--disable hooks` (or a company policy that turns hooks off) silences them. Codex has no idle
reminder sound.

### Codex shows "1 warning" in the corner

Press F2 to read it. "Running without the shared background server" is expected and harmless:
Codex says this whenever it starts with command-line settings, which is how Launchpad passes the
response language and options such as `--search`. Codex works normally.

### Codex shows "This conversation is open in another app"

**Continue last conversation** found that conversation still open in another Codex window.
Close that window, or press R in this one.

### The startup message is still in the input box

Codex sends it once it is ready. While its sandbox is being set up, or when input is blocked,
it puts the message back in the input box instead: press Enter to send it. Commands that start
with / are never run at startup.

### The response-language line was not added

If your Codex settings (or your Codex options) already hold `developer_instructions` of your
own, Launchpad keeps them and doesn't add its language line. Add the language to your own
instructions, or remove them, if you want Launchpad's line.

### Codex uses a lot of disk space

Codex keeps a second copy of itself (about 400 MB) in `.codex\packages\app-server-daemon` for
its background server. If the path to your `.codex` folder is very long, the background server
can't start ("app server did not become ready"), so Launchpad starts Codex without it
(`--no-daemon`) and says so when it opens.

### The sign-in page is blocked on a company PC

Open Command Prompt from the Start menu and run `codex login --device-auth`. Codex shows a code
to enter in any browser instead of opening its own sign-in page. Then launch again.

If the browser says to enable device code sign-in, turn that on in your ChatGPT Security Settings
(on a company account your administrator may control this), then run the command again. It is
off on some accounts. On a PC where the normal sign-in page opens, you don't need it.

### `CODEX_HOME` in a picker profile

Not supported: Codex reads Launchpad's status bar and sound hooks from one settings folder. Set
`CODEX_HOME` for your whole Windows account (or leave it unset), then run the installer again.

### Hebrew or Arabic shows left to right in Codex

Expected: right-to-left display works only with Claude Code.

### Uninstalling after Node.js was removed

The uninstaller needs Node.js to take its status line and two sound hooks out of your Codex
settings. Without it, the uninstaller says so and removes the rest of Launchpad. The entries left
in `%USERPROFILE%\.codex\config.toml` and `hooks.json` are ordinary Codex settings; delete them
there if you want them gone.

---

## GitHub Copilot

Only for PCs where GitHub Copilot was chosen in the installer. The install log is
`%LOCALAPPDATA%\LaunchpadAI\install-log.txt`.

### "GitHub Copilot could not be installed"

Check the internet connection, then run the installer again. It picks up where it left off. If your PC
already had another AI agent, Launchpad keeps starting it until Copilot installs. On a PC with none,
Launchpad shows a repair message.

- **"Node.js ... is too old":** Copilot's npm package needs Node.js 22 or newer. To update Node.js, open
  Command Prompt and run `winget install OpenJS.NodeJS.LTS`, or download it from https://nodejs.org/. Then
  run the installer again. A stand-alone Copilot doesn't use Node.js, so Launchpad uses one of those
  whatever your Node.js version.
- **"was not installed with npm":** you have an older Copilot from another installer, and Launchpad doesn't
  change it. Update it the way you installed it, then run the installer again.

### "GitHub Copilot couldn't be updated"

The install still succeeded, and Launchpad keeps using the copy you have. Usually npm couldn't download
the update. Check the internet connection, then run the installer again to try once more.

### Launchpad says Copilot was not found, or is too old

Run the installer again and choose GitHub Copilot. Launchpad needs version 1.0.105 or newer, because
reopening a conversation doesn't work on older ones. If the message says Copilot needs Node.js 22 or
newer, update Node.js first: run `winget install OpenJS.NodeJS.LTS` in Command Prompt, or download it from
https://nodejs.org/.

### "Copilot was not started"

Launchpad refuses options that turn off Copilot's permission questions (`--allow-all`, `--yolo`,
`--autopilot` and the like), `COPILOT_ALLOW_ALL` in a profile, and options that would fight a choice the
picker makes (`--continue`, `--resume`, `-i`, `-p`). The message names the option. Remove it from the
picker's Copilot options, or from `COPILOT_FLAGS` in `config.txt`, then launch again.

### Copilot asks me to sign in, and my startup message wasn't sent

Type `/login` and follow the steps, then type your message again if it hasn't appeared.

### "Continue last" started a new conversation

It only reopens a conversation from that exact folder, so one from a parent folder or a subfolder doesn't
count. Use **Pick from history** instead: it lists every folder's conversations.

A conversation you opened but never sent a message in can't be reopened. If this happens to every folder
after a Copilot update, Copilot may have changed how it stores conversations, so please
[report it](https://github.com/noambrand/Launchpad-CLI/issues). **Pick from history** still works.

### Copilot says "Session in use"

That conversation is open in another window. Close that window, or choose **Resume anyway** if you are sure
it's idle.

### `npm` or another script fails inside Copilot: "running scripts is disabled on this system"

Launchpad allows this for Copilot's session unless a script policy has already been chosen on the PC,
because it leaves any chosen policy alone. Either change that policy, if you are allowed to, or install
PowerShell 7 (`winget install Microsoft.PowerShell`), which keeps its own policy and which Copilot uses when
it's installed. A company PC's Group Policy always wins.

### No sounds in Copilot

Launchpad's sound file is `%USERPROFILE%\.copilot\hooks\launchpad-sounds.json` (or under `COPILOT_HOME` if
you set it). If it is missing, run the installer again. Inside Copilot, `/env` lists the hooks it loaded.
Sounds also follow the on/off switch in the folder picker.

To remove the sounds and keep Launchpad, delete that one file.

### Copilot answers in the wrong language

Inside Copilot, `/env` should list a `language.instructions.md` under Custom Instructions. If it's listed and
Copilot still answers in English, that's the model Copilot picked. It happens mostly with less common
languages such as N'Ko, and even when the letters are right, the text may be poor. Try again, or if your
plan allows it, choose a model with `/model`.

If your Windows user name contains a comma, Launchpad can't add the language line, and says so when Copilot
starts: Copilot splits that setting on commas.

### A model name I typed in the picker didn't work

Copilot says so in red and decides by itself. Copilot Free offers only the automatic choice. Inside Copilot,
`/model` shows what your plan can use.

### Copilot offers to "Set up terminal for multi-line input support"

Press Esc to skip it. Saying yes edits your Windows Terminal settings to add a Shift+Enter key.

### Copilot's background is white, not the terminal color I chose

Copilot's standard theme draws its own colors. The installer sets Copilot's `default` theme, which uses the
terminal's colors, but it never changes a theme you had already chosen, and it leaves `settings.json` alone if
that file holds comments or isn't plain JSON. In those cases, type `/settings theme default` once inside
Copilot. To go back, type `/settings theme github`. Uninstalling Launchpad takes the theme out again if it's
still `default`.

### Copilot's status line doesn't show how full the conversation is, or the plan's limit

The installer turns these two items on in `settings.json` in Copilot's settings folder: `.copilot` in your
user folder, or the folder `COPILOT_HOME` names. It never changes an item you had already chosen, and it
leaves the file alone if it holds comments or isn't plain JSON. Type `/statusline` inside Copilot to turn
them on or off. Uninstalling Launchpad takes them out again if they're still on. If the uninstaller says it
couldn't, Copilot keeps working, and `/statusline` turns them off.

### Hebrew or Arabic shows left to right in Copilot

Expected: right-to-left display works only with Claude Code. Each word shows with its letters reversed.

### Copilot is using a lot of disk space

About 170 MB for the program, and about 210 MB more that it unpacks the first time it runs, in
`%LOCALAPPDATA%\copilot`. To remove Copilot, run `npm uninstall -g @github/copilot`, then delete that folder.
Uninstalling Launchpad leaves Copilot, its sign-in and its conversations in place.

---

## Google Antigravity

Only for PCs where Antigravity (Google) was chosen in the installer. The install log is
`%LOCALAPPDATA%\LaunchpadAI\install-log.txt`.

### "Antigravity CLI could not be installed", or Launchpad says it can't find `agy`

The installer's details then show `install.cmd /antigravity exit code: 7`, and the install log says why.
Check the internet connection, then run the installer again. If your PC already had another AI agent,
Launchpad keeps starting it until Antigravity installs. On a PC with none, Launchpad shows a repair message.

To install it yourself, open Command Prompt from the Start menu and run this one line:

```
curl -fsSL https://antigravity.google/cli/install.cmd -o install.cmd && install.cmd && del install.cmd
```

Then run the Launchpad installer again and choose Antigravity (Google). Launchpad looks for `agy.exe` in
`%LOCALAPPDATA%\agy\bin` first, then on your PATH, and needs version 1.5.3 or newer. To see which one it
found, run the **Diagnostics** tool: it has an Antigravity section.

### Google's installer says it can't run, or stops at once

Google's installer refuses to run when the command that starts it holds any of these: `&  |  ;  <  >  ^`.
Launchpad starts it without them. If you run the line above yourself, type it exactly as shown and don't
add anything to it.

Google's installer can finish with no error even when its last step, adding its folder to your PATH, failed.
If `agy` isn't found afterwards, close and reopen Command Prompt, then check that `%LOCALAPPDATA%\agy\bin\agy.exe` exists.

### "Antigravity was not started"

Launchpad refuses options that turn off Antigravity's permission questions (`--dangerously-skip-permissions`,
`--mode auto`), options that would fight a choice Launchpad makes (`--settings`), and `--remote-control` and
`--remote-agent`. One dash counts as two: `-mode auto` is refused too. It also refuses a word that isn't an
option or an option's value, such as `changelog` or `remote-control start`, because Antigravity would run it
as one of its own commands. The message names the option or the word. Remove it from the picker's
Antigravity options, or from `ANTIGRAVITY_FLAGS` in `config.txt`, then launch again. `--mode plan`,
`--model` and `--sandbox` are fine.

### Google uses what I type: how do I turn it off?

On Antigravity's "Terms of Service & Data Use" screen, shown once after the sign-in and the colour scheme, a
tick that lets Google collect and use what you type is already set. To clear it there, press Enter, then the
Down arrow, then the Right arrow to reach Done, and press Enter. If you left it, type `/config` inside
Antigravity, then change **Enable Telemetry** to off. It stays off in new sessions and new folders. Launchpad
can't change it for you: Antigravity keeps it with your Google account.

### `npm` or another script fails inside Antigravity: "running scripts is disabled on this system"

Launchpad allows this for Antigravity's session unless a script policy has already been chosen on the PC,
because it leaves any chosen policy alone. Either change that policy, if you are allowed to, or ask your
administrator. A company PC's Group Policy always wins. Also check that you started Antigravity from
Launchpad: a session you start by hand doesn't get this.

### The first reply isn't in my language

When a folder has its own `AGENTS.md`, Antigravity may skip the language line in the very first message
and answer in English. The next messages follow it. Also, a conversation keeps the language it started
in, so changing a profile's language doesn't change a conversation you continue. Start a new one.

A session you start by hand, or in Google's Antigravity app, gets no language line.

### Antigravity's first answer doesn't seem to know the folder

Sometimes Antigravity starts on a folder's first message before it has opened the folder. It may then
check where it is first, with a command such as `Get-Location` that it asks you to approve, or say it
has no workspace. Approve the check, or tell it to work in the current folder. Your next messages work
in the folder as usual.

### "Continue last" started a new conversation

Antigravity treats folder names with different capital letters as different folders: `C:\Work\Notes` and
`C:\work\notes` don't share conversations. Launchpad starts Antigravity in the folder's real spelling, but a
conversation first started in a differently spelled folder won't be found. Use **Pick from history**: it
starts Antigravity, then type `/resume` to choose from every folder's conversations.

### There's no sound, or only one sound

Antigravity has only the *done* sound, at the end of a reply. It has no *permission* sound, because
Antigravity gives Launchpad no way to know it is asking. Sounds play only when Launchpad started
Antigravity (picker, right-click or Send To), and they follow the on/off switch in the picker. If the
*done* sound is missing, run the **Diagnostics** tool: its Antigravity section shows whether the four files
of Launchpad's plugin are in `%USERPROFILE%\.gemini\config\plugins\launchpad`. If they aren't, run the
installer again.

### The bottom line doesn't show the model and the weekly limit

Launchpad adds it for launches from Launchpad. If you chose a status line of your own in Antigravity's
`settings.json` (`%USERPROFILE%\.gemini\antigravity-cli\settings.json`), yours is kept. Parts of the line
are left out when Antigravity doesn't give them.

### How do I sign out of Antigravity, or remove its sign-in?

Open **Credential Manager** from the Start menu, choose **Windows Credentials**, and delete the entry named
`gemini:antigravity`. Antigravity asks you to sign in again the next time. Uninstalling Launchpad leaves
Antigravity, its sign-in and its conversations in place.

### Antigravity asks whether to trust a folder

Expected: it asks once for every new folder. Say yes for your own projects.

---

## Claude hands work to Codex

These apply to the installer's **Let Claude hand work to Codex** tick (Windows, v3.6.0+): OpenAI's Codex
add-on for Claude Code, with `/codex:review` and `/codex:rescue`. The setup log is
`%LOCALAPPDATA%\LaunchpadAI\codex-plugin-setup.log`.

### The installer doesn't show the tick

It shows only when the install leaves both Claude Code and Codex on your PC. Each install chooses one AI
agent: run the installer once with Claude Code and once with Codex, in either order, and the tick shows
on the second run.

### A review says "Reviewer failed to output a response"

Usually Codex isn't signed in. In Claude, type `/codex:setup`: it says what is missing. To sign in, type
`!codex login` in Claude (or open Codex once from Launchpad), then run the review again.

### A review says there is nothing to review

`/codex:review` reviews the changes in a Git project that aren't committed yet, or a branch with
`--base main`. A folder that isn't a Git project, or one with no changes, has nothing for it to read. To
have Codex look at something else, use `/codex:rescue` and say what to look at.

### "Claude already has codex@openai-codex, so Launchpad left it as it is"

You installed OpenAI's add-on yourself before. It is the same add-on, and Launchpad doesn't add a second
copy, because the commands would have the same names. Yours keeps working; it is OpenAI's original, which
may hand work to Codex without being asked. To use Launchpad's copy instead, type `/plugin` in Claude,
uninstall `codex@openai-codex`, and run the installer again.

### "Could not set up Claude to hand work to Codex"

The install itself succeeded; only the add-on was left out. The log above names the reason. Run the
installer again to try once more.

### Codex used up my limits

Everything Codex does through the add-on counts toward your Codex (ChatGPT) limits. `/codex:status` shows
jobs still running and `/codex:cancel` stops one. Launchpad never turns on the add-on's automatic review
after every reply.

---

## macOS

### Install log

The installer writes its log to `/Library/Logs/ClaudeCodeLaunchpad/install.log`. Each install adds
to the end of the file and starts with a line that has the date. To read it, run in Terminal:

```bash
cat /Library/Logs/ClaudeCodeLaunchpad/install.log
```

### Installer blocked by Gatekeeper

This is expected for non-notarized packages:

1. Double-click the `.pkg` - macOS will block it
2. Go to **System Settings > Privacy & Security**
3. Scroll to the bottom, click **Allow Anyway**
4. Double-click the `.pkg` again

### `claude: command not found`

The installer installs Claude Code with Anthropic's installer, into `~/.local/bin`. Open a new
Terminal window first. If the command is still not found, run Anthropic's installer again:

```bash
curl -fsSL https://claude.ai/install.sh | bash -s latest
```

Then check that `~/.local/bin` is in your PATH: `echo $PATH`.

### Status bar or voice alerts missing: Node.js

The status bar and the voice alerts run on Node.js. On a Mac with Homebrew, the installer installs
Node.js with Homebrew; otherwise it installs Node.js from nodejs.org's installer package, into
`/usr/local/bin`. Check it in Terminal:

```bash
node --version
```

If Node.js is missing, install it from <https://nodejs.org> (or with `brew install node`), then run
the Launchpad installer again so it sets up the status bar and the voice alerts.

---

## Status Bar

### Status bar not showing

**On a fresh PC, this is fixed in v2.9.3+.** If the PC did **not** already have
Node.js, the installer installed it mid-run but kept its old PATH for the rest of
the run — so the step that writes the statusline into `~/.claude/settings.json`
(`node configure-statusline.js`) couldn't find `node` and silently did nothing.
The result: `settings.json` had **no** `statusLine` entry and the bar stayed blank
until the file was edited by hand (after a re-login refreshed PATH). v2.9.3 calls
Node by its full path during install and also puts Node on the launcher's PATH, so
the statusline is configured and rendered on a first-time install. **If you're on
an older build: update to v2.9.3+ or re-run the installer.**

If it still doesn't show:

1. Check that `statusline.mjs` exists:
   - Windows: `%LOCALAPPDATA%\LaunchpadAI\statusline.mjs`
   - macOS: `/usr/local/share/kivun/statusline.mjs`
2. Verify Claude Code settings:
   ```bash
   cat ~/.claude/settings.json
   ```
   Should contain a `"statusLine"` entry with `"lines": 2`.
3. If missing, re-run the installer or manually run:
   ```bash
   node configure-statusline.js "<path-to-statusline.mjs>"
   ```

### Status bar went blank after installing or updating Node.js

Everything was fine, then you **installed a new Node.js version** (or moved/uninstalled
Node) and the status bar disappeared, specifically when you open a folder from the
**right-click menu** or the **folder picker**.

**Why:** the status bar isn't drawn by the terminal — it's a small command Claude runs
on every refresh: `node "…\statusline.mjs"`. So the bar only appears if the launched
window can find `node`. When you open a folder from the right-click menu or the picker,
**Windows Explorer** starts the launch, and Explorer hands over the *old* copy of your
program list (PATH) that it captured at your last login. A Node installer updates that
list, but Explorer keeps using the old one until you **log out and back in, or restart**.
So right after a Node install, that launch can't see the new Node and the bar stays blank.

**The fix is simply to restart** (or log out and back in) once after installing Node.
No re-install of Launchpad is needed. After the restart, Explorer picks up the new Node
and the bar comes back on its own.

**If the bar is *still* blank after a restart:** Node landed somewhere non-standard.
The launcher can auto-find Node only in the usual spots — `C:\Program Files\nodejs`,
its 64-bit twin, and `%LOCALAPPDATA%\Programs\nodejs`. If a version manager (nvm, fnm,
volta) or a portable/zip Node put it elsewhere, reinstall Node with the plain official
installer from <https://nodejs.org/> (or `winget install OpenJS.NodeJS`), which uses the
standard `C:\Program Files\nodejs` folder.

**Note — Git is unrelated.** The status bar script is pure Node; it never runs `git`.
Installing or updating Git cannot blank the status bar.

### Only one status line visible

Claude Code defaults to 1 line. The installer sets `"lines": 2` in `~/.claude/settings.json`. If it reverted, edit the file and set:

```json
"statusLine": {
  "type": "command",
  "command": "node \"/path/to/statusline.mjs\"",
  "lines": 2
}
```

---

## Still stuck?

Open an issue at [github.com/noambrand/launchpad-cli/issues](https://github.com/noambrand/launchpad-cli/issues) with:

- Your OS and version
- The error message or screenshot
- Steps to reproduce
