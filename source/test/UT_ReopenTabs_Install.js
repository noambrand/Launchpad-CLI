// The installer, the default setting and Launchpad's own program for reopening the open projects after a restart
// (docs/REQUIREMENTS-reopen-after-restart.md, RR10, RR11, RR12).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const REPO = path.resolve(SOURCE, '..');
const NSI = fs.readFileSync(path.join(REPO, 'ClaudeCode_Launchpad_CLI_Setup.nsi'), 'utf8');
const CONFIG = fs.readFileSync(path.join(SOURCE, 'config.txt'), 'utf8');
const sectionOf = (text, name) => {
  const i = text.search(new RegExp('Section\\s+"?' + name, 'i'));
  if (i < 0) return '';
  const end = text.indexOf('SectionEnd', i);
  return text.slice(i, end < 0 ? undefined : end);
};

test('UT_ReopenTabs_Install_Ships (RR1, RR4): the installer ships reopen-tabs.js', () => {
  assert.match(NSI, /^\s*File\s+"source\\reopen-tabs\.js"/m);
});

test('UT_ReopenTabs_Install_Entry (RR10, RR12): install sets the sign-in entry by the setting; uninstall removes it and the records', () => {
  assert.match(NSI, /"\$NodeExe"\s+"\$INSTDIR\\reopen-tabs\.js"\s+install'/, 'install');
  const un = sectionOf(NSI, 'Uninstall');
  assert.ok(un, 'an uninstall section');
  assert.match(un, /reopen-tabs\.js"\s+uninstall/, 'uninstall removes the entry and the records');
  const runAt = un.search(/reopen-tabs\.js"\s+uninstall/);
  const delAt = un.search(/Delete\s+"\$INSTDIR\\reopen-tabs\.js"/);
  assert.ok(delAt < 0 || runAt < delAt, 'it runs before the script is deleted');
});

test('UT_ReopenTabs_Install_Default (RR10): config.txt turns it on, with a comment', () => {
  assert.match(CONFIG, /^REOPEN_AFTER_RESTART=true\r?$/m);
  const i = CONFIG.search(/^REOPEN_AFTER_RESTART=/m);
  assert.match(CONFIG.slice(Math.max(0, i - 400), i), /#.*(restart|reopen)/i, 'explained above the line');
});

test('UT_ReopenTabs_Install_Program (RR11): the watcher and the sign-in step are modes of Launchpad\'s own program', () => {
  const program = fs.readFileSync(path.join(REPO, 'picker-app', 'Program.cs'), 'utf8');
  assert.match(program, /"--tab-watch"/);
  assert.match(program, /"--reopen"/);
  const watch = fs.readFileSync(path.join(REPO, 'picker-app', 'TabWatch.cs'), 'utf8');
  assert.match(watch, /SessionEnding/, 'hears Windows shutting down, restarting or signing out');
  assert.match(watch, /SM_SHUTTINGDOWN|0x2000/, 'asks Windows whether it is shutting down');
  assert.doesNotMatch(watch, /powershell|wscript|mshta/i);
});
