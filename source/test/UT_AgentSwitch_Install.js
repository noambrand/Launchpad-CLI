// Installing and removing the hooks (docs/REQUIREMENTS-agent-switch.md, AS17, AS20).
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), cp = require('child_process');
const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..'), REPO = path.resolve(SOURCE, '..'), ROOT = process.env.KIVUN_TEST_ROOT || path.join(REPO, '.test-run');
const NSI = fs.readFileSync(path.join(REPO, 'ClaudeCode_Launchpad_CLI_Setup.nsi'), 'utf8'), EVENTS = ['SessionStart', 'UserPromptSubmit'];
const OURS = 'node "' + path.join(SOURCE, 'agent-switch.js').replace(/\\/g, '/') + '" hook';
function home(name, settings, codex) {
  const d = path.join(ROOT, 'as-install', name); fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  fs.mkdirSync(path.join(d, '.claude'), { recursive: true }); fs.mkdirSync(path.join(d, 'lp'));
  if (settings != null) fs.writeFileSync(path.join(d, '.claude', 'settings.json'), typeof settings === 'string' ? settings : JSON.stringify(settings, null, 2));
  if (codex) fs.writeFileSync(path.join(d, 'lp', 'kivun-codex-path.txt'), '{}');
  return d;
}
const configure = (d, mode) => cp.spawnSync(process.execPath, [path.join(SOURCE, 'configure-agent-switch.js'), mode], { env: Object.assign({}, process.env, { HOME: d, USERPROFILE: d, KIVUN_DIR: path.join(d, 'lp') }), encoding: 'utf8', windowsHide: true, timeout: 30000 });
const text = d => fs.readFileSync(path.join(d, '.claude', 'settings.json'), 'utf8');
const ours = (d, ev) => ((JSON.parse(text(d)).hooks || {})[ev] || []).flatMap(g => g.hooks || []).filter(h => h.command === OURS);
const mine = { type: 'command', command: 'node "C:/elsewhere/mine.js"' };

test('UT_AgentSwitch_Install_Adds (AS20): with Codex set up, one hook on each event, everything else kept, twice changes nothing', () => {
  const d = home('adds', { model: 'opus', hooks: { UserPromptSubmit: [{ hooks: [mine] }] } }, true);
  assert.strictEqual(configure(d, 'install').status, 0); const once = text(d); assert.strictEqual(configure(d, 'install').status, 0); assert.strictEqual(text(d), once);
  for (const ev of EVENTS) { assert.strictEqual(ours(d, ev).length, 1, ev); assert.notStrictEqual(ours(d, ev)[0].async, true, ev + ' must finish before Claude goes on'); }
  assert.strictEqual(JSON.parse(once).model, 'opus'); assert.ok(once.includes('elsewhere/mine.js'));
});
test('UT_AgentSwitch_Install_NoCodex (AS17): without Codex nothing is added, and hooks from before are taken out', () => {
  const d = home('nocodex', { model: 'opus' }, false), before = text(d);
  assert.strictEqual(configure(d, 'install').status, 0); assert.strictEqual(text(d), before);
  const e = home('gone', null, true); configure(e, 'install'); fs.unlinkSync(path.join(e, 'lp', 'kivun-codex-path.txt')); assert.strictEqual(configure(e, 'install').status, 0);
  for (const ev of EVENTS) assert.strictEqual(ours(e, ev).length, 0);
});
test('UT_AgentSwitch_Install_Uninstall (AS20): uninstall removes only these hooks; a broken settings file is never written', () => {
  const d = home('un', { hooks: { UserPromptSubmit: [{ hooks: [mine] }] } }, true); configure(d, 'install'); assert.strictEqual(configure(d, 'uninstall').status, 0);
  assert.deepStrictEqual(JSON.parse(text(d)).hooks, { UserPromptSubmit: [{ hooks: [mine] }] });
  const b = home('broken', '{"hooks": ', true); assert.strictEqual(configure(b, 'install').status, 1); assert.strictEqual(text(b), '{"hooks": ');
});
test('UT_AgentSwitch_Install_Setup (AS20): the installer ships the scripts, adds the hooks and removes them on uninstall', () => {
  for (const f of ['agent-switch.js', 'conversation-read.js', 'configure-agent-switch.js']) assert.ok(NSI.includes('File "source\\' + f + '"'), f);
  assert.match(NSI, /configure-agent-switch\.js" install/); assert.match(NSI, /configure-agent-switch\.js" uninstall/);
});
