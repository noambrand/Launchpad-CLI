// The "Keep the PC awake" tick in the picker (docs/REQUIREMENTS-keep-awake.md, KA7).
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
const TAG = (/<input\b[^>]*id="keep-awake"[^>]*>/.exec(BODY) || [''])[0];
const HANDLER = (/onclick="(\w+)\(\)"/.exec(TAG) || [])[1];

function open(name, config) {
  const root = path.join(ROOT, 'kapick', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const kivun = path.join(root, 'LAD', 'LaunchpadAI'), user = path.join(root, 'User');
  fs.mkdirSync(kivun, { recursive: true });
  fs.mkdirSync(path.join(user, '.local', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(user, '.local', 'bin', 'claude.exe'), '');
  fs.writeFileSync(path.join(kivun, 'config.txt'), config);
  fs.writeFileSync(path.join(kivun, 'claudecode-launchpad.bat'), '@rem stand-in\r\n');
  const p = openPicker({ hta: HTA, helpers: HELPERS, kivunDir: kivun, env: { USERPROFILE: user, LOCALAPPDATA: path.join(root, 'LAD'), PATH: 'C:\\Windows\\System32' } });
  p.ctx.init();
  p.config = () => fs.readFileSync(path.join(kivun, 'config.txt'), 'utf8');
  return p;
}
const BASE = 'RESPONSE_LANGUAGE=english\r\nTERMINAL_COLOR=kivun\r\nCLAUDE_FLAGS=\r\nAUTO_CONTINUE=false\r\n';

test('UT_KeepAwake_Picker_Place (KA7, PO1): the tick sits in section 5 with its words', () => {
  assert.ok(TAG && /type="checkbox"/.test(TAG), 'a checkbox with id keep-awake');
  assert.ok(HANDLER, 'it acts when clicked');
  const six = BODY.slice(BODY.indexOf('<span class="opt-num">5</span>'), BODY.indexOf('<span class="opt-num">6</span>'));
  assert.ok(six.includes('id="keep-awake"'), 'in section 5');
  assert.match(six.replace(/<[^>]+>/g, '').replace(/\s+/g, ' '), /Keep the PC awake while Claude works or waits for its limit/);
});

test('UT_KeepAwake_Picker_Default (KA7): ticked when config.txt has no line or says true; unticked when false', () => {
  assert.strictEqual(open('none', BASE).el('keep-awake').checked, true, 'no line');
  assert.strictEqual(open('true', BASE + 'KEEP_AWAKE=true\r\n').el('keep-awake').checked, true);
  assert.strictEqual(open('false', BASE + 'KEEP_AWAKE=false\r\n').el('keep-awake').checked, false);
});

test('UT_KeepAwake_Picker_Writes (KA7): a click writes KEEP_AWAKE at once and keeps the rest of config.txt', () => {
  const p = open('writes', BASE);
  p.el('keep-awake').checked = false;
  p.ctx[HANDLER]();
  assert.match(p.config(), /^KEEP_AWAKE=false\r?$/m);
  assert.ok(p.config().startsWith(BASE), 'the other lines stay');
  p.el('keep-awake').checked = true;
  p.ctx[HANDLER]();
  assert.match(p.config(), /^KEEP_AWAKE=true\r?$/m);
  assert.strictEqual((p.config().match(/KEEP_AWAKE=/g) || []).length, 1, 'one line');
});
