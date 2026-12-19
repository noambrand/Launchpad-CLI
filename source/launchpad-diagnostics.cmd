@echo off
REM UTF-8, matching claudecode-launchpad.bat: the report reads UTF-8 sidecar
REM files, so without this a Hebrew project path is reported as mojibake.
chcp 65001 >nul 2>&1
REM ============================================================
REM  ClaudeCode Launchpad CLI - Diagnostics & Problem Report
REM  Run it from the Start Menu ("Diagnostics & Problem Report")
REM  or just double-click this file. NO admin needed. NOTHING is
REM  sent anywhere automatically - this only creates a text file
REM  that YOU choose to email or attach. No PowerShell, no downloads.
REM ============================================================
setlocal enableextensions
set "KDIR=%LOCALAPPDATA%\LaunchpadAI"
if not exist "%KDIR%" mkdir "%KDIR%" 2>nul
set "RPT=%KDIR%\Launchpad-Report.txt"
set "WT_ALIAS=%LOCALAPPDATA%\Microsoft\WindowsApps\wt.exe"
set "CONTACT=launchpad@excel-armor.com"
set "ISSUES=https://github.com/noambrand/launchpad-cli/issues"

echo Collecting a diagnostic report, please wait...

> "%RPT%" echo ===== CLAUDECODE LAUNCHPAD CLI - PROBLEM REPORT =====
>>"%RPT%" echo.
>>"%RPT%" echo HOW TO SEND THIS REPORT (so we can help you):
>>"%RPT%" echo   1) Email this file to:  %CONTACT%
>>"%RPT%" echo      (a copy is on your Desktop, named Launchpad-Report.txt)
>>"%RPT%" echo   2) Or open an issue and attach it at:
>>"%RPT%" echo      %ISSUES%
>>"%RPT%" echo.
>>"%RPT%" echo Generated: %DATE% %TIME%
>>"%RPT%" echo.

>>"%RPT%" echo ===== [1] Launchpad + Windows version =====
set "LVER=unknown"
if exist "%KDIR%\VERSION" set /p LVER=<"%KDIR%\VERSION"
>>"%RPT%" echo Launchpad version: %LVER%
ver >>"%RPT%" 2>&1

>>"%RPT%" echo.
>>"%RPT%" echo ===== [2] Launcher files (a MISSING one usually means antivirus removed it) =====
REM The picker is LaunchpadPicker.exe + folder-picker.html since v3.0.0; the installer deletes
REM the old folder-picker.hta, so checking for it always reported MISSING.
call :checkfile "%KDIR%\LaunchpadPicker.exe"
call :checkfile "%KDIR%\folder-picker.html"
call :checkfile "%KDIR%\agent-helpers.js"
call :checkfile "%KDIR%\claudecode-launchpad.bat"
call :checkfile "%KDIR%\configure-codex.js"
call :checkfile "%KDIR%\configure-copilot.js"
call :checkfile "%KDIR%\copilot-sound.js"
call :checkfile "%KDIR%\configure-antigravity.js"
call :checkfile "%KDIR%\antigravity-hook.js"
call :checkfile "%KDIR%\antigravity-statusline.js"
call :checkfile "%KDIR%\antigravity-statusline.cmd"
call :checkfile "%KDIR%\statusline.mjs"
call :checkfile "%KDIR%\statusline-usage.cjs"
call :checkfile "%KDIR%\config.txt"
call :checkfile "%KDIR%\claude_icon.ico"

>>"%RPT%" echo.
>>"%RPT%" echo ===== [3] Claude Code (where + version) =====
where claude.cmd >>"%RPT%" 2>&1
where claude >>"%RPT%" 2>&1
cmd /c claude --version >>"%RPT%" 2>&1

>>"%RPT%" echo.
>>"%RPT%" echo ===== [3b] Codex (where + version, chosen agent, sound hooks) =====
REM Only file names, a version and yes/no answers: never the contents of Codex's settings, its
REM sign-in, or a launch folder (those can hold an API key).
where codex >>"%RPT%" 2>&1
where codex >nul 2>&1 && cmd /c codex --version >>"%RPT%" 2>&1
set "KAGENT="
if exist "%KDIR%\config.txt" for /f "usebackq tokens=1,* delims==" %%A in ("%KDIR%\config.txt") do if /i "%%A"=="AGENT" set "KAGENT=%%B"
if defined KAGENT (>>"%RPT%" echo AGENT in config.txt: %KAGENT%) else (>>"%RPT%" echo AGENT in config.txt: not set ^(Claude Code^))
set "CXHOME=%CODEX_HOME%"
if not defined CXHOME set "CXHOME=%USERPROFILE%\.codex"
call :checkfile "%CXHOME%\hooks.json"
if exist "%CXHOME%\hooks.json" (
    findstr /c:"/.claude/sounds/play.js" "%CXHOME%\hooks.json" >nul 2>&1 && (>>"%RPT%" echo Launchpad sound hooks in hooks.json: yes) || (>>"%RPT%" echo Launchpad sound hooks in hooks.json: no)
)
call :checkfile "%KDIR%\kivun-codex-path.txt"

