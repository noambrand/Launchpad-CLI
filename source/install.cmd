@echo off
chcp 65001 >nul 2>&1
setlocal enabledelayedexpansion

REM ============================================
REM   ClaudeCode Launchpad CLI - Dependency Installer
REM   Uses only standard, trusted tooling:
REM     - winget (Microsoft-signed) as the primary installer for Node/Git/WT
REM     - curl.exe (built-in Windows 10 1803+) for Anthropic's official script
REM   Deliberately avoids "LOLBin" download tricks (certutil/bitsadmin) and
REM   script-driven elevation where a trusted installer can do the job, because
REM   those patterns trip antivirus heuristics and look suspicious to users.
REM ============================================

REM --- Version Pins (update these for new releases) ---
set "NODE_VERSION=22.15.0"
set "NODE_URL=https://nodejs.org/dist/v%NODE_VERSION%/node-v%NODE_VERSION%-x64.msi"
REM SHA-256 of node-v22.15.0-x64.msi, from https://nodejs.org/dist/v22.15.0/SHASUMS256.txt - update together with the version.
set "NODE_SHA256=499d4a47b9db6db47114a31ceab69c69a7265900a29a5da53746c00d13dbad88"
set "GIT_VERSION=2.49.0"
set "GIT_URL=https://github.com/git-for-windows/git/releases/download/v%GIT_VERSION%.windows.1/Git-%GIT_VERSION%-64-bit.exe"
REM SHA-256 of Git-2.49.0-64-bit.exe, from https://github.com/git-for-windows/git/releases/tag/v2.49.0.windows.1 - update together with the version.
set "GIT_SHA256=726056328967f242fe6e9afbfe7823903a928aff577dcf6f517f2fb6da6ce83c"
set "TEMP_DIR=%TEMP%\ClaudeCodeSetup"
set "EXIT_CODE=0"

REM --- Persistent logs (per-user, survive the run so a failed install leaves
REM     evidence on disk). KIVUN_LOG gets this script's own output; NODE_MSI_LOG
REM     gets msiexec's verbose log when the Node MSI fallback is used. ---
for %%D in ("%~dp0.") do set "KIVUN_DIR=%%~fD"
set "KIVUN_LOG=%KIVUN_DIR%\install-log.txt"
set "NODE_MSI_LOG=%KIVUN_DIR%\node-msi.log"
if not exist "%KIVUN_DIR%" mkdir "%KIVUN_DIR%" 2>nul

REM --- Robust curl config (ROOT-CAUSE FIX for the stalled Claude download).
REM     Windows' built-in curl uses the schannel TLS backend, which aborts large
REM     HTTPS downloads from CDNs (Cloudflare / HTTP-2) with
REM     "(56) schannel: server closed abruptly (missing close_notify)" or
REM     "(35) Send failure: Connection was reset" - schannel has no HTTP
REM     termination point for the stream and treats the missing TLS close as a
REM     possible truncation attack. Forcing HTTP/1.1 gives every response a
REM     Content-Length terminator (so curl never depends on close_notify), and
REM     the retries ride out transient resets.
REM
REM     We publish this through CURL_HOME, which curl reads a .curlrc from. That
REM     means not only OUR curl calls but ALSO Anthropic's bootstrap.cmd - which
REM     fetches the ~50 MB claude.exe with a bare `curl -fsSL` and has NO retry
REM     of its own - inherit the same resilience, because child processes
REM     inherit CURL_HOME. CURL_HOME is only set inside this script's process
REM     (setlocal), so the user's own curl is unaffected after install.
REM
REM     Certificate revocation: curl 7.70 and newer get ssl-revoke-best-effort,
REM     which checks revocation and goes on only when the revocation server
REM     can't be reached. Older curl doesn't know that option, so it gets
REM     ssl-no-revoke. -q keeps any existing .curlrc out of the version check.
set "CURL_REVOKE=ssl-no-revoke"
set "CURL_VER="
set "CURL_MAJOR=0"
set "CURL_MINOR=0"
for /f "tokens=1,2" %%A in ('curl.exe -q --version 2^>nul') do if not defined CURL_VER if /i "%%A"=="curl" set "CURL_VER=%%B"
if defined CURL_VER for /f "tokens=1,2 delims=." %%A in ("!CURL_VER!") do set /a "CURL_MAJOR=%%A, CURL_MINOR=%%B" >nul 2>&1
if !CURL_MAJOR! GTR 7 set "CURL_REVOKE=ssl-revoke-best-effort"
if !CURL_MAJOR! EQU 7 if !CURL_MINOR! GEQ 70 set "CURL_REVOKE=ssl-revoke-best-effort"
set "CURL_HOME=%KIVUN_DIR%"
> "%KIVUN_DIR%\.curlrc" (
    echo http1.1
    echo retry = 5
    echo retry-all-errors
    echo retry-delay = 2
    echo !CURL_REVOKE!
    echo connect-timeout = 30
)

