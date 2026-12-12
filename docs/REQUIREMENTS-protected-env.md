# Requirements: saved environment values are encrypted, and every download can be checked

*Feature files: `picker-app/EnvProtect.cs` (new), `picker-app/Program.cs` (command-line modes), `picker-app/HostBridge.cs`
(the picker's file reads and writes), `picker-app/LaunchpadPicker.csproj`, `source/claudecode-launchpad.bat` (the
environment step), `source/configure-codex.js` (the Codex, Copilot and Antigravity runner), the installer
(`ClaudeCode_Launchpad_CLI_Setup.nsi`), `sign-and-release.cmd`, `.github/workflows/release.yml`,
`.github/RELEASE_TEMPLATE.md`, `README.md`, `SECURITY.md`, `docs/QUICK_START.md`, `docs/CHANGELOG.md`.
Tests: `UT_ProtectedEnv.js`, `UT_ProtectedEnv_Launch.js`, `UT_ProtectedEnv_Docs.js`.*

## Business intent

Two reviewers of Claude Code lists (2026-12-13) left Launchpad out until two things change. One: "The Windows picker
saves profile environment values directly to profiles.json, including a key pasted into that field ... Could you keep
secrets out of the saved profiles or store them in the OS credential store". Two: "document how to verify the released
installers", "link to how the current Windows signature and macOS package can be verified", and "document where
profile environment variables are saved and how API keys are protected at rest". People paste API keys into a
profile's environment field; those keys must never sit readable on disk, and anyone about to run the installer must
be able to check it is the file this project published.

## Invariants

- SE1. **Encrypted at rest.** On Windows, every environment value a profile holds (Claude Code's, and each other
  agent's own) is written to disk only encrypted with Windows Data Protection (DPAPI) for the current Windows account,
  with Launchpad's own additional key text. This holds in every file that carries them: `profiles.json`,
  `kivun-env.txt`, a launch's `launch\<id>\launch.json`, a reopen record's `open-tabs\<record>\tab.json` and
  `project-history.json`. An encrypted value is written as `dpapi:` followed by base64. An empty value stays empty.
  The plain text of a value never appears in any of these files.
- SE2. **Nothing else changes in the files.** Encrypting or converting a file changes only the environment values:
  in `profiles.json`, `tab.json` and `project-history.json` every other byte stays the same.
- SE3. **Old files are converted.** Values written in plain text by an earlier version are encrypted at the end of
  every install or update, and each time the picker opens, in all the files of SE1 in the install folder. Converting
  twice changes nothing.
- SE4. **Used as before.** The picker shows a profile's values as the person typed them. The launcher sets them as
  environment variables of the Claude Code it starts, exactly as before; the Codex, GitHub Copilot and Antigravity
  runner the same for its agent. The values are decrypted in memory only, just before the start; no decrypted copy is
  written to disk.
- SE5. **Values this account can't read.** A value encrypted on another Windows account or another PC cannot be read
  here. It counts as empty: the picker shows the field empty, and a launch goes on without it after the launcher
  prints one line saying the profile's saved environment values could not be read on this Windows account and can be
  entered again in the picker.
- SE6. **Launches without saved values are unchanged.** A Claude launch with no `kivun-env.txt`, or with one in plain
  text (from an earlier version or written by hand), runs exactly as before, and Claude Code's environment holds no
  new variable from this feature (golden comparison, REQUIREMENTS-codex-option.md A1).
- SE7. **Where things are kept, written down.** The README and `SECURITY.md` say where Launchpad keeps its settings
  on Windows (the install folder `%LOCALAPPDATA%\LaunchpadAI`, `profiles.json` for the profiles, `config.txt` for the
  defaults), that a profile's environment values are stored encrypted for the person's Windows account and decrypted
  only when an agent starts, and that the picker's preview hides them by default.
- SE8. **Every release can be checked.** Every published release carries `SHA256SUMS.txt` with the SHA-256 of each of
  its files, the signed Windows installer included, made after signing. The macOS package built on GitHub gets a
  GitHub build attestation that ties it to this repository's release workflow.
- SE9. **How to check, written down.** The README, `SECURITY.md` and every release's notes say how to check a
  download: the Windows installer's digital signature (publisher Noam Brand, from Windows' file properties or
  PowerShell's `Get-AuthenticodeSignature`), the SHA-256 against `SHA256SUMS.txt` (`Get-FileHash` on Windows,
  `shasum -a 256` on macOS), and the macOS package's attestation (`gh attestation verify ... --repo
  noambrand/Launchpad-CLI`). The macOS package is not signed by Apple, so these are the ways to check it.

## Interfaces (used by the installer, the launcher, the runners and the tests)

- `LaunchpadPicker.exe --protect-saved [folder]` encrypts the plain-text values in the files of SE1 in that folder
  (default: its own folder), prints nothing and exits 0. The installer runs it after copying the files (SE3); the
  picker does the same when it opens.
- `LaunchpadPicker.exe --env-read <file>` prints the `KEY=VAL` lines of an encrypted `kivun-env.txt` (UTF-8) for the
  launcher; a file in plain text is printed as it is. A value this account can't read prints the single line
  `:unreadable` instead (SE5).
- `LaunchpadPicker.exe --unprotect` reads one `dpapi:` value on standard input and prints its plain text (UTF-8); it
  exits with 2 and prints nothing when the value can't be read here (SE5).
- The picker's own reads and writes of `profiles.json`, `kivun-env.txt` and `launch\<id>\launch.json` go through the
  same encryption: a write stores the values encrypted (SE1), a read returns them as typed (SE4).
- In `launch.json` the `env` object is stored as one `dpapi:` value holding that object as JSON.

## Money and data consequences

- SE1 broken: an API key sits readable in a file any program running as the person can copy, and in every backup or
  sync of the folder; a leaked key is spent by someone else on the person's bill. The listing reviewers keep
  Launchpad out of their lists, which costs the project its largest source of new users.
- SE2 broken: a profile's other settings (model, folder, flags) are lost or damaged by the conversion.
- SE3 broken: people who saved a key before this version keep it in plain text without knowing.
- SE4 broken: a saved key stops reaching Claude Code, Codex, Copilot or Antigravity: sign-in errors at every launch.
- SE5 broken: a launch fails or stops silently after the person moved to a new PC or account.
- SE6 broken: every ordinary launch changes; the golden comparison fails.
- SE8, SE9 broken: a reviewer or user cannot tell the installer is the published one, so they don't install it.

## Out of scope

- macOS: the Mac launcher has no profile environment field, so nothing to encrypt there; signing the macOS package
  with an Apple Developer ID needs a paid Apple account (Noam's decision).
- Values once an agent runs: they are environment variables of that agent's process, as any environment variable
  the person sets.
- Windows Credential Manager entries: DPAPI is the encryption Windows uses for them; keeping the encrypted value inside
  the profile keeps renames, copies and deletes of profiles working with no second store to keep in step.

## Known misuse paths

- A person copies `profiles.json` to another PC: the encrypted values can't be read there (SE5); they type them again.
- A person edits `profiles.json` by hand and types a value in plain text: it works, and it is encrypted the next time
  the picker opens (SE3).
