; ClaudeCode Launchpad CLI v2.0.0 - Professional Installer
; Claude Code installer for Windows
; Encoding: UTF-8

Unicode True

; docs\REQUIREMENTS-product-name.md: the name people see, and the one the shortcuts had up to 3.24.1.
!define PRODUCT_NAME "Launchpad AI"
!define OLD_PRODUCT_NAME "ClaudeCode Launchpad CLI"
!define PRODUCT_VERSION "3.26.1"
!define PRODUCT_PUBLISHER "Noam Brand"
!define PRODUCT_WEB_SITE "https://github.com"
!define PRODUCT_DESCRIPTION "Open your projects with Claude Code, Codex, GitHub Copilot or Antigravity"
!define PRODUCT_SUBTITLE "Automatic installation, light blue terminal, folder shortcuts"
!define INSTALL_DIR "$LOCALAPPDATA\LaunchpadAI"
; v3.8.0: the folder before 3.8.0. An upgrade copies the user's settings from it, then removes it.
!define OLD_DIR "$LOCALAPPDATA\Kivun"

; Modern UI
!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "FileFunc.nsh"
!include "WinMessages.nsh"
; WinVer.nsh gives ${AtLeastWin10}, used in .onInit to warn on old Windows
; (Server 2012 R2 / 8.1 and older) that lack the modern pieces this app needs.
!include "WinVer.nsh"
; v3.3.0: Sections.nsh selects the Claude or Codex section from the agent choice;
; TextFunc.nsh reads the AGENT line of an existing config.txt.
!include "Sections.nsh"
!include "TextFunc.nsh"


; Tells every open window that the environment variables changed (docs\REQUIREMENTS-installer-no-wait.md).
; Never as one message to HWND_BROADCAST: that waits its whole timeout for every window of a program that isn't responding,
; over 7 minutes next to an Excel busy with a macro (110 windows), and SMTO_ABORTIFHUNG doesn't skip them (measured
; 2026-12-29). So: one window at a time, Explorer first (new terminals get their variables from it), and a program whose
; window doesn't answer within 2 seconds isn't asked again for its other windows.
!macro ANNOUNCE_ENVIRONMENT
  System::Store S                       ; keeps $0-$9 and $R0-$R9
  Push ""                               ; the end of the list
  StrCpy $1 0
  ${For} $5 1 5000
    System::Call 'user32::FindWindowExW(p 0, p r1, p 0, p 0) p .r1'
    ${If} $1 = 0
      ${ExitFor}
    ${EndIf}
    Push $1
  ${Next}
  FindWindow $1 "Progman"
  Push $1
  FindWindow $1 "Shell_TrayWnd"
  Push $1                               ; the last one in is the first one told
  StrCpy $3 "|"                         ; the threads that didn't answer
  ${Do}
    Pop $1
    ${If} $1 == ""
      ${ExitDo}
    ${EndIf}
    System::Call 'user32::GetWindowThreadProcessId(p r1, p 0) i .r2'
    System::Call 'shlwapi::StrStrW(w r3, w "|$2|") p .r4'
    ${If} $4 = 0
      System::Call 'user32::SendMessageTimeoutW(p r1, i ${WM_SETTINGCHANGE}, p 0, w "Environment", i 0, i 2000, *p .n) i .r4'
      ${If} $4 = 0
        StrCpy $3 "$3$2|"
      ${EndIf}
    ${EndIf}
  ${Loop}
  System::Store L
!macroend

; PN3: gives a shortcut (or the Start menu folder) of an earlier version its new name. When the new one is there already, the
; old one goes, so one remains.
!macro RENAME_OLD OLD NEW
  ${If} ${FileExists} "${OLD}"
    ${If} ${FileExists} "${NEW}"
      Delete "${OLD}"
      RMDir /r "${OLD}"
    ${Else}
      Rename "${OLD}" "${NEW}"
    ${EndIf}
  ${EndIf}
!macroend

; Per-user install — no admin needed. Everything lands under
; %LOCALAPPDATA%\LaunchpadAI, HKCU registry, and the user's desktop.
; Previous releases requested admin and wrote to HKLM/HKCR; that broke
; under "over-the-shoulder" UAC because $LOCALAPPDATA then resolved to
; the elevating admin's profile, not the invoking user's. Fixed v2.6.4.
RequestExecutionLevel user

; Installer settings
Name "${PRODUCT_NAME}"
OutFile "ClaudeCode_Launchpad_CLI_Setup.exe"
InstallDir "${INSTALL_DIR}"
ShowInstDetails show

; Version info
VIProductVersion "3.26.1.0"
VIAddVersionKey "ProductName" "${PRODUCT_NAME}"
VIAddVersionKey "ProductVersion" "${PRODUCT_VERSION}"
VIAddVersionKey "CompanyName" "${PRODUCT_PUBLISHER}"
VIAddVersionKey "FileDescription" "${PRODUCT_NAME} Setup"
VIAddVersionKey "FileVersion" "3.26.1.0"
VIAddVersionKey "LegalCopyright" "(C) 2026 ${PRODUCT_PUBLISHER}"

; Modern UI Configuration
!define MUI_ABORTWARNING
!define MUI_ICON "source\claude_icon.ico"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_BITMAP_NOSTRETCH
!define MUI_WELCOMEFINISHPAGE_BITMAP_NOSTRETCH

; Welcome page
!define MUI_WELCOMEPAGE_TITLE "Welcome to ${PRODUCT_NAME}"
!define MUI_WELCOMEPAGE_TEXT "This installer will set up ${PRODUCT_NAME} on your computer.$\r$\n$\r$\n${PRODUCT_DESCRIPTION}$\r$\n$\r$\nWhat will be installed:$\r$\n  - Claude Code (via Anthropic native installer)$\r$\n  - Node.js (for statusline display)$\r$\n  - Windows Terminal (recommended)$\r$\n  - Git (optional)$\r$\n$\r$\nFeatures:$\r$\n  - Light blue terminal color scheme$\r$\n  - Right-to-left layout for Hebrew/Arabic replies$\r$\n  - Folder shortcuts and right-click integration$\r$\n  - One-click launch from desktop$\r$\n$\r$\nClick Next to continue."
!insertmacro MUI_PAGE_WELCOME

; Configuration page
Page custom ConfigPage ConfigPageLeave

; Components page
; v3.6.0: ComponentsPre shows "Let Claude hand work to Codex" only when it fits this run.
!define MUI_PAGE_CUSTOMFUNCTION_PRE ComponentsPre
!insertmacro MUI_PAGE_COMPONENTS

; Directory page
!insertmacro MUI_PAGE_DIRECTORY

; Installation page
!insertmacro MUI_PAGE_INSTFILES

; Finish page
; v3.3.0: the text depends on the agent chosen on the configuration page. The Claude text is
; exactly the v3.2.2 one. Declared here because the finish page code below reads it.
Var FinishText
!define FINISH_TEXT_CLAUDE "${PRODUCT_NAME} has been installed successfully.$\r$\n$\r$\n${PRODUCT_DESCRIPTION}$\r$\n$\r$\nTIP: Pin it to your taskbar for one-click access — click Start, type '${PRODUCT_NAME}', right-click the result and choose 'Pin to taskbar'. No need to hunt for the desktop icon.$\r$\n$\r$\nYou will need an Anthropic API key to use Claude Code.$\r$\nGet one at: https://console.anthropic.com/"
!define FINISH_TEXT_CODEX "Codex is ready. When it first opens, sign in with your ChatGPT account or an OpenAI API key. On the Hooks need review screen, choose Trust all and continue to turn on Launchpad's sounds.$\r$\n$\r$\nThe Quick Start Guide explains the sandbox question Codex asks on its first run."
!define FINISH_TEXT_COPILOT "GitHub Copilot is ready. When it first opens, answer the folder trust question, then type /login if it asks you to sign in with your GitHub account.$\r$\n$\r$\nThe Quick Start Guide explains the other questions Copilot asks on its first run."
; v3.5.0 (D12). With the two check boxes the finish page shows only about five lines of this text
; (a label 195u x 40u), so it is kept that short: checked on screen. A label shows && as one &.
!define FINISH_TEXT_ANTIGRAVITY "Antigravity CLI is ready. First run: choose Google OAuth, sign in in the browser, paste the code shown. On 'Terms of Service && Data Use', press Enter to clear the tick (Google uses what you type while it is ticked), then Down, Right and Enter on Done. Answer the folder trust question."
!define MUI_FINISHPAGE_TITLE "${PRODUCT_NAME} Installation Complete!"
!define MUI_FINISHPAGE_TEXT "$FinishText"
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_TEXT "Create Desktop Shortcut"
!define MUI_FINISHPAGE_RUN_FUNCTION CreateDesktopShortcut
; Checked (V) by default so the desktop icon is created unless the user opts out.
; (Omitting MUI_FINISHPAGE_RUN_NOTCHECKED leaves the checkbox ticked.)
!define MUI_FINISHPAGE_SHOWREADME "$INSTDIR\QUICK_START.md"
!define MUI_FINISHPAGE_SHOWREADME_TEXT "View Quick Start Guide"
!define MUI_FINISHPAGE_SHOWREADME_NOTCHECKED
!insertmacro MUI_PAGE_FINISH

; Uninstaller pages
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

; Languages
!insertmacro MUI_LANGUAGE "English"