REM --- Parse Arguments ---
set "DO_NODE=0"
set "DO_GIT=0"
set "DO_CLAUDE=0"
set "DO_WT=0"
set "DO_CODEX=0"
set "CODEX_NODE="
set "DO_COPILOT=0"
set "COPILOT_NODE="
set "DO_ANTIGRAVITY=0"
set "ANTIGRAVITY_NODE="

:parse_args
if "%~1"=="" goto :args_done
REM /codex [full path of node.exe] - the installer passes the Node it resolved (v3.3.0).
if /i "%~1"=="/codex" (
    set "DO_CODEX=1"
    set "NEXT_ARG=%~2"
    if defined NEXT_ARG if not "!NEXT_ARG:~0,1!"=="/" (
        set "CODEX_NODE=!NEXT_ARG!"
        shift
    )
)
REM /copilot [full path of node.exe], the same way (v3.4.0).
if /i "%~1"=="/copilot" (
    set "DO_COPILOT=1"
    set "NEXT_ARG=%~2"
    if defined NEXT_ARG if not "!NEXT_ARG:~0,1!"=="/" (
        set "COPILOT_NODE=!NEXT_ARG!"
        shift
    )
)
REM /antigravity [full path of node.exe], the same way (v3.5.0).
if /i "%~1"=="/antigravity" (
    set "DO_ANTIGRAVITY=1"
    set "NEXT_ARG=%~2"
    if defined NEXT_ARG if not "!NEXT_ARG:~0,1!"=="/" (
        set "ANTIGRAVITY_NODE=!NEXT_ARG!"
        shift
    )
)
if /i "%~1"=="/node"   set "DO_NODE=1"
if /i "%~1"=="/git"    set "DO_GIT=1"
if /i "%~1"=="/claude" set "DO_CLAUDE=1"
if /i "%~1"=="/wt"     set "DO_WT=1"
if /i "%~1"=="/all"    set "DO_NODE=1" & set "DO_GIT=1" & set "DO_CLAUDE=1" & set "DO_WT=1"
shift
goto :parse_args
:args_done

REM --- Check for curl.exe ---
set "USE_CURL=0"
where curl.exe >nul 2>&1 && set "USE_CURL=1"

REM --- Create temp directory ---
mkdir "%TEMP_DIR%" 2>nul

REM --- Header line in the persistent log ---
echo.>> "%KIVUN_LOG%"
echo ===== %DATE% %TIME% :: install.cmd %* =====>> "%KIVUN_LOG%"

REM --- Dispatch to subroutines. Each subroutine prints clean, user-facing
REM     milestones to the screen via :say while sending the noisy command
REM     output (winget spinners, msiexec, curl meters) only to the log, so the
REM     installer console never looks like a frozen black window. ---
if "!DO_NODE!"=="1" call :install_node
if not "!EXIT_CODE!"=="0" goto :cleanup
if "!DO_GIT!"=="1" call :install_git
if not "!EXIT_CODE!"=="0" goto :cleanup
if "!DO_CLAUDE!"=="1" call :install_claude
if not "!EXIT_CODE!"=="0" goto :cleanup
if "!DO_CODEX!"=="1" call :install_codex
if not "!EXIT_CODE!"=="0" goto :cleanup
if "!DO_COPILOT!"=="1" call :install_copilot
if not "!EXIT_CODE!"=="0" goto :cleanup
if "!DO_ANTIGRAVITY!"=="1" call :install_antigravity
if not "!EXIT_CODE!"=="0" goto :cleanup
if "!DO_WT!"=="1" call :install_wt

:cleanup
rmdir /s /q "%TEMP_DIR%" 2>nul
exit /b !EXIT_CODE!

REM ============================================
REM   SUBROUTINES
REM ============================================

