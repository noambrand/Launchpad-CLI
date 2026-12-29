@echo off
setlocal enabledelayedexpansion
REM Programs named without a path (chcp, node, claude, cmd, where...) come from PATH only, never
REM from the current folder, which is the project folder here. cmd and every program started
REM below (they inherit it) honor this variable. It is set before the first program the script
REM starts. The normal prompt left after an agent exits clears it again, once its doskey macro is
REM set (cmd /k below), so that prompt behaves like any other.
set "NoDefaultCurrentDirectoryInExePath=1"
chcp 65001 >nul 2>&1

REM ========================================
REM   ClaudeCode Launchpad CLI v2.1 - Launcher
REM   Runs Claude Code natively on Windows
REM   ANSI color fix: applies #C8E6FF background
REM   regardless of WT profile state
REM ========================================

REM --- Ensure Claude Code's native install dir is on PATH ---
REM Claude's native installer puts claude.exe in %USERPROFILE%\.local\bin and
REM warns it "is not in your PATH" right after install. It does not always add it
REM to the persistent user PATH (install.cmd now does), and even when it is added,
REM Explorer-spawned processes (this shortcut, and the Windows Terminal tab we
REM start below) can keep the OLD PATH until the user logs out/in.
REM Without this, the launcher's "where claude" check below would falsely report
REM Claude as missing immediately after a fresh install. Runs in both phases
REM (the WT relaunch re-enters the top of this script before :run_claude).
if exist "%USERPROFILE%\.local\bin\claude.exe" set "PATH=%PATH%;%USERPROFILE%\.local\bin"

REM --- Ensure Node is on PATH too (same stale-PATH problem as Claude above) ---
REM On a fresh PC the installer just added Node, but Explorer-spawned processes
REM keep the OLD PATH until the user logs out/in — so `where node` here would
REM MISS it. That silently skipped the tab de-dupe (-> duplicate tabs) and broke
REM the statusline command Claude runs (`node "...statusline.mjs"` inherits THIS
REM PATH), so the statusline stayed blank until a re-login. Add Node's real dir
REM (winget + official MSI both install to Program Files\nodejs). v2.9.3.
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%PATH%;%ProgramFiles%\nodejs"
if defined ProgramW6432 if exist "%ProgramW6432%\nodejs\node.exe" set "PATH=%PATH%;%ProgramW6432%\nodejs"
if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "PATH=%PATH%;%LOCALAPPDATA%\Programs\nodejs"

REM --- Phase 2: inside terminal, apply colors and run Claude ---
if "%~1"=="--run" goto :run_claude
REM --- Claude in the tab of a Codex conversation it carries on (:codex_to_claude below) ---
if "%~1"=="--run-here" goto :run_claude
REM --- Phase 2 for Codex (v3.3.0): the only argument after it is the launch id ---
if "%~1"=="--run-codex" goto :run_codex
REM --- Phase 2 for Copilot (v3.4.0), the same way ---
if "%~1"=="--run-copilot" goto :run_copilot
REM --- Phase 2 for Antigravity, the same way ---
if "%~1"=="--run-antigravity" goto :run_antigravity

title ClaudeCode Launchpad CLI

REM --- Read configuration ---
set "RESPONSE_LANGUAGE=english"
set "TERMINAL_COLOR=kivun"
set "CLAUDE_FLAGS="
set "STARTUP_CMD="
set "AUTO_CONTINUE=false"
set "WAITING_ORDER=true"
set "SCRIPT_DIR=%~dp0"

if exist "!SCRIPT_DIR!config.txt" (
    for /f "usebackq tokens=1,* delims==" %%A in ("!SCRIPT_DIR!config.txt") do (
        set "LINE=%%A"
        if not "!LINE:~0,1!"=="#" (
            if "%%A"=="RESPONSE_LANGUAGE" set "RESPONSE_LANGUAGE=%%B"
            if "%%A"=="TERMINAL_COLOR" set "TERMINAL_COLOR=%%B"
            if "%%A"=="CLAUDE_FLAGS" set "CLAUDE_FLAGS=%%B"
            if "%%A"=="STARTUP_CMD" set "STARTUP_CMD=%%B"
            if "%%A"=="AUTO_CONTINUE" set "AUTO_CONTINUE=%%B"
            if "%%A"=="WAITING_ORDER" set "WAITING_ORDER=%%B"
        )
    )
)

REM --- Which agent (v3.3.0) ----------------------------------------------
REM LAUNCH <id> is a Codex picker launch, LAUNCH-COPILOT <id> a Copilot one, LAUNCH-ANTIGRAVITY <id> an
REM Antigravity one. READFILE is a Claude
REM picker launch, whatever AGENT says. OPEN-CODEX, OPEN-COPILOT, OPEN-ANTIGRAVITY and OPEN-CLAUDE are the right-click
REM entries: each names its agent, whatever AGENT says, and the folder comes next (shift /1 leaves
REM the path of this script alone). Every other launch (Send To, a folder alone) follows AGENT in
REM config.txt; missing or unknown means Claude. Nothing set here reaches Claude's environment.
if /i "%~1"=="LAUNCH" goto :codex_phase1
if /i "%~1"=="LAUNCH-COPILOT" goto :copilot_phase1
if /i "%~1"=="LAUNCH-ANTIGRAVITY" goto :antigravity_phase1
if /i "%~1"=="READFILE" goto :agent_done
if /i "%~1"=="OPEN-CODEX" (
    shift /1
    goto :codex_phase1
)
if /i "%~1"=="OPEN-COPILOT" (
    shift /1
    goto :copilot_phase1
)
if /i "%~1"=="OPEN-ANTIGRAVITY" (
    shift /1
    goto :antigravity_phase1
)
if /i "%~1"=="OPEN-CLAUDE" (
    shift /1
    goto :agent_done
)
call :read_agent
if "!KV_AGENT!"=="?" goto :config_empty
if /i "!KV_AGENT!"=="codex" (
    set "KV_AGENT="
    goto :codex_phase1
)
if /i "!KV_AGENT!"=="copilot" (
    set "KV_AGENT="
    goto :copilot_phase1
)
if /i "!KV_AGENT!"=="antigravity" (
    set "KV_AGENT="
    goto :antigravity_phase1
)
set "KV_AGENT="
:agent_done

