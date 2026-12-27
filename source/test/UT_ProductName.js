// The window, the shortcuts and the installer say Launchpad AI (docs/REQUIREMENTS-product-name.md, PN1-PN6), read from the
// sources and from the shipped LaunchpadPicker.exe. What the shortcuts really become: UT_Installer_Shortcuts.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const REPO = path.resolve(SOURCE, '..');
const read = f => fs.readFileSync(path.join(REPO, f), 'utf8').replace(/\r\n/g, '\n');
const OLD = 'ClaudeCode Launchpad CLI';

test('UT_ProductName_Windows (PN1): the picker is titled Launchpad AI, and the other windows name it', () => {
  for (const f of ['source/folder-picker.hta', 'source/folder-picker.html']) assert.match(read(f), /<title>Launchpad AI<\/title>/, f);
  for (const f of ['source/fix-wt-icon.hta', 'source/fix-wt-icon.html']) assert.match(read(f), /<title>Fix Windows Terminal Icon - Launchpad AI<\/title>/, f);
  const cs = read('picker-app/Program.cs');
  assert.match(cs, /title = "Launchpad AI";/);
  assert.match(cs, /title = "Fix Windows Terminal Icon - Launchpad AI";/);
  assert.ok(!cs.includes('"' + OLD), 'no window or message box under the old name');
});

test('UT_ProductName_ShippedProgram (PN1): the shipped LaunchpadPicker.exe carries the new title and description', () => {
  const exe = fs.readFileSync(path.join(SOURCE, 'LaunchpadPicker.exe'));
  const has = s => exe.includes(Buffer.from(s, 'utf16le'));
  assert.ok(!has(OLD + ' - Pick Folder'), 'the old title is gone');
  assert.ok(!has(OLD + ' Folder Picker'), 'the old description is gone');
  const at = exe.indexOf(Buffer.from('FileDescription', 'utf16le'));
  assert.ok(at > 0);
  assert.match(exe.slice(at, at + 90).toString('utf16le').replace(/\0+/g, '|'), /^FileDescription\|Launchpad AI\|/);
});

test('UT_ProductName_Installer (PN2, PN3, PN5): the installer and every shortcut it makes carry the name; uninstalling removes both', () => {
  const nsi = read('ClaudeCode_Launchpad_CLI_Setup.nsi');
  assert.match(nsi, /^!define PRODUCT_NAME "Launchpad AI"$/m);
  assert.match(nsi, /"FileDescription" "\$\{PRODUCT_NAME\} Setup"/);
  const made = [...nsi.matchAll(/^\s*CreateShortCut "([^"]+)"/gm)].map(m => m[1]);
  assert.ok(made.length >= 7);
  for (const s of made) assert.ok(!s.includes(OLD), s);
  const un = nsi.slice(nsi.indexOf('Section "Uninstall"'));
  for (const s of ['RMDir /r "$SMPROGRAMS\\${PRODUCT_NAME}"', 'RMDir /r "$SMPROGRAMS\\${OLD_PRODUCT_NAME}"', 'Delete "$DESKTOP\\${PRODUCT_NAME}.lnk"', 'Delete "$DESKTOP\\${OLD_PRODUCT_NAME}.lnk"',
    'Delete "$SENDTO\\${PRODUCT_NAME}.lnk"', 'Delete "$SENDTO\\${OLD_PRODUCT_NAME}.lnk"']) assert.ok(un.includes(s), 'uninstall: ' + s);
});

test('UT_ProductName_KeepsKeys (PN6): the names programs find each other by are unchanged', () => {
  assert.ok(read('picker-app/EnvProtect.cs').includes('GetBytes("ClaudeCode Launchpad CLI environment values v1")'), 'saved API keys stay readable');
  const nsi = read('ClaudeCode_Launchpad_CLI_Setup.nsi');
  assert.match(nsi, /^OutFile "ClaudeCode_Launchpad_CLI_Setup\.exe"$/m);
  assert.match(nsi, /^!define OLD_PRODUCT_NAME "ClaudeCode Launchpad CLI"$/m);
  assert.ok(nsi.includes('CurrentVersion\\Uninstall\\ClaudeCodeLaunchpad" "DisplayName"'));
  assert.ok(read('source/folder-picker.hta').includes('/^ClaudeCode_Launchpad_CLI_Setup\\.exe$/i'));
  assert.ok(read('source/claudecode-launchpad.bat').includes('wt.exe -w "ClaudeCodeLaunchpad" --maximized new-tab') && read('source/claudecode-launchpad.bat').includes('-p "ClaudeCode Launchpad CLI"'));
  for (const f of ['source/claudecode-launchpad-wt-fragment.json', 'source/claudecode-launchpad-wt-fragment-nocolor.json']) assert.match(read(f), /"name": "ClaudeCode Launchpad CLI"/, f);
});
