# Security Policy

## Supported Versions

Only the latest 3.x release gets fixes. Before you report, check that the problem happens on it:
[latest release](https://github.com/noambrand/Launchpad-CLI/releases/latest).

| Version | Supported          |
| ------- | ------------------ |
| Latest 3.x release | :white_check_mark: |
| Older releases | :x: |

## Reporting a Vulnerability

If you discover a security vulnerability in ClaudeCode Launchpad CLI, please report it responsibly:

1. **Do not** open a public GitHub issue for security vulnerabilities.
2. Email **launchpad@excel-armor.com** with:
   - A description of the vulnerability
   - Steps to reproduce
   - Potential impact
3. You can expect an initial response within 72 hours.
4. We will work with you to understand the issue and coordinate a fix before any public disclosure.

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

## Check your download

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

## Scope

The following are in scope for security reports:

- The NSIS installer (`ClaudeCode_Launchpad_CLI_Setup.nsi`) and its scripts
- The macOS postinstall script (`mac/scripts/postinstall`)
- Launcher batch files and VBScript helpers in `source/`
- Registry and environment variable modifications
- GitHub Actions workflows

The following are **out of scope** (report to their respective maintainers):

- Claude Code itself (report to [Anthropic](https://anthropic.com))
- Node.js, Git, Windows Terminal, or Homebrew vulnerabilities