; Variables
Var ConfigLanguage
Var ConfigUsername
Var ConfigTerminalColor
; "1" when config.txt already existed before this run started (i.e. this is an
; upgrade/reinstall). Captured BEFORE any file is copied so we can PRESERVE the
; user's edited config instead of overwriting it with wizard defaults. See
; SecCore. (v2.7.6)
Var ConfigExisted
; Full path to node.exe, resolved in SecClaudeCode. The installer's OWN PATH is
; captured at launch and is STALE right after SecNodeJS installs Node this same
; run — so a bare `node ...` in the post-install steps fails on a first-time PC
; (Node not yet on our PATH), silently skipping the statusline/sound/color config.
; That was the "statusline only shows after I hand-edit settings.json on a new PC"
; bug. We call Node by full path instead. (v2.9.3)
Var NodeExe
; Command that runs Claude Code: the native claude.exe by full path when it is
; there (this process's PATH is stale right after install, same as NodeExe),
; else `cmd /c claude` so an npm-installed claude.cmd on PATH still works.
Var ClaudeCmd
; v3.3.0: the agent chosen on the configuration page, "claude", "codex", "copilot" or "antigravity". .onInit starts it
; from AGENT in an existing config.txt (missing or anything else = claude), so an upgrade,
; also a silent one, keeps the agent the PC already uses.
Var ConfigAgent
Var AgentClaudeRadio
Var AgentCodexRadio
Var AgentCodexNote
; "1" once SecCodex installed Codex and committed it as the agent (D18).
Var CodexOK
; v3.4.0: the same for GitHub Copilot CLI.
Var AgentCopilotRadio
Var AgentCopilotNote
Var CopilotOK
; v3.5.0: the same for Google Antigravity CLI.
Var AgentAntigravityRadio
Var AgentAntigravityNote
Var AntigravityOK
; v3.6.0: "Let Claude hand work to Codex". CodexPluginFits is "1" when this run leaves both Claude Code
; and Codex on the PC. CodexPluginShown is "" until the components page has decided (it stays "" in a
; silent install, which has no pages), then "1" when the tick was shown and "0" when it was hidden.
Var CodexPluginFits
Var CodexPluginShown

; Pre-install warning: remind users to finish active CLI sessions
Function .onInit
  ; Old-Windows gate (v3.0.3). This app relies on two pieces that ship with
  ; Windows 10/11 and Server 2016+ but are MISSING on Windows 8.1 / Server 2012 R2
  ; and older: the built-in `curl` download tool (used to fetch Claude) and the
  ; Edge WebView2 runtime (used to draw the folder picker). On those old systems
  ; the install "succeeds" but Claude never downloads and the picker won't open,
  ; which reads as a broken product. ${AtLeastWin10} is TRUE for Win10/11 and for
  ; Server 2016/2019/2022 (all report NT 10.0); it is FALSE for 8.1 / 2012 R2.
  ; Warn plainly and let the user abort, or continue at their own risk.
  ${IfNot} ${AtLeastWin10}
    MessageBox MB_YESNO|MB_ICONEXCLAMATION \
      "This computer is running an older version of Windows (Windows 8.1 / Server 2012 R2 or earlier).$\r$\n$\r$\n${PRODUCT_NAME} is built for Windows 10, Windows 11, and Windows Server 2016 or newer. Two things this older Windows is missing will stop it working:$\r$\n$\r$\n  - The built-in download tool 'curl', which is used to install Claude. Without it, Claude will NOT download.$\r$\n  - The Microsoft Edge WebView2 component, which draws the folder picker window. Without it, the picker will NOT open.$\r$\n$\r$\nStrongly recommended: install and run this on Windows 10, Windows 11, or Windows Server 2019/2022 instead.$\r$\n$\r$\n  - Click No to stop now (recommended).$\r$\n  - Click Yes to continue anyway (the steps above will likely fail)." \
      /SD IDNO IDYES continueOldWindows
    Abort
    continueOldWindows:
  ${EndIf}

  ; v3.15.1: no box asking to close the open sessions first: an install or update keeps them running
  ; (docs\REQUIREMENTS-update-keeps-sessions.md, UK1, UK6).

  ; v3.8.0: bring the user's settings over from the old folder before anything below reads them.
  Call CopyFromOldFolder

  ; v3.3.0: start from the agent this PC already uses (see Var ConfigAgent).
  StrCpy $ConfigAgent "claude"
  ${ConfigRead} "$INSTDIR\config.txt" "AGENT=" $0
  ${If} $0 S== "codex"
    StrCpy $ConfigAgent "codex"
  ${ElseIf} $0 S== "copilot"
    StrCpy $ConfigAgent "copilot"
  ${ElseIf} $0 S== "antigravity"
    StrCpy $ConfigAgent "antigravity"
  ${EndIf}
  Call ApplyAgentChoice
  Call ApplyCopilotChoice
  Call ApplyAntigravityChoice
FunctionEnd

; ---- v3.8.0: the move from the old folder (start) ----
; Launchpad moved from %LOCALAPPDATA%\Kivun to %LOCALAPPDATA%\LaunchpadAI (Noam, 2026-11-26).
Var CopiedTo          ; the folder the first copy went into ("" until then)
Var CopiedCreated     ; "1" when that first copy created the folder
Var IntoOldFolder     ; set by InstallingIntoOldFolder

; "1" in $IntoOldFolder when the folder being installed into is the old folder or inside it (a /D=
; or Directory page choice). Nothing is then copied, and the old folder is never removed.
Function InstallingIntoOldFolder
  Push $R0
  StrCpy $IntoOldFolder "0"
  ${If} $INSTDIR == "${OLD_DIR}"
    StrCpy $IntoOldFolder "1"
  ${Else}
    StrLen $R0 "${OLD_DIR}\"
    StrCpy $R0 $INSTDIR $R0
    ${If} $R0 == "${OLD_DIR}\"
      StrCpy $IntoOldFolder "1"
    ${EndIf}
  ${EndIf}
  Pop $R0
FunctionEnd

; While the old folder holds Launchpad's launcher and the install folder doesn't, the old one is the
; live install: copy the user's settings, profiles, records and logs across. Run in .onInit (so the
; pages start from the user's choices) and again in SecCore (CopyAgainIntoFinalFolder). A cancelled
; run copies again next time; once the install folder has its launcher nothing is copied again, so a
; left-over old folder never overwrites newer settings. One-launch folders and rate-limit state stay.
Function CopyFromOldFolder
  Call InstallingIntoOldFolder
  ${If} $IntoOldFolder == "0"
  ${AndIf} ${FileExists} "${OLD_DIR}\claudecode-launchpad.bat"
  ${AndIfNot} ${FileExists} "$INSTDIR\claudecode-launchpad.bat"
    ${If} $CopiedTo == ""
      StrCpy $CopiedTo "$INSTDIR"
      StrCpy $CopiedCreated "1"
      ${If} ${FileExists} "$INSTDIR\*.*"
        StrCpy $CopiedCreated "0"
      ${EndIf}
    ${EndIf}
    CreateDirectory "$INSTDIR"
    CopyFiles /SILENT "${OLD_DIR}\config.txt" "$INSTDIR"
    CopyFiles /SILENT "${OLD_DIR}\profiles.json" "$INSTDIR"
    CopyFiles /SILENT "${OLD_DIR}\kivun-*.txt" "$INSTDIR"
    CopyFiles /SILENT "${OLD_DIR}\kivun-*.json" "$INSTDIR"
    CopyFiles /SILENT "${OLD_DIR}\*.log" "$INSTDIR"
    CopyFiles /SILENT "${OLD_DIR}\install-log.txt" "$INSTDIR"
    CopyFiles /SILENT "${OLD_DIR}\Launchpad-Report.txt" "$INSTDIR"
    ${If} ${FileExists} "${OLD_DIR}\copilot-language\*.*"
      CopyFiles /SILENT "${OLD_DIR}\copilot-language" "$INSTDIR"
    ${EndIf}
    ClearErrors
  ${EndIf}
FunctionEnd

; SecCore, after the open Launchpad windows are closed: copy again into the final folder (the Directory
; page may have changed it, and an open picker may have saved since .onInit). A first copy that went
; into another folder, which it created, is removed.
Function CopyAgainIntoFinalFolder
  Call CopyFromOldFolder
  ${If} $CopiedTo != ""
  ${AndIf} $CopiedTo != $INSTDIR
  ${AndIf} $CopiedCreated == "1"
  ${AndIfNot} ${FileExists} "$CopiedTo\claudecode-launchpad.bat"
    RMDir /r "$CopiedTo"
  ${EndIf}
FunctionEnd

; Removes the old folder once the user's data is in the install folder: config.txt there, and
; profiles.json too when the old folder had one. Only a Launchpad install (its launcher, VERSION or
; picker), never the folder being installed into, and never Kivun-WSL (Kivun Terminal). No /REBOOTOK:
; the installer runs without admin, so nothing could wait for a restart, and NSIS would then offer one.
Function RemoveOldFolder
  Call InstallingIntoOldFolder
  ${If} $IntoOldFolder == "0"
  ${AndIf} ${FileExists} "$INSTDIR\config.txt"
    ${If} ${FileExists} "${OLD_DIR}\claudecode-launchpad.bat"
    ${OrIf} ${FileExists} "${OLD_DIR}\VERSION"
    ${OrIf} ${FileExists} "${OLD_DIR}\LaunchpadPicker.exe"
      ${IfNot} ${FileExists} "${OLD_DIR}\profiles.json"
      ${OrIf} ${FileExists} "$INSTDIR\profiles.json"
        RMDir /r "${OLD_DIR}"
      ${EndIf}
    ${EndIf}
  ${EndIf}
FunctionEnd
; ---- v3.8.0: the move from the old folder (end) ----

; Configuration page
Function ConfigPage
  !insertmacro MUI_HEADER_TEXT "Configuration" "Choose your AI agent, display name and language preference"

nsDialogs::Create 1018
  Pop $0
  ${If} $0 == error
    Abort
  ${EndIf}

  ; Display name
  ${NSD_CreateLabel} 0 0 100% 12u "Your name (for display purposes):"
  Pop $0
  ${NSD_CreateText} 0 13u 100% 12u ""
  Pop $ConfigUsername

  ; v3.3.0: the AI agent Launchpad installs and starts (D17). Claude Code is the default.
  ; v3.5.0: four agents, in two rows of two. The page is 300u x 140u: the controls below the
  ; radios moved down 3u to 11u, a little closer together, and the notes end at 140u.
  ${NSD_CreateLabel} 0 31u 100% 12u "AI agent:"
  Pop $0
  ${NSD_CreateFirstRadioButton} 0 43u 48% 12u "Claude Code (Anthropic)"
  Pop $AgentClaudeRadio
  ${NSD_CreateAdditionalRadioButton} 50% 43u 50% 12u "Codex (OpenAI)"
  Pop $AgentCodexRadio
  ${NSD_CreateAdditionalRadioButton} 0 55u 48% 12u "GitHub Copilot"
  Pop $AgentCopilotRadio
  ${NSD_CreateAdditionalRadioButton} 50% 55u 50% 12u "Antigravity (Google)"
  Pop $AgentAntigravityRadio
  ${NSD_OnClick} $AgentClaudeRadio AgentRadioClicked
  ${NSD_OnClick} $AgentCodexRadio AgentRadioClicked
  ${NSD_OnClick} $AgentCopilotRadio AgentRadioClicked
  ${NSD_OnClick} $AgentAntigravityRadio AgentRadioClicked

  ; Language selection (used by every agent; on an upgrade config.txt keeps its own)
  ${NSD_CreateLabel} 0 72u 100% 10u "Response language:"
  Pop $0

  ${NSD_CreateDropList} 0 82u 100% 200u ""
  Pop $ConfigLanguage
  ${NSD_CB_AddString} $ConfigLanguage "English"
  ${NSD_CB_AddString} $ConfigLanguage "Hebrew"
  ${NSD_CB_AddString} $ConfigLanguage "Arabic"
  ${NSD_CB_AddString} $ConfigLanguage "Persian"
  ${NSD_CB_AddString} $ConfigLanguage "Urdu"
  ${NSD_CB_AddString} $ConfigLanguage "Kurdish"
  ${NSD_CB_AddString} $ConfigLanguage "Pashto"
  ${NSD_CB_AddString} $ConfigLanguage "Sindhi"
  ${NSD_CB_AddString} $ConfigLanguage "Yiddish"
  ${NSD_CB_AddString} $ConfigLanguage "Syriac"
  ${NSD_CB_AddString} $ConfigLanguage "Dhivehi"
  ${NSD_CB_AddString} $ConfigLanguage "NKo"
  ${NSD_CB_AddString} $ConfigLanguage "Adlam"
  ${NSD_CB_AddString} $ConfigLanguage "Mandaic"
  ${NSD_CB_AddString} $ConfigLanguage "Samaritan"
  ${NSD_CB_AddString} $ConfigLanguage "Dari"
  ${NSD_CB_AddString} $ConfigLanguage "Uyghur"
  ${NSD_CB_AddString} $ConfigLanguage "Balochi"
  ${NSD_CB_AddString} $ConfigLanguage "Kashmiri"
  ${NSD_CB_AddString} $ConfigLanguage "Shahmukhi"
  ${NSD_CB_AddString} $ConfigLanguage "Azeri South"
  ${NSD_CB_AddString} $ConfigLanguage "Jawi"
  ${NSD_CB_AddString} $ConfigLanguage "Hausa Ajami"
  ${NSD_CB_AddString} $ConfigLanguage "Rohingya"
  ${NSD_CB_AddString} $ConfigLanguage "Turoyo"
  ${NSD_CB_SelectString} $ConfigLanguage "English"

  ; Terminal color theme checkbox
  ${NSD_CreateCheckbox} 0 99u 100% 12u "Apply the light-blue terminal theme (recommended)"
  Pop $ConfigTerminalColor
  ${NSD_Check} $ConfigTerminalColor

  ; Shown only while Codex is selected.
  ${NSD_CreateLabel} 0 113u 100% 27u "Codex is a large download (about 500 MB). Codex shows Hebrew and Arabic left to right. Right-to-left display works only with Claude Code."
  Pop $AgentCodexNote
  ; Shown only while Copilot is selected.
  ${NSD_CreateLabel} 0 113u 100% 27u "GitHub Copilot is a download of about 170 MB, and needs Node.js 22 or newer and a GitHub account with Copilot. Copilot shows Hebrew and Arabic left to right. Right-to-left display works only with Claude Code."
  Pop $AgentCopilotNote
  ; Shown only while Antigravity is selected. D12: the data-use tick, before the first launch.
  ; A label shows && as one &.
  ${NSD_CreateLabel} 0 113u 100% 27u "Antigravity is a download of about 225 MB and needs a Google account. On its 'Terms of Service && Data Use' screen, press Enter to clear the tick (Google uses what you type while it is ticked), then the Down arrow, the Right arrow and Enter on Done."
  Pop $AgentAntigravityNote
  ShowWindow $AgentCodexNote ${SW_HIDE}
  ShowWindow $AgentCopilotNote ${SW_HIDE}
  ShowWindow $AgentAntigravityNote ${SW_HIDE}
  ${If} $ConfigAgent == "codex"
    ${NSD_Check} $AgentCodexRadio
    ShowWindow $AgentCodexNote ${SW_SHOW}
  ${ElseIf} $ConfigAgent == "copilot"
    ${NSD_Check} $AgentCopilotRadio
    ShowWindow $AgentCopilotNote ${SW_SHOW}
  ${ElseIf} $ConfigAgent == "antigravity"
    ${NSD_Check} $AgentAntigravityRadio
    ShowWindow $AgentAntigravityNote ${SW_SHOW}
  ${Else}
    ${NSD_Check} $AgentClaudeRadio
  ${EndIf}

nsDialogs::Show
FunctionEnd

Function ConfigPageLeave
  ${NSD_GetText} $ConfigLanguage $ConfigLanguage
  ${NSD_GetText} $ConfigUsername $ConfigUsername
  ${NSD_GetState} $ConfigTerminalColor $ConfigTerminalColor
  ${NSD_GetState} $AgentCodexRadio $0
  ${NSD_GetState} $AgentCopilotRadio $1
  ${NSD_GetState} $AgentAntigravityRadio $2
  ${If} $0 == ${BST_CHECKED}
    StrCpy $ConfigAgent "codex"
  ${ElseIf} $1 == ${BST_CHECKED}
    StrCpy $ConfigAgent "copilot"
  ${ElseIf} $2 == ${BST_CHECKED}
    StrCpy $ConfigAgent "antigravity"
  ${Else}
    StrCpy $ConfigAgent "claude"
  ${EndIf}
  Call ApplyAgentChoice
  Call ApplyCopilotChoice
  Call ApplyAntigravityChoice
FunctionEnd

Function AgentRadioClicked
  Pop $0
  ${NSD_GetState} $AgentCodexRadio $0
  ${If} $0 == ${BST_CHECKED}
    ShowWindow $AgentCodexNote ${SW_SHOW}
  ${Else}
    ShowWindow $AgentCodexNote ${SW_HIDE}
  ${EndIf}
  ${NSD_GetState} $AgentCopilotRadio $0
  ${If} $0 == ${BST_CHECKED}
    ShowWindow $AgentCopilotNote ${SW_SHOW}
  ${Else}
    ShowWindow $AgentCopilotNote ${SW_HIDE}
  ${EndIf}
  ${NSD_GetState} $AgentAntigravityRadio $0
  ${If} $0 == ${BST_CHECKED}
    ShowWindow $AgentAntigravityNote ${SW_SHOW}
  ${Else}
    ShowWindow $AgentAntigravityNote ${SW_HIDE}
  ${EndIf}
FunctionEnd

; Installation sections
Section "!Core Components (Required)" SecCore
  SectionIn RO  ; Read-only, cannot be deselected

  ; Hardening (v2.6.8): close any launcher window left running from a previous
  ; build BEFORE we overwrite files. An open mshta window only runs its update
  ; check once at load, so without this an upgraded user keeps seeing the OLD
  ; build's "update available" banner until they happen to relaunch. Extract
  ; the closer to the temp plugins dir so it runs even on a first install (and
  ; before $INSTDIR is touched); it is best-effort and never blocks the install.
  InitPluginsDir
  File "/oname=$PLUGINSDIR\close-launchers.js" "source\close-launchers.js"
  nsExec::Exec 'cscript.exe //B //Nologo "$PLUGINSDIR\close-launchers.js"'
  Pop $0

  ; v3.8.0: with the open windows closed, copy the user's settings from the old folder into the
  ; folder chosen on the Directory page (see CopyAgainIntoFinalFolder).
  Call CopyAgainIntoFinalFolder

  ; v2.7.6: remember whether the user already has a config.txt BEFORE we touch
  ; any files. On an upgrade we must PRESERVE it (it holds the user's language,
  ; theme, CLAUDE_FLAGS and STARTUP_CMD); only a first install gets a freshly
  ; generated one from the wizard choices. Earlier builds rewrote config.txt on
  ; every install, silently wiping these settings on every upgrade.
  StrCpy $ConfigExisted "0"
  ${If} ${FileExists} "$INSTDIR\config.txt"
    StrCpy $ConfigExisted "1"
  ${EndIf}

  SetOutPath "$INSTDIR"

  ; Copy essential files from source/
  File "source\claude_icon.ico"
  ; config.txt: only lay down the template on a FIRST install. On an upgrade the
  ; existing file is the user's edited config and is preserved (the regenerate
  ; block below is likewise skipped). v2.7.6.
  ${If} $ConfigExisted == "0"
    File "source\config.txt"
  ${EndIf}
  File "source\claudecode-launchpad.bat"
  ; v3.0.0: the folder picker is now a SIGNED native program
  ; (LaunchpadPicker.exe) that hosts the same UI inside the Edge WebView2
  ; control, replacing the old mshta.exe + folder-picker.hta combo that
  ; Windows Defender kept false-flagging (mshta running a local .hta is a
  ; LOLBin pattern flagged regardless of file contents or signature). The
  ; .hta is no longer shipped; folder-picker.html is generated from it at
  ; build time by picker-app\build-picker.js. WebView2 runtime ships with
  ; Windows 11 / Edge; the DLLs are Microsoft-signed support files.
  ; On upgrade from v2.x, remove the now-unused legacy HTA so no dormant .hta lingers.
  Delete "$INSTDIR\folder-picker.hta"
  ; v3.0.2: also remove the obsolete pre-WebView2 picker LAUNCHERS a v2.x upgrade
  ; left behind. Nothing current calls them, but a taskbar pin or shortcut a user
  ; made against the old build still targets folder-picker-launcher.wsf — which
  ; hunts for the folder-picker.hta we delete just above and pops the misleading
  ; "folder-picker.hta is missing - reinstall" box on every click. We repoint the
  ; known taskbar pin further below; here we clear the dead files so the old
  ; mshta/hta flow can never run again. (Delete accepts a wildcard in the filename.)
  Delete "$INSTDIR\folder-picker-launcher.wsf"
  Delete "$INSTDIR\folder-picker-launcher.vbs"
  Delete "$INSTDIR\folder-picker-launcher.js"
  Delete "$INSTDIR\folder-picker.vbs"
  Delete "$INSTDIR\folder-picker.js"
  Delete "$INSTDIR\folder-picker.hta.bak.*"
  File "source\LaunchpadPicker.exe"
  File "source\folder-picker.html"
  ; v3.3.0: helpers the picker page shares with configure-codex.js.
  File "source\agent-helpers.js"
  File "source\webview-shim.js"
  File "source\Microsoft.Web.WebView2.Core.dll"
  File "source\Microsoft.Web.WebView2.WinForms.dll"
  File "source\WebView2Loader.dll"
  ; v3.17.0: a profile's environment values (API keys among them) are stored encrypted for this Windows account;
  ; values an earlier version saved in plain text are encrypted now (docs/REQUIREMENTS-protected-env.md, SE3).
  nsExec::Exec '"$INSTDIR\LaunchpadPicker.exe" --protect-saved "$INSTDIR"'
  Pop $0
  File "source\write-path.js"
  File "source\write-startcmd.js"
  File "source\inject-startup-cmd.js"
  File "source\auto-continue.js"
  File "source\save-defaults.js"
  File "source\post-install.bat"
  File "source\claudecode-launchpad-wt-fragment.json"
  File "source\claudecode-launchpad-wt-fragment-nocolor.json"
  File "source\apply-wt-settings.js"
  File "source\apply-terminal-color.js"
  File "source\move-from-old-folder.js"
  File "source\dedupe-launch-tab.js"
  File "source\folder-not-found.js"
  ; v3.9.0: the picker's "Read last conversation" page (docs\REQUIREMENTS-conversation-page.md).
  File "source\conversation-page.js"
  File "source\statusline.mjs"
  File "source\statusline-usage.cjs"
  File "source\configure-statusline.js"
  File "source\configure-fast-updates.js"
  ; v3.9.0: the tab that needs you shows it (docs\REQUIREMENTS-tab-alerts.md).
  File "source\configure-tab-alerts.js"
  ; v3.13.0: keep the PC awake while Claude works or waits for its limit (docs\REQUIREMENTS-keep-awake.md).
  ; The hooks run keep-awake.js; the request itself comes from LaunchpadPicker.exe --keep-awake.
  File "source\keep-awake.js"
  File "source\configure-keep-awake.js"
  ; v3.19.0: the tabs that wait for you show a green or yellow dot and the hour (docs\REQUIREMENTS-waiting-order.md).
  ; The hooks run waiting-order.js; the renames come from LaunchpadPicker.exe --tab-of / --tab-titles.
  File "source\waiting-order.js"
  File "source\configure-waiting-order.js"
  ; v3.24.0: carry a conversation on in Codex and back, in the same tab (docs\REQUIREMENTS-agent-switch.md).
  File "source\agent-switch.js"
  File "source\conversation-read.js"
  File "source\configure-agent-switch.js"
  ; v3.13.0: keep the 5-hour windows running in the hours the person picks (docs\REQUIREMENTS-window-keeper.md).
  File "source\window-keeper.js"
  File "source\configure-window-keeper.js"
  ; v3.15.0: reopen the open projects after a restart (docs\REQUIREMENTS-reopen-after-restart.md).
  ; The launcher records each Claude Code tab; LaunchpadPicker.exe --tab-watch and --reopen do the rest.
  File "source\reopen-tabs.js"
  ; v3.14.0: the rules for when Claude asks its advisor (docs\REQUIREMENTS-advisor.md, AV3).
  File "source\advisor-prompt.txt"
  ; v3.3.0: Codex setup, launch and uninstall (Node built-ins only).
  File "source\configure-codex.js"
  ; v3.4.0: GitHub Copilot CLI setup and launch, and the script its sound hooks call.
  File "source\configure-copilot.js"
  File "source\copilot-sound.js"
  ; v3.5.0: Google Antigravity CLI setup and launch, the hook its plugin calls (copied into the plugin
  ; folder by "configure-antigravity.js install" in SecAntigravity, so it must be here first) and the
  ; status line Launchpad passes to its launches.
  File "source\configure-antigravity.js"
  File "source\antigravity-hook.js"
  File "source\antigravity-statusline.js"
  File "source\antigravity-statusline.cmd"
  ; v3.6.0: turns OpenAI's Codex add-on for Claude Code on or off (SecCodexPlugin, SecCodexPluginOff).
  File "source\configure-codex-plugin.js"
  File "source\install.cmd"
  File "source\launchpad-diagnostics.cmd"
  File "source\install-node-elevated.js"
  ; v3.0.1: the Windows Terminal icon fixer is now hosted by the same signed
  ; LaunchpadPicker.exe (page argument fix-wt-icon.html), not its own HTA - so
  ; it can't trip the mshta Defender rule either. Remove any leftover legacy HTA.
  Delete "$INSTDIR\fix-wt-icon.hta"
  File "source\fix-wt-icon.html"
  File "source\close-launchers.js"

  ; Copy the voice-alert sounds toolkit (bundled under $INSTDIR\sounds)
  SetOutPath "$INSTDIR\sounds"
  File /r "source\sounds\*.*"
  SetOutPath "$INSTDIR"

  ; Bundled Claude Code plugins (rtl-terminal: right-to-left layout for Hebrew,
  ; Arabic, Persian and Urdu replies). Cleared first so files a newer upstream
  ; release drops don't linger. Registered with Claude in SecClaudeCode.
  RMDir /r "$INSTDIR\plugins"
  SetOutPath "$INSTDIR\plugins"
  File /r /x tests /x *.sha256 /x *.upstream "source\plugins\*.*"
  SetOutPath "$INSTDIR"

  ; Copy documentation
  File "source\FIX_WT_ICON_README.txt"
  File "README.md"
  File "THIRD-PARTY-NOTICES.md"
  File "docs\QUICK_START.md"
  File "docs\CHANGELOG.md"

  ; Create config.txt with user preferences — FIRST INSTALL ONLY. On an upgrade
  ; we keep the user's existing config (language, theme, CLAUDE_FLAGS,
  ; STARTUP_CMD) untouched. v2.7.6.
  ${If} $ConfigExisted == "1"
    DetailPrint "Preserving existing config.txt (user settings kept)"
  ${Else}
  Delete "$INSTDIR\config.txt"
  FileOpen $0 "$INSTDIR\config.txt" w
  FileWrite $0 "# ClaudeCode Launchpad CLI Configuration$\r$\n"
  FileWrite $0 "# Response language (used by Claude Code and Codex)$\r$\n"
  FileWrite $0 "#$\r$\n"
  FileWrite $0 "# Options: english, hebrew, arabic, persian, urdu, kurdish, pashto, sindhi, yiddish, syriac, dhivehi, nko, adlam, mandaic, samaritan, dari, uyghur, balochi, kashmiri, shahmukhi, azeri_south, jawi, hausa_ajami, rohingya, turoyo$\r$\n"
  FileWrite $0 "# Default: english$\r$\n"

  ${If} $ConfigLanguage == "Hebrew"
    FileWrite $0 "RESPONSE_LANGUAGE=hebrew$\r$\n"
  ${ElseIf} $ConfigLanguage == "Arabic"
    FileWrite $0 "RESPONSE_LANGUAGE=arabic$\r$\n"
  ${ElseIf} $ConfigLanguage == "Persian"
    FileWrite $0 "RESPONSE_LANGUAGE=persian$\r$\n"
  ${ElseIf} $ConfigLanguage == "Urdu"
    FileWrite $0 "RESPONSE_LANGUAGE=urdu$\r$\n"
  ${ElseIf} $ConfigLanguage == "Kurdish"
    FileWrite $0 "RESPONSE_LANGUAGE=kurdish$\r$\n"
  ${ElseIf} $ConfigLanguage == "Pashto"
    FileWrite $0 "RESPONSE_LANGUAGE=pashto$\r$\n"
  ${ElseIf} $ConfigLanguage == "Sindhi"
    FileWrite $0 "RESPONSE_LANGUAGE=sindhi$\r$\n"
  ${ElseIf} $ConfigLanguage == "Yiddish"
    FileWrite $0 "RESPONSE_LANGUAGE=yiddish$\r$\n"
  ${ElseIf} $ConfigLanguage == "Syriac"
    FileWrite $0 "RESPONSE_LANGUAGE=syriac$\r$\n"
  ${ElseIf} $ConfigLanguage == "Dhivehi"
    FileWrite $0 "RESPONSE_LANGUAGE=dhivehi$\r$\n"
  ${ElseIf} $ConfigLanguage == "NKo"
    FileWrite $0 "RESPONSE_LANGUAGE=nko$\r$\n"
  ${ElseIf} $ConfigLanguage == "Adlam"
    FileWrite $0 "RESPONSE_LANGUAGE=adlam$\r$\n"
  ${ElseIf} $ConfigLanguage == "Mandaic"
    FileWrite $0 "RESPONSE_LANGUAGE=mandaic$\r$\n"
  ${ElseIf} $ConfigLanguage == "Samaritan"
    FileWrite $0 "RESPONSE_LANGUAGE=samaritan$\r$\n"
  ${ElseIf} $ConfigLanguage == "Dari"
    FileWrite $0 "RESPONSE_LANGUAGE=dari$\r$\n"
  ${ElseIf} $ConfigLanguage == "Uyghur"
    FileWrite $0 "RESPONSE_LANGUAGE=uyghur$\r$\n"
  ${ElseIf} $ConfigLanguage == "Balochi"
    FileWrite $0 "RESPONSE_LANGUAGE=balochi$\r$\n"
  ${ElseIf} $ConfigLanguage == "Kashmiri"
    FileWrite $0 "RESPONSE_LANGUAGE=kashmiri$\r$\n"
  ${ElseIf} $ConfigLanguage == "Shahmukhi"
    FileWrite $0 "RESPONSE_LANGUAGE=shahmukhi$\r$\n"
  ${ElseIf} $ConfigLanguage == "Azeri South"
    FileWrite $0 "RESPONSE_LANGUAGE=azeri_south$\r$\n"
  ${ElseIf} $ConfigLanguage == "Jawi"
    FileWrite $0 "RESPONSE_LANGUAGE=jawi$\r$\n"
  ${ElseIf} $ConfigLanguage == "Hausa Ajami"
    FileWrite $0 "RESPONSE_LANGUAGE=hausa_ajami$\r$\n"
  ${ElseIf} $ConfigLanguage == "Rohingya"
    FileWrite $0 "RESPONSE_LANGUAGE=rohingya$\r$\n"
  ${ElseIf} $ConfigLanguage == "Turoyo"
    FileWrite $0 "RESPONSE_LANGUAGE=turoyo$\r$\n"
  ${Else}
    FileWrite $0 "RESPONSE_LANGUAGE=english$\r$\n"
  ${EndIf}

  FileWrite $0 "# AI agent for launches that skip the folder picker (right-click a folder, Send To):$\r$\n"
  FileWrite $0 "# empty or claude = Claude Code, codex = Codex, copilot = GitHub Copilot,$\r$\n"
  FileWrite $0 "# antigravity = Antigravity CLI. Chosen in the installer; run the installer again$\r$\n"
  FileWrite $0 "# to change it. The folder picker keeps its own choice per profile.$\r$\n"
  FileWrite $0 "AGENT=$\r$\n"

  FileWrite $0 "# Terminal background color$\r$\n"
  FileWrite $0 "#   kivun   - light blue (the default look)$\r$\n"
  FileWrite $0 "#   dark    - dark gray        black - almost black        white - white$\r$\n"
  FileWrite $0 "#   default - keep your own terminal theme (don't change it)$\r$\n"
  FileWrite $0 "#   #RRGGBB - any custom color, e.g. TERMINAL_COLOR=#1e1e2e$\r$\n"
  FileWrite $0 "# The text color is picked automatically. A change applies on next launch.$\r$\n"
  ${If} $ConfigTerminalColor == ${BST_CHECKED}
    FileWrite $0 "TERMINAL_COLOR=kivun$\r$\n"
  ${Else}
    FileWrite $0 "TERMINAL_COLOR=default$\r$\n"
  ${EndIf}

  FileWrite $0 "# Claude startup flags (optional, applied on every launch)$\r$\n"
  FileWrite $0 "# Example: CLAUDE_FLAGS=--continue --model opus --enable-auto-mode$\r$\n"
  FileWrite $0 "CLAUDE_FLAGS=$\r$\n"

  FileWrite $0 "# Default startup command auto-typed into Claude after the TUI loads$\r$\n"
  FileWrite $0 "# Example: STARTUP_CMD=/voicemode:converse$\r$\n"
  FileWrite $0 "# Leave empty to skip. Do NOT put passwords here (typed visibly).$\r$\n"
  FileWrite $0 "STARTUP_CMD=$\r$\n"

  FileWrite $0 "# Codex startup options (optional, applied on every Codex launch)$\r$\n"
  FileWrite $0 "# Example: CODEX_FLAGS=--search -s read-only$\r$\n"
  FileWrite $0 "CODEX_FLAGS=$\r$\n"
  FileWrite $0 "# First message sent to Codex on launches that skip the folder picker (optional).$\r$\n"
  FileWrite $0 "# Commands that start with / can't run at startup.$\r$\n"
  FileWrite $0 "CODEX_STARTUP_CMD=$\r$\n"
  FileWrite $0 "# GitHub Copilot startup options (optional, applied on every Copilot launch)$\r$\n"
  FileWrite $0 "# Example: COPILOT_FLAGS=--add-dir C:\docs$\r$\n"
  FileWrite $0 "COPILOT_FLAGS=$\r$\n"
  FileWrite $0 "# First message sent to Copilot on launches that skip the folder picker (optional).$\r$\n"
  FileWrite $0 "COPILOT_STARTUP_CMD=$\r$\n"
  FileWrite $0 "# Antigravity startup options (optional, applied on every Antigravity launch)$\r$\n"
  FileWrite $0 "# Example: ANTIGRAVITY_FLAGS=--mode plan$\r$\n"
  FileWrite $0 "ANTIGRAVITY_FLAGS=$\r$\n"
  FileWrite $0 "# First message sent to Antigravity on launches that skip the folder picker (optional).$\r$\n"
  FileWrite $0 "# Text that starts with / is sent to Antigravity as a message, not run as a command.$\r$\n"
  FileWrite $0 "ANTIGRAVITY_STARTUP_CMD=$\r$\n"

  FileWrite $0 "# Claude Code only (Codex never auto-continues).$\r$\n"
  FileWrite $0 "# Auto-continue when the 5-hour usage limit resets (opt-in, default off).$\r$\n"
  FileWrite $0 "# A background watcher waits past the real reset time, then focuses this$\r$\n"
  FileWrite $0 "# tab and types 'continue' once. Needs the PC awake and the tab open. It$\r$\n"
  FileWrite $0 "# does NOT bypass the limit; may spend quota on unwanted work (see README).$\r$\n"
  FileWrite $0 "# If a permission prompt is on screen at reset time the keystrokes land$\r$\n"
  FileWrite $0 "# there. --permission-mode acceptEdits helps but only auto-accepts FILE-EDIT$\r$\n"
  FileWrite $0 "# prompts; a pending command or tool prompt still receives the keys.$\r$\n"
  FileWrite $0 "AUTO_CONTINUE=false$\r$\n"
  FileWrite $0 "# Max auto-continues per run, fixed-wait fallback minutes, and quiet hours.$\r$\n"
  FileWrite $0 "AUTO_CONTINUE_MAX=5$\r$\n"
  FileWrite $0 "AUTO_CONTINUE_FALLBACK_MIN=300$\r$\n"
  FileWrite $0 "# Quiet hours 'HH:MM-HH:MM' (local); empty = none. e.g. 09:00-17:00$\r$\n"
  FileWrite $0 "AUTO_CONTINUE_QUIET=$\r$\n"
  FileWrite $0 "# Safe resume (default true): before resuming, ask Claude to re-check git/file$\r$\n"
  FileWrite $0 "# state so a half-applied edit is reconciled, not duplicated. false = bare continue.$\r$\n"
  FileWrite $0 "AUTO_CONTINUE_SAFE_RESUME=true$\r$\n"
  FileWrite $0 "# Keep the PC awake while Claude works or waits for its 5-hour limit to reset$\r$\n"
  FileWrite $0 "# (default true). Closing the lid or choosing Sleep still sleeps the PC.$\r$\n"
  FileWrite $0 "KEEP_AWAKE=true$\r$\n"
  FileWrite $0 "# When Claude reaches its usage limit, carry on in Codex by itself (default false): a summary$\r$\n"
  FileWrite $0 "# goes to OpenAI and uses your ChatGPT plan. Set it in the picker.$\r$\n"
  FileWrite $0 "SWITCH_AT_LIMIT=false$\r$\n"
  FileWrite $0 "# Number the tabs that wait for me (default true): a tab where Claude waits shows the hour$\r$\n"
  FileWrite $0 "# it started waiting and its place in line, like 13:05 (1). Set it in the picker.$\r$\n"
  FileWrite $0 "WAITING_ORDER=true$\r$\n"
  FileWrite $0 "# Reopen my open projects after a restart (default true): tabs open when Windows$\r$\n"
  FileWrite $0 "# restarts come back at the next sign-in, in their last conversation. Set it in the picker.$\r$\n"
  FileWrite $0 "REOPEN_AFTER_RESTART=true$\r$\n"
  FileWrite $0 "# Keep the 5-hour windows running (default false): in the hours below, when no window$\r$\n"
  FileWrite $0 "# runs, send Claude a one-word hi with Haiku so one starts. Set it in the picker.$\r$\n"
  FileWrite $0 "WINDOW_KEEPER=false$\r$\n"
  FileWrite $0 "WINDOW_KEEPER_HOURS=00:00-08:00$\r$\n"
  FileWrite $0 "STATUSLINE_USAGE_DETAILS=false$\r$\n"
  FileWrite $0 "STATUSLINE_USAGE_TREND_TOLERANCE=0.2$\r$\n"

  FileClose $0
  ${EndIf}

  ; Single source of truth for the self-reported version (v2.6.8). The launcher
  ; HTA reads this file first and only falls back to its hardcoded
  ; FALLBACK_VERSION when the file is absent, so the "you have vX" banner figure
  ; always matches what was actually installed - even if the HTA constant is
  ; ever left un-bumped. No trailing newline; readInstalledVersion() trims.
  Delete "$INSTDIR\VERSION"
  FileOpen $0 "$INSTDIR\VERSION" w
  FileWrite $0 "${PRODUCT_VERSION}"
  FileClose $0

  ; Write uninstaller
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  ; --- Shortcuts (docs\REQUIREMENTS-product-name.md, PN3, PN4) ---
  ; The old names are renamed first, so a desktop icon keeps its place; then each is written anew.
  !insertmacro RENAME_OLD "$DESKTOP\${OLD_PRODUCT_NAME}.lnk" "$DESKTOP\${PRODUCT_NAME}.lnk"
  !insertmacro RENAME_OLD "$SENDTO\${OLD_PRODUCT_NAME}.lnk" "$SENDTO\${PRODUCT_NAME}.lnk"
  !insertmacro RENAME_OLD "$SMPROGRAMS\${OLD_PRODUCT_NAME}" "$SMPROGRAMS\${PRODUCT_NAME}"
  !insertmacro RENAME_OLD "$SMPROGRAMS\${PRODUCT_NAME}\${OLD_PRODUCT_NAME}.lnk" "$SMPROGRAMS\${PRODUCT_NAME}\${PRODUCT_NAME}.lnk"
  CreateDirectory "$SMPROGRAMS\${PRODUCT_NAME}"
  CreateShortCut "$SMPROGRAMS\${PRODUCT_NAME}\${PRODUCT_NAME}.lnk" "$INSTDIR\LaunchpadPicker.exe" "" "$INSTDIR\claude_icon.ico" 0 SW_SHOWNORMAL "" "${PRODUCT_DESCRIPTION}"
  CreateShortCut "$SMPROGRAMS\${PRODUCT_NAME}\Configuration.lnk" "notepad.exe" "$INSTDIR\config.txt" "" 0 SW_SHOWNORMAL "" "Configure language settings"
  CreateShortCut "$SMPROGRAMS\${PRODUCT_NAME}\Diagnostics.lnk" "$INSTDIR\launchpad-diagnostics.cmd" "" "$INSTDIR\claude_icon.ico" 0 SW_SHOWNORMAL "" "Create a diagnostic report to email if something isn't working"
  ; v3.0.1: the Windows Terminal icon fixer, now the signed exe with a page arg.
  CreateShortCut "$SMPROGRAMS\${PRODUCT_NAME}\Fix Windows Terminal Icon.lnk" "$INSTDIR\LaunchpadPicker.exe" "fix-wt-icon.html" "$INSTDIR\claude_icon.ico" 0 SW_SHOWNORMAL "" "Repair the Windows Terminal taskbar icon for ${PRODUCT_NAME}"
  CreateShortCut "$SMPROGRAMS\${PRODUCT_NAME}\Uninstall.lnk" "$INSTDIR\Uninstall.exe" "" "" 0 SW_SHOWNORMAL "" "Uninstall ${PRODUCT_NAME}"

  ; Clean up THIS product's own old-name ("Kivun") ARP entry + legacy
  ; Windows Terminal fragment. HKCU keys clean reliably under user-level
  ; execution; HKLM is best-effort and will silently no-op without admin.
  ;
  ; IMPORTANT: do NOT touch "Kivun Terminal" / "KivunTerminal" entries.
  ; Those now belong to a SEPARATE, still-installed product (the WSL-based
  ; Kivun Terminal in ../kivun-terminal-wsl), which legitimately creates
  ; "$DESKTOP\Kivun Terminal.lnk" and the HKCU "...Directory\shell\KivunTerminal"
  ; right-click keys. Deleting them here was wiping that product's desktop
  ; shortcut and context menu whenever this installer ran. The two products
  ; coexist: this one uses the "ClaudeCodeLaunchpad" namespace, that one uses
  ; "KivunTerminal". Keep them strictly separate.
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Kivun"
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\Kivun"
  RMDir /r "$LOCALAPPDATA\Microsoft\Windows Terminal\Fragments\KivunTerminal"

  ; Remove any legacy SYSTEM-WIDE (HKLM) uninstall entry for THIS product, left by a
  ; pre-v2.6.4 admin install. Those installs needed admin and wrote to HKLM — and,
  ; since this is a 32-bit installer, to the 32-bit WOW6432Node view on 64-bit
  ; Windows. When we switched to per-user (HKCU) installs in v2.6.4 the old HKLM row
  ; was orphaned, so Add/Remove Programs showed a SECOND "ClaudeCode Launchpad CLI"
  ; (e.g. an old 2.4.1 next to the current per-user one). Clear both registry views.
  ; Best-effort: deleting HKLM needs admin, so a standard-user run silently no-ops.
  ; Current builds never write HKLM, so no NEW duplicate can ever appear — this only
  ; clears an old ghost, and only when we happen to be running elevated. Users who
  ; can't elevate use the standalone "Remove duplicate entry" one-click cleaner.
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\ClaudeCodeLaunchpad"
  SetRegView 64
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\ClaudeCodeLaunchpad"
  SetRegView default

  ; Create Desktop shortcut
  CreateShortCut "$DESKTOP\${PRODUCT_NAME}.lnk" "$INSTDIR\LaunchpadPicker.exe" "" "$INSTDIR\claude_icon.ico" 0 SW_SHOWNORMAL "" "${PRODUCT_DESCRIPTION}"

  ; v3.0.2: repair a stale TASKBAR PIN from a pre-v3.0.0 build. A user who pinned
  ; the old build has a pin whose target is:
  ;   wscript.exe "...\folder-picker-launcher.wsf"
  ; We refresh the Start-menu and Desktop shortcuts above, but Windows never lets an
  ; installer re-pin the taskbar, so that pin keeps launching the now-deleted .wsf
  ; and shows the "folder-picker.hta is missing - reinstall" box on every click. The
  ; pin is backed by a real .lnk we CAN edit — overwrite it in place to point at the
  ; signed picker. Only touch it if it already exists: never create a taskbar pin
  ; uninvited (the finish page asks the user to pin manually). $QUICKLAUNCH resolves
  ; to %APPDATA%\Microsoft\Internet Explorer\Quick Launch for the current user.
  ; NOTE: Explorer may cache the old target until the next sign-in; a fresh click
  ; after re-login (or an unpin + re-pin from the Start menu) always uses the fix.
  ; A pin made up to 3.24.1 keeps its old name: Windows gives a program no way to rename a pin (PN4).
  StrCpy $0 "$QUICKLAUNCH\User Pinned\TaskBar\${OLD_PRODUCT_NAME}.lnk"
  ${If} ${FileExists} "$0"
    CreateShortCut "$0" "$INSTDIR\LaunchpadPicker.exe" "" "$INSTDIR\claude_icon.ico" 0 SW_SHOWNORMAL "" "${PRODUCT_DESCRIPTION}"
    DetailPrint "Repointed taskbar pin to LaunchpadPicker.exe (was the retired folder-picker launcher)"
  ${EndIf}

  ; Create SendTo shortcut
  CreateShortCut "$SENDTO\${PRODUCT_NAME}.lnk" "$INSTDIR\claudecode-launchpad.bat" "" "$INSTDIR\claude_icon.ico" 0 SW_SHOWNORMAL "" "Open with ${PRODUCT_NAME}"
  ; --- end of the shortcuts ---

  ; --- The name Windows saved for the program (docs\REQUIREMENTS-product-name.md, PN10) ---
  ; Windows reads a program file's name once per path and keeps showing it in the taskbar menu, also after an update.
  DeleteRegValue HKCU "Software\Classes\Local Settings\Software\Microsoft\Windows\Shell\MuiCache" "$INSTDIR\LaunchpadPicker.exe.FriendlyAppName"
  DeleteRegValue HKCU "Software\Classes\Local Settings\Software\Microsoft\Windows\Shell\MuiCache" "$INSTDIR\LaunchpadPicker.exe.ApplicationCompany"
  ; --- end of the saved name ---

  ; Write registry for Add/Remove Programs
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ClaudeCodeLaunchpad" "DisplayName" "${PRODUCT_NAME}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ClaudeCodeLaunchpad" "DisplayVersion" "${PRODUCT_VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ClaudeCodeLaunchpad" "Publisher" "${PRODUCT_PUBLISHER}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ClaudeCodeLaunchpad" "UninstallString" "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ClaudeCodeLaunchpad" "DisplayIcon" "$INSTDIR\claude_icon.ico"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ClaudeCodeLaunchpad" "URLInfoAbout" "${PRODUCT_WEB_SITE}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ClaudeCodeLaunchpad" "HelpLink" "${PRODUCT_WEB_SITE}"
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ClaudeCodeLaunchpad" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ClaudeCodeLaunchpad" "NoRepair" 1

  ; Add right-click context menu for folders: "Open with ClaudeCode CLI"
  WriteRegStr HKCU "Software\Classes\Directory\shell\ClaudeCodeLaunchpad" "" "Open with ClaudeCode CLI"
  WriteRegStr HKCU "Software\Classes\Directory\shell\ClaudeCodeLaunchpad" "Icon" "$INSTDIR\claude_icon.ico"
  WriteRegStr HKCU "Software\Classes\Directory\shell\ClaudeCodeLaunchpad\command" "" '"$INSTDIR\claudecode-launchpad.bat" OPEN-CLAUDE "%1"'

  ; Also add to directory background (right-click inside a folder)
  WriteRegStr HKCU "Software\Classes\Directory\Background\shell\ClaudeCodeLaunchpad" "" "Open ClaudeCode CLI here"
  WriteRegStr HKCU "Software\Classes\Directory\Background\shell\ClaudeCodeLaunchpad" "Icon" "$INSTDIR\claude_icon.ico"
  WriteRegStr HKCU "Software\Classes\Directory\Background\shell\ClaudeCodeLaunchpad\command" "" '"$INSTDIR\claudecode-launchpad.bat" OPEN-CLAUDE "%V"'

  ; Install Windows Terminal fragment
  CreateDirectory "$LOCALAPPDATA\Microsoft\Windows Terminal\Fragments\ClaudeCodeLaunchpad"
  ${If} $ConfigTerminalColor == ${BST_CHECKED}
    CopyFiles /SILENT "$INSTDIR\claudecode-launchpad-wt-fragment.json" "$LOCALAPPDATA\Microsoft\Windows Terminal\Fragments\ClaudeCodeLaunchpad\claudecode-launchpad-wt-fragment.json"
  ${Else}
    CopyFiles /SILENT "$INSTDIR\claudecode-launchpad-wt-fragment-nocolor.json" "$LOCALAPPDATA\Microsoft\Windows Terminal\Fragments\ClaudeCodeLaunchpad\claudecode-launchpad-wt-fragment.json"
  ${EndIf}

  ; Set CLAUDE_CODE_STATUSLINE environment variable (per-user, persists)
  ; Per-user (HKCU\Environment) instead of system-wide (HKLM) since we no
  ; longer require admin and the install dir is in the user's profile.
  DetailPrint "Setting CLAUDE_CODE_STATUSLINE environment variable..."
  WriteRegExpandStr HKCU "Environment" "CLAUDE_CODE_STATUSLINE" "$INSTDIR\statusline.mjs"
  ; Broadcast WM_SETTINGCHANGE so running processes pick it up
  !insertmacro ANNOUNCE_ENVIRONMENT

SectionEnd

Section "!Install Node.js (Required)" SecNodeJS
  SectionIn RO  ; Read-only, cannot be deselected

  DetailPrint "Installing Node.js via install.cmd (winget, official installer fallback)..."
  ExecWait 'cmd /c "$INSTDIR\install.cmd" /node' $0
  DetailPrint "install.cmd /node exit code: $0"

  ${If} $0 == 10
    MessageBox MB_OK "Node.js could not be installed automatically: winget was missing or did not complete, and the official-installer download did not succeed.$\n$\nLog: $INSTDIR\install-log.txt$\n$\nPlease install Node.js manually from https://nodejs.org/"
  ${ElseIf} $0 == 11
    MessageBox MB_OK|MB_ICONEXCLAMATION "Node.js was not installed: the downloaded installer is not the file Node.js published, so Launchpad deleted it without running it.$\n$\nCheck the internet connection and run this installer again, or install Node.js manually from https://nodejs.org/$\n$\nLog: $INSTDIR\install-log.txt" /SD IDOK
  ${ElseIf} $0 != 0
    MessageBox MB_OK "Node.js installation may have failed (exit code: $0).$\n$\nNode.js needs administrator rights to install. If a UAC prompt appeared, make sure to approve it.$\n$\nLogs were saved to:$\n  $INSTDIR\install-log.txt$\n  $INSTDIR\node-msi.log$\n$\nYou can also install Node.js manually from https://nodejs.org/"
  ${EndIf}

  ; Verify
  nsExec::ExecToStack 'where node.exe'
  Pop $0
  ${If} $0 == 0
    DetailPrint "Node.js verified in PATH"
  ${Else}
    DetailPrint "WARNING: node.exe not found in PATH after install - may need restart"
  ${EndIf}
SectionEnd

Section "!Install Claude Code (Required)" SecClaudeCode
  SectionIn RO  ; Read-only, cannot be deselected

  ; Resolve node.exe by full path. SecNodeJS ran just before this and put Node on
  ; disk, but THIS process's PATH is stale, so `where node` / a bare `node` would
  ; miss it on a fresh install. Prefer the real path (winget + the official MSI
  ; both land in Program Files\nodejs); for a Node that was already installed
  ; elsewhere, the node.exe on our inherited PATH (ResolveNodeExe). (v2.9.3)
  Call ResolveNodeExe
  DetailPrint "Using Node at: $NodeExe"

  DetailPrint "Installing Claude Code via install.cmd..."
  ExecWait 'cmd /c "$INSTDIR\install.cmd" /claude' $0
  DetailPrint "install.cmd /claude exit code: $0"
  ; install.cmd adds %USERPROFILE%\.local\bin to the user PATH when Anthropic's
  ; installer leaves it off. Broadcast so Explorer, and every terminal opened
  ; from it, sees the new PATH without a log-out.
  !insertmacro ANNOUNCE_ENVIRONMENT

  ${If} $0 != 0
    DetailPrint "WARNING: Claude Code installation may have failed"
    MessageBox MB_OK "Claude Code installation may have failed.$\n$\nYou can install it manually from:$\nhttps://claude.ai/download"
  ${Else}
    DetailPrint "Claude Code installed successfully"
  ${EndIf}

  ; Verify
  nsExec::ExecToStack 'where claude.cmd'
  Pop $0
  ${If} $0 == 0
    DetailPrint "Claude Code verified: claude command found"
  ${Else}
    nsExec::ExecToStack 'where claude'
    Pop $0
    ${If} $0 == 0
      DetailPrint "Claude Code verified: claude command found"
    ${Else}
      DetailPrint "WARNING: claude command not found in PATH - may need restart"
    ${EndIf}
  ${EndIf}

  ; Configure statusline in Claude Code settings.json
  DetailPrint "Configuring Claude Code statusline..."
  nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-statusline.js" "$INSTDIR\statusline.mjs"'
  Pop $0
  ${If} $0 == 0
    DetailPrint "Statusline configured in Claude Code settings"
  ${Else}
    DetailPrint "WARNING: Could not configure statusline in settings (exit code: $0)"
  ${EndIf}

  ; Put Claude Code on Anthropic's current release channel.
  ; install.cmd passes `latest` when it installs Claude, but it skips that path
  ; when Claude is already present — which is most upgrades — and those machines
  ; stay on `stable`, a channel that can sit on one build for weeks. This runs on
  ; every install, writes one settings key, and downloads nothing.
  DetailPrint "Setting Claude Code to update from the current release channel..."
  nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-fast-updates.js"'
  Pop $0
  ${If} $0 == 0
    DetailPrint "Claude Code will update to each new release automatically"
  ${Else}
    DetailPrint "WARNING: Could not set the update channel (exit code: $0)"
  ${EndIf}

  ; Configure voice alerts (deploys to %USERPROFILE%\.claude\sounds and wires hooks)
  DetailPrint "Configuring Claude Code voice alerts..."
  nsExec::ExecToLog '"$NodeExe" "$INSTDIR\sounds\configure-sound-hooks.js"'
  Pop $0
  ${If} $0 == 0
    DetailPrint "Voice alerts configured in Claude Code settings"
  ${Else}
    DetailPrint "WARNING: Could not configure voice alerts (exit code: $0)"
  ${EndIf}

  ; v3.9.0: the tab that needs you shows it (docs\REQUIREMENTS-tab-alerts.md). Claude Code rings the
  ; terminal bell when it waits for you in a tab you aren't looking at; Launchpad's profile shows that as
  ; a bell on the tab and a flashing taskbar button, without a sound. Sets one key only when it is absent.
  DetailPrint "Marking the tab where Claude needs you..."
  nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-tab-alerts.js" install'
  Pop $0
  ${If} $0 == 0
    DetailPrint "The tab where Claude waits for you shows a bell"
  ${Else}
    DetailPrint "WARNING: Could not set the tab bell (exit code: $0)"
  ${EndIf}

  ; v3.13.0: keep the PC awake while Claude works or waits for its limit (docs\REQUIREMENTS-keep-awake.md).
  ; Adds Launchpad's keep-awake hooks to Claude Code's settings; every other setting stays.
  DetailPrint "Keeping the PC awake while Claude works..."
  nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-keep-awake.js" install'
  Pop $0
  ${If} $0 == 0
    DetailPrint "The PC stays awake while Claude works or waits for its limit"
  ${Else}
    DetailPrint "WARNING: Could not add the keep-awake hooks (exit code: $0)"
  ${EndIf}

  ; v3.19.0: the dot and the hour of the tabs that wait for you (docs\REQUIREMENTS-waiting-order.md, WO13).
  ; Adds Launchpad's waiting-order hooks to Claude Code's settings; every other setting stays.
  nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-waiting-order.js" install'
  Pop $0
  ${If} $0 != 0
    DetailPrint "WARNING: Could not add the waiting-order hooks (exit code: $0)"
  ${EndIf}

  ; v3.24.0: carry a conversation on in Codex and back (docs\REQUIREMENTS-agent-switch.md, AS17, AS20). Adds its hooks
  ; only on a PC where Codex is already set up; the Codex section below runs it again once it has set Codex up.
  nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-agent-switch.js" install'
  Pop $0
  ${If} $0 != 0
    DetailPrint "WARNING: Could not add the hooks for carrying on in Codex (exit code: $0)"
  ${EndIf}

  ; v3.15.0: reopen the open projects after a restart (docs\REQUIREMENTS-reopen-after-restart.md, RR10).
  ; Sets the person's own sign-in entry when REOPEN_AFTER_RESTART is on; never changes that choice.
  nsExec::ExecToLog '"$NodeExe" "$INSTDIR\reopen-tabs.js" install'
  Pop $0

  ; Register the bundled plugins folder with Claude Code and turn on rtl-terminal.
  ; Both commands are idempotent (an upgrade re-runs them harmlessly) and need no
  ; login or network. Claude reads the plugin in place from $INSTDIR\plugins, so
  ; an upgrade that replaces those files takes effect at the next session.
  StrCpy $ClaudeCmd 'cmd /c claude'
  ${If} ${FileExists} "$PROFILE\.local\bin\claude.exe"
    StrCpy $ClaudeCmd '"$PROFILE\.local\bin\claude.exe"'
  ${EndIf}
  DetailPrint "Turning on right-to-left layout (rtl-terminal plugin)..."
  nsExec::ExecToLog /TIMEOUT=120000 '$ClaudeCmd plugin marketplace add "$INSTDIR\plugins"'
  Pop $0
  ${If} $0 S== "0"
    nsExec::ExecToLog /TIMEOUT=120000 '$ClaudeCmd plugin install rtl-terminal@launchpad-plugins --scope user'
    Pop $0
  ${EndIf}
  ${If} $0 S== "0"
    DetailPrint "Right-to-left layout is on"
  ${Else}
    DetailPrint "WARNING: Could not turn on right-to-left layout (result: $0)"
  ${EndIf}

  ; Apply the Windows Terminal profile plumbing (commandline, cursor, font) —
  ; always, so a materialized profile keeps launching via our launcher no matter
  ; the theme choice.
  DetailPrint "Applying Windows Terminal profile settings..."
  nsExec::ExecToLog '"$NodeExe" "$INSTDIR\apply-wt-settings.js"'
  Pop $0

  ; Apply the terminal color from config.txt (kivun/dark/black/white/default/#hex)
  ; — always run, so an upgrade with TERMINAL_COLOR=default reliably UN-PINS any
  ; previously applied scheme (the reported "can't turn off the blue" bug).
  DetailPrint "Applying terminal color from config..."
  nsExec::ExecToLog '"$NodeExe" "$INSTDIR\apply-terminal-color.js"'
  Pop $0
SectionEnd

; v3.3.0 (D13): Claude chosen on a PC that was set to Codex switches the launcher back to
; Claude Code. Everywhere else (AGENT missing or claude) it runs nothing, so a Claude
; install or upgrade leaves config.txt exactly as v3.2.2 did.
Section "-Use Claude Code" SecAgentClaude
  ${If} $ConfigAgent == "claude"
    ${ConfigRead} "$INSTDIR\config.txt" "AGENT=" $0
    ${If} $0 S== "codex"
    ${OrIf} $0 S== "copilot"
    ${OrIf} $0 S== "antigravity"
      DetailPrint "Switching Launchpad back to Claude Code..."
      nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-codex.js" set-agent claude'
      Pop $0
      ${If} $0 S!= "0"
        MessageBox MB_OK|MB_ICONEXCLAMATION "Launchpad couldn't switch back to Claude Code because its settings file is in use.$\n$\nClose the ${PRODUCT_NAME} window, then run this installer again." /SD IDOK
      ${EndIf}
    ${EndIf}
  ${EndIf}
SectionEnd

; v3.3.0: Codex instead of Claude Code (D17). Selected only when Codex is chosen. AGENT is
; switched to codex only after the installed copy is verified (D18, handout 7.4 and 7.8).
Section /o "!Install Codex (Required)" SecCodex
  SectionIn RO
  StrCpy $CodexOK "0"

  ; Node by full path, exactly as SecClaudeCode resolves it (this process's PATH is stale).
  Call ResolveNodeExe
  DetailPrint "Using Node at: $NodeExe"

  DetailPrint "Installing Codex via install.cmd (a download of about 500 MB)..."
  ExecWait 'cmd /c ""$INSTDIR\install.cmd" /codex "$NodeExe""' $0
  DetailPrint "install.cmd /codex exit code: $0"

  ${If} $0 == 0
    ; The shared sounds only; a Codex-only PC gets no Claude settings.json.
    DetailPrint "Deploying voice alerts for Codex..."
    nsExec::ExecToLog '"$NodeExe" "$INSTDIR\sounds\configure-sound-hooks.js" --deploy-only'
    Pop $1
    DetailPrint "Configuring Codex (status line and sound hooks)..."
    nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-codex.js" install'
    Pop $1
    ${If} $1 S!= "0"
      DetailPrint "WARNING: Could not configure Codex settings (result: $1)"
    ${EndIf}
    DetailPrint "Reading the Codex model list..."
    nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-codex.js" models --bundled'
    Pop $1
  ${EndIf}

  ; Windows Terminal profile and color, as at the end of SecClaudeCode.
  DetailPrint "Applying Windows Terminal profile settings..."
  nsExec::ExecToLog '"$NodeExe" "$INSTDIR\apply-wt-settings.js"'
  Pop $1
  DetailPrint "Applying terminal color from config..."
  nsExec::ExecToLog '"$NodeExe" "$INSTDIR\apply-terminal-color.js"'
  Pop $1

  ; The one commit point: verify the copy, cache its path, then AGENT=codex.
  ${If} $0 == 0
    nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-codex.js" commit'
    Pop $1
    ${If} $1 S== "0"
      StrCpy $CodexOK "1"
      DetailPrint "Codex installed and selected"
      ; Now that Codex is set up: its hooks in Claude Code's settings (docs\REQUIREMENTS-agent-switch.md, AS20). A PC
      ; without Claude Code gets no settings.json from this.
      ${If} ${FileExists} "$PROFILE\.claude\settings.json"
        nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-agent-switch.js" install'
        Pop $1
      ${EndIf}
    ${EndIf}
  ${EndIf}

  ${If} $CodexOK != "1"
    DetailPrint "WARNING: Codex could not be installed"
    ; With another agent on this PC nothing changes (D8): Claude Code, or a verified Copilot or
    ; Antigravity (v3.5.0). On a PC with no agent, AGENT records Codex, so the launcher shows the
    ; repair message rather than trying Claude.
    StrCpy $2 "0"
    ${If} ${FileExists} "$PROFILE\.local\bin\claude.exe"
    ${OrIf} ${FileExists} "$INSTDIR\kivun-copilot-path.txt"
    ${OrIf} ${FileExists} "$INSTDIR\kivun-antigravity-path.txt"
      StrCpy $2 "1"
    ${Else}
      nsExec::ExecToStack 'where claude'
      Pop $3
      Pop $4
      ${If} $3 S== "0"
        StrCpy $2 "1"
      ${EndIf}
    ${EndIf}
    ${If} $2 == "1"
      MessageBox MB_OK|MB_ICONEXCLAMATION "Codex could not be installed, so nothing was changed: Launchpad keeps starting the AI agent it used before.$\n$\nDetails: $INSTDIR\install-log.txt$\n$\nRun this installer again to try once more." /SD IDOK
    ${Else}
      nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-codex.js" set-agent codex'
      Pop $1
      MessageBox MB_OK|MB_ICONEXCLAMATION "Codex could not be installed.$\n$\nDetails: $INSTDIR\install-log.txt$\n$\nRun this installer again to finish installing Codex. Until then, Launchpad shows a repair message instead of starting Codex." /SD IDOK
    ${EndIf}
  ${EndIf}
SectionEnd

; Right-click: one entry per agent (Noam's decision, 2026-11-05). SecCore writes Claude's on every
; install. Codex's appear once a Codex copy is verified, even when this run chose Claude, and stay
; until uninstall. A PC with only Codex gets no Claude entry: it could only show an error. Kept out
; of SecCodex, which the installer tests run for real: this writes to the real registry.
Section "-Right-click entries for Codex" SecCodexMenu
  ${If} ${FileExists} "$INSTDIR\kivun-codex-path.txt"
    WriteRegStr HKCU "Software\Classes\Directory\shell\ClaudeCodeLaunchpadCodex" "" "Open with Codex CLI"
    WriteRegStr HKCU "Software\Classes\Directory\shell\ClaudeCodeLaunchpadCodex" "Icon" "$INSTDIR\claude_icon.ico"
    WriteRegStr HKCU "Software\Classes\Directory\shell\ClaudeCodeLaunchpadCodex\command" "" '"$INSTDIR\claudecode-launchpad.bat" OPEN-CODEX "%1"'
    WriteRegStr HKCU "Software\Classes\Directory\Background\shell\ClaudeCodeLaunchpadCodex" "" "Open Codex CLI here"
    WriteRegStr HKCU "Software\Classes\Directory\Background\shell\ClaudeCodeLaunchpadCodex" "Icon" "$INSTDIR\claude_icon.ico"
    WriteRegStr HKCU "Software\Classes\Directory\Background\shell\ClaudeCodeLaunchpadCodex\command" "" '"$INSTDIR\claudecode-launchpad.bat" OPEN-CODEX "%V"'
    ${IfNot} ${FileExists} "$PROFILE\.local\bin\claude.exe"
      nsExec::ExecToStack 'where claude'
      Pop $3
      Pop $4
      ${If} $3 S!= "0"
        DeleteRegKey HKCU "Software\Classes\Directory\shell\ClaudeCodeLaunchpad"
        DeleteRegKey HKCU "Software\Classes\Directory\Background\shell\ClaudeCodeLaunchpad"
      ${EndIf}
    ${EndIf}
  ${EndIf}
SectionEnd

; v3.4.0: GitHub Copilot CLI instead of Claude Code. Built the same way as SecCodex: AGENT is switched
; to copilot only after the installed copy is verified. PowerShell 7 is not installed: Copilot works
; without it, and the launch sets the script policy npm needs for that session (configure-copilot.js).
Section /o "!Install GitHub Copilot (Required)" SecCopilot
  SectionIn RO
  StrCpy $CopilotOK "0"

  ; Node by full path, exactly as SecClaudeCode resolves it (this process's PATH is stale).
  Call ResolveNodeExe
  DetailPrint "Using Node at: $NodeExe"

  DetailPrint "Installing GitHub Copilot via install.cmd (a download of about 170 MB)..."
  ExecWait 'cmd /c ""$INSTDIR\install.cmd" /copilot "$NodeExe""' $0
  DetailPrint "install.cmd /copilot exit code: $0"

  ${If} $0 == 0
    ; The shared sounds only; a Copilot-only PC gets no Claude settings.json.
    DetailPrint "Deploying voice alerts for Copilot..."
    nsExec::ExecToLog '"$NodeExe" "$INSTDIR\sounds\configure-sound-hooks.js" --deploy-only'
    Pop $1
    DetailPrint "Configuring Copilot (sound hooks)..."
    nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-copilot.js" install'
    Pop $1
    ${If} $1 S!= "0"
      DetailPrint "WARNING: Could not configure Copilot's sound hooks (result: $1)"
    ${EndIf}
    ; Noam, 2026-11-07: two of Copilot's own status line items, unless the user already chose them.
    DetailPrint "Turning on Copilot's status line items (context and quota)..."
    nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-copilot.js" statusline'
    Pop $1
    ${If} $1 S!= "0"
      DetailPrint "WARNING: Could not turn on Copilot's status line items (result: $1)"
    ${EndIf}
    ; Noam, 2026-11-07: Copilot's "default" theme uses the terminal's own colors, so Launchpad's color
    ; shows instead of the standard theme's white. A theme the user chose stays.
    DetailPrint "Setting Copilot's theme to the terminal's own colors..."
    nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-copilot.js" theme'
    Pop $1
    ${If} $1 S!= "0"
      DetailPrint "WARNING: Could not set Copilot's theme (result: $1)"
    ${EndIf}
  ${EndIf}

  ; Windows Terminal profile and color, as at the end of SecClaudeCode.
  DetailPrint "Applying Windows Terminal profile settings..."
  nsExec::ExecToLog '"$NodeExe" "$INSTDIR\apply-wt-settings.js"'
  Pop $1
  DetailPrint "Applying terminal color from config..."
  nsExec::ExecToLog '"$NodeExe" "$INSTDIR\apply-terminal-color.js"'
  Pop $1

  ; The one commit point: verify the copy, cache its path, then AGENT=copilot.
  ${If} $0 == 0
    nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-copilot.js" commit'
    Pop $1
    ${If} $1 S== "0"
      StrCpy $CopilotOK "1"
      DetailPrint "GitHub Copilot installed and selected"
    ${EndIf}
  ${EndIf}

  ${If} $CopilotOK != "1"
    DetailPrint "WARNING: GitHub Copilot could not be installed"
    ; With another agent on this PC nothing changes. On a PC with no agent, AGENT records Copilot, so
    ; the launcher shows the repair message rather than trying Claude.
    StrCpy $2 "0"
    ${If} ${FileExists} "$PROFILE\.local\bin\claude.exe"
    ${OrIf} ${FileExists} "$INSTDIR\kivun-codex-path.txt"
    ${OrIf} ${FileExists} "$INSTDIR\kivun-antigravity-path.txt"
      StrCpy $2 "1"
    ${Else}
      nsExec::ExecToStack 'where claude'
      Pop $3
      Pop $4
      ${If} $3 S== "0"
        StrCpy $2 "1"
      ${EndIf}
    ${EndIf}
    ${If} $2 == "1"
      MessageBox MB_OK|MB_ICONEXCLAMATION "GitHub Copilot could not be installed, so nothing was changed: Launchpad keeps starting the AI agent it used before.$\n$\nDetails: $INSTDIR\install-log.txt$\n$\nIf the details say Node.js is too old, open Command Prompt and run: winget install OpenJS.NodeJS.LTS$\n$\nRun this installer again to try once more." /SD IDOK
    ${Else}
      nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-codex.js" set-agent copilot'
      Pop $1
      MessageBox MB_OK|MB_ICONEXCLAMATION "GitHub Copilot could not be installed.$\n$\nDetails: $INSTDIR\install-log.txt$\n$\nIf the details say Node.js is too old, open Command Prompt and run: winget install OpenJS.NodeJS.LTS$\n$\nRun this installer again to finish installing it. Until then, Launchpad shows a repair message instead of starting Copilot." /SD IDOK
    ${EndIf}
  ${EndIf}
SectionEnd

; Right-click: one entry per agent, as for Codex. Copilot's appear once a Copilot copy is verified, even
; when this run chose another agent, and stay until uninstall. A PC with no Claude gets no Claude entry.
; Kept out of SecCopilot, which the installer tests run for real: this writes to the real registry.
Section "-Right-click entries for Copilot" SecCopilotMenu
  ${If} ${FileExists} "$INSTDIR\kivun-copilot-path.txt"
    WriteRegStr HKCU "Software\Classes\Directory\shell\ClaudeCodeLaunchpadCopilot" "" "Open with Copilot CLI"
    WriteRegStr HKCU "Software\Classes\Directory\shell\ClaudeCodeLaunchpadCopilot" "Icon" "$INSTDIR\claude_icon.ico"
    WriteRegStr HKCU "Software\Classes\Directory\shell\ClaudeCodeLaunchpadCopilot\command" "" '"$INSTDIR\claudecode-launchpad.bat" OPEN-COPILOT "%1"'
    WriteRegStr HKCU "Software\Classes\Directory\Background\shell\ClaudeCodeLaunchpadCopilot" "" "Open Copilot CLI here"
    WriteRegStr HKCU "Software\Classes\Directory\Background\shell\ClaudeCodeLaunchpadCopilot" "Icon" "$INSTDIR\claude_icon.ico"
    WriteRegStr HKCU "Software\Classes\Directory\Background\shell\ClaudeCodeLaunchpadCopilot\command" "" '"$INSTDIR\claudecode-launchpad.bat" OPEN-COPILOT "%V"'
    ${IfNot} ${FileExists} "$PROFILE\.local\bin\claude.exe"
      nsExec::ExecToStack 'where claude'
      Pop $3
      Pop $4
      ${If} $3 S!= "0"
        DeleteRegKey HKCU "Software\Classes\Directory\shell\ClaudeCodeLaunchpad"
        DeleteRegKey HKCU "Software\Classes\Directory\Background\shell\ClaudeCodeLaunchpad"
      ${EndIf}
    ${EndIf}
  ${EndIf}
SectionEnd

; v3.5.0: Google Antigravity CLI instead of Claude Code. Built the same way as SecCopilot: AGENT is
; switched to antigravity only after the installed copy is verified. agy.exe itself needs no Node.js;
; configure-antigravity.js, which installs and checks it, does.
Section /o "!Install Antigravity CLI (Required)" SecAntigravity
  SectionIn RO
  StrCpy $AntigravityOK "0"

  ; Node by full path, exactly as SecClaudeCode resolves it (this process's PATH is stale).
  Call ResolveNodeExe
  DetailPrint "Using Node at: $NodeExe"

  DetailPrint "Installing Antigravity CLI via install.cmd (a download of about 225 MB)..."
  ExecWait 'cmd /c ""$INSTDIR\install.cmd" /antigravity "$NodeExe""' $0
  DetailPrint "install.cmd /antigravity exit code: $0"

  ${If} $0 == 0
    ; The shared sounds only; an Antigravity-only PC gets no Claude settings.json.
    DetailPrint "Deploying voice alerts for Antigravity..."
    nsExec::ExecToLog '"$NodeExe" "$INSTDIR\sounds\configure-sound-hooks.js" --deploy-only'
    Pop $1
    ; Launchpad's own plugin folder in Antigravity's settings (D8). It copies antigravity-hook.js
    ; from $INSTDIR, which SecCore has already put there.
    DetailPrint "Configuring Antigravity (sound and language hooks)..."
    nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-antigravity.js" install'
    Pop $1
    ${If} $1 S!= "0"
      DetailPrint "WARNING: Could not configure Antigravity's sound and language hooks (result: $1)"
    ${EndIf}
  ${EndIf}

  ; Windows Terminal profile and color, as at the end of SecClaudeCode.
  DetailPrint "Applying Windows Terminal profile settings..."
  nsExec::ExecToLog '"$NodeExe" "$INSTDIR\apply-wt-settings.js"'
  Pop $1
  DetailPrint "Applying terminal color from config..."
  nsExec::ExecToLog '"$NodeExe" "$INSTDIR\apply-terminal-color.js"'
  Pop $1

  ; The one commit point: verify the copy, cache its path, then AGENT=antigravity.
  ${If} $0 == 0
    nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-antigravity.js" commit'
    Pop $1
    ${If} $1 S== "0"
      StrCpy $AntigravityOK "1"
      DetailPrint "Antigravity CLI installed and selected"
    ${EndIf}
  ${EndIf}

  ${If} $AntigravityOK != "1"
    DetailPrint "WARNING: Antigravity CLI could not be installed"
    ; With another agent on this PC nothing changes. On a PC with no agent, AGENT records Antigravity,
    ; so the launcher shows the repair message rather than trying Claude.
    StrCpy $2 "0"
    ${If} ${FileExists} "$PROFILE\.local\bin\claude.exe"
    ${OrIf} ${FileExists} "$INSTDIR\kivun-codex-path.txt"
    ${OrIf} ${FileExists} "$INSTDIR\kivun-copilot-path.txt"
      StrCpy $2 "1"
    ${Else}
      nsExec::ExecToStack 'where claude'
      Pop $3
      Pop $4
      ${If} $3 S== "0"
        StrCpy $2 "1"
      ${EndIf}
    ${EndIf}
    ${If} $2 == "1"
      MessageBox MB_OK|MB_ICONEXCLAMATION "Antigravity CLI could not be installed, so nothing was changed: Launchpad keeps starting the AI agent it used before.$\n$\nDetails, and how to install it yourself: $INSTDIR\install-log.txt$\n$\nRun this installer again to try once more." /SD IDOK
    ${Else}
      nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-codex.js" set-agent antigravity'
      Pop $1
      MessageBox MB_OK|MB_ICONEXCLAMATION "Antigravity CLI could not be installed.$\n$\nDetails, and how to install it yourself: $INSTDIR\install-log.txt$\n$\nRun this installer again to finish installing it. Until then, Launchpad shows a repair message instead of starting Antigravity." /SD IDOK
    ${EndIf}
  ${EndIf}
SectionEnd

; Right-click: one entry per agent, as for Codex and Copilot. Antigravity's appear once an Antigravity
; copy is verified, even when this run chose another agent, and stay until uninstall. A PC with no Claude
; gets no Claude entry. Kept out of SecAntigravity, which the installer tests run for real: this writes
; to the real registry.
Section "-Right-click entries for Antigravity" SecAntigravityMenu
  ${If} ${FileExists} "$INSTDIR\kivun-antigravity-path.txt"
    WriteRegStr HKCU "Software\Classes\Directory\shell\ClaudeCodeLaunchpadAntigravity" "" "Open with Antigravity CLI"
    WriteRegStr HKCU "Software\Classes\Directory\shell\ClaudeCodeLaunchpadAntigravity" "Icon" "$INSTDIR\claude_icon.ico"
    WriteRegStr HKCU "Software\Classes\Directory\shell\ClaudeCodeLaunchpadAntigravity\command" "" '"$INSTDIR\claudecode-launchpad.bat" OPEN-ANTIGRAVITY "%1"'
    WriteRegStr HKCU "Software\Classes\Directory\Background\shell\ClaudeCodeLaunchpadAntigravity" "" "Open Antigravity CLI here"
    WriteRegStr HKCU "Software\Classes\Directory\Background\shell\ClaudeCodeLaunchpadAntigravity" "Icon" "$INSTDIR\claude_icon.ico"
    WriteRegStr HKCU "Software\Classes\Directory\Background\shell\ClaudeCodeLaunchpadAntigravity\command" "" '"$INSTDIR\claudecode-launchpad.bat" OPEN-ANTIGRAVITY "%V"'
    ${IfNot} ${FileExists} "$PROFILE\.local\bin\claude.exe"
      nsExec::ExecToStack 'where claude'
      Pop $3
      Pop $4
      ${If} $3 S!= "0"
        DeleteRegKey HKCU "Software\Classes\Directory\shell\ClaudeCodeLaunchpad"
        DeleteRegKey HKCU "Software\Classes\Directory\Background\shell\ClaudeCodeLaunchpad"
      ${EndIf}
    ${EndIf}
  ${EndIf}
SectionEnd

Section "Install Windows Terminal (Recommended)" SecWindowsTerminal
  DetailPrint "Installing Windows Terminal via install.cmd..."
  ExecWait 'cmd /c "$INSTDIR\install.cmd" /wt' $0
  DetailPrint "install.cmd /wt exit code: $0"

  ${If} $0 == 4
    MessageBox MB_OK "Could not install Windows Terminal automatically.$\n$\nPlease install it from the Microsoft Store:$\nSearch for 'Windows Terminal'$\n$\n${PRODUCT_NAME} will fall back to cmd.exe until Windows Terminal is installed."
  ${EndIf}
SectionEnd

Section "Install Git (Optional)" SecGit
  DetailPrint "Installing Git via install.cmd..."
  ExecWait 'cmd /c "$INSTDIR\install.cmd" /git' $0
  DetailPrint "install.cmd /git exit code: $0"

  ${If} $0 == 10
    MessageBox MB_OK "Git could not be installed automatically: winget was missing or did not complete, and the official-installer download did not succeed.$\n$\nLog: $INSTDIR\install-log.txt$\n$\nPlease install Git manually from https://git-scm.com/"
  ${ElseIf} $0 == 11
    MessageBox MB_OK|MB_ICONEXCLAMATION "Git was not installed: the downloaded installer is not the file Git for Windows published, so Launchpad deleted it without running it.$\n$\nCheck the internet connection and run this installer again, or install Git manually from https://git-scm.com/$\n$\nLog: $INSTDIR\install-log.txt" /SD IDOK
  ${ElseIf} $0 != 0
    DetailPrint "Git installation issue (exit code: $0)"
  ${EndIf}
SectionEnd

; v3.6.0: OpenAI's Codex add-on for Claude Code: in Claude, /codex:review has Codex check the work and
; /codex:rescue hands Codex a job. Launchpad's own copy (plugins\codex), changed so Claude uses Codex
; only when the user asks (docs\CODEX-ADDON.md). Runs after every agent section, so a Codex installed by
; this run is already here. Ticked by default; ComponentsPre hides it when it doesn't fit and starts it
; unticked when the user unticked it last time. A failure is only a warning.
Section "Let Claude hand work to Codex" SecCodexPlugin
  ${If} $CodexPluginShown == ""
    ; A silent install: no components page decided, so decide here as it would have.
    Call CodexPluginFits
    ${If} $CodexPluginFits != "1"
      Return
    ${EndIf}
    ${If} ${FileExists} "$INSTDIR\kivun-codex-plugin-off.txt"
      Return
    ${EndIf}
  ${EndIf}
  Call ResolveNodeExe
  DetailPrint "Setting up Claude to hand work to Codex (OpenAI's Codex add-on)..."
  nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-codex-plugin.js" install'
  Pop $0
  ${If} $0 S== "0"
    StrCpy $FinishText "Claude can now hand work to Codex: in Claude, type /codex:review or /codex:rescue.$\r$\n$\r$\n$FinishText"
  ${ElseIf} $0 S!= "3"
  ${AndIf} $0 S!= "4"
    DetailPrint "WARNING: Could not set up Claude to hand work to Codex (result: $0). Details: $INSTDIR\codex-plugin-setup.log"
  ${EndIf}
SectionEnd

; v3.6.0: the user unticked "Let Claude hand work to Codex": remember it for the next run, and take
; Launchpad's copy out if Launchpad put it in. Nothing runs when the tick was hidden, so an install
; without both agents never starts Claude or Node here.
Section "-Claude-to-Codex off" SecCodexPluginOff
  ${If} $CodexPluginShown == "1"
  ${AndIfNot} ${SectionIsSelected} ${SecCodexPlugin}
    Call ResolveNodeExe
    nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-codex-plugin.js" remove'
    Pop $0
    ${If} $0 S!= "0"
      DetailPrint "WARNING: Could not turn off Claude-to-Codex (result: $0). Details: $INSTDIR\codex-plugin-setup.log"
    ${EndIf}
  ${EndIf}
SectionEnd

; v3.8.0: the last step of a move from the old folder (every section above wrote its paths with
; $INSTDIR). move-from-old-folder.js repoints what the install doesn't write itself, Claude's status line
; and add-on catalog included, whichever AI agent was chosen; then the old folder is removed.
Section "-Move from the old folder" SecMoveOld
  Call InstallingIntoOldFolder
  ${If} $IntoOldFolder == "0"
  ${AndIf} ${FileExists} "${OLD_DIR}\claudecode-launchpad.bat"
    DetailPrint "Moving Launchpad from ${OLD_DIR} to $INSTDIR..."
    Call ResolveNodeExe
    nsExec::ExecToLog '"$NodeExe" "$INSTDIR\move-from-old-folder.js" "${OLD_DIR}" "$INSTDIR"'
    Pop $0
  ${EndIf}
  Call RemoveOldFolder
SectionEnd

; Section descriptions
!insertmacro MUI_FUNCTION_DESCRIPTION_BEGIN
  !insertmacro MUI_DESCRIPTION_TEXT ${SecCore} "Core files: launcher scripts, shortcuts, configuration, and Windows Terminal profile."
  !insertmacro MUI_DESCRIPTION_TEXT ${SecNodeJS} "Node.js runtime (required for statusline display). Skipped if already installed."
  !insertmacro MUI_DESCRIPTION_TEXT ${SecClaudeCode} "Claude Code CLI tool (installed via Anthropic native installer)."
  !insertmacro MUI_DESCRIPTION_TEXT ${SecCodex} "Codex CLI by OpenAI, installed with npm (a download of about 500 MB). Chosen on the configuration page instead of Claude Code."
  !insertmacro MUI_DESCRIPTION_TEXT ${SecCopilot} "GitHub Copilot CLI, installed with npm (a download of about 170 MB). Chosen on the configuration page instead of Claude Code."
  !insertmacro MUI_DESCRIPTION_TEXT ${SecAntigravity} "Google Antigravity CLI, installed with Google's own installer (a download of about 225 MB). Chosen on the configuration page instead of Claude Code."
  !insertmacro MUI_DESCRIPTION_TEXT ${SecWindowsTerminal} "Windows Terminal with light blue color scheme. Falls back to cmd.exe if not installed."
  !insertmacro MUI_DESCRIPTION_TEXT ${SecGit} "Git version control (optional, for development workflows)."
  !insertmacro MUI_DESCRIPTION_TEXT ${SecCodexPlugin} "OpenAI's Codex add-on for Claude Code. In Claude, type /codex:review to have Codex check the work, or /codex:rescue to hand Codex a job. Claude uses Codex only when you ask; it counts toward your Codex limits."
!insertmacro MUI_FUNCTION_DESCRIPTION_END

; v3.3.0 (D17): a Codex choice skips the Claude install and installs Codex; a Claude choice is
; exactly the v3.2.2 install. An empty section name hides the section on the components page.
Function ApplyAgentChoice
  ${If} $ConfigAgent == "codex"
    !insertmacro UnselectSection ${SecClaudeCode}
    SectionSetText ${SecClaudeCode} ""
    !insertmacro SelectSection ${SecCodex}
    SectionSetText ${SecCodex} "Install Codex (Required)"
    StrCpy $FinishText "${FINISH_TEXT_CODEX}"
  ${Else}
    !insertmacro SelectSection ${SecClaudeCode}
    SectionSetText ${SecClaudeCode} "Install Claude Code (Required)"
    !insertmacro UnselectSection ${SecCodex}
    SectionSetText ${SecCodex} ""
    StrCpy $FinishText "${FINISH_TEXT_CLAUDE}"
  ${EndIf}
FunctionEnd

; v3.4.0: a Copilot choice skips the Claude and Codex installs. Runs after ApplyAgentChoice, which
; knows only those two, and overrides what it did. A separate function, because the installer tests
; compile ApplyAgentChoice on its own.
Function ApplyCopilotChoice
  ${If} $ConfigAgent == "copilot"
    !insertmacro UnselectSection ${SecClaudeCode}
    SectionSetText ${SecClaudeCode} ""
    !insertmacro UnselectSection ${SecCodex}
    SectionSetText ${SecCodex} ""
    !insertmacro SelectSection ${SecCopilot}
    SectionSetText ${SecCopilot} "Install GitHub Copilot (Required)"
    StrCpy $FinishText "${FINISH_TEXT_COPILOT}"
  ${Else}
    !insertmacro UnselectSection ${SecCopilot}
    SectionSetText ${SecCopilot} ""
  ${EndIf}
FunctionEnd

; v3.5.0: an Antigravity choice skips the Claude, Codex and Copilot installs. Runs after
; ApplyCopilotChoice and overrides what it and ApplyAgentChoice did. A separate function, because the
; installer tests compile those two on their own. SecAntigravityMenu is selected by default and is
; never unselected: like Copilot's, the entries of an already verified copy are written on every run.
Function ApplyAntigravityChoice
  ${If} $ConfigAgent == "antigravity"
    !insertmacro UnselectSection ${SecClaudeCode}
    SectionSetText ${SecClaudeCode} ""
    !insertmacro UnselectSection ${SecCodex}
    SectionSetText ${SecCodex} ""
    !insertmacro UnselectSection ${SecCopilot}
    SectionSetText ${SecCopilot} ""
    !insertmacro SelectSection ${SecAntigravity}
    SectionSetText ${SecAntigravity} "Install Antigravity CLI (Required)"
    !insertmacro SelectSection ${SecAntigravityMenu}
    StrCpy $FinishText "${FINISH_TEXT_ANTIGRAVITY}"
  ${Else}
    !insertmacro UnselectSection ${SecAntigravity}
    SectionSetText ${SecAntigravity} ""
  ${EndIf}
FunctionEnd

; v3.6.0: "Let Claude hand work to Codex" fits when this run leaves both Claude Code and Codex on the
; PC: the agent chosen now, plus the other one already here (each install chooses one agent). Kept out
; of .onInit and ConfigPageLeave, whose Apply calls the installer tests compile on their own: the
; components page calls it (ComponentsPre), and SecCodexPlugin calls it itself in a silent install.
Function CodexPluginFits
  StrCpy $CodexPluginFits "0"
  StrCpy $R1 "0"
  ${If} $ConfigAgent == "claude"
    StrCpy $R1 "1"
  ${ElseIf} ${FileExists} "$PROFILE\.local\bin\claude.exe"
    StrCpy $R1 "1"
  ${Else}
    nsExec::ExecToStack 'where claude'
    Pop $R2
    Pop $R3
    ${If} $R2 S== "0"
      StrCpy $R1 "1"
    ${EndIf}
  ${EndIf}
  ${If} $R1 == "1"
    ${If} $ConfigAgent == "codex"
    ${OrIf} ${FileExists} "$INSTDIR\kivun-codex-path.txt"
      StrCpy $CodexPluginFits "1"
    ${EndIf}
  ${EndIf}
FunctionEnd

; v3.6.0: before the components page. Going Back to the configuration page and on again keeps the
; user's tick: the default (ticked, or unticked after an earlier untick) applies only when the tick
; is first shown.
Function ComponentsPre
  Call CodexPluginFits
  ${If} $CodexPluginFits == "1"
    ${If} $CodexPluginShown != "1"
      SectionSetText ${SecCodexPlugin} "Let Claude hand work to Codex"
      ${If} ${FileExists} "$INSTDIR\kivun-codex-plugin-off.txt"
        !insertmacro UnselectSection ${SecCodexPlugin}
      ${Else}
        !insertmacro SelectSection ${SecCodexPlugin}
      ${EndIf}
    ${EndIf}
    StrCpy $CodexPluginShown "1"
  ${Else}
    !insertmacro UnselectSection ${SecCodexPlugin}
    SectionSetText ${SecCodexPlugin} ""
    StrCpy $CodexPluginShown "0"
  ${EndIf}
FunctionEnd

; Sets $NodeExe to node.exe by full path. This process's PATH is stale right after Node is installed,
; and Windows looks for a bare program name in this installer's own folder first. So, in order: the
; three folders Node's installers use; then the first folder on PATH that holds a node.exe file,
; read from PATH here without starting any program; and only then a bare "node". A PATH entry may be
; quoted, hold %VARS% or end in "\"; an entry that is not a full path ("X:\..." or "\\server\...")
; is skipped, so an empty, "." or relative entry never points at this installer's or the current
; folder. One body for the installer (Call ResolveNodeExe) and the uninstaller (Call
; un.ResolveNodeExe). $0-$3 are kept.
!macro RESOLVE_NODE_EXE un
Function ${un}ResolveNodeExe
  ${If} ${FileExists} "$PROGRAMFILES64\nodejs\node.exe"
    StrCpy $NodeExe "$PROGRAMFILES64\nodejs\node.exe"
  ${ElseIf} ${FileExists} "$PROGRAMFILES\nodejs\node.exe"
    StrCpy $NodeExe "$PROGRAMFILES\nodejs\node.exe"
  ${ElseIf} ${FileExists} "$LOCALAPPDATA\Programs\nodejs\node.exe"
    StrCpy $NodeExe "$LOCALAPPDATA\Programs\nodejs\node.exe"
  ${Else}
    StrCpy $NodeExe "node"
    Push $0
    Push $1
    Push $2
    Push $3
    ReadEnvStr $0 PATH
    ${DoWhile} $0 != ""
      ; $1 = the entry up to the next ";", $0 = what follows it.
      StrCpy $2 0
      ${Do}
        StrCpy $3 $0 1 $2
        ${If} $3 == ""
        ${OrIf} $3 == ";"
          ${ExitDo}
        ${EndIf}
        IntOp $2 $2 + 1
      ${Loop}
      StrCpy $1 $0 $2
      IntOp $2 $2 + 1
      StrCpy $0 $0 "" $2
      StrCpy $3 $1 1
      ${If} $3 == '"'
        StrCpy $1 $1 "" 1
      ${EndIf}
      StrCpy $3 $1 "" -1
      ${If} $3 == '"'
        StrCpy $1 $1 -1
      ${EndIf}
      ExpandEnvStrings $1 $1
      StrCpy $2 $1 2 1
      StrCpy $3 $1 2
      ${If} $2 == ":\"
      ${OrIf} $3 == "\\"
        StrCpy $3 $1 "" -1
        ${If} $3 == "\"
          StrCpy $1 $1 -1
        ${EndIf}
        ${If} ${FileExists} "$1\node.exe"
        ${AndIfNot} ${FileExists} "$1\node.exe\*.*"
          StrCpy $NodeExe "$1\node.exe"
          ${ExitDo}
        ${EndIf}
      ${EndIf}
    ${Loop}
    Pop $3
    Pop $2
    Pop $1
    Pop $0
  ${EndIf}
FunctionEnd
!macroend
!insertmacro RESOLVE_NODE_EXE ""
!insertmacro RESOLVE_NODE_EXE "un."

; Desktop shortcut creation function (called from finish page)
Function CreateDesktopShortcut
  ; Do NOT delete "$DESKTOP\Kivun Terminal.lnk" — that belongs to the
  ; separate WSL Kivun Terminal product. Only create our own shortcut.
  CreateShortCut "$DESKTOP\${PRODUCT_NAME}.lnk" "$INSTDIR\LaunchpadPicker.exe" "" "$INSTDIR\claude_icon.ico" 0 SW_SHOWNORMAL "" "${PRODUCT_DESCRIPTION}"
FunctionEnd

; Uninstaller
Section "Uninstall"
  ; Close any running launcher window first so its files aren't held open
  ; while we delete $INSTDIR (best-effort; the closer is still present here,
  ; it is removed by the RMDir below). See CHANGELOG v2.6.8.
  nsExec::Exec 'cscript.exe //B //Nologo "$INSTDIR\close-launchers.js"'
  Pop $0

  ; v3.3.0: take out only what Launchpad added to Codex's settings (status line, sound hooks).
  ; The record of those additions lives in this folder, so this runs before anything is
  ; deleted; if it fails, stop here and keep the record for the next run (handout 7.8).
  ; Neither AI agent is ever uninstalled.
  ${If} ${FileExists} "$INSTDIR\kivun-codex-changes.json"
    Call un.ResolveNodeExe
    nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-codex.js" uninstall'
    Pop $0
    ${If} $0 S== "error"
      ; Node.js could not be started (it was uninstalled first), so nothing can read the record.
      ; Stopping here would block the uninstall for good; the entries left are valid Codex settings.
      MessageBox MB_OK|MB_ICONINFORMATION "Node.js is not installed, so Launchpad couldn't take its status line and sound hooks out of your Codex settings (the .codex folder in your user folder). Codex keeps working. The rest of Launchpad is removed now." /SD IDOK
    ${ElseIf} $0 S!= "0"
      MessageBox MB_OK|MB_ICONSTOP "Launchpad couldn't remove its Codex settings. Close Codex and run the uninstaller again." /SD IDOK
      Abort "Launchpad couldn't remove its Codex settings."
    ${EndIf}
  ${EndIf}

  ; v3.4.0: take the two status line items and the theme Launchpad set out of Copilot's settings.json,
  ; if they still have Launchpad's values. The record lives in this folder, so this runs before
  ; anything is deleted.
  ; Unlike Codex, a failure doesn't stop the uninstall: those are ordinary Copilot settings.
  ${If} ${FileExists} "$INSTDIR\kivun-copilot-changes.json"
    Call un.ResolveNodeExe
    nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-copilot.js" uninstall'
    Pop $0
    ${If} $0 S!= "0"
      MessageBox MB_OK|MB_ICONINFORMATION "Launchpad couldn't take its two status line items and its theme out of your Copilot settings (settings.json in the .copilot folder in your user folder). Copilot keeps working. To change them yourself, type /statusline or /settings theme in Copilot. The rest of Launchpad is removed now." /SD IDOK
    ${EndIf}
  ${EndIf}

  ; v3.9.0: put back Claude Code's preferredNotifChannel if Launchpad set it and it still reads
  ; terminal_bell. The record lives in this folder, so this runs before anything is deleted. A failure
  ; doesn't stop the uninstall: the key only makes Claude ring the terminal bell.
  ${If} ${FileExists} "$INSTDIR\kivun-claude-bell.json"
    Call un.ResolveNodeExe
    nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-tab-alerts.js" uninstall'
    Pop $0
  ${EndIf}

  ; v3.13.0: remove the window keeper's scheduled task (docs\REQUIREMENTS-window-keeper.md, WK8). No task: nothing happens.
  nsExec::ExecToLog '"$SYSDIR\schtasks.exe" /Delete /TN "ClaudeCode Launchpad\Window keeper" /F'
  Pop $0

  ; v3.13.0: take Launchpad's keep-awake hooks out of Claude Code's settings before the script they call
  ; is deleted. A failure doesn't stop the uninstall: the hook then finds no file and does nothing.
  ${If} ${FileExists} "$INSTDIR\configure-keep-awake.js"
    Call un.ResolveNodeExe
    nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-keep-awake.js" uninstall'
    Pop $0
    ; v3.19.0: take the waiting-order hooks out too (docs\REQUIREMENTS-waiting-order.md, WO13). Node was found just above.
    ${If} ${FileExists} "$INSTDIR\configure-waiting-order.js"
      nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-waiting-order.js" uninstall'
      Pop $0
    ${EndIf}
    ; v3.24.0: and the hooks for carrying on in Codex (docs\REQUIREMENTS-agent-switch.md, AS20). Node was found just above.
    ${If} ${FileExists} "$INSTDIR\configure-agent-switch.js"
      nsExec::ExecToLog '"$NodeExe" "$INSTDIR\configure-agent-switch.js" uninstall'
      Pop $0
    ${EndIf}
    ; v3.15.0: remove the sign-in entry and every record of the reopen-after-restart feature, before the script goes
    ; (docs\REQUIREMENTS-reopen-after-restart.md, RR12). Node was found just above.
    ${If} ${FileExists} "$INSTDIR\reopen-tabs.js"
      nsExec::ExecToLog '"$NodeExe" "$INSTDIR\reopen-tabs.js" uninstall'
      Pop $0
    ${EndIf}
  ${EndIf}

  ; Unregister the bundled plugins BEFORE their folder is deleted, so Claude
  ; doesn't report a missing marketplace at every start. Removing the
  ; marketplace also uninstalls rtl-terminal and clears both settings keys.
  StrCpy $ClaudeCmd 'cmd /c claude'
  ${If} ${FileExists} "$PROFILE\.local\bin\claude.exe"
    StrCpy $ClaudeCmd '"$PROFILE\.local\bin\claude.exe"'
  ${EndIf}
  nsExec::ExecToLog /TIMEOUT=60000 '$ClaudeCmd plugin marketplace remove launchpad-plugins'
  Pop $0

  ; Remove install directory
  RMDir /r "$INSTDIR"
  ; v3.8.0: an old install left in the folder before 3.8.0 (a move that didn't finish) goes too. Only
  ; when it holds Launchpad's launcher, VERSION or picker; Kivun-WSL (Kivun Terminal) is a different folder.
  ${If} $INSTDIR != "${OLD_DIR}"
    ${If} ${FileExists} "${OLD_DIR}\claudecode-launchpad.bat"
    ${OrIf} ${FileExists} "${OLD_DIR}\VERSION"
    ${OrIf} ${FileExists} "${OLD_DIR}\LaunchpadPicker.exe"
      RMDir /r "${OLD_DIR}"
    ${EndIf}
  ${EndIf}

  ; Remove Start Menu shortcuts
  RMDir /r "$SMPROGRAMS\${PRODUCT_NAME}"
  RMDir /r "$SMPROGRAMS\${OLD_PRODUCT_NAME}"

  ; Remove Desktop shortcut. Only this product's own shortcut — NOT
  ; "Kivun Terminal.lnk", which belongs to the separate WSL Kivun Terminal
  ; product and must survive uninstalling this one.
  Delete "$DESKTOP\${PRODUCT_NAME}.lnk"
  Delete "$DESKTOP\${OLD_PRODUCT_NAME}.lnk"

  ; Remove SendTo shortcut (this product only)
  Delete "$SENDTO\${PRODUCT_NAME}.lnk"
  Delete "$SENDTO\${OLD_PRODUCT_NAME}.lnk"

  ; Remove this product's own old-name ("Kivun") ARP entry + legacy WT
  ; fragment. Do NOT delete "KivunTerminal" / "Kivun Terminal" entries —
  ; they belong to the separate, still-installed WSL Kivun Terminal product.
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Kivun"
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\Kivun"
  RMDir /r "$LOCALAPPDATA\Microsoft\Windows Terminal\Fragments\KivunTerminal"

  ; Remove registry entries - Add/Remove Programs. Delete the per-user (HKCU) entry
  ; this build wrote, plus any legacy system-wide (HKLM) entry from a pre-v2.6.4
  ; admin install — in BOTH the 32-bit (default, WOW6432Node) and 64-bit views, so a
  ; clean uninstall leaves no orphaned "ClaudeCode Launchpad CLI" row behind. The
  ; HKLM deletes are best-effort (need admin; no-op otherwise).
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ClaudeCodeLaunchpad"
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\ClaudeCodeLaunchpad"
  SetRegView 64
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\ClaudeCodeLaunchpad"
  SetRegView default

  ; Remove context menu entries
  DeleteRegKey HKCU "Software\Classes\Directory\shell\ClaudeCodeLaunchpad"
  DeleteRegKey HKCU "Software\Classes\Directory\Background\shell\ClaudeCodeLaunchpad"
  DeleteRegKey HKCU "Software\Classes\Directory\shell\ClaudeCodeLaunchpadCodex"
  DeleteRegKey HKCU "Software\Classes\Directory\Background\shell\ClaudeCodeLaunchpadCodex"
  DeleteRegKey HKCU "Software\Classes\Directory\shell\ClaudeCodeLaunchpadCopilot"
  DeleteRegKey HKCU "Software\Classes\Directory\Background\shell\ClaudeCodeLaunchpadCopilot"
  DeleteRegKey HKCU "Software\Classes\Directory\shell\ClaudeCodeLaunchpadAntigravity"
  DeleteRegKey HKCU "Software\Classes\Directory\Background\shell\ClaudeCodeLaunchpadAntigravity"

  ; v3.4.0: Launchpad's one hook file in Copilot's settings folder. A plain delete, so it works with
  ; Node.js gone. Copilot itself, its sign-in and its sessions are the user's and stay.
  ReadEnvStr $0 COPILOT_HOME
  ${If} $0 == ""
    StrCpy $0 "$PROFILE\.copilot"
  ${EndIf}
  Delete "$0\hooks\launchpad-sounds.json"
  DeleteRegKey HKCR "Directory\shell\ClaudeCodeLaunchpad"
  DeleteRegKey HKCR "Directory\Background\shell\ClaudeCodeLaunchpad"

  ; v3.5.0: Launchpad's plugin folder in Antigravity's settings (D8): its four files, then the folder.
  ; Plain deletes, so it works with Node.js gone. RMDir without /r keeps the folder when the user put a
  ; file of their own in it. Antigravity itself, its sign-in and its conversations are the user's and stay.
  Delete "$PROFILE\.gemini\config\plugins\launchpad\plugin.json"
  Delete "$PROFILE\.gemini\config\plugins\launchpad\hooks.json"
  Delete "$PROFILE\.gemini\config\plugins\launchpad\hook.cmd"
  Delete "$PROFILE\.gemini\config\plugins\launchpad\antigravity-hook.js"
  RMDir "$PROFILE\.gemini\config\plugins\launchpad"

  ; Remove Windows Terminal fragment
  RMDir /r "$LOCALAPPDATA\Microsoft\Windows Terminal\Fragments\ClaudeCodeLaunchpad"

  ; Remove CLAUDE_CODE_STATUSLINE environment variable (HKCU first; the
  ; legacy HKLM SYSTEM-wide value from v2.6.3-and-older requires admin).
  DeleteRegValue HKCU "Environment" "CLAUDE_CODE_STATUSLINE"
  DeleteRegValue HKLM "SYSTEM\CurrentControlSet\Control\Session Manager\Environment" "CLAUDE_CODE_STATUSLINE"
  !insertmacro ANNOUNCE_ENVIRONMENT

SectionEnd
