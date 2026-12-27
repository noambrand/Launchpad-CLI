// The background helpers never hold the project folder (docs/REQUIREMENTS-agent-switch.md, Interfaces).
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const fx = require('./agent-switch-fixture');
test('UT_AgentSwitch_Helpers_FolderFree: the project folder can be renamed while the helper keeps the PC awake', () => {
  const d = fx.makeEnv('hp-folder'), f = fx.claudeFile(d, 's1', [fx.user(0, 'Go'), fx.reply(1, 'ok')]), env = { LAUNCHPAD_TEST_AWAKE_MS: '300' };
  fx.start(d, 's1', f); assert.strictEqual(fx.begin(d, 'codex', '\n', env).status, 0);
  const want = path.join(d.lp, 'awake', 'codex-' + d.tab + '.json'); for (let i = 0; i < 60 && !fs.existsSync(want); i++) fx.sleep(100); assert.ok(fs.existsSync(want), 'the helper runs');
  fs.renameSync(d.work, d.work + '-2'); fs.renameSync(d.work + '-2', d.work); fx.run(d, ['ended', 'codex'], '', env);
});