REM --- :say "message" - echo to the screen AND append to the log, so the user
REM     sees progress live and the same line is preserved for diagnostics. The
REM     leading-redirect form avoids a trailing digit in the message being
REM     mistaken for a stream handle. ---
:say
echo %~1
>>"%KIVUN_LOG%" echo %~1
goto :eof

:install_node
where node.exe >nul 2>&1
if not errorlevel 1 (
    call :say "[Node.js] Already installed - skipping."
    goto :eof
)
REM Prefer winget: it is a Microsoft-signed, trusted installer that handles its
REM own elevation through a trusted process - no script-driven UAC, nothing that
REM looks like privilege-escalation malware to antivirus. The official MSI
REM (which needs our elevation helper) is only a fallback for PCs without winget.
where winget.exe >nul 2>&1
if not errorlevel 1 (
    call :say "[Node.js] Installing via winget (Microsoft-trusted), please wait..."
    cmd /c winget install OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements >> "%KIVUN_LOG%" 2>&1
    call :refresh_path
    where node.exe >nul 2>&1
    if not errorlevel 1 (
        call :say "[Node.js] Installed."
        goto :eof
    )
    call :say "[Node.js] winget did not complete; falling back to the official installer..."
)
if "!USE_CURL!"=="1" (
    call :say "[Node.js] Downloading the official installer v%NODE_VERSION% (~30 MB), please wait..."
    curl.exe -L -o "%TEMP_DIR%\node-setup.msi" "%NODE_URL%" >> "%KIVUN_LOG%" 2>&1
    if not errorlevel 1 (
        set "KV_FILE=%TEMP_DIR%\node-setup.msi"
        set "KV_SHA256=%NODE_SHA256%"
        call :check_sha256
        if errorlevel 1 (
            call :say "[Node.js] ERROR: the downloaded installer is not the file Node.js published, so it was deleted without running it."
            call :say "[Node.js] Check the internet connection and run this installer again, or install Node.js from https://nodejs.org/"
            set "EXIT_CODE=11"
            goto :eof
        )
        call :say "[Node.js] Installing - a Windows admin prompt will appear, please approve it..."
        REM Node's MSI is per-machine and needs admin. This installer runs
        REM per-user, so a plain "msiexec /qn" returns 1603 (Error 1925).
        REM install-node-elevated.js triggers a single UAC prompt for msiexec.
        cscript.exe //Nologo //B "%~dp0install-node-elevated.js" "%TEMP_DIR%\node-setup.msi" "%NODE_MSI_LOG%" >> "%KIVUN_LOG%" 2>&1
        set "MSI_RC=!errorlevel!"
        if not "!MSI_RC!"=="0" (
            call :say "[Node.js] ERROR: install failed (code !MSI_RC!). Log: %NODE_MSI_LOG%"
            if "!MSI_RC!"=="1223" call :say "[Node.js] You declined the administrator prompt. Node.js needs admin to install."
            set "EXIT_CODE=1"
            goto :eof
        )
        call :refresh_path
        call :say "[Node.js] Installed."
        goto :eof
    )
)
call :say "[Node.js] ERROR: could not install Node.js. Install manually from https://nodejs.org/"
set "EXIT_CODE=10"
goto :eof

