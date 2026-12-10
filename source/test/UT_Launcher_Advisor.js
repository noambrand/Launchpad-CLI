// The launcher's part of the Advisor choice (docs/REQUIREMENTS-advisor.md, AV2, AV3, AV5).
// Runs claudecode-launchpad.bat in a sealed folder with the stand-in claude.exe and wt.exe (Windows Terminal "opens"
// the tab by running phase 2); STANDIN_FAIL_ON makes the stand-in exit with an error when an argument equals it.
'use strict';
const test = require('./standin-guard').test;   // skips where Smart App Control blocks the stand-in programs
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const h = require('./launcher/harness');

const LAUNCHER = fs.readFileSync(process.env.KIVUN_LAUNCHER_UNDER_TEST || path.join(h.SOURCE, 'claudecode-launchpad.bat'), 'utf8');
const TEMPLATE = fs.readFileSync(path.join(h.SOURCE, 'config.txt'), 'utf8');
const PROMPT = path.join(h.SOURCE, 'advisor-prompt.txt');

function setup(flags, oneLaunch) {
  return d => {
    fs.writeFileSync(path.join(d.kivun, 'config.txt'), TEMPLATE.replace(/^CLAUDE_FLAGS=.*$/m, 'CLAUDE_FLAGS=' + flags));
    fs.copyFileSync(PROMPT, path.join(d.kivun, 'advisor-prompt.txt'));
    const p = path.join(d.work, 'project');
    fs.mkdirSync(p, { recursive: true });
    fs.writeFileSync(path.join(d.kivun, 'kivun-workdir.txt'), p, 'utf8');
    if (oneLaunch) fs.writeFileSync(path.join(d.kivun, 'kivun-claude-flags.txt'), oneLaunch, 'utf8');
  };
}
const claudeRuns = r => r.standIns.filter(x => x.name === 'claude').map(x => x.args);
const promptFileOf = args => { const i = args.indexOf('--append-system-prompt-file'); return i >= 0 ? args[i + 1] : null; };

test('UT_Launcher_Advisor_Rules (AV3): a launch with an advisor gets Launchpad\'s rules for when to ask', () => {
  const r = h.runCase({ id: 'AV1-rules', setup: setup('--model opus --effort xhigh --advisor fable', '--continue'), args: () => ['READFILE'] }, LAUNCHER);
  const runs = claudeRuns(r);
  assert.strictEqual(runs.length, 1, JSON.stringify(runs));
  const a = runs[0];
  assert.strictEqual(a[a.indexOf('--advisor') + 1], 'fable');
  assert.match(promptFileOf(a) || '', /[\\/]advisor-prompt\.txt$/);
  assert.ok(a.includes('--continue'));
});

test('UT_Launcher_Advisor_RightClick (AV2, AV3): a right-click launch uses the advisor in config.txt, with the rules', () => {
  const r = h.runCase({ id: 'AV2-rightclick', setup: setup('--model sonnet --advisor opus'),
    args: d => [path.join(d.work, 'project')] }, LAUNCHER);
  const a = claudeRuns(r)[0];
  assert.strictEqual(a[a.indexOf('--advisor') + 1], 'opus');
  assert.match(promptFileOf(a) || '', /advisor-prompt\.txt$/);
});

test('UT_Launcher_Advisor_None (AV3): no advisor, no rules added', () => {
  const r = h.runCase({ id: 'AV3-none', setup: setup('--model opus'), args: () => ['READFILE'] }, LAUNCHER);
  for (const a of claudeRuns(r)) {
    assert.ok(!a.includes('--advisor'));
    assert.strictEqual(promptFileOf(a), null);
  }
});

test('UT_Launcher_Advisor_CantStart (AV5): an advisor that can\'t start: Claude starts again without it, the conversation kept', () => {
  const r = h.runCase({ id: 'AV4-cantstart', env: { STANDIN_FAIL_ON: '--advisor' },
    setup: setup('--model opus --advisor fable', '--continue'), args: () => ['READFILE'] }, LAUNCHER);
  const runs = claudeRuns(r);
  assert.ok(runs.length >= 2 && runs.length <= 4, JSON.stringify(runs));
  assert.ok(runs[0].includes('--advisor'), 'tried with the advisor first');
  const last = runs[runs.length - 1];
  assert.ok(!last.includes('--advisor') && promptFileOf(last) === null, 'then without the advisor and its rules');
  assert.ok(last.includes('--continue'), 'the conversation choice is kept');
  assert.match(LAUNCHER, /advisor couldn't start/i, 'the launcher says so');
});

test('UT_Launcher_Advisor_NoConversation (AV5): a folder with nothing to continue keeps the advisor on the fresh start', () => {
  const r = h.runCase({ id: 'AV5-noconv', env: { STANDIN_FAIL_ON: '--continue' },
    setup: setup('--model opus --advisor fable', '--continue'), args: () => ['READFILE'] }, LAUNCHER);
  const runs = claudeRuns(r);
  const last = runs[runs.length - 1];
  assert.ok(!last.includes('--continue'), 'started fresh');
  assert.ok(last.includes('--advisor'), 'with the advisor');
  assert.strictEqual(runs.length, 2, JSON.stringify(runs));
});

test('UT_Launcher_Advisor_PromptText (AV3): the rules are Noam\'s executor prompt; the installer packs them', () => {
  const t = fs.readFileSync(PROMPT, 'utf8');
  for (const words of [/before you commit to an approach or plan/i, /same error comes back a second time/i,
    /before you say the task is done/i, /routine steps/i, /tell me about the conflict/i]) assert.match(t, words);
  const nsi = fs.readFileSync(path.join(h.REPO, 'ClaudeCode_Launchpad_CLI_Setup.nsi'), 'utf8');
  assert.match(nsi, /File "source\\advisor-prompt\.txt"/);
});
