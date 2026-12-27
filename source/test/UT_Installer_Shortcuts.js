// The shortcuts an install or update leaves (docs/REQUIREMENTS-product-name.md, PN3, PN4). The shortcut step is cut out of the
// real installer script, compiled into a small silent installer, and run on sealed folders that stand in for the desktop, the
// Start menu, Send to and the taskbar pins. Nothing touches this PC's own shortcuts, and no window opens.
'use strict';
const guard = require('./standin-guard'), test = guard.test;   // skips where Smart App Control blocks the small installer
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const fx = require('./codex-fixture');

const NSI = process.env.KIVUN_NSI || path.resolve(fx.SOURCE, '..', 'ClaudeCode_Launchpad_CLI_Setup.nsi');
const MAKENSIS = process.env.MAKENSIS || path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'NSIS', 'makensis.exe');
const SKIP = fs.existsSync(MAKENSIS) ? false : 'makensis not found (' + MAKENSIS + ')';
const NEW = 'Launchpad AI', OLD = 'ClaudeCode Launchpad CLI';

let EXE = null;
function build() {
  guard.check();
  if (EXE) return EXE;
  const t = fs.readFileSync(NSI, 'utf8').replace(/\r\n/g, '\n');
  const from = '  ; --- Shortcuts (docs\\REQUIREMENTS-product-name.md, PN3, PN4) ---\n', to = '  ; --- end of the shortcuts ---\n';
  const i = t.indexOf(from), j = t.indexOf(to);
  assert.ok(i > 0 && j > i, 'the shortcut step is marked in the installer script');
  const macro = /!macro RENAME_OLD [\s\S]*?!macroend\n/.exec(t);
  assert.ok(macro, 'RENAME_OLD');
  const step = t.slice(i, j).replace(/\$DESKTOP\b/g, '$INSTDIR\\desk').replace(/\$SMPROGRAMS\b/g, '$INSTDIR\\menu').replace(/\$SENDTO\b/g, '$INSTDIR\\sendto').replace(/\$QUICKLAUNCH\b/g, '$INSTDIR\\ql');
  const dir = path.join(fx.ROOT, 'nsis-lnk');
  fx.rmrf(dir);
  fs.mkdirSync(dir, { recursive: true });
  const exe = path.join(dir, 'lnk-test.exe'), script = path.join(dir, 'lnk-test.nsi');
  fs.writeFileSync(script, '\uFEFF' + ['Unicode True', '!include "LogicLib.nsh"', 'Name "LnkTest"', 'OutFile "' + exe + '"', 'RequestExecutionLevel user', 'SilentInstall silent', 'InstallDir "$TEMP\\unused"',
    ...t.split('\n').filter(l => /^!define (PRODUCT_NAME|OLD_PRODUCT_NAME|PRODUCT_DESCRIPTION) /.test(l)), macro[0],
    'Function .onInit', '  ReadEnvStr $INSTDIR TEST_INSTDIR', 'FunctionEnd', 'Section', step, 'SectionEnd'].join('\r\n') + '\r\n');
  const r = cp.spawnSync(MAKENSIS, ['/V2', script], { encoding: 'utf8', windowsHide: true, timeout: 120000 });
  assert.strictEqual(r.status, 0, 'makensis failed:\n' + r.stdout + r.stderr);
  return (EXE = exe);
}
function run(name, before) {
  const root = path.join(fx.ROOT, 'lnk ' + name);
  fx.rmrf(root);
  for (const d of ['desk', 'menu', 'sendto', 'ql\\User Pinned\\TaskBar']) fs.mkdirSync(path.join(root, d), { recursive: true });
  for (const f of ['LaunchpadPicker.exe', 'claude_icon.ico', 'claudecode-launchpad.bat', 'launchpad-diagnostics.cmd', 'config.txt', 'Uninstall.exe']) fs.writeFileSync(path.join(root, f), '');
  for (const f of before) { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), 'old'); }
  const r = cp.spawnSync(build(), [], { env: Object.assign({}, process.env, { TEST_INSTDIR: root }), windowsHide: true, timeout: 60000 });
  assert.strictEqual(r.status, 0);
  const ls = d => fs.readdirSync(path.join(root, d)).sort();
  return { desk: ls('desk'), menu: ls('menu'), inMenu: ls('menu\\' + NEW), sendto: ls('sendto'), pins: ls('ql\\User Pinned\\TaskBar'), target: f => fs.readFileSync(path.join(root, f)) };
}
const inMenu = ['Configuration.lnk', 'Diagnostics.lnk', 'Fix Windows Terminal Icon.lnk', NEW + '.lnk', 'Uninstall.lnk'];
const isShortcut = b => b.length > 76 && b.readUInt32LE(0) === 0x4c && (b.includes(Buffer.from('LaunchpadPicker.exe')) || b.includes(Buffer.from('LaunchpadPicker.exe', 'utf16le')));

test('UT_Shortcuts_Fresh (PN3): a new install makes one of each, named Launchpad AI, and pins nothing', { skip: SKIP }, () => {
  const s = run('fresh', []);
  assert.deepStrictEqual([s.desk, s.menu, s.inMenu, s.sendto, s.pins], [[NEW + '.lnk'], [NEW], inMenu, [NEW + '.lnk'], []]);
  assert.ok(isShortcut(s.target('desk\\' + NEW + '.lnk')));
});

test('UT_Shortcuts_Update (PN3): the old names are gone, someone else\'s icons stay', { skip: SKIP }, () => {
  const s = run('update', ['desk\\' + OLD + '.lnk', 'desk\\Kivun Terminal.lnk', 'menu\\' + OLD + '\\' + OLD + '.lnk', 'menu\\' + OLD + '\\Uninstall.lnk', 'sendto\\' + OLD + '.lnk', 'sendto\\Mail.lnk']);
  assert.deepStrictEqual([s.desk, s.menu, s.inMenu, s.sendto], [['Kivun Terminal.lnk', NEW + '.lnk'], [NEW], inMenu, [NEW + '.lnk', 'Mail.lnk']]);
  assert.ok(isShortcut(s.target('desk\\' + NEW + '.lnk')), 'written anew');
});

test('UT_Shortcuts_Both (PN3): old and new side by side end as one', { skip: SKIP }, () => {
  const s = run('both', ['desk\\' + OLD + '.lnk', 'desk\\' + NEW + '.lnk', 'menu\\' + OLD + '\\' + OLD + '.lnk', 'menu\\' + NEW + '\\' + NEW + '.lnk', 'sendto\\' + OLD + '.lnk', 'sendto\\' + NEW + '.lnk']);
  assert.deepStrictEqual([s.desk, s.menu, s.inMenu, s.sendto], [[NEW + '.lnk'], [NEW], inMenu, [NEW + '.lnk']]);
});

test('UT_Shortcuts_Pin (PN4): an old taskbar pin keeps its name and opens the picker', { skip: SKIP }, () => {
  const pin = 'ql\\User Pinned\\TaskBar\\' + OLD + '.lnk', s = run('pin', [pin]);
  assert.deepStrictEqual(s.pins, [OLD + '.lnk']);
  assert.ok(isShortcut(s.target(pin)));
});
