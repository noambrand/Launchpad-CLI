# Requirements: the window, the shortcuts and the installer say Launchpad AI (Windows)

*Feature files: `picker-app/Program.cs`, `picker-app/LaunchpadPicker.csproj`, `source/folder-picker.hta` and
`source/fix-wt-icon.hta` (and the generated `.html`), `ClaudeCode_Launchpad_CLI_Setup.nsi`. Tests: `UT_ProductName.js`.*

## Business intent

Noam, 2026-12-27: "the tab of the picker still does not say Launchpad AI and says it is claude". The product runs Claude Code,
Codex, GitHub Copilot and Antigravity; its own name is Launchpad AI (Noam, 2026-12-03). A window named after one of the agents
hides that.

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
  the terminal window "ClaudeCodeLaunchpad", the registry keys, the scheduled task folder, the installer's file name (the update
  check downloads it by that name), and the text the saved environment values are encrypted with (`EnvProtect.cs`).

## Money and data consequences

- PN6 broken in `EnvProtect.cs`: every saved API key becomes unreadable. PN6 broken in the file name: no one gets updates.
- PN3 broken: two icons on the desktop, one of them dead after an uninstall.

## Out of scope

- The Mac shortcut "ClaudeCode Launchpad CLI.command", the right-click entries ("Open with ClaudeCode CLI" opens Claude Code),
  and the website.
- A pin on the Start menu made before: Windows drops it when the entry is renamed; pinning again brings it back.

## Known misuse paths

- Reinstalling an older version after this one: it makes its own shortcuts under the old name beside the new ones.
