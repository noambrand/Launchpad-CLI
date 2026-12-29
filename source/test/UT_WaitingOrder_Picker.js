// The "Show the hour and a color on tabs that wait for me" tick in the picker (docs/REQUIREMENTS-waiting-order.md, WO8).
// Runs the picker's real script in a sealed folder; nothing starts.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { openPicker } = require('./picker-sim');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');
const HTA = path.join(SOURCE, 'folder-picker.hta');
const HELPERS = path.join(SOURCE, 'agent-helpers.js');
const HTML = fs.readFileSync(HTA, 'utf8');
const BODY = HTML.slice(HTML.indexOf('<body'));
const WORDS = 'Show the hour and a color on tabs that wait for me';
const LABEL = (new RegExp('<label\\b[^>]*>\\s*(<input\\b[^>]*>)\\s*' + WORDS).exec(BODY) || [])[1] || '';
const ID = (/\bid="([^"]+)"/.exec(LABEL) || [])[1];
const HANDLER = (/onclick="(\w+)\(\)"/.exec(LABEL) || [])[1];

function open(name, config) {
  const root = path.join(ROOT, 'wopick', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const kivun = path.join(root, 'LAD', 'LaunchpadAI'), user = path.join(root, 'User');
  fs.mkdirSync(kivun, { recursive: true });
  fs.mkdirSync(path.join(user, '.local', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(user, '.local', 'bin', 'claude.exe'), '');
  fs.writeFileSync(path.join(kivun, 'config.txt'), config);
  fs.writeFileSync(path.join(kivun, 'claudecode-launchpad.bat'), '@rem stand-in\r\n');
  fs.writeFileSync(path.join(kivun, 'waiting-order.js'), '// stand-in\n');
  const p = openPicker({ hta: HTA, helpers: HELPERS, kivunDir: kivun, env: { USERPROFILE: user, LOCALAPPDATA: path.join(root, 'LAD'), PATH: 'C:\\Windows\\System32' } });
  p.ctx.init();
  p.kivun = kivun;
  p.config = () => fs.readFileSync(path.join(kivun, 'config.txt'), 'utf8');
  return p;
}
const BASE = 'RESPONSE_LANGUAGE=english\r\nTERMINAL_COLOR=kivun\r\nCLAUDE_FLAGS=\r\nAUTO_CONTINUE=false\r\n';

test('UT_WaitingOrder_Picker_Place (WO8): the tick sits under Tabs, after "Mark the tab that needs me"', () => {
  assert.ok(ID && /type="checkbox"/.test(LABEL), 'a checkbox labelled "' + WORDS + '"');
  assert.ok(HANDLER, 'it acts when clicked');
  const mark = BODY.indexOf('Mark the tab that needs me');
  const mine = BODY.indexOf(WORDS);
  assert.ok(mark > 0 && mine > mark, 'after the tab mark');
  const between = BODY.slice(mark, mine);
  assert.doesNotMatch(between, /<div class="lbl">[^<]+<\/div>/, 'no other heading between them, so it is under Tabs');
});

test('UT_WaitingOrder_Picker_Default (WO8): ticked when config.txt has no line or says true; unticked when false', () => {
  assert.strictEqual(open('none', BASE).el(ID).checked, true, 'no line');
  assert.strictEqual(open('true', BASE + 'WAITING_ORDER=true\r\n').el(ID).checked, true);
  assert.strictEqual(open('false', BASE + 'WAITING_ORDER=false\r\n').el(ID).checked, false);
});

test('UT_WaitingOrder_Picker_Writes (WO8): a click writes WAITING_ORDER at once and keeps the rest of config.txt', () => {
  const p = open('writes', BASE);
  p.el(ID).checked = false;
  p.ctx[HANDLER]();
  assert.match(p.config(), /^WAITING_ORDER=false\r?$/m);
  assert.ok(p.config().startsWith(BASE), 'the other lines stay');
  p.el(ID).checked = true;
  p.ctx[HANDLER]();
  assert.match(p.config(), /^WAITING_ORDER=true\r?$/m);
  assert.strictEqual((p.config().match(/WAITING_ORDER=/g) || []).length, 1, 'one line');
});

test('UT_WaitingOrder_Picker_Clear (WO8): unticking puts the open tabs\' names back; ticking does not', () => {
  const p = open('clear', BASE);
  const script = path.join(p.kivun, 'waiting-order.js');
  p.el(ID).checked = false;
  p.ctx[HANDLER]();
  p.el(ID).checked = true;
  p.ctx[HANDLER]();
  const runs = p.runs.filter(r => /waiting-order\.js/.test(r.cmd));
  assert.deepStrictEqual(runs.map(r => [r.cmd, r.style]), [['node "' + script + '" clear', 0]], 'one hidden clear, on the untick');
});
