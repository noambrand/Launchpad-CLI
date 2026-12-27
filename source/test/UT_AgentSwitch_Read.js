// Reading the agents' saved conversations (docs/REQUIREMENTS-agent-switch.md, Interfaces, AS6, AS7).
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const fx = require('./agent-switch-fixture');
const { readClaude, readCodex } = require(path.join(fx.SOURCE, 'conversation-read.js'));
const kinds = c => c.events.map(e => e.kind + ':' + (e.text || e.command || e.path || e.error));

test('UT_AgentSwitch_Read_Claude: requests, replies, commands with their results, changed files and errors, in order', () => {
  const d = fx.makeEnv('read-claude', { told: true });
  const app = path.join(d.work, 'app.js');
  const f = fx.claudeFile(d, 's1', [fx.user(0, 'Build the invoice page'), fx.reply(1, 'Starting'),
    fx.tool(2, 'Edit', { file_path: app, old_string: 'a', new_string: 'b' }, 'ok'), fx.tool(3, 'Bash', { command: 'npm test' }, '3 passed'),
    fx.tool(4, 'Bash', { command: 'npm run lint' }, 'Exit code 1\nno-undef', true), fx.reply(5, 'Lint still fails'), fx.limit(6)]);
  const c = readClaude(f);
  assert.strictEqual(c.agent, 'claude'); assert.strictEqual(c.session, 's1'); assert.strictEqual(c.cwd, d.work); assert.strictEqual(c.file, f);
  assert.strictEqual(c.firstRequest, 'Build the invoice page');
  assert.deepStrictEqual(kinds(c).slice(0, 6), ['user:Build the invoice page', 'reply:Starting', 'file:' + app, 'command:npm test', 'command:npm run lint', 'reply:Lint still fails']);
  assert.strictEqual(c.events.length, 7);
  assert.strictEqual(c.events[6].kind, 'error'); assert.strictEqual(c.events[6].error, 'rate_limit');
  assert.strictEqual(c.events[3].ok, true); assert.match(c.events[3].result, /3 passed/);
  assert.strictEqual(c.events[4].ok, false); assert.match(c.events[4].result, /no-undef/);
  assert.strictEqual(c.truncated, false);
  assert.strictEqual(c.lastMs, fx.T0 + 6 * 60000);
});

test('UT_AgentSwitch_Read_ClaudeSkips: helper agents, internal notes, unknown and broken lines and own handoffs are not events', () => {
  const d = fx.makeEnv('read-skips');
  const f = fx.claudeFile(d, 's1', [fx.user(0, 'First'), fx.reply(1, 'side work', { isSidechain: true }), fx.user(2, 'internal', { isMeta: true }),
    { type: 'brand-new-kind', timestamp: fx.at(3), data: 1 }, fx.user(4, '[launchpad-handoff abc-1]\nold handoff'), fx.reply(5, 'Done')]);
  fs.appendFileSync(f, '{"type":"assistant","mess');
  assert.deepStrictEqual(kinds(readClaude(f)), ['user:First', 'reply:Done']);
});

test('UT_AgentSwitch_Read_Summary (AS5): the last compaction summary is kept apart from the requests', () => {
  const d = fx.makeEnv('read-summary');
  const c = readClaude(fx.claudeFile(d, 's1', [fx.user(0, 'First'), fx.summary(5, 'OLD SUMMARY'), fx.user(6, 'Second'), fx.summary(9, 'NEW SUMMARY port 4310'), fx.user(10, 'Third')]));
  assert.match(c.summary, /NEW SUMMARY port 4310/); assert.doesNotMatch(c.summary, /OLD/);
  assert.strictEqual(c.firstRequest, 'First');
  assert.ok(!kinds(c).some(k => /SUMMARY/.test(k)));
});

test('UT_AgentSwitch_Read_Codex: requests, replies, commands and changed files; own handoffs are not events', () => {
  const d = fx.makeEnv('read-codex');
  const file = path.join(d.work, 'app.js');
  const c = readCodex(fx.codexFile(d, 'cx-1', [fx.cxUser(1, '[launchpad-handoff abc-1]\nYou take over'), fx.cxReply(2, 'I take over'), fx.cxCommand(3, 'npm test', '4 passed'),
    fx.cxCommand(4, 'npm run lint', 'bad', 1), fx.cxFile(5, file), fx.cxUser(6, 'Also the footer'), fx.cxReply(7, 'Footer done')]));
  assert.strictEqual(c.agent, 'codex'); assert.strictEqual(c.session, 'cx-1'); assert.strictEqual(c.cwd, d.work);
  assert.deepStrictEqual(c.events.map(e => e.kind), ['reply', 'command', 'command', 'file', 'user', 'reply']);
  assert.match(c.events[1].command, /npm test/); assert.match(c.events[1].result, /4 passed/); assert.strictEqual(c.events[2].ok, false);
  assert.strictEqual(c.events[3].path, file); assert.strictEqual(c.events[4].text, 'Also the footer');
});

