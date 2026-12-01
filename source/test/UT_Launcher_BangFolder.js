// A folder whose name holds "!" opens with Claude in that folder, from a right-click and from the
// picker, and the Windows Terminal tab carries its full name. (Codex, Copilot and Antigravity already
// handle it: UT_Launch_RightClickArgvExact, UT_LauncherCopilot_FolderNames.)
// The fallback cases run without Windows Terminal, with Claude as a .cmd, so they also run on a PC
// whose Smart App Control blocks the compiled stand-ins; the tab case uses the wt.exe stand-in.
'use strict';
const test = require('./standin-guard').test;   // skips a test that needs stand-in programs where Smart App Control blocks them
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const h = require('./launcher/harness');

const LAUNCHER = fs.readFileSync(process.env.KIVUN_LAUNCHER_UNDER_TEST || path.join(h.SOURCE, 'claudecode-launchpad.bat'), 'utf8');
const NAMES = ['a!b', 'x!y!z', '!lead', 'bang! & (paren) 100% ^hat'];

// One fallback launch; returns the folder the real Claude (a .cmd on PATH) ran in, or null.
function fallback(id, setup, args) {
  const d = h.makeSandbox(id, LAUNCHER);
  fs.copyFileSync(path.join(h.SOURCE, 'config.txt'), path.join(d.kivun, 'config.txt'));
  const log = path.join(d.root, 'claude-ran-in.txt');
  fs.writeFileSync(path.join(d.bin, 'claude.cmd'), '@cd>"' + log + '"\r\n');
  const ctx = setup(d);
  h.runBat(path.join(d.kivun, 'claudecode-launchpad.bat'), args(d, ctx), { cwd: d.user, env: h.baseEnv(d) });
  return { ctx, ranIn: fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim() : null };
}
const folder = (d, name) => { const p = path.join(d.work, name); fs.mkdirSync(p, { recursive: true }); return p; };

test('UT_Launcher_BangFolder_RightClick: OPEN-CLAUDE and a folder alone start Claude in a folder named with "!"', () => {
  NAMES.forEach((name, i) => {
    for (const entry of [['OPEN-CLAUDE'], []]) {
      const r = fallback('BF01-' + i + '-' + entry.length, d => ({ p: folder(d, name) }), (d, c) => entry.concat([c.p]));
      assert.strictEqual(r.ranIn, r.ctx.p, name + ' ' + entry.join(''));
    }
  });
});

test('UT_Launcher_BangFolder_Picker: a picker launch (READFILE) starts Claude in a folder named with "!"', () => {
  NAMES.forEach((name, i) => {
    const r = fallback('BF02-' + i, d => {
      const p = folder(d, name);
      fs.writeFileSync(path.join(d.kivun, 'kivun-workdir.txt'), p, 'utf8');
      return { p };
    }, () => ['READFILE']);
    assert.strictEqual(r.ranIn, r.ctx.p, name);
  });
});

test('UT_Launcher_BangFolder_Tab: the Windows Terminal tab is named a!b and opens in that folder', () => {
  const d = h.makeSandbox('BF03-tab', LAUNCHER);
  fs.copyFileSync(path.join(h.SOURCE, 'config.txt'), path.join(d.kivun, 'config.txt'));
  fs.copyFileSync(path.join(h.buildStandIns(), 'wt.exe'), path.join(d.bin, 'wt.exe'));
  fs.writeFileSync(path.join(d.bin, 'claude.cmd'), '@rem phase 1 only checks that Claude is installed\r\n');
  const p = folder(d, 'a!b');
  h.runBat(path.join(d.kivun, 'claudecode-launchpad.bat'), [p], { cwd: d.user, env: h.baseEnv(d) });
  const wt = h.readStandIns(d.log).filter(r => r.name === 'wt');
  assert.strictEqual(wt.length, 1);
  const a = wt[0].args;
  assert.strictEqual(a[a.indexOf('--title') + 1], '\u200Ba!b\u200B');   // the invisible marks of the Claude tab title
  assert.strictEqual(a[a.indexOf('-d') + 1], p);
});
