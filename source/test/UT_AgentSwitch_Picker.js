// "Carry on from Claude" in the picker (docs/REQUIREMENTS-agent-switch.md, AS1, AS17).
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { openPicker } = require('./picker-sim'), fx = require('./agent-switch-fixture');
const SOURCE = fx.SOURCE, ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run'), AH = require(path.join(SOURCE, 'agent-helpers.js'));
function sandbox(name, agent) {
  const root = path.join(ROOT, 'as-picker', name); fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const d = { kivun: path.join(root, 'LAD', 'LaunchpadAI'), user: path.join(root, 'User') };
  for (const k of [d.kivun, path.join(d.user, '.local', 'bin')]) fs.mkdirSync(k, { recursive: true });
  fs.writeFileSync(path.join(d.kivun, 'config.txt'), 'RESPONSE_LANGUAGE=english\r\nCLAUDE_FLAGS=\r\nAGENT=' + agent + '\r\n');
  fs.writeFileSync(path.join(d.kivun, 'claudecode-launchpad.bat'), '@rem\r\n'); fs.writeFileSync(path.join(d.kivun, 'kivun-codex-path.txt'), '{}');
  fs.writeFileSync(path.join(d.user, '.local', 'bin', 'claude.exe'), '');
  const p = openPicker({ hta: path.join(SOURCE, 'folder-picker.hta'), helpers: path.join(SOURCE, 'agent-helpers.js'), kivunDir: d.kivun, env: { USERPROFILE: d.user, LOCALAPPDATA: path.join(root, 'LAD'), PATH: 'C:\\Windows\\System32' } });
  p.ctx.init(); return p;
}
for (const f of ['folder-picker.hta', 'folder-picker.html']) test('UT_AgentSwitch_Picker_Row_' + f + ' (AS1): the choice sits in the Conversation row', () => {
  const t = fs.readFileSync(path.join(SOURCE, f), 'utf8'); assert.match(t, /<input type="radio" name="flag-conv" value="claude"[^>]*>\s*Carry on from Claude/);
});
test('UT_AgentSwitch_Picker_Shown (AS1): shown with Codex chosen, hidden with Claude', () => {
  assert.notStrictEqual(sandbox('codex', 'codex').el('conv-from-claude').style.display, 'none'); assert.strictEqual(sandbox('claude', 'claude').el('conv-from-claude').style.display, 'none');
});
test('UT_AgentSwitch_Picker_Value (AS1): the choice reaches the launch and comes back from a profile', () => {
  assert.strictEqual(AH.codexConv('claude'), 'claude'); assert.strictEqual(AH.convRadio('claude'), 'claude');
  assert.strictEqual(AH.codexConv('--continue'), 'last'); assert.strictEqual(AH.codexConv(''), 'fresh');
});
test('UT_AgentSwitch_Picker_Launch (AS1, Interfaces): Codex started that way gets the folder\'s newest Claude conversation', () => {
  const d = fx.makeEnv('pk-launch'), slug = path.join(d.claude, 'projects', d.work.replace(/[^A-Za-z0-9]/g, '-')); fs.mkdirSync(slug, { recursive: true });
  const f = fx.claudeFile(d, 's7', [fx.user(0, 'Start BIRCH-8'), fx.reply(1, 'Half done')]); fs.copyFileSync(f, path.join(slug, 's7.jsonl'));
  const cc = require(path.join(SOURCE, 'configure-codex.js')), run = ws => { const id = cc.createLaunch({ agent: 'codex', workdir: ws, conv: 'claude', model: null, customFlags: '', startup: [] }, d.env);
    return require('child_process').spawnSync(process.execPath, [path.join(SOURCE, 'configure-codex.js'), 'run', id], { cwd: ws, env: d.env, input: '\n', encoding: 'utf8', windowsHide: true, timeout: 45000 }); };
  const r = run(d.work), rec = require('./codex-fixture').records(d).filter(x => x.args && x.args.includes('--')).pop();
  assert.ok(rec, r.stdout + r.stderr); assert.match(rec.args[rec.args.indexOf('--') + 1], /BIRCH-8/);
  const empty = path.join(d.root, 'empty'); fs.mkdirSync(empty);
  const none = run(empty); assert.match(none.stdout, /no .*Claude.* conversation|Claude conversation.*(not|no)/i); assert.strictEqual(none.status, 0, 'Codex starts fresh');
});