>>"%RPT%" echo.
>>"%RPT%" echo ===== [3c] GitHub Copilot CLI (where + version, sound hooks, PowerShell 7) =====
REM As for Codex: only file names, a version and yes/no answers.
where copilot >>"%RPT%" 2>&1
where copilot >nul 2>&1 && cmd /c copilot --version >>"%RPT%" 2>&1
set "CPHOME=%COPILOT_HOME%"
if not defined CPHOME set "CPHOME=%USERPROFILE%\.copilot"
call :checkfile "%CPHOME%\hooks\launchpad-sounds.json"
call :checkfile "%KDIR%\kivun-copilot-path.txt"
where pwsh >nul 2>&1 && (>>"%RPT%" echo PowerShell 7 ^(pwsh^): yes) || (>>"%RPT%" echo PowerShell 7 ^(pwsh^): no ^(optional^))

>>"%RPT%" echo.
>>"%RPT%" echo ===== [3d] Google Antigravity CLI (where + version, Launchpad plugin, status line) =====
REM As for Codex and Copilot: only file names, a version and yes/no answers. Never the contents of
REM Antigravity's settings or its sign-in (the sign-in lives in Windows Credential Manager).
set "AGYEXE=%LOCALAPPDATA%\agy\bin\agy.exe"
call :checkfile "%KDIR%\kivun-antigravity-path.txt"
call :checkfile "%AGYEXE%"
where agy >>"%RPT%" 2>&1
if exist "%AGYEXE%" (
    "%AGYEXE%" --version >>"%RPT%" 2>&1 <nul
) else (
    where agy >nul 2>&1 && cmd /c agy --version >>"%RPT%" 2>&1 <nul
)
set "AGPLUG=%USERPROFILE%\.gemini\config\plugins\launchpad"
call :checkfile "%AGPLUG%\plugin.json"
call :checkfile "%AGPLUG%\hooks.json"
call :checkfile "%AGPLUG%\hook.cmd"
call :checkfile "%AGPLUG%\antigravity-hook.js"
call :checkfile "%KDIR%\antigravity-statusline.cmd"

>>"%RPT%" echo.
>>"%RPT%" echo ===== [4] Node.js (where + version) =====
where node.exe >>"%RPT%" 2>&1
cmd /c node --version >>"%RPT%" 2>&1

>>"%RPT%" echo.
>>"%RPT%" echo ===== [5] Windows Terminal + winget =====
where wt.exe >>"%RPT%" 2>&1
if exist "%WT_ALIAS%" (>>"%RPT%" echo wt.exe alias present: %WT_ALIAS%) else (>>"%RPT%" echo wt.exe alias NOT present)
where winget.exe >>"%RPT%" 2>&1

>>"%RPT%" echo.
>>"%RPT%" echo ===== [6] Git (optional) =====
where git.exe >>"%RPT%" 2>&1

>>"%RPT%" echo.
>>"%RPT%" echo ===== [7] Antivirus / security software running =====
tasklist 2>nul | findstr /i "mcafee mfe MsMpEng windefend avp avgnt egui avastsvc norton symantec" >>"%RPT%" 2>&1

>>"%RPT%" echo.
>>"%RPT%" echo ===== [8] Windows Defender quarantine =====
>>"%RPT%" echo If the app will not launch, antivirus may have removed a file. Check manually:
>>"%RPT%" echo   Start ^> Windows Security ^> Virus ^& threat protection ^> Protection history
>>"%RPT%" echo Best-effort quarantine list (may be empty or need admin):
"%ProgramFiles%\Windows Defender\MpCmdRun.exe" -Restore -ListAll >>"%RPT%" 2>&1

>>"%RPT%" echo.
>>"%RPT%" echo ===== [9] Install log =====
if not exist "%KDIR%\install-log.txt" >>"%RPT%" echo (no install-log.txt found yet)
if exist "%KDIR%\install-log.txt" type "%KDIR%\install-log.txt" >>"%RPT%" 2>&1

>>"%RPT%" echo.
>>"%RPT%" echo ===== [10] Node MSI log =====
if not exist "%KDIR%\node-msi.log" >>"%RPT%" echo (none - normal unless the Node MSI fallback ran)
if exist "%KDIR%\node-msi.log" type "%KDIR%\node-msi.log" >>"%RPT%" 2>&1

>>"%RPT%" echo.
>>"%RPT%" echo ===== [11] Install folder listing =====
dir "%KDIR%" >>"%RPT%" 2>&1

>>"%RPT%" echo.
>>"%RPT%" echo ===== end of report =====

REM Put a copy on the Desktop so it is easy to find and attach.
copy /y "%RPT%" "%USERPROFILE%\Desktop\Launchpad-Report.txt" >nul 2>&1

cls
echo ============================================================
echo   DIAGNOSTIC REPORT CREATED
echo ============================================================
echo.
echo   Saved to your Desktop:  Launchpad-Report.txt
echo   (also at: %RPT%)
echo.
echo   PLEASE SEND IT so we can help:
echo     - Email it to:      %CONTACT%
echo     - or attach it at:  %ISSUES%
echo.
echo   It is opening in Notepad now. Nothing was sent
echo   automatically - you choose what to do with the file.
echo ============================================================
echo.
start "" notepad "%RPT%"
pause
endlocal
goto :eof

:checkfile
if exist "%~1" (>>"%RPT%" echo [OK]      %~1) else (>>"%RPT%" echo [MISSING] %~1)
goto :eof
