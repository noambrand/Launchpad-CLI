@echo off
setlocal enabledelayedexpansion
title Sign and Release - ClaudeCode Launchpad CLI

REM ============================================================
REM  Signs the Windows installer with your Certum "Code Signing
REM  Individual in Cloud" certificate and uploads the SIGNED copy
REM  onto the GitHub release (replacing the unsigned one GitHub built).
REM
REM  BEFORE double-clicking: open SimplySign Desktop and log in
REM  (enter the 6-digit code from your phone). The private key lives
REM  in Certum's cloud, so signing only works while that app is
REM  logged in. See ..\..\Certification\SIGNING_GUIDE.md
REM ============================================================

set "REPO=noambrand/Launchpad-CLI"
REM The name people download, and the earlier one GitHub builds: copies up to 3.26.0 look for their update under it
REM (docs\REQUIREMENTS-product-name.md, PN7, PN8). The release carries the one signed file under both.
set "EXE=ClaudeCode_Launchpad_CLI_Setup.exe"
set "DOWNLOAD_EXE=Launchpad_AI_CLI_Setup.exe"
set "TS=http://time.certum.pl"

cd /d "%~dp0"

echo(
echo ============================================================
echo   Sign ^& publish the Windows installer  (Launchpad CLI)
echo ============================================================
echo(
echo STEP 1: Make sure SimplySign Desktop is OPEN and LOGGED IN
echo         (you entered the 6-digit code from your phone).
echo(
pause

REM ---- locate the newest x64 signtool.exe from the Windows SDK ----
REM (dir /s can't wildcard a middle path segment, so recurse for the name and
REM  filter for the x64 build; fall back to any signtool if no x64 is present.)
set "SIGNTOOL="
for /f "delims=" %%s in ('dir /b /s "C:\Program Files (x86)\Windows Kits\10\bin\signtool.exe" 2^>nul ^| findstr /i /c:"\x64\signtool"') do set "SIGNTOOL=%%s"
if not defined SIGNTOOL for /f "delims=" %%s in ('dir /b /s "C:\Program Files (x86)\Windows Kits\10\bin\signtool.exe" 2^>nul') do set "SIGNTOOL=%%s"
if not defined SIGNTOOL (
  echo ERROR: signtool.exe not found ^(Windows SDK missing^).
  goto :fail
)
echo Using signtool: %SIGNTOOL%
echo(

REM ---- find which release to sign (default: the newest DRAFT) ----
REM release.yml creates each release as a draft, which users can't see. This script signs its
REM installer and then publishes it, so the public release only ever holds the signed file.
set "TAG="
for /f "delims=" %%t in ('gh release list -R %REPO% --limit 30 --json "tagName,isDraft" --jq "map(select(.isDraft))[0].tagName // empty" 2^>nul') do set "TAG=%%t"
if "%TAG%"=="" (
  echo No draft release was found. Is 'gh' logged in, and did the release build finish?
  set /p "TAG=Type the tag to sign, for example v3.8.3, or close this window: "
)
if "%TAG%"=="" goto :fail
echo Release to sign: %TAG%
set "INPUT="
set /p "INPUT=Press ENTER to sign this one, or type a different tag: "
if not "%INPUT%"=="" set "TAG=%INPUT%"
set "IS_DRAFT="
for /f "delims=" %%d in ('gh release view "%TAG%" -R %REPO% --json isDraft --jq ".isDraft" 2^>nul') do set "IS_DRAFT=%%d"
echo Signing release: %TAG%  (draft: %IS_DRAFT%)
echo(

REM ---- work in a clean temp folder (keeps the repo tidy) ----
set "WORK=%TEMP%\ccl-signing"
if exist "%WORK%" rmdir /s /q "%WORK%"
mkdir "%WORK%"

echo Downloading the built installer from release %TAG% ...
gh release download "%TAG%" -R %REPO% -p "%EXE%" -D "%WORK%"
if not exist "%WORK%\%EXE%" (
  echo ERROR: could not download %EXE% from release %TAG%.
  goto :fail
)

echo(
echo Signing... approve the request on your phone if it asks.
"%SIGNTOOL%" sign /n "Noam Brand" /fd sha256 /tr "%TS%" /td sha256 /v "%WORK%\%EXE%"
if errorlevel 1 (
  echo(
  echo SIGNING FAILED. Most common cause: SimplySign Desktop is not
  echo logged in. Log in and run this file again.
  goto :fail
)

echo(
echo Verifying the signature...
"%SIGNTOOL%" verify /pa /v "%WORK%\%EXE%"
if errorlevel 1 (
  echo VERIFY FAILED - the signed file did not pass verification.
  goto :fail
)

echo(
echo Uploading the SIGNED installer to release %TAG% (replacing the unsigned one)...
copy /b /y "%WORK%\%EXE%" "%WORK%\%DOWNLOAD_EXE%" >nul
if errorlevel 1 (
  echo COPYING THE SIGNED FILE FAILED.
  goto :fail
)
gh release upload "%TAG%" "%WORK%\%EXE%" "%WORK%\%DOWNLOAD_EXE%" -R %REPO% --clobber
if errorlevel 1 (
  echo UPLOAD FAILED.
  goto :fail
)

REM ---- SHA256SUMS.txt: the SHA-256 of every file of the release, the signed installer included ----
REM (docs/REQUIREMENTS-protected-env.md, SE8). Made from the files as published, after signing.
echo(
echo Making SHA256SUMS.txt for release %TAG% ...
mkdir "%WORK%\all"
gh release download "%TAG%" -R %REPO% -D "%WORK%\all"
if errorlevel 1 (
  echo DOWNLOAD FOR THE CHECKSUMS FAILED.
  goto :fail
)
node "%~dp0tools\sha256sums.js" "%WORK%\all" > "%WORK%\SHA256SUMS.txt"
if errorlevel 1 (
  echo CHECKSUMS FAILED.
  goto :fail
)
type "%WORK%\SHA256SUMS.txt"
gh release upload "%TAG%" "%WORK%\SHA256SUMS.txt" -R %REPO% --clobber
if errorlevel 1 (
  echo UPLOAD OF SHA256SUMS.txt FAILED.
  goto :fail
)

REM ---- publish: only now does the draft become the public "latest" release ----
if /i "%IS_DRAFT%"=="true" (
  echo Publishing release %TAG% as the latest release...
  gh release edit "%TAG%" -R %REPO% --draft=false --latest
  if errorlevel 1 goto :publish_failed
)

REM ---- tidy up ----
rmdir /s /q "%WORK%" 2>nul

echo(
echo ============================================================
echo   DONE. %DOWNLOAD_EXE% is signed and live on release %TAG%.
echo ============================================================
echo(
pause
exit /b 0

:fail
echo(
echo *** Stopped. Nothing on GitHub was changed. See messages above. ***
echo(
pause
exit /b 1

:publish_failed
echo(
echo *** The SIGNED installer is on the draft release %TAG%, but publishing it failed. ***
echo *** Run this file again, or publish the draft on GitHub: Releases, Edit, Publish release. ***
echo(
pause
exit /b 1