:install_git
where git.exe >nul 2>&1
if not errorlevel 1 (
    call :say "[Git] Already installed - skipping."
    goto :eof
)
REM Prefer winget (Microsoft-signed, trusted) over downloading and running an
REM .exe from the internet ourselves.
where winget.exe >nul 2>&1
if not errorlevel 1 (
    call :say "[Git] Installing via winget (Microsoft-trusted), please wait..."
    cmd /c winget install Git.Git --accept-package-agreements --accept-source-agreements >> "%KIVUN_LOG%" 2>&1
    call :refresh_path
    where git.exe >nul 2>&1
    if not errorlevel 1 (
        call :say "[Git] Installed."
        goto :eof
    )
    call :say "[Git] winget did not complete; falling back to the official installer..."
)
if "!USE_CURL!"=="1" (
    call :say "[Git] Downloading the official installer v%GIT_VERSION% (~60 MB), please wait..."
    curl.exe -L -o "%TEMP_DIR%\git-setup.exe" "%GIT_URL%" >> "%KIVUN_LOG%" 2>&1
    if not errorlevel 1 (
        set "KV_FILE=%TEMP_DIR%\git-setup.exe"
        set "KV_SHA256=%GIT_SHA256%"
        call :check_sha256
        if errorlevel 1 (
            call :say "[Git] ERROR: the downloaded installer is not the file Git for Windows published, so it was deleted without running it."
            call :say "[Git] Check the internet connection and run this installer again, or install Git from https://git-scm.com/"
            set "EXIT_CODE=11"
            goto :eof
        )
        call :say "[Git] Installing silently, please wait..."
        "%TEMP_DIR%\git-setup.exe" /VERYSILENT /NORESTART /NOCANCEL /SP- /CLOSEAPPLICATIONS /RESTARTAPPLICATIONS /COMPONENTS="icons,ext\reg\shellhere,assoc,assoc_sh" >> "%KIVUN_LOG%" 2>&1
        if errorlevel 1 (
            call :say "[Git] ERROR: installer failed. See %KIVUN_LOG%"
            set "EXIT_CODE=2"
            goto :eof
        )
        call :refresh_path
        call :say "[Git] Installed."
        goto :eof
    )
)
call :say "[Git] ERROR: could not install Git. Install manually from https://git-scm.com/"
set "EXIT_CODE=10"
goto :eof

:install_claude
REM Anthropic's native installer puts claude.exe in %USERPROFILE%\.local\bin but
REM does NOT always add that folder to the user PATH - it prints "is not in your
REM PATH" and stops. Then `claude` fails in every terminal outside our launcher,
REM and the `where claude` check below misses the existing install, so every
REM re-run downloaded Claude again. Put the folder on the user PATH first.
if exist "%USERPROFILE%\.local\bin\claude.exe" call :ensure_claude_path
call :refresh_path
where claude.cmd >nul 2>&1
if not errorlevel 1 (
    call :say "[Claude Code] Already installed - skipping."
    goto :eof
)
where claude >nul 2>&1
if not errorlevel 1 (
    call :say "[Claude Code] Already installed - skipping."
    goto :eof
)
if "!USE_CURL!"=="0" (
    call :say "[Claude Code] ERROR: curl.exe is required and was not found."
    call :say "[Claude Code] Install manually from https://claude.ai/download"
    set "EXIT_CODE=3"
    goto :eof
)

REM Download Anthropic's official installer script with curl. curl carries our
REM robust .curlrc (http1.1 + retry), and so does the bootstrap it runs. We do
REM NOT fall back to certutil/bitsadmin: downloading via those is a known malware
REM technique that antivirus (e.g. McAfee) terminates as a "suspicious app" -
REM exactly the behaviour we want to avoid. If curl cannot reach claude.ai
REM (often AV web-protection blocking the domain), we say so plainly and point at
REM the manual installer.
set "CLAUDE_INSTALLER=%TEMP_DIR%\claude-install.cmd"
call :say "[Claude Code] Fetching the official installer from claude.ai..."
curl.exe -fsSL -o "%CLAUDE_INSTALLER%" "https://claude.ai/install.cmd" >> "%KIVUN_LOG%" 2>&1
if errorlevel 1 (
    call :say "[Claude Code] ERROR: could not reach claude.ai to download the installer."
    call :say "[Claude Code] If antivirus web protection is on (e.g. McAfee), allow claude.ai - or"
    call :say "[Claude Code] install manually from https://claude.ai/download"
    set "EXIT_CODE=3"
    goto :eof
)
if not exist "%CLAUDE_INSTALLER%" (
    call :say "[Claude Code] ERROR: installer did not download. Install manually from https://claude.ai/download"
    set "EXIT_CODE=3"
    goto :eof
)

