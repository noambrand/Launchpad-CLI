# Requirements: the window, the shortcuts and the installer say Launchpad AI (Windows)

*Feature files: `picker-app/Program.cs`, `picker-app/LaunchpadPicker.csproj`, `source/folder-picker.hta` and
`source/fix-wt-icon.hta` (and the generated `.html`), `ClaudeCode_Launchpad_CLI_Setup.nsi`, `sign-and-release.cmd`, the guides.
Tests: `UT_ProductName.js`, `UT_InstallerFileName.js`, `UT_Installer_SavedName.js`.*

## Business intent

Noam, 2026-12-27: "the tab of the picker still does not say Launchpad AI and says it is claude". The product runs Claude Code,
Codex, GitHub Copilot and Antigravity; its own name is Launchpad AI (Noam, 2026-12-03). A window named after one of the agents
hides that.

Noam, 2026-12-29, about the file people download: "the exe should have been named Launchpad_AI_CLI_Setup.exe". Copies already
installed look for their update under the old file name only, and links to it are on the website, in posts and in guides, so the
old name has to keep working.

## Invariants

- PN1. Every window of Launchpad has "Launchpad AI" in its title: the picker is titled just "Launchpad AI"; the icon fixer
  and the message boxes name it too. The program file describes itself as "Launchpad AI" (Windows shows that in the taskbar
  menu and in Task Manager).
- PN2. The installer, the uninstaller, Windows' list of apps and the titles of the GitHub releases say "Launchpad AI", without
  "CLI" (Noam, 2026-12-27: "Launchpad AI (CLI) or Launchpad AI CLI ?", "what is best?": one name everywhere, in plain words).
- PN3. The desktop icon, the Start menu folder and entry, and the Send to entry are named "Launchpad AI". An update renames
  the ones an earlier version made, so there is one of each afterwards and the desktop icon keeps its place.
- PN4. A taskbar pin made before keeps working. It keeps its old label until the person pins again: Windows gives a program no
  way to rename a pin.
- PN5. Uninstalling removes the shortcuts under both names.
- PN6. Names that programs use to find each other stay as they are: the Windows Terminal profile "ClaudeCode Launchpad CLI",
  the terminal window "ClaudeCodeLaunchpad", the registry keys, the scheduled task folder, the installer's earlier file
  name `ClaudeCode_Launchpad_CLI_Setup.exe` (copies up to 3.26.0 look for their update under that name only), and the text the saved environment values are encrypted with (`EnvProtect.cs`).
- PN7. **The file people download is `Launchpad_AI_CLI_Setup.exe`.** Every published release carries the signed Windows
  installer under that name. The README in every language, `QUICK_START.md`, `TROUBLESHOOTING.md`, `SECURITY.md`,
  `START_HERE.txt` and the release text name it and link to it, and to no other name for the Windows installer; the release
  text says in one line what the file with the earlier name is.
- PN8. **The earlier name stays.** The same release also carries the identical signed file as
  `ClaudeCode_Launchpad_CLI_Setup.exe`, for PN6 and for older links. Both are made from one signed file, and both are in
  `SHA256SUMS.txt`. A release is never published with only one of them.
- PN9. **The update check** offers `Launchpad_AI_CLI_Setup.exe`; when a release has no such file, the one with the earlier
  name; when it has neither, the release page.

- PN10. **An update shows the new name in the taskbar menu.** Windows saves the name it once read from a program file, per file
  path, and keeps showing it after the file changed. An install removes the name (and company) Windows saved for Launchpad's
  own program file, so Windows reads the current one; the saved names of other programs stay. (Noam, 2026-12-29: "in the icon in
  taskbar the old name of the program was not updated": it still read "ClaudeCode Launchpad CLI Folder Picker".)

## Money and data consequences

- PN6 broken in `EnvProtect.cs`: every saved API key becomes unreadable. PN6 or PN8
  broken in the file name: no one who has Launchpad today gets a direct update, and the website's download buttons stop working.
- PN3 broken: two icons on the desktop, one of them dead after an uninstall.

## Out of scope

- The Mac package's file name (`ClaudeCode_Launchpad_CLI_Setup_mac.pkg`) and the name of the installer's source file (`.nsi`).
- The Mac shortcut "ClaudeCode Launchpad CLI.command", the right-click entries ("Open with ClaudeCode CLI" opens Claude Code),
  and the website.
- A pin on the Start menu made before: Windows drops it when the entry is renamed; pinning again brings it back.

## Known misuse paths

- Reinstalling an older version after this one: it makes its own shortcuts under the old name beside the new ones.
