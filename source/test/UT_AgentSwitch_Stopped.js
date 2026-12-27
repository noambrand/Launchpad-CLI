// A command the person stopped is told as stopped, without Claude Code's own orders to Claude (docs/REQUIREMENTS-agent-switch.md, AS5).
'use strict';
const test = require('node:test'), assert = require('node:assert');
const fx = require('./agent-switch-fixture');
test('UT_AgentSwitch_Stopped (AS5): the note says the person stopped the command and passes no order on', () => {
  const d = fx.makeEnv('stopped');
  const f = fx.claudeFile(d, 's1', [fx.user(0, 'Run it'), fx.tool(1, 'Bash', { command: 'npm run long' }, "The user doesn't want to proceed with this tool use. The tool use was rejected. STOP what you are doing and wait for the user to tell you how to proceed.", true)]);
  fx.start(d, 's1', f);
  const t = fx.toCodex(d).text;
  assert.match(t, /npm run long/); assert.match(t, /stopped/); assert.doesNotMatch(t, /STOP what you are doing/);
});
