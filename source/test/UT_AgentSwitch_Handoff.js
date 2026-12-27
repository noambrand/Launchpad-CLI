// What one agent hands to the other (docs/REQUIREMENTS-agent-switch.md, AS4-AS11).
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), cp = require('child_process');
const fx = require('./agent-switch-fixture');
const git = (d, ...a) => cp.spawnSync('git', ['-C', d.work, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8', windowsHide: true });
function ready(name, records) { const d = fx.makeEnv(name), f = fx.claudeFile(d, 's1', records); fx.start(d, 's1', f); return { d, f }; }

test('UT_AgentSwitch_Handoff_Content (AS5, AS6, AS11): everything the next agent needs, marked, with the full conversation\'s path', () => {
  const app = 'C:\\proj\\app.js';
  const { d, f } = ready('ho-content', [fx.user(0, 'Build the invoice page, code word HERON-17'), fx.reply(1, 'Port 3000 was taken, so I use 4310'),
    fx.summary(2, 'Rejected SQLite because the file is on a network drive'), fx.tool(3, 'Write', { file_path: app, content: 'x' }, 'ok'),
    fx.tool(4, 'Bash', { command: 'npm test' }, 'Exit code 1\n2 failed: totals', true),
    fx.tool(5, 'Bash', { command: 'npm run dev', run_in_background: true }, 'Command running in background with ID: b1'),
    fx.user(6, 'Fix the totals next'), fx.reply(7, 'I will change the rounding'), fx.limit(8)]);
  const s = fx.toCodex(d);
  assert.strictEqual(s.r.status, 0, s.r.stdout + s.r.stderr);
  const t = s.text;
  assert.match(t, /^\[launchpad-handoff [A-Za-z0-9-]+-1\]/);
  for (const re of [/HERON-17/, /4310/, /Rejected SQLite because the file is on a network drive/, /app\.js/, /npm test/, /2 failed: totals/, /Fix the totals next/, /change the rounding/, /npm run dev/]) assert.match(t, re);
  assert.ok(t.includes(f), 'the full conversation\'s path');
  assert.match(t, /Claude Code/);
  assert.match(t, /(not|n't) repeat/i, 'finished steps are not repeated');
  assert.match(t, /approv/i, 'approvals do not carry over');
  assert.ok(t.length <= 10000);
});

test('UT_AgentSwitch_Handoff_Decisions (AS5): the person\'s answers, the approved plan and the project\'s rules file go along', () => {
  const { d } = ready('ho-decisions', [fx.user(0, 'Plan it'), fx.tool(1, 'AskUserQuestion', { questions: [] }, 'Your questions have been answered: "Where?"="Same tab".'),
    fx.tool(2, 'ExitPlanMode', {}, 'User has approved your plan.\nYour plan has been saved to: C:\\plans\\p.md\n\n## Approved Plan:\n# Build it in two stages'), fx.reply(3, 'Starting')]);
  fs.writeFileSync(path.join(d.work, 'CLAUDE.md'), '# rules');
  const t = fx.toCodex(d).text;
  assert.match(t, /Same tab/); assert.match(t, /plans\\p\.md/); assert.match(t, /two stages/); assert.ok(t.includes(path.join(d.work, 'CLAUDE.md')));
  fs.writeFileSync(path.join(d.work, 'AGENTS.md'), '# rules'); fx.add(d, path.join(d.claude, 'projects', 'p', 's1.jsonl'), [fx.reply(9, 'more')]);
  assert.ok(!fx.toCodex(d).text.includes('CLAUDE.md'), 'Codex reads AGENTS.md by itself');
});

test('UT_AgentSwitch_Handoff_Tasks (AS5): Claude\'s task list goes along with what is done and what is open', () => {
  const { d } = ready('ho-tasks', [fx.user(0, 'Go'), fx.reply(1, 'ok')]);
  const dir = path.join(d.claude, 'tasks', 's1'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, '1.json'), JSON.stringify({ id: '1', subject: 'Write the header', status: 'completed' }));
  fs.writeFileSync(path.join(dir, '2.json'), JSON.stringify({ id: '2', subject: 'Write the footer', status: 'pending' }));
  const t = fx.toCodex(d).text;
  assert.match(t, /Write the header/); assert.match(t, /Write the footer/); assert.match(t, /completed|done/i); assert.match(t, /pending|open/i);
});

test('UT_AgentSwitch_Handoff_Size (AS5, AS6): a huge conversation stays within 10,000 characters and says what was left out', () => {
  const recs = [fx.user(0, 'The first request BEGIN-1')];
  for (let i = 1; i < 120; i++) recs.push(fx.user(i, 'request ' + i + ' ' + 'long text '.repeat(200)), fx.reply(i + 0.2, 'reply ' + i + ' ' + 'words '.repeat(400)),
    fx.tool(i + 0.4, 'Bash', { command: 'run step ' + i + ' ' + 'arg '.repeat(100) }, 'out '.repeat(800)), fx.tool(i + 0.6, 'Edit', { file_path: 'C:\\proj\\file-' + i + '.js' }, 'ok'));
  recs.push(fx.user(130, 'The newest request END-9'), fx.reply(131, 'Newest reply FINAL-7'));
  const { d } = ready('ho-size', recs);
  const t = fx.toCodex(d).text;
  assert.ok(t.length <= 10000, String(t.length)); assert.ok(t.length > 5000, 'the room is used: ' + t.length);
  assert.match(t, /BEGIN-1/); assert.match(t, /END-9/); assert.match(t, /FINAL-7/);
  assert.match(t, /left out|shortened/i);
  assert.match(t, /\d+ (earlier |more |older )?(requests|replies|commands|files)/i, 'numbers of what is missing');
});

test('UT_AgentSwitch_Handoff_Secrets (AS8): keys and passwords reach no handoff and no file of Launchpad', () => {
  const secrets = ['sk-ant-api03-ABCDEFGHIJKLMNOP1234567890', 'ghp_ABCDEFGHIJKLMNOPQRSTUVWX1234567890', 'hunter2secretpw', 'AKIAABCDEFGHIJKLMNOP', 's3cr3tP4ss'];
  const { d } = ready('ho-secrets', [fx.user(0, 'Use the key ' + secrets[0]), fx.reply(1, 'Token ' + secrets[1] + ' saved'),
    fx.tool(2, 'Bash', { command: 'set DB_PASSWORD=' + secrets[2] + ' && run' }, 'connected to https://bob:' + secrets[4] + '@host/db ' + secrets[3])]);
  const s = fx.toCodex(d);
  assert.match(s.text, /\[REDACTED\]/);
  const walk = p => fs.statSync(p).isDirectory() ? fs.readdirSync(p).flatMap(x => walk(path.join(p, x))) : [p];
  for (const f of walk(d.lp)) for (const k of secrets) assert.ok(!fs.readFileSync(f, 'utf8').includes(k), k + ' in ' + f);
  for (const k of secrets) assert.ok(!s.text.includes(k));
});

test('UT_AgentSwitch_Handoff_Project (AS5, AS9): the git state is told, and nothing in the project changes', () => {
  const { d } = ready('ho-git', [fx.user(0, 'Go'), fx.reply(1, 'ok')]);
  git(d, 'init', '-q'); fs.writeFileSync(path.join(d.work, 'a.txt'), 'one'); git(d, 'add', '.'); git(d, 'commit', '-qm', 'first version');
  fs.writeFileSync(path.join(d.work, 'a.txt'), 'two'); fs.writeFileSync(path.join(d.work, 'new.txt'), 'n');
  const before = [git(d, 'status', '--porcelain').stdout, git(d, 'stash', 'list').stdout, git(d, 'log', '--oneline').stdout, fs.readdirSync(d.work).sort().join()];
  const t = fx.toCodex(d).text;
  assert.match(t, /a\.txt/); assert.match(t, /new\.txt/); assert.match(t, /first version/);
  assert.deepStrictEqual([git(d, 'status', '--porcelain').stdout, git(d, 'stash', 'list').stdout, git(d, 'log', '--oneline').stdout, fs.readdirSync(d.work).sort().join()], before);
  assert.strictEqual(fs.readFileSync(path.join(d.work, 'a.txt'), 'utf8'), 'two');
});

test('UT_AgentSwitch_Handoff_RoundTrip (AS4, AS7): there, back and there again, each time only what is new, each in its own conversation', () => {
  const { d, f } = ready('ho-round', [fx.user(0, 'Start HERON-17'), fx.reply(1, 'First part done')]);
  const one = fx.toCodex(d);
  assert.strictEqual(one.launch.sessionId, null, 'a new Codex conversation'); assert.ok(!one.args.includes('resume'));
  const id = fx.uuid();
  const cxf = fx.codexFile(d, id, [fx.cxUser(20, one.text), fx.cxReply(21, 'Codex wrote the footer CEDAR-52'), fx.cxFile(22, path.join(d.work, 'footer.js'))]);
  assert.strictEqual(fx.run(d, ['ended', 'codex']).status, 0);
  const back = fx.begin(d, 'claude');
  assert.strictEqual(back.status, 0, back.stdout + back.stderr); assert.strictEqual(fx.next(d), 's1', 'the same Claude conversation, by its number');
  const ctx = fx.context(fx.start(d, 's1', f, 'resume'));
  assert.match(ctx, /^\[launchpad-handoff /); assert.match(ctx, /CEDAR-52/); assert.match(ctx, /footer\.js/); assert.match(ctx, /Codex/);
  assert.ok(!/First part done/.test(ctx), 'Claude is not told what it did itself'); assert.ok(ctx.includes(cxf)); assert.ok(ctx.length <= 10000);
  assert.strictEqual(fx.context(fx.start(d, 's1', f, 'resume')), '', 'told once');
  fx.add(d, f, [fx.user(40, 'Now the header MAPLE-31'), fx.reply(41, 'Header done')]);
  const two = fx.toCodex(d);
  assert.strictEqual(two.launch.sessionId, id); assert.deepStrictEqual(two.args.filter(a => a === 'resume' || a === id), ['resume', id]);
  assert.match(two.text, /MAPLE-31/); assert.ok(!/HERON-17|First part done/.test(two.text), 'only what is new');
  assert.strictEqual(fx.conversations(d).length, 1);
});

test('UT_AgentSwitch_Handoff_NothingNew (AS7): with nothing new the same Codex conversation is resumed without a handoff', () => {
  const { d } = ready('ho-nonew', [fx.user(0, 'Start'), fx.reply(1, 'Done')]);
  const one = fx.toCodex(d), id = fx.uuid();
  fx.codexFile(d, id, [fx.cxUser(20, one.text)]);
  fx.run(d, ['ended', 'codex']);
  const two = fx.toCodex(d);
  assert.strictEqual(two.r.status, 0); assert.strictEqual(two.launch.sessionId, id); assert.strictEqual(two.launch.handoff, null); assert.strictEqual(two.text, null);
});

test('UT_AgentSwitch_Handoff_Relaunch (Interfaces): codex typed again resumes the same conversation without the handoff', () => {
  const { d } = ready('ho-relaunch', [fx.user(0, 'Start'), fx.reply(1, 'Done')]);
  const one = fx.toCodex(d), id = fx.uuid();
  fx.codexFile(d, id, [fx.cxUser(20, one.text)]);
  fx.run(d, ['ended', 'codex']);
  const again = fx.compose(d, one.id, '--relaunch');
  assert.ok(again.args.includes('resume') && again.args.includes(id)); assert.strictEqual(fx.handoffText(again.args), null);
});

test('UT_AgentSwitch_Handoff_AgentsUntouched (AS4): the agents\' own saved conversations are never written to', () => {
  const { d, f } = ready('ho-untouched', [fx.user(0, 'Start'), fx.reply(1, 'Done')]);
  const before = fs.readFileSync(f), one = fx.toCodex(d); assert.strictEqual(one.r.status, 0); const cxf = fx.codexFile(d, fx.uuid(), [fx.cxUser(20, one.text), fx.cxReply(21, 'x')]), b2 = fs.readFileSync(cxf);
  fx.run(d, ['ended', 'codex']); fx.begin(d, 'claude'); fx.start(d, 's1', f, 'resume');
  assert.ok(before.equals(fs.readFileSync(f))); assert.ok(b2.equals(fs.readFileSync(cxf)));
});
