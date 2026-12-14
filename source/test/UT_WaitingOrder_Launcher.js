// The launcher's part of numbering the tabs that wait (docs/REQUIREMENTS-waiting-order.md, WO6, WO8, WO9).
// The first tests read the launcher; the rest run claudecode-launchpad.bat in a sealed folder with the stand-in
// claude.exe and wt.exe and look at what Windows Terminal and Claude Code were handed.
'use strict';
const nodeTest = require('node:test');
const test = require('./standin-guard').test;   // skips where Smart App Control blocks the stand-in programs
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const h = require('./launcher/harness');

const LAUNCHER = fs.readFileSync(process.env.KIVUN_LAUNCHER_UNDER_TEST || path.join(h.SOURCE, 'claudecode-launchpad.bat'), 'utf8');
const TEMPLATE = fs.readFileSync(path.join(h.SOURCE, 'config.txt'), 'utf8');
const RUN = LAUNCHER.slice(LAUNCHER.search(/^:run_claude\b/m));   // the label, not the goto
const Z = '​';
const code = s => s.split(/\r?\n/).filter(l => !/^\s*REM\b/i.test(l) && !/^\s*::/.test(l));

nodeTest('UT_WaitingOrder_Launcher_OtherAgents (WO9): Codex, Copilot and Antigravity tabs keep their name locked', () => {
  const lines = code(LAUNCHER).filter(l => /wt\.exe\b.*new-tab/i.test(l) && /--run-(codex|copilot|antigravity)\b/i.test(l));
  assert.strictEqual(lines.length, 3, 'one tab line for each of the three agents');
  for (const l of lines) assert.doesNotMatch(l, /useApplicationTitle/i, l);
});

nodeTest('UT_WaitingOrder_Launcher_TabTitle (WO6): inside the tab the launcher names it with the marked folder name', () => {
  const titles = code(RUN).filter(l => /(^|[\s(&])title\s/i.test(l));
  assert.ok(titles.some(l => new RegExp(Z + '[!%][^!%\\s]+[!%]' + Z).test(l)), 'a title command with the name between the invisible marks: ' + JSON.stringify(titles));
});

function run(id, config, withScript) {
  return h.runCase({
    id,
    setup: d => {
      fs.writeFileSync(path.join(d.kivun, 'config.txt'), config != null ? config : TEMPLATE);
      if (withScript) fs.writeFileSync(path.join(d.kivun, 'waiting-order.js'), '// stand-in: the launcher only looks for it\n');
      const p = path.join(d.work, 'project');
      fs.mkdirSync(p, { recursive: true });
      fs.writeFileSync(path.join(d.kivun, 'kivun-workdir.txt'), p, 'utf8');
    },
    args: () => ['READFILE'],
  }, LAUNCHER);
}
const tabCall = r => {
  const w = r.standIns.filter(x => x.name === 'wt' && x.args.includes('--run'));
  assert.strictEqual(w.length, 1, 'one Claude tab opened: ' + JSON.stringify(r.standIns.map(x => [x.name, x.args])));
  return w[0];
};
const claudeCall = r => {
  const c = r.standIns.filter(x => x.name === 'claude');
  assert.ok(c.length >= 1, 'claude started in the tab');
  return c[0];
};
const off = TEMPLATE.replace(/\r?\n?$/, '\r\n') + 'WAITING_ORDER=false\r\n';

test('UT_WaitingOrder_Launcher_On (WO6, WO8): on by default, the tab lets its name change and Claude Code keeps its own name off', () => {
  const r = run('wo-on', null, true);
  const w = tabCall(r);
  assert.ok(w.args.includes('--useApplicationTitle'), 'the Claude tab may be renamed: ' + JSON.stringify(w.args));
  const t = w.args[w.args.indexOf('--title') + 1];
  assert.strictEqual(t, Z + 'project' + Z, 'the tab is still named after the folder');
  const c = claudeCall(r);
  assert.strictEqual(c.env.CLAUDE_CODE_DISABLE_TERMINAL_TITLE, '1', 'Claude Code does not rename the tab');
  assert.strictEqual(c.env.LAUNCHPAD_TAB_TITLE, Z + 'project' + Z, 'the hooks get the tab\'s plain name');
});

test('UT_WaitingOrder_Launcher_Off (WO8): with WAITING_ORDER=false the tab opens exactly as before', () => {
  const r = run('wo-off', off, true);
  assert.ok(!tabCall(r).args.includes('--useApplicationTitle'), 'the name stays locked');
  const c = claudeCall(r);
  assert.strictEqual(c.env.CLAUDE_CODE_DISABLE_TERMINAL_TITLE, undefined);
  assert.strictEqual(c.env.LAUNCHPAD_TAB_TITLE, undefined);
});

test('UT_WaitingOrder_Launcher_NoScript (WO9): without waiting-order.js the tab opens exactly as before', () => {
  const r = run('wo-noscript', null, false);
  assert.ok(!tabCall(r).args.includes('--useApplicationTitle'), 'the name stays locked');
  const c = claudeCall(r);
  assert.strictEqual(c.env.CLAUDE_CODE_DISABLE_TERMINAL_TITLE, undefined);
  assert.strictEqual(c.env.LAUNCHPAD_TAB_TITLE, undefined);
});