REM --- Determine work directory ---
REM Read with delayed expansion OFF: with it on, a "!" in the folder name (from the argument or from
REM the picker's file) is dropped, and the launch would miss the folder. Once the name is in
REM WORK_DIR, !WORK_DIR! reads it safely. The inner setlocal scopes stay open to the end of the
REM script, so the values set here stay visible below.
setlocal disabledelayedexpansion
set "WORK_DIR=%USERPROFILE%"

if "%~1"=="" goto :work_dir_read
if /i "%~1"=="READFILE" (
    set "PATHFILE=%~dp0kivun-workdir.txt"
    if exist "%~dp0kivun-workdir.txt" (
        for /f "usebackq delims=" %%P in ("%~dp0kivun-workdir.txt") do set "WORK_DIR=%%P"
    )
    goto :work_dir_read
)

if exist "%~1" (
    set "WORK_DIR=%~1"
)

:work_dir_read
setlocal enabledelayedexpansion
:work_dir_done

REM --- Normalise WORK_DIR: never let it end in a backslash --------------
REM A trailing backslash inside a quoted argument ESCAPES the closing quote.
REM `-d "Y:\"` reaches wt.exe as one mangled argument (`Y:" -- <bat> --run`),
REM everything after it is swallowed, and Windows Terminal reports the path
REM cannot be found, so Claude never starts. It bites whenever the picked
REM folder is a drive root (the browse dialog returns `Y:\`) or the user typed
REM a path ending in `\`. Measured: with the trailing slash a child process
REM received 1 argument instead of 3; without it, all 3 arrive intact.
REM A bare drive letter (`Y:`) is not a directory either, so restore it as
REM `Y:\.` — same folder, and it does not end in a backslash.
if defined WORK_DIR (
    if "!WORK_DIR:~-1!"=="\" set "WORK_DIR=!WORK_DIR:~0,-1!"
    if "!WORK_DIR:~-1!"==":" set "WORK_DIR=!WORK_DIR!\."
)

REM --- Last line of defence: never hand an unreachable folder to wt.exe --
REM If the folder cannot be reached for ANY reason we have not thought of,
REM Windows Terminal answers with a bare "error 0x80070002 ... cannot find the
REM file specified" and the tab dies before Claude runs - a dead end, because
REM the user cannot tell WHAT was not found. Say it plainly instead and name
REM the path.
REM
REM NEVER silently continue in a different folder. Opening Claude somewhere the
REM user did not choose is worse than not opening it: they would start working,
REM and only later notice their project was never loaded. So this stops, and
REM the user relaunches once the folder is reachable.
REM
REM Phase 1 runs HIDDEN (the picker starts it with windowStyle=0), so an `echo`
REM here would be invisible. The message is shown in a terminal tab - the same
REM place the cryptic error appeared - and Claude is never started.
REM folder-not-found.js prints the message there. The folder reaches it as an argument (";" escaped
REM for Windows Terminal, see the tab launch below), never inside a command line, so every character of
REM the folder's name is printed as it is.
if defined WORK_DIR (
    if not exist "!WORK_DIR!" (
        where wt.exe >nul 2>&1
        if errorlevel 1 (
            echo.
            echo   This folder could not be opened:  !WORK_DIR!
            echo   If it is on a network drive, connect that drive and try again.
            echo.
            pause
        ) else (
            start "" wt.exe -w "ClaudeCodeLaunchpad" new-tab --title "Folder not found" -p "ClaudeCode Launchpad CLI" -d "%USERPROFILE%" -- cscript.exe //nologo //U "!SCRIPT_DIR!folder-not-found.js" "!WORK_DIR:;=\;!"
        )
        exit /b 1
    )
)

REM --- One-shot resume flag hygiene -------------------------------------
REM The folder picker writes the conversation choice (--continue / --resume)
REM to kivun-claude-flags.txt, which :run_claude applies to THIS launch then
REM deletes. Only a picker launch (arg READFILE) may carry it. On a right-click
REM "Open with..." or direct launch, clear any stale file left by a picker run
REM that never reached :run_claude, so it can't leak in and crash a no-history
REM folder with "No conversation found to continue".
if /i not "%~1"=="READFILE" del "%~dp0kivun-claude-flags.txt" >nul 2>&1

REM --- Tab title = the project folder name, so multiple tabs are
REM     distinguishable. The WT profile sets suppressApplicationTitle:true,
REM     so Claude can't overwrite this with its own "Claude Code" title.
REM     The title Windows Terminal gets is the name between two invisible
REM     U+200B characters (in the lines below that use "​!WT_TAB!​"):
REM     the tab looks the same, and auto-continue.js, which finds the window
REM     by its title, matches this window only, never another window whose
REM     title starts or ends with the folder name (File Explorer's does).
REM     dedupe-launch-tab.js gets the same title, as Windows Terminal saves it.
set "WT_TAB=!WORK_DIR!"
if "!WT_TAB:~-1!"=="\" set "WT_TAB=!WT_TAB:~0,-1!"
REM The last part of the path, taken with delayed expansion off so a "!" in it stays.
setlocal disabledelayedexpansion
for %%I in ("%WT_TAB%") do set "WT_TAB=%%~nxI"
setlocal enabledelayedexpansion
if not defined WT_TAB set "WT_TAB=ClaudeCode Launchpad CLI"

REM --- Verify Claude Code is installed ---
set "CLAUDE_FOUND=0"
where claude.cmd >nul 2>&1 && set "CLAUDE_FOUND=1"
if "!CLAUDE_FOUND!"=="0" (
    where claude >nul 2>&1 && set "CLAUDE_FOUND=1"
)
if "!CLAUDE_FOUND!"=="0" (
    echo.
    echo ========================================
    echo   ERROR: Claude Code not found
    echo ========================================
    echo.
    echo Claude Code is not installed or not in PATH.
    echo.
    echo Re-run the ClaudeCode Launchpad CLI installer, or install
    echo Claude Code manually from:
    echo   https://claude.ai/download
    echo.
    echo If you just installed it, log out and back in once so the
    echo new PATH entry takes effect, then try again.
    echo.
    pause
    exit /b 1
)

REM --- Auto-continue watcher (opt-in; AUTO_CONTINUE=true) ---
REM After the 5-hour usage limit resets, this detached watcher focuses the
REM Launchpad tab and types "continue" once so idle work resumes unattended.
REM Spawned here (before the WT tab opens) so it outlives this launcher process;
REM it polls for the window, so starting a moment early is fine. It reads the
REM state file the statusline persists, keyed by the WORKING FOLDER passed below
REM (auto-continue.js derives the state-file name the same way statusline.mjs
REM does, since cmd can't compute that hash). See auto-continue.js for caveats.
REM arg#1 = the per-tab title (folder name) = the real WT window title the watcher
REM AppActivates; arg#2 = the working folder (used to derive the state-file name).
if /i "!AUTO_CONTINUE!"=="true" (
    where wscript >nul 2>&1 && start "" /b wscript.exe //nologo "!SCRIPT_DIR!auto-continue.js" "​!WT_TAB!​" "!WORK_DIR!"
)

REM --- Sync the terminal color from config.txt into the Windows Terminal
REM     fragment + settings.json BEFORE we open the window, so the chosen
REM     TERMINAL_COLOR (kivun / dark / black / white / default / #hex) is live
REM     for this launch. Best-effort: a missing Node or Windows Terminal must
REM     never block the launch (hence the &&, and stderr/stdout swallowed).
where node >nul 2>&1 && node "!SCRIPT_DIR!apply-terminal-color.js" >nul 2>&1

REM --- De-duplicate against Windows Terminal's "reopen tabs on startup" ---
REM     If WT is set to restore tabs, a cold start would reopen THIS project's
REM     saved Launchpad tab AND we would add another below -> two tabs, same
REM     name. This prunes only this project's tab from WT's saved layout so
REM     restore brings back everything else and we supply this one exactly once.
REM     Best-effort and must never block the launch (hence && + swallowed output).
where node >nul 2>&1 && node "!SCRIPT_DIR!dedupe-launch-tab.js" "​!WT_TAB!​" "!WORK_DIR!" >nul 2>&1

REM --- Try Windows Terminal first ---
where wt.exe >nul 2>&1
if errorlevel 1 goto :fallback_cmd

REM Launch WT calling self with --run (colors applied inside terminal).
REM -w "ClaudeCodeLaunchpad" targets a named Windows Terminal window: the
REM first launch creates it, and every later launch adds a NEW TAB to that
REM same window instead of opening a separate window — so you can work on
REM several projects side by side. --maximized only applies when the window
REM is first created; it's ignored when a tab is added to an existing window.
REM The tabs that wait for you show a dot and the hour they started waiting (docs/REQUIREMENTS-waiting-order.md,
REM WO6, WO8, WO9): the Claude tab lets its programs set its name (--useApplicationTitle), so waiting-order.js can
REM show "(dot) 13:05 name" in it. Off with WAITING_ORDER=false; without waiting-order.js the tab opens as before.
set "WO_TAB="
if /i not "!WAITING_ORDER!"=="false" if exist "!SCRIPT_DIR!waiting-order.js" set "WO_TAB= --useApplicationTitle"
set "WAITING_ORDER="
REM Windows Terminal reads a ";" anywhere in its arguments as the start of another command, even
REM inside quotes, and "\;" as a plain ";" (checked on Windows Terminal: tab title, -d folder and
REM the arguments after "--"). ";" is legal in a folder name, so the title and the folder are
REM passed escaped, inline, so no extra variable reaches Windows Terminal's environment. WT_TAB and
REM WORK_DIR stay as they are for auto-continue.js and dedupe-launch-tab.js, which match the title
REM Windows Terminal shows. Same for every agent below.
start "" wt.exe -w "ClaudeCodeLaunchpad" --maximized new-tab --title "​!WT_TAB:;=\;!​"!WO_TAB! -p "ClaudeCode Launchpad CLI" -d "!WORK_DIR:;=\;!" -- "!SCRIPT_DIR!claudecode-launchpad.bat" --run
exit /b 0

:fallback_cmd
REM Fallback: run in current CMD window
cd /d "!WORK_DIR!"
goto :run_claude

REM ========================================
REM   Phase 2: Apply colors + launch Claude
REM ========================================
:run_claude
REM The tab's own name (docs/REQUIREMENTS-waiting-order.md, WO6): in a Windows Terminal tab that may be renamed, the
REM title is the name phase 1 gave the tab (the folder's last part between two invisible U+200B marks), so the tab
REM never shows "ClaudeCode Launchpad CLI". WO_NAME is taken with delayed expansion off, so a "!" in it stays.
set "WO_NAME="
if not "%~1"=="--run" goto :wo_name_done
if not exist "%~dp0waiting-order.js" goto :wo_name_done
set "WO_NAME=!CD!"
if "!WO_NAME:~-1!"=="\" set "WO_NAME=!WO_NAME:~0,-1!"
setlocal disabledelayedexpansion
for %%I in ("%WO_NAME%") do set "WO_NAME=%%~nxI"
setlocal enabledelayedexpansion
if not defined WO_NAME set "WO_NAME=ClaudeCode Launchpad CLI"
:wo_name_done
if defined WO_NAME (title ​!WO_NAME!​) else (title ClaudeCode Launchpad CLI)

REM Re-read config (needed when launched via --run inside Windows Terminal)
set "RESPONSE_LANGUAGE=english"
set "TERMINAL_COLOR=kivun"
set "CLAUDE_FLAGS="
set "AUTO_CONTINUE=false"
set "REOPEN_AFTER_RESTART=true"
set "WAITING_ORDER=true"
set "SCRIPT_DIR=%~dp0"
if exist "!SCRIPT_DIR!config.txt" (
    for /f "usebackq tokens=1,* delims==" %%A in ("!SCRIPT_DIR!config.txt") do (
        set "LINE=%%A"
        if not "!LINE:~0,1!"=="#" (
            if "%%A"=="RESPONSE_LANGUAGE" set "RESPONSE_LANGUAGE=%%B"
            if "%%A"=="TERMINAL_COLOR" set "TERMINAL_COLOR=%%B"
            if "%%A"=="CLAUDE_FLAGS" set "CLAUDE_FLAGS=%%B"
            if "%%A"=="AUTO_CONTINUE" set "AUTO_CONTINUE=%%B"
            if "%%A"=="REOPEN_AFTER_RESTART" set "REOPEN_AFTER_RESTART=%%B"
            if "%%A"=="WAITING_ORDER" set "WAITING_ORDER=%%B"
        )
    )
)

REM --- The tabs that wait for you show a dot and the hour (docs/REQUIREMENTS-waiting-order.md, WO6, WO9): Claude Code keeps its
REM     own tab names off, and the hooks (waiting-order.js) get this tab's plain name. Only in a tab phase 1 opened for it.
if defined WO_NAME if /i not "!WAITING_ORDER!"=="false" (
    set "CLAUDE_CODE_DISABLE_TERMINAL_TITLE=1"
    set "LAUNCHPAD_TAB_TITLE=​!WO_NAME!​"
)
REM Cleared, like the other settings used here, so the programs started below get exactly the environment they got before.
set "WAITING_ORDER=" & set "WO_NAME="

REM --- Resolve TERMINAL_COLOR into RGB for the instant ANSI paint below.
REM     The authoritative color is the Windows Terminal scheme written by
REM     apply-terminal-color.js in phase 1; this ANSI paint is the immediate
REM     repaint (before the scheme's default-bg fully takes over) and the
REM     conhost/cmd.exe fallback when Windows Terminal isn't in play.
set "BG_RGB="
set "FG_RGB="
if /i "!TERMINAL_COLOR!"=="kivun" ( set "BG_RGB=200;230;255" & set "FG_RGB=12;12;12" )
if /i "!TERMINAL_COLOR!"=="dark"  ( set "BG_RGB=30;30;30"    & set "FG_RGB=242;242;242" )
if /i "!TERMINAL_COLOR!"=="black" ( set "BG_RGB=12;12;12"    & set "FG_RGB=242;242;242" )
if /i "!TERMINAL_COLOR!"=="white" ( set "BG_RGB=255;255;255" & set "FG_RGB=12;12;12" )
if not defined BG_RGB if "!TERMINAL_COLOR:~0,1!"=="#" call :resolve_hex "!TERMINAL_COLOR!"
if not defined BG_RGB if /i not "!TERMINAL_COLOR!"=="default" if not "!TERMINAL_COLOR!"=="" (
    echo [ClaudeCode Launchpad] Unrecognized TERMINAL_COLOR "!TERMINAL_COLOR!" - leaving terminal theme unchanged.
)
if defined BG_RGB (
    REM Generate ESC character for ANSI sequences (Windows 10+)
    for /f %%a in ('echo prompt $E ^| cmd') do set "ESC=%%a"
    <nul set /p="!ESC![48;2;!BG_RGB!m!ESC![38;2;!FG_RGB!m"
    cls
)

REM --- Set language prompt ---
set "LANG_PROMPT="
if /i "!RESPONSE_LANGUAGE!"=="hebrew" set "LANG_PROMPT=Always respond in Hebrew."
if /i "!RESPONSE_LANGUAGE!"=="arabic" set "LANG_PROMPT=Always respond in Arabic."
if /i "!RESPONSE_LANGUAGE!"=="persian" set "LANG_PROMPT=Always respond in Persian (Farsi)."
if /i "!RESPONSE_LANGUAGE!"=="urdu" set "LANG_PROMPT=Always respond in Urdu."
if /i "!RESPONSE_LANGUAGE!"=="kurdish" set "LANG_PROMPT=Always respond in Kurdish."
if /i "!RESPONSE_LANGUAGE!"=="pashto" set "LANG_PROMPT=Always respond in Pashto."
if /i "!RESPONSE_LANGUAGE!"=="sindhi" set "LANG_PROMPT=Always respond in Sindhi."
if /i "!RESPONSE_LANGUAGE!"=="yiddish" set "LANG_PROMPT=Always respond in Yiddish."
if /i "!RESPONSE_LANGUAGE!"=="syriac" set "LANG_PROMPT=Always respond in Syriac."
if /i "!RESPONSE_LANGUAGE!"=="dhivehi" set "LANG_PROMPT=Always respond in Dhivehi."
if /i "!RESPONSE_LANGUAGE!"=="nko" set "LANG_PROMPT=Always respond in N'Ko."
if /i "!RESPONSE_LANGUAGE!"=="adlam" set "LANG_PROMPT=Always respond in Fulani (Adlam script)."
if /i "!RESPONSE_LANGUAGE!"=="mandaic" set "LANG_PROMPT=Always respond in Mandaic."
if /i "!RESPONSE_LANGUAGE!"=="samaritan" set "LANG_PROMPT=Always respond in Samaritan."
if /i "!RESPONSE_LANGUAGE!"=="dari" set "LANG_PROMPT=Always respond in Dari (Afghan Persian)."
if /i "!RESPONSE_LANGUAGE!"=="uyghur" set "LANG_PROMPT=Always respond in Uyghur."
if /i "!RESPONSE_LANGUAGE!"=="balochi" set "LANG_PROMPT=Always respond in Balochi."
if /i "!RESPONSE_LANGUAGE!"=="kashmiri" set "LANG_PROMPT=Always respond in Kashmiri."
if /i "!RESPONSE_LANGUAGE!"=="shahmukhi" set "LANG_PROMPT=Always respond in Punjabi (Shahmukhi)."
if /i "!RESPONSE_LANGUAGE!"=="azeri_south" set "LANG_PROMPT=Always respond in South Azerbaijani."
if /i "!RESPONSE_LANGUAGE!"=="jawi" set "LANG_PROMPT=Always respond in Malay (Jawi script)."
if /i "!RESPONSE_LANGUAGE!"=="hausa_ajami" set "LANG_PROMPT=Always respond in Hausa (Ajami script)."
if /i "!RESPONSE_LANGUAGE!"=="rohingya" set "LANG_PROMPT=Always respond in Rohingya."
if /i "!RESPONSE_LANGUAGE!"=="turoyo" set "LANG_PROMPT=Always respond in Turoyo (Neo-Aramaic)."

REM --- Read one-time flags (written by the HTA picker on Launch) ---
set "ONE_TIME_FLAGS="
if exist "%~dp0kivun-claude-flags.txt" (
    for /f "usebackq delims=" %%F in ("%~dp0kivun-claude-flags.txt") do set "ONE_TIME_FLAGS=%%F"
)
REM --- A tab Launchpad reopened after a restart gets no startup command (docs/REQUIREMENTS-reopen-after-restart.md,
REM     RR5). reopen-tabs.js writes the mark with the one-time flags and waits until this tab has taken the flags,
REM     so the mark is read here, before the flags file goes, and belongs to this tab.
set "REOPENED="
if exist "%~dp0kivun-reopen.txt" (
    set "REOPENED=1"
    del "%~dp0kivun-reopen.txt" >nul 2>&1
    del "%~dp0kivun-claude-startcmd.txt" >nul 2>&1
)
REM --- Reopen after a restart (RR1, RR2): record this tab while its one-time choices are still here, then start
REM     its watcher, Launchpad's own program with no window (LaunchpadPicker.exe --tab-watch). Off with
REM     REOPEN_AFTER_RESTART=false; without the script or the program, or on any error, the launch runs as before (RR11).
set "REOPEN_REC="
if /i not "!REOPEN_AFTER_RESTART!"=="false" if exist "%~dp0reopen-tabs.js" (
    for /f "usebackq delims=" %%R in (`node "%~dp0reopen-tabs.js" record 2^>nul`) do set "REOPEN_REC=%%R"
)
if defined REOPEN_REC if exist "%~dp0LaunchpadPicker.exe" start "" "%~dp0LaunchpadPicker.exe" --tab-watch "!REOPEN_REC!"
REM     These values stay out of Claude Code's environment: Claude starts exactly as before (golden comparison, A1).
set "REOPEN_AFTER_RESTART=" & set "REOPEN_REC="
if exist "%~dp0kivun-claude-flags.txt" del "%~dp0kivun-claude-flags.txt"
set "FINAL_FLAGS=!CLAUDE_FLAGS!"
if not "!ONE_TIME_FLAGS!"=="" set "FINAL_FLAGS=!FINAL_FLAGS! !ONE_TIME_FLAGS!"
REM A tab Launchpad opens for you (after a restart, or from Project history) gets its own whole choices in the one-time
REM flags, so the settings of the last picker launch are not added (docs/REQUIREMENTS-project-history.md, PH8).
if defined REOPENED set "FINAL_FLAGS=!ONE_TIME_FLAGS!"

REM --- Read per-profile env vars from kivun-env.txt (written by HTA picker
REM     on Launch). Each KEY=VAL becomes an env var visible to the claude
REM     process spawned below. Unlike kivun-terminal-wsl, there is NO WSL
REM     boundary here — `set` in cmd is enough; no WSLENV plumbing needed.
REM     Schema: KEY=VAL one per line, # comments allowed. KEY validated by
REM     the picker as ^[A-Za-z_][A-Za-z0-9_]*$ before being written.
REM     The picker writes the file encrypted for this Windows account (docs/REQUIREMENTS-protected-env.md, SE1):
REM     Launchpad's own signed program decrypts it in memory and prints the KEY=VAL lines here (SE4). A file in plain
REM     text (an earlier version, or written by hand) is read as before (SE6). Values this account can't read are left
REM     out, with one line saying so (SE5). ENV_FIRST and ENV_UNREADABLE are cleared before Claude starts (A1).
REM Carrying a conversation on in Codex and back (docs/REQUIREMENTS-agent-switch.md): this tab's number, only where the
REM script is installed and Codex is set up; everywhere else the launch runs exactly as before (AS17). A profile's values
REM stay Claude's (AS8): their names, and what they had before, are kept so :codex_here can take them back.
if not defined LAUNCHPAD_RESUME_CLAUDE set "LAUNCHPAD_SWITCH_TAB="
set "LAUNCHPAD_ENV_NAMES="
REM The number comes from agent-switch.js: two tabs of the same second would get the same RANDOM values (AS21).
if not defined LAUNCHPAD_SWITCH_TAB if exist "%~dp0agent-switch.js" if exist "%~dp0kivun-codex-path.txt" (
    for /f "usebackq delims=" %%T in (`node "%~dp0agent-switch.js" tab 2^>nul`) do set "LAUNCHPAD_SWITCH_TAB=%%T"
    if not defined LAUNCHPAD_SWITCH_TAB set "LAUNCHPAD_SWITCH_TAB=!RANDOM!!RANDOM!!RANDOM!!RANDOM!"
)
set "ENV_FILE=%~dp0kivun-env.txt"
if exist "!ENV_FILE!" (
    set "ENV_FIRST="
    set /p "ENV_FIRST=" < "%~dp0kivun-env.txt"
    if /i "!ENV_FIRST:~0,6!"=="dpapi:" (
        set "ENV_UNREADABLE=1"
        for /f "usebackq eol=# tokens=1,* delims==" %%a in (`""%~dp0LaunchpadPicker.exe" --env-read "%~dp0kivun-env.txt" 2^>nul"`) do (
            if "%%a"==":unreadable" (set "ENV_UNREADABLE=1") else if not "%%a"=="" (call :keep_env_name "%%a" & set "%%a=%%b" & set "ENV_UNREADABLE=")
        )
    ) else (
        for /f "usebackq eol=# tokens=1,* delims==" %%a in ("!ENV_FILE!") do (
            if not "%%a"=="" (call :keep_env_name "%%a" & set "%%a=%%b")
        )
    )
)
if defined ENV_UNREADABLE (
    echo(
    echo   Launchpad could not read this profile's saved environment values on this Windows account, so they are not used. Enter them again in the folder picker.
    echo(
)
set "ENV_FIRST=" & set "ENV_UNREADABLE="

REM --- Apply default STARTUP_CMD from config if no one-time override is queued (not in a reopened tab, RR5) ---
if not defined REOPENED if not exist "%~dp0kivun-claude-startcmd.txt" (
    if not "!STARTUP_CMD!"=="" (
        cscript //nologo "!SCRIPT_DIR!write-startcmd.js" "!STARTUP_CMD!" >nul 2>&1
    )
)

REM --- Spawn startup-command injector (detached) if a startup command is queued ---
REM (File is written by the HTA picker, by the default-apply above, and cleared
REM  by the launcher.wsf at the top of each run; injector self-deletes after firing.)
if not defined REOPENED if exist "%~dp0kivun-claude-startcmd.txt" (
    start "" /b wscript.exe //nologo "!SCRIPT_DIR!inject-startup-cmd.js"
)
set "REOPENED="

REM --- Launch Claude Code ---
REM A Codex conversation carried on in Claude (AS1): Claude's own conversation by its number, or a new one, instead of
REM the conversation choice of the settings.
if defined LAUNCHPAD_RESUME_CLAUDE (
    call :claude_here "!LAUNCHPAD_RESUME_CLAUDE!"
    goto :interactive_shell
)
REM Resume-flag safety net (v2.7.6): if FINAL_FLAGS asks to resume a previous
REM conversation (--continue / -c / --resume / -r) but THIS folder has no prior
REM session, Claude prints "No conversation found to continue" and exits at
REM once. Because the whole Windows Terminal tab is this single `claude` call,
REM the tab then closes on its own — to the user it looks like the launcher
REM "didn't open". We detect that FAST non-zero exit (Claude never became an
REM interactive session) and reopen a FRESH session with the resume flag
REM stripped, so the user lands in a working session instead of a vanished tab.
REM The retry runs at most once; a real session the user worked in and quit
REM lasts longer than the 10-second guard and is never retried.
call :launch_with_resume_net

REM Advisor safety net (docs/REQUIREMENTS-advisor.md, AV5): a launch with --advisor that still ended with an
REM error within 10 seconds (for example Fable without Fable access: Claude Code exits at launch) starts once
REM more without the advisor and its rules, keeping the conversation choice. The picker only writes the
REM aliases below; an advisor typed in Custom under another name isn't removed. Nothing here is set before
REM a launch without an advisor, so such a launch runs exactly as before.
set "_T= !FINAL_FLAGS! "
set "HAS_ADV="
if not "!_T: --advisor =!"=="!_T!" set "HAS_ADV=1"
set "_T="
if defined HAS_ADV if not "!CC_RC!"=="0" if !CC_ELAPSED! lss 10 (
    set "NOADV_FLAGS=!FINAL_FLAGS!"
    set "NOADV_FLAGS=!NOADV_FLAGS:--advisor fable=!"
    set "NOADV_FLAGS=!NOADV_FLAGS:--advisor opus=!"
    set "NOADV_FLAGS=!NOADV_FLAGS:--advisor sonnet=!"
    set "NOADV_FLAGS=!NOADV_FLAGS:--advisor haiku=!"
    echo.
    echo ===============================================
    echo  The advisor couldn't start ^(a Fable advisor needs
    echo  Fable access on your Claude account^).
    echo  Starting Claude without the advisor...
    echo ===============================================
    echo.
    set "FINAL_FLAGS=!NOADV_FLAGS!"
    call :launch_with_resume_net
)

REM --- Claude has exited. Rather than let the Windows Terminal tab close (what
REM     users hit when they type `exit` to run a quick command and then expect to
REM     come back), drop to a normal command prompt in the SAME tab. Typing
REM     `claude` there re-launches Claude with the SAME language prompt + flags;
REM     `exit` closes the tab. The doskey macro makes `claude` exit the child
REM     cmd with code 42, which this parent batch catches to relaunch — so the
REM     full original behavior (--append-system-prompt language flag and
REM     CLAUDE_FLAGS) is preserved. The macro ignores arguments typed after it.
:interactive_shell
if defined LAUNCHPAD_SWITCH_TAB goto :switch_shell
echo.
echo  ------------------------------------------------------------
echo   Claude ended. You're now at a normal command prompt.
echo   Type  claude  to return to Claude, or  exit  to close.
echo  ------------------------------------------------------------
echo.
call :claude_prompt
if !ERRORLEVEL! EQU 42 (
    call :launch_claude "!FINAL_FLAGS!"
    goto :interactive_shell
)
exit /b 0

:claude_prompt
REM The normal prompt, with "claude" as the way back; its exit code says what was typed.
cmd /k "doskey claude=exit 42& set NoDefaultCurrentDirectoryInExePath="
exit /b !ERRORLEVEL!

REM ----------------------------------------------------------------
REM   The same tab carries the conversation on in Codex, and back
REM   (docs/REQUIREMENTS-agent-switch.md). agent-switch.js decides and prints; this part starts the agents.
REM ----------------------------------------------------------------
:switch_shell
REM "switch to codex" typed in Claude left a request (AS1): no prompt in between.
if exist "%~dp0conversations\tabs\!LAUNCHPAD_SWITCH_TAB!.request" goto :to_codex
echo.
echo  ------------------------------------------------------------
echo   Claude ended. You're now at a normal command prompt.
echo   Type  claude  to return to Claude, or  exit  to close.
echo   Type  codex  to carry on this conversation in Codex.
echo  ------------------------------------------------------------
echo.
REM A macro belongs to the tab, so "codex" set here works at the prompt that opens next. It is set while programs named
REM without a path still come from PATH only.
doskey codex=exit 43
call :claude_prompt
if !ERRORLEVEL! EQU 43 goto :to_codex
if !ERRORLEVEL! EQU 42 (
    call :launch_claude "!FINAL_FLAGS!"
    goto :switch_shell
)
exit /b 0

:to_codex
node "%~dp0agent-switch.js" begin codex
set "SWITCH_RC=!ERRORLEVEL!"
call :read_next
if "!SWITCH_RC!"=="0" if defined SWITCH_NEXT goto :codex_here
REM Refused after "switch to codex": the same Claude conversation opens again (AS13). At the prompt: the prompt.
if "!SWITCH_RC!"=="3" if defined SWITCH_NEXT call :claude_here "!SWITCH_NEXT!"
goto :switch_shell

:codex_here
set "SWITCH_ID=!SWITCH_NEXT!"
call :run_codex_here
:codex_here_shell
echo.
echo  ------------------------------------------------------------
echo   Codex ended. You're now at a normal command prompt.
echo   Type  claude  to carry on this conversation in Claude Code.
echo   Type  codex  to return to Codex, or  exit  to close.
echo  ------------------------------------------------------------
echo.
doskey codex=exit 43
call :claude_prompt
if !ERRORLEVEL! EQU 43 (
    call :run_codex_here --relaunch
    goto :codex_here_shell
)
if !ERRORLEVEL! EQU 42 (
    node "%~dp0agent-switch.js" begin claude
    if errorlevel 1 goto :codex_here_shell
    call :read_next
    if not defined SWITCH_NEXT set "SWITCH_NEXT=new"
    call :claude_here "!SWITCH_NEXT!"
    goto :switch_shell
)
exit /b 0

:run_codex_here
REM Codex without the profile's values (AS8), then its conversation number is stored (AS4).
setlocal
for %%V in (!LAUNCHPAD_ENV_NAMES!) do set "%%V=!LAUNCHPAD_OLD_%%V!"
node "%~dp0configure-codex.js" run !SWITCH_ID! %~1
endlocal
node "%~dp0agent-switch.js" ended codex
exit /b 0

:read_next
set "SWITCH_NEXT="
if exist "%~dp0conversations\tabs\!LAUNCHPAD_SWITCH_TAB!.next" for /f "usebackq delims=" %%N in ("%~dp0conversations\tabs\!LAUNCHPAD_SWITCH_TAB!.next") do set "SWITCH_NEXT=%%N"
exit /b 0

:claude_here
REM %~1 = Claude's conversation number, or "new". Same options as this tab's launch, except its conversation choice (AS4).
if not defined SWITCH_FLAGS (
    set "SWITCH_FLAGS=!FINAL_FLAGS!"
    set "SWITCH_FLAGS=!SWITCH_FLAGS:--continue=!"
    set "SWITCH_FLAGS=!SWITCH_FLAGS:--resume=!"
)
set "FINAL_FLAGS=!SWITCH_FLAGS!"
if not "%~1"=="new" set "FINAL_FLAGS=!SWITCH_FLAGS! --resume %~1"
set "LAUNCHPAD_RESUME_CLAUDE="
REM Codex did something since: Claude is told by its hook, and this first message has it say where things stand.
set "SWITCH_SAY="
if exist "%~dp0conversations\tabs\!LAUNCHPAD_SWITCH_TAB!.news" set "SWITCH_SAY= "Launchpad: Codex worked on this project. The note from Launchpad says what was done. Tell me in two short lines where the task stands, then carry on with it if it is not finished.""
if defined SWITCH_SAY del "%~dp0conversations\tabs\!LAUNCHPAD_SWITCH_TAB!.news" >nul 2>&1
call :launch_claude "!FINAL_FLAGS!"
if "%~1"=="new" set "FINAL_FLAGS=!SWITCH_FLAGS! --continue"
exit /b 0

:keep_env_name
if not defined LAUNCHPAD_SWITCH_TAB exit /b 0
set "LAUNCHPAD_ENV_NAMES=!LAUNCHPAD_ENV_NAMES! %~1"
set "LAUNCHPAD_OLD_%~1=!%~1!"
exit /b 0

:resolve_hex
REM %~1 = "#RRGGBB" or "#RGB". On success sets BG_RGB / FG_RGB (semicolon RGB for
REM ANSI) in the caller's scope, choosing dark or light text by luminance; on an
REM invalid value it leaves them empty so the caller warns and skips coloring.
setlocal enabledelayedexpansion
set "HX=%~1"
set "HX=!HX:~1!"
set "LEN="
echo(!HX!| findstr /r /i /x "[0-9a-f][0-9a-f][0-9a-f]" >nul && set "LEN=3"
echo(!HX!| findstr /r /i /x "[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]" >nul && set "LEN=6"
if not defined LEN ( endlocal & exit /b )
if "!LEN!"=="3" set "HX=!HX:~0,1!!HX:~0,1!!HX:~1,1!!HX:~1,1!!HX:~2,1!!HX:~2,1!"
set /a R=0x!HX:~0,2!, G=0x!HX:~2,2!, B=0x!HX:~4,2! 2>nul
set /a L=(299*R+587*G+114*B)/1000
set "FGV=12;12;12"
if !L! lss 128 set "FGV=242;242;242"
endlocal & set "BG_RGB=%R%;%G%;%B%" & set "FG_RGB=%FGV%"
exit /b

:launch_with_resume_net
REM Starts Claude with !FINAL_FLAGS!. If it ends with an error within 10 seconds and the flags resume a
REM conversation, starts it once more without the resume flags (v2.7.6, see above). Strips the long-form
REM resume flags by literal substring replacement, which keeps quoted flags (e.g. --append-system-prompt
REM "respond in Hebrew") whole; the picker and config presets only emit the long forms. Leaves CC_RC and
REM CC_ELAPSED for the last start, for the advisor safety net.
set "RESUMING="
echo " !FINAL_FLAGS! " | findstr /i /r /c:" --continue " /c:" -c " /c:" --resume " /c:" -r " >nul 2>&1 && set "RESUMING=1"
call :now_seconds CC_T0
call :launch_claude "!FINAL_FLAGS!"
set "CC_RC=!ERRORLEVEL!"
call :now_seconds CC_T1
set /a "CC_ELAPSED=CC_T1-CC_T0"
if !CC_ELAPSED! lss 0 set /a "CC_ELAPSED+=86400"
if defined RESUMING if not "!CC_RC!"=="0" if !CC_ELAPSED! lss 10 (
    set "FRESH_FLAGS=!FINAL_FLAGS!"
    set "FRESH_FLAGS=!FRESH_FLAGS:--continue=!"
    set "FRESH_FLAGS=!FRESH_FLAGS:--resume=!"
    echo.
    echo ===============================================
    echo  No previous conversation found in this folder.
    echo  Starting a fresh Claude session instead...
    echo ===============================================
    echo.
    call :now_seconds CC_T0
    call :launch_claude "!FRESH_FLAGS!"
    set "CC_RC=!ERRORLEVEL!"
    call :now_seconds CC_T1
    set /a "CC_ELAPSED=CC_T1-CC_T0"
    if !CC_ELAPSED! lss 0 set /a "CC_ELAPSED+=86400"
)
exit /b 0

:launch_claude
REM %~1 = flag string (may be empty). Expanded BARE (not quoted) so the flags
REM word-split into separate arguments to claude; an empty string adds nothing.
REM With an advisor, Launchpad's rules for when to ask it go along (docs/REQUIREMENTS-advisor.md, AV3).
set "_FLAGS=%~1"
set "_ADV_RULES="
set "_T= !_FLAGS! "
if not "!_T: --advisor =!"=="!_T!" if exist "!SCRIPT_DIR!advisor-prompt.txt" set "_ADV_RULES=--append-system-prompt-file "!SCRIPT_DIR!advisor-prompt.txt""
set "_T="
if defined _ADV_RULES (
    if defined LANG_PROMPT (
        claude !_FLAGS! !_ADV_RULES! --append-system-prompt "!LANG_PROMPT!"!SWITCH_SAY!
    ) else (
        claude !_FLAGS! !_ADV_RULES!!SWITCH_SAY!
    )
) else if defined LANG_PROMPT (
    claude !_FLAGS! --append-system-prompt "!LANG_PROMPT!"!SWITCH_SAY!
) else (
    claude !_FLAGS!!SWITCH_SAY!
)
if not defined LAUNCHPAD_SWITCH_TAB exit /b !ERRORLEVEL!
set "SWITCH_RC=!ERRORLEVEL!"
set "SWITCH_SAY="
REM Ended by a switch: no error, so the safety nets above don't start Claude again.
if exist "%~dp0conversations\tabs\!LAUNCHPAD_SWITCH_TAB!.request" set "SWITCH_RC=0"
exit /b !SWITCH_RC!

:now_seconds
REM %~1 = name of the variable to receive seconds-since-midnight, parsed from
REM %TIME% (HH:MM:SS.cc). `!TIME: =0!` zero-pads the space-padded hour (" 9:05"
REM -> "09:05"); the 1HH-100 trick strips leading zeros without octal errors.
set "_TT=!TIME: =0!"
for /f "tokens=1-3 delims=:.," %%a in ("!_TT!") do set /a "%~1=(((1%%a-100)*60)+(1%%b-100))*60+(1%%c-100)"
exit /b

:read_agent
REM Sets KV_AGENT from config.txt. The Claude picker rewrites config.txt without a temp file,
REM so a right-click at that exact moment can find it empty: wait for it (about 5 seconds at
REM most) instead of guessing which agent the user chose. If it stays empty on a PC where Codex or
REM Copilot or Antigravity is set up, KV_AGENT is "?" and the caller says so; a Claude-only PC goes on as in v3.2.2.
set "KV_AGENT="
if not exist "!SCRIPT_DIR!config.txt" exit /b 0
for /l %%T in (1,1,5) do (
    for %%F in ("!SCRIPT_DIR!config.txt") do if %%~zF GTR 0 goto :read_agent_now
    ping -n 2 127.0.0.1 >nul
)
if exist "!SCRIPT_DIR!kivun-codex-path.txt" set "KV_AGENT=?"
if exist "!SCRIPT_DIR!kivun-copilot-path.txt" set "KV_AGENT=?"
if exist "!SCRIPT_DIR!kivun-antigravity-path.txt" set "KV_AGENT=?"
exit /b 0
:read_agent_now
for /f "usebackq tokens=1,* delims==" %%A in ("!SCRIPT_DIR!config.txt") do if "%%A"=="AGENT" set "KV_AGENT=%%B"
exit /b 0

REM ========================================
REM   Codex (v3.3.0)
REM ========================================
REM This file carries no Codex user data: no startup text, flag or environment value ever
REM passes through cmd (handout D15). It handles only the launch id (32 lowercase hex
REM characters) and, for the terminal tab itself, the work folder, with delayed expansion OFF
REM so a "!" in a folder name survives. configure-codex.js builds the launch folder, prints
REM every message that contains user text, and starts Codex with an argument array.
:codex_phase1
setlocal disabledelayedexpansion
set "KV_ID="
if /i "%~1"=="LAUNCH" set "KV_ID=%~2"
if /i "%~1"=="LAUNCH" goto :codex_have_id
REM The clicked folder reaches Node in KV_FOLDER, not on the command line below: the cmd that
REM for /f starts would expand a %NAME% in it again, and Node would read "D:\" as D:".
set "KV_FOLDER=%~1"
if "%~1"=="" set "KV_FOLDER=%USERPROFILE%"
for /f "delims=" %%I in ('node "%~dp0configure-codex.js" prepare') do set "KV_ID=%%I"
set "KV_FOLDER="
:codex_have_id
call :codex_check_id || goto :codex_bad_id
node "%~dp0configure-codex.js" check %KV_ID% >nul 2>&1 || goto :codex_missing_folder
for /f "delims=" %%W in ('node "%~dp0configure-codex.js" info %KV_ID% workdir') do set "WORK_DIR=%%W"
REM Same folder normalising as the Claude path: never end in a backslash, never a bare drive.
if "%WORK_DIR:~-1%"=="\" set "WORK_DIR=%WORK_DIR:~0,-1%"
if "%WORK_DIR:~-1%"==":" set "WORK_DIR=%WORK_DIR%\."
set "WT_TAB=%WORK_DIR%"
for %%I in ("%WT_TAB%") do set "WT_TAB=%%~nxI"
if not defined WT_TAB set "WT_TAB=ClaudeCode Launchpad CLI"
REM Codex auto-continue is always off; Claude's watcher is never started for Codex.
where node >nul 2>&1 && node "%~dp0apply-terminal-color.js" >nul 2>&1
where node >nul 2>&1 && node "%~dp0dedupe-launch-tab.js" "%WT_TAB%" "%WORK_DIR%" >nul 2>&1
where wt.exe >nul 2>&1 || goto :codex_fallback
REM ";" escaped for Windows Terminal, as for Claude above.
start "" wt.exe -w "ClaudeCodeLaunchpad" --maximized new-tab --title "%WT_TAB:;=\;%" -p "ClaudeCode Launchpad CLI" -d "%WORK_DIR:;=\;%" -- "%~dp0claudecode-launchpad.bat" --run-codex %KV_ID%
exit /b 0

:codex_fallback
cd /d "%WORK_DIR%"
goto :run_codex_body

:codex_bad_id
echo.
echo   Launchpad could not prepare Codex for this folder.
echo   Run the ClaudeCode Launchpad CLI installer again, then try once more.
echo.
pause
exit /b 1

:codex_check_id
REM Exit 0 only for exactly 32 lowercase hex characters. Phase 2 deletes the folder this id
REM names, so it is checked in both phases.
if not defined KV_ID exit /b 1
echo(%KV_ID%| findstr /r /x "[0123456789abcdef]*" >nul || exit /b 1
if "%KV_ID:~31,1%"=="" exit /b 1
if not "%KV_ID:~32%"=="" exit /b 1
exit /b 0

:config_empty
echo.
echo   Launchpad's settings file is empty, so it can't tell which AI agent to start:
echo   !SCRIPT_DIR!config.txt
echo   Delete that file, then run the ClaudeCode Launchpad CLI installer again.
echo.
pause
exit /b 1

:codex_missing_folder
REM The message names the folder, so Node prints it (a folder name could break an echo).
where wt.exe >nul 2>&1 && goto :codex_missing_wt
node "%~dp0configure-codex.js" missing %KV_ID%
exit /b 1
:codex_missing_wt
start "" wt.exe -w "ClaudeCodeLaunchpad" new-tab --title "Folder not found" -p "ClaudeCode Launchpad CLI" -d "%USERPROFILE%" -- node "%~dp0configure-codex.js" missing %KV_ID%
exit /b 1

:run_codex
setlocal disabledelayedexpansion
set "KV_ID=%~2"
call :codex_check_id || goto :codex_bad_id
:run_codex_body
title ClaudeCode Launchpad CLI
set "TERMINAL_COLOR=kivun"
if exist "%~dp0config.txt" for /f "usebackq tokens=1,* delims==" %%A in ("%~dp0config.txt") do if "%%A"=="TERMINAL_COLOR" set "TERMINAL_COLOR=%%B"
call :codex_paint
node "%~dp0configure-codex.js" run %KV_ID%
:codex_shell
REM Codex has exited. As for Claude, stay in the tab at a normal prompt: typing codex there
REM relaunches it with the same options (and without the startup message); exit closes the tab.
echo.
echo  ------------------------------------------------------------
echo   Codex ended. You're now at a normal command prompt.
echo   Type  codex  to return to Codex, or  exit  to close.
REM Claude Code can carry this conversation on in this tab (docs/REQUIREMENTS-agent-switch.md, AS1).
REM The macro belongs to the tab, so it works at the prompt that opens next.
if exist "%~dp0agent-switch.js" where claude >nul 2>&1 && doskey claude=exit 42 && echo   Type  claude  to carry on this conversation in Claude Code.
echo  ------------------------------------------------------------
echo.
cmd /k "doskey codex=exit 43& set NoDefaultCurrentDirectoryInExePath="
if %ERRORLEVEL% EQU 43 goto :codex_relaunch
if %ERRORLEVEL% EQU 42 goto :codex_to_claude
:codex_over
REM The session is over: remove this launch's folder (a closed tab is swept by later launches).
rmdir /s /q "%~dp0launch\%KV_ID%" >nul 2>&1
exit /b 0
:codex_relaunch
node "%~dp0configure-codex.js" run %KV_ID% --relaunch
goto :codex_shell
:codex_to_claude
if not defined LAUNCHPAD_SWITCH_TAB for /f "usebackq delims=" %%T in (`node "%~dp0agent-switch.js" tab 2^>nul`) do set "LAUNCHPAD_SWITCH_TAB=%%T"
if not defined LAUNCHPAD_SWITCH_TAB goto :codex_shell
node "%~dp0agent-switch.js" begin claude
if errorlevel 1 goto :codex_shell
set "LAUNCHPAD_RESUME_CLAUDE=new"
for /f "usebackq delims=" %%N in ("%~dp0conversations\tabs\%LAUNCHPAD_SWITCH_TAB%.next") do set "LAUNCHPAD_RESUME_CLAUDE=%%N"
call "%~f0" --run-here
goto :codex_over

REM ========================================
REM   GitHub Copilot CLI (v3.4.0)
REM ========================================
REM Built the same way as Codex, and for the same reasons: this file carries no Copilot user data,
REM only the launch id and, for the terminal tab, the work folder, with delayed expansion OFF.
REM configure-copilot.js builds the launch folder, prints every message that contains user text,
REM and starts Copilot with an argument array. The id check and the repaint are shared with Codex.
:copilot_phase1
setlocal disabledelayedexpansion
set "KV_ID="
if /i "%~1"=="LAUNCH-COPILOT" set "KV_ID=%~2"
if /i "%~1"=="LAUNCH-COPILOT" goto :copilot_have_id
REM The clicked folder reaches Node in KV_FOLDER, for the reasons given at :codex_phase1.
set "KV_FOLDER=%~1"
if "%~1"=="" set "KV_FOLDER=%USERPROFILE%"
for /f "delims=" %%I in ('node "%~dp0configure-copilot.js" prepare') do set "KV_ID=%%I"
set "KV_FOLDER="
:copilot_have_id
call :codex_check_id || goto :copilot_bad_id
node "%~dp0configure-copilot.js" check %KV_ID% >nul 2>&1 || goto :copilot_missing_folder
for /f "delims=" %%W in ('node "%~dp0configure-copilot.js" info %KV_ID% workdir') do set "WORK_DIR=%%W"
if "%WORK_DIR:~-1%"=="\" set "WORK_DIR=%WORK_DIR:~0,-1%"
if "%WORK_DIR:~-1%"==":" set "WORK_DIR=%WORK_DIR%\."
set "WT_TAB=%WORK_DIR%"
for %%I in ("%WT_TAB%") do set "WT_TAB=%%~nxI"
if not defined WT_TAB set "WT_TAB=ClaudeCode Launchpad CLI"
REM Auto-continue is always off for Copilot, as for Codex.
where node >nul 2>&1 && node "%~dp0apply-terminal-color.js" >nul 2>&1
where node >nul 2>&1 && node "%~dp0dedupe-launch-tab.js" "%WT_TAB%" "%WORK_DIR%" >nul 2>&1
where wt.exe >nul 2>&1 || goto :copilot_fallback
REM ";" escaped for Windows Terminal, as for Claude above.
start "" wt.exe -w "ClaudeCodeLaunchpad" --maximized new-tab --title "%WT_TAB:;=\;%" -p "ClaudeCode Launchpad CLI" -d "%WORK_DIR:;=\;%" -- "%~dp0claudecode-launchpad.bat" --run-copilot %KV_ID%
exit /b 0

:copilot_fallback
cd /d "%WORK_DIR%"
goto :run_copilot_body

:copilot_bad_id
echo.
echo   Launchpad could not prepare Copilot for this folder.
echo   Run the ClaudeCode Launchpad CLI installer again, then try once more.
echo.
pause
exit /b 1

:copilot_missing_folder
REM The message names the folder, so Node prints it (a folder name could break an echo).
where wt.exe >nul 2>&1 && goto :copilot_missing_wt
node "%~dp0configure-copilot.js" missing %KV_ID%
exit /b 1
:copilot_missing_wt
start "" wt.exe -w "ClaudeCodeLaunchpad" new-tab --title "Folder not found" -p "ClaudeCode Launchpad CLI" -d "%USERPROFILE%" -- node "%~dp0configure-copilot.js" missing %KV_ID%
exit /b 1

:run_copilot
setlocal disabledelayedexpansion
set "KV_ID=%~2"
call :codex_check_id || goto :copilot_bad_id
:run_copilot_body
title ClaudeCode Launchpad CLI
set "TERMINAL_COLOR=kivun"
if exist "%~dp0config.txt" for /f "usebackq tokens=1,* delims==" %%A in ("%~dp0config.txt") do if "%%A"=="TERMINAL_COLOR" set "TERMINAL_COLOR=%%B"
call :codex_paint
node "%~dp0configure-copilot.js" run %KV_ID%
:copilot_shell
REM Copilot has exited. Stay in the tab at a normal prompt: typing copilot there relaunches it with
REM the same options (and without the startup message); exit closes the tab.
echo.
echo  ------------------------------------------------------------
echo   Copilot ended. You're now at a normal command prompt.
echo   Type  copilot  to return to Copilot, or  exit  to close.
echo  ------------------------------------------------------------
echo.
cmd /k "doskey copilot=exit 43& set NoDefaultCurrentDirectoryInExePath="
if %ERRORLEVEL% EQU 43 goto :copilot_relaunch
REM The session is over: remove this launch's folder (a closed tab is swept by later launches).
rmdir /s /q "%~dp0launch\%KV_ID%" >nul 2>&1
exit /b 0
:copilot_relaunch
node "%~dp0configure-copilot.js" run %KV_ID% --relaunch
goto :copilot_shell

REM ========================================
REM   Google Antigravity CLI
REM ========================================
REM Built the same way as Codex, and for the same reasons: this file carries no Antigravity CLI user data,
REM only the launch id and, for the terminal tab, the work folder, with delayed expansion OFF.
REM configure-antigravity.js builds the launch folder, prints every message that contains user text,
REM and starts Antigravity CLI with an argument array. The id check and the repaint are shared with Codex.
:antigravity_phase1
setlocal disabledelayedexpansion
set "KV_ID="
if /i "%~1"=="LAUNCH-ANTIGRAVITY" set "KV_ID=%~2"
if /i "%~1"=="LAUNCH-ANTIGRAVITY" goto :antigravity_have_id
REM The clicked folder reaches Node in KV_FOLDER, for the reasons given at :codex_phase1.
set "KV_FOLDER=%~1"
if "%~1"=="" set "KV_FOLDER=%USERPROFILE%"
for /f "delims=" %%I in ('node "%~dp0configure-antigravity.js" prepare') do set "KV_ID=%%I"
set "KV_FOLDER="
:antigravity_have_id
call :codex_check_id || goto :antigravity_bad_id
node "%~dp0configure-antigravity.js" check %KV_ID% >nul 2>&1 || goto :antigravity_missing_folder
for /f "delims=" %%W in ('node "%~dp0configure-antigravity.js" info %KV_ID% workdir') do set "WORK_DIR=%%W"
if "%WORK_DIR:~-1%"=="\" set "WORK_DIR=%WORK_DIR:~0,-1%"
if "%WORK_DIR:~-1%"==":" set "WORK_DIR=%WORK_DIR%\."
set "WT_TAB=%WORK_DIR%"
for %%I in ("%WT_TAB%") do set "WT_TAB=%%~nxI"
if not defined WT_TAB set "WT_TAB=ClaudeCode Launchpad CLI"
REM Auto-continue is always off for Antigravity CLI, as for Codex.
where node >nul 2>&1 && node "%~dp0apply-terminal-color.js" >nul 2>&1
where node >nul 2>&1 && node "%~dp0dedupe-launch-tab.js" "%WT_TAB%" "%WORK_DIR%" >nul 2>&1
where wt.exe >nul 2>&1 || goto :antigravity_fallback
REM ";" escaped for Windows Terminal, as for Claude above.
start "" wt.exe -w "ClaudeCodeLaunchpad" --maximized new-tab --title "%WT_TAB:;=\;%" -p "ClaudeCode Launchpad CLI" -d "%WORK_DIR:;=\;%" -- "%~dp0claudecode-launchpad.bat" --run-antigravity %KV_ID%
exit /b 0

:antigravity_fallback
cd /d "%WORK_DIR%"
goto :run_antigravity_body

:antigravity_bad_id
echo.
echo   Launchpad could not prepare Antigravity CLI for this folder.
echo   Run the ClaudeCode Launchpad CLI installer again, then try once more.
echo.
pause
exit /b 1

:antigravity_missing_folder
REM The message names the folder, so Node prints it (a folder name could break an echo).
where wt.exe >nul 2>&1 && goto :antigravity_missing_wt
node "%~dp0configure-antigravity.js" missing %KV_ID%
exit /b 1
:antigravity_missing_wt
start "" wt.exe -w "ClaudeCodeLaunchpad" new-tab --title "Folder not found" -p "ClaudeCode Launchpad CLI" -d "%USERPROFILE%" -- node "%~dp0configure-antigravity.js" missing %KV_ID%
exit /b 1

:run_antigravity
setlocal disabledelayedexpansion
set "KV_ID=%~2"
call :codex_check_id || goto :antigravity_bad_id
:run_antigravity_body
title ClaudeCode Launchpad CLI
set "TERMINAL_COLOR=kivun"
if exist "%~dp0config.txt" for /f "usebackq tokens=1,* delims==" %%A in ("%~dp0config.txt") do if "%%A"=="TERMINAL_COLOR" set "TERMINAL_COLOR=%%B"
call :codex_paint
node "%~dp0configure-antigravity.js" run %KV_ID%
:antigravity_shell
REM Antigravity CLI has exited. Stay in the tab at a normal prompt: typing agy there relaunches it with
REM the same options (and without the startup message); exit closes the tab.
echo.
echo  ------------------------------------------------------------
echo   Antigravity CLI ended. You're now at a normal command prompt.
echo   Type  agy  to return to Antigravity CLI, or  exit  to close.
echo  ------------------------------------------------------------
echo.
cmd /k "doskey agy=exit 43& set NoDefaultCurrentDirectoryInExePath="
if %ERRORLEVEL% EQU 43 goto :antigravity_relaunch
REM The session is over: remove this launch's folder (a closed tab is swept by later launches).
rmdir /s /q "%~dp0launch\%KV_ID%" >nul 2>&1
exit /b 0
:antigravity_relaunch
node "%~dp0configure-antigravity.js" run %KV_ID% --relaunch
goto :antigravity_shell

:codex_paint
REM The same instant ANSI repaint as the Claude path (phase 2), in its own scope.
setlocal enabledelayedexpansion
set "BG_RGB="
set "FG_RGB="
if /i "!TERMINAL_COLOR!"=="kivun" ( set "BG_RGB=200;230;255" & set "FG_RGB=12;12;12" )
if /i "!TERMINAL_COLOR!"=="dark"  ( set "BG_RGB=30;30;30"    & set "FG_RGB=242;242;242" )
if /i "!TERMINAL_COLOR!"=="black" ( set "BG_RGB=12;12;12"    & set "FG_RGB=242;242;242" )
if /i "!TERMINAL_COLOR!"=="white" ( set "BG_RGB=255;255;255" & set "FG_RGB=12;12;12" )
if not defined BG_RGB if "!TERMINAL_COLOR:~0,1!"=="#" call :resolve_hex "!TERMINAL_COLOR!"
if defined BG_RGB (
    for /f %%a in ('echo prompt $E ^| cmd') do set "ESC=%%a"
    <nul set /p="!ESC![48;2;!BG_RGB!m!ESC![38;2;!FG_RGB!m"
    cls
)
endlocal
exit /b
