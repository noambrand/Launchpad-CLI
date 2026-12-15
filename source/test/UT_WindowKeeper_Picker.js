// The window keeper's row in the picker (docs/REQUIREMENTS-window-keeper.md, WK1).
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
const tag = id => (new RegExp('<(input|select)\\b[^>]*id="' + id + '"[^>]*>').exec(BODY) || [''])[0];
const handler = (id, ev) => (new RegExp(ev + '="(\\w+)\\(\\)"').exec(tag(id)) || [])[1];

function open(name, config) {
  const root = path.join(ROOT, 'wkpick', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const kivun = path.join(root, 'LAD', 'LaunchpadAI'), user = path.join(root, 'User');
  fs.mkdirSync(kivun, { recursive: true });
  fs.mkdirSync(path.join(user, '.local', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(user, '.local', 'bin', 'claude.exe'), '');
  fs.writeFileSync(path.join(kivun, 'config.txt'), config);
  fs.writeFileSync(path.join(kivun, 'claudecode-launchpad.bat'), '@rem stand-in\r\n');
  fs.writeFileSync(path.join(kivun, 'configure-window-keeper.js'), '// stand-in\n');
  const p = openPicker({ hta: HTA, helpers: HELPERS, kivunDir: kivun, env: { USERPROFILE: user, LOCALAPPDATA: path.join(root, 'LAD'), PATH: 'C:\\Windows\\System32' } });
  p.ctx.init();
  p.config = () => fs.readFileSync(path.join(kivun, 'config.txt'), 'utf8');
  return p;
}
const BASE = 'RESPONSE_LANGUAGE=english\r\nTERMINAL_COLOR=kivun\r\nCLAUDE_FLAGS=\r\nAUTO_CONTINUE=false\r\n';
const HOURS = Array.from({ length: 24 }, (_, h) => (h < 10 ? '0' : '') + h + ':00');

test('UT_WindowKeeper_Picker_Place (WK1, PO1): a row in section 5 with a tick and two hour lists, 00:00 to 23:00', () => {
  const six = BODY.slice(BODY.indexOf('<span class="opt-num">5</span>'), BODY.indexOf('<span class="opt-num">6</span>'));
  for (const id of ['window-keeper', 'wk-from', 'wk-to']) assert.ok(six.includes('id="' + id + '"'), id + ' in section 5');
  assert.match(tag('window-keeper'), /type="checkbox"/);
  assert.doesNotMatch(tag('window-keeper'), /\schecked\b/, 'unticked in the page');
  assert.match(six.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), /Keep my 5-hour windows running from .* to /);
  for (const id of ['wk-from', 'wk-to']) {
    const list = six.slice(six.indexOf('id="' + id + '"'));
    const opts = (list.slice(0, list.indexOf('</select>')).match(/<option\b[^>]*value="(\d\d:\d\d)"/g) || []).map(o => /"(\d\d:\d\d)"/.exec(o)[1]);
    assert.deepStrictEqual(opts, HOURS, id);
  }
});

test('UT_WindowKeeper_Picker_Default (WK1): off and 00:00 to 08:00 until changed; shows what config.txt says', () => {
  const p = open('none', BASE);
  assert.strictEqual(p.el('window-keeper').checked, false);
  assert.strictEqual(p.el('wk-from').value, '00:00');
  assert.strictEqual(p.el('wk-to').value, '08:00');
  const q = open('set', BASE + 'WINDOW_KEEPER=true\r\nWINDOW_KEEPER_HOURS=22:00-06:00\r\n');
  assert.strictEqual(q.el('window-keeper').checked, true);
  assert.strictEqual(q.el('wk-from').value, '22:00');
  assert.strictEqual(q.el('wk-to').value, '06:00');
});

test('UT_WindowKeeper_Picker_Writes (WK1): the tick writes the switch and adds or removes the task; an hour writes the hours', () => {
  const p = open('writes', BASE);
  const toggle = handler('window-keeper', 'onclick');
  assert.ok(toggle, 'the tick acts when clicked');
  p.el('window-keeper').checked = true;
  p.ctx[toggle]();
  assert.match(p.config(), /^WINDOW_KEEPER=true\r?$/m);
  assert.match(p.runs[p.runs.length - 1].cmd, /configure-window-keeper\.js" on$/);
  assert.strictEqual(p.runs[p.runs.length - 1].style, 0, 'no window');
  p.el('wk-from').value = '01:00';
  p.ctx[handler('wk-from', 'onchange')]();
  p.el('wk-to').value = '07:00';
  p.ctx[handler('wk-to', 'onchange')]();
  assert.match(p.config(), /^WINDOW_KEEPER_HOURS=01:00-07:00\r?$/m);
  p.el('window-keeper').checked = false;
  p.ctx[toggle]();
  assert.match(p.config(), /^WINDOW_KEEPER=false\r?$/m);
  assert.match(p.runs[p.runs.length - 1].cmd, /configure-window-keeper\.js" off$/);
  assert.ok(p.config().startsWith(BASE), 'the other lines stay');
  assert.strictEqual((p.config().match(/^WINDOW_KEEPER=/gm) || []).length, 1, 'one line');
});