test('UT_AgentSwitch_Read_Since (AS7): only what happened after a given moment', () => {
  const d = fx.makeEnv('read-since');
  const f = fx.claudeFile(d, 's1', [fx.user(0, 'First'), fx.reply(1, 'One'), fx.user(10, 'Later'), fx.reply(11, 'Two')]);
  const c = readClaude(f, { sinceMs: fx.T0 + 60000 });
  assert.deepStrictEqual(kinds(c), ['user:Later', 'reply:Two']);
  assert.strictEqual(c.firstRequest, 'First');
  const x = readCodex(fx.codexFile(d, 'cx-1', [fx.cxUser(1, 'A'), fx.cxReply(2, 'B'), fx.cxReply(9, 'C')]), { sinceMs: fx.T0 + 2 * 60000 });
  assert.deepStrictEqual(kinds(x), ['reply:C']);
});

test('UT_AgentSwitch_Read_Long (AS6): of a very long conversation the beginning and the end are read, and it says so', () => {
  const d = fx.makeEnv('read-long');
  const f = fx.claudeFile(d, 's1', [fx.user(0, 'The very first request')]);
  const fd = fs.openSync(f, 'a'), pad = 'x'.repeat(200000);
  for (let i = 0; i < 160; i++) fs.writeSync(fd, JSON.stringify(fx.reply(1 + i / 100, 'middle ' + i + ' ' + pad)) + '\n');
  fs.closeSync(fd);
  fx.add(d, f, [fx.user(100, 'The last request')]);
  const t = Date.now(), c = readClaude(f);
  assert.ok(Date.now() - t < 5000, 'read in time');
  assert.strictEqual(c.truncated, true); assert.strictEqual(c.firstRequest, 'The very first request');
  assert.strictEqual(c.events[c.events.length - 1].text, 'The last request');
});

test('UT_AgentSwitch_Read_Decisions (AS5): answers to questions, the approved plan, and messages sent while Claude worked', () => {
  const d = fx.makeEnv('read-decisions');
  const c = readClaude(fx.claudeFile(d, 's1', [fx.user(0, 'Plan it'), fx.tool(1, 'AskUserQuestion', { questions: [] }, 'Your questions have been answered: "Where?"="Same tab". You can now continue with these answers in mind.'),
    fx.tool(2, 'ExitPlanMode', {}, 'User has approved your plan. You can now start coding.\n\nYour plan has been saved to: C:\\plans\\p.md\n\n## Approved Plan:\n# Build the switch in two stages'),
    fx.tool(3, 'ExitPlanMode', {}, 'The user rejected this', true),
    { type: 'attachment', timestamp: fx.at(4), attachment: { type: 'queued_command', prompt: 'also make it blue', commandMode: 'prompt' } },
    { type: 'attachment', timestamp: fx.at(5), attachment: { type: 'queued_command', prompt: '<task-notification>\n<task-id>x</task-id>\n<status>completed</status>\n</task-notification>', commandMode: 'task-notification' } }]));
  assert.deepStrictEqual(c.events.map(e => e.kind), ['user', 'decision', 'decision', 'user']);
  assert.match(c.events[1].text, /"Where\?"="Same tab"/); assert.match(c.events[2].text, /C:\\plans\\p\.md/); assert.match(c.events[2].text, /two stages/); assert.strictEqual(c.events[3].text, 'also make it blue');
});

test('UT_AgentSwitch_Read_Missing: a missing or empty file gives null, never an error', () => {
  const d = fx.makeEnv('read-missing');
  assert.strictEqual(readClaude(path.join(d.work, 'none.jsonl')), null);
  fs.writeFileSync(path.join(d.work, 'empty.jsonl'), '');
  assert.strictEqual(readCodex(path.join(d.work, 'empty.jsonl')), null);
});
