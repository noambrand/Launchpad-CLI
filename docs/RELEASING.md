# Release Checklist

A release goes out in one fixed order: GitHub builds both installers from a version tag and keeps the release as
a draft, the Windows installer is signed on Noam's PC, and only then is the release published. Users never see
an unsigned installer.

## Required assets

| Asset | Built by | Notes |
|-------|----------|-------|
| `ClaudeCode_Launchpad_CLI_Setup.exe` | `release.yml`, job `build-windows` (`windows-latest`, NSIS) | Signed afterwards with the Certum certificate (step 4). The earlier name: copies up to 3.26.0 look for their update under it |
| `Launchpad_AI_CLI_Setup.exe` | `sign-and-release.cmd` (step 4) | The same signed file under the name people download |
| `ClaudeCode_Launchpad_CLI_Setup_mac.pkg` | `release.yml`, job `build-mac` (`macos-15-intel`, `pkgbuild --nopayload`) | Fixed name, so `/releases/latest/download/` links keep working |
| `launchpad-diagnostics.cmd` | copied from `source/` | The diagnostics tool as its own download |

The release job stops when any required installer or diagnostics asset is missing. The retired Hebrew demo is
archived in `archive/release-demos/` and is no longer attached to releases.

## Steps

1. **Merge the change.** One pull request per fix, merged when every check passes.
2. **Release commit on `main`.** Set the version in `ClaudeCode_Launchpad_CLI_Setup.nsi` in its three places
   (`PRODUCT_VERSION`, `VIProductVersion`, `FileVersion`) and rename `## [Unreleased]` in `docs/CHANGELOG.md` to
   `## [X.Y.Z] - YYYY-MM-DD`. Commit as `chore(release): X.Y.Z - <one line>`.
3. **Tag and push.**
   ```bash
   git tag vX.Y.Z
   git push origin main
   git push origin vX.Y.Z
   ```
   `release.yml` builds both installers and creates a **draft** release. Its notes come from that version's
   CHANGELOG section, followed by the commits since the last release.
4. **Sign and publish.** With SimplySign Desktop open and logged in, double-click `sign-and-release.cmd`. It
   downloads the installer from the newest draft, signs it, checks the signature, uploads the signed file over the
   unsigned one (`--clobber`) and as `Launchpad_AI_CLI_Setup.exe`, and publishes the release as the latest.
5. **Check the published file.**
   ```bash
   gh release download vX.Y.Z -p Launchpad_AI_CLI_Setup.exe -D <empty folder>
   signtool verify /pa <empty folder>\Launchpad_AI_CLI_Setup.exe
   ```
6. **Download counts.** Follow the `download-count` skill: run both repos' `update-download-badge.yml`, check that
   each README badge reads its own total, and set `#tb-downloads` in `website/web/index.html` and
   `website/web/index_he.html`. The website is deployed only after Noam says yes to that deploy.

## When GitHub cancels the Mac build

GitHub cancels a job that waits too long for a free machine: "The job was not acquired by Runner of type hosted
even after multiple attempts". Re-run only the failed jobs; the finished Windows build is kept:

```bash
gh run rerun <run id> --failed
```

Since 2026-12-02 the Mac jobs (`release.yml`, `build-and-test-mac.yml`, `test-mac.yml`, `build-mac.yml`) run on
GitHub's Intel Macs, `macos-15-intel`: that day the Apple-chip Macs (`macos-latest`) were too short of capacity and
one release waited over an hour. The `.pkg` holds only scripts, so it is the same on either machine. To go back,
put `macos-latest` in those four files.

## Manual fallback

Only when the release workflow cannot run at all.

```bash
# Windows installer, on Windows with NSIS
makensis ClaudeCode_Launchpad_CLI_Setup.nsi

# Mac installer, on a Mac (the same steps as the build-mac job)
chmod +x mac/scripts/postinstall
cp source/statusline.mjs mac/scripts/statusline.mjs
cp source/configure-statusline.js mac/scripts/configure-statusline.js
cp -R source/sounds mac/scripts/sounds
pkgbuild --nopayload --scripts mac/scripts --identifier com.claudecode.launchpad \
  --version vX.Y.Z --install-location / ClaudeCode_Launchpad_CLI_Setup_mac.pkg

# Upload to the draft release, then sign and publish as in step 4
gh release upload vX.Y.Z ClaudeCode_Launchpad_CLI_Setup.exe ClaudeCode_Launchpad_CLI_Setup_mac.pkg \
  source/launchpad-diagnostics.cmd --clobber
gh release view vX.Y.Z --json assets -q '.assets[].name'
```
