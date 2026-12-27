// Explanations behind a "?" (docs/REQUIREMENTS-help-toggles.md, HT1-HT5).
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
// HT1: the fourteen explanations, by the id of the element that holds each (help-advisor from 3.14.0, REQUIREMENTS-advisor AV1;
// help-readconv from 3.20.0, "Read the last one as a page").
const HELP = ['help-copilot-model', 'help-antigravity-model', 'help-mode', 'help-effort', 'help-advisor', 'help-readconv', 'custom-help', 'help-alerts',
  'help-sounds', 'help-autocontinue', 'help-color', 'startup-help', 'help-env', 'help-config'];
const STAYS = ['mode-warning', 'sound-na', 'codex-notes'];
const buttons = () => (BODY.match(/<button\b[^>]*class="help-q"[^>]*>/g) || []);
const target = b => { const m = /toggleHelp\(this,\s*'([^']+)'\)/.exec(b); return m ? m[1] : null; };

function open(name) {
  const root = path.join(ROOT, 'helpq', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const kivun = path.join(root, 'LAD', 'LaunchpadAI'), user = path.join(root, 'User');
  fs.mkdirSync(kivun, { recursive: true });
  fs.mkdirSync(path.join(user, '.local', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(user, '.local', 'bin', 'claude.exe'), '');
  fs.writeFileSync(path.join(kivun, 'config.txt'), 'RESPONSE_LANGUAGE=english\r\nTERMINAL_COLOR=kivun\r\nCLAUDE_FLAGS=\r\n');
  fs.writeFileSync(path.join(kivun, 'claudecode-launchpad.bat'), '@rem stand-in\r\n');
  const p = openPicker({ hta: HTA, helpers: HELPERS, kivunDir: kivun, env: { USERPROFILE: user, LOCALAPPDATA: path.join(root, 'LAD'), PATH: 'C:\\Windows\\System32' } });
  p.ctx.init();
  return p;
}

test('UT_HelpToggles_Hidden (HT1): every explanation is hidden at open and has its own "?"', () => {
  const p = open('hidden');
  const targets = buttons().map(target);
  for (const id of HELP) {
    assert.ok(p.el(id), id + ' exists');
    assert.strictEqual(p.el(id).style.display, 'none', id + ' hidden at open');
    assert.strictEqual(targets.filter(t => t === id).length, 1, id + ' has one "?"');
  }
  assert.strictEqual(targets.length, HELP.length, 'no other "?"');
});

test('UT_HelpToggles_Toggle (HT1, HT4): one click shows, the next hides', () => {
  const p = open('toggle');
  for (const id of HELP) {
    p.ctx.toggleHelp(null, id);
    assert.notStrictEqual(p.el(id).style.display, 'none', id + ' shown');
    p.ctx.toggleHelp(null, id);
    assert.strictEqual(p.el(id).style.display, 'none', id + ' hidden again');
  }
});

test('UT_HelpToggles_WarningsStay (HT2): warnings and states are never behind a "?"', () => {
  const targets = buttons().map(target);
  for (const id of STAYS) assert.ok(!targets.includes(id), id);
  const p = open('stay');
  p.setRadio('flag-mode', 'bypass');
  p.ctx.updateFlagPreview();
  assert.notStrictEqual(p.el('mode-warning').style.display, 'none', 'the Bypass permissions warning shows by itself');
});

test('UT_HelpToggles_Accessible (HT3): each "?" has a name and an open state', () => {
  for (const b of buttons()) {
    assert.match(b, /aria-label="What is this\?"/, b);
    assert.match(b, /aria-expanded="false"/, b);
    assert.match(b, /type="button"/, b);
  }
});

test('UT_HelpToggles_Why (HT5): the first three sections say why they are there, in view', () => {
  const p = open('why');
  const top = BODY.slice(0, BODY.indexOf('id="advanced-toggle"'));
  assert.deepStrictEqual([...top.matchAll(/<span class="why">([^<]+)<\/span>/g)].map(m => m[1]),
    ['The AI works on the files in this folder.', 'It does the work in that folder.', 'Ready for most work. Change only what you want.']);
  assert.ok(!p.el('help-hint') && !/<h1/.test(BODY), 'the old title and its hint are gone');
});