REM Run it. This is the long part: Anthropic's bootstrap downloads the ~50 MB
REM native claude.exe. Its own curl inherits our robust .curlrc via CURL_HOME, so
REM the schannel reset that used to stall this is now retried / avoided. Tell the
REM user clearly that it takes a moment so a quiet pause never reads as a freeze.
REM
REM The `latest` argument is passed EXPLICITLY and on purpose. Anthropic ships two
REM release channels: `stable`, which can sit on the same build for weeks, and
REM `latest`, the current one. Whichever channel an install used is the channel
REM its auto-updater follows from then on, so landing on `stable` leaves the user
REM dozens of releases behind while the updater reports itself healthy. The
REM bootstrap happens to default to `latest` today, but that default is theirs to
REM change and ours to depend on, so we state it rather than inherit it.
call :say "[Claude Code] Downloading and installing Claude (~50 MB)."
call :say "[Claude Code] This can take a minute or two - please don't close this window..."
cmd /c "%CLAUDE_INSTALLER%" latest >> "%KIVUN_LOG%" 2>&1
if errorlevel 1 (
    call :say "[Claude Code] ERROR: installation failed. See %KIVUN_LOG%"
    call :say "[Claude Code] You can install manually from https://claude.ai/download"
    set "EXIT_CODE=3"
    goto :eof
)
if exist "%USERPROFILE%\.local\bin\claude.exe" call :ensure_claude_path
call :refresh_path
call :say "[Claude Code] Installed."
goto :eof

:install_codex
REM Codex (v3.3.0). Exit code 5 on failure (0-3 and 10 are taken, and the installer checks 4).
REM All Codex logic - finding an existing copy, the version checks, the pinned npm install and
REM its recovery - lives in configure-codex.js, where it is unit-tested. It prints its own
REM progress and appends it to %KIVUN_LOG%. It never starts an interactive Codex session.
call :refresh_path
if not defined CODEX_NODE for /f "delims=" %%N in ('where node.exe 2^>nul') do if not defined CODEX_NODE set "CODEX_NODE=%%N"
if not defined CODEX_NODE (
    call :say "[Codex] ERROR: Node.js was not found. Run this installer again so it can install Node.js first."
    set "EXIT_CODE=5"
    goto :eof
)
"!CODEX_NODE!" "%~dp0configure-codex.js" install-codex
if errorlevel 1 set "EXIT_CODE=5"
goto :eof

:install_copilot
REM GitHub Copilot CLI (v3.4.0). Exit code 6 on failure. As for Codex, all the logic lives in
REM configure-copilot.js, and it never starts an interactive Copilot session.
call :refresh_path
if not defined COPILOT_NODE for /f "delims=" %%N in ('where node.exe 2^>nul') do if not defined COPILOT_NODE set "COPILOT_NODE=%%N"
if not defined COPILOT_NODE (
    call :say "[Copilot] ERROR: Node.js was not found. Run this installer again so it can install Node.js first."
    set "EXIT_CODE=6"
    goto :eof
)
"!COPILOT_NODE!" "%~dp0configure-copilot.js" install-copilot
if errorlevel 1 set "EXIT_CODE=6"
goto :eof

