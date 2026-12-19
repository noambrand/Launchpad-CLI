# Build macOS .pkg Installer

Every release builds the macOS installer on GitHub: `release.yml`, job `build-mac`, on every `v*` tag, on
GitHub's Intel Macs (`macos-15-intel`). `build-mac.yml` runs the same build by hand (Actions, Build macOS
Installer, Run workflow). Build on your own Mac only to try a change in `mac/scripts/postinstall` before a
release; the steps below are the same as the `build-mac` job.

## Prerequisites

- macOS computer
- Xcode Command Line Tools installed
- Git repository cloned

## Build Steps

Run these commands on a Mac:

```bash
# 1. Go to the repository
cd /path/to/Launchpad-CLI

# 2. Copy the shared files into mac/scripts/
cp source/statusline.mjs mac/scripts/statusline.mjs
cp source/statusline-usage.cjs mac/scripts/statusline-usage.cjs
cp source/configure-statusline.js mac/scripts/configure-statusline.js
cp -R source/sounds mac/scripts/sounds

# 3. Make postinstall executable
chmod +x mac/scripts/postinstall

# 4. Build the .pkg (scripts only, no payload)
pkgbuild \
  --nopayload \
  --scripts mac/scripts \
  --identifier com.claudecode.launchpad \
  --version vX.Y.Z \
  --install-location / \
  ClaudeCode_Launchpad_CLI_Setup_mac.pkg

# 5. Check the package was created
ls -lh ClaudeCode_Launchpad_CLI_Setup_mac.pkg

# About 12 MB: the sounds in mac/scripts/sounds make up most of it
```

## Upload to GitHub Release

The release workflow uploads the .pkg to the draft release by itself. Upload by hand only to replace it:

```bash
gh release upload vX.Y.Z \
  ClaudeCode_Launchpad_CLI_Setup_mac.pkg \
  --clobber
```

## What Changed in v2.4.0

The updated `mac/scripts/postinstall` now includes:

1. **Configuration file creation** (`~/Library/Application Support/ClaudeCode-Launchpad/config.txt`)
2. **Enhanced desktop shortcut** with folder picker dialog
3. **Finder Quick Action** for right-click context menu
4. **Native installer migration** (npm → `curl https://claude.ai/install.sh`)

## Testing the .pkg

After building:

```bash
# Install on your Mac
open ClaudeCode_Launchpad_CLI_Setup_mac.pkg

# Enter password when prompted

# Test the features:
# 1. Double-click desktop shortcut → folder picker should appear
# 2. Right-click any folder in Finder → Services → "Open with ClaudeCode Launchpad"
# 3. Check config file exists:
cat ~/Library/Application\ Support/ClaudeCode-Launchpad/config.txt

# 4. Test language config:
nano ~/Library/Application\ Support/ClaudeCode-Launchpad/config.txt
# Change RESPONSE_LANGUAGE=hebrew
# Launch via desktop shortcut → Claude should respond in Hebrew
```

## Troubleshooting

**pkgbuild: error: Cannot modify file permissions**
- Run with sudo: `sudo pkgbuild ...`

**postinstall script not executing**
- Check it's executable: `chmod +x mac/scripts/postinstall`
- Check it has Unix line endings: `dos2unix mac/scripts/postinstall` (if needed)

**Right-click menu doesn't appear**
- Log out and log back in
- Or run: `killall Finder && /System/Library/CoreServices/pbs -flush`

## GitHub's Mac machines

The Mac jobs (`release.yml`, `build-and-test-mac.yml`, `test-mac.yml`, `build-mac.yml`) run on GitHub's Intel
Macs, `macos-15-intel`. On 2026-12-02 the Apple-chip Macs (`macos-latest`) were too short of capacity and GitHub
cancelled the release's Mac job three times ("The job was not acquired by Runner of type hosted even after
multiple attempts"). The `.pkg` holds only scripts, so it is the same on either machine. When a Mac job is
cancelled that way, re-run only the failed jobs: `gh run rerun <run id> --failed` (see `docs/RELEASING.md`).
