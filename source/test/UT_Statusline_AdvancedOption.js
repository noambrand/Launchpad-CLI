'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { openPicker } = require('./picker-sim');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');
const BASE = 'RESPONSE_LANGUAGE=english\r\nTERMINAL_COLOR=kivun\r\nCLAUDE_FLAGS=\r\nSTATUSLINE_USAGE_DETAILS=false\r\n';
const SCRIPT = fs.readFileSync(path.join(SOURCE, 'statusline.mjs'), 'utf8');

function open(name, config) {
  const root = path.join(ROOT, 'sladvanced', name), install = path.join(root, 'LAD', 'LaunchpadAI');
  const user = path.join(root, 'User');
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  fs.mkdirSync(install, { recursive: true });
  fs.mkdirSync(path.join(user, '.local', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(user, '.local', 'bin', 'claude.exe'), '');
  fs.writeFileSync(path.join(install, 'config.txt'), config);
  fs.writeFileSync(path.join(install, 'claudecode-launchpad.bat'), '@rem stand-in\r\n');
  const p = openPicker({ hta: path.join(SOURCE, 'folder-picker.hta'), helpers: path.join(SOURCE, 'agent-helpers.js'), kivunDir: install,
    env: { USERPROFILE: user, LOCALAPPDATA: path.join(root, 'LAD'), PATH: 'C:\\Windows\\System32' } });
  p.ctx.init();
  p.config = () => fs.readFileSync(path.join(install, 'config.txt'), 'utf8');
  return p;
}

for (const file of ['folder-picker.hta', 'folder-picker.html']) {
  test(`UT_StatuslineAdvanced_PickerSection_${file}: the optional detail choice is in Advanced options and off by default`, () => {
    const text = fs.readFileSync(path.join(SOURCE, file), 'utf8');
    const advStart = text.indexOf('<div id="advanced-body"'), advEnd = text.indexOf('<!-- /advanced-body -->');
    const sec9 = text.indexOf('<span class="opt-num">9</span>'), sec10 = text.indexOf('<span class="opt-num">10</span>');
    const config = text.indexOf('<!-- The settings file lives under Advanced options');
    assert.ok(advStart >= 0 && advEnd > advStart && sec9 > advStart && sec10 > sec9 && config > sec10 && config < advEnd);
    const section = text.slice(sec10, config);
    assert.match(section, /id="statusline-usage-details" onclick="onUsageStatuslineToggle\(\)"/);
    assert.doesNotMatch(/<input[^>]*id="statusline-usage-details"[^>]*\schecked\b/.exec(section)?.[0] || '', /checked/);
    assert.match(section, /Show detailed usage rates and forecasts/);
  });
}

test('UT_StatuslineAdvanced_PickerPersistence: checked value follows config and saves changes immediately', () => {
  const p = open('off', BASE);
  assert.strictEqual(p.el('statusline-usage-details').checked, false);
  p.el('statusline-usage-details').checked = true;
  p.ctx.onUsageStatuslineToggle();
  assert.match(p.config(), /^STATUSLINE_USAGE_DETAILS=true\r?$/m);
  assert.strictEqual(open('on', BASE.replace('STATUSLINE_USAGE_DETAILS=false', 'STATUSLINE_USAGE_DETAILS=true')).el('statusline-usage-details').checked, true);
});

test('UT_StatuslineAdvanced_DefaultAndRenderGate: new installs default off and only enabled mode tracks usage or adds detail colors', () => {
  const config = fs.readFileSync(path.join(SOURCE, 'config.txt'), 'utf8');
  const installer = fs.readFileSync(path.join(SOURCE, '..', 'ClaudeCode_Launchpad_CLI_Setup.nsi'), 'utf8');
  assert.match(config, /^STATUSLINE_USAGE_DETAILS=false\r?$/m);
  assert.match(installer, /FileWrite \$0 "STATUSLINE_USAGE_DETAILS=false\$\\r\$\\n"/);
  assert.match(SCRIPT, /if \(ADVANCED_USAGE\) trackUsage\(data\)/);
  assert.match(SCRIPT, /const label = ADVANCED_USAGE \? `\$\{C\.session\}Session/);
});
