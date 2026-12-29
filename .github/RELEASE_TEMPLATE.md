![Launchpad AI demo](https://raw.githubusercontent.com/noambrand/launchpad-cli/main/assets/launchpad-demo.gif)

## Windows

1. Download **Launchpad_AI_CLI_Setup.exe** below
2. Run it and follow the wizard - no administrator rights needed. It asks which AI agent to set up: Claude Code, Codex, GitHub Copilot or Antigravity (Google)
3. Double-click the "Launchpad AI" desktop shortcut

`ClaudeCode_Launchpad_CLI_Setup.exe` in the list below is the same file under its earlier name, for older links and for updates from inside Launchpad.

> **SmartScreen / antivirus:** this installer is **digitally signed** by its verified publisher. A brand-new signature still has to build reputation with Microsoft SmartScreen, so for a short while you may still see *"Windows protected your PC"* (click **More info**, then **Run anyway**); this fades as more people install. Launchpad CLI is open-source (MIT) and installs only official tools, with no `certutil`/`bitsadmin` download tricks. See [TROUBLESHOOTING](https://github.com/noambrand/launchpad-cli/blob/main/TROUBLESHOOTING.md#antivirus-or-smartscreen-flags-the-installer-false-positive).

## macOS

1. Download **ClaudeCode_Launchpad_CLI_Setup_mac.pkg** below
2. **Right-click** the `.pkg` file → **Open** (required - macOS blocks unsigned packages on double-click)
3. Enter your password when prompted
4. After install, you'll have:
   - **Desktop shortcut** with folder picker dialog
   - **Right-click menu** on any folder in Finder
   - **Language configuration** (24+ languages)

> During installation the .pkg downloads Node.js from nodejs.org (or installs it with Homebrew when the Mac has Homebrew) and Claude Code from Anthropic. Git comes with Apple's Command Line Tools.

---

## Check your download

Every release carries `SHA256SUMS.txt`: the SHA-256 of each of its files, made after the Windows installer is signed.

**Windows installer.** Right-click `Launchpad_AI_CLI_Setup.exe` → **Properties** → **Digital Signatures**: the
signer is **Noam Brand** (a Certum code-signing certificate). Or in PowerShell, in the folder you downloaded it to:

```powershell
Get-AuthenticodeSignature .\Launchpad_AI_CLI_Setup.exe | Format-List Status, SignerCertificate
Get-FileHash .\Launchpad_AI_CLI_Setup.exe -Algorithm SHA256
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

---

## What's new in TAG_PLACEHOLDER

<!-- Fill in release-specific changes here -->

---

## Current Features

| Feature | Windows | macOS |
|---------|---------|-------|
| **AI agents** | ✅ Claude Code, Codex, GitHub Copilot or Antigravity | ✅ Claude Code |
| **Claude hands work to Codex** (`/codex:review`, `/codex:rescue`) | ✅ with both installed | ❌ |
| **Folder picker** | ✅ Native dialog | ✅ Native dialog |
| **Right-click menu** | ✅ Context menu | ✅ Quick Action |
| **Language config** | ✅ config.txt (24+ languages) | ✅ config.txt (24+ languages) |
| **Light blue theme** | ✅ Windows Terminal | ✅ AppleScript |
| **Statusline** | ✅ Model, context %, usage | ✅ Model, context %, usage |
| **Desktop shortcut** | ✅ | ✅ |
| **SendTo integration** | ✅ | - |
| **Native Claude installer** | ✅ curl | ✅ curl |

### Included Components
- **The AI agent you choose** - Claude Code, installed with Anthropic's official native installer, Codex (OpenAI) or GitHub Copilot CLI, installed with npm, or Antigravity CLI (Google), installed with Google's own installer. macOS sets up Claude Code
- **Node.js** - for the status bar, and to install and run Codex or GitHub Copilot (Antigravity itself doesn't need Node.js; Launchpad uses Node.js to install and start it)
- **Windows Terminal** (recommended, optional) - with light blue color scheme
- **Git** (optional)

---

## First time?

You'll need an account for the agent you choose: a Claude account or API key for Claude Code, a ChatGPT account or OpenAI API key for Codex, a GitHub account with a Copilot plan (a free plan works) for GitHub Copilot, or a Google account (a free one works, with a weekly limit) for Antigravity. The agent asks you to sign in the first time it opens. On Antigravity's "Terms of Service & Data Use" screen (shown once, after the sign-in and the colour scheme), press Enter to clear the tick that lets Google use what you type, then press the Down arrow, then the Right arrow to reach Done, and press Enter.

See [CHANGELOG](https://github.com/noambrand/launchpad-cli/blob/main/docs/CHANGELOG.md) for full history.
