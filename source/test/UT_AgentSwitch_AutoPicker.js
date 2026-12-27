// The tick for carrying on in Codex at the limit (docs/REQUIREMENTS-agent-switch.md, AS22).
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { openPicker } = require('./picker-sim');
const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..'), ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');
const NSI = fs.readFileSync(path.join(SOURCE, '..', 'ClaudeCode_Launchpad_CLI_Setup.nsi'), 'utf8');
function open(name, line, codex) {
  const root = path.join(ROOT, 'as-autopicker', name), lp = path.join(root, 'LAD', 'LaunchpadAI'), user = path.join(root, 'User'); fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  for (const k of [lp, path.join(user, '.local', 'bin')]) fs.mkdirSync(k, { recursive: true });
  fs.writeFileSync(path.join(lp, 'config.txt'), 'RESPONSE_LANGUAGE=english\r\nCLAUDE_FLAGS=\r\n' + (line ? line + '\r\n' : '')); fs.writeFileSync(path.join(lp, 'claudecode-launchpad.bat'), '@rem\r\n'); fs.writeFileSync(path.join(user, '.local', 'bin', 'claude.exe'), '');
  if (codex) fs.writeFileSync(path.join(lp, 'kivun-codex-path.txt'), '{}');
  const p = openPicker({ hta: path.join(SOURCE, 'folder-picker.hta'), helpers: path.join(SOURCE, 'agent-helpers.js'), kivunDir: lp, env: { USERPROFILE: user, LOCALAPPDATA: path.join(root, 'LAD'), PATH: 'C:\\Windows\\System32' } });
  p.ctx.init(); p.config = () => fs.readFileSync(path.join(lp, 'config.txt'), 'utf8'); return p;
}
test('UT_AgentSwitch_AutoPicker_Off (AS22): off when nothing is set, and a click saves it at once', () => {
  const p = open('off', null, true), cb = p.el('switch-at-limit'); assert.strictEqual(cb.checked, false);
  cb.checked = true; p.ctx.onSwitchAtLimitToggle(); assert.match(p.config(), /^SWITCH_AT_LIMIT=true\r?$/m); cb.checked = false; p.ctx.onSwitchAtLimitToggle(); assert.match(p.config(), /^SWITCH_AT_LIMIT=false\r?$/m); assert.strictEqual((p.config().match(/SWITCH_AT_LIMIT/g) || []).length, 1);
  assert.strictEqual(open('on', 'SWITCH_AT_LIMIT=true', true).el('switch-at-limit').checked, true);
});
test('UT_AgentSwitch_AutoPicker_Shown (AS22): only with Codex set up', () => {
  assert.notStrictEqual(open('with', null, true).el('switch-limit-row').style.display, 'none'); assert.strictEqual(open('without', null, false).el('switch-limit-row').style.display, 'none');
});
for (const f of ['folder-picker.hta', 'folder-picker.html']) test('UT_AgentSwitch_AutoPicker_Words_' + f + ' (AS22): the tick says what is sent, where, and whose plan it uses', () => {
  const t = fs.readFileSync(path.join(SOURCE, f), 'utf8'), i = t.indexOf('id="switch-limit-row"'); assert.ok(i > 0); const row = t.slice(i, i + 1500); assert.match(row, /When Claude reaches its limit, carry on in Codex/); assert.match(row, /OpenAI/); assert.match(row, /ChatGPT plan/);
});
test('UT_AgentSwitch_AutoPicker_Default (AS22): a new settings file has it off', () => {
  assert.match(NSI, /FileWrite \$0 "SWITCH_AT_LIMIT=false\$\\r\$\\n"/); assert.match(fs.readFileSync(path.join(SOURCE, 'config.txt'), 'utf8'), /^SWITCH_AT_LIMIT=false\r?$/m);
});
