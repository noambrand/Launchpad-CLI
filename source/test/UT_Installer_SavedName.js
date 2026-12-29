// An update shows the program's current name in the taskbar menu (docs/REQUIREMENTS-product-name.md, PN10). The step is cut out
// of the real installer script and compiled into a small silent installer. The saved names it works on belong to a made-up
// file path in this test's own folder, so nothing Windows saved for real programs changes.
// LAUNCHPAD_SIGN_WITH=<script> signs the small installer before it runs, for a PC that blocks unsigned ones.
'use strict';
const guard = require('./standin-guard'), test = guard.test;
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const fx = require('./codex-fixture');

const NSI = process.env.KIVUN_NSI || path.resolve(fx.SOURCE, '..', 'ClaudeCode_Launchpad_CLI_Setup.nsi');
const MAKENSIS = process.env.MAKENSIS || path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'NSIS', 'makensis.exe');
const SKIP = fs.existsSync(MAKENSIS) ? false : 'makensis not found';
const KEY = 'HKCU\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\Shell\\MuiCache';
const reg = (...a) => cp.spawnSync('reg.exe', a, { encoding: 'utf8', windowsHide: true });
const saved = name => reg('query', KEY, '/v', name).status === 0;

test('UT_SavedName_Cleared (PN10): the name Windows saved for the program goes, every other saved name stays', { skip: SKIP }, () => {
  guard.check();
  const root = path.join(fx.ROOT, 'nsis-savedname');
  fx.rmrf(root);
  fs.mkdirSync(root, { recursive: true });
  const t = fs.readFileSync(NSI, 'utf8').replace(/\r\n/g, '\n');
  const m = /; --- The name Windows saved for the program [^\n]*\n([\s\S]*?); --- end of the saved name ---\n/.exec(t);
  assert.ok(m, 'the step is marked in the installer script');
  assert.ok(t.lastIndexOf('\nSection ', m.index) === t.indexOf('\nSection "!Core Components'), 'every install and update runs it');
  const exe = path.join(root, 'savedname.exe'), nsi = path.join(root, 'savedname.nsi');
  fs.writeFileSync(nsi, '\uFEFF' + ['Unicode True', 'Name "SavedName"', 'OutFile "' + exe + '"', 'RequestExecutionLevel user', 'SilentInstall silent',
    'Section', '  StrCpy $INSTDIR "' + root + '"', m[1], 'SectionEnd'].join('\r\n') + '\r\n');
  const c = cp.spawnSync(MAKENSIS, ['/V2', nsi], { encoding: 'utf8', windowsHide: true, timeout: 60000 });
  assert.strictEqual(c.status, 0, c.stdout + c.stderr);
  if (process.env.LAUNCHPAD_SIGN_WITH) assert.strictEqual(cp.spawnSync('bash', [process.env.LAUNCHPAD_SIGN_WITH, exe], { windowsHide: true, timeout: 60000 }).status, 0);
  const own = path.join(root, 'LaunchpadPicker.exe'), other = path.join(root, 'Other.exe');
  const names = [own + '.FriendlyAppName', own + '.ApplicationCompany', other + '.FriendlyAppName'];
  try {
    for (const n of names) assert.strictEqual(reg('add', KEY, '/v', n, '/t', 'REG_SZ', '/d', 'ClaudeCode Launchpad CLI Folder Picker', '/f').status, 0);
    assert.deepStrictEqual(names.map(saved), [true, true, true]);
    assert.strictEqual(cp.spawnSync(exe, [], { windowsHide: true, timeout: 30000 }).status, 0);
    assert.deepStrictEqual(names.map(saved), [false, false, true]);
  } finally { for (const n of names) reg('delete', KEY, '/v', n, '/f'); }
});