:install_antigravity
REM Google Antigravity CLI (v3.5.0). Exit code 7 on failure. configure-antigravity.js updates a copy
REM that is already there, or fetches Google's own install.cmd and runs it; either way it then finds
REM and checks agy.exe itself (Google's script exits 0 even when it fails). agy.exe needs no Node.js,
REM but that helper does. It never starts an interactive Antigravity session.
call :refresh_path
if not defined ANTIGRAVITY_NODE for /f "delims=" %%N in ('where node.exe 2^>nul') do if not defined ANTIGRAVITY_NODE set "ANTIGRAVITY_NODE=%%N"
if not defined ANTIGRAVITY_NODE (
    call :say "[Antigravity] ERROR: Node.js was not found. Run this installer again so it can install Node.js first."
    set "EXIT_CODE=7"
    goto :eof
)
"!ANTIGRAVITY_NODE!" "%~dp0configure-antigravity.js" install-antigravity
if errorlevel 1 set "EXIT_CODE=7"
goto :eof

REM --- :check_sha256 - errorlevel 0 when the file KV_FILE has the SHA-256 KV_SHA256.
REM     Otherwise the file is deleted and errorlevel is 1; the caller then exits
REM     with code 11, which the installer reports. The path and the hash reach
REM     PowerShell as environment variables, never inside its quoted command, so
REM     no character in a folder or user name can change that command. ---
:check_sha256
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -Command "$h = (Get-FileHash -Algorithm SHA256 -LiteralPath $env:KV_FILE).Hash; if ($h -and $env:KV_SHA256 -and ($h -eq $env:KV_SHA256)) { exit 0 }; Write-Output ('SHA-256 of ' + $env:KV_FILE + ' is ' + $h + ', expected ' + $env:KV_SHA256); exit 1" >> "%KIVUN_LOG%" 2>&1
if not errorlevel 1 goto :eof
del /f /q "!KV_FILE!" >nul 2>&1
exit /b 1

:ensure_claude_path
REM Append %USERPROFILE%\.local\bin to HKCU\Environment\Path when it is missing.
REM PowerShell, not setx: setx truncates PATH at 1024 chars and flattens it to
REM REG_SZ. This reads the raw (unexpanded) value and writes it back as
REM REG_EXPAND_SZ, so entries like %%USERPROFILE%%\... keep working. The NSIS
REM side broadcasts WM_SETTINGCHANGE afterwards so new terminals see it.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$d = Join-Path $env:USERPROFILE '.local\bin'; $k = [Microsoft.Win32.Registry]::CurrentUser.CreateSubKey('Environment'); $p = [string]$k.GetValue('Path', '', [Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames); $have = @($p -split ';' | Where-Object { $_ -and ([Environment]::ExpandEnvironmentVariables($_).TrimEnd('\') -ieq $d) }); if ($have.Count -eq 0) { $new = if ($p.Trim(';')) { $p.TrimEnd(';') + ';' + $d } else { $d }; $k.SetValue('Path', $new, [Microsoft.Win32.RegistryValueKind]::ExpandString); Write-Output ('[Claude Code] Added ' + $d + ' to the user PATH.') } else { Write-Output '[Claude Code] .local\bin already on the user PATH.' }" >> "%KIVUN_LOG%" 2>&1
goto :eof

:install_wt
REM Detect Windows Terminal robustly. `where wt.exe` MISSES it when the
REM App-Execution-Alias dir (%LOCALAPPDATA%\Microsoft\WindowsApps) is not on
REM this process's PATH - which happens when we are launched from the NSIS
REM installer. On a PC that ALREADY had WT that made us fall through to a
REM winget call that HUNG the whole installer. So also check the alias file.
where wt.exe >nul 2>&1 && goto :wt_present
if exist "%LOCALAPPDATA%\Microsoft\WindowsApps\wt.exe" goto :wt_present
goto :wt_install
:wt_present
call :say "[Windows Terminal] Already installed - skipping."
goto :eof
:wt_install
REM WT is an MSIX/Store package - winget is the only automated method. It is
REM OPTIONAL: the launcher falls back to a plain console window when wt.exe is
REM absent, so we NEVER fail the whole install over WT (and never hang on it).
where winget.exe >nul 2>&1
if errorlevel 1 (
    call :say "[Windows Terminal] Not found; winget unavailable. Optional - get it from the Microsoft Store for the nicer terminal."
    goto :eof
)
call :say "[Windows Terminal] Installing via winget (Microsoft-trusted), please wait..."
REM --disable-interactivity stops winget from ever waiting on a prompt (the hang).
cmd /c winget install --id Microsoft.WindowsTerminal -e --disable-interactivity --accept-package-agreements --accept-source-agreements >> "%KIVUN_LOG%" 2>&1
if errorlevel 1 (
    call :say "[Windows Terminal] Could not auto-install (optional) - get it from the Microsoft Store if you want it."
) else (
    call :say "[Windows Terminal] Installed."
)
goto :eof

REM ============================================
REM   Refresh PATH from registry (picks up
REM   changes made by MSI/EXE installers)
REM ============================================
:refresh_path
REM APPEND the registry Path values to the EXISTING PATH rather than replacing
REM it. The registry system Path is a REG_EXPAND_SZ, and "reg query" returns it
REM UNEXPANDED (literal %SystemRoot%\system32 ...). Replacing PATH with that
REM dropped C:\Windows\System32 off the search path, so curl.exe / where.exe
REM stopped working after the first refresh. Keeping the current PATH first
REM preserves System32; the appended registry entries bring in newly-installed
REM dirs (e.g. C:\Program Files\nodejs, stored literally so it resolves fine).
set "SYS_PATH="
set "USR_PATH="
for /f "tokens=2*" %%A in ('reg query "HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment" /v Path 2^>nul') do set "SYS_PATH=%%B"
for /f "tokens=2*" %%A in ('reg query "HKCU\Environment" /v Path 2^>nul') do set "USR_PATH=%%B"
if defined SYS_PATH set "PATH=!PATH!;!SYS_PATH!"
if defined USR_PATH set "PATH=!PATH!;!USR_PATH!"
goto :eof
