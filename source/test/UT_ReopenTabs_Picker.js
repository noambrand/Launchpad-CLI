// The "Reopen my open projects after a restart" tick in the picker (docs/REQUIREMENTS-reopen-after-restart.md, RR10).
// Runs the picker's real script in a sealed folder; nothing starts (the picker's commands are only collected).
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
const TAG = (/<input\b[^>]*id="reopen-after-restart"[^>]*>/.exec(BODY) || [''])[0];
const HANDLER = (/onclick="(\w+)\(\)"/.exec(TAG) || [])[1];

function open(name, config) {
  const root = path.join(ROOT, 'rrpick', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const kivun = path.join(root, 'LAD', 'LaunchpadAI'), user = path.join(root, 'User');
  fs.mkdirSync(kivun, { recursive: true });
  fs.mkdirSync(path.join(user, '.local', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(user, '.local', 'bin', 'claude.exe'), '');
  fs.writeFileSync(path.join(kivun, 'config.txt'), config);
  fs.writeFileSync(path.join(kivun, 'claudecode-launchpad.bat'), '@rem stand-in\r\n');
  fs.writeFileSync(path.join(kivun, 'reopen-tabs.js'), '// stand-in\r\n');
  const p = openPicker({ hta: HTA, helpers: HELPERS, kivunDir: kivun, env: { USERPROFILE: user, LOCALAPPDATA: path.join(root, 'LAD'), PATH: 'C:\\Windows\\System32' } });
  p.ctx.init();
  p.kivun = kivun;
  p.config = () => fs.readFileSync(path.join(kivun, 'config.txt'), 'utf8');
  return p;
}
const BASE = 'RESPONSE_LANGUAGE=english\r\nTERMINAL_COLOR=kivun\r\nCLAUDE_FLAGS=\r\nAUTO_CONTINUE=false\r\n';

test('UT_ReopenTabs_Picker_Place (RR10, PO1): the tick sits in section 5 with its words', () => {
  assert.ok(TAG && /type="checkbox"/.test(TAG), 'a checkbox with id reopen-after-restart');
  assert.ok(HANDLER, 'it acts when clicked');
  const six = BODY.slice(BODY.indexOf('<span class="opt-num">5</span>'), BODY.indexOf('<span class="opt-num">6</span>'));
  assert.ok(six.includes('id="reopen-after-restart"'), 'in section 5');
  assert.match(six.replace(/<[^>]+>/g, '').replace(/\s+/g, ' '), /Reopen my open projects after a restart/);
});

test('UT_ReopenTabs_Picker_Default (RR10): ticked when config.txt has no line or says true; unticked when false', () => {
  assert.strictEqual(open('none', BASE).el('reopen-after-restart').checked, true, 'no line');
  assert.strictEqual(open('true', BASE + 'REOPEN_AFTER_RESTART=true\r\n').el('reopen-after-restart').checked, true);
  assert.strictEqual(open('false', BASE + 'REOPEN_AFTER_RESTART=false\r\n').el('reopen-after-restart').checked, false);
});

test('UT_ReopenTabs_Picker_Writes (RR10): a click saves at once, keeps the rest of config.txt, and sets the sign-in entry', () => {
  const p = open('writes', BASE);
  p.el('reopen-after-restart').checked = false;
  p.runs.length = 0;
  p.ctx[HANDLER]();
  assert.match(p.config(), /^REOPEN_AFTER_RESTART=false\r?$/m);
  assert.ok(p.config().startsWith(BASE), 'the other lines stay');
  const off = p.runs.map(r => r.cmd).filter(c => /reopen-tabs\.js/i.test(c));
  assert.strictEqual(off.length, 1, JSON.stringify(p.runs));
  assert.match(off[0], /^node\s+"[^"]*reopen-tabs\.js"\s+off$/i);
  p.runs.length = 0;
  p.el('reopen-after-restart').checked = true;
  p.ctx[HANDLER]();
  assert.match(p.config(), /^REOPEN_AFTER_RESTART=true\r?$/m);
  assert.strictEqual((p.config().match(/REOPEN_AFTER_RESTART=/g) || []).length, 1, 'one line');
  const on = p.runs.map(r => r.cmd).filter(c => /reopen-tabs\.js/i.test(c));
  assert.strictEqual(on.length, 1);
  assert.match(on[0], /^node\s+"[^"]*reopen-tabs\.js"\s+on$/i);
  assert.ok(p.runs.every(r => r.style === 0), 'no window');
});
